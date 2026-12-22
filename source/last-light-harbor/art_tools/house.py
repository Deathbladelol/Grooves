import sys, json
from math import sin, cos, pi
from sculpt import *
from creatures import BONE, BRASS, FLAME, AMBER, RED, IRON, BLACK, ROPE, WOOD, DWOOD, MOON, STONE, MOSS, DSTONE, WHITE
from props import ROCK, LEAF, JL, CORY, CORR, CORB, PAINT, REDP, WAX, CLOTH, ICE, OBS, CAP, BARK, SNOW
from PIL import ImageDraw
M = Mat; W = {}
BLUE = M('#8fc4ee', '#4f86c0', '#31588e', '#1c2c4c'); CREAM = M('#fffaf0', '#ece0cc', '#bcaaa8', '#4a3a40'); COPPER = M('#ffb98a', '#d07a4a', '#8a4636', '#3a1c1e', spec='#fff0dc'); TEAL = M('#8fe0d0', '#45a19a', '#2a686e', '#173640'); POT = M('#e58e60', '#b95c40', '#7c3a34', '#351a1e'); OAK = M('#dba566', '#b37a42', '#7a4d30', '#38211f'); GREENB = M('#8cc67a', '#4c8f58', '#2e5f48', '#17302a')
def P(n, w, h, px, py, **k):
    def d(f): W[n] = (f, w, h, px, py, k); return f
    return d
def bed(q, posts):
    m = Model(); m.box((0, 22, 6), (17, 2, 6), OAK, r=1); m.box((0, -23, 11), (17.6, 2.2, 11), OAK, r=1); m.box((0, 0, 5), (16.4, 23, 3), DWOOD, r=1); m.box((0, 0, 9), (15.4, 21.4, 2.4), CREAM, r=1.6); m.box((0, 7, 10.6), (16.2, 15, 2.8), q, r=2); m.box((0, -7.4, 12.6), (16.3, 2.4, 1.8), CREAM, r=1.2); m.ball((0, -15, 13), (11, 5, 3), WHITE)
    for s in (-1, 1): m.cyl((s*16, -23, 12.6), 2, 12, WOOD); m.ball((s*16, -23, 25), 2.4, BRASS if posts else WOOD); m.cyl((s*16, 22, 7), 2, 7, WOOD); m.ball((s*16, 22, 14.6), 2.2, BRASS if posts else WOOD)
    for x, y in ((-8, 2), (8, 2), (0, 9), (-8, 16), (8, 16)): m.ball((x, y, 13.3), (2.6, 2.6, .6), CORY)
    return m
P('bed', 44, 72, 22, 40, tilt=.8)(lambda: bed(BLUE, 0)); P('bed3', 44, 72, 22, 40, tilt=.8)(lambda: bed(REDP, 1))
@P('chest', 36, 36, 18, 24)
def _():
    m = Model(); m.box((0, 0, 5), (13, 6.6, 5), WOOD, r=.8); m.cyl((0, 0, 10), 6.6, 13, OAK, rot=(0, pi/2, 0), rd=.8)
    for x in (-9, 9): m.box((x, 0, 5), (1.3, 7.1, 5.2), BRASS, r=.4); m.cyl((x, 0, 10), 7.1, 1.3, BRASS, rot=(0, pi/2, 0), rd=.3)
    m.box((0, 6.8, 9), (2.2, 1, 2.6), BRASS, r=.5); m.ball((0, 7.8, 8.6), .7, BLACK); return m
@P('kitchen', 66, 66, 33, 52)
def _():
    m = Model(); m.box((0, 0, 9), (27, 8, 9), OAK, r=.8); m.box((0, 0, 18.8), (28.4, 9.2, 1.4), ROCK, r=.6)
    for x in (-19, -6): m.box((x, 8, 8), (5.6, .7, 6), WOOD, r=.5); m.ball((x + 3.4, 9, 10), .9, BRASS)
    m.box((13.6, 1, 9.6), (11.4, 8.4, 9.6), IRON, r=1); m.box((13.6, 9.2, 8), (7.6, .8, 4.6), BLACK, r=.5); m.box((13.6, 9.6, 6.4), (6.4, .7, 2.4), LAVA_ if False else AMBER, r=.5); m.limb((6.6, 10.6, 14.6), (20.6, 10.6, 14.6), .7, .7, BRASS); m.cyl((13.6, 0, 21), 8, .8, BLACK)
    m.cyl((13.6, 0, 25), 6.4, 3.4, COPPER, rd=1); m.cyl((13.6, 0, 28.8), 6.7, .7, COPPER); m.ball((13.6, 0, 30.4), 1.3, BRASS)
    for s in (-1, 1): m.ring((13.6 + s*7, 0, 26), 1.5, .6, COPPER, rot=(pi/2, 0, 0))
    m.box((-15, 1, 21), (6.4, 4.4, .8), DWOOD, r=.4); m.ball((-17, 1, 23.4), (2.6, 2.2, 2.2), CORR); m.ball((-13, 2, 23), (2.4, 2, 1.9), LEAF); m.cyl((-4, -3, 23.4), 2.6, 3.6, PAINT, r2=2.2); m.limb((-4, -3, 26), (-6, -3, 31), .6, .8, WOOD); m.limb((-4, -3, 26), (-2, -3, 31), .6, .8, WOOD); m.path([(-26, -7, 19), (-26, -7, 27), (-23, -4, 28)], [1.1, 1, .8], IRON); return m
@P('cshelf', 62, 26, 31, 20, tilt=.3)
def _():
    m = Model(); m.box((0, 0, 1), (26, 3.4, 1), OAK, r=.4)
    for x, r, h, c in ((-21, 2.6, 3.4, PAINT), (-14.6, 2.4, 4.4, BLUE), (-8, 2.8, 2.6, POT), (6, 2.4, 4, GREENB), (12, 2.6, 3, CREAM), (19, 3, 4.4, COPPER)): m.cyl((x, 0, 2 + h), r, h, c, rd=.8); m.cyl((x, 0, 2.4 + h*2), r*.8, .7, WOOD)
    for x, l in ((-1, 4), (1.6, 5.4)): m.limb((x, 2, 0), (x, 2, -l), .6, .6, IRON); m.ball((x, 2, -l - 1), 1.5, IRON)
    return m
@P('fireplace', 58, 74, 29, 62, tilt=.42)
def _():
    m = Model(); m.box((0, -3, 30), (13, 6, 28), ROCK, r=1); R = np.random.default_rng(3)
    for z in range(8):
        for x in range(5): xx = -18 + x*9 + (z % 2)*3; m.box((max(-18, min(18, xx)), -1 + (0 if z < 5 else -2), 3 + z*4.6), (4.2 if z < 5 else 3.4, 7.4, 2.1), [ROCK, DSTONE, STONE][int(R.integers(3))], r=1.1) if z < 5 or abs(xx) < 12 else None
    m.box((0, 1, 26), (22, 8.4, 1.9), OAK, r=.7); m.box((0, 5, 9.6), (11, 3, 9), BLACK, r=1.4); m.box((0, 6, 1), (15, 7, 1), DSTONE, r=.5)
    m.limb((-7, 8, 3), (7, 7, 3), 1.8, 1.7, BARK); m.limb((-5, 8, 3), (6, 9.4, 5), 1.6, 1.5, WOOD)
    m.cyl((-15, 2, 31), 1.3, 3, WAX); m.ball((-15, 2, 35.4), (1, 1, 1.7), FLAME); m.cyl((14, 2, 30.6), 2.6, 2.6, BLUE); [m.limb((14, 2, 33), (14 + a*3, 2, 38), .6, 1.4, c) for a, c in ((-1, CORR), (0, CORY), (1, CORB))]; return m
@P('table', 48, 46, 24, 32)
def _():
    m = Model(); [m.limb((x, y, 0), (x, y, 13), 1.7, 1.9, WOOD) for x in (-14, 14) for y in (-6, 6)]; m.box((0, 0, 14.4), (18, 10, 1.7), OAK, r=.8); m.box((0, 0, 16.3), (5.4, 10.2, .4), REDP, r=.2)
    m.cyl((-11, 1, 18.6), 2.2, 2.4, PAINT); m.ring((-14, 1, 18.6), 1.2, .5, PAINT, rot=(pi/2, 0, 0)); m.cyl((10, 0, 16.8), 4.6, .7, CREAM); m.ball((10, 0, 18), (3, 2.6, 1.6), CORY); m.cyl((0, -2, 18.8), 1.2, 2.4, WAX); m.ball((0, -2, 22.4), (.9, .9, 1.6), FLAME); return m
@P('chair', 26, 40, 13, 32)
def _():
    m = Model(); [m.limb((x, y, 0), (x, y, 9), 1.2, 1.2, WOOD) for x in (-5.4, 5.4) for y in (-5, 5)]; m.box((0, 0, 10), (7, 6.4, 1.2), OAK, r=.6); m.box((0, .4, 11.6), (5.6, 5, 1), REDP, r=.8); [m.limb((x, -5.4, 10), (x, -6.4, 24), 1.3, 1.3, WOOD) for x in (-5.4, 5.4)]; [m.box((0, -6, z), (6, .9, 1.5), OAK, r=.5) for z in (16, 21.6)]; return m
@P('plant', 36, 46, 18, 38)
def _():
    m = Model(); m.cyl((0, 0, 5), 4.4, 5, POT, r2=6.2, rd=.8); m.cyl((0, 0, 10), 6.7, 1.2, POT); m.cyl((0, 0, 11), 5, .4, DWOOD)
    for i in range(9): a = i*.698 + .2; r = 9 + (i % 3); m.path([(0, 0, 10), (cos(a)*r*.55, sin(a)*r*.45, 21 + (i*5 % 7)), (cos(a)*r*1.15, sin(a)*r*.8, 19 + (i*5 % 7))], [1.2, 3, .8], LEAF if i % 3 else JL)
    return m
@P('flowers', 26, 34, 13, 28)
def _():
    m = Model(); m.ball((0, 0, 4.4), (4, 4, 4.4), BLUE); m.cyl((0, 0, 8.6), 2.4, 1.2, BLUE, r2=3)
    for x, y, h, c in ((-4, 0, 17, CORR), (0, 1, 20, CORY), (4.4, 0, 16, WHITE), (-1.6, 3, 14.6, CORB)):
        m.limb((0, 0, 9), (x, y, h), .6, .6, LEAF); [m.ball((x + cos(i*1.257)*1.9, y + .8, h + sin(i*1.257)*1.9), 1.5, c) for i in range(5)]; m.ball((x, y + 2, h), 1.1, AMBER if c is not CORY else BARK)
    return m
@P('lamp', 26, 56, 13, 49)
def _(): m = Model(); m.cyl((0, 0, 1), 5, 1, BRASS); m.limb((0, 0, 1), (0, 0, 28), 1.1, 1, BRASS); m.ball((0, 0, 26), (2, 2, 2), BRASS); m.cyl((0, 0, 34), 7.4, 5, M('#fff6c8', '#ffdf8a', '#eeb05a', '#7a4a2a', glow=True), r2=4.4); m.cyl((0, 0, 29.4), 7.7, .7, BRASS); m.ball((0, 0, 40), 1.2, BRASS); return m
@P('candles', 22, 24, 11, 18)
def _(): m = Model(); m.cyl((0, 0, .8), 7, .8, BRASS); [(m.cyl((x, y, 1 + h), 1.7, h, WAX), m.ball((x, y, h*2 + 3), (1, 1, 1.9), FLAME)) for x, y, h in ((-3, -1, 4.6), (2.6, -1, 3.2), (0, 3, 2.2))]; return m
@P('bookcase', 44, 62, 22, 52, tilt=.32)
def _():
    m = Model(); m.box((0, -4, 21), (15.4, 1, 21), DWOOD, r=.4); R = np.random.default_rng(4); [m.box((s*15, 0, 21.5), (1.4, 5, 21.5), OAK, r=.5) for s in (-1, 1)]; [m.box((0, 0, z), (15, 5, 1.1), OAK, r=.4) for z in (1, 14.6, 28.2, 42)]
    C = [REDP, BLUE, GREENB, CORY, CORB, CREAM, TEAL]
    for r in range(3):
        x = -12.6
        while x < 12:
            if r == 1 and 3 < x < 9: m.ball((6.4, 1, 19), (3, 3, 3.2), BONE); x = 10.4; continue
            w = 1.2 + R.random()*.7; h = 4 + R.random()*1.6; m.box((x + w, 1, 2 + r*13.6 + h), (w, 3.6, h), C[int(R.integers(7))], r=.4); x += w*2 + .2
    m.ball((-8, 0, 45.6), (3, 3, 2.6), POT); [m.limb((-8, 0, 47), (-8 + a*5, 1, 52 - abs(a)*3), .8, 1.5, LEAF) for a in (-1, 0, 1)]; return m
@P('dogbed', 40, 28, 20, 17, tilt=.7)
def _(): m = Model(); m.ball((0, 0, 1.6), (13, 7.4, 2.4), CREAM); [m.limb((cos(i*pi/6)*13, sin(i*pi/6)*7.4, 3 + max(0, -sin(i*pi/6))*2), (cos((i + 1)*pi/6)*13, sin((i + 1)*pi/6)*7.4, 3 + max(0, -sin((i + 1)*pi/6))*2), 2.9, 2.9, POT) for i in range(12)]; m.limb((-3, 2, 4), (3, 2, 4), 1, 1, BONE); return m
@P('shelf', 42, 30, 21, 24, tilt=.3)
def _():
    m = Model(); m.box((0, 0, 1), (16, 3.6, 1), OAK, r=.4); [m.limb((s*12, 1, 0), (s*12, -2, -4), 1, .7, IRON) for s in (-1, 1)]; m.cyl((-11, 0, 5.4), 2.8, 3.4, M('#d8f4f6', '#9accd8', '#5f93a8', '#2a4654')); m.cyl((-11, 0, 9.4), 2.5, .8, WOOD); m.ball((-3, 0, 4.4), (3, 2.6, 2.6), CORR); m.limb((-3, 0, 5), (0, 0, 8), 1.8, .5, CORR); m.ball((5, 0, 5.4), (3.2, 3.2, 3.4), CORY); m.cyl((12, 0, 4.6), 2.2, 2.6, POT); [m.limb((12, 0, 7), (12 + a*3.4, 1, 11), .7, 1.1, LEAF) for a in (-1, 0, 1)]; return m
@P('trophy', 34, 34, 17, 20, tilt=.25)
def _():
    m = Model(); m.cyl((0, -3, 2), 11, 1.4, DWOOD, rot=(pi/2, 0, 0)); m.cyl((0, -2, 2), 9, 1.4, OAK, rot=(pi/2, 0, 0)); m.ball((0, 2, 3.4), (5.6, 5, 5.4), BONE); m.box((0, 4, -2.4), (3.2, 2.6, 2), BONE, r=.9)
    for s in (-1, 1): m.ball((s*2.4, 6.4, 3.4), (1.6, 1.4, 1.8), BLACK); m.path([(s*4.6, 1, 6), (s*9, 2, 8), (s*10, 3, 13)], [1.7, 1.4, .4], DWOOD)
    [m.limb((x, 6.8, -1.4), (x, 6.8, -3.6), .5, .4, BLACK) for x in (-1.6, 0, 1.6)]; return m
# ---- icons
def I(n, **k): return P('it_' + n, 32, 32, 16, 22, **{'tilt': .55, **k})
def bowlm(m, c, food, r=9): m.cyl((0, 0, 3.4), r*.55, 3.6, c, r2=r, rd=1); m.cyl((0, 0, 7), r - .9, .5, food)
@I('corn')
def _(): m = Model(); m.limb((-4, 0, 0), (5, 0, 13), 3.6, 2.4, CORY, ); m.path([(-6, 1.6, -2), (-3, 3, 4), (3, 2.6, 8)], [1.6, 3, .5], LEAF); m.path([(-6, 0, -2), (-6.4, 2, 5), (-3, 1, 11)], [1.6, 2.6, .5], LEAF); [m.ball((-3 + i*1.7 + s*.9, 3.2, 3.4 + i*2.4 - s*.8), .8, WAX) for i in range(4) for s in (-1, 1)]; return m
@I('pumpkin')
def _(): PU = M('#ffc05c', '#ee8130', '#a94a28', '#4a1c1a'); m = Model(); [m.ball((cos(i*.785)*4.6, sin(i*.785)*4, 6), (5.2, 5.2, 6.4), PU) for i in range(8)]; m.limb((0, 0, 11), (2, 0, 16), 1.7, 1.3, LEAF); m.ball((5, 2, 13), (3.4, 2.4, .9), LEAF); return m
@I('herb')
def _(): m = Model(); [(m.path([(0, 0, -2), (x*.6, 0, 7), (x, 1, 13 - abs(x)*.5)], [.8, .9, .6], LEAF), [m.ball((x*.75 + s*1.8, 1, 4 + j*3.2), (1.9, 1, 1.3), LEAF) for j in range(3) for s in (-1, 1)], m.ball((x, 1, 14 - abs(x)*.5), 1.6, CORB)) for x in (-6, 0, 6)]; m.ring((0, 0, 0), 2, .9, ROPE); return m
def seedbag(c): m = Model(); m.ball((0, 0, 5), (8, 6, 7), M('#e8cf9c', '#bd9a66', '#866648', '#3c2a26')); m.cyl((0, 0, 12), 3.2, 1.6, M('#e8cf9c', '#bd9a66', '#866648', '#3c2a26'), r2=5); m.ring((0, 0, 11), 3.2, 1, REDP); m.ball((0, 5.6, 5), (3.4, 1.4, 3.6), c); [m.ball((x, 8, -1), (1.3, 1.3, 1), c) for x in (-6, 6, 8.6)]; return m
for k, c in (('corn', CORY), ('pumpkin', M('#ffc05c', '#ee8130', '#a94a28')), ('herb', CORB)): I('seed_' + k)(lambda c=c: seedbag(c))
@I('can')
def _(): m = Model(); m.cyl((-1, 0, 5), 6.6, 6, TEAL, r2=5.4, rd=.8); m.path([(4, 0, 3), (10, 0, 11)], [1.7, 1.2], TEAL); m.cyl((11.4, 0, 12.6), 1.6, 1.4, BRASS, r2=3.2, rot=(0, .7, 0)); m.path([(-6, 0, 3), (-12, 0, 8), (-6, 0, 12.6)], [1.1, 1.1, 1.1], BRASS); m.cyl((-1, 0, 11), 4.4, .5, BLACK); return m
CAR = M('#ffb060', '#f07a30', '#b0482a', '#4a1c1a')
@I('meal_roast')
def _(): m = Model(); m.cyl((0, 0, 1), 11, 1, CREAM, rd=.6); [m.limb((-6 + i*4, 3 - i*1.6, 3), (1 + i*3.4, -3 - i*.4, 3.6), 2.1, .8, CAR) for i in range(3)]; [m.ball((-7 + i*4, 4 - i*1.6, 3.6), 1.5, LEAF) for i in range(3)]; return m
@I('meal_bread')
def _(): BR = M('#f5c878', '#cf8a3e', '#8f5228', '#3d2018'); m = Model(); m.ball((0, 0, 4.4), (11, 7, 6), BR); [m.limb((x, 5, 7.6), (x + 2.6, -1, 10.2), .9, .9, CREAM) for x in (-6, -1, 4)]; return m
@I('meal_soup')
def _(): m = Model(); bowlm(m, IRON, CAR, 10); [m.ball((x, y, 7.6), 1.4, c) for x, y, c in ((-3, 1, CREAM), (3, 3, LEAF), (2, -3, CREAM))]; [m.ring((s*10.4, 0, 6), 1.6, .7, IRON, rot=(pi/2, 0, 0)) for s in (-1, 1)]; return m
@I('meal_tea')
def _(): m = Model(); m.cyl((-1, 0, 5), 5.4, 5, PAINT, r2=6.4, rd=.8); m.cyl((-1, 0, 9.8), 5.4, .5, GREENB); m.ring((7, 0, 5), 3, 1, PAINT, rot=(pi/2, 0, 0)); m.ball((-2, 1, 10.6), (2.4, 1.6, .6), LEAF); m.cyl((-1, 0, -.6), 9, .7, PAINT); return m
@I('meal_curry')
def _(): m = Model(); bowlm(m, BARK, CORY, 10); m.ball((-3, -1, 7.6), (4, 3.6, 2.2), WHITE); [m.ball((x, y, 8), 1.4, c) for x, y, c in ((4, 2, CAR), (2, -4, REDP), (6, -1, LEAF))]; return m
@I('meal_feast')
def _(): BR = M('#f5c878', '#cf7a3e', '#8f4628', '#3d1c18'); m = Model(); m.cyl((0, 0, 1), 13, 1, BRASS, rd=.6); m.ball((0, -1, 6), (8, 6, 5.6), BR); [(m.limb((s*6, 2, 6), (s*10, 5, 9), 2.4, 1, BR), m.ball((s*10.6, 5.4, 9.8), 1.3, BONE)) for s in (-1, 1)]; [m.ball((x, 6, 2.8), 2, c) for x, c in ((-6, REDP), (-2, LEAF), (2, CAR), (6, CORB))]; return m
@I('egg')
def _(): m = Model(); m.ball((0, 0, 6), (6.4, 6, 8), CREAM); return m
@I('milk')
def _(): m = Model(); m.cyl((0, 0, 5), 6.4, 6, IRON, r2=5.4, rd=1); m.cyl((0, 0, 12), 5, 1.6, IRON, r2=3.6); m.cyl((0, 0, 14.4), 4.4, .9, IRON); m.ball((0, 5.6, 5), (3, 1.6, 2.6), WHITE); return m
def eggs(kind):
    m = Model()
    if kind == 'pan': m.cyl((-2, 0, 1), 10, 1.4, BLACK, r2=11); m.limb((8, 0, 2), (15, 0, 3), 1.2, 1.4, WOOD); m.ball((-3, 0, 2.4), (7.4, 6, 1), WHITE); m.ball((-3, 0, 3.6), (2.7, 2.7, 1.9), AMBER)
    elif kind == 'cheese': C = M('#ffe88a', '#f2bd40', '#b9802e', '#4a2e1c'); m.box((0, 0, 4), (9, 6, 4.4), C, r=.8); [m.ball(p, r, M('#d99a30', '#c4842a', '#a06824')) for p, r in (((-4, 6, 5), 1.6), ((3, 6, 3), 2), ((1, 0, 8.4), 1.8), ((-5, -2, 8.4), 1.2))]
    else: m.cyl((0, 0, 2), 10, 2.4, M('#f5c878', '#cf8a3e', '#8f5228', '#3d2018'), r2=11); m.cyl((0, 0, 4.6), 9.4, .7, CREAM if kind == 'cake' else AMBER); [m.ball((cos(i)*6, sin(i)*6, 5.8), 1.5, REDP) for i in range(6)]; m.ball((0, 0, 6), 2, LEAF if kind == 'pie' else REDP)
    return m
for n, k in (('meal_omelette', 'pan'), ('meal_pie', 'pie')): I(n)(lambda k=k: eggs(k))
@I('meal_egg')
def _(): m = Model(); [(m.cyl((x, y, 1.6), 3.4, 2, BLUE, r2=4, rd=.6), m.ball((x, y, 5.4), (3.4, 3.4, 4.4), CREAM)) for x, y in ((-5, -1), (5, 1))]; return m
@I('meal_milk')
def _(): m = Model(); m.cyl((-1, 0, 5), 5.2, 6, BLUE, r2=5.8, rd=.8); m.cyl((-1, 0, 10.8), 4.8, .5, WHITE); m.ring((7, 0, 5), 3, 1, BLUE, rot=(pi/2, 0, 0)); m.ball((-1, 5.6, 5), (2.4, 1, 2.4), WHITE); return m
def scroll(c): PA = M('#fff2cc', '#e2c58e', '#a88560', '#46302a'); m = Model(); m.box((0, 0, 7), (7.6, .8, 8), PA, r=.3); [m.limb((-8.6, 0, z), (8.6, 0, z), 2, 2, PA) for z in (-1.4, 15.4)]; [m.ball((s*10, 0, z), 1.3, DWOOD) for s in (-1, 1) for z in (-1.4, 15.4)]; m.ball((0, 1, 7), (4, 1.2, 4), c); m.ball((0, 2, 7), (1.7, 1, 1.7), WHITE); return m
for k, c in (('dash', BLUE), ('shock', CAP), ('heal', CORR), ('other', REDP)): I('sc_' + k, tilt=.2)(lambda c=c: scroll(c))
@I('bp', tilt=.2)
def _(): B = M('#6fa8e8', '#3f6fb8', '#28497f', '#152444'); m = Model(); m.box((0, 0, 7), (9, .8, 8), B, r=.3); m.limb((-9.6, 0, 15.6), (9.6, 0, 15.6), 2, 2, B); [m.box((x, .9, z), (a, .3, b), WHITE, r=.1) for x, z, a, b in ((0, 11, 5, .5), (0, 3, 5, .5), (-5, 7, .5, 4), (5, 7, .5, 4), (0, 7, .5, 3), (0, 6, 4, .4))]; return m
@I('coconut')
def _(): m = Model(); m.ball((-2, -1, 6), (7.6, 7, 7.4), BARK); m.ball((5, 4, 3), (5.6, 5, 5), BARK); m.ball((5.6, 7, 4), (4, 2.6, 3.8), WHITE); return m
@I('ice')
def _(): from props import shards; m = Model(); shards(m, [(0, 0, 18, 4.6, .05, 0), (-5, 2, 11, 3.4, -.25, 0), (5.4, 2, 12, 3.4, .25, 0)], ICE); return m
@I('obsidian')
def _(): from props import shards; m = Model(); shards(m, [(-1, 0, 17, 5.4, .08, 0), (6, 2, 10, 4, .3, 0), (-6, 2, 9, 4, -.3, 0)], OBS); return m
@I('glyph')
def _(): m = Model(); m.box((0, 0, 7), (6.4, 2, 8.4), STONE, r=1.4, rot=(0, .22, 0)); [m.box((x + (z - 7)*.22, 2.2, z), (1, .6, 1.1), CAP, r=.3) for x, z in ((0, 12), (-2.4, 9.6), (2.4, 9.6), (0, 7), (0, 3.4))]; return m
@I('brass')
def _(): m = Model(); m.ring((0, 0, 7), 5.6, 2, BRASS, rot=(pi/2, 0, 0)); [m.box((cos(i*pi/4)*8, 0, 7 + sin(i*pi/4)*8), (1.7, 1.7, 1.7), BRASS, r=.4, rot=(0, -i*pi/4, 0)) for i in range(8)]; return m
@I('lily')
def _():
    PET = M('#ffffff', '#d9d4ff', '#a08be0', '#4a3a80'); m = Model(); [m.path([(0, 0, 3), (cos(i*.785)*6, sin(i*.785)*5, 7), (cos(i*.785)*10, sin(i*.785)*8, 8)], [1.6, 2.6, .5], PET) for i in range(8)]; [m.limb((0, 0, 3), (cos(i*1.05)*3, sin(i*1.05)*3, 10), .5, .8, AMBER) for i in range(6)]; m.ball((0, 0, 1), (8, 6, 1.4), LEAF); return m
@I('moon')
def _(): m = Model(); m.ball((0, 0, 7), 7.6, M('#f6fbff', '#b9d6f7', '#6f93d6', '#26365f')); m.ball((2.6, 5.4, 8), (4.4, 3.4, 4.8), M('#8fb0ea', '#6f93d6', '#5574b8')); [m.limb((s*7, 0, 1), (s*9.6, 1, 4), 1.2, .5, BRASS) for s in (-1, 1)]; m.ring((0, 0, 1.4), 6, 1.2, BRASS); return m
# ---- flat pieces, painted
def paint(w, h, f): im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im); R = lambda c, x, y, a, b: d.rectangle((x, y, x + a - 1, y + b - 1), fill=c); f(R, d); return im
def rug(R, d):
    R('#4a1c30', 0, 2, 48, 26); R('#b8434c', 1, 3, 46, 24); R('#d9606a', 1, 3, 46, 1); R('#f0c274', 4, 6, 40, 18); R('#8f2f45', 5, 7, 38, 16); R('#b8434c', 7, 9, 34, 12)
    for x in range(10, 40, 8): d.polygon([(x + 3, 10), (x + 7, 14.5), (x + 3, 19), (x - 1, 14.5)], fill='#f0c274'); d.polygon([(x + 3, 12), (x + 5, 14.5), (x + 3, 17), (x + 1, 14.5)], fill='#3f6f9a')
    for x in range(1, 47, 3): R('#fff1d0', x, 0, 1, 2); R('#e0cda8', x, 28, 1, 2)
def rug2(R, d):
    for i, c in enumerate(('#1d2c4c', '#3f77b4', '#9fd0ee', '#3f77b4', '#f2ead2', '#2f5a94', '#6fb0de')): o = (0, 1, 4, 6, 9, 11, 14)[i]; d.ellipse((o, o*.8, 39 - o, 31 - o*.8), fill=c)
def painting(R, d):
    R('#3a2012', 0, 0, 28, 22); R('#e0a840', 1, 1, 26, 20); R('#8a5a20', 3, 3, 22, 16); R('#5a3a78', 4, 4, 20, 3); R('#c0567a', 4, 6, 20, 3); R('#ff9a5a', 4, 8, 20, 3); d.ellipse((13, 6, 19, 12), fill='#ffe38a'); R('#34558f', 4, 11, 20, 7); [R('#ffd27a', 12 + (i % 2)*2, 12 + i*2, 6 - i, 1) for i in range(3)]; R('#1e2a48', 4, 10, 6, 2); R('#e8e0d8', 6, 6, 2, 4); R('#d0504a', 6, 5, 2, 1); d.polygon([(20, 13), (20, 9), (23, 13)], fill='#fff4e0'); R('#4a2a20', 19, 14, 5, 1); R('#fff0b8', 1, 1, 26, 1)
def banner(R, d):
    R('#3a2012', 0, 0, 16, 3); R('#c98b50', 0, 1, 16, 1); d.polygon([(1, 3), (14, 3), (14, 27), (7.5, 22), (1, 27)], fill='#4a1828'); d.polygon([(2, 3), (13, 3), (13, 24), (7.5, 20), (2, 24)], fill='#c43f4a'); R('#e8707a', 2, 3, 2, 18); R('#ffd86a', 7, 7, 2, 9); R('#ffd86a', 5, 14, 6, 2); R('#fff4c0', 6, 6, 4, 3); R('#ffd86a', 2, 4, 12, 1)
def window(R, d): # panes stay see-through
    R('#2c1a1c', 0, 0, 28, 24); R('#b37a42', 1, 1, 26, 20); R('#dba566', 1, 1, 26, 1); R('#dba566', 0, 20, 28, 2); R('#7a4d30', 0, 22, 28, 1); [d.rectangle((x, y, x + 9, y + 6), fill=(0, 0, 0, 0)) for x in (3, 15) for y in (3, 12)]; [R('#5f3a28', x, y - 1, 10, 1) for x in (3, 15) for y in (3, 12)]
def curtains(R, d):
    for x, s in ((0, 1), (30, -1)):
        d.polygon([(x + (0 if s > 0 else 7), 1), (x + (7 if s > 0 else 0), 1), (x + (4 if s > 0 else 3), 14), (x + (6 if s > 0 else 1), 25), (x + (0 if s > 0 else 7), 25)], fill='#c8505a'); R('#e88088', x + 2, 3, 1, 21); R('#8f2f45', x + 5, 3, 1, 9); R('#ffd86a', x + (0 if s > 0 else 2), 14, 6, 1)
    R('#3a2012', 0, 0, 38, 2); R('#e0a840', 0, 0, 38, 1)
def floorw(R, d):
    g = np.random.default_rng(1); C = ['#c48a52', '#bb8049', '#cc935a', '#b87c46']
    for y in range(8):
        R(C[(y*3) % 4], 0, y*8, 128, 8); x = int(g.integers(10, 40))
        while x < 128: w = int(g.integers(26, 44)); R(C[int(g.integers(4))], x, y*8, 128 - x, 8); R('#8a5534', x, y*8, 1, 8); R('#7c4a2e', x + 2, y*8 + 3, 1, 1); R('#7c4a2e', x - 2, y*8 + 3, 1, 1); x += w
        R('#8a5534', 0, y*8 + 7, 128, 1); R('#dba268', 0, y*8, 128, 1)
        for i in range(7): R('#a86f40', int(g.integers(120)), y*8 + 2 + int(g.integers(4)), int(g.integers(4, 12)), 1)
def floors(R, d):
    g = np.random.default_rng(2); C = ['#a9a5b6', '#a09cae', '#b2aebd', '#9a96a9']; R('#726d84', 0, 0, 128, 64)
    for y in range(4):
        x = -8*(y % 2)
        while x < 128: w = (16, 20, 24)[int(g.integers(3))]; c = C[int(g.integers(4))]; R(c, x, y*16, w - 1, 15); R('#c8c4d0', x, y*16, w - 1, 1); R('#878299', x, y*16 + 14, w - 1, 1); x += w
def wallw(R, d):
    for x in range(16): c = ['#8f5c3a', '#865536', '#97633f'][x*7 % 3]; R(c, x*8, 0, 8, 48); R('#5a3626', x*8, 0, 1, 48); R('#a8724a', x*8 + 1, 0, 1, 48); R('#74482f', x*8 + 4, (x*13) % 34 + 4, 1, 6)
    R('#4a2c22', 0, 0, 128, 5); R('#a06a42', 0, 1, 128, 2); R('#4a2c22', 0, 40, 128, 8); R('#b07a4c', 0, 41, 128, 4); R('#d09a62', 0, 41, 128, 1)
def walls(R, d):
    g = np.random.default_rng(5); C = ['#8d899c', '#837f93', '#9793a5', '#7a768b']; R('#575268', 0, 0, 128, 48)
    for y in range(6):
        x = -6*(y % 2)
        while x < 128: w = (12, 15, 18)[int(g.integers(3))]; R(C[int(g.integers(4))], x, y*8, w - 1, 7); R('#aba7b8', x, y*8, w - 1, 1); x += w
    R('#4a2c22', 0, 0, 128, 5); R('#a06a42', 0, 1, 128, 2); R('#4a2c22', 0, 40, 128, 8); R('#b07a4c', 0, 41, 128, 4); R('#d09a62', 0, 41, 128, 1)
FLAT = {'rug': (48, 30, rug), 'rug2': (40, 32, rug2), 'painting': (28, 22, painting), 'banner': (16, 28, banner), 'window': (28, 24, window), 'curtains': (38, 26, curtains), 'floor1': (128, 64, floorw), 'floor3': (128, 64, floors), 'wall1': (128, 48, wallw), 'wall3': (128, 48, walls)}
if __name__ == '__main__':
    meta = {}; ims = []
    for n, (f, w, h, px, py, k) in W.items():
        im = render(f(), w, h, px, py, **{'tilt': .5, **k}); b = im.getbbox(); i = im.crop(b)
        if n.startswith('it_'): # centred on a 24 or 32 square
            s = 24 if max(i.size) <= 24 else 32; q = Image.new('RGBA', (s, s)); q.paste(i, ((s - i.width)//2, (s - i.height)//2)); q.save('out/' + n + '.png'); ims.append(q); continue
        i.save(f'out/home_{n}.png'); meta[n] = [i.width, i.height, px - b[0], py - b[1]]; ims.append(i)
    for n, (w, h, f) in FLAT.items(): i = paint(w, h, f); i.save(f'out/home_{n}.png'); meta[n] = [w, h, w//2, h]; ims.append(i)
    json.dump(meta, open('out/home.json', 'w')); Z = 4; S = Image.new('RGBA', (1500, 2400), (120, 160, 80, 255)); x = y = mh = 0
    for im in ims:
        im = im.resize((im.width*Z, im.height*Z), 0)
        if x + im.width > 1500: x = 0; y += mh; mh = 0
        S.paste(im, (x, y), im); x += im.width + 8; mh = max(mh, im.height + 8)
    S.crop((0, 0, 1500, y + mh)).convert('RGB').save('prevh.png'); print(len(ims))
