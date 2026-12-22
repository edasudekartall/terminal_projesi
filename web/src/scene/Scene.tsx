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
import { applyEmissive, mats } from './materials'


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
    scene.background = new THREE.Color(mode === 'dis' ? '#9cc3e6' : p.bg)
    scene.fog = mode === 'dis' ? new THREE.Fog('#bcd3e6', 320, 1300) : new THREE.Fog(p.fog, 140, 420)
    applyEmissive(light)
    const g = mats().cam_cephe
    if (mode === 'dis' && inside) { g.color.set('#a9c2c4'); g.opacity = 0.18; g.envMapIntensity = 1.2 }
    else if (mode === 'dis') { g.color.set('#22383b'); g.opacity = 0.8; g.envMapIntensity = 1.8 }
    else { g.color.set('#bcd3d4'); g.opacity = 0.22; g.envMapIntensity = 1.6 }
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = mode === 'dis' ? (inside ? 50 : 38) : 28; cam.updateProjectionMatrix()
  }, [light, scene, mode, camera, inside])
  return null
}

const SUN: [number, number, number] = [130, 120, 95]

function ExteriorLights() {
  const quality = useApp((s) => s.quality)
  const size = SHADOW_SIZE[quality]
  return (
    <>
      <hemisphereLight args={['#dbe9f7', '#7d7a62', 0.6]} />
      <directionalLight key={size} position={SUN} intensity={3.0} color="#fff4e4" castShadow shadow-mapSize={[size, size]}
        shadow-camera-left={-110} shadow-camera-right={110} shadow-camera-top={110} shadow-camera-bottom={-80}
        shadow-camera-far={500} shadow-bias={-0.0003} shadow-normalBias={0.04} />
      <Environment resolution={256} background={false} frames={1}>
        <Sky distance={4500} sunPosition={SUN} turbidity={1.6} rayleigh={2.2} mieCoefficient={0.002} />
        <Lightformer form="rect" intensity={1.2} position={[0, -6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[400, 400, 1]} color="#8a9a6a" />
        <Lightformer form="rect" intensity={2.0} position={[0, 40, 120]} scale={[200, 40, 1]} color="#fff6ea" />
      </Environment>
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
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#2f78c8') }, mid: { value: new THREE.Color('#6aa6dc') }, hor: { value: new THREE.Color('#cfe2ef') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y,0.0,1.0); vec3 c = mix(hor, mid, smoothstep(0.0,0.12,h)); c = mix(c, top, smoothstep(0.12,0.6,h)); gl_FragColor = vec4(c,1.0); }',
  }), [])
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
function CameraBridge() {
  const { camera, controls } = useThree()
  const goal = useApp((s) => s.camGoal)
  useEffect(() => {
    if (!goal) return
    camera.position.set(...goal.p)
    const c = controls as unknown as { target: THREE.Vector3; update: () => void } | null
    if (c) { c.target.set(...goal.t); c.update() }
  }, [goal, camera, controls])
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
      <OrbitControls makeDefault target={[0, 7.5, 16]} enableDamping dampingFactor={0.08}
        minDistance={8} maxDistance={600} maxPolarAngle={1.38} />
      <CameraBridge />
      <Effects />
    </Canvas>
  )
}
