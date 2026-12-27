# Takes pictures for checks: godot ... -- --shot=NAME --mode=free|race|drift|trial --stage=N --tod=0..2 --at=METRES
# --secs=SIMULATED_SECONDS --settle=FRAMES --cam=x,y,z,tx,ty,tz,fov
extends Node

@onready var main: Node3D = get_parent()


func _ready() -> void:
	run.call_deferred()


func run() -> void:
	var a: Dictionary = main.args
	if a.has("menu"):
		await _menu(a)
		return
	var mode: String = a.get("mode", "free")
	var kind := 1 if mode == "free" else 0
	var st: int = int(a.stage) if a.has("stage") else main._stage_of(kind)
	var t0 := Time.get_ticks_msec()
	main.load_stage(st, int(a.get("tod", "0")))
	print("stage built in %d ms" % (Time.get_ticks_msec() - t0))
	main.core.start(mode)
	main.hud.begin()
	if a.has("camera"):
		main.core.set_option("camera", int(a.camera))
	if a.has("car"):
		main.core.set_option("car", int(a.car))
	if a.has("at"):
		main.core.teleport(float(a.at), float(a.get("lat", "1.8")))
	main.core.set_option("auto_drive", true)
	var secs := float(a.get("secs", "3"))
	get_viewport().disable_3d = true
	var n := int(secs * 60.0)
	var warm := int(a.get("warm", "2"))   # drawn frames before the picture, for dust and smoke to build up
	for i in n:
		if n - i == warm:
			get_viewport().disable_3d = a.has("late")
		main.step(1.0 / 60.0)
		if n - i <= warm:
			await get_tree().process_frame
	get_viewport().disable_3d = false
	if a.has("hidehud"):
		main.hud.hide()
	main.core.set_paused(true)
	for i in int(a.get("settle", "24")):
		if i < 4 or i % 8 == 0:
			print("frame %d at %d ms" % [i, Time.get_ticks_msec() - t0])
		main.step(0.0)
		if a.has("cam"):
			var v: PackedFloat64Array = String(a.cam).split_floats(",")
			main.cam.look_at_from_position(Vector3(v[0], v[1], v[2]), Vector3(v[3], v[4], v[5]))
			main.cam.fov = v[6]
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://shots"))
	img.save_png("res://shots/%s.png" % a.shot)
	print("saved %s after %d ms, car at %s, %d draw calls, %d MB video memory (%d textures, %d meshes)" % [a.shot, Time.get_ticks_msec() - t0, main.state.pos,
		Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1048576,
		Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED) / 1048576, Performance.get_monitor(Performance.RENDER_BUFFER_MEM_USED) / 1048576])
	get_tree().quit()


# the screens a player sees first, driven the way the game itself runs
func _menu(a: Dictionary) -> void:
	main.open_menu()
	if a.menu == "stages":
		main.menu.show_stages()
	if a.menu == "touch":
		main.play("free", main._stage_of(1), 0)
		main.hud.touch_on = true
	for i in int(a.get("settle", "3")):
		main.step(0.1)
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("res://shots/%s.png" % a.shot)
	print("saved %s" % a.shot)
	get_tree().quit()
