"""Mimari: çatılar, huniler, cephe, duvarlar, döşemeler, giriş. data/terminal.json + tools/kabuk.py -> Blender nesneleri."""
import sys, os, json, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "../.."); sys.path[:0] = [HERE, os.path.join(HERE, "..")]
import numpy as np, bpy, bmesh
from scipy.spatial import Delaunay
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import unary_union
import kabuk as K
from yapici import *
from mobilya import lamp
D = json.load(open(ROOT + "/data/terminal.json"))
R = math.radians
ENT = (-2.4, 18.85)

class Arch:
    """Köşe döngüsü UV'li, malzeme başına yüz biriktirici."""
    def __init__(s): s.m = Model(); s.open = Model()
    def solid(s, mat, *g): s.m.add(mat, *g)
    def surf(s, mat, *g): s.open.add(mat, *g)
def finish(name, model, recalc):
    o = model.build(name)
    if recalc:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    return o

# ------------------------------------------------------------------ çatı
def clip(V, F, f):
    """Üçgenleri f>=0 bölgesine kırp."""
    V = [tuple(v) for v in V]; f = list(f); out = []; cache = {}
    def cut(a, b):
        k = (min(a, b), max(a, b))
        if k not in cache: t = f[a] / (f[a] - f[b]); cache[k] = len(V); V.append(tuple(np.array(V[a]) + t * (np.array(V[b]) - V[a]))); f.append(0.0)
        return cache[k]
    for t in F:
        q = []
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            if f[a] >= 0: q.append(a)
            if (f[a] >= 0) != (f[b] >= 0): q.append(cut(a, b))
        for i in range(1, len(q) - 1): out.append([q[0], q[i], q[i + 1]])
    return np.array(V), out
def roof_mesh(lid):
    q = K.LOBES[lid]; ex, ez = q["ec"]; th = np.linspace(0, 2 * np.pi, 180, endpoint=False); rr = K.rim(lid, th)
    pts = [np.c_[ex + rr * k * np.cos(th), ez + rr * k * np.sin(th)] for k in (1.0, .985, .95)]
    g = .85; xs = np.arange(-26, 26, g); X, Z = np.meshgrid(xs, xs * .866 / 1.0); X = X + (np.arange(X.shape[0]) % 2)[:, None] * g / 2; X, Z = X.ravel(), Z.ravel()
    keep = np.hypot(X, Z) < K.rim(lid, np.arctan2(Z, X)) * .925; pts.append(np.c_[X[keep] + ex, Z[keep] + ez]); base = np.concatenate(pts)
    F = K.funnels_of(lid); extra = []
    for fx, fz, r0 in F:
        base = base[np.hypot(base[:, 0] - fx, base[:, 1] - fz) > 5.2]
        a = np.linspace(0, 2 * np.pi, 48, endpoint=False)
        for i, r in enumerate(r0 + (5.4 - r0) * np.linspace(0, 1, 22) ** 2.1): b = a + (i % 2) * np.pi / 48; extra.append(np.c_[fx + r * np.cos(b), fz + r * np.sin(b)])
    if lid != "orta":   # orta çatıyla birleştiği eğride sık noktalar: ek yeri düzgün otursun
        a = np.linspace(0, 2 * np.pi, 360, endpoint=False); ox, oz = K.LOBES["orta"]["ec"]; D_ = K.orta_disi(base[:, 0], base[:, 1]); base = base[(D_ < -.35) | (D_ > 1.9)]
        for i, o in enumerate((-.2, 0, .2, .45, .75, 1.1, 1.5)): r = K.rim("orta", a) + o; extra.append(np.c_[ox + r * np.cos(a), oz + r * np.sin(a)])
    P = np.concatenate([base] + extra); ok = np.hypot(P[:, 0] - ex, P[:, 1] - ez) <= K.rim(lid, np.arctan2(P[:, 1] - ez, P[:, 0] - ex)) + 1e-6; P = P[ok]
    T_ = Delaunay(P).simplices; c = P[T_].mean(1); good = np.hypot(c[:, 0] - ex, c[:, 1] - ez) < K.rim(lid, np.arctan2(c[:, 1] - ez, c[:, 0] - ex))
    for fx, fz, r0 in F: good &= np.hypot(c[:, 0] - fx, c[:, 1] - fz) > r0 * .998
    T_ = [list(t) for t in T_[good]]
    if lid != "orta":
        P, T_ = clip(P, T_, np.hypot(P[:, 0], P[:, 1]) - 18.98)
        P, T_ = clip(P, T_, np.maximum(K.height("orta", P[:, 0], P[:, 1]) - K.height(lid, P[:, 0], P[:, 1]) + .02, K.orta_disi(P[:, 0], P[:, 1]) + .2))
    return P, T_
NSTR = 48; STR_TILE = 16
def flow_uv(P, T_, F):
    """Hunilere akan şerit UV'si (karmaşık potansiyel); köşe döngüsü başına."""
    P = np.asarray(P); T_ = np.asarray(T_); Q = P[T_]; C = Q.mean(1); u = np.zeros(Q.shape[:2]); v = np.zeros(Q.shape[:2])
    for fx, fz, r0 in F:
        a0 = np.arctan2(C[:, 1] - fz, C[:, 0] - fx)[:, None]; a = np.arctan2(Q[..., 1] - fz, Q[..., 0] - fx); u += a0 + (a - a0 + np.pi) % (2 * np.pi) - np.pi; v += np.log(np.hypot(Q[..., 0] - fx, Q[..., 1] - fz) + 1e-6)
    k = NSTR / STR_TILE / (2 * np.pi); return np.stack([u * k, v * k], 2).reshape(-1, 2)
def raw(name, V, F, uv, mat, smooth=True):
    V = np.asarray(V, float); me = bpy.data.meshes.new(name); me.from_pydata(np.c_[V[:, 0], -V[:, 2], V[:, 1]].tolist(), [], [list(map(int, f)) for f in F]); me.materials.append(material(mat)); me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.asarray(uv, np.float32).ravel())
    if smooth: me.shade_smooth()
    me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def orient(P, T_, up):
    P = np.asarray(P); T_ = np.asarray(T_); a, b, c = P[T_[:, 0]], P[T_[:, 1]], P[T_[:, 2]]; s = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])  # x,z düzleminde + ise normal -y
    fl = (s > 0) == up; T_ = T_.copy(); T_[fl] = T_[fl][:, ::-1]; return T_
def edges_of(T_):
    from collections import Counter
    c = Counter(); d = {}
    for t in T_:
        for i in range(3): a, b = int(t[i]), int(t[(i + 1) % 3]); k = (min(a, b), max(a, b)); c[k] += 1; d[k] = (a, b)
    return [d[k] for k, n in c.items() if n == 1]
def birlesik(lid, x, z):
    """Orta çatının saçağı yan çatıya burada mı karışıyor? (saçak burnu konmaz)"""
    if abs(K.orta_disi(x, z)) > .16: return False
    return any(math.hypot(x - K.LOBES[l]["ec"][0], z - K.LOBES[l]["ec"][1]) < K.LOBES[l]["er"] and K.height("orta", x, z) < K.height(l, x, z) + .02 for l in ("bati", "dogu"))
def roofs():
    out = []
    for lid in K.LOBES:
        P, T_ = roof_mesh(lid); F = K.funnels_of(lid); y = K.surface(lid, P[:, 0], P[:, 1]); Tu, Td = orient(P, T_, True), orient(P, T_, False)
        out.append(raw("cati_" + lid, np.c_[P[:, 0], y, P[:, 1]], Tu, flow_uv(P, Tu, F) * 1.0, "bakir_cati")); out.append(raw("tavan_" + lid, np.c_[P[:, 0], y - K.THICK, P[:, 1]], Td, flow_uv(P, Td, F), "mese_tavan"))
        # saçak kenarı: yuvarlak burun
        E = edges_of(Tu); V, FF = [], []; q = K.LOBES[lid]
        for a, b in E:
            if y[a] < .3 or y[b] < .3 or all(birlesik(lid, *P[i]) for i in (a, b)): continue
            base = len(V)
            for i in (a, b):
                d = np.array([P[i, 0] - q["ec"][0], P[i, 1] - q["ec"][1]]); d /= np.linalg.norm(d); rimd = abs(np.linalg.norm(P[i] - q["ec"]) - K.rim(lid, math.atan2(P[i, 1] - q["ec"][1], P[i, 0] - q["ec"][0]))) < .05; o = .24 if rimd else 0
                for t in np.linspace(0, math.pi, 7): V.append((P[i, 0] + d[0] * o * math.sin(t), y[i] - K.THICK / 2 + K.THICK / 2 * math.cos(t), P[i, 1] + d[1] * o * math.sin(t)))
            for k in range(6): FF.append([base + k, base + k + 1, base + 8 + k, base + 7 + k])
        m = Model(); m.add("bakir", (np.array(V), FF, None)); o = m.build("sacak_" + lid); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.002); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); out.append(o)
    return out
def ceil_grad(x, z, e=.05): return np.array([(K.ceiling(x + e, z) - K.ceiling(x - e, z)) / (2 * e), (K.ceiling(x, z + e) - K.ceiling(x, z - e)) / (2 * e)])
def downlights():
    m = Model(); rnd = random.Random(3); pts = []; O = K.OUTLINE.buffer(2.5); fs = [(x, z) for x, z, r, o in K.FUNNELS.values()]; pos = []
    for _ in range(9000):
        x, z = rnd.uniform(-54, 49), rnd.uniform(-22, 22)
        if not O.contains(Point(x, z)) or min(math.hypot(x - a, z - b) for a, b in fs) < 3.4 or any((x - a) ** 2 + (z - b) ** 2 < 5.0 for a, b in pts): continue
        g = ceil_grad(x, z)
        if np.hypot(*g) > .9 or abs(math.hypot(x, z) - 19) < .5: continue
        pts.append((x, z)); y = float(K.ceiling(x, z)); fx, fz = min(fs, key=lambda q: math.hypot(q[0] - x, q[1] - z)); a = math.degrees(math.atan2(x - fx, z - fz)); pos.append([x, y, z])
        rx = -math.degrees(math.atan(g @ [math.sin(R(a)), math.cos(R(a))])); rz = math.degrees(math.atan(g @ [math.cos(R(a)), -math.sin(R(a))]))
        for s in (-.13, .13):
            m.add("spot", T(T(lathe([(.042, 0), (.075, 0), (.075, .05)], 9), 0, -.05, s), x, y, z, a, rx, rz)); m.add("spot_isik", T(T(lathe([(0, 0), (.042, 0)], 9), 0, -.048, s), x, y, z, a, rx, rz))
    return m.build("tavan_spot"), pos
# ------------------------------------------------------------------ yollar
def arclen(P): return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
def sub(P, L, a, b):
    k = (L > a + 1e-4) & (L < b - 1e-4); f = lambda s: np.array([np.interp(s, L, P[:, 0]), np.interp(s, L, P[:, 1])]); return np.vstack([f(a), P[k], f(b)]), np.concatenate([[a], L[k], [b]])
def rib(path, s0, y0, y1, t):
    V, F, U = ribbon(path, y0, y1, t); U = U.copy(); U[:, 0] += s0; return V, F, U
def project(P, L, at):
    best = (9e9, 0)
    for i in range(len(P) - 1):
        d = P[i + 1] - P[i]; n = d @ d
        if n < 1e-9: continue
        t = np.clip((np.array(at) - P[i]) @ d / n, 0, 1); q = np.linalg.norm(P[i] + t * d - at)
        if q < best[0]: best = (q, L[i] + t * math.sqrt(n))
    return best[1]
WM = dict(cam_yesil_isikli="yesil_cam", cam_bolme="cam", cam_korkuluk="cam")
def walls(A, G):
    ops = {}
    for o in D["openings"]: ops.setdefault(o["wallId"], []).append(o)
    for w in D["walls"]:
        P = np.array(w["path"], float); kind = w["kind"]; h, t = w["height"], w["thickness"]; b = w.get("baseY") or 0.0
        if kind == "cam_cephe": continue
        if kind == "kolon": x, z = P[0]; A.solid("pirinc_fircali", T(cyl(t / 2, 5.1 - b, 40, cap=False), x, b, z)); A.solid("bronz", T(cyl(t / 2 + .02, .12, 40), x, b, z)); continue
        seg = [P[0]]
        for a, c in zip(P, P[1:]): n = max(1, int(np.ceil(np.linalg.norm(c - a) / .9))); seg += [a + (c - a) * k / n for k in range(1, n + 1)]
        P = np.array(seg); L = arclen(P); tot = L[-1]
        if kind == "korkuluk": G.solid("cam", rib(P, 0, b + .05, b + h - .04, .016)); A.solid("mese", rib(P, 0, b + h - .04, b + h + .01, .06)); A.solid("bronz", rib(P, 0, b, b + .05, .05)); continue
        if kind == "cam_bolme":
            G.solid("cam", rib(P, 0, b + .03, b + h - .05, .014)); A.solid("bronz", rib(P, 0, b, b + .03, .05), rib(P, 0, b + h - .05, b + h, .05))
            for s in np.arange(0, tot + .01, max(1.2, tot / max(1, round(tot / 1.5)))): q, _ = sub(P, L, min(s, tot - .01), min(s + .01, tot)); A.solid("bronz", T(box(.035, h, .05), q[0][0], b, q[0][1]))
            for o in ops.get(w["id"], []): c = float(L[np.argmin(np.hypot(*(P - o["at"]).T))]); q, _ = sub(P, L, max(0, c - o["width"] / 2), min(tot, c + o["width"] / 2)); door(A, G, o, q, b, t)
            continue
        if kind == "isikli_panel":
            A.solid("krem_tas", rib(P, 0, b + .28, b + .42, t), rib(P, 0, b + h - .75, b + h, t + .1)); A.solid("pirinc_fircali", rib(P, 0, b, b + .28, t + .03)); A.solid("yesil_cam", rib(P, 0, b + .42, b + h - .75, t - .16)); A.solid("koyu_bant", rib(P, 0, b + h - .3, b + h - .27, t + .11)); A.solid("led", rib(P, 0, b + h - .775, b + h - .75, t - .02)); n = max(1, round(tot / 3.4))
            for i in range(n + 1): s = tot * i / n; q, _ = sub(P, L, max(0, s - .2), min(tot, s + .2)); A.solid("krem_tas", rib(q, s, b + .4, b + h - .74, t + .02))
            continue
        def tops(q): return np.minimum(K.ceiling(q[:, 0], q[:, 1]) + .06, 99) if w.get("toCeiling") else np.full(len(q), b + h)
        mat = WM.get(w["material"], w["material"]); lay = []; y = b
        if w.get("base"): lay.append((b, b + .24, "pirinc_fircali", t + .03)); y = b + .24
        slot = w.get("slot"); up = w.get("upper"); top = None; cap = w.get("topCap")
        if slot: lay += [(y, b + slot[0], mat, t), (b + slot[0], b + slot[1], "koyu_bant", t - .1)]; y = b + slot[1]
        if up: lay.append((y, b + up["from"], mat, t)); lay.append((b + up["from"], b + up["from"] + .03, "bronz", t + .01)); y = b + up["from"] + .03; mat = up["material"]
        if cap: lay += [(y, None, mat, t), ("cap", .14, cap, t + .04)]
        else: lay.append((y, None, mat, t))
        cuts = sorted((max(.02, s - o["width"] / 2), min(tot - .02, s + o["width"] / 2), o) for o in ops.get(w["id"], []) for s in [project(P, L, o["at"])]); spans = []; s = 0
        for a, c, o in cuts: spans += [(s, a, 0, None), (a, c, o["height"], o)]; s = c
        spans.append((s, tot, 0, None))
        for a, c, lo, o in spans:
            if c - a < .03: continue
            q, _ = sub(P, L, a, c); tp = tops(q)
            for l in lay:
                if l[0] == "cap": A.solid(l[2], rib(q, a, tp - l[1], tp + .005, l[3])); continue
                y0, y1, mt, th = l; y0 = max(y0, b + lo); y1 = tp - (.14 if cap else 0) if y1 is None else np.minimum(tp, y1)
                if np.max(y1) - y0 < .02: continue
                A.solid(mt, rib(q, a, y0, np.maximum(y1, y0 + .005), th))
            if w.get("rounded"): A.solid(mat, rib(q, a, tp, tp + .05, t * .7))
            if o: door(A, G, o, q, b, t)
def door(A, G, o, q, b, t):
    a, c = q[0], q[-1]; mid = (a + c) / 2; d = c - a; W = np.linalg.norm(d); ang = math.degrees(math.atan2(-d[1], d[0])); H = o["height"]; pl = lambda g: T(g, mid[0], b, mid[1], ang); fr = "bronz"
    A.solid(fr, pl(T(box(.07, H, t + .05), -W / 2 + .035)), pl(T(box(.07, H, t + .05), W / 2 - .035)), pl(T(box(W, .07, t + .05), y=H - .07)))
    if o["kind"] == "kapi": A.solid("kapi", pl(T(box(W - .16, H - .08, .05), y=.005))); A.solid("pirinc", pl(T(box(.03, .9, .09), W / 2 - .18, .7)))
    elif o["kind"] == "aydinlik_kapi": A.solid("aydinlik_kapi", pl(T(box(W - .16, H - .08, .04), y=.005)))
    else:
        n = 2 if W < 2 else 4 if W > 3 else 2
        for i in range(n): x = -W / 2 + .07 + (W - .14) * (i + .5) / n; G.solid("cam", pl(T(box((W - .14) / n - .03, H - .14, .014), x, .04))); A.solid(fr, pl(T(box(.03, H - .08, .05), x - (W - .14) / n / 2 + .015)))
# ------------------------------------------------------------------ zemin ve döşemeler
def flat(pg, y, down=False):
    """Delikli çokgen -> üçgenler."""
    from mathutils.geometry import tessellate_polygon
    out = []
    for g in ([pg] if pg.geom_type == "Polygon" else [q for q in pg.geoms if q.geom_type == "Polygon"]):
        if g.area < .02: continue
        rings_ = [list(g.exterior.coords)[:-1]] + [list(r.coords)[:-1] for r in g.interiors]; tri = tessellate_polygon([[(x, z, 0) for x, z in r] for r in rings_]); V = np.array([(x, y, z) for r in rings_ for x, z in r])
        if not len(tri): continue
        out.append((V, [list(map(int, t)) for t in orient(V[:, [0, 2]], tri, not down)], None))
    return out
FIN = dict(mermer="mermer", mermer_kucuk="mermer_kucuk", paspas="paspas", hali_koyu="hali_koyu", hali_kok="hali_kok", parke_acik="parke_acik", parke_koyu="parke_koyu", beton="beton", ahsap_deck="deck")
def dots(clear):
    """Kahverengi daire kakmalar: hunilerden yayılan kavisli diziler."""
    rnd = random.Random(9); fs = [(x, z) for x, z, r, o in K.FUNNELS.values()]; out = []; O = unary_union([K.OUTLINE.buffer(-.4), Polygon([(-5.5, 17), (.7, 17), (1.2, 22.6), (-6, 22.6)])])
    seeds = [(fx + 2.6 * math.cos(a), fz + 2.6 * math.sin(a)) for fx, fz in fs for a in np.linspace(0, 2 * math.pi, 9, endpoint=False) + rnd.random()]
    for x, z in seeds:
        nx = 0.0; s = 0
        for _ in range(260):
            g = np.zeros(2)
            for fx, fz in fs: d = np.array([x - fx, z - fz]); g += d / (d @ d)
            g /= np.linalg.norm(g) + 1e-9; x += g[0] * .1; z += g[1] * .1; s += .1
            if s >= nx:
                r = rnd.choice((.07, .1, .13, .17, .2)); nx = s + rnd.uniform(.55, 1.15); p = Point(x, z)
                if O.contains(p) and not clear.contains(p) and all((x - a) ** 2 + (z - b) ** 2 > (r + c + .22) ** 2 for a, b, c in out): out.append((x, z, r))
    return out
def floors(A0, A1):
    clear = unary_union([Polygon(s["polygon"]).buffer(0) for s in D["spaces"] if s["floorId"] == "giris" and s["finish"] != "mermer"])
    fun = unary_union([Point(x, z).buffer(r * .97) for x, z, r, o in K.FUNNELS.values()]); zz = np.linspace(17.6, 23.2, 12); wd = np.array([portal(z)[0] - .02 for z in zz]); ves = Polygon([(ENT[0] - w, z) for w, z in zip(wd, zz)] + [(ENT[0] + w, z) for w, z in zip(wd[::-1], zz[::-1])]); base = unary_union([K.OUTLINE.difference(clear), ves])
    for g in flat(base, 0): A0.surf("mermer", g)
    for s in D["spaces"]:
        pg = Polygon(s["polygon"]).buffer(0)
        if s["floorId"] == "giris" and s["finish"] != "mermer":
            for g in flat(pg if s["type"] == "terrace" else pg.intersection(K.OUTLINE), .0 if s["type"] != "terrace" else .03): A0.surf(FIN[s["finish"]], g)
    for x, z, r in dots(clear.buffer(.2)): A0.surf("kakma", (np.array([(x + r * math.cos(a), .003, z + r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 18, endpoint=False)]), [list(range(18))[::-1]], None))
    for x, z, r, o in K.FUNNELS.values(): A0.surf("koyu_bant", T(lathe([(r + .16, .004), (r - .1, .004)], 40), x, 0, z))
    cf = {"bati": 5.5, "dogu": 3.5}
    for sl in D["slabs"]:
        pg = Polygon(sl["polygon"], sl.get("holes") or []).buffer(0).buffer(-.17 if "dogu" in sl["id"] else 0); e, th = sl["elevation"], sl["thickness"]; left = pg
        for s in D["spaces"]:
            if s["floorId"] != "asma": continue
            q = Polygon(s["polygon"]).buffer(0).intersection(left)
            if q.area < .3: continue
            for g in flat(q, e): A1.surf(FIN[s["finish"]], g)
            left = left.difference(q.buffer(.001))
        for g in flat(left, e): A1.surf("parke_acik", g)
        for g in flat(pg, e - th, True): A1.surf("beyaz_tavan", g)
        for r in [pg.exterior, *pg.interiors] if pg.geom_type == "Polygon" else [x for p in pg.geoms for x in (p.exterior, *p.interiors)]:
            c = np.array(r.coords); inside = K.OUTLINE.buffer(-.35)
            A1.surf("mese", ribbon(c, e - th - .01, e + .004, .0)); 
            q = [i for i in range(len(c)) if inside.contains(Point(c[i]))]
        # alt yüz spotları
        rnd = random.Random(5); pp = []
        for _ in range(2500):
            x, z = rnd.uniform(pg.bounds[0], pg.bounds[2]), rnd.uniform(pg.bounds[1], pg.bounds[3])
            if pg.buffer(-.7).contains(Point(x, z)) and all((x - a) ** 2 + (z - b) ** 2 > 3.6 for a, b in pp): pp.append((x, z)); A1.surf("spot_isik", T(lathe([(0, 0), (.05, 0)], 10), x, e - th - .005, z)); A1.surf("koyu_bant", T(lathe([(.05, 0), (.075, 0)], 12), x, e - th - .004, z))
        LIGHTS.append(("slab", [(x, e - th - .05, z) for x, z in pp]))
LIGHTS = []
# ------------------------------------------------------------------ cephe
def facade(A, G):
    c = np.array(K.OUTLINE.exterior.coords); L = arclen(c); n = int(L[-1] / .4); s = np.linspace(0, L[-1], n + 1); P = np.c_[np.interp(s, L, c[:, 0]), np.interp(s, L, c[:, 1])]; y1 = K.ceiling(P[:, 0], P[:, 1]) + .05
    # giriş açıklığı
    ent = (np.abs(P[:, 0] - ENT[0]) < 3.0) & (P[:, 1] > 0); lo = np.where(ent, 9.0, 0.0); ok = (y1 > .1) & ~ent; i = 0
    q = np.where(ent)[0]; q = np.r_[q[0] - 1, q, q[-1] + 1]; q = q[np.argsort(P[q, 0])]; X = np.unique(np.r_[np.linspace(P[q[0], 0], P[q[-1], 0], 40), [ENT[0] + e * d for e in (-1, 1) for d in (2.74, 2.76, 2.79, 2.82)]]); Z_ = np.interp(X, P[q, 0], P[q, 1]); L_ = np.array([float(kemer(z, x - ENT[0], .23)) for x, z in zip(X, Z_)]); U_ = K.ceiling(X, Z_) + .05
    G.surf("cam_cephe", ribbon(np.c_[X, Z_], L_, U_)); A.surf("kayit", rib(np.c_[X, Z_], 0, U_ - .14, U_, .16))
    for d in (-1.7, 0, 1.7): x = ENT[0] + d; z = float(np.interp(x, X, Z_)); y0 = float(np.interp(x, X, L_)); A.surf("kayit", T(box(.075, float(np.interp(x, X, U_)) - y0, .26), x, y0, z))
    for y in (5.2, 8.0): A.surf("kayit", rib(np.c_[X, Z_], 0, y, y + .05, .07))
    while i < n:
        if not (ok[i] and ok[i + 1]): i += 1; continue
        j = i
        while j < n and ok[j + 1] and ent[j + 1] == ent[i]: j += 1
        if j > i: k = slice(i, j + 1); G.surf("cam_cephe", ribbon(P[k], lo[k], y1[k])); A.surf("kayit", rib(P[k], 0, lo[k], lo[k] + .1, .16), rib(P[k], 0, y1[k] - .14, y1[k], .16))
        i = max(j, i + 1)
    step = 4
    for i in range(0, n, step):
        if not ok[i]: continue
        a, b = P[max(0, i - 1)], P[min(n, i + 1)]; ang = math.degrees(math.atan2(-(b - a)[1], (b - a)[0])); A.surf("kayit", T(box(.075, float(y1[i] - lo[i]), .26), P[i, 0], float(lo[i]), P[i, 1], ang))
    for y in (2.72, 5.2, 8.0):
        for i in range(n):
            if y1[i] > y + .3 and y1[i + 1] > y + .3 and lo[i] < y: A.surf("kayit", rib(P[i:i + 2], 0, y, y + .05, .07))
    for o in D["openings"]:   # cephedeki cam çıkış kapıları
        if o["wallId"] == "cephe": i = int(np.argmin(np.hypot(*(P - o["at"]).T))); e = P[min(n, i + 1)] - P[max(0, i - 1)]; e = e / np.linalg.norm(e) * o["width"] / 2; door(A, G, o, np.array([o["at"] - e, o["at"] + e]), 0, .16)
    # ara fener camı: orta çatı ile yan çatılar arası
    th = np.linspace(-np.pi, np.pi, 721); X, Z = 19 * np.cos(th), 19 * np.sin(th); hc = K.height("orta", X, Z) - K.THICK + .04
    for lid in ("bati", "dogu"):
        inn = K.in_disc(lid, X, Z, .6); hs = K.height(lid, X, Z) - .05; o = inn & (hc > hs + .12); i = 0; idx = np.where(o)[0]
        for g in np.split(idx, np.where(np.diff(idx) > 1)[0] + 1):
            if len(g) < 3: continue
            G.surf("cam_cephe", ribbon(np.c_[X[g], Z[g]], hs[g], hc[g])); A.surf("kayit", rib(np.c_[X[g], Z[g]], 0, hs[g], hs[g] + .1, .14))
            for i in g[::9]: A.surf("kayit", T(box(.06, float(hc[i] - hs[i]), .18), X[i], float(hs[i]), Z[i], math.degrees(-th[i]) + 90))
# ------------------------------------------------------------------ giriş ve merdiven
GZ = 18.5   # portalın en dar yeri: iç kayar kapı
def portal(z):
    """Giriş portalının kum saati kesiti: (yarı genişlik, yükseklik, üs)."""
    if z <= GZ: q = ((GZ - z) / 2.7) ** 1.8; return 2.55 + .55 * q, 3.5 + 1.0 * q, 2.35
    q = (z - GZ) / 6.6; return 2.55 + 4.6 * q ** 1.5, 3.5 + 1.35 * q ** 1.2, 2.35 + .25 * q
def kemer(z, dx, off=0):
    a, b, p = portal(z); r = np.clip(np.abs(dx) / (a + off), 0, 1); return (b + off) * (1 - r ** p) ** (1 / p)
def entrance(A, G):
    ex = ENT[0]; n = 49
    def sec(z, off=0, dz=0):
        a, b, p = portal(z); out = []
        for t in np.linspace(0, math.pi, n): c, s = math.cos(t), math.sin(t); out.append((ex + (a + off) * math.copysign(abs(c) ** (2 / p), c), max(0, (b + off) * abs(s) ** (2 / p)), z + dz))
        return out
    def loft(mat, S, flip=False, i0=0, i1=n):
        S = [np.array(q[i0:i1]) for q in S]; k_ = len(S[0]); V = np.concatenate(S); m = len(S); U = np.array([((i0 + i) / (n - 1) * 9.0, S[k][0][2]) for k in range(m) for i in range(k_)]); F = [[k * k_ + i, k * k_ + i + 1, (k + 1) * k_ + i + 1, (k + 1) * k_ + i] for k in range(m - 1) for i in range(k_ - 1)]; F = [f[::-1] for f in F] if flip else F; A.surf(mat, (V, F, U))
    Z = np.linspace(15.8, 25.1, 32); I = Z[Z <= 19.3]; O = np.r_[19.0, Z[Z > 19.0]]
    loft("mese", [sec(z) for z in Z]); loft("krem_tas", [sec(z, .22) for z in I], True); loft("krem_tas", [sec(Z[0]), sec(Z[0], .22)])
    loft("bakir_cati", [sec(z, .22 + .5 * ((z - 19) / 6.1), -.25 * (z - 19) / 6.1) for z in O], True); loft("bakir", [sec(25.1), sec(25.1, .3, .1), sec(25.1, .72, -.25)])
    # panel derzleri: enine halkalar ve şaşırtmalı boyuna çizgiler
    R_ = [16.7, 17.6, 19.4, 20.5, 21.7, 22.95, 24.1]
    for z in R_: loft("koyu_bant", [sec(z, -.012), sec(z + .03, -.012)])
    for k, (z0, z1) in enumerate(zip([15.8] + R_, R_ + [25.1])):
        for t in range(3 + 3 * (k % 2), 46, 6):
            W = [(z, sec(z, -.012)) for z in np.linspace(z0, z1, 5)]; P = []
            for z, q in W: u = np.subtract(q[t + 1], q[t - 1]); u = u / np.linalg.norm(u) * .014; P += [np.array(q[t]) - u, np.array(q[t]) + u]
            A.surf("koyu_bant", (np.array(P), [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(4)], None))
    # iç kayar cam kapı ve kemer camı
    xs = np.linspace(-2.5, 2.5, 41); T1 = kemer(GZ, xs) - .02
    for i in range(40):
        l = 2.62 if abs(xs[i] + xs[i + 1]) < 2.5 else 0
        if min(T1[i], T1[i + 1]) > l: G.surf("cam_cephe", ribbon([(ex + xs[i], GZ), (ex + xs[i + 1], GZ)], l, T1[i:i + 2]))
    for x in (-1.25, 1.25): A.solid("kayit", T(box(.1, float(kemer(GZ, x)) if abs(x) < 1 else 2.75, .16), ex + x, 0, GZ))
    w = 1.955 * (portal(GZ)[0] * (1 - (2.76 / 3.5) ** 2.35) ** (1 / 2.35)); A.solid("kayit", T(box(w, .16, .2), ex, 2.6, GZ)); loft("kayit", [sec(GZ - .05, -.05), sec(GZ + .05, -.05)])
    for x in (-1.83, 1.83): G.solid("cam", T(box(1.05, 2.5, .015), ex + x, .05, GZ - .1)); A.solid("kayit", *[T(box(.06, 2.55, .05), ex + x + e, .02, GZ - .1) for e in (-.54, .54)], *[T(box(1.1, .06, .05), ex + x, y, GZ - .1) for y in (.02, 2.52)])
    # rüzgârlık camı ve kavisli döner kapı (çiçekler camın içinde, ahşap saçağın altında durur)
    zc = 23.2; ac = portal(zc)[0]; top = lambda x: float(kemer(zc, x, -.03))
    xs = np.linspace(-ac + .05, ac - .05, 61); T1 = np.array([top(x) for x in xs]); lo = np.where(np.abs(xs) < 1.85, 2.95, 0.0)
    for i in range(60):
        if T1[i] - lo[i] < .05: continue
        l = max(lo[i], lo[i + 1]); G.surf("cam_cephe", ribbon([(ex + xs[i], zc), (ex + xs[i + 1], zc)], l, [max(l, T1[i]), max(l, T1[i + 1])]))
    for x in (-3.9, -2.9, -1.85, 1.85, 2.9, 3.9): A.solid("bronz", T(box(.06, top(x), .14), ex + x, 0, zc))
    A.solid("bronz", T(box(2 * ac - .2, .08, .12), ex, 0, zc), T(box(2 * ac * (1 - (2.98 / portal(zc)[1]) ** 2.5) ** .4, .07, .1), ex, 2.95, zc))
    for a0, a1 in ((35, 145), (215, 325)): W_ = [(ex + 1.75 * math.sin(R(t)), zc + 1.75 * math.cos(R(t))) for t in np.linspace(a0, a1, 16)]; G.solid("cam", ribbon(W_, .05, 2.6, .02)); A.solid("bronz", ribbon(W_, 0, .07, .06))
    A.solid("bronz", T(rcyl(1.82, 2.6, 2.95, .03, 40), ex, 0, zc)); A.solid("led", T(cyl(1.3, .01, 30), ex, 2.585, zc))
    for a0, a1 in ((26, 34), (326, 334), (146, 154), (206, 214)): W_ = [(ex + 1.68 * math.sin(R(t)), zc + 1.68 * math.cos(R(t))) for t in np.linspace(a0, a1, 6)]; G.solid("cam", ribbon(W_, .05, 2.6, .015)); A.solid("bronz", *[T(box(.05, 2.6, .05), *q) for q in ((W_[0][0], 0, W_[0][1]), (W_[-1][0], 0, W_[-1][1]))])   # açık duran kavisli kanatlar
    A.surf("paspas", T(poly(rrect(3.3, 2.6, .05), 0, .012), ex, 0, 20.1), T(poly(rrect(3.2, 1.6, .05), 0, .012), ex, 0, 25.9)); LIGHTS.append(("entrance", [(ex, 3.2, z) for z in (16.6, 17.7, 20.6)] + [(ex - 3.0, 3.0, 21.4), (ex + 3.0, 3.0, 21.4)]))
def east_stair(A, G):
    c = np.array(K.LOBES["dogu"]["c"]); r0, r1, a0, a1, H, n = 14.2, 15.4, -51.4, -20.8, 3.5, 20
    Pt = lambda r, a: (c[0] + r * math.cos(R(a)), c[1] + r * math.sin(R(a)))
    for i in range(n): a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n + .15; A.solid("mese_acik", poly([Pt(r0, a), Pt(r1, a), Pt(r1, b), Pt(r0, b)], H * (i + 1) / n - .17, H * (i + 1) / n))
    an = np.linspace(a0, a1, 40); Y = np.interp(an, [a0, a1], [0.05, H])
    for r in (r0, r1): q = [Pt(r, a) for a in an]; A.solid("mese", rib(np.array(q), 0, np.maximum(0, Y - .3), Y + .2, .05), rib(np.array(q), 0, Y + 1.0, Y + 1.05, .06)); G.solid("cam", rib(np.array(q), 0, Y + .2, Y + 1.0, .014))
def build():
    objs = roofs(); sp, pos = downlights(); objs.append(sp); LIGHTS.append(("roof", pos))
    W, F0, F1, FC, EN, G = Arch(), Arch(), Arch(), Arch(), Arch(), Arch()
    walls(W, G); floors(F0, F1); facade(FC, G); entrance(EN, G); east_stair(W, G)
    for nm, a in (("duvar", W), ("zemin", F0), ("asma", F1), ("cephe", FC), ("giris", EN), ("cam", G)):
        if a.m.p: objs.append(finish(nm, a.m, True))
        if a.open.p: objs.append(finish(nm + "_y", a.open, False))
    return objs
if __name__ == "__main__":
    import time; t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); O = build()
    for o in O: print(f"{o.name:14s} {sum(len(p.vertices) - 2 for p in o.data.polygons):7d} {[m.name for m in o.data.materials][:12]}")
    json.dump(LIGHTS, open("/tmp/w/isiklar.json", "w")); print(round(time.time() - t, 1), "s"); bpy.ops.wm.save_as_mainfile(filepath="/tmp/w/mimari.blend")
