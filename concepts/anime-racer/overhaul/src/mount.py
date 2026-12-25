"""A mountain pass above the sea, built from parts. The road starts towards -y, bends right round a bay and left round a spur. Hill on the left (+x), valley on the right."""
from lib import *
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
rg = np.random.default_rng(7)
# ---- the road line
DS = .25; SS = np.arange(-160, 420, DS)
def curv(s): return np.where(s < -14, .0015, np.where(s < 38, 1 / 58, np.where(s < 52, 0, np.where(s < 118, -1 / 36, np.where(s < 170, 1 / 45, 0)))))
kk = np.convolve(np.pad(curv(SS), 24, 'edge'), np.ones(49) / 49, 'valid'); PH_ = np.cumsum(kk) * DS; i0 = np.argmin(abs(SS)); PH_ -= PH_[i0]
PX = np.cumsum(-np.sin(PH_)) * DS; PY = np.cumsum(-np.cos(PH_)) * DS; PX -= PX[i0]; PY -= PY[i0]; PZ = .055 * SS + 1.2 * np.sin(SS / 37); PZ -= PZ[i0]
def at(s, d=0, h=0):
    """a point on the road: s metres along, d metres to the left"""
    p = np.interp(s, SS, PH_); return np.array([np.interp(s, SS, PX) + d * np.cos(p), np.interp(s, SS, PY) - d * np.sin(p), np.interp(s, SS, PZ) + h])
def yaw(s): return -float(np.interp(s, SS, PH_))
KD = cKDTree(np.c_[PX, PY])
def fbm(x, y, oct=5, seed=0):
    r = np.random.default_rng(seed); o = np.zeros_like(x, float); a, f = 1., 1.
    for _ in range(oct):
        t = r.uniform(0, 6.28, 6); w = r.uniform(.6, 1.4, 6); v = 0
        for q in range(6): v = v + np.sin((x * np.cos(t[q]) + y * np.sin(t[q])) * f * w[q] + t[q] * 9)
        o += a * v / 6; a *= .5; f *= 2.03
    return o
def ground(x, y):
    dd, i = KD.query(np.c_[np.ravel(x), np.ravel(y)], workers=4); i = i.reshape(np.shape(x)); dd = dd.reshape(np.shape(x)); sg = np.sign((x - PX[i]) * np.cos(PH_[i]) - (y - PY[i]) * np.sin(PH_[i])); d = dd * np.where(sg == 0, 1, sg); z = PZ[i]; a = np.abs(d)
    n = fbm(x / 26, y / 26, 5, 1); up = np.clip(a - 5.2, 0, None); hill = 2.7 + 105 * (1 - np.exp(-up / 105)) * .98 + n * np.clip(up / 14, 0, 1) * 5.5; low = -.12 - 150 * (1 - np.exp(-np.clip(a - 4.6, 0, None) / 150)) * .98 + n * np.clip((a - 5) / 14, 0, 1) * 4.5
    h = np.where(d > 5.15, hill, np.where(d < -4.5, low, -.14)); out = z + h; far = np.hypot(x, y); base = -128 + 5 * fbm(x / 160, y / 160, 3, 4) - np.clip((far - 620) / 130, 0, 1) * 40; return np.maximum(out, base), d, SS[i]
def grid(name, x, y, z, mat, smooth=True):
    n, m = x.shape; v = np.c_[x.ravel(), y.ravel(), z.ravel()]; i = np.arange(n * m).reshape(n, m); f = np.c_[i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()]; return raw(name, v, f, mat, smooth)
def raw(name, v, f, mat, smooth=True, nor=None, attr=None, col=None):
    me = bpy.data.meshes.new(name); k = f.shape[1]; me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', [smooth] * len(f)); me.materials.append(mat)
    for a, q in (attr or {}).items(): me.attributes.new(a, 'FLOAT', 'POINT').data.foreach_set('value', q.astype(np.float32))
    if nor is not None: me.normals_split_custom_set_from_vertices(nor.astype(np.float32))
    me.validate(); return me
# ---- colours: few, warm in the light, blue in the shade
def leafmat(name, cols, trans=.35):
    m, N, b = new(name); a = N('Attribute', attribute_name='tone').outputs['Fac']; r = N('ObjectInfo').outputs['Random']; k = N.m('ADD', N.m('MULTIPLY', a, .75), N.m('MULTIPLY', r, .25)); cr = N('ValToRGB', k); e = cr.color_ramp; e.elements[0].color = (*lin(cols[0]), 1); e.elements[1].color = (*lin(cols[-1]), 1)
    for i, c in enumerate(cols[1:-1]): e.elements.new((i + 1) / (len(cols) - 1)).color = (*lin(c), 1)
    h = N('HueSaturation'); N.link(cr.outputs[0], h.inputs['Color']); N.link(N.rng(N.m('FRACT', N.m('MULTIPLY', r, 17.3)), 0, 1, .475, .515), h.inputs['Hue']); c = h.outputs[0]; g = N('NewGeometry'); s = N.m('SUBTRACT', 1, N.m('MULTIPLY', g.outputs['Backfacing'], 2)); nn = N('VectorMath', g.outputs['Normal'], operation='SCALE'); N.link(s, nn.inputs['Scale']); nn = nn.outputs[0]; d = N('BsdfDiffuse', c); N.link(nn, d.inputs['Normal']); t = N('BsdfTranslucent', N.mix(1, c, (1.25, 1.2, .5, 1), 'MULTIPLY')); N.link(nn, t.inputs['Normal']); N.link(N('MixShader', trans, d.outputs[0], t.outputs[0]).outputs[0], N.n['Material Output'].inputs[0]); return m
def paint(name, a, b_, scale=1, rough=.9, c=None):
    m, N, b = new(name); g = N('NewGeometry').outputs['Position']; n = N('TexNoise', g); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 5; n.inputs['Roughness'].default_value = .6; x = N.mix(N.rng(n.outputs[0], .38, .62), (*lin(a), 1), (*lin(b_), 1))
    if c: n2 = N('TexNoise', g); n2.inputs['Scale'].default_value = scale * .23; n2.inputs['Detail'].default_value = 3; x = N.mix(N.rng(n2.outputs[0], .5, .6), x, (*lin(c), 1))
    N.link(x, b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; return m
def leaves(P, Nn, tone, size, mat, name, aspect=.55, jitter=.6, droop=0):
    """a pointed leaf at each point; the light sees the shape of the whole clump, so it shades like paint"""
    n = len(P); d = rg.normal(size=(n, 3)) * jitter + Nn; d[:, 2] -= droop; d /= np.linalg.norm(d, axis=1, keepdims=True); a = np.cross(d, rg.normal(size=(n, 3))); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(d, a); s = (size * rg.uniform(.6, 1.3, n))[:, None]; T = np.array([(-1, 0), (-.25, .62), (.45, .5), (1, 0), (.45, -.5), (-.25, -.62)]); V = np.concatenate([P[:, None] + a[:, None] * s[:, None] * T[None, :, :1] + b[:, None] * s[:, None] * T[None, :, 1:] * aspect * 1.6 - d[:, None] * s[:, None] * (T[None, :, :1] ** 2) * .25], 0).reshape(-1, 3); f = np.arange(n * 6).reshape(n, 6); return raw(name, V, f, mat, True, np.repeat(Nn, 6, 0), {'tone': np.repeat(tone, 6)})
def broad(i, mat, bark, h=9, w=4.2, blobs=20, per=420, size=.17):
    r = np.random.default_rng(100 + i); C = []; 
    for q in range(blobs): t = r.uniform(0, 6.28); u = r.uniform(-.35, 1); rr = math.sqrt(max(0, 1 - max(u, 0) ** 2)) * r.uniform(.45, .85); C.append((rr * w * math.cos(t), rr * w * math.sin(t), h * .62 + u * h * .30, r.uniform(.30, .46) * w))
    P, Nn, T = [], [], []; top = np.array([0, 0, h * .55])
    for x, y, z, R in C:
        d = r.normal(size=(per, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); d[:, 2] = np.where(d[:, 2] < -.35, -d[:, 2] * .6, d[:, 2]); p = np.array([x, y, z]) + d * R * r.uniform(.72, 1.06, (per, 1)) * np.array([1, 1, .74]); o = (p - top) / w; nn = d * .75 + o * .55; nn /= np.linalg.norm(nn, axis=1, keepdims=True); P.append(p); Nn.append(nn); T.append(np.clip(.30 + .34 * d[:, 2] + .22 * (p[:, 2] - h * .5) / (h * .5) + r.normal(0, .10, per), 0, 1))
    lf = leaves(np.concatenate(P), np.concatenate(Nn), np.concatenate(T), size, mat, f'broad{i}'); B = Build(); B.cyl((0, 0, -1), (.1, .05, h * .35), .24, bark, 9, .17)
    for x, y, z, R in C[:9]: B.cyl((.1, .05, h * .30), (x * .7, y * .7, z - R * .2), .11, bark, 6, .04)
    return lf, B.mesh(f'trunk{i}')
def cedar(i, mat, bark, h=17, w=3.0, layers=30, per=620, size=.20):
    r = np.random.default_rng(200 + i); P, Nn, T = [], [], []
    for q in range(layers):
        t = q / (layers - 1); z = h * (.14 + .86 * t) + r.uniform(-.25, .25); R = w * (1 - t) ** .80 * r.uniform(.72, 1.18) + .16; nb = max(3, int(7 * (1 - t) + 2)); 
        for b in range(nb):
            a = b / nb * 6.283 + q * 1.1 + r.uniform(-.3, .3); n = int(per * (R / w + .25) / nb); u = r.uniform(.10, 1, n) ** .7; sp = r.normal(0, .27 * R / w + .06, (n, 3)) * np.array([1, 1, 1.15]) * (1.15 - u * .5)[:, None]; p = np.c_[np.cos(a) * u * R, np.sin(a) * u * R, z - u ** 1.5 * R * r.uniform(.30, .75) + r.uniform(-.35, .35)] + sp; nn = np.c_[np.cos(a) * u + sp[:, 0], np.sin(a) * u + sp[:, 1], .55 + sp[:, 2] * 2.4]; nn /= np.linalg.norm(nn, axis=1, keepdims=True); P.append(p); Nn.append(nn); T.append(np.clip(.18 + .42 * u + sp[:, 2] * 1.3 + .14 * t + r.normal(0, .07, n), 0, 1))
    lf = leaves(np.concatenate(P), np.concatenate(Nn), np.concatenate(T), size, mat, f'cedar{i}', .34, .5); B = Build(); B.cyl((0, 0, -1), (0, 0, h * .97), .26, bark, 9, .04); return lf, B.mesh(f'ctrunk{i}')
def tuft(i, mat, n=46, h=.42, w=.24, tip=None):
    r = np.random.default_rng(300 + i); V, T, Nn = [], [], []
    for q in range(n):
        a = r.uniform(0, 6.28); R = w * math.sqrt(r.uniform(0, 1)); x, y = R * math.cos(a), R * math.sin(a); l = h * r.uniform(.5, 1.15); b = r.uniform(.15, .6) * l; c = a + r.normal(0, .7); dx, dy = math.cos(c) * b, math.sin(c) * b; px, py = -math.sin(c) * .012, math.cos(c) * .012; V += [(x - px, y - py, -.05), (x + px, y + py, -.05), (x + dx * .35 + px * .8, y + dy * .35 + py * .8, l * .6), (x + dx * .35 - px * .8, y + dy * .35 - py * .8, l * .6)]; V += [(x + dx * .35 - px * .8, y + dy * .35 - py * .8, l * .6), (x + dx * .35 + px * .8, y + dy * .35 + py * .8, l * .6), (x + dx, y + dy, l), (x + dx, y + dy, l)]; T += [.05, .05, .55, .55, .55, .55, .95, .95]; Nn += [(dx * .4, dy * .4, 1)] * 8
    V = np.array(V); V[7::8] += (.002, .002, .002); N_ = np.array(Nn); N_ /= np.linalg.norm(N_, axis=1, keepdims=True); return raw(f'tuft{i}', V, np.arange(len(V)).reshape(-1, 4), mat, True, N_, {'tone': np.array(T)})
def puff(name, balls, res, mat, amp=.22, freq=1.0, seed=0, k=.35, flatten=None):
    """a cloud: soft balls run together, roughened like a cauliflower"""
    B_ = np.array(balls, float); lo = (B_[:, :3] - B_[:, 3:] * 1.35).min(0); hi = (B_[:, :3] + B_[:, 3:] * 1.35).max(0); n = np.maximum(((hi - lo) / res).astype(int), 8); ax = [np.linspace(lo[i], hi[i], n[i]) for i in range(3)]; X, Y, Z = np.meshgrid(*ax, indexing='ij'); X = X.astype(np.float32); Y = Y.astype(np.float32); Z = Z.astype(np.float32); f = np.full(X.shape, 1e9, np.float32)
    for x, y, z, r in B_:
        d = np.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2) - r; h = np.clip(.5 + .5 * (f - d) / (k * r), 0, 1); f = f * (1 - h) + d * h - k * r * h * (1 - h)
    from scipy.ndimage import gaussian_filter as G; r = np.random.default_rng(seed); R = float(np.median(B_[:, 3])); 
    for o, a in ((.55, 1.), (.27, .55), (.13, .3)):
        c = R * o / freq; q = np.maximum(((hi - lo) / c).astype(int) + 3, 3); m = min(int(np.prod(q)), 60000); pts = r.uniform(lo, hi, (max(int(np.prod((hi - lo) / c)), 20), 3)); near = np.abs(f) < R * .6; Q = np.c_[X[near], Y[near], Z[near]]; d = cKDTree(pts).query(Q, workers=4)[0] / c; f[near] -= a * amp * R * o * 2 * (1 - np.clip(d, 0, 1.2) ** 2 * 1.2)
    if flatten is not None: f = np.maximum(f, (flatten - Z) * .7)
    v, t, nn, _ = marching_cubes(f, 0, spacing=[(hi[i] - lo[i]) / (n[i] - 1) for i in range(3)]); return raw(name, v + lo, t[:, ::-1], mat)
SUN = Vector((-.80, .42, .74)).normalized()
def smoke(name, pts, res, seed=0, dens=2.4):
    m, N, b = new(name); lw = N('LayerWeight', .5); f = N.m('POWER', N.m('SUBTRACT', 1, lw.outputs['Facing']), dens); d = N('BsdfDiffuse', (*lin('#f7f3ec'), 1)); e = N('Emission', (*lin('#b9cdea'), 1), .38); a = N('AddShader', d.outputs[0], e.outputs[0]); N.link(N('MixShader', N.m('MULTIPLY', f, .80), N('BsdfTransparent').outputs[0], a.outputs[0]).outputs[0], N.n['Material Output'].inputs[0]); return put(puff(name, pts, res, m, .30, 1.0, seed))
def make(smoke=True, trees=True, seed=3):
    R = random.Random(seed); root = bpy.context.scene
    # sky
    w = bpy.data.worlds.new('sky'); root.world = w; w.use_nodes = True; N = NT(w); q = N('SeparateXYZ', N('TexCoord').outputs['Generated']); cr = N('ValToRGB', N.rng(q.outputs[2], -.02, .75)); e = cr.color_ramp; e.elements[0].color = (*lin('#d8eef0'), 1); e.elements[1].color = (*lin('#1f63b8'), 1)
    for p, c in ((.10, '#a8dcf0'), (.28, '#5db4ea'), (.60, '#2f83d6')): e.elements.new(p).color = (*lin(c), 1)
    N.link(cr.outputs[0], N.n['Background'].inputs[0]); N.n['Background'].inputs[1].default_value = 1.0
    light('SUN', (0, 0, 100), 4.6, '#fff0d2', tuple(Vector((0, 0, 100)) - SUN * 10), math.radians(.9))
    # ground
    t = np.linspace(-1, 1, 760); gx = np.sinh(t * 3.6) / math.sinh(3.6); X, Y = np.meshgrid(gx * 900 - 60, gx * 900 - 60, indexing='ij'); Z, dd, ss = ground(X, Y); Z = np.where((dd > -5) & (dd < 4), Z - .35, Z); Z = np.where((dd >= 4) & (dd < 6.5), Z * 0 + np.interp(ss, SS, PZ) - .6, Z); GR = paint('Ground', '#5f8f38', '#7fae44', .35, c='#4a7a36'); put(grid('ground', X, Y, Z, GR))
    SEA, N, b = new('Sea'); g = N('NewGeometry').outputs['Position']; n = N('TexNoise', N('VectorMath', g, (.02, .05, 1), operation='MULTIPLY').outputs[0]); n.inputs['Scale'].default_value = 2; n.inputs['Detail'].default_value = 6; b.inputs['Base Color'].default_value = (*lin('#1d7fae'), 1); b.inputs['Roughness'].default_value = .22; bp = N('Bump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = 2; N.link(n.outputs[0], bp.inputs['Height']); N.link(bp.outputs[0], b.inputs['Normal']); N.link(N.mix(N.rng(n.outputs[0], .45, .62), (*lin('#1a74a8'), 1), (*lin('#59b7cf'), 1)), b.inputs['Base Color']); B = Build(); B.quad((-9000, -9000, -140), (9000, -9000, -140), (9000, 9000, -140), (-9000, 9000, -140), SEA); put(B.mesh('sea'))
    # far headlands
    FAR = paint('Far hills', '#4f8f5c', '#6aa866', .02)
    for i, (az, dist, wd, ht) in enumerate(((-64, 2300, 1500, 210), (-40, 3400, 2200, 330), (-20, 2800, 1300, 260), (-80, 4200, 2600, 420), (-52, 5200, 3000, 560), (-120, 3000, 2600, 380), (-160, 3600, 3000, 450), (160, 3200, 2800, 420), (110, 2600, 2600, 460), (-5, 4600, 2400, 520))):
        a = math.radians(az); u = np.linspace(-1, 1, 220); v = np.linspace(-1, 1, 60); U, V = np.meshgrid(u, v, indexing='ij'); h = np.clip(1 - U ** 2, 0, 1) ** .8 * np.clip(1 - V ** 2, 0, 1); cx, cy = math.sin(a) * dist, -math.cos(a) * dist; tx, ty = math.cos(a), math.sin(a); x = cx + tx * U * wd / 2 + ty * V * wd * .22; y = cy + ty * U * wd / 2 - tx * V * wd * .22; z = -142 + h * ht * (.72 + .34 * fbm(U * 3.2 + i * 7, V * 1.6, 5, i)); put(grid('far', x, y, z, FAR))
    # little town and fields on the flat land by the sea
    TW = [flat('House ' + str(i), c, .8) for i, c in enumerate(('#f2ede0', '#e8d9c0', '#d9dde0', '#f7f4ee'))]; RF = [flat('Roof ' + str(i), c, .7) for i, c in enumerate(('#b5563c', '#5a6f86', '#48505c', '#8a4a38', '#3f7f8c'))]; B = Build(); n = 0
    while n < 900:
        a = math.radians(R.uniform(-88, 6)); r_ = R.uniform(250, 640); x, y = math.sin(a) * r_, -math.cos(a) * r_; z, d, _ = ground(np.array([x]), np.array([y])); z = float(z[0])
        if z > -108 or z < -138: n += .2; continue
        wd, dp, h = R.uniform(4, 8), R.uniform(4, 7), R.choice((3.5, 5.5, 6, 9, 14) if R.random() < .3 else (3.5, 5.5)); B.box((x - wd, y - dp, z - 3), (x + wd, y + dp, z + h), R.choice(TW), '-z'); m_ = R.choice(RF); B.quad((x - wd - .5, y - dp - .5, z + h), (x + wd + .5, y - dp - .5, z + h), (x + wd + .5, y, z + h + 2.2), (x - wd - .5, y, z + h + 2.2), m_); B.quad((x + wd + .5, y + dp + .5, z + h), (x - wd - .5, y + dp + .5, z + h), (x - wd - .5, y, z + h + 2.2), (x + wd + .5, y, z + h + 2.2), m_); n += 1
    put(B.mesh('town'))
    # the road in strips
    s = np.arange(-60, 330, .5); C = np.array([at(q) for q in s]); L = np.array([(math.cos(p), -math.sin(p)) for p in np.interp(s, SS, PH_)])
    def strip(name, prof, mat, a=-60, b_=330, closed=False, smooth=False):
        k = (s >= a) & (s <= b_); D_ = np.array([p[0] for p in prof]); H_ = np.array([p[1] for p in prof]); x = C[k, 0][:, None] + L[k, 0][:, None] * D_; y = C[k, 1][:, None] + L[k, 1][:, None] * D_; z = C[k, 2][:, None] + H_; me = grid(name, x, y, z, mat, smooth); u = me.uv_layers.new(name='UVMap'); vi = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); uv = np.stack([np.repeat(D_[None], k.sum(), 0), np.repeat(s[k][:, None], len(D_), 1)], -1).reshape(-1, 2); u.data.foreach_set('uv', uv[vi].astype(np.float32).ravel()); return put(me)
    RD, N, b = new('Road'); uv = N('TexCoord').outputs['UV']; q = N('SeparateXYZ', uv); g = N('NewGeometry').outputs['Position']; n = N('TexNoise', g); n.inputs['Scale'].default_value = .5; n.inputs['Detail'].default_value = 6; n3 = N('TexNoise', N('VectorMath', uv, (3.2, .10, 1), operation='MULTIPLY').outputs[0]); n3.inputs['Scale'].default_value = 2.2; n3.inputs['Detail'].default_value = 3; c = N.mix(N.rng(n.outputs[0], .36, .64), (*lin('#6f7688'), 1), (*lin('#8b909c'), 1)); c = N.mix(N.rng(n3.outputs[0], .56, .72, 0, .55), c, (*lin('#4d5262'), 1)); n4 = N('TexNoise', g); n4.inputs['Scale'].default_value = 40; c = N.mix(N.rng(n4.outputs[0], .35, .7, 0, .22), c, (*lin('#a5a8b0'), 1)); ln = N.m('LESS_THAN', N.m('ABSOLUTE', N.m('SUBTRACT', N.m('ABSOLUTE', q.outputs[0]), 3.45)), .075); wn = N('TexNoise', g); wn.inputs['Scale'].default_value = 5; wn.inputs['Detail'].default_value = 8; wr = N.rng(wn.outputs[0], .34, .46, .25, 1); c = N.mix(N.m('MULTIPLY', ln, wr), c, (*lin('#f4f3ea'), 1)); yl = N.m('LESS_THAN', N.m('ABSOLUTE', q.outputs[0]), .075); c = N.mix(N.m('MULTIPLY', yl, wr), c, (*lin('#f0a21e'), 1)); N.link(c, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .62; strip('road', [(-4.5, -.30), (-4.4, -.02), (-2, .02), (0, .045), (2, .02), (4.2, -.02), (4.3, -.2)], RD)
    CON = paint('Concrete', '#b9b7a8', '#d2cfbf', .8, c='#8f9a86'); CO2 = paint('Concrete dark', '#8d9088', '#a5a79a', 1.2, c='#6f8268'); strip('drain', [(4.2, -.02), (4.25, .0), (4.72, .0), (4.72, -.14), (4.98, -.14), (4.98, .1), (5.02, 2.75), (5.02, 2.95), (5.5, 2.95), (5.6, 2.2)], CON); strip('kerb', [(-4.4, -.3), (-4.4, .10), (-4.75, .10), (-4.8, -1.4)], CON)
    # ribs of a hillside wall, holes that weep, a white guard rail with posts, reflectors
    WH, PO, RED, YEL, BK = flat('Rail white', '#f3f4f0', .4), flat('Post grey', '#aab2b8', .4, .4), flat('Vermilion', '#d9472a', .55), flat('Sign yellow', '#f7c32a', .5), flat('Ink', '#20242e', .6); B = Build(); W3 = lambda s_, d, h=0: tuple(at(s_, d, h))
    for q in np.arange(-58, 325, 2.4):
        a, b1, c1, d1 = W3(q, 4.90), W3(q + .32, 4.90), W3(q + .32, 4.94, 2.95), W3(q, 4.94, 2.95); B.quad(a, b1, c1, d1, CO2); e1, e2 = W3(q, 5.05), W3(q, 5.09, 2.95); B.quad(e1, a, d1, e2, CO2); B.quad(b1, W3(q + .32, 5.05), W3(q + .32, 5.09, 2.95), c1, CO2); B.cyl(W3(q + 1.3, 5.02, .8), W3(q + 1.3, 4.93, .78), .05, BK, 8)
    put(B.mesh('ribs')); strip('beam', [(4.90, 1.9), (4.86, 1.9), (4.86, 2.15), (4.94, 2.15)], CO2); strip('cap', [(4.88, 2.9), (4.86, 3.1), (5.5, 3.12)], CON); strip('soil', [(5.4, 2.9), (6.2, 3.35), (7.6, 4.3), (8.6, 4.4)], GR)
    strip('rail', [(-4.52, .46), (-4.44, .50), (-4.44, .58), (-4.53, .63), (-4.44, .68), (-4.44, .76), (-4.52, .80), (-4.55, .80), (-4.55, .46)], WH, smooth=False); B = Build()
    for q in np.arange(-58, 325, 2.0): B.cyl(W3(q, -4.62, -.2), W3(q, -4.62, .82), .055, WH, 10); B.box((0, 0, 0), (0, 0, 0), WH) if 0 else None
    for q in np.arange(-56, 325, 6.0): x, y, z = W3(q, -4.62, .95); B.cyl((x, y, z), (x, y + .02, z), .045, flat('Reflector', '#ff8a2a', .3, 0, .8), 10) if q == -56 else B.cyl((x, y, z), (x, y + .02, z), .045, bpy.data.materials['Reflector'], 10)
    # a round mirror and arrow boards on the bend, a distance post, poles with wires
    x, y, z = W3(31, -5.0); B.cyl((x, y, z - 1), (x, y, z + 2.9), .045, RED, 10); m_, N, b = new('Mirror'); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = .04; b.inputs['Base Color'].default_value = (.8, .85, .9, 1); d_ = Vector((at(12) - at(31))).normalized(); p = Vector((x, y, z + 2.7)); B.cyl(p - d_ * .06, p + d_ * .02, .46, RED, 28); B.cyl(p + d_ * .02, p + d_ * .05, .40, m_, 28)
    for q in (22, 27, 36, 41): pass
    for q in (24.5, 29, 33.5, 38, 42.5):
        p = Vector(W3(q, 4.80, 1.62)); t_ = Vector((at(q - 16) - at(q))); t_.z = 0; t_.normalize(); u = Vector((-t_.y, t_.x, 0)); o = p + t_ * .05
        def P2(a, b2, k=0): return tuple(o + u * a + Vector((0, 0, b2)) + t_ * k)
        B.quad(P2(-.55, -.32), P2(.55, -.32), P2(.55, .32), P2(-.55, .32), YEL)
        sg = -1 if (P2(1, 0)[0] - P2(0, 0)[0]) > 0 else 1
        for k in (-.28, .08): B.quad(P2(sg * k, -.26, .01), P2(sg * (k + .16), -.26, .01), P2(sg * (k + .34), 0, .01), P2(sg * (k + .18), 0, .01), BK); B.quad(P2(sg * (k + .18), 0, .01), P2(sg * (k + .34), 0, .01), P2(sg * (k + .16), .26, .01), P2(sg * k, .26, .01), BK)
    put(B.mesh('road things')); BARK = paint('Bark', '#6d4f3d', '#8a6650', 3); BARK2 = paint('Bark cedar', '#7d5540', '#94674c', 3); PC = flat('Pole', '#b7b2a4', .8); B = Build(); W_ = []; ps = [W3(q, 5.9, 2.6) for q in (-34, -6, 22, 50, 78, 106)]
    for (x, y, z), q in zip(ps, (-34, -6, 22, 50, 78, 106)):
        B.cyl((x, y, z - 1), (x, y, z + 8), .15, PC, 12, .10); l = Vector((math.cos(-yaw(q)), -math.sin(-yaw(q)), 0))
        for h in (7.6, 6.9): B.cyl(Vector((x, y, z + h)) - l * .8, Vector((x, y, z + h)) + l * .8, .045, BK, 6)
        W_.append([Vector((x, y, z + h + .1)) + l * o for h, o in ((7.6, -.7), (7.6, 0), (7.6, .7), (6.9, -.7), (6.9, .7), (6.0, 0))])
    put(B.mesh('poles')); cu = bpy.data.curves.new('wires', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 1; cu.materials.append(BK)
    for a, b1 in zip(W_, W_[1:]):
        for p, q in zip(a, b1):
            sp = cu.splines.new('POLY'); sp.points.add(14)
            for i in range(15): t_ = i / 14; v = p.lerp(q, t_); sp.points[i].co = (v.x, v.y, v.z - 3.2 * t_ * (1 - t_), 1); sp.points[i].radius = .014
    put(cu, 'wires')
    # stone steps up to a small red gate in the trees
    ST = paint('Stone', '#9a9c92', '#b8b8aa', 2, c='#7a8c68'); B = Build(); s0 = 13.5; o = Vector(at(s0, 4.85)); l = Vector((math.cos(-yaw(s0)), -math.sin(-yaw(s0)), 0)); f = Vector((l.y, -l.x, 0))
    def bx(a0, a1, b0, b1, c0, c1, m):  # along l, along f, up
        p = [o + l * a + f * b2 + Vector((0, 0, c)) for a in (a0, a1) for b2 in (b0, b1) for c in (c0, c1)]
        for i in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (1, 5, 7, 3), (0, 2, 6, 4)): B.quad(*[tuple(p[j]) for j in i], m)
    for i in range(24): bx(-.35 + i * .34, .4 + i * .34 + .3, -1.3, 1.3, i * .21 - .6, (i + 1) * .21, ST)
    for e in (-1.55, 1.3): bx(-.2, 8.4, e, e + .25, -.4, .3, ST) if 0 else [bx(-.2 + i * .34, .2 + i * .34, e, e + .25, i * .21 - .6, i * .21 + .55, ST) for i in range(24)]
    for e in (-1.45, 1.45): p = o + l * 3.2 + f * e; B.cyl(p + Vector((0, 0, 1.6)), p - f * e * .06 + Vector((0, 0, 5.6)), .16, RED, 16, .14); B.cyl(p + Vector((0, 0, 1.6)), p + Vector((0, 0, 2.3)), .19, BK, 16)
    bx(3.08, 3.32, -2.0, 2.0, 4.75, 5.0, RED); bx(3.0, 3.4, -2.3, 2.3, 5.55, 5.80, RED); bx(2.93, 3.47, -2.5, 2.5, 5.80, 5.98, BK); bx(3.1, 3.3, -.25, .25, 4.95, 5.6, RED)
    for e in (-2.1, 1.85): bx(-.3, .1, e, e + .4, 0, .9, ST); bx(-.4, .2, e - .1, e + .5, .9, 1.05, ST); bx(-.25, .05, e + .05, e + .35, 1.05, 1.42, WH); bx(-.5, .3, e - .2, e + .6, 1.42, 1.60, ST)
    put(B.mesh('shrine'))
    if not trees: return
    G1 = leafmat('Leaf summer', ['#245a40', '#3c843e', '#6cab38', '#a8d240', '#e0ec64']); G2 = leafmat('Leaf deep', ['#1d5248', '#2d7446', '#4f9a3e', '#86bd40', '#c4dc58']); G3 = leafmat('Cedar', ['#1a4a4a', '#256a4c', '#3f8c48', '#74b04c', '#b4d465'], .22); G4 = leafmat('Grass', ['#3f7a30', '#69a836', '#a9d048', '#e2ec7a'], .45); HY = leafmat('Hydrangea', ['#4a52b8', '#6f86e0', '#a8b4f4', '#e6d8f8'], .2)
    br = [broad(i, G1 if i % 2 else G2, BARK, *((8.5, 4.0) if i < 3 else (6, 3.2))) for i in range(5)]; ce = [cedar(i, G3, BARK2, 15 + i * 2.2) for i in range(4)]; bu = [broad(10 + i, G2 if i else G1, BARK, 1.5, 1.05, 11, 260, .085) for i in range(3)]; hy = [broad(20 + i, HY, BARK, 1.0, .60, 9, 110, .05) for i in range(2)]; tf = [tuft(i, G4, 60, .5 + .12 * i, .3) for i in range(4)]
    def plant(k, p, sc=1.0, tilt=0.04):
        a = R.uniform(0, 6.283); e = (R.gauss(0, tilt), R.gauss(0, tilt), a); q = sc * R.uniform(.82, 1.2)
        for me in (k if isinstance(k, tuple) else (k,)): put(me, me.name, p, e, scale=q)
    n = 5200; a = rg.uniform(0, 1, n); s_ = -58 + a * 300; d = np.where(rg.uniform(size=n) < .56, 6.4 + rg.uniform(0, 1, n) ** 1.5 * 120, -(6.0 + rg.uniform(0, 1, n) ** 1.35 * 110)); xy = np.array([at(p, q)[:2] for p, q in zip(s_, d)]); z, dd, sn = ground(xy[:, 0], xy[:, 1]); T_ = []; keep = []
    for (x, y), z1, d1, q1 in zip(xy, z, dd, sn):
        if -7.6 < d1 < 6.9: continue
        if d1 > 0 and abs(q1 - 12.6) < 4.4 and d1 < 17: continue
        gap = 2.3 if abs(d1) < 24 else 3.4
        if keep and min((x - u) ** 2 + (y - v) ** 2 for u, v in keep[-900:]) < gap * gap: continue
        keep.append((x, y)); c = fbm(np.array([x / 34]), np.array([y / 34]), 2, 9)[0] > -.05; low = d1 < 0 and d1 > -17
        if low: plant(R.choice(br[3:]) if R.random() < .8 else R.choice(bu), (x, y, z1 - .3 - (2.6 if d1 > -13 else 1.0)), .8)
        elif c: plant(R.choice(ce), (x, y, z1 - .3), .95)
        else: plant(R.choice(br), (x, y, z1 - .3), 1.05)
    for q, d_, k in ((-9.5, -7.8, 0), (-15, -8.6, 1), (-21, -8.4, 2)): p = at(q, d_, -2.2); [put(me, me.name, tuple(p), R.uniform(0, 6), scale=1.08) for me in br[k]]
    print('trees', len(keep), flush=True)
    for q in np.arange(-20, 130, .62):
        if abs(q - 13.2) < 3.4: continue
        p = at(q + R.uniform(-.3, .3), R.uniform(5.35, 6.3), 3.0); plant(R.choice(bu), tuple(p), R.uniform(.5, 1.1), .25)
        if R.random() < .5: p = at(q, R.uniform(5.2, 5.5), 2.95); plant(R.choice(tf), tuple(p), 1.4, .3)
        if R.random() < .45 and q < 70: p = at(q, R.uniform(4.78, 4.95), -.08); plant(R.choice(tf), tuple(p), .8, .3)
    for q in np.arange(-14, 95, .16):
        for _ in range(3 if q < 40 else 1): dd_ = -R.uniform(4.78, 6.6); p = at(q + R.uniform(-.1, .1), dd_, -.10 - max(0, -dd_ - 5) * .5); plant(R.choice(tf), tuple(p), R.uniform(.7, 1.5), .2)
    for q in np.arange(-10, 80, 1.15):
        if R.random() < .62 and fbm(np.array([q / 7.]), np.array([0.]), 2, 5)[0] > -.12: p = at(q, -R.uniform(5.1, 5.9), -.35); plant(R.choice(hy), tuple(p), R.uniform(.85, 1.35), .15)
    # big summer clouds, near and far
    CL, N, b = new('Cloud'); d_ = N('BsdfDiffuse', (*lin('#ffffff'), 1)); e_ = N('Emission', (*lin('#8fb9e6'), 1), .42); N.link(N('AddShader', d_.outputs[0], e_.outputs[0]).outputs[0], N.n['Material Output'].inputs[0])
    def tower(seed, wd, ht):
        r = random.Random(seed); o = []
        for i in range(34): t_ = r.random() ** .8; u = r.gauss(0, .36) * (1 - t_ * .62); o.append((u * wd, r.gauss(0, .12) * wd, t_ * ht * (1 - abs(u) * .9), wd * r.uniform(.09, .17) * (1.1 - .35 * t_)))
        for i in range(12): o.append((r.uniform(-.75, .75) * wd, r.gauss(0, .1) * wd, r.uniform(0, .10) * ht, wd * r.uniform(.07, .12)))
        return o
    CM = [puff(f'cloud{i}', tower(i, 1000, h), 11, CL, .55, 1.0, i, flatten=-20) for i, h in enumerate((820, 560, 300, 260))]
    for i, az, dist, sc, z in ((0, -29, 5200, 1.5, -60), (1, -47, 6000, 2.0, 40), (2, -8, 6400, 2.0, 500), (3, -66, 5600, 2.1, 150), (1, 14, 6800, 2.0, 200), (2, -36, 7200, 1.9, 1350), (0, -100, 6000, 1.8, 20), (1, 150, 6000, 2.0, 60), (0, 178, 5600, 2.0, 80), (3, -150, 6200, 2.2, 500), (2, 120, 6500, 2.2, 700), (1, -130, 6500, 1.8, 40)):
        a = math.radians(az); put(CM[i], 'cloud', (math.sin(a) * dist, -math.cos(a) * dist, z), a, scale=sc)
    return dict(CL=CL)
