#pragma once
// Plays a V8 from recorded loops, one engine cycle at a time, at any rpm.
#include <godot_cpp/classes/audio_frame.hpp>
#include <godot_cpp/classes/audio_stream.hpp>
#include <godot_cpp/classes/audio_stream_playback.hpp>
#include <godot_cpp/variant/packed_byte_array.hpp>
#include <godot_cpp/variant/packed_float32_array.hpp>
#include <atomic>
#include <memory>
#include <vector>

struct V8State {
	std::atomic<float> rpm{ 1100 }, throttle{ 0 }, level{ 1 }, misfire{ 0 };
	std::atomic<int> start{ 0 }, pops{ 0 };
	float tune = 1, mix_rate = 44100;
};
struct V8Synth {
	enum { B = 5 };
	struct Band { int idx = 0, old = 0, left = 0; bool fade = false; } b[B];
	double phase = 0, start_pos = -1; float rpm = 1100, thr = 0, level = 0, lp = 0, lp2 = 0, cut = 1, cut_to = 1, dc = 0, dcx = 0;
	float pop = 0, pop_lp = 0, pop_lp2 = 0; int pop_wait = 0, pop_n = 0; unsigned seed = 1;
	float rnd() { seed = seed * 1664525u + 1013904223u; return (seed >> 8) * (1.0f / 16777216.0f); }
	void render(V8State &s, float *out, int frames, double rate_scale);
};
class V8Playback : public godot::AudioStreamPlayback {
	GDCLASS(V8Playback, godot::AudioStreamPlayback)
	V8Synth synth; std::atomic<bool> on{ false }; double t = 0;
protected:
	static void _bind_methods() {}
public:
	std::shared_ptr<V8State> st;
	void set_seed(unsigned v) { synth.seed = v; }
	void _start(double) override { on = true; t = 0; }
	void _stop() override { on = false; }
	bool _is_playing() const override { return on; }
	int32_t _get_loop_count() const override { return 0; }
	double _get_playback_position() const override { return t; }
	void _seek(double) override {}
	int32_t _mix(godot::AudioFrame *buffer, float rate_scale, int32_t frames) override;
};
class V8Stream : public godot::AudioStream {
	GDCLASS(V8Stream, godot::AudioStream)
	std::shared_ptr<V8State> st = std::make_shared<V8State>();
protected:
	static void _bind_methods();
public:
	/// Load the recordings once, before anything plays. rpm 0 = the start-up clip.
	static void load_band(int i, const godot::PackedByteArray &pcm16, double rpm, double rate);
	void setup(double tune, double mix_rate) { st->tune = tune; st->mix_rate = mix_rate; }
	void drive(double rpm, double throttle, double level, double misfire) { st->rpm = rpm; st->throttle = throttle; st->level = level; st->misfire = misfire; }
	void crank() { st->start = 1; }
	void backfire(int n) { st->pops = n; }
	/// Offline render, for tests: rows of [rpm, throttle] spread evenly over `seconds`.
	godot::PackedFloat32Array render(const godot::PackedFloat32Array &curve, double seconds);
	godot::Ref<godot::AudioStreamPlayback> _instantiate_playback() const override;
	double _get_length() const override { return 0; }
	bool _is_monophonic() const override { return true; }
};
