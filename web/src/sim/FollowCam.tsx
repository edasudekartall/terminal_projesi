import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { gorunen } from './kisi/hareket'
import { live, useSim } from './simStore'
import { useApp } from '../store'
import { insideBuilding } from '../shell/roof'

/** Batı lobundaki dairesel merdivenin ortası. */
const MERDIVEN = [-33.8, -2]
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
    const ust = a.y > 0.3, back = car ? 10 : ust ? 2.7 : 5.2 // üst katta tavan alçak, odalar küçük
    const g = (!car && gorunen.get(a.id)) || a, up = car ? 5.5 : ust ? g.y + 2.3 : 4.3 // koltuğa oturan kişi simülasyon noktasının biraz yanındadır
    tmpT.set(g.x, car ? 1.0 : g.y + (ust ? 1.0 : 1.25), g.z)
    tmpP.set(g.x - Math.sin(a.heading) * back + Math.cos(a.heading) * 1.2, up, g.z - Math.cos(a.heading) * back - Math.sin(a.heading) * 1.2)
    if (!car && g.y > 0.15 && g.y < 5.35) {
      // dairesel merdiven: kamera basamakların üstünde, kişinin arkasındaki yayda kalır; döşemeye girmez
      const aci = Math.atan2(g.x - MERDIVEN[0], g.z - MERDIVEN[1]), arka = aci - Math.sign(Math.sin(a.heading - aci) || 1) * 0.85
      tmpP.set(MERDIVEN[0] + Math.sin(arka) * 3, g.y + 1.95, MERDIVEN[1] + Math.cos(arka) * 3)
    }
    const k = 1 - Math.exp(-dt * 2.5)
    c.target.lerp(tmpT, k)
    camera.position.lerp(tmpP, k * 0.8)
    c.update()
    const ins = !car && insideBuilding(a.x, a.z)
    if (useApp.getState().mode === 'dis' && useApp.getState().inside !== ins) useApp.setState({ inside: ins })
  })
  return null
}
