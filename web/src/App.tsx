import { Scene } from './scene/Scene'
import { Catalog, Details, Summary, TopBar } from './ui/Panels'

export default function App() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e0c0a] text-white">
      <div className="absolute inset-0"><Scene /></div>
      <div className="pointer-events-none absolute inset-0 flex flex-col gap-3 p-3">
        <TopBar />
        <div className="flex min-h-0 flex-1 items-start justify-between gap-3">
          <Catalog />
          <Details />
        </div>
        <Summary />
      </div>
    </div>
  )
}
