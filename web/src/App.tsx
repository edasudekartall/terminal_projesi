import { Scene } from './scene/Scene'
import { Details, Places, TopBar, ViewControls } from './ui/Panels'
import { Plan2D } from './ui/Plan2D'
import { useApp } from './store'

export default function App() {
  const view = useApp((s) => s.view)
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e0c0a] text-white">
      <div className="absolute inset-0"><Scene /></div>
      {view === '2b' && <Plan2D />}
      <div className="pointer-events-none absolute inset-0 flex flex-col gap-3 p-3">
        <TopBar />
        <div className="flex min-h-0 flex-1 items-start justify-between gap-3">
          <Places />
          <Details />
        </div>
        <div className="flex justify-start"><ViewControls /></div>
      </div>
    </div>
  )
}
