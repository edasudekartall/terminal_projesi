#!/usr/bin/env python3
"""terminal.json üretici (2. aşama: doğu lobu lounge salonu).

Koordinatlar metre. x doğu, z güney (yol tarafı), y yukarı.
Orijin orta hacmin merkezi. Açılar x ekseninden +z yönüne (derece).
Kanıt durumu: dogrulanmis | gorsel_yorum | varsayim
"""
import json, math, random, os

random.seed(7)
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'jetex-iga.terminal.json')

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
    "name": "JETEX İGA Genel Havacılık (C-VIP) Terminali",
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

data["meta"]["counts"] = {"items": len(I), "catalog": len(C), "walls": len(W)}
data["spaces"][0]["area"] = round(area(poly), 1)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=1)
print("items", len(I), "lounge area", data["spaces"][0]["area"], "m²", "chord angles", round(A_NW, 1), round(A_NE, 1))
