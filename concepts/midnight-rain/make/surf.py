"""Packs the scanned surfaces the game needs. python3 surf.py  (PH=.. set) -> ../tex/wall_c, wall_n, road_*, pave_*, water.webp"""
import os, numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); PH = os.environ['PH'] + '/t/'; OUT = D + '/../tex/'
def im(n, k, z): return Image.open(f'{PH}{n}/{k}.jpg').convert('RGB').resize((z, z), Image.LANCZOS)
W = [('rectangular_facade_tiles', 1.25), ('long_white_tiles', 1.0), ('concrete_wall_008', 1.25), ('grey_plaster_02', 1.25), ('concrete_panels', 1.25), ('square_tiled_wall', 1.25)]; Z = 512
c, n = Image.new('RGB', (Z * 3, Z * 2)), Image.new('RGB', (Z * 3, Z * 2))
for i, (k, b) in enumerate(W):
    at = (i % 3 * Z, i // 3 * Z); a = np.asarray(im(k, 'Diffuse', Z)).astype(float) / 255; a = np.clip((a ** 2.2 * b) ** (1 / 2.2), 0, 1); c.paste(Image.fromarray((a * 255).astype(np.uint8)), at); m = np.asarray(im(k, 'nor_gl', Z)).copy(); m[..., 2] = np.asarray(im(k, 'Rough', Z))[..., 0]; n.paste(Image.fromarray(m), at)
c.save(OUT + 'wall_c.webp', quality=86, method=6); n.save(OUT + 'wall_n.webp', quality=88, method=6)
def pair(k, name, z, b=1):
    a = np.asarray(im(k, 'Diffuse', z)).astype(float) / 255; Image.fromarray((np.clip((a ** 2.2 * b) ** (1 / 2.2), 0, 1) * 255).astype(np.uint8)).save(f'{OUT}{name}_c.webp', quality=86, method=6); m = np.asarray(im(k, 'nor_gl', z)).copy(); m[..., 2] = np.asarray(im(k, 'Displacement', z))[..., 0]; Image.fromarray(m).save(f'{OUT}{name}_n.webp', quality=88, method=6)
pair('asphalt_02', 'road', 1024); pair('concrete_pavement', 'pave', 1024)
# worn paint, puddles and drying patches: r puddles, g wear, b tyre lines (tiles every 32 m)
r = np.random.default_rng(3); z = 1024; f = np.fft.fftfreq(z)[:, None] ** 2 + np.fft.fftfreq(z)[None] ** 2
def noise(lo, hi, p=1.0): k = np.sqrt(f) * z; s = np.where((k > lo) & (k < hi), 1 / np.maximum(k, 1) ** p, 0); a = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((z, z))) * s)); a = (a - a.mean()) / a.std(); return a
sg = lambda x: 1 / (1 + np.exp(-x)); pud = sg(noise(1.5, 60, 1.6) * 2.2); wear = sg(noise(12, 400, .9) * 1.6); drift = sg(noise(2, 200, 1.2) * 1.7); Image.fromarray((np.stack([pud, wear, drift], -1) * 255).astype(np.uint8)).save(OUT + 'wet.webp', quality=90, method=6)
g = Image.open(os.environ['WORK'] + '/signs.png').convert('RGB'); g.resize((3072, 2304), Image.LANCZOS).save(OUT + 'signs.webp', quality=88, method=6); print({f: os.path.getsize(OUT + f) // 1024 for f in sorted(os.listdir(OUT))})
