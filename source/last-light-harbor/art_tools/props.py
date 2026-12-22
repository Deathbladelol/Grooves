import sys, os, json
from math import sin, cos, pi
from sculpt import *
from creatures import BONE, BRASS, FLAME, AMBER, RED, IRON, BLACK, ROPE, WOOD, DWOOD, MOON, STONE, MOSS, DSTONE, WHITE, INNER, ROBE
from multiprocessing import Pool
M = Mat
ROCK = M('#c9c6d2', '#908c9e', '#625c74', '#352f42'); SAND = M('#f6e3b0', '#d9bb80', '#a5835a', '#4a3530'); ICE = M('#f6fdff', '#a9def5', '#5fa3d6', '#2a4a78', spec='#ffffff'); SNOW = M('#ffffff', '#dbe8f6', '#a3b8d8', '#4a5a80')
OBS = M('#7d6f9c', '#3a3150', '#1f1930', '#0e0a18', spec='#e9dcff'); BASALT = M('#7d7480', '#544c58', '#38323e', '#1a161e'); LAVA = M('#fff0a0', '#ffa63a', '#f0522a', '#5a1a18', glow=True)
CORR = M('#ff9e8c', '#e8566a', '#a5335c', '#46173a'); CORY = M('#ffe08a', '#f0a640', '#b86a30', '#4a2620'); CORB = M('#b9a2f0', '#7f68c8', '#4f418f', '#241c48'); PEARL = M('#ffffff', '#f3dff0', '#c4a4cc'); SHELL = M('#f7d9ee', '#c58fc0', '#7d5590', '#36223f'); SHELLIN = M('#ffeef2', '#f7b9c4', '#d17f9a')
LEAF = M('#8fd05a', '#4b9a43', '#256640', '#12301f'); JL = M('#7cc653', '#38853f', '#1c5638', '#0d2b20'); JLA = M('#e0b84e', '#a87a2e', '#6d4a24', '#33211a'); JLW = M('#e9f2fa', '#9fbfae', '#587d70', '#22382f'); PINE = M('#5e9f76', '#33705c', '#1e4a4a', '#0f2530'); BARK = M('#a1764c', '#6f4a34', '#452b28', '#20141a'); ASH = M('#847a84', '#57505c', '#383240', '#19151e'); PALEB = M('#b5a8c0', '#7d6f8e', '#51466a', '#251d33')
CAP = M('#a6fff0', '#3cc9c4', '#1f7f97', '#123248'); CAPP = M('#ffb8f0', '#cf62c4', '#7d3890', '#321744'); STEM = M('#f7f0da', '#d3c4ac', '#968496'); GOLD = BRASS; RUST = M('#c98a62', '#8f543e', '#5a3334', '#26161c'); CLOTH = M('#e26a5c', '#b13c44', '#752840', '#2c1220'); WAX = M('#fff8e2', '#ecdab8', '#bda28c'); PAINT = M('#f3efe6', '#cfc7cc', '#948aa2', '#3a3046'); REDP = M('#ec6f5c', '#c43f45', '#832a42', '#331424')
W = {}  # name: (builder, w, h, px, py, options)
def P(name, w, h, px, py, **k):
    def d(f): W[name] = (f, w, h, px, py, k); return f
    return d
def rng(s): return np.random.default_rng(s)
def rockpile(m, pts, mat):
    for x, y, r in pts: m.ball((x, y, r*.45), (r, r*.85, r*.8), mat, rot=(0, .3*x/9, x))
def shards(m, L, mat):
    for x, y, h, r, tx, ty in L: m.cyl((x + tx*h/2, y + ty*h/2, h/2 - 1), r, h/2, mat, r2=r*.12, rot=(-ty, tx, 0), rd=.1)
def bowl(m, z, r=8, lit=False, mat=None):
    m.cyl((0, 0, z), r*.62, 2.6, mat or BRASS, r2=r, rd=.8); m.cyl((0, 0, z + 2.8), r + .6, .8, mat or BRASS); m.cyl((0, 0, z + 3.5), r - 1.2, .4, BLACK)
# -------------------------------------------- beacons: one per island, bowls all at the same height (35)
@P('beacon_palm', 44, 64, 22, 54)
def _():
    m = Model(); rockpile(m, [(-8, 2, 5), (7, 3, 5.6), (0, 6, 5), (3, -5, 5)], SAND)
    for i in range(6): a = i*pi/3 + .3; m.limb((cos(a)*7.5, sin(a)*7.5, 0), (cos(a)*4.8, sin(a)*4.8, 35), 1.7, 1.5, WOOD)
    for z, r in ((9, 7.4), (21, 6.3), (30, 5.6)): m.ring((0, 0, z), r, 1.2, ROPE)
    m.box((0, 7.4, 16), (4.6, 1.3, 6.4), DWOOD, r=1)
    for s in (-1, 1): m.ball((s*2, 9, 18), (1.3, .8, 1.3), WHITE); m.ball((s*2, 9.6, 18), .6, BLACK)
    m.box((0, 9, 13), (2.8, .7, 1.1), CLOTH, r=.4); bowl(m, 35, mat=WOOD)
    for i in range(7): a = i*.9; m.path([(cos(a)*7, sin(a)*7, 34), (cos(a)*10.5, sin(a)*10.5, 33), (cos(a)*12, sin(a)*12, 28)], [1.4, 1.3, .3], LEAF)
    return m
@P('beacon_frost', 48, 64, 24, 54)
def _():
    m = Model(); m.cyl((0, 0, 3), 11, 3, ROCK, r2=9.4, rd=1); m.cyl((0, 0, 19), 6.4, 14, ROCK, r2=5.4, rd=1); m.cyl((0, 0, 18), 7, 1.3, DSTONE)
    shards(m, [(-8, 4, 21, 3.4, -.25, .1), (8, 3, 26, 3.8, .2, .05), (3, 8, 15, 3, .1, .3), (-4, 8, 12, 2.6, -.15, .3), (-9, -3, 28, 3.6, -.12, 0)], ICE); m.ball((0, 1, 5.6), (9.5, 8.6, 1.6), SNOW); bowl(m, 35, mat=IRON)
    for i in range(9): a = i*.7; m.limb((cos(a)*8.4, sin(a)*8.4, 36.6), (cos(a)*8.6, sin(a)*8.6, 31.5 - i % 3), 1, .2, ICE)
    return m
@P('beacon_iron', 46, 64, 23, 54)
def _():
    m = Model(); rockpile(m, [(-8, 3, 6), (7, 4, 6), (0, 8, 5)], BASALT)
    for i in range(7): a = i*.9; m.cyl((cos(a)*4.6, sin(a)*4.6, 13 + (i*5 % 4)), 3, 13 + (i*5 % 4), OBS, rd=.5)
    for i in range(3): a = i*2.1 + .9; m.path([(cos(a)*7.6, sin(a)*7.6, 5), (cos(a + .3)*7.7, sin(a + .3)*7.7, 12), (cos(a)*7.5, sin(a)*7.5, 19)], [1, .9, .4], LAVA)
    m.cyl((0, 0, 31), 5, 3.4, BASALT, r2=7); bowl(m, 35, r=8.4, mat=IRON)
    for i in range(5): a = i*1.257 + .3; m.limb((cos(a)*8.4, sin(a)*8.4, 37), (cos(a)*11.6, sin(a)*11.6, 42), 1.3, .3, IRON)
    return m
@P('beacon_jungle', 46, 64, 23, 54)
def _():
    m = Model(); m.box((0, 0, 3), (11, 9, 3), STONE, r=1); m.box((0, 0, 8), (8.4, 7, 2.6), DSTONE, r=1); m.box((0, 0, 21), (5.6, 5, 11), STONE, r=1.2); m.box((0, 0, 31), (7.4, 6.4, 1.8), DSTONE, r=.8)
    for z in (15, 21, 27): m.box((0, 5, z), (2.2, .7, 1), CAP, r=.4)
    for s in (-1, 1): m.box((s*3, 5, 18), (.7, .6, 1.8), CAP, r=.3)
    m.path([(-7, 6, 0), (-6.4, 5, 12), (-1, 6.4, 19), (5.6, 5, 24), (6.6, 2, 33)], [1.5, 1.3, 1.2, 1.1, .8], JL)
    for x, y, z, r in ((-7, 5, 8, 2.6), (0, 6.6, 19, 2), (6, 5, 25, 2.4), (7, 3, 33, 2.8), (-6.4, 4, 33, 2.6), (9, 6, 6, 3), (-9, 7, 5, 2.4)): m.ball((x, y, z), (r, r, r*.7), MOSS)
    bowl(m, 35, mat=DSTONE); return m
@P('beacon_reef', 50, 66, 25, 56)
def _():
    m = Model(); rockpile(m, [(-8, 3, 5), (7, 5, 5), (1, -5, 5)], SAND); m.limb((0, 0, 0), (0, 0, 34), 3.4, 2.6, WOOD); m.cyl((0, 0, 27), 6, 3.4, DWOOD, r2=7.4); m.cyl((0, 0, 30.4), 8, .8, BRASS)
    m.limb((-14, 0, 22), (14, 0, 20), 1.4, 1.2, WOOD); m.cloth((5, 1.6, 6), [(15, 6), (0, 5)], PAINT, folds=5, amp=.2, sq=.16, hem=4)
    for s in (-1, 1): m.limb((s*11, 5, 0), (s*2, 1, 27), .5, .5, ROPE)
    m.ring((-7, 5, 8), 4.4, 1.4, REDP, rot=(pi/2 - .25, 0, .3)); m.limb((-7, 6.4, 12.6), (-7, 6.6, 11), 1.7, 1.7, PAINT); m.limb((-7, 6.4, 5), (-7, 6.6, 3.6), 1.7, 1.7, PAINT)
    for x, y, c in ((9, 6, CORR), (11, 3, CORY)):
        for j in (-1, 0, 1): m.limb((x, y, 0), (x + j*2.6, y, 6 - abs(j)), 1.3, .9, c)
    bowl(m, 35); return m
def lighthouse(lit):
    m = Model(); rockpile(m, [(-16, 4, 9), (15, 6, 10), (0, 14, 9), (-9, 12, 7), (9, 14, 6), (18, -4, 8)], ROCK)
    m.cyl((0, 0, 42), 13, 40, PAINT, r2=8, rd=.5)
    for z, r in ((14, 12.7), (40, 11), (66, 9.4)): m.cyl((0, 0, z), r + .35, 6.4, REDP, r2=r - .45, rd=.2)
    m.box((0, 13, 9), (4, 1.6, 7), DWOOD, r=.6); m.ball((0, 13.2, 16), (4, 1.4, 3), DWOOD); m.ball((2, 14.6, 9), .8, BRASS)
    for z in (31, 54): m.box((0, 11.6 - (z - 31)*.06, z), (1.9, 1.2, 3), AMBER if lit else BLACK, r=.6)
    m.cyl((0, 0, 83), 12.4, 1.4, IRON)
    for i in range(12): a = i*pi/6; m.limb((cos(a)*11.6, sin(a)*11.6, 84), (cos(a)*11.6, sin(a)*11.6, 89), .5, .5, IRON)
    m.ring((0, 0, 89.4), 11.6, .6, IRON); m.cyl((0, 0, 92), 7, 7.6, FLAME if lit else M('#8fb3c9', '#4f6f8f', '#2f4460', '#161d30'))
    for i in range(8): a = i*pi/4 + .2; m.limb((cos(a)*7.2, sin(a)*7.2, 84), (cos(a)*7.2, sin(a)*7.2, 99), .6, .6, IRON)
    m.cyl((0, 0, 100), 9.4, 1, IRON); m.cyl((0, 0, 105), 8.6, 5, REDP, r2=1); m.ball((0, 0, 111), 1.8, BRASS); return m
P('lighthouse', 64, 134, 32, 116, tilt=.36)(lambda: lighthouse(False)); P('lighthouseon', 64, 134, 32, 116, tilt=.36)(lambda: lighthouse(True))
# -------------------------------------------- small shrine pieces
@P('tiki', 24, 44, 12, 38)
def _():
    m = Model(); m.cyl((0, 0, 14), 5.6, 14, WOOD, r2=6.4, rd=1); m.box((0, 4.6, 21), (6, 2.4, 2), DWOOD, r=1)
    for s in (-1, 1): m.ball((s*2.8, 6, 17.6), (2, 1.6, 2), WHITE); m.ball((s*2.8, 7.4, 17.6), 1, BLACK); m.ball((s*7, 0, 16), (1.6, 1.4, 3.4), WOOD); m.ball((s*7.4, .6, 11.6), 1.2, BRASS)
    m.limb((0, 6, 17), (0, 7, 13.4), 1.3, 1.9, DWOOD); m.box((0, 5.8, 8.4), (4.2, 1.4, 2.2), BLACK, r=1)
    for x in (-2.6, 0, 2.6): m.box((x, 6.8, 9.2), (.9, .7, 1.2), WHITE, r=.3)
    m.cyl((0, 0, 3), 6.4, 1.2, CLOTH)
    for i in range(7): t = (i - 3)*.32; m.limb((sin(t)*4, 0, 27), (sin(t)*10, -1, 28 + cos(t)*9), 1.5, .7, [CLOTH, CORY, LEAF][i % 3])
    return m
@P('spire', 26, 44, 13, 38)
def _(): m = Model(); shards(m, [(0, 0, 33, 4.4, .02, 0), (-4, 2, 19, 3.2, -.25, .1), (4.4, 1, 23, 3.2, .22, .05), (1, 5, 11, 2.6, .05, .3)], ICE); m.ball((0, 1, 0), (9, 6.6, 2), SNOW); return m
def pillar(g):
    m = Model(); m.box((0, 0, 2), (6.4, 5.6, 2), DSTONE, r=.8); m.box((0, 0, 17), (4.6, 4.2, 14), STONE, r=1.2); m.box((.4, 0, 31.6), (5.6, 5, 1.8), DSTONE, r=1); m.ball((-3, 1, 33), (4, 4, 1.8), MOSS); m.ball((5, 4, 5), (2.6, 2, 2.6), MOSS)
    for x, z in ((0, 27), (-1.6, 24.6), (1.6, 24.6), (0, 22), (0, 16), (-1.6, 13), (0, 13), (1.6, 10), (0, 8)): m.box((x, 4.2, z), (1, .6, 1.1), g, r=.3)
    return m
P('pillar', 20, 44, 10, 38)(lambda: pillar(M('#6c6c84', '#55536e', '#3c3a54'))); P('pillarOn', 20, 44, 10, 38)(lambda: pillar(CAP)); P('pillarHi', 20, 44, 10, 38)(lambda: pillar(FLAME))
@P('grave', 24, 32, 12, 26)
def _():
    m = Model(); m.box((0, 0, 9), (6, 2, 9), ROCK, r=1); m.cyl((0, 0, 17.4), 6, 2, ROCK, rot=(pi/2, 0, 0), rd=.8); m.box((0, 2.2, 14), (.9, .5, 4.4), DSTONE, r=.2); m.box((0, 2.2, 15), (3, .5, .9), DSTONE, r=.2); m.ball((0, 2, 0), (9, 5, 1.8), M('#8f9c84', '#66755f', '#46513f')); m.ball((-4.4, 1.4, 19), (3.4, 2, 2), MOSS)
    m.cyl((4.4, 5.4, 3), 1.2, 2, WAX); m.ball((4.4, 5.4, 6), (.9, .9, 1.5), FLAME); m.cyl((7, 4.4, 2), 1, 1.4, WAX); return m
# -------------------------------------------- landmarks you only find on one island
@P('clam', 60, 46, 30, 34)
def _():
    m = Model(); m.ball((0, 6, 1), (24, 14, 4), SAND)
    for top in (0, 1):
        for i in range(9):
            t = (i - 4)*.29; r = 21 - abs(i - 4)*.9
            if top: m.path([(sin(t)*4, -9, 5), (sin(t)*r*.72, -11, 17), (sin(t)*r, -8 + cos(t)*2, 6 + cos(t)*r)], [2, 3.4, 2.7], SHELL)
            else: m.path([(sin(t)*4, -9, 5), (sin(t)*r*.8, 2, 2.4), (sin(t)*r, -7 + cos(t)*r, 6)], [2, 3.6, 2.8], SHELL)
    m.ball((0, -7, 15), (14.5, 2.2, 11), SHELLIN); m.ball((0, 1, 5.6), (15, 9, 2.6), SHELLIN); m.ball((0, 3, 11), 5.4, PEARL); m.ball((-19, 9, 3), (3, 3, 2.4), CORY); return m
@P('idol', 56, 74, 28, 62)
def _():
    m = Model(); m.ball((0, 3, 0), (22, 13, 3), SAND); m.box((0, 0, 25), (12, 10, 25), ROCK, r=4); m.box((0, 7, 38), (13.4, 5, 3.6), ROCK, r=2); m.limb((0, 10, 36), (0, 14, 22), 3, 4.4, ROCK); m.box((0, 9, 14), (7.6, 3.4, 2.2), DSTONE, r=1.6); m.box((0, 5, 5), (13, 9, 5), ROCK, r=3)
    for s in (-1, 1): m.ball((s*6.4, 10.4, 31), (3.6, 2, 2.6), BLACK); m.box((s*13, -1, 28), (2.4, 4, 10), ROCK, r=1.6)
    m.cyl((0, -1, 52), 11, 4, CLOTH, r2=9.4, rd=1.4); m.ring((0, 2, 9), 13, 1.8, LEAF, rot=(.5, 0, 0))
    for i in range(6): a = i*.62 + .02; m.ball((cos(a)*13, 2 + sin(a)*11.4, 9 + sin(a)*-6 + 1.5), 2, [CORR, CORY, PAINT][i % 3])
    m.ball((-9, 3, 50), (5, 5, 2), MOSS); return m
@P('ribs', 92, 58, 46, 44)
def _():
    m = Model(); m.ball((0, 2, 0), (42, 15, 3.4), SNOW)
    for i in range(6):
        x = -26 + i*9.4; r = 24 - abs(i - 2.2)*2.8
        for s in (-1, 1): m.path([(x, s*3, 1 + r*1.05), (x + 1, s*r*.46, r*1.0), (x + 2, s*r*.62, r*.55), (x, s*r*.5, 0)], [1.6, 2.1, 1.9, 1.3], BONE)
    m.path([(-32, 0, 17), (-18, 0, 25), (0, 0, 26), (16, 0, 22), (32, 0, 9)], [1.6, 2.4, 2.4, 2, 1], BONE)
    m.ball((-36, 5, 7), (9, 7, 7), BONE); m.limb((-41, 7, 5), (-45, 9, 2), 4.4, 2.2, BONE); m.ball((-37, 11, 9), (2.6, 2, 2.6), BLACK); shards(m, [(30, 6, 14, 3.4, .2, .1), (36, 3, 9, 2.8, .3, 0), (-20, 10, 9, 2.6, -.1, .2)], ICE); m.ball((-34, 3, 13.4), (6, 5, 1.8), SNOW); return m
@P('iceberg', 64, 72, 32, 60)
def _():
    m = Model(); shards(m, [(-2, -2, 54, 10, -.03, 0), (11, 0, 38, 8, .16, 0), (-14, 1, 34, 8, -.2, 0), (4, 8, 24, 7, .06, .2), (-8, 9, 16, 5, -.1, .24), (18, 6, 17, 5, .3, .1)], ICE); m.ball((0, 4, 0), (27, 14, 4.6), SNOW)
    m.ball((1, 9, 12), (3, 1, 5), M('#5a86b8', '#44699c', '#34517e')); return m
@P('vent', 60, 48, 30, 38)
def _():
    m = Model(); m.cyl((0, 0, 10), 24, 11, BASALT, r2=10, rd=2); m.cyl((0, 0, 20.4), 10.6, 1.8, ASH, rd=1); m.cyl((0, 0, 22), 7.4, .7, LAVA)
    for pts in ([(2, 9, 21), (4, 13, 16), (2, 18, 9), (7, 23, 1)], [(-6, 7, 21), (-11, 11, 13), (-13, 16, 5)], [(9, 4, 20), (15, 6, 12), (19, 9, 4)]): m.path(pts, [2.2, 1.8, 1.8, 2.2][:len(pts)], LAVA)
    rockpile(m, [(-21, 8, 5), (20, 11, 5), (-6, 22, 4)], BASALT); return m
@P('columns', 60, 58, 30, 44)
def _():
    m = Model()
    for i, (x, y, h) in enumerate([(-16, 0, 14), (-9, -5, 26), (-8, 4, 17), (-1, -8, 36), (0, 1, 27), (1, 9, 12), (8, -5, 30), (9, 4, 19), (16, -1, 20), (17, 7, 9), (-16, 8, 7), (-1, 16, 5)]): m.cyl((x, y, h/2), 4.9, h/2, BASALT, rd=.3); m.cyl((x, y, h), 3.9, .5, ASH)
    m.path([(-5, 8, 1), (-3, 6, 6), (-4.4, 5.4, 12)], [1.4, 1.2, .5], LAVA); return m
def shroom(m, x, y, h, r, c, lean=0):
    m.path([(x, y, 0), (x + lean*.4, y, h*.5), (x + lean, y, h)], [r*.28, r*.22, r*.2], STEM); m.ball((x + lean, y, h), (r, r, r*.62), c); m.cyl((x + lean, y, h - r*.14), r*1.02, r*.14, STEM, rd=.3)
    for i in range(5): a = i*1.4 + x; q = r*.62; m.ball((x + lean + cos(a)*q, y + sin(a)*q, h + r*.5), r*.14, PAINT)
@P('shrooms', 58, 62, 29, 50)
def _(): m = Model(); shroom(m, -4, -3, 36, 15, CAP, 3); shroom(m, 14, 4, 20, 9, CAPP, 2); shroom(m, -16, 5, 15, 8, CAPP, -2); shroom(m, 4, 11, 8, 5, CAP, 1); shroom(m, -8, 12, 5, 3.6, CAP); m.ball((0, 4, 0), (20, 10, 3), MOSS); return m
@P('serpent', 64, 62, 32, 50)
def _():
    m = Model(); m.box((0, -4, 5), (22, 11, 5), DSTONE, r=2); m.box((0, -4, 13), (16, 9, 5), STONE, r=2); m.limb((0, -4, 14), (0, -2, 36), 9, 8, STONE); m.ball((0, 3, 40), (10.4, 11, 8), STONE); m.box((0, 13, 38), (7.4, 6, 3.2), STONE, r=2.4); m.box((0, 11, 29.6), (6.4, 6.4, 1.8), DSTONE, r=1.4, rot=(.25, 0, 0)); m.ball((0, 8, 34), (6.6, 6, 3), BLACK)
    for s in (-1, 1): m.ball((s*6.4, 10.6, 42.6), (2.2, 2.2, 2), CAP); m.limb((s*5, 17, 36), (s*5, 17, 30.4), 1.4, .3, BONE); m.ball((s*11, -2, 40), (3, 5, 8), DSTONE); m.path([(s*9, 6, 0), (s*12, 6, 14), (s*8, 5, 27)], [1.8, 1.4, .8], JL)
    m.limb((0, 13, 33), (0, 21, 27), 1.2, 1, CLOTH)
    for x, y, z, r in ((-6, 0, 47, 5), (15, 4, 11, 5), (-17, 5, 11, 5), (7, 6, 18, 3.4), (-20, 7, 2, 5)): m.ball((x, y, z), (r, r, r*.55), MOSS)
    return m
@P('anchor', 56, 62, 28, 50)
def _():
    m = Model(); m.ball((0, 3, 0), (22, 11, 4), SAND); t = .32; X = lambda x, z: (x*cos(t) + z*sin(t), 0, z*cos(t) - x*sin(t) + 4)
    m.limb(X(0, 0), X(0, 40), 3, 2.4, RUST); m.limb(X(-10, 34), X(10, 34), 1.9, 1.9, DWOOD); m.ring(X(0, 45), 4.6, 1.5, RUST, rot=(pi/2, 0, 0)); m.path([X(-19, 14), X(-14, 5), X(0, 0), X(14, 5), X(19, 14)], [1.4, 2.8, 3.6, 2.8, 1.4], RUST)
    for s in (-1, 1): m.limb(X(s*19, 18), X(s*14, 11), .6, 3.4, RUST)
    m.path([X(0, 46), (20, 5, 32), (22, 8, 14), (14, 12, 3), (2, 14, 3)], [1.1]*5, IRON); m.ball((-10, 8, 5), (4, 3, 4), CORR); m.ball((-14, 6, 6), (3, 3, 4), CORY); return m
@P('coral', 56, 48, 28, 38)
def _():
    m = Model(); R = rng(5); rockpile(m, [(-10, 2, 8), (9, 3, 9), (0, 7, 7)], ROCK)
    def br(p, a, l, r, c, d):
        q = (p[0] + sin(a)*l, p[1] + (R.random() - .5)*3, p[2] + cos(a)*l); m.limb(p, q, r, r*.8, c)
        if d: br(q, a - .55, l*.75, r*.8, c, d - 1); br(q, a + .5, l*.75, r*.8, c, d - 1)
        else: m.ball(q, r*1.15, c)
    br((-10, 2, 5), -.2, 11, 2.3, CORR, 2); br((10, 1, 6), .2, 10, 2.1, CORB, 2); br((0, 8, 4), 0, 6, 1.9, CORY, 1); m.ball((17, 9, 3), (4.6, 4, 3.8), CORY); m.ball((-18, 9, 2), (4, 3.6, 3), CORB)
    for i in range(5): a = i*1.257 + .3; m.limb((3, 14, 1.4), (3 + cos(a)*4.6, 14 + sin(a)*4.6, 1), 1.5, .8, REDP)
    return m
@P('figure', 60, 66, 30, 54)
def _():
    m = Model(); m.ball((0, 3, 0), (26, 12, 3.4), SAND) # a ship's bow standing out of the sand, with its carved lady
    for i in range(7): z = 2 + i*5; q = 1 - (i - 6)*-.03; w_ = 9 + i*1.5; [m.path([(s*(w_ + 3), -12, z), (s*w_*.75, -2, z + 1), (0, 9 + i*1.2, z + 3)], [2.7, 2.7, 2.3], WOOD if i % 2 else DWOOD) for s in (-1, 1)]
    m.path([(0, 10, 2), (0, 15, 20), (0, 19, 38)], [2.6, 2.4, 2.6], DWOOD); m.limb((0, 12, 38), (0, 26, 56), 2.4, 1.6, WOOD); m.limb((0, 18, 26), (0, 21, 38), 4, 3.4, PAINT); m.ball((0, 22.6, 43), (3.4, 3.2, 4), M('#ffe3c4', '#e0a884', '#a06a5a')); m.ball((0, 20.6, 44.6), (4.4, 4, 4.6), GOLD); m.ball((0, 21, 31), (4.6, 3.4, 4), REDP); return m
@P('lamptree', 56, 74, 28, 64)
def _():
    m = Model(); m.path([(0, 0, 0), (-3, 0, 14), (2, 0, 28), (-2, 0, 42), (4, 0, 54)], [6, 4.6, 3.8, 2.8, 1], PALEB)
    for pts, r in (([(2, 0, 28), (12, 2, 36), (21, 3, 34)], [2.6, 1.8, .9]), ([(-1, 0, 38), (-12, 1, 48), (-21, 3, 45)], [2.4, 1.7, .8]), ([(-2, 0, 20), (-11, 4, 27), (-16, 5, 25)], [2.2, 1.5, .8]), ([(0, 0, 45), (9, -1, 54), (15, 0, 53)], [1.9, 1.2, .6]), ([(-4, 0, 1), (-12, 5, 0)], [3, 1]), ([(4, 0, 1), (12, 5, 0)], [3, 1])): m.path(pts, r, PALEB)
    for x, y, z in ((21, 3, 34), (-21, 3, 45), (-16, 5, 25), (15, 0, 53), (10, 2, 35)): m.limb((x, y, z), (x, y, z - 5), .4, .4, ROPE); m.cyl((x, y, z - 6), 2.8, .8, BRASS, r2=1); m.ball((x, y, z - 9), (2.5, 2.5, 3), FLAME); m.cyl((x, y, z - 12), 2.4, .6, BRASS)
    return m
@P('keeper', 48, 72, 24, 60)
def _():
    m = Model(); m.box((0, 0, 3), (15, 12, 3), DSTONE, r=1); m.box((0, 0, 9), (11, 9, 3.6), ROCK, r=1); m.cloth((0, 0, 12), [(26, 5.4), (16, 6.8), (0, 9.4)], ROCK, folds=6, amp=.1, sq=.85); m.ball((0, 0, 42), (4.8, 4.8, 5.4), ROCK); m.cyl((0, .4, 45.6), 6.6, .7, ROCK); m.ball((0, 0, 47), (4.8, 4.8, 3.4), ROCK); m.box((0, 4.6, 39.4), (3, 1.6, 3), PAINT, r=1.2)
    m.path([(6, 0, 35), (11, 5, 38), (12, 7, 48)], [2.8, 2.4, 2.2], ROCK); m.cyl((12, 7, 52), 3, .8, BRASS); m.ball((12, 7, 55.4), (2.5, 2.5, 3), FLAME); m.cyl((12, 7, 58.8), 3, 1, BRASS, r2=.8); m.path([(-6, 0, 35), (-9, 4, 28), (-4, 8, 25)], [2.8, 2.4, 2], ROCK); m.ball((-6, 5, 13.6), (5, 3.6, 2), MOSS); m.ball((-4, 0, 37), (4, 3.6, 1.6), MOSS)
    for x in (-9, -5, 6): m.cyl((x, 11, 7), 1.3, 2, WAX); m.ball((x, 11, 10), (.9, .9, 1.5), FLAME)
    return m
# -------------------------------------------- small ground pieces per island
def sm(n, w=20, h=20): return P(n, w, h, w//2, h - 5)
@sm('gp_palm', 22, 16)
def _():
    m = Model()
    for i in range(5): a = i*1.257 + .3; m.limb((-4, 1, 1.4), (-4 + cos(a)*4, 1 + sin(a)*4, .9), 1.5, .7, CORR)
    m.limb((5, 0, 2), (8, 2, 1), 2.6, .5, PAINT); return m
@sm('gp_palm2', 18, 22)
def _():
    m = Model()
    for i in range(7): t = (i - 3)*.4; m.path([(0, 0, 0), (sin(t)*5, 0, 7), (sin(t)*8, 1, 9 - abs(i - 3)*1.6)], [1.1, 1.1, .3], LEAF)
    m.ball((-1, 3, 5), 1.9, CORR); m.ball((3, 3, 4), 1.6, CORY); return m
@sm('gp_frost', 24, 16)
def _(): m = Model(); m.ball((-2, 0, 0), (9, 5.6, 4.6), SNOW); shards(m, [(5, 3, 7, 2, .15, .1), (8, 2, 4.6, 1.6, .3, 0)], ICE); return m
@sm('gp_frost2', 16, 16)
def _():
    m = Model(); [m.limb((0, 0, 0), (sin(t)*6, 0, cos(t)*8), .8, .5, BARK) for t in (-.7, -.2, .35, .8)]; m.ball((0, 1, 0), (5, 3.6, 1.8), SNOW); m.ball((3, 1, 6), 1.2, REDP); m.ball((-4, 1, 5.6), 1.2, REDP); return m
@sm('gp_iron', 24, 16)
def _(): m = Model(); rockpile(m, [(-5, 0, 5), (4, 1, 5.6)], BASALT); m.path([(-2, 5, .6), (1, 3, 2), (4, 6, .6)], [1, 1.2, .8], LAVA); return m
@sm('gp_iron2', 20, 18)
def _():
    m = Model(); m.ball((0, 0, 5), (4.6, 4.4, 4.4), BONE); m.box((0, 3, 1.6), (2.8, 2, 1.6), BONE, r=.8)
    for s in (-1, 1): m.ball((s*2, 3.8, 5), (1.4, 1.2, 1.5), BLACK); m.path([(s*3.6, 0, 7), (s*7, 1, 9), (s*8, 1, 12)], [1.4, 1.1, .3], DWOOD)
    return m
@sm('gp_jungle', 24, 20)
def _():
    m = Model()
    for i in range(9): a = i*.698; m.path([(0, 0, 0), (cos(a)*5, sin(a)*4, 7), (cos(a)*9.4, sin(a)*6, 3.4)], [1.1, 1.5, .3], JL)
    return m
@sm('gp_jungle2', 20, 20)
def _(): m = Model(); shroom(m, -2, 0, 9, 4.6, CAP, 1); shroom(m, 4, 2, 5, 3.2, CAP); shroom(m, -6, 3, 4, 2.6, CAPP); return m
@sm('gp_reef', 22, 20)
def _():
    m = Model(); [m.limb((-3, 0, 0), (-3 + sin(t)*8, 0, cos(t)*9), 1.4, 1.2, CORR) for t in (-.6, 0, .6)]; [m.limb((5, 2, 0), (5 + sin(t)*5, 2, cos(t)*6), 1.2, 1, CORB) for t in (-.4, .5)]; return m
@sm('gp_reef2', 24, 16)
def _(): m = Model(); m.limb((-7, 0, 1.4), (7, 1, 2.4), 1.8, 1.6, WOOD); m.limb((-3, 4, 1), (6, 5, 1), 1.4, 1.2, DWOOD); m.ring((4, 3, 4), 2.6, .8, BRASS, rot=(.9, 0, 0)); return m
@sm('gp_light', 20, 18)
def _():
    m = Model()
    for x, y, h in ((-4, 0, 3.4), (0, 1, 2.2), (4, 0, 2.8)): m.cyl((x, y, h), 1.5, h, WAX); m.ball((x, y, h*2 + 1.6), (.9, .9, 1.6), FLAME)
    m.ball((0, 1, 0), (7, 4, 1.2), WAX); return m
@sm('gp_light2', 18, 22)
def _(): m = Model(); m.box((0, 0, 7), (1.2, 1, 7), PALEB, r=.4, rot=(0, .12, 0)); m.box((.4, 0, 9.4), (4.4, 1, 1.2), PALEB, r=.4, rot=(0, .12, 0)); m.ball((0, 1, 0), (6, 3.6, 1.8), M('#8f9c84', '#66755f', '#46513f')); return m
# -------------------------------------------- resources
@P('n_coconut', 26, 24, 13, 19)
def _():
    m = Model(); [m.path([(0, 0, 3), (cos(a)*6, sin(a)*5, 10), (cos(a)*11, sin(a)*7, 6)], [1.2, 1.7, .4], LEAF) for a in [i*1.05 for i in range(6)]]
    for x, y in ((-4, 4), (4, 4), (0, 6.4)): m.ball((x, y, 4), (3.6, 3.6, 3.8), BARK)
    return m
@P('n_ice', 26, 28, 13, 23)
def _(): m = Model(); shards(m, [(0, 0, 20, 4.2, 0, 0), (-5, 1, 13, 3.2, -.22, 0), (5, 1, 15, 3.4, .2, 0), (1, 5, 8, 2.8, .05, .2)], ICE); return m
@P('n_obsidian', 28, 26, 14, 21)
def _(): m = Model(); shards(m, [(-1, 0, 18, 4.8, -.04, 0), (6, 1, 12, 4, .25, 0), (-6, 1, 11, 4, -.26, 0), (1, 5, 8, 3.2, .1, .2)], OBS); m.ball((0, 2, 0), (10, 6, 2), BASALT); return m
@P('n_glyph', 24, 28, 12, 23)
def _():
    m = Model(); m.box((0, 0, 9), (7, 3, 9.4), STONE, r=2, rot=(0, .06, 0)); m.ball((-5, 1.4, 17), (4, 3, 1.8), MOSS); m.ball((5, 3, 1), (4, 2.6, 2.4), MOSS)
    for x, z in ((0, 14), (-2.4, 11.6), (2.4, 11.6), (0, 9), (0, 5.4), (2.4, 4)): m.box((x, 3, z), (1, .6, 1.1), CAP, r=.3)
    return m
@P('n_salvage', 30, 24, 15, 19)
def _():
    m = Model(); m.limb((-9, -2, 3), (7, 0, 12), 2, 1.7, WOOD); m.limb((-8, 3, 1.6), (9, 3, 1.6), 1.9, 1.7, DWOOD); m.ring((4, 4, 6), 4.4, 1.2, BRASS, rot=(pi/2 - .5, 0, 0))
    for a in (0, .785, 1.571, 2.356): m.limb((4 - cos(a)*5.4, 5, 6 - sin(a)*5.4), (4 + cos(a)*5.4, 5, 6 + sin(a)*5.4), .7, .7, BRASS)
    m.ball((-6, 5, 3), (3, 2.6, 2.6), IRON); return m
@P('n_lily', 24, 26, 12, 21)
def _():
    m = Model(); PET = M('#ffffff', '#d9d4ff', '#a08be0', '#4a3a80')
    for x, y, h in ((0, 0, 13), (-5.4, 2, 8), (5, 3, 7)):
        m.limb((x*.5, y, 0), (x, y, h), .8, .7, LEAF)
        for i in range(6): a = i*1.047; m.limb((x, y, h), (x + cos(a)*3.8, y + sin(a)*3.4, h + 3), 1.3, .5, PET)
        m.ball((x, y, h + 2), 1.2, FLAME)
    for i in range(4): a = i*1.57 + .5; m.path([(0, 1, 0), (cos(a)*5, 1 + sin(a)*4, 3), (cos(a)*8, 1 + sin(a)*5, 1)], [1, 1.4, .3], LEAF)
    return m
# -------------------------------------------- trees that belong to one island
def pine(seed, h):
    R = rng(seed); m = Model(); m.limb((0, 0, 0), (0, 0, 12), 3.2, 2.6, BARK); n = 4
    for i in range(n):
        z = 8 + i*h*.2; r = 17 - i*3.7; ph = R.random()*6; m.cloth((0, 0, z), [(h*.36, .8), (h*.2, r*.42), (0, r)], PINE, folds=7, amp=.2, ph=ph, hem=4, sq=.9); m.cloth((0, 0, z + 2.6), [(h*.36, 1), (h*.22, r*.42), (h*.1, r*.68)], SNOW, folds=7, amp=.26, ph=ph, hem=6, sq=.9)
    return m
for i, (h, s) in enumerate(((52, 1), (46, 4), (58, 9))): P('snowtree' + ('' if i == 0 else str(i + 1)), 44, 70 if h > 50 else 62, 22, 62 if h > 50 else 54)(lambda h=h, s=s: pine(s, h))
def dead(seed):
    R = rng(seed); m = Model()
    def br(p, a, b, l, r, d):
        q = (p[0] + sin(a)*l, p[1] + sin(b)*l*.4, p[2] + cos(a)*l); m.limb(p, q, r, r*.72, ASH)
        if d == 2: m.path([(p[0] + sin(a)*l*.3, p[1] + r*.9, p[2] + cos(a)*l*.3), (p[0] + sin(a)*l*.55 + .6, p[1] + r*.86, p[2] + cos(a)*l*.55), (p[0] + sin(a)*l*.8, p[1] + r*.8, p[2] + cos(a)*l*.8)], [.9, 1, .4], LAVA)
        if d: [br(q, a + s*(.4 + R.random()*.4), R.random()*3, l*(.6 + R.random()*.18), r*.66, d - 1) for s in (-1, 1)]
        elif R.random() < .45: m.ball(q, 1.1, AMBER)
    br((0, 0, 0), (R.random() - .5)*.3, 0, 21, 4.6, 3)
    for s in (-1, 1): m.limb((0, 0, 2), (s*9, 4, 0), 3, .8, ASH)
    m.ball((0, 2, 0), (9, 5, 1.6), BASALT); return m
for i, s in enumerate((3, 8, 12)): P('ashtree' + ('' if i == 0 else str(i + 1)), 56, 66, 28, 58)(lambda s=s: dead(s))
def tone(L, i, T=((1, 1, 1), (1.17, 1.09, .98), (.8, .87, .95))): # the three versions of a tree: as drawn, a lighter warmer one, a deeper cooler one
    q = T[i]; o = []
    for m in L: n = M('#000000', '#000000', '#000000'); n.c = np.clip(m.c*np.array(q, np.float32), 0, 255); n.line = m.line; o.append(n)
    return o
def clumps(m, R, blobs, mats, r=4.6, n=13): # a crown of many small leaf clumps: darker low and at the back, lighter towards the upper left
    for cx, cy, cz, rx, ry, rz in blobs:
        m.ball((cx, cy - 1, cz - 1), (rx*.86, ry*.8, rz*.86), mats[2])
        for i in range(n):
            t = i*2.4 + R.random()*.5; v = 1 - 1.55*(i + .5)/n; q = (1 - v*v)**.5; x, y, z = cos(t)*q, abs(sin(t))*q, v
            k = z*.75 - x*.45 + (R.random() - .5)*.5; m.ball((cx + x*rx, cy + y*ry, cz + z*rz), (r + R.random()*.9, r, r*.86), mats[0 if k > .52 else 1 if k > -.12 else 2])
def ghost(seed, tn=0): # Lighthouse Rock: pale willows, hanging leaves in three depths of violet
    R = rng(seed); m = Model(); lean = (R.random() - .5)*10; m.path([(0, 0, 0), (lean*.4, 0, 14), (-lean*.2, 0, 28), (lean*.6, 0, 40)], [4.6, 3.6, 2.8, 1.6], PALEB)
    GH = [M('#b7a2da', '#8069b0', '#564284', '#221a3c'), M('#9280bc', '#67539a', '#443470', '#1e1736'), M('#6d5b98', '#4b3b78', '#33275a', '#181230')]; GH = tone(GH, tn, ((1, 1, 1), (1.09, 1.12, 1.06), (.82, .8, .86)))
    for i in range(11):
        a = i*.571 + R.random()*.3; r = 11 + R.random()*6; x, y, z = lean*.5 + cos(a)*r, sin(a)*r*.6, 40 + R.random()*7; l = 17 + R.random()*9; g = GH[2 if y < 0 else (0 if x < lean*.5 and i % 2 else 1)]
        if i % 2: m.limb((lean*.3, 0, 34), (x*.8, y*.8, z), 1.5, .8, PALEB)
        m.cloth((x, y, z - l), [(l + 1, 1.6), (l*.7, 4), (0, 2.2)], g, folds=5, amp=.3, ph=R.random()*6, hem=7)
    clumps(m, R, [(lean*.5, 0, 48, 12, 8, 6)], GH, r=4.2, n=15)
    [m.limb((0, 0, 2), (s*9, 4, 0), 3, .8, PALEB) for s in (-1, 1)]; return m
for i, s in enumerate((2, 6, 11)): P('ghosttree' + ('' if i == 0 else str(i + 1)), 54, 72, 27, 64)(lambda s=s, i=i: ghost(s, i))
def mang(seed, L): # Mangrove Isle: stilt roots, a wide crown of separate leaf clumps, hanging moss
    R = rng(seed); m = Model(); top = 26
    for i in range(7): a = i*.9 + R.random()*.3; r = 11 + R.random()*4; m.path([(cos(a)*r, sin(a)*r*.75, 0), (cos(a)*r*.62, sin(a)*r*.5, 9), (0, 0, 17)], [1.3, 1.6, 2.2], BARK)
    m.limb((0, 0, 14), (0, 0, top + 6), 3.6, 3, BARK)
    clumps(m, R, [(-12, 0, top + 9, 9, 7, 6), (12, -1, top + 8 + R.random()*3, 9.6, 7, 6), (1 + R.random()*4, 3, top + 7, 9, 7, 5), (-1 + R.random()*4, -1, top + 17, 12, 8, 7)], L, r=4.3, n=11)
    for i in range(7): x = -18 + i*5.8 + R.random()*2; z = top + 3 + R.random()*3; m.limb((x, 7, z), (x + R.random()*2 - 1, 8, z - 7 - R.random()*8), 1, .6, L[1 + i % 2])
    return m
JL3 = [M('#6aa84a', '#3b7a3c', '#225236', '#10281f'), M('#4a8a42', '#2a6238', '#1a4430', '#0d231c'), M('#2f6a3c', '#1e4c33', '#14382a', '#0a1c18')]
JA3 = [M('#d9ab48', '#a8772f', '#734c26', '#33211a'), M('#b98236', '#86592a', '#5b3a22', '#2a1a16'), M('#8c5a2c', '#643f24', '#452a1e', '#201412')]
JW3 = [M('#eef5fb', '#b9cfd6', '#7f9fa0', '#22382f'), M('#cfdfe8', '#8fafae', '#56797a', '#1c302c'), M('#93b2b0', '#577a78', '#355654', '#162826')]
for i, s in enumerate((2, 5, 9)):
    for suf, L in (('', JL3), ('_autumn', JA3), ('_winter', JW3)): P('jtree' + ('' if i == 0 else str(i + 1)) + suf, 60, 68, 30, 58)(lambda s=s, L=L, i=i: mang(s, tone(L, i)))
@P('choirpole', 32, 58, 16, 48)
def _():
    m = Model(); rockpile(m, [(-6, 2, 4.4), (5, 3, 5), (0, 6, 4)], DSTONE); m.limb((0, 0, 0), (0, 0, 30), 1.8, 1.5, DWOOD); m.limb((-9, 0, 26), (9, 0, 27), 1.1, 1.1, DWOOD); m.ball((0, 1.6, 34), (6.4, 3.4, 8.4), BLACK); m.ball((0, 3, 34), (5.4, 3.2, 7.4), WHITE)
    for s in (-1, 1): m.ball((s*2.2, 6, 35), (1.4, 1, 1.9), BLACK); m.limb((s*8.4, 0, 27), (s*8.6, 1, 20), .5, .5, ROPE); m.ball((s*8.6, 1, 18), (1.6, 1.2, 2), BONE)
    m.ball((0, 6, 30), (1.2, .9, .8), BLACK); return m
def cstone(mask):
    m = Model(); m.box((0, 0, 6), (4.4, 3, 7), STONE, r=2, rot=(0, .08 if mask else -.1, 0)); m.ball((-2, 1.4, 1), (4.4, 3, 2), MOSS)
    if mask:
        m.ball((0, 3.4, 8.4), (3.2, 1.6, 4), WHITE); [m.ball((s*1.3, 5, 9), (.8, .7, 1), BLACK) for s in (-1, 1)]
    else: m.cyl((0, 0, 14.6), 1.4, 2, WAX)
    return m
P('choirmask', 20, 28, 10, 23)(lambda: cstone(1)); P('choirwax', 20, 32, 10, 27)(lambda: cstone(0))
def banana(seed): # Palm Bay: broad-leaved fruit trees, long split leaves with a pale rib
    R = rng(seed); m = Model(); lean = (R.random() - .5)*6; T = M('#a9a765', '#7c7a42', '#525232', '#26261c'); m.path([(0, 0, 0), (lean*.4, 0, 13), (lean, 0, 26)], [4.2, 3.4, 2.8], T)
    for z in (6, 13, 19): m.ring((lean*z/26, 0, z), 3.6 - z*.03, .7, M('#8c8648', '#686538', '#47462a'))
    BL = [M('#94c052', '#569243', '#2f683c', '#143024'), M('#74a648', '#40793d', '#255637', '#112a20'), M('#4c8440', '#2d6038', '#1c4430', '#0d231c')]; RIB = M('#c3d67c', '#93b45a', '#5e8a45', '#143024')
    for i in range(12):
        a = i*.5236 + R.random()*.3; r = 16 + R.random()*5; h = 36 + (i % 3)*4.4 + R.random()*3; x, y = cos(a), sin(a)*.7; B = BL[2 if y < -.15 else (0 if i % 3 == 2 or x < -.5 else 1)]
        P4 = [(lean, 0, 25), (lean + x*r*.5, y*r*.5, h), (lean + x*r*.85, y*r*.85, h - 5), (lean + x*r*1.14, y*r*1.14, h - 18)]; m.path(P4, [1.2, 3.3, 3.5, .6], B)
        if y > -.15: m.path([(p[0], p[1] + q*.55, p[2] + q*.75) for p, q in zip(P4, (.6, 3.4, 3.5, .8))], [.4, .7, .7, .3], RIB)
    [m.limb((lean + 3 + cos(i*1.26)*2, 6 + sin(i*1.26)*1.6, 22), (lean + 3 + cos(i*1.26)*3, 7 + sin(i*1.26)*2, 17), 1.4, 1, CORY) for i in range(5)]; m.ball((lean + 3, 8, 13.6), (1.8, 1.8, 2.6), M('#c35a7a', '#8a3458', '#5a2344')); return m
for i, s in enumerate((3, 7, 14)): P('bananatree' + ('' if i == 0 else str(i + 1)), 58, 66, 29, 56)(lambda s=s: banana(s))
def wind(seed): # Wreckers' Reef: pines bent flat by the wind
    R = rng(seed); m = Model(); C = M('#a9bd62', '#6f9150', '#466848', '#1d302a'); top = 27 + R.random()*8; m.path([(0, 0, 0), (-2, 0, 9), (3, 0, 19), (12, 0, top)], [4, 3.2, 2.6, 1.6], BARK); m.path([(2, 0, 17), (-7, 2, top - 3)], [2, 1.2], BARK); [m.limb((0, 0, 1.6), (s*8, 4, 0), 2.6, .8, BARK) for s in (-1, 1)]
    for x, y, z, r in ((14, 0, top + 2, 12), (4, 3, top + 5, 10), (-9, 2, top, 8.4), (22, 2, top + 1, 7.4)): m.ball((x + R.random()*2, y, z), (r, r*.7, 3.6), C); m.ball((x - 1, y, z + 2.6), (r*.66, r*.5, 2.6), C)
    return m
for i, s in enumerate((1, 6, 13)): P('windtree' + ('' if i == 0 else str(i + 1)), 68, 58, 29, 50)(lambda s=s: wind(s))
def bush(L, B, snow=0): # one berry bush and one tuft per climate
    m = Model(); [m.ball((x, y, z), (r, r*.8, r*.8), L) for x, y, z, r in ((-8, 0, 5, 6.4), (8, 0, 5, 6.4), (0, -1, 8, 8), (-3, 4, 4, 6), (5, 4, 4, 5.6))]
    if snow: m.ball((0, -1, 12.6), (6, 5, 2.4), SNOW); m.ball((-8, 0, 9.4), (4.4, 3.6, 1.6), SNOW); m.ball((8, 0, 9.4), (4.4, 3.6, 1.6), SNOW)
    if B: [m.ball((x, y, z), 1.5, B) for x, y, z in ((-9, 5, 6), (-3, 8.6, 6), (3, 8.4, 3.4), (8, 5.4, 6.4), (0, 6, 11))]
    return m
def tuft(L, tip=None):
    m = Model()
    for i in range(9): t = (i - 4)*.2; h = 15 - abs(i - 4)*1.2 - (i % 2)*2.4; m.path([(t*4, 0, 0), (t*9, (i % 3) - 1, h*.6), (t*17, (i % 3) - 1, h)], [1.1, 1, .3], L); (tip and i % 2 == 0 and m.ball((t*17, (i % 3) - 1, h), 1.2, tip))
    return m
for k, L, B, sn, G, tp in (('frost', PINE, M('#9fd4ff', '#4f8fe0', '#2f58a0'), 1, M('#eef6fb', '#b4cbd8', '#7d98ae', '#3a4c62'), SNOW), ('iron', M('#9c6a5e', '#6d4448', '#452e38', '#1e141c'), AMBER, 0, M('#b98a62', '#80584a', '#543a3a', '#241820'), AMBER), ('light', M('#a99fc9', '#75698f', '#4c4468', '#221c36'), M('#ffffff', '#d9d4ff', '#a08be0'), 0, M('#c9c3dd', '#9189ac', '#625a80', '#2b2540'), None), ('jungle', JL, CAPP, 0, M('#a4e05e', '#4fa550', '#26694a', '#0f3024'), CAP), ('palm', M('#a8dc5c', '#5bb04a', '#2f7a44', '#163a28'), CORR, 0, M('#d8ea7a', '#9cc04e', '#618a3c', '#2a4020'), CORR), ('reef', M('#b7c070', '#829a58', '#56704a', '#25342a'), CORY, 0, M('#ecdc9a', '#c0a860', '#8a7648', '#40341f'), CORY)):
    P('berry_' + k, 34, 28, 17, 22)(lambda L=L, B=B, sn=sn: bush(L, B, sn)); P('bush_' + k, 34, 28, 17, 22)(lambda L=L, sn=sn: bush(L, None, sn)); P('fibergrass_' + k, 26, 26, 13, 22)(lambda G=G, tp=tp: tuft(G, tp))
# -------------------------------------------- the temple
def temple(op):
    m = Model(); m.box((0, 0, 3), (33, 14, 3), DSTONE, r=1); [m.box((0, 11 + i*3, 2.2 - i), (15, 3, 1.6), ROCK, r=.6) for i in range(2)]; m.box((0, -3, 22), (27, 9, 18), STONE, r=2); m.box((0, -1, 40), (31, 11, 3.4), DSTONE, r=1.4); m.box((0, -3, 46), (20, 8, 4), STONE, r=1.6)
    m.box((0, 5.6, 19), (10, 2, 14), BLACK, r=1); m.cyl((0, 5.6, 32), 10, 2, BLACK, rot=(pi/2, 0, 0))
    for s in (-1, 1): m.cyl((s*18, 8, 21), 4.4, 16, ROCK, r2=3.8); m.cyl((s*18, 8, 37), 5.6, 1.6, DSTONE); m.cyl((s*18, 8, 7), 5.6, 1.6, DSTONE); m.ball((s*24, 7, 41), (6, 6, 3), MOSS); m.path([(s*24, 7, 40), (s*25, 9, 26), (s*23, 9, 12)], [1.6, 1.3, .6], JL)
    m.ball((0, 6.4, 46), (5.6, 2.6, 4.6), WHITE)
    for s in (-1, 1): m.ball((s*2.2, 9, 46.6), (1.2, 1, 1.2), MOON)
    m.ball((-12, 0, 50), (8, 6, 2.4), MOSS)
    if not op: m.box((0, 8, 18), (9.4, 1.4, 13.4), DSTONE, r=.6); m.box((0, 9.4, 19), (.9, .6, 6), MOON, r=.3); m.box((0, 9.4, 21), (4, .6, .9), MOON, r=.3); m.ring((0, 9, 19), 7, .6, BRASS, rot=(pi/2, 0, 0))
    else: [m.box((0, 8.6 - i, 4.6 + i*2.6), (9, 1.4, 1.2), [ROCK, STONE, DSTONE][i], r=.4) for i in range(3)]
    return m
P('templeopen', 72, 66, 36, 56)(lambda: temple(1)); P('templeshut', 72, 66, 36, 56)(lambda: temple(0))
@P('altar', 44, 38, 22, 28)
def _():
    m = Model(); m.cyl((0, 0, 2.4), 18, 2.4, DSTONE, rd=1); m.cyl((0, 0, 8), 7, 4, ROCK, r2=6); m.cyl((0, 0, 13), 11, 1.8, STONE, rd=.8); m.ring((0, 0, 13.4), 11, .8, BRASS)
    for i in range(6): a = i*1.047 + .5; m.cyl((cos(a)*14, sin(a)*14, 6), 1.4, 2.4, WAX); m.ball((cos(a)*14, sin(a)*14, 10), (.9, .9, 1.6), FLAME)
    return m
@P('moonstone', 20, 24, 10, 19)
def _(): m = Model(); shards(m, [(0, 0, 15, 4, 0, 0), (-3.4, 1, 9, 2.8, -.25, 0), (3.4, 2, 8, 2.6, .25, .1)], MOON); return m
# -------------------------------------------- crops, drawn over the soil bed (24 x 22)
def crop(kind, st):
    m = Model(); G = LEAF
    for x, y in ((-6, -1.6), (0, -1.6), (6, -1.6), (-3, 2.6), (4, 2.6)) if kind != 'pumpkin' else ((-4.6, 0), (4.6, .6)):
        if kind == 'corn':
            h = (4, 11, 17)[st - 1]; m.limb((x, y, 0), (x, y, h), .8, .6, G)
            for i in range((2, 4, 5)[st - 1]): s = 1 if i % 2 else -1; z = h*(.25 + .15*i); m.path([(x, y, z), (x + s*2.4, y + .5, z + 2.6), (x + s*3.8, y + .6, z + .8)], [.8, .8, .2], G)
            if st == 3: m.ball((x + 1.2, y + 1.4, h*.58), (1.3, 1.3, 2.6), CORY); m.limb((x, y, h), (x, y, h + 2.4), .8, .4, ROPE)
        elif kind == 'herb':
            h = (2.6, 5, 7)[st - 1]
            for i in range(5): a = i*1.257 + x; m.limb((x, y, 0), (x + cos(a)*h*.45, y + sin(a)*h*.4, h), .8, .8, G)
            if st > 1: [m.ball((x + cos(i*2.1)*1.8, y + 1 + sin(i*2.1)*1.4, h + 1), .8 + .35*(st - 2), CORB) for i in range(st)]
        else:
            r = (0, 2.4, 5)[st - 1]
            for i in range(4 + st): a = i*6.283/(4 + st) + x; l = (3, 5.4, 6.4)[st - 1]; m.limb((x, y, .6), (x + cos(a)*l, y + sin(a)*l*.7, 1.6), .7, .4, G); m.ball((x + cos(a)*l, y + sin(a)*l*.7, 2), (1.9, 1.7, .9), G)
            if r:
                for i in range(7): a = i*.898; m.ball((x + cos(a)*r*.45, y + sin(a)*r*.4, r*.75), (r*.55, r*.55, r*.75), M('#ffc05c', '#ee8130', '#a94a28', '#4a1c1a'))
                m.limb((x, y, r*1.3), (x + .8, y, r*1.3 + 1.8), .9, .7, G)
    return m
for k in ('corn', 'pumpkin', 'herb'):
    for st in (1, 2, 3): P(f'crop_{k}{st}', 26, 34, 13, 26)(lambda k=k, st=st: crop(k, st))
def one(n): f, w, h, px, py, k = W[n]; return n, render(f(), w, h, px, py, **{'tilt': .5, **k})
def crop_img(n, im): # trim to content, keep the pivot
    b = im.getbbox(); return im.crop(b), W[n][3] - b[0], W[n][4] - b[1]
if __name__ == '__main__':
    names = [n for n in W if len(sys.argv) < 3 or any(n.startswith(p) for p in sys.argv[2:])]
    with Pool(4) as p: res = p.map(one, names, chunksize=2)
    if sys.argv[1] == 'preview':
        Z = 3; WW = 1900; S = Image.new('RGBA', (WW, 3000), (120, 160, 80, 255)); x = y = mh = 0
        for n, im in res:
            im = im.resize((im.width*Z, im.height*Z), 0)
            if x + im.width > WW: x = 0; y += mh; mh = 0
            S.paste(im, (x, y), im); x += im.width; mh = max(mh, im.height)
        S.crop((0, 0, WW, y + mh)).convert('RGB').save('prevp.png')
    else:
        meta = {}
        for n, im in res: i, px, py = crop_img(n, im); i.save(f'out/world_{n}.png'); meta[n] = [1, i.width, i.height, 0, px, py, 'p']
        json.dump(meta, open('out/props.json', 'w')); print(len(meta), 'props')
