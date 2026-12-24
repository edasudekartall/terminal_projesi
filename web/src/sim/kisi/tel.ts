// Yakın çekimde saç ve kaş telleri: kılavuz eğrilerinden (.tel) tek tek çizilen ince şeritler.
// Mağaza simülasyonundan uyarlandı.
import * as THREE from 'three'

export type TelRol = 'sac' | 'kas'
interface Blok { n: number; p: number; yer: Int16Array; yon: Int8Array }
const AYAR = { sac: { kardes: 4, yay: 0.0036, kalin: 19e-5 }, kas: { kardes: 1, yay: 0.0012, kalin: 7e-5 } }
const dogrusal = (l: number) => ((l + 0.055) / 1.055) ** 2.4

/** Dosya: sac ve kas için sırayla n, p (uint32), n·p·3 int16 konum (0,1 mm), n·p·4 int8 yön ve ton. */
export function telOku(ham: ArrayBuffer): Record<TelRol, Blok> {
  const v = new DataView(ham), cikti = {} as Record<TelRol, Blok>
  let y = 0
  for (const ad of ['sac', 'kas'] as const) {
    const n = v.getUint32(y, true), p = v.getUint32(y + 4, true); y += 8
    const yer = new Int16Array(ham, y, n * p * 3); y += n * p * 6; y += -y & 3
    cikti[ad] = { n, p, yer, yon: new Int8Array(ham, y, n * p * 4) }; y += n * p * 4
  }
  return cikti
}

function enYakin(geo: THREE.BufferGeometry) {
  const a = geo.attributes.position, G = 0.012, kutu = new Map<number, number[]>(), an = (x: number, y: number, z: number) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512
  for (let i = 0; i < a.count; i++) {
    const k = an(Math.floor(a.getX(i) / G), Math.floor(a.getY(i) / G), Math.floor(a.getZ(i) / G)), l = kutu.get(k)
    if (l) l.push(i); else kutu.set(k, [i])
  }
  return (x: number, y: number, z: number) => {
    const X = Math.floor(x / G), Y = Math.floor(y / G), Z = Math.floor(z / G)
    for (let r = 1; r < 6; r++) {
      let en = -1, eu = Infinity
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) for (const c of kutu.get(an(X + i, Y + j, Z + k)) ?? []) {
        const u = (a.getX(c) - x) ** 2 + (a.getY(c) - y) ** 2 + (a.getZ(c) - z) ** 2
        if (u < eu) { eu = u; en = c }
      }
      if (en >= 0) return en
    }
    return 0
  }
}

/** Kılavuzlardan şerit geometrisi; deri ağırlığını ve mimiği en yakın saç köşesinden alır. */
export function telGeo({ n, p, yer, yon }: Blok, rol: TelRol, asil: THREE.BufferGeometry) {
  const { kardes, yay } = AYAR[rol], N = n * kardes * p * 2
  const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), teg = new Float32Array(N * 3), uc = new Float32Array(N * 2), renk = new Float32Array(N * 3)
  const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), dizin = new Uint32Array(n * kardes * (p - 1) * 6)
  const bul = enYakin(asil), ai = asil.attributes.skinIndex, aw = asil.attributes.skinWeight, anahtar = (asil.morphAttributes.position ?? []).map((m) => ({ m, d: new Float32Array(N * 3) }))
  let s = 7, v = 0, d = 0
  const rast = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
  const P = Array.from({ length: p }, () => new THREE.Vector3()), T = new THREE.Vector3(), NN = new THREE.Vector3(), yan = new THREE.Vector3(), q = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) P[j].fromArray(yer, (i * p + j) * 3).multiplyScalar(1e-4)
    const kose = P.map((x) => bul(x.x, x.y, x.z))
    for (let c = 0; c < kardes; c++) {
      const kay = c ? (rast() + rast() - 1) * yay : 0, son = kay * (0.25 + rast() * 0.5), yuk = c ? rast() * yay * 0.22 : 0, ton = 0.72 + rast() * 0.5, geri = c ? (rast() - 0.5) * 0.35 : 0
      for (let j = 0; j < p; j++) {
        const t = j / (p - 1), o = (i * p + j) * 4, a = kose[j]
        T.copy(P[Math.min(p - 1, j + 1)]).sub(P[Math.max(0, j - 1)]); NN.set(yon[o], yon[o + 1], yon[o + 2]).normalize(); yan.crossVectors(NN, T).normalize()
        q.copy(P[j]).addScaledVector(yan, kay + (son - kay) * t).addScaledVector(NN, yuk * t).addScaledVector(T, geri); T.normalize()
        const l = dogrusal(rol === 'kas' ? 0.98 : Math.max(0.5, yon[o + 3] / 127)) * ton * (0.7 + 0.3 * t)
        for (let y = 0; y < 2; y++, v++) {
          q.toArray(pos, v * 3); NN.toArray(nor, v * 3); T.toArray(teg, v * 3); uc[v * 2] = y ? 1 : -1; uc[v * 2 + 1] = t; renk.fill(l, v * 3, v * 3 + 3)
          for (let k = 0; k < 4; k++) { si[v * 4 + k] = ai.getComponent(a, k); sw[v * 4 + k] = aw.getComponent(a, k) }
          for (const { m, d: h } of anahtar) { h[v * 3] = m.getX(a); h[v * 3 + 1] = m.getY(a); h[v * 3 + 2] = m.getZ(a) }
        }
        if (j) { const b = v - 4; dizin.set([b, b + 2, b + 1, b + 1, b + 2, b + 3], d); d += 6 }
      }
    }
  }
  const g = new THREE.BufferGeometry(), ekle = (ad: string, dizi: THREE.TypedArray, k: number) => g.setAttribute(ad, new THREE.BufferAttribute(dizi, k))
  ekle('position', pos, 3); ekle('normal', nor, 3); ekle('teget', teg, 3); ekle('uc', uc, 2); ekle('color', renk, 3); ekle('skinIndex', si, 4); ekle('skinWeight', sw, 4)
  g.setIndex(new THREE.BufferAttribute(dizin, 1))
  if (anahtar.length) { g.morphAttributes.position = anahtar.map(({ d: h }) => new THREE.BufferAttribute(h, 3)); g.morphTargetsRelative = true }
  return g
}

export function telMalzeme(renk: THREE.ColorRepresentation, rol: 'sac' | 'kas', isik: string) {
  const m = new THREE.MeshStandardMaterial({ color: renk, roughness: 0.6, metalness: 0, vertexColors: true, side: THREE.DoubleSide })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.telKalin = { value: AYAR[rol].kalin }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 teget; attribute vec2 uc; uniform float telKalin; varying vec3 vTel;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      #ifdef USE_SKINNING
        vTel = ( modelViewMatrix * bindMatrixInverse * skinMatrix * bindMatrix * vec4( teget, 0. ) ).xyz;
      #else
        vTel = ( modelViewMatrix * vec4( teget, 0. ) ).xyz;
      #endif
      vec2 telYan = vTel.xy - mvPosition.xy * vTel.z / mvPosition.z; telYan = vec2( - telYan.y, telYan.x ) / max( 1e-6, length( telYan ) );
      mvPosition.xy += telYan * uc.x * max( telKalin * ( 1. - .75 * uc.y * uc.y ), - mvPosition.z / projectionMatrix[ 1 ][ 1 ] * ${rol === 'kas' ? '.00034' : '.0006'} ) * ( .3 + .7 * smoothstep( 0., .3, uc.y ) );
      gl_Position = projectionMatrix * mvPosition;
      vec4 telOn = projectionMatrix * vec4( mvPosition.xy, mvPosition.z + ${rol === 'kas' ? '.004' : '.003'}, 1. ); gl_Position.z = telOn.z / telOn.w * gl_Position.w; // altındaki yüzeye gömülmesin`,
      )
      .replace(
        '#include <shadowmap_vertex>',
        `#include <shadowmap_vertex>
      #if NUM_DIR_LIGHT_SHADOWS > 0
        vDirectionalShadowCoord[ 0 ] += directionalShadowMatrix[ 0 ] * vec4( shadowWorldNormal * .005, 0. );
      #endif`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', isik)
      .replace('#include <common>', '#include <common>\nvarying vec3 vTel;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal *= faceDirection; nonPerturbedNormal = normal;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectSpecular *= .15;')
  }
  return m
}
