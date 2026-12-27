# Title, stage select, pause, results and the garage kiosk. Built from Godot controls so keyboard, pad, mouse and touch
# all work.
extends Control

const AMBER := Color(1.0, 0.71, 0.18)
var big: Font = load("res://assets/shared/hud_display.ttf")
var small: Font = load("res://assets/shared/hud_ui.ttf")
var box: VBoxContainer
var kiosk_bay := 0
var on_title := false

@onready var main: Node3D = get_node("/root/Main")


func _ready() -> void:
	var th := Theme.new()
	th.default_font = big
	th.default_font_size = 34
	var st := {}
	for k in ["normal", "hover", "pressed", "focus"]:
		var b := StyleBoxFlat.new()
		b.set_corner_radius_all(6)
		b.content_margin_left = 24
		b.content_margin_right = 24
		b.content_margin_top = 9
		b.content_margin_bottom = 9
		b.bg_color = {"normal": Color(0.05, 0.055, 0.07, 0.72), "hover": AMBER, "pressed": AMBER.darkened(0.2), "focus": AMBER}[k]
		st[k] = b
		th.set_stylebox(k, "Button", b)
	for k in ["font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]:
		th.set_color(k, "Button", Color(0.05, 0.05, 0.06))
	theme = th


func _page(title: String, sub: String, paused: bool) -> void:
	for c in get_children():
		c.queue_free()
	main.paused = paused
	main.core.set_paused(paused)
	main.hud.visible = false
	on_title = false
	var shade := TextureRect.new()
	var g := Gradient.new()
	g.set_color(0, Color(0.015, 0.02, 0.03, 0.88))
	g.set_color(1, Color(0.015, 0.02, 0.03, 0.0))
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.fill_to = Vector2(0.75, 0)
	shade.texture = gt
	shade.set_anchors_preset(PRESET_FULL_RECT)
	add_child(shade)
	var scroll := ScrollContainer.new()
	scroll.set_anchors_preset(PRESET_LEFT_WIDE)
	scroll.offset_left = 80
	scroll.offset_right = 640
	scroll.offset_top = 50
	scroll.offset_bottom = -30
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	add_child(scroll)
	box = VBoxContainer.new()
	box.size_flags_horizontal = SIZE_EXPAND_FILL
	box.add_theme_constant_override("separation", 10)
	scroll.add_child(box)
	_label(title, 92, Color.WHITE)
	if sub != "":
		_label(sub, 24, Color(1, 1, 1, 0.7), small)
	var gap := Control.new()
	gap.custom_minimum_size.y = 18
	box.add_child(gap)
	show()


func _label(t: String, sz: int, c: Color, f: Font = null) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_override("font", f if f else big)
	l.add_theme_font_size_override("font_size", sz)
	l.add_theme_color_override("font_color", c)
	box.add_child(l)
	return l


func _button(t: String, act: Callable, first := false) -> Button:
	var b := Button.new()
	b.text = t
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.pressed.connect(func():
		main.core.beep(990, 0.05, 0.2)
		act.call())
	b.mouse_entered.connect(b.grab_focus)
	box.add_child(b)
	if first:
		b.grab_focus.call_deferred()
	return b


func show_title() -> void:
	_page("DUSTLINE RALLY", "", false)
	on_title = true
	_button("FREE ROAM", func(): main.play("free", main._stage_of(1), 0), true)
	_button("RALLY STAGES", show_stages)
	_button("STREET RACE", func(): main.play("race", main._stage_of(1), 1))
	_button("CIRCUIT RACE", func(): main.play("race", main._stage_of(2), 0))
	_button("DRIFT", func(): main.play("drift", main._stage_of(3), 0))
	if not OS.has_feature("web"):
		_button("QUIT", func():
			main.save_game()
			get_tree().quit())


func show_stages() -> void:
	_page("RALLY STAGES", "Race five rivals, or drive alone against the clock", false)
	var list: Array = main.core.stages()
	var first := true
	for i in list.size():
		if list[i].kind != 0:
			continue
		var id := i
		_button("%s   %s" % [list[i].name, list[i].region], func(): _stage_mode(id, list[id].name), first)
		first = false
	_button("BACK", main.open_menu)


func _stage_mode(id: int, title: String) -> void:
	_page(title, main.core.stages()[id].region, false)
	_button("RACE", func(): main.play("race", id, 0), true)
	_button("TIME TRIAL", func(): main.play("trial", id, 0))
	_button("RACE AT GOLDEN HOUR", func(): main.play("race", id, 1))
	_button("RACE AT DUSK", func(): main.play("race", id, 2))
	_button("BACK", show_stages)


# the phone's back button: out of the menu page that is showing, and out of the game from the title
func go_back() -> void:
	if main.title_t < 0.0:
		_resume()
	elif on_title:
		main.save_game()
		get_tree().quit()
	else:
		main.open_menu()


func _resume() -> void:
	main.paused = false
	main.core.set_paused(false)
	main.hud.begin()
	hide()


func show_pause() -> void:
	_page("PAUSED", "", true)
	_button("RESUME", _resume, true)
	if main.state.mode != "free":
		var m: String = main.state.mode
		_button("RESTART", func(): main.play(m, main.stage, main.tod))
	_button("SPEED IN KM/H" if main.hud.mph else "SPEED IN MPH", func():
		main.hud.mph = not main.hud.mph
		main.save_game()
		show_pause())
	_button("MAIN MENU", main.open_menu)


func show_result(rows: Array, s: Dictionary) -> void:
	_page("RESULTS", "", false)
	if s.mode == "race":
		var i := 1
		for r in rows:
			_label("%d    %s    %s" % [i, r.name, main.hud.fmt(r.time) if r.finished else "%+d m" % int(r.gap)], 32, AMBER if r.player else Color.WHITE)
			i += 1
	elif s.mode == "drift":
		_label("%d points" % int(s.drift_score), 48, AMBER)
	else:
		_label(main.hud.fmt(s.time), 48, AMBER)
	var m: String = s.mode
	_button("AGAIN", func(): main.play(m, main.stage, main.tod), true)
	_button("FREE ROAM", func(): main.play("free", main._stage_of(1), 0))
	_button("MAIN MENU", main.open_menu)


func show_kiosk() -> void:
	_page("GARAGE", "Choose the cars that stand in your two bays", true)
	var bays := [main.state.bay0, main.state.bay1]
	_button("BAY %d   (tap to switch)" % (kiosk_bay + 1), func():
		kiosk_bay = 1 - kiosk_bay
		show_kiosk())
	var list: Array = main.core.cars()
	for i in list.size():
		var id := i
		var here: bool = bays[kiosk_bay] == i
		var other: bool = bays[1 - kiosk_bay] == i
		var b := _button("%s   %s" % [list[i].name, "in this bay" if here else "in the other bay" if other else String(list[i].drive).to_lower()], func():
			main.core.set_bay_car(kiosk_bay, id)
			main.core.tick(0.0)
			main.state = main.core.hud()
			main.save_game()
			show_kiosk(), here)
		b.disabled = other
	_button("DONE", _resume)
