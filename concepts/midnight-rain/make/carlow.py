"""Turns a finished Blender car into something a phone can draw eight of.
WORK=.. ./bp.sh carlow.py name -> ../data/car_<name>.json (three levels of detail) and ../tex/car_<name>_a.webp, _b.webp (where paint, glass, seams and two-tone are)
The drawn lines are kept as distances, so they stay sharp however close you get."""
import bpy, sys, os, json, base64, math, time, numpy as np
from scipy.spatial import cKDTree
from PIL import Image
NAME = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get('WORK', HERE + '/work') + '/'; t0 = time.time()
import importlib; S = importlib.import_module({'coupe': 'sdfcar'}.get(NAME, 'sdf' + NAME)); OFF = getattr(S, 'OFF', 2.12); ZO = S.WZ - .312
bpy.ops.wm.open_mainfile(filepath=f'{WORK}car{"" if NAME == "coupe" else "_" + NAME}.blend'); dg = bpy.context.evaluated_depsgraph_get()
MATS = ['Paint', 'Trim', 'Rubber', 'Chrome', 'Steel', 'Grille', 'Interior', 'Seat', 'Seat accent', 'Headlamp', 'Tail red', 'Tail glow', 'Amber', 'Reverse', 'Reflector', 'Plate', 'Plate text', 'Dash glow', 'Rim', 'Caliper', 'Fog', 'Mirror', 'Paint plain', 'Paint low', 'Sign']
SKIP = ('Lens', 'Intake mesh', 'Lamp glass', 'Interior', 'Seat', 'Seat accent', 'Dash glow', 'Wheel steering')  # the glass is dark, so nothing inside is ever seen
def base(n): return n.split('.')[0]
def grab(o):
    """corner-true mesh of an object, in car space (x sideways, y back, z up, wheels at the origin of the ground)"""
    m = o.evaluated_get(dg).to_mesh(); m.calc_loop_triangles(); mw = np.array(o.matrix_world); v = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3); t = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', t); n = np.empty(len(m.corner_normals) * 3, np.float32); m.corner_normals.foreach_get('vector', n); n = n.reshape(-1, 3); l = np.empty(len(t), np.int32); m.loop_triangles.foreach_get('loops', l)
    vn = np.zeros_like(v); np.add.at(vn, t, n[l]); vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9); mats = [base(q.name) if q else 'Trim' for q in m.materials] or ['Trim']; o.to_mesh_clear(); R = mw[:3, :3]; return v @ R.T + mw[:3, 3], t.reshape(-1, 3), vn @ np.linalg.inv(R), mats[0]
def thin(v, t, n, k, half=False):
    """fewer triangles (Blender's collapse), then the smooth normals of the full model put back"""
    if len(t) > k:
        me = bpy.data.meshes.new('x'); me.from_pydata(v.tolist() if len(v) < 1 else [], [], []); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.loops.add(t.size); me.loops.foreach_set('vertex_index', t.ravel().astype(np.int32)); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(0, t.size, 3, dtype=np.int32)); me.update(calc_edges=True)
        o = bpy.data.objects.new('x', me); bpy.context.scene.collection.objects.link(o); w = o.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-5; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = k / len(t); d.use_collapse_triangulate = True; g = bpy.context.evaluated_depsgraph_get(); m = o.evaluated_get(g).to_mesh(); m.calc_loop_triangles(); V = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', V); T = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', T); o.evaluated_get(g).to_mesh_clear(); bpy.data.objects.remove(o); V, T = V.reshape(-1, 3), T.reshape(-1, 3)
    else: V, T = v.copy(), t
    if half: # the cut edge stays exactly on the middle line, or the two halves would show a crack
        e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); q, c = np.unique(e, axis=0, return_counts=True); q = q[c == 1]; q = q[(V[q][:, :, 0] < .035).all(1)]; V[np.unique(q), 0] = 0
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12); c = V[T].reshape(-1, 3); cn = np.repeat(fn, 3, 0); K = cKDTree(v); dd, ii = K.query(c, 6); s = np.einsum('ijk,ik->ij', n[ii], cn) - dd * 18; b = ii[np.arange(len(c)), s.argmax(1)]; N = n[b]; bad = np.einsum('ij,ij->i', N, cn) < .25; N[bad] = cn[bad]; return c.reshape(-1, 3, 3), N.reshape(-1, 3, 3)
CIV = NAME in ('sedan', 'van'); BUD = {'Body': (9000, 4200, 1400) if CIV else (13500, 5200, 1500), 'Tail glow': (200, 90, 30), 'Tail bar': (200, 90, 30), 'Lamp': (160, 60, 24), 'Roof sign': (300, 120, 40), 'Slat': (120, 24, 0), 'Garnish': (120, 40, 12), 'Bumper front': (3000, 900, 300), 'Bumper rear': (2600, 800, 260), 'Ducktail': (900, 300, 120), 'Lip': (420, 160, 60), 'Skirts': (420, 160, 60), 'Mirrors': (900, 260, 60), 'Bolts': (700, 0, 0), 'Wipers': (260, 0, 0), 'Handles': (220, 60, 0), 'Rub strip': (260, 90, 0), 'Fogs': (240, 80, 30), 'Lamp back': (200, 60, 24), 'Tail red': (300, 120, 40), 'Tail panel': (300, 120, 40)}
WB = {'tyre': (1500, 420, 160), 'rib': (0, 0, 0), 'barrel': (900, 260, 90), 'spokes': (2600, 700, 160), 'disc': (200, 60, 0), 'cap': (90, 0, 0), 'nut': (30, 0, 0)}
def small(n, t): return (min(t, 700), min(t // 3, 110), 0) if n.startswith('T ') else (min(t, 260), min(t // 3, 70), 0)
OBJ = [o for o in bpy.data.collections['Car'].objects if o.type in ('MESH', 'FONT', 'CURVE')]; L = [dict(P=[], N=[], M=[], B=[]) for _ in range(3)]; WL = [dict(P=[], N=[], M=[], B=[]) for _ in range(3)]
HI = {}
for o in OBJ:
    nm = o.name; par = o.parent.name if o.parent else ''; wh = par.startswith('Wheel_')
    if wh and not par.startswith('Wheel_RL'): continue
    v, t, n, mt = grab(o)
    if mt in SKIP or nm in SKIP or not len(t): continue
    if wh: mw = np.array(o.parent.matrix_world); v = v - mw[:3, 3]; k = next((WB[q] for q in WB if f' {q}' in nm), (100, 30, 0)); dst = WL
    else: v = v + [0, OFF, ZO]; k = BUD.get(base(nm), small(nm, len(t))); dst = L
    if base(nm) == 'Body' and NAME == 'coupe':  # drop the walls of the empty cabin
        q = v[t].mean(1); A, U, Z = np.abs(q[:, 0]), q[:, 1], q[:, 2]; t = t[~((np.maximum(S.cabin(A, U, Z) + .015, .5 - Z) < 0) | ((np.maximum(np.maximum(1.30 - U, U - 3.74), A - S.side(U, Z) + .05) < 0) & (Z < .90)))]
    mid = MATS.index(mt) if mt in MATS else 1; half = mt == 'Paint'
    if half: v[:, 1] += 0; keep = (v[t][:, :, 0] > 1e-4).any(1); t = t[keep]; v[:, 0] = np.maximum(v[:, 0], 0)  # one side only; it is mirrored below
    if half: HI[nm] = 1
    for i in range(3):
        if not k[i]: continue
        P, N = thin(v, t, n, k[i] // (2 if half else 1), half); 
        if half: P[..., 0] = np.maximum(P[..., 0], 0); N[P[..., 0] < 2e-4] *= [0, 1, 1]; N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
        dst[i]['P'].append(P); dst[i]['N'].append(N); dst[i]['M'].append(np.full(len(P), mid)); dst[i]['B'].append(np.full(len(P), 1 if base(nm) == 'Body' else 3 if base(nm) == 'Bumper front' else 4 if base(nm) == 'Bumper rear' else 2 if half else 0))
print('thinned', round(time.time() - t0, 1), [sum(len(p) for p in l['P']) for l in L], [sum(len(p) for p in l['P']) for l in WL], flush=True)
for l in L + WL:
    for k in l: l[k] = np.concatenate(l[k])
# ---- where on the picture each painted triangle lies: seen from the side, from above, from the front and from behind
TX = 2048; LEN, HI_ = 4.45, 1.36
TALL = max(S.spec['roof'][1::2]) + .03 if hasattr(S, 'spec') else 1.36
def charts(P, N):
    fn = N.mean(1); a = np.abs(fn); c = np.where((a[:, 2] >= a[:, 0]) & (a[:, 2] >= a[:, 1]), np.where(fn[:, 2] > 0, 1, 4), np.where(a[:, 0] >= a[:, 1], 0, np.where(fn[:, 1] < 0, 2, 3))); return c
SZ = max(2 * OFF + .30, 2 * TALL + 1.06); K = TX / SZ  # texels per metre
def uvof(P, c):
    x, y, z = P[..., 0], P[..., 1] + .12, P[..., 2]; c = c[:, None]
    u = np.select([c == 0, c == 1, c == 2, c == 3], [y, y, x, x + 1.0], 0); v = np.select([c == 0, c == 1, c == 2, c == 3], [z + .02, x + TALL + .06, z + TALL + 1.05, z + TALL + 1.05], 0); return np.stack([u, v], -1) * K / TX
def raster(P, uv, px):
    """position on the car for every texel under these triangles"""
    pos = np.zeros((px, px, 3), np.float32); w = np.zeros((px, px), bool)
    for T, U in zip(P, uv * px):
        lo = np.maximum(np.floor(U.min(0) - 1.6), 0).astype(int); hi = np.minimum(np.ceil(U.max(0) + 1.6), px - 1).astype(int)
        if (hi <= lo).any(): continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); a, b, c = U; d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-6: continue
        px_, py_ = X + .5 - a[0], Y + .5 - a[1]; l1 = (px_ * (c[1] - a[1]) - (c[0] - a[0]) * py_) / d; l2 = ((b[0] - a[0]) * py_ - px_ * (b[1] - a[1])) / d; l0 = 1 - l1 - l2; m = np.minimum(np.minimum(l0, l1), l2); e = 1.5 / max(np.sqrt(abs(d)), 1); inn = m >= -1e-4; near = (m > -min(e * 1.2, .6)) & ~w[lo[1]:hi[1] + 1, lo[0]:hi[0] + 1]; use = inn | near
        q = l0[..., None] * T[0] + l1[..., None] * T[1] + l2[..., None] * T[2]; s = pos[lo[1]:hi[1] + 1, lo[0]:hi[0] + 1]; s[use] = q[use]; w[lo[1]:hi[1] + 1, lo[0]:hi[0] + 1] |= inn
    return pos, (np.abs(pos).sum(-1) > 0)
def ao(P, N, f):
    a = np.ones(len(P))
    for s, k in ((.03, .30), (.08, .30), (.18, .28), (.36, .22)): q = P + N * s; a -= k * np.clip(1 - f(*q.T) / s, 0, 1)
    return np.clip(a, 0, 1) * np.clip(.35 + (P[:, 2] - .1) / .35, .25, 1) ** np.where(N[:, 2] < .3, 1, 0)
allf = lambda x, u, z: np.minimum(np.minimum(S.shell(x, u, z), np.where(u < .7, S.bumper_f(x, u, z), 9)), np.where(u > 3.4, S.bumper_r(x, u, z), 9))
hidden = lambda P: S.inside(np.abs(P[:, 0]), P[:, 1], P[:, 2]) < (-.004 if NAME == 'coupe' else -.0006)
out = dict(name=NAME, wf=S.WF - OFF, wr=S.WR - OFF, tx=.775, rad=.312, len=OFF, wide=.86, mats=MATS, lods=[], wheels=[])
def pack(l, wheel=False):
    P, N, M, B = l['P'], l['N'], l['M'], l['B']; uv = np.zeros((len(P), 3, 2)); paintd = B > 0; c = charts(P, N)
    if not wheel:
        dark = np.zeros(len(P), bool); q = P[paintd].mean(1); bp = B[paintd]; bod = bp == 1; f_ = np.cross(P[paintd][:, 1] - P[paintd][:, 0], P[paintd][:, 2] - P[paintd][:, 0]); f_ /= np.maximum(np.linalg.norm(f_, axis=1, keepdims=True), 1e-12); h = (hidden(q) & bod) | ((bod | (bp > 2)) & (f_[:, 0] < -.45) & (q[:, 0] > .3)) | ((bp == 3) & (f_[:, 1] > .6) & (q[:, 0] > .55)) | ((bp == 4) & (f_[:, 1] < -.6) & (q[:, 0] > .55)); dark[np.where(paintd)[0][h]] = 1; dark |= paintd & (c == 4); M = np.where(dark, np.where(c == 4, MATS.index('Trim'), MATS.index('Interior')), M); pt = paintd & ~dark; uv[pt] = uvof(P[pt], c[pt]); P2, N2 = P[paintd].copy(), N[paintd].copy(); P2[..., 0] *= -1; N2[..., 0] *= -1; P, N, uv, M = (np.concatenate([P, P2[:, ::-1]]), np.concatenate([N, N2[:, ::-1]]), np.concatenate([uv, uv[paintd][:, ::-1]]), np.concatenate([M, M[paintd]]))
        A = ao(P.reshape(-1, 3), N.reshape(-1, 3), allf); P = P - [0, OFF, ZO]; l['pt'] = (P[:len(pt)][pt] + [0, OFF, ZO], uv[:len(pt)][pt], B[pt])
    else: A = np.ones(len(P) * 3)
    # shared corners are kept once
    q = np.concatenate([np.round(P.reshape(-1, 3) * 4000), np.round(N.reshape(-1, 3) * 120), np.round(uv.reshape(-1, 2) * 8192), np.repeat(M, 3)[:, None]], 1).astype(np.int32); _, i, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); p, n, u = P.reshape(-1, 3)[i], N.reshape(-1, 3)[i], uv.reshape(-1, 2)[i]; m = np.repeat(M, 3)[i]; a = A[i]
    b = lambda x, t: base64.b64encode(np.ascontiguousarray(x).astype(t).tobytes()).decode(); return dict(n=len(i), t=len(P), p=b(np.round(p * 10000), '<i2'), q=b(np.round(n * 32000), '<i2'), u=b(np.round(u * 65535), '<u2'), m=b(np.stack([m, np.round(a * 255)], 1), 'u1'), i=b(inv.reshape(-1), '<u2' if len(i) < 65536 else '<u4'))
for l in L: out['lods'].append(pack(l))
for l in WL: out['wheels'].append(pack(l, True))
json.dump(out, open(f'{HERE}/../data/car_{NAME}.json', 'w'), separators=(',', ':')); print('meshes', [(d['n'], d['t']) for d in out['lods'] + out['wheels']], round(time.time() - t0, 1), flush=True)
P, uv, B = L[0]['pt']; a, b = np.full((TX, TX, 3), 1., np.float32), np.full((TX, TX, 3), 1., np.float32); R = .012
enc = lambda d: np.clip(d / R, -1, 1) * .5 + .5
for kind, F in ((1, S.fields), (2, S.bf)):
    k = (B == 1) == (kind == 1)
    if not k.any(): continue
    pos, w = raster(P[k], uv[k], TX); v = pos[w]; f = F(v); g = np.stack([f['door'], f['lid'], f['misc']]); j = np.abs(g).argmin(0); gap = g[j, np.arange(len(j))]; a[w] = np.stack([enc(f['glass']), enc(np.minimum(f['seal'], f['inner'])), enc(gap)], -1); tn = np.minimum(f['tone'], np.where((NAME == 'coupe') & (kind == 1) & ((v[:, 1] < S.WF) | (v[:, 1] > S.WR)), v[:, 2] - .50, 9)); tn = np.minimum(tn, np.minimum(S.rw(v[:, 1], v[:, 2], S.WF), S.rw(v[:, 1], v[:, 2], S.WR)) - S.RA - .0845) if NAME == 'coupe' and kind == 2 else tn; b[w] = np.stack([enc(tn), np.ones(len(v)), np.ones(len(v))], -1)
from scipy.ndimage import distance_transform_edt as edt
have = np.zeros((TX, TX), bool)
for kind in (1, 2): k = (B == 1) == (kind == 1); have |= False if not k.any() else raster(P[k], uv[k], TX)[1]
dd, (iy, ix) = edt(~have, return_indices=True); near = dd < 14; a = np.where(near[..., None], a[iy, ix], a); b = np.where(near[..., None], b[iy, ix], b)
sv = lambda x, n: Image.fromarray((x * 255 + .5).astype(np.uint8)).save(f'{HERE}/../tex/car_{NAME}_{n}.png', optimize=True); sv(a, 'a'); sv(b[..., :1].repeat(3, -1), 'b'); print('done', round(time.time() - t0, 1), os.path.getsize(f'{HERE}/../data/car_{NAME}.json') // 1024, 'KB')
