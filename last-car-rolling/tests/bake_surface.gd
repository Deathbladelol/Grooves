extends SceneTree
## Draws the ground-cover maps that the tyres, the spray and the ground shaders all
## read: R = standing water, G = mud (Junkyard) or dust (Speedway).
## Run after changing a track shape: godot --headless --path . -s tests/bake_surface.gd

const W := 2048
const H := 64

func _init() -> void:
	var noise: Image = Image.load_from_file("res://assets/textures/noise.png")
	noise.convert(Image.FORMAT_RGB8)
	for arena in 2:
		Game.arena = arena
		var soft := SoftCars.new()
		var t := Track.create(soft)
		var img := Image.create(W, H, false, Image.FORMAT_RGB8)
		var wet := 0
		for x in W:
			var s := (x + 0.5) / W * Track.LENGTH
			for y in H:
				var d := (y + 0.5) / H * 2.0 * Track.HALF_WIDTH - Track.HALF_WIDTH
				var p := Track.flat_point(s, d)
				var water := 0.0
				var loose := 0.0
				if arena == 1:
					var big := _at(noise, p * 0.021)
					var mid := _at(noise, p * 0.11)
					var level := big.r * 0.75 + mid.r * 0.10 - 0.08
					for q: Array in Junkyard.PUDDLES: # the big ones, placed by hand on the racing line
						var e := Vector2(Track.delta_s(q[0] * Track.LENGTH, s) / q[2], (d - q[1]) / q[3]).length() + (mid.g - 0.5) * 0.9
						level = maxf(level, 0.62 - e * 0.16)
					for b: Array in Track.bumps:
						if absf(Track.delta_s(b[0], s)) < 14.0 and d > b[4] - 1.0 and d < b[5] + 1.0:
							level = 0.0
					water = smoothstep(0.43, 0.52, level)
					loose = clampf(0.45 + big.g * 0.5 + smoothstep(0.30, 0.45, level) * 0.25, 0.0, 1.0) * (1.0 - water * 0.6)
				else:
					var n := _at(noise, Vector3(s * 0.03, 0, d * 0.09))
					loose = clampf((smoothstep(7.2, 10.6, d) * 0.6 + smoothstep(-8.6, -10.6, d) * 0.55) * (0.5 + n.r), 0.0, 0.8)
				wet += 1 if water > 0.5 else 0
				img.set_pixel(x, y, Color(water, loose, 0))
		img.save_png("res://assets/textures/surface_%d.png" % arena)
		print("arena %d: %.0f%% under water" % [arena, 100.0 * wet / (W * H)])
		t.free()
	quit()

func _at(i: Image, p: Vector3) -> Color:
	var u := fposmod(p.x, 1.0) * i.get_width()
	var v := fposmod(p.z, 1.0) * i.get_height()
	var x := int(u)
	var y := int(v)
	var w := i.get_width()
	var h := i.get_height()
	return i.get_pixel(x % w, y % h).lerp(i.get_pixel((x + 1) % w, y % h), u - x).lerp(i.get_pixel(x % w, (y + 1) % h).lerp(i.get_pixel((x + 1) % w, (y + 1) % h), u - x), v - y)
