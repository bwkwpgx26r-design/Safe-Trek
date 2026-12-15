import os, sys, pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.parquet as pq
from pyarrow import fs
s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options="http://127.0.0.1:46247", tls_ca_file_path=os.path.expanduser("~/.ccr/ca-bundle.crt"))
R = "overturemaps-us-west-2/release/2026-11-18.0"
import json
areas = json.loads(os.environ["AREAS"]) if os.environ.get("AREAS") else {"osterseen": (11.28, 47.74, 11.35, 47.81), "eibsee": (10.95, 47.44, 11.00, 47.47)}
which = sys.argv[1]
path = {"seg": "theme=transportation/type=segment", "infra": "theme=base/type=infrastructure", "water": "theme=base/type=water", "cover": "theme=base/type=land_cover"}[which]
d = ds.dataset(f"{R}/{path}", filesystem=s3, format="parquet")
cols = {"seg": ["id","subtype","class","subclass","names","road_surface","connectors","geometry","bbox"],
        "infra": ["id","subtype","class","names","geometry","bbox","source_tags"], "water": ["id","subtype","class","names","geometry","bbox"], "cover": ["id","subtype","geometry","bbox"] }[which]
cols = [c for c in cols if c in d.schema.names]
for name, (x0,y0,x1,y1) in areas.items():
    F = lambda k: pc.field(("bbox", k))
    f = (F("xmax") > x0) & (F("xmin") < x1) & (F("ymax") > y0) & (F("ymin") < y1)
    t = d.to_table(columns=cols, filter=f)
    pq.write_table(t, f"/home/user/osm/{name}_{which}.parquet")
    print(name, which, t.num_rows, flush=True)
