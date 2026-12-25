"""A raised city expressway for the comic look. The road runs to -y and then bends left."""
from lib import *; import street, mount
def make(seed=2, night=False):
    R = random.Random(seed); X = street.make(False, y0=-5000, y1=-5080, cross=0, deck=0); MOD, sign = X['MOD'], X['sign']
    for o in list(bpy.context.scene.objects): bpy.data.objects.remove(o)
    def cl(m, k): m.pass_index = k; return m
    RD, LN, CON, MET, WHT, BLK = cl(flat('Road', '#8d918c', .8), 1), cl(flat('Lines', '#ffffff', .8), 2), cl(flat('Deck', '#d2cec2', .8), 5), flat('Met', '#7d8184', .6), flat('Wht', '#f4f2ea', .6), flat('Blk', '#111111', .6); WALLS = [flat('Wa' + str(i), c, .9) for i, c in enumerate(('#d9d3c4', '#b8b2a4', '#efe9da', '#9a968c', '#c9b9a0', '#7f7c76'))]; LAMP = flat('Lamp', '#ffffff', .5)
    # road line: straight, then left on a wide bend, rising
    ds = .5; S = np.arange(-60, 420, ds); k = np.where(S < 46, 0, np.where(S < 190, -1 / 150, 0)); ph = np.cumsum(k) * ds; i0 = np.argmin(abs(S)); ph -= ph[i0]; px = np.cumsum(-np.sin(ph)) * ds; py = np.cumsum(-np.cos(ph)) * ds; px -= px[i0]; py -= py[i0]; pz = np.where(S > 20, (np.clip(S, 20, 400) - 20) ** 2 * .00012, 0)
    def at(s, d, h=0): p = np.interp(s, S, ph); return (float(np.interp(s, S, px) + d * np.cos(p)), float(np.interp(s, S, py) - d * np.sin(p)), float(np.interp(s, S, pz) + h))
    def strip(name, prof, mat, a=-60, b=400, step=2.0):
        s = np.arange(a, b, step); V = np.array([[at(q, d, h) for d, h in prof] for q in s]); return put(mount.grid(name, V[..., 0], V[..., 1], V[..., 2], mat, False))
    strip('road', [(-5.6, 0), (5.6, 0)], RD)
    for d in (-4.9, 4.9): strip('line', [(d - .08, .012), (d + .08, .012)], LN)
    B = Build()
    for q in np.arange(-56, 380, 12):
        for d in (-1.65, 1.65): B.quad(at(q, d - .07, .012), at(q, d + .07, .012), at(q + 6, d + .07, .012), at(q + 6, d - .07, .012), LN)
    for q in np.arange(-50, 380, 25): B.quad(at(q, -5.4, .008), at(q, 5.4, .008), at(q + .16, 5.4, .008), at(q + .16, -5.4, .008), BLK)
    for sd in (-1, 1): strip('barrier', [(sd * 5.35, 0), (sd * 5.45, .30), (sd * 5.62, .95), (sd * 5.85, .95), (sd * 5.95, -1.6), (sd * 3, -2.2)][::sd], CON)
    for q in np.arange(-50, 380, 3.0):
        for sd in (-1, 1): B.cyl(at(q, sd * 5.74, .95), at(q, sd * 5.74, 1.38), .035, MET, 6)
        for sd in (-1, 1): B.quad(at(q, sd * 5.352, .02), at(q + .05, sd * 5.352, .02), at(q + .05, sd * 5.615, .95), at(q, sd * 5.615, .95), BLK)
    for sd in (-1, 1):
        s = np.arange(-50, 380, 3.0)
        for a, b in zip(s, s[1:]): B.cyl(at(a, sd * 5.74, 1.38), at(b, sd * 5.74, 1.38), .04, MET, 6)
    for q in np.arange(-10, 380, 26):
        for sd in ((1, -1) if int(q / 26) % 1 == 0 else (1,)):
            B.cyl(at(q, sd * 6.0, 0), at(q, sd * 6.0, 7.6), .09, MET, 8, .06); p0 = at(q, sd * 6.0, 7.6)
            for i in range(5): t0, t1 = i / 5, (i + 1) / 5; g = lambda t: at(q, sd * (6.0 - 2.4 * math.sin(t * 1.45)), 7.6 + 1.2 * (1 - math.cos(t * 1.45))); B.cyl(g(t0), g(t1), .05, MET, 6)
            x, y, z = at(q, sd * 3.5, 8.62); B.box((x - .45, y - .12, z), (x + .45, y + .12, z + .12), LAMP)
        for sd in (-1, 1): x, y, z = at(q + 13, sd * 5.0, -2); 
    # overhead signs
    for q, i in ((44, 38), (150, 38)):
        for sd in (-1, 1): x, y, z = at(q, sd * 6.1, 0); B.box((x - .16, y - .16, -2), (x + .16, y + .16, z + 6.9), MET)
        a, b = at(q, 6.1, 0), at(q, -6.1, 0)
        for h in (5.2, 6.7): B.cyl((a[0], a[1], a[2] + h), (b[0], b[1], b[2] + h), .08, MET, 8)
        for j in range(12): t0, t1 = j / 12, (j + 1) / 12; l = lambda t, h: tuple(Vector((a[0], a[1], a[2] + h)).lerp(Vector((b[0], b[1], b[2] + h)), t)); B.cyl(l(t0, 5.2 + 1.5 * (j % 2)), l(t1, 6.7 - 1.5 * (j % 2)), .04, MET, 6)
        for d, m_ in ((2.9, sign(38, 0)), (-1.6, sign(35, 0))):
            x, y, z = at(q, d, 4.6); h = 3.0; w = 1.75 if m_.name.startswith('Sign 38') else 1.5; B.box((x - w - .06, y + .10, z - .06), (x + w + .06, y + .20, z + h + .06), MET); B.quad((x + w, y + .21, z), (x - w, y + .21, z), (x - w, y + .21, z + h), (x + w, y + .21, z + h), m_)
    put(B.mesh('deck things'))
    # the city: real window bays on the sides you see
    W, H = 3.0, 3.1; keys = [('win', 'win', 'small'), ('ribbon',), ('balcony', 'balcony2'), ('curtain',), ('win', 'small', 'blank'), ('ribbon', 'win')]
    def tower(x, y, nx, ny, nf, z0, det=True):
        wall = R.choice(WALLS); st = R.choice(keys); w, d = nx * W, ny * W; B = Build(); top = z0 + nf * H; B.box((x + .02, y - d, z0), (x + w - .02, y - .02, top), wall, '+y'); B.box((x - .1, y - d, top), (x + w + .1, y + .1, top + 1.0), wall); B.box((x + w * .3, y - d * .6, top), (x + w * .6, y - d * .3, top + 3), wall); B.cyl((x + w * .75, y - d * .5, top), (x + w * .75, y - d * .5, top + 3.4), 1.3, MET, 14)
        if R.random() < .5: B.cyl((x + w * .2, y - d * .4, top), (x + w * .2, y - d * .4, top + R.uniform(6, 14)), .10, MET, 6)
        o = put(B.mesh('tower')); o.visible_shadow = False
        def bay(kk, loc, rot):
            o = put(MOD[kk], kk, loc, rot)
            for s in o.material_slots:
                if s.material and s.material.name == 'WALL': s.link = 'OBJECT'; s.material = wall
        sidex = x + w if x < 0 else x
        for f in range(nf):
            z = z0 + f * H
            if z < -8: continue
            for i in range(nx): bay(st[i % len(st)], (x + w - i * W, y, z), math.pi)
            if det:
                for i in range(ny):
                    if x < 0: bay(st[(i + 1) % len(st)], (x + w, y - d + i * W, z), math.pi / 2)
                    else: bay(st[(i + 1) % len(st)], (x, y - i * W, z), -math.pi / 2)
        if det and R.random() < .75:
            i = R.randrange(16); hh = R.choice((7, 9, 12)); ww = hh / 4; z = max(R.uniform(3, 9), 1); s = sign(i, 0)
            if z + hh < top + 3: sx = x + w + .3 if x < 0 else x - .3 - ww; B = Build(); B.box((sx, y - 1.3, z), (sx + ww, y - 1.0, z + hh), MET); B.quad((sx + ww, y - .99, z), (sx, y - .99, z), (sx, y - .99, z + hh), (sx + ww, y - .99, z + hh), s); put(B.mesh('sign'))
        if R.random() < .4 and nx >= 4: s = sign(40 + R.randrange(4), 0); B = Build(); hw = min(w / 2 - .5, 6); B.quad((x + w / 2 + hw, y, top + 1.6), (x + w / 2 - hw, y, top + 1.6), (x + w / 2 - hw, y, top + 1.6 + hw), (x + w / 2 + hw, y, top + 1.6 + hw), s); B.box((x + w / 2 - hw, y - .4, top + 1.6), (x + w / 2 + hw, y - .05, top + 1.6 + hw), MET); put(B.mesh('board'))
    for sd in (-1, 1):
        y = 14
        while y > -330:
            i = np.argmin(abs(py - y)); cx = px[i]; nx, ny = R.choice((3, 4, 5, 6)), R.choice((3, 4, 5)); nf = R.choice((5, 6, 7, 8, 9) if y > -70 else (7, 8, 10, 12, 15)); off = R.uniform(9.5, 15); w = nx * W; j = np.argmin(abs(py - (y - ny * W))); cx = max(cx, px[j]) if sd > 0 else min(px[i], px[j]); x = cx + off if sd > 0 else cx - off - w; tower(x, y, nx, ny, nf, -13); y -= ny * W + R.choice((.6, 2, 4, 6))
    for q in range(30): x = R.uniform(-170, 210); y = R.uniform(-440, -230); tower(x, y, R.randint(4, 8), 3, R.randint(10, 30), -13, False)
    B = Build(); B.quad((-900, -900, -13), (900, -900, -13), (900, 200, -13), (-900, 200, -13), CON); put(B.mesh('ground')); return dict(at=at)
