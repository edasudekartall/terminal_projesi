"""Kabuk geometrisi: lob daireleri, huniler, çatı yüksekliği ve cam hattı.

Ölçek kat planlarındaki r:1670 ve r:1900 etiketlerinden bulundu; lob merkezleri ve huni ayakları
iki kat planının çizgilerine daire uydurularak okundu (görsel yorum, ±0,2 m).
web/src/shell/roof.ts aynı formülleri kullanır.
"""
import numpy as np
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

LOBES = {  # merkez, cam yarıçapı, saçak merkezi, saçak yarıçapı, tepe, saçak ort., dalga, faz
    "bati": dict(c=(-33.8, -2.0), r=16.7, ec=(-34.6, -1.9), er=19.35, crown=12.6, mid=12.0, amp=2.6, phase=2.62),
    "orta": dict(c=(0.0, 0.0), r=19.0, ec=(-0.2, 0.4), er=23.3, crown=15.6, mid=15.4, amp=1.6, phase=1.95),
    "dogu": dict(c=(29.26, 0.47), r=16.45, ec=(30.0, 0.75), er=18.5, crown=12.4, mid=11.8, amp=2.8, phase=0.42),
}
FUNNELS = {  # x, z, ayak yarıçapı, sahibi olan çatılar
    "bati-uc": (-49.8, -3.6, 1.45, ("bati",)),
    "kuzeybati": (-26.2, -19.4, 1.35, ("bati",)),
    "bati-orta": (-19.6, -1.2, 1.35, ("orta",)),
    "guneybati": (-27.6, 16.3, 1.35, ("bati",)),
    "merkez": (0.0, -0.9, 1.3, ("orta",)),
    "guneydogu": (6.6, 13.9, 1.45, ("orta",)),
    "kuzey": (13.2, -16.3, 1.35, ("orta",)),
    "kuzeydogu": (18.6, -13.4, 1.35, ("dogu",)),
    "dogu-ic": (38.0, -5.1, 1.45, ("dogu",)),
    "guney": (23.6, 17.45, 1.35, ("dogu",)),
}
P, L = 0.70, 9.0
THICK = 0.42

def funnels_of(lid):
    return [(x, z, r) for x, z, r, own in FUNNELS.values() if lid in own]

def rim(lid, th):
    q = LOBES[lid]; c = np.maximum(0, np.cos(2 * (th - q["phase"])))
    return q["er"] * (1 + 0.07 * c * c)

def height(lid, x, z):
    """Çatı üst yüzeyi (m)."""
    q = LOBES[lid]; x = np.asarray(x, float); z = np.asarray(z, float)
    dx, dz = x - q["ec"][0], z - q["ec"][1]
    s = np.hypot(dx, dz) / q["er"]; th = np.arctan2(dz, dx)
    edge = q["mid"] + q["amp"] * np.cos(2 * (th - q["phase"]))
    h = q["crown"] + (edge - q["crown"]) * np.minimum(s, 1.12) ** 2.4
    for fx, fz, r0 in funnels_of(lid):
        d = np.maximum(np.hypot(x - fx, z - fz), r0)
        h = h * (1 - (r0 / d) ** P * np.exp(-(((d - r0) / L) ** 2)))
    return h

def surface(lid, x, z):
    """Yan çatı, orta çatının huniye indiği yerde ona yumuşakça karışır; arada açıklık kalmaz."""
    h = height(lid, x, z)
    if lid == "orta": return h
    o = height("orta", x, z); k = .5; e = np.maximum(k - np.abs(h - o), 0) / k
    return np.where(orta_disi(x, z) > -.3, np.minimum(h, o) - e * e * k * .25, h)

def orta_disi(x, z):
    """Orta çatının saçak çizgisine uzaklık (dışarıda artı)."""
    q = LOBES["orta"]; dx, dz = np.asarray(x) - q["ec"][0], np.asarray(z) - q["ec"][1]
    return np.hypot(dx, dz) - rim("orta", np.arctan2(dz, dx))

def in_disc(lid, x, z, pad=0.0):
    q = LOBES[lid]; return np.hypot(np.asarray(x) - q["c"][0], np.asarray(z) - q["c"][1]) < q["r"] + pad

def ceiling(x, z):
    """İçeriden görülen tavan: noktanın ait olduğu lobun alt yüzü."""
    x = np.asarray(x, float); z = np.asarray(z, float)
    hc = height("orta", x, z); hw = height("bati", x, z); he = height("dogu", x, z)
    side = np.where(x < 0, hw, he)
    inC = in_disc("orta", x, z)
    return np.where(inC | (side > hc), hc, side) - THICK

def outline(step=3.0):
    """Zemin kat cam hattı: üç daire, aralarında yuvarlatılmış çentikler."""
    ds = [Point(*q["c"]).buffer(q["r"], quad_segs=90) for q in LOBES.values()]
    u = unary_union(ds)
    return max([u.buffer(2.1, quad_segs=24).buffer(-2.1, quad_segs=24)], key=lambda g: g.area)

OUTLINE = outline()
