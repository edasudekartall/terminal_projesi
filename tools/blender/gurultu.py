"""Işık haritalarındaki örnekleme gürültüsünü Blender'ın yapay zekâlı gürültü gidericisiyle temizler."""
import bpy, os, numpy as np
def temizle(a):
    """a: (H, W, 3) doğrusal float dizi -> aynı boyda temizlenmiş dizi."""
    H, W = a.shape[:2]; s = bpy.context.scene; f = "/tmp/w/_gur"; im = bpy.data.images.new("gur", W, H, float_buffer=True, alpha=False); im.colorspace_settings.name = "Non-Color"
    b = np.ones((H, W, 4), np.float32); b[..., :3] = a; im.pixels.foreach_set(b.ravel()); im.file_format = "OPEN_EXR"; im.filepath_raw = f + ".exr"; im.save(); im.source = "FILE"; im.reload()
    g = bpy.data.node_groups.new("gur", "CompositorNodeTree"); s.compositing_node_group = g; g.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    i = g.nodes.new("CompositorNodeImage"); i.image = im; d = g.nodes.new("CompositorNodeDenoise"); o = g.nodes.new("NodeGroupOutput"); g.links.new(i.outputs[0], d.inputs["Image"]); g.links.new(d.outputs[0], o.inputs[0])
    if "HDR" in d.inputs: d.inputs["HDR"].default_value = True
    s.render.use_compositing = True; s.render.compositor_device = "CPU"; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = W, H, 100; s.render.engine = "BLENDER_WORKBENCH" if False else "CYCLES"; s.cycles.samples = 1; s.view_settings.view_transform = "Raw"; s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "32"; s.render.filepath = f + "_o.exr"
    if not s.camera: c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(c); s.camera = c
    bpy.ops.render.render(write_still=True); r = bpy.data.images.load(f + "_o.exr", check_existing=False); r.colorspace_settings.name = "Non-Color"; q = np.empty(W * H * 4, np.float32); r.pixels.foreach_get(q)
    bpy.data.images.remove(r); bpy.data.images.remove(im); bpy.data.node_groups.remove(g); return q.reshape(H, W, 4)[..., :3]
if __name__ == "__main__":
    from PIL import Image
    bpy.ops.wm.read_factory_settings(use_empty=True); a = np.load("/tmp/w/lm/yapay_tavan.npy").astype(np.float32); b = temizle(a); print(a.mean(), b.mean(), a.shape, b.shape)
    Image.fromarray((np.hstack([a[200:700, 200:700], b[200:700, 200:700]]) ** .45 * 230).clip(0, 255).astype(np.uint8)).save("/tmp/w/gur.png")
