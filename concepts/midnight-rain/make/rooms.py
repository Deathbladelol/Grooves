"""What is behind the glass: 8 shops and 8 rooms upstairs, each photographed so that the game can give it depth again.
A room is 3 m wide, 3 m high, 4 m deep. The camera stands 2.4 m in front of the opening, and the opening fills the picture.
./bp.sh rooms.py name ...   then   ./bp.sh rooms.py pack -> ../tex/rooms.webp"""
import sys
from parts import *
from PIL import Image
NAMES = ['mart', 'izakaya', 'records', 'laundry', 'arcade', 'cafe', 'barber', 'books', 'living', 'office', 'curtain', 'kitchen', 'blinds', 'bedroom', 'tvroom', 'plants']
if sys.argv[1] == 'pack':
    A = Image.new('RGB', (2048, 2048))
    for i, n in enumerate(NAMES): A.paste(Image.open(f'{WORK}room_{n}.png').convert('RGB').resize((512, 512), Image.LANCZOS), (i % 4 * 512, i // 4 * 512))
    A.save(OUT + 'rooms.webp', quality=88, method=6); sys.exit()
def start():
    bpy.ops.wm.read_factory_settings(use_empty=True); import lib; lib._lib.clear()
def shell(B, wall, floor, ceil, d=4): B.quad((0, d, 0), (3, d, 0), (3, d, 3), (0, d, 3), wall); B.quad((0, 0, 0), (0, d, 0), (0, d, 3), (0, 0, 3), wall); B.quad((3, d, 0), (3, 0, 0), (3, 0, 3), (3, d, 3), wall); B.quad((0, 0, 0), (3, 0, 0), (3, d, 0), (0, d, 0), floor); B.quad((0, d, 3), (3, d, 3), (3, 0, 3), (0, 0, 3), ceil)
def tubes(B, m, x=(.5, 2.1), y0=.4, y1=3.6, z=2.93): [B.box((a, y0, z), (a + .4, y1, z + .05), m) for a in x]
def make(n):
    global GOODS
    q = random.Random(n); F = lambda nm, c, r=.5, e=0, ec=None: flat(nm, c, r, 0, e, ec); GOODS[:] = [F('g' + str(i), c, .45) for i, c in enumerate(('#b8322a', '#e2b23a', '#2f6f9f', '#e9e6dc', '#3d7a4a', '#d9753a', '#6b3f7a', '#1f2a3a', '#c9c4b0', '#7a4a2a', '#d64c7a', '#4fb0b8', '#f2efe6', '#a3c14a'))]
    B = Build(); white, tile, alu, dark = F('w', '#dfe2e0', .6), F('t', '#c9ccca', .12), F('alu', '#a9adb0', .35), F('dk', '#1c1c20', .5); wd, wl = wood('wd', '#4a2c1a'), wood('wl', '#a8743f'); cream = F('cr', '#d8c7a4', .8)
    if n == 'mart':
        shell(B, white, tile, white); tubes(B, F('L', '#ffffff', .5, 22, '#eaf5ff')); shelf(B, .02, 2.98, 3.45, 3.95, (.25, .65, 1.05, 1.45, 1.85), white, q)
        for x0, x1 in ((.0, .45), (2.55, 3.0)): 
            for z in (.25, .62, .99, 1.36): B.box((x0, .5, z - .03), (x1, 3.3, z), white); [goods(B, x0 + .04, x1 - .04, y, y + .22, z, q, w=(.06, .1)) for y in np.arange(.5, 3.2, .24)]
        for y in (1.5, 2.5): shelf(B, .95, 2.05, y, y + .22, (.22, .52, .82, 1.10), white, q, hi=(.1, .22)); goods(B, .97, 2.03, y - .22, y, .82, q, hi=(.1, .2)); B.box((.95, y - .24, .79), (2.05, y, .82), white)
        B.box((0, 3.42, 2.25), (3, 3.5, 2.6), F('sg', '#2f6fc0', .4, 1.6)); model('korean_fire_extinguisher_01', (.6, .35, 0))
    elif n == 'izakaya':
        shell(B, wd, wd, F('c', '#2a1a10', .8)); warm = F('L', '#ffffff', .5, 26, '#ffb060'); B.box((.25, 2.3, 0), (2.75, 2.85, 1.0), wl); B.box((.2, 2.2, 1.0), (2.8, 2.95, 1.05), wl); [model('bar_chair_round_01', (x, 1.75, 0), x) for x in (.55, 1.2, 1.85, 2.5)]; shelf(B, .1, 2.9, 3.6, 3.95, (1.15, 1.55, 1.95), wl, q, bottles=.95, hi=(.22, .32), w=(.07, .1)); [B.quad((.12 + i * .4, 3.55, 2.4), (.42 + i * .4, 3.55, 2.4), (.42 + i * .4, 3.55, 2.85), (.12 + i * .4, 3.55, 2.85), F('menu', '#e8d8b0', .8)) for i in range(7)]
        red = F('lan', '#d8331c', .6, 5, '#ff4a1c')
        for x in (.55, 1.5, 2.45): B.cyl((x, 1.9, 1.95), (x, 1.9, 2.4), .17, red, 18, .17); B.cyl((x, 1.9, 2.4), (x, 1.9, 2.44), .09, dark, 12); B.cyl((x, 1.9, 2.44), (x, 1.9, 3), .006, dark, 6)
        B.box((.3, 2.4, 2.75), (2.7, 2.6, 2.78), warm); goods(B, .4, 2.6, 2.4, 2.6, 1.05, q, bottles=.8, hi=(.1, .22)); model('round_wooden_table_01', (.55, .75, 0)); model('wooden_stool_01', (1.15, .75, 0)); model('wine_bottles_01', (.55, .75, .76)); light('AREA', (1.5, 1, 2.9), 26, '#ffb468', (1.5, 1, 0), 1)
    elif n == 'records':
        shell(B, F('w2', '#6a4f7a', .7), wd, F('c', '#1a1620', .8)); [B.box((.2 + i * .9, 1.0, 2.9), (.3 + i * .9, 3.4, 2.94), F('L', '#ffffff', .5, 40, '#ffc890')) for i in range(3)]
        for y in (1.0, 2.2):
            for i in range(3): x = .15 + i * .92; B.box((x, y, 0), (x + .86, y + .55, .72), wl); [B.box((x + .04 + k * .028, y + .05, .60), (x + .055 + k * .028, y + .5, .60 + q.uniform(.24, .30)), q.choice(GOODS)) for k in range(28)]
        for i in range(8):
            for j in range(3): x, z = .10 + i * .355, 1.45 + j * .37; m = q.choice(GOODS); B.box((x, 3.96, z), (x + .31, 3.99, z + .31), m); B.cyl((x + .155, 3.955, z + .155), (x + .155, 3.95, z + .155), .09, q.choice(GOODS), 18)
        for s in (0, 2.94):
            for i in range(6): B.box((s, .7 + i * .5, 1.5), (s + .06, 1.05 + i * .5, 1.85), q.choice(GOODS))
        light('AREA', (1.5, 1.6, 2.85), 45, '#ffd0a0', (1.5, 1.6, 0), 1.5)
    elif n == 'laundry':
        shell(B, F('w3', '#cfe4e2', .5), tile, white); tubes(B, F('L', '#ffffff', .5, 24, '#e4fbff')); blk = F('gl', '#101418', .08); st = flat('st', '#b9bec2', .25, .8)
        for x0 in np.arange(.06, 2.9, .72):
            for z in (.05, 1.15): B.box((x0, 3.3, z), (x0 + .68, 3.98, z + 1.05), white); B.cyl((x0 + .34, 3.31, z + .5), (x0 + .34, 3.26, z + .5), .25, st, 28); B.cyl((x0 + .34, 3.27, z + .5), (x0 + .34, 3.255, z + .5), .19, blk, 28); B.box((x0 + .06, 3.28, z + .86), (x0 + .4, 3.31, z + .97), GOODS[11]); B.box((x0 + .46, 3.28, z + .87), (x0 + .6, 3.31, z + .95), F('led', '#30ffb0', .4, 3))
        for y0 in np.arange(.5, 3, .75): B.box((.0, y0, .05), (.62, y0 + .7, 1.1), white); B.cyl((.62, y0 + .35, .55), (.66, y0 + .35, .55), .24, st, 28); B.cyl((.65, y0 + .35, .55), (.67, y0 + .35, .55), .18, blk, 28)
        model('modular_street_seating', (2.2, 1.5, 0), 0) if False else B.box((1.6, 1.3, .38), (2.8, 1.7, .44), wl); [B.box((x, 1.35, 0), (x + .05, 1.65, .38), alu) for x in (1.7, 2.65)]; B.box((2.3, 1.35, .44), (2.65, 1.65, .72), GOODS[2]); model('potted_plant_04', (2.7, .7, 0))
    elif n == 'arcade':
        shell(B, F('w4', '#2a1f4a', .6), F('fl', '#18142a', .15), F('c', '#100c1c', .8)); cols = ('#ff4fa0', '#4ad0ff', '#ffd24a', '#7a5aff', '#4affa0', '#ff6a3a')
        def cab(x, y, c, r=0):
            m = F('cab' + c, c, .35); s = F('scr' + c, c, .3, 7); B.box((x, y, 0), (x + .62, y + .7, .85), dark); B.box((x, y + .12, .85), (x + .62, y + .7, 1.75), dark); B.quad((x + .05, y + .10, .95), (x + .57, y + .10, .95), (x + .57, y + .10, 1.42), (x + .05, y + .10, 1.42), s); B.box((x, y + .0, 1.5), (x + .62, y + .2, 1.75), m); B.quad((x + .03, y - .005, 1.52), (x + .59, y - .005, 1.52), (x + .59, y - .005, 1.73), (x + .03, y - .005, 1.73), F('mq' + c, c, .3, 9)); B.box((x + .02, y - .16, .8), (x + .6, y + .1, .87), m)
            [B.box((x + .1 + q.random() * .35, y + .09, .98 + q.random() * .35), (x + .16 + q.random() * .35, y + .095, 1.05 + q.random() * .35), GOODS[7]) for _ in range(5)]
        for i in range(4): cab(.10 + i * .72, 3.2, cols[i]); 
        for i in range(2): cab(.06, 1.0 + i * 1.0, cols[4 + i]); cab(2.32, 1.2 + i * 1.0, cols[(2 + i) % 6])
        [B.box((0, .3 + i * .9, 2.86), (3, .36 + i * .9, 2.9), F('ne' + c, c, .4, 14)) for i, c in enumerate(('#ff3f9a', '#3fc0ff', '#ffb03a', '#8a5aff'))]; B.box((.4, 3.95, 2.1), (2.6, 3.99, 2.6), poster(27, 2.5)); light('AREA', (1.5, 1.5, 2.8), 30, '#c0a0ff', (1.5, 1.5, 0), 1.5)
    elif n == 'cafe':
        shell(B, F('w5', '#9a7a5a', .8), wd, F('c', '#4a3626', .8)); B.box((.2, 2.7, 0), (2.8, 3.1, 1.02), F('cb', '#24443a', .5)); B.box((.15, 2.62, 1.02), (2.85, 3.15, 1.07), wl); shelf(B, .3, 2.7, 3.7, 3.97, (1.3, 1.7, 2.1), wl, q, hi=(.1, .24), bottles=.6)
        L = F('L', '#ffffff', .5, 60, '#ffc27a')
        for x in (.5, 1.17, 1.83, 2.5): B.cyl((x, 2.75, 2.05), (x, 2.75, 2.25), .15, dark, 20, .04); B.cyl((x, 2.75, 2.03), (x, 2.75, 2.05), .1, L, 16); B.cyl((x, 2.75, 2.25), (x, 2.75, 3), .006, dark, 6)
        for x, y in ((.7, .85), (2.2, 1.25)): model('round_wooden_table_01', (x, y, 0)); model('dining_chair_02', (x - .62, y, 0), math.pi / 2); model('dining_chair_02', (x + .6, y, 0), -math.pi / 2); B.cyl((x, y, 2.1), (x, y, 2.3), .16, dark, 20, .04); B.cyl((x, y, 2.08), (x, y, 2.1), .1, L, 16)
        B.box((1.9, 2.72, 1.07), (2.5, 3.05, 1.5), flat('esp', '#b9bec2', .2, .9)); model('potted_plant_01', (2.7, .5, 0)); light('AREA', (1.5, 1.4, 2.9), 26, '#ffc890', (1.5, 1.4, 0), 1.5)
    elif n == 'barber':
        shell(B, F('w6', '#d5dde0', .6), tile, white); tubes(B, F('L', '#ffffff', .5, 20, '#fff2dc')); mir = flat('mir', '#ffffff', .02, 1)
        for i in range(2): x = .25 + i * 1.4; B.box((x, 3.93, .95), (x + 1.1, 3.98, 2.2), mir); B.box((x - .04, 3.94, .91), (x + 1.14, 3.99, 2.24), wl); B.box((x, 3.6, .8), (x + 1.1, 3.98, .86), wl); goods(B, x + .05, x + 1.05, 3.65, 3.8, .86, q, hi=(.1, .22), bottles=.9); model('BarberShopChair_01', (x + .55, 2.55, 0), math.pi)
        for i, c in enumerate(('#c8202a', '#f2f2f2', '#2050b0') * 5): B.cyl((2.8, 1.0, .9 + i * .06), (2.8, 1.0, .96 + i * .06), .09, F('pole' + c, c, .3, 2.0), 20)
        B.box((.0, .9, .0), (.5, 2.0, .42), GOODS[9]); B.box((0, .9, .42), (.12, 2.0, .85), GOODS[9])
    elif n == 'books':
        shell(B, wl, wd, cream); tubes(B, F('L', '#ffffff', .5, 15, '#ffd9a0'), (.55, 2.05))
        for z in np.arange(.1, 2.5, .33): B.box((0, 3.65, z - .025), (3, 3.98, z), wd); books(B, 0.02, 2.98, 3.68, 3.9, z, q); [(B.box((a, .35, z - .025), (b, 3.65, z), wd)) for a, b in ((0, .30), (2.70, 3))]
        for z in np.arange(.1, 2.5, .33):
            y = .4
            while y < 3.6: k = q.uniform(.015, .05); h = q.uniform(.19, .28); B.box((.0, y, z), (.27, y + k, z + h), q.choice(GOODS)); B.box((2.73, y, z), (3.0, y + k, z + h), q.choice(GOODS)); y += k + .002
        B.box((1.0, 1.2, 0), (2.0, 2.9, .72), wd); [books(B, 1.02, 1.98, y, y + .2, .72, q, (.02, .16)) for y in np.arange(1.25, 2.8, .26)]; model('book_encyclopedia_set_01', (1.5, 1.35, .75))
    elif n in ('living', 'tvroom', 'plants', 'bedroom'):
        c = dict(living='#d9b98a', tvroom='#7a86a0', plants='#d8d2b8', bedroom='#d8a888')[n]; shell(B, F('w7', c, .85), wl, F('c', '#e6dfd0', .85)); CU = cloth('cu', dict(living='#b88a50', tvroom='#4a5a78', plants='#e4e0d0', bedroom='#a86858')[n])
        B.box((0, .12, 0), (.42, .2, 2.75), CU); B.box((2.58, .12, 0), (3, .2, 2.75), CU)
        if n == 'living': model('sofa_02', (1.5, 3.3, 0)); model('modern_ceiling_lamp_01', (1.5, 2, 3)); light('POINT', (1.5, 2, 2.3), 130, '#ffc684', size=.18); model('potted_plant_01', (.6, 2.7, 0)); B.box((.6, 3.95, 1.5), (1.3, 3.99, 2.1), poster(40)); model('side_table_01', (2.5, 2.4, 0))
        if n == 'tvroom': B.box((.7, 3.4, .5), (2.3, 3.46, 1.4), F('tv', '#7fb8ff', .3, 7, '#6aa8ff')); B.box((.6, 3.3, 0), (2.4, 3.8, .45), wd); model('sofa_02', (1.5, 1.9, 0), math.pi); light('AREA', (1.5, 3.3, 1), 30, '#7ab0ff', (1.5, 0, 1), 1)
        if n == 'plants': [model(k, p, i) for i, (k, p) in enumerate((('potted_plant_01', (.5, .8, 0)), ('potted_plant_02', (2.3, 1.0, .5)), ('potted_plant_04', (1.6, 1.1, 0)), ('potted_plant_01', (2.6, 2.6, 0)), ('potted_plant_04', (.9, 2.4, .8))))]; B.box((1.9, .8, .44), (2.8, 1.3, .5), wd); model('mid_century_lounge_chair', (1.5, 2.8, 0), .5); light('POINT', (1.5, 2, 2.6), 120, '#ffe0b0', size=.2)
        if n == 'bedroom': B.box((.7, 2.2, 0), (2.4, 4, .45), F('bed', '#e6dcd0', .9)); B.box((.8, 3.4, .45), (1.5, 3.8, .6), white); B.box((1.6, 3.4, .45), (2.3, 3.8, .6), white); model('desk_lamp_arm_01', (.4, 3.4, .6)); light('POINT', (.45, 3.3, 1.1), 60, '#ff9c58', size=.12); B.box((.2, 3.2, 0), (.65, 3.8, .6), wd)
    elif n == 'office':
        shell(B, F('w8', '#c3c9cc', .7), F('fl2', '#5a6068', .9), white); [B.box((.3 + i * 1.3, .5 + j * 1.2, 2.95), (1.4 + i * 1.3, .8 + j * 1.2, 2.98), F('L', '#ffffff', .5, 14, '#eef6ff')) for i in range(2) for j in range(3)]; [model('metal_office_desk', (1.5, y, 0), a) for y, a in ((1.5, 0), (2.9, math.pi))]
        for y in (1.4, 2.8): [B.box((x, y, .8), (x + .45, y + .04, 1.15), F('mon', '#a8c8e8', .3, 1.5)) for x in (.9, 1.6)]
        shelf(B, .05, 2.95, 3.6, 3.95, (.4, .8, 1.2, 1.6), alu, q, bottles=0, hi=(.22, .32), w=(.05, .09)); model('potted_plant_04', (.3, .7, 0))
    elif n == 'kitchen':
        shell(B, F('w9', '#e2ddc8', .5), wl, white); B.box((0, 3.4, 0), (3, 4, .88), F('kc', '#cfd6d4', .4)); B.box((0, 3.35, .88), (3, 4, .93), alu); B.box((0, 3.6, 1.7), (3, 4, 2.4), F('kc2', '#cfd6d4', .4)); goods(B, .1, 2.9, 3.7, 3.9, .93, q, bottles=.6); model('modern_ceiling_lamp_01', (1.5, 2, 3)); light('POINT', (1.5, 2, 2.3), 140, '#fff0d0', size=.2); model('round_wooden_table_01', (1.5, 1.9, 0)); model('dining_chair_02', (.8, 1.9, 0), math.pi / 2); model('dining_chair_02', (2.2, 1.9, 0), -math.pi / 2)
    elif n == 'curtain':
        shell(B, cream, wd, cream); B.quad((0, .15, 0), (3, .15, 0), (3, .15, 3), (0, .15, 3), cloth('cu', '#e2c89a', k=9)); CV = B.mats[-1]; b = CV.node_tree.nodes['Principled BSDF']; NT(CV).link(b.inputs['Base Color'].links[0].from_socket, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .75
    elif n == 'blinds':
        shell(B, F('w8', '#c3c9cc', .7), F('fl2', '#5a6068', .9), white); [B.box((0, .10, z), (3, .16, z + .034), F('bl', '#d8dcd8', .6)) for z in np.arange(0, 3, .062)]; tubes(B, F('L', '#ffffff', .5, 16, '#e8f4ff')); shelf(B, .05, 2.95, 3.6, 3.95, (.4, .8, 1.2, 1.6), alu, q, bottles=0); light('AREA', (1.5, 1.0, 2.8), 20, '#eef6ff', (1.5, 0, 1), 1)
    put(B.mesh('room')); w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = .02
    c = cam((1.5, -2.4, 1.5), (1.5, 0, 1.5), 50); c.data.sensor_width = 36; c.data.lens = 36 * 2.4 / 3; c.data.clip_start = 2.41
    render(f'{WORK}room_{n}.png', 640, 640, 56, exposure=dict(arcade=.7, izakaya=.9, records=.4, tvroom=.6).get(n, 0), look='AgX - Medium High Contrast', thr=.03); print('EXP', n, flush=True)
for n in sys.argv[1:]: start(); make(n)
