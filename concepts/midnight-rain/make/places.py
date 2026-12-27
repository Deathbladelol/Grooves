"""The rooms you can walk or drive into: garage, paint shop, gun shop, corner shop, jeweller, bank, and the fronts of the police station and the clinic.
Each is built here at full size with its own lamps, then its light and colours are worked out once and kept in one picture.
./bp.sh places.py garage look [x y z  tx ty tz]   a test picture
./bp.sh places.py garage bake                     ../tex/room_garage.webp, ../data/room_garage.json, $WORK/room_garage.blend (for bake.py)
Layout: placekit.py. x to the right along the front, y into the house, z up."""
import sys
from parts import *
from placekit import KIT
KIND, WHAT = sys.argv[1], sys.argv[2]; K = KIT[KIND]; Wd, Dp = K['w'], K['depth']; HT = 3.62; GFH = 3.8
bpy.ops.wm.read_factory_settings(use_empty=True); import lib; lib._lib.clear(); q = random.Random(KIND); sc = bpy.context.scene
SR = json.load(open(WORK + 'shopsigns.json')); SHEET = WORK + 'shopsigns.png'
F = lambda n, c, r=.5, e=0, ec=None, m=0: bpy.data.materials.get(n) or flat(n, c, r, m, e, ec)
GOODS[:] = [F('g' + str(i), c, .45) for i, c in enumerate(('#b8322a', '#e2b23a', '#2f6f9f', '#e9e6dc', '#3d7a4a', '#d9753a', '#6b3f7a', '#1f2a3a', '#c9c4b0', '#7a4a2a', '#d64c7a', '#4fb0b8', '#f2efe6', '#a3c14a'))]
def paper(i, emit=0, dim=.85):
    n = f'S{i} {emit}'; m = bpy.data.materials.get(n)
    if m: return m
    m, N, b = new(n); x, y, w, h = SR[i]; s = N('SeparateXYZ', N('TexCoord').outputs['UV']); c = N.img(SHEET, N('CombineXYZ', N.rng(s.outputs[0], 0, 1, x / 2048, (x + w) / 2048), N.rng(s.outputs[1], 0, 1, 1 - (y + h) / 3584, 1 - y / 3584), 0).outputs[0]); N.link(N.mix(1, c, (dim,) * 3 + (1,), 'MULTIPLY'), b.inputs['Base Color'])
    if emit: N.link(c, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    return m
def surf(name, tex, size, **k): return bpy.data.materials.get(name) or scan(name, tex, size, **k)
_sc = scanned; scanned = lambda n: {k: v for k, v in _sc(n).items() if 'sphere' not in k.lower()}
LX = 5.0   # how much light the lamps give for how bright they look
white, alu, dark, black = F('w', '#dfe2e0', .6), F('alu', '#9aa0a4', .4), F('dk', '#1b1c20', .5), F('bk', '#0b0b0d', .5); steel = F('steel', '#6d747a', .45); wd, wl = wood('wd', '#4a2c1a'), wood('wl', '#a8743f')
B = Build(); FB = Build(); GL = []   # room, front seen from the street, panes of glass
OB = []
def mdl(name, loc, rot=0, scale=1, cap=1500, on=None):
    """a scanned model with no more than cap triangles"""
    for me in scanned(name).values():
        o = put(me.copy(), name, loc, math.radians(rot), scale=scale); n = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if n > cap: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = cap / n
        OB.append(o)
def lamp(x, y, z=HT - .32, L=1.5, ax='y', e=16, c='#eef6ff', hang=1, sh=1):
    """a strip light"""
    a, b = ((x - .05, y - L / 2), (x + .05, y + L / 2)) if ax == 'y' else ((x - L / 2, y - .05), (x + L / 2, y + .05)); B.box((*a, z), (*b, z + .05), F('tube' + c + str(e), '#ffffff', .5, e * LX, c)); g = .05; B.box((a[0] - g, a[1] - g, z + .05), (b[0] + g, b[1] + g, z + .10), white)
    if hang: [B.cyl((x + (0 if ax == 'y' else s * L * .4), y + (s * L * .4 if ax == 'y' else 0), z + .1), (x + (0 if ax == 'y' else s * L * .4), y + (s * L * .4 if ax == 'y' else 0), HT), .008, dark, 5) for s in (-1, 1)]
def cone(x, y, z, e=60, c='#ffc27a', r=.2, m=None): B.cyl((x, y, z), (x, y, z + .2), r, m or dark, 18, .05); B.cyl((x, y, z + .005), (x, y, z + .012), r * .6, F('bulb' + c + str(e), '#ffffff', .5, e * LX * .8, c), 12); B.cyl((x, y, z + .2), (x, y, HT), .008, dark, 5)
def shell(floor, wall, ceil, back=1, z=0):
    B.quad((0, 0, z), (Wd, 0, z), (Wd, Dp, z), (0, Dp, z), floor); B.quad((0, Dp, HT), (Wd, Dp, HT), (Wd, 0, HT), (0, 0, HT), ceil); B.quad((0, 0, z), (0, Dp, z), (0, Dp, HT), (0, 0, HT), wall); B.quad((Wd, Dp, z), (Wd, 0, z), (Wd, 0, HT), (Wd, Dp, HT), wall); B.quad((0, Dp, z), (Wd, Dp, z), (Wd, Dp, HT), (0, Dp, HT), wall)
def front(outer, inner, holes, z=0, frame=None):
    """the wall to the street with openings (x0, x1, z0, z1)"""
    xs = sorted({0, Wd, *[v for h in holes for v in h[:2]]}); zs = sorted({z, GFH, *[v for h in holes for v in h[2:]]})
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            if any(h[0] <= a and b <= h[1] and h[2] <= c and d <= h[3] for h in holes): continue
            FB.quad((a, 0, c), (b, 0, c), (b, 0, d), (a, 0, d), outer); B.quad((b, .2, c), (a, .2, c), (a, .2, min(d, HT)), (b, .2, min(d, HT)), inner)
    for x0, x1, z0, z1 in holes:
        m = frame or alu; FB.box((x0 - .06, -.03, z0), (x0, .23, z1 + .06), m); FB.box((x1, -.03, z0), (x1 + .06, .23, z1 + .06), m); FB.box((x0, -.03, z1), (x1, .23, z1 + .06), m)
        if z0 > z + .02: FB.box((x0 - .06, -.06, z0 - .06), (x1 + .06, .23, z0), m)
def pane(x0, x1, z0, z1, y=.1, n=1, m=None, bars=0):
    GL.append([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]])
    for i in range(1, n): x = x0 + (x1 - x0) * i / n; FB.box((x - .025, y - .03, z0), (x + .025, y + .03, z1), m or alu)
    for i in range(bars): x = x0 + (x1 - x0) * (i + .5) / bars; FB.cyl((x, y + .12, z0), (x, y + .12, z1), .011, dark, 6)
def board(i, x0, x1, z0, z1, e=2.2, y=-.28, box=None):
    FB.box((x0 - .05, y + .02, z0 - .05), (x1 + .05, -.0, z1 + .05), box or dark, '+y'); FB.quad((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), paper(i, e))
def pic(i, x, z, w, h, side='back', at=None, e=0, dim=.85, y=None):
    m = paper(i, e, dim)
    if side == 'back': Y = (Dp if at is None else at) - .02; B.quad((x, Y, z), (x + w, Y, z), (x + w, Y, z + h), (x, Y, z + h), m)
    elif side == 'left': X = (0 if at is None else at) + .02; B.quad((X, x, z), (X, x + w, z), (X, x + w, z + h), (X, x, z + h), m)
    elif side == 'right': X = (Wd if at is None else at) - .02; B.quad((X, x + w, z), (X, x, z), (X, x, z + h), (X, x + w, z + h), m)
    elif side == 'front': B.quad((x + w, .22, z), (x, .22, z), (x, .22, z + h), (x + w, .22, z + h), m)
def label(i, a, b, c, d, e=0): B.quad(a, b, c, d, paper(i, e))
def shelves(x0, x1, y0, y1, zs, m, face='-y', **k):
    """shelves full of things. face: the side people look at"""
    if face in ('-y', '+y'):
        for z in zs: B.box((x0, y0, z - .03), (x1, y1, z), m); goods(B, x0 + .03, x1 - .03, *((y0 + .02, y1 - .06) if face == '-y' else (y0 + .06, y1 - .02)), z, q, **k)
    else:
        for z in zs:
            B.box((x0, y0, z - .03), (x1, y1, z), m); y = y0 + .03; w, hi = k.get('w', (.06, .15)), k.get('hi', (.12, .28))
            while y < y1 - .06:
                a, h, c = q.uniform(*w), q.uniform(*hi), q.choice(GOODS)
                for _ in range(q.choice((1, 2, 3))):
                    if y + a > y1 - .02: break
                    if q.random() < k.get('bottles', .3): B.cyl(((x0 + x1) / 2, y + a / 2, z), ((x0 + x1) / 2, y + a / 2, z + h), a * .42, c, 7)
                    else: B.box((x0 + .03, y, z), (x1 - .03, y + a, z + h), c)
                    y += a + .01
                y += q.uniform(0, .04)
    if face in ('-y', '+y'): B.box((x0, y0, 0), (x0 + .03, y1, zs[-1] + .42), m); B.box((x1 - .03, y0, 0), (x1, y1, zs[-1] + .42), m)
    else: B.box((x0, y0, 0), (x1, y0 + .03, zs[-1] + .42), m); B.box((x0, y1 - .03, 0), (x1, y1, zs[-1] + .42), m)
def ducts(y, r=.17, x0=0, x1=None, z=HT - .3): x1 = x1 or Wd; m = F('duct', '#8d9498', .4); B.cyl((x0, y, z), (x1, y, z), r, m, 14); [B.cyl((x, y, z), (x + .05, y, z), r + .02, m, 14) for x in np.arange(x0 + .8, x1, 1.6)]
# ---------------------------------------------------------------- guns made of plain shapes, for the racks and the counter
def gun(kind, o, ax=(1, 0, 0), up=(0, 0, 1), s=1):
    """pistol, smg, shotgun or rifle lying along ax from its grip o"""
    o, a, u = Vector(o), Vector(ax), Vector(up); n = a.cross(u); m, w = F('gunm', '#17191c', .35), F('gunw', '#5a3520', .5)
    def bx(x0, x1, z0, z1, t, mm): P = [o + (a * x + u * z + n * y) * s for y in (-t, t) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]; P = [tuple(p) for p in P]; [B.quad(*[P[i] for i in f], mm) for f in ((0, 1, 2, 3), (5, 4, 7, 6), (1, 5, 6, 2), (4, 0, 3, 7), (3, 2, 6, 7), (4, 5, 1, 0))]
    if kind == 'pistol': bx(-.03, .17, .02, .065, .013, m); bx(-.02, .035, -.09, .02, .014, w); bx(.03, .09, -.01, .02, .005, m)
    elif kind == 'smg': bx(-.05, .26, .0, .07, .02, m); bx(-.02, .03, -.10, 0, .016, m); bx(.09, .13, -.18, 0, .012, m); bx(.26, .36, .02, .05, .011, m); bx(-.22, -.05, .03, .055, .01, m)
    elif kind == 'shotgun': bx(-.05, .22, .0, .06, .018, m); bx(-.34, -.05, -.06, .045, .017, w); bx(.22, .78, .03, .055, .011, m); bx(.28, .5, -.005, .028, .018, w)
    else: bx(-.08, .26, .0, .075, .018, m); bx(-.34, -.08, -.03, .06, .016, m); bx(.26, .62, .025, .05, .011, m); bx(.24, .48, .0, .065, .02, w); bx(.08, .13, -.17, 0, .012, m); bx(-.02, .02, -.1, 0, .015, m); bx(.02, .16, .095, .125, .012, m)
# ---------------------------------------------------------------- the rooms
def garage():
    fl = surf('floor', 'concrete_floor_worn_001', 3, bright=1.0, grime=.6, wet=0); wa = surf('wall', 'brick_wall_10', 2.4, tint='#d9d4c8', bright=1.0, grime=.5); pl = surf('plas', 'plastered_wall_02', 3, tint='#6f8a8c', bright=.75, grime=.6); ce = F('ceil', '#6a6e72', .8); shell(fl, wa, ce); front(surf('out', 'brick_wall_10', 2.4, tint='#8d8a84', bright=.6), pl, [(4.7, 10.3, 0, 3.15), (12.4, 13.5, 0, 2.2), (1.0, 3.8, 1.1, 2.5)], frame=steel)
    pane(1.0, 3.8, 1.1, 2.5, n=4, m=steel); FB.box((12.4, .06, 0), (13.5, .12, 2.2), F('door', '#7a2c1c', .5)); FB.box((13.25, .02, 1.0), (13.33, .06, 1.12), alu); board(0, 3.0, 12.0, 3.22, 4.345 - .0, 1.9)
    # painted band and slot lines
    for s in (0, 1): X = Wd - .012 if s else .012; B.quad(*[(X, y, z) for y, z in ((.2, 0), (11, 0), (11, 1.15), (.2, 1.15))][:: -1 if s else 1], F('band', '#2f5d62', .5)); B.quad(*[(X * 1 - (.002 if s else -.002), y, z) for y, z in ((.2, 1.15), (11, 1.15), (11, 1.21), (.2, 1.21))][:: -1 if s else 1], F('bandl', '#e07a2a', .5))
    yl = F('line', '#d8b23a', .7)
    for y in (1.15, 4.38, 7.62, 10.87):
        for x0, x1 in ((.25, 4.6), (10.4, 14.75)): B.quad((x0, y - .05, .004), (x1, y - .05, .004), (x1, y + .05, .004), (x0, y + .05, .004), yl)
    # steel beams, lights, pipes
    for y in (2.8, 6.0, 9.2, 12.4): B.box((0, y - .07, HT - .26), (Wd, y + .07, HT - .24), steel); B.box((0, y - .012, HT - .24), (Wd, y + .012, HT), steel); B.box((0, y - .07, HT - .02), (Wd, y + .07, HT), steel)
    for x in (2.6, 12.4): [lamp(x, y, HT - .5, 1.6, 'x', 15, '#e6f2ff') for y in (2.0, 5.2, 8.4)]
    for y in (3.6, 8.0): lamp(7.5, y, HT - .45, 1.8, 'y', 11, '#fff2dc')
    [B.box((x, y - .25, 2.55), (x + .06, y + .25, 2.6), F('wl' + str(y), '#ffffff', .5, 60, '#ffd8a0')) or B.box((x - .02, y - .28, 2.6), (x + .10, y + .28, 2.66), dark) for x in (.02, Wd - .08) for y in (1.6, 4.4, 7.2, 10)]
    ducts(10.6, .2); [B.cyl((x, .3, HT - .12), (x, 13, HT - .12), .03, F('pipe', '#a33a2a', .5), 8) for x in (.9, 14.1)]
    # the lift over the last space on the left
    for y in (7.8, 10.7): B.box((.9, y - .12, 0), (1.15, y + .12, 2.9), F('lift', '#b8322a', .4)); B.box((3.85, y - .12, 0), (4.1, y + .12, 2.9), F('lift', '#b8322a', .4)); 
    B.box((.9, 7.75, 2.9), (1.15, 10.75, 3.02), F('lift', '#b8322a', .4)); B.box((3.85, 7.75, 2.9), (4.1, 10.75, 3.02), F('lift', '#b8322a', .4)); pic(17, 1.1, 1.45, .8, .8, 'left', dim=.8)
    # work corner at the back right
    mdl('metal_tool_chest', (14.5, 12.3, 0), -90, 1); mdl('tool_cart', (13.2, 11.9, 0), 25); B.box((11.0, 15.2, .86), (15, 16, .92), wl); [B.box((x, 15.25, 0), (x + .07, 15.95, .86), steel) for x in (11.05, 12.9, 14.9)]; B.box((11.05, 15.3, .35), (14.95, 15.95, .38), steel); mdl('bench_vice_01', (11.4, 15.45, .92), 0); mdl('drill_press_01', (14.6, 14.9, 0), 180) if 0 else None; mdl('metal_toolbox', (12.4, 15.55, .92), 15); mdl('oil_tin', (13.3, 15.7, .92)); mdl('small_oil_can_01', (13.6, 15.6, .92), 40); mdl('spray_paint_bottles', (14.2, 15.6, .92), 10); mdl('desk_lamp_arm_01', (11.9, 15.8, .92), 200); mdl('boombox', (14.6, 15.7, .92), 190); [mdl('metal_jerrycan', (11.4 + i * .5, 15.6, .38), 90 + i * 9, cap=500) for i in range(3)]; [mdl('cardboard_box_01', (13.2 + i * .62, 15.6, .38), i * 7, .8, 300) for i in range(2)]
    pb = F('peg', '#c9b48a', .8); B.box((11.0, 15.93, 1.15), (15, 15.98, 2.35), pb)
    for i in range(34): x, z = q.uniform(11.15, 14.8), q.uniform(1.3, 2.25); l = q.uniform(.12, .34); m = q.choice((alu, steel, GOODS[0], GOODS[2], dark)); B.box((x, 15.90, z - l / 2), (x + .035, 15.93, z + l / 2), m); B.box((x - .015, 15.89, z - l / 2), (x + .05, 15.93, z - l / 2 + .08), q.choice((GOODS[0], GOODS[1], dark)))
    lamp(13, 15.0, 2.62, 2.4, 'x', 13, '#fff0d8')
    [B.cyl((14.62, 13.0 + j * .74, .13 + i * .23), (14.62, 13.0 + j * .74, .33 + i * .23), .34, black, 20) for i in range(5) for j in range(2)]
    # the board where jobs are planned
    B.box((6.5, 15.9, .95), (9.9, 15.99, 2.55), F('cork', '#9a7148', .95)); B.box((6.42, 15.88, .88), (9.98, 15.95, .95), wd); B.box((6.42, 15.88, 2.55), (9.98, 15.95, 2.62), wd); ph = [F('ph' + str(i), c, .6) for i, c in enumerate(('#4a5a66', '#8a7a62', '#2b3440', '#6a4a42', '#3d4c3a', '#a39a86', '#1c2230'))]; pins = []
    label(0, (7.5, 15.885, 1.3), (8.9, 15.885, 1.3), (8.9, 15.885, 1.0), (7.5, 15.885, 1.0)) if 0 else None
    B.quad((7.45, 15.88, 1.25), (8.95, 15.88, 1.25), (8.95, 15.88, 2.35), (7.45, 15.88, 2.35), F('map', '#d9d3c0', .8)); [B.box((7.45 + a, 15.875, 1.25 + b), (7.45 + c, 15.88, 1.25 + d), F('mapl', '#7d8f96', .8)) for a, b, c, d in ((.1, .3, 1.4, .33), (.1, .7, 1.4, .73), (.4, .05, .43, 1.05), (.9, .05, .93, 1.05), (1.2, .3, 1.23, .95), (.1, .5, .9, .52))]
    for i in range(15): x, z = q.choice((q.uniform(6.6, 7.2), q.uniform(9.0, 9.6))), q.uniform(1.05, 2.3); w = q.uniform(.16, .26); B.box((x, 15.87, z), (x + w, 15.88, z + w * 1.2), white); B.box((x + .015, 15.865, z + .04), (x + w - .015, 15.87, z + w * 1.2 - .015), q.choice(ph)); pins.append((x + w / 2, z + w))
    red = F('string', '#c8261e', .6)
    for i in range(12): a = q.choice(pins); b = (q.uniform(7.6, 8.8), q.uniform(1.4, 2.2)); B.cyl((a[0], 15.86, a[1]), (b[0], 15.86, b[1]), .004, red, 4); B.cyl((b[0], 15.87, b[1]), (b[0], 15.85, b[1]), .014, red, 6)
    lamp(8.2, 15.4, 2.75, 1.8, 'x', 10, '#ffe2b8', 0); B.box((8.1, 15.35, 2.8), (8.3, 16, 2.84), dark)
    # sofa corner at the back left
    B.box((.2, 12.6, .0), (6.2, 15.9, .008), F('rug', '#3a2630', .95)); mdl('sofa_03', (2.75, 15.35, .008), 0); mdl('modern_coffee_table_01', (2.7, 13.9, .008), 5); mdl('mid_century_lounge_chair', (.95, 14.6, .008), 70); mdl('classic_laptop', (2.7, 13.9, .46), 200) if 0 else None; mdl('television_02', (5.4, 15.5, .62), 0); B.box((4.7, 15.1, 0), (6.1, 15.95, .62), wl); mdl('potted_plant_02', (.45, 15.6, .008), 0); mdl('standing_chalkboard_01', (5.9, 14.2, 0), -30, .8) if 0 else None
    pic(19, 1.0, 1.55, .95, .95); pic(12, 2.2, 1.6, .8, .8); pic(18, 3.3, 1.55, .6, .6); cone(2.7, 14.0, 1.95, 70); cone(5.4, 14.4, 2.2, 30); [B.cyl((x, 15.97, 2.9 - .22 * math.sin((x - .4) / 5.4 * math.pi * 3) ** 2), (x + .02, 15.97, 2.87 - .22 * math.sin((x - .4) / 5.4 * math.pi * 3) ** 2), .03, F('fairy', '#ffffff', .5, 60, '#ffb45a'), 6) for x in np.arange(.4, 5.9, .3)]
    # by the door
    mdl('worn_metal_rack', (14.6, .75, 0), -90) if 0 else None; mdl('korean_fire_extinguisher_01', (4.2, .45, 0)); mdl('old_tyre', (.45, .55, 0), 20); mdl('old_tyre', (.45, .55, .22), 50); mdl('propane_tank', (14.55, .6, 0)); mdl('hand_truck', (11.3, .5, 0), 180); mdl('portable_generator', (10.95, 10.95, 0), 90) if 0 else None; mdl('wall_clock', (12.0, .24, 2.6), 180); pic(9, 1.35, 2.65, .62, .62, 'front'); pic(17, 10.8, 1.5, .9, .9, 'front'); mdl('ladder_sectioned_01', (14.85, 11.2, 0), 90, .8) if 0 else None
    tr = F('tyre', '#121214', .8); rm_ = F('rimm', '#a9aeb3', .3)
    for i in range(3): B.cyl((.05, 11.6 + i * .72, 1.9), (.28, 11.6 + i * .72, 1.9), .32, tr, 24); B.cyl((.26, 11.6 + i * .72, 1.9), (.30, 11.6 + i * .72, 1.9), .22, rm_, 12)
    B.box((0, 11.2, 1.52), (.34, 13.5, 1.56), steel); B.cyl((7.5, 6.0, .003), (7.5, 6.0, .006), .32, F('drain', '#2a2d30', .5), 20)
def spray():
    fl = surf('floor', 'concrete_floor_painted', 3, tint='#c4ccd0', bright=1.0, grime=.5); wa = surf('wall', 'corrugated_iron_02', 2.2, tint='#eef0f2', bright=1.5, grime=.2, sat=.2); shell(fl, wa, F('ceil', '#c4c8ca', .7)); pink, teal = F('pk', '#ff4fae', .5, 40, '#ff2f9a'), F('tl', '#40e0f0', .5, 34, '#25d3ea'); front(surf('out', 'corrugated_iron_02', 2.2, tint='#51405a', bright=.7, sat=.5), wa, [(2.0, 7.0, 0, 3.15), (7.5, 8.6, 1.0, 2.2)], frame=F('pf', '#c23a86', .4)); pane(7.5, 8.6, 1.0, 2.2)
    board(1, 1.2, 7.8, 3.22, 4.32, 2.6); FB.box((1.85, -.06, 0), (1.89, -.02, 3.2), pink); FB.box((7.11, -.06, 0), (7.15, -.02, 3.2), pink); FB.box((1.85, -.06, 3.18), (7.15, -.02, 3.215), pink); FB.quad((.35, -.015, 1.2), (1.45, -.015, 1.2), (1.45, -.015, 2.3), (.35, -.015, 2.3), paper(8, .5))
    # colour that missed: splashes on the walls and floor
    cols = [F('sp' + str(i), c, .6) for i, c in enumerate(('#d0245e', '#1e8fb8', '#e8a51d', '#5a2a9a', '#1f9a5a', '#e8e4da', '#c8261e'))]
    def splat(t, y, z, r, c):
        n = 11; k = [q.uniform(.55, 1.15) for _ in range(n)]; P = [(r * k[i] * math.cos(i / n * 6.283), r * k[i] * math.sin(i / n * 6.283) * (1 if t == 2 else 1.25)) for i in range(n)]; o = .004 + q.random() * .003; at = (lambda u, v: (o, y - u, z + v)) if t == 0 else (lambda u, v: (Wd - o, y + u, z + v)) if t == 1 else (lambda u, v: (z + u, y + v, o)); i0 = len(B.v); B.v += [at(*p) for p in P]; B.f.append(tuple(range(i0, i0 + n))); B.uv += [(0, 0)] * n; B.mi.append(B.mi_(c))
    for i in range(46):
        c = q.choice(cols); r = q.uniform(.03, .13); t = q.choice((0, 1, 2, 2, 2)); y, z = q.uniform(1, 10.6), q.uniform(.3, 2.6) if t < 2 else q.uniform(1, 8); splat(t, y, z, r, c)
        for _ in range(q.choice((3, 6, 9))): a, l = q.uniform(0, 6.28), r * q.uniform(1.2, 3.4); splat(t, y + l * math.cos(a), z + l * math.sin(a), r * q.uniform(.06, .22), c)
    for x in (1.35, 7.65): [B.box((x - .06, y - .75, .5), (x + .06, y + .75, .58), F('tb', '#ffffff', .5, 60, '#f2f8ff')) for y in (2.4, 5.2, 8.0)]; [B.box((x - .1, y - .8, .4), (x + .1, y + .8, .5), white) for y in (2.4, 5.2, 8.0)]
    [lamp(x, y, HT - .35, 1.7, 'y', 17, '#f4f9ff') for x in (2.6, 6.4) for y in (2.4, 5.2, 8.0)]; [B.box((1.2, y, HT - .1), (7.8, y + .05, HT - .06), pink if i % 2 else teal) for i, y in enumerate((1.0, 3.8, 6.6, 9.4))]
    # extraction fans, shelves of tins, spray kit
    for x in (2.6, 6.4): B.cyl((x, 11.98, 2.4), (x, 11.8, 2.4), .62, steel, 26); B.cyl((x, 11.8, 2.4), (x, 11.78, 2.4), .54, black, 26); [B.box((x - .5, 11.76, 2.36 + i * .0), (x + .5, 11.77, 2.42), alu) for i in (0,)]; B.box((x - .03, 11.76, 1.88), (x + .03, 11.77, 2.94), alu)
    B.box((.15, 11.05, .0), (8.85, 11.9, .85), F('cab', '#4a5560', .4)); B.box((.1, 11.0, .85), (8.9, 11.95, .9), steel)
    for i in range(34): x = .3 + i * .25; h = q.uniform(.16, .28); c = q.choice(cols); B.cyl((x, 11.5, .9), (x, 11.5, .9 + h), .085, alu, 12); B.cyl((x, 11.5, .9 + h), (x, 11.5, .905 + h), .075, c, 12); B.cyl((x, 11.5, .93), (x, 11.5, .9 + h * .7), .088, c, 12)
    shelves(.05, .65, 2.4, 9.6, (.5, .95, 1.4, 1.85), steel, '+x', cols=cols, bottles=.9, w=(.12, .18), hi=(.16, .3)); mdl('spray_paint_bottles', (8.4, 11.4, .9), 0); mdl('spray_paint_bottles_02', (4.4, 11.35, .9), 0)
    B.box((7.95, 4.5, 0), (8.95, 7.2, 1.02), F('cab', '#4a5560', .4)); B.box((7.9, 4.45, 1.02), (9, 7.25, 1.07), wl); mdl('CashRegister_01', (8.5, 5.0, 1.07), -90); mdl('metal_stool_01', (8.3, 7.9, 0)); mdl('plastic_jerrycan', (8.5, 8.8, 0), 10); mdl('plastic_jerrycan', (8.5, 9.3, 0), 60); mdl('metal_jerrycan_green', (8.6, 9.9, 0), 90); pic(8, 4.6, 1.5, .9, .9, 'right'); pic(10, 7.6, 1.5, .8, .8, 'right'); B.cyl((8.6, 6.4, 1.07), (8.6, 6.4, 1.3), .05, GOODS[12], 10); mdl('old_gas_mask', (8.5, 6.8, 1.07), 200)
    for x in (1.95, 7.05): [B.quad((x, 1.0 + i * .5, .25), (x, 1.38 + i * .5, .25), (x, 1.38 + i * .5, 2.9), (x, 1.0 + i * .5, 2.9), F('curt', '#cfe6ea', .4)) for i in ()]
def guns():
    fl = surf('floor', 'dark_wooden_planks', 2.4, bright=.55, grime=.4); wa = surf('wall', 'wood_cabinet_worn_long', 2.2, tint='#d8b898', bright=.7, grime=.15); shell(fl, wa, F('ceil', '#2a241e', .8), z=.15); front(surf('out', 'dark_brick_wall', 2, bright=.7), F('inw', '#3a2c20', .8), [(.9, 2.5, .15, 2.6), (3.2, 8.2, .95, 2.6)], z=0, frame=F('fr', '#6a4a26', .4)); pane(3.2, 8.2, .95, 2.6, n=3, m=F('fr', '#6a4a26', .4), bars=26); board(2, .9, 8.1, 2.85, 4.05, 2.3); FB.box((.7, -.5, 0), (2.7, 0, .15), steel)
    n = F('neon', '#ffffff', .5, 60, '#ff5a1e'); 
    glass, felt = F('gl', '#26333a', .1), F('felt', '#1f3a30', .95)
    # the counter, with pistols under glass
    B.box((0, 7.65, .15), (6.7, 8.3, .85), wd); B.box((.05, 7.7, .85), (6.65, 8.25, .88), felt); B.box((0, 7.62, 1.10), (6.7, 7.66, 1.14), F('brass', '#a8803a', .3)); B.box((0, 8.29, 1.10), (6.7, 8.33, 1.14), F('brass', '#a8803a', .3)); B.box((0, 8.30, .85), (6.7, 8.33, 1.1), wd); GL.append([[0, 7.64, .86], [6.7, 7.64, .86], [6.7, 7.64, 1.12], [0, 7.64, 1.12]]); GL.append([[0, 7.64, 1.13], [6.7, 7.64, 1.13], [6.7, 8.32, 1.13], [0, 8.32, 1.13]]); B.box((0, 7.68, 1.075), (6.65, 7.70, 1.09), F('ledw', '#ffffff', .5, 60, '#ffe2b0'))
    for i in range(16): gun('pistol' if i % 3 else 'smg', (.35 + i * .39, 7.95 + (.05 if i % 2 else -.05), .90), (math.cos(.35), math.sin(.35), 0), (-math.sin(.35), math.cos(.35), 0), 1.25)
    # the wall behind it
    B.box((.2, 11.9, .9), (6.6, 11.97, 3.1), F('slat', '#6d5236', .7)); [B.box((.2, 11.88, z), (6.6, 11.9, z + .012), dark) for z in np.arange(1.0, 3.1, .14)]
    for i in range(6):
        for j, k in enumerate(('rifle', 'shotgun', 'rifle', 'smg', 'shotgun')): gun(k, (.75 + i * 1.02, 11.82, 1.12 + j * .42), (1, 0, 0), (0, 0, 1), 1.05)
    lamp(3.4, 11.3, HT - .5, 5.4, 'x', 11, '#ffe8c4'); B.box((0, 11.2, .15), (6.7, 11.88, .9), wd); goods(B, .1, 6.6, 11.25, 11.55, .9, q, cols=[F('am' + str(i), c, .6) for i, c in enumerate(('#7a5a2a', '#2f4a36', '#8a2a20', '#c9a24a', '#2a2f38'))], bottles=0, w=(.09, .16), hi=(.06, .12))
    # right wall: vests, helmets and targets. left wall: ammunition
    vs = [F('vest' + str(i), c, .9) for i, c in enumerate(('#1f242b', '#3a4030', '#2b2620'))]
    for i in range(7):
        y = 1.5 + i * 1.02; m = vs[i % 3]; x = 8.62; B.box((x, y - .24, 1.35), (x + .22, y + .24, 1.95), m); B.box((x - .05, y - .2, 1.4), (x, y + .2, 1.62), m); [B.box((x - .07, y - .19 + j * .13, 1.42), (x - .04, y - .09 + j * .13, 1.56), vs[(i + 1) % 3]) for j in range(3)]; [B.box((x + .02, y + s * .15 - .04, 1.95), (x + .2, y + s * .15 + .04, 2.12), m) for s in (-1, 1)]; B.box((8.35, y - .4, .15), (8.98, y + .4, .85), wd); gun('rifle', (8.6, y - .2, .89), (0, 1, 0), (-1, 0, 0), .9)
        B.cyl((8.75, y, 2.45), (8.75, y, 2.56), .15, m, 16, .13); B.cyl((8.75, y, 2.56), (8.75, y, 2.63), .13, m, 16, .06); B.box((8.6, y - .3, 2.41), (9, y + .3, 2.45), wd)
    shelves(.03, .5, 2.7, 7.5, (.55, 1.0, 1.45, 1.9, 2.35), wd, '+x', bottles=0, w=(.12, .2), hi=(.08, .22)); 
    B.box((4.3, 3.3, .15), (6.1, 4.5, .75), wd); B.box((4.25, 3.25, .75), (6.15, 4.55, .8), wl); mdl('ammo_box', (4.7, 3.7, .8), 20); mdl('ammo_box', (5.2, 4.1, .8), -10); mdl('old_military_crate', (5.75, 3.7, .8), 0, .6) if 0 else None; mdl('binoculars', (5.7, 3.7, .8), 30); mdl('wooden_military_crate', (7.4, .75, .15), 90, .7); mdl('CashRegister_01', (5.9, 7.98, 1.13), 180); mdl('metal_stool_01', (1.2, 9.6, .15)); mdl('bull_head', (3.4, 11.9, 3.0), 0) if 0 else None
    pic(11, 3.4, 1.5, .0001, .0001); [pic(11, 7.1 + i * .0, .7 + i * .95, .85, .85, 'back') for i in range(2)]; pic(11, 7.95, 2.0, .85, .85, 'back'); pic(9, 3.4, 2.72, .6, .6, 'front'); [cone(7.7, y, 2.75, 70) for y in (2.2, 4.4, 6.6, 8.8)]; cone(1.7, 4.2, 2.4, 90); cone(5.2, 3.9, 2.2, 60); cone(5.2, 6.4, 2.4, 45); cone(2.2, 6.4, 2.4, 45); mdl('security_camera_01', (8.6, .5, 3.2), 200)
    B.box((6.95, 11.9, 2.95), (8.7, 11.94, 2.98), n)
def mart():
    fl = surf('floor', 'interior_tiles', 2, tint='#f0f2f2', bright=1.3, grime=.15); wa = F('wall', '#e6e9e8', .6); shell(fl, wa, F('ceil', '#e9ecec', .7), z=.15); blue, yel = F('blue', '#17336b', .4), F('yel', '#f2b21b', .4); front(F('out', '#e9ecec', .4), wa, [(1.0, 2.6, .15, 2.6), (3.2, 8.5, .55, 2.6)], frame=alu); pane(3.2, 8.5, .55, 2.6, n=4); board(3, 1.0, 8.0, 2.8, 3.967, 3.2); FB.box((0, -.02, 0), (9, 0, .3), blue); FB.box((-.0, -.3, 2.72), (9, 0, 2.78), yel); FB.box((.8, -.5, 0), (2.8, 0, .15), F('stepm', '#8d9296', .7))
    [lamp(x, y, HT - .12, 2.4, 'y', 15, '#f2f9ff', 0) for x in (1.8, 4.6, 7.4) for y in (2.2, 5.4, 8.8)]
    # fridges on the left and the back
    rl = F('ledf', '#ffffff', .5, 34, '#e8f7ff'); fr = F('fridge', '#cfd6da', .4)
    B.box((0, 1.6, .15), (.75, 11.2, .4), fr); B.box((0, 1.6, 2.25), (.75, 11.2, 2.75), fr); B.quad((.76, 1.6, 2.3), (.76, 11.2, 2.3), (.76, 11.2, 2.7), (.76, 1.6, 2.7), F('fsg', '#2f8fd0', .4, 2.6)); shelves(.05, .62, 1.6, 11.2, (.45, .85, 1.25, 1.65), fr, '+x', bottles=.85, w=(.07, .10), hi=(.18, .3)); [B.box((.70, y - .02, .4), (.75, y + .02, 2.25), alu) for y in np.arange(1.6, 11.3, .8)]; [B.box((.62, y, .5), (.645, y + .02, 2.2), rl) for y in np.arange(1.65, 11.2, 1.6)]; GL.append([[.74, 1.6, .4], [.74, 11.2, .4], [.74, 11.2, 2.25], [.74, 1.6, 2.25]])
    B.box((.75, 11.3, 2.25), (9, 12, 2.75), fr); B.quad((.75, 11.29, 2.3), (9, 11.29, 2.3), (9, 11.29, 2.7), (.75, 11.29, 2.7), F('fsr', '#e0512a', .4, 2.4)); shelves(.8, 8.95, 11.35, 11.95, (.35, .78, 1.2, 1.62), fr, '-y', bottles=.35, w=(.09, .2), hi=(.12, .26)); B.box((.8, 11.36, 2.2), (8.95, 11.4, 2.24), rl)
    # gondolas
    for x0, x1, y0, y1 in ((2.9, 3.9, 2.9, 9.4), (5.3, 6.3, 7.9, 10.0)):
        B.box((x0, y0, .15), (x1, y1, .3), white); B.box(((x0 + x1) / 2 - .02, y0, .3), ((x0 + x1) / 2 + .02, y1, 1.72), white); shelves(x0, (x0 + x1) / 2 - .02, y0, y1, (.32, .70, 1.05, 1.38), white, '-x', bottles=.25, w=(.07, .2), hi=(.12, .28)); shelves((x0 + x1) / 2 + .02, x1, y0, y1, (.32, .70, 1.05, 1.38), white, '+x', bottles=.25, w=(.07, .2), hi=(.12, .28)); B.quad((x0 + .06, y0 - .012, .85), (x1 - .06, y0 - .012, .85), (x1 - .06, y0 - .012, 1.73), (x0 + .06, y0 - .012, 1.73), paper(20))
    # the counter
    B.box((5.95, 2.05, .15), (6.65, 6.35, 1.05), white); B.box((5.93, 2.0, .3), (5.95, 6.4, .5), yel); B.box((5.93, 2.0, .55), (5.95, 6.4, .9), blue); B.box((6.65, 5.75, .15), (9, 6.35, 1.05), white); B.box((5.88, 1.98, 1.05), (6.72, 6.42, 1.1), F('top', '#c9ced2', .3)); B.box((6.72, 5.7, 1.05), (9, 6.42, 1.1), F('top', '#c9ced2', .3)); mdl('CashRegister_01', (6.3, 4.0, 1.1), 90); mdl('CashRegister_01', (6.3, 2.7, 1.1), 90); goods(B, 7.0, 8.9, 5.85, 6.1, 1.1, q, w=(.06, .12), hi=(.1, .22)); B.box((6.0, 5.0, 1.1), (6.6, 5.7, 1.6), F('hot', '#d9753a', .4)); B.quad((5.99, 5.03, 1.14), (5.99, 5.67, 1.14), (5.99, 5.67, 1.56), (5.99, 5.03, 1.56), F('hotl', '#ffd080', .4, 5, '#ffb050')) if 0 else None; B.box((5.985, 5.05, 1.15), (6.0, 5.65, 1.55), F('hotl', '#ffd9a0', .4, 5, '#ffb860'))
    shelves(8.45, 8.95, .7, 5.3, (.95, 1.3, 1.65, 2.0), white, '-x', bottles=.1, w=(.05, .08), hi=(.09, .12)); B.box((8.4, .6, .15), (9, 5.4, .9), white); B.box((8.44, .7, 2.3), (8.9, 5.3, 2.6), F('cig', '#17336b', .4, 1.2)); pic(13, 6.7, 1.3, .8, .8, 'right'); pic(21, 7.8, 1.7, .9, .9, 'right'); pic(18, 9.6, 1.4, .8, .8, 'right'); pic(9, 3.4, 2.75, .6, .6, 'front'); pic(9 + 0, 8.2, 2.75, .5, .5, 'front')
    B.box((7.6, 7.0, .15), (8.95, 8.0, 1.5), F('copy', '#d4d8da', .5)); B.box((8.2, 8.5, .15), (8.95, 9.3, 1.7), F('atm', '#2a3f78', .4)); B.quad((8.19, 9.2, 1.2), (8.19, 8.6, 1.2), (8.19, 8.6, 1.6), (8.19, 9.2, 1.6), F('atms', '#6fd0ff', .3, 5)); mdl('WetFloorSign_01', (2.0, 1.6, .15), 20); mdl('security_camera_02', (8.7, .5, 3.2), 200); B.box((3.3, .3, .15), (5.6, .75, .9), white); [B.box((3.35 + i * .28, .35, .9), (3.6 + i * .28, .7, 1.2), GOODS[(i * 5) % 14]) for i in range(8)]
def jewel():
    fl = surf('floor', 'marble_01', 3, tint='#f0e8dc', bright=.75, grime=0); wa = F('wall', '#1d1a1c', .5); gold = F('gold', '#b0883e', .3); shell(fl, wa, F('ceil', '#2a2628', .7), z=.15); front(F('out', '#141214', .3), wa, [(5.1, 6.9, .15, 2.6), (.6, 4.5, .75, 2.6), (7.5, 11.4, .75, 2.6)], frame=gold); pane(.6, 4.5, .75, 2.6, n=2, m=gold); pane(7.5, 11.4, .75, 2.6, n=2, m=gold); board(4, 2.0, 10.0, 2.85, 3.85, 2.4, box=black); FB.box((4.9, -.55, 0), (7.1, 0, .15), F('stepm', '#5a5654', .4))
    vel, gem = F('velv', '#efe7dc', .8), [F('gem' + str(i), c, .1, e) for i, (c, e) in enumerate((('#e8f4ff', 5), ('#c8ffe8', 2), ('#ffd0d8', 2), ('#d8e0ff', 4)))]; led = F('led', '#ffffff', .5, 90, '#fff4e2')
    def case(x, y, w, d, lit=1):
        B.box((x - w / 2, y - d / 2, .15), (x + w / 2, y + d / 2, .92), black); B.box((x - w / 2 - .01, y - d / 2 - .01, .9), (x + w / 2 + .01, y + d / 2 + .01, .94), gold); B.box((x - w / 2 + .03, y - d / 2 + .03, .94), (x + w / 2 - .03, y + d / 2 - .03, .96), vel)
        for a in (-1, 1):
            for b in (-1, 1): B.box((x + a * (w / 2 - .012) - .008, y + b * (d / 2 - .012) - .008, .94), (x + a * (w / 2 - .012) + .008, y + b * (d / 2 - .012) + .008, 1.24), gold)
        B.box((x - w / 2, y - .015 if w > d else y - d / 2, 1.215), (x + w / 2 if w > d else x - w / 2 + .03, y + .015 if w > d else y + d / 2, 1.235), led) if 0 else [B.box((x - w / 2 + .01, y + s * (d / 2 - .025) - .01, 1.215), (x + w / 2 - .01, y + s * (d / 2 - .025) + .01, 1.235), led) for s in (-1, 1)]
        nx, ny = max(2, int(w / .26)), max(2, int(d / .26))
        for i in range(nx):
            for j in range(ny):
                cx, cy = x - w / 2 + (i + .5) * w / nx, y - d / 2 + (j + .5) * d / ny; t = q.random(); g = q.choice(gem)
                if t < .45: B.cyl((cx, cy, .96), (cx, cy, 1.09), .045, vel, 10, .028); B.cyl((cx, cy, 1.05), (cx, cy, 1.062), .045, gold, 12); B.cyl((cx, cy + .045, 1.05), (cx, cy + .045, 1.075), .014, g, 6)
                elif t < .8: B.box((cx - .07, cy - .06, .96), (cx + .07, cy + .06, 1.0), black); [B.cyl((cx + a, cy, 1.0), (cx + a, cy, 1.014), .016, q.choice(gem), 6) for a in (-.045, 0, .045)]
                else: B.cyl((cx, cy, .96), (cx, cy, 1.13), .05, vel, 10, .035); [B.cyl((cx + .05 * math.cos(a), cy + .05 * math.sin(a), 1.06), (cx + .05 * math.cos(a), cy + .05 * math.sin(a), 1.075), .008, g, 5) for a in np.linspace(0, 6.28, 9)]
        GL.append(['case', x - w / 2, y - d / 2, x + w / 2, y + d / 2, .94, 1.24])
    for x, y, a in K['cases']: case(x, y, .7, 2.0) if a in (0, 180) else case(x, y, 1.4, .7 if y > 8 else 1.4)
    B.box((3.0, 8.3, .15), (3.88, 9.0, 1.0), black); B.box((8.12, 8.3, .15), (9.0, 9.0, 1.0), black); B.box((5.32, 8.3, .15), (6.68, 9.0, 1.0), black); B.box((5.3, 8.28, 1.0), (6.7, 9.02, 1.03), gold); mdl('classic_laptop', (6.1, 8.6, 1.03), 180) if 0 else None
    for x, y in ((4, 4.3), (8, 4.3), (.8, 2.6), (.8, 5.9), (11.2, 2.6), (11.2, 5.9), (4.6, 8.65), (7.4, 8.65), (6, 6.4), (6, 1.8)): B.cyl((x, y, HT - .02), (x, y, HT), .11, F('spot', '#ffffff', .5, 420, '#ffe6c0'), 14); B.cyl((x, y, HT - .05), (x, y, HT - .0), .14, gold, 16)
    B.box((0, 10.4, .15), (12, 10.99, 3.4), wood('rw', '#2a1810')); label(4, (3.2, 10.38, 2.05), (8.8, 10.38, 2.05), (8.8, 10.38, 2.75), (3.2, 10.38, 2.75), 1.6); [B.box((x, 10.35, .6), (x + .02, 10.4, 3.2), gold) for x in (1.2, 2.4, 9.6, 10.8)]; [B.box((x, y, HT - .12), (x + 6, y + .03, HT - .09), F('cove', '#ffffff', .5, 50, '#ffcf8a')) for x in (3,) for y in (2.2, 7.4)]
    for s in (0, 1): X = .03 if not s else Wd - .03; [B.box((min(X, X + (.03 if not s else -.03)), y, .9), (max(X, X + (.03 if not s else -.03)), y + .9, 2.6), F('mir', '#5a5458', .1)) for y in (4.0, 7.2)]; pic(15, 2.0, 1.7, .9, .9, 'left' if not s else 'right')
    [B.box((x, .32, .75), (x + 3.3, .72, .8), vel) for x in (.9, 7.8)]
    for x0 in (.9, 7.8):
        for i in range(8): cx = x0 + .25 + i * .4; B.cyl((cx, .52, .8), (cx, .52, 1.02 + .1 * (i % 3)), .06, vel, 10, .035); [B.cyl((cx + .055 * math.cos(a), .52 + .055 * math.sin(a), .95), (cx + .055 * math.cos(a), .52 + .055 * math.sin(a), .965), .01, q.choice(gem), 5) for a in np.linspace(0, 6.28, 8)]
        B.box((x0, .3, 2.5), (x0 + 3.3, .34, 2.53), led)
    mdl('potted_plant_04', (.6, 9.5, .15), 0, 1.6); mdl('potted_plant_04', (11.4, 9.5, .15), 0, 1.6); mdl('modern_arm_chair_01', (2.0, 7.9, .15), 200); B.box((4.9, .3, .15), (7.1, 7.6, .156), F('runner', '#3a1420', .95))
def bank():
    fl = surf('floor', 'marble_01', 3, tint='#dfe6e8', bright=1.0, grime=0, sat=.35); wa = F('wall', '#d8d2c4', .7); shell(fl, wa, F('ceil', '#d6d0c2', .7), z=.15); st = surf('out', 'concrete_tile_facade', 3, tint='#a9b4b8', bright=.7, grime=.3); br = F('brass', '#a07a3c', .3); navy = F('navy', '#0f2a3a', .5); mw = wood('mah', '#4a2414'); front(st, wa, [(6.3, 8.7, .15, 2.9), (.9, 5.2, .7, 2.9), (9.8, 14.1, .7, 2.9)], frame=br); pane(.9, 5.2, .7, 2.9, n=3, m=br); pane(9.8, 14.1, .7, 2.9, n=3, m=br); board(5, 3.1, 11.9, 3.0, 4.1, 2.2, box=navy); FB.box((5.9, -.9, 0), (9.1, 0, .15), F('stepm', '#8d9496', .6)); [FB.cyl((x, -.18, .15), (x, -.18, 3.0), .16, st, 18) for x in (5.95, 9.05)]
    for x in (.35, 5.6, 9.4, 14.65): B.box((x - .2, 7.7, .15), (x + .2, 8.0, HT), wa) if x in (.35, 14.65) else None
    # ceiling lights and coffers
    [B.box((x, .3, HT - .16), (x + .12, 11.2, HT), F('cof', '#c4bba6', .7)) for x in (3.6, 7.44, 11.2)]; [B.box((0, y, HT - .16), (Wd, y + .12, HT), F('cof', '#c4bba6', .7)) for y in (2.4, 5.0, 7.6)]
    for x in (1.9, 5.6, 9.4, 13.2): [B.box((x - .45, y - .45, HT - .05), (x + .45, y + .45, HT - .02), F('pan', '#ffffff', .5, 20, '#fff0d8')) for y in (1.3, 3.8, 6.4, 9.8)]
    # tellers
    B.box((0, 8.05, .15), (11.4, 8.75, 1.15), mw); B.box((0, 8.0, 1.15), (11.4, 8.8, 1.2), F('mtop', '#d8d4cc', .2)); B.box((13.3, 8.05, .15), (15, 8.75, 1.15), mw); B.box((13.3, 8.0, 1.15), (15, 8.8, 1.2), F('mtop', '#d8d4cc', .2)); [B.box((x, 8.36, 1.2), (x + .06, 8.44, 2.4), br) for x in (0, 2.8, 5.6, 8.4, 11.34)]; B.box((0, 8.36, 2.4), (11.4, 8.44, 2.48), br)
    for i in range(4): x = .06 + i * 2.8; GL.append([[x, 8.4, 1.5], [x + 2.74, 8.4, 1.5], [x + 2.74, 8.4, 2.4], [x, 8.4, 2.4]]); B.box((x + 1.0, 8.5, 1.2), (x + 1.7, 8.55, 1.62), dark); B.box((x + 1.02, 8.55, 1.22), (x + 1.68, 8.56, 1.6), F('mon', '#7fc4ff', .3, 3)); B.box((x + 1.0, 8.02, 2.05), (x + 1.75, 8.34, 2.3), navy); label(i % 2 and 13 or 13, (x + 1.02, 8.015, 2.07), (x + 1.73, 8.015, 2.07), (x + 1.73, 8.015, 2.28), (x + 1.02, 8.015, 2.28), 1.4) if 0 else None; cone(x + 1.4, 7.8, 2.6, 40, '#ffd9a0', .16, br); mdl('modern_arm_chair_01', (x + 1.4, 9.6, .15), 180, .8) if 0 else None
    mdl('CashRegister_01', (4.0, 8.62, 1.2), 0) if 0 else None
    # lobby: queue ropes, writing desk, plants, sofas
    for x in (6.4, 8.6): [(B.cyl((x, y, .15), (x, y, 1.1), .02, br, 8), B.cyl((x, y, .15), (x, y, .17), .14, br, 14)) for y in (4.6, 5.8, 7.0)]; [B.cyl((x, y, .95), (x, y + 1.2, .95), .018, F('rope', '#7a1420', .9), 6) for y in (4.6, 5.8)]
    B.box((3.0, 3.1, .15), (5.0, 4.4, .95), mw); B.box((2.95, 3.05, .95), (5.05, 4.45, 1.0), F('mtop', '#d8d4cc', .2)); mdl('stationery_supplies', (3.6, 3.7, 1.0)); mdl('binder_notebook', (4.4, 3.8, 1.0), 15); mdl('sofa_02', (.85, 3.8, .15), 90); mdl('sofa_02', (14.2, 4.2, .15), -90); mdl('coffee_table_round_01', (12.6, 4.2, .15)) if 0 else None; mdl('pachira_aquatica_01', (.7, .9, .15)); mdl('pachira_aquatica_01', (14.3, .9, .15), 90); mdl('potted_plant_02', (14.5, 7.3, .15)); pic(14, 2.6, 1.3, 1.3, 1.3, 'left'); pic(14, 6.6, 1.3, 1.1, 1.1, 'right'); pic(16, 9.4, 1.6, .7, .7, 'left')
    # the wall with the vault, and what is in it
    B.box((0, 11.3, .15), (7.9, 11.9, HT), wa); B.box((10.3, 11.3, .15), (15, 11.9, HT), wa); B.box((7.9, 11.3, 2.75), (10.3, 11.9, HT), wa); label(5, (1.0, 11.29, 2.2), (7.0, 11.29, 2.2), (7.0, 11.29, 2.95), (1.0, 11.29, 2.95), .8)
    st2 = F('vst', '#8b939a', .35); c = Vector((9.1, 11.6, 1.45))
    for i in range(40): a0, a1 = i / 40 * 2 * math.pi, (i + 1) / 40 * 2 * math.pi; R0, R1 = 1.2, 1.32; f = lambda r, a, y: (c.x + r * math.cos(a), y, max(.15, c.z + r * math.sin(a))); B.quad(f(R0, a0, 11.22), f(R0, a1, 11.22), f(R1 + .2, a1, 11.22), f(R1 + .2, a0, 11.22), st2) ; B.quad(f(R0, a1, 11.22), f(R0, a0, 11.22), f(R0, a0, 11.98), f(R0, a1, 11.98), st2)
    for sx in (-1, 1):
        for i in range(12):   # corners between the round opening and the square one
            a0, a1 = [(-.75 + j / 12 * 1.55) for j in (i, i + 1)]; P = lambda a: (c.x + sx * 1.3 * math.cos(a), 11.24, max(.15, c.z + 1.3 * math.sin(a))); x = c.x + sx * 1.3; p0, p1 = P(a0), P(a1); B.quad(*[p0, (x, 11.24, p0[2]), (x, 11.24, p1[2]), p1][:: 1 if sx > 0 else -1], st2)
    vw = F('vwall', '#6a7278', .4); B.quad((4.2, 11.92, .15), (4.2, 17, .15), (4.2, 17, HT), (4.2, 11.92, HT), vw); [B.quad(*w, vw) for w in (((7.9, 11.905, .15), (4.2, 11.905, .15), (4.2, 11.905, HT), (7.9, 11.905, HT)), ((15, 11.905, .15), (10.3, 11.905, .15), (10.3, 11.905, HT), (15, 11.905, HT)))]
    # safe deposit boxes and money
    bx, kn = F('box', '#a3987a', .35), F('kn', '#3a3428', .4)
    for i in range(18):
        for j in range(8): x, z = 4.35 + i * .58, .25 + j * .38; B.box((x, 16.0, z), (x + .55, 16.04, z + .35), bx); B.box((x + .24, 15.985, z + .15), (x + .31, 16.0, z + .20), kn)
    B.box((4.2, 16.04, .15), (15, 17, HT), vw); gr, gold = F('cashm', '#7c9a72', .8), F('ingot', '#d8a93a', .25, .25, '#ffb93a')
    for x0, y0, x1, y1 in ((6.0, 13.2, 7.6, 14.6), (10.6, 13.2, 12.2, 14.6)):
        B.box((x0, y0, .15), (x1, y1, .25), wl)
        for i in range(6):
            for j in range(8):
                for k in range(q.choice((4, 5, 6))): a, b = x0 + .06 + i * .25, y0 + .05 + j * .165; B.box((a, b, .25 + k * .11), (a + .22, b + .145, .35 + k * .11), gr); B.box((a + .08, b - .002, .252 + k * .11), (a + .13, b + .147, .352 + k * .11), white)
    B.box((13.6, 12.2, .15), (14.9, 15.6, .55), steel); [B.box((13.7 + (k % 2) * .05 + i * .28, 12.3 + j * .16, .55 + k * .07), (13.93 + (k % 2) * .05 + i * .28, 12.42 + j * .16, .61 + k * .07), gold) for i in range(4) for j in range(19) for k in range(q.choice((2, 3, 4)))]
    [lamp(x, 14.0, HT - .1, 3.2, 'y', 14, '#dcecff', 0) for x in (6.8, 9.1, 11.4, 14)]; mdl('security_camera_01', (14.6, .6, 3.2), 200); mdl('security_camera_01', (.4, 7.5, 3.2), 45); B.box((12.6, 9.4, .15), (14.8, 10.6, .9), mw); mdl('classic_laptop', (13.6, 9.9, .9), 200); mdl('drawer_cabinet', (1.2, 10.8, .15), 180); mdl('drawer_cabinet', (2.4, 10.8, .15), 180); mdl('metal_office_desk', (5.2, 10.7, .15), 0)
def skyline():   # the harbour at night from high up: towers, bridge, cranes, and their light in the water. Drawn once into $WORK/skyline.png
    f = WORK + 'skyline.png'
    from PIL import Image, ImageFilter; W_, H_ = 4096, 1536; r = np.random.default_rng(11); y = np.linspace(0, 1, H_)[:, None, None]; a = np.zeros((H_, W_, 3), np.float32) + np.array((.016, .022, .042)) * (1 - y) + np.array((.10, .075, .11)) * np.clip(y * 1.9, 0, 1) ** 3; hz = int(H_ * .60)
    def box(x0, y0, x1, y1, c): a[max(0, int(y0)):max(0, int(y1)), max(0, int(x0)):max(0, int(x1))] = c
    for n, (lo, hi, w0, w1, base, wl_, st) in enumerate(((60, 300, 30, 80, .050, .16, 7), (100, 470, 50, 130, .034, .42, 9), (60, 330, 80, 190, .020, .85, 13))):
        x = -20
        while x < W_:
            w = r.integers(w0, w1); h = r.integers(lo, hi) * (1.35 if r.random() < .10 else 1) * (.45 + .75 * abs(math.sin(x / W_ * 5.1 + n * 1.3))); b = hz + 26 * n; box(x, b - h, x + w, b, np.array((.9, 1.0, 1.35)) * base); kind = r.random(); on = r.uniform(.12, .5); tone = np.array((1, .72, .40) if kind < .55 else (.72, .88, 1) if kind < .9 else (.5, 1, .8)); sy, sx = st, st * (.8 if kind < .7 else 1.4)
            for j in range(int((h - 8) / sy)):
                row = r.random() < .12
                for i in range(int((w - 6) / sx)):
                    if row or r.random() < on: v = r.uniform(.25, 1) * wl_; box(x + 4 + i * sx, b - h + 6 + j * sy, x + 4 + i * sx + sx * .55, b - h + 6 + j * sy + sy * .5, tone * v)
            if h > hi * .8: box(x + w / 2 - 1, b - h - 26, x + w / 2 + 1, b - h, base * 2); box(x + w / 2 - 3, b - h - 29, x + w / 2 + 3, b - h - 24, (2.6, .2, .14))
            if r.random() < .16: c = [(2.2, .3, .4), (.3, 1.2, 2.2), (2.2, 1.1, .2), (1.6, .3, 1.8)][r.integers(4)]; q_ = r.integers(20, 70); box(x + w * .2, b - h + 12, x + w * .2 + 12, b - h + 12 + q_, np.array(c) * wl_)
            x += w + r.integers(2, 26 + n * 26)
    # the bridge, with its lamps, and the cranes of the docks
    X = np.arange(500, 2300); Y = hz + 6 - 0 * X; [box(i, hz + 2, i + 1, hz + 9, (.05, .055, .07)) for i in X]; [box(t - 5, hz - 210, t + 5, hz + 30, (.06, .065, .085)) or box(t - 4, hz - 216, t + 4, hz - 208, (3, .25, .15)) for t in (900, 1900)]; [box(i, hz - 200 + 190 * (1 - abs((i - 1400) / 500)) ** .5 * 1 if 900 < i < 1900 else hz - 200 + 200 * min(1, abs((i - (900 if i < 1400 else 1900)) / 400)), i + 2, (hz - 200 + 190 * (1 - abs((i - 1400) / 500)) ** .5 if 900 < i < 1900 else hz - 200 + 200 * min(1, abs((i - (900 if i < 1400 else 1900)) / 400))) + 3, (.5, .42, .30) if i % 24 < 5 else (.09, .09, .11)) for i in range(500, 2300, 2)]; [box(i, hz - 4, i + 4, hz + 2, (2.2, 1.5, .7)) for i in range(510, 2300, 46)]
    for t in range(2700, 3900, 210): h = r.integers(210, 290); [box(t + k, hz + 60 - h, t + k + 9, hz + 60, (.045, .026, .022)) for k in (0, 60)]; box(t - 120, hz + 60 - h, t + 130, hz + 68 - h, (.06, .034, .028)); box(t + 25, hz - 20 - h, t + 33, hz + 60 - h, (.05, .03, .025)); box(t - 122, hz + 54 - h, t - 114, hz + 60 - h, (3, .3, .15)); box(t + 24, hz - 28 - h, t + 34, hz - 20 - h, (3, .3, .15)); [box(t + k, hz + 70 - h, t + k + 8, hz + 76 - h, (3, 2.4, 1.5)) for k in (-60, 20, 90)]
    for i in range(70): x = 2600 + r.integers(0, 1500); c = [(.10, .03, .025), (.025, .05, .08), (.03, .07, .05), (.10, .07, .02)][r.integers(4)]; z = hz + 40 + 16 * r.integers(0, 4); box(x, z, x + 40, z + 15, c)
    # water: the picture above, upside down, drawn out long and broken up
    w0 = hz + 104; n = H_ - w0; src = a[np.clip(w0 - (np.arange(n) * 1.5).astype(int) - 40, 0, w0 - 1)]; from scipy.ndimage import gaussian_filter as gf; src = gf(src, (26, 3, 0)); rp = gf(r.random((n, W_)), (1.2, 9)); rp = (rp - rp.min()) / (rp.max() - rp.min()); a[w0:] = src * (.35 + 1.6 * np.clip(rp - .38, 0, 1)[..., None] * 2.2) + np.array((.010, .014, .024))
    g = gf(a, (7, 7, 0)) * .5 + gf(a, (34, 34, 0)) * .55; a = a + g; a = np.clip(1 - np.exp(-a * 1.5), 0, 1) ** (1 / 2.2); Image.fromarray((a * 255).astype(np.uint8)).save(f); return f
def view(p0, p1, z0, z1, u0, u1, e=1.7):   # a window's worth of the skyline: from corner p0 to p1, seen from inside
    n = 'S9sky'; m = bpy.data.materials.get(n)
    if not m: m, N, b = new(n); c = N.img(skyline(), N('TexCoord').outputs['UV']).outputs[0]; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = 1; N.link(c, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = e
    B.quad((*p0, z0), (*p1, z0), (*p1, z1), (*p0, z1), m, uv=[(u0, 0), (u1, 0), (u1, 1), (u0, 1)])
def office():
    fl = surf('floor', 'marble_01', 3, tint='#3c4046', bright=.55, grime=.05); pn = surf('panel', 'dark_wooden_planks', 2.2, tint='#c9a78a', bright=.62, grime=0, sat=.9); ce = F('ceil', '#26282c', .8); mw, br, lea = wood('mah', '#3a1a10'), F('brass', '#b08a48', .3), F('leather', '#1c1512', .4); fr = F('mull', '#101216', .4); z = .15; X, Y = Wd, Dp
    B.quad((0, 0, z), (X, 0, z), (X, Y, z), (0, Y, z), fl); B.quad((0, Y, HT), (X, Y, HT), (X, 0, HT), (0, 0, HT), ce); B.quad((0, 0, z), (0, Y, z), (0, Y, HT), (0, 0, HT), pn); B.quad((X, 0, z), (0, 0, z), (0, 0, HT), (X, 0, HT), pn)
    # two walls of glass, and the harbour behind them
    for x in np.linspace(0, X, 6): B.box((x - .05, Y - .10, z), (x + .05, Y, HT), fr)
    for y in np.linspace(0, Y, 6): B.box((X - .10, y - .05, z), (X, y + .05, HT), fr)
    [(B.box((0, Y - .12, a), (X, Y, b), fr), B.box((X - .12, 0, a), (X, Y, b), fr)) for a, b in ((z, .42), (2.92, 3.02), (3.46, HT))]
    view((-4, Y + 2.2), (X + 2.3, Y + 2.2), -2.9, 5.6, 0, .62); view((X + 2.2, Y + 2.3), (X + 2.2, -4), -2.9, 5.6, .62, 1.0 if 0 else .02)
    # panelled wall: upright battens, brass line, shelves with books and bottles, pictures
    [B.box((0, y - .03, z), (.03, y + .03, HT), mw) for y in np.arange(.6, Y, .9)]; B.box((0, 0, 1.0), (.035, Y, 1.03), br); [B.box((x - .03, 0, z), (x + .03, .03, HT), mw) for x in np.arange(2.2, X, .9)]; B.box((.5, 0, z), (1.6, .05, 2.5), mw); B.box((.44, 0, z), (.50, .07, 2.56), br); B.box((1.6, 0, z), (1.66, .07, 2.56), br); B.box((.44, 0, 2.5), (1.66, .07, 2.56), br); B.cyl((1.48, .05, 1.15), (1.48, .13, 1.15), .025, br, 10)
    mdl('sofa_02', (.62, 6.4, z), 90); mdl('side_table_01', (.55, 4.9, z)); mdl('desk_lamp_arm_01', (.55, 4.9, .70), 40, .8) if 0 else None; [mdl('hanging_picture_frame_0' + str(1 + i % 2), (.05, 5.6 + i * .95, 1.9), 90, 1.3) for i in range(3)]
    B.box((.05, .5 + 1.2, z), (.55, 2.9, 1.0), mw); B.box((.05, 1.66, 1.0), (.58, 2.94, 1.04), F('btop', '#0e0f11', .15)); mdl('wine_bottles_01', (.3, 2.0, 1.04), 90); [B.cyl((.30 + .05 * (i % 2), 2.35 + i * .1, 1.04), (.30 + .05 * (i % 2), 2.35 + i * .1, 1.13), .034, F('gl', '#5f6f78', .1), 12) for i in range(4)]; B.cyl((.28, 2.8, 1.04), (.28, 2.8, 1.25), .05, F('dec', '#7a3f10', .1, .15, '#a85a14'), 14); B.cyl((.28, 2.8, 1.25), (.28, 2.8, 1.33), .02, F('gl', '#5f6f78', .1), 10)
    # the carpet that nobody may drip on
    B.box((2.5, 1.7, z), (7.7, 7.7, z + .012), F('rug0', '#8a6a34', .95)); B.box((2.58, 1.78, z + .012), (7.62, 7.62, z + .014), F('rug1', '#2c0d12', .95)); B.box((2.85, 2.05, z + .014), (7.35, 7.35, z + .016), F('rug2', '#8a6a34', .95)); B.box((2.89, 2.09, z + .016), (7.31, 7.31, z + .018), F('rug3', '#3a1016', .95))
    # the desk
    B.box((4.95, 5.55, z), (5.45, 6.35, .74), mw, bev=.01) if 0 else B.box((4.95, 5.55, z), (5.45, 6.35, .74), mw); B.box((6.75, 5.55, z), (7.25, 6.35, .74), mw); B.box((5.45, 5.6, z + .12), (6.75, 5.65, .74), mw); B.box((4.88, 5.48, .74), (7.32, 6.42, .79), mw); B.box((5.4, 5.62, .79), (6.8, 6.3, .793), F('blot', '#13241c', .6)); [B.box((x, 5.53, zz), (x + .40, 5.55, zz + .24), F('drw', '#4a2416', .45)) or B.box((x + .14, 5.51, zz + .11), (x + .26, 5.53, zz + .13), br) for x in (5.0, 6.8) for zz in (.20, .47)]
    mdl('modern_arm_chair_01', (6.1, 7.45, z), 180, 1.05); mdl('binder_notebook', (6.95, 5.85, .79), 20); mdl('stationery_supplies', (7.05, 6.2, .79)); mdl('standing_picture_frame_01', (5.1, 6.2, .79), 200)
    B.cyl((6.95, 6.05, .79), (6.95, 6.05, .81), .08, br, 20); B.cyl((6.95, 6.05, .81), (6.95, 6.05, 1.08), .011, br, 8); B.box((6.78, 5.98, 1.08), (7.12, 6.12, 1.16), F('shade', '#0f4a34', .25, .8, '#1f8a5a')); B.box((6.80, 6.0, 1.072), (7.10, 6.10, 1.08), F('deskb', '#ffffff', .5, 55, '#ffc27a'))
    mdl('mid_century_lounge_chair', (8.15, 3.6, z), -70); mdl('mid_century_lounge_chair', (8.1, 1.9, z), -110); mdl('side_table_01', (8.35, 2.75, z)); mdl('pachira_aquatica_01', (8.3, 7.75, z)); mdl('pachira_aquatica_01', (.55, 7.85, z)); mdl('potted_plant_01', (8.45, .5, z))
    # a ship in a glass case, on a stand
    B.box((2.0, .10, z), (3.4, .55, .95), mw); H_ = F('hull', '#7a1f1b', .4); [B.quad(*q_, H_) for q_ in (((2.15, .30, 1.0), (3.2, .22, 1.0), (3.2, .22, 1.10), (2.05, .30, 1.12)), ((3.2, .40, 1.0), (2.15, .34, 1.0), (2.05, .34, 1.12), (3.2, .40, 1.10)), ((3.2, .22, 1.0), (3.2, .40, 1.0), (3.2, .40, 1.10), (3.2, .22, 1.10)))]; B.box((2.2, .24, 1.10), (3.18, .38, 1.12), F('deck', '#8a7a5a', .6)); B.box((2.95, .25, 1.12), (3.12, .37, 1.26), white); [B.box((2.3 + i * .12, .25, 1.12), (2.41 + i * .12, .37, 1.17 + .025 * (i % 3)), GOODS[i % 6]) for i in range(5)]; B.box((1.98, .08, .95), (3.42, .57, .98), br)
    # little light: lamps along the panels, a few spots in the ceiling
    [B.box((.035, y - .05, 2.05), (.10, y + .05, 2.35), F('sconce', '#ffffff', .4, 16, '#ffb870')) for y in (3.45, 4.35 + .0, 7.95)]; [B.cyl((x, y, HT - .012), (x, y, HT - .004), .06, F('spot', '#ffffff', .5, 85, '#ffdcae'), 14) for x, y in ((3.6, 3.0), (6.1, 3.2), (4.4, 6.6), (6.4, 6.0), (2.4, .5), (2.9, .5))]
    light('AREA', (X / 2, Y + 1.2, 2.2), 150, '#6f8fd8', (X / 2, 0, .8), 6); light('AREA', (X + 1.2, Y / 2, 2.2), 110, '#7a86d0', (0, Y / 2, .8), 6)
def ward():
    fl = surf('floor', 'terrazzo_tiles', 2, tint='#a9bab6', bright=.8, grime=.25); wu = F('wall', '#b9c9c4', .7); wd_ = F('walld', '#4f7f7a', .55); z = .15; X, Y = Wd, Dp; shell(fl, wu, F('ceil', '#a9b2b0', .8), z=z); B.quad((X, 0, z), (0, 0, z), (0, 0, HT), (X, 0, HT), wu); cr = F('chrome', '#c8ced2', .25); sh = F('sheet', '#e6ebea', .8)
    for q_ in (((0, Y - .012, z), (X, Y - .012, z), (X, Y - .012, 1.25), (0, Y - .012, 1.25)), ((.012, 0, z), (.012, Y, z), (.012, Y, 1.25), (.012, 0, 1.25)), ((X - .012, Y, z), (X - .012, 0, z), (X - .012, 0, 1.25), (X - .012, Y, 1.25)), ((X, .012, z), (0, .012, z), (0, .012, 1.25), (X, .012, 1.25))): B.quad(*q_, wd_)
    B.box((0, Y - .03, 1.25), (X, Y, 1.30), F('rail_', '#d9e2df', .5)); B.box((0, 0, 1.25), (.03, Y, 1.30), F('rail_', '#d9e2df', .5)); B.box((X - .03, 0, 1.25), (X, Y, 1.30), F('rail_', '#d9e2df', .5))
    B.box((.5, .0, z), (1.6, .06, 2.45), F('dr', '#7fa9a2', .5)); B.box((.42, 0, z), (.5, .08, 2.53), white); B.box((1.6, 0, z), (1.68, .08, 2.53), white); B.box((.42, 0, 2.45), (1.68, .08, 2.53), white); B.box((1.30, .06, 1.45), (1.50, .065, 2.1), F('drw', '#c9dfe6', .3, .8, '#bfe0e6')); B.cyl((1.48, .06, 1.15), (1.48, .13, 1.15), .02, cr, 8)
    # the bed: frame, wheels, mattress, raised rails, pillow, and a blanket over whoever lies in it
    x0, x1, y0, y1 = 3.62, 4.58, 2.36, 4.72; [B.cyl((x, y, z), (x, y, z + .13), .06, black, 14, 0) or B.cyl((x, y, z + .10), (x, y, z + .32), .02, cr, 8) for x in (x0 + .08, x1 - .08) for y in (y0 + .15, y1 - .2)]; B.box((x0, y0, z + .30), (x1, y1, z + .37), cr); B.box((x0 + .01, y0 + .02, z + .37), (x1 - .01, y1 - .02, z + .555), sh)
    for y, h in ((y0 - .03, .95), (y1, 1.12)): B.cyl((x0 + .02, y, z + .2), (x0 + .02, y, z + h), .018, cr, 8); B.cyl((x1 - .02, y, z + .2), (x1 - .02, y, z + h), .018, cr, 8); B.box((x0, y - .015, z + .52), (x1, y + .015, z + h), F('hb', '#dfe7e4', .5))
    for x in (x0 - .02, x1 + .02): [B.cyl((x, a, z + .55), (x, a, z + .80), .010, cr, 6) for a in (3.35, 3.65, 3.95)]; B.cyl((x, 3.30, z + .80), (x, 4.0, z + .80), .014, cr, 8)
    n, k = 14, 18; pl = lambda i, j, xa, xb, ya, yb, zz: (xa + (xb - xa) * i / n, ya + (yb - ya) * j / k, zz)
    def cloth_(xa, xb, ya, yb, h, m): [B.quad(*[pl(a, b, xa, xb, ya, yb, h(a / n, b / k)) for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))], m, smooth=1) if 0 else B.quad(*[pl(a, b, xa, xb, ya, yb, h(a / n, b / k)) for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))], m) for i in range(n) for j in range(k)]
    cloth_(x0 + .14, x1 - .14, 4.26, 4.66, lambda u, v: z + .555 + .13 * (max(0, math.sin(u * math.pi)) * max(0, math.sin(v * math.pi))) ** .45 - .045 * math.exp(-((u - .5) / .22) ** 2 - ((v - .4) / .4) ** 2), sh)
    bl = F('blanket', '#5f8f9f', .9); bod = lambda v: .20 + .07 * math.exp(-((v - .10) / .07) ** 2) + .03 * math.sin(v * 5) + .05 * max(0, v - .5); cloth_(x0 - .05, x1 + .05, y0 + .02, 3.86, lambda u, v: z + .56 + bod(v) * max(0, 1 - abs((u - .5) / .36) ** 2.6) + .012 * math.sin(u * 19 + v * 7) * math.sin(v * 23) - (.24 if u in (0, 1) else 0), bl); B.box((x0 - .02, 3.80, z + .55), (x1 + .02, 3.92, z + .60), sh) if 0 else None
    # beside it: monitor, drip, bell, table
    B.cyl((3.18, 4.62, z), (3.18, 4.62, 1.95), .014, cr, 8); [B.cyl((3.18, 4.62, z + .03), (3.18 + .26 * math.cos(t), 4.62 + .26 * math.sin(t) * .8, z + .03), .012, cr, 6) for t in np.arange(5) * 1.256]; B.cyl((3.06, 4.62, 1.95), (3.30, 4.62, 1.95), .007, cr, 6); B.box((3.02, 4.605, 1.60), (3.14, 4.635, 1.90), F('drip', '#cfe0e2', .15, .12, '#dff2f4')); B.cyl((3.08, 4.62, 1.60), (3.55, 4.40, .95), .003, F('hose', '#c9d9dc', .3), 5)
    B.box((4.95, 4.45, 1.55), (5.42, 4.80, 1.92), F('mon_', '#dfe5e6', .4)); B.box((4.98, 4.442, 1.60), (5.30, 4.45, 1.89), F('scr', '#061a16', .1, .25, '#0a4a3a')); [B.box((4.99 + i * .0148, 4.437, 1.80 + .05 * (abs(i % 10 - 5) == 0) - .02 * (i % 10 == 6)), (5.005 + i * .0148, 4.442, 1.805 + .05 * (abs(i % 10 - 5) == 0) - .02 * (i % 10 == 6) + (.05 if i % 10 in (4, 5) else 0)), F('ecg', '#4dff9a', .4, 9, '#3dff8a')) for i in range(20)]; [B.box((4.99 + i * .0148, 4.437, 1.70 + .012 * math.sin(i * .9)), (5.005 + i * .0148, 4.442, 1.704 + .012 * math.sin(i * .9)), F('spo', '#5ac8ff', .4, 7, '#4ab8ff')) for i in range(20)]; B.box((5.33, 4.442, 1.62), (5.40, 4.45, 1.70), F('red_', '#ff5030', .4, 3, '#ff4020')); B.box((5.12, 4.6, 1.2), (5.24, 4.9, 1.55), cr)
    B.box((4.85, 4.35, z), (5.35, 4.80, .88), F('nst', '#d9e2df', .5)); [B.box((4.87, 4.34, z + .06 + i * .23), (5.33, 4.35, z + .26 + i * .23), white) or B.box((5.04, 4.325, z + .15 + i * .23), (5.16, 4.34, z + .17 + i * .23), cr) for i in range(3)]; mdl('potted_plant_04', (5.22, 4.62, .88), 0, .7); B.cyl((4.97, 4.5, .88), (4.97, 4.5, 1.0), .034, F('cup', '#e9eff0', .2), 14)
    # a stool for the one who waits, a chair, the curtain, a window with half-closed blinds, a cupboard and a basin
    B.cyl((3.10, 3.55, z), (3.10, 3.55, z + .43), .025, cr, 10); B.cyl((3.10, 3.55, z), (3.10, 3.55, z + .03), .20, cr, 20); B.cyl((3.10, 3.55, z + .40), (3.10, 3.55, z + .46), .18, F('seat', '#2b3a3e', .5), 22); mdl('dining_chair_02', (6.4, 4.3, z), 200); B.cyl((2.35, 1.9, 2.55), (5.9, 1.9, 2.55), .012, cr, 6) if 0 else None
    cu = F('curt', '#7fb3ab', .85); [B.quad((5.95 + .05 * math.sin(i * 1.7), 2.6 + i * .06, z + .25), (5.95 + .05 * math.sin((i + 1) * 1.7), 2.66 + i * .06, z + .25), (5.95 + .04 * math.sin((i + 1) * 1.7), 2.66 + i * .06, 2.62), (5.95 + .04 * math.sin(i * 1.7), 2.6 + i * .06, 2.62), cu) or B.quad((5.952 + .05 * math.sin((i + 1) * 1.7), 2.66 + i * .06, z + .25), (5.952 + .05 * math.sin(i * 1.7), 2.6 + i * .06, z + .25), (5.952 + .04 * math.sin(i * 1.7), 2.6 + i * .06, 2.62), (5.952 + .04 * math.sin((i + 1) * 1.7), 2.66 + i * .06, 2.62), cu) for i in range(36)]; B.cyl((5.95, .3, 2.65), (5.95, Y, 2.65), .014, cr, 8)
    view((1.0, Y - .02), (2.6, Y - .02), 1.42, 2.72, .30, .52, 1.7); [B.box((a, Y - .10, 1.36), (b, Y, 2.78), white) for a, b in ((.93, 1.0), (2.6, 2.67), (1.77, 1.82))]; [B.box((.93, Y - .10, a), (2.67, Y, b), white) for a, b in ((1.34, 1.42), (2.72, 2.80))]; [B.box((1.0, Y - .09, 2.68 - i * .052), (2.6, Y - .06, 2.684 - i * .052), F('blind', '#c4cfcc', .6)) for i in range(15)]
    B.box((6.3, .02, z), (7.38, .45, .95), F('nst', '#d9e2df', .5)); B.box((6.26, 0, .95), (7.4, .48, .99), cr); B.box((6.6, .10, .97), (7.05, .38, .995), F('basin', '#8f9a9e', .2)); B.cyl((6.82, .06, .99), (6.82, .06, 1.22), .012, cr, 8); B.cyl((6.82, .06, 1.22), (6.82, .20, 1.20), .010, cr, 8); B.box((6.3, .02, 1.6), (7.38, .30, 2.3), white); mdl('all_purpose_cleaner', (7.2, .25, .99)); mdl('wall_clock', (3.0, .06, 2.4), 180); mdl('korean_fire_extinguisher_01', (2.1, .15, z)); label(7, (3.3, .02, 1.75), (3.3, .02, 1.75), (3.3, .02, 1.75), (3.3, .02, 1.75)) if 0 else None; pic(17, .5, 1.6, .7, .7, 'left', dim=.7) if 0 else None
    B.box((3.45, Y - .10, 2.10), (4.75, Y, 2.18), F('bedl', '#ffffff', .5, 26, '#ffe6bf')); B.box((3.40, Y - .13, 2.18), (4.80, Y, 2.24), white); lamp(1.9, 2.3, HT - .1, 1.2, 'x', 7, '#d6f0ea', 0); lamp(6.6, 2.4, HT - .1, 1.2, 'y', 5, '#d6f0ea', 0)
def lobby(i, wall, accent, desk):
    fl = surf('floor', 'interior_tiles', 2, tint='#dfe4e6', bright=.9, grime=.1); wa = F('wall', wall, .6); shell(fl, wa, F('ceil', '#dfe3e4', .7), z=.15); ac = F('acc', accent, .45); front(surf('out', 'concrete_tile_facade', 3, tint='#b9bfc2', bright=.75, grime=.3), wa, [(5.9, 9.1, .15, 2.7), (.8, 5.2, .7, 2.7), (9.8, 14.2, .7, 2.7)], frame=alu); pane(.8, 5.2, .7, 2.7, n=4); pane(9.8, 14.2, .7, 2.7, n=4); pane(5.9, 9.1, .15, 2.7, n=4); board(i, 2.7, 12.3, 2.9, 4.1, 2.0); FB.box((5.4, -.9, 0), (9.6, 0, .15), F('stepm', '#8d9496', .6)); [lamp(x, 2.0, HT - .1, 2.6, 'x', 13, '#eef7ff', 0) for x in (2.6, 7.5, 12.4)]
    B.box((4.4, 2.5, .15), (10.6, 3.1, 1.15), ac); B.box((4.35, 2.45, 1.15), (10.65, 3.15, 1.2), white); label(i, (5.0, 2.49, .45), (10.0, 2.49, .45), (10.0, 2.49, 1.07), (5.0, 2.49, 1.07)); label(i, (4.0, 3.97, 1.9), (11.0, 3.97, 1.9), (11.0, 3.97, 2.775), (4.0, 3.97, 2.775), 1); mdl('modular_street_seating', (2.6, 3.2, .15), 0) if 0 else None; [mdl('dining_chair_02', (1.1 + k * .75, 3.3, .15), 0) for k in range(4)]; [mdl('dining_chair_02', (11.6 + k * .75, 3.3, .15), 0) for k in range(4)]; mdl('pachira_aquatica_01', (.6, 1.0, .15)); mdl('pachira_aquatica_01', (14.4, 1.0, .15), 90)
def station(): lobby(6, '#c9d2dc', '#1d3560', 1); r = F('beacon', '#ff3020', .4, 14, '#ff2010'); [FB.cyl((x, -.3, 2.55), (x, -.3, 2.8), .11, r, 14) for x in (5.55, 9.45)]; [FB.cyl((x, -.3, 2.5), (x, -.3, 2.55), .13, dark, 14) for x in (5.55, 9.45)]; [FB.cyl((x, 0, 2.6), (x, -.3, 2.52), .02, dark, 6) for x in (5.55, 9.45)]
def clinic(): lobby(7, '#dcefe9', '#0d6b58', 1)
globals()[KIND]()
room = put(B.mesh('room')); face = put(FB.mesh('front')); sc.view_layers[0].update()
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.30, .38, .62, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .10
# the street outside: a lamp and the glow of the signs across the road
for x in (Wd * .15, Wd * .85): light('SPOT', (x, -4.2, 7.4), 950, '#ffc07a', (x, -4.2, 0), .14, spot_size=2.5, spot_blend=.8)
light('AREA', (Wd / 2, -14, 5), 420, '#c8d4ff', (Wd / 2, 0, 2), 8); st_ = Build(); st_.quad((-20, -30, -.01), (Wd + 20, -30, -.01), (Wd + 20, 0, -.01), (-20, 0, -.01), F('street', '#35363a', .5)); street = put(st_.mesh('street'))
if WHAT == 'look':
    a = [float(v) for v in sys.argv[3:]] or [Wd / 2 - 1, .6, 2.2, Wd / 2 + 1, Dp, 1.2]
    for g in GL: pass
    cam(a[:3], a[3:6], a[6] if len(a) > 6 else 17); render(f'{WORK}look_{KIND}{os.environ.get("TAG", "")}.png', 800, 450, 20, look='AgX - Punchy', exposure=.2, thr=.06); sys.exit()
# ---------------------------------------------------------------- one mesh, one picture
dg = bpy.context.evaluated_depsgraph_get(); VV, TT, UU, MM, SS, mats, nv = [], [], [], [], [], [], 0; PG, SC, np_ = [], [], 0
for o in [room, face, *OB]:   # put together by hand: Blender's own join trips over some of the scanned models
    e = o.evaluated_get(dg); x = e.to_mesh(); x.calc_loop_triangles(); n, k = len(x.vertices), len(x.loop_triangles); co = np.empty(n * 3, np.float32); x.vertices.foreach_get('co', co); W4 = np.array(o.matrix_world); co = co.reshape(-1, 3) @ W4[:3, :3].T + W4[:3, 3]; tv = np.empty(k * 3, np.int32); x.loop_triangles.foreach_get('vertices', tv); tl = np.empty(k * 3, np.int32); x.loop_triangles.foreach_get('loops', tl); tp = np.empty(k, np.int32); x.loop_triangles.foreach_get('polygon_index', tp)
    pm = np.zeros(len(x.polygons), np.int32); x.polygons.foreach_get('material_index', pm); ps = np.zeros(len(x.polygons), bool); x.polygons.foreach_get('use_smooth', ps); u = np.zeros(len(x.loops) * 2, np.float32); x.uv_layers and x.uv_layers[0].uv.foreach_get('vector', u); mm = []
    for m in o.data.materials:
        if m not in mats: mats.append(m)
        mm.append(mats.index(m))
    if o in OB: _, first, inv = np.unique(np.round(co * 20000).astype(np.int64), axis=0, return_index=True, return_inverse=True); co = co[first]; tv = inv.ravel()[tv]   # close the seams
    VV.append(co); TT.append(tv + nv); nv += len(co); UU.append(u.reshape(-1, 2)[tl]); MM.append(np.array(mm or [0])[np.minimum(pm[tp], max(len(mm) - 1, 0))]); SS.append(ps[tp]); PG.append(tp + np_); np_ += len(ps); SC.append(np.full(k, o in OB)); e.to_mesh_clear()
VV, TT, UU, MM, SS, PG, SC = map(np.concatenate, (VV, TT, UU, MM, SS, PG, SC)); T3 = TT.reshape(-1, 3); ok = (T3[:, 0] != T3[:, 1]) & (T3[:, 1] != T3[:, 2]) & (T3[:, 0] != T3[:, 2]); T3 = T3[ok]; UU = UU.reshape(-1, 6)[ok]; MM = MM[ok]; SS = SS[ok]; PG = PG[ok]; SC = SC[ok]; [bpy.data.objects.remove(o) for o in [room, face, *OB]]
# leave out whatever nobody can ever see: undersides, backs, the inside of piles
from mathutils.bvhtree import BVHTree; bv = BVHTree.FromPolygons(VV.tolist(), T3.tolist()); rg = np.random.default_rng(3); eyes = []; fz = 0 if K.get('drive') else .15
while K['door'] and len(eyes) < 420: x, y = rg.uniform(.25, Wd - .25), rg.uniform(.25, Dp - .25); any(a - .15 < x < c + .15 and b - .15 < y < d + .15 for a, b, c, d in K['solid']) or eyes.append((x, y, fz + rg.choice((.5, 1.0, 1.6, 1.7, 2.0, 2.6))))
eyes += [(rg.uniform(-7, Wd + 7), -rg.uniform(.7, 13), rg.choice((.6, 1.6, 2.2, 4, 7))) for _ in range(260)]; eyes = np.array(eyes); P3 = VV[T3]; nn = np.cross(P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0]); seen = np.zeros(len(T3), bool); rc = bv.ray_cast
for i in range(len(T3)):
    pk = eyes[rg.integers(0, len(eyes), 130)]; a, b = rg.random((2, 130)); f = a + b > 1; a[f], b[f] = 1 - a[f], 1 - b[f]; pt = P3[i, 0] + a[:, None] * (P3[i, 1] - P3[i, 0]) + b[:, None] * (P3[i, 2] - P3[i, 0]); dv = pt - pk; L = np.linalg.norm(dv, axis=1); fc = SC[i] | (dv @ nn[i] < 0)
    for e, d, l in zip(pk[fc], (dv / L[:, None])[fc], L[fc]):
        if rc(e, d, l - .004)[0] is None: seen[i] = 1; break
kp = np.isin(PG, np.unique(PG[seen])); vs = np.zeros(len(VV), bool); vs[T3[seen & SC]] = 1; kp |= SC & vs[T3].any(1); print('seen', int(kp.sum()), 'of', len(kp), flush=True); T3, UU, MM, SS = T3[kp], UU[kp], MM[kp], SS[kp]; us, iv = np.unique(T3, return_inverse=True); VV, T3 = VV[us], iv.reshape(-1, 3)
me = bpy.data.meshes.new('room'); me.from_pydata(VV, [], T3.tolist()); [me.materials.append(m) for m in mats]; me.polygons.foreach_set('material_index', MM.astype(np.int32)); me.polygons.foreach_set('use_smooth', SS); l0 = me.uv_layers.new(name='UVMap'); l0.uv.foreach_set('vector', UU.ravel().astype(np.float32)); me.set_sharp_from_angle(angle=math.radians(42)); me.update(); room = put(me, 'room'); bpy.context.view_layer.objects.active = room; room.select_set(True)
for m in me.materials:   # metal has no colour of its own in a baked picture, so make it paint
    if not m or not m.node_tree: continue
    for n in m.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            for l in list(n.inputs['Metallic'].links): m.node_tree.links.remove(l)
            n.inputs['Metallic'].default_value = 0; n.inputs['Alpha'].default_value = 1; [m.node_tree.links.remove(l) for l in list(n.inputs['Alpha'].links)]
uv = me.uv_layers.new(name='atlas'); me.uv_layers.active = uv; me.uv_layers['UVMap'].active_render = True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
# signs and papers get more room in the picture, ceilings and the insides of things less
uv = me.uv_layers['atlas']; nl = len(me.loops); U = np.empty(nl * 2, np.float32); uv.uv.foreach_get('vector', U); U = U.reshape(-1, 2); mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); names = [m.name if m else '' for m in me.materials]
import scipy.sparse as sp, scipy.sparse.csgraph as cg
T = np.arange(nl).reshape(-1, 3); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); key = np.round(np.c_[vi, U * 20000]).astype(np.int64); _, idv = np.unique(key, axis=0, return_inverse=True); idv = idv.ravel(); g = sp.coo_matrix((np.ones(len(T) * 2), (np.r_[idv[T[:, 0]], idv[T[:, 1]]], np.r_[idv[T[:, 1]], idv[T[:, 2]]])), shape=(idv.max() + 1,) * 2); _, comp = cg.connected_components(g, False); isl = comp[idv]
big = np.array([2.6 if n[:1] == 'S' and n[1:2].isdigit() else .55 if n == 'ceil' else .75 if n in ('out', 'wall') else 1 for n in names], np.float32); 
for k in np.unique(mi):
    if big[k] == 1: continue
    for c in np.unique(isl[np.repeat(mi == k, 3)]): s = isl == c; m = U[s].mean(0); U[s] = m + (U[s] - m) * big[k]
uv.uv.foreach_set('vector', U.ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', margin_method='FRACTION', margin=.0012, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT'); uv = me.uv_layers['atlas']   # leaving edit mode makes new layers: look it up again
print('faces', len(me.polygons), flush=True)
if WHAT == 'bake':
    import time; SZ = int(os.environ.get('SZ', 2048)); sc.render.engine = 'CYCLES'; c = sc.cycles; c.use_light_tree = True; c.max_bounces = 5; c.diffuse_bounces = 4; c.sample_clamp_indirect = 5; c.use_adaptive_sampling = False; c.caustics_reflective = False; bpy.ops.object.select_all(action='DESELECT'); room.select_set(True); bpy.context.view_layer.objects.active = room
    def bake(n, size, spp, kind, **k):
        im = bpy.data.images.new(n, size, size, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'; made = []
        for m in me.materials:
            t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; [setattr(x, 'select', x == t) for x in m.node_tree.nodes]
        c.samples = spp; t0 = time.time(); bpy.ops.object.bake(type=kind, margin=max(2, size // 512 * 2), use_clear=True, **k); print('BAKE', KIND, n, round(time.time() - t0, 1), flush=True); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(size, size, 4)[..., :3]
    col = bake('col', SZ, 1, 'DIFFUSE', pass_filter={'COLOR'}); emi = bake('emi', SZ, 1, 'EMIT'); lit = bake('lit', SZ // 2, int(os.environ.get('SPP', 160)), 'DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
    from scipy.ndimage import uniform_filter as uf, zoom
    g = np.log1p(lit.mean(-1) * 8); r = 2; e = .006; k = 2 * r + 1; mg = uf(g, k); vg = uf(g * g, k) - mg * mg; o = np.empty_like(lit)
    for z in range(3): p = np.sqrt(np.maximum(lit[..., z], 0)); mp = uf(p, k); A = (uf(g * p, k) - mg * mp) / (vg + e); b = mp - A * mg; o[..., z] = np.maximum(uf(A, k) * g + uf(b, k), 0) ** 2
    lit = np.stack([zoom(o[..., z], 2, order=1, mode='nearest', grid_mode=True) for z in range(3)], -1); a = np.maximum(col, 0) * lit + np.minimum(emi, 9); top = 6.0
    from PIL import Image; Image.fromarray((np.sqrt(np.clip(a[::-1] / top, 0, 1)) * 255 + .5).astype(np.uint8)).save(OUT + f'room_{KIND}.webp', quality=88, method=6)
    V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); U = np.empty(nl * 2, np.float32); me.uv_layers['atlas'].uv.foreach_get('vector', U); U = U.reshape(-1, 2); rows = np.c_[np.round(V[vi] * 1000), np.round(U * 65535)].astype(np.int64); un, inv = np.unique(rows, axis=0, return_inverse=True); inv = inv.ravel().reshape(-1, 3); inv = inv[(inv[:, 0] != inv[:, 1]) & (inv[:, 1] != inv[:, 2]) & (inv[:, 0] != inv[:, 2])]
    import base64; b64 = lambda x, t: base64.b64encode(np.ascontiguousarray(x.astype(t)).tobytes()).decode(); d = dict(kind=KIND, w=Wd, depth=Dp, top=top, p=b64(un[:, :3], '<i2'), u=b64(un[:, 3:], '<u2'), i=b64(inv, '<u4' if len(un) > 65535 else '<u2'), wide=int(len(un) > 65535), glass=[[[round(float(v), 3) for v in p] for p in q_] if q_[0] != 'case' else ['case', *[round(float(v), 3) for v in q_[1:]]] for q_ in GL], **{k: K[k] for k in ('door', 'slots', 'spots', 'cases', 'cash', 'drive') if k in K}); json.dump(d, open(D + f'/../data/room_{KIND}.json', 'w'), separators=(',', ':')); print('OK', KIND, 'verts', len(un), 'tris', len(inv), 'mean light', lit.mean(), flush=True)
    bpy.data.objects.remove(street); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type == 'LIGHT']; me.uv_layers.remove(me.uv_layers['atlas']); bpy.ops.wm.save_as_mainfile(filepath=WORK + f'room_{KIND}.blend', compress=True)
