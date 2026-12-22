"""The three holds: tile maps, floor and wall pictures, and x_zs_hold.js with everything the game needs. python3 wreck_holds.py (after wreck_ships.py out)"""
from wreck_ships import *
from math import hypot
OUT = os.path.join(HERE, '..', 'sprites')
class Hold:
    def __init__(s, k, W, H, half, bow, stern):
        s.k, s.W, s.H = k, W, H; s.g = [['#']*W for _ in range(H)]; c = (H + .5)/2; s.top = []; s.props = []; s.crates = []; s.spawn = []; s.lamps = []
        for x in range(2, W - 2):
            t = x/(W - 1); hh = half*min(1, ((W - 1.4 - x)/bow)**.55, ((x + .6)/stern)**.5)
            for y in range(3, H - 2):
                if abs(y + .5 - c) <= hh: s.g[y][x] = '.'
    def bulk(s, x, d0, d1): # a wall across the ship with a doorway from row d0 to d1
        for y in range(s.H):
            if not d0 <= y <= d1: s.g[y][x] = '#'
    def put(s, k, x, y, w=2):
        if y == 't': y = max(next(j for j in range(s.H) if s.g[j][x + i] != '#') for i in range(w)) # against the back wall
        if y == 'b': y = min(next(j for j in range(s.H - 1, 0, -1) if s.g[j][x + i] != '#') for i in range(w)) # or the front one
        for i in range(w): assert s.g[y][x + i] == '.', (s.k, k, x, y); s.g[y][x + i] = 'o'
        p = [k, round(x + w/2, 2), round(y + .75, 2)]
        if k == 'loot': s.crates.append(p[1:])
        elif k == 'chest': s.chest = p[1:]
        else: s.props.append(p)
    def lay(s, k, x, y): s.props.append([k, x, y])
    def topof(s, x): return next(y for y in range(s.H) if s.g[y][x] != '#')
def holds():
    a = Hold('sloop', 26, 13, 4.4, 9, 2.5); a.bulk(9, 6, 8); a.exit = [15, a.topof(15)]
    a.put('bunk', 4, 't', 3); a.put('chest', 4, 8); a.put('barrels', 11, 'b'); a.put('stack', 16, 'b', 3); a.put('loot', 19, 't'); a.put('loot', 6, 'b'); a.put('barrels', 11, 't'); a.lay('bones', 20.5, 7)
    a.spawn = [[13, 7], [18, 7], [21, 7], [7, 6]]; a.lamps = [[6.5, 0], [13, 0], [20.5, 0]]
    b = Hold('hauler', 32, 15, 5.4, 6, 1.6); b.bulk(9, 6, 8); b.bulk(23, 7, 9); b.exit = [13, b.topof(13)]
    b.put('table', 5, 't'); b.put('chest', 3, 8); b.put('loot', 6, 'b'); b.put('stack', 14, 'b', 3); b.put('stack', 16, 7, 3); b.put('crate', 19, 8); b.put('barrels', 20, 'b'); b.put('stack', 16, 't', 3); b.put('loot', 20, 't'); b.put('bunk', 25, 't', 3); b.put('loot', 26, 'b'); b.put('barrels', 11, 'b'); b.lay('bones', 4.5, 11)
    b.spawn = [[12, 8], [18, 10], [21, 6], [14, 6], [26, 7], [6, 8]]; b.lamps = [[4, 0], [11, 0], [19.2, 0], [24.6, 0]]
    c = Hold('galleon', 36, 17, 6.4, 9, 1.8); c.bulk(10, 7, 9); c.bulk(26, 7, 9); c.exit = [22, c.topof(22)]
    c.put('table', 5, 6); c.put('chest', 3, 9); c.put('bunk', 6, 't', 3); c.put('loot', 7, 'b'); c.put('barrels', 4, 'b')
    for x in (12, 16, 20): c.put('cannon', x, 'b')
    c.put('stack', 13, 8, 3); c.put('stack', 19, 9, 3); c.put('barrels', 12, 't'); c.put('loot', 17, 't'); c.put('crate', 24, 'b'); c.put('bunk', 28, 't', 3); c.put('loot', 28, 'b'); c.put('barrels', 31, 9); c.lay('bones', 17, 11); c.lay('bones', 28.5, 8.6)
    c.spawn = [[14, 6], [17, 9], [21, 7], [24, 10], [15, 11], [29, 7], [6, 10]]; c.lamps = [[4.4, 0], [14.8, 0], [20, 0], [25, 0], [32, 0]]
    for h in (a, b, c):
        h.lamps = [[x, h.topof(int(x)) + .6] for x, _ in h.lamps]
        seen = {tuple(h.exit)}; q = [tuple(h.exit)] # everything can be reached
        for x, y in q:
            for u, v in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (x + u, y + v)
                if n not in seen and h.g[n[1]][n[0]] == '.': seen.add(n); q.append(n)
        fl = sum(r.count('.') for r in h.g); assert len(seen) == fl, (h.k, 'cut off', len(seen), fl)
        for p in h.spawn: assert tuple(p) in seen, (h.k, p)
        for x, y in h.crates + [h.chest]: assert any((int(x) + u, int(y) + 1) in seen or (int(x) + u, int(y) - 1) in seen for u in (-1, 0)), (h.k, x, y)
        h.lay('ladder', h.exit[0] + .5, h.exit[1] + .35)
    return a, b, c
PAL = dict(sloop=(('#a07850', '#8b6544', '#76533a', '#4a3329'), ('#7f8f96', '#5f7480', '#465866', '#2a3643')), hauler=(('#857a74', '#746a68', '#625a5c', '#3e383f'), ('#a0604a', '#7e4a40', '#5f3a3a', '#3a2530')), galleon=(('#8a6040', '#785138', '#654330', '#3d2824'), ('#8f5e3c', '#744a34', '#5a382e', '#372226')))
def paint(h, seed):
    T = 16; W, H = h.W*T, h.H*T; Y, X = np.mgrid[0:H, 0:W].astype(F); fl, wl = (np.stack(col(*c)) for c in PAL[h.k]); im = np.zeros((H, W, 3), F); im[:] = hx('#120d18')
    sol = np.array([[c == '#' for c in r] for r in h.g]); S2 = np.kron(sol, np.ones((T, T), bool))
    row = np.floor(Y/10); off = np.floor(h2(row, seed)*60); sm = np.floor((X + off)/54); fr = np.mod(Y, 10); sx = np.mod(X + off, 54); v = h2(row*3 + sm*7, seed)
    f = fl[np.where(v < .22, 0, np.where(v < .78, 1, 2))]; f[(fr < 1) | (sx < 1)] = fl[3]; f[((sx == 3) | (sx == 51)) & ((fr == 3) | (fr == 7))] = fl[3]; hi = (fr == 1) & (sx > 1); f[hi] = f[hi]*1.08
    n = vn(X, Y, 34, seed); w = n > .76; f[w] = f[w]*.42 + V(38, 92, 108)*.58; e = (n > .735) & ~w; f[e] = f[e]*.7; gl = w & (vn(X*1., Y*3, 15, seed + 4) > .74); f[gl] = V(120, 190, 200); g = (vn(X, Y, 26, seed + 7) > .8) & ~w; f[g] = f[g]*.6 + V(60, 104, 66)*.4
    # shade under the walls
    dt = np.full((H, W), 99.); 
    for x in range(W):
        last = -99
        for y in range(H):
            if S2[y, x]: last = y
            else: dt[y, x] = y - last
    f[dt < 9] *= .62; f[(dt >= 9) & (dt < 13)] *= .82
    im[~S2] = f[~S2]
    face = np.zeros((H, W), bool); top = np.zeros((H, W), bool); depth = np.zeros((H, W))
    for ty in range(h.H):
        for tx in range(h.W):
            if not sol[ty][tx]: continue
            d = next((k for k in (1, 2) if ty + k < h.H and not sol[ty + k][tx]), 0); s = np.s_[ty*T:ty*T + T, tx*T:tx*T + T]
            if d: face[s] = True; depth[s] = (2 - d)*T + np.mod(Y[s], T)
            elif any(0 <= ty + a < h.H and 0 <= tx + b < h.W and not sol[ty + a][tx + b] for a in (-1, 0, 1, 2, 3) for b in (-1, 0, 1)): top[s] = True
    st = np.floor(depth/8); fr = np.mod(depth, 8); off = np.floor(h2(st, seed + 3)*50); sx = np.mod(X + off, 46); v = h2(st*5 + np.floor((X + off)/46), seed + 3); w = wl[np.where(v < .3, 0, np.where(v < .8, 1, 2))]; w[(fr < 1) | (sx < 1)] = wl[3]; hi = (fr == 1) & (sx > 1); w[hi] = w[hi]*1.1
    rb = np.mod(X + 8, 48); r = rb < 9; w[r] = wl[1]; w[rb < 2] = wl[0]; w[(rb >= 7) & (rb < 9)] = wl[2]; w[(rb == 9) | (rb == 47)] = wl[3]; w[(rb == 4) & (np.mod(depth, 11) == 5)] = wl[3]; w[depth < 3] = wl[2]*.8; w[depth > 29] = wl[3]*.8
    ho = vn(X, depth*1.6 + st*0, 19, seed + 11) > .83; ho &= (rb > 11) & (rb < 45) & (depth > 6) & (depth < 24); w[ho] = V(26, 60, 86); m = (vn(X, depth, 17, seed + 5) > .74) & ~ho; w[m] = w[m]*.55 + V(58, 112, 72)*.45; im[face] = w[face]
    t = wl[np.where(np.mod(X + Y*0, 40) < 1, 3, 2)]*.72; im[top] = t[top]
    A = np.pad(S2, 1, mode='edge'); C = lambda dy, dx: ~A[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx]
    near = np.zeros((H, W), bool); fa = np.pad(~(top | face) & S2, 1, mode='edge')
    inner = np.zeros((H, W), bool)
    for d in range(1, 5): # a pale edge on the beams around the rooms
        for dy, dx in ((-d, 0), (0, d), (0, -d)): inner |= np.roll(~S2, (-dy, -dx), (0, 1)) & top
        fr2 = np.roll(face, (-d, 0), (0, 1)) & top; inner |= fr2
    im[inner] = wl[1]*.95; ed = np.zeros((H, W), bool)
    for dy, dx in ((-1, 0), (0, 1), (0, -1), (1, 0)): ed |= np.roll(~S2 | face, (-dy, -dx), (0, 1)) & top
    im[ed] = wl[3]*.5; sf = np.zeros((H, W), bool)
    for dx in (1, -1): sf |= face & np.roll(~S2, dx, 1)
    im[sf] = wl[3]*.6; fo = ~S2 & (dt < 2); im[fo] = V(20, 14, 22)
    # fade the outer planks into the dark
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
def masks(k): # 2 world units per cell; what you can walk on, and what a boat may not enter
    s = SH_[k]; nx = int(s.L/4) + 3; y0 = -int((s.Wd*ST + s.z(s.L)*CT)/4) - 3; y1 = int(s.Wd*ST/4) + 3; hx_, hy = HATCH[k]; mx, my = MAST[k]; D, H = [], []
    box = dict(sloop=[(-200, CAB['sloop'] + 20, -99, 99), (24, 48, -99, -22)], hauler=[(-200, CAB['hauler'] + 14, -99, 99), (82, 126, -99, -6), (-1, 41, -99, -26), (-42, -20, -99, -34)], galleon=[(-200, CAB['galleon'] + 14, -99, 99), (-41, -27, -99, -35), (53, 67, -99, -35), (122, 134, -7, 7)])[k]
    for j in range(y0, y1):
        a = b = ''
        for i in range(-nx, nx):
            x = (i + .5)*4; X = V(x); zt = float(s.z(X)[0]); w = float(s.w(X)[0]) if abs(x) < s.L else 0; Yp = (j + .5)*4; y = (Yp + zt*CT)/ST
            ok = abs(x) < s.L - 6 and abs(y) < w - 5 and not any(p <= x <= q and r <= y <= t for p, q, r, t in box) and not (abs(x - hx_) < 14 and abs(y - hy) < 12) and hypot(x - mx, y - my) > 9 and not any(hypot((x - p)*.8, y - q) < r + 1.5 for p, q, r in s.holes)
            hu = abs(x) < s.L + 2 and any(abs(Yp + z*CT) < (w + 2)*ST for z in np.linspace(0, zt, 6)); a += '1' if ok else '0'; b += '1' if hu or ok else '0'
        D.append(a); H.append(b)
    g = [list(r) for r in D]; seen = set(); up = upat(k); st = (int(up[0]//2) + nx, int(up[1]//2) - y0); assert g[st[1]][st[0]] == '1', (k, 'ladder top'); q = [st]; seen.add(st) # keep only what connects to the ladder
    for x, y in q:
        for u, v in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (x + u, y + v)
            if 0 <= n[1] < len(g) and 0 <= n[0] < len(g[0]) and n not in seen and g[n[1]][n[0]] == '1': seen.add(n); q.append(n)
    D = [''.join('1' if (x, y) in seen else '0' for x in range(len(g[0]))) for y in range(len(g))]
    print(k, 'deck cells', len(seen), 'units', max(x for x, _ in seen)*2 - min(x for x, _ in seen)*2, 'x', max(y for _, y in seen)*2 - min(y for _, y in seen)*2); return nx, y0, D, H
def wu(k, x, y): s = SH_[k]; return [round(x/2, 1), round((y*ST - float(s.z(V(x))[0])*CT)/2, 1)]
def upat(k): return wu(k, LADX[k], float(SH_[k].w(V(LADX[k]))[0]) - 10)
SPOT = dict(sloop=([(-8, 14), (40, 4), (78, 2), (-20, -28)], [(50, -26), (-36, 26)]), hauler=([(-30, 26), (50, 0), (110, 14), (-40, -20), (60, -34)], [(-62, 34), (52, -36), (118, 4)]), galleon=([(-70, 30), (0, -34), (60, 6), (108, -12), (-34, 10), (140, -14)], [(-84, -36), (112, -34), (60, 34)]))
if __name__ == '__main__':
    B = holds(); mf = os.path.join(HERE, 'wreck_meta.json'); meta = dict(json.load(open(mf))); js = []; pv = []
    for i, h in enumerate(B):
        im = paint(h, 5 + i*9); im.quantize(64).save(f'{OUT}/world_hd_hold{i}.png', optimize=True); meta[f'hd_hold{i}'] = [1, im.width, im.height, 0, 0, 0, 't']; pv.append(im)
        js.append(dict(k=h.k, w=h.W, h=h.H, map=[''.join(r) for r in h.g], spawn=h.spawn, crates=h.crates, chest=h.chest, exit=h.exit, lamps=h.lamps, props=h.props))
        C = im.copy(); A = [(p[0], p[1], p[2]) for p in h.props] + [('loot', *c) for c in h.crates] + [('chest', *h.chest)] + [('lamp', x, y) for x, y in h.lamps]
        for n, x, y in sorted(A, key=lambda q: q[2]):
            t = Image.open(f'{OUT}/world_hd_{n}.png'); m = meta[f'hd_{n}']; C.alpha_composite(t, (int(x*16 - m[4]), int(y*16 - m[5])))
        for x, y in h.spawn: C.alpha_composite(Image.open(f'{S}/../game13/sprites/hero_idle_sheet.png').convert('RGBA').crop((0, 0, 48, 48)), (int(x*16 + 8 - 24), int(y*16 + 10 - 38)))
        C.convert('RGB').resize((C.width*2, C.height*2), 0).save(f'{HERE}/../../p_sea/prev/hold{i}.png')
    json.dump(list(meta.items()), open(mf, 'w')); W3 = []
    for k in SH_:
        nx, y0, D, H = masks(k); s = SH_[k]; w = float(s.w(V(LADX[k]))[0]); sp, cr = SPOT[k]; pts = [wu(k, *p) for p in sp]; cs = [wu(k, *p) for p in cr]
        for p in pts + cs: assert D[int(p[1]//2) - y0][int(p[0]//2) + nx] == '1', (k, p, 'not on deck')
        W3.append(dict(k=k, x0=-nx*2, y0=y0*2, deck=D, hull=H, hatch=wu(k, HATCH[k][0], HATCH[k][1] + 14), tie=[LADX[k]/2, round(w*ST/2 + 9, 1)], up=upat(k), mast=wu(k, *MAST[k]), dspawn=pts, dcrate=cs, yb=round(-s.Wd*ST/2 - 8), yf=round((w*ST - float(s.z(V(0.))[0])*CT)/2, 1), w=round(s.L), h=round(s.Wd*ST)))
    src = open(os.path.join(HERE, 'hold_code.js')).read().replace('/*HDW*/', json.dumps(W3, separators=(',', ':'))).replace('/*HDL*/', json.dumps(js, separators=(',', ':'))); open(os.path.join(HERE, '..', 'src', 'x_zs_hold.js'), 'w').write(src); print(len(src))
