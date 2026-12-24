"""Işık haritası pişirme (Cycles). python pisir.py KAYNAK gruplar örnek iş_parçacığı   KAYNAK: gok | gunes1 | gunes2 | yapay"""
import sys, os, json, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector, Matrix
SRC, GR, SMP, TH = sys.argv[1], sys.argv[2].split(","), int(sys.argv[3]), int(sys.argv[4])
from isikuv import GRUP
BOY = {"tavan": (1024, 1024), "zemin": (2048, 1024), "duvar": (2048, 2048), "ic": (1536, 1536)}
SABIT = {"resepsiyon", "karsilama_masasi", "pasaport", "xray", "butik", "trompet_grup", "kapi_bankosu", "organik_a", "organik_b", "bar", "bar_rafi", "servis_bankosu", "asansor", "merdiven", "yatak", "konsol_tv", "piyano", "magaza_rafi", "magaza_masa", "sarap_dolabi", "sedir", "huni_bahcesi", "toplanti", "kanepe_yesil", "kanepe_kavisli", "kanepe_desenli", "abdest", "spa_konsol", "ampullu_ayna", "dalga_avize", "tup_avize", "kure_avize", "ucus_ekrani", "dev_ekran", "sanat_dikey", "bilardo", "langirt", "hali_suit", "kok_hali", "hali_yuvarlak", "saksi_yaprak", "saksi_ejder", "saksi_agac"}
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..")
bpy.ops.wm.open_mainfile(filepath="/tmp/w/mimari_lm.blend")
with bpy.data.libraries.load("/tmp/w/katalog.blend") as (a, b): b.meshes = [m for m in a.meshes if m.split(".")[0] in SABIT]
D = json.load(open(ROOT + "/data/terminal.json")); cat = {c["id"]: c["model"][4:] for c in D["catalog"] if c["model"].startswith("glb:")}; M = {m.name.split(".")[0]: m for m in b.meshes}; s = bpy.context.scene
for i in D["items"]:
    m = cat.get(i["catalogId"])
    if m not in M: continue
    o = bpy.data.objects.new(i["id"], M[m]); x, y, z = i["position"]; o.matrix_world = Matrix.Translation((x, -z, y)) @ Matrix.Rotation(math.radians(i["rotation"]), 4, "Z"); s.collection.objects.link(o)
me = bpy.data.meshes.new("yer"); me.from_pydata([(-300, -300, -.05), (300, -300, -.05), (300, 300, -.05), (-300, 300, -.05)], [], [(0, 1, 2, 3)]); g = bpy.data.materials.new("yer"); g.use_nodes = True; g.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (.2, .21, .16, 1); me.materials.append(g); s.collection.objects.link(bpy.data.objects.new("yer", me))
for m in bpy.data.materials:
    if m.node_tree and "Principled BSDF" in m.node_tree.nodes:
        I = m.node_tree.nodes["Principled BSDF"].inputs; I["Metallic"].default_value = 0; I["Coat Weight"].default_value = 0
        if SRC != "yapay":
            for l in list(I["Emission Color"].links): m.node_tree.links.remove(l)
            I["Emission Strength"].default_value = 0
for m in bpy.data.materials:   # binlerce küçük yanan üçgen ışık ağacını yavaşlatır: örneklemeden çıkar
    n = m.name.split(".")[0]
    if n in ("spot_isik", "led", "ampul", "abajur", "yesil_led", "vitrin", "raf", "sarap"): m.cycles.emission_sampling = "NONE"
    if n == "spot_isik": m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0
w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.62, .78, 1, 1); bg.inputs[1].default_value = 1.7 if SRC == "gok" else 0
if SRC.startswith("gunes"):
    L = bpy.data.objects.new("g", bpy.data.lights.new("g", "SUN")); d = Vector((-130, 95, -120) if SRC == "gunes1" else (170, 40, -22)).normalized(); L.data.energy = 5.5 if SRC == "gunes1" else 3.6; L.data.color = (1, .93, .82) if SRC == "gunes1" else (1, .55, .28); L.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); s.collection.objects.link(L)
if SRC == "yapay":
    for kind, pts in json.load(open("/tmp/w/isiklar.json")):
        for i, (x, y, z) in enumerate(pts):
            l = bpy.data.objects.new("sp", bpy.data.lights.new("sp", "SPOT")); l.data.energy = {"roof": 620, "slab": 75, "entrance": 160}[kind]; l.data.color = (1, .78, .52); l.data.spot_size = 1.5; l.data.spot_blend = .8; l.data.shadow_soft_size = .1; l.location = (x, -z, y - .1); s.collection.objects.link(l)
if SRC == "disisik":   # gece saçak altını aydınlatan yer projektörleri
    sys.path.insert(0, ROOT + "/tools"); import kabuk
    g = kabuk.OUTLINE.buffer(1.3).exterior; n = int(g.length / 6.5)
    for i in range(n):
        p = g.interpolate(i / n, normalized=True)
        if abs(p.x + 2.4) < 7 and p.y > 0: continue
        q = kabuk.OUTLINE.centroid if False else min((kabuk.LOBES[k]["c"] for k in kabuk.LOBES), key=lambda c: math.hypot(c[0] - p.x, c[1] - p.y)); d = Vector((p.x - q[0], -(p.y - q[1]), 0)).normalized() * .28 + Vector((0, 0, 1))
        l = bpy.data.objects.new("up", bpy.data.lights.new("up", "SPOT")); l.data.energy = 1500; l.data.color = (1, .5, .2); l.data.spot_size = 1.25; l.data.spot_blend = .9; l.data.shadow_soft_size = .15; l.location = (p.x, -p.y, .25); l.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); s.collection.objects.link(l)
    for z in (20.2, 23.0): l = bpy.data.objects.new("g", bpy.data.lights.new("g", "POINT")); l.data.energy = 260; l.data.color = (1, .58, .28); l.data.shadow_soft_size = .3; l.location = (-2.4, -z, .5 if z > 21 else 3.0); s.collection.objects.link(l)
s.render.engine = "CYCLES"; c = s.cycles; c.samples = SMP; c.max_bounces = 5; c.diffuse_bounces = 5; c.glossy_bounces = 1; c.transparent_max_bounces = 12; c.sample_clamp_indirect = 3; c.use_denoising = False; c.caustics_reflective = False; c.caustics_refractive = False; s.render.threads_mode = "FIXED"; s.render.threads = TH; s.render.bake.margin = 8; s.render.bake.margin_type = "EXTEND"
TERS = "ters" in sys.argv   # yalnızca sonradan çevrilen yüzleri pişir ve eskisiyle birleştir
if TERS:
    import bmesh
    for n in ("duvar", "asma_y", "giris_y"):
        o = bpy.data.objects[n]; q = o.copy(); q.data = o.data.copy(); s.collection.objects.link(q); q.name = n + "_t"
        for ob, v in ((o, 1), (q, 0)):
            b = bmesh.new(); b.from_mesh(ob.data); l = b.faces.layers.int["ters"]; bmesh.ops.delete(b, geom=[f for f in b.faces if f[l] == v], context="FACES"); b.to_mesh(ob.data); b.free()
os.makedirs("/tmp/w/lm", exist_ok=True)
for g in GR:
    t = time.time(); W, H = BOY[g]; im = bpy.data.images.new("lm_" + g, W, H, float_buffer=True); im.colorspace_settings.name = "Non-Color"
    for o in s.objects: o.select_set(False)
    done = set()
    for n in GRUP[g]:
        o = bpy.data.objects[n + ("_t" if TERS else "")]; o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.uv_layers.active = o.data.uv_layers["isik"]
        for sl in range(len(o.data.materials)):
            k = o.data.materials[sl].copy(); o.data.materials[sl] = k; nt = k.node_tree; nd = nt.nodes.new("ShaderNodeTexImage"); nd.image = im
            for q in nt.nodes: q.select = False
            nd.select = True; nt.nodes.active = nd
    F = {"INDIRECT"} if SRC.startswith("gunes") else {"DIRECT", "INDIRECT"}
    bpy.ops.object.bake(type="DIFFUSE", pass_filter=F, use_clear=True, margin=8)
    A = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(A); f = f"/tmp/w/lm/{SRC}_{g}.npy"; Q = A.reshape(H, W, 4)[..., :3].astype(np.float16); np.save(f, np.maximum(np.load(f), Q) if TERS else Q); print(SRC, g, round(time.time() - t), "s ort", A.reshape(-1, 4)[:, :3].mean(0).round(3), flush=True)
