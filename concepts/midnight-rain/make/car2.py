"""Builds the other cars from their descriptions. ./bp.sh car2.py gt|sedan|van [h] -> $WORK/car_<name>.blend"""
import bpy, sys, os, math, time, numpy as np
from mathutils import Vector, Matrix
import importlib; NAME = sys.argv[1]; S = importlib.import_module('sdf' + NAME)
from sdfcar import rect, mesh, F
H = float(sys.argv[2]) if len(sys.argv) > 2 else .008; HERE = os.path.dirname(os.path.abspath(__file__)); t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; CO = bpy.data.collections.new('Car'); sc.collection.children.link(CO); root = bpy.data.objects.new('CarRoot', None); CO.objects.link(root)
OFF = np.array([0, -S.OFF, 0]); L = S.LEN; import sdfcar; imax, imin, cut = sdfcar.imax, sdfcar.imin, sdfcar.cut
def link(o, parent=root): CO.objects.link(o); o.parent = parent; return o
def obj(name, v, f, n=None, mat=None, attrs=None, parent=root, world=False):
    m = bpy.data.meshes.new(name); v = np.asarray(v, float); v = v if world else v + OFF; f = np.asarray(f, np.int32); m.vertices.add(len(v)); m.vertices.foreach_set('co', v.astype(np.float32).ravel()); m.loops.add(f.size); m.loops.foreach_set('vertex_index', f.ravel()); m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(0, f.size, f.shape[1], dtype=np.int32)); m.update(calc_edges=True)
    m.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    for k, a in (attrs or {}).items(): at = m.attributes.new(k, 'FLOAT', 'POINT'); at.data.foreach_set('value', np.asarray(a, np.float32))
    if n is not None: m.normals_split_custom_set_from_vertices(n)
    if mat: m.materials.append(mat)
    return link(bpy.data.objects.new(name, m), parent)
# ---- materials
def lin(h): return tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
def mat(name, col='#000000', rough=.4, metal=0, coat=0, emit=0, trans=0, ecol=None, ior=1.5, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*lin(col), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .02; b.inputs['IOR'].default_value = ior
    b.inputs['Transmission Weight'].default_value = trans; b.inputs['Emission Color'].default_value = (*lin(ecol or col), 1); b.inputs['Emission Strength'].default_value = emit; return m
class NT:
    def __init__(s, m): s.t = m.node_tree; s.n = s.t.nodes
    def __call__(s, kind, *a, **k):
        x = s.n.new('ShaderNode' + kind)
        for q, v in k.items(): setattr(x, q, v)
        for i, v in enumerate(a):
            if v is None: continue
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x
    def m(s, op, *a): return s('Math', *a, operation=op).outputs[0]
    def at(s, k): return s('Attribute', attribute_name=k).outputs['Fac']
    def link(s, a, b): s.t.links.new(a, b)
BLACK, RUB, CHR, DISC = mat('Trim', '#0b0b0d', .42), mat('Rubber', '#0a0a0b', .72), mat('Chrome', '#d8d8dc', .07, 1), mat('Steel', '#8d8f94', .32, 1); GRILLE = mat('Grille', '#050506', .5); DARK = mat('Interior', '#131316', .8); SEAT = mat('Seat', '#24242a', .85); SEATR = mat('Seat accent', '#8f1420', .7)
LENS = mat('Lens', '#ffffff', .02, trans=1, ior=1.35); LAMP = mat('Headlamp', '#fff3dc', .3, emit=0, ecol='#ffe9c4'); RED = mat('Tail red', '#b3060d', .08, coat=1, ecol='#ff1408'); RED2 = mat('Tail glow', '#d00810', .2, ecol='#ff2010'); AMB = mat('Amber', '#e06a00', .12, coat=1, ecol='#ff7a10'); WHT = mat('Reverse', '#d9d9d9', .1, coat=1); REFL = mat('Reflector', '#e9e9ee', .12, 1); PLATE = mat('Plate', '#eeeeea', .35); PLTXT = mat('Plate text', '#0f4a2c', .4); DASH = mat('Dash glow', '#40c8ff', .4, emit=0)
def paint(name='Paint', col='#e9e7e1', low='#17181c', flake=0, metal=0):
    """one skin for the whole body: paint, two-tone, panel gaps, window seals and tinted glass, from distances stored on the mesh"""
    m = mat(name, col, .28, metal, 1); N = NT(m); b = N.n['Principled BSDF']; out = N.n['Material Output']; b.inputs['Coat Roughness'].default_value = .012
    base = N('RGB'); base.name = 'BODY'; base.outputs[0].default_value = (*lin(col), 1); lo = N('RGB'); lo.name = 'LOW'; lo.outputs[0].default_value = (*lin(low), 1); st = N('RGB'); st.name = 'STRIPE'; st.outputs[0].default_value = (*lin('#c8102e'), 1)
    def step(x, w=.0006): return N('MapRange', x, -w, w, 1, 0).outputs[0]
    tone = N('MixRGB', step(N.at('tone')), base.outputs[0], lo.outputs[0]); s2 = N('MixRGB', step(N.at('stripe')), tone.outputs[0], st.outputs[0])
    gap = None
    for k in ('door', 'lid', 'misc'): g = step(N.m('SUBTRACT', N.m('ABSOLUTE', N.at(k)), .0017), .0005); gap = g if gap is None else N.m('MAXIMUM', gap, g)
    trim = N.m('MAXIMUM', step(N.at('seal')), step(N.at('inner'))); k = N.m('MAXIMUM', gap, trim); c = N('MixRGB', k, s2.outputs[0], (.004, .004, .005, 1)); N.link(c.outputs[0], b.inputs['Base Color'])
    N.link(N('MixRGB', trim, (.28,) * 3 + (1,), (.55,) * 3 + (1,)).outputs[0], b.inputs['Roughness']); N.link(N.m('SUBTRACT', 1, k), b.inputs['Coat Weight'])
    h = N.m('ADD', N.m('MULTIPLY', gap, -1), N.m('MULTIPLY', trim, .4)); bp = N('Bump', 1, .0015, None, h) if False else N('Bump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .002; N.link(h, bp.inputs['Height']); N.link(bp.outputs[0], b.inputs['Normal'])
    if flake:  # metal flakes under the clear coat
        v = N('TexVoronoi'); v.inputs['Scale'].default_value = 900; tc = N('TexCoord'); N.link(tc.outputs['Object'], v.inputs['Vector']); nm = N('NormalMap'); nm.inputs['Strength'].default_value = flake; N.link(v.outputs['Color'], nm.inputs['Color'])
    gl = N('BsdfGlossy', (1, 1, 1, 1), .01); tr = N('BsdfTransparent', (.30, .33, .34, 1)); fr = N('Fresnel', 1.52); mx = N('MixShader', fr.outputs[0], tr.outputs[0], gl.outputs[0]); mx.name = 'GLASS'; tr.name = 'TINT'; gi = N.m('MULTIPLY', step(N.at('glass')), N.m('SUBTRACT', 1, N('NewGeometry').outputs['Backfacing']))
    f = N('MixShader', gi, b.outputs[0], mx.outputs[0]); N.link(f.outputs[0], out.inputs[0]); return m
PAINT = paint(); PLAIN = mat('Paint plain', '#e9e7e1', .28, 0, 1); PLAIN2 = mat('Paint low', '#17181c', .28, 0, 1)
def part(name, f, lo, hi, h, m, attrs=None): v, t, n = mesh(f, lo, hi, h); return obj(name, v, t, n, m, attrs(v) if attrs else None)
body = part('Body', S.shell, (-.96, -.10, .17), (.96, L + .12, float(S._top) if hasattr(S, '_top') else float(max(S.spec['roof'][1::2])) + .05), H, PAINT, S.fields); print('body', len(body.data.vertices), round(time.time() - t0, 1), flush=True)
MT = {'Trim': BLACK, 'Chrome': CHR, 'Reflector': REFL, 'Headlamp': LAMP, 'Tail red': RED, 'Tail glow': RED2, 'Amber': AMB, 'Reverse': WHT, 'Paint low': PLAIN2}
def slab(ca, cz, ha, hz, d0, d1, r, front, rr=.003):
    def f(X, U, Z): A = np.abs(X); s = U - S.nose(A, Z) if front else S.tail(A, Z) - U; return imax(rect(A, Z, ca, cz, ha, hz, r), np.abs(s - (d0 + d1) / 2) - (d1 - d0) / 2, rr)
    return f
for front, L_ in ((True, S.FRONT), (False, S.BACK)):
    for n, m, ca, cz, ha, hz, d0, d1 in L_: r = min(.008, hz * .7); y = (-.10, .50) if front else (L - .30, L + .12); part(n, slab(ca, cz, ha, hz, d0, d1, r, front, min(.003, (d1 - d0) * .4)), (-ca - ha - .01, y[0], cz - hz - .01), (ca + ha + .01, y[1], cz + hz + .01), .004 if hz > .006 else .003, MT[m])
def text(s, size, loc, rot, m, font=None, ex=.0015, align='CENTER'):
    c = bpy.data.curves.new(s, 'FONT'); c.body = s; c.size = size; c.extrude = ex; c.align_x = align; c.align_y = 'CENTER'
    if font: c.font = bpy.data.fonts.load(font)
    o = link(bpy.data.objects.new('T ' + s, c)); o.location = Vector(loc) + Vector(OFF); o.rotation_euler = rot; o.data.materials.append(m); return o
FT = os.environ.get('FONT'); 
def box(name, m, lo, hi, r=.006, parent=root, seg=3):
    import bmesh; b = bmesh.new(); bmesh.ops.create_cube(b, size=1); lo, hi = np.array(lo, float), np.array(hi, float)
    for q in b.verts: q.co = Vector((lo + hi) / 2 + np.array(q.co) * (hi - lo))
    bmesh.ops.bevel(b, geom=b.edges[:] + b.verts[:], offset=min(r, (hi - lo).min() * .49), segments=seg, profile=.5, affect='EDGES'); me = bpy.data.meshes.new(name); b.to_mesh(me); b.free(); me.transform(Matrix.Translation(Vector(OFF))); me.materials.append(m)
    for q in me.polygons: q.use_smooth = True
    o = link(bpy.data.objects.new(name, me), parent); return o
z = S.PLATES[0]; yr = float(S.tail(0., z)) + (.054 if z < .56 and S.spec.get('bump', .5) else .004); box('Plate rear', PLATE, (-.165, yr, z - .082), (.165, yr + .004, z + .083), .002); text('港 · 27', .072, (0, yr + .006, z), (math.pi / 2, 0, math.pi), PLTXT, FT)
z = S.PLATES[1]; yf = float(S.nose(0., z)) - (.052 if S.spec.get('bump', .5) else .004); box('Plate front', PLATE, (-.165, yf - .008, z - .055), (.165, yf - .002, z + .055), .002); text('港 · 27', .066, (0, yf - .010, z), (math.pi / 2, 0, 0), PLTXT, FT)
# ---- wheels
def lathe(name, prof, m, seg=96, parent=None, closed=True):
    p = np.array(prof, float); a = np.linspace(0, 2 * np.pi, seg, endpoint=False); v = np.stack([np.repeat(p[:, 0], seg), np.outer(p[:, 1], np.cos(a)).ravel(), np.outer(p[:, 1], np.sin(a)).ravel()], 1); k = len(p); f = []
    for i in range(k if closed else k - 1): j = (i + 1) % k; q = np.arange(seg); w = (q + 1) % seg; f.append(np.stack([i * seg + q, i * seg + w, j * seg + w, j * seg + q], 1))
    o = obj(name, v, np.concatenate(f), None, m, parent=parent, world=True); mod = o.modifiers.new('b', 'BEVEL'); mod.width = .002; mod.segments = 2; mod.limit_method = 'ANGLE'; mod.angle_limit = .6; return o
def wheel(name, width, off):
    e = link(bpy.data.objects.new(name, None)); R, r = .312, .208; w = width / 2; q = []
    side_ = [(w * .80, r - .004), (w * .97, r + .018), (w * 1.05, r + .045), (w * 1.03, R - .028), (w * .95, R - .010), (w * .86, R - .002)]; q += side_
    for x in (.62, .28, -.28, -.62): q += [(w * (x + .045), R), (w * (x + .035), R - .008), (w * (x - .035), R - .008), (w * (x - .045), R)]
    q += [(-a, b) for a, b in side_[::-1]]; lathe(name + ' tyre', q, RUB, 120, e)
    for s in (1,):  # white lettering ring stays off: a thin raised rib instead
        lathe(name + ' rib', [(w * 1.052, r + .052), (w * 1.062, r + .056), (w * 1.052, r + .060)], RUB, 96, e)
    face = w - off; lathe(name + ' barrel', [(w * .985, r + .004), (w * .995, r - .002), (w * .97, r - .010), (w * .90, r - .014), (face + .012, r - .024), (face - .02, r - .030), (-w * .9, r - .018), (-w * .9, r - .010), (0, r - .012)], CHR, 120, e)
    def sp(X, U, Z):  # eight thick spokes, scalloped, round a small hub
        a = np.arctan2(U, Z); k = 2 * np.pi / 8; a = (a + k / 2) % k - k / 2; rr = np.hypot(U, Z); y = rr * np.sin(a); x0 = face - .034 * np.clip(1 - rr / (r - .03), 0, 1) ** 1.6 + .012 * np.exp(-(rr / .05) ** 4); th = .0165 + .010 * np.abs(rr / .18 - .55) ** 1.5 * 2; d = imax(np.abs(y) - th, np.abs(X - x0 + .014) - .015, .006); d = imin(d, imax(rr - .056, np.abs(X - x0 + .014) - .019, .006), .016); d = imin(d, imax(np.abs(rr - r + .034) - .010, np.abs(X - face + .012) - .014, .005), .014); d = np.maximum(d, rr - r + .022)
        for i in range(4): b = i * np.pi / 2 + .39; d = cut(d, np.maximum(np.hypot(U - .036 * np.sin(b), Z - .036 * np.cos(b)) - .0085, x0 - X - .012), .002)
        return cut(d, np.maximum(rr - .020, x0 - X - .006), .002)
    v, t, n = mesh(sp, (face - .08, -r, -r), (face + .03, r, r), .0032); obj(name + ' spokes', v, t, n, RIM, parent=e, world=True)
    lathe(name + ' disc', [(face - .075, .165), (face - .055, .165), (face - .055, .06), (face - .075, .06)], DISC, 96, e); lathe(name + ' cap', [(face - .012, 0.0005), (face - .012, .018), (face - .005, .016), (face - .004, .0005)], CHR, 32, e, False)
    import bmesh
    for i in range(4): b = i * math.pi / 2 + .39; o = lathe(f'{name} nut {i}', [(face - .03, .0005), (face - .03, .0062), (face - .010, .0055), (face - .009, .0005)], CHR, 6, e, False); o.location = (0, .036 * math.sin(b), .036 * math.cos(b))
    return e
RIM = mat('Rim', '#c9a24a', .24, 1, .3); CAL = mat('Caliper', '#b5121b', .35, 0, 1)
for nm, u, x, w, off in (('F', S.WF, .775, .195, .030), ('R', S.WR, .775, .215, .048)):
    for sgn in (1, -1): e = wheel(f'Wheel_{nm}{"R" if sgn < 0 else "L"}', w, off); e.location = (x * sgn, u + OFF[1], S.WZ); e.rotation_euler = (0, 0, 0 if sgn > 0 else math.pi); 
print('wheels', round(time.time() - t0, 1), flush=True)
mx, mu, mz = S.MIRROR
def mirrors(X, U, Z): A = np.abs(X); d = imax(rect(A, Z, mx, mz, .080, .058, .022), np.abs(U - mu - .10 * (A - mx)) - .050 + .30 * np.clip(mu - U, 0, .1), .022); arm = np.hypot((U - mu) * .8, Z - mz + .035) - .017; arm = np.maximum(arm, np.maximum(A - mx, mx - .20 - A)); return imin(d, arm, .012)
part('Mirrors', mirrors, (-mx - .10, mu - .12, mz - .10), (mx + .10, mu + .10, mz + .08), .005, PLAIN2)
def mglass(X, U, Z): A = np.abs(X); return np.maximum(rect(A, Z, mx, mz, .068, .046, .015), np.abs(U - mu - .049) - .002)
part('Mirror glass', mglass, (-mx - .09, mu + .02, mz - .07), (mx + .09, mu + .07, mz + .07), .004, mat('Mirror', '#ffffff', .0, 1))
def handles(X, U, Z):
    A = np.abs(X); d = 9
    for u, z in S.HANDLE: d = np.minimum(d, imax(rect(U, Z, u, z, .062, .012, .010), np.abs(A - S.side(U, Z) - .004) - .008, .003))
    return d
part('Handles', handles, (-.92, S.HANDLE[0][0] - .09, S.HANDLE[0][1] - .03), (.92, S.HANDLE[-1][0] + .09, S.HANDLE[0][1] + .03), .004, BLACK)
def pipe(name, x, y0, y1, z, r, m=CHR): e = bpy.data.objects.new(name, None); link(e); o = lathe(name + ' p', [(0, r), (y1 - y0, r), (y1 - y0, r - .004), (0.02, r - .004)], m, 48, e); e.rotation_euler = (0, 0, math.pi / 2); e.location = Vector((x, y0, z)) + Vector(OFF)
pipe('Exhaust', -.52, L - .28, L + (.03 if NAME == 'gt' else -.04), .255, .034)
if NAME == 'gt': pipe('Exhaust b', .52, L - .28, L + .03, .255, .034)
if hasattr(S, 'SIGN'): u, z = S.SIGN; box('Roof sign', mat('Sign', '#ffffff', .4), (-.17, u - .055, z - .004), (.17, u + .055, z + .115), .025)
root.location.z = .312 - S.WZ
bpy.ops.wm.save_as_mainfile(filepath=os.environ.get('WORK', HERE) + f'/car_{NAME}.blend'); print('saved', round(time.time() - t0, 1))
