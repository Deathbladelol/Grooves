# Puts the whole free roam map together in Blender and takes pictures of it.
#   python render_map.py map.json out_folder [day|night] [view ...]     needs city.blend and map.glb
import bpy, json, re, sys, os, math, random
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); D = json.load(open(sys.argv[1])); OUT = sys.argv[2]; NIGHT = len(sys.argv) > 3 and sys.argv[3] == 'night'; VIEWS = sys.argv[4:] or ['top', 'air']
bpy.ops.wm.open_mainfile(filepath=HERE + '/city.blend'); PART = {m.name: m for m in bpy.data.meshes}
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
import look; from look import lin
SC = bpy.context.scene; COL = SC.collection; R = random.Random(4); pi = math.pi
W, H, SA = (int(v) for v in os.environ.get('SIZE', '1920,1200,32').split(',')); look.setup(NIGHT, SA, W, H); CITY = bpy.data.materials['City']
def flatmat(name, col, emit=0, rough=.9, noise=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = lin(col); b.inputs['Roughness'].default_value = rough; b.inputs['Emission Color'].default_value = lin(col); b.inputs['Emission Strength'].default_value = emit
    if noise: N = m.node_tree.nodes; L = m.node_tree.links; t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = noise; g = N.new('ShaderNodeNewGeometry'); L.new(g.outputs['Position'], t.inputs['Vector']); x = N.new('ShaderNodeMixRGB'); c = lin(col); x.inputs[1].default_value = tuple(v * .72 for v in c[:3]) + (1,); x.inputs[2].default_value = tuple(min(1, v * 1.3) for v in c[:3]) + (1,); L.new(t.outputs[0], x.inputs[0]); L.new(x.outputs[0], b.inputs['Base Color'])
    return m
def put(n, x, y, z, yaw=0, s=1, c=None, sc=None):
    me = PART.get(n)
    if not me: raise SystemExit('no part ' + n)
    o = bpy.data.objects.new(n, me); o.matrix_world = Matrix.Translation((x, -z, y)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Diagonal((*(sc or ((s[0], s[2], s[1]) if isinstance(s, (list, tuple)) else (s, s, s))), 1)); o.color = lin(c) if c else (1, 1, 1, 1); COL.objects.link(o); return o
def mesh(name, v, f, mat, smooth=False): me = bpy.data.meshes.new(name); me.from_pydata([(p[0], -p[2], p[1]) for p in v], [], f); me.materials.append(mat); smooth and me.shade_smooth(); o = bpy.data.objects.new(name, me); COL.objects.link(o); return o
def ribbon(name, S, prof, mat): # prof: [(sideways, up)]
    v, f, n = [], [], len(prof)
    for i, p in enumerate(S):
        a, b = S[max(0, i - 1)], S[min(len(S) - 1, i + 1)]; tx, tz = b[0] - a[0], b[2] - a[2]; l = math.hypot(tx, tz) or 1; tx /= l; tz /= l; v += [(p[0] - tz * q, p[1] + h, p[2] + tx * q) for q, h in prof]
    f = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(len(S) - 1) for j in range(n - 1)]; return mesh(name, v, f, mat)
# ---- ground
bpy.ops.import_scene.gltf(filepath=HERE + '/map.glb')
for o in list(bpy.data.objects):
    if o.name[:2] in ('g_', 'o_') and o.type == 'MESH': o.data.materials.clear(); o.data.materials.append(CITY)
from shapely.geometry import Polygon, box as rect
from shapely.ops import unary_union
import shapely
hole = unary_union([Polygon(p).buffer(0) for p in D['dips']]); E = D['E']; tar = flatmat('tar', '#35334f' if not NIGHT else '#2a2848', 0, .35 if NIGHT else .8, .35)
def sheet(g, y, m):
    v, f = [], []
    for t in shapely.constrained_delaunay_triangles(g).geoms: i = len(v); v += [(x, y, z) for x, z in t.exterior.coords[:3]]; f.append((i, i + 1, i + 2))
    return mesh('sheet', v, f, m)
sheet(rect(E['x0'] - 2, -341.5, 533, 353).difference(hole), 0, tar); F = D['field']; lawn, waste, run = flatmat('lawn', '#5fae6c', 0, 1, .2), flatmat('waste', '#58a25c', 0, 1, .06), flatmat('run', '#4a4866', 0, .9, .1)
sheet(rect(532, F['z0'], F['x1'], F['z1']), -.02, lawn); sheet(rect(500, -341, 1300, 420), -.3, waste); sheet(rect(F['sx'] - 16, F['z0'], F['sx'] + 16, F['z1']), .01, run); sheet(rect(632, -15, F['x1'], F['z1']), .01, run)
sea = flatmat('sea', '#2f8fc4' if not NIGHT else '#1b2360', 0, .12, .02); mesh('sea', [(-2600, .06, 353), (1600, .06, 353), (1600, .06, 1900), (-2600, .06, 1900)], [(0, 1, 2, 3)], sea); mesh('sea2', [(-2600, -.4, 330), (E['x0'], -.4, 330), (E['x0'], -.4, 1900), (-2600, -.4, 1900)], [(0, 1, 2, 3)], sea)
def land(L, m): nx = L['nx']; h = L['h']; nz = len(h) // nx; return mesh('land', [(L['x0'] + i * L['step'], h[j * nx + i] - .2, (L['z0'] + (j if L is D['wild'] else -j) * L['step'])) for j in range(nz) for i in range(nx)], [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(nz - 1) for i in range(nx - 1)], m, True)
land(D['land'], flatmat('hill', '#58a25c', 0, 1, .06)); q = flatmat('wild', '#58a25c', 0, 1, .06); N, L_ = q.node_tree.nodes, q.node_tree.links; w = land(D['wild'], q)
sand = flatmat('sand', '#ecd2a0', 0, 1, .3); w.data.materials.append(sand); W0 = D['wild']; nx = W0['nx']
def wh(x, z): # height of the countryside between the points of its grid
    u, v = (x - W0['x0']) / W0['step'], (z - W0['z0']) / W0['step']; nz = len(W0['h']) // nx; i, j = max(0, min(nx - 2, int(u))), max(0, min(nz - 2, int(v))); a, b = min(1, max(0, u - i)), min(1, max(0, v - j)); h = W0['h']; return (h[j * nx + i] * (1 - a) + h[j * nx + i + 1] * a) * (1 - b) + (h[(j + 1) * nx + i] * (1 - a) + h[(j + 1) * nx + i + 1] * a) * b
xs = [W0['x0'] + i * 4 for i in range(int((nx - 1) * W0['step'] / 4) + 1)]; ks = [i / 14 for i in range(15)]; edge = lambda x: max(354 + 6 * math.sin(x * .02) + 1.6 * math.sin(x * .19), 372 + math.sqrt(5476 - (x + 1268) ** 2) * .55 if abs(x + 1268) < 74 else 0)
mesh('beach', [(x, wh(x, z) - .12, z) for x in xs for z in [edge(x) + (W0['z0'] + (len(W0['h']) // nx - 1) * W0['step'] - edge(x)) * k for k in ks]], [(i * 15 + j, i * 15 + j + 1, (i + 1) * 15 + j + 1, (i + 1) * 15 + j) for i in range(len(xs) - 1) for j in range(14)], sand, True)
road, wall, rail, dirt = flatmat('road', '#4b4868', 0, .8, .2), flatmat('wall', '#b9b6c8'), flatmat('neon', '#ff4fb0', 2 if NIGHT else .3), flatmat('dirt', '#a07b52', 0, 1, .5)
for r in D['roads']:
    if r['deep']:
        S_ = r['S']; k = [i for i, p in enumerate(S_) if p[1] < -.05]
        for a, b in ((k[0], next(i for i in k if S_[i][1] < -6.4)), (max(i for i in k if S_[i][1] < -6.4), k[-1])): q = S_[a:b + 1]; ribbon('sub', q, [(-7.2, 0), (7.2, 0)], road); [mesh('sw', [v for i, p in enumerate(q) for v in (lambda t: ((p[0] - t[1] * s * 7.25, p[1], p[2] + t[0] * s * 7.25), (p[0] - t[1] * s * 7.25, .8, p[2] + t[0] * s * 7.25)))((lambda u, w: ((w[0] - u[0]) / math.hypot(w[0] - u[0], w[2] - u[2]), (w[2] - u[2]) / math.hypot(w[0] - u[0], w[2] - u[2])))(q[max(0, i - 1)], q[min(len(q) - 1, i + 1)]))], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(q) - 1)], wall) for s in (-1, 1)]
        continue
    h = r['half']; ribbon(r['name'], r['S'], [(-h, .06), (h, .06)], road); ribbon('w', r['S'], [(-h, .06), (-h, .95), (-h - .35, .95), (-h - .35, -.9), (h + .35, -.9), (h + .35, .95), (h, .95), (h, .06)], wall) if r['name'] == 'express' else [ribbon('w', r['S'], [(k * (h + .1), .1), (k * (h + .1), .8)], wall) for k in (-1, 1)]; [ribbon('d', r['S'][::1], [(q - .12, .1), (q + .12, .1)], flatmat('pt', '#e8e6f2')) for q in (0,)]
    if r['name'] == 'express':
        for i, p in enumerate(r['S'][6:-6]):
            if i % 9 == 0 and p[1] > 3: mesh('pier', [(p[0] + a, y, p[2] + b) for y in (0, p[1] - .9) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], wall)
for r in D['wroads']: ribbon('wr', r['S'], [(-r['half'], .12 if r['kind'] == 'tar' else .08), (r['half'], .12 if r['kind'] == 'tar' else .08)], road if r['kind'] == 'tar' else dirt)
# ---- buildings, everything on the streets, and the big landmarks
for p in D['plots']: put(p['n'], p['x'], p['y'], p['z'], p['yaw'], c=p['c'], sc=(p['sd'], p['sw'], p['sh']))
LOWC = ('#c9785a', '#dfe3f0', '#7fb8b4', '#d3b27a')
for i, b in enumerate(D['low']): put('low_%d' % i, (b[0] + b[2]) / 2, .14, (b[1] + b[3]) / 2, 0, c=LOWC[i])
TINTS = ['#e8203a', '#18a8c9', '#ffc21f', '#f4f0fa', '#5b4bd6', '#2fae7c', '#ff7a2b', '#ff8ac0']
for p in D['props']: put(p['n'], p['x'], p['y'], p['z'], p['yaw'], p['s'], p.get('c') or R.choice(TINTS))
for x, z, yaw, _ in D['poles']: put('pole', x, .1, z, yaw)
for i, (x, z) in enumerate(D['tubs']): put('treebox', x, .14, z, i * 1.3)
KIND = ['v_sedan', 'v_kei', 'v_van', 'v_taxi', 'v_truck', 'v_bus']
for p in D['parked']: put(KIND[p['kind']], p['x'], p.get('y') or 0, p['z'], p['h'], c=TINTS[p['col']])
for b in D['boxes']: [put('container', b['x'], k * 2.62, b['z'], 0 if b['along'] else pi / 2, c=TINTS[(k * 3 + int(b['x'])) % 8]) for k in range(b['n'])]
r = D['rail']; x = r['x0']
while x < r['x1']: put('rail_deck', x + 4, 0, r['z']); x += 8
for x in r['frames']: put('rail_frame', x, 0, r['z'])
put('rail_station', r['station'], 0, r['z']); A = D['arcade']; n = round((A['x1'] - A['x0']) / 8); k = (A['x1'] - A['x0']) / n; [put('arcade_bay', A['x0'] + k * (i + .5), 0, A['z'], 0, (k / 8, 1, 1)) for i in range(n)]; [put('arcade_gate', x, 0, A['z']) for x in (A['x0'] - .4, A['x1'] + .4)]
STOP = dict(fuel='stop_fuel', wash='stop_wash', burger='stop_burger', tyres='stop_tyres'); [put(STOP[s['kind']], s['x'], .16, s['z'], s['yaw']) for s in D['stops']]; [put('jobstand' if s['kind'] == 'parcel' else 'taxistand', s['sx'], .14, s['sz'], s['yaw']) for s in D['stands']]
v = D['SV']; put('hero_garage', v['gx'], .14, v['gz'], pi); put('station', v['px'], .14, v['pz']); put('koban', v['kx'] - 4.4, .14, v['kz'], pi); C = D['CP']; conc, slab = flatmat('conc', '#b7b2cc'), flatmat('slab', '#8d89a6')
def block(x, y, z, w, h, d, m): mesh('b', [(x + a * w / 2, y + k * h, z + b * d / 2) for k in (0, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], m)
for f in range(1, C['n'] + 1): block(C['x'], f * C['F'] - .35, C['z'], 70, .35, 52, slab); [block(C['x'] + a, f * C['F'], C['z'] + b, w, 1, d, conc) for a, b, w, d in ((0, -26, 70, .4), (0, 26, 70, .4), (-35, 0, .4, 52), (35, 0, .4, 52))]
for f in range(C['n'] + 1): [put(k + str(f), C['x'], f * C['F'] + (.001 if f else .15), C['z']) for k in ('cp_', 'cpp_')]
u = D['roof']
for a, b in u['bays']: n = max(1, round((b - a) / 6)); l = (b - a) / n; [put('gang', a + (i + .5) * l, u['y'] + .02, u['z'], 0, (l / 6, 1, 1)) for i in range(n)]
for x, z, n in ((-30, -186, 'roof_units'), (20, -186, 'roof_garden'), (98, -186, 'roof_tank'), (150, -186, 'roof_hut'), (-28, -130, 'roof_garden'), (24, -130, 'roof_units'), (100, -132, 'roof_garden'), (150, -130, 'roof_tank'), (-14, -178, 'roof_garden'), (36, -140, 'roof_units'), (110, -180, 'roof_garden'), (160, -140, 'roof_units')): put(n, x, u['y'], z)
[block(C['x'] + a, 0, C['z'] + b, .8, C['n'] * C['F'], .8, conc) for a in range(-32, 33, 16) for b in range(-22, 23, 11)]; pk = D['park']; red, wht = flatmat('red', '#ff4a3d'), flatmat('wht', '#fff3ea')
for i in range(13): # the tower
    f = lambda y: 1.1 + 10 * (1 - min(1, y / 78)) ** 2.1; y0, y1 = i * 6, i * 6 + 6; a, b = f(y0), f(y1); m = wht if i // 2 % 2 else red
    for s, t in ((1, 1), (1, -1), (-1, 1), (-1, -1)): e = .7 - i * .04; mesh('t', [(pk['x'] + s * q + u * e, y, pk['z'] + t * q + w_ * e) for q, y in ((a, y0), (b, y1)) for u, w_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m)
    [block(pk['x'], y1 - .3, pk['z'] + s * b, 2 * b, .6, .6, m) for s in (-1, 1)]; [block(pk['x'] + s * b, y1 - .3, pk['z'], .6, .6, 2 * b, m) for s in (-1, 1)]
block(pk['x'], 30, pk['z'], 11, 4, 11, wht); block(pk['x'], 60.5, pk['z'], 6, 3, 6, wht); block(pk['x'], 78, pk['z'], 1, 22, 1, red); [put('torii', x, .14, z, yaw, 1.25) for x, z, yaw in ((pk['x'], pk['z0'] + 6, pi / 2), (pk['x'], pk['z1'] - 6, pi / 2), (pk['x0'] + 6, pk['z'], 0), (pk['x1'] - 6, pk['z'], 0))]
a = D['air']; [put('hangar', x, 0, z) for x, z in a['hangars']]; put('terminal', a['terminal'][0], 0, a['terminal'][1]); put('ctower', a['tower'][0], 0, a['tower'][1]); [put('jet', *(lambda j: (j[0], 0, j[1], j[2]))(j), c='#e8203a') for j in a['jets']]; [put('stand', x, 0, z) for x, z in a['stand']]; [put('boat', -380 + i * 92 + R.random() * 20, .1, 415 + R.random() * 90, R.random() * 6, 1.6) for i in range(9)]; [put('crane', x, 0, 373, pi / 2 if x > 0 else -pi / 2) for x in (-250, -110, 330)]
u = D['run']; n = round((u['x2'] - u['x1']) / 8); k = (u['x2'] - u['x1']) / n; [put('run_bay', u['x1'] + (i + .5) * k, u['h'], u['z'], 0, (k / 8, 1, 1)) for i in range(n)]; mesh('ramp', [(u['x0'], .05, u['z'] - 4), (u['x1'], u['h'], u['z'] - 4), (u['x1'], u['h'], u['z'] + 4), (u['x0'], .05, u['z'] + 4)], [(0, 1, 2, 3)], flatmat('or', '#ff7a2b')); x = u['x0'] + 24
while x < -67: h = (x - u['x0']) * u['h'] / (u['x1'] - u['x0']); put('run_leg', x, 0, u['z'], 0, (1, h - .5, 1)); x += 16
# trees: a trunk and a few round clumps, or a stack of cones
def tree(name, cols, pine=False):
    bm_v, bm_f = [], []; import bmesh; b = bmesh.new()
    if pine: [bmesh.ops.create_cone(b, segments=8, radius1=2.5 - i * .6, radius2=.1, depth=3.4, matrix=Matrix.Translation((0, 0, 2.6 + i * 1.7)), cap_ends=True) for i in range(3)]
    else: [bmesh.ops.create_icosphere(b, subdivisions=2, radius=q, matrix=Matrix.Translation((x, y, z))) for x, y, z, q in ((0, 0, 4.6, 1.9), (1.4, .6, 3.9, 1.4), (-1.2, .9, 4, 1.5), (.1, -1.4, 3.8, 1.4))]
    me = bpy.data.meshes.new(name); [setattr(f, 'material_index', 0) for f in b.faces]; n = len(b.faces); bmesh.ops.create_cone(b, segments=6, radius1=.3, radius2=.2, depth=3.4, matrix=Matrix.Translation((0, 0, 1.6))); b.faces.ensure_lookup_table(); [setattr(f, 'material_index', 1) for f in b.faces[n:]]; b.to_mesh(me); me.materials.append(flatmat(name, cols[0])); me.materials.append(flatmat(name + 't', cols[1])); me.shade_smooth(); PART[name] = me
tree('cherry', ('#ff9fd0', '#5d4560')); tree('oak', ('#5fae5c', '#5d4540')); tree('pine', ('#2f8f6c', '#4d3a40'), True)
for t in D['trees']: put('cherry', t['x'], .1, t['z'], R.random() * 6, t['s'] * 1.15)
for k_, x, y, z, s in D['wtrees']: x > -1410 and z > -340 and k_ in ('pine', 'cherry') and put(k_, x, y, z, R.random() * 6, s)
for t in D['greens']: put(t['n'], t['x'], .14, t['z'], t['yaw'], t['s'])
for i in D['witems']: i['n'] in PART and put(i['n'], i['x'], i['y'] + (1.7 if i['n'] in ('wheat', 'crop', 'sunflowers') else 0), i['z'], i['yaw'], i['s'], i.get('c'))
L = D['land']; roads = [p for r in D['roads'] if r['name'] in ('hill', 'pass') for p in r['S'][::3]]; c = 0
for _ in range(9000): # woods on the hills
    x, z = -600 + R.random() * 1200, -366 - R.random() * 740; i, j = round((x - L['x0']) / 16), round((L['z0'] - z) / 16)
    if c > 1500: break
    if min((p[0] - x) ** 2 + (p[2] - z) ** 2 for p in roads) < 196: continue
    put('cherry' if R.random() < .12 else 'pine', x, L['h'][j * L['nx'] + i] - .5, z, R.random() * 6, 1.1 + R.random()); c += 1
if 'map' in VIEWS: # the picture behind the map screen: woods and meadow where the drivable land ends, so nothing looks cut off
    L = D['land']; nx = L['nx']; nz = len(L['h']) // nx; hill = bpy.data.materials['hill']; zj = lambda j: L['z0'] - j * L['step']; x1_ = L['x0'] + (nx - 1) * L['step']
    for xa, xb, c in ((L['x0'] - 1000, L['x0'], 0), (x1_, x1_ + 900, nx - 1)): mesh('far', [(x, L['h'][j * nx + c] - .2, zj(j)) for j in range(nz) for x in (xa, xb)], [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(nz - 1)], hill, True)
    mesh('far_w', [(-2400, -.6, -346), (-1380, -.6, -346), (-1380, -.6, 350), (-2400, -.6, 350)], [(3, 2, 1, 0)], hill); mesh('far_s', [(-2400, -.2, 345), (-1370, -.2, 345), (-1370, -.2, 412), (-2400, -.2, 412)], [(3, 2, 1, 0)], bpy.data.materials['sand'])
    for _ in range(4200):
        x, z = -1420 + R.random() * 2200, -1040 + R.random() * 700; j = min(nz - 1, max(0, round((L['z0'] - z) / L['step'])))
        if x > L['x0'] - 8 and x < x1_ + 8: continue
        put('cherry' if R.random() < .06 else 'pine', x, L['h'][j * nx + (0 if x < 0 else nx - 1)] - .6, z, R.random() * 6, 1.1 + R.random())
# whatever else the game puts down (a list made by the game itself): the pier, the lighthouse, farms, signs
if os.environ.get('ITEMS'):
    have = {o.name.split('.')[0] for o in COL.objects}; new = []
    for n, l in json.load(open(os.environ['ITEMS'])).items():
        if n in have or n not in PART or re.match('grass|fern|reeds|pine|sakura|bush|flowers|mushrooms|sub_|gallery|roofarrow', n): continue
        new.append(n); [put(n, x, y, z, yaw, s_, c) for x, y, z, yaw, s_, c in l]
    put('cpp_pier', -700, 3.2, 469, pi / 2); mesh('ramp', [(-706, wh(-706, 352) + .1, 352), (-694, wh(-694, 352) + .1, 352), (-694, 3.2, 372.4), (-706, 3.2, 372.4)], [(3, 2, 1, 0)], flatmat('plank', '#c98a55')); print('from the game:', ' '.join(new))
print(len(bpy.data.objects), 'objects')
if os.environ.get('PART'): x0, y0, x1, y1 = (float(v) for v in os.environ['PART'].split(',')); q = SC.render; q.use_border = True; q.border_min_x, q.border_max_x, q.border_min_y, q.border_max_y = x0, x1, 1 - y1, 1 - y0 # only this share of the picture, from the top left
V = dict(top=((0, 0, 1500), (0, .001, 0), 40, 1090), map=((-320, 200, 2600), (-320, 200.001, 0), 40, 2160), full=((-190, 170, 2600), (-190, 170.001, 0), 40, 2150), air=((-600, -780, 440), (40, -10, -40), 38), sea=((250, -760, 230), (-30, 40, 0), 34), centre=((330, -330, 170), (0, 30, 10), 32), neon=((-60, 20, 95), (-260, 190, 0), 30), old=((-250, 90, 80), (-440, 250, 0), 30), harbour=((60, -420, 60), (-200, -200, 10), 32), works=((560, -330, 90), (420, -130, 0), 30), street=((-228, 95, 2.2), (-228, 300, 9), 24), alley=((-198, 57, 2.0), (-198, 200, 6), 24))
for n in VIEWS: c = V[n]; look.cam(c[0], c[1], c[2], c[3] if len(c) > 3 else None); SC.camera.data.clip_end = 8000; SC.camera.data.clip_start = .2 if n in ('street', 'alley') else 5; look.shot(f"{OUT}/map_{n}{'_night' if NIGHT else ''}.png"); print('drew', n)
if os.environ.get('SAVE'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE'], compress=True)
