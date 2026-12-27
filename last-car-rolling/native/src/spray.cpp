#include "spray.h"
#include <algorithm>
#include <cmath>
using namespace godot;

void Spray::emit_bits(int n, const Vector3 &p, const Vector3 &v, double spread, const Vector4 &look, const Vector2 &body, const Color &c) {
	for (int i = 0; i < n && bits.size() < cap; i++) {
		Bit b; b.p = { p.x + rnd() * 0.12, p.y + rnd() * 0.04, p.z + rnd() * 0.12 }; double k = 0.75 + 0.35 * rnd();
		b.v = { v.x * k + rnd() * spread, v.y * k + std::fabs(rnd()) * spread * 0.6, v.z * k + rnd() * spread };
		b.size = look.x * (0.8 + 0.5 * rnd()); b.grow = look.y; b.life = look.z * (0.85 + 0.3 * rnd()); b.age = 0; b.streak = look.w; b.drag = body.x; b.grav = body.y; b.rot = rnd() * 3.14159; b.floor = p.y - 0.12;
		float t = 1 + 0.22 * rnd(); b.c = Color(c.r * t, c.g * t, c.b * t, c.a); bits.push_back(b);
	}
}
void Spray::step(double dt) {
	for (Bit &b : bits) { b.age += dt; b.v.y -= b.grav * dt; b.v = b.v * std::max(0.0, 1 - b.drag * dt); b.p += b.v * dt; b.size += b.grow * dt; if (b.grav > 4 && b.p.y < b.floor) b.age = b.life; }
	bits.erase(std::remove_if(bits.begin(), bits.end(), [](const Bit &b) { return b.age >= b.life; }), bits.end());
}
PackedFloat32Array Spray::buffer(const Vector3 &cam) {
	PackedFloat32Array out; out.resize(cap * 16); float *o = out.ptrw(); std::fill(o, o + cap * 16, 0.f); V3 C{ cam.x, cam.y, cam.z };
	std::vector<std::pair<double, int>> order; for (size_t i = 0; i < bits.size(); i++) { V3 d = bits[i].p - C; order.push_back({ -d.dot(d), (int)i }); } std::sort(order.begin(), order.end());
	for (auto &q : order) {
		const Bit &b = bits[q.second]; V3 z = (C - b.p).unit(), y, x; double len = b.size;
		if (b.streak > 0) { y = b.v - z * b.v.dot(z); double s = y.len(); y = s > 0.1 ? y * (1 / s) : V3{ 0, 1, 0 }; x = y.cross(z).unit(); len = b.size + s * b.streak; }
		else { x = V3{ 0, 1, 0 }.cross(z).unit(); y = z.cross(x); double c = std::cos(b.rot), s = std::sin(b.rot); V3 t = x * c + y * s; y = y * c - x * s; x = t; }
		double near_fade = std::min(1.0, std::max(0.0, (std::sqrt(-q.first) - 0.7) / 1.2)), t = b.age / b.life, a = b.c.a * near_fade * (b.grow > 0 ? std::min(1.0, t * 10) * (1 - t) : std::min(1.0, (1 - t) * 5));
		x = x * b.size; y = y * len; double m[16] = { x.x, y.x, z.x, b.p.x, x.y, y.y, z.y, b.p.y, x.z, y.z, z.z, b.p.z, b.c.r, b.c.g, b.c.b, a }; for (int k = 0; k < 16; k++) o[k] = m[k]; o += 16;
	}
	return out;
}
void Spray::_bind_methods() {
	ClassDB::bind_method(D_METHOD("set_cap", "slots"), &Spray::set_cap);
	ClassDB::bind_method(D_METHOD("emit_bits", "count", "position", "velocity", "spread", "look", "body", "color"), &Spray::emit_bits);
	ClassDB::bind_method(D_METHOD("step", "dt"), &Spray::step);
	ClassDB::bind_method(D_METHOD("count"), &Spray::count);
	ClassDB::bind_method(D_METHOD("buffer", "camera"), &Spray::buffer);
}
