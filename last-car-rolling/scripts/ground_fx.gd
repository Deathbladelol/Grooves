class_name GroundFx
extends Node3D
## Everything the tyres throw up. Cars report each wheel; this decides what flies.

const FAR := 75.0

var clods := Spray.new()          ## mud lumps and water drops: small, sharp, ballistic
var mist := Spray.new()           ## spray, dust and tyre smoke: big and soft
var eye := Vector3.ZERO
var _mm: Array[MultiMesh] = []


func _ready() -> void:
	var caps := [900, 420] if Game.high else [560, 170]
	for i in 2:
		var s: Spray = [clods, mist][i]
		s.set_cap(caps[i])
		var q := QuadMesh.new()
		q.size = Vector2.ONE
		var m := ShaderMaterial.new()
		m.shader = load("res://shaders/%s.gdshader" % ["clod", "mist"][i])
		m.set_shader_parameter("puff", load("res://assets/textures/puff.png"))
		q.material = m
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		mm.mesh = q
		mm.instance_count = caps[i]
		mm.visible_instance_count = 0
		mm.custom_aabb = AABB(Vector3(-400, -20, -400), Vector3(800, 120, 800))
		var mi := MultiMeshInstance3D.new()
		mi.multimesh = mm
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)
		_mm.append(mm)


func show_frame(dt: float, cam: Vector3) -> void:
	eye = cam
	for i in 2:
		var s: Spray = [clods, mist][i]
		s.step(dt)
		var n := s.count()
		if n > 0:
			_mm[i].buffer = s.buffer(cam)
		_mm[i].visible_instance_count = n


## p: where the tyre meets the ground. v: how the car is moving. fwd/side: car axes, side pointing away from the car.
## spin: how much faster the tread turns than the road passes. slip: sideways slide.
func wheel(p: Vector3, v: Vector3, fwd: Vector3, side: Vector3, water: float, loose: float, spin: float, slip: float) -> void:
	var gap := p.distance_squared_to(eye)
	if gap > FAR * FAR:
		return
	var share := 1.0 if gap < 900.0 else 0.4 # fewer for cars far away
	var fast := v.length()
	if water > 0.35:
		var push := clampf(fast / 22.0, 0.0, 1.4)
		if push > 0.12:
			clods.emit_bits(_n(3.2 * push * share), p + side * 0.12, v * 0.45 + side * (2.5 + 4.0 * push) + Vector3.UP * (1.6 + 3.2 * push), 1.5, Vector4(0.035, 0.0, 0.8, 0.02), Vector2(0.5, 9.8), Color(0.74, 0.72, 0.68, 0.85))
			mist.emit_bits(_n(1.0 * push * share), p + side * 0.2, v * 0.55 + side * (1.5 + 2.4 * push) + Vector3.UP * (0.8 + 1.8 * push), 0.7, Vector4(0.35, 2.4, 0.55, 0.0), Vector2(1.6, 2.5), Color(0.66, 0.62, 0.56, 0.42))
	elif loose > 0.2 and Game.arena == 1:
		var throw := clampf(absf(spin) * 0.085 + fast * 0.016 + slip * 0.05, 0.0, 1.8) * loose
		if throw > 0.08:
			var back := -fwd * (absf(spin) * 0.55 + 1.0)
			clods.emit_bits(_n(7.0 * throw * share), p - fwd * 0.25, v * 0.62 + back + side * 0.6 + Vector3.UP * (2.4 + 3.4 * minf(throw, 1.2)), 1.5 + slip * 0.06, Vector4(0.042, 0.0, 1.1, 0.005), Vector2(0.25, 9.8), Color(0.062, 0.028, 0.015, 1.0))
			mist.emit_bits(_n(0.75 * throw * share), p - fwd * 0.3, v * 0.4 + back * 0.4 + Vector3.UP * 0.9, 0.5, Vector4(0.30, 1.7, 0.8, 0.0), Vector2(1.5, 0.8), Color(0.15, 0.080, 0.048, 0.5))
	elif loose > 0.12 and fast > 8.0:
		mist.emit_bits(_n((0.25 + slip * 0.06) * loose * share), p, v * 0.25 + Vector3.UP * 0.7, 0.6, Vector4(0.35, 2.2, 1.1, 0.0), Vector2(1.4, -0.2), Color(0.62, 0.50, 0.38, 0.26))
	if Game.arena == 0 and (slip > 4.5 or absf(spin) > 5.0):
		mist.emit_bits(_n(clampf(slip * 0.05 + absf(spin) * 0.03, 0.0, 0.8) * share), p, v * 0.3 + Vector3.UP * 0.8, 0.5, Vector4(0.35, 2.6, 1.3, 0.0), Vector2(1.3, -0.5), Color(0.80, 0.76, 0.72, 0.30))


## A wheel dropping into a puddle at speed: a sheet of water out to the side.
func splash(p: Vector3, v: Vector3, side: Vector3) -> void:
	if p.distance_squared_to(eye) > FAR * FAR:
		return
	var k := clampf(v.length() / 24.0, 0.2, 1.5)
	clods.emit_bits(int(26 * k), p, v * 0.5 + side * (3.5 + 3.5 * k) + Vector3.UP * (3.0 + 3.6 * k), 2.2, Vector4(0.042, 0.0, 1.0, 0.024), Vector2(0.4, 9.8), Color(0.80, 0.78, 0.74, 0.9))
	mist.emit_bits(int(9 * k), p, v * 0.55 + side * (2.2 + 2.6 * k) + Vector3.UP * (2.0 + 2.6 * k), 1.0, Vector4(0.4, 3.4, 0.75, 0.0), Vector2(1.3, 4.0), Color(0.70, 0.67, 0.61, 0.50))


static func _n(x: float) -> int:
	return int(x) + (1 if randf() < x - floorf(x) else 0)
