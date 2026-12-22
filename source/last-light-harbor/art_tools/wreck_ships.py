"""Shipwrecks you can walk on (base with deck, front rail, broken mast) and the furniture of their holds. python3 wreck_ships.py preview|out [names]"""
import sys, os, json
S = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'islart'); sys.path.insert(0, S)
from props import *
from harbor import PLANKW, NAVY, TEAL, NET, NEON
HERE = os.path.dirname(os.path.abspath(__file__)); TILT = .8; ST, CT = np.sin(TILT), np.cos(TILT)
def h2(a, b=0): v = np.sin(a*127.1 + b*311.7)*43758.5453; return v - np.floor(v)
def vn(x, y, sc, sd=0): # smooth noise 0..1
    X, Y = x/sc, y/sc; i, j = np.floor(X), np.floor(Y); u, v = X - i, Y - j; u, v = u*u*(3 - 2*u), v*v*(3 - 2*v); f = lambda a, b: h2(a*1.7 + sd, b*2.3 + sd); return (f(i, j)*(1 - u) + f(i + 1, j)*u)*(1 - v) + (f(i, j + 1)*(1 - u) + f(i + 1, j + 1)*u)*v
def boards(c4, st=4.2, along='x', seed=1): # a flat roof or deck made of boards, with a few gone green
    D = np.stack(col(*c4))
    def tex(P, c, m, li):
        a, b = (P[:, 0], P[:, 1]) if along == 'x' else (P[:, 1], P[:, 0]); top = li > .3; r = np.floor(b/st); fr = b/st - r; off = h2(r, seed)*30; sm = np.floor((a + off)/19); v = h2(r*3 + sm*5, seed); o = D[np.where(v < .25, 0, np.where(v < .8, 1, 2))]; o[(fr < .24) | (np.mod(a + off, 19) < 1.1)] = D[3]; g = vn(P[:, 0], P[:, 1], 9, seed) > .72; o[g] = o[g]*.55 + V(62, 120, 70)*.45; return np.where(top[:, None], o, c)
    return Mat(*c4, tex=tex)
CRATE = M('#e0b070', '#b07a48', '#7c5038', '#2c1a18'); CRF = M('#b98550', '#875a38', '#5c3c30', '#2c1a18')
def col(*cs): return [hx(c) for c in cs]
class Ship:
    def __init__(s, k, L, Wd, D, slope, deck, side, band, seed, blunt=.16, holes=(), gaps=()):
        s.k, s.L, s.Wd, s.D, s.slope, s.seed, s.holes, s.gaps, s.blunt = k, L, Wd, D, slope, seed, holes, gaps, blunt; s.deck, s.side, s.band = col(*deck), col(*side), col(*band)
    def w(s, x): # half width along the length: round stern, pointed bow to the right
        t = np.clip(x/s.L, -1, 1); return s.Wd*np.where(t > .1, np.sqrt(np.maximum(1 - (np.maximum(t - .1, 0)/.9)**2.3, 0)), np.maximum(1 - np.maximum(0, -(t + .55)/.45)**3*s.blunt*2.4, .05))
    def z(s, x): return s.D + s.slope*x + 6*np.maximum(0, x/s.L - .45)**2*s.D/10
    def hull(s, p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; k = np.clip(z/s.D, 0, 1); d = np.maximum(np.abs(y) - s.w(x)*(.86 + .14*k), z - s.z(x)); d = np.maximum(d, -2 - z); d = np.maximum(d, np.abs(x) - s.L)
        for hxx, hy, r in s.holes: d = np.maximum(d, (r + 1.3*np.sin(np.arctan2(y - hy, x - hxx)*3 + s.seed) + .9*np.sin(np.arctan2(y - hy, x - hxx)*7 + hxx)) - np.hypot((x - hxx)*.8, y - hy))
        return d*.6
    def rail(s, front):
        def f(p):
            x, y, z = p[..., 0], p[..., 1], p[..., 2]; yy = y if front else -y; zt = s.z(x); d = np.maximum(np.abs(yy - s.w(x) + 1) - 1.5, z - zt - 6.5); d = np.maximum(d, zt - 3 - z); d = np.maximum(d, np.abs(x) - s.L + 1)
            for a, b in s.gaps: d = np.maximum(d, (b - a)/2 + 1.5*np.sin(z*1.3 + a) - np.abs(x - (a + b)/2))
            return d*.55
        return f
    def mat(s):
        def tex(P, c, m, li):
            x, y, z = P[:, 0], P[:, 1], P[:, 2]; top = z > s.z(x) - .9; o = np.zeros((len(x), 3), F)
            row = np.floor(y/5.4); off = h2(row, s.seed)*40; seam = np.floor((x + off)/26); v = h2(row*3 + seam*7, s.seed); fr = (y/5.4 - row)*5.4; sx = np.mod(x + off, 26)
            t = np.where(v < .22, 0, np.where(v < .8, 1, 2)); D = np.stack(s.deck); o[:] = D[t]; o[fr < 1.15] = D[3]; o[sx < 1.1] = D[3]; nail = (sx < 2.6) & (sx > 1.1) & (np.abs(fr - 3) < .7); o[nail] = D[3]
            mo = vn(x, y, 15, s.seed); g = mo > .74; o[g] = o[g]*.5 + V(70, 128, 74)*.5; g = (mo > .69) & ~g & (h2(np.floor(x), np.floor(y)) > .5); o[g] = o[g]*.6 + V(60, 110, 70)*.4; gone = (h2(row*7 + seam*3, s.seed + 9) > .955) & (sx > 6) & (sx < 19) & (fr > 1.1); o[gone] = V(34, 25, 32)
            edge = np.abs(y) > s.w(x) - 3.4; o[edge] = o[edge]*.72
            B = np.stack(s.side); q = np.where(li > .45, 0, np.where(li > -.1, 1, 2)); sd = B[q]; zz = np.mod(z + 40, 4.6); sd = np.where((zz < 1)[:, None], B[3], sd); wl = z < 4 + 1.2*np.sin(x*.6); sd = np.where(wl[:, None], sd*.55 + V(40, 90, 84)*.4, sd)
            b2 = np.stack(s.band); u = (z > s.z(x) - 5.4) & (z < s.z(x) - 1.6); sd = np.where(u[:, None], b2[q], sd)
            rs = h2(np.floor(x/4), np.floor(z/5) + s.seed) > .88; sd = np.where((rs & ~u)[:, None], sd*.8, sd)
            wd = (vn(x*1., z*2, 11, s.seed + 5) > .66) & (z < s.z(x)*.62); sd = np.where(wd[:, None], sd*.35 + V(66, 132, 84)*.65*np.where(q == 0, 1.15, np.where(q == 1, 1, .8))[:, None], sd)
            inside = np.zeros(len(x), bool)
            for hxx, hy, r in s.holes: inside |= (np.hypot((x - hxx)*.8, y - hy) < r + 2.6) & (np.abs(y) < s.w(x) - 2)
            o = np.where(top[:, None], o, sd); dk = ~top & inside; o[dk] = V(28, 22, 34) + (z[dk, None] > s.z(x[dk])[:, None] - 3)*V(38, 24, 16); return o
        return Mat('#b98a5a', '#8f6440', '#5f4030', '#241820', tex=tex)
    def rmat(s):
        def tex(P, c, m, li):
            z = P[:, 2] - s.z(P[:, 0]); b = np.stack(s.band); q = np.where(li > .5, 0, np.where(li > -.05, 1, 2)); o = b[q]; cap = z > 4.9; o[cap] = np.stack(s.deck)[np.where(li[cap] > .3, 0, 1)]; post = np.mod(P[:, 0] + 300, 17) < 1.4; o[post & ~cap] = b[2]; return o
        return Mat('#b98a5a', '#8f6440', '#5f4030', '#241820', tex=tex)
WOODD = ('#c79a68', '#b0824f', '#946640', '#5a3a2c'); GREYD = ('#a89a8c', '#93857a', '#796c66', '#4a3f42'); OLDD = ('#a8794c', '#8d6140', '#734b36', '#432b28')
SH_ = dict(
  sloop=Ship('sloop', 104, 42, 15, .03, WOODD, ('#f0ebe0', '#cfc8c8', '#9890a2', '#6d6478'), ('#5fc4ba', '#2f8f8c', '#1f5f68', '#123840'), 3, holes=((54, -12, 7), (62, 40, 11)), gaps=((-26, -6), (48, 78))),
  hauler=Ship('hauler', 146, 48, 20, -.025, GREYD, ('#c0764e', '#96503c', '#643640', '#43242e'), ('#d8a23e', '#a87430', '#6e4a30', '#3a2620'), 8, blunt=.1, holes=((66, -20, 9), (76, 46, 15), (32, 22, 5)), gaps=((-10, 12), (56, 96))),
  galleon=Ship('galleon', 178, 54, 26, .035, OLDD, ('#a0683f', '#784932', '#503028', '#341e20'), ('#c9a24a', '#94692f', '#5e4028', '#30201c'), 14, blunt=.3, holes=((86, -24, 9), (-14, -30, 7), (94, 52, 17)), gaps=((-60, -44), (-2, 20), (72, 116))))
HATCH = dict(sloop=(8, -8), hauler=(-18, -10), galleon=(30, -8)); MAST = dict(sloop=(-32, -14), hauler=(-56, 12), galleon=(-58, 2)); CAB = dict(sloop=-66, hauler=-92, galleon=-116); LADX = dict(sloop=-16, hauler=1, galleon=9)
def hatch(m, s, x, y): # an open hatch: a raised frame, a black square and the top of a ladder; its lid lies beside it
    z = s.z(x); fr = DWOOD if s.k != 'hauler' else RUST; lid = WOOD if s.k != 'hauler' else RUST
    for a, b, hw, hd in ((0, -10, 13, 1.6), (0, 10, 13, 1.6), (-12, 0, 1.6, 10), (12, 0, 1.6, 10)): m.box((x + a, y + b, z + 1.6), (hw, hd, 2.2), fr, r=.5)
    m.box((x, y, z + .3), (11, 9, .8), BLACK, r=.2)
    for q in (-4, 4): m.limb((x + q, y - 7, z + 6.4), (x + q, y - 5, z), 1, 1, WOOD)
    m.limb((x - 4, y - 6.6, z + 4.6), (x + 4, y - 6.6, z + 4.6), .8, .8, WOOD)
    m.box((x + 25, y - 3, z + 1), (9, 10, 1), lid, r=.4, rot=(0, 0, .14)); [m.box((x + 25, y - 3 + b, z + 2), (8.4, 1, .6), DWOOD, r=.2, rot=(0, 0, .14)) for b in (-5, 5)]
def coil(m, x, y, z, r=5): [m.ring((x, y, z + 1 + i*1.5), r - i*.8, 1, ROPE) for i in range(3)]
def base(k):
    s = SH_[k]; m = Model(); m.add(s.hull, s.mat()); m.add(s.rail(False), s.rmat()); hx_, hy = HATCH[k]; hatch(m, s, hx_, hy); c = CAB[k]; z = s.z(c)
    if k == 'sloop': # a small wheelhouse aft, nets
        m.box((c, -4, z + 12), (17, 23, 12), PLANKW, r=.8); m.box((c, -4, z + 25), (20, 26, 1.6), boards(('#5fc9bc', '#43a89f', '#2f8c8a', '#1f5f68'), 4.6, 'y', 4), r=.7); m.box((c + 17, -10, z + 17), (.8, 9, 4.4), BLACK, r=.3)
        for x in (-11, 0, 11): m.box((c + x, 19.4, z + 16), (3.6, .8, 3.8), AMBER if x == 0 else BLACK, r=.3)
        m.box((c + 17.4, 9, z + 8), (.8, 4.4, 8), DWOOD, r=.3); m.limb((c - 8, -10, z + 26), (c - 6, -12, z + 48), 1.2, .8, IRON); m.ring((c + 6, 19.8, z + 7), 3.6, 1.1, CLOTH, rot=(pi/2, 0, 0))
        m.ball((36, -31, z + 4), (10, 5.4, 4), NET); [m.ball((36 + a, -30 + b, z + 7), 1.6, CLOTH) for a, b in ((-6, 1), (0, 3), (6, 0))]; coil(m, -4, 28, s.z(-4)); m.limb((92, 0, s.z(92)), (120, 0, s.z(92) + 12), 2, 1, WOOD)
    if k == 'hauler': # a steel freighter: bridge aft with a dead funnel, two containers
        m.box((c - 14, -2, z + 14), (24, 34, 14), PAINT, r=.8); m.box((c - 14, -2, z + 38), (19, 28, 10), PAINT, r=.8); m.box((c - 14, -2, z + 28.6), (26, 36, 1), boards(('#c98a62', '#b0714e', '#935a44', '#6a4038'), 7, 'y', 2), r=.4); m.box((c - 14, -2, z + 48.8), (21, 30, 1.2), boards(('#c98a62', '#b0714e', '#935a44', '#6a4038'), 7, 'y', 6), r=.4)
        for x in (-12, 0, 12): m.box((c - 14 + x, 26.6, z + 41), (4, .8, 4), BLACK if x else AMBER, r=.3); m.ring((c - 14 + x, 32.4, z + 17), 3, .9, IRON, rot=(pi/2, 0, 0)); m.ball((c - 14 + x, 32, z + 17), (2.4, .8, 2.4), BLACK)
        m.cyl((c - 24, -12, z + 60), 8, 12, REDP, r2=7, rd=1); m.cyl((c - 24, -12, z + 66), 8, 2.4, PAINT); m.cyl((c - 24, -12, z + 72), 7.6, .8, BLACK); m.box((c + 10.6, 16, z + 9), (.8, 5, 9), DWOOD, r=.3)
        zz = s.z(104); m.box((104, -18, zz + 9), (20, 9, 9), TEAL, r=.6); [m.box((104 + q*5.6, -8.6, zz + 9), (.7, .6, 8), NAVY, r=.2) for q in range(-3, 4)]; m.box((20, -37, s.z(20) + 8), (19, 8, 8), CLOTH, r=.6); [m.box((20 + q*5.6, -28.6, s.z(20) + 8), (.7, .6, 7), RUST, r=.2) for q in range(-3, 4)]
        coil(m, 128, 10, s.z(128), 5); [m.cyl((x, y, s.z(x) + 5), 4.2, 5, REDP if x < -30 else IRON, rd=1) for x, y in ((-36, -40), (-26, -41))]
    if k == 'galleon': # an old warship: carved stern castle, cannon, a second broken mast
        m.box((c - 20, 0, z + 12), (30, 42, 13), WOOD, r=1); m.box((c - 30, 0, z + 32), (20, 40, 9), WOOD, r=1); m.box((c - 20, 0, z + 25.4), (31, 43, 1.4), boards(('#b5834f', '#996c42', '#7c5338', '#4a3029'), 5, 'y', 3), r=.5); m.box((c - 20, 0, z + 24), (32, 44, 1), BRASS, r=.4); m.box((c - 30, 0, z + 41.6), (21, 41, 1.4), boards(('#a8794c', '#8d6140', '#734b36', '#432b28'), 5, 'y', 8), r=.5); m.box((c - 30, 0, z + 40.4), (22, 42, .9), BRASS, r=.4)
        for x in (-22, -8, 6): m.box((c - 18 + x, 42, z + 14), (4.4, 1, 5.4), AMBER if x == -8 else BLACK, r=.4); m.box((c - 18 + x, 42.4, z + 14), (.6, .9, 5.4), BRASS, r=.2); m.box((c - 18 + x, 42.4, z + 14), (4.4, .9, .6), BRASS, r=.2)
        m.box((c + 10.4, 6, z + 10), (.9, 6, 10), DWOOD, r=.4); m.ball((c + 11.6, 10, z + 10), 1, BRASS)
        for q in (-1, 1): m.limb((c - 50, q*30, z + 42), (c - 50, q*30, z + 54), 1.2, 1, BRASS); m.ball((c - 50, q*30, z + 58), (4, 4, 5), AMBER if q > 0 else BLACK)
        m.ring((c - 14, 0, z + 33), 7, 1, WOOD, rot=(0, pi/2, 0)); [m.limb((c - 14, -cos(a)*9, z + 33 - sin(a)*9), (c - 14, cos(a)*9, z + 33 + sin(a)*9), .7, .7, DWOOD) for a in (0, pi/3, 2*pi/3)]
        for x in (-34, 60): zz = s.z(x); yy = -float(s.w(V(x))[0]) + 11; m.cyl((x, yy - 1, zz + 6), 3.8, 8, IRON, r2=2.8, rot=(pi/2, 0, 0), rd=.8); m.box((x, yy + 3, zz + 2.4), (4.4, 5, 2), DWOOD, r=.4); [m.cyl((x + q*4.6, yy + 3, zz + 2.4), 2.4, .8, DWOOD, rot=(0, pi/2, 0)) for q in (-1, 1)]
        zz = s.z(128); m.cyl((128, 0, zz + 9), 5, 10, WOOD, r2=4.4, rd=.6)
        for a, b, h in ((-2, 0, 26), (2, 2, 23), (1, -3, 29)): m.limb((128 + a, b, zz + 12), (128 + a*1.5, b*1.4, zz + h), 1.8, .3, WOOD)
        coil(m, -30, 38, s.z(-30), 6); m.limb((158, 0, s.z(158)), (206, 0, s.z(158) + 22), 3, 1.4, WOOD); m.path([(168, 0, s.z(160) - 6), (180, 0, s.z(160) + 2), (188, 0, s.z(160) + 12)], [3, 3, 2], BRASS)
    return m
def front(k): # the rail nearest to you, and the rope ladder down to the boat
    s = SH_[k]; m = Model(); m.add(s.rail(True), s.rmat()); x = LADX[k]; w = float(s.w(V(x))[0]); z = float(s.z(x))
    for q in (-4.4, 4.4): m.limb((x + q, w - 5, z + 1), (x + q, w + 1.4, z + .6), .9, .9, ROPE); m.limb((x + q, w + 1.4, z + .6), (x + q, w + 1.4, 0), .8, .8, ROPE)
    for i in range(int(z/4.6)): m.limb((x - 4.4, w + 1.8, 2 + i*4.6), (x + 4.4, w + 1.8, 2 + i*4.6), 1, 1, WOOD)
    return m
def mast(k):
    m = Model()
    if k == 'sloop':
        m.limb((0, 0, 0), (2, 0, 52), 2.6, 1.8, WOOD); m.limb((2, 0, 52), (30, 0, 34), 1.5, 1, WOOD); m.cyl((0, 0, 2), 4.4, 2, IRON, rd=.6); m.cloth((14, 0, 8), [(33, 13), (18, 11), (0, 8)], PAINT, folds=6, amp=.2, sq=.1, hem=9); m.limb((2, 0, 50), (-20, 0, 2), .5, .5, ROPE)
    if k == 'hauler': # the ship's crane, bent
        m.cyl((0, 0, 4), 7, 4, IRON, rd=1); m.cyl((0, 0, 24), 4, 20, CORY, r2=3.4, rd=.6); m.box((0, 0, 46), (6, 5, 4), CORY, r=.8); m.path([(2, 0, 47), (34, 0, 62), (52, 0, 46)], [2.6, 2.2, 1.4], CORY); m.limb((0, 0, 50), (34, 0, 62), .6, .6, IRON); m.limb((52, 0, 46), (52, 0, 26), .6, .6, IRON); m.ring((52, 0, 23), 2.6, .9, IRON, rot=(pi/2, 0, 0))
    if k == 'galleon':
        m.limb((0, 0, 0), (3, 0, 78), 4.4, 3.2, WOOD); m.cyl((0, 0, 2), 7, 2.4, IRON, rd=.6); [m.ring((z*.038, 0, z), 4.4 - z*.012, .8, IRON) for z in (14, 34, 54)]
        m.cyl((3, 0, 66), 8, 4.4, DWOOD, r2=10, rd=.8); m.limb((-34, 0, 60), (40, 0, 48), 2, 1.8, WOOD); m.cloth((-14, .5, 16), [(39, 18), (20, 16), (0, 11)], PAINT, folds=7, amp=.18, sq=.09, hem=16); m.cloth((24, .5, 20), [(29, 12), (14, 10), (0, 7)], PAINT, folds=6, amp=.2, sq=.1, hem=13)
        for a, b, h in ((-2, 0, 90), (2, 1, 86), (0, -1, 94)): m.limb((3 + a, b, 77), (3 + a*1.4, b, h), 1.8, .3, WOOD)
        for q in (-1, 1): m.limb((3, 0, 64), (q*40, 8, 0), .6, .6, ROPE)
    return m
def crate(m, x, y, z, s, a=0, strap=None):
    m.box((x, y, z + s), (s, s*.9, s), CRATE, r=.5, rot=(0, 0, a)); fr = strap or CRF
    for q in (-1, 1): m.box((x + q*(s - .7)*cos(a), y + q*(s - .7)*sin(a), z + s), (1, s*.9 + .4, s + .3), fr, r=.3, rot=(0, 0, a)); m.box((x - sin(a)*s*.9, y + cos(a)*s*.9 + .1, z + s + q*(s - .8)), (s, .5, .9), fr, r=.2, rot=(0, 0, a)); m.box((x + q*2.2*cos(a)*0, y + q*(s*.9 - .8), z + 2*s + .1), (s, .8, .4), fr, r=.2, rot=(0, 0, a))
    if not strap: m.limb((x - s + 1.6, y + s*.9 + .4, z + 1.8), (x + s - 1.6, y + s*.9 + .4, z + 2*s - 1.8), .8, .8, fr)
def barrel(m, x, y, z, r=4.6, h=6.4, mat=WOOD): m.cyl((x, y, z + h), r, h, mat, rd=1.4); m.ring((x, y, z + h*.5), r + .1, .7, IRON); m.ring((x, y, z + h*1.5), r + .1, .7, IRON)
def chest(m, op):
    m.box((0, 0, 5), (11, 6.6, 5), DWOOD, r=.8); [m.box((x, 0, 5), (1.2, 7.1, 5.3), BRASS, r=.4) for x in (-9.4, 9.4)]
    if op: m.box((0, -.4, 9.8), (9.4, 5.4, .8), BLACK, r=.2); m.box((0, -8, 14.4), (11, 1.8, 6), WOOD, r=.8, rot=(.25, 0, 0)); [m.box((x, -7.8, 14.4), (1.2, 2.2, 6.3), BRASS, r=.4, rot=(.25, 0, 0)) for x in (-9.4, 9.4)]
    else: m.cyl((0, 0, 10), 6.6, 11, WOOD, rot=(0, pi/2, 0), rd=.8); [m.cyl((x, 0, 10), 7.1, 1.2, BRASS, rot=(0, pi/2, 0)) for x in (-9.4, 9.4)]; m.box((0, 6.8, 9.6), (2.4, 1, 3), BRASS, r=.5); m.ball((0, 7.8, 9), .9, BLACK)
def prop(k):
    m = Model()
    if k == 'crate': crate(m, 0, 0, 0, 7)
    if k == 'stack': crate(m, -7, 0, 0, 6.6); crate(m, 7, 1, 0, 6.2, .1); crate(m, -1, -1, 13, 5.6, -.15); m.ball((14, 7, 3), (5, 3.6, 3), PAINT)
    if k == 'barrels': barrel(m, -5, -2, 0); barrel(m, 6, -1, 0); m.cyl((0, 7, 4.4), 4.4, 6.4, WOOD, rot=(0, pi/2, 0), rd=1.4); [m.ring((q, 7, 4.4), 4.5, .7, IRON, rot=(0, pi/2, 0)) for q in (-3.4, 3.4)]
    if k == 'loot': crate(m, 0, 0, 0, 7, 0, BRASS); m.box((0, 6.6, 7), (3, .6, 3), CLOTH, r=.4); m.ball((0, 7.2, 7), 1.2, BRASS)
    if k == 'looto': m.box((0, 0, 4), (7, 6.3, 4), CRF, r=.5); m.box((0, 0, 7.8), (5.8, 5.2, .7), BLACK, r=.2); m.box((9.4, 5, 1), (6.6, 5.4, .9), CRATE, r=.3, rot=(0, .06, .5)); [m.box((q*6.3, 0, 4), (.9, 6.6, 4.2), BRASS, r=.3) for q in (-1, 1)]
    if k == 'chest': chest(m, 0)
    if k == 'chesto': chest(m, 1)
    if k == 'lamp': m.limb((0, 0, 30), (0, 0, 38), .5, .5, IRON); m.cyl((0, 0, 29.4), 3.6, 1, IRON, r2=1.4); m.ball((0, 0, 25), (3, 3, 3.4), FLAME); [m.limb((q*3.2, 1, 29), (q*3.2, 1, 21.4), .45, .45, IRON) for q in (-1, 1)]; m.cyl((0, 0, 21), 2.8, .8, IRON)
    if k == 'ladder': [m.limb((q*5, 0, 0), (q*5, -9, 46), 1.4, 1.4, WOOD) for q in (-1, 1)]; [m.limb((-5, -9*z/46 + .6, z), (5, -9*z/46 + .6, z), 1.1, 1.1, DWOOD) for z in range(4, 46, 6)]
    if k == 'bunk':
        for x in (-13, 13): [m.limb((x, y, 0), (x, y, 25), 1.2, 1.2, DWOOD) for y in (-6, 6)]
        for z, c in ((5, NAVY), (18, CLOTH)): m.box((0, 0, z), (13, 6.4, 1.2), WOOD, r=.4); m.box((2, 0, z + 2.4), (10, 5.8, 1.6), c, r=1.2); m.box((-9.4, 0, z + 2.8), (3, 4.6, 1.8), PAINT, r=1)
    if k == 'cannon': m.cyl((0, 5, 8), 4.6, 12, IRON, r2=5.6, rot=(pi/2, 0, 0), rd=1); m.ring((0, 16.6, 8), 4, 1.1, IRON, rot=(pi/2, 0, 0)); m.ball((0, -8.6, 8), 2.4, IRON); m.box((0, -1, 3.4), (5.4, 8, 2.6), DWOOD, r=.6); [m.cyl((q*6, y, 3), 3, 1, WOOD, rot=(0, pi/2, 0)) for q in (-1, 1) for y in (-6, 5)]; [m.ball((13 + a, 6 + b, 2 + c), 2.2, IRON) for a, b, c in ((-2, 0, 0), (2.4, 0, 0), (0, 3, 0), (0, 1.4, 3))]
    if k == 'table': [m.limb((x, y, 0), (x*.94, y, 11), 1.3, 1.3, DWOOD) for x in (-11, 11) for y in (-5, 5)]; m.box((0, 0, 12), (14, 8, 1.3), WOOD, r=.5); m.box((-2, 1, 13.6), (8, 5, .4), WAX, r=.1, rot=(0, 0, .12)); m.box((-3, 1.4, 14.1), (4, .5, .3), CLOTH, r=.1, rot=(0, 0, .5)); m.cyl((10, -2, 15.4), 1.1, 2.4, WAX, rd=.3); m.ball((10, -2, 19), (.9, .9, 1.5), FLAME); m.ball((8, 5, 14.4), (1.8, 1.8, 1), BRASS)
    if k == 'bones': m.ball((-5, 0, 3.4), (3.6, 3.4, 3.4), BONE); [m.ball((-5 + q*1.4, 3, 3.4), (.9, .7, 1.1), BLACK) for q in (-1, 1)]; [m.path([(1 + i*3, -3, .8), (1.6 + i*3, 0, 4 - i*.4), (1 + i*3, 3.6, .8)], [.8]*3, BONE) for i in range(4)]; m.limb((0, 0, 3.6), (11, 0, 2.6), .9, .7, BONE); m.limb((-8, 6, .8), (0, 7.4, .8), .8, .8, BONE)
    return m
SIZE = dict(crate=(28, 32, 14, 23), stack=(48, 52, 21, 41), barrels=(36, 36, 18, 25), loot=(28, 32, 14, 23), looto=(40, 28, 13, 18), chest=(34, 36, 17, 26), chesto=(34, 44, 17, 34), lamp=(16, 48, 8, 42), ladder=(20, 56, 10, 50), bunk=(38, 46, 19, 38), cannon=(44, 40, 15, 22), table=(36, 42, 18, 32), bones=(32, 24, 13, 14))
def geom(k): # canvas of the base and rail sprites
    s = SH_[k]; up = dict(sloop=66, hauler=96, galleon=88)[k]; px = int(s.L + 18); py = int(s.Wd*ST + up); return int(s.L*2 + (76 if k == 'galleon' else 56)), int(py + s.Wd*ST + 10), px, py
MSZ = dict(sloop=(64, 60, 26, 50), hauler=(80, 70, 12, 60), galleon=(104, 100, 50, 86))
def ship(k, part):
    if part == 'mast': return f'hd_{k}_mast', render(mast(k), *MSZ[k], tilt=.5), MSZ[k][2], MSZ[k][3]
    im = render(base(k) if part == 'base' else front(k), *geom(k), tilt=TILT)
    if part == 'base': im = foam(im, SH_[k].seed)
    return f'hd_{k}' + ('' if part == 'base' else '_rail'), im, geom(k)[2], geom(k)[3]
def foam(im, seed): # where the hull meets the water: a broken line of foam under the lowest hull pixel of each column
    a = np.array(im); H, Wd = a.shape[:2]; so = a[..., 3] > 0; R = np.random.default_rng(seed); low = [np.nonzero(so[:, x])[0].max() if so[:, x].any() else -1 for x in range(Wd)]; c1, c2 = (238, 249, 251, 255), (150, 220, 232, 255)
    for x in range(Wd):
        if low[x] < H*.5: continue
        n = 1 + int(np.sin(x*.33 + seed) + np.sin(x*.13) > .2)
        for d in range(1, 3 + n):
            y = low[x] + d
            if y < H and R.random() < .88: a[y, x] = c1 if d <= n else c2
    return Image.fromarray(a, 'RGBA')
def job(a):
    if a[0] == 's': return ship(*a[1:])
    w, h, px, py = SIZE[a[1]]; return f'hd_{a[1]}', render(prop(a[1]), w, h, px, py, tilt=.5), px, py
def crop(im, px, py): b = im.getbbox(); return im.crop(b), px - b[0], py - b[1]
def at(k, x, y): s = SH_[k]; _, _, px, py = geom(k); return px + x, py + y*ST - float(s.z(x))*CT # a deck point in the picture
if __name__ == '__main__':
    only = sys.argv[2:]; J = [('s', k, p) for k in SH_ for p in ('base', 'rail', 'mast')] + [('p', k) for k in SIZE]; J = [j for j in J if not only or any(o in j for o in only)]
    with Pool(2) as p: res = p.map(job, J, chunksize=1)
    if sys.argv[1] == 'preview':
        D = {n: (im, px, py) for n, im, px, py in res}; out = os.path.join(HERE, '..', '..', 'p_sea', 'prev'); bg = (62, 150, 190, 255); hero = Image.open(os.path.join(HERE, '..', '..', 'game13/sprites/hero_idle_sheet.png')).convert('RGBA').crop((0, 0, 48, 48))
        for k in SH_:
            if f'hd_{k}' not in D: continue
            im, px, py = D[f'hd_{k}']; C = Image.new('RGBA', (im.width, im.height + 20), bg); C.alpha_composite(im)
            def put(i, X, Y): t = Image.new('RGBA', C.size); t.paste(i, (int(X), int(Y))); C.alpha_composite(t)
            for x, y in ((LADX[k], SH_[k].Wd - 12), (60, -2)): X, Y = at(k, x, y); put(hero, X - 24, Y - 38)
            mi, mx, my = D[f'hd_{k}_mast']; X, Y = at(k, *MAST[k]); put(mi, X - mx, Y - my); C.alpha_composite(D[f'hd_{k}_rail'][0]); C.resize((C.width*3, C.height*3), 0).convert('RGB').save(f'{out}/{k}.png')
        ps = [d[0] for n, d in D.items() if n[3:] in SIZE]
        if ps:
            C = Image.new('RGBA', (330, 150), (90, 62, 50, 255)); x = y = mh = 0
            for im in ps:
                if x + im.width > 330: x = 0; y += mh; mh = 0
                C.alpha_composite(im, (x, y)); x += im.width; mh = max(mh, im.height)
            C.resize((C.width*4, C.height*4), 0).convert('RGB').save(f'{out}/props.png')
    else:
        f = os.path.join(HERE, 'wreck_meta.json'); meta = dict(json.load(open(f))) if os.path.exists(f) else {}
        for n, im, px, py in res: i, a, b = crop(im, px, py); i.save(os.path.join(HERE, '..', 'sprites', f'world_{n}.png')); meta[n] = [1, i.width, i.height, 0, a, b, 't']
        json.dump(list(meta.items()), open(f, 'w')); print(json.dumps(meta))
