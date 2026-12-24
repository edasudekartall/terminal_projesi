"""Her katalog modelini kurar: GLB + (istenirse) önizleme sayfası.  bpy venv: python katalog.py [--sayfa]"""
import sys, os, json, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, yapici, mobilya
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..")
def names(): return [c["model"][4:] for c in json.load(open(ROOT + "/data/terminal.json"))["catalog"] if c["model"].startswith("glb:")]
def build(n):
    m = yapici.Model(); getattr(mobilya, n)(m); return m.build(n)
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); t = time.time(); dims = {c["model"][4:]: c["dims"] for c in json.load(open(ROOT + "/data/terminal.json"))["catalog"]}; tot = 0
    N = names(); obs = []
    for n in N:
        o = build(n); me = o.data; tri = sum(len(p.vertices) - 2 for p in me.polygons); d = o.dimensions; q = dims[n]; bad = max(abs(d.x - q["w"]), abs(d.y - q["d"]), abs(d.z - q["h"])) > .35; obs.append(o); print(f"{n:16s} {tri:6d}  {d.x:.2f} {d.y:.2f} {d.z:.2f}  hedef {q['w']} {q['d']} {q['h']} {'<<' if bad else ''}")
    print(len(N), round(time.time() - t, 1), "s"); bpy.ops.wm.save_as_mainfile(filepath="/tmp/w/katalog.blend")
