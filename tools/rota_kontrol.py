"""Yürüyüş ağı duvar, huni ve büyük eşyalardan geçiyor mu? Çıktı boşsa sorun yok."""
import json, math, os, sys
from shapely.geometry import LineString, Point, Polygon, box
from shapely import affinity
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import kabuk as K
D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../data/terminal.json"))); cat = {c["id"]: c for c in D["catalog"]}; ops = {}
for o in D["openings"]: ops.setdefault(o["wallId"], []).append(o)
bad = []; obs = []
for w in D["walls"]:
    if (w.get("baseY") or 0) > 1 or w["kind"] == "cam_cephe": continue
    g = LineString(w["path"]).buffer(max(w["thickness"] / 2, .05))
    for o in ops.get(w["id"], []): g = g.difference(Point(o["at"]).buffer(o["width"] / 2 - .1))
    obs.append((w["id"], g))
for n, (x, z, r, own) in K.FUNNELS.items(): obs.append(("huni-" + n, Point(x, z).buffer(r)))
for i in D["items"]:
    c = cat[i["catalogId"]]
    if i["position"][1] > .5 or c["category"] == "zemin" or i["catalogId"] in ("metal-dedektor", "sedan-uzun", "cam-asansor", "dairesel-merdiven"): continue
    d = c["dims"]; obs.append((i["id"], affinity.translate(affinity.rotate(box(-d["w"] / 2, -d["d"] / 2, d["w"] / 2, d["d"] / 2), -i["rotation"], origin=(0, 0)), i["position"][0], i["position"][2])))
N = D["sim"]["nodes"]
for a, b in D["sim"]["edges"]:
    L = LineString([(N[a][0], N[a][2]), (N[b][0], N[b][2])])
    for n, g in obs:
        q = L.intersection(g).length
        if q > .12: bad.append((a, b, n, round(q, 2)))
for q in bad: print(*q)
print(len(bad), "çakışma")
# eşya-eşya ve eşya-duvar çakışması
S = [(n, g) for n, g in obs if g.area > 0]; k = 0
for i in range(len(S)):
    for j in range(i + 1, len(S)):
        if S[i][1].intersects(S[j][1]):
            a = S[i][1].intersection(S[j][1]).area; m = min(S[i][1].area, S[j][1].area)
            if a > .12 * m and a > .05 and not (S[i][0].startswith("huni") and "huni" in S[j][0]) and "duvar" not in S[i][0][:0]: 
                if S[j][0] in [x["id"] for x in D["items"]]: print("  üst üste:", S[i][0], S[j][0], round(a, 2)); k += 1
