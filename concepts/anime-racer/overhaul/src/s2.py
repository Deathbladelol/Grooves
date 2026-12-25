# ./bp.sh s2.py OUT.exr shot W H spp
import sys, time; t0 = time.time(); from lib import *; import mount as M_
out, shot, W, H, N = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6]); bpy.ops.wm.read_factory_settings(use_empty=True); M_.make(); print('built', round(time.time() - t0, 1), len(bpy.data.objects), flush=True)
r, P, M = car('Hero', BODY='#f4f3ec', LOW='#20242c'); glow(M, Headlamp=1.2, Tail_red=1.0, Tail_glow=1.6, Fog=.6, Amber=.3); z = r.location.z
r2, P2, M2 = car('Rival', BODY='#f0b21e', LOW='#23262e', RIM='#e8e8e8'); glow(M2, Tail_red=1.0, Tail_glow=1.5)
def place(o, s, d, dr): p = M_.at(s, d); o.location = (p[0], p[1], p[2] + z + .03); g = math.atan(np.interp(s + 1, M_.SS, M_.PZ) - np.interp(s - 1, M_.SS, M_.PZ)) / 2 * 1; o.rotation_mode = 'ZXY'; o.rotation_euler = (-math.atan((np.interp(s + 1, M_.SS, M_.PZ) - np.interp(s - 1, M_.SS, M_.PZ)) / 2), 0, M_.yaw(s) + math.radians(dr))
place(r, 3, .3, -22); place(r2, 15.5, -1.6, -13); st = 26
if shot == 'front': place(r2, -8.5, 1.5, -15)
if shot == 'over': place(r, 14, .5, -20); place(r2, 27, -1.2, -10)
for s in 'LR': P['Wheel_F' + s].rotation_euler.z += math.radians(st); P2['Wheel_F' + s].rotation_euler.z += math.radians(8)
def trail(seed, wheel, s0, side, n=15, grow=.08):
    R = random.Random(seed); o = []
    for i in range(n): t = i / n; p = M_.at(s0 - t * 5.2, side + t * 2.6 + R.gauss(0, .10 + .30 * t), .10 + .34 * t * R.random() + .14 * t); o.append((p[0], p[1], p[2] + .1, .15 + (.34 + grow * R.random()) * t ** .8))
    return o
bpy.context.view_layer.update(); 
if shot != 'over':
    for k, sd in (('Wheel_RL', 1), ('Wheel_RR', 2)):
        w = P[k].matrix_world.translation; s_ = float(M_.SS[M_.KD.query([w.x, w.y])[1]]); q = Vector(M_.at(s_)); l = Vector((math.cos(M_.yaw(s_)), math.sin(M_.yaw(s_)), 0)); d_ = (w - q).dot(Vector((math.cos(-M_.yaw(s_)), -math.sin(-M_.yaw(s_)), 0)))
        if shot == 'chase' and k == 'Wheel_RL' or shot == 'front': M_.smoke('Smoke' + k, trail(sd, k, s_ - .1, d_), .022, sd)
if shot == 'chase': C = cam(tuple(M_.at(-3.9, .55, 1.62)), tuple(M_.at(12, -2.9, 2.30)), 23, math.radians(-2.5))
if shot == 'over': C = cam((-31, 40, 21), (-13, -60, 6), 27, math.radians(-3))
if shot == 'front': C = cam(tuple(M_.at(8.6, -2.2, .50)), tuple(M_.at(1.0, -.55, 1.55)), 24, math.radians(4))
for o in r.users_collection[0].objects: o.pass_index = 1
for o in r2.users_collection[0].objects: o.pass_index = 2
print('ready', round(time.time() - t0, 1), flush=True); render(out, W, H, N, passes=('z', 'object_index'))
