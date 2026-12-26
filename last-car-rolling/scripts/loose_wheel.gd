class_name LooseWheel
extends MeshInstance3D
## A wheel that has left the car: bounces, rolls, falls over.

var _v := Vector3.ZERO
var _spin := 0.0
var _age := 0.0


func launch(p: Vector3, v: Vector3) -> void:
	position = p
	_v = v * randf_range(0.85, 1.25) + Vector3(randf_range(-3, 3), randf_range(3, 7), randf_range(-3, 3))
	if Vector2(_v.x, _v.z).length() > 0.5:
		basis = Basis.looking_at(Vector3(_v.x, 0, _v.z))
	_spin = v.length() / 0.34


func _physics_process(dt: float) -> void:
	_age += dt
	if _v.length() < 0.3 and _age > 3.0:
		set_physics_process(false)
		return
	_v.y -= 9.81 * dt
	position += _v * dt
	var g := Track.ground_at(position) + 0.33
	if position.y < g:
		position.y = g
		_v.y = absf(_v.y) * 0.52 if _v.y < -1.0 else 0.0
		_v.x *= 1.0 - 0.35 * dt
		_v.z *= 1.0 - 0.35 * dt
	var sd := Track.project(position)
	if absf(sd.y) > Track.HALF_WIDTH - 0.4 and position.y < g + 1.0:
		var n := Track.outward(sd.x) * signf(sd.y)
		if _v.dot(n) > 0.0:
			_v -= n * _v.dot(n) * 1.6
	_spin = Vector2(_v.x, _v.z).length() / 0.34
	rotate_object_local(Vector3.RIGHT, -_spin * dt)
