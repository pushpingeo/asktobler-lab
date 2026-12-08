# Path B: DuckDB reads the atlas's GeoParquet copy over HTTPS and answers in one query per group,
# clipped to the exact 15 km circle (not just the box), with no cap.
import duckdb, time, json, sys
lon, lat, rkm, label = float(sys.argv[1]), float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
B = "https://data.asktobler.com/osm/2026-11-29/scotland/"
con = duckdb.connect(); con.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
import math
dlat = rkm/111.32; dlon = rkm/(111.32*math.cos(math.radians(lat)))
w,s,e,n = lon-dlon, lat-dlat, lon+dlon, lat+dlat
#print(con.execute(f"DESCRIBE SELECT * FROM '{B}community.parquet'").fetchall())
out = {"label": label, "groups": {}}
T = time.time()
for g in ["utilities","community","transport","landuse","water","buildings"]:
    t = time.time()
    q = f"""SELECT count(*) FILTER (WHERE true) AS in_box,
              count(*) FILTER (WHERE ST_Distance_Sphere(ST_Centroid(geometry), ST_Point({lon},{lat})) <= {rkm*1000}) AS in_circle
            FROM '{B}{g}.parquet'
            WHERE bbox.xmax >= {w} AND bbox.xmin <= {e} AND bbox.ymax >= {s} AND bbox.ymin <= {n}"""
    r = con.execute(q).fetchone()
    out["groups"][g] = {"in_box": r[0], "in_15km": r[1], "s": round(time.time()-t, 2)}
    print(g, out["groups"][g], flush=True)
out["total_s"] = round(time.time()-T, 2)
print(json.dumps(out))
