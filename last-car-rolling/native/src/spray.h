#pragma once
#include "softcars.h"
#include <godot_cpp/variant/color.hpp>

/// Mud clods, water drops, mist and dust: thousands of cheap billboards baked straight into a MultiMesh buffer.
class Spray : public godot::RefCounted {
	GDCLASS(Spray, godot::RefCounted)
	struct Bit { V3 p, v; float size, grow, life, age, drag, grav, rot, streak, floor; godot::Color c; };
	std::vector<Bit> bits; size_t cap = 400; uint32_t rng = 12345;
	double rnd() { rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5; return (rng >> 8) / 8388608.0 - 1.0; }
protected:
	static void _bind_methods();
public:
	void set_cap(int n) { cap = n; bits.reserve(n); }
	/// look = (size, growth per second, life, streak); body = (drag, gravity)
	void emit_bits(int count, const godot::Vector3 &p, const godot::Vector3 &v, double spread, const godot::Vector4 &look, const godot::Vector2 &body, const godot::Color &c);
	void step(double dt);
	int count() const { return (int)bits.size(); }
	/// 16 floats a slot (transform + colour), furthest from the camera first
	godot::PackedFloat32Array buffer(const godot::Vector3 &cam);
};
