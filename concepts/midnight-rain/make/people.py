"""The people of Midnight Rain, built from the free (CC0) MakeHuman body, clothes and hair that come in the ara3d-data npm package.
HUM = its assets folder. ./bp.sh people.py look name...   a picture of them side by side
./bp.sh people.py face name                               the portrait used in the story, ../tex/face_name.webp
./bp.sh people.py talk name...                            ../data/face_name.json: how each face moves, 13 ways, and the teeth
./bp.sh people.py make name...                            ../tex/man_name_a.webp (colour, hair cut-out), ../tex/man_name_b.webp (surface), ../data/man_name.json
Axes in the game: x to their left, y up, z forward, feet at 0."""
import sys, gzip, struct
from lib import *
HUM = os.environ['HUM'] + '/'; WHAT, WHO = sys.argv[1], sys.argv[2:]
TY = {'Float32Array': '<f4', 'Uint32Array': '<u4', 'Uint16Array': '<u2', 'Int16Array': '<i2', 'Uint8Array': 'u1'}
def pack(f):
    b = open(HUM + f, 'rb').read(); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b; n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n].rstrip(b'\0 ')); o = 8 + n; return h['meta'], {a['name']: np.frombuffer(b, TY[a['type']], a['length'], o + a['offset']) for a in h['arrays']}
BM, BA = pack('base.pack'); TM, TA = pack('targets.pack'); TG = TM['targets']; BASE = BA['positions'].reshape(-1, 3).astype(np.float64)
def target(P, name, w):
    if not w: return
    if name not in TG: print('no target', name); return
    s, n, k = TG[name]; i = np.cumsum(TA['idx'][s:s + n].astype(np.int64)) & 65535
    for a, c in enumerate('xyz'): d = (TA[c + 'lo'][s:s + n].astype(np.uint16) | TA[c + 'hi'][s:s + n].astype(np.uint16) << 8).astype(np.uint16); P[i, a] += (np.cumsum(d.astype(np.int64)) & 65535).astype(np.uint16).astype(np.int16) * k * w
# ---------------------------------------------------------------- the bones of the game, and which of the 163 bones each stands for
BONES = [('hips', -1), ('belly', 0), ('chest', 1), ('upper', 2), ('neck', 3), ('head', 4)]
for s in 'LR': b0 = len(BONES); BONES += [('clav' + s, 3), ('arm' + s, b0), ('fore' + s, b0 + 1), ('hand' + s, b0 + 2), ('fing' + s, b0 + 3), ('tips' + s, b0 + 4), ('thumb' + s, b0 + 3)]
for s in 'LR': b0 = len(BONES); BONES += [('thigh' + s, 0), ('shin' + s, b0), ('foot' + s, b0 + 1), ('toes' + s, b0 + 2)]
_i = [n for n, _ in BONES].index   # added at the end: the trigger finger in two parts, the end of the thumb, the eyes, the little finger in two parts
for s in 'LR': BONES += [('ind' + s, _i('hand' + s)), ('int' + s, len(BONES)), ('tht' + s, _i('thumb' + s))]
BONES += [('eyeL', 5), ('eyeR', 5)]
for s in 'LR': BONES += [('pin' + s, _i('hand' + s)), ('pit' + s, len(BONES))]
BI = {n: i for i, (n, _) in enumerate(BONES)}
def reduce(n):
    b, s = (n[:-2], n[-1]) if n[-2:] in ('.L', '.R') else (n, '')
    if b in ('root', 'pelvis'): return 'hips'
    if b in ('spine05', 'spine04'): return 'belly'
    if b in ('spine03', 'spine02', 'breast'): return 'chest'
    if b == 'spine01': return 'upper'
    if b[:4] == 'neck': return 'neck'
    if b in ('clavicle', 'shoulder01'): return 'clav' + s
    if b[:8] == 'upperarm': return 'arm' + s
    if b[:8] == 'lowerarm': return 'fore' + s
    if b == 'wrist' or b[:4] == 'meta': return 'hand' + s
    if b[:7] == 'finger1': return ('thumb' if b[-1] == '1' else 'tht') + s
    if b[:7] == 'finger5': return ('pin' if b[-1] == '1' else 'pit') + s
    if b[:7] == 'finger2': return ('ind' if b[-1] == '1' else 'int') + s
    if b[:6] == 'finger': return ('fing' if b[-1] == '1' else 'tips') + s
    if b[:8] == 'upperleg': return 'thigh' + s
    if b[:8] == 'lowerleg': return 'shin' + s
    if b == 'foot': return 'foot' + s
    if b[:3] == 'toe': return 'toes' + s
    return 'head'
RED = np.array([BI[reduce(b['name'])] for b in BM['bones']])
J0 = {'hips': 'root', 'belly': 'spine05', 'chest': 'spine03', 'upper': 'spine01', 'neck': 'neck01', 'head': 'head'}
for s in 'LR': J0.update({'clav' + s: 'clavicle.' + s, 'arm' + s: 'upperarm01.' + s, 'fore' + s: 'lowerarm01.' + s, 'hand' + s: 'wrist.' + s, 'fing' + s: 'finger3-1.' + s, 'tips' + s: 'finger3-2.' + s, 'thumb' + s: 'finger1-1.' + s, 'tht' + s: 'finger1-2.' + s, 'ind' + s: 'finger2-1.' + s, 'int' + s: 'finger2-2.' + s, 'eye' + s: 'eye.' + s, 'pin' + s: 'finger5-1.' + s, 'pit' + s: 'finger5-2.' + s, 'thigh' + s: 'upperleg01.' + s, 'shin' + s: 'lowerleg01.' + s, 'foot' + s: 'foot.' + s, 'toes' + s: 'toe3-1.' + s})
W0 = np.zeros((len(BASE), len(BONES))); _o = BA['wOff']; np.add.at(W0, (np.repeat(np.arange(len(BASE)), np.diff(_o)), RED[BA['wBone']]), BA['wVal'])
# ---------------------------------------------------------------- who is who. top, low, shirt: colours laid over the greyed cloth
S = dict(sex='male', eth='asian', age='young', muscle=.55, weight=.5, height=.5, more={}, eyes='brown', brow='001', lash='01', hair='short02', hc='#15110f', shoes='02', sc='#ffffff', top='#ffffff', low='#ffffff', shirt=None, kit='')
SMILE = {'expression/units/{e}/mouth-corner-puller': .35, 'expression/units/{e}/eye-left-slit': .15, 'expression/units/{e}/eye-right-slit': .15}; STERN = {'expression/units/{e}/eyebrows-left-down': .35, 'expression/units/{e}/eyebrows-right-down': .35, 'expression/units/{e}/mouth-compression': .3}
P = {
    'kaz': dict(S, tall=1.8, muscle=.68, weight=.44, outfit='male_casualsuit05', top='#23262c', low='#26303f', shirt='#5a1c20', hair='culturalibre_hair_05', skin='#f6e2d2', shoes='02', brow='002', more={'head/head-square': .3, 'chin/chin-width-incr': .25, 'chin/chin-prominent-incr': .3, 'cheek/l-cheek-bones-incr': .4, 'cheek/r-cheek-bones-incr': .4, **{k: v * .6 for k, v in STERN.items()}}),
    'mika': dict(S, fringe=1, tall=1.68, sex='female', muscle=.55, weight=.42, outfit='male_worksuit01', top='#c4541c', low='#c4541c', shirt='#e8e6e0', hair='toigo_blunt_bob_with_bangs', hc='#5a1f16', skin='#f3d9c4', shoes='02', brow='001', lash='02', eyes='brown', more={'head/head-oval': .5, **SMILE}),
    'ox': dict(S, tall=1.95, eth='african', age='middle', muscle=1, weight=.82, outfit='male_casualsuit03', top='#5a2420', low='#1d2128', hair=None, shoes='02', brow='004', more={'head/head-square': .6, 'neck/neck-scale-horiz-incr': .7, 'chin/chin-width-incr': .5, **{k: v * .5 for k, v in STERN.items()}}),
    'toma': dict(S, tall=1.75, eth='african', muscle=.35, weight=.3, outfit='male_casualsuit04', solid=1, top='#d9a51e', low='#3b4f6b', hair='culturalibre_hair_02', kit='glasses', hc='#1a100c', shoes='02', brow='003', eyes='brown', more={'head/head-triangular': .4, **{k: v * 1.4 for k, v in SMILE.items()}}),
    'crowe': dict(S, tall=1.84, eth='caucasian', age='old', muscle=.45, weight=.45, outfit='toigo_male_double-breasted_suit', top='#2a2d36', low='#2a2d36', shirt='#dfe3e8', tie='#6a1420', hair='short04', hc='#a9a9ab', shoes='04', brow='005', eyes='ice', more={'head/head-rectangular': .5, 'nose/nose-hump-incr': .5, 'cheek/l-cheek-volume-decr': .5, 'cheek/r-cheek-volume-decr': .5, **STERN}),
    'hale': dict(S, tall=1.8, eth='caucasian', sex='male', age='middle', muscle=.5, weight=.66, outfit='toigo_suit_with_jacket_and_bowtie', top='#6b5a44', low='#3a3630', shirt='#cfcac0', tie='#23364a', hair='short01', hc='#4a3626', hat='fedora01', shoes='01', brow='007', eyes='grey', more={'head/head-round': .4, 'chin/chin-width-incr': .4, **{k: v * .8 for k, v in STERN.items()}}),
    'cop': dict(S, tall=1.82, muscle=.7, weight=.55, outfit='male_casualsuit03', solid=1, top='#1b2740', low='#141a28', hair='short01', shoes='04', brow='008', kit='police', more={'head/head-rectangular': .4, **STERN}),
    'ren': dict(S, tall=1.70, age='old', muscle=.5, weight=.5, outfit='male_worksuit01', top='#46586b', low='#46586b', shirt='#cfc6b2', hair='short04', hc='#b9b8b4', skin='#cfe0ea', shoes='02', brow='005', eyes='brown', more={'head/head-round': .35, 'cheek/l-cheek-bones-incr': .3, 'cheek/r-cheek-bones-incr': .3, 'chin/chin-width-incr': .3, **SMILE}),
    'vance': dict(S, tall=1.83, eth='caucasian', muscle=.55, weight=.34, outfit='male_casualsuit05', top='#3a1d49', low='#15151a', shirt='#101014', hair='culturalibre_hair_01', hc='#2a1c14', shoes='04', brow='012', eyes='green', more={'head/head-triangular': .3, 'chin/chin-prominent-incr': .3, 'cheek/l-cheek-volume-decr': .5, 'cheek/r-cheek-volume-decr': .5, **SMILE}),
    'doc': dict(S, tall=1.67, sex='female', age='middle', eth='caucasian', muscle=.45, weight=.5, outfit='male_casualsuit05', top='#eef1f0', low='#2f5a5c', shirt='#6fa5a4', hair='rehmanpolanski_hair_bun_brown', hc='#6b4a34', shoes='02', brow='001', lash='01', eyes='grey', more={'head/head-oval': .3}),
    'm1': dict(S, tall=1.73, muscle=.45, weight=.5, outfit='toigo_male_double-breasted_suit', dye=1, shirt='#dfe3e8', tie='#3a2f50', hair='short01', shoes='04', brow='009', age='middle'),
    'm2': dict(S, tall=1.82, eth='caucasian', muscle=.6, weight=.42, outfit='male_casualsuit01', dye=1, hair='short02', hc='#5a3d26', shoes='02', brow='010', eyes='blue'),
    'm3': dict(S, tall=1.81, eth='african', muscle=.62, weight=.5, outfit='male_casualsuit05', dye=1, shirt='#8f9aa6', hair='short01', hc='#120d0b', shoes='02', brow='004'),
    'm4': dict(S, tall=1.7, age='middle', muscle=.45, weight=.78, outfit='male_casualsuit04', dye=1, solid=1, hair='short04', hc='#1a1715', shoes='01', brow='011'),
    'f1': dict(S, tall=1.64, sex='female', muscle=.4, weight=.4, outfit='female_elegantsuit01', dye=1, hair='toigo_curled_under_bob', hc='#120d0c', skin='#f3dccb', shoes='04', brow='001', lash='02', more={'head/head-oval': .4}),
    'f2': dict(S, tall=1.72, sex='female', eth='caucasian', muscle=.5, weight=.42, outfit='female_casualsuit01', dye=1, solid=1, hair='long01', hc='#7a5232', shoes='02', brow='002', lash='02', eyes='green'),
    'f3': dict(S, tall=1.69, sex='female', eth='african', muscle=.45, weight=.5, outfit='toigo_female_suit', dye=1, shirt='#e8e6e0', hair='bob02', hc='#1c110d', shoes='03', brow='001', lash='02'),
    'f4': dict(S, tall=1.62, sex='female', muscle=.4, weight=.46, outfit='toigo_halter_dress_midi', dye=1, solid=1, hair='ponytail01', hc='#2b1a14', shoes='03', skin='#f3dccb', brow='002', lash='01'),
}
AGES = {'young': {'young': 1}, 'middle': {'young': .5, 'old': .5}, 'old': {'old': 1}}
def tri(v, lo, mid, hi): return {lo: max(0, 1 - 2 * v), mid: 1 - abs(2 * v - 1), hi: max(0, 2 * v - 1)}
def body(c):
    """the body, as tall as it should be"""
    a, b = 0., 1.
    for _ in range(6):
        h = (a + b) / 2; p = shape_(dict(c, height=h)); y = p[:13380, 1]
        if (y.max() - y.min()) * .1 < c['tall'] - .02: a = h
        else: b = h
    return close(p)
def close(p):
    """the hands of the model are spread wide. Lays the fingers side by side, so that they close around a thing as one"""
    q = p.copy(); wb = [b['name'] for b in BM['bones']]; o = BA['wOff']; row = np.repeat(np.arange(len(BASE)), np.diff(o)); n_ = lambda v: v / np.linalg.norm(v)
    for s in 'LR':
        k = lambda f, e='head', j=1: joint(p, f'finger{f}-{j}.{s}', e); way = lambda f: n_(k(f, 'tail', 3) - k(f)); m = way(3); n = n_(np.cross(k(2) - k(5), m))
        for f, much in ((2, .75), (4, .85), (5, .92)):
            d = way(f); d = n_(d - n * d.dot(n)); e = n_(m - n * m.dot(n)); a = math.atan2(np.cross(d, e).dot(n), d.dot(e)) * much; w = np.zeros(len(p)); ok = np.isin(BA['wBone'], [i for i, b in enumerate(wb) if b.startswith(f'finger{f}-') and b.endswith('.' + s)]); np.add.at(w, row[ok], BA['wVal'][ok]); w = np.clip(w, 0, 1)
            for j in (1, 2, 3):
                for t in ('head', 'tail'): w[BM['joints'][f'finger{f}-{j}.{s}____{t}']] = 1
            c = k(f); v = p - c; R = v * math.cos(a) + np.cross(n, v) * math.sin(a) + np.outer(v @ n, n) * (1 - math.cos(a)); q += w[:, None] * (R + c - p)
    return q
def shape_(c):
    p = BASE.copy(); s = c['sex']; e = c['eth']
    for a, wa in AGES[c['age']].items():
        target(p, f'macrodetails/{e}-{s}-{a}', wa)
        for m, wm in tri(c['muscle'], 'min', 'average', 'max').items():
            for g, wg in tri(c['weight'], 'min', 'average', 'max').items():
                w = wa * wm * wg
                if w < 1e-6: continue
                k = f'{s}-{a}-{m}muscle-{g}weight'; target(p, 'macrodetails/universal-' + k, w); h = c['height']; target(p, f'macrodetails/height/{k}-{"max" if h > .5 else "min"}height', w * abs(2 * h - 1)); target(p, f'macrodetails/proportions/{k}-idealproportions', w * .6)
    for k, v in c['more'].items(): target(p, k.replace('{e}', e), v)
    return p
def joint(p, n, end='head'): return p[BM['joints'][n + '____' + end]].mean(0)
def fit(p, f):
    """a piece of clothing or hair laid on this body: points, faces, picture corners, bone weights"""
    m, a = pack(f'proxies/{f}.pack'); r, w = a['refs'].reshape(-1, 3), a['weights'].reshape(-1, 3).astype(np.float64); sc = np.array([abs(p[k[0]][i] - p[k[1]][i]) / k[2] if k else 1. for i, k in enumerate(m.get('scale') or [None] * 3)]); v = (p[r] * w[..., None]).sum(1) + a['offsets'].reshape(-1, 3) * sc
    b = np.maximum((W0[r] * w[..., None]).sum(1), 0); b /= np.maximum(b.sum(1, keepdims=True), 1e-9); z = a['faceSizes'].astype(int); o = np.r_[0, np.cumsum(z)[:-1]]; q4 = np.stack([o, o + 1, o + 2, o + np.minimum(3, z - 1)], 1)   # a triangle is a square with its last corner twice
    return dict(m=m, v=v, f=a['faceVerts'].astype(np.int64)[q4], t=a['faceUVs'].astype(np.int64)[q4], uv=a['uvs'].reshape(-1, 2), w=b, gone=a['deleteVerts'])
def split(f):
    """islands of a picture: a number for each face"""
    import scipy.sparse as sp, scipy.sparse.csgraph as cg; t = f['t']; n = len(f['uv']); g = sp.coo_matrix((np.ones(len(t) * 3), (np.repeat(t[:, 0], 3), t[:, 1:].ravel())), shape=(n, n)); return cg.connected_components(g, False)[1][t[:, 0]]
def brow(h): a = [int(h[i:i + 2], 16) for i in (1, 3, 5)]; return '#%02x%02x%02x' % tuple(int(x * .72 + y * .28) for x, y in zip(a, (112, 78, 58)))   # a little lighter than the hair
def cloth(name, tex, nrm=None, tint=None, alpha=0, rough=.8, uv='src', gain=1, sat=1, folds=0):
    """a plain surface with a picture, a colour laid over it, and maybe a cut-out"""
    m, N, b = new(name); t = N('UVMap'); t.uv_map = uv; im = N('TexImage', t.outputs[0]); im.image = bpy.data.images.load(os.path.join(HUM + 'textures/', tex), check_existing=True); c = im.outputs[0]
    if sat != 1 or gain != 1: h = N('HueSaturation'); h.inputs['Saturation'].default_value = sat; h.inputs['Value'].default_value = gain; N.link(c, h.inputs['Color']); c = h.outputs[0]
    if tint and tint[0] == '=': b.inputs['Base Color'].default_value = (*lin(tint[1:]), 1)
    elif tint: c = N.mix(1, c, (*lin(tint), 1), 'MULTIPLY')
    if not tint or tint[0] != '=': N.link(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    if alpha == 1: N.link(im.outputs[1], b.inputs['Alpha'])
    elif alpha: q = N('Math', im.outputs[1], alpha, operation='MULTIPLY'); N.link(q.outputs[0], b.inputs['Alpha'])
    if nrm: ni = N('TexImage', t.outputs[0]); ni.image = bpy.data.images.load(os.path.join(HUM + 'textures/', nrm), check_existing=True); ni.image.colorspace_settings.name = 'Non-Color'; k = N('NormalMap'); k.uv_map = uv; k.inputs['Strength'].default_value = 1; N.link(ni.outputs[0], k.inputs['Color']); N.link(k.outputs[0], b.inputs['Normal'])
    elif folds: g = N('NewGeometry'); v = N('VectorMath', g.outputs['Position'], (5, 5, 2.4), operation='MULTIPLY').outputs[0]; n = N('TexNoise', v); n.inputs['Scale'].default_value = 1.7; n.inputs['Detail'].default_value = 3; n.inputs['Distortion'].default_value = 1.6; k = N('Bump'); k.inputs['Strength'].default_value = folds; k.inputs['Distance'].default_value = .03; N.link(n.outputs[0], k.inputs['Height']); N.link(k.outputs[0], b.inputs['Normal'])
    m['alpha'] = alpha; return m
LOGO = {'outfit_male_casualsuit04': (.557, .165, .075), 'outfit_female_casualsuit01': (.79, .225, .09)}
def tex(n):
    r = tex_(n); k = next((k for k in LOGO if n.startswith(k)), None)
    if r and k:   # the shirts carry a printed badge: paint it over
        from PIL import Image; im = Image.open(HUM + 'textures/' + r).convert('RGB'); a = np.array(im).astype(np.float32); z = len(a); x, y, q = [v * z for v in LOGO[k]]; Y, X = np.mgrid[:z, :z]; d = np.hypot(X - x, Y - y); ring = np.median(a[(d > q) & (d < q * 1.15)], 0); w = np.clip((q - d) / (q * .15), 0, 1)[..., None]; a = a * (1 - w) + ring * w; f = WORK + 'nologo_' + r; Image.fromarray(a.astype(np.uint8)).save(f, quality=95); return f
    return r
def tex_(n):
    for e in ('jpg', 'png'):
        if os.path.exists(f'{HUM}textures/{n}.{e}'): return f'{n}.{e}'
SKIN = {'young': 'young', 'middle': 'middleage', 'old': 'old'}
# parts: 0 skin, 1 top, 2 trousers, 3 shoes, 4 hair, 5 the rest
def person(name):
    c = P[name]; p = body(c); fig = fit(p, 'outfit_' + c['outfit']); shoe = fit(p, 'shoes_shoes' + c['shoes']); L = []
    gone = np.zeros(len(p), bool); gone[fig['gone']] = 1; gone[shoe['gone']] = 1; bf = BA['faceVerts'].reshape(-1, 4).astype(np.int64); bt = BA['faceUVs'].reshape(-1, 4).astype(np.int64); ok = (bf < 13380).all(1) & ~gone[bf].all(1)
    # the lining of the mouth and the ends of things nobody sees
    L.append(dict(v=p, f=bf[ok], t=bt[ok], uv=BA['uvs'].reshape(-1, 2), w=W0, mat=[cloth(name + 'skin', tex(f'skin_{SKIN[c["age"]]}_{c["eth"]}_{c["sex"]}'), rough=.5, tint=c.get('skin'))], mi=0, part=0))
    isl = split(fig); leg = [BI[k + s] for k in ('thigh', 'shin', 'foot') for s in 'LR']; k_ = c['outfit']; T = 'outfit_' + k_; pt = np.zeros(len(fig['f']), int)
    for i in np.unique(isl):
        fs = isl == i; w = fig['w'][fig['f'][fs]].mean((0, 1)); lo = w[leg].sum() + (w[0] * .5 if w[leg].sum() > .15 else 0); pt[fs] = 2 if lo > .42 else 1
        if SPLIT.get(k_) and SPLIT[k_](fig['uv'][fig['t'][fs]].reshape(-1, 2).mean(0)): pt[fs] = SPLIT[k_](fig['uv'][fig['t'][fs]].reshape(-1, 2).mean(0))
    base = tex(T + '_solid') if c.get('solid') else tex(T + '_dye'); nr = tex(T + '_normal'); g = 1.12
    plain = k_ in ('male_casualsuit04', 'female_casualsuit01') or not nr; ms = [cloth(name + 'top', base, None if plain else nr, c['top'], gain=g, folds=.55 * plain), cloth(name + 'low', base, nr, c['low'], gain=g), cloth(name + 'shirt', base, nr, c['shirt'] or c['top'], gain=g), cloth(name + 'tie', base, nr, c.get('tie') or c['shirt'] or c['top'], gain=g)]
    L.append(dict(fig, mat=ms, mi=np.array([0, 0, 1, 0, 0, 0, 2, 3])[pt], part=np.array([0, 1, 2, 0, 0, 5, 5, 5])[pt]))
    L.append(dict(shoe, mat=[cloth(name + 'shoe', tex('outfit_shoes' + c['shoes']), tex(f'outfit_shoes{c["shoes"]}_normal'), c['sc'], rough=.6)], mi=0, part=3))
    if c['hair'] and not c.get('hat') or c.get('hat') and c['hair']: h = 'hair_' + c['hair']; L.append(dict(fit(p, h), mat=[cloth(name + 'hair', tex(h + '_dye'), None, c['hc'], alpha=1, rough=.55, gain=1.25)], mi=0, part=4))
    ey = fit(p, 'eyes_low-poly'); ey['w'] = np.zeros_like(ey['w']); ey['w'][ey['v'][:, 0] > 0, BI['eyeL']] = 1; ey['w'][ey['v'][:, 0] <= 0, BI['eyeR']] = 1
    L.append(dict(ey, mat=[cloth(name + 'eye', f'eyes_{c["eyes"]}.png', rough=.1)], mi=0, part=7)); L.append(dict(fit(p, 'eyebrows_eyebrow' + c['brow']), mat=[cloth(name + 'brow', f'eyebrows_eyebrow{c["brow"]}.png', None, '=' + brow(c['hc']) if c['hair'] not in ('short04',) else '=#8b8b8d', alpha=.82)], mi=0, part=4)); L.append(dict(fit(p, 'eyelashes_eyelashes' + c['lash']), mat=[cloth(name + 'lash', f'eyelashes_eyelashes{c["lash"]}.png', None, '=#1c1310', alpha=.9 if c['sex'] == 'female' else .55)], mi=0, part=0))
    if c.get('hat'): L.append(dict(fit(p, 'hat_' + c['hat']), mat=[cloth(name + 'hat', tex('outfit_' + c['hat']), tex(f'outfit_{c["hat"]}_normal'), '#8a7560')], mi=0, part=5))
    hr = next((l for l in L if l['mat'][0].name.startswith(name + 'hair')), None)
    if hr and (c.get('hat') or c['kit'] == 'police'): b = L[-1]['v'][np.unique(L[-1]['f'])][:, 1].min() + .3 if c.get('hat') else p[:13380][:, 1].max() - .62; k = (hr['v'][hr['f']][..., 1] < b).any(1); hr['f'], hr['t'] = hr['f'][k], hr['t'][k]   # no hair under the hat
    if hr:   # hair whose picture is used twice (left and right half, sheets behind each other): each gets its own place, or the baked surfaces mix
        import scipy.sparse as sp, scipy.sparse.csgraph as cg; t = hr['f']; v = hr['v']; g = sp.coo_matrix((np.ones(len(t) * 3), (np.repeat(t[:, 0], 3), t[:, 1:].ravel())), shape=(len(v),) * 2); q = cg.connected_components(g, False)[1][t[:, 0]]; _, iv, n2 = np.unique(np.round(hr['uv'][hr['t']].mean(1) * 400).astype(int), axis=0, return_inverse=True, return_counts=True); two = n2[iv.ravel()] > 1; ce = v[t].mean(1); hd = p[:13380][(p[:13380][:, 1] > p[:13380][:, 1].max() - 2) & (abs(p[:13380][:, 0]) < 1)]; inn = (np.cross(v[t[:, 2]] - v[t[:, 0]], v[t[:, 3]] - v[t[:, 1]]) * (ce - (hd.max(0) + hd.min(0)) / 2)).sum(1) < 0; lay = np.zeros(len(t), int)
        for k in np.unique(q): e = q == k; lay[e] = ((ce[e, 0] > 0) + 2 * inn[e]) if two[e].mean() > .3 else 0
        nu = len(hr['uv']); hr['uv'] = np.concatenate([hr['uv'] + (2 * k, 0) for k in range(4)]); hr['t'] = hr['t'] + (lay * nu)[:, None]
    if hr and c.get('fringe'):   # hair that lies flat on the forehead: the skin under it goes 6 mm back, or it shows through
        from scipy.spatial import cKDTree as KD; v = p.copy(); q = bf[ok]; fn = np.cross(p[q[:, 1]] - p[q[:, 0]], p[q[:, 2]] - p[q[:, 0]]); nn = np.zeros_like(p); [np.add.at(nn, q[:, i], fn) for i in range(4)]; nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); hv = hr['v'][np.unique(hr['f'])]; d, j = KD(hv).query(p); lo = hv[(hv[:, 2] > hv[:, 2].max() - .25) & (abs(hv[:, 0]) < .4)][:, 1].min(); a = np.clip((.32 - d) / .15, 0, 1) * np.clip((p[:, 1] - lo) / .12, 0, 1) * (W0[:, BI['head']] > .8); L[0]['v'] = v - nn * (a * .06)[:, None]
    floor = min(l['v'][np.unique(l['f'])][:, 1].min() for l in L); J = {n: (joint(p, J0[n]) - (0, floor, 0)) * .1 for n, _ in BONES}; ends = {s: dict(tip=(joint(p, 'finger3-3.' + s, 'tail') - (0, floor, 0)) * .1, thumb=(joint(p, 'finger1-3.' + s, 'tail') - (0, floor, 0)) * .1, f2=(joint(p, 'finger2-1.' + s) - (0, floor, 0)) * .1, f5=(joint(p, 'finger5-1.' + s) - (0, floor, 0)) * .1, itip=(joint(p, 'finger2-3.' + s, 'tail') - (0, floor, 0)) * .1) for s in 'LR'}
    if c['kit'] == 'police': L += police(name, L, J, floor)
    if c['kit'] == 'glasses': L += glasses(name, p, J, floor)
    V, F, U, MI, PT, W, mats, n = [], [], [], [], [], [], [], 0
    for l in L:
        us, iv = np.unique(l['f'], return_inverse=True); f = iv.reshape(-1, 4) + n; V.append((l['v'][us] - (0, floor, 0)) * .1); W.append(l['w'][us]); n += len(us); F.append(f); U.append(l['uv'][l['t']]); MI.append(np.broadcast_to(np.asarray(l['mi']) + len(mats), len(f))); PT.append(np.broadcast_to(l['part'], len(f))); mats += l['mat']
    V, F, U, MI, PT, W = map(np.concatenate, (V, F, U, MI, PT, W)); me = bpy.data.meshes.new(name); tr = F[:, 2] == F[:, 3]; me.from_pydata(np.c_[V[:, 0], -V[:, 2], V[:, 1]], [], [f[:3] if t else f for f, t in zip(F.tolist(), tr)]); U = U.reshape(-1, 2)[~np.stack([tr * 0, tr * 0, tr * 0, tr], 1).astype(bool).ravel()]; [me.materials.append(m) for m in mats]; me.polygons.foreach_set('material_index', MI.astype(np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); u = me.uv_layers.new(name='src'); u.uv.foreach_set('vector', U.astype(np.float32).ravel()); a = me.attributes.new('part', 'INT', 'FACE'); a.data.foreach_set('value', PT.astype(np.int32)); o = put(me, name)
    for i, (b, _) in enumerate(BONES):
        g = o.vertex_groups.new(name=b); ix = np.nonzero(W[:, i] > .004)[0]; [g.add([int(j)], float(W[j, i]), 'REPLACE') for j in ix]
    return o, J, ends
# pieces of each outfit that are neither jacket nor trousers, by where they lie in its picture: 6 shirt, 7 tie
close_ = lambda m, *P: any(math.hypot(m[0] - x, 1 - m[1] - y) < .07 for x, y in P)
SPLIT = {'male_casualsuit05': lambda m: 6 if close_(m, (.62, .15), (.93, .38), (.08, .15), (.09, .20), (.71, .64)) else 0, 'male_worksuit01': lambda m: 6 if .3 < m[0] < .7 and m[1] > .7 else 0, 'toigo_male_double-breasted_suit': lambda m: 0 if m[0] > .6 and m[1] < .73 else (7 if m[0] < .56 and m[1] < .815 else 6) if .42 < m[0] < .8 and m[1] > .70 else 0, 'toigo_suit_with_jacket_and_bowtie': lambda m: (7 if m[1] < .8 else 6) if m[0] > .74 and m[1] > .55 else 0, 'toigo_female_suit': lambda m: 6 if m[0] > .6 and m[1] > .7 else 0, 'male_casualsuit01': lambda m: 0}
def glasses(name, p, J, floor):
    G = Build(); fr = flat(name + 'cap', '#0c0c0e', .3); e = {s: (joint(p, 'eye.' + s, 'tail') - (0, floor, 0)) * .1 for s in 'LR'}; e['L'], e['R'] = [np.array((x, (e['L'][1] + e['R'][1]) / 2, max(e['L'][2], e['R'][2]) + .012)) for x in (abs(e['L'][0]), -abs(e['L'][0]))]
    for s, sg in (('L', 1), ('R', -1)):
        P_ = [e[s] + (.0265 * np.sign(math.cos(t)) * abs(math.cos(t)) ** .7, .0185 * np.sign(math.sin(t)) * abs(math.sin(t)) ** .7 - .002, -.006 * abs(math.cos(t))) for t in np.linspace(0, 2 * math.pi, 18, endpoint=False)]
        for i in range(18): G.cyl(tuple(P_[i]), tuple(P_[(i + 1) % 18]), .0019, fr, 4)
        G.cyl(tuple(e[s] + (sg * .026, .004, -.005)), tuple(e[s] + (sg * .038, .006, -.10)), .0018, fr, 4)
    G.cyl(tuple(e['L'] + (-.026, .003, -.004)), tuple(e['R'] + (.026, .003, -.004)), .002, fr, 4); f = [q for q in G.f if len(q) == 4]; vb = np.array(G.v); wv = np.zeros((len(vb), len(BONES))); wv[:, BI['head']] = 1; t = np.array(f); return [dict(v=vb * 10 + (0, floor, 0), f=t, t=t, uv=np.zeros((len(vb), 2)), w=wv, mat=[fr], mi=0, part=5)]
def police(name, L, J, floor):
    """a vest with pouches and a radio over the shirt, a peaked cap, and a belt"""
    fig = L[1]; v, f, w = fig['v'], fig['f'], fig['w']; out = []; tors = w[:, [BI['belly'], BI['chest'], BI['upper']]].sum(1); arms = w[:, [BI[k + s] for k in ('arm', 'fore') for s in 'LR']].sum(1); y = v[:, 1] * .1 - floor * .1; lo, hi = J['belly'][1] + .02, J['clavL'][1] + .035
    nrm = np.zeros_like(v); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(nrm, f[:, i], fn) for i in range(4)]; nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    keep = (arms[f].max(1) < .42) & (y[f].min(1) > lo) & (y[f].min(1) < hi); q = f[keep]; vv = v + nrm * .22; up = y > hi; vv[up, 1] = hi * 10 + floor + (vv[up, 1] - hi * 10 - floor) * .12; m = flat(name + 'vest', '#0d1017', .85); mk = flat(name + 'mark', '#e9edf2', .6); us = np.unique(q)
    out.append(dict(v=vv, f=q, t=np.zeros_like(q), uv=np.zeros((1, 2)), w=w, mat=[m], mi=0, part=5))
    B = Build(); pch = flat(name + 'pouch', '#151922', .8); yel = flat(name + 'yel', '#d8d23a', .6); sil = flat(name + 'sil', '#c9ccd0', .3); zf = lambda yy, xx: max((vv[us][:, 2] * .1)[(abs(y[us] - yy) < .05) & (abs(vv[us][:, 0] * .1 - xx) < .05)], default=.12); zb = lambda yy, xx: min((vv[us][:, 2] * .1)[(abs(y[us] - yy) < .05) & (abs(vv[us][:, 0] * .1 - xx) < .05)], default=-.12)
    def bx(x, yy, w_, h, d, mt, back=0): z = (zb(yy, x) - d if back else zf(yy, x) - .01); B.box((x - w_ / 2, yy - h / 2, z), (x + w_ / 2, yy + h / 2, z + d + .01), mt)
    c = (lo + hi) / 2
    for x in (-.11, -.035, .04): bx(x, lo + .07, .06, .11, .03, pch)
    bx(.10, hi - .13, .055, .10, .03, pch); bx(.10, hi - .05, .008, .09, .012, pch); bx(-.09, hi - .13, .09, .035, .006, sil); bx(0, c + .015, .22, .028, .004, yel); bx(0, hi - .16, .24, .07, .004, mk, 1)
    i0 = len(B.f); vb = np.array(B.v); n = len(vb); 
    wv = np.zeros((n, len(BONES))); cl = np.array([us[np.argmin(((vv[us] * .1 - (0, floor * .1, 0) - p) ** 2).sum(1))] for p in vb]); wv[:] = w[cl]; out.append(dict(v=vb * 10 + (0, floor, 0), f=np.array(B.f), t=np.arange(n).reshape(-1, 4), uv=np.array(B.uv), w=wv, mat=B.mats, mi=np.array(B.mi), part=5))
    # the cap: a band, a wider soft crown, a shiny peak and a badge
    H = L[0]['v'][np.unique(L[0]['f'])]; hw = L[0]['w'][np.unique(L[0]['f'])]; H = (H[hw[:, BI['head']] > .9] - (0, floor, 0)) * .1; top = H[:, 1].max(); by = top - .075; ring = H[abs(H[:, 1] - by) < .03]; cx, cz = 0, (ring[:, 2].max() + ring[:, 2].min()) / 2; rx, rz = abs(ring[:, 0]).max() + .014, (ring[:, 2].max() - ring[:, 2].min()) / 2 + .016; C = Build(); nav = flat(name + 'cap', '#121a2e', .8); band = flat(name + 'band', '#0a0c12', .6); shin = flat(name + 'peak', '#08090b', .12); K = 28
    def rg(r, yy, tilt=0): return [(cx + rx * r * math.sin(a), by + yy + tilt * math.cos(a), cz + rz * r * math.cos(a)) for a in np.linspace(0, 2 * math.pi, K, endpoint=False)]
    R = [rg(1.0, -.02), rg(1.02, .022), rg(1.02, .024), rg(1.24, .062, .012), rg(1.18, .082, .016), rg(.6, .088, .016), rg(.02, .088, .016)]
    for i, (a, b) in enumerate(zip(R, R[1:])): [C.quad(a[j], a[(j + 1) % K], b[(j + 1) % K], b[j], band if i == 0 else nav) for j in range(K)]
    pk = lambda r, dy: [(cx + rx * r * math.sin(a), by - .012 + dy - .018 * (r - 1) * 6 * math.cos(a) ** .5 if math.cos(a) > 0 else by, cz + rz * r * math.cos(a) + (r - 1) * .0) for a in np.linspace(-1.15, 1.15, 13)]
    A0 = pk(1.0, 0); A1 = [(x * 1.0, y_ , z + .055 * math.cos((i - 6) / 6 * 1.4) - .004) for i, (x, y_, z) in enumerate(pk(1.02, -.018))]; [(C.quad(A0[i], A1[i], A1[i + 1], A0[i + 1], shin), C.quad(A0[i + 1], tuple(np.array(A1[i + 1]) - (0, .004, 0)), tuple(np.array(A1[i]) - (0, .004, 0)), A0[i], shin)) for i in range(12)]; bd = flat(name + 'badge', '#c8a040', .25); bz = cz + rz * 1.12; [C.quad((0, by + .036, bz + .014), *[(.017 * math.sin(a), by + .036 + .021 * math.cos(a), bz + .004) for a in (t + .628, t + .314, t)], bd) for t in np.arange(0, 6.2, .628)]; vb = np.array(C.v); _, fi, iv = np.unique(np.round(vb * 5000).astype(int), axis=0, return_index=True, return_inverse=True); vb = vb[fi]; cf = iv.ravel()[np.array(C.f)]; n = len(vb); wv = np.zeros((n, len(BONES))); wv[:, BI['head']] = 1; out.append(dict(v=vb * 10 + (0, floor, 0), f=cf, t=np.arange(len(C.v)).reshape(-1, 4), uv=np.array(C.uv), w=wv, mat=C.mats, mi=np.array(C.mi), part=5)); return out
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def cut(o):
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); t = max(v.co.z for v in b.verts); bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.z < t - .42], context='VERTS'); b.to_mesh(o.data); b.free(); o.location.z = 1.78 - t
if WHAT == 'look':
    fl = Build(); fl.quad((-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0), flat('fl', '#4a4c50', .5)); put(fl.mesh('f')); n = len(WHO)
    for i, w in enumerate(WHO): o, J, E_ = person(w); o.location.x = (i - (n - 1) / 2) * float(os.environ.get('GAP', 1.15)); o.rotation_euler.z = math.radians(float(os.environ.get('TURN', 0))); os.environ.get('HEAD') and cut(o); print(w, 'height', round(max(v.co.z for v in o.data.vertices), 3), 'faces', len(o.data.polygons), flush=True)
    light('AREA', (-3, -5, 4), 420, '#fff2e0', (0, 0, 1), 3); light('AREA', (4, -3, 3), 160, '#c8dcff', (0, 0, 1.2), 2); light('AREA', (0, 4, 4), 260, '#ffd8b0', (0, 0, 1.4), 3); w_ = bpy.data.worlds.new('w'); sc.world = w_; w_.use_nodes = True; w_.node_tree.nodes['Background'].inputs[0].default_value = (.25, .28, .33, 1); w_.node_tree.nodes['Background'].inputs[1].default_value = .6; z = float(os.environ.get('ZOOM', 1)); cam((0, -7.5, 1.55 if z > 1 else 1.0), (0, 0, 1.6 if z > 1 else .92), float(os.environ.get('LENS', 46 if n > 4 else 70)) * z); render(f'{WORK}people{os.environ.get("TAG", "")}.png', 1500 if n > 2 else 900, 760, 24, look='AgX - Medium High Contrast', exposure=.0, thr=.06); sys.exit()

if WHAT == 'face':   # head and shoulders in the light of the city, for the talking parts of the story
    MOOD = dict(kaz=('#ff9a50', '#3a7dff'), mika=('#ffb070', '#ff3f9a'), ox=('#ffa040', '#d03018'), toma=('#40e0ff', '#ffb030'), crowe=('#a8c4ff', '#ffd9a0'), hale=('#ffc890', '#3050ff'), cop=('#c0d4ff', '#ff2a20'))
    for w in WHO:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        o, J, E_ = person(w); h = J['head'][1]; q = np.random.default_rng(len(w) * 7 + ord(w[0])); a, b = MOOD.get(w, ('#ffc080', '#4080ff')); w_ = bpy.data.worlds.new('w'); sc.world = w_; w_.use_nodes = True; w_.node_tree.nodes['Background'].inputs[0].default_value = (.03, .045, .08, 1); w_.node_tree.nodes['Background'].inputs[1].default_value = 1
        o.rotation_euler.z = math.radians(-22 if w != 'crowe' else 14); light('AREA', (-1.1, -1.5, h + .55), 42, '#fff0e0', (0, 0, h + .06), .7); light('AREA', (1.2, .7, h + .4), 60, b, (0, 0, h + .05), .5); light('AREA', (-1.3, .9, h + .2), 50, a, (0, 0, h), .5); light('AREA', (.9, -1.6, h - .1), 5, '#9fb8ff', (0, 0, h), 1)
        G = Build(); cs = [flat(f'g{i}', '#ffffff', .5, 0, e, c) for i, (c, e) in enumerate(((a, 16), (b, 12), ('#ffb060', 14), ('#ffe0b0', 14), ('#ff5a3a', 9), ('#58d0ff', 8)))]
        for _ in range(110): x, z, y = q.uniform(-7, 7), h + q.uniform(-1.6, 2.6), q.uniform(5, 13); r = q.uniform(.02, .07); G.box((x - r * q.uniform(.6, 4), y, z - r), (x + r, y + .02, z + r * q.uniform(1, 3)), cs[q.integers(6)])
        put(G.mesh('g')); bk = Build(); bk.quad((-20, 14, -5), (20, 14, -5), (20, 14, 9), (-20, 14, 9), flat('bk', '#0a0d16', .9)); put(bk.mesh('bk')); cam((0, -2.1, h + .05), (0, 0, h + .035), 190, fstop=2.0, focus=2.0); render(WORK + f'face_{w}.png', 512, 512, 96, look='AgX - Medium High Contrast', exposure=.35, thr=.02)
        from PIL import Image; Image.open(WORK + f'face_{w}.png').convert('RGB').save(OUT + f'face_{w}.webp', quality=88, method=6)
if WHAT == 'make':
    import base64, time; from PIL import Image; HERO = ('kaz', 'mika', 'ox', 'toma', 'crowe', 'hale'); b64 = lambda x, t: base64.b64encode(np.ascontiguousarray(np.asarray(x).astype(t)).tobytes()).decode()
    for w in WHO:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        t0 = time.time(); o, J, E_ = person(w); me = o.data; bpy.context.view_layer.objects.active = o; o.select_set(True); u = me.uv_layers.new(name='atlas'); u.uv.foreach_set('vector', (lambda a: (me.uv_layers['src'].uv.foreach_get('vector', a), a)[1])(np.empty(len(me.loops) * 2, np.float32))); me.uv_layers.active = u
        E = lambda m: bpy.ops.object.mode_set(mode=m); E('EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); E('OBJECT')
        me = o.data; n = len(me.polygons); L3 = np.arange(n * 3).reshape(-1, 3); vi = np.empty(n * 3, np.int32); me.loops.foreach_get('vertex_index', vi); U = np.empty(n * 6, np.float32); me.uv_layers['atlas'].uv.foreach_get('vector', U); U = U.reshape(-1, 2); pt = np.empty(n, np.int32); me.attributes['part'].data.foreach_get('value', pt); mi = np.empty(n, np.int32); me.polygons.foreach_get('material_index', mi); nm = [m.name[len(w):] for m in me.materials]
        W = np.zeros((len(me.vertices), len(BONES)), np.float32)
        for v in me.vertices:
            for g in v.groups: W[v.index, g.group] = g.weight
        V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
        import scipy.sparse as sp, scipy.sparse.csgraph as cg; key = np.round(np.c_[vi, U * 20000]).astype(np.int64); _, idv = np.unique(key, axis=0, return_inverse=True); idv = idv.ravel(); g = sp.coo_matrix((np.ones(n * 2), (np.r_[idv[L3[:, 0]], idv[L3[:, 1]]], np.r_[idv[L3[:, 1]], idv[L3[:, 2]]])), shape=(idv.max() + 1,) * 2); isl = cg.connected_components(g, False)[1][idv][::3]
        hd = W[vi].reshape(n, 3, -1)[:, :, BI['head']].mean(1); size = {'skin': 1, 'eye': .5, 'brow': 1.7, 'lash': 1.6, 'hair': .8, 'shoe': .8, 'vest': .35, 'pouch': .3, 'mark': .3, 'yel': .3, 'sil': .3, 'cap': .4, 'band': .4, 'peak': .4, 'badge': .5, 'shirt': .9, 'tie': 1}
        # the scalp under the hair is cut off the face and gets less room, so that the face gets more
        sk = np.array([nm[i] == 'skin' for i in mi]) & (hd > .6); hr = np.array([nm[i] == 'hair' for i in mi]); mid = V[vi].reshape(n, 3, 3).mean(1)
        if hr.sum() > 50:
            from scipy.spatial import cKDTree as KD; top = mid[sk][:, 2].max(); hq = V[np.unique(vi.reshape(n, 3)[hr])]; near = KD(hq).query(mid)[0]; fr = mid[sk][:, 1].min(); cov = sk & ((near < .022) & ((mid[:, 1] > fr + .055) | (mid[:, 2] > top - .055)) & (mid[:, 2] > top - .17) | (near < .06) & (mid[:, 1] > fr + (.09 if P[w].get('fringe') else .115)) & (mid[:, 2] > max(top - .25, hq[:, 2].min() + .03)))
            # only faces whose neighbours are covered too, so that the cut lies well under the hair
            t_ = vi.reshape(n, 3); un = np.zeros(len(V), bool); un[t_[sk & ~cov].ravel()] = True
            for _ in range(1 if P[w].get('fringe') else 2): cov &= ~un[t_].any(1); un[t_[sk & ~cov].ravel()] = True
            isl = np.where(cov, isl + isl.max() + 1, isl); print(w, 'scalp', int(cov.sum()), 'of', int(sk.sum()), flush=True)
        else: cov = np.zeros(n, bool)
        for k in np.unique(isl): f = isl == k; q = np.repeat(f, 3); z = size.get(nm[mi[f][0]], 1) * (.7 if cov[f].all() else 3. if nm[mi[f][0]] == 'skin' and hd[f].mean() > .6 else 1); c = U[q].mean(0); U[q] = c + (U[q] - c) * z
        me.uv_layers['atlas'].uv.foreach_set('vector', U.ravel()); E('EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', margin_method='FRACTION', margin=.003, shape_method='CONCAVE'); E('OBJECT'); me = o.data
        sc.render.engine = 'CYCLES'; c = sc.cycles; c.use_adaptive_sampling = False; c.max_bounces = 2; c.transparent_max_bounces = 16; SZ = 2048 if w in HERO else 1024; w_ = bpy.data.worlds.new('w'); sc.world = w_; w_.light_settings.distance = .22; src = {}
        for m in me.materials: b = m.node_tree.nodes['Principled BSDF']; f = lambda s: b.inputs[s].links[0].from_socket if b.inputs[s].links else None; e = m.node_tree.nodes.new('ShaderNodeEmission'); src[m.name] = (f('Base Color'), tuple(b.inputs['Base Color'].default_value), f('Alpha'), e, m.node_tree.nodes['Material Output'], b)
        def bake(kind, spp, size=SZ, **k):
            im = bpy.data.images.new('b', size, size, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
            for m in me.materials: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; [setattr(x, 'select', x == t) for x in m.node_tree.nodes]
            c.samples = spp; bpy.ops.object.bake(type=kind, margin=8 if kind != 'AO' else 6, use_clear=True, **k); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(size, size, 4)[::-1, :, :3]
        def show(i):
            for m in me.materials:
                col, dv, al, e, out, b = src[m.name]; l = m.node_tree.links; 
                if i is None: l.new(b.outputs[0], out.inputs[0]); continue
                s = col if i == 0 else al
                for x in list(e.inputs[0].links): l.remove(x)
                if s: l.new(s, e.inputs[0])
                else: e.inputs[0].default_value = dv if i == 0 else (1, 1, 1, 1)
                l.new(e.outputs[0], out.inputs[0])
        show(0); col = bake('EMIT', 4); show(1); alp = bake('EMIT', 4)[..., 0]; show(None); ao = bake('AO', 40, SZ // 2)
        for m in me.materials:
            b = m.node_tree.nodes['Principled BSDF']; [m.node_tree.links.remove(x) for x in list(b.inputs['Alpha'].links)]; b.inputs['Alpha'].default_value = 1
        nor = bake('NORMAL', 2, normal_space='OBJECT', normal_r='POS_X', normal_g='POS_Z', normal_b='NEG_Y')
        from scipy.ndimage import gaussian_filter as gf, zoom; ao = zoom(gf(ao[..., 0], .8), 2, order=1); col = col * (.25 + .75 * np.clip(ao * 1.15, 0, 1))[..., None]; srgb = lambda x: np.where(x < .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)
        Image.fromarray((np.dstack([srgb(np.clip(col, 0, 1)), np.clip(alp, 0, 1)]) * 255 + .5).astype(np.uint8), 'RGBA').save(OUT + f'man_{w}_a.webp', quality=86, method=6, exact=True, alpha_quality=80); Image.fromarray((np.clip(nor, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + f'man_{w}_b.webp', quality=84, method=6)
        # lighter shapes for further away
        dg = o.vertex_groups.new(name='dec'); keep = np.clip(W[:, BI['head']] + W[:, [BI['eyeL'], BI['eyeR']]].sum(1) + 1.25 * W[:, [BI[k + s] for k in ('hand', 'fing', 'tips', 'thumb', 'tht', 'ind', 'int', 'pin', 'pit') for s in 'LR']].sum(1), 0, 1.25); [dg.add([i], float(1 - .72 * keep[i]), 'REPLACE') for i in range(len(V))]; mod = o.modifiers.new('d', 'DECIMATE'); mod.vertex_group = 'dec'; mod.vertex_group_factor = 1; out = dict(name=w, bones=[[b, p] for b, p in BONES], joints={k: [round(float(x), 4) for x in v] for k, v in J.items()}, ends={s: {k: [round(float(x), 4) for x in v] for k, v in e.items()} for s, e in E_.items()}, tall=round(float(V[:, 2].max()), 3), lods=[])
        for goal in ((21500, 6000, 1100) if w in HERO else (12800, 3900, 850)):
            mod.ratio = min(1, goal / n); d = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); x = d.to_mesh(); x.calc_loop_triangles(); k = len(x.loop_triangles); tv = np.empty(k * 3, np.int32); x.loop_triangles.foreach_get('vertices', tv); tl = np.empty(k * 3, np.int32); x.loop_triangles.foreach_get('loops', tl); tp = np.empty(k, np.int32); x.loop_triangles.foreach_get('polygon_index', tp)
            v = np.empty(len(x.vertices) * 3, np.float32); x.vertices.foreach_get('co', v); v = v.reshape(-1, 3); uv = np.empty(len(x.loops) * 2, np.float32); x.uv_layers['atlas'].uv.foreach_get('vector', uv); uv = uv.reshape(-1, 2)[tl]; pp = np.empty(len(x.polygons), np.int32); x.attributes['part'].data.foreach_get('value', pp); pp = np.repeat(pp[tp], 3); w4 = np.zeros((len(v), len(BONES)))
            for z in x.vertices:
                for g in z.groups:
                    if g.group < len(BONES): w4[z.index, g.group] = g.weight
            ix = np.argsort(-w4, 1)[:, :4]; ww = np.take_along_axis(w4, ix, 1); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-6); wi = np.round(ww * 255).astype(int); wi[:, 0] += 255 - wi.sum(1); ix[wi == 0] = 0
            rows = np.c_[np.round(np.c_[v[:, 0], v[:, 2], -v[:, 1]][tv] * 10000), pp, np.round(np.c_[uv[:, 0], 1 - uv[:, 1]] * 65535), ix[tv], wi[tv]].astype(np.int64); un, inv = np.unique(rows, axis=0, return_inverse=True); out['lods'].append(dict(n=len(un), t=k, p=b64(un[:, :4], '<i2'), u=b64(un[:, 4:6], '<u2'), b=b64(un[:, 6:14], 'u1'), i=b64(inv.ravel(), '<u2'))); d.to_mesh_clear()
        json.dump(out, open(D + f'/../data/man_{w}.json', 'w'), separators=(',', ':')); print('MAN', w, 'verts', [l['n'] for l in out['lods']], 'tris', [l['t'] for l in out['lods']], round(time.time() - t0, 1), 's', flush=True)
if WHAT == 'talk':   # after make: for every point of a face, where it goes, and how its surface turns, for each of the 13 things a face can do. Into ../data/face_name.json
    import base64; from PIL import Image; from scipy.spatial import cKDTree; b64 = lambda x, t: base64.b64encode(np.ascontiguousarray(np.asarray(x).astype(t)).tobytes()).decode(); unb = lambda s, t: np.frombuffer(base64.b64decode(s), t); X = 'expression/units/{e}/'; two = lambda k, v: {k.replace('@', s): v for s in ('left', 'right')}
    MOVE = [{'mouth-open': .62, 'mouth-parling': .2}, {'mouth-retraction': .55, 'mouth-part-later': .35, 'mouth-corner-puller': .15}, {'mouth-protusion': .75, 'mouth-pursing': .45}, two('eye-@-closure', 1.), {**two('eyebrows-@-up', .8), **two('eyebrows-@-inner-up', .3)},
        {'mouth-corner-puller': .95, 'mouth-retraction': .12, **two('eye-@-slit', .22)}, {'mouth-depression': .8, 'mouth-depression-retraction': .35}, {**two('eyebrows-@-down', 1.), 'nose-compression': .3}, two('eyebrows-@-inner-up', 1.), two('eye-@-slit', .8), {**two('eye-@-opened-up', .9), **two('eyebrows-@-up', .25)}, {'mouth-compression': .85}, {**two('nose-@-elevation', .8), 'mouth-upward-retraction': .5}]; NM = len(MOVE)
    # 0 jaw down, 1 lips wide, 2 lips round, 3 eyes shut, 4 brows up, 5 smile, 6 mouth corners down, 7 brows down, 8 inner brows up, 9 eyes narrow, 10 eyes wide, 11 lips pressed, 12 nose up
    def normals(v, f): n = np.zeros_like(v); q = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(n, f[:, k], q) for k in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    def onto(v, n, sv, sf, k=20):   # for each point: the best triangle of the source and the shares of its corners
        a, b, c = (sv[sf[:, i]] for i in range(3)); fn = np.cross(b - a, c - a); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-15); cand = cKDTree((a + b + c) / 3).query(v, min(k * 2, len(sf)))[1]; A, B_, C_ = a[cand], b[cand], c[cand]; q = v[:, None]; e0, e1, e2 = B_ - A, C_ - A, q - A; dt = lambda x, y: (x * y).sum(-1); d00, d01, d11, d20, d21 = dt(e0, e0), dt(e0, e1), dt(e1, e1), dt(e2, e0), dt(e2, e1); den = np.maximum(d00 * d11 - d01 * d01, 1e-20); y = (d11 * d20 - d01 * d21) / den; z = (d00 * d21 - d01 * d20) / den; w = np.clip(np.stack([1 - y - z, y, z], -1), 0, None); w /= w.sum(-1, keepdims=True)
        P_ = A * w[..., :1] + B_ * w[..., 1:2] + C_ * w[..., 2:]; cost = np.linalg.norm(P_ - q, axis=-1) + .008 * (1 - (fn[cand] * n[:, None]).sum(-1)); j = cost.argmin(1); r = np.arange(len(v)); return sf[cand[r, j]], w[r, j]
    tri3 = lambda f: np.r_[f[:, [0, 1, 2]], f[:, [0, 2, 3]]]
    for w in WHO or list(P):
        c = P[w]; d = json.load(open(D + f'/../data/man_{w}.json')); p = body(c); lift = d['joints']['head'][1] / .1 - joint(p, J0['head'])[1]; at = lambda v: (v + (0, lift, 0)) * .1; Q = []
        for m in MOVE:
            q = p.copy(); [target(q, X.replace('{e}', c['eth']) + k, v) for k, v in m.items()]; Q.append(q)
        bf = BA['faceVerts'].reshape(-1, 4).astype(np.int64); bf = bf[(bf < 13380).all(1)]; src = {0: [], 4: []}
        def add(k, v, f, vs, turn): t = tri3(f); n0 = normals(v, t); src[k].append((at(v), n0, np.stack([(x - v) * .1 for x in vs], 1), t, np.stack([(normals(x, t) - n0) * turn for x in vs], 1)))
        add(0, p, bf, Q, 1)
        for k, f in [(0, 'eyelashes_eyelashes' + c['lash']), (4, 'eyebrows_eyebrow' + c['brow'])] + ([(4, 'hair_' + c['hair'])] if c['hair'] else []): a = fit(p, f); z = 0 if f[:4] == 'hair' else 1; add(k, a['v'], a['f'], [a['v'] + (fit(q, f)['v'] - a['v']) * z for q in Q], 0)
        L = d['lods'][0]; G = unb(L['p'], '<i2').reshape(-1, 4); v = G[:, :3] / 10000; I = unb(L['i'], '<u2').reshape(-1, 3).astype(int); weld = np.unique(G[:, :3], axis=0, return_inverse=True)[1].ravel(); wv = np.zeros((weld.max() + 1, 3)); wv[weld] = v; n = normals(wv, weld[I])[weld]; H = np.array(d['joints']['head']); mv = np.zeros((len(v), NM, 3)); mn = np.zeros((len(v), NM, 3)); face = (v[:, 1] > H[1] - .10) & (v[:, 2] > H[2] - .02)
        for part, S_ in src.items():
            sv, sd, sn = (np.concatenate([s[i] for s in S_]) for i in (0, 2, 4)); o = np.cumsum([0] + [len(s[0]) for s in S_]); sf = np.concatenate([s[3] + k for s, k in zip(S_, o)]); sf = sf[(sf[:, 0] != sf[:, 1]) & (sf[:, 1] != sf[:, 2]) & (sf[:, 0] != sf[:, 2])]; ii = np.nonzero(face & (G[:, 3] == part))[0]; j, g = onto(v[ii], n[ii], sv, sf); mv[ii] = (sd[j] * g[..., None, None]).sum(1); mn[ii] = (sn[j] * g[..., None, None]).sum(1)
        # the lining of the mouth faces the middle of the mouth. Drawn a little inwards, it stays behind the cheeks
        tb = at(fit(p, 'teeth_teeth_base')['v']); mid = tb.mean(0); r = v - mid; inn = face & (G[:, 3] == 0) & (np.linalg.norm(r, axis=1) < .062) & ((n * r).sum(1) < -.15 * np.linalg.norm(r, axis=1)) & (v[:, 2] < tb[:, 2].max() + .004); slide = np.where(inn[:, None], n * .0022, 0)
        t = fit(p, 'teeth_teeth_base'); tq = [fit(q, 'teeth_teeth_base')['v'] for q in Q]; im = np.asarray(Image.open(HUM + 'textures/teeth_teeth_base.png').convert('RGB')).astype(float) / 255; key, inv = np.unique(np.stack([t['f'].ravel(), t['t'].ravel()], 1), axis=0, return_inverse=True); tf = tri3(inv.ravel().reshape(-1, 4)); tf = tf[(tf[:, 0] != tf[:, 1]) & (tf[:, 1] != tf[:, 2]) & (tf[:, 0] != tf[:, 2])]; tv = at(t['v'][key[:, 0]]); tm = np.stack([(q[key[:, 0]] - t['v'][key[:, 0]]) * .1 for q in tq], 1); uv = t['uv'][key[:, 1]]; z = im.shape
        low = np.abs(tm[tf, 0]).max(2).mean(1) > np.abs(tm[:, 0]).max() * .35; got = []; tm[:, 1:] = 0   # only the jaw moves teeth
        # the two rows apart. The upper one is fixed to the skull; it comes down a little as the mouth opens, so that it shows under the lip and never pokes through a closed one
        for half in (~low, low):
            hf = tf[half]; use = np.unique(hf); me = bpy.data.meshes.new('t'); me.from_pydata(tv, [], hf.tolist()); me.uv_layers.new(name='u').uv.foreach_set('vector', uv[hf].astype('f4').ravel()); ob = bpy.data.objects.new('t', me); sc.collection.objects.link(ob); wd = ob.modifiers.new('w', 'WELD'); wd.merge_threshold = 2e-5; mod = ob.modifiers.new('d', 'DECIMATE'); mod.ratio = min(1, 1700 / len(hf)); e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); fv = np.array([x.vertices for x in e.loop_triangles]).ravel(); fu = np.array([tuple(e.uv_layers[0].uv[l].vector) for x in e.loop_triangles for l in x.loops])
            q_, f_ = np.unique(np.c_[fv, np.round(fu * 2048)].astype(int), axis=0, return_inverse=True); f_ = f_.reshape(-1, 3); ev = np.array([e.vertices[int(i)].co for i in q_[:, 0]]); k_ = use[cKDTree(tv[use]).query(ev, 5)[1]]; dm = tm[k_[:, 0]].copy()
            if half is not low: ev = ev + [0, -.0018, .0004]; dm[:] = 0; dm[:, 0] = [0, -.0030, .0012]
            else: ev = ev + [0, -.0026, -.0010]
            got.append((ev, f_, dm, q_[:, 1:] / 2048)); bpy.data.objects.remove(ob)
        k0 = len(got[0][0]); tv, tm, tu = (np.concatenate([got[0][i], got[1][i]]) for i in (0, 2, 3)); tf = np.r_[got[0][1], got[1][1] + k0]
        hit = np.nonzero((np.abs(mv).max((1, 2)) > 1.5e-4) | inn)[0]; big = np.maximum(np.abs(mv).max((0, 2)), np.abs(tm).max((0, 2))); q8 = lambda a: np.round(np.clip(a / big[None, :, None], -1, 1) * 127) + 128; q9 = lambda a: np.round(np.clip(a, -1, 1) * 127) + 128
        out = dict(s=[round(float(x), 5) for x in big], i=b64(hit, '<u2'), o=b64(np.round(slide[hit] * 10000), 'i1'), d=b64(q8(mv[hit]).reshape(len(hit), -1), 'u1'), n=b64(q9(mn[hit]).reshape(len(hit), -1), 'u1'), t=dict(p=b64(np.round(tv * 10000), '<i2'), d=b64(q8(tm)[:, 0], 'u1'), u=b64(np.clip(np.c_[tu[:, 0], 1 - tu[:, 1]], 0, 1) * 65535, '<u2'), i=b64(tf, '<u2'))); json.dump(out, open(D + f'/../data/face_{w}.json', 'w'), separators=(',', ':')); print(w, 'face points', len(hit), 'lining', int(inn.sum()), 'of', len(v), 'moves', np.round(big * 1000, 1), 'mm, turn', np.round(np.abs(mn).max((0, 2)), 2), 'teeth', len(tv), len(tf), os.path.getsize(D + f'/../data/face_{w}.json') // 1024, 'KB', flush=True)
