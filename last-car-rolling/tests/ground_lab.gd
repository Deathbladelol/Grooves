extends SceneTree
## Tyres against mud, water and loose junk: godot --headless --path . --fixed-fps 60 -s tests/ground_lab.gd

var fails := 0

func check(ok: bool, what: String) -> void:
	print(("  ok    " if ok else "  FAIL  ") + what)
	if not ok:
		fails += 1

func lab(water: int, loose: int) -> SoftCars:
	var w := SoftCars.new()
	w.set_strength(Game.STRENGTHS[1][1])
	w.set_body(Game.STRENGTHS[1][2], Game.STRENGTHS[1][3])
	w.set_track(400.0, 90.0, 13.0, 0.0, 0.0)
	w.set_surface(PackedByteArray([water, loose, water, loose, water, loose, water, loose]), 2, 2)
	return w

func car(w: SoftCars, v: float) -> int:
	var c := w.add_car(Transform3D(Basis(Vector3.UP, -PI / 2), Vector3(-300, w.track_height(100.0, 0.0) + 0.02, 90)))
	w.kick(c, Vector3(v, 0, 0))
	return c

func coast(water: int, loose: int) -> float:
	var w := lab(water, loose)
	var c := car(w, 25.0)
	for i in 120:
		w.set_input(c, 0, 0, 0)
		w.step(1 / 60.0)
	return w.get_velocity(c).length()

func launch(loose: int) -> Array:
	var w := lab(0, loose)
	var c := car(w, 0.0)
	var spin := 0.0
	for i in 240:
		w.set_input(c, 1, 0, 0)
		w.step(1 / 60.0)
		var q := w.get_wheels(c)
		spin = maxf(spin, maxf(q[2 * 12 + 10], q[3 * 12 + 10]))
	return [w.get_velocity(c).length(), spin]

func turn(water: int, loose: int) -> float:
	var w := lab(water, loose)
	var c := car(w, 27.0)
	for i in 60:
		w.set_input(c, 0.4, 0.6, 0)
		w.step(1 / 60.0)
	return absf(w.get_velocity(c).z)

func _init() -> void:
	var a := [coast(0, 0), coast(0, 255), coast(255, 0)]
	print("coasting 2 s from 25 m/s: dry %.1f  mud %.1f  water %.1f" % a)
	check(a[1] < a[0] - 0.4 and a[2] < a[1], "mud drags, water drags more")
	var l := [launch(0), launch(255)]
	print("flat out 4 s: dry %.1f m/s, wheelspin %.1f   mud %.1f m/s, wheelspin %.1f" % [l[0][0], l[0][1], l[1][0], l[1][1]])
	check(l[1][1] > 2.0 and l[1][0] > 18.0 and l[1][0] < l[0][0], "wheels spin in mud but the car still goes")
	var t := [turn(0, 0), turn(0, 255), turn(255, 0)]
	print("sideways speed after 1 s of steering: dry %.1f  mud %.1f  water %.1f" % t)
	check(t[0] > t[1] and t[1] > t[2], "mud turns less than tarmac, deep water least")

	for v: float in [12.0, 30.0]:
		var w := lab(0, 128)
		var c := car(w, v)
		var o := w.get_transform(c).origin
		for k in 5:
			w.add_prop(0, o + Vector3(16, 0.10 + k * 0.19, 0.1), k, 0.33, 0.19, 11.0)
		w.add_prop(1, o + Vector3(17.2, 0.45, 0.5), 0.0, 0.29, 0.88, 24.0)
		for i in 10:
			w.step(1 / 60.0)
		check(not w.props_moving(), "junk rests until touched")
		var knocks := 0
		var low := 9.0
		var high := 0.0
		for i in 420:
			w.set_input(c, 0.0, 0, 0)
			w.step(1 / 60.0)
			knocks += w.get_knocks().size()
			for kind in 2:
				var b := w.get_props(kind)
				for j in b.size() / 12:
					low = minf(low, b[j * 12 + 7])
					high = maxf(high, b[j * 12 + 7])
		var b := w.get_props(1)
		var d := w.get_damage(c)
		print("through a stack at %d m/s: %d knocks, barrel moved %.1f m, heights %.2f..%.2f, car leaves at %.1f, engine %.2f, upright %.2f, still moving %s" % [v, knocks, b[3] - o.x - 17.2, low, high, w.get_velocity(c).length(), d[0], d[7], w.props_moving()])
		check(knocks > 0 and b[3] - o.x > 19.0, "junk flies when hit")
		check(low > -0.2 and high < 14.0, "junk stays above ground and in the yard")
		check(d[0] < 0.25 and d[7] > 0.9, "car drives on, upright")
	print("FAILS: %d" % fails)
	quit(fails)
