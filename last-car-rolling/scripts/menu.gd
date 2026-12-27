class_name Menu
extends Control
## Title screen, race setup, garage and settings, over a parked car.

var race: Node3D
var _page: Control
var _bar: Control
var _plate: Control
var _shade: TextureRect
var _fade: ColorRect

static var screen := "main"      ## survives the reload when the arena changes


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_shade = TextureRect.new()
	var gt := GradientTexture2D.new()
	gt.gradient = Gradient.new()
	gt.gradient.offsets = PackedFloat32Array([0.0, 0.38, 0.75])
	gt.gradient.colors = PackedColorArray([Color(Kit.INK, 0.94), Color(Kit.INK, 0.60), Color(Kit.INK, 0.0)])
	_shade.texture = gt
	_shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_shade)
	_plate = _canvas(_draw_plate)
	_bar = _canvas(_draw_bar)
	_fade = ColorRect.new()
	_fade.color = Color.BLACK
	_fade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_fade)
	create_tween().tween_property(_fade, "color:a", 0.0, 0.45)
	App.device_changed.connect(_repaint)
	Updater.changed.connect(_on_update)
	open(screen)
	if App.just_updated:
		_say_updated()
	_on_update.call_deferred()


func _canvas(f: Callable) -> Control:
	var c := Control.new()
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	c.draw.connect(f.bind(c))
	add_child(c)
	return c


func _repaint() -> void:
	_bar.queue_redraw()
	_plate.queue_redraw()
	if screen == "settings":
		open("settings")


func _on_update() -> void:
	_bar.queue_redraw()
	Updater.offer()
	if screen == "main" and Updater.state == Updater.READY:
		open("main") # show the install button


func open(s: String) -> void:
	screen = s
	if _page:
		_page.queue_free()
	_page = Control.new()
	_page.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_page.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_page)
	move_child(_page, _fade.get_index())
	match s:
		"main":
			_main()
		"race":
			_race()
		"garage":
			_garage()
		"settings":
			_settings()
	_page.position.x = -46.0
	_page.modulate.a = 0.0
	var tw := create_tween().set_parallel()
	tw.tween_property(_page, "position:x", 0.0, 0.28).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(_page, "modulate:a", 1.0, 0.18)
	_plate.queue_redraw()
	_bar.queue_redraw()


func back() -> void:
	if screen != "main":
		App.click("back")
		open("main")


func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("ui_cancel"):
		get_viewport().set_input_as_handled()
		back()


func _go(menu: bool) -> void:
	App.save_settings()
	var tw := create_tween()
	tw.tween_property(_fade, "color:a", 1.0, 0.22)
	tw.tween_callback(race.restart.bind(menu))


func _column(x: float, y: float, w: float) -> VBoxContainer:
	var v := VBoxContainer.new()
	v.position = Vector2(x, y)
	v.custom_minimum_size.x = w
	v.add_theme_constant_override("separation", 10)
	_page.add_child(v)
	return v


func _heading(t: String) -> void:
	var h := Kit.label(t, 62, Kit.GOLD, Kit.title)
	h.position = Vector2(70, 34)
	_page.add_child(h)


## "It worked": shown once, on the first start after an update.
func _say_updated() -> void:
	App.just_updated = false
	var t := "UPDATED TO BUILD %d" % Updater.build()
	var c := _canvas(func(on: Control) -> void:
		var w := Kit.width(t, 34, Kit.title) + 70.0
		var o := Vector2(on.size.x - w - 50.0, 34)
		Kit.quad(on, Rect2(o, Vector2(w, 58)), Kit.GOLD)
		Kit.quad(on, Rect2(o, Vector2(12, 58)), Kit.HOT)
		Kit.text(on, o + Vector2(38, 42), t, 34, Kit.INK, HORIZONTAL_ALIGNMENT_LEFT, -1, Kit.title, false))
	var tw := create_tween()
	tw.tween_property(c, "position:x", 0.0, 0.4).from(700.0).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_interval(6.0)
	tw.tween_property(c, "modulate:a", 0.0, 0.6)
	tw.tween_callback(c.queue_free)


func _main() -> void:
	var art := Control.new()
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	art.draw.connect(func() -> void:
		Kit.quad(art, Rect2(74, 54, 470, 92), Color(Kit.INK, 0.88))
		Kit.quad(art, Rect2(74, 54, 12, 92), Kit.HOT)
		Kit.text(art, Vector2(104, 131), "LAST CAR", 98, Kit.BONE, HORIZONTAL_ALIGNMENT_LEFT, -1, Kit.title, false)
		Kit.quad(art, Rect2(104, 150, 500, 104), Kit.GOLD)
		Kit.text(art, Vector2(126, 238), "ROLLING", 116, Kit.INK, HORIZONTAL_ALIGNMENT_LEFT, -1, Kit.title, false)
		Kit.chequers(art, Vector2(622, 206), 14, 23.0, Kit.BONE)
		Kit.text(art, Vector2(108, 288), "EVERY WRECK STAYS ON THE TRACK", 22, Color(Kit.BONE, 0.95)))
	_page.add_child(art)
	var ready := Updater.state == Updater.READY
	var v := _column(78, 316, 400)
	var go := Kit.Btn.new("RACE", 46, true)
	go.pressed.connect(open.bind("race"))
	v.add_child(go)
	if ready:
		var u := Kit.Btn.new("INSTALL UPDATE", 26)
		u.pressed.connect(Updater.install)
		v.add_child(u)
	for b: Array in [["GARAGE", open.bind("garage")], ["SETTINGS", open.bind("settings")], ["QUIT", func() -> void: get_tree().quit()]]:
		var x := Kit.Btn.new(b[0], 24 if ready else 28)
		x.pressed.connect(b[1])
		v.add_child(x)
	go.as_home()


func _race() -> void:
	_heading("PICK YOUR POISON")
	var row := HBoxContainer.new()
	row.position = Vector2(82, 124)
	row.add_theme_constant_override("separation", 26)
	_page.add_child(row)
	var cards: Array[Control] = []
	for i in Game.ARENAS.size():
		var c := ArenaCard.new(i)
		c.pressed.connect(func() -> void:
			if Game.arena != i:
				Game.arena = i
				_go(true))
		row.add_child(c)
		cards.append(c)
	var v := _column(78, 388, 470)
	v.add_child(Kit.Stepper.new("LAPS", func() -> String: return str(Game.laps), func(d: int) -> void: Game.laps = _cycle([3, 5, 10, 20], Game.laps, d), 470))
	v.add_child(Kit.Stepper.new("FIELD", func() -> String: return "%d CARS" % Game.field_size, func(d: int) -> void: Game.field_size = _cycle([6, 8, 12, 16], Game.field_size, d), 470))
	v.add_child(Kit.Stepper.new("BODYWORK", func() -> String: return Game.STRENGTHS[Game.strength_i][0], func(d: int) -> void: Game.strength_i = posmod(Game.strength_i + d, 3), 470))
	var go := Kit.Btn.new("START ENGINES", 40, true)
	go.pressed.connect(_go.bind(false))
	v.add_child(go)
	go.as_home()


func _cycle(list: Array, now: int, d: int) -> int:
	return list[posmod(maxi(list.find(now), 0) + d, list.size())]


func _garage() -> void:
	_heading("GARAGE")
	var v := _column(78, 210, 430)
	var pick := func(i: int) -> void:
		Game.livery = i
		race.player.set_livery(i)
		_plate.queue_redraw()
	var s := Kit.Stepper.new("CAR", func() -> String: return Game.LIVERY_NAMES[Game.livery].get_slice(" ", 1), func(d: int) -> void: pick.call(posmod(Game.livery + d, Game.LIVERIES.size())), 430)
	v.add_child(s)
	var g := GridContainer.new()
	g.columns = 4
	g.add_theme_constant_override("h_separation", 12)
	g.add_theme_constant_override("v_separation", 12)
	v.add_child(g)
	for i in Game.LIVERIES.size():
		var b := Kit.Btn.new(str(Game.LIVERY_NUM[i]), 30)
		b.custom_minimum_size = Vector2(98, 62)
		b.alignment = HORIZONTAL_ALIGNMENT_CENTER
		b.add_theme_stylebox_override("normal", Kit.slab(Game.LIVERY_COLOR[i].darkened(0.15)))
		b.add_theme_color_override("font_color", Kit.INK if Game.LIVERY_COLOR[i].get_luminance() > 0.4 else Kit.BONE)
		b.add_theme_font_override("font", Kit.title)
		b.pressed.connect(func() -> void:
			pick.call(i)
			App.save_settings()
			s.queue_redraw())
		g.add_child(b)
	var done := Kit.Btn.new("DONE", 30, true)
	done.pressed.connect(open.bind("main"))
	v.add_child(done)
	s.as_home()


func _settings() -> void:
	_heading("SETTINGS")
	var v := _column(78, 132, 470)
	var on := func(b: bool) -> String: return "ON" if b else "OFF"
	var first := Kit.Stepper.new("GRAPHICS", func() -> String: return "HIGH" if Game.high else "FAST", func(_d: int) -> void:
		Game.high = not Game.high
		_go(true), 470)
	v.add_child(first)
	v.add_child(Kit.Stepper.new("TEXTURES", func() -> String: return "DETAILED" if Game.pbr else "SIMPLE", func(_d: int) -> void:
		Game.pbr = not Game.pbr
		_go(true), 470))
	for r: Array in [["ENGINE SOUND", "engine_vol"], ["CRASH SOUND", "crash_vol"], ["MENU SOUND", "ui_vol"]]:
		v.add_child(Kit.Stepper.new(r[0], func() -> String: return "%d" % App.get(r[1]), func(d: int) -> void:
			App.set(r[1], clampi(App.get(r[1]) + d, 0, 10))
			App.mix(), 470))
	v.add_child(Kit.Stepper.new("VIBRATION", func() -> String: return on.call(App.rumble_on), func(_d: int) -> void:
		App.rumble_on = not App.rumble_on
		App.rumble(0.5, 0.8, 0.3), 470))
	v.add_child(Kit.Stepper.new("AUTO UPDATE", func() -> String: return on.call(App.auto_update), func(_d: int) -> void:
		App.auto_update = not App.auto_update
		if App.auto_update:
			Updater.check(), 470))
	var done := Kit.Btn.new("DONE", 30, true)
	done.pressed.connect(open.bind("main"))
	v.add_child(done)
	first.as_home()
	var sheet := Control.new()
	sheet.mouse_filter = Control.MOUSE_FILTER_IGNORE
	sheet.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	sheet.draw.connect(func() -> void:
		var o := Vector2(maxf(640.0, sheet.size.x - 560.0), 132)
		Kit.quad(sheet, Rect2(o, Vector2(480, 432)), Color(Kit.INK, 0.86), 0.06)
		Kit.text(sheet, o + Vector2(36, 50), {"keys": "KEYBOARD", "pad": "CONTROLLER", "touch": "TOUCH"}[App.device], 32, Kit.GOLD, HORIZONTAL_ALIGNMENT_LEFT, -1, Kit.title, false)
		var rows: Array
		if App.touching():
			rows = [["AUTO", "GAS IS AUTOMATIC"], ["< >", "STEER"], ["BRAKE", "BRAKE, THEN REVERSE"], ["SLAM", "RAM THE CAR AHEAD"], ["FLIP", "BACK ON YOUR WHEELS"], ["CAM", "CHANGE VIEW"], ["BODY", "SEE THE SOFT BODY"]]
		else:
			rows = [[App.key("gas"), "GAS"], [App.key("brake"), "BRAKE, THEN REVERSE"], [App.key("steer"), "STEER"], [App.key("slam"), "SLAM"], [App.key("unstick"), "BACK ON YOUR WHEELS"], [App.key("camera"), "CHANGE VIEW"], [App.key("beams"), "SEE THE SOFT BODY"], [App.key("pause"), "PAUSE"]]
			if App.device == "pad":
				rows.append([App.key("look"), "LOOK AROUND"])
		for i in rows.size():
			var y := o.y + 96 + i * 38
			Kit.cap(sheet, Vector2(o.x + 34, y), rows[i][0], 19)
			Kit.text(sheet, Vector2(o.x + 196, y), rows[i][1], 20, Kit.BONE, HORIZONTAL_ALIGNMENT_LEFT, -1, null, false)
		if not App.touching() and App.device != "pad":
			Kit.text(sheet, o + Vector2(36, 414), "PLUG IN A CONTROLLER ANY TIME. IT JUST WORKS.", 15, Color(Kit.BONE, 0.6), HORIZONTAL_ALIGNMENT_LEFT, -1, null, false))
	_page.add_child(sheet)


# --- Painted bits -----------------------------------------------------------

## The car's name plate, bottom right.
func _draw_plate(on: Control) -> void:
	if screen not in ["main", "garage"]:
		return
	var col: Color = Game.LIVERY_COLOR[Game.livery]
	var name_: String = Game.LIVERY_NAMES[Game.livery]
	var num := name_.get_slice(" ", 0)
	var word := name_.substr(num.length() + 1)
	var w := maxf(Kit.width(word, 34, Kit.title) + 60.0, 230.0)
	var o := on.size - Vector2(w + 74.0, 178.0)
	Kit.quad(on, Rect2(o + Vector2(0, 58), Vector2(w, 52)), Color(Kit.INK, 0.90))
	Kit.quad(on, Rect2(o + Vector2(-14, 58), Vector2(10, 52)), col)
	Kit.text(on, o + Vector2(24, 96), word, 34, Kit.BONE, HORIZONTAL_ALIGNMENT_LEFT, -1, Kit.title, false)
	Kit.text(on, o + Vector2(6, 48), num, 74, col, HORIZONTAL_ALIGNMENT_LEFT, -1, Kit.title)


func _draw_bar(on: Control) -> void:
	var sz := on.size
	on.draw_rect(Rect2(0, sz.y - 46, sz.x, 46), Color(Kit.INK, 0.92))
	on.draw_rect(Rect2(0, sz.y - 46, sz.x, 3), Kit.GOLD)
	if not App.touching():
		var list := [[App.key("slam") if App.device == "pad" else "ENTER", "SELECT"]]
		if screen != "main":
			list.append([App.key("back"), "BACK"])
		if screen in ["race", "garage", "settings"]:
			list.append(["< >", "CHANGE"])
		Kit.hints(on, Vector2(78, sz.y - 15), list)
	elif screen == "main":
		Kit.text(on, Vector2(78, sz.y - 15), "CONTROLLERS WORK TOO: JUST PAIR ONE", 16, Color(Kit.BONE, 0.6), HORIZONTAL_ALIGNMENT_LEFT, -1, null, false)
	var t := "VERSION %s" % ProjectSettings.get_setting("application/config/version")
	if Updater.build() > 0:
		t += "  BUILD %d" % Updater.build()
	match Updater.state:
		Updater.CHECKING:
			t = "CHECKING FOR UPDATES"
		Updater.DOWNLOADING:
			t = "DOWNLOADING UPDATE  %d%%" % int(Updater.progress() * 100.0)
			on.draw_rect(Rect2(sz.x - 300, sz.y - 7, 260, 4), Color(1, 1, 1, 0.2))
			on.draw_rect(Rect2(sz.x - 300, sz.y - 7, 260 * Updater.progress(), 4), Kit.HOT)
		Updater.READY:
			t = "UPDATE READY"
		Updater.CURRENT:
			t += "  UP TO DATE"
		Updater.FAILED:
			t += "  " + Updater.note
		_:
			t += "  " + Updater.note
	Kit.text(on, Vector2(sz.x - 640, sz.y - 15), t, 16, Color(Kit.BONE, 0.75), HORIZONTAL_ALIGNMENT_RIGHT, 600, null, false)


func _process(_dt: float) -> void:
	if Updater.state == Updater.DOWNLOADING:
		_bar.queue_redraw()


## Where the camera should sit: yaw, distance, height, sideways shift
func view(t: float) -> Array:
	match screen:
		"garage":
			return [t * 0.35, 6.2, 1.35, -1.15]
		"race":
			return [2.75 + sin(t * 0.12) * 0.2, 10.5, 3.4, -2.6]
		"settings":
			return [0.9 + sin(t * 0.15) * 0.15, 8.0, 1.2, -1.2]
	return [2.52 + sin(t * 0.16) * 0.24, 6.7, 0.95, -1.15]


class ArenaCard extends Button:
	const NOTE := ["BANKED ASPHALT.  FLAT OUT.", "MUD, JUMPS AND RAM PLOWS."]
	var i := 0
	var _t := 0.0
	var _pic: Texture2D ## held here: a texture only the draw call knew would be freed before it drew

	func _init(n: int) -> void:
		i = n
		_pic = load("res://assets/ui/arena_%d.jpg" % n)
		custom_minimum_size = Vector2(348, 236)
		for s: String in ["normal", "hover", "pressed", "focus", "hover_pressed"]:
			add_theme_stylebox_override(s, StyleBoxEmpty.new())
		focus_entered.connect(func() -> void: App.click("move"))
		pressed.connect(func() -> void: App.click("ok"))

	func _process(dt: float) -> void:
		_t = lerpf(_t, 1.0 if has_focus() and not App.touching() else 0.0, 1.0 - exp(-14.0 * dt))
		queue_redraw()

	func _draw() -> void:
		var mine := Game.arena == i
		var h := 186.0
		var k := h * Kit.LEAN * 0.5
		var r := Rect2(k, 0, size.x - k * 2.0, h)
		Kit.quad(self, r.grow(5.0 + _t * 3.0), Kit.GOLD if mine else Kit.BONE if _t > 0.3 else Color(Kit.INK, 0.8))
		var p := PackedVector2Array([Vector2(r.position.x + k, 0), Vector2(r.end.x + k, 0), Vector2(r.end.x - k, h), Vector2(r.position.x - k, h)])
		var uv := PackedVector2Array()
		for q in p:
			uv.append(Vector2(q.x / size.x, q.y / h))
		var c := Color.WHITE if mine or _t > 0.3 else Color(0.62, 0.62, 0.66)
		draw_colored_polygon(p, c, uv, _pic)
		Kit.quad(self, Rect2(r.position.x - k * 0.75, h - 44, 250, 40), Kit.GOLD if mine else Color(Kit.INK, 0.9))
		draw_string(Kit.title, Vector2(r.position.x + 2, h - 14), Game.ARENAS[i], HORIZONTAL_ALIGNMENT_LEFT, -1, 25, Kit.INK if mine else Kit.BONE)
		var b: int = App.best.get(str(i), 0)
		draw_string(Kit.cond, Vector2(0, h + 32), NOTE[i], HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(Kit.BONE, 0.8))
		if b > 0:
			draw_string(Kit.cond, Vector2(0, h + 32), "BEST %d" % b, HORIZONTAL_ALIGNMENT_RIGHT, size.x - k * 2.0, 16, Kit.GOLD)
