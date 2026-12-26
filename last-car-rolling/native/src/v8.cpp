#include "v8.h"
#include <godot_cpp/core/class_db.hpp>
#include <algorithm>
#include <cmath>
using namespace godot;

namespace {
struct Rec { std::vector<float> x; int per = 1, cycles = 0; float rpm = 0; };
Rec bank[V8Synth::B]; std::vector<float> starter; float starter_rate = 32000; bool ready = false;
inline float cubic(const float *x, int n, double p) {
	int i = (int)p; float f = (float)(p - i); auto at = [&](int k) { return x[std::max(0, std::min(n - 1, k))]; };
	float a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
	return b + 0.5f * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}
}

void V8Stream::load_band(int i, const PackedByteArray &d, double rpm, double rate) {
	const int16_t *s = (const int16_t *)d.ptr(); int n = (int)d.size() / 2; std::vector<float> x(n); double e = 0;
	for (int k = 0; k < n; k++) { x[k] = s[k] / 32768.0f; e += x[k] * x[k]; }
	if (rpm <= 0) { starter = x; starter_rate = rate; return; }
	if (i < 0 || i >= V8Synth::B) return;
	float g = 0.17f / (float)std::sqrt(e / std::max(1, n) + 1e-9); for (float &v : x) v *= g; // even loudness between bands
	Rec &r = bank[i]; r.per = (int)std::lround(rate * 120.0 / rpm); r.cycles = n / r.per; r.rpm = rate * 120.0 / r.per; r.x = std::move(x);
	ready = true; for (const Rec &q : bank) ready = ready && q.cycles >= 4;
}

void V8Synth::render(V8State &s, float *out, int frames, double rate_scale) {
	if (!ready) { std::fill(out, out + frames, 0.0f); return; }
	const float sr = s.mix_rate, k_rpm = 1 - std::exp(-1 / (0.030f * sr)), k_thr = 1 - std::exp(-1 / (0.020f * sr)), k_lvl = 1 - std::exp(-1 / (0.10f * sr)), k_cut = 1 - std::exp(-1 / (0.004f * sr));
	const float t_rpm = s.rpm, t_thr = s.throttle, t_lvl = s.level, mis = s.misfire;
	if (s.start.exchange(0) && !starter.empty()) { start_pos = 0; level = t_lvl; }
	int p = s.pops.exchange(0); if (p) { pop_n = p; pop_wait = 1; }
	int lo = 0; float w1 = 0;
	for (int f = 0; f < frames; f++) {
		rpm += (t_rpm - rpm) * k_rpm; thr += (t_thr - thr) * k_thr; level += (t_lvl - level) * k_lvl;
		if (f % 32 == 0) {
			lo = 0; while (lo < B - 2 && rpm * s.tune > bank[lo + 1].rpm) lo++;
			float u = std::max(0.0f, std::min(1.0f, (rpm * s.tune - bank[lo].rpm) / (bank[lo + 1].rpm - bank[lo].rpm)));
			w1 = u * u * (3 - 2 * u); // smooth, equal power below
		}
		phase += rpm * s.tune / 120.0 / sr * rate_scale;
		if (phase >= 1) {
			phase -= std::floor(phase);
			for (int i = 0; i < B; i++) { // next cycle; hop somewhere else in the recording now and then
				Band &q = b[i]; int n = bank[i].cycles; q.fade = false; q.idx++; q.left--;
				if (q.left <= 0 || q.idx >= n - 1) { q.old = std::min(q.idx, n - 1); q.idx = (int)(rnd() * (n - 2)); q.left = 4 + (int)(rnd() * n); q.fade = true; }
			}
			cut_to = rnd() < mis ? 0.12f : 1.0f; // a sick engine drops cycles
		}
		float y = 0;
		for (int j = 0; j < 2; j++) {
			int i = lo + j; float w = j ? std::sqrt(w1) : std::sqrt(1 - w1); if (w < 0.001f) continue;
			const Rec &r = bank[i]; const Band &q = b[i]; int n = (int)r.x.size();
			float a = cubic(r.x.data(), n, (q.idx + phase) * r.per);
			if (q.fade) { float g = (float)phase; g = g * g * (3 - 2 * g); a = a * g + cubic(r.x.data(), n, (q.old + phase) * r.per) * (1 - g); }
			y += a * w;
		}
		cut += (cut_to - cut) * k_cut;
		// off the gas: same engine, quieter and duller
		float fc = std::min(15000.0f, 1300.0f + 15000.0f * thr + rpm * 0.2f), a = 1 - std::exp(-6.2832f * fc / sr);
		lp += (y - lp) * a; lp2 += (lp - lp2) * a; y = lp2 * (0.5f + 0.5f * thr) * cut;
		if (start_pos >= 0) { // starter, first bark, settle into the running engine
			double left = (starter.size() - start_pos) / starter_rate; if (left <= 0.01) start_pos = -1;
			else { float g = (float)std::max(0.0, 1 - left / 1.2); y = y * g + 1.1f * cubic(starter.data(), (int)starter.size(), start_pos); start_pos += starter_rate / sr * rate_scale; }
		}
		if (pop_wait > 0 && --pop_wait == 0) { pop = 0.7f + 0.3f * rnd(); if (--pop_n > 0) pop_wait = (int)(sr * (0.05f + 0.10f * rnd())); }
		if (pop > 0.002f) { pop *= 1 - 1 / (0.020f * sr); float nz = (rnd() * 2 - 1) * pop; pop_lp += (nz - pop_lp) * 0.16f; pop_lp2 += (pop_lp - pop_lp2) * 0.16f; y += pop_lp2 * 1.7f; }
		dc += 0.0008f * (y - dc); y -= dc;
		out[f] = std::tanh(y * 2.6f) * 0.62f * level;
	}
}

int32_t V8Playback::_mix(AudioFrame *buf, float rate_scale, int32_t frames) {
	float tmp[512]; int done = 0;
	while (done < frames) {
		int n = std::min(512, frames - done); if (on && st) synth.render(*st, tmp, n, rate_scale); else std::fill(tmp, tmp + n, 0.0f);
		for (int i = 0; i < n; i++) buf[done + i].left = buf[done + i].right = tmp[i];
		done += n;
	}
	t += frames / (double)(st ? st->mix_rate : 44100); return frames;
}
Ref<AudioStreamPlayback> V8Stream::_instantiate_playback() const {
	Ref<V8Playback> p; p.instantiate(); p->st = st; p->set_seed((unsigned)get_instance_id() * 2654435761u + 7u); return p;
}
PackedFloat32Array V8Stream::render(const PackedFloat32Array &c, double seconds) {
	PackedFloat32Array o; int n = (int)(seconds * st->mix_rate), k = (int)c.size() / 2; o.resize(n); float *w = o.ptrw(); V8Synth syn;
	for (int i = 0; i < n; i += 256) { double u = (double)i / n * (k - 1); int j = std::min(k - 2, (int)u); double f = u - j;
		st->rpm = c[j * 2] * (1 - f) + c[j * 2 + 2] * f; st->throttle = c[j * 2 + 1] * (1 - f) + c[j * 2 + 3] * f; syn.render(*st, w + i, std::min(256, n - i), 1.0); }
	return o;
}
void V8Stream::_bind_methods() {
	ClassDB::bind_static_method("V8Stream", D_METHOD("load_band", "index", "pcm16", "rpm", "rate"), &V8Stream::load_band);
	ClassDB::bind_method(D_METHOD("setup", "tune", "mix_rate"), &V8Stream::setup);
	ClassDB::bind_method(D_METHOD("drive", "rpm", "throttle", "level", "misfire"), &V8Stream::drive);
	ClassDB::bind_method(D_METHOD("crank"), &V8Stream::crank);
	ClassDB::bind_method(D_METHOD("backfire", "count"), &V8Stream::backfire);
	ClassDB::bind_method(D_METHOD("render", "curve", "seconds"), &V8Stream::render);
}
