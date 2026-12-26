// Node-and-beam soft-body cars. Each car is ~80 point masses joined by ~700
// spring-dampers, stepped at 1920 Hz. Nothing here is a rigid body: handling
// changes after a crash because the wheels hang off nodes that have moved.
#include "softcars.h"
#include <algorithm>
#include <cmath>
using namespace godot;

double V3::len() const { return std::sqrt(x * x + y * y + z * z); }
V3 V3::unit() const { double l = len(); return l > 1e-9 ? *this * (1.0 / l) : V3{ 0, 1, 0 }; }
static V3 v(const Vector3 &a) { return { a.x, a.y, a.z }; }
static Vector3 g(const V3 &a) { return Vector3(a.x, a.y, a.z); }
static double clampd(double a, double l, double h) { return a < l ? l : a > h ? h : a; }
static const double WR = 0.34;      // wheel radius
static const double SR = 0.24;      // collision sphere radius, centred SR-0.04 under the skin
static const double PI_ = 3.14159265358979;

// ---------------------------------------------------------------- track ----
void SoftCars::set_track(double hs, double r, double hw, double b0, double b1) { TL = hs; TR = r; THW = hw; B0 = b0; B1 = b1; }
void SoftCars::project(const V3 &p, double &s, double &d, V3 &out) const {
	if (p.x > TL || p.x < -TL) {
		bool right = p.x > 0; double dx = p.x - (right ? TL : -TL), l = std::sqrt(dx * dx + p.z * p.z) + 1e-9;
		out = { dx / l, 0, p.z / l }; d = l - TR;
		double a = right ? std::atan2(dx, p.z) : std::atan2(-dx, -p.z);
		s = (right ? 2 * TL : 4 * TL + PI_ * TR) + a * TR;
	} else if (p.z > 0) { s = p.x + TL; d = p.z - TR; out = { 0, 0, 1 }; }
	else { s = 2 * TL + PI_ * TR + TL - p.x; d = -p.z - TR; out = { 0, 0, -1 }; }
}
double SoftCars::bank(double s) const {
	double half = 2 * TL + PI_ * TR; s = std::fmod(std::fmod(s, half) + half, half);
	double mid = 2 * TL + PI_ * TR * 0.5, e = std::fabs(s - mid); e = std::min(e, half - e); // distance from corner apex
	double t = clampd((PI_ * TR * 0.5 + 25 - e) / 70.0, 0, 1); t = t * t * (3 - 2 * t);
	return std::tan(B0 + (B1 - B0) * t);
}
static double smooth(double t) { t = clampd(t, 0, 1); return t * t * (3 - 2 * t); }
double SoftCars::track_height(double s, double d) const {
	double h = bank(s) * (clampd(d, -THW, THW + 1.0) + THW), len = 4 * TL + 2 * PI_ * TR;
	for (const Bump &b : bumps) {                // jumps: rise over `up` metres, fall away over `down`
		double e = std::fmod(std::fmod(s - b.s, len) + 1.5 * len, len) - 0.5 * len; if (e < -b.up || e > b.down) continue;
		h += b.h * (e < 0 ? smooth(1 + e / b.up) : smooth(1 - e / b.down)) * smooth((d - b.d0) / 1.2) * smooth((b.d1 - d) / 1.2);
	}
	return h;
}
V3 SoftCars::normal(double s, double d, const V3 &out) const {
	double hd = bank(s), hs = 0;
	if (!bumps.empty()) { double h = track_height(s, d); hs = (track_height(s + 0.15, d) - h) / 0.15; hd = (track_height(s, d + 0.15) - h) / 0.15; }
	V3 tan{ out.z, 0, -out.x }; return (V3{ 0, 1, 0 } - out * hd - tan * hs).unit();
}
void SoftCars::add_bump(double s, double up, double down, double h, double d0, double d1) { bumps.push_back({ s, up, down, h, d0, d1 }); }
void SoftCars::add_post(double x, double z, double r, double h) { double s, d; V3 o; project({ x, 0, z }, s, d, o); posts.push_back({ x, z, r, track_height(s, d) + h }); }
void SoftCars::set_plow(int c, double k) { for (Beam &b : cars[c].b) if ((cars[c].n[b.a].rest.z + cars[c].n[b.b].rest.z) * 0.5 < -0.7) b.yield *= k; }
void SoftCars::hit_posts(SoftCar &c, double h) {
	for (const Post &q : posts) {
		double cx = c.fr.o.x - q.x, cz = c.fr.o.z - q.z; if (cx * cx + cz * cz > (q.r + 3.6) * (q.r + 3.6)) continue;
		for (auto &n : c.n) {
			double x = n.p.x - q.x, z = n.p.z - q.z, l = std::sqrt(x * x + z * z) + 1e-6; if (l > q.r || n.p.y > q.top) continue;
			V3 wn{ x / l, 0, z / l }; double over = std::min(q.r - l, 0.5), vn = n.v.dot(wn), F = clampd(5e5 * over - 600 * vn, 0, 1.2e5); V3 t = n.v - wn * vn; double tl = t.len();
			n.f += wn * F; if (tl > 1e-3) n.f -= t * (std::min(0.25 * F, 300 * tl) / tl); c.wall_imp += F * h; c.wall_pos = n.p;
		}
	}
}
void SoftCars::ground(SoftCar &c) {
	project(c.fr.o, c.s, c.d, c.out); c.gn = normal(c.s, c.d, c.out); c.gp = { c.fr.o.x, track_height(c.s, c.d), c.fr.o.z };
	for (auto &n : c.n) {                        // each node gets the plane of the ground beneath it
		double s, d; V3 o; project(n.p, s, d, o); n.gn = normal(s, d, o); n.gd = n.p.x * n.gn.x + track_height(s, d) * n.gn.y + n.p.z * n.gn.z;
	}
}

// ------------------------------------------------------------- building ----
int SoftCars::add_car(const Transform3D &t) {
	SoftCar c; const int NZ = 9; double zs[NZ], xs[4] = { -0.86, -0.30, 0.30, 0.86 };
	for (int i = 0; i < NZ; i++) zs[i] = -2.36 + 4.72 * i / (NZ - 1);
	auto add = [&](double x, double y, double z, double m, int zone, V3 in) { Node n; n.rest = { x, y, z }; n.m = m; n.zone = zone; n.shell = in.len() > 0; n.inset = n.shell ? in.unit() * (SR - 0.04) : V3{}; c.n.push_back(n); };
	for (int y = 0; y < 2; y++) for (int i = 0; i < NZ; i++) for (int x = 0; x < 4; x++) {
		bool edge = x == 0 || x == 3; double X = xs[x]; if (i == 0 || i == NZ - 1) X *= 0.92;
		int zone = i <= 2 ? 0 : i >= 6 ? 1 : x == 0 ? 2 : x == 3 ? 3 : 4;
		V3 in{ edge ? (x == 0 ? 1.0 : -1.0) : 0, 0, i == 0 ? 1.0 : i == NZ - 1 ? -1.0 : 0 };
		double m = (y == 0 ? 20 : 14) * (i >= 1 && i <= 2 && !edge ? 1.7 : 1); // engine up front
		add(X, y == 0 ? 0.32 : (i < 3 ? 0.80 : 0.88), zs[i], m, zone, in);
	}
	for (int i = 0; i < 3; i++) for (int x = 0; x < 3; x++) add((x - 1) * 0.56, i == 1 ? 1.42 : 1.34, -0.35 + i * 0.68, 7, 4, { x == 1 ? 0 : (x == 0 ? 1.0 : -1.0), -0.6, 0 });
	int N = (int)c.n.size();
	for (auto &n : c.n) { n.im = 1 / n.m; c.mass += n.m; }
	for (int i = 0; i < N; i++) for (int j = i + 1; j < N; j++) {
		V3 d = c.n[i].rest - c.n[j].rest; double l = d.len(); if (l > 1.02) continue;
		bool roof = i >= 72 || j >= 72;
		Beam b; b.a = i; b.b = j; b.orig = b.L0 = l;
		double zi = (c.n[i].rest.z + c.n[j].rest.z) * 0.5; b.cabin = zi > -1.0 && zi < 1.15;
		double soft = b.cabin ? 1.0 : 0.45 + 0.35 * (1 - std::min(1.0, (std::fabs(zi) - 1.0) / 1.4));
		b.k = 7.0e5 * (roof ? 0.6 : 1.0) * 0.6 / l; b.c = 160;
		b.yield = 19000 * soft * (roof ? 1.1 : 1) * (b.cabin ? 4.2 : 1);
		// door skins: weak from the outer column inward, so T-bones leave a dent
		double xo = std::max(std::fabs(c.n[i].rest.x), std::fabs(c.n[j].rest.x)), xi = std::min(std::fabs(c.n[i].rest.x), std::fabs(c.n[j].rest.x));
		if (b.cabin && !roof && xo > 0.7 && xi < 0.5) b.yield *= 0.17;
		// outer panels fold long before the frame does; the frame behind them stays strong enough to drive
		int sh = c.n[i].shell + c.n[j].shell; if (!roof && sh) b.yield *= sh == 2 ? SKIN : 0.5 + 0.5 * SKIN;
		if (!roof && sh == 1 && !b.cabin) b.yield *= 0.5 + 0.5 * SKIN;
		c.b.push_back(b);
	}
	for (int i = 0; i < N; i++) { double z = c.n[i].rest.z; if (i >= 72 || z < -1.0 || z > 1.0) continue;
		c.cab.push_back(i); if (z < -0.3) c.cabf.push_back(i); if (z > 0.3) c.cabr.push_back(i);
		if (c.n[i].rest.x < -0.5) c.cabl.push_back(i); if (c.n[i].rest.x > 0.5) c.cabri.push_back(i); c.rest_c += c.n[i].rest; }
	c.rest_c = c.rest_c * (1.0 / c.cab.size());
	for (int k = 0; k < 4; k++) {
		Wheel &w = c.w[k]; w.front = k < 2; w.rest = { (k % 2 ? 1 : -1) * 0.80, WR + 0.07, w.front ? -1.42 : 1.40 };
		std::vector<std::pair<double, int>> o; for (int i = 0; i < 72; i++) o.push_back({ (c.n[i].rest - w.rest).len(), i }); std::sort(o.begin(), o.end());
		double sum = 0; V3 a; for (int q = 0; q < 6; q++) { w.n[q] = o[q].second; w.w[q] = 1 / (o[q].first + 0.15); sum += w.w[q]; }
		for (int q = 0; q < 6; q++) { w.w[q] /= sum; a += c.n[w.n[q]].rest * w.w[q]; } w.off = w.rest - a;
		w.nf = w.na = -1; double bf = 9, ba = 9; for (int i = 0; i < 36; i++) { V3 r = c.n[i].rest; if (r.x * w.rest.x < 0 || std::fabs(r.x) < 0.6) continue; double q = r.z - w.rest.z; if (q < 0 && -q < bf) { bf = -q; w.nf = i; } if (q >= 0 && q < ba) { ba = q; w.na = i; } }
	}
	cars.push_back(c); place((int)cars.size() - 1, t, true); return (int)cars.size() - 1;
}
void SoftCars::place(int i, const Transform3D &t, bool repair) {
	SoftCar &c = cars[i]; Frame f; f.x = v(t.basis.get_column(0)); f.y = v(t.basis.get_column(1)); f.z = v(t.basis.get_column(2)); f.o = v(t.origin);
	for (auto &n : c.n) { V3 l = repair ? n.rest : c.fr.to_local(n.p); n.p = f.to_world(l); n.v = {}; n.f = {}; }
	c.asleep = false; c.still = 0; frame_of(c); ground(c); measure(c);
}

// ------------------------------------------------------------ simulating ----
void SoftCars::frame_of(SoftCar &c) {
	auto avg = [&](const std::vector<int> &q) { V3 a; for (int i : q) a += c.n[i].p; return a * (1.0 / q.size()); };
	V3 z = (avg(c.cabr) - avg(c.cabf)).unit(), x = avg(c.cabri) - avg(c.cabl); x = (x - z * x.dot(z)).unit(); V3 y = z.cross(x), o = avg(c.cab);
	c.fr = { x, y, z, o - x * c.rest_c.x - y * c.rest_c.y - z * c.rest_c.z };
}
void SoftCars::beams(SoftCar &c, double dt) {
	Node *n = c.n.data();
	for (Beam &b : c.b) {
		if (b.broken) continue;
		Node &A = n[b.a], &B = n[b.b];
		V3 d = B.p - A.p; double l = std::sqrt(d.x * d.x + d.y * d.y + d.z * d.z) + 1e-9; d = d * (1 / l);
		double e = l - b.L0, F = b.k * e, Y = b.yield * YIELD;
		double sq = 1 - b.L0 / b.orig - 0.12; if (sq > 0) Y *= 1 + sq * HARD * (b.cabin ? 3 : 1); // folded metal packs solid
		if (std::fabs(F) > Y) {                       // plastic: the rest length moves with the bend
			double nl = l - (F > 0 ? Y : -Y) / b.k, mn = b.orig * 0.38;
			if (nl > b.orig * (b.cabin ? 1.6 : 1.38)) { if (!b.cabin) { b.broken = true; c.broken++; continue; } nl = b.orig * 1.6; }
			b.L0 = nl < mn ? mn : nl; F = clampd(b.k * (l - b.L0), -8 * Y, 8 * Y);
		}
		V3 rv = B.v - A.v; F += b.c * (rv.x * d.x + rv.y * d.y + rv.z * d.z);
		V3 f = d * F; A.f += f; B.f -= f;
	}
}
void SoftCars::wheels(SoftCar &c, double dt) {
	c.grounded = 0; V3 F = c.fr.z * -1.0; double fwd = c.vel.dot(F), sp = std::fabs(fwd), top = 46.0 * c.top;
	double engine = clampd(1.18 - c.zone[0] * 1.0, 0.4, 1), acc = 0, brake = 0;
	if (!c.dead) {
		if (c.throttle > 0) acc = 12.5 * c.throttle * engine * clampd(1 - fwd / top, -0.3, 1) * 1.35;
		else if (c.throttle < 0) { if (fwd > 1.5) brake = -c.throttle * 14; else acc = 6 * c.throttle * clampd(1 + fwd / 9, 0, 1); }
		else acc = -clampd(fwd * 0.05, -1.5, 1.5);
		acc += c.boost;
	} else brake = 6;
	double delta = c.steer * clampd(9.0 / (sp + 6.0), 0.085, 0.62);
	int lost = 0; for (auto &w : c.w) lost += w.lost;
	for (auto &w : c.w) {
		if (w.lost) continue;
		V3 P, V; for (int q = 0; q < 6; q++) { P += c.n[w.n[q]].p * w.w[q]; V += c.n[w.n[q]].v * w.w[q]; }
		P += c.fr.rot(w.off); const V3 gn = c.n[w.n[0]].gn; double h = P.dot(gn) - c.n[w.n[0]].gd, comp = WR + 0.06 - h; w.travel = clampd(WR - h, -0.10, 0.13);
		if (comp <= 0 || c.fr.y.dot(gn) < 0.2) { w.load = 0; continue; }
		c.grounded++;
		double Fz = 6.0e4 * comp - 5200 * V.dot(gn); if (comp > 0.15) Fz += 3e5 * (comp - 0.15); Fz = clampd(Fz, 0, 30000); w.load = Fz;
		// bent mounts steer the wheel: this is where "pulls to the left" comes from
		V3 lf = c.fr.to_local(c.n[w.nf].p), la = c.fr.to_local(c.n[w.na].p), rf = c.n[w.nf].rest, ra = c.n[w.na].rest;
		w.toe = clampd(-(std::atan2(lf.x - la.x, la.z - lf.z) - std::atan2(rf.x - ra.x, ra.z - rf.z)) * 0.22, -0.3, 0.3);
		double a = (w.front ? delta : 0) + w.toe; V3 dir = c.fr.rot({ -std::sin(a), 0, -std::cos(a) }); dir = (dir - gn * dir.dot(gn)).unit(); V3 lat = dir.cross(gn);
		double vl = V.dot(dir), vs = V.dot(lat), mu = 1.75 * c.grip * (w.front ? 1.0 : 1.08) * (c.dead ? 0.55 : 1);
		double al = std::atan2(vs, std::fabs(vl) + 1.2), Fs = -mu * Fz * std::sin(1.45 * std::atan(9.5 * al));
		double Fl = acc * c.mass * (w.front ? 0.2 : 0.3) - clampd(vl * 4, -1, 1) * brake * c.mass * 0.25;
		double lim = mu * Fz * 1.1, tot = std::sqrt(Fs * Fs + Fl * Fl); if (tot > lim) { Fs *= lim / tot; Fl *= lim / tot; }
		w.slip = std::fabs(vs) + (brake > 8 ? sp * 0.2 : 0); w.spin += vl / WR * dt;
		V3 f = gn * Fz + dir * Fl + lat * Fs; for (int q = 0; q < 6; q++) c.n[w.n[q]].f += f * w.w[q];
	}
	// Arcade help: yaw toward what the driver asked for, plus downforce.
	V3 C = c.fr.to_world(c.rest_c); double yaw = 0;
	if (c.grounded >= 3 && !c.dead) { double want = c.steer * std::min(1.5, 32.0 / (sp + 1)) * clampd(fwd / 6, -1, 1); yaw = clampd((want - c.omega.dot(c.gn)) * 2.4, -5, 5); }
	V3 down = c.gn * (-0.0045 * sp * sp * (c.grounded ? 1 : 0)), ang = c.gn * yaw;
	if (c.grounded < 3 && !c.dead) ang = c.fr.y.cross(c.gn) * 2.0 - c.omega * 0.6;
	V3 drag = c.vel * (-0.0016 * c.vel.len());
	for (auto &n : c.n) n.f += (down + drag + ang.cross(n.p - C)) * n.m;
}
void SoftCars::find_pairs() {
	pairs.clear(); int N = (int)cars.size();
	for (auto &c : cars) { c.lo = { 1e9, 1e9, 1e9 }; c.hi = { -1e9, -1e9, -1e9 }; for (auto &n : c.n) { c.lo = { std::min(c.lo.x, n.p.x), std::min(c.lo.y, n.p.y), std::min(c.lo.z, n.p.z) }; c.hi = { std::max(c.hi.x, n.p.x), std::max(c.hi.y, n.p.y), std::max(c.hi.z, n.p.z) }; } }
	for (int a = 0; a < N; a++) for (int b = a + 1; b < N; b++) {
		SoftCar &A = cars[a], &B = cars[b]; double m = 0.15 + (A.vel - B.vel).len() / 60.0 * 1.2;
		if (A.asleep && B.asleep) continue;
		if (A.lo.x > B.hi.x + m || B.lo.x > A.hi.x + m || A.lo.z > B.hi.z + m || B.lo.z > A.hi.z + m || A.lo.y > B.hi.y + m || B.lo.y > A.hi.y + m) continue;
		A.asleep = B.asleep = false; A.still = B.still = 0; double r = 2 * SR + m;
		for (int i = 0; i < (int)A.n.size(); i++) for (int j = 0; j < (int)B.n.size(); j++) if (A.n[i].shell || B.n[j].shell) { // skin against skin, and skin against frame once the skin is gone
			 V3 d = A.n[i].p - B.n[j].p; if (d.dot(d) < (r + 0.4) * (r + 0.4)) pairs.push_back({ a, b, i, j }); }
	}
}
void SoftCars::contacts(double dt) {
	for (const Pair &q : pairs) {
		SoftCar &A = cars[q.a], &B = cars[q.b]; Node &a = A.n[q.i], &b = B.n[q.j];
		V3 pa = a.p + A.fr.rot(a.inset), pb = b.p + B.fr.rot(b.inset), d = pa - pb; double l2 = d.dot(d); if (l2 >= 4 * SR * SR) continue;
		double l = std::sqrt(l2) + 1e-6; V3 n = d * (1 / l), rv = a.v - b.v;
		// bumpers shove, they do not climb: two cars on their wheels push each other mostly sideways
		if (A.fr.y.y > 0.6 && B.fr.y.y > 0.6 && std::fabs(A.fr.o.y - B.fr.o.y) < 0.8) { V3 s = { n.x, n.y * 0.25, n.z }; if (s.len() > 0.2) n = s.unit(); }
		 double vn = rv.dot(n), F = 7.5e5 * (2 * SR - l) - 700 * vn; if (F <= 0) continue; F = std::min(F, 1.2e5);
		V3 t = rv - n * vn; double tl = t.len(); V3 f = n * F; if (tl > 1e-4) f -= t * (std::min(0.32 * F, 500 * tl) / tl);
		a.f += f; b.f -= f; a.wear += F * tl * dt; b.wear += F * tl * dt;
		Hit *h = nullptr; for (auto &e : hits) if (e.a == q.a && e.b == q.b) { h = &e; break; }
		if (!h) { hits.push_back({ q.a, q.b, 0, {}, 0 }); h = &hits.back(); } h->imp += F * dt; h->pos += (pa + pb) * 0.5; h->cnt++;
	}
}
void SoftCars::measure(SoftCar &c) {
	V3 p, L; double I = 0; for (auto &n : c.n) p += n.v * n.m; c.vel = p * (1 / c.mass); V3 C = c.fr.to_world(c.rest_c);
	for (auto &n : c.n) { V3 r = n.p - C; L += r.cross(n.v - c.vel) * n.m; I += r.dot(r) * n.m; } c.omega = L * (1 / (I * 0.8));
}
void SoftCars::step(double dt) {
	hits.clear(); find_pairs(); double h = dt / substeps;
	for (auto &c : cars) c.wall_imp = 0;
	for (int s = 0; s < substeps; s++) {
		for (auto &c : cars) { if (c.asleep) continue;
			for (auto &n : c.n) n.f = { 0, -9.81 * n.m, 0 };
			frame_of(c); if (s % 4 == 0) measure(c); if (s % 8 == 0) ground(c);
			beams(c, h); wheels(c, h); hit_posts(c, h);
			for (auto &n : c.n) {                      // bodywork on the road and the walls
				double hgt = n.p.dot(n.gn) - n.gd;
				if (hgt < 0.03) { double vn = n.v.dot(n.gn), F = std::max(0.0, 2.5e5 * (0.03 - hgt) - 500 * vn); V3 t = n.v - n.gn * vn; double tl = t.len(); n.f += n.gn * F; if (tl > 1e-3) n.f -= t * (std::min(0.45 * F, 300 * tl) / tl); n.wear += F * tl * h * 0.3; }
				double d = c.d + (n.p.x - c.gp.x) * c.out.x + (n.p.z - c.gp.z) * c.out.z, over = std::fabs(d) - THW;
				if (over > 0) { V3 wn = c.out * (d > 0 ? -1.0 : 1.0); double vn = n.v.dot(wn), F = clampd(5e5 * over - 600 * vn, 0, 1.2e5); V3 t = n.v - wn * vn; double tl = t.len(); n.f += wn * F; if (tl > 1e-3) n.f -= t * (std::min(0.14 * F, 300 * tl) / tl); n.wear += F * tl * h; c.wall_imp += F * h; c.wall_pos = n.p; }
			}
		}
		contacts(h);
		for (auto &c : cars) { if (c.asleep) continue; for (auto &n : c.n) { n.v += n.f * (n.im * h); double q = n.v.dot(n.v); if (q > 8100) n.v = n.v * (90 / std::sqrt(q)); n.p += n.v * h; } }
	}
	for (auto &c : cars) { if (c.asleep) continue;
		frame_of(c); measure(c); ground(c);
		double z[5] = { 0 }; int k[5] = { 0 };
		for (auto &n : c.n) { double q = (c.fr.to_local(n.p) - n.rest).len(); z[n.zone] += q; k[n.zone]++; }
		for (int i = 0; i < 5; i++) { static const double full[5] = { 0.75, 0.75, 0.42, 0.42, 0.32 }; c.zone[i] = std::max(c.zone[i], clampd((z[i] / k[i] - 0.02) / (full[i] * TOUGH), 0, 1)); }
		for (auto &w : c.w) if (!w.lost) { V3 a; for (int q = 0; q < 6; q++) a += (c.fr.to_local(c.n[w.n[q]].p) - c.n[w.n[q]].rest) * w.w[q]; if (a.len() > WHEEL) w.lost = true; }
		if (c.dead && c.vel.len() < 0.25) { c.still += dt; if (c.still > 1.0) { c.asleep = true; for (auto &n : c.n) n.v = {}; } } else c.still = 0;
	}
}

// ------------------------------------------------------------- interface ----
void SoftCars::set_input(int c, double t, double s, double b) { cars[c].throttle = clampd(t, -1, 1); cars[c].steer = clampd(s, -1, 1); cars[c].boost = b; }
void SoftCars::set_tuning(int c, double t, double gr) { cars[c].top = t; cars[c].grip = gr; }
void SoftCars::set_dead(int c, bool d) { cars[c].dead = d; }
void SoftCars::kick(int c, const Vector3 &dv) { for (auto &n : cars[c].n) n.v += v(dv); measure(cars[c]); }
Transform3D SoftCars::get_transform(int i) const { const Frame &f = cars[i].fr; return Transform3D(Basis(g(f.x), g(f.y), g(f.z)), g(f.o)); }
Vector3 SoftCars::get_velocity(int c) const { return g(cars[c].vel); }
Vector2 SoftCars::get_track_pos(int c) const { return Vector2(cars[c].s, cars[c].d); }
PackedVector3Array SoftCars::get_displacement(int i) const { const SoftCar &c = cars[i]; PackedVector3Array a; a.resize(c.n.size()); Vector3 *p = a.ptrw(); for (size_t k = 0; k < c.n.size(); k++) p[k] = g(c.fr.to_local(c.n[k].p) - c.n[k].rest); return a; }
PackedVector4Array SoftCars::get_skin(int i) const { const SoftCar &c = cars[i]; PackedVector4Array a; a.resize(c.n.size()); Vector4 *p = a.ptrw(); for (size_t k = 0; k < c.n.size(); k++) { V3 d = c.fr.to_local(c.n[k].p) - c.n[k].rest; double l = d.len(), m = 1.15; if (l > m * 0.6) d = d * ((m * 0.6 + m * 0.4 * std::tanh((l - m * 0.6) / (m * 0.4))) / l); p[k] = Vector4(d.x, d.y, d.z, 1 - std::exp(-c.n[k].wear / 32000)); } return a; }
PackedVector3Array SoftCars::get_rest(int i) const { PackedVector3Array a; for (auto &n : cars[i].n) a.push_back(g(n.rest)); return a; }
PackedVector3Array SoftCars::get_beam_lines(int i) const { PackedVector3Array a; const SoftCar &c = cars[i]; for (auto &b : c.b) if (!b.broken) { a.push_back(g(c.fr.to_local(c.n[b.a].p))); a.push_back(g(c.fr.to_local(c.n[b.b].p))); } return a; }
/// Per wheel: x y z (car space), steer angle, spin, slip, lost, load
PackedFloat32Array SoftCars::get_wheels(int i) const {
	const SoftCar &c = cars[i]; PackedFloat32Array a; a.resize(32); float *o = a.ptrw(); double sp = std::fabs(c.vel.dot(c.fr.z)), delta = c.steer * clampd(9.0 / (sp + 6.0), 0.085, 0.62);
	for (int k = 0; k < 4; k++) { const Wheel &w = c.w[k]; V3 P; for (int q = 0; q < 6; q++) P += c.n[w.n[q]].p * w.w[q]; P = c.fr.to_local(P) + w.off; P.y += w.travel; double q[8] = { P.x, P.y, P.z, (w.front && !c.dead ? delta * 1.6 : 0) + w.toe, w.spin, w.slip, w.lost ? 1.0 : 0.0, w.load }; for (int j = 0; j < 8; j++) o[k * 8 + j] = q[j]; }
	return a;
}
/// front, rear, left, right, cabin (0..1), broken beams, wheels lost, up-ness, wall impulse, wall pos xyz
PackedFloat32Array SoftCars::get_damage(int i) const {
	const SoftCar &c = cars[i]; PackedFloat32Array a; for (double z : c.zone) a.push_back(z); int l = 0; for (auto &w : c.w) l += w.lost;
	for (double q : { (double)c.broken, (double)l, c.fr.y.dot(c.gn), c.wall_imp, c.wall_pos.x, c.wall_pos.y, c.wall_pos.z }) a.push_back(q); return a;
}
/// Flat list per touching pair: a, b, impulse (N s), x, y, z
PackedFloat32Array SoftCars::get_hits() const { PackedFloat32Array o; for (auto &h : hits) for (double q : { (double)h.a, (double)h.b, h.imp, h.pos.x / h.cnt, h.pos.y / h.cnt, h.pos.z / h.cnt }) o.push_back(q); return o; }
/// Tie each mesh vertex to its four nearest nodes; the car shader does the rest.
Dictionary SoftCars::bind_mesh(const PackedVector3Array &vs) const {
	PackedFloat32Array idx, wt; idx.resize(vs.size() * 4); wt.resize(vs.size() * 4); float *I = idx.ptrw(), *W = wt.ptrw(); const auto &n = cars[0].n;
	for (int64_t i = 0; i < vs.size(); i++) {
		int b[5] = { 0, 0, 0, 0, 0 }; double d[5] = { 9e9, 9e9, 9e9, 9e9, 9e9 }; V3 p = v(vs[i]);
		for (int k = 0; k < (int)n.size(); k++) { double q = (n[k].rest - p).len(); for (int s = 0; s < 5; s++) if (q < d[s]) { for (int t = 4; t > s; t--) { d[t] = d[t - 1]; b[t] = b[t - 1]; } d[s] = q; b[s] = k; break; } }
		double sum = 0, w[4]; for (int s = 0; s < 4; s++) { double q = 1 - d[s] / (d[4] * 1.0001); w[s] = q * q / (d[s] + 0.02) + 1e-6; sum += w[s]; } for (int s = 0; s < 4; s++) { I[i * 4 + s] = b[s]; W[i * 4 + s] = w[s] / sum; }
	}
	Dictionary o; o["indices"] = idx; o["weights"] = wt; return o;
}
Dictionary SoftCars::get_stats() const { Dictionary o; o["nodes"] = cars.empty() ? 0 : (int)cars[0].n.size(); o["beams"] = cars.empty() ? 0 : (int)cars[0].b.size(); o["mass"] = cars.empty() ? 0.0 : cars[0].mass; o["hz"] = substeps * 60; o["pairs"] = (int)pairs.size(); return o; }

void SoftCars::_bind_methods() {
	ClassDB::bind_method(D_METHOD("set_track", "half_straight", "radius", "half_width", "bank_straight", "bank_corner"), &SoftCars::set_track);
	ClassDB::bind_method(D_METHOD("track_height", "s", "d"), &SoftCars::track_height);
	ClassDB::bind_method(D_METHOD("add_bump", "s", "up", "down", "height", "d0", "d1"), &SoftCars::add_bump);
	ClassDB::bind_method(D_METHOD("add_post", "x", "z", "radius", "height"), &SoftCars::add_post);
	ClassDB::bind_method(D_METHOD("set_plow", "car", "front_scale"), &SoftCars::set_plow);
	ClassDB::bind_method(D_METHOD("add_car", "transform"), &SoftCars::add_car);
	ClassDB::bind_method(D_METHOD("place", "car", "transform", "repair"), &SoftCars::place);
	ClassDB::bind_method(D_METHOD("set_input", "car", "throttle", "steer", "boost"), &SoftCars::set_input);
	ClassDB::bind_method(D_METHOD("set_tuning", "car", "top_scale", "grip_scale"), &SoftCars::set_tuning);
	ClassDB::bind_method(D_METHOD("set_dead", "car", "dead"), &SoftCars::set_dead);
	ClassDB::bind_method(D_METHOD("set_strength", "scale"), &SoftCars::set_strength);
	ClassDB::bind_method(D_METHOD("set_body", "skin", "tough"), &SoftCars::set_body);
	ClassDB::bind_method(D_METHOD("kick", "car", "velocity_change"), &SoftCars::kick);
	ClassDB::bind_method(D_METHOD("step", "dt"), &SoftCars::step);
	ClassDB::bind_method(D_METHOD("get_transform", "car"), &SoftCars::get_transform);
	ClassDB::bind_method(D_METHOD("get_velocity", "car"), &SoftCars::get_velocity);
	ClassDB::bind_method(D_METHOD("get_track_pos", "car"), &SoftCars::get_track_pos);
	ClassDB::bind_method(D_METHOD("get_displacement", "car"), &SoftCars::get_displacement);
	ClassDB::bind_method(D_METHOD("get_skin", "car"), &SoftCars::get_skin);
	ClassDB::bind_method(D_METHOD("get_rest", "car"), &SoftCars::get_rest);
	ClassDB::bind_method(D_METHOD("get_beam_lines", "car"), &SoftCars::get_beam_lines);
	ClassDB::bind_method(D_METHOD("get_wheels", "car"), &SoftCars::get_wheels);
	ClassDB::bind_method(D_METHOD("get_damage", "car"), &SoftCars::get_damage);
	ClassDB::bind_method(D_METHOD("get_hits"), &SoftCars::get_hits);
	ClassDB::bind_method(D_METHOD("bind_mesh", "vertices"), &SoftCars::bind_mesh);
	ClassDB::bind_method(D_METHOD("get_stats"), &SoftCars::get_stats);
}
