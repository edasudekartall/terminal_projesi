import { useEffect, useMemo, useState } from 'react'
import { catalogById, terminal } from '../data/terminal'
import { asmaKotu } from '../shell/building'
import { useApp } from '../store'
import { exportJson, itemOf, useEdit } from './editStore'

const panel = 'rounded-xl border border-white/10 bg-[#16130f]/85 backdrop-blur-md shadow-[0_10px_40px_rgba(0,0,0,0.35)]'
const btn = 'rounded-full px-3 py-1.5 text-[13px] transition disabled:cursor-not-allowed disabled:text-white/30'
const CAT_TR: Record<string, string> = {
  oturma: 'Oturma', masa: 'Masa', aydinlatma: 'Aydınlatma', dekor: 'Dekor', zemin: 'Halı ve zemin', banko: 'Banko', ekipman: 'Ekipman', yapi: 'Yapı', arac: 'Araç', raf: 'Raf ve dolap', bitki: 'Bitki',
}

/** Düzenleme düğmesi (görünüm kontrollerinin yanında). */
export function EditToggle() {
  const editing = useEdit((s) => s.editing)
  const setEditing = useEdit((s) => s.setEditing)
  return (
    <button onClick={() => { setEditing(!editing); if (editing) useApp.getState().select(null) }}
      className={`pointer-events-auto ${btn} ${editing ? 'bg-[#b9683a] text-white' : 'bg-[#16130f]/85 text-white/80 border border-white/10 hover:bg-white/10'}`}>
      {editing ? 'Düzenlemeyi bitir' : 'Düzenle'}
    </button>
  )
}

/** Düzenleme araç çubuğu: yalnızca düzenleme modunda görünür. */
export function EditBar() {
  const { editing, past, future, undo, redo, rotate, remove, duplicate, add, reset, savedAt, items } = useEdit()
  const selected = useApp((s) => s.selected)
  const select = useApp((s) => s.select)
  const [adding, setAdding] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const it = itemOf(selected)
  const c = it ? catalogById.get(it.catalogId) : null
  const groups = useMemo(() => {
    const g = new Map<string, typeof terminal.catalog>()
    for (const e of terminal.catalog) { const k = CAT_TR[e.category] ?? e.category; if (!g.has(k)) g.set(k, []); g.get(k)!.push(e) }
    return [...g.entries()]
  }, [])

  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'SELECT') return
      const st = useEdit.getState(), sel = useApp.getState().selected
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? st.redo() : st.undo() }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); st.redo() }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && sel) { e.preventDefault(); const n = st.duplicate(sel); if (n) useApp.getState().select(n) }
      else if (e.key.toLowerCase() === 'r' && sel) st.rotate(sel, e.shiftKey ? -15 : 15)
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { st.remove(sel); useApp.getState().select(null) }
      else if (e.key === 'Escape') useApp.getState().select(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing])

  if (!editing) return null
  const addAt = (cid: string) => {
    const t = (window as unknown as { __target?: () => number[] }).__target?.() ?? [0, 0, 0]
    const y = t[1] > asmaKotu(t[0]) - 0.6 ? asmaKotu(t[0]) : 0
    const id = add(cid, t[0], y, t[2])
    select(id); setAdding(false)
  }
  const changed = items !== terminal.items
  return (
    <div className={`pointer-events-auto mx-auto flex max-w-[min(900px,94vw)] flex-wrap items-center gap-1.5 px-2 py-1.5 ${panel}`}>
      <div className="px-2 text-[12px] text-white/60">{c ? <span className="text-white">{c.name}</span> : 'Taşımak için bir eşyayı sürükle'}</div>
      <button className={`${btn} text-white/85 hover:bg-white/10`} disabled={!it} onClick={() => it && rotate(it.id, -15)}>↺ 15°</button>
      <button className={`${btn} text-white/85 hover:bg-white/10`} disabled={!it} onClick={() => it && rotate(it.id, 15)}>↻ 15°</button>
      <button className={`${btn} text-white/85 hover:bg-white/10`} disabled={!it} onClick={() => { if (it) { const n = duplicate(it.id); if (n) select(n) } }}>Kopyala</button>
      <button className={`${btn} text-white/85 hover:bg-white/10`} disabled={!it} onClick={() => { if (it) { remove(it.id); select(null) } }}>Sil</button>
      <span className="mx-1 h-5 w-px bg-white/15" />
      <button className={`${btn} text-white/85 hover:bg-white/10`} disabled={!past.length} onClick={undo}>Geri al</button>
      <button className={`${btn} text-white/85 hover:bg-white/10`} disabled={!future.length} onClick={redo}>Yinele</button>
      <span className="mx-1 h-5 w-px bg-white/15" />
      <div className="relative">
        <button className={`${btn} ${adding ? 'bg-[#b9683a] text-white' : 'text-white/85 hover:bg-white/10'}`} onClick={() => setAdding(!adding)}>Eşya ekle</button>
        {adding && (
          <div className={`absolute bottom-10 left-0 max-h-[52vh] w-[260px] overflow-y-auto p-2 ${panel}`}>
            {groups.map(([g, list]) => (
              <div key={g} className="mb-1">
                <div className="px-2 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#d79a6c]">{g}</div>
                {list.map((e) => (
                  <button key={e.id} onClick={() => addAt(e.id)} className="block w-full rounded-lg px-2 py-1 text-left text-[13px] text-white/85 hover:bg-white/10">{e.name}</button>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
      <button className={`${btn} text-white/85 hover:bg-white/10`} onClick={exportJson}>Dışa aktar</button>
      <button className={`${btn} ${confirmReset ? 'bg-[#8f2e25] text-white' : 'text-white/60 hover:bg-white/10'}`} disabled={!changed}
        onClick={() => { if (confirmReset) { reset(); select(null); setConfirmReset(false) } else { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 3000) } }}>
        {confirmReset ? 'Eminsen tekrar dokun' : 'İlk hâline dön'}
      </button>
      <div className="px-2 text-[11px] text-white/45">{savedAt ? 'Tarayıcıya kaydedildi' : changed ? 'Değişiklikler kayıtlı' : ''}</div>
    </div>
  )
}
