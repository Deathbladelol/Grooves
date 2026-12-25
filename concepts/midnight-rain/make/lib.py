import bpy, bmesh, math, random, json, os, numpy as np
from mathutils import Vector, Matrix
D = os.path.dirname(os.path.abspath(__file__)); PH = os.environ.get('PH', D + '/ph') + '/'; OUT = D + '/../tex/'; WORK = os.environ.get('WORK', D + '/work') + '/'; os.makedirs(WORK, exist_ok=True)
def lin(h): return tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
class NT:
    def __init__(s, m): s.t = m.node_tree if hasattr(m, 'node_tree') else m; s.n = s.t.nodes
    def __call__(s, kind, *a, **k):
        x = s.n.new('ShaderNode' + kind)
        for q, v in k.items(): setattr(x, q, v)
        for i, v in enumerate(a):
            if v is None: continue
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x
    def m(s, op, *a): return s('Math', *a, operation=op).outputs[0]
    def link(s, a, b): s.t.links.new(a, b); return s
    def mix(s, f, a, b, mode='MIX'): x = s('MixRGB', f, a, b, blend_type=mode); return x.outputs[0]
    def rng(s, x, a, b, c=0, d=1): return s('MapRange', x, a, b, c, d).outputs[0]
    def img(s, path, vec, box=False, data=False, ext='REPEAT'):
        x = s('TexImage', vec); x.image = bpy.data.images.load(path, check_existing=True); x.extension = ext
        if data: x.image.colorspace_settings.name = 'Non-Color'
        if box: x.projection = 'BOX'; x.projection_blend = .15
        return x.outputs[0]
def new(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = NT(m); return m, N, N.n['Principled BSDF']
def flat(name, col, rough=.6, metal=0, emit=0, ecol=None, coat=0):
    m, N, b = new(name); b.inputs['Base Color'].default_value = (*lin(col), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*lin(ecol or col), 1); b.inputs['Emission Strength'].default_value = emit
    return m
def scan(name, tex, size=2, tint=None, objcol=0, rmul=1, radd=0, bump=.3, grime=.5, wet=0, bright=1, sat=1):
    """a scanned surface, wrapped round whatever it is put on, with streaks of dirt"""
    m, N, b = new(name); g = N('NewGeometry'); v = N('VectorMath', g.outputs['Position'], (1 / size,) * 3, operation='MULTIPLY').outputs[0]; t = PH + 't/' + tex + '/'
    c = N.img(t + 'Diffuse.jpg', v, True)
    if sat != 1 or bright != 1: h = N('HueSaturation'); h.inputs['Saturation'].default_value = sat; h.inputs['Value'].default_value = bright; N.link(c, h.inputs['Color']); c = h.outputs[0]
    if tint: c = N.mix(1, c, (*lin(tint), 1), 'MULTIPLY')
    if objcol: c = N.mix(objcol, c, N('ObjectInfo').outputs['Color'], 'MULTIPLY')
    if grime:
        s = N('VectorMath', g.outputs['Position'], (1.7, 1.7, .16), operation='MULTIPLY').outputs[0]; n = N('TexNoise', s); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 6; k = N.rng(n.outputs[0], .46, .72, 0, grime); c = N.mix(k, c, (.05, .042, .035, 1), 'MULTIPLY')
    N.link(c, b.inputs['Base Color']); r = N.img(t + 'Rough.jpg', v, True, True); r = N.m('ADD', N.m('MULTIPLY', r, rmul), radd)
    if wet: n = N('TexNoise', g.outputs['Position']); n.inputs['Scale'].default_value = .35; n.inputs['Detail'].default_value = 4; k = N.rng(n.outputs[0], .40, .60, wet, .1); r = N.m('MULTIPLY', r, N.m('SUBTRACT', 1, k))
    N.link(r, b.inputs['Roughness'])
    if bump: p = N('Bump'); p.inputs['Strength'].default_value = bump; p.inputs['Distance'].default_value = .02; N.link(N.img(t + 'Displacement.jpg', v, True, True), p.inputs['Height']); N.link(p.outputs[0], b.inputs['Normal'])
    return m
class Build:
    """collects boxes and quads into one mesh with several materials"""
    def __init__(s): s.v = []; s.f = []; s.uv = []; s.mi = []; s.mats = []
    def mi_(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def quad(s, a, b, c, d, m, uv=((0, 0), (1, 0), (1, 1), (0, 1))): i = len(s.v); s.v += [a, b, c, d]; s.f.append((i, i + 1, i + 2, i + 3)); s.uv += uv; s.mi.append(s.mi_(m)); return s
    def box(s, lo, hi, m, skip=''):
        (a, b, c), (x, y, z) = lo, hi; q = {'-y': ((a, b, c), (x, b, c), (x, b, z), (a, b, z)), '+y': ((x, y, c), (a, y, c), (a, y, z), (x, y, z)), '-x': ((a, y, c), (a, b, c), (a, b, z), (a, y, z)), '+x': ((x, b, c), (x, y, c), (x, y, z), (x, b, z)), '+z': ((a, b, z), (x, b, z), (x, y, z), (a, y, z)), '-z': ((a, y, c), (x, y, c), (x, b, c), (a, b, c))}
        for k, p in q.items():
            if k not in skip.split(): s.quad(*p, m)
        return s
    def cyl(s, p, q, r, m, n=10, r2=None):
        p, q = Vector(p), Vector(q); d = (q - p).normalized(); a = d.orthogonal().normalized(); b = d.cross(a); r2 = r if r2 is None else r2; A = [p + (a * math.cos(t) + b * math.sin(t)) * r for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]; B = [q + (a * math.cos(t) + b * math.sin(t)) * r2 for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]
        for i in range(n): j = (i + 1) % n; s.quad(tuple(A[i]), tuple(A[j]), tuple(B[j]), tuple(B[i]), m)
        s.f.append(tuple(range(len(s.v), len(s.v) + n))); s.v += [tuple(x) for x in B]; s.uv += [(0, 0)] * n; s.mi.append(s.mi_(m)); return s
    def mesh(s, name, bevel=0):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.array(s.uv, np.float32).ravel()); me.polygons.foreach_set('material_index', s.mi)
        for m in s.mats: me.materials.append(m)
        me.update(); return me
def put(me, name=None, loc=(0, 0, 0), rot=0, col=None, coll=None, scale=1):
    o = bpy.data.objects.new(name or me.name, me); o.location = loc; o.rotation_euler = (0, 0, rot) if not hasattr(rot, '__len__') else rot; o.scale = (scale,) * 3 if not hasattr(scale, '__len__') else scale
    if col: o.color = (*lin(col), 1)
    (coll or bpy.context.scene.collection).objects.link(o); return o
_lib = {}
def scanned(name):
    """a Poly Haven model as {part name: mesh}"""
    if name in _lib: return _lib[name]
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}m/{name}/{name}.gltf'); r = {}
    for o in set(bpy.data.objects) - old:
        if o.type == 'MESH': m = o.matrix_world.copy(); m.translation = (0, 0, 0) if len(set(bpy.data.objects) - old) > 4 else m.translation; o.data.transform(m); r[o.name.split('.')[0]] = o.data
        bpy.data.objects.remove(o)
    _lib[name] = r; return r
def car(coll='Hero', **cols):
    """a copy of the car. cols: BODY, LOW, STRIPE as #hex; flat colours are swapped on the plain panels too"""
    with bpy.data.libraries.load(D + '/car.blend') as (a, b): b.collections = ['Car']
    c = b.collections[0]; c.name = coll; bpy.context.scene.collection.children.link(c); r = next(o for o in c.objects if o.name.startswith('CarRoot')); M = {}
    for o in c.objects:
        for s in o.material_slots:
            if s.material: M[s.material.name.split('.')[0]] = s.material
    for k, v in cols.items():
        if k in ('BODY', 'LOW', 'STRIPE'): M['Paint'].node_tree.nodes[k].outputs[0].default_value = (*lin(v), 1)
        if k == 'BODY' and 'Paint plain' in M: M['Paint plain'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lin(v), 1)
        if k == 'LOW' and 'Paint low' in M: M['Paint low'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lin(v), 1)
        if k == 'RIM': M['Rim'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lin(v), 1)
    return r, {o.name.split('.')[0]: o for o in c.objects}, M
def glow(M, **k):
    for n, v in k.items(): M[n.replace('_', ' ')].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = v
def cam(loc, at, lens, roll=0, name='cam', fstop=0, focus=None):
    c = bpy.data.cameras.new(name); c.lens = lens; c.clip_end = 30000; o = bpy.data.objects.new(name, c); o.location = loc; q = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y'); o.rotation_euler = (q.to_matrix() @ Matrix.Rotation(roll, 3, 'Z')).to_euler(); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus or (Vector(at) - Vector(loc)).length
    return o
def light(kind, loc, energy, col='#ffffff', at=None, size=.2, **k):
    l = bpy.data.lights.new(kind, kind); l.energy = energy; l.color = lin(col)
    if kind == 'AREA': l.size = size
    elif kind == 'SUN': l.angle = size
    else: l.shadow_soft_size = size
    for a, b in k.items(): setattr(l, a, b)
    o = bpy.data.objects.new(kind, l); o.location = loc
    if at is not None: o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o); return o
def sky(hdr, strength=1, rot=0, tint=None, cam_strength=None):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; N = NT(w); bg = N.n['Background']; tc = N('TexCoord'); mp = N('Mapping'); mp.inputs['Rotation'].default_value = (0, 0, rot); N.link(tc.outputs['Generated'], mp.inputs[0]); e = N('TexEnvironment', mp.outputs[0]); e.image = bpy.data.images.load(f'{PH}h/{hdr}.hdr'); c = e.outputs[0]
    if tint: c = N.mix(1, c, (*lin(tint), 1), 'MULTIPLY')
    N.link(c, bg.inputs[0]); s = N.mix(N('LightPath').outputs[0], (strength,) * 3 + (1,), (cam_strength or strength,) * 3 + (1,)); N.link(s, bg.inputs[1])
def render(path, W, H, spp, engine='CYCLES', look='AgX - Medium High Contrast', exposure=0, blur=0, thr=.02, passes=()):
    s = bpy.context.scene; s.render.engine = engine; s.render.resolution_x = W; s.render.resolution_y = H; s.render.filepath = path; s.view_settings.view_transform = 'AgX'; s.view_settings.look = look; s.view_settings.exposure = exposure; s.render.threads_mode = 'AUTO'
    c = s.cycles; c.samples = spp; c.use_denoising = 'diffuse_direct' not in passes; c.denoiser = 'OPENIMAGEDENOISE'; c.adaptive_threshold = thr; c.max_bounces = 7; c.diffuse_bounces = 3; c.glossy_bounces = 4; c.transmission_bounces = 5; c.transparent_max_bounces = 12; c.sample_clamp_indirect = 6; c.use_light_tree = True; c.caustics_reflective = False; c.caustics_refractive = False
    s.render.use_motion_blur = bool(blur); s.render.motion_blur_shutter = blur or .5; s.render.use_persistent_data = False
    import time; t = time.time(); s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE' if path.endswith('.exr') and passes else 'IMAGE'; s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER' if path.endswith('.exr') and passes else 'OPEN_EXR' if path.endswith('.exr') else 'PNG'
    if passes:
        for p in passes: setattr(s.view_layers[0], 'use_pass_' + p, True)
    bpy.ops.render.render(write_still=True); print('RENDER', path, round(time.time() - t, 1), flush=True)

def drive(objs, step=(0, -.5, 0), wheels=(), turn=.9):
    """everything in objs moves along together, so only the world is blurred"""
    s = bpy.context.scene; s.frame_set(1)
    for o in objs:
        b = o.location.copy()
        for f in (0, 1, 2): o.location = b + Vector(step) * (f - 1); o.keyframe_insert('location', frame=f)
        o.location = b
    for o in wheels:
        o.rotation_mode = 'QUATERNION' if False else o.rotation_mode
        b = o.rotation_euler.copy()
        for f in (0, 1, 2): o.rotation_euler.x = b.x + turn * (f - 1); o.keyframe_insert('rotation_euler', frame=f)
    for a in bpy.data.actions:
        for fc in (a.fcurves if hasattr(a, 'fcurves') else [c for l in a.layers for st in l.strips for bag in st.channelbags for c in bag.fcurves]):
            for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    s.frame_set(1)
