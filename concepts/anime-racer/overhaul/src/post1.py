"""./bp.sh post1.py IN.exr OUT.png: haze by distance, glow round lights, rain, then the film look"""
import sys, numpy as np, bpy, OpenEXR
from scipy.ndimage import gaussian_filter as G, zoom, map_coordinates
a, out = sys.argv[1:3]; K = {(p.name() or '') + '|' + k: v.pixels for p in OpenEXR.File(a).parts for k, v in p.channels.items()}; c = next(v for k, v in K.items() if 'Combined' in k and v.ndim == 3)[..., :3].astype(np.float32); z = next(v for k, v in K.items() if 'Depth' in k); z = (z[..., 0] if z.ndim == 3 else z).astype(np.float32); H, W = z.shape; S = H / 1080
def B(x, r): f = max(1, int(r / 4)); y = np.stack([G(x[::f, ::f, i], r / f) for i in range(3)], -1); return np.stack([zoom(y[..., i], (H / y.shape[0], W / y.shape[1]), order=1) for i in range(3)], -1)[:H, :W]
yy = np.linspace(1, 0, H)[:, None]; f = 1 - np.exp(-np.clip(z - 6, 0, 260) / 95); f = f * np.where(z > 1e4, .55 * np.exp(-np.clip(yy - .45, 0, 1) * 3.2), 1); fog = np.array([.020, .030, .052]) + np.array([.055, .032, .014]) * np.exp(-((yy - .50) / .13) ** 2)[..., None]
c = c * (1 - f[..., None] * .86) + fog * f[..., None]
br = np.clip(c - .55, 0, 6) * np.array([.62, 1, 1.05]); gl = B(br, 5 * S) * .30 + B(br, 22 * S) * .22 + B(br, 80 * S) * .30 + B(br * (.35 + f[..., None] * 2.2), 170 * S) * .55; c = c + gl
# rain: thin streaks lit by what is behind them
R = np.random.default_rng(3); lum = B(c, 34 * S).mean(-1); r = np.zeros((H, W), np.float32)
for n, L, w, o in ((1500, 30, .55, .22), (420, 62, .8, .30), (46, 120, 1.7, .22)):
    lay = np.zeros((H, W), np.float32); xs = R.uniform(0, W, n); ys = R.uniform(-L * S, H, n); k = R.uniform(.3, 1, n)
    for x, y, q in zip(xs, ys, k):
        t = np.arange(0, L * S * (.6 + q)); X = (x + (x / W - .5) * t * .28 + t * .05).astype(int); Y = (y + t).astype(int); ok = (X >= 0) & (X < W) & (Y >= 0) & (Y < H); lay[Y[ok], X[ok]] = q
    r += G(lay, w * max(S, .5)) * o * w * 2.2
c = c + (r * (lum * .9 + .012))[..., None] * np.array([.85, .95, 1.1])
# lens: slight colour split at the edge, darker corners, grain
Y, X = np.mgrid[0:H, 0:W].astype(np.float32); u, v = (X - W / 2) / W, (Y - H / 2) / W; q = u * u + v * v
for i, s in ((0, 1.0016), (2, .9984)): c[..., i] = map_coordinates(c[..., i], [(Y - H / 2) * (1 + (s - 1) * q * 5) + H / 2, (X - W / 2) * (1 + (s - 1) * q * 5) + W / 2], order=1, mode='nearest')
c *= (1 - q * 1.15)[..., None]; c *= 1 + R.normal(0, .035, (H, W, 1)) ; s = bpy.context.scene; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = float(sys.argv[3]) if len(sys.argv) > 3 else .75; s.render.image_settings.file_format = 'PNG'
im = bpy.data.images.new('o', W, H, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'; p = np.ones((H, W, 4), np.float32); p[..., :3] = np.clip(c, 0, None)[::-1]; im.pixels.foreach_set(p.ravel()); im.save_render(out, scene=s); print('post', out)
