extends Node
## Always loaded (autoload "App"): saved settings, sound mix, and which kind of
## controls the player is holding right now.

signal device_changed
signal pad_lost

const FILE := "user://settings.cfg"

var device := "keys"             ## keys, pad or touch
var pad_id := 0
var pad_style := "xbox"          ## xbox, ps or switch
var engine_vol := 8              ## 0..10
var crash_vol := 9
var ui_vol := 7
var rumble_on := true
var auto_update := true
var best := {}                   ## "arena" -> best score
var just_updated := false        ## first start after a new build went in


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for b: String in ["Engine", "Crash", "World", "UI"]:
		AudioServer.add_bus()
		AudioServer.set_bus_name(AudioServer.bus_count - 1, b)
	var lim := AudioEffectHardLimiter.new()
	lim.ceiling_db = -0.8
	lim.pre_gain_db = 0.0
	AudioServer.add_bus_effect(0, lim)
	if OS.has_feature("mobile"):
		device = "touch"
		Game.high = false
		Game.field_size = 8
	if "--touch" in OS.get_cmdline_user_args():
		device = "touch"
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--device="):
			device = a.get_slice("=", 1)
	load_settings()
	mix()
	add_ui_actions()
	Input.joy_connection_changed.connect(_on_joy)
	if not Input.get_connected_joypads().is_empty():
		_on_joy(Input.get_connected_joypads()[0], true)
	get_tree().quit_on_go_back = false


## Test runs neither read nor write the player's settings.
func _dev() -> bool:
	var a := OS.get_cmdline_user_args()
	return "--auto" in a or "--menu" in a or "--test" in a


func load_settings() -> void:
	var c := ConfigFile.new()
	if _dev() or c.load(FILE) != OK:
		return
	Game.arena = clampi(c.get_value("race", "arena", 0), 0, Game.ARENAS.size() - 1)
	Game.livery = clampi(c.get_value("race", "livery", 0), 0, Game.LIVERIES.size() - 1)
	Game.laps = c.get_value("race", "laps", 5)
	Game.field_size = clampi(c.get_value("race", "field", Game.field_size), 2, 16)
	Game.strength_i = clampi(c.get_value("race", "strength", 1), 0, 2)
	Game.high = c.get_value("video", "high", Game.high)
	Game.pbr = c.get_value("video", "pbr", Game.pbr)
	engine_vol = c.get_value("audio", "engine", engine_vol)
	crash_vol = c.get_value("audio", "crash", crash_vol)
	ui_vol = c.get_value("audio", "ui", ui_vol)
	rumble_on = c.get_value("input", "rumble", true)
	auto_update = c.get_value("app", "auto_update", true)
	best = c.get_value("race", "best", {})
	var now := int(ProjectSettings.get_setting("application/config/build_number", 0))
	if now > int(c.get_value("app", "build", 0)):
		just_updated = true
		save_settings()


func save_settings() -> void:
	if _dev():
		return
	var c := ConfigFile.new()
	for v: Array in [["race", "arena", Game.arena], ["race", "livery", Game.livery], ["race", "laps", Game.laps], ["race", "field", Game.field_size],
			["race", "strength", Game.strength_i], ["race", "best", best], ["video", "high", Game.high], ["video", "pbr", Game.pbr], ["audio", "engine", engine_vol],
			["audio", "crash", crash_vol], ["audio", "ui", ui_vol], ["input", "rumble", rumble_on], ["app", "auto_update", auto_update],
			["app", "build", int(ProjectSettings.get_setting("application/config/build_number", 0))]]:
		c.set_value(v[0], v[1], v[2])
	c.save(FILE)


func mix() -> void:
	for v: Array in [["Engine", engine_vol, -9.5], ["Crash", crash_vol, -1.0], ["World", crash_vol, -6.0], ["UI", ui_vol, 0.0]]:
		var b := AudioServer.get_bus_index(v[0])
		AudioServer.set_bus_mute(b, v[1] == 0)
		AudioServer.set_bus_volume_db(b, v[2] + linear_to_db(maxf(v[1], 0.1) / 10.0) * 1.6)


# --- Controls ---------------------------------------------------------------

func _on_joy(id: int, on: bool) -> void:
	if on:
		pad_id = id
		var n := Input.get_joy_name(id).to_lower()
		pad_style = "ps" if n.contains("ps") or n.contains("sony") or n.contains("dual") or n.contains("wireless controller") and not n.contains("xbox") else "switch" if n.contains("nintendo") or n.contains("joy-con") or n.contains("switch") else "xbox"
		_use("pad")
	elif id == pad_id:
		_use("touch" if OS.has_feature("mobile") else "keys")
		pad_lost.emit()


func _use(d: String) -> void:
	if d != device:
		device = d
		device_changed.emit()


func _input(e: InputEvent) -> void:
	if e is InputEventJoypadButton or e is InputEventJoypadMotion and absf(e.axis_value) > 0.4:
		pad_id = e.device
		_use("pad")
	elif e is InputEventScreenTouch:
		_use("touch")
	elif e is InputEventKey:
		_use("keys")
	# a menu with nothing selected is a dead end on a pad: pick something
	if device == "pad" and (e is InputEventJoypadButton or e is InputEventJoypadMotion) and get_viewport().gui_get_focus_owner() == null:
		get_tree().call_group("focus_home", "take_focus")


## Android's back gesture.
func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		var e := InputEventAction.new()
		e.action = "ui_cancel" if Game.in_menu or get_tree().paused or get_tree().current_scene.state == 2 else "pause"
		e.pressed = true
		Input.parse_input_event(e)
		var up := e.duplicate()
		up.pressed = false
		Input.parse_input_event(up)


func touching() -> bool:
	return device == "touch"


## Every menu can be driven from the stick, the d-pad and the face buttons.
func add_ui_actions() -> void:
	var want := {"ui_accept": JOY_BUTTON_A, "ui_cancel": JOY_BUTTON_B, "ui_up": JOY_BUTTON_DPAD_UP, "ui_down": JOY_BUTTON_DPAD_DOWN, "ui_left": JOY_BUTTON_DPAD_LEFT, "ui_right": JOY_BUTTON_DPAD_RIGHT}
	var stick := {"ui_up": [JOY_AXIS_LEFT_Y, -1.0], "ui_down": [JOY_AXIS_LEFT_Y, 1.0], "ui_left": [JOY_AXIS_LEFT_X, -1.0], "ui_right": [JOY_AXIS_LEFT_X, 1.0]}
	for a: String in want:
		var b := InputEventJoypadButton.new()
		b.device = -1
		b.button_index = want[a]
		if not InputMap.action_has_event(a, b):
			InputMap.action_add_event(a, b)
		if stick.has(a):
			InputMap.action_set_deadzone(a, 0.5)
			var m := InputEventJoypadMotion.new()
			m.device = -1
			m.axis = stick[a][0]
			m.axis_value = stick[a][1]
			if not InputMap.action_has_event(a, m):
				InputMap.action_add_event(a, m)


## What to press, in the words of whatever the player is holding.
func key(action: String) -> String:
	if device == "pad":
		var i: int = {"slam": 0, "back": 1, "again": 2, "unstick": 3}.get(action, -1)
		if i >= 0:
			return {"xbox": ["A", "B", "X", "Y"], "ps": ["CROSS", "CIRCLE", "SQUARE", "TRIANGLE"], "switch": ["B", "A", "Y", "X"]}[pad_style][i]
		return {"gas": "RT" if pad_style == "xbox" else "R2" if pad_style == "ps" else "ZR", "brake": "LT" if pad_style == "xbox" else "L2" if pad_style == "ps" else "ZL",
			"camera": "RB" if pad_style != "ps" else "R1", "beams": "LB" if pad_style != "ps" else "L1", "pause": "START", "steer": "LEFT STICK", "look": "RIGHT STICK"}.get(action, "?")
	return {"slam": "SPACE", "again": "ENTER", "unstick": "R", "gas": "W", "brake": "S", "camera": "C", "beams": "B", "pause": "ESC", "back": "ESC", "steer": "A D", "look": ""}.get(action, "?")


func rumble(weak: float, strong: float, secs: float) -> void:
	if not rumble_on:
		return
	if device == "pad":
		Input.start_joy_vibration(pad_id, clampf(weak, 0, 1), clampf(strong, 0, 1), secs)
	elif device == "touch" and strong > 0.35:
		Input.vibrate_handheld(int(secs * 120.0), clampf(strong, 0.1, 1.0))


# --- Interface sounds -------------------------------------------------------

func click(n: String) -> void:
	var a := AudioStreamPlayer.new()
	a.stream = load("res://assets/audio/ui_%s.wav" % n)
	a.bus = "UI"
	a.pitch_scale = randf_range(0.97, 1.03)
	add_child(a)
	a.finished.connect(a.queue_free)
	a.play()
