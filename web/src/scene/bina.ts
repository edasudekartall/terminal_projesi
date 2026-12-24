// Binanın üç boyutlu modeli: Blender'da kurulan mimari ve katalog GLB'leri, malzemeler ve pişmiş ışık.
// Saf three.js; React sahnesi (Architecture, Furniture) ve test aracı aynı kodu kullanır.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import table from './malzeme.json'

export type Isik = 'gunduz' | 'gunbatimi' | 'gece'
export interface MatDef {
  renk: string; puruz: number; metal: number; doku?: string; normal?: string
  coat?: number; emit?: number; emitmap?: number; alpha?: number; sheen?: number; tint?: number
}
export const TABLO = table as unknown as Record<string, MatDef>
export const GRUPLAR = { tavan: ['tavan_bati', 'tavan_orta', 'tavan_dogu'], zemin: ['zemin_y'], duvar: ['duvar'], ic: ['asma_y', 'giris_y'] } as const
export type Grup = keyof typeof GRUPLAR
const GRUP_OF = new Map<string, Grup>(Object.entries(GRUPLAR).flatMap(([g, ns]) => ns.map((n) => [n, g as Grup] as [string, Grup])))

/** Işık haritaları [0, LM_MAX] aralığında, sRGB kodlu saklanır (tools/blender/birlesim.py). */
export const LM_MAX = 6
/** Blender birimlerinden sahne birimine (güneş 5,5 -> 3,0). */
export const LM_K = 0.55
/** Işık ızgarası kutusu: x -54…50, z -26…26 */
const KUTU = new THREE.Vector4(-54, -26, 104, 52)

const siyah = (() => { const t = new THREE.DataTexture(new Uint8Array([90, 85, 80, 255]), 1, 1); t.needsUpdate = true; return t })()
export const ortak = {
  uKat0: { value: siyah as THREE.Texture }, uKat1: { value: siyah as THREE.Texture }, uKutu: { value: KUTU },
  uGrid: { value: LM_MAX * LM_K * Math.PI }, uSpecRef: { value: 0.5 },
  /** Yürüyen kişi (x, y, z) ve kapıların açıldığı uzaklık. */
  uKapi: { value: new THREE.Vector4(0, 0, 0, 0) },
  uYansi: { value: siyah as THREE.Texture }, uYansiM: { value: new THREE.Matrix4() }, uYansiK: { value: 0 },
}

export interface Yukleyici { doku: (ad: string, veri?: boolean) => THREE.Texture }
let yukle: Yukleyici | null = null
const dokular = new Map<string, THREE.Texture>()
export function dokuYukleyici(base: string): Yukleyici {
  const l = new THREE.TextureLoader()
  return { doku: (ad) => l.load(`${base}doku/${ad}.jpg`) }
}
export function yukleyiciAyarla(y: Yukleyici) { yukle = y }
function doku(ad: string, veri = false) {
  const k = ad + (veri ? '#' : '')
  let t = dokular.get(k)
  if (!t) {
    t = yukle!.doku(ad, veri); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.flipY = false
    t.colorSpace = veri ? THREE.NoColorSpace : THREE.SRGBColorSpace; dokular.set(k, t)
  }
  return t
}

const HARITA = THREE.ShaderChunk.lights_fragment_maps
  .replace('irradiance += getIBLIrradiance( geometryNormal );', '')
  .replace('radiance += iblRadiance;', 'radiance += iblRadiance * specK;')
  .replace('clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );', 'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * specK;')

/** Malzemeyi pişmiş ışığa bağla. lm: kendi ışık haritası var; yoksa konuma göre ışık ızgarasından okur. */
export function isikBagla(m: THREE.Material, lm: boolean, yansima = false, kapi = false) {
  if ((m as { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial) return
  const prev = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r)
    Object.assign(s.uniforms, ortak)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDunya;')
      .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 wq = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
 wq = instanceMatrix * wq;
#endif
 vDunya = ( modelMatrix * wq ).xyz; }`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vDunya; uniform sampler2D uKat0; uniform sampler2D uKat1; uniform vec4 uKutu; uniform float uGrid; uniform float uSpecRef;
uniform vec4 uKapi; uniform sampler2D uYansi; uniform mat4 uYansiM; uniform float uYansiK;
vec3 izgara( vec3 p ) {
  vec2 q = ( p.xz - uKutu.xy ) / uKutu.zw;
  float ust = p.x < 0.0 ? smoothstep( 5.2, 5.5, p.y ) : smoothstep( 3.2, 3.5, p.y );
  return mix( texture2D( uKat0, q ).rgb, texture2D( uKat1, q ).rgb, ust ) * uGrid;
}`)
      .replace('#include <clipping_planes_fragment>', kapi ? '#include <clipping_planes_fragment>\nif ( distance( vDunya.xz, uKapi.xz ) < uKapi.w && vDunya.y > uKapi.y - 0.2 && vDunya.y < uKapi.y + 2.6 ) discard;' : '#include <clipping_planes_fragment>')
      .replace('#include <lights_fragment_maps>', lm
        ? `irradiance = vec3( 0.0 ); float specK = 0.6;
#ifdef USE_LIGHTMAP
 specK = clamp( dot( texture2D( lightMap, vLightMapUv ).rgb, vec3( 0.333 ) ) * lightMapIntensity / uSpecRef, 0.12, 1.0 );
#else
 irradiance = izgara( vDunya );
#endif\n${HARITA}\n${yansima ? `
{ vec4 yq = uYansiM * vec4( vDunya, 1.0 ); vec2 yu = yq.xy / yq.w;
  float yd = clamp( length( vViewPosition ) * 0.05, 0.0, 1.0 );
  vec3 yr = textureLod( uYansi, yu, 1.0 + yd * 1.2 ).rgb * 0.65 + textureLod( uYansi, yu, 3.6 ).rgb * 0.35;
  radiance = mix( radiance, yr, uYansiK ); clearcoatRadianceDummy }`.replace('clearcoatRadianceDummy', `
#ifdef USE_CLEARCOAT
  clearcoatRadiance = mix( clearcoatRadiance, yr, uYansiK );
#endif
`) : ''}`
        : `irradiance = izgara( vDunya ) * mix( 0.62, 1.05, inverseTransformDirection( geometryNormal, viewMatrix ).y * 0.5 + 0.5 ); float specK = clamp( dot( irradiance, vec3( 0.333 ) ) / uSpecRef, 0.12, 1.0 );\n${HARITA}`)
  }
  m.customProgramCacheKey = () => `isik-${lm ? 1 : 0}-${yansima ? 1 : 0}-${kapi ? 1 : 0}`
}

const mats = new Map<string, THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial>()
/** Ad ve ışık haritası grubuna göre ortak malzeme. */
export function malzeme(ad: string, grup?: Grup) {
  const k = ad + '|' + (grup ?? '')
  let m = mats.get(k)
  if (m) return m
  const d = TABLO[ad] ?? { renk: '#c9b79c', puruz: 0.7, metal: 0 }
  const p: THREE.MeshPhysicalMaterialParameters = { color: d.tint ? '#6b665d' : d.renk, roughness: d.puruz, metalness: d.metal }
  if (d.doku) p.map = doku(d.doku)
  if (d.normal) { p.normalMap = doku(d.normal, true); p.normalScale = new THREE.Vector2(0.8, -0.8) }
  if (d.coat) { p.clearcoat = d.coat; p.clearcoatRoughness = 0.06 }
  if (d.sheen) { p.sheen = d.sheen; p.sheenRoughness = 0.5; p.sheenColor = new THREE.Color(d.renk).lerp(new THREE.Color('#ffffff'), 0.4) }
  if (d.emit) { p.emissive = new THREE.Color(d.renk); p.emissiveIntensity = d.emit * LM_K }
  if (d.emitmap && d.doku) { p.emissive = new THREE.Color('#ffffff'); p.emissiveMap = p.map as THREE.Texture; p.emissiveIntensity = d.emitmap * LM_K }
  if (d.alpha !== undefined) { p.transparent = true; p.opacity = d.alpha; p.depthWrite = false }
  p.side = THREE.DoubleSide; p.shadowSide = THREE.DoubleSide
  m = d.coat || d.sheen ? new THREE.MeshPhysicalMaterial(p) : new THREE.MeshStandardMaterial(p as THREE.MeshStandardMaterialParameters)
  m.name = ad
  if (ad === 'kakma') { m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -6 }
  if (d.alpha === undefined) isikBagla(m, !!grup, grup === 'zemin' && (ad === 'mermer' || ad === 'kakma' || ad === 'mermer_kucuk'), grup === 'duvar' && (ad === 'kapi' || ad === 'aydinlik_kapi' || ad === 'pirinc'))
  mats.set(k, m)
  return m
}
export const tumMalzemeler = () => mats

export type Bolum = 'cati' | 'tavan' | 'duvar' | 'zemin' | 'asma' | 'cephe' | 'cam' | 'giris'
export interface Mimari { grup: THREE.Group; bolum: Record<Bolum, THREE.Object3D[]> }
export interface Parca { geo: THREE.BufferGeometry; mat: THREE.Material; yerel: THREE.Matrix4; golge: boolean }

export const glbYukleyici = () => { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return l }

/** GLB sahnesindeki ağları malzeme adına göre giydirir. */
export function mimariKur(scene: THREE.Object3D): Mimari {
  scene.updateMatrixWorld(true)
  const grup = new THREE.Group(); const bolum: Mimari['bolum'] = { cati: [], tavan: [], duvar: [], zemin: [], asma: [], cephe: [], cam: [], giris: [] }
  scene.traverse((o) => {
    const me = o as THREE.Mesh
    if (!me.isMesh) return
    const ad = (Object.values(GRUPLAR).flat() as string[]).concat(['cati_bati', 'cati_orta', 'cati_dogu', 'sacak_bati', 'sacak_orta', 'sacak_dogu', 'tavan_spot', 'cephe_y', 'cam_y', 'cam', 'giris']).find((n) => { let p: THREE.Object3D | null = me; while (p) { if (p.name === n) return true; p = p.parent } return false }) ?? me.name
    const mn = (me.material as THREE.Material).name; const g = GRUP_OF.get(ad)
    const m = malzeme(mn, g); const y = new THREE.Mesh(me.geometry, m)
    if (g && !m.transparent) y.userData.lm = g
    y.applyMatrix4(me.matrixWorld); y.name = ad + ':' + mn; y.userData.ad = ad
    const cam = m.transparent; y.castShadow = !cam && ad !== 'tavan_spot' && !ad.startsWith('tavan') && ad !== 'zemin_y'; y.receiveShadow = !cam
    if (cam) y.renderOrder = 2
    const b: Bolum = ad.startsWith('cati') || ad.startsWith('sacak') ? 'cati' : ad.startsWith('tavan') ? 'tavan' : ad === 'duvar' ? 'duvar' : ad === 'zemin_y' ? 'zemin' : ad === 'asma_y' ? 'asma' : ad.startsWith('cephe') ? 'cephe' : ad.startsWith('giris') ? 'giris' : 'cam'
    bolum[b].push(y); grup.add(y)
  })
  return { grup, bolum }
}

/** X-ray modelindeki sabit tepsileri çıkarır: cihaz gövdesinin dışında, bandın üstünde kalan üçgenler. */
function tepsisiz({ geo, yerel }: Parca) {
  const p = geo.attributes.position, v = new THREE.Vector3(), sil = Array.from({ length: p.count }, (_, i) => { v.fromBufferAttribute(p, i).applyMatrix4(yerel); return v.y > 0.775 && Math.abs(v.z) > 1.4 && Math.abs(v.x) < 0.3 })
  const ix = geo.index ? Array.from(geo.index.array) : Array.from({ length: p.count }, (_, i) => i), kalan: number[] = []
  for (let i = 0; i < ix.length; i += 3) if (!(sil[ix[i]] && sil[ix[i + 1]] && sil[ix[i + 2]])) kalan.push(ix[i], ix[i + 1], ix[i + 2])
  if (kalan.length === ix.length) return geo
  const g = geo.clone(); g.setIndex(kalan); return g
}

/** Katalog modellerini parça listelerine ayırır: model adı -> parçalar. */
export function katalogKur(scene: THREE.Object3D): Map<string, Parca[]> {
  scene.updateMatrixWorld(true)
  const out = new Map<string, Parca[]>()
  const kok = scene.children.length === 1 && !(scene.children[0] as THREE.Mesh).isMesh && scene.children[0].children.length > 5 ? scene.children[0] : scene
  for (const n of kok.children) {
    const ps: Parca[] = []
    n.traverse((o) => {
      const me = o as THREE.Mesh
      if (!me.isMesh) return
      const m = malzeme((me.material as THREE.Material).name)
      ps.push({ geo: me.geometry, mat: m, yerel: me.matrixWorld.clone(), golge: !m.transparent && !TABLO[m.name]?.emit })
    })
    const ad = n.name.split('.')[0]
    if (ad === 'xray') for (const p of ps) p.geo = tepsisiz(p) // tepsiler simülasyonla yürür (sim/tepsi.ts)
    out.set(ad, ps)
  }
  return out
}

/** Pişmiş ışık takımını tak (gündüz, gün batımı, gece). */
export function isikTak(t: { lm: Record<Grup, THREE.Texture>; kat0: THREE.Texture; kat1: THREE.Texture }) {
  for (const g of Object.keys(t.lm) as Grup[]) { const x = t.lm[g]; x.flipY = false; x.channel = 1; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4 }
  for (const x of [t.kat0, t.kat1]) { x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.wrapS = x.wrapT = THREE.ClampToEdgeWrapping; x.generateMipmaps = false; x.minFilter = THREE.LinearFilter }
  ortak.uKat0.value = t.kat0; ortak.uKat1.value = t.kat1
  for (const [k, m] of mats) {
    const g = k.split('|')[1] as Grup
    if (g && !m.transparent) { const ilk = !m.lightMap; m.lightMap = t.lm[g]; m.lightMapIntensity = LM_MAX * LM_K * Math.PI; if (ilk) m.needsUpdate = true }
  }
}

/** Işığa göre yanan yüzeylerin şiddeti. */
export function yananAyarla(isik: Isik) {
  const k = isik === 'gunduz' ? 0.75 : isik === 'gunbatimi' ? 1 : 1.25
  for (const [key, m] of mats) {
    const d = TABLO[key.split('|')[0]]
    if (d?.emit) m.emissiveIntensity = d.emit * LM_K * k
    if (d?.emitmap) m.emissiveIntensity = d.emitmap * LM_K * k
  }
}

/** Mermer zeminde gerçek yansıma: kamera zemin düzleminde aynalanıp yarım çözünürlükte çizilir. */
export class ZeminYansima {
  rt: THREE.WebGLRenderTarget; cam = new THREE.PerspectiveCamera(); duzlem = new THREE.Plane()
  constructor(boy: number) {
    this.rt = new THREE.WebGLRenderTarget(boy, boy, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
  }
  ciz(r: THREE.WebGLRenderer, sahne: THREE.Scene, kam: THREE.PerspectiveCamera, gizle: THREE.Object3D[]) {
    const v = this.cam; kam.updateMatrixWorld()
    if (kam.position.y < 0.05) { ortak.uYansiK.value = 0; return }
    v.fov = kam.fov; v.aspect = kam.aspect; v.near = kam.near; v.far = 160
    const p = new THREE.Vector3().setFromMatrixPosition(kam.matrixWorld), rot = new THREE.Matrix4().extractRotation(kam.matrixWorld)
    const look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot).add(p), up = new THREE.Vector3(0, 1, 0).applyMatrix4(rot)
    v.position.set(p.x, -p.y, p.z); v.up.set(up.x, -up.y, up.z)
    v.lookAt(look.x, -look.y, look.z); v.updateMatrixWorld(); v.updateProjectionMatrix()
    ortak.uYansiM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse)
    // zeminin altını kes (eğik yakın düzlem)
    const c = this.duzlem.set(new THREE.Vector3(0, 1, 0), -0.01).clone().applyMatrix4(v.matrixWorldInverse), q = new THREE.Vector4(), e = v.projectionMatrix.elements
    const cp = new THREE.Vector4(c.normal.x, c.normal.y, c.normal.z, c.constant)
    q.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w
    const eski = r.getRenderTarget(), g = r.shadowMap.needsUpdate, ag = r.shadowMap.autoUpdate, gor = gizle.map((o) => o.visible)
    gizle.forEach((o) => { o.visible = false }); r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; ortak.uYansiK.value = 0
    r.setRenderTarget(this.rt); r.clear(); r.render(sahne, v); r.setRenderTarget(eski)
    gizle.forEach((o, i) => { o.visible = gor[i] }); r.shadowMap.autoUpdate = ag; r.shadowMap.needsUpdate = g; ortak.uYansiK.value = 0.92
  }
  uygula(acik: boolean) { ortak.uYansi.value = this.rt.texture; if (!acik) ortak.uYansiK.value = 0 }
  dispose() { ortak.uYansiK.value = 0; ortak.uYansi.value = siyah; this.rt.dispose() }
}
