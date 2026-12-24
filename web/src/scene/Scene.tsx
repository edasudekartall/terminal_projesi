import { Environment, Grid, Lightformer, OrbitControls, Sky } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { terminal } from '../data/terminal'
import { useApp } from '../store'
import type { LightPreset } from '../store'
import { Architecture } from './Architecture'
import { Furniture } from './Furniture'
import { ShellRoof } from './ShellRoof'
import { Site } from '../exterior/Site'
import { setSiteNight } from '../exterior/materials'
import { applyEmissive, mats } from './materials'
import { NightLights } from './NightLights'
import { setRoofGlow } from './ShellRoof'
import { SimRunner } from '../sim/SimRunner'
import { People } from '../sim/People'
import { Density } from '../sim/Density'
import { FollowCam } from '../sim/FollowCam'
import { EditDrag } from '../edit/EditDrag'


const PRESETS: Record<LightPreset, {
  sun: [number, number, number]; sunColor: string; sunI: number; hemiSky: string; hemiGround: string; hemiI: number
  env: number; bg: string; fog: string; ambientLights: boolean
}> = {
  gunduz: { sun: [-26, 46, 30], sunColor: '#ffe6c4', sunI: 2.2, hemiSky: '#f1e2c8', hemiGround: '#4a3a2a', hemiI: 0.4, env: 0.6, bg: '#18271f', fog: '#18271f', ambientLights: false },
  gunbatimi: { sun: [-52, 13, 16], sunColor: '#ffad6b', sunI: 2.0, hemiSky: '#f0c3a0', hemiGround: '#2e2a26', hemiI: 0.25, env: 0.35, bg: '#1f211b', fog: '#1f211b', ambientLights: true },
  gece: { sun: [30, 40, -30], sunColor: '#8ea6d8', sunI: 0.18, hemiSky: '#20314d', hemiGround: '#0b0f0c', hemiI: 0.12, env: 0.16, bg: '#0b120e', fog: '#0b120e', ambientLights: true },
}

const SHADOW_SIZE = { dusuk: 1024, orta: 2048, yuksek: 4096 } as const

function SceneBackground() {
  const light = useApp((s) => s.light)
  const mode = useApp((s) => s.mode)
  const inside = useApp((s) => s.inside)
  const { scene, camera } = useThree()
  useEffect(() => {
    const p = PRESETS[light]
    const e = EXT[light]
    skyColors.current = e.sky
    scene.background = new THREE.Color(mode === 'dis' ? e.sky[2] : p.bg)
    scene.fog = mode === 'dis' ? new THREE.Fog(e.fog, light === 'gece' ? 200 : 320, 1300) : new THREE.Fog(p.fog, 140, 420)
    setRoofGlow(mode === 'dis' ? e.glow : 0)
    setSiteNight(light === 'gece' ? 1 : light === 'gunbatimi' ? 0.25 : 0)
    applyEmissive(light)
    const g = mats().cam_cephe
    g.emissive.set('#000000'); g.emissiveIntensity = 0
    if (mode === 'dis' && inside) { g.color.set('#a9c2c4'); g.opacity = light === 'gece' ? 0.4 : 0.18; g.envMapIntensity = 1.2 }
    else if (mode === 'dis') {
      g.color.set(e.glow > 0 ? '#2a2016' : '#22383b'); g.opacity = 0.82; g.envMapIntensity = e.glow > 0 ? 0.6 : 1.8
      g.emissive.set('#ffae5a'); g.emissiveIntensity = 0.3 * e.glow
    }
    else { g.color.set('#bcd3d4'); g.opacity = 0.22; g.envMapIntensity = 1.6 }
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = mode === 'dis' ? (inside ? 50 : 38) : 28; cam.updateProjectionMatrix()
  }, [light, scene, mode, camera, inside])
  return null
}

const SUN: [number, number, number] = [130, 120, 95]

const EXT: Record<LightPreset, {
  sun: [number, number, number]; sunColor: string; sunI: number; hemi: [string, string, number]
  sky: [string, string, string]; fog: string; env: number; glow: number
}> = {
  gunduz: { sun: SUN, sunColor: '#fff4e4', sunI: 3.0, hemi: ['#dbe9f7', '#7d7a62', 0.6], sky: ['#2f78c8', '#6aa6dc', '#cfe2ef'], fog: '#bcd3e6', env: 1, glow: 0 },
  gunbatimi: { sun: [-170, 22, 40], sunColor: '#ff9d55', sunI: 2.4, hemi: ['#e9b08a', '#3d3028', 0.42], sky: ['#2b3f74', '#b8706a', '#ffb878'], fog: '#d89a78', env: 0.55, glow: 0.45 },
  gece: { sun: [90, 140, -80], sunColor: '#9fb4e0', sunI: 0.35, hemi: ['#2a3a5c', '#1a140e', 0.32], sky: ['#060a18', '#142040', '#3a3a52'], fog: '#141a2c', env: 0.22, glow: 1 },
}
export const skyColors = { current: EXT.gunduz.sky }

function ExteriorLights() {
  const quality = useApp((s) => s.quality)
  const light = useApp((s) => s.light)
  const e = EXT[light]
  const size = SHADOW_SIZE[quality]
  const night = light === 'gece'
  return (
    <>
      <hemisphereLight args={e.hemi} />
      <directionalLight key={size + light} position={e.sun} intensity={e.sunI} color={e.sunColor} castShadow={!night} shadow-mapSize={[size, size]}
        shadow-camera-left={-110} shadow-camera-right={110} shadow-camera-top={110} shadow-camera-bottom={-80}
        shadow-camera-far={600} shadow-bias={-0.0003} shadow-normalBias={0.04} />
      <Environment resolution={256} background={false} frames={1} key={light} environmentIntensity={e.env}>
        {night ? <color attach="background" args={['#0b1222']} /> : <Sky distance={4500} sunPosition={e.sun} turbidity={light === 'gunbatimi' ? 6 : 1.6} rayleigh={light === 'gunbatimi' ? 3 : 2.2} mieCoefficient={light === 'gunbatimi' ? 0.01 : 0.002} />}
        <Lightformer form="rect" intensity={night ? 0.15 : 1.2} position={[0, -6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[400, 400, 1]} color="#8a9a6a" />
        <Lightformer form="rect" intensity={night ? 0.6 : 2.0} position={[0, 40, 120]} scale={[200, 40, 1]} color={night ? '#ffb064' : '#fff6ea'} />
      </Environment>
      <NightLights preset={light} />
    </>
  )
}

function Lights() {
  const mode = useApp((s) => s.mode)
  const inside = useApp((s) => s.inside)
  if (mode === 'dis' && !inside) return <ExteriorLights />
  return <InteriorLights />
}

function InteriorLights() {
  const light = useApp((s) => s.light)
  const quality = useApp((s) => s.quality)
  const p = PRESETS[light]
  const sunTarget = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0, 0, 0); return o }, [])
  const chandeliers = terminal.items.filter((i) => i.catalogId === 'dalga-avize')
  const seating = terminal.items.filter((i) => i.catalogId === 'orta-sehpa' || i.catalogId === 'trompet-masa')
  const size = SHADOW_SIZE[quality]
  return (
    <>
      <primitive object={sunTarget} />
      <directionalLight
        key={size}
        position={[p.sun[0] * 1.6, p.sun[1] * 1.6, p.sun[2] * 1.6]} target={sunTarget}
        color={p.sunColor} intensity={p.sunI} castShadow
        shadow-mapSize={[size, size]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-70} shadow-camera-right={70} shadow-camera-top={40} shadow-camera-bottom={-40}
        shadow-camera-near={1} shadow-camera-far={300} shadow-radius={4}
      />
      <hemisphereLight args={[p.hemiSky, p.hemiGround, p.hemiI]} />
      {p.ambientLights && chandeliers.map((c) => (
        <pointLight key={c.id} position={[c.position[0], c.position[1] - 0.6, c.position[2]]} color="#ffcf8f"
          intensity={light === 'gece' ? 38 : 14} distance={16} decay={2} />
      ))}
      {light === 'gece' && seating.map((s) => (
        <pointLight key={s.id} position={[s.position[0], 3.6, s.position[2]]} color="#ffd9a6" intensity={9} distance={7} decay={2} />
      ))}
    </>
  )
}

function Env() {
  const mode = useApp((s) => s.mode)
  const inside = useApp((s) => s.inside)
  if (mode === 'dis' && !inside) return null
  return <InteriorEnv />
}

function InteriorEnv() {
  const light = useApp((s) => s.light)
  const p = PRESETS[light]
  const warm = light === 'gunbatimi'
  return (
    <Environment resolution={256} environmentIntensity={p.env} frames={1} key={light}>
      <color attach="background" args={[light === 'gece' ? '#0a0f16' : warm ? '#6a4a36' : '#c9b498']} />
      <Lightformer form="rect" intensity={warm ? 1.2 : 1.6} color={warm ? '#ffb57a' : '#ffffff'} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[30, 30, 1]} />
      <Lightformer form="rect" intensity={1.4} color={warm ? '#ff9a5c' : '#fbe9d0'} position={[-18, 4, 0]} rotation-y={Math.PI / 2} scale={[30, 6, 1]} />
      <Lightformer form="rect" intensity={1.0} color={'#f3e6d4'} position={[18, 4, 0]} rotation-y={-Math.PI / 2} scale={[30, 6, 1]} />
      <Lightformer form="ring" intensity={2} color={'#ffe2b8'} position={[0, 6, 14]} scale={6} />
    </Environment>
  )
}

function SkyDome() {
  const light = useApp((s) => s.light)
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#2f78c8') }, mid: { value: new THREE.Color('#6aa6dc') }, hor: { value: new THREE.Color('#cfe2ef') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y,0.0,1.0); vec3 c = mix(hor, mid, smoothstep(0.0,0.12,h)); c = mix(c, top, smoothstep(0.12,0.6,h)); gl_FragColor = vec4(c,1.0); }',
  }), [])
  useEffect(() => { const c = EXT[light].sky; mat.uniforms.top.value.set(c[0]); mat.uniforms.mid.value.set(c[1]); mat.uniforms.hor.value.set(c[2]) }, [light, mat])
  return <mesh material={mat} renderOrder={-1}><sphereGeometry args={[1400, 32, 16]} /></mesh>
}

function Ground() {
  const m = mats()
  const mode = useApp((s) => s.mode)
  if (mode === 'dis') return (<><SkyDome /><Site /></>)
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.36, 0]} material={m.zemin_yesil} receiveShadow>
        <planeGeometry args={[900, 900]} />
      </mesh>
      <Grid position={[0, -0.35, 0]} args={[400, 400]} cellSize={1} sectionSize={5}
        cellColor="#3f6b52" sectionColor="#6a9a7d" cellThickness={0.6} sectionThickness={1.1}
        fadeDistance={260} fadeStrength={1.4} infiniteGrid={false} followCamera={false} />
    </group>
  )
}

/** Test ve ekran görüntüsü için kamera köprüsü. */
const CTRL_TARGET = new THREE.Vector3(0, 7.5, 16)

function CameraBridge() {
  const { camera, controls } = useThree()
  const goal = useApp((s) => s.camGoal)
  useEffect(() => {
    if (!goal) return
    camera.position.set(...goal.p)
    const c = controls as unknown as { target: THREE.Vector3; update: () => void; minDistance: number; maxPolarAngle: number } | null
    if (c) {
      const inside = useApp.getState().inside
      c.minDistance = inside ? 0.3 : 8; c.maxPolarAngle = inside ? 2.6 : 1.38
      c.target.set(...goal.t); c.update()
    }
  }, [goal, camera, controls])
  useEffect(() => {
    ;(window as unknown as { __target: () => number[] }).__target = () => {
      const c = controls as unknown as { target: THREE.Vector3 } | null
      return c ? [c.target.x, c.target.y, c.target.z] : [0, 0, 0]
    }
    ;(window as unknown as { __view: (p: number[], t: number[]) => void }).__view = (p, t) => {
      camera.position.set(p[0], p[1], p[2])
      const c = controls as unknown as { target: THREE.Vector3; update: () => void } | null
      if (c) { c.target.set(t[0], t[1], t[2]); c.update() }
    }
  }, [camera, controls])
  return null
}

function Effects() {
  const quality = useApp((s) => s.quality)
  const light = useApp((s) => s.light)
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {quality !== 'dusuk' ? <N8AO aoRadius={1.2} distanceFalloff={0.6} intensity={quality === 'yuksek' ? 2.4 : 1.8} halfRes={quality !== 'yuksek'} /> : <></>}
      <Bloom mipmapBlur luminanceThreshold={light === 'gece' ? 0.85 : 1.25} luminanceSmoothing={0.25} intensity={light === 'gece' ? 0.85 : 0.3} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  )
}

export function Scene() {
  const select = useApp((s) => s.select)
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 1.75]}
      gl={{ antialias: false, toneMapping: THREE.NoToneMapping, powerPreference: 'high-performance' }}
      camera={{ fov: 38, near: 0.3, far: 3000, position: [0, 4.2, 112] }}
      onPointerMissed={() => select(null)}
    >
      <SceneBackground />
      <Suspense fallback={null}>
        <Env />
      </Suspense>
      <Lights />
      <Ground />
      <Architecture />
      <ShellRoof />
      <Furniture />
      <OrbitControls makeDefault target={CTRL_TARGET} enableDamping dampingFactor={0.08}
        minDistance={8} maxDistance={600} maxPolarAngle={1.38} />
      <CameraBridge />
      <SimRunner />
      <Suspense fallback={null}><People /></Suspense>
      <Density />
      <FollowCam />
      <EditDrag />
      <Effects />
    </Canvas>
  )
}
