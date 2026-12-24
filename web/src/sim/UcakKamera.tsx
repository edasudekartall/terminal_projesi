import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { useSim } from './simStore'
import { canliUcak, useUcak } from './ucakStore'

const hedef = new THREE.Vector3(), yer = new THREE.Vector3()

/** Seçilen uçağı arkadan ve yandan izler; uçakla birlikte kayar, yalnız bakış yönü yumuşatılır. */
export function UcakKamera() {
  const { camera, controls } = useThree()
  const d = useRef({ id: -1, yon: 0, k: 0 })
  useFrame((_, dt) => {
    const { takip, setTakip } = useUcak.getState()
    if (takip === null) { d.current.id = -1; return }
    const u = canliUcak.hepsi.find((q) => q.id === takip)
    if (!u || useSim.getState().follow !== null) { setTakip(null); return }
    const c = controls as unknown as { target: THREE.Vector3; update: () => void } | null
    if (!c) return
    const s = d.current
    if (s.id !== u.id) { s.id = u.id; s.yon = u.yon; s.k = 0 }
    let f = u.yon - s.yon
    while (f > Math.PI) f -= 2 * Math.PI
    while (f < -Math.PI) f += 2 * Math.PI
    s.yon += f * (1 - Math.exp(-dt * 2.2)); s.k = Math.min(1, s.k + dt / 1.2)
    const a = s.yon + 0.55 // sol arka çapraz: kapı tarafı görünür
    hedef.set(u.x, u.y + 2.2, u.z)
    yer.set(u.x - Math.sin(a) * 30, u.y + 9, u.z - Math.cos(a) * 30)
    const k = s.k >= 1 ? 1 : 1 - Math.pow(1 - s.k, 0.35)
    c.target.lerp(hedef, k); camera.position.lerp(yer, k)
    c.update()
  })
  return null
}
