"""Katalog önizleme sayfaları: her modeli tek tek küçük karede basar."""
import bpy, sys, math, os
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath="/tmp/w/katalog.blend"); sc = bpy.context.scene
part, of = int(sys.argv[1]), int(sys.argv[2]); only = sys.argv[3].split(",") if len(sys.argv) > 3 else None
sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.render.resolution_x = 384; sc.render.resolution_y = 330; sc.render.threads_mode = "FIXED"; sc.render.threads = 2; sc.view_settings.view_transform = "AgX"; sc.view_settings.exposure = .2
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.95, .97, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .75
L = bpy.data.objects.new("s", bpy.data.lights.new("s", "SUN")); L.data.energy = 2.6; L.data.angle = .1; L.rotation_euler = (.7, .35, .6); sc.collection.objects.link(L)
bpy.ops.mesh.primitive_plane_add(size=60); fl = bpy.context.object; fm = bpy.data.materials.new("f"); fm.use_nodes = True; fm.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (.55, .5, .44, 1); fl.data.materials.append(fm)
c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(c); sc.camera = c; c.data.lens = 60
obs = [o for o in bpy.data.objects if o.type == "MESH" and o is not fl]; obs.sort(key=lambda o: o.name); os.makedirs("/tmp/w/kat", exist_ok=True)
for o in obs: o.hide_render = True
sel = [o for o in obs if not only or o.name in only]
for o in sel[part::of]:
    o.hide_render = False; bb = [Vector(b) for b in o.bound_box]; lo = Vector(map(min, zip(*bb))); hi = Vector(map(max, zip(*bb))); ce = (lo + hi) / 2; r = (hi - lo).length / 2; fl.location.z = lo.z - .001; d = Vector((.55, -.95, .5 if r > .4 else .6)).normalized(); c.location = ce + d * r * 3.7; c.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = f"/tmp/w/kat/{o.name}.png"; bpy.ops.render.render(write_still=True); o.hide_render = True
