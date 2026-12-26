extends SceneTree
## Two-thumb touch check: godot --headless --path . -s tests/touch_lab.gd -- --touch --test

func _init() -> void:
	Game.in_menu = false
	Game.field_size = 2
	_go.call_deferred()

func tap(i: int, p: Vector2, down: bool) -> void:
	var e := InputEventScreenTouch.new()
	e.index = i
	e.position = p
	e.pressed = down
	Input.parse_input_event(e)

func _go() -> void:
	await process_frame # autoloads exist from here on
	change_scene_to_file("res://main.tscn")
	for i in 10:
		await process_frame
	var race := current_scene
	var pad: Control = race.find_children("*", "TouchPad", true, false)[0]
	var xf: Transform2D = pad.get_viewport().get_screen_transform()
	var pads: Dictionary = pad._pads()
	while race.state == 0:
		await physics_frame
	for i in 60:
		await physics_frame
	var bad := 0
	var moved: bool = race.player.speed() > 4.0
	tap(0, xf * (pads.left[0] as Vector2), true)
	tap(1, xf * (pads.brake[0] as Vector2), true)
	for i in 12:
		await physics_frame
	var both: bool = race.player.steer > 0.3 and race.player.throttle < 0.0
	var d := InputEventScreenDrag.new()
	d.index = 0
	d.position = xf * (pads.right[0] as Vector2)
	Input.parse_input_event(d)
	tap(1, xf * (pads.brake[0] as Vector2), false)
	for i in 40:
		await physics_frame
	var slid: bool = race.player.steer < -0.3 and race.player.throttle > 0.0
	tap(0, d.position, false)
	for i in 40:
		await physics_frame
	var free: bool = absf(race.player.steer) < 0.05
	for c: Array in [[moved, "auto gas"], [both, "steer + brake together"], [slid, "slide thumb to the other side"], [free, "let go centres steering"]]:
		print("  ok    " if c[0] else "  FAIL  ", c[1])
		bad += 0 if c[0] else 1
	quit(bad)
