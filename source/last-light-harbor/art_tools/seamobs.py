# Sea monsters for Last Light Harbor. Run in this folder: python3 seamobs.py preview | python3 seamobs.py out
# z = 0 is the water line. What is above it is drawn normally, what is below shows through the water as a dark blue shape, with foam where they meet.
import os, sys
os.environ['OMP_NUM_THREADS'] = '1'
sys.path.insert(0, os.environ.get('ISLART', '/tmp/claude-0/s/981066462982/scratchpad/islart'))
from sculpt import *
from multiprocessing import Pool
from math import sin, cos, pi
M = Mat; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'sprites')
SK = M('#8fa3b8', '#566b86', '#34435f', '#121a2c', spec='#dfeaf4'); SKB = M('#e6e2d8', '#b4b0b4', '#7d7a8c', '#2a2838'); FIN = M('#6f86a0', '#43566f', '#2a364e', '#0f1524'); GUM = M('#ff9a9a', '#c8465a', '#7c2440', '#2e0c1c'); MOUTH = M('#4a1c30', '#34122a', '#210a1c', '#10050f')
TOOTH = M('#fffdf0', '#efe6d0', '#b8a8a4', '#3a2c3c'); REYE = M('#fff0a8', '#ffcf3a', '#f08a2a', glow=True); BLK = M('#2c2436', '#1c1626', '#120d1a', '#0b0812'); BARN = M('#f2ecd8', '#cfc4b0', '#948a90', '#3a3440'); SCAR = M('#d89aa0', '#a85a6c', '#6d3450', '#2a1220')
JL = M('#ffd8f4', '#e07ad0', '#8c48a8', '#3a1c58', spec='#ffffff'); JLR = M('#ffeefc', '#f6a8e6', '#b862c4', '#4a2468'); JG = M('#ffffff', '#c8fff4', '#6fe8e0', glow=True); JT = M('#f4b8ec', '#b86ac4', '#6c3c92', '#2c1648'); JH = M('#ffffff', '#fff6a8', '#ffd24a', glow=True)
CB = M('#d8895e', '#a4523c', '#66302f', '#28121a', spec='#ffd9b0'); CBL = M('#f0b080', '#c4704a', '#7e4038', '#30161c'); RK = M('#a3a6ae', '#717684', '#484c60', '#1c1c2c'); RKD = M('#7f8494', '#565a6e', '#363a50', '#161724'); WEED = M('#8fc46a', '#4f8f4c', '#2c5c42', '#10281f')
TN = M('#c98ab0', '#8a4a7c', '#552c5c', '#210f2a', spec='#ffd9ee'); TNU = M('#ffd9d0', '#e8a0a0', '#a86478', '#3c1c34'); SUC = M('#fff2e4', '#f4c4b8', '#b87c88', '#4a2438')
DS = M('#5f7c8c', '#36505f', '#1f3140', '#0a121c', spec='#b0d4dc'); DSB = M('#9db6b4', '#66807f', '#40565c', '#15222a'); DF = M('#4a6a80', '#2a4254', '#182836', '#080f18'); BRS = M('#ffe48a', '#e0a02e', '#8a5518', '#3a2012', spec='#fffbe0'); LITE = M('#ffffff', '#fff2b0', '#ffc23e', glow=True); GLOW = M('#e8ffff', '#7af0e8', '#30b0c0', glow=True); ROPE = M('#e2c78c', '#b48c50', '#74532f')
def finback(ph=0, atk=None):
    def b():
        m = Model(); c = ph*2*pi; w = sin(c); up = 0 if atk is None else [1.5, 7, 9, 3][atk]; op = 0 if atk is None else [.3, 1, .7, .1][atk]; e = 0 if atk is None else [-3, 4, 9, 4][atk]; Z = -4.5 + up + sin(c)*.4
        sp = [(0, 15 + e, Z + up*.45), (0, 7 + e, Z + up*.25), (w*.8, -3 + e*.6, Z), (w*2.4, -12 + e*.3, Z - .6), (w*4.6, -20, Z - .6), (w*6.6, -26, Z)]
        m.path(sp, [3.6, 6.2, 6.8, 4.8, 2.6, 1.4], SK); hx_, hy, hz = 0, 15 + e, Z + up*.45
        m.limb((0, hy - 4, hz + 1), (0, hy + 6, hz + 1.6 + op*2), 4.4, 2.2, SK)                                   # snout
        m.limb((0, hy - 5, hz - 2.4), (0, hy + 3.4, hz - 3 - op*4.6), 3.6, 1.7, SKB)                                # jaw
        if op > .2:
            m.ball((0, hy + 1, hz - .8 - op*1.4), (3.4, 4.2, 1.6 + op*1.6), GUM); m.ball((0, hy + 2.6, hz - 1 - op*1.4), (2.6, 3.4, 1 + op*1.6), MOUTH)
            for s in (-1, 1):
                for k in range(3): m.limb((s*(2.6 - k*.6), hy + 1 + k*2, hz + .4 + op*k*.6), (s*(2.5 - k*.6), hy + 1.6 + k*2, hz - 1.8 + op*.4), .8, .15, TOOTH); m.limb((s*(2.3 - k*.6), hy + k*1.5, hz - 2.2 - op*(2 + k*.8)), (s*(2.3 - k*.6), hy + .6 + k*1.5, hz - .5 - op*(1.6 + k*.6)), .7, .15, TOOTH)
        for s in (-1, 1):
            m.ball((s*3.7, hy - .6, hz + 1.8), (1, 1.3, 1.1), REYE); m.limb((s*5, 4 + e*.8, Z - 1), (s*14, -2 + e*.6 + w*s*1.4, Z - 2 + up*.3), 2, .6, FIN)
            for k in range(3): m.limb((s*5.7, 7 - k*1.9 + e*.8, Z + 1.6), (s*5.9, 6.4 - k*1.9 + e*.8, Z - 1.4), .45, .45, BLK)
        # the torn fin that shows above the water
        fx = w*.8; fy = -1 + e*.6; fb = Z + 5
        for k in range(8):
            q = k/7; h = [3, 7, 11, 15, 17.4, 15, 9.4, 5][k]; m.limb((fx, fy + 6 - k*1.6, fb - 1), (fx, fy + 2.6 - k*1.15 - h*.24, fb + h), 1.25, .55 if k != 6 else .3, FIN)
        m.ball((fx + 1, fy - 3, fb + 5), (.9, 1.5, 1.5), SCAR); m.ball((2.8, 1 + e*.7, Z + 5.6), (1.8, 2, 1.2), BARN); m.ball((4.2, -2 + e*.6, Z + 4.4), (1.5, 1.6, 1.1), BARN); m.ball((-3, -7 + e*.4, Z + 4.2), (1.4, 1.8, 1), BARN)
        for k in range(4): m.limb((w*6.6, -25, Z + k*.8), (w*8.4, -28.6 - k*.9, Z + 2.4 + k*2.6), 1.1, .5, FIN)
        m.limb((w*6.6, -25, Z), (w*8, -29, Z - 5), 1.2, .4, FIN); return m
    return b
def stinger(ph=0, atk=None):
    def b():
        m = Model(); c = ph*2*pi; q = sin(c) if atk is None else [-.7, -1, 1.5, .5][atk]; g = atk in (1, 2); R = 9.4 + q*1.2; H = 8.2 - q*1.1; z = 1.4 + q*.5
        m.ball((0, 0, z + 1), (R, R, H), JL); m.ball((0, 0, z + .8), (R + 1.1, R + 1.1, 2.7), JLR)
        for i in range(10): a = i*.628; m.ball((cos(a)*(R + .7), sin(a)*(R + .7), z - .9 + (i % 2)*.5), (1.9, 1.9, 1.5), JLR)
        for i in range(5): a = i*1.257 + .3; m.ball((cos(a)*R*.5, sin(a)*R*.5, z + H*.86 + 1), (1.7, 1.7, 1), JH if g else JG)
        m.ball((0, 0, z + H + .7), (2.3, 2.3, .9), JH if g else JG)
        for i in range(8):
            a = i*.785; s = sin(c + i*1.3)*2.4; r0 = R*.7; ex = 1 + (.55 if g else 0); L = 13 + (i % 3)*3
            m.path([(cos(a)*r0, sin(a)*r0, z - 1), (cos(a)*(r0 + 2 + s*.4)*ex, sin(a)*(r0 + 2 + s*.4)*ex, -L*.4), (cos(a)*(r0 + 1 - s)*ex*1.1, sin(a)*(r0 + 1 - s)*ex*1.1, -L)], [1.1, .8, .4], JH if g and i % 2 else JT)
        for i in range(3): a = i*2.1; m.path([(cos(a)*2, sin(a)*2, z - 1), (cos(a)*3.4, sin(a)*3.4 + sin(c + i), -7), (cos(a)*2.4, sin(a)*2.4 - sin(c + i), -15)], [2, 1.6, .8], JLR)
        return m
    return b
def shellback(ph=0, walk=False, atk=None, rest=False):
    def b():
        m = Model(); c = ph*2*pi; bob = abs(sin(c))*1 if walk else sin(c)*.4; Z = -2 if rest else 5 + bob; wd = 0 if atk is None else [1, .7, 0, 0][atk]; ht = 0 if atk is None else [0, .2, 1, .4][atk]
        # a lump of reef on its back: this is all you see while it waits
        m.ball((0, -2, Z + 5), (14, 11.5, 8.4), RK); m.ball((-6, -4, Z + 9), (7, 6, 5.4), RKD); m.ball((6, -1, Z + 9.6), (6, 5.6, 4.8), RK); m.ball((1, -6, Z + 11.6), (5.4, 5, 4.2), RK)
        for x, y, z, r in ((-10, 2, 7, 2), (9, 4, 8, 1.8), (2, 5, 10.6, 1.9), (-3, 1, 12.6, 1.6), (11.5, -4, 7, 2)): m.cyl((x, y - 2, Z + z), r, 1.4, BARN, r2=r*.55)
        for x, y, z, l in ((-7, -4, 14, 5), (-4.6, -5, 13.6, 7), (6, -1, 14, 5.6), (8, -2, 13, 4)): m.limb((x, y, Z + z - 2), (x + sin(c + x)*1.2, y, Z + z + l), 1.2, .4, WEED)
        m.ball((-9, 3, Z + 3.4), (4.4, 3.4, 2.2), WEED)
        if rest: return m
        m.ball((0, 6, Z + 1.6), (10.6, 6, 4), CB); m.ball((0, 9.4, Z + 1), (6.4, 3, 2.6), CBL)
        for s in (-1, 1):
            m.limb((s*2.6, 9.6, Z + 3), (s*3.4, 11.6, Z + 8.6), .9, .8, CBL); m.ball((s*3.4, 11.8, Z + 9.4), (1.6, 1.5, 1.7), REYE); m.ball((s*3.4, 13, Z + 9.3), (.6, .5, 1), BLK)
            m.limb((s*1.2, 12, Z), (s*1.9, 13, Z - 2.6), .9, .4, CBL)
            for i in range(3):
                a = .35 - i*.5; st = sin(c + i*2.1 + (s > 0)*pi)*.22 if walk else 0; lf = max(0, cos(c + i*2.1 + (s > 0)*pi))*2.4 if walk else 0; dx, dy = s*cos(a + st), sin(a + st)
                kn = (dx*17, dy*17, Z + 4 + lf); m.limb((s*9, 2 - i*3, Z + 1), kn, 2, 1.6, CB); m.limb(kn, (dx*22.5, dy*22.5, -3 + lf), 1.5, .5, CBL)
            big = 1.25 if s > 0 else 1; k = ht if s > 0 or ht < 1 else ht*.6; sh = (s*10.6, 8, Z + 2); el = (s*(16 - k*5), 13 + k*5 - wd*2, Z + 3 + wd*7); hd = (s*(12.5 - k*7), 18 + k*8 - wd*4, Z + 3.4 + wd*12 - k*2)
            m.limb(sh, el, 2.4, 2.4, CB); m.limb(el, hd, 2.4, 3, CB); m.ball(hd, (4.4*big, 4.8*big, 3.6*big), CB); o = 1.4 + wd*2.4 - k*1.2
            f = (0, .8, .6) if wd > .5 else (0, 1, .05); L = 8*big
            m.limb((hd[0] + s*1.6, hd[1] + 2, hd[2] + .4), (hd[0] + s*(o + .4), hd[1] + f[1]*L, hd[2] + f[2]*L + .8), 2.3*big, .6, CBL); m.limb((hd[0] - s*1.6, hd[1] + 2, hd[2]), (hd[0] - s*o, hd[1] + f[1]*L*.9, hd[2] + f[2]*L), 1.7*big, .5, CBL)
        return m
    return b
def curve(m, pts, r0, r1, n=26, mat=TN, under=TNU, up=(0, 0, 1), suck=True):
    P = [np.array(p, float) for p in pts]; K = len(P) - 1; prev = None
    for i in range(n + 1):
        t = i/n; q = [p.copy() for p in P]
        for j in range(K): q = [q[a]*(1 - t) + q[a + 1]*t for a in range(len(q) - 1)]
        r = r0 + (r1 - r0)*t**.8; p = q[0]
        if prev is not None:
            d = p - prev[0]; d /= max(1e-6, np.linalg.norm(d)); m.limb(tuple(prev[0]), tuple(p), prev[1], r, mat); s = np.cross(np.cross(d, np.array([0, 1., .001])), d); s /= max(1e-6, np.linalg.norm(s)); f = s if s[1] >= 0 else -s # inner side, towards the target
            if suck and i % 2 == 0 and t > .22: m.ball(tuple(p + f*r*.72), r*.52, SUC)
        prev = (p, r)
def reacher(ph=0, atk=None):
    def b():
        m = Model(); c = ph*2*pi; s = sin(c); k = cos(c)
        if atk is None: pts = [(0, 0, -10), (s*2, -5, 18), (-s*6, -9, 36), (s*5, 4 + k*2, 52), (s*8 + 3, 17 + k*3, 46), (s*4 + 4, 15 + k*3, 34)]
        else: pts = [[(0, 0, -10), (0, -10, 16), (0, -24, 34), (0, -26, 54), (2, -10, 66), (2, 0, 58)], [(0, 0, -10), (0, -14, 18), (0, -28, 40), (0, -14, 66), (0, 6, 74), (1, 16, 66)], [(0, 0, -10), (0, 0, 26), (0, 14, 40), (0, 34, 34), (0, 48, 14), (0, 60, 1)], [(0, 0, -10), (0, 2, 16), (0, 14, 20), (0, 32, 6), (0, 46, 1), (0, 62, 2)], [(0, 0, -10), (0, -2, 18), (0, 4, 34), (0, 20, 34), (2, 32, 20), (4, 34, 8)]][atk]
        curve(m, pts, 6.6, 1.3)
        if atk is None: # the tips of two smaller ones
            for a, h, ph2 in ((2.2, 13, 1), (4.3, 9, 2.4)): x, y = cos(a)*13, sin(a)*9; curve(m, [(x, y, -6), (x + sin(c + ph2)*3, y, h), (x + 5 + sin(c + ph2)*3, y + 4, h + 3), (x + 7, y + 4, h - 5)], 2.7, .7, 12, suck=False)
        return m
    return b
def falselight(ph=0, atk=None):
    def b():
        m = Model(); c = ph*2*pi; w = sin(c); up = 0 if atk is None else [2, 9, 12, 4][atk]; op = .35 + .1*w if atk is None else [.6, 1.25, .9, .2][atk]; e = 0 if atk is None else [-8, 2, 18, 9][atk]; Z = 1 + up + sin(c)*1
        m.ball((0, 4 + e, Z + up*.3), (24, 27, 18), DS); m.path([(0, -8 + e*.7, Z - 1), (w*3, -26 + e*.4, Z - 3), (w*8, -44, Z - 5), (w*13, -56, Z - 5)], [19, 12.5, 6, 3], DS)
        hy, hz = 22 + e, Z + up*.5
        # great jaw
        m.ball((0, hy - 1, hz - 4 - op*7), (21, 15, 7.5), DSB); m.ball((0, hy + 3, hz - 1 - op*3), (18.5, 12.6, 3 + op*6), MOUTH); m.ball((0, hy - 4, hz + 7 + op*2), (21.6, 15.4, 8.6), DS); m.ball((0, hy + 1, hz - 1.5 - op*6), (8, 9, 2.6), GUM)
        for i in range(9):
            a = (i - 4)*.33; x, y = sin(a)*19.4, cos(a)*13.4 + hy - 2; big = 1 + (i % 2)*.5; m.limb((x, y, hz + 2.4 + op*2), (x*.98, y + 1.4, hz - 3.6*big - op*.4), 1.5, .2, TOOTH)
        for i in range(8):
            a = (i - 3.5)*.36; x, y = sin(a)*19.6, cos(a)*14 + hy - 1; big = 1.1 + (i % 2)*.6; m.limb((x, y, hz - 4 - op*6), (x*.97, y + 1.2, hz + 2.6*big - op*5), 1.6, .2, TOOTH)
        for s in (-1, 1):
            m.ball((s*14.5, hy + 1.5, hz + 12 + op*2), (4.2, 4, 4.2), BLK); m.ball((s*15, hy + 3.6, hz + 12.4 + op*2), (2.5, 2.4, 2.6), GLOW); m.limb((s*9, hy + 5, hz + 15 + op*2), (s*19, hy + 1, hz + 17 + op*2), 1.8, 1.4, DS)
            m.path([(s*22, 2 + e, Z - 3), (s*33, -5 + e*.8 + w*s*3, Z - 1 + up*.4), (s*41, -14 + e*.7 + w*s*5, Z - 3 + up*.3)], [5, 3.6, 1.4], DF)
            for k in range(3): m.ball((s*(22.6 - k*2), -2 - k*8 + e*.7, Z + 4 - k), (1.3, 1.8, 1.8), GLOW)
        for i in range(7): y = 8 - i*8 + e*.8; h = [8, 13, 15, 13, 10, 7, 5][i]; bz = Z + [17, 17, 15, 12, 8, 4, 1][i]; m.limb((w*i*.5, y + 3, bz - 3), (w*i*.7, y - 4, bz + h), 2.4, .5, DF)
        for x, y, z, r in ((9, 6, 17, 3), (13, 1, 15, 2.4), (-11, -2, 16, 2.8), (-7, 9, 18.4, 2.2), (6, -14, 12.6, 2.4)): m.cyl((x, y + e, Z + z), r, 1.6, BARN, r2=r*.55)
        # the lure: a ship's lantern on a bent stalk
        lx, ly, lz = w*3, hy + 21 - (atk == 0)*6, hz + 30 + cos(c)*1.5
        m.path([(0, hy - 6, hz + 15), (0, hy - 2, hz + 32), (w*1.5, hy + 8, hz + 42), (lx, ly, lz + 9)], [2.6, 2, 1.5, 1], DF)
        m.cyl((lx, ly, lz + 5.6), 3.4, 1.4, BRS, r2=1.2); m.cyl((lx, ly, lz), 3.6, 4.6, LITE); m.cyl((lx, ly, lz - 5), 4.2, 1, BRS)
        for a in range(4): m.limb((lx + cos(a*1.57 + .8)*3.8, ly + sin(a*1.57 + .8)*3.8, lz - 5), (lx + cos(a*1.57 + .8)*3.6, ly + sin(a*1.57 + .8)*3.6, lz + 5), .55, .55, BRS)
        for k in range(5): m.limb((w*13, -54, Z - 5 + k), (w*17, -60 - k*1.6, Z - 3 + k*4), 1.8, .6, DF)
        return m
    return b
JOBS = {}
def job(n, f, w, h, px, py, na, walk=False):
    JOBS[n + '_idle'] = ([f(i/4) for i in range(4)], w, h, px, py); JOBS[n + '_attack'] = ([f(0, atk=i) for i in range(na)], w, h, px, py)
    if walk: JOBS[n + '_walk'] = ([f(i/4, True) for i in range(4)], w, h, px, py)
job('finback', finback, 72, 72, 36, 42, 4); job('stinger', stinger, 44, 48, 22, 26, 4); job('shellback', shellback, 72, 68, 36, 42, 4, True); JOBS['shellback_rest'] = ([shellback(rest=True)], 72, 68, 36, 42)
job('reacher', reacher, 148, 148, 74, 90, 5); job('falselight', falselight, 156, 156, 78, 96, 4)
def one(a):
    k, c, r = a; fr, w, h, px, py = JOBS[k]; m = fr[c](); P = m.p
    m.p = [((lambda p, f=f: np.maximum(f(p), -p[..., 2])), mt) for f, mt in P]; top = np.array(render(m, w, h, px, py, yaw=r*pi/4, tilt=.42))
    m.p = [((lambda p, f=f: np.maximum(f(p), p[..., 2])), mt) for f, mt in P]; low = np.array(render(m, w, h, px, py, yaw=r*pi/4, tilt=.42, line=False))
    out = np.zeros_like(top); A = low[..., 3] > 0; v = low[..., :3].mean(-1, keepdims=True); out[A, :3] = (np.array([22, 62, 104]) + v*.22 + low[..., :3]*.1)[A]; out[A, 3] = 150
    T = top[..., 3] > 0; out[T] = top[T]
    # foam: the pixels just under the edge where the body leaves the water
    yy = np.arange(h)[:, None]*np.ones((1, w)); near = np.zeros((h, w), bool)
    if k != 'x':
        body = T; lowr = A & ~T; e = np.zeros_like(T)
        for dy, dx in ((-1, 0), (-2, 0), (0, 1), (0, -1)): e |= np.roll(body, (-dy, dx), (0, 1)) & lowr
        out[e] = [238, 249, 251, 235]
        out[np.roll(e, 1, 0) & lowr & ~e] = [190, 228, 240, 170]
    return k, c, r, Image.fromarray(out.astype(np.uint8), 'RGBA')
if __name__ == '__main__':
    prev = sys.argv[1] == 'preview'; names = [k for k in JOBS if len(sys.argv) < 3 or any(k.startswith(p) for p in sys.argv[2:])]
    todo = [(k, c, r) for k in names for c in range(len(JOBS[k][0])) for r in range(8)]
    if prev: todo = [t for t in todo if (t[1] == 0 and t[2] in (0, 1, 2, 4) and 'attack' not in t[0]) or (t[2] == 1 and t[1] in (1, 2, 3))]
    with Pool(3) as p: res = p.map(one, todo, chunksize=2)
    if prev:
        Z = 3; W = 1900; S = Image.new('RGBA', (W, 5000), (76, 176, 214, 255)); x = y = mh = 0
        for k, c, r, im in res:
            im = im.resize((im.width*Z, im.height*Z), 0)
            if x + im.width > W: x = 0; y += mh; mh = 0
            S.paste(im, (x, y), im); x += im.width; mh = max(mh, im.height)
        S.crop((0, 0, W, y + mh)).convert('RGB').save(os.path.join(HERE, 'prev.png'))
    else:
        im = {}
        for k, c, r, i in res:
            n = len(JOBS[k][0]); w, h = JOBS[k][1:3]
            if k not in im: im[k] = Image.new('RGBA', (w*n, h*8))
            im[k].paste(i, (c*w, r*h))
        for k in im: im[k].quantize(120, method=Image.Quantize.FASTOCTREE).save(os.path.join(OUT, k + '_sheet.png'), optimize=True)
        print(len(im), 'sheets')
