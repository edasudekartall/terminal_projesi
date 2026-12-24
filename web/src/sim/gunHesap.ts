// Gün denemesi: aynı günü farklı rastgele tohumlarla koşup saat saat doluluğu özetler.
// Saf hesap; tarayıcı işçisi ve testler aynı kodu kullanır.
import type { P2 } from '../data/types'

/** Simülasyon motorunun burada kullanılan yüzü (pkg/terminal_sim içindeki Sim). */
export interface Motor { set_time(t: number): void; step(dt: number): void; agents(): ArrayLike<number> }
export interface DenemeAlani { id: string; ad: string; kapasite?: number; polygon: P2[] }

export const BASLANGIC = 7 * 3600, BITIS = 24 * 3600
/** Sayım aralığı ve grafikteki dilim (sn). */
export const SAYIM = 60, DILIM = 15 * 60
export const DILIM_SAYISI = (BITIS - BASLANGIC) / DILIM
export const TOHUM_SAYISI = 24
export const KATLAR = [1, 2, 4, 6] as const
/** agents() içinde bir ajanın kapladığı sayı adedi. */
const ALAN_SAYISI = 13

/** Tek koşunun dilim başına ortalama misafir sayısı: ilk satır tüm terminal, sonrakiler alanlar. */
export type Kosu = number[][]

export function icinde(p: P2[], x: number, z: number) {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j]
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c
  }
  return c
}

/** Bir günü baştan sona koşar. `bina` noktanın terminal içinde olup olmadığını söyler. */
export function gunuKos(m: Motor, alanlar: DenemeAlani[], bina: (x: number, z: number) => boolean): Kosu {
  const k: Kosu = Array.from({ length: alanlar.length + 1 }, () => Array.from({ length: DILIM_SAYISI }, () => 0))
  m.set_time(BASLANGIC)
  const n = DILIM / SAYIM
  for (let d = 0; d < DILIM_SAYISI; d++) for (let i = 0; i < n; i++) {
    m.step(SAYIM)
    const a = m.agents()
    for (let j = 0; j < a.length; j += ALAN_SAYISI) {
      if (a[j + 1] !== 0 || a[j + 7] > 0) continue // yalnız yürüyen veya oturan misafir
      const x = a[j + 3], z = a[j + 4]
      if (!bina(x, z)) continue
      k[0][d] += 1 / n
      if (a[j + 12] > 1) continue // spadaki misafir alttaki salonda sayılmaz
      const s = alanlar.findIndex((q) => icinde(q.polygon, x, z))
      if (s >= 0) k[s + 1][d] += 1 / n
    }
  }
  return k
}

/**
 * `kat` katı trafik: bağımsız günler üst üste toplanır. Doluluk açısından bu, misafir partilerinin
 * `kat` kat sık gelmesine yakındır; tek istisna güvenlik ve pasaport kuyruklarıdır, artan trafikte uzamaları görünmez.
 */
export function katla(kosular: Kosu[], kat: number): Kosu[] {
  const out: Kosu[] = []
  for (let i = 0; i + kat <= kosular.length; i += kat) {
    out.push(kosular[i].map((seri, s) => seri.map((_, d) => { let t = 0; for (let j = 0; j < kat; j++) t += kosular[i + j][s][d]; return t })))
  }
  return out
}

export interface Ozet { gun: number; ort: number[]; az: number[]; cok: number[]; zirve: number; zirveDilim: number; enCok: number }
/** Bir serinin günler arası ortalaması, en azı ve en çoğu. */
export function ozetle(gunler: Kosu[], seri: number): Ozet {
  const dilim = Array.from({ length: DILIM_SAYISI }, (_, d) => gunler.map((g) => g[seri][d]))
  const ort = dilim.map((v) => v.reduce((a, b) => a + b, 0) / v.length)
  const zirve = Math.max(...ort), cok = dilim.map((v) => Math.max(...v))
  return { gun: gunler.length, ort, az: dilim.map((v) => Math.min(...v)), cok, zirve, zirveDilim: ort.indexOf(zirve), enCok: Math.max(...cok) }
}

export function saat(dilim: number) {
  const t = BASLANGIC + dilim * DILIM, p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(t / 3600) % 24)}:${p((t % 3600) / 60)}`
}
