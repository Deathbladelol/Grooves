"""python render.py OUT.png VIEW WIDTH car[,car,car]   VIEW: front|rear|side|line|top
SHOW=Spoiler_3,Kit_2 python render.py ...   puts shop parts on the car"""
import bpy, sys, os, math, time
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); out, view, W, cars = sys.argv[-4:]; cars = cars.split(','); SHOW = os.environ.get('SHOW', 'Spoiler_0').split(','); W = int(W)
BG = {'hayate': '#ffc91f', 'yurei': '#ff5f9e', 'mame': '#3fc1e8'}; lin = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
for i, k in enumerate(cars):
    with bpy.data.libraries.load(f'{HERE}/{k}.blend') as (a, b): b.objects = [n for n in a.objects if not n.startswith('Preview') and not (n.startswith(('Spoiler_', 'Kit_', 'Neon', 'Plate')) and n not in SHOW)]
    for o in b.objects:
        s.collection.objects.link(o)
        o.hide_render = False
        if o.parent is None: root = o
        if o.name.startswith('Steer_') and view != 'side': o.rotation_euler.z = -.42 if view == 'front' else .3
    if len(cars) > 1: root.location = ((i - 1) * 2.75, [0, -.9, 0][i], 0); root.rotation_euler.z = .5
bg = lin(BG.get(cars[0], '#8fd8ff') if len(cars) == 1 else '#ffc91f'); fm = bpy.data.materials.new('floor'); fm.use_nodes = True; N, L = fm.node_tree.nodes, fm.node_tree.links; N.clear(); d, r, c, e, o = [N.new('ShaderNode' + t) for t in ('BsdfDiffuse', 'ShaderToRGB', 'ValToRGB', 'Emission', 'OutputMaterial')]
d.inputs[0].default_value = (1, 1, 1, 1); c.color_ramp.elements[0].position = .3; c.color_ramp.elements[1].position = .32; c.color_ramp.elements[0].color = (*[a * b for a, b in zip(bg, (.52, .36, .55))], 1); c.color_ramp.elements[1].color = (*bg, 1)
for a, b in ((d, r), (r, c), (c, e), (e, o)): L.new(a.outputs[0], b.inputs[0])
bpy.ops.mesh.primitive_plane_add(size=400); bpy.context.object.data.materials.append(fm)
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*bg, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1
# the backdrop colour is seen by the camera only, so it does not light the car
nt = w.node_tree; lp, b2, mx = nt.nodes.new('ShaderNodeLightPath'), nt.nodes.new('ShaderNodeBackground'), nt.nodes.new('ShaderNodeMixShader'); b2.inputs[0].default_value = (0, 0, 0, 1); nt.links.new(lp.outputs[0], mx.inputs[0]); nt.links.new(b2.outputs[0], mx.inputs[1]); nt.links.new(nt.nodes['Background'].outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], nt.nodes['World Output'].inputs[0])
V = {'front': ((3.9, -6.2, 2.0), (0, -.05, .52), 53), 'rear': ((-4.2, 6.0, 2.3), (0, .1, .62), 56), 'side': ((-9, 0, 1.3), (0, 0, .62), 60), 'top': ((2.0, -3.6, 4.6), (0, 0, .5), 40), 'line': ((1.2, -11.5, 3.6), (.42, -.3, .62), 45), 'close': ((1.9, -3.9, 1.25), (.35, -.9, .55), 40)}[view]
SUN = {'rear': (-.75, .5, 1.0), 'side': (-.9, -.5, 1.0)}.get(view, (.25, -.75, 1.0))
def look(o, t): o.rotation_euler = (Vector(t) - o.location).to_track_quat('-Z', 'Y').to_euler()
sl = bpy.data.lights.new('sun', 'SUN'); sl.energy = 3.2; sl.angle = 0; so = bpy.data.objects.new('sun', sl); so.location = SUN; look(so, (0, 0, 0)); s.collection.objects.link(so)
cd = bpy.data.cameras.new('cam'); cd.lens = V[2]; co = bpy.data.objects.new('cam', cd); co.location = V[0]; look(co, V[1]); s.collection.objects.link(co); s.camera = co
s.render.engine = 'BLENDER_EEVEE'; s.eevee.taa_render_samples = 16 if W > 1000 else 8; s.view_settings.view_transform = 'Standard'; s.render.resolution_x = W; s.render.resolution_y = W * 9 // 16; s.render.filepath = os.path.abspath(out); t = time.time(); bpy.ops.render.render(write_still=True); print('rendered', out, round(time.time() - t, 1), 's')
