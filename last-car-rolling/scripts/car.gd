class_name Car
extends Node3D
## The visible car plus its race state. All motion comes from SoftCars; this
## script feeds it inputs and turns node positions into pictures and sound.

signal wrecked(car: Car, by: Car)
signal noise(at: Vector3, kind: String)

const DRAFT_RANGE := 26.0
const DRAFT_FILL := 0.30
const SLAM_MIN := 0.35
const SLAM_PUSH := 24.0       ## extra m/s^2 from a full meter
const SLAM_TIME := 1.2

static var _body: ArrayMesh
static var _surf: Array[String] = []
static var _armor: ArrayMesh
static var _armor_surf: Array[String] = []
static var _guts: ArrayMesh
static var _guts_surf: Array[String] = []
static var _panels := {}         ## name -> [ArrayMesh, surface kinds, centre]
static var _wheel: Mesh

var id := 0
var soft: SoftCars
var driver := "?"
var livery := 0
var is_player := false
var field: Array[Car] = []

var throttle := 0.0
var steer := 0.0
var live := false
var is_wreck := false
var velocity := Vector3.ZERO
var damage := PackedFloat32Array()    ## front, rear, left, right, cabin, ...
var disp := PackedVector3Array()
var draft := 0.0
var drafting := false
var slam_left := 0.0
var wrecks := 0
var progress := 0.0
var track_s := 0.0
var track_d := 0.0
var why := ""
var body: MeshInstance3D

var _slam_power := 0.0
var _last_hitter: Car
var _hit_time := -99.0
var _clock := 0.0
var _flipped := 0.0
var _mats: Array[ShaderMaterial] = []
var _paint: ShaderMaterial
var _glass: ShaderMaterial
var _tail: ShaderMaterial
var _panel := {}                 ## name -> MeshInstance3D, until it tears off
var _open := {}                  ## name -> how far it has swung, radians
var _kick := {}
var _skin := PackedVector4Array()
var _shattered := false
var _broke := 0.0
var _wheels: Array[MeshInstance3D] = []
var _lost := [false, false, false, false]
var _xf_a := Transform3D()
var _xf_b := Transform3D()
var _burn := 0.0
var _fire_light: OmniLight3D
var _smoke: CPUParticles3D
var _fire: CPUParticles3D
var ground: GroundFx
var _in_water := [0.0, 0.0, 0.0, 0.0]
var _mud := 0.0                  ## how much of the track is stuck to the car
var _mud_loop: AudioStreamPlayer3D
var _boost: CPUParticles3D
var _engine: AudioStreamPlayer3D
var _skid: AudioStreamPlayer3D
var _rpm := 1000.0
var _v8: V8
var rev := 0.0                   ## throttle while waiting on the grid


func setup(s: SoftCars, pose: Transform3D) -> void:
	soft = s
	id = soft.add_car(pose)
	_xf_a = soft.get_transform(id)
	_xf_b = _xf_a
	transform = _xf_a
	var sd := soft.get_track_pos(id)
	track_s = sd.x
	track_d = sd.y
	progress = Track.delta_s(0.0, sd.x)
	damage = soft.get_damage(id)
	disp = soft.get_displacement(id)
	_build()


func forward() -> Vector3:
	return -_xf_b.basis.z


func pos() -> Vector3:
	return _xf_b.origin


func speed() -> float:
	return velocity.length()


func lap() -> int:
	return maxi(1, int(floor(progress / Track.LENGTH)) + 1)


func engine_health() -> float:
	return clampf(1.0 - damage[0] / 0.9, 0.0, 1.0)


func try_slam() -> bool:
	if is_wreck or not live or slam_left > 0.0 or draft < SLAM_MIN:
		return false
	_slam_power = draft * SLAM_PUSH
	draft = 0.0
	slam_left = SLAM_TIME
	return true


## Back on four wheels in the middle of the road. Damage stays.
func request_reset() -> void:
	if not is_wreck and live:
		soft.place(id, Track.pose(track_s, clampf(track_d, -6.0, 6.0), 0.05), false)
		_xf_a = soft.get_transform(id)
		_xf_b = _xf_a
		_flipped = 0.0


func hit_by(other: Car) -> void:
	_last_hitter = other
	_hit_time = _clock


func push_inputs() -> void:
	var t := throttle if live else (-1.0 if speed() > 1.0 else 0.0)
	soft.set_input(id, t, steer if live else 0.0, _slam_power if slam_left > 0.0 and live and not is_wreck else 0.0)


## Called once per physics tick, after the solver has stepped.
func pull(dt: float, track: Track) -> void:
	_clock += dt
	slam_left = maxf(0.0, slam_left - dt)
	_xf_a = _xf_b
	_xf_b = soft.get_transform(id)
	velocity = soft.get_velocity(id)
	damage = soft.get_damage(id)
	disp = soft.get_displacement(id)
	var sd := soft.get_track_pos(id)
	if not is_wreck:
		progress += Track.delta_s(track_s, sd.x)
	track_s = sd.x
	track_d = sd.y
	_skin = soft.get_skin(id)
	for m in _mats:
		m.set_shader_parameter("node_disp", _skin)
	_pull_panels(dt)
	_paint.set_shader_parameter("dirt", clampf(0.2 + damage[2] * 0.3 + damage[3] * 0.3 + progress / 9000.0 + _mud, 0.0, 1.15))
	_broke = clampf(damage[4] * 1.8 + maxf(damage[2], damage[3]) * 0.5 + maxf(0.0, damage[0] - 0.5) * 0.5, 0.0, 1.0)
	_glass.set_shader_parameter("crack", _broke)
	_tail.set_shader_parameter("glow", 3.5 if throttle < 0.0 and not is_wreck else 0.35)
	_pull_wheels(track)
	if not is_wreck and live:
		drafting = _is_drafting()
		if drafting:
			draft = minf(1.0, draft + DRAFT_FILL * dt)
		_flipped = _flipped + dt if damage[7] < 0.35 else 0.0
		if damage[0] >= 0.9:
			_wreck("engine destroyed")
		elif damage[6] >= 2.0:
			_wreck("lost two wheels")
		elif damage[4] >= 0.45:
			_wreck("cabin crushed")
		elif _flipped > 3.5:
			_wreck("on the roof")
	if is_wreck and _burn < 1.0:
		_burn = minf(1.0, _burn + dt * 0.2)
		for m in _mats:
			m.set_shader_parameter("burnt", _burn * 0.75)
	if _fire_light:
		_fire_light.light_energy = 4.5 + randf() * 2.5
	_smoke.emitting = is_wreck or damage[0] > 0.55
	_boost.emitting = slam_left > 0.0 and not is_wreck
	_sound(dt)


## Panels spring open as the metal behind them folds, then tear off.
func _pull_panels(dt: float) -> void:
	var gust := clampf(speed() / 35.0, 0.0, 1.0)
	for who: String in _panel.keys():
		var hurt: float = damage[0] if who in ["hood", "front"] else damage[1]
		var bias: float = _kick[who]
		var p: MeshInstance3D = _panel[who]
		var a: float = _open[who]
		var flap := sin(_clock * 23.0 + bias * 90.0) * 0.05 * gust
		match who:
			"hood":
				a = lerpf(a, clampf((hurt - 0.13 - bias * 0.4) * 3.2, 0.0, 1.05), 1.0 - exp(-8.0 * dt))
				p.transform = _about(Vector3(0, 0.93, -0.98), Vector3.RIGHT, a + flap * minf(a * 4.0, 1.0))
				if hurt > 0.46 + bias:
					_tear(who)
			"trunk":
				a = lerpf(a, clampf((hurt - 0.05 - bias * 0.2) * 5.0, 0.0, 1.0), 1.0 - exp(-8.0 * dt))
				p.transform = _about(Vector3(0, 0.95, 1.62), Vector3.RIGHT, -a - flap * minf(a * 4.0, 1.0))
				if hurt > 0.24 + bias * 0.5:
					_tear(who)
			"front", "rear":
				a = lerpf(a, clampf((hurt - (0.10 if who == "front" else 0.04)) * 2.4, 0.0, 0.34), 1.0 - exp(-8.0 * dt))
				var side := signf(bias)
				p.transform = _about(Vector3(side * 0.8, 0.5, -2.2 if who == "front" else 2.2), Vector3.BACK, side * (a + flap * minf(a * 3.0, 1.0)))
				if hurt > (0.30 if who == "front" else 0.14) + bias * 0.6:
					_tear(who)
		_open[who] = a
	if _broke > 0.55 and not _shattered:
		_shattered = true
		noise.emit(_xf_b * Vector3(0, 1.1, -0.5), "glass")


static func _about(o: Vector3, axis: Vector3, a: float) -> Transform3D:
	return Transform3D(Basis(), o) * Transform3D(Basis(axis, a), Vector3.ZERO) * Transform3D(Basis(), -o)


func _tear(who: String) -> void:
	var p: MeshInstance3D = _panel[who]
	_panel.erase(who)
	var loose := LoosePanel.new()
	get_parent().add_child(loose)
	loose.launch(p, _xf_b, _panels[who][2], velocity)
	noise.emit(_xf_b * (_panels[who][2] as Vector3), "panel")


func _pull_wheels(track: Track) -> void:
	var w := soft.get_wheels(id)
	var slip := 0.0
	var dig := 0.0
	for k in 4:
		var o := k * 12
		var p := Vector3(w[o], w[o + 1], w[o + 2])
		if w[o + 6] > 0.5:
			if not _lost[k]:
				_lost[k] = true
				_wheels[k].visible = false
				var loose := LooseWheel.new()
				loose.mesh = _wheel
				get_parent().add_child(loose)
				loose.launch(_xf_b * p, velocity)
			continue
		var side := 1.0 if k % 2 == 1 else -1.0
		_wheels[k].transform = Transform3D(Basis(Vector3.UP, w[o + 3]) * Basis(Vector3.RIGHT, -w[o + 4]) * Basis(Vector3.UP, 0.0 if side > 0.0 else PI), p)
		var touching := w[o + 7] > 200.0
		var water: float = w[o + 8] if touching else 0.0
		var loose: float = w[o + 9]
		if touching:
			var at := _xf_b * (p - Vector3(0, 0.32, 0))
			var out := _xf_b.basis.x * side
			var fast := speed()
			if w[o + 5] > 3.2 and fast > 5.0 and water < 0.3:
				slip = maxf(slip, w[o + 5])
				track.skid(at, clampf(w[o + 5] * 0.03, 0.0, 0.4))
			elif Game.arena == 1 and loose > 0.3 and fast > 1.0:
				track.skid(at, 0.05 * loose) # ruts: every pass digs a little deeper
			if water > 0.45 and _in_water[k] < 0.2 and fast > 6.0:
				ground.splash(at, velocity, out)
			ground.wheel(at, velocity, forward(), out, water, loose, w[o + 10], maxf(0.0, w[o + 5] - absf(w[o + 10]) * 0.45))
			dig += loose * clampf(fast / 22.0, 0.0, 1.0) * 0.25
			_mud = clampf(_mud + (loose * 0.00045 - water * 0.0009) * minf(fast, 25.0) * 0.04, 0.0, 0.9)
		_in_water[k] = lerpf(_in_water[k], water, 0.35)
	if _mud_loop:
		_mud_loop.volume_db = lerpf(_mud_loop.volume_db, linear_to_db(maxf(dig, 0.0001)) - 5.0, 0.2)
		_mud_loop.pitch_scale = 0.75 + clampf(speed() / 40.0, 0.0, 1.0) * 0.5
	_skid.volume_db = lerpf(_skid.volume_db, linear_to_db(clampf((slip - 3.0) * 0.12 * (0.0 if Game.arena == 1 else 1.0), 0.0001, 0.7)), 0.25)


## Where to draw the car right now, between two physics ticks. The race calls this
## for every car *before* it places the camera: if the camera went first it would aim
## at last frame's car, and uneven frame times would make the car jump back and forth.
func present() -> void:
	transform = _xf_a.interpolate_with(_xf_b, clampf(Engine.get_physics_interpolation_fraction(), 0.0, 1.0))


func _is_drafting() -> bool:
	if speed() < 18.0:
		return false
	for c in field:
		if c == self or c.is_wreck:
			continue
		var to := c.pos() - pos()
		var dist := to.length()
		if dist < DRAFT_RANGE and to.dot(forward()) > dist * 0.94 and c.forward().dot(forward()) > 0.7:
			return true
	return false


func _wreck(reason: String) -> void:
	is_wreck = true
	drafting = false
	why = reason
	soft.set_dead(id, true)
	_fire.emitting = damage[0] > 0.6
	if _fire.emitting and Game.high:
		_fire_light = OmniLight3D.new()
		_fire_light.light_color = Color(1.0, 0.45, 0.12)
		_fire_light.omni_range = 11.0
		_fire_light.position = Vector3(0, 1.4, -1.5)
		add_child(_fire_light)
	var by: Car = null
	if _last_hitter and _clock - _hit_time < 5.0:
		by = _last_hitter
		by.wrecks += 1
	wrecked.emit(self, by)


# --- Building the picture ---------------------------------------------------

static func _find_mesh(n: Node) -> Mesh:
	if n is MeshInstance3D:
		return n.mesh
	for c in n.get_children():
		var m := _find_mesh(c)
		if m:
			return m
	return null


## Which loose panel a triangle belongs to, by where it sits on the car.
static func _panel_of(kind: String, c: Vector3, n: Vector3) -> String:
	if kind in ["paint", "plastic", "chrome", "grille"] and absf(c.x) < 0.70:
		if c.z > -2.14 and c.z < -0.98 and c.y > 0.80 and n.y > 0.35:
			return "hood"
		if c.z > 1.62 and c.z < 2.28 and c.y > 0.80 and n.y > 0.35:
			return "trunk"
	if kind == "chrome" and c.y < 0.72:
		if c.z < -2.02:
			return "front"
		if c.z > 2.02:
			return "rear"
	return ""


static func _add_bound(s: SoftCars, out: ArrayMesh, v: PackedVector3Array, n: PackedVector3Array, uv: PackedVector2Array) -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in v.size():
		st.set_normal(n[i])
		st.set_uv(uv[i])
		st.add_vertex(v[i])
	st.index()
	var a := st.commit_to_arrays()
	var b := s.bind_mesh(a[Mesh.ARRAY_VERTEX])
	a[Mesh.ARRAY_CUSTOM0] = b.indices
	a[Mesh.ARRAY_CUSTOM1] = b.weights
	a[Mesh.ARRAY_TANGENT] = null
	var f := Mesh.ARRAY_CUSTOM_RGBA_FLOAT
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, (f << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT) | (f << Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT))
	out.custom_aabb = AABB(Vector3(-3, -2, -4), Vector3(6, 5, 8))


## Rebuild a mesh with every vertex bound to the soft-body lattice. Paint is cut
## finer so it can crease, and the hood, trunk and bumpers become separate panels.
static func _bind(s: SoftCars, path: String, surf: Array[String], split := false) -> ArrayMesh:
	var scene: Node = load(path).instantiate()
	var src := _find_mesh(scene)
	var out := ArrayMesh.new()
	surf.clear()
	var bits := {}  # panel -> kind -> [v, n, uv]
	for i in src.get_surface_count():
		var a := src.surface_get_arrays(i)
		var kind := src.surface_get_material(i).resource_name
		var sv: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var sn: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
		var su := PackedVector2Array()
		if a[Mesh.ARRAY_TEX_UV] != null:
			su = a[Mesh.ARRAY_TEX_UV]
		su.resize(sv.size())
		var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX]
		var got := {"": [PackedVector3Array(), PackedVector3Array(), PackedVector2Array()]}
		for t in range(0, idx.size(), 3):
			var q := [idx[t], idx[t + 1], idx[t + 2]]
			var c := (sv[q[0]] + sv[q[1]] + sv[q[2]]) / 3.0
			var who := _panel_of(kind, c, sn[q[0]] + sn[q[1]] + sn[q[2]]) if split else ""
			if not got.has(who):
				got[who] = [PackedVector3Array(), PackedVector3Array(), PackedVector2Array()]
			var g: Array = got[who]
			if split and kind == "paint":
				var v := [sv[q[0]], sv[q[1]], sv[q[2]]]
				var n := [sn[q[0]], sn[q[1]], sn[q[2]]]
				var u := [su[q[0]], su[q[1]], su[q[2]]]
				for k in 3:
					var j := (k + 1) % 3
					v.append((v[k] + v[j]) * 0.5)
					n.append((n[k] + n[j]).normalized())
					u.append((u[k] + u[j]) * 0.5)
				for k: int in [0, 3, 5, 3, 1, 4, 5, 4, 2, 3, 4, 5]:
					g[0].append(v[k])
					g[1].append(n[k])
					g[2].append(u[k])
			else:
				for k: int in q:
					g[0].append(sv[k])
					g[1].append(sn[k])
					g[2].append(su[k])
		for who: String in got:
			var g: Array = got[who]
			if g[0].is_empty():
				continue
			if who == "":
				_add_bound(s, out, g[0], g[1], g[2])
				surf.append(kind)
			else:
				if not bits.has(who):
					bits[who] = {}
				bits[who][kind] = g
	for who: String in bits:
		var m := ArrayMesh.new()
		var kinds: Array[String] = []
		var mid := Vector3.ZERO
		var count := 0
		for kind: String in bits[who]:
			var g: Array = bits[who][kind]
			_add_bound(s, m, g[0], g[1], g[2])
			kinds.append(kind)
			for v: Vector3 in g[0]:
				mid += v
			count += g[0].size()
		_panels[who] = [m, kinds, mid / count]
	out.custom_aabb = AABB(Vector3(-3, -2, -4), Vector3(6, 5, 8))
	scene.free()
	return out


static var _wheel_kinds: Array[String] = []


static func _load_shared(s: SoftCars) -> void:
	if _body:
		_dress_wheels()
		return
	_body = _bind(s, "res://assets/car/body.glb", _surf, true)
	_guts = _bind(s, "res://assets/car/guts.glb", _guts_surf)
	_armor = _bind(s, "res://assets/car/armor.glb", _armor_surf)
	var scene: Node = load("res://assets/car/wheel.glb").instantiate()
	_wheel = _find_mesh(scene).duplicate()
	for i in _wheel.get_surface_count():
		_wheel_kinds.append(_wheel.surface_get_material(i).resource_name)
	scene.free()
	_dress_wheels()


## Separate from loading, because the TEXTURES setting can change between races.
static func _dress_wheels() -> void:
	for i in _wheel.get_surface_count():
		var m := StandardMaterial3D.new()
		var tyre := _wheel_kinds[i] == "tyre"
		m.albedo_texture = load("res://assets/car/%s.png" % ("tyre" if tyre else "rim"))
		m.albedo_color = Color(0.45, 0.45, 0.45) if tyre else Color(0.9, 0.9, 0.9)
		m.roughness = 0.9 if tyre else 0.3
		m.metallic = 0.0 if tyre else 0.7
		if Game.pbr:
			var scan := "asphalt_02" if tyre else "blue_metal_plate" # dusty rubber, brushed metal
			m.normal_enabled = true
			m.normal_texture = load("res://assets/textures/pbr_%s_nor.jpg" % scan)
			m.roughness_texture = load("res://assets/textures/pbr_%s_arh.jpg" % scan)
			m.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GREEN
			m.roughness = 0.95 if tyre else 0.6
			m.metallic = 0.0 if tyre else 0.95
		_wheel.surface_set_material(i, m)


func _build() -> void:
	_load_shared(soft)
	body = MeshInstance3D.new()
	var mi := body
	mi.mesh = _body
	add_child(mi)
	var grain: Texture2D = load("res://assets/textures/noise.png")
	var by_kind := {}
	_skin = soft.get_skin(id)
	var crease := randf() * 40.0
	for i in _surf.size():
		var m := ShaderMaterial.new()
		var kind := _surf[i]
		match kind:
			"paint":
				m.shader = load("res://shaders/paint_pbr.gdshader" if Game.pbr else "res://shaders/paint.gdshader")
				if Game.pbr:
					m.set_shader_parameter("rust_arh", load("res://assets/textures/pbr_rust_coarse_01_arh.jpg"))
				var n: String = Game.LIVERIES[livery]
				for k: Array in [["left_tex", "L"], ["right_tex", "R"], ["top_tex", "T"]]:
					m.set_shader_parameter(k[0], load("res://assets/liveries/%s_%s.png" % [n, k[1]]))
				m.set_shader_parameter("noise_tex", grain)
				m.set_shader_parameter("rust_tex", load("res://assets/textures/%s.jpg" % ("pbr_rust_coarse_01_col" if Game.pbr else "rusty_painted_metal_Diffuse")))
				m.set_shader_parameter("rust", (0.4 if is_player else randf_range(0.45, 0.85)) if Game.arena == 1 else 0.0)
				_paint = m
			"glass":
				m.shader = load("res://shaders/glass.gdshader")
				m.set_shader_parameter("noise_tex", grain)
				_glass = m
			_:
				m.shader = load("res://shaders/trim.gdshader")
				if kind == "chrome":
					m.set_shader_parameter("tint", Color(0.72, 0.72, 0.74))
					m.set_shader_parameter("metal", 1.0)
					m.set_shader_parameter("rough", 0.18)
				elif kind == "plastic":
					m.set_shader_parameter("tint", Color(0.09, 0.09, 0.09))
				else:
					m.set_shader_parameter("tex", load("res://assets/car/%s.png" % kind))
				if kind == "lamp":
					m.set_shader_parameter("glow", 1.6)
					m.set_shader_parameter("glow_color", Color(1.0, 0.85, 0.6))
				if kind == "tail":
					m.set_shader_parameter("glow_color", Color(1.0, 0.15, 0.08))
					_tail = m
		m.set_shader_parameter("node_disp", _skin)
		m.set_shader_parameter("crease", crease)
		mi.set_surface_override_material(i, m)
		by_kind[kind] = m
		_mats.append(m)
	for who: String in _panels:
		var p := MeshInstance3D.new()
		p.mesh = _panels[who][0]
		for i in _panels[who][1].size():
			p.set_surface_override_material(i, by_kind[_panels[who][1][i]])
		body.add_child(p)
		_panel[who] = p
		_open[who] = 0.0
		_kick[who] = randf_range(-0.12, 0.12) # no two cars shed parts at the same moment
	_add_guts()
	if Game.arena == 1:
		_add_armor()
	for k in 4:
		var w := MeshInstance3D.new()
		w.mesh = _wheel
		add_child(w)
		_wheels.append(w)
	_smoke = Fx.puffs(Color(0.035, 0.032, 0.03, 0.85), 60, 4.6, 0.8, 6.0, Vector3.UP, 4.2, Vector3(0.7, 1.1, 0))
	_smoke.position = Vector3(0, 0.95, -1.4)
	add_child(_smoke)
	_fire = Fx.puffs(Color(1.0, 0.42, 0.08, 0.9), 26, 0.65, 0.7, 0.25, Vector3.UP, 2.6, Vector3(0, 1.5, 0), true)
	_fire.position = Vector3(0, 0.85, -1.5)
	add_child(_fire)
	_boost = Fx.puffs(Color(1.0, 0.55, 0.15, 0.9), 30, 0.2, 0.42, 0.1, Vector3.BACK, 9.0, Vector3.ZERO, true)
	_boost.local_coords = true
	_boost.position = Vector3(0, 0.38, 2.45)
	add_child(_boost)
	_v8 = V8.new(1.0 if is_player else randf_range(0.90, 1.09))
	_engine = AudioStreamPlayer3D.new()
	_engine.stream = _v8.stream
	_engine.bus = "Engine"
	_engine.volume_db = 0.0 if is_player else 1.0
	_engine.unit_size = 13.0 if is_player else 7.0
	_engine.max_distance = 160.0
	_engine.attenuation_filter_cutoff_hz = 7000.0
	_engine.doppler_tracking = AudioStreamPlayer3D.DOPPLER_TRACKING_DISABLED if is_player else AudioStreamPlayer3D.DOPPLER_TRACKING_PHYSICS_STEP
	_engine.autoplay = true
	add_child(_engine)
	_skid = Fx.loop3d("skid", -80.0, 8.0)
	add_child(_skid)
	if is_player and Game.arena == 1:
		_mud_loop = Fx.loop3d("mud", -80.0, 9.0)
		add_child(_mud_loop)


func set_livery(i: int) -> void:
	livery = i
	for k: Array in [["left_tex", "L"], ["right_tex", "R"], ["top_tex", "T"]]:
		_paint.set_shader_parameter(k[0], load("res://assets/liveries/%s_%s.png" % [Game.LIVERIES[i], k[1]]))


## What you see once the hood and trunk lid are gone.
func _add_guts() -> void:
	var mi := MeshInstance3D.new()
	mi.mesh = _guts
	body.add_child(mi)
	for i in _guts_surf.size():
		var m := ShaderMaterial.new()
		m.shader = load("res://shaders/trim.gdshader")
		var look: Array = {"bay": [Color(0.02, 0.02, 0.022), 0.0, 0.9], "block": [Color(0.16, 0.16, 0.17), 0.6, 0.5], "cover": [Color(0.75, 0.16, 0.03), 0.1, 0.35],
			"steel": [Color(0.55, 0.55, 0.57), 1.0, 0.3], "cell": [Color(0.55, 0.05, 0.04), 0.0, 0.5]}[_guts_surf[i]]
		m.set_shader_parameter("tint", look[0])
		m.set_shader_parameter("metal", look[1])
		m.set_shader_parameter("rough", look[2])
		m.set_shader_parameter("node_disp", _skin)
		mi.set_surface_override_material(i, m)
		_mats.append(m)


## Junkyard rules: everyone bolts on a ram plow and scrap armour.
func _add_armor() -> void:
	soft.set_plow(id, 2.6)
	var mi := MeshInstance3D.new()
	mi.mesh = _armor
	body.add_child(mi)
	for i in _armor_surf.size():
		var m := ShaderMaterial.new()
		m.shader = load("res://shaders/trim.gdshader")
		match _armor_surf[i]:
			"hazard":
				m.set_shader_parameter("tex", load("res://assets/textures/hazard.png"))
				m.set_shader_parameter("rough", 0.55)
			"raw":
				m.set_shader_parameter("tint", Color(0.42, 0.40, 0.38))
				m.set_shader_parameter("metal", 0.9)
				m.set_shader_parameter("rough", 0.42)
			"steel":
				m.set_shader_parameter("tint", Color(0.07, 0.07, 0.075))
				m.set_shader_parameter("metal", 0.5)
				m.set_shader_parameter("rough", 0.5)
			"lampbar":
				m.set_shader_parameter("glow", 3.0)
				m.set_shader_parameter("glow_color", Color(1.0, 0.72, 0.35))
		m.set_shader_parameter("node_disp", _skin)
		mi.set_surface_override_material(i, m)
		_mats.append(m)


func _sound(dt: float) -> void:
	var idle := not live and speed() < 2.0
	_v8.tick(dt, speed(), rev if idle else throttle, 0.0 if slam_left <= 0.0 else 6.0, engine_health(), is_wreck, idle)
	_rpm = _v8.rpm
	if is_wreck and _rpm < 400.0 and _engine.playing:
		_engine.stop()


func rpm() -> float:
	return _rpm


## 0 = neutral
func gear() -> int:
	return 0 if not live and speed() < 2.0 else _v8.gear + 1


func crank() -> void:
	_v8.stream.crank()
