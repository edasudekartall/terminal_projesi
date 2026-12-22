// Gün batımı ve gece: binanın ışıklı hali (gerçek gece fotoğrafları referans).
// Çatı altı sıcak amber aydınlatma, içeriden parlayan cam cephe, ışıklı giriş saçağı.
import { useMemo } from 'react'
import * as THREE from 'three'
import { LOBES } from '../shell/building'
import { glassRadius, insideBuilding, rimRadius, shellHeight } from '../shell/roof'
import type { LightPreset } from '../store'

interface Up { p: [number, number, number]; t: [number, number, number] }

function uplights(): Up[] {
  const out: Up[] = []
  for (const l of LOBES) {
    const n = 10
    for (let k = 0; k < n; k++) {
      const th = (k / n) * Math.PI * 2 + 0.2
      const gr = glassRadius(l, th) + 0.9
      const x = l.x + Math.cos(th) * gr, z = l.z + Math.sin(th) * gr
      if (insideBuilding(x, z)) continue
      const rr = rimRadius(l, th) * 0.93
      const tx = l.x + Math.cos(th) * rr, tz = l.z + Math.sin(th) * rr
      out.push({ p: [x, 0.4, z], t: [tx, shellHeight(tx, tz) - 0.6, tz] })
    }
  }
  return out
}

function Spot({ u, intensity, color }: { u: Up; intensity: number; color: string }) {
  const target = useMemo(() => { const o = new THREE.Object3D(); o.position.set(...u.t); return o }, [u])
  return (
    <>
      <primitive object={target} />
      <spotLight position={u.p} target={target} intensity={intensity} color={color} angle={0.62} penumbra={0.85} distance={34} decay={1.6} />
    </>
  )
}

/** İçeriden yanan genel ışık: her lobda birkaç sıcak nokta ışık (gölgesiz). */
function InteriorGlow({ k }: { k: number }) {
  const pts = useMemo(() => {
    const out: [number, number, number][] = []
    for (const l of LOBES) {
      out.push([l.x, 6.5, l.z])
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.6; out.push([l.x + Math.cos(a) * l.r * 0.55, 3.6, l.z + Math.sin(a) * l.r * 0.55]) }
    }
    return out
  }, [])
  return <>{pts.map((p, i) => <pointLight key={i} position={p} color="#ffc283" intensity={60 * k} distance={22} decay={1.7} />)}</>
}

export function NightLights({ preset }: { preset: LightPreset }) {
  const ups = useMemo(uplights, [])
  if (preset === 'gunduz') return null
  const night = preset === 'gece'
  const k = night ? 1 : 0.45
  return (
    <group>
      {ups.map((u, i) => <Spot key={i} u={u} intensity={(night ? 900 : 380)} color="#ff9440" />)}
      <InteriorGlow k={k} />
      {/* giriş saçağı */}
      <pointLight position={[0, 4.6, 25]} color="#ffb060" intensity={night ? 140 : 60} distance={14} decay={1.6} />
      <pointLight position={[0, 1.2, 27.5]} color="#ffb060" intensity={night ? 60 : 25} distance={10} decay={1.6} />
    </group>
  )
}
