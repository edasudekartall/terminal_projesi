// Kadro: simülasyondaki tür ve şablondan görünüş. Aynı şablonda da yüz, saç, renk ve boy kişiden kişiye değişir.
import type { Renkler } from './oyuncu'

export interface Gorunum { sablon: string; boy: number; renkler: Renkler; tohum: number; cocuk?: boolean; etek?: boolean; kavrar?: boolean; canta?: string }
const sec = <T>(l: T[], n: number) => l[n % l.length]
const karma = (n: number) => { let h = Math.imul(n + 11, 2654435761) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; return (h ^ (h >>> 13)) >>> 0 }

const KOYU = new Set(['k3', 'k6', 'e2']) // koyu tenli yüzler kendi dokusunun rengini kullanır
const TEN = ['#f0ccb4', '#e9c6ad', '#d9b094']
const SAC = [['#2b1f19', '#2a1e17'], ['#4e382a', '#3b2a20'], ['#664a33', '#4a3526'], ['#1c1513', '#1a1410'], ['#8a6a46', '#6b5534']]
const SIYAH = '#1c1a19'

/** Ten ve saç, yüze göre. */
const yuz = (sablon: string, n: number): Renkler => {
  if (KOYU.has(sablon)) return { ten: '#ffffff', sac: sec(['#17120f', '#231811'], n), kas: '#151010' }
  const [sac, kas] = sec(SAC, n)
  return { ten: sec(TEN, n >>> 3), sac, kas }
}

/** Hizmet memuru: turuncu ceket ve etek, beyaz bluz, yakada broş (desen modelin dokusunda); saç toplu ya da düz küt. Logosuz. */
const GE: [string, Renkler][] = [
  ['ge1', { sac: '#3a281d', kas: '#3a281c', ten: '#ecc9b0' }], ['ge2', { sac: '#231915', kas: '#1f1713', ten: '#efcdb6' }], ['ge3', { sac: '#17120f', kas: '#151010', ten: '#ffffff' }],
]
/** Dördüncü memur kumral. */
const GE4: [string, Renkler] = ['ge2', { sac: '#6b4a30', kas: '#4a3526', ten: '#f0d0ba' }]
/** Bell Attendant: siyah yelek, beyaz üst, siyah kravat. */
const BELL: [string, Renkler][] = [['e3', { sac: '#3a2a20', kas: '#2c2019', ten: '#e6c0a4', duz: true }], ['e2', { sac: '#17120f', kas: '#151010', ten: '#ffffff', duz: true }],
  ['e3', { sac: '#17130f', kas: '#15110f', ten: '#d3a684', duz: true }], ['e2', { sac: '#2b211b', kas: '#1c1512', ten: '#ffffff', duz: true }]]
/** Güvenlik: lacivert yelek ve pantolon, açık mavi gömlek, koyu kravat. Pasaport memuru: lacivert ceket, beyaz gömlek. Armasız ve yazısız. */
const GUVENLIK: [string, Renkler][] = [['e3', { sac: '#241a14', kas: '#1d1612', ten: '#e2ba9c' }], ['k2', { sac: '#2a1e17', kas: '#2a1e17', ten: '#ecc9b0' }], ['e2', { sac: '#17120f', kas: '#151010', ten: '#ffffff' }], ['e3', { sac: '#4e382a', kas: '#3b2a20', ten: '#ecc9b0' }], ['e2', { sac: '#231811', kas: '#151010', ten: '#ffffff' }], ['k6', { sac: '#17120f', kas: '#151010', ten: '#ffffff' }], ['e3', { sac: '#6f6a64', kas: '#4d4843', ten: '#dcb394' }]]
const PASAPORT: [string, Renkler][] = [['e3', { sac: '#1c1513', kas: '#1a1410', ten: '#e6c0a4' }], ['k2', { sac: '#4e382a', kas: '#3b2a20', ten: '#f0ccb4' }], ['e2', { sac: '#17120f', kas: '#151010', ten: '#ffffff' }], ['k6', { sac: '#17120f', kas: '#151010', ten: '#ffffff' }], ['e3', { sac: '#4a4540', kas: '#38332f', ten: '#dcb394' }]]

const TAKIM = ['#23262e', '#2b3140', '#3a3a3c', '#2f2a28'], UST = ['#8a5f52', '#56707e', '#6f7a62', '#b9ab98', '#7d6a80', '#3f5a63', '#a98f6c'], ALT = ['#2c3240', '#4a5b74', '#2a2a2c', '#8a7a64', '#3b3a3c'], CANTA = ['#5b3a28', '#1f1d1c', '#a98a62']

/** Kışlık mont: yetişkin aile üyelerinin dörtte üçünde. */
const MONT = ['#3b4a3f', '#5a4632', '#2f3b52', '#6b3a34', '#4a4a4c']
const mont = (n: number, n2: number): Renkler => ((n >>> 3) % 4 ? { kat: 'ceket', ceket: sec(MONT, n2 >>> 7) } : {})

export function gorunumSec(kind: number, template: number, id: number): Gorunum {
  const g = sec1(kind, template, id)
  return { ...g, etek: g.sablon === 'k4' || kind === 1, kavrar: kind === 2 }
}
function sec1(kind: number, template: number, id: number): Gorunum {
  const n = karma(id), n2 = karma(id * 7 + 3), sapma = ((n2 >>> 5) % 9) / 100 - 0.04
  if (kind === 1) { const [sablon, r] = template === 3 ? GE4 : GE[template % 3]; return { sablon, boy: 1.68 + template * 0.015, tohum: n % 97, renkler: { ...r, utulu: true, ayakkabi: SIYAH } } }
  if (kind === 2) { const [sablon, r] = BELL[template % BELL.length]; return { sablon, boy: 1.79, tohum: n % 97, renkler: { ...r, ust: '#f1f0ee', kat: 'yelek', ceket: '#17181b', kravat: sablon === 'e3' ? '#17181b' : undefined, alt: '#17181b', ayakkabi: SIYAH } } }
  if (kind === 4) { const [sablon, r] = GUVENLIK[template % GUVENLIK.length], kadin = sablon[0] === 'k'; return { sablon, boy: kadin ? 1.7 : 1.81, tohum: n % 97, renkler: { ...r, duz: true, ust: '#b9cbe0', kat: 'yelek', ceket: '#18233c', kravat: kadin ? undefined : '#10182b', alt: '#1a2338', ayakkabi: SIYAH } } }
  if (kind === 5) { const [sablon, r] = PASAPORT[template % PASAPORT.length], kadin = sablon[0] === 'k'; return { sablon, boy: kadin ? 1.68 : 1.78, tohum: n % 97, renkler: { ...r, duz: true, ust: '#f1f2f4', kat: 'ceket', ceket: '#1f2f52', kravat: kadin ? undefined : '#141d33', alt: '#1c2640', ayakkabi: SIYAH } } }
  // spa görevlisi: krem tunik, adaçayı yeşili pantolon
  if (kind === 6) return { sablon: 'k2', boy: 1.69, tohum: n % 97, renkler: { sac: '#4e382a', kas: '#3b2a20', ten: '#ecc9b0', duz: true, utulu: true, ust: '#f6f2ea', kat: 'ceket', ceket: '#ece4d4', alt: '#5f7465', ayakkabi: '#ece6da' } }
  switch (template) {
    case 0: { // iş insanı: takım elbise
      const kadin = n % 3 === 0, sablon = kadin ? sec(['k2', 'k4', 'k6'], n2) : sec(['e2', 'e3', 'e2'], n2), renk = sec(TAKIM, n >>> 4), y = yuz(sablon, n >>> 6)
      if (!kadin && !KOYU.has(sablon) && n2 % 3 === 0) { y.sac = '#6f6a64'; y.kas = '#4d4843' } // kır saç
      return { sablon, boy: (kadin ? 1.68 : 1.79) + sapma, tohum: n % 97, renkler: { ...y, ust: sec(['#f4f4f2', '#dfe6ee', '#efe9df'], n >>> 9), duz: true, kat: 'ceket', ceket: renk, alt: renk, ayakkabi: SIYAH }, canta: kadin ? sec(CANTA, n >>> 11) : undefined }
    }
    case 1: { // beyaz elbiseli misafir
      const renk = sec(['#f5f1ea', '#efe8dc', '#f3efec'], n)
      return { sablon: 'k4', boy: 1.7 + sapma, tohum: n % 97, renkler: { ...yuz('k4', n >>> 5), ust: renk, alt: renk, duz: true, ayakkabi: '#d9cbb8' }, canta: sec(CANTA, n2) }
    }
    case 2: { const sablon = sec(['e1', 'e3', 'e1'], n); return { sablon, boy: 1.8 + sapma, tohum: n % 97, renkler: { ...yuz(sablon, n >>> 5), ust: sec(sablon === 'e1' ? ['#4d5661', '#5a5347', '#3f4a40'] : UST, n2), ...mont(n, n2), alt: sec(ALT, n >>> 9), ayakkabi: '#3a2c22' } } }
    case 3: { const sablon = sec(['k1', 'k7', 'k5', 'k2', 'k3', 'k6'], n); return { sablon, boy: 1.67 + sapma, tohum: n % 97, renkler: { ...yuz(sablon, n >>> 5), ust: sec(UST, n2), ...mont(n, n2), alt: sablon === 'k3' || sablon === 'k5' ? '#5d7290' : sec(ALT, n >>> 9), ayakkabi: sec(['#e6dccb', '#2a2422', '#7a5a42'], n >>> 12) }, canta: sec(CANTA, n >>> 10) } }
    default: { const sablon = sec(['e3', 'k5'], n); return { sablon, boy: 1.2 + sapma, cocuk: true, tohum: n % 97, renkler: { ...yuz(sablon, n >>> 5), ust: sec(['#c9574a', '#4d86a8', '#e0b04c', '#6a9a6b'], n2), alt: '#47607f', ayakkabi: '#f0ece4' } } }
  }
}
