// Rust simülasyon motorunu (WebAssembly) yükler.
import init, { Simulation, engine_version, journey_steps } from './engine-pkg/engine.js'
import fallback from './engine-steps.json'

export interface Step {
  no: number
  track: 'passenger' | 'baggage' | 'documents'
  actor: 'passenger' | 'guest_experience_agent' | 'bell_attendant' | 'valet_attendant' | 'police'
  zone: string
  title: string
  source: string
}

export const ACTOR_LABEL: Record<Step['actor'], string> = {
  passenger: 'Yolcu',
  guest_experience_agent: 'Guest Experience Agent',
  bell_attendant: 'Bell Attendant / Porter',
  valet_attendant: 'Valet Attendant',
  police: 'Polis / pasaport',
}

export const TRACK_LABEL: Record<Step['track'], string> = {
  passenger: 'Yolcu akışı',
  baggage: 'Bagaj akışı',
  documents: 'Pasaport ve bilet',
}

let ready: Promise<void> | null = null
let wasmOk = false

/** WebAssembly motorunu yükler. Tarayıcı izin vermezse, aynı Rust motorundan derleme
 *  sırasında üretilen JSON yedeğine düşer. */
export function loadEngine() {
  if (!ready)
    ready = init()
      .then(() => { wasmOk = true })
      .catch((e) => { console.warn('WASM motoru yüklenemedi, yedek veri kullanılıyor', e) })
  return ready
}

export function getSteps(kind: 'departure' | 'arrival'): Step[] {
  if (wasmOk) return JSON.parse(journey_steps(kind)) as Step[]
  return (fallback as unknown as Record<string, Step[]>)[kind]
}

export function version() {
  return wasmOk ? `${engine_version()} · Rust → WebAssembly` : 'yedek veri (Rust motorundan dışa aktarıldı)'
}

export { Simulation }
