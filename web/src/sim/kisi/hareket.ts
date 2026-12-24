// Simülasyonun verdiği noktayı insan gibi izleyen gövde: yumuşak dönüş, koltuğa gitme, oturma, kalkma.
// three.js'e bağlı değildir; web/test/hareket.test.ts denetler.
import type { Koltuk } from './oturma'

export interface Hedef { x: number; z: number; yon: number; yuruyor: boolean }
const aciFark = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
const yumusak = (u: number) => u * u * (3 - 2 * u)
/** Bundan uzağa düşen kişi yürümez, yerine konur (araçtan inme, sahneye ilk giriş). */
const SICRA = 12
const OTURMA_SN = 1.1

export class Govde {
  x: number; z: number; yon: number
  /** Bulunduğu katın ya da basamağın yüksekliği. */
  y = 0
  /** m/sn; adım bununla atılır. */
  hiz = 0
  /** Oturma payı 0..1 (yumuşatılmış). */
  otur = 0
  koltuk: Koltuk | null = null
  private pay = 0
  private kalkti = true
  constructor(h: Hedef) { this.x = h.x; this.z = h.z; this.yon = h.yon }

  yerlestir(h: Hedef) { this.x = h.x; this.z = h.z; this.yon = h.yon; this.hiz = 0; this.otur = this.pay = 0; this.koltuk = null; this.kalkti = true }

  /** dt gerçek saniye, kat simülasyon hızı (1 = gerçek zaman). İstenen koltuk yoksa null. */
  adim(dt: number, kat: number, h: Hedef, istenen: Koltuk | null) {
    if (dt <= 0) return
    const k = Math.max(1, kat), ox = this.x, oz = this.z
    if (this.koltuk && istenen?.id !== this.koltuk.id) {
      // kalk: ayaklar yerinde, gövde öne gelir
      this.pay = Math.max(0, this.pay - (dt * k) / OTURMA_SN)
      if (this.pay === 0) { this.koltuk = null; this.kalkti = true }
    } else if (istenen && !this.koltuk && this.kalkti) {
      this.git(dt, k, istenen.onX, istenen.onZ, 1.15 * k)
      if (Math.hypot(istenen.onX - this.x, istenen.onZ - this.z) < 0.04) {
        this.don(dt, k, istenen.yon, 5)
        if (Math.abs(aciFark(istenen.yon, this.yon)) < 0.12) { this.koltuk = istenen; this.kalkti = false }
      } else this.don(dt, k, Math.atan2(istenen.onX - this.x, istenen.onZ - this.z), 8)
    } else if (this.koltuk) this.pay = Math.min(1, this.pay + (dt * k) / OTURMA_SN)

    if (this.koltuk) {
      const q = this.koltuk, u = yumusak(this.pay)
      this.x = q.onX + (q.x - q.onX) * u; this.z = q.onZ + (q.z - q.onZ) * u; this.yon += aciFark(q.yon, this.yon) * Math.min(1, dt * 8 * k)
      this.otur = u; this.hiz = 0
      return
    }
    this.otur = 0
    if (!istenen) {
      if (Math.hypot(h.x - this.x, h.z - this.z) > SICRA) { this.yerlestir(h); return }
      this.git(dt, k, h.x, h.z, 2.3 * k)
      const vx = (this.x - ox) / dt, vz = (this.z - oz) / dt
      this.don(dt, k, Math.hypot(vx, vz) > 0.25 ? Math.atan2(vx, vz) : h.yon, 7)
    }
    this.hiz = Math.hypot(this.x - ox, this.z - oz) / dt
  }

  /** Hedefe yaklaştıkça yavaşlayarak ilerler; en çok `enHizli`. */
  private git(dt: number, k: number, x: number, z: number, enHizli: number) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz)
    if (d < 0.02) return
    const a = Math.min(d, enHizli * dt, Math.max(d * (1 - Math.exp(-dt * 5 * k)), 0.12 * k * dt)) / d
    this.x += dx * a; this.z += dz * a
  }
  private don(dt: number, k: number, yon: number, sertlik: number) { this.yon += aciFark(yon, this.yon) * (1 - Math.exp(-dt * sertlik * Math.sqrt(k))) }
}

/** Ekranda görünen yer; kamera kişiyi buradan izler. */
export const gorunen = new Map<number, { x: number; z: number; y: number }>()
