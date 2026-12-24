// Kumaş ve ten yüzeyi: hareketle derinleşen kıvrımlar, örgü dokusu, gözenek, saç dibi.
// Mağaza simülasyonundan uyarlandı; hepsi gölgelendiricide hesaplanır, ek doku indirilmez.
import * as THREE from 'three'

type Golgelendirici = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }
export interface Bukum { bKol: { value: THREE.Vector2 }; bDiz: { value: THREE.Vector2 }; bBel: { value: number }; bCeket: { value: number } }

let gurultu: THREE.Data3DTexture | null = null
/** 64³ yumuşak gürültü: rgb eğim, a yükseklik. */
function gurultuAl() {
  if (gurultu) return gurultu
  const N = 64, h = new Float32Array(N ** 3), yum = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  let tohum = 7
  const rast = () => ((tohum = (Math.imul(tohum ^ (tohum >>> 15), 2246822519) + 2654435769) | 0) >>> 0) / 4294967296
  for (const [n, g] of [[4, 1], [8, 0.42], [16, 0.16]]) {
    const l = Float32Array.from({ length: n ** 3 }, rast), ad = N / n
    const o = Array.from({ length: N }, (_, i): [number, number, number] => { const a = Math.floor(i / ad); return [a, (a + 1) % n, yum(i / ad - a)] })
    for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const [x0, x1, u] = o[x], [y0, y1, v] = o[y], [z0, z1, w] = o[z]
      const s = (a: number, b: number) => { const p = l[x0 + n * (a + n * b)]; return p + (l[x1 + n * (a + n * b)] - p) * u }
      const a = s(y0, z0), c = s(y0, z1), e = a + (s(y1, z0) - a) * v
      h[i] += g * (e + (c + (s(y1, z1) - c) * v - e) * w - 0.5)
    }
  }
  const v = new Uint16Array(N ** 3 * 4), y = THREE.DataUtils.toHalfFloat, m = N - 1, al = (a: number, b: number, c: number) => h[(a & m) + N * ((b & m) + N * (c & m))]
  for (let c = 0, i = 0; c < N; c++) for (let b = 0; b < N; b++) for (let a = 0; a < N; a++, i += 4) {
    v[i] = y(((al(a + 1, b, c) - al(a - 1, b, c)) * N) / 2); v[i + 1] = y(((al(a, b + 1, c) - al(a, b - 1, c)) * N) / 2)
    v[i + 2] = y(((al(a, b, c + 1) - al(a, b, c - 1)) * N) / 2); v[i + 3] = y(al(a, b, c) + 0.5)
  }
  gurultu = new THREE.Data3DTexture(v, N, N, N)
  gurultu.type = THREE.HalfFloatType; gurultu.format = THREE.RGBAFormat; gurultu.wrapS = gurultu.wrapT = gurultu.wrapR = THREE.RepeatWrapping
  gurultu.minFilter = THREE.LinearMipmapLinearFilter; gurultu.magFilter = THREE.LinearFilter; gurultu.generateMipmaps = true; gurultu.needsUpdate = true
  return gurultu
}

// COLOR_0: r saç dibi, g köşe gölgesi (modelde pişmiş)
const TEPE = (s: string) => s.replace('#include <common>', '#include <common>\nattribute vec4 color; varying vec3 vDin; varying vec2 vKose;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDin = position; vKose = color.rg;')
const EGIM = `
  uniform highp sampler3D gurultu; varying vec3 vDin; varying vec2 vKose;
  vec3 egNormal( vec3 n, vec2 dH, float yuz ) {
    vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, n ), r2 = cross( n, sx );
    float det = dot( sx, r1 ) * yuz;
    return normalize( abs( det ) * n - sign( det ) * ( dH.x * r1 + dH.y * r2 ) );
  }`
const KAPANMA = (ek: string) => `#include <aomap_fragment>
  float kapanma = ${ek};
  reflectedLight.indirectDiffuse *= kapanma; reflectedLight.indirectSpecular *= kapanma; reflectedLight.directDiffuse *= mix( 1., kapanma, .4 );`
const KIVRIM = `
  uniform vec3 om, di, bi, bacakY; uniform vec2 bKol, bDiz; uniform float belY, bBel, siklik, sertlik; uniform vec2 boyun; uniform vec3 kravat;
  float tepe( float x, float g ) { x /= g; return exp( - x * x ); }
  // eks boyunca sık, ona dik yönde seyrek kıvrım; dibi keskin, sırtı yuvarlak
  void kivrim( vec3 eks, float sik, float seyrek, float g, inout float y, inout vec3 eg ) {
    vec4 n = texture( gurultu, vDin * seyrek + eks * dot( vDin, eks ) * ( sik - seyrek ) );
    float m = 2. * n.a - 1., r = sqrt( m * m + .03 );
    vec3 a = n.rgb * ( 2. * m / r * g );
    y += g * r; eg += a * seyrek + eks * dot( a, eks ) * ( sik - seyrek );
  }`
const KIVRIM_ANA = `
  vec3 yan = vec3( vDin.x < 0. ? - 1. : 1., 1., 1. ), kolE = normalize( bi - om ) * yan, kd = vDin - om * yan;
  float kt = dot( kd, kolE ), kb = yan.x > 0. ? bKol.x : bKol.y, db = yan.x > 0. ? bDiz.x : bDiz.y;
  float dirY = dot( di - om, normalize( bi - om ) ), kolB = length( bi - om );
  float kol = smoothstep( 0., .07, kt ) * ( 1. - smoothstep( .10, .17, length( kd - kolE * kt ) ) );
  float ust = smoothstep( belY - .05, belY + .05, vDin.y ), gov = 1. - kol;
  float gKol = .0007 + .0030 * tepe( kt - dirY, .075 ) * ( .35 + kb * .55 ) + .0022 * tepe( kt - kolB + .04, .07 ) + .0016 * tepe( kt - .04, .06 );
  float gEn = .0020 * tepe( vDin.y - belY, .075 ) * ( .7 + bBel * 2.5 ) + .0016 * tepe( length( kd ) - .10, .07 ) * ust
    + ( 1. - ust ) * ( .0030 * tepe( vDin.y - bacakY.y, .09 ) * ( .35 + db * .7 ) + .0032 * tepe( vDin.y - bacakY.z - .06, .07 ) + .0024 * tepe( vDin.y - bacakY.x + .07, .07 ) );
  float gBoy = mix( .0016, .0020 * smoothstep( belY + .38, belY + .1, vDin.y ), ust );
  float kY = 0.; vec3 kE = vec3( 0. );
  if ( kol > .01 ) kivrim( normalize( kolE + vec3( 0., .1, .35 ) ), 8., 2.4, gKol * kol * sertlik, kY, kE );
  if ( gov > .01 ) {
    kivrim( normalize( vec3( .22, 1., .12 ) ), 7., 1.9, gEn * gov * sertlik, kY, kE );
    kivrim( vec3( 0., 1., 0. ), .8, 4.2, gBoy * gov * sertlik, kY, kE );
  }
  float kTop = ( gKol * kol + ( gEn + gBoy ) * gov ) * sertlik;
  float kGor = smoothstep( .0010, .0050, kTop ), kDip = kTop > 0. ? clamp( kY / kTop, 0., 1. ) : 1.;
  vec2 kH = vec2( dot( kE, dFdx( vDin ) ), dot( kE, dFdy( vDin ) ) );
  // Örgü: yakından ilmek ilmek görünür, uzaklaşınca kaybolur
  vec2 orgu = vMapUv * siklik * 6.2832; float orS = 1. - smoothstep( .9, 2.4, max( length( dFdx( orgu ) ), length( dFdy( orgu ) ) ) );
  if ( orS > 0. ) { vec2 s = sin( orgu ), c = cos( orgu ), e = vec2( c.x * s.y, s.x * c.y ) * .00009 * orS; kH += vec2( dot( e, dFdx( orgu ) ), dot( e, dFdy( orgu ) ) ); diffuseColor.rgb *= 1. + .10 * orS * s.x * s.y; }
  normal = egNormal( normal, kH, faceDirection );
  diffuseColor.rgb *= mix( 1., .62 + .38 * smoothstep( .1, .55, kDip ), kGor );`

/** Dokunun metreye oranı: örgü ilmeği her giyside aynı boyda (2,4 mm) görünsün. */
function sikligiAl(g: THREE.BufferGeometry): number {
  if (g.userData.siklik) return g.userData.siklik
  const p = g.attributes.position, u = g.attributes.uv, ix = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  let al = 0, uv = 0
  for (let i = 0; i < ix.count; i += 3) {
    const x = ix.getX(i), y = ix.getX(i + 1), z = ix.getX(i + 2)
    a.fromBufferAttribute(p, x); b.fromBufferAttribute(p, y).sub(a); c.fromBufferAttribute(p, z).sub(a); al += b.cross(c).length()
    uv += Math.abs((u.getX(y) - u.getX(x)) * (u.getY(z) - u.getY(x)) - (u.getX(z) - u.getX(x)) * (u.getY(y) - u.getY(x)))
  }
  return (g.userData.siklik = Math.round(Math.sqrt(al / Math.max(1e-6, uv)) / 0.0024))
}

function eklemler(iskelet: THREE.Skeleton) {
  const yer = (ad: string) => new THREE.Vector3().setFromMatrixPosition(iskelet.boneInverses[iskelet.bones.findIndex((b) => b.name === ad)].clone().invert())
  const [om, di, bi, ka, dz, ay, be, bo] = ['upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'spine_01', 'neck_01'].map(yer)
  return { boyun: { value: new THREE.Vector2(bo.y, bo.z) }, om: { value: om }, di: { value: di }, bi: { value: bi }, bacakY: { value: new THREE.Vector3(ka.y, dz.y, ay.y) }, belY: { value: be.y } }
}

// Ceket ve yelek ayrı model değildir: üst giysinin biraz dışa itilmiş ikinci katı. Yaka açıklığı, kapanış, düğme ve kol boyu burada kesilir.
export type Kat = 'ceket' | 'yelek'
const KAT_TEPE = `#include <begin_vertex>
  { float ek = smoothstep( belY + .1, belY - .06, position.y ) * step( abs( position.x ), om.x + .02 );
    transformed += objectNormal * ( .008 + .012 * ek ); transformed.y -= .055 * ek; }`
const KAT_KES = (kat: Kat) => `#include <clipping_planes_fragment>
  float kX = abs( vDin.x ), kOn = step( om.z + .02, vDin.z ), dugme = belY + .10, ucY = boyun.x + .03;
  float kV = mix( .004, .062, smoothstep( dugme, ucY, vDin.y ) ), etek = .05 * smoothstep( dugme - .06, dugme - .26, vDin.y );
  float kYaka = kX - ( vDin.y > dugme ? kV : etek );
  if ( kOn > .5 && ( vDin.y > dugme || vDin.y < dugme - .06 ) && kYaka < 0. ) discard;
  if ( vDin.y > ucY - .012 && kX < .085 ) discard;
  ${kat === 'yelek' ? 'if ( kX > om.x + .012 ) discard;' : 'if ( dot( vec3( kX, vDin.yz ) - bi, normalize( bi - di ) ) > - .022 ) discard;'}`
const KAT_RENK = `#include <map_fragment>
  { float g = 1.; if ( kOn > .5 ) {
      float en = mix( .012, .052, smoothstep( dugme, ucY - .06, vDin.y ) ), kenar = kYaka - en;
      if ( vDin.y > dugme ) g *= 1. - .55 * exp( - kenar * kenar / 4e-6 ) + .10 * step( kenar, 0. );
      g *= 1. - .6 * exp( - vDin.x * vDin.x / 3e-6 ) * step( vDin.y, dugme + .01 );
      for ( int i = 0; i < 2; i ++ ) { float r = length( vDin.xy - vec2( .012, dugme - .01 - float( i ) * .085 ) ); g *= 1. - .7 * smoothstep( .0085, .0065, r ) + .35 * smoothstep( .0055, .0045, r ); }
    } diffuseColor.rgb *= g; }`
const KRAVAT = `#include <map_fragment>
  { float ky = clamp( ( boyun.x + .012 - vDin.y ) / .42, 0., 1. ), ken = ky < .09 ? mix( .021, .013, ky / .09 ) : mix( .013, .037, ky );
    if ( vDin.z > om.z + .02 && vDin.y < boyun.x + .012 && ky < 1. && abs( vDin.x ) < ken ) diffuseColor.rgb = kravat * ( ( ky < .09 ? .8 : 1. ) - .35 * smoothstep( .75, 1., abs( vDin.x ) / ken ) ) * ( .88 + .12 * step( .5, fract( ( vDin.x + vDin.y ) * 45. ) ) ); }`

/** Ceketin altındaki gömlek yanlarda ve arkada pantolonun içindedir. */
const ICERIDE = `#include <clipping_planes_fragment>
  if ( vDin.y < belY + .05 && abs( vDin.x ) < om.x + .03 && ( abs( vDin.x ) > .055 || vDin.z < om.z + .02 ) ) discard;`

/** Üst giysinin gövdedeki en alçak noktasından ceketin etek ucu. */
export function ceketUcuBul(ust: THREE.BufferGeometry) {
  const p = ust.attributes.position; let y = 9
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.1) y = Math.min(y, p.getY(i))
  return y - 0.055 + 0.04
}

export interface KumasEk { kat?: Kat; kravat?: string; altta?: boolean; etek?: boolean; /** Ütülü takım: kıvrımlar hafif. */ utulu?: boolean; /** Üstündeki ceketin etek ucu (m): altın bu yükseklikten yukarısı ceketin içinde kalır. */ ceketUcu?: number }
export function kumasYap(m: THREE.Material, orgu: THREE.SkinnedMesh, bukum: Bukum, rol: string, { kat, kravat, altta, etek, utulu, ceketUcu }: KumasEk = {}) {
  const u = { ...eklemler(orgu.skeleton), ...bukum, gurultu: { value: gurultuAl() }, siklik: { value: sikligiAl(orgu.geometry) }, sertlik: { value: utulu ? 0.55 : kat ? 0.9 : rol === 'alt' ? 1.6 : 1.8 }, kravat: { value: new THREE.Color(kravat ?? '#000000') } }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    sh.vertexShader = TEPE(sh.vertexShader)
    // üst giysi belde altın önünde kalsın
    if (rol === 'ust' || kat) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 om; uniform float belY;')
    if (kat) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', KAT_TEPE)
    if (rol === 'ust') sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      float bel = 1. - smoothstep( belY + .04, belY + .2, position.y );
      vec4 one = projectionMatrix * vec4( mvPosition.xyz * ( 1. - ${kat ? '( .012 + .075 * bel )' : '.06 * bel'} / max( .5, length( mvPosition.xyz ) ) ), 1. );
      gl_Position.z = one.z / one.w * gl_Position.w;`)
    // etek oturunca bacağın altında kalmasın
    if (etek) sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 one = projectionMatrix * vec4( mvPosition.xyz * ( 1. - .05 / max( .5, length( mvPosition.xyz ) ) ), 1. ); gl_Position.z = one.z / one.w * gl_Position.w;`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normalmap_pars_fragment>', '#include <normalmap_pars_fragment>' + EGIM + KIVRIM)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + KIVRIM_ANA)
      .replace('#include <aomap_fragment>', KAPANMA('mix( .35, 1., vKose.g ) * mix( 1., .7 + .3 * kDip, kGor )'))
    if (kat) sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', KAT_KES(kat)).replace('#include <map_fragment>', KAT_RENK)
    else if (kravat) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', KRAVAT)
    if (ceketUcu !== undefined) sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  if ( bCeket > .5 && vDin.y > ${ceketUcu.toFixed(4)} && ( abs( vDin.x ) > .06 || vDin.z < om.z + .02 ) ) discard;`)
    if (ceketUcu !== undefined) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float bCeket;')
    if (altta) sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', ICERIDE)
  }
  return `kumas-${rol === 'ust'}-${kat ?? ''}-${!!kravat}-${!!altta}-${!!etek}-${ceketUcu?.toFixed(4) ?? ''}`
}

export function tenDokusu(sh: Golgelendirici, sac: THREE.ColorRepresentation) {
  sh.uniforms.gurultu = { value: gurultuAl() }; sh.uniforms.sacRenk = { value: new THREE.Color(sac) }
  sh.vertexShader = TEPE(sh.vertexShader)
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <normalmap_pars_fragment>', '#include <normalmap_pars_fragment>\nuniform vec3 sacRenk;' + EGIM)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      vec4 gz = texture( gurultu, vDin * 62. ), ky = texture( gurultu, vDin * vec3( 150., 45., 150. ) ), lk = texture( gurultu, vDin * 9. );
      roughnessFactor += ( gz.a - .5 ) * .22 + ( lk.a - .5 ) * .16;
      diffuseColor.rgb *= 1. + ( gz.a - .5 ) * .10 + ( lk.a - .5 ) * vec3( .02, .09, .09 );
      diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * .35 + sacRenk * .5, smoothstep( .1, 1.05, vKose.r * ( .75 + ky.a * .5 ) ) * .75 );`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 gE = gz.rgb * 62. * .000028; normal = egNormal( normal, vec2( dot( gE, dFdx( vDin ) ), dot( gE, dFdy( vDin ) ) ), faceDirection );`)
    .replace('#include <aomap_fragment>', KAPANMA('mix( .4, 1., vKose.g )') + ' reflectedLight.indirectSpecular *= .5;')
}
