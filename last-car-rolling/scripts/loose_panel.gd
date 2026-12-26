class_name LoosePanel
extends Node3D
## A hood, trunk lid or bumper that has torn off: sails, bounces, slides, stays.

const KEEP := 26

static var _all: Array[LoosePanel] = []

var _v := Vector3.ZERO
var _spin := Vector3.ZERO
var _age := 0.0


## Takes the car's own panel, frozen in whatever shape it was bent into.
func launch(panel: MeshInstance3D, car: Transform3D, centre: Vector3, v: Vector3) -> void:
	var held := car * panel.transform
	for i in panel.mesh.get_surface_count():
		panel.set_surface_override_material(i, panel.get_surface_override_material(i).duplicate())
	panel.get_parent().remove_child(panel)
	add_child(panel)
	panel.transform = Transform3D(Basis(), -centre)
	global_transform = Transform3D(held.basis, held * centre)
	_v = v * randf_range(0.70, 0.92) + car.basis.y * randf_range(3.0, 6.5) + car.basis.x * randf_range(-2.5, 2.5)
	_spin = Vector3(randf_range(-9, 9), randf_range(-5, 5), randf_range(-6, 6))
	_all.append(self)
	while _all.size() > KEEP:
		_all.pop_front().queue_free()


func _exit_tree() -> void:
	_all.erase(self)


func _physics_process(dt: float) -> void:
	_age += dt
	_v.y -= 9.81 * dt
	_v -= _v * minf(0.35 * dt, 1.0) # sheet metal catches the air
	position += _v * dt
	if _spin.length() > 0.01:
		global_basis = Basis(_spin.normalized(), _spin.length() * dt) * global_basis
	var g := Track.ground_at(position) + 0.10
	if position.y < g:
		position.y = g
		var hard := -_v.y
		_v.y = hard * 0.32 if hard > 1.2 else 0.0
		_v.x -= _v.x * minf(2.4 * dt + 0.06, 1.0)
		_v.z -= _v.z * minf(2.4 * dt + 0.06, 1.0)
		_spin *= 0.80
		# settle flat
		var up := global_basis.y * signf(global_basis.y.y if absf(global_basis.y.y) > 0.01 else 1.0)
		var tip := up.cross(Vector3.UP)
		if tip.length() > 0.02:
			global_basis = Basis(tip.normalized(), minf(tip.length() * 7.0 * dt, 0.5)) * global_basis
		elif _v.length() < 0.2 and _age > 2.0:
			set_physics_process(false)
	var sd := Track.project(position)
	if absf(sd.y) > Track.HALF_WIDTH - 0.5 and position.y < g + 1.4:
		var n := Track.outward(sd.x) * signf(sd.y)
		if _v.dot(n) > 0.0:
			_v -= n * _v.dot(n) * 1.4
