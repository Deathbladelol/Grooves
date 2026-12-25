"""./bp.sh post2.py IN.exr OUT.png [raw]: air by distance, then brush strokes that follow the shapes"""
import sys, numpy as np, scipy.fft as F; from exr import load; from scipy.ndimage import gaussian_filter as G, map_coordinates, zoom; from PIL import Image
c, z, ix, K = load(sys.argv[1]); H, W = z.shape; S = H / 1080; lin = lambda h: np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); sky = z > 1e5
f = np.where(sky, 0, 1 - np.exp(-np.clip(z - 25, 0, 9000) / 900)); f = np.where(z > 4000, np.minimum(f, .30), np.minimum(f, .55)); air = lin('#9fd3ee') * 1.02; warm = lin('#fff0cf'); k = np.clip(xx / W * 1.1 - .25, 0, 1)[..., None] * .35; c = c * (1 - f[..., None]) + (air * (1 - k) + warm * k) * f[..., None]
# light spilling over bright edges
br = np.clip(c - .85, 0, 3); q = max(1, int(6 * S)); 
def B(x, r): y = np.stack([G(x[::q, ::q, i], r / q) for i in range(3)], -1); return np.stack([map_coordinates(y[..., i], [yy / q, xx / q], order=1, mode='nearest') for i in range(3)], -1)
c = c + B(br, 26 * S) * .28 + B(br, 110 * S) * .16
# colour: open shade that leans blue, warm lights, no black
c = c * 1.05; l = c @ np.array([.25, .6, .15]); c = c + (lin('#3a5fae') * .10) * np.exp(-l / .10)[..., None]; c = c * (1 + np.array([.07, .01, -.08]) * np.clip(l - .25, 0, 1)[..., None]); t = 1 - np.exp(-c * 1.45); t = t / (1 - math.exp(-1.45 * 1.6)) if 0 else t / .93; p = np.clip(t, 0, 1) ** (1 / 2.05); g = p.mean(-1, keepdims=True); p = np.clip(g + (p - g) * 1.22, 0, 1); p = p + (p - .5) * .16 * (1 - np.abs(p * 2 - 1))
if len(sys.argv) > 3: Image.fromarray((p * 255).astype(np.uint8)).save(sys.argv[2]); sys.exit()
# which way the shapes run
L = G(p.mean(-1), 1.2 * S); gx, gy = np.gradient(L)[1], np.gradient(L)[0]; s = 5 * S; a, b, d = G(gx * gx, s), G(gx * gy, s), G(gy * gy, s); th = .5 * np.arctan2(2 * b, a - d) + np.pi / 2; an = np.sqrt((a - d) ** 2 + 4 * b * b) / (a + d + 1e-7)
def kuwahara(p, R, ecc, no=6, ns=8, sharp=9):
    P = int(R * ecc) + 3; q = np.pad(p, ((P, P), (P, P), (0, 0)), 'edge'); h, w = q.shape[:2]; fh, fw = F.next_fast_len(h, True), F.next_fast_len(w, True); ff = [F.rfft2(q[..., i], (fh, fw), workers=4) for i in range(3)]; f2 = F.rfft2((q ** 2).sum(-1), (fh, fw), workers=4); out = np.zeros_like(p); wt = np.zeros(p.shape[:2]); Y, X = np.mgrid[-P:P + 1, -P:P + 1]
    for o in range(no):
        t = o * np.pi / no; u = (X * np.cos(t) + Y * np.sin(t)) / ecc; v = (-X * np.sin(t) + Y * np.cos(t)) * ecc ** .5; r = np.hypot(u, v) / R; ang = np.arctan2(v, u); num = 0; den = 0
        for i in range(ns):
            da = np.angle(np.exp(1j * (ang - i * 2 * np.pi / ns))); w_ = np.exp(-(da / (np.pi / ns * 1.1)) ** 2) * np.exp(-r * r * 1.8) * (r < 1.15); w_ = w_ + .04 * np.exp(-r * r * 10); w_ /= w_.sum(); k = np.zeros((fh, fw)); k[:2 * P + 1, :2 * P + 1] = w_[::-1, ::-1]; k = np.roll(k, (-P, -P), (0, 1)); fk = F.rfft2(k, workers=4); g = lambda A: F.irfft2(A * fk, (fh, fw), workers=4)[P:P + p.shape[0], P:P + p.shape[1]]
            m = np.stack([g(A) for A in ff], -1); var = np.clip(g(f2) - (m ** 2).sum(-1), 0, 1); a = 1 / (1e-3 + (var * 40) ** (sharp / 4) + var * .3); num = num + m * a[..., None]; den = den + a
        d = np.abs(np.angle(np.exp(2j * (th - t)))) / 2; k = np.clip(1 - d / (np.pi / no), 0, 1); out += (num / den[..., None]) * k[..., None]; wt += k
    return out / wt[..., None]
big = kuwahara(p, 11 * S, 1.6); mid = kuwahara(p, 6 * S, 1.5); fine = kuwahara(p, 3.0 * S, 1.3)
def m(x): return np.clip(G(x.astype(np.float32), 1.5 * S), 0, 1)[..., None]
car = m(ix > .5) if ix is not None else 0; far = np.clip((z - 60) / 260, 0, 1)[..., None]; near = np.clip((z - 9) / 26, 0, 1)[..., None]; o = mid * (1 - near) + big * near; o = o * (1 - far * .55) + mid * far * .55; o = np.where(sky[..., None] | (z > 4000)[..., None], big, o); o = o * (1 - car) + (fine * .62 + p * .38) * car
# bristles: grain pulled along each stroke
r = np.random.default_rng(1); n = G(r.normal(size=(H, W)), .8 * S); n /= n.std(); acc = np.zeros((H, W)); X, Y = xx.copy(), yy.copy()
for sg in (1, -1):
    X, Y = xx.copy(), yy.copy()
    for i in range(12): v = map_coordinates(th, [Y, X], order=0, mode='nearest'); X += sg * np.cos(v) * 1.3 * S; Y += sg * np.sin(v) * 1.3 * S; acc += map_coordinates(n, [Y, X], order=1, mode='nearest')
acc /= acc.std(); gy, gx = np.gradient(acc); br = (gx * .7 - gy * .7); br /= br.std(); k = (1 - car[..., 0] * .85) * .012 * np.where(sky | (z > 4000), .35, 1); o = o * (1 + (br * k)[..., None]) + (acc * k * .5)[..., None]
pap = G(r.normal(size=(H, W)), .7); o = o * (1 + .012 * (pap / pap.std())[..., None]); q = ((xx - W / 2) ** 2 + (yy - H / 2) ** 2) / (W * W); o *= (1 - q * .35)[..., None]; Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8)).save(sys.argv[2]); print('painted', sys.argv[2])
