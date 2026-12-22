import { Viewport } from './scene/Viewport'
import { useStore } from './store'
import { Minimap } from './ui/Minimap'
import { FloorBar, InfoPanel, Sidebar } from './ui/Panels'

export default function App() {
  const mode = useStore((s) => s.mode)
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b0d0f] text-stone-200">
      <div className="absolute inset-0">
        <Viewport />
      </div>

      <div className="pointer-events-none absolute inset-0 p-4">
        <div className="absolute left-4 top-4">
          <Sidebar />
        </div>
        <div className="absolute left-1/2 top-4 -translate-x-1/2">
          <FloorBar />
        </div>
        <div className="absolute right-4 top-4">
          <InfoPanel />
        </div>
        <div className="absolute bottom-4 left-4">
          <Minimap />
        </div>
        <div className="absolute bottom-4 right-4 max-w-[360px] text-right text-[10px] leading-snug text-stone-400/80">
          Prototip. Mimari, C-VIP Terminal sunumu ve kamuya açık fotoğraflardan yeniden kurulmuştur; ölçülü CAD/BIM verisine dayanmaz.
        </div>
        {mode === 'walk' && (
          <div className="pointer-events-auto absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <button id="walk-start" className="rounded-xl border border-white/15 bg-[#0d0f12]/85 px-5 py-3 text-[13px] text-stone-100 backdrop-blur">
              Yürümeye başlamak için tıkla
              <span className="block text-[11px] text-stone-400">WASD hareket · fare bakış · Esc çıkış</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
