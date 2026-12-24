"""GLB, doku ve malzeme tablosu çıkışı -> web/public/bina , web/src/scene/malzeme.json"""
import sys, os, json, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, yapici
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..")); OUT = ROOT + "/web/public/bina"; os.makedirs(OUT + "/doku", exist_ok=True)
used = set()
for f, n in (("/tmp/w/mimari_lm.blend", "mimari"), ("/tmp/w/katalog.blend", "katalog")):
    bpy.ops.wm.open_mainfile(filepath=f)
    for o in bpy.data.objects:
        if o.type == "MESH":
            for m in o.data.materials: used.add(m.name)
            if "isik" in o.data.uv_layers: o.data.uv_layers.active = o.data.uv_layers["UVMap"]
    bpy.ops.export_scene.gltf(filepath=f"/tmp/w/{n}.glb", export_format="GLB", export_materials="EXPORT", export_image_format="NONE", export_apply=False, export_yup=True, export_normals=True, export_texcoords=True, export_tangents=False, export_animations=False, export_skins=False, export_morph=False)
T = {}
for k in sorted(used):
    col, rough, metal, tex, tile, nrm, ex = yapici.MAT[k]; T[k] = dict(renk=col, puruz=rough, metal=metal, **({"doku": tex} if tex else {}), **({"normal": nrm} if nrm else {}), **ex)
    for t in (tex, nrm):
        if t: shutil.copy(f"{yapici.TEX}/{t}.jpg", f"{OUT}/doku/{t}.jpg")
json.dump(T, open(ROOT + "/web/src/scene/malzeme.json", "w"), ensure_ascii=False, indent=0); print(len(T), "malzeme", len(os.listdir(OUT + "/doku")), "doku")
