extends SceneTree
## Headless physics checks: godot --headless --path . -s tests/crash_lab.gd

var fails := 0

func lab() -> SoftCars:
	var w := SoftCars.new()
	w.set_strength(Game.STRENGTHS[1][1]) # the STOCK car, as raced
	w.set_body(Game.STRENGTHS[1][2], Game.STRENGTHS[1][3])
	w.set_track(110.0, 90.0, 11.0, 0.10, 0.36)
	return w

func at(w: SoftCars, x: float, z: float, yaw: float) -> Transform3D: # yaw 0 = racing direction (+x) on the front straight
	return Transform3D(Basis(Vector3.UP, -PI / 2 + yaw), Vector3(x, w.track_height(x + 110.0, z - 90.0) + 0.02, z))

func fmt(a: PackedFloat32Array) -> String:
	var s := ""
	for i in 8:
		s += "%.2f " % a[i]
	return s

func check(ok: bool, what: String) -> void:
	print(("  ok    " if ok else "  FAIL  ") + what)
	if not ok:
		fails += 1

func _init() -> void:
	var w := lab()
	var c := w.add_car(at(w, 0, 85, 0))
	print(w.get_stats())
	for i in 180:
		w.step(1 / 60.0)
	var t := w.get_transform(c)
	print("rest: pos ", t.origin, " vel %.3f" % w.get_velocity(c).length(), " dmg ", fmt(w.get_damage(c)))
	check(w.get_velocity(c).length() < 0.4 and w.get_damage(c)[4] < 0.05, "sits still undamaged")

	w = lab()
	c = w.add_car(at(w, -100, 88, 0))
	for i in 240:
		w.set_input(c, 1, 0, 0)
		w.step(1 / 60.0)
		if i % 60 == 59:
			print("  t=%d speed %.1f  s,d %s  up %.2f" % [i / 60 + 1, w.get_velocity(c).length(), w.get_track_pos(c), w.get_damage(c)[7]])
	check(w.get_velocity(c).length() > 25, "accelerates")

	for v: float in [12.0, 25.0, 40.0]:
		w = lab()
		c = w.add_car(at(w, 0, 94, -PI / 2)) # nose at the outside wall
		w.kick(c, Vector3(0, 0, v))
		for i in 90:
			w.set_input(c, 0, 0, 0)
			w.step(1 / 60.0)
		print("wall %d m/s: " % v, fmt(w.get_damage(c)), " exit ", w.get_velocity(c).length())
		if v == 40.0:
			check(w.get_damage(c)[0] > 0.5 and w.get_damage(c)[4] < 0.6, "nose folds, cabin mostly survives")

	for v: float in [15.0, 30.0]:
		w = lab()
		c = w.add_car(at(w, 0, 88, PI / 2))
		var b := w.add_car(at(w, -7, 88, 0))
		w.kick(b, Vector3(v, 0, 0))
		for i in 90:
			w.step(1 / 60.0)
		print("t-bone %d m/s: victim " % v, fmt(w.get_damage(c)), " | rammer ", fmt(w.get_damage(b)))
	var gap := (w.get_transform(c).origin - w.get_transform(0 if c == 1 else 1).origin).length()
	check(gap > 1.4, "cars do not pass through each other (gap %.1f)" % gap)

	# junkyard features
	w = lab()
	w.add_bump(110.0, 9.0, 7.0, 1.3, -20.0, 20.0)
	c = w.add_car(at(w, -40, 88, 0))
	w.kick(c, Vector3(28, 0, 0))
	var top := 0.0
	for i in 150:
		w.set_input(c, 0.6, 0, 0)
		w.step(1 / 60.0)
		var o := w.get_transform(c).origin
		top = maxf(top, o.y - w.track_height(o.x + 110.0, o.z - 90.0))
	print("jump: air %.2f m, damage " % top, fmt(w.get_damage(c)))
	check(top > 0.4 and w.get_damage(c)[7] > 0.9 and w.get_damage(c)[4] < 0.1, "flies off the ramp and lands on its wheels")
	var hurt := []
	for plow: float in [1.0, 2.6]:
		w = lab()
		w.add_post(0, 88, 0.8, 1.5)
		c = w.add_car(at(w, -12, 88, 0))
		w.set_plow(c, plow)
		w.kick(c, Vector3(20, 0, 0))
		for i in 90:
			w.step(1 / 60.0)
		print("post at 20 m/s, plow x%.1f: " % plow, fmt(w.get_damage(c)), " x=%.1f" % w.get_transform(c).origin.x)
		hurt.append(w.get_damage(c)[0])
		check(w.get_transform(c).origin.x < -1.5, "stopped by the post")
	check(hurt[1] < hurt[0], "the ram plow protects the engine")

	w = lab()
	for i in 12:
		w.add_car(at(w, -60 + i * 6.0, 84 + (i % 3) * 4, 0))
	var t0 := Time.get_ticks_usec()
	for i in 240:
		for k in 12:
			w.set_input(k, 1.0, sin(i * 0.05 + k) * 0.5, 0)
		w.step(1 / 60.0)
	var ms := (Time.get_ticks_usec() - t0) / 240000.0
	print("12 cars: %.2f ms per 60 Hz frame" % ms)
	check(ms < 12.0, "fast enough")
	print("FAILS: ", fails)
	quit(fails)
