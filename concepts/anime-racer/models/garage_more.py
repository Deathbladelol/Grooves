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
