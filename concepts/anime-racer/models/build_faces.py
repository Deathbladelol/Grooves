# The people of the story, modelled and rendered in Blender: python build_faces.py [name ...]  ->  portraits/<name>_<mood>.webp
# Front view, orthographic. x right, z up, the camera looks along +y. Hair, head and clothes are solid and toon lit; the features are flat shapes just in front of the face.
import bpy, bmesh, math, os, sys, random, subprocess
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/portraits'; os.makedirs(OUT, exist_ok=True); pi = math.pi
lin = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
def tint(h, k, b='#2a1a5e'): a = [int(h[i:i + 2], 16) for i in (1, 3, 5)]; c = [int(b[i:i + 2], 16) for i in (1, 3, 5)]; return '#%02x%02x%02x' % tuple(round(p + (q - p) * k) for p, q in zip(a, c))
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; MATS = {}
def toon(h, shade=None, shine=0, cut=.30):
    key = (h, shade, shine, cut)
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new(h); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; N.clear(); d = N.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); s = N.new('ShaderNodeShaderToRGB'); r = N.new('ShaderNodeValToRGB'); e = N.new('ShaderNodeEmission'); o = N.new('ShaderNodeOutputMaterial'); L.new(d.outputs[0], s.inputs[0]); L.new(s.outputs[0], r.inputs[0])
    c = r.color_ramp; c.interpolation = 'CONSTANT'; c.elements[0].color = (*lin(shade or tint(h, .42)), 1); c.elements[1].position = cut; c.elements[1].color = (*lin(h), 1)
    if shine: q = c.elements.new(.93); q.color = (*lin(tint(h, .45, '#ffffff')), 1)
    L.new(r.outputs[0], e.inputs[0]); L.new(e.outputs[0], o.inputs[0]); MATS[key] = m; return m
def flat(h):
    if ('f', h) in MATS: return MATS['f', h]
    m = bpy.data.materials.new('f' + h); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear(); e = N.new('ShaderNodeEmission'); e.inputs[0].default_value = (*lin(h), 1); o = N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0], o.inputs[0]); MATS['f', h] = m; return m
INKC = '#1a1233'; ink = flat(INKC).copy(); ink.name = 'ink'; ink.use_backface_culling = True
def mesh(bm, mat, line=.022, smooth=True):
    me = bpy.data.meshes.new('m'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('m', me); sc.collection.objects.link(o); me.materials.append(mat)
    for p in me.polygons: p.use_smooth = smooth
    if line: me.materials.append(ink); s = o.modifiers.new('ink', 'SOLIDIFY'); s.thickness = line; s.offset = 1; s.use_flip_normals = True; s.material_offset = 1; s.use_rim = False
    return o
def ball(x, y, z, r, mat, sc_=(1, 1, 1), f=None, line=.022, n=40, rot=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=n // 2, radius=r)
    for v in bm.verts:
        c = Vector((v.co.x * sc_[0], v.co.y * sc_[1], v.co.z * sc_[2])); c = f(c) if f else c; c = rot @ c if rot else c; v.co = c + Vector((x, y, z))
    return mesh(bm, mat, line)
def lock(p0, p1, p2, w, mat, d=.45, line=.02, tip=.02, n=14, k=10, w0=.55): # a curved lock of hair: fat in the middle, pointed at the end
    a, b, c = map(Vector, (p0, p1, p2)); bm = bmesh.new(); rows = []
    for i in range(n + 1):
        t = i / n; q = a.lerp(b, t).lerp(b.lerp(c, t), t); tan = (b.lerp(c, t) - a.lerp(b, t)).normalized(); side = tan.cross(Vector((0, 1, 0))); side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0)); up = side.cross(tan); r = w * (w0 + (1 - w0) * math.sin(min(1, t * 2.2) * pi / 2)) * (1 - t ** 1.9) + tip * .3
        rows.append([bm.verts.new(q + side * r * math.cos(2 * pi * j / k) + up * r * d * math.sin(2 * pi * j / k)) for j in range(k)])
    for i in range(n):
        for j in range(k): bm.faces.new((rows[i][j], rows[i][(j + 1) % k], rows[i + 1][(j + 1) % k], rows[i + 1][j]))
    bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1]); return mesh(bm, mat, line)
Y0 = -1.32
def shape(pts, col, layer=0): # flat polygon in front of the face
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, Y0 - layer * .004, z)) for x, z in pts]); bmesh.ops.triangulate(bm, faces=[f], ngon_method='EAR_CLIP'); return mesh(bm, flat(col), 0, False)
def bez(*p, n=12): # polyline through quadratic segments: start, (control, end) ...
    o = [p[0]]
    for c, e in zip(p[1::2], p[2::2]):
        s = o[-1]; o += [((1 - t) ** 2 * s[0] + 2 * t * (1 - t) * c[0] + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * c[1] + t * t * e[1]) for t in (i / n for i in range(1, n + 1))]
    return o
def stroke(pts, w, col, layer=0, w1=None): # tapered line
    n = len(pts); L, R = [], []
    for i, (x, z) in enumerate(pts):
        a = pts[max(0, i - 1)]; b = pts[min(n - 1, i + 1)]; dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz) or 1; t = i / (n - 1); r = (w * math.sin(pi * (.12 + .8 * t)) if w1 is None else w + (w1 - w) * t) / 2; L.append((x - dz / l * r, z + dx / l * r)); R.append((x + dz / l * r, z - dx / l * r))
    return shape(L + R[::-1], col, layer)
def oval(x, z, a, b, n=30, t0=0, t1=2 * pi): return [(x + a * math.cos(t0 + (t1 - t0) * i / n), z + b * math.sin(t0 + (t1 - t0) * i / n)) for i in range(n + (0 if t1 - t0 >= 2 * pi - 1e-6 else 1))]
def clip(poly, z1): # cut a polygon flat above z1
    o = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        if a[1] <= z1: o.append(a)
        if (a[1] <= z1) != (b[1] <= z1): t = (z1 - a[1]) / (b[1] - a[1]); o.append((a[0] + (b[0] - a[0]) * t, z1))
    return o
def eyes(P, mood):
    col, big, hc = P['eye'], P.get('big', 1), P['hair']; lid = {'calm': P.get('lid', .0), 'happy': .0, 'angry': .16}[mood]; tilt = P.get('tilt', .04)
    for s in (-1, 1):
        X = lambda x: s * (.37 + x); w, h = .235 * big ** .5, .255 * big; z = -.14
        if mood == 'happy' and P.get('wink') == s: stroke([(X(x), z - .02 + .10 * math.cos(x / w * 1.45)) for x in (-w + i * w / 8 for i in range(17))], .06, INKC, 5); continue
        top = h * (1 - lid); al = bez((-w, z - .03), (-w * .7, z + top), (0, z + top), (w * .8, z + top), (w * 1.05, z + .02 + tilt), (w * .85, z - h * .72), (.1 * w, z - h * .8), (-w * .75, z - h * .74), (-w, z - .03)); al = [(X(x), q) for x, q in al]; shape(al, '#ffffff', 1); shape([(X(x), q) for x, q in bez((-w * .97, z), (-w * .7, z + top), (0, z + top), (w * .8, z + top), (w * 1.03, z + .03 + tilt), (0, z + top * .35), (-w * .97, z))], '#c9bfe6', 2)
        cut = z + top * .93; ir = oval(X(.005), z - .005, w * .66, h * .9); shape(clip(ir, cut), INKC, 3); shape(clip(oval(X(.005), z - .005, w * .57, h * .81), cut), tint(col, .5), 4); shape(clip(oval(X(.005), z - .06, w * .52, h * .66), cut), col, 5); shape(clip(oval(X(.005), z - .13, w * .38, h * .36), cut), tint(col, .55, '#ffffff'), 6); shape(clip(oval(X(.005), z + .0, w * .23, h * .4), cut), INKC, 7)
        shape(oval(X(0) - .06, z + top * .42, .062 * big, .082 * big), '#ffffff', 9); shape(oval(X(0) + .062, z - h * .42, .032, .038), '#ffffff', 9)
        lash = bez((-w * 1.08, z - .05), (-w * .75, z + top * 1.04), (0, z + top * 1.05), (w * .85, z + top * 1.04), (w * 1.22, z + .0 + tilt * 1.6)); under = bez((w * 1.02, z + .05 + tilt), (w * .7, z + top * .74), (0, z + top * .84), (-w * .65, z + top * .8), (-w * 1.08, z - .05)); shape([(X(x), q + (.02 if i > 24 and False else 0)) for i, (x, q) in enumerate(lash + under)], INKC, 8)
        if P.get('lashes'): [stroke([(X(w * (.86 + .1 * i)), z + top * (.62 - .2 * i)), (X(w * (1.22 + .14 * i)), z + top * (.86 - .3 * i))], .04, INKC, 8, .005) for i in range(2)]
        stroke([(X(x), z - h * .82 - .01 + .02 * math.cos(x * 9)) for x in (-w * .3 + i * w * .11 for i in range(10))], .022, tint(P['skin'], .55, '#7a2a4a'), 3)
        by = {'calm': (.0, .0), 'happy': (.07, .05), 'angry': (-.05, -.13)}[mood]; zb = z + h * 1.32; b = P.get('brow', .05); stroke([(X(-w * .95), zb + by[1] - .0), (X(-w * .3), zb + by[1] * .4 + .055 + by[0]), (X(w * .45), zb + .06 + by[0]), (X(w * 1.12), zb - .005 + by[0])], b, tint(hc, .55), 8, b * .35)
def face(P, mood):
    m = P.get('mz', -.70); dk = tint(P['skin'], .75, '#7a2036')
    if P['big'] >= .9: shape([(-.02, -.47), (.035, -.50), (-.01, -.515)], tint(P['skin'], .45, '#b04a60'), 2)
    else: stroke([(-.02, -.34), (.05, -.47), (.07, -.51), (-.02, -.53)], .03, tint(P['skin'], .6, '#7a2a4a'), 2)
    if mood == 'calm': k = P.get('smirk', .02); stroke([(-.13, m), (-.03, m - .02), (.06, m - .005 + k * .4), (.15, m + k)], .034, dk, 2)
    if mood == 'happy': shape(bez((-.20, m + .05), (0, m - .015), (.20, m + .05), (.16, m - .15), (0, m - .16), (-.16, m - .15), (-.20, m + .05)), '#7a1f3a', 3); shape(bez((-.18, m + .038), (0, m - .025), (.18, m + .038), (0, m - .06), (-.18, m + .038)), '#ffffff', 4); shape(bez((-.09, m - .10), (0, m - .055), (.09, m - .10), (0, m - .155), (-.09, m - .10)), '#ff7a8a', 4); stroke(bez((-.21, m + .055), (0, m - .015), (.21, m + .055)), .03, INKC, 5)
    if mood == 'angry': shape([(-.15, m - .045), (-.12, m + .03), (.12, m + .03), (.15, m - .045), (.1, m - .065), (-.1, m - .065)], INKC, 3); shape([(-.125, m - .036), (-.105, m + .013), (.105, m + .013), (.125, m - .036), (.09, m - .047), (-.09, m - .047)], '#ffffff', 4); stroke([(-.12, m - .012), (0, m - .008), (.12, m - .012)], .012, INKC, 5, .012)
    if mood != 'angry' or P.get('lashes'):
        for s in (-1, 1): [stroke([(s * (.50 + i * .055), -.44 + .0), (s * (.47 + i * .055), -.50)], .018, '#ff8a9a', 2, .018) for i in range(3)]
    if P.get('stubble'): [shape(oval(x, z, .008, .012, 6), tint(P['skin'], .55), 2) for x, z in ((random.Random(i).uniform(-.32, .32), random.Random(i + 99).uniform(-1.02, -.8)) for i in range(26))]
    if P.get('scar'): stroke([(.50, .22), (.44, -.02), (.50, -.40)], .035, tint(P['skin'], .4, '#b04a60'), 9, .01)
    if P.get('plaster'): shape([(-.62, -.46), (-.40, -.40), (-.385, -.48), (-.605, -.54)], '#fff2dc', 6); shape([(-.53, -.445), (-.47, -.43), (-.455, -.485), (-.515, -.50)], '#e8b98a', 7)
    if P.get('freckles'): [shape(oval(s * (.36 + i * .07), -.46 - (i % 2) * .035, .014, .014, 8), tint(P['skin'], .5, '#b0563c'), 2) for s in (-1, 1) for i in range(3)]
    if P.get('glasses'):
        for s in (-1, 1): stroke(oval(s * .37, -.16, .31, .29) + [(s * .37 + .31, -.16)], .035, P['glasses'], 12, .035)
        stroke([(-.07, -.12), (0, -.09), (.07, -.12)], .03, P['glasses'], 12, .03)
def head(P):
    j = P.get('jaw', .42); ch = P.get('chin', 1.12); skin = toon(P['skin'], tint(P['skin'], .3, '#a8487a'), 0, .10)
    def f(c):
        if c.z < -.05: t = (-c.z - .05) / .95; c.x *= 1 - j * t ** 1.5; c.z *= 1 + (ch - 1) * t; c.y *= 1 - .22 * t
        return c
    ball(0, 0, 0, 1, skin, (.85 * P.get('wide', 1), .92, 1.0), f)
    for s in (-1, 1): ball(s * .85 * P.get('wide', 1), .1, -.22, .17, skin, (.55, .6, 1.15))
    bm = bmesh.new(); nw = P.get('neck', .27); bmesh.ops.create_cone(bm, segments=24, radius1=nw * 1.25, radius2=nw, depth=1.0); [setattr(v, 'co', v.co + Vector((0, .12, -1.2))) for v in bm.verts]; mesh(bm, toon(tint(P['skin'], .14, '#a8487a'), tint(P['skin'], .36, '#a8487a')))
    # shoulders, jacket and collar
    b = P.get('build', 1); top = toon(P['top']); trim = toon(P['trim']); U = .40; ball(0, .35, -2.72 + U, 1, top, (1.5 * b, .7, 1.12), lambda c: Vector((c.x, c.y, c.z if c.z < .45 else .45 + (c.z - .45) * .55)), .028); shirt = toon(P.get('shirt', '#fffaf0')); ball(0, .0, -2.55 + U, .62, shirt, (.62, .75, 1.25))
    for s in (-1, 1): lock((s * .34, -.05, -1.52 + U), (s * .74 * b, -.72, -2.0 + U), (s * .10, -.62, -3.2), .29, trim, .35, .024, w0=.7); stroke([(s * 1.06 * b, -2.30 + U), (s * 1.12 * b, -2.75), (s * 1.10 * b, -3.2)], .035, tint(P['top'], .6), -30)
def hair(P):
    m = toon(P['hair'], None, 1); st = P['style']; hi = toon(P.get('streak', P['hair']), None, 1); R = random.Random(P.get('seed', 3)); cap = lambda k=1.06, z=.10, cut=-.2: ball(0, .22, z, 1.0 * k, m, (.94 * P.get('wide', 1), .95, 1.0), lambda c: Vector((c.x, c.y, max(c.z, cut + max(0, c.y) * -.5))))
    def bangs(l, w=.2, up=.88): # l: (root x, tip x, tip z)
        for i, (a, b, z) in enumerate(l): lock((a, -.55, up - abs(a) * .28), ((a + b) / 2 * 1.12, -1.22, .62), (b, -1.12, z), w, hi if i in P.get('dye', ()) else m, .4)
    if st == 'twin': # cat-eared twin tails
        cap(); bangs([(-.62, -.80, -.30), (-.36, -.52, .02), (-.1, -.2, .10), (.16, .12, .06), (.42, .5, .04), (.66, .82, -.28)], .21)
        for s in (-1, 1): lock((s * .8, .25, .55), (s * 1.75, .1, .55), (s * 1.42, 0, -1.75), .30, m); lock((s * .85, .3, .5), (s * 1.95, .2, .2), (s * 1.85, .1, -1.2), .2, hi); ball(s * .92, .1, .60, .17, toon(P['trim'])); lock((s * .42, 0, .85), (s * .62, -.1, 1.25), (s * .74, -.1, 1.55), .26, m, .5, w0=1); lock((s * .46, -.12, .95), (s * .60, -.22, 1.2), (s * .69, -.22, 1.40), .14, toon('#ffb0c8'), .4, 0, w0=1)
    if st == 'crop': # short spikes and a headband
        cap(1.04)
        for i in range(11): a = -1.25 + i * .25; lock((math.sin(a) * .66, -.1 - .3 * math.cos(a), .52 + .32 * math.cos(a)), (math.sin(a) * 1.0, -.2, 1.0 + .22 * math.cos(a)), (math.sin(a + .16) * 1.28, -.1, .90 + .56 * math.cos(a)), .21, m)
        for s in (-1, 1): lock((s * .78, -.35, .35), (s * .88, -.5, .0), (s * .80, -.5, -.45), .13, m)
        bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=48, radius1=1, radius2=.97, depth=.26)
        for v in bm.verts: v.co = Vector((v.co.x * .90 * P.get('wide', 1), v.co.y * 1.0 + .02, v.co.z + .50))
        mesh(bm, toon(P['trim']))
    if st == 'long':
        lock((-.75, .5, .5), (-1.25, .4, -1), (-.98, .2, -3.1), .42, m); lock((.75, .5, .5), (1.25, .4, -1), (.98, .2, -3.1), .42, m); cap(1.07); lock((-.72, -.35, .55), (-1.02, -.62, -.3), (-.84, -.62, -2.0), .17, hi); lock((.72, -.35, .55), (1.02, -.62, -.3), (.84, -.62, -2.0), .17, m); bangs([(-.55, -.62, .04), (-.30, -.38, .08), (-.05, -.12, .10), (.2, .14, .10), (.42, .40, .08), (.6, .64, .04)], .20)
    if st == 'swept': # undercut, everything thrown to one side
        ball(0, .25, .06, 1.0, toon(tint(P['hair'], .55)), (.90, .93, 1.0), lambda c: Vector((c.x, c.y, max(c.z, -.25))))
        for i, (a, b, z, w) in enumerate([(-.55, 1.02, .70, .30), (-.45, 1.12, .42, .30), (-.30, 1.08, .14, .27), (-.1, .98, -.16, .24), (.1, .92, -.46, .2)]): lock((a, -.45, .92 - i * .02), ((a + b) / 2, -1.05, 1.42 - i * .20), (b, -.9, z), w, hi if i in (1, 3) else m, .5)
        lock((-.45, -.6, .92), (-.62, -1.15, .75), (-.74, -1.0, .18), .19, m); lock((-.1, .1, 1.0), (.5, .1, 1.62), (1.2, .1, 1.15), .3, m)
    if st == 'bob':
        for s in (-1, 1): lock((s * .6, .2, .75), (s * 1.38, 0, .1), (s * .82, -.42, -.98), .36, m, .8)
        cap(1.07); bangs([(-.62, -.76, -.05), (-.36, -.46, .06), (-.08, -.14, .10), (.2, .18, .10), (.46, .5, .06), (.66, .78, -.05)], .22)
    if st == 'mess':
        cap(1.05); [lock((math.sin(a) * .7, .1, .55 + .3 * math.cos(a)), (math.sin(a) * 1.15, .1, .85 + .35 * math.cos(a)), (math.sin(a + R.uniform(-.3, .3)) * 1.38, 0, .62 + .72 * math.cos(a) * R.uniform(.7, 1.05)), .24, m) for a in (-1.7 + i * .34 for i in range(11))]; bangs([(-.62, -.86, -.12), (-.40, -.30, .02), (-.12, -.36, .16), (.10, .22, -.02), (.34, .30, .18), (.60, .82, -.08)], .2)
    if st == 'pony':
        lock((.2, .5, .95), (1.5, .4, 1.25), (1.42, .3, -1.1), .34, m); ball(.42, .4, 1.0, .18, toon(P['trim'])); cap(1.04); bangs([(-.62, -.82, -.42), (-.40, -.62, .10), (-.18, -.16, .30), (.12, .36, .16), (.40, .62, .04), (.62, .84, -.40)], .2)
    if st == 'mohawk':
        ball(0, .22, .06, 1.0, toon(tint(P['hair'], .6)), (.89 * P.get('wide', 1), .94, 1.0), lambda c: Vector((c.x, c.y, max(c.z, -.15)))); [lock((x * .22, -.55 + i * .02, .85), (x * .4 + .03, -.75, 1.35), (x * .62 + .16, -.6, 1.78 - abs(x) * .35), .23, hi if i % 2 else m) for i, x in enumerate((-1, -.5, 0, .5, 1))]
    if st == 'bun':
        ball(0, .35, 1.12, .40, m); cap(1.05); bangs([(-.60, -.80, -.55), (-.34, -.62, .12), (.02, -.30, .34), (.10, .34, .34), (.36, .62, .12), (.60, .80, -.55)], .18)
def extras(P):
    for e in P.get('extra', ()):
        if e == 'cap': c = toon(P['trim']); ball(0, .1, .42, 1.12, c, (.92, .98, .82), lambda q: Vector((q.x, q.y, max(q.z, .0)))); ball(0, -.98, .44, .80, toon(P['top']), (1.06, .75, .24), lambda q: Vector((q.x, q.y, q.z - .18 * (q.x / .8) ** 2))); shape(oval(0, .86, .19, .17), '#fffaf0', 30); shape(oval(0, .86, .10, .10), P['top'], 31)
        if e == 'headset':
            for s in (-1, 1): ball(s * .93, .0, -.15, .27, toon(P['trim']), (.5, 1, 1)); ball(s * 1.03, -.02, -.15, .17, toon('#fffaf0'), (.4, 1, 1))
            lock((-.92, -.15, -.35), (-.85, -.9, -.85), (-.30, -1.15, -.82), .035, toon('#2b2752'), 1, .012, w0=1)
        if e == 'goggles':
            for s in (-1, 1): ball(s * .36, -.92, .62, .27, toon('#2b2752'), (1.05, .4, .8)); ball(s * .36, -1.02, .62, .20, toon(P['streak'], None, 1), (1.05, .4, .8))
        if e == 'bolt': shape([(x * .5 + .98, z * .5 - .58) for x, z in ((-.12, .35), (.16, .35), (.04, .08), (.2, .08), (-.14, -.42), (-.02, -.06), (-.2, -.06))], '#ffe14a', 20)
        if e == 'ring': [stroke(oval(s * .90, -.50, .075, .10) + [(s * .90 + .075, -.5)], .032, '#ffd23c', 20, .032) for s in (-1, 1)]
        if e == 'scarf': ball(0, -.1, -1.22, .62, toon(P['trim']), (1.05, .95, .46)); lock((.35, -.6, -1.3), (.72, -.8, -1.8), (.62, -.8, -2.8), .20, toon(P['trim']), .4, w0=1)
        if e == 'mask': ball(0, -.02, -1.16, .60, toon('#2b2752'), (.98, .95, .42)); stroke([(-.4, -1.14), (0, -1.22), (.4, -1.14)], .05, P['trim'], 5, .05)
        if e == 'wrench': stroke([(1.02, -2.7), (1.38, -1.55)], .16, '#8f8bb8', 30, .16); shape([(x + 1.42, z - 1.38) for x, z in ((-.2, -.22), (-.26, .1), (-.14, .28), (-.1, .06), (.06, .02), (.16, .18), (.24, -.02), (.12, -.24))], '#c9c6e4', 31)
        if e == 'clip': [stroke([(-.74 + i * .13, .36 - i * .02), (-.60 + i * .13, .22 - i * .02)], .05, '#ffe14a', 40, .05) for i in range(2)]
SK, S2, S3 = '#ffe3d0', '#e0a882', '#a86a4a'
CAST = { # the four bosses and your mechanic have three moods, crew members two
 'nao': dict(hair='#2fc4b2', style='bob', eye='#ff9a2b', skin=SK, top='#ff7a2b', trim='#fffaf0', shirt='#2b2752', extra=('cap', 'wrench'), big=1.05, wink=1, freckles=1, smirk=.05),
 'rin': dict(hair='#ff8a3c', streak='#ffd0a0', style='twin', eye='#2fd6a0', skin=SK, top='#2b2752', trim='#ff4fb0', shirt='#ffe14a', extra=('headset',), big=1.12, lashes=1, tilt=.09, smirk=.07, wink=-1),
 'goro': dict(hair='#2a2348', style='crop', eye='#b0702a', skin=S2, top='#ffc21f', trim='#e8203a', shirt='#fffaf0', big=.72, brow=.11, jaw=.20, chin=1.14, wide=1.10, neck=.42, build=1.22, stubble=1, scar=1, smirk=.03, mz=-.76),
 'sui': dict(hair='#3a5bd8', streak='#8fc0ff', style='long', eye='#7a5bff', skin='#fdeae4', top='#24356e', trim='#e8f0ff', shirt='#c9d8ff', big=1.0, lid=.24, lashes=1, tilt=.03, smirk=.0, extra=('ring',)),
 'kai': dict(hair='#8d3fe8', streak='#ffe21f', style='swept', eye='#ffd21f', skin='#f6d6c0', top='#1f1838', trim='#8d3fe8', shirt='#ffe21f', big=.86, lid=.16, tilt=.10, brow=.07, jaw=.36, chin=1.16, neck=.31, build=1.08, smirk=.09, extra=('goggles', 'bolt')),
 'miu': dict(hair='#ff9fd0', style='pony', eye='#3aa8ff', skin=SK, top='#ff7a2b', trim='#fffaf0', big=1.1, lashes=1, extra=('clip',), smirk=.05),
 'taro': dict(hair='#d9643a', style='mess', eye='#5fc24a', skin=S2, top='#2b2752', trim='#ff7a2b', big=.95, brow=.07, plaster=1, neck=.3, smirk=.06, seed=5),
 'bunta': dict(hair='#e8d9b0', style='mohawk', eye='#4a78c8', skin=S3, top='#4a3f2a', trim='#ffc21f', big=.74, brow=.10, jaw=.24, wide=1.06, neck=.4, build=1.18, extra=('ring',), mz=-.75),
 'ume': dict(hair='#3a2340', style='bun', eye='#e8504a', skin=SK, top='#ffc21f', trim='#2b2752', big=1.0, brow=.06, extra=('ring', 'scarf'), tilt=.07),
 'yuki': dict(hair='#dfe8ff', style='bob', eye='#58b8ff', skin='#fdeae4', top='#3a8bff', trim='#ffffff', big=1.08, lashes=1, extra=('scarf',), lid=.1),
 'ren': dict(hair='#24406e', style='mess', eye='#58d0c0', skin='#f6d6c0', top='#e8f0ff', trim='#24356e', big=.86, glasses='#1a1233', neck=.29, seed=9),
 'jiro': dict(hair='#3a2f58', streak='#b04bff', style='mess', dye=(1, 4), eye='#ff5fa0', skin=S2, top='#1f1838', trim='#b04bff', big=.84, lid=.12, extra=('mask',), neck=.31, seed=12, brow=.07),
 'aya': dict(hair='#f2d24a', style='long', streak='#b04bff', eye='#b04bff', skin=S3, top='#5a2a9e', trim='#ffe21f', big=1.02, lashes=1, tilt=.09, smirk=.07, extra=('bolt',))}
BOSS = ('nao', 'rin', 'goro', 'sui', 'kai')
def shot(name):
    for mood in (('calm', 'happy', 'angry') if name in BOSS else ('calm', 'angry')):
        for o in list(sc.objects): bpy.data.objects.remove(o)
        P = {'big': 1, **CAST[name]}; hair(P); head(P); eyes(P, mood); face(P, mood); extras(P)
        tilt = {'calm': .03, 'happy': -.07, 'angry': .05}[mood]
        for o in sc.objects: o.matrix_world = Matrix.Translation((0, 0, -1.2)) @ Matrix.Rotation(tilt, 4, 'Y') @ Matrix.Translation((0, 0, 1.2)) @ o.matrix_world
        l = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); l.data.energy = 3.2; l.data.angle = 0; l.data.use_shadow = False; l.rotation_euler = (.95, .0, -.75); sc.collection.objects.link(l); c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); c.data.type = 'ORTHO'; c.data.ortho_scale = 4.1; c.location = (0, -9, -.30); c.rotation_euler = (pi / 2, 0, 0); sc.collection.objects.link(c); sc.camera = c
        r = sc.render; r.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 16; r.film_transparent = True; sc.view_settings.view_transform = 'Standard'; r.resolution_x = r.resolution_y = 560; r.image_settings.file_format = 'WEBP'; r.image_settings.color_mode = 'RGBA'; r.image_settings.quality = 88; r.filepath = f'{OUT}/{name}_{mood}.webp'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    names = sys.argv[1:]
    if names: [shot(n) for n in names]
    else: ps = [subprocess.Popen([sys.executable, __file__] + list(CAST)[i::3]) for i in range(3)]; [p.wait() for p in ps]
