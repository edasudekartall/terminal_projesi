import { Environment, Grid, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { eastLobe, terminal } from '../data/terminal'
import { useApp } from '../store'
import type { LightPreset } from '../store'
import { Architecture } from './Architecture'
import { Furniture } from './Furniture'
import { ShellRoof } from './ShellRoof'
import { applyEmissive, mats } from './materials'

const [CX, CZ] = eastLobe.center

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
  const { scene } = useThree()
  useEffect(() => {
    const p = PRESETS[light]
    scene.background = new THREE.Color(p.bg)
    scene.fog = new THREE.Fog(p.fog, 140, 420)
    applyEmissive(light)
  }, [light, scene])
  return null
}

function Lights() {
  const light = useApp((s) => s.light)
  const quality = useApp((s) => s.quality)
  const p = PRESETS[light]
  const sunTarget = useMemo(() => { const o = new THREE.Object3D(); o.position.set(CX, 0, CZ); return o }, [])
  const chandeliers = terminal.items.filter((i) => i.catalogId === 'dalga-avize')
  const seating = terminal.items.filter((i) => i.catalogId === 'orta-sehpa' || i.catalogId === 'trompet-masa')
  const size = SHADOW_SIZE[quality]
  return (
    <>
      <primitive object={sunTarget} />
      <directionalLight
        key={size}
        position={[CX + p.sun[0], p.sun[1], CZ + p.sun[2]]} target={sunTarget}
        color={p.sunColor} intensity={p.sunI} castShadow
        shadow-mapSize={[size, size]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-24} shadow-camera-right={24} shadow-camera-top={24} shadow-camera-bottom={-24}
        shadow-camera-near={1} shadow-camera-far={160} shadow-radius={4}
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

function Ground() {
  const m = mats()
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[CX, -0.36, CZ]} material={m.zemin_yesil} receiveShadow>
        <planeGeometry args={[900, 900]} />
      </mesh>
      <Grid position={[CX, -0.35, CZ]} args={[400, 400]} cellSize={1} sectionSize={5}
        cellColor="#3f6b52" sectionColor="#6a9a7d" cellThickness={0.6} sectionThickness={1.1}
        fadeDistance={150} fadeStrength={1.4} infiniteGrid={false} followCamera={false} />
    </group>
  )
}

/** Test ve ekran görüntüsü için kamera köprüsü. */
function CameraBridge() {
  const { camera, controls } = useThree()
  useEffect(() => {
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
      camera={{ fov: 28, near: 0.5, far: 1200, position: [CX - 40, 44, CZ + 46] }}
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
      <OrbitControls makeDefault target={[CX, 0.6, CZ - 1]} enableDamping dampingFactor={0.08}
        minDistance={10} maxDistance={140} maxPolarAngle={1.38} />
      <CameraBridge />
      <Effects />
    </Canvas>
  )
}
