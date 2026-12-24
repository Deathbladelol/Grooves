# Builds the free roam city kit in Blender: python build_city.py  ->  city.glb, city.blend, city.palette.json
# Axes while modelling: +X forward (or out of the wall, towards the street), +Y left, +Z up. Metres.
# Every part is coloured from one palette strip, so the whole kit draws with a single material.
import bpy, bmesh, math, json, os, random
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); pi = math.pi
PAL = dict(W='#f4f0fa', C='#ffe9cf', L='#8d86c4', M='#5c5594', D='#3a3568', K='#1b1836', R='#e8203a', O='#ff7a2b', Y='#ffc21f', G='#2fae7c', T='#18a8c9', B='#3a56d6', P='#7a4bd6', PK='#ff6fae',
  BR='#6b4038', WD='#c98a55', SK='#ffd9bd', S2='#b97a58', HR='#33204a', GL='#1a2346', CH='#c3c7dc', TY='#191727', LF='#3f9c70', SA='#ff9fd0', ST='#a59fce', RU='#b0563c', TI='#ffffff', TJ='#b4b0c8',
  eW='#ffdf9a', eC='#7fefff', eR='#ff2440', eY='#ffd23c', eP='#ff4fb0', eB='#3f7bff', eG='#2fffa0', eS='#ffc982',
  # the buildings (houses.py). T_ takes the colour of the plot; the second letter picks the surface the shader draws on it
  TW='#ffffff', TD='#c6c0d2', TB='#ffffff', TT='#ffffff', TS='#ffffff', TP='#ffffff', RF='#56617e', RR='#b9583f', RG='#4a9482', FL='#9a9db0', CC='#d2cdd9', CD='#9c97ae', WO='#80503a', WL='#dcab78', CM='#aebecb', CR='#bd7152', AS='#5b5776', GR='#7cba5e', G2='#35865d', G3='#97cc5e', SD='#ecd7a8', NV='#2a3a70', CE='#fff3dc', MR='#97304a', GY='#e2e3ec',
  # the ground (build_map.py): paving for each part of town, road markings, kerbs, setts, grass, quay
  PV='#b4b0c4', PO='#c2ad92', PN='#a79cc0', PC='#c6c4d2', PH='#b98f7c', PW='#a5a6b0', SE='#7d7893', SO='#94806f', AP='#4a4868', AQ='#3d3b58', PT='#e6e4f0', PG='#ffc94a', IR='#3c3a55', KB='#cfccda', TC='#dfae3a', GS='#5fae6c', GD='#4c9a62', EA='#a98a63', QY='#aeacbc', QD='#86849a', BK='#6d8f4e', WX='#bd7f4c', WY='#d49a62')
NAMES = list(PAL); EMIT = {'eW': .78, 'eS': .62, 'eC': .9, 'eR': 1, 'eY': 1, 'eP': 1, 'eB': 1, 'eG': 1}; GLOSS = {'GL', 'CH', 'TI', 'W'}; TINT = {'TI', 'TJ', 'TW', 'TD', 'TB', 'TT', 'TS', 'TP'}; SURF = {'TB': 40, 'TT': 80, 'TS': 120, 'WO': 120, 'WL': 120, 'RF': 160, 'RR': 160, 'RG': 160, 'CM': 200, 'CR': 200, 'TP': 230, 'PV': 20, 'PO': 20, 'PN': 20, 'PC': 20, 'PW': 20, 'QY': 20, 'PH': 60, 'SE': 60, 'SO': 60, 'GS': 100, 'GD': 100, 'BK': 100, 'AP': 140, 'AQ': 140, 'EA': 140, 'QD': 140}
SHEET = 2048; CELL = lambda i: ((i * 16 + 8) / SHEET, 16 / SHEET) # signs.png, with the palette along its foot
OUT = []; LOD = dict(shop_=1.3, balcony=1.02, v_=.62, winbox=.5, roof_=1.1, bikes=.6, vend=.8, p_=.24, stand=1.0, jet=1.2, hangar=2.2, teahouse=1.3, sub_station=1.2, stop_=1.1, farmhouse=1.2, barn=1.3, lighthouse=1.2, pier_=1.1, palm=.9, beachbar=1.0, beachhut=.8, crop=1.2, sunflowers=.5, tractor=.7, cow=.5, windpump=1.2, greenhouse=2, cottage=1.1, village_shop=1.0, windmill=1.0, vegpatch=.5, pond=.55, coop=.6, sheep=.3, horse=.3, farmtruck=.6, farmstall=.7, haywagon=.7, camper=.7, tent=.9, watchtower=1.4, icevan=.6, surfshop=1.4, fishboat=.7, rallyvan=.7, towel=.3, boardwalk=.4, stonewall=.5, playslide=.6, fern=.3, mushrooms=.2)
class Part:
    def __init__(s, name): s.name = name; s.bm = bmesh.new(); s.m = Matrix(); s.sz = s.bm.faces.layers.float.new('size')
    def _add(s, verts, col, smooth=False):
        fs = {f for v in verts for f in v.link_faces}
        vs = [v.co for f in fs for v in f.verts]; big = max(max(c[i] for c in vs) - min(c[i] for c in vs) for i in range(3)) + (9 if EMIT.get(col) else 0) * (len(fs) < 60)
        for f in fs: f.material_index = NAMES.index(col); f.smooth = smooth; f[s.sz] = big
        bmesh.ops.transform(s.bm, matrix=s.m, verts=list({v for f in fs for v in f.verts})); return s
    def box(s, x, y, z, w, d, h, col, bev=0, rot=None, seg=1): # centre x,y; z = bottom
        g = bmesh.ops.create_cube(s.bm, size=1)['verts']; bmesh.ops.transform(s.bm, matrix=Matrix.Diagonal((w, d, h, 1)), verts=g)
        if bev: r = bmesh.ops.bevel(s.bm, geom=list({e for v in g for e in v.link_edges}), offset=bev, segments=seg, affect='EDGES', profile=.7); g = list({v for v in r['verts']} | {v for v in g if v.is_valid}); g = list({v for v0 in g for f in v0.link_faces for v in f.verts})
        m = Matrix.Translation((x, y, z + h / 2)); m = m @ rot if rot else m; bmesh.ops.transform(s.bm, matrix=m, verts=g); return s._add(g, col)
    def tube(s, a, b, r, col, n=10, r2=None, caps=True):
        a, b = Vector(a), Vector(b); d = b - a; g = bmesh.ops.create_cone(s.bm, cap_ends=caps, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length)['verts']
        bmesh.ops.transform(s.bm, matrix=Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=g); return s._add(g, col, n > 6)
    def ball(s, x, y, z, r, col, sc=(1, 1, 1), n=10, lump=0, seed=1):
        g = bmesh.ops.create_uvsphere(s.bm, u_segments=n, v_segments=max(4, n * 2 // 3), radius=r)['verts']; R = random.Random(seed)
        for v in g: v.co = Vector((v.co.x * sc[0], v.co.y * sc[1], v.co.z * sc[2])) * (1 + lump * (R.random() - .5)) + Vector((x, y, z))
        return s._add(g, col, True)
    def ext(s, pts, y0, y1, col, bev=0, axis='Y'): # profile in x,z pushed along y
        a = [s.bm.verts.new((p[0], y0, p[1])) for p in pts]; b = [s.bm.verts.new((p[0], y1, p[1])) for p in pts]; n = len(pts); fs = [s.bm.faces.new(a), s.bm.faces.new(b[::-1])]
        for i in range(n): fs.append(s.bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n])))
        bmesh.ops.recalc_face_normals(s.bm, faces=fs); g = a + b
        if bev: r = bmesh.ops.bevel(s.bm, geom=list({e for f in fs for e in f.edges}), offset=bev, segments=2, affect='EDGES', profile=.6); g = [v for v in s.bm.verts if v.is_valid and any(f in r['faces'] or f in fs for f in v.link_faces)]; g = list({v for v0 in g for f in v0.link_faces for v in f.verts})
        return s._add(g, col)
    def ring(s, x, y, z, R, r, col, axis='X', n=20, k=6):
        vs = []; 
        for i in range(n):
            t = 2 * pi * i / n; row = []
            for j in range(k):
                u = 2 * pi * j / k; q = R + r * math.cos(u); p = (r * math.sin(u), q * math.cos(t), q * math.sin(t)); p = p if axis == 'X' else (p[1], p[0], p[2]) if axis == 'Y' else (p[1], p[2], p[0]); row.append(s.bm.verts.new((x + p[0], y + p[1], z + p[2])))
            vs.append(row)
        fs = [s.bm.faces.new((vs[i][j], vs[(i + 1) % n][j], vs[(i + 1) % n][(j + 1) % k], vs[i][(j + 1) % k])) for i in range(n) for j in range(k)]; bmesh.ops.recalc_face_normals(s.bm, faces=fs); return s._add([v for r_ in vs for v in r_], col, True)
    def at(s, x=0, y=0, z=0, yaw=0, k=1): s.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Scale(k, 4); return s
    def done(s): # full detail, plus a lighter copy without the small pieces for use in the distance
        cut = next((c for k, c in LOD.items() if s.name.startswith(k)), 0)
        if cut:
            b = s.bm.copy(); s.bake(s.name, s.bm); z = b.faces.layers.float['size']; bmesh.ops.delete(b, geom=[f for f in b.faces if f[z] < cut], context='FACES'); return s.bake(s.name + '_lo', b)
        return s.bake(s.name, s.bm)
    def bake(s, name, bm):
        s.name, s.bm = name, bm; me = bpy.data.meshes.new(s.name); uv = s.bm.loops.layers.uv.new('UVMap')
        for f in s.bm.faces:
            for l in f.loops: l[uv].uv = CELL(f.material_index)
            f.material_index = 0
        bmesh.ops.triangulate(s.bm, faces=s.bm.faces); s.bm.to_mesh(me); s.bm.free(); me.set_sharp_from_angle(angle=math.radians(75 if s.name.startswith(('treebox', 'hedge', 'sakura', 'roof_garden', 'winbox')) else 38)); me.materials.append(MAT); o = bpy.data.objects.new(s.name, me); bpy.context.collection.objects.link(o); OUT.append((s.name, len(me.polygons))); return o
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np, sys
sys.path.insert(0, HERE)
hexc = lambda h: [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
art = bpy.data.images.load(HERE + '/signs.png'); px = np.empty(SHEET * SHEET * 4, np.float32); art.pixels.foreach_get(px); px = px.reshape(SHEET, SHEET, 4); px[..., 3] = 1
for i, k in enumerate(NAMES): px[:32, i * 16:i * 16 + 16, :3] = hexc(PAL[k])
sheet = bpy.data.images.new('city_sheet', SHEET, SHEET); sheet.pixels.foreach_set(px.ravel()); sheet.update(); sheet.pack(); bpy.data.images.remove(art)
MAT = bpy.data.materials.new('City'); MAT.use_nodes = True; tn = MAT.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = sheet; MAT.node_tree.links.new(tn.outputs[0], MAT.node_tree.nodes['Principled BSDF'].inputs[0])
part = Part
def ry(a): return Matrix.Rotation(a, 4, 'Y')
def rx(a): return Matrix.Rotation(a, 4, 'X')

# ---------------------------------------------------------------- shopfronts: 7.6 m wide, wall at x = 0, street towards +x
def shell(p, frame, inside='eW', deep=.05):
    for y in (-3.65, 3.65): p.box(.12, y, 0, .34, .34, 3.9, frame, .03)
    p.box(.16, 0, 3.0, .42, 7.64, .16, frame, .02).box(.2, 0, 3.95, .55, 7.7, .14, frame, .03).box(.1, 0, 0, .3, 7.4, .28, 'M').box(.08, 0, 3.12, .26, 7.3, .84, 'K')
    p.box(-.02, 0, .28, .06, 7.1, 2.74, inside); return p
def lantern(p, x, y, z, r=.2, c='eR'): p.ball(x, y, z, r, c, (1, 1, 1.25), 10).tube((x, y, z + r * 1.1), (x, y, z + r * 1.4), r * .5, 'K', 8).tube((x, y, z - r * 1.4), (x, y, z - r * 1.1), r * .5, 'K', 8).tube((x, y, z + r * 1.4), (x, y, z + r * 2.2), .015, 'K', 4)
def sliding(p, y, w=1.7, col='BR'):
    p.box(.08, y, .06, .08, w, 2.6, 'eS')
    for k in (-.5, 0, .5): p.box(.14, y + k * w, .06, .08, .08, 2.7, col)
    for z in (.1, .95, 1.75, 2.6): p.box(.14, y, z, .07, w, .06, col)
def plant(p, x, y, r=.28, c='LF'): p.tube((x, y, 0), (x, y, .38), r * .7, 'RU', 10, r * .9).ball(x, y, .62, r * 1.15, c, (1, 1, 1.1), 8, .35, int(y * 9))
def stool(p, x, y, c='R'): p.tube((x, y, .48), (x, y, .56), .19, c, 12).tube((x, y, 0), (x, y, .5), .035, 'CH', 6).tube((x, y, 0), (x, y, .03), .16, 'CH', 10)
p = shell(part('shop_ramen'), 'BR', 'eS'); sliding(p, -1.9)
for i in range(5): p.box(.34, -2.7 + i * .42, 2.2, .03, .38, .72, 'R' if i % 2 == 0 else 'W')
p.box(.42, 1.3, 1.02, .62, 4.2, .1, 'WD', .02).box(.22, 1.3, .1, .3, 4.2, .92, 'BR').box(.5, 1.3, 2.62, .95, 4.6, .07, 'R', 0, ry(.22))
for i in range(4): stool(p, .95, -.1 + i * .95); lantern(p, .62, -.3 + i * 1.05, 2.3)
for i in range(3): p.tube((.42, .2 + i * 1.1, 1.12), (.42, .2 + i * 1.1, 1.28), .1, 'W', 10, .17)
p.box(.55, -3.2, 0, .42, .5, 1.0, 'K', .02, ry(-.15)).box(.6, -3.2, .15, .42, .4, .72, 'C', 0, ry(-.15)); p.done()
p = shell(part('shop_mart'), 'W', 'eW'); p.box(.3, 0, 3.1, .2, 7.3, .26, 'G').box(.3, 0, 3.4, .2, 7.3, .26, 'W').box(.3, 0, 3.7, .2, 7.3, .24, 'O')
for y in (-3.4, -1.9, .3, 2.0, 3.4): p.box(.12, y, .28, .08, .07, 2.74, 'CH')
p.box(.1, 0, 1.0, .05, 7.0, .05, 'CH')
for i in range(5):
    y = -3 + i * .5
    for z in (.45, .85, 1.25): p.box(.04, y + 3.0, z, .1, .42, .26, 'ROYGTB'[(i + int(z * 5)) % 6])
p.box(.1, -.8, .06, .1, 1.9, 2.75, 'eC').box(.17, -.8, .06, .06, .07, 2.75, 'CH').box(.6, -2.6, 0, .5, 1.3, .95, 'ST', .04)
for i, c in enumerate('RGB'): p.box(.86, -3.0 + i * .42, .55, .03, .3, .16, c)
p.box(.55, 3.1, 0, .5, .6, 1.5, 'TI', .04).box(.82, 3.1, .5, .03, .46, .8, 'eC'); p.done()
p = shell(part('shop_cafe'), 'G', 'eS'); sliding(p, 2.2, 1.6, 'G')
for i in range(12): p.box(.72, -3.3 + i * .6, 2.55, 1.25, .6, .06, 'W' if i % 2 else 'G', 0, ry(.36))
p.box(.1, -1.6, .8, .08, 3.6, .08, 'G').box(.1, -1.6, .8, .08, .07, 2.1, 'G').box(.16, -1.6, .3, .2, 3.8, .5, 'WD')
for y in (-2.6, -.6):
    p.tube((1.5, y, .7), (1.5, y, .74), .42, 'W', 16).tube((1.5, y, 0), (1.5, y, .7), .035, 'K', 6).tube((1.5, y, 0), (1.5, y, .03), .24, 'K', 10); p.tube((1.45, y, .74), (1.45, y, .84), .05, 'W', 8)
    for d in (-.72, .72): p.tube((1.5, y + d, .42), (1.5, y + d, .47), .2, 'WD', 10).tube((1.5, y + d, 0), (1.5, y + d, .42), .03, 'K', 5).box(1.5, y + d * 1.28, .47, .34, .04, .4, 'WD')
plant(p, .6, 3.4); plant(p, .6, 1.1); p.done()
p = shell(part('shop_arcade'), 'P', 'eB'); p.box(.3, 0, 2.86, .1, 7.5, .1, 'eP').box(.3, -3.72, .1, .1, .1, 2.8, 'eP').box(.3, 3.72, .1, .1, .1, 2.8, 'eP').box(.42, 0, 3.98, .1, 7.5, .1, 'eC')
for i in range(5):
    y = -3 + i * 1.5; c = ['PK', 'T', 'Y', 'R', 'P'][i]; p.box(.42, y, 0, .75, .95, .82, c, .05).box(.42, y, .82, .7, .9, .9, 'eC').box(.42, y, 1.72, .78, .98, .3, c, .05).box(.84, y, .72, .16, .7, .08, 'K').ball(.9, y - .18, .84, .06, 'eR', n=6)
    for k in range(4): p.ball(.5 + (k % 2) * .2, y - .28 + k * .18, .95, .13, 'ROYG'[k] if k != 1 else 'PK', n=6)
p.done()
p = shell(part('shop_records'), 'K', 'eP'); sliding(p, -2.6, 1.5, 'K')
for i in range(3):
    for j in range(2): p.tube((.1, -.6 + i * 1.5, 1.35 + j * 1.0), (.16, -.6 + i * 1.5, 1.35 + j * 1.0), .42, 'K', 20).tube((.15, -.6 + i * 1.5, 1.35 + j * 1.0), (.19, -.6 + i * 1.5, 1.35 + j * 1.0), .15, ['R', 'Y', 'T', 'PK', 'O', 'G'][i + j * 3], 12)
for i in range(2):
    p.box(.8, .1 + i * 2.1, 0, .8, 1.7, .7, 'WD', .02)
    for k in range(9): p.box(.62 + (k % 2) * .34, -.62 + i * 2.1 + k * .18, .55, .3, .04, .36, ['R', 'W', 'T', 'Y', 'P', 'O'][k % 6], 0, ry(.2))
p.ring(.55, 2.9, 3.5, .42, .06, 'eC').done()
p = shell(part('shop_izakaya'), 'BR', 'eS'); sliding(p, 1.6, 1.9, 'BR')
for i in range(17): p.box(.16, -3.4 + i * .23, .3, .08, .07, 2.6, 'BR')
p.box(.75, 0, 2.78, 1.35, 7.7, .1, 'K', 0, ry(.3))
for i in range(20): p.tube((.16, -3.7 + i * .39, 3.03), (1.4, -3.7 + i * .39, 2.62), .06, 'D', 6)
for y in (-3.1, .35, 3.0): lantern(p, .95, y, 2.0, .36)
for r_, n in ((0, 3), (1, 2), (2, 1)):
    for i in range(n): y = -2.9 + i * .72 + r_ * .36; p.tube((.35, y, .34 + r_ * .62), (.98, y, .34 + r_ * .62), .33, 'C', 14).tube((.96, y, .34 + r_ * .62), (1.0, y, .34 + r_ * .62), .22, 'R', 12)
plant(p, .6, 3.3); p.done()
p = shell(part('shop_shutter'), 'M', 'D')
for i in range(17): p.box(.06, -1.4, .28 + i * .16, .1, 4.4, .13, 'ST' if i % 2 else 'L', .03)
p.ball(.12, -2.4, 1.6, .5, 'PK', (.08, 1.4, .8), 10).ball(.13, -1.2, 1.3, .42, 'T', (.08, 1.5, .8), 10).ball(.14, -.3, 1.75, .36, 'Y', (.08, 1.2, 1), 10)
for i, (c, e) in enumerate((('R', 'eC'), ('B', 'eW'))):
    y = 1.6 + i * 1.25; p.box(.48, y, 0, .74, 1.1, 1.95, c, .05).box(.86, y, .82, .04, .92, .98, e)
    for j in range(3):
        for k in range(5): p.box(.9, y - .36 + k * .18, .9 + j * .3, .09, .1, .18, 'RTYGO'[(j * 2 + k + i) % 5])
    p.box(.86, y + .1, .28, .04, .6, .2, 'K').box(.87, y - .38, .5, .04, .14, .22, 'CH')
p.done()
p = shell(part('shop_fruit'), 'O', 'eW')
for i in range(12): p.box(.8, -3.3 + i * .6, 2.6, 1.4, .6, .06, 'W' if i % 2 else 'O', 0, ry(.3))
for r_ in range(3):
    for i in range(5):
        y = -2.8 + i * 1.4; x = 1.35 - r_ * .42; z = .28 + r_ * .34; p.box(x, y, z - .04, .42, 1.25, .2, 'WD', 0, ry(.25)); c = ['R', 'O', 'Y', 'G', 'PK', 'P'][(i + r_ * 2) % 6]
        for a in range(2):
            for b in range(4): p.ball(x - .1 + a * .19, y - .42 + b * .28, z + .2 + (1 - a) * .05, .13, c, n=5)
p.box(.7, 0, 0, 1.2, 7.0, .24, 'BR').done()
p = shell(part('shop_lobby'), 'ST', 'M'); p.box(.06, 0, .28, .1, 7.1, 2.74, 'L')
p.box(.14, .6, .06, .08, 1.9, 2.5, 'eW').box(.2, .6, .06, .05, .06, 2.5, 'CH').box(.7, .6, 2.62, 1.3, 2.5, .14, 'K', .03).box(.5, .6, 0, 1.0, 2.4, .1, 'ST')
for i in range(4):
    for j in range(3): p.box(.16, -2.9 + i * .42, 1.0 + j * .32, .14, .38, .27, 'CH', .02).box(.24, -2.9 + i * .42, 1.12 + j * .32, .01, .2, .04, 'K')
p.box(.13, 2.9, 1.1, .05, .8, 1.1, 'eS'); plant(p, .8, -1.0, .34); plant(p, .8, 2.2, .34); p.done()
p = shell(part('shop_garage'), 'R', 'eW'); p.box(.02, -.9, .28, .1, 5.0, 2.7, 'eS')
for z in (.9, 1.6, 2.3): p.box(.1, -.9, z, .06, 5.0, .05, 'CH')
for y in (-2.6, -.9, .8): p.box(.1, y, .28, .06, .06, 2.7, 'CH')
for i in range(4): p.ring(.55, 2.5, .13 + i * .24, .26, .12, 'TY', 'Z', 14)
p.box(.5, 3.3, 0, .6, .7, 1.15, 'R', .03)
for i in range(4): p.box(.82, 3.3, .15 + i * .25, .02, .5, .04, 'CH')
p.done()

# ---------------------------------------------------------------- walls and roofs
p = part('balcony'); p.box(.55, 0, -.12, 1.15, 3.2, .14, 'L', .02).box(1.08, 0, .95, .07, 3.2, .07, 'CH')
for i in range(9): p.box(1.08, -1.5 + i * .37, 0, .04, .04, .97, 'CH')
for y in (-1.55, 1.55): p.box(.55, y, .95, 1.1, .06, .07, 'CH').box(.55, y, 0, 1.05, .04, .97, 'M')
p.box(.02, .2, 0, .06, 2.2, 2.2, 'eS').box(.06, .2, 0, .05, .07, 2.2, 'W').box(.06, .2, 2.2, .07, 2.4, .08, 'W').box(.35, -1.1, .02, .34, .75, .6, 'W', .03).tube((.53, -1.1, .32), (.55, -1.1, .32), .22, 'D', 12).tube((.8, -1.4, 1.7), (.8, 1.4, 1.7), .015, 'W', 4)
for i, c in enumerate(('W', 'PK', 'T', 'Y')): p.box(.8, -.9 + i * .6, 1.05, .03, .44, .64, c)
p.done()
p = part('aircon'); p.box(.28, 0, 0, .4, .85, .62, 'W', .04).tube((.48, .1, .31), (.5, .1, .31), .24, 'D', 14).box(.2, 0, -.08, .5, .9, .05, 'M').tube((.1, -.5, .3), (.1, -.5, -2.6), .03, 'ST', 6).done()
p = part('winbox'); p.box(.12, 0, 0, .3, 1.9, .1, 'W').box(.02, 0, .1, .1, 1.7, 1.4, 'eS').box(.08, 0, .1, .06, .07, 1.4, 'W').box(.08, 0, .78, .06, 1.7, .06, 'W').box(.14, 0, 1.5, .34, 1.95, .1, 'W').box(.3, 0, .1, .3, 1.6, .22, 'RU')
for i in range(6): p.ball(.32, -.65 + i * .26, .4, .17, 'LF' if i % 2 else 'PK', n=6, lump=.3, seed=i)
p.done()
p = part('stairs')
for f in range(3):
    z = f * 3.2; p.box(.65, 0, z + 3.1, 1.25, 4.6, .1, 'M').box(1.24, 0, z + 4.05, .05, 4.6, .05, 'RU')
    for i in range(12): p.box(1.24, -2.2 + i * .4, z + 3.2, .03, .03, .86, 'RU')
    for i in range(12): p.box(.7, (-1.7 + i * .29) * (1 if f % 2 else -1), z + .15 + i * .255, 1.0, .3, .05, 'RU')
for y in (-2.25, 2.25): p.tube((1.24, y, 0), (1.24, y, 10.6), .05, 'M', 6)
p.done()
p = part('pipes'); p.tube((.14, 0, 0), (.14, 0, 12), .08, 'ST', 8).tube((.12, .3, 0), (.12, .3, 9), .05, 'L', 6)
for i in range(5): p.box(.1, .1, 1 + i * 2.4, .22, .6, .08, 'M')
p.box(.2, .1, 1.2, .3, .6, .9, 'L', .03).done()
p = part('roof_tank'); 
for a in (-1, 1):
    for b in (-1, 1): p.tube((a, b, 0), (a * .8, b * .8, 1.8), .09, 'M', 6)
p.box(0, 0, 1.75, 2.4, 2.4, .12, 'M').tube((0, 0, 1.87), (0, 0, 4.2), 1.25, 'WD', 18)
for z in (2.2, 3.0, 3.8): p.ring(0, 0, z, 1.26, .05, 'K', 'Z', 18, 4)
p.tube((0, 0, 4.2), (0, 0, 5.1), 1.4, 'R', 18, .08).tube((1.35, 0, 0), (1.35, 0, 4.3), .03, 'CH', 5).done()
p = part('roof_units')
for i, (x, y) in enumerate(((-1.8, -1.2), (-1.8, 1.4), (1.2, -1.2))): p.box(x, y, .15, 1.9, 1.7, 1.3, 'ST', .06).tube((x, y, 1.45), (x, y, 1.62), .62, 'D', 16).tube((x, y, 1.6), (x, y, 1.64), .5, 'K', 16).box(x, y, 0, 2.0, 1.8, .16, 'M')
p.tube((1.6, 1.4, 0), (1.6, 1.4, 1.5), .3, 'CH', 12).ball(1.6, 1.4, 1.55, .46, 'CH', (1, 1, .6), 12).tube((-3, 0, .3), (2.6, 0, .3), .14, 'L', 8).done()
p = part('roof_hut'); p.box(0, 0, 0, 3.4, 4.2, 2.8, 'L', .03).box(0, 0, 2.8, 3.8, 4.6, .16, 'M').box(1.72, .7, 0, .06, 1.0, 2.1, 'R').box(1.76, .7, 2.2, .12, .4, .16, 'eW').tube((0, -1.4, 2.9), (0, -1.4, 6.4), .05, 'CH', 6)
for i in range(4): p.tube((0, -2.1 + i * .08, 4.4 + i * .5), (0, -.7 - i * .08, 4.4 + i * .5), .025, 'CH', 4)
p.done()
p = part('roof_board')
for y in (-3.4, 0, 3.4): p.tube((0, y, 0), (0, y, 5.6), .1, 'M', 6).tube((-1.8, y, 0), (0, y, 3.6), .08, 'M', 6)
for z in (1.2, 5.4): p.box(0, 0, z, .12, 8.6, .12, 'M')
p.box(.1, 0, 1.4, .16, 8.8, 3.9, 'K').box(.2, 0, 1.36, .1, 8.9, .1, 'eC').box(.2, 0, 5.24, .1, 8.9, .1, 'eC')
for y in (-3, -1, 1, 3): p.tube((.1, y, 1.2), (.9, y, 1.0), .03, 'M', 5).ball(.95, y, 1.02, .12, 'eW', n=6)
p.done()
p = part('roof_garden'); p.box(0, 0, 0, 5, 4, .4, 'WD', .03)
for i in range(9): p.ball(-1.9 + (i % 3) * 1.9, -1.3 + i // 3 * 1.3, .75, .62, ('LF', 'G', 'SA')[i % 3], n=8, lump=.3, seed=i)
p.box(2.9, 0, 0, .5, 1.6, .45, 'BR').done()

# ---------------------------------------------------------------- street
p = part('lamp'); p.tube((0, 0, 0), (0, 0, .5), .2, 'D', 8, .14).tube((0, 0, .5), (0, 0, 6.6), .085, 'M', 8, .06).tube((0, 0, 6.5), (.9, 0, 7.1), .05, 'M', 6).tube((.9, 0, 7.1), (2.2, 0, 7.15), .05, 'M', 6).box(2.0, 0, 7.02, 1.2, .34, .14, 'D', .03).box(2.0, 0, 6.97, 1.05, .26, .06, 'eW').box(.0, 0, 4.0, .05, .6, 1.3, 'R').box(.03, 0, 4.1, .05, .5, 1.1, 'C').ring(0, 0, 3.0, .12, .03, 'D', 'Z', 10, 4).done()
p = part('pole'); p.tube((0, 0, 0), (0, 0, 10), .17, 'ST', 10, .12)
for z, w in ((9.4, 2.4), (8.6, 2.0)):
    p.box(0, 0, z, .12, w, .12, 'M')
    for k in range(4): p.tube((0, (-.42 + k * .28) * w, z + .12), (0, (-.42 + k * .28) * w, z + .36), .05, 'W', 6)
p.tube((.45, 0, 6.8), (.45, 0, 7.9), .3, 'L', 12).tube((.45, 0, 7.9), (.45, 0, 8.05), .2, 'M', 8).box(.2, 0, 7.0, .3, .2, .1, 'M').box(.0, 0, 1.6, .38, .02, .6, 'Y').box(.18, .22, 5.2, .1, .5, .7, 'T')
for i in range(8): p.tube((-.02, -.28, 2.6 + i * .5), (-.02, .28, 2.6 + i * .5), .02, 'CH', 4)
p.done()
p = part('signal'); p.tube((0, 0, 0), (0, 0, 6), .1, 'M', 8, .08).tube((0, 0, 5.8), (0, 4.6, 5.95), .06, 'M', 6).box(0, 4.2, 5.55, .3, 1.7, .62, 'K', .06).box(0, 0, 2.6, .28, .36, .8, 'K', .04).box(.15, 0, 2.7, .03, .24, .26, 'eG')
for i in range(3): p.tube((.14, 3.65 + i * .55, 5.86), (.4, 3.65 + i * .55, 5.86), .24, 'K', 12, caps=False)
p.box(.05, 0, 1.0, .2, .2, .3, 'Y').done()
p = part('vend'); p.box(0, 0, 0, .76, 1.1, 1.92, 'TI', .05).box(.38, 0, .8, .04, .94, 1.0, 'eC').box(.38, .1, .26, .04, .6, .2, 'K').box(.39, -.38, .45, .04, .16, .26, 'CH')
for j in range(3):
    for k in range(5): p.box(.42, -.37 + k * .18, .88 + j * .3, .09, .1, .18, 'RTYGO'[(j * 2 + k) % 5])
p.done()
p = part('bench'); 
for i in range(3): p.box(-.16 + i * .17, 0, .44, .14, 1.7, .05, 'WD', .01)
for i in range(2): p.box(-.3 - i * .03, 0, .62 + i * .17, .05, 1.7, .13, 'WD', .01)
for y in (-.7, .7): p.box(0, y, 0, .5, .06, .44, 'K').box(-.3, y, .4, .05, .06, .5, 'K')
p.done()
p = part('bins')
for i, c in enumerate('GTR'): p.box(0, -.55 + i * .55, 0, .5, .48, .95, c, .05).box(0, -.55 + i * .55, .93, .54, .52, .1, 'W', .04).tube((.25, -.55 + i * .55, .72), (.27, -.55 + i * .55, .72), .11, 'K', 10)
p.done()
p = part('busstop')
for y in (-1.9, 1.9): p.tube((-.6, y, 0), (-.6, y, 2.6), .05, 'M', 6).tube((.5, y, 0), (.5, y, 2.5), .05, 'M', 6)
p.box(0, 0, 2.5, 1.6, 4.4, .1, 'B', .03).box(-.62, 0, .5, .05, 3.7, 1.9, 'TJ').box(-.5, -1.0, .8, .06, 1.2, 1.5, 'eS').box(-.25, .7, .45, .4, 1.9, .06, 'WD').box(-.25, .7, 0, .1, 1.5, .45, 'K').tube((.9, 2.7, 0), (.9, 2.7, 2.6), .04, 'M', 6).tube((.87, 2.7, 2.7), (.93, 2.7, 2.7), .34, 'R', 16).tube((.86, 2.7, 2.7), (.94, 2.7, 2.7), .2, 'W', 14).box(.9, 2.7, 1.3, .05, .5, .8, 'W').done()
p = part('phone'); p.box(0, 0, 0, .95, .95, .12, 'M').box(0, 0, 2.15, 1.0, 1.0, .22, 'G', .04).box(0, 0, 2.05, .8, .8, .08, 'eW')
for a in (-.45, .45):
    for b in (-.45, .45): p.box(a, b, .1, .06, .06, 2.1, 'G')
p.box(-.25, 0, .9, .25, .4, .7, 'G', .03)
for z in (.8, 1.5): p.box(0, .45, z, .9, .03, .05, 'G').box(0, -.45, z, .9, .03, .05, 'G')
p.done()
p = part('post'); p.tube((0, 0, 0), (0, 0, .3), .1, 'K', 8).box(0, 0, .3, .5, .56, .85, 'R', .06).box(.25, 0, .88, .05, .42, .07, 'K').box(.26, 0, .5, .02, .34, .26, 'W').done()
p = part('hydrant'); p.tube((0, 0, 0), (0, 0, .62), .13, 'R', 10).ball(0, 0, .64, .15, 'R', n=8).tube((0, -.24, .45), (0, .24, .45), .06, 'Y', 8).tube((0, 0, 0), (0, 0, .06), .2, 'R', 10).done()
def bike(p, c):
    for x in (-.52, .52): p.ring(x, 0, .33, .31, .025, 'TY', 'Y', 18, 4)
    F = [((-.52, 0, .33), (-.1, 0, .32)), ((-.1, 0, .32), (.36, 0, .78)), ((-.24, 0, .78), (.36, 0, .8)), ((-.1, 0, .32), (-.24, 0, .85)), ((-.52, 0, .33), (-.24, 0, .78)), ((.52, 0, .33), (.34, 0, .98))]
    for a, b in F: p.tube(a, b, .022, c, 6)
    p.box(-.25, 0, .86, .26, .14, .06, 'K', .02).tube((.32, -.27, 1.0), (.32, .27, 1.0), .018, 'CH', 5).box(.62, 0, .72, .28, .34, .24, 'WD')
p = part('bikes')
for i, c in enumerate(('R', 'T', 'Y')): p.at(0, -.6 + i * .6, 0, .08 * i); bike(p, c)
p.at().done()
p = part('scooter')
for x in (-.55, .6): p.tube((x, -.05, .25), (x, .05, .25), .25, 'TY', 14).tube((x, -.06, .25), (x, .06, .25), .12, 'CH', 10)
p.ext([(-.85, .4), (-.2, .3), (.3, .28), (.42, .9), (.5, .92), (.62, .4), (.5, .2), (-.3, .2)], -.16, .16, 'TI', .03).box(-.45, 0, .72, .72, .3, .12, 'K', .04).tube((.42, -.32, 1.02), (.42, .32, 1.02), .025, 'K', 6).ball(.55, 0, .85, .1, 'eW', n=8).box(-.86, 0, .5, .05, .2, .08, 'eR').done()
p = part('treebox'); p.box(0, 0, 0, 1.5, 1.5, .34, 'ST', .04).box(0, 0, .3, 1.3, 1.3, .06, 'BR').tube((0, 0, .3), (.05, 0, 2.5), .11, 'BR', 8, .07)
for i, (x, y, z, r_) in enumerate(((0, 0, 3.4, 1.1), (.6, .3, 2.9, .75), (-.6, -.3, 3.0, .8), (.1, -.7, 3.3, .7), (-.2, .7, 3.6, .7))): p.ball(x, y, z, r_, 'SA' if i % 2 == 0 else 'PK', n=10, lump=.22, seed=i)
p.done()
p = part('hedge'); p.box(0, 0, 0, .8, 3.0, .4, 'ST', .03)
for i in range(6): p.ball(0, -1.25 + i * .5, .62, .42, 'LF' if i % 2 else 'G', n=8, lump=.3, seed=i)
p.done()
p = part('cone'); p.box(0, 0, 0, .44, .44, .05, 'K', .01).tube((0, 0, .05), (0, 0, .3), .17, 'O', 12, .125).tube((0, 0, .3), (0, 0, .46), .125, 'W', 12, .085).tube((0, 0, .46), (0, 0, .72), .085, 'O', 12, .035).done()
p = part('barrier'); 
for y in (-.8, .8): p.box(0, y, 0, .5, .08, .08, 'K').box(0, y, 0, .06, .08, 1.0, 'W')
for i in range(6): p.box(0, -.95 + i * .38, .7, .06, .38, .26, 'R' if i % 2 else 'W')
p.ball(0, -.8, 1.08, .09, 'eY', n=8).ball(0, .8, 1.08, .09, 'eY', n=8).done()
p = part('crates'); p.box(0, 0, 0, .8, .8, .7, 'WD', .02).box(.1, .85, 0, .7, .7, .6, 'WD', .02).box(.05, .4, .7, .7, .7, .6, 'WD', .02, Matrix.Rotation(.3, 4, 'Z'))
for z in (.1, .5): p.box(.41, 0, z, .02, .8, .08, 'BR')
p.done()
p = part('box'); p.box(0, 0, 0, .7, .7, .62, 'WD', .02).box(0, 0, .28, .72, .72, .1, 'C').done()
p = part('aboard'); p.box(.14, 0, 0, .05, .6, 1.0, 'K', .01, ry(-.2)).box(-.14, 0, 0, .05, .6, 1.0, 'K', .01, ry(.2)).box(.17, 0, .15, .05, .46, .7, 'PK', 0, ry(-.2)).done()
p = part('sign'); p.tube((0, 0, 0), (0, 0, 2.7), .04, 'CH', 6).tube((.03, 0, 2.5), (.06, 0, 2.5), .32, 'R', 18).tube((.05, 0, 2.5), (.08, 0, 2.5), .23, 'W', 16).box(.05, 0, 1.75, .03, .5, .28, 'B').done()
p = part('yatai'); p.box(0, 0, .5, 1.3, 2.6, .55, 'BR', .02).box(.75, 0, 1.0, .5, 2.8, .07, 'WD').box(-.1, 0, 1.05, .9, 2.3, .1, 'CH')
for x in (-.6, .6):
    for y in (-1.25, 1.25): p.box(x, y, 0, .08, .08, 2.4, 'WD')
p.box(-.5, 0, 2.4, 1.35, 3.0, .08, 'R', 0, ry(-.28)).box(.6, 0, 2.4, 1.35, 3.0, .08, 'R', 0, ry(.28)).box(-.62, 0, 1.05, .05, 2.4, 1.2, 'eS')
for i in range(6): p.box(.72, -1.1 + i * .44, 1.75, .03, .4, .45, 'W' if i % 2 else 'R')
for y in (-1.3, 1.3): lantern(p, .85, y, 1.9, .2); p.tube((-.1, y, .33), (-.1, y * 1.05, .33), .33, 'K', 14)
for y in (-.8, 0, .8): stool(p, 1.35, y, 'Y')
p.tube((-.1, .5, 1.15), (-.1, .5, 1.45), .24, 'CH', 12).done()
p = part('speedcam'); p.tube((0, 0, 0), (0, 0, 3.4), .1, 'Y', 8).box(.1, 0, 3.3, .7, .5, .6, 'Y', .05).tube((.45, 0, 3.6), (.52, 0, 3.6), .16, 'GL', 14).box(.46, 0, 3.32, .04, .34, .1, 'eR').done()
p = part('rail'); p.box(0, 0, .42, .05, 4.0, .3, 'W', .02).box(.03, 0, .52, .03, 4.0, .08, 'ST')
for y in (-1.5, 1.5): p.box(-.08, y, 0, .1, .12, .75, 'ST')
p.box(.04, 1.5, .62, .03, .1, .1, 'eR').done()
p = part('pump'); p.box(0, 0, 0, 1.0, 2.2, .18, 'ST', .03)
for y in (-.5, .5): p.box(0, y, .18, .5, .7, 1.5, 'R', .04).box(.26, y, 1.15, .02, .5, .3, 'eC').box(.26, y, .6, .02, .4, .3, 'W').tube((.3, y + .3, 1.2), (.36, y + .34, .5), .025, 'K', 6)
p.done()
p = part('station'); p.box(0, 0, 4.6, 11, 9, .7, 'W', .06).box(0, 0, 4.72, 11.1, 9.1, .2, 'eR').box(0, 0, 4.55, 9, 7, .06, 'eW')
for x in (-3.5, 3.5): p.box(x, 0, 0, .5, .5, 4.6, 'ST', .04)
p.done()
p = part('container'); p.box(0, 0, 0, 12, 2.6, 2.6, 'TI', .04)
for i in range(29):
    for s in (-1.33, 1.33): p.box(-5.6 + i * .4, s, .15, .18, .08, 2.3, 'TJ')
for y in (-.62, .62): p.box(6.02, y, .12, .06, 1.2, 2.36, 'TJ').tube((6.08, y + .3, .15), (6.08, y + .3, 2.45), .03, 'CH', 5)
p.done()
p = part('crane')
for x in (-6, 6):
    for y in (-5, 5): p.box(x, y, 0, .9, .9, 24, 'R', .03)
    p.box(x, 0, 8, .7, 10, .7, 'R').box(x, 0, 23.4, .8, 10.8, .9, 'R')
for y in (-5, 5): p.box(0, y, 14, 12, .6, .6, 'W').tube((-6, y, 8), (6, y, 14), .2, 'R', 6)
p.box(8, 0, 24.2, 46, 2.2, 1.3, 'R', .04).tube((0, 0, 34), (28, 0, 25.4), .12, 'M', 6).tube((0, 0, 34), (-13, 0, 25.4), .12, 'M', 6).box(0, 0, 24, 1.4, 1.4, 10, 'R').box(14, 0, 22.2, 2.6, 2.6, 2, 'W', .05).box(15.32, 0, 22.8, .04, 2, 1, 'eS').ball(0, 0, 34.3, .5, 'eR', n=8)
for y in (-.6, .6): p.tube((20, y, 24), (20, y, 13), .04, 'K', 4)
p.box(20, 0, 10.4, 2.6, 6, 2.6, 'T').done()
p = part('boat'); p.ext([(-6, 1.6), (6.4, 1.9), (4.6, 0), (-5.6, 0)], -1.7, 1.7, 'W', .1).box(0, 0, 1.2, 10.6, 3.5, .25, 'B').box(-1.4, 0, 1.8, 4, 2.3, 1.7, 'W', .1).box(-.9, 0, 2.5, 3.1, 2.36, .6, 'GL').tube((-1.5, 0, 3.4), (-1.5, 0, 6), .05, 'CH', 6).ball(-1.5, 0, 6.05, .14, 'eR', n=6).box(-1.4, 0, 3.5, 4.4, 2.6, .12, 'R').done()
p = part('torii')
for y in (-2.3, 2.3): p.tube((0, y, 0), (0, y * .95, 5), .28, 'R', 12, .24).tube((0, y, 0), (0, y, .5), .36, 'K', 12)
p.box(0, 0, 3.8, .3, 5.4, .4, 'R', .03).box(0, 0, 4.95, .5, 6.6, .35, 'R', .04).box(0, 0, 5.3, .7, 7.2, .25, 'K', .05).box(0, 0, 4.2, .25, .5, .75, 'K')
for i in range(5): p.box(.2, -1.2 + i * .6, 3.25, .02, .2, .5, 'W')
p.done()
p = part('stonelamp'); p.box(0, 0, 0, .8, .8, .2, 'ST', .04).tube((0, 0, .2), (0, 0, 1.1), .16, 'L', 8).box(0, 0, 1.1, .7, .7, .14, 'ST', .03).box(0, 0, 1.24, .42, .42, .4, 'eS').tube((0, 0, 1.64), (0, 0, 2.05), .62, 'L', 4, .1).ball(0, 0, 2.1, .1, 'ST', n=6).done()
p = part('rock'); p.ball(0, 0, .5, 1.2, 'M', (1.2, 1, .8), 9, .5, 4).ball(1.1, .4, .2, .6, 'L', (1, 1, .8), 7, .5, 5).done()
p = part('hero_garage'); p.box(-6, 0, 0, 12, 18, 7, 'D', .05).box(.05, 0, 0, .3, 18.2, 7.2, 'M').box(.12, 0, 0, .3, 11, 4.8, 'eW').box(.2, 0, 4.8, .5, 11.6, .5, 'R', .04)
for i in range(4): p.box(.3, 0, 3.4 + i * .36, .16, 10.8, .3, 'ST', .04)
p.box(.4, 0, 5.5, .3, 12, 1.5, 'K', .04).box(.58, 0, 5.44, .08, 12.1, .08, 'eP').box(.58, 0, 6.98, .08, 12.1, .08, 'eP')
for y in (-8, 8): p.tube((.9, y, 0), (.9, y, 5), .1, 'R', 8).ball(.9, y, 5.2, .3, 'eY', n=10)
for i in range(3): p.ring(1.1, -7, .14 + i * .27, .3, .13, 'TY', 'Z', 14)
p.box(.9, 7, 0, .7, 1.3, 1.1, 'R', .04).done()
p = part('koban'); p.box(-2.2, 0, 0, 4.4, 6, 3.2, 'W', .05).box(-2.1, 0, 3.2, 5, 6.6, .3, 'B', .04).box(.03, -.8, .1, .08, 3.6, 2.4, 'eW').box(.08, -.8, .1, .06, .08, 2.4, 'B').box(.2, 0, 2.6, .5, 6.2, .5, 'B', .03).ball(.35, 2.2, 2.1, .2, 'eR', n=10).box(.08, 2.2, .8, .05, .8, 1, 'Y').done()

# ---------------------------------------------------------------- vehicles
def wheel(p, x, y, r, w=.2):
    s = 1 if y > 0 else -1; p.tube((x, y - w / 2, r), (x, y + w / 2, r), r, 'TY', 18).tube((x, y + s * (w / 2 - .02), r), (x, y + s * (w / 2 + .012), r), r * .66, 'CH', 14).tube((x, y + s * w / 2, r), (x, y + s * (w / 2 + .03), r), r * .2, 'K', 8)
    for k in range(5): a = 2 * pi * k / 5; p.box(x + math.cos(a) * r * .36, y + s * (w / 2 + .012), r + math.sin(a) * r * .36 - .03, r * .5, .012, .06, 'D', 0, ry(-a))
def arch(p, x, y, r): s = 1 if y > 0 else -1; p.tube((x, y - s * .1, r), (x, y + s * .015, r), r * 1.24, 'K', 18)
def common(p, L, w, r, zf, zr, wb):
    for x in wb:
        for y in (-1, 1): arch(p, x, y * (w / 2 - .005), r); wheel(p, x, y * (w / 2 - .06), r)
    for y in (-1, 1): p.box(L - .02, y * w * .36, zf, .1, .38, .17, 'eW', .03).box(-L + .02, y * w * .4, zr, .08, .24, .28, 'eR', .02).box(wb[1] - .42, y * (w / 2 + .1), zf + .42, .16, .2, .14, 'TI', .03).box(-.15, y * (w / 2 + .012), zf + .1, .16, .02, .035, 'CH')
    p.box(L + .02, 0, .3, .08, w * .92, .22, 'TJ', .03).box(-L - .02, 0, .32, .08, w * .92, .22, 'TJ', .03).box(L + .02, 0, zf - .02, .05, w * .4, .12, 'K').box(-L - .05, 0, .6, .03, .36, .17, 'W').box(L + .07, 0, .38, .03, .36, .16, 'W')
def sedan(name, body='TI', extra=None):
    p = part(name); L, w = 2.2, 1.74
    p.ext([(-2.16, .28), (2.1, .28), (2.2, .42), (2.18, .64), (1.95, .78), (.95, .92), (-1.5, .96), (-2.1, .9), (-2.2, .6)], -w / 2, w / 2, body, .05).ext([(-1.62, .93), (1.02, .9), (.28, 1.4), (-.2, 1.44), (-.95, 1.42)], -.73, .73, 'GL', .05).ext([(.2, 1.38), (.26, 1.43), (-.2, 1.48), (-.95, 1.46), (-1.0, 1.4)], -.71, .71, body, .02)
    for y in (-.74, .74): p.box(-.28, y, .92, .08, .05, .5, body).box(-.3, y * 1.178, .3, .015, .01, .62, 'K').box(.72, y * 1.178, .35, .015, .01, .52, 'K').box(0, y * 1.17, .24, 2.1, .04, .1, 'K')
    p.box(1.55, 0, .845, .9, .02, .02, 'K'); common(p, L, w, .32, .6, .62, (-1.35, 1.38))
    if extra: extra(p)
    return p.done()
sedan('v_sedan')
sedan('v_taxi', 'Y', lambda p: p.box(-.3, 0, 1.46, .2, .62, .2, 'eY', .04).box(0, .875, .52, 3.4, .012, .1, 'K').box(0, -.875, .52, 3.4, .012, .1, 'K'))
def cop(p):
    p.box(-.25, 0, 1.46, .32, 1.3, .06, 'K').box(-.25, .36, 1.52, .26, .52, .13, 'eR', .03).box(-.25, -.36, 1.52, .26, .52, .13, 'eB', .03)
    for y in (-.873, .873): p.box(0, y, .3, 2.05, .02, .56, 'W').box(0, y * 1.012, .52, .5, .01, .2, 'Y')
    p.box(2.3, 0, .3, .1, 1.3, .1, 'K').box(2.34, -.4, .3, .08, .08, .4, 'K').box(2.34, .4, .3, .08, .08, .4, 'K').tube((-1.8, .5, .9), (-1.9, .5, 1.9), .012, 'K', 4)
sedan('v_police', 'K', cop)
p = part('v_kei'); L, w = 1.7, 1.48
p.ext([(-1.66, .26), (1.6, .26), (1.72, .45), (1.68, .72), (1.45, .9), (-1.6, .98), (-1.72, .7)], -w / 2, w / 2, 'TI', .06).ext([(-1.6, .94), (1.28, .88), (.62, 1.56), (-1.45, 1.6)], -.66, .66, 'GL', .05).ext([(.52, 1.54), (.6, 1.6), (-1.42, 1.66), (-1.5, 1.58)], -.65, .65, 'W', .02)
for y in (-.67, .67): p.box(-.35, y, .92, .08, .04, .7, 'TI').box(-1.38, y, .92, .14, .04, .7, 'TI').box(-.35, y * 1.11, .3, .015, .01, .6, 'K')
common(p, L, w, .28, .6, .72, (-1.15, 1.15)); p.done()
p = part('v_van'); L, w = 2.3, 1.76
p.ext([(-2.26, .28), (2.2, .28), (2.3, .5), (2.26, .82), (1.95, 1.05), (1.25, 1.9), (-2.1, 1.98), (-2.3, 1.7)], -w / 2, w / 2, 'TI', .06).box(-.7, 0, 1.2, 2.7, w + .03, .5, 'GL').ext([(1.35, 1.12), (1.98, 1.06), (1.36, 1.8)], -w / 2 - .015, w / 2 + .015, 'GL').ext([(1.98, 1.08), (2.02, 1.1), (1.38, 1.86), (1.34, 1.84)], -.76, .76, 'GL').box(-2.3, 0, 1.2, .05, 1.4, .5, 'GL')
for x in (-1.3, 0, .62): p.box(x, 0, 1.18, .07, w + .05, .54, 'TI')
p.box(-.6, 0, 1.98, 2.4, 1.2, .06, 'CH').box(-.4, .885, .82, 3.2, .012, .1, 'R').box(-.4, -.885, .82, 3.2, .012, .1, 'R'); common(p, L, w, .32, .66, .85, (-1.45, 1.45)); p.done()
p = part('v_truck'); L, w = 2.05, 1.5
p.ext([(.55, .3), (1.98, .3), (2.06, .6), (2.0, 1.0), (1.72, 1.78), (.6, 1.82)], -w / 2, w / 2, 'TI', .05).box(1.0, 0, 1.12, .7, w + .03, .5, 'GL').ext([(1.98, 1.06), (2.02, 1.08), (1.78, 1.68), (1.74, 1.66)], -.64, .64, 'GL').box(-.8, 0, .52, 2.6, 1.5, .12, 'ST')
for y in (-.74, .74): p.box(-.8, y, .64, 2.6, .05, .32, 'W')
p.box(-2.08, 0, .64, .05, 1.5, .32, 'W').box(-.3, -.3, .64, .9, .7, .6, 'WD', .02).box(-1.2, .2, .64, .8, .9, .75, 'WD', .02).box(-1.1, -.45, .64, .5, .45, .5, 'T', .03); common(p, L, w, .27, .62, .5, (-1.25, 1.3)); p.done()
p = part('v_bus'); L, w = 4.6, 2.3
p.box(0, 0, .35, 9.2, w, 2.6, 'TI', .12, seg=2).box(0, 0, 1.35, 8.7, w + .03, .95, 'GL').box(4.6, 0, 1.2, .05, 2.0, 1.2, 'GL').box(0, 0, .85, 9.24, w + .02, .2, 'G').box(4.6, 0, 2.5, .06, 1.5, .28, 'eY').box(0, 0, 2.95, 5, 1.4, .14, 'ST', .04)
for i in range(7): p.box(-3.9 + i * 1.25, 0, 1.33, .1, w + .05, 1.0, 'TI')
for x in (-2.7, 2.9):
    for y in (-1, 1): arch(p, x, y * 1.145, .46); wheel(p, x, y * 1.08, .46, .26)
for y in (-.8, .8): p.box(4.6, y, .6, .06, .36, .2, 'eW').box(-4.6, y, .8, .06, .3, .3, 'eR')
p.done()

# ---------------------------------------------------------------- people, about 1.7 m, facing +x. Legs sit at y = +-.1 and arms beyond .24, which the walk shader relies on
def person(name, top, legs, hair, skin='SK', style='short', skirt=None, bag=None, hat=None, k=1):
    p = part(name); p.at(k=k)
    for y in (-.1, .1): p.tube((0, y, .08), (0, y, .84), .075, legs if not skirt else skin, 8, .1).box(.05, y, 0, .27, .12, .1, 'K' if style != 'pony' else 'R', .03)
    if skirt: p.tube((0, 0, .62), (0, 0, .98), .27, skirt, 14, .16)
    p.tube((0, 0, .8), (0, 0, 1.36), .17, top, 12, .2).ball(0, 0, 1.36, .2, top, (.9, 1.1, .5), 10).tube((0, 0, 1.38), (0, 0, 1.5), .055, skin, 8)
    for y in (-1, 1): p.tube((0, y * .25, 1.36), (.02, y * .3, .86), .055, top, 8, .05).ball(.02, y * .305, .82, .055, skin, n=6)
    p.ball(0, 0, 1.63, .165, skin, (.95, .92, 1.08), 14).ball(-.025, 0, 1.68, .178, hair, (.98, 1, 1), 14).box(.13, 0, 1.68, .06, .24, .07, hair, .02, ry(.3))
    for y in (-.062, .062): p.ball(.148, y, 1.615, .028, 'K', (.4, 1, 1.5), 8)
    if style == 'long': p.ball(-.08, 0, 1.46, .16, hair, (.6, 1.05, 1.7), 10)
    if style == 'pony': p.ball(-.2, 0, 1.6, .085, hair, (1, .8, 2.0), 8)
    if style == 'bob': p.ball(-.03, 0, 1.57, .185, hair, (.85, 1.06, .8), 12)
    if style == 'spiky': [p.tube((-.05 + .05 * i, (-1) ** i * .05 * i, 1.78), (-.12 + .06 * i, (-1) ** i * .09 * i, 1.96), .06, hair, 5, .005) for i in range(5)]
    if bag: p.box(-.24, 0, .95, .17, .3, .42, bag, .04)
    if hat: p.tube((0, 0, 1.76), (0, 0, 1.86), .185, hat, 14, .15).box(.16, 0, 1.75, .2, .24, .03, hat, .01)
    p.at().done()
person('p_a', 'R', 'D', 'HR', style='spiky', bag='K'); person('p_b', 'W', 'K', 'BR', style='long', skirt='B'); person('p_c', 'TI', 'D', 'K', 'S2', 'short', hat='R'); person('p_d', 'Y', 'M', 'PK', style='bob', skirt='P'); person('p_e', 'K', 'K', 'K', style='short', bag='BR', k=1.05); person('p_f', 'T', 'L', 'O', style='pony', bag='PK', k=.94)

# ---------------------------------------------------------------- the raised railway: runs along x, rails at z = 10.2, legs stand on the kerbs
QT = pi / 2; RZ = 10.2
p = part('rail_deck'); p.at(yaw=QT) # 8 m of viaduct, two tracks
p.ext([(-4.4, 9.3), (-3.4, 8.7), (3.4, 8.7), (4.4, 9.3), (4.4, 10.95), (4.12, 10.95), (4.12, 9.85), (-4.12, 9.85), (-4.12, 10.95), (-4.4, 10.95)], -4, 4, 'ST')
for x in (-4.43, 4.43): p.box(x, 0, 10.5, .06, 8, .22, 'B' if x < 0 else 'O').box(x, 3.9, 9.3, .1, .22, 1.7, 'L')
for t in (-2.0, 2.0):
    p.box(t, 0, 9.85, 2.5, 8, .12, 'M')
    for k in range(8): p.box(t, -3.5 + k, 9.95, 2.1, .3, .1, 'BR')
    for r_ in (-.62, .62): p.box(t + r_, 0, 10.05, .1, 8, .14, 'CH')
p.done()
p = part('rail_frame') # portal over the street
for y in (-10.45, 10.45):
    p.box(0, y, 0, .95, .85, 8.2, 'ST', .08).box(0, y, 0, 1.25, 1.1, .7, 'L', .06).box(0, y, .7, 1.0, .9, .5, 'Y').box(0, y, 1.2, 1.0, .9, .18, 'K').box(0, y * .86, 7.0, .7, 2.9, .5, 'L', .05, rx(.42 if y > 0 else -.42))
p.box(0, 0, 7.9, 1.2, 22, .85, 'ST', .08).box(.62, 0, 8.15, .04, 5.2, .36, 'eC').box(-.62, 0, 8.15, .04, 5.2, .36, 'eC').done()
p = part('rail_mast') # overhead wire support
for y in (-4.25, 4.25): p.tube((0, y, 10.9), (0, y, 16.2), .09, 'M', 6)
p.box(0, 0, 16.0, .14, 8.7, .16, 'M').box(0, -2, 15.6, .08, .5, .4, 'K').box(0, 2, 15.6, .08, .5, .4, 'K').box(0, -2, 15.55, 8, .04, .04, 'K').box(0, 2, 15.55, 8, .04, .04, 'K').done()
p = part('rail_station') # 40 m, platforms either side
for s in (-1, 1):
    p.box(0, s * 6.25, 10.75, 40, 3.5, .5, 'L').box(0, s * 4.62, 11.25, 40, .3, .03, 'Y').box(0, s * 7.9, 11.25, 40, .14, 1.5, 'W').box(0, s * 7.99, 11.7, 40, .05, .5, 'G').ext([(-20, 14.7), (20, 14.7), (20, 14.95), (-20, 14.95)], min(s * 4.3, s * 8.3), max(s * 4.3, s * 8.3), 'T').box(0, s * 6.2, 14.6, 38, .24, .1, 'eW')
    for i in range(7):
        x = -18 + i * 6; p.tube((x, s * 7.4, 11.2), (x, s * 7.4, 14.7), .11, 'W', 8)
        if i % 2: p.box(x, s * 7.1, 11.25, 2.2, .5, .42, 'O', .04).box(x, s * 7.35, 11.6, 2.2, .1, .5, 'O', .03)
        else: p.box(x + 1.6, s * 7.4, 11.25, .9, .6, 1.8, 'R' if i % 4 else 'B', .05).box(x + 1.6, s * 7.09, 11.9, .7, .03, .9, 'eW')
    for x in (-9, 9): p.box(x, s * 5.4, 13.6, 3.2, .16, .6, 'B').box(x, s * 5.31, 13.68, 2.9, .03, .42, 'eW').box(x, s * 5.49, 13.68, 2.9, .03, .42, 'eW')
    for x in (-16, 16): p.box(x, s * 9.6, 10.6, 5.2, 3.2, .4, 'L').box(x, s * 10.75, 10.9, 5.2, .12, 1.3, 'W')
p.box(-20.1, 0, 12.2, .2, 9, .1, 'M').box(-20.1, 0, 15.2, .3, 7, 1.5, 'B', .06).box(-20.27, 0, 15.4, .04, 6.4, 1.1, 'eW').box(20.1, 0, 15.2, .3, 7, 1.5, 'B', .06).box(20.27, 0, 15.4, .04, 6.4, 1.1, 'eW')
for y in (-3.6, 3.6): p.tube((-20.1, y, 10.9), (-20.1, y, 15.4), .1, 'M', 6).tube((20.1, y, 10.9), (20.1, y, 15.4), .1, 'M', 6)
p.done()
def train(name, head): # 15.6 m, origin on the rails
    p = part(name); L = 7.8; w = 2.7
    prof = [(-L, .55), (L - .5, .55), (L, .9), (L - .05, 1.7), (L - .75, 2.75), (L - 1.6, 3.3), (-L, 3.3)] if head else [(-L, .55), (L, .55), (L, 3.3), (-L, 3.3)]
    p.ext(prof, -w / 2, w / 2, 'W', .07).box(0, 0, 3.28, 14 if not head else 11, 2.0, .22, 'ST', .06).box(-3, 0, 3.5, 3, 1.5, .3, 'L', .05).box(0, 0, .2, 14, 2.1, .4, 'K')
    for y in (-1, 1):
        p.box(-.2 if head else 0, y * (w / 2 + .012), .95, 14.6 if head else 15.4, .02, .34, 'O').box(-.2 if head else 0, y * (w / 2 + .012), 1.32, 14.6 if head else 15.4, .02, .08, 'B')
        for x in ((-5.9, -1.9, 2.1) if head else (-5.9, -1.95, 1.95, 5.9)): p.box(x, y * (w / 2 + .015), .72, 1.35, .03, 2.12, 'ST', .02).box(x - .32, y * (w / 2 + .035), 1.55, .5, .02, 1.05, 'eW').box(x + .32, y * (w / 2 + .035), 1.55, .5, .02, 1.05, 'eW')
        for x in ((-3.9, .1, 4.3) if head else (-3.9, 0, 3.9)): p.box(x, y * (w / 2 + .012), 1.5, 2.1, .02, 1.05, 'eW').box(x, y * (w / 2 + .024), 1.5, .07, .02, 1.05, 'D')
    for x in (-5.3, 5.0):
        for y in (-.62, .62):
            for d in (-.75, .75): p.tube((x + d, y - .06, .42), (x + d, y + .06, .42), .42, 'CH', 12)
    if head:
        p.ext([(L + .03, 1.62), (L - .02, 1.78), (L - .72, 2.78), (L - .82, 2.70)], -1.1, 1.1, 'GL').box(L - .02, 0, 1.2, .08, 2.2, .12, 'O').box(L - 1.05, 0, 2.98, .5, 1.3, .24, 'eY', .03, ry(.55))
        for y in (-.85, .85): p.box(L - .02, y, .98, .1, .42, .2, 'eW', .03).box(L - .03, y, .76, .08, .3, .12, 'eR', .02)
        p.box(L - .1, 0, .3, .3, 1.8, .4, 'K', .05)
    else: p.tube((0, 0, 3.5), (.9, 0, 4.6), .05, 'M', 5).tube((.9, 0, 4.6), (0, 0, 5.4), .05, 'M', 5).box(0, 0, 5.36, .2, 1.7, .06, 'K')
    p.done()
train('train_head', 1); train('train_car', 0)
# ---------------------------------------------------------------- shopping arcade: an 8 m bay of arched roof across a street, wall to wall
def arc_(R, y0, z0, a0, a1, n, flip=0): return [(R * math.cos(a0 + (a1 - a0) * i / n) + y0, z0 + R * .36 * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
p = part('arcade_bay'); p.at(yaw=QT); o_ = arc_(13.7, 0, 8.2, 0, pi, 14); i_ = arc_(13.35, 0, 8.1, 0, pi, 14)
for k in range(14): # roof panels: glass, colour, glass
    c = 'eS' if k in (6, 7) else ('T', 'PK', 'W', 'Y')[k % 4]; a, b = o_[k], o_[k + 1]; mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); d = math.hypot(b[0] - a[0], b[1] - a[1]); p.box(mid[0], 0, mid[1] - .05, d + .02, 7.7, .1, c, 0, ry(-math.atan2(b[1] - a[1], b[0] - a[0])))
for y in (-3.95,):
    p.ext(o_ + i_[::-1], y - .2, y + .2, 'W')
    for s in (-1, 1): p.box(s * 13.45, y, 4.2, .5, .5, 4.2, 'W', .05).box(s * 13.1, y, 7.4, .9, .3, .3, 'CH', .04)
    p.box(0, y, 11.0, 26.0 * .7, .12, .12, 'CH')
    for x in (-6, 0, 6): p.tube((x, y, 11.0), (x, y, 9.9), .03, 'K', 4)
    lantern(p, -6, y, 9.5, .42, 'eR'); lantern(p, 6, y, 9.5, .42, 'eR'); p.box(0, y, 9.1, 2.6, .12, .8, 'R', .03).box(0, y - .08, 9.2, 2.3, .03, .6, 'eW').box(0, y + .08, 9.2, 2.3, .03, .6, 'eW')
for s in (-1, 1): p.box(s * 12.2, 0, 8.55, .1, 7.6, .16, 'eP' if s < 0 else 'eC').box(s * 9.6, 0, 7.4, 1.4, .06, 1.7, ('R', 'B')[s > 0], .01).box(s * 9.6, 0, 9.05, 1.7, .08, .08, 'CH').tube((s * 9.6, 0, 9.1), (s * 9.6, 0, 10.9), .02, 'K', 4)
p.done()
p = part('arcade_gate'); p.at(yaw=QT); o2 = arc_(14.0, 0, 8.4, 0, pi, 18); i2 = arc_(12.7, 0, 7.9, 0, pi, 18)
p.ext(o2 + i2[::-1], -.45, .45, 'R')
for y in (-.5, .5):
    for k in range(17): a = o2[k + 1]; b = i2[k + 1]; p.ball((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, .17, 'eY' if k % 2 else 'eW', n=8)
for s in (-1, 1): p.box(s * 13.3, 0, 0, 1.0, .9, 8.4, 'R', .08).box(s * 13.3, 0, 0, 1.3, 1.2, .8, 'W', .06)
p.box(0, 0, 11.6, 10.4, .8, 2.3, 'B', .08).box(0, -.44, 11.8, 9.8, .05, 1.9, 'eP').box(0, .44, 11.8, 9.8, .05, 1.9, 'eP')
for x in (-3.6, -1.8, 0, 1.8, 3.6): p.box(x, -.49, 12.05, 1.3, .05, 1.4, 'W', .02).box(x, .49, 12.05, 1.3, .05, 1.4, 'W', .02)
p.done()
# ---------------------------------------------------------------- hill gallery: a roofed shelter over the pass road, open to the valley. 4.4 m along x, wall on +y
p = part('gallery'); p.at(yaw=QT) # after the turn, local +x is world +y
p.ext([(7.0, -2), (8.6, -2), (8.6, 7.4), (-8.4, 6.5), (-8.4, 5.75), (7.0, 6.1)], -2.25, 2.25, 'ST').box(-7.7, 0, -2, .8, .9, 8, 'L', .06).box(-7.7, 0, 5.2, .9, 4.5, .6, 'L').box(6.95, 0, 1.0, .06, 4.5, .28, 'Y').box(6.94, 0, 1.4, .05, 4.5, .1, 'K').box(6.9, 0, 2.6, .08, 4.5, .08, 'M')
p.box(3.4, 0, 5.72, .3, 2.6, .12, 'eS').box(-3.4, 0, 5.56, .3, 2.6, .12, 'eS').ball(8.7, .6, 7.0, 1.1, 'LF', (1, 1.5, .6), 8, .3, 3).ball(7.0, -1.2, 7.3, .9, 'LF', (1.3, 1.2, .5), 8, .3, 5).done()
p = part('gallery_gate'); p.at(yaw=QT)
p.ext([(-8.9, -2), (-7.2, -2), (-7.2, 5.6), (6.9, 5.9), (6.9, -2), (9.4, -2), (9.4, 8.7), (-8.9, 8.0)], -.5, .5, 'RU').box(0, -.56, 6.45, 7, .1, 1.1, 'G').box(0, .56, 6.45, 7, .1, 1.1, 'G').box(0, -.62, 6.6, 6.6, .04, .8, 'W').box(0, .62, 6.6, 6.6, .04, .8, 'W')
for y in (-.55, .55):
    for k in range(6): p.box(-8.05, y, .3 + k * .7, 1.7, .06, .36, 'Y' if k % 2 else 'K')
    for x in (-5.5, 5.2): p.box(x, y, 6.6, .5, .12, .5, 'eY', .05)
p.done()
# ---------------------------------------------------------------- police helicopter, spike strip
p = part('heli'); p.ball(.6, 0, 1.55, 1.25, 'K', (1.5, .92, .95), 16).ball(1.35, 0, 1.6, 1.02, 'GL', (1.2, .98, .86), 14).box(-.4, 0, 1.0, 2.6, 2.02, .4, 'W', .06).box(-.7, 0, 2.5, 1.5, .8, .5, 'W', .12).tube((-1.2, 0, 1.95), (-5.6, 0, 2.35), .36, 'K', 10, .13)
p.ext([(-5.3, 2.2), (-5.9, 2.2), (-6.5, 3.9), (-6.0, 3.9)], -.06, .06, 'W').box(-5.2, 0, 2.3, .6, 1.9, .06, 'W').tube((-6.0, -.16, 2.9), (-6.0, .16, 2.9), .75, 'M', 14).box(-3.4, 0, 1.98, .8, .72, .36, 'Y').tube((-.7, 0, 2.95), (-.7, 0, 3.35), .1, 'CH', 8)
for y in (-1, 1): p.tube((1.9, y * 1.05, .1), (-1.6, y * 1.05, .1), .06, 'CH', 6).tube((.9, y * .7, .8), (.9, y * 1.05, .1), .05, 'CH', 5).tube((-.8, y * .7, .8), (-.8, y * 1.05, .1), .05, 'CH', 5).box(-.4, y * 1.03, 1.45, 1.3, .03, .42, 'eB' if y > 0 else 'eR')
p.ball(1.5, 0, .55, .3, 'CH', n=10).ball(1.62, 0, .48, .22, 'eW', n=8).done()
p = part('heli_rotor'); 
for k in range(4): a = k * QT; p.box(math.cos(a) * 2.6, math.sin(a) * 2.6, 0, 5.0, .3, .04, 'D', 0, Matrix.Rotation(a, 4, 'Z'))
p.tube((0, 0, -.06), (0, 0, .14), .22, 'CH', 10).done()
p = part('spikes'); p.box(0, 0, .01, .5, 7.2, .05, 'K')
for i in range(24):
    y = -3.45 + i * .3; p.tube((-.1 if i % 2 else .1, y, .05), (-.1 if i % 2 else .1, y, .24), .05, 'CH', 4, .004); 
    if i % 3 == 0: p.box(0, y, .06, .5, .12, .01, 'eY')
for y in (-3.75, 3.75): p.box(0, y, 0, .7, .3, .3, 'R', .03).ball(0, y, .36, .1, 'eR', n=6)
p.done()
# ---------------------------------------------------------------- things to do: delivery stand, taxi stand, crew banner, car meet
p = part('jobstand'); p.box(0, 0, 0, 1.6, 2.6, .14, 'L', .03).box(-.45, 0, .14, .5, 2.2, 1.0, 'O', .04).box(-.18, 0, .5, .03, 1.7, .4, 'W')
for x, y, z, a, c in ((.35, -.7, .14, .7, 'WD'), (.3, .1, .14, .6, 'SK'), (.35, .8, .14, .75, 'WD'), (.32, -.5, .84, .45, 'SK'), (.35, .65, .89, .5, 'WD')): p.box(x, y, z, a, a, a, c, .02).box(x, y, z + a, a * .16, a * 1.01, .01, 'W').box(x + a / 2, y, z + a * .5, .01, a * .4, a * .25, 'W')
for y in (-1.2, 1.2): p.tube((-.5, y, .1), (-.5, y, 2.9), .05, 'CH', 6)
p.box(-.2, 0, 2.8, 1.5, 2.9, .1, 'O', .03, ry(.16)).box(-.45, 0, 2.95, .14, 2.2, .7, 'W', .03).box(-.37, 0, 3.05, .03, 1.9, .5, 'eY').done()
p = part('taxistand'); p.box(0, 0, 0, 1.4, 3.4, .12, 'L', .03).box(-.55, 0, 2.35, 1.6, 3.4, .1, 'Y', .04).box(-.6, 0, .55, .08, 3.2, 1.7, 'TJ')
for y in (-1.6, 1.6): p.tube((-.6, y, .1), (-.6, y, 2.4), .06, 'K', 6)
p.box(-.25, 0, .4, .4, 2.4, .08, 'WD', .02).box(0, 0, 2.45, .16, 1.4, .5, 'K', .04).box(.09, 0, 2.52, .03, 1.2, .36, 'eY').box(-.09, 0, 2.52, .03, 1.2, .36, 'eY').done()
p = part('crewflag'); p.tube((0, 0, 0), (0, 0, 7.2), .09, 'CH', 8, .06).box(0, 0, 0, .8, .8, .35, 'D', .08).ball(0, 0, 7.3, .16, 'eY', n=8).box(0, .85, 6.7, .08, 1.7, .08, 'CH')
for i in range(5): p.box(.05 * math.sin(i * 1.3), .85, 5.8 - i * .82, .05, 1.5, .84, 'TI')
p.box(0, .85, 2.35, .06, 1.5, .18, 'W').box(0, .85, 6.1, .07, 1.5, .12, 'W').done()
p = part('meetbooth') # sound truck: open side towards +x
p.box(0, 0, .5, 2.4, 6.4, .3, 'K', .04).box(-1.1, 0, .8, .2, 6.4, 2.9, 'P', .03).box(0, -3.1, .8, 2.4, .2, 2.9, 'P', .03).box(0, 3.1, .8, 2.4, .2, 2.9, 'P', .03).box(.2, 0, 3.7, 2.8, 6.5, .16, 'P', .04).box(1.9, 0, 4.0, 1.6, 6.4, .08, 'PK', 0, ry(.3)).box(-.98, 0, 1.5, .04, 5.4, 1.8, 'eP').box(-.95, 0, 1.75, .04, 4.6, 1.2, 'K').box(1.24, 0, 3.55, .06, 6.2, .1, 'eC')
p.box(.55, 0, .8, .7, 2.2, .95, 'D', .04).box(.55, 0, 1.75, .62, 2.0, .08, 'K').box(.92, 0, .95, .03, 1.9, .6, 'eC')
for y in (-.6, .6): p.tube((.55, y, 1.83), (.55, y, 1.88), .24, 'CH', 14).tube((.55, y, 1.88), (.55, y, 1.9), .08, 'eR', 10)
for y in (-2.35, 2.35):
    p.box(.6, y, .8, .9, 1.1, 2.4, 'K', .05)
    for z in (1.2, 2.0, 2.75): p.tube((1.04, y, z), (1.1, y, z), .36 if z < 2.5 else .2, 'M', 16).tube((1.1, y, z), (1.12, y, z), .15, 'eY' if z < 2.5 else 'CH', 10)
for y in (-2.2, 2.2):
    for x in (-.7,): p.tube((x, y - .14, .36), (x, y + .14, .36), .36, 'TY', 14)
p.done()
def show(p, col2, wing):
    p.box(0, 0, .13, 4.0, 1.98, .1, col2, .03).box(2.15, 0, .12, .5, 1.9, .05, 'K', .01).box(-2.2, 0, .15, .4, 1.6, .12, 'K', .02).box(0, 0, .09, 3.4, 1.6, .03, 'eP' if wing == 1 else 'eC' if wing == 2 else 'eG')
    for x in (-1.35, 1.38):
        for y in (-1, 1): p.tube((x, y * .84, .34), (x, y * .95, .34), .345, 'TY', 16).tube((x, y * .95, .34), (x, y * .96, .34), .25, 'Y' if wing == 1 else 'W', 10)
    for y in (-.3, .3): p.box(0 if wing != 3 else .5, y, .965 if wing == 3 else 1.475, 1.0, .22, .012, col2)
    p.box(1.5, 0, .86, 1.1, .5, .02, col2)
    if wing == 1: p.box(-2.0, 0, 1.42, .42, 1.8, .05, col2, .01, ry(-.1)).box(-1.95, -.5, .9, .1, .04, .55, 'K').box(-1.95, .5, .9, .1, .04, .55, 'K').box(-2.0, -.9, 1.3, .5, .03, .26, 'K').box(-2.0, .9, 1.3, .5, .03, .26, 'K')
    if wing == 2: p.box(-2.1, 0, .95, .4, 1.66, .05, 'TI', .01, ry(.45))
    if wing == 3: p.box(-2.0, 0, 1.25, .3, 1.5, .05, col2, .01).box(-1.95, 0, .9, .1, 1.2, .36, 'K')
sedan('v_show1', 'TI', lambda p: show(p, 'R', 1)); sedan('v_show2', 'TI', lambda p: show(p, 'B', 2)); sedan('v_show3', 'TI', lambda p: show(p, 'Y', 3))

exec(compile(open(HERE + '/city_more.py').read(), 'city_more.py', 'exec'))
exec(compile(open(HERE + '/roam_parts.py').read(), 'roam_parts.py', 'exec'))
exec(compile(open(HERE + '/country_parts.py').read(), 'country_parts.py', 'exec'))
exec(compile(open(HERE + '/trees.py').read(), 'trees.py', 'exec'))
if os.environ.get('ONLY') != 'old': exec(compile(open(HERE + '/houses.py').read(), 'houses.py', 'exec'))
if os.environ.get('ONLY') != 'old': exec(compile(open(HERE + '/garage_more.py').read(), 'garage_more.py', 'exec'))
json.dump({'names': NAMES, 'colors': [PAL[k] for k in NAMES], 'emit': [EMIT.get(k, 0) for k in NAMES], 'surf': [255 if k in GLOSS else SURF.get(k, 0) for k in NAMES], 'tint': [int(k in TINT) for k in NAMES]}, open(HERE + '/city.palette.json', 'w'))
from slim import slim
bpy.ops.export_scene.gltf(filepath=HERE + '/city.glb', export_format='GLB', export_materials='NONE', export_yup=True, export_animations=False); slim(HERE + '/city.glb')
# lay the kit out in rows for the .blend, so it can be browsed
x = y = 0
for o in list(bpy.context.collection.objects):
    d = o.dimensions; o.location = (x + d.x / 2, y, 0); x += d.x + 1.5
    if x > 90: x = 0; y -= 16
bpy.ops.wm.save_as_mainfile(filepath=HERE + '/city.blend', compress=True)
print(len(OUT), 'parts', sum(n for _, n in OUT), 'triangles'); print(' '.join(f'{a}:{n}' for a, n in OUT))
