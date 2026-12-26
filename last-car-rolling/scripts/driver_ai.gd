class_name DriverAI
extends RefCounted
## Holds a lane, dodges wrecks, drafts, and picks fights.

var car: Car
var aggression := 0.5
var skill := 1.0
var corner_speed := 99.0

var _lane := 0.0
var _home_lane := 0.0
var _think := 0.0
var _stuck := 0.0
var _reverse := 0.0


func _init(c: Car, a: float, s: float) -> void:
	car = c
	aggression = a
	skill = s
	_home_lane = randf_range(-6.5, 4.0)
	_lane = c.track_d


func tick(dt: float) -> void:
	if car.is_wreck or not car.live:
		return
	_think -= dt
	if _think <= 0.0:
		_think = randf_range(0.12, 0.25)
		_pick_lane()
	_unstick(dt)
	var look := 9.0 + car.speed() * 0.55
	var to := Track.point(car.track_s + look, _lane) - car.pos()
	var f := car.forward()
	var err := Vector3(f.x, 0, f.z).normalized().signed_angle_to(Vector3(to.x, 0, to.z).normalized(), Vector3.UP)
	if _reverse > 0.0:
		_reverse -= dt
		car.throttle = -1.0
		car.steer = signf(err) # reversing swings the nose the other way
		return
	car.steer = clampf(err * 3.4, -1.0, 1.0)
	car.throttle = 1.0 if absf(err) < 0.7 else 0.5
	if car.speed() > corner_speed:
		var ahead := absf(Track.outward(car.track_s + car.speed() * 0.9).z) < 0.98
		if ahead or absf(Track.outward(car.track_s).z) < 0.98:
			car.throttle = -0.7 if car.speed() > corner_speed + 2.5 else 0.0
	if _about_to_rear_end():
		car.throttle = -0.4


func _about_to_rear_end() -> bool:
	if car.slam_left > 0.0:
		return false
	for c in car.field:
		if c == car or absf(c.track_d - car.track_d) > 2.1:
			continue
		var gap := Track.delta_s(car.track_s, c.track_s) - 4.8
		var closing := car.speed() - c.speed()
		if gap > -1.0 and closing > 0.0 and gap < 0.8 + closing * 0.5:
			return true
	return false


func _pick_lane() -> void:
	# Drivers get meaner as the race goes on.
	var temper := aggression * lerpf(0.55, 1.0, clampf(car.progress / (Track.LENGTH * 2.0), 0.0, 1.0))
	var want := _home_lane
	var victim: Car = null
	var nearest := 28.0
	for c in car.field:
		if c == car or c.is_wreck:
			continue
		var gap := Track.delta_s(car.track_s, c.track_s)
		if gap > 3.0 and gap < nearest and absf(c.track_d - car.track_d) < 7.0:
			nearest = gap
			victim = c
		elif absf(gap) < 3.5 and absf(c.track_d - car.track_d) < 5.0 and randf() < temper * 0.55:
			want = c.track_d
	if victim:
		if car.draft < 0.9 or randf() < temper:
			want = victim.track_d
		elif nearest < 11.0:
			want = victim.track_d + (4.0 if victim.track_d < 0.0 else -4.0)
		if nearest < 13.0 and car.draft > lerpf(0.95, 0.5, temper) and absf(victim.track_d - car.track_d) < 1.8 and randf() < temper * 0.8:
			car.try_slam()
	_lane = clampf(_dodge(want), 2.0 - Track.HALF_WIDTH, Track.HALF_WIDTH - 2.5)


## Nearest lane to `want` with no wreck in it.
func _dodge(want: float) -> float:
	var blocked: Array[float] = []
	for c in car.field:
		if c != car and (c.is_wreck or c.speed() < 8.0):
			var gap := Track.delta_s(car.track_s, c.track_s)
			if gap > -3.0 and gap < 65.0:
				blocked.append(c.track_d)
	for o in Track.obstacles:
		var gap := Track.delta_s(car.track_s, o.x)
		if gap > -4.0 and gap < 70.0:
			blocked.append(o.y)
	if blocked.is_empty():
		return want
	var best := want
	var best_cost := INF
	for i in int(Track.HALF_WIDTH * 2.0 - 3.0):
		var d := 2.0 - Track.HALF_WIDTH + i
		var cost := absf(d - want) * 0.3 + absf(d - car.track_d) * 0.5
		for b in blocked:
			cost += maxf(0.0, 4.8 - absf(d - b)) * 20.0
		if cost < best_cost:
			best_cost = cost
			best = d
	return best


func _unstick(dt: float) -> void:
	if car.speed() < 3.0:
		_stuck += dt
	elif _reverse <= 0.0:
		_stuck = maxf(0.0, _stuck - dt * 2.0)
	if _stuck > 1.5 and _reverse <= 0.0:
		_reverse = 1.3
	if _stuck > 6.0:
		_stuck = 0.0
		_reverse = 0.0
		car.request_reset()
