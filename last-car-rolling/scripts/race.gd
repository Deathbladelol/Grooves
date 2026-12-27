extends Node3D
## Builds the world, steps the solver, runs the race and keeps score.
## With Game.in_menu the same scene plays itself behind the title screen.
## Dev flags (after `--`): --auto (AI drives you, prints results, quits)
##   --ram=SEC (throw the player at the wall) --strength=N
##   --shots=DIR --shot-times=2,8,20  --seed=N --laps=N --beams --menu

const POINTS_PER_PLACE := 10
const POINTS_PER_WRECK := 25
const NAMES := ["Dale Rustbolt", "Mama Diesel", "Crash Pruitt", "Lug Nutley", "Tammy Torque", "Bubba Voltz",
	"Skid Marlowe", "Wanda Wrench", "Hank Overheat", "Slick Vickers", "Junior Payne", "Dot Matrix", "Earl Gasket", "Peg Pistons", "Rusty Hinges"]

enum State { COUNTDOWN, RACING, FINISHED }

var soft: SoftCars
var state := State.COUNTDOWN
var cars: Array[Car] = []
var ais: Array[DriverAI] = []
var player: Car
var laps := 5
var countdown := 4.0
var time := 0.0
var final_order: Array[Car] = []
var slowmo := 1.0
var show_beams := false

var soft_scale := 1.0
var _slow_left := 0.0
var _track: Track
var _cam: Camera3D
var _cam_mode := 0
var _cam_pos := Vector3.ZERO
var _cam_dir := Vector3.FORWARD
var _cam_y := 0.0
var _cam_lift := 0.0
var _shake := 0.0
var _hud: Hud
var _post: ShaderMaterial
var _beams: ImmediateMesh
var _sparks: Array[CPUParticles3D] = []
var _shards: Array[CPUParticles3D] = []
var _fx_i := 0
var _pair_cool := {}
var _wall_cool := {}
var _crash: Array[AudioStreamPlayer3D] = []
var _beep: AudioStreamPlayer
var _scrape: AudioStreamPlayer3D
var _rub := 0.0
var _knocked := -1.0
var _ground: GroundFx
var _look := 0.0
var _view: Array = []
var _last_take := -1
var _last_beep := 9
var _steer := 0.0
var _auto := false
var _shots := ""
var _shot_times: Array = [2.0, 8.0, 16.0, 30.0]
var _shot_i := 0
var _ram := -1.0
var _ram_v := 34.0
var _digital := false
var _closeup := false
var _bare := false


func _ready() -> void:
	randomize()
	laps = Game.laps
	for a in OS.get_cmdline_user_args():
		var v := a.get_slice("=", 1)
		match a.get_slice("=", 0):
			"--auto":
				_auto = true
				Game.in_menu = false
			"--menu":
				Game.in_menu = true
				_auto = false
			"--beams":
				show_beams = true
			"--ram-speed":
				_ram_v = float(v)
			"--nohud":
				_bare = true
			"--screen":
				Menu.screen = v
			"--closeup":
				_closeup = true
			"--arena":
				Game.arena = int(v)
			"--low":
				Game.high = false
			"--digital":
				_digital = true
			"--field":
				Game.field_size = int(v)
			"--shots":
				_shots = v
			"--shot-times":
				_shot_times = Array(v.split(",")).map(func(x: String) -> float: return float(x))
			"--strength":
				soft_scale = float(v)
			"--ram":
				_ram = float(v)
			"--seed":
				seed(int(v))
			"--laps":
				laps = int(v)
	get_viewport().scaling_3d_scale = 1.0 if Game.high else 0.75
	_setup_input()
	soft = SoftCars.new()
	soft.set_strength(Game.STRENGTHS[Game.strength_i][1] * soft_scale)
	soft.set_body(Game.STRENGTHS[Game.strength_i][2], Game.STRENGTHS[Game.strength_i][3])
	_track = Track.create(soft)
	_ground = GroundFx.new()
	add_child(_ground)
	_environment()
	add_child(_track)
	_spawn()
	for i in 10:
		_sparks.append(Fx.sparks())
		_shards.append(Fx.shards())
		add_child(_sparks[i])
		add_child(_shards[i])
		var a := AudioStreamPlayer3D.new()
		a.unit_size = 16.0
		a.max_distance = 220.0
		a.bus = "Crash"
		a.attenuation_filter_cutoff_hz = 9000.0
		add_child(a)
		_crash.append(a)
	_beep = AudioStreamPlayer.new()
	_beep.volume_db = -8.0
	_beep.bus = "UI"
	_scrape = Fx.loop3d("scrape", -80.0, 11.0)
	_scrape.bus = "Crash"
	add_child(_scrape)
	add_child(_beep)
	add_child(Fx.loop2d("crowd", -22.0))
	_beams = ImmediateMesh.new()
	var bm := MeshInstance3D.new()
	bm.mesh = _beams
	bm.name = "Beams"
	bm.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(bm)
	for c in cars:
		c.body.visible = not show_beams
	_cam = Camera3D.new()
	_cam.far = 1500.0
	_cam.near = 0.1
	add_child(_cam)
	_cam_dir = player.forward()
	_cam_y = player.pos().y
	var layer := CanvasLayer.new()
	layer.layer = 0
	add_child(layer)
	var rect := ColorRect.new()
	rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_post = ShaderMaterial.new()
	_post.shader = load("res://shaders/post.gdshader")
	_post.set_shader_parameter("taps", 8 if Game.high else 4)
	rect.material = _post
	layer.add_child(rect)
	_hud = Hud.new()
	_hud.race = self
	add_child(_hud)
	_hud.visible = not _bare
	if not Game.in_menu:
		var pad := TouchPad.new()
		pad.race = self
		_hud.add_child(pad)
	if _auto:
		countdown = 0.5
	if not Game.in_menu:
		player.crank()


func _exit_tree() -> void:
	Track.soft = null # statics outlive the native library otherwise


func _setup_input() -> void:
	var keys := {
		"gas": [KEY_W, KEY_UP], "brake": [KEY_S, KEY_DOWN], "left": [KEY_A, KEY_LEFT], "right": [KEY_D, KEY_RIGHT],
		"slam": [KEY_SPACE], "unstick": [KEY_R], "camera": [KEY_C], "beams": [KEY_B], "pause": [KEY_ESCAPE, KEY_P], "again": [KEY_ENTER],
	}
	var buttons := {"slam": JOY_BUTTON_A, "unstick": JOY_BUTTON_Y, "camera": JOY_BUTTON_RIGHT_SHOULDER, "beams": JOY_BUTTON_LEFT_SHOULDER, "pause": JOY_BUTTON_START, "again": JOY_BUTTON_X,
		"left": JOY_BUTTON_DPAD_LEFT, "right": JOY_BUTTON_DPAD_RIGHT}
	var axes := {"gas": [JOY_AXIS_TRIGGER_RIGHT, 1.0], "brake": [JOY_AXIS_TRIGGER_LEFT, 1.0], "left": [JOY_AXIS_LEFT_X, -1.0], "right": [JOY_AXIS_LEFT_X, 1.0]}
	for action: String in keys:
		if InputMap.has_action(action):
			continue
		InputMap.add_action(action, 0.12)
		for k: Key in keys[action]:
			var e := InputEventKey.new()
			e.physical_keycode = k
			InputMap.action_add_event(action, e)
		if buttons.has(action):
			var e := InputEventJoypadButton.new()
			e.button_index = buttons[action]
			e.device = -1
			InputMap.action_add_event(action, e)
		if axes.has(action):
			var e := InputEventJoypadMotion.new()
			e.axis = axes[action][0]
			e.axis_value = axes[action][1]
			e.device = -1
			InputMap.action_add_event(action, e)


func _environment() -> void:
	var e := _track.environment()
	var pano := PanoramaSkyMaterial.new()
	pano.panorama = Game.sky(e.sky)
	pano.energy_multiplier = e.sky_energy
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = Sky.new()
	env.sky.sky_material = pano
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = e.ambient
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = e.exposure
	env.tonemap_white = 5.0
	env.glow_enabled = true
	env.glow_intensity = 0.55
	env.glow_bloom = 0.04
	env.glow_hdr_threshold = 1.3
	env.ssao_enabled = Game.high
	env.ssil_enabled = Game.high
	env.ssr_enabled = Game.high
	env.ssr_max_steps = 48
	env.ssr_fade_out = 3.0
	env.ssao_radius = 1.4
	env.ssao_intensity = 2.2
	env.fog_enabled = true
	env.fog_light_color = e.fog
	env.fog_density = e.fog_density
	env.fog_sky_affect = 0.0
	env.fog_sun_scatter = 0.25
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	sun.light_color = e.sun
	sun.light_energy = e.sun_energy
	sun.shadow_enabled = true
	if not Game.high:
		sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance = 170.0 if Game.high else 60.0
	sun.shadow_blur = 1.2
	add_child(sun)
	sun.look_at_from_position(e.sun_dir, Vector3.ZERO)


func _spawn() -> void:
	var n := 5 if Game.in_menu else Game.field_size
	var names := NAMES.duplicate()
	names.shuffle()
	for i in n:
		var c := Car.new()
		c.is_player = i == 0
		c.driver = "YOU" if i == 0 else names[i - 1]
		c.livery = Game.livery if i == 0 else (Game.livery + i) % Game.LIVERIES.size()
		c.field = cars
		c.ground = _ground
		add_child(c)
		# You start at the back: the whole field is in front of you.
		var slot := n - 1 if i == 0 else i - 1
		if Game.in_menu:
			slot = i # on the title screen you are on pole
		c.setup(soft, Track.pose(-9.0 - floorf(slot / 2.0) * 9.0, -4.2 if slot % 2 == 0 else 1.2, 0.03))
		c.wrecked.connect(_on_wrecked)
		c.noise.connect(_on_noise)
		cars.append(c)
		if i == 0:
			player = c
		if (i > 0 or _auto) and not Game.in_menu:
			var ai := DriverAI.new(c, randf_range(0.15, 0.95), 1.0)
			ai.corner_speed = _track.corner_speed() * randf_range(0.93, 1.03)
			ais.append(ai)
		var fair := 1.0 if i == 0 and not _auto else randf_range(0.90, 0.985)
		soft.set_tuning(c.id, fair * (0.74 if Game.arena == 1 else 1.0), 1.0)


# --- Tick -------------------------------------------------------------------

func _physics_process(dt: float) -> void:
	_slow_left -= dt
	slowmo = move_toward(slowmo, 0.22 if _slow_left > 0.0 else 1.0, dt * 4.0)
	var sdt := dt * slowmo
	match state:
		State.COUNTDOWN:
			if Game.in_menu:
				time += dt
				countdown = 9.0
			countdown -= dt
			for q in cars: # everyone blips the throttle on the grid
				if q != player or _auto:
					q.rev = maxf(0.0, sin(Time.get_ticks_msec() * 0.001 * (2.0 + q.id % 3) + q.id * 1.7)) if countdown < 2.6 else 0.0
			if not _auto:
				player.rev = maxf(0.0, Input.get_axis("brake", "gas"))
			var c := ceili(countdown)
			if c != _last_beep and c >= 1 and c <= 3:
				_play_beep("beep")
			_last_beep = c
			if countdown <= 0.0:
				state = State.RACING
				for q in cars:
					q.live = true
				_play_beep("go")
				_hud.announce("GREEN FLAG!", Color(0.35, 1.0, 0.45))
		State.RACING:
			time += sdt
			if not _auto and not Game.in_menu:
				_player_input(dt)
			var running := 1 if cars.size() == 1 else 0 # solo practice
			for q in cars:
				running += 0 if q.is_wreck else 1
			if running <= 1 or standings()[0].progress >= laps * Track.LENGTH:
				_finish()
	if _ram > 0.0 and time > _ram: # test hook: throw the player at the wall
		_ram = -1.0
		soft.kick(player.id, Track.outward(player.track_s) * _ram_v - player.velocity * 0.4)
	for ai in ais:
		ai.tick(sdt)
		if _digital and ai.car == player: # drive with on/off keys like a person would
			_key_steer(signf(player.steer) if absf(player.steer) > 0.25 else 0.0, dt)
	for c in cars:
		c.push_inputs()
	soft.step(sdt)
	_rub = 0.0
	_read_hits()
	_scrape.volume_db = lerpf(_scrape.volume_db, linear_to_db(clampf(_rub, 0.0001, 1.0)) - 2.0, 1.0 - exp((-22.0 if _rub > 0.02 else -7.0) * dt))
	for c in cars:
		c.pull(sdt, _track)
	_track.after_step(self)
	if show_beams:
		_draw_beams()


func _player_input(dt: float) -> void:
	player.throttle = Input.get_axis("brake", "gas")
	if TouchPad.wanted() and not Input.is_action_pressed("brake") and not Input.is_action_pressed("gas"):
		player.throttle = 1.0
	_key_steer(Input.get_axis("right", "left"), dt)
	if Input.is_action_just_pressed("slam") and player.try_slam():
		_play_beep("slam")
		App.rumble(0.5, 0.7, 0.35)
	if Input.is_action_just_pressed("unstick") and player.speed() < 8.0:
		player.request_reset()


func _key_steer(want: float, dt: float) -> void:
	_steer = move_toward(_steer, want, dt * (6.0 if absf(want) < absf(_steer) or want * _steer < 0.0 else 3.6))
	player.steer = _steer


func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("beams"):
		show_beams = not show_beams
		for c in cars:
			c.body.visible = not show_beams
		_beams.clear_surfaces()
	elif e.is_action_pressed("camera"):
		_cam_mode = (_cam_mode + 1) % 3
	elif e.is_action_pressed("again") and not Game.in_menu and (state == State.FINISHED or player.is_wreck):
		restart()
	elif e.is_action_pressed("pause") and not Game.in_menu and state != State.FINISHED:
		_hud.toggle_pause()


func restart(menu := false) -> void:
	Game.in_menu = menu
	get_tree().paused = false
	get_tree().reload_current_scene()


# --- Crashes ----------------------------------------------------------------

func _read_hits() -> void:
	var h := soft.get_hits()
	for i in range(0, h.size(), 6):
		var a := cars[int(h[i])]
		var b := cars[int(h[i + 1])]
		var dv := h[i + 2] / 1400.0          # speed change this tick, m/s
		var p := Vector3(h[i + 3], h[i + 4], h[i + 5])
		_grind(p, dv, (a.velocity - b.velocity).length())
		if dv < 0.12:
			continue
		# Whoever was travelling harder into the other one did it.
		var ab := (b.pos() - a.pos()).normalized()
		var push_a := a.velocity.dot(ab)
		var push_b := -b.velocity.dot(ab)
		if dv > 0.3 and a.live:
			if push_a > push_b and not a.is_wreck:
				b.hit_by(a)
			elif push_b > push_a and not b.is_wreck:
				a.hit_by(b)
		_impact(p, dv, a.id * 100 + b.id, _pair_cool, a == player or b == player)
	for c in cars:
		var dv := c.damage[8] / 1400.0 if c.damage.size() > 8 else 0.0
		if dv > 0.01:
			_grind(Vector3(c.damage[9], c.damage[10], c.damage[11]), dv, c.speed())
		if dv > 0.12 and not (c.is_wreck and c.speed() < 2.0):
			_impact(Vector3(c.damage[9], c.damage[10], c.damage[11]), dv, c.id, _wall_cool, c == player)


func _impact(p: Vector3, dv: float, key: int, cool: Dictionary, mine: bool) -> void:
	if mine:
		_shake = minf(1.0, _shake + dv * 0.10)
		if dv > 0.25:
			_hud.hurt = minf(1.0, _hud.hurt + dv * 0.35)
			App.rumble(dv * 0.5, dv * 0.45, 0.10 + minf(dv, 2.0) * 0.12)
	var peak: float = cool.get(key, [-1.0, 0.0])[1]
	if time - cool.get(key, [-1.0, 0.0])[0] < 0.22 and dv < peak * 1.6:
		return
	cool[key] = [time, dv]
	var i := _fx_i
	_fx_i = (_fx_i + 1) % _sparks.size()
	_sparks[i].global_position = p
	_sparks[i].restart()
	if dv > 0.6:
		_shards[i].global_position = p
		_shards[i].color = [Color(0.1, 0.1, 0.1), Color(0.75, 0.75, 0.78), Color(0.8, 0.4, 0.05)].pick_random()
		_shards[i].restart()
	var a := _crash[i]
	var tier := "big" if dv > 1.5 else "mid" if dv > 0.45 else "small"
	var db: float = {"small": remap(dv, 0.12, 0.45, -17.0, -7.0), "mid": remap(dv, 0.45, 1.5, -8.0, 0.0), "big": minf(remap(dv, 1.5, 4.0, -1.0, 4.0), 4.0)}[tier]
	_play_at(p, "hit_" + tier, 4, db)


## Metal dragging along metal or concrete: one loop, moved to whatever is loudest.
func _grind(p: Vector3, dv: float, slide: float) -> void:
	var near := clampf(1.0 - p.distance_to(player.pos()) / 45.0, 0.0, 1.0)
	var k := clampf(dv * 5.0, 0.0, 1.0) * clampf(slide / 22.0, 0.0, 1.0) * near
	if k > _rub:
		_rub = k
		_scrape.global_position = p
		_scrape.pitch_scale = 0.75 + clampf(slide / 40.0, 0.0, 1.0) * 0.4


func _play_at(p: Vector3, take: String, takes: int, db: float) -> void:
	var n := randi() % takes
	if n == _last_take: # never the same recording twice running
		n = (n + 1) % takes
	_last_take = n
	var a := _crash[_fx_i]
	a.stream = load("res://assets/audio/%s_%d.wav" % [take, n])
	a.volume_db = db
	a.pitch_scale = randf_range(0.92, 1.07) * lerpf(0.82, 1.0, slowmo)
	a.global_position = p
	a.play()


## Tyres and barrels that just got hit.
func prop_knocks(list: PackedVector4Array) -> void:
	var loud := -1
	for i in list.size():
		if loud < 0 or list[i].w > list[loud].w:
			loud = i
	if loud < 0 or list[loud].w < 1.5 or time - _knocked < 0.09:
		return
	var p := Vector3(list[loud].x, list[loud].y, list[loud].z)
	if p.distance_to(player.pos()) > 60.0:
		return
	_knocked = time
	_fx_i = (_fx_i + 1) % _sparks.size()
	_play_at(p, "barrel" if randf() < 0.5 else "tyre", 3, clampf(linear_to_db(list[loud].w / 16.0), -16.0, 0.0))


func _on_noise(at: Vector3, kind: String) -> void:
	_fx_i = (_fx_i + 1) % _sparks.size()
	if kind == "splash":
		if at.distance_to(player.pos()) < 60.0:
			_play_at(at, "splash", 4, -5.0)
		return
	_shards[_fx_i].global_position = at
	_shards[_fx_i].color = Color(0.55, 0.65, 0.68) if kind == "glass" else Color(0.12, 0.12, 0.12)
	_shards[_fx_i].restart()
	_play_at(at, kind, 3 if kind == "glass" else 2, -3.0)


func _on_wrecked(c: Car, by: Car) -> void:
	if state != State.RACING:
		return
	if not Game.in_menu:
		if c == player:
			_hud.announce("WRECKED - " + c.why.to_upper(), Color(1, 0.32, 0.2), 99.0)
			_slow_left = 2.4
		elif by == player:
			_hud.announce("YOU WRECKED %s   +%d" % [c.driver.to_upper(), POINTS_PER_WRECK], Color(1.0, 0.82, 0.1))
			_slow_left = 0.9
		_hud.feed("%s wrecked %s" % [by.driver, c.driver] if by else "%s: %s" % [c.driver, c.why])
	if _auto:
		print("  %.1fs %s out (%s), by %s" % [time, c.driver, c.why, by.driver if by else "-"])


## Running cars first, then wrecks, each by distance covered.
func standings() -> Array[Car]:
	if state == State.FINISHED:
		return final_order
	var o := cars.duplicate()
	o.sort_custom(func(a: Car, b: Car) -> bool:
		if a.is_wreck != b.is_wreck:
			return b.is_wreck
		return a.progress > b.progress)
	return o


func score(c: Car) -> int:
	return (cars.size() - standings().find(c)) * POINTS_PER_PLACE + c.wrecks * POINTS_PER_WRECK


func _finish() -> void:
	final_order = standings()
	state = State.FINISHED
	for c in cars:
		c.live = false
	_hud.show_results()
	if _auto:
		var out := cars.filter(func(c: Car) -> bool: return c.is_wreck).size()
		print("you: engine %.2f sides %.2f %.2f" % [player.engine_health(), player.damage[2], player.damage[3]])
		print("FINISH t=%.1f laps=%.1f wrecks=%d winner=%s you=%d pts" % [time, final_order[0].progress / Track.LENGTH, out, final_order[0].driver, score(player)])
		if _shots != "":
			await get_tree().create_timer(1.8).timeout
			await _save_shot()
		get_tree().quit()


# --- Picture ----------------------------------------------------------------

func _process(dt: float) -> void:
	for c in cars: # cars first, then the camera that follows them
		c.present()
	if _shots != "": # screenshots: only draw near the moments we keep
		var near := false
		for t: float in _shot_times:
			near = near or time - t > -0.2 and time - t < 0.05
		# (render_loop_enabled = false does not help here: on Vulkan it stalls)
		get_viewport().disable_3d = not near and state != State.FINISHED
		_hud.visible = not _bare and (near or state == State.FINISHED)
	_post.set_shader_parameter("blur", 0.0 if get_tree().paused or _closeup else clampf(player.speed() / 42.0 - 0.35, 0.0, 1.0) * 0.085 + (0.08 if player.slam_left > 0.0 else 0.0))
	_post.set_shader_parameter("hurt", _hud.hurt * 0.6)
	if Game.in_menu:
		_menu_camera(dt)
	else:
		_chase_camera(dt)
	if not get_tree().paused:
		_ground.show_frame(dt * slowmo, _cam.global_position)
	if _shots != "" and _shot_i < _shot_times.size() and time >= _shot_times[_shot_i]:
		_save_shot()
		if _shot_i >= _shot_times.size() and (Game.in_menu or _auto and laps > 90):
			await get_tree().create_timer(0.2).timeout
			get_tree().quit()


func _chase_camera(dt: float) -> void:
	var c := player
	var xf := c.transform
	if _closeup:
		_cam.fov = 48.0
		_cam.global_position = _keep_in(xf * Vector3(-3.1, 1.5, -5.2))
		_cam.look_at(xf * Vector3(0, 0.6, -0.4))
		return
	var f := -xf.basis.z
	if c.damage[7] < 0.4 or c.is_wreck: # rolling: follow travel, not the nose
		f = Track.tangent(c.track_s)
	f = Vector3(f.x, f.y * 0.6, f.z).normalized()
	var fast := clampf(c.speed() / 42.0, 0.0, 1.0)
	_shake = maxf(0.0, _shake - dt * 1.8)
	var jit := Vector3(randf_range(-1, 1), randf_range(-1, 1), 0) * (_shake * 0.22 + fast * 0.006 + (0.02 if c.slam_left > 0.0 else 0.0))
	if _cam_mode == 2 and not c.is_wreck:
		_cam.global_transform = Transform3D(xf.basis, xf * Vector3(0, 1.18, -0.75))
		_cam.fov = 80.0
		_cam.h_offset = jit.x * 0.3
		_cam.v_offset = jit.y * 0.3
		return
	var back := 6.0 if _cam_mode == 0 else 9.5
	var up := 1.75 if _cam_mode == 0 else 3.6
	if c.is_wreck:
		var a := time * 0.35
		f = f.rotated(Vector3.UP, a)
		back = 7.5
		up = 2.8
	# Right stick looks around the car: handy for admiring the damage.
	var stick := Vector2(Input.get_joy_axis(App.pad_id, JOY_AXIS_RIGHT_X), Input.get_joy_axis(App.pad_id, JOY_AXIS_RIGHT_Y)) if App.device == "pad" else Vector2.ZERO
	_look = lerp_angle(_look, atan2(-stick.x, -stick.y) if stick.length() > 0.35 else 0.0, 1.0 - exp(-9.0 * dt))
	# Swing round behind the car, but never lag or crowd it.
	_cam_dir = _cam_dir.slerp(f, 1.0 - exp(-7.0 * dt)).normalized() if _cam_dir.dot(f) > -0.9 else f
	_cam_y = lerpf(_cam_y, xf.origin.y, 1.0 - exp(-10.0 * dt)) if absf(_cam_y - xf.origin.y) < 6.0 else xf.origin.y
	var away := _cam_dir.rotated(Vector3.UP, _look)
	_cam_pos = xf.origin - away * (back + fast * 1.3) + Vector3.UP * up
	_cam_pos.y += _cam_y - xf.origin.y
	# Someone on your bumper? Rise up and look over them.
	var tail := 0.0
	for o in cars:
		if o != c:
			tail = maxf(tail, 1.0 - smoothstep(2.6, 5.2, o.pos().distance_to(_cam_pos)))
	_cam_lift = lerpf(_cam_lift, tail * 1.9, 1.0 - exp(-6.0 * dt))
	_cam_pos += Vector3.UP * _cam_lift + _cam_dir * _cam_lift * 0.7
	_cam_pos = _keep_in(_cam_pos)
	_cam.global_position = _cam_pos
	_cam.look_at(xf.origin + away * 3.5 + Vector3.UP * 1.05)
	_cam.h_offset = jit.x
	_cam.v_offset = jit.y
	_cam.fov = lerpf(_cam.fov, 60.0 + fast * 14.0 + (9.0 if c.slam_left > 0.0 else 0.0), 1.0 - exp(-6.0 * dt))


func _keep_in(p: Vector3) -> Vector3:
	var sd := Track.project(p)
	if absf(sd.y) > Track.HALF_WIDTH - 0.6:
		var q := Track.flat_point(sd.x, signf(sd.y) * (Track.HALF_WIDTH - 0.6))
		p = Vector3(q.x, p.y, q.z)
	p.y = maxf(p.y, Track.ground_at(p) + 0.5)
	return p


## Title screen: a slow walk around your parked car.
func _menu_camera(dt: float) -> void:
	var v: Array = _hud.menu.view(time)
	_view = v if _view.is_empty() else [lerp_angle(_view[0], v[0], 1.0 - exp(-4.0 * dt)), lerpf(_view[1], v[1], 1.0 - exp(-4.0 * dt)), lerpf(_view[2], v[2], 1.0 - exp(-4.0 * dt)), lerpf(_view[3], v[3], 1.0 - exp(-4.0 * dt))]
	var o := player.pos() + Vector3.UP * 0.6
	var dir := (player.transform.basis * Vector3(0, 0, 1)).rotated(Vector3.UP, _view[0])
	_cam.global_position = _keep_in(o + dir * _view[1] + Vector3.UP * (_view[2] - 0.35))
	_cam.look_at(o)
	_cam.h_offset = _view[3]
	_cam.fov = 46.0


## B: draw the actual simulation, node by node.
func _draw_beams() -> void:
	_beams.clear_surfaces()
	if _cam == null or cars.all(func(c: Car) -> bool: return c.pos().distance_to(_cam.global_position) > 60.0):
		return
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.vertex_color_use_as_albedo = true
	_beams.surface_begin(Mesh.PRIMITIVE_LINES, m)
	for c in cars:
		if c.pos().distance_to(_cam.global_position) > 60.0:
			continue
		var l := soft.get_beam_lines(c.id)
		var xf := soft.get_transform(c.id)
		var col := Color(0.15, 0.9, 0.55).lerp(Color(1.0, 0.35, 0.1), clampf(maxf(maxf(c.damage[0], c.damage[1]), maxf(c.damage[2], c.damage[3])), 0.0, 1.0)) if not c.is_wreck else Color(1.0, 0.3, 0.15)
		for p in l:
			_beams.surface_set_color(col)
			_beams.surface_add_vertex(xf * p)
	_beams.surface_end()


func _play_beep(n: String) -> void:
	_beep.stream = load("res://assets/audio/%s.wav" % n)
	_beep.play()


func _save_shot() -> void:
	_shot_i += 1
	var n := _shot_i
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s/g%d.png" % [_shots, n])
