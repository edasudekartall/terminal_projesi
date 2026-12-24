// Girişten yürüyerek nerelere ulaşılıyor? Yürüyüş kurallarıyla (engel.ts) taşma doldurması.
import { terminal } from '../../web/src/data/terminal'
import { asansorde, engel, GIRIS, icinde, zemin } from '../../web/src/yuru/engel'
const A = 0.12, items = terminal.items, t0 = Date.now(); const gor = new Map<string, number>(); const q: [number, number, number][] = [[Math.round(GIRIS[0] / A), Math.round(GIRIS[1] / A), 0]]; const kay = (i: number, j: number, y: number) => `${i},${j},${Math.round(y * 2)}`
const merdivensiz = process.argv.includes('asansorsuz'); const ned = new Map<string, number>()
while (q.length) {
  const [i, j, y] = q.pop()!
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = (i + a) * A, z = (j + b) * A; if (Math.abs(x) > 62 || Math.abs(z) > 32) continue
    const ny = zemin(x, z, y); if (ny < y - 0.55) continue
    const k = kay(i + a, j + b, ny); if (gor.has(k)) continue
    const e = engel(x, z, ny, items); if (e) { ned.set(e, (ned.get(e) ?? 0) + 1); continue }
    gor.set(k, ny); q.push([i + a, j + b, ny])
  }
}
const N = [...gor.entries()].map(([k, y]) => { const [i, j] = k.split(',').map(Number); return [i * A, j * A, y] }); console.log('nokta', N.length, Date.now() - t0, 'ms')
for (const s of terminal.spaces) { const kat = s.floorId === 'asma'; let v = 0, bos = 0; const xs = s.polygon.map((p) => p[0]), zs = s.polygon.map((p) => p[1]); for (const [x, z, y] of N) if ((y > 2) === kat && icinde(s.polygon, x, z)) v++; for (let x = Math.min(...xs); x < Math.max(...xs); x += A * 2) for (let z = Math.min(...zs); z < Math.max(...zs); z += A * 2) if (icinde(s.polygon, x, z)) { const y = zemin(x, z, kat ? 5.6 : 0); if ((y > 2) === kat && !engel(x, z, y, items)) bos += 4 } console.log(s.id.padEnd(18), kat ? 'asma ' : 'giriş', v ? 'ulaşılır' : 'ULAŞILMAZ', Math.round((100 * v) / Math.max(1, bos)) + '%') }
console.log('asansör üst', N.some(([x, z, y]) => asansorde({ x, y, z }) === 'in'))
;(globalThis as any).NOK = N; if (process.env.HARITA) (await import('node:fs')).writeFileSync(process.env.HARITA, JSON.stringify(N.map((p) => p.map((v) => +v.toFixed(2)))))
