"""A believable city street, built from parts. make(night=True) fills the open scene. The road runs along y, forward is -y."""
from lib import *
PALE = {0, 1, 3, 5, 6, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 41}; HALF, WALK = 5.4, 3.0; FRONT = HALF + WALK
def interiors():
    """soft pictures of rooms, seen through windows"""
    from PIL import Image, ImageDraw, ImageFilter
    p = D + '/rooms.png'
    if os.path.exists(p): return p
    R = random.Random(4); A = Image.new('RGB', (2048, 1024))
    for i in range(8):
        base = [(232, 196, 140), (214, 226, 226), (240, 206, 150), (200, 214, 220), (228, 180, 120), (236, 224, 200), (196, 208, 206), (222, 170, 104)][i]; im = Image.new('RGB', (512, 512)); d = ImageDraw.Draw(im)
        for y in range(512): k = 1 - .62 * (y / 512) ** .8; d.line((0, y, 512, y), fill=tuple(int(c * k) for c in base))
        if i in (0, 2, 5):  # curtains
            for x in range(0, 512, 5): k = .72 + .28 * math.sin(x / 9 + math.sin(x / 40) * 2); d.line((x, 0, x, 512), fill=tuple(int(c * k * .95) for c in base), width=5)
            if i != 5: d.rectangle((190, 0, 330, 512), fill=tuple(int(c * .8) for c in base)); d.rectangle((200, 300, 330, 512), fill=(70, 52, 38)); d.ellipse((235, 90, 285, 130), fill=(255, 246, 220))
        elif i in (1, 3, 6):  # office: ceiling lights, shelves
            for q in range(3): d.polygon([(40 + q * 160, 30), (150 + q * 160, 30), (170 + q * 150, 70), (70 + q * 150, 70)], fill=(255, 255, 250))
            for q in range(7): x = R.randint(0, 430); h = R.randint(110, 260); d.rectangle((x, 512 - h, x + R.randint(50, 130), 512), fill=tuple(int(c * R.uniform(.2, .55)) for c in base))
        else:
            d.ellipse((220, 40, 300, 90), fill=(255, 240, 200))
            for q in range(6): x = R.randint(0, 430); h = R.randint(80, 330); d.rectangle((x, 512 - h, x + R.randint(30, 120), 512), fill=tuple(int(c * R.uniform(.2, .6)) for c in base))
        A.paste(im.filter(ImageFilter.GaussianBlur(5 if i not in (0, 2, 5) else 2)), (i % 4 * 512, i // 4 * 512))
    A.save(p); return p
def make(night=True, y0=26, y1=-170, seed=5, cross=-44, deck=-86, wet=.93, lit=.52):
    R = random.Random(seed); sc = bpy.context.scene; S_ = json.load(open(D + '/signs.json')); E = 1 if night else 0
    ALU, DARK, WHITE, STEEL, CONC, BLK = flat('Alu', '#9a9da0', .35, .8), flat('Dark metal', '#2a2c30', .45, .6), flat('White paint', '#c9c9c4', .45), flat('Galvanised', '#8b8f92', .45, .85), scan('Pole concrete', 'concrete_wall_008', 1.6, grime=0.19, bright=1.25), flat('Black', '#08080a', .5)
    WALLS = [scan('Tile a', 'rectangular_facade_tiles', 1.4, objcol=1, grime=0.30, bright=1.25), scan('Tile b', 'long_white_tiles', 1.2, objcol=1, grime=.6, bump=.2), scan('Concrete a', 'concrete_wall_008', 3, objcol=.8, grime=0.39, bright=1.25), scan('Plaster', 'grey_plaster_02', 2.4, objcol=1, grime=0.41, bright=1.25), scan('Panels', 'concrete_panels', 3.2, objcol=.8, grime=0.33, bright=1.25), scan('Tile c', 'square_tiled_wall', 1.5, objcol=1, grime=0.33, bright=1.25)]
    # glass and the rooms behind it
    GL, N, b = new('Window'); gl = N('BsdfGlossy', (1, 1, 1, 1), .03); tr = N('BsdfTransparent', (.75, .8, .8, 1)); N.link(N('MixShader', N.m('ADD', N('Fresnel', 1.5).outputs[0], .04), tr.outputs[0], gl.outputs[0]).outputs[0], N.n['Material Output'].inputs[0])
    ROOM, N, b = new('Room'); oi = N('ObjectInfo').outputs['Random']; k = N.m('FLOOR', N.m('MULTIPLY', N.m('FRACT', N.m('MULTIPLY', oi, 37.7)), 8)); uv = N('SeparateXYZ', N('TexCoord').outputs['UV']); u = N.m('DIVIDE', N.m('ADD', uv.outputs[0], N.m('MODULO', k, 4)), 4); v = N.m('DIVIDE', N.m('ADD', uv.outputs[1], N.m('FLOOR', N.m('DIVIDE', k, 4))), 2); c = N.img(interiors(), N('CombineXYZ', u, v, 0).outputs[0]); on = N.m('LESS_THAN', oi, lit if night else .15); b.inputs['Roughness'].default_value = .9; N.link(N.mix(1, c, (.35, .35, .35, 1), 'MULTIPLY'), b.inputs['Base Color']); N.link(c, b.inputs['Emission Color']); N.link(N.m('MULTIPLY', on, N.rng(N.m('FRACT', N.m('MULTIPLY', oi, 91.3)), 0, 1, .7, 3.2) if night else .5), b.inputs['Emission Strength'])
    def sign(i, e):
        n = f'Sign {i} {e}'; m = bpy.data.materials.get(n)
        if m: return m
        m, N, b = new(n); x, y, w, h = S_[i]; q = N('SeparateXYZ', N('TexCoord').outputs['UV']); c = N.img(D + '/signs.png', N('CombineXYZ', N.rng(q.outputs[0], 0, 1, x / 4096, (x + w) / 4096), N.rng(q.outputs[1], 0, 1, 1 - (y + h) / 3072, 1 - y / 3072), 0).outputs[0]); N.link(N.mix(1, c, (.8, .8, .8, 1), 'MULTIPLY'), b.inputs['Base Color']); b.inputs['Roughness'].default_value = .3; N.link(c, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = e * E * (.42 if i in PALE else 1.15); return m
    # ---- one bay of a wall: 3 m wide, 3.1 m high, wall face at y=0, looking towards -y
    W, H = 3.0, 3.1; slot = bpy.data.materials.new('WALL')
    def hole(B, x0, x1, z0, z1, dep=.16, w=W, h=H):
        for a, b_ in (((0, 0), (x0, h)), ((x1, 0), (w, h)), ((x0, 0), (x1, z0)), ((x0, z1), (x1, h))): B.quad((a[0], 0, a[1]), (b_[0], 0, a[1]), (b_[0], 0, b_[1]), (a[0], 0, b_[1]), slot)
        B.quad((x0, 0, z0), (x1, 0, z0), (x1, dep, z0), (x0, dep, z0), slot); B.quad((x0, dep, z1), (x1, dep, z1), (x1, 0, z1), (x0, 0, z1), slot); B.quad((x0, dep, z0), (x0, dep, z1), (x0, 0, z1), (x0, 0, z0), slot); B.quad((x1, 0, z0), (x1, 0, z1), (x1, dep, z1), (x1, dep, z0), slot)
    def window(B, x0, x1, z0, z1, n=2, d=.12, room=.5, fr=.045):
        B.box((x0, d - .05, z0), (x1, d + .02, z0 + fr), ALU); B.box((x0, d - .05, z1 - fr), (x1, d + .02, z1), ALU)
        for i in range(n + 1): x = x0 + (x1 - x0) * i / n; B.box((x - fr / 2, d - .04, z0), (x + fr / 2, d + .02, z1), ALU)
        B.quad((x0, d, z0), (x1, d, z0), (x1, d, z1), (x0, d, z1), GL); B.quad((x0 - .3, d + room, z0 - .3), (x1 + .3, d + room, z0 - .3), (x1 + .3, d + room, z1 + .3), (x0 - .3, d + room, z1 + .3), ROOM); B.box((x0 - .32, d + .03, z0 - .32), (x1 + .32, d + room + .02, z1 + .32), BLK, '-y')
    MOD = {}
    B = Build(); B.quad((0, 0, 0), (W, 0, 0), (W, 0, H), (0, 0, H), slot); MOD['blank'] = B.mesh('blank')
    B = Build(); hole(B, .6, 2.4, .95, 2.35); window(B, .6, 2.4, .95, 2.35); B.box((.55, -.05, .89), (2.45, .02, .95), ALU); MOD['win'] = B.mesh('win')
    B = Build(); hole(B, .35, 1.25, .95, 2.3); window(B, .35, 1.25, .95, 2.3, 2); B.box((.30, -.05, .89), (1.30, .02, .95), ALU); B.cyl((2.6, -.07, 0), (2.6, -.07, H), .05, WHITE, 8); B.box((1.75, -.10, 1.9), (2.1, 0, 2.25), WHITE); MOD['small'] = B.mesh('small')
    B = Build(); hole(B, .06, W - .06, .85, 2.45); window(B, .06, W - .06, .85, 2.45, 3); MOD['ribbon'] = B.mesh('ribbon')
    B = Build(); hole(B, .05, W - .05, .10, H - .28, .10); window(B, .05, W - .05, .10, H - .28, 2, .07, 1.0); MOD['curtain'] = B.mesh('curtain')
    B = Build(); hole(B, .30, 2.7, .12, 2.25, .2); window(B, .30, 2.7, .12, 2.25, 2, .14); B.box((0, -1.05, -.10), (W, 0, .10), slot); B.box((0, -1.05, .10), (W, -.95, .42), slot); B.box((0, -1.03, 1.16), (W, -.95, 1.22), ALU)
    for i in range(25): x = .06 + i * .12; B.box((x - .012, -1.0, .42), (x + .012, -.98, 1.16), ALU)
    B.box((-.03, -1.0, .1), (.03, 0, 2.1), WHITE); B.box((.3, -.75, .12), (1.1, -.42, .72), WHITE); B.cyl((.62, -.76, .42), (.62, -.74, .42), .24, DARK, 20); B.cyl((.2, -.6, 2.15), (2.8, -.6, 2.15), .015, ALU, 6); MOD['balcony'] = B.mesh('balcony')
    B = Build(); hole(B, .30, 2.7, .12, 2.25, .2); window(B, .30, 2.7, .12, 2.25, 2, .14); B.box((0, -1.05, -.10), (W, 0, .10), slot); B.box((0, -1.05, .10), (W, -.93, 1.15), slot); B.box((0, -1.07, 1.15), (W, -.91, 1.20), ALU); B.box((-.03, -1.0, .1), (.03, 0, 2.1), WHITE); MOD['balcony2'] = B.mesh('balcony2')
    # ---- street level, 3.8 m high
    G = 3.8
    def shop(name, back, light_, frame, clut):
        B = Build(); B.box((0, 0, 2.75), (W, .25, G), slot); B.box((0, -.02, 0), (.12, .3, 2.75), frame); B.box((W - .12, -.02, 0), (W, .3, 2.75), frame); B.box((.12, 0, 0), (W - .12, .2, .35), frame); B.box((.12, .02, 2.62), (W - .12, .2, 2.75), frame); B.box((W / 2 - .03, .04, .35), (W / 2 + .03, .12, 2.62), frame); B.quad((.12, .08, .35), (W - .12, .08, .35), (W - .12, .08, 2.62), (.12, .08, 2.62), GL)
        B.quad((0, 4, 0), (W, 4, 0), (W, 4, 3), (0, 4, 3), back); B.quad((0, 4, 3), (W, 4, 3), (W, .2, 3), (0, .2, 3), back); B.quad((0, .2, .02), (W, .2, .02), (W, 4, .02), (0, 4, .02), back); B.box((.3, .8, 2.86), (.75, 3.6, 2.92), light_); B.box((2.2, .8, 2.86), (2.65, 3.6, 2.92), light_); q = random.Random(name)
        for row in ((1.1, 1.5), (2.4, 2.9), (3.6, 3.9)):
            for z in (.35, .75, 1.15, 1.55):
                if z > 1.2 and row[0] < 1.2: continue
                B.box((.2, row[0], z - .03), (W - .2, row[1], z), WHITE); x = .24
                while x < W - .4: w = q.uniform(.06, .17); B.box((x, row[0] + .02, z), (x + w, row[1] - .05, z + q.uniform(.14, .32)), q.choice(clut)); x += w + .012
        return B.mesh(name)
    CL = [flat('g' + str(i), c, .5) for i, c in enumerate(('#b8322a', '#e2b23a', '#2f6f9f', '#e9e6dc', '#3d7a4a', '#d9753a', '#6b3f7a', '#1f2a3a', '#c9c4b0', '#7a4a2a'))]
    COOL, WARM = flat('Tube cool', '#ffffff', .5, 0, 14 * E + .4, '#e6f4ff'), flat('Tube warm', '#ffffff', .5, 0, 11 * E + .3, '#ffc078'); INW, INB = flat('Shop white', '#dfe3e0', .6), flat('Shop wood', '#8a5a34', .6)
    MOD['mart'] = shop('mart', INW, COOL, ALU, CL); MOD['diner'] = shop('diner', INB, WARM, flat('Wood frame', '#3a2417', .55), CL[3:4] + CL[5:6] + CL[7:]); MOD['store'] = shop('store', INW, WARM, DARK, CL)
    SH = scan('Shutter', 'painted_metal_shutter', 2.6, objcol=.6, grime=.7, bump=.5); B = Build(); B.box((0, 0, 2.85), (W, .2, G), slot); B.box((0, 0, 0), (.12, .2, 2.85), slot); B.box((W - .12, 0, 0), (W, .2, 2.85), slot); B.box((.12, -.12, 2.55), (W - .12, .1, 2.85), ALU); B.quad((.12, .08, 0), (W - .12, .08, 0), (W - .12, .08, 2.6), (.12, .08, 2.6), SH); MOD['shutter'] = B.mesh('shutter')
    B = Build(); hole(B, .5, 2.5, 0, 2.5, .9, W, G); B.quad((.5, .9, 0), (2.5, .9, 0), (2.5, .9, 2.5), (.5, .9, 2.5), DARK); B.box((.62, .84, .1), (1.45, .9, 2.3), ALU); B.quad((.70, .83, .2), (1.38, .83, .2), (1.38, .83, 2.2), (.70, .83, 2.2), INW); B.box((1.0, .3, 2.44), (2.0, .5, 2.49), WARM); B.box((1.7, .84, .9), (2.35, .89, 1.7), ALU); MOD['door'] = B.mesh('door')
    # vending machine
    B = Build(); VR = flat('Vend red', '#b01520', .3, coat=1); VW = flat('Vend white', '#e4e6e6', .3, coat=1); VL = flat('Vend light', '#ffffff', .4, 0, 5 * E + .2, '#eef6ff')
    for i, m_ in enumerate((VR, VW)):
        x = i * 1.05; B.box((x, 0, .05), (x + 1, .75, 1.85), m_); B.box((x + .06, -.03, .95), (x + .94, 0, 1.78), DARK); B.quad((x + .09, -.032, .98), (x + .91, -.032, .98), (x + .91, -.032, 1.75), (x + .09, -.032, 1.75), VL)
        for r in range(3):
            for q in range(8): B.cyl((x + .15 + q * .1, -.055, 1.0 + r * .25), (x + .15 + q * .1, -.055, 1.17 + r * .25), .032, CL[(q * 3 + r * 5 + i) % 10], 8)
        B.box((x + .2, -.03, .25), (x + .8, -.01, .45), BLK)
    MOD['vend'] = B.mesh('vend')
    AC = list(scanned('exterior_aircon_unit').values()); 
    TINT = ['#d9d2c4', '#b9a48c', '#8d5a44', '#cfd3d2', '#a7aca9', '#7d7f86', '#e6dfcf', '#9b8f7e', '#6e4b3d', '#c3b7a2', '#b6c0c4', '#5d646b']
    NEARL = []; upr = list(range(16)); R.shuffle(upr); brd = list(range(16, 32)); R.shuffle(brd); ui = bi = 0
    for side in (-1, 1):
        y = y0
        while y > y1:
            nb = R.choice((2, 3, 3, 4, 5)); w = nb * W; gap = R.choice((.25, .4, .4, 1.6))
            if y > cross + 7 and y - w < cross + 7: y = cross - 7; continue
            if y > deck + 9 and y - w < deck + 9: y = deck - 9; continue
            nf = R.choice((3, 4, 5, 6, 7, 8, 10)) + (2 if y < -60 else 0); wall = R.choice(WALLS); col = R.choice(TINT); style = R.choice((('win', 'win', 'small'), ('ribbon',), ('balcony', 'balcony', 'balcony2'), ('curtain',), ('win', 'small', 'blank'), ('balcony2', 'win'), ('ribbon', 'ribbon', 'win'))); rot = -math.pi / 2 if side > 0 else math.pi / 2; setb = R.choice((0, 0, .5, 1.0))
            fx = side * (FRONT + setb); org = (lambda i, z, yy=y, ww=w: (fx, yy - ww + i * W, z)) if side > 0 else (lambda i, z, yy=y: (fx, yy - i * W, z))
            # the wall faces the road: a bay runs along y
            rot = -math.pi / 2 if side < 0 else math.pi / 2; org = (lambda i, z, yy=y: (fx, yy - (i) * W, z)) if side > 0 else (lambda i, z, yy=y, ww=w: (fx, yy - ww + i * W, z)); rot = -math.pi / 2 if side > 0 else math.pi / 2
            def bay(k, i, z, c=col, wl=wall):
                o = put(MOD[k], k, org(i, z), rot, c)
                for s in o.material_slots:
                    if s.material and s.material.name == 'WALL': s.link = 'OBJECT'; s.material = wl
                return o
            kind = R.choice(('mart', 'diner', 'store', 'mart', 'diner', 'shutter')); 
            for i in range(nb): g = kind if i < nb - 1 or nb < 3 else R.choice(('door', 'shutter')); bay(g, i, 0)
            for f in range(nf):
                for i in range(nb):
                    k = style[(i + (f if len(style) > 2 and R.random() < .1 else 0)) % len(style)]; bay(k, i, G + f * H)
                    if k in ('win', 'small', 'blank') and R.random() < .4: a = put(R.choice(AC), 'ac', (0, 0, 0)); p = org(i, G + f * H + .05); a.rotation_euler = (0, 0, rot); a.location = (p[0] - side * .02, p[1] - side * 1.4 if side > 0 else p[1] + 1.4, p[2] + .1)
            top = G + nf * H; X0, X1 = sorted((fx, fx + side * 11)); B = Build(); m_ = wall
            B.box((X0 + (.02 if side < 0 else .0) , y - w, 0), (X1, y, top), m_, '+x' if side < 0 else '-x'); B.box((min(fx - side * .06, fx + side * .25), y - w - .03, top), (max(fx - side * .06, fx + side * .25), y + .03, top + .9), m_)
            B.box((fx + side * 3 - 1.3, y - w / 2 - 1.5, top), (fx + side * 3 + 1.3, y - w / 2 + 1.2, top + 2.4), CONC); B.cyl((fx + side * 6, y - w * .3, top), (fx + side * 6, y - w * .3, top + 2.6), 1.0, STEEL, 18)
            for q in range(3): B.cyl((fx - side * .08, y - .25 - q * .02, .2), (fx - side * .08, y - .25 - q * .02, top), .045, WHITE, 8) if q == 0 else None
            o = put(B.mesh('shell'), 'shell', col=col); 
            # signs: one board over the shop, one or two upright ones, sometimes a big one on the roof
            if kind != 'shutter' or R.random() < .6:
                B = Build(); n = min(nb, 3); bw = min(n * W - .4, 6.4); bh = bw / 4; s = sign(brd[bi % 16], R.choice((1.4, 2.0, 2.6))); bi += 1; yc = y - nb * W / 2; x = fx - side * .32; za = 2.86; zb = za + min(bh, 1.25); hw = (zb - za) * 2
                B.box((min(x, fx), yc - hw, za), (max(x, fx), yc + hw, zb), DARK); a, c = (yc + hw, yc - hw) if side > 0 else (yc - hw, yc + hw); B.quad((x - side * .01, a, za + .03), (x - side * .01, c, za + .03), (x - side * .01, c, zb - .03), (x - side * .01, a, zb - .03), s); put(B.mesh('board'))
                if kind in ('diner', 'store') and R.random() < .8:  # awning
                    B = Build(); aw = flat('Awning ' + str(bi), R.choice(('#7a1f1f', '#1f4a3a', '#26374f', '#8a6a3a')), .85); B.quad((fx, y - .2, 2.75), (fx, y - (nb - 1) * W + .2, 2.75), (fx - side * 1.1, y - (nb - 1) * W + .2, 2.4), (fx - side * 1.1, y - .2, 2.4), aw); B.quad((fx - side * 1.1, y - .2, 2.4), (fx - side * 1.1, y - (nb - 1) * W + .2, 2.4), (fx - side * 1.1, y - (nb - 1) * W + .2, 2.2), (fx - side * 1.1, y - .2, 2.2), aw); put(B.mesh('awning'))
            for q in range(R.choice((1, 1, 2))):
                hh = R.choice((3.2, 4.0, 5.2)); ww = hh / 4; z = R.uniform(4.3, 5.2) + q * 5.6; ys = y - .5 if q % 2 == 0 else y - w + .5
                if z + hh > top + 1: continue
                s = sign(upr[ui % 16], R.choice((1.5, 2.2, 3.0))); ui += 1; xa = fx - side * .30; xb = xa - side * ww; B = Build(); lo, hi = sorted((xa, xb)); B.box((lo - .03, ys - .11, z - .03), (hi + .03, ys + .11, z + hh + .03), DARK); B.quad((lo, ys + .115, z)[:3] if 0 else (hi, ys + .115, z), (lo, ys + .115, z), (lo, ys + .115, z + hh), (hi, ys + .115, z + hh), s); B.quad((lo, ys - .115, z), (hi, ys - .115, z), (hi, ys - .115, z + hh), (lo, ys - .115, z + hh), s)
                for zz in (z + .3, z + hh - .3): B.box((min(fx, xa), ys - .03, zz - .03), (max(fx, xa), ys + .03, zz + .03), STEEL)
                put(B.mesh('upright'))
            if nf <= 6 and R.random() < .35:
                s = sign(40 + R.randrange(4), 1.6); B = Build(); z = top + 1.2; hw = min(w / 2 - .3, 5); x = fx - side * .02; a, c = (y - w / 2 + hw, y - w / 2 - hw) if side > 0 else (y - w / 2 - hw, y - w / 2 + hw); B.quad((x, a, z), (x, c, z), (x, c, z + hw), (x, a, z + hw), s); B.box((min(x + side * .05, x + side * .3), y - w / 2 - hw, z), (max(x + side * .05, x + side * .3), y - w / 2 + hw, z + hw), DARK); put(B.mesh('roof sign'))
            if R.random() < .45: o = put(MOD['vend'], 'vend', (fx - side * .80, y - w + .8 if side < 0 else y - w + 3.0, .15), rot)
            y -= w + gap
    # ---- the ground
    RD, N, b = new('Road'); g = N('NewGeometry').outputs['Position']; t = PH + 't/asphalt_02/'; v = N('VectorMath', g, (.42,) * 3, operation='MULTIPLY').outputs[0]; c = N.mix(1, N.img(t + 'Diffuse.jpg', v), (.5, .5, .53, 1) if wet else (.8, .8, .8, 1), 'MULTIPLY'); n1 = N('TexNoise', g); n1.inputs['Scale'].default_value = .16; n1.inputs['Detail'].default_value = 5; n1.inputs['Roughness'].default_value = .55; pud = N.rng(n1.outputs[0], .44, .60); n2 = N('TexNoise', N('VectorMath', g, (1, .06, 1), operation='MULTIPLY').outputs[0]); n2.inputs['Scale'].default_value = 1.1; n2.inputs['Detail'].default_value = 3; trk = N.rng(n2.outputs[0], .35, .65, .75, 1.1)
    q = N('SeparateXYZ', g); X_ = q.outputs[0]; Y_ = q.outputs[1]; ab = N.m('ABSOLUTE', X_)
    def band(x, c, w): return N.m('LESS_THAN', N.m('ABSOLUTE', N.m('SUBTRACT', x, c)), w)
    dash = N.m('LESS_THAN', N.m('MODULO', N.m('ADD', Y_, 1000), 10), 5.5); near = N.m('GREATER_THAN', N.m('ABSOLUTE', N.m('SUBTRACT', Y_, cross)), 11.5); ln = N.m('MULTIPLY', N.m('MULTIPLY', band(ab, 1.72, .065), dash), near); ln = N.m('MAXIMUM', ln, N.m('MULTIPLY', band(ab, 5.0, .06), near)); zc = N.m('MULTIPLY', N.m('LESS_THAN', N.m('MODULO', N.m('ADD', X_, 100.2), .92), .46), N.m('MULTIPLY', N.m('LESS_THAN', ab, 5.0), N.m('MAXIMUM', band(Y_, cross + 8.6, 1.7), band(Y_, cross - 8.6, 1.7)))); st = N.m('MULTIPLY', band(Y_, cross + 11.6, .2), N.m('LESS_THAN', ab, 5)); ln = N.m('MAXIMUM', N.m('MAXIMUM', ln, zc), st); wn = N('TexNoise', g); wn.inputs['Scale'].default_value = 7; wn.inputs['Detail'].default_value = 8; ln = N.m('MULTIPLY', ln, N.rng(wn.outputs[0], .36, .52, .15, .95)); c = N.mix(ln, c, (.62, .62, .58, 1)); N.link(c, b.inputs['Base Color'])
    r = N.img(t + 'Rough.jpg', v, False, True); r = N.m('MULTIPLY', r, trk); r = N.mix(pud, N.m('MULTIPLY', r, 1 - .62 * wet), (.035,) * 3 + (1,)) if wet else r; N.link(r, b.inputs['Roughness']); p = N('Bump'); N.link(N.img(t + 'Displacement.jpg', v, False, True), p.inputs['Height']); p.inputs['Distance'].default_value = .012; N.link(N.m('MULTIPLY', N.m('SUBTRACT', 1, N.m('MULTIPLY', pud, .97)), .55), p.inputs['Strength']) if wet else None; N.link(p.outputs[0], b.inputs['Normal']); b.inputs['Specular IOR Level'].default_value = .6
    B = Build(); B.quad((-60, y1 - 60, 0), (60, y1 - 60, 0), (60, y0 + 30, 0), (-60, y0 + 30, 0), RD); put(B.mesh('road')); PV = scan('Pavement', 'concrete_pavement', 1.8, tint='#8f8f94', rmul=.7, wet=.75 if wet else 0, grime=.4); KB = scan('Kerb', 'concrete_wall_008', 1.2, tint='#b5b5b2', wet=.5 if wet else 0)
    for side in (-1, 1):
        for a, b_ in ((y0 + 30, cross + 6.2), (cross - 6.2, y1 - 40)):
            x0, x1 = sorted((side * (HALF + .16), side * (FRONT + 12))); B = Build(); B.box((x0, b_, 0), (x1, a, .15), PV, '-z'); x0, x1 = sorted((side * HALF, side * (HALF + .16))); B.box((x0, b_, 0), (x1, a, .16), KB, '-z'); put(B.mesh('walk'))
    # ---- poles, lamps, cables, guard rails
    LAMP = flat('Lamp head', '#ffffff', .4, 0, 60 * E, '#ffd9a0'); B = Build(); C = []
    for side, off in ((1, 0), (-1, -14)):
        ys = [y for y in np.arange(y0 - 4 + off, y1, -27) if abs(y - cross) > 8 and abs(y - deck) > 7]; x = side * (HALF + .55)
        for y in ys:
            B.cyl((x, y, 0), (x, y, 10.5), .17, CONC, 14, .12)
            for z in (9.9, 9.1): B.box((x - .9, y - .05, z), (x + .9, y + .05, z + .09), STEEL)
            for q in (-.8, -.4, .4, .8): B.cyl((x + q, y, 9.99), (x + q, y, 10.2), .045, WHITE, 8); B.cyl((x + q, y, 9.19), (x + q, y, 9.4), .045, WHITE, 8)
            B.cyl((x + side * .42, y, 7.2), (x + side * .42, y, 8.3), .27, STEEL, 16); B.box((x - .05, y - .05, 7.4), (x + side * .42, y + .05, 7.5), STEEL); B.box((x - .22, y - .13, 1.4), (x + .22, y - .19 + .4, 2.0), STEEL) if R.random() < .4 else None
            B.cyl((x, y, 7.0), (x - side * 1.9, y, 7.5), .035, STEEL, 8); B.box((x - side * 1.9 - .30, y - .10, 7.44), (x - side * 1.9 + .30, y + .10, 7.52), DARK); B.quad((x - side * 1.9 - .26, y + .08, 7.435), (x - side * 1.9 + .26, y + .08, 7.435), (x - side * 1.9 + .26, y - .08, 7.435), (x - side * 1.9 - .26, y - .08, 7.435), LAMP)
            if night: light('SPOT', (x - side * 1.9, y, 7.4), 620, '#ffc98a', (x - side * 2.6, y, 0), .12, spot_size=2.3, spot_blend=.7)
        for a, b_ in zip(ys, ys[1:]):
            for q, z in [(-.8, 10.2), (-.4, 10.2), (.4, 10.2), (.8, 10.2), (-.8, 9.4), (.4, 9.4), (.8, 9.4), (0, 8.6), (.1, 6.6), (-.1, 6.4), (.05, 6.2)]: C.append(((x + q, a, z), (x + q, b_, z), R.uniform(.35, .8), .012 if z > 7 else .022))
        for q in range(14): y = R.choice(ys); C.append(((x, y, R.uniform(6.2, 9)), (side * FRONT, y + R.uniform(-9, 9), R.uniform(4.4, 9)), .4, .010))
    for y in (-16, -30, -62): C.append(((-HALF - .5, y, 8.8), (HALF + .5, y - 5, 9.1), .5, .013)); C.append(((-HALF - .5, y - 1, 6.7), (HALF + .5, y - 3, 7), .5, .02))
    put(B.mesh('poles')); cu = bpy.data.curves.new('cables', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 1; cu.materials.append(BLK)
    for a, b_, sag, r in C:
        s = cu.splines.new('POLY'); s.points.add(12)
        for i in range(13): t_ = i / 12; p = Vector(a).lerp(Vector(b_), t_); s.points[i].co = (p.x, p.y, p.z - sag * 4 * t_ * (1 - t_), 1); s.points[i].radius = r
    put(cu, 'cables'); B = Build()
    for side in (-1, 1):
        x = side * (HALF + .30)
        for a, b_ in ((y0, cross + 12), (cross - 12, y1)):
            for y in np.arange(a, b_, -2.0): B.cyl((x, y, .15), (x, y, .95), .035, WHITE, 8)
            for z in (.92, .55): B.cyl((x, a, z), (x, b_, z), .028, WHITE, 8)
    put(B.mesh('rails'))
    # ---- traffic lights over the crossing, and the raised expressway behind it
    B = Build(); GRN, OFF_ = flat('Signal green', '#20e0a0', .3, 0, 16 * E + 2, '#19e6a6'), flat('Signal off', '#1a1412', .25, coat=1)
    for side in (-1, 1):
        x = side * (HALF + .5); y = cross - 10.5 * 1; B.cyl((x, y, 0), (x, y, 6.6), .11, STEEL, 12); B.cyl((x, y, 6.1), (x - side * 4.2, y, 6.3), .06, STEEL, 10); xc = x - side * 3.6; B.box((xc - .62, y + .02, 5.72), (xc + .62, y + .22, 6.10), DARK)
        for i, m_ in enumerate((GRN, OFF_, OFF_)): B.cyl((xc - .40 + i * .40, y + .215, 5.91), (xc - .40 + i * .40, y + .235, 5.91), .14, m_, 20); B.cyl((xc - .40 + i * .40, y + .22, 5.93), (xc - .40 + i * .40, y + .40, 5.95), .155, DARK, 16)
    put(B.mesh('signals')); DK = scan('Deck concrete', 'concrete_wall_008', 5, tint='#b9b6ae', grime=.85); B = Build(); z = 9.2; B.box((-70, deck - 5.2, z), (70, deck + 5.2, z + 1.5), DK); B.box((-70, deck + 4.9, z + 1.5), (70, deck + 5.25, z + 2.6), DK); B.box((-70, deck - 5.25, z + 1.5), (70, deck - 4.9, z + 2.6), DK)
    for y in (deck - 3, deck, deck + 3): B.box((-70, y - .5, z - .7), (70, y + .5, z), DK)
    for x in (-8.6, 8.6): B.box((x - 1.1, deck - 1.4, 0), (x + 1.1, deck + 1.4, z - 1.5), DK); B.box((x - 2.6, deck - 4.6, z - 1.9), (x + 2.6, deck + 4.6, z - .7), DK)
    for x in range(-60, 61, 12): B.cyl((x, deck + 5, z + 2.4), (x, deck + 5, z + 8), .08, STEEL, 8); B.box((x - .12, deck + 3.4, z + 7.95), (x + .12, deck + 5.1, z + 8.05), DARK); B.box((x - .1, deck + 3.5, z + 7.9), (x + .1, deck + 4.4, z + 7.95), LAMP)
    m_ = sign(38, 1.0); B.box((-5.6, deck + 5.4, z - .5), (-1.4, deck + 5.55, z + 1.6 + 2.0), STEEL); B.quad((-1.45, deck + 5.57, z - .45), (-5.55, deck + 5.57, z - .45), (-5.55, deck + 5.57, z + 3.55), (-1.45, deck + 5.57, z + 3.55), m_); put(B.mesh('deck'))
    # ---- things people leave on pavements
    P = {k: list(scanned(k).values()) for k in ('trashbag', 'plastic_crate_01', 'cardboard_box_01', 'utility_box_01', 'water_manhole_cover', 'metal_trash_can', 'concrete_road_barrier_02')}
    for q in range(46):
        side = R.choice((-1, 1)); y = R.uniform(y1, y0); k = R.choice(('trashbag', 'trashbag', 'trashbag', 'plastic_crate_01', 'plastic_crate_01', 'cardboard_box_01', 'utility_box_01', 'metal_trash_can'))
        if abs(y - cross) < 9: continue
        for j in range(R.choice((1, 2, 3)) if k in ('trashbag', 'plastic_crate_01') else 1): put(P[k][0], k, (side * (FRONT - R.uniform(.2, .6)), y + j * .55, .15), R.uniform(0, 6))
    for y in (-6, -22, -33, -60): put(P['water_manhole_cover'][0], 'manhole', (R.uniform(-3, 3), y, -.045), R.uniform(0, 6))
    return dict(sign=sign, MOD=MOD)
