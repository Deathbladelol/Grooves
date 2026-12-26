class_name Kit
## The look: leaning slabs, race-tape stripes, two typefaces, four colours.

const INK := Color("0d0e13")
const BONE := Color("f3ead7")
const GOLD := Color("f7b900")
const HOT := Color("ff4d14")
const LEAN := 0.22

static var title: Font = load("res://assets/fonts/RacingSansOne-Regular.ttf")
static var cond: Font = load("res://assets/fonts/Anton-Regular.ttf")


static func slab(c: Color, border := Color.TRANSPARENT, lean := LEAN) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = c
	s.skew = Vector2(lean, 0)
	s.content_margin_left = 30
	s.content_margin_right = 26
	s.content_margin_top = 5
	s.content_margin_bottom = 7
	if border.a > 0.0:
		s.border_color = border
		s.border_width_left = 7
	s.anti_aliasing = true
	return s


static func label(t: String, size: int, c := BONE, font: Font = null) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_override("font", font if font else cond)
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", c)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


static func quad(on: CanvasItem, r: Rect2, c: Color, lean := LEAN) -> void:
	var k := r.size.y * lean * 0.5
	on.draw_colored_polygon(PackedVector2Array([r.position + Vector2(k, 0), Vector2(r.end.x + k, r.position.y), r.end - Vector2(k, 0), Vector2(r.position.x - k, r.end.y)]), c)


## Two rows of chequers, leaning with everything else.
static func chequers(on: CanvasItem, p: Vector2, n: int, s: float, c: Color) -> void:
	for y in 2:
		for x in n:
			if (x + y) % 2 == 0:
				quad(on, Rect2(p + Vector2(x * s - y * s * LEAN, y * s), Vector2(s, s)), Color(c, c.a * (1.0 - float(x) / n)))


static func text(on: CanvasItem, p: Vector2, t: String, size: int, c := BONE, align := HORIZONTAL_ALIGNMENT_LEFT, w := -1.0, font: Font = null, outline := true) -> void:
	var f := font if font else cond
	if outline:
		on.draw_string_outline(f, p, t, align, w, size, maxi(4, size / 8), Color(0, 0, 0, 0.55 * c.a))
	on.draw_string(f, p, t, align, w, size, c)


static func width(t: String, size: int, font: Font = null) -> float:
	return (font if font else cond).get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x


## A button cap: the thing to press, whatever is in the player's hands. Returns its width.
static func cap(on: CanvasItem, p: Vector2, t: String, size: int) -> float:
	var w := width(t, size)
	var face := {"A": Color("5fb233"), "B": Color("d83a2b"), "X": Color("2f74d0"), "Y": Color("e6b412")}
	if App.device == "pad" and App.pad_style == "xbox" and face.has(t):
		var r := size * 0.78
		on.draw_circle(p + Vector2(r, -size * 0.40), r, face[t])
		on.draw_string(cond, p + Vector2(r - w * 0.5, 0), t, HORIZONTAL_ALIGNMENT_LEFT, -1, size, Color.WHITE)
		return r * 2.0
	var box := Rect2(p + Vector2(0, -size * 1.08), Vector2(w + size * 0.8, size * 1.4))
	on.draw_rect(box, BONE)
	on.draw_rect(Rect2(box.position + Vector2(0, box.size.y - 3), Vector2(box.size.x, 3)), Color(0, 0, 0, 0.35))
	on.draw_string(cond, p + Vector2(size * 0.4, 0), t, HORIZONTAL_ALIGNMENT_LEFT, -1, size, INK)
	return box.size.x


## [["key", "WORDS"], ...] in a row.
static func hints(on: CanvasItem, p: Vector2, list: Array, size := 17) -> float:
	var x := p.x
	for h: Array in list:
		x += cap(on, Vector2(x, p.y), h[0], size) + 9.0
		text(on, Vector2(x, p.y), h[1], size, Color(BONE, 0.92))
		x += width(h[1], size) + 26.0
	return x - p.x


## A leaning button that lunges when it is picked.
class Btn extends Button:
	var home := false
	var big := false
	var _t := 0.0

	func _init(txt: String, size: int, hot := false) -> void:
		text = txt
		big = hot
		alignment = HORIZONTAL_ALIGNMENT_LEFT
		add_theme_font_override("font", Kit.title if hot else Kit.cond)
		add_theme_font_size_override("font_size", size)
		var rest := Kit.slab(Color(Kit.INK, 0.84), Color(Kit.GOLD if hot else Kit.BONE, 0.9 if hot else 0.35))
		var lit := Kit.slab(Kit.GOLD, Kit.HOT)
		for s: Array in [["normal", rest], ["hover", lit], ["focus", lit], ["pressed", Kit.slab(Kit.HOT, Kit.BONE)], ["hover_pressed", Kit.slab(Kit.HOT, Kit.BONE)], ["disabled", Kit.slab(Color(Kit.INK, 0.5))]]:
			add_theme_stylebox_override(s[0], s[1])
		add_theme_color_override("font_color", Kit.GOLD if hot else Kit.BONE)
		for k: String in ["font_hover_color", "font_focus_color", "font_pressed_color", "font_hover_pressed_color"]:
			add_theme_color_override(k, Kit.INK)
		focus_entered.connect(func() -> void: App.click("move"))
		mouse_entered.connect(func() -> void:
			if not App.touching():
				grab_focus())
		pressed.connect(func() -> void: App.click("ok"))

	func take_focus() -> void:
		if home and is_visible_in_tree():
			grab_focus()

	func as_home() -> Btn:
		home = true
		add_to_group("focus_home")
		if not App.touching():
			grab_focus.call_deferred()
		return self

	func _process(dt: float) -> void:
		_t = lerpf(_t, 1.0 if has_focus() and not App.touching() else 0.0, 1.0 - exp(-16.0 * dt))
		pivot_offset = Vector2(0, size.y * 0.5)
		scale = Vector2.ONE * (1.0 + _t * 0.045)


## NAME  < VALUE >   Left/right or a tap on either side changes it.
class Stepper extends Btn:
	var get_text: Callable
	var step: Callable
	var caption := ""

	func _init(name_: String, get_: Callable, step_: Callable, w := 420.0) -> void:
		super("", 22)
		caption = name_
		get_text = get_
		step = step_
		custom_minimum_size = Vector2(w, 44)

	func _gui_input(e: InputEvent) -> void:
		var way := -1 if e.is_action_pressed("ui_left") else 1 if e.is_action_pressed("ui_right") or e.is_action_pressed("ui_accept") else 0
		if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
			way = -1 if e.position.x < size.x * 0.66 and e.position.x > size.x * 0.40 else 1
			grab_focus()
		if way != 0:
			accept_event()
			App.click("ok")
			step.call(way)
			App.save_settings()
			queue_redraw()

	func _draw() -> void:
		var on := has_focus()
		var c := Kit.INK if on else Kit.BONE
		var y := size.y * 0.5 + 9.0
		draw_string(Kit.cond, Vector2(30, y), caption, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color(c, 0.95 if on else 0.6))
		var l := size.x * 0.42
		var r := size.x - 24.0
		for s: Array in [[l, -1.0], [r, 1.0]]:
			var o := Vector2(s[0], size.y * 0.5)
			draw_colored_polygon(PackedVector2Array([o + Vector2(s[1] * 9, 0), o + Vector2(-s[1] * 5, -9), o + Vector2(-s[1] * 5, 9)]), Color(c, 0.9 if on else 0.45))
		draw_string(Kit.cond, Vector2(l, y), get_text.call(), HORIZONTAL_ALIGNMENT_CENTER, r - l, 22, c)
