"""./bp.sh studio.py OUT view W samples"""
import bpy, sys, math, os, time
from mathutils import Vector
out, view, W, N = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); D = os.path.dirname(os.path.abspath(__file__)); bpy.ops.wm.open_mainfile(filepath=D + '/car.blend'); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = N; s.cycles.use_denoising = True; s.cycles.adaptive_threshold = .03; s.render.resolution_x = W; s.render.resolution_y = W * 9 // 16; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; e = n.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(D + '/ph/h/studio_small_09.hdr'); l.new(e.outputs[0], n['Background'].inputs[0]); n['Background'].inputs[1].default_value = .9
bpy.ops.mesh.primitive_plane_add(size=60); m = bpy.data.materials.new('f'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.10, .11, .13, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .35; bpy.context.object.data.materials.append(m)
V = {'front': ((3.6, -5.2, 1.35), (0.05, -.1, .56), 50), 'rear': ((-3.5, 5.4, 1.5), (0, .1, .60), 50), 'side': ((8.5, 0, 1.0), (0, 0, .62), 62), 'face': ((1.7, -4.0, .95), (.25, -1.3, .55), 48), 'wheel': ((2.6, -2.9, .7), (.75, -1.25, .45), 60), 'chase': ((0, 6.6, 2.0), (0, 0, .8), 42), 'tail': ((-1.6, 4.4, 1.2), (-.2, 1.6, .62), 50)}[view]
c = bpy.data.cameras.new('c'); c.lens = V[2]; o = bpy.data.objects.new('c', c); o.location = V[0]; o.rotation_euler = (Vector(V[1]) - o.location).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o); s.camera = o
a = bpy.data.lights.new('k', 'AREA'); a.energy = 420; a.size = 5; a.size_y = 1.2; a.shape = 'RECTANGLE'; q = bpy.data.objects.new('k', a); q.location = (0, 0, 4.2); s.collection.objects.link(q)
for k in ('F', 'R'):
    if k == 'F' and view in ('front', 'face', 'wheel'):
        for sd in 'LR': bpy.data.objects['Wheel_F' + sd].rotation_euler.z += -.38
s.render.filepath = out; t = time.time(); bpy.ops.render.render(write_still=True); print(view, round(time.time() - t, 1))
