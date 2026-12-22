// Bina geometrisi ve mekânsal model.
//
// Koordinatlar metre: +x doğu, +z güney (yol tarafı), -z kuzey (apron tarafı), y yukarı.
// Ölçek, C-VIP Terminal sunumu s.16'daki iki yarıçap etiketinden alındı:
// batı lobu r:1670 (16,70 m) ve orta hacim r:1900 (19,00 m). Diğer tüm konumlar
// s.15 ve s.16 planlarından orantıyla okunmuştur.

export type Confidence = 'verified' | 'visual' | 'assumption'

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  verified: 'Doğrulanmış',
  visual: 'Görsel yorum',
  assumption: 'Varsayım',
}

export interface Lobe {
  id: 'west' | 'center' | 'east'
  name: string
  x: number
  z: number
  r: number
  rConfidence: Confidence
  /** Çatı kabuğu parametreleri (renderlardan yorum, ölçü yok). */
  roof: { mid: number; amp: number; phase: number; crown: number }
}

export const LOBES: Lobe[] = [
  { id: 'west', name: 'Batı lobu', x: -34.7, z: -1.0, r: 16.7, rConfidence: 'verified',
    roof: { mid: 11.5, amp: 4.5, phase: 2.6, crown: 12.5 } },
  { id: 'center', name: 'Orta hacim', x: 0, z: 0, r: 19.0, rConfidence: 'verified',
    roof: { mid: 14.5, amp: 5.0, phase: 0.6, crown: 15.5 } },
  { id: 'east', name: 'Doğu lobu', x: 34.7, z: 1.5, r: 16.5, rConfidence: 'visual',
    roof: { mid: 11.0, amp: 4.5, phase: -0.6, crown: 12.0 } },
]

/** Asma kat döşeme kotu. Planda +5,50 kot etiketleri görülüyor (görsel yorum). */
export const MEZZANINE_Y = 5.5
export const EYE_HEIGHT = 1.7

/** Çatının dış saçak payı (lob yarıçapına oranla). */
export const ROOF_OVERHANG = 1.14

/** Kabuk yüksekliği: merkezde `crown`, kenarda dalgalanan bir saçak. */
export function roofHeight(lobe: Lobe, rNorm: number, theta: number) {
  const { mid, amp, phase, crown } = lobe.roof
  const edge = mid + amp * Math.cos(2 * (theta - phase))
  return crown + (edge - crown) * Math.pow(Math.min(rNorm, 1.2), 1.6)
}

/** Kabuğun yere indiği huni kolonların açıları (saçağın en alçak noktaları). */
export function funnelAngles(lobe: Lobe) {
  return [lobe.roof.phase + Math.PI / 2, lobe.roof.phase - Math.PI / 2]
}

export type Floor = 'exterior' | 'ground' | 'mezzanine' | 'basement' | 'airside'

export const FLOORS: { id: Floor; label: string; hint: string }[] = [
  { id: 'exterior', label: 'Dış görünüm', hint: 'Bina, yol ve peyzaj' },
  { id: 'ground', label: 'Giriş katı', hint: 'Sunum s.15' },
  { id: 'mezzanine', label: 'Asma kat', hint: 'Sunum s.16' },
  { id: 'basement', label: 'Bodrum', hint: 'Kaynak yok, modellenmedi' },
  { id: 'airside', label: 'Apron', hint: 'Sunum s.17, görsel yorum' },
]

export type ZoneKind =
  | 'reception' | 'checkin' | 'security' | 'passport' | 'customs' | 'dutyfree'
  | 'terrace' | 'cigar' | 'restaurant' | 'bar' | 'stair' | 'waiting' | 'wc'
  | 'prayer' | 'crew' | 'baggage' | 'lounge' | 'suite' | 'meeting' | 'spa'
  | 'gate' | 'entrance' | 'transfer'

export interface Zone {
  id: string
  name: string
  floor: 'ground' | 'mezzanine' | 'site'
  kind: ZoneKind
  x: number
  z: number
  confidence: Confidence
  source: string
  note?: string
}

const g = 'ground' as const
const m = 'mezzanine' as const

export const ZONES: Zone[] = [
  // --- Giriş katı (sunum s.15) ---
  { id: 'entrance', name: 'Ana giriş ve araç bırakma', floor: 'site', kind: 'entrance', x: 0, z: 27, confidence: 'visual', source: 's.2, s.12, s.17', note: 'Giriş kanopisi orta lobun güneyinde. Vale teslim noktasının tam yeri belli değil.' },
  { id: 'reception', name: 'Karşılama masası', floor: g, kind: 'reception', x: -13.2, z: 16.7, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'checkin', name: 'Check-in', floor: g, kind: 'checkin', x: 2.8, z: 4.5, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'security', name: 'Güvenlik kontrol', floor: g, kind: 'security', x: -11.1, z: 3.8, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'customs', name: 'Gümrük', floor: g, kind: 'customs', x: -18.0, z: 6.3, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'passport-dep', name: 'Pasaport kontrol (gidiş)', floor: g, kind: 'passport', x: -7.6, z: 9.4, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'dutyfree-center', name: 'Duty Free', floor: g, kind: 'dutyfree', x: 0.7, z: -3.5, confidence: 'verified', source: 's.15 (etiketli)', note: 'Orta hacimde, s.6 renderındaki dairesel raf ünitesi.' },
  { id: 'dutyfree-east', name: 'Duty Free (doğu)', floor: g, kind: 'dutyfree', x: 16.7, z: -8.3, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'terrace-north', name: 'Sigara terası (kuzey)', floor: g, kind: 'terrace', x: -17.4, z: -15.5, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'terrace-nw', name: 'Sigara terası (kuzeybatı)', floor: g, kind: 'terrace', x: -36.8, z: -19.0, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'terrace-ne', name: 'Sigara terası (kuzeydoğu)', floor: g, kind: 'terrace', x: 31.3, z: -16.5, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'cigar', name: 'Puro & şarap deneyim alanı', floor: g, kind: 'cigar', x: -39.2, z: -10.5, confidence: 'verified', source: 's.15 (etiketli), s.7 render' },
  { id: 'alacarte-bar', name: 'A la Carte & Bar', floor: g, kind: 'bar', x: -24.0, z: -7.5, confidence: 'verified', source: 's.15 (etiketli), s.4 render' },
  { id: 'stair-west', name: 'Dairesel merdiven (batı)', floor: g, kind: 'stair', x: -34.7, z: -1.0, confidence: 'visual', source: 's.15 plan sembolü, s.8 render' },
  { id: 'transfer', name: 'Transfer yolcu girişi', floor: g, kind: 'transfer', x: -42.4, z: -4.9, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'passport-arr', name: 'Pasaport kontrol (geliş)', floor: g, kind: 'passport', x: -47.0, z: 3.8, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'dutyfree-west', name: 'Duty Free (geliş)', floor: g, kind: 'dutyfree', x: -41.7, z: 8.3, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'waiting', name: 'Bekleme alanı, duş ve WC', floor: g, kind: 'waiting', x: -27.5, z: 8.5, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'lounge', name: 'Lounge', floor: g, kind: 'lounge', x: 31.3, z: 1.4, confidence: 'visual', source: 's.9 render, s.12 kuşbakışı', note: 'Planda etiket yok; katmanlı halka avizeli lounge renderı ile kuşbakışı görünüm eşleştirildi.' },
  { id: 'restaurant-east', name: 'Alakart restoran (doğu)', floor: g, kind: 'restaurant', x: 38.2, z: -9.7, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'prayer-ground', name: 'Mescit', floor: g, kind: 'prayer', x: 24.3, z: 10.1, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'wc-east', name: 'WC', floor: g, kind: 'wc', x: 29.9, z: 13.2, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'crew-lounge', name: 'Crew lounge', floor: g, kind: 'crew', x: 37.5, z: 8.3, confidence: 'verified', source: 's.15 (etiketli)' },
  { id: 'baggage-screening', name: 'Bagaj tarama', floor: g, kind: 'baggage', x: 40.5, z: 12.5, confidence: 'verified', source: 's.15 (etiketli)', note: 'Bagaj bekleme odasının yeri planda ayrıca gösterilmiyor.' },
  { id: 'departure-gate', name: 'Gidiş çıkışı (apron)', floor: g, kind: 'gate', x: 3.5, z: -18.0, confidence: 'verified', source: 's.15 kırmızı gidiş okları' },

  // --- Asma kat (sunum s.16) ---
  { id: 'suite-1', name: 'Suit 1', floor: m, kind: 'suite', x: -46.5, z: 3.9, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'suite-2', name: 'Suit 2', floor: m, kind: 'suite', x: -43.0, z: 9.5, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'suite-3', name: 'Suit 3', floor: m, kind: 'suite', x: -36.5, z: 12.5, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'suite-4', name: 'Suit 4', floor: m, kind: 'suite', x: -28.0, z: 10.5, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'cabin-crew', name: 'Cabin crew', floor: m, kind: 'crew', x: -25.5, z: 1.7, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'spa', name: 'SPA & Wellness', floor: m, kind: 'spa', x: -25.8, z: -9.2, confidence: 'verified', source: 's.16 (etiketli), s.8 render' },
  { id: 'prayer-mezz', name: 'Mescit (asma kat)', floor: m, kind: 'prayer', x: -29.2, z: -13.5, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'bar-mezz', name: 'Bar', floor: m, kind: 'bar', x: -36.5, z: -11.0, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'alacarte-mezz', name: 'Ücretli A la Carte', floor: m, kind: 'restaurant', x: -42.0, z: -6.5, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'terrace-mezz-w', name: 'Sigara terası (asma kat batı)', floor: m, kind: 'terrace', x: -44.0, z: -15.5, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'meeting', name: 'Toplantı odası', floor: m, kind: 'meeting', x: 21.5, z: 7.0, confidence: 'verified', source: 's.16 (etiketli), s.10 render' },
  { id: 'suite-5', name: 'Suit 5', floor: m, kind: 'suite', x: 24.5, z: 12.5, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'suite-6', name: 'Suit 6', floor: m, kind: 'suite', x: 30.0, z: 14.5, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'suite-7', name: 'Suit 7', floor: m, kind: 'suite', x: 36.0, z: 14.0, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'suite-8', name: 'Suit 8', floor: m, kind: 'suite', x: 41.5, z: 9.5, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'terrace-mezz-e', name: 'Sigara terası (asma kat doğu)', floor: m, kind: 'terrace', x: 48.5, z: 2.0, confidence: 'verified', source: 's.16 (etiketli)' },
  { id: 'stair-east', name: 'Merdiven ve asansör (doğu)', floor: m, kind: 'stair', x: 42.5, z: 3.0, confidence: 'verified', source: 's.16 plan sembolü' },
]

/** Asma kat döşemeleri (halka dilimleri), s.16'dan. */
export const MEZZANINE_SLABS = [
  // Batı lobu: neredeyse tam disk, ortada merdiven boşluğu.
  { lobe: 'west' as const, inner: 4.2, outer: 16.7, start: 0, length: Math.PI * 2 },
  // Doğu lobu: güney yayında halka (toplantı odası + suit 5–8), doğuda teras.
  { lobe: 'east' as const, inner: 8.5, outer: 16.5, start: -0.35, length: Math.PI * 1.25 },
]

/** Asma kattaki suit duvarları: lob merkezinden açı aralıkları (radyan, x ekseninden saat yönünde, +z güney). */
export const SUITE_WALLS = {
  west: [2.45, 2.15, 1.75, 1.35, 0.95],
  east: [2.55, 2.1, 1.7, 1.3, 0.9, 0.45],
}

export const CATEGORY_COLOR: Partial<Record<ZoneKind, string>> & { default: string } = {
  reception: '#e7b56a', checkin: '#e7b56a', security: '#8fb4d9', passport: '#8fb4d9', customs: '#8fb4d9',
  dutyfree: '#c9a7e0', lounge: '#e7b56a', restaurant: '#e59a7a', bar: '#e59a7a', cigar: '#e59a7a',
  suite: '#f1d39a', meeting: '#f1d39a', spa: '#9ed3c3', baggage: '#c7c2b8', gate: '#8fb4d9',
  default: '#bdb6aa',
}
