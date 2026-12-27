class_name Track
extends Node3D
## Banked oval. (s, d) = distance along the lap, offset from the centre line
## (positive = toward the outside wall). Cars race anti-clockwise.
## The solver in native/ knows the same shape, so there is no mesh collider.

static var L := 110.0
static var R := 90.0
static var HALF_WIDTH := 11.0
static var BANK_STRAIGHT := 0.10
static var BANK_CORNER := 0.36
static var LENGTH := 4.0 * 110.0 + TAU * 90.0
## Solid things standing on the road: Vector4(s, d, radius, height)
static var obstacles: Array[Vector4] = []
## Jumps: [s, up, down, height, d0, d1]
static var bumps: Array = []
const SKID_W := 4096
const SKID_H := 128

static var soft: SoftCars
static var ground_cover: Image    ## R water, G mud or dust; same map the tyres feel


## Build the arena picked in the menu and tell the solver about its shape.
static func create(s: SoftCars) -> Track:
	soft = s
	var t: Track = Junkyard.new() if Game.arena == 1 else Track.new()
	t._shape()
	LENGTH = 4.0 * L + TAU * R
	s.set_track(L, R, HALF_WIDTH, BANK_STRAIGHT, BANK_CORNER)
	var map: Texture2D = load("res://assets/textures/surface_%d.png" % Game.arena) if ResourceLoader.exists("res://assets/textures/surface_%d.png" % Game.arena) else null
	if map:
		ground_cover = map.get_image()
		ground_cover.convert(Image.FORMAT_RG8)
		s.set_surface(ground_cover.get_data(), ground_cover.get_width(), ground_cover.get_height())
	for b: Array in bumps:
		s.add_bump(b[0], b[1], b[2], b[3], b[4], b[5])
	for o in obstacles:
		var p := flat_point(o.x, o.y)
		s.add_post(p.x, p.z, o.z, o.w)
	return t


func _shape() -> void:
	L = 110.0
	R = 90.0
	HALF_WIDTH = 11.0
	BANK_STRAIGHT = 0.10
	BANK_CORNER = 0.36
	obstacles = []
	bumps = []


## Fastest sensible speed through the corners, for the AI.
func corner_speed() -> float:
	return 99.0


func environment() -> Dictionary:
	return {sky = "sky.hdr", sky_energy = 0.72, ambient = 0.85, sun = Color(1.0, 0.66, 0.36), sun_energy = 2.7, sun_dir = Vector3(0.588, 0.21, -0.809),
		fog = Color(0.95, 0.60, 0.36), fog_density = 0.0004, exposure = 0.88}

var _skid_img: Image
var _skid_tex: ImageTexture
var _skid_dirty := false


static func delta_s(a: float, b: float) -> float:
	return wrapf(b - a, -LENGTH * 0.5, LENGTH * 0.5)


static func outward(s: float) -> Vector3:
	s = fposmod(s, LENGTH)
	if s < 2.0 * L:
		return Vector3(0, 0, 1)
	s -= 2.0 * L
	if s < PI * R:
		return Vector3(sin(s / R), 0, cos(s / R))
	s -= PI * R
	if s < 2.0 * L:
		return Vector3(0, 0, -1)
	s -= 2.0 * L
	return Vector3(-sin(s / R), 0, -cos(s / R))


static func tangent(s: float) -> Vector3:
	return Vector3.UP.cross(outward(s))


static func flat_point(s: float, d: float) -> Vector3:
	s = fposmod(s, LENGTH)
	var o := outward(s) * (R + d)
	if s < 2.0 * L:
		return Vector3(s - L, 0, 0) + o
	if s < 2.0 * L + PI * R:
		return Vector3(L, 0, 0) + o
	if s < 4.0 * L + PI * R:
		return Vector3(L - (s - 2.0 * L - PI * R), 0, 0) + o
	return Vector3(-L, 0, 0) + o


static func point(s: float, d := 0.0) -> Vector3:
	return flat_point(s, d) + Vector3.UP * soft.track_height(s, d)


static func project(p: Vector3) -> Vector2:
	if absf(p.x) > L:
		var right := p.x > 0.0
		var dx := p.x - (L if right else -L)
		var a := atan2(dx, p.z) if right else atan2(-dx, -p.z)
		return Vector2((2.0 * L if right else 4.0 * L + PI * R) + a * R, Vector2(dx, p.z).length() - R)
	return Vector2(p.x + L, p.z - R) if p.z > 0.0 else Vector2(2.0 * L + PI * R + L - p.x, -p.z - R)


static func ground_at(p: Vector3) -> float:
	var sd := project(p)
	return soft.track_height(sd.x, clampf(sd.y, -HALF_WIDTH, HALF_WIDTH))


## A car-ready transform sitting on the banking.
static func pose(s: float, d: float, lift := 0.0) -> Transform3D:
	var right := (point(s, d + 0.5) - point(s, d - 0.5)).normalized()
	var fwd := tangent(s)
	var up := right.cross(fwd).normalized()
	return Transform3D(Basis(right, up, right.cross(up)), point(s, d) + up * lift)


func skid(p: Vector3, amount: float) -> void:
	var sd := project(p)
	var x := int(fposmod(sd.x, LENGTH) / LENGTH * SKID_W)
	var y := int((sd.y + HALF_WIDTH) / (2.0 * HALF_WIDTH) * SKID_H)
	if y < 0 or y >= SKID_H:
		return
	for i in 3:
		var q := posmod(x + i - 1, SKID_W)
		var c := _skid_img.get_pixel(q, y).r
		_skid_img.set_pixel(q, y, Color(minf(1.0, c + amount), 0, 0))
	_skid_dirty = true


func _process(_dt: float) -> void:
	if _skid_dirty and Engine.get_process_frames() % 6 == 0:
		_skid_tex.update(_skid_img)
		_skid_dirty = false


func _ready() -> void:
	_skid_img = Image.create(SKID_W, SKID_H, false, Image.FORMAT_R8)
	for i in 160: # yesterday's rubber
		var x := randi() % SKID_W
		var y := randi_range(18, 100)
		for k in randi_range(60, 260):
			_skid_img.set_pixel((x + k) % SKID_W, clampi(y + int(sin(k * 0.02 + i) * 4.0), 0, SKID_H - 1), Color(randf_range(0.2, 0.5), 0, 0))
	_skid_tex = ImageTexture.create_from_image(_skid_img)
	_build()


func _build() -> void:
	_road()
	_ground()
	_walls()
	_grandstands()
	_infield()
	_towers()
	_gantry()
	_scenery()
	_flush_boxes()


# --- Building blocks --------------------------------------------------------

func _tex(n: String) -> Texture2D:
	return load("res://assets/textures/" + n)


## Full scanned set: colour, normal, and AO / roughness / height in one map.
func _scan(m: StandardMaterial3D, set_name: String, scale: float, colour := true) -> void:
	if colour:
		m.albedo_texture = _tex("pbr_%s_col.jpg" % set_name)
	m.normal_enabled = true
	m.normal_texture = _tex("pbr_%s_nor.jpg" % set_name)
	m.normal_scale = 1.2
	m.roughness_texture = _tex("pbr_%s_arh.jpg" % set_name)
	m.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GREEN
	m.ao_enabled = Game.high # one texture read less on phones
	m.ao_texture = _tex("pbr_%s_arh.jpg" % set_name)
	m.ao_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_RED
	m.ao_light_affect = 0.4
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3.ONE * scale


func _mat(c: Color, rough := 0.85, metal := 0.0, glow := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	m.metallic = metal
	if glow > 0.0:
		m.emission_enabled = true
		m.emission = c
		m.emission_energy_multiplier = glow
	if Game.pbr and glow <= 0.0 and rough > 0.1:
		if metal >= 0.4 or rough <= 0.7: # sheet and painted metal
			_scan(m, "blue_metal_plate", 0.16, false)
			m.albedo_texture = _tex("pbr_painted_grey_col.jpg")
			m.normal_scale = 0.5
			m.roughness = clampf(rough * 1.5, 0.3, 1.0)
		else:
			_scan(m, "rust_coarse_01", 0.6, false)
	return m


func _add(mesh: Mesh, mat: Material, xf := Transform3D.IDENTITY, shadow := true) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.transform = xf
	if not shadow:
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	return mi


var _boxes := {}                  ## material -> [Transform3D], drawn as one batch each


func _box(size: Vector3, xf: Transform3D, mat: Material) -> void:
	if not _boxes.has(mat):
		_boxes[mat] = []
	_boxes[mat].append(Transform3D(xf.basis * Basis.from_scale(size), xf.origin))


func _flush_boxes() -> void:
	var unit := BoxMesh.new()
	for mat: Material in _boxes:
		_many(unit, _boxes[mat], mat)
	_boxes.clear()


func _many(mesh: Mesh, xfs: Array, mat: Material = null, shadow := true) -> MultiMesh:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = xfs.size()
	for i in xfs.size():
		mm.set_instance_transform(i, xfs[i])
	var mi := MultiMeshInstance3D.new()
	mi.multimesh = mm
	mi.material_override = mat
	if not shadow:
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	return mm


## Sweep a cross-section around the whole lap. `f` maps (s, i) -> Vector3.
func _sweep(points: int, f: Callable, uv: Callable, step := 3.0) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n := int(LENGTH / step)
	for i in n + 1:
		var s := LENGTH * i / n
		for k in points:
			var p: Vector3 = f.call(minf(s, LENGTH - 0.001), k)
			var u: Vector4 = uv.call(s, k)
			st.set_uv(Vector2(u.x, u.y))
			st.set_uv2(Vector2(u.z, u.w))
			st.add_vertex(p)
	for i in n:
		for k in points - 1:
			var a := i * points + k
			for q: int in [a, a + points, a + 1, a + 1, a + points, a + points + 1]:
				st.add_index(q)
	st.generate_normals()
	st.generate_tangents()
	return st.commit()


func _road() -> void:
	var ds := [-11.0, -5.5, 0.0, 5.5, 11.0]
	var mesh := _sweep(5, func(s: float, k: int) -> Vector3: return point(s, ds[k]),
		func(s: float, k: int) -> Vector4: return Vector4(ds[k] * 0.2, s * 0.2, s, ds[k]), 2.5)
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/road_pbr.gdshader" if Game.pbr else "res://shaders/road.gdshader")
	m.set_shader_parameter("albedo_tex", _tex("pbr_asphalt_02_col.jpg" if Game.pbr else "asphalt_track_Diffuse.jpg"))
	m.set_shader_parameter("rough_tex", _tex("pbr_asphalt_02_arh.jpg" if Game.pbr else "asphalt_track_Rough.jpg"))
	m.set_shader_parameter("normal_tex", _tex("pbr_asphalt_02_nor.jpg" if Game.pbr else "asphalt_track_nor_gl.jpg"))
	m.set_shader_parameter("noise_tex", _tex("noise.png"))
	m.set_shader_parameter("skid_tex", _skid_tex)
	m.set_shader_parameter("cover_tex", ImageTexture.create_from_image(ground_cover))
	m.set_shader_parameter("straight", 2.0 * L)
	m.set_shader_parameter("bend", PI * R)
	m.set_shader_parameter("lap", LENGTH)
	m.set_shader_parameter("half_width", HALF_WIDTH)
	_add(mesh, m)


func _ground() -> void:
	var grass := _mat(Color(0.20, 0.225, 0.095), 1.0)
	grass.albedo_texture = _tex("noise_grass.png")
	grass.albedo_color = Color(0.62, 0.60, 0.55)
	grass.uv1_triplanar = true
	grass.uv1_world_triplanar = true
	grass.uv1_scale = Vector3.ONE * 0.06
	var field := grass # the flat part
	if Game.pbr:
		grass.albedo_color = Color(0.80, 0.92, 0.78)
		_scan(grass, "sparse_grass", 0.33)
		grass.normal_scale = 1.6
		field = grass.duplicate()
		field.uv1_triplanar = false # it covers half the screen: read each map once, not three times
		field.uv1_scale = Vector3.ONE * 594.0
	var pl := PlaneMesh.new()
	pl.size = Vector2(1800, 1800)
	_add(pl, field, Transform3D(Basis(), Vector3(0, -0.12, 0)), false)
	# embankment holding up the banking
	_add(_sweep(3, func(s: float, k: int) -> Vector3:
		return point(s, HALF_WIDTH) * Vector3(1, 0, 1) + outward(s) * [0.4, 3.0, 26.0][k] + Vector3.UP * (soft.track_height(s, HALF_WIDTH) + 0.3 if k < 2 else -0.2),
		func(s: float, k: int) -> Vector4: return Vector4(k, s * 0.1, 0, 0)), grass, Transform3D.IDENTITY, false)


func _walls() -> void:
	var conc := StandardMaterial3D.new()
	conc.albedo_texture = _tex("concrete_wall_003_Diffuse.jpg")
	conc.normal_enabled = true
	conc.normal_texture = _tex("concrete_wall_003_nor_gl.jpg")
	conc.roughness = 0.9
	if Game.pbr:
		_scan(conc, "concrete_wall_006", 0.42)
		conc.roughness = 1.0
		conc.albedo_color = Color(1.45, 1.42, 1.38)
	conc.cull_mode = BaseMaterial3D.CULL_DISABLED
	var ban := StandardMaterial3D.new()
	ban.albedo_texture = _tex("banners.png")
	ban.roughness = 0.55
	ban.cull_mode = BaseMaterial3D.CULL_DISABLED
	for side: float in [1.0, -1.0]:
		var h := 1.15 if side > 0.0 else 0.8
		var prof := [Vector2(0.0, -0.3), Vector2(0.0, h), Vector2(0.45, h), Vector2(0.45, -0.6)]
		_add(_sweep(4, func(s: float, k: int) -> Vector3:
			var q: Vector2 = prof[k]
			return point(s, side * HALF_WIDTH) + outward(s) * side * (q.x + 0.02) + Vector3.UP * q.y,
			func(s: float, k: int) -> Vector4: return Vector4(s * 0.4, [0.0, 0.5, 0.65, 1.1][k], 0, 0)), conc)
		_add(_sweep(2, func(s: float, k: int) -> Vector3:
			return point(s, side * HALF_WIDTH) + Vector3.UP * [h - 0.12, h - 0.72][k],
			func(s: float, k: int) -> Vector4: return Vector4(s / 40.0 * (-1.0 if side > 0.0 else 1.0), float(k), 0, 0)), ban, Transform3D.IDENTITY, false)
	# catch fence
	var fence := StandardMaterial3D.new()
	fence.albedo_texture = _tex("fence.png")
	fence.albedo_color = Color(0.7, 0.7, 0.72)
	fence.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	fence.cull_mode = BaseMaterial3D.CULL_DISABLED
	fence.metallic = 0.5
	fence.roughness = 0.5
	_add(_sweep(3, func(s: float, k: int) -> Vector3:
		return point(s, HALF_WIDTH) + outward(s) * [0.25, 0.25, -0.7][k] + Vector3.UP * [1.1, 4.4, 5.3][k],
		func(s: float, k: int) -> Vector4: return Vector4(s * 2.5, [0.0, 8.0, 10.6][k], 0, 0)), fence, Transform3D.IDENTITY, false)
	var post := BoxMesh.new()
	post.size = Vector3(0.12, 4.0, 0.12)
	post.material = _mat(Color(0.34, 0.34, 0.36), 0.4, 0.8)
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = post
	mm.instance_count = 200
	for i in 200:
		var s := LENGTH * i / 200.0
		mm.set_instance_transform(i, Transform3D(Basis.looking_at(tangent(s)), point(s, HALF_WIDTH) + outward(s) * 0.36 + Vector3.UP * 2.6))
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	add_child(mmi)


func _person() -> Mesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var body := CapsuleMesh.new()
	body.radius = 0.21
	body.height = 0.85
	body.radial_segments = 6
	body.rings = 1
	var head := SphereMesh.new()
	head.radius = 0.125
	head.height = 0.27
	head.radial_segments = 6
	head.rings = 3
	st.append_from(body, 0, Transform3D(Basis(), Vector3(0, 0.42, 0)))
	st.append_from(head, 0, Transform3D(Basis(), Vector3(0, 0.99, 0)))
	return st.commit()


func _grandstands() -> void:
	var conc := _mat(Color(0.33, 0.32, 0.32))
	var steel := _mat(Color(0.18, 0.19, 0.22), 0.5, 0.6)
	var roof := _mat(Color(0.62, 0.60, 0.58), 0.5, 0.3)
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = _person()
	var pm := StandardMaterial3D.new()
	pm.vertex_color_use_as_albedo = true
	pm.vertex_color_is_srgb = true
	pm.roughness = 1.0
	mm.mesh.surface_set_material(0, pm)
	var rows := 20
	var xfs: Array[Transform3D] = []
	for side: float in [1.0, -1.0]:
		for r in rows:
			var z := side * (R + HALF_WIDTH + 9.0 + r * 0.95)
			var y := 3.2 + r * 0.62
			_box(Vector3(200, 0.5, 0.95), Transform3D(Basis(), Vector3(0, y - 0.25, z)), conc)
			for c in 270:
				if randf() < 0.2 or c % 45 < 2:
					continue
				xfs.append(Transform3D(Basis(Vector3.UP, randf() * TAU).scaled(Vector3.ONE * randf_range(0.85, 1.1)), Vector3(-99.0 + c * 0.735 + randf_range(-0.12, 0.12), y + 0.02, z)))
		var back := side * (R + HALF_WIDTH + 9.0 + rows * 0.95)
		_box(Vector3(200, 21, 0.5), Transform3D(Basis(), Vector3(0, 10.5, back + side * 0.3)), steel)
		_box(Vector3(204, 0.35, 15), Transform3D(Basis(Vector3.RIGHT, side * 0.07), Vector3(0, 21.6, back - side * 6.0)), roof)
		for i in 11:
			_box(Vector3(0.35, 20, 0.35), Transform3D(Basis(), Vector3(-100 + i * 20.0, 11, back - side * 1.0)), steel)
	mm.instance_count = xfs.size()
	for i in xfs.size():
		mm.set_instance_transform(i, xfs[i])
		mm.set_instance_color(i, Color.from_hsv(randf(), randf_range(0.1, 0.65), randf_range(0.15, 0.75)))
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mmi)


func _infield() -> void:
	var wall := _mat(Color(0.75, 0.73, 0.68), 0.7)
	var glass := _mat(Color(0.05, 0.07, 0.09), 0.08, 0.6)
	var red := _mat(Color(0.55, 0.05, 0.04), 0.4)
	var tar := _mat(Color(0.09, 0.09, 0.095), 0.95)
	_box(Vector3(190, 0.1, 26), Transform3D(Basis(), Vector3(0, -0.08, 58)), tar)
	_box(Vector3(90, 6, 9), Transform3D(Basis(), Vector3(0, 3, 46)), wall)
	_box(Vector3(88, 1.7, 9.2), Transform3D(Basis(), Vector3(0, 4.4, 46)), glass)
	_box(Vector3(92, 0.5, 11), Transform3D(Basis(), Vector3(0, 6.2, 46)), red)
	for i in 14: # garage doors
		_box(Vector3(4.6, 2.7, 0.1), Transform3D(Basis(), Vector3(-41 + i * 6.3, 1.4, 50.55)), _mat(Color(0.28, 0.29, 0.31), 0.5, 0.4))
	for i in 9: # haulers
		var x := -84.0 + i * 21.0
		if absf(x) < 50.0:
			continue
		var col: Color = Game.LIVERY_COLOR[i % 8]
		_box(Vector3(2.6, 3.0, 12), Transform3D(Basis(), Vector3(x, 2.3, 52)), _mat(col.darkened(0.25), 0.35, 0.2))
		_box(Vector3(2.5, 2.4, 2.6), Transform3D(Basis(), Vector3(x, 1.8, 59.6)), _mat(Color(0.8, 0.8, 0.8), 0.3, 0.3))
	# race-control tower
	_box(Vector3(7, 24, 7), Transform3D(Basis(), Vector3(0, 12, 34)), wall)
	_box(Vector3(11, 4, 11), Transform3D(Basis(), Vector3(0, 25, 34)), glass)
	_box(Vector3(12, 0.6, 12), Transform3D(Basis(), Vector3(0, 27.3, 34)), red)
	# trees beyond the corners
	var leaf := _mat(Color(0.30, 0.34, 0.20), 1.0)
	leaf.albedo_texture = _tex("noise_grass.png")
	leaf.uv1_scale = Vector3(5, 3, 1)
	var blob := SphereMesh.new()
	blob.radial_segments = 8
	blob.rings = 5
	blob.radius = 1.0
	blob.height = 2.0
	blob.material = leaf
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = blob
	mm.instance_count = 420
	for i in 420:
		var s := (2.0 * L + randf() * PI * R) if i % 2 == 0 else (4.0 * L + PI * R + randf() * PI * R)
		var p := flat_point(s, randf_range(55, 150))
		mm.set_instance_transform(i, Transform3D(Basis.from_euler(Vector3(randf(), randf() * 6, randf())).scaled(Vector3(randf_range(2.5, 5), randf_range(2.5, 6.5), randf_range(2.5, 5))), p + Vector3.UP * randf_range(1, 4)))
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	add_child(mmi)


func _towers() -> void:
	var steel := _mat(Color(0.3, 0.3, 0.32), 0.5, 0.7)
	var lamp := _mat(Color(1.0, 0.9, 0.72), 0.5, 0.0, 7.0)
	for i in 12:
		var s := LENGTH * (i + 0.5) / 12.0
		var base := flat_point(s, HALF_WIDTH + (32.0 if absf(outward(s).z) > 0.999 else 14.0))
		var b := Basis.looking_at(-outward(s))
		_box(Vector3(0.55, 34, 0.55), Transform3D(b, base + Vector3.UP * 17), steel)
		_box(Vector3(6.4, 3.4, 0.3), Transform3D(b, base + Vector3.UP * 33.5), steel)
		for r in 3:
			for c in 6:
				var m := SphereMesh.new()
				m.radius = 0.38
				m.height = 0.5
				m.radial_segments = 8
				m.rings = 4
				_add(m, lamp, Transform3D(b, base + Vector3.UP * (32.4 + r * 1.1) + b * Vector3(-2.6 + c * 1.04, 0, -0.35)), false)


func _gantry() -> void:
	var steel := _mat(Color(0.12, 0.12, 0.14), 0.4, 0.7)
	for d: float in [-HALF_WIDTH - 1.2, HALF_WIDTH + 1.2]:
		_box(Vector3(0.7, 9, 0.7), Transform3D(Basis(), flat_point(0, d) + Vector3.UP * 4.5), steel)
	var c := flat_point(0, 0)
	_box(Vector3(1.0, 1.9, 24.6), Transform3D(Basis(), c + Vector3.UP * 8.4), steel)
	for side: float in [-1.0, 1.0]:
		var t := Label3D.new()
		t.text = "LAST CAR ROLLING"
		t.font = load("res://assets/fonts/RacingSansOne-Regular.ttf")
		t.font_size = 220
		t.pixel_size = 0.0088
		t.modulate = Color("f2b705")
		t.outline_size = 0
		t.position = c + Vector3(side * 0.53, 8.4, 0)
		t.rotation.y = side * PI / 2
		add_child(t)


# --- Life around the speedway ------------------------------------------------

var _pylon: Array[Label3D] = []
var _pylon_tick := 0


func _sign(t: String, at: Transform3D, size: float, col: Color, font := "Anton-Regular") -> Label3D:
	var l := Label3D.new()
	l.text = t
	l.font = load("res://assets/fonts/%s.ttf" % font)
	l.font_size = 128
	l.pixel_size = size / 128.0
	l.modulate = col
	l.outline_size = 0
	l.transform = at
	add_child(l)
	return l


func _scenery() -> void:
	var white := _mat(Color(0.74, 0.72, 0.68), 0.6)
	var steel := _mat(Color(0.24, 0.24, 0.26), 0.45, 0.7)
	var dark := _mat(Color(0.05, 0.05, 0.055), 0.6)
	var gold := Color("f2b705")
	_pit_lane(white, steel, dark)
	_scoring_pylon(steel, dark, gold)
	_billboards(steel)
	_flags(steel)
	_campers(dark)
	# flag stand hanging over the start line
	var o := point(0.0, HALF_WIDTH)
	_box(Vector3(3.4, 0.2, 2.6), Transform3D(Basis(), o + Vector3(0, 4.6, 0.6)), steel)
	for x: float in [-1.6, 1.6]:
		_box(Vector3(0.14, 5.4, 0.14), Transform3D(Basis(), o + Vector3(x, 2.2, 1.7)), steel)
		_box(Vector3(0.08, 1.0, 2.5), Transform3D(Basis(), o + Vector3(x, 5.2, 0.6)), white)
	_box(Vector3(3.4, 0.9, 0.08), Transform3D(Basis(), o + Vector3(0, 5.15, -0.65)), _mat(gold, 0.5))
	# painted on the grass inside the corners
	for x: float in [-1.0, 1.0]:
		_sign("LAST CAR\nROLLING", Transform3D(Basis(Vector3.UP, x * PI / 2) * Basis(Vector3.RIGHT, -PI / 2), Vector3(x * (L + 34.0), 0.03, 0)), 15.0, Color(0.82, 0.80, 0.72, 0.85), "RacingSansOne-Regular")
	# corner numbers on the wall, brake boards before each bend
	for i in 4:
		var s := 2.0 * L + PI * R * 0.12 if i == 0 else 2.0 * L + PI * R * 0.88 if i == 1 else 4.0 * L + PI * R * 1.12 if i == 2 else 4.0 * L + PI * R * 1.88
		var b := Basis.looking_at(outward(s))
		var p := point(s, HALF_WIDTH) + outward(s) * 0.2 + Vector3.UP * 3.0
		_box(Vector3(2.6, 1.7, 0.08), Transform3D(b, p), white)
		_sign("TURN %d" % (i + 1), Transform3D(b, p - outward(s) * 0.06), 1.0, Color(0.6, 0.04, 0.03))
	for end: float in [2.0 * L, 4.0 * L + PI * R]:
		for k in 3:
			var s := end - 25.0 - k * 25.0
			var b := Basis.looking_at(-tangent(s) * -1.0)
			var p := point(s, -HALF_WIDTH) - outward(s) * 1.1 + Vector3.UP * 1.7
			_box(Vector3(1.1, 1.3, 0.07), Transform3D(b, p), white)
			_sign(str(k + 1), Transform3D(b, p - tangent(s) * 0.05), 1.0, Color(0.05, 0.05, 0.05))


func _pit_lane(white: Material, steel: Material, dark: Material) -> void:
	var z := R - HALF_WIDTH - 6.0
	_box(Vector3(196, 0.9, 0.35), Transform3D(Basis(), Vector3(0, 0.35, z)), white)
	var line := _mat(Color(0.72, 0.70, 0.64), 0.8)
	var tyre := _mat(Color(0.035, 0.033, 0.032), 0.92)
	var tyres := []
	for i in 16:
		var x := -90.0 + i * 12.0
		var col: Color = Game.LIVERY_COLOR[i % 8]
		_box(Vector3(0.14, 0.02, 7.0), Transform3D(Basis(), Vector3(x, -0.01, z - 4.4)), line)
		_box(Vector3(0.9, 0.95, 0.55), Transform3D(Basis(), Vector3(x + 2.0, 0.45, z - 1.1)), _mat(col.darkened(0.2), 0.35, 0.3)) # tool chest
		_box(Vector3(0.95, 0.05, 0.6), Transform3D(Basis(), Vector3(x + 2.0, 0.95, z - 1.1)), dark)
		if i % 2 == 0: # canopy
			var roof := _mat(col, 0.7)
			for a: float in [-1.0, 1.0]:
				_box(Vector3(4.2, 0.06, 2.1), Transform3D(Basis(Vector3.RIGHT, a * 0.32), Vector3(x + 5.5, 3.0, z - 2.8 + a * 0.95)), roof)
				for c: float in [-2.0, 2.0]:
					_box(Vector3(0.07, 2.7, 0.07), Transform3D(Basis(), Vector3(x + 5.5 + c, 1.35, z - 2.8 + a * 1.85)), steel)
		else: # signal board on a pole
			_box(Vector3(0.07, 3.6, 0.07), Transform3D(Basis(), Vector3(x + 5.0, 1.8, z - 0.5)), steel)
			_box(Vector3(1.3, 0.9, 0.06), Transform3D(Basis(), Vector3(x + 5.0, 3.5, z - 0.5)), _mat(col, 0.5))
			_sign(Game.LIVERY_NUM[i % 8] if Game.LIVERY_NUM[i % 8] is String else str(Game.LIVERY_NUM[i % 8]), Transform3D(Basis(), Vector3(x + 5.0, 3.5, z - 0.46)), 0.75, Color.WHITE)
		for k in 8:
			tyres.append(Transform3D(Basis(Vector3.UP, k * 1.3).scaled(Vector3.ONE * 1.1), Vector3(x + 3.4 + (k / 4) * 0.72, (k % 4) * 0.18, z - 1.0)))
	var scene: Node = load("res://assets/props/tyre.glb").instantiate()
	_many(Car._find_mesh(scene), tyres, tyre)
	scene.free()
	# crew leaning on the wall
	var crew := []
	for i in 60:
		crew.append(Transform3D(Basis(Vector3.UP, randf() * TAU).scaled(Vector3.ONE * 1.25), Vector3(randf_range(-92, 92), 0.0, z - randf_range(0.6, 3.0))))
	_people(crew, 0.05, 0.75)


func _people(xfs: Array, sat_lo: float, val_hi: float) -> void:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = _person()
	var pm := StandardMaterial3D.new()
	pm.vertex_color_use_as_albedo = true
	pm.vertex_color_is_srgb = true
	pm.roughness = 1.0
	mm.mesh.surface_set_material(0, pm)
	mm.instance_count = xfs.size()
	for i in xfs.size():
		mm.set_instance_transform(i, xfs[i])
		mm.set_instance_color(i, Color.from_hsv(randf(), randf_range(sat_lo, 0.7), randf_range(0.2, val_hi)))
	var mi := MultiMeshInstance3D.new()
	mi.multimesh = mm
	add_child(mi)


## Tall tower showing the running order, live.
func _scoring_pylon(steel: Material, dark: Material, gold: Color) -> void:
	var o := Vector3(46, 0, 60)
	_box(Vector3(3.4, 25, 3.4), Transform3D(Basis(), o + Vector3.UP * 12.5), dark)
	for x: float in [-1.75, 1.75]:
		for z: float in [-1.75, 1.75]:
			_box(Vector3(0.22, 26, 0.22), Transform3D(Basis(), o + Vector3(x, 13, z)), steel)
	_box(Vector3(5.0, 2.2, 5.0), Transform3D(Basis(), o + Vector3.UP * 26.6), _mat(gold, 0.5))
	for f in 4:
		var b := Basis(Vector3.UP, f * PI / 2)
		_sign("LCR", Transform3D(b, o + Vector3.UP * 26.6 + b * Vector3(0, 0, 2.54)), 1.7, Color(0.04, 0.04, 0.05), "RacingSansOne-Regular")
	for i in 10:
		for f: int in [1, 3]: # faces the cars coming and going
			var b := Basis(Vector3.UP, f * PI / 2)
			_pylon.append(_sign("--", Transform3D(b, o + Vector3.UP * (23.4 - i * 2.25) + b * Vector3(0, 0, 1.76)), 2.0, Color(1.0, 0.78, 0.25)))


func after_step(race: Node) -> void:
	_pylon_tick += 1
	if _pylon_tick % 45 != 1:
		return
	var order: Array = race.standings()
	for i in _pylon.size():
		var k := i / 2
		_pylon[i].text = str(Game.LIVERY_NUM[order[k].livery]) if k < order.size() else ""


func _billboards(steel: Material) -> void:
	var ban := StandardMaterial3D.new()
	ban.albedo_texture = _tex("banners.png")
	ban.roughness = 0.6
	ban.cull_mode = BaseMaterial3D.CULL_DISABLED
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in 14:
		var u := (i % 7 + 0.5) / 7.0
		var s := (2.0 * L + PI * R * u) if i < 7 else (4.0 * L + PI * R + PI * R * u)
		var out := outward(s)
		var c := flat_point(s, HALF_WIDTH + 24.0) + Vector3.UP * 13.0
		var side := tangent(s)
		var a := float(i % 8) / 8.0
		var q := [c - side * 9.0 + Vector3.UP * 2.6, c + side * 9.0 + Vector3.UP * 2.6, c + side * 9.0 - Vector3.UP * 2.6, c - side * 9.0 - Vector3.UP * 2.6]
		var uv := [Vector2(a + 0.125, 0), Vector2(a, 0), Vector2(a, 1), Vector2(a + 0.125, 1)]
		for k: int in [0, 1, 2, 0, 2, 3]:
			st.set_normal(-out)
			st.set_uv(uv[k])
			st.add_vertex(q[k])
		_box(Vector3(18.4, 5.6, 0.25), Transform3D(Basis.looking_at(out), c + out * 0.2), steel)
		for x: float in [-6.0, 6.0]:
			_box(Vector3(0.4, 13, 0.4), Transform3D(Basis(), c + side * x + out * 0.5 - Vector3.UP * 7.5), steel)
	_add(st.commit(), ban, Transform3D.IDENTITY, false)


func _flags(steel: Material) -> void:
	var pl := PlaneMesh.new()
	pl.size = Vector2(1.9, 1.15)
	pl.subdivide_width = 7
	pl.orientation = PlaneMesh.FACE_Z
	pl.center_offset = Vector3(0.95, 0, 0)
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = pl
	var spots: Array[Vector3] = []
	for i in 21: # along both grandstand roofs
		for side: float in [1.0, -1.0]:
			spots.append(Vector3(-100.0 + i * 10.0, 26.5, side * (R + HALF_WIDTH + 17.0)))
	for i in 24: # and round the infield
		spots.append(flat_point(LENGTH * (i + 0.5) / 24.0, -HALF_WIDTH - 2.2) + Vector3.UP * 5.6)
	mm.instance_count = spots.size()
	for i in spots.size():
		var p := spots[i]
		_box(Vector3(0.07, 6.0 if p.y < 10.0 else 5.0, 0.07), Transform3D(Basis(), p - Vector3.UP * (2.4 if p.y < 10.0 else 2.0)), steel)
		mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, 0.5 + randf_range(-0.2, 0.2)), p))
		mm.set_instance_color(i, Color.BLACK if i % 5 == 0 else (Game.LIVERY_COLOR[i % 8] as Color).srgb_to_linear())
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/flag.gdshader")
	var mi := MultiMeshInstance3D.new()
	mi.multimesh = mm
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)


## Fans camped on the infield, watching from their roofs.
func _campers(dark: Material) -> void:
	var fans := []
	var skin := [_mat(Color(0.72, 0.70, 0.64), 0.5), _mat(Color(0.60, 0.52, 0.40), 0.55), _mat(Color(0.40, 0.47, 0.50), 0.5)]
	var trim := [_mat(Color(0.50, 0.07, 0.05), 0.5), _mat(Color(0.05, 0.20, 0.36), 0.5), _mat(Color(0.55, 0.30, 0.04), 0.5)]
	for i in 34:
		var end := 1.0 if i % 2 == 0 else -1.0
		var a := randf_range(-1.35, 1.35)
		var p := Vector3(end * (L + cos(a) * randf_range(56, 68)), 0, sin(a) * randf_range(56, 68))
		var b := Basis(Vector3.UP, -a * end + randf_range(-0.25, 0.25) + (0.0 if end > 0.0 else PI))
		var long := randf_range(6.0, 9.5)
		_box(Vector3(2.5, 2.4, long), Transform3D(b, p + Vector3.UP * 1.75), skin[i % 3])
		_box(Vector3(2.53, 0.35, long * 0.98), Transform3D(b, p + Vector3.UP * 1.35), trim[i % 3])
		_box(Vector3(2.55, 0.7, long * 0.62), Transform3D(b, p + Vector3.UP * 2.25), dark)
		_box(Vector3(2.2, 0.7, long * 0.8), Transform3D(b, p + Vector3.UP * 0.4), dark)
		_box(Vector3(0.05, 0.05, long * 0.7), Transform3D(b, p + Vector3.UP * 3.0), dark)
		if i % 3 == 0:
			_box(Vector3(2.4, 0.06, 4.0), Transform3D(b * Basis(Vector3(0, 0, 1), -0.16), p + b * Vector3(2.4, 2.6, 0)), trim[(i + 1) % 3])
		for k in randi_range(1, 4):
			fans.append(Transform3D(Basis(Vector3.UP, randf() * TAU).scaled(Vector3.ONE * 1.2), p + b * Vector3(randf_range(-0.9, 0.9), 2.96, randf_range(-0.4, 0.4) * long)))
		for k in 2:
			fans.append(Transform3D(Basis(Vector3.UP, randf() * TAU).scaled(Vector3.ONE * 1.25), p + b * Vector3(randf_range(1.8, 4.0), 0, randf_range(-3, 3))))
	_people(fans, 0.1, 0.8)
