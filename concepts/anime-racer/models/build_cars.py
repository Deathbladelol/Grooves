"""Builds a Groove Line car in Blender: python build_cars.py <a name from specs/>   (bpy 5.1, or blender -b -P build_cars.py -- hayate)
Design space matches car.js: x forward, y up, z to the car's right. Blender: the car faces -Y, Z up."""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); KEY = sys.argv[-1]
p = json.load(open(f'{HERE}/specs/{KEY}.json')); SX = p.get('sx', 1); SZ = .95 if SX != 1 else 1; ROUND = bool(p.get('round')); FX, RX, HW = p['fx'], p['rx'], p['hw']
bpy.ops.wm.read_factory_settings(use_empty=True); scn = bpy.context.scene
P = lambda x, y, z: Vector((-z * SZ, -x * SX, y)); inv = lambda v: (-v.y / SX, v.z, -v.x / SZ)
clamp = lambda x: max(0, min(1, x))
def sm(a, b, x): x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x)
def curve(pts):
    def f(x):
        if x <= pts[0][0]: return pts[0][1]
        for (a, b), (c, d) in zip(pts, pts[1:]):
            if x <= c: t = (x - a) / (c - a); return b + (d - b) * (t * t * (3 - 2 * t) * .5 + t * .5)
        return pts[-1][1]
    return f
top, cab = curve(p['top']), curve(p['cab'])
lin = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))

# ---------- materials (plain PBR here; toon.py swaps in the anime look)
def mat(name, col, rough=.5, metal=0, glow=0, img=None, alpha=1):
    m = bpy.data.materials.new(f'{name}'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c = (*lin(col), 1); m['hex'] = col; m['kind'] = name
    b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; m.diffuse_color = c
    if glow: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = glow
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'; m.diffuse_color[3] = alpha
    if img:
        for f, s in (('livery', 'Base Color'), ('glow', 'Emission Color')):
            t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.name = f; t.image = bpy.data.images.load(f'{HERE}/textures/{KEY}_{f}.png'); m.node_tree.links.new(t.outputs[0], b.inputs[s])
        b.inputs['Emission Strength'].default_value = 1
    return m
M = dict(paint=mat('Livery', p['a'], .25, img=1), main=mat('Paint main', p['a'], .25), acc=mat('Paint accent', p['b'], .25), trim=mat('Trim', p['c'], .7), inner=mat('Interior', '#1b1a28', .9), glass=mat('Glass', '#2a3550', .05, alpha=.42),
         tyre=mat('Tyre', '#1c1c28', .9), rim=mat('Rim', p['rim'], .3, .4), hub=mat('Barrel', '#101018', .8), disc=mat('Brake disc', '#9aa0b8', .35, .8), cal=mat('Caliper', p['b'] if KEY != 'mame' else '#e8203a', .4), metal=mat('Metal', '#c9ccd8', .25, .8), lamp=mat('Lamp', '#fff3b0', .4, glow=2), seat=mat('Seat', p['b'], .8), belt=mat('Harness', '#e8203a' if KEY != 'hayate' else '#2f6bff', .8))

# ---------- mesh helpers
def obj(name, verts, faces, m, bevel=0, seg=2, smooth=35, conv=True):
    me = bpy.data.meshes.new(name); me.from_pydata([P(*v) if conv else v for v in verts], [], faces); o = bpy.data.objects.new(name, me); scn.collection.objects.link(o); me.materials.append(M[m])
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    if bevel: k = o.modifiers.new('b', 'BEVEL'); k.width = bevel; k.segments = seg; k.limit_method = 'ANGLE'; apply(o)
    if smooth: shade(o, smooth)
    return o
def pick(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply(o):
    pick(o)
    for k in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=k.name)
def shade(o, a=35): pick(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(a))
def boolean(o, cutter, op='DIFFERENCE', keep=False, own=False):
    k = o.modifiers.new('c', 'BOOLEAN'); k.object = cutter; k.operation = op; k.solver = 'EXACT'; k.material_mode = 'TRANSFER'; k.use_self = own; apply(o)
    if not keep: bpy.data.objects.remove(cutter)
def join(name, os_): pick(os_[0]); [o.select_set(True) for o in os_]; bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = name; return o
def loft(name, rows, m):
    F = [r + [(x, y, -z) for x, y, z in reversed(r[:-1])] for r in rows]; n, k = len(rows[0]), len(F[0]); V = [v for r in F for v in r]; Q = []
    for i in range(len(F) - 1): Q += [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for j in range(k)]
    for i in (0, len(F) - 1):
        for j in range(n - 1): a, b, c, d = i * k + j, i * k + j + 1, i * k + k - 1 - j, i * k + k - 2 - j; Q.append((a, b, d, c) if b != d else (a, b, c))
    return obj(name, V, Q, m, smooth=0)
def prism(poly, axis, lo, hi, m='trim', name='cut', **k): # poly in the plane normal to axis: z->(x,y) y->(x,z) x->(z,y)
    f = {'z': lambda a, b, t: (a, b, t), 'y': lambda a, b, t: (a, t, b), 'x': lambda a, b, t: (t, b, a)}[axis]; n = len(poly)
    return obj(name, [f(*q, lo) for q in poly] + [f(*q, hi) for q in poly], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, **{'smooth': 0, **k})
def box(sx, sy, sz, x, y, z, m, rz=0, ry=0, bevel=.008, name='box'):
    R = Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rz, 3, 'Z'); V = [R @ Vector((a * sx / 2, b * sy / 2, c * sz / 2)) + Vector((x, y, z)) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    return obj(name, V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bevel=bevel)
def lathe(prof, n, m, name, close=True, side=1): # profile (radius, offset along axle), built around the axle at the origin in Blender space (axle = X)
    V = [(-side * w, r * math.cos(a), r * math.sin(a)) for i in range(n) for a in [2 * math.pi * i / n] for r, w in prof]; k = len(prof)
    return obj(name, V, [(i * k + j, i * k + (j + 1) % k, ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j) for i in range(n) for j in range(k if close else k - 1)], m, conv=False, smooth=32)
def tube(pts, r, m, name='tube', n=10): # simple swept pipe in design space
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 3; c.use_fill_caps = True; s = c.splines.new('POLY'); s.points.add(len(pts) - 1)
    for q, v in zip(s.points, pts): q.co = (*P(*v), 1)
    o = bpy.data.objects.new(name, c); scn.collection.objects.link(o); pick(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; o.data.materials.clear(); o.data.materials.append(M[m]); shade(o, 50); return o
def ring(rx, ry, x, y, z, r, m, tilt=0, n=28): return tube([(x + rx * math.sin(a) * math.sin(tilt), y + ry * math.sin(a) * math.cos(tilt), z + rx * math.cos(a)) for a in [2 * math.pi * i / n for i in range(n + 1)]], r, m)
def cyl(r, l, x, y, z, m, rz=0, r2=None, hollow=0): # axis along x
    n = 28; r2 = r2 or r; R = Matrix.Rotation(rz, 3, 'Z'); prof = [(r, -l / 2), (r2, l / 2)] + ([(r2 - hollow, l / 2), (r - hollow, -l / 2)] if hollow else [])
    k = len(prof); V = [R @ Vector((w, q * math.cos(a) / 1, q * math.sin(a))) + Vector((x, y, z)) for i in range(n) for a in [2 * math.pi * i / n] for q, w in prof]
    F = [(i * k + j, i * k + (j + 1) % k, ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j) for i in range(n) for j in range(k if hollow else k - 1)]
    if not hollow: F += [tuple(i * k for i in range(n)), tuple(i * k + 1 for i in range(n))]
    return obj('cyl', V, F, m, smooth=40)

# ---------- body shell
def bump(x): return math.exp(-((x - FX) / .62) ** 2) + 1.15 * math.exp(-((x - RX) / .64) ** 2)
rows = []
for i in range(73):
    x = -2.15 + 4.35 * i / 72; f, r = sm(1.55, 2.2, x), sm(-1.75, -2.15, x); t, bp = top(x), bump(x); w = HW + .085 * bp - .2 * f ** 2.2 - .1 * r * r; ws = .03 * (1 - min(1, bp)); yb = .19 + .05 * r; sh = t - .035 + .045 * min(1, bp)
    y1 = yb + .06; sp = sh - y1; y2 = min(.40, y1 + sp * .33); y3 = min(.56, y1 + sp * .56); y4 = max(sh - .16, y1 + sp * .72); lean = lambda y: x - f * .34 * max(0, y - .42) + r * .22 * max(0, .5 - y)
    pr = [(w - .05, yb), (w, y1), (w - ws * .6, y2), (w - ws, y3), (w - .008, y4), (w - .035, sh - .05), (w - .085, sh), (w - .17, t + .012), (w * .45, t + .03), (0, t + .038)]; row = []
    for (z0, a), (z1, b) in zip(pr, pr[1:]): row += [(lean(a + (b - a) * u), a + (b - a) * u, z0 + (z1 - z0) * u) for u in (0, .5)]
    rows.append(row + [(lean(pr[-1][1]), pr[-1][1], 0)])
hull = loft('Body', rows, 'paint'); hull.data.materials.append(M['inner'])
AR = .392
for wx in (FX, RX):
    for s in (-1, 1): poly = [(wx + AR / SX * math.cos(a), .33 + AR * math.sin(a)) for a in [2 * math.pi * i / 56 for i in range(56)]]; boolean(hull, prism(poly, 'z', s * .50, s * 1.3, 'inner'))
x0, x1 = p['cab'][0][0], p['cab'][-1][0]; rh = max(v[1] for v in p['cab'])
c0, c1 = (x0 + .16 if ROUND else x0 + .42), x1 - .34
boolean(hull, prism([(c0, -.60), (c1, -.60), (c1, .60), (c0, .60)], 'y', .34, 1.4, 'inner'))
def cabin(d, lo, m):
    R, a, b = [], x0 + d * 1.6, x1 - d * 3
    for i in range(49):
        x = a + (b - a) * i / 48; h = cab(x) - d * 1.25; bw = HW - .1 - .10 * sm(-.9, -1.9, x) - .06 * sm(.4, 1.1, x); tw = bw + (p['roofW'] - bw) * max(0, (cab(x) - .9) / (rh - .9)) - d; bw -= d; row = []
        row += [(x, lo + (h - .035 - lo) * j / 5, bw + (tw + .015 - bw) * j / 5) for j in range(6)] + [(x, h - .008, tw - .03)] + [(x, h + .02 * (j / 5) * (2 - j / 5), (tw - .06) * (1 - j / 5)) for j in range(1, 6)]; R.append(row)
    return loft('Cabin', R, m)
belt = max(p['cab'][0][1], p['cab'][-1][1]) + .035; ws0, ws1 = x1, p['cab'][-2][0]
def win(a, b):
    q = [(x, cab(x) - .09) for x in [x0 + (x1 - x0) * i / 40 for i in range(41)] if a < x < b]; q = [v for v in q if v[1] > belt + .04]
    return [(q[0][0] - .05, belt + .02)] + q + [(min(q[-1][0] + .07, x1 - .12), belt + .02)]
def panes():
    out = []; bp = -.55 if ROUND else -.62
    for s in (-1, 1): out += [prism(win(a, b), 'z', s * .3, s * 1.2) for a, b in ((x0 + .22, bp - .03), (bp + .05, x1 - .12))]
    out.append(prism([(ws0 - .09, -.66), (ws0 - .09, .66), (ws1 + .21, .53), (ws1 + .21, -.53)], 'y', .5, 1.8))
    if ROUND: out.append(prism([(-.58, 1.05), (.58, 1.05), (.50, 1.37), (-.50, 1.37)], 'x', x0 - .3, x0 + .55))
    else: rw = p['cab'][2][0]; out.append(prism([(x0 + .16, -.60), (x0 + .16, .60), (rw - .04, .47), (rw - .04, -.47)], 'y', .5, 1.8))
    return join('cut', out)
shell = cabin(0, .80, 'paint'); boolean(shell, cabin(.032, .60, 'inner')); boolean(shell, panes(), own=True)
glass = cabin(.006, .80, 'glass'); boolean(glass, cabin(.016, .60, 'glass')); boolean(glass, panes(), 'INTERSECT', own=True); glass.name = glass.data.name = 'Glass'; shade(glass, 40)
glass.data.materials.clear(); glass.data.materials.append(M['glass'])
for o in (hull, shell): # planar livery UVs, same layout as the browser shader
    me = o.data; uv = me.uv_layers.new(name='UVMap')
    for f in me.polygons:
        n = f.normal; nx, ny, nz = -n.y, n.z, -n.x; ax, ay, az = abs(nx), abs(ny), abs(nz); mode = 'side' if az > max(ax * .8, ay * .75) else 'end' if ax > ny else 'top'; c = inv(f.center)
        for l in f.loop_indices:
            x, y, z = inv(me.vertices[me.loops[l].vertex_index].co); u = (x + 2.3) * 700
            q = (u, (1.35 - y) * 700 + (0 if c[2] > 0 else 945)) if mode == 'side' else ((1 - z) * 700 if nx > 0 else 1610 + (1 + z) * 700, 3290 + (1.3 - y) * 700) if mode == 'end' else (u, 1890 + (z + 1) * 700)
            uv.data[l].uv = (q[0] / 3220, 1 - q[1] / 4200)
    shade(o, 32)
parts = [hull, shell]

# ---------- bodywork
B = []
def arc(cx, r, s, a0, a1, n): return [(cx + r / SX * math.cos(a0 + (a1 - a0) * i / n), .33 + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
for s in (-1, 1):
    for wx in (FX, RX):
        c = 'acc' if p['stripe'] == 'slash' and wx < 0 else 'trim' if p['stripe'] == 'check' else 'main'; z = s * (HW + .02); o_ = arc(wx, .432, s, -.12, math.pi + .12, 36); i_ = arc(wx, .378, s, -.12, math.pi + .12, 36); n = len(o_)
        zs = lambda t: s * (HW - .03 + .135 * t); V = [(x, y, zs(t)) for t in (0, 1) for x, y in o_] + [(x, y, zs(t)) for t in (0, 1) for x, y in i_]; F = []
        for k in range(n - 1): F += [(k, k + 1, n + k + 1, n + k), (2 * n + k, 3 * n + k, 3 * n + k + 1, 2 * n + k + 1), (n + k, n + k + 1, 3 * n + k + 1, 3 * n + k), (k, 2 * n + k, 2 * n + k + 1, k + 1)]
        F += [(0, n, 3 * n, 2 * n), (n - 1, 3 * n - 1, 4 * n - 1, 2 * n - 1)]; B.append(obj('Flare', V, F, c, bevel=.014, seg=3))
    B += [box(1.74, .07, .11, 0, .205, s * .87, 'trim'), box(.17, .012, .17, 1.96, .37, s * .80, 'trim', rz=.3, bevel=.003), box(.14, .022, .02, -.33, .782, s * (HW + .012), 'trim', bevel=.006)]
    mx, my, mz = x1 - .30, p['cab'][-1][1] + .10, s * (HW + .07); V, F = [], []
    for i in range(9):
        for j in range(18): a, b = math.pi * i / 8, 2 * math.pi * j / 18; V.append((mx + .078 * math.sin(a) * math.cos(b) + (.03 if math.cos(b) < 0 else 0) * math.sin(a), my + .062 * math.sin(a) * math.sin(b), mz + .115 * math.cos(a)))
    F = [(i * 18 + j, i * 18 + (j + 1) % 18, (i + 1) * 18 + (j + 1) % 18, (i + 1) * 18 + j) for i in range(8) for j in range(18)]; B.append(obj('Mirror', V, F, 'acc' if KEY == 'yurei' else 'main'))
    B += [box(.008, .075, .16, mx - .052, my, mz, 'metal', bevel=.003), box(.05, .03, .18, mx - .01, my - .055, s * (HW - .03), 'trim'), cyl(.062, .24, -2.13, .27, s * .5, 'metal', r2=.058, hollow=.008), cyl(.016, .012, 1.55, top(1.55) + .034, s * .5, 'metal', rz=math.pi / 2)]
B += [box(.5, .028, 1.64, 2.02, .175, 0, 'trim'), box(.4, .04, 1.36, -2.02, .22, 0, 'trim', rz=-.2)] + [box(.36, .12, .016, -2.03, .20, i * .22, 'trim', bevel=.003) for i in range(-2, 3)]
for z0, z1 in ((.10, .52), (-.46, -.04)): B.append(tube([(ws0 + .01, cab(ws0) + .03, z0), (ws0 - .13, cab(ws0 - .13) + .032, z1)], .008, 'trim'))
B.append(ring(.045, .045, 2.23, .30, .20, .011, 'cal')); ty = top(-2.1)
W0 = len(B) # the factory wing is its own object, so the game can swap it
if p['wing'] == 'gt':
    foil = [(-.17, .02), (-.08, .045), (.04, .04), (.17, -.01), (.05, .005), (-.08, .012)]; B.append(prism([(x - 1.98, y + ty + .35) for x, y in foil], 'z', -.86, .86, 'acc', 'Wing', smooth=50)); B.append(box(.03, .05, 1.72, -2.16, ty + .395, 0, 'trim'))
    for s in (-1, 1): B += [box(.42, .2, .02, -1.98, ty + .34, s * .87, 'trim', bevel=.006), prism([(-2.0, ty - .02), (-1.84, ty - .02), (-1.90, ty + .36), (-2.0, ty + .36)], 'z', s * .42 - .012, s * .42 + .012, 'trim', 'Stand')]
if p['wing'] == 'duck': B += [prism([(-1.86, ty - .02), (-2.16, ty - .06), (-2.27, ty + .17), (-2.23, ty + .18), (-2.05, ty + .05)], 'z', -.74, .74, 'main', 'Ducktail', bevel=.01, smooth=40), box(.03, .02, 1.48, -2.25, ty + .183, 0, 'acc')]
if p['wing'] == 'lip': B.append(prism([(-1.92, ty - .01), (-2.17, ty - .05), (-2.22, ty + .075), (-2.05, ty + .035)], 'z', -.68, .68, 'acc', 'Lip', bevel=.008, smooth=40))
W1 = len(B)
if p['wing'] == 'roof':
    B += [prism([(-1.80, 1.45), (-2.30, 1.40), (-2.31, 1.435), (-1.80, 1.485)], 'z', -.58, .58, 'acc', 'Roof wing', bevel=.008)] + [box(.3, .1, .02, -2.12, 1.40, s * .58, 'trim', bevel=.004) for s in (-1, 1)]; W1 = len(B)
    for s in (-1, 1): B += [cyl(.098, .09, .36, 1.45, s * .26, 'trim', rz=.12), cyl(.08, .02, .413, 1.456, s * .26, 'lamp', rz=.12)]
    B.append(tube([(.33, 1.36, -.42), (.33, 1.36, .42)], .014, 'trim'))
else: B.append(prism([(-1.0, rh - .10), (-.86, rh - .10), (-.98, rh + .06), (-1.03, rh + .05)], 'z', -.008, .008, 'trim', 'Fin'))
wing = join('Spoiler_0', B[W0:W1]); B[W0:W1] = []; parts += B

# ---------- interior (right-hand drive)
I = [box(.22, .20, 1.16, c1 - .10, .80 if not ROUND else .86, 0, 'inner', bevel=.05), box(.7, .13, .2, c1 - .55, .42, 0, 'inner', bevel=.03), tube([(c1 - .42, .5, .02), (c1 - .45, .68, .02)], .011, 'metal'), cyl(.028, .05, c1 - .45, .69, .02, 'seat', rz=1.57)]
yw = .80 if not ROUND else .88; sx_ = c1 - .92
I += [ring(.15, .15, c1 - .32, yw, .32, .016, 'trim', tilt=-.35), tube([(c1 - .32, yw, .32), (c1 - .14, yw - .05, .32)], .02, 'trim'), tube([(c1 - .32, yw, .18), (c1 - .32, yw, .46)], .012, 'metal')]
dy = .06 if ROUND else 0
for z in (-.32, .32):
    I += [box(.46, .14, .44, sx_ + .1, .44 + dy, z, 'seat', bevel=.05), box(.13, .50, .42, sx_ - .16, .72 + dy, z, 'seat', rz=.22, bevel=.05), box(.10, .15, .22, sx_ - .235, 1.0 + dy, z, 'seat', rz=.22, bevel=.035)]
    I += [box(.05, .3, .07, sx_ - .16, .72 + dy, z + s * .19, 'trim', rz=.22, bevel=.02) for s in (-1, 1)] + [tube([(sx_ - .13, .92 + dy, z + s * .09), (sx_ - .055, .72 + dy, z + s * .09), (sx_ - .01, .54 + dy, z + s * .06)], .013, 'belt') for s in (-1, 1)]
hx = sx_ - .34; ht = cab(hx) - .075
I += [tube([(hx, .36, -.55), (hx, .92, -.55), (hx, ht, -.42), (hx, ht, .42), (hx, .92, .55), (hx, .36, .55)], .02, 'acc' if KEY != 'hayate' else 'metal'), tube([(hx, .92, -.55), (hx, .5, .55)], .016, 'acc' if KEY != 'hayate' else 'metal')]
interior = join('Interior', I); body = join('Body', parts)

# ---------- wheels: origin on the axle, so a game can steer the pivot and spin the wheel
def wheel(tag, wx, s, front):
    w, g = .25, []; h = w / 2
    prof = [(.232, -h), (.262, -h - .006), (.30, -h), (.322, -h + .022), (.33, -h + .045)]
    for c in (-.055, 0, .055): prof += [(.33, c - .009), (.320, c - .006), (.320, c + .006), (.33, c + .009)]
    prof += [(.33, h - .045), (.322, h - .022), (.30, h), (.262, h + .006), (.232, h)]
    g += [lathe(prof, 56, 'tyre', 'Tyre', side=s), lathe([(.236, h - .012), (.246, h + .004), (.236, h + .012), (.222, h + .006), (.214, h - .03), (.224, h - .03)], 56, 'rim', 'Lip', side=s), lathe([(.234, -h), (.234, h - .02), (.216, h - .03), (.212, -h + .02), (.02, -h + .03), (.02, -h + .02), (.216, -h)], 48, 'hub', 'Barrel', side=s)]
    g += [lathe([(.165, 0), (.165, .022), (.075, .022), (.075, 0)], 48, 'disc', 'Disc', side=s)]
    n = p.get('spokes') or {'hayate': 6, 'yurei': 10, 'mame': 8}[KEY]; wd = p.get('spokeW') or {'hayate': (.030, .019), 'yurei': (.013, .011), 'mame': (.021, .015)}[KEY]
    for i in range(n):
        a = 2 * math.pi * i / n; V = []
        for r, hw, d0, d1 in ((.03, wd[0] * 1.15, h - .055, h - .012), (.12, wd[0], h - .05, h - .020), (.222, wd[1], h - .035, h - .004)):
            for q, d in ((-hw, d0), (hw, d0), (hw, d1), (-hw, d1)): tw = a + p.get('twist', .12 if KEY == 'yurei' else 0) * r * 6; V.append((-s * d, r * math.cos(tw) - q * math.sin(tw), r * math.sin(tw) + q * math.cos(tw)))
        F = [(0, 1, 2, 3), (8, 11, 10, 9)] + [(k * 4 + j, k * 4 + (j + 1) % 4, k * 4 + 4 + (j + 1) % 4, k * 4 + 4 + j) for k in (0, 1) for j in range(4)]; g.append(obj('Spoke', V, F, 'rim', bevel=.004, conv=False))
    g.append(lathe([(.0005, h - .008), (.034, h - .008), (.040, h - .016), (.044, h - .05), (.0005, h - .05)], 24, 'rim', 'Hub', side=s))
    for i in range(5):
        a = 2 * math.pi * (i + .5) / 5; o = lathe([(.0005, h - .004), (.0065, h - .004), (.0075, h - .02), (.0005, h - .02)], 6, 'metal', 'Nut', side=s)
        o.data.transform(Matrix.Translation((0, .024 * math.cos(a), .024 * math.sin(a)))); g.append(o)
    spin = join(f'Wheel_{tag}', g); piv = bpy.data.objects.new(f'Steer_{tag}' if front else f'Hub_{tag}', None); piv.empty_display_size = .2; scn.collection.objects.link(piv); piv.location = P(wx, .33, s * (HW - .062))
    a0 = .5 if front else math.pi - .5; k = 9; V = [(-s * d, -(r * math.cos(t)), r * math.sin(t)) for d in (-.03, .045) for r in (.10, .185) for t in [a0 - .42 + .84 * i / (k - 1) for i in range(k)]]
    F = [(i + b, i + 1 + b, i + 1 + b + k, i + b + k) for b in (0, 2 * k) for i in range(k - 1)] + [(i + b, i + 1 + b, i + 1 + b + 2 * k, i + b + 2 * k) for b in (0, k) for i in range(k - 1)] + [(0, k, 3 * k, 2 * k), (k - 1, 2 * k - 1, 4 * k - 1, 3 * k - 1)]
    cal = obj(f'Caliper_{tag}', V, F, 'cal', bevel=.008, conv=False); spin.parent = cal.parent = piv; return piv
root = bpy.data.objects.new(p['name'].title(), None); root.empty_display_type = 'ARROWS'; scn.collection.objects.link(root)
piv = [wheel(t, wx, s, f) for t, wx, s, f in (('FL', FX, -1, 1), ('FR', FX, 1, 1), ('RL', RX, -1, 0), ('RR', RX, 1, 0))]
for o in (body, wing, interior, glass, *piv): o.parent = root
root['num'] = p['num']; scn.unit_settings.system = 'METRIC'
bpy.ops.object.select_all(action='DESELECT')
bad = 0
for o in (body, glass, interior): b = bmesh.new(); b.from_mesh(o.data); e = sum(not x.is_manifold for x in b.edges); b.free(); print(o.name, len(o.data.polygons), 'faces', e, 'open edges', [round(v, 2) for v in o.dimensions])
dg = bpy.context.evaluated_depsgraph_get(); print('triangles', sum(sum(len(f.vertices) - 2 for f in o.data.polygons) for o in scn.objects if o.type == 'MESH'))
bpy.ops.export_scene.gltf(filepath=f'{HERE}/{KEY}.glb', export_format='GLB', export_image_format='AUTO', export_yup=True)
# ---------- shop parts, fitted to this body: four spoilers, three body kits, a number plate and neon tubes
M['neon'] = mat('Neon', '#22e6ff', .4, glow=2); M['plate'] = mat('Plate', '#ffffff', .6); extra = []
dx, dy_ = (-2.02, 1.455) if ROUND else (-2.0, top(-2.0) + .02); HWs = HW / .86
def stands(x, z, h, m='trim', t=.012): return [prism([(x - .07, dy_ - .05), (x + .10, dy_ - .05), (x + .04, dy_ + h), (x - .06, dy_ + h)], 'z', s * z - t, s * z + t, m, 'Stand') for s in (-1, 1)]
def foil_(x, y, c, w, m, thick=1): return prism([(x + a * c, y + b * thick) for a, b in ((-.5, .03), (-.25, .05), (.1, .04), (.5, -.02), (.15, 0), (-.25, .01))], 'z', -w, w, m, 'Foil', smooth=50)
extra.append(join('Spoiler_1', [prism([(dx + .12, dy_ - .03), (dx - .16, dy_ - .05), (dx - .21, dy_ + .07), (dx - .05, dy_ + .03)], 'z', -.66 * HWs, .66 * HWs, 'main', 'Lip', bevel=.008, smooth=40)]))
extra.append(join('Spoiler_2', [prism([(dx + .18, dy_ - .03), (dx - .16, dy_ - .06), (dx - .30, dy_ + .20), (dx - .26, dy_ + .215), (dx - .05, dy_ + .06)], 'z', -.72 * HWs, .72 * HWs, 'main', 'Duck', bevel=.01, smooth=40), box(.03, .02, 1.42 * HWs, dx - .28, dy_ + .215, 0, 'acc')]))
extra.append(join('Spoiler_3', [foil_(dx - .06, dy_ + .34, .34, .82 * HWs, 'acc'), box(.03, .04, 1.62 * HWs, dx - .22, dy_ + .385, 0, 'trim')] + stands(dx, .40, .35) + [box(.40, .18, .02, dx - .05, dy_ + .33, s * .83 * HWs, 'main', bevel=.006) for s in (-1, 1)]))
extra.append(join('Spoiler_4', [foil_(dx - .10, dy_ + .47, .40, .90 * HWs, 'main', 1.2), foil_(dx - .30, dy_ + .57, .18, .90 * HWs, 'acc')] + stands(dx, .46, .48, 'metal', .010) + [prism([(dx + .16, dy_ + .36), (dx - .42, dy_ + .34), (dx - .46, dy_ + .66), (dx - .30, dy_ + .68), (dx + .14, dy_ + .52)], 'z', s * .90 * HWs - .012, s * .90 * HWs + .012, 'trim', 'End') for s in (-1, 1)]))
nose = 2.2; fw = HW - .2 + .085 * bump(nose)
def lipf(out, drop, m, w): return prism([(nose - .5, -w - .10), (nose - .02, -w), (nose + out, -w * .72), (nose + out + .04, 0), (nose + out, w * .72), (nose - .02, w), (nose - .5, w + .10)], 'y', .13 - drop, .165 - drop, m, 'Splitter', bevel=.006)
def fins(n, h, m): return [prism([(-1.92, .16), (-2.26, .13), (-2.28, .13 + h), (-2.0, .15 + h)], 'z', (i - (n - 1) / 2) * .22 - .008, (i - (n - 1) / 2) * .22 + .008, m, 'Fin') for i in range(n)]
sill = lambda w, h, m: [box((FX - RX) - .92 / SX, h, w + .16, (FX + RX) / 2, .17, s * (HW + w / 2 - .03), m, bevel=.02) for s in (-1, 1)]
extra.append(join('Kit_1', [lipf(.05, 0, 'trim', fw + .02)] + sill(.05, .09, 'trim') + fins(4, .10, 'trim') + [box(.2, .035, 1.2, -2.14, .15, 0, 'trim')]))
def canard(s, x, y): return prism([(x - .02, 0), (x + .16, 0), (x + .02, s * .15), (x - .08, s * .13)], 'y', 0, .014, 'trim', 'Canard') 
cn = []
for s in (-1, 1):
    for y, x in ((.40, 1.80), (.54, 1.72)): o = canard(s, x, y); o.data.transform(Matrix.Translation(P(0, y, s * (HW + .085 * bump(x) - .2 * sm(1.55, 2.2, x) ** 2.2 - .05)))); cn.append(o)
extra.append(join('Kit_2', [lipf(.13, .012, 'acc', fw + .10)] + [tube([(nose - .06, .32, s * .5), (nose + .13, .155, s * .52)], .010, 'metal') for s in (-1, 1)] + cn + sill(.09, .07, 'acc') + fins(6, .17, 'trim') + [box(.30, .035, 1.5, -2.17, .13, 0, 'acc')]))
wide = []
for s in (-1, 1):
    for wx, g_ in ((FX, .075), (RX, .105)):
        o_ = arc(wx, .50, s, -.02, math.pi + .02, 26); i_ = arc(wx, .392, s, -.02, math.pi + .02, 26); n = len(o_); zi = s * (HW - .02); zo = s * (HW + .10 + g_); za = s * (HW + .02)
        V = [(x, y, za) for x, y in o_] + [(x, y, zo) for x, y in arc(wx, .432, s, -.02, math.pi + .02, 26)] + [(x, y, zo) for x, y in i_] + [(x, y, zi) for x, y in i_]
        F = [(j * n + k, j * n + k + 1, ((j + 1) % 4) * n + k + 1, ((j + 1) % 4) * n + k) for j in range(4) for k in range(n - 1)] + [(0, n, 2 * n, 3 * n), (n - 1, 4 * n - 1, 3 * n - 1, 2 * n - 1)]
        wide.append(obj('Wide', V, F, 'main', bevel=.01, seg=2)); wide += [cyl(.011, .02, wx + .468 / SX * math.cos(a), .33 + .468 * math.sin(a), s * (HW + .075 + g_ * .35), 'metal', rz=0) for a in (.35, .95, 1.57, 2.2, 2.8)]
extra.append(join('Kit_3', wide + [lipf(.10, .005, 'trim', fw + .12)] + sill(.14, .10, 'main') + fins(5, .14, 'trim') + [box(.26, .035, 1.4, -2.16, .14, 0, 'trim')]))
pl_ = obj('Plate', [(-2.172, .555, -.21), (-2.172, .555, .21), (-2.158, .415, .21), (-2.158, .415, -.21)], [(0, 1, 2, 3)], 'plate', smooth=0); u_ = pl_.data.uv_layers.new(name='UVMap')
for l in pl_.data.loops: x, y, z = inv(pl_.data.vertices[l.vertex_index].co); u_.data[l.index].uv = (z / .42 + .5, 1 if y > .5 else 0) # read from behind the car
extra.append(pl_); extra.append(join('Neon', [box(FX - RX - .9, .03, .03, (FX + RX) / 2, .125, s * (HW - .08), 'neon', bevel=.004) for s in (-1, 1)] + [box(.03, .03, 1.1, x, .125, 0, 'neon', bevel=.004) for x in (1.95, -1.9)]))
for o in extra: o.parent = root
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=f'{HERE}/{KEY}.mesh.glb', export_format='GLB', export_image_format='NONE', export_yup=True) # shapes only: the game loads textures/ itself
import importlib.util; sp_ = importlib.util.spec_from_file_location('toon', f'{HERE}/toon.py'); T = importlib.util.module_from_spec(sp_); sp_.loader.exec_module(T); T.toonify()
for o in extra: o.hide_render = True; o.hide_set(True) # shown one at a time by the game; unhide them in the outliner
def aim(name, data, loc, to): o = bpy.data.objects.new(name, data); scn.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to) - o.location).to_track_quat('-Z', 'Y').to_euler(); return o
sun = bpy.data.lights.new('Preview sun', 'SUN'); sun.energy = 3.2; sun.angle = 0; aim('Preview sun', sun, (1.5, -4.5, 6), (0, 0, 0)); cam = bpy.data.cameras.new('Preview camera'); cam.lens = 53; scn.camera = aim('Preview camera', cam, (3.9, -6.2, 2.0), (0, -.05, .52))
w = bpy.data.worlds.new('Backdrop'); scn.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0; scn.render.film_transparent = True; scn.render.engine = 'BLENDER_EEVEE'; scn.view_settings.view_transform = 'Standard'
bpy.data.orphans_purge(do_recursive=True)
bpy.ops.file.pack_all(); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=f'{HERE}/{KEY}.blend', compress=True)
