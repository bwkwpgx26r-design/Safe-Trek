"""Baut eine Route aus Overture/OSM-Wegen per kürzestem Weg über Wegpunkte, mit Höhen aus AWS Terrain Tiles."""
import json, math, os, sys, urllib.request, io
import networkx as nx, pyarrow.parquet as pq, shapely.wkb as wkb
from shapely.geometry import LineString, Point, shape
from shapely.ops import substring
from shapely.strtree import STRtree
from PIL import Image

WALK = {'path','footway','track','service','residential','unclassified','living_street','pedestrian','cycleway','steps','tertiary'}
PENALTY = {'tertiary': 4.0, 'unclassified': 1.6, 'service': 1.1, 'residential': 1.2, 'steps': 3.0}
M_LAT = 111_320.0
OSM = os.environ.get('OSM_DIR', 'osm-cache')
TILES = os.environ.get('TILES_DIR', 'tiles-cache'); os.makedirs(TILES, exist_ok=True)

def m_lon(lat): return 111_320.0 * math.cos(math.radians(lat))
def dist(a, b):
    return math.hypot((a[0]-b[0]) * m_lon((a[1]+b[1])/2), (a[1]-b[1]) * M_LAT)

# ---------- Höhen ----------
_tiles = {}
def elev(lon, lat, z=14):
    n = 2 ** z
    xf = (lon + 180) / 360 * n
    yf = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    x, y = int(xf), int(yf)
    key = (z, x, y)
    if key not in _tiles:
        fn = f'{TILES}/{z}_{x}_{y}.png'
        if not os.path.exists(fn):
            urllib.request.urlretrieve(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png', fn)
        _tiles[key] = Image.open(fn).convert('RGB')
    im = _tiles[key]
    px, py = (xf - x) * 256 - 0.5, (yf - y) * 256 - 0.5
    x0, y0 = max(0, min(255, int(math.floor(px)))), max(0, min(255, int(math.floor(py))))
    x1, y1 = min(255, x0 + 1), min(255, y0 + 1)
    fx, fy = px - x0, py - y0
    def h(xx, yy):
        r, g, b = im.getpixel((xx, yy)); return r * 256 + g + b / 256 - 32768
    return (h(x0,y0)*(1-fx)*(1-fy) + h(x1,y0)*fx*(1-fy) + h(x0,y1)*(1-fx)*fy + h(x1,y1)*fx*fy)

# ---------- Graph ----------
def load_graph(area):
    rows = pq.read_table(f'{OSM}/{area}_seg.parquet').to_pylist()
    G = nx.Graph()
    for r in rows:
        if r['class'] not in WALK: continue
        g = wkb.loads(r['geometry'])
        coords = list(g.coords)
        surface = None
        if r.get('road_surface'):
            surface = r['road_surface'][0].get('value')
        # an allen Stützpunkten auftrennen (Overture-Segmente teilen Knoten über Konnektoren; Stützpunkte reichen zum Verknüpfen)
        for a, b in zip(coords, coords[1:]):
            ka, kb = (round(a[0], 7), round(a[1], 7)), (round(b[0], 7), round(b[1], 7))
            d = dist(ka, kb)
            if d == 0: continue
            G.add_edge(ka, kb, length=d, cost=d * PENALTY.get(r['class'], 1.0), cls=r['class'], surface=surface, name=(r['names'] or {}).get('primary'))
    # nur größte Komponente
    comp = max(nx.connected_components(G), key=len)
    return G.subgraph(comp).copy()

def nearest(G, p):
    return min(G.nodes, key=lambda n: dist(n, p))

def route_through(G, waypoints):
    nodes = [nearest(G, w) for w in waypoints]
    path = [nodes[0]]
    for a, b in zip(nodes, nodes[1:]):
        sp = nx.shortest_path(G, a, b, weight='cost')
        path += sp[1:]
    return path

# ---------- Auswertung ----------
def hiking_minutes(dist_m, up, down, kmh):
    horiz = dist_m / 1000 / kmh * 60
    vert = up / 300 * 60 + down / 500 * 60
    return max(horiz, vert) + min(horiz, vert) / 2

def climb(es, thr=float(os.environ.get('HYST', 4))):
    """Auf-/Abstieg mit Hysterese: kleine Schwankungen (DEM-Rauschen) zählen nicht."""
    up = down = 0.0; ref = es[0]
    for e in es[1:]:
        if e - ref >= thr: up += e - ref; ref = e
        elif ref - e >= thr: down += ref - e; ref = e
    return up, down

def build(area, spec):
    G = load_graph(area)
    path = route_through(G, spec['waypoints'])
    line = LineString(path)
    # Kumulative Distanzen + Kanten-Attribute
    cum = [0.0]; edges = []
    for a, b in zip(path, path[1:]):
        e = G[a][b]; cum.append(cum[-1] + e['length']); edges.append(e)
    total = cum[-1]
    # Höhen alle 25 m, geglättet (gleitender Mittelwert über 75 m)
    step = 25
    samples = []
    def point_at(d):
        i = max(0, min(len(cum) - 2, next((k for k in range(len(cum)-1) if cum[k+1] >= d), len(cum)-2)))
        seg = cum[i+1] - cum[i] or 1
        t = (d - cum[i]) / seg
        a, b = path[i], path[i+1]
        return (a[0] + (b[0]-a[0]) * t, a[1] + (b[1]-a[1]) * t)
    ds = [i * step for i in range(int(total // step) + 1)] + [total]
    raw = [elev(*point_at(d)) for d in ds]
    W = int(os.environ.get('SMOOTH', 3))  # ±W Stützpunkte à 25 m
    sm = [sum(raw[max(0,i-W):i+W+1]) / len(raw[max(0,i-W):i+W+1]) for i in range(len(raw))]
    def ele_at(d):
        i = min(len(ds)-2, int(d // step)); t = (d - ds[i]) / ((ds[i+1]-ds[i]) or 1)
        return sm[i] + (sm[i+1]-sm[i]) * t
    # Abschnitte à ~ spec['segment_m']
    seg_m = spec.get('segment_m', 400)
    n = max(1, round(total / seg_m)); bounds = [total * i / n for i in range(n + 1)]
    cover = [wkb.loads(r['geometry']) for r in pq.read_table(f'{OSM}/{area}_cover.parquet').to_pylist() if r['subtype'] in ('forest',)]
    tree = STRtree(cover)
    def shaded(pt):
        p = Point(pt); return any(cover[i].contains(p) for i in tree.query(p))
    segments = []; up_total = 0; down_total = 0; shade_hits = 0; shade_n = 0
    for k in range(n):
        a, b = bounds[k], bounds[k+1]
        sub = [a + (b-a) * j / max(1, int((b-a)//step)) for j in range(max(1, int((b-a)//step)) + 1)]
        es = [ele_at(d) for d in sub]
        up, down = climb(es)
        # max. Steigung über 50-m-Fenster
        win = []
        for j in range(len(sub)):
            j2 = j
            while j2 < len(sub)-1 and sub[j2] - sub[j] < 100: j2 += 1
            if sub[j2] - sub[j] >= 75: win.append(abs(es[j2]-es[j]) / (sub[j2]-sub[j]) * 100)
        incline = round(max(win) if win else abs(es[-1]-es[0]) / max(1,(b-a)) * 100, 1)
        # Belag: häufigster Belag/Klasse in diesem Abschnitt (längengewichtet)
        tally = {}; classes = {}
        for i, e in enumerate(edges):
            ov = max(0, min(cum[i+1], b) - max(cum[i], a))
            if ov > 0:
                tally[e['surface']] = tally.get(e['surface'], 0) + ov
                classes[e['cls']] = classes.get(e['cls'], 0) + ov
        surf = max(tally, key=tally.get) if tally else None
        cls = max(classes, key=classes.get)
        sh = [shaded(point_at(d)) for d in sub]; shade_hits += sum(sh); shade_n += len(sh)
        mins = max(1.0, hiking_minutes(b - a, up, down, spec.get('kmh', 3.5)))
        segments.append({'seq': k, 'fromM': round(a), 'toM': round(b), 'minutes': round(mins, 1), 'inclinePercent': incline,
                         'ascentM': round(up), 'surface': surf, 'smoothness': None, 'highway': cls,
                         'exposed': False, 'shaded': None, 'forestShareLandCover': round(sum(sh) / len(sh), 2)})
        up_total += up; down_total += down
    # POIs
    infra = pq.read_table(f'{OSM}/{area}_infra.parquet').to_pylist()
    def proj(pt):
        best = None
        for i, (a, b) in enumerate(zip(path, path[1:])):
            L = cum[i+1]-cum[i]
            ax_, ay_ = 0, 0
            bx, by = (b[0]-a[0]) * m_lon(a[1]), (b[1]-a[1]) * M_LAT
            px, py = (pt[0]-a[0]) * m_lon(a[1]), (pt[1]-a[1]) * M_LAT
            t = max(0, min(1, (px*bx + py*by) / (L*L or 1)))
            d = math.hypot(px - bx*t, py - by*t)
            if best is None or d < best[0]: best = (d, cum[i] + L*t)
        return best
    exits_map = {'bus_stop': 'bus_stop', 'railway_station': 'bus_stop', 'aerialway_station': 'cable_car', 'parking': 'parking'}
    amen_map = {'bench': 'bench', 'toilets': 'toilet', 'drinking_water': 'water'}
    exits, amenities = [], []
    for r in infra:
        c = wkb.loads(r['geometry']).centroid; d, at = proj((c.x, c.y))
        name = (r['names'] or {}).get('primary')
        if r['class'] in exits_map and d <= spec.get('exit_radius_m', 120):
            exits.append({'type': exits_map[r['class']], 'osmClass': r['class'], 'name': name, 'lat': round(c.y, 6), 'lon': round(c.x, 6), 'atM': round(at), 'offRouteM': round(d)})
        elif r['class'] in amen_map and d <= 30:
            amenities.append({'type': amen_map[r['class']], 'lat': round(c.y, 6), 'lon': round(c.x, 6), 'atM': round(at)})
    # Straßen-Ausstiege: Stellen, an denen die Route eine öffentliche Straße berührt (Taxi/Abholung möglich)
    ROADS = {'residential', 'unclassified', 'tertiary', 'secondary', 'living_street'}
    for i, nd in enumerate(path):
        for nb in G.neighbors(nd):
            e = G[nd][nb]
            if e['cls'] in ROADS:
                exits.append({'type': 'road', 'osmClass': e['cls'], 'name': e['name'], 'lat': round(nd[1], 6), 'lon': round(nd[0], 6), 'atM': round(cum[i]), 'offRouteM': 0})
                break
    # Ausstiege im Umkreis von 150 m zusammenfassen; Haltestelle > Bergbahn > Parkplatz > Straße
    rank = {'bus_stop': 0, 'cable_car': 1, 'parking': 2, 'road': 3}
    exits.sort(key=lambda e: e['atM']); groups = []
    for e in exits:
        if groups and e['atM'] - groups[-1][0]['atM'] < 150: groups[-1].append(e)
        else: groups.append([e])
    merged = []
    for g in groups:
        best = dict(min(g, key=lambda e: (rank[e['type']], e['name'] is None)))
        if not best['name']: best['name'] = next((e['name'] for e in g if e['name']), None)
        merged.append(best)
    simp = LineString(path).simplify(0.00003)
    return {
        'id': spec['id'], 'label': spec['label'], 'kind': spec.get('kind', 'hike'), 'shape': spec['shape'],
        'start': {'lat': round(path[0][1], 6), 'lon': round(path[0][0], 6)},
        'distanceM': round(total), 'totalAscentM': round(up_total), 'totalDescentM': round(down_total),
        'walkMinutes': round(sum(s['minutes'] for s in segments)),
        'shadeShare': None,  # Landbedeckung (ESA WorldCover) zu grob für Schatten am Weg; vor Ort erfassen
        'forestShareLandCover': round(shade_hits / max(1, shade_n), 2),
        'minEleM': round(min(sm)), 'maxEleM': round(max(sm)),
        'geometry': {'type': 'LineString', 'coordinates': [[round(x, 6), round(y, 6)] for x, y in simp.coords]},
        'segments': segments, 'exitPoints': merged, 'amenities': amenities,
    }

if __name__ == '__main__':
    area, specfile, out = sys.argv[1], sys.argv[2], sys.argv[3]
    specs = json.load(open(specfile))
    res = []
    for s in specs:
        if s.get('kind') == 'nature_spot' and len(s['waypoints']) == 1:
            continue
        r = build(area, s); res.append(r)
        tm = r['walkMinutes']; pts = sorted([0, r['distanceM']] + [e['atM'] for e in r['exitPoints']])
        gap = max(b - a for a, b in zip(pts, pts[1:])) / max(1, r['distanceM']) * tm
        print('  max. Abstand Ausstiege ~', round(gap), 'min')
        print(r['id'], r['distanceM'], 'm', r['walkMinutes'], 'min', 'auf', r['totalAscentM'], 'Wald(LC)', r['forestShareLandCover'],
              'maxSteig', max(x['inclinePercent'] for x in r['segments']), 'Ausstiege', [(e['type'], e['name'], e['atM']) for e in r['exitPoints']],
              'Bänke', sum(a['type']=='bench' for a in r['amenities']), 'WC', sum(a['type']=='toilet' for a in r['amenities']))
    json.dump(res, open(out, 'w'), ensure_ascii=False, indent=1)
