import { create } from 'zustand'
import { catalogById, terminal } from '../data/terminal'
import type { Item } from '../data/types'

// Düzenleme durumu: eşya listesi, geri al / yinele geçmişi ve tarayıcıya otomatik kayıt.

const KEY = 'terminal-duzen-v2'
const base = terminal.items as Item[]
/** Binaya ait parçalar: kayıttaki eski konum yerine her zaman güncel veri kullanılır. */
const YAPI = new Set(['cam-asansor', 'dairesel-merdiven'])

function load(): Item[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) { const v = JSON.parse(raw); if (Array.isArray(v?.items)) return v.items.filter((i: Item) => catalogById.has(i.catalogId)).map((i: Item) => (YAPI.has(i.catalogId) ? base.find((b) => b.id === i.id) ?? i : i)) }
  } catch { /* yoksay */ }
  return base
}

interface EditState {
  editing: boolean
  items: Item[]
  past: Item[][]
  future: Item[][]
  savedAt: number | null
  setEditing: (e: boolean) => void
  commit: (next: Item[]) => void
  live: (next: Item[]) => void
  begin: () => void
  move: (id: string, x: number, z: number, history?: boolean) => void
  rotate: (id: string, deg: number) => void
  remove: (id: string) => void
  duplicate: (id: string) => string | null
  add: (catalogId: string, x: number, y: number, z: number) => string
  undo: () => void
  redo: () => void
  reset: () => void
}

let saveTimer: ReturnType<typeof setTimeout> | null = null
function persist(items: Item[], set: (p: Partial<EditState>) => void) {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      if (items === base) localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, JSON.stringify({ items, savedAt: Date.now() }))
      set({ savedAt: Date.now() })
    } catch { /* kota dolu olabilir */ }
  }, 400)
}

let seq = 0
const newId = (cid: string) => `${cid}-d${Date.now().toString(36)}${(seq++).toString(36)}`
const r3 = (n: number) => Math.round(n * 1000) / 1000

export const useEdit = create<EditState>((set, get) => ({
  editing: false,
  items: load(),
  past: [],
  future: [],
  savedAt: null,
  setEditing: (editing) => set({ editing }),
  commit: (next) => { const { items, past } = get(); set({ items: next, past: [...past.slice(-60), items], future: [] }); persist(next, set) },
  live: (next) => { set({ items: next }); persist(next, set) },
  begin: () => { const { items, past } = get(); set({ past: [...past.slice(-60), items], future: [] }) },
  move: (id, x, z, history = false) => {
    const next = get().items.map((it) => (it.id === id ? { ...it, position: [r3(x), it.position[1], r3(z)] as [number, number, number] } : it))
    if (history) get().commit(next)
    else get().live(next)
  },
  rotate: (id, deg) => get().commit(get().items.map((it) => (it.id === id ? { ...it, rotation: Math.round((((it.rotation + deg) % 360) + 360) % 360) } : it))),
  remove: (id) => get().commit(get().items.filter((it) => it.id !== id)),
  duplicate: (id) => {
    const it = get().items.find((i) => i.id === id)
    if (!it) return null
    const c = catalogById.get(it.catalogId)!
    const off = Math.max(c.dims.w, c.dims.d) * 0.6 + 0.4
    const copy: Item = { ...it, id: newId(it.catalogId), position: [r3(it.position[0] + off), it.position[1], r3(it.position[2] + off)], evidence: 'varsayim' }
    get().commit([...get().items, copy])
    return copy.id
  },
  add: (catalogId, x, y, z) => {
    const it: Item = { id: newId(catalogId), catalogId, floorId: y > 3 ? 'asma' : 'giris', position: [r3(x), r3(y), r3(z)], rotation: 0, evidence: 'varsayim' } as Item
    get().commit([...get().items, it])
    return it.id
  },
  undo: () => { const { past, items, future } = get(); if (!past.length) return; const prev = past[past.length - 1]; set({ items: prev, past: past.slice(0, -1), future: [items, ...future] }); persist(prev, set) },
  redo: () => { const { past, items, future } = get(); if (!future.length) return; const nx = future[0]; set({ items: nx, past: [...past, items], future: future.slice(1) }); persist(nx, set) },
  reset: () => { get().commit(base) },
}))

export const itemOf = (id: string | null) => (id ? useEdit.getState().items.find((i) => i.id === id) ?? null : null)

/** Düzenlenmiş eşya listesini terminal.json biçiminde indirir. */
export function exportJson() {
  const data = { ...terminal, items: useEdit.getState().items }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'terminal-duzenlenmis.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

;(window as unknown as { __edit: typeof useEdit }).__edit = useEdit
