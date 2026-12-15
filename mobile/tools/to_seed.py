import json, os, sys
OSM = os.environ.get('OSM_DIR', 'osm-cache')
src = {
 'osterseen': {'id': 'osterseen-iffeldorf', 'name': 'Osterseen bei Iffeldorf',
   'seasonNotes': 'Wiesen-, Wald- und Moorwege. Der direkte Uferpfad am Fohnsee ist wurzelig (laut öffentlicher Tourenbeschreibung). Baden nur an ausgewiesenen Badestellen.'},
 'loisach': {'id': 'loisach-garmisch-farchant', 'name': 'Loisach-Uferweg Garmisch – Farchant',
   'seasonNotes': 'Flacher Weg entlang der Loisach, Start und Ziel am Bahnhof. Rückfahrt mit der Bahn einplanen.'},
 'staffelsee': {'id': 'staffelsee-murnau', 'name': 'Staffelsee bei Murnau',
   'seasonNotes': 'Uferweg zwischen Murnau, Seehausen und Rieden. Start am Bahnhof Murnau, Rückfahrt mit dem Bus.'},
 'eibsee': {'id': 'eibsee-grainau', 'name': 'Eibsee bei Grainau',
   'seasonNotes': 'Gut ausgebauter Schotterweg (laut öffentlichen Tourenbeschreibungen). Parkplatz gebührenpflichtig, an vollen Tagen sehr belebt. Im Winter teils glatt.'},
}
tours = []; prov = {}
for area, meta in src.items():
    routes = json.load(open(f'{OSM}/{area}_routes.json'))
    out = []
    for i, r in enumerate(routes):
        prov[r['id']] = {'distanceM': r['distanceM'], 'totalDescentM': r['totalDescentM'], 'minEleM': r['minEleM'], 'maxEleM': r['maxEleM'],
                         'forestShareLandCover': r['forestShareLandCover'], 'segmentHighway': [s['highway'] for s in r['segments']],
                         'exitSources': [{'atM': e['atM'], 'osmClass': e['osmClass'], 'offRouteM': e['offRouteM']} for e in r['exitPoints']]}
        out.append({
            'id': r['id'], 'tourId': meta['id'], 'label': r['label'], 'kind': r['kind'], 'shape': r['shape'], 'start': r['start'],
            'segments': [{k: s[k] for k in ('seq','fromM','toM','minutes','inclinePercent','ascentM','surface','smoothness','exposed','shaded')} for s in r['segments']],
            'exitPoints': [{'id': f"{r['id']}-x{j}", 'type': e['type'], 'name': e['name'], 'lat': e['lat'], 'lon': e['lon'], 'atM': e['atM'], 'hints': None, 'lastVerified': None} for j, e in enumerate(r['exitPoints'])],
            'amenities': [{'id': f"{r['id']}-a{j}", **a} for j, a in enumerate(r['amenities'])],
            'totalAscentM': r['totalAscentM'], 'shadeShare': None,
            'geometry': r['geometry'],
        })
    tours.append({'id': meta['id'], 'name': meta['name'], 'regionId': 'starnberg-garmisch', 'seasonNotes': meta['seasonNotes'],
                  'verifiedAt': None, 'verifiedBy': None, 'isExample': False, 'routes': out})
json.dump({'_quelle': 'Wege, Belag, Haltestellen, Parkplätze, Bänke, Toiletten: OpenStreetMap über Overture Maps (Release 2026-11-18, ODbL, © OpenStreetMap-Mitwirkende). Höhen: AWS Terrain Tiles (u. a. EU-DEM/SRTM), geglättet. NICHT vor Ort geprüft.',
           'erzeugtAm': '2026-12-15', 'tours': tours}, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
json.dump(prov, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
