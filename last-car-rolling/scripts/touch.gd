class_name TouchPad
extends Control
## On-screen controls for phones. Gas is automatic; you steer, brake and slam.
## Presses are fed into the normal input actions, so nothing else needs to know.

const FONT := preload("res://assets/fonts/Anton-Regular.ttf")

var race: Node3D
var _fingers := {}      ## finger index -> action
var _held := {}         ## action -> true


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


static func wanted() -> bool:
	return App.touching()


## action -> [centre, radius, label]
func _pads() -> Dictionary:
	var w := size.x
	var h := size.y
	var p := {
		"left": [Vector2(112, h - 118), 84.0, "<"],
		"right": [Vector2(300, h - 118), 84.0, ">"],
		"slam": [Vector2(w - 118, h - 128), 92.0, "SLAM"],
		"brake": [Vector2(w - 300, h - 104), 70.0, "BRAKE"],
		"unstick": [Vector2(w - 58, h - 268), 40.0, "FLIP"],
		"camera": [Vector2(w * 0.5 - 104, 44), 34.0, "CAM"],
		"beams": [Vector2(w * 0.5, 44), 34.0, "BODY"],
		"pause": [Vector2(w * 0.5 + 104, 44), 34.0, "II"],
	}
	if race.player.is_wreck:
		return {"again": [Vector2(w * 0.5, h * 0.55), 92.0, "AGAIN"], "pause": p.pause}
	return p


func _input(e: InputEvent) -> void:
	if get_tree().paused or race.state == 2 or not wanted():
		_release_all()
		return
	if e is InputEventScreenTouch:
		if e.pressed:
			_assign(e.index, e.position)
		else:
			_fingers.erase(e.index)
		_sync()
	elif e is InputEventScreenDrag:
		# sliding a thumb from left to right should steer the other way
		if _fingers.get(e.index, "") in ["left", "right", ""]:
			_assign(e.index, e.position)
			_sync()


func _assign(finger: int, at: Vector2) -> void:
	var best := ""
	var best_d := INF
	var pads := _pads()
	for a: String in pads:
		var d: float = at.distance_to(pads[a][0]) - pads[a][1]
		if d < 26.0 and d < best_d:
			best = a
			best_d = d
	_fingers[finger] = best


func _sync() -> void:
	var now := {}
	for f: int in _fingers:
		if _fingers[f] != "":
			now[_fingers[f]] = true
	for a: String in now:
		if not _held.has(a):
			_send(a, true)
	for a: String in _held:
		if not now.has(a):
			_send(a, false)
	_held = now


func _send(a: String, down: bool) -> void:
	var e := InputEventAction.new()
	e.action = a
	e.pressed = down
	Input.parse_input_event(e)


func _release_all() -> void:
	_fingers.clear()
	_sync()


func _exit_tree() -> void:
	for a: String in _held:
		Input.action_release(a)


func _process(_dt: float) -> void:
	visible = race.state != 2 and wanted()
	queue_redraw()


func _draw() -> void:
	var pads := _pads()
	for a: String in pads:
		var c: Vector2 = pads[a][0]
		var r: float = pads[a][1]
		var on := _held.has(a)
		var hot: bool = a == "slam" and race.player.draft >= Car.SLAM_MIN
		var col := Color(1.0, 0.42, 0.08, 0.75) if hot else Color(0.03, 0.03, 0.045, 0.45)
		draw_circle(c, r, Color(Hud.GOLD, 0.8) if on else col)
		draw_arc(c, r, 0, TAU, 48, Color(1, 1, 1, 0.55), 2.5, true)
		var t: String = pads[a][2]
		if a == "left" or a == "right":
			var s := -1.0 if a == "left" else 1.0
			draw_colored_polygon(PackedVector2Array([c + Vector2(s * 34, 0), c + Vector2(-s * 22, -34), c + Vector2(-s * 22, 34)]), Color.WHITE)
		else:
			var fs := int(r * 0.42) if t.length() > 2 else int(r * 0.7)
			draw_string(FONT, c + Vector2(-r, fs * 0.42), t, HORIZONTAL_ALIGNMENT_CENTER, r * 2.0, fs, Color.WHITE)
