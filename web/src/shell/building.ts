// Lob ölçüleri tek kaynaktan: data/terminal.json (tools/kabuk.py ile aynı değerler).
// Koordinatlar metre: +x doğu, +z güney (yol tarafı), -z kuzey (apron), y yukarı.
export interface Lobe { id: 'bati' | 'orta' | 'dogu'; x: number; z: number; r: number; sx: number; sz: number; sr: number; crown: number; mid: number; amp: number; phase: number }

/** Cam dairesi (x, z, r) ve saçak dairesi (sx, sz, sr); yükseklik katsayıları görsel yorum. */
export const LOBES: Lobe[] = [
  { id: 'bati', x: -33.8, z: -2.0, r: 16.7, sx: -34.6, sz: -1.9, sr: 19.35, crown: 12.6, mid: 12.0, amp: 2.6, phase: 2.62 },
  { id: 'orta', x: 0, z: 0, r: 19.0, sx: -0.2, sz: 0.4, sr: 23.3, crown: 15.6, mid: 15.4, amp: 1.6, phase: 1.95 },
  { id: 'dogu', x: 29.26, z: 0.47, r: 16.45, sx: 30.0, sz: 0.75, sr: 18.5, crown: 12.4, mid: 11.8, amp: 2.8, phase: 0.42 },
]
/** Asma kat döşeme kotları (plandaki etiketler): batı +5,50, doğu +3,50. */
export const asmaKotu = (x: number) => (x < 0 ? 5.5 : 3.5)
