# farm and wild animals. One sheet per animal: 8 rows (directions), 13 columns:
# 0-1 idle, 2-5 walk, 6-7 head down (eating), 8 baby idle, 9-12 baby walk. Hens and goats only get the baby columns (their adults come from the handoff)
import sys, os
import creatures as C
from creatures import *
from sculpt import *
from multiprocessing import Pool
from math import sin, cos, pi
M = Mat; OUT = 'out/'
WHT = M('#fffaf0', '#e4dccf', '#aaa0a8', '#40364a'); COAL = M('#6d6880', '#433e54', '#282436', '#100d18'); BRN = M('#c98a54', '#965a34', '#5f3626', '#24130f'); TAN = M('#f0c48a', '#cc9258', '#8a5a3a', '#35201a'); GREY = M('#cfccd6', '#9c98a8', '#666276', '#26222f')
PNK = M('#ffd0c8', '#f0a0a0', '#b86a78', '#45202c'); PNKD = M('#ffb6b0', '#d98088', '#9a5262', '#3a1824'); WOOL = M('#fffdf4', '#ebe3d2', '#b3a8b0', '#463c4e'); WOOLD = M('#8d8498', '#5f586c', '#3c3648', '#17131e'); FACE = M('#5d5566', '#3c3646', '#26212e', '#0e0b14')
DEER = M('#e2a468', '#b87644', '#784630', '#2c1812'); CREAM = M('#fff2d6', '#e8cfa4', '#ac8a70', '#3c2a24'); BOAR = M('#8a6a58', '#5c4438', '#3a2a28', '#160e10'); ANT = M('#f2e0b8', '#c8a878', '#8a6a50', '#33241e'); HOOF = M('#5a5060', '#3a3240', '#241e2a', '#0e0a12')
YEL = M('#fff2a0', '#f6cf56', '#c08a34', '#46301a'); ORG = M('#ffc070', '#f08a38', '#b0562c', '#40200f'); DGRN = M('#6ed0a0', '#2f8a66', '#1c5648', '#0b2420'); EYE = M('#241c2c', '#120d18', '#0a0710', glow=True); PALO = M('#ffe0a0', '#e4ac5c', '#a06c3c', '#3a2216'); ROAN = M('#a8744e', '#6f4430', '#452a24', '#190e0e')
def quad(p, ph=0, mode='idle', baby=False):
    def b():
        m = Model(); c = ph*2*pi; w = mode == 'walk'; s_ = sin(c) if w else 0; k = p['base']; q = dict(p)
        L, R, H, lr, hr, nk = q['L'], q['R'], q['H'], q['lr'], q['hr'], q['nk']
        if baby: L *= .56; R *= .6; H *= .66; lr *= .72; hr *= .78; nk = (nk[0]*.6, nk[1]*.62)
        bob = abs(cos(c))*.8 if w else sin(c)*.35; z = H + R*.8 + bob; belly = q.get('belly', k); g = .7 if baby else 1
        for y in (-1, 1):                                                     # legs: diagonal pairs move together
            for s in (-1, 1):
                a = s*y*s_; sw = a*H*.42; lf = max(0, s*y*cos(c))*H*.22 if w else 0; x = s*R*.55; Y = y*L*.72
                m.limb((x, Y, z - R*.3), (x*1.04, Y + sw*.45, H*.55 + lf*.5), lr*1.25, lr, q.get('leg', k)); m.limb((x*1.04, Y + sw*.45, H*.55 + lf*.5), (x*1.06, Y + sw, lr*.9 + lf), lr, lr*.85, q.get('shin', q.get('leg', k))); m.ball((x*1.06, Y + sw + .3, lr*.7 + lf), (lr*1.15, lr*1.35, lr*.8), q.get('hoof', HOOF))
        wool = q.get('wool')
        if wool:
            m.ball((0, 0, z + R*.12), (R*1.18, L*1.14, R*1.12), wool)
            for i in range(9 if not baby else 5): a = i*2.4; m.ball((cos(a)*R*.75, sin(a*1.3)*L*.75, z + R*.55 + sin(i*1.7)*R*.3), (R*.55, R*.6, R*.5), wool)
        else:
            m.ball((0, -L*.42, z), (R, L*.66, R*1.0), k); m.ball((0, L*.4, z + R*.08), (R*.98, L*.62, R*1.02), k); m.ball((0, 0, z - R*.24), (R*.93, L*.72, R*.86), belly)
        for (x, y, dz, r) in q.get('spots', []): m.ball((x*R*.82, y*L, z + dz*R), (R*r*.62, R*r*1.1, R*r), q['spot'])
        dn = mode == 'eat'; hy, hz = L*.86 + nk[0], z + nk[1]
        if dn: hy, hz = L*.9 + nk[0]*1.1 + hr*.5, hr*1.05 + (.9 if ph > .4 else 0)
        m.limb((0, L*.62, z + R*.3), (0, hy - hr*.5, hz - hr*.1), R*q.get('nr', .62), hr*.74, wool or q.get('neck', k))
        h = q.get('head', k); m.ball((0, hy, hz), (hr*.92, hr*1.05, hr*.94), h); sl = q.get('sl', .9); mz = q.get('muz', h)
        dz = -.62 if not dn else -.7; m.limb((0, hy + hr*.5, hz - hr*.1), (0, hy + hr*(1 + sl), hz + hr*dz*.6), hr*.68, hr*q.get('sn', .5), mz)
        ny, nz = hy + hr*(1 + sl) + hr*q.get('sn', .5)*.75, hz + hr*dz*.6
        if q.get('snout'): m.cyl((0, ny + .2, nz), hr*.52, .7, PNKD, rot=(pi/2, 0, 0)); [m.ball((s*hr*.2, ny + 1, nz), .5*g, HOOF) for s in (-1, 1)]
        else: m.ball((0, ny, nz + hr*.12), (hr*.36, hr*.24, hr*.22), q.get('nose', HOOF))
        for s in (-1, 1): m.ball((s*hr*.72, hy + hr*.62, hz + hr*.22), (hr*.2 + .15, hr*.22 + .15, hr*.26 + .2), EYE)
        ear = q.get('ear', 'side'); e = hr
        for s in (-1, 1):
            if ear == 'side': m.limb((s*e*.75, hy - e*.25, hz + e*.55), (s*e*1.75, hy - e*.3, hz + e*.5), e*.34, e*.2, h)
            elif ear == 'flop': m.limb((s*e*.7, hy + e*.1, hz + e*.75), (s*e*1.15, hy + e*.7, hz + e*.45), e*.42, e*.22, h)
            elif ear == 'long': m.limb((s*e*.4, hy - e*.3, hz + e*.7), (s*e*.62, hy - e*1.05, hz + e*2.5), e*.36, e*.26, h); m.limb((s*e*.42, hy + e*.02, hz + e*1), (s*e*.6, hy - e*.72, hz + e*2.2), e*.16, e*.12, PNK)
            else: m.limb((s*e*.45, hy - e*.4, hz + e*.75), (s*e*.6, hy - e*.4, hz + e*1.55), e*.3, e*.12, h)
        hn = q.get('horn')
        if hn == 'cow' and not baby: [m.path([(s*e*.55, hy - e*.4, hz + e*.75), (s*e*1.25, hy - e*.4, hz + e*1.1), (s*e*1.35, hy - e*.2, hz + e*1.7)], [e*.24, e*.2, .25], ANT) for s in (-1, 1)]
        if hn == 'antler' and not baby:
            for s in (-1, 1): m.path([(s*1.4, hy - e*.5, hz + e*.8), (s*4.6, hy - 3.4, hz + e*.8 + 5), (s*5.6, hy - 1.8, hz + e*.8 + 11)], [.95, .8, .3], ANT); m.limb((s*4.4, hy - 3.2, hz + e*.8 + 4.6), (s*7.8, hy - 3.6, hz + e*.8 + 8.4), .7, .3, ANT); m.limb((s*3, hy - 2.2, hz + e*.8 + 2.4), (s*3.4, hy + 1.8, hz + e*.8 + 4.6), .65, .3, ANT)
        if hn == 'tusk' and not baby: [m.path([(s*hr*.5, ny - 2.6, nz - .6), (s*hr*.75, ny - 1.2, nz + .4), (s*hr*.7, ny - .8, nz + 2.6)], [.75, .7, .25], WHITE) for s in (-1, 1)]
        t = q.get('tail', 'cow'); tb = (0, -L*1.02, z + R*.45); tw = sin(c)*1.4
        if t == 'cow': m.path([tb, (tw*.5, -L*1.2, z - R*.2), (tw, -L*1.2, z - R*1.0)], [.9*g, .7*g, .6*g], k); m.ball((tw, -L*1.2, z - R*1.2), (1.3*g, 1.2*g, 2*g), q.get('tuft', HOOF))
        elif t == 'puff': m.ball((0, -L*1.12, z + R*.25), (R*.38, R*.36, R*.4), q.get('tuft', WHT))
        elif t == 'curl': m.path([tb, (1.2*g, -L*1.18, z + R*.7), (-.6*g, -L*1.22, z + R*.9), (-.4*g, -L*1.24, z + R*.45)], [.75*g, .7*g, .65*g, .4*g], k)
        elif t == 'horse': m.path([tb, (tw*.4, -L*1.24, z), (tw, -L*1.22, z - R*1.5)], [1.4*g, 2.1*g, .8*g], q['mane'])
        if q.get('mane') and t == 'horse':
            for i in range(6): f = i/5; m.ball((0, L*.62 + (hy - L*.62)*f - hr*.55, z + R*.7 + (hz - z - R*.2)*f + hr*.45), (1.3*g, 2.3*g, 2.6*g), q['mane'])
            m.ball((0, hy + hr*.35, hz + hr*.85), (1.5*g, 2.1*g, 1.3*g), q['mane'])
        if q.get('ridge'):
            for i in range(6): m.ball((0, L*(.75 - i*.27), z + R*(.98 - abs(i - 1.5)*.05)), (1.2*g, 2.6*g, 2.1*g), q['ridge'])
        if wool: m.ball((0, hy - hr*.45, hz + hr*.8), (hr*.75, hr*.7, hr*.55), wool)
        if q.get('udder') and not baby: m.ball((0, -L*.45, z - R*1.0), (R*.42, R*.45, R*.3), PNK)
        if q.get('bib'): m.ball((0, L*.86, z - R*.05), (R*.5, R*.45, R*.7), q['bib'])
        return m
    return b
def duck(p, ph=0, mode='idle', baby=False):
    def b():
        m = Model(); c = ph*2*pi; w = mode == 'walk'; g = .62 if baby else 1; s_ = sin(c) if w else 0; k, hd = (YEL, YEL) if baby else (p['base'], p['head']); bob = abs(cos(c))*.6 if w else sin(c)*.25; z = 6*g + bob; rl = s_*.16
        for s in (-1, 1): lf = max(0, s*cos(c))*1.6*g if w else 0; m.limb((s*1.8*g, 0, z - 2*g), (s*1.9*g, s*s_*2.4*g, .8 + lf), .7*g + .2, .6*g + .2, ORG); m.ball((s*2*g, s*s_*2.4*g + 1.1*g, .6 + lf), (1.5*g, 2.1*g, .6), ORG)
        m.ball((0, -.6*g, z + 1*g), (4.7*g, 6.6*g, 4*g), k, rot=(0, rl, 0)); m.limb((0, -5*g, z + 2*g), (0, -8.6*g, z + 4*g), 2*g, .6*g, k)
        for s in (-1, 1): m.ball((s*4*g, -1*g, z + 1.6*g), (1.4*g, 4.6*g, 2.6*g), p['wing'] if not baby else k)
        if mode == 'eat': hy, hz = 8.4*g, 3.4*g + (.8 if ph > .4 else 0)
        else: hy, hz = 5.2*g, z + 7.8*g
        m.limb((0, 3.6*g, z + 1.6*g), (0, hy, hz), 2.7*g, 2.2*g, hd); m.ball((0, hy, hz), (2.9*g, 3*g, 2.8*g), hd)
        if not baby and p.get('ring'): m.cyl((0, (3.6 + hy)/2 + .3, (z + 1.6 + hz)/2 - .4), 2.75, .6, WHT, rot=(-.3, 0, 0))
        m.ball((0, hy + 3.4*g, hz - .5*g), (1.8*g, 2.3*g, .8*g), ORG)
        for s in (-1, 1): m.ball((s*2.2*g, hy + 1.6*g, hz + .8*g), (.6*g + .2, .7*g + .2, .7*g + .25), EYE)
        return m
    return b
def chick(p, ph=0, mode='idle', baby=False):
    def b():
        m = Model(); c = ph*2*pi; w = mode == 'walk'; s_ = sin(c) if w else 0; z = 3.6 + (abs(cos(c))*.6 if w else 0)
        for s in (-1, 1): m.limb((s*1.1, 0, z - 1), (s*1.2, s*s_*1.6, .7), .55, .55, ORG); m.ball((s*1.2, s*s_*1.6 + .5, .5), (.8, 1.1, .5), ORG)
        m.ball((0, -.4, z + .6), (3, 3.5, 2.8), YEL); m.ball((0, 1.8, z + 3.6), (2.3, 2.3, 2.2), YEL); m.ball((0, 4.2, z + 3.3), (.8, 1.1, .7), ORG)
        for s in (-1, 1): m.ball((s*1.7, 3, z + 4), (.6, .7, .75), EYE); m.ball((s*2.6, -.6, z + .8), (.8, 1.9, 1.3), YEL)
        return m
    return b
SP = {
 'cow': dict(base=BRN, belly=WHT, L=13, R=8.6, H=9, lr=2, hr=4.9, nk=(4.6, 4.6), muz=PNK, sn=.72, sl=.62, horn='cow', udder=1, spot=WHT, spots=[(.8, -.5, .3, .5), (-.8, .3, .35, .5)], head=BRN),
 'cow2': dict(base=WHT, belly=WHT, L=13, R=8.6, H=9, lr=2, hr=4.9, nk=(4.6, 4.6), muz=PNK, sn=.72, sl=.62, horn='cow', udder=1, spot=COAL, spots=[(.85, -.45, .3, .62), (-.85, .3, .3, .66), (-.6, -.7, .5, .45), (.7, .45, .5, .42)], head=COAL),
 'sheep': dict(base=FACE, L=9.4, R=7, H=6.6, lr=1.5, hr=3.7, nk=(3.4, 3.2), wool=WOOL, head=FACE, muz=FACE, tail='puff', tuft=WOOL, sl=.75, sn=.52),
 'sheep2': dict(base=CREAM, L=9.4, R=7, H=6.6, lr=1.5, hr=3.7, nk=(3.4, 3.2), wool=WOOLD, head=CREAM, muz=CREAM, tail='puff', tuft=WOOLD, sl=.75, sn=.52),
 'shorn': dict(base=WHT, L=9, R=5.6, H=6.8, lr=1.4, hr=3.7, nk=(3.6, 3.6), head=FACE, muz=FACE, leg=FACE, tail='puff', tuft=WOOL, sl=.75, sn=.52),
 'pig': dict(base=PNK, L=9.6, R=6.9, H=4.6, lr=1.8, hr=4.6, nk=(2.6, .8), ear='flop', snout=1, tail='curl', sl=.5, sn=.56),
 'pig2': dict(base=PNK, L=9.6, R=6.9, H=4.6, lr=1.8, hr=4.6, nk=(2.6, .8), ear='flop', snout=1, tail='curl', sl=.5, sn=.56, spot=COAL, spots=[(.8, -.4, .4, .6), (-.8, .2, .3, .6), (.3, .3, .8, .4)]),
 'boar': dict(base=BOAR, L=10.6, R=7.2, H=5.6, lr=1.6, hr=5, nk=(3, .2), ear='up', horn='tusk', tail='curl', sl=.95, sn=.46, ridge=COAL, nose=PNKD),
 'deer': dict(base=DEER, belly=CREAM, L=9.6, R=5.4, H=11.4, lr=1.2, hr=3.6, nk=(3.8, 8.6), nr=.6, sl=.8, sn=.5, horn='antler', tail='puff', bib=CREAM, muz=CREAM, spot=CREAM, spots=[(.8, -.4, .6, .22), (-.8, -.3, .6, .22), (.8, .05, .55, .2), (-.8, .15, .55, .2), (.6, -.65, .6, .2), (-.6, -.6, .6, .2)]),
 'rabbit': dict(base=TAN, belly=CREAM, L=5, R=3.9, H=2.4, lr=1.3, hr=3, nk=(1.4, 2), ear='long', tail='puff', sl=.35, sn=.46, nose=PNKD, hoof=CREAM),
 'rabbit2': dict(base=WHT, L=5, R=3.9, H=2.4, lr=1.3, hr=3, nk=(1.4, 2), ear='long', tail='puff', sl=.35, sn=.46, nose=PNKD, hoof=WHT),
 'pony': dict(base=ROAN, L=13, R=7.2, H=13, lr=1.9, hr=4.4, nk=(5.4, 10), nr=.72, ear='up', tail='horse', mane=COAL, sl=1.25, sn=.56, muz=ROAN, shin=COAL),
 'pony2': dict(base=PALO, L=13, R=7.2, H=13, lr=1.9, hr=4.4, nk=(5.4, 10), nr=.72, ear='up', tail='horse', mane=WHT, sl=1.25, sn=.56, muz=PALO, shin=WHT),
 'goat': dict(base=WHT, L=9, R=5.8, H=7.6, lr=1.4, hr=3.7, nk=(3.4, 5), ear='flop', tail='puff', sl=.8, sn=.5, muz=CREAM),
}
DK = {'duck': dict(base=WHT, head=WHT, wing=WHT), 'duck2': dict(base=GREY, head=DGRN, wing=BRN, ring=1)}
SZ = {'cow': (64, 60, 32, 42), 'pony': (72, 72, 36, 50), 'deer': (56, 64, 28, 46), 'rabbit': (32, 32, 16, 22), 'duck': (32, 36, 16, 26), 'hen': (24, 24, 12, 17)}
def cols(f, p): return [f(p, .25), f(p, .75)] + [f(p, i/4, 'walk') for i in range(4)] + [f(p, 0, 'eat'), f(p, .5, 'eat')]
def kid(f, p): return [f(p, .25, 'idle', True)] + [f(p, i/4, 'walk', True) for i in range(4)]
JOBS = {}
for n, p in SP.items(): JOBS[n] = ((lambda p=p, n=n: kid(quad, p) if n == 'goat' else cols(quad, p) if n == 'shorn' else cols(quad, p) + kid(quad, p)), *SZ.get(n.rstrip('2'), (52, 48, 26, 34)))
for n, p in DK.items(): JOBS[n] = ((lambda p=p: cols(duck, p) + kid(duck, p)), *SZ['duck'])
JOBS['hen'] = ((lambda: kid(chick, None)), *SZ['hen'])
def one(a):
    n, c, r = a; f, w, h, px, py = JOBS[n]; return n, c, r, render(f()[c](), w, h, px, py, yaw=r*pi/4)
if __name__ == '__main__':
    prev = sys.argv[1] == 'preview'; names = [k for k in JOBS if len(sys.argv) < 3 or k in sys.argv[2:]]
    todo = [(k, c, r) for k in names for c in range(len(JOBS[k][0]())) for r in range(8)]
    if prev: todo = [t for t in todo if (t[1] == 0 and t[2] in (0, 1, 2, 4)) or (t[2] == 2 and t[1] in (3, 6, 8))]
    with Pool(4) as p: res = p.map(one, todo, chunksize=2)
    if prev:
        Z = 3; W = 1900; S = Image.new('RGBA', (W, 3000), (120, 160, 80, 255)); x = y = mh = 0; last = None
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
        for k in im: im[k].save(OUT + 'an_' + k + '_sheet.png')
        print(len(im), 'sheets')
