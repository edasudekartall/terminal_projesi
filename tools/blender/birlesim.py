"""Ham pişirmeleri gündüz / gün batımı / gece takımlarına çevirir -> web/public/bina/isik"""
import numpy as np, os, sys, json, bpy
from PIL import Image, ImageDraw
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from scipy.ndimage import gaussian_filter, percentile_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gurultu import temizle
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.abspath(HERE + "/../../web/public/bina/isik"); os.makedirs(OUT, exist_ok=True); L = "/tmp/w/lm/"; MAX = 6.0
# gok, gunes1, gunes2, yapay ağırlıkları (renk)
T = {"gunduz": ((1.45, 1.4, 1.35), 1.15, 0, .7, 0), "gunbatimi": ((.42, .27, .24), 0, 1.0, .95, .5), "gece": ((.016, .02, .034), 0, 0, 1.2, 1.2)}
enc = lambda a: (np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055) * 255 + .5).clip(0, 255).astype(np.uint8)
def den(k, g):
    """Gürültüyü gider; pikseller arası sönük boşlukları komşu ışıkla doldur. Sonuç önbelleğe alınır."""
    f, c = f"{L}{k}_{g}.npy", f"{L}temiz_{k}_{g}.npy"
    if not os.path.exists(f): return 0
    if not os.path.exists(c) or os.path.getmtime(c) < os.path.getmtime(f): np.save(c, np.maximum(temizle(np.load(f).astype(np.float32)), 0).astype(np.float16))
    return np.load(c).astype(np.float32)
R = {}
bpy.ops.wm.read_factory_settings(use_empty=True)
for g in ("zemin", "tavan", "ic", "duvar"):
    for k in ("gok", "gunes1", "gunes2", "yapay"): R[k, g] = den(k, g)
for g in ("tavan", "ic"): R["disisik", g] = den("disisik", g)
def yumusat(a, s):
    m = (a.sum(2) > 2e-4).astype(np.float32); w = gaussian_filter(m, s)[..., None]; b = gaussian_filter(a * m[..., None], (s, s, 0)) / np.maximum(w, 1e-4); return np.where(w > .05, b, a)
for q in R:
    if q[1] in ("duvar", "ic") and not np.isscalar(R[q]): R[q] = yumusat(R[q], 1.6 if q[1] == "duvar" else 1.0)
KAZANC = {"tavan": 1.4, "zemin": 1.0, "duvar": 1.12, "ic": 1.12}   # fotoğraflardaki açık meşe tavana göre
def comb(t, g): c, a, b, y, d = T[t]; return ODA.get(g, 1) * KAZANC[g] * (R["gok", g] * np.array(c) + a * R["gunes1", g] + b * R["gunes2", g] + y * R["yapay", g] + (d * R["disisik", g] if g in ("tavan", "ic") else 0))
def ac(k):
    """Halı ve mobilya altındaki karanlık hücreleri çevresindeki ışığa yaklaştır (eşyalar bu ızgaradan aydınlanır)."""
    for n in (5, 5, 7): k = np.maximum(k, .93 * np.dstack([percentile_filter(k[..., i], 70, size=n) for i in range(3)]))
    return k
# kapalı odalar (mescit, WC, crew lounge, bagaj) kendi armatürleriyle daha aydınlık
D = json.load(open(HERE + "/../../data/terminal.json")); KAPALI = unary_union([Polygon(q["polygon"]).buffer(.12) for q in D["spaces"] if q["type"] in ("prayer", "wc", "crew", "baggage")]); ODA = {}
def oda():
    from isikuv import GRUP
    bpy.ops.wm.open_mainfile(filepath="/tmp/w/mimari_lm.blend")
    for g, ns in GRUP.items():
        if g == "tavan": continue
        W, H = BOY[g]; im = Image.new("L", (W, H)); d = ImageDraw.Draw(im)
        for n in ns:
            me = bpy.data.objects[n].data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers["isik"].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2) * (W, H)
            for f in me.polygons:
                c = f.center + f.normal * .15
                if c.z < 3.45 and KAPALI.contains(Point(c.x, -c.y)): d.polygon([tuple(q) for q in uv[f.loop_start:f.loop_start + f.loop_total]], fill=255, outline=255)
        ODA[g] = 1 + 1.7 * (np.asarray(im) > 0)[..., None]
BOY = {"zemin": (2048, 1024), "duvar": (2048, 2048), "ic": (1536, 1536)}; oda()
# ızgara: zemin haritası 208x104; üst kat 'ic' atlasındaki yukarı bakan yüzlerden
bpy.ops.wm.open_mainfile(filepath="/tmp/w/mimari_lm.blend"); me = bpy.data.objects["asma_y"].data; me.calc_loop_triangles(); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers["isik"].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2); co = np.array([v.co for v in me.vertices]); rng = np.random.default_rng(1); P, Q = [], []
for t in me.loop_triangles:
    if t.normal.z < .7: continue
    n = max(3, int(t.area * 14)); r = rng.random((n, 2)); r = np.where(r.sum(1, keepdims=True) > 1, 1 - r, r); w = np.c_[1 - r.sum(1), r]; P.append(w @ co[list(t.vertices)]); Q.append(w @ uv[list(t.loops)])
P, Q = np.concatenate(P), np.concatenate(Q); gx, gy = ((P[:, 0] + 54) * 2).astype(int).clip(0, 207), ((-P[:, 1] + 26) * 2).astype(int).clip(0, 103)
def fill(a, m):
    a = a * m[..., None]; w = m.astype(float)
    for s in (1.2, 3, 8, 30): g, q = gaussian_filter(a, (s, s, 0)), gaussian_filter(w, s); miss = w < .5; f = g / np.maximum(q, 1e-5)[..., None]; a = np.where((miss & (q > .02))[..., None], f, a); w = np.where(miss & (q > .02), 1, w)
    return a
for t in sys.argv[1].split(",") if len(sys.argv) > 1 else T:
    for g in ("zemin", "tavan", "ic", "duvar"):
        a = comb(t, g); print(t, g, "p50 %.2f p95 %.2f maks %.1f" % (*np.percentile(a.sum(2)[a.sum(2) > .01] / 3, (50, 95)), a.max())); Image.fromarray(enc(a / MAX)[::-1]).save(f"{OUT}/{t}_{g}.jpg", quality=90, subsampling=0)
    z = comb(t, "zemin")[::-1]
    im = [np.asarray(Image.fromarray(z[..., i].astype(np.float32)).resize((208, 104), Image.BOX)) for i in range(3)]; k0 = np.dstack(im); m = k0.sum(2) > .02; Image.fromarray(enc(gaussian_filter(ac(fill(k0, m)), (.8, .8, 0)) / MAX)).save(f"{OUT}/{t}_kat0.png")
    a = comb(t, "ic"); H, W = a.shape[:2]; v = a[(Q[:, 1] * H).astype(int).clip(0, H - 1), (Q[:, 0] * W).astype(int).clip(0, W - 1)]; s = np.zeros((104, 208, 3)); n = np.zeros((104, 208)); np.add.at(s, (gy, gx), v); np.add.at(n, (gy, gx), 1); k1 = s / np.maximum(n, 1)[..., None]; Image.fromarray(enc(gaussian_filter(ac(fill(k1, n > 0)), (.8, .8, 0)) / MAX)).save(f"{OUT}/{t}_kat1.png")
