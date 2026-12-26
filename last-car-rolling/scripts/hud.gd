class_name Hud
extends CanvasLayer
## Race readouts, pause and results. The title screen lives in menu.gd.

const GOLD := Kit.GOLD

var race: Node3D
var menu: Menu
var hurt := 0.0
var _gauge: Control
var _pause: Control
var _results: Control
var _big := ""
var _big_col := Color.WHITE
var _big_left := 0.0
var _big_age := 0.0
var _lines: Array = []
var _place := 1
var _place_pop := 0.0
var _rpm := 0.0
var _oval := PackedVector2Array()


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	if Game.in_menu:
		menu = Menu.new()
		menu.race = race
		add_child(menu)
		return
	_gauge = Control.new()
	_gauge.set_anchors_preset(Control.PRESET_FULL_RECT)
	_gauge.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_gauge.draw.connect(_draw)
	add_child(_gauge)
	for i in 65:
		var p := Track.flat_point(Track.LENGTH * i / 64.0, 0.0)
		_oval.append(Vector2(p.x, p.z) / (Track.L + Track.R))
	App.pad_lost.connect(func() -> void:
		if race.state != 2 and not get_tree().paused:
			toggle_pause())


func announce(t: String, c: Color, secs := 2.4) -> void:
	_big = t
	_big_col = c
	_big_left = secs
	_big_age = 0.0


func feed(t: String) -> void:
	_lines.push_front([t.to_upper(), 6.0])
	if _lines.size() > 4:
		_lines.pop_back()


func _process(dt: float) -> void:
	if get_tree().paused or _gauge == null:
		return
	_big_left -= dt
	_big_age += dt
	hurt = maxf(0.0, hurt - dt * 1.6)
	_place_pop = maxf(0.0, _place_pop - dt * 3.0)
	_rpm = lerpf(_rpm, race.player.rpm(), 1.0 - exp(-20.0 * dt))
	for l: Array in _lines:
		l[1] -= dt
	_lines = _lines.filter(func(l: Array) -> bool: return l[1] > 0.0)
	_gauge.queue_redraw()


func _draw() -> void:
	var g := _gauge
	var p: Car = race.player
	var sz := g.size
	var touch := App.touching()
	var order: Array[Car] = race.standings()
	var place := order.find(p) + 1
	if place != _place:
		_place_pop = 1.0
		_place = place
	# place and lap
	var grow := 1.0 + _place_pop * 0.18
	Kit.quad(g, Rect2(44, 24, 118, 92), GOLD)
	Kit.text(g, Vector2(38, 104), str(place), int(88 * grow), Kit.INK, HORIZONTAL_ALIGNMENT_CENTER, 124, Kit.title, false)
	Kit.quad(g, Rect2(172, 24, 132, 44), Color(Kit.INK, 0.86))
	Kit.text(g, Vector2(186, 58), "OF %d" % order.size(), 27, Kit.BONE, HORIZONTAL_ALIGNMENT_LEFT, -1, null, false)
	Kit.quad(g, Rect2(162, 72, 132, 44), Color(Kit.INK, 0.86))
	Kit.text(g, Vector2(176, 106), "LAP %d/%d" % [mini(p.lap(), race.laps), race.laps], 27, Kit.BONE, HORIZONTAL_ALIGNMENT_LEFT, -1, null, false)
	for i in p.wrecks: # a skull-and-crossbones would be rude; a cross per kill will do
		var o := Vector2(56 + i * 26, 134)
		g.draw_line(o - Vector2(7, 7), o + Vector2(7, 7), Kit.HOT, 5.0, true)
		g.draw_line(o - Vector2(7, -7), o + Vector2(7, -7), Kit.HOT, 5.0, true)
	_draw_map(order, Vector2(126, 206) if touch else Vector2(130, 214))
	_draw_order(order, sz, 6 if touch else 12)
	if not touch:
		for i in _lines.size():
			Kit.text(g, Vector2(46, 304 + i * 26), _lines[i][0], 18, Color(1.0, 0.86, 0.62, clampf(_lines[i][1], 0.0, 1.0)))
	_draw_dash(p, sz, touch)
	_draw_slam(p, sz, touch)
	_draw_damage(p, Vector2(100, 372) if touch else Vector2(106, sz.y - 146))
	if race.countdown > 0.0:
		_draw_lights(sz, touch)
	elif _big_left > 0.0:
		var a := clampf(_big_left * 2.5, 0.0, 1.0)
		var w := Kit.width(_big, 50, Kit.title) + 90.0
		var slide := exp(-_big_age * 11.0)
		var y := sz.y * 0.235
		Kit.quad(g, Rect2(sz.x * 0.5 - w * 0.5 + slide * 420.0, y - 50, w, 68), Color(Kit.INK, 0.88 * a))
		Kit.quad(g, Rect2(sz.x * 0.5 - w * 0.5 + slide * 420.0, y - 50, 12, 68), Color(_big_col, a))
		Kit.text(g, Vector2(sz.x * 0.5 - w * 0.5 + slide * 250.0, y), _big, 50, Color(_big_col, a), HORIZONTAL_ALIGNMENT_CENTER, w, Kit.title, false)
		if p.is_wreck and not touch:
			Kit.hints(g, Vector2(sz.x * 0.5 - 86, y + 56), [[App.key("again"), "RACE AGAIN"]], 22)


func _draw_order(order: Array[Car], sz: Vector2, most: int) -> void:
	var from := 0
	if order.size() > most:
		from = clampi(order.find(race.player) - most / 2, 0, order.size() - most)
	for i in range(from, mini(order.size(), from + most)):
		var c := order[i]
		var mine: bool = c == race.player
		var r := Rect2(sz.x - (250 if mine else 236), 26.0 + (i - from) * 28.0, 214 if mine else 200, 25)
		Kit.quad(_gauge, r, GOLD if mine else Color(Kit.INK, 0.50 if c.is_wreck else 0.80))
		Kit.quad(_gauge, Rect2(r.position, Vector2(6, 25)), Game.LIVERY_COLOR[c.livery])
		var ink := Kit.INK if mine else Color(Kit.BONE, 0.35 if c.is_wreck else 1.0)
		_gauge.draw_string(Kit.cond, r.position + Vector2(14, 19), str(i + 1), HORIZONTAL_ALIGNMENT_LEFT, -1, 16, ink)
		_gauge.draw_string(Kit.cond, r.position + Vector2(40, 19), c.driver.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, 16, ink)
		if c.is_wreck:
			_gauge.draw_string(Kit.cond, r.position + Vector2(0, 19), "OUT", HORIZONTAL_ALIGNMENT_RIGHT, r.size.x - 8, 16, Kit.HOT)
		elif c.engine_health() < 0.6: # who is ripe for finishing off
			_gauge.draw_rect(Rect2(r.end - Vector2(34, 15), Vector2(26.0 * c.engine_health(), 5)), Color.from_hsv(c.engine_health() * 0.33, 0.9, 1.0))


func _draw_map(order: Array[Car], o: Vector2) -> void:
	var s := 86.0
	var pts := PackedVector2Array()
	for q in _oval:
		pts.append(o + q * s)
	_gauge.draw_polyline(pts, Color(Kit.INK, 0.75), 13.0, true)
	_gauge.draw_polyline(pts, Color(Kit.BONE, 0.45), 2.0, true)
	for i in range(order.size() - 1, -1, -1):
		var c := order[i]
		var q := c.pos()
		var at := o + Vector2(q.x, q.z) / (Track.L + Track.R) * s
		if c.is_wreck:
			_gauge.draw_line(at - Vector2(3, 3), at + Vector2(3, 3), Kit.HOT, 2.0)
			_gauge.draw_line(at - Vector2(3, -3), at + Vector2(3, -3), Kit.HOT, 2.0)
		elif c != race.player:
			_gauge.draw_circle(at, 3.6, Game.LIVERY_COLOR[c.livery])
	var me: Vector3 = race.player.pos()
	var at := o + Vector2(me.x, me.z) / (Track.L + Track.R) * s
	_gauge.draw_circle(at, 7.0, Kit.INK)
	_gauge.draw_circle(at, 5.0, GOLD)


## Rev counter, gear and speed.
func _draw_dash(p: Car, sz: Vector2, touch: bool) -> void:
	var g := _gauge
	var k := clampf(_rpm / 7000.0, 0.0, 1.0)
	var red := 5900.0 / 7000.0
	var mph := str(int(p.speed() * 4.1))
	var gear := "N" if p.gear() == 0 else str(p.gear())
	if touch:
		var o := Vector2(sz.x * 0.5, sz.y - 96)
		Kit.quad(g, Rect2(o + Vector2(-140, -46), Vector2(280, 58)), Color(Kit.INK, 0.80))
		Kit.text(g, o + Vector2(-40, 4), mph, 50, Kit.BONE, HORIZONTAL_ALIGNMENT_RIGHT, 110, Kit.title, false)
		Kit.text(g, o + Vector2(78, 3), "MPH", 17, Color(Kit.BONE, 0.7), HORIZONTAL_ALIGNMENT_LEFT, -1, null, false)
		Kit.text(g, o + Vector2(-124, 4), gear, 44, Kit.HOT if k > red else GOLD, HORIZONTAL_ALIGNMENT_LEFT, -1, Kit.title, false)
		for i in 18:
			var on := i / 18.0 < k
			Kit.quad(g, Rect2(o + Vector2(-136 + i * 15.2, 16), Vector2(12, 8)), (Kit.HOT if i / 18.0 >= red - 0.03 else GOLD) if on else Color(Kit.INK, 0.6))
		return
	var o := Vector2(sz.x - 152, sz.y - 128)
	var r := 104.0
	var a0 := deg_to_rad(140.0)
	var a1 := deg_to_rad(385.0)
	g.draw_circle(o, r + 12, Color(Kit.INK, 0.80))
	g.draw_arc(o, r + 12, 0, TAU, 72, Color(Kit.BONE, 0.25), 2.0, true)
	g.draw_arc(o, r - 7, a0, a1, 64, Color(1, 1, 1, 0.13), 14.0, true)
	g.draw_arc(o, r - 7, lerpf(a0, a1, red), a1, 20, Color(Kit.HOT, 0.65), 14.0, true)
	g.draw_arc(o, r - 7, a0, lerpf(a0, a1, maxf(k, 0.01)), 64, Kit.HOT if k > red else GOLD, 14.0, true)
	for i in 8:
		var a := lerpf(a0, a1, i / 7.0)
		var d := Vector2(cos(a), sin(a))
		g.draw_line(o + d * (r - 18), o + d * (r - 26), Color(Kit.BONE, 0.8), 2.0, true)
		Kit.text(g, o + d * (r - 38) + Vector2(-10, 6), str(i), 15, Color(Kit.BONE, 0.75) if i < 6 else Kit.HOT, HORIZONTAL_ALIGNMENT_CENTER, 20, null, false)
	var n := lerpf(a0, a1, k)
	var nd := Vector2(cos(n), sin(n))
	g.draw_line(o + nd * 34, o + nd * (r - 4), Kit.BONE, 4.0, true)
	Kit.text(g, o + Vector2(-30, 14), gear, 56, Kit.HOT if k > red else Kit.BONE, HORIZONTAL_ALIGNMENT_CENTER, 60, Kit.title, false)
	Kit.quad(g, Rect2(o + Vector2(-74, 44), Vector2(148, 56)), GOLD)
	Kit.text(g, o + Vector2(-80, 90), mph, 52, Kit.INK, HORIZONTAL_ALIGNMENT_CENTER, 124, Kit.title, false)
	Kit.text(g, o + Vector2(36, 90), "MPH", 14, Color(Kit.INK, 0.8), HORIZONTAL_ALIGNMENT_LEFT, -1, null, false)


func _draw_slam(p: Car, sz: Vector2, touch: bool) -> void:
	var g := _gauge
	var ready := p.draft >= Car.SLAM_MIN and not p.is_wreck
	var n := 14
	var step := 20.0 if touch else 27.0
	var b := Vector2(sz.x * 0.5 - n * step * 0.5, sz.y - (54 if touch else 50))
	var pulse := 0.75 + 0.25 * sin(Time.get_ticks_msec() * 0.012)
	for i in n:
		var on := (i + 0.5) / n < p.draft
		var c := Color(Kit.HOT, pulse if p.draft > 0.98 else 1.0) if ready else Color(0.42, 0.72, 1.0)
		Kit.quad(g, Rect2(b + Vector2(i * step, 0), Vector2(step - 4.0, 22)), c if on else Color(Kit.INK, 0.72))
	var mark := b.x + n * step * Car.SLAM_MIN
	g.draw_colored_polygon(PackedVector2Array([Vector2(mark - 6, b.y - 9), Vector2(mark + 6, b.y - 9), Vector2(mark, b.y - 1)]), Kit.BONE)
	if touch:
		return
	if ready:
		Kit.hints(g, Vector2(sz.x * 0.5 - 60, b.y - 18), [[App.key("slam"), "SLAM!"]], 21)
	else:
		Kit.text(g, Vector2(b.x, b.y - 16), "DRAFTING" if p.drafting else "TUCK IN BEHIND A CAR TO CHARGE", 18, Color(Kit.BONE, 0.85), HORIZONTAL_ALIGNMENT_CENTER, n * step)


func _draw_lights(sz: Vector2, touch: bool) -> void:
	var n := ceili(race.countdown)
	var o := Vector2(sz.x * 0.5, sz.y * 0.27)
	Kit.quad(_gauge, Rect2(o - Vector2(186, 62), Vector2(372, 124)), Color(Kit.INK, 0.92), 0.08)
	for i in 3:
		var on := n <= 3 - i
		var c := o + Vector2((i - 1) * 112.0, 0)
		_gauge.draw_circle(c, 45, Color("22242c"))
		_gauge.draw_circle(c, 38, Color(1.0, 0.13, 0.05) if on else Color(0.18, 0.05, 0.05))
		if on:
			_gauge.draw_circle(c, 56, Color(1.0, 0.2, 0.08, 0.20))
			_gauge.draw_circle(c - Vector2(10, 12), 11, Color(1, 0.8, 0.7, 0.7))
	var y := o.y + 104.0
	if touch:
		Kit.text(_gauge, Vector2(0, y), "GAS IS AUTOMATIC.  TUCK IN BEHIND SOMEONE, THEN SLAM.", 21, Kit.BONE, HORIZONTAL_ALIGNMENT_CENTER, sz.x)
		return
	var list := [[App.key("gas"), "GAS"], [App.key("steer"), "STEER"], [App.key("slam"), "SLAM"], [App.key("camera"), "VIEW"], [App.key("beams"), "SOFT BODY"], [App.key("unstick"), "FLIP"]]
	var w := 0.0
	for h: Array in list:
		w += Kit.width(h[0], 19) + Kit.width(h[1], 19) + 52.0
	Kit.hints(_gauge, Vector2(sz.x * 0.5 - w * 0.5, y), list, 19)


## Live top-down view of the real lattice, coloured by how far it has moved.
func _draw_damage(p: Car, o: Vector2) -> void:
	Kit.quad(_gauge, Rect2(o - Vector2(60, 106), Vector2(120, 236)), Color(Kit.INK, 0.80), 0.0)
	var h := p.engine_health()
	_gauge.draw_rect(Rect2(o + Vector2(-60, -106), Vector2(120, 4)), Color.from_hsv(h * 0.33, 0.9, 0.95))
	if p.disp.size() < 72:
		return
	var rest: PackedVector3Array = race.soft.get_rest(p.id)
	var at := func(i: int) -> Vector2:
		var q := rest[i] + p.disp[i].limit_length(0.9)
		return o + Vector2(q.x, q.z) * 38.0
	for r in 8:
		for c in 3:
			var i := 36 + r * 4 + c
			var k := (p.disp[i].length() + p.disp[i + 1].length() + p.disp[i + 4].length() + p.disp[i + 5].length()) * 0.25
			var col := Color.from_hsv(lerpf(0.36, 0.0, clampf(k / 0.55, 0.0, 1.0)), 0.8, 0.85, 0.9)
			var a: Vector2 = at.call(i)
			var b: Vector2 = at.call(i + 1)
			var d: Vector2 = at.call(i + 5)
			var e: Vector2 = at.call(i + 4)
			for tri: PackedVector2Array in [PackedVector2Array([a, b, d]), PackedVector2Array([a, d, e])]:
				if absf((tri[1] - tri[0]).cross(tri[2] - tri[0])) > 1.0:
					_gauge.draw_colored_polygon(tri, col)
			_gauge.draw_polyline(PackedVector2Array([a, b, d, e, a]), Color(0, 0, 0, 0.5), 1.0)
	Kit.text(_gauge, o + Vector2(-60, 120), "ENGINE %d%%" % int(h * 100.0), 17, Color.from_hsv(h * 0.33, 0.7, 1.0), HORIZONTAL_ALIGNMENT_CENTER, 120, null, false)


# --- Screens ----------------------------------------------------------------

func _screen(a: float) -> Control:
	var c := ColorRect.new()
	c.color = Color(Kit.INK, a)
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(c)
	c.modulate.a = 0.0
	create_tween().tween_property(c, "modulate:a", 1.0, 0.18)
	return c


func toggle_pause() -> void:
	if _pause:
		_pause.queue_free()
		_pause = null
		get_tree().paused = false
		return
	get_tree().paused = true
	_pause = _screen(0.62)
	var v := VBoxContainer.new()
	v.position = Vector2(92, 150)
	v.custom_minimum_size.x = 380
	v.add_theme_constant_override("separation", 12)
	_pause.add_child(v)
	v.add_child(Kit.label("PAUSED", 84, Kit.GOLD, Kit.title))
	var b := Kit.Btn.new("RESUME", 36, true)
	b.pressed.connect(toggle_pause)
	v.add_child(b)
	for x: Array in [["RESTART", false], ["MAIN MENU", true]]:
		var q := Kit.Btn.new(x[0], 28)
		q.pressed.connect(race.restart.bind(x[1]))
		v.add_child(q)
	b.as_home()


func _unhandled_input(e: InputEvent) -> void:
	if get_tree().paused and _pause and (e.is_action_pressed("pause") or e.is_action_pressed("ui_cancel")):
		toggle_pause()
		get_viewport().set_input_as_handled()
	elif _results and e.is_action_pressed("ui_cancel"):
		get_viewport().set_input_as_handled()
		race.restart(true)


func show_results() -> void:
	_gauge.visible = false
	_results = _screen(0.66)
	var order: Array = race.final_order.duplicate()
	order.sort_custom(func(a: Car, b: Car) -> bool: return race.score(a) > race.score(b))
	var mine: int = race.score(race.player)
	var record: bool = mine > App.best.get(str(Game.arena), 0)
	if record:
		App.best[str(Game.arena)] = mine
		App.save_settings()
	var place := order.find(race.player) + 1
	var sheet := Control.new()
	sheet.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	sheet.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_results.add_child(sheet)
	var age := [0.0]
	sheet.draw.connect(func() -> void:
		var sz := sheet.size
		var head: String = "YOU WIN!" if place == 1 else "%s TAKES IT" % order[0].driver.to_upper()
		Kit.quad(sheet, Rect2(88, 44, Kit.width(head, 66, Kit.title) + 60, 82), Kit.GOLD)
		Kit.text(sheet, Vector2(114, 109), head, 66, Kit.INK, HORIZONTAL_ALIGNMENT_LEFT, -1, Kit.title, false)
		Kit.chequers(sheet, Vector2(Kit.width(head, 66, Kit.title) + 172, 82), 12, 20.0, Kit.BONE)
		var rows := order.size()
		var hgt := minf(38.0, (sz.y - 290.0) / rows)
		var fs := int(hgt * 0.62)
		for h: Array in [["DRIVER", 160], ["FINISHED", 460], ["WRECKED", 610], ["POINTS", 730]]:
			Kit.text(sheet, Vector2(h[1], 164), h[0], 15, Color(Kit.BONE, 0.6), HORIZONTAL_ALIGNMENT_LEFT, -1, null, false)
		for i in rows:
			var c: Car = order[i]
			var t := clampf((age[0] - i * 0.05) * 5.0, 0.0, 1.0)
			var x := (1.0 - t) * (1.0 - t) * -260.0
			var y := 174.0 + i * hgt
			var me: bool = c == race.player
			Kit.quad(sheet, Rect2(94 + x, y, 740, hgt - 4), Color(Kit.GOLD if me else Kit.INK, (1.0 if me else 0.84) * t))
			Kit.quad(sheet, Rect2(94 + x, y, 8, hgt - 4), Color(Game.LIVERY_COLOR[c.livery], t))
			var ink := Color(Kit.INK if me else Kit.BONE, t)
			var base := y + hgt * 0.5 + fs * 0.34
			for cell: Array in [[str(i + 1), 118], [c.driver.to_upper(), 160], ["P%d%s" % [race.final_order.find(c) + 1, "  OUT" if c.is_wreck else ""], 460], [str(c.wrecks), 610], [str(int(race.score(c) * t)), 730]]:
				Kit.text(sheet, Vector2(cell[1] + x, base), cell[0], fs, ink, HORIZONTAL_ALIGNMENT_LEFT, -1, null, false)
		var o := Vector2(maxf(890.0, sz.x - 350.0), 196)
		Kit.text(sheet, o, "YOUR NIGHT", 20, Color(Kit.BONE, 0.7), HORIZONTAL_ALIGNMENT_LEFT, -1, null, false)
		Kit.text(sheet, o + Vector2(0, 104), str(int(mine * clampf(age[0] * 1.2, 0.0, 1.0))), 112, Kit.GOLD, HORIZONTAL_ALIGNMENT_LEFT, -1, Kit.title, false)
		Kit.text(sheet, o + Vector2(0, 142), "NEW BEST" if record else "BEST %d" % App.best.get(str(Game.arena), 0), 24, Kit.HOT if record else Kit.BONE, HORIZONTAL_ALIGNMENT_LEFT, -1, null, false))
	var tw := create_tween()
	tw.tween_method(func(t: float) -> void:
		age[0] = t
		sheet.queue_redraw(), 0.0, 1.6, 1.6)
	var row := HBoxContainer.new()
	row.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	row.position = Vector2(94, -96)
	row.set_anchor(SIDE_TOP, 1.0, true)
	row.add_theme_constant_override("separation", 22)
	_results.add_child(row)
	var b := Kit.Btn.new("RACE AGAIN", 34, true)
	b.pressed.connect(race.restart.bind(false))
	row.add_child(b)
	var m := Kit.Btn.new("MAIN MENU", 28)
	m.pressed.connect(race.restart.bind(true))
	row.add_child(m)
	b.as_home()
