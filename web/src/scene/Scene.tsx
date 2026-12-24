import { Environment, Grid, Lightformer, OrbitControls, PerformanceMonitor, Sky } from '@react-three/drei'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { HdrYukleyici } from '../yukle'
import { useApp } from '../store'
import type { LightPreset } from '../store'
import { Architecture, BINA } from './Architecture'
import { LM_K } from './bina'
import { Furniture } from './Furniture'
import { Site } from '../exterior/Site'
import { setSiteNight } from '../exterior/materials'
import { SimRunner } from '../sim/SimRunner'
import { People } from '../sim/People'
import { Density } from '../sim/Density'
import { FollowCam } from '../sim/FollowCam'
import { UcakKamera } from '../sim/UcakKamera'
import { Arabalar } from '../yuru/Arabalar'
import { Yuruyus } from '../yuru/Yuruyus'
import { useYuru, yerineGit } from '../yuru/yuruStore'
import { EditDrag } from '../edit/EditDrag'


type RGB = string
const SHADOW_SIZE = { dusuk: 1024, orta: 2048, yuksek: 4096 } as const

// Güneş yönleri ışık haritalarıyla aynı (tools/blender/pisir.py): gündüz güneydoğu, gün batımı batı.
const EXT: Record<LightPreset, {
  sun: [number, number, number]; sunColor: RGB; sunI: number; hemi: [RGB, RGB, number]
  sky: [RGB, RGB, RGB]; fog: RGB; env: number; glow: number; disPoz: number; icPoz: number
}> = {
  gunduz: { sun: [130, 95, 120], sunColor: '#ffeed8', sunI: 3.0, hemi: ['#dbe9f7', '#7d7a62', 0.6], sky: ['#2f78c8', '#6aa6dc', '#cfe2ef'], fog: '#bcd3e6', env: 1, glow: 0, disPoz: 0.92, icPoz: 1.28 },
  gunbatimi: { sun: [-170, 40, 22], sunColor: '#ff9d55', sunI: 2.0, hemi: ['#e9b08a', '#3d3028', 0.42], sky: ['#2b3f74', '#b8706a', '#ffb878'], fog: '#d89a78', env: 0.55, glow: 0.45, disPoz: 1, icPoz: 1.25 },
  gece: { sun: [90, 140, -80], sunColor: '#9fb4e0', sunI: 0.12, hemi: ['#2a3a5c', '#1a140e', 0.32], sky: ['#060a18', '#142040', '#3a3a52'], fog: '#141a2c', env: 0.4, glow: 1, disPoz: 1, icPoz: 1.1 },
}

function SceneBackground() {
  const light = useApp((s) => s.light)
  const mode = useApp((s) => s.mode)
  const inside = useApp((s) => s.inside)
  const yuruyor = useYuru((s) => s.acik), arac = useYuru((s) => s.arac)
  const { scene, camera, gl } = useThree()
  useEffect(() => {
    const e = EXT[light]
    scene.background = new THREE.Color(mode === 'dis' ? e.sky[2] : '#18271f')
    scene.fog = mode === 'dis' ? new THREE.Fog(e.fog, light === 'gece' ? 200 : 320, 1300) : new THREE.Fog('#18271f', 160, 460)
    gl.toneMappingExposure = inside || mode !== 'dis' ? e.icPoz : e.disPoz
    setSiteNight(light === 'gece' ? 1 : light === 'gunbatimi' ? 0.25 : 0)
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = yuruyor ? (cam.aspect < 1 ? 74 : 62) : mode === 'dis' ? (inside ? 58 : 38) : 28; cam.near = arac ? 0.4 : inside || yuruyor ? 0.08 : 0.3; cam.updateProjectionMatrix()
  }, [light, scene, mode, camera, inside, gl, yuruyor, arac])
  return null
}

/** Güneş, gökyüzü ışığı ve gece girişindeki birkaç lamba. İç mekân ışığı pişmiş haritalardan gelir. */
function Lights() {
  const quality = useApp((s) => s.quality)
  const light = useApp((s) => s.light)
  const e = EXT[light], size = SHADOW_SIZE[quality]
  return (
    <>
      <hemisphereLight args={e.hemi} />
      <directionalLight key={size + light} position={e.sun} intensity={e.sunI} color={e.sunColor} castShadow={light !== 'gece'} shadow-mapSize={[size, size]}
        shadow-camera-left={-78} shadow-camera-right={78} shadow-camera-top={62} shadow-camera-bottom={-62}
        shadow-camera-near={40} shadow-camera-far={340} shadow-bias={-0.0004} shadow-normalBias={0.05} />
      {light !== 'gunduz' && (
        <>
          <pointLight position={[-2.4, 3.6, 23.6]} color="#ffb060" intensity={light === 'gece' ? 20 : 12} distance={16} decay={1.7} />
          <pointLight position={[-2.4, 2.6, 28.5]} color="#ffb060" intensity={light === 'gece' ? 26 : 10} distance={12} decay={1.7} />
        </>
      )}
    </>
  )
}

/** Gölge haritası her karede değil, birkaç karede bir yenilenir (güneş sabit, yalnızca insanlar yürür). */
function GolgeYenile() {
  const gl = useThree((s) => s.gl)
  const n = useRef(0)
  useEffect(() => { gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true }, [gl])
  useFrame(() => { if (n.current++ % 4 === 0) gl.shadowMap.needsUpdate = true })
  return null
}

/** Yansıma ortamı: dışarıda gökyüzü, içeride salonun ortasından çıkarılmış 360° görüntü. */
function Env() {
  const mode = useApp((s) => s.mode)
  const inside = useApp((s) => s.inside)
  return mode === 'dis' && !inside ? <DisOrtam /> : <IcOrtam />
}
function DisOrtam() {
  const light = useApp((s) => s.light)
  const e = EXT[light], night = light === 'gece'
  return (
    <Environment resolution={256} background={false} frames={1} key={light} environmentIntensity={e.env}>
      {night ? <color attach="background" args={['#0b1222']} /> : <Sky distance={4500} sunPosition={e.sun} turbidity={light === 'gunbatimi' ? 6 : 1.6} rayleigh={light === 'gunbatimi' ? 3 : 2.2} mieCoefficient={light === 'gunbatimi' ? 0.01 : 0.002} />}
      <Lightformer form="rect" intensity={night ? 0.15 : 1.2} position={[0, -6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[400, 400, 1]} color="#8a9a6a" />
      <Lightformer form="rect" intensity={night ? 0.6 : 2.0} position={[0, 40, 120]} scale={[200, 40, 1]} color={night ? '#ffb064' : '#fff6ea'} />
    </Environment>
  )
}
function IcOrtam() {
  const light = useDeferredValue(useApp((s) => s.light))
  const scene = useThree((s) => s.scene)
  const t = useLoader(HdrYukleyici, `${BINA}isik/ortam_${light}.json`)
  useEffect(() => {
    t.mapping = THREE.EquirectangularReflectionMapping
    scene.environment = t; scene.environmentIntensity = LM_K
    return () => { if (scene.environment === t) scene.environment = null }
  }, [t, scene])
  return null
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
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ camera }) => ref.current?.position.copy(camera.position)) // uçarken de ufuk göz hizasında
  return <mesh ref={ref} material={mat} renderOrder={-1}><sphereGeometry args={[1400, 32, 16]} /></mesh>
}

function Ground() {
  const cim = useMemo(() => new THREE.MeshStandardMaterial({ color: '#22382c', roughness: 1 }), [])
  const mode = useApp((s) => s.mode)
  if (mode === 'dis') return (<><SkyDome /><group position-y={-0.03}><Site /></group></>)
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.36, 0]} material={cim} receiveShadow>
        <planeGeometry args={[900, 900]} />
      </mesh>
      <Grid position={[0, -0.35, 0]} args={[400, 400]} cellSize={1} sectionSize={5}
        cellColor="#3f6b52" sectionColor="#6a9a7d" cellThickness={0.6} sectionThickness={1.1}
        fadeDistance={260} fadeStrength={1.4} infiniteGrid={false} followCamera={false} />
    </group>
  )
}

/** Test ve ekran görüntüsü için kamera köprüsü. */
const CTRL_TARGET = new THREE.Vector3(-1, 5, 6)

function CameraBridge() {
  const { camera, controls } = useThree()
  const goal = useApp((s) => s.camGoal)
  useEffect(() => {
    if (!goal) return
    if (useYuru.getState().acik) { if (useApp.getState().inside) { yerineGit(goal.p, goal.t); return } useYuru.getState().bitir(false) }
    camera.position.set(...goal.p)
    const c = controls as unknown as { target: THREE.Vector3; update: () => void; minDistance: number; maxPolarAngle: number } | null
    if (c) {
      const inside = useApp.getState().inside
      c.minDistance = inside ? 0.3 : 8; c.maxPolarAngle = inside ? 2.6 : 1.565
      c.target.set(...goal.t); c.update()
    }
  }, [goal, camera, controls])
  useEffect(() => {
    ;(window as unknown as { __target: () => number[] }).__target = () => {
      const c = controls as unknown as { target: THREE.Vector3 } | null
      return c ? [c.target.x, c.target.y, c.target.z] : [0, 0, 0]
    }
    ;(window as unknown as { __kam: () => number[] }).__kam = () => [...camera.position.toArray(), (camera as THREE.PerspectiveCamera).fov]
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
      {quality !== 'dusuk' ? <N8AO aoRadius={0.7} distanceFalloff={0.5} intensity={quality === 'yuksek' ? 2.2 : 1.7} halfRes={quality !== 'yuksek'} /> : <></>}
      <Bloom mipmapBlur luminanceThreshold={light === 'gece' ? 0.85 : 1.25} luminanceSmoothing={0.25} intensity={light === 'gece' ? 0.85 : 0.3} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  )
}

export function Scene() {
  const [dpr, setDpr] = useState(1.5)
  const select = useApp((s) => s.select)
  return (
    <Canvas
      shadows="soft"
      dpr={dpr}
      gl={{ antialias: false, toneMapping: THREE.NoToneMapping, powerPreference: 'high-performance' }}
      camera={{ fov: 38, near: 0.3, far: 3000, position: [-16, 5.2, 78] }}
      onPointerMissed={() => select(null)}
    >
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))} onIncline={() => setDpr((d) => Math.min(1.75, d + 0.25))} flipflops={4} />
      <SceneBackground />
      <Suspense fallback={null}><Env /></Suspense>
      <Lights />
      <GolgeYenile />
      <Ground />
      <Suspense fallback={null}><Architecture /><Furniture /></Suspense>
      <OrbitControls makeDefault target={CTRL_TARGET} enableDamping dampingFactor={0.08}
        minDistance={8} maxDistance={600} maxPolarAngle={1.565} />
      <CameraBridge />
      <SimRunner />
      <Suspense fallback={null}><People /></Suspense>
      <Density />
      <FollowCam />
      <UcakKamera />
      <Arabalar />
      <Yuruyus />
      <EditDrag />
      <Effects />
    </Canvas>
  )
}
