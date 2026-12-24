import { create } from 'zustand'
import { useApp, type LightPreset } from '../store'

// Uçakların anlık görüntüsü (motorun ucaklar() çağrısından), uçak takibi ve saate bağlı ışık.

export interface UcakView {
  id: number; hal: number; tip: number; x: number; y: number; z: number
  /** Gövde yönü, atan2(dx, dz); yunuslama yukarı artı (radyan). */
  yon: number; yunus: number
  /** Kapı ve merdiven 0..1, motor devri 0..1, hız m/sn. */
  kapi: number; motor: number; hiz: number
}

const ALAN = 13
export const HAL_TR = ['İnişe geliyor', 'İniyor', 'Park yerine gidiyor', 'Park yerinde', 'Kalkışa hazırlanıyor', 'Piste gidiyor', 'Pist başında', 'Kalkıyor', 'Tırmanıyor']

export const canliUcak: { hepsi: UcakView[]; inen: number; kalkan: number } = { hepsi: [], inen: 0, kalkan: 0 }

export function ucaklariOku(r: ArrayLike<number>) {
  const out: UcakView[] = []
  for (let i = 0; i + ALAN <= r.length; i += ALAN) {
    out.push({ id: r[i], hal: r[i + 1], tip: r[i + 2], x: r[i + 3], y: r[i + 4], z: r[i + 5], yon: r[i + 6], yunus: r[i + 7], kapi: r[i + 8], motor: r[i + 9], hiz: r[i + 10] })
    canliUcak.inen = r[i + 11]; canliUcak.kalkan = r[i + 12]
  }
  canliUcak.hepsi = out
}

/** Oyuncunun devraldığı uçaklar: simülasyonda sürer, çizilmez (yuru/tasitlar.ts). */
export const gizliJet = new Set<number>()

interface UcakState { takip: number | null; setTakip: (id: number | null) => void }
export const useUcak = create<UcakState>((set) => ({ takip: null, setTakip: (takip) => set({ takip }) }))

/** Uçak merdiveni, gövdeye göre: kapı eşiği ile basamak dibi arası (engine/sim/src/ucak.rs ile aynı). */
export const MERDIVEN = { x: 6.0, ust: -1.3, alt: -3.8, y: 1.32 }

/** Merdivendeki kişinin yerden yüksekliği; merdivende değilse 0. */
export function merdivenY(x: number, z: number) {
  for (const u of canliUcak.hepsi) {
    if (u.kapi < 1 || gizliJet.has(u.id) || Math.abs(u.x - x) > 12 || Math.abs(u.z - z) > 12) continue
    const s = Math.sin(u.yon), c = Math.cos(u.yon), dx = x - u.x, dz = z - u.z
    const lx = dx * s + dz * c, lz = -dx * c + dz * s
    if (Math.abs(lx - MERDIVEN.x) < 0.7 && lz < 0 && lz > MERDIVEN.alt) return MERDIVEN.y * Math.min(1, (lz - MERDIVEN.alt) / (MERDIVEN.ust - MERDIVEN.alt))
  }
  return 0
}

/** Saate uyan ışık: gündüz 07–17, gün batımı 17–19, sonrası gece. */
export function saatIsigi(t: number): LightPreset {
  const h = (t / 3600) % 24
  return h >= 7 && h < 17 ? 'gunduz' : h >= 17 && h < 19 ? 'gunbatimi' : 'gece'
}
export function isikSaati(t: number) {
  const { saateGore, light } = useApp.getState(), l = saatIsigi(t)
  if (saateGore && l !== light) useApp.setState({ light: l })
}
