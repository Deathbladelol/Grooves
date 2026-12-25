# After people.py: eyebrows get only about 40 by 8 dots of the picture, so single hairs turn into black specks.
# This joins them into one soft shape. Start from textures fresh out of people.py: python3 -I make/brows.py
import json, base64, os, numpy as np
from PIL import Image
R = os.path.dirname(os.path.abspath(__file__)) + '/../'; HAIR = dict(mika='#4a1a12', kaz='#1a1411', toma='#1c120d', crowe='#77757a', hale='#3d2c1f', ox='#120c0a', f2='#5c3d24', m2='#46301f')
SCALP = dict(mika='#6a1e1c')
def islands(w):
    d = json.load(open(R + f'data/man_{w}.json'))['lods'][0]; f = lambda k, t: np.frombuffer(base64.b64decode(d[k]), t); P = f('p', '<i2').reshape(-1, 4); U = f('u', '<u2').reshape(-1, 2) / 65535; I = f('i', '<u2').reshape(-1, 3)
    key = np.unique(np.c_[P[:, :3], np.round(U * 4000)], axis=0, return_inverse=True)[1].ravel(); c = np.arange(key.max() + 1); T = key[I]
    while True:
        lo = c[T].min(1); n = c.copy(); [np.minimum.at(n, T[:, j], lo) for j in range(3)]
        if (n == c).all(): break
        c = n
    c = c[key]; out = []
    for k in np.unique(c[I[:, 0]]):
        t = c[I[:, 0]] == k; v = np.unique(I[t]); p = P[v, :3] / 10000; a, b = p.min(0), p.max(0)
        out.append((t.sum(), a, b, U[I[t]], P[v[0], 3]))
    return out
def pair(L):
    # two shapes, one each side of the nose, low and wide, that mirror each other; hair that does the same sits higher
    best = [(a[1][1], a, b) for a in L for b in L if a[0] > 7 and .034 < a[2][0] - a[1][0] < .068 and a[2][1] - a[1][1] < .03 and a[2][0] < 0 and abs(a[1][0] + b[2][0]) < .002 and abs(a[2][0] + b[1][0]) < .002 and abs(a[1][1] - b[1][1]) < .002 and a[1][2] > .09]
    return min(best, key=lambda x: x[0])[1:] if best else ()
def blur(a, s, ax): r = int(3 * s + 1); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum(); return np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode='edge'), k, 'valid'), ax, a)
for f in sorted(os.listdir(R + 'tex')):
    if not (f.startswith('man_') and f.endswith('_a.webp')): continue
    w = f[4:-7]; im = np.array(Image.open(R + 'tex/' + f).convert('RGBA')).astype(np.float32); S = im.shape[0]; L = islands(w); q = [x[:4] for x in pair([x for x in L if x[4] == 4])]; print(w, len(q), end=' ')
    for n, a, b, uv in q:
        x0, y0 = np.floor(uv.reshape(-1, 2).min(0) * S).astype(int) - 1; x1, y1 = np.ceil(uv.reshape(-1, 2).max(0) * S).astype(int) + 1; x0, y0 = max(x0, 0), max(y0, 0); c = im[y0:y1, x0:x1].copy(); al = c[..., 3] / 255; long = 1 if x1 - x0 > y1 - y0 else 0
        m = np.zeros((y1 - y0, x1 - x0), bool); gy, gx = np.mgrid[y0:y1, x0:x1] + .5   # dots inside the shape or right beside it
        for t in uv * S:
            e = [(t[(i + 1) % 3] - t[i]) for i in range(3)]; s = [e[i][0] * (gy - t[i][1]) - e[i][1] * (gx - t[i][0]) for i in range(3)]; z = 1.2 * max(np.hypot(*v) for v in e); s = np.array(s); m |= (s > -z).all(0) | (s < z).all(0)
        g = blur(blur(np.where(m, al, 0), 2.4, long), .75, 1 - long); g = np.clip(g * 1.55, 0, .86); h = HAIR.get(w, '#1d1512'); col = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32); print(x1 - x0, y1 - y0, round(float(al[m].mean()), 2), round(float(g[m].max()), 2), end=' | ')
        c[..., 3] = np.where(m, g * 255, c[..., 3]); c[..., :3] = np.where(m[..., None], col, c[..., :3]); im[y0:y1, x0:x1] = c
    if w in SCALP:   # the scalp shows a little through the parting: give it the colour of the hair
        uv = max((x for x in L if x[4] == 0 and x[2][1] > 1.6), key=lambda x: x[0])[3].reshape(-1, 2) * S; x0, y0 = np.floor(uv.min(0)).astype(int); x1, y1 = np.ceil(uv.max(0)).astype(int); c = im[y0:y1, x0:x1]; k = np.clip((150 - c[..., 0]) / 40, 0, 1)[..., None]; h = SCALP[w]; c[..., :3] = c[..., :3] * (1 - k) + k * np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) * (.6 + .4 * c[..., :1] / 110)
    Image.fromarray(np.clip(im + .5, 0, 255).astype(np.uint8), 'RGBA').save(R + 'tex/' + f, quality=88, method=6, exact=True, alpha_quality=90); print()
