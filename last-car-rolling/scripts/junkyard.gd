class_name Junkyard
extends Track
## Tight dirt oval between walls of stacked wrecks. Jumps, puddles, and
## islands of crushed cars standing in the racing line.

const PAINT := [Color("7d1a1c"), Color("1d3f78"), Color("1b6a66"), Color("b9b2a2"), Color("4a2a70"), Color("a8460f"), Color("b58a10"), Color("2c5a30")]

## Hand-placed puddles: how far round the lap (0..1), offset, half length, half width
const PUDDLES := [[0.055, 2.0, 9.0, 2.6], [0.17, -3.5, 7.0, 3.2], [0.30, 3.0, 12.0, 3.4], [0.42, -5.0, 8.0, 2.6],
	[0.50, 5.5, 8.0, 3.0], [0.655, -1.0, 9.0, 4.0], [0.77, 4.0, 11.0, 3.0], [0.88, -4.5, 9.0, 3.0], [0.955, 3.5, 8.0, 2.8]]
## Loose junk to drive through: how far round the lap, offset, what
const PILES := [[0.115, -8.5, "tyres"], [0.245, -6.0, "barrels"], [0.36, 6.5, "tyres"], [0.47, 8.5, "barrels"],
	[0.70, 0.5, "tyres"], [0.715, 3.6, "barrels"], [0.80, -8.0, "tyres"], [0.92, 7.5, "barrels"]]

var _props: Array[MultiMesh] = []
var _hulks: Array = [[], [], []]  # per variant: [Transform3D, Color]


func _shape() -> void:
	L = 72.0
	R = 50.0
	HALF_WIDTH = 13.0
	BANK_STRAIGHT = 0.02
	BANK_CORNER = 0.14
	var back := 2.0 * L + PI * R
	bumps = [
		[L * 1.25, 10.0, 8.0, 1.35, -4.0, 13.5],     # front straight: jump right, or go round it
		[back + L * 0.72, 11.0, 9.0, 1.6, -13.5, 13.5],  # back straight: no way round
	]
	obstacles = [] # nothing on the road is bolted down: see PILES


func corner_speed() -> float:
	return 26.5


func environment() -> Dictionary:
	return {sky = "sky_junkyard.hdr", sky_energy = 0.62, ambient = 0.8, sun = Color(1.0, 0.80, 0.58), sun_energy = 2.1, sun_dir = Vector3(-0.72, 0.42, -0.55),
		fog = Color(0.55, 0.47, 0.40), fog_density = 0.0035, exposure = 1.0}


func _build() -> void:
	_dirt()
	_barrier()
	_stacks()
	_clutter()
	_cranes()
	_floodlights()
	_sheds()
	_gantry()
	_place_hulks()
	_piles()
	_flush_boxes()


func _mud(on_track: float) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/mud_pbr.gdshader" if Game.pbr else "res://shaders/mud.gdshader")
	if Game.pbr:
		m.set_shader_parameter("march", 10 if Game.high else 5)
		m.set_shader_parameter("march_far", 30.0 if Game.high else 18.0)
	for k: Array in [["albedo_tex", "pbr_brown_mud_03_col.jpg"], ["rough_tex", "pbr_brown_mud_03_arh.jpg"], ["normal_tex", "pbr_brown_mud_03_nor.jpg"], ["noise_tex", "noise.png"]] if Game.pbr else [["albedo_tex", "muddy_tracks_Diffuse.jpg"], ["rough_tex", "muddy_tracks_Rough.jpg"], ["normal_tex", "muddy_tracks_nor_gl.jpg"], ["height_tex", "muddy_tracks_Displacement.jpg"], ["noise_tex", "noise.png"]]:
		m.set_shader_parameter(k[0], _tex(k[1]))
	m.set_shader_parameter("skid_tex", _skid_tex)
	m.set_shader_parameter("lap", LENGTH)
	m.set_shader_parameter("half_width", HALF_WIDTH)
	m.set_shader_parameter("on_track", on_track)
	m.set_shader_parameter("cover_tex", ImageTexture.create_from_image(ground_cover))
	return m


func _dirt() -> void:
	var n := 13
	var d := func(k: int) -> float: return lerpf(-HALF_WIDTH, HALF_WIDTH, k / float(n - 1))
	_add(_sweep(n, func(s: float, k: int) -> Vector3: return point(s, d.call(k)),
		func(s: float, k: int) -> Vector4: return Vector4(d.call(k) * 0.2, s * 0.2, s, d.call(k)), 1.0), _mud(1.0))
	var pl := PlaneMesh.new()
	pl.size = Vector2(900, 900)
	_add(pl, _mud(0.0), Transform3D(Basis(), Vector3(0, -0.10, 0)), false)
	_add(_sweep(2, func(s: float, k: int) -> Vector3:
		return point(s, HALF_WIDTH) * Vector3(1, 0, 1) + outward(s) * [0.3, 14.0][k] + Vector3.UP * (soft.track_height(s, HALF_WIDTH) if k == 0 else -0.15),
		func(s: float, k: int) -> Vector4: return Vector4(k, s * 0.1, 0, 0)), _mud(0.0), Transform3D.IDENTITY, false)


func _barrier() -> void:
	var conc := StandardMaterial3D.new()
	conc.albedo_texture = _tex("concrete_wall_003_Diffuse.jpg")
	conc.albedo_color = Color(0.62, 0.58, 0.53)
	conc.normal_enabled = true
	conc.normal_texture = _tex("concrete_wall_003_nor_gl.jpg")
	conc.roughness = 0.95
	if Game.pbr:
		_scan(conc, "concrete_wall_006", 0.42)
		conc.roughness = 1.0
		conc.albedo_color = Color(1.25, 1.2, 1.12)
	conc.cull_mode = BaseMaterial3D.CULL_DISABLED
	var haz := StandardMaterial3D.new()
	haz.albedo_texture = _tex("hazard.png")
	haz.roughness = 0.6
	haz.cull_mode = BaseMaterial3D.CULL_DISABLED
	for side: float in [1.0, -1.0]:
		var prof := [Vector2(-0.06, -0.3), Vector2(-0.06, 0.12), Vector2(0.16, 0.36), Vector2(0.24, 0.95), Vector2(0.46, 0.95), Vector2(0.54, -0.5)]
		_add(_sweep(6, func(s: float, k: int) -> Vector3:
			var q: Vector2 = prof[k]
			return point(s, side * HALF_WIDTH) + outward(s) * side * (q.x + 0.05) + Vector3.UP * q.y,
			func(s: float, k: int) -> Vector4: return Vector4(s * 0.35, k * 0.22, 0, 0), 2.0), conc)
		_add(_sweep(2, func(s: float, k: int) -> Vector3:
			return point(s, side * HALF_WIDTH) + outward(s) * side * [0.265, 0.235][k] + Vector3.UP * [0.9, 0.62][k],
			func(s: float, k: int) -> Vector4: return Vector4(s * 0.55, k * 0.16, 0, 0), 2.0), haz, Transform3D.IDENTITY, false)


func _hulk(p: Vector3, yaw: float, level: int, tilt := 0.07) -> void:
	var b := Basis.from_euler(Vector3(randf_range(-tilt, tilt), yaw + randf_range(-0.16, 0.16), randf_range(-tilt, tilt)))
	_hulks[randi() % 3].append([Transform3D(b, p + Vector3(randf_range(-0.25, 0.25), level * 0.98 - 0.28, randf_range(-0.25, 0.25))), PAINT.pick_random()])


## The canyon: crushed cars piled around the whole track.
func _stacks() -> void:
	var step := 3.4 if Game.high else 5.6
	var n := int(LENGTH / step)
	for i in n:
		var s := LENGTH * i / n
		var yaw := atan2(-tangent(s).x, -tangent(s).z)
		var gap := absf(delta_s(s, L)) < 13.0 # keep the start line open for the crowd
		if not gap:
			var base := point(s, HALF_WIDTH) + outward(s) * 3.4
			var high := randi_range(3, 5)
			for k in high:
				_hulk(base, yaw + PI / 2, k)
		if i % 4 == 0:
			var q := flat_point(s, -HALF_WIDTH - 3.4)
			for k in randi_range(1, 2):
				_hulk(q, yaw + (PI / 2 if i % 8 == 0 else 0.0), k)
	# scrap mountains in the infield
	for m in 7:
		var c := Vector3(randf_range(-L * 0.95, L * 0.95), 0, randf_range(-18, 18))
		for k in 16:
			var a := randf() * TAU
			var r := sqrt(randf()) * 7.0
			_hulk(c + Vector3(cos(a) * r, maxf(0.0, 4.5 - r * 0.7) * randf(), sin(a) * r), randf() * TAU, 0, 0.45)


func _place_hulks() -> void:
	var sh: Shader = load("res://shaders/hulk_pbr.gdshader" if Game.pbr else "res://shaders/hulk.gdshader")
	for v in 3:
		var scene: Node = load("res://assets/props/hulk%d.glb" % v).instantiate()
		var mesh: Mesh = Car._find_mesh(scene).duplicate()
		for i in mesh.get_surface_count():
			var kind := mesh.surface_get_material(i).resource_name
			if kind == "wpaint":
				var m := ShaderMaterial.new()
				m.shader = sh
				m.set_shader_parameter("rust_tex", _tex("pbr_rusty_metal_04_col.jpg" if Game.pbr else "rusty_painted_metal_Diffuse.jpg"))
				if Game.pbr:
					m.set_shader_parameter("rust_arh", _tex("pbr_rusty_metal_04_arh.jpg"))
				m.set_shader_parameter("noise_tex", _tex("noise.png"))
				m.set_shader_parameter("rusting", 0.53)
				mesh.surface_set_material(i, m)
			else:
				mesh.surface_set_material(i, _mat({"wchrome": Color(0.40, 0.36, 0.32), "wtyre": Color(0.03, 0.03, 0.03)}.get(kind, Color(0.07, 0.055, 0.045)), 0.7 if kind != "wchrome" else 0.4, 0.7 if kind == "wchrome" else 0.0))
		scene.free()
		# split by sector so off-screen piles are culled
		var sectors := {}
		for h: Array in _hulks[v]:
			var o: Vector3 = h[0].origin
			var key := Vector2i(int(floor(o.x / 45.0)), int(floor(o.z / 45.0)))
			if not sectors.has(key):
				sectors[key] = []
			sectors[key].append(h)
		for key: Vector2i in sectors:
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.use_colors = true
			mm.use_custom_data = true
			mm.mesh = mesh
			mm.instance_count = sectors[key].size()
			for i in sectors[key].size():
				mm.set_instance_transform(i, sectors[key][i][0])
				mm.set_instance_color(i, sectors[key][i][1])
				mm.set_instance_custom_data(i, Color(randf(), randf(), randf()))
			var mmi := MultiMeshInstance3D.new()
			mmi.multimesh = mm
			add_child(mmi)


func _scatter(path: String, xfs: Array[Transform3D], mat: Material = null) -> void:
	var scene: Node = load(path).instantiate()
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = Car._find_mesh(scene)
	mm.instance_count = xfs.size()
	for i in xfs.size():
		mm.set_instance_transform(i, xfs[i])
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	mmi.material_override = mat
	add_child(mmi)
	scene.free()


func _clutter() -> void:
	var tyres: Array[Transform3D] = []
	var barrels: Array[Transform3D] = []
	var stack := func(p: Vector3, n: int) -> void:
		for k in n:
			tyres.append(Transform3D(Basis(Vector3.UP, randf() * TAU), p + Vector3(randf_range(-0.05, 0.05), k * 0.2, randf_range(-0.05, 0.05))))
	for i in 70:
		var s := randf() * LENGTH
		stack.call(flat_point(s, -HALF_WIDTH - randf_range(1.0, 1.7)), randi_range(2, 6))
	for i in 46:
		var p := flat_point(randf() * LENGTH, -HALF_WIDTH - randf_range(1.0, 7.0))
		for k in randi_range(1, 3):
			barrels.append(Transform3D(Basis(Vector3.UP, randf() * TAU), p + Vector3(k * 0.62, 0, randf_range(-0.3, 0.3))))
	_scatter("res://assets/props/tyre.glb", tyres, _mat(Color(0.035, 0.033, 0.032), 0.92))
	_scatter("res://assets/props/barrel.glb", barrels)
	# loose sheet metal trodden into the dirt
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	var b := BoxMesh.new()
	b.size = Vector3(0.35, 0.02, 0.22)
	var bm := _mat(Color.WHITE, 0.6, 0.4)
	bm.vertex_color_use_as_albedo = true
	b.material = bm
	mm.mesh = b
	mm.instance_count = 900
	for i in 900:
		var s := randf() * LENGTH
		var d := (HALF_WIDTH - absf(randfn(0.0, 2.6))) * (1.0 if randf() < 0.5 else -1.0)
		mm.set_instance_transform(i, Transform3D(Basis.from_euler(Vector3(randf_range(-0.2, 0.2), randf() * TAU, randf_range(-0.2, 0.2))).scaled(Vector3.ONE * randf_range(0.3, 1.5)), point(s, clampf(d, -12.8, 12.8)) + Vector3.UP * 0.03))
		mm.set_instance_color(i, [Color(0.28, 0.12, 0.06), Color(0.10, 0.09, 0.08), Color(0.42, 0.40, 0.37), Color(0.45, 0.10, 0.08)].pick_random())
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	add_child(mmi)


## Tyre stacks and barrels standing on the track. Real physics objects: hit them and they fly.
func _piles() -> void:
	for q: Array in PILES:
		var s: float = q[0] * LENGTH
		var fwd := tangent(s)
		var out := outward(s)
		if q[2] == "tyres":
			for c: Vector2 in [Vector2(0, 0), Vector2(0.66, 0.1), Vector2(0.3, 0.62)]:
				for k in (5 if c == Vector2.ZERO else 4):
					var p := point(s + c.x, q[1] + c.y) + Vector3.UP * (0.10 + k * 0.19)
					soft.add_prop(0, p + fwd * randf_range(-0.04, 0.04) + out * randf_range(-0.04, 0.04), randf() * TAU, 0.33, 0.19, 11.0)
		else:
			for c: Vector2 in [Vector2(0, 0), Vector2(0.75, 0.15), Vector2(0.2, 0.8), Vector2(-0.7, 0.5)]:
				soft.add_prop(1, point(s + c.x, q[1] + c.y) + Vector3.UP * 0.45, randf() * TAU, 0.29, 0.88, 24.0)
	for kind in 2:
		var scene: Node = load("res://assets/props/%s.glb" % ["tyre", "barrel"][kind]).instantiate()
		var src: Mesh = Car._find_mesh(scene)
		var mid := src.get_aabb().get_center()
		var st := SurfaceTool.new()
		st.append_from(src, 0, Transform3D(Basis.from_scale(Vector3.ONE * (1.1 if kind == 0 else 1.0)), -mid * (1.1 if kind == 0 else 1.0)))
		var mesh := st.commit()
		var mat: Material = _mat(Color(0.035, 0.033, 0.032), 0.92) if kind == 0 else src.surface_get_material(0)
		var n := soft.get_props(kind).size() / 12
		var blank := []
		blank.resize(n)
		blank.fill(Transform3D())
		var mm := _many(mesh, blank, mat)
		mm.custom_aabb = AABB(Vector3(-200, -5, -200), Vector3(400, 60, 400))
		mm.buffer = soft.get_props(kind)
		_props.append(mm)
		scene.free()


## Called after every physics tick.
func after_step(race: Node) -> void:
	if soft.props_moving():
		for kind in 2:
			_props[kind].buffer = soft.get_props(kind)
	race.prop_knocks(soft.get_knocks())


func _cranes() -> void:
	var yellow := _mat(Color(0.62, 0.36, 0.03), 0.6, 0.2)
	var dark := _mat(Color(0.06, 0.06, 0.065), 0.5, 0.7)
	for c: Array in [[Vector3(-34, 0, 4), 0.6], [Vector3(42, 0, -6), 2.5]]:
		var o: Vector3 = c[0]
		var b := Basis(Vector3.UP, c[1])
		for x: float in [-1.6, 1.6]:
			for z: float in [-1.6, 1.6]:
				_box(Vector3(0.35, 26, 0.35), Transform3D(b, o + b * Vector3(x, 13, z)), yellow)
		for k in 8: # lattice bracing
			for f in 4:
				var fb := b * Basis(Vector3.UP, f * PI / 2)
				_box(Vector3(4.6, 0.16, 0.16), Transform3D(fb * Basis(Vector3(0, 0, 1), 0.78 * (1.0 if k % 2 == 0 else -1.0)), o + fb * Vector3(0, 1.7 + k * 3.2, 1.6)), yellow)
		_box(Vector3(4, 3, 4), Transform3D(b, o + Vector3.UP * 27), yellow)
		_box(Vector3(1.3, 1.3, 44), Transform3D(b, o + b * Vector3(0, 28.6, -12)), yellow)
		_box(Vector3(3, 2.5, 3.5), Transform3D(b, o + b * Vector3(0, 27.8, 9)), dark)
		var tip := o + b * Vector3(0, 0, -29)
		_box(Vector3(0.09, 17, 0.09), Transform3D(b, tip + Vector3.UP * 19.6), dark)
		var mag := CylinderMesh.new()
		mag.top_radius = 1.5
		mag.bottom_radius = 1.7
		mag.height = 0.7
		_add(mag, dark, Transform3D(b, tip + Vector3.UP * 11))
		_hulks[1].append([Transform3D(b * Basis.from_euler(Vector3(0.12, 0.5, 0.1)), tip + Vector3.UP * 9.3), PAINT[int(o.x > 0.0)]])


func _floodlights() -> void:
	var steel := _mat(Color(0.16, 0.14, 0.13), 0.7, 0.4)
	var lamp := _mat(Color(1.0, 0.78, 0.48), 0.5, 0.0, 9.0)
	for i in 10:
		var s := LENGTH * (i + 0.5) / 10.0
		var base := flat_point(s, HALF_WIDTH + 7.5)
		var b := Basis.looking_at(-outward(s))
		_box(Vector3(0.3, 13, 0.3), Transform3D(b, base + Vector3.UP * 6.5), steel)
		_box(Vector3(3.0, 0.2, 0.3), Transform3D(b, base + Vector3.UP * 12.6), steel)
		for c in 3:
			var m := SphereMesh.new()
			m.radius = 0.32
			m.height = 0.4
			m.radial_segments = 10
			m.rings = 5
			_add(m, lamp, Transform3D(b, base + b * Vector3(-1.0 + c, 13.0, -0.2)), false)
		if Game.high:
			var l := SpotLight3D.new()
			l.light_color = Color(1.0, 0.72, 0.42)
			l.light_energy = 26.0
			l.spot_range = 42.0
			l.spot_angle = 48.0
			l.spot_attenuation = 0.8
			add_child(l)
			l.look_at_from_position(base + Vector3.UP * 12.8 + b * Vector3(0, 0, -0.6), flat_point(s, -2.0))


func _sheds() -> void:
	var tin := StandardMaterial3D.new()
	tin.albedo_texture = _tex("rusty_painted_metal_Diffuse.jpg")
	tin.albedo_color = Color(0.62, 0.52, 0.46)
	tin.uv1_triplanar = true
	tin.uv1_world_triplanar = true
	tin.uv1_scale = Vector3.ONE * 0.22
	tin.roughness = 0.85
	if Game.pbr:
		_scan(tin, "corrugated_iron_03", 0.22, false)
		tin.albedo_texture = _tex("pbr_rusty_sheet_col.jpg")
		tin.albedo_color = Color(0.9, 0.85, 0.8)
		tin.roughness = 1.0
		tin.metallic = 0.35
		tin.normal_scale = 1.8
	var dark := _mat(Color(0.04, 0.035, 0.03), 0.9)
	for i in 9:
		var s := LENGTH * i / 9.0 + 30.0
		var b := Basis.looking_at(-outward(s))
		var p := flat_point(s, HALF_WIDTH + randf_range(24, 46))
		var sz := Vector3(randf_range(18, 34), randf_range(8, 14), randf_range(12, 18))
		_box(sz, Transform3D(b, p + Vector3.UP * sz.y * 0.5), tin)
		_box(Vector3(sz.x * 0.35, sz.y * 0.6, 0.3), Transform3D(b, p + b * Vector3(0, sz.y * 0.3, -sz.z * 0.5)), dark)
	# scaffolding stand by the start line
	var steel := _mat(Color(0.2, 0.17, 0.15), 0.7, 0.4)
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = _person()
	var pm := StandardMaterial3D.new()
	pm.vertex_color_use_as_albedo = true
	pm.vertex_color_is_srgb = true
	mm.mesh.surface_set_material(0, pm)
	mm.instance_count = 9 * 36
	for r in 9:
		var z := R + HALF_WIDTH + 3.0 + r * 1.0
		_box(Vector3(26, 0.12, 0.9), Transform3D(Basis(), Vector3(0, 1.6 + r * 0.6, z)), steel)
		for c in 36:
			mm.set_instance_transform(r * 36 + c, Transform3D(Basis(Vector3.UP, randf() * TAU), Vector3(-12.6 + c * 0.72 + randf_range(-0.12, 0.12), 1.66 + r * 0.6, z)))
			mm.set_instance_color(r * 36 + c, Color.from_hsv(randf(), randf_range(0.1, 0.5), randf_range(0.12, 0.55)))
	for x in 8:
		_box(Vector3(0.14, 7, 0.14), Transform3D(Basis(), Vector3(-13 + x * 3.7, 3.5, R + HALF_WIDTH + 12)), steel)
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	add_child(mmi)
