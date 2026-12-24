"""Işık haritası UV'si: her grup için tek atlas. Çıktı /tmp/w/mimari_lm.blend"""
import bpy, math, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yonler import yonler
bpy.ops.wm.open_mainfile(filepath="/tmp/w/mimari.blend")
O = bpy.data.objects
GRUP = {"tavan": ["tavan_bati", "tavan_orta", "tavan_dogu"], "zemin": ["zemin_y"], "duvar": ["duvar"], "ic": ["asma_y", "giris_y"]}
if __name__ == "__main__":
    for o in O: o.select_set(False)
    def layer(o): l = o.data.uv_layers.new(name="isik", do_init=False); o.data.uv_layers.active = l; return l
    def planar(o, box):
        l = layer(o); me = o.data; n = len(me.loops); vi = np.empty(n, int); me.loops.foreach_get("vertex_index", vi); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)[vi]; x0, y0, x1, y1, u0, v0, u1, v1 = box
        l.data.foreach_set("uv", np.c_[u0 + (co[:, 0] - x0) / (x1 - x0) * (u1 - u0), v0 + (co[:, 1] - y0) / (y1 - y0) * (v1 - v0)].astype(np.float32).ravel())
    p = .004
    for nm, (u, v) in {"tavan_orta": (0, 0), "tavan_bati": (.5, 0), "tavan_dogu": (0, .5)}.items():
        b = [o @ O[nm].matrix_world for o in []]; co = np.array([v_.co for v_ in O[nm].data.vertices]); a, c = co[:, :2].min(0), co[:, :2].max(0); s = max(c - a); planar(O[nm], (a[0], a[1], a[0] + s, a[1] + s, u + p, v + p, u + .5 - p, v + .5 - p))
    planar(O["zemin_y"], (-54, -26, 50, 26, 0, 0, 1, 1))      # 2:1 doku; web tarafı da aynı kutuyu kullanır
    for g in ("duvar", "ic"):
        for n in GRUP[g]: o = O[n]; layer(o); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0012, area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0012, rotate=True); bpy.ops.object.mode_set(mode="OBJECT")
        for n in GRUP[g]: O[n].select_set(False)
        A = 0; Q = 0
        for n in GRUP[g]:
            me = O[n].data; l = me.uv_layers["isik"].data; uv = np.empty(len(l) * 2); l.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
            for f in me.polygons: q = uv[f.loop_start:f.loop_start + f.loop_total]; A += abs(np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1])) / 2; Q += f.area
        print(g, "atlas dolu %.2f" % A, "alan %.0f m2" % Q, "1024'te px/m %.1f" % (1024 * math.sqrt(A / Q)))
    for o in O:
        if "UVMap" in (o.data.uv_layers if o.type == "MESH" else []): o.data.uv_layers.active = o.data.uv_layers["UVMap"]; o.data.uv_layers["UVMap"].active_render = True
    print("çevrilen yüz", {k: len(v) for k, v in yonler().items()})
    bpy.ops.wm.save_as_mainfile(filepath="/tmp/w/mimari_lm.blend")
