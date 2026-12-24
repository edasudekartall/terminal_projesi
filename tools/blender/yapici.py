"""Küçük modelleme kütüphanesi: three.js eksenleri (x sağ, y yukarı, z ön), Blender'a aktarım en sonda."""
import math, os
import numpy as np
import bpy, bmesh

TEX = os.environ.get("DOKU", "/tmp/w/tex")
def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c] + [1.0]

# ad: (renk, pürüz, metal, doku, doku boyu m, normal, ek)
MAT = {
 # mimari
 "mermer": ("#f3ebe2", .10, 0, "mermer", 4.0, None, dict(coat=.35)), "mermer_kucuk": ("#ffffff", .22, 0, "mermer_kucuk", 3.0, None, {}),
 "kakma": ("#8d765c", .14, 0, None, 1, None, dict(coat=.35)), "krem_tas": ("#ffffff", .5, 0, "krem_tas", 3.0, None, {}),
 "koyu_desen": ("#ffffff", .7, 0, "koyu_desen", 1.6, None, {}), "gri_siva": ("#ffffff", .8, 0, "gri_siva", 3, None, {}),
 "yesil_cam": ("#ffffff", .25, 0, "yesil_cam", 3.4, None, dict(emitmap=.62)), "mavi_cam": ("#ffffff", .3, 0, "mavi_cam", 1.0, None, dict(emitmap=.15)),
 "duvar_kagidi": ("#ffffff", .85, 0, "duvar_kagidi", 3.0, None, {}), "nervur_ahsap": ("#e9d6bd", .55, 0, "mese_acik", 1.0, None, {}),
 "pul_desen": ("#ffffff", .6, 0, "pul_desen", 3.2, "pul_n", {}), "kok_ceviz_panel": ("#c9b0a0", .3, 0, "kok_ceviz", 2.4, None, dict(coat=.4)),
 "koyu_cam_panel": ("#0c0f11", .06, 0, None, 1, None, dict(coat=.6)), "aydinlik_kapi": ("#fff1dd", .4, 0, None, 1, None, dict(emit=1.2)),
 "mese_tavan": ("#ffffff", .5, 0, "mese_tavan", 1, "mese_tavan_n", {}), "bakir": ("#b4683f", .34, .75, None, 1, None, {}), "bakir_derz": ("#5e3320", .5, .6, None, 1, None, {}),
 "bakir_cati": ("#ffffff", .42, .55, "bakir_cati", 1, None, {}), "hali_kok": ("#ffffff", 1, 0, "kok_hali", 3.4, "hali_n", {}),
 "beyaz_tavan": ("#efe6da", .9, 0, None, 1, None, {}), "spot": ("#1b1917", .4, .3, None, 1, None, {}), "spot_isik": ("#fff0d6", .4, 0, None, 1, None, dict(emit=6)),
 "kayit": ("#554b40", .45, .5, None, 1, None, {}), "cam_cephe": ("#b9d2d2", .03, 0, None, 1, None, dict(alpha=.12)), "cam": ("#cfe0dc", .03, 0, None, 1, None, dict(alpha=.16)),
 "beton": ("#a39a8e", .8, 0, "gri_siva", 3, None, {}), "paspas": ("#24221f", .95, 0, None, 1, None, {}), "deck": ("#ffffff", .8, 0, "deck", 1.6, None, {}),
 "parke_acik": ("#ffffff", .42, 0, "parke_acik", 1.6, None, {}), "parke_koyu": ("#ffffff", .35, 0, "parke_koyu", 1.6, None, {}), "hali_koyu": ("#ffffff", .95, 0, "hali_koyu", 1, None, {}),
 "led": ("#ffd79a", .5, 0, None, 1, None, dict(emit=7)), "koyu_bant": ("#1d1815", .6, 0, None, 1, None, {}), "kapi": ("#241c18", .45, .2, None, 1, None, {}), "vitrin": ("#ffffff", .4, 0, "raf", 1.5, None, dict(emitmap=.9)),
 "mavi_buz": ("#dfeef0", .5, 0, None, 1, None, dict(alpha=.55)),
 # metal
 "pirinc": ("#bd9c66", .3, 1, None, 1, None, {}), "pirinc_fircali": ("#b6a27e", .42, 1, None, 1, None, {}), "altin": ("#d3ac68", .26, 1, None, 1, None, {}), "bronz": ("#6f4d30", .35, 1, None, 1, None, {}),
 "celik": ("#b9bcbf", .25, 1, None, 1, None, {}), "koyu_metal": ("#2b2522", .4, .8, None, 1, None, {}), "bakir_parlak": ("#c07748", .25, 1, None, 1, None, {}), "ayna": ("#dfe5e6", .02, 1, None, 1, None, {}),
 # ahşap, taş
 "mese": ("#ffffff", .5, 0, "mese", 1.2, None, {}), "mese_acik": ("#ffffff", .5, 0, "mese_acik", 1.2, None, {}), "ceviz": ("#ffffff", .4, 0, "ceviz", 1.2, None, {}), "kok_ceviz": ("#ffffff", .18, 0, "kok_ceviz", 1.3, None, dict(coat=.7)),
 "koyu_kok": ("#7a5344", .14, 0, "kok_ceviz", 1.3, None, dict(coat=.7)), "yesil_mermer": ("#ffffff", .08, 0, "yesil_mermer", 1.5, None, dict(coat=.5)), "beyaz_mermer": ("#ffffff", .15, 0, "beyaz_mermer", 1.6, None, dict(coat=.3)), "koyu_mermer": ("#ffffff", .12, 0, "koyu_mermer", 1.0, None, dict(coat=.4)),
 "bej_mermer": ("#ffffff", .15, 0, "bej_mermer", 1.2, None, dict(coat=.4)), "beyaz_kompozit": ("#efeae1", .35, 0, None, 1, None, {}), "siyah_lake": ("#15110f", .15, 0, None, 1, None, dict(coat=.6)), "beyaz_lake": ("#f3f0ea", .12, 0, None, 1, None, dict(coat=.7)),
 # döşeme
 "kadife_yesil": ("#123f35", .75, 0, None, 1, None, dict(sheen=.6)), "koyu_dokuma": ("#23211e", .92, 0, "hasir", .3, "hasir_n", dict(tint=1)), "deri_krem": ("#ded0b4", .42, 0, None, 1, None, {}), "deri_siyah": ("#191715", .38, 0, None, 1, None, {}),
 "hasir": ("#ffffff", .85, 0, "hasir", .34, "hasir_n", {}), "keten": ("#c9bca6", .95, 0, None, 1, None, {}), "deri_zeytin": ("#565438", .45, 0, None, 1, None, {}), "deri_bordo": ("#6e1720", .42, 0, None, 1, None, {}), "deri_taba": ("#a67e58", .42, 0, None, 1, None, {}),
 "koltuk_desen": ("#ffffff", .9, 0, "koltuk_desen", .8, None, {}), "gri_desen": ("#ffffff", .9, 0, "gri_desen", 1.0, None, {}), "gri_kumas": ("#b7b2ab", .92, 0, None, 1, None, dict(sheen=.3)), "beyaz_kumas": ("#f2efe9", .9, 0, None, 1, None, {}),
 "bej_kumas": ("#b7a48c", .92, 0, None, 1, None, {}), "taba_kadife": ("#7a4b2b", .8, 0, None, 1, None, dict(sheen=.5)), "deri_pas": ("#8a3f22", .4, 0, None, 1, None, {}), "deri_turuncu": ("#d9601c", .4, 0, None, 1, None, {}), "deri_kirmizi": ("#7c161b", .38, 0, None, 1, None, {}),
 "perde": ("#5d4a3f", .9, 0, None, 1, None, {}), "kahve_kumas": ("#4b3a30", .9, 0, None, 1, None, {}), "deri_adacayi": ("#a9a184", .45, 0, None, 1, None, {}),
 "hali_yesil": ("#ffffff", 1, 0, "hali_yesil", 3.2, None, {}), "kok_hali": ("#ffffff", 1, 0, "kok_hali", 3.4, "hali_n", {}), "hali_suit": ("#ffffff", 1, 0, "hali_suit", 4.4, None, {}), "seccade": ("#ffffff", 1, 0, "seccade", 3.0, None, {}),
 # diğer
 "abajur": ("#fff3df", .8, 0, None, 1, None, dict(emit=1.7)), "ampul": ("#ffe2b0", .4, 0, None, 1, None, dict(emit=9)), "fume_cam": ("#3a2c24", .04, 0, None, 1, None, dict(alpha=.62)), "ince_cam": ("#dfe8e6", .03, 0, None, 1, None, dict(alpha=.22)),
 "yaprak": ("#1f4a22", .45, 0, None, 1, None, {}), "yaprak_acik": ("#3f6b2c", .5, 0, None, 1, None, {}), "sarmasik": ("#2c5227", .55, 0, None, 1, None, {}), "govde": ("#6b5138", .85, 0, None, 1, None, {}), "toprak": ("#2a2018", 1, 0, None, 1, None, {}),
 "cicek_sari": ("#f0c21c", .7, 0, None, 1, None, {}), "cicek_limon": ("#ecdf5a", .7, 0, None, 1, None, {}), "cicek_turuncu": ("#e2581d", .6, 0, None, 1, None, {}), "cicek_mor": ("#4a1c5e", .7, 0, None, 1, None, {}), "cicek_beyaz": ("#f4f0e8", .6, 0, None, 1, None, {}),
 "seramik": ("#5a4a40", .5, 0, None, 1, None, {}), "seramik_koyu": ("#211d1c", .3, 0, None, 1, None, {}), "seramik_bej": ("#b9a78f", .35, 0, None, 1, None, {}), "ekran_siyah": ("#0a0b0d", .1, 0, None, 1, None, {}), "gri_plastik": ("#b9b9b4", .45, 0, None, 1, None, {}), "koyu_plastik": ("#25272a", .5, 0, None, 1, None, {}),
 "ucus": ("#ffffff", .4, 0, "ucus", 0, None, dict(emitmap=1.3)), "ekran_dev": ("#ffffff", .4, 0, "ekran_dev", 0, None, dict(emitmap=1.0)), "ekran_dikey": ("#ffffff", .4, 0, "ekran_dikey", 0, None, dict(emitmap=1.0)), "mor_tablo": ("#ffffff", .5, 0, "mor_tablo", 0, None, {}),
 "mavi_pano": ("#ffffff", .15, 0, "mavi_pano", 0, None, dict(coat=.5)), "raf": ("#ffffff", .5, 0, "raf", 0, None, dict(emitmap=.7)), "sarap": ("#ffffff", .4, 0, "sarap", 0, None, dict(emitmap=.8)), "yesil_led": ("#48e07a", .5, 0, None, 1, None, dict(emit=3)), "oyun_turuncu": ("#e0632a", .8, 0, None, 1, None, {}), "cakil": ("#e6e1d8", .8, 0, None, 1, None, {}),
}
_img = {}
def image(name, data=False):
    k = (name, data)
    if k not in _img:
        im = bpy.data.images.load(f"{TEX}/{name}.jpg"); im.name = name
        if data: im.colorspace_settings.name = "Non-Color"
        _img[k] = im
    return _img[k]
def material(name):
    m = bpy.data.materials.get(name)
    if m: return m
    col, rough, metal, tex, tile, nrm, ex = MAT[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; I = b.inputs
    I["Base Color"].default_value = hexc(col); I["Roughness"].default_value = rough; I["Metallic"].default_value = metal
    if ex.get("coat"): I["Coat Weight"].default_value = ex["coat"]; I["Coat Roughness"].default_value = .06
    if ex.get("emit"): I["Emission Color"].default_value = hexc(col); I["Emission Strength"].default_value = ex["emit"]
    if "alpha" in ex: I["Alpha"].default_value = ex["alpha"]; m.surface_render_method = "BLENDED"
    if tex:
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = image(tex)
        if col.lower() != "#ffffff":
            mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs["Factor"].default_value = 1
            c = hexc(col); 
            if ex.get("tint"): c = [min(1, v * 6) for v in c[:3]] + [1]
            mx.inputs[7].default_value = c; nt.links.new(t.outputs[0], mx.inputs[6]); nt.links.new(mx.outputs[2], I["Base Color"])
        else: nt.links.new(t.outputs[0], I["Base Color"])
        if ex.get("emitmap"): nt.links.new(t.outputs[0], I["Emission Color"]); I["Emission Strength"].default_value = ex["emitmap"]
    if nrm:
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = image(nrm, True); n = nt.nodes.new("ShaderNodeNormalMap"); n.inputs["Strength"].default_value = .8
        nt.links.new(t.outputs[0], n.inputs["Color"]); nt.links.new(n.outputs[0], I["Normal"])
    return m

# ---------------------------------------------------------------- geometri: her parça (V[n,3], F[list], UV|None)
def rot(a, axis="y"):
    c, s = math.cos(a), math.sin(a)
    return np.array({"y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "x": [[1, 0, 0], [0, c, -s], [0, s, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis])
def T(g, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
    V, F, U = g; V = np.asarray(V, float) * np.asarray(s)
    if rz: V = V @ rot(math.radians(rz), "z").T
    if rx: V = V @ rot(math.radians(rx), "x").T
    if ry: V = V @ rot(math.radians(ry), "y").T
    return V + [x, y, z], F, U
def join(*gs):
    V, F, U, o, any_uv = [], [], [], 0, any(g[2] is not None for g in gs)
    for v, f, u in gs:
        V.append(np.asarray(v, float)); F += [[i + o for i in q] for q in f]; U.append(u if u is not None else np.full((len(v), 2), np.nan)); o += len(v)
    return np.concatenate(V), F, (np.concatenate(U) if any_uv else None)
def _bm(bm):
    bm.verts.index_update(); V = np.array([[v.co.x, v.co.z, -v.co.y] for v in bm.verts]); F = [[v.index for v in f.verts] for f in bm.faces]; bm.free(); return V, F, None
def box(w, h, d, r=0.0, seg=2):
    """Merkezi taban ortasında kutu; r yuvarlatma."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= w; v.co.y *= d; v.co.z = (v.co.z + .5) * h
    if r > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, .49 * min(w, h, d)), segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    return _bm(bm)
def cushion(w, h, d, e=.35, n=10):
    """Yumuşak minder: süperelipsoit."""
    V, F = [], []; pw = lambda c: math.copysign(abs(c) ** e, c)
    for i in range(n + 1):
        ph = -math.pi / 2 + math.pi * i / n
        for j in range(2 * n):
            th = 2 * math.pi * j / (2 * n); cp = pw(math.cos(ph)); V.append((w / 2 * cp * pw(math.cos(th)), h / 2 + h / 2 * math.copysign(abs(math.sin(ph)) ** .7, math.sin(ph)), d / 2 * cp * pw(math.sin(th))))
    for i in range(n):
        for j in range(2 * n): a, b = i * 2 * n + j, i * 2 * n + (j + 1) % (2 * n); F.append([a, a + 2 * n, b + 2 * n, b])
    return np.array(V), F, None
def lathe(prof, seg=28, a0=0, a1=360):
    full = abs(a1 - a0) >= 360; n = seg if full else seg + 1; V, F = [], []
    for j in range(n):
        a = math.radians(a0 + (a1 - a0) * j / seg)
        for r, y in prof: V.append((r * math.cos(a), y, r * math.sin(a)))
    m = len(prof)
    for j in range(seg):
        k = (j + 1) % n
        for i in range(m - 1): F.append([j * m + i, j * m + i + 1, k * m + i + 1, k * m + i])
    return np.array(V), F, None
def cyl(r, h, seg=20, r2=None, cap=True):
    r2 = r if r2 is None else r2; return lathe(([(0, 0)] if cap else []) + [(r, 0), (r2, h)] + ([(0, h)] if cap else []), seg)
def rcyl(r, y0, y1, b=.01, seg=32, bs=3):
    q = [(r - b + b * math.sin(t), y0 + b - b * math.cos(t)) for t in np.linspace(0, math.pi / 2, bs + 1)]; p = [(r - b + b * math.cos(t), y1 - b + b * math.sin(t)) for t in np.linspace(0, math.pi / 2, bs + 1)]
    return lathe([(0, y0)] + q + p + [(0, y1)], seg)
def sphere(r, seg=12, sy=1): return lathe([(r * math.cos(t), r * sy * math.sin(t)) for t in np.linspace(-math.pi / 2, math.pi / 2, seg // 2 + 1)], seg)
def tube(path, r=.01, seg=8, closed=False):
    P = np.asarray(path, float); n = len(P); V, F = [], []
    tan = (np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else np.gradient(P, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True) + 1e-9
    up = np.array([0, 1, 0.0]) if abs(tan[0][1]) < .9 else np.array([1, 0, 0.0]); rr = r if np.ndim(r) else np.full(n, r)
    for i in range(n):
        u = np.cross(tan[i], up); 
        if np.linalg.norm(u) < 1e-5: u = np.array([1, 0, 0.0])
        u /= np.linalg.norm(u); w = np.cross(u, tan[i]); up = w
        for j in range(seg): a = 2 * math.pi * j / seg; V.append(P[i] + rr[i] * (math.cos(a) * u + math.sin(a) * w))
    for i in range(n if closed else n - 1):
        k = (i + 1) % n
        for j in range(seg): F.append([i * seg + j, i * seg + (j + 1) % seg, k * seg + (j + 1) % seg, k * seg + j])
    if not closed: F += [list(range(seg))[::-1], [(n - 1) * seg + j for j in range(seg)]]
    return np.array(V), F, None
def bend(pts, r=.05, n=5):
    """Köşeleri yuvarlatılmış kırık çizgi."""
    P = [np.asarray(p, float) for p in pts]; out = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); q = min(r, lu * .45, lv * .45); p0, p1 = b + u / lu * q, b + v / lv * q
        for t in np.linspace(0, 1, n): out.append((1 - t) ** 2 * p0 + 2 * t * (1 - t) * b + t * t * p1)
    return np.array(out + [P[-1]])
def poly(pts, y0, y1, b=.0, inner=None):
    """2B çokgeni (x,z) yükselt; b üst/alt pah."""
    from mathutils.geometry import tessellate_polygon
    P = np.asarray(pts, float); area = np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
    if area < 0: P = P[::-1]
    n = len(P); d = np.roll(P, -1, 0) - np.roll(P, 1, 0); nr = np.stack([d[:, 1], -d[:, 0]], 1); nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-9
    lv = [(y0, 0)] if b == 0 else [(y0, -b), (y0 + b, 0)]; lv += [(y1, 0)] if b == 0 else [(y1 - b, 0), (y1 - .3 * b, -.3 * b), (y1, -b)]
    V = [(p[0] + o * q[0], y, p[1] + o * q[1]) for y, o in lv for p, q in zip(P, nr)]; F = []
    for k in range(len(lv) - 1):
        for i in range(n): j = (i + 1) % n; F.append([k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j])
    tri = tessellate_polygon([[(p[0], p[1], 0) for p in P]]); top = (len(lv) - 1) * n
    F += [[top + i for i in t] for t in tri] + [[i for i in t[::-1]] for t in tri]
    return np.array(V), F, None
def stadium(w, d, n=14):
    r = d / 2; return [(w / 2 - r + r * math.cos(a), r * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, n)] + [(-w / 2 + r + r * math.cos(a), r * math.sin(a)) for a in np.linspace(math.pi / 2, 3 * math.pi / 2, n)]
def rrect(w, d, r, n=6):
    out = []
    for sx, sz, a in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        for t in np.linspace(0, 90, n): q = math.radians(a + t); out.append((sx * (w / 2 - r) + r * math.cos(q), sz * (d / 2 - r) + r * math.sin(q)))
    return out
def ribbon(path, y0, y1, t=0.0):
    """Dikey bant (x,z yolu); t kalınlık. UV metre."""
    P = np.asarray(path, float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); n = len(P)
    y0 = np.broadcast_to(np.asarray(y0, float), n); y1 = np.broadcast_to(np.asarray(y1, float), n)
    d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; nr = np.stack([-d[:, 1], d[:, 0]], 1)
    if t == 0:
        V = np.concatenate([np.c_[P[:, 0], y0, P[:, 1]], np.c_[P[:, 0], y1, P[:, 1]]]); U = np.concatenate([np.c_[L, y0], np.c_[L, y1]])
        return V, [[i, i + 1, n + i + 1, n + i] for i in range(n - 1)], U
    A, B = P + nr * t / 2, P - nr * t / 2; V, U, F = [], [], []
    for Q in (A, B): V += [np.c_[Q[:, 0], y0, Q[:, 1]], np.c_[Q[:, 0], y1, Q[:, 1]]]; U += [np.c_[L, y0], np.c_[L, y1]]
    for Q, off in ((A, 0), (B, t)): V += [np.c_[Q[:, 0], y1, Q[:, 1]]]; U += [np.c_[L, y1 + off]]
    for i in range(n - 1): F += [[i, n + i, n + i + 1, i + 1], [2 * n + i, 2 * n + i + 1, 3 * n + i + 1, 3 * n + i], [4 * n + i, 5 * n + i, 5 * n + i + 1, 4 * n + i + 1]]
    k = 6 * n
    for i in (0, n - 1): V.append(np.array([[A[i, 0], y0[i], A[i, 1]], [A[i, 0], y1[i], A[i, 1]], [B[i, 0], y1[i], B[i, 1]], [B[i, 0], y0[i], B[i, 1]]])); U.append(np.array([[0, y0[i]], [0, y1[i]], [t, y1[i]], [t, y0[i]]])); F.append([k, k + 1, k + 2, k + 3]); k += 4
    return np.concatenate(V), F, np.concatenate(U)
def shell(rf, y0, top, phm, lean=0.0, th=.05, nf=22, nt=9, sx=1.0, sz=1.0, bulge=0.0):
    """Sarmal koltuk kabuğu. rf(t) yarıçap, top(phi) üst kenar, phm(t) açıklık (derece, arkadan). Ön +z."""
    def srf(off):
        V = []
        for i in range(nt + 1):
            t = i / nt
            for j in range(nf + 1):
                ph = math.radians((2 * j / nf - 1) * phm(t)); y = y0 + (top(abs(math.degrees(ph))) - y0) * t; r = rf(t) - off
                V.append((sx * r * math.sin(ph), y, -sz * r * math.cos(ph) - lean * t * t * max(0, math.cos(ph))))
        return V
    A, B = srf(0), srf(th); n = nf + 1; m = (nt + 1) * n; F = []
    for i in range(nt):
        for j in range(nf): a = i * n + j; F += [[a, a + 1, a + n + 1, a + n], [m + a, m + a + n, m + a + n + 1, m + a + 1]]
    ed = [j for j in range(n)] + [i * n + nf for i in range(1, nt + 1)] + [nt * n + j for j in range(nf - 1, -1, -1)] + [i * n for i in range(nt - 1, 0, -1)]
    for a, b in zip(ed, ed[1:] + ed[:1]): F.append([a, m + a, m + b, b])
    return np.array(A + B), F, None
def quad(w, h, y=0, z=0):
    return np.array([[-w / 2, y, z], [w / 2, y, z], [w / 2, y + h, z], [-w / 2, y + h, z]]), [[0, 1, 2, 3]], np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float)

def leaf(L, W, droop=.4, n=4, fold=.15):
    """Tek yaprak: +y yönünde çıkar, z'ye doğru sarkar."""
    V, F = [], []
    for i in range(n + 1):
        t = i / n; w = W / 2 * math.sin(math.pi * min(1, .08 + t * .92)) ** .8 if i < n else .001; a = droop * t; y, z = L * t * math.cos(a), L * t * math.sin(a)
        V += [(-w, y + fold * w, z), (0, y, z), (w, y + fold * w, z)]
    for i in range(n): a = i * 3; F += [[a, a + 1, a + 4, a + 3], [a + 1, a + 2, a + 5, a + 4]]
    return np.array(V), F, None

class Model:
    def __init__(s): s.p = []
    def add(s, mat, *gs, smooth=40):
        for g in gs: s.p.append((mat, g, smooth))
        return s
    def boxuv(s, V, F, tile):
        """Yüz başına baskın eksene göre metre UV (köşe döngüsü sırası)."""
        out = []
        for f in F:
            P = V[f]; nrm = np.zeros(3)
            for i in range(len(P)): a, b = P[i], P[(i + 1) % len(P)]; nrm += np.cross(a, b)
            k = int(np.argmax(np.abs(nrm))); uv = P[:, [2, 1]] if k == 0 else P[:, [0, 2]] if k == 1 else P[:, [0, 1]]; out.append(uv / tile)
        return np.concatenate(out)
    def build(s, name, coll=None):
        mats = []; V, F, MI, SM, UV = [], [], [], [], []; o = 0
        for mat, (v, f, u), sm in s.p:
            if mat not in mats: mats.append(mat)
            v = np.asarray(v, float); tile = MAT[mat][4] or 1
            if u is None: luv = s.boxuv(v, f, tile)
            else:
                u = np.asarray(u, float); idx = [i for q in f for i in q]; luv = u[idx] / (tile if MAT[mat][4] else 1)
                if np.isnan(luv).any(): bx = s.boxuv(v, f, tile); luv = np.where(np.isnan(luv), bx, luv)
            V.append(v); F += [[i + o for i in q] for q in f]; MI += [mats.index(mat)] * len(f); SM += [sm] * len(f); UV.append(luv); o += len(v)
        V = np.concatenate(V); me = bpy.data.meshes.new(name); me.from_pydata(np.c_[V[:, 0], -V[:, 2], V[:, 1]].tolist(), [], F)
        for m in mats: me.materials.append(material(m))
        me.polygons.foreach_set("material_index", MI); l = me.uv_layers.new(name="UVMap"); l.data.foreach_set("uv", np.concatenate(UV).astype(np.float32).ravel())
        me.validate(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38)); me.update()
        ob = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(ob); return ob
