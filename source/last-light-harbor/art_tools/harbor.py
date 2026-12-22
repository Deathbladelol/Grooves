# the rebuilt harbor (pieces bought with coins), the lifeboat that washes ashore, and the arcade's jukebox
from props import *
from props import P as _P
W.clear()
SH = M('#5f8fb0', '#3f6684', '#2a4560', '#142434'); SHR = M('#e58a5c', '#b85a3e', '#7c3a34', '#2e161c'); PLANKW = M('#e8e2d2', '#c2b8ac', '#8a8090', '#382e42'); NAVY = M('#4f7fc0', '#2f5590', '#203a66', '#0f1c34'); TEAL = M('#58c9b9', '#2c938c', '#1c5c62', '#0c2a32'); NET = M('#d9c890', '#a08a58', '#6a5a40', '#2c2420'); PINK = M('#ff9ad0', '#e0559f', '#8c2f70', '#36122f'); NEON = M('#fff6c0', '#ffd24a', '#ff9a3a', '#7a2a1a', glow=True); NEONB = M('#e8ffff', '#6ff0ff', '#2fa8e0', '#123a6a', glow=True)
def gable(m, cx, cy, z, hw, hd, rise, mat, over=2.5, rows=4): # roof ridge runs along x; overlapping rows of shingles, a few of them weathered
    from math import atan2, hypot
    a = atan2(rise, hd); R = rng(int(hw*7 + rise)); dark = Mat('#%02x%02x%02x' % tuple(int(v) for v in mat.c[1]), '#%02x%02x%02x' % tuple(int(v) for v in mat.c[1]*.55 + mat.c[2]*.45), '#%02x%02x%02x' % tuple(int(v) for v in mat.c[2]), '#%02x%02x%02x' % tuple(int(v) for v in mat.line))
    for s in (-1, 1):
        for i in range(rows):
            t = (i + .5)/rows; ly = hd*t*1.12; lz = z + rise*(1 - t*1.12) + .5*(i % 2)
            m.box((cx, cy + s*ly, lz + i*.12), (hw + over, hypot(hd, rise)/rows*.62, .9), mat, r=.3, rot=(-s*(a - .1), 0, 0))
            if s > 0:
                n = int((hw + over)/3.2)
                for j in range(-n, n + 1):
                    if R.random() < .3: m.box((cx + j*3.2 + (i % 2)*1.5, cy + ly + .4, lz + i*.12 + .5), (1.3, hypot(hd, rise)/rows*.5, .7), dark, r=.2, rot=(-(a - .1), 0, 0))
                m.limb((cx - hw - over + 1, cy + hd*(i + 1)/rows*1.12 + .8, z + rise*(1 - (i + 1)/rows*1.12) + .5), (cx + hw + over - 1, cy + hd*(i + 1)/rows*1.12 + .8, z + rise*(1 - (i + 1)/rows*1.12) + .5), .45, .45, dark)
    m.limb((cx - hw - over, cy, z + rise + .6), (cx + hw + over, cy, z + rise + .6), 1.1, 1.1, DWOOD)
def windo(m, x, y, z, w=2.6, h=3): m.box((x, y, z), (w + .9, .6, h + .9), PAINT, r=.3); m.box((x, y + .5, z), (w, .5, h), AMBER, r=.2); m.box((x, y + 1, z), (.35, .3, h), PAINT, r=.1); m.box((x, y + 1, z), (w, .3, .35), PAINT, r=.1)
from math import atan2, hypot
@_P('hb_ruin', 60, 40, 30, 28)
def _():
    m = Model()
    for x, y, h in ((-20, -6, 11), (-19, 7, 6), (19, -7, 13), (20, 6, 5), (-6, -8, 8), (7, 8, 4)): m.limb((x, y, 0), (x + (x % 3 - 1), y, h), 1.6, 1.3, DWOOD)
    for x, y, rz, l in ((-9, 2, .3, 10), (8, -2, -.4, 11), (2, 7, .1, 9), (12, 5, .8, 6)): m.box((x, y, 1), (l, 1.5, .7), WOOD, r=.3, rot=(0, 0, rz))
    m.limb((-20, -6, 9), (-6, -8, 3), 1.1, 1, WOOD); rockpile(m, [(-14, 8, 3.4), (15, -4, 3.8), (1, -8, 3)], ROCK); return m
@_P('hb_supply', 60, 44, 30, 34)
def _():
    m = Model()
    for x, y, z, s in ((-15, -3, 5, 5), (-4, -5, 5, 5), (-10, -4, 14.6, 4.4), (9, -4, 6, 6)):
        m.box((x, y, z), (s, s*.9, s), WOOD, r=.6)
        for q in (-1, 1): m.box((x + q*(s - .6), y + .4, z), (.9, s*.9 + .4, s + .3), DWOOD, r=.3)
        m.box((x, y + s*.9 + .2, z), (s, .4, .9), DWOOD, r=.2)
    for x, y in ((20, 1), (15, 7)): m.cyl((x, y, 5.6), 4.2, 5.6, WOOD, r2=4.2, rd=1.2); m.ring((x, y, 3), 4.3, .6, IRON); m.ring((x, y, 8.4), 4.3, .6, IRON)
    m.ball((-15, 7, 3), (5, 3.6, 3), PAINT); m.ball((-7, 8, 2.8), (4.4, 3.4, 2.8), CLOTH); m.limb((-19, -8, 0), (-19, -8, 28), 1.1, .9, WOOD); m.box((-13.6, -8, 25), (5, .4, 3), NAVY, r=.2); m.box((-13.6, -7.5, 25), (1.4, .4, 1.4), NEON, r=.2); return m
@_P('hb_net', 80, 70, 40, 56)
def _():
    m = Model(); m.box((0, -6, 11), (24, 10, 11), PLANKW, r=.6)
    for x in range(-22, 25, 5): m.box((x, 4.3, 11), (.4, .3, 10.6), STONE, r=.1)
    gable(m, 0, -6, 21.5, 24, 10.6, 9, SH); m.box((-9, 4.6, 8), (5, .8, 8), DWOOD, r=.4); m.ball((-5.6, 5.6, 8), .8, BRASS); windo(m, 9, 4.6, 12.4)
    for x in (17, 33): m.limb((x, 9, 0), (x, 9, 17), 1, .9, WOOD)
    m.limb((16, 9, 16.4), (34, 9, 16.4), .8, .8, WOOD)
    for i in range(7): m.path([(18 + i*2.3, 9.4, 16), (18.6 + i*2.2, 10, 9 + abs(i - 3)*.6), (19 + i*2.1, 9.6, 4 + abs(i - 3)*.8)], [.55, .5, .5], NET)
    for z in (6.4, 9.6, 12.8): m.limb((18, 9.8, z), (32, 9.8, z), .5, .5, NET)
    for x, z, c in ((20, 5, CLOTH), (25, 4, CORY), (30, 5, CLOTH)): m.ball((x, 10.6, z), 1.6, c)
    m.box((-26, 8, 3), (4.6, 3.4, 3), WOOD, r=.5)
    for x, y in ((-28, 8), (-25.4, 9), (-24, 7)): m.ball((x, y, 6.6), (2.6, .9, 1), PEARL, rot=(0, 0, .4))
    return m
@_P('hb_stall', 76, 66, 38, 54)
def _():
    m = Model()
    for x in (-22, 22):
        for y in (-7, 8): m.limb((x, y, 0), (x, y, 27 - (y > 0)*4), 1.2, 1.1, WOOD)
    m.box((0, 7, 6), (22, 4, 6), WOOD, r=.6); m.box((0, 7, 12.4), (23.4, 5, 1), DWOOD, r=.4)
    for i in range(8): m.box((-21 + i*6, 1, 27), (3, 10.6, .9), CLOTH if i % 2 else PAINT, r=.4, rot=(-.24, 0, 0)); m.ball((-21 + i*6, 11.4, 23.2), (3, .8, 2.2), CLOTH if i % 2 else PAINT)
    for x, c in ((-17, CORY), (-13, CLOTH), (-15, CORY), (-11, CLOTH)): m.ball((x, 7 + (x % 3), 15), 2, c)
    for x in (-3, 1, 5): m.cyl((x, 7, 16), 1.7, 2.8, TEAL, rd=.5); m.cyl((x, 7, 19.4), .8, .8, WOOD)
    m.ball((13, 7, 15.6), (4, 3, 2.4), NET); m.ball((18, 7, 15), (2, 2, 1.8), MOSS); m.limb((-22, 8, 18), (-22, 12, 18), .5, .5, IRON); m.ball((-22, 12.4, 15.4), (1.8, 1.8, 2.4), FLAME); m.box((28, 8, 4), (3.6, 3.6, 4), WOOD, r=.5); m.ball((28, 8, 9), (3, 3, 1.6), LEAF); return m
@_P('hb_inn', 104, 112, 52, 96)
def _():
    m = Model(); m.box((0, -8, 3), (33, 15, 3), STONE, r=.8); m.box((0, -8, 17), (31, 14, 13), PLANKW, r=.6); m.box((0, -7.4, 30.6), (33, 15.4, 1.2), DWOOD, r=.4); m.box((0, -8, 42), (31, 14, 11), PAINT, r=.6)
    for x in (-31, -10.4, 10.4, 31): m.box((x, 6, 42), (1.1, .7, 11), DWOOD, r=.3)
    m.box((0, 6, 52), (31, .7, 1.1), DWOOD, r=.3); gable(m, 0, -8, 52.6, 31, 14.6, 14, SHR, 3.4)
    m.box((18, -13, 66), (3.6, 3, 9), ROCK, r=.6); m.box((18, -13, 75), (4.4, 3.8, 1), DSTONE, r=.4)
    m.box((0, 6.4, 14), (5.4, 1, 10), DWOOD, r=.6); m.ball((0, 6.6, 24), (5.2, 1, 2.6), AMBER); m.ball((3.4, 7.8, 14), .9, BRASS); m.box((0, 9.4, 1.6), (8, 4, 1.6), STONE, r=.5)
    for x in (-20, 20): windo(m, x, 6.6, 17, 4.6, 4.2); windo(m, x, 6.4, 42, 3.6, 4)
    windo(m, 0, 6.4, 42, 3.6, 4)
    for x in (-20, 20): m.box((x, 8.6, 11), (6, 1.6, 1.4), WOOD, r=.4); [m.ball((x + q, 9.2, 13.2), 1.5, c) for q, c in ((-4, CORR), (-1.4, LEAF), (1.4, CORY), (4, CORR))]
    m.limb((-9, 6, 31), (-9, 13, 31), .6, .6, IRON); m.box((-9, 13, 26), (4.6, .7, 3.4), NAVY, r=.5); m.ball((-9, 14, 26), (1.7, .5, 1.9), NEON)
    for x in (-28, 28): m.cyl((x, 9, 4), 3.6, 4, WOOD, rd=1); m.ring((x, 9, 5), 3.7, .5, IRON)
    return m
@_P('hb_yard', 100, 66, 50, 50)
def _():
    m = Model()
    for x in (-24, -8, 8, 24): m.limb((x, -9, 0), (x, -3, 9), 1.3, 1.2, DWOOD); m.limb((x, 9, 0), (x, 3, 9), 1.3, 1.2, DWOOD); m.box((x, 0, 6), (1.4, 5, 1), DWOOD, r=.3)
    m.limb((-34, 0, 9), (30, 0, 9), 1.8, 1.8, WOOD); m.limb((30, 0, 9), (39, 0, 25), 1.8, 1.4, WOOD); m.limb((-34, 0, 9), (-35, 0, 21), 1.8, 1.4, WOOD)
    for i in range(11):
        x = -30 + i*6; w = 9.4*(1 - max(0, (x - 10)/34)**2) * (1 - max(0, (-x - 20)/30)**2)
        for s in (-1, 1): m.path([(x, 0, 9), (x, s*w*.75, 12), (x, s*w, 21)], [1.1, 1, .8], WOOD)
    for z, k in ((12.4, .74), (15.6, .86)):
        for s in (-1, 1): m.path([(-34, s*3, z), (-20, s*9*k, z), (8, s*9.6*k, z), (24, s*7*k, z + .6), (36, 0, z + 3)], [1.5]*5, PAINT)
    m.box((-40, 8, 3), (6, 4, .8), WOOD, r=.3); [m.limb((-45 + q*10, 8 + s*3, 0), (-45 + q*10, 8 + s*3, 3), .7, .7, DWOOD) for q in (0, 1) for s in (-1, 1)]
    m.limb((-42, 8, 4.6), (-38, 9, 4.6), .7, .7, WOOD); m.box((-37, 9, 4.8), (1, 1.6, 1), IRON, r=.2); [m.box((40, 7 - i, 1.2 + i*2), (7, 3, .9), WOOD, r=.3) for i in range(3)]; return m
@_P('hb_bell', 48, 78, 24, 68)
def _():
    m = Model(); rockpile(m, [(-10, 6, 4.4), (10, 7, 4.6), (0, 9, 4), (12, -4, 4), (-12, -3, 4)], ROCK)
    for x, y in ((-9, -7), (9, -7), (-9, 7), (9, 7)): m.limb((x, y, 0), (x*.72, y*.72, 44), 1.9, 1.5, WOOD)
    for z in (13, 28): k = 1 - z*.0064; [m.limb((-9*k, s*7*k, z), (9*k, s*7*k, z), 1, 1, DWOOD) for s in (-1, 1)]; [m.limb((s*9*k, -7*k, z), (s*9*k, 7*k, z), 1, 1, DWOOD) for s in (-1, 1)]
    m.limb((-8.6, 6.8, 13), (7.6, 5.8, 28), .8, .8, WOOD); m.box((0, 0, 44), (8.6, 7.4, 1.1), DWOOD, r=.4); gable(m, 0, 0, 46, 8.6, 7.6, 7, SH, 2)
    m.cyl((0, 1, 35), 5.4, 4.4, BRASS, r2=2.6, rd=.8); m.ring((0, 1, 31), 5.4, .9, BRASS); m.ball((0, 1, 29.6), 1.5, IRON); m.limb((0, 1.6, 29), (1, 7, 12), .4, .4, ROPE); return m
@_P('hb_light', 60, 126, 30, 110, tilt=.42)
def _():
    m = Model(); rockpile(m, [(-13, 5, 7), (13, 6, 7.6), (0, 12, 7), (-8, 11, 5.4), (9, 12, 5), (15, -3, 6)], ROCK); m.cyl((0, 0, 32), 10.4, 31, PAINT, r2=6.8, rd=.5)
    for z, r in ((12, 10), (34, 8.7), (54, 7.4)): m.cyl((0, 0, z), r + .3, 4.6, NAVY, r2=r - .3, rd=.2)
    m.box((0, 10, 8), (3.4, 1.4, 6), DWOOD, r=.6); m.ball((0, 10.4, 14), (3.4, 1.2, 2.4), DWOOD); m.ball((1.8, 11.4, 8), .7, BRASS); m.box((0, 8.8, 25), (1.6, 1, 2.6), AMBER, r=.5); m.box((0, 7.9, 45), (1.6, 1, 2.6), AMBER, r=.5)
    m.cyl((0, 0, 64), 10, 1.2, IRON); m.ring((0, 0, 69), 9.4, .5, IRON); [m.limb((cos(i*pi/5)*9.4, sin(i*pi/5)*9.4, 64), (cos(i*pi/5)*9.4, sin(i*pi/5)*9.4, 69), .45, .45, IRON) for i in range(10)]
    m.cyl((0, 0, 71), 5.8, 6, FLAME); [m.limb((cos(i*pi/3 + .2)*6, sin(i*pi/3 + .2)*6, 65), (cos(i*pi/3 + .2)*6, sin(i*pi/3 + .2)*6, 77), .5, .5, IRON) for i in range(6)]
    m.cyl((0, 0, 78), 7.6, .9, IRON); m.cyl((0, 0, 82), 7, 4, NAVY, r2=.9); m.ball((0, 0, 87), 1.5, BRASS); return m
@_P('hb_lamp', 22, 52, 9, 44)
def _():
    m = Model(); m.cyl((0, 0, 2), 3, 2, ROCK, rd=.6); m.limb((0, 0, 2), (0, 0, 32), 1.3, 1, IRON); m.limb((0, 0, 31), (6, 0, 34), .8, .7, IRON); m.limb((6, 0, 34), (6, 0, 31), .4, .4, IRON)
    m.cyl((6, 0, 30.4), 3, .7, IRON, r2=1.6); m.ball((6, 0, 27), (2.4, 2.4, 2.8), FLAME); m.cyl((6, 0, 24), 2, .6, IRON); return m
@_P('hb_skiff', 72, 46, 36, 32)
def _():
    m = Model(); m.p.clear()
    for s in (-1, 1):
        for z, k in ((2, .55), (5, .82), (8, 1)): m.path([(-26, s*4*k, z + 1), (-12, s*9*k, z), (8, s*9.4*k, z), (20, s*6*k, z + 1), (29, 0, z + 3)], [1.7]*5, PAINT if z < 8 else CLOTH)
    m.box((0, 0, 1.6), (22, 6, 1), DWOOD, r=.5); m.box((-26, 0, 5), (1, 4, 4), WOOD, r=.4)
    for x in (-12, 4, 16): m.box((x, 0, 6.4), (1.8, 8 - (x > 10)*2.4, .7), WOOD, r=.3)
    m.limb((-6, -3, 7), (22, 13, 1.4), .8, .8, WOOD); m.box((23, 14, 1.6), (3.4, 1.6, .5), WOOD, r=.2, rot=(0, 0, .5)); m.box((-7, 3, 5), (4, 3.4, 3.4), WOOD, r=.5); m.ball((-20, 1, 6), (4, 3.4, 2.4), NET); [m.ball((x, y, .6), (r, r*.8, 1.6), SAND) for x, y, r in ((-20, 11, 8), (4, 13, 9), (18, 10, 6))]; return m
@_P('hb_juke', 32, 50, 16, 42)
def _():
    m = Model(); m.box((0, 0, 12), (8, 5, 12), CLOTH, r=1.4); m.cyl((0, 0, 24), 8, 5, CLOTH, rot=(pi/2, 0, 0), rd=1); m.cyl((0, 4.6, 24), 5.6, 1, NEON, rot=(pi/2, 0, 0)); m.cyl((0, 5.4, 24), 3.6, 1, NEONB, rot=(pi/2, 0, 0))
    for s in (-1, 1): m.box((s*7.4, 5, 13), (.9, .7, 10), NEON if s < 0 else NEONB, r=.4)
    m.box((0, 5.4, 9), (5, .5, 5.4), BLACK, r=.4); [m.box((x, 6, 9), (.4, .4, 5), BRASS, r=.1) for x in (-3.6, -1.2, 1.2, 3.6)]; m.box((0, 5.6, 17), (5, .5, 1), PAINT, r=.3); return m
if __name__ == '__main__':
    names = [n for n in W if len(sys.argv) < 3 or any(n.startswith(p) for p in sys.argv[2:])]
    with Pool(4) as p: res = p.map(one, names, chunksize=1)
    if sys.argv[1] == 'preview':
        Z = 3; WW = 1500; S = Image.new('RGBA', (WW, 2000), (120, 160, 80, 255)); x = y = mh = 0
        for n, im in res:
            im = im.resize((im.width*Z, im.height*Z), 0)
            if x + im.width > WW: x = 0; y += mh; mh = 0
            S.paste(im, (x, y), im); x += im.width; mh = max(mh, im.height)
        S.crop((0, 0, WW, y + mh)).convert('RGB').save('prevh.png')
    else:
        meta = {}
        for n, im in res: i, px, py = crop_img(n, im); i.save(f'out/world_{n}.png'); meta[n] = [1, i.width, i.height, 0, px, py, 't']
        json.dump(meta, open('out/harbor.json', 'w')); print(json.dumps(meta))
