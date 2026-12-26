extends SceneTree
## Renders the engine to WAV files so it can be measured: godot --headless --path . -s tests/engine_lab.gd -- OUTDIR

func _init() -> void:
	V8.load_bank()
	for t: Array in [["sweep", [1100.0, 0.2, 2000.0, 1.0, 6200.0, 1.0, 6200.0, 1.0, 3000.0, 0.0, 1100.0, 0.0], 9.0], ["steady", [4400.0, 1.0, 4400.0, 1.0], 5.0], ["idle", [1150.0, 0.12, 1150.0, 0.12], 4.0]]:
		var s := V8Stream.new()
		s.setup(1.0, 44100.0)
		var pcm := s.render(PackedFloat32Array(t[1]), t[2])
		var b := PackedByteArray()
		b.resize(pcm.size() * 2)
		for i in pcm.size():
			b.encode_s16(i * 2, int(clampf(pcm[i], -1, 1) * 32767))
		var w := AudioStreamWAV.new()
		w.format = AudioStreamWAV.FORMAT_16_BITS
		w.mix_rate = 44100
		w.data = b
		w.save_to_wav(OS.get_cmdline_user_args()[0] + "/%s.wav" % t[0])
	quit()
