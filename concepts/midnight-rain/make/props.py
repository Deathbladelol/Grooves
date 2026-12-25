"""Street things: scanned objects made light, and built ones (poles, lamps, signals, vending machines, balconies, roof tanks).
./bp.sh props.py -> ../data/props.json (shapes) and ../tex/props.webp (their pictures, 256 px each)"""
import sys, base64
from lib import *; import lib
from PIL import Image
bpy.ops.wm.read_factory_settings(use_empty=True); import parts, importlib; importlib.reload(parts); from parts import *
TEX, OUTP = [], {}; Z = 256
def layer(im): TEX.append(im.convert('RGB').resize((Z, Z), Image.LANCZOS)); return len(TEX) - 1
layer(Image.new('RGB', (Z, Z), (255, 255, 255)))
CONC = layer(Image.open(PH + 't/concrete_wall_008/Diffuse.jpg')); BRICK = layer(Image.open(PH + 't/brushed_concrete/Diffuse.jpg'))
def b64(a, t): return base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode()
def save(name, P, N, U, C, M):
    """corners of triangles -> shared corners. C: colour 0..1, M: (picture, glow, shine)"""
    P, N, U, C, M = [np.asarray(x, float) for x in (P, N, U, C, M)]; q = np.concatenate([np.round(P * 2000), np.round(N * 100), np.round(U * 4096), np.round(C * 255), np.round(M * 100)], 1).astype(np.int64); _, i, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); sc = max(1e-6, np.abs(P).max()) / 32000
    OUTP[name] = dict(s=sc, n=len(i), t=len(P) // 3, p=b64(np.round(P[i] / sc), '<i2'), q=b64(np.round(N[i] * 127), 'i1'), u=b64(np.round(np.clip(U[i], -8, 8) * 4000), '<i2'), c=b64(np.round(np.clip(C[i], 0, 1) ** (1 / 2.2) * 255), 'u1'), m=b64(np.stack([M[i][:, 0], M[i][:, 1] * 255, M[i][:, 2] * 255], 1), 'u1'), i=b64(inv.reshape(-1), '<u2'))
PICK = dict(exterior_aircon_unit=['exterior_aircon_unit'], metal_trash_can=['metal_trash_can', 'metal_trash_can_handle_right'])
def scan_(name, tris, scale=1, key=None, part=None):
    ms = scanned(name); ms = {k: v for k, v in ms.items() if k in PICK[name]} if name in PICK else ms; P, N, U = [], [], []; tot = sum(len(m.polygons) for m in ms.values()); img = None
    for k, me in ms.items():
        o = put(me, 'x'); d = o.modifiers.new('d', 'DECIMATE'); me.calc_loop_triangles(); n = len(me.loop_triangles); d.ratio = min(1, tris / max(1, sum(len(m.loop_triangles) or len(m.polygons) * 2 for m in ms.values()))); g = bpy.context.evaluated_depsgraph_get(); m = o.evaluated_get(g).to_mesh(); m.calc_loop_triangles(); uv = m.uv_layers.active.data; cn = m.corner_normals
        for t in m.loop_triangles:
            for l, v in zip(t.loops, t.vertices): P.append(m.vertices[v].co[:]); N.append(cn[l].vector[:]); U.append((uv[l].uv[0], 1 - uv[l].uv[1]))
        bpy.data.objects.remove(o)
    f = next(q for q in os.listdir(f'{PH}m/{name}/textures') if 'diff' in q.lower()); im = Image.open(f'{PH}m/{name}/textures/{f}'); L = layer(im); P = np.array(P) * scale; lo, hi = P.min(0), P.max(0); P -= [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2 if part != 'wall' else hi[1], lo[2]]; save(key or name, P, N, U, np.ones((len(P), 3)), np.tile([L, 0, .35], (len(P), 1))); print(key or name, len(P) // 3, (hi - lo).round(2), flush=True)
for n, t in (('exterior_aircon_unit', 260), ('utility_box_01', 160), ('trashbag', 260), ('metal_trash_can', 260), ('plastic_crate_01', 260), ('cardboard_box_01', 60), ('korean_public_payphone_01', 900), ('potted_plant_04', 900)): scan_(n, t)
class Kit:
    """boxes, tubes and plates with a colour each"""
    def __init__(s): s.P, s.N, s.U, s.C, s.M = [], [], [], [], []
    def quad(s, a, b, c, d, col, L=0, e=0, g=.3, uv=None, n=None):
        a, b, c, d = map(lambda q: np.array(q, float), (a, b, c, d)); k = np.cross(b - a, c - a); k = k / max(np.linalg.norm(k), 1e-9); n = n or [k] * 4
        if uv is None: w, h = np.linalg.norm(b - a), np.linalg.norm(d - a); uv = ((0, 0), (w / 2, 0), (w / 2, h / 2), (0, h / 2)) if L in (CONC, BRICK) else ((0, 1), (1, 1), (1, 0), (0, 0))
        q = [a, b, c, d]; cl = lin(col) if isinstance(col, str) else col
        for i in (0, 1, 2, 0, 2, 3): s.P.append(q[i]); s.N.append(n[i]); s.U.append(uv[i]); s.C.append(cl); s.M.append((L, e, g))
        return s
    def box(s, lo, hi, col, L=0, g=.3, skip='', e=0):
        (a, b, c), (x, y, z) = lo, hi; q = {'-y': ((a, b, c), (x, b, c), (x, b, z), (a, b, z)), '+y': ((x, y, c), (a, y, c), (a, y, z), (x, y, z)), '-x': ((a, y, c), (a, b, c), (a, b, z), (a, y, z)), '+x': ((x, b, c), (x, y, c), (x, y, z), (x, b, z)), '+z': ((a, b, z), (x, b, z), (x, y, z), (a, y, z)), '-z': ((a, y, c), (x, y, c), (x, b, c), (a, b, c))}
        for k, p in q.items():
            if k not in skip.split(): s.quad(*p, col, L, e, g)
        return s
    def tube(s, p, q, r, col, n=8, r2=None, L=0, g=.3, cap=True):
        p, q = Vector(p), Vector(q); d = (q - p).normalized(); a = d.orthogonal().normalized(); b = d.cross(a); r2 = r if r2 is None else r2; h = (q - p).length; A = [a * math.cos(t) + b * math.sin(t) for t in np.linspace(0, 2 * math.pi, n + 1)]
        for i in range(n): u, v = A[i], A[i + 1]; s.quad(p + u * r, p + v * r, q + v * r2, q + u * r2, col, L, 0, g, ((i / n, 0), ((i + 1) / n, 0), ((i + 1) / n, h / 2), (i / n, h / 2)), [u, v, v, u])
        if cap: [s.quad(q + A[i] * r2, q + A[i + 1] * r2, q + A[i + 2] * r2, q, col, L, 0, g) for i in range(0, n, 2)]
        return s
    def save(s, n): save(n, s.P, s.N, s.U, s.C, s.M); print(n, len(s.P) // 3)
ST, DK, WH, IN = '#8b8f92', '#26282c', '#c9c9c4', '#e6e6e0'
# pole: arm for the lamp points along +x (over the road), wires run along y
k = Kit(); k.tube((0, 0, 0), (0, 0, 10.5), .17, '#d6d2c8', 10, .12, CONC); [k.box((-.9, -.05, z), (.9, .05, z + .09), ST) for z in (9.1, 9.9)]; [k.tube((q, 0, z), (q, 0, z + .22), .045, IN, 6) for q in (-.8, -.4, .4, .8) for z in (9.19, 9.99)]; k.tube((-.42, 0, 7.2), (-.42, 0, 8.3), .27, '#9a9fa2', 12); k.box((-.42, -.05, 7.4), (0, .05, 7.5), ST); k.tube((0, 0, 7.0), (1.9, 0, 7.5), .035, ST, 6, cap=False); k.box((1.6, -.11, 7.45), (2.25, .11, 7.55), DK); k.quad((1.64, .09, 7.445), (2.21, .09, 7.445), (2.21, -.09, 7.445), (1.64, -.09, 7.445), '#ffd9a4', 0, 1); k.box((-.2, -.2, 1.35), (.2, -.14, 2.0), ST); k.box((-.185, -.185, .4), (.185, .185, 1.2), '#c8a020', 0, .3) if False else None; k.save('pole')
k = Kit(); k.tube((0, 0, 0), (0, 0, 5.4), .055, ST, 8, .045); k.tube((0, 0, 5.0), (.7, 0, 5.15), .025, ST, 6, cap=False); k.box((.45, -.09, 5.08), (.95, .09, 5.17), DK); k.quad((.48, .07, 5.075), (.92, .07, 5.075), (.92, -.07, 5.075), (.48, -.07, 5.075), '#ffd9a4', 0, 1); k.save('pole2')
# traffic light: arm along +x, lamps look towards -y
k = Kit(); k.tube((0, 0, 0), (0, 0, 6.6), .11, ST, 10, .09); k.tube((0, 0, 6.1), (4.2, 0, 6.3), .06, ST, 8); k.box((2.95, -.24, 5.68), (4.25, 0, 6.12), DK); [k.tube((3.2 + i * .40, -.24, 5.93), (3.2 + i * .40, -.44, 5.90), .155, DK, 12, cap=False) for i in range(3)]; k.quad((3.06, -.25, 5.76), (4.14, -.25, 5.76), (4.14, -.25, 6.04), (3.06, -.25, 6.04), '#101010'); k.box((-.18, -.14, 2.4), (.18, -.10, 3.1), DK); k.save('signal')
# balcony: slab, rail and screen between flats. 3 m wide, wall at y = 0, sticking out to -y
k = Kit(); k.box((0, -1.05, -.10), (3, 0, .10), '#ffffff', CONC, .2, '+y -x +x'); k.box((0, -1.05, .10), (3, -.97, .40), '#ffffff', CONC, .2, '-z -x +x'); k.box((0, -1.03, 1.16), (3, -.96, 1.22), ST, 0, .5, '-x +x'); [k.quad((x - .014, -1.0, .40), (x + .014, -1.0, .40), (x + .014, -1.0, 1.16), (x - .014, -1.0, 1.16), ST, 0, 0, .5) for x in np.arange(.06, 3, .12)]; k.quad((.02, -1.0, .1), (.02, 0, .1), (.02, 0, 2.1), (.02, -1.0, 2.1), WH); k.quad((-.02, 0, .1), (-.02, -1.0, .1), (-.02, -1.0, 2.1), (-.02, 0, 2.1), WH); k.box((.3, -.78, .12), (1.1, -.42, .72), WH, 0, .3, '-z +y'); k.save('balcony')
k = Kit(); k.box((0, -1.05, -.10), (3, 0, .10), '#ffffff', CONC, .2, '+y -x +x'); k.box((0, -1.05, .10), (3, -.94, 1.14), '#ffffff', CONC, .2, '-z -x +x'); k.box((0, -1.08, 1.14), (3, -.91, 1.20), ST, 0, .5, '-x +x'); k.quad((.02, -.95, .1), (.02, 0, .1), (.02, 0, 2.1), (.02, -.95, 2.1), WH); k.quad((-.02, 0, .1), (-.02, -.95, .1), (-.02, -.95, 2.1), (-.02, 0, 2.1), WH); k.save('balcony2')
# roof things: stair hut, water tank, machinery, antenna
k = Kit(); k.box((-1.4, -1.5, 0), (1.4, 1.5, 2.5), '#c9c4ba', CONC, .2, '-z'); k.box((-1.55, -1.65, 2.5), (1.55, 1.65, 2.62), '#8d8a84', CONC); k.box((-.45, -1.54, 0), (.45, -1.49, 2.05), '#5d6468'); k.box((.7, -1.56, 1.9), (.95, -1.48, 2.05), '#ffe2b0', 0, .3, '', 1); k.save('roof0')
k = Kit(); [k.box((x - .06, y - .06, 0), (x + .06, y + .06, 1.1), ST) for x in (-.8, .8) for y in (-.8, .8)]; k.tube((0, 0, 1.1), (0, 0, 3.0), 1.05, '#b9bdb6', 16); k.tube((0, 0, 3.0), (0, 0, 3.3), 1.05, '#b9bdb6', 16, .3); k.save('roof1')
k = Kit(); k.box((-.8, -.45, .12), (.8, .45, 1.35), '#b5b8b4', 0, .35, '-z'); k.tube((-.4, 0, 1.35), (-.4, 0, 1.45), .32, DK, 12); k.tube((.4, 0, 1.35), (.4, 0, 1.45), .32, DK, 12); k.box((-.7, -.4, 0), (.7, .4, .12), DK); k.save('roof2')
k = Kit(); k.tube((0, 0, 0), (0, 0, 5.0), .035, ST, 6); [k.tube((-.7 + i * .1, 0, 3.2 + i * .35), (.7 - i * .1, 0, 3.2 + i * .35), .012, ST, 4) for i in range(5)]; k.box((-.06, -.06, 5.0), (.06, .06, 5.1), '#ff2a18', 0, .3, '', 1); k.save('roof3')
# concrete post under the raised road, barrier across closed streets, cone, lantern, barber pole
k = Kit(); k.box((-1, -1, 0), (1, 1, 7.6), '#c9c6be', CONC, .2, '-z +z'); k.box((-1.6, -1.4, 7.3), (1.6, 1.4, 8.6), '#c9c6be', CONC, .2); [k.quad((-1.01, -1 + 0, .5 + i * .3), (-1.01, -1 + 0, .5 + i * .3), (-1.01, 1, .5 + i * .3), (-1.01, 1, .5 + i * .3), '#e0b020') for i in range(0)]; k.box((-1.02, -1.02, .5), (1.02, 1.02, 1.5), '#d8a818', 0, .4, '-z +z'); [k.box((-1.03, -1.03, .62 + i * .3), (1.03, 1.03, .76 + i * .3), '#141414', 0, .4, '-z +z') for i in range(3)]; k.save('column')
k = Kit(); [k.box((x - .04, -.25, 0), (x + .04, .25, .05), DK) for x in (-.8, .8)]; [k.box((x - .03, -.03, 0), (x + .03, .03, 1.1), WH) for x in (-.8, .8)]; 
for z in (.45, .85):
    for i in range(8): k.box((-1 + i * .25, -.05, z), (-.75 + i * .25, -.03, z + .22), '#e8e8e2' if i % 2 else '#e03a10', 0, .5, '+y')
    k.box((-1, -.03, z), (1, -.02, z + .22), '#b8b8b2')
for x in (-.8, .8): k.tube((x, 0, 1.1), (x, 0, 1.24), .055, '#ff7a10', 8); 
k.box((-.83, -.06, 1.12), (-.77, .06, 1.22), '#ff8a20', 0, .3, '', 1); k.box((.77, -.06, 1.12), (.83, .06, 1.22), '#ff8a20', 0, .3, '', 1); k.save('fence')
k = Kit(); k.box((-.19, -.19, 0), (.19, .19, .03), '#1a1a1a'); k.tube((0, 0, .03), (0, 0, .28), .13, '#e8420c', 12, .09); k.tube((0, 0, .28), (0, 0, .44), .09, '#eeeeea', 12, .062); k.tube((0, 0, .44), (0, 0, .70), .062, '#e8420c', 12, .02); k.save('cone')
k = Kit(); prof = [(.08, 0), (.17, .06), (.205, .16), (.215, .28), (.205, .40), (.17, .50), (.08, .56)]
for (a, z), (b, y) in zip(prof, prof[1:]): k.tube((0, 0, z), (0, 0, y), a, '#ff3a14', 14, b, cap=False)
k.M = [(0, .55, .2)] * len(k.M); k.tube((0, 0, -.05), (0, 0, .02), .085, '#101010', 10); k.tube((0, 0, .55), (0, 0, .62), .085, '#101010', 10); k.tube((0, 0, .62), (0, 0, .85), .008, '#101010', 4); k.save('lantern')
k = Kit()
for i in range(12): k.tube((0, 0, .1 + i * .065), (0, 0, .1 + (i + 1) * .065), .085, ('#d01c28', '#f4f4f4', '#2050c0', '#f4f4f4')[i % 4], 12, cap=False)
k.M = [(0, .5, .8)] * len(k.M); k.tube((0, 0, 0), (0, 0, .1), .1, '#c0c4c8', 12); k.tube((0, 0, .88), (0, 0, .98), .1, '#c0c4c8', 12); k.box((-.03, 0, .4), (.03, .2, .5), '#c0c4c8'); k.save('barberpole')
# vending machine fronts, photographed in Blender
CL = parts.GOODS; sc = bpy.context.scene; sc.world = bpy.data.worlds.new('w')
def vend(i, body, acc):
    for o in list(sc.objects): bpy.data.objects.remove(o)
    q = random.Random(i); B = Build(); m = flat(f'b{i}', body, .35, coat=1); a = flat(f'a{i}', acc, .35); B.box((0, 0, 0), (1, .1, 1.8), m); lit = flat(f'l{i}', '#ffffff', .5, 0, 1.6, '#eef6ff'); B.box((.05, .0, .82), (.95, .08, 1.74), flat(f'd{i}', '#0c0e10')); B.quad((.07, -.004, .84), (.93, -.004, .84), (.93, -.004, 1.72), (.07, -.004, 1.72), lit)
    for r in range(3):
        B.box((.07, -.07, .865 + r * .29), (.93, -.0, .885 + r * .29), flat(f'r{i}', '#c8ccd0'))
        for c in range(9):
            x = .125 + c * .094; g = CL[(c * 5 + r * 7 + i * 3 + q.randrange(3)) % 14]; h = (.21, .19, .155)[r]; B.cyl((x, -.04, .885 + r * .29), (x, -.04, .885 + r * .29 + h * .78), .031, g, 14); B.cyl((x, -.04, .885 + r * .29 + h * .78), (x, -.04, .885 + r * .29 + h), .031 if r == 2 else .014, CL[(c + r) % 14], 12, .02 if r == 2 else .014); B.box((x - .03, -.075, .868 + r * .29), (x + .03, -.07, .882 + r * .29), a)
    B.box((.05, -.01, .62), (.95, 0, .79), a); B.box((.70, -.03, .44), (.90, 0, .60), flat(f's{i}', '#9aa0a4', .3, .8)); B.box((.74, -.035, .49), (.86, -.03, .56), flat(f'k{i}', '#101418', .2)); B.box((.12, -.03, .16), (.62, 0, .38), flat(f'h{i}', '#0a0a0c', .3)); B.box((.10, -.035, .36), (.64, 0, .40), a); B.quad((.08, -.012, .635), (.6, -.012, .635), (.6, -.012, .775), (.08, -.012, .775), poster((41, 42, 24)[i])); put(B.mesh('v'))
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = 1.8; co = put(cd, 'c', (.5, -3, .9), (math.pi / 2, 0, 0)); sc.camera = co; light('AREA', (.5, -2, 2.4), 22, '#ffffff', (.5, 0, .9), 2); render(f'{WORK}vend{i}.png', 284, 512, 40, look='None'); return layer(Image.open(f'{WORK}vend{i}.png'))
for i, (b, a) in enumerate((('#b01520', '#e8e8e4'), ('#dfe3e4', '#1f5fb0'), ('#1c4a8a', '#f0c030'))):
    L = vend(i, b, a); k = Kit(); y = -.76; k.box((0, y, .06), (1, 0, 1.86), b, 0, .5, '-y +y -z'); k.box((.04, y + .06, 0), (.96, -.04, .06), DK, 0, .3, '+z -z'); k.quad((0, y, .06), (1, y, .06), (1, y, 1.86), (0, y, 1.86), '#ffffff', L, 0, .5); n = len(k.P) - 6
    k2 = Kit(); k2.quad((.06, y - .004, .88), (.94, y - .004, .88), (.94, y - .004, 1.78), (.06, y - .004, 1.78), '#ffffff', L, 1, .5, ((.06, 1 - .82 / 1.8), (.94, 1 - .82 / 1.8), (.94, 1 - 1.72 / 1.8), (.06, 1 - 1.72 / 1.8))); [getattr(k, q).extend(getattr(k2, q)) for q in 'PNUCM']; k.save(f'vend{i}')
A = Image.new('RGB', (Z * 4, Z * 4)); [A.paste(t, (i % 4 * Z, i // 4 * Z)) for i, t in enumerate(TEX)]; print('pictures', len(TEX)); A.save(OUT + 'props.webp', quality=88, method=6); json.dump(OUTP, open(D + '/../data/props.json', 'w'), separators=(',', ':')); print(os.path.getsize(D + '/../data/props.json') // 1024, 'KB')
