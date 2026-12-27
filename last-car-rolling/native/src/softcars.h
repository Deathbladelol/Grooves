#pragma once
#include <godot_cpp/classes/ref_counted.hpp>
#include <godot_cpp/variant/packed_byte_array.hpp>
#include <godot_cpp/variant/packed_float32_array.hpp>
#include <godot_cpp/variant/packed_vector3_array.hpp>
#include <godot_cpp/variant/packed_vector4_array.hpp>
#include <godot_cpp/variant/dictionary.hpp>
#include <godot_cpp/variant/typed_array.hpp>
#include <godot_cpp/variant/transform3d.hpp>
#include <vector>

struct V3 {
	double x = 0, y = 0, z = 0;
	V3 operator+(const V3 &o) const { return { x + o.x, y + o.y, z + o.z }; }
	V3 operator-(const V3 &o) const { return { x - o.x, y - o.y, z - o.z }; }
	V3 operator*(double s) const { return { x * s, y * s, z * s }; }
	V3 &operator+=(const V3 &o) { x += o.x; y += o.y; z += o.z; return *this; }
	V3 &operator-=(const V3 &o) { x -= o.x; y -= o.y; z -= o.z; return *this; }
	double dot(const V3 &o) const { return x * o.x + y * o.y + z * o.z; }
	V3 cross(const V3 &o) const { return { y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x }; }
	double len() const;
	V3 unit() const;
};

struct Node { V3 p, v, f, rest, inset; double m = 1, im = 1; int zone = 4; bool shell = false; V3 gn{ 0, 1, 0 }; double gd = 0, wear = 0; };
/// A spring-damper between two nodes. Past `yield` it bends for good; stretched far enough, it snaps.
struct Beam { int a, b; double L0, orig, k, c, yield; bool broken = false, cabin = false; };
struct Wheel {
	V3 rest; int n[6]; double w[6]; V3 off; int nf, na;
	bool front = false, lost = false;
	double toe = 0, spin = 0, travel = 0, load = 0, slip = 0;
	double water = 0, loose = 0, extra = 0; // what it is standing in, and how much faster the tread turns than the road passes
};
struct Frame { V3 x, y, z, o; V3 to_world(const V3 &l) const { return o + x * l.x + y * l.y + z * l.z; } V3 to_local(const V3 &w) const { V3 d = w - o; return { d.dot(x), d.dot(y), d.dot(z) }; } V3 rot(const V3 &l) const { return x * l.x + y * l.y + z * l.z; } };

struct SoftCar {
	std::vector<Node> n; std::vector<Beam> b; Wheel w[4]; Frame fr;
	std::vector<int> cab, cabf, cabr, cabl, cabri;
	V3 rest_c, vel, omega; double mass = 0;
	double throttle = 0, steer = 0, boost = 0, top = 1, grip = 1; bool dead = false;
	double zone[5] = { 0, 0, 0, 0, 0 }; int broken = 0, grounded = 0;
	bool asleep = false; double still = 0;
	V3 lo, hi;
	// ground / wall plane under the car, refreshed a few times per frame
	V3 gp, gn, out; double d = 0, s = 0;
	double wall_imp = 0; V3 wall_pos;
};
struct Bump { double s, up, down, h, d0, d1; };
struct Post { double x, z, r, top; };
/// Something loose on the track (tyre, barrel): a small rigid cylinder. q = orientation, local y is the axis.
struct Prop { V3 p, v, w, f, t; double q[4] = { 0, 0, 0, 1 }; double r, h, m, im, ii; int kind; bool awake = false; double still = 0; int by = -1; };
struct Pair { int a, b, i, j; };

class SoftCars : public godot::RefCounted {
	GDCLASS(SoftCars, godot::RefCounted)
	std::vector<SoftCar> cars; std::vector<Pair> pairs;
	struct Hit { int a, b; double imp; V3 pos; int cnt; }; std::vector<Hit> hits;
	std::vector<Bump> bumps; std::vector<Post> posts; std::vector<Prop> props; std::vector<std::pair<int, int>> near; std::vector<godot::Vector4> knocks;
	std::vector<uint8_t> surf; int SW = 0, SH = 0; // ground cover, (s, d) grid: water, loose stuff
	void surface(double s, double d, double &water, double &loose) const; void find_near(); void hit_props(double h); void move_props(double h); static void axes(const Prop &q, V3 &x, V3 &y, V3 &z);
	double TL = 110, TR = 90, THW = 11, B0 = 0.12, B1 = 0.36, YIELD = 1.0, SKIN = 0.35, TOUGH = 1.6, WHEEL = 0.42, HARD = 14;
	int substeps = 32;
	void frame_of(SoftCar &c); void ground(SoftCar &c); void hit_posts(SoftCar &c, double dt); V3 normal(double s, double d, const V3 &out) const; void beams(SoftCar &c, double dt); void wheels(SoftCar &c, double dt);
	void find_pairs(); void contacts(double dt); void measure(SoftCar &c);
	void project(const V3 &p, double &s, double &d, V3 &out) const; double bank(double s) const;
protected:
	static void _bind_methods();
public:
	void set_track(double half_straight, double radius, double half_width, double bank_straight, double bank_corner);
	double track_height(double s, double d) const;
	void add_bump(double s, double up, double down, double height, double d0, double d1);
	void add_post(double x, double z, double radius, double height);
	/// kind groups props for drawing; they sleep until something touches them
	int add_prop(int kind, const godot::Vector3 &pos, double yaw, double radius, double height, double mass);
	/// 12 floats a prop, ready for MultiMesh.buffer
	godot::PackedFloat32Array get_props(int kind) const;
	bool props_moving() const { for (auto &q : props) if (q.awake) return true; return false; }
	/// Props struck this step: xyz = where, w = how hard (m/s)
	godot::PackedVector4Array get_knocks() const;
	/// RG8 image, w = along the lap, h = across the road: R water, G mud or dust
	void set_surface(const godot::PackedByteArray &rg, int w, int h);
	godot::Vector2 surface_at(double s, double d) const;
	void set_plow(int c, double front_scale);
	int add_car(const godot::Transform3D &t);
	void place(int c, const godot::Transform3D &t, bool repair);
	void set_input(int c, double throttle, double steer, double boost);
	void set_tuning(int c, double top_scale, double grip_scale);
	void set_dead(int c, bool dead);
	void set_strength(double s) { YIELD = s; }
	/// skin: how soft the outer panels are next to the frame. tough: how far zones must crush to count as 100% damage. Set before add_car.
	void set_body(double skin, double tough) { SKIN = skin; TOUGH = tough; WHEEL = 0.42 * tough; }
	void kick(int c, const godot::Vector3 &dv);
	void step(double dt);
	godot::Transform3D get_transform(int c) const;
	godot::Vector3 get_velocity(int c) const;
	godot::Vector2 get_track_pos(int c) const;
	godot::PackedVector3Array get_displacement(int c) const;
	/// For the shader: xyz = movement (kept within reason), w = how scraped the metal is here, 0..1
	godot::PackedVector4Array get_skin(int c) const;
	godot::PackedVector3Array get_rest(int c) const;
	godot::PackedVector3Array get_beam_lines(int c) const;
	godot::PackedFloat32Array get_wheels(int c) const;
	godot::PackedFloat32Array get_damage(int c) const;
	godot::PackedFloat32Array get_hits() const;
	godot::Dictionary bind_mesh(const godot::PackedVector3Array &v) const;
	godot::Dictionary get_stats() const;
};
