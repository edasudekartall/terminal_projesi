// İskeletli kişi: yürüme, durma, oturma, taşıma duruşları, mimik ve üç ayrıntı kademesi.
// Mağaza simülasyonundaki oyuncudan uyarlandı; bacaklar burada ters kinematikle çözülür, basan ayak yerden kaymaz.
import * as THREE from 'three'
import { clone as iskeletKopya } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { isikBagla } from '../../scene/bina'
import { ceketUcuBul, kumasYap, tenDokusu, type Bukum, type Kat } from './kumas'
import { ON } from './oturma'
import { telGeo, telMalzeme, telOku, type TelRol } from './tel'

const X = new THREE.Vector3(1, 0, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), e1 = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3()
/** Bilekten avuç ortasına pay (m) ve bagaj arabasının dikey borusu. */
const AVUC = 0.08, TUT0 = new THREE.Vector3(0.26, 1.08, 0.48)
type Uc = [number, number, number, number, number, number]
/** Sağ kol, sol kol (üst ve ön kol yönleri; x dışa, z öne) ve gövde: öne eğim, dönüş, baş eğimi, baş dönüşü. */
const P = (r: Uc, l: Uc, g: [number, number, number, number]) => Float32Array.from([...r, ...l, ...g])
const SARKIK: Uc = [0.16, -1, 0.03, 0.08, -1, 0.28], DIZDE: Uc = [0.2, -0.95, 0.16, -0.12, -0.6, 0.8]
export const POZLAR = {
  dur: P(SARKIK, SARKIK, [0.02, 0, 0.03, 0]),
  telefon: P([0.2, -0.9, 0.32, -0.42, 0.5, 0.85], SARKIK, [0.04, 0, 0.42, 0]),
  tablet: P([0.2, -0.9, 0.34, -0.45, 0.05, 0.9], [0.2, -0.9, 0.34, -0.3, 0.2, 0.9], [0.03, 0, 0.36, 0]),
  anlat: P([0.26, -0.86, 0.36, 0.22, 0.2, 0.92], SARKIK, [0.02, 0.05, 0.02, 0]),
  bagli: P([0.2, -0.95, 0.24, -0.62, -0.18, 0.72], [0.2, -0.95, 0.24, -0.62, -0.24, 0.72], [0, 0, 0.02, 0]),
  kolda: P([0.18, -0.95, 0.2, -0.5, 0.02, 0.85], SARKIK, [0.02, 0, 0.05, 0]),
  banko: P([0.2, -0.88, 0.36, -0.08, -0.12, 0.98], [0.2, -0.88, 0.36, -0.08, -0.12, 0.98], [0.07, 0, 0.2, 0]),
  it: P([0.14, -0.82, 0.5, 0.02, -0.2, 0.97], [0.14, -0.82, 0.5, 0.02, -0.2, 0.97], [0.09, 0, 0, 0]),
  otur: P(DIZDE, DIZDE, [-0.1, 0, 0.1, 0]),
  oturTelefon: P([0.2, -0.93, 0.26, -0.4, 0.22, 0.88], DIZDE, [-0.04, 0, 0.44, 0]),
  oturAnlat: P([0.24, -0.86, 0.34, 0.16, 0.12, 0.95], DIZDE, [0.03, 0.06, 0.04, 0]),
  // kontrol noktaları: banda eşya koyma/alma, kolları açma, pasaport uzatma, el dedektörü
  bant: P([0.16, -0.84, 0.5, -0.1, -0.22, 0.96], [0.16, -0.84, 0.5, -0.1, -0.22, 0.96], [0.16, 0, 0.34, 0]),
  kollar: P([1, -0.08, 0.05, 1, 0.02, 0.1], [1, -0.08, 0.05, 1, 0.02, 0.1], [0, 0, 0, 0]),
  belge: P([0.14, -0.7, 0.62, -0.06, 0.22, 0.95], SARKIK, [0.05, 0, 0.08, 0]),
  tara: P([0.2, -0.7, 0.6, 0.05, -0.05, 1], SARKIK, [0.08, 0, 0.14, 0]),
  // spa: yüzüstü uzanma (kök yatırılır) ve iki elle sırt masajı
  yat: P([0.2, -1, -0.02, 0.06, -1, 0.02], [0.2, -1, -0.02, 0.06, -1, 0.02], [0, 0, 0, 1.15]),
  masaj: P([0.04, 0.14, 0.99, -0.14, -0.2, 0.97], [0.04, 0.14, 0.99, -0.14, -0.2, 0.97], [0.54, 0, 0.14, 0]),
}
export type Poz = keyof typeof POZLAR
/** Gülümseme ve dikkat payı. */
const YUZ: Record<Poz, [number, number]> = { dur: [0.25, 0.05], telefon: [0.12, 0.5], tablet: [0, 0.6], anlat: [0.55, 0], bagli: [0.45, 0], kolda: [0.3, 0.1], banko: [0.4, 0.15], it: [0.1, 0.3], otur: [0.25, 0.05], oturTelefon: [0.12, 0.5], oturAnlat: [0.5, 0], bant: [0.1, 0.4], kollar: [0.15, 0.2], belge: [0.4, 0.05], tara: [0.1, 0.4], yat: [0.3, 0], masaj: [0.25, 0.25] }
const KEMIK = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r']
const PURUZ: Record<string, number> = { ten: 0.5, goz: 0.3, kornea: 0.04, sac: 0.62, kas: 0.95, kirpik: 0.8, ayakkabi: 0.5, dis: 0.35 }

export type Renkler = Partial<Record<'ust' | 'alt' | 'sac' | 'kas' | 'ten' | 'ayakkabi' | 'kravat' | 'ceket', string>> & {
  /** Üst giysinin üstüne ceket ya da yelek katı (rengi `ceket`). */
  kat?: Kat
  /** Ütülü takım elbise: kumaş kıvrımları hafif. */
  utulu?: boolean
  /** Gömleğin çizgi desenini kullanma. */
  duz?: boolean
}
export interface Sablon {
  sahne: THREE.Object3D; boy: number
  /** Saç telleri ilk yakın çekimde iner; toplu saçta yoktur. */
  telAl?: () => Promise<ArrayBuffer>
  telSoz?: Promise<Record<TelRol, THREE.BufferGeometry>>
}

// ---------- malzemeler ----------

const PARCA = THREE.ShaderChunk.lights_physical_pars_fragment
const ISIN = 'vec3 irradiance = dotNL * directLight.color;'
const TEN_ISIGI = PARCA.replace(ISIN, `
  float ham = dot( geometryNormal, directLight.direction ); vec3 sar = vec3( .34, .13, .07 );
  vec3 irradiance = dotNL * directLight.color;
  reflectedLight.directDiffuse += max( vec3( 0. ), saturate( ( ham + sar ) / ( ( 1. + sar ) * ( 1. + sar ) ) ) - dotNL * .94 ) * directLight.color * BRDF_Lambert( material.diffuseColor );`)
const TEN_RENGI = `#include <map_fragment>
  diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( .2126, .7152, .0722 ) ) ), diffuseColor.rgb, .86 );
  diffuseColor.rgb *= 1. - .3 * smoothstep( .18, .6, diffuseColor.g );`
const SAC_ISIGI = PARCA.replace(ISIN, `
  vec3 irradiance = saturate( dot( geometryNormal, directLight.direction ) * .75 + .25 ) * directLight.color;
  vec3 telYon = normalize( cross( geometryNormal, normalize( cross( ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz, geometryNormal ) + 1e-4 ) ) + ( material.diffuseColor.r - .05 ) * .8 * geometryNormal );
  float th = dot( telYon, normalize( directLight.direction + geometryViewDir ) );
  float bant = pow( max( 0., 1. - th * th ), 45. ) * saturate( dotNL * 2. );
  reflectedLight.directSpecular += directLight.color * bant * ( .012 + material.diffuseColor * .22 );`)
  .replace('reflectedLight.directSpecular += irradiance * specularBRDF', 'reflectedLight.directSpecular += .2 * dotNL * directLight.color * specularBRDF')
const TEL_ISIGI = SAC_ISIGI.replace(/vec3 telYon = [^;]+;/, 'vec3 telYon = normalize( vTel );')

/** Binanın pişmiş ışığına bağlar; her türün kendi program anahtarı olur. */
function bagla<M extends THREE.Material>(m: M, anahtar: string) { isikBagla(m, false); m.customProgramCacheKey = () => 'kisi-' + anahtar; return m }

const BEYAZ = (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t })()
const KUMAS = ['ust', 'alt'], malzemeler = new Map<string, THREE.MeshStandardMaterial>()
/** `mimikli`: yüz biçimli ağ; aynı malzemeyi biçimsiz ağla paylaşırsa three.js her karede program değiştirir. */
function malzemeYap(asil: THREE.MeshStandardMaterial, rol: string, mimikli: boolean, renk?: string, sac = '#2a1c14') {
  const ozel = KUMAS.includes(rol), anahtar = [asil.uuid, rol, mimikli, renk, rol === 'ten' ? sac : ''].join('|')
  if (!ozel && malzemeler.has(anahtar)) return malzemeler.get(anahtar)!
  let m: THREE.MeshStandardMaterial
  if (rol === 'sactel' || rol === 'kastel') m = bagla(telMalzeme(renk ?? '#2a1c14', rol === 'sactel' ? 'sac' : 'kas', TEL_ISIGI), rol)
  else {
    m = new THREE.MeshStandardMaterial({ map: asil.map, normalMap: asil.normalMap, color: renk ?? '#ffffff', metalness: 0, roughness: PURUZ[rol] ?? 0.88, envMapIntensity: 0.7 })
    if (rol === 'sac' || rol === 'sacak') {
      m.side = THREE.DoubleSide
      if (rol === 'sac') m.alphaTest = 0.6; else { m.transparent = true; m.depthWrite = false; m.alphaTest = 0.02 }
      m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', SAC_ISIGI) }
    } else if (rol === 'kas' || rol === 'kirpik') {
      m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide
      if (rol === 'kas') m.opacity = 0.82; else m.color.set('#161010')
    } else if (rol === 'kornea') {
      m.map = m.normalMap = null; m.color.set('#000000'); m.transparent = true; m.depthWrite = false; m.blending = THREE.AdditiveBlending; m.opacity = 0.6
    } else if (rol === 'goz') m.color.set('#d6cdc6')
    else if (rol === 'ten') {
      m.normalScale.setScalar(0.8)
      m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', TEN_ISIGI).replace('#include <map_fragment>', TEN_RENGI); tenDokusu(sh, sac) }
    } else if (ozel) m.side = THREE.DoubleSide
    if (!ozel) bagla(m, rol === 'ten' || rol === 'sac' || rol === 'sacak' ? rol : 'duz')
  }
  if (!ozel) malzemeler.set(anahtar, m)
  return m
}

// ---------- kişi ----------

type Orgu = THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
interface Din { b: THREE.Bone; d: THREE.Quaternion; u: THREE.Quaternion }
const ayniIskelet = (a: THREE.Skeleton, b: THREE.Skeleton) => a.bones.length === b.bones.length && a.bones.every((k, i) => k === b.bones[i] && a.boneInverses[i].equals(b.boneInverses[i]))
const ciz = (o: Orgu, tam: boolean) => o.geometry.setDrawRange(0, tam ? Infinity : 0)
const { lerp, clamp, smoothstep } = THREE.MathUtils

export class Oyuncu {
  /** Yerde, +z yönüne bakar. */
  kok = new THREE.Group()
  /** 0 uzak, 1 orta, 2 yakın (saç telleri ve dişler); -1 sahnede değil. */
  kademe = 1
  hedefPoz: Poz = 'dur'
  /** Başın döneceği açı (gövdeye göre); yoksa kendiliğinden bakınır. */
  bakis: number | null = null
  /** Oturma payı 0..1, oturulan yerin yüksekliği ve ayak basamağı. */
  otur = 0; oturY = 0.46; basamak = 0
  tohum: number
  private govde: THREE.Object3D
  private kemik: Record<string, THREE.Bone> = {}
  private din: Record<string, Din> = {}
  private yonler: Record<string, THREE.Vector3> = {}
  private orgu: Orgu[] = []; private ayrinti: Orgu[] = []; private uzak: Orgu[] = []; private dis: Orgu[] = []; private tel: Orgu[] = []; private kapak: Orgu[] = []
  private yuz = new Float32Array(5)
  private bukum: Bukum = { bKol: { value: new THREE.Vector2() }, bDiz: { value: new THREE.Vector2() }, bBel: { value: 0 }, bCeket: { value: 1 } }
  private poz = Float32Array.from(POZLAR.dur)
  private olcu = { ust: 0.42, alt: 0.4, kalca: 0.9, kalcaZ: 0, bilek: 0.08, bilekZ: 0, top: 0.13, a0: 0, b0: 0, acik: 0 }
  private faz: number; private hizi = 0; private basY = 0; private inis = 0
  private esya: THREE.Object3D | null = null
  private sablon: Sablon
  /** Otururken dizlerin yana açılması; etekte bitişik. */
  private acikDiz: number

  constructor(sablon: Sablon, { boy = 1.7, renkler = {}, tohum = 0, cocuk = false, etek = false, kavrar = false }: { boy?: number; renkler?: Renkler; tohum?: number; cocuk?: boolean; etek?: boolean; kavrar?: boolean } = {}) {
    this.sablon = sablon; this.tohum = tohum; this.faz = tohum % 6; this.acikDiz = etek ? -0.04 : 0.07
    this.govde = iskeletKopya(sablon.sahne); this.kok.add(this.govde); this.govde.scale.setScalar(boy / sablon.boy)
    this.kok.updateMatrixWorld(true)
    const iskelet: THREE.Skeleton[] = []
    this.govde.traverse((n) => {
      if ((n as THREE.Bone).isBone) this.kemik[n.name] = n as THREE.Bone
      const o = n as Orgu
      if (!o.isSkinnedMesh) return
      const rol = o.material.name.split('.')[0], uzak = o.name.startsWith('uzak') || !!o.parent?.name.startsWith('uzak'), es = iskelet.find((i) => ayniIskelet(i, o.skeleton))
      if (es) o.bind(es, o.bindMatrix); else iskelet.push(o.skeleton)
      o.frustumCulled = false; o.receiveShadow = true; o.raycast = () => {}
      o.userData = { rol }; this.orgu.push(o)
      if (uzak) {
        // uzak kopya gölgeyi her kademede verir; yakında kendisi çizilmez
        if (rol === 'kornea') { o.visible = false; return }
        o.castShadow = rol !== 'kas' && rol !== 'goz'; this.uzak.push(o)
        o.onBeforeShadow = () => ciz(o, true); o.onAfterShadow = () => ciz(o, false)
        o.onBeforeRender = () => ciz(o, this.kademe === 0); o.onAfterRender = () => ciz(o, false)
      } else this.ayrinti.push(o)
      if (o.morphTargetInfluences) this.kapak.push(o)
      if (rol === 'dis') { this.dis.push(o); o.visible = false }
    })
    const ek = (o: Orgu, rol: string, geo = o.geometry) => {
      const k = new THREE.SkinnedMesh(geo, o.material) as Orgu
      k.position.copy(o.position); k.quaternion.copy(o.quaternion); k.scale.copy(o.scale); o.parent!.add(k); k.bind(o.skeleton, o.bindMatrix)
      k.frustumCulled = false; k.receiveShadow = true; k.raycast = () => {}; k.userData = { rol }; this.orgu.push(k); return k
    }
    for (const o of this.ayrinti.slice()) {
      const rol = o.userData.rol as string
      if (rol === 'sac') { const k = ek(o, 'sacak'); k.renderOrder = 1; this.ayrinti.push(k) } // saç kenarlarının yumuşak katı
      if (sablon.telAl && (rol === 'sac' || rol === 'kas')) { const k = ek(o, rol + 'tel', new THREE.BufferGeometry()); k.visible = false; k.userData.asil = o.geometry; this.tel.push(k) }
    }
    if (renkler.kat) for (const o of this.orgu.filter((x) => x.userData.rol === 'ust')) {
      const k = ek(o, 'ceket'), uzak = this.uzak.includes(o)
      if (uzak) { k.onBeforeRender = () => ciz(k, this.kademe === 0); k.onAfterRender = () => ciz(k, false); this.uzak.push(k) } else this.ayrinti.push(k)
    }
    this.renkVer(renkler)
    this.kur(cocuk, kavrar)
  }

  private renkVer(r: Renkler) {
    const giysi = new Map<string, THREE.MeshStandardMaterial>(), ust = this.orgu.find((o) => o.userData.rol === 'ust'), ceketUcu = r.kat && ust ? ceketUcuBul(ust.geometry) : undefined
    for (const o of this.orgu) {
      const rol = o.userData.rol as string, asil = o.material
      if (rol !== 'ust' && rol !== 'alt' && rol !== 'ceket') { o.material = malzemeYap(asil, rol, !!o.morphTargetInfluences || rol === 'kastel', r[(rol.startsWith('sac') ? 'sac' : rol === 'kastel' ? 'kas' : rol) as 'sac'], r.sac); continue }
      let m = giysi.get(rol)
      if (!m) {
        const kat = rol === 'ceket' ? r.kat : undefined
        m = malzemeYap(asil, rol === 'ceket' ? 'ust' : rol, false, r[rol])
        if (kat || (rol === 'ust' && r.duz)) m.map = BEYAZ // düz kumaş; örgü deseni dokunun koordinatını kullanır
        if (kat) { m.normalMap = null; m.roughness = 0.8 }
        bagla(m, kumasYap(m, o, this.bukum, rol, { kat, kravat: rol === 'ust' ? r.kravat : undefined, altta: rol === 'ust' && !!r.kat, utulu: r.utulu, etek: rol === 'alt' && this.acikDiz < 0, ceketUcu: rol === 'alt' ? ceketUcu : undefined })); giysi.set(rol, m)
      }
      o.material = m
    }
  }

  /** Dinlenme duruşunu ve ölçüleri kaydeder. */
  private kur(cocuk: boolean, kavrar: boolean) {
    if (cocuk) { this.kemik.head.scale.setScalar(1.2); this.kok.updateMatrixWorld(true) } // çocukta baş gövdeye göre büyük
    const kq = this.govde.getWorldQuaternion(new THREE.Quaternion()).invert(), Q = () => new THREE.Quaternion(), yer = (ad: string) => this.kemik[ad].getWorldPosition(new THREE.Vector3())
    for (const ad of KEMIK) {
      const b = this.kemik[ad]
      if (b) this.din[ad] = { b, d: kq.clone().multiply(b.getWorldQuaternion(Q())), u: kq.clone().multiply(b.parent!.getWorldQuaternion(Q())).invert() }
    }
    for (const s of ['l', 'r']) for (const [a, b] of [['upperarm_', 'lowerarm_'], ['lowerarm_', 'hand_']]) this.yonler[a + s] = yer(b + s).sub(yer(a + s)).normalize()
    const k = yer('thigh_l'), d = yer('calf_l'), a = yer('foot_l'), t = yer('ball_l')
    this.olcu = {
      ust: Math.hypot(d.y - k.y, d.z - k.z), alt: Math.hypot(a.y - d.y, a.z - d.z), kalca: k.y, kalcaZ: k.z, bilek: a.y, bilekZ: a.z, top: t.z - a.z,
      a0: Math.atan2(d.z - k.z, k.y - d.y), b0: Math.atan2(a.z - d.z, d.y - a.y), acik: Math.atan2(a.x - k.x, k.y - a.y) - 0.02,
    }
    this.parmakKivir(kavrar ? [0.75, 1.75, 2.3] : [0.3, 0.85, 1.2])
    // yalnız oynayan kemikler her karede hesaplansın
    const oynar = new Set<THREE.Object3D>(Object.values(this.din).map((x) => x.b)); oynar.add(this.govde)
    this.govde.traverse((o) => { if (!oynar.has(o)) { o.updateMatrix(); o.matrixAutoUpdate = false } })
  }

  /** Dümdüz duran parmakları doğal, hafif kapalı ele çevirir. */
  private parmakKivir(acilar: number[]) {
    const yer = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3()), dq = (b: THREE.Object3D) => b.getWorldQuaternion(new THREE.Quaternion())
    const cevir = (b: THREE.Bone, fark: THREE.Quaternion) => { b.quaternion.copy(dq(b.parent!).invert().multiply(fark).multiply(dq(b))); b.updateMatrixWorld(true) }
    for (const s of ['l', 'r']) {
      const k = (ad: string) => this.kemik[`${ad}_${s}`]
      if (!k('middle_02')) continue
      const ileri = yer(k('middle_02')).sub(yer(k('middle_01'))).normalize(), enine = yer(k('index_01')).sub(yer(k('pinky_01'))).normalize(), avuc = ileri.clone().cross(enine).normalize()
      if (avuc.x * (s === 'l' ? 1 : -1) > 0) avuc.negate()
      for (const parmak of ['index', 'middle', 'ring', 'pinky']) for (const n of [1, 2, 3]) {
        const b = k(`${parmak}_0${n}`), c = b?.children.find((x) => (x as THREE.Bone).isBone), aci = acilar[n - 1] * (parmak === 'index' ? 0.8 : 1)
        if (!b) continue
        cevir(b, c ? new THREE.Quaternion().setFromUnitVectors(yer(c).sub(yer(b)).normalize(), ileri.clone().multiplyScalar(Math.cos(aci)).addScaledVector(avuc, Math.sin(aci))) : new THREE.Quaternion().setFromAxisAngle(ileri.clone().cross(avuc).normalize(), 0.25))
      }
      for (const n of [1, 2, 3]) {
        const b = k(`thumb_0${n}`), c = b?.children.find((x) => (x as THREE.Bone).isBone)
        if (!c) continue
        const yon = yer(c).sub(yer(b)).normalize()
        cevir(b, new THREE.Quaternion().setFromUnitVectors(yon, yon.clone().multiplyScalar([0.75, 0.5, 0.4][n - 1]).addScaledVector(ileri, [0.45, 0.6, 0.6][n - 1]).addScaledVector(avuc, [0.2, 0.22, 0.3][n - 1]).normalize()))
      }
    }
  }

  private don(ad: string, q: THREE.Quaternion) { const k = this.din[ad]; if (k) k.b.quaternion.copy(k.u).multiply(q).multiply(k.d) }
  private euler(ad: string, x: number, y: number, z: number, sira: THREE.EulerOrder = 'XYZ') { this.don(ad, q1.setFromEuler(e1.set(x, y, z, sira))) }
  private kol(s: 'l' | 'r', p: number[], salinim: number) {
    const i = s === 'l' ? 1 : -1
    v1.set(i * p[0], p[1], p[2] + salinim).normalize(); v2.set(i * p[3], p[4], p[5] + salinim * 1.25).normalize()
    this.bukum.bKol.value[s === 'l' ? 'x' : 'y'] = Math.acos(clamp(v1.dot(v2), -1, 1))
    q1.setFromUnitVectors(this.yonler['upperarm_' + s], v1); q2.setFromUnitVectors(this.yonler['lowerarm_' + s], v2)
    this.don('upperarm_' + s, q1); this.don('lowerarm_' + s, q3.copy(q1).invert().multiply(q2))
  }

  /**
   * Yürüyüşte bir ayağın yeri: ilk yarıda yere basar ve gövdeye göre tam gövde hızıyla geriler, ikinci yarıda öne savrulur.
   * z bileğin kalçaya göre önü, y yerden yüksekliği, egim ayağın eğimi (+ topuk yukarı).
   */
  private adim(faz: number, yarim: number, w: number) {
    const o = this.olcu, f = (((faz / Math.PI) % 2) + 2) % 2, basar = f < 1, u = basar ? f : f - 1
    let z = basar ? yarim * (1 - 2 * u) : yarim * (2 * u * u * (3 - 2 * u) - 1), egim: number, kalk = 0
    if (basar) egim = u < 0.16 ? -0.26 * (1 - u / 0.16) : 0.62 * Math.max(0, (u - 0.62) / 0.38) ** 1.6
    else { egim = lerp(0.62, -0.26, smoothstep(u, 0, 0.85)); kalk = 0.055 * Math.sin(Math.PI * u) ** 1.5 }
    egim *= w
    const s = Math.sin(egim), c = Math.cos(egim)
    if (egim > 0) z += o.top * (1 - c) + o.bilek * s
    return { z, y: o.bilek * c + (egim > 0 ? o.top : 0.05) * Math.abs(s) + kalk * w, egim, basar }
  }

  /** dt gerçek saniye, t saat, hiz kök noktasının metre/saniye hızı. */
  guncelle(dt: number, t: number, hiz: number) {
    const p = this.poz, h = POZLAR[this.hedefPoz], yum = 1 - Math.exp(-dt * 6), o = this.olcu
    for (let i = 0; i < p.length; i++) p[i] += (h[i] - p[i]) * yum
    this.hizi += (hiz - this.hizi) * (1 - Math.exp(-dt * 12))
    const v = Math.min(this.hizi, 3.2), w = smoothstep(v, 0.02, 0.6) * (1 - this.otur), dur = 1 - w, bacak = o.ust + o.alt
    const yarim = bacak * Math.sin(Math.min(0.43, 0.2 + v * 0.17)) * Math.max(0.35, w)
    this.faz += (dt * Math.PI * v) / (2 * yarim)
    // s: sol bacak önde +, c: gövde yalpası
    const s = Math.cos(this.faz), c = Math.sin(this.faz), T = t + this.tohum * 7.3, nefes = Math.sin(T * 1.7), agirlik = Math.sin(T * 0.37) * dur * (1 - this.otur)
    const ot = this.otur, kalkis = Math.sin(Math.PI * ot), legen = 0.03 * w - 0.12 * ot + 0.3 * kalkis

    // ayak hedefleri ve kalça yüksekliği
    const L = this.adim(this.faz, yarim * Math.min(1, w * 1.6), w), R = this.adim(this.faz + Math.PI, yarim * Math.min(1, w * 1.6), w)
    const kisi = ((this.tohum * 37) % 11) / 11
    let kalca = o.kalca - 0.006
    for (const a of [L, R]) kalca = Math.min(kalca, a.y + Math.sqrt(Math.max(0.01, (bacak * 0.997) ** 2 - (a.z + o.bilekZ - o.kalcaZ) ** 2)))
    this.inis += (o.kalca - kalca - this.inis) * (1 - Math.exp(-dt * 25))
    const yk = lerp(o.kalca - this.inis, this.oturY + 0.1, ot)
    // bacağı yere yetişmeyen (çocuk, yüksek tabure) koltuğun üstünde oturur, baldırı sarkar
    const sark = smoothstep(this.oturY + 0.1 - o.bilek - this.basamak - o.alt, 0, 0.12)
    this.govde.position.set(agirlik * 0.018, yk - o.kalca, 0)
    for (const [yan, a, isr] of [['l', L, 1], ['r', R, -1]] as const) {
      // oturunca ayaklar öne: kişiden kişiye biraz farklı
      const zO = lerp(ON, o.ust * 0.94, sark) + (this.acikDiz < 0 ? 0 : (isr > 0 ? 0.04 : -0.05) * (kisi - 0.4) * 2), dz = lerp(a.z + o.bilekZ - o.kalcaZ, zO, ot), dy = yk - lerp(a.y, lerp(o.bilek + this.basamak, this.oturY + 0.1 - o.alt * 0.96, sark), ot), d = Math.min(bacak * 0.999, Math.hypot(dz, dy))
      const yon = Math.atan2(dz, dy), kA = Math.acos(clamp((o.ust ** 2 + d * d - o.alt ** 2) / (2 * o.ust * d), -1, 1)), kB = Math.acos(clamp((o.alt ** 2 + d * d - o.ust ** 2) / (2 * o.alt * d), -1, 1))
      const ac = yon + kA - o.a0, baldir = yon - kB, diz = o.b0 + ac - baldir
      this.euler('thigh_' + yan, -ac - legen, 0, isr * (0.025 * dur - o.acik + this.acikDiz * ot) - agirlik * 0.03, 'ZXY')
      this.don('calf_' + yan, q1.setFromAxisAngle(X, diz)); this.bukum.bDiz.value[yan === 'l' ? 'x' : 'y'] = diz
      this.euler('foot_' + yan, a.egim * (1 - ot) + ac - diz, 0, isr * (o.acik - 0.025 * dur - this.acikDiz * ot))
      this.don('ball_' + yan, q1.setFromAxisAngle(X, a.basar ? -Math.max(0, a.egim) : 0))
    }

    // gövde
    this.euler('pelvis', legen, -s * 0.09 * w, c * 0.03 * w + agirlik * 0.03)
    const egil = p[12] + 0.25 * kalkis
    this.euler('spine_01', egil * 0.4 + 0.06 * ot, p[13] * 0.4 + s * 0.06 * w, -c * 0.02 * w - agirlik * 0.035)
    this.euler('spine_02', egil * 0.35 + nefes * 0.006, p[13] * 0.35 + s * 0.05 * w, 0)
    this.euler('spine_03', egil * 0.25 + nefes * 0.01, p[13] * 0.25 + s * 0.05 * w, 0)
    let by = Math.sin(T * 0.43) * 0.22 * (1 - w * 0.6) * (this.bakis === null ? 1 : 0.15) + p[15]
    if (this.bakis !== null) by += clamp(this.bakis, -1.1, 1.1)
    this.basY += (by - this.basY) * (1 - Math.exp(-dt * 5))
    const bx = p[14] + Math.sin(T * 0.61) * 0.04
    this.euler('neck_01', bx * 0.4, this.basY * 0.4, 0, 'YXZ'); this.euler('head', bx * 0.6, this.basY * 0.6, Math.sin(T * 0.29) * 0.03, 'YXZ')
    this.bukum.bBel.value = Math.abs(egil) + ot * 0.6
    if (this.kademe > 0) this.mimik(dt, T, w, kisi)

    // kollar
    const is = this.hedefPoz, r = Array.from(p.subarray(0, 6)), l = Array.from(p.subarray(6, 12))
    if (is === 'anlat' || is === 'oturAnlat') { r[3] += Math.sin(T * 2.4) * 0.2; r[4] += Math.sin(T * 3.1) * 0.22 }
    else if (is === 'banko') { r[4] += Math.sin(T * 5.2) * 0.05; l[4] += Math.sin(T * 4.3 + 1) * 0.05; r[3] += Math.sin(T * 0.8) * 0.1 }
    else if (is === 'bant') { const a = Math.sin(T * 2.1), b = Math.sin(T * 1.7 + 2); r[2] += a * 0.16; r[4] += a * 0.12; l[2] += b * 0.16; l[4] += b * 0.12; r[3] += b * 0.12 }
    else if (is === 'masaj') { const a = Math.sin(T * 0.9) * 0.3, b = Math.sin(T * 2.6) * 0.07; r[0] -= a * 0.7; r[3] -= a; l[0] += a * 0.7; l[3] += a; r[4] += b; l[4] -= b } // iki el birlikte sırt boyunca kayar
    else if (is === 'tara') { r[4] += Math.sin(T * 1.6) * 0.55; r[3] += Math.sin(T * 2.7) * 0.3 }
    else if (is === 'telefon' || is === 'oturTelefon' || is === 'tablet') r[4] += Math.sin(T * 1.4) * 0.03
    const genis = Math.min(0.42, 0.16 + v * 0.2) * w
    this.kol('r', r, s * genis * (is === 'dur' ? 1 : 0.15)); this.kol('l', l, -s * genis * (is === 'dur' || is === 'telefon' || is === 'kolda' || is === 'anlat' || is === 'belge' || is === 'tara' ? 1 : 0.15))
    this.tutus += ((is === 'it' && this.tut ? 1 : 0) - this.tutus) * (1 - Math.exp(-dt * 7))
    if (this.tutus > 0.01) { this.kok.updateMatrixWorld(true); this.kavra('r'); this.kavra('l') }
    if (this.esya) this.esyaYerlestir(this.esya)
  }

  /** Ellerin kavradığı dikey boru (kişiye göre yan, yükseklik, ön) ve kavrama oranı. */
  tut: THREE.Vector3 | null = null
  private tutus = 0
  /** Kolu iki kemikli çözümle uzatır: avuç borunun dış yanına gelir, dirsek aşağıda kalır. */
  private kavra(s: 'l' | 'r') {
    const h = this.tut ?? TUT0, i = s === 'l' ? 1 : -1, ust = this.din['upperarm_' + s], b = ust.b
    const om = this.kok.worldToLocal(b.getWorldPosition(new THREE.Vector3())), di = this.kok.worldToLocal(this.kemik['lowerarm_' + s].getWorldPosition(new THREE.Vector3())), el = this.kok.worldToLocal(this.kemik['hand_' + s].getWorldPosition(new THREE.Vector3()))
    const A = om.distanceTo(di), B = di.distanceTo(el) + AVUC, yon = new THREE.Vector3(i * (h.x + 0.03), h.y, h.z).sub(om), d = clamp(yon.length(), Math.abs(A - B) + 0.01, (A + B) * 0.995); yon.normalize()
    const as = new THREE.Vector3(i * 0.35, -1, -0.15).addScaledVector(yon, -(i * 0.35 * yon.x - yon.y - 0.15 * yon.z)).normalize(), k = clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1)
    const u = yon.clone().multiplyScalar(k).addScaledVector(as, Math.sqrt(1 - k * k)), a = yon.multiplyScalar(d).addScaledVector(u, -A).normalize()
    // gövdenin eğimini çıkar: kol yönleri dinlenme duruşunun eksenlerinde verilir
    const ters = this.kok.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(b.parent!.getWorldQuaternion(new THREE.Quaternion())).multiply(ust.u).invert()
    u.applyQuaternion(ters); a.applyQuaternion(ters)
    const t = this.tutus, onceU = di.clone().sub(om).normalize().applyQuaternion(ters), onceA = el.clone().sub(di).normalize().applyQuaternion(ters)
    u.lerpVectors(onceU, u, t); a.lerpVectors(onceA, a, t)
    this.kol(s, [i * u.x, u.y, u.z, i * a.x, a.y, a.z], 0)
  }

  private mimik(dt: number, T: number, w: number, kisi: number) {
    const y = this.yuz, [gul, dik] = YUZ[this.hedefPoz], yum = 1 - Math.exp(-dt * 4), soz = this.hedefPoz === 'anlat' || this.hedefPoz === 'oturAnlat', konusur = soz && Math.sin(T * 0.7) > -0.35
    y[1] += (gul * (0.55 + kisi * 0.7) * (0.75 + 0.35 * Math.sin(T * 0.31)) * (1 - w * 0.4) - y[1]) * yum
    y[3] += (dik * (0.6 + 0.4 * Math.sin(T * 0.23 + 1)) - y[3]) * yum
    y[2] += ((Math.sin(T * 0.53) > (soz ? 0.58 : 0.93) ? 0.6 : 0.06) * (1 - y[3]) - y[2]) * yum
    y[4] += ((konusur ? Math.max(0, 0.45 + 0.4 * Math.sin(T * 11.3) + 0.35 * Math.sin(T * 7.1 + 1)) : 0) - y[4]) * (1 - Math.exp(-dt * 22))
    const ara = 3.1 + (this.tohum % 7) * 0.31, u = (T + Math.sin(T * 0.21) * 0.8) % ara // göz kırpma
    y[0] = (u < 0.07 ? u / 0.07 : u < 0.24 ? 1 - (u - 0.07) / 0.17 : 0) * (1 - 0.3 * y[1] - 0.35 * y[3])
    for (const o of this.kapak) for (let i = 0; i < y.length; i++) o.morphTargetInfluences![i] = y[i]
  }

  gorunum(kademe: number) {
    if (kademe === this.kademe) return
    this.kademe = kademe
    if (kademe < 0) { this.kok.removeFromParent(); return } // sahne dışında: matrisleri de hesaplanmaz
    for (const o of this.ayrinti) o.visible = kademe > 0
    for (const o of this.dis) o.visible = kademe > 1
    for (const o of this.uzak) if (!o.castShadow) o.visible = kademe === 0
    this.ceketGoster()
    if (kademe > 1) void this.telKur()
    for (const o of this.tel) o.visible = kademe > 1 && !!o.userData.hazir
  }

  /** Ceket ya da mont üstünde mi; güvenlikte çıkarılır. */
  private giyik = true
  ceket(giyik: boolean) {
    if (giyik === this.giyik) return
    this.giyik = giyik; this.bukum.bCeket.value = giyik ? 1 : 0; this.ceketGoster()
  }
  private ceketGoster() { for (const o of this.orgu) if (o.userData.rol === 'ceket') o.visible = this.giyik && (this.uzak.includes(o) || this.kademe > 0) }

  /** Saç tellerini ilk yakın çekimde indirir ve kurar; aynı şablondaki kişiler paylaşır. */
  private async telKur() {
    if (!this.sablon.telAl || this.tel.every((o) => o.userData.hazir)) return
    const geo = this.tel.map((o) => [o.userData.rol.slice(0, 3) as TelRol, o.userData.asil as THREE.BufferGeometry] as const)
    this.sablon.telSoz ??= this.sablon.telAl().then((b) => { const blok = telOku(b); return Object.fromEntries(geo.map(([rol, asil]) => [rol, telGeo(blok[rol], rol, asil)])) as Record<TelRol, THREE.BufferGeometry> })
    try {
      const g = await this.sablon.telSoz
      for (const o of this.tel) {
        if (o.userData.hazir) continue
        o.geometry = g[o.userData.rol.slice(0, 3) as TelRol]; o.userData.hazir = true; o.visible = this.kademe > 1
        if (o.geometry.morphAttributes.position) { o.updateMorphTargets(); this.kapak.push(o) }
      }
    } catch { this.sablon.telSoz = undefined } // inmezse dokulu saç yeter; sonraki yakın çekimde yine denenir
  }

  /** Eldeki eşya; userData.tur: telefon, tablet, canta, pasaport, dedektor. */
  esyaTut(nesne: THREE.Object3D | null) {
    if (this.esya === nesne) return
    if (this.esya) this.kok.remove(this.esya)
    this.esya = nesne
    if (nesne) this.kok.add(nesne)
  }
  private esyaYerlestir(n: THREE.Object3D) {
    this.kok.updateMatrixWorld(true)
    const el = this.kok.worldToLocal(this.kemik.hand_r.getWorldPosition(v1)), tur = n.userData.tur
    if (tur === 'telefon') n.position.set(el.x + 0.03, el.y + 0.05, el.z + 0.05)
    else if (tur === 'pasaport') n.position.set(el.x + 0.02, el.y + 0.03, el.z + 0.1)
    else if (tur === 'dedektor') { const on = this.kok.worldToLocal(this.kemik.lowerarm_r.getWorldPosition(v2)); n.position.copy(el); n.lookAt(this.kok.localToWorld(on.sub(el).multiplyScalar(-1).add(el))) }
    else if (tur === 'canta') { const on = this.kok.worldToLocal(this.kemik.lowerarm_r.getWorldPosition(v2)); n.position.copy(on).lerp(el, 0.55); n.position.y -= 0.01 }
    else { const sol = this.kok.worldToLocal(this.kemik.hand_l.getWorldPosition(v2)); n.position.copy(el).add(sol).multiplyScalar(0.5); n.position.y += 0.05; n.position.z += 0.05 }
  }

  birak() { for (const o of this.orgu) if (KUMAS.includes(o.userData.rol) || o.userData.rol === 'ceket') o.material.dispose(); this.kok.removeFromParent() }
}
