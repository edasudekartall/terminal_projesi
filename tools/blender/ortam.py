"""Yansıma ortamları: salonun ortasından 360° HDR (iç mekân metalleri ve camları için). python ortam.py gunduz|gunbatimi|gece"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import bpy, sahne
from mathutils import Vector
t = sys.argv[1]; sahne.scene(); s, c = sahne.setup(t == "gece"); w = s.world.node_tree.nodes["Background"]; L = bpy.data.objects["gunes"]
if t == "gunbatimi": w.inputs[0].default_value = (.55, .38, .34, 1); w.inputs[1].default_value = .85; L.data.color = (1, .55, .28); L.data.energy = 3.6; L.rotation_euler = Vector((170, 40, -22)).to_track_quat("-Z", "Y").to_euler()
c.data.type = "PANO"; c.data.panorama_type = "EQUIRECTANGULAR"; c.location = (-3.2, -9.0, 2.2); c.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
s.cycles.samples = 32; s.render.resolution_x, s.render.resolution_y = 512, 256; s.render.image_settings.file_format = "HDR"; s.view_settings.view_transform = "Raw"; s.view_settings.look = "None"; s.view_settings.exposure = 0; s.render.threads_mode = "FIXED"; s.render.threads = 2
out = os.path.abspath(sahne.ROOT + "/web/public/bina/isik"); os.makedirs(out, exist_ok=True); s.render.filepath = f"/tmp/w/ortam_{t}.hdr"; bpy.ops.render.render(write_still=True); print("HDR hazır:", f"/tmp/w/ortam_{t}.hdr", "-> tools/paketle.mjs dosya ile web/public/bina/isik/ortam_*.json")
