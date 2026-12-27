extends SceneTree
## Does the car stay put on screen when frame times wobble, as they do on a phone?
## godot --headless --path . -s tests/smooth_lab.gd -- --test

class Probe extends Node:
	var race: Node
	var got: Array[float] = []
	var last := INF
	func _process(_dt: float) -> void: # runs after everything else has moved
		OS.delay_usec(randi_range(3000, 27000))
		if race.state != 1 or race.time < 3.0 or race.player.is_wreck:
			return
		var cam: Camera3D = race._cam
		var gap: float = -(cam.global_transform.affine_inverse() * race.player.transform.origin).z
		if last != INF:
			got.append(absf(gap - last))
		last = gap

func _init() -> void:
	_go.call_deferred()

func _go() -> void:
	seed(3)
	await process_frame
	Game.in_menu = false
	Game.arena = 0
	Game.field_size = 1
	change_scene_to_file("res://main.tscn")
	await process_frame
	await process_frame
	var p := Probe.new()
	p.race = current_scene
	p.process_priority = 1000
	root.add_child(p)
	Input.action_press("gas")
	await create_timer(12.0).timeout
	p.got.sort()
	var worst := p.got[int(p.got.size() * 0.95)] * 100.0
	print("speed %.0f m/s, %d frames: car moves against the camera by %.1f cm a frame (typical), %.1f cm (bad frames)" % [current_scene.player.speed(), p.got.size(), p.got[p.got.size() / 2] * 100.0, worst])
	print("  ok    steady" if worst < 6.0 else "  FAIL  the car jumps back and forth")
	quit(0 if worst < 6.0 else 1)
