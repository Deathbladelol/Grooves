# Trees for the hills and the countryside, each in three weights: beside the road, across a field, on the horizon. Runs inside build_city.py.
def tier(p, z, r, h, n, col, seed, droop=.0): # one skirt of a pine: a cone with a ragged hem
    R = random.Random(seed); top = p.bm.verts.new((0, 0, z + h)); a0 = R.random() * 6; rim = []; mid = p.bm.verts.new((0, 0, z + h * .16))
    for i in range(n): a = a0 + 2 * pi * i / n; q = r * ((1 if i % 2 else .76) + (R.random() - .5) * .14) if n > 6 else r; rim.append(p.bm.verts.new((math.cos(a) * q, math.sin(a) * q, z - (droop if i % 2 else 0) * r)))
    fs = [p.bm.faces.new((rim[i], rim[(i + 1) % n], top)) for i in range(n)] + ([p.bm.faces.new((rim[(i + 1) % n], rim[i], mid)) for i in range(n)] if n > 6 else [])
    return p._add([top, mid, *rim] if n > 6 else [top, *rim], col)
def three(name, build):
    for k, end in enumerate(('', '_lo', '_far')): p = part(name + end); build(p, k); p.bake(p.name, p.bm)
def pine(seed, H, R0, c1, c2, tiers):
    def b(p, k):
        p.tube((0, 0, -.6), (0, 0, H * .5), .2, 'BR', (7, 5, 3)[k], .1, caps=False); n = (tiers, max(3, tiers - 1), 2)[k]
        for i in range(n): t = i / n; z = H * (.17 + t * .72); r = R0 * (1 - t) ** .85 + .25; tier(p, z, r, H * (.98 - (z / H)) if i == n - 1 else H * .72 / n * 1.75, (14, 8, 5)[k], c2 if i % 2 else c1, seed + i, .12 if k < 2 else 0)
    return b
three('pine_a', pine(1, 8.6, 2.5, 'LF', 'G2', 5)); three('pine_b', pine(9, 10.4, 2.3, 'G2', 'LF', 6)); three('pine_c', pine(17, 6.6, 2.4, 'LF', 'GD', 4))
def sakura(seed, blobs, c1, c2):
    def b(p, k):
        n = (7, 5, 3)[k]; p.tube((0, 0, -.5), (.12, 0, 2.3), .24, 'BR', n, .15, caps=False)
        if k < 2: [p.tube((.1, 0, 1.9), (x * .7, y * .7, z - .3), .12, 'BR', 5, .06, caps=False) for x, y, z, r in blobs[1:4]]
        if k == 2: p.ball(0, 0, 4.0, 2.25, c1, (1, 1, .74), n=6, lump=.12, seed=seed); return
        for i, (x, y, z, r) in enumerate(blobs if k == 0 else blobs[:4]): p.ball(x, y, z, r * (1 if k == 0 else 1.1), c2 if i % 3 == 2 else c1, (1, 1, .8), n=(10, 7)[k], lump=.16, seed=seed + i)
    return b
three('sakura_a', sakura(3, ((0, 0, 4.5, 1.7), (1.5, .4, 3.7, 1.25), (-1.3, .7, 3.8, 1.3), (.1, -1.5, 3.8, 1.25), (-.9, -1.0, 4.4, 1.1), (.8, 1.3, 4.3, 1.05)), 'SA', 'PK'))
three('sakura_b', sakura(23, ((.2, 0, 4.1, 1.6), (1.7, -.5, 3.4, 1.2), (-1.6, -.2, 3.6, 1.35), (.3, 1.6, 3.5, 1.2), (-.3, -1.3, 3.7, 1.15)), 'SA', 'SA'))

# the cherry trees along the pavements: the full one is in build_city.py
def tub(p, k):
    p.box(0, 0, 0, 1.5, 1.5, .34, 'ST'); p.tube((0, 0, .3), (.05, 0, 2.5), .11, 'BR', (0, 5, 3)[k], .07, caps=False)
    if k == 2: p.ball(0, 0, 3.25, 1.45, 'SA', (1, 1, .82), n=6, lump=.12, seed=4); return
    for i, (x, y, z, r_) in enumerate(((0, 0, 3.4, 1.12), (.6, .3, 2.9, .78), (-.6, -.35, 3.0, .85), (-.1, .7, 3.55, .72))): p.ball(x, y, z, r_, 'SA' if i % 2 == 0 else 'PK', n=7, lump=.18, seed=i)
for k, end in ((1, '_lo'), (2, '_far')): p = part('treebox' + end); tub(p, k); p.bake(p.name, p.bm)
def oak(p, k):
    p.tube((0, 0, -.4), (0, 0, 2.6), .3, 'BR', (0, 5, 3)[k], .2, caps=False)
    if k == 2: p.ball(0, 0, 4.4, 2.5, 'LF', (1, 1, .8), n=6, lump=.12, seed=2); return
    for i, (x, y, z, r_) in enumerate(((0, 0, 4.8, 1.9), (1.4, .5, 3.9, 1.4), (-1.3, .7, 4.0, 1.4), (.1, -1.4, 4.0, 1.4))): p.ball(x, y, z, r_, 'LF' if i % 2 == 0 else 'G2', (1, 1, .85), n=7, lump=.16, seed=i)
for k, end in ((1, '_lo'), (2, '_far')): p = part('oaktree' + end); oak(p, k); p.bake(p.name, p.bm)
