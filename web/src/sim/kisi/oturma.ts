// Kim nereye oturur: simülasyon kişiyi bekleme noktasına götürür, burada en yakın boş koltuk seçilir.
import { catalogById, DEG } from '../../data/terminal'
import type { Item } from '../../data/types'

/** Oturma yüzeyi (m) ve varsa ayak basamağı; ölçüler tools/blender/mobilya.py modellerinden. */
const YUZEY: Record<string, { y: number; basamak?: number; sikisik?: boolean; geri?: number }> = {
  'kanepe-yesil': { y: 0.45 }, 'koyu-berjer': { y: 0.42 }, 'yumurta-koltuk': { y: 0.45, geri: 0.15 }, 'kapson-koltuk': { y: 0.47, geri: 0.13 }, 'tub-koltuk': { y: 0.44, geri: 0.1 }, 'taba-koltuk': { y: 0.47, sikisik: true },
  'bordo-koltuk': { y: 0.48, sikisik: true }, 'yesil-tabure': { y: 0.78, basamak: 0.25 }, 'bordo-tabure': { y: 0.76, basamak: 0.3 }, 'taba-berjer': { y: 0.44 }, 'kanepe-desenli': { y: 0.45 }, 'puro-koltugu': { y: 0.46 },
  'ofis-koltugu': { y: 0.53, sikisik: true },
}
export interface Koltuk {
  id: string; x: number; z: number; yon: number; y: number; basamak: number
  /** Oturmadan önce durulan nokta: açık koltukta önü, masaya dayalı sandalyede yanı. */
  onX: number; onZ: number
}
/** Kalçanın koltuk ortasından arkaya payı. */
const GERI = 0.07
/** Ayakların kalçadan öne payı: otururken kök bu kadar geri gider, ayaklar yerinde kalır. */
export const ON = 0.45

const MESAFE = 3.2
/** Eşya listesinden giriş katındaki koltuklar; liste değişince yeniden kurulur. */
let kaynak: Item[] | null = null, liste: (Koltuk & { tur: string })[] = []
export function koltuklar(items: Item[]) {
  if (items === kaynak) return liste
  kaynak = items; liste = []
  for (const i of items) {
    const t = YUZEY[i.catalogId]
    if (!t || i.floorId !== 'giris' || i.position[1] > 0.5) continue
    const yon = i.rotation * DEG, s = Math.sin(yon), c = Math.cos(yon), g = t.geri ?? GERI, x = i.position[0] - s * g, z = i.position[2] - c * g
    // sıkışık: masa önü kapalı, yandan girilir
    const on = t.sikisik ? 0.12 : ON, yan = t.sikisik ? 0.62 : 0
    liste.push({ id: i.id, tur: i.catalogId, x, z, yon, y: t.y, basamak: t.basamak ?? 0, onX: x + s * on + c * yan, onZ: z + c * on - s * yan })
  }
  return liste
}

/** (x, z) yakınındaki en yakın boş koltuk. `personel` yalnız ofis koltuğuna, misafir ofis koltuğu dışına oturur. */
export function koltukBul(items: Item[], x: number, z: number, dolu: Set<string>, personel = false, mesafe = MESAFE): Koltuk | null {
  let en: Koltuk | null = null, eu = mesafe
  for (const k of koltuklar(items)) {
    if (dolu.has(k.id) || (k.tur === 'ofis-koltugu') !== personel) continue
    const u = Math.hypot(k.x - x, k.z - z)
    if (u < eu) { eu = u; en = k }
  }
  return en
}

/** (x, z) çevresinde `pay` kadar yer bir eşyayla çakışıyor mu (giriş katı). */
export function esyaVar(items: Item[], x: number, z: number, pay: number) {
  return items.some((i) => {
    if (i.floorId !== 'giris' || i.position[1] > 1) return false
    const o = catalogById.get(i.catalogId)?.dims, dx = x - i.position[0], dz = z - i.position[2]
    if (!o || o.h < 0.15 || Math.hypot(dx, dz) > Math.hypot(o.w, o.d) / 2 + pay) return false
    const yon = i.rotation * DEG, s = Math.sin(yon), c = Math.cos(yon)
    return Math.abs(dx * c - dz * s) < o.w / 2 + pay && Math.abs(dx * s + dz * c) < o.d / 2 + pay
  })
}
