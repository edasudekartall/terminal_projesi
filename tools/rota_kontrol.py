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
# kontrol noktalarında duran kişiler ve hat içi yürüyüş
KN = D["sim"]["kontrol"]; kotu = 0
def dene(ad, g, pay, haric=()):
    global kotu
    for n, o in obs:
        if n not in haric and o.distance(g) < pay: print("  kontrol:", ad, n, round(o.distance(g), 2)); kotu += 1
for h in KN["hatlar"]:
    for i, p in enumerate(h["sira"]): dene("sıra", LineString([p, h["koseOn"], h["koy"]]), .25); dene("dağılma", LineString([h["al"], h["koseSon"], h["dagil"][i]]), .25)
    dene("geçiş", LineString([h["koy"], h["kapiOn"], h["kapiSon"], h["arama"], h["al"]]), .25)
for g in KN["gorevliler"]: dene(g["gorev"], Point(g["konum"]), .25, [k["esya"] for k in KN["kabinler"]] if g["tur"] == "pasaport" else ())
for p in KN["bagaj"]["bekle"]: dene("bagaj bekleme", Point(p), .25)
print(kotu, "sıkışık kontrol noktası")
# eşya-eşya ve eşya-duvar çakışması (iki kat, aynı yükseklikte)
from yerlestir import Yer
C = Yer(D["spaces"], D["walls"], D["openings"], D["catalog"], D["items"], None).cakisan()
for a, b, m in C: print("  üst üste:", a["id"], b if isinstance(b, str) else b["id"], round(m, 2))
print(len(C), "üst üste eşya")
sys.exit(1 if bad or kotu or C else 0)
