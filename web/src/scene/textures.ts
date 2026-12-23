import * as THREE from 'three'

// Kodla üretilen dokular. Harici görsel dosyası yok; hepsi tarayıcıda çizilir.

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Döşenebilir değer gürültüsü (periyot p hücre). */
function makeNoise(seed: number, p: number) {
  const r = rng(seed)
  const g = new Float32Array(p * p)
  for (let i = 0; i < g.length; i++) g[i] = r()
  const at = (x: number, y: number) => g[(((y % p) + p) % p) * p + (((x % p) + p) % p)]
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y)
    const xf = x - xi, yf = y - yi
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
}

function fbm(n: (x: number, y: number) => number, x: number, y: number, oct: number) {
  let s = 0, a = 0.5, f = 1, t = 0
  for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f); t += a; a *= 0.5; f *= 2 }
  return s / t
}

function canvas(size: number) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return [c, c.getContext('2d')!] as const
}

function toTexture(c: HTMLCanvasElement, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat, repeat)
  t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

function pixelTexture(size: number, fn: (u: number, v: number) => [number, number, number], repeat = 1, srgb = true) {
  const [c, g] = canvas(size)
  const img = g.createImageData(size, size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, gg, b] = fn(x / size, y / size)
    const i = (y * size + x) * 4
    img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return toTexture(c, repeat, srgb)
}

const cache = new Map<string, THREE.Texture>()
function memo(key: string, make: () => THREE.Texture) {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key)!
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

/** Krem mermer: yumuşak damarlar, sıcak ton. 1 tekrar = 4 m. */
export const marbleTexture = () => memo('marble', () => {
  const n = makeNoise(11, 16), n2 = makeNoise(29, 64)
  return pixelTexture(1024, (u, v) => {
    const t = fbm(n, u * 16, v * 16, 5)
    const vein = Math.abs(Math.sin((u * 6 + v * 2.2 + t * 4.2) * Math.PI))
    const fine = Math.abs(Math.sin((u * 3 - v * 9 + fbm(n, u * 16 + 7, v * 16, 4) * 6) * Math.PI))
    const d = Math.pow(1 - vein, 14) * 0.55 + Math.pow(1 - fine, 30) * 0.3
    const cloud = fbm(n2, u * 64, v * 64, 3)
    const wave = 0.5 + 0.5 * Math.sin((v * 5 + Math.sin(u * Math.PI * 4 + t * 2) * 0.35 + t * 0.6) * Math.PI * 2)
    const base = 0.9 + cloud * 0.05 - Math.pow(wave, 3) * 0.09
    return [
      255 * clamp01(base * 0.93 - d * 0.2),
      255 * clamp01(base * 0.85 - d * 0.24),
      255 * clamp01(base * 0.72 - d * 0.26),
    ]
  })
})

/** Sade krem mermer (giriş ve bekleme): çok hafif bulut ve ince damar, büyük levha derzleri. 1 tekrar = 4 m. */
export const marblePlainTexture = () => memo('marblePlain', () => {
  const n = makeNoise(13, 16), n2 = makeNoise(31, 64)
  return pixelTexture(1024, (u, v) => {
    const t = fbm(n, u * 16, v * 16, 5)
    const fine = Math.abs(Math.sin((u * 2 - v * 5 + t * 5) * Math.PI))
    const d = Math.pow(1 - fine, 40) * 0.25
    const cloud = fbm(n2, u * 64, v * 64, 3)
    const joint = (Math.min(u % 0.5, 0.5 - (u % 0.5)) < 0.0012 || Math.min(v % 0.5, 0.5 - (v % 0.5)) < 0.0012) ? 0.93 : 1
    const base = (0.93 + cloud * 0.04 + t * 0.02) * joint
    return [255 * clamp01(base * 0.95 - d * 0.2), 255 * clamp01(base * 0.9 - d * 0.22), 255 * clamp01(base * 0.81 - d * 0.24)]
  })
})

export const marbleRoughness = () => memo('marbleR', () => {
  const n = makeNoise(5, 32)
  return pixelTexture(256, (u, v) => {
    const r = 70 + fbm(n, u * 32, v * 32, 3) * 40
    return [r, r, r]
  }, 1, false)
})

/** Bukle kumaş kabartma haritası (küçük ilmekler). */
export const boucleBump = () => memo('boucle', () => {
  const n = makeNoise(3, 128), r = rng(4)
  const [c, g] = canvas(512)
  const img = g.createImageData(512, 512)
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const val = 120 + fbm(n, (x / 512) * 128, (y / 512) * 128, 2) * 90
    const i = (y * 512 + x) * 4
    img.data[i] = img.data[i + 1] = img.data[i + 2] = val; img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  g.globalAlpha = 0.5
  for (let k = 0; k < 2600; k++) {
    const x = r() * 512, y = r() * 512, s = 1.5 + r() * 2.5
    g.strokeStyle = r() > 0.5 ? '#fff' : '#555'
    g.lineWidth = 1.2
    g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.stroke()
  }
  return toTexture(c, 1, false)
})

/** Kadife benzeri ince doku (yeşil tabureler). */
export const velvetBump = () => memo('velvet', () => {
  const n = makeNoise(8, 128)
  return pixelTexture(256, (u, v) => {
    const s = 128 + (fbm(n, u * 128, v * 128, 2) - 0.5) * 60
    return [s, s, s]
  }, 1, false)
})

/** Beyaz taş panel: hafif damarlı, panel derzli. 1 tekrar = 2,4 m × 2,4 m. */
export const stonePanelTexture = () => memo('stone', () => {
  const n = makeNoise(17, 16)
  const [c, g] = canvas(1024)
  const img = g.createImageData(1024, 1024)
  for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) {
    const u = x / 1024, v = y / 1024
    const t = fbm(n, u * 16, v * 16, 4)
    const vein = Math.pow(1 - Math.abs(Math.sin((u * 2 + v * 5 + t * 3) * Math.PI)), 20) * 0.12
    const b = 0.93 + t * 0.04 - vein
    const i = (y * 1024 + x) * 4
    img.data[i] = 255 * clamp01(b * 0.985); img.data[i + 1] = 255 * clamp01(b * 0.965); img.data[i + 2] = 255 * clamp01(b * 0.93); img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  g.strokeStyle = 'rgba(120,108,92,0.55)'
  g.lineWidth = 3
  for (const p of [0, 512]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 1024); g.stroke() }
  for (const p of [0, 341, 682]) { g.beginPath(); g.moveTo(0, p); g.lineTo(1024, p); g.stroke() }
  return toTexture(c)
})

/** Arkadan aydınlatmalı oniks/buzlu cam paneli. */
export const onyxTexture = () => memo('onyx', () => {
  const n = makeNoise(41, 8), n2 = makeNoise(43, 32)
  return pixelTexture(512, (u, v) => {
    const t = fbm(n, u * 8, v * 8, 4)
    const vein = Math.pow(1 - Math.abs(Math.sin((v * 2.2 + u * 0.6 + t * 1.6) * Math.PI)), 10) * 0.05
    const cloud = fbm(n2, u * 32, v * 32, 2) * 0.04
    const glow = 0.94 + 0.06 * Math.sin(v * Math.PI)
    const joint = Math.min(Math.abs(u - 0.5), u, 1 - u) < 0.003 ? 0.82 : 1
    const k = (glow - vein - cloud) * joint
    return [255 * 0.86 * k, 255 * 0.97 * k, 255 * 0.93 * k]
  })
})

/** Bal tonlu meşe çıtalar: düşey çıtalar, aralarında koyu derz. 1 tekrar = 2,4 m, 16 çıta. */
export const woodSlatTexture = () => memo('woodSlat', () => {
  const n = makeNoise(61, 64), n2 = makeNoise(67, 16), r = rng(71)
  const slats = 16
  const tones = Array.from({ length: slats }, () => 0.9 + r() * 0.16)
  return pixelTexture(1024, (u, v) => {
    const si = Math.floor(u * slats), su = u * slats - si
    const gap = su < 0.06 ? 0.35 : su > 0.94 ? 0.6 : 1
    const grain = fbm(n, u * 64 + si * 3.1, v * 4, 4)
    const lines = 0.5 + 0.5 * Math.sin((u * slats * 9 + grain * 6 + fbm(n2, u * 16, v * 16, 3) * 3) * Math.PI)
    const t = tones[si] * (0.86 + lines * 0.14) * gap
    return [255 * clamp01(0.8 * t), 255 * clamp01(0.56 * t), 255 * clamp01(0.32 * t)]
  })
})

/** Tavan ahşabı: ışınsal tahtalar ve koyu noktalar (video 00:31–00:38). 1 tekrar = 3 m. */
export const woodCeilingTexture = () => memo('woodCeil', () => {
  const n = makeNoise(81, 64), r = rng(83)
  const boards = 10
  const tones = Array.from({ length: boards }, () => 0.88 + r() * 0.18)
  const [c, g] = canvas(1024)
  const img = g.createImageData(1024, 1024)
  for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) {
    const u = x / 1024, v = y / 1024
    const bi = Math.floor(v * boards), bv = v * boards - bi
    const gap = bv < 0.04 ? 0.45 : 1
    const grain = 0.5 + 0.5 * Math.sin((v * boards * 7 + fbm(n, u * 8, v * 64, 4) * 5) * Math.PI)
    const t = tones[bi] * (0.88 + grain * 0.12) * gap
    const i = (y * 1024 + x) * 4
    img.data[i] = 255 * clamp01(0.84 * t); img.data[i + 1] = 255 * clamp01(0.6 * t); img.data[i + 2] = 255 * clamp01(0.33 * t); img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  g.fillStyle = 'rgba(40,24,12,0.8)'
  for (let k = 0; k < 60; k++) { g.beginPath(); g.arc(r() * 1024, r() * 1024, 3, 0, Math.PI * 2); g.fill() }
  return toTexture(c)
})

/** Organik halı: krem zemin üzerinde zeytin yeşili çatlak desen (Voronoi kenarları). */
export const rugTexture = () => memo('rug', () => {
  const size = 1024, cells = 9, r = rng(23)
  const pts: [number, number][] = []
  for (let gy = 0; gy < cells; gy++) for (let gx = 0; gx < cells; gx++)
    pts.push([(gx + 0.15 + r() * 0.7) / cells, (gy + 0.15 + r() * 0.7) / cells])
  const n = makeNoise(9, 32)
  return pixelTexture(size, (u, v) => {
    const wu = u + (fbm(n, u * 32, v * 32, 3) - 0.5) * 0.03
    const wv = v + (fbm(n, u * 32 + 5, v * 32, 3) - 0.5) * 0.03
    let d1 = 9, d2 = 9
    const cx = Math.floor(wu * cells), cy = Math.floor(wv * cells)
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const gx = ((cx + ox) % cells + cells) % cells, gy = ((cy + oy) % cells + cells) % cells
      const p = pts[gy * cells + gx]
      const dx = wu - (p[0] + (cx + ox - gx) / cells)
      const dy = wv - (p[1] + (cy + oy - gy) / cells)
      const d = Math.hypot(dx, dy)
      if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d
    }
    const e = d2 - d1
    const line = 1 - clamp01((e - 0.004) / 0.01)
    const fiber = fbm(n, u * 256, v * 256, 1) * 0.06
    const base = [0.93 - fiber, 0.91 - fiber, 0.84 - fiber]
    const green = [0.42, 0.45, 0.28]
    return [255 * mix(base[0], green[0], line), 255 * mix(base[1], green[1], line), 255 * mix(base[2], green[2], line)]
  })
})

/** Deniz temalı soyut tablo. */
export const paintingTexture = () => memo('painting', () => {
  const [c, g] = canvas(512)
  const r = rng(77)
  const grad = g.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, '#1d6f86'); grad.addColorStop(0.5, '#2f9aa8'); grad.addColorStop(1, '#0f4c63')
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512)
  for (let k = 0; k < 900; k++) {
    const x = r() * 512, y = r() * 512, w = 10 + r() * 40
    g.strokeStyle = `rgba(${200 + r() * 55},${235 + r() * 20},${240},${0.15 + r() * 0.5})`
    g.lineWidth = 1 + r() * 3
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 4 - r() * 6, x + w, y); g.stroke()
  }
  return toTexture(c)
})

/** Yaprak (alfa kanallı). */
export const leafTexture = (tone: 'yesil' | 'zeytin') => memo('leaf' + tone, () => {
  const [c, g] = canvas(256)
  g.clearRect(0, 0, 256, 256)
  const col = tone === 'yesil' ? ['#2f5a2a', '#4f8240'] : ['#5d6b4a', '#93a07c']
  const grad = g.createLinearGradient(0, 256, 0, 0)
  grad.addColorStop(0, col[0]); grad.addColorStop(1, col[1])
  g.fillStyle = grad
  g.beginPath()
  g.moveTo(128, 250)
  g.bezierCurveTo(30, 180, 50, 50, 128, 6)
  g.bezierCurveTo(206, 50, 226, 180, 128, 250)
  g.fill()
  g.strokeStyle = 'rgba(220,235,190,0.35)'; g.lineWidth = 3
  g.beginPath(); g.moveTo(128, 248); g.lineTo(128, 14); g.stroke()
  const t = toTexture(c)
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
})

/** Duvar ekranı görüntüsü. */
export const screenTexture = () => memo('screen', () => {
  const [c, g] = canvas(512)
  const grad = g.createLinearGradient(0, 0, 512, 300)
  grad.addColorStop(0, '#7a1f8f'); grad.addColorStop(0.55, '#d0349b'); grad.addColorStop(1, '#3b2a9b')
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512)
  const t = toTexture(c)
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
})

/** Çiçek yaprağı (alfa kanallı, beş yapraklı). */
export const petalTexture = (tone: 'beyaz' | 'pembe' | 'sari') => memo('petal' + tone, () => {
  const [c, g] = canvas(128)
  g.clearRect(0, 0, 128, 128)
  const base = tone === 'beyaz' ? ['#ffffff', '#efe8f0'] : tone === 'sari' ? ['#ffe14a', '#e8a612'] : ['#f6d3d6', '#e7a9b3']
  const petals = tone === 'sari' ? 14 : 5
  for (let k = 0; k < petals; k++) {
    g.save(); g.translate(64, 64); g.rotate((k / petals) * Math.PI * 2)
    const grad = g.createLinearGradient(0, 0, 0, -58)
    grad.addColorStop(0, base[1]); grad.addColorStop(1, base[0])
    g.fillStyle = grad
    g.beginPath(); g.ellipse(0, -30, tone === 'sari' ? 9 : 20, 30, 0, 0, Math.PI * 2); g.fill()
    g.restore()
  }
  g.fillStyle = tone === 'beyaz' ? '#d9b44a' : tone === 'sari' ? '#c98a0a' : '#c0485f'
  g.beginPath(); g.arc(64, 64, 8, 0, Math.PI * 2); g.fill()
  const t = toTexture(c)
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
})

/** Koyu kahve üst duvar: ince yıldız noktaları ve çizgiler (sunum s.10). */
export const starWallTexture = () => memo('starWall', () => {
  const [c, g] = canvas(1024)
  const r = rng(91)
  g.fillStyle = '#3b2a20'; g.fillRect(0, 0, 1024, 1024)
  const n = makeNoise(93, 16)
  const img = g.getImageData(0, 0, 1024, 1024)
  for (let y = 0; y < 1024; y += 1) for (let x = 0; x < 1024; x += 1) {
    const k = 0.9 + fbm(n, (x / 1024) * 16, (y / 1024) * 16, 3) * 0.2
    const i = (y * 1024 + x) * 4
    img.data[i] *= k; img.data[i + 1] *= k; img.data[i + 2] *= k
  }
  g.putImageData(img, 0, 0)
  g.strokeStyle = 'rgba(230,200,160,0.12)'; g.lineWidth = 1
  for (let k = 0; k < 60; k++) { g.beginPath(); g.moveTo(r() * 1024, r() * 1024); g.lineTo(r() * 1024, r() * 1024); g.stroke() }
  for (let k = 0; k < 420; k++) {
    const x = r() * 1024, y = r() * 1024, s = 1 + r() * 2.2
    g.fillStyle = `rgba(255,230,190,${0.35 + r() * 0.5})`
    g.beginPath()
    for (let j = 0; j < 8; j++) { const a = (j / 8) * Math.PI * 2, rr = j % 2 ? s * 0.4 : s * 1.6; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) }
    g.fill()
  }
  return toTexture(c)
})

/** Mavi mermer desenli soyut tablo (sunum s.10). */
export const bluePaintingTexture = () => memo('bluePainting', () => {
  const n = makeNoise(97, 8)
  return pixelTexture(512, (u, v) => {
    const t = fbm(n, u * 8, v * 8, 5)
    const vein = Math.pow(1 - Math.abs(Math.sin((u * 3 + t * 5) * Math.PI)), 14)
    const b = 0.25 + t * 0.35
    return [255 * clamp01(b * 0.25 + vein * 0.85), 255 * clamp01(b * 0.45 + vein * 0.9), 255 * clamp01(b * 1.2 + vein * 0.95)]
  })
})

/** Kök ceviz kaplama (gerçek fotoğraftaki banko ön yüzü): girdaplı damar, 1 tekrar = 1,2 m. */
export const burlTexture = () => memo('burl', () => {
  const n = makeNoise(91, 4), n2 = makeNoise(93, 8), n3 = makeNoise(97, 32)
  return pixelTexture(1024, (u, v) => {
    const w = fbm(n, u * 4, v * 4, 3)
    const sw = fbm(n2, u * 8 + w * 3, v * 8 + w * 3, 4)
    const ring = 0.5 + 0.5 * Math.sin((sw * 14 + w * 6) * Math.PI)
    const fine = fbm(n3, u * 32 + sw * 4, v * 32, 2)
    const eye = Math.pow(Math.max(0, fbm(n3, u * 32, v * 32 + 7, 2) - 0.55) * 2.2, 2)
    const k = Math.min(1, Math.max(0, 0.35 + ring * 0.45 + fine * 0.2 - eye * 0.6))
    return [mix(58, 176, k), mix(26, 92, k), mix(14, 52, k)]
  })
})

/** Yeşil ışıklı buzlu cam: dikey buzlanma, yumuşak dalga. */
export const greenGlassTexture = () => memo('greenGlass', () => {
  const n = makeNoise(101, 16)
  return pixelTexture(512, (u, v) => {
    const t = fbm(n, u * 16, v * 4, 3)
    const streak = 0.92 + 0.08 * Math.sin((u * 26 + t * 2) * Math.PI)
    const joint = Math.min(Math.abs(u - 0.5), u, 1 - u) < 0.004 ? 0.75 : 1
    const k = streak * (0.9 + t * 0.1) * joint
    return [255 * 0.70 * k, 255 * 0.86 * k, 255 * 0.72 * k]
  })
})

/** Yuvarlak yeşil halı: merkezden dalgalanan halkalar. */
export const greenRugTexture = () => memo('greenRug', () => {
  const n = makeNoise(111, 32), n2 = makeNoise(113, 128)
  return pixelTexture(1024, (u, v) => {
    const dx = u - 0.5, dy = v - 0.5, r = Math.sqrt(dx * dx + dy * dy)
    const t = fbm(n, u * 32, v * 32, 3)
    const ring = 0.5 + 0.5 * Math.sin((r * 22 + t * 2.5) * Math.PI)
    const pile = fbm(n2, u * 128, v * 128, 2)
    const edge = r > 0.47 ? 0.72 : 1
    const k = (0.7 + ring * 0.22 + pile * 0.12) * edge
    return [mix(40, 120, k * 0.8), mix(62, 150, k * 0.85), mix(44, 112, k * 0.75)]
  }, 1)
})

/** Süit halısı: krem zemin üstünde mavi ve vizon soyut lekeler. */
export const suiteRugTexture = () => memo('suiteRug', () => {
  const n = makeNoise(121, 8), n2 = makeNoise(123, 64)
  return pixelTexture(1024, (u, v) => {
    const a = fbm(n, u * 8, v * 8, 4), b = fbm(n, u * 8 + 31, v * 8 + 17, 4)
    const pile = fbm(n2, u * 64, v * 64, 2)
    let c: [number, number, number] = [232, 224, 210]
    const blue = Math.max(0, Math.min(1, (a - 0.6) * 9)), taupe = Math.max(0, Math.min(1, (b - 0.6) * 9))
    c = [mix(c[0], 64, blue), mix(c[1], 92, blue), mix(c[2], 138, blue)]
    c = [mix(c[0], 150, taupe * (1 - blue)), mix(c[1], 132, taupe * (1 - blue)), mix(c[2], 116, taupe * (1 - blue))]
    const k = 0.92 + pile * 0.1
    return [c[0] * k, c[1] * k, c[2] * k]
  })
})

/** Mescit halısı: koyu yeşil zeminde sıra sıra kemer motifli seccade bölmeleri. 1 tekrar = 1 bölme. */
export const prayerRugTexture = () => memo('prayerRug', () => {
  const n2 = makeNoise(131, 64)
  return pixelTexture(512, (u, v) => {
    const pile = fbm(n2, u * 64, v * 64, 2)
    const ux = Math.abs(u - 0.5) * 2
    const arch = v < 0.25 ? (ux < Math.sqrt(Math.max(0, 1 - Math.pow((0.25 - v) / 0.17, 2))) * 0.72 ? 1 : 0) : (ux < 0.72 ? 1 : 0)
    const border = (u < 0.06 || u > 0.94 || v < 0.04 || v > 0.96) ? 1 : 0
    const inner = arch && !border
    const line = Math.abs(ux - 0.72) < 0.02 && v > 0.08 ? 1 : 0
    let c: [number, number, number] = inner ? [34, 88, 62] : [96, 30, 34]
    if (line || border) c = [196, 160, 92]
    const k = 0.88 + pile * 0.16
    return [c[0] * k, c[1] * k, c[2] * k]
  })
})

/** Mavi cam mozaik: küçük kareler, tonlar karışık. */
export const mosaicTexture = () => memo('mosaic', () => {
  const r = rng(141)
  const N = 40
  const cells = Array.from({ length: N * N }, () => r())
  return pixelTexture(512, (u, v) => {
    const i = Math.floor(u * N), j = Math.floor(v * N)
    const fu = u * N - i, fv = v * N - j
    const grout = fu < 0.08 || fv < 0.08
    const t = cells[j * N + i]
    const swirl = 0.5 + 0.5 * Math.sin((u * 3 + v * 2 + Math.sin(v * 6) * 0.4) * Math.PI * 2)
    if (grout) return [210, 214, 216]
    return [mix(20, 90, t * 0.6 + swirl * 0.3), mix(70, 170, t * 0.5 + swirl * 0.4), mix(130, 220, t * 0.4 + swirl * 0.5)]
  })
})

/** Gümüş gri dokulu duvar kağıdı (süit): dikey kumaş lifleri. 1 tekrar = 1,5 m. */
export const wallpaperTexture = () => memo('wallpaper', () => {
  const n = makeNoise(151, 128), n2 = makeNoise(153, 16)
  return pixelTexture(512, (u, v) => {
    const fib = fbm(n, u * 128, v * 8, 2), cloud = fbm(n2, u * 16, v * 16, 3)
    const k = 0.8 + fib * 0.14 + cloud * 0.08
    return [196 * k, 192 * k, 186 * k]
  })
})

/** Restoran halısı: krem zemin, vizon organik dallanma deseni. 1 tekrar = 3 m. */
export const restaurantCarpetTexture = () => memo('restCarpet', () => {
  const n = makeNoise(161, 8), n2 = makeNoise(163, 128)
  return pixelTexture(1024, (u, v) => {
    const t = fbm(n, u * 8, v * 8, 4)
    const line = Math.abs(Math.sin((t * 7 + u * 1.5) * Math.PI))
    const vein = Math.pow(1 - line, 18)
    const pile = fbm(n2, u * 128, v * 128, 2)
    const k = 0.92 + pile * 0.1
    return [mix(228, 150, vein) * k, mix(218, 128, vein) * k, mix(200, 104, vein) * k]
  })
})

/** Renkli soyut çiçek sanat ekranı (yazısız). */
export const artScreenTexture = () => memo('artScreen', () => {
  const [c, g] = canvas(1024)
  const grad = g.createLinearGradient(0, 0, 1024, 1024)
  grad.addColorStop(0, '#ff3d8b'); grad.addColorStop(0.5, '#ff8a3d'); grad.addColorStop(1, '#7a3dff')
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 1024)
  const r = rng(171)
  const cols = ['#ffd23f', '#3dd6ff', '#ff4fa3', '#7cff6b', '#ffffff', '#ff6a3d', '#5a3dff']
  for (let k = 0; k < 26; k++) {
    const x = r() * 1024, y = r() * 1024, R = 60 + r() * 160, petals = 5 + Math.floor(r() * 4)
    g.save(); g.translate(x, y); g.rotate(r() * Math.PI)
    g.globalAlpha = 0.75
    g.fillStyle = cols[k % cols.length]
    for (let p = 0; p < petals; p++) { g.rotate((Math.PI * 2) / petals); g.beginPath(); g.ellipse(0, -R * 0.5, R * 0.22, R * 0.5, 0, 0, Math.PI * 2); g.fill() }
    g.globalAlpha = 1; g.fillStyle = cols[(k + 3) % cols.length]; g.beginPath(); g.arc(0, 0, R * 0.14, 0, Math.PI * 2); g.fill()
    g.restore()
  }
  return toTexture(c, 1)
})
