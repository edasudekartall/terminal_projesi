"""Prosedürel, döşenebilir dokular (numpy). Kullanım: python dokular.py CIKTI_KLASORU"""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/w/tex"; os.makedirs(OUT, exist_ok=True)
N = 1024; rng = np.random.default_rng(5)
yy, xx = np.mgrid[0:N, 0:N] / N

def noise(sx=8.0, sy=8.0, beta=1.0, seed=0, n=N):
    """Döşenebilir gürültü: sx, sy = yön başına baskın frekans (tur/doku)."""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((n, n)))
    ky = np.fft.fftfreq(n) * n; kx = np.fft.fftfreq(n) * n
    q = np.sqrt((kx[None] / sx) ** 2 + (ky[:, None] / sy) ** 2)
    a = np.real(np.fft.ifft2(f * np.where(q > 0, 1 / (1 + q ** 2) ** (beta), 0))); a -= a.mean(); return a / (a.std() + 1e-9)
def mix(a, b, t): t = np.clip(t, 0, 1)[..., None]; return np.asarray(a) * (1 - t) + np.asarray(b) * t
def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def save(name, a, q=88, png=False): Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f"{OUT}/{name}." + ("png" if png else "jpg"), **({} if png else {"quality": q}))
def normal(name, h, s=2.0):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); save(name, n * .5 + .5, 90)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def warp(img, dx, dy):
    c = [(yy * N + dy) % N, (xx * N + dx) % N]
    return np.dstack([map_coordinates(img[..., i], c, order=1, mode='wrap') for i in range(3)]) if img.ndim == 3 else map_coordinates(img, c, order=1, mode='wrap')

def wood(c0, c1, c2, seed, gx=60, gy=2.0, rings=9):
    g = noise(gx, gy, 1.0, seed); fine = noise(220, 5, 1.0, seed + 1); w = noise(2.2, .8, 1.6, seed + 2)
    band = .5 + .5 * np.sin(2 * np.pi * (rings * xx * 0 + 3.2 * w + .35 * g))
    t = np.clip(.45 + .16 * g + .10 * fine + .18 * (band - .5), 0, 1)
    c = mix(c0, c1, t); return mix(c, c2, np.clip((fine - 1.1) * .5, 0, .35))
# --- meşe tavan: 16 şerit (u), damar v boyunca
base = wood(hexc('#a47f52'), hexc('#cdaa76'), hexc('#7f613c'), 11, 90, 2.2)
S = 16; si = (xx * S).astype(int); r = np.random.default_rng(3); tone = r.uniform(.84, 1.13, S); hue = r.uniform(-.018, .018, S)
roll = r.integers(0, N, S); base = np.stack([base[(np.arange(N)[:, None] + roll[si[0]][None, :]) % N, np.arange(N)[None, :], k] for k in range(3)], 2)
base = base * tone[si][..., None]; base[..., 0] += hue[si]; base[..., 2] -= hue[si]
fu = np.abs((xx * S) % 1 - .5) * 2                      # 0 orta, 1 kenar
gap = smooth(.955, .985, fu); seam = smooth(.4965, .4985, np.abs(((yy * 2) % 1) - .5))
save('mese_tavan', mix(base, hexc('#1d130a'), np.maximum(gap, seam * .55)))
h = 1 - np.maximum(smooth(.88, 1, fu), seam); normal('mese_tavan_n', gaussian_filter(h, 1.2, mode='wrap') * 1.0 + .015 * noise(120, 3, 1, 8), 1.6)
save('mese', wood(hexc('#a88055'), hexc('#cfa877'), hexc('#84603a'), 21, 70, 1.8))
save('mese_acik', wood(hexc('#c4a57f'), hexc('#dcc3a0'), hexc('#a98a64'), 22, 70, 1.8))
save('ceviz', wood(hexc('#3f2616'), hexc('#6b4429'), hexc('#24130a'), 23, 60, 1.6))
save('bakir_ahsap', wood(hexc('#7b4a26'), hexc('#a5683a'), hexc('#5a3418'), 24, 60, 1.6))
# --- parke: şaşırtmalı lamalar
def parquet(name, c0, c1, c2, seed, cols=8):
    w = wood(c0, c1, c2, seed, 90, 2.4); r = np.random.default_rng(seed); ci = (xx * cols).astype(int); off = r.random(cols)
    v = (yy * 1.0 + off[ci]) % 1; ri = (v * 2).astype(int); t = r.uniform(.86, 1.12, (cols, 2))[ci, ri]
    e = np.maximum(smooth(.965, .99, np.abs((xx * cols) % 1 - .5) * 2), smooth(.495, .499, np.abs((v * 2) % 1 - .5)))
    save(name, mix(w * t[..., None], np.array(c2) * .55, e))
parquet('parke_acik', hexc('#b08f69'), hexc('#cbab84'), hexc('#8a6a48'), 31); parquet('parke_koyu', hexc('#46301f'), hexc('#644530'), hexc('#2b1a0f'), 32); parquet('deck', hexc('#8d7257'), hexc('#ab8d6e'), hexc('#5f4a36'), 33, 10)
# --- krem mermer zemin (1 doku = 4 m), 3x3 plaka
def marble(c0, c1, vein, seed, amp=.5, vs=.5, tiles=0, joint='#b8a489'):
    a = noise(3, 3, 1.3, seed); b = noise(14, 14, 1.2, seed + 1); c = noise(60, 60, .9, seed + 2)
    t = .5 + .2 * a + .12 * b + .05 * c; img = mix(c0, c1, t)
    v = np.abs(warp(noise(3.5, 3.5, 1.5, seed + 3), 30 * b, 30 * a)); img = mix(img, vein, vs * smooth(.09, 0, v) * (.35 + .65 * (noise(4, 4, 1.4, seed + 4) > 0)))
    if tiles:
        r = np.random.default_rng(seed); k = r.uniform(.965, 1.03, (tiles, tiles))[(yy * tiles).astype(int), (xx * tiles).astype(int)]; img = img * k[..., None]
        j = np.maximum(smooth(.9935, .998, np.abs((xx * tiles) % 1 - .5) * 2), smooth(.9935, .998, np.abs((yy * tiles) % 1 - .5) * 2)); img = mix(img, hexc(joint), j * .75)
    return img
save('mermer', marble(hexc('#d9c6a8'), hexc('#eadbc2'), hexc('#c5ab86'), 41, vs=.35, tiles=3), 90)
save('mermer_kucuk', marble(hexc('#cdb99b'), hexc('#dfceb3'), hexc('#b99f7b'), 42, vs=.3, tiles=5))
save('beyaz_mermer', marble(hexc('#e6e3de'), hexc('#f6f4f0'), hexc('#8f8d8a'), 43, vs=.75))
save('yesil_mermer', marble(hexc('#0e2a22'), hexc('#1f4638'), hexc('#7fae97'), 44, vs=.45))
save('koyu_mermer', marble(hexc('#2b201b'), hexc('#4a3a31'), hexc('#b79f86'), 45, vs=.4))
save('bej_mermer', marble(hexc('#a8937c'), hexc('#c4b09a'), hexc('#e6d9c8'), 46, vs=.55))
# --- krem taş duvar (1 doku = 3 m): ince yatay damarlı traverten, paneller
t = noise(3, 60, 1.0, 51); g = noise(200, 200, .7, 52); st = mix(hexc('#cdb99c'), hexc('#e4d4ba'), .5 + .17 * t + .06 * g)
j = np.maximum(smooth(.994, .998, np.abs((xx * 2) % 1 - .5) * 2), smooth(.994, .998, np.abs((yy * 1) % 1 - .5) * 2)); save('krem_tas', mix(st, hexc('#6f5e48'), j * .8))
save('gri_siva', mix(hexc('#8b8177'), hexc('#a0968b'), .5 + .2 * noise(6, 6, 1.2, 53) + .1 * noise(120, 120, .8, 54)))
# --- koyu desen: patlıcan rengi üstüne beyaz kıvrık çizgiler (1 doku = 1,2 m)
bg = mix(hexc('#3b2a30'), hexc('#52393f'), .5 + .2 * noise(5, 5, 1.2, 61)); f1 = noise(11, 11, 2.2, 62); f2 = noise(11, 11, 2.2, 63)
grad = lambda f: np.hypot(*np.gradient(f)) + 1e-3
l = np.maximum(smooth(1.5, .5, np.abs(f1) / grad(f1)), smooth(1.5, .5, np.abs(f2) / grad(f2))) * smooth(-.4, .5, noise(9, 9, 1.6, 64))
save('koyu_desen', mix(bg, hexc('#c9b9b4'), l * .75))
# --- ışıklı yeşil cam: dikey akmalar (1 doku = 3 m)
d = noise(70, 2.2, 1.0, 71); d2 = noise(160, 5, 1.0, 72); gl = mix(hexc('#8fbfae'), hexc('#c4e4d5'), .55 + .18 * noise(3, 1, 1.4, 73) + .1 * d)
save('yesil_cam', mix(gl, hexc('#4d6f60'), np.maximum(smooth(1.0, 1.7, d + .4 * d2), 0) * .85), 90)
# --- mavi buzlu cam çizgileri (mescit kapısı)
save('mavi_cam', mix(hexc('#4f8fa6'), hexc('#122430'), smooth(.7, 1.2, d + .3 * d2)))
# --- kök ceviz
a = noise(9, 9, 1.4, 81); b = noise(9, 9, 1.4, 82); w = warp(noise(22, 22, 1.3, 83), 40 * a, 40 * b)
save('kok_ceviz', mix(mix(hexc('#2c130a'), hexc('#8a4a22'), .5 + .28 * w), hexc('#c07a3c'), np.clip(noise(40, 40, 1, 84) * .18, 0, .4)))
# --- kök desenli halı (1 doku = 3 m): hücre kenarları, değişen kalınlık
def voronoi_edges(n, seed, wob=26):
    r = np.random.default_rng(seed); p = r.random((n, 2)); q = np.concatenate([p + [i, k] for i in (-1, 0, 1) for k in (-1, 0, 1)])
    dx, dy = wob * noise(6, 6, 1.6, seed + 1) / N, wob * noise(6, 6, 1.6, seed + 2) / N
    d, _ = cKDTree(q).query(np.stack([(xx + dx).ravel(), (yy + dy).ravel()], 1), k=2); return (d[:, 1] - d[:, 0]).reshape(N, N)
e = voronoi_edges(34, 91); th = .010 + .009 * noise(4, 4, 1.4, 93); br = smooth(-1.0, -.4, noise(5, 5, 1.5, 94)); pile = .5 + .06 * noise(260, 260, .5, 95)
m = smooth(1.25, .75, e / np.clip(th, .002, 1)) * br
save('kok_hali', mix(mix(hexc('#cdbcb0'), hexc('#ded0c4'), pile), hexc('#6d5f45'), m * .92)); normal('hali_n', noise(230, 230, .6, 96) * .5 - m * 1.4, .35)
# --- süit halısı: krem zemin, mavi ve taba amorf şekiller
f = warp(noise(4.5, 6, 2.2, 101), 40 * a, 30 * b); f2 = warp(noise(4.5, 6, 2.2, 102), 30 * b, 40 * a)
c = mix(hexc('#cfc5b5'), hexc('#ddd5c7'), pile); c = mix(c, hexc('#4c7089'), smooth(.95, 1.02, f) * .95); c = mix(c, hexc('#2f4f68'), smooth(1.5, 1.6, f) * .9)
c = mix(c, hexc('#9b8468'), smooth(.16, .08, np.abs(f2 - .75)) * .95); c = mix(c, hexc('#a89579'), smooth(1.35, 1.42, f2) * .8); save('hali_suit', c)
save('hali_yesil', mix(mix(hexc('#7e8a5a'), hexc('#a8ae84'), .5 + .22 * noise(3, 3, 1.4, 111)), hexc('#c5c5a3'), .5 * smooth(.5, 1, np.sin(xx * 2 * np.pi * 60) * np.sin(yy * 2 * np.pi * 60))))
save('hali_koyu', mix(hexc('#453d38'), hexc('#5a504a'), .5 + .2 * noise(200, 200, .6, 112)))
# --- duvar kâğıdı: gri, dikey tüylü, yatay bantlar (1 doku = 3 m)
save('duvar_kagidi', mix(hexc('#8f867e'), hexc('#c6beb4'), .5 + .17 * noise(170, 8, .9, 121) + .14 * noise(2, 9, 1.3, 122)))
# --- hasır (tub koltuk), desenli kumaş, deri
wv = np.sin(xx * 2 * np.pi * 48) * np.sin(yy * 2 * np.pi * 48); save('hasir', mix(hexc('#7d6545'), hexc('#cbb48c'), .55 + .3 * wv + .1 * noise(90, 90, .8, 131))); normal('hasir_n', wv, .5)
e2 = voronoi_edges(60, 141, 10); save('gri_desen', mix(hexc('#a9a59f'), hexc('#7f7b76'), smooth(.016, .008, e2) * .9)); save('koltuk_desen', mix(hexc('#8d8f88'), hexc('#b9b4a6'), smooth(.014, .008, e2) * .9))
# --- balık pulu kabartma
R = 8; hh = np.zeros((N, N))
for row in range(R * 2 + 3):
    for off in (0,):
        cy = (row - 1) / (R * 2) ; ox = (row % 2) * .5
        fx = ((xx * R + ox) % 1 - .5) / R; fy = yy - cy; dd = np.hypot(fx, fy); inn = (dd < .5 / R * 1.12) & (fy > -0.0)
        hh = np.where(inn, .35 + dd / (.5 / R) * .65, hh)
normal('pul_n', gaussian_filter(hh, 1.5, mode='wrap'), 2.6); save('pul_desen', mix(hexc('#8d6a50'), hexc('#c0a084'), .25 + .6 * hh + .05 * noise(200, 200, .7, 151)))
# --- sanat ekranları (özgün soyut çiçekler; yazı ve logo yok)
def flowers(seed, pal, n, w, h, bgc):
    r = np.random.default_rng(seed); Y, X = np.mgrid[0:h, 0:w] / h; img = np.ones((h, w, 3)) * hexc(bgc); ar = w / h
    img = mix(img, hexc(pal[0]), .5 + .5 * np.sin(3 * X + 4 * Y + seed))
    for i in range(n):
        cx, cy, R0 = r.random() * ar, r.random(), r.uniform(.16, .48); k = r.integers(5, 9); ph = r.random() * 6.28; dx, dy = X - cx, Y - cy; d = np.hypot(dx, dy); a = np.arctan2(dy, dx)
        edge = R0 * (.45 + .55 * np.abs(np.cos(k * (a + ph + d * r.uniform(-2, 2)) / 2)) ** .7); s = smooth(edge, edge - .012, d); c0, c1 = hexc(pal[r.integers(len(pal))]), hexc(pal[r.integers(len(pal))])
        img = img * (1 - s[..., None]) + mix(c0, c1, d / R0 + .12 * np.sin(24 * a)) * s[..., None]; ln = smooth(.006, .002, np.abs(d - edge)) * .6; img = mix(img, hexc('#5a1238'), ln)
    return img
PAL = ['#ff3d8b', '#ff7a45', '#d81e5b', '#ff9d6e', '#2f4bd0', '#ffb14a', '#c73bd6', '#ff5a5f']
save('ekran_dev', flowers(7, PAL, 26, 1500, 700, '#e83a7c')); save('ekran_dikey', flowers(12, PAL + ['#27b7a5', '#4d7bff'], 16, 700, 910, '#2743b8'))
v = noise(5, 5, 1.8, 161); s = smooth(.8, 1.6, noise(40, 40, 1.1, 162) + 1.2 * np.exp(-((yy - .55 + .12 * noise(2, 2, 2, 163)) / .11) ** 2) * 1.6 - .5); save('mor_tablo', mix(mix(hexc('#0f0d14'), hexc('#241b30'), .5 + .2 * v), hexc('#a77bc0'), s))
# --- uçuş ekranı: okunmayan renkli satırlar
im = np.ones((512, 1024, 3)) * hexc('#101318'); r = np.random.default_rng(9)
for c4 in range(4):
    im[8:44, c4 * 256 + 6:c4 * 256 + 250] = hexc('#8e2f3a')
    for q in range(26):
        y0 = 54 + q * 17
        for x0, w0, cc in ((10, 34, '#cfd3d8'), (56, r.integers(50, 96), '#cfd3d8'), (166, 26, '#cfd3d8'), (204, r.integers(24, 42), ['#57c26a', '#57c26a', '#e0b04a', '#cfd3d8'][r.integers(4)])):
            im[y0:y0 + 8, c4 * 256 + x0:c4 * 256 + x0 + w0] = hexc(cc) * r.uniform(.55, .8)
save('ucus', np.dstack([gaussian_filter(im[..., k], .9) for k in range(3)]))
# --- mavi cam pano, seccade, dokuma, raf ürünleri
g = 7; cxk = np.abs((xx * g) % 1 - .5) * 2; cyk = np.abs((yy * g) % 1 - .5) * 2; ky = np.random.default_rng(4).uniform(.6, 1.25, (g, g))[(yy * g).astype(int), (xx * g).astype(int)]
save('mavi_pano', mix(mix(hexc('#0f2c78'), hexc('#2f66c4'), .5 + .25 * noise(14, 14, 1.2, 171)) * ky[..., None], hexc('#d9cbb2'), smooth(.88, .93, np.maximum(cxk, cyk))))
px = (xx * 4) % 1; py = (yy * 1) % 1; arch = (np.abs(px - .5) < .34) & (py > .12) & (py < .9) & ~((py < .34) & (np.hypot((px - .5) / .34, (py - .34) / .22) > 1))
c = mix(np.broadcast_to(hexc('#6e7f73'), (N, N, 3)), hexc('#8fa093'), .5 + .1 * noise(200, 200, .6, 181)); c = np.where(arch[..., None], c * 1.18, c * .82); save('seccade', mix(c, hexc('#d8cba9'), smooth(.47, .485, np.abs(px - .5))))
r = np.random.default_rng(8); im = np.ones((512, 512, 3)) * hexc('#caa877') * .55
for q in range(5):
    y1 = 98 + q * 100; x = 6; im[y1:y1 + 6] = hexc('#e8d2a4')
    while x < 500: w0 = r.integers(12, 40); h0 = r.integers(34, 78); im[y1 - h0:y1, x:min(x + w0, 508)] = np.clip(hexc(['#e9dcc4', '#7d2230', '#1f3f52', '#d6b06a', '#f3efe6', '#4a2a1a', '#a9c3b8'][r.integers(7)]) * r.uniform(.8, 1.15), 0, 1); x += w0 + r.integers(2, 8)
save('raf', im)
im = np.ones((512, 512, 3)) * hexc('#1a0d08')
for q in range(6):
    y1 = 78 + q * 84; im[y1:y1 + 5] = hexc('#c98a4a')
    for x in range(8, 504, 17): c0 = hexc(['#2a0c10', '#3a1410', '#142018', '#5a3a1a', '#7a1f28'][r.integers(5)]) * 1.6; im[y1 - 58:y1, x:x + 11] = c0; im[y1 - 72:y1 - 58, x + 3:x + 8] = c0 * 1.3; im[y1 - 44:y1 - 24, x + 1:x + 10] = hexc('#cbb894') * .8
save('sarap', im)
print(len(os.listdir(OUT)), 'doku')
# ------------------------------------------------------------------ çizgi tabanlı halılar ve döşeme (fotoğraflara daha yakın)
import math, random
from PIL import ImageDraw
def strokes(lines, n=2048):
    im = Image.new("L", (n, n), 0); d = ImageDraw.Draw(im)
    for pts, w0, w1 in lines:
        m = len(pts)
        for i, (x, y) in enumerate(pts):
            w = (w0 + (w1 - w0) * i / max(1, m - 1)) * n / 2 * min(1, .25 + i / 60)
            for ox in (-1, 0, 1):
                for oy in (-1, 0, 1):
                    X, Y = (x + ox) * n, (y + oy) * n
                    if -w < X < n + w and -w < Y < n + w: d.ellipse([X - w, Y - w, X + w, Y + w], fill=255)
    return np.asarray(im.resize((N, N), Image.LANCZOS)) / 255
def roots(seed, starts=9):
    r = random.Random(seed); out = []
    def grow(x, y, a, w, L, dep):
        pts = []; n = int(L / .002); k = r.uniform(-.9, .9)
        for i in range(n):
            if i % 45 == 0: k = r.uniform(-7, 7)
            a += k * .002 + r.gauss(0, .012); x += math.cos(a) * .002; y += math.sin(a) * .002; pts.append((x, y))
            if dep < 4 and i > 25 and r.random() < (.017 if dep else .013): s = r.choice((-1, 1)); grow(x, y, a + s * r.uniform(.5, 1.15), w * (1 - i / n * .5) * r.uniform(.5, .75), L * r.uniform(.35, .7), dep + 1)
        out.append((pts, w, w * .28))
    for i in range(starts): grow(r.random(), r.random(), r.uniform(0, 6.3), r.uniform(.022, .032), r.uniform(.45, .8), 0)
    return strokes(out)
m = roots(12, 12); pile = .5 + .12 * noise(260, 260, .5, 97) + .1 * noise(6, 6, 1.4, 98)
save('kok_hali', mix(mix(hexc('#c9b7a6'), hexc('#dccdbd'), pile), hexc('#6f6040') * (.94 + .06 * noise(200, 200, .5, 99))[..., None], m * .93)); normal('hali_n', noise(230, 230, .6, 96) * .5 - m * 1.4, .35)
def flow(seed, count, w, L, sp):
    r = random.Random(seed); A = noise(1.3, 1.3, 1.7, seed + 200); out = []
    for i in range(count):
        x, y = r.random(), r.random(); pts = []; n = int(r.uniform(*L) / .003); o = r.uniform(-.35, .35); s = r.choice((-1, 1))
        for k in range(n):
            a = .75 + 1.0 * A[int(y * N) % N, int(x * N) % N] + o + .5 * math.sin(k * .025 + i); x += s * math.cos(a) * .003; y += s * math.sin(a) * .003; pts.append((x, y))
        W = r.uniform(*w); q = [(pts[:n // 2][::-1], W, W * sp), (pts[n // 2:], W, W * sp)]; out += q
    return out
base = mix(hexc('#d5cdbd'), hexc('#e6e0d3'), .5 + .15 * noise(250, 250, .5, 151))
bl, bm, tp = flow(3, 24, (.055, .11), (.2, .38), .14), flow(8, 16, (.04, .08), (.16, .3), .1), flow(5, 40, (.014, .032), (.25, .6), .25)
Mb, Mm, Mt = strokes(bl), strokes(bm), strokes(tp); out = np.clip(strokes([(p, a + .014, b + .014) for p, a, b in bl]) - Mb, 0, 1)
v = .5 + .22 * noise(5, 5, 1.2, 152); c = mix(base, hexc('#a39582'), out * .9); c = mix(c, mix(hexc('#1f4a68'), hexc('#5f90ab'), v)[...], Mb * .95); c = mix(c, mix(hexc('#7f9fae'), hexc('#a9bfc6'), v), Mm * .75 * (1 - Mb)); c = mix(c, hexc('#97866e'), Mt * .95)
save('hali_suit', c * (.97 + .03 * noise(260, 260, .5, 153))[..., None])
wv = np.sin(xx * 2 * np.pi * 24 + 1.2 * np.sin(yy * 2 * np.pi * 12)) * np.sin(yy * 2 * np.pi * 24); g = noise(5, 5, 1, 131)
save('hasir', mix(hexc('#6e5230'), hexc('#d9bd87'), .56 + .42 * wv + .1 * noise(60, 60, .8, 132) + .05 * g)); normal('hasir_n', gaussian_filter(wv, 2, mode='wrap'), 2.2)
G = 6; ix, iy = (xx * G).astype(int), (yy * G).astype(int); fx, fy = (xx * G) % 1, (yy * G) % 1; r = np.random.default_rng(7); t = r.integers(0, 2, (G, G))[iy, ix]; fx2 = np.where(t, 1 - fx, fx)
d = np.minimum(np.abs(np.hypot(fx2, fy) - .5), np.abs(np.hypot(1 - fx2, 1 - fy) - .5)); save('koltuk_desen', mix(hexc('#8c8e88'), hexc('#bdb8aa'), smooth(.135, .115, d) * .9))

# --- bakır çatı: dikey şerit + şaşırtmalı enine derz, hafif renk oynaması
S = 8; si = (xx * S).astype(int); r = np.random.default_rng(31); off = r.uniform(0, 1, S)[si]; yv = (yy * 8 + off) % 8; pi = yv.astype(int); ton = r.uniform(.86, 1.12, (S, 8))[si, pi]
c = mix(hexc('#8c4f30'), hexc('#b57247'), .5 + .13 * noise(5, 5, 1.2, 160) + .05 * noise(120, 120, .7, 161)) * ton[..., None]; e = np.maximum(smooth(.965, .99, np.abs((xx * S) % 1 - .5) * 2), smooth(.975, .992, np.abs(yv % 1 - .5) * 2)); save('bakir_cati', mix(c, hexc('#3c2114'), e * .85))

# --- restoran ekranı: koyu zeminde sıcak ışık daireleri (yazısız)
r = np.random.default_rng(44); h, w = 700, 1500; Y, X = np.mgrid[0:h, 0:w] / h; im = mix(np.ones((h, w, 3)) * hexc('#150f1c'), hexc('#3a2030'), .5 + .5 * np.sin(2.2 * X + 1.4 * Y))
for i in range(70):
    cx, cy, q = r.random() * w / h, r.random() ** .7, r.uniform(.02, .15); d = np.hypot(X - cx, Y - cy); s_ = smooth(q, q - .012, d) * r.uniform(.12, .5) * (.7 + .5 * d / q); im = im + s_[..., None] * hexc(['#e8a25a', '#c96f3b', '#f1cf92', '#a5597f', '#6d5aa8'][r.integers(5)]) * .8
save('ekran_dev', im)
