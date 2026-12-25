# ./bp.sh s3.py OUT.exr shot W H spp
import sys, time; t0 = time.time(); from lib import *; import deck, mount
out, shot, W, H, N = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6]); bpy.ops.wm.read_factory_settings(use_empty=True); X = deck.make(); print('built', round(time.time() - t0, 1), len(bpy.data.objects), flush=True); s = bpy.context.scene
r, P, M = car('Hero', BODY='#e8371f', LOW='#0a0a0a', RIM='#f4f0e4'); z = r.location.z; r2, P2, M2 = car('Rival', BODY='#f6f1e2', LOW='#0a0a0a', RIM='#d0d0d0')
for q in (M, M2):
    for n in ('Rim',):
        if n in q: b = q[n].node_tree.nodes['Principled BSDF']; b.inputs['Metallic'].default_value = 0; b.inputs['Base Color'].default_value = (.9, .86, .74, 1)
for q, k in ((M, 4), (M2, 7)):
    for n, m in q.items(): m.pass_index = {'Paint': k, 'Tail red': 8, 'Tail glow': 8, 'Headlamp': 9, 'Lens': 9, 'Fog': 11, 'Amber': 11}.get(n, 10)
r.location = (.55, -.2, z); r.rotation_euler.z = math.radians(33); r2.location = (-3.75, -8.6, z); r2.rotation_euler.z = math.radians(10)
for k in 'LR': P['Wheel_F' + k].rotation_euler.z += math.radians(-34)
SM = flat('Smoke', '#ffffff', 1); SM.pass_index = 3; bpy.context.view_layer.update()
def plume(seed, w, L=6.4, dx=-1.5, big=.95, n=30, lift=.8):
    R = random.Random(seed); o = []
    for i in range(n): t = (i + R.random()) / n; q = t ** .8; rr = .14 + big * q * R.uniform(.55, 1.05); o.append((w.x + dx * q + R.gauss(0, .16 + .55 * q), w.y + L * q + R.gauss(0, .2), max(rr * .62, .1 + lift * q * R.uniform(0, 1.5)), rr))
    return o
B_ = (.95, 1.5) if shot == 'front' else (.36, .50)
for sd, k in ((3, 'Wheel_RR'), (8, 'Wheel_RL')): put(mount.puff('smoke' + k, plume(sd, P[k].matrix_world.translation, *((5.4, -2.7, B_[0], 46, B_[1]) if k == 'Wheel_RR' else (3.2, -.9, .16, 26, .14))), .024, SM, .30, .8, sd, .30))
light('SUN', (0, 0, 50), 3.2, '#ffffff', tuple(Vector((0, 0, 50)) - Vector({'front': (-.35, -.62, .60), 'wheel': (.70, -.45, .52)}.get(shot, (-.52, .56, .62)))), math.radians(.3)); w_ = bpy.data.worlds.new('w'); s.world = w_; w_.use_nodes = True; w_.node_tree.nodes['Background'].inputs[1].default_value = .0
if shot == 'chase': C = cam((.35, 6.3, 1.35), (-.35, -8, 2.35), 22, math.radians(4.5))
if shot == 'front': C = cam((2.9, -4.1, .42), (.1, .4, .95), 26, math.radians(-9))
if shot == 'wheel': C = cam((3.75, -2.9, .40), (1.55, -.75, .50), 40, math.radians(-8))
if shot == 'top': C = cam((3.5, 9.5, 8.6), (.3, -2.2, 0), 30, math.radians(-12))
if shot == 'over': C = cam((0, 40, 30), (0, -60, 0), 24)
for i, o in enumerate(s.objects): o.pass_index = i + 1
for q in (r, r2):
    for o in q.users_collection[0].objects: o.pass_index = 20000 + hash(o.name) % 9000
s.cycles.use_denoising = False; c = s.cycles; print('ready', round(time.time() - t0, 1), flush=True)
render(out, W, H, N, passes=('z', 'normal', 'object_index', 'material_index', 'diffuse_direct', 'diffuse_color', 'glossy_direct', 'glossy_color', 'emit'), thr=.05)
