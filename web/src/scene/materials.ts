import * as THREE from 'three'
import {
  boucleBump, leafTexture, woodCeilingTexture, woodSlatTexture, marbleRoughness, marbleTexture, onyxTexture, paintingTexture,
  bluePaintingTexture, petalTexture, burlTexture, marblePlainTexture, suiteRugTexture, prayerRugTexture, mosaicTexture, wallpaperTexture, restaurantCarpetTexture, artScreenTexture, greenGlassTexture, greenRugTexture, rugTexture, starWallTexture, screenTexture, stonePanelTexture, velvetBump,
} from './textures'

// Fiziksel tabanlı malzemeler. Adlar terminal.json içindeki "materials" alanıyla aynı.

let built: ReturnType<typeof build> | null = null

function build() {
  const marble = marbleTexture()
  const stone = stonePanelTexture()
  const boucle = boucleBump()
  const velvet = velvetBump()

  const m = {
    mermer_krem: new THREE.MeshPhysicalMaterial({
      map: marble, roughnessMap: marbleRoughness(), roughness: 0.16, metalness: 0,
      clearcoat: 0.6, clearcoatRoughness: 0.08, color: '#eadcc5',
    }),
    tas_acik: new THREE.MeshPhysicalMaterial({ map: (() => { const t = marblePlainTexture().clone(); t.repeat.set(0.25, 0.25); t.needsUpdate = true; return t })(), roughness: 0.18, clearcoat: 0.5, color: '#ebe1d2' }),
    doseme_kenar: new THREE.MeshPhysicalMaterial({ map: (() => { const t = marblePlainTexture().clone(); t.repeat.set(0.25, 0.25); t.needsUpdate = true; return t })(), roughness: 0.18, clearcoat: 0.5, color: '#efe5d6' }),
    tas_ici: new THREE.MeshStandardMaterial({ color: '#cfc6b6', roughness: 0.85 }),
    ahsap_cita: new THREE.MeshPhysicalMaterial({ map: woodSlatTexture(), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    ahsap_tavan: new THREE.MeshStandardMaterial({ map: woodCeilingTexture(), roughness: 0.6, side: THREE.DoubleSide }),
    bakir_cati: new THREE.MeshStandardMaterial({ color: '#b56a3c', roughness: 0.45, metalness: 0.55 }),
    ahsap_zemin: new THREE.MeshPhysicalMaterial({ map: (() => { const t = woodSlatTexture().clone(); t.repeat.set(0.5, 0.5); t.rotation = Math.PI / 2; t.needsUpdate = true; return t })(), roughness: 0.4, clearcoat: 0.3 }),
    ahsap_deck: new THREE.MeshStandardMaterial({ map: (() => { const t = woodSlatTexture().clone(); t.repeat.set(0.35, 0.35); t.needsUpdate = true; return t })(), roughness: 0.8, color: '#c9a888' }),
    krem_tas: new THREE.MeshPhysicalMaterial({ color: '#e9dcc4', roughness: 0.3, clearcoat: 0.4 }),
    ahsap_saksi: new THREE.MeshStandardMaterial({ map: (() => { const t = woodSlatTexture().clone(); t.repeat.set(0.4, 0.4); t.needsUpdate = true; return t })(), roughness: 0.55 }),
    beyaz_tas: new THREE.MeshStandardMaterial({ map: stone, roughness: 0.42, color: '#f3e6d0' }),
    koyu_yildiz: new THREE.MeshStandardMaterial({ map: starWallTexture(), roughness: 0.7 }),
    tablo_mavi: new THREE.MeshStandardMaterial({ map: bluePaintingTexture(), roughness: 0.6 }),
    bronz: new THREE.MeshStandardMaterial({ color: '#6e5338', roughness: 0.38, metalness: 0.85 }),
    koyu_bant: new THREE.MeshStandardMaterial({ color: '#3a2c22', roughness: 0.55 }),
    cam_cephe: new THREE.MeshPhysicalMaterial({
      color: '#bcd3d4', roughness: 0.03, metalness: 0.05, transmission: 0, transparent: true,
      opacity: 0.22, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false,
    }),
    kayit: new THREE.MeshStandardMaterial({ color: '#2f3335', roughness: 0.45, metalness: 0.7 }),
    oniks_isikli: new THREE.MeshStandardMaterial({
      map: onyxTexture(), emissiveMap: onyxTexture(), emissive: '#ffffff', emissiveIntensity: 0.55,
      roughness: 0.35, color: '#f4fbf8',
    }),
    bukle_krem: new THREE.MeshPhysicalMaterial({
      color: '#e7dccb', roughness: 0.92, bumpMap: boucle, bumpScale: 1.6, sheen: 0.6,
      sheenColor: new THREE.Color('#fff6e8'), sheenRoughness: 0.7,
    }),
    koyu_tas: new THREE.MeshPhysicalMaterial({ color: '#2a221d', roughness: 0.28, clearcoat: 0.4 }),
    beyaz_kompozit: new THREE.MeshPhysicalMaterial({ color: '#f4f1ea', roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    sampanya_metal: new THREE.MeshStandardMaterial({ color: '#d8bf98', roughness: 0.3, metalness: 0.85, envMapIntensity: 1.6 }),
    sampanya_ust: new THREE.MeshStandardMaterial({ color: '#e7d6bb', roughness: 0.35, metalness: 0.45 }),
    kadife_yesil: new THREE.MeshPhysicalMaterial({
      color: '#4c5a3c', roughness: 0.8, bumpMap: velvet, bumpScale: 0.6, sheen: 1, sheenColor: new THREE.Color('#9fae7c'), sheenRoughness: 0.45,
    }),
    siyah_metal: new THREE.MeshStandardMaterial({ color: '#1d1c1a', roughness: 0.4, metalness: 0.8 }),
    pirinc: new THREE.MeshStandardMaterial({ color: '#c99d5e', roughness: 0.28, metalness: 1, envMapIntensity: 1.6 }),
    lamba_isik: new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffd89a', emissiveIntensity: 0.6, roughness: 0.6 }),
    altin: new THREE.MeshStandardMaterial({ color: '#e2bb76', roughness: 0.24, metalness: 1, envMapIntensity: 1.8, side: THREE.DoubleSide }),
    led: new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffd79a', emissiveIntensity: 1.2, side: THREE.DoubleSide }),
    tel: new THREE.MeshStandardMaterial({ color: '#8a7a64', roughness: 0.5, metalness: 0.6 }),
    yaprak: new THREE.MeshStandardMaterial({ map: leafTexture('yesil'), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.65 }),
    yaprak_zeytin: new THREE.MeshStandardMaterial({ map: leafTexture('zeytin'), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }),
    cicek_beyaz: new THREE.MeshStandardMaterial({ map: petalTexture('beyaz'), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 }),
    cicek_pembe: new THREE.MeshStandardMaterial({ map: petalTexture('pembe'), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 }),
    govde: new THREE.MeshStandardMaterial({ color: '#6b5843', roughness: 0.9 }),
    toprak: new THREE.MeshStandardMaterial({ color: '#3b2f25', roughness: 1 }),
    hali_desen: new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 0.95 }),
    tablo: new THREE.MeshStandardMaterial({ map: paintingTexture(), roughness: 0.75 }),
    cerceve: new THREE.MeshStandardMaterial({ color: '#c9a76f', roughness: 0.35, metalness: 0.9 }),
    ekran: new THREE.MeshStandardMaterial({ map: screenTexture(), emissiveMap: screenTexture(), emissive: '#ffffff', emissiveIntensity: 0.7, roughness: 0.2 }),
    ekran_cerceve: new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.3, metalness: 0.5 }),
    koyu_cam: new THREE.MeshPhysicalMaterial({
      color: '#1b1e20', roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.62, envMapIntensity: 1.4, side: THREE.DoubleSide,
    }),
    kapi: new THREE.MeshStandardMaterial({ color: '#4a3b30', roughness: 0.5 }),
    kok_ceviz: new THREE.MeshPhysicalMaterial({ map: burlTexture(), roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
    ceviz: new THREE.MeshStandardMaterial({ color: '#4a3020', roughness: 0.45 }),
    cam_yesil_isikli: new THREE.MeshStandardMaterial({
      map: greenGlassTexture(), emissiveMap: greenGlassTexture(), emissive: '#ffffff', emissiveIntensity: 0.6, roughness: 0.2, color: '#e6f4e8',
    }),
    hali_yesil: new THREE.MeshStandardMaterial({ map: greenRugTexture(), roughness: 1 }),
    kumas_koyu: new THREE.MeshPhysicalMaterial({ color: '#2b2a2c', roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color('#6a6870'), sheenRoughness: 0.6 }),
    aluminyum: new THREE.MeshStandardMaterial({ color: '#bfc3c7', roughness: 0.3, metalness: 0.9 }),
    bavul_koyu: new THREE.MeshPhysicalMaterial({ color: '#22252a', roughness: 0.35, clearcoat: 0.6 }),
    deri_taba: new THREE.MeshPhysicalMaterial({ color: '#a86a3a', roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.5 }),
    arac_siyah: new THREE.MeshPhysicalMaterial({ color: '#08090b', roughness: 0.18, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 }),
    krom: new THREE.MeshStandardMaterial({ color: '#e8eaec', roughness: 0.08, metalness: 1, envMapIntensity: 2 }),
    arac_cam: new THREE.MeshPhysicalMaterial({ color: '#0d1114', roughness: 0.05, metalness: 0.3, clearcoat: 1, envMapIntensity: 1.6 }),
    lastik: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.9 }),
    jant: new THREE.MeshStandardMaterial({ color: '#9aa0a6', roughness: 0.25, metalness: 0.95 }),
    stop: new THREE.MeshStandardMaterial({ color: '#5a0a0a', emissive: '#7a0b0b', emissiveIntensity: 0.4, roughness: 0.3 }),
    far: new THREE.MeshStandardMaterial({ color: '#dfe8ef', emissive: '#cfe0ff', emissiveIntensity: 0.3, roughness: 0.1, metalness: 0.4 }),
    beyaz_kumas: new THREE.MeshPhysicalMaterial({ color: '#f6f3ec', roughness: 0.85, sheen: 0.4, sheenColor: new THREE.Color('#ffffff') }),
    kadife_bordo: new THREE.MeshPhysicalMaterial({ color: '#5e1a22', roughness: 0.8, bumpMap: velvet, bumpScale: 0.6, sheen: 1, sheenColor: new THREE.Color('#b0505a'), sheenRoughness: 0.45 }),
    mermer_beyaz: new THREE.MeshPhysicalMaterial({ map: marble, color: '#ffffff', roughness: 0.15, clearcoat: 0.7, clearcoatRoughness: 0.08 }),
    cam_ic: new THREE.MeshPhysicalMaterial({ color: '#e8f0ee', roughness: 0.03, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4 }),
    cicek_sari: new THREE.MeshStandardMaterial({ map: petalTexture('sari'), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 }),
    mermer_yesil: new THREE.MeshPhysicalMaterial({ map: marble, color: '#4f7a62', roughness: 0.14, clearcoat: 0.8, clearcoatRoughness: 0.06 }),
    ayna: new THREE.MeshStandardMaterial({ color: '#d6dde0', roughness: 0.04, metalness: 1, envMapIntensity: 1.6 }),
    koyu_seramik: new THREE.MeshPhysicalMaterial({ color: '#3b3530', roughness: 0.55, clearcoat: 0.3 }),
    mermer_sade: (() => { const t = marblePlainTexture(); t.repeat.set(0.25, 0.25); return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.12, clearcoat: 0.7, clearcoatRoughness: 0.06, color: '#f4ece0' }) })(),
    hali_suit: new THREE.MeshStandardMaterial({ map: suiteRugTexture(), roughness: 1 }),
    hali_mescit: new THREE.MeshStandardMaterial({ map: prayerRugTexture(), roughness: 1 }),
    mozaik_mavi: new THREE.MeshPhysicalMaterial({ map: mosaicTexture(), roughness: 0.15, clearcoat: 0.8, emissiveMap: mosaicTexture(), emissive: '#ffffff', emissiveIntensity: 0.08 }),
    duvar_kagidi: new THREE.MeshStandardMaterial({ map: (() => { const t = wallpaperTexture(); t.repeat.set(1 / 1.5, 1 / 1.5); return t })(), roughness: 0.75 }),
    perde_gri: new THREE.MeshPhysicalMaterial({ color: '#9a9690', roughness: 0.9, sheen: 0.5, sheenColor: new THREE.Color('#d8d4cc'), side: THREE.DoubleSide }),
    kadife_adacayi: new THREE.MeshPhysicalMaterial({ color: '#8fa38a', roughness: 0.8, bumpMap: velvet, bumpScale: 0.5, sheen: 1, sheenColor: new THREE.Color('#c9d8c0'), sheenRoughness: 0.5 }),
    hali_restoran: new THREE.MeshStandardMaterial({ map: (() => { const t = restaurantCarpetTexture(); t.repeat.set(1 / 3, 1 / 3); return t })(), roughness: 1 }),
    ekran_sanat: new THREE.MeshStandardMaterial({ map: artScreenTexture(), emissiveMap: artScreenTexture(), emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.25 }),
    piyano_beyaz: new THREE.MeshPhysicalMaterial({ color: '#f7f6f2', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }),
    zemin_yesil: new THREE.MeshStandardMaterial({ color: '#1d3a2b', roughness: 0.95 }),
  }
  return m
}

export function mats() {
  if (!built) built = build()
  return built
}

export type MatName = keyof ReturnType<typeof build>

/** Işık senaryosuna göre kendinden ışıklı yüzeylerin şiddeti. */
export function applyEmissive(preset: 'gunduz' | 'gunbatimi' | 'gece') {
  const m = mats()
  const k = preset === 'gece' ? 1 : preset === 'gunbatimi' ? 0.55 : 0.25
  m.oniks_isikli.emissiveIntensity = 0.35 + k * 1.1
  m.cam_yesil_isikli.emissiveIntensity = 0.4 + k * 1.2
  m.led.emissiveIntensity = 0.6 + k * 3.2
  m.lamba_isik.emissiveIntensity = 0.3 + k * 2.4
  m.ekran.emissiveIntensity = 0.5 + k * 0.8
}
