# ./bp.sh s1.py OUT.exr shot W H spp
import sys, time; t0 = time.time(); from lib import *; import street
out, shot, W, H, N = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6]); bpy.ops.wm.read_factory_settings(use_empty=True); street.make(True, y0=190, y1=-26, seed=11, cross=62, deck=118) if shot == 'front' else street.make(True); sky('qwantani_dusk_2_puresky', .42, 2.2, '#8fb0dc', .30)
r, P, M = car('Hero', BODY='#d9d8d2', LOW='#0c0d10'); glow(M, Headlamp=40, Tail_red=.8, Tail_glow=7, Fog=8, Amber=.5, Dash_glow=3); z = r.location.z
r2, P2, M2 = car('Rival', BODY='#8e1418', LOW='#0a0c12', RIM='#d0d0d0'); glow(M2, Headlamp=30, Tail_red=1.4, Tail_glow=20)
if shot == 'front': r.rotation_euler.z = math.radians(-8); r.location = (-1.2, 2, z); r2.location = (1.9, 11.5, z); st = 24
else: r.rotation_euler.z = math.radians(15); r.location = (.55, 0, z); r2.location = (-2.35, -8.6, z); r2.rotation_euler.z = math.radians(5); st = -20
for s in 'LR': P['Wheel_F' + s].rotation_euler.z += math.radians(st)
for R_ in (r, r2):
    for sx in (-.5, .5): l = light('SPOT', (0, 0, 0), 900, '#ffe6c0', None, .05, spot_size=1.15, spot_blend=.8); l.parent = R_; l.location = (sx, -2.14, .60); l.rotation_euler = (math.radians(86), 0, 0)
    l = light('AREA', (0, 0, 0), 4, '#ff2010', None, 1.1, shape='RECTANGLE', size_y=.1); l.parent = R_; l.location = (0, 2.20, .76); l.rotation_euler = (math.radians(-90), 0, 0)
if shot == 'chase': C = cam((-.35, 6.3, 1.55), (.05, -8, 1.42), 25, math.radians(1.6))
if shot == 'front': C = cam((1.35, -4.9, .62), (-.45, 2, 1.06), 27, math.radians(-3.5), fstop=2.8, focus=5.2)
wh = [o for q in (P, P2) for k, o in q.items() if k.startswith('Wheel_') and len(k) == 8]
drive([r, C], (0, -.30, 0), [P[k] for k in P if k.startswith('Wheel_') and len(k) == 8]); drive([r2], (0, -.25, 0), [P2[k] for k in P2 if k.startswith('Wheel_') and len(k) == 8])
print('ready', round(time.time() - t0, 1), flush=True); render(out, W, H, N, blur=.9, passes=('z', 'object_index') if 0 else ('z',))
