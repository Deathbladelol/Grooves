"""Builds the car. ./bp.sh car.py [h]   h: grid in metres (.008 draft, .005 final) -> car.blend"""
import bpy, sys, os, math, time, numpy as np
from mathutils import Vector, Matrix
import sdfcar as S
from sdfcar import *
H = float(sys.argv[1]) if len(sys.argv) > 1 else .008; HERE = os.path.dirname(os.path.abspath(__file__)); t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; CO = bpy.data.collections.new('Car'); sc.collection.children.link(CO); root = bpy.data.objects.new('CarRoot', None); CO.objects.link(root)
OFF = np.array([0, -2.12, 0])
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
# ---- the lines drawn on the body
def fields(v):
    X, U, Z = v.T; A = np.abs(X); up = Z > .905; far = np.full(len(v), 9., F)
    # side glass: follows the pillars
    ws = -screen(np.full_like(A, .6), U, Z); ht = -hatch(np.full_like(A, .6), U, Z); rf = S._roof(U) - .018 - Z; belt = Z - .932
    g1 = -np.minimum(np.minimum(ws - .058, rf - .050), np.minimum(belt, 2.405 - U)); g2 = -np.minimum(np.minimum(rf - .050, ht - .085), np.minimum(belt, U - 2.475)); g1 = r3(ws - .058, rf - .050, belt, 2.405 - U); g2 = r3(rf - .050, ht - .085, belt, U - 2.475)
    sd = np.minimum(g1, g2); sidey = glassside(U, Z) - A < .03; sd = np.where(sidey & up, sd, 9)
    # windscreen and rear glass: distance to the pillar edges
    ed = glassside(U, Z) - A; onw = np.abs(screen(A, U, Z)) < .035; onh = np.abs(hatch(A, U, Z)) < .035
    w = r3(ed - .052, 1.248 - .02 * (A / .6) ** 2 - Z, Z - .912 - .012 * (A / .6) ** 2, far); h = r3(ed - .062, 1.226 - .02 * (A / .6) ** 2 - Z, Z - .985, far)
    w = np.where(onw & (U < 2.1), w, 9); h = np.where(onh & (U > 2.6), h, 9); gl = np.minimum(np.minimum(sd, w), h)
    # doors: shut line round the window and down the side
    door = np.maximum(np.maximum(1.215 + .10 * np.clip(.62 - Z, 0, 1) ** 1.4 - U, U - 2.440 + .03 * np.clip(.5 - Z, 0, 1)), .285 - Z); dtop = -np.minimum(ws - .022, rf - .012); door = np.where(up, np.maximum(dtop, U - 2.440), np.maximum(door, np.where(Z > .87, dtop, -9))); door = np.where(A > .50, door, 9)
    door = np.where((A > .5) & ~(onw & (ed > .03)), door, 9)
    bon = np.maximum(np.maximum(.150 + .10 * bow(A) - U, U - 1.262 - .10 * (A / .7) ** 2), A - (.640 + .035 * np.clip((U - .1) / 1.1, 0, 1))); bon = np.where((Z > top(A, U) - .05) & (U < 1.5), bon, 9)
    bot = np.maximum(np.maximum(A - .655, 3.845 - .05 * (A / .65) ** 2 - U), .845 - Z); bot = np.where(U > 3.5, bot, 9); lid = np.where(U < 2, bon, bot)
    fuel = np.where(X < 0, np.maximum(np.abs(U - 3.62), np.abs(Z - .80)) - .062, 9); seam = np.where((U < 1.3) & (A > .66), U - 9, 9); misc = fuel
    tone = np.maximum(Z - .655, 0) if False else Z - .655; tone = np.where(up, 9, tone); fl = np.minimum(rw(U, Z, WF), rw(U, Z, WR)) - RA - .0845; tone = np.where((A > .70), np.minimum(tone, fl), tone); stripe = far
    side1 = np.where(sidey & up, r3(ws - .058, rf - .050, belt, ht - .085), 9)
    return dict(glass=gl, seal=np.minimum(gl, side1) - .0125, inner=np.where(shell(X * 0 + A, U, Z) < 9, inside(A, U, Z), 9), door=door, lid=lid, misc=misc, tone=tone, stripe=stripe)
def r3(*a, r=.030):
    """rounded shape from distances to its edges, all positive inside"""
    d = -a[0]
    for b in a[1:]: d = S.imax(d, -b, r)
    return d
def inside(A, U, Z):  # wheel wells, cabin and the insides of the light pockets are dark
    w = np.minimum(np.maximum(rw(U, Z, WF), 0), rw(U, Z, WR)) - RA - .003; w = np.maximum(w, A - .84); c = np.maximum(cabin(A, U, Z) + .015, .5 - Z); f = np.maximum(nose(A, Z) + .012 - U, rect(A, Z, 0, .592, .752, .066, .014) - .003); f = np.where((U < .5) & (U > nose(A, Z) + .010), rect(A, Z, 0, .592, .752, .066, .014) - .002, 9); t = np.where((U > 3.8) & (U < tail(A, Z) - .008), rect(A, Z, 0, .725, .748, .082, .016) - .002, 9)
    low = np.maximum(np.maximum(1.30 - U, U - 3.74), A - side(U, Z) + .05); return np.minimum(np.minimum(np.minimum(w, c), np.minimum(f, t)), np.where(Z < .90, low, 9))
def part(name, f, lo, hi, h, m, attrs=None): v, t, n = mesh(f, lo, hi, h); return obj(name, v, t, n, m, attrs(v) if attrs else None)
body = part('Body', shell, (-.93, -.02, .17), (.93, 4.27, 1.32), H, PAINT, fields); print('body', len(body.data.vertices), round(time.time() - t0, 1), flush=True)
def bf(v): X, U, Z = v.T; A = np.abs(X); far = np.full(len(v), 9., F); return dict(glass=far, seal=far, inner=np.minimum(np.where(U < 1, np.maximum(fb(A, Z) + .012 - U, np.minimum(rect(A, Z, 0, .335, .475, .050, .022), rect(A, Z, .615, .335, .095, .044, .02)) - .002), 9), np.where(U > 3, np.maximum(rect(A, Z, 0, .452, .205, .072, .012) - .001, U - tail(A, .5) - .055), 9)), door=far, lid=far, misc=far, tone=Z - 9 if False else far, stripe=far)
part('Bumper front', bumper_f, (-.9, -.09, .21), (.9, .5, .53), H * .8, PAINT, bf); part('Bumper rear', bumper_r, (-.92, 3.6, .22), (.92, 4.28, .61), H * .8, PAINT, bf); part('Lip', lip, (-.9, -.13, .17), (.9, .52, .21), .005, BLACK); part('Skirts', skirt, (-.93, 1.1, .13), (.93, 2.95, .28), .006, BLACK); part('Ducktail', duck, (-.8, 3.86, .88), (.8, 4.28, 1.06), .005, PAINT, bf)
print('panels', round(time.time() - t0, 1), flush=True)
# ---- lights
def slab(ca, cz, ha, hz, d0, d1, r, front=True, rr=.004):
    """a block that follows the curve of the nose or tail"""
    def f(X, U, Z): A = np.abs(X); s = U - nose(A, Z) if front else tail(A, Z) - U; return S.imax(rect(A, Z, ca, cz, ha, hz, r), np.abs(s - (d0 + d1) / 2) - (d1 - d0) / 2, rr)
    return f
def nb(name, m, ca, cz, ha, hz, d0, d1, r=.008, h=.004): part(name, slab(ca, cz, ha, hz, d0, d1, r), (-ca - ha - .01, -.03, cz - hz - .01), (ca + ha + .01, .36, cz + hz + .01), h, m)
def tb(name, m, ca, cz, ha, hz, d0, d1, r=.006, h=.004): part(name, slab(ca, cz, ha, hz, d0, d1, r, False), (-ca - ha - .01, 3.98, cz - hz - .01), (ca + ha + .01, 4.27, cz + hz + .01), h, m)
for i, z in enumerate((.548, .570, .592, .614, .636)): nb(f'Slat {i}', BLACK, 0, z, .318, .0045, .012, .05, .003)
nb('Lamp back', REFL, .492, .592, .148, .052, .058, .066); nb('Lamp divider', BLACK, .492, .592, .006, .054, .012, .062, .002)
for i, c in enumerate((.416, .568)): nb(f'Lamp rim {i}', REFL, c, .592, .062, .046, .046, .056, .012); nb(f'Lamp {i}', LAMP, c, .592, .046, .034, .040, .047, .014)
nb('Lamp glass', LENS, .492, .592, .150, .055, .010, .014, .010); nb('Amber front', AMB, .694, .592, .046, .054, .008, .022)
def fogs(X, U, Z): A = np.abs(X); s = U - fb(A, Z); r = np.hypot(A - .630, Z - .335) - .036; return S.imax(r, np.abs(s - .035) - .018, .006)
FOG = mat('Fog', '#ffd23c', .06, coat=1, ecol='#ffc02a'); part('Fogs', fogs, (-.70, -.05, .28), (.70, .20, .39), .004, FOG)
def mesh_in(X, U, Z): A = np.abs(X); s = U - fb(A, Z); q = np.minimum(np.abs(((A * 1.0 + Z * 1.0) / .026) % 1 - .5), np.abs(((A - Z) / .026) % 1 - .5)) * .026 - .0028; return np.maximum(np.maximum(q, np.abs(s - .055) - .003), rect(A, Z, 0, .335, .480, .052, .02))
v, t, n = mesh(mesh_in, (-.49, -.05, .28), (.49, .14, .39), .0028); obj('Intake mesh', v, t, n, BLACK)
tb('Tail panel', BLACK, 0, .748, .720, .078, .022, .034); tb('Tail red', RED, .520, .748, .186, .062, .004, .020, .010); tb('Tail bar', RED2, .520, .768, .172, .016, -.001, .004, .006); tb('Tail amber', AMB, .604, .718, .082, .018, -.001, .004, .006); tb('Tail reverse', WHT, .420, .718, .078, .018, -.001, .004, .006); tb('Garnish', PLAIN2, 0, .748, .318, .058, .006, .020)
def text(s, size, loc, rot, m, font=None, ex=.0015, align='CENTER'):
    c = bpy.data.curves.new(s, 'FONT'); c.body = s; c.size = size; c.extrude = ex; c.align_x = align; c.align_y = 'CENTER'
    if font: c.font = bpy.data.fonts.load(font)
    o = link(bpy.data.objects.new('T ' + s, c)); o.location = Vector(loc) + Vector(OFF); o.rotation_euler = rot; o.data.materials.append(m); return o
FT = os.environ.get('FONT'); text('GROOVE', .066, (0, float(tail(0., .748)) - .004, .748), (math.pi / 2, 0, math.pi), CHR, FT)
def box(name, m, lo, hi, r=.006, parent=root, seg=3):
    import bmesh; b = bmesh.new(); bmesh.ops.create_cube(b, size=1); lo, hi = np.array(lo, float), np.array(hi, float)
    for q in b.verts: q.co = Vector((lo + hi) / 2 + np.array(q.co) * (hi - lo))
    bmesh.ops.bevel(b, geom=b.edges[:] + b.verts[:], offset=min(r, (hi - lo).min() * .49), segments=seg, profile=.5, affect='EDGES'); me = bpy.data.meshes.new(name); b.to_mesh(me); b.free(); me.transform(Matrix.Translation(Vector(OFF))); me.materials.append(m)
    for q in me.polygons: q.use_smooth = True
    o = link(bpy.data.objects.new(name, me), parent); return o
yr = float(tail(0., .5)) + .034; box('Plate rear', PLATE, (-.165, yr, .372), (.165, yr + .004, .537), .002); text('湾岸 · 86', .072, (0, yr + .006, .455), (math.pi / 2, 0, math.pi), PLTXT, FT)
yf = float(fb(0., .43)); box('Plate front', PLATE, (-.165, yf - .012, .395), (.165, yf - .006, .505), .002); text('湾岸 · 86', .066, (0, yf - .014, .450), (math.pi / 2, 0, 0), PLTXT, FT)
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
        a = np.arctan2(U, Z); k = 2 * np.pi / 8; a = (a + k / 2) % k - k / 2; rr = np.hypot(U, Z); y = rr * np.sin(a); x0 = face - .034 * np.clip(1 - rr / (r - .03), 0, 1) ** 1.6 + .012 * np.exp(-(rr / .05) ** 4); th = .0165 + .010 * np.abs(rr / .18 - .55) ** 1.5 * 2; d = S.imax(np.abs(y) - th, np.abs(X - x0 + .014) - .015, .006); d = S.imin(d, S.imax(rr - .056, np.abs(X - x0 + .014) - .019, .006), .016); d = S.imin(d, S.imax(np.abs(rr - r + .034) - .010, np.abs(X - face + .012) - .014, .005), .014); d = np.maximum(d, rr - r + .022)
        for i in range(4): b = i * np.pi / 2 + .39; d = S.cut(d, np.maximum(np.hypot(U - .036 * np.sin(b), Z - .036 * np.cos(b)) - .0085, x0 - X - .012), .002)
        return S.cut(d, np.maximum(rr - .020, x0 - X - .006), .002)
    v, t, n = mesh(sp, (face - .08, -r, -r), (face + .03, r, r), .0032); obj(name + ' spokes', v, t, n, RIM, parent=e, world=True)
    lathe(name + ' disc', [(face - .075, .165), (face - .055, .165), (face - .055, .06), (face - .075, .06)], DISC, 96, e); lathe(name + ' cap', [(face - .012, 0.0005), (face - .012, .018), (face - .005, .016), (face - .004, .0005)], CHR, 32, e, False)
    import bmesh
    for i in range(4): b = i * math.pi / 2 + .39; o = lathe(f'{name} nut {i}', [(face - .03, .0005), (face - .03, .0062), (face - .010, .0055), (face - .009, .0005)], CHR, 6, e, False); o.location = (0, .036 * math.sin(b), .036 * math.cos(b))
    return e
RIM = mat('Rim', '#c9a24a', .24, 1, .3); CAL = mat('Caliper', '#b5121b', .35, 0, 1)
for nm, u, x, w, off in (('F', WF, .775, .195, .030), ('R', WR, .775, .215, .048)):
    for sgn in (1, -1): e = wheel(f'Wheel_{nm}{"R" if sgn < 0 else "L"}', w, off); e.location = (x * sgn, u + OFF[1], WZ); e.rotation_euler = (0, 0, 0 if sgn > 0 else math.pi); 
print('wheels', round(time.time() - t0, 1), flush=True)
# ---- fittings
def mirrors(X, U, Z): A = np.abs(X); d = S.imax(rect(A, Z, .885, .975, .085, .058, .022), np.abs(U - 1.455 - .10 * (A - .885)) - .050 + .30 * np.clip(1.455 - U, 0, .1), .022); arm = np.hypot((U - 1.46) * .8, Z - .932 - .10 * (A - .74)) - .017; arm = np.maximum(arm, np.maximum(A - .84, .72 - A)); d = S.imin(d, arm, .012); return S.cut(d, np.maximum(rect(A, Z, .885, .975, .074, .047, .016), 1.490 - U), .003)
part('Mirrors', mirrors, (-.99, 1.35, .88), (.99, 1.56, 1.05), .005, PLAIN2); 
def mglass(X, U, Z): A = np.abs(X); return np.maximum(rect(A, Z, .885, .975, .073, .046, .015), np.abs(U - 1.494) - .002)
part('Mirror glass', mglass, (-.98, 1.48, .92), (.98, 1.51, 1.03), .004, mat('Mirror', '#ffffff', .0, 1))
def handles(X, U, Z): A = np.abs(X); return S.imax(rect(U, Z, 2.255, .800, .058, .0085, .008), np.abs(A - side(U, Z) + .001) - .0045, .003)
part('Handles', handles, (-.86, 2.18, .78), (.86, 2.33, .82), .003, BLACK)
def rubstrip(X, U, Z): A = np.abs(X); d = S.imax(np.abs(Z - .500) - .014, np.abs(A - side(U, Z)) - .008, .004); return np.maximum(np.maximum(d, np.maximum(RA + .10 - rw(U, Z, WF), RA + .10 - rw(U, Z, WR))), np.maximum(WF - U, U - WR))
part('Rub strip', rubstrip, (-.86, 1.2, .47), (.86, 2.9, .53), .004, BLACK)
def bolts(X, U, Z):
    A = np.abs(X); d = np.full(np.shape(X * U * Z), 9., F)
    for c, w in ((WF, .893), (WR, .905)):
        for a in (-68, -40, -13, 13, 40, 68): uu, zz = c + (RA + .058) * math.sin(math.radians(a)), WZ + (RA + .058) * math.cos(math.radians(a)); d = np.minimum(d, np.sqrt((U - uu) ** 2 + (Z - zz) ** 2 + ((A - (w - .062 * (.058 / .085) ** 1.7)) * 1.6) ** 2) - .0078)
    return d
part('Bolts', bolts, (-.92, .3, .35), (.92, 3.7, .76), .0035, DISC)
def wipers(X, U, Z):
    d = np.full(np.shape(X * U * Z), 9., F); sc_ = np.abs(screen(np.abs(X), U, Z) - .013) - .005
    for x0, x1, z1 in ((-.02, .56, .955), (-.60, -.06, .955)): t = np.clip((X - x0) / (x1 - x0), 0, 1); d = np.minimum(d, np.hypot(np.abs(Z - (.918 + (z1 - .918) * t)) , np.maximum(np.maximum(x0 - X, X - x1), 0)) - .0055)
    return np.maximum(d, sc_)
part('Wipers', wipers, (-.65, 1.2, .89), (.60, 1.5, .98), .0035, BLACK)
def pipe(name, x, y0, y1, z, r, m=CHR): e = bpy.data.objects.new(name, None); link(e); o = lathe(name + ' p', [(0, r), (y1 - y0, r), (y1 - y0, r - .004), (0.02, r - .004)], m, 48, e); e.rotation_euler = (0, 0, math.pi / 2); e.location = Vector((x, y0, z)) + Vector(OFF)
pipe('Exhaust', -.52, 4.0, 4.275, .262, .040); box('Exhaust box', DARK, (-.70, 3.75, .20), (-.36, 4.05, .32), .05)
# ---- cabin
box('Floor', DARK, (-.70, 1.35, .28), (.70, 3.6, .32)); box('Dash', DARK, (-.70, 1.36, .70), (.70, 1.70, .875), .05); box('Shelf', DARK, (-.60, 3.05, .84), (.60, 3.70, .87), .02); box('Cluster', DASH, (.24, 1.695, .80), (.50, 1.703, .85), .002); box('Firewall', DARK, (-.72, 1.34, .3), (.72, 1.38, .85)); box('Rear wall', DARK, (-.62, 2.95, .3), (.62, 3.02, .84))
for x in (-.36, .36):
    c = box('Seat', SEAT, (x - .24, 1.98, .36), (x + .24, 2.45, .50), .05); b = box('Back', SEAT, (x - .23, 2.38, .44), (x + .23, 2.50, 1.02), .05); box('Back stripe', SEATR, (x - .10, 2.372, .50), (x + .10, 2.39, .98), .006); box('Head', SEAT, (x - .13, 2.40, 1.00), (x + .13, 2.49, 1.15), .04)
bpy.ops.mesh.primitive_torus_add(major_radius=.17, minor_radius=.014, major_segments=48, minor_segments=12, location=(.36, 1.80 + OFF[1], .80), rotation=(math.radians(68), 0, 0)); o = bpy.context.object; [c.objects.unlink(o) for c in o.users_collection]; link(o); o.data.materials.append(BLACK); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; o.name = 'Wheel steering'
root.location.z = .312 - WZ
bpy.ops.wm.save_as_mainfile(filepath=HERE + '/car.blend'); print('saved', round(time.time() - t0, 1))
