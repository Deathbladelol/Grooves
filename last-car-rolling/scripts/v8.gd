class_name V8
## Loads the recorded engine loops once, and turns road speed into revs and gears.

const LOOPS := [["engine_1", 1624.0], ["engine_2", 2480.0], ["engine_3", 3800.0], ["engine_4", 4950.0], ["engine_5", 5600.0], ["engine_start", 0.0]]
const GEAR_TOP := [13.0, 21.0, 30.0, 44.0]  ## m/s at the limiter in each gear
const IDLE := 1150.0
const LIMIT := 6200.0

static var _loaded := false

var stream := V8Stream.new()
var rpm := IDLE
var gear := 0
var _shift := 0.0
var _last_throttle := 0.0


static func load_bank() -> void:
	if _loaded:
		return
	_loaded = true
	for i in LOOPS.size():
		var w: AudioStreamWAV = load("res://assets/audio/%s.wav" % LOOPS[i][0])
		V8Stream.load_band(i, w.data, LOOPS[i][1], w.mix_rate)


func _init(tune: float) -> void:
	load_bank()
	stream.setup(tune, AudioServer.get_mix_rate())


## speed m/s, throttle -1..1, health 0..1
func tick(dt: float, speed: float, throttle: float, slip: float, health: float, dead: bool, free_rev: bool) -> void:
	if dead:
		rpm = move_toward(rpm, 300.0, dt * 1500.0)
		stream.drive(maxf(rpm, 700.0), 0.1, clampf((rpm - 350.0) / 900.0, 0.0, 1.0), 0.7)
		return
	var gas := maxf(0.0, throttle)
	var want := IDLE + gas * 4200.0 if free_rev else maxf(speed / GEAR_TOP[gear] * LIMIT, IDLE + gas * (1500.0 if gear == 0 else 0.0))
	_shift = maxf(0.0, _shift - dt)
	if not free_rev and _shift <= 0.0:
		if want > LIMIT * 0.955 and gear < 3:
			gear += 1
			_shift = 0.17
		elif gear > 0 and speed < GEAR_TOP[gear - 1] * (0.62 if gas > 0.5 else 0.5):
			gear -= 1
			_shift = 0.12
	want = minf(want + slip * 25.0, LIMIT + (120.0 if fmod(Time.get_ticks_msec() * 0.001, 0.09) < 0.045 else -60.0))
	rpm = lerpf(rpm, want, 1.0 - exp(-(7.0 if free_rev else 16.0) * dt))
	if _last_throttle > 0.6 and gas < 0.2 and rpm > 4200.0 and _shift <= 0.0:
		stream.backfire(randi_range(1, 3))
	_last_throttle = gas
	var load_ := 0.15 if _shift > 0.0 else 0.12 + gas * 0.88
	stream.drive(rpm, load_, 1.0, clampf((0.62 - health) * 0.55, 0.0, 0.35))
