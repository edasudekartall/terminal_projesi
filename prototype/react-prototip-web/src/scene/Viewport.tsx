import { Environment, Lightformer, OrbitControls, PointerLockControls, Sky } from '@react-three/drei'
import { EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitImpl } from 'three-stdlib'
import { EYE_HEIGHT, MEZZANINE_Y, ZONES } from '../data/building'
import { useStore } from '../store'
import { Interior } from './Interior'
import { Shell } from './Shell'
import { Site } from './Site'

/** Kat veya bölge seçilince kamerayı yumuşakça hedefe taşır. */
function CameraRig() {
  const shot = useStore((s) => s.shot)
  const shotId = useStore((s) => s.shotId)
  const mode = useStore((s) => s.mode)
  const controls = useThree((s) => s.controls) as unknown as OrbitImpl | null
  const camera = useThree((s) => s.camera)
  const anim = useRef<{ t: number; fromP: THREE.Vector3; fromT: THREE.Vector3 } | null>(null)

  useEffect(() => {
    if (!shot || !controls) return
    anim.current = { t: 0, fromP: camera.position.clone(), fromT: controls.target.clone() }
  }, [shotId, controls]) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dt) => {
    if (!anim.current || !shot || !controls || mode !== 'orbit') return
    anim.current.t = Math.min(1, anim.current.t + dt / 1.4)
    const k = 1 - Math.pow(1 - anim.current.t, 3)
    camera.position.lerpVectors(anim.current.fromP, new THREE.Vector3(...shot.position), k)
    controls.target.lerpVectors(anim.current.fromT, new THREE.Vector3(...shot.target), k)
    controls.update()
    if (anim.current.t >= 1) anim.current = null
  })
  return null
}

/** Birinci şahıs yürüyüş: WASD + fare. Göz yüksekliği seçili kata göre. */
function WalkControls() {
  const floor = useStore((s) => s.floor)
  const selected = useStore((s) => s.selectedZone)
  const setMode = useStore((s) => s.setMode)
  const camera = useThree((s) => s.camera)
  const keys = useRef<Record<string, boolean>>({})
  const baseY = (floor === 'mezzanine' ? MEZZANINE_Y : 0) + EYE_HEIGHT

  useEffect(() => {
    const zone = ZONES.find((z) => z.id === selected)
    const start = zone && zone.floor !== 'site' ? [zone.x, zone.z + 4] : [0, 30]
    camera.position.set(start[0], baseY, start[1])
    camera.lookAt(start[0], baseY, start[1] - 10)
    const down = (e: KeyboardEvent) => (keys.current[e.code] = true)
    const up = (e: KeyboardEvent) => (keys.current[e.code] = false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dt) => {
    const k = keys.current
    const speed = (k.ShiftLeft ? 9 : 4) * dt
    const fwd = new THREE.Vector3()
    camera.getWorldDirection(fwd)
    fwd.y = 0
    fwd.normalize()
    const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize()
    if (k.KeyW || k.ArrowUp) camera.position.addScaledVector(fwd, speed)
    if (k.KeyS || k.ArrowDown) camera.position.addScaledVector(fwd, -speed)
    if (k.KeyD || k.ArrowRight) camera.position.addScaledVector(right, speed)
    if (k.KeyA || k.ArrowLeft) camera.position.addScaledVector(right, -speed)
    camera.position.y = baseY
  })

  return <PointerLockControls onUnlock={() => setMode('orbit')} selector="#walk-start" />
}

export function zoneShot(id: string) {
  const z = ZONES.find((zz) => zz.id === id)!
  const y = z.floor === 'mezzanine' ? MEZZANINE_Y : 0
  if (z.floor === 'site') return { position: [z.x + 18, 12, z.z + 30] as [number, number, number], target: [z.x, 3, z.z - 10] as [number, number, number] }
  return { position: [z.x + 7, y + 9, z.z + 11] as [number, number, number], target: [z.x, y + 0.5, z.z] as [number, number, number] }
}

const SUN: [number, number, number] = [130, 120, 95]

/** Fotoğraftaki koyu mavi gökyüzü: ufukta açık, tepede doygun mavi. */
function SkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { top: { value: new THREE.Color('#2f78c8') }, mid: { value: new THREE.Color('#6aa6dc') }, hor: { value: new THREE.Color('#cfe2ef') } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader:
          'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y,0.0,1.0); vec3 c = mix(hor, mid, smoothstep(0.0,0.12,h)); c = mix(c, top, smoothstep(0.12,0.6,h)); gl_FragColor = vec4(c,1.0); }',
      }),
    [],
  )
  return (
    <mesh material={mat} renderOrder={-1}>
      <sphereGeometry args={[2500, 32, 16]} />
    </mesh>
  )
}

export function Viewport() {
  const floor = useStore((s) => s.floor)
  const mode = useStore((s) => s.mode)
  const showRoof = floor === 'exterior' || floor === 'airside'
  const showMezz = floor !== 'ground' && floor !== 'basement'

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 4.2, 112], fov: 38, near: 0.3, far: 3000 }}
      gl={{ antialias: false, toneMapping: THREE.NoToneMapping, toneMappingExposure: 1.0 }}
    >
      <color attach="background" args={['#9cc3e6']} />
      <fog attach="fog" args={['#bcd3e6', 320, 1100]} />
      <SkyDome />
      <hemisphereLight args={['#dbe9f7', '#7d7a62', 0.6]} />
      <directionalLight
        position={SUN}
        intensity={3.0}
        color="#fff4e4"
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={110}
        shadow-camera-bottom={-80}
        shadow-camera-far={500}
        shadow-bias={-0.0003}
        shadow-normalBias={0.04}
      />
      <Environment resolution={512} background={false}>
        <Sky distance={4500} sunPosition={[SUN[0], SUN[1], SUN[2]]} turbidity={1.6} rayleigh={2.2} mieCoefficient={0.002} />
        <Lightformer form="rect" intensity={1.2} position={[0, -6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[400, 400, 1]} color="#8a9a6a" />
        <Lightformer form="rect" intensity={2.0} position={[0, 40, 120]} scale={[200, 40, 1]} color="#fff6ea" />
      </Environment>

      <Site />
      <Shell showRoof={showRoof} showMezzanine={showMezz} />
      <Interior floor={floor} />

      {mode === 'orbit' ? (
        <OrbitControls makeDefault enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2.05} minDistance={3} maxDistance={420} />
      ) : (
        <WalkControls />
      )}
      <CameraRig />
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={2.2} intensity={2.2} distanceFalloff={1.2} quality="medium" halfRes />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
      </EffectComposer>
    </Canvas>
  )
}
