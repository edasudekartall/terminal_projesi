// terminal.schema.json ile birebir tipler (2. aşamada elle tutuluyor, 3. aşamada şemadan üretilecek)
export type Evidence = 'dogrulanmis' | 'gorsel_yorum' | 'varsayim'
export type P2 = [number, number]

export interface Lobe { id: string; name: string; center: P2; radius: number; evidence: Evidence; source?: string }
export interface Floor { id: string; name: string; elevation: number; height: number; evidence?: Evidence; note?: string }
export interface Space {
  id: string; name: string; type: string; floorId: string; polygon: P2[]
  capacity?: number; finish?: string; area?: number; evidence: Evidence; source?: string; note?: string
}
export type WallKind = 'cam_cephe' | 'ic_duvar' | 'korkuluk' | 'isikli_panel'
export interface Wall {
  id: string; kind: WallKind; floorId: string; path: P2[]; height: number; thickness: number
  material?: string; topBand?: string; upper?: { from: number; material: string }; baseY?: number; evidence?: Evidence; note?: string
}
export interface Opening { id: string; wallId: string; at: P2; width: number; height: number; kind: string; evidence?: Evidence }
export interface CatalogEntry {
  id: string; name: string; category: string; dims: { w: number; d: number; h: number }
  model: string; materials?: string[]; note?: string
}
export interface Item {
  id: string; catalogId: string; spaceId?: string; floorId: string
  position: [number, number, number]; rotation: number
  params?: Record<string, any>; evidence?: Evidence
}
export interface Slab {
  id: string; floorId: string; center: P2; inner: number; outer: number; start: number; end: number
  polygon: P2[]; holes?: P2[][]
  elevation: number; thickness: number; railing?: string; evidence: Evidence; source?: string
}
export interface Terminal {
  schemaVersion: string
  meta: { name: string; units: 'm'; updated?: string; phase?: number }
  envelope?: { lobes: Lobe[]; facadeHeight?: { value: number; evidence: Evidence } }
  floors: Floor[]; spaces: Space[]; walls: Wall[]; openings: Opening[]
  catalog: CatalogEntry[]; items: Item[]; slabs?: Slab[]
}

export const EVIDENCE_TR: Record<Evidence, string> = {
  dogrulanmis: 'Doğrulanmış',
  gorsel_yorum: 'Görsel yorum',
  varsayim: 'Varsayım',
}
