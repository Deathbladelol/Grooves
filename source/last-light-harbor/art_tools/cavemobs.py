# Cave monsters for Last Light Harbor. Run: python3 cavemobs.py preview | python3 cavemobs.py out
import creatures as C
from creatures import *
CH_ = M('#8a7f9c', '#584e70', '#352d4c', '#15101f', spec='#cfc6e6'); CHL = M('#b59ab0', '#7d6485', '#4c3a5c', '#1c1428'); MARK = M('#ffd9c4', '#f0708a', '#a83a6a', '#4a1236')
VEYE = M('#e8ffb0', '#b6f05a', '#6fc23a', glow=True); BFUR = M('#a98aa8', '#6d5478', '#42324f', '#1a1222'); BWING = M('#c97d8d', '#8d4a66', '#572a48', '#210f22')
ROCK = M('#a7a6b6', '#74728a', '#4a4862', '#1f1b2e'); ROCKD = M('#7a788e', '#535068', '#353248', '#171424'); GEM = M('#eaffff', '#8cecf4', '#3da6d8', '#1a4a78', glow=True); GEMP = M('#ffe9ff', '#e59cf4', '#9a56d0', '#3c1c66', glow=True)
SLM = M('#c4f4ff', '#58b8e8', '#3a62b8', '#1c2458', spec='#ffffff'); SLC = M('#ffffff', '#b8fff0', '#6fe0d8', glow=True); SKN = M('#b7bfa2', '#838f78', '#545f5c', '#1f2628'); COV = M('#8d95b2', '#5b6386', '#3a3f60', '#171a2e'); SHIRT = M('#d88a5a', '#a5583f', '#6d3636', '#2b161c'); HELM = M('#ffe48a', '#e8b23a', '#9a6420', '#3a2212', spec='#fffbe0')
def spider(ph=0, walk=False, atk=None):
    def b():
        m = Model(); c = ph*2*pi; r = 0 if atk is None else [3, 5, -1, 0][atk]; ext = 0 if atk is None else [-2, -3, 6, 3][atk]; z = 7.5 + (abs(sin(c))*.8 if walk else sin(c)*.4)
        m.ball((0, -7.5 + ext*.4, z + 2.6), (6.6, 7.4, 6), CH_); m.ball((0, 1.6 + ext, z + r*.5), (4.4, 4.6, 3.8), CH_); m.ball((0, 5.8 + ext, z + r*.8), (3, 2.6, 2.6), CHL)
        for (x, y, s) in ((0, -4.4, 1.7), (0, -8, 2.2), (0, -11.4, 1.5)): m.ball((x, y + ext*.4, z + 7.6 - abs(y + 7.5)*.22), (s, s*.8, 1.3), MARK)
        for x, h, q in ((-1.5, 1.7, 1.15), (1.5, 1.7, 1.15), (-2.8, 1, .7), (2.8, 1, .7)): m.ball((x, 7.7 + ext, z + h + r*.8), (q, .9, q), VEYE)
        for s in (-1, 1): m.limb((s*1.3, 7.8 + ext, z - 1.2 + r*.8), (s*(1.6 - (r < 0)*.6), 9.8 + ext, z - 4 + r*.8), 1, .4, BONE)
        for i in range(4):
            for s in (-1, 1):
                a = (.95 - i*.62); st = sin(c + i*pi + (s > 0)*pi)*.28 if walk else 0; lf = max(0, cos(c + i*pi + (s > 0)*pi))*2.6 if walk else 0; R = 15 if i in (0, 3) else 14
                if atk is not None and i == 0: a += .35; lf += max(0, r)*2.4
                dx, dy = s*cos(a + st), sin(a + st); base = (s*3, 1.6 - i*1.4 + ext, z); kn = (dx*R*.52, dy*R*.52 + ext*.7 - 1, z + 7.4 + lf*.6); ft = (dx*R, dy*R + ext*.3 - 1, .8 + lf)
                m.limb(base, kn, 1.4, 1.15, CHL); m.limb(kn, ft, 1.1, .5, CH_)
        return m
    return b
def bat(ph=0, atk=None):
    def b():
        m = Model(); c = ph*2*pi; f = sin(c); z = 21 + cos(c)*1.4; e = 0 if atk is None else [-2, 4, 5, 1][atk]
        m.ball((0, e, z), (3.9, 4, 4.6), BFUR); m.ball((0, 2.6 + e, z + 4.2), (3.7, 3.4, 3.4), BFUR); m.ball((0, 5.6 + e, z + 3.2), (1.6, 1.3, 1.2), BWING)
        for s in (-1, 1):
            m.limb((s*2.1, 1.8 + e, z + 6.4), (s*3.6, .6 + e, z + 11), 1.6, .3, BFUR); m.ball((s*1.7, 5.4 + e, z + 5), (1, .8, .9), RED); m.limb((s*.8, 5.8 + e, z + 2.2), (s*.8, 6 + e, z + .4), .5, .2, BONE)
            m.limb((s*1.4, -1 + e, z - 3.6), (s*1.6, -1.6 + e, z - 6.4), .7, .35, BLACK)
            w1 = (s*8, -1 + e, z + 3 + f*6); w2 = (s*15.5, -2.6 + e, z + 1 + f*9.5); m.limb((s*3, 0 + e, z + 2), w1, 1, .8, BFUR); m.limb(w1, w2, .8, .4, BFUR)
            for t in range(9): # skin between the fingers
                k = t/8; top = [(1-k)*s*3 + k*w2[0], e - .5 - k*2, (z + 2)*(1 - k) + w2[2]*k + sin(k*pi)*1.6]; m.limb(top, (top[0]*.97, top[1] - 5.2 + abs(k - .5)*2, top[2] - 5.4 + (t % 3 == 0)*-2 + k*2.6), 1.1, .7, BWING)
        return m
    return b
def geode(ph=0, walk=False, atk=None, rest=False):
    def b():
        m = Model(); c = ph*2*pi; s_ = sin(c) if walk else 0; k = 0 if atk is None else atk/5; wd = 0 if atk is None else max(0, 1 - abs(k - .3)/.3); ht = 0 if atk is None else max(0, 1 - abs(k - .68)/.3); br = sin(c)*.5
        if rest:
            m.ball((0, 0, 8), (12, 10.5, 9), ROCK); m.ball((-9, 3, 5), (6, 6, 5.4), ROCKD); m.ball((9, 2, 5), (6.4, 6, 5.6), ROCKD); Z = 8
        else:
            Z = 20 + br + abs(s_) + wd*1.6 - ht*2
            for s in (-1, 1): st = s*s_*5; lf = max(0, s*cos(c))*2.6 if walk else 0; m.limb((s*6, 0, 13 + br), (s*6.6, st, 4 + lf), 4, 4.4, ROCKD); m.ball((s*6.8, st + 1.4, 3 + lf), (4.6, 5.4, 3.2), ROCK)
            m.ball((0, 0, Z), (11, 8.8, 9.6), ROCK); m.ball((0, 5.4, Z + 5.4), (5.6, 4.8, 4.6), ROCKD); m.ball((0, 8.2, Z + 5.4), (4.2, 2.6, 1.8), BLACK)
            for s in (-1, 1): m.ball((s*1.9, 10.2, Z + 5.6), (1.2, .8, 1), GEM)
            for s in (-1, 1):
                sw = -s*s_*4; e = (s*14.5, 1 + sw*.5 + ht*3, Z - 1 + wd*9); h = (s*(14 - ht*4), 5 + sw + ht*8 - wd*3, Z - 10 + wd*24 + ht*1); m.ball((s*10.6, 0, Z + 3), (5, 5, 4.8), ROCKD); m.limb((s*11, 0, Z + 3), e, 3.6, 3.4, ROCK); m.limb(e, h, 3.4, 4.4, ROCK); m.ball(h, (5.2, 5.2, 4.8), ROCKD); m.limb((h[0] + s*1.5, h[1] + 1, h[2] + 2), (h[0] + s*4, h[1] + 2, h[2] + 7), 1.7, .3, GEMP)
        for (x, y, dx, dy, l, r, mt) in ((-4, -4, -4, -5, 13, 2.8, GEM), (3.6, -5, 4, -6, 11, 2.5, GEMP), (0, -3, 0, -2, 16, 3.1, GEM), (8, -1, 6, -1, 8, 2, GEM), (-8.6, -1, -7, 0, 8, 2, GEMP)): m.limb((x, y, Z + 5), (x + dx*.8, y + dy*.6, Z + 5 + l*.8), r, r*.8, mt); m.limb((x + dx*.8, y + dy*.6, Z + 5 + l*.8), (x + dx, y + dy*.8, Z + 6 + l), r*.8, .2, mt)
        return m
    return b
def slime(ph=0, walk=False, atk=None):
    def b():
        m = Model(); c = ph*2*pi; q = sin(c)*(.24 if walk else .08); up = max(0, sin(c))*4 if walk else 0; e = 0
        if atk is not None: q = [-.3, .3, .2, -.12][atk]; up = [0, 5, 2, 0][atk]; e = [-2, 3, 6, 2][atk]
        R = 9*(1 - q*.5); H = 7.6*(1 + q); m.ball((0, e, H*.92 + up), (R, R*.95, H), SLM); m.ball((0, e - .5, H*.8 + up), (R*1.12, R*1.08, H*.5), SLM)
        m.ball((-2.6, e + R*.6, H*1.5 + up), (2, 1.3, 1.6), SLC); m.ball((3.4, e + R*.2, H*1.72 + up), (1.4, 1, 1.1), SLC)
        for s in (-1, 1): m.ball((s*3, e + R*.92, H*1.05 + up), (1.4, 1, 1.9), BLACK)
        m.ball((0, e + R*.98, H*.6 + up), (2.2 + (atk in (1, 2)), .9, .8 + (atk in (1, 2))*1.2), BLACK); m.ball((-3, e - 3, H*1.66 + up), (2.2, 2, 1.2), SLC)
        return m
    return b
def miner(ph=0, walk=False, atk=None):
    def b():
        m = Model(); c = ph*2*pi; s_ = sin(c) if walk else 0; bob = abs(cos(c))*1. if walk else sin(c)*.35; k = 0 if atk is None else atk/5; wd = 0 if atk is None else max(0, 1 - abs(k - .3)/.3); ht = 0 if atk is None else max(0, 1 - abs(k - .68)/.3); ln = 2.4 + ht*3
        for s in (-1, 1): sw = s*s_*5; lf = max(0, s*cos(c))*2.4 if walk else 0; m.limb((s*3, 0, 11 + bob), (s*3.1, sw*.45 + 1, 6 + lf*.5), 2.7, 2.4, COV); m.limb((s*3.1, sw*.45 + 1, 6 + lf*.5), (s*3.2, sw, 2 + lf), 2.3, 2, COV); m.ball((s*3.2, sw + 1.2, 1.8 + lf), (2.4, 3.3, 1.7), BLACK)
        m.ball((0, ln*.4, 16.5 + bob), (5.8, 4.6, 6.4), COV); m.ball((0, ln*.8, 20 + bob), (5.6, 4.4, 4), SHIRT)
        for s in (-1, 1): m.limb((s*2.8, ln*.5 + 4.2, 14 + bob), (s*3.2, ln*.8 + 3.4, 22.4 + bob), .9, .9, COV)
        hd = (0, ln + 1.4, 27 + bob); m.ball(hd, (4.9, 4.8, 4.9), SKN); m.ball((0, hd[1] + 3.6, hd[2] - 2.8), (2.2, 1.8, 1.4 + ht), BLACK); m.limb((-3.6, hd[1] + 2.4, hd[2] - 3.6), (3.6, hd[1] + 2.4, hd[2] - 3.6), .01, .01, SKN)
        for s in (-1, 1): m.ball((s*2, hd[1] + 4.2, hd[2] + .1), (1.3, 1, 1.1), RED)
        m.ball((0, hd[1] - .6, hd[2] + 2.6), (5.8, 5.8, 4), HELM); m.cyl((0, hd[1] - .2, hd[2] + 1.6), 6.8, .8, HELM); m.cyl((0, hd[1] + 5, hd[2] + 4), 1.9, 1.7, IRON); m.ball((0, hd[1] + 6.4, hd[2] + 4), (1.9, 1.4, 1.9), FLAME)
        sw = -s_*3; e, h = (-8, 1 + sw*.5 + ln*.6, 17 + bob), (-6.6 + ht*2, 7 + sw + ln*.6, 15 + bob); m.limb((-5.4, ln*.7, 21 + bob), e, 2.3, 2, SHIRT); m.limb(e, h, 1.9, 1.8, SKN)
        e, h = (8, ln*.6 - wd*3 + ht*3 - sw*.4, 17.6 + bob + wd*6), (6.6 - ht*2.4, 5 - sw*.6 - wd*8 + ht*8, 16 + bob + wd*13 - ht*1); m.limb((5.4, ln*.7, 21 + bob), e, 2.3, 2, SHIRT); m.limb(e, h, 1.9, 1.8, SKN)
        up = (h[0] - ht*2, h[1] + 3 + ht*8 - wd*6, h[2] + 11 - ht*11); m.limb((h[0], h[1] - (up[1] - h[1])*.35, h[2] - (up[2] - h[2])*.35), up, .9, .9, WOOD); m.path([(up[0], up[1] + 5.4, up[2] - 2.6), (up[0], up[1] + .6, up[2] + 1), (up[0], up[1] - 5.2, up[2] - 1.8)], [.4, 1.4, .4], IRON)
        return m
    return b
C.JOBS.clear()
for k, f, w, h, px, py, n in (('lurker', spider, 48, 40, 24, 27, 4), ('geode', geode, 72, 72, 36, 58, 6), ('glowslime', slime, 40, 40, 20, 31, 4), ('miner', miner, 56, 56, 28, 46, 6)):
    C.JOBS[k + '_idle'] = ((lambda f=f: [f(.25), f(.75)]), w, h, px, py); C.JOBS[k + '_walk'] = ((lambda f=f: [f(i/4, True) for i in range(4)]), w, h, px, py); C.JOBS[k + '_attack'] = ((lambda f=f, n=n: [f(0, atk=i) for i in range(n)]), w, h, px, py)
C.JOBS['geode_rest'] = ((lambda: [geode(rest=True)]), 72, 72, 36, 58)
C.JOBS['gloombat_idle'] = ((lambda: [bat(i/4) for i in range(4)]), 48, 56, 24, 46); C.JOBS['gloombat_attack'] = ((lambda: [bat(i/4, atk=i) for i in range(4)]), 48, 56, 24, 46)
JOBS = C.JOBS; one = C.one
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
