# Fifth part of the kit, run by build_city.py after houses.py: what hangs on the walls and under the roof of your garage.
# The room is 40 x 24 m with a post every seven metres, so the long walls have five panels each, at x = -14, -7, 0, 7 and 14.
h = House('gar_walls', 24, 40, 7.2, 5); north, south, door, back = Wall(h, 'R', (-20, 20, 11.95, 13)), Wall(h, 'L', (-20, 20, -13, -11.95)), Wall(h, 'B', (19.88, 21, -12, 12)), Wall(h, 'F', (-21, -19.9, -12, 12))
for W in (north, south):
    for k in (-14, -7, 0, 7, 14): W.quad(k - 3.24, k + 3.24, 1.42, 5.68, .02, 'TB', 1)
    for k in (-18.9, 18.9): W.quad(k - 1.1, k + 1.1, 1.42, 5.68, .02, 'TB', 1)
    W.quad(-20, 20, 6.24, 7.0, .02, 'CM', 1); W.box(-20, 20, 1.3, 1.44, 0, .16, 'K', 1)
    h.tube(W.P(-20, 6.35, 1.6), W.P(20, 6.35, 1.6), .3, 'CH', 10, 1) # air duct
    for k in range(-18, 19, 4): p, q = W.P(k, 6.35, 1.6), W.P(k + .12, 6.35, 1.6); h.tube(p, q, .34, 'CD', 10, 1); a = W.P(k + 2, 5.95, 1.6); h.box(a[0] - .35, a[0] + .35, a[1] - .16, a[1] + .16, a[2] - .02, a[2] + .14, 'K', 1)
    n = 0
    for k in (-14, -7, 0, 7, 14): # small flags under the yellow beam
        for i in range(9): u = k - 2.9 + i * .725; z = 5.42 - .2 * math.sin(pi * (i + .5) / 9); h.face([W.P(u - .24, z, .3), W.P(u, z - .5, .34), W.P(u + .24, z, .3)], ('eP', 'eY', 'eC', 'R', 'W')[n % 5], 1); n += 1
def lampson(W, u, z, w): # two lights on arms over a picture
    for q in (-w * .28, w * .28): W.box(u + q - .03, u + q + .03, z, z + .06, 0, .62, 'K', 1).box(u + q - .26, u + q + .26, z - .1, z + .05, .5, .72, 'K', 1).quad(u + q - .22, u + q + .22, z - .11, z - .1, .73, 'eW', 1); h.face([W.P(u + q - .22, z - .11, .52), W.P(u + q + .22, z - .11, .52), W.P(u + q + .22, z - .11, .7), W.P(u + q - .22, z - .11, .7)], 'eW', 1)
def art_(W, u, n, w=4.6): W.board(n, u, 2.05, w, w / 2, .12, 'K', 1).frame(u - w / 2 - .16, u + w / 2 + .16, 1.89, 2.05 + w / 2 + .16, .1, .2, 'Y', 1); lampson(W, u, 2.05 + w / 2 + .42, w)
def windows(W, u):
    for q in (-1.5, 1.5): W.win(u + q, 2.0, 2.2, 2.7, 1 if q < 0 else 0, 'K', 2, True, 1, .12); [W.box(u + q - 1.1, u + q + 1.1, z, z + .07, 0, .09, 'K', 1) for z in (2.9, 3.8)]
def tyre(W, u, z, c, o=.1): h.tube(W.P(u, z, o), W.P(u, z, o + .3), .42, 'TY', 14, 1); h.tube(W.P(u, z, o + .3), W.P(u, z, o + .33), .27, c, 12, 1); h.tube(W.P(u, z, o + .33), W.P(u, z, o + .37), .08, 'K', 8, 1); [h.box(*sorted((W.P(u - .02 + math.cos(a) * .15, z, o)[0], W.P(u + .02 + math.cos(a) * .15, z, o)[0])), *sorted((W.P(0, 0, o + .33)[1], W.P(0, 0, o + .35)[1])), z + math.sin(a) * .15 - .045, z + math.sin(a) * .15 + .045, 'K', 1) for a in (.3, 1.56, 2.8, 4.0, 5.3)]
def rack(W, u):
    for z in (2.0, 3.35, 4.62): W.box(u - 2.9, u + 2.9, z - .1, z - .02, 0, .42, 'R', 1, True)
    for q in (-2.9, 0, 2.9): W.box(u + q - .05, u + q + .05, 1.5, 4.9, .0, .1, 'K', 1)
    for j, z in enumerate((2.42, 3.77)):
        for i in range(6): tyre(W, u - 2.4 + i * .96, z, ('CH', 'Y', 'R', 'W', 'eP', 'T')[(i * 2 + j * 3) % 6])
def shelf_(W, u): # helmets, oil, boxes
    R = h.R
    for z in (1.75, 2.75, 3.75): W.box(u - 2.8, u + 2.8, z - .08, z, 0, .55, 'WD', 1, True)
    for q in (-2.8, -.93, .93, 2.8): W.box(u + q - .05, u + q + .05, 1.45, 4.6, 0, .55, 'K', 1)
    for i in range(3): p = W.P(u - 2.25 + i * .6, 2.75, .3); h.ball(p[0], p[1], p[2] + .24, .23, ('R', 'W', 'Y')[i], (1, 1, .95), 10, 1); q = W.P(u - 2.25 + i * .6, 2.93, .5); h.box(q[0] - .15, q[0] + .15, q[1] - .05, q[1] + .05, q[2], q[2] + .12, 'K', 1)
    for z, us in ((1.75, (-2.4, -2.05, -1.7, -1.35, -.5, .1, .6, 1.4, 1.9, 2.4)), (2.75, (-.5, -.1, .3, .7, 1.4, 1.75, 2.1, 2.45)), (3.75, (-2.3, -1.6, -.4, .3, 1.5, 2.2))):
        for i, q in enumerate(us):
            if (i + int(z)) % 3: W.box(u + q - .14, u + q + .14, z, z + .34, .1, .42, R.choice(('R', 'B', 'Y', 'O', 'G', 'T')), 1).quad(u + q - .1, u + q + .1, z + .08, z + .22, .43, 'W', 1)
            else: W.box(u + q - .26, u + q + .26, z, z + .42, .06, .5, 'WL', 1)
def uprights(W, u, a, b): [W.board('v%d' % n, u + q, 1.75, .82, 3.28, .16, 'K', 1) for q, n in ((-2.4, a), (2.4, b))]; [W.board('p%d' % i, u - .72 + (i % 2) * 1.44, 1.8 + (i // 2) * 1.72, 1.08, 1.6, .05, 'W', 1) for i in range(4)]
art_(north, -14, 'a0'); windows(north, -7); rack(north, 0); art_(north, 7, 'a1'); north.board('h3', 14, 3.75, 4.6, 1.15, .16, 'K', 1); lampson(north, 14, 5.2, 4.6)
# facing the other way, u runs against x
art_(south, 14, 'a2'); shelf_(south, 7); windows(south, 0); rack(south, -7); uprights(south, -14, 4, 9)
for W, u, n in ((door, -8.4, 'b0'), (door, 8.4, 'b1')): W.board(n, u, 2.0, 3.6, 2.7, .1, 'K', 1).frame(u - 1.95, u + 1.95, 1.85, 4.85, .1, .18, 'Y', 1); lampson(W, u, 5.2, 3.6)
for u, n in ((-8.4, 'h0'), (8.4, 'h5')): back.board(n, u, 4.45, 4.4, 1.1, .16, 'K', 1)
h.done()
for n in ('gar_walls_lo', 'gar_walls_far'): bpy.data.objects.remove(bpy.data.objects[n]); OUT[:] = [q for q in OUT if q[0] != n] # it is only ever seen from inside
# The multi-storey car park, one part per floor. x east, y north, middle of the building at 0,0: floors reach 35 m east and west, 26 m north,
# and 34 m south, where the ramps climb between x = -26 and 10 behind a tall back wall.
SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', 'P': 'abgfe'}
def paint(h, x0, x1, y0, y1, c, lv=3, z=.03): h.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], c, lv)
def glyph(face, ch, w, t, c): # a painted letter made of bars. face(u0, u1, v0, v1, c), w wide and twice as high
    H = 2 * w
    for s in SEG[ch]: face(*{'a': (0, w, H - t, H), 'g': (0, w, w - t / 2, w + t / 2), 'd': (0, w, 0, t), 'f': (0, t, w, H), 'b': (w - t, w, w, H), 'e': (0, t, 0, w), 'c': (w - t, w, 0, w)}[s], c)
def arrow(h, x, y, a, c='PT', s=1): # points along angle a
    q = lambda u, v: (x + s * (u * math.cos(a) - v * math.sin(a)), y + s * (u * math.sin(a) + v * math.cos(a)), .032); h.face([q(-1.8, -.14), q(.5, -.14), q(.5, .14), q(-1.8, .14)], c, 3); h.face([q(.5, -.55), q(1.8, 0), q(.5, .55)], c, 3)
def bays(h, xs, y0, y1, c='PT', close=None):
    for x in xs: paint(h, x - .06, x + .06, y0, y1, c, 1); paint(h, x - .09, x + .09, y0, y1, c, 2)
    if close is not None: paint(h, xs[0], xs[-1], close - .06, close + .06, c)
for f in range(4):
    h = House('cp_%d' % f, 70, 70, 4, 30 + f); g = House('cpp_%d' % f, 70, 70, 4, 30 + f); R = h.R; # g: the paint, drawn without outlines
    col, neon = (('T', 'eC'), ('PK', 'eP'), ('Y', 'eY'), ('T', 'eC'))[f]; top = f == 3; mid = [k * 2.8 + 1.4 for k in range(-8, 8)]
    if f: paint(g, -34.8, 34.8, -25.98, 25.8, 'QD', 1, .008); paint(g, 10, 34.8, -33.9, -25.98, 'QD', 1, .008); [paint(g, -34.8, -26, -33.9, -25.98, 'QD', 1, .008) for _ in range(1) if not top]
    # floor: bays, lanes, arrows, a big number, oil and tyre marks
    if not top: bays(g, mid, -5.4, 5.4, 'PT', 0); bays(g, [x for x in mid if abs(x) > 5], 20.8, 25.6, 'PT')
    for x0, x1, y0, y1 in ((-34.4, 34.4, 12.94, 13.06), (-34.4, 34.4, -13.06, -12.94)): paint(g, x0, x1, y0, y1, 'PG')
    if not top:
        for x in (-27, -13, 5, 19): arrow(g, x, 9.2, pi); arrow(g, x, 16.8, pi); arrow(g, x, -9.4, pi); arrow(g, x, -17, pi)
        for y in (-14, 2, 15): arrow(g, -29.6, y, -pi / 2); arrow(g, 29.6, y + 3, pi / 2)
        for ch, x in (('P', -4.6), (str(f + 1), .6)): glyph(lambda a, b, c_, d, c: paint(g, x + a * 1.0, x + b * 1.0, -21.5 + c_, -21.5 + d, c), ch, 3.2, .8, col)
    else: # the roof: a ring to slide around, and arrows to the two ways off it
        for r, w, c in ((8.6, .5, 'eP'), (7.6, .16, 'PT'), (3.0, .3, 'eC')):
            for i in range(40): a, b = i * pi / 20, (i + 1) * pi / 20; g.face([(-13 + math.cos(a) * r, math.sin(a) * r, .03), (-13 + math.cos(a) * (r + w), math.sin(a) * (r + w), .03), (-13 + math.cos(b) * (r + w), math.sin(b) * (r + w), .03), (-13 + math.cos(b) * r, math.sin(b) * r, .03)], c, 3)
        for i in range(5): y = 8 + i * 3.4; g.face([(-3, y, .032), (0, y + 1.7, .032), (0, y + 2.6, .032), (-3, y + .9, .032)], 'PG', 3); g.face([(0, y + 1.7, .032), (3, y, .032), (3, y + .9, .032), (0, y + 2.6, .032)], 'PG', 3)
        for i in range(5): x = 15 + i * 3.6; g.face([(x, -7.4, .032), (x + .9, -7.4, .032), (x + 2.6, -4, .032), (x + 1.7, -4, .032)], 'eC', 3); g.face([(x + 1.7, -4, .032), (x + 2.6, -4, .032), (x + .9, -.6, .032), (x, -.6, .032)], 'eC', 3)
        paint(g, -7, 7, 25.2, 25.7, 'PG'); [paint(g, -7 + i * 2, -6 + i * 2, 24.6, 25.2, 'K') for i in range(7)]
        ys = [-24 + i * 2.8 for i in range(18)]
        for y in ys: paint(g, -34.4, -29.4, y - .06, y + .06, 'PT', 1)
        bays(g, [12.6 + i * 2.8 for i in range(8)], 20.8, 25.6, 'PT')
    for i in range(16): x, y, a, b = R.uniform(-32, 32), R.uniform(-24, 24), R.uniform(.5, 1.6), R.uniform(.4, 1.1); g.face([(x + a * math.cos(q * pi / 5) * (.8 + .3 * R.random()), y + b * math.sin(q * pi / 5), .012) for q in range(10)], 'AP' if f else 'AQ', 1)
    for i in range(5): # skid marks round the corners
        x, y, r0, a0 = R.uniform(-24, 24), R.uniform(-16, 16), R.uniform(5, 11), R.random() * 6
        for rr in (r0, r0 + 1.5):
            for j in range(9): a, b = a0 + j * .13, a0 + (j + 1) * .13; g.face([(x + math.cos(a) * rr, y + math.sin(a) * rr, .016), (x + math.cos(a) * (rr + .3), y + math.sin(a) * (rr + .3), .016), (x + math.cos(b) * (rr + .3), y + math.sin(b) * (rr + .3), .016), (x + math.cos(b) * rr, y + math.sin(b) * rr, .016)], 'PV' if 0 else 'AP' if f else 'AQ', 1)
    if not top: # posts: a coloured band, a number, a yellow and black foot. Pipes and trays under the slab
        for x in (-22, 0, 22):
            for y in (-13, 13):
                h.box(x - .49, x + .49, y - .49, y + .49, 1.35, 2.75, col, 7)
                for i in range(4): h.box(x - .5, x + .5, y - .5, y + .5, .05 + i * .3, .05 + i * .3 + .3, 'Y' if i % 2 else 'K', 3, 'bt')
                for sd, W in (('F', 0), ('B', 0), ('L', 0), ('R', 0)): W = Wall(h, sd, (x - .5, x + .5, y - .5, y + .5)); glyph(lambda a, b, c_, d, c: W.quad(-.2 + a, -.2 + b, 1.6 + c_, 1.6 + d, .01, c, 1), str(f + 1), .42, .12, 'W')
        for y in (-23.5, 9.6): h.tube((-34, y, 3.36), (34, y, 3.36), .13, 'R', 6, 1); h.tube((-34, y + .5, 3.4), (34, y + .5, 3.4), .08, 'CH', 6, 1)
        h.box(-34, 34, 21, 21.7, 3.2, 3.42, 'GY', 1); h.box(-34, 34, -16.4, -15.9, 3.25, 3.4, 'CH', 1)
        for x in (-31, -11, 11, 31): # hanging signs that glow
            c = 'eG' if abs(x) > 20 else neon; h.box(x - 1.5, x + 1.5, 12.4, 12.55, 2.75, 3.3, 'K', 1); h.face([(x - 1.4, 12.39, 2.83), (x + 1.4, 12.39, 2.83), (x + 1.4, 12.39, 3.22), (x - 1.4, 12.39, 3.22)], c, 1); h.face([(x + 1.4, 12.56, 2.83), (x - 1.4, 12.56, 2.83), (x - 1.4, 12.56, 3.22), (x + 1.4, 12.56, 3.22)], c, 1)
        for i in range(-8, 9): # wheel stops
            if abs(i) > 1: h.box(i * 2.8 - .8, i * 2.8 + .8, 25.35, 25.55, 0, .16, 'Y', 1)
    # outside: upright fins in three colours, open enough to see the cars behind them
    fin = [(-1, 'W'), (0, col), (1, 'L')]
    def fins(side, a, b, step=1.55, z0=1.1, z1=3.62):
        n = int((b - a) / step)
        for i in range(n + 1):
            u = a + i * step; c = fin[(i * 7 // 5) % 3][1]; d = .3; k = side[1]
            box_ = (u - .07, u + .07, *sorted((k, k + side[2] * d))) if side[0] == 'y' else (*sorted((k, k + side[2] * d)), u - .07, u + .07); h.box(*box_, z0, z1, c, 7)
    if not top and f:
        fins(('y', 26.24, 1), -34.6, -9.2); fins(('y', 26.24, 1), 9.2, 34.6)
        for s in (-1, 1): fins(('x', s * 35.24, s), -33.5, 25.6)
        fins(('y', -34.32, -1), -34.6, -27) if f < 3 else None
    if f: # bands along the edge of each floor, and a light line
        for a in ((-35.2, 35.2, 26.2, 26.42), (-35.42, -35.2, -34, 26.4), (35.2, 35.42, -34, 26.4)): h.box(*a, -.38, .1, col, 7, '')
    h.done(); g.done()
# The back wall: 61 m of concrete on the street behind, turned into the city's biggest picture wall
h = House('cp_back', 62, 1, 14, 9); W = Wall(h, 'R', (-26, 35, 0, 1)); L_ = 61
W.quad(-30.5, 30.5, 0, 13.1, .02, 'TB', 7); W.box(-30.5, 30.5, 0, .9, 0, .22, 'D').box(-30.7, 30.7, 12.8, 13.35, -.6, .4, 'T').box(-30.5, 30.5, 4.2, 4.5, 0, .25, 'K')
for i in range(8): u = -30.5 + i * L_ / 7; W.box(u - .4, u + .4, 0, 12.8, 0, .42, 'L')
for i, (u, n, w) in enumerate(((-17.4, 'a3', 14.6), (8.8, 'a1', 14.6))): W.board(n, u, 5.2, w, 7.3, .5, 'K').frame(u - w / 2 - .3, u + w / 2 + .3, 4.9, 12.8, .25, .62, 'eP' if i else 'eC', 3)
for i, u in enumerate((-17.4, 8.8)): lampson_ = [W.box(u + q - .04, u + q + .04, 4.6, 4.7, 0, 1.5, 'K', 1).box(u + q - .5, u + q + .5, 4.62, 4.78, 1.3, 1.6, 'K', 3) for q in (-5, 0, 5)]
for u, n in ((-6.4, 2), (-3.3, 11), (20.4, 6), (23.4, 13), (-27.6, 8)): W.hang('v%d' % n, u, 5.2, 1.7)
for i, (u, k) in enumerate(((-26.1, 's1'), (-21.9, 's2'), (-13.0, 's0'), (4.4, 's3'))): W.shutter(u, 3.4, 3.1, k)
W.shop(-10.9, -4.8, 'i0', 3.5, 'h7', aw=('R', 'W')); W.shop(6.6, 12.6, 'i2', 3.5, 'h11', aw=('T', 'W')); W.shop(15.4, 21.2, 'i1', 3.5, 'h2', aw=('Y', 'W'))
for u in (-17.4, -1.0, 24.0): W.door(u, 1.1, 2.2, 'R')
for u in (-1.9, 1.2, 26.2, 27.4, 28.6): W.pic('p%d' % (int(u * 3) % 4), u + 1.1 if abs(u) < 2 else u, 1.5, 1.05, 1.5, .06, 3)
for u in (-29.9, 13.9, 29.6): W.pipe(u, 0, 12.6)
for u in (-15.4, 2.6, 22.6): W.ac(u, 3.0)
glyph(lambda a, b, c_, d, c: W.box(26.0 + a, 26.0 + b, 6.2 + c_, 6.2 + d, .1, .5, c), 'P', 2.9, .8, 'eY'); W.frame(24.9, 30.0, 5.2, 13.0, .22, .4, 'eC', 3)
h.done()
# The boards of the pier in one piece, 194 m along x: drawn without outlines, so that they stay calm in the distance
h = House('cpp_pier', 12, 194, 1, 4); R = h.R; x = -97
while x < 97: w = min(R.uniform(.8, 1.1), 97 - x); k = R.uniform(-3, 3); [h.face([(x, a, .012), (x + w - .07, a, .012), (x + w - .07, b, .012), (x, b, .012)], R.choice(('WD', 'WD', 'WX', 'WY')), 1) for a, b in ((-5.7, k - .03), (k + .03, 5.7))]; x += w
h.face([(-97, -5.75, .006), (97, -5.75, .006), (97, 5.75, .006), (-97, 5.75, .006)], 'RU', 1); h.done()
# Pictures and pipes for the bare outside walls of the tyre shop
h = House('tyre_walls', 17, 13, 5, 6); b = (-6, 6, -8.2, 8.2); W = h.w('B', b); W.board('h13', 0, 2.9, 5.0, 1.25, .16, 'K').shutter(-5.2, 3.2, 2.7, 's0').door(5.4, 1.0, 2.15, 'Y').ac(3.6, .1); [W.pic('p%d' % (i % 4), -1.6 + i * 1.1, .9, .95, 1.42, .05, 3) for i in range(4)]; W.box(-8.2, 8.2, 4.3, 4.55, 0, .1, 'Y')
for q in 'LR': W = h.w(q, b); W.board('h6', 0, 2.7, 4.8, 1.2, .16, 'K').box(-6, 6, 0, .5, 0, .06, 'K'); [W.pic('p%d' % (i % 4), -3.4 + i * 1.1, .8, .95, 1.42, .05, 3) for i in range(3)]; W.ac(3.4, .6); W.ac(4.6, .6)
h.done()
for o in [o for o in bpy.data.objects if o.name.startswith('cpp_') and o.name.endswith(('_lo', '_far'))]: OUT[:] = [q for q in OUT if q[0] != o.name]; bpy.data.objects.remove(o)
