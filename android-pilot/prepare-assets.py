#!/usr/bin/env python3
"""Build assets from this repository's public data and Natural Earth 5.1.2."""
import json,sys,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
countries=json.load(open(sys.argv[1],encoding="utf8"))
paths=[]
for feature in countries["features"]:
    geo=feature["geometry"]
    polys = [geo["coordinates"]] if geo["type"]=="Polygon" else geo["coordinates"]
    for p in polys:
        ring=p[0]
        if len(ring)<4: continue
        paths.append([[round(x,2),round(y,2)] for x,y,*_ in ring])
def put(name,value):
    (out/name).write_text(json.dumps(value,ensure_ascii=False,separators=(",",":")),encoding="utf8")
put("land.json",paths)
src=root/"data"
grid=json.loads((src/"temperature.json").read_text())
# The full-resolution grid is fetched by the app. Package a lighter 3° archive.
if (grid.get("rows"),grid.get("columns"),grid.get("latMin"),grid.get("lonMin"),grid.get("step")) != (181,360,-90,-180,1):
    raise SystemExit("Unexpected bundled temperature format")
grid={**grid,"rows":61,"columns":120,"step":3,"lonMax":177,"values":[grid["values"][y*360+x] for y in range(0,181,3) for x in range(0,360,3)]}
put("temperature.json",grid)
snapshot=json.loads((src/"snapshot.json").read_text())
put("snapshot.json",{"generatedAt":snapshot["generatedAt"],"events":snapshot["events"]})
cities=json.loads((src/"br-municipios.json").read_text())
if not isinstance(cities,list) or len(cities)<5500: raise SystemExit("Incomplete municipality index")
put("cities.json",cities)
(out/"br-municipios-LICENSE.txt").write_bytes((src/"br-municipios-LICENSE.txt").read_bytes())
