#!/usr/bin/env python3
"""terminal.json üretici (2. aşama: doğu lobu lounge salonu).

Koordinatlar metre. x doğu, z güney (yol tarafı), y yukarı.
Orijin orta hacmin merkezi. Açılar x ekseninden +z yönüne (derece).
Kanıt durumu: dogrulanmis | gorsel_yorum | varsayim
"""
import json, math, random, os

random.seed(7)
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'terminal.json')

CX, CZ, R = 34.7, 1.5, 16.5          # doğu lobu (merkez ve yarıçap: görsel yorum)
FACADE_R = R
# Huniler: lob saçak çemberlerinin (r × 1,14) kesişimleri (prototipteki kabuk modeliyle aynı)
LOBES_RAW = [(-34.7, -1.0, 16.7), (0.0, 0.0, 19.0), (CX, CZ, R)]
def _inter(a, b):
    (ax, az, ar), (bx, bz, br) = a, b
    ra, rb = ar * 1.14, br * 1.14
    dx, dz = bx - ax, bz - az; d = math.hypot(dx, dz)
    k = (d * d + ra * ra - rb * rb) / (2 * d); h = math.sqrt(max(0, ra * ra - k * k))
    mx, mz = ax + dx * k / d, az + dz * k / d
    return [(mx - dz * h / d, mz + dx * h / d), (mx + dz * h / d, mz - dx * h / d)]
FUNNELS = _inter(LOBES_RAW[0], LOBES_RAW[1]) + _inter(LOBES_RAW[1], LOBES_RAW[2])
def glass_r(deg):
    th = math.radians(deg); r = R
    for fx, fz in FUNNELS:
        ft = math.atan2(fz - CZ, fx - CX); fd = math.hypot(fx - CX, fz - CZ)
        if fd > R * 1.14 + 1: continue
        dt = math.atan2(math.sin(th - ft), math.cos(th - ft))
        r += max(0, fd - R - 1.4 * 0.9) * math.exp(-((dt / 0.2) ** 2))
    return r
def garc(a0, a1, inset=0.0, step=3.0):
    n = max(2, int(abs(a1 - a0) / step) + 1)
    return [pol(glass_r(a0 + (a1 - a0) * i / (n - 1)) - inset, a0 + (a1 - a0) * i / (n - 1)) for i in range(n)]
def pol(r, deg, cx=CX, cz=CZ):
    a = math.radians(deg)
    return [round(cx + r * math.cos(a), 3), round(cz + r * math.sin(a), 3)]
def arc(r, a0, a1, step=3.0):
    n = max(2, int(abs(a1 - a0) / step) + 1)
    return [pol(r, a0 + (a1 - a0) * i / (n - 1)) for i in range(n)]

# --- salon sınırı -----------------------------------------------------------
CHORD_DZ = -9.2                        # kuzeydeki Duty Free / restoran şeridi sınırı
ca = math.degrees(math.asin(CHORD_DZ / (R - 0.2)))       # -33.9
A_NW, A_NE = 180 - ca, 360 + ca                          # 213.9, 326.1
SERV_R = 10.5                                            # güneydoğu servis çekirdeği duvarı
SERV_A0, SERV_A1 = 0.0, 110.0

poly = []
poly += garc(SERV_A1, A_NW, 0.2, 1.5)
poly += [pol(R - 0.2, A_NE)]
poly += garc(A_NE, 360, 0.2, 1.5)[1:]
poly += arc(SERV_R, 360, 360 + SERV_A1)  # 0..110 iç yay
poly = [p for i, p in enumerate(poly) if i == 0 or p != poly[i - 1]]

def area(pts):
    s = 0
    for i in range(len(pts)):
        x1, z1 = pts[i]; x2, z2 = pts[(i + 1) % len(pts)]
        s += x1 * z2 - x2 * z1
    return abs(s) / 2

data = {
  "schemaVersion": "0.2.0",
  "meta": {
    "name": "Genel Havacılık (C-VIP) Terminali",
    "units": "m",
    "axes": "x doğu, z güney (yol tarafı), y yukarı; orijin orta hacmin merkezi",
    "updated": "2026-12-22",
    "phase": 2,
    "sources": [
      {"id": "sunum", "title": "C-VIP_TERMINAL_SUNUM.pdf", "note": "s.10–17: alanlar, kat planları, yolcu akışları"},
      {"id": "video", "title": "Tanıtım videosu kareleri (00:54–00:59 Lounges)", "note": "malzeme, mobilya ve ışık referansı"}
    ]
  },
  "envelope": {
    "lobes": [
      {"id": "bati", "name": "Batı lobu", "center": [-34.7, -1.0], "radius": 16.7, "evidence": "dogrulanmis", "source": "sunum s.16 r:1670"},
      {"id": "orta", "name": "Orta hacim", "center": [0.0, 0.0], "radius": 19.0, "evidence": "dogrulanmis", "source": "sunum s.16 r:1900"},
      {"id": "dogu", "name": "Doğu lobu", "center": [CX, CZ], "radius": R, "evidence": "gorsel_yorum", "source": "sunum s.15–16 plan oranı"}
    ],
    "facadeHeight": {"value": 7.0, "evidence": "varsayim", "note": "Lounge bölümünde cam cephenin görünen yüksekliği; çatı birleşimi 3. aşamada"}
  },
  "floors": [
    {"id": "giris", "name": "Giriş katı", "elevation": 0.0, "height": 5.5, "evidence": "varsayim", "note": "±0,00 kabul edildi"},
    {"id": "asma", "name": "Asma kat", "elevation": 5.5, "height": 3.0, "evidence": "varsayim", "note": "Plandaki +5.50 kot etiketine yakın alındı"}
  ],
  "spaces": [
    {"id": "lounge", "name": "Lounge", "type": "lounge", "floorId": "giris",
     "polygon": poly, "capacity": 60, "finish": "mermer_krem",
     "evidence": "gorsel_yorum", "source": "Doğu lobu; sunum s.10 lounge renderı ve video 00:54–00:58",
     "note": "Planda lounge etiketi yok. Konum, Duty Free ve servis çekirdeği arasında kalan alan olarak yorumlandı. Kapasite varsayımdır."},
    {"id": "servis-dogu", "name": "Servis çekirdeği (mescit, WC, crew lounge, bagaj)", "type": "service", "floorId": "giris",
     "polygon": [pol(SERV_R, 0)] + arc(R - 0.2, 0, SERV_A1) + arc(SERV_R, SERV_A1, 0),
     "finish": "tas_acik", "evidence": "gorsel_yorum", "source": "sunum s.15 (etiketli alanlar)"},
    {"id": "dutyfree-dogu", "name": "Duty Free ve alakart restoran şeridi", "type": "dutyfree", "floorId": "giris",
     "polygon": arc(R - 0.2, A_NW, A_NE), "finish": "tas_acik", "evidence": "gorsel_yorum", "source": "sunum s.15 (etiketli alanlar)"}
  ],
  "walls": [],
  "openings": [],
  "catalog": [],
  "items": [],
  "zones": [
    {"id": "landside", "name": "Landside", "kind": "landside", "spaceIds": ["lounge", "dutyfree-dogu"]},
    {"id": "personel", "name": "Personel ve servis", "kind": "personel", "spaceIds": ["servis-dogu"]}
  ],
  "staff": [],
  "navigation": {"nodes": [], "edges": []},
  "scenarios": []
}

# --- duvarlar ---------------------------------------------------------------
W = data["walls"]
W.append({"id": "cephe-lounge-bati", "kind": "cam_cephe", "floorId": "giris", "path": garc(SERV_A1, A_NW, 0.0, 2.3),
          "height": 7.0, "thickness": 0.12, "material": "cam_cephe", "evidence": "gorsel_yorum"})
W.append({"id": "cephe-lounge-kuzeydogu", "kind": "cam_cephe", "floorId": "giris", "path": garc(A_NE, 360, 0.0, 2.3),
          "height": 7.0, "thickness": 0.12, "material": "cam_cephe", "evidence": "gorsel_yorum"})
W.append({"id": "cephe-servis", "kind": "cam_cephe", "floorId": "giris", "path": garc(0, SERV_A1, 0.0, 2.3),
          "height": 7.0, "thickness": 0.12, "material": "cam_cephe", "evidence": "gorsel_yorum"})
W.append({"id": "cephe-dutyfree", "kind": "cam_cephe", "floorId": "giris", "path": garc(A_NW, A_NE, 0.0, 2.3),
          "height": 7.0, "thickness": 0.12, "material": "cam_cephe", "evidence": "gorsel_yorum"})
W.append({"id": "duvar-dutyfree", "kind": "ic_duvar", "floorId": "giris", "path": [pol(R - 0.25, A_NW), pol(R - 0.25, A_NE)],
          "height": 6.4, "upper": {"from": 4.15, "material": "koyu_yildiz"}, "thickness": 0.25, "material": "beyaz_tas", "topBand": "bronz", "evidence": "varsayim"})
W.append({"id": "duvar-servis", "kind": "ic_duvar", "floorId": "giris", "path": arc(SERV_R, 0, SERV_A1, 2.0),
          "height": 5.5, "upper": {"from": 4.15, "material": "koyu_yildiz"}, "thickness": 0.3, "material": "beyaz_tas", "topBand": "bronz", "evidence": "gorsel_yorum",
          "note": "Videoda görülen kavisli beyaz taş panelli duvar"})
W.append({"id": "duvar-servis-bati", "kind": "ic_duvar", "floorId": "giris", "path": [pol(SERV_R, SERV_A1), pol(R - 0.2, SERV_A1)],
          "height": 4.2, "thickness": 0.2, "material": "beyaz_tas", "evidence": "varsayim"})
W.append({"id": "duvar-servis-dogu", "kind": "ic_duvar", "floorId": "giris", "path": [pol(SERV_R, 0), pol(R - 0.2, 0)],
          "height": 4.2, "thickness": 0.2, "material": "beyaz_tas", "evidence": "varsayim"})
W.append({"id": "isikli-panel-bati", "kind": "isikli_panel", "floorId": "giris", "path": arc(R - 1.0, 122, 205, 2.4),
          "height": 3.3, "thickness": 0.08, "material": "oniks_isikli", "evidence": "gorsel_yorum", "note": "Video 00:54–00:56, cam önünde arkadan aydınlatmalı panel"})
W.append({"id": "isikli-panel-kuzeydogu", "kind": "isikli_panel", "floorId": "giris", "path": arc(R - 1.0, 332, 356, 2.4),
          "height": 3.3, "thickness": 0.08, "material": "oniks_isikli", "evidence": "gorsel_yorum"})

data["slabs"] = [{"id": "asma-kat-dogu", "floorId": "asma", "center": [CX, CZ], "inner": 9.6, "outer": R + 0.3,
    "start": -12, "end": 176, "elevation": 5.5, "thickness": 0.35, "railing": "cam_korkuluk", "evidence": "gorsel_yorum",
    "source": "sunum s.16 doğu asma kat yayı; video 00:55 cam korkuluklu üst kat"}]

O = data["openings"]
for i, (a, w) in enumerate([(22, 1.0), (52, 1.8), (86, 1.0)]):
    O.append({"id": f"kapi-servis-{i+1}", "wallId": "duvar-servis", "at": pol(SERV_R, a), "width": w, "height": 2.4,
              "kind": "kapi", "evidence": "varsayim"})
mid = [(pol(R - 0.25, A_NW)[0] + pol(R - 0.25, A_NE)[0]) / 2, CZ + CHORD_DZ - 0.05]
O.append({"id": "giris-dutyfree", "wallId": "duvar-dutyfree", "at": [round(mid[0] - 3.2, 3), round(mid[1], 3)], "width": 3.6, "height": 3.0,
          "kind": "magaza_cephesi", "evidence": "varsayim"})

# --- katalog ----------------------------------------------------------------
C = data["catalog"]
def cat(id, name, category, w, d, h, model, materials, note=""):
    C.append({"id": id, "name": name, "category": category, "dims": {"w": w, "d": d, "h": h}, "model": model,
              "materials": materials, **({"note": note} if note else {})})
cat("tub-koltuk", "Tekli koltuk, bukle kumaş", "oturma", 0.78, 0.78, 0.74, "proc:tub_chair", ["bukle_krem"])
cat("kanepe-kavisli", "Kavisli kanepe", "oturma", 2.7, 1.0, 0.8, "proc:curved_sofa", ["bukle_krem"])
cat("orta-sehpa", "Orta sehpa, koyu taş", "masa", 0.9, 0.9, 0.42, "proc:coffee_table", ["koyu_tas"])
cat("trompet-masa", "Heykelsi masa, beyaz kompozit", "masa", 1.4, 0.9, 0.76, "proc:trumpet_table", ["beyaz_kompozit"])
cat("kademeli-masa", "Kademeli çalışma masası", "masa", 1.9, 1.9, 1.02, "proc:stepped_desk", ["sampanya_metal"], "Sunum s.10 lounge renderı")
cat("yuksek-tabure", "Bar taburesi, yeşil kumaş", "oturma", 0.46, 0.46, 1.0, "proc:bar_stool", ["kadife_yesil", "siyah_metal"])
cat("masa-lambasi", "Masa lambası, pirinç", "aydinlatma", 0.2, 0.2, 0.42, "proc:table_lamp", ["pirinc"])
cat("dalga-avize", "Dalga halka avize", "aydinlatma", 3.6, 2.6, 1.3, "proc:wave_chandelier", ["altin"], "Sunum s.10 ve video 00:57")
cat("kavisli-banko", "Kavisli alçak banko", "banko", 0.55, 0.55, 1.05, "proc:curved_counter", ["beyaz_kompozit", "altin"], "Ölçüler yayın yarıçapından gelir")
cat("saksi-bitki", "Kare saksı ve bitki", "bitki", 0.6, 0.6, 1.5, "proc:planter", ["beyaz_kompozit", "yaprak"])
cat("zeytin-agaci", "Zeytin ağacı, saksılı", "bitki", 1.3, 1.3, 3.6, "proc:olive_tree", ["beyaz_kompozit", "yaprak_zeytin"])
cat("hali-organik", "Organik halı, çatlak desen", "zemin", 9.0, 6.0, 0.015, "proc:organic_rug", ["hali_desen"])
cat("tablo-deniz", "Tablo, deniz", "dekor", 1.6, 0.05, 1.6, "proc:painting", ["tablo"])
cat("tablo-mavi", "Tablo, mavi mermer desen", "dekor", 1.6, 0.05, 1.6, "proc:painting_blue", ["tablo_mavi"], "Sunum s.10")
cat("ekran", "Duvar ekranı", "dekor", 2.2, 0.06, 1.25, "proc:screen", ["ekran"])
cat("orkide", "Beyaz orkide, saksıda", "bitki", 0.3, 0.2, 0.55, "proc:orchid", ["beyaz_kompozit", "cicek_beyaz", "yaprak"], "Dekoratif çiçek")
cat("cicek-kase", "Çiçek aranjmanı, pirinç kase", "bitki", 0.45, 0.45, 0.35, "proc:flower_bowl", ["pirinc", "cicek_beyaz", "cicek_pembe", "yaprak"], "Dekoratif çiçek")
cat("sessiz-oda", "Koyu camlı sessiz oda", "oda", 5.0, 3.8, 3.0, "proc:glass_room", ["koyu_cam", "bronz"])

# --- eşyalar ---------------------------------------------------------------
I = data["items"]
n = {"i": 0}
def item(catalogId, x, z, rot=0.0, y=0.0, evidence="gorsel_yorum", **params):
    n["i"] += 1
    it = {"id": f"{catalogId}-{n['i']:03d}", "catalogId": catalogId, "spaceId": "lounge", "floorId": "giris",
          "position": [round(x, 3), round(y, 3), round(z, 3)], "rotation": round(rot, 1), "evidence": evidence}
    if params: it["params"] = params
    I.append(it)
    return it

def toward(x, z, tx, tz):
    return math.degrees(math.atan2(tx - x, tz - z))   # y ekseni etrafında, +z'ye bakış = 0

# Cam önündeki oturma grupları (kuzeybatı yayı boyunca)
for a in (140, 162, 184):
    cx_, cz_ = pol(12.0, a)
    item("orta-sehpa", cx_, cz_)
    for k, off in enumerate((0, 90, 180, 270)):
        ang = math.radians(off + a)
        px, pz = cx_ + 1.0 * math.cos(ang), cz_ + 1.0 * math.sin(ang)
        item("tub-koltuk", px, pz, toward(px, pz, cx_, cz_))
# Kuzeydoğu cam önü: iki kanepe cama dönük
for a in (338, 350):
    x, z = pol(12.6, a)
    item("kanepe-kavisli", x, z, toward(x, z, *pol(R, a)) + 180, radius=2.4)
    sx, sz = pol(11.1, a)
    item("orta-sehpa", sx, sz)
# Kavisli alçak banko
item("kavisli-banko", CX, CZ, 0, radius=7.5, depth=0.55, start=138, end=206)
# Beyaz heykelsi masalar banko önünde
for a in (150, 192):
    x, z = pol(9.2, a)
    item("trompet-masa", x, z, a + 90)
    for s in (-1, 1):
        bx, bz = pol(9.2, a + s * 9)
        item("tub-koltuk", bx, bz, toward(bx, bz, x, z))
# Çalışma adası: halı + kademeli masalar + taburelar + lambalar + avizeler
hx, hz = pol(3.4, 245)
item("hali-organik", hx, hz, 12)
for (dx, dz) in ((-2.6, -1.0), (0.4, 1.3), (2.9, -0.9)):
    x, z = hx + dx, hz + dz
    item("kademeli-masa", x, z, random.uniform(0, 360))
    item("masa-lambasi", x + 0.35, z - 0.25, 0, y=1.02)
    for s in range(4):
        ang = math.radians(45 + s * 90 + random.uniform(-12, 12))
        px, pz = x + 1.22 * math.cos(ang), z + 1.22 * math.sin(ang)
        item("yuksek-tabure", px, pz, toward(px, pz, x, z))
item("dalga-avize", hx - 1.4, hz - 0.2, 20, y=4.6)
item("dalga-avize", hx + 2.0, hz + 0.4, -35, y=4.9)
# Sessiz oda (koyu cam)
rx, rz = pol(9.2, 308)
item("sessiz-oda", rx, rz, toward(rx, rz, CX, CZ))
# Servis duvarı üzerindeki tablo ve ekran
for a, cid in ((36, "tablo-deniz"), (70, "ekran")):
    x, z = pol(SERV_R - 0.17, a)
    item(cid, x, z, toward(x, z, CX, CZ), y=4.85 if cid == "tablo-deniz" else 1.6)
# Dekoratif çiçekler: sehpa ve masa üstlerinde orkide, banko üstünde aranjmanlar
for it in list(I):
    if it["catalogId"] == "orta-sehpa":
        item("orkide", it["position"][0], it["position"][2], random.uniform(0, 360), y=0.42)
    if it["catalogId"] == "trompet-masa":
        item("orkide", it["position"][0] + 0.25, it["position"][2], random.uniform(0, 360), y=0.765)
for a in (146, 172, 198):
    x, z = pol(7.5, a)
    item("cicek-kase", x, z, random.uniform(0, 360), y=1.05)
# Duty Free duvarının üst koyu bölümünde mavi tablo
bx, bz = (pol(R - 0.25, A_NW)[0] + pol(R - 0.25, A_NE)[0]) / 2 + 4.5, CZ + CHORD_DZ + 0.12
item("tablo-mavi", bx, bz, 0, y=5.25)
# Bitkiler
for a, r in ((128, 14.6), (172, 14.6), (198, 14.4), (205, 11.0), (115, 11.5), (330, 14.4), (356, 12.2), (122, 9.2), (262, 7.0), (140, 14.8), (184, 14.8), (212, 13.4), (345, 13.9), (20, 9.6), (60, 9.7), (98, 9.7), (285, 5.6)):
    x, z = pol(r, a)
    item("saksi-bitki", x, z, random.uniform(0, 90))
for a, r in ((228, 9.4), (275, 6.9), (150, 6.2), (118, 13.4), (352, 9.2)):
    x, z = pol(r, a)
    item("zeytin-agaci", x, z, random.uniform(0, 360))


# =============================================================================
# 3. aşama: terminalin tamamı (sunum s.15 giriş katı, s.16 asma kat)
# Alan sınırları plan çiziminden oranla okunmuş halka dilimleridir (görsel yorum).
# =============================================================================
data["meta"]["phase"] = 3
LOBE = {"bati": (-34.7, -1.0, 16.7), "orta": (0.0, 0.0, 19.0), "dogu": (CX, CZ, R)}

def glass_r_l(lid, deg):
    lx, lz, lr = LOBE[lid]
    th = math.radians(deg); r = lr
    for fx, fz in FUNNELS:
        ft = math.atan2(fz - lz, fx - lx); fd = math.hypot(fx - lx, fz - lz)
        if fd > lr * 1.14 + 1: continue
        dt = math.atan2(math.sin(th - ft), math.cos(th - ft))
        r += max(0, fd - lr - 1.4 * 0.9) * math.exp(-((dt / 0.2) ** 2))
    return r

def lp(lid, r, deg):
    lx, lz, _ = LOBE[lid]; a = math.radians(deg)
    return [round(lx + r * math.cos(a), 3), round(lz + r * math.sin(a), 3)]

def inside_other(lid, x, z, pad=0.25):
    for oid, (ox, oz, _) in LOBE.items():
        if oid == lid: continue
        th = math.degrees(math.atan2(z - oz, x - ox))
        if math.hypot(x - ox, z - oz) < glass_r_l(oid, th) - pad: return True
    return False

def sector(lid, r0, r1, a0, a1, step=3.0):
    """Halka dilimi. r1 = None ise dış kenar cam hattını izler."""
    n = max(2, int(abs(a1 - a0) / step) + 1)
    angs = [a0 + (a1 - a0) * i / (n - 1) for i in range(n)]
    outer = [lp(lid, (glass_r_l(lid, a) - 0.2) if r1 is None else r1, a) for a in angs]
    inner = [lp(lid, r0, a) for a in reversed(angs)] if r0 > 0.05 else [lp(lid, 0, 0)]
    return outer + inner

# --- cam cepheler: her lobun dış hattı, başka lobun içine düşen kısımlar hariç ---
W[:] = [w for w in W if w["kind"] != "cam_cephe"]
for lid in LOBE:
    runs, cur = [], []
    for i in range(0, 361, 2):
        a = float(i)
        p = lp(lid, glass_r_l(lid, a), a)
        if inside_other(lid, p[0], p[1]):
            if len(cur) > 1: runs.append(cur)
            cur = []
        else:
            cur.append(p)
    if len(cur) > 1: runs.append(cur)
    # 0° ve 360° aynı noktada birleşiyorsa ilk ve son parçayı birleştir
    if len(runs) > 1 and runs[0][0] == runs[-1][-1]:
        runs[0] = runs[-1][:-1] + runs[0]; runs.pop()
    for k, run in enumerate(runs):
        W.append({"id": f"cephe-{lid}-{k+1}", "kind": "cam_cephe", "floorId": "giris", "path": run,
                  "height": 7.0, "thickness": 0.12, "material": "cam_cephe", "evidence": "gorsel_yorum"})

# --- doğu servis çekirdeği: dört oda (plan sırasıyla: bagaj, crew lounge, WC, mescit) ---
data["spaces"] = [sp for sp in data["spaces"] if sp["id"] != "servis-dogu"]
S = data["spaces"]
def space(id, name, typ, floor, poly, finish="mermer_krem", evidence="gorsel_yorum", source="sunum s.15 (etiketli)", **kw):
    S.append({"id": id, "name": name, "type": typ, "floorId": floor, "polygon": poly, "finish": finish,
              "evidence": evidence, "source": source, **kw})

room_walls = []   # (id, floor, path, height)
def room(id, name, typ, floor, lid, r0, r1, a0, a1, h, finish="tas_acik", source="sunum s.15 (etiketli)", door=True, sides=(True, True), inner=True):
    space(id, name, typ, floor, sector(lid, r0, r1, a0, a1), finish=finish, source=source)
    y = 0.0 if floor == "giris" else 5.5
    if inner and r0 > 0.05:
        n = max(2, int(abs(a1 - a0) / 3) + 1)
        room_walls.append((f"duvar-{id}-ic", floor, [lp(lid, r0, a0 + (a1 - a0) * i / (n - 1)) for i in range(n)], h, y))
        if door:
            O.append({"id": f"kapi-{id}", "wallId": f"duvar-{id}-ic", "at": lp(lid, r0, (a0 + a1) / 2), "width": 1.0, "height": 2.3,
                      "kind": "kapi", "evidence": "varsayim"})
    rr = lambda a: (glass_r_l(lid, a) - 0.2) if r1 is None else r1
    if sides[0]: room_walls.append((f"duvar-{id}-a", floor, [lp(lid, r0, a0), lp(lid, rr(a0), a0)], h, y))
    if sides[1]: room_walls.append((f"duvar-{id}-b", floor, [lp(lid, r0, a1), lp(lid, rr(a1), a1)], h, y))

room("bagaj-tarama", "Bagaj tarama ve bekleme", "baggage", "giris", "dogu", SERV_R, None, 0, 25, 4.2, sides=(False, True), inner=False)
room("crew-lounge", "Crew lounge", "crew", "giris", "dogu", SERV_R, None, 25, 55, 4.2, sides=(False, True), inner=False)
room("wc-dogu", "WC", "wc", "giris", "dogu", SERV_R, None, 55, 80, 4.2, sides=(False, True), inner=False)
room("mescit-giris", "Mescit", "prayer", "giris", "dogu", SERV_R, None, 80, SERV_A1, 4.2, sides=(False, False), inner=False)

# --- orta hacim (giriş katı) ---
space("karsilama", "Karşılama masası ve giriş", "reception", "giris", sector("orta", 11.5, None, 35, 135), finish="mermer_sade")
space("pasaport-gidis", "Pasaport kontrol (gidiş)", "passport", "giris", sector("orta", 5.5, 11.5, 105, 145), finish="tas_acik")
space("guvenlik", "Güvenlik kontrol", "security", "giris", sector("orta", 6.0, 13.0, 145, 178), finish="tas_acik")
space("gumruk", "Gümrük", "customs", "giris", sector("orta", 13.0, None, 135, 178), finish="tas_acik")
space("check-in", "Check-in", "checkin", "giris", sector("orta", 5.5, 11.5, 15, 105), finish="mermer_sade")
space("dutyfree-orta", "Duty Free (dairesel mağaza)", "dutyfree", "giris", sector("orta", 0.0, 5.0, 0, 360, 6), source="sunum s.15 ve s.6 renderı", finish="mermer_sade")
space("bekleme-orta", "Bekleme salonu", "waiting", "giris", sector("orta", 5.5, None, 240, 300), evidence="gorsel_yorum", source="Eda: girişin tam karşısında", finish="mermer_sade")
space("gidis-cikisi", "Gidiş çıkışı (apron)", "gate", "giris", sector("orta", 12.0, None, 205, 240), finish="tas_acik", source="sunum s.15 kırmızı gidiş okları; konum Eda'nın tarifiyle kaydırıldı")
space("dutyfree-orta-dogu", "Duty Free (doğu)", "dutyfree", "giris", sector("orta", 9.0, None, 300, 350), finish="mermer_sade")
# --- batı lobu (giriş katı) ---
room("puro-sarap", "Puro ve şarap deneyim alanı", "cigar", "giris", "bati", 7.0, None, 222, 262, 4.2, finish="ahsap_zemin", source="sunum s.15 ve s.7 renderı")
space("alacarte-bar", "A la Carte ve bar", "bar", "giris", sector("bati", 5.0, None, 285, 350), source="sunum s.15 ve s.4 renderı", finish="mermer_sade")
space("transfer-giris", "Transfer yolcu girişi", "transfer", "giris", sector("bati", 4.5, 10.0, 192, 222), finish="tas_acik")
space("pasaport-gelis", "Pasaport kontrol (geliş)", "passport", "giris", sector("bati", 9.0, None, 145, 192), finish="tas_acik")
space("dutyfree-gelis", "Duty Free (geliş)", "dutyfree", "giris", sector("bati", 8.0, None, 112, 145), finish="mermer_sade")
room("dus-wc-bati", "Duş ve WC", "wc", "giris", "bati", 9.5, None, 70, 112, 3.4)
space("bekleme-bati", "Bekleme alanı", "waiting", "giris", sector("bati", 5.0, None, 12, 70), finish="mermer_sade")
space("merdiven-bati", "Dairesel merdiven", "stair", "giris", sector("bati", 0.0, 4.2, 0, 360, 8), finish="tas_acik", source="sunum s.15 plan sembolü, s.8 renderı")
# --- dış teraslar ---
def terrace(id, lid, a0, a1, r0, r1):
    space(id, "Sigara terası", "terrace", "giris", sector(lid, r0, r1, a0, a1), finish="ahsap_deck", source="sunum s.15 (etiketli)")
terrace("teras-kuzeybati", "bati", 238, 292, 17.0, 20.5)
terrace("teras-kuzey", "orta", 222, 252, 19.4, 22.5)
terrace("teras-kuzeydogu", "dogu", 262, 312, 17.0, 20.0)

# --- asma kat (sunum s.16) ---
room("alacarte-asma", "Ücretli A la Carte", "restaurant", "asma", "bati", 4.6, None, 185, 240, 3.0, door=False, inner=False, sides=(True, False), finish="hali_restoran")
room("bar-asma", "Bar", "bar", "asma", "bati", 4.6, None, 240, 272, 3.0, door=False, inner=False, sides=(False, False))
room("mescit-asma", "Mescit", "prayer", "asma", "bati", 8.0, None, 272, 300, 3.0)
room("spa", "SPA & Wellness", "spa", "asma", "bati", 8.0, None, 300, 345, 3.0, source="sunum s.16 ve s.8 renderı")
room("cabin-crew", "Cabin crew", "crew", "asma", "bati", 8.0, None, 345, 420, 3.0)
for k, (a0, a1) in enumerate([(130, 162), (100, 130), (78, 100), (60, 78)]):
    room(f"suit-{k+1}", f"Suit {k+1}", "suite", "asma", "bati", 8.0, None, a0, a1, 3.0, finish="ahsap_zemin", source="sunum s.16 (etiketli)")
space("koridor-asma-bati", "Asma kat dolaşım", "circulation", "asma", sector("bati", 4.6, 8.0, 272, 420), finish="mermer_krem", evidence="varsayim", source="plan okuması")
space("teras-asma-bati", "Sigara terası (asma kat)", "terrace", "asma", sector("bati", 17.0, 20.0, 205, 238), finish="ahsap_deck")
room("toplanti", "Toplantı odası", "meeting", "asma", "dogu", 11.2, None, 148, 176, 3.0, finish="ahsap_zemin", source="sunum s.16 ve s.10 renderı")
for k, (a0, a1) in enumerate([(124, 148), (100, 124), (76, 100), (48, 76)]):
    room(f"suit-{k+5}", f"Suit {k+5}", "suite", "asma", "dogu", 11.2, None, a0, a1, 3.0, finish="ahsap_zemin", source="sunum s.16 (etiketli)")
space("merdiven-dogu", "Merdiven ve asansör", "stair", "asma", sector("dogu", 9.8, 13.5, 18, 46), finish="tas_acik", source="sunum s.16 plan sembolü")
space("teras-asma-dogu", "Sigara terası (asma kat)", "terrace", "asma", sector("dogu", 13.5, None, -12, 18), finish="ahsap_deck")
space("koridor-asma-dogu", "Asma kat dolaşım", "circulation", "asma", sector("dogu", 9.8, 11.2, 46, 176), finish="mermer_krem", evidence="varsayim", source="plan okuması")

for (wid, floor, path, h, y) in room_walls:
    mat = "duvar_kagidi" if wid.startswith("duvar-suit") else "beyaz_tas"
    W.append({"id": wid, "kind": "ic_duvar", "floorId": floor, "path": path, "height": h, "thickness": 0.18,
              "material": mat, "baseY": y, "evidence": "varsayim"})

# --- asma kat döşemeleri ---
data["slabs"].append({"id": "asma-kat-bati", "floorId": "asma", "center": [-34.7, -1.0], "inner": 4.6, "outer": 16.9,
    "start": 0, "end": 360, "elevation": 5.5, "thickness": 0.35, "railing": "cam_korkuluk", "evidence": "gorsel_yorum",
    "source": "sunum s.16 batı lobu neredeyse tam asma kat, ortada dairesel merdiven boşluğu"})

data["zones"] = [
  {"id": "landside", "name": "Landside", "kind": "landside", "spaceIds": ["karsilama", "check-in", "lounge", "bekleme-orta", "dutyfree-dogu", "transfer-giris"]},
  {"id": "kontrol", "name": "Kontrol noktaları", "kind": "kontrol", "spaceIds": ["pasaport-gidis", "guvenlik", "gumruk", "pasaport-gelis", "bagaj-tarama"]},
  {"id": "airside", "name": "Airside", "kind": "airside", "spaceIds": ["gidis-cikisi", "dutyfree-orta", "dutyfree-orta-dogu", "dutyfree-gelis", "bekleme-bati", "alacarte-bar"]},
  {"id": "personel", "name": "Personel", "kind": "personel", "spaceIds": ["crew-lounge", "cabin-crew"]},
]


# =============================================================================
# 4. aşama: diğer alanların eşyaları (gerçek fotoğraflar referans)
# =============================================================================
data["meta"]["phase"] = 4
cat("karsilama-bankosu", "Karşılama bankosu, kök ceviz ön yüz", "banko", 0.8, 0.8, 1.08, "proc:curved_counter", ["kok_ceviz", "krem_tas"], "Gerçek fotoğraf: karşılama")
cat("hali-yuvarlak", "Yuvarlak yeşil halı", "zemin", 3.4, 3.4, 0.015, "proc:round_rug", ["hali_yesil"], "Gerçek fotoğraf: karşılama")
cat("koyu-berjer", "Berjer, koyu kumaş", "oturma", 0.82, 0.8, 0.82, "proc:armchair", ["kumas_koyu", "ceviz"], "Gerçek fotoğraf: karşılama")
cat("yan-sehpa-lamba", "Yan sehpa ve mantar lamba", "masa", 0.6, 0.6, 0.95, "proc:side_table_lamp", ["koyu_tas", "lamba_isik"])
cat("bagaj-arabasi", "Bagaj arabası, pirinç, bavullu", "ekipman", 1.1, 0.65, 1.95, "proc:bell_cart", ["pirinc", "aluminyum"], "Gerçek fotoğraf: Bell Attendant")
cat("cam-butik", "Yuvarlak cam butik", "yapi", 9.2, 9.2, 3.4, "proc:boutique", ["cam_cephe", "krem_tas", "pirinc"], "Gerçek fotoğraf: koridor ve butik")
cat("ortulu-masa", "Beyaz örtülü yuvarlak masa", "masa", 1.1, 1.1, 0.76, "proc:cloth_table", ["beyaz_kumas"], "Gerçek fotoğraf: A la Carte")
cat("taba-koltuk", "Taba deri koltuk", "oturma", 0.62, 0.62, 0.8, "proc:camel_chair", ["deri_taba"], "Gerçek fotoğraf: A la Carte")
cat("bordo-tabure", "Bordo kadife bar taburesi", "oturma", 0.45, 0.45, 1.0, "proc:bar_stool_bordo", ["kadife_bordo", "pirinc"], "Gerçek fotoğraf: bar")
cat("cicek-kaide", "Çiçek kaideleri, sarı çiçek ve sarmaşık", "ekipman", 1.8, 0.8, 2.2, "proc:flower_pedestal", ["ahsap_saksi", "ayna", "koyu_seramik", "cicek_sari"], "Gerçek fotoğraf: giriş")
cat("sedan-uzun", "Uzun şasi siyah sedan", "arac", 2.0, 5.45, 1.5, "proc:sedan", ["arac_siyah", "krom", "arac_cam"], "GE transfer aracı (logosuz)")

def oitem(catalogId, lid, r, a, rot=None, y=0.0, space=None, floor="giris", **params):
    x, z = lp(lid, r, a)
    if rot is None:
        cxl, czl, _ = LOBE[lid]; rot = toward(x, z, cxl, czl)
    n["i"] += 1
    it = {"id": f"{catalogId}-{n['i']:03d}", "catalogId": catalogId, "spaceId": space, "floorId": floor,
          "position": [round(x, 3), round(y, 3), round(z, 3)], "rotation": round(rot, 1), "evidence": "gorsel_yorum"}
    if params: it["params"] = params
    I.append(it)

# Karşılama: girişin solunda, cepheye yaslanan geniş kavisli kök ceviz banko; arkasında ışıklı yeşil cam ve krem taş duvar.
# Banko içeriye, giriş holüne bakar; giriş kapısı (90°) açık kalır.
I.append({"id": "karsilama-bankosu-ana", "catalogId": "karsilama-bankosu", "spaceId": "karsilama", "floorId": "giris",
          "position": [0, 0, 0], "rotation": 0, "evidence": "gorsel_yorum", "params": {"radius": 15.8, "depth": 0.85, "start": 44, "end": 80, "finish": "kok_ceviz", "top": "mermer_yesil"}})
W.append({"id": "isikli-panel-karsilama", "kind": "isikli_panel", "floorId": "giris", "path": [lp("orta", 17.7, 42 + k * 2) for k in range(21)],
          "height": 3.3, "thickness": 0.08, "material": "cam_yesil_isikli", "evidence": "gorsel_yorum", "note": "Gerçek fotoğraf: bankonun arkasındaki ışıklı cam duvar"})
W.append({"id": "duvar-karsilama-arka", "kind": "ic_duvar", "floorId": "giris", "path": [lp("orta", 17.95, 38 + k * 2) for k in range(23)],
          "height": 4.6, "thickness": 0.35, "material": "beyaz_tas", "evidence": "gorsel_yorum", "note": "Gerçek fotoğraf: ışıklı camı çevreleyen krem taş duvar"})
for a in (50, 62, 74):
    oitem("masa-lambasi", "orta", 15.95, a, y=1.06, space="karsilama")
for a in (47, 56, 68, 77):
    oitem("cicek-kase", "orta", 15.8, a, y=1.06, space="karsilama")
oitem("hali-yuvarlak", "orta", 12.9, 62, 0, space="karsilama")
oitem("bagaj-arabasi", "orta", 13.8, 98, space="karsilama")
# girişte çiçek kaideleri (gerçek fotoğraf: kapının iki yanında)
for a in (84.5, 95.5):
    oitem("cicek-kaide", "orta", 17.1, a, space="karsilama")
for a in (39, 84):
    oitem("saksi-bitki", "orta", 16.9, a, space="karsilama")
# girişin sağında oturma köşesi: iki berjer grubu, yan sehpalar, yuvarlak halı
for a in (106, 124):
    oitem("hali-yuvarlak", "orta", 14.6, a, 0, space="karsilama")
    oitem("koyu-berjer", "orta", 15.4, a - 4, space="karsilama")
    oitem("koyu-berjer", "orta", 15.4, a + 4, space="karsilama")
    oitem("yan-sehpa-lamba", "orta", 16.3, a, space="karsilama")
    oitem("orta-sehpa", "orta", 14.2, a, 0, space="karsilama")
oitem("zeytin-agaci", "orta", 16.8, 115, space="karsilama")
oitem("zeytin-agaci", "orta", 16.8, 133, space="karsilama")
# Check-in: iç halkada kavisli banko
I.append({"id": "checkin-bankosu", "catalogId": "karsilama-bankosu", "spaceId": "check-in", "floorId": "giris",
          "position": [0, 0, 0], "rotation": 0, "evidence": "gorsel_yorum", "params": {"radius": 8.0, "depth": 0.8, "start": 22, "end": 46, "finish": "kok_ceviz"}})
for a in (28, 40):
    oitem("koyu-berjer", "orta", 10.3, a, space="check-in")
    oitem("masa-lambasi", "orta", 8.15, a, y=1.06, space="check-in")
# Duty Free (orta): yuvarlak cam butik, krem bant (yazısız), pirinç taban
I.append({"id": "butik-orta", "catalogId": "cam-butik", "spaceId": "dutyfree-orta", "floorId": "giris",
          "position": [0, 0, 0], "rotation": 0, "evidence": "gorsel_yorum"})
# Bekleme ve dolaşım (orta): oturma grupları
for a in (252, 270, 288):
    cx_, cz_ = lp("orta", 12.5, a)
    n["i"] += 1
    I.append({"id": f"orta-sehpa-{n['i']:03d}", "catalogId": "orta-sehpa", "spaceId": "bekleme-orta", "floorId": "giris",
              "position": [cx_, 0, cz_], "rotation": 0, "evidence": "gorsel_yorum"})
    for off in (0, 120, 240):
        ang = math.radians(off + a)
        px, pz = cx_ + 1.0 * math.cos(ang), cz_ + 1.0 * math.sin(ang)
        n["i"] += 1
        I.append({"id": f"tub-koltuk-{n['i']:03d}", "catalogId": "tub-koltuk", "spaceId": "bekleme-orta", "floorId": "giris",
                  "position": [round(px, 3), 0, round(pz, 3)], "rotation": round(toward(px, pz, cx_, cz_), 1), "evidence": "gorsel_yorum"})
    oitem("orkide", "orta", 12.5, a, 0, y=0.42, space="bekleme-orta")
for a in (244, 261, 279, 296):
    oitem("zeytin-agaci", "orta", 16.6, a, space="bekleme-orta")
# Batı bekleme alanı: berjerler ve sehpalar
for a in (25, 45, 62):
    oitem("koyu-berjer", "bati", 11.5, a - 4, space="bekleme-bati")
    oitem("koyu-berjer", "bati", 11.5, a + 4, space="bekleme-bati")
    oitem("yan-sehpa-lamba", "bati", 12.4, a, space="bekleme-bati")
# A la Carte ve bar (batı): beyaz örtülü yuvarlak masalar, taba deri koltuklar, beyaz mermer üstlü uzun bar
I.append({"id": "bar-bati", "catalogId": "karsilama-bankosu", "spaceId": "alacarte-bar", "floorId": "giris",
          "position": [-34.7, 0, -1.0], "rotation": 0, "evidence": "gorsel_yorum", "params": {"radius": 6.4, "depth": 0.8, "start": 292, "end": 340, "finish": "ahsap_cita", "top": "mermer_beyaz"}})
for a in range(296, 340, 6):
    oitem("bordo-tabure", "bati", 7.3, a, space="alacarte-bar")
for (r, a) in ((10.0, 298), (10.0, 316), (10.0, 334), (13.6, 290), (13.6, 307), (13.6, 324), (13.6, 341)):
    x, z = lp("bati", r, a)
    n["i"] += 1
    I.append({"id": f"ortulu-masa-{n['i']:03d}", "catalogId": "ortulu-masa", "spaceId": "alacarte-bar", "floorId": "giris",
              "position": [x, 0, z], "rotation": 0, "evidence": "gorsel_yorum"})
    for s_ in range(4):
        ang = math.radians(a + 45 + s_ * 90)
        px, pz = x + 0.95 * math.cos(ang), z + 0.95 * math.sin(ang)
        n["i"] += 1
        I.append({"id": f"taba-koltuk-{n['i']:03d}", "catalogId": "taba-koltuk", "spaceId": "alacarte-bar", "floorId": "giris",
                  "position": [round(px, 3), 0, round(pz, 3)], "rotation": round(toward(px, pz, x, z), 1), "evidence": "gorsel_yorum"})
    oitem("masa-lambasi", "bati", r, a, 0, y=0.76, space="alacarte-bar")
# Araçlar: giriş önünde ve apronda uzun şasi siyah sedan
for (x, z, rot) in ((-6.0, 27.0, 90), (6.5, 27.0, 90), (-11.0, -73.0, 25), (32.0, -89.0, -35)):
    n["i"] += 1
    I.append({"id": f"sedan-uzun-{n['i']:03d}", "catalogId": "sedan-uzun", "spaceId": None, "floorId": "giris",
              "position": [x, 0, z], "rotation": rot, "evidence": "varsayim"})

# =============================================================================
# v7: süitler, mescit, spa ve cam asansör (gerçek fotoğraflar referans)
# =============================================================================
cat("yatak-cift", "Çift kişilik yatak, kapitone başlık", "oturma", 1.9, 2.15, 1.25, "proc:bed", ["beyaz_kumas", "bukle_krem"], "Gerçek fotoğraf: süit")
cat("yumurta-koltuk", "Yumurta koltuk, adaçayı yeşili", "oturma", 0.85, 0.8, 1.05, "proc:egg_chair", ["kadife_adacayi", "siyah_metal"], "Gerçek fotoğraf: süit")
cat("halka-avize", "Halka avize", "aydinlatma", 1.2, 1.2, 0.9, "proc:ring_chandelier", ["pirinc", "led"], "Gerçek fotoğraf: süit")
cat("perde", "Boy perde, gri", "dekor", 3.0, 0.15, 3.0, "proc:drape", ["perde_gri"], "Gerçek fotoğraf: süit")
cat("konsol-tv", "Mermer konsol ve televizyon", "masa", 1.8, 0.45, 1.9, "proc:console_tv", ["mermer_beyaz", "ekran_cerceve"], "Gerçek fotoğraf: süit")
cat("beyaz-sehpa", "Beyaz yuvarlak sehpa", "masa", 0.8, 0.8, 0.4, "proc:white_table", ["beyaz_kompozit"])
cat("hali-suit", "Krem halı, mavi ve vizon desen", "zemin", 3.2, 2.4, 0.015, "proc:suite_rug", ["hali_suit"], "Gerçek fotoğraf: süit")
cat("seccade-alan", "Mescit halısı", "zemin", 5.0, 4.0, 0.015, "proc:prayer_carpet", ["hali_mescit"], "Gerçek fotoğraf: mescit")
cat("abdest-unitesi", "Abdest ünitesi: taş duvar, bronz musluklar, taş oturak", "ekipman", 2.4, 0.8, 2.4, "proc:ablution", ["krem_tas", "bronz", "beyaz_tas"], "Gerçek fotoğraf: mescit")
cat("makyaj-masasi", "Meşe makyaj masası, ampullü ayna", "masa", 0.9, 0.55, 2.0, "proc:vanity", ["ahsap_cita", "krem_tas", "lamba_isik"], "Gerçek fotoğraf: mescit")
cat("cam-asansor", "Yuvarlak panoramik cam asansör", "yapi", 2.2, 2.2, 9.5, "proc:glass_elevator", ["cam_ic", "pirinc"], "Gerçek fotoğraf: spa girişi")
cat("dairesel-merdiven", "Cam korkuluklu dairesel merdiven", "yapi", 7.6, 7.6, 5.6, "proc:spiral_stair", ["ahsap_zemin", "cam_ic", "pirinc"], "Gerçek fotoğraf: spa girişi")
cat("mozaik-pano", "Mavi cam mozaik pano", "dekor", 2.2, 0.06, 2.6, "proc:mosaic_panel", ["mozaik_mavi", "pirinc"], "Gerçek fotoğraf: spa girişi")

def suite(lid, a0, a1, r0, idx):
    am = (a0 + a1) / 2
    gr = glass_r_l(lid, am) - 0.4
    span = a1 - a0
    sid = f"suit-{idx}"
    Y = 5.5
    # yatak: iç duvara yaslı, başlık iç duvarda, cama bakar
    x, z = lp(lid, r0 + 1.25, am - span * 0.2)
    cxl, czl, _ = LOBE[lid]
    face_out = toward(x, z, cxl, czl) + 180
    n["i"] += 1
    I.append({"id": f"yatak-{n['i']:03d}", "catalogId": "yatak-cift", "spaceId": sid, "floorId": "asma", "position": [x, Y, z], "rotation": round(face_out, 1), "evidence": "gorsel_yorum"})
    # cam önü oturma: kanepe, iki yumurta koltuk, beyaz sehpa, halı
    rm = (r0 + 2.6 + gr) / 2 + 0.6
    oitem("hali-suit", lid, rm, am, round(face_out, 1), y=Y, space=sid, floor="asma")
    oitem("beyaz-sehpa", lid, rm, am, 0, y=Y, space=sid, floor="asma")
    oitem("yumurta-koltuk", lid, rm + 0.1, am - span * 0.22, None, y=Y, space=sid, floor="asma")
    oitem("yumurta-koltuk", lid, rm + 0.1, am + span * 0.22, None, y=Y, space=sid, floor="asma")
    xs, zs = lp(lid, rm - 0.95, am + span * 0.05)
    n["i"] += 1
    I.append({"id": f"kanepe-{n['i']:03d}", "catalogId": "kanepe-kavisli", "spaceId": sid, "floorId": "asma", "position": [xs, Y, zs], "rotation": round(face_out, 1), "evidence": "gorsel_yorum", "params": {"radius": 2.6}})
    # perdeler camın iki kenarında, avize, konsol yan duvarda
    for k in (-1, 1):
        a = am + k * span * 0.36
        oitem("perde", lid, glass_r_l(lid, a) - 0.35, a, None, y=Y, space=sid, floor="asma")
    oitem("halka-avize", lid, rm, am, 0, y=Y + 2.95, space=sid, floor="asma")
    xc, zc = lp(lid, (r0 + gr) / 2, a0 + 1.6)
    n["i"] += 1
    I.append({"id": f"konsol-tv-{n['i']:03d}", "catalogId": "konsol-tv", "spaceId": sid, "floorId": "asma", "position": [xc, Y, zc], "rotation": round(toward(xc, zc, *lp(lid, (r0 + gr) / 2, am)), 1), "evidence": "gorsel_yorum"})
    oitem("cicek-kase", lid, (r0 + gr) / 2, a0 + 1.6, None, y=Y + 0.82, space=sid, floor="asma")

for k, (a0, a1) in enumerate([(130, 162), (100, 130), (78, 100), (60, 78)]):
    suite("bati", a0, a1, 8.0, k + 1)
for k, (a0, a1) in enumerate([(124, 148), (100, 124), (76, 100), (48, 76)]):
    suite("dogu", a0, a1, 11.2, k + 5)

# Mescitler: halı ve abdest köşesi
for sid, lid, r, a, floor, Y in (("mescit-giris", "dogu", 13.4, (80 + SERV_A1) / 2, "giris", 0.0), ("mescit-asma", "bati", 12.0, 286, "asma", 5.5)):
    oitem("seccade-alan", lid, r, a, None, y=Y, space=sid, floor=floor)
x, z = lp("dogu", SERV_R + 0.6, 84)
n["i"] += 1
I.append({"id": "abdest-giris", "catalogId": "abdest-unitesi", "spaceId": "mescit-giris", "floorId": "giris", "position": [x, 0, z], "rotation": round(toward(x, z, CX, CZ) + 180, 1), "evidence": "gorsel_yorum"})
x, z = lp("dogu", SERV_R + 0.5, SERV_A1 - 3)
n["i"] += 1
I.append({"id": "makyaj-giris", "catalogId": "makyaj-masasi", "spaceId": "mescit-giris", "floorId": "giris", "position": [x, 0, z], "rotation": round(toward(x, z, CX, CZ) + 180, 1), "evidence": "gorsel_yorum"})

# Batı lobu merkezi: cam asansör ve çevresinde dairesel merdiven
I.append({"id": "asansor-bati", "catalogId": "cam-asansor", "spaceId": "merdiven-bati", "floorId": "giris", "position": [-34.7, 0, -1.0], "rotation": 0, "evidence": "gorsel_yorum"})
I.append({"id": "merdiven-bati-spiral", "catalogId": "dairesel-merdiven", "spaceId": "merdiven-bati", "floorId": "giris", "position": [-34.7, 0, -1.0], "rotation": 0, "evidence": "gorsel_yorum"})
# Spa girişi: mavi cam mozaik pano (spa iç duvarı)
oitem("mozaik-pano", "bati", 7.85, 314, None, y=7.0, space="spa", floor="asma")

# =============================================================================
# v8: üst kat restoranı ve barı, lobi piyanosu
# =============================================================================
cat("sanat-ekrani", "Büyük duvar ekranı, renkli soyut çiçek", "dekor", 5.2, 0.08, 2.6, "proc:art_screen", ["ekran_sanat", "ekran_cerceve"], "Gerçek fotoğraf: restoran")
cat("cam-tup-avize", "Cam tüp sarkıt avize", "aydinlatma", 1.2, 1.2, 1.4, "proc:tube_pendant", ["cam_ic", "led", "pirinc"], "Gerçek fotoğraf: bar")
cat("piyano", "Beyaz kuyruklu piyano ve tabure", "ekipman", 1.55, 2.1, 1.6, "proc:grand_piano", ["piyano_beyaz", "siyah_metal"], "Gerçek fotoğraf: lobi")
Y = 5.5
for (r, a) in ((7.8, 196), (7.8, 214), (7.8, 232), (11.4, 192), (11.4, 207), (11.4, 222), (11.4, 236), (14.6, 200), (14.6, 218)):
    x, z = lp("bati", r, a)
    n["i"] += 1
    I.append({"id": f"ortulu-masa-{n['i']:03d}", "catalogId": "ortulu-masa", "spaceId": "alacarte-asma", "floorId": "asma", "position": [x, Y, z], "rotation": 0, "evidence": "gorsel_yorum"})
    for s_ in range(4):
        ang = math.radians(a + 45 + s_ * 90)
        px, pz = x + 0.95 * math.cos(ang), z + 0.95 * math.sin(ang)
        n["i"] += 1
        I.append({"id": f"taba-koltuk-{n['i']:03d}", "catalogId": "taba-koltuk", "spaceId": "alacarte-asma", "floorId": "asma",
                  "position": [round(px, 3), Y, round(pz, 3)], "rotation": round(toward(px, pz, x, z), 1), "evidence": "gorsel_yorum"})
    oitem("orkide", "bati", r, a, 0, y=Y + 0.76, space="alacarte-asma", floor="asma")
# restoranın yan duvarında büyük renkli ekran (yazısız)
x, z = lp("bati", 11.0, 185.4)
tang = math.degrees(math.atan2(-math.sin(math.radians(185.4)), math.cos(math.radians(185.4))))
n["i"] += 1
I.append({"id": "sanat-ekrani-asma", "catalogId": "sanat-ekrani", "spaceId": "alacarte-asma", "floorId": "asma", "position": [x, Y + 1.7, z], "rotation": round(tang, 1), "evidence": "gorsel_yorum"})
# üst kat barı: ahşap ön yüz, beyaz mermer üst, bordo tabureler, cam tüp avizeler
I.append({"id": "bar-asma-banko", "catalogId": "karsilama-bankosu", "spaceId": "bar-asma", "floorId": "asma",
          "position": [-34.7, Y, -1.0], "rotation": 0, "evidence": "gorsel_yorum", "params": {"radius": 7.4, "depth": 0.8, "start": 244, "end": 268, "finish": "ahsap_cita", "top": "mermer_beyaz"}})
for a in range(246, 268, 5):
    oitem("bordo-tabure", "bati", 8.3, a, y=Y, space="bar-asma", floor="asma")
for a in (249, 256, 263):
    oitem("cam-tup-avize", "bati", 7.4, a, 0, y=Y + 3.0, space="bar-asma", floor="asma")
oitem("koyu-berjer", "bati", 12.5, 250, y=Y, space="bar-asma", floor="asma")
oitem("koyu-berjer", "bati", 12.5, 262, y=Y, space="bar-asma", floor="asma")
oitem("yan-sehpa-lamba", "bati", 13.4, 256, y=Y, space="bar-asma", floor="asma")
# lobi: beyaz kuyruklu piyano karşılamanın batı ucunda
oitem("piyano", "orta", 13.0, 131, None, space="karsilama")

# =============================================================================
# 5. aşama: simülasyon verisi (yürüyüş ağı, durak noktaları, yolculuk adımları)
# Kaynak: sunum s.13 (giden yolcu 10 adım) ve s.14 (gelen yolcu 6 adım). Konumlar görsel yorum.
# =============================================================================
NODES = {}
EDGES = []
def node(name, x, z, y=0.0):
    NODES[name] = [round(x, 2), y, round(z, 2)]
def edge(a, b):
    EDGES.append([a, b])
for k in range(12):
    a = k * 30
    node(f"C{a}", *lp("orta", 10.5, a)); node(f"W{a}", *lp("bati", 8.5, a))
    edge(f"C{a}", f"C{(a + 30) % 360}"); edge(f"W{a}", f"W{(a + 30) % 360}")
eang = [120, 150, 180, 210, 240, 270, 300, 330]
for a in eang: node(f"E{a}", *lp("dogu", 8.0, a))
for a, b in zip(eang, eang[1:]): edge(f"E{a}", f"E{b}")
for a, b in (("C180", "W0"), ("C150", "W30"), ("C210", "W330"), ("C0", "E180"), ("C330", "E210"), ("C30", "E150")): edge(a, b)
node("D_in", 0, 16.3); node("D_door", 0, 19.3); node("D_out", 0, 23.0)
edge("D_in", "C90"); edge("D_in", "C60"); edge("D_in", "C120"); edge("D_in", "D_door"); edge("D_door", "D_out")
node("curb_drop", -3.0, 29.2); node("curb_pick", 3.0, 29.2); edge("D_out", "curb_drop"); edge("D_out", "curb_pick")
node("R", *lp("orta", 13.9, 62)); edge("R", "C60"); edge("R", "D_in")
node("RE", *lp("orta", 15.9, 40)); node("G", *lp("orta", 16.75, 60)); edge("R", "RE"); edge("RE", "G")
node("B", *lp("orta", 15.0, 99)); edge("B", "D_in")
for i, a in enumerate((252, 270, 288)):
    node(f"S{i}", *lp("orta", 11.2, a)); edge(f"S{i}", f"C{int(round(a / 30.0) * 30) % 360}")
node("BT", *lp("orta", 5.5, 200)); edge("BT", "C210"); edge("BT", "C180")
node("PD", *lp("orta", 8.4, 128)); edge("PD", "C120"); edge("PD", "C150")
node("GI", *lp("orta", 17.6, 222)); node("GO", *lp("orta", 21.8, 222)); edge("GI", "C210"); edge("GI", "C240"); edge("GI", "GO")
for i, a in enumerate((298, 316, 334)):
    node(f"T{i}", *lp("bati", 11.9, a)); edge(f"T{i}", f"W{int(round(a / 30.0) * 30) % 360}")
node("PA", *lp("bati", 12.6, 168)); edge("PA", "W150"); edge("PA", "W180")
node("WGI", *lp("bati", 16.4, 212)); node("WGO", *lp("bati", 20.6, 212)); edge("WGI", "W210"); edge("WGI", "WGO")
for i, a in enumerate((205, 240, 275)):
    node(f"L{i}", *lp("dogu", 10.6, a)); edge(f"L{i}", f"E{int(round(a / 30.0) * 30)}")
node("X", *lp("dogu", 11.6, 14)); edge("X", "E330"); edge("X", "C0")
# araç yolları (ağ dışı, sıralı noktalar)
ROUTES = {
    "giris_yaklasma": [[2.0, 0, 118.0], [2.0, 0, 52.0], [33.0, 0, 45.0], [37.0, 0, 37.0], [32.0, 0, 29.6], [-3.0, 0, 29.2]],
    "giris_alma": [[2.0, 0, 118.0], [2.0, 0, 52.0], [33.0, 0, 45.0], [37.0, 0, 37.0], [32.0, 0, 29.6], [3.0, 0, 29.2]],
    "otoparka": [[-3.0, 0, 29.2], [-32.0, 0, 29.6], [-37.0, 0, 37.0], [-33.0, 0, 45.0], [-2.0, 0, 52.0], [-2.0, 0, 118.0]],
    "cikis": [[3.0, 0, 29.2], [-32.0, 0, 29.6], [-37.0, 0, 37.0], [-33.0, 0, 45.0], [-2.0, 0, 52.0], [-2.0, 0, 118.0]],
    "apron_gidis": [NODES["GO"], [-6.0, 0, -32.0], [-12.0, 0, -60.0], [-12.6, 0, -71.2]],
    "apron_gelis": [[27.5, 0, -85.0], [8.0, 0, -38.0], [-30.0, 0, -31.0], NODES["WGO"]],
}
data["sim"] = {
    "evidence": "varsayim",
    "source": "sunum s.13 ve s.14 yolcu akışları; süreler varsayım",
    "nodes": NODES, "edges": EDGES, "routes": ROUTES,
    "jets": {"gidis": [-13.3, 0, -76.6], "gelis": [29.2, 0, -90.6]},
    "departureSteps": ["Terminale gelir, aracını valeye bırakır", "Bekleme salonuna alınır", "Yolcu hizmet memuru atanır",
                       "İçecek ikramı", "iPad ile menüden seçer", "Yemeğini yer", "Mağazaları gezer",
                       "Uçuşa davet edilir", "Pasaport kontrolü", "Lüks araçla uçağa transfer"],
    "arrivalSteps": ["Uçak kapısında karşılanır", "Lüks araçla terminale", "Pasaport işlemleri", "Lounge'a alınır", "İkramlar", "Aracına eşlik edilir"],
    "bellSteps": ["Girişte bekler", "Bagajı araçtan alır", "Bagaj X-ray", "Bagaj bekleme odası", "Bagajı araca yükler", "Yerine döner"],
    "geSteps": ["Karşılama bankosunda", "Misafire atanır", "Misafire eşlik eder", "Yerine döner"],
}
data["meta"]["counts"] = {"items": len(I), "catalog": len(C), "walls": len(W)}
data["spaces"][0]["area"] = round(area(poly), 1)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=1)
print("items", len(I), "lounge area", data["spaces"][0]["area"], "m²", "chord angles", round(A_NW, 1), round(A_NE, 1))
