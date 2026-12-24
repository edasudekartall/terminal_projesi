"""Işık haritası gruplarında ters duran yüzleri bulur: normal yönü kapalı (duvarın içi), arkası açıksa çevirir."""
import bpy, bmesh, math, random
from mathutils import Vector
from mathutils.bvhtree import BVHTree
def agac(objs):
    V, F, n = [], [], 0
    for o in objs: V += [o.matrix_world @ v.co for v in o.data.vertices]; F += [[i + n for i in p.vertices] for p in o.data.polygons]; n += len(o.data.vertices)
    return BVHTree.FromPolygons(V, F)
def yonler(names=("duvar", "asma_y", "giris_y"), cev=True):
    T = agac([o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("cam")]); r = random.Random(1); out = {}
    H = [Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z)) for a, z in ((r.uniform(0, 6.28), r.uniform(.25, .95)) for _ in range(12))]
    for nm in names:
        o = bpy.data.objects[nm]; ters = []
        for p in o.data.polygons:
            c, n = o.matrix_world @ p.center, p.normal
            if n.length < .5 or (nm == "asma_y" and abs(n.z) > .7): continue
            q = n.to_track_quat("Z", "Y"); d = [0, 0]
            for k, s in enumerate((1, -1)):
                for h in H: g = q @ (h * 1.0); g = g if s == 1 else -g; hit = T.ray_cast(c + n * s * .004, g, 6); d[k] += hit[3] if hit[3] is not None else 6
            if d[1] > 2.2 * d[0] and d[1] / 12 > .8: ters.append(p.index)
        out[nm] = ters
        if cev:
            a = o.data.attributes.new("ters", "INT", "FACE") if "ters" not in o.data.attributes else o.data.attributes["ters"]
            for i in ters: a.data[i].value = 1
        if cev and ters:
            b = bmesh.new(); b.from_mesh(o.data); b.faces.ensure_lookup_table(); [b.faces[i].normal_flip() for i in ters]; b.to_mesh(o.data); b.free()
    return out
if __name__ == "__main__":
    bpy.ops.wm.open_mainfile(filepath="/tmp/w/mimari_lm.blend");
    for k, v in yonler().items(): o = bpy.data.objects[k]; print(k, len(v), "/", len(o.data.polygons), "alan %.0f / %.0f" % (sum(o.data.polygons[i].area for i in v), sum(p.area for p in o.data.polygons)))
