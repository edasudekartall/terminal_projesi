import { useProgress } from '@react-three/drei'
import { useEffect, useState } from 'react'
import { Scene } from './scene/Scene'
import { Details, FollowPanel, Places, SimBar, TopBar, ViewControls } from './ui/Panels'
import { GunDenemesi } from './ui/GunDenemesi'
import { useSim } from './sim/simStore'
import { EditBar, EditToggle } from './edit/EditBar'
import { Karartma, YonPad, YuruPanel, YuruToggle } from './yuru/YuruPanel'
import { MiniHarita } from './yuru/MiniHarita'
import { Plan2D } from './ui/Plan2D'
import { useApp } from './store'

/** İlk açılışta bina modelleri inene kadar ilerleme çizgisi. */
function Yukleniyor() {
  const { active, progress, loaded } = useProgress()
  const [bitti, setBitti] = useState(false)
  useEffect(() => {
    if (active || !loaded) return
    const t = setTimeout(() => setBitti(true), 600)
    return () => clearTimeout(t)
  }, [active, loaded])
  if (bitti) return null
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center" role="status">
      <div className="rounded-xl bg-black/55 px-5 py-4 text-center text-[14px] text-white/90">
        Terminal hazırlanıyor
        <div className="mt-3 h-1 w-48 overflow-hidden rounded-full bg-white/20"><div className="h-full bg-[#d98a4e] transition-[width]" style={{ width: `${Math.round(progress)}%` }} /></div>
      </div>
    </div>
  )
}

export default function App() {
  const view = useApp((s) => s.view)
  const follow = useSim((s) => s.follow)
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e0c0a] text-white">
      <div className="absolute inset-0"><Scene /></div>
      <Yukleniyor />
      {view === '2b' && <Plan2D />}
      {follow !== null && <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 55%, transparent 35%, rgba(10,8,6,0.55) 100%)' }} />}
      <Karartma />
      <div className="pointer-events-none absolute inset-0 flex flex-col gap-3 p-3">
        <TopBar />
        <div className="flex min-h-0 flex-1 items-start justify-between gap-3">
          <GunDenemesi />
          <Places />
          <div className="ml-auto flex min-h-0 flex-col items-end gap-3"><Details /><MiniHarita /></div>
        </div>
        <div className="flex flex-col gap-2">
          <FollowPanel />
          <YonPad />
          <YuruPanel />
          <EditBar />
          <div className="flex flex-wrap items-end justify-between gap-2"><div className="flex max-w-full flex-wrap items-center gap-2"><ViewControls /><YuruToggle /><EditToggle /></div><SimBar /></div>
        </div>
      </div>
    </div>
  )
}
