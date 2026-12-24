import { Scene } from './scene/Scene'
import { Details, FollowPanel, Places, SimBar, TopBar, ViewControls } from './ui/Panels'
import { useSim } from './sim/simStore'
import { EditBar, EditToggle } from './edit/EditBar'
import { Plan2D } from './ui/Plan2D'
import { useApp } from './store'

export default function App() {
  const view = useApp((s) => s.view)
  const follow = useSim((s) => s.follow)
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e0c0a] text-white">
      <div className="absolute inset-0"><Scene /></div>
      {view === '2b' && <Plan2D />}
      {follow !== null && <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 55%, transparent 35%, rgba(10,8,6,0.55) 100%)' }} />}
      <div className="pointer-events-none absolute inset-0 flex flex-col gap-3 p-3">
        <TopBar />
        <div className="flex min-h-0 flex-1 items-start justify-between gap-3">
          <Places />
          <Details />
        </div>
        <div className="flex flex-col gap-2">
          <FollowPanel />
          <EditBar />
          <div className="flex flex-wrap items-end justify-between gap-2"><div className="flex flex-wrap items-center gap-2"><ViewControls /><EditToggle /></div><SimBar /></div>
        </div>
      </div>
    </div>
  )
}
