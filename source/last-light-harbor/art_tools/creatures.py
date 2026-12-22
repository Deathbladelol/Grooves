import sys, os
from math import sin, cos, pi
from sculpt import *
from multiprocessing import Pool
OUT = 'out/'; os.makedirs(OUT, exist_ok=True)
M = lambda *a, **k: Mat(*a, **k)
BONE = M('#fbf3df', '#e3d5bd', '#ab98a0', '#3a2c3c'); BRASS = M('#ffe48a', '#e0a02e', '#8a5518', '#3a2012', spec='#fffbe0')
FLAME = M('#fffbe2', '#ffe07a', '#ff9e3a', '#c8621e', glow=True); AMBER = M('#fff3b0', '#ffc23e', '#f0842a', '#7a3410', glow=True); RED = M('#ffb09a', '#ff4a3c', '#c42436', glow=True, line='#4a1020')
IRON = M('#a9abba', '#6d6f82', '#42425a', '#1d1a2a', spec='#dfe4ee'); BLACK = M('#2c2436', '#1c1626', '#120d1a', '#0b0812'); ROPE = M('#e2c78c', '#b48c50', '#74532f'); WOOD = M('#c98b50', '#99602f', '#613820', '#2c1a1c'); DWOOD = M('#8f623e', '#69432a', '#432a20', '#22151a')
FL = M('#d8745f', '#a83c40', '#6c2434', '#2e1220')
MOON = M('#f4feff', '#a5e2ff', '#5a9fe4', '#234878', glow=True)
# ---------------------------------------------------------------- the Mother of Lanterns
ROBE = M('#6a5a9e', '#43366f', '#292047', '#140e24'); INNER = M('#8f2f4e', '#651f40', '#421430', '#1c0a1a'); VEIL = M('#574a78', '#352b54', '#1f1838', '#0f0a1c'); HAIR = M('#d5d2dc', '#a5a1b4', '#6f6b86', '#2b2738'); HAND = M('#d9d0cc', '#a99cab', '#75697f', '#2c2236')
WHITE = M('#ffffff', '#f1e9e6', '#b9acbb', '#2a1f36'); SOOT = M('#8d7f92', '#75687c', '#584d62'); EYE = M('#fffbe0', '#ffd24a', '#ff9a2e', glow=True)
def lamp(m, c, s=1., lit=True):
    x, y, z = c; m.ball((x, y, z), (2.1*s, 2.1*s, 2.6*s), FLAME if lit else IRON); m.cyl((x, y, z + 2.9*s), 2.2*s, .7*s, BRASS, r2=.9*s); m.cyl((x, y, z - 2.8*s), 1.9*s, .6*s, BRASS)
def mother(f, cast=None):
    """f: 0..1 float cycle; cast: None or 0..1 (arms rise, then the lamp comes down)"""
    def b():
        m = Model(); b_ = sin(f * 2 * pi); up = 0 if cast is None else sin(min(1, cast * 1.15) * pi); z0 = 4 + b_ * 1.2 + up * 3; sw = f * 2 * pi
        m.cloth((0, 0, z0), [(46, 5), (38, 9.5), (30, 8), (20, 11), (8, 17), (0, 22)], ROBE, folds=9, amp=.13, ph=sw, sq=.82, hem=7, tw=.7)
        m.cloth((0, 2.2, z0 + 2), [(38, 5), (28, 6), (10, 10), (0, 12.5)], INNER, folds=5, amp=.1, ph=-sw, sq=.95, hem=4, cut=lambda q, th, z: np.abs(th) * 9 - 6.2)
        m.limb((0, 7.5, z0 + 37), (0, 10.5, z0 + 27), .7, .6, BRASS); m.ball((0, 11, z0 + 25), (2.2, 1.3, 2.6), BRASS); m.ball((0, 12, z0 + 25), (1, .9, 1.3), AMBER)
        # veil over head and shoulders, falling down the back
        m.cloth((0, -1.5, z0), [(61, 3.5), (57, 7.8), (49, 8.6), (42, 11.5), (36, 13.5)], VEIL, folds=8, amp=.12, ph=.5, sq=.86, hem=4, cut=lambda q, th, z: np.maximum(8.5 - np.abs(th) * 11, 0) + (-2 if False else 0) + np.where(np.abs(th) < .8, 1, -9))
        m.cloth((0, -5, z0 + 6), [(44, 7), (26, 10), (6, 13), (0, 14)], VEIL, folds=7, amp=.15, ph=-sw, sq=.5, hem=9, cut=lambda q, th, z: 5 - np.abs(th) * 2.6)
        m.ball((0, 0, z0 + 51), (6.9, 6.6, 8.2), HAIR)
        for s in (-1, 1): m.path([(s*5, 4.4, z0 + 53), (s*6.6, 5.4, z0 + 45), (s*6 + b_*.6, 6.5, z0 + 35)], [2.2, 1.9, .8], HAIR)
        # the mask: a long white face, cracked, amber eyes
        m.ball((0, 3.2, z0 + 50.5), (6.7, 4, 9.2), BLACK); m.ball((0, 4.8, z0 + 50.6), (5.3, 3.9, 7.9), WHITE)
        for s in (-1, 1): m.ball((s*2.5, 7.6, z0 + 51.4), (1.9, 1.6, 2), BLACK); m.ball((s*2.5, 8.8, z0 + 51.4), (1.15, .9, 1.2), EYE); m.limb((s*2.6, 8.2, z0 + 49), (s*2.4, 7.6, z0 + 46.2), .5, .3, SOOT)
        m.limb((1.4, 7.8, z0 + 57.6), (.2, 8.6, z0 + 54.4), .4, .35, SOOT)
        # the halo: six lamps she took and a seventh at the top
        m.ring((0, -3.5, z0 + 55), 15.5, .8, BRASS, rot=(pi/2, 0, 0)); m.ring((0, -3.5, z0 + 55), 11, .55, BRASS, rot=(pi/2, 0, 0))
        for i in range(7):
            a = pi * (-.16 + i * 1.32 / 6); m.limb((cos(a)*8, -3.5, z0 + 55 + sin(a)*8), (cos(a)*15.5, -3.5, z0 + 55 + sin(a)*15.5), .5, .6, BRASS); lamp(m, (cos(a)*17.4, -3.2, z0 + 55.5 + sin(a)*17.4), 1.32 if i == 3 else .98)
        # arms: left hand open, right hand holds the great lantern
        k = up; sh = z0 + 40
        eL, hL = (-14, 5 + 2*k, sh - 7 + 14*k), (-15 - 5*k, 11, sh - 13 + 28*k)
        eR, hR = (13, 6, sh - 5 + 12*k), (16 + 2*k, 13, sh - 3 + 22*k)
        for s0, e, h in (((-7.5, 0, sh), eL, hL), ((7.5, 0, sh), eR, hR)):
            m.limb(s0, e, 4, 4.4, ROBE); m.limb(e, h, 4.6, 5.8 if True else 0, ROBE); m.limb((h[0], h[1], h[2] - 1), (h[0]*.98, h[1] - 3, h[2] - 11 + 4*k), 5, 2.2, ROBE); m.ball((h[0], h[1] + 2, h[2]), (3, 3.4, 2.4), HAND)
            for j in (-1, 0, 1): m.limb((h[0] + j*1.6, h[1] + 4, h[2]), (h[0] + j*2.4, h[1] + 7, h[2] - 1.5 + 4*k), .8, .5, HAND)
        x, y, z = hR[0], hR[1] + 4, hR[2] - 3; swing = sin(sw + 1) * .8
        m.ring((x, y, z), 2.4, .5, BRASS, rot=(pi/2, 0, 0)); x += swing; m.cyl((x, y, z - 4.4), 4.8, 1.2, BRASS, r2=1.4); m.cyl((x, y, z - 9.6), 3.9, 4, FLAME); m.cyl((x, y, z - 14.4), 4.9, 1.1, BRASS)
        for a in range(6): t_ = a*pi/3; m.limb((x + cos(t_)*4.2, y + sin(t_)*4.2, z - 5), (x + cos(t_)*4.2, y + sin(t_)*4.2, z - 14), .45, .45, BRASS)
        return m
    return b
# ---------------------------------------------------------------- the Warden of the temple
STONE = M('#b3b4bd', '#82839a', '#555470', '#262338'); MOSS = M('#a6c75c', '#6b9a40', '#41692f', '#20331f'); DSTONE = M('#83859a', '#5c5c76', '#3e3c56', '#1e1b30')
def warden(f, walk=False, atk=None):
    def b():
        m = Model(); s_ = sin(f*2*pi) if walk else 0; br = sin(f*2*pi)*.6 if not walk else abs(s_); z0 = br
        for s in (-1, 1):
            st = s*s_*5; lift = max(0, s*cos(f*2*pi))*3 if walk else 0
            m.box((s*8, st, 5 + lift), (5, 6, 5), DSTONE, r=1.6); m.box((s*8, st*.5, 14 + lift*.5), (4.4, 4.6, 5), STONE, r=1.6); m.box((s*8, st + 5, 3 + lift), (4.6, 3, 3), STONE, r=1.2)
        # body: a bell of stone with a caged moonlight inside
        m.cyl((0, 0, 30 + z0), 15, 11, STONE, r2=12.5, rd=2); m.cyl((0, 0, 20.5 + z0), 16.5, 2.4, DSTONE, rd=1); m.cyl((0, 0, 41 + z0), 14, 2, DSTONE, rd=1)
        m.ball((0, 9.6, 31 + z0), (7, 6.2, 7.6), BLACK); m.ball((0, 12.6, 31 + z0), (5.4, 4.2, 6), MOON)
        for x in (-3, 3): m.limb((x, 17, 37.6 + z0), (x, 17, 24.4 + z0), .6, .6, IRON)
        for a, zz, r in ((2.2, 40, 5), (4.4, 41, 4.4), (3.4, 27, 3.6)): m.ball((sin(a)*12, cos(a)*11, zz + z0), (r, r, r*.55), MOSS)
        a_ = 0 if atk is None else sin(min(1, atk*1.05)*pi); slam = atk is not None and atk > .62
        for s in (-1, 1):
            sw = -s*s_*5; m.ball((s*17.5, 0, 40 + z0), (7.4, 7.6, 6.8), STONE); m.ball((s*18, -1, 45 + z0), (5, 5, 2.2), MOSS)
            if atk is None: e, h = (s*22, sw*.4, 29 + z0), (s*21, 4 + sw, 16 + z0)
            elif slam: e, h = (s*19, 12, 33 + z0), (s*9, 22, 8)
            else: e, h = (s*22, 4, 40 + z0 + 12*a_), (s*12, 9, 48 + z0 + 14*a_)
            m.limb((s*18, 0, 39 + z0), e, 4.4, 4.6, DSTONE); m.limb(e, h, 5, 6.4, STONE); m.box(h, (6, 6, 5.4), STONE, r=2); m.ring((e[0]*.5 + h[0]*.5, e[1]*.5 + h[1]*.5, e[2]*.5 + h[2]*.5), 5.6, 1.1, BRASS)
        # hood and mask
        zt = 48 + z0; m.ball((0, -1, zt + 2), (9.6, 9, 10), DSTONE); m.ball((0, 3.6, zt + .6), (7.4, 6, 8.4), BLACK); m.ball((0, 5, zt), (6, 5, 7.4), WHITE)
        for s in (-1, 1): m.ball((s*2.6, 9.6, zt + 1), (1.7, 1.5, 1.5), MOON); m.limb((s*6, -2, zt + 9), (s*10, -4, zt + 19), 2.2, .7, STONE)
        m.box((0, 9.6, zt - 4.2), (.9, .7, 2), BLACK, r=.3); m.ball((0, 4, zt + 10.5), (2.2, 2.2, 2.6), MOON); m.ring((0, 0, zt - 7.4), 9.4, 1.5, BRASS)
        return m
    return b
# ---------------------------------------------------------------- hound
FUR = M('#8a7a92', '#5e5068', '#3b3148', '#1a1322'); SKIN = M('#b8a69e', '#8c7580', '#5a475c', '#241a28')
def hound(ph=0, walk=False, bite=None):
    def b():
        m = Model(); c = ph*2*pi; bob = abs(sin(c))*1.4 if walk else sin(c)*.35; low = 0 if bite is None else [2.4, 3, -1.5, -1][bite]; ext = 0 if bite is None else [-3, -4, 6, 3][bite]; z = 11.4 + bob - low*.6
        m.ball((0, 4 + ext*.4, z + 1), (4.1, 6, 5), FUR); m.ball((0, -4.6 + ext*.2, z), (2.9, 5.6, 3.6), SKIN); m.ball((0, -9.4 + ext*.1, z + .6), (3.5, 4, 4.4), FUR)
        for i in range(4): # ribs
            for s in (-1, 1): m.path([(s*1, -1.2 - i*1.9 + ext*.3, z + 3.6), (s*3.4, -1.0 - i*1.9 + ext*.3, z + .4), (s*1.6, -.8 - i*1.9 + ext*.3, z - 3.2)], [.5, .6, .4], BONE)
        for i in range(7): m.limb((0, 7 - i*2.9 + ext*.3, z + 4.8 - (i > 2)*1.2 + (i > 4)*.6), (0, 5.4 - i*2.9 + ext*.3, z + 8 - (i > 2)*1.4 + (i > 4)*.6), 1.1, .25, BLACK)
        nk = (0, 8 + ext*.6, z + 3.4); hd = (0, 13 + ext, z + 5 - low*.5); m.limb(nk, hd, 3.6, 3.2, FUR); m.ball(hd, (3.7, 4, 3.6), FUR)
        gape = 0 if bite is None else [1.4, 2.6, 2.8, .4][bite]
        m.limb((0, hd[1] + 2, hd[2] - .2 + gape*.3), (0, hd[1] + 7.4, hd[2] - .6 + gape*.7), 2.2, 1.5, SKIN); m.limb((0, hd[1] + 1, hd[2] - 2.4), (0, hd[1] + 6.2, hd[2] - 3 - gape), 1.5, 1, FL); m.ball((0, hd[1] + 8.4, hd[2] + gape*.7), 1.1, BLACK)
        for s in (-1, 1):
            m.limb((s*2.4, hd[1] - 1, hd[2] + 2.6), (s*3.4, hd[1] - 3.6, hd[2] + 7), 1.5, .4, FUR if s < 0 else FL); m.ball((s*2.3, hd[1] + 2.6, hd[2] + 1.4), (1.1, 1.1, 1), RED)
            for j in (3.6, 5.6): m.limb((s*1.3, hd[1] + j, hd[2] - 1.4 + gape*.4), (s*1.3, hd[1] + j, hd[2] - 3.4 + gape*.2), .5, .2, BONE)
        for (x, y, o) in ((-2.6, 6, 0), (2.6, 6, .5), (-2.4, -9.4, .55), (2.4, -9.4, .05)):
            a = c + o*2*pi; sw = sin(a)*5 if walk else 0; lf = max(0, cos(a))*3 if walk else 0
            if bite is not None and y > 0: sw = ext*.9; lf = max(0, ext*.6)
            kn = (x*1.15, y + sw*.35 + (1.2 if y < 0 else -.8), 6.2 + lf*.6); ft = (x*1.1, y + sw + .8, 1.1 + lf); m.limb((x, y + ext*.3, z - 1.5), kn, 2, 1.2, FUR); m.limb(kn, ft, 1.1, .8, SKIN if x > 0 else BONE); m.ball((ft[0], ft[1] + .8, ft[2]), (1.4, 1.9, 1), BLACK)
        w = sin(c)*2; m.path([(0, -12.6, z + 2.4), (w*.5, -16.6, z + 4), (w, -20, z + 7.4)], [1.5, 1, .5], SKIN)
        return m
    return b
# ---------------------------------------------------------------- upright dead: a small rig
def rig(kind, ph=0, walk=False, atk=None, na=6, shield=True):
    def b():
        m = Model(); c = ph*2*pi; W = walk; s_ = sin(c) if W else 0; bob = abs(cos(c))*1.1 if W else sin(c)*.35; k = 0 if atk is None else atk/(na - 1); wind = 0 if atk is None else max(0, 1 - abs(k - .3)/.3); hitk = 0 if atk is None else max(0, 1 - abs(k - .68)/.3)
        leg = lambda x, ln_, hip, r, mt, shoe, st: [(lambda sw, lf: (m.limb((x, 0, hip + bob), (x*1.05, sw*.45 + 1, hip*.52 + lf*.5), r, r*.85, mt), m.limb((x*1.05, sw*.45 + 1, hip*.52 + lf*.5), (x*1.1, sw - .4, 2 + lf), r*.85, r*.75, mt), m.ball((x*1.1, sw + 1, 1.7 + lf), (r*.95, r*1.35, 1.6), shoe)))((x/abs(x))*s_*st, max(0, (x/abs(x))*cos(c))*st*.5 if W else 0)]
        if kind == 'runner': # skinless sprinter, pitched forward, arms trailing
            RAG = M('#e9dcc4', '#bba892', '#7c6b70', '#2d2230'); MUS = M('#e0796a', '#b5413f', '#742539', '#2c101d')
            for x in (-2.6, 2.6): leg(x, 0, 12, 2, MUS, BONE, 7)
            lean = 5 + hitk*4; m.limb((0, 0, 12 + bob), (0, lean, 21 + bob), 3.4, 4.2, MUS); m.cloth((0, .5, 6 + bob), [(8, 3.8), (4, 4.6), (0, 5.4)], RAG, folds=6, amp=.2, ph=c, hem=3)
            for i in range(3): m.ring((0, 1.8 + i*1.3, 15.6 + i*2.1 + bob), 3.9, .5, BONE, rot=(-.5, 0, 0))
            hd = (0, lean + 4.4 + hitk*2, 27.4 + bob); m.limb((0, lean, 22 + bob), hd, 2, 2, MUS); m.ball(hd, (4.6, 5, 5.2), MUS); m.ball((0, hd[1] - 1.4, hd[2] + 1.4), (5, 4.9, 4.7), RAG); m.ball((0, hd[1] + 3.4, hd[2] - 2.8), (2.4, 1.9, 1.9 + hitk), BLACK)
            for s in (-1, 1):
                m.ball((s*2, hd[1] + 4.2, hd[2] + .4), (1.5, 1.1, 1.3), RED); m.limb((s*1.2, hd[1] + 4.7, hd[2] - 1.8), (s*1.2, hd[1] + 4.7, hd[2] - 3.4), .5, .3, BONE)
                sh = (s*4.6, lean - .5, 21.4 + bob); sw = -s*s_*3
                if atk is None: e, h = (s*7.4, lean - 6 + sw, 18.4 + bob), (s*7.6, lean - 12 + sw*1.6, 17 + bob + sw*.4)
                else: e, h = (s*(7 - hitk*2), lean + 1 - wind*6 + hitk*5, 22 + wind*3), (s*(8 - hitk*5), lean + 2 - wind*9 + hitk*12, 20 + wind*7 + hitk*2)
                m.limb(sh, e, 1.9, 1.5, MUS); m.limb(e, h, 1.4, 1.2, MUS)
                for j in (-1, 0, 1): d = np.array(h) - np.array(e); d = d/np.sqrt((d*d).sum()); m.limb(h, (h[0] + d[0]*3.4 + j*1.1, h[1] + d[1]*3.4, h[2] + d[2]*3.4 - .4), .7, .25, BONE)
            m.path([(0, hd[1] - 5, hd[2] + 1), (s_*1, hd[1] - 9, hd[2]), (-s_*1.6, hd[1] - 13, hd[2] - 1 + s_)], [1.5, 1.1, .4], RAG)
        elif kind == 'breaker': # a giant fused with the wall it broke through
            GR = M('#a9bf8e', '#76906c', '#4b5f55', '#1d2628'); CL = M('#7d86a6', '#525a7c', '#363a58', '#181828'); BR = M('#d0805a', '#a1503c', '#6c3132', '#2c151c')
            for x in (-6, 6): leg(x, 0, 15, 4.4, CL, DWOOD, 7)
            zz = bob + 3*wind - 2*hitk; m.ball((0, 0, 24 + zz), (11, 8.6, 11), GR); m.ball((0, 1.6, 19 + zz), (10.6, 8.4, 8), CL); m.limb((-9, 5.5, 31 + zz), (7, 7.8, 20 + zz), 1.5, 1.5, ROPE)
            hd = (0, 6.5 + hitk*3, 36 + zz); m.ball(hd, (5.4, 5.4, 5.6), GR); m.box((0, hd[1] + 3.4, hd[2] - 3.4), (3.8, 2.4, 1.7), GR, r=1); m.ball((0, hd[1] - .4, hd[2] + 2.4), (6, 6.2, 4.2), IRON); m.cyl((0, hd[1] - .2, hd[2] + 1.8), 6.7, .8, IRON)
            for s in (-1, 1): m.ball((s*2.2, hd[1] + 5, hd[2] + .2), (1.5, 1.2, 1.1), RED); m.limb((s*2.2, hd[1] + 5.6, hd[2] - 3), (s*2.4, hd[1] + 5.8, hd[2] - .9), .6, .3, BONE)
            sw = -s_*4; m.ball((-12, 0, 31 + zz), (5.6, 5.6, 5.4), GR); e, h = (-16, 1 - sw + hitk*4, 23 + zz), (-15, 6 - sw + hitk*7, 13 + zz + wind*8); m.limb((-12, 0, 31 + zz), e, 4.4, 4, GR); m.limb(e, h, 4, 4.4, GR); m.ball(h, (4.8, 4.8, 4.4), GR); m.ring((e[0]*.4 + h[0]*.6, e[1]*.4 + h[1]*.6, e[2]*.4 + h[2]*.6), 4.4, 1, IRON)
            # the ram arm: a gatepost of brick and timber
            m.ball((12.5, 0, 32 + zz), (6.2, 6, 5.8), GR)
            if atk is None: a, d = (15, 1 + sw*.4, 27 + zz), (16.5, 9 + sw, 9 + zz)
            else: a, d = (15, 1 + 3*hitk, 29 + zz + 4*wind), (13 - 5*hitk, 6 + 15*hitk - 5*wind, 14 + zz + 34*wind - 6*hitk)
            m.limb((12.5, 0, 31 + zz), a, 4.6, 4.6, GR); m.limb(a, d, 4.8, 7.6, BR); m.ball(d, (8, 8, 7.4), BR)
            v = np.array(d) - np.array(a)
            for t_ in (.35, .8): q = np.array(a) + v*t_; m.ball(q, (6.6 + t_*2.2, 6.6 + t_*2.2, 1.7), IRON)
            for j in range(5): an = j*1.257; m.limb((d[0] + cos(an)*5, d[1] + 2 + sin(an)*5, d[2] - 2), (d[0] + cos(an)*10.6, d[1] + 3 + sin(an)*9, d[2] - 5), 1.3, .3, IRON)
            m.limb((8, -7, 27 + zz), (12, -10, 46 + zz), 1.8, 1.6, WOOD); m.limb((2, -8, 28 + zz), (-3, -11, 43 + zz), 1.6, 1.5, WOOD)
        elif kind == 'bomber': # bloated, glowing seams, a powder keg on its back
            GR = M('#c9d082', '#98a052', '#606a3e', '#262a20'); CL = M('#a5604a', '#7a3f3c', '#502a34', '#22131c')
            for x in (-4, 4): leg(x, 0, 9, 3, CL, BLACK, 5)
            sq = wind*1.6 + hitk*2; zz = bob; m.ball((0, 1.6, 17 + zz), (10 + sq*.6, 9.4 + sq*.6, 9.4 + sq*.4), GR); m.cloth((0, 1, 8 + zz), [(8, 9.6), (3, 10), (0, 8.6)], CL, folds=6, amp=.06, hem=2.4, sq=.95)
            for pts in ([(-5, 9.8, 22), (-3, 11.6, 18.6), (-5.4, 10.6, 15.4)], [(3.4, 10.6, 21.4), (5.4, 10.2, 18), (3.6, 11.3, 14.6)], [(-3, 11.6, 18.6), (.5, 12.1, 16.8)]): m.path([(a, y + sq*.55, z_ + zz) for a, y, z_ in pts], [.7, .9, .6][:len(pts)], AMBER)
            m.cyl((0, -9.6 - sq*.4, 20 + zz), 6.2, 7.6, WOOD, rd=1.2); m.cyl((0, -9.6 - sq*.4, 24 + zz), 6.7, .9, IRON); m.cyl((0, -9.6 - sq*.4, 16 + zz), 6.7, .9, IRON); m.path([(0, -9.6, 27.6 + zz), (2, -10, 31 + zz), (.6 + s_, -9.4, 34 + zz)], [.6, .6, .5], ROPE); m.ball((.6 + s_, -9.4, 35 + zz), 1.7 + .4*sin(c*2), FLAME)
            for s in (-1, 1): m.path([(s*4, -4, 26 + zz), (s*5.6, 5, 25 + zz), (s*6.6, 9, 18 + zz)], [1, 1.1, 1], ROPE)
            hd = (0, 5 + hitk*2, 28.6 + zz); m.ball(hd, (5, 5, 4.9), GR); m.ball((0, hd[1] + 3.9, hd[2] - 1.8), (2.5, 1.9, 1.5 + hitk), AMBER)
            for s in (-1, 1):
                m.ball((s*2.2, hd[1] + 4.2, hd[2] + 1.2), (1.2, .9, 1), AMBER); sw = -s*s_*3; e, h = (s*12, 2 + sw*.5, 17 + zz), (s*11.6, 7 + sw + hitk*4, 12 + zz + hitk*6 + wind*8); m.limb((s*8.6, 1, 22.6 + zz), e, 3, 2.6, GR); m.limb(e, h, 2.5, 2.4, GR); m.ball(h, 2.7, GR)
        elif kind == 'shield': # a drowned guard behind a ship's hatch
            GR = M('#a5c9b4', '#73988f', '#48676c', '#1c2a34'); CL = M('#6f7fae', '#455384', '#2c3459', '#14172b')
            for x in (-3, 3): leg(x, 0, 11, 2.5, CL, BLACK, 5)
            m.ball((0, 0, 17 + bob), (5.8, 4.6, 6.4), CL); m.cloth((0, 0, 7 + bob), [(8, 5.4), (0, 6.6)], CL, folds=6, amp=.1, hem=2, sq=.8); m.ring((0, 0, 14 + bob), 5.2, .9, BRASS)
            hd = (0, 1.6 + hitk*2, 26.6 + bob); m.ball(hd, (5, 4.9, 5), GR); m.ball((0, hd[1] - .6, hd[2] + 2.2), (5.6, 5.6, 3.6), IRON); m.cyl((0, hd[1] - .4, hd[2] + 1), 6.6, .7, IRON); m.ball((0, hd[1] + 3.8, hd[2] - 2.6), (1.8, 1.4, .8), BLACK)
            for s in (-1, 1): m.ball((s*2, hd[1] + 4.3, hd[2] - .3), (1.4, 1.2, 1.1), RED)
            sw = s_*3; e, h = (-8, -sw*.5 - wind*3 + hitk*3, 16 + bob + wind*4), (-7.6 + hitk*3, 5 - sw - wind*7 + hitk*7, 13 + bob + wind*13 + hitk*3); m.limb((-5.2, 0, 21 + bob), e, 2.4, 2, CL); m.limb(e, h, 2, 1.8, GR)
            m.limb((h[0], h[1], h[2]), (h[0], h[1] + 4 + hitk*5, h[2] + 9 - hitk*8), .8, .8, WOOD); q = (h[0], h[1] + 4 + hitk*5, h[2] + 9 - hitk*8); m.box(q, (1.4, 3.4, 2), IRON, r=.6)
            y = 8.5 + (1.5*wind if atk is not None else 0); zz = bob + 13.5; m.limb((5.2, 0, 21 + bob), (6.4, y - 2, 16 + bob), 2.4, 2, CL)
            if shield:
                R_ = (-.06, 0, -.18); m.box((3.6, y, zz), (6.8, 1.5, 9.6), WOOD, r=.8, rot=R_)
                for dz in (-6.4, 6.4): m.box((3.6, y + .9, zz + dz), (7, 1.3, 1), IRON, r=.4, rot=R_)
                m.box((3.6, y + .9, zz), (1, 1.3, 9), DWOOD, r=.3, rot=R_); m.ball((3.9, y + 2.2, zz), (2.7, 1.6, 2.7), BRASS)
            else: m.ball((6.8, y - .5, 14.6 + bob), 2.2, GR)
        return m
    return b
JOBS = {
 'mother_float': (lambda: [mother(i/4) for i in range(4)], 112, 128, 56, 112), 'mother_cast': (lambda: [mother(i/5, i/4.4) for i in range(5)], 112, 128, 56, 112),
 'warden_idle': (lambda: [warden(i/2 + .25) for i in range(2)], 96, 96, 48, 80), 'warden_walk': (lambda: [warden(i/4, True) for i in range(4)], 96, 96, 48, 80), 'warden_attack': (lambda: [warden(0, atk=i/5) for i in range(6)], 96, 96, 48, 80),
 'hound_idle': (lambda: [hound(.25), hound(.75)], 56, 48, 28, 36), 'hound_walk': (lambda: [hound(i/4, True) for i in range(4)], 56, 48, 28, 36), 'hound_attack': (lambda: [hound(0, bite=i) for i in range(4)], 56, 48, 28, 36),
}
for K, (w, h, px, py) in {'runner': (48, 48, 24, 40), 'breaker': (80, 80, 40, 66), 'bomber': (56, 56, 28, 46), 'shield': (48, 48, 24, 40), 'shieldless': (48, 48, 24, 40)}.items():
    k, sh = ('shield', False) if K == 'shieldless' else (K, True)
    JOBS[K + '_idle'] = ((lambda k=k, sh=sh: [rig(k, .25, shield=sh), rig(k, .75, shield=sh)]), w, h, px, py); JOBS[K + '_walk'] = ((lambda k=k, sh=sh: [rig(k, i/4, True, shield=sh) for i in range(4)]), w, h, px, py); JOBS[K + '_attack'] = ((lambda k=k, sh=sh: [rig(k, 0, atk=i, shield=sh) for i in range(6)]), w, h, px, py)
def one(a):
    k, c, r = a; fr, w, h, px, py = JOBS[k]; return k, c, r, render(fr()[c](), w, h, px, py, yaw=r*pi/4, tilt=.42)
if __name__ == '__main__':
    os.environ['OMP_NUM_THREADS'] = '1'; prev = sys.argv[1] == 'preview'; names = [k for k in JOBS if len(sys.argv) < 3 or any(k.startswith(p) for p in sys.argv[2:])]
    todo = [(k, c, r) for k in names for c in range(len(JOBS[k][0]())) for r in range(8)]
    if prev: todo = [t for t in todo if (t[1] == 0 and t[2] in (0, 1, 2, 4)) or (t[2] == 1 and t[1] in (2, 3))]
    with Pool(4) as p: res = p.map(one, todo, chunksize=2)
    if prev:
        Z = 4; W = 1900; S = Image.new('RGBA', (W, 2600), (120, 160, 80, 255)); x = y = mh = 0
        for k, c, r, im in res:
            im = im.resize((im.width*Z, im.height*Z), 0)
            if x + im.width > W: x = 0; y += mh; mh = 0
            S.paste(im, (x, y), im); x += im.width; mh = max(mh, im.height)
        S.crop((0, 0, W, y + mh)).convert('RGB').save('prev.png')
    else:
        im = {}
        for k, c, r, i in res:
            n = len(JOBS[k][0]()); w, h = JOBS[k][1:3]
            if k not in im: im[k] = Image.new('RGBA', (w*n, h*8))
            im[k].paste(i, (c*w, r*h))
        for k in im: im[k].save(OUT + k + '_sheet.png')
        print(len(im), 'sheets')
