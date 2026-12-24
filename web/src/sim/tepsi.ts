// X-ray bantlarındaki tepsiler: mont, telefon, anahtar ve çanta; bagaj bandında bavullar.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { terminal } from '../data/terminal'
import { isikBagla } from '../scene/bina'
import { BAGAJ, HATLAR, YATAK, type KontrolDurum } from './kontrol'
import { esyaYap } from './kisi/esya'
import type { Gorunum } from './kisi/kadro'

/** Bandın üst yüzü (tools/blender/mobilya.py, xray). */
const BANT_Y = 0.782
const TABAN = 0.012
const malz = new Map<string, THREE.MeshStandardMaterial>()
function mat(renk: string, puruz = 0.6, metal = 0) {
  const k = renk + puruz + metal
  if (!malz.has(k)) { const m = new THREE.MeshStandardMaterial({ color: renk, roughness: puruz, metalness: metal, envMapIntensity: 0.7 }); isikBagla(m, false); malz.set(k, m) }
  return malz.get(k)!
}
function ag(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, ry = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; o.raycast = () => {}
  return o
}
let kap: THREE.BufferGeometry | null = null
/** Üstü açık plastik tepsi. */
function tepsi() {
  kap ??= mergeGeometries([[0.6, TABAN, 0.42, 0, 0, 0], [0.6, 0.09, 0.014, 0, 0.045, 0.21], [0.6, 0.09, 0.014, 0, 0.045, -0.21], [0.014, 0.09, 0.42, 0.3, 0.045, 0], [0.014, 0.09, 0.42, -0.3, 0.045, 0]]
    .map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y + TABAN / 2, z)))!
  return ag(kap, mat('#8b949c', 0.55))
}

/** Masaj yatağında misafirin bacaklarını örten havlu. */
export function spaHavlusu() {
  const o = ag(new RoundedBoxGeometry(0.66, 0.27, 1.04, 4, 0.11), mat('#efe9dd', 0.95), YATAK.x - Math.sin(YATAK.yon) * 0.43, YATAK.y + 0.925, YATAK.z - Math.cos(YATAK.yon) * 0.43, YATAK.yon)
  o.visible = false
  return o
}

export interface Tepsi { kok: THREE.Group; ciz: (k: KontrolDurum) => void }
const yerlestir = (kok: THREE.Object3D, esya: string) => {
  const i = terminal.items.find((x) => x.id === esya)!
  kok.position.set(i.position[0], BANT_Y, i.position[2]); kok.rotation.y = (i.rotation * Math.PI) / 180
}

/** Bir misafirin eşyası: önde mont ve cep eşyası, varsa arkadaki tepside çanta. */
export function misafirTepsisi(g: Gorunum): Tepsi {
  const kok = new THREE.Group(), on = new THREE.Group(), arka = new THREE.Group()
  kok.add(on, arka); on.add(tepsi())
  const mont = g.renkler.kat === 'ceket' ? new THREE.Group() : null
  if (mont) {
    // katlanmış mont: iki kat gövde ve üstte kol
    const m = mat(g.renkler.ceket ?? '#2b3140', 0.85)
    mont.add(ag(new RoundedBoxGeometry(0.36, 0.055, 0.32, 3, 0.025), m, -0.09, 0.045, 0), ag(new RoundedBoxGeometry(0.34, 0.05, 0.3, 3, 0.024), m, -0.085, 0.09, 0.005, 0.05), ag(new RoundedBoxGeometry(0.3, 0.035, 0.09, 3, 0.016), m, -0.09, 0.125, 0.05, 0.25))
    on.add(mont)
  }
  const cep = new THREE.Group()
  if (g.cocuk) cep.add(ag(new RoundedBoxGeometry(0.12, 0.1, 0.09, 3, 0.03), mat('#d98a4e', 0.9), 0.05, 0.06, 0)) // oyuncak
  else {
    const t = esyaYap('telefon'); t.rotation.set(Math.PI / 2, 0, 0.3); t.position.set(0.2, 0.025, 0.08); cep.add(t)
    cep.add(ag(new THREE.TorusGeometry(0.018, 0.003, 6, 16).rotateX(Math.PI / 2), mat('#c9ccd0', 0.25, 0.9), 0.2, 0.018, -0.06), ag(new THREE.BoxGeometry(0.012, 0.004, 0.05), mat('#c9ccd0', 0.25, 0.9), 0.215, 0.018, -0.1, 0.4))
    cep.add(ag(new THREE.TorusGeometry(0.05, 0.009, 6, 20).rotateX(Math.PI / 2).scale(1, 2.2, 1), mat('#2a1d15', 0.6), 0.2, 0.03, -0.14)) // kemer
  }
  on.add(cep)
  let canta: THREE.Object3D | null = null
  if (g.canta) { arka.add(tepsi()); canta = esyaYap('canta', g.canta); canta.position.y = 0.08; canta.rotation.set(0, 0, Math.PI / 2 - 0.1); canta.position.x = -0.15; arka.add(canta) }
  return { kok, ciz: (k) => {
    kok.visible = k.bant !== null
    if (k.bant === null) return
    yerlestir(kok, HATLAR[k.nokta].esya)
    on.position.z = k.bant; arka.position.z = k.bant - 0.5
    // koyarken sırayla dolar, alırken sırayla boşalır
    const koyuyor = k.durum === 2, aliyor = k.durum === 5, var_ = (koy: number, al: number) => (koyuyor ? k.oran > koy : !aliyor || k.oran < al)
    if (canta) canta.visible = var_(0.12, 0.35)
    if (mont) mont.visible = k.montsuz
    cep.visible = var_(0.7, 0.55)
  } }
}

/** Bagaj bandında yatık bavul ve yumuşak çanta. */
export function bagajYuku(): Tepsi {
  const kok = new THREE.Group(), y = new THREE.Group(); kok.add(y)
  y.add(ag(new RoundedBoxGeometry(0.44, 0.27, 0.64, 4, 0.045), mat('#aab0b5', 0.35, 0.7), 0, 0.14, 0), ag(new RoundedBoxGeometry(0.446, 0.014, 0.646, 2, 0.005), mat('#1b1c1d', 0.8), 0, 0.14, 0), ag(new RoundedBoxGeometry(0.3, 0.22, 0.46, 4, 0.06), mat('#8a5a34', 0.6), 0, 0.11, -0.66))
  return { kok, ciz: (k) => { kok.visible = k.bant !== null; if (k.bant !== null) { yerlestir(kok, BAGAJ.esya); y.position.z = -k.bant } } }
}

/** Misafirlerin kullanmadığı cihazların bandında duran boş tepsiler. */
export function bosTepsiler() {
  const kok = new THREE.Group()
  for (const i of terminal.items) {
    if (i.catalogId !== 'xray-hatti' || i.id === BAGAJ.esya || HATLAR.some((h) => h.esya === i.id)) continue
    const g = new THREE.Group(); yerlestir(g, i.id)
    for (const z of [-2.8, -2, 2, 2.8]) { const t = tepsi(); t.position.z = z; g.add(t) }
    kok.add(g)
  }
  return kok
}
