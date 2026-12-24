// Bina: Blender'dan gelen mimari (çatı, huniler, duvarlar, döşemeler, cephe, giriş) ve pişmiş ışık takımı.
import { useFrame, useLoader, useThree, type ThreeEvent } from '@react-three/fiber'
import { useDeferredValue, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { terminal } from '../data/terminal'
import { asmaKotu } from '../shell/building'
import { useApp } from '../store'
import { GlbYukleyici } from '../yukle'
import { dokuYukleyici, GRUPLAR, isikTak, katalogKur, malzeme, mimariKur, yananAyarla, yukleyiciAyarla, ZeminYansima, type Grup, type Mimari, type Parca } from './bina'

export const BINA = import.meta.env.BASE_URL + 'bina/'
yukleyiciAyarla(dokuYukleyici(BINA))

const DOSYA = [BINA + 'mimari.json', BINA + 'katalog.json']
useLoader.preload(GlbYukleyici, DOSYA)
let bina: { mimari: Mimari; katalog: Map<string, Parca[]> } | null = null
export function useBina() {
  const [a, k] = useLoader(GlbYukleyici, DOSYA)
  return (bina ??= { mimari: mimariKur(a.scene), katalog: katalogKur(k.scene) })
}

export const cutPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1000)

/** Kesit: çatının kameraya yakın yarısını gizler, uzak yarı arka plan olarak kalır. */
function CutUpdater() {
  const { gl, controls } = useThree()
  useEffect(() => { gl.localClippingEnabled = true }, [gl])
  useFrame(({ camera }) => {
    if (useApp.getState().roof !== 'kesit') { cutPlane.normal.set(0, 1, 0); cutPlane.constant = 1000; return }
    const t = (controls as unknown as { target?: THREE.Vector3 } | null)?.target
    const cx = t ? t.x : 0, cz = t ? t.z : 0, dx = cx - camera.position.x, dz = cz - camera.position.z, l = Math.hypot(dx, dz) || 1
    cutPlane.normal.set(dx / l, 0, dz / l); cutPlane.constant = -((dx / l) * cx + (dz / l) * cz) - 2
  })
  return null
}

/** Seçilen ışığa ait haritaları yükler ve takar. */
function Isik() {
  const light = useDeferredValue(useApp((s) => s.light)) // yeni ışık haritaları inene kadar bina eski ışıkla görünür
  const gl = useThree((s) => s.gl)
  const gruplar = Object.keys(GRUPLAR) as Grup[]
  const t = useLoader(THREE.TextureLoader, [...gruplar.map((g) => `${BINA}isik/${light}_${g}.jpg`), `${BINA}isik/${light}_kat0.png`, `${BINA}isik/${light}_kat1.png`])
  useMemo(() => {
    isikTak({ lm: Object.fromEntries(gruplar.map((g, i) => [g, t[i]])) as Record<Grup, THREE.Texture>, kat0: t[4], kat1: t[5] })
    yananAyarla(light)
    const gece = light === 'gece' ? 1 : light === 'gunbatimi' ? 0.45 : 0
    for (const [ad, k] of [['bakir_cati', 0.05], ['bakir', 0.35]] as const) { const m = malzeme(ad); m.emissive.set('#ff8a34'); m.emissiveIntensity = k * gece }
    gl.shadowMap.needsUpdate = true
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, light])
  return null
}

/** Mermer zemindeki ayna yansıması (orta ve yüksek kalitede, kamera içerideyken). */
function Yansima() {
  const quality = useApp((s) => s.quality)
  const { mimari } = useBina()
  const y = useMemo(() => (quality === 'dusuk' ? null : new ZeminYansima(quality === 'yuksek' ? 1024 : 512)), [quality])
  useEffect(() => () => y?.dispose(), [y])
  useFrame(({ gl, scene, camera }) => {
    if (!y) return
    const p = camera.position, icerde = p.y < 12 && Math.abs(p.x) < 60 && Math.abs(p.z) < 34
    y.uygula(icerde)
    if (icerde) y.ciz(gl, scene, camera as THREE.PerspectiveCamera, mimari.bolum.zemin)
  })
  return null
}

const icinde = (poly: [number, number][], x: number, z: number) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j]
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c
  }
  return c
}

export function Architecture() {
  const { mimari } = useBina()
  const roof = useApp((s) => s.roof)
  const selectSpace = useApp((s) => s.selectSpace)
  useEffect(() => {
    for (const ad of ['bakir_cati', 'bakir', 'spot', 'spot_isik']) malzeme(ad).clippingPlanes = [cutPlane]
    malzeme('mese_tavan', 'tavan').clippingPlanes = [cutPlane]
  }, [])
  useEffect(() => { for (const b of ['cati', 'tavan'] as const) mimari.bolum[b].forEach((o) => { o.visible = roof !== 'gizli' }) }, [roof, mimari])
  const tikla = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4 || !['zemin_y', 'asma_y'].includes(e.object.userData.ad)) return
    const { x, y, z } = e.point, kat = y > asmaKotu(x) - 0.5 ? 'asma' : 'giris'
    const s = terminal.spaces.find((q) => q.floorId === kat && icinde(q.polygon, x, z))
    if (s) { e.stopPropagation(); selectSpace(s.id) }
  }
  return (
    <>
      <CutUpdater />
      <Isik />
      <Yansima />
      <primitive object={mimari.grup} onClick={tikla} />
    </>
  )
}
