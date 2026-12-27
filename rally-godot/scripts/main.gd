# Dustline Rally (Godot): sets the stage. The C++ GameCore node runs the game; this script gives it materials, light,
# weather and input, and moves the camera.
extends Node3D

@onready var core: GameCore = $Core
@onready var sun: DirectionalLight3D = $Sun
@onready var env_node: WorldEnvironment = $Env
@onready var cam: Camera3D = $Camera
@onready var hud: Control = $Ui/Hud
@onready var menu: Control = $Ui/Menu

const LAMPS := 40
var mats := {}
var env := Environment.new()
var sky_mat := ShaderMaterial.new()
var stage := -1
var tod := 0
var state := {}
var mobile := false
var lamp_nodes: Array[OmniLight3D] = []
var lamp_data: Array = []
var lamp_timer := 0.0
var heads: Array[SpotLight3D] = []
var tails: OmniLight3D
var flame_light: OmniLight3D
var dust: Array[GPUParticles3D] = []
var smoke: Array[GPUParticles3D] = []
var weather: GPUParticles3D
var ring_root := Node3D.new()
var args := {}
var steer := 0.0
var touch := {}          # filled by the HUD on touch screens
const SAVE := "user://dustline.cfg"
var paused := false
var title_t := -1.0     # seconds on the title screen, where the camera circles the car
var grass: MultiMeshInstance3D


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=")
		args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	mobile = RenderingServer.get_current_rendering_method() != "forward_plus" or args.has("low")
	_make_materials()
	_make_environment()
	_make_lights()
	_make_particles()
	_make_grass()
	add_child(ring_root)
	$Sound.stream = core.audio_stream()
	$Sound.play()
	get_tree().quit_on_go_back = false
	if args.has("shot"):
		menu.hide()
		add_child(load("res://scripts/capture.gd").new())
		return
	load_game()
	open_menu()


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST and is_node_ready():
		if menu.visible:
			menu.go_back()
		else:
			menu.show_pause()
	elif what == NOTIFICATION_APPLICATION_PAUSED and is_node_ready():
		save_game()
		if not menu.visible:
			menu.show_pause()


# the two cars in the garage and the speed units
func save_game() -> void:
	if args.has("shot"):
		return
	var f := ConfigFile.new()
	f.set_value("garage", "bays", [state.get("bay0", 0), state.get("bay1", 1)])
	f.set_value("options", "mph", hud.mph)
	f.save(SAVE)


func load_game() -> void:
	var f := ConfigFile.new()
	if args.has("shot") or f.load(SAVE) != OK:
		return
	var bays: Array = f.get_value("garage", "bays", [])
	var n: int = core.cars().size()
	if bays.size() == 2 and bays[0] != bays[1]:
		for i in 2:
			if int(bays[i]) >= 0 and int(bays[i]) < n:
				core.set_bay_car(i, int(bays[i]))
	hud.mph = f.get_value("options", "mph", true)


func open_menu() -> void:
	load_stage(_stage_of(1), 1)
	core.start("free")
	core.teleport(200.0, 1.8)
	title_t = 0.0
	core.set_music(1.0)
	core.set_volume(0.3)
	paused = false
	menu.show_title()


func _stage_of(kind: int) -> int:
	var list := core.stages()
	for i in list.size():
		if list[i].kind == kind:
			return i
	return 0


func play(mode: String, stage_id: int, time_of_day: int) -> void:
	title_t = -1.0
	load_stage(stage_id, time_of_day)
	core.set_music(0.0)
	core.set_volume(0.8)
	core.start(mode)
	menu.hide()
	hud.begin()


# ---------------------------------------------------------------------------------------------------------------------
func _tex(n: String) -> Texture2D:
	return load("res://assets/%s.png" % n)


func _mat(shader: String, params := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/%s.gdshader" % shader)
	for k in params:
		m.set_shader_parameter(k, params[k])
	return m


func _make_materials() -> void:
	var walls := {}
	for n in ["brick", "concrete", "plaster", "rock"]:
		walls["photo_" + n] = _tex("tex/%s_c" % n)
		walls["photo_%sn" % n] = _tex("tex/%s_n" % n)
	mats.terrain = _mat("terrain", {"detail_map": _tex("detail"), "photo_rock": _tex("tex/rock_c"), "photo_rockn": _tex("tex/rock_n"),
		"photo_snow": _tex("tex/snow_c"), "photo_snown": _tex("tex/snow_n")})
	mats.road = _mat("road", {"road_map": _tex("road")})
	mats.prop_photo = _mat("prop", walls)
	mats.prop = _mat("prop", walls)
	mats.prop.set_shader_parameter("photos", false)
	mats.prop_tag = _mat("prop", walls)
	mats.prop_tag.set_shader_parameter("photos", false)
	mats.prop_tag.set_shader_parameter("tagged", true)
	mats.foliage = _mat("foliage", {"atlas": _tex("foliage"), "photo_bark": _tex("tex/bark_c"), "photo_barkn": _tex("tex/bark_n"),
		"photo_rock": _tex("tex/rock_c"), "photo_rockn": _tex("tex/rock_n")})
	mats.paint = _mat("paint")
	mats.rubber = _mat("paint", {"gloss": false})
	mats.glass_city = _mat("glass_city")
	mats.glass_car = _mat("glass_car")
	mats.glow = _mat("glow")
	mats.decal = _mat("decal", {"atlas": _tex("decals")})
	for k in mats:
		core.set_material(k, mats[k])


func _make_environment() -> void:
	if mobile:
		get_viewport().msaa_3d = Viewport.MSAA_4X
		get_viewport().use_taa = false
	sky_mat.shader = load("res://shaders/sky.gdshader")
	var sky := Sky.new()
	sky.sky_material = sky_mat
	sky.process_mode = Sky.PROCESS_MODE_QUALITY
	sky.radiance_size = Sky.RADIANCE_SIZE_128 if mobile else Sky.RADIANCE_SIZE_256
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.glow_enabled = true
	env.glow_intensity = 0.55
	env.glow_bloom = 0.02
	env.glow_hdr_threshold = 1.2
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SOFTLIGHT if mobile else Environment.GLOW_BLEND_MODE_ADDITIVE
	env.fog_enabled = true
	env.fog_aerial_perspective = 0.75
	env.adjustment_enabled = true
	if not mobile:
		env.ssao_enabled = true
		env.ssao_radius = 1.6
		env.ssao_intensity = 2.4
		env.ssil_enabled = not args.has("fast")
		env.ssil_radius = 6.0
		env.ssr_enabled = true
		env.ssr_max_steps = 48
		env.sdfgi_enabled = not args.has("fast")
		env.sdfgi_use_occlusion = true
		env.sdfgi_cascades = 4
		env.sdfgi_min_cell_size = 0.35
		env.sdfgi_bounce_feedback = 0.4
		env.volumetric_fog_enabled = not args.has("fast")
		env.volumetric_fog_length = 160.0
	env_node.environment = env
	env_node.camera_attributes = CameraAttributesPractical.new()
	cam.attributes = env_node.camera_attributes
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS if mobile else DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.directional_shadow_max_distance = 140.0 if mobile else 320.0
	sun.directional_shadow_blend_splits = not mobile
	sun.light_angular_distance = 0.0 if mobile else 0.25
	sun.shadow_bias = 0.04
	sun.shadow_normal_bias = 1.4


func load_stage(id: int, time_of_day: int) -> void:
	if stage == id and tod == time_of_day:
		return
	stage = id
	tod = time_of_day
	core.load_stage(id, time_of_day)
	var t := core.theme()
	_apply_theme(t)
	lamp_data = core.lights()
	lamp_timer = 0.0
	var g := core.ground_image()
	var gc := core.ground_colors()
	if g and gc:
		mats.grass.set_shader_parameter("ground", ImageTexture.create_from_image(g))
		mats.grass.set_shader_parameter("ground_col", ImageTexture.create_from_image(gc))
		mats.grass.set_shader_parameter("half_size", core.ground_half())
	_make_rings()
	hud.set_map(core.map_line())



func _apply_theme(t: Dictionary) -> void:
	var dark: bool = t.night
	var dusk: bool = t.dusk
	var night := dark and not dusk
	var gloomy: bool = t.rain > 0.0
	var style: int = t.road_style
	var ground_a := "grass"
	var ground_b := "soil"
	if t.snow: ground_a = "snow"; ground_b = "snow"
	elif t.desert: ground_a = "sand"; ground_b = "sand"
	elif style == 3: ground_a = "concrete"; ground_b = "concrete"
	var road := "asphalt" if style == 1 or style == 2 else "concrete" if style == 3 else "snow" if t.snow else "gravel"
	var metres := {"grass": 2.0, "soil": 2.0, "rock": 4.0, "snow": 3.0, "sand": 2.5, "gravel": 2.4, "asphalt": 3.0, "concrete": 2.7}
	var tm: ShaderMaterial = mats.terrain
	tm.set_shader_parameter("photo_a", _tex("tex/%s_c" % ground_a))
	tm.set_shader_parameter("photo_an", _tex("tex/%s_n" % ground_a))
	tm.set_shader_parameter("photo_b", _tex("tex/%s_c" % ground_b))
	tm.set_shader_parameter("photo_bn", _tex("tex/%s_n" % ground_b))
	tm.set_shader_parameter("tile", Vector4(1.0 / metres[ground_a], 1.0 / metres[ground_b], 0.25, 0.333))
	mats.road.set_shader_parameter("photo", _tex("tex/%s_c" % road))
	mats.road.set_shader_parameter("photo_nrm", _tex("tex/%s_n" % road))
	mats.road.set_shader_parameter("tile", 1.0 / metres[road])
	mats.road.set_shader_parameter("style", float(style))
	var rock: Color = t.rock
	var tone := Vector3(-1, -1, -1) if style > 0 else Vector3(rock.r, rock.g, rock.b)
	for k in ["prop_photo", "prop", "prop_tag", "foliage"]:
		mats[k].set_shader_parameter("rock_tone", tone)

	var dir: Vector3 = t.sun_dir
	sun.look_at_from_position(dir.normalized() * 100.0, Vector3.ZERO, Vector3.UP if absf(dir.normalized().y) < 0.99 else Vector3.RIGHT)
	sun.light_color = t.sun
	sun.light_energy = 2.8 if night else 0.9 if dusk else 0.9 if gloomy else 2.5
	sky_mat.set_shader_parameter("zenith", t.sky_zenith)
	sky_mat.set_shader_parameter("horizon", t.sky_horizon)
	sky_mat.set_shader_parameter("ground", (t.fog as Color).darkened(0.25))
	sky_mat.set_shader_parameter("sun_tint", t.sun)
	sky_mat.set_shader_parameter("sun_dir", dir)
	sky_mat.set_shader_parameter("cloud_cover", t.clouds)
	sky_mat.set_shader_parameter("night", 1.0 if night else 0.0)
	sky_mat.set_shader_parameter("energy", 1.0)
	# moonlight is painted in: a night sky this dark lights nothing by itself
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR if night else Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_color = Color(0.50, 0.64, 1.0)
	env.ambient_light_energy = 0.55 if night else 1.6 if dusk else 0.95
	env.fog_light_color = t.fog
	env.fog_light_energy = 0.8
	env.fog_density = t.fog_density * (0.35 if not gloomy else 0.8)
	env.fog_sun_scatter = 0.15
	env.volumetric_fog_density = 0.012 if gloomy or t.snowfall > 0.0 else 0.0035
	env.volumetric_fog_albedo = Color(0.9, 0.92, 0.95)
	env.volumetric_fog_ambient_inject = 0.4
	env.tonemap_exposure = 1.25 if night else lerpf(1.75, 1.25, smoothstep(0.1, 0.5, dir.normalized().y))
	env.adjustment_contrast = 1.1
	env.adjustment_saturation = 1.14
	var amb: Color = (t.sky_zenith as Color).lerp(t.sky_horizon, 0.6)
	RenderingServer.global_shader_parameter_set("dl_sky_amb", Vector3(amb.r, amb.g, amb.b))
	RenderingServer.global_shader_parameter_set("dl_sun_col", Vector3(t.sun.r, t.sun.g, t.sun.b))
	RenderingServer.global_shader_parameter_set("dl_night", 1.0 if night else 0.6 if dusk else 0.0)
	RenderingServer.global_shader_parameter_set("dl_wet", clampf(t.rain * 1.2, 0.0, 1.0))
	RenderingServer.global_shader_parameter_set("dl_city", 1.0 if style == 1 else 0.0)
	var lit := dark or dusk
	for h in heads:
		h.visible = lit
	tails.visible = lit
	_set_weather(t.rain, t.snowfall)


# ---------------------------------------------------------------------------------------------------------------------
func _make_lights() -> void:
	for i in (8 if mobile else LAMPS):
		var l := OmniLight3D.new()
		l.visible = false
		l.shadow_enabled = i < 4 and not mobile
		l.distance_fade_enabled = true
		l.distance_fade_begin = 90.0
		l.distance_fade_length = 40.0
		add_child(l)
		lamp_nodes.append(l)
	for s in [-1, 1]:
		var h := SpotLight3D.new()
		h.position = Vector3(0.58 * s, 0.1, 2.12)
		h.rotation = Vector3(-0.035, PI, 0)
		h.spot_range = 95.0
		h.spot_angle = 36.0
		h.spot_attenuation = 0.8
		h.light_energy = 30.0
		h.light_color = Color(1.0, 0.95, 0.86)
		h.shadow_enabled = s < 0 and not mobile
		h.visible = false
		add_child(h)
		heads.append(h)
	tails = OmniLight3D.new()
	tails.light_color = Color(1.0, 0.06, 0.03)
	tails.omni_range = 4.0
	add_child(tails)
	flame_light = OmniLight3D.new()
	flame_light.light_color = Color(1.0, 0.6, 0.25)
	flame_light.omni_range = 7.0
	add_child(flame_light)


# the lamps, signs and lit windows that matter most from here become real lights
func _place_lamps() -> void:
	var lit := tails.visible
	var eye := cam.global_position
	var best := []
	for d in lamp_data:
		var dist: float = eye.distance_to(d.pos)
		if dist < 130.0:
			best.append([d.power / (dist + 6.0), d])
	best.sort_custom(func(a, b): return a[0] > b[0])
	for i in lamp_nodes.size():
		var l := lamp_nodes[i]
		l.visible = lit and i < best.size()
		if not l.visible:
			continue
		var d: Dictionary = best[i][1]
		var dir: Vector3 = d.dir
		l.global_position = d.pos + (dir * 0.4 if dir.length_squared() > 0.1 else Vector3(0, -0.25, 0))
		l.light_color = d.color
		l.light_energy = clampf(d.power * 0.35, 0.4, 7.0)
		l.omni_range = clampf(6.0 + sqrt(maxf(d.power, 0.0)) * 3.2, 5.0, 26.0)


func _puff(tex: Texture2D, col: Color, additive := false) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_texture = tex
	m.albedo_color = col
	m.vertex_color_use_as_albedo = true
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED if additive else BaseMaterial3D.SHADING_MODE_PER_VERTEX
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD if additive else BaseMaterial3D.BLEND_MODE_MIX
	m.proximity_fade_enabled = not mobile
	m.proximity_fade_distance = 0.6
	return m


func _cloud(amount: int, life: float, from: float, to: float, rise: float) -> GPUParticles3D:
	var p := GPUParticles3D.new()
	p.amount = amount
	p.lifetime = life
	p.local_coords = false
	p.emitting = false
	p.visibility_aabb = AABB(Vector3(-60, -20, -60), Vector3(120, 40, 120))
	var m := ParticleProcessMaterial.new()
	m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	m.emission_sphere_radius = 0.18
	m.direction = Vector3(0, 1, 0)
	m.spread = 50.0
	m.initial_velocity_min = 0.5
	m.initial_velocity_max = 1.8
	m.gravity = Vector3(0, rise, 0)
	m.damping_min = 0.6
	m.damping_max = 1.6
	m.angle_min = -180.0
	m.angle_max = 180.0
	m.scale_min = 0.7
	m.scale_max = 1.3
	var sc := Curve.new()
	sc.max_value = to
	sc.add_point(Vector2(0, from))
	sc.add_point(Vector2(1, to))
	var st := CurveTexture.new()
	st.curve = sc
	m.scale_curve = st
	var g := Gradient.new()
	g.set_color(0, Color(1, 1, 1, 0.0))
	g.set_color(1, Color(1, 1, 1, 0.0))
	g.add_point(0.08, Color(1, 1, 1, 1.0))
	g.add_point(0.4, Color(1, 1, 1, 0.5))
	var gt := GradientTexture1D.new()
	gt.gradient = g
	m.color_ramp = gt
	p.process_material = m
	var q := QuadMesh.new()
	q.size = Vector2.ONE
	p.draw_pass_1 = q
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(p)
	return p


func _make_particles() -> void:
	for i in 24:
		var d := _cloud(40 if mobile else 70, 1.8, 0.5, 3.6, 0.25)
		d.draw_pass_1.material = _puff(_tex("smoke"), Color(0.6, 0.5, 0.4, 0.35))
		dust.append(d)
		var s := _cloud(40 if mobile else 60, 1.6, 0.35, 2.8, 0.5)
		s.draw_pass_1.material = _puff(_tex("smoke"), Color(0.92, 0.92, 0.94, 0.34))
		smoke.append(s)
	weather = GPUParticles3D.new()
	weather.emitting = false
	weather.visibility_aabb = AABB(Vector3(-40, -30, -40), Vector3(80, 60, 80))
	add_child(weather)


func _make_grass() -> void:
	var area := 44.0 if mobile else 70.0
	mats.grass = _mat("grass", {"atlas": _tex("foliage"), "area": area})
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for k in 2:
		var d := Vector3(0.45, 0, 0) if k == 0 else Vector3(0, 0, 0.45)
		var u := 0.25 * k
		var c := [[-d, u + 0.004, 0.998], [d, u + 0.246, 0.998], [d + Vector3(0, 0.42, 0), u + 0.246, 0.804], [-d + Vector3(0, 0.42, 0), u + 0.004, 0.804]]
		for i in [0, 1, 2, 0, 2, 3]:
			st.set_uv(Vector2(c[i][1], c[i][2]))
			st.set_normal(Vector3.UP)
			st.set_color(Color.WHITE)
			st.add_vertex(c[i][0])
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = st.commit()
	var n := 5000 if mobile else 26000
	mm.instance_count = n
	var r := RandomNumberGenerator.new()
	r.seed = 7
	for i in n:
		mm.set_instance_transform(i, Transform3D(Basis(), Vector3(r.randf() * area, 0, r.randf() * area)))
	grass = MultiMeshInstance3D.new()
	grass.multimesh = mm
	grass.material_override = mats.grass
	grass.custom_aabb = AABB(Vector3(-5000, -500, -5000), Vector3(10000, 1000, 10000))
	grass.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(grass)


func _set_weather(rain: float, snow: float) -> void:
	weather.emitting = rain > 0.0 or snow > 0.0
	if not weather.emitting:
		return
	var wet := rain > 0.0
	weather.amount = int((6000 if not mobile else 1800) * clampf(maxf(rain, snow), 0.2, 1.0))
	weather.lifetime = 1.1 if wet else 6.0
	var m := ParticleProcessMaterial.new()
	m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	m.emission_box_extents = Vector3(26, 1, 26)
	m.direction = Vector3(0.05, -1, 0)
	m.spread = 2.0 if wet else 18.0
	m.initial_velocity_min = 20.0 if wet else 1.6
	m.initial_velocity_max = 24.0 if wet else 2.6
	m.gravity = Vector3.ZERO
	m.turbulence_enabled = not wet and not mobile
	weather.process_material = m
	var q := QuadMesh.new()
	q.size = Vector2(0.012, 0.75) if wet else Vector2(0.05, 0.05)
	var mat := StandardMaterial3D.new()
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(0.75, 0.8, 0.9, 0.22) if wet else Color(0.95, 0.96, 1.0, 0.85)
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y if wet else BaseMaterial3D.BILLBOARD_ENABLED
	q.material = mat
	weather.draw_pass_1 = q


func _make_rings() -> void:
	for c in ring_root.get_children():
		c.queue_free()
	for m in core.markers():
		var t := MeshInstance3D.new()
		var tor := TorusMesh.new()
		tor.inner_radius = 3.0
		tor.outer_radius = 3.25
		tor.rings = 64
		t.mesh = tor
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = m.color
		mat.emission_enabled = true
		mat.emission = m.color
		mat.emission_energy_multiplier = 2.0
		t.material_override = mat
		t.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		t.position = m.pos + Vector3(0, 0.15, 0)
		ring_root.add_child(t)
		var l := Label3D.new()
		l.text = String(m.name)
		l.font = load("res://assets/shared/hud_display.ttf")
		l.font_size = 120
		l.pixel_size = 0.006
		l.outline_size = 18
		l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		l.modulate = m.color
		l.position = m.pos + Vector3(0, 3.4, 0)
		ring_root.add_child(l)


# ---------------------------------------------------------------------------------------------------------------------
func _read_input(dt: float) -> void:
	var left := Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT)
	var right := Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT)
	var up := Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP)
	var down := Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN)
	var key := float(right) - float(left)
	# keys wind the wheel on and let it spring back
	steer = move_toward(steer, key, dt * (3.4 if key != 0.0 else 5.5))
	var s := steer
	var gas := float(up)
	var brake := float(down)
	var hand := float(Input.is_physical_key_pressed(KEY_SPACE))
	var pad := Input.get_connected_joypads()
	var move := float(up) - float(down)
	var turn := key
	var run := Input.is_physical_key_pressed(KEY_SHIFT)
	if not pad.is_empty():
		var ax := Input.get_joy_axis(pad[0], JOY_AXIS_LEFT_X)
		var ay := Input.get_joy_axis(pad[0], JOY_AXIS_LEFT_Y)
		if absf(ax) > 0.08:
			s = signf(ax) * pow(absf(ax), 1.4)
			turn = ax
		if absf(ay) > 0.15:
			move = -ay
		gas = maxf(gas, Input.get_joy_axis(pad[0], JOY_AXIS_TRIGGER_RIGHT))
		brake = maxf(brake, Input.get_joy_axis(pad[0], JOY_AXIS_TRIGGER_LEFT))
		hand = maxf(hand, float(Input.is_joy_button_pressed(pad[0], JOY_BUTTON_A)))
		run = run or Input.is_joy_button_pressed(pad[0], JOY_BUTTON_X)
	if not touch.is_empty():
		if absf(touch.steer) > 0.01:
			s = touch.steer
			turn = touch.steer
		gas = maxf(gas, touch.gas)
		brake = maxf(brake, touch.brake)
		hand = maxf(hand, touch.hand)
		move = clampf(move + touch.gas - touch.brake, -1, 1)
		run = run or touch.hand > 0.0
	core.set_drive_input(s, gas, brake, hand)
	core.set_walk_input(turn, move, run)


func _unhandled_input(e: InputEvent) -> void:
	if menu.visible:
		return
	if e is InputEventKey and e.pressed and not e.echo:
		match e.physical_keycode:
			KEY_C: core.next_camera()
			KEY_R: core.recover()
			KEY_E, KEY_F, KEY_ENTER: act()
			KEY_Q: core.shift(-1)
			KEY_X: core.shift(1)
			KEY_ESCAPE, KEY_P: menu.show_pause()
	elif e is InputEventJoypadButton and e.pressed:
		match e.button_index:
			JOY_BUTTON_Y: core.next_camera()
			JOY_BUTTON_BACK: core.recover()
			JOY_BUTTON_X: act()
			JOY_BUTTON_START: menu.show_pause()


func act() -> void:
	if state.get("state", "") == "countdown":
		core.skip_intro()
		return
	if state.get("state", "") == "finished":
		menu.show_result(core.standings(), state)
		return
	var a: int = state.get("action", 0)
	if a == 1:
		menu.show_kiosk()
	elif a >= 10:
		match a - 10:
			0: play("race", _stage_of(1), tod)
			1: play("race", _stage_of(2), 0)
			2: play("drift", _stage_of(3), 0)
			3: menu.show_stages()
	else:
		core.interact()


func _process(dt: float) -> void:
	if args.has("shot"):
		return
	if not menu.visible:
		_read_input(dt)
	step(dt)


func step(dt: float) -> void:
	if not paused:
		core.tick(dt)
	state = core.hud()
	cam.global_transform = core.camera_transform()
	cam.fov = core.camera_fov()
	if title_t >= 0.0:
		title_t += dt
		var at: Vector3 = core.car_transform().origin
		var a := 0.55 + 0.25 * sin(title_t * 0.12)
		var f: Vector3 = core.car_transform().basis.z
		cam.look_at_from_position(at + f.rotated(Vector3.UP, a) * 5.6 + Vector3(0, 0.55, 0), at + f.rotated(Vector3.UP, a - PI * 0.5) * 1.5 + Vector3(0, 0.35, 0))
		cam.fov = 42.0
	mats.grass.set_shader_parameter("eye", cam.global_position)
	hud.feed(state)
	var xf := core.car_transform()
	for i in 2:
		heads[i].global_transform = xf * Transform3D(Basis.from_euler(Vector3(-0.035, PI, 0)), Vector3(0.58 * (i * 2 - 1), 0.1, 2.12))
	tails.global_position = xf * Vector3(0, 0.25, -2.35)
	tails.light_energy = 0.15 + 0.7 * float(state.brake)
	flame_light.global_position = xf * Vector3(0.3, -0.1, -2.4)
	flame_light.light_energy = 9.0 * float(state.flame)
	flame_light.visible = state.flame > 0.02
	lamp_timer -= dt
	if lamp_timer <= 0.0:
		lamp_timer = 0.25
		_place_lamps()
	_update_dust()
	weather.global_position = cam.global_position + Vector3(0, 11, 0) + core.car_velocity() * 0.35


func _update_dust() -> void:
	var ws := core.wheels()
	var col: Color = core.theme().dust
	for i in dust.size():
		var on := i < ws.size() and not paused
		var d := 0.0
		var s := 0.0
		if on:
			var w: Dictionary = ws[i]
			if w.contact:
				var sp := clampf(w.speed / 28.0, 0.0, 1.0)
				d = w.loose * (sp * (0.35 if i % 4 < 2 else 0.8) + w.skid * 0.6) if w.speed > 4.0 else 0.0
				s = (1.0 - w.loose) * smoothstep(0.35, 0.9, w.skid) * clampf(w.speed / 7.0, 0.0, 1.0)
			dust[i].global_position = w.pos + Vector3(0, 0.12, 0)
			smoke[i].global_position = w.pos + Vector3(0, 0.12, 0)
			dust[i].draw_pass_1.material.albedo_color = Color(col.r, col.g, col.b, 0.34)
		dust[i].emitting = d > 0.05
		dust[i].amount_ratio = clampf(d, 0.05, 1.0)
		smoke[i].emitting = s > 0.05
		smoke[i].amount_ratio = clampf(s, 0.05, 1.0)
