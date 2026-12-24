import { useFrame, useLoader } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GlbYukleyici } from '../yukle'
import { isikBagla } from '../scene/bina'
import { aracMalzemeleri, bellCart, sedan, type Part } from './araclar'
import { live, useSim, type AgentView } from './simStore'
import { aracGrubu, aracMi, aracSur, ustUste } from './araclar'

// Simülasyondaki insanlar ve araçlar. İnsanlar karakter dosyalarından (MakeHuman, CC0) gelir.

const BASE = import.meta.env.BASE_URL + 'karakter/chars/'
const GUEST = ['g-1', 'g-2', 'g-3', 'g-4', 'g-5']
const GE = ['ge-1', 'ge-2', 'ge-3']
const BELL = ['ba-1', 'ba-2']
const ALL = [...GUEST, ...GE, ...BELL]

function partsGroup(parts: Part[]) {
  if (aracMi(parts)) return aracGrubu() // tekerlekleri ayrı dönen araç
  const g = new THREE.Group()
  const m = aracMalzemeleri()
  for (const p of parts) { const mesh = new THREE.Mesh(p.geo, m[p.mat]); mesh.castShadow = !!p.shadow; mesh.receiveShadow = true; g.add(mesh) }
  return g
}

export function People() {
  const gltfs = useLoader(GlbYukleyici, ALL.map((n) => BASE + n + '.json'))
  const templates = useMemo(() => {
    const map = new Map<string, THREE.Object3D>()
    gltfs.forEach((g, i) => {
      g.scene.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (mesh.isMesh) {
          mesh.castShadow = true
          const mat = mesh.material as THREE.MeshStandardMaterial
          if (mat && mat.map) mat.map.colorSpace = THREE.SRGBColorSpace
          if (mat && !mat.userData.isik) { mat.userData.isik = true; mat.envMapIntensity = 0.7; isikBagla(mat, false); if (mat.transparent) { mat.alphaTest = 0.4; mat.transparent = false } }
        }
      })
      map.set(ALL[i], g.scene)
    })
    return map
  }, [gltfs])
  const sedanParts = useMemo(() => sedan(), [])
  const cartParts = useMemo(() => bellCart(), [])
  const root = useRef<THREE.Group>(null)
  const pool = useRef(new Map<number, { obj: THREE.Object3D; car: THREE.Group | null; cart: THREE.Group | null; phase: number }>())
  const setFollow = useSim((s) => s.setFollow)

  const make = (a: AgentView) => {
    const name = a.kind === 0 ? GUEST[a.template] : a.kind === 1 ? GE[a.template % 3] : a.kind === 2 ? BELL[a.template % 2] : null
    const obj = name ? templates.get(name)!.clone(true) : new THREE.Group()
    obj.traverse((o) => { o.userData.agentId = a.id })
    const car = a.kind === 0 || a.kind === 3 ? partsGroup(sedanParts) : null
    if (car) car.traverse((o) => { o.userData.agentId = a.id })
    const cart = a.kind === 2 ? partsGroup(cartParts) : null
    root.current!.add(obj)
    if (car) root.current!.add(car)
    if (cart) root.current!.add(cart)
    return { obj, car, cart, phase: Math.random() * 10 }
  }

  useFrame(({ clock }) => {
    if (!root.current) return
    const seen = new Set<number>()
    const t = clock.elapsedTime
    for (const a of live.agents) {
      seen.add(a.id)
      let e = pool.current.get(a.id)
      if (!e) { e = make(a); pool.current.set(a.id, e) }
      const follower = a.inCar && (a.kind !== 0 || a.party !== a.id)
      const showCar = a.kind === 3 || (a.kind === 0 && a.inCar && a.party === a.id)
      const showPerson = a.kind !== 3 && !a.inCar
      e.obj.visible = showPerson
      if (showPerson) {
        const bob = a.moving ? Math.abs(Math.sin((t + e.phase) * 7.2)) * 0.028 : 0
        e.obj.position.set(a.x, bob, a.z)
        const target = a.heading
        const cur = e.obj.rotation.y
        let d = target - cur
        while (d > Math.PI) d -= Math.PI * 2
        while (d < -Math.PI) d += Math.PI * 2
        e.obj.rotation.y = cur + d * 0.18
        e.obj.rotation.z = a.moving ? Math.sin((t + e.phase) * 3.6) * 0.025 : 0
      }
      if (e.car) {
        e.car.visible = showCar && !follower && !ustUste(a, live.agents)
        if (e.car.visible) aracSur(e.car, a)
      }
      if (e.cart) {
        e.cart.visible = showPerson && a.carrying
        if (e.cart.visible) {
          const h = e.obj.rotation.y
          e.cart.position.set(a.x + Math.sin(h) * 0.95, 0, a.z + Math.cos(h) * 0.95)
          e.cart.rotation.y = h + Math.PI / 2
        }
      }
    }
    for (const [id, e] of pool.current) {
      if (!seen.has(id)) {
        root.current.remove(e.obj); if (e.car) root.current.remove(e.car); if (e.cart) root.current.remove(e.cart)
        pool.current.delete(id)
      }
    }
  })

  return (
    <group ref={root} onClick={(ev) => {
      const id = ev.object.userData.agentId
      if (typeof id === 'number') { ev.stopPropagation(); const a = live.byId.get(id); setFollow(a && a.kind === 3 ? a.party : id) }
    }} />
  )
}
