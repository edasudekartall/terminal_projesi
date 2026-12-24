import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { gorunen } from './kisi/hareket'
import { live, useSim } from './simStore'
import { useApp } from '../store'
import { insideBuilding } from '../shell/roof'

const tmpT = new THREE.Vector3(), tmpP = new THREE.Vector3()

/** Seçilen kişiyi arkadan ve hafif yukarıdan takip eden kamera. */
export function FollowCam() {
  const { camera, controls } = useThree()
  useFrame((_, dt) => {
    const id = useSim.getState().follow
    if (id === null) return
    let a = live.byId.get(id)
    if (!a) return
    if (a.inCar && a.party !== a.id) a = live.byId.get(a.party) ?? a
    const c = controls as unknown as { target: THREE.Vector3; update: () => void; minDistance: number; maxPolarAngle: number } | null
    if (!c) return
    c.minDistance = 0.3; c.maxPolarAngle = 2.6
    const car = a.inCar || a.kind === 3
    const back = car ? 10 : 5.2, up = car ? 5.5 : 4.3
    const g = (!car && gorunen.get(a.id)) || a // koltuğa oturan kişi simülasyon noktasının biraz yanındadır
    tmpT.set(g.x, car ? 1.0 : 1.25, g.z)
    tmpP.set(g.x - Math.sin(a.heading) * back + Math.cos(a.heading) * 1.2, up, g.z - Math.cos(a.heading) * back - Math.sin(a.heading) * 1.2)
    const k = 1 - Math.exp(-dt * 2.5)
    c.target.lerp(tmpT, k)
    camera.position.lerp(tmpP, k * 0.8)
    c.update()
    const ins = !car && insideBuilding(a.x, a.z)
    if (useApp.getState().mode === 'dis' && useApp.getState().inside !== ins) useApp.setState({ inside: ins })
  })
  return null
}
