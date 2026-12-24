// Yürüyüş kurallarıyla uçtan uca yollar: tuşa basan bir kişi gibi yön bularak ilerler (60 kare/sn).
import { terminal } from '../../web/src/data/terminal'
import { alanAdi, engel, GIRIS, yuru, type Konum } from '../../web/src/yuru/engel'
const N = (terminal as any).sim.nodes as Record<string, number[]>, W = (r: number, a: number): [number, number] => [-33.8 + r * Math.sin(a * Math.PI / 180), -2 + r * Math.cos(a * Math.PI / 180)], E = (r: number, a: number): [number, number] => [29.26 + r * Math.cos(a * Math.PI / 180), 0.47 + r * Math.sin(a * Math.PI / 180)]
const n = (...k: string[]) => k.map((q) => [N[q][0], N[q][2]] as [number, number]); const dizi = (a: number, b: number, s: number) => { const o: number[] = []; for (let x = a; s > 0 ? x <= b : x >= b; x += s) o.push(x); return o }
/** Zemin katta engellerden kaçan en kısa yol (kişinin gözüyle bulacağı yol). */
function yolBul(B: [number, number], H: [number, number]) {
  const A = 0.12, on = new Map<string, string>(), ilk = [Math.round(B[0] / A), Math.round(B[1] / A)]; let q = [ilk], son = ''; on.set(ilk.join(), '')
  while (q.length && !son) { const y: number[][] = []; for (const [i, j] of q) { if (Math.hypot(i * A - H[0], j * A - H[1]) < 0.3) { son = `${i},${j}`; break } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + a},${j + b}`; if (on.has(k) || engel((i + a) * A, (j + b) * A, 0, terminal.items)) continue; on.set(k, `${i},${j}`); y.push([i + a, j + b]) } } q = y }
  const yol: [number, number][] = []; for (let k = son; k; k = on.get(k)!) yol.push(k.split(',').map((v) => +v * A) as [number, number]); return yol.reverse().filter((_, i) => i % 4 === 0)
}
const yollar: [string, [number, number][]][] = [
  ['giriş → bekleme salonu', n('D_out', 'D_door', 'D_in', 'H1', 'H2', 'PD', 'PD2', 'X1', 'XP1', 'XP2', 'X3', 'K1', 'r1_0', 'K2')],
  ['bekleme → lounge', yolBul(n('K2')[0], n('L_g')[0])],
  ['lounge → doğu merdiveni → süit 5', [...yolBul(n('L_g')[0], E(14.8, -54)), ...dizi(-53, -19, 3).map((a) => E(14.8, a)), [44.5, -1.5], [44.4, 0.45], [40, 0.45], [37.4, 0.9], ...dizi(20, 117, 6).map((a) => E(7.0, a)), E(7.0, 117.4), E(8.6, 117.4), E(10.4, 117)]],
  ['girişten batıya → dairesel merdiven → restoran', [...n('X3', 'K1', 'r9_0', 'W_a', 'W_b', 'W_d', 'W_e'), W(4.6, 140), W(4.6, 190), W(2.9, 200), ...dizi(212, 505, 7).map((a) => W(2.87, a)), W(3.4, 520), W(5.0, 535), [-38.2, -7.4], [-41.5, -9.4]]],
  // masaja çıkan misafirin simülasyondaki yolu
  ['bardan → dairesel merdiven → spa', n('W_d', 'W_e', 'W_f', 'MA0', 'MA1', 'MA2', ...dizi(0, 20, 1).map((i) => `MB${i}`), 'MU0', 'MU1', 'MU2', 'MK', 'MI', 'SM')],
]
let k: Konum = { x: GIRIS[0], y: 0, z: GIRIS[1] }, hata = 0
for (const [ad, yol] of yollar) {
  if (ad.startsWith('bardan')) k = { x: N.W_d[0], y: 0, z: N.W_d[2] }
  if (ad.startsWith('girişten')) k = { x: N.X3[0], y: 0, z: N.X3[2] }
  let s = 0, m = 0, takildi = ''
  for (const [x, z] of yol) { let bek = 0; for (;;) { const dx = x - k.x, dz = z - k.z, l = Math.hypot(dx, dz); if (l < 0.3) break; const o = k; k = yuru(k, (dx / l) * 0.04, (dz / l) * 0.04, terminal.items); const g = Math.hypot(k.x - o.x, k.z - o.z); m += g; s += 1 / 60; if (g < 0.004 && ++bek > 30 || s > 200) { takildi = `takıldı (${k.x.toFixed(1)}, ${k.z.toFixed(1)}, ${k.y.toFixed(1)}) hedef ${x.toFixed(1)}, ${z.toFixed(1)}`; break } } if (takildi) break }
  if (takildi) hata++; console.log(takildi ? 'HATA' : 'tamam', ad, m.toFixed(0) + ' m', s.toFixed(0) + ' sn', '→', alanAdi(k), 'y', k.y.toFixed(1), takildi)
}
process.exit(hata)
