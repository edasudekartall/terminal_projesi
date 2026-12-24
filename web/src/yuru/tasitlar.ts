// Binilebilen taşıtlar: simülasyonun duran araba ve jetleri, otopark, kapıdaki sedanlar ve apronda her zaman bekleyen jet.
// Binilen taşıt sahibinden devralınır: aslı gizlenir, yerine oyuncunun sürdüğü çizilir ve bırakıldığı yerde kalır.
import { create } from 'zustand'
import type { Item } from '../data/types'
import { useEdit } from '../edit/editStore'
import { gorunen } from '../sim/kisi/hareket'
import { live } from '../sim/simStore'
import type { Tasit } from '../sim/tasit'
import { canliUcak, gizliJet } from '../sim/ucakStore'
import { HAZIR_JET, yeniTasit, type Dolu, type Tasitim } from './surus'

export interface ParkAraci { x: number; z: number; yon: number; tur: Tasit; renk: string; alindi: boolean; gizle: (g: boolean) => void }
/** Otoparktaki araçlar; Site.tsx doldurur. */
export const otopark: ParkAraci[] = []
/** Oyuncunun devraldığı araba ve jet numaraları (simülasyon kimlikleri). */
export const alinan = { araba: new Set<number>(), jet: gizliJet }

const hazir = () => yeniTasit(1, 'jet', HAZIR_JET.x, HAZIR_JET.z, HAZIR_JET.yon, { tip: 1 })
let sonraki = 2

interface FiloState { filo: Tasitim[]; esya: Set<string>; degisti: boolean }
export const useFilo = create<FiloState>(() => ({ filo: [hazir()], esya: new Set(), degisti: false }))

let sonItems: Item[] | null = null, sonEsya: Set<string> | null = null, sonKalan: Item[] = []
/** Oyuncunun aldığı sedanlar çıkarılmış eşya listesi (aynı girdi için aynı dizi). */
export function kalanEsya(items = useEdit.getState().items) {
  const { esya } = useFilo.getState()
  if (!esya.size) return items
  if (items !== sonItems || esya !== sonEsya) { sonItems = items; sonEsya = esya; sonKalan = items.filter((i) => !esya.has(i.id)) }
  return sonKalan
}

const ARABA = { boy: 2.7, en: 0.98 }, JET = { boy: 9.8, en: 1.3 }
const kutuUzak = (x: number, z: number, d: Dolu) => {
  const dx = x - d.x, dz = z - d.z, s = Math.sin(d.yon), c = Math.cos(d.yon)
  return Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - d.boy), Math.max(0, Math.abs(dx * c - dz * s) - d.en))
}
const simArabalari = () => live.agents.filter((a) => (a.kind === 3 || (a.kind === 0 && a.inCar && a.party === a.id)) && !a.moving && !alinan.araba.has(a.id))
/** Bu çizginin kuzeyinde transfer aracı çalışır (sim/araclar.ts). */
const APRON_Z = -14

export interface Aday { tur: 'araba' | 'jet'; al: () => Tasitim }
/** Yanında durulan en yakın taşıt. */
export function yakinTasit(p: { x: number; y: number; z: number }): Aday | null {
  let en = 1, sec: Aday | null = null
  const bak = (tur: 'araba' | 'jet', x: number, z: number, yon: number, y: number, al: () => Tasitim) => {
    if (Math.abs(y - p.y) > 2) return
    const u = kutuUzak(p.x, p.z, { x, z, yon, ...(tur === 'jet' ? JET : ARABA) }) / (tur === 'jet' ? 4 : 1.8)
    if (u < en) { en = u; sec = { tur, al } }
  }
  const ekle = (t: Tasitim, esya?: string) => { useFilo.setState((s) => ({ filo: [...s.filo, t], degisti: true, esya: esya ? new Set([...s.esya, esya]) : s.esya })); return t }
  for (const t of useFilo.getState().filo) bak(t.tur, t.x, t.z, t.yon, t.y, () => { useFilo.setState({ degisti: true }); return t })
  for (const o of otopark) if (!o.alindi) bak('araba', o.x, o.z, o.yon, 0, () => { o.alindi = true; o.gizle(true); return ekle(yeniTasit(sonraki++, 'araba', o.x, o.z, o.yon, { model: o.tur, renk: o.renk })) })
  for (const i of kalanEsya()) if (i.catalogId === 'sedan-uzun') { const yon = (i.rotation * Math.PI) / 180; bak('araba', i.position[0], i.position[2], yon, 0, () => ekle(yeniTasit(sonraki++, 'araba', i.position[0], i.position[2], yon), i.id)) }
  for (const a of simArabalari()) bak('araba', a.x, a.z, a.heading, 0, () => { alinan.araba.add(a.id); return ekle(yeniTasit(sonraki++, 'araba', a.x, a.z, a.heading, { model: a.z < APRON_Z ? 'transfer' : 'sedan' })) })
  for (const u of canliUcak.hepsi) if (!alinan.jet.has(u.id) && u.y < 0.5 && u.hiz < 1) bak('jet', u.x, u.z, u.yon, 0, () => { alinan.jet.add(u.id); return ekle(yeniTasit(sonraki++, 'jet', u.x, u.z, u.yon, { tip: u.tip })) })
  return sec
}

/** Sürülen arabanın çarpabileceği yakındaki araçlar, jetler ve kişiler. */
export function cevredekiler(t: Tasitim): Dolu[] {
  const out: Dolu[] = [], ek = (x: number, z: number, yon: number, o: { boy: number; en: number }, r: number) => { if (Math.abs(x - t.x) < r && Math.abs(z - t.z) < r) out.push({ x, z, yon, ...o }) }
  for (const f of useFilo.getState().filo) if (f !== t && f.y < 3) ek(f.x, f.z, f.yon, f.tur === 'jet' ? JET : ARABA, 16)
  for (const o of otopark) if (!o.alindi) ek(o.x, o.z, o.yon, ARABA, 9)
  // simülasyonda aynı noktada sıra bekleyen araçlardan biri alınmışsa ötekiler engel sayılmaz
  for (const a of simArabalari()) if (Math.hypot(a.x - t.x, a.z - t.z) > 2.2) ek(a.x, a.z, a.heading, ARABA, 9)
  for (const u of canliUcak.hepsi) if (!alinan.jet.has(u.id) && u.y < 2) ek(u.x, u.z, u.yon, JET, 16)
  for (const [id, b] of gorunen) { const a = live.byId.get(id); if (a && !a.inCar) ek(b.x, b.z, 0, { boy: 0.3, en: 0.3 }, 6) }
  return out
}

/** Alınan her taşıtı eski sahibine ve yerine döndürür. */
export function filoyuSifirla() {
  alinan.araba.clear(); alinan.jet.clear()
  for (const o of otopark) if (o.alindi) { o.alindi = false; o.gizle(false) }
  useFilo.setState({ filo: [hazir()], esya: new Set(), degisti: false })
}
