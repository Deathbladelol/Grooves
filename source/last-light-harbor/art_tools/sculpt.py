"""Sculpt sprites from simple solids and render them as pixel art: 3 flat tones, light from the upper left, dark outline.
Model space: x = the model's left/right, y = forward, z = up. 1 unit = 1 sprite pixel. row 0 faces the viewer, then every 45 degrees towards screen right."""
import numpy as np
from PIL import Image
F = np.float32
def hx(c): c = c.lstrip('#'); return np.array([int(c[i:i+2], 16) for i in (0, 2, 4)], F)
class Mat:
    """light, mid, dark, line; glow = unlit"""
    def __init__(s, l, m, d, line=None, glow=False, spec=None, tex=None): s.c = np.stack([hx(l), hx(m), hx(d)]); s.line = hx(line) if line else hx(d) * .42 + np.array([8, 5, 14], F); s.glow = glow; s.spec = hx(spec) if spec else None; s.tex = tex
def V(*a): return np.array(a, F)
def ln(v): return np.sqrt((v * v).sum(-1))
def rotm(rx=0, ry=0, rz=0):
    r = np.eye(3)
    for a, (i, j) in ((rx, (1, 2)), (ry, (2, 0)), (rz, (0, 1))):
        m = np.eye(3); c, s = np.cos(a), np.sin(a); m[i, i] = c; m[j, j] = c; m[i, j] = -s; m[j, i] = s; r = m @ r
    return r.astype(F)
class Model:
    def __init__(s): s.p = []
    def add(s, f, m): s.p.append((f, m)); return s
    def _loc(s, c, rot):
        c = V(*c); R = rotm(*rot) if rot is not None else None
        return (lambda p: (p - c) @ R) if R is not None else (lambda p: p - c)
    def ball(s, c, r, m, rot=None):
        r = V(*r) if hasattr(r, '__len__') else V(r, r, r); L = s._loc(c, rot)
        def f(p): q = L(p); k0 = ln(q / r); k1 = ln(q / (r * r)); return np.where(k0 < 1e-3, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))
        return s.add(f, m)
    def limb(s, a, b, ra, rb, m):
        a, b = V(*a), V(*b); ab = b - a; L2 = max(float((ab * ab).sum()), 1e-6)
        def f(p): q = p - a; h = np.clip((q @ ab) / L2, 0, 1); return ln(q - h[..., None] * ab) - (ra + (rb - ra) * h)
        return s.add(f, m)
    def path(s, pts, rs, m):
        for i in range(len(pts) - 1): s.limb(pts[i], pts[i+1], rs[i], rs[i+1], m)
        return s
    def box(s, c, h, m, r=.6, rot=None):
        h = V(*h) - r; L = s._loc(c, rot)
        def f(p): q = np.abs(L(p)) - h; return ln(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
        return s.add(f, m)
    def cyl(s, c, r, h, m, r2=None, rot=None, rd=.4):
        """upright cylinder or cone frustum centred on c; h = half height, r at the bottom, r2 at the top"""
        r2 = r if r2 is None else r2; L = s._loc(c, rot)
        def f(p): q = L(p); rr = np.hypot(q[..., 0], q[..., 1]); k = np.clip((q[..., 2] + h) / (2 * h), 0, 1); a = (rr - (r + (r2 - r) * k)) * (1 / np.hypot(1, (r - r2) / (2 * h))) + rd; b = np.abs(q[..., 2]) - h + rd; return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - rd
        return s.add(f, m)
    def ring(s, c, R, r, m, rot=None):
        L = s._loc(c, rot)
        def f(p): q = L(p); return np.hypot(np.hypot(q[..., 0], q[..., 1]) - R, q[..., 2]) - r
        return s.add(f, m)
    def cloth(s, c, prof, m, folds=7, amp=.12, ph=0, sq=1., hem=0, cut=None, tw=0):
        """a robe: prof = [(z, radius), ...] from top to bottom; folds deepen downwards; hem = raggedness; sq squashes front to back"""
        c = V(*c); zs = np.array([a for a, _ in prof][::-1], F); rs = np.array([b for _, b in prof][::-1], F); zt, zb = zs[-1], zs[0]
        def f(p):
            q = p - c; z = q[..., 2]; th = np.arctan2(q[..., 0], q[..., 1] / sq); k = np.clip((zt - z) / (zt - zb), 0, 1)
            R = np.interp(z, zs, rs) * (1 + amp * k * np.sin(folds * th + ph + tw * k)); rr = np.hypot(q[..., 0], q[..., 1] / sq)
            bot = zb + hem * (.5 + .5 * np.sin(folds * 1.7 * th + ph * 1.3 + 1)) if hem else zb
            d = np.maximum(np.maximum((rr - R) * .75 * min(1, sq), z - zt), bot - z)
            if cut is not None: d = np.maximum(d, cut(q, th, z))
            return d
        return s.add(f, m)
def shade_idx(n, L): return np.where(n @ L > .62, 0, np.where(n @ L > -.05, 1, 2))
def render(model, w, h, px, py, yaw=0., tilt=.5, line=True, zoom=1., bias=(.62, -.05), light=(-.5, .52, .7)):
    """px, py: where the model's origin lands in the image. tilt in radians (0 = side on)."""
    ct, st = np.cos(tilt), np.sin(tilt); cy, sy = np.cos(yaw), np.sin(yaw)
    X, Y = np.meshgrid((np.arange(w) + .5 - px) / zoom, (np.arange(h) + .5 - py) / zoom); X = X.astype(F).ravel(); Y = Y.astype(F).ravel()
    # screen basis in view space: right (1,0,0), toward viewer d; world view axes: x right, y toward the viewer on the ground, z up
    up = V(0, -st, ct); fw = V(0, ct, st); far = 170.
    o = X[:, None] * V(1, 0, 0) - Y[:, None] * up + fw * far
    def w2m(v): # view (yawed) -> model. model +y (forward) points to screen (sin yaw, cos yaw)
        return np.stack([v[..., 0] * cy - v[..., 1] * sy, v[..., 0] * sy + v[..., 1] * cy, v[..., 2]], -1)
    # model x axis: for yaw 0 (facing the viewer) the model's +x is screen right
    O, D = w2m(o), w2m(-fw)
    N = len(X); t = np.zeros(N, F) + far - 95; idx = np.arange(N); hit = np.full(N, -1)
    for it in range(80):
        p = O[idx] + t[idx][:, None] * D; d = np.full(len(idx), 1e9, F); k = np.zeros(len(idx), int)
        for i, (f, _) in enumerate(model.p): q = f(p); b = q < d; d = np.where(b, q, d); k[b] = i
        got = d < .06; hit[idx[got]] = k[got]; t[idx] += np.maximum(d, .04) * .9
        idx = idx[~got & (t[idx] < far + 95)]
        if not len(idx): break
    H = hit >= 0; out = np.zeros((N, 4), F); ii = np.nonzero(H)[0]
    if len(ii):
        P = O[ii] + t[ii][:, None] * D; e = .35; n = np.zeros((len(ii), 3), F); kk = hit[ii]
        for i in np.unique(kk):
            s = kk == i; f = model.p[i][0]; q = P[s]
            n[s] = np.stack([f(q + V(*(e if a == b else 0 for b in range(3)))) - f(q - V(*(e if a == b else 0 for b in range(3)))) for a in range(3)], -1)
        n /= np.maximum(ln(n), 1e-6)[:, None]; L = V(*light); L /= np.sqrt((L * L).sum()); l = n @ w2m(L)
        for i in np.unique(kk):
            s = kk == i; m = model.p[i][1]; li = l[s]
            if m.glow: li = n[s] @ w2m(V(0, ct, st)); c = m.c[np.where(li > .75, 0, np.where(li > .3, 1, 2))]
            else: c = m.c[np.where(li > bias[0], 0, np.where(li > bias[1], 1, 2))]
            if m.tex: c = m.tex(P[s], c, m, li)
            if m.spec is not None: c = np.where((li > .93)[:, None], m.spec, c)
            out[ii[s], :3] = c
        out[ii, 3] = 255
    T = np.where(H, t, 1e4).reshape(h, w); hh = hit.reshape(h, w); img = out.reshape(h, w, 4)
    lines = np.zeros((len(model.p) + 1, 3), F); gl = np.zeros(len(model.p) + 1, bool)
    for i, (_, m) in enumerate(model.p): lines[i] = m.line; gl[i] = m.glow
    if line:
        res = img.copy(); solid = hh >= 0
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): # inner edges: whatever sits behind gets a dark pixel
            T2 = np.roll(T, (dy, dx), (0, 1)); h2 = np.roll(hh, (dy, dx), (0, 1)); e = solid & (h2 >= 0) & (T - T2 > 3.2) & ~gl[hh]
            res[e, :3] = img[e, :3] * .5 + lines[hh[e]] * .5
        nb = np.zeros_like(solid); col = np.zeros((h, w, 3), F)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            s2 = np.roll(solid, (dy, dx), (0, 1)).copy(); h2 = np.roll(hh, (dy, dx), (0, 1))
            if dy == 1: s2[0] = 0
            if dy == -1: s2[-1] = 0
            if dx == 1: s2[:, 0] = 0
            if dx == -1: s2[:, -1] = 0
            e = ~solid & s2; col[e] = lines[h2[e]]; nb |= e
        res[nb, :3] = col[nb]; res[nb, 3] = 255; img = res
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), 'RGBA')
def sheet(frames, fw, fh, px, py, rows=8, **k):
    """frames: list of model builders"""
    im = Image.new('RGBA', (fw * len(frames), fh * rows))
    for c, b in enumerate(frames):
        m = b()
        for r in range(rows): im.paste(render(m, fw, fh, px, py, yaw=r * np.pi / 4, **k), (c * fw, r * fh))
    return im
