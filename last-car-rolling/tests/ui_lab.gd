extends SceneTree
## Walks the whole interface with a pretend controller:
## godot --headless --path . --fixed-fps 60 -s tests/ui_lab.gd -- --test

var bad := 0

func _init() -> void:
	_go.call_deferred()

func wait(n: int) -> void:
	for i in n:
		await physics_frame

func press(b: int, hold := 3) -> void:
	for down in [true, false]:
		var e := InputEventJoypadButton.new()
		e.button_index = b
		e.pressed = down
		e.pressure = 1.0 if down else 0.0
		Input.parse_input_event(e)
		await wait(hold)

func axis(a: int, v: float) -> void:
	var e := InputEventJoypadMotion.new()
	e.axis = a
	e.axis_value = v
	Input.parse_input_event(e)

func ok(c: bool, t: String) -> void:
	print("  ok    " if c else "  FAIL  ", t)
	bad += 0 if c else 1

func focus() -> String:
	var f := root.gui_get_focus_owner()
	return "-" if f == null else f.caption if "caption" in f and f.caption != "" else f.text if f is Button else "?"

func screen() -> String:
	return load("res://scripts/menu.gd").screen

func _go() -> void:
	await process_frame # autoloads exist from here on
	change_scene_to_file("res://main.tscn")
	var app: Node = root.get_node("App")
	await wait(20)
	root.gui_release_focus()
	await press(JOY_BUTTON_DPAD_DOWN)
	ok(app.device == "pad", "switches to controller prompts")
	ok(focus() != "-", "lost focus is recovered: " + focus())
	for i in 8:
		if focus() == "GARAGE":
			break
		await press(JOY_BUTTON_DPAD_DOWN)
	await press(JOY_BUTTON_A)
	await wait(20)
	ok(screen() == "garage", "A opens the garage")
	var was: int = Game.livery
	await press(JOY_BUTTON_DPAD_RIGHT)
	ok(Game.livery != was and current_scene.player.livery == Game.livery, "d-pad right repaints the car")
	await press(JOY_BUTTON_B)
	ok(screen() == "main", "B goes back")
	await wait(20)
	axis(JOY_AXIS_LEFT_Y, 1.0)
	await wait(4)
	axis(JOY_AXIS_LEFT_Y, 0.0)
	await wait(4)
	ok(focus() == "GARAGE", "stick moves the selection: " + focus())
	await press(JOY_BUTTON_DPAD_UP)
	await press(JOY_BUTTON_A)
	await wait(20)
	ok(screen() == "race" and focus() == "START ENGINES", "race setup is ready to go")
	await press(JOY_BUTTON_DPAD_UP)
	var str_was: int = Game.strength_i
	await press(JOY_BUTTON_DPAD_RIGHT)
	ok(Game.strength_i != str_was, "stepper changes the value")
	Game.field_size = 2
	await press(JOY_BUTTON_DPAD_DOWN)
	await press(JOY_BUTTON_A)
	await wait(60)
	ok(not Game.in_menu and current_scene.state == 0, "race starts")
	var race := current_scene
	while race.state == 0:
		await physics_frame
	axis(JOY_AXIS_TRIGGER_RIGHT, 1.0)
	await wait(90)
	ok(race.player.speed() > 5.0, "right trigger is gas")
	axis(JOY_AXIS_LEFT_X, 0.6)
	await wait(12)
	ok(race.player.steer < -0.05, "stick right steers right: %.2f" % race.player.steer)
	axis(JOY_AXIS_LEFT_X, 0.0)
	await wait(12)
	await press(JOY_BUTTON_DPAD_LEFT, 12)
	var s := 0.0
	var e := InputEventJoypadButton.new()
	e.button_index = JOY_BUTTON_DPAD_LEFT
	e.pressed = true
	Input.parse_input_event(e)
	await wait(12)
	s = race.player.steer
	ok(s > 0.2, "d-pad left steers: %.2f" % s)
	var e2 := e.duplicate()
	e2.pressed = false
	Input.parse_input_event(e2)
	await press(JOY_BUTTON_START)
	ok(paused, "start pauses")
	await press(JOY_BUTTON_B)
	ok(not paused, "B resumes")
	Input.joy_connection_changed.emit(app.pad_id, false)
	await wait(3)
	ok(paused, "pulling the controller out pauses")
	await press(JOY_BUTTON_DPAD_DOWN)
	for i in 8:
		if focus() == "MAIN MENU":
			break
		await press(JOY_BUTTON_DPAD_DOWN)
	await press(JOY_BUTTON_A)
	await wait(30)
	ok(Game.in_menu and not paused, "back to the main menu")
	axis(JOY_AXIS_TRIGGER_RIGHT, 0.0)
	print("FAILS ", bad)
	quit(bad)
