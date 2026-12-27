# On-screen display: rev counter and speed, map, places and laps, messages, prompts and the touch controls.
extends Control

const AMBER := Color(1.0, 0.71, 0.18)
const RED := Color(0.96, 0.27, 0.2)
const INK := Color(0.03, 0.035, 0.045, 0.62)

var big: Font = load("res://assets/shared/hud_display.ttf")
var small: Font = load("res://assets/shared/hud_ui.ttf")
var s := {}
var line := PackedVector2Array()
var mph := true
var shown_speed := 0.0
var shown_rpm := 0.0
var msg := ""
var msg_a := 0.0
var cam_name := ""
var cam_t := 0.0
var touch_on := false
var fingers := {}
var buttons := {}

@onready var main: Node3D = get_node("/root/Main")


func _ready() -> void:
	touch_on = DisplayServer.is_touchscreen_available()
	hide()


func begin() -> void:
	show()
	msg = ""
	cam_t = 0.0


func set_map(p: PackedVector2Array) -> void:
	line = p


func feed(state: Dictionary) -> void:
	if s.get("camera", "") != state.camera:
		cam_name = state.camera
		cam_t = 1.6 if not s.is_empty() else 0.0
	s = state


func _process(dt: float) -> void:
	if s.is_empty():
		return
	shown_speed = lerpf(shown_speed, s.speed, 1.0 - exp(-12.0 * dt))
	shown_rpm = lerpf(shown_rpm, s.rpm, 1.0 - exp(-22.0 * dt))
	if s.message != "":
		msg = s.message
	msg_a = move_toward(msg_a, 1.0 if s.message != "" else 0.0, dt * 5.0)
	cam_t = maxf(0.0, cam_t - dt)
	_touch_state()
	queue_redraw()


func _text(f: Font, p: Vector2, t: String, sz: int, c: Color, align := 0) -> void:
	var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, sz).x
	var q := p - Vector2(w * 0.5 * align, 0)
	draw_string(f, q + Vector2(0, 2), t, HORIZONTAL_ALIGNMENT_LEFT, -1, sz, Color(0, 0, 0, 0.45 * c.a))
	draw_string(f, q, t, HORIZONTAL_ALIGNMENT_LEFT, -1, sz, c)


func _panel(r: Rect2, c := INK, rad := 10) -> void:
	var b := StyleBoxFlat.new()
	b.bg_color = c
	b.set_corner_radius_all(rad)
	draw_style_box(b, r)


func fmt(t: float) -> String:
	return "%d:%05.2f" % [int(t) / 60, fmod(t, 60.0)]


func _draw() -> void:
	if s.is_empty():
		return
	var foot: bool = s.state == "foot"
	if not foot and s.state != "finished":
		_dial(Vector2(size.x - (178 if not touch_on else size.x * 0.5), size.y - 158))
	_map(Vector2(150, size.y - 150) if not touch_on else Vector2(size.x - 130, 130))
	if s.mode != "free":
		_race()
	if msg_a > 0.01:
		_text(big, Vector2(size.x * 0.5, size.y * 0.27), msg, 62, Color(1, 1, 1, msg_a), 1)
	if s.state == "countdown" and s.countdown < 3.0 and s.countdown > 0.0:
		_text(big, Vector2(size.x * 0.5, size.y * 0.42), str(int(ceil(s.countdown))), 190, AMBER, 1)
	if s.wrong_way:
		_text(big, Vector2(size.x * 0.5, size.y * 0.36), "WRONG WAY", 72, RED, 1)
	if s.prompt != "":
		var w := big.get_string_size(s.prompt, HORIZONTAL_ALIGNMENT_LEFT, -1, 34).x
		var y := size.y - 118.0
		var k := 0.0 if touch_on else 52.0
		var r := Rect2(size.x * 0.5 - (w + k) * 0.5 - 24, y - 40, w + k + 48, 58)
		_panel(r)
		if not touch_on:
			_panel(Rect2(r.position + Vector2(14, 10), Vector2(38, 38)), AMBER, 7)
			_text(big, r.position + Vector2(33, 41), "E", 32, Color(0.05, 0.05, 0.06), 1)
		_text(big, Vector2(r.position.x + 24 + k, y + 1), s.prompt, 34, Color.WHITE)
		buttons.act = r
	else:
		buttons.erase("act")
	if s.state == "finished":
		var head: String = "FINISHED" if s.mode != "race" else ["", "1ST PLACE", "2ND PLACE", "3RD PLACE", "4TH PLACE", "5TH PLACE", "6TH PLACE"][clampi(s.position, 1, 6)]
		_text(big, Vector2(size.x * 0.5, 150), head, 96, AMBER if s.position == 1 else Color.WHITE, 1)
		_text(small, Vector2(size.x * 0.5, 196), ("%d points" % int(s.drift_score)) if s.mode == "drift" else fmt(s.time), 32, Color.WHITE, 1)
		var r := Rect2(size.x * 0.5 - 130, size.y - 120, 260, 60)
		_panel(r, AMBER)
		_text(big, r.get_center() + Vector2(0, 12), "CONTINUE", 36, Color(0.05, 0.05, 0.06), 1)
		buttons.act = r
	if cam_t > 0.0 and not foot:
		_text(small, Vector2(size.x * 0.5, 60), String(cam_name) + " CAMERA", 22, Color(1, 1, 1, minf(1.0, cam_t)), 1)
	if touch_on:
		_touch_draw(foot)


func _dial(c: Vector2) -> void:
	var r := 118.0
	var a0 := deg_to_rad(140.0)
	var a1 := deg_to_rad(400.0)
	var top: float = s.redline + 700.0
	var frac := clampf(shown_rpm / top, 0.0, 1.0)
	var red: float = s.redline / top
	draw_circle(c, r + 26, Color(0.03, 0.035, 0.045, 0.5), true, -1, true)
	draw_arc(c, r, a0, a1, 72, Color(1, 1, 1, 0.13), 10, true)
	draw_arc(c, r, lerpf(a0, a1, red), a1, 18, Color(RED, 0.65), 10, true)
	if frac > 0.005:
		draw_arc(c, r, a0, lerpf(a0, a1, frac), 72, RED if frac > red - 0.03 else AMBER, 10, true)
	for i in int(top / 1000.0) + 1:
		var a := lerpf(a0, a1, i * 1000.0 / top)
		var d := Vector2(cos(a), sin(a))
		draw_line(c + d * (r - 12), c + d * (r - 21), Color(1, 1, 1, 0.55), 2.0, true)
		_text(small, c + d * (r - 36) + Vector2(0, 6), str(i), 16, Color(1, 1, 1, 0.6), 1)
	var v := shown_speed * (0.621371 if mph else 1.0)
	_text(big, c + Vector2(0, 30), str(int(round(v))), 86, Color.WHITE, 1)
	_text(small, c + Vector2(0, 54), "MPH" if mph else "KM/H", 18, Color(1, 1, 1, 0.65), 1)
	var g: int = s.gear
	_text(big, c + Vector2(0, 104), "R" if g < 0 else "N" if g == 0 else str(g), 46, AMBER, 1)


func _map(c: Vector2) -> void:
	if line.size() < 3:
		return
	var r := 104.0
	draw_circle(c, r + 5, Color(0.03, 0.035, 0.045, 0.62), true, -1, true)
	draw_arc(c, r + 4, 0, TAU, 80, Color(1, 1, 1, 0.22), 2.0, true)
	var me := Vector2(s.pos.x, s.pos.z)
	var yaw: float = s.yaw
	var k := 0.42 if s.state == "foot" else 0.26
	var f := Vector2(sin(yaw), cos(yaw))
	var right := Vector2(-f.y, f.x)
	var at := func(p: Vector2) -> Vector2:
		var d := (p - me) * k
		return c + Vector2(d.dot(right), -d.dot(f))
	var prev: Vector2 = at.call(line[line.size() - 1])
	for p in line:
		var q: Vector2 = at.call(p)
		if prev.distance_to(c) < r and q.distance_to(c) < r:
			draw_line(prev, q, Color(0.82, 0.85, 0.9, 0.9), 5.0, true)
		prev = q
	for m in main.core.markers():
		var q: Vector2 = at.call(Vector2(m.pos.x, m.pos.z))
		if q.distance_to(c) > r - 8:
			q = c + (q - c).normalized() * (r - 8)
		draw_circle(q, 7, m.color, true, -1, true)
	for p in s.rivals:
		var q: Vector2 = at.call(p)
		if q.distance_to(c) < r:
			draw_circle(q, 5, Color(0.95, 0.95, 0.95), true, -1, true)
	draw_colored_polygon(PackedVector2Array([c + Vector2(0, -11), c + Vector2(8, 9), c + Vector2(0, 4), c + Vector2(-8, 9)]), AMBER)


func _race() -> void:
	if s.state == "finished":
		return
	var x := 40.0
	if s.mode == "drift":
		_text(big, Vector2(x, 92), str(int(s.drift_score)), 76, Color.WHITE)
		_text(small, Vector2(x, 120), "LAP %d / %d" % [s.lap, s.laps], 20, Color(1, 1, 1, 0.75))
		if s.drift_combo > 1.0:
			_text(big, Vector2(size.x * 0.5, 130), "+%d" % int(s.drift_combo), 74, AMBER, 1)
			_text(small, Vector2(size.x * 0.5, 162), "x%d     %d°" % [s.drift_mult, int(s.drift_angle)], 24, Color.WHITE, 1)
		return
	if s.mode == "race":
		_text(big, Vector2(x, 100), str(s.position), 96, AMBER if s.position == 1 else Color.WHITE)
		var w := big.get_string_size(str(s.position), HORIZONTAL_ALIGNMENT_LEFT, -1, 96).x
		_text(big, Vector2(x + w + 6, 100), "/%d" % s.field, 44, Color(1, 1, 1, 0.65))
		_text(small, Vector2(x, 130), "LAP %d / %d" % [s.lap, s.laps], 20, Color(1, 1, 1, 0.8))
		var y := 176.0
		var i := 1
		for r in main.core.standings():
			var on: bool = r.player
			_panel(Rect2(x, y - 21, 218, 28), Color(AMBER, 0.92) if on else INK, 5)
			var c := Color(0.05, 0.05, 0.06) if on else Color.WHITE
			draw_string(small, Vector2(x + 10, y), str(i), HORIZONTAL_ALIGNMENT_LEFT, -1, 18, c)
			draw_string(small, Vector2(x + 34, y), r.name, HORIZONTAL_ALIGNMENT_LEFT, 130, 18, c)
			if not on:
				draw_string(small, Vector2(x + 150, y), "%+d m" % int(r.gap), HORIZONTAL_ALIGNMENT_RIGHT, 58, 17, Color(1, 1, 1, 0.7))
			y += 32
			i += 1
	_text(big, Vector2(size.x * 0.5, 62), fmt(s.time), 46, Color.WHITE, 1)
	var bar := Rect2(size.x * 0.5 - 150, 78, 300, 5)
	draw_rect(bar, Color(1, 1, 1, 0.2))
	draw_rect(Rect2(bar.position, Vector2(300 * clampf(s.progress, 0, 1), 5)), AMBER)


# ---------------------------------------------------------------------------------------------------------------------
# touch controls: slide the left thumb to steer, hold the pads on the right
# ---------------------------------------------------------------------------------------------------------------------
func _pads() -> Dictionary:
	var u := size.y / 900.0
	return {
		"gas": Rect2(size.x - 200 * u, size.y - 330 * u, 160 * u, 290 * u),
		"brake": Rect2(size.x - 380 * u, size.y - 240 * u, 160 * u, 200 * u),
		"hand": Rect2(size.x - 540 * u, size.y - 180 * u, 140 * u, 140 * u),
		"cam": Rect2(size.x - 350 * u, 24 * u, 86 * u, 62 * u),
		"reset": Rect2(size.x - 450 * u, 24 * u, 86 * u, 62 * u),
		"pause": Rect2(24 * u, 24 * u if s.get("mode", "free") == "free" else 400 * u, 74 * u, 62 * u),
	}


func _input(e: InputEvent) -> void:
	if not visible or main.menu.visible:
		fingers.clear()
		return
	if e is InputEventScreenTouch:
		touch_on = true
		if e.pressed:
			fingers[e.index] = {"from": e.position, "at": e.position}
			if buttons.has("act") and buttons.act.has_point(e.position):
				main.act()
				return
			var p := _pads()
			if p.cam.has_point(e.position): main.core.next_camera()
			elif p.reset.has_point(e.position): main.core.recover()
			elif p.pause.has_point(e.position): main.menu.show_pause()
			elif s.get("state", "") == "countdown": main.core.skip_intro()
		else:
			fingers.erase(e.index)
	elif e is InputEventScreenDrag and fingers.has(e.index):
		fingers[e.index].at = e.position
	elif e is InputEventMouseButton and e.pressed and not touch_on and buttons.has("act") and buttons.act.has_point(e.position):
		main.act()


func _touch_state() -> void:
	if not touch_on:
		return
	var t := {"steer": 0.0, "gas": 0.0, "brake": 0.0, "hand": 0.0}
	var p := _pads()
	for f in fingers.values():
		if f.from.x < size.x * 0.45:
			var d := clampf((f.at.x - f.from.x) / (size.y * 0.16), -1.0, 1.0)
			t.steer = signf(d) * pow(absf(d), 1.25)
		for k in ["gas", "brake", "hand"]:
			if p[k].grow(14).has_point(f.at):
				t[k] = 1.0
	main.touch = t


func _touch_draw(foot: bool) -> void:
	var p := _pads()
	var names := {"gas": "WALK" if foot else "GAS", "brake": "BACK" if foot else "BRAKE", "hand": "RUN" if foot else "HAND", "cam": "VIEW", "reset": "RESET", "pause": "II"}
	for k in p:
		var on: bool = main.touch.get(k, 0.0) > 0.0
		_panel(p[k], Color(AMBER, 0.55) if on else Color(0.03, 0.035, 0.045, 0.42), 16)
		_text(big, p[k].get_center() + Vector2(0, 11), names[k], 32 if p[k].size.y > 90 else 24, Color.WHITE, 1)
	var c := Vector2(size.x * 0.17, size.y - 150)
	for f in fingers.values():
		if f.from.x < size.x * 0.45:
			c = f.from
	draw_arc(c, 92, 0, TAU, 64, Color(1, 1, 1, 0.25), 3.0, true)
	draw_circle(c + Vector2(main.touch.get("steer", 0.0) * 78.0, 0), 40, Color(1, 1, 1, 0.35), true, -1, true)
