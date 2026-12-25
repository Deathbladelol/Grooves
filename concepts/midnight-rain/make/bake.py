"""Works out where the light of the city falls, once, in Blender, so that a phone only has to look it up.
./bp.sh bake.py ground|walls|cars [samples]   then  ./bp.sh bake.py pack
ground: every 30 cm of street. walls: every 33 cm of house front. cars: light from six sides, every 2 m of street, at bonnet height."""
import sys
from lib import *
C = json.load(open(D + '/../data/city.json')); X0, Y0, SX, SY = C['box']; LMW, LMH = C['lm']; WHAT = sys.argv[1]; SPP = int(sys.argv[2]) if len(sys.argv) > 2 else 64; GW, GH = 2736, 1968; CX, CY = 410, 295
if WHAT == 'pack':
    from PIL import Image; import OpenEXR
    def load(n): p = OpenEXR.File(f'{WORK}lm_{n}.exr').parts[0]; c = p.channels; a = c['RGB'].pixels if 'RGB' in c else c['RGBA'].pixels[..., :3] if 'RGBA' in c else np.stack([c[k].pixels for k in 'RGB'], -1); return a.astype(np.float32)
    info = {}
    for n, q in (('ground', 93), ('walls', 93), ('cars', 95)):
        a = np.maximum(load(n), 0); r = float(np.percentile(a[a.sum(-1) > 0], 99.85)); info[n] = r; e = (np.sqrt(np.clip(a / r, 0, 1)) * 255 + .5).astype(np.uint8); Image.fromarray(e).save(f'{OUT}light_{n}.webp', quality=q, method=6); print(n, a.shape, 'top', r, 'mean', a.mean((0, 1)))
    json.dump(info, open(D + '/../data/light.json', 'w')); sys.exit()
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; from PIL import Image
SI = json.load(open(D + '/signs.json')); im = np.asarray(Image.open(os.environ.get('SIGNS', WORK + 'signs.png')).convert('RGB')).astype(float) / 255; im = im ** 2.2; AVG = [im[y:y + h, x:x + w].mean((0, 1)) for x, y, w, h in SI]; PALE = {0, 1, 3, 5, 6, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 41}
rm = np.asarray(Image.open(OUT + 'rooms.webp').convert('RGB')).astype(float) / 255; rm = rm ** 2.2; RAVG = [rm[i // 4 * 512:i // 4 * 512 + 512, i % 4 * 512:i % 4 * 512 + 512].mean((0, 1)) for i in range(16)]
def glowm():
    m, N, b = new('glow'); a = N('Attribute', attribute_name='E'); e = N('Emission', a.outputs['Color'], 1); t = N('BsdfTransparent'); k = N.m('MULTIPLY', N('NewGeometry').outputs['Backfacing'], N('Attribute', attribute_name='one').outputs['Fac']); N.link(N('MixShader', k, e.outputs[0], t.outputs[0]).outputs[0], N.n['Material Output'].inputs[0]); return m
class Glow:
    def __init__(s): s.v = []; s.f = []; s.c = []; s.o = []
    def quad(s, a, b, c, d, col, one=1): i = len(s.v); s.v += [a, b, c, d]; s.f.append((i, i + 1, i + 2, i + 3)); s.c += [(*col, 1)] * 4; s.o += [one] * 4
    def put(s): me = bpy.data.meshes.new('glow'); me.from_pydata(s.v, [], s.f); a = me.attributes.new('E', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.array(s.c, np.float32).ravel()); a = me.attributes.new('one', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.array(s.o, np.float32)); me.materials.append(glowm()); return put(me)
G_ = Glow(); wall = flat('wall', '#8a857c', .9); road = flat('road', '#3c3d40', .9); dark = flat('dark', '#50504e', .9); B = Build(); import base64; CELL = np.frombuffer(base64.b64decode(C['cells']), np.uint8).reshape(-1, 4); MODS = C['mods']; BU = C['buildings']; wv, wuv = [], []; BAL = {MODS.index('balcony'), MODS.index('balcony2')}
ROOMG = 1.5
for w in C['walls']:
    b = BU[w['b']]; o, d = np.array(w['o']), np.array(w['d']); n = np.array([d[1], -d[0]]); L = w['nb'] * 3.0; top = b['top'] + .8; p = lambda s, z, k=0: (*(o + d * s + n * k), z); shop = w['front'] and 'place' in b; lo = 3.8 if shop else 0; wv.append([p(0, lo), p(L, lo), p(L, top), p(0, top)]); x, y, a, h = w['lm']; yl = y + 1 + (h - 2) * lo / top; wuv.append([((x + 1) / LMW, yl / LMH), ((x + a - 1) / LMW, yl / LMH), ((x + a - 1) / LMW, (y + h - 1) / LMH), ((x + 1) / LMW, (y + h - 1) / LMH)])
    if w['px'] == 1: continue
    for f in range(1 if shop else 0, w['nf'] + 1):
        for j in range(w['nb']):
            m, r, br, _ = CELL[w['s'] + f * w['nb'] + j]; z = 0 if f == 0 else 3.8 + (f - 1) * 3.1
            if br:
                c = RAVG[r] * (br / 255 * ROOMG); z0, z1, s0, s1 = (z + .3, z + 2.6, .1, 2.9) if f == 0 and MODS[m] != 'door' else (z + .1, z + 2.2, .7, 1.5) if f == 0 else (z + .95, z + 2.35, .5, 2.5); G_.quad(p(j * 3 + s0, z0, .02), p(j * 3 + s1, z0, .02), p(j * 3 + s1, z1, .02), p(j * 3 + s0, z1, .02), c)
            if m in BAL and f: a0, a1 = j * 3, j * 3 + 3; q = [p(a0, z, 0), p(a1, z, 0), p(a1, z, 1.05), p(a0, z, 1.05)]; B.quad(*q, dark); B.quad(p(a0, z, 1.05), p(a1, z, 1.05), p(a1, z + (1.1 if MODS[m] == 'balcony2' else .4), 1.05), p(a0, z + (1.1 if MODS[m] == 'balcony2' else .4), 1.05), dark)
for s in C['signs']:
    c, d = np.array(s['c'][:2]), np.array(s['d']); z = s['c'][2]; k = s['w'] / 2; h = s['h'] / 2; col = AVG[s['s']] * s['e'] * (.42 if s['s'] in PALE else 1.15); q = [(*(c - d * k), z - h), (*(c + d * k), z - h), (*(c + d * k), z + h), (*(c - d * k), z + h)]; G_.quad(*q, col, 0 if s['t'] == 'flag' else 1)
for p in C['props']:
    if p[0] == 'vend': o, d = np.array(p[1:3]), np.array(p[4:6]); n = np.array([d[1], -d[0]]); [G_.quad(*[(*(o + d * (i * 1.05 + a) + n * .8), z) for a, z in ((.09, 1.0), (.91, 1.0), (.91, 1.75), (.09, 1.75))], np.array([.75, .85, 1.0]) * 3.2) for i in range(2)]
for x, y, z, k in C['lamps']:
    l = light('SPOT', (x, y, z), 950 * k, '#ffc07a', (x, y, 0), .14, spot_size=2.5, spot_blend=.8)
for k in C['deck']:
    x, h, z = k['x'], k['half'], k['z']; B.box((x - h, k['y0'], z), (x + h, k['y1'], z + 1.4), dark); [B.box((x + e * st - 1, y - 1, 0), (x + e * st + 1, y + 1, z), dark) for y, st in k['col'] for e in (-1, 1)]
    for y in np.arange(-280, 280, 24): G_.quad((x - .8, y - .1, z - .75), (x + .8, y - .1, z - .75), (x + .8, y + .1, z - .75), (x - .8, y + .1, z - .75), np.array([1, .52, .20]) * 34, 0)
G_.put(); put(B.mesh('blocks'))
# the rooms you can go into stand in the houses, lamps and all, so their light falls out of the door
def room(kind, have={}):
    if kind not in have:
        with bpy.data.libraries.load(WORK + f'room_{kind}.blend', link=False) as (a, b): b.objects = ['room']
        o = b.objects[0]; me = o.data
        for i, m in enumerate(me.materials):
            q = m.node_tree.nodes['Principled BSDF']
            if q.inputs['Emission Strength'].default_value > 0: continue
            c = q.inputs['Base Color']; c = (.32, .30, .28) if c.links else tuple(c.default_value)[:3]; n = '#%02x%02x%02x' % tuple(int(min(1, max(0, v)) ** (1 / 2.2) * 15) * 17 for v in c); me.materials[i] = bpy.data.materials.get(n) or flat(n, n, .8)
        have[kind] = me
    return have[kind]
if '--norooms' not in sys.argv:
    for q in C['places']:
        if not os.path.exists(WORK + f'room_{q["kind"]}.blend'): print('NO ROOM', q['kind']); continue
        o = bpy.data.objects.new('room', room(q['kind'])); sc.collection.objects.link(o); o.location = (q['o'][0], q['o'][1], .003); o.rotation_euler = (0, 0, math.atan2(q['d'][1], q['d'][0]))
def plane(name, quads, uvs, m):
    me = bpy.data.meshes.new(name); v = [tuple(map(float, p)) for q in quads for p in q]; me.from_pydata(v, [], [(i, i + 1, i + 2, i + 3) for i in range(0, len(v), 4)]); u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.array(uvs, np.float32).ravel()); me.materials.append(m); return put(me)
gr = plane('ground', [[(X0, Y0, 0), (X0 + SX, Y0, 0), (X0 + SX, Y0 + SY, 0), (X0, Y0 + SY, 0)]], [[(0, 0), (1, 0), (1, 1), (0, 1)]], road); wl = plane('walls', wv, wuv, wall)
B = Build(); [B.quad(*[(*(np.array(b['o']) + np.array(b['d']) * s + np.array([-b['d'][1], b['d'][0]]) * t), b['top']) for s, t in ((0, 0), (b['nb'] * 3, 0), (b['nb'] * 3, 9), (0, 9))], dark) for b in BU]; put(B.mesh('roofs'))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.36, .50, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .075
if WHAT == 'cars':
    e = Image.open(OUT + 'edge.png'); E = np.asarray(e.split()[0]).astype(float); Ft = np.asarray(e.split()[2]).astype(float); at = lambda A, x, y: (A[min(1179, max(0, int((y - Y0) * 2))), min(1639, max(0, int((x - X0) * 2)))] - 128) / 16; RM = [(np.array(q['o']), np.array(q['d']), q['w'], q['depth']) for q in C['places']]; inroom = lambda x, y: any(-.6 < (np.array([x, y]) - o) @ d < w + .6 and -.6 < (np.array([x, y]) - o) @ np.array([-d[1], d[0]]) < dp + .6 for o, d, w, dp in RM); Q, U = [], []; r = .015
    for j in range(CY):
        for i in range(CX):
            x, y = X0 + (i + .5) * 2, Y0 + (j + .5) * 2
            if at(E, x, y) < -4.2 and at(Ft, x, y) < -1.2 and not inroom(x, y): continue
            P = np.array([x, y, .85])
            for f, (n, a, b) in enumerate((((1, 0, 0), (0, 1, 0), (0, 0, 1)), ((-1, 0, 0), (0, -1, 0), (0, 0, 1)), ((0, 1, 0), (-1, 0, 0), (0, 0, 1)), ((0, -1, 0), (1, 0, 0), (0, 0, 1)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (-1, 0, 0), (0, 1, 0)))):
                n, a, b = map(np.array, (n, a, b)); c = P + n * .05; Q.append([c - a * r - b * r, c + a * r - b * r, c + a * r + b * r, c - a * r + b * r]); u, v = f % 3 * CX + i, f // 3 * CY + j; U.append([((u + s) / (3 * CX), (v + t) / (2 * CY)) for s, t in ((0, 0), (1, 0), (1, 1), (0, 1))])
    tg = plane('cars', Q, U, wall); size = (3 * CX, 2 * CY); print('probes', len(Q) // 6)
else: tg, size = (gr, (GW, GH)) if WHAT == 'ground' else (wl, (LMW, LMH))
img = bpy.data.images.new('bake', *size, float_buffer=True, alpha=False); img.colorspace_settings.name = 'Non-Color'; m = tg.data.materials[0].copy(); tg.data.materials[0] = m; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t; t.select = True
sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_light_tree = True; c.max_bounces = 3; c.diffuse_bounces = 3; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 0; c.use_adaptive_sampling = False; c.caustics_reflective = False; bpy.context.view_layer.objects.active = tg; tg.select_set(True)
import time; t0 = time.time(); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0 if WHAT == 'cars' else 2, use_clear=True); print('BAKE', WHAT, round(time.time() - t0, 1), flush=True)
a = np.empty(size[0] * size[1] * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(size[1], size[0], 4)[..., :3]  # row 0 is the south edge
if WHAT == 'cars':
    for f in range(6): # probes that landed inside a wall or a counter take the light of the free ones next to them
        i, j = f // 3 * CY, f % 3 * CX; t = a[i:i + CY, j:j + CX].copy(); ok = t.sum(-1) > 2e-3
        for _ in range(3): k = np.pad(ok, 1); v = np.pad(t * ok[..., None], ((1, 1), (1, 1), (0, 0))); n = sum(np.roll(k, s, (0, 1)) for s in ((0, 1), (0, -1), (1, 0), (-1, 0)))[1:-1, 1:-1]; m = sum(np.roll(v, s, (0, 1)) for s in ((0, 1), (0, -1), (1, 0), (-1, 0)))[1:-1, 1:-1]; new = ~ok & (n > 0); t[new] = m[new] / n[new][:, None]; ok |= new
        a[i:i + CY, j:j + CX] = t
# smooth the grain away, gently, keeping hard shadow edges
if WHAT != 'cars':
    from scipy.ndimage import uniform_filter as uf
    g = np.log1p(a.mean(-1) * 8); r = 2; e = .012; k = 2 * r + 1; mg = uf(g, k); vg = uf(g * g, k) - mg * mg; o = np.empty_like(a)
    for q in range(3): p = np.sqrt(np.maximum(a[..., q], 0)); mp = uf(p, k); A = (uf(g * p, k) - mg * mp) / (vg + e); b = mp - A * mg; o[..., q] = np.maximum(uf(A, k) * g + uf(b, k), 0) ** 2
    a = o
import OpenEXR; OpenEXR.File({'compression': OpenEXR.ZIP_COMPRESSION, 'type': OpenEXR.scanlineimage}, {'RGB': np.ascontiguousarray(a)}).write(f'{WORK}lm_{WHAT}.exr'); print('mean', a.mean((0, 1)), 'max', a.max(), flush=True)
