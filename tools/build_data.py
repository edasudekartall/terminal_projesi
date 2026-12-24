#!/usr/bin/env python3
"""data/terminal.json üretici (v12: yerleşim kat planlarından ve gerçek fotoğraflardan baştan okundu).

Koordinatlar metre: x doğu, z güney (yol tarafı), y yukarı; orijin orta lobun merkezi.
Dönüş (rot) y ekseni etrafında derece; 0 = yüzü +z'ye (güneye) bakıyor.
Kanıt: dogrulanmis (planda yazılı) | gorsel_yorum (plan çizgisi veya fotoğraf) | varsayim (belgede yok)
Çalıştırma: pip install numpy shapely; python3 tools/build_data.py
"""
import json, math, os, random
from shapely.geometry import Point, Polygon, LineString, box
from shapely.ops import unary_union
import kabuk as K
from yerlestir import Yer

random.seed(12)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "terminal.json")
W0, C0, E0 = (K.LOBES[k]["c"] for k in ("bati", "orta", "dogu"))
YW, YE = 5.5, 3.5           # asma kat döşeme kotları (plandaki +5.50 ve +3.50 etiketleri)
R3 = lambda v: round(float(v), 3)

def pol(c, r, deg):
    a = math.radians(deg); return (R3(c[0] + r * math.cos(a)), R3(c[1] + r * math.sin(a)))
def arc(c, r, a0, a1, step=3.0):
    n = max(2, int(abs(a1 - a0) / step) + 1)
    return [pol(c, r, a0 + (a1 - a0) * i / (n - 1)) for i in range(n)]
def toward(x, z, tx, tz): return math.degrees(math.atan2(tx - x, tz - z))
def smooth(pts, n=6):
    """Noktalardan geçen yumuşak eğri (Catmull-Rom)."""
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(n):
            t = k / n
            out.append(tuple(R3(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t ** 3)) for j in (0, 1)))
    return out + [tuple(map(R3, pts[-1]))]
def ring(g): return [[R3(x), R3(z)] for x, z in list(g.exterior.coords)[:-1]]
INNER = K.OUTLINE.buffer(-0.18)

SP, WL, OP, CT, IT = [], [], [], [], []

def space(id, name, typ, floor, poly, finish, ev="gorsel_yorum", src="sunum s.15 plan çizgisi", clip=True, **kw):
    g = Polygon(poly) if not hasattr(poly, "exterior") else poly
    g = g.buffer(0)
    if clip: g = g.intersection(INNER)
    if g.geom_type != "Polygon": g = max(g.geoms, key=lambda q: q.area)
    SP.append({"id": id, "name": name, "type": typ, "floorId": floor, "polygon": ring(g.simplify(0.02)), "finish": finish,
               "evidence": ev, "source": src, "area": round(g.area, 1), **kw})
def wall(id, path, h, mat="krem_tas", floor="giris", t=0.2, y=0.0, kind="ic_duvar", ev="gorsel_yorum", ceil=False, **kw):
    WL.append({"id": id, "kind": kind, "floorId": floor, "path": [[R3(a), R3(b)] for a, b in path], "height": h, "thickness": t,
               "material": mat, "baseY": y, "evidence": ev, **({"toCeiling": True} if ceil else {}), **kw})
def door(id, wid, at, w=1.0, h=2.3, kind="kapi", ev="gorsel_yorum"):
    OP.append({"id": id, "wallId": wid, "at": [R3(at[0]), R3(at[1])], "width": w, "height": h, "kind": kind, "evidence": ev})
def cat(id, name, category, w, d, h, model, note=""):
    CT.append({"id": id, "name": name, "category": category, "dims": {"w": w, "d": d, "h": h}, "model": model, **({"note": note} if note else {})})
_n = {}
def put(cid, x, z, rot=0.0, sp=None, floor="giris", y=0.0, ev="gorsel_yorum"):
    _n[cid] = _n.get(cid, 0) + 1
    IT.append({"id": f"{cid}-{_n[cid]:03d}", "catalogId": cid, "spaceId": sp, "floorId": floor,
               "position": [R3(x), R3(y), R3(z)], "rotation": round(((rot + 180) % 360) - 180, 1), "evidence": ev})
def around(cid, x, z, r, n, a0=0, **kw):
    for k in range(n):
        a = math.radians(a0 + 360 * k / n); px, pz = x + r * math.cos(a), z + r * math.sin(a)
        put(cid, px, pz, toward(px, pz, x, z), **kw)

F_FOTO, F_VID, F_PLAN = "Gerçek fotoğraf", "Tanıtım videosu", "Kat planı"
# ============================================================================ katalog
cat("resepsiyon-bankosu", "Resepsiyon bankosu, kök ceviz ve yeşil mermer", "banko", 5.8, 1.0, 1.1, "glb:resepsiyon", F_FOTO)
cat("karsilama-masasi", "Karşılama masası, kök ceviz ayak ve yeşil mermer", "banko", 2.7, 0.9, 0.78, "glb:karsilama_masasi", F_PLAN)
cat("ofis-koltugu", "Ofis koltuğu, krem deri", "oturma", 0.6, 0.6, 1.1, "glb:ofis_koltugu", F_FOTO)
cat("hali-yuvarlak", "Yuvarlak yeşil halı", "zemin", 3.2, 3.2, 0.02, "glb:hali_yuvarlak", F_FOTO)
cat("kanepe-yesil", "Zümrüt yeşili kadife kanepe, ceviz kaide", "oturma", 2.0, 0.85, 0.8, "glb:kanepe_yesil", F_FOTO)
cat("koyu-berjer", "Berjer, koyu dokuma, ceviz ayak", "oturma", 0.8, 0.78, 0.76, "glb:berjer", F_FOTO)
cat("lambali-sehpa", "Koyu sehpa ve beyaz gölgeli lamba", "masa", 0.75, 0.75, 1.0, "glb:lambali_sehpa", F_FOTO)
cat("yumurta-koltuk", "Yumurta koltuk, krem deri", "oturma", 0.86, 0.8, 1.08, "glb:yumurta", F_FOTO)
cat("fume-sehpa", "Füme cam sehpa", "masa", 0.5, 0.5, 0.55, "glb:fume_sehpa", F_FOTO)
cat("kapson-koltuk", "Kapşonlu siyah koltuk", "oturma", 0.8, 0.8, 1.55, "glb:kapson", F_VID)
cat("pasaport-kabini", "Pasaport kontrol kabini", "banko", 2.3, 1.9, 2.5, "glb:pasaport", F_VID)
cat("xray-hatti", "X-ray cihazı ve bantlar", "ekipman", 1.1, 7.4, 1.5, "glb:xray", F_VID)
cat("metal-dedektor", "Metal dedektör kapısı", "ekipman", 0.95, 0.6, 2.2, "glb:dedektor", F_VID)
cat("cam-butik", "Yuvarlak cam butik", "yapi", 7.0, 7.0, 3.9, "glb:butik", F_FOTO)
cat("trompet-masa", "Trompet masa grubu, beyaz mermer", "masa", 2.3, 2.0, 1.15, "glb:trompet_grup", F_FOTO)
cat("trompet-tek", "Trompet masa, beyaz kompozit", "masa", 0.95, 0.95, 1.15, "glb:trompet_tek", F_FOTO)
cat("kapi-bankosu", "Kapı bankosu, açık meşe", "banko", 1.7, 0.75, 1.1, "glb:kapi_bankosu", F_FOTO)
cat("tub-koltuk", "Tub koltuk, hasır dokulu", "oturma", 0.8, 0.78, 0.74, "glb:tub", F_FOTO)
cat("sekizgen-sehpa", "Sekizgen sehpa, koyu damarlı", "masa", 1.05, 1.05, 0.45, "glb:sekizgen", F_FOTO)
cat("organik-masa-a", "Kademeli organik masa A, pirinç", "masa", 2.7, 2.2, 1.05, "glb:organik_a", F_FOTO)
cat("organik-masa-b", "Kademeli organik masa B, pirinç", "masa", 2.4, 3.1, 1.05, "glb:organik_b", F_FOTO)
cat("yesil-tabure", "Bar sandalyesi, zeytin yeşili deri", "oturma", 0.5, 0.52, 1.0, "glb:tabure_yesil", F_FOTO)
cat("dalga-avize", "Dalgalı altın avize", "aydinlatma", 3.0, 2.4, 1.5, "glb:dalga_avize", F_FOTO)
cat("kok-hali", "Kök desenli halı", "zemin", 8.4, 7.6, 0.02, "glb:kok_hali", F_FOTO)
cat("ucus-ekrani", "Uçuş bilgi ekranı", "dekor", 4.4, 0.2, 3.4, "glb:ucus_ekrani", F_FOTO)
cat("langirt", "Langirt, turuncu deri ve cam", "ekipman", 1.55, 1.0, 0.95, "glb:langirt", F_VID)
cat("bilardo", "Cam gövdeli bilardo masası", "ekipman", 2.6, 1.45, 0.85, "glb:bilardo", F_VID)
cat("bar-bankosu", "Bar bankosu, ahşap ön ve beyaz mermer", "banko", 7.0, 0.95, 1.12, "glb:bar", F_FOTO)
cat("bordo-tabure", "Kollu bar taburesi, bordo deri", "oturma", 0.58, 0.58, 1.02, "glb:tabure_bordo", F_FOTO)
cat("bordo-koltuk", "Kollu koltuk, bordo deri", "oturma", 0.62, 0.62, 0.82, "glb:koltuk_bordo", F_FOTO)
cat("mermer-masa", "Yuvarlak masa, koyu mermer", "masa", 0.8, 0.8, 0.74, "glb:mermer_masa", F_FOTO)
cat("tup-avize", "Pirinç tel tüp avize kümesi", "aydinlatma", 1.5, 1.3, 1.3, "glb:tup_avize", F_FOTO)
cat("restoran-masasi", "Restoran masası, koyu tabla, pirinç kenar", "masa", 1.15, 1.15, 0.95, "glb:restoran_masa", F_FOTO)
cat("taba-koltuk", "Restoran koltuğu, taba deri", "oturma", 0.66, 0.62, 0.8, "glb:koltuk_taba", F_FOTO)
cat("servis-bankosu", "Servis bankosu, krem mermer", "banko", 3.4, 0.9, 1.05, "glb:servis_bankosu", F_FOTO)
cat("sedir", "Kapitone sedir", "oturma", 4.2, 0.75, 0.9, "glb:sedir", F_VID)
cat("cam-asansor", "Yuvarlak panoramik cam asansör", "yapi", 3.4, 3.4, 9.2, "glb:asansor", F_FOTO)
cat("dairesel-merdiven", "Dairesel merdiven, cam korkuluk", "yapi", 7.5, 7.5, 6.6, "glb:merdiven", F_FOTO)
cat("yatak-cift", "Çift kişilik yatak", "oturma", 2.0, 2.25, 1.25, "glb:yatak", F_FOTO)
cat("komodin-lamba", "Komodin ve lamba", "masa", 0.55, 0.45, 1.05, "glb:komodin", F_FOTO)
cat("kanepe-kavisli", "Kavisli kanepe, açık gri", "oturma", 2.3, 1.0, 0.72, "glb:kanepe_kavisli", F_FOTO)
cat("beyaz-sehpa", "Beyaz mermer sehpa, koyu ayak", "masa", 1.1, 0.7, 0.42, "glb:beyaz_sehpa", F_FOTO)
cat("hali-suit", "Süit halısı, mavi ve taba desen", "zemin", 4.4, 3.3, 0.02, "glb:hali_suit", F_FOTO)
cat("konsol-tv", "Mermer konsol, televizyon, laleler", "masa", 2.6, 0.5, 2.0, "glb:konsol_tv", F_FOTO)
cat("kure-avize", "Halkalı küre avize", "aydinlatma", 0.9, 0.9, 2.2, "glb:kure_avize", F_FOTO)
cat("perde", "Boydan perde, koyu taba", "dekor", 0.9, 0.2, 5.0, "glb:perde", F_FOTO)
cat("perde-kisa", "Perde, koyu taba, alçak pencere", "dekor", 0.9, 0.2, 3.2, "glb:perde_kisa", F_FOTO)
cat("bar-rafi", "Işıklı bar rafları ve kahve makineleri", "raf", 6.0, 0.55, 3.3, "glb:bar_rafi", F_FOTO)
cat("kanepe-desenli", "Desenli gri kanepe", "oturma", 2.2, 0.85, 0.82, "glb:kanepe_desenli", F_FOTO)
cat("taba-berjer", "Berjer, taba kadife", "oturma", 0.75, 0.78, 0.85, "glb:berjer_taba", F_FOTO)
cat("koyu-sehpa", "Alçak koyu ahşap sehpa", "masa", 1.2, 0.65, 0.42, "glb:koyu_sehpa", F_FOTO)
cat("mor-tablo", "Tablo, mor soyut", "dekor", 1.5, 0.05, 1.0, "glb:mor_tablo", F_FOTO)
cat("ayakli-lamba", "Ayaklı lamba", "aydinlatma", 0.4, 0.4, 1.6, "glb:ayakli_lamba", F_FOTO)
cat("masaj-yatagi", "Masaj yatağı ve tabure", "ekipman", 0.8, 2.0, 0.85, "glb:masaj", F_VID)
cat("spa-konsol", "Spa konsolu ve yuvarlak ayna", "masa", 1.9, 0.55, 2.2, "glb:spa_konsol", F_VID)
cat("sezlong", "Dinlenme koltuğu, krem", "oturma", 0.75, 1.6, 0.95, "glb:sezlong", "Sunum s.7 renderı")
cat("seccade-hali", "Mescit halısı", "zemin", 4.2, 3.6, 0.02, "glb:seccade", "Varsayım: namaz bölümünün fotoğrafı yok")
cat("abdest-unitesi", "Abdest yeri, bronz musluk ve taş oturak", "ekipman", 1.5, 1.25, 2.3, "glb:abdest", F_FOTO)
cat("ampullu-ayna", "Meşe dolap ve ampullü ayna", "masa", 0.95, 0.55, 2.2, "glb:ampullu_ayna", F_FOTO)
cat("toplanti-masasi", "Toplantı masası", "masa", 4.2, 1.3, 0.76, "glb:toplanti", "Sunum s.10 renderı")
cat("toplanti-koltugu", "Toplantı koltuğu, krem", "oturma", 0.6, 0.6, 0.85, "glb:toplanti_koltuk", "Sunum s.10 renderı")
cat("puro-koltugu", "Kırmızı deri koltuk", "oturma", 0.85, 0.85, 0.82, "glb:puro_koltuk", "Sunum s.7 renderı")
cat("sarap-dolabi", "Işıklı şarap ve puro dolabı", "dekor", 1.8, 0.4, 2.5, "glb:sarap_dolabi", "Sunum s.7 renderı")
cat("magaza-rafi", "Mağaza rafı, ışıklı", "dekor", 1.8, 0.45, 2.4, "glb:magaza_rafi", "Sunum s.6 renderı")
cat("magaza-masasi", "Mağaza teşhir masası", "masa", 1.6, 0.9, 0.95, "glb:magaza_masa", "Sunum s.6 renderı")
cat("sanat-ekrani", "Dikey sanat ekranı", "dekor", 1.7, 0.08, 2.2, "glb:sanat_dikey", F_FOTO)
cat("dev-ekran", "Restoran dev ekranı", "dekor", 5.4, 0.12, 2.5, "glb:dev_ekran", F_FOTO)
cat("mavi-pano", "Mavi cam karo pano", "dekor", 1.5, 0.06, 2.2, "glb:mavi_pano", F_FOTO)
cat("saksi-yaprak", "Pirinç saksı, geniş yapraklı", "bitki", 0.75, 0.75, 1.25, "glb:saksi_yaprak", F_FOTO)
cat("saksi-ejder", "Pirinç saksı, dracaena", "bitki", 0.65, 0.65, 2.1, "glb:saksi_ejder", F_FOTO)
cat("saksi-agac", "Pirinç saksı, örgü gövdeli ficus", "bitki", 1.5, 1.5, 3.1, "glb:saksi_agac", F_FOTO)
cat("huni-bahcesi", "Huni dibi bambu ve eğrelti", "bitki", 1.8, 1.2, 3.0, "glb:huni_bahcesi", F_FOTO)
cat("cicek-kaide", "Aynalı kaideler, sarı çiçek, sarmaşık", "bitki", 2.5, 0.9, 2.6, "glb:cicek_kaide", F_FOTO)
cat("piyano", "Beyaz kuyruklu piyano", "ekipman", 1.55, 2.3, 1.7, "glb:piyano", F_FOTO)
cat("bagaj-arabasi", "Bagaj arabası, bavullu", "ekipman", 1.15, 0.65, 1.95, "glb:bagaj_arabasi", F_FOTO)
cat("bistro-masa", "Küçük cam önü masa", "masa", 0.65, 0.65, 0.72, "glb:bistro", F_PLAN)
cat("teras-masa", "Teras masası", "masa", 0.8, 0.8, 0.72, "glb:teras_masa", F_PLAN)
cat("teras-koltuk", "Teras koltuğu", "oturma", 0.65, 0.65, 0.78, "glb:teras_koltuk", F_PLAN)
# ıslak hacim, mutfak, ofis ve ekip donanımı (web/src/scene/donanim.ts kurar)
V = "Belgede yok, varsayım"
cat("lavabo", "Lavabo dolabı, mermer tezgâh ve ışıklı ayna", "ekipman", 0.8, 0.45, 2.0, "proc:lavabo", V)
cat("lavabo-cift", "Çift lavabo, mermer tezgâh ve ışıklı ayna", "ekipman", 1.7, 0.5, 2.0, "proc:lavabo_cift", V)
cat("klozet", "Asma klozet ve gömme rezervuar", "ekipman", 0.42, 0.62, 1.1, "proc:klozet", V)
cat("dusakabin", "Cam duşakabin, tepe duşu", "ekipman", 0.8, 0.9, 2.1, "proc:dusakabin", V)
cat("wc-kabini", "WC kabini, ceviz kapılı", "ekipman", 0.95, 1.5, 2.1, "proc:wc_kabini", V)
cat("gardirop", "Süit gardırobu, ceviz", "ekipman", 1.2, 0.6, 2.2, "proc:gardirop", V)
cat("mutfak-tezgahi", "Mutfak tezgâhı, eviyeli", "ekipman", 1.8, 0.65, 0.92, "proc:mutfak_tezgahi", V)
cat("mutfak-ocagi", "Endüstriyel ocak ve davlumbaz", "ekipman", 1.2, 0.7, 2.1, "proc:mutfak_ocagi", V)
cat("mutfak-dolabi", "Paslanmaz soğutucu dolap", "ekipman", 1.2, 0.7, 2.0, "proc:mutfak_dolabi", V)
cat("mutfak-adasi", "Hazırlık tezgâhı, tabak ve kaplar", "ekipman", 1.8, 0.8, 1.1, "proc:mutfak_adasi", V)
cat("calisma-masasi", "Çalışma masası, ekran ve koltuk", "ekipman", 1.4, 1.25, 1.2, "proc:calisma_masasi", V)
cat("dosya-dolabi", "Dosya dolabı", "ekipman", 1.0, 0.42, 1.9, "proc:dosya_dolabi", V)
cat("ekip-dolabi", "Personel dolabı, dört gözlü", "ekipman", 1.2, 0.48, 1.9, "proc:ekip_dolabi", V)
cat("bavul-rafi", "Bavul rafı", "ekipman", 1.6, 0.6, 1.9, "proc:bavul_rafi", V)
cat("havlu-rafi", "Havlu ve çarşaf rafı", "ekipman", 1.2, 0.45, 1.9, "proc:havlu_rafi", V)
cat("sedan-uzun", "Uzun şasi siyah sedan", "arac", 2.0, 5.45, 1.5, "proc:sedan", "GE transfer aracı (logosuz)")

# ============================================================================ giriş katı: duvarlar
DARK = {"from": 3.05, "material": "koyu_desen"}
df = smooth([(7.2, -11.4), (7.5, -10.3), (8.3, -9.1), (9.3, -8.1), (10.4, -7.2), (11.5, -6.5), (12.7, -5.8), (14.6, -4.7), (16.5, -4.15), (19.1, -3.9), (22.3, -4.0), (24.6, -4.45), (26.2, -5.0), (26.65, -5.7)])
wall("duvar-dutyfree", df, 4.3, upper=DARK, t=0.3, base="pirinc", note="Foto: duty free duvarı, üstte koyu desenli bant")
wall("duvar-dutyfree-bati", [(7.2, -11.4), (10.0, -15.75)], 4.3, upper=DARK, t=0.3, base="pirinc")
wall("duvar-dutyfree-dogu", [(26.65, -5.7), (26.0, -7.0), (25.5, -8.7), (24.9, -10.2), (24.5, -11.6), (25.4, -12.4), (25.4, -15.3)], 4.3, "pul_desen", t=0.3, base="pirinc", note="Video 01:19: balık pulu kabartmalı duvar")
GREEN = smooth([(1.75, -0.95), (3.4, -0.75), (5.2, -0.5), (7.1, -0.1), (9, 0.4), (11, 1.15), (13, 2.05), (15, 3.1), (16.6, 3.85)])
wall("yesil-cam", GREEN, 3.9, "cam_yesil_isikli", t=0.32, kind="isikli_panel", note="Foto: resepsiyonun arkasındaki damarlı ışıklı cam; iki yüzü de görünüyor")
wall("guvenlik-duvar-dogu", smooth([(-1.75, -1.3), (-3.5, -1.65), (-5.0, -2.4), (-6.5, -3.45), (-8.0, -4.5), (-9.2, -5.25)]), 2.5, t=0.35, base="pirinc", rounded=True, note="Video 00:50")
wall("guvenlik-duvar-bati", smooth([(-18.0, 1.2), (-16.4, 1.9), (-14.6, 3.6), (-13.0, 5.8), (-11.3, 8.0)]), 2.5, t=0.35, base="pirinc", rounded=True, note="Video 00:50")
wall("gumruk-duvari", [(-11.3, 8.0), (-15.55, 10.35)], 2.5, t=0.2, base="pirinc", note="Foto: kabinlerin solundaki krem bölme")
door("kapi-gumruk", "gumruk-duvari", (-13.2, 9.05), 1.6, 2.2, "cam_kapi")
ofis = Polygon([(16.7, 3.85), (21.1, 0.35), (24.05, 3.5), (17.35, 8.45), (15.5, 6.0)]).buffer(-0.7).buffer(0.7, quad_segs=10)
wall("ofis-blok", ring(ofis) + ring(ofis)[:1], 3.05, "koyu_cam_panel", t=0.12, base="pirinc", note="Video 00:55-00:56: koyu camlı blok, üstünde toplantı odası")
polis = Polygon([(7.0, 9.95), (11.3, 7.2), (13.75, 10.6), (9.35, 13.5)]).buffer(-0.35).buffer(0.35, quad_segs=6)
wall("polis-ofisi", ring(polis) + ring(polis)[:1], 3.1, t=0.18, base="pirinc", note="Planda polis, güvenlik ofisi ve bavul odası; fotoğrafı yok")
door("kapi-ofis", "ofis-blok", (22.57, 1.92), 1.0)
door("kapi-polis", "polis-ofisi", (9.1, 8.6), 1.0)
door("kapi-bavul", "polis-ofisi", (12.5, 8.9), 1.6)
gate = [(-2.25, -16.85), (-0.2, -16.0), (2.2, -15.35), (5.0, -14.2), (8.2, -13.05)]
wall("ruzgarlik", gate, 3.1, "koyu_desen", t=0.2, base="pirinc", topCap="krem_tas", note="Foto: koyu desenli kapı kutusu")
wall("ruzgarlik-bati", [(-2.25, -16.85), (-1.55, -18.75)], 3.1, "koyu_desen", t=0.2, base="pirinc", topCap="krem_tas")
door("kapi-gidis-1", "ruzgarlik", (0.9, -15.7), 2.4, 2.6, "cam_kapi")
door("kapi-gidis-2", "ruzgarlik", (5.6, -13.98), 2.4, 2.6, "cam_kapi")
bench = smooth([(5.2, -4.0), (6.6, -3.3), (8.2, -2.75), (10.2, -2.35), (12.2, -2.2)])
wall("alcak-banko", bench, 1.1, t=0.45, base="pirinc", rounded=True, note="Foto: koridordaki alçak kavisli krem duvar")
# doğu çekirdek
core = arc(E0, 6.25, 148, 14, 3) + [(36.4, 0.35), (37.4, -0.2), (38.5, -0.35), (45.35, -0.3)]
wall("lounge-duvari-dogu", [(43.3, -0.31), (45.35, -0.3)], 3.3, t=0.28, base="pirinc")
wall("lounge-duvari", core[:-1] + [(43.3, -0.31)], 4.6, t=0.28, base="pirinc", slot=[3.05, 3.32], note="Foto: lounge arkasındaki kavisli taş duvar; koyu bant ve üstte asma kat korkuluğu")
for i, a in enumerate((112, 92, 60, 40)): door(f"kapi-cekirdek-{i+1}", "lounge-duvari", pol(E0, 6.25, a), 1.05, 2.4)
for i, a in enumerate((146.5, 109, 74, 50)):
    wall(f"cekirdek-bolme-{i+1}", [pol(E0, 6.4, a), pol(E0, 14.2, a)], 3.05, t=0.15)
wall("cekirdek-koridor", arc(E0, 14.25, 146.5, 50, 3), 3.05, t=0.18, base="pirinc")
wall("mescit-perde", [pol(E0, 10.6, 146.5), pol(E0, 10.6, 128)], 3.05, t=0.12, ev="varsayim")
# batı: puro ve şarap bloğu
puro = [(-36.5, -7.35), (-37.6, -10.0), (-39.8, -14.6)]
wall("puro-bati", puro, 4.0, t=0.25, base="pirinc", topCap="koyu_desen")
wall("puro-kuzey", arc(W0, 13.8, 244.5, 303, 3), 4.0, t=0.25, base="pirinc", topCap="koyu_desen")
wall("puro-medya", arc(W0, 6.05, 243, 307, 3), 5.2, t=0.25, base="pirinc", note="Planda MEDIA WALL")
wall("bar-arka", [(-30.05, -6.85), (-28.6, -8.95), (-27.25, -10.9), (-26.3, -13.75)], 5.2, t=0.25, base="pirinc", note="Foto: barın arkasındaki taş duvar")
wall("puro-ic", [(-33.1, -15.6), (-33.5, -9.6), (-37.4, -9.9)], 4.0, "kok_ceviz_panel", t=0.15)
door("kapi-puro", "puro-bati", (-38.4, -11.6), 1.7, 2.5, "cam_kapi")
# batı: güney blok ve geliş bölümü
wall("bati-guney-ic", arc(W0, 6.1, 113, 38, 3), 5.2, t=0.22, base="pirinc")
for i, a in enumerate((114.5, 90, 72, 41)): wall(f"bati-guney-bolme-{i+1}", [pol(W0, 6.2, a), pol(W0, 13.7, a)], 3.4, t=0.15)
wall("bati-guney-dis", arc(W0, 13.75, 114.5, 41, 3), 3.4, t=0.18, base="pirinc")
for i, a in enumerate((102, 81, 56)): door(f"kapi-bati-guney-{i+1}", "bati-guney-ic", pol(W0, 6.1, a))
wall("gelis-bolme", [(-28.9, 1.75), (-28.0, 0.0), (-21.6, 0.1), (-18.0, 1.2)], 2.6, t=0.18, base="pirinc", note="Planda gelen ve giden yolcuyu ayıran çizgi")
wall("gelis-bolme-kuzey", [(-47.7, -10.85), (-43.15, -8.0)], 2.6, "cam_bolme", t=0.05, kind="cam_bolme")
wall("transfer-bolme", [(-43.15, -8.0), (-44.6, -3.85), (-43.0, -1.55), (-41.4, -0.05), (-39.45, -0.35)], 2.6, "cam_bolme", t=0.05, kind="cam_bolme")
wall("transfer-bolme-ic", [(-43.15, -8.0), (-38.95, -5.2)], 2.6, "cam_bolme", t=0.05, kind="cam_bolme")
wall("gelis-bolme-ic", smooth([(-39.45, -0.35), (-38.6, 1.9), (-37.2, 3.4), (-36.25, 3.6)]), 2.6, t=0.18, base="pirinc")
for x, z in [(-33.4, -17.3), (-39.8, -16.1), (-27.95, -14.2), (-45.3, -12.2), (-39.7, -7.2), (-26.6, -5.1), (-41.5, 0.1), (-26.6, 1.1), (-21.6, -7.4), (-39.5, 3.6), (-43.6, 7.5), (-24.0, 7.5)]:
    WL.append({"id": f"kolon-{len(WL)}", "kind": "kolon", "floorId": "giris", "path": [[x, z], [x + 0.01, z]], "height": YW - 0.3, "thickness": 0.6, "material": "pirinc_fircali", "baseY": 0, "evidence": "gorsel_yorum", "note": "Planda taralı daire; foto: pirinç kaplı kolon"})

# ============================================================================ asma katlar
wmez = Polygon([(-29.2, -18.05), (-26.6, -17.0), (-24.15, -15.5), (-22.2, -13.8), (-20.7, -12.1), (-19.5, -9.8), (-20.4, -7.4), (-21.9, -5.2), (-22.9, -2.8), (-23.3, -0.6), (-22.9, 1.2), (-21.7, 3.7), (-20.7, 7.0), (-24.0, 11.0), (-26.5, 12.6)]
               + arc(W0, 16.45, 62, 288, 3)).buffer(0).intersection(INNER)
whole = wmez.difference(Point(*W0).buffer(3.95, quad_segs=32))
emeet = Polygon([(21.5, 1.05), (15.5, 5.7), (19.9, 11.5), (24.5, 8.0), (23.3, 2.8)]).buffer(-0.8).buffer(0.8, quad_segs=10)
emez = Polygon(arc(E0, 16.25, 138, 20, 3) + [(44.9, 6.0), (45.4, 3.0), (45.45, -0.2), (45.2, -3.0), (44.45, -5.2), (42.75, -4.45), (43.55, -0.35), (38.5, -0.35), (37.4, -0.2), (36.4, 0.35)] + arc(E0, 6.1, 14, 152, 3)).buffer(0)
emez = unary_union([emez, emeet, Polygon([(19.9, 11.5), (24.5, 8.0), (23.6, 3.0), (26, 9), (20, 13.6), (17.2, 12.4)])]).buffer(0.05).buffer(-0.05).intersection(INNER)
if emez.geom_type != "Polygon": emez = max(emez.geoms, key=lambda g: g.area)
def slab(id, g, y, th, lobe, src):
    return {"id": id, "floorId": "asma", "center": list(K.LOBES[lobe]["c"]), "inner": 3.95 if lobe == "bati" else 6.1, "outer": K.LOBES[lobe]["r"], "start": 0, "end": 360,
            "elevation": y, "thickness": th, "polygon": ring(g), "holes": [[[R3(a), R3(b)] for a, b in list(h.coords)[:-1]] for h in g.interiors], "evidence": "gorsel_yorum", "source": src}
SLABS = [slab("asma-kat-bati", whole, YW, 0.4, "bati", "sunum s.16"), slab("asma-kat-dogu", emez, YE, 0.35, "dogu", "sunum s.16, +3.50 etiketi")]
CORK = dict(kind="korkuluk", mat="cam_korkuluk", floor="asma", t=0.03)
wall("korkuluk-bati-dogu", [(-19.75, -9.9), (-20.5, -7.4), (-22.0, -5.2), (-23.0, -2.8), (-23.4, -0.6), (-23.0, 1.25), (-21.8, 3.75)], 1.1, y=YW, **CORK)
wall("korkuluk-dogu", [(42.8, -4.4), (43.6, -0.35)], 1.1, y=YE, **CORK)
# batı asma kat duvarları
wall("spa-duvari", arc(W0, 5.95, 243, 320, 2.5), 3.6, "nervur_ahsap", "asma", 0.22, YW, base="pirinc", topCap="koyu_desen", note="Foto: nervürlü ahşap duvar")
door("kapi-spa", "spa-duvari", pol(W0, 5.95, 313), 1.4, 2.4, "aydinlik_kapi")
wall("koridor-suit-ic", arc(W0, 5.95, 172, 48, 2.5), 3.6, "nervur_ahsap", "asma", 0.22, YW, base="pirinc", topCap="koyu_desen", note="Planda merdiveni çevreleyen kalın yay")
wall("restoran-mutfak", [(-36.0, -7.35), (-36.55, -11.0), (-36.9, -14.2), (-37.1, -18.0)], 3.4, "krem_tas", "asma", 0.25, YW, ceil=True, base="pirinc", slot=[2.75, 2.95], note="Foto: mutfak geçişli krem taş duvar")
wall("mutfak-dogu", [(-31.6, -7.6), (-31.0, -13.0), (-30.7, -18.2)], 3.2, "krem_tas", "asma", 0.18, YW, ceil=True)
wall("spa-bati", [pol(W0, 6.1, 314), (-23.7, -14.4)], 3.2, "gri_siva", "asma", 0.15, YW, ceil=True)
wall("spa-dogu", [pol(W0, 6.6, 327), (-21.2, -10.6)], 3.2, "gri_siva", "asma", 0.15, YW)
wall("mescit-asma-bolme", [(-28.6, -8.2), (-26.7, -11.6), (-28.4, -13.3), (-30.8, -13.3)], 3.0, "krem_tas", "asma", 0.15, YW)
fw = K.FUNNELS["bati-uc"]
scr = [(R3(fw[0] + 6.1 * math.cos(math.radians(a))), R3(fw[1] + 6.1 * math.sin(math.radians(a)))) for a in range(-62, 11, 4)]
wall("ekran-duvari", scr, 3.3, "krem_tas", "asma", 0.35, YW, base="pirinc", note="Foto: dev ekranın kavisli duvarı")
wall("suit1-kuzey", [(-49.4, 1.55), (-39.7, -0.55)], 3.2, "duvar_kagidi", "asma", 0.16, YW, ceil=True)
SW = [167.7, 142.0, 117.6, 86.0]
for i, a in enumerate(SW[1:]): wall(f"suit-bolme-{i+1}", [pol(W0, 7.1, a), pol(W0, 16.25, a)], 3.2, "duvar_kagidi", "asma", 0.16, YW, ceil=True)
wall("suit-bolme-4", [pol(W0, 7.1, 66), pol(W0, 16.0, 66)], 3.2, "duvar_kagidi", "asma", 0.16, YW, ceil=True)
wall("suit-bolme-5", [pol(W0, 7.1, 38), pol(W0, 15.6, 36)], 3.2, "duvar_kagidi", "asma", 0.16, YW, ceil=True)
wall("suit-ic-bati", arc(W0, 7.15, 165, 38, 3), 3.2, "krem_tas", "asma", 0.18, YW, ceil=True)
for i, a in enumerate((160.5, 126, 110.5, 48)): door(f"kapi-suit-{i+1}", "suit-ic-bati", pol(W0, 7.15, a))
BATH_W = [(142.6, 155), (133, 141.4), (92, 104), (55, 66)]
for i, (a0, a1) in enumerate(BATH_W): wall(f"banyo-{i+1}", [pol(W0, 7.25, a0), pol(W0, 10.3, a0)] + arc(W0, 10.3, a0, a1, 3)[1:] + [pol(W0, 7.25, a1)], 2.7, "duvar_kagidi", "asma", 0.12, YW)
for i, a in enumerate((155, 133, 104, 55)): door(f"kapi-banyo-{i+1}", f"banyo-{i+1}", pol(W0, 8.75, a), 0.85, 2.2)
door("kapi-mutfak-asma", "restoran-mutfak", (-36.72, -12.6), 1.0)
# doğu asma kat
emeet_kapi = list(LineString(ring(emeet) + ring(emeet)[:1]).interpolate(LineString(ring(emeet) + ring(emeet)[:1]).project(Point(23.75, 4.9))).coords[0])
wall("toplanti-cam", ring(emeet)[:], 2.9, "cam_bolme", "asma", 0.05, YE, kind="cam_bolme", note="Video 00:55: koyu bloğun üstündeki camlı oda")
wall("suit-ic-dogu", arc(E0, 7.95, 134, 24, 3), 3.0, "koyu_desen", "asma", 0.18, YE, ceil=True, note="Foto: korkuluğun gerisindeki koyu desenli üst duvar")
SE = [131.0, 102.6, 80.0, 48.0, 22.5]
for i, a in enumerate(SE): wall(f"suit-bolme-d{i+1}", [pol(E0, 8.0, a), pol(E0, 16.0, a)], 3.0, "duvar_kagidi", "asma", 0.16, YE, ceil=True)
for i, a in enumerate((117.4, 97, 74, 39)): door(f"kapi-suit-{i+5}", "suit-ic-dogu", pol(E0, 7.95, a))
BATH_E = [(103.4, 112.8), (82, 92), (52, 68), (24, 33)]
for i, (a0, a1) in enumerate(BATH_E): wall(f"banyo-{i+5}", [pol(E0, 8.05, a0), pol(E0, 10.9, a0)] + arc(E0, 10.9, a0, a1, 3)[1:] + [pol(E0, 8.05, a1)], 2.7, "duvar_kagidi", "asma", 0.12, YE)
for i, a in enumerate((112.8, 92, 68, 33)): door(f"kapi-banyo-{i+5}", f"banyo-{i+5}", pol(E0, 9.45, a), 0.85, 2.2)
door("kapi-toplanti", "toplanti-cam", tuple(emeet_kapi), 1.0, 2.3, "cam_kapi")
wall("asansor-dogu", [(38.9, 1.3), (38.9, 4.2), (43.2, 5.6), (43.2, 1.3), (38.9, 1.3)], 6.4, "krem_tas", "giris", 0.2, 0.0, ev="gorsel_yorum")

# ============================================================================ alanlar
LB = {k: Point(*K.LOBES[k]["c"]).buffer(K.LOBES[k]["r"] + 3) for k in K.LOBES}
MR = "mermer"
def sect(c, r0, r1, a0, a1): return arc(c, r1, a0, a1) + (arc(c, r0, a1, a0) if r0 > 0.05 else [c])
g_df = Polygon(df + [(26.0, -7.0), (25.5, -8.7), (24.9, -10.2), (24.5, -11.6), (25.4, -12.4), (25.4, -17.5), (16, -14), (10.0, -15.75)])
g_core = Polygon(core[:-1] + [(45.35, -0.3), (48, 6), (40, 20), (29, 20), (14, 16), pol(E0, 14.3, 146.5)])
g_lounge = Polygon([(22.2, 0.9), (21.6, -4.1)] + df[-8:] + [(26.0, -7.0), (25.5, -8.7), (24.9, -10.2), (24.5, -11.6), (25.4, -12.4), (25.4, -17.5), (34, -18), (43, -12), (48, -5), (48, -0.3), (38.5, -0.35)] + core[::-1][3:])
space("resepsiyon", "Resepsiyon ve karşılama", "reception", "giris", [(-11.3, 8.0), (-1.75, 0.6), (1.6, -0.9)] + GREEN + [(17.35, 8.45), (17, 12), (8, 18), (-2, 20), (-12, 16), (-15.55, 10.35)], MR, src="sunum s.15 CHECK-IN ve KARŞILAMA MASASI; foto resepsiyon")
space("pasaport-gidis", "Pasaport kontrol (gidiş)", "passport", "giris", [(-11.3, 8.0), (-9.6, 4.4), (-4.4, 0.4), (-1.75, 0.6)], MR, "dogrulanmis")
space("guvenlik", "Güvenlik kontrol", "security", "giris", [(-9.6, 4.4), (-11.3, 8.0), (-18.0, 1.2), (-16.5, -5.3), (-9.2, -5.25), (-1.75, -1.3), (-1.75, 0.6), (-4.4, 0.4)], MR, "dogrulanmis")
space("gumruk", "Gümrük ve gelen yolcu çıkışı", "customs", "giris", [(-18.0, 1.2), (-11.3, 8.0), (-15.55, 10.35), (-19, 9)], MR, "dogrulanmis")
space("bekleme", "Bekleme salonu ve mağaza alanı", "waiting", "giris", [(-9.2, -5.25), (-16.5, -5.3), (-19, -9.5), (-12, -16), (-3, -20), (-2.25, -16.85), (8.2, -13.05), (7.2, -11.4)] + df[6:30] + [(3.4, -0.9), (-1.75, -1.3)], MR, src="proje sahibi: kapının tam karşısında; foto koridor ve butik", capacity=60)
space("kapi-gidis", "Ayrılış kapısı", "gate", "giris", gate + [(10.0, -15.75), (6, -19), (-1.55, -18.75)], "paspas", "dogrulanmis", "sunum s.15 kırmızı gidiş okları")
space("dutyfree", "Duty Free", "dutyfree", "giris", g_df, MR, "dogrulanmis")
space("koridor-dogu", "Lounge koridoru", "waiting", "giris", df[30:58] + [(21.6, -4.1), (22.2, 0.9), (21.1, 0.35), (16.7, 3.85)] + GREEN[::-1][:-6], MR, src="foto duty free oturma alanı")
space("ofis", "Ofisler", "service", "giris", ofis, "hali_koyu", "dogrulanmis")
space("lounge", "Lounge", "lounge", "giris", g_lounge, MR, src="sunum s.10 ve s.15; foto lounge", capacity=60)
space("mescit-giris", "Mescit", "prayer", "giris", sect(E0, 6.4, 14.2, 146.5, 109), "mermer_kucuk", "dogrulanmis")
space("wc-dogu", "WC", "wc", "giris", sect(E0, 6.4, 14.2, 109, 74), "mermer_kucuk", "dogrulanmis")
space("crew-lounge", "Crew lounge", "crew", "giris", sect(E0, 6.4, 14.2, 74, 50), "mermer_kucuk", "dogrulanmis")
space("bagaj-tarama", "Bagaj tarama", "baggage", "giris", sect(E0, 6.4, 18, 50, 20), "beton", "dogrulanmis")
space("puro-sarap", "Puro ve şarap deneyim alanı", "cigar", "giris", puro + arc(W0, 13.7, 244.5, 270, 3)[1:] + [(-33.1, -15.6), (-33.5, -9.6)], "parke_koyu", "dogrulanmis", clip=False)
space("alacarte-bar", "A la Carte ve bar", "bar", "giris", [(-30.05, -6.85), (-27.25, -10.9), (-26.3, -13.75), (-26, -20), (-14, -14), (-16.5, -5.3), (-18.0, 1.2), (-28.0, 0.0), (-29.5, -1)], MR, "dogrulanmis", capacity=40)
space("bati-hol", "Batı holü ve dairesel merdiven", "stair", "giris", Polygon(arc(W0, 6.0, 0, 357)).union(Polygon([(-39, -5), (-47.7, -10.85), (-46, -16), (-34, -20), (-26, -20), (-26.3, -13.75), (-33, -15.9), (-39.8, -14.6), (-36.5, -7.35)])), MR)
space("transfer-giris", "Transfer yolcu", "transfer", "giris", [(-43.15, -8.0), (-44.6, -3.85), (-43.0, -1.55), (-41.4, -0.05), (-39.45, -0.35), (-38.95, -5.2)], MR, "dogrulanmis")
space("pasaport-gelis", "Pasaport kontrol (geliş)", "passport", "giris", [(-47.7, -10.85), (-43.15, -8.0), (-44.6, -3.85), (-43.0, -1.55), (-41.4, -0.05), (-40.2, 4), (-46, 12), (-54, 4), (-52, -9)], MR, "dogrulanmis")
space("dutyfree-gelis", "Duty Free (geliş)", "dutyfree", "giris", [(-40.2, 4), (-39.45, -0.35), (-37.2, 3.4), (-36.25, 3.6), pol(W0, 13.75, 114.5), pol(W0, 18, 114.5), (-46, 12)], MR, "dogrulanmis")
space("dus-wc-bati", "Duş ve WC", "wc", "giris", sect(W0, 6.2, 13.7, 114.5, 41), "mermer_kucuk", "dogrulanmis")
space("bekleme-bati", "Gelen yolcu bekleme alanı", "waiting", "giris", [(-28.9, 1.75), (-28.0, 0.0), (-21.6, 0.1), (-18.0, 1.2), (-19, 9), (-24, 13), pol(W0, 13.8, 41), pol(W0, 6.2, 41)], MR, "dogrulanmis")
# asma kat
def aspace(id, name, typ, poly, fin, ev="dogrulanmis", slabg=whole, **kw):
    g = (Polygon(poly) if not hasattr(poly, "exterior") else poly).buffer(0).intersection(slabg)
    space(id, name, typ, "asma", g, fin, ev, "sunum s.16 (etiketli)", clip=False, **kw)
rest = Polygon([(-36.0, -7.35), (-36.55, -11.0), (-36.9, -14.2), (-37.1, -19), (-46, -18), (-52, -9), (-44.9, -9.5)] + scr[1:] + [(-43.6, 0.2), (-39.7, -0.55), pol(W0, 5.95, 172), pol(W0, 5.0, 200), pol(W0, 5.95, 243)])
aspace("restoran", "A la Carte restoran", "restaurant", rest, "hali_kok", capacity=48)
aspace("mutfak-asma", "Mutfak", "service", [(-36.0, -7.35), (-37.1, -19), (-30.7, -19), (-31.6, -7.6)], "beton", "gorsel_yorum")
aspace("mescit-asma", "Mescit", "prayer", [(-31.0, -13.3), (-30.7, -19), (-23.7, -14.4), (-26.7, -11.6), (-28.4, -13.3)], "parke_acik")
aspace("spa", "SPA ve Wellness", "spa", [pol(W0, 6.1, 314), (-23.0, -15.2), (-19, -11), pol(W0, 6.6, 327)], "parke_acik")
aspace("cabin-crew", "Cabin crew", "crew", [pol(W0, 6.6, 327), (-19, -11), (-20, 8), pol(W0, 15.6, 36), pol(W0, 7.1, 38)], "parke_acik")
for i in range(3): aspace(f"suit-{i+1}", f"Suit {i+1}", "suite", sect(W0, 7.2, 18, SW[i], SW[i + 1]), "parke_acik")
aspace("suit-4", "Suit 4", "suite", sect(W0, 7.2, 18, 66, 38), "parke_acik")
aspace("merdiven-asma", "Servis merdiveni", "stair", sect(W0, 7.2, 18, 86, 66), "beton")
aspace("galeri-bati", "Asma kat holü", "circulation", Polygon(arc(W0, 7.1, 0, 357)).difference(rest), "parke_acik", "gorsel_yorum")
aspace("toplanti", "Toplantı odası", "meeting", emeet, "hali_koyu", slabg=emez)
for i in range(4): aspace(f"suit-{i+5}", f"Suit {i+5}", "suite", sect(E0, 8.0, 18, SE[i], SE[i + 1]), "parke_acik", slabg=emez)
aspace("galeri-dogu", "Asma kat galerisi", "circulation", sect(E0, 6.1, 7.95, 150, 14), "parke_acik", "gorsel_yorum", slabg=emez)
# teraslar
def terrace(id, floor, poly, **kw): space(id, "Sigara terası", "terrace", floor, poly, "ahsap_deck", "dogrulanmis", clip=False, **kw)
OUTB = K.OUTLINE.buffer(0.12)
def out(poly):
    g = Polygon(poly).buffer(0).difference(OUTB); return g if g.geom_type == "Polygon" else max(g.geoms, key=lambda q: q.area)
terrace("teras-kuzeybati", "giris", out([(-46.6, -12.4), (-45, -17.4), (-41, -21), (-36, -22.6), (-31.5, -22.4), (-28.5, -21.2), (-26, -18.4), (-23.5, -17.2), (-19.5, -16.6), (-15, -16.9), (-10, -19.2), (-6, -19.6), (-3, -18.6), (-14, -8), (-34, -4)]))
terrace("teras-kuzeydogu", "giris", out([(18.9, -15.6), (22, -17.6), (27, -18.6), (32, -18.4), (37, -16.4), (40.6, -11.6), (30, -5), (20, -8)]))

# ============================================================================ eşyalar: orta lob
RS = "resepsiyon"
put("resepsiyon-bankosu", 3.25, 2.65, 0, RS)
for x in (1.95, 3.3, 4.6): put("ofis-koltugu", x, 1.65, 0 + random.uniform(-15, 15), RS)
put("saksi-ejder", 0.75, 0.75, 20, RS); put("saksi-yaprak", 7.0, 1.6, 10, RS)
put("hali-yuvarlak", -0.75, 5.0, 0, RS); put("kanepe-yesil", -0.75, 6.0, 180, RS); put("koyu-berjer", -1.95, 4.4, 70, RS); put("lambali-sehpa", 0.55, 4.45, 0, RS)
put("hali-yuvarlak", 7.35, 5.0, 0, RS)
for x, z, r in ((6.3, 5.9, 150), (7.75, 6.25, 190), (8.75, 5.3, -110)): put("yumurta-koltuk", x, z, r, RS)
for x, z in ((6.95, 4.55), (7.5, 4.95), (7.95, 4.45), (7.2, 5.3)): put("fume-sehpa", x, z, 0, RS)
put("koyu-berjer", 5.3, 5.55, 20, RS); put("lambali-sehpa", 4.4, 5.75, 0, RS)
put("bagaj-arabasi", 1.7, 5.3, 20, RS)
PR = 37.4
put("pasaport-kabini", -5.35, 4.1, PR, "pasaport-gidis"); put("pasaport-kabini", -8.45, 6.35, PR, "pasaport-gidis")
XR = -142.0
put("xray-hatti", -9.95, -0.05, XR, "guvenlik"); put("xray-hatti", -13.2, 1.75, XR, "guvenlik")
put("metal-dedektor", -8.6, -0.9, XR, "guvenlik"); put("metal-dedektor", -11.75, 0.75, XR, "guvenlik")
put("sekizgen-sehpa", -5.4, 0.55, 20, "guvenlik"); around("tub-koltuk", -5.4, 0.55, 0.95, 4, 35, sp="guvenlik")
put("karsilama-masasi", -7.3, 12.9, 67, RS); put("ofis-koltugu", -8.35, 13.2, 60, RS)
for a in (112, 118.5, 125, 134): x, z = pol(C0, 17.4, a); put("kapson-koltuk", x, z, toward(x, z, 0, 2), RS)
x, z = pol(C0, 17.4, 129.5); put("saksi-yaprak", x, z, 0, RS)
put("piyano", 3.0, 12.6, -140, RS)
for x, z, r in ((4.75, 12.2, -60), (5.3, 15.6, -140), (8.2, 12.2, 40)): put("huni-bahcesi", x, z, r, RS)
for x, z, r in ((-1.45, 0.75, -40), (1.35, 0.35, 50), (-1.5, -2.2, -120)): put("huni-bahcesi", x, z, r, RS)
for a in (62, 72): x, z = pol(C0, 17.5, a); put("kapson-koltuk", x, z, toward(x, z, 0, 2), RS)
put("saksi-agac", 13.4, 11.2, 0, RS); put("saksi-yaprak", 15.0, 9.6, 0, RS)
put("cicek-kaide", -4.95, 21.0, 82, RS); put("cicek-kaide", 0.15, 21.0, -82, RS)
# bekleme ve butik
BK = "bekleme"
put("cam-butik", -3.2, -9.3, 0, BK)
for a in (222, 226.5, 231, 235.5, 240, 244.5, 249): x, z = pol(C0, 17.25, a); put("yumurta-koltuk", x, z, toward(x, z, -3.2, -9.3) + random.uniform(-8, 8), BK)
for a in (224.2, 233.2, 242.2): x, z = pol(C0, 17.2, a); put("fume-sehpa", x, z, 0, BK)
put("trompet-masa", -9.6, -9.6, 20, BK); put("trompet-tek", -6.7, -13.0, 0, BK); put("trompet-tek", -4.4, -13.6, 0, BK)
put("trompet-tek", 4.4, -7.4, 0, BK)
put("kapi-bankosu", -1.6, -14.6, 200, BK); put("saksi-ejder", -3.0, -16.9, 0, BK); put("saksi-ejder", 3.4, -14.2, 0, BK)
put("saksi-yaprak", -12.7, -6.4, 0, BK); put("saksi-agac", -14.6, -10.6, 0, BK); put("saksi-yaprak", -13.4, -11.7, 0, BK); put("saksi-yaprak", 4.6, -4.3, 0, BK)
put("sanat-ekrani", *[(a + b) for a, b in zip((8.75, -8.62), (-0.13, 0.13))], toward(8.75, -8.62, 3.0, -3.0), BK, y=0.75)
for x, z in ((7.0, -5.2),): put("sekizgen-sehpa", x, z, 10, BK); around("tub-koltuk", x, z, 1.0, 3, 200, sp=BK)
KD = "koridor-dogu"
for x, z, n, a in ((11.0, -4.35, 4, 40), (14.8, -2.35, 4, 10), (18.4, -2.0, 4, 45), (9.3, -1.35, 3, 100), (12.6, -0.5, 4, 20), (15.8, 0.55, 4, 60)):
    s = BK if x < 10 else KD
    put("sekizgen-sehpa", x, z, a, s); around("tub-koltuk", x, z, 1.02, n, a, sp=s)
put("trompet-tek", 6.6, -2.15, 0, BK); put("saksi-yaprak", 12.9, -2.2, 0, KD); put("saksi-ejder", 17.2, 1.6, 0, KD); put("saksi-yaprak", 10.6, 0.2, 0, KD); put("saksi-ejder", 20.4, -0.3, 0, KD)
# duty free içi
for x, z, r in ((12.4, -10.6, 0), (15.6, -8.0, 0), (19.6, -7.6, 0), (23.0, -8.4, 0)): put("magaza-masasi", x, z, r, "dutyfree")
for x, z, r in ((9.4, -13.6, 57), (13.2, -13.7, 25), (16.2, -12.2, 10), (19.6, -11.2, 0), (22.2, -12.8, 0), (24.2, -9.6, -70), (24.6, -14.2, -90)): put("magaza-rafi", x, z, r, "dutyfree")
door("magaza-dutyfree", "duvar-dutyfree", (13.6, -5.25), 3.2, 2.6, "magaza_cephesi")
door("magaza-dutyfree-2", "duvar-dutyfree", (20.4, -3.88), 3.6, 2.6, "magaza_cephesi")
# ============================================================================ lounge (doğu)
LG = "lounge"
put("kok-hali", 29.1, 0.55, 8, LG)
TABLES = [("organik-masa-a", 27.55, -1.05, 5), ("organik-masa-a", 30.45, -0.75, 200), ("organik-masa-b", 27.55, 2.0, 12), ("organik-masa-a", 31.35, 1.95, -25)]
for cid, x, z, r in TABLES: put(cid, x, z, r, LG)
def stools(x, z, rx, rz, angs):
    for a in angs:
        q = math.radians(a); px, pz = x + rx * math.cos(q), z + rz * math.sin(q); put("yesil-tabure", px, pz, toward(px, pz, x, z) + random.uniform(-12, 12), LG)
stools(27.55, -1.05, 1.5, 1.25, (170, 235, 290)); stools(30.45, -0.75, 1.5, 1.3, (225, 285, 335, 30)); stools(27.55, 2.0, 1.4, 1.7, (150, 200, 95)); stools(31.35, 1.95, 1.5, 1.3, (20, 75, 130, 320))
for x, z, r, y in ((27.6, -0.6, 10, 6.0), (30.8, -0.5, 80, 6.7), (27.9, 2.3, 140, 6.5), (31.2, 2.2, 30, 5.9)): put("dalga-avize", x, z, r, LG, y=y)
put("ucus-ekrani", 35.0, -3.7, -90 + 28, LG)
F = K.FUNNELS["dogu-ic"]
for a in (238, 300, 20, 118, 168):
    x, z = pol(F[:2], 4.05, a); put("sekizgen-sehpa", x, z, a, LG)
    for s in (-1, 1): px, pz = pol(F[:2], 4.05, a + s * 16); put("tub-koltuk", px, pz, toward(px, pz, x, z) * 0.0 + toward(px, pz, *pol(F[:2], 6.5, a)), LG)
for a in (60, 200, 270, 330): x, z = pol(F[:2], 2.25, a); put("huni-bahcesi", x, z, toward(*F[:2], x, z), LG)
put("langirt", 29.6, -9.6, 25, LG); put("bilardo", 32.9, -8.3, 35, LG)
for x, z, r in ((31.6, -13.6, 0), (35.4, -11.9, 0)): put("sekizgen-sehpa", x, z, r, LG); around("tub-koltuk", x, z, 1.05, 2, 20, sp=LG)
put("sekizgen-sehpa", 23.9, -2.3, 0, LG); around("tub-koltuk", 23.9, -2.3, 1.05, 3, 30, sp=LG)
for x, z in ((25.9, -4.0), (34.6, 0.3), (38.2, -1.4), (27.4, -14.6)): put("saksi-yaprak", x, z, 0, LG)
put("saksi-ejder", 24.6, 1.3, 0, LG); put("saksi-ejder", 41.7, -1.1, 0, LG); put("saksi-agac", 37.4, -12.2, 0, LG)
# güney çekirdek
def ep(r, a): return pol(E0, r, a)
x, z = ep(8.6, 128); put("abdest-unitesi", x, z, toward(x, z, *ep(12, 128)) , "mescit-giris")
x, z = ep(8.4, 116); put("ampullu-ayna", x, z, toward(x, z, *ep(12, 116)), "mescit-giris")
x, z = ep(12.4, 128); put("seccade-hali", x, z, toward(x, z, *E0), "mescit-giris", ev="varsayim")
for a in (62, 68): x, z = ep(12.4, a); put("tub-koltuk", x, z, toward(x, z, *E0), "crew-lounge", ev="varsayim")
x, z = ep(11.4, 34); put("xray-hatti", x, z, 34, "bagaj-tarama")
# ============================================================================ batı lob, giriş katı
BR = "alacarte-bar"
bx, bz, br = -25.95, -8.45, 55.3
put("bar-bankosu", bx, bz, br, BR); put("bar-rafi", -27.7, -9.72, 55.3, BR)
ux, uz = math.cos(math.radians(br)), -math.sin(math.radians(br)); fx, fz = math.sin(math.radians(br)), math.cos(math.radians(br))
for k in range(8): t = -3.0 + k * 0.85; put("bordo-tabure", bx + ux * t + fx * 0.85, bz + uz * t + fz * 0.85, br + 180, BR)
for x, z in ((-22.4, -5.6), (-20.0, -8.7), (-22.7, -2.6), (-17.9, -7.0), (-20.9, -11.6)): put("mermer-masa", x, z, 0, BR); around("bordo-koltuk", x, z, 0.85, 4, 45 + random.uniform(-10, 10), sp=BR)
for x, z in ((-32.0, -17.35), (-30.0, -17.0), (-28.1, -16.4), (-26.3, -15.55), (-24.65, -14.45), (-23.1, -13.1)):
    put("bistro-masa", x, z, 0, BR); a = math.degrees(math.atan2(z - W0[1], x - W0[0])) + 90
    for s in (0, 180): px, pz = x + 0.72 * math.cos(math.radians(a + s)), z + 0.72 * math.sin(math.radians(a + s)); put("bordo-koltuk", px, pz, toward(px, pz, x, z), BR)
for x, z in ((-24.6, -7.3), (-23.0, -9.7), (-25.2, -10.6), (-22.0, -4.3), (-26.4, -5.0)): put("tup-avize", x, z, random.uniform(0, 360), BR, y=YW - 0.4)
put("kok-hali", -20.9, -6.0, 60, BR)
BH = "bati-hol"
put("cam-asansor", *W0, 180, BH); put("dairesel-merdiven", *W0, 0, BH)
for x, z in ((-42.6, -14.4), (-44.2, -11.6)): put("sekizgen-sehpa", x, z, 0, BH); around("tub-koltuk", x, z, 1.0, 2, -45, sp=BH)
put("saksi-yaprak", -41.0, -7.9, 0, BH); put("saksi-ejder", -36.5, -17.3, 0, BH); put("saksi-ejder", -28.2, -3.0, 0, BH); put("saksi-yaprak", -46.0, -9.0, 0, BH)
PS = "puro-sarap"
for x, z, r in ((-37.6, -13.6, 150), (-35.2, -13.9, 210), (-36.4, -11.4, 0)): put("puro-koltugu", x, z, r, PS)
put("lambali-sehpa", -36.4, -13.0, 0, PS)
put("sarap-dolabi", -33.55, -13.4, -93, PS); put("sarap-dolabi", -33.7, -11.3, -93, PS); put("sarap-dolabi", -36.0, -15.25, 2, PS); put("sarap-dolabi", -35.6, -10.1, 180, PS)
put("pasaport-kabini", -47.9, 0.0, 150, "pasaport-gelis"); put("pasaport-kabini", -43.7, 2.5, 140, "pasaport-gelis"); put("pasaport-kabini", -45.9, 5.0, 140, "pasaport-gelis")
put("xray-hatti", -41.28, -3.86, 28, "transfer-giris")
for x, z, r in ((-41.0, 8.0, 30), (-38.9, 10.6, 20)): put("magaza-masasi", x, z, r, "dutyfree-gelis")
for x, z, r in ((-39.5, 6.6, 200), (-41.7, 10.4, 40)): put("magaza-rafi", x, z, r, "dutyfree-gelis")
for x, z in ((-25.3, 3.3), (-22.6, 5.6)): put("sekizgen-sehpa", x, z, 0, "bekleme-bati"); around("tub-koltuk", x, z, 1.02, 4, 30, sp="bekleme-bati")
put("saksi-yaprak", -21.0, 2.0, 0, "bekleme-bati"); put("xray-hatti", -16.6, 5.1, 40, "gumruk")
# ============================================================================ asma kat
A = dict(floor="asma")
RE = "restoran"
for x, z in ((-39.2, -16.2), (-41.8, -15.0), (-44.0, -12.9), (-45.9, -10.2), (-39.3, -13.3), (-42.0, -12.0), (-43.6, -9.6), (-39.6, -10.4), (-41.4, -8.2), (-42.6, -5.6), (-42.3, -2.4)):
    a0 = random.uniform(20, 70); put("restoran-masasi", x, z, a0, RE, y=YW, **A); around("taba-koltuk", x, z, 0.86, 4, a0, sp=RE, y=YW, **A)
put("servis-bankosu", -38.35, -11.6, -97, RE, y=YW, **A)
put("sedir", -39.05, -3.7, -108, RE, y=YW, **A)
a = -27; ex, ez = fw[0] + 6.36 * math.cos(math.radians(a)), fw[1] + 6.36 * math.sin(math.radians(a))
put("dev-ekran", ex, ez, toward(ex, ez, ex + math.cos(math.radians(a)), ez + math.sin(math.radians(a))), RE, y=YW + 0.45, **A)
put("saksi-yaprak", -46.6, -8.6, 0, RE, y=YW, **A)
x, z = pol(W0, 5.78, 297); put("mavi-pano", x, z, toward(x, z, *W0), "galeri-bati", y=YW + 0.75, **A)
put("masaj-yatagi", -25.2, -10.3, 45, "spa", y=YW, **A); put("spa-konsol", -27.49, -8.59, 54, "spa", y=YW, **A)
for x, z in ((-23.6, -4.9), (-24.3, -3.6)): put("sezlong", x, z, 100, "cabin-crew", y=YW, ev="varsayim", **A)
put("sekizgen-sehpa", -24.8, 1.6, 0, "cabin-crew", y=YW, **A); around("tub-koltuk", -24.8, 1.6, 1.0, 4, 45, sp="cabin-crew", y=YW, **A)
put("seccade-hali", -28.2, -15.6, 30, "mescit-asma", y=YW, ev="varsayim", **A)
def suite(idx, c, a0, a1, y, kind, r_in, rg=16.0):
    """kind: 'yatak' (fotoğraf: yatak, kavisli kanepe, yumurta koltuk) | 'oturma' (fotoğraf: desenli kanepe, taba berjer, mor tablo)"""
    sid = f"suit-{idx}"; am = (a0 + a1) / 2; kw = dict(sp=sid, y=y, floor="asma")
    face_in = lambda r, a: toward(*pol(c, r, a), *c)
    d = lambda m, r: math.degrees(m / r)              # yay uzunluğundan açı
    rm = 13.0; hi, lo = max(a0, a1), min(a0, a1)
    put("hali-suit", *pol(c, rm, am), face_in(rm, am), **kw)
    # yan duvarlar: hi tarafı yatak/kanepe, lo tarafı konsol
    tan_lo = lambda r, a: toward(*pol(c, r, a), *pol(c, r, a - 5))   # lo yönüne bakış
    tan_hi = lambda r, a: toward(*pol(c, r, a), *pol(c, r, a + 5))
    if kind == "yatak":
        a = hi - d(1.25, 12.6); put("yatak-cift", *pol(c, 12.6, a), tan_lo(12.6, a), **kw)
        for rr in (11.25, 13.95): put("komodin-lamba", *pol(c, rr, hi - d(0.4, rr)), tan_lo(rr, hi), **kw)
        a = am + d(0.15, 13.2); put("kanepe-kavisli", *pol(c, 12.2, am - d(0.1, 12)), face_in(12, am) + 180, **kw)
        put("beyaz-sehpa", *pol(c, 13.4, am - d(0.2, 13)), face_in(13, am), **kw)
    else:
        a = hi - d(0.6, 13); put("kanepe-desenli", *pol(c, 13.0, a), tan_lo(13, a), **kw)
        put("mor-tablo", *pol(c, 13.0, hi - d(0.12, 13)), tan_lo(13, hi), sp=sid, y=y + 1.75, floor="asma")
        put("ayakli-lamba", *pol(c, 14.6, hi - d(0.45, 14.6)), 0, **kw)
        put("koyu-sehpa", *pol(c, 13.0, a - d(1.15, 13)), tan_lo(13, a) , **kw)
        put("taba-berjer", *pol(c, 14.7, am + d(0.3, 14.7)), face_in(14.7, am), **kw); put("taba-berjer", *pol(c, 11.7, am + d(0.2, 11.7)), face_in(11.7, am) + 180, **kw)
    for s in (-0.75, 0.75): aa = am - d(0.7, 15) + d(s, 15); put("yumurta-koltuk", *pol(c, 15.05, aa), face_in(15, aa) + s * 25, **kw)
    put("fume-sehpa", *pol(c, 15.1, am - d(0.7, 15)), 0, **kw)
    a = lo + d(0.36, 13); put("konsol-tv", *pol(c, 12.9, a), tan_hi(12.9, a), **kw)
    for a in (lo + d(0.55, 15.6), hi - d(0.55, 15.6)): 
        qx, qz = pol(c, 15.75, a); hh = float(K.ceiling(qx, qz)) - y
        if hh > 3.3: put("perde" if hh > 5.1 else "perde-kisa", qx, qz, face_in(15.75, a), **kw)
    for rr in (12.0, 14.0):
        x, z = pol(c, rr, am); h = float(K.ceiling(x, z)); put("kure-avize", x, z, 0, sid, "asma", min(h - 0.15, y + 5.4))
for i, k in enumerate(("oturma", "yatak", "oturma")): suite(i + 1, W0, SW[i], SW[i + 1], YW, k, 7.15)
suite(4, W0, 66, 38, YW, "oturma", 7.15)
for i, k in enumerate(("yatak", "yatak", "yatak", "oturma")): suite(i + 5, E0, SE[i], SE[i + 1], YE, k, 7.95)
mx, mz = 19.9, 6.2
put("toplanti-masasi", mx, mz, -37, "toplanti", y=YE, **A)
mr = math.radians(-37 )
for t in (-1.5, -0.5, 0.5, 1.5):
    for s in (-1, 1):
        lx, lz = t, s * 1.0
        px, pz = mx + lx * math.cos(mr) + lz * math.sin(mr), mz - lx * math.sin(mr) + lz * math.cos(mr)
        put("toplanti-koltugu", px, pz, -37 + (180 if s > 0 else 0), "toplanti", y=YE, **A)
put("kure-avize", mx, mz, 0, "toplanti", y=YE + 4.4, **A)
# teras
for x, z in ((-43.5, -17.3), (-40.4, -19.6), (-36.2, -21.0), (-31.6, -21.2), (-21.0, -14.9), (-17.6, -13.6), (-12.6, -16.9), (-7.4, -18.9), (24.4, -17.2), (29.8, -17.8), (35.0, -16.2)):
    if not OUTB.contains(Point(x, z)): put("teras-masa", x, z, 0, None); around("teras-koltuk", x, z, 0.8, 2, random.uniform(0, 90))
# ============================================================================ boş odalar ve üst üste binen eşyalar
YR = Yer(SP, WL, OP, CT, IT, put)
AYRILAN = YR.ayir(sabit=("organik-masa-a", "organik-masa-b", "cam-butik", "xray-hatti", "pasaport-kabini", "bar-bankosu", "yatak-cift", "kanepe-desenli", "konsol-tv", "komodin-lamba", "servis-bankosu", "sedir"))
for ln in AYRILAN: print("  ayrıldı:", ln)
for k, (c, y, bath, r0, r1) in enumerate([(W0, YW, b, 7.25, 10.3) for b in BATH_W] + [(E0, YE, b, 8.05, 10.9) for b in BATH_E]):
    YR.doldur(f"suit-{k+1}", ["dusakabin", "klozet", "lavabo"], pol(c, (r0 + r1) / 2, sum(bath) / 2), Polygon(sect(c, r0, r1, *bath)), y)
SA = [(SW[0], SW[1]), (SW[1], SW[2]), (SW[2], SW[3]), (66, 38)] + [(SE[i], SE[i + 1]) for i in range(4)]
for k, (a0, a1) in enumerate(SA):                                          # süit girişinde gardırop, banyonun dışında
    c, y, r0, b = (W0, YW, 7.3, BATH_W[k]) if k < 4 else (E0, YE, 8.1, BATH_E[k - 4]); r1 = 10.95 if k < 4 else 11.3
    dis = Polygon(sect(c, r0, r1, a0, a1)).difference(Polygon(sect(c, r0 - 0.2, 10.42 if k < 4 else 11.02, *b)))
    q = max(getattr(dis, "geoms", [dis]), key=lambda g: g.area); YR.doldur(f"suit-{k+1}", ["gardirop"], q.representative_point().coords[0], q, y)
for i in range(1, 9):                                                       # kanepesi sığmayan süite tek berjer
    if not any(q["spaceId"] == f"suit-{i}" and q["catalogId"].startswith("kanepe") for q in IT):
        YR.doldur(f"suit-{i}", [], pol(*((W0, 11.5, sum(SA[i-1]) / 2) if i < 5 else (E0, 11.5, sum(SA[i-1]) / 2))), y=YW if i < 5 else YE, ada=[("taba-berjer", 180)])
YR.doldur("wc-dogu", ["wc-kabini"] * 5 + ["lavabo-cift"] * 2 + ["lavabo"], pol(E0, 9, 92))
YR.doldur("dus-wc-bati", ["wc-kabini"] * 4 + ["lavabo-cift"], pol(W0, 9, 102), Polygon(sect(W0, 6.2, 13.7, 114, 90.5)))
YR.doldur("dus-wc-bati", ["wc-kabini"] * 3 + ["lavabo-cift"], pol(W0, 9, 81), Polygon(sect(W0, 6.2, 13.7, 89.5, 72.5)))
YR.doldur("dus-wc-bati", ["dusakabin"] * 5 + ["lavabo-cift", "havlu-rafi", "ekip-dolabi"], pol(W0, 9, 56), Polygon(sect(W0, 6.2, 13.7, 71.5, 41.5)))
YR.doldur("mutfak-asma", ["mutfak-ocagi", "mutfak-ocagi", "mutfak-tezgahi", "mutfak-tezgahi", "mutfak-dolabi", "mutfak-dolabi"], (-33.9, -11.5), y=YW, ada=[("mutfak-adasi", 90), ("mutfak-adasi", 90)])
YR.doldur("ofis", ["calisma-masasi"] * 3 + ["dosya-dolabi"] * 2, (19.8, 4.2))
YR.doldur("polis-ofisi", ["calisma-masasi", "dosya-dolabi", "bavul-rafi", "bavul-rafi"], (10.3, 10.4), polis.buffer(-0.1), floor="giris")
YR.doldur("crew-lounge", ["mutfak-tezgahi", "ekip-dolabi", "ekip-dolabi"], pol(E0, 9.5, 62))
YR.doldur("bagaj-tarama", ["bavul-rafi", "bavul-rafi"], pol(E0, 8, 40))
YR.doldur("cabin-crew", ["mutfak-tezgahi", "ekip-dolabi", "ekip-dolabi", "ekip-dolabi"], (-23.6, 3.4), y=YW)
YR.doldur("spa", ["lavabo", "havlu-rafi"], (-24.6, -9.0), y=YW, ada=[("masaj-yatagi", 45)])
YR.doldur("mescit-asma", ["abdest-unitesi", "ampullu-ayna"], (-28.0, -15.6), y=YW)
YR.doldur("merdiven-asma", ["havlu-rafi", "havlu-rafi", "dosya-dolabi"], pol(W0, 11, 76), y=YW)
for q in YR.eksik: print("  yerleşmedi:", *q)
print("kalan çakışma:", [(a["id"], b if isinstance(b, str) else b["id"], round(m, 3)) for a, b, m in YR.cakisan()])
# araçlar (konum varsayım)
for x, z, r in ((-14.0, 27.0, 90), (10.6, 27.0, 90)): put("sedan-uzun", x, z, r, None, ev="varsayim")

# ============================================================================ simülasyon: yürüyüş ağı
NODES, EDGES = {}, []
def node(nm, x, z, y=0.0): NODES[nm] = [round(x, 2), y, round(z, 2)]
def chain(*ns):
    for a, b in zip(ns, ns[1:]): EDGES.append([a, b])
node("D_out", -2.4, 25.6); node("D_door", -2.4, 21.6); node("D_in", -2.4, 17.6); node("H1", -2.4, 12.5); node("H2", -2.0, 8.4)
node("curb_drop", -5.4, 28.4); node("curb_pick", 0.6, 28.4); chain("curb_drop", "D_out", "D_door", "D_in", "H1", "H2"); chain("curb_pick", "D_out")
node("R", 2.6, 4.25); node("H3", 2.6, 7.3); chain("H2", "H3", "R"); node("G0", -0.3, 1.9); node("G", 3.25, 1.25); chain("H2", "GP"); 
node("GP", -2.7, 3.2); chain("GP", "G0", "G")
node("B", 1.4, 9.4); chain("B", "H3"); chain("B", "H1")
# pasaport, güvenlik, bekleme
def yerel(iid, x, z):
    """Eşyanın kendi eksenindeki noktanın dünya konumu."""
    i = next(i for i in IT if i["id"] == iid); t = math.radians(i["rotation"]); return i["position"][0] + x * math.cos(t) + z * math.sin(t), i["position"][2] - x * math.sin(t) + z * math.cos(t)
def yon(iid, dx, dz):
    """Eşyanın eksenindeki yönün dünya açısı (atan2(dx, dz))."""
    a, b = yerel(iid, 0, 0), yerel(iid, dx, dz); return R3(math.atan2(b[0] - a[0], b[1] - a[1]))
node("PD", -6.05, 6.35); node("PD2", -7.05, 5.0); node("X1", -6.9, 2.0); node("X3", -10.7, -3.9); node("K1", -10.6, -6.4)
# personel geçidi: dedektörün doğusu; güvenlikten geçen misafir bu yolu kullanmaz, hatlara HG düğümünden girer, HC düğümünden çıkar
XH = ("xray-hatti-001", "xray-hatti-002")
node("XP1", *yerel(XH[0], -3.0, -1.2)); node("XP2", *yerel(XH[0], -3.0, 1.6)); node("HW", -8.3, 4.1)
for h in (0, 1): node(f"HG{h}", *yerel(XH[h], 0, -4.4)); node(f"HC{h}", *yerel(XH[h], -.9, 4.5)); chain(f"HC{h}", "K1")
chain("H2", "PD", "PD2", "X1", "XP1", "XP2", "X3", "K1"); chain("PD2", "HG0"); chain("PD2", "HW", "HG1")
# pasaport kabinlerinin misafir tarafı
PK = [f"pasaport-kabini-00{i}" for i in range(1, 6)]
for i, k in enumerate(PK): node(f"KB{i}", *yerel(k, 0, 1.4))
chain("KB0", "PD"); chain("KB1", "PD")
node("K2", -10.0, -12.0); node("K3", -6.0, -15.0); node("K4", -0.4, -13.2); node("K5", 2.3, -9.8); node("K6", 1.9, -5.4); node("K7", -5.0, -4.9)
chain("K1", "K2", "K3", "K4", "K5", "K6", "K7", "K1")
node("GI", 0.75, -14.6); node("GD", 1.3, -16.9); node("GO", 1.8, -21.5); chain("K4", "GI", "GD", "GO")
for i, a in enumerate((226, 235, 244)): node(f"S{i}", *pol(C0, 16.1, a)); chain(f"S{i}", "K2" if i < 2 else "K3")
node("BT", -5.6, -5.6); chain("BT", "K7")
# lounge koridoru
node("L_a", 4.6, -5.6); node("L_b", 8.6, -4.3); node("L_c", 13.0, -3.6); node("L_d", 17.0, -2.9); node("L_e", 21.4, -2.6); node("L_f", 25.3, -1.9)
chain("K6", "L_a", "L_b", "L_c", "L_d", "L_e", "L_f")
node("L_g", 29.0, -3.4); node("L_h", 33.2, -2.9); node("L_i", 28.0, -7.2); node("L_j", 34.6, 1.0); chain("L_f", "L_g", "L_h", "L_j"); chain("L_g", "L_i")
node("L0", 25.2, -0.6); node("L1", 29.0, -2.6); node("L2", 33.3, 0.6); chain("L0", "L_f"); chain("L1", "L_g"); chain("L2", "L_h"); chain("L2", "L_j")
# bar ve a la carte
node("W_a", -16.6, -5.6); node("W_b", -19.4, -5.4); node("W_c", -20.6, -6.9); node("W_d", -25.4, -3.4); node("W_e", -28.6, -3.4); chain("K1", "W_a", "W_b", "W_c", "W_d", "W_e"); chain("W_b", "W_d")
node("T0", -23.6, -6.3); node("T1", -21.3, -9.6); node("T2", -23.9, -3.0); chain("T0", "W_c"); chain("T1", "W_c"); chain("T2", "W_d")
node("W_f", -31.6, -6.0); node("W_g", -38.6, -3.3); chain("W_e", "W_f")
# gelen yolcu
node("WGO", -52.6, -9.3); node("WGI", -48.6, -8.0); node("PA", -46.6, -3.2); node("PA2", -45.4, 1.2); node("PA3", -45.4, 7.6); node("PA4", -41.5, 12.2)
node("PA5", *pol(W0, 15.1, 105)); node("PA6", *pol(W0, 15.1, 80)); node("PA7", *pol(W0, 15.1, 58)); node("PA8", *pol(W0, 14.9, 38)); node("PA9", -18.2, 4.6); node("PA10", -14.2, 8.95); node("PA11", -12.4, 10.6); node("PA12", -7.0, 11.0)
chain("WGO", "WGI", "PA", "PA2", "PA3", "PA4", "PA5", "PA6", "PA7", "PA8", "PA9", "PA10", "PA11", "PA12", "H1")
node("GL0", -24.6, 4.95); node("GL1", -23.6, 3.6); node("GL2", -21.6, 7.2); chain("GL1", "PA8"); chain("GL2", "PA8"); chain("GL1", "GL0")
chain("KB2", "PA"); chain("KB3", "PA2"); chain("KB4", "PA2")
# bagaj: güney koridordan tarama alanına
node("X_a", 6.0, 9.4); node("X_b", 11.8, 6.0); node("X_c", 14.4, 7.8); node("X_d", 16.2, 10.4); node("X_e", *pol(E0, 15.2, 128)); node("X_f", *pol(E0, 15.2, 104)); node("X_g", *pol(E0, 15.2, 80)); node("X_h", *pol(E0, 15.2, 56)); 
# bagaj x-ray: XW bekleme, X bavulun banda konduğu, XT alındığı yer
XB = "xray-hatti-003"; node("XW", 40.0, 11.6); node("X", *yerel(XB, -1.2, 2.5)); node("XT", *yerel(XB, -1.2, -2.5))
chain("B", "X_a", "X_b", "X_c", "X_d", "X_e", "X_f", "X_g", "X_h", "XW", "X", "XT")
node("X_o", *pol(E0, 17.6, 28)); chain("XW", "X_o")
# yol tarafı: araçlar ana yoldan gelir; kaldırımda duran araçların yanından ikinci şeritle (z = 31,3) geçilir
ap = [[190.0, 0, 231.0], [2.0, 0, 231.0], [2.0, 0, 52.0], [33.0, 0, 45.0], [37.0, 0, 37.0], [32.0, 0, 31.3]]
ex_ = [[-32.0, 0, 31.3], [-37.0, 0, 37.0], [-33.0, 0, 45.0], [-2.0, 0, 52.0], [-2.0, 0, 231.0], [-190.0, 0, 231.0]]
ROUTES = {"giris_yaklasma": ap + [[3.6, 0, 31.3], [0.2, 0, 28.4], NODES["curb_drop"]], "giris_alma": ap + [[9.6, 0, 31.3], [6.2, 0, 28.4], NODES["curb_pick"]],
          "otoparka": [NODES["curb_drop"], [-7.6, 0, 28.4], [-11.0, 0, 31.3]] + ex_, "cikis": [NODES["curb_pick"], [-0.6, 0, 28.4], [-3.6, 0, 31.3]] + ex_}
# hava tarafı: tamamı makul bir varsayım, gerçek bir meydanın düzeni değildir (data/varsayimlar.md)
APRON = {"evidence": "varsayim",
         "pist": {"z": -310.0, "x0": -700.0, "x1": 700.0, "genislik": 45.0}, "degme": -420.0,   # iniş ve kalkış doğuya
         "cikisX": 340.0, "taksiZ": -235.0, "girisX": 146.0, "seritZ": -140.0, "ayrilisX": -266.0, "hizaX": -640.0,
         "pistBekleme": -272.0, "seritBekleme": -186.0, "parkZ": -95.0, "park": [66.0, 16.0, -34.0, -84.0, -134.0, -184.0], "tercih": [1, 2, 0, 3, 4, 5],
         "yolBati": -62.0, "yolDogu": -52.0, "aracZ": -80.0,
         "aracYeri": [[28.0, -36.0], [33.0, -36.0], [38.0, -36.0], [43.0, -36.0], [48.0, -36.0]],
         "gidisPeron": [[-2.0, -27.0], [6.0, -27.0]], "gelisPeron": [[-60.0, -23.0], [-60.0, -30.0]]}
# kontrol noktaları: hatların durakları, kabinler ve görevlilerin yeri (hepsi eşyanın yerinden hesaplanır)
P2 = lambda q: [R3(q[0]), R3(q[1])]
def hat(h, dx):
    k = XH[h]; y = lambda x, z: P2(yerel(k, x, z))
    return {"esya": k, "giris": f"HG{h}", "cikis": f"HC{h}", "sira": [y(-.95, -4.5), y(0, -4.4), y(.95, -4.4)], "koseOn": y(-.98, -4.0), "koy": y(-.98, -2.7), "kapiOn": y(dx, -1.3), "kapiSon": y(dx, .95), "arama": y(dx, 1.5), "al": y(-.98, 2.7), "koseSon": y(-.98, 4.0),
            "dagil": [y(-1.9, 4.6), y(0, 4.7), y(-.95, 4.9)], "bantYon": yon(k, 1, 0), "gecisYon": yon(k, 0, 1), "aramaYon": yon(k, -.85, .25)}
def memur(tur, gorev, yer, k, x, z, dx, dz): return {"tur": tur, "gorev": gorev, "yer": yer, "konum": P2(yerel(k, x, z)), "yon": yon(k, dx, dz)}
KONTROL = {"evidence": "varsayim", "hatlar": [hat(0, -1.59), hat(1, -1.76)],
           "kabinler": [{"esya": k, "dugum": f"KB{i}", "gelis": i > 1, "yon": yon(k, 0, -1)} for i, k in enumerate(PK)],
           "bagaj": {"esya": XB, "yon": yon(XB, 1, 0), "bekle": [[39.5, 12.1], [40.7, 12.3], [40.7, 11.2], [39.4, 11.0]]},
           "gorevliler": [memur("guvenlik", "ekran", h, k, 1.0, 1.0, -.8, -.4) for h, k in enumerate(XH)] + [memur("guvenlik", "arama", h, k, dx - .85, 1.75, .85, -.25) for h, (k, dx) in enumerate(zip(XH, (-1.59, -1.76)))]
                         + [memur("guvenlik", "bagaj", 0, XB, 1.0, 1.0, -.8, -.4), memur("guvenlik", "nokta", 0, "xray-hatti-004", 1.0, 1.0, 1, .3), memur("guvenlik", "nokta", 1, "xray-hatti-005", -1.0, 1.0, -1, .3)]
                         + [memur("pasaport", "kabin", i, k, 0, -.23, 0, 1) for i, k in enumerate(PK)]}
SIM = {"evidence": "varsayim", "source": "sunum s.13 ve s.14 yolcu akışları; süreler varsayım",
       "nodes": NODES, "edges": EDGES, "routes": ROUTES, "apron": APRON, "kontrol": KONTROL,
       "departureSteps": ["Terminale gelir, aracını valeye bırakır", "Bekleme salonuna alınır", "Yolcu hizmet memuru atanır", "İçecek ikramı", "iPad ile menüden seçer", "Yemeğini yer", "Mağazaları gezer", "Uçuşa davet edilir", "Pasaport kontrolü", "Lüks araçla uçağa transfer"],
       "arrivalSteps": ["Uçak kapısında karşılanır", "Lüks araçla terminale", "Pasaport işlemleri", "Lounge'a alınır", "İkramlar", "Aracına eşlik edilir"],
       "bellSteps": ["Girişte bekler", "Bagajı araçtan alır", "Bagaj X-ray", "Bagaj bekleme odası", "Bagajı araca yükler", "Yerine döner"],
       "geSteps": ["Resepsiyonda", "Misafire atanır", "Misafire eşlik eder", "Yerine döner"],
       "guvenlikSteps": ["Görev yerinde", "Yolcuyu ve eşyasını kontrol eder", "Üst araması yapar"], "pasaportSteps": ["Kabinde", "Pasaportu kontrol eder"], "spaSteps": ["Misafir bekliyor", "Misafirini karşılıyor", "Masaj yapıyor"]}

NAMES = {"bati": "Batı lobu", "orta": "Orta hacim", "dogu": "Doğu lobu"}
def facades():
    pts = list(K.OUTLINE.exterior.coords); L = LineString(pts); n = int(L.length / 2.3)
    return [[R3(p.x), R3(p.y)] for p in (L.interpolate(i / n, normalized=True) for i in range(n + 1))]
WL.append({"id": "cephe", "kind": "cam_cephe", "floorId": "giris", "path": facades(), "height": 7.0, "thickness": 0.12, "material": "cam_cephe", "evidence": "gorsel_yorum", "note": "Yükseklik çatı kabuğunun altına kadar"})
_ceph = LineString(facades()); cephe = lambda x, z: _ceph.interpolate(_ceph.project(Point(x, z))).coords[0]
for nm, q, w in (("cikis-apron", (1.6, -19.2), 2.4), ("cikis-gelis", (-50.4, -8.6), 1.8), ("cikis-teras-bati", (-21.3, -13.2), 1.8), ("cikis-teras-dogu", (33.0, -15.6), 1.8)): door(nm, "cephe", cephe(*q), w, 2.6, "cam_kapi", "varsayim")
data = {
    "schemaVersion": "0.3.0",
    "meta": {"name": "Genel Havacılık (C-VIP) Terminali", "units": "m", "axes": "x doğu, z güney (yol tarafı), y yukarı; orijin orta hacmin merkezi", "updated": "2026-12-24", "phase": 5,
             "sources": [{"id": "sunum", "title": "Terminal sunumu", "note": "s.15–16 kat planları; ölçek r:1670 ve r:1900 etiketlerinden"}, {"id": "video", "title": "Tanıtım videosu kareleri", "note": "00:47–01:35"}, {"id": "foto", "title": "Gerçek fotoğraflar", "note": "22.12.2026"}]},
    "envelope": {"lobes": [{"id": k, "name": NAMES[k], "center": list(q["c"]), "radius": q["r"], "evidence": "dogrulanmis" if k != "dogu" else "gorsel_yorum", "source": "sunum s.15–16"} for k, q in K.LOBES.items()],
                 "funnels": [{"id": k, "x": f[0], "z": f[1], "r": f[2]} for k, f in K.FUNNELS.items()],
                 "facadeHeight": {"value": 7.0, "evidence": "varsayim"}},
    "floors": [{"id": "giris", "name": "Giriş katı", "elevation": 0.0, "height": 5.5, "evidence": "gorsel_yorum", "note": "±0,00"},
               {"id": "asma", "name": "Asma kat", "elevation": YW, "height": 3.2, "evidence": "gorsel_yorum", "note": "Batı +5,50, doğu +3,50 (plandaki kot etiketleri)"}],
    "spaces": SP, "walls": WL, "openings": OP, "slabs": SLABS, "catalog": CT, "items": IT,
    "zones": [{"id": "landside", "name": "Landside", "kind": "landside", "spaceIds": ["resepsiyon"]},
              {"id": "kontrol", "name": "Kontrol noktaları", "kind": "kontrol", "spaceIds": ["pasaport-gidis", "guvenlik", "gumruk", "pasaport-gelis", "bagaj-tarama"]},
              {"id": "airside", "name": "Airside", "kind": "airside", "spaceIds": ["bekleme", "dutyfree", "koridor-dogu", "lounge", "alacarte-bar", "puro-sarap", "kapi-gidis"]},
              {"id": "personel", "name": "Personel", "kind": "personel", "spaceIds": ["crew-lounge", "cabin-crew", "ofis"]}],
    "staff": [], "navigation": {"nodes": [], "edges": []}, "scenarios": [], "sim": SIM}

# ---- yolları duvar ve mobilyanın çevresinden geçir (A*), düğüm adları değişmez
def reroute():
    import heapq
    from shapely import affinity
    from shapely.geometry import box as sbox
    from shapely.prepared import prep
    cc = {c["id"]: c for c in CT}; ob = []
    for w in WL:
        if (w.get("baseY") or 0) > 1 or w["kind"] == "cam_cephe": continue
        g = LineString(w["path"]).buffer(max(w["thickness"] / 2, .05))
        for o in OP:
            if o["wallId"] == w["id"]: g = g.difference(Point(o["at"]).buffer(o["width"] / 2 - .1))
        ob.append(g)
    ob += [Point(x, z).buffer(r + .1) for x, z, r, own in K.FUNNELS.values()]
    for i in IT:
        c = cc[i["catalogId"]]
        if i["position"][1] > .5 or c["category"] == "zemin" or i["catalogId"] in ("metal-dedektor", "sedan-uzun", "cam-asansor", "dairesel-merdiven"): continue
        d = c["dims"]; ob.append(affinity.translate(affinity.rotate(sbox(-d["w"] / 2, -d["d"] / 2, d["w"] / 2, d["d"] / 2), -i["rotation"], origin=(0, 0)), i["position"][0], i["position"][2]))
    from shapely.strtree import STRtree
    tree = STRtree(ob); near = lambda x, z: min((ob[j].distance(Point(x, z)) for j in tree.query(Point(x, z).buffer(1.2))), default=1.2)
    memo = {}
    def cost(i, j):
        if (i, j) not in memo: q = near(i * .2, j * .2); memo[i, j] = None if q < .28 else 1 + 2.2 * max(0, .75 - q)
        return memo[i, j]
    def clear(a, b): 
        L = LineString([a, b]); return all(ob[j].distance(L) > .26 for j in tree.query(L.buffer(.3)))
    new, cnt = [], 0
    for a, b in EDGES:
        A, B = (NODES[a][0], NODES[a][2]), (NODES[b][0], NODES[b][2]); L = LineString([A, B]); hit = max((ob[j].intersection(L).length for j in tree.query(L)), default=0)
        if hit < .1: new.append([a, b]); continue
        s0, g0 = (round(A[0] / .2), round(A[1] / .2)), (round(B[0] / .2), round(B[1] / .2)); H = [(0, 0, s0, None)]; came = {}; best = {s0: 0}
        while H:
            f, g, n, pr = heapq.heappop(H)
            if n in came: continue
            came[n] = pr
            if n == g0 or len(came) > 90000: break
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    m = (n[0] + dx, n[1] + dy)
                    if m == n or m in came: continue
                    close = min(abs(m[0] - s0[0]) + abs(m[1] - s0[1]), abs(m[0] - g0[0]) + abs(m[1] - g0[1])) < 5; c = cost(*m)
                    if c is None: 
                        if not close: continue
                        c = 6
                    q = g + math.hypot(dx, dy) * c
                    if q < best.get(m, 1e9): best[m] = q; heapq.heappush(H, (q + math.hypot(m[0] - g0[0], m[1] - g0[1]), q, m, n))
        if g0 not in came: print("  yol yok:", a, b); new.append([a, b]); continue
        P = [g0]
        while came[P[-1]] is not None: P.append(came[P[-1]])
        P = [(x * .2, z * .2) for x, z in P[::-1]]; P[0], P[-1] = A, B; out = [P[0]]; i = 0
        while i < len(P) - 1:
            j = len(P) - 1
            while j > i + 1 and not clear(P[i], P[j]): j -= 1
            out.append(P[j]); i = j
        prev = a
        for k, (x, z) in enumerate(out[1:-1]): nm = f"r{cnt}_{k}"; node(nm, x, z); new.append([prev, nm]); prev = nm
        new.append([prev, b]); cnt += 1
    EDGES[:] = new; print("yeniden çizilen yol", cnt, "düğüm", len(NODES))
reroute()
# spa: a la carte'dan dairesel merdivenle (basamaklar web/src/yuru/engel.ts SPIRAL ile aynı) masaj yatağına çıkan yol
SPA_YATAK = "masaj-yatagi-001"
def merd(nm, r, a, y=0.0): node(nm, W0[0] + r * math.sin(math.radians(a)), W0[1] + r * math.cos(math.radians(a)), round(y, 3))
merd("MA0", 4.6, 168); merd("MA1", 4.6, 190); merd("MA2", 2.9, 204); _ad = ["W_f", "MA0", "MA1", "MA2"]
for i in range(21): merd(f"MB{i}", 2.87, 210 + 15 * i, 5.5 * i / 20); _ad.append(f"MB{i}")
for nm, r, a in (("MU0", 3.4, 520), ("MU1", 4.8, 518), ("MU2", 4.8, 500), ("MK", 4.9, 487), ("MI", 7.2, 486.3)): merd(nm, r, a, YW); _ad.append(nm)
node("SM", *yerel(SPA_YATAK, 0, 1.42), YW); chain(*_ad, "SM")
Y3 = lambda q: [R3(q[0]), YW, R3(q[1])]
SIM["spa"] = {"evidence": "varsayim", "yatak": SPA_YATAK, "dugum": "SM", "yatis": yon(SPA_YATAK, 0, -1),
              "ev": Y3((-26.1, -9.15)), "evYon": R3(math.atan2(-29.74 + 26.1, -6.35 + 9.15)), "is": Y3(yerel(SPA_YATAK, -.7, -.44)), "isYon": yon(SPA_YATAK, 1, 0)}
data["meta"]["counts"] = {"items": len(IT), "catalog": len(CT), "walls": len(WL)}
with open(OUT, "w", encoding="utf-8") as f: json.dump(data, f, ensure_ascii=False, indent=1)
print("eşya", len(IT), "katalog", len(CT), "duvar", len(WL), "alan", len(SP))
