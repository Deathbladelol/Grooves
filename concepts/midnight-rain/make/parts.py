"""Things rooms and shop fronts are made of."""
from lib import *
W, H, G = 3.0, 3.1, 3.8
S_ = json.load(open(D + '/signs.json')); SIGNS = os.environ.get('SIGNS', WORK + 'signs.png')
def poster(i, emit=0):
    n = f'P{i} {emit}'; m = bpy.data.materials.get(n)
    if m: return m
    m, N, b = new(n); x, y, w, h = S_[i]; q = N('SeparateXYZ', N('TexCoord').outputs['UV']); c = N.img(SIGNS, N('CombineXYZ', N.rng(q.outputs[0], 0, 1, x / 4096, (x + w) / 4096), N.rng(q.outputs[1], 0, 1, 1 - (y + h) / 3072, 1 - y / 3072), 0).outputs[0]); N.link(N.mix(1, c, (.85,) * 3 + (1,), 'MULTIPLY'), b.inputs['Base Color']); b.inputs['Roughness'].default_value = .4
    if emit: N.link(c, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    return m
def wood(name, col, size=1.2, rough=.5):
    m, N, b = new(name); g = N('NewGeometry').outputs['Position']; n = N('TexNoise', N('VectorMath', g, (26 / size, 26 / size, 1.3 / size), operation='MULTIPLY').outputs[0]); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 6; a = lin(col); N.link(N.mix(N.rng(n.outputs[0], .3, .7), (*[v * .55 for v in a], 1), (*[v * 1.25 for v in a], 1)), b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; return m
def cloth(name, col, col2=None, k=14):
    m, N, b = new(name); g = N('SeparateXYZ', N('NewGeometry').outputs['Position']); s = N.m('ADD', N.m('MULTIPLY', N.m('SINE', N.m('MULTIPLY', g.outputs[0], k * 3.1)), .5), .5); a = lin(col); N.link(N.mix(s, (*[v * .62 for v in a], 1), (*a, 1)), b.inputs['Base Color']); b.inputs['Roughness'].default_value = .9; return m
GOODS = [flat('g' + str(i), c, .45) for i, c in enumerate(('#b8322a', '#e2b23a', '#2f6f9f', '#e9e6dc', '#3d7a4a', '#d9753a', '#6b3f7a', '#1f2a3a', '#c9c4b0', '#7a4a2a', '#d64c7a', '#4fb0b8', '#f2efe6', '#a3c14a'))]
def goods(B, x0, x1, y0, y1, z, q, hi=(.12, .3), w=(.05, .15), cols=GOODS, bottles=.4, gap=.01):
    """a row of things on a shelf: boxes, packets, bottles"""
    x = x0
    while x < x1 - .05:
        k = q.uniform(*w); h = q.uniform(*hi); m = q.choice(cols); n = q.choice((1, 2, 3, 4))
        for _ in range(n):
            if x + k > x1: break
            if q.random() < bottles: B.cyl((x + k / 2, y0 + .05, z), (x + k / 2, y0 + .05, z + h * .7), k * .42, m, 8); B.cyl((x + k / 2, y0 + .05, z + h * .7), (x + k / 2, y0 + .05, z + h), k * .18, q.choice(cols), 6)
            else: B.box((x, y0 + q.uniform(0, .03), z), (x + k, y1 - .03, z + h), m)
            x += k + gap
        x += q.uniform(0, .04)
def shelf(B, x0, x1, y0, y1, zs, m, q, **k):
    for z in zs: B.box((x0, y0, z - .03), (x1, y1, z), m); goods(B, x0 + .02, x1 - .02, y0 + .02, y1 - .02, z, q, **k)
    B.box((x0 - .02, y0, 0), (x0, y1, zs[-1] + .4), m); B.box((x1, y0, 0), (x1 + .02, y1, zs[-1] + .4), m); B.box((x0, y1 - .02, 0), (x1, y1, zs[-1] + .4), m)
def books(B, x0, x1, y0, y1, z, q, hi=(.19, .27)):
    x = x0
    while x < x1 - .03: k = q.uniform(.014, .045); h = q.uniform(*hi); B.box((x, y0 + q.uniform(0, .02), z), (x + k, y1, z + h), q.choice(GOODS)); x += k + .002
def model(name, loc, rot=0, scale=1):
    for me in scanned(name).values(): put(me, name, loc, rot, scale=scale)
