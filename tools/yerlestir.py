"""Boş odaları doldurur ve üst üste binen eşyaları ayırır (build_data.py kullanır). Rastgelelik yok: aynı girdi aynı sonucu verir."""
import math
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
import kabuk as K

ASILI = {"dalga-avize", "tup-avize", "kure-avize"}
SERBEST = {"cam-asansor", "dairesel-merdiven", "perde", "perde-kisa", "metal-dedektor"}   # yapıya ait ya da içinden geçilen
KISI = 0.26

def iz(c, x, z, rot):
    """Eşyanın yerdeki izi; eni boyuna eşit olanlar yuvarlak sayılır (yürüyüş kuralıyla aynı)."""
    w, d = c["dims"]["w"], c["dims"]["d"]
    if abs(w - d) < 0.05 and c["category"] != "yapi" or c["id"] == "cam-butik": return Point(x, z).buffer(w / 2 * 0.96, quad_segs=12)
    if c["id"].startswith("organik-masa"): return affinity.translate(affinity.rotate(affinity.scale(Point(0, 0).buffer(1), w / 2 * 0.93, d / 2 * 0.93), -rot, origin=(0, 0)), x, z)
    return affinity.translate(affinity.rotate(box(-w / 2, -d / 2, w / 2, d / 2), -rot, origin=(0, 0)), x, z)

class Yer:
    def __init__(s, spaces, walls, openings, catalog, items, put):
        s.cat = {c["id"]: c for c in catalog}; s.items, s.put, s.sp = items, put, {q["id"]: q for q in spaces}
        s.kapi = {}
        for o in openings: s.kapi.setdefault(o["wallId"], []).append(o)
        s.wd = {w["id"]: w for w in walls}; s.duvar = {}
        for w in walls:
            if w["kind"] == "cam_cephe": continue
            g = Point(w["path"][0]).buffer(w["thickness"] / 2) if w["kind"] == "kolon" else LineString(w["path"]).buffer(max(w["thickness"] / 2, 0.04), cap_style="flat")
            for o in s.kapi.get(w["id"], []): g = g.difference(Point(o["at"]).buffer(o["width"] / 2 - 0.08))
            s.duvar.setdefault((w["floorId"], w.get("baseY") or 0), []).append((w["id"], g))
        s.eksik = []

    def duvarlar(s, kat): return [g for (f, _), l in s.duvar.items() if f == kat for _, g in l]
    def yerde(s, i): return i["catalogId"] not in ASILI | SERBEST and s.cat[i["catalogId"]]["category"] not in ("zemin", "aydinlatma", "arac")
    def aralik(s, i): y = i["position"][1]; return y, y + s.cat[i["catalogId"]]["dims"]["h"]
    def izi(s, i): return iz(s.cat[i["catalogId"]], i["position"][0], i["position"][2], i["rotation"])
    def tavan(s, g, y, h): return all(float(K.ceiling(x, z)) - y > h + 0.12 for x, z in list(g.convex_hull.exterior.coords)[::3])

    def oda(s, sid, sinir=None):
        q = s.sp[sid]; g = Polygon(q["polygon"]).buffer(0)
        if sinir is not None: g = g.intersection(sinir)
        g = g.difference(unary_union([d.buffer(0.01) for d in s.duvarlar(q["floorId"])])).buffer(-0.02).buffer(0.02)
        return max(g.geoms, key=lambda p: p.area) if hasattr(g, "geoms") else g

    def doldur(s, sid, liste, icinde, sinir=None, y=0.0, on=0.55, ada=(), floor=None):
        """liste: duvara yaslanacak eşyalar, ada: ortaya konacaklar; icinde: odanın içinden bir nokta. Her eşyanın önü kapıdan yürünerek ulaşılır kalır."""
        floor = floor or s.sp[sid]["floorId"]
        if sinir is not None and sid is None: raise ValueError
        g0 = s.oda(sid, sinir) if sid in s.sp else sinir
        if hasattr(g0, "geoms"): g0 = max(g0.geoms, key=lambda p: p.area)
        if not g0.contains(Point(icinde)):
            s.eksik.append((sid, "oda", "nokta dışarıda")); return
        kapilar = [Point(o["at"]) for wid, l in s.kapi.items() for o in l if s.wd[wid]["floorId"] == floor and Point(o["at"]).distance(g0) < 0.3]
        kap = unary_union([k.buffer(0.62) for k in kapilar]) if kapilar else Point(1e6, 1e6).buffer(1)
        dolu = [s.izi(i) for i in s.items if s.yerde(i) and i["floorId"] == floor and s.izi(i).intersects(g0)]
        def bos(ek):
            f = g0.buffer(-KISI).difference(unary_union(dolu + ek).buffer(KISI - 0.05)) if dolu + ek else g0.buffer(-KISI)
            ps = list(f.geoms) if hasattr(f, "geoms") else [f]
            if not ps or f.is_empty: return None
            return min(ps, key=lambda p: p.distance(kapilar[0])) if kapilar else max(ps, key=lambda p: p.area)
        def ulasir(kon):
            f = bos([k[0] for k in kon])
            if f is None: return False
            if any(f.distance(k) > 0.95 for k in kapilar): return False
            return all(f.distance(k[1]) < 0.36 for k in kon)
        kenar = g0.exterior; n = max(8, int(kenar.length / 0.12))
        def aday(cid):
            c = s.cat[cid]; w, d, h = (c["dims"][k] for k in "wdh"); out = []
            for k in range(n):
                t = kenar.length * k / n; p = kenar.interpolate(t); a, b = kenar.interpolate((t - w * 0.4) % kenar.length), kenar.interpolate((t + w * 0.4) % kenar.length)
                tx, tz = b.x - a.x, b.y - a.y; l = math.hypot(tx, tz)
                if l < w * 0.7: continue                                   # köşe
                nx, nz = -tz / l, tx / l
                if not g0.contains(Point(p.x + nx * 0.15, p.y + nz * 0.15)): nx, nz = -nx, -nz
                rot = math.degrees(math.atan2(nx, nz))
                for e in range(0, 11):
                    m = d / 2 + 0.01 + e * 0.02; x, z = p.x + nx * m, p.y + nz * m; g = iz(c, x, z, rot)
                    if not g0.buffer(0.005).contains(g): continue
                    if g.intersects(kap) or any(g.distance(q) < 0.03 for q in dolu) or not s.tavan(g, y, h): break
                    oz = Point(x + nx * (d / 2 + on * 0.6), z + nz * (d / 2 + on * 0.6))
                    out.append((g, oz, cid, x, z, rot, e)); break
            return out
        A = {c: aday(c) for c in set(liste)}
        en = []; sayac = [0]
        def ara(i, kon):
            nonlocal en
            if len(kon) > len(en): en = list(kon)
            if i == len(liste) or sayac[0] > 2500: return i == len(liste)
            def puan(q):                                                   # duvara yakın, önceki eşyaya bitişik, kapıdan uzak
                yan = min((q[0].distance(k[0]) for k in kon), default=0)
                return q[6] * 0.05 + min(yan, 2.0) * 0.35 - (min(q[0].distance(k) for k in kapilar) * 0.2 if kapilar else 0)
            for q in sorted(A[liste[i]], key=puan):
                if any(q[0].distance(k[0]) < 0.03 or q[0].distance(k[1]) < 0.16 or k[0].distance(q[1]) < 0.16 for k in kon): continue
                sayac[0] += 1
                if sayac[0] > 2500: return False
                if not ulasir(kon + [q]): continue
                if ara(i + 1, kon + [q]): return True
            return False
        ara(0, [])
        for g, _, cid, x, z, rot, _ in en: dolu.append(g); s.put(cid, x, z, rot, sid if sid in s.sp else None, floor, y, "varsayim")
        for c in liste[len(en):]: s.eksik.append((sid, c, "sığmadı"))
        for cid, rot in ada:                                               # ortadaki eşya: çevresi en geniş yer
            c = s.cat[cid]; x0, z0, x1, z1 = g0.bounds; iyi = None; xx = x0
            while xx < x1:
                zz = z0
                while zz < z1:
                    g = iz(c, xx, zz, rot); u = min([g0.exterior.distance(g)] + [q.distance(g) for q in dolu]) if g0.contains(g) else 0
                    if u > 0.62 and (iyi is None or u > iyi[0] + 1e-6) and not g.intersects(kap) and s.tavan(g, y, c["dims"]["h"]): iyi = (u, g, xx, zz)
                    zz += 0.15
                xx += 0.15
            if iyi: dolu.append(iyi[1]); s.put(cid, iyi[2], iyi[3], rot, sid if sid in s.sp else None, floor, y, "varsayim")
            else: s.eksik.append((sid, cid, "ortaya sığmadı"))

    def cakisan(s):
        """Aynı yükseklikte üst üste binen eşya ve eşya-duvar çiftleri."""
        L = [(i, s.izi(i), s.aralik(i)) for i in s.items if s.yerde(i)]; out = []
        for a in range(len(L)):
            i, g, (y0, y1) = L[a]
            for b in range(a + 1, len(L)):
                j, q, (v0, v1) = L[b]
                if y0 < v1 - 0.05 and v0 < y1 - 0.05 and g.intersects(q) and g.intersection(q).area > 0.004: out.append((i, j, g.intersection(q).area))
            if s.cat[i["catalogId"]]["category"] == "dekor": continue      # duvara asılı
            for (f, by), l in s.duvar.items():
                for wid, q in l:
                    if by + s.wd[wid]["height"] < y0 + 0.05 or by > y1 or not g.intersects(q): continue
                    ar = g.intersection(q).area
                    if ar > 0.004: out.append((i, wid, ar))
        return out

    def ayir(s, sabit=()):
        """Önce `sabit` sırası, sonra büyükten küçüğe: her eşya, duvarlara ve kendinden büyüklere değmeyen en yakın yere kayar; 1,8 m içinde yer yoksa kaldırılır."""
        rapor = []; konan = []                                             # (iz, y0, y1, ad)
        duv = [(q, by, by + s.wd[wid]["height"], wid) for (f, by), l in s.duvar.items() for wid, q in l]
        kap = [(Point(o["at"]).buffer(0.6), (s.wd[w].get("baseY") or 0), (s.wd[w].get("baseY") or 0) + 2.3, o["id"]) for w, l in s.kapi.items() for o in l if s.wd[w]["kind"] != "cam_cephe"]
        for sec in sorted((i for i in s.items if s.yerde(i)), key=lambda i: (sabit.index(i["catalogId"]) if i["catalogId"] in sabit else 99, -s.izi(i).area)):
            c = s.cat[sec["catalogId"]]; (y0, y1), x, z = s.aralik(sec), sec["position"][0], sec["position"][2]; dekor = c["category"] == "dekor"
            yakin = lambda l: [q for q in l if q[1] < y1 - 0.05 and q[2] > y0 + 0.05 and q[0].distance(Point(x, z)) < 5]
            dv, kn, kp = [] if dekor else yakin(duv), yakin(konan), yakin(kap); g = s.izi(sec)
            carpan = [q[3] for q in dv if g.intersection(q[0]).area > 0.004] + [q[3] for q in kn if g.intersection(q[0]).area > 0.004]
            if carpan:
                alan = s.sp.get(sec["spaceId"]); ic = Polygon(alan["polygon"]).buffer(0.05) if alan else None; yeni = None; eng = [q[0] for q in dv + kn + kp]; gecit = None
                if alan and alan["area"] < 80 and g.area > 0.6:             # büyük eşya küçük odayı ikiye bölmesin
                    serbest = Polygon(alan["polygon"]).buffer(0).difference(unary_union([q[0].buffer(KISI) for q in duv + konan if q[1] < y1 - 0.05 and q[2] > y0 + 0.05 and q[0].distance(Point(x, z)) < 14]))
                    def gecit(h):
                        f = serbest.difference(h.buffer(KISI)); ps = [p.area for p in getattr(f, "geoms", [f]) if p.area > 0.05]
                        return max(ps) / sum(ps) if ps else 0
                eniyi = None
                for adim in range(1, 61):
                    r = adim * 0.03
                    for k in range(32):
                        a = math.pi * 2 * k / 32; px, pz = x + r * math.cos(a), z + r * math.sin(a); h = affinity.translate(g, px - x, pz - z)
                        if any(h.distance(q) < 0.015 for q in eng) or (ic is not None and not ic.contains(Point(px, pz))): continue
                        if gecit:
                            o = gecit(h)
                            if o < 0.93:
                                if eniyi is None or o > eniyi[0] + 0.01: eniyi = (o, (px, pz, h, r))
                                continue
                        yeni = (px, pz, h, r); break
                    if yeni: break
                if not yeni and eniyi and sec["catalogId"] in sabit: yeni = eniyi[1]  # yapısal ekipman kaldırılmaz
                if not yeni: s.items.remove(sec); rapor.append(f"{sec['id']} ({carpan[0]}) kaldırıldı"); continue
                sec["position"][0], sec["position"][2] = round(yeni[0], 3), round(yeni[1], 3); g = yeni[2]; rapor.append(f"{sec['id']} ({carpan[0]}) {yeni[3]:.2f} m kaydı")
            konan.append((g, y0, y1, sec["id"]))
        return rapor
