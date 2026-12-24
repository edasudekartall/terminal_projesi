// Pist, taksi yolları ve park çizgileri. Ölçüler data/terminal.json içindeki sim.apron kaydından gelir (varsayım);
// motor da aynı kaydı kullandığı için uçaklar boyalı çizginin üstünden gider (engine/sim/src/ucak.rs).
import { useMemo } from 'react'
import * as THREE from 'three'
import data from '../../../data/terminal.json'
import { useApp } from '../store'
import { materials } from './materials'

const A = data.sim.apron
export const PIST = A.pist
type P2 = [number, number]

/** Köşeleri yuvarlatılmış çizgi (motordaki Iz ile aynı yöntem). */
function yuvarla(w: P2[], r: number[]) {
  const out: P2[] = [w[0]]
  for (let i = 1; i < w.length - 1; i++) {
    const b = new THREE.Vector2(...w[i]), u = new THREE.Vector2(...w[i - 1]).sub(b), v = new THREE.Vector2(...w[i + 1]).sub(b)
    const la = u.length(), lc = v.length()
    u.normalize(); v.normalize()
    const ic = Math.acos(THREE.MathUtils.clamp(u.dot(v), -1, 1))
    const t = Math.min(r[Math.min(i - 1, r.length - 1)] / Math.tan(ic / 2), la * 0.499, lc * 0.499), rr = t * Math.tan(ic / 2)
    const m = u.clone().add(v).normalize().multiplyScalar(rr / Math.sin(ic / 2)).add(b)
    const p = b.clone().addScaledVector(u, t).sub(m), q = b.clone().addScaledVector(v, t).sub(m)
    let da = q.angle() - p.angle()
    if (da > Math.PI) da -= 2 * Math.PI
    if (da < -Math.PI) da += 2 * Math.PI
    for (let k = 0; k <= 20; k++) { const g = p.angle() + (da * k) / 20; out.push([m.x + rr * Math.cos(g), m.y + rr * Math.sin(g)]) }
  }
  out.push(w[w.length - 1])
  return out
}

/** Çizgi boyunca sabit genişlikte şerit. */
function serit(p: P2[], w: number) {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = []
  p.forEach((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
    for (const s of [-1, 1]) { const x = q[0] + (n[0] * w * s) / 2, z = q[1] + (n[1] * w * s) / 2; pos.push(x, 0, z); uv.push(x / 6, z / 6); nor.push(0, 1, 0) }
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k) }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  return g
}

/** Uçak yollarının köşe noktaları (engine/sim/src/ucak.rs, Hava::park). */
const en = (A.parkZ - A.seritZ) / Math.sqrt(3)
const ANA: { w: P2[]; r: number[] }[] = [
  { w: [[A.cikisX - 160, PIST.z], [A.cikisX, PIST.z], [A.cikisX, A.taksiZ], [A.girisX, A.taksiZ], [A.girisX, A.seritZ], [A.ayrilisX + 60, A.seritZ]], r: [38, 26, 24, 20] },
  { w: [[A.park[0], A.seritZ], [A.ayrilisX, A.seritZ], [A.ayrilisX, A.taksiZ], [A.hizaX, A.taksiZ], [A.hizaX, PIST.z], [A.hizaX + 75, PIST.z]], r: [20, 24, 26, 26] },
]
/** Aydınlatma direklerinin x yerleri: park yerlerinin arası, servis yolunun güneyi. */
const DIREK = [41, -59, -159]
const PARK: P2[][] = A.park.map((x) => {
  const b = x - 6.6
  return [[b + 27.5 + en + 30, A.seritZ], [b + 27.5 + en, A.seritZ], [b + 27.5, A.parkZ], [b - 16.5, A.parkZ], [b - 16.5 - en, A.seritZ], [b - 16.5 - en - 30, A.seritZ]]
})

export function HavaSahasi() {
  const m = materials()
  const gece = useApp((s) => s.light) !== 'gunduz'
  const mat = useMemo(() => {
    // üst üste düz yüzeyler uzaktan titremesin
    const yuzey = (ana: THREE.MeshStandardMaterial, k: number) => { const c = ana.clone(); c.polygonOffset = true; c.polygonOffsetFactor = -k; c.polygonOffsetUnits = -4 * k; return c }
    return {
      yol: yuzey(m.asphalt, 1), pist: yuzey(m.asphalt, 2), beton: yuzey(m.apron, 1),
      beyaz: yuzey(new THREE.MeshStandardMaterial({ color: '#e9e9e4', roughness: 0.7 }), 4), sari: yuzey(new THREE.MeshStandardMaterial({ color: '#d8a92a', roughness: 0.7 }), 4),
      isik: new THREE.MeshBasicMaterial({ color: '#ffe9b8', toneMapped: false }), mavi: new THREE.MeshBasicMaterial({ color: '#4f86ff', toneMapped: false }),
    }
  }, [m])
  const g = useMemo(() => {
    const yollar = ANA.map((y) => yuvarla(y.w, y.r))
    return {
      pist: serit([[PIST.x0 - 30, PIST.z], [PIST.x1 + 30, PIST.z]], PIST.genislik + 6),
      yol: yollar.map((p) => serit(p, 19)),
      cizgi: [...yollar.map((p) => serit(p, 0.35)), ...PARK.map((p) => serit(yuvarla(p, [20]), 0.35)),
        // bekleme çizgileri
        serit([[A.hizaX - 9, A.pistBekleme], [A.hizaX + 9, A.pistBekleme]], 0.6), serit([[A.cikisX - 9, A.pistBekleme], [A.cikisX + 9, A.pistBekleme]], 0.6)],
    }
  }, [])
  const boya = useMemo(() => {
    const it: [number, number, number, number][] = [] // x, z, uzunluk, genişlik
    const { z, x0, x1, genislik: w } = PIST
    for (let x = x0 + 70; x < x1 - 60; x += 50) it.push([x + 15, z, 30, 0.9])
    for (const s of [-1, 1]) {
      it.push([(x0 + x1) / 2, z + s * (w / 2 - 1), x1 - x0, 0.9])
      for (const [uc, yon] of [[x0, 1], [x1, -1]]) {
        for (let k = 0; k < 6; k++) it.push([uc + yon * 22, z + s * (2.7 + k * 3), 30, 1.6])
        it.push([uc + yon * 260, z + s * 8, 45, 6])
        for (const d of [150, 400]) for (let k = 0; k < 2; k++) it.push([uc + yon * d, z + s * (7 + k * 3.2), 22, 1.8])
      }
    }
    return dizi(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat.beyaz, it.map(([x, q, l, b]) => [x, 0.03, q, l, 1, b]))
  }, [mat])
  const lambalar = useMemo(() => {
    const kure = new THREE.SphereGeometry(0.28, 8, 6), pist: number[][] = [], taksi: number[][] = []
    for (let x = PIST.x0; x <= PIST.x1; x += 50) for (const s of [-1, 1]) pist.push([x, 0.35, PIST.z + s * (PIST.genislik / 2 + 1.5), 1, 1, 1])
    for (let x = A.hizaX + 30; x <= A.cikisX - 40; x += 40) for (const s of [-1, 1]) {
      if (s > 0 && (Math.abs(x - A.ayrilisX) < 35 || Math.abs(x - A.girisX) < 35)) continue
      taksi.push([x, 0.3, A.taksiZ + s * 11, 0.7, 0.7, 0.7])
    }
    return [dizi(kure, mat.isik, pist), dizi(kure, mat.mavi, taksi)]
  }, [mat])
  const dogu = A.girisX + 14, bati = A.ayrilisX - 14
  return (
    <group>
      {/* apronun batı ucu: ayrılış bağlantısına kadar */}
      <mesh position={[(bati - 238) / 2, 0.005, -118]} rotation={[-Math.PI / 2, 0, 0]} material={mat.beton} receiveShadow><planeGeometry args={[-238 - bati, 174]} /></mesh>
      <mesh geometry={g.pist} position={[0, 0.01, 0]} material={mat.pist}></mesh>
      {g.yol.map((q, i) => <mesh key={i} geometry={q} material={mat.yol} position={[0, 0.012, 0]} />)}
      {g.cizgi.map((q, i) => <mesh key={i} geometry={q} material={mat.sari} position={[0, 0.03, 0]} />)}
      {/* servis yolu: apron araçları */}
      {[A.yolBati, A.yolDogu].map((z) => <mesh key={z} position={[(dogu + bati) / 2 - 20, 0.03, z + (z === A.yolBati ? -2.2 : 2.2)]} rotation={[-Math.PI / 2, 0, 0]} material={mat.beyaz}><planeGeometry args={[dogu - bati - 60, 0.18]} /></mesh>)}
      {/* apron aydınlatma direkleri */}
      {DIREK.map((x) => (
        <group key={x} position={[x, 0, -46]}>
          <mesh position={[0, 9, 0]} material={m.steel}><cylinderGeometry args={[0.12, 0.2, 18, 10]} /></mesh>
          <mesh position={[0, 18, -0.4]} rotation={[0.5, 0, 0]} material={gece ? mat.isik : m.steel}><boxGeometry args={[2.6, 0.5, 0.25]} /></mesh>
          {gece && <pointLight position={[0, 17, -12]} color="#ffe6bf" intensity={900} distance={130} decay={1.75} />}
        </group>
      ))}
      <primitive object={boya} />
      {lambalar.map((l, i) => <primitive key={i} object={l} visible={gece} />)}
    </group>
  )
}

function dizi(geo: THREE.BufferGeometry, mat: THREE.Material, it: number[][]) {
  const im = new THREE.InstancedMesh(geo, mat, it.length), o = new THREE.Object3D()
  it.forEach(([x, y, z, sx, sy, sz], i) => { o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.updateMatrix(); im.setMatrixAt(i, o.matrix) })
  im.frustumCulled = false
  return im
}
