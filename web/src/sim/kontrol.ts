// Kontrol noktaları: motorun `kontrol()` çıktısı ve görevlilerin iş yerleri (yerler data/terminal.json, sim.kontrol).
import data from '../../../data/terminal.json'

/** 1 sırada, 2 eşyasını koyuyor, 3 dedektörde, 4 üstü aranıyor, 5 eşyasını alıyor, 6 geçti, 7 pasaportta, 8 bagaj x-ray, 9 masajda, 10 spa yolunda. */
export interface KontrolDurum { durum: number; nokta: number; bant: number | null; montsuz: boolean; oran: number }
export const KONTROL_ALAN = 6
/** Kontroldeki kişiler, kimliğe göre. */
export const kontroller = new Map<number, KontrolDurum>()
export function kontrolOku(ham: ArrayLike<number>, m = kontroller) {
  m.clear()
  for (let i = 0; i + KONTROL_ALAN <= ham.length; i += KONTROL_ALAN) m.set(ham[i], { durum: ham[i + 1], nokta: ham[i + 2], bant: ham[i + 3] < -90 ? null : ham[i + 3], montsuz: ham[i + 4] > 0, oran: ham[i + 5] })
  return m
}

const YAZI = ['', 'Güvenlik sırasında', 'Montunu, çantasını ve telefonunu tepsiye koyuyor', 'Metal dedektörden geçiyor', 'Üst araması yapılıyor', 'Eşyasını banttan alıyor', 'Güvenlikten geçti', 'Pasaport kontrolünde', 'Bagaj x-ray cihazında', 'Spada masaj yaptırıyor', 'Spaya gidip geliyor']
export const kontrolYazi = (k: KontrolDurum | undefined) => (k ? YAZI[k.durum] ?? '' : '')

export const HATLAR = data.sim.kontrol.hatlar, BAGAJ = data.sim.kontrol.bagaj
/** Masaj yatağı: yeri, üstündeki kişinin baş yönü ve kat yüksekliği. */
const yatak = data.items.find((i) => i.id === data.sim.spa.yatak)!
export const YATAK = { x: yatak.position[0], y: yatak.position[1], z: yatak.position[2], yon: data.sim.spa.yatis }
/** Güvenlik görevlisinin işi; şablon numarası görevli listesindeki sırasıdır. */
export const guvenlikIsi = (sablon: number) => data.sim.kontrol.gorevliler.filter((g) => g.tur === 'guvenlik')[sablon]?.gorev ?? 'nokta'
