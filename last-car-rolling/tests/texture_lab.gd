extends SceneTree
## The TEXTURES setting can change between races: godot --headless --path . --fixed-fps 60 -s tests/texture_lab.gd -- --test

func _init() -> void:
	_go.call_deferred()

func _go() -> void:
	await process_frame
	var bad := 0
	for step: Array in [[true, 1], [false, 1], [true, 0], [false, 0], [true, 1]]:
		Game.pbr = step[0]
		Game.arena = step[1]
		Game.in_menu = false
		change_scene_to_file("res://main.tscn")
		for i in 20:
			await process_frame
		var paint: String = current_scene.player._paint.shader.resource_path
		var wheel: StandardMaterial3D = Car._wheel.surface_get_material(0)
		var ok: bool = paint.contains("_pbr") == Game.pbr and wheel.normal_enabled == Game.pbr
		bad += 0 if ok else 1
		print("  ok    " if ok else "  FAIL  ", "arena %d, %s textures" % [Game.arena, "detailed" if Game.pbr else "simple"])
	quit(bad)
