class_name Fx
## Small factories for particles and looping sounds.


static func puffs(c: Color, amount: int, life: float, s0: float, s1: float, dir: Vector3, vel: float, grav: Vector3, add := false) -> CPUParticles3D:
	var p := CPUParticles3D.new()
	var q := QuadMesh.new()
	q.size = Vector2.ONE
	var m := StandardMaterial3D.new()
	m.albedo_texture = load("res://assets/textures/puff.png")
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.billboard_keep_scale = true
	m.proximity_fade_enabled = Game.high
	m.proximity_fade_distance = 0.8
	m.vertex_color_use_as_albedo = true
	if add:
		m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		m.albedo_color = Color(2.2, 2.2, 2.2)
	q.material = m
	p.mesh = q
	p.amount = amount
	p.lifetime = life
	p.direction = dir
	p.spread = 22.0
	p.gravity = grav
	p.initial_velocity_min = vel * 0.6
	p.initial_velocity_max = vel
	p.angle_min = 0.0
	p.angle_max = 360.0
	p.angular_velocity_min = -40.0
	p.angular_velocity_max = 40.0
	var cv := Curve.new()
	cv.max_value = maxf(s0, s1)
	cv.add_point(Vector2(0, s0))
	cv.add_point(Vector2(1, s1))
	p.scale_amount_curve = cv
	var g := Gradient.new()
	g.set_color(0, Color(c, 0.0))
	g.set_color(1, Color(c, 0.0))
	g.add_point(0.12, c)
	g.add_point(0.45, Color(c, c.a * 0.6))
	p.color_ramp = g
	p.emitting = false
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return p


static func sparks() -> CPUParticles3D:
	var p := CPUParticles3D.new()
	var b := BoxMesh.new()
	b.size = Vector3(0.018, 0.32, 0.018)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = Color(6.0, 2.9, 0.9)
	b.material = m
	p.mesh = b
	p.amount = 46
	p.lifetime = 0.55
	p.one_shot = true
	p.explosiveness = 0.95
	p.direction = Vector3.UP
	p.spread = 75.0
	p.gravity = Vector3(0, -14, 0)
	p.initial_velocity_min = 3.0
	p.initial_velocity_max = 13.0
	p.particle_flag_align_y = true
	p.emitting = false
	return p


static func shards() -> CPUParticles3D:
	var p := CPUParticles3D.new()
	var b := BoxMesh.new()
	b.size = Vector3(0.16, 0.012, 0.1)
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.roughness = 0.4
	m.metallic = 0.3
	b.material = m
	p.mesh = b
	p.amount = 26
	p.lifetime = 1.3
	p.one_shot = true
	p.explosiveness = 0.95
	p.direction = Vector3.UP
	p.spread = 65.0
	p.gravity = Vector3(0, -9.8, 0)
	p.initial_velocity_min = 2.0
	p.initial_velocity_max = 8.0
	p.particle_flag_rotate_y = true
	p.angular_velocity_min = -700.0
	p.angular_velocity_max = 700.0
	p.scale_amount_min = 0.4
	p.scale_amount_max = 1.6
	p.emitting = false
	return p


static func _looped(n: String) -> AudioStreamWAV:
	var s: AudioStreamWAV = load("res://assets/audio/%s.wav" % n)
	s.loop_mode = AudioStreamWAV.LOOP_FORWARD
	s.loop_begin = 0
	s.loop_end = int(s.get_length() * s.mix_rate)
	return s


static func loop3d(n: String, db: float, unit: float) -> AudioStreamPlayer3D:
	var a := AudioStreamPlayer3D.new()
	a.stream = _looped(n)
	a.volume_db = db
	a.bus = "World"
	a.unit_size = unit
	a.max_distance = 140.0
	a.autoplay = true
	return a


static func loop2d(n: String, db: float) -> AudioStreamPlayer:
	var a := AudioStreamPlayer.new()
	a.stream = _looped(n)
	a.volume_db = db
	a.bus = "World"
	a.autoplay = true
	return a
