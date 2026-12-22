import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2 } from '../data/types'

export const D2R = Math.PI / 180

/** Dönel profil (r, y) çiftlerinden gövde. */
export function lathe(profile: [number, number][], seg = 48) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), seg)
  g.computeVertexNormals()
  return g
}

/** Kenarları yuvarlatılmış silindir profili. */
export function roundedCylProfile(r: number, y0: number, y1: number, bevel: number, steps = 5): [number, number][] {
  const p: [number, number][] = [[0, y0]]
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * (Math.PI / 2)
    p.push([r - bevel + Math.cos(a) * bevel, y0 + bevel + Math.sin(a) * bevel])
  }
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2)
    p.push([r - bevel + Math.cos(a) * bevel, y1 - bevel + Math.sin(a) * bevel])
  }
  p.push([0, y1])
  return p
}

/** Dünya düzlemindeki (x, z) noktalarını şekil koordinatına çevirir. Şekil XY'de çizilir, sonra yatırılır. */
const toShape = (x: number, z: number) => new THREE.Vector2(x, -z)

/** Yatay şekli dikey yönde (y) uzatılmış katıya çevirir. */
export function extrudeUp(shape: THREE.Shape, y0: number, height: number, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(height - 2 * bevel, 0.001), bevelEnabled: bevel > 0, bevelThickness: bevel,
    bevelSize: bevel, bevelSegments: 3, curveSegments: 48,
  })
  g.rotateX(-Math.PI / 2)
  g.translate(0, y0 + bevel, 0)
  g.computeVertexNormals()
  return g
}

/** Merkez (cx, cz) etrafında r0..r1 arasında, a0..a1 (derece, x'ten +z'ye) yay bandı. */
export function arcBandShape(cx: number, cz: number, r0: number, r1: number, a0: number, a1: number, steps = 64) {
  const s = new THREE.Shape()
  for (let i = 0; i <= steps; i++) {
    const a = (a0 + ((a1 - a0) * i) / steps) * D2R
    const v = toShape(cx + r1 * Math.cos(a), cz + r1 * Math.sin(a))
    if (i === 0) s.moveTo(v.x, v.y); else s.lineTo(v.x, v.y)
  }
  for (let i = steps; i >= 0; i--) {
    const a = (a0 + ((a1 - a0) * i) / steps) * D2R
    const v = toShape(cx + r0 * Math.cos(a), cz + r0 * Math.sin(a))
    s.lineTo(v.x, v.y)
  }
  s.closePath()
  return s
}

export function polygonShape(poly: P2[]) {
  const s = new THREE.Shape()
  poly.forEach(([x, z], i) => {
    const v = toShape(x, z)
    if (i === 0) s.moveTo(v.x, v.y); else s.lineTo(v.x, v.y)
  })
  s.closePath()
  return s
}

/** Çokgen döşeme; UV'ler metre cinsinden (doku tekrarı malzemede ayarlanır). */
export function floorGeometry(poly: P2[], y: number) {
  const g = new THREE.ShapeGeometry(polygonShape(poly), 64)
  g.rotateX(-Math.PI / 2)
  g.translate(0, y, 0)
  const pos = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i))
  return g
}

/**
 * Bir duvar hattından katı duvar üretir. UV metre cinsinden: u = hat boyunca mesafe, v = yükseklik.
 */
export function wallGeometry(path: P2[], y0: number, height: number, thickness: number, uvScale = 1) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const h = thickness / 2
  // her köşede ortalama normal
  const normals = path.map((_, i) => {
    const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, path.length - 1)]
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1
    return [-dz / l, dx / l] as [number, number]
  })
  let dist = 0
  const quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, a, c, d)
  const add = (x: number, y: number, z: number, u: number, v: number) => { pos.push(x, y, z); uv.push(u * uvScale, v * uvScale); return pos.length / 3 - 1 }
  for (const side of [1, -1]) {
    dist = 0
    let prev: number[] | null = null
    for (let i = 0; i < path.length; i++) {
      if (i > 0) dist += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
      const [nx, nz] = normals[i]
      const x = path[i][0] + nx * h * side, z = path[i][1] + nz * h * side
      const b = add(x, y0, z, dist, y0), t = add(x, y0 + height, z, dist, y0 + height)
      if (prev) side > 0 ? quad(prev[0], b, t, prev[1]) : quad(b, prev[0], prev[1], t)
      prev = [b, t]
    }
  }
  // üst kapak
  dist = 0
  let prevTop: number[] | null = null
  for (let i = 0; i < path.length; i++) {
    if (i > 0) dist += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
    const [nx, nz] = normals[i]
    const a = add(path[i][0] + nx * h, y0 + height, path[i][1] + nz * h, dist, 0)
    const b = add(path[i][0] - nx * h, y0 + height, path[i][1] - nz * h, dist, thickness)
    if (prevTop) quad(prevTop[0], a, b, prevTop[1])
    prevTop = [a, b]
  }
  // uçlar
  for (const i of [0, path.length - 1]) {
    const [nx, nz] = normals[i]
    const p = path[i]
    const a = add(p[0] + nx * h, y0, p[1] + nz * h, 0, y0), b = add(p[0] - nx * h, y0, p[1] - nz * h, thickness, y0)
    const c = add(p[0] - nx * h, y0 + height, p[1] - nz * h, thickness, y0 + height), d = add(p[0] + nx * h, y0 + height, p[1] + nz * h, 0, y0 + height)
    i === 0 ? quad(a, b, c, d) : quad(b, a, d, c)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function merge(geoms: THREE.BufferGeometry[]) {
  const norm = geoms.map((g) => {
    const n = g.index ? g.toNonIndexed() : g
    if (!n.attributes.uv) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2))
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k)
    if (!n.attributes.normal) n.computeVertexNormals()
    return n
  })
  return mergeGeometries(norm, false)!
}

/** Kararlı sözde rastgele sayı (kimlikten). */
export function hashRand(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619) }
  return () => {
    h += 0x6d2b79f5
    let t = h
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
