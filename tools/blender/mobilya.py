"""Katalog mobilyaları (referans fotoğraflara göre). Ön yüz +z, ölçü metre, orijin taban ortası."""
import math, random
import numpy as np
from yapici import *
R = math.radians
def ring(r, n=32, y=0, sx=1, sz=1): return [(sx * r * math.cos(a), y, sz * r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]
def legs4(m, mat, w, d, h, r=.018, r2=.012, splay=.03):
    for sx in (-1, 1):
        for sz in (-1, 1): m.add(mat, tube([(sx * (w / 2 + splay), 0, sz * (d / 2 + splay)), (sx * w / 2, h, sz * d / 2)], [r2, r], 8))
def lamp(m, x, y, z, s=1, top="abajur", body="altin"):
    """Küçük masa lambası, konik gölge."""
    m.add(body, T(rcyl(.055 * s, 0, .015, .004, 18), x, y, z), T(tube([(0, 0, 0), (0, .2 * s, 0)], .007 * s, 8), x, y, z)); m.add(top, T(lathe([(.075 * s, 0), (.05 * s, .12 * s), (.0, .121 * s)], 20), x, y + .17 * s, z))
def flat(w, d, r=.0, t=.02): return poly(rrect(w, d, max(r, .01)), 0, t)
def uvsquare(g, w, d):
    V = g[0]; return V, g[1], np.stack([V[:, 0] / w + .5, .5 - V[:, 2] / d], 1)
def person_mug(m, x, y, z): m.add("beyaz_lake", T(lathe([(0, 0), (.06, .005), (.065, .012), (0, .012)], 16), x, y, z), T(lathe([(.02, .012), (.036, .055), (.034, .055), (.018, .018)], 12), x, y, z))
def books(m, x, y, z, ry=0): m.add("kahve_kumas", T(box(.28, .03, .2, .004), x, y, z, ry)); m.add("mavi_buz", T(box(.24, .025, .17, .004), x + .01, y + .03, z, ry + 8))

def foliage(m, mat, cx, cy, cz, n, L, W, rnd, up=(.2, 1.2), droop=.7, r=.04):
    for i in range(n):
        a = i * 137.5 + rnd.uniform(-15, 15); u = rnd.uniform(*up); l = L * rnd.uniform(.75, 1.1)
        g = leaf(l, W * rnd.uniform(.8, 1.1), droop, 4); V = np.asarray(g[0]) @ rot(u, "x").T @ rot(R(a), "y").T; m.add(mat, (V + [cx + r * math.sin(R(a)), cy + rnd.uniform(-.04, .06) * L, cz + r * math.cos(R(a))], g[1], g[2]))

def resepsiyon(m):
    m.add("kok_ceviz", T(poly(rrect(5.6, .62, .05), .1, .98, .012), z=.1)); m.add("pirinc_fircali", T(poly(rrect(5.5, .56, .04), 0, .1), z=.1))
    m.add("yesil_mermer", T(poly(rrect(5.8, .74, .06), .98, 1.06, .015), z=.12), T(box(5.8, .16, .06, .01), y=.98, z=.46)); m.add("ceviz", T(box(5.5, .04, .55, .005), y=.74, z=-.35)); m.add("koyu_metal", T(box(5.4, .7, .02), y=.04, z=-.1))
    for x in (-2.55, -.25, 2.3): lamp(m, x, 1.06, .0, 1.9, body="altin")
    for x in (-1.7, -.8, .75, 1.6): m.add("siyah_lake", T(box(.5, .32, .02, .006), x, 1.0, -.32, rx=-8), T(box(.05, .2, .03), x, .8, -.36)); 
    for x in (-2.72, 2.72): m.add("koyu_mermer", T(lathe([(0, 0), (.07, 0), (.12, .1), (.11, .18), (0, .16)], 20), x, 1.06, .12)); rnd = random.Random(int(x * 10)); [m.add("cicek_mor", T(sphere(.042, 6), x + rnd.uniform(-.14, .14), 1.26 + rnd.uniform(0, .1), .12 + rnd.uniform(-.14, .14))) for _ in range(26)]
def karsilama_masasi(m):
    P = [((1.3 + .1 * math.cos(2 * t)) * math.copysign(abs(math.cos(t)) ** .55, math.cos(t)), (.42 + .05 * math.cos(3 * t)) * math.copysign(abs(math.sin(t)) ** .7, math.sin(t))) for t in np.linspace(0, 2 * math.pi, 56, endpoint=False)]
    m.add("yesil_mermer", poly(P, .73, .78, .015)); m.add("koyu_metal", poly([(x * .96, z * .94) for x, z in P], .7, .73))
    for x in (-.85, .85): m.add("kok_ceviz", T(lathe([(0, .08), (.33, .08), (.31, .7), (0, .7)], 36), x)); m.add("pirinc_fircali", T(rcyl(.3, 0, .08, .01, 36), x))
    m.add("kok_ceviz", T(box(1.2, .42, .04), y=.28, z=.16)); m.add("siyah_lake", T(box(.5, .3, .02, .005), .1, .86, .0, 180), T(box(.05, .1, .05), .1, .78, 0)); lamp(m, .75, .78, .1, 1.7)
    m.add("seramik", T(lathe([(0, 0), (.08, 0), (.13, .1), (.12, .2), (.07, .25), (.08, .28), (.06, .27)], 24), -.85, .78, .05)); r = random.Random(2)
    for i in range(16): a, h = r.uniform(0, 6.3), r.uniform(.3, .55); q = (-.85 + .26 * math.cos(a), .78 + .25 + h, .05 + .26 * math.sin(a)); m.add("govde", tube([(-.85, 1.0, .05), q], [.005, .002], 4)); [m.add("cicek_sari", T(sphere(r.uniform(.012, .024), 5), -.85 + (q[0] + .85) * t + r.uniform(-.03, .03), 1.0 + (q[1] - 1.0) * t, .05 + (q[2] - .05) * t + r.uniform(-.03, .03))) for t in np.linspace(.35, 1, 8)]
def ofis_koltugu(m):
    m.add("deri_krem", T(cushion(.54, .11, .52), y=.44, z=.02), T(shell(lambda t: .3 - .02 * t, .5, lambda p: 1.08 if p < 50 else .7, lambda t: 95, .06, .05, 14, 5), z=.02)); m.add("celik", T(cyl(.025, .3, 10), y=.12))
    for i in range(5): a = R(72 * i); m.add("celik", tube([(0, .13, 0), (.27 * math.sin(a), .07, .27 * math.cos(a))], .016, 6)); m.add("siyah_lake", T(sphere(.03, 8), .27 * math.sin(a), .03, .27 * math.cos(a)))
def hali_yuvarlak(m): m.add("hali_yesil", rcyl(1.6, 0, .02, .008, 48))
def kanepe_yesil(m):
    m.add("ceviz", T(box(2.0, .1, .8, .02), y=.12)); legs4(m, "ceviz", 1.8, .62, .14, .022, .016)
    m.add("kadife_yesil", T(box(1.9, .1, .74, .03), y=.21), *[T(cushion(.94, .19, .66, .22), x, .28, .06) for x in (-.475, .475)], T(box(1.98, .52, .16, .06, 3), y=.24, z=-.33), T(box(.13, .36, .72, .05, 3), -.94, .24, -.02), T(box(.13, .36, .72, .05, 3), .94, .24, -.02), T(cushion(.45, .4, .16, .5), -.68, .44, -.2, rx=-14), T(cushion(.45, .4, .16, .5), .68, .44, -.2, rx=-14))
def berjer(m):
    m.add("ceviz", T(box(.74, .06, .7, .01), y=.2)); legs4(m, "ceviz", .64, .6, .22, .026, .014, .015)
    m.add("koyu_dokuma", T(box(.13, .38, .72, .03), -.33, .25), T(box(.13, .38, .72, .03), .33, .25), T(box(.78, .5, .14, .03), y=.25, z=-.31), T(cushion(.52, .18, .6, .2), y=.26, z=.04))
def lambali_sehpa(m):
    m.add("ceviz", T(rcyl(.37, .5, .545, .01, 36))); [m.add("ceviz", tube([(.3 * math.sin(R(a)), 0, .3 * math.cos(R(a))), (.26 * math.sin(R(a)), .5, .26 * math.cos(R(a)))], [.012, .02], 8)) for a in (45, 135, 225, 315)]
    m.add("altin", T(rcyl(.09, .545, .56, .004, 20)), T(sphere(.075, 16, .9), y=.65)); m.add("abajur", T(lathe([(.24, 0), (.235, .07), (.2, .15), (.12, .2), (0, .215)], 28), y=.74))
def yumurta(m, mat="deri_krem"):
    def top(p): return .62 + .46 / (1 + math.exp((p - 52) / 9))
    m.add(mat, T(shell(lambda t: .2 + .2 * math.sin(min(1, t * 1.7) * math.pi / 2) - .05 * max(0, t - .5), .32, top, lambda t: 128 - 18 * t, .13, .055, 26, 11, 1.02, .95)), T(cushion(.54, .15, .52), y=.33, z=.08), T(cushion(.34, .2, .1, .5), y=.8, z=-.33, rx=-12))
    m.add("celik", T(cyl(.025, .3, 10), y=.04)); [m.add("celik", tube([(0, .05, 0), (.32 * math.sin(R(a)), .015, .32 * math.cos(R(a)))], [.02, .012], 6)) for a in (45, 135, 225, 315)]
def fume_sehpa(m):
    m.add("fume_cam", rcyl(.25, .5, .515, .004, 32), lathe([(.17, .02), (.06, .28), (.17, .5)], 24)); m.add("pirinc", rcyl(.17, 0, .02, .005, 28), T(rcyl(.07, .27, .29, .004, 20)))
def kapson(m):
    def top(p): return .66 + .88 / (1 + math.exp((p - 78) / 6))
    m.add("deri_siyah", T(shell(lambda t: .36 + .03 * math.sin(t * math.pi), .3, top, lambda t: 118 - 10 * t, .05, .05, 26, 10)), T(cushion(.56, .18, .56, .25), y=.32, z=.03))
    V, F, U = shell(lambda t: .37 * math.cos(t * 1.25), 1.5, lambda p: 1.64, lambda t: 72, 0, .04, 18, 5); m.add("deri_siyah", (V, F, U)); m.add("kahve_kumas", T(cushion(.4, .3, .12, .5), y=.5, z=-.24, rx=-10)); m.add("koyu_metal", rcyl(.27, 0, .03, .01, 28), T(cyl(.04, .3, 12), y=.02))
def pasaport(m):
    # kabin: önü ve yanları kök ceviz, pirinç taban, üstü cam
    P = rrect(2.3, 1.9, .55, 9); n = len(P); P = P[n // 8:] + P[:n // 8]
    sk = [p for p in P]; m.add("ceviz", ribbon(sk[2:-2], .12, 1.08, .06)); m.add("pirinc_fircali", ribbon(sk[2:-2], 0, .12, .07)); m.add("yesil_mermer", ribbon(sk[2:-2], 1.08, 1.13, .26)); m.add("ince_cam", ribbon(sk[2:-2], 1.13, 2.4, .012)); m.add("pirinc", ribbon(sk[2:-2], 2.4, 2.46, .03))
    m.add("ceviz", T(box(1.5, .04, .55, .005), y=.74, z=.5)); m.add("siyah_lake", T(box(.5, .32, .02, .005), .3, .86, .42), T(box(.5, .32, .02, .005), -.35, .86, .42)); q = Model(); ofis_koltugu(q); [m.p.append((a, T(g, 0, 0, -.25), s)) for a, g, s in q.p]
def xray(m):
    m.add("gri_plastik", T(box(1.05, 1.35, 2.2, .06, 3), y=.1)); m.add("koyu_plastik", T(box(.8, .5, 2.24, .02), y=.72)); m.add("beyaz_kompozit", T(box(1.0, .5, 2.0, .04), y=.98, z=0))
    for s in (-1, 1):
        m.add("celik", T(box(.9, .1, 2.5, .01), y=.66, z=s * 2.4)); m.add("koyu_plastik", T(box(.72, .02, 2.5), y=.76, z=s * 2.4)); [m.add("celik", T(box(.05, .66, .05), x, 0, s * z)) for x in (-.38, .38) for z in (1.5, 3.5)]; m.add("beyaz_kompozit", T(box(.95, .3, 2.2, .02), y=.3, z=s * 2.4)); [m.add("gri_plastik", T(box(.55, .12, .4, .02), 0, .78, s * z)) for z in (2.0, 2.8)]
    m.add("ekran_siyah", T(box(.55, .34, .04, .01), .2, 1.45, .6))
def dedektor(m): m.add("gri_plastik", T(box(.12, 2.1, .55, .04), -.42), T(box(.12, 2.1, .55, .04), .42), T(box(.96, .16, .5, .04), y=2.04)); m.add("yesil_led", T(box(.3, .03, .01), y=2.1, z=.255)); m.add("koyu_plastik", T(box(.14, .3, .57, .04), -.42), T(box(.14, .3, .57, .04), .42))
def butik(m):
    r = 3.4; A = lambda a0, a1, n, rr=r: [(rr * math.sin(R(a)), rr * math.cos(R(a))) for a in np.linspace(a0, a1, n)]
    # kapı açıklığı +z; pirinç etek, cam vitrin, meşe tepe bandı, üstte fener
    m.add("pirinc_fircali", ribbon(A(20, 340, 60), 0, .5, .16)); m.add("led", ribbon(A(20, 340, 60, r - .13), .5, .53)); m.add("cam", ribbon(A(20, 340, 60), .5, 2.75, .02)); m.add("pirinc", ribbon(A(0, 360, 72), 2.72, 2.8, .1))
    m.add("mese_acik", ribbon(A(0, 360, 72, r + .06), 2.8, 3.62, .2)); m.add("beyaz_kompozit", ribbon(A(0, 360, 72, r + .06), 3.62, 3.68, .24)); m.add("beyaz_tavan", T(rcyl(r, 2.78, 2.84, .01, 60)), T(rcyl(r, 3.55, 3.6, .01, 60)))
    for a in (20, 72, 126, 180, 234, 288, 340): m.add("mese_acik" if a in (72, 180, 288) else "pirinc", T(box(.34 if a in (72, 180, 288) else .06, 2.3, .12, .01), r * math.sin(R(a)), .5, r * math.cos(R(a)), a))
    m.add("altin", ribbon(A(0, 360, 48, 1.15), 3.68, 4.3, .03)); m.add("led", ribbon(A(0, 360, 48, 1.1), 3.7, 4.28)); [m.add("mese_acik", T(box(.05, .62, .06), 1.18 * math.sin(R(a)), 3.68, 1.18 * math.cos(R(a)), a)) for a in range(0, 360, 20)]; m.add("beyaz_kompozit", T(lathe([(1.35, 0), (1.3, .1), (.5, .3), (0, .32)], 40), y=4.3), T(lathe([(0, 0), (1.35, 0)], 40), y=4.3))
    for a in range(50, 330, 26):
        x, z = 2.75 * math.sin(R(a)), 2.75 * math.cos(R(a)); m.add("mese_acik", T(box(1.0, .85, .5, .01), x, 0, z, a + 180)); m.add("altin", T(box(1.02, .03, .52), x, .85, z, a + 180)); m.add("kahve_kumas", T(box(.3, .24, .14, .03), x, .88, z, a + 180)); m.add("ince_cam", T(box(.8, .5, .36), x, .88, z, a + 180))
    m.add("yesil_mermer", rcyl(.9, .9, .95, .01, 40)); m.add("mese_acik", rcyl(.8, 0, .9, .01, 40)); m.add("deri_taba", T(box(.34, .26, .16, .05), -.3, .95, 0, 20)); m.add("altin", T(sphere(.09, 12), .3, 1.04, .1))
    for a in range(0, 360, 45): m.add("spot_isik", T(cyl(.05, .01, 12), 2 * math.sin(R(a)), 2.765, 2 * math.cos(R(a))))
def _trompet(h, r, mat, top, x=0, z=0, m=None):
    pr = [(0, 0), (.13 * r / .45, 0), (.12 * r / .45, .02)] + [(.07 + (r - .09) * (t ** 3.2) + .05 * (1 - t) ** 3, .02 + (h - .06) * t) for t in np.linspace(.05, 1, 12)] + [(r - .02, h - .03)]
    m.add(mat, T(lathe(pr, 36), x, 0, z)); m.add(top, T(rcyl(r, h - .035, h, .01, 40), x, 0, z))
def trompet_grup(m): _trompet(.98, .55, "beyaz_kompozit", "beyaz_mermer", -.55, -.35, m); _trompet(.82, .6, "beyaz_kompozit", "beyaz_mermer", .15, .4, m); _trompet(.9, .5, "beyaz_kompozit", "beyaz_mermer", .62, -.38, m); m.add("altin", T(lathe([(0, 0), (.05, 0), (.06, .12), (.045, .12)], 14), -.5, .98, -.4)); [m.add("cicek_turuncu", T(sphere(.035, 6), -.5 + .05 * math.cos(a), 1.13, -.4 + .05 * math.sin(a))) for a in range(5)]
def trompet_tek(m): _trompet(1.08, .45, "beyaz_kompozit", "beyaz_kompozit", 0, 0, m); m.add("beyaz_kompozit", T(lathe([(.04, 0), (.05, .05), (.17, .2), (.18, .2), (0, .19)], 20), y=1.08))
def kapi_bankosu(m):
    m.add("mese_acik", poly(rrect(1.6, .6, .04), .1, 1.02, .006)); m.add("pirinc_fircali", poly(rrect(1.54, .54, .03), 0, .1)); m.add("bej_mermer", poly(rrect(1.7, .72, .04), 1.02, 1.07, .01)); m.add("siyah_lake", T(box(.42, .28, .02, .005), .35, 1.12, -.1, 180), T(box(.05, .1, .05), .35, 1.05, -.1)); m.add("beyaz_lake", T(cyl(.06, .16, 14, .08), -.55, 1.07, 0)); rnd = random.Random(3); [m.add("cicek_sari", T(sphere(.045, 6), -.55 + rnd.uniform(-.13, .13), 1.3 + rnd.uniform(0, .15), rnd.uniform(-.13, .13))) for _ in range(22)]
def tub(m):
    # hasır kabuk, içi krem deri, ince pirinç taban
    top = lambda p: .72 - .1 / (1 + math.exp(-(p - 95) / 9))
    m.add("hasir", shell(lambda t: .385 + .015 * math.sin(t * math.pi), .05, top, lambda t: 128, 0, .055, 24, 5)); m.add("deri_krem", shell(lambda t: .335, .34, lambda p: top(p) - .012, lambda t: 126, 0, .02, 20, 3), T(cushion(.58, .16, .6, .3, 7), y=.3, z=.07), T(cushion(.44, .3, .14, .45, 7), y=.46, z=-.2, rx=-12)); m.add("hasir", T(poly([(.3 * math.cos(a), .3 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 18, endpoint=False)], .06, .34), z=.03)); m.add("pirinc_fircali", rcyl(.33, 0, .05, .006, 24))
def sekizgen(m):
    o = lambda r: [(r * math.cos(R(22.5 + 45 * i)), r * math.sin(R(22.5 + 45 * i))) for i in range(8)]
    m.add("koyu_mermer", poly(o(.53), .4, .45, .008), poly(o(.36), .02, .4)); m.add("pirinc", poly(o(.37), 0, .03)); m.add("siyah_lake", poly(o(.5), .385, .4)); person_mug(m, .18, .45, .1)
def _organik(m, C, seed):
    """Üstü bej mermer, altı daralan pirinç kademeler (Fourier biçim)."""
    def sh(k, off=0): return [((sum(a * math.cos(n * t + p) for n, a, p in C) + 0) * k * math.cos(t) * 1 + off * 0, (sum(a * math.cos(n * t + p) for n, a, p in C)) * k * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 56, endpoint=False)]
    m.add("bej_mermer", poly(sh(1.0), 1.0, 1.04, .008)); m.add("pirinc_fircali", poly(sh(.985), .86, 1.0, .004)); 
    for i, (k, y0, y1) in enumerate(((.8, .71, .858), (.63, .57, .71), (.49, .43, .57), (.38, .29, .43), (.3, .14, .29), (.25, 0, .14))): m.add("pirinc_fircali", poly(sh(k), y0, y1, .004))
    rnd = random.Random(seed)
    for i in range(4):
        t = i * 1.6 + .5; r = .62 * sum(a * math.cos(n * t + p) for n, a, p in C); x, z = r * math.cos(t), r * math.sin(t); lamp(m, x, 1.04, z, 1.15, "altin"); m.add("ampul", T(lathe([(.06, 0), (0, .001)], 12), x, 1.235, z)); (books if i % 2 else person_mug)(m, x * .6 + .25, 1.04, z * .6 - .2)
def organik_a(m): _organik(m, [(0, 1.1, 0), (1, .1, .4), (2, .18, .3), (3, .15, 1.0)], 1)
def organik_b(m): _organik(m, [(0, 1.18, 0), (2, .26, 3.0), (3, .14, .2), (4, .04, 1)], 2)
def tabure_yesil(m):
    m.add("deri_zeytin", shell(lambda t: .17 + .07 * min(1, t * 2), .72, lambda p: .98 if p < 60 else .84, lambda t: 112, .05, .035, 18, 5), T(cushion(.42, .1, .42, .4, 7), y=.7, z=.02))
    for a in (45, 135, 225, 315): m.add("ceviz", tube([(.1 * math.sin(R(a)), .7, .1 * math.cos(R(a))), (.27 * math.sin(R(a)), 0, .27 * math.cos(R(a)))], [.016, .012], 7))
    q = .215; m.add("koyu_metal", tube([(q * math.sin(R(a)), .25, q * math.cos(R(a))) for a in (45, 135, 225, 315)], .007, 6, True), tube([(.15 * math.sin(R(a)), .5, .15 * math.cos(R(a))) for a in (45, 135, 225, 315)], .006, 6, True))
def dalga_avize(m):
    # y=0 tavan bağlantısı; altın bantlar aşağıya doğru küçülür, iç yüzü ışıklı
    N = 64
    for k in range(9):
        s = 1 - .095 * k; y = -.9 - .1 * k; P = []; Y = []
        for i in range(N + 1): t = 2 * math.pi * i / N; r = s * (1 + .16 * math.cos(3 * t + .5 + .08 * k) + .07 * math.cos(5 * t)); P.append((1.4 * r * math.cos(t), 1.05 * r * math.sin(t))); Y.append(y + .1 * s * math.sin(2 * t + .4) + .05 * math.sin(5 * t + k * .1))
        P = np.array(P); Y = np.array(Y); m.add("altin", ribbon(P, Y, Y + .045, .022)); m.add("led", ribbon(P * .985, Y + .008, Y + .034))
    rnd = random.Random(1)
    for i in range(14): t = 2 * math.pi * i / 14; m.add("koyu_metal", tube([(1.45 * math.cos(t) * (.7 + .3 * (i % 2)), -.88, 1.08 * math.sin(t) * (.7 + .3 * (i % 2))), (1.45 * math.cos(t) * (.7 + .3 * (i % 2)), 0, 1.08 * math.sin(t) * (.7 + .3 * (i % 2)))], .002, 4))
def kok_hali(m): m.add("kok_hali", poly([((4.0 + .22 * math.cos(3 * t) + .15 * math.sin(5 * t)) * math.cos(t), (3.6 + .2 * math.cos(3 * t) + .15 * math.sin(4 * t)) * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 72, endpoint=False)], 0, .018, .006))
def ucus_ekrani(m):
    m.add("celik", cyl(.06, 1.5, 16), T(rcyl(.3, 0, .02, .005, 28))); m.add("koyu_plastik", T(box(4.4, 1.9, .1, .01), y=1.5, z=-.03)); 
    for i in range(4): m.add("ucus", T(quad(1.07, 1.84), -1.63 + 1.087 * i, 1.53, .025))
def langirt(m):
    """Turuncu deri çerçeveli, cam tablalı langırt; ayaklar uçlarda yamuk halka."""
    for sg in (-1, 1): m.add("deri_turuncu", T(box(1.56, .17, .09, .035, 3), y=.8, z=sg * .4), T(box(.09, .17, .74, .035, 3), sg * .735, .8)); m.add("deri_turuncu", tube([(sg * .68, .84, -.37), (sg * .72, .06, -.46), (sg * .72, .035, -.42), (sg * .72, .035, .42), (sg * .72, .06, .46), (sg * .68, .84, .37)], .036, 10))
    m.add("ince_cam", T(box(1.42, .012, .72), y=.8), T(box(1.6, .012, .9), y=.62)); m.add("yesil_led", T(box(1.6, .012, .012), y=.62, z=.45), T(box(1.6, .012, .012), y=.62, z=-.45))
    for i in range(8):
        x = -.6 + .17 * i; s = 1 if i % 2 else -1; m.add("celik", tube([(x, .9, -.58), (x, .9, .58)], .008, 6), T(rcyl(.022, 0, .02, .004, 12), x, .9, .445, rx=90), T(rcyl(.022, 0, .02, .004, 12), x, .9, -.465, rx=90)); m.add("deri_turuncu", tube([(x, .9, s * .58), (x, .9, s * .74)], .02, 10)); [m.add("beyaz_lake" if i % 2 else "deri_turuncu", T(box(.03, .1, .022, .006), x, .82, z), T(sphere(.016, 8), x, .93, z)) for z in (-.2, 0, .2)]
def bilardo(m):
    m.add("ince_cam", T(box(2.5, .05, 1.35), y=.8), T(box(1.7, .5, .02), z=.3, y=.02), T(box(1.7, .5, .02), z=-.3, y=.02)); m.add("oyun_turuncu", T(box(2.42, .015, 1.27), y=.79)); m.add("deri_turuncu", T(box(2.6, .07, .09, .02), y=.8, z=.68), T(box(2.6, .07, .09, .02), y=.8, z=-.68), T(box(.09, .07, 1.28, .02), 1.255, .8), T(box(.09, .07, 1.28, .02), -1.255, .8))
    [m.add("ince_cam", T(box(.07, .72, .62, .012), sx * .82, .0)) for sx in (-1, 1)]; [m.add("celik", T(box(.09, .05, .7, .01), sx * .82), T(box(.16, .06, .8, .01), sx * .82, .71)) for sx in (-1, 1)]; rnd = random.Random(4); [m.add(c, T(sphere(.028, 10), .5 + rnd.uniform(0, .4), .833, rnd.uniform(-.2, .2))) for c in ("cicek_sari", "deri_kirmizi", "beyaz_lake", "kadife_yesil", "deri_turuncu", "siyah_lake", "cicek_mor")]
def bar(m):
    w = 7.0; P = stadium(w - .5, .6, 10); m.add("mese", poly(P, .1, 1.02)); m.add("ceviz", *[T(box(.02, .92, .012), x, .1, .302) for x in np.arange(-3, 3.01, .1)]); m.add("pirinc_fircali", poly(stadium(w - .4, .7, 10), 0, .16)); m.add("beyaz_mermer", poly(stadium(w, .95, 12), 1.05, 1.11, .015)); m.add("led", ribbon([(x, .33) for x in (-3, 3)], 1.0, 1.02)); m.add("ceviz", poly(stadium(w - .3, .75, 10), 1.02, 1.05))
    for x in (-2.8, -1.4, 0, 1.4, 2.6): lamp(m, x, 1.11, .1, 1.2, "altin", "altin")
def tabure_bordo(m):
    m.add("deri_bordo", T(box(.46, .08, .44, .03, 3), y=.68, z=.01), T(box(.44, .28, .06, .025, 3), y=.8, z=-.23, rx=-8), T(box(.05, .035, .34, .012), -.28, .9, .0), T(box(.05, .035, .34, .012), .28, .9, 0))
    for s in (-1, 1): m.add("koyu_metal", tube(bend([(s * .28, .9, -.2), (s * .28, .9, .2), (s * .27, .0, .23), (s * .27, .0, -.24), (s * .24, .72, -.22), (s * .23, 1.0, -.27)], .04, 4), .011, 7))
    m.add("koyu_metal", tube([(-.27, .3, .22), (.27, .3, .22)], .011, 7), tube([(-.27, .01, -.22), (.27, .01, -.22)], .011, 7), tube([(-.25, .67, .1), (.25, .67, .1)], .01, 6))
def koltuk_bordo(m):
    m.add("deri_bordo", T(box(.5, .1, .5, .035, 3), y=.38, z=.02), T(box(.5, .34, .07, .03, 3), y=.47, z=-.25, rx=-10), T(box(.055, .035, .4, .012), -.3, .62, 0), T(box(.055, .035, .4, .012), .3, .62, 0))
    for s in (-1, 1): m.add("koyu_metal", tube(bend([(s * .3, .62, -.24), (s * .3, .62, .24), (s * .28, 0, .27), (s * .28, 0, -.27), (s * .26, .4, -.24), (s * .25, .72, -.3)], .04, 4), .012, 7))
    m.add("koyu_metal", tube([(-.28, .36, .2), (.28, .36, .2)], .01, 6), tube([(-.28, .01, -.25), (.28, .01, -.25)], .011, 6))
def mermer_masa(m): m.add("koyu_mermer", rcyl(.4, .705, .74, .01, 36)); m.add("pirinc", lathe([(0, 0), (.24, 0), (.24, .015), (.04, .05), (.035, .68), (.12, .705)], 28)); lamp(m, .1, .74, -.05, 1.1); person_mug(m, -.15, .74, .1)
def tup_avize(m):
    rnd = random.Random(2)
    for i in range(9):
        a = i * 137.5; r = .2 + .42 * math.sqrt(i / 9); x, z = r * math.cos(R(a)) * 1.1, r * math.sin(R(a)) * .95; y = -.12 - rnd.uniform(0, .5); m.add("pirinc", T(rcyl(.09, 0, .05, .005, 20), x, y, z), tube([(x, 0, z), (x, y, z)], .006, 6)); m.add("ampul", T(cyl(.018, .22, 8), x, y - .25, z))
        for k in range(12): b = R(30 * k); m.add("altin", tube([(x + .07 * math.cos(b), y, z + .07 * math.sin(b)), (x + .07 * math.cos(b), y - .5, z + .07 * math.sin(b))], .0022, 3))
        for h in (.12, .26, .4, .5): m.add("altin", T(tube(ring(.07, 14), .0022, 3, True), x, y - h, z))
    m.add("pirinc", T(rcyl(.55, -.02, 0, .005, 32), sz if False else 0))
def restoran_masa(m):
    m.add("koyu_kok", rcyl(.565, .725, .75, .004, 44)); m.add("pirinc", lathe([(.555, .7), (.575, .7), (.575, .752), (.56, .752)], 44)); m.add("ceviz", lathe([(0, 0), (.3, 0), (.3, .03), (.2, .06), (.1, .2), (.075, .45), (.12, .68), (.3, .7)], 32))
    for a in (0, 90, 180, 270): x, z = .36 * math.sin(R(a)), .36 * math.cos(R(a)); m.add("beyaz_lake", T(lathe([(0, 0), (.08, .003), (.125, .014), (0, .008)], 24), x, .752, z)); m.add("celik", T(box(.015, .004, .18), x + .16 * math.cos(R(a)), .753, z - .16 * math.sin(R(a)), a)); m.add("ince_cam", T(lathe([(.025, 0), (.032, .1), (.03, .1), (.02, .008)], 12), .24 * math.sin(R(a + 38)), .752, .24 * math.cos(R(a + 38))))
    m.add("ince_cam", T(lathe([(.03, 0), (.045, .05), (.03, .1)], 14), 0, .752, 0)); m.add("cicek_turuncu", *[T(leaf(.16, .06, .5, 3), 0, .82, 0, a, 14) for a in (0, 120, 240)])
def koltuk_taba(m):
    top = lambda p: .8 - .15 / (1 + math.exp(-(p - 72) / 9))
    m.add("deri_taba", shell(lambda t: .315 + .01 * t, .24, top, lambda t: 118, .03, .05, 24, 5), T(cushion(.53, .15, .52, .3, 7), y=.34, z=.05)); m.add("koltuk_desen", shell(lambda t: .272, .44, lambda p: top(p) - .012, lambda t: 80, .025, .012, 14, 3))
    for a in (40, 140, 220, 320): m.add("koyu_metal", tube([(.23 * math.sin(R(a)), .3, .23 * math.cos(R(a))), (.29 * math.sin(R(a)), 0, .29 * math.cos(R(a)))], [.014, .009], 7))
def servis_bankosu(m):
    P = stadium(3.3, .75, 12); m.add("bej_mermer", poly(P, .1, .98)); m.add("pirinc_fircali", poly(stadium(3.24, .7, 12), 0, .12)); m.add("beyaz_mermer", poly(stadium(3.4, .9, 12), .98, 1.04, .02)); m.add("led", ribbon([(x, .4) for x in (-1.2, 1.2)], .94, .96)); m.add("siyah_lake", T(box(.35, .25, .02, .005), 1.1, 1.06, -.1)); [m.add("beyaz_lake", T(lathe([(0, 0), (.11, .01), (.12, .03), (0, .02)], 18), x, 1.04 + .02 * k, 0)) for x in (-.8, -.5) for k in range(4)]
def sedir(m):
    m.add("ceviz", T(box(4.2, .12, .65, .01), y=0, z=.03)); m.add("deri_adacayi", *[T(cushion(.69, .2, .62, .2), -1.75 + .7 * i, .2, .05) for i in range(6)], *[T(box(.67, .5, .14, .05, 3), -1.75 + .7 * i, .4, -.28, rx=-6) for i in range(6)]); m.add("ceviz", T(box(4.2, .16, .6, .02), y=.1, z=.02), T(box(4.24, .9, .06, .01), y=0, z=-.37))
def asansor(m):
    r = 1.62; C = lambda rr, a0=0, a1=360, n=48: [(rr * math.sin(R(a)), rr * math.cos(R(a))) for a in np.linspace(a0, a1, n)]
    m.add("cam", ribbon(C(r, 22, 338), .1, 9.1, .02)); m.add("cakil", rcyl(1.55, 0, .08, .02, 40)); m.add("bakir", ribbon(C(r + .02), 0, .14, .08))
    for y in (2.75, 5.35, 8.25, 9.1): m.add("beyaz_kompozit" if y != 9.1 else "pirinc", ribbon(C(r), y, y + .3 if y != 9.1 else 9.2, .1))
    for a in range(30, 331, 60): m.add("beyaz_kompozit", T(box(.09, 9.1, .14, .01), r * math.sin(R(a)), 0, r * math.cos(R(a)), a))
    for y in (0.02, 5.5):
        [m.add("pirinc_fircali", T(box(.5, 2.35, .05, .005), s * .27, y, r - .12)) for s in (-1, 1)]; m.add("pirinc", T(box(.12, 2.55, .24, .01), -.62, y, r - .08), T(box(.12, 2.55, .24, .01), .62, y, r - .08), T(box(1.1, .2, .23, .01), 0, y + 2.4, r - .08)); m.add("cam", *[T(box(.36, 2.0, .06), s * .27, y + .2, r - .12) for s in (-1, 1)])
    m.add("ince_cam", ribbon(C(1.15, 40, 320, 30), .12, 2.5, .02)); m.add("pirinc", rcyl(1.2, .08, .14, .01, 36), T(rcyl(1.2, 2.5, 2.66, .02, 36))); m.add("led", T(rcyl(1.0, 2.47, 2.5, .005, 30))); [m.add("celik", T(box(.08, 9, .08), s * 1.25, .1, -.55)) for s in (-1, 1)]
def merdiven(m, H=5.5, r0=2.2, r1=3.55, a0=-150, a1=150, n=32):
    # asansörün çevresinde meşe basamaklı spiral, cam korkuluk; başlangıç açısı veride döndürülür
    A = np.linspace(a0, a1, n + 1); h = H / n; P = lambda r, a: (r * math.sin(R(a)), r * math.cos(R(a)))
    for i in range(n):
        a, b = A[i], A[i + 1] + .6; q = [P(r0, a), P(r1, a), P(r1, (a + b) / 2), P(r1, b), P(r0, b)]; m.add("mese_acik", poly(q, h * i + h - .05, h * (i + 1)), poly([P(r0 + .02, a), P(r1 - .02, a), P(r1 - .02, a + 1), P(r0 + .02, a + 1)], h * i, h * (i + 1) - .05))
    AA = np.linspace(a0, a1, 97); Y = np.interp(AA, [a0, a1], [0, H])
    for r, s in ((r0, -1), (r1, 1)):
        pth = np.array([P(r, a) for a in AA]); m.add("mese", ribbon(pth, np.maximum(0, Y - .28), Y + .24, .05)); m.add("cam", ribbon(np.array([P(r, a) for a in AA]), Y + .24, Y + 1.05, .014)); m.add("mese_acik", ribbon(pth, Y + 1.05, Y + 1.11, .06))
    # üst sahanlık (asansör kapısı ve asma kat döşemesi arasında) ve boşluk kenarı korkuluğu
    B = np.linspace(a1, 360 + a0, 13); m.add("mese_acik", poly([P(1.7, a) for a in B] + [P(4.02, a) for a in B[::-1]], H - .06, H)); m.add("beyaz_kompozit", poly([P(1.7, a) for a in B] + [P(4.02, a) for a in B[::-1]], H - .32, H - .06))
    m.add("cam", ribbon([P(r0, 360 + a0), P(r1 + .42, 360 + a0)], H, H + 1.05, .014)); m.add("mese_acik", ribbon([P(r0, 360 + a0), P(r1 + .42, 360 + a0)], H + 1.05, H + 1.11, .06))
    C = [P(3.98, a) for a in np.linspace(a0, a1, 73)]; m.add("cam", ribbon(C, H, H + 1.05, .014)); m.add("mese_acik", ribbon(C, H + 1.05, H + 1.11, .06)); m.add("pirinc", ribbon(C, H - .02, H + .06, .04))
    pa = np.array([P((r0 + r1) / 2, a) for a in AA]); m.add("beyaz_kompozit", ribbon(pa, np.maximum(0, Y - .24), np.maximum(.01, Y - .06), r1 - r0 - .12))
def yatak(m):
    m.add("bej_kumas", T(box(2.0, .34, 2.05, .03), y=.04, z=.08)); m.add("deri_adacayi", T(box(3.4 * 0 + 2.4, 1.15, .1, .02), y=.05, z=-1.05)); [m.add("ceviz", T(box(.02, 1.15, .005), x, .05, -.995)) for x in (-.6, 0, .6)]; m.add("beyaz_kumas", T(box(1.9, .26, 2.0, .09, 4), y=.36, z=.08), T(box(2.04, .16, 1.45, .06, 4), y=.5, z=.34), *[T(cushion(.72, .2, .46, .4), x, .6, z, rx=-24) for x in (-.45, .45) for z in (-.72, -.5)]); m.add("taba_kadife", T(box(2.06, .03, .5, .012), y=.655, z=.78))
def komodin(m): m.add("ceviz", T(box(.55, .42, .45, .01), y=.08)); m.add("koyu_metal", T(box(.48, .08, .38), y=0)); m.add("pirinc", T(box(.4, .012, .01), y=.3, z=.23)); m.add("altin", T(rcyl(.07, 0, .02, .004), y=.5), T(cyl(.012, .24, 8), y=.5)); m.add("abajur", T(box(.26, .26, .16, .01), y=.74)); m.add("deri_turuncu", T(box(.27, .03, .17, .005), y=.84), T(box(.27, .03, .17, .005), y=.92))
def kanepe_kavisli(m):
    ang = np.linspace(-46, 46, 26); P = lambda r: np.array([(r * math.sin(R(a)), r * math.cos(R(a)) - 1.42) for a in ang]); f = lambda G: (np.asarray(G[0]) * [1, 1, -1], [q[::-1] for q in G[1]], G[2])
    sm = lambda g: g; t = np.abs(ang) / 46; m.add("gri_kumas", ribbon(P(1.35), .1, .43, .62), ribbon(P(1.70), .1, .72 - .2 * t ** 3, .2), ribbon(P(1.32), .4, .47, .58)); [m.add("gri_kumas", T(rcyl(.308, 0, .328, .02, 28), 1.35 * math.sin(R(a)), .1, 1.35 * math.cos(R(a)) - 1.42), T(rcyl(.289, 0, .068, .03, 28), 1.32 * math.sin(R(a)), .4, 1.32 * math.cos(R(a)) - 1.42)) for a in (-46, 46)]
    m.p = [(a, f(g), s) for a, g, s in m.p]; m.add("koyu_metal", *[T(cyl(.03, .1, 10), x, 0, z) for x in (-.8, .8) for z in (-.1, .3)])
def beyaz_sehpa(m): m.add("beyaz_mermer", poly(rrect(1.1, .7, .02), .39, .42, .006)); m.add("ceviz", T(box(.96, .03, .56), y=.36)); legs4(m, "ceviz", .92, .52, .38, .024, .012, .04)
def hali_suit(m): m.add("hali_suit", poly(rrect(4.4, 3.3, .02), 0, .02, .005))
def konsol_tv(m):
    m.add("ceviz", T(box(2.5, .62, .44, .01), y=.12)); m.add("bej_mermer", T(box(2.6, .04, .5, .006), y=.74)); m.add("koyu_metal", T(box(2.4, .12, .38), y=0)); [m.add("pirinc", T(box(.012, .5, .01), x, .18, .225)) for x in (-.65, 0, .65)]; m.add("ekran_siyah", T(box(1.35, .78, .04, .006), .25, 1.12, -.2)); m.add("abajur", T(box(.24, .3, .24, .01), -1.05, .95, -.02)); m.add("pirinc", T(box(.26, .02, .26), -1.05, .93, -.02), T(box(.26, .02, .26), -1.05, 1.25, -.02), T(cyl(.02, .16, 8), -1.05, .78, -.02)); m.add("deri_turuncu", T(box(.28, .16, .2, .03), 1.08, .78, .02)); r = random.Random(3); m.add("seramik_bej", T(lathe([(0, 0), (.07, 0), (.075, .06), (.12, .17), (.11, .2), (.1, .19)], 24), .66, .78, .04))
    for i in range(14): a, q = i * 2.4, .035 + .1 * math.sqrt(i / 14); x, z = .66 + q * math.cos(a), .04 + q * math.sin(a); m.add("cicek_sari", T(lathe([(0, 0), (.026, .012), (.03, .035), (.016, .07), (0, .06)], 9), x, 1.08 + r.uniform(-.03, .04), z)); m.add("yaprak", tube([(.66, .94, .04), (x, 1.09, z)], .004, 4))
    foliage(m, "yaprak", .66, .95, .04, 11, .22, .05, r, (.2, .9), .7, .06)
def kure_avize(m):
    rnd = random.Random(5)
    for r, y in ((.42, -1.25), (.36, -1.45), (.28, -1.62), (.2, -1.78)):
        m.add("bakir_parlak", T(tube(ring(r, 40), .008, 6, True), y=y)); n = int(r * 26)
        for i in range(n): a = 2 * math.pi * (i + rnd.random() * .4) / n; m.add("ampul", T(sphere(.034, 10), r * math.cos(a), y + (.045 if i % 2 else -.045), r * math.sin(a)))
    for i in range(6): a = i * math.pi / 3; m.add("koyu_metal", tube([(.4 * math.cos(a), -1.25, .4 * math.sin(a)), (.4 * math.cos(a), 0, .4 * math.sin(a))], .002, 4), tube([(.42 * math.cos(a), -1.25, .42 * math.sin(a)), (.2 * math.cos(a), -1.78, .2 * math.sin(a))], .002, 4))
    m.add("bakir_parlak", rcyl(.3, -.03, 0, .006, 28))
def perde(m): xs = np.linspace(-.45, .45, 61); m.add("perde", ribbon(np.c_[xs, .06 * np.sin(xs * 52)], .01, 5.0, .012)); m.add("koyu_metal", T(box(.95, .05, .14), y=4.97))
def perde_kisa(m): xs = np.linspace(-.45, .45, 61); m.add("perde", ribbon(np.c_[xs, .06 * np.sin(xs * 52)], .01, 3.2, .012)); m.add("koyu_metal", T(box(.95, .05, .14), y=3.17))
def bar_rafi(m):
    rnd = random.Random(12); w = 4.4; ox = -.7
    m.add("mese_acik", T(box(w + .3, .1, .4), ox, 3.05, 0), T(box(w + .3, .9, .5), ox, 0, .02), *[T(box(.12, 3.1, .4), ox + s * (w / 2 + .09)) for s in (-1, 1)]); m.add("bej_mermer", T(box(w + .34, .04, .56), ox, .9, .02)); m.add("beyaz_mermer", T(box(w, 2.1, .03), ox, .95, -.16)); m.add("pirinc_fircali", T(box(w + .3, .1, .52), ox, 0, .025))
    for y in (1.62, 2.05, 2.5): m.add("bej_kumas", T(box(w, .035, .26), ox, y, -.01)); m.add("led", T(box(w - .06, .015, .02), ox, y - .02, -.12), T(box(w - .06, .012, .012), ox, y - .012, .11))
    m.add("led", T(box(w - .06, .02, .02), ox, 3.02, -.1))
    for y in (1.655, 2.085, 2.535):
        x = -w / 2 + .15
        while x < w / 2 - .1:
            h = rnd.uniform(.2, .32); c = rnd.choice(["ince_cam", "ince_cam", "yaprak", "govde", "deri_taba", "deri_krem", "kadife_yesil"]); m.add(c, T(lathe([(0, 0), (.036, 0), (.038, h * .6), (.014, h * .75), (.014, h), (0, h)], 10), ox + x, y, -.02)); x += rnd.uniform(.1, .22)
    for x in (-1.6, -.9, .9): m.add("celik", T(box(.5, .36, .36, .03, 3), ox + x, .94, .02)); m.add("koyu_plastik", T(box(.4, .16, .02), ox + x, 1.0, .205)); m.add("siyah_lake", *[T(cyl(.018, .1, 8), ox + x + q, .98, .22) for q in (-.12, .12)])
    for i in range(10): m.add("beyaz_lake", T(lathe([(.02, 0), (.036, .06), (0, .02)], 10), ox + .1 + .07 * (i % 5), .94, .05 + .08 * (i // 5)))
    # duvarda mavi karo vazo
    pr = [(.09, 0), (.12, .03), (.1, .07), (.24, .3), (.27, .5), (.2, .68), (.09, .78), (.08, .9), (.15, .98)]; V = [(x, y) for x, y in pr] + [(-x, y) for x, y in pr[::-1]]; g = poly([(x, -y) for x, y in V], 0, .03); W = np.asarray(g[0]); m.add("mavi_pano", (np.c_[W[:, 0] + 2.35, 1.35 - W[:, 2], W[:, 1] - .2], g[1], np.c_[W[:, 0] / 1.5, -W[:, 2] / 2.2]))
def kanepe_desenli(m):
    m.add("koltuk_desen", T(box(2.0, .16, .68, .05, 3), y=.3, z=.04), T(box(2.0, .44, .13, .05, 3), y=.4, z=-.3, rx=-8), T(box(2.02, .14, .7, .02), y=.17, z=.02)); 
    for s in (-1, 1): m.add("mese_acik", tube(bend([(s * 1.05, .02, .36), (s * 1.05, .62, .36), (s * 1.05, .74, -.36), (s * 1.05, .02, -.36)], .12, 6), .028, 8)); m.add("koltuk_desen", T(box(.06, .4, .62, .02), s * 1.04, .2, 0))
    m.add("mese_acik", tube(bend([(-1.05, .74, -.37), (1.05, .74, -.37)], .1), .025, 8))
def berjer_taba(m):
    top = lambda p: .84 - .2 / (1 + math.exp(-(p - 70) / 9)); m.add("taba_kadife", shell(lambda t: .355 + .02 * math.sin(t * 3), .2, top, lambda t: 112, .04, .08, 24, 6), T(cushion(.58, .22, .62, .3), y=.24, z=.06), T(cushion(.44, .34, .14, .5), y=.44, z=-.2, rx=-12)); legs4(m, "mese_acik", .42, .42, .2, .02, .012, .05)
def koyu_sehpa(m): m.add("ceviz", T(box(1.2, .035, .65, .005), y=.385)); m.add("siyah_lake", T(box(1.08, .05, .53), y=.335)); legs4(m, "siyah_lake", 1.06, .5, .37, .026, .012, .05); m.add("deri_kirmizi", T(box(.13, .12, .13, .01), .15, .42, 0))
def mor_tablo(m): m.add("siyah_lake", T(box(1.5, 1.0, .04, .004))); m.add("mor_tablo", T(quad(1.42, .92), y=.04, z=.022)); m.add("pirinc", T(box(.22, .03, .03, .005), y=1.16, z=.1), tube([(0, 1.17, 0), (0, 1.17, .1)], .006, 6))
def ayakli_lamba(m): m.add("pirinc", rcyl(.15, 0, .025, .006, 26), T(cyl(.011, 1.25, 8), .0)); m.add("abajur", T(cyl(.16, .36, 28), y=1.2)); m.add("altin", T(cyl(.162, .02, 28, cap=False), y=1.36))
def masaj(m): m.add("mese_acik", T(box(.7, .5, 1.7, .02), y=.1)); m.add("beyaz_kumas", T(box(.8, .16, 1.9, .06, 3), y=.62, z=.04)); m.add("bej_kumas", T(box(.82, .03, .6, .01), y=.77, z=.6)); m.add("beyaz_kumas", T(cushion(.34, .1, .24), y=.76, z=-.76)); m.add("koyu_metal", T(box(.6, .1, 1.5))); m.add("deri_krem", T(rcyl(.18, .42, .5, .03, 24), .75, 0, -.5)); m.add("celik", T(cyl(.02, .42, 8), .75, 0, -.5), T(rcyl(.2, 0, .03, .01, 20), .75, 0, -.5))
def spa_konsol(m): m.add("mese_acik", T(box(1.9, .3, .5, .01), y=.55)); m.add("bej_mermer", T(box(1.94, .04, .54, .006), y=.85)); m.add("beyaz_lake", T(lathe([(.02, 0), (.12, .02), (.2, .12), (.185, .12), (0, .03)], 26), -.4, .89, .03)); m.add("pirinc", tube(bend([(-.4, .89, -.18), (-.4, 1.15, -.18), (-.4, 1.15, -.02)], .05), .012, 8)); m.add("ayna", T(rcyl(.42, 0, .015, .004, 44), -.4, 1.6, -.24, rx=90)); m.add("led", T(lathe([(.42, 0), (.46, 0)], 44), -.4, 1.6, -.245, rx=90)); m.add("beyaz_kumas", *[T(box(.3, .07, .22, .03), .5, .89 + .072 * i, 0) for i in range(4)])
def sezlong(m): m.add("bej_kumas", T(box(.68, .14, 1.0, .05, 3), y=.34, z=.15), T(box(.68, .72, .14, .05, 3), y=.34, z=-.45, rx=-28), T(box(.62, .12, .42, .05, 3), y=.3, z=.85)); m.add("mese_acik", T(box(.74, .05, 1.1, .01), y=.27, z=.12)); legs4(m, "mese_acik", .6, 1.0, .28, .02, .014, .0)
def seccade(m): m.add("seccade", poly(rrect(4.2, 3.6, .01), 0, .015))
def abdest(m):
    m.add("krem_tas", T(box(1.5, 2.3, .12), z=-.56), T(box(1.5, .1, 1.1), y=0, z=.05)); m.add("koyu_metal", T(box(1.3, .02, .28), y=.095, z=-.3)); m.add("beyaz_mermer", T(box(.5, .42, .4, .02), 0, .1, .28)); m.add("bronz", T(box(1.3, .03, .03), y=.92, z=-.48)); [m.add("bronz", tube(bend([(x, .94, -.48), (x, .94, -.33), (x, .84, -.31)], .04), .014, 8), T(sphere(.03, 10), x, 1.0, -.47)) for x in (-.35, .35)]; m.add("beyaz_kumas", T(box(.4, .5, .05, .02), .45, 1.3, -.47)); m.add("led", T(box(1.4, .02, .03), y=2.26, z=-.48))
def ampullu_ayna(m):
    P = rrect(.95, .5, .12, 7); m.add("bej_mermer", poly(P, .86, .9, .008)); m.add("mese_acik", poly(P, .8, .855, .006), poly(P, .12, .2, .006), T(box(.8, .025, .42), y=.38), T(box(.8, .025, .42), y=.58), T(box(.8, .6, .02), y=.2, z=-.22), *[T(rcyl(.085, .18, .82, .01, 20), s * .385, 0, z) for s in (-1, 1) for z in (-.15, .15)], *[T(box(.09, .62, .3), s * .42, .19) for s in (-1, 1)]); m.add("pirinc_fircali", poly(rrect(.93, .48, .12, 7), 0, .12)); m.add("beyaz_kumas", *[T(rcyl(.035, 0, .3, .012, 12), x, y + .035, -.12, rx=90) for x in (-.24, -.12, .1, .24) for y in (.4, .6)], *[T(box(.26, .05, .18, .022), -.24, .9 + .052 * i, -.02) for i in range(3)])
    m.add("deri_taba", T(rcyl(.03, 0, .13, .01, 14), .02, .9, -.1), T(rcyl(.03, 0, .15, .01, 14), .1, .9, -.12)); m.add("kahve_kumas", T(box(.28, .06, .2, .025), .28, .9, 0)); m.add("gri_desen", T(box(.26, .05, .18, .02), .28, .96, 0)); m.add("led", T(box(.8, .015, .02), y=1.06, z=-.23)); m.add("mese_acik", T(box(.95, .1, .05, .005), y=1.1, z=-.24)); m.add("bej_mermer", T(box(.95, 1.0, .04), y=1.2, z=-.245)); m.add("ayna", T(quad(.46, .96), y=1.22, z=-.215)); [(m.add("pirinc", T(rcyl(.06, 0, .02, .005, 20), s * .35, 1.36 + .22 * i, -.225, rx=90)), m.add("ampul", T(sphere(.045, 12, .6), s * .35, 1.36 + .22 * i, -.2))) for s in (-1, 1) for i in range(4)]
def toplanti(m): m.add("ceviz", poly(rrect(4.2, 1.3, .3, 8), .71, .76, .01)); [m.add("ceviz", T(box(.12, .7, .8, .02), s * 1.3)) for s in (-1, 1)]; m.add("pirinc", *[T(box(.4, .02, .9, .005), s * 1.3) for s in (-1, 1)]); m.add("koyu_plastik", T(box(.7, .01, .14), y=.758))
def toplanti_koltuk(m): m.add("deri_krem", shell(lambda t: .29, .42, lambda p: .84 if p < 55 else .64, lambda t: 105, .05, .045, 18, 5), T(cushion(.5, .1, .5, .35, 7), y=.42, z=.03)); m.add("celik", T(cyl(.025, .4, 10), y=.03), rcyl(.25, 0, .03, .01, 28))
def puro_koltuk(m): m.add("deri_kirmizi", T(box(.17, .44, .78, .07, 4), -.34, .14), T(box(.17, .44, .78, .07, 4), .34, .14), T(box(.82, .66, .18, .07, 4), y=.14, z=-.32), T(cushion(.52, .2, .62, .22), y=.28, z=.06), T(cushion(.5, .4, .16, .4), y=.42, z=-.18, rx=-10)); legs4(m, "ceviz", .62, .6, .15, .025, .018, 0)
def sarap_dolabi(m): m.add("ceviz", T(box(1.8, 2.5, .36, .008), z=-.02)); m.add("sarap", T(quad(1.68, 2.2), y=.2, z=.163)); m.add("cam", T(quad(1.72, 2.24), y=.18, z=.19)); m.add("pirinc", *[T(box(.03, 2.26, .02), x, .18, .185) for x in (-.86, 0, .86)])
def magaza_rafi(m): 
    m.add("mese_acik", T(box(1.72, 2.39, .03), y=.002, z=-.2), T(box(1.72, .3, .43), y=.004), *[T(box(.04, 2.4, .44), s * .88) for s in (-1, 1)], T(box(1.72, .076, .43), y=2.32)); rnd = random.Random(6)
    for y in (.3, .82, 1.32, 1.82):
        m.add("mese_acik", T(box(1.74, .03, .4), y=y)); m.add("led", T(box(1.7, .012, .015), y=y + .46 if y < 1.8 else 2.3, z=.12)); x = -.8
        while x < .75: w = rnd.uniform(.06, .16); m.add(rnd.choice(["altin", "beyaz_lake", "kadife_yesil", "deri_bordo", "siyah_lake", "bej_kumas", "mavi_buz", "deri_taba"]), T(box(w * .85, rnd.uniform(.14, .34), .14, .008), x + w / 2, y + .03, rnd.uniform(-.05, .08))); x += w + .02
def magaza_masa(m):
    m.add("mese_acik", T(box(1.5, .5, .8, .01), y=.08)); m.add("pirinc_fircali", T(box(1.44, .08, .74))); m.add("bej_mermer", T(box(1.6, .04, .9, .006), y=.58)); rnd = random.Random(8)
    for i in range(12): m.add(rnd.choice(["altin", "beyaz_lake", "deri_taba", "deri_bordo", "siyah_lake"]), T(box(.12, rnd.uniform(.1, .3), .1, .01), -.65 + .24 * (i % 6), .62, -.2 + .4 * (i // 6)))
def sanat_dikey(m): m.add("siyah_lake", T(box(1.7, 2.2, .08, .01))); m.add("ekran_dikey", T(quad(1.6, 2.1), y=.05, z=.042))
def dev_ekran(m): m.add("siyah_lake", T(box(5.4, 2.5, .1, .01))); m.add("ekran_dev", T(quad(5.3, 2.4), y=.05, z=.052))
def mavi_pano(m): m.add("siyah_lake", T(box(1.5, 2.2, .04, .004))); m.add("mavi_pano", T(quad(1.46, 2.16), y=.02, z=.022))
def _saksi(m, w, h): m.add("pirinc_fircali", poly(rrect(w, w, .04), .0, h * .48, .012), poly(rrect(w, w, .04), h * .5, h, .012)); m.add("bronz", poly(rrect(w - .03, w - .03, .03), 0, h - .02)); m.add("toprak", poly(rrect(w - .08, w - .08, .03), h - .1, h - .015))
def saksi_yaprak(m): _saksi(m, .66, .62); r = random.Random(1); [foliage(m, "yaprak", x, .64, z, 13, .55, .15, r, (.1, 1.2), .8) for x, z in ((-.12, .1), (.13, -.08), (.02, .15), (-.05, -.15))]
def saksi_ejder(m):
    _saksi(m, .58, .56); r = random.Random(2)
    for x, z, h in ((0, 0, 1.45), (.12, .08, 1.1), (-.12, .05, .85)): m.add("govde", tube([(x * .6, .5, z * .6), (x, h, z)], [.025, .018], 8)); foliage(m, "yaprak", x, h, z, 34, .55, .05, r, (-.1, 1.5), .9, .02); 
    foliage(m, "yaprak_acik", 0, .6, 0, 16, .3, .05, r, (.5, 1.4), .7, .12)
def saksi_agac(m):
    _saksi(m, .72, .6); r = random.Random(3)
    for k in range(4): m.add("govde", tube([(.055 * math.cos(t * 3 + k * 1.57), .55 + 1.0 * t / 3, .055 * math.sin(t * 3 + k * 1.57)) for t in np.linspace(0, 3, 26)], .022, 6))
    for i in range(620):
        u, v, w = r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1); n = math.sqrt(u * u + v * v + w * w); q = r.random() ** .4; x, y, z = .72 * u / n * q, 2.25 + .85 * v / n * q, .72 * w / n * q
        g = leaf(.13, .062, .9, 2); m.add("yaprak", (np.asarray(g[0]) @ rot(r.uniform(.6, 2.2), "x").T @ rot(r.uniform(0, 6.3), "y").T + [x, y, z], g[1], None))
    for i in range(9): a = i * .7; m.add("govde", tube([(0, 1.5, 0), (.5 * math.cos(a), 2.1 + .1 * (i % 4), .5 * math.sin(a))], [.014, .005], 5))
def huni_bahcesi(m):
    r = random.Random(4)
    for k in range(7):
        x, z, h = r.uniform(-.65, .65), r.uniform(-.3, .3), r.uniform(1.7, 2.8); m.add("govde", tube([(x, 0, z), (x + .08, h * .6, z), (x + .14, h, z + .05)], [.018, .013, .006], 6))
        for i in range(44): t = r.uniform(.35, 1); a = r.uniform(0, 6.3); d = r.uniform(.05, .3); g = leaf(.3, .032, 1.0, 3); m.add("yaprak_acik" if i % 3 else "yaprak", (np.asarray(g[0]) @ rot(r.uniform(.9, 2.3), "x").T @ rot(a, "y").T + [x + .12 * t + d * math.sin(a), h * t, z + d * math.cos(a)], g[1], None))
    for x, z in ((-.6, .3), (-.2, .4), (.25, .35), (.65, .3), (.0, .1)): foliage(m, "yaprak" if x < .1 else "sarmasik", x, .05, z, 16, .5, .11, r, (.2, 1.2), .8)
    for x in (-.45, .05, .5): foliage(m, "yaprak_acik", x, .02, .5, 26, .34, .05, r, (.3, 1.4), 1.0)
def cicek_kaide(m):
    """Girişteki dört aynalı meşe kaide: kasımpatı, sarmaşık ve sarı çiçekli dallar."""
    r = random.Random(5)
    for k, (x, z, h, w) in enumerate(((-1.0, .1, .5, .46), (-.36, 0, .86, .46), (.32, -.08, 1.14, .46), (.98, .05, .72, .5))):
        g = .05; m.add("ayna", T(box(w - .04, h - .06, w - .04), x, .03, z)); m.add("mese_acik", T(box(w, .05, w, .004), x, h - .05, z), T(box(w, .06, w, .004), x, 0, z), *[T(box(g, h - .02, g), x + sx * (w / 2 - g / 2), .01, z + sz * (w / 2 - g / 2)) for sx in (-1, 1) for sz in (-1, 1)])
        m.add("seramik", T(lathe([(0, 0), (.09, 0), (.16, .12), (.15, .24), (.08, .33), (.09, .36)], 22), x, h, z)); cy = h + .42; rr = (.2, .27, .24, .27)[k]; col = ("cicek_sari", "cicek_limon", "cicek_sari", "cicek_limon")[k]
        for i in range(70): u, v, t = r.gauss(0, 1), abs(r.gauss(0, 1)), r.gauss(0, 1); q = rr / math.sqrt(u * u + v * v + t * t); m.add(col, T(sphere(r.uniform(.04, .065), 6, .75), x + u * q, cy + v * q * .8, z + t * q))
        foliage(m, "sarmasik", x, cy, z, 22, .26, .07, r, (.9, 2.0), .6, rr * .6)
        if k in (0, 2):
            for i in range(16):
                a, L = r.uniform(0, 6.3), r.uniform(.6, 1.05) * (1 if k else .7); e = (x + .36 * L * math.cos(a), cy + L, z + .3 * L * math.sin(a)); m.add("govde", tube([(x, h + .3, z), ((x + e[0]) / 2 + .04, cy + L * .5, (z + e[2]) / 2), e], [.007, .005, .002], 4)); [m.add("cicek_sari" if i % 3 else "govde", T(sphere(.013, 4), x + (e[0] - x) * t + r.uniform(-.05, .05), cy + L * t, z + (e[2] - z) * t + r.uniform(-.05, .05))) for t in np.linspace(.35, 1, 7)]
        if k in (1, 2):
            for i in range(150): t = r.random() ** .8; b = r.uniform(-.5, .5); lf = leaf(.075, .06, .7, 2); m.add("sarmasik", (np.asarray(lf[0]) @ rot(r.uniform(.8, 2.4), "x").T @ rot(r.uniform(-1.2, 1.2), "y").T + [x + .12 + b * .26 + .05 * math.sin(t * 9), cy - .1 - t * (cy - .15), z + w / 2 + r.uniform(.0, .06)], lf[1], None))
def piyano(m):
    # klavye +z
    P = [(-.75, .75), (.75, .75), (.75, .2), (.72, -.2), (.5, -.55), (.35, -.95), (.05, -1.15), (-.4, -1.15), (-.68, -1.0), (-.75, -.7)]; P = [tuple(q) for q in bend([np.array([a, 0, b]) for a, b in P + [P[0]]], .25, 5)[:-1, [0, 2]]]
    m.add("beyaz_lake", ribbon(P + [P[0]], .68, 1.0, .05), poly([(x * .98, z * .98) for x, z in P], .66, .7), T(box(1.5, .1, .38, .02), y=.64, z=.93), T(box(.08, .26, .36, .02), -.71, .72, .93), T(box(.08, .26, .36, .02), .71, .72, .93), T(box(1.4, .22, .03), y=.98, z=.62, rx=-14)); m.add("altin", poly([(x * .92, z * .9) for x, z in P], .84, .85)); m.add("cicek_beyaz", T(box(1.24, .02, .15), y=.75, z=.99)); m.add("siyah_lake", *[T(box(.012, .02, .09), x, .765, .95) for i, x in enumerate(np.arange(-.6, .6, .0238)) if i % 7 not in (2, 6)])
    g = poly([(x + .75, z) for x, z in P], 0, .025, .004); V = np.asarray(g[0]) @ rot(R(38), "z").T + [-.75, 1.0, 0]; m.add("ince_cam", (V, g[1], None)); m.add("celik", tube([(.35, 1.0, -.1), (.12, 1.64, -.1)], .008, 6)); [m.add("beyaz_lake", T(lathe([(0, 0), (.03, 0), (.045, .1), (.06, .6), (.07, .68)], 14), x, 0, z)) for x, z in ((-.6, .6), (.6, .6), (-.1, -.85))]
    m.add("beyaz_lake", T(box(.75, .1, .35, .03), y=.4, z=1.35)); m.add("celik", *[T(cyl(.015, .4, 8), x, 0, 1.35 + z) for x in (-.3, .3) for z in (-.12, .12)])
def bavul(m, mat, w, h, d, x, y, z): m.add(mat, T(box(w, h, d, .03, 3), x, y, z), *[T(box(w * .96, .01, d + .008), x, y + h * k, z) for k in (.2, .35, .5, .65, .8)]); m.add("koyu_metal", T(box(w + .004, .012, d + .012), x, y + h * .5, z), T(box(.14, .02, .03, .008), x, y + h * .5, z + d / 2 + .02))
def bagaj_arabasi(m):
    m.add("koyu_plastik", T(poly(rrect(1.1, .62, .06), .2, .24, .01))); m.add("celik", T(poly(rrect(1.14, .66, .08), .185, .225))); c = "bakir_parlak"
    for z in (-.28, .28): m.add(c, tube([(-.5, .24, z)] + [(-.5 * math.cos(t), 1.4 + .32 * math.sin(t), z * (1 - .25 * math.sin(t))) for t in np.linspace(0, math.pi, 18)] + [(.5, .24, z)], .017, 9))
    m.add(c, tube([(0, 1.72, -.21), (0, 1.72, .21)], .014, 8), T(sphere(.035, 12), 0, 1.8, 0), tube([(-.5, .9, -.28), (-.5, .9, .28)], .013, 8), tube([(.5, .9, -.28), (.5, .9, .28)], .013, 8)); [m.add("siyah_lake", T(rcyl(.08, -.02, .02, .008, 18), x, .085, z, rx=90)) for x in (-.45, .45) for z in (-.24, .24)]; bavul(m, "bej_kumas", .75, .3, .5, -.05, .24, 0); bavul(m, "celik", .6, .24, .42, -.02, .55, 0)
def bistro(m): m.add("beyaz_mermer", rcyl(.32, .69, .72, .008, 32)); m.add("pirinc", lathe([(0, 0), (.2, 0), (.2, .012), (.025, .03), (.02, .67), (.1, .69)], 24))
def teras_masa(m): m.add("koyu_plastik", rcyl(.4, .69, .72, .006, 30)); m.add("koyu_metal", lathe([(0, 0), (.24, 0), (.24, .015), (.03, .03), (.03, .69)], 20))
def teras_koltuk(m):
    top = lambda p: .76 - .12 / (1 + math.exp(-(p - 70) / 9)); m.add("hasir", shell(lambda t: .3, .3, top, lambda t: 112, .03, .03, 18, 4)); m.add("bej_kumas", T(cushion(.5, .13, .5, .3, 6), y=.34, z=.04)); legs4(m, "koyu_metal", .4, .4, .34, .014, .01, .04)
