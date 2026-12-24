// Elde taşınan küçük eşyalar: telefon, tablet, kol çantası.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { isikBagla } from '../../scene/bina'

const mat = (p: THREE.MeshStandardMaterialParameters) => { const m = new THREE.MeshStandardMaterial({ envMapIntensity: 0.7, ...p }); isikBagla(m, false); return m }
const bir = <T>(f: () => T) => { let v: T | undefined; return () => (v ??= f()) }
const govde = bir(() => mat({ color: '#16181b', roughness: 0.35 })), ekran = bir(() => mat({ color: '#0c0f13', roughness: 0.2, emissive: '#9ec6ff', emissiveIntensity: 0.35 }))
const deri = new Map<string, THREE.Material>()

function levha(tur: string, w: number, h: number, egim: number) {
  const g = new THREE.Group(), k = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.009, 2, 0.004), govde()), e = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, h * 0.92), ekran())
  e.position.z = -0.0052; e.rotation.y = Math.PI; g.add(k, e); g.rotation.x = egim; g.userData.tur = tur
  return g
}
function canta(renk: string) {
  if (!deri.has(renk)) deri.set(renk, mat({ color: renk, roughness: 0.55 }))
  const m = deri.get(renk)!, g = new THREE.Group(), k = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.21, 0.28, 3, 0.03), m), s = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.007, 8, 22, Math.PI).rotateY(Math.PI / 2), m)
  k.position.y = -0.19; s.position.y = -0.09; k.castShadow = true; g.add(k, s); g.userData.tur = 'canta'
  return g
}
export type Esya = 'telefon' | 'tablet' | 'canta'
export function esyaYap(tur: Esya, renk = '#5b3a28') {
  const g = tur === 'telefon' ? levha(tur, 0.072, 0.15, 0.75) : tur === 'tablet' ? levha(tur, 0.19, 0.26, 0.95) : canta(renk)
  g.traverse((o) => { o.raycast = () => {} })
  return g
}
