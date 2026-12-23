import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { live, useSim } from './simStore'

/** Yoğunluk haritası: son dakikalarda insanların en çok bulunduğu yerler (sıcak renk = yoğun). */
export function Density() {
  const on = useSim((s) => s.density)
  const [x0, z0, W, H] = live.grid
  const tex = useMemo(() => {
    const t = new THREE.DataTexture(new Uint8Array(W * H * 4), W, H, THREE.RGBAFormat)
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true
    return t
  }, [W, H])
  const last = useRef(0)
  useFrame(({ clock }) => {
    if (!on || !live.density || clock.elapsedTime - last.current < 0.5) return
    last.current = clock.elapsedTime
    const d = live.density, px = tex.image.data as Uint8Array
    let max = 0.5
    for (let i = 0; i < d.length; i++) max = Math.max(max, d[i])
    for (let i = 0; i < d.length; i++) {
      const v = Math.min(1, d[i] / max)
      const k = i * 4
      // şeffaf → amber → kırmızı
      px[k] = 255; px[k + 1] = Math.round(220 - 170 * v); px[k + 2] = Math.round(80 - 60 * v); px[k + 3] = v < 0.02 ? 0 : Math.round(60 + 170 * Math.sqrt(v))
    }
    tex.needsUpdate = true
  })
  if (!on) return null
  return (
    <mesh position={[x0 + W / 2, 0.09, z0 + H / 2]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
      <planeGeometry args={[W, H]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  )
}
