// Arazinin yüksekliği: arkadaki tepeler ve düz saha. Sahne, yürüyüş ve sürüş aynı formülü kullanır.
import data from '../../../data/terminal.json'

const PZ = data.sim.apron.pist.z
const yumusak = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Tepe ağının köşesindeki yükseklik (−0,3 düz arazidir). */
export function tepe(x: number, z: number) {
  const d = Math.hypot(x / 1.2, z + 40)
  // pist ve yaklaşma hattı boyunca arazi düz; ağın kenarında tepeler sıfıra iner
  const f = yumusak(d, 260, 520) * yumusak(Math.abs(z - PZ - 25), 110, 260) * (1 - yumusak(Math.max(Math.abs(x), Math.abs(z)), 660, 790))
  const n = Math.sin(x * 0.011) * Math.cos(z * 0.013) + 0.6 * Math.sin(x * 0.027 + z * 0.019) + 0.3 * Math.sin(x * 0.051 - z * 0.04)
  return -0.3 + f * (18 + n * 16)
}
/** Basılan zemin: düz saha 0, dışında tepe. */
export const arazi = (x: number, z: number) => Math.max(0, tepe(x, z) - 0.03)
