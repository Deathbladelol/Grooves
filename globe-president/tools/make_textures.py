"""Generate the Earth textures for Globe President.

Coastlines come from the `global-land-mask` package (real 1 km land data);
colours, clouds and city lights are procedural.

    pip install global-land-mask numpy pillow scipy
    python3 tools/make_textures.py
"""
import json
import os

import numpy as np
from PIL import Image
from scipy import ndimage
from global_land_mask import globe

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ASSETS = os.path.join(ROOT, "assets")
F = np.float32


def grid(w, h):
    lon = (np.arange(w, dtype=F) + 0.5) / w * 360 - 180
    lat = 90 - (np.arange(h, dtype=F) + 0.5) / h * 180
    return np.meshgrid(lon, lat)


def unit(lond, latd):
    la, lo = np.radians(latd), np.radians(lond)
    return np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], -1).astype(F)


def noise(P, octaves, base, seed, dirs=6):
    """Seamless fractal noise on the sphere (sum of random plane waves)."""
    g = np.random.default_rng(seed)
    out = np.zeros(P.shape[:2], F)
    amp, f, tot = 1.0, base, 0.0
    for _ in range(octaves):
        acc = np.zeros(P.shape[:2], F)
        for _ in range(dirs):
            d = g.normal(size=3).astype(F)
            d /= np.linalg.norm(d)
            acc += np.sin(F(f * np.pi) * (P @ d) + F(g.uniform(0, 6.3)))
        out += F(amp) * acc / dirs
        tot += amp
        amp *= 0.55
        f *= 2.03
    return out / F(tot)


def ss(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(c1, c2, t):
    return c1 * (1 - t[..., None]) + c2 * t[..., None]


def col(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], F)


def blob(lond, latd, lat0, lon0, rlat, rlon):
    dlon = (lond - lon0 + 180) % 360 - 180
    return np.exp(-((latd - lat0) / rlat) ** 2 - (dlon / rlon) ** 2)


def save(arr, name, size=None, q=88):
    im = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))
    if size:
        im = im.resize(size, Image.LANCZOS)
    im.save(os.path.join(ASSETS, name), quality=q, optimize=True, progressive=True)
    print("wrote", name, im.size)


def land_mask(w, h):
    lond, latd = grid(w, h)
    return globe.is_land(latd, lond), lond, latd


# ---------------------------------------------------------------- day
def make_day(W=4096, H=2048):
    land, lond, latd = land_mask(W, H)
    P = unit(lond, latd)
    n1 = noise(P, 6, 3, 1)
    n2 = noise(P, 5, 9, 2)
    n3 = noise(P, 4, 48, 3)

    deserts = [  # lat, lon, rlat, rlon, strength
        (23, 8, 9, 26, 1.2), (27, 30, 7, 8, 1.0), (23, 47, 8, 10, 1.1), (29, 60, 5, 10, .9),
        (27, 71, 4, 5, .7), (41, 92, 5, 22, .9), (44, 62, 5, 10, .6), (-25, 132, 8, 15, 1.1),
        (-24, 20, 5, 6, .8), (-23, -69, 7, 2.5, 1.0), (32, -112, 7, 8, .9), (40, -116, 4, 5, .6),
        (-42, -68, 6, 4, .6), (16, 44, 3, 5, .6), (8, 45, 4, 5, .6), (36, 55, 3, 6, .6),
    ]
    arid = sum(s * blob(lond, latd, a, b, c, d) for a, b, c, d, s in deserts)
    wet = np.exp(-(latd / 11) ** 2) + 0.5 * blob(lond, latd, 25, 90, 8, 18) + 0.4 * blob(lond, latd, 33, -85, 8, 12) \
        + 0.4 * blob(lond, latd, 50, 10, 8, 20) + 0.4 * blob(lond, latd, -25, 150, 6, 6) + 0.3 * blob(lond, latd, 30, 115, 8, 10)
    moist = 0.55 - 0.9 * arid + 0.45 * wet + 0.35 * n1 + 0.15 * noise(P, 4, 20, 4)
    moist = np.clip(moist, -0.3, 1.3)

    lc = mix(col("#cdb085"), col("#a68e60"), ss(0.0, 0.35, moist))
    lc = mix(lc, col("#7f8a51"), ss(0.35, 0.6, moist))
    lc = mix(lc, col("#465f34"), ss(0.6, 0.9, moist))
    lc = mix(lc, col("#2d4a26"), ss(0.85, 1.15, moist) * ss(26, 12, np.abs(latd)))
    alat = np.abs(latd)
    lc = mix(lc, col("#455033"), ss(48, 56, latd) * 0.85)
    lc = mix(lc, col("#7d7a60"), ss(60, 68, latd + 3 * n2))
    # mountains
    mts = [(32, 86, 5, 14), (35, 75, 3, 5), (-20, -68, 14, 2.2), (-38, -71, 10, 1.6), (42, -112, 12, 4),
           (46, 9, 1.5, 4), (43, 44, 1.2, 4), (6, 38, 4, 3)]
    mtn = np.clip(sum(blob(lond, latd, *m) for m in mts), 0, 1)
    lc = mix(lc, col("#6e6050"), np.clip(mtn * (0.55 + 0.5 * n2), 0, 0.8))
    lc = mix(lc, col("#e8ecef"), np.clip(mtn * ss(0.25, 0.6, n3 + 0.3 * n2) * ss(20, 30, alat + 6 * mtn), 0, 0.8))
    # ice
    ice = np.clip(ss(-62, -66, latd) + ss(72, 78, latd + 4 * n2) + blob(lond, latd, 73, -40, 10, 22) * ss(59, 62, latd), 0, 1)
    lc = mix(lc, col("#eef2f6") * (0.92 + 0.08 * n3[..., None]), ice)
    lc = lc * (0.84 + 0.2 * n2 + 0.12 * n3)[..., None]

    # ocean
    dist = ndimage.distance_transform_edt(~land).astype(F) * (360 / W)  # degrees at equator
    dist = dist * np.maximum(np.cos(np.radians(latd)), 0.2)
    oc = mix(col("#06204c"), col("#0f3b78"), np.clip(0.5 + 0.6 * noise(P, 4, 4, 5), 0, 1))
    oc = mix(oc, col("#0a2a52"), ss(40, 70, alat) * 0.6)
    shelf = ss(1.6, 0, dist)
    warm = ss(32, 15, alat)
    oc = mix(oc, col("#1c6f93"), np.clip(shelf * (0.15 + 0.45 * warm), 0, 0.6))
    oc = mix(oc, col("#3cbcc0"), np.clip(ss(0.45, 0, dist) * warm * 0.45, 0, 0.45))
    seaice = ss(76, 82, latd + 4 * n2) + ss(-66, -70, latd)
    oc = mix(oc, col("#dfe6ec"), np.clip(seaice, 0, 0.9))

    day = np.where(land[..., None], lc, oc)
    save(day, "earth_day_8k.jpg" if W >= 8192 else "earth_day.jpg", q=86)
    if W >= 8192:
        return
    # small land mask for the game (place names, time zones)
    Image.fromarray((land_mask(1440, 720)[0] * 255).astype(np.uint8)).save(os.path.join(ASSETS, "land.png"), optimize=True)
    print("wrote land.png")


# ---------------------------------------------------------------- night lights
def make_night(W=4096, H=2048):
    land, lond, latd = land_mask(W, H)
    cities = json.load(open(os.path.join(ROOT, "cities.json")))
    lights = np.zeros((H, W), F)
    for _name, _c, la, lo, _tz, pop in cities:
        r = 0.08 + 0.09 * np.sqrt(pop)
        lights += F(min(1.0, 0.5 + 0.15 * np.sqrt(pop))) * blob(lond, latd, la, lo, r, r / max(np.cos(np.radians(la)), 0.3))
    regions = [  # dense regions of towns
        (50, 8, 8, 14, .7), (45, 15, 6, 12, .4), (54, 30, 6, 14, .35), (25, 80, 8, 10, .8), (34, 115, 8, 9, .8),
        (24, 112, 4, 6, .6), (36, 137, 3, 5, .7), (37, -85, 7, 14, .7), (42, -78, 4, 8, .5), (33, -97, 5, 6, .4),
        (36, -120, 4, 4, .4), (19, -99, 3, 4, .5), (-23, -46, 4, 6, .5), (30, 31, 5, 1.2, .7), (-7, 110, 1.6, 5, .7),
        (8, 6, 4, 6, .4), (40, 30, 5, 10, .35), (31, 72, 4, 6, .5), (-33, 151, 3, 2, .3), (55, 37, 4, 8, .3),
        (24, 90, 3, 3, .6), (13, 101, 3, 3, .4), (14, 122, 3, 2, .3), (37, 127, 1.5, 2, .6),
    ]
    dens = sum(s * blob(lond, latd, *r) for *r, s in regions)
    # scatter thousands of small towns, denser where people live
    g = np.random.default_rng(42)
    prob = ((dens + 0.006 * (np.abs(latd) < 60)) * land).ravel().astype(np.float64)
    prob /= prob.sum()
    idx = g.choice(prob.size, size=30000, p=prob)
    towns = np.zeros(H * W, F)
    np.add.at(towns, idx, g.uniform(0.3, 1.0, idx.size).astype(F))
    towns = towns.reshape(H, W)
    towns = ndimage.gaussian_filter(towns, 0.7) * 1.6
    glow = ndimage.gaussian_filter(towns, 5) * 1.5
    lights = (lights + towns + glow) * land
    lights = np.clip(lights, 0, 1.2)
    rgb = np.stack([lights * 1.0, lights * 0.72, lights * 0.38], -1)
    rgb = rgb + np.clip(lights - 0.8, 0, 1)[..., None] * np.array([0, .25, .45], F)
    save(rgb, "earth_night.jpg", q=86)


# ---------------------------------------------------------------- clouds
def make_clouds(W=4096, H=2048):
    lond, latd = grid(W, H)
    P = unit(lond, latd)
    warp = P + 0.25 * np.stack([noise(P, 3, 3, 11), noise(P, 3, 3, 12), noise(P, 3, 3, 13)], -1)
    warp /= np.linalg.norm(warp, axis=-1, keepdims=True)
    cn = noise(warp, 7, 5, 21)
    streak = noise(warp * np.array([1, 1, 3], F), 5, 10, 22)
    alat = np.abs(latd)
    cover = 0.5 * cn + 0.25 * streak
    cover += 0.28 * np.exp(-((latd - 6) / 6) ** 2)
    cover += 0.28 * ss(35, 58, alat) - 0.1 * ss(75, 88, alat)
    cover -= 0.28 * ss(12, 25, alat) * ss(35, 25, alat)
    deserts = [(23, 8, 9, 26), (23, 47, 8, 10), (-25, 132, 8, 15), (32, -112, 7, 8), (-24, 20, 5, 6)]
    cover -= 0.3 * sum(blob(lond, latd, *d) for d in deserts)
    c = ss(0.08, 0.42, cover)
    c = c * (0.85 + 0.15 * noise(P, 3, 80, 23))
    save(np.stack([c, c, c], -1), "earth_clouds.jpg", q=84)


if __name__ == "__main__":
    os.makedirs(ASSETS, exist_ok=True)
    make_day()
    make_day(8192, 4096)
    make_night()
    make_clouds()
