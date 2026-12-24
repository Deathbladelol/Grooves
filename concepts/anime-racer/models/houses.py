# Fourth part of the kit, run by build_city.py: the buildings of the city, one model per kind in plan.js.
# x: towards the street, y: along it, z: up. The plot is centred on 0,0. Every face carries the distances it is drawn at:
# 1 near, 2 in the middle, 4 far away. So a window is a real frame up close, two flat pictures across the road and one at the end of it.
import random
SIGN = json.load(open(HERE + '/signs.json'))
def suv(n, e=2): x, y, w, h = SIGN[n]; return ((x + e) / SHEET, 1 - (y + h - e) / SHEET, (x + w - e) / SHEET, 1 - (y + e) / SHEET)
class Wall: # one side of a box. u runs to the right as you face it, o comes out of it
    def __init__(s, h, side, b):
        s.h = h; x0, x1, y0, y1 = b; X, Y = (x0 + x1) / 2, (y0 + y1) / 2; s.c, s.r, s.n, s.w = {'F': ((x1, Y), (0, 1), (1, 0), y1 - y0), 'B': ((x0, Y), (0, -1), (-1, 0), y1 - y0), 'L': ((X, y1), (-1, 0), (0, 1), x1 - x0), 'R': ((X, y0), (1, 0), (0, -1), x1 - x0)}[side]
    def P(s, u, z, o=0): return (s.c[0] + s.r[0] * u + s.n[0] * o, s.c[1] + s.r[1] * u + s.n[1] * o, z)
    def quad(s, u0, u1, z0, z1, o, col, lv=7, uv=None): s.h.face([s.P(u0, z0, o), s.P(u1, z0, o), s.P(u1, z1, o), s.P(u0, z1, o)], col, lv, uv); return s
    def pic(s, n, u, z, w, h, o=.03, lv=7, trim=None): # a picture from the sheet. trim: use only this share of its width
        a, b, c, d = suv(n); c = a + (c - a) * (trim or 1); s.h.face([s.P(u - w / 2, z, o), s.P(u + w / 2, z, o), s.P(u + w / 2, z + h, o), s.P(u - w / 2, z + h, o)], 'W', lv, [(a, b), (c, b), (c, d), (a, d)]); return s
    def box(s, u0, u1, z0, z1, o0, o1, col, lv=7, under=None):
        P = s.P; f = s.h.face; f([P(u0, z0, o1), P(u1, z0, o1), P(u1, z1, o1), P(u0, z1, o1)], col, lv); f([P(u1, z0, o1), P(u1, z0, o0), P(u1, z1, o0), P(u1, z1, o1)], col, lv); f([P(u0, z0, o0), P(u0, z0, o1), P(u0, z1, o1), P(u0, z1, o0)], col, lv); f([P(u0, z1, o1), P(u1, z1, o1), P(u1, z1, o0), P(u0, z1, o0)], col, lv)
        if (z0 > .3 and o1 - o0 > .25) if under is None else under: f([P(u0, z0, o0), P(u1, z0, o0), P(u1, z0, o1), P(u0, z0, o1)], col, lv)
        return s
    def slope(s, u0, u1, z0, o0, z1, o1, t, col, lv=7): # a sheet leaning from (z0, o0) at the wall to (z1, o1)
        P = s.P; f = s.h.face; f([P(u0, z1, o1), P(u1, z1, o1), P(u1, z0, o0), P(u0, z0, o0)], col, lv); f([P(u0, z0 - t, o0), P(u1, z0 - t, o0), P(u1, z1 - t, o1), P(u0, z1 - t, o1)], col, lv); f([P(u0, z1 - t, o1), P(u1, z1 - t, o1), P(u1, z1, o1), P(u0, z1, o1)], col, lv)
        for u, k in ((u0, 1), (u1, -1)): f([P(u, z0 - t, o0), P(u, z1 - t, o1), P(u, z1, o1), P(u, z0, o0)][::k], col, lv)
        return s
    def frame(s, u0, u1, z0, z1, t, o, col, lv=1): # a ring standing out from the wall
        P = s.P; a = [(u0, z0), (u1, z0), (u1, z1), (u0, z1)]; b = [(u0 + t, z0 + t), (u1 - t, z0 + t), (u1 - t, z1 - t), (u0 + t, z1 - t)]
        for i in range(4):
            j = (i + 1) % 4; s.h.face([P(*a[i], o), P(*a[j], o), P(*b[j], o), P(*b[i], o)], col, lv); s.h.face([P(*a[i], 0), P(*a[j], 0), P(*a[j], o), P(*a[i], o)], col, lv); s.h.face([P(*b[i], o), P(*b[j], o), P(*b[j], .01), P(*b[i], .01)], col, lv)
        return s
    def win(s, u, z, w, h, k=None, fr='W', bars=1, sill=True, lv=7, t=.09): # z: bottom of the glass
        R = s.h.R; n = 'w%d' % (R.choice(k) if isinstance(k, (list, tuple)) else k if k is not None else R.choice((0, 1, 2, 3, 4, 7, 1, 0)))
        if lv & 1:
            s.pic(n, u, z, w, h, .02, 1).frame(u - w / 2 - t, u + w / 2 + t, z - t, z + h + t, t, .13, fr)
            for i in range(bars): q = u - w / 2 + (i + 1) * w / (bars + 1); s.box(q - .035, q + .035, z, z + h, 0, .09, fr, 1)
            if sill: s.box(u - w / 2 - t - .1, u + w / 2 + t + .1, z - t - .09, z - t, 0, .24, fr, 1)
        if lv & 2: s.quad(u - w / 2 - .13, u + w / 2 + .13, z - .16, z + h + .12, .05, fr, 2).pic(n, u, z, w, h, .1, 2)
        if lv & 4: s.pic(n, u, z, w, h, .16, 4)
        return s
    def row(s, z, n, w, h, m=0, **k): # evenly spaced windows
        L = s.w - 2 * m
        for i in range(n): s.win(-L / 2 + (i + .5) * L / n, z, w, h, **k)
        return s
    def balcony(s, u0, u1, z, d=1.25, col='TD', st='panel', rail='W', busy=.5): # floor, railing, sliding door, and whatever people keep out there
        R = s.h.R; w = u1 - u0; c = (u0 + u1) / 2; s.box(u0, u1, z - .16, z, 0, d, 'CC'); s.win(c - w * .06, z + .06, min(w * .62, 2.6), 2.05, (0, 1, 0, 3, 7), 'GY', 1, False)
        if st == 'panel': s.box(u0, u1, z, z + .96, d - .09, d, col); s.box(u0, u1, z + 1.03, z + 1.1, d - .1, d + .01, rail, 1); [s.box(q - .03, q + .03, z + .96, z + 1.03, d - .08, d - .02, rail, 1) for q in (u0 + .1, c, u1 - .1)]
        elif st == 'glass': s.box(u0, u1, z, z + .1, d - .1, d, rail, 3); s.quad(u0 + .04, u1 - .04, z + .1, z + 1.0, d - .05, 'GL'); s.box(u0, u1, z + 1.0, z + 1.08, d - .1, d, rail, 3)
        else:
            s.box(u0, u1, z + .98, z + 1.06, d - .08, d, rail, 3); s.box(u0, u1, z + .08, z + .14, d - .07, d - .01, rail, 1); n = int(w / .34)
            for i in range(n + 1): q = u0 + .03 + i * (w - .06) / n; s.box(q - .02, q + .02, z, z + 1.0, d - .06, d - .02, rail, 1)
            s.quad(u0, u1, z + .1, z + .9, d - .04, 'TD', 6)
        for u in (u0, u1): s.box(u - .04, u + .04, z, z + (2.5 if u == u1 else 1.0), .0, d - .05, 'GY', 3)
        if R.random() < busy: # washing
            s.box(u0 + .2, u1 - .2, z + 2.05, z + 2.09, d * .6, d * .6 + .04, 'CH', 1); q = u0 + .4
            while q < u1 - .7: k = .3 + R.random() * .35; s.box(q, q + k, z + 1.98 - .5 - R.random() * .35, z + 2.05, d * .6, d * .6 + .05, R.choice(('W', 'PK', 'T', 'Y', 'CE', 'R')), 3); q += k + .12
        if R.random() < .6: s.box(u0 + .12, u0 + .92, z, z + .62, .1, .42, 'GY', 1)
        return s
    def ac(s, u, z): s.box(u - .42, u + .42, z, z + .6, .12, .46, 'GY', 3).quad(u - .32, u + .12, z + .08, z + .52, .47, 'D', 1).box(u - .3, u - .24, z - .14, z, 0, .4, 'CH', 1).box(u + .24, u + .3, z - .14, z, 0, .4, 'CH', 1).box(u + .3, u + .37, z - 1.2, z + .1, 0, .08, 'CC', 1); return s
    def pipe(s, u, z0, z1, col='CD', r=.07): s.box(u - r, u + r, z0, z1, 0, r * 2, col, 3); [s.box(u - r - .05, u + r + .05, z, z + .07, 0, r * 2 + .03, 'CH', 1) for z in (z0 + 1, (z0 + z1) / 2, z1 - 1)]; return s
    def hang(s, n, u, z, w, back='K', o=.35): # an upright sign, seen from both ends of the street
        h = w * 4; a, b, c, d = suv(n); P = s.P; uv = [(a, b), (c, b), (c, d), (a, d)]; q = .13; s.box(u - q, u + q, z, z + h, o, o + w, back, 7, True); f = s.h.face; f([P(u - q - .02, z + .08, o + .06), P(u - q - .02, z + .08, o + w - .06), P(u - q - .02, z + h - .08, o + w - .06), P(u - q - .02, z + h - .08, o + .06)], 'W', 7, uv); f([P(u + q + .02, z + .08, o + w - .06), P(u + q + .02, z + .08, o + .06), P(u + q + .02, z + h - .08, o + .06), P(u + q + .02, z + h - .08, o + w - .06)], 'W', 7, uv)
        for v in (z + .3, z + h - .4): s.box(u - .04, u + .04, v, v + .1, 0, o, 'K', 1)
        return s
    def board(s, n, u, z, w, h=None, o=.22, back='K', lv=7): h = h or w / 4; s.box(u - w / 2 - .07, u + w / 2 + .07, z - .07, z + h + .07, 0, o, back, lv, True); return s.pic(n, u, z, w, h, o + .03, lv)
    def lantern(s, u, z, o=.5, c='eR', r=.2): s.h.tube(s.P(u, z, o), s.P(u, z + r * 2.6, o), r, c, 8, 3, r); s.h.tube(s.P(u, z + r * 2.6, o), s.P(u, z + r * 3, o), r * .5, 'K', 6, 1); return s
    def awning(s, u0, u1, z, d, c1, c2, n=None, t=.06): # striped cloth
        n = n or max(3, int((u1 - u0) / .7)); w = (u1 - u0) / n
        for i in range(n): a = u0 + i * w; s.slope(a, a + w, z, .05, z - d * .42, d, t, (c1, c2)[i % 2], 1); s.quad(a, a + w, z - d * .42 - .3, z - d * .42, d, (c1, c2)[i % 2], 1)
        s.slope(u0, u1, z, .05, z - d * .42 - .25, d, t, c1, 6); return s
    def door(s, u, w=1.0, h=2.15, col='WO', glass=None): s.frame(u - w / 2 - .1, u + w / 2 + .1, 0, h + .1, .1, .14, 'K', 3).quad(u - w / 2, u + w / 2, 0, h, .06, col); glass and s.pic('w%d' % glass, u, .9, w * .62, h * .5, .09, 3); s.box(u + w * .32, u + w * .4, .95, 1.1, .06, .14, 'Y', 1); return s
    def shop(s, u0, u1, k, h=3.5, sign=None, fr='K', aw=None, base='CD'): # shop window with the inside of the shop behind it
        w = u1 - u0; c = (u0 + u1) / 2; dw = 1.5 if w > 5 else 1.1; g1 = u1 - dw - .35; s.quad(u0, u1, 0, h, .015, 'K'); s.pic(k, (u0 + g1) / 2 + .05, .42, g1 - u0 - .1, h - .95, .05, 7, min(1, (g1 - u0) / (2 * (h - .95))))
        s.pic(k, u1 - dw / 2 - .14, .06, dw, h - .62, .05, 7, .22 if w > 5 else .16); n = max(1, round((g1 - u0) / 1.9)); s.box(u0, g1, 0, .42, 0, .14, base, 3)
        for i in range(n + 1): q = u0 + .05 + i * (g1 - u0 - .1) / n; s.box(q - .05, q + .05, .42, h - .5, 0, .12, fr, 3)
        for q in (g1 + .12, u1 - .1, u1 - dw / 2 - .14): s.box(q - .045, q + .045, 0, h - .5, 0, .13, fr, 3)
        s.box(u0, u1, h - .56, h - .44, 0, .16, fr, 3)
        if aw: s.awning(u0 + .05, u1 - .05, h - .42, 1.25, *aw)
        if sign: a = min(w * .9, 5.4); s.box(u0, u1, h - .1, h + .95, 0, .24, sign[1] if isinstance(sign, tuple) else 'K'); s.pic(sign[0] if isinstance(sign, tuple) else sign, c, h, min(a, 3.0), min(a, 3.0) / 4, .27)
        return s
    def shutter(s, u, w, h, n='s0', lv=7): s.pic(n, u, .05, w, h, .05, lv); s.box(u - w / 2 - .12, u - w / 2, 0, h + .1, 0, .14, 'CD', 3).box(u + w / 2, u + w / 2 + .12, 0, h + .1, 0, .14, 'CD', 3).box(u - w / 2 - .12, u + w / 2 + .12, h, h + .4, 0, .3, 'CC', 3); return s
class House:
    def __init__(s, n, W, D, H, seed=1): s.n = n; s.W, s.D, s.H = W, D, H; s.v = []; s.f = []; s.c = []; s.lv = []; s.uv = []; s.sm = []; s.R = random.Random(seed); s.b = (-D / 2, D / 2, -W / 2, W / 2)
    def face(s, pts, col, lv=7, uv=None, smooth=False): i = len(s.v); s.v += pts; s.f.append(tuple(range(i, i + len(pts)))); s.c.append(NAMES.index(col)); s.lv.append(lv); s.uv.append(uv); s.sm.append(smooth); return s
    def box(s, x0, x1, y0, y1, z0, z1, col, lv=7, no='b', top=None):
        a = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        for i, k in enumerate('rflk'):
            if k not in no: p, q = a[i], a[(i + 1) % 4]; s.face([(*p, z0), (*q, z0), (*q, z1), (*p, z1)], col, lv)
        if 't' not in no: s.face([(*p, z1) for p in a], top or col, lv)
        if 'b' not in no: s.face([(*p, z0) for p in a[::-1]], col, lv)
        return s
    def tube(s, a, b, r, col, n=8, lv=7, r2=None, cap=True):
        a, b = Vector(a), Vector(b); r2 = r if r2 is None else r2; m = (b - a).to_track_quat('Z', 'Y').to_matrix(); A = [tuple(a + m @ Vector((r * math.cos(2 * pi * i / n), r * math.sin(2 * pi * i / n), 0))) for i in range(n)]; B = [tuple(b + m @ Vector((r2 * math.cos(2 * pi * i / n), r2 * math.sin(2 * pi * i / n), 0))) for i in range(n)]
        for i in range(n): j = (i + 1) % n; s.face([A[i], A[j], B[j], B[i]], col, lv, None, n > 5)
        if cap: s.face(B, col, lv); s.face(A[::-1], col, lv)
        return s
    def ball(s, x, y, z, r, col, sc=(1, 1, 1), n=7, lv=7, lump=.0):
        m = max(3, n // 2 + 1); g = [[(x, y, z - r * sc[2])]] + [[(x + r * sc[0] * math.sin(pi * j / m) * math.cos(2 * pi * i / n) * (1 + lump * (s.R.random() - .5)), y + r * sc[1] * math.sin(pi * j / m) * math.sin(2 * pi * i / n) * (1 + lump * (s.R.random() - .5)), z - r * sc[2] * math.cos(pi * j / m)) for i in range(n)] for j in range(1, m)] + [[(x, y, z + r * sc[2])]]
        for j in range(m):
            for i in range(n):
                k = (i + 1) % n; a, b = g[j], g[j + 1]
                if len(a) == 1: s.face([a[0], b[k], b[i]], col, lv, None, True)
                elif len(b) == 1: s.face([a[i], a[k], b[0]], col, lv, None, True)
                else: s.face([a[i], a[k], b[k], b[i]], col, lv, None, True)
        return s
    def bush(s, x, y, r, col='G2', lv=7, z=0): s.ball(x, y, z + r * .8, r, col, (1, 1, .9), 7, lv, .3); return s
    def tree(s, x, y, h, r, col='GR', lv=7):
        s.tube((x, y, 0), (x + .1, y, h * .62), .16, 'WO', 6, lv, .1, False)
        for a, b, c, k in ((0, 0, .72, 1), (.62, .3, .6, .72), (-.5, .5, .62, .7), (.05, -.66, .58, .7)): s.ball(x + a * r, y + b * r, h * c + r * .3, r * k, col, (1, 1, .82), 7, lv if k == 1 else lv & 3, .34)
        return s
    def pine(s, x, y, h, lv=7): # a clipped garden pine: a bent trunk with pads of green
        p = [(x, y, 0), (x + .3, y + .1, h * .35), (x - .1, y - .2, h * .7), (x + .1, y, h * .95)]
        for a, b in zip(p, p[1:]): s.tube(a, b, .13, 'WO', 5, lv & 3, .1, False)
        for a, b, c, k in ((.7, .5, .5, .8), (-.8, -.2, .62, .75), (.3, -.7, .74, .65), (.05, .05, 1, .8)): s.ball(x + a, y + b, h * c, k, 'G2', (1.15, 1.15, .42), 7, lv, .2)
        return s
    def w(s, side, b=None): return Wall(s, side, b or s.b)
    def body(s, z1, col='TW', b=None, z0=0, roof='FL', no='bt'): x0, x1, y0, y1 = b or s.b; s.box(x0, x1, y0, y1, z0, z1, col, 7, no); s.face([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], roof); return s
    def parapet(s, z, h=.8, col='TD', b=None, t=.22, o=.08):
        x0, x1, y0, y1 = b or s.b; x0 -= o; x1 += o; y0 -= o; y1 += o
        for c in ((x1 - t, x1, y0, y1), (x0, x0 + t, y0, y1), (x0 + t, x1 - t, y0, y0 + t), (x0 + t, x1 - t, y1 - t, y1)): s.box(*c, z - .35, z + h, col, 7, '' if o > .2 else 'b')
        return s
    def band(s, z, h, col, o=.1, b=None, lv=7): x0, x1, y0, y1 = b or s.b; return s.box(x0 - o, x1 + o, y0 - o, y1 + o, z, z + h, col, lv, '')
    def units(s, x, y, z, n=2, yaw=0): # air plant
        for i in range(n):
            a, b = (x, y + (i - (n - 1) / 2) * 1.7) if not yaw else (x + (i - (n - 1) / 2) * 1.7, y); s.box(a - .75, a + .75, b - .7, b + .7, z + .25, z + 1.55, 'GY'); s.tube((a, b, z + 1.55), (a, b, z + 1.62), .52, 'D', 10, 3); s.box(a - .76, a + .76, b - .6, b + .6, z + .5, z + .62, 'CD', 1); s.box(a - .76, a + .76, b - .6, b + .6, z + .8, z + .92, 'CD', 1)
            for q in (-.6, .6): s.box(a - .7, a + .7, b + q - .06, b + q + .06, z, z + .25, 'M', 1)
        return s
    def tank(s, x, y, z, r=1.1, col='CC'):
        for a in (-.7, .7):
            for b in (-.7, .7): s.box(x + a * r - .06, x + a * r + .06, y + b * r - .06, y + b * r + .06, z, z + 1.3, 'M', 3)
        s.box(x - r, x + r, y - r, y + r, z + 1.22, z + 1.34, 'M', 3); s.tube((x, y, z + 1.34), (x, y, z + 1.34 + r * 1.7), r, col, 10); s.tube((x, y, z + 1.34 + r * 1.7), (x, y, z + 1.34 + r * 2.1), r * 1.04, col, 10, 7, .15); s.box(x + r, x + r + .08, y - .2, y + .2, z, z + 1.3 + r * 1.7, 'CH', 1); return s
    def hut(s, x, y, z, w=2.6, d=3.0, h=2.5, col='TD'): b = (x - w / 2, x + w / 2, y - d / 2, y + d / 2); s.body(z + h, col, b, z); s.band(z + h - .05, .2, 'CD', .15, b, 3); s.w('F', b).quad(-.45, .45, z, z + 2, .04, 'B', 3); return s
    def mast(s, x, y, z, h=5, red=True):
        s.tube((x, y, z), (x, y, z + h), .06, 'CH', 5, 3, .03)
        for k in range(3): s.box(x - .03, x + .03, y - .7 + k * .14, y + .7 - k * .14, z + h * (.55 + k * .14), z + h * (.55 + k * .14) + .05, 'CH', 1)
        if red: s.ball(x, y, z + h, .13, 'eR', n=5, lv=3)
        return s
    def bill(s, n, x, z, w, y=0): # billboard on legs
        h = w / 2; [s.box(x - .5, x - .38, y + q - .07, y + q + .07, z, z + 1.2 + h, 'M', 3) for q in (-w * .36, 0, w * .36)]; b = (x - .3, x, y - w / 2 - .12, y + w / 2 + .12); s.box(*b, z + 1.08, z + 1.32 + h, 'K', 7, ''); s.w('F', b).pic(n, 0, z + 1.2, w, h, .05); [s.box(x, x + .6, y + q - .05, y + q + .05, z + 1.4 + h, z + 1.46 + h, 'CH', 1) for q in (-w * .3, w * .3)]; return s
    def garden(s, x0, x1, y0, y1, z):
        s.box(x0, x1, y0, y1, z, z + .12, 'GR', 7)
        for i in range(5): s.bush(x0 + s.R.random() * (x1 - x0), y0 + s.R.random() * (y1 - y0), .45 + s.R.random() * .3, s.R.choice(('G2', 'GR', 'G3', 'SA')), 3, z)
        return s
    def hip(s, b, z, h, over=.7, col='RF', t=.2, k=None): # tiled roof with four slopes, turned-up corners and a ridge
        x0, x1, y0, y1 = b[0] - over, b[1] + over, b[2] - over, b[3] + over; w, d = x1 - x0, y1 - y0; k = min(w, d) / 2 * .96 if k is None else k; X, Y = (x0 + x1) / 2, (y0 + y1) / 2; r = [(x0 + k, y0 + k), (x1 - k, y0 + k), (x1 - k, y1 - k), (x0 + k, y1 - k)]; e = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; up = .22
        for i in range(4):
            j = (i + 1) % 4; a, c = e[i], e[j]; m = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, z + t); s.face([(*a, z + t + up), m, (*r[i], z + t + h)], col); s.face([m, (*c, z + t + up), (*r[j], z + t + h)], col); s.face([m, (*r[j], z + t + h), (*r[i], z + t + h)], col); s.face([(*a, z + up), (*m[:2], z), m, (*a, z + t + up)], 'W', 3); s.face([(*m[:2], z), (*c, z + up), (*c, z + t + up), m], 'W', 3); s.tube((*a, z + t + up), (*r[i], z + t + h + .05), .11, 'K', 5, 3, None, False)
        s.face([(*p, z) for p in e[::-1]], 'WO', 3); s.face([(*p, z + t + h) for p in r], col); s.box(min(p[0] for p in r) - .15, max(p[0] for p in r) + .15, min(p[1] for p in r) - .15, max(p[1] for p in r) + .15, z + t + h - .05, z + t + h + .28, 'K', 3); return s
    def gable(s, b, z, h, over=.6, col='RF', wall='TW', t=.2, ax='y'): # ridge along y (or x)
        x0, x1, y0, y1 = b; X, Y = (x0 + x1) / 2, (y0 + y1) / 2
        if ax == 'y': E = [((x0 - over, z - over * h / (X - x0)), (X, z + h)), ((X, z + h), (x1 + over, z - over * h / (X - x0)))]; T = lambda p, q: (p[0], q, p[1]); a, c = y0 - over, y1 + over; s.face([(x1, y0, z), (X, y0, z + h), (x0, y0, z)], wall); s.face([(x0, y1, z), (X, y1, z + h), (x1, y1, z)], wall)
        else: E = [((y0 - over, z - over * h / (Y - y0)), (Y, z + h)), ((Y, z + h), (y1 + over, z - over * h / (Y - y0)))]; T = lambda p, q: (q, p[0], p[1]); a, c = x0 - over, x1 + over; s.face([(x1, y0, z), (x1, y1, z), (x1, Y, z + h)], wall); s.face([(x0, y1, z), (x0, y0, z), (x0, Y, z + h)], wall)
        for p, q in E:
            P, Q = (p[0], p[1] + t), (q[0], q[1] + t); s.face([T(P, a), T(Q, a), T(Q, c), T(P, c)], col); s.face([T(p, a), T(p, c), T(q, c), T(q, a)], 'WO', 3)
            for v in (a, c): s.face([T(p, v), T(q, v), T(Q, v), T(P, v)], 'W', 3)
            lo = (p, P) if p[1] < q[1] else (q, Q); s.face([T(lo[0], a), T(lo[0], c), T(lo[1], c), T(lo[1], a)], 'W', 3)
        m = (X, z + h + t) if ax == 'y' else (Y, z + h + t); s.tube(T(m, a), T(m, c), .14, 'K', 6, 3); return s
    def eaves(s, side, b, z, d=1.0, drop=.42, col='RF', ext=.35): W = s.w(side, b); W.slope(-W.w / 2 - ext, W.w / 2 + ext, z + drop, 0, z, d, .13, col); W.box(-W.w / 2 - ext, W.w / 2 + ext, z - .2, z - .1, d - .12, d, 'WO', 1); return s
    def stairs(s, b, z0, n, fh, col='CR'): # steel stairs up the side of a building
        x0, x1, y0, y1 = b; m = (y0 + y1) / 2
        for i in range(n):
            z = z0 + i * fh; s.box(x0, x0 + 1.0, y0, y1, z + fh - .1, z + fh, 'CC', 3, ''); s.box(x1 - 1.0, x1, y0, y1, z + fh / 2 - .1, z + fh / 2, 'CC', 3, '')
            for a, c, (ya, yb) in ((z, z + fh / 2, (y0, m)), (z + fh / 2, z + fh, (m, y1))):
                xa, xb = (x0 + 1, x1 - 1) if ya == y0 else (x1 - 1, x0 + 1); s.face([(xa, ya, a), (xa, yb, a), (xb, yb, c), (xb, ya, c)], 'CD', 3); y = ya + .04 if ya == y0 else yb - .04; s.face([(xa, y, a - .1), (xa, y, a + .95), (xb, y, c + .95), (xb, y, c - .1)], col, 3)
            for y in (y0 + .02, y1 - .02): s.face([(x0, y, z + fh), (x0 + 1, y, z + fh), (x0 + 1, y, z + fh + 1), (x0, y, z + fh + 1)], col, 3)
        for x in (x0 + .06, x1 - .06):
            for y in (y0 + .06, y1 - .06): s.box(x - .05, x + .05, y - .05, y + .05, 0, z0 + n * fh + .9, col, 3)
        s.box(x0, x1, y0, y1, 0, z0 + n * fh, 'TD', 4); return s
    def rear(s, z, n, k=2, h=3.1, w=1.2, b=None): # the backs of things: small windows, pipes, air conditioners
        W = s.w('B', b); g = W.w / k
        for j in range(n):
            for i in range(k):
                u = -W.w / 2 + (i + .5) * g; W.win(u, z + j * h, w, 1.15, None, 'GY')
                if s.R.random() < .55 and g > 2.6: W.ac(u + w / 2 + .75, z + j * h - .3)
        W.pipe(W.w / 2 - .35, .2, z + n * h - .3); W.pipe(-W.w / 2 + .3, .2, z + n * h - 1, 'CC', .05); return s
    def sides(s, z, n, h=3.1, k=1, w=1.1, col='GY', b=None, hh=1.2):
        for side in 'LR':
            W = s.w(side, b)
            for j in range(n):
                for i in range(k): W.win((i + .5) * W.w / k - W.w / 2, z + j * h, w, hh, None, col)
        return s
    def fence(s, x0, y0, x1, y1, h=1.3, col='TD', cap='CD', t=.16, lv=7): a = min(x0, x1) - t / 2, max(x0, x1) + t / 2, min(y0, y1) - t / 2, max(y0, y1) + t / 2; s.box(*a, 0, h, col, lv); s.box(a[0] - .05, a[1] + .05, a[2] - .05, a[3] + .05, h, h + .1, cap, 3); return s
    def done(s):
        n = 0
        for side, items in FLANK.get(s.n, {}).items():
            if side in 'LR': flank(s, side, FLANK[s.n]['b'], items)
        for bit, tail in ((1, ''), (2, '_lo'), (4, '_far')):
            v = []; f = []; mi = []; uv = []; sm = []
            for F, c, l, u, q in zip(s.f, s.c, s.lv, s.uv, s.sm):
                if not l & bit: continue
                i = len(v); v += [s.v[k] for k in F]; f.append(tuple(range(i, i + len(F)))); uv += u or [CELL(c)] * len(F); sm.append(q)
            me = bpy.data.meshes.new(s.n + tail); me.from_pydata(v, [], f); me.uv_layers.new(name='UVMap').data.foreach_set('uv', [q for p in uv for q in p]); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=[v for f in bm.faces if f.smooth for v in f.verts], dist=1e-4) if False else None; bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
            if any(sm): # round things: join their points so the light runs over them
                bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); [setattr(q, 'smooth', True) for q in bm.faces]; bm.to_mesh(me); bm.free(); me.set_sharp_from_angle(angle=math.radians(50))
            me.materials.append(MAT); o = bpy.data.objects.new(s.n + tail, me); bpy.context.collection.objects.link(o); OUT.append((o.name, len(me.polygons)))

# Side walls that would be bare. On a corner they face the street, so they get pictures, windows, shutters, pipes and posters
def flank(h, side, b, items):
    W = Wall(h, side, b)
    for k, *a in items:
        if k == 'art': # a big picture with lamps over it
            n, u, z, w = a; W.board(n, u, z, w, w / 2, .22, 'K').frame(u - w / 2 - .2, u + w / 2 + .2, z - .2, z + w / 2 + .2, .16, .32, 'CC', 3); [W.box(u + q - .04, u + q + .04, z + w / 2 + .34, z + w / 2 + .42, 0, .95, 'K', 1).box(u + q - .3, u + q + .3, z + w / 2 + .22, z + w / 2 + .42, .8, 1.1, 'K', 1) for q in (-w * .32, 0, w * .32)]
        elif k == 'sign': n, u, z, w = a; W.board(n, u, z, w, w / 4, .2, 'K')
        elif k == 'tall': n, u, z, w = a; W.board(n, u, z, w, w * 4, .24, 'K')
        elif k == 'win': n, z, w, hh, col, us = a; [W.win(u, z, w, hh, n, col, 1 if w < 1.6 else 2) for u in us]
        elif k == 'shut': n, u, w, hh = a; W.shutter(u, w, hh, n)
        elif k == 'door': W.door(a[0], 1.0, 2.15, a[1]).box(a[0] - .7, a[0] + .7, 2.35, 2.45, 0, .8, 'CD', 3)
        elif k == 'post': [W.pic('p%d' % ((i + a[1]) % 4), u, .95, .95, 1.42, .05, 3) for i, u in enumerate(a[0])]
        elif k == 'ac': [W.ac(u, z) for u, z in a[0]]
        elif k == 'shop': n, u0, u1, sg, aw = a; W.shop(u0, u1, n, 3.4, sg, 'K', aw)
        elif k == 'pipe': W.pipe(a[0], 0, a[1])
        elif k == 'band': W.box(-W.w / 2, W.w / 2, a[0], a[0] + a[1], 0, a[3] if len(a) > 3 else .14, a[2])
        elif k == 'dado': W.quad(-W.w / 2, W.w / 2, 0, a[0], .02, a[1]).box(-W.w / 2, W.w / 2, a[0], a[0] + .1, 0, .08, 'CD', 3)
FLANK = {
    'n_cinema': dict(b=(-8, 6.2, -9.5, 9.5), L=[('dado', 3.7, 'MR'), ('band', 3.9, .4, 'CC'), ('art', 'a3', 1.2, 6.6, 9.4), ('tall', 'v5', -5.2, 6.0, 1.7), ('win', (5, 7), 13.4, 1.6, 1.8, 'CC', (-5.4, -2.6, .2, 3.0, 5.8)), ('band', 12.4, .4, 'CC'), ('post', (-6.2, -5.1, -4.0, 4.9, 6.0), 0), ('shut', 's2', -.9, 3.2, 2.9), ('door', 2.6, 'WO'), ('pipe', 6.8, 16.6), ('ac', ((3.9, 3.0),))],
        R=[('dado', 3.7, 'MR'), ('band', 3.9, .4, 'CC'), ('art', 'a2', -1.2, 6.6, 9.4), ('tall', 'v12', 5.2, 6.0, 1.7), ('win', (5, 7), 13.4, 1.6, 1.8, 'CC', (-5.8, -3.0, -.2, 2.6, 5.4)), ('band', 12.4, .4, 'CC'), ('post', (6.2, 5.1, 4.0, -4.9, -6.0), 2), ('shut', 's0', .9, 3.2, 2.9), ('door', -2.6, 'R'), ('pipe', -6.8, 16.6)]),
    'n_pachinko': dict(b=(-7.5, 7.5, -8, 8), L=[('dado', 3.6, 'MR'), ('band', 3.7, .5, 'Y'), ('sign', 'h7', -.6, 9.0, 9.6), ('art', 'a0', 2.6, 4.9, 6.6), ('win', (2, 5, 3), 5.2, 1.7, 2.3, 'Y', (-5.8, -3.4, -1.0 - .6)), ('post', (-6.2, -5.1, 4.2, 5.3), 1), ('shut', 's3', -2.0, 3.6, 2.8), ('door', 1.4, 'WO'), ('ac', ((2.9, 2.6),)), ('band', 13.0, .5, 'Y')],
        R=[('dado', 3.6, 'MR'), ('band', 3.7, .5, 'Y'), ('sign', 'h7', .6, 9.0, 9.6), ('art', 'a1', -2.6, 4.9, 6.6), ('win', (2, 5, 3), 5.2, 1.7, 2.3, 'Y', (5.8, 3.4, 1.6)), ('post', (6.2, 5.1, -4.2, -5.3), 3), ('shut', 's1', 2.0, 3.6, 2.8), ('door', -1.4, 'WO'), ('band', 13.0, .5, 'Y')]),
    'o_sake': dict(b=(-7, 5.2, -6, 6), L=[('dado', 1.2, 'NV'), ('win', 6, 1.5, 1.7, 1.1, 'WO', (-3.6, 0, 3.6)), ('pipe', 5.7, 3.3)], R=[('dado', 1.2, 'NV'), ('win', 6, 1.5, 1.7, 1.1, 'WO', (-3.6, 3.6)), ('door', 0, 'WO'), ('ac', ((-1.6, .1),))]),
    'o_shop': dict(b=(-6.5, 5.4, -4, 4), L=[('win', 6, 1.1, 1.6, 1.2, 'WL', (-3.8, -.6)), ('door', 2.0, 'WL'), ('post', (4.0,), 1), ('ac', ((4.9, .1),))], R=[('win', 6, 1.1, 1.6, 1.2, 'WL', (-.4, 3.0)), ('sign', 'h14', -3.6, 1.6, 2.6), ('ac', ((5.0, .1),))]),
    'h_fish': dict(b=(-7, 1.6, -7, 7), L=[('dado', 1.1, 'T'), ('win', (5, 7), 3.9, 1.4, 1.1, 'W', (-2.8, 0, 2.8)), ('shut', 's0', -1.2, 3.0, 2.8), ('post', (2.2, 3.3), 0)], R=[('dado', 1.1, 'T'), ('sign', 'h10', 0, 4.4, 5.2), ('win', (5, 7), 1.6, 1.4, 1.2, 'W', (-2.6, 0)), ('door', 2.6, 'T')]),
    'h_crab': dict(b=(-7, 6, -6, 6), L=[('art', 'a1', .4, 7.4, 7.0), ('shut', 's1', -3.2, 3.0, 2.8), ('post', (1.0, 2.1, 3.2), 0), ('band', 3.5, .3, 'O'), ('pipe', 6.1, 11.6)], R=[('art', 'a2', -.4, 7.4, 7.0), ('shut', 's2', 3.2, 3.0, 2.8), ('post', (-1.0, -2.1, -3.2), 2), ('band', 3.5, .3, 'O'), ('pipe', -6.1, 11.6)]),
    'h_cold': dict(b=(-7.5, 5.6, -9, 9), L=[('dado', 1.2, 'NV'), ('sign', 'h12', 0, 5.6, 8.4), ('shut', 's1', -3.4, 3.4, 3.2), ('door', 0, 'Y'), ('ac', ((2.4, 2.6), (3.8, 2.6))), ('band', 4.4, .3, 'NV'), ('band', 13, .6, 'NV'), ('pipe', 5.9, 13)], R=[('dado', 1.2, 'NV'), ('art', 'a3', 0, 5.0, 7.0), ('shut', 's0', 3.4, 3.4, 3.2), ('door', 0, 'Y'), ('band', 4.4, .3, 'NV'), ('band', 13, .6, 'NV'), ('post', (-2.4, -3.5), 1)]),
    'i_garage': dict(b=(-7, 4, -7, 7), L=[('band', 4.7, 1.9, 'Y', .1), ('sign', 'h13', 0, 4.95, 5.0), ('win', (5, 7), 1.5, 1.7, 1.3, 'CH', (-3.6,)), ('shut', 's3', .4, 3.4, 3.0), ('ac', ((3.6, .1),))], R=[('band', 4.7, 1.9, 'Y', .1), ('sign', 'h13', 0, 4.95, 5.0), ('win', (5, 7), 1.5, 1.7, 1.3, 'CH', (-1.2, 3.4)), ('door', 1.2, 'B'), ('post', (-3.6, -4.7), 2)]),
    'r_konbini': dict(b=(-6.5, 3.4, -7, 7), L=[('band', 3.5, .16, 'G', .06), ('band', 3.68, .1, 'O', .06), ('sign', 'h0', 1.6, 3.9, 3.2), ('win', 5, 1.2, 1.6, 1.4, 'CH', (.9, 3.2)), ('door', -1.4, 'GY'), ('ac', ((-3.0, .1), (-4.0, .1)))], R=[('band', 3.5, .16, 'G', .06), ('band', 3.68, .1, 'O', .06), ('sign', 'h0', -1.6, 3.9, 3.2), ('post', (-3.8, -2.7, -1.6), 0), ('win', 5, 1.2, 1.6, 1.4, 'CH', (1.2,)), ('ac', ((3.6, .1),))])}
# The rest have windows from the first floor up. Give their side a street level as well
def low_(b, L, R): return dict(b=b, L=L, R=R)
FLANK.update({
    'd_office1': low_((-7.5, 7.5, -7.5, 7.5), [('shop', 'i0', -7.0, -1.4, 'h9', ('G', 'CE')), ('shop', 'i2', 1.6, 7.0, 'h13', ('MR', 'CE')), ('post', (0.1,), 1)], [('shop', 'i1', -7.0, -1.6, 'h11', ('T', 'CE')), ('shop', 'i3', 1.4, 7.0, 'h8', None), ('post', (-.1,), 3)]),
    'd_office2': low_((-8, 8, -9, 9), [('shop', 'i2', -7.6, -2.0, 'h10', ('T', 'W')), ('door', 0, 'B'), ('shop', 'i0', 2.0, 7.6, 'h0', ('G', 'W'))], [('shop', 'i1', -7.6, -2.0, 'h14', ('R', 'CE')), ('door', 0, 'B'), ('shop', 'i2', 2.0, 7.6, 'h15', ('Y', 'W'))]),
    'd_office3': low_((-7.5, 7.5, -6.5, 6.5), [('shop', 'i1', -7.0, -1.8, 'h2', ('MR', 'CE')), ('shut', 's3', 3.2, 3.6, 3.0), ('post', (-.4, .7), 0)], [('shut', 's1', -3.6, 3.6, 3.0), ('shop', 'i0', 1.6, 7.0, 'h4', ('B', 'W')), ('post', (-.9, .2), 2)]),
    'n_zak1': low_((-7, 7, -3.75, 3.75), [('band', 3.9, .35, 'R'), ('shut', 's3', -3.8, 3.2, 2.8), ('post', (-1.2, -.1, 1.0), 0), ('door', 2.7, 'R'), ('sign', 'h1', 2.2, 2.75, 3.2), ('ac', ((5.2, .1), (5.2, 1.0)))], [('band', 3.9, .35, 'R'), ('shop', 'i1', .4, 6.2, 'h15', ('R', 'CE')), ('post', (-1.2, -2.3), 2), ('shut', 's2', -5.0, 2.8, 2.7)]),
    'n_zak2': low_((-7, 7, -4.5, 4.5), [('band', 4.4, .3, 'eP'), ('shop', 'i3', -6.4, -.6, 'h8', None), ('post', (.8, 1.9, 3.0), 1), ('door', 4.6, 'K')], [('band', 4.4, .3, 'eC'), ('shut', 's0', -4.4, 3.4, 2.9), ('door', -1.4, 'P'), ('shop', 'i1', .6, 6.4, 'h2', ('P', 'CE'))]),
    'n_zak3': low_((-7, 7, -5, 5), [('band', 3.9, .3, 'T'), ('post', (-5.6, -4.5), 3), ('shut', 's2', -1.8, 3.4, 2.9), ('door', 1.6, 'T'), ('ac', ((3.6, .1), (4.8, .1)))], [('band', 3.9, .3, 'T'), ('shop', 'i2', -6.2, -.8, 'h15', ('T', 'CE')), ('post', (.6, 1.7, 2.8), 0), ('door', 4.8, 'PK')]),
    'n_karaoke': low_((-7.5, 7.5, -6.5, 6.5), [('dado', 3.8, 'P'), ('band', 3.9, .5, 'PK'), ('sign', 'h2', -2.6, 2.0, 5.6), ('post', (-4.7, -3.6, -2.5, -1.4), 0), ('shut', 's3', 3.6, 3.6, 3.0)], [('dado', 3.8, 'P'), ('band', 3.9, .5, 'PK'), ('shop', 'i3', -6.8, -1.2, 'h2', None), ('post', (.6, 1.7, 2.8), 2), ('door', 5.0, 'PK')]),
    'n_hotel': low_((-7, 7, -6, 6), [('dado', 4.4, 'MR'), ('band', 4.6, .5, 'PK'), ('sign', 'h4', 0, 3.0, 4.6), ('post', (-1.7, -.6, .5, 1.6), 1), ('door', -4.6, 'eP'), ('door', 4.6, 'WO')], [('dado', 4.4, 'MR'), ('band', 4.6, .5, 'PK'), ('sign', 'h4', 0, 3.0, 4.6), ('shut', 's0', -3.8, 3.2, 2.8), ('post', (0, 1.1, 2.2), 0), ('door', 4.6, 'eP')]),
    'n_capsule': low_((-6.5, 4.8, -5, 5), [('shut', 's1', -2.8, 3.2, 2.8), ('post', (.2, 1.3), 0), ('door', 3.4, 'T')], [('post', (-3.4, -2.3, -1.2), 1), ('door', .6, 'T'), ('ac', ((2.6, .1), (3.8, .1)))]),
    'r_walk': low_((-6.5, 5.5, -4, 2.4), [('win', 7, 1.2, 1.5, 1.1, 'GY', (-3.8,)), ('door', -.8, 'WO'), ('ac', ((1.2, .1), (2.4, .1))), ('post', (4.2,), 2)], [('win', 7, 1.2, 1.5, 1.1, 'GY', (.6, 3.6)), ('ac', ((-1.4, .1),)), ('post', (-3.8, -2.7), 1)]),
    'r_apt1': low_((-6.5, 4.9, -7.5, 7.5), [('shut', 's0', -3.6, 3.0, 2.5), ('shut', 's0', -.2, 3.0, 2.5), ('win', 7, 1.4, 1.5, 1.0, 'GY', (3.6,))], [('win', 7, 1.4, 1.5, 1.0, 'GY', (-4.0, -1.6)), ('door', .6, 'WO'), ('ac', ((2.4, .1), (3.6, .1))), ('post', (4.9,), 1)]),
    'r_apt2': low_((-7, 5.4, -9, 9), [('shop', 'i0', -5.8, -.4, 'h0', ('G', 'W')), ('post', (1.2, 2.3), 0), ('door', 4.0, 'GY')], [('shut', 's1', -4.0, 3.0, 2.5), ('shut', 's0', -.6, 3.0, 2.5), ('win', 7, 1.4, 1.5, 1.0, 'GY', (3.2,))]),
    'r_apt3': low_((-6.5, 4.9, -5.5, 5.5), [('win', 7, 1.4, 1.5, 1.0, 'CE', (-3.8,)), ('door', -1.0, 'G'), ('shut', 's2', 2.6, 3.2, 2.6)], [('shop', 'i1', -4.8, .4, 'h9', ('R', 'CE')), ('ac', ((2.0, .1), (3.2, .1))), ('post', (4.8,), 3)]),
    'i_ware': low_((-8.5, 7, -10.5, 10.5), [('shut', 's0', 0, 4.4, 3.4), ('door', 4.0, 'Y')], [('shut', 's1', 0, 4.4, 3.4), ('door', -4.0, 'Y')])})
def signs(h, z, pool, side=1, w=1.05, W=None, n=1): # upright signs at one end of the front
    W = W or h.w('F')
    for i in range(n): W.hang('v%d' % pool[i % len(pool)], side * (W.w / 2 - .3), z + i * (w * 4 + .5), w)
# ================================================================ Old Town
h = House('o_house1', 8, 13, 8, 3); b = (-5.6, 2.6, -3.4, 3.4); h.body(3.1, 'TW', b).body(6, 'TW', (-5.2, 1.6, -3, 3), 3.1); h.hip((-5.2, 1.6, -3, 3), 6, 1.9); W = h.w('F', b)
for q in 'FBLR': h.eaves(q, b, 3.0, .9)
W.box(-3.4, 3.4, 0, .5, 0, .06, 'CD', 3).win(-1.7, .5, 2.6, 1.9, 6, 'WO', 1, False).door(1.6, 1.7, 2.1, 'WL', 6); h.w('F', (-5.2, 1.6, -3, 3)).win(-1.3, 4.1, 1.7, 1.2, 6, 'WO').win(1.4, 4.1, 1.7, 1.2, 0, 'WO').box(-2.6, 2.6, 3.75, 3.9, 0, .5, 'WO', 3).box(-2.6, 2.6, 4.5, 4.58, .42, .5, 'WO', 1); h.rear(1.2, 1, 2, b=b); h.sides(4.2, 1, k=2, b=(-5.2, 1.6, -3, 3), col='WO'); h.sides(1.2, 1, k=2, b=b, col='WO')
h.fence(6.2, -4 + .1, 6.2, .5, 1.7, 'TW', 'RF', .25).fence(6.2, 2.9, 6.2, 3.9, 1.7, 'TW', 'RF', .25); h.box(5.9, 6.5, .5, .8, 0, 2.3, 'WO').box(5.9, 6.5, 2.6, 2.9, 0, 2.3, 'WO'); h.gable((5.7, 6.7, .5, 2.9), 2.3, .5, .3, wall='WO'); h.pine(4.6, -2.4, 3.6).bush(4.4, .0, .5).bush(5.2, 3.3, .45, 'SA'); h.box(2.8, 6, 1.3, 2.1, 0, .06, 'CC', 3); h.done()
h = House('o_house2', 10, 13, 8, 5); b = (-5.8, 2.8, -4.4, 1.4); g = (-5.8, 1.4, 1.4, 4.4); h.body(5.6, 'TS', b); h.gable(b, 5.6, 1.9, .5, 'RF', 'TS', ax='x'); h.body(3.2, 'TW', g); h.parapet(3.2, .9, 'CC', g); W = h.w('F', b); W.win(-.2, 3.7, 2.4, 1.3, 0).win(-1.2, .7, 2.2, 1.7, 1).win(0, 6.0, .7, .7, 2).door(1.7, 1.1, 2.1, 'WL', 2); W.slope(.8, 2.7, 2.8, 0, 2.6, 1.0, .1, 'CD', 3); h.w('F', g).win(0, .9, 1.7, 1.3); h.rear(1.2, 2, 2, 2.6, b=b); h.sides(3.7, 1, k=2, b=b)
h.box(2.2, 6.0, 1.7, 4.6, 0, .05, 'CC', 3)
for x in (2.4, 5.8): h.box(x - .06, x + .06, 4.4, 4.52, 0, 2.5, 'CH', 3)
h.box(2.0, 6.0, 1.5, 4.7, 2.5, 2.62, 'CM', 7, ''); h.fence(6.2, -4.9, 6.2, 1.2, 1.0, 'TW', 'CD'); [h.bush(5.4, -4.4 + i * 1.05, .62, ('G2', 'GR')[i % 2]) for i in range(5)]; h.tree(4.0, -3.3, 4.6, 1.3, 'G3'); h.box(-5.4, -.4, 1.9, 1.96, 4.0, 4.03, 'CH', 1); h.done()
h = House('o_shop', 8, 13, 8.4, 7); b = (-6.5, 5.4, -4, 4); u = (-6.5, 4.4, -4, 4); h.body(3.4, 'WO', b).body(6.2, 'TW', u, 3.4); h.gable(u, 6.2, 2.2, .7, 'RF', 'TW'); h.eaves('F', b, 3.3, 1.3, .5); W = h.w('F', b); W.quad(-3.7, 3.7, .1, 2.8, .015, 'eS').box(-3.8, 3.8, 0, .16, 0, .5, 'CC', 3)
for i in range(16): W.box(-3.75 + i * .24, -3.68 + i * .24, .16, 2.8, 0, .1, 'WO', 3)
W.pic('i1', 1.95, .2, 3.3, 2.5, .03, 7, .66).box(.2, .34, 0, 2.9, 0, .14, 'WO').box(3.6, 3.8, 0, 2.9, 0, .14, 'WO').pic('n1', 1.95, 1.75, 2.6, 1.05, .3).box(.3, 3.6, 2.8, 2.9, .2, .34, 'WO', 3).lantern(-.2, 1.9, .5).lantern(-3.7, 1.9, .5).box(-3.4, -.8, .42, .5, .5, .95, 'WL', 3).box(-3.3, -3.2, 0, .42, .55, .9, 'WL', 1).box(-1, -.9, 0, .42, .55, .9, 'WL', 1); V = h.w('F', u); V.box(-3.7, 3.7, 4.1, 5.5, 0, .12, 'WO').board('h14', 0, 5.65, 2.6, .5, .3, 'WO')
for i in range(5): V.win(-2.9 + i * 1.45, 4.25, 1.15, 1.1, 6, 'WO', 3, False)
h.rear(1.2, 2, 2, 2.7, b=u); h.done()
h = House('o_sake', 12, 14, 9, 9); b = (-7, 5.2, -6, 6); h.body(3.6, 'TW', b).body(6.6, 'TW', (-7, 3.4, -5, 5), 3.6); h.gable((-7, 3.4, -5, 5), 6.6, 2.5, .8, 'RF', 'TW'); h.eaves('F', b, 3.4, 1.4, .7); W = h.w('F', b); W.quad(-6, 6, 0, 1.3, .02, 'NV')
for i in range(15): [W.box(-6 + i * .8 + (j % 2) * .4 - .03, -6 + i * .8 + (j % 2) * .4 + .03, .1 + j * .4, .5 + j * .4, 0, .06, 'W', 1) for j in range(3)]
for j in range(4): W.box(-6, 6, .08 + j * .4, .13 + j * .4, 0, .06, 'W', 1)
W.quad(-1.7, 1.7, 0, 2.9, .06, 'K').pic('i1', 0, .1, 3.2, 2.7, .09, 7, .6).box(-1.9, -1.7, 0, 3, 0, .2, 'WO').box(1.7, 1.9, 0, 3, 0, .2, 'WO').pic('n1', 0, 2.0, 3.3, .9, .3).win(-3.9, 1.6, 2.4, 1.1, 6, 'WO', 3).win(3.9, 1.6, 2.4, 1.1, 6, 'WO', 3); h.ball(6.0, 0, 3.05, .42, 'WO', n=8); V = h.w('F', (-7, 3.4, -5, 5)); [V.win(q, 4.7, 1.0, 1.1, 6, 'NV', 2) for q in (-3, 0, 3)]; [h.w(q, (-7, 3.4, -5, 5)).win(-2.2, 4.3, 1.5, 1.2, 6, 'WO', 3).win(2.2, 4.3, 1.5, 1.2, 6, 'WO', 3).board('k2', 0, 6.7, 1.1, 1.1, .1, 'WO') for q in 'LR']; h.rear(1.4, 2, 3, 2.8, b=(-7, 3.4, -5, 5))
for i, (y, z) in enumerate(((-5.2, 0), (-4.2, 0), (-4.7, .92), (4.9, 0))): h.tube((6.35, y, z), (6.35, y, z + .9), .42, 'WL', 9, 3, .46); h.tube((6.35, y, z + .2), (6.35, y, z + .3), .48, 'NV', 9, 1); h.tube((6.35, y, z + .6), (6.35, y, z + .7), .48, 'NV', 9, 1)
h.done()
h = House('o_bath', 14, 15, 9.5, 11); b = (-7.5, 4.6, -7, 7); h.body(4.2, 'TT', b); h.body(6.2, 'TW', (-7, 3.2, -5, 5), 4.2); h.gable((-7, 3.2, -5, 5), 6.2, 2.6, .8, 'RF', 'TW', ax='x'); h.eaves('F', b, 4.0, 1.1, .5); W = h.w('F', b); V = h.w('F', (-7, 3.2, -5, 5)); V.win(-2.6, 4.9, 1.9, .9, 2, 'WO', 3).win(2.6, 4.9, 1.9, .9, 2, 'WO', 3).win(0, 6.6, 1.6, 1.1, 6, 'WO', 3)
p = (3.6, 7.0, -2.6, 2.6); N = 9; K_ = [(q * 5.8 / (N - 1) - 2.9, 3.6 + 1.35 * math.cos(min(1, abs(q * 2 / (N - 1) - 1)) * pi) * .5 + .55) for q in range(N)] # the curved porch roof
for (a, c), (d, e) in zip(K_, K_[1:]): h.face([(3.6, a, c + .3), (7.2, a, c + .3), (7.2, d, e + .3), (3.6, d, e + .3)], 'RF'); h.face([(7.2, a, c), (7.2, d, e), (7.2, d, e + .3), (7.2, a, c + .3)], 'W'); h.face([(3.6, a, c), (3.6, d, e), (7.2, d, e), (7.2, a, c)], 'WO', 3); h.face([(6.6, a, 2.9), (6.6, d, 2.9), (6.6, d, e), (6.6, a, c)], 'WL')
for y in (-2.3, 2.3): h.box(6.4, 6.75, y - .17, y + .17, 0, 3.2, 'WO')
h.box(6.35, 6.7, -2.5, 2.5, 2.8, 3.05, 'WO'); Q = h.w('F', (3, 6.6, -2.4, 2.4)); Q.pic('n0', 0, 1.7, 3.6, 1.2, .1).board('k2', 0, 3.2, .95, .95, .1); W.pic('i1', 0, .1, 3.4, 2.6, .05, 7, .65); [W.win(q, 1.6, 2.0, 1.1, 7, 'WO', 3) for q in (-5.4, -3.2, 3.2, 5.4)]
h.tube((-5.2, 5, 0), (-5.2, 5, 17), .75, 'CC', 10, 7, .55); h.tube((-5.2, 5, 15.6), (-5.2, 5, 16.6), .62, 'R', 10, 7, .6); Wall(h, 'F', (-5.2, -4.44, 4.2, 5.8)).pic('k2', 0, 12.6, 1.3, 1.3, .03); h.rear(1.6, 1, 4, b=b); h.sides(1.8, 1, k=3, b=b, col='WO'); h.bush(6.6, -5.6, .7).bush(6.4, 5.6, .8, 'GR'); h.box(5.9, 6.9, -6.4, -3.4, 0, .4, 'CD', 3); h.done()
h = House('o_ryokan', 15, 14, 12, 13); b = (-7, 3.8, -7.2, 7.2); h.body(3.5, 'WO', b); h.eaves('F', b, 3.4, 1.7, .6); W = h.w('F', b); W.pic('i1', 0, .2, 4.6, 2.9, .06, 7, .8).box(-2.6, -2.35, 0, 3.4, 0, .25, 'WO').box(2.35, 2.6, 0, 3.4, 0, .25, 'WO').pic('n1', 0, 2.2, 4.2, 1.1, .5); [W.win(q, .8, 1.8, 2.0, 6, 'WL', 3) for q in (-6, -3.9, 3.9, 6)]
for lv_ in (0, 1):
    z = 3.5 + lv_ * 3.3; c = (-7, 3.4 - lv_ * .5, -6.9 + lv_ * .5, 6.9 - lv_ * .5); h.body(z + 3.2, 'TW', c, z); V = h.w('F', c); V.box(-V.w / 2, V.w / 2, z + .1, z + .28, 0, 1.3, 'WO').box(-V.w / 2, V.w / 2, z + 1.0, z + 1.1, 1.18, 1.3, 'R'); V.box(-V.w / 2, V.w / 2, z + .55, z + .62, 1.2, 1.28, 'R', 1); n = 6
    for i in range(n): u = -V.w / 2 + (i + .5) * V.w / n; V.win(u, z + .35, 1.9, 2.0, 6, 'WO', 3, False).box(u - V.w / n / 2, u - V.w / n / 2 + .14, z + .2, z + 3.0, 1.1, 1.26, 'R', 3); V.lantern(u, z + 2.2, 1.0, 'eS', .16)
    h.eaves('F', c, z + 2.95, 1.7, .5); h.sides(z + 1, 1, k=3, b=c, col='WO')
h.hip((-7, 2.9, -6.4, 6.4), 10.1, 2.1, .9); h.rear(4.4, 2, 4, 3.3, b=b); h.pine(5.6, -5.6, 3.4).bush(5.4, 5.4, .7).bush(6.0, 4.2, .5, 'SA'); h.fence(6.6, -7.2, 6.6, -3.4, 1.1, 'WO', 'RF').fence(6.6, 3.4, 6.6, 7.2, 1.1, 'WO', 'RF'); W.lantern(-2.9, 1.7, .8, 'eR', .3).lantern(2.9, 1.7, .8, 'eR', .3); h.box(3.8, 6.8, -1.2, 1.2, 0, .1, 'CC', 3); h.done()
# ================================================================ Westside: homes
h = House('r_walk', 8, 13, 11, 15); b = (-6.5, 5.5, -4, 2.4); h.body(10, 'TT', b); h.parapet(10, .8, 'TD', b); W = h.w('F', b); W.shop(-3.0, 3.0, 'i2', 3.1, ('h9', 'BR'), aw=('MR', 'CE'))
for j in range(2): z = 4.3 + j * 3; W.balcony(-3, .2, z, st='bars').win(1.8, z + .9, 1.3, 1.2)
W.ac(1.8, 4.2); h.stairs((-1.2, 5.2, 2.4, 4), 0, 3, 3.3, 'G'); h.rear(4.6, 2, 2, 3, b=b); h.sides(4.9, 2, 3, 2, b=b); h.units(-3, -1, 10, 2); h.tank(-4.4, 1, 10, .8, 'W'); h.mast(1, -2, 10, 3.4, False); h.box(-6.5, -1.2, 2.4, 4, 0, .05, 'CC', 3); h.done()
h = House('r_row', 12, 13, 10.5, 17)
for k, (y0, y1, c, rf) in enumerate(((-6, 0, 'TW', 'RF'), (0, 6, 'TS', 'RR'))):
    b = (-6.3, 4.6, y0 + .06, y1 - .06); h.body(8, c, b); h.gable(b, 8, 2.2, .35, rf, c, ax='x' if k else 'y'); W = h.w('F', b); s_ = 1 if k else -1; W.quad(-2.7, .3, 0, 2.5, .04, 'K') if k == 0 else None
    (W.shutter(-1.2, 2.7, 2.3, 's0') if k == 0 else W.win(-1.2, .7, 2.2, 1.6, 0)); W.door(1.7, 1.1, 2.15, ('MR', 'NV')[k], 2); W.slope(.9, 2.6, 2.95, 0, 2.7, 1.1, .1, 'CD', 3); W.balcony(-2.6, .8, 3.3, 1.1, ('CE', 'WL')[k]).win(1.9, 4.1, 1.1, 1.3); W.win(-1.3, 6.3, 1.6, 1.2).win(1.5, 6.3, 1.2, 1.2); h.rear(1.2, 3, 2, 2.6, 1.1, b=b)
    h.box(4.8, 5.4, y0 + (.4 if k else 3.6), y0 + (1.2 if k else 4.2), 0, .5, 'RU', 3); h.bush(5.1, y0 + (.8 if k else 3.9), .5, 'GR', 7, .3)
    if k: h.w('F', b).win(0, 8.4, .8, .8, 2)
h.box(5.0, 6.2, -.1, .1, 0, 1.2, 'CC'); h.sides(1.4, 3, 2.6, 2, b=(-6.3, 4.6, -6, 6)); h.done()
def flats(n, W_, D_, H_, seed, bays, floors, wall, st, rail, top): # apartment block with a balcony for every flat
    h = House(n, W_, D_, H_, seed); b = (-D_ / 2, D_ / 2 - 1.6, -W_ / 2, W_ / 2); fh = (H_ - 3.9) / floors; h.body(H_ - .3, wall, b); h.parapet(H_ - .3, .9, 'TD', b); W = h.w('F', b); g = W_ / bays; h.band(3.55, .25, 'CC', .12, b)
    for j in range(floors):
        z = 3.95 + j * fh
        for i in range(bays): W.balcony(-W_ / 2 + i * g + .12, -W_ / 2 + (i + 1) * g - .12, z, 1.45, 'TD' if (i + j) % 5 else 'CE', st, rail, .4)
        W.box(-W_ / 2, W_ / 2, z - .28, z - .14, 0, .12, 'CC', 3)
    for i in range(1, bays): W.box(-W_ / 2 + i * g - .11, -W_ / 2 + i * g + .11, 3.6, H_ - .4, 0, 1.5, 'TD')
    W.quad(-1.4, 1.4, 0, 2.9, .03, 'eS').frame(-1.6, 1.6, 0, 3.0, .16, .3, 'CE', 7).box(-.05, .05, 0, 2.8, 0, .1, 'CH', 3).box(-2, 2, 3.0, 3.22, 0, 1.5, 'CE').pic('i2', 0, .1, 2.6, 2.7, .05, 7, .5)
    top(h, W, b, fh); h.rear(4.9, floors, max(2, bays), fh, 1.1, b); h.sides(4.9, floors, fh, 2, b=b); return h
def t1(h, W, b, fh): W.shop(-7.2, -2.2, 'i2', 3.1, ('h8', 'G')); W.shutter(4.8, 4.2, 2.7, 's0'); h.hut(-3.5, 4, h.H - .3); h.tank(-3.4, -4, h.H - .3, 1.1, 'W'); h.units(1.6, 0, h.H - .3, 3); h.mast(-1, 5, h.H - .3)
flats('r_apt1', 15, 13, 23, 19, 4, 6, 'TT', 'panel', 'W', t1).done()
def t2(h, W, b, fh):
    for q in (-6.6, -4, 4, 6.6): W.box(q - 1.1, q + 1.1, 0, .7, 0, .5, 'CC', 3).win(q, 1.1, 1.6, 1.4, 5)
    [h.bush(b[1] + .3, q, .55, 'GR', 7, .55) for q in (-7.2, -6, -4.6, -3.4, 3.4, 4.6, 6, 7.2)]; h.hut(-3, 0, h.H - .3, 3.4, 5, 2.9); h.garden(-1, 3.4, -7.6, -3, h.H - .3); h.units(-4, -6, h.H - .3, 2); h.units(0, 5.6, h.H - .3, 3); h.mast(-3, 1.5, h.H + 2.6, 4)
flats('r_apt2', 18, 14, 29, 21, 5, 8, 'TW', 'glass', 'CH', t2).done()
def t3(h, W, b, fh): W.shutter(-3.5, 3.0, 2.7, 's3'); W.win(3.6, 1, 1.8, 1.5, 1); h.tank(-3, 2.6, h.H - .3, .95, 'T'); h.hut(-3.4, -2.6, h.H - .3); h.units(1.4, 1, h.H - .3, 2); [h.box(2.4, 2.46, q, q + .06, h.H - .3, h.H + 1.7, 'CH', 3) for q in (-4, 3.6)]; h.box(2.4, 2.44, -4, 3.6, h.H + 1.6, h.H + 1.64, 'CH', 1); [h.box(2.38, 2.46, -3.6 + i * 1.2, -2.7 + i * 1.2, h.H + .6, h.H + 1.62, ('W', 'PK', 'T', 'CE', 'W', 'Y')[i], 3) for i in range(6)]
flats('r_apt3', 11, 13, 17, 23, 3, 4, 'TB', 'bars', 'K', t3).done()
h = House('r_konbini', 14, 13, 6, 25); b = (-6.5, 3.4, -7, 7); h.body(4.9, 'W', b); h.parapet(4.9, .4, 'W', b); W = h.w('F', b); W.shop(-6.7, 6.7, 'i0', 3.5, None, 'CH', None, 'CH'); W.box(-7, 7, 3.45, 4.75, 0, .5, 'W'); [W.box(-7.01, 7.01, z, z + q, 0, .53, c) for z, q, c in ((3.5, .16, 'G'), (3.68, .1, 'O'), (4.36, .1, 'O'), (4.5, .22, 'G'))]; W.pic('h0', -2.6, 3.8, 2.4, .54, .56).pic('h0', 3.4, 3.8, 2.4, .54, .56)
h.box(3.4, 6.5, -7, 7, 0, .04, 'AS'); [h.box(3.9, 6.4, y - .06, y + .06, .04, .06, 'W', 3) for y in (-6.6, -3.9, -1.2)]; [h.box(3.9, 4.15, y - .8, y + .8, 0, .14, 'CC', 3) for y in (-5.3, -2.6)]
for i, c in enumerate(('R', 'B', 'W')): h.box(3.6, 4.3, 1.0 + i * .72, 1.66 + i * .72, 0, 1.2, c, 3)
h.box(5.6, 5.9, 6.0, 6.3, 0, 5.2, 'CH'); g = (5.4, 6.1, 5.1, 6.9); h.box(*g, 5.2, 6.8, 'W', 7, ''); [Wall(h, q, g).pic('h0', 0, 5.75, 1.6 if q in 'FB' else .6, .5, .03, 7, 1 if q in 'FB' else .4) for q in 'FBLR']; h.units(-3, -4, 4.9, 3); h.units(-3.4, 3.6, 4.9, 2); h.rear(1.6, 1, 2, b=b); h.done()
def slim(n, W_, H_, seed, floors, wall, shop, sg, top):
    h = House(n, W_, 13, H_, seed); fh = (H_ - 4.2) / floors; h.body(H_, wall); h.parapet(H_, .8, 'TD'); W = h.w('F'); W.shop(-W_ / 2 + .15, W_ / 2 - .15, shop, 3.3, sg); top(h, W, fh); h.rear(4.8, floors, 1, fh); h.sides(5, floors, fh, 2); return h
def sA(h, W, fh):
    for j in range(5): z = 4.7 + j * fh; W.box(-2.75, 2.75, z - .42, z - .2, 0, .3, 'CC').win(-.35, z + .2, 3.3, 1.7, (5, 7, 1, 2), 'K', 2, False)
    signs(h, 6, (6, 10), 1, .95, n=2); h.units(-2, 0, h.H, 2); h.mast(3, -1.5, h.H, 5); h.hut(-4.6, 0, h.H, 2.2, 2.4, 2.2)
slim('x_pencil', 5.5, 20, 27, 5, 'TT', 'i2', ('h15', 'PK'), sA).done()
def sB(h, W, fh): [W.balcony(-3.1, 1.0, 4.7 + j * fh, 1.0, 'TD', 'bars', 'K').win(2.0, 5.5 + j * fh, 1.0, 1.2) for j in range(4)]; signs(h, 5.2, (5,), 1, .9); h.tank(-3.6, 1.2, h.H, .9, 'CE'); h.units(1, -1, h.H, 2); h.garden(3, 5.8, -2.8, 2.8, h.H)
slim('x_slim', 6.6, 16, 29, 4, 'TB', 'i1', ('h1', 'R'), sB).done()
# ================================================================ Glass Street: neon
def stack(h, W, z, n, names, w=1.5): # a column of small signs, one for each floor
    for i in range(n): W.board('h%d' % names[i % len(names)], 0, z + i * (w / 4 + .14), w, None, .16)
h = House('n_zak1', 7.5, 14, 22, 31); h.body(21.4, 'TT'); h.parapet(21.4, 1.1, 'K'); W = h.w('F'); W.shop(-3.5, 1.6, 'i1', 3.3, ('h1', 'R')); W.quad(1.8, 3.6, 0, 3, .03, 'eC').frame(1.7, 3.7, 0, 3.1, .12, .2, 'CH', 3); [W.lantern(-3.2 + i * .85, 2.3, .55) for i in range(6)]
for j in range(5): z = 4.6 + j * 3.4; W.box(-3.75, 1.9, z - .3, z - .05, 0, .55, 'CC').win(-1.0, z + .1, 4.6, 2.2, (5, 2, 3, 7, 1), 'K', 3, False).box(-3.75, 1.9, z + .75, z + .82, .46, .54, 'CH', 1)
W.box(2.1, 3.75, 3.6, 21.2, 0, .9, 'D'); [W.board(f'h{k}', 2.92, 4.6 + i * 1.0, 1.5, .75, 1.0) for i, k in enumerate((14, 2, 9, 7, 1, 15))]; signs(h, 11.2, (0, 2), 1, 1.25, n=2); h.bill('a3', 5.8, 21.4, 7); h.units(-1, 0, 21.4, 3); h.tank(-4.6, 1.6, 21.4, 1); h.rear(4.8, 5, 2, 3.4); h.sides(5, 5, 3.4, 2); h.done()
h = House('n_zak2', 9, 14, 28, 33); h.body(27.2, 'TP'); h.parapet(27.2, 1.0, 'TD'); W = h.w('F'); W.shop(-4.3, 2.0, 'i1', 3.6, ('h14', 'K')); W.quad(2.3, 4.2, 0, 3, .03, 'eP').frame(2.2, 4.3, 0, 3.1, .12, .25, 'CH', 3); W.box(-4.5, -3.2, 5, 27, 0, .5, 'NV').box(3.2, 4.5, 5, 27, 0, .5, 'NV'); W.box(-3.24, -3.1, 5, 27, .1, .56, 'eP', 7).box(3.1, 3.24, 5, 27, .1, .56, 'eC', 7)
for j in range(6): z = 5.3 + j * 3.6; [W.win(q, z, 1.8, 2.5, (5, 7, 2, 3), 'CH', 0, False) for q in (-2.1, 0, 2.1)]; W.box(-3.1, 3.1, z - .7, z - .2, 0, .22, ('T', 'PK', 'Y', 'G', 'O', 'T')[j]).pic('h%d' % (2, 14, 9, 15, 8, 7)[j], 0, z - .68, 1.8, .45, .25)
signs(h, 7, (1, 3, 9), -1, 1.35, n=3); h.bill('a0', 5.6, 27.2, 8.6); h.hut(-4.4, 2.4, 27.2, 3, 3.4, 2.8); h.units(-1, -1.4, 27.2, 3); h.mast(-4.6, -2.6, 27.2, 6); h.rear(5, 6, 2, 3.6); h.sides(5.6, 6, 3.6, 2); h.done()
h = House('n_zak3', 10, 14, 19, 35); b = (-7, 7, -5, 3.2); h.body(18, 'TB', b); h.parapet(18, .9, 'CC', b); h.body(18.9, 'TD', (-7, 6.0, 3.2, 5)); W = h.w('F', b); W.shop(-3.9, 3.9, 'i2', 3.4, ('h15', 'PK'), aw=('T', 'CE'))
for j in range(4): z = 4.9 + j * 3.3; W.box(-4.1, 4.1, z - .5, z - .28, 0, .2, 'CC'); [W.win(q, z, 1.5, 1.7, None, 'CE') for q in (-2.8, 0, 2.8)]; W.ac(1.4 if j % 2 else -1.4, z - .1)
Q = h.w('F', (-7, 6.0, 3.2, 5)); [Q.quad(-.6, .6, 1 + i * 3.3, 3.4 + i * 3.3, .05, 'eW').frame(-.7, .7, .9 + i * 3.3, 3.5 + i * 3.3, .1, .12, 'K', 3) for i in range(5)]; W.board('a2', -.4, 15.4 - 14.6 + 17.6, 6.8, 3.4, .3); signs(h, 5, (4, 8), 1, 1.15, W=W, n=2); h.garden(-1, 4, -4, 1.4, 18); h.tank(-4.6, -1, 18, 1.1, 'O'); h.units(-3, 2, 18, 1); h.rear(4.8, 4, 2, 3.3, b=b); h.sides(5, 4, 3.3, 2, b=(-7, 7, -5, 5)); h.done()
h = House('n_karaoke', 13, 15, 25, 37); h.body(24, 'NV'); h.parapet(24, 1, 'P'); W = h.w('F'); W.shop(-6.2, 6.2, 'i3', 4.0, None, 'CH'); W.box(-6.5, 6.5, 4.0, 5.6, 0, 1.6, 'P'); W.pic('h2', 0, 4.2, 5, 1.25, 1.64); [W.box(-6.2 + i * .78, -5.9 + i * .78, 3.85, 4.0, 1.2, 1.5, ('eY', 'eP')[i % 2], 1, True) for i in range(16)]
for j in range(5):
    z = 6.4 + j * 3.5; W.box(-4.0, 6.5, z - .35, z - .12, 0, .5, 'PK'); [W.win(q, z + .1, 1.75, 2.3, (2, 3, 5, 0), 'CH', 0, False) for q in (-2.7, -.5, 1.7, 3.9)]; W.box(5.4, 6.1, z, z + 2.7, 0, .4, ('eP', 'eC', 'eY')[j % 3], 7)
W.box(-6.5, -4.2, 5.6, 24.6, 0, 1.0, 'P'); W.hang('v1', -5.35, 8, 2.6, 'K', 1.0); h.tube((6.2, 3.4, 25), (6.2, 3.4, 28.4), .45, 'CH', 10); h.ball(6.2, 3.4, 29.6, 1.35, 'D', n=10); h.tube((5.4, 3.4, 27.6), (7.0, 3.4, 27.6), .1, 'CH', 6); h.bill('a2', 5.6, 24, 7, -2.4); h.units(-3, 2, 24, 3); h.hut(-4.6, -3.6, 24, 3, 4); h.rear(5.2, 5, 3, 3.5); h.sides(5.6, 5, 3.5, 2); h.done()
h = House('n_pachinko', 16, 15, 15, 39); h.body(14, 'TW'); h.parapet(14, 1.4, 'Y'); W = h.w('F'); W.shop(-7.7, 7.7, 'i3', 4.2, None, 'Y'); W.box(-8, 8, 4.3, 13.6, 0, .7, 'MR'); W.pic('h7', 0, 8.2, 12, 3, .74)
for i in range(13): a = pi * i / 12; [h.box(8.2, 8.34, -6.9 * math.cos(a) - .22, -6.9 * math.cos(a) + .22, 7.6 + 5.2 * math.sin(a) - .22, 7.6 + 5.2 * math.sin(a) + .22, ('eY', 'eP', 'eC')[i % 3], 3, 'k')]
for i in range(20): W.box(-7.7 + i * .8, -7.35 + i * .8, 4.45, 4.8, .7, .8, ('eY', 'eR')[i % 2], 3)
for i in range(20): W.box(-7.7 + i * .8, -7.35 + i * .8, 13.0, 13.35, .7, .8, ('eR', 'eY')[i % 2], 3)
for y in (-7.4, 7.4): h.box(7.5, 8.5, y - .5, y + .5, 0, 18, 'Y'); [h.box(8.5, 8.6, y - .36, y + .36, .8 + k * 1.7, 2.0 + k * 1.7, ('eP', 'eC')[k % 2], 3, 'k') for k in range(10)]; h.ball(8, y, 18.8, .85, 'eY', n=8)
h.units(-2, 3, 14, 4); h.units(-5, -3, 14, 3); h.rear(5, 3, 3); h.done()
h = House('n_cinema', 19, 16, 18, 41); b = (-8, 6.2, -9.5, 9.5); h.body(17, 'TB', b); h.parapet(17, 1.2, 'CC', b); W = h.w('F', b); W.quad(-9, 9, 0, 4.2, .03, 'K'); W.pic('i2', -4.6, .1, 5.4, 3.6, .06, 7, .75).pic('i3', 4.6, .1, 5.4, 3.6, .06, 7, .75); [W.box(q - .15, q + .15, 0, 4.2, 0, .3, 'Y') for q in (-9.2, -7.4, -1.7, 1.7, 7.4, 9.2)]; [W.pic(f'p{i}', q, 1.0, 1.3, 1.95, .1) for i, q in enumerate((-8.3, 8.3, -.8, .8))]
W.box(-9.3, 9.3, 4.2, 5.9, 0, 2.4, 'MR'); W.pic('h3', 0, 4.35, 5.6, 1.4, 2.44); [W.box(-9.1 + i * .87, -8.8 + i * .87, 4.05, 4.2, 1.9, 2.2, 'eY', 1, True) for i in range(22)]; [W.box(-9.1 + i * .87, -8.8 + i * .87, 5.6, 5.8, 2.4, 2.46, 'eY', 3) for i in range(22)]
for i, n in enumerate(('a0', 'a1')): W.board(n, -3.9 + i * 7.8, 7.4, 7.2, 3.6, .3, 'Y')
W.box(-9.5, 9.5, 12.4, 12.8, 0, .4, 'CC'); [W.win(-7.6 + i * 3.8, 13.4, 1.9, 2.1, (5, 7), 'CC') for i in range(5)]; W.hang('v13', 9.0, 7.2, 2.2, 'MR', .4); h.hut(-4, -4, 17, 4, 5, 3); h.units(-3, 4, 17, 4); h.rear(6, 3, 4, 3.6, b=b); h.done()
h = House('n_capsule', 11, 14, 27, 43); core = (-6, 2, -1.8, 1.8); h.body(27, 'CD', core); h.body(3.6, 'TD', (-6.5, 4.8, -5, 5)); W = h.w('F', (-6.5, 4.8, -5, 5)); W.shop(-4.8, 4.8, 'i0', 3.2, ('k3', 'K')); W.box(-5, 5, 3.0, 3.9, 0, .5, 'K').pic('h4', 0, 3.1, 2.8, .7, .54)
for j in range(8):
    for i, (x, y) in enumerate(((3.6, -3.4), (3.6, 0), (3.6, 3.4), (-.2, -3.6), (-.2, 3.6), (-3.9, -3.6), (-3.9, 3.6))):
        if h.R.random() < .07: continue
        z = 4.2 + j * 2.75; o = (h.R.random() - .3) * .7; f_ = i < 3; c = (x - 1.7 + (o if f_ else 0), x + 1.7 + (o if f_ else 0), y - 1.6 - (o if y < 0 and not f_ else 0), y + 1.6 + (o if y > 0 and not f_ else 0)); h.box(*c, z, z + 2.45, 'TW', 7, ''); V = Wall(h, 'F' if f_ else 'R' if y < 0 else 'L', c); on = h.R.choice(('eS', 'eS', 'GL', 'eC')); P_ = [(1.0 * math.cos(2 * pi * k / 14), 1.0 * math.sin(2 * pi * k / 14)) for k in range(14)]
        h.face([V.P(a * .8, z + 1.25 + q * .8, .1) for a, q in P_], on, 3); h.face([V.P(a * .84, z + 1.25 + q * .84, .04) for a, q in P_[::3]], on, 4); [h.face([V.P(*[(P_[k][0]), z + 1.25 + P_[k][1]], .16), V.P(P_[(k + 1) % 14][0], z + 1.25 + P_[(k + 1) % 14][1], .16), V.P(P_[(k + 1) % 14][0] * .78, z + 1.25 + P_[(k + 1) % 14][1] * .78, .13), V.P(P_[k][0] * .78, z + 1.25 + P_[k][1] * .78, .13)], 'GY', 3) for k in range(14)]; V.box(-1.5, 1.5, z + .06, z + .14, 0, .05, 'CD', 1)
h.tank(-3, 0, 27, 1.2, 'W'); h.mast(0, 0, 27, 6); h.done()
h = House('n_hotel', 12, 14, 31, 45); h.body(30, 'TW'); h.parapet(30, 1.2, 'PK'); W = h.w('F'); W.quad(-5.8, 5.8, 0, 3.8, .03, 'MR').pic('i2', 0, .1, 4.4, 3.2, .06, 7, .7); [W.box(q - .3, q + .3, 0, 4, 0, .8, 'W') for q in (-5.6, -2.8, 2.8, 5.6)]; W.box(-6, 6, 3.9, 5.2, 0, 1.5, 'NV').pic('h4', 0, 4.02, 4.2, 1.05, 1.54); W.quad(-5, -3.4, .4, 3, .05, 'eP').quad(3.4, 5, .4, 3, .05, 'eP')
for j in range(7):
    z = 6.4 + j * 3.3; W.box(-6, 6, z - .55, z - .35, 0, .25, 'PK')
    for q in (-4.3, -1.45, 1.45, 4.3): W.win(q, z, 1.5, 1.8, (0, 0, 1, 2), 'CE', 1, True); W.slope(q - 1, q + 1, z + 2.35, 0, z + 2.0, .7, .06, 'MR', 1)
for q in (-5.9, 5.9): W.box(q - .1, q + .1, 5.2, 30.8, 0, .4, 'eP')
W.hang('v6', -5.2, 9, 2.4, 'NV', .3); h.face([(6.6, 3 + 2.2 * math.cos(2 * pi * i / 18), 33.4 + 2.2 * math.sin(2 * pi * i / 18)) for i in range(18)], 'eY'); h.face([(6.68, 3.9 + 1.8 * math.cos(2 * pi * i / 18), 33.9 + 1.8 * math.sin(2 * pi * i / 18)) for i in range(18)], 'NV'); h.box(6.3, 6.5, 2.9, 3.1, 30, 33, 'M', 3); h.units(-2, -2, 30, 3); h.hut(-4, 3, 30, 3, 4); h.rear(5.4, 7, 3, 3.3); h.sides(6.4, 7, 3.3, 2); h.done()
# ================================================================ Centre Cross: offices and towers
def office(n, W_, D_, H_, seed, fl, bays, wall, style, foot=5.2):
    h = House(n, W_, D_, H_, seed); fh = (H_ - foot - 1.2) / fl; h.body(H_ - 1, wall); h.parapet(H_ - 1, 1.1, 'TD')
    for side in 'FBLR':
        W = h.w(side); k = bays if side in 'FB' else max(2, round(bays * W.w / W_)); g = (W.w - .8) / k
        for j in range(fl):
            z = foot + .3 + j * fh
            for i in range(k):
                u = -W.w / 2 + .4 + (i + .5) * g
                if style == 'strip': W.pic('w%d' % h.R.choice((5, 7, 1, 5, 7)), u, z + .7, g - .08, fh - 1.1, .05)
                else: W.win(u, z + .5, g - .85, fh - 1.2, (5, 7, 1, 5), 'K' if style == 'grid' else 'CE', 1 if g > 2.5 else 0, style != 'grid')
            if style == 'strip': W.box(-W.w / 2, W.w / 2, z + .52, z + .68, 0, .22, 'CC', 3)
        if style == 'grid': [W.box(-W.w / 2 + .4 + i * g - .17, -W.w / 2 + .4 + i * g + .17, foot, H_ - 1.4, 0, .4, 'TD') for i in range(k + 1)]
        if style == 'fin': [W.box(-W.w / 2 + .4 + i * g - .28, -W.w / 2 + .4 + i * g + .28, foot, H_ - 1.4, 0, .22, 'CC') for i in range(k + 1)]
    h.band(foot - .55, .5, 'CC', .35); W = h.w('F'); W.quad(-W_ / 2 + .4, W_ / 2 - .4, 0, foot - .6, .03, 'K'); n_ = max(3, round(W_ / 3.4)); g = (W_ - 1) / n_
    for i in range(n_): u = -W_ / 2 + .5 + (i + .5) * g; W.pic(('i2', 'i0', 'i1')[i % 3] if i != n_ // 2 else 'w5', u, .12, g - .5, foot - 1.0, .06, 7, .42 if i != n_ // 2 else 1)
    [W.box(-W_ / 2 + .5 + i * g - .24, -W_ / 2 + .5 + i * g + .24, 0, foot - .5, 0, .5, 'TD') for i in range(n_ + 1)]; W.box(-g / 2 - .4, g / 2 + .4, foot - 1.5, foot - 1.2, 0, 2.2, 'CH'); return h
h = office('d_office1', 15, 15, 38, 51, 9, 5, 'TW', 'grid'); h.hut(-3.4, 0, 37, 4.4, 7, 3.4); h.units(2.4, -3.6, 37, 3); h.units(2.4, 3.6, 37, 3); h.mast(-3.4, 2, 40.4, 6); h.w('F').board('h5', 4.2, 35.2, 5, 1.25, .5); h.done()
h = office('d_office2', 18, 16, 50, 53, 12, 6, 'TP', 'strip'); h.body(53.4, 'TD', (-6, 3, -6, 6), 49); h.parapet(53.4, .7, 'CC', (-6, 3, -6, 6)); h.units(-1.5, 0, 53.4, 4); h.mast(-4, -4, 53.4, 8); h.bill('a1', 7.0, 49, 10); h.done()
h = office('d_office3', 13, 15, 32, 55, 8, 4, 'TB', 'fin'); h.garden(1, 6.4, -5.6, 5.6, 31); h.hut(-4, 0, 31, 3.6, 6); h.tank(-3.6, -4.6, 31, 1.1); h.w('F').hang('v3', 6.1, 8, 1.7, 'K', .3); h.done()
def tower(n, W_, D_, H_, seed, fl, top):
    h = House(n, W_, D_, H_, seed); p = (-D_ / 2, D_ / 2, -W_ / 2, W_ / 2); t = (-D_ / 2 + 1.2, D_ / 2 - 1.8, -W_ / 2 + 1.5, W_ / 2 - 1.5); h.body(8.6, 'TD', p); h.parapet(8.6, .8, 'CC', p); h.body(H_ - 5, 'NV', t, 8.6); fh = (H_ - 14.6) / fl
    for side in 'FBLR':
        W = h.w(side, t); k = 5 if side in 'FB' else 4; g = W.w / k
        for j in range(fl):
            for i in range(k): W.pic('w%d' % h.R.choice((5, 7, 7, 1, 5)), -W.w / 2 + (i + .5) * g, 9.3 + j * fh, g - .16, fh - .55, .06)
            W.box(-W.w / 2, W.w / 2, 9.3 + j * fh - .5, 9.3 + j * fh - .08, 0, .16, 'TW')
        for i in range(k + 1): W.box(-W.w / 2 + i * g - .13, -W.w / 2 + i * g + .13, 8.6, H_ - 5, 0, .34, 'TW')
    W = h.w('F'); W.quad(-W_ / 2 + .5, W_ / 2 - .5, .1, 7.2, .03, 'K'); n_ = 6; g = (W_ - 1) / n_
    for i in range(n_): u = -W_ / 2 + .5 + (i + .5) * g; W.pic(('i2', 'i0', 'w5', 'w5', 'i1', 'i2')[i], u, .2, g - .4, 3.4, .06, 7, .5 if i not in (2, 3) else 1).pic('w5', u, 4.2, g - .4, 2.8, .06); W.box(u - g / 2 - .16, u - g / 2 + .16, 0, 7.4, 0, .45, 'TW')
    W.box(-W_ / 2, W_ / 2, 3.7, 4.05, 0, .5, 'CC').box(-4, 4, 3.9, 4.3, 0, 2.6, 'CH'); h.w('L').row(1, 4, 2.2, 2.4, 1, k=5).row(5, 4, 2.2, 1.9, 1, k=5); h.w('R').row(1, 4, 2.2, 2.4, 1, k=5).row(5, 4, 2.2, 1.9, 1, k=5); h.w('B').shutter(-4, 4.5, 3.6, 's0').row(5, 4, 2.2, 1.9, 1, k=5); top(h, t); return h
def tA(h, t): H_ = h.H; h.parapet(H_ - 5, 1.6, 'TW', t); b = (t[0] + 2, t[1] - 2, t[2] + 2.5, t[3] - 2.5); h.body(H_ - 1, 'TD', b, H_ - 5); h.parapet(H_ - 1, .8, 'CC', b); h.band(H_ - 1.6, .3, 'eC', .12, b); h.units(-1, 0, H_ - 1, 4); h.mast(-2, 4, H_ - 1, 11); h.w('F', t).pic('k0', 0, H_ - 9.6, 3.6, 3.6, .5); [h.box(x - .1, x + .1, y - .1, y + .1, H_ - 3.4, H_ - 3.1, 'eR') for x in t[:2] for y in t[2:]]
tower('d_tower1', 21, 17, 72, 61, 16, tA).done()
def tB(h, t):
    H_ = h.H; h.parapet(H_ - 5, 1.2, 'TW', t); z = H_ - 5
    for i in range(3): k = 1.3 + i * 1.7; b = (t[0] + k, t[1] - k, t[2] + k * 1.1, t[3] - k * 1.1); h.body(z + 2.4, 'TW', b, z); h.band(z + 1.7, .25, 'eY', .1, b); z += 2.4
    h.tube((0, 0, z), (0, 0, z + 15), .35, 'CH', 8, 7, .08); [h.tube((0, 0, z + 4 + i * 3), (0, 0, z + 4.4 + i * 3), .75 - i * .15, 'R', 10, 3) for i in range(3)]; h.ball(0, 0, z + 15, .3, 'eR', n=6); [h.box(x - .1, x + .1, y - .1, y + .1, H_ - 3.8, H_ - 3.5, 'eR') for x in t[:2] for y in t[2:]]
tower('d_tower2', 22, 18, 92, 63, 21, tB).done()
h = House('d_dept', 25, 17, 31, 65); h.body(30, 'CE'); h.parapet(30, 1.3, 'TD'); W = h.w('F'); W.quad(-12.2, 12.2, 0, 4.7, .03, 'K'); [W.pic(('i2', 'i0', 'i2', 'i1', 'i2')[i], -9.6 + i * 4.8, .15, 4.2, 4.1, .06, 7, .5) for i in range(5)]; [W.box(-12 + i * 4.8 - .3, -12 + i * 4.8 + .3, 0, 4.8, 0, .6, 'TD') for i in range(6)]; W.awning(-11.7, 11.7, 4.7, 1.6, 'MR', 'CE', 20)
for side in 'FLRB':
    V = h.w(side); k = 7 if side in 'FB' else 4; g = V.w / k
    for j in range(5): V.box(-V.w / 2, V.w / 2, 5.4 + j * 4.7, 5.8 + j * 4.7, 0, .3, 'TD'); [V.win(-V.w / 2 + (i + .5) * g, 6.6 + j * 4.7, 1.9, 2.6, (5, 7, 2, 0), 'BR', 1) for i in range(k) if side != 'F' or j == 0 or abs(i - 3) > 1 or j == 4]
    [V.box(-V.w / 2 + i * g - .22, -V.w / 2 + i * g + .22, 5.4, 29.5, 0, .35, 'TD') for i in range(k + 1) if side != 'F' or abs(i - 3.5) > 1.6]
W.box(-4.6, 4.6, 10.6, 24.2, 0, .5, 'MR'); [W.pic(n, q, 11.4, 2.7, 11.6, .54) for n, q in (('v8', -99),) if q > -50]; W.pic('h6', 0, 21.4, 8, 2, .55); [W.box(q - 1.25, q + 1.25, 11.4, 20.6, .5, .62, c).pic(n, q, 13.8, 2.3, 3.45, .66) for q, c, n in ((-2.9, 'Y', 'p0'), (0, 'T', 'p1'), (2.9, 'PK', 'p3'))]; h.box(7.4, 8.2, -5, 5, 30, 33.6, 'MR'); h.w('F', (7, 8.2, -5, 5)).pic('h6', 0, 30.7, 9, 2.25, .04)
h.garden(-1, 6, 6, 11.8, 30); h.garden(-1, 6, -11.8, -6, 30); h.tube((-3, 0, 30), (-3, 0, 31), 3.4, 'O', 12); h.tube((-3, 0, 31), (-3, 0, 33.4), .2, 'CH', 6, 3); h.tube((-3, 0, 33.2), (-3, 0, 34.8), 3.6, 'R', 12, 7, .2); h.units(-6, 7, 30, 3); h.hut(-6, -7, 30, 3, 5); h.done()
h = House('d_bank', 16, 15, 17, 67); h.body(16, 'TB'); h.parapet(16, 1.2, 'CC'); W = h.w('F'); W.box(-8, 8, 0, .9, 0, .5, 'CC'); W.quad(-7.4, 7.4, .9, 8.4, .03, 'CD'); [W.win(q, 1.6, 2.2, 5.8, (5, 2), 'CE', 1) for q in (-5.2, 5.2)]; [h.tube((8.0, y, .9), (8.0, y, 8.6), .5, 'CE', 10, 7, .42) for y in (-7, -2.5, 2.5, 7)]; [h.box(7.4, 8.6, y - .62, y + .62, q, q + .4, 'CE') for y in (-7, -2.5, 2.5, 7) for q in (.7, 8.4)]; W.box(-8.2, 8.2, 8.8, 10.2, 0, 1.2, 'CC').pic('h5', 0, 8.95, 4.4, 1.1, 1.24); W.door(0, 2.4, 3.6, 'WO', 6)
h.face([(8.7, -8.2, 10.2), (8.7, 8.2, 10.2), (8.7, 0, 13)], 'CC'); h.face([(7.5, -8.2, 10.2), (7.5, 0, 13), (8.7, 0, 13), (8.7, -8.2, 10.2)], 'CD'); h.face([(7.5, 0, 13), (7.5, 8.2, 10.2), (8.7, 8.2, 10.2), (8.7, 0, 13)], 'CD'); Wall(h, 'F', (7.5, 8.7, -1, 1)).pic('k0', 0, 10.5, 1.6, 1.6, .05); W.row(13.2, 6, 1.3, 1.6, .6, k=(5, 7), fr='CE'); h.sides(2, 4, 3.8, 3, 1.6, 'CE', hh=2.2); h.rear(2, 4, 3, 3.6); h.units(-3, 3, 16, 3); h.hut(-3, -4, 16, 3, 4); h.box(6.5, 6.6, -.05, .05, 17, 22, 'CH', 3); h.box(6.5, 6.55, .05, 2.4, 20.2, 21.8, 'R', 3); h.done()
# ================================================================ Harbour
def arches(W, z, n, w, hh, k=(7, 5, 2)): # tall brick arches
    for i in range(n):
        u = -W.w / 2 + (i + .5) * W.w / n; W.win(u, z, w, hh, k, 'CE', 2, True, t=.12); [W.h.face([W.P(u, z + hh, .09), W.P(u + w / 2 * math.cos(pi * a / 6), z + hh + .1 + w / 2 * .7 * math.sin(pi * a / 6), .09), W.P(u + w / 2 * math.cos(pi * (a + 1) / 6), z + hh + .1 + w / 2 * .7 * math.sin(pi * (a + 1) / 6), .09)], 'CE', 7) for a in range(6)]
h = House('h_brick1', 15, 15, 12, 71); h.body(9, 'TB'); h.gable(h.b, 9, 3.2, .3, 'RF', 'TB', ax='x'); W = h.w('F'); arches(W, 1.2, 4, 2.0, 2.6); W.box(-7.5, 7.5, 5.3, 5.6, 0, .2, 'CE'); arches(W, 6.1, 4, 1.8, 1.6); W.door(0, 1.8, 2.7, 'G', 2); W.board('h9', 0, 9.7, 3.6, .9, .2, 'BR').slope(-1.6, 1.6, 3.6, 0, 3.2, 1.4, .08, 'G', 3); [W.lantern(q, 3.0, .4, 'eS', .15) for q in (-3.75, 3.75)]; h.sides(1.6, 2, 4.4, 3, 1.5, 'CE', hh=2); h.rear(1.6, 2, 4, 4.4)
for y in (-6, -3.2, 3.2, 6): h.tube((8.4, y, 0), (8.4, y, .72), .05, 'K', 5, 1); h.tube((8.4, y, .72), (8.4, y, .76), .42, 'W', 8, 3)
h.done()
h = House('h_brick2', 20, 16, 13, 73)
for k in (0, 1):
    b = (-8, 7, -10 + k * 10, k * 10); h.body(8.6, 'TB', b); h.gable(b, 8.6, 3.6, .25, 'RR', 'TB', ax='x'); W = h.w('F', b); W.pic('s1' if k else 's2', 0, .1, 4.6, 4.4, .08).frame(-2.5, 2.5, 0, 4.7, .2, .18, 'K', 3); [W.box(q - .1, q + .1, 4.9, 5.05, .1, .3, 'CH', 1) for q in (-2, 2)]; W.box(-2.8, 2.8, 4.9, 5.1, 0, .25, 'K'); W.win(-3.7, 1.4, 1.2, 2.2, (7, 5), 'CE').win(3.7, 1.4, 1.2, 2.2, (7, 5), 'CE').win(0, 6.2, 2.6, 1.7, 7, 'CE', 3); W.box(-.6, .6, 9.6, 10.8, 0, .12, 'CE').win(0, 9.7, .9, .9, 2, 'CE')
    h.rear(1.8, 2, 2, 3.6, b=b)
h.box(7, 8, -10, 10, 0, 1.0, 'CC'); h.box(7.6, 8.02, -10, 10, .7, .95, 'Y', 3); h.sides(2, 2, 3.4, 3, 1.3, 'CE', b=(-8, 7, -10, 10)); [h.box(7.2, 7.9, y, y + .8, 1.0, 1.7, c, 3) for y, c in ((-9.4, 'WL'), (-8.4, 'WL'), (8.2, 'T'))]; h.done()
h = House('h_fish', 14, 14, 8.5, 75); b = (-7, 1.6, -7, 7); h.body(6.4, 'CM', b); h.gable((-7, 6.8, -7, 7), 6.4, 2.0, .3, 'CM', 'TW'); [h.box(6.2, 6.5, y - .15, y + .15, 0, 6.4, 'T') for y in (-6.8, -2.3, 2.3, 6.8)]; h.box(6.1, 6.6, -7, 7, 5.4, 6.5, 'T'); W = h.w('F', b); W.quad(-6.8, 6.8, 0, 4.6, .03, 'eS').pic('i1', -3.4, .1, 6.6, 3.6, .06).pic('i0', 3.4, .1, 6.6, 3.6, .06); Q = h.w('F', (0, 6.6, -7, 7)); Q.pic('h10', 0, 5.45, 4.0, 1.0, .05); [Q.lantern(-6 + i * 2, 4.4, -.4, 'eS', .24) for i in range(7)]
for i in range(6):
    y = -5.8 + i * 2.3; h.box(3.2, 5.2, y - .9, y + .9, 0, .85, 'T'); h.box(3.3, 5.1, y - .8, y + .8, .85, .95, 'W', 3); [h.box(3.5 + q * .5, 3.8 + q * .5, y - .6, y + .5, .95, 1.03, ('CH', 'O', 'PK')[(i + q) % 3], 1) for q in range(3)]
h.rear(1.6, 1, 3, b=b); h.done()
h = House('h_crab', 12, 14, 13, 77); b = (-7, 6, -6, 6); h.body(12, 'TS', b); h.parapet(12, 1.0, 'O', b); W = h.w('F', b); W.shop(-5.8, 5.8, 'i1', 3.6, ('h11', 'O')); [W.win(q, 5.6 + j * 3.4, 1.9, 1.5, (2, 3, 6), 'CE') for j in (0, 1) for q in ((-4.4, 4.4) if j == 0 else (-4.4, -1.5, 1.5, 4.4))]; [W.lantern(-5.4 + i * 1.2, 2.5, .6) for i in range(10)]
c = (6.9, 0, 6.6); h.ball(*c, 1.6, 'R', (.55, 1.35, .75), 12); [h.ball(7.6, s_ * .55, 7.8, .24, 'W', n=7) for s_ in (-1, 1)]; [h.ball(7.8, s_ * .55, 7.8, .12, 'K', n=5, lv=3) for s_ in (-1, 1)]
for s_ in (-1, 1): # the crab over the door
    h.tube((6.9, s_ * 1.8, 7), (7.1, s_ * 3.2, 8.2), .3, 'R', 7); h.ball(7.1, s_ * 3.7, 8.9, .85, 'R', (.6, .8, 1), 8); h.box(6.9, 7.3, s_ * 3.7 - .1, s_ * 3.7 + .1, 9.2, 9.9, 'CE', 3); [(h.tube((6.8, s_ * 1.6, 6.3 - k * .3), (7.2, s_ * (3.2 - k * .2), 6.5 - k * .7), .15, 'R', 5), h.tube((7.2, s_ * (3.2 - k * .2), 6.5 - k * .7), (7.0, s_ * (3.7 - k * .2), 5.6 - k * .7), .13, 'R', 5, 7, .04)) for k in range(3)]
h.units(-3, 2, 12, 3); h.tank(-4, -3, 12, 1); h.rear(4.6, 2, 3, b=b); h.sides(5, 2, 3.2, 2, b=b); h.done()
h = House('h_cold', 18, 15, 15, 79); b = (-7.5, 5.6, -9, 9); h.body(14, 'TP', b); h.parapet(14, .8, 'NV', b); W = h.w('F', b); W.board('h12', 0, 10.4, 9, 2.25, .2, 'W'); W.box(-9, 9, 8.6, 9.0, 0, .12, 'NV').box(-9, 9, 13, 13.6, 0, .14, 'NV'); h.box(5.6, 7.3, -9, 9, 0, 1.1, 'CC'); h.box(7.1, 7.34, -9, 9, .75, 1.0, 'Y', 3); W.slope(-9, 9, 5.6, 0, 5.1, 2.0, .14, 'NV')
for i in range(4): u = -6.6 + i * 4.4; W.pic(f's{i % 2}', u, 1.15, 3.2, 3.2, .06).frame(u - 1.75, u + 1.75, 1.1, 4.5, .16, .3, 'K', 3).box(u - .4, u + .4, 4.65, 5.0, 0, .1, ('Y', 'W')[i % 2], 3); [W.box(u + q - .12, u + q + .12, .3, .95, 1.7, 1.85, 'K', 1) for q in (-1.3, 1.3)]
[W.win(-7 + i * 3.5, 6.6, 1.6, 1.0, (5, 7)) for i in range(5)]; h.units(-3, -4, 14, 4); h.units(1, 4, 14, 4); h.tube((-5, 5.5, 14), (-5, 5.5, 18), .5, 'CH', 8); h.rear(2, 3, 4, 4, b=b); h.sides(9, 1, 3, 3, b=b); h.done()
# ================================================================ East Works
h = House('i_ware', 21, 17, 10.5, 81); b = (-8.5, 7, -10.5, 10.5); h.body(8, 'CM', b); h.gable(b, 8, 2.3, .4, 'CM', 'CM', ax='x'); W = h.w('F', b); W.box(-10.5, 10.5, 0, 1.1, 0, .08, 'CC'); W.quad(-10.5, 10.5, 5.7, 6.5, .06, 'TW').pic('m0', 0, 6.3, 5.4, 2.5, .12); [W.shutter(q, 4.6, 4.4, n) for q, n in ((-7, 's0'), (0, 's1'), (7, 's0'))]; [W.box(q - .14, q + .14, 0, 1.2, .5, .8, 'Y', 3) for q in (-9.6, -4.4, -2.6, 2.6, 4.4, 9.6)]; [W.box(q - .5, q + .5, 5.0, 5.2, 0, .7, 'eW', 3) for q in (-7, 0, 7)]
for q in (-5, 5): h.tube((-1, q, 9.4), (-1, q, 10.8), .55, 'CH', 8); h.tube((-1, q, 10.8), (-1, q, 11.2), .8, 'CC', 8, 7, .3)
h.sides(5, 1, 3, 4, 2.2, 'CD', b=b); h.rear(5, 1, 4, 3, 2.2, b=b); h.box(7.1, 8.4, -10.4, -9.2, 0, 1.0, 'WL', 3); h.box(7.2, 8.2, -9.1, -8.3, 0, .6, 'T', 3); h.done()
h = House('i_factory', 23, 17, 14, 83); b = (-8.5, 6.8, -11.5, 11.5); h.body(7.5, 'TB', b); W = h.w('F', b); n = 4; g = 23 / n # saw-tooth roof
for i in range(n): y0 = -11.5 + i * g; y1 = y0 + g; h.face([(6.8, y0, 7.5), (6.8, y1, 7.5), (6.8, y0, 10.6)], 'TB'); h.face([(-8.5, y1, 7.5), (-8.5, y0, 7.5), (-8.5, y0, 10.6)], 'TB'); h.face([(-8.5, y0, 10.6), (6.8, y0, 10.6), (6.8, y1, 7.5), (-8.5, y1, 7.5)], 'CR'); h.face([(6.8, y0, 7.5), (6.8, y0, 10.6), (-8.5, y0, 10.6), (-8.5, y0, 7.5)], 'CD'); V = Wall(h, 'R', (-8.5, 6.8, y0, y1)); [V.pic('w7', -7.65 + (k + .5) * 3.06, 8.0, 2.7, 2.1, .05) for k in range(5)]
[W.win(-10 + i * 2.86, 4.2, 2.1, 2.2, (7, 5), 'G', 2) for i in range(8)]; W.shutter(-6.6, 5, 3.6, 's0'); W.door(-1.6, 1.2, 2.2, 'G', 5); W.board('h13', 5.5, .9, 7, 1.75, .2, 'K'); W.pipe(3.0, .2, 7.4, 'CR', .14); h.tube((-5.6, 9.4, 0), (-5.6, 9.4, 19), .95, 'R', 10, 7, .7); [h.tube((-5.6, 9.4, q), (-5.6, 9.4, q + 1.2), .93, 'W', 10, 7, .9) for q in (14, 16.6)]; h.rear(3.6, 1, 6, w=2, b=b); h.sides(3.6, 1, 3, 4, 2, 'G', b=b); h.tube((7.6, 6, 0), (7.6, 6, 3.6), .9, 'CC', 9); h.tube((7.6, 8.2, 0), (7.6, 8.2, 3.6), .9, 'CC', 9); h.done()
h = House('i_tank', 14, 14, 13, 85); h.box(-7, 7, -7, 7, 0, .08, 'CD')
for x, y, r, H_, c in ((-3.2, -3.4, 3.1, 11, 'W'), (-3.2, 3.6, 3.0, 9, 'T'), (3.4, 4.2, 2.2, 7, 'W')): h.tube((x, y, 0), (x, y, H_), r, c, 16); h.tube((x, y, H_), (x, y, H_ + 1), r * 1.02, 'CC', 16, 7, .3); [h.tube((x, y, z), (x, y, z + .18), r + .1, 'CD', 16, 3) for z in (H_ * .33, H_ * .66)]; h.box(x + r, x + r + .1, y - .3, y + .3, 0, H_ + .9, 'Y', 3); h.tube((x, y, H_ * .8), (x, y, H_ * .8 + .7), r + .04, 'R', 16)
for z in (1.4, 2.0, 2.6): h.tube((.4, -6.4, z), (.4, 6.4, z), .16, ('Y', 'CH', 'CR')[int(z)], 6, 3); h.tube((-2, -.4, z), (6.4, -.4, z + .3), .14, 'CH', 6, 3)
b = (2, 6, -6, -2); h.body(3.4, 'TS', b); h.parapet(3.4, .3, 'CC', b); h.w('F', b).win(-.8, 1.2, 1.5, 1.1, 5).door(1.2, .9, 2.1, 'B'); h.w('L', b).win(0, 1.2, 1.5, 1.1, 5); h.tube((5.6, 1, 0), (5.6, 1, 17), .3, 'CH', 7); h.ball(5.6, 1, 17.4, .5, 'eR', n=6)
for y0, y1 in ((-7, -1.8), (1.8, 7)): [h.box(6.85, 6.95, y0 + q * (y1 - y0) / 3 - .05, y0 + q * (y1 - y0) / 3 + .05, 0, 2, 'CH', 3) for q in range(4)]; h.box(6.86, 6.94, y0, y1, 1.9, 2, 'CH', 3); h.box(6.86, 6.94, y0, y1, .9, 1.0, 'CH', 3)
h.done()
h = House('i_garage', 14, 14, 8, 87); b = (-7, 4, -7, 7); h.body(7, 'TS', b); h.parapet(7, .6, 'CC', b); W = h.w('F', b); W.box(-7, 7, 4.7, 6.6, 0, .4, 'Y'); W.pic('m1', -3.4, 4.75, 3.7, 1.75, .44).pic('h13', 2.9, 5.0, 5.2, 1.3, .44)
for i in range(2): u = -4.4 + i * 5.0; W.quad(u - 2.1, u + 2.1, 0, 4.0, .02, 'D').quad(u - 1.9, u + 1.9, 3.3, 3.6, .05, 'eW').frame(u - 2.3, u + 2.3, 0, 4.3, .2, .25, 'CC', 7).box(u - 2.1, u + 2.1, 3.7, 4.1, 0, .2, 'CD', 3); W.box(u - 1.9, u - 1.0, 0, 1.3, .02, .5, 'R', 3).box(u + .9, u + 1.9, 1.4, 1.5, .02, .4, 'CH', 1); [W.box(u + .9 + q * .34, u + 1.15 + q * .34, 1.5, 1.9, .05, .3, ('Y', 'T', 'O')[q], 1) for q in range(3)]
W.shop(3.6, 6.8, 'i0', 3.6, None, 'CH'); h.box(4, 7, -7, 7, 0, .04, 'CC')
for i in range(3): [h.tube((5.4 + (i % 2) * .8, -6.2 + (i // 2) * .8, q * .26), (5.4 + (i % 2) * .8, -6.2 + (i // 2) * .8, q * .26 + .24), .36, 'TY', 10, 3) for q in range(4 - i)]
h.tube((5.6, 6.2, 0), (5.6, 6.2, .95), .33, 'T', 9, 3); h.tube((6.3, 6.1, 0), (6.3, 6.1, .95), .33, 'R', 9, 3); h.units(-3, 0, 7, 3); h.rear(1.6, 1, 3, b=b); h.sides(3, 1, 3, 2, b=b); h.done()
h = House('i_silo', 12, 12, 24, 89); h.box(-6, 6, -6, 6, 0, .1, 'CC')
for x in (-2.6, 2.6):
    for y in (-2.7, 2.7): h.tube((x, y, 4), (x, y, 18), 2.4, 'TW', 14, 7, None, False); h.tube((x, y, 18), (x, y, 19.6), 2.45, 'CD', 14, 7, .5); h.tube((x, y, 2), (x, y, 4), .5, 'CD', 14, 7, 2.4, False); [h.box(x + a * 1.7 - .13, x + a * 1.7 + .13, y + c * 1.7 - .13, y + c * 1.7 + .13, 0, 4.4, 'M', 3) for a in (-1, 1) for c in (-1, 1)]; [h.tube((x, y, z), (x, y, z + .16), 2.47, 'CC', 14, 3, None, False) for z in (8, 13)]
h.box(-1.3, 1.3, -5, 5, 19.6, 22.4, 'CM', 7, ''); h.w('F', (-1.3, 1.3, -5, 5)).row(20.4, 4, 1.4, 1.1, .4, k=(5, 7)); h.box(-1, 1, -6, -4.9, 0, 23.6, 'CR'); h.body(3.2, 'TS', (2.6, 5.8, -1.6, 1.6)); h.w('F', (2.6, 5.8, -1.6, 1.6)).door(0, 1.1, 2.2, 'B'); Wall(h, 'F', (0, 5.0, 1.5, 4)).pic('m0', 0, 10, 3.4, 1.6, .06); h.ball(0, 0, 22.8, .3, 'eR', n=6); h.done()
# ================================================================ open plots
h = House('l_park', 14, 14, 0, 91); h.box(-7, 7, -7, 7, 0, .04, 'AS')
for y in (-6.6, -4, -1.4, 1.2): h.box(-6.4, 1.6, y - .07, y + .07, .04, .06, 'W')
h.box(-6.4, -6.25, -6.6, 6.6, .04, .06, 'W', 3)
for i in range(3): h.box(-4.9, -4.6, -6.2 + i * 2.6, -4.4 + i * 2.6, .04, .16, 'Y', 3)
h.fence(-6.8, -6.9, -6.8, 6.9, 1.6, 'CC'); h.fence(-6.8, 6.8, 5, 6.8, 1.6, 'CC'); h.fence(-6.8, -6.8, 5, -6.8, 1.0, 'CC'); h.box(4.6, 5.3, 4.0, 5.0, 0, 1.7, 'Y'); Wall(h, 'F', (4.6, 5.3, 4, 5)).quad(-.35, .35, .9, 1.5, .03, 'eC', 3); h.box(5.6, 5.8, 5.6, 5.8, 0, 4, 'CH'); g = (5.4, 6.0, 4.6, 6.8); h.box(*g, 4, 5.75, 'NV', 7, ''); [Wall(h, q, g).pic('b1', 0, 4.1, 2.0, 1.5, .03) for q in 'FB']; b = (-5.8, -1.4, 2.0, 3.8) # one bay taken
h.box(-5.6, -1.6, 2.0, 3.7, .35, .95, 'TW'); h.box(-4.9, -2.5, 2.1, 3.6, .95, 1.5, 'GL'); h.box(-4.8, -2.6, 2.1, 3.6, 1.5, 1.56, 'TW'); [h.tube((x, 1.95, .33), (x, 3.75, .33), .33, 'TY', 9) for x in (-4.8, -2.4)]; [h.box(-1.61, -1.56, y, y + .35, .6, .8, 'W', 3) for y in (2.1, 3.25)]; h.done()
h = House('l_play', 15, 14, 0, 93); h.box(-7, 7, -7.5, 7.5, 0, .05, 'SD'); h.box(-6.8, -3.6, -7.3, 7.3, .05, .12, 'GR')
for a in ((-6.9, -7.4, -6.9, 7.4), (-6.9, 7.4, 6.6, 7.4), (-6.9, -7.4, 6.6, -7.4), (6.6, -7.4, 6.6, -2), (6.6, 2, 6.6, 7.4)): h.fence(*a, .55, 'CC', 'CD', .3)
h.box(-1.0, .6, -5.6, -4.4, 2.1, 2.25, 'R', 7, ''); [h.box(x - .06, x + .06, y - .06, y + .06, 0, 3.0, 'B', 3) for x in (-.9, .5) for y in (-5.5, -4.5)]; h.face([(.6, -5.5, 2.2), (.6, -4.5, 2.2), (4.2, -4.5, .3), (4.2, -5.5, .3)], 'Y'); [h.face([(.6, y, 2.2), (4.2, y, .3), (4.2, y, .6), (.6, y, 2.5)], 'O') for y in (-5.5, -4.5)]; h.face([(-1, -5.4, 2.2), (-1, -4.6, 2.2), (-2.4, -4.6, 0), (-2.4, -5.4, 0)], 'T', 3); h.hip((-1.0, .6, -5.6, -4.4), 3.0, .8, .15, 'RR')
for y in (1.2, 5.0): h.tube((-1.2, y, 0), (-.4, y, 2.6), .07, 'B', 6, 3); h.tube((.4, y, 0), (-.4, y, 2.6), .07, 'B', 6, 3)
h.tube((-.4, 1.2, 2.6), (-.4, 5.0, 2.6), .07, 'B', 6, 3); [(h.box(-.62, -.18, y - .25, y + .25, .55, .62, 'R', 3, ''), [h.box(-.42, -.38, y + q - .02, y + q + .02, .6, 2.6, 'CH', 1) for q in (-.22, .22)]) for y in (2.3, 3.8)]
h.tree(-5.4, -2, 5.6, 1.8, 'SA'); h.tree(-5.4, 3.6, 5.2, 1.7, 'GR'); h.tree(5.0, 6.0, 4.4, 1.3, 'G3'); [h.bush(-6.0, q, .6, 'G2') for q in (-6.4, 0, 1.2, 6.2)]; h.box(2.6, 4.6, 2.4, 4.4, .05, .3, 'WL'); h.box(2.75, 4.45, 2.55, 4.25, .3, .32, 'CE'); h.box(3.6, 4.1, -1.0, 1.0, .4, .48, 'WL', 3); [h.box(3.65, 4.05, y - .06, y + .06, 0, .4, 'CH', 1) for y in (-.7, .7)]; h.tube((6.0, 3.4, 0), (6.0, 3.4, 4.2), .07, 'K', 6, 3); h.ball(6.0, 3.4, 4.4, .28, 'eW', n=8); h.done()
h = House('l_shrine', 14, 14, 0, 95); h.box(-7, 7, -7, 7, 0, .06, 'SD'); h.box(-2.4, 7, -.9, .9, .06, .12, 'CC'); [h.box(-2.2 + i * 1.5, -.9 + i * 1.5, -.8, .8, .12, .14, 'CD', 1) for i in range(6)]
for y in (-1.7, 1.7): h.tube((5.4, y, 0), (5.4, y * .92, 4.2), .19, 'R', 9, 7, .16); h.tube((5.4, y, 0), (5.4, y, .4), .24, 'K', 9, 3)
h.box(5.27, 5.53, -2.2, 2.2, 3.1, 3.36, 'R', 7, ''); h.box(5.1, 5.7, -2.7, 2.7, 4.2, 4.45, 'R', 7, ''); h.box(5.0, 5.8, -2.9, 2.9, 4.45, 4.62, 'K', 7, ''); h.box(5.3, 5.5, -.28, .28, 3.36, 4.2, 'NV', 3)
b = (-6.2, -2.8, -2.4, 2.4); h.box(-6.5, -2.4, -2.8, 2.8, 0, .9, 'CC'); h.body(3.5, 'WL', b, .9); h.hip(b, 3.5, 2.2, 1.0, 'RG'); W = h.w('F', b); W.pic('w6', 0, 1.1, 2.6, 1.9, .05).frame(-1.4, 1.4, 1, 3.1, .12, .15, 'R', 3); [h.box(-2.75, -2.45, y - .14, y + .14, .9, 3.5, 'R') for y in (-2.3, 2.3)]; h.tube((-2.3, -2.2, 3.15), (-2.3, 2.2, 3.15), .14, 'CE', 7); h.box(-2.2, -1.5, -.8, .8, .3, .95, 'WO', 3); [h.box(-2.4 + i * .3, -2.1 + i * .3, -1, 1, 0, .8 - i * .25, 'CC', 3) for i in range(3)]
for y in (-3.2, 3.2): h.box(2.6, 3.2, y - .3, y + .3, 0, .3, 'CD', 3); h.tube((2.9, y, .3), (2.9, y, 1.4), .14, 'CC', 7, 3); h.box(2.6, 3.2, y - .3, y + .3, 1.4, 1.85, 'eS'); h.hip((2.65, 3.15, y - .25, y + .25), 1.85, .3, .15, 'CD', .05)
h.tree(-4.6, 5.2, 7, 2.2, 'G2'); h.tree(-4.4, -5.2, 6.4, 2.0, 'GR'); h.tree(4.2, -5.4, 4.8, 1.5, 'SA'); h.pine(4.4, 5.2, 3.6); h.fence(6.8, -7, 6.8, -2.4, 1.0, 'R', 'K').fence(6.8, 2.4, 6.8, 7, 1.0, 'R', 'K').fence(-6.9, -7, -6.9, 7, 1.5, 'TW', 'RF'); h.fence(-6.9, 6.9, 6.8, 6.9, 1.5, 'TW', 'RF').fence(-6.9, -6.9, 6.8, -6.9, 1.5, 'TW', 'RF'); h.done()
h = House('l_build', 18, 16, 0, 97); h.box(-8, 8, -9, 9, 0, .05, 'SD')
for i in range(12): y = -8.3 + i * 1.5; h.box(7.5, 7.62, y - .72, y + .72, .05, 2.6, ('W', 'W', 'O')[i % 3] if not 4 < i < 8 else 'K', 7) if not 4 < i < 8 else None
for x in (-6, -1.5, 3): [h.box(x - .16, x + .16, y - .16, y + .16, 0, 13.4, 'CR') for y in (-7, -2.4, 2.4, 7)]
for z in (4.2, 8.6, 13): [h.box(x - .14, x + .14, -7, 7, z, z + .4, 'CR', 7, '') for x in (-6, -1.5, 3)]; [h.box(-6, 3, y - .14, y + .14, z, z + .4, 'CR', 7, '') for y in (-7, -2.4, 2.4, 7)]
h.box(-6.2, 3.2, -7.2, 7.2, 4.5, 4.75, 'CC', 7, ''); h.box(-6.2, -1.3, -7.2, 7.2, 8.9, 9.15, 'CC', 7, ''); h.box(-6.3, 3.3, 7.15, 7.25, 0, 11, 'T', 7, '')
for z in (2, 4, 6, 8, 10): h.box(3.5, 4.4, -7, 7, z, z + .07, 'WL', 3, ''); h.box(4.36, 4.42, -7, 7, z + .95, z + 1.0, 'CH', 1)
[h.box(x - .04, x + .04, y - .04, y + .04, 0, 11.6, 'CH', 3) for x in (3.5, 4.4) for y in (-7, -3.5, 0, 3.5, 7)]
h.box(-4.6, -3.4, -.6, .6, 0, 24, 'Y', 6); [h.box(x - .08, x + .08, y - .08, y + .08, 0, 24, 'Y', 1) for x in (-4.6, -3.4) for y in (-.6, .6)]; [h.box(-4.6, -3.4, -.6, .6, 1 + i * 1.5, 1.12 + i * 1.5, 'Y', 1, '') for i in range(16)]; h.box(-4.5, -3.5, -9, 13, 24, 24.8, 'Y', 7, ''); h.box(-5, -3, -9, -6.4, 22.8, 24.6, 'CD', 7, ''); h.box(-4.9, -3.2, .6, 2.2, 22.6, 24, 'W', 7, ''); h.box(-4.03, -3.97, 9.4, 9.46, 13, 24, 'K', 3); h.box(-5.4, -2.6, 8.2, 10.6, 12.4, 13, 'CR', 7, '')
h.box(5.2, 6.8, -7.6, -5.2, 0, 2.5, 'G', 7); h.box(5, 7, 4.6, 7.6, 0, .9, 'WL', 3); Wall(h, 'F', (7, 7.62, 4, 8)).pic('p2', 0, .5, 1.2, 1.8, .06, 3); [h.box(7.9, 8.0, y - .3, y + .3, .7, .9, 'eY', 3) for y in (-7.5, -4, 4, 7.5)]; h.done()
h = House('l_green', 11, 13, 0, 99); h.box(-6.5, 6.5, -5.5, 5.5, 0, .12, 'GR'); h.box(-6.5, 6.5, -.8, .8, .12, .16, 'SD'); h.box(-1.8, 1.8, -5.5, 5.5, .12, .155, 'SD'); h.tube((0, 0, .1), (0, 0, .5), 2.0, 'CC', 16); h.tube((0, 0, .5), (0, 0, .53), 1.75, 'T', 16); h.tube((0, 0, .5), (0, 0, 1.4), .24, 'CD', 8); h.tube((0, 0, 1.4), (0, 0, 1.55), .3, 'CC', 12, 7, .85); h.ball(0, 0, 1.9, .3, 'W', (1, 1, 1.2), 8)
h.tree(-4.3, 3.4, 6.4, 2.0, 'G2'); h.tree(4.2, 3.5, 5.4, 1.7, 'SA'); h.tree(-4.2, -3.4, 5.8, 1.9, 'GR'); h.tree(4.4, -3.5, 5.0, 1.5, 'G3'); [h.bush(x, y, .55, c) for x, y, c in ((-6, 1.6, 'G2'), (6, 1.6, 'G2'), (-6, -1.6, 'SA'), (6, -1.6, 'SA'), (2.6, 5, 'G2'), (-2.6, 5, 'GR'), (2.6, -5, 'GR'), (-2.6, -5, 'G2'))]
for y in (-3.1, 3.1): h.box(-.5, .5 if False else 1.5, y - .25, y + .25, .5, .58, 'WL', 3); h.box(-.5, 1.5, y + (.22 if y > 0 else -.3), y + (.3 if y > 0 else -.22), .6, 1.05, 'WL', 3); [h.box(x - .05, x + .05, y - .2, y + .2, .12, .5, 'K', 1) for x in (-.3, 1.3)]
for x in (-3, 3): h.tube((x, 1.3, 0), (x, 1.3, 3.6), .06, 'K', 6, 3); h.ball(x, 1.3, 3.8, .26, 'eW', n=8)
h.done()
h = House('l_cont', 16, 15, 0, 101); h.box(-7.5, 7.5, -8, 8, 0, .05, 'CD')
def cont(x, y, z, c, L=6.1): # a freight container lying along y
    b = (x - 1.22, x + 1.22, y - L / 2, y + L / 2); h.box(*b, z, z + 2.55, c); [h.box(x + q - .02, x + q + .04, y - L / 2 + .1, y + L / 2 - .1, z + .05, z + .17, 'K', 1) for q in (1.2, -1.24)]
    for k in range(int(L / .55)): h.box(x + 1.22, x + 1.27, y - L / 2 + .25 + k * .55, y - L / 2 + .5 + k * .55, z + .2, z + 2.35, c, 1); h.box(x - 1.27, x - 1.22, y - L / 2 + .25 + k * .55, y - L / 2 + .5 + k * .55, z + .2, z + 2.35, c, 1)
    for e in (-1, 1): [h.box(x + q - .03, x + q + .03, y + e * L / 2 - .03, y + e * L / 2 + .06, z + .15, z + 2.4, 'CH', 1) for q in (-.7, -.2, .2, .7)]
for i, (x, y, z, c) in enumerate(((-5.8, -4.6, 0, 'R'), (-5.8, 2.0, 0, 'T'), (-5.8, -4.2, 2.56, 'O'), (-5.8, 2.2, 2.56, 'NV'), (-5.8, -1, 5.12, 'G'), (-3.0, -4.4, 0, 'B'), (-3.0, 2.2, 0, 'Y'), (-3.0, -3.8, 2.56, 'MR'), (-.2, -4.6, 0, 'G'))): cont(x, y, z, c)
Wall(h, 'F', (-4, 1.02, -7.6, -1.6)).pic('m0', 0, .15, 4.6, 2.2, .08); b = (1.8, 4.2, 3.2, 7.4); h.body(2.7, 'TW', b, .3); h.w('F', b).win(-.8, 1.3, 1.4, .9, 5).door(1.3, .8, 2.3, 'B'); [h.box(q[0], q[0] + .4, q[1], q[1] + .4, 0, .3, 'CC', 1) for q in ((1.9, 3.3), (3.7, 3.3), (1.9, 6.9), (3.7, 6.9))]
h.box(3.4, 5.6, -2.0, -.5, .25, 1.0, 'Y'); h.box(3.3, 4.0, -1.9, -.6, 1.0, 1.5, 'K', 3); [h.box(x - .05, x + .05, y - .05, y + .05, 1.0, 2.3, 'K', 3) for x in (3.6, 4.9) for y in (-1.9, -.6)]; h.box(3.5, 5.0, -2.0, -.5, 2.3, 2.4, 'Y', 3); h.box(5.6, 5.75, -1.8, -.7, .1, 3.0, 'D', 3); [h.box(5.75, 7.0, y - .07, y + .07, .1, .18, 'CH', 3) for y in (-1.6, -.9)]; [h.tube((x, y - .12, .3), (x, y + .12, .3), .3, 'TY', 8, 3) for x in (3.8, 5.1) for y in (-1.95, -.55)]
for y0, y1 in ((-8, -3.4), (2.4, 8)): [h.box(7.35, 7.45, y0 + q * (y1 - y0) / 3 - .05, y0 + q * (y1 - y0) / 3 + .05, 0, 2.1, 'CH', 3) for q in range(4)]; h.box(7.36, 7.44, y0, y1, 2.0, 2.1, 'CH', 3); h.box(7.36, 7.44, y0, y1, 1.0, 1.08, 'CH', 3)
h.done()

# ================================================================ the four market halls by the car park. Their roofs are flat at 12 m, because you can drive on them
for k, (w, wall, trim, aw) in enumerate(((32, 'TB', 'CE', ('R', 'W')), (42, 'TT', 'W', ('G', 'CE')), (41, 'TS', 'CE', ('NV', 'W')), (43, 'TB', 'W', ('O', 'W')))):
    h = House('low_%d' % k, 82, w, 12, 201 + k); h.body(12, wall, roof='CD'); R = h.R
    for side in 'FBLR':
        W = h.w(side); n = round(W.w / 8.2); c = W.w / n; H = W.w / 2; W.box(-H, H, 4.55, 4.95, 0, .3, trim).box(-H, H, 8.1, 8.3, 0, .16, trim, 3).box(-H - .12, H + .12, 11.35, 12.02, 0, .34, trim)
        for i in range(n):
            u = -H + i * c; m = u + c / 2; W.box(u - .28, u + .28, 0, 11.4, 0, .22, trim, 5 if i % 2 else 7)
            if R.random() < .8: W.shop(u + .4, u + c - .4, 'i%d' % R.randrange(4), 3.6, ('h%d' % R.randrange(16), R.choice(('K', 'NV', 'R', 'WO', 'G2'))), aw=aw if R.random() < .6 else None)
            else: W.shutter(m, 4.6, 3.1, 's%d' % R.randrange(4)); W.pic('p%d' % R.randrange(4), u + 1.1, .9, 1.1, 1.65, .06, 3)
            for z in (5.5, 8.75):
                if z > 8 and (i + k) % 3 == 1: W.board('b%d' % (i % 2) if i % 2 else 'a%d' % (i % 4), m, z - .1, 3.2 if i % 2 else 4.6, 2.3)
                else: [W.win(m + q * c * .29, z, 1.7, 1.85, None, 'W', 1, True) for q in (-1, 0, 1)]
            if (i + k) % 4 == 2: W.hang('v%d' % R.randrange(16), u + c - .8, 5.1, 1.15)
            if R.random() < .3: W.ac(u + 1.0, 5.0)
    x, y = w / 2, 41
    for a in ((x - .5, x - .3, -y + .4, y - .4), (-x + .3, -x + .5, -y + .4, y - .4)): h.box(*a, 12, 12.03, 'Y', 7)
    h.done()
