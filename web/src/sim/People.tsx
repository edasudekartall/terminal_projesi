import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import data from '../../../data/terminal.json'
import { useEdit } from '../edit/editStore'
import { useApp } from '../store'
import { alinan } from '../yuru/tasitlar'
import { useYuru } from '../yuru/yuruStore'
import { aracMalzemeleri, bellCart, sedan, type Part } from './araclar'
import { esyaYap, type Esya } from './kisi/esya'
import { gorunen, Govde } from './kisi/hareket'
import { gorunumSec, type Gorunum } from './kisi/kadro'
import { esyaVar, koltukBul, type Koltuk } from './kisi/oturma'
import { Oyuncu, type Poz } from './kisi/oyuncu'
import { sablonAl } from './kisi/sablon'
import { guvenlikIsi, kontroller, YATAK, type KontrolDurum } from './kontrol'
import { live, useSim, type AgentView } from './simStore'
import { bagajYuku, bosTepsiler, misafirTepsisi, spaHavlusu, type Tepsi } from './tepsi'
import { merdivenY } from './ucakStore'
import { aracGrubu, aracMi, aracSur, ustUste } from './araclar'

// Simülasyondaki insanlar ve araçlar. İnsanlar mağaza simülasyonunun iskeletli kişileri (MPFB2 / MakeHuman, CC0; web/public/karakter/KAYNAK.md).

function partsGroup(parts: Part[]) {
  if (aracMi(parts)) return aracGrubu() // tekerlekleri ayrı dönen araç
  const g = new THREE.Group()
  const m = aracMalzemeleri()
  for (const p of parts) { const mesh = new THREE.Mesh(p.geo, m[p.mat]); mesh.castShadow = !!p.shadow; mesh.receiveShadow = true; mesh.userData.yuk = p.yuk; g.add(mesh) }
  return g
}

/** Misafirin oturarak beklediği duraklar: gidiş (S), restoran (T) ve geliş (L) salonları. */
const DURAKLAR = Object.entries(data.sim.nodes as unknown as Record<string, number[]>).filter(([k]) => /^[STL]\d$/.test(k)).map(([, p]) => p)
const BANKO = data.sim.nodes.G, GIRIS = data.sim.nodes.B
const yakin = (a: { x: number; z: number }, p: number[], d: number) => Math.hypot(a.x - p[0], a.z - p[2]) < d

interface Kisi {
  kind: number; template: number; gorunum: Gorunum | null; oyuncu: Oyuncu | null; govde: Govde; esya: string; esyalar: Map<string, THREE.Object3D>; hedef: THREE.Mesh | null; bekleyen: number; durus: number
  car: THREE.Group | null; cart: THREE.Group | null; sap: number; engel: boolean | null; geri: number | null; tepsi: Tepsi | null
  /** Masaj yatağına uzanma payı 0..1. */
  yatis: number
}
/** Bagaj arabasının kişiden uzaklığı ve tutulan borular (araclar.ts, bellCart). */
const ARABA = 0.98, BORU = new THREE.Vector3(0.26, 1.08, ARABA - 0.5)
const VURUS = new THREE.CapsuleGeometry(0.27, 1.15, 3, 8), GIZLI = new THREE.MeshBasicMaterial({ visible: false })

export function People() {
  const sedanParts = useMemo(() => sedan(), [])
  const cartParts = useMemo(() => bellCart(), [])
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const root = useRef<THREE.Group>(null)
  const pool = useRef(new Map<number, Kisi>())
  const dolu = useRef(new Set<string>())
  const g = useMemo(() => ({ kadraj: new THREE.Frustum(), m: new THREE.Matrix4(), kure: new THREE.Sphere(new THREE.Vector3(), 2) }), [])
  const setFollow = useSim((s) => s.setFollow)
  const bos = useMemo(() => bosTepsiler(), []), havlu = useMemo(() => spaHavlusu(), [])

  const make = (a: AgentView): Kisi => {
    const insan = a.kind !== 3
    const car = a.kind === 0 || a.kind === 3 ? partsGroup(sedanParts) : null
    if (car) car.traverse((o) => { o.userData.agentId = a.id })
    const cart = a.kind === 2 ? partsGroup(cartParts) : null
    if (car) root.current!.add(car)
    if (cart) root.current!.add(cart)
    const hedef = insan ? new THREE.Mesh(VURUS, GIZLI) : null // tıklama hedefi: iskeletli ağ yerine sade kapsül
    if (hedef) { hedef.userData.agentId = a.id; root.current!.add(hedef) }
    return { kind: a.kind, template: a.template, gorunum: insan ? gorunumSec(a.kind, a.template, a.id) : null, oyuncu: null, govde: new Govde({ x: a.x, z: a.z, yon: a.heading, yuruyor: false }), esya: '', esyalar: new Map(), hedef, bekleyen: 0, durus: 0, sap: 0, engel: null, geri: null, tepsi: null, yatis: 0, car, cart }
  }
  const birak = (id: number, e: Kisi) => {
    e.oyuncu?.birak()
    if (e.hedef) root.current!.remove(e.hedef)
    if (e.car) root.current!.remove(e.car)
    if (e.cart) root.current!.remove(e.cart)
    if (e.tepsi) root.current!.remove(e.tepsi.kok)
    pool.current.delete(id); gorunen.delete(id)
  }

  /** Kişinin şu an oturacağı koltuk. */
  const koltukSec = (a: AgentView, e: Kisi, items: Parameters<typeof koltukBul>[0]): Koltuk | null => {
    if (a.moving || kontroller.has(a.id)) return null
    if (a.kind === 5) { const s = Math.sin(a.heading), c = Math.cos(a.heading), x = a.x - s * 0.07, z = a.z - c * 0.07; return { id: `kabin-${a.template}`, x, z, yon: a.heading, y: 0.53, basamak: 0, onX: x, onZ: z } }
    if (a.kind === 4 || a.kind === 6 || a.y > 1) return null
    const personel = a.kind === 1
    if (personel ? !(a.step === 0 && yakin(a, BANKO, 2.2)) : a.kind !== 0 || !DURAKLAR.some((p) => yakin(a, p, 2.6))) return null
    if (e.govde.koltuk && items.some((i) => i.id === e.govde.koltuk!.id)) return e.govde.koltuk
    return koltukBul(items, a.x, a.z, dolu.current, personel, personel ? 0.75 : undefined)
  }

  /** Duruş ve eldeki eşya; aynı kişi birkaç saniyede bir değiştirir. */
  const pozSec = (a: AgentView, e: Kisi, t: number, yalniz: boolean, k: KontrolDurum | undefined): [Poz, Esya | ''] => {
    const o = e.govde.otur > 0.4, canta = e.gorunum!.canta ? 'canta' as const : '' as const, dilim = Math.floor(t / 11 + e.oyuncu!.tohum * 0.37), z = (dilim * 7 + e.oyuncu!.tohum) % 5
    if (a.kind === 5) return [a.step > 0 || z < 3 ? 'banko' : 'otur', '']
    if (a.kind === 6) return a.step === 2 && e.govde.hiz < 0.2 ? ['masaj', ''] : [e.govde.hiz > 0.2 ? 'dur' : 'bagli', '']
    if (k?.durum === 9) return ['yat', '']
    if (a.kind === 4) {
      const is = guvenlikIsi(a.template)
      if (is === 'arama') return a.step === 2 ? ['tara', 'dedektor'] : a.step === 1 ? ['dur', 'dedektor'] : ['bagli', '']
      return a.step > 0 ? ['banko', ''] : [z < 3 ? 'bagli' : 'dur', '']
    }
    if (k && a.kind === 0 && e.govde.hiz < 0.2) {
      if (k.durum === 2 || k.durum === 5) return ['bant', '']
      if (k.durum === 4) return ['kollar', '']
      if (k.durum === 7 && !e.gorunum!.cocuk) return ['belge', 'pasaport']
    }
    if (k && k.durum >= 2 && k.durum <= 4) return ['dur', ''] // çantası ve telefonu tepside
    if (k?.durum === 8 && k.bant === null && e.govde.hiz < 0.2) return ['bant', '']
    if (a.kind === 2) return a.carrying && e.sap < 0.15 ? ['it', ''] : [e.govde.hiz > 0.2 ? 'dur' : 'bagli', '']
    if (a.kind === 1) return o ? ['banko', ''] : e.govde.hiz > 0.2 ? [z < 2 ? 'dur' : 'tablet', z < 2 ? '' : 'tablet'] : z < 2 ? ['tablet', 'tablet'] : z === 2 && !yalniz ? ['anlat', ''] : ['bagli', '']
    if (o) return z < 2 ? ['oturTelefon', 'telefon'] : !yalniz && z === 2 ? ['oturAnlat', ''] : ['otur', '']
    if (e.govde.hiz > 0.2) return canta ? ['kolda', canta] : ['dur', '']
    return canta ? ['kolda', canta] : z < 2 ? ['telefon', 'telefon'] : !yalniz && z === 2 ? ['anlat', ''] : ['dur', '']
  }

  useFrame(({ clock }, dtHam) => {
    if (!root.current) return
    const dt = Math.min(dtHam, 0.1), t = clock.elapsedTime, seen = new Set<number>()
    const { running, speed } = useSim.getState(), kat = running ? speed : 1, items = useEdit.getState().items, kalite = useApp.getState().quality, yuruyor = useYuru.getState().acik
    camera.updateMatrixWorld()
    g.kadraj.setFromProjectionMatrix(g.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const tan = Math.tan((camera.fov * Math.PI) / 360), uzakSinir = kalite === 'dusuk' ? 0.34 : 0.2
    dolu.current.clear()
    for (const e of pool.current.values()) if (e.govde.koltuk) dolu.current.add(e.govde.koltuk.id)
    const duran: Govde[] = []
    havlu.visible = false

    for (const a of live.agents) {
      seen.add(a.id)
      let e = pool.current.get(a.id)
      if (e && (e.kind !== a.kind || e.template !== a.template)) { birak(a.id, e); e = undefined }
      if (!e) { e = make(a); pool.current.set(a.id, e) }
      const follower = a.inCar && (a.kind !== 0 || a.party !== a.id)
      const showCar = a.kind === 3 || (a.kind === 0 && a.inCar && a.party === a.id)
      const showPerson = a.kind !== 3 && !a.inCar
      const b = e.govde, k9 = kontroller.get(a.id)

      if (e.hedef) e.hedef.layers.mask = showPerson ? 1 : 0
      // kat ve basamak yüksekliği, gövdenin izleme gecikmesiyle
      if (!showPerson || Math.abs(a.y - b.y) > 3) b.y = a.y; else b.y += (a.y - b.y) * (1 - Math.exp(-dt * 5 * Math.max(1, kat)))
      if (!showPerson) { b.yerlestir({ x: a.x, z: a.z, yon: a.heading, yuruyor: false }); if (e.oyuncu) e.oyuncu.gorunum(-1) }
      else {
        // yer: simülasyonun noktası, üst üste binen iki kişi ayrılır, bankodaki ve girişteki personel gelene döner
        const evde = a.kind !== 0 && !a.moving && a.step === 0, koltuk = koltukSec(a, e, items), h = { x: a.x, z: a.z, yon: evde && (yakin(a, BANKO, 2.2) || yakin(a, GIRIS, 1.8)) ? 0 : a.heading, yuruyor: a.moving }
        // bekleme noktası bir masanın içine düşen görevli, masanın önüne kadar geri durur
        if (a.moving || a.kind !== 2 || evde || k9) e.geri = null
        else {
          if (e.geri === null) for (e.geri = 0; e.geri < 1.8 && esyaVar(items, a.x - Math.sin(a.heading) * e.geri, a.z - Math.cos(a.heading) * e.geri, 0.22);) e.geri += 0.1
          h.x -= Math.sin(a.heading) * e.geri; h.z -= Math.cos(a.heading) * e.geri
        }
        if (koltuk) dolu.current.add(koltuk.id)
        else if (a.kind >= 4 || (k9 && ((k9.durum >= 2 && k9.durum <= 5) || k9.durum === 9))) { /* görevli ve hattaki kişi tam yerinde durur */ }
        else if (!a.moving) {
          for (const d of duran) { if (Math.abs(d.y - b.y) > 1) continue; const dx = h.x - d.x, dz = h.z - d.z, u = Math.hypot(dx, dz); if (u < 0.6) { const y = u > 0.01 ? Math.atan2(dx, dz) : a.id * 2.4; h.x = d.x + Math.sin(y) * 0.62; h.z = d.z + Math.cos(y) * 0.62 } }
          duran.push(b)
        } else if (kat <= 4) {
          // karşılaşan iki kişi kendi sağına açılır, birbirinin içinden geçmez
          const sx = Math.cos(a.heading), sz = -Math.sin(a.heading)
          let yan = 0
          for (const [id, y] of gorunen) {
            if (id === a.id || live.byId.get(id)?.party === a.party || Math.abs(y.y - b.y) > 1) continue
            const dx = y.x - b.x, dz = y.z - b.z, on = dx * -sz + dz * sx, yanal = dx * sx + dz * sz
            if (on > -0.4 && on < 1.8 && Math.abs(yanal) < 0.7) yan = Math.max(yan, 0.7 - Math.abs(yanal))
          }
          h.x -= sx * yan; h.z -= sz * yan
        }
        b.adim(dt, kat, h, koltuk)
        gorunen.set(a.id, b)
        // masaj: yatağın ayak ucundan yüzüstü uzanır, son saniyelerde kalkar
        const uzan = k9?.durum === 9 && k9.oran < 0.995 && Math.hypot(a.x - b.x, a.z - b.z) < 0.15
        e.yatis = Math.max(0, Math.min(1, e.yatis + ((uzan ? 1 : -1) * dt * kat) / 3))
        const yu = e.yatis * e.yatis * (3 - 2 * e.yatis), ayak = e.gorunum!.boy - 0.93
        const px = b.x + (YATAK.x - Math.sin(YATAK.yon) * ayak - b.x) * yu, pz = b.z + (YATAK.z - Math.cos(YATAK.yon) * ayak - b.z) * yu
        if (e.yatis > 0.96) havlu.visible = true
        e.hedef!.position.set(yu > 0.5 ? YATAK.x : b.x, b.y + (b.otur > 0.5 ? 0.62 : 0.86), yu > 0.5 ? YATAK.z : b.z)

        // ayrıntı kademesi: ekrandaki boya göre; kadraj dışındaki kişi çizilmez
        g.kure.center.set(b.x, b.y + 0.9, b.z)
        const d = Math.max(0.3, camera.position.distanceTo(g.kure.center)), oran = 0.85 / (d * tan), onceki = e.oyuncu?.kademe ?? 0
        const kademe = d > 170 || !g.kadraj.intersectsSphere(g.kure) || (yuruyor && d < 1.1 && Math.hypot(b.x - camera.position.x, b.z - camera.position.z) < 0.35) ? -1 : kalite !== 'dusuk' && oran > (onceki === 2 ? 0.46 : 0.52) ? 2 : oran > (onceki > 0 ? uzakSinir * 0.88 : uzakSinir) ? 1 : 0
        if (!e.oyuncu && kademe >= 0) { // görünmeyen kişi kurulmaz, modeli de inmez
          const s = sablonAl(e.gorunum!.sablon)
          if (s) e.oyuncu = new Oyuncu(s, e.gorunum!)
        }
        const k = e.oyuncu
        if (k) {
          k.gorunum(kademe)
          if (kademe >= 0 && !k.kok.parent) root.current.add(k.kok)
          e.bekleyen += dt
          // uzaktaki kişinin iskeleti iki karede bir güncellenir
          if (kademe > 0 || (kademe === 0 && (d < 25 || (a.id + e.durus++) % 2 === 0))) {
            const lider = a.party !== a.id ? pool.current.get(a.party)?.govde : undefined, [poz, esya] = pozSec(a, e, t, a.kind === 0 && !lider, k9)
            k.hedefPoz = poz; k.tut = a.carrying ? BORU : null
            if (esya !== e.esya) { e.esya = esya; if (esya && !e.esyalar.has(esya)) e.esyalar.set(esya, esyaYap(esya, e.gorunum!.canta)); k.esyaTut(esya ? e.esyalar.get(esya)! : null) }
            k.ceket(!k9?.montsuz)
            // durup beklerken yanındakine bakar
            const u = lider ? Math.hypot(lider.x - b.x, lider.z - b.z) : 9
            k.bakis = lider && b.hiz < 0.2 && u < 2.5 && u > 0.3 && poz !== 'tablet' && poz !== 'oturTelefon' && poz !== 'telefon' && !(k9 && k9.durum >= 2 && k9.durum !== 6) ? Math.atan2(Math.sin(Math.atan2(lider.x - b.x, lider.z - b.z) - b.yon), Math.cos(Math.atan2(lider.x - b.x, lider.z - b.z) - b.yon)) : null
            k.otur = b.otur; if (b.koltuk) { k.oturY = b.koltuk.y; k.basamak = b.koltuk.basamak }
            k.kok.position.set(px, b.y + (b.y < 0.1 ? merdivenY(b.x, b.z) : 0) + yu * 0.9 + Math.sin(Math.PI * yu) * 0.12, pz); k.kok.rotation.set((yu * Math.PI) / 2, b.yon, 0, 'YXZ')
            k.guncelle(Math.min(e.bekleyen, 0.1), t, b.hiz)
            e.bekleyen = 0
          }
        }
      }

      if (e.car) {
        e.car.visible = showCar && !follower && !alinan.araba.has(a.id) && !ustUste(a, live.agents)
        if (e.car.visible) aracSur(e.car, a)
      }

      // x-ray'deki eşya
      if (k9 && (k9.durum <= 5 || k9.durum === 8) && k9.bant !== null && !e.tepsi) { e.tepsi = k9.durum === 8 ? bagajYuku() : misafirTepsisi(e.gorunum!); root.current.add(e.tepsi.kok) }
      if (e.tepsi) { if (k9 && k9.bant !== null) e.tepsi.ciz(k9); else e.tepsi.kok.visible = false }

      if (e.cart) {
        e.cart.visible = showPerson && a.carrying
        if (e.cart.visible) {
          const yuklu = !(k9?.durum === 8 && k9.bant !== null)
          for (const p of e.cart.children) if (p.userData.yuk) p.visible = yuklu
          // durduğu yerin önü doluysa arabayı geldiği yöne, arkasına çeker
          if (b.hiz > 0.2) e.engel = null
          else e.engel ??= esyaVar(items, b.x + Math.sin(b.yon) * ARABA, b.z + Math.cos(b.yon) * ARABA, 0.3)
          e.sap += ((e.engel ? Math.PI : 0) - e.sap) * (1 - Math.exp(-dt * 3))
          const h = b.yon + e.sap
          e.cart.position.set(b.x + Math.sin(h) * ARABA, 0, b.z + Math.cos(h) * ARABA)
          e.cart.rotation.y = h + Math.PI / 2
        }
      }
    }
    for (const [id, e] of pool.current) if (!seen.has(id)) birak(id, e)
  })

  return (
    <>
    <primitive object={bos} />
    <primitive object={havlu} />
    <group ref={root} onClick={(ev) => {
      const id = ev.object.userData.agentId
      if (typeof id === 'number') { ev.stopPropagation(); const a = live.byId.get(id); setFollow(a && a.kind === 3 ? a.party : id) }
    }} />
    </>
  )
}
