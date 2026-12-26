extends SceneTree
## Updater check against tests/update_server.py (port 8765):
## godot --headless --path . -s tests/update_lab.gd -- --test

var bad := 0

func _init() -> void:
	_go.call_deferred()

func ok(c: bool, t: String) -> void:
	print("  ok    " if c else "  FAIL  ", t)
	bad += 0 if c else 1

func run(u: Node, path: String) -> void:
	u._api = "http://127.0.0.1:8765" + path
	u.state = u.IDLE
	u.check()
	for i in 600:
		await create_timer(0.02).timeout
		if u.state not in [u.CHECKING, u.DOWNLOADING]:
			return

func _go() -> void:
	await process_frame
	var u: Node = root.get_node("Updater")
	u._clear()
	await run(u, "/other")
	ok(u.state == u.CURRENT, "ignores the other games' releases")
	await run(u, "/none")
	ok(u.state == u.CURRENT, "no releases at all is fine")
	await run(u, "/broken")
	ok(u.state == u.FAILED, "server error: carries on, says so")
	await run(u, "/tampered")
	ok(u.state == u.FAILED and DirAccess.get_files_at("user://update").is_empty(), "wrong checksum is thrown away")
	await run(u, "/cut")
	ok(u.state == u.FAILED, "wrong size is thrown away")
	root.get_node("App").auto_update = false
	await run(u, "/new")
	ok(u.state == u.IDLE and u.latest == 9, "auto update off: only tells you")
	root.get_node("App").auto_update = true
	await run(u, "/new")
	ok(u.state == u.READY and FileAccess.file_exists("user://update/build-9.apk"), "newest build downloaded and checked")
	var t := FileAccess.get_modified_time("user://update/build-9.apk")
	await create_timer(1.1).timeout
	await run(u, "/new")
	ok(u.state == u.READY and FileAccess.get_modified_time("user://update/build-9.apk") == t, "not downloaded twice")
	u._clear()
	print("FAILS ", bad)
	quit(bad)
