import * as THREE from 'three'

/** Kabuk altındaki ahşap tavan: bir panel = bir UV birimi. Radyal derzler, ince eş merkezli çizgi,
 * damar dokusu ve seyrek koyu delikler (video kareleri 00:31–00:38). */
function woodCeilingTexture() {
  const N = 4
  const S = 512
  const c = document.createElement('canvas')
  c.width = c.height = S
  const ctx = c.getContext('2d')!
  const s = S / N
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const v = rnd() * 18
      ctx.fillStyle = `rgb(${206 - v},${150 - v},${86 - v * 0.6})`
      ctx.fillRect(i * s, j * s, s, s)
      for (let k = 0; k < 40; k++) {
        ctx.fillStyle = `rgba(${120 + rnd() * 40},${70 + rnd() * 30},${30},${0.06 + rnd() * 0.08})`
        const y = j * s + rnd() * s
        ctx.fillRect(i * s, y, s, 1 + rnd() * 2)
      }
      if (rnd() < 0.18) {
        ctx.fillStyle = 'rgba(45,25,12,0.9)'
        ctx.beginPath()
        ctx.arc(i * s + s * (0.3 + rnd() * 0.4), j * s + s * (0.3 + rnd() * 0.4), 3.2, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  ctx.fillStyle = 'rgba(70,40,18,0.75)'
  for (let k = 0; k < S; k += s) ctx.fillRect(k, 0, 2.5, S)
  ctx.fillStyle = 'rgba(70,40,18,0.25)'
  for (let k = 0; k < S; k += s) ctx.fillRect(0, k, S, 1.2)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / N, 1 / N)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Dış kabuktaki bakır panel: tek panel = bir UV birimi. Ton farkları, kenar derzi ve hafif patina. */
function copperPanelTexture() {
  const N = 8
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')!
  const s = 512 / N
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const v = 228 + rnd() * 27
      const g = ctx.createLinearGradient(i * s, j * s, (i + 1) * s, (j + 1) * s)
      g.addColorStop(0, `rgb(${v},${v - 4},${v - 8})`)
      g.addColorStop(1, `rgb(${v - 12},${v - 16},${v - 20})`)
      ctx.fillStyle = g
      ctx.fillRect(i * s, j * s, s, s)
    }
  ctx.strokeStyle = 'rgba(60,30,15,0.75)'
  ctx.lineWidth = 2.2
  for (let k = 0; k <= 512; k += s) {
    ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, 512); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(512, k); ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(255,235,215,0.35)'
  ctx.lineWidth = 1
  for (let k = 2; k <= 512; k += s) {
    ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, 512); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(512, k); ctx.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / N, 1 / N)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Krem terrazzo ve nokta desenli zemin (s.5–6). */
function terrazzoTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#efe9dd'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(${150 + Math.random() * 60},${130 + Math.random() * 50},${110 + Math.random() * 40},0.35)`
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5)
  }
  ctx.fillStyle = 'rgba(140,105,75,0.7)'
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++) {
      const x = col * 64 + 32 + Math.sin(row * 1.3) * 18
      const y = row * 64 + 32
      ctx.beginPath()
      ctx.arc(x, y, 6, 0, Math.PI * 2)
      ctx.fill()
    }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(16, 16)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Gürültülü yüzey dokusu (çim, asfalt, taş). */
function noiseTexture(base: [number, number, number], spread: number, repeat: number, speck = 0) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(256, 256)
  let seed = 3
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 256 * 256; i++) {
    const n = (rnd() - 0.5) * spread
    const sp = speck && rnd() < speck ? 40 : 0
    img.data[i * 4] = base[0] + n + sp
    img.data[i * 4 + 1] = base[1] + n + sp
    img.data[i * 4 + 2] = base[2] + n * 0.8 + sp
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat, repeat)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function signTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 192
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#7a3f22'
  ctx.fillRect(0, 0, 512, 192)
  // yazısız tabela: yalnızca ince kenar çizgisi
  ctx.strokeStyle = '#5e2f18'
  ctx.lineWidth = 6
  ctx.strokeRect(14, 14, 484, 164)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

let cache: ReturnType<typeof build> | null = null

function build() {
  return {
    copper: new THREE.MeshPhysicalMaterial({
      color: '#b9683a', map: copperPanelTexture(), metalness: 0.5, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 0.8,
      side: THREE.DoubleSide,
    }),
    copperSoffit: new THREE.MeshStandardMaterial({ color: '#c47e52', map: copperPanelTexture(), metalness: 0.35, roughness: 0.55 }),
    copperEdge: new THREE.MeshStandardMaterial({ color: '#cf8a5c', metalness: 0.45, roughness: 0.4, side: THREE.DoubleSide }),
    woodCeiling: new THREE.MeshStandardMaterial({ map: woodCeilingTexture(), roughness: 0.6 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#22383b', metalness: 0.15, roughness: 0.04, envMapIntensity: 1.8, reflectivity: 0.9,
      transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false,
    }),
    railGlass: new THREE.MeshPhysicalMaterial({
      color: '#dfe8e6', roughness: 0.05, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false,
    }),
    mullion: new THREE.MeshStandardMaterial({ color: '#3a3d3f', metalness: 0.7, roughness: 0.35 }),
    terrazzo: new THREE.MeshStandardMaterial({ map: terrazzoTexture(), roughness: 0.3 }),
    slab: new THREE.MeshStandardMaterial({ color: '#efe9de', roughness: 0.6 }),
    slabEdge: new THREE.MeshStandardMaterial({ color: '#f5f1ea', roughness: 0.5 }),
    oak: new THREE.MeshStandardMaterial({ color: '#c8a57a', roughness: 0.6 }),
    walnut: new THREE.MeshStandardMaterial({ color: '#5a3d2b', roughness: 0.55 }),
    darkWall: new THREE.MeshStandardMaterial({ color: '#4b3426', roughness: 0.7 }),
    stone: new THREE.MeshStandardMaterial({ color: '#e3ddd2', roughness: 0.45 }),
    gold: new THREE.MeshStandardMaterial({ color: '#c9a466', metalness: 0.9, roughness: 0.28 }),
    leather: new THREE.MeshStandardMaterial({ color: '#8a5235', roughness: 0.55 }),
    uniform: new THREE.MeshStandardMaterial({ color: '#d23a2a', roughness: 0.7 }),
    redLeather: new THREE.MeshStandardMaterial({ color: '#8f2e25', roughness: 0.6 }),
    red: new THREE.MeshStandardMaterial({ color: '#8f2e25', roughness: 0.6 }),
    woven: new THREE.MeshStandardMaterial({ color: '#cbb795', roughness: 0.95 }),
    brass: new THREE.MeshStandardMaterial({ color: '#b8955a', metalness: 0.95, roughness: 0.22 }),
    stoneStep: new THREE.MeshStandardMaterial({ color: '#f1ede6', roughness: 0.35 }),
    fabric: new THREE.MeshStandardMaterial({ color: '#d8cdb9', roughness: 0.9 }),
    green: new THREE.MeshStandardMaterial({ color: '#5f7350', roughness: 0.85 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#6f8f4e', roughness: 0.9 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#7a6450', roughness: 0.9 }),
    steel: new THREE.MeshStandardMaterial({ color: '#9aa1a6', metalness: 0.7, roughness: 0.35 }),
    screen: new THREE.MeshStandardMaterial({ color: '#1b2328', roughness: 0.3, emissive: '#0d1a20' }),
    warmLight: new THREE.MeshStandardMaterial({ color: '#ffe2b0', emissive: '#ffc77a', emissiveIntensity: 1.6 }),
    asphalt: new THREE.MeshStandardMaterial({ map: noiseTexture([92, 95, 99], 22, 1, 0.02), roughness: 0.92 }),
    paving: new THREE.MeshStandardMaterial({ map: noiseTexture([196, 194, 188], 14, 1), roughness: 0.8 }),
    apron: new THREE.MeshStandardMaterial({ map: noiseTexture([160, 162, 160], 16, 60), roughness: 0.9 }),
    grass: new THREE.MeshStandardMaterial({ map: noiseTexture([92, 128, 52], 46, 90), roughness: 1 }),
    grassFar: new THREE.MeshStandardMaterial({ map: noiseTexture([110, 132, 70], 40, 200), roughness: 1 }),
    roadLine: new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.6 }),
    curb: new THREE.MeshStandardMaterial({ color: '#c9c8c3', roughness: 0.7 }),
    corten: new THREE.MeshStandardMaterial({ color: '#9a4f2c', roughness: 0.7, metalness: 0.25 }),
    flower: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }),
    grassTuft: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, side: THREE.DoubleSide }),
    signFace: new THREE.MeshStandardMaterial({ map: signTexture(), roughness: 0.6 }),
    parasol: new THREE.MeshStandardMaterial({ color: '#f2efe8', roughness: 0.85, side: THREE.DoubleSide }),
    carGlass: new THREE.MeshPhysicalMaterial({ color: '#0d1114', metalness: 0.2, roughness: 0.05, envMapIntensity: 1.5 }),
    tyre: new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.9 }),
    water: new THREE.MeshPhysicalMaterial({ color: '#7fb6bd', roughness: 0.05, metalness: 0.1, clearcoat: 1 }),
    jet: new THREE.MeshStandardMaterial({ color: '#f2f2f0', metalness: 0.3, roughness: 0.35 }),
    hangar: new THREE.MeshStandardMaterial({ color: '#8c5a3e', metalness: 0.6, roughness: 0.45 }),
  }
}

/** Gece: kaldırım kenarlarındaki sıcak ışık şeritleri. */
export function setSiteNight(k: number) {
  const m = materials()
  m.curb.emissive.set('#ffae5c'); m.curb.emissiveIntensity = 1.4 * k
}

export function materials() {
  if (!cache) cache = build()
  return cache
}
