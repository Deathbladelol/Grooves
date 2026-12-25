"""One bay of every kind of building front, photographed square on: colour, bumps, shade and which parts are wall or glass.
PH=.. WORK=.. ./bp.sh bays.py -> ../tex/bays_a.webp (colour), bays_n.webp (slope x, slope z, shade), bays_m.webp (wall, glass, shine)"""
from parts import *
import OpenEXR, sys
from PIL import Image
bpy.ops.wm.read_factory_settings(use_empty=True)
import importlib, parts; importlib.reload(parts); from parts import *
sc = bpy.context.scene; UP = ['blank', 'win', 'small', 'ribbon', 'curtain', 'balcony', 'balcony2', 'side']; GR = ['mart', 'izakaya', 'records', 'laundry', 'arcade', 'cafe', 'barber', 'books', 'shutter', 'door', 'wall', 'shutter2']
def aov(m, wall=0, glass=0, shine=0): N = NT(m); a = N('OutputAOV'); a.aov_name = 'mask'; a.inputs[0].default_value = (wall, glass, shine, 1); return m
SLOT = aov(flat('WALL', '#ffffff', .8), 1); GL = aov(flat('GLASS', '#1a1d20', .05), 0, 1, 1); FROST = aov(flat('FROST', '#8d9290', .3), 0, .45, .6)
ALU, DARK, WHITE, STEEL, BLK = [aov(m, 0, 0, s) for m, s in ((flat('Alu', '#8f9296', .35, 0), .5), (flat('Dark metal', '#26282c', .45, 0), .4), (flat('White paint', '#c4c4be', .45), .3), (flat('Galvanised', '#7d8286', .45, 0), .45), (flat('Black', '#0c0c0e', .5), .2))]
WD, WL, WR_, WG = [aov(m, 0, 0, .2) for m in (wood('Dark wood', '#3a2417'), wood('Light wood', '#8a5a34'), wood('Red wood', '#5e2a1a'), wood('Green wood', '#1f3f33'))]; SH = scan('Shutter', 'painted_metal_shutter', 2.6, grime=.8, bump=.8); SH2 = scan('Shutter b', 'painted_metal_shutter', 2.6, tint='#7e93a4', grime=.9, bump=.8); TL = scan('Shop tile', 'square_tiled_wall', .8, tint='#3f7fa8', grime=.4, bump=.5)
def hole(B, x0, x1, z0, z1, dep=.16, h=H):
    for a, b in (((0, 0), (x0, h)), ((x1, 0), (W, h)), ((x0, 0), (x1, z0)), ((x0, z1), (x1, h))):
        if b[0] > a[0] and b[1] > a[1]: B.quad((a[0], 0, a[1]), (b[0], 0, a[1]), (b[0], 0, b[1]), (a[0], 0, b[1]), SLOT)
    B.quad((x0, 0, z0), (x1, 0, z0), (x1, dep, z0), (x0, dep, z0), SLOT); B.quad((x0, dep, z1), (x1, dep, z1), (x1, 0, z1), (x0, 0, z1), SLOT); B.quad((x0, dep, z0), (x0, dep, z1), (x0, 0, z1), (x0, 0, z0), SLOT); B.quad((x1, 0, z0), (x1, 0, z1), (x1, dep, z1), (x1, dep, z0), SLOT)
def pane(B, x0, x1, z0, z1, n=1, d=.12, fr=.045, m=ALU, g=GL, mid=None):
    B.quad((x0, d, z0), (x1, d, z0), (x1, d, z1), (x0, d, z1), g)
    for a, b in ((z0, z0 + fr), (z1 - fr, z1)): B.box((x0, d - .05, a), (x1, d + .02, b), m)
    if mid: B.box((x0, d - .04, mid - fr / 2), (x1, d + .02, mid + fr / 2), m)
    for i in range(n + 1): x = x0 + (x1 - x0) * i / n; B.box((max(x0, x - fr / 2), d - (.05 if i % 2 else .035), z0), (min(x1, x + fr / 2), d + .02, z1), m)
M = {}
B = Build(); B.quad((0, 0, 0), (W, 0, 0), (W, 0, H), (0, 0, H), SLOT); M['blank'] = B
B = Build(); hole(B, .6, 2.4, .95, 2.35); pane(B, .6, 2.4, .95, 2.35, 2); B.box((.52, -.07, .88), (2.48, .02, .95), ALU); M['win'] = B
for q in range(6): B.box((.62, -.06, 1.05 + q * .07), (2.38, -.045, 1.07 + q * .07), ALU) if q in (0, 5) else [B.box((x - .008, -.06, 1.05), (x + .008, -.045, 1.42), ALU) for x in np.arange(.66, 2.4, .11)] if q == 1 else None
B = Build(); hole(B, .35, 1.25, .95, 2.3); pane(B, .35, 1.25, .95, 2.3, 2); B.box((.28, -.07, .88), (1.32, .02, .95), ALU); B.cyl((2.62, -.07, 0), (2.62, -.07, H), .05, WHITE, 12); [B.box((2.54, -.08, z), (2.70, 0, z + .05), STEEL) for z in (.4, 1.9)]; B.box((1.72, -.12, 1.88), (2.12, 0, 2.26), WHITE); [B.box((1.75, -.13, 1.92 + i * .055), (2.09, -.12, 1.945 + i * .055), STEEL) for i in range(6)]; hole_ = None; M['small'] = B
B = Build(); hole(B, .0, W, .85, 2.45); pane(B, 0, W, .85, 2.45, 3); B.box((0, -.05, .79), (W, .02, .85), ALU); B.box((0, -.03, 2.45), (W, .02, 2.49), ALU); M['ribbon'] = B
B = Build(); B.box((0, -.06, H - .30), (W, .1, H), DARK); pane(B, 0, W, 0, H - .30, 2, .05, .05, DARK, GL, .95); M['curtain'] = B
B = Build(); hole(B, .30, 2.7, 0, 2.25, .2); pane(B, .30, 2.7, .02, 2.25, 2, .14); B.box((2.76, -.09, 1.3), (2.92, 0, 1.6), WHITE); B.box((.02, -.02, 2.5), (W - .02, .01, 2.53), STEEL); M['balcony'] = B
B = Build(); hole(B, .30, 2.7, 0, 2.25, .2); pane(B, .30, 2.7, .02, 2.25, 3, .14); M['balcony2'] = B
B = Build(); hole(B, 1.1, 1.8, 1.2, 1.9); pane(B, 1.1, 1.8, 1.2, 1.9, 1, .1, .04, ALU, FROST); B.cyl((.3, -.06, 0), (.3, -.06, H), .055, WHITE, 12); B.cyl((2.4, -.05, 0), (2.4, -.05, H), .03, STEEL, 10); B.cyl((2.5, -.05, 0), (2.5, -.05, H), .03, STEEL, 10); M['side'] = B
# street level: 3.8 m
def frame(m, top=2.75, side=.12, deep=.3): B = Build(); B.box((0, 0, top), (W, .25, G), SLOT); B.box((0, -.02, 0), (side, deep, top), m); B.box((W - side, -.02, 0), (W, deep, top), m); B.box((side, -.01, top - .14), (W - side, .2, top), m); return B
B = frame(ALU, side=.05); pane(B, .05, 1.4, .30, 2.61, 1, .06, .05); B.box((.05, .0, 0), (1.4, .2, .30), ALU); pane(B, 1.4, 2.2, .04, 2.61, 1, .03, .06); pane(B, 2.15, 2.95, .04, 2.61, 1, .08, .06); [B.box((x0, .012, 1.02), (x1, .02, 1.09), m) for x0, x1 in ((.1, 1.35), (1.47, 2.12), (2.24, 2.88)) for m in (GOODS[2],)]; [B.box((x0, .012, 1.10), (x1, .02, 1.125), GOODS[1]) for x0, x1 in ((.1, 1.35), (1.47, 2.12), (2.24, 2.88))]; B.quad((.16, .0, 1.25), (.62, .0, 1.25), (.62, .0, 1.9), (.16, .0, 1.9), poster(41)); B.quad((.70, .0, 1.35), (1.1, .0, 1.35), (1.1, .0, 1.75), (.70, .0, 1.75), poster(34)); B.box((1.55, -.4, 0), (2.8, 0, .02), BLK); M['mart'] = B
B = frame(WD); B.box((.12, .02, 0), (1.25, .2, .85), WD); [B.box((x, -.005, .06), (x + .11, .02, .8), WR_) for x in np.arange(.15, 1.2, .125)]; B.quad((.12, .09, .85), (1.25, .09, .85), (1.25, .09, 2.61), (.12, .09, 2.61), GL); [B.box((x, .0, .85), (x + .025, .05, 2.61), WD) for x in np.arange(.14, 1.25, .072)]; B.box((.12, -.01, 1.7), (1.25, .06, 1.74), WD); B.box((1.25, -.02, 0), (1.36, .25, 2.61), WD)
for i in range(2): x = 1.36 + i * .76; B.box((x, .04 + i * .05, .02), (x + .76, .09 + i * .05, .55), WR_); B.quad((x, .05 + i * .05, .55), (x + .76, .05 + i * .05, .55), (x + .76, .05 + i * .05, 2.3), (x, .05 + i * .05, 2.3), GL); [B.box((x + a, .0 + i * .05, .55), (x + a + .03, .05 + i * .05, 2.3), WD) for a in (0, .24, .49, .73)]; [B.box((x, .0 + i * .05, z), (x + .76, .05 + i * .05, z + .03), WD) for z in (1.1, 1.65, 2.27)]
NR = cloth('Noren', '#7a1218'); [B.quad((1.40 + i * .37, -.10 - .015 * (i % 2), 1.72), (1.755 + i * .37, -.10 - .015 * ((i + 1) % 2), 1.72), (1.755 + i * .37, -.06, 2.42), (1.40 + i * .37, -.06, 2.42), NR) for i in range(4)]; B.cyl((1.34, -.07, 2.43), (2.90, -.07, 2.43), .018, WL, 8); B.quad((1.86, -.125, 1.85), (2.42, -.125, 1.85), (2.42, -.085, 2.35), (1.86, -.085, 2.35), poster(37)); B.quad((.3, -.02, 1.95), (1.05, -.02, 1.95), (1.05, -.02, 2.35), (.3, -.02, 2.35), poster(31)); M['izakaya'] = B
B = frame(DARK, side=.06); pane(B, .06, 2.0, .4, 2.61, 1, .06, .05, DARK); B.box((.06, 0, 0), (2.0, .2, .4), DARK); pane(B, 2.0, 2.94, .05, 2.61, 1, .10, .08, DARK, GL, 1.05); B.cyl((2.12, .0, .8), (2.12, .0, 1.5), .018, ALU, 8); q = random.Random(7)
for i in range(7): x, z = .2 + (i % 4) * .44, .55 + (i // 4) * .48 + q.uniform(0, .05); B.quad((x, .0, z), (x + .32, .0, z), (x + .32, .0, z + .32), (x, .0, z + .32), poster([42, 31, 34, 39, 43, 40, 36][i])) if i not in (5,) else None
M['records'] = B
B = frame(WHITE, side=.04); pane(B, .04, 2.05, .12, 2.61, 2, .05, .045, ALU); pane(B, 2.05, 2.96, .03, 2.61, 1, .09, .06, ALU); B.box((.04, 0, 0), (2.05, .2, .12), ALU); B.quad((.25, .02, 1.7), (1.75, .02, 1.7), (1.75, .02, 2.07), (.25, .02, 2.07), poster(30)); B.box((.1, .015, 1.08), (2.0, .03, 1.14), GOODS[11]); M['laundry'] = B
B = frame(BLK, side=.05); B.quad((.05, .10, .02), (2.95, .10, .02), (2.95, .10, 2.61), (.05, .10, 2.61), GL); B.box((.05, -.02, 2.42), (2.95, .12, 2.61), DARK); NEON = [flat('Bulb ' + c, c, .4) for c in ('#ff4a6a', '#ffd24a', '#4ad0ff')]; [B.cyl((.14 + i * .136, -.03, 2.515), (.14 + i * .136, .0, 2.515), .035, NEON[i % 3], 12) for i in range(21)]; B.box((1.46, .0, 0), (1.54, .12, 2.42), DARK); M['arcade'] = B
B = frame(WG); B.box((.12, .0, 0), (1.85, .2, .62), WG); [B.box((x, -.02, .08), (x + .50, .0, .54), WG) for x in (.18, .74, 1.30)]; pane(B, .12, 1.85, .62, 2.05, 3, .06, .05, WG); pane(B, .12, 1.85, 2.05, 2.61, 6, .06, .04, WG); B.box((1.85, -.02, 0), (1.97, .22, 2.61), WG); pane(B, 1.97, 2.88, .5, 2.05, 2, .08, .06, WG, GL, 1.3); pane(B, 1.97, 2.88, 2.05, 2.61, 3, .08, .04, WG); B.box((1.97, .03, 0), (2.88, .1, .5), WG); B.cyl((2.08, .0, 1.0), (2.08, .0, 1.25), .02, GOODS[1], 8); B.quad((.75, .03, 1.45), (1.25, .03, 1.45), (1.25, .03, 1.7), (.75, .03, 1.7), poster(41)); M['cafe'] = B
B = frame(WHITE, side=.10); B.box((.10, .0, 0), (1.95, .2, .75), TL); pane(B, .10, 1.95, .75, 2.61, 1, .06, .05, WHITE); CT = cloth('Half curtain', '#d8d2c0'); B.quad((.15, .04, .8), (1.9, .04, .8), (1.9, .04, 1.45), (.15, .04, 1.45), CT); B.cyl((.12, .035, 1.46), (1.93, .035, 1.46), .012, GOODS[1], 8); pane(B, 1.95, 2.90, .05, 2.61, 1, .08, .09, WHITE, GL, .95); B.quad((.35, .03, 1.8), (1.7, .03, 1.8), (1.7, .03, 2.14), (.35, .03, 2.14), poster(28)); M['barber'] = B
B = frame(WD, side=.08); B.quad((.08, .14, .03), (2.92, .14, .03), (2.92, .14, 2.61), (.08, .14, 2.61), GL); [B.box((x, .05, 0), (x + .05, .16, 2.61), WD) for x in (.98, 1.95)]; q = random.Random(5)
for x0, x1 in ((.12, .96), (2.02, 2.88)):
    for z in (.12, .48, .84): B.box((x0, -.34, z - .02), (x1, .02, z), WL); books(B, x0 + .02, x1 - .02, -.30, -.08, z, q)
    B.box((x0 - .02, -.35, 0), (x0, .02, 1.16), WL); B.box((x1, -.35, 0), (x1 + .02, .02, 1.16), WL); B.box((x0, -.34, 1.12), (x1, .02, 1.14), WL)
M['books'] = B
for nm, s in (('shutter', SH), ('shutter2', SH2)):
    B = Build(); B.box((0, 0, 2.85), (W, .2, G), SLOT); B.box((0, 0, 0), (.12, .2, 2.85), SLOT); B.box((W - .12, 0, 0), (W, .2, 2.85), SLOT); B.box((.12, -.14, 2.52), (W - .12, .1, 2.85), ALU); B.quad((.12, .06, 0), (W - .12, .06, 0), (W - .12, .06, 2.6), (.12, .06, 2.6), s)
    B.box((.12, .03, 0), (W - .12, .08, .09), ALU); B.box((1.36, .035, .55), (1.64, .06, .62), STEEL)
    if nm == 'shutter2': B.quad((.45, .04, 1.2), (1.05, .04, 1.2), (1.05, .04, 1.8), (.45, .04, 1.8), poster(32)); B.quad((1.7, .04, 1.05), (2.1, .04, 1.05), (2.1, .04, 1.45), (1.7, .04, 1.45), poster(39))
    M[nm] = B
B = Build(); hole(B, .45, 2.55, 0, 2.5, .8, G); B.box((.45, .8, 0), (2.55, .9, 2.5), TL); pane(B, .60, 1.50, .03, 2.25, 1, .76, .08, ALU, GL, 1.0); [B.box((1.68 + i * .26, .70, 1.0 + j * .2), (1.92 + i * .26, .80, 1.18 + j * .2), ALU) for i in range(3) for j in range(4)]; [B.box((1.70 + i * .26, .69, 1.13 + j * .2), (1.90 + i * .26, .70, 1.15 + j * .2), BLK) for i in range(3) for j in range(4)]; B.box((2.66, -.03, 1.2), (2.86, 0, 1.55), STEEL); B.quad((1.75, .79, 1.95), (2.4, .79, 1.95), (2.4, .79, 2.27), (1.75, .79, 2.27), poster(38)); M['door'] = B
B = Build(); hole(B, 1.9, 2.6, 2.3, 2.75, .1, G); pane(B, 1.9, 2.6, 2.3, 2.75, 1, .07, .04, ALU, FROST); [B.box((.35 + i * .38, -.14, 1.25), (.63 + i * .38, 0, 1.68), STEEL) for i in range(3)]; [B.cyl((.49 + i * .38, -.15, 1.52), (.49 + i * .38, -.135, 1.52), .09, WHITE, 20) for i in range(3)]; [B.cyl((.49 + i * .38, -.06, 1.68), (.49 + i * .38, -.06, G), .022, STEEL, 8) for i in range(3)]; B.cyl((2.8, -.07, 0), (2.8, -.07, G), .055, WHITE, 12); B.quad((1.75, -.004, .9), (2.35, -.004, .9), (2.35, -.004, 1.75), (1.75, -.004, 1.75), poster(37)); B.box((0, -.03, 0), (W, 0, .35), STEEL); M['wall'] = B
vl = sc.view_layers[0]; a = vl.aovs.add(); a.name = 'mask'; a.type = 'COLOR'; vl.use_pass_diffuse_color = vl.use_pass_normal = vl.use_pass_ambient_occlusion = True; wd = bpy.data.worlds.new('w'); sc.world = wd; wd.light_settings.distance = .45
R = sc.render; R.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; sc.cycles.use_adaptive_sampling = False; R.image_settings.media_type = 'MULTI_LAYER_IMAGE'; R.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; R.filter_size = 1.0
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; co = bpy.data.objects.new('c', cd); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (math.pi / 2, 0, 0)
only = sys.argv[1:]; T = {}
for k, (names, h) in enumerate(((UP, H), (GR, G))):
    for n in names:
        if only and n not in only: continue
        o = [put(M[n].mesh(n), n, (dx * W, 0, 0)) for dx in (-1, 0, 1)]; co.location = (W / 2, -5, h / 2); cd.ortho_scale = max(W, h); R.resolution_x = 1024; R.resolution_y = round(1024 * h / W); cd.ortho_scale = h if h > W else W; p = f'{WORK}bay_{n}.exr'; R.filepath = p; bpy.ops.render.render(write_still=True)
        for x in o: bpy.data.objects.remove(x)
        P = {}
        for q in OpenEXR.File(p, separate_channels=True).parts:
            for c, v in q.channels.items(): P[c.split('.', 1)[-1] if c.startswith('View') else c] = v.pixels
        g = lambda s, cs: np.stack([P[f'{s}.{c}'] for c in cs], -1)
        try: T[n] = dict(col=g('Diffuse Color', 'RGB') if 'Diffuse Color.R' in P else g('DiffCol', 'RGB'), nor=g('Normal', 'XYZ'), ao=P.get('Ambient Occlusion.R', P.get('AO.R')), m=g('mask', 'RGB'))
        except KeyError: print(sorted(P)); raise
        print(n, flush=True)
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
Z = 512; L = UP + GR; COL = 4; A = [Image.new('RGB', (COL * Z, -(-len(L) // COL) * Z)) for _ in range(3)]
def tile(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((Z, Z), Image.LANCZOS)
for i, n in enumerate(L):
    if n not in T: continue
    t = T[n]; at = (i % COL * Z, i // COL * Z); A[0].paste(tile(srgb(t['col'])), at); A[1].paste(tile(np.stack([t['nor'][..., 0] * .5 + .5, t['nor'][..., 2] * .5 + .5, t['ao']], -1)), at); A[2].paste(tile(t['m']), at)
A[0].save(OUT + 'bays_a.webp', quality=90, method=6); A[1].save(OUT + 'bays_n.webp', quality=92, method=6); A[2].save(OUT + 'bays_m.webp', quality=88, method=6); json.dump(L, open(D + '/../data/bays.json', 'w'))
