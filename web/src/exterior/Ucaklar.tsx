// Uçaklar: logosuz iş jetleri. Yer, yön, yunuslama, kapı ve motor Rust motorundan gelir; burada yalnız çizilir.
// Model ekseni: burun +x, sol kanat −z, tekerler y = 0.
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useSim } from '../sim/simStore'
import { canliUcak, gizliJet, MERDIVEN, useUcak, type UcakView } from '../sim/ucakStore'
import { useApp } from '../store'
import { arazi } from '../shell/arazi'
import { yerde, type Tasitim } from '../yuru/surus'
import { useFilo } from '../yuru/tasitlar'
import { adim } from '../yuru/yuruStore'
import { materials } from './materials'

/** Kuyruk ve bel şeridi renkleri (uydurma, bir şirkete ait değil). */
const RENK = ['#2f4a63', '#7d3b2a', '#4d5a3a', '#3b3b40']
const ANA_TAKIM = -1.0
const GUNES: Record<string, [number, number, number]> = { gunduz: [130, 95, 120], gunbatimi: [-170, 60, 22], gece: [90, 140, -80] }

/** Oyuncunun jeti, simülasyon uçağıyla aynı biçimde çizilir. */
const OYUNCU = 1e6
const oyuncuJeti = (t: Tasitim): UcakView & { yat: number } => {
  const y = yerde(t), bos = t !== adim.arac && t.hiz < 0.5
  return { id: OYUNCU + t.id, hal: y ? (bos ? 3 : 5) : 8, tip: t.tip, x: t.x, y: t.y, z: t.z, yon: t.yon, yunus: t.yunus, yat: t.yat, kapi: bos ? 1 : 0, motor: bos ? 0 : 0.25 + 0.75 * t.guc, hiz: t.hiz }
}

const birlestir = (a: THREE.BufferGeometry[]) => mergeGeometries(a.map((g) => (g.index ? g.toNonIndexed() : g)), false)!
const kutu = (w: number, h: number, d: number, x: number, y: number, z: number) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g }

function geometriler() {
  const profil: [number, number][] = [[0, -10], [0.16, -9.9], [0.45, -8.9], [0.82, -7.2], [1.1, -4.8], [1.2, -2.4], [1.22, 2.6], [1.19, 4.9], [1.07, 6.5], [0.86, 7.7], [0.6, 8.6], [0.32, 9.2], [0.12, 9.5], [0, 9.6]]
  const govde = new THREE.LatheGeometry(new THREE.SplineCurve(profil.map(([r, x]) => new THREE.Vector2(r, x))).getPoints(60).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), 48)
  govde.rotateZ(-Math.PI / 2)
  const p = govde.attributes.position
  for (let i = 0; i < p.count; i++) { // burun aşağı, kuyruk yukarı süzülür
    const x = p.getX(i)
    if (x > 5) p.setY(i, p.getY(i) - 0.022 * (x - 5) ** 2)
    if (x < -4) p.setY(i, p.getY(i) + 0.024 * (x + 4) ** 2)
  }
  govde.translate(0, 2.05, 0); govde.computeVertexNormals()
  const levha = (uc: [number, number][], d: number) => { const s = new THREE.Shape(uc.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }) }
  const kanat = (s: number) => {
    const g = levha([[2.4, 0.7 * s], [-2.0, 0.7 * s], [-2.3, 4 * s], [-3.5, 9.6 * s], [-2.4, 9.6 * s], [0.2, 4 * s]], 0.16)
    g.rotateX(Math.PI / 2); g.rotateX(-0.055 * s); g.translate(0, 1.42, 0)
    const w = levha([[-2.35, 0], [-3.5, 0], [-4.1, 1.15], [-3.5, 1.15]], 0.06); w.rotateX(0.2 * s); w.translate(0, 1.88, 9.62 * s)
    return [g, w]
  }
  const dikey = levha([[-6.0, 0], [-9.2, 0], [-10.3, 3.3], [-8.7, 3.3]], 0.14); dikey.translate(0, 2.95, -0.07)
  const yatay = [-1, 1].map((s) => { const g = levha([[-8.5, 0], [-10.2, 0], [-11.0, 3.6 * s], [-10.1, 3.6 * s]], 0.09); g.rotateX(Math.PI / 2); g.translate(0, 6.32, 0); return g })
  const motor = [-1, 1].map((s) => { const g = new THREE.LatheGeometry([[0.36, -1.75], [0.5, -1.1], [0.66, -0.1], [0.68, 0.7], [0.6, 1.4], [0.53, 1.44], [0.5, 1.2], [0.5, 0.9]].map(([r, x]) => new THREE.Vector2(r, x)), 32); g.rotateZ(-Math.PI / 2); g.translate(-5.7, 2.85, 1.95 * s); return g })
  const kaide = [-1, 1].map((s) => kutu(1.7, 0.16, 0.8, -5.8, 2.8, 1.15 * s))
  const cam: THREE.BufferGeometry[] = []
  for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const g = new RoundedBoxGeometry(0.44, 0.36, 0.05, 2, 0.12); g.rotateX(-0.2 * s); g.translate(-3.2 + k * 0.95, 2.42, 1.17 * s); cam.push(g) }
  for (const s of [-1, 1]) { // kokpit camları
    const on = new THREE.PlaneGeometry(0.72, 0.5); on.rotateX(-0.62); on.rotateY(Math.PI / 2 - 0.42 * s); on.translate(7.98, 2.5, 0.36 * s); cam.push(on)
    const yan = new THREE.PlaneGeometry(0.72, 0.4); yan.rotateX(-0.42); yan.rotateY(s > 0 ? 0.35 : Math.PI - 0.35); yan.translate(7.35, 2.52, 0.86 * s); cam.push(yan)
  }
  const takim: THREE.BufferGeometry[] = [], teker: THREE.BufferGeometry[] = []
  for (const [x, z, h] of [[6.6, 0, 1.0], [ANA_TAKIM, 1.6, 1.05], [ANA_TAKIM, -1.6, 1.05]]) {
    const st = new THREE.CylinderGeometry(0.07, 0.08, h, 10); st.translate(x, 0.35 + h / 2, z); takim.push(st)
    const r = x > 0 ? 0.27 : 0.36
    for (const d of [-0.2, 0.2]) { const t = new THREE.CylinderGeometry(r, r, 0.19, 20); t.rotateX(Math.PI / 2); t.translate(x, r, z + d); teker.push(t) }
  }
  // merdiven: eşikten −z yönüne uzanır, motor döndürür
  const uz = Math.hypot(MERDIVEN.ust - MERDIVEN.alt, MERDIVEN.y), basamak: THREE.BufferGeometry[] = [kutu(0.06, 0.12, uz, -0.42, -0.06, -uz / 2), kutu(0.06, 0.12, uz, 0.42, -0.06, -uz / 2)]
  const egim = Math.atan2(MERDIVEN.y, MERDIVEN.ust - MERDIVEN.alt)
  for (let k = 1; k <= 6; k++) { const g = new THREE.BoxGeometry(0.8, 0.045, 0.3); g.rotateX(egim); g.translate(0, 0, (-uz * k) / 6.6); basamak.push(g) }
  for (const x of [-0.42, 0.42]) { const g = new THREE.CylinderGeometry(0.02, 0.02, uz * 0.92, 6); g.rotateX(Math.PI / 2); g.translate(x, 0.82, -uz / 2); basamak.push(g); for (const k of [0.1, 0.5, 0.9]) basamak.push(kutu(0.03, 0.82, 0.03, x, 0.41, -uz * k)) }
  const kapi = new RoundedBoxGeometry(0.86, 1.62, 0.05, 2, 0.12); kapi.translate(MERDIVEN.x, 2.06, -1.1)
  // türbin: kanatçıklar dönerken görünsün
  const pervane: THREE.BufferGeometry[] = []
  for (let k = 0; k < 14; k++) { const g = new THREE.BoxGeometry(0.03, 0.46, 0.1); g.rotateY(0.6); g.translate(0, 0.27, 0); g.rotateX((k / 14) * Math.PI * 2); pervane.push(g) }
  const koni = new THREE.ConeGeometry(0.12, 0.3, 14); koni.rotateZ(-Math.PI / 2); koni.translate(0.12, 0, 0); pervane.push(koni)
  const serit = [-1, 1].map((s) => kutu(11.4, 0.09, 0.02, -0.2, 1.93, 1.215 * s))
  return {
    boya: birlestir([govde, ...kanat(-1), ...kanat(1), ...yatay, ...motor, ...kaide]), renk: birlestir([dikey, ...serit]), cam: birlestir(cam), takim: birlestir(takim), teker: birlestir(teker),
    merdiven: birlestir(basamak), kapi, pervane: birlestir(pervane), egim, disk: new THREE.CircleGeometry(0.5, 24).rotateY(Math.PI / 2),
  }
}

/** Yumuşak kenarlı gölge (güneşin gölge haritası aprona uzanmaz). */
function golgeDokusu() {
  const c = document.createElement('canvas'), n = 256
  c.width = c.height = n
  const x = c.getContext('2d')!, k = n / 26
  const ciz = (uc: [number, number][]) => { x.beginPath(); uc.forEach(([a, b], i) => (i ? x.lineTo : x.moveTo).call(x, n / 2 + a * k, n / 2 + b * k)); x.fill() }
  x.fillStyle = 'rgba(0,0,0,0.16)'
  for (const d of [0.55, 0.4, 0.25, 0.1, 0]) {
    ciz([[9.6 + d, 0], [7, -1 - d], [-7, -1 - d], [-10 - d, 0], [-7, 1 + d], [7, 1 + d]])
    ciz([[2.4 + d, 0], [-2.4 + d, -9.7 - d], [-3.5 - d, -9.7 - d], [-2 - d, 0], [-3.5 - d, 9.7 + d], [-2.4 + d, 9.7 + d]])
    ciz([[-8.5 + d, 0], [-10.1 + d, -3.6 - d], [-11 - d, -3.6 - d], [-10.2 - d, 0], [-11 - d, 3.6 + d], [-10.1 + d, 3.6 + d]])
  }
  return new THREE.CanvasTexture(c)
}
function parlamaDokusu() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

type Kayit = { kok: THREE.Group; egim: THREE.Group; takim: THREE.Group; merdiven: THREE.Mesh; kapi: THREE.Mesh; pervane: THREE.Mesh[]; golge: THREE.Mesh; far: THREE.Sprite[]; cakar: THREE.Sprite; seyir: THREE.Sprite[] }

export function Ucaklar() {
  const m = materials()
  const kok = useRef<THREE.Group>(null)
  const havuz = useRef(new Map<number, Kayit>())
  const sayac = useRef(0)
  const k = useMemo(() => {
    const parlama = parlamaDokusu()
    const isik = (color: string) => new THREE.SpriteMaterial({ map: parlama, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })
    return {
      g: geometriler(), renk: RENK.map((color) => new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.35 })),
      ic: new THREE.MeshStandardMaterial({ color: '#1c1a18', roughness: 0.9, emissive: '#ffcf8a', emissiveIntensity: 0.25 }), siyah: new THREE.MeshStandardMaterial({ color: '#0b0c0d', roughness: 0.8 }), golge: golgeDokusu(), beyaz: isik('#fff4dc'), kirmizi: isik('#ff3a26'), yesil: isik('#35ff7a'),
    }
  }, [])

  const yap = (u: UcakView): Kayit => {
    const kok = new THREE.Group(), egim = new THREE.Group(), govde = new THREE.Group(), takim = new THREE.Group()
    const ekle = (g: THREE.BufferGeometry, mat: THREE.Material, nereye: THREE.Object3D = govde) => { const q = new THREE.Mesh(g, mat); q.receiveShadow = true; nereye.add(q); return q }
    // yunuslama ana takım çevresinde
    egim.rotation.order = 'ZYX'; egim.position.x = ANA_TAKIM; govde.position.x = -ANA_TAKIM; egim.add(govde); govde.add(takim)
    ekle(k.g.boya, m.jet); ekle(k.g.renk, k.renk[u.tip % RENK.length]); ekle(k.g.cam, m.carGlass)
    ekle(k.g.takim, m.steel, takim); ekle(k.g.teker, m.tyre, takim)
    const kapi = ekle(k.g.kapi, k.ic), merdiven = ekle(k.g.merdiven, m.steel)
    merdiven.position.set(MERDIVEN.x, MERDIVEN.y, MERDIVEN.ust + 0.1)
    const pervane = [-1, 1].map((s) => {
      ekle(k.g.disk, k.siyah).position.set(-4.75, 2.85, 1.95 * s)
      const q = ekle(k.g.pervane, m.steel); q.position.set(-4.62, 2.85, 1.95 * s); return q
    })
    const isik = (mat: THREE.SpriteMaterial, x: number, y: number, z: number, b: number) => { const q = new THREE.Sprite(mat); q.position.set(x, y, z); q.scale.setScalar(b); govde.add(q); return q }
    const far = [isik(k.beyaz, 6.9, 1.0, 0, 2.4), isik(k.beyaz, 2.6, 1.4, -1.6, 2), isik(k.beyaz, 2.6, 1.4, 1.6, 2)]
    const seyir = [isik(k.kirmizi, -2.6, 1.95, -9.8, 0.9), isik(k.yesil, -2.6, 1.95, 9.8, 0.9), isik(k.beyaz, -11, 6.35, 0, 0.8)]
    const cakar = isik(k.kirmizi, -1, 3.42, 0, 1.6)
    kok.add(egim)
    kok.traverse((o) => { o.userData.ucak = u.id })
    const golge = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: k.golge, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -24 }))
    golge.raycast = () => {}; golge.renderOrder = 2
    return { kok, egim, takim, merdiven, kapi, pervane, golge, far, cakar, seyir }
  }

  useFrame((_, dt) => {
    if (!kok.current) return
    const { running, speed } = useSim.getState(), light = useApp.getState().light
    if (running) sayac.current += dt
    const gorulen = new Set<number>(), gunes = GUNES[light]
    const jetler: (UcakView & { yat?: number })[] = canliUcak.hepsi.filter((u) => !gizliJet.has(u.id))
    for (const t of useFilo.getState().filo) if (t.tur === 'jet') jetler.push(oyuncuJeti(t))
    for (const u of jetler) {
      gorulen.add(u.id)
      let e = havuz.current.get(u.id)
      if (!e) { e = yap(u); havuz.current.set(u.id, e); kok.current.add(e.kok, e.golge) }
      e.kok.position.set(u.x, u.y, u.z); e.kok.rotation.y = u.yon - Math.PI / 2; e.egim.rotation.z = u.yunus; e.egim.rotation.x = u.yat ?? 0
      const zemin = arazi(u.x, u.z), oyuncu = u.id >= OYUNCU
      const topla = THREE.MathUtils.smoothstep(u.y - zemin, 12, 30) * (u.hal === 8 ? 1 : 0) // kalkıştan sonra tekerler içeri
      e.takim.visible = topla < 1; e.takim.position.y = topla * 1.3
      e.merdiven.visible = e.kapi.visible = u.kapi > 0.01
      e.merdiven.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, -k.g.egim, THREE.MathUtils.smootherstep(u.kapi, 0, 1)); e.merdiven.scale.z = 0.55 + 0.45 * u.kapi
      if (running || oyuncu) for (const q of e.pervane) q.rotation.x += Math.min(1.1, u.motor * dt * 40 * (oyuncu ? 1 : Math.min(4, speed)))
      const calisiyor = u.motor > 0.12
      for (const f of e.far) { f.visible = u.hal <= 2 || (u.hal >= 5 && u.hal <= 8); f.scale.setScalar(light === 'gunduz' ? 0.8 : 2.4) }
      e.cakar.visible = calisiyor && sayac.current % 1.1 < 0.16
      for (const s of e.seyir) s.visible = calisiyor && light !== 'gunduz'
      const y = Math.max(0, u.y - zemin)
      e.golge.position.set(u.x - (gunes[0] / gunes[1]) * y, zemin + 0.04, u.z - (gunes[2] / gunes[1]) * y); e.golge.rotation.y = e.kok.rotation.y
      ;(e.golge.material as THREE.MeshBasicMaterial).opacity = (light === 'gece' ? 0.5 : 0.95) * Math.max(0, 1 - y / 70)
      e.golge.visible = y < 70
    }
    for (const [id, e] of havuz.current) if (!gorulen.has(id)) {
      kok.current.remove(e.kok, e.golge); e.golge.geometry.dispose(); (e.golge.material as THREE.Material).dispose(); havuz.current.delete(id)
    }
  })

  return <group ref={kok} onClick={(ev) => {
    const id = ev.object.userData.ucak
    if (typeof id === 'number' && id < OYUNCU) { ev.stopPropagation(); useSim.getState().setFollow(null); useUcak.getState().setTakip(id) }
  }} />
}
