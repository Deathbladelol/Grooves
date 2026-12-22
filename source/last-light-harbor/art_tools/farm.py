# farm buildings: barn, troughs, hay, nest box, scarecrow, beehive, salt lick, smoker, saddle rack and fence posts
from harbor import *
from props import P as _P
W.clear()
HAY = M('#ffe89a', '#e8b84a', '#a87a34', '#45301c'); BARN = M('#e0705a', '#b0443c', '#70283a', '#2a101c'); WAT = M('#c8f4ff', '#6cc4ec', '#3f86c4', '#1c3a68', spec='#ffffff'); SALT = M('#ffffff', '#f3d8dc', '#c4a0b4', '#4a3448'); CORN = M('#fff0a0', '#f8c840', '#c08428', '#4a2c14'); HONEY = M('#ffd878', '#f0a030', '#b06420', '#40200c')
def trough(fill):
    m = Model()
    for x in (-12, 12): m.box((x, 0, 3.4), (1.4, 5.4, 3.4), DWOOD, r=.4)
    m.box((0, 4.6, 6.4), (16, 1.1, 3), WOOD, r=.5); m.box((0, -4.6, 6.4), (16, 1.1, 3), WOOD, r=.5); m.box((-15.4, 0, 6.4), (1.1, 5, 3), WOOD, r=.5); m.box((15.4, 0, 6.4), (1.1, 5, 3), WOOD, r=.5); m.box((0, 0, 4.4), (15, 4.6, .8), DWOOD, r=.2)
    if fill == 'feed':
        m.box((0, 0, 7), (14.4, 3.8, 1), HAY, r=.6); R = rng(4)
        for i in range(16): m.ball((R.uniform(-13, 13), R.uniform(-3, 3), 8.4), (2, 1.6, 1.3), HAY if i % 3 else CORN)
        m.ball((-7, 1, 9.4), (1.9, 1.7, 1.6), CORR); m.ball((6, -1, 9.2), (2.6, 1.3, 1.2), CORN)
    if fill == 'water': m.box((0, 0, 7.6), (14.6, 3.9, .7), WAT, r=.3)
    return m
_P('farm_trough', 44, 30, 22, 20)(lambda: trough(''))
_P('farm_troughf', 44, 34, 22, 24)(lambda: trough('feed'))
def tub(full):
    m = Model(); m.cyl((0, 0, 5), 9.6, 5, STONE, r2=10.6, rd=.8); m.cyl((0, 0, 9.8), 8.6, .7, WAT if full else BLACK, rd=.2); m.ring((0, 0, 9.9), 9.8, 1.1, ROCK)
    m.box((0, -10, 9), (1.6, 1.6, 9), WOOD, r=.4); m.limb((0, -9.4, 16), (0, -4.6, 14.6), 1, .9, IRON); m.limb((0, -10, 18), (6, -11, 21), .8, .7, IRON); return m
_P('farm_water', 34, 46, 17, 32)(lambda: tub(0)); _P('farm_waterf', 34, 46, 17, 32)(lambda: tub(1))
@_P('farm_hay', 44, 36, 22, 26)
def _():
    m = Model(); m.box((0, 0, 7), (13, 7.6, 7), HAY, r=1.6)
    for x in (-6, 6): m.box((x, 0, 7), (.7, 7.9, 7.3), ROPE, r=.2)
    R = rng(9)
    for i in range(12): x, y = R.uniform(-13, 13), R.uniform(5, 10); m.limb((x, y, R.uniform(0, 10)*(y < 8)), (x + R.uniform(-3, 3), y + 2, 0), .5, .3, HAY)
    return m
@_P('farm_barn', 128, 130, 64, 108)
def _():
    m = Model(); m.box((0, -14, 2), (42, 22, 2), STONE, r=.8); m.box((0, -14, 18), (40, 20, 16), BARN, r=.6)
    for x in range(-36, 41, 8): m.box((x, 6.2, 18), (.5, .4, 15.6), M('#c05a4c', '#8d3638', '#5c2032', '#2a101c'), r=.1)
    # a gambrel roof with its ridge front to back
    for z, hw in ((36, 38), (41, 33.5), (46, 27), (50, 18), (53.4, 9)): m.box((0, -14, z), (hw, 19.6, 3), BARN, r=.4)
    SR = M('#8a8498', '#5f586e', '#3d374a', '#17131f')
    for s in (-1, 1): m.box((s*35.6, -13, 42.5), (12.4, 23.4, 1.5), SR, r=.4, rot=(0, s*.98, 0)); m.box((s*15, -13, 55), (17.4, 23.4, 1.5), SR, r=.4, rot=(0, s*.33, 0))
    for s in (-1, 1): m.limb((s*42, 9.8, 32.6), (s*30, 9.8, 50.6), 1.3, 1.3, PAINT); m.limb((s*30, 9.8, 50.6), (0, 9.8, 60.4), 1.3, 1.3, PAINT)
    m.box((0, 6.8, 15), (14, .8, 13), DWOOD, r=.3)
    for s in (-1, 1): m.box((s*7, 7.8, 15), (6.4, .7, 12.4), M('#d0644e', '#9a3c38', '#642438', '#2a101c'), r=.3); [m.limb((s*7 - 5.4*q, 8.8, 4), (s*7 + 5.4*q, 8.8, 26), .9, .9, PAINT) for q in (-1, 1)]; m.box((s*13.6, 7.8, 15), (.9, 1, 13), PAINT, r=.2)
    m.box((0, 7.8, 28), (14.6, 1, 1), PAINT, r=.2); m.box((0, 6.8, 43), (5.4, .8, 5), BLACK, r=.4); m.ball((0, 7.4, 40), (5, 2.6, 2.4), HAY)
    for s in (-1, 1): m.box((s*5.8, 7.6, 43), (.8, .8, 5.8), PAINT, r=.2)
    m.box((0, 7.6, 48.6), (6.4, .8, .8), PAINT, r=.2)
    for x in (-27, 27): windo(m, x, 6.6, 18, 4.4, 4.4)
    m.box((-31, 13, 4.4), (6, 4, 4.4), HAY, r=1.2); m.box((-31, 13, 4.4), (.6, 4.3, 4.7), ROPE, r=.1); m.cyl((30, 12, 4), 3.8, 4, WOOD, rd=.9); m.ring((30, 12, 4), 3.9, .5, IRON); return m
def nest(n):
    m = Model()
    for s in (-1, 1): m.limb((s*8, -2, 0), (s*8, -2, 7), 1.2, 1.1, DWOOD)
    m.box((0, -2, 7), (11, 6.4, 1.4), WOOD, r=.4); m.box((0, -7.6, 13), (11, 1, 6.6), WOOD, r=.4)
    for x in (-10.4, 10.4): m.box((x, -2.4, 12.6), (1, 6, 6), WOOD, r=.4)
    m.box((0, -2, 20), (13, 8, 1.2), SHR, r=.4, rot=(-.2, 0, 0)); m.ball((0, -1.4, 9.6), (9.4, 5.6, 2.4), HAY); m.box((0, 4.2, 9), (11, .9, 1.8), DWOOD, r=.4)
    for i in range(n): m.ball((-4 + i*4, 1.6 - (i == 1), 11.8), (1.8, 1.7, 2.1), WHITE)
    return m
_P('farm_nest', 34, 40, 17, 32)(lambda: nest(0)); _P('farm_nestf', 34, 40, 17, 32)(lambda: nest(3))
@_P('farm_scare', 46, 62, 23, 53)
def _():
    m = Model(); m.limb((0, 0, 0), (0, 0, 32), 1.3, 1.1, WOOD); m.limb((-15, 0, 24), (15, 0, 24), 1.1, 1, WOOD); m.box((0, .4, 21), (6, 3.6, 7), NAVY, r=1.6); m.ball((0, .6, 13.4), (6.6, 4, 2.4), NAVY)
    for s in (-1, 1): m.limb((s*5, .4, 24.6), (s*12, .4, 23.6), 2.9, 2.3, NAVY); [m.limb((s*12.6, .6, 23.6), (s*(15.6 + (i == 1)), .8 + i, 21.4 - i*1.6), .8, .4, HAY) for i in range(3)]
    for x in (-4, -1, 2, 5): m.limb((x, 1.6, 12.6), (x*1.2, 2.4, 8.4 + x % 2), .8, .4, HAY)
    m.box((2.6, 4, 19), (1.8, .5, 1.9), CORY, r=.2); m.ball((0, .8, 33), (5, 4.6, 5), CLOTH if False else ROPE); m.cyl((0, .4, 37), 8.6, .7, HAY, rd=.3); m.cyl((0, .4, 40), 4.6, 3, HAY, r2=3.4, rd=.9); m.cyl((0, .4, 38.2), 4.9, .8, CLOTH, rd=.2)
    for s in (-1, 1): m.ball((s*1.9, 5, 33.8), (.9, .7, 1), BLACK)
    m.path([(-2.4, 5.2, 31.4), (0, 5.4, 30.6), (2.4, 5.2, 31.4)], [.45, .45, .45], BLACK); return m
@_P('farm_hive', 34, 46, 17, 36)
def _():
    m = Model()
    for x in (-7, 7):
        for y in (-5, 5): m.limb((x, y, 0), (x*.9, y*.9, 6), 1.1, 1, DWOOD)
    m.box((0, 0, 7), (9.6, 7.8, 1), WOOD, r=.3); m.box((0, 0, 13), (8.4, 6.6, 5), PAINT, r=.6); m.box((0, 0, 22), (8.4, 6.6, 3.6), CORY, r=.6); m.box((0, 0, 18.2), (8.9, 7.1, .7), DWOOD, r=.2); m.box((0, 0, 26.6), (10, 8.2, 1.2), SH, r=.4); m.box((0, 6.9, 10), (3.6, .6, .9), BLACK, r=.2); m.box((0, 8, 8.8), (5, 1.6, .5), WOOD, r=.2)
    m.ball((5.6, 7, 18), (1.4, .8, 2.4), HONEY)
    for x, y, z in ((-9, 9, 19), (9.6, 7, 25), (2, 10, 14)): m.ball((x, y, z), (1.2, .9, .9), CORN); m.ball((x + .9, y + .2, z), (.5, .8, .8), BLACK); m.ball((x, y, z + 1.2), (.8, .5, .6), WHITE)
    return m
@_P('farm_salt', 26, 32, 13, 24)
def _():
    m = Model(); m.limb((0, 0, 0), (0, 0, 9), 2, 1.8, WOOD); m.box((0, 0, 9.4), (6.4, 5.4, 1), DWOOD, r=.4); m.box((0, 0, 14), (4.8, 4, 4), SALT, r=1.2); m.ball((4.6, 3.6, 16.6), (2, 1.8, 1.8), DWOOD); return m
@_P('farm_smoker', 44, 62, 22, 50)
def _():
    m = Model(); rockpile(m, [(-9, 5, 4), (9, 5, 4.2), (0, 8, 3.4)], ROCK); m.box((0, -1, 5), (10.4, 8, 5), STONE, r=1); m.ball((0, 7, 4.6), (3.6, 1.2, 3), BLACK); m.ball((0, 7.8, 3.6), (2.4, .9, 1.8), FLAME); m.box((0, -1, 20), (9.4, 7, 11), DWOOD, r=.6)
    for x in range(-8, 9, 4): m.box((x, 6.2, 20), (.4, .3, 10.6), BLACK, r=.1)
    m.box((0, 6.4, 19), (4.6, .5, 8), WOOD, r=.3); m.ball((3, 7.2, 19), .7, BRASS); gable(m, 0, -1, 30.6, 9.4, 7.4, 6, SHR, 2, 3); m.cyl((4, -3, 39), 2, 4, IRON); m.cyl((4, -3, 43.4), 2.8, .7, IRON)
    m.limb((-10, 4, 27), (-16, 4, 27), .7, .6, WOOD); [m.ball((-12 - i*3, 4.4, 23.6), (1.2, .9, 2.6), CORR) for i in range(2)]; return m
@_P('farm_post', 14, 30, 7, 24)
def _():
    m = Model(); m.box((0, 0, 8.6), (1.9, 1.9, 8.6), WOOD, r=.6); m.box((0, 0, 17), (2.4, 2.4, .8), DWOOD, r=.3); return m
@_P('farm_gate', 26, 30, 13, 24)
def _():
    m = Model()
    for x in (-8, 8): m.box((x, 0, 9.4), (1.7, 1.8, 9.4), DWOOD, r=.5)
    for z in (4.6, 8.8, 13): m.box((0, .6, z), (7, .8, 1.2), PAINT, r=.3)
    m.limb((-6, 1.6, 4), (6, 1.6, 13.4), .8, .8, PAINT); m.ball((6.4, 2.2, 9), .8, BRASS); return m
if __name__ == '__main__':
    with Pool(4) as p: res = p.map(one, list(W), chunksize=1)
    if sys.argv[1] == 'preview':
        Z = 4; WW = 1500; S = Image.new('RGBA', (WW, 2000), (120, 160, 80, 255)); x = y = mh = 0
        for n, im in res:
            im = im.resize((im.width*Z, im.height*Z), 0)
            if x + im.width > WW: x = 0; y += mh; mh = 0
            S.paste(im, (x, y), im); x += im.width; mh = max(mh, im.height)
        S.crop((0, 0, WW, y + mh)).convert('RGB').save('prevh.png')
    else:
        meta = {}
        for n, im in res: i, px, py = crop_img(n, im); i.save(f'out/world_{n}.png'); meta[n] = [1, i.width, i.height, 0, px, py, 't']
        json.dump(meta, open('out/farm.json', 'w')); print(json.dumps(meta))
