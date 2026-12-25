"""The city plan: streets, pavements, building plots, signs, lamps and everything else that has a place.
uv run --with shapely --with numpy --with pillow --with scipy --with mapbox_earcut python plan.py   -> ../data/city.json, ../tex/edge.png, plan.png
Metres. x east, y north, z up. (In the game: x, height, -y.)"""
import json, math, random, os, numpy as np
from shapely.geometry import LineString, Polygon, Point, MultiPolygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import prepare, contains_xy, affinity
import mapbox_earcut as earcut
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt
from placekit import KIT, WHERE
HERE = os.path.dirname(os.path.abspath(__file__)); R = random.Random(11); BAY, FL, GF, DEPTH = 3.0, 3.1, 3.8, 9.0
def fillet(P, closed=False, step=1.5):
    """a line through the points with rounded corners; each point is (x, y, radius)"""
    n = len(P); out = []
    for i in range(n):
        p = np.array(P[i][:2], float); r = P[i][2] if len(P[i]) > 2 else 0
        if (not closed and i in (0, n - 1)) or not r: out.append(tuple(p)); continue
        a, b = np.array(P[i - 1][:2], float) - p, np.array(P[(i + 1) % n][:2], float) - p; a /= np.linalg.norm(a); b /= np.linalg.norm(b); an = math.acos(np.clip(a @ b, -1, 1)); t = r / math.tan(an / 2); c = p + (a + b) / np.linalg.norm(a + b) * (r / math.sin(an / 2)); q0, q1 = p + a * t - c, p + b * t - c; a0, a1 = math.atan2(q0[1], q0[0]), math.atan2(q1[1], q1[0]); d = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi; k = max(3, int(abs(d) * r / step))
        out += [tuple(c + r * np.array([math.cos(a0 + d * j / k), math.sin(a0 + d * j / k)])) for j in range(k + 1)]
    return out + [out[0]] if closed else out
def even(line, step):
    L = LineString(line); n = max(1, round(L.length / step)); return [L.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)], L.length
# ---- streets: name, half width, pavement, points
LOOP = [(-330, -200, 45), (300, -200, 70), (300, 20, 26), (190, 20, 26), (190, 190, 34), (0, 190, 60), (-90, 90, 60), (-230, 90, 30), (-230, -40, 26), (-330, -40, 28)]
ST = [('loop', 6.6, 3.0, fillet(LOOP, True)), ('avenue', 7.6, 3.4, [(-262, -200), (205, -200)]),
      ('v1', 4.6, 3.0, [(-120, -270), (-120, 160)]), ('v2', 4.6, 3.0, [(40, -200), (40, 265)]), ('v3', 4.2, 2.6, [(190, 24), (190, -200)]), ('h1', 4.4, 2.8, [(-231, -40), (300, -40)]), ('h2', 4.0, 2.6, [(-92, 91), (190, 91)]),
      ('north', 6.6, 3.0, [(300, 0), (300, 90)]), ('west', 5.4, 3.0, [(-332, -120), (-395, -120)]), ('east', 5.4, 3.0, [(300, -90), (372, -90)]), ('south', 4.6, 3.0, [(40, -200), (40, -262)]), ('top', 4.6, 3.0, [(190, 188), (190, 255)]),
      ('a1', 2.3, .5, [(-330, -120), (-120, -120)]), ('a2', 2.2, .5, [(-30, -200), (-30, -40)]), ('a3', 2.3, .5, [(112, -200), (112, 91)]), ('a4', 2.3, .5, [(245, -200), (245, 20)]), ('a5', 2.2, .5, [(-120, 30), (40, 30)]), ('a6', 2.2, .5, [(-175, 90), (-175, -40)]), ('a7', 2.2, .5, [(40, 145), (190, 145)])]
def buf(q, w, cap=2): return LineString(q).buffer(w, cap_style=cap, join_style=1, quad_segs=12)
drive0 = unary_union([buf(q, h) for _, h, w, q in ST]); drive = drive0.buffer(5, quad_segs=6).buffer(-5, quad_segs=6)  # rounded kerbs at the corners
pave0 = unary_union([buf(q, h + w) for _, h, w, q in ST]); BB = box(-420, -300, 400, 290); blocks = [g for g in (BB.difference(pave0)).geoms if g.area > 60]
walk = pave0.buffer(.02).difference(drive)
names = {n: (h, w, LineString(q)) for n, h, w, q in ST}; LN = [(n, h, w, LineString(q)) for n, h, w, q in ST]
def cross_near(p, skip=(), pad=0):
    """distance past the edge of the nearest crossing street"""
    P = Point(p); return min((L.distance(P) - h - pad for n, h, w, L in LN if n not in skip and h > 3), default=99)
# ---- buildings along every edge of every block
B, W, SG, PR = [], [], [], []   # buildings, wall faces, signs, props
STY = [('win', 'win', 'small'), ('ribbon',), ('balcony', 'balcony', 'balcony2'), ('curtain',), ('win', 'small', 'blank'), ('balcony2', 'win'), ('ribbon', 'ribbon', 'win'), ('small', 'balcony')]; MODS = json.load(open(HERE + '/../data/bays.json'))
SHOPS = ['mart', 'izakaya', 'records', 'laundry', 'arcade', 'cafe', 'barber', 'books']
TINT = ['#d9d2c4', '#b9a48c', '#8d5a44', '#cfd3d2', '#a7aca9', '#7d7f86', '#e6dfcf', '#9b8f7e', '#6e4b3d', '#c3b7a2', '#b6c0c4', '#5d646b']
foot = []; upr = list(range(16)); R.shuffle(upr); brd = list(range(16, 32)); R.shuffle(brd); cnt = [0, 0]
def plot(p, d, nb, street, corner):
    """one building: p front corner, d direction along the street (the block is on its left)"""
    n = np.array([-d[1], d[0]]); w = nb * BAY; q = [p, p + d * w, p + d * w + n * DEPTH, p + n * DEPTH]; poly = Polygon(q)
    if poly.buffer(-.3).intersects(pave0): return None
    for f in foot:
        if f.intersects(poly) and f.intersection(poly).area > 1.2: return None
    alley = street[0] == 'a' and street != 'avenue'; big = street in ('avenue', 'loop'); nf = R.choice((3, 3, 4, 4, 5)) if alley else R.choice((5, 6, 7, 8, 9, 10)) if big else R.choice((4, 5, 6, 7, 8)); foot.append(poly); i = len(B)
    b = dict(o=[round(float(v), 3) for v in p], d=[round(float(v), 5) for v in d], nb=nb, nf=nf, wall=R.randrange(6), tint=R.choice(TINT), style=R.randrange(len(STY)), top=round(GF + nf * FL, 2), street=street); B.append(b); kind = R.randrange(8) if not alley or R.random() < .55 else -1
    def face(o, e, k, front):
        g = []
        for j in range(k):
            s = 'shop' if kind >= 0 else 'shutter'
            if (j == k - 1 and k > 2) or kind < 0 and R.random() < .4: s = R.choice(('door', 'shutter'))
            if not front and R.random() < .6: s = R.choice(('shutter', 'wall', 'door'))
            g.append(s)
        W.append(dict(b=i, o=[round(float(v), 3) for v in o], d=[round(float(v), 5) for v in e], nb=k, nf=nf, g=g, shop=kind, seed=R.randrange(1000), front=front)); return len(W) - 1
    fi = face(p, d, nb, True)
    if corner: face(p + d * w, n, 3, False)
    # signs: a board over the shop, upright ones on the edges, now and then a big one on the roof
    out = -n
    if kind >= 0 or R.random() < .35:
        k = min(nb, 3); bw = min(k * BAY - .4, 6.4); bh = min(bw / 4, 1.25); bw = bh * 4; c = p + d * (w / 2); s = brd[cnt[0] % 16]; cnt[0] += 1; SG.append(dict(b=i, t='board', s=s, c=[*(c + out * .33), 2.86 + bh / 2], d=[*d], w=bw, h=bh, e=R.choice((1.3, 1.8, 2.4))))
        if kind in (1, 2, 5, 7) and R.random() < .75: PR.append(['awning', *(p + d * .2 + out * 0), 0, *d, (min(nb, 4) - (1 if nb > 2 else 0)) * BAY - .4, R.randrange(4)])
    for q_ in range(R.choice((0, 1, 1)) if alley else R.choice((1, 1, 2, 2))):
        hh = R.choice((2.4, 3.2)) if alley else R.choice((3.2, 4.0, 5.2)); ww = hh / 4; z = R.uniform(4.3, 5.4) + q_ * 5.8; at = .45 if q_ % 2 == 0 else w - .45
        if z + hh > b['top'] + 1: continue
        s = upr[cnt[1] % 16]; cnt[1] += 1; c = p + d * at + out * (.30 + ww / 2); SG.append(dict(b=i, t='flag', s=s, c=[*c, z + hh / 2], d=[*out], w=ww, h=hh, e=R.choice((1.4, 2.0, 2.8))))
    if nf <= 6 and nb >= 3 and R.random() < .22: hw = min(w / 2 - .3, 5); c = p + d * (w / 2) + out * .05; SG.append(dict(b=i, t='roof', s=40 + R.randrange(4), c=[*c, b['top'] + 1.2 + hw / 2], d=[*d], w=hw * 2, h=hw, e=1.4))
    if R.random() < (.35 if alley else .42) and kind >= 0: PR.append(['vend', *(p + d * R.uniform(.4, max(.5, w - 2.4)) + out * .02), .15, *d, 0, R.randrange(3)])
    for q_ in range(R.choice((0, 0, 1, 2, 3)) if not alley else R.choice((1, 2, 3))):
        k = R.choice(('trashbag', 'trashbag', 'plastic_crate_01', 'plastic_crate_01', 'cardboard_box_01', 'utility_box_01', 'metal_trash_can')); a = R.uniform(.3, w - .3)
        for j in range(R.choice((1, 2, 3)) if k in ('trashbag', 'plastic_crate_01') else 1): c = p + d * min(a + j * .5, w - .1) + out * R.uniform(.25, .45); t = R.uniform(0, 6.283); PR.append([k, *c, .15, math.cos(t), math.sin(t), 0, 0])
    return poly
for g in blocks:
    g = g.simplify(.12); rings = [np.array(g.exterior.coords)[:-1]] + [np.array(r.coords)[:-1] for r in g.interiors]
    for ri, r in enumerate(rings):
        area = .5 * np.sum(r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1]); r = r[::-1] if (area < 0) == (ri == 0) else r  # block on the left
        n = len(r); d = np.roll(r, -1, 0) - r; L = np.hypot(*d.T); t = np.arctan2(d[:, 1], d[:, 0]); turn = [(t[i] - t[i - 1] + math.pi) % (2 * math.pi) - math.pi for i in range(n)]; cs = [i for i in range(n) if abs(turn[i]) > .6]
        if not cs: cs = [0]
        for a, c0 in enumerate(cs):
            c1 = cs[(a + 1) % len(cs)]; idx = [c0]
            while True:
                j = (idx[-1] + 1) % n; idx.append(j)
                if j == c1: break
            P = [r[i] for i in idx]; M = LineString(P)
            mid = M.interpolate(.5, normalized=True)
            if min(abs(mid.x + 420), abs(mid.x - 400), abs(mid.y + 300), abs(mid.y - 290)) < 1: continue  # the edge of the map
            # which street is this edge on?
            nm = min(LN, key=lambda q: abs(q[3].distance(mid) - q[1] - q[2]) + (0 if q[3].distance(mid) < q[1] + q[2] + 2 else 50))[0]
            s = DEPTH + .05 if turn[c0] > .6 else .3; end = M.length; convex = turn[c1] > .6
            while end - s > 5.6:
                left = end - s; nb = R.choice((2, 3, 3, 4, 5) if nm[0] != 'a' or nm == 'avenue' else (2, 3, 3)); nb = int(left // BAY) if left < nb * BAY + 6 else nb; last = left < nb * BAY + 5.9 ; nb = min(nb, 6)
                if nb < 1: break
                s0 = end - nb * BAY if last and convex else s; p, q = np.array(M.interpolate(s0).coords[0]), np.array(M.interpolate(s0 + nb * BAY).coords[0]); e = (q - p) / np.linalg.norm(q - p); nn = np.array([-e[1], e[0]]); arc = [np.array(M.interpolate(s0 + nb * BAY * k / 8).coords[0]) for k in range(9)]; push = max(0, max((x - p) @ nn for x in arc)); ok = None
                for k in (0, .4, 1): 
                    ok = plot(p + nn * (push + k * 1.0 + (R.choice((0, 0, .3, .8)) if not last else 0)), e, nb, nm, last and convex)
                    if ok is not None: break
                if ok is None and nb > 2: nb = 2; plot(p + nn * push, e, 2, nm, False)
                s = s0 + nb * BAY + R.choice((.12, .2, .3, .3, 1.4))
                if last: break
print('buildings', len(B), 'walls', len(W), 'signs', len(SG), 'bays', sum(w['nb'] * (w['nf'] + 1) for w in W))
# ---- lamps, poles, wires, rails, crossings
POLE, WIRE, RAIL, LAMP, MARK, ZEB, SIGNAL, POST = [], [], [], [], [], [], [], []
def along(L, s): p = np.array(L.interpolate(s).coords[0]); q = np.array(L.interpolate(min(s + .5, L.length)).coords[0]); o = np.array(L.interpolate(max(0, s - .5)).coords[0]); d = (q - o) / np.linalg.norm(q - o); return p, d
for n, h, w, L in LN:
    if n == 'avenue': continue
    al = h < 3; H = 7.6 if False else h
    for sd in ((1, -1) if not al else (1,)):
        last = None; s = 6 if sd > 0 else 19
        while s < L.length - 3:
            p, d = along(L, s); k = np.array([-d[1], d[0]]) * sd; ed = h
            if n == 'loop' and names['avenue'][2].distance(Point(p)) < .3: ed = 7.6
            c = p + k * (ed + (.55 if not al else .15)); ok = drive.distance(Point(c)) > (.35 if not al else -1) and all(q[3].distance(Point(c)) > q[1] + (1.8 if q[1] > 3 else .4) for q in LN if q[0] not in (n, 'avenue' if n == 'loop' else n))
            if ok:
                POLE.append([*c, *(-k), 1 if not al else 2]); LAMP.append([*(c - k * (1.9 if not al else .7)), 7.4 if not al else 5.0, 1 if not al else .35]); 
                if last is not None and np.hypot(*(np.array(last[:2]) - c)) < 44: WIRE.append([len(POLE) - 2, len(POLE) - 1])
                last = c.tolist(); s += 27 if not al else 24
            else: s += 3
# wires over to the buildings and across the street
for i in range(150):
    a = R.choice(POLE); q = np.array(a[:2]) - np.array(a[2:4]) * R.uniform(2.3, 2.6) + np.array([-a[3], a[2]]) * R.uniform(-8, 8); WIRE.append([POLE.index(a), [*q, R.uniform(4.6, 9)]])
for i in range(70):
    a = R.choice([p for p in POLE if p[4] == 1]); q = np.array(a[:2]) + np.array(a[2:4]) * (R.choice((11, 12, 13.5))) + np.array([-a[3], a[2]]) * R.uniform(-6, 6)
    if pave0.contains(Point(q)) and drive.distance(Point(q)) > 1: WIRE.append([POLE.index(a), [*q, R.uniform(6.4, 9)]])
rings = [LineString(r.coords) for g in (drive.geoms if drive.geom_type == 'MultiPolygon' else [drive]) for r in [g.exterior, *g.interiors]]
for r in rings:
    off = r; n = int(r.length / 2.0); run = []
    for i in range(n + 1):
        p, d = along(r, min(i * 2.0, r.length)); k = np.array([-d[1], d[0]]); c = p + k * .30
        if drive.contains(Point(c)): c = p - k * .30
        near = sorted((q[3].distance(Point(c)) - q[1], q[0]) for q in LN); st = near[0][1]; ok = walk.contains(Point(c)) and not any(e < 5.2 and nm != st and not {nm, st} == {'loop', 'avenue'} for e, nm in near[1:]) and names[st][0] > 3
        if ok: run.append([round(float(v), 2) for v in c])
        if (not ok or i == n) and run:
            if len(run) > 3: RAIL.append(run)
            run = []
        elif ok and len(run) > 26 and R.random() < .12: RAIL.append(run); run = []
# road paint: lane lines, edge lines, crossings with stop lines and signals
def strip(L, a, b, off, w, dash=0, on=0):
    s = a
    while s < b:
        e = min(b, s + (on if dash else 6)); k = max(1, int((e - s) / 1.5))
        for j in range(k):
            p, d = along(L, s + (e - s) * j / k); q, f = along(L, s + (e - s) * (j + 1) / k); m, g = np.array([-d[1], d[0]]), np.array([-f[1], f[0]])
            if not any(nm not in SELF and x[2].distance(Point(p + m * off)) < x[0] + 1.2 for nm, x in names.items()): MARK.append([*(p + m * (off - w)), *(p + m * (off + w)), *(q + g * (off + w)), *(q + g * (off - w))])
        s = e + (dash - on if dash else 0)
for n, h, w, L in LN:
    SELF = {n, 'loop', 'avenue'} if n in ('loop', 'avenue') else {n}
    if n == 'avenue': [strip(L, 0, L.length, o, .06, 10, 5) for o in (-3.45, 3.45)]; [strip(L, 0, L.length, o, .06) for o in (-7.1, 7.1, -.14, .14)]
    elif n == 'loop':
        av = names['avenue'][2]; s = 0; N = int(L.length / 5)
        for i in range(N):
            a = i * L.length / N; p, _ = along(L, a)
            if av.distance(Point(p)) < .5: continue
            for o in (-6.1, 6.1): strip(L, a, a + L.length / N, o, .06)
            if i % 2: strip(L, a, a + L.length / N, -3.1, .055); strip(L, a, a + L.length / N, 3.1, .055)
            strip(L, a, a + L.length / N, 0, .06)
    elif h > 3: strip(L, 0, L.length, 0, .055, 9, 4); [strip(L, 0, L.length, o, .055) for o in (-h + .45, h - .45)]
XN = [('loop', 'v1'), ('loop', 'v2'), ('loop', 'h1'), ('loop', 'v3'), ('loop', 'h2'), ('v1', 'h1'), ('v2', 'h1'), ('v2', 'h2'), ('v3', 'h1')]; done = []
for a, b in XN:
    ha, _, La = names[a]; hb, _, Lb = names[b]; I = La.intersection(Lb); I = [I] if I.geom_type == 'Point' else [g for g in getattr(I, 'geoms', []) if g.geom_type == 'Point']
    if not I and La.distance(Lb) < 2: from shapely.ops import nearest_points; I = [nearest_points(La, Lb)[0]]
    for q in I:
        if any(math.dist(q.coords[0], o) < 14 for o in done): continue
        done.append(q.coords[0])
        for (n, h, L), ho in (((a, ha, La), hb), ((b, hb, Lb), ha)):
            if abs(q.y + 200) < 3 and n == 'loop': h = 7.6
            if abs(q.y + 200) < 3 and n != 'loop': ho = 7.6
            s0 = L.project(q)
            for sg in (-1, 1):
                s = s0 + sg * (ho + 3.6)
                if L.is_ring: s %= L.length
                if not 3 < s < L.length - 3: continue
                p, d = along(L, s); m = np.array([-d[1], d[0]])
                if pave0.boundary.distance(Point(p)) < h: continue
                for o in np.arange(-h + .5, h - .3, .92): c = p + m * o; ZEB.append([*(c - d * 1.6 - m * .23), *(c - d * 1.6 + m * .23), *(c + d * 1.6 + m * .23), *(c + d * 1.6 - m * .23)])
                e = p + d * sg * 2.6; o0, o1 = (0, h - .4) if sg < 0 else (-h + .4, 0); o0, o1 = (-o1, -o0); ZEB.append([*(e + m * o0 - d * .2), *(e + m * o0 + d * .2), *(e + m * o1 + d * .2), *(e + m * o1 - d * .2)])
                if h > 4.3: k = m * (-sg); c = np.array(q.coords[0]) - d * sg * (ho + 1.0) * (-1) ; c = p + k * (h + .75) ; SIGNAL.append([*c, *(-k), *(d * sg), h])
# race things: line, start, side streets closed off
LL = names['loop'][2]; pts, LEN = even(list(LL.coords), 2.0); pts = pts[:-1]; s0 = LL.project(Point(-215, -200)); i0 = int(s0 / LEN * len(pts)); pts = pts[i0:] + pts[:i0]
CLOSE = []
for n, h, w, L in LN:
    if n in ('loop', 'avenue'): continue
    for q in (L.intersection(LL.buffer(.1)),):
        for g in ([q] if not hasattr(q, 'geoms') else q.geoms):
            if g.is_empty: continue
            s0 = L.project(g.centroid)
            for sg in (-1, 1):
                hh = 7.6 if abs(g.centroid.y + 200) < 4 else 6.6
                for t in np.arange(hh - 1, hh + 14, .5):
                    s = s0 + sg * t
                    if not 0 < s < L.length: break
                    p, d = along(L, s)
                    if LL.distance(Point(p)) > hh + 3.2: CLOSE.append([*p, *d, h, sg]); break
# where the raised roads run, and their columns
DECK = [dict(x=300, y0=-420, y1=420, half=5.4, z=9.0, col=[]), dict(x=-120, y0=-420, y1=420, half=4.7, z=9.0, col=[])]
for k in DECK:
    st = 7.7 if k['x'] == 300 else 5.7
    for y in range(-396, 400, 24):
        P = [Point(k['x'] + e * st, y) for e in (-1, 1)]
        if all(not drive.buffer(.5).contains(p) for p in P): k['col'].append([y, st])
        else:
            for dy in (6, -6, 10, -10):
                P = [Point(k['x'] + e * st, y + dy) for e in (-1, 1)]
                if all(not drive.buffer(.5).contains(p) for p in P): k['col'].append([y + dy, st]); break
# nothing may stand under or inside the raised roads
def clear(q, z): return all(not (abs(q[0] - k['x']) < k['half'] + .5 and z > k['z'] - 2.2) for k in DECK)
gone = {i for i, b in enumerate(B) for k in DECK if Polygon(foot[i]).intersects(box(k['x'] - k['half'] - .4, k['y0'], k['x'] + k['half'] + .4, k['y1']))}
for i in gone: B[i]['nf'] = 1; B[i]['top'] = round(GF + FL, 2)
for w in W:
    if w['b'] in gone: w['nf'] = 1
SG[:] = [s for s in SG if not (s['b'] in gone and s['t'] != 'board') and clear(s['c'], s['c'][2] + s['h'] / 2)]
for l in LAMP:
    if not clear(l, 9): l[2] = 6.2; l[3] = .8
# ---- the garage, the shops and the bank: these houses get a real room behind the ground floor, modelled in places.py
PLACE = []; ways, rooms, inside, holes = [], [], [], []
for kind, i in WHERE:
    k = KIT[kind]; b = B[i]; p, d = np.array(b['o']), np.array(b['d']); n = np.array([-d[1], d[0]]); assert b['nb'] * BAY == k['w'], (kind, i, b['nb']); b['place'] = kind; q = lambda x, y: tuple(p + d * x + n * y); rect = lambda x0, y0, x1, y1: Polygon([q(x0, y0), q(x1, y0), q(x1, y1), q(x0, y1)])
    PLACE.append(dict(kind=kind, b=i, o=[float(v) for v in p], d=[float(v) for v in d], w=k['w'], depth=k['depth'])); room = rect(.2, .1, k['w'] - .2, k['depth'] - .2)
    if k['door']: x0, x1, _ = k['door']; rooms.append(unary_union([room.difference(rect(0, 0, k['w'], .4)), rect(x0 + .1, -1, x1 - .1, .6)]).difference(unary_union([rect(*r) for r in k['solid']])))
    if k.get('drive'):
        x0, x1, _ = k['door']; far = max(.5, min(t for t in np.arange(.5, 9, .1) if drive.contains(Point(q((x0 + x1) / 2, -t))))); ways.append(unary_union([rect(x0 - .3, -far - .4, x1 + .3, .35), Polygon([q(x0 - .3, -far + 1.2), q(x1 + .3, -far + 1.2), q(x1 + 1.3, -far - .3), q(x0 - 1.3, -far - .3)])])); inside.append(rect(*k['road'])); PLACE[-1]['curb'] = round(float(far), 2)
    front = rect(-.3, -8, k['w'] + .3, .2); door = rect((k['door'] or [k['w'] / 2 - 2, k['w'] / 2 + 2])[0] - .6, -8, (k['door'] or [0, k['w'] / 2 + 2])[1] + .6, .2); assert not any(door.contains(Point(a[:2])) for a in POLE) or not k.get('drive'), (kind, i)
    SG[:] = [s for s in SG if not (s['b'] == i and (s['t'] == 'board' or s['t'] == 'flag' and s['c'][2] - s['h'] / 2 < 4.6))]; PR[:] = [r for r in PR if not front.contains(Point(r[1:3]))]
    if k.get('drive'):
        z = ways[-1].buffer(.7); RAIL[:] = [run for r in RAIL for run in (lambda c: [c[a:b] for a, b in zip([0] + [j + 1 for j, v in enumerate(c) if z.contains(Point(v))], [j for j, v in enumerate(c) if z.contains(Point(v))] + [len(c)]) if b - a > 1])(r)]
    elif k['door']:
        z = rect(k['door'][0] - .4, -9, k['door'][1] + .4, 0); RAIL[:] = [run for r in RAIL for run in (lambda c: [c[a:b] for a, b in zip([0] + [j + 1 for j, v in enumerate(c) if z.contains(Point(v))], [j for j, v in enumerate(c) if z.contains(Point(v))] + [len(c)]) if b - a > 1])(r)]
ways, rooms, inside = unary_union(ways), unary_union(rooms), unary_union(inside)
# ---- what is in every bay of every wall: which front, which room behind it, how bright, and where its light is stored
import base64
MI = {n: i for i, n in enumerate(MODS)}; Q = random.Random(23); CELL = []; LM = 2048; corner = {}
for w in W:
    if not w['front']: corner[w['b']] = 1
for w in W: w['px'] = 3
for i, b in enumerate(B):
    p, d = np.array(b['o']), np.array(b['d']); n = np.array([-d[1], d[0]]); ww = b['nb'] * BAY
    for o, e, k, skip in ((p + n * DEPTH, -n, 3, 0), (p + d * ww, n, 3, i in corner), (p + d * ww + n * DEPTH, -d, b['nb'], 0)):
        if not skip: W.append(dict(b=i, o=[float(v) for v in o], d=[float(v) for v in e], nb=k, nf=b['nf'], g=None, shop=-1, seed=0, front=False, px=1))
for w in W:
    b = B[w['b']]; w['s'] = len(CELL) // 4; st = STY[b['style']]; office = b['style'] in (1, 3, 6); lit = Q.choice((.18, .3, .45, .6)) if w['g'] else .22
    for f in range(w['nf'] + 1):
        row = Q.random() < lit * 1.1; rk = Q.choice((9, 12)) if office else 8
        for j in range(w['nb']):
            if f == 0:
                g = w['g'][j] if w['g'] else 'back'; k = {'shop': SHOPS[max(0, w['shop'])], 'shutter': Q.choice(('shutter', 'shutter2')), 'door': 'door', 'wall': 'wall', 'back': Q.choice(('wall', 'wall', 'shutter'))}[g]; rm, br = (w['shop'], Q.uniform(.75, 1)) if g == 'shop' else (12, .55) if g == 'door' else (0, 0)
            elif not w['g']: k = Q.choice(('side', 'side', 'blank', 'small')) if w['nb'] == 3 else Q.choice(('small', 'win', 'side')); on = Q.random() < .16; rm, br = Q.choice((8, 10, 11, 13)), Q.uniform(.25, .7) if on else 0
            else:
                k = st[(j + (1 if len(st) > 2 and Q.random() < .1 else 0)) % len(st)]; on = row and Q.random() < .85 if office else Q.random() < lit; rm = rk if office and Q.random() < .8 else Q.choice((8, 10, 10, 11, 13, 14, 15)); br = Q.uniform(.35, 1) if on else 0
            CELL += [MI[k], rm, int(br * 255), Q.randrange(256)]
o = sorted(W, key=lambda w: -(round((B[w['b']]['top'] + .8) * w['px']) + 2)); x = y = hh = 0
for w in o:
    h, ww = round((B[w['b']]['top'] + .8) * w['px']) + 2, w['nb'] * 3 * w['px'] + 2
    if x + ww > LM: x = 0; y += hh; hh = 0
    w['lm'] = [x, y, ww, h]; x += ww; hh = max(hh, h)
LMH = y + hh; ROOF = []
for i, b in enumerate(B):
    if i in gone: continue
    p, d = np.array(b['o']), np.array(b['d']); n = np.array([-d[1], d[0]]); ww = b['nb'] * BAY
    if Q.random() < .55 and ww > 5: ROOF.append([0, *(p + d * Q.uniform(1.6, ww - 1.6) + n * Q.uniform(3, 6.5)), b['top'], *d, i])
    if Q.random() < .5 and ww > 5: ROOF.append([1, *(p + d * Q.uniform(1.4, ww - 1.4) + n * Q.uniform(3, 7)), b['top'], *d, i])
    for _ in range(Q.choice((0, 1, 2, 3))): ROOF.append([2, *(p + d * Q.uniform(.6, ww - .6) + n * Q.uniform(.8, 6)), b['top'], *d, i])
    if Q.random() < .3: ROOF.append([3, *(p + d * Q.uniform(.6, ww - .6) + n * Q.uniform(.6, 2)), b['top'], *d, i])
print('bays with sides', len(CELL) // 4, 'lightmap', LM, LMH, 'roof things', len(ROOF))
dead = [('north', 82), ('west', 55), ('east', 64), ('south', 54), ('top', 60), ('v1', 3), ('v1', 427), ('v2', 458)]; END = []
for n, s in dead: p, d = along(names[n][2], min(s, names[n][2].length - 2)); END.append([*p, *d, names[n][0]])
# ---- triangles for the ground
def tri(g):
    V, T = [], []
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.geom_type != 'Polygon' or p.area < .02: continue
        rs = [np.array(r.coords)[:-1] for r in [p.exterior, *p.interiors]]; v = np.concatenate(rs); e = np.cumsum([len(r) for r in rs]).astype(np.uint32); t = earcut.triangulate_float64(v, e); T += (np.array(t).reshape(-1, 3) + len(V)).tolist(); V += v.tolist()
    return V, T
def cells(g, s=40):
    """cut into squares so that far away pieces can be skipped"""
    x0, y0, x1, y1 = g.bounds; out = []
    for x in np.arange(math.floor(x0 / s) * s, x1, s):
        for y in np.arange(math.floor(y0 / s) * s, y1, s):
            q = g.intersection(box(x, y, x + s, y + s))
            if q.area > .05: out.append(q)
    return out
road_, walk_ = drive.union(ways), walk.difference(ways); rings = [LineString(r.coords) for g in (road_.geoms if road_.geom_type == 'MultiPolygon' else [road_]) for r in [g.exterior, *g.interiors]]; doors = unary_union([Polygon([np.array(P['o']) + np.array(P['d']) * x + np.array([-P['d'][1], P['d'][0]]) * y for x, y in ((0, -.02), (P['w'], -.02), (P['w'], 3), (0, 3))]) for P in PLACE if KIT[P['kind']].get('drive')])
rings = [q for r in rings for c in [r.difference(doors)] for q in (c.geoms if hasattr(c, 'geoms') else [c]) if q.length > .2]
rd = [tri(q) for q in cells(road_.simplify(.03), 80)]; wk = [tri(q) for q in cells(walk_.simplify(.03), 80)]
def flat2(L): V, T = [], []; [(T.extend([[i + len(V) for i in t] for t in q[1]]), V.extend(q[0])) for q in L]; return V, T
KERB = [[[round(float(a), 2), round(float(b), 2)] for a, b in r.simplify(.03).coords] for r in rings]
# distance to the edge of the road, for the car to feel the kerb. one picture for the whole city and one for the race
RES = .5; X0, Y0, NX, NY = -420, -300, 1640, 1180
def field(g):
    k = 2; im = Image.new('L', (NX * k, NY * k)); dr = ImageDraw.Draw(im); sc = lambda c: [((x - X0) / RES * k, (y - Y0) / RES * k) for x, y in c]
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        dr.polygon(sc(p.exterior.coords), fill=255); [dr.polygon(sc(h.coords), fill=0) for h in p.interiors]
    a = np.array(im) > 127; d = (edt(a) - edt(~a)) * RES / k; d = d.reshape(NY, k, NX, k).mean((1, 3)); return np.clip(d * 16 + 128, 0, 255).astype(np.uint8)
ends = unary_union([LineString([np.array(e[:2]) - np.array([-e[3], e[2]]) * 12, np.array(e[:2]) + np.array([-e[3], e[2]]) * 12]).buffer(.6) for e in END]); posts = unary_union([Point(k['x'] + e * st, y).buffer(.95) for k in DECK for y, st in k['col'] for e in (-1, 1)])
free = drive.difference(ends); race = unary_union([buf(ST[0][3], 6.6), buf(ST[1][3], 7.6)]).buffer(2).buffer(-2)
for c in CLOSE: pass
wide = race.union(drive.intersection(LL.buffer(9.6)))
vend = [Polygon([np.array(r[1:3]) + np.array(r[4:6]) * x + np.array([r[5], -r[4]]) * y for x, y in ((0, 0), (2.1, 0), (2.1, .85), (0, .85))]) for r in PR if r[0] == 'vend']
afoot = unary_union([drive.buffer(.02), pave0]).difference(unary_union([*vend, *[Point(k['x'] + e * st, y).buffer(.8) for k in DECK for y, st in k['col'] for e in (-1, 1)]])).difference(unary_union([Polygon(f) for f in foot]).buffer(.05)).union(rooms); free = free.union(ways).union(inside)
im = Image.merge('RGB', [Image.fromarray(field(free)), Image.fromarray(field(wide)), Image.fromarray(field(afoot))]); im.save(HERE + '/../tex/edge.png', optimize=True)
rr = lambda v: round(float(v), 3)
def tidy(o): return [tidy(x) for x in o] if isinstance(o, (list, tuple)) else {k: tidy(v) for k, v in o.items()} if isinstance(o, dict) else rr(o) if isinstance(o, (float, np.floating)) else o
rv, rt = flat2(rd); wv, wt = flat2(wk)
city = dict(box=[X0, Y0, NX * RES, NY * RES], mods=MODS, styles=STY, shops=SHOPS, buildings=B, walls=W, signs=SG, props=PR, poles=POLE, wires=WIRE, lamps=LAMP, rails=RAIL, marks=MARK, zebra=ZEB, signals=SIGNAL, kerb=KERB, roof=ROOF, lm=[LM, LMH], cells=base64.b64encode(bytes(CELL)).decode(), road=[rv, rt], walk=[wv, wt], deck=DECK, close=CLOSE, ends=END, loop=[list(p) for p in pts], loopLen=LEN, half=6.6, avenue=[-262, 205, -200, 7.6], streets=[[n, h, [list(p) for p in q]] for n, h, w, q in ST], places=PLACE)
json.dump(tidy(city), open(HERE + '/../data/city.json', 'w'), separators=(',', ':'), ensure_ascii=False); print('loop', round(LEN), 'm', 'lamps', len(LAMP), 'rails', len(RAIL), 'marks', len(MARK), 'zebra', len(ZEB), 'signals', len(SIGNAL), 'close', len(CLOSE), 'in the way of a deck', len(gone), 'tris', len(rt), len(wt), 'KB', os.path.getsize(HERE + '/../data/city.json') // 1024)
# a picture of the plan to check
K = 2.2; im = Image.new('RGB', (int(820 * K), int(590 * K)), '#10131a'); dr = ImageDraw.Draw(im); s = lambda c: [((x + 420) * K, (290 - y) * K) for x, y in c]
for p in (walk.geoms if hasattr(walk, 'geoms') else [walk]): dr.polygon(s(p.exterior.coords), fill='#3a3f4a'); [dr.polygon(s(h.coords), fill='#10131a') for h in p.interiors]
for p in (drive.geoms if hasattr(drive, 'geoms') else [drive]): dr.polygon(s(p.exterior.coords), fill='#22252c'); [dr.polygon(s(h.coords), fill='#3a3f4a') for h in p.interiors]
for p in (walk.geoms if hasattr(walk, 'geoms') else [walk]): dr.polygon(s(p.exterior.coords), fill='#3a3f4a') if p.area < 0 else None
for i, f in enumerate(foot): dr.polygon(s(f.exterior.coords), fill=B[i]['tint'] if i not in gone else '#ff00ff', outline='#000')
for w in W:
    if not w['front']: a = np.array(w['o']); b = a + np.array(w['d']) * w['nb'] * 3; dr.line(s([a, b]), fill='#ff5a36', width=4)
for m in MARK + ZEB: dr.polygon(s(np.array(m).reshape(-1, 2)), fill='#cfcfc8')
for r in RAIL: dr.line(s(r), fill='#7fd0ff', width=1)
for l in LAMP: x, y = s([l[:2]])[0]; dr.ellipse((x - 3, y - 3, x + 3, y + 3), fill='#ffc060')
for g in SIGNAL: x, y = s([g[:2]])[0]; dr.ellipse((x - 3, y - 3, x + 3, y + 3), fill='#30e0a0')
for c in CLOSE: a = np.array(c[:2]); k = np.array([-c[3], c[2]]) * c[4]; dr.line(s([a - k, a + k]), fill='#ff3030', width=4)
for c in END: a = np.array(c[:2]); k = np.array([-c[3], c[2]]) * c[4]; dr.line(s([a - k, a + k]), fill='#ff30ff', width=4)
for k in DECK: dr.rectangle((*s([(k['x'] - k['half'], k['y1'])])[0], *s([(k['x'] + k['half'], k['y0'])])[0]), outline='#ffd23c'); [dr.ellipse((*s([(k['x'] + e * st - 1, y + 1)])[0], *s([(k['x'] + e * st + 1, y - 1)])[0]), fill='#ffd23c') for y, st in k['col'] for e in (-1, 1)]
for P in PLACE: p, d = np.array(P['o']), np.array(P['d']); n = np.array([-d[1], d[0]]); dr.polygon(s([p, p + d * P['w'], p + d * P['w'] + n * P['depth'], p + n * P['depth']]), fill='#30ff90'); dr.text(s([p + n * 5])[0], P['kind'], fill='#000')
im.save(HERE + '/plan.png'); print(len(PLACE), 'places')
