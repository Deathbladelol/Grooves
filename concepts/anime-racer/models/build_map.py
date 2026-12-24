# Builds the ground of the free roam city in Blender: pavements, kerbs, alleys, road markings, wires, lanterns, arches and the sea wall.
#   THREE=<three package> node models/map_data.mjs map.json;  python build_map.py map.json  ->  map.glb   (needs shapely)
# The buildings themselves are parts of city.glb; the game and render_map.py stand them on the plots in map.json.
import json, sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); D = json.load(open(sys.argv[1]))
src = open(HERE + '/build_city.py').read(); exec(compile(src[:src.index('# ---------------------------------------------------------------- shopfronts')].replace('os.path.abspath(__file__)', repr(HERE + '/x')), 'head', 'exec')) # palette and picture sheet
from shapely.geometry import Polygon, box as rect, LineString, Point
from shapely.ops import unary_union, triangulate
import shapely
SIGN = json.load(open(HERE + '/signs.json')); R = random.Random(77); CH = 110; X0, Z0 = D['E']['x0'], D['E']['z0']
def suv(n, e=2): x, y, w, h = SIGN[n]; return ((x + e) / SHEET, 1 - (y + h - e) / SHEET, (x + w - e) / SHEET, 1 - (y + e) / SHEET)
class Layer: # faces gathered by map square. All points are (x, y up, z) as in the game
    def __init__(s, name): s.name, s.c = name, {}
    def face(s, p, col, uv=None, up=None, at=None):
        a, b, c = p[0], p[1], p[2]; u = [b[i] - a[i] for i in range(3)]; v = [c[i] - a[i] for i in range(3)]; n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        if up and sum(n[i] * up[i] for i in range(3)) < 0: p = p[::-1]; uv = uv and uv[::-1]
        x, z = at or (sum(q[0] for q in p) / len(p), sum(q[2] for q in p) / len(p)); k = (max(0, min(9, int((x - X0) // CH))), max(0, min(6, int((z - Z0) // CH)))); m = s.c.setdefault(k, ([], [], [])); i = len(m[0]); m[0].extend((q[0], -q[2], q[1]) for q in p); m[1].append(tuple(range(i, i + len(p)))); m[2].extend(uv or [CELL(NAMES.index(col))] * len(p)); return s
    def flat(s, g, y, col): # any shape, lying down
        if g.is_empty: return s
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type != 'Polygon' or q.area < .02: continue
            q = q.simplify(.01)
            if not q.interiors and abs(q.convex_hull.area - q.area) < .01 * q.area + .001: s.face([(x, y, z) for x, z in q.exterior.coords[:-1]], col, up=(0, 1, 0)); continue
            for t in shapely.constrained_delaunay_triangles(q).geoms: s.face([(x, y, z) for x, z in t.exterior.coords[:-1]], col, up=(0, 1, 0))
        return s
    def quad(s, x, z, w, d, y, col, yaw=0): # w along x, d along z
        c, n = math.cos(yaw), math.sin(yaw); return s.face([(x + a * w / 2 * c + b * d / 2 * n, y, z - a * w / 2 * n + b * d / 2 * c) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], col, up=(0, 1, 0))
    def box(s, x, y, z, w, h, d, col, yaw=0, no=''): # y: the bottom
        c, n = math.cos(yaw), math.sin(yaw); at = (x, z); P = lambda a, b, k: (x + a * w / 2 * c + b * d / 2 * n, y + k * h, z - a * w / 2 * n + b * d / 2 * c)
        for f, u in (([(1, -1, 0), (1, 1, 0), (1, 1, 1), (1, -1, 1)], (c, 0, -n)), ([(-1, -1, 0), (-1, 1, 0), (-1, 1, 1), (-1, -1, 1)], (-c, 0, n)), ([(-1, 1, 0), (1, 1, 0), (1, 1, 1), (-1, 1, 1)], (n, 0, c)), ([(-1, -1, 0), (1, -1, 0), (1, -1, 1), (-1, -1, 1)], (-n, 0, -c)), ([(-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)], (0, 1, 0))): s.face([P(*q) for q in f], col, up=u, at=at)
        if 'u' in no: s.face([P(*q) for q in ((-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0))], col, up=(0, -1, 0), at=at)
        return s
    def rod(s, a, b, r, col, n=5):
        A, B = Vector(a), Vector(b); m = (B - A).to_track_quat('Z', 'Y').to_matrix(); c = ((a[0] + b[0]) / 2, (a[2] + b[2]) / 2); O = [m @ Vector((r * math.cos(2 * pi * i / n), r * math.sin(2 * pi * i / n), 0)) for i in range(n)]
        for i in range(n): j = (i + 1) % n; s.face([tuple(A + O[i]), tuple(A + O[j]), tuple(B + O[j]), tuple(B + O[i])], col, up=tuple(O[i] + O[j]), at=c)
        return s
    def lamp(s, x, y, z, r, col, sy=1.25): # a paper lantern
        g = [(0, -1), (.8, -.55), (1, 0), (.8, .55), (0, 1)]; n = 6
        for (a, b), (c, d) in zip(g, g[1:]):
            for i in range(n):
                t, u = 2 * pi * i / n, 2 * pi * (i + 1) / n; q = [(x + a * r * math.cos(t), y + b * r * sy, z + a * r * math.sin(t)), (x + a * r * math.cos(u), y + b * r * sy, z + a * r * math.sin(u)), (x + c * r * math.cos(u), y + d * r * sy, z + c * r * math.sin(u)), (x + c * r * math.cos(t), y + d * r * sy, z + c * r * math.sin(t))]
                if a == 0: q = q[1:]
                if c == 0: q = q[:3]
                s.face(q, col, up=(math.cos(t + .5), b + d, math.sin(t + .5)), at=(x, z))
        return s
    def pic(s, n, x, y, z, w, h, yaw): # an upright picture whose front looks along yaw
        a, b, c, d = suv(n); rx, rz = math.sin(yaw), math.cos(yaw); P = lambda u, v: (x + rx * u * -1, y + v, z + rz * u * -1); return s.face([P(-w / 2, 0), P(w / 2, 0), P(w / 2, h), P(-w / 2, h)], 'W', [(a, b), (c, b), (c, d), (a, d)], up=(math.cos(yaw), 0, -math.sin(yaw)), at=(x, z))
    def decal(s, n, x, z, w, h, y, yaw=0): # a picture painted on the ground
        a, b, c, d = suv(n); q = [(x + u * w / 2 * math.cos(yaw) + v * h / 2 * math.sin(yaw), y, z - u * w / 2 * math.sin(yaw) + v * h / 2 * math.cos(yaw)) for u, v in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; return s.face(q, 'W', [(a, b), (c, b), (c, d), (a, d)], up=(0, 1, 0))
    def done(s):
        n = 0
        for (i, j), (v, f, uv) in s.c.items():
            me = bpy.data.meshes.new(f'{s.name}_{i}_{j}'); me.from_pydata(v, [], f); me.uv_layers.new(name='UVMap').data.foreach_set('uv', [q for p in uv for q in p]); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.materials.append(MAT); o = bpy.data.objects.new(me.name, me); bpy.context.collection.objects.link(o); n += len(me.polygons)
        print(s.name, len(s.c), 'squares', n, 'triangles')
g, o = Layer('g'), Layer('o') # g: flat things without an outline (paint, paving, wires). o: things that stand up
HOLE = unary_union([Polygon(p).buffer(0) for p in D['dips']]) if D['dips'] else Polygon()
def rounded(x0, z0, x1, z1, r): # r: the four corner radii, NW NE SE SW
    p = []
    for (cx, cz, a), q in zip(((x0, z0, pi), (x1, z0, 1.5 * pi), (x1, z1, 0), (x0, z1, .5 * pi)), r):
        c = (cx + (q if cx == x0 else -q), cz + (q if cz == z0 else -q)); n = max(2, int(q * 1.4)); p += [(c[0] + q * math.cos(a + i / n * pi / 2), c[1] + q * math.sin(a + i / n * pi / 2)) for i in range(n + 1)]
    return Polygon(p)
PAVE = dict(old='PO', homes='PV', neon='PN', centre='PC', harbour='PH', works='PW'); FLOOR = dict(old='SO', homes='AP', neon='SE', centre='SE', harbour='SO', works='AP')
KIND = dict(park='GS', carpark='AP', plaza='PC', service='PW', cut='GS', drain='BK', bank='GS')
# ---------------------------------------------------------------- pavements and kerbs
for b in D['blocks']:
    if b['kind'] == 'lot': continue
    W, E, N, S = b['main']; rr = lambda a, c: 5 if a and c else 3.4 if a or c else 2.4; x0, x1, z0, z1 = b['x0'], b['x1'], b['z0'], b['z1']; k = b['kind']; west = k == 'bank'
    P = rounded(x0, z0, x1, z1, (0 if west else rr(W, N), rr(E, N), rr(E, S), 0 if west else rr(W, S))); I = P.buffer(-.34, join_style='mitre'); P2, I2 = P.difference(HOLE.buffer(.6)), I.difference(HOLE.buffer(.6)); city = k == 'city'; g.flat(P2.difference(I), .14, 'KB'); g.flat(I2, .14, PAVE[b['hood']] if city else KIND[k])
    for q in getattr(P2, 'geoms', [P2]):
        for ring in [q.exterior, *q.interiors]:
            for (a, c), (d, e) in zip(ring.coords, ring.coords[1:]): g.face([(a, 0, c), (d, 0, e), (d, .14, e), (a, .14, c)], 'QD')
    if not city and k not in ('bank', 'drain', 'cut'): # a paved edge round parks and squares
        g.flat(I2.difference(P.buffer(-3.2)), .15, PAVE[b['hood']])
    if city and (W + E + N + S) and b['hood'] != 'works': # yellow guide strips along the avenues
        for on, q in ((N, (x0 + 6, z0 + 1.75, x1 - 6, z0 + 2.05)), (S, (x0 + 6, z1 - 2.05, x1 - 6, z1 - 1.75)), (W, (x0 + 1.75, z0 + 6, x0 + 2.05, z1 - 6)), (E, (x1 - 2.05, z0 + 6, x1 - 1.75, z1 - 6))): on and g.flat(rect(*q).difference(HOLE), .15, 'TC')
# ---------------------------------------------------------------- alleys: setts, a drain down the middle, lanterns or cables overhead
LAMPS = dict(old=('eR', 'eW'), neon=('eP', 'eC', 'eW'), harbour=('eW', 'eR'), centre=('eW',))
for l in D['lanes']:
    z = l['ax'] == 'z'; x0, x1, z0, z1 = l['x0'], l['x1'], l['z0'], l['z1']; L = z1 - z0 if z else x1 - x0; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; h = l['hood']; g.flat(rect(x0, z0, x1, z1), .15, FLOOR[h]); P = lambda u, q: (cx + q, z0 + u) if z else (x0 + u, cz + q); Q = lambda u, q, a, w, y, c: g.quad(*P(u, q), *((w, a) if z else (a, w)), y, c)
    Q(L / 2, 0, L, .3, .16, 'IR'); [Q(L / 2, s * 2.68, L, .22, .16, 'KB') for s in (-1, 1)]; u = 7 + R.random() * 5
    while u < L - 3: Q(u, R.choice((-1.3, 1.2)), .9, .9, .16, 'IR'); u += 11 + R.random() * 8
    yaw = 0 if z else pi / 2; u = 5.5
    while u < L - 3 and not l.get('low'): # something strung across, from wall to wall
        y = 5.2 + R.random() * .5; a, b = P(u, -2.8), P(u, 2.8); m = P(u, 0)
        if h in LAMPS:
            c = LAMPS[h]; g.rod((a[0], y + .5, a[1]), (m[0], y + .1, m[1]), .02, 'K', 3).rod((m[0], y + .1, m[1]), (b[0], y + .5, b[1]), .02, 'K', 3)
            for i, q in enumerate((-1.9, -.65, .65, 1.9)): p = P(u, q); o.lamp(p[0], y - .12 + abs(q) * .16, p[1], .23, c[i % len(c)])
        else: [g.rod((a[0], y + 1 + i * .5, a[1]), (b[0] + (0 if z else 1.5 - i), y + 1.6 - i * .3, b[1] + (1.5 - i if z else 0)), .025, 'K', 3) for i in range(3)]
        u += 9 + R.random() * 5
    if l.get('low'): # the market lane between the halls
        for u in range(6, int(L) - 4, 8): a, b = P(u, -4.6), P(u, 4.6); g.rod((a[0], 6.6, a[1]), (b[0], 6.6, b[1]), .03, 'K', 3); [o.lamp(*(lambda p: (p[0], 6.3, p[1]))(P(u, q)), .26, ('eR', 'eW')[i % 2]) for i, q in enumerate((-3.4, -1.7, 0, 1.7, 3.4))]
for x, z, ax, a, b in D['mouths']: # the way in from the street: setts across the pavement and a dropped kerb
    zz = ax == 'z'; lane = min(D['lanes'], key=lambda l: abs((l['x0'] + l['x1']) / 2 - x) + 0 if zz and l['ax'] == 'z' and l['z0'] - 9 < z < l['z1'] + 9 else abs((l['z0'] + l['z1']) / 2 - z) if not zz and l['ax'] == 'x' and l['x0'] - 9 < x < l['x1'] + 9 else 1e9); c = FLOOR[lane['hood']]; a, b = min(a, b), max(a, b); g.flat(rect(x - 2.6, a, x + 2.6, b) if zz else rect(a, z - 2.6, b, z + 2.6), .152, c)
    e = z if zz else x; s = -1 if (abs(e - a) < abs(e - b)) else 1; q = [(x - 2.9, z), (x + 2.9, z), (x + 2.5, z + s * .75), (x - 2.5, z + s * .75)] if zz else [(x, z - 2.9), (x, z + 2.9), (x + s * .75, z + 2.5), (x + s * .75, z - 2.5)]; g.face([(p[0], .152 if i < 2 else .012, p[1]) for i, p in enumerate(q)], 'KB', up=(0, 1, 0))
# ---------------------------------------------------------------- streets
KICK = [(k['x'], k['z']) for k in D['kickers']]; MOUTH = [(m[0], m[1]) for m in D['mouths']]; LOT = D['lot']
def arrow(P, u, q, s, col='PT'): # points towards the crossing at the start (s = 1) or the end (s = -1) of the street
    g.face([(*P(u, q - .12),), (*P(u, q + .12),), (*P(u + s * 2.6, q + .12),), (*P(u + s * 2.6, q - .12),)], col, up=(0, 1, 0)); g.face([P(u - s * 1.7, q), P(u + s * .1, q - .62), P(u + s * .1, q + .62)], col, up=(0, 1, 0))
for sg, un in zip(D['segs'], D['under']):
    x, z, d, L, hw, a, b, h = sg['x'], sg['z'], sg['d'], sg['L'], sg['hw'], sg['a'], sg['b'], sg['hood']; Y = .03; P = lambda u, q, y=Y: (x + d[0] * u - d[1] * q, y, z + d[1] * u + d[0] * q); side = hw < 8; wide = hw > 10
    def bar(u0, u1, q0, q1, col, y=Y):
        if u1 - u0 > .01: s_ = [P(u0, q0, y), P(u1, q0, y), P(u1, q1, y), P(u0, q1, y)]; c = rect(min(p[0] for p in s_), min(p[2] for p in s_), max(p[0] for p in s_), max(p[2] for p in s_)); g.flat(c.difference(HOLE), y, col) if not HOLE.is_empty and c.intersects(HOLE) else g.face(s_, col, up=(0, 1, 0))
    def dash(u0, u1, q, w, col, on, off):
        u = u0
        while u < u1 - .5: bar(u, min(u1, u + on), q - w / 2, q + w / 2, col); u += on + off
    A = a if sg['sa'] or sg['ea'] < 3 or side else 0; B = b if sg['sb'] or sg['eb'] < 3 or side else 0; sa, sb = a + (6 if sg['sa'] else 1), L - b - (6 if sg['sb'] else 1)
    # repairs, covers and drains, so the tarmac is not one flat colour
    for i in range(int(L * hw / 260) + 1):
        u, q, w, l = a + 3 + R.random() * max(1, L - a - b - 9), (R.random() - .5) * (hw * 1.7 - 3), 1.2 + R.random() * 2.4, 2 + R.random() * 6; bar(u, u + l, q - w / 2, q + w / 2, 'AQ' if R.random() < .6 else 'AP', .008 + i * .0005)
    u = a + 7 + R.random() * 8
    while u < L - b - 5: p = P(u, (R.random() - .5) * hw * 1.2, .034); g.face([(p[0] + .46 * math.cos(t * pi / 5), .034, p[2] + .46 * math.sin(t * pi / 5)) for t in range(10)], 'IR', up=(0, 1, 0)); [bar(u + 4, u + 5, s * (hw - .42) - .18, s * (hw - .42) + .18, 'IR', .02) for s in (-1, 1)]; u += 19 + R.random() * 12
    if side:
        paved = h in ('old', 'neon') or (h == 'harbour' and R.random() < .5)
        if paved: bar(a, L - b, -hw + .02, hw - .02, FLOOR[h], .014); [bar(a, L - b, s * (hw - .72) - .14, s * (hw - .72) + .14, 'KB', .02) for s in (-1, 1)]; [bar(u, u + .3, -hw + .9, hw - .9, 'KB', .02) for u in range(int(a) + 12, int(L - b) - 6, 14)]
        else: [bar(a + .6, L - b - .6, s * (hw - .85) - .07, s * (hw - .85) + .07, 'PT') for s in (-1, 1)]
        for e, s, k in ((a, 1, 'ea'), (L - b, -1, 'eb')):
            if not (sg['ja'] if s == 1 else sg['jb']) or (a if s == 1 else b) < 1: continue
            u = e + s * 5.4; q0, q1 = (.25, hw - .95) if s == 1 else (-hw + .95, -.25); bar(min(u, u + s * .42), max(u, u + s * .42), q0, q1, 'PT')
            t = e + s * 8.2; m = (q0 + q1) / 2; g.face([P(t, m), P(t + s * 1.7, m - .8), P(t + s * 1.7, m + .8)], 'PT', up=(0, 1, 0)) # give way
            if (a if s == 1 else b) > 8: q = -hw + .8; [bar(min(e + s * 1.3, e + s * 3.9), max(e + s * 1.3, e + s * 3.9), -hw + .7 + i * .95, -hw + 1.17 + i * .95, 'PT') for i in range(int((2 * hw - 1.2) / .95))]
        continue
    if wide:
        for q in (-.24, .24): bar(sa, sb, q - .09, q + .09, 'PG')
        for q in (-6, 6): dash(sa, sb, q, .16, 'PT', 3.6, 4.6)
    else: dash(sa, sb, 0, .18, 'PT', 3.6, 3.8) if h != 'works' else bar(sa, sb, -.09, .09, 'PG')
    if wide: [bar(a + 3, L - b - 3, s * (hw - .55) - .08, s * (hw - .55) + .08, 'PT') for s in (-1, 1)]
    else: # the lane edge, and bays between it and the kerb
        for s in (-1, 1):
            u0, n = a + 17 - 3.2, 0; bar(a + 8, L - b - 8, s * 6.02 - .07, s * 6.02 + .07, 'PT')
            while u0 < L - b - 11.8:
                p = P(u0, s * 7.2); c = P(u0, s * (hw + 1.5))
                if all(abs(p[0] - m[0]) + abs(p[2] - m[1]) > 6 for m in MOUTH) and not (LOT['x0'] < c[0] < LOT['x1'] and LOT['z0'] < c[2] < LOT['z1']): bar(u0 - .06, u0 + .06, *sorted((s * 6.02, s * (hw - .15))), 'PT')
                u0 += 6.4
    for e, s, on in ((a, 1, sg['sa']), (L - b, -1, sg['sb'])):
        if not on: continue
        for i in range(int((2 * hw - 1.4) / .95)): q = -hw + .9 + i * .95; bar(min(e + s * 1.2, e + s * 4.4), max(e + s * 1.2, e + s * 4.4), q, q + .5, 'PT')
        u = e + s * 5.5; bar(min(u, u + s * .45), max(u, u + s * .45), *((.35, hw - .5) if s == 1 else (-hw + .5, -.35)), 'PT')
        for q in ((3.1, 8.7) if wide else (3.6,)): arrow(P, e + s * 11, q * s, s)
for n in D['nodes']: # small crossings get a cross in the middle
    if n['sig'] or len(n['e']) < 4 or n['hx'] > 8 or n['hz'] > 8: continue
    g.quad(n['x'], n['z'], 2.4, .3, .031, 'PT'); g.quad(n['x'], n['z'], .3, 2.4, .031, 'PT')
# ---------------------------------------------------------------- overhead: power lines down the side streets, arches over the shopping streets
for x, z, yaw, prev in D['poles']:
    if prev is None: continue
    px, pz = D['poles'][prev][:2]; L = math.hypot(x - px, z - pz)
    if L > 45: continue
    a = math.atan2(-(z - pz), x - px)
    for y, q in ((9.75, -.95), (9.75, .95), (8.95, 0), (7.3, .1)):
        f = lambda u: (px + (x - px) * u + math.sin(a) * q, y - (3.6 if y > 8 else 2.4) * u * (1 - u), pz + (z - pz) * u + math.cos(a) * q); [g.rod(f(i / 6), f((i + 1) / 6), .024 if y > 8 else .045, 'K', 3) for i in range(6)]
for q in D['gates']:
    x, z, d, hw = q['x'], q['z'], q['d'], q['hw'] + .55; yaw = math.atan2(-d[1], d[0]); h = q['hood']; cA, cB, light = dict(neon=('P', 'PK', 'eP'), old=('R', 'K', 'eW'), harbour=('NV', 'W', 'eC'), centre=('G2', 'CE', 'eW'))[h]; P = lambda q_, y=0: (x - d[1] * q_, y, z + d[0] * q_); B = lambda q_, y, l, h_, t, c: o.box(*P(q_, y), t, h_, l, c, yaw, 'u')
    for s in (-1, 1): B(s * hw, .1, .62, 1.0, .62, 'CC'); B(s * hw, 1.1, .42, 5.6, .42, cA); B(s * hw, 6.7, .6, .25, .6, cB); o.lamp(*P(s * hw, 7.25), .34, light, 1)
    if h == 'old': B(0, 6.1, 2 * hw + 2.6, .45, .55, cA); B(0, 6.55, 2 * hw + 3.2, .2, .75, cB); B(0, 5.0, 2 * hw + .6, .3, .36, cA); B(0, 5.3, 3.4, .84, .3, cB); [o.pic('h%d' % (q['id'] * 5 % 16), *(lambda p: (p[0] + d[0] * k * .17, 5.32, p[2] + d[1] * k * .17))(P(0)), 3.2, .8, yaw + (0 if k > 0 else pi)) for k in (-1, 1)]
    else:
        B(0, 5.1, 2 * hw + .4, .26, .5, cB); B(0, 7.3, 2 * hw + .4, .22, .5, cB); B(0, 5.36, 2 * hw - 1.2, 1.94, .3, cA); w = 7.6; [o.pic('h%d' % (q['id'] * 7 % 16), *(lambda p: (p[0] + d[0] * k * .17, 5.38, p[2] + d[1] * k * .17))(P(0)), w, 1.9, yaw + (0 if k > 0 else pi)) for k in (-1, 1)]
        N = 10; f = lambda i: P((i / N * 2 - 1) * hw, 7.5 + 1.5 * math.sin(i / N * pi)); [o.rod(f(i), f(i + 1), .11, cA, 5) for i in range(N)]; [o.lamp(*(lambda p: (p[0], p[1] + .16, p[2]))(f(i + .5)), .16, ('eY', light)[i % 2], 1) for i in range(N)]
# ---------------------------------------------------------------- squares, park and the rest of the special plots
B = D['B']; pk = B['park']; px, pz = pk['x'], pk['z']; H = .152; ring = lambda x, z, r0, r1: Point(x, z).buffer(r1, 12).difference(Point(x, z).buffer(r0, 12))
g.flat(unary_union([rect(pk['x0'] + 3, pz - 2.5, pk['x1'] - 3, pz + 2.5), rect(px - 2.5, pk['z0'] + 3, px + 2.5, pk['z1'] - 3), Point(px, pz).buffer(20, 12), ring(px, pz, 33.5, 36.5)]).difference(HOLE), H, 'PO'); g.flat(ring(px, pz, 17, 17.6), H + .01, 'KB').flat(ring(px, pz, 12.4, 13), H + .01, 'KB')
for sx, sz in ((-1, -1), (1, 1)): # two ponds
    q = Polygon([(px + sx * 32 + (9 + 2 * math.sin(t * 3)) * math.cos(t), pz + sz * 62 + (13 + 3 * math.cos(t * 2)) * math.sin(t)) for t in [i / 28 * 2 * pi for i in range(28)]]); g.flat(q.buffer(1), H, 'ST'); g.flat(q, H + .01, 'T'); g.flat(q.buffer(-3), H + .02, 'B') if False else None
for i in range(60): # flower beds beside the paths
    t = i / 60 * 2 * pi; c = ('PK', 'Y', 'W', 'O', 'SA')[i % 5]; r = 21.6; x, z = px + r * math.cos(t), pz + r * math.sin(t)
    if min(abs(x - px), abs(z - pz)) > 3.4: g.quad(x, z, 1.6, 1.0, H + .005, 'G2', -t + pi / 2); [g.quad(x + (R.random() - .5) * 1.2, z + (R.random() - .5) * .9, .3, .3, H + .015, c, R.random()) for _ in range(5)]
pl = B['plaza']; cx, cz = pl['x'], pl['z']; g.flat(ring(cx, cz, 7, 10), H, 'PN').flat(ring(cx, cz, 14, 15), H, 'PH').flat(ring(cx, cz, 22, 26), H, 'PN')
for i in range(12): t = i / 12 * 2 * pi; g.quad(cx + 18.5 * math.cos(t), cz + 18.5 * math.sin(t), 7, .5, H, 'PH', -t)
for x in range(int(pl['x0']) + 6, int(pl['x1']) - 4, 9): [g.quad(x, z, 3, 3, H, 'PH', pi / 4) for z in (pl['z0'] + 9, pl['z1'] - 9)]
sv = B['service']; g.flat(rect(sv['x0'] + 4, sv['z0'] + 4, sv['x1'] - 4, sv['z1'] - 4), H, 'AP')
for i in range(9): x = sv['x0'] + 44 + i * 3; g.quad(x, sv['z0'] + 9, .14, 6, H + .01, 'PT')
for x, z, w, d in ((sv['x0'] + 20, sv['z'] - 24, 26, 10), (sv['x1'] - 34, sv['z'] + 4, 30, 14)): # garden beds, so the corner is not all tarmac
    g.flat(rounded(x - w / 2, z - d / 2, x + w / 2, z + d / 2, (3, 3, 3, 3)), H + .004, 'GS'); g.flat(rounded(x - w / 2 - .3, z - d / 2 - .3, x + w / 2 + .3, z + d / 2 + .3, (3.3,) * 4).difference(rounded(x - w / 2, z - d / 2, x + w / 2, z + d / 2, (3, 3, 3, 3))), H + .004, 'KB')
cp = B['carpark']; g.flat(rect(cp['x0'] + 3.4, cp['z0'] + 3.4, cp['x1'] - 3.4, cp['z1'] - 3.4), .1501, 'AP')
# the drift yard: painted bays, a big sign on the tarmac, marked corners
lt = D['lot']; x0, x1, z0, z1 = lt['x0'], lt['x1'], lt['z0'], lt['z1']; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
for q in ((x0 + 1, z0 + 1, x1 - 1, z0 + 1.25), (x0 + 1, z1 - 1.25, x1 - 1, z1 - 1), (x0 + 1, z0 + 1, x0 + 1.25, z1 - 1), (x1 - 1.25, z0 + 1, x1 - 1, z1 - 1)): g.flat(rect(*q), .02, 'PG')
g.decal('a0', cx, cz - 2, 34, 17, .018); g.flat(rect(cx - 17.6, cz - 11.1, cx + 17.6, cz + 7.1).difference(rect(cx - 17.1, cz - 10.6, cx + 17.1, cz + 6.6)), .02, 'PT')
for i in range(46): q = (cx + (R.random() - .5) * (x1 - x0 - 50), cz + (R.random() - .5) * (z1 - z0 - 30)); g.quad(*q, 2 + R.random() * 9, 2 + R.random() * 7, .006 + i * .0002, R.choice(('AQ', 'AP')), 0)
def kerb(cx_, cz_, r, a0, a1, w=1.1): # red and white, on the inside of a bend
    n = max(4, int(abs(a1 - a0) * r / 1.5))
    for i in range(n): t, u = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; g.face([(cx_ + q * math.cos(k), .024, cz_ + q * math.sin(k)) for q, k in ((r, t), (r + w, t), (r + w, u), (r, u))], ('R', 'PT')[i % 2], up=(0, 1, 0))
for q in ((-55, -46, 12, 0, 6.283), (52, -46, 13, 0, 6.283), (-44, 56, 14, 0, 6.283), (50, 56, 12, 0, 6.283), (0, -72, 9, 0, 6.283), (0, 34, 24, .5, 2.65), (0, -34, 24, 3.6, 5.8)): kerb(cx + q[0], cz + q[1], *q[2:])
for q in ((-55, -46, 23), (52, -46, 24), (-44, 56, 25), (50, 56, 23)): g.flat(ring(cx + q[0], cz + q[1], q[2], q[2] + .3), .02, 'PT')
for zz in (z0 + 28, z1 - 30): # hatched strips drivers slide round
    for i in range(16): g.quad(cx - 30 + i * 4, zz, .5, 5.2, .02, 'PG', .6)
# roadside stops: a yard, ways in, and what is painted on it
for s in D['stops']:
    p = s['part']; g.flat(rect(p[0] - 1, p[1] - .5, p[2] + 1, p[3] + .5), .15, 'AP'); g.flat(rect(p[0] - 1, p[1] - .5, p[2] + 1, p[3] + .5).difference(rect(p[0] - .75, p[1] - .25, p[2] + .75, p[3] + .25)), .16, 'PT')
    for x, z in s['drive']: # from the street onto the yard
        b = next(b for b in D['blocks'] if b['x0'] - 9 < x < b['x1'] + 9 and b['z0'] - 9 < z < b['z1'] + 9 and b.get('stop') == s['kind']); v = z < b['z0'] or z > b['z1']; q = (x - 4, min(z, p[1]) if z < p[1] else p[3], x + 4, p[1] if z < p[1] else max(z, p[3])) if v else (min(x, p[0]) if x < p[0] else p[2], z - 4, p[0] if x < p[0] else max(x, p[2]), z + 4); g.flat(rect(*q).intersection(rect(b['x0'], b['z0'], b['x1'], b['z1'])), .156, 'AP')
        e = (x, b['z0'] if z < b['z0'] else b['z1']) if v else (b['x0'] if x < b['x0'] else b['x1'], z); k = (-1 if (z if v else x) < (b['z0'] if v else b['x0']) else 1) * .8; q = [(e[0] - 4.3, e[1]), (e[0] + 4.3, e[1]), (e[0] + 4, e[1] + k), (e[0] - 4, e[1] + k)] if v else [(e[0], e[1] - 4.3), (e[0], e[1] + 4.3), (e[0] + k, e[1] + 4), (e[0] + k, e[1] - 4)]; g.face([(a[0], .155 if i < 2 else .012, a[1]) for i, a in enumerate(q)], 'KB', up=(0, 1, 0))
    for i in range(int((p[2] - p[0]) / 3) - 2):
        x = p[0] + 4 + i * 3
        if abs(x - s['x']) > 19 or s['kind'] in ('burger', 'tyres') and abs(x - s['x']) > 13: g.quad(x, p[3] - 3.2 if s['kind'] != 'fuel' else p[3] - 3.2, .13, 5, .165, 'PT')
# ---------------------------------------------------------------- the edge of the city: a sea wall in the south, hedges and rails elsewhere
E = D['E']
for w in D['wall']:
    for (a, c), (d, e) in zip(w, w[1:]):
        L = math.hypot(d - a, e - c); yaw = math.atan2(-(e - c), d - a); m = ((a + d) / 2, (c + e) / 2); south = min(c, e) > E['z1'] - 9; n = (e - c, -(d - a)); k = max(1, math.ceil(L / 60))
        for i in range(k): x, z = a + (d - a) * (i + .5) / k, c + (e - c) * (i + .5) / k; l = L / k; o.box(x, 0, z, l + .02, .82, .42, 'QY', yaw); o.box(x, .82, z, l + .02, .12, .56, 'KB', yaw); (o.box(x, 1.2, z, l + .02, .06, .07, 'T' if south else 'CH', yaw), o.box(x, 1.5, z, l + .02, .07, .08, 'T' if south else 'CH', yaw))
        for i in range(int(L / 3)): u = (i + .5) / int(L / 3); o.box(a + (d - a) * u, .9, c + (e - c) * u, .08, .62, .08, 'T' if south else 'CH', yaw)
ZE = E['z1']; g.flat(rect(E['x0'], ZE + .2, E['x1'] + 6, 353), .14, 'QY'); g.flat(rect(E['x0'], 352, E['x1'] + 6, 353), .16, 'PG' if False else 'KB'); g.face([(E['x0'], -1.2, 353), (E['x1'] + 6, -1.2, 353), (E['x1'] + 6, .16, 353), (E['x0'], .16, 353)], 'QD', up=(0, 0, 1))
for x in range(-500, 516, 12): o.box(x, .14, 351.4, .5, .5, .5, 'D'); o.box(x, .6, 351.4, .7, .16, .7, 'D'); o.box(x + 6, -.7, 353.15, 1.4, .8, .3, 'K')
g.flat(rect(E['x0'] - 1, -358, E['x1'] + 2, E['z0'] - .2), .02, 'PW'); g.flat(rect(E['x1'] + .2, -341, 531.8, 106), .02, 'PW'); g.flat(rect(E['x1'] + .2, 124, 531.8, 341), .02, 'PW')
g.done(); o.done()
from slim import slim
bpy.ops.export_scene.gltf(filepath=HERE + '/map.glb', export_format='GLB', export_materials='NONE', export_yup=True, export_animations=False); print('map.glb', slim(HERE + '/map.glb'))
