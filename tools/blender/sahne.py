"""Karşılaştırma kareleri: mimari + mobilya, fotoğraf açılarından. python sahne.py [kare,kare] [örnek] [parça/adet]"""
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector, Matrix
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..")
def scene():
    bpy.ops.wm.open_mainfile(filepath="/tmp/w/mimari.blend")
    with bpy.data.libraries.load("/tmp/w/katalog.blend") as (a, b): b.meshes = [m for m in a.meshes]
    D = json.load(open(ROOT + "/data/terminal.json")); cat = {c["id"]: c["model"] for c in D["catalog"]}; M = {m.name.split(".")[0]: m for m in b.meshes}; col = bpy.data.collections.new("esya"); bpy.context.scene.collection.children.link(col)
    for i in D["items"]:
        m = cat[i["catalogId"]]
        if not m.startswith("glb:"): continue
        o = bpy.data.objects.new(i["id"], M[m[4:]]); x, y, z = i["position"]; o.matrix_world = Matrix.Translation((x, -z, y)) @ Matrix.Rotation(math.radians(i["rotation"]), 4, "Z"); col.objects.link(o)
    return D
CAM = {  # göz (x,y,z), hedef, odak mm
    "giris_ic": ((-2.4, 1.6, 11.0), (-2.4, 2.9, 22), 20), "ruzgarlik": ((-2.4, 1.6, 17.2), (-2.4, 2.2, 25), 15), "cicek": ((-2.0, 1.55, 18.8), (-5.4, 1.5, 22.2), 26), "giris_dis": ((-9, 1.8, 33), (-2.4, 3.0, 19), 26),
 "resepsiyon": ((-4.5, 1.6, 9.5), (3.5, 1.7, 0), 26), "resepsiyon2": ((-2.4, 1.65, 15.0), (1.8, 2.6, 0), 24), "koridor_butik": ((-15.8, 1.7, -8.6), (-4, 1.7, -12.4), 24), "dutyfree": ((3.4, 1.8, -5.2), (22, 2.0, -1.5), 22), "koridor2": ((-.6, 1.7, -14.2), (13, 2.6, -2.2), 22),
 "lounge": ((34.6, 1.7, .6), (26.0, 3.6, .2), 22), "lounge_bar": ((24.0, 1.7, -1.4), (34.5, 2.6, -.6), 24), "bar": ((-19.6, 1.7, -6.2), (-27.5, 2.1, -8.2), 22), "restoran": ((-38.2, 7.3, -7.2), (-45.5, 7.6, -15), 20), "suit": ((-43.6, 7.1, 4.3), (-48.0, 7.2, 2.4), 18), "suit6": ((30.5, 5.1, 11.9), (27.6, 5.3, 14.2), 15), "suit6b": ((27.4, 5.1, 11.2), (30.4, 5.4, 16), 16),
 "asansor": ((-29.4, 7.2, .8), (-34.0, 7.4, -5), 18), "piyano": ((1.2, 1.6, 14.8), (6.3, 2.6, 11), 28), "cam_koridor": ((-14.2, 1.7, -11.6), (-22, 2.6, -16), 22), "giris": ((-2.4, 1.7, 27.5), (-2.4, 3.2, 15), 24), "dis": ((-30, 9, 62), (-2, 5, 0), 28), "kus": ((-52, 46, 62), (0, 2, 0), 30), "plan": ((0, 130, .01), (0, 0, 0), 38), "pasaport": ((-1.5, 1.7, 7.5), (-8.5, 1.6, 2), 24), "kabuksuz": ((-8, 74, 52), (0, 0, 2), 30)}
def setup(night=False):
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.use_denoising = True; s.cycles.max_bounces = 5; s.cycles.diffuse_bounces = 3; s.cycles.transparent_max_bounces = 16; s.cycles.sample_clamp_indirect = 4; s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.62, .78, 1, 1) if not night else (.02, .035, .08, 1); bg.inputs[1].default_value = 1.7 if not night else .5
    L = bpy.data.objects.new("gunes", bpy.data.lights.new("gunes", "SUN")); L.data.energy = 5.5 if not night else 0; L.data.color = (1, .92, .8); L.data.angle = .01; d = Vector((-.45, .62, -.62)); L.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); s.collection.objects.link(L)
    for kind, pts in json.load(open("/tmp/w/isiklar.json")):
        for i, (x, y, z) in enumerate(pts):
            if kind == "slab" and i % 2: continue
            l = bpy.data.objects.new("sp", bpy.data.lights.new("sp", "SPOT")); l.data.energy = {"roof": 620, "slab": 130, "entrance": 160}[kind]; l.data.color = (1, .80, .56); l.data.spot_size = 1.5; l.data.spot_blend = .8; l.data.shadow_soft_size = .08; l.location = (x, -z, y - .1); s.collection.objects.link(l)
    me = bpy.data.meshes.new("yer"); me.from_pydata([(-400, -400, -.05), (400, -400, -.05), (400, 400, -.05), (-400, 400, -.05)], [], [(0, 1, 2, 3)]); m = bpy.data.materials.new("yer"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (.16, .19, .12, 1); me.materials.append(m); s.collection.objects.link(bpy.data.objects.new("yer", me))
    c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(c); s.camera = c; c.data.clip_end = 2000; return s, c
if __name__ == "__main__":
    names = sys.argv[1].split(",") if len(sys.argv) > 1 and sys.argv[1] != "hepsi" else list(CAM); smp = int(sys.argv[2]) if len(sys.argv) > 2 else 32; p, n = map(int, (sys.argv[3] if len(sys.argv) > 3 else "0/1").split("/")); out = "/tmp/w/kare"; os.makedirs(out, exist_ok=True)
    scene(); s, c = setup("gece" in sys.argv); s.cycles.samples = smp; s.render.resolution_x, s.render.resolution_y = 640, 400; s.render.threads_mode = "FIXED"; s.render.threads = max(1, os.cpu_count() // n)
    for k in names[p::n]:
        e, t, f = CAM[k]; E, T_ = Vector((e[0], -e[2], e[1])), Vector((t[0], -t[2], t[1])); c.location = E; c.rotation_euler = (T_ - E).to_track_quat("-Z", "Y").to_euler(); c.data.lens = f; hide = k in ("plan", "kabuksuz")
        for o in bpy.data.objects:
            if o.name.startswith(("cati", "tavan", "sacak")): o.hide_render = hide
            if k == "plan" and o.name.startswith("asma_y"): o.hide_render = False
        s.view_settings.exposure = -.4 if k in ("dis", "kus", "plan", "kabuksuz", "giris") else .3; s.render.filepath = f"{out}/{k}.png"; bpy.ops.render.render(write_still=True)
