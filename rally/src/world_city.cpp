// Dustline Rally - the city: a planner that lays side streets, rows of buildings standing wall to wall, alleys and
// small parks along the road, and a builder that turns the plan into streets, facades and everything that stands on them.
//
// The whole city stands on level ground: asphalt at 0, pavements at kKerb. Nothing is glued a few millimetres above
// something else, so no surface pokes through or fights with another.
#include "facade.hpp"
#include "mesh_builder.hpp"
#include "world.hpp"

#include <functional>

namespace rally {

namespace {

constexpr float kSlab = 0.145f;      // top of the kerb stones and the slabs behind them
constexpr float kSlabW = 3.3f;       // how far the slabs reach back from the kerb (the ground's own paving carries on)
constexpr float kFront = 5.0f;       // building line, from the edge of the asphalt
const Color kPave = Rgb(154, 151, 144), kStone = Rgb(186, 184, 177), kAsphalt = Rgb(74, 75, 77), kPaint = Rgb(214, 213, 206);

struct Obb { Vector3 c; float yaw, hw, hd; };

// separating axis test on the ground plane
bool Overlap(const Obb& a, const Obb& b, float gap) {
    Vector2 ax[4] = {{std::cos(a.yaw), -std::sin(a.yaw)}, {std::sin(a.yaw), std::cos(a.yaw)}, {std::cos(b.yaw), -std::sin(b.yaw)}, {std::sin(b.yaw), std::cos(b.yaw)}};
    Vector2 d{b.c.x - a.c.x, b.c.z - a.c.z};
    for (int k = 0; k < 4; ++k) {
        auto ext = [&](int o, float hw, float hd) {
            return hw * std::fabs(ax[k].x * ax[o].x + ax[k].y * ax[o].y) + hd * std::fabs(ax[k].x * ax[o + 1].x + ax[k].y * ax[o + 1].y);
        };
        if (std::fabs(d.x * ax[k].x + d.y * ax[k].y) > ext(0, a.hw, a.hd) + ext(2, b.hw, b.hd) + gap) return false;
    }
    return true;
}

Matrix At(Vector3 p, float yaw) { return MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(p.x, p.y, p.z)); }

const Color kCarPaints[] = {Rgb(196, 198, 202), Rgb(34, 35, 38), Rgb(124, 22, 24), Rgb(28, 52, 104), Rgb(226, 226, 222),
                            Rgb(88, 94, 100), Rgb(44, 66, 52), Rgb(128, 118, 100), Rgb(118, 122, 128), Rgb(52, 36, 30)};

// A parked car, lofted from cross-sections so it has shoulders, a raked screen and rounded ends. Paint and glass go into the
// reflective mesh. kind: 0 saloon, 1 hatch, 2 van.
void ParkedCar(MeshBuilder& matt, MeshBuilder& shiny, const Matrix& xf, Color body, int kind) {
    struct St { float z, w, sill, belt, deck; };           // half width, bottom, shoulder and deck heights
    static const St saloon[] = {{2.26f, 0.60f, 0.34f, 0.56f, 0.60f}, {2.18f, 0.76f, 0.24f, 0.64f, 0.70f}, {1.85f, 0.86f, 0.22f, 0.72f, 0.80f}, {1.1f, 0.90f, 0.22f, 0.80f, 0.90f},
                               {0.2f, 0.91f, 0.22f, 0.86f, 0.93f}, {-1.0f, 0.91f, 0.22f, 0.89f, 0.96f}, {-1.7f, 0.89f, 0.23f, 0.91f, 0.99f}, {-2.12f, 0.82f, 0.28f, 0.88f, 0.97f}, {-2.24f, 0.68f, 0.38f, 0.78f, 0.86f}};
    static const St hatch[] = {{2.02f, 0.58f, 0.34f, 0.56f, 0.62f}, {1.94f, 0.74f, 0.24f, 0.66f, 0.74f}, {1.65f, 0.84f, 0.22f, 0.76f, 0.85f}, {1.0f, 0.88f, 0.22f, 0.84f, 0.94f},
                              {0.2f, 0.89f, 0.22f, 0.90f, 0.97f}, {-0.9f, 0.89f, 0.22f, 0.93f, 1.0f}, {-1.5f, 0.87f, 0.23f, 0.94f, 1.0f}, {-1.86f, 0.80f, 0.28f, 0.92f, 1.0f}, {-1.98f, 0.70f, 0.38f, 0.82f, 0.90f}};
    static const St van[] = {{2.42f, 0.70f, 0.36f, 0.70f, 0.78f}, {2.34f, 0.86f, 0.26f, 0.86f, 0.96f}, {2.0f, 0.95f, 0.24f, 1.0f, 1.10f}, {1.5f, 0.98f, 0.24f, 1.08f, 1.16f},
                            {0.5f, 0.99f, 0.24f, 1.10f, 1.18f}, {-0.8f, 0.99f, 0.24f, 1.10f, 1.18f}, {-1.8f, 0.99f, 0.24f, 1.10f, 1.18f}, {-2.32f, 0.97f, 0.26f, 1.10f, 1.18f}, {-2.42f, 0.92f, 0.36f, 1.08f, 1.16f}};
    const St* s = kind == 0 ? saloon : (kind == 1 ? hatch : van);
    const int N = 9;
    auto V = [&](Vector3 p) { return Vector3Transform(p, xf); };
    auto quad = [&](MeshBuilder& mb, Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 in, Color col) { mb.QuadOut(V(a), V(b), V(c), V(d), V(in), col); };
    // smooth-shaded loft: the normal of each ring point comes from its neighbours
    auto loft = [&](MeshBuilder& mb, std::vector<std::vector<Vector3>>& r, Color col) {
        int R = (int)r.size(), P = (int)r[0].size();
        Vector3 o = V({0, 0, 0});
        auto nrm = [&](int i, int j) {
            Vector3 a = Vector3Subtract(r[std::min(i + 1, R - 1)][j], r[std::max(i - 1, 0)][j]), b = Vector3Subtract(r[i][std::min(j + 1, P - 1)], r[i][std::max(j - 1, 0)]);
            Vector3 n = Vector3CrossProduct(a, b);
            Vector3 out{r[i][j].x, r[i][j].y - 0.55f, r[i][j].z * 0.2f};
            if (Vector3DotProduct(n, out) < 0) n = Vector3Negate(n);
            return Vector3Normalize(Vector3Subtract(V(Vector3Normalize(n)), o));
        };
        for (int i = 0; i + 1 < R; ++i)
            for (int j = 0; j + 1 < P; ++j) {
                Vector3 p[4] = {V(r[i][j]), V(r[i + 1][j]), V(r[i + 1][j + 1]), V(r[i][j + 1])}, n[4] = {nrm(i, j), nrm(i + 1, j), nrm(i + 1, j + 1), nrm(i, j + 1)};
                Vector3 f = Vector3CrossProduct(Vector3Subtract(p[1], p[0]), Vector3Subtract(p[2], p[0]));
                if (Vector3Length(f) < 1e-7f) f = Vector3CrossProduct(Vector3Subtract(p[2], p[0]), Vector3Subtract(p[3], p[0]));
                bool fl = Vector3DotProduct(f, Vector3Add(n[0], n[2])) < 0;
                if (fl) { mb.TriN(p[0], p[2], p[1], n[0], n[2], n[1], col, col, col); mb.TriN(p[0], p[3], p[2], n[0], n[3], n[2], col, col, col); }
                else { mb.TriN(p[0], p[1], p[2], n[0], n[1], n[2], col, col, col); mb.TriN(p[0], p[2], p[3], n[0], n[2], n[3], col, col, col); }
            }
    };
    std::vector<std::vector<Vector3>> rings;
    for (int i = 0; i < N; ++i) {
        const St& q = s[i];
        rings.push_back({{-q.w * 0.93f, q.sill, q.z}, {-q.w, q.sill + 0.16f, q.z}, {-q.w * 0.985f, q.belt - 0.06f, q.z}, {-q.w * 0.94f, q.belt, q.z}, {-q.w * 0.7f, q.deck, q.z}, {0, q.deck + 0.025f, q.z},
                         {q.w * 0.7f, q.deck, q.z}, {q.w * 0.94f, q.belt, q.z}, {q.w * 0.985f, q.belt - 0.06f, q.z}, {q.w, q.sill + 0.16f, q.z}, {q.w * 0.93f, q.sill, q.z}});
    }
    loft(shiny, rings, body);
    for (int e = 0; e < 2; ++e) {  // nose and tail panels
        const std::vector<Vector3>& r = rings[e ? N - 1 : 0];
        for (int j = 0; j < 5; ++j) quad(shiny, r[j], r[j + 1], r[9 - j], r[10 - j], {0, 0.6f, 0}, body);
    }
    // the glasshouse: dark glass below a painted roof, with painted pillars
    const float zf = kind == 0 ? 0.95f : (kind == 1 ? 0.95f : 1.85f), zr = kind == 0 ? -1.62f : (kind == 1 ? -1.86f : -2.36f);
    const float rf = kind == 0 ? 0.12f : (kind == 1 ? 0.18f : 1.25f), rr = kind == 0 ? -0.95f : (kind == 1 ? -1.55f : -2.30f), roof = kind == 0 ? 1.42f : (kind == 1 ? 1.48f : 2.02f);
    const float bw = kind == 2 ? 0.93f : 0.80f, tw = kind == 2 ? 0.86f : 0.60f, by = kind == 2 ? 1.08f : 0.88f;
    const Color glass = Rgb(18, 22, 27);
    Vector3 b0{-bw, by, zf}, b1{bw, by, zf}, b2{bw, by, zr}, b3{-bw, by, zr}, t0{-tw, roof, rf}, t1{tw, roof, rf}, t2{tw, roof, rr}, t3{-tw, roof, rr}, in{0, 1.0f, (zf + zr) * 0.5f};
    quad(shiny, b0, b1, t1, t0, in, glass);
    if (kind == 2) {
        quad(shiny, b1, b2, t2, t1, in, body); quad(shiny, b3, b0, t0, t3, in, body); quad(shiny, b2, b3, t3, t2, in, body);
        for (int e = -1; e <= 1; e += 2)  // cab door glass
            quad(shiny, {e * (bw + 0.004f), 1.22f, 1.55f}, {e * (bw + 0.004f), 1.22f, 0.75f}, {e * (tw + 0.02f), 1.86f, 0.75f}, {e * (tw + 0.02f), 1.86f, 1.22f}, in, glass);
    } else {
        quad(shiny, b1, b2, t2, t1, in, glass); quad(shiny, b3, b0, t0, t3, in, glass); quad(shiny, b2, b3, t3, t2, in, glass);
        for (int e = -1; e <= 1; e += 2) {
            auto post = [&](float z0, float z1, float w) {  // a pillar on the side glass from the belt to the roof
                float o = 0.012f;
                quad(shiny, {e * (bw + o), by, z0 - w}, {e * (bw + o), by, z0 + w}, {e * (tw + o), roof, z1 + w * 0.8f}, {e * (tw + o), roof, z1 - w * 0.8f}, in, body);
            };
            post(zf - 0.05f, rf - 0.04f, 0.045f); post((zf + zr) * 0.5f - 0.05f, (rf + rr) * 0.5f, 0.05f); post(zr + 0.12f, rr + 0.10f, 0.12f);
        }
    }
    std::vector<std::vector<Vector3>> top;
    for (int i = 0; i < 5; ++i) {
        float t = i / 4.0f, z = rf + 0.06f + (rr - rf - 0.12f) * t, dome = 0.045f * std::sin(t * kPi), w = tw + 0.02f;
        top.push_back({{-w, roof - 0.03f, z}, {-w * 0.86f, roof + 0.02f + dome * 0.6f, z}, {0, roof + 0.045f + dome, z}, {w * 0.86f, roof + 0.02f + dome * 0.6f, z}, {w, roof - 0.03f, z}});
    }
    loft(shiny, top, body);
    // wheels in dark arches
    const float R = kind == 2 ? 0.34f : 0.32f, wz = kind == 0 ? 1.38f : (kind == 1 ? 1.26f : 1.55f);
    for (int e = -1; e <= 1; e += 2)
        for (int q = -1; q <= 1; q += 2) {
            float x = e * (kind == 2 ? 0.99f : 0.905f), z = q * wz;
            matt.Cylinder(V({x - e * 0.10f, R + 0.02f, z}), V({x + e * 0.006f, R + 0.02f, z}), R + 0.06f, R + 0.06f, 16, Rgb(10, 10, 11), false, true);
            matt.Cylinder(V({x - e * 0.10f, R, z}), V({x + e * 0.016f, R, z}), R, R - 0.02f, 16, Rgb(24, 24, 26), false, true);
            matt.Cylinder(V({x, R, z}), V({x + e * 0.022f, R, z}), R * 0.68f, R * 0.64f, 12, Rgb(150, 153, 158), false, true);
            for (int k = 0; k < 5; ++k) {
                float a = kTwoPi * k / 5.0f;
                Vector3 c{x + e * 0.024f, R + std::sin(a) * R * 0.38f, z + std::cos(a) * R * 0.38f};
                matt.Cylinder(V({c.x - e * 0.01f, c.y, c.z}), V(c), R * 0.13f, R * 0.13f, 6, Rgb(28, 29, 31), false, true);
            }
        }
    // door shut lines, handles and a dark sill
    for (int e = -1; e <= 1; e += 2) {
        auto widthAt = [&](float z, float& w, float& belt) {
            int i = 0;
            while (i < N - 2 && s[i + 1].z > z) ++i;
            float t = Clampf((s[i].z - z) / (s[i].z - s[i + 1].z), 0.0f, 1.0f);
            w = Lerp(s[i].w, s[i + 1].w, t); belt = Lerp(s[i].belt, s[i + 1].belt, t);
        };
        const Color seam = Rgb(12, 12, 13);
        float cuts[3] = {kind == 2 ? 1.05f : 0.78f, kind == 2 ? 0.05f : -0.28f, kind == 0 ? -1.12f : -0.28f};
        for (float z : cuts) {
            float w, b;
            widthAt(z, w, b);
            float o = 0.004f;
            quad(matt, {e * (w + o), 0.40f, z - 0.005f}, {e * (w + o), 0.40f, z + 0.005f}, {e * (w * 0.985f + o), b - 0.06f, z + 0.005f}, {e * (w * 0.985f + o), b - 0.06f, z - 0.005f}, {0, 0.6f, z}, seam);
            quad(matt, {e * (w * 0.985f + o), b - 0.06f, z - 0.005f}, {e * (w * 0.985f + o), b - 0.06f, z + 0.005f}, {e * (w * 0.94f + o), b + 0.004f, z + 0.005f}, {e * (w * 0.94f + o), b + 0.004f, z - 0.005f}, {0, 0.6f, z}, seam);
        }
        for (int d = 0; d < (kind == 0 ? 2 : 1); ++d) {
            float z = (d ? -0.98f : (kind == 2 ? 0.18f : -0.14f)), w, b;
            widthAt(z, w, b);
            shiny.Box({e * (w * 0.985f + 0.008f), b - 0.10f, z}, {0.012f, 0.012f, 0.075f}, body, &xf);
        }
        float w0, b0_;
        widthAt(0, w0, b0_);
        matt.Box({e * (w0 - 0.035f), 0.215f, 0}, {0.03f, 0.03f, wz - R - 0.10f}, Rgb(18, 18, 20), &xf);
    }
    // lamps, grille, plates, bumper strip
    const St& nf = s[1]; const St& nr = s[N - 2];
    for (int e = -1; e <= 1; e += 2) {
        shiny.Box({e * nf.w * 0.74f, nf.belt - 0.07f, nf.z + 0.012f}, {0.15f, 0.055f, 0.05f}, Rgb(206, 212, 216), &xf);
        shiny.Box({e * nr.w * 0.78f, nr.belt - 0.10f, nr.z - 0.04f}, {0.14f, 0.07f, 0.05f}, Rgb(122, 14, 14), &xf);
        matt.Box({e * (kind == 2 ? 1.06f : 0.96f), by + 0.10f, zf - 0.28f}, {0.09f, 0.06f, 0.05f}, body, &xf);
    }
    matt.Box({0, 0.46f, s[0].z - 0.01f}, {0.42f, 0.07f, 0.02f}, Rgb(16, 16, 18), &xf);
    matt.Box({0, 0.36f, s[0].z + 0.012f}, {0.24f, 0.05f, 0.008f}, Rgb(222, 222, 214), &xf);
    matt.Box({0, 0.52f, s[N - 1].z - 0.012f}, {0.24f, 0.05f, 0.008f}, Rgb(222, 222, 214), &xf);
}

}  // namespace

void StreetTree(MeshBuilder& fb, Vector3 b, float h, const Theme& t, Rng& rng, bool birch) {
            // a street tree: tapering trunk, forked limbs, and a crown made of several clumps with sky between them
            Color bark = ColorMix(Rgb(92, 78, 64), Rgb(112, 104, 92), rng.F()), leaf = ColorMix(t.leafA, t.leafB, rng.F());
            if (birch) { bark = Rgb(206, 202, 190); leaf = ColorMix(Rgb(74, 104, 44), Rgb(112, 130, 54), rng.F()); }
    Vector3 lean{rng.Range(-0.12f, 0.12f), 0, rng.Range(-0.12f, 0.12f)};
            Vector3 fork = Vector3Add(b, {lean.x, h * 0.36f, lean.z});
            fb.Cylinder(b, Vector3Add(b, {0, 0.25f, 0}), 0.20f, 0.145f, 9, bark, false, false);
            fb.Cylinder(Vector3Add(b, {0, 0.25f, 0}), fork, 0.145f, 0.11f, 9, bark, false, false);
            if (birch)
        for (int k = 0; k < 7; ++k) {  // dark scars on the white bark
            float a = rng.Range(0.0f, kTwoPi), by = h * rng.Range(0.05f, 0.34f), r = Lerp(0.138f, 0.104f, by / (h * 0.36f));
            Vector3 c = Vector3Add(Vector3Lerp(b, fork, by / (h * 0.36f)), {std::cos(a) * r, 0, std::sin(a) * r});
            Matrix m = MatrixMultiply(MatrixRotateY(-a), MatrixTranslate(c.x, c.y, c.z));
            fb.Box({0, 0, 0}, {0.012f, rng.Range(0.012f, 0.03f), rng.Range(0.03f, 0.06f)}, Rgb(46, 43, 39), &m);
        }
    int limbs = 5;
            float a0 = rng.Range(0.0f, kTwoPi);
            for (int k = 0; k < limbs; ++k) {
                float a = a0 + kTwoPi * k / limbs + rng.Range(-0.3f, 0.3f), rr = h * rng.Range(0.15f, 0.24f);
                Vector3 tip = Vector3Add(fork, {std::cos(a) * rr, h * rng.Range(0.20f, 0.40f), std::sin(a) * rr});
                Vector3 mid = Vector3Add(Vector3Lerp(fork, tip, 0.5f), {0, h * 0.02f, 0});
                fb.Cylinder(fork, mid, 0.075f, 0.05f, 6, bark, false, false);
                fb.Cylinder(mid, tip, 0.05f, 0.02f, 5, bark, false, false);
                float cr = h * rng.Range(0.13f, 0.18f);
#if defined(DUSTLINE_LIGHT)
                fb.LeafCrown(tip, {cr * 1.25f, cr, cr * 1.25f}, 7, rng, ColorScale(leaf, rng.Range(0.86f, 1.1f)), 0.5f);
#else
                fb.LeafCrown(tip, {cr * 1.25f, cr, cr * 1.25f}, 13, rng, ColorScale(leaf, rng.Range(0.86f, 1.1f)), 0.5f);
#endif
            }
            fb.LeafCrown(Vector3Add(fork, {0, h * 0.48f, 0}), {h * 0.17f, h * 0.14f, h * 0.17f}, 10, rng, leaf, 0.5f);
}

void BuildCityCar(MeshBuilder& matt, MeshBuilder& shiny, const Matrix& xf, Color body, int kind) { ParkedCar(matt, shiny, xf, body, kind); }

float World::StreetDistance(float x, float z) const {
    float best = 1e9f;
    for (const CityStreet& s : streets) {
        float dx = x - s.o.x, dz = z - s.o.z;
        float u = dx * s.dir.x + dz * s.dir.z, l = dx * s.right.x + dz * s.right.z;
        float du = std::max(0.0f, std::max(-u, u - s.len)), dl = std::fabs(l) - s.half;
        best = std::min(best, du > 0 ? std::sqrt(du * du + std::max(0.0f, dl) * std::max(0.0f, dl)) : dl);
    }
    return best;
}

// ------------------------------------------------------------------------------------------------ the plan
void World::PlanCity() {
    Rng rng(seed * 7u + 101u);
    const float rhw = roadHalfWidth, total = TrackLength();
    const int n = (int)track.size();
    auto nearRoad = [&](float x, float z) {  // distance to the road's centre line (exact close by, coarse far away)
        float d = GridSample(roadDist, x, z);
        return d < 1e6f ? d : std::max(rhw + 18.0f, CoarseTrackDist(x, z) - 6.0f);
    };
    // ---- side streets, off the straighter stretches
    float last = -1e9f;
    int side = 1;
    for (int i = 16; i < n - 16 && streets.size() < 16; i += 2) {
        const TrackSample& s = Sample(i);
        if (s.dist - last < 105.0f || std::fabs(s.curv) > 1.0f / 130.0f) continue;
        for (int tryside = 0; tryside < 2; ++tryside) {
            side = -side;
            Vector3 dir = Vector3Scale(s.right, (float)side);
            float len = rhw;
            for (float d = rhw + 3.0f; d < rhw + 96.0f; d += 3.0f) {
                bool ok = true;
                for (float l = -16.0f; l <= 16.0f && ok; l += 8.0f) {
                    Vector3 p = Vector3Add(Vector3Add(s.pos, Vector3Scale(dir, d + 4.0f)), Vector3Scale(s.tan, l));
                    if (nearRoad(p.x, p.z) < std::min(d + 1.0f, rhw + 17.0f) || InGarageLot(p.x, p.z, 7.0f) || std::fabs(p.x) > half - 60.0f || std::fabs(p.z) > half - 60.0f) ok = false;
                }
                if (!ok) break;
                len = d;
            }
            if (len < rhw + 42.0f) continue;
            CityStreet cs{{s.pos.x, 0, s.pos.z}, dir, s.tan, rhw, len - 4.0f, 3.9f, i, side};
            bool clash = false;
            for (const CityStreet& o : streets) {
                Obb a{Vector3Add(cs.o, Vector3Scale(cs.dir, cs.len * 0.5f)), std::atan2(cs.dir.x, cs.dir.z), 26.0f, cs.len * 0.5f};
                Obb b{Vector3Add(o.o, Vector3Scale(o.dir, o.len * 0.5f)), std::atan2(o.dir.x, o.dir.z), 26.0f, o.len * 0.5f};
                if (Overlap(a, b, 0)) clash = true;
            }
            if (clash) continue;
            streets.push_back(cs);
            last = s.dist;
            break;
        }
    }
    // ---- building lots
    std::vector<Obb> taken;
    for (const CityStreet& s : streets)
        taken.push_back({Vector3Add(s.o, Vector3Scale(s.dir, s.len * 0.5f)), std::atan2(s.dir.x, s.dir.z), s.half + kSlabW, s.len * 0.5f});
    if (garage.on) {
        float hd = garage.halfD + garage.driveLen * 0.5f + 1.0f;
        taken.push_back({garage.ToWorld({0, 0, garage.driveLen * 0.5f}), garage.yaw, garage.halfW + 3.8f, hd});
    }
    auto fits = [&](const Obb& o, float roadGap) {
        Matrix m = At(o.c, o.yaw);
        for (int a = -2; a <= 2; ++a)
            for (int b = -2; b <= 2; ++b) {
                Vector3 p = Vector3Transform({a * 0.5f * o.hw, 0, b * 0.5f * o.hd}, m);
                if (nearRoad(p.x, p.z) < rhw + roadGap || std::fabs(p.x) > half - 24.0f || std::fabs(p.z) > half - 24.0f) return false;
            }
        for (const Obb& t : taken)
            if (Overlap(o, t, 0.04f)) return false;
        return true;
    };
    auto floorsToH = [](float want) { return 4.2f + 3.3f * std::max(1.0f, std::round((want - 5.4f) / 3.3f)) + 1.15f; };
    struct Frame { Vector3 p, out; };
    auto row = [&](float len, const std::function<Frame(float)>& at, float off, int kind, float roadGap) {
        int run = rng.Int(2, 4), prev = -1;
        bool alley = false;
        float parkAt = kind == 0 ? rng.Range(120.0f, 300.0f) : 1e9f;
        for (float s = 0; s < len;) {
            bool park = s > parkAt;
            float w = park ? 24.0f : rng.Range(kind == 2 ? 15.0f : 12.0f, kind == 2 ? 26.0f : 22.0f), d = park ? 20.0f : rng.Range(12.0f, kind == 2 ? 18.0f : 16.0f);
            bool placed = false;
            for (int t = 0; t < 3 && !placed; ++t, w *= 0.74f) {
                Frame f = at(s + w * 0.5f);
                Obb o{Vector3Add(f.p, Vector3Scale(f.out, off + d * 0.5f)), std::atan2(-f.out.x, -f.out.z), w * 0.5f, d * 0.5f};
                if (!fits(o, roadGap)) { if (park) break; continue; }
                CityLot L{o.c, o.yaw, o.hw, o.hd, 0, park ? LotKind::Park : (kind == 2 ? LotKind::Back : LotKind::Shop), 0, 0};
                if (!park) {
                    bool tower = rng.Chance(kind == 2 ? 0.3f : 0.12f) && w > 14.0f;
                    L.H = floorsToH(tower ? rng.Range(34.0f, 72.0f) : (kind == 2 ? rng.Range(16.0f, 34.0f) : rng.Range(11.0f, 24.0f)));
                    if (tower) L.kind = LotKind::Tower;
                }
                taken.push_back(o);
                lots.push_back(L);
                if (alley && prev >= 0) {
                    // the gap to the last building becomes an alley, if both of them really stand beside it
                    const CityLot& A = lots[prev];
                    Vector3 gapv = Vector3Subtract(o.c, A.c);
                    float g = Vector3Length(gapv) - o.hw - A.hw;
                    if (g > 3.0f && g < 7.5f && A.kind != LotKind::Park && !park) {
                        Vector3 dirAB = Vector3Normalize(gapv);
                        alleys.push_back({Vector3Add(A.c, Vector3Scale(dirAB, A.hw + g * 0.5f)), std::atan2(-(f.out.x), -(f.out.z)), g * 0.5f, std::min(o.hd, A.hd)});
                        taken.push_back({alleys.back().c, alleys.back().yaw, 1.6f, alleys.back().hd});
                    }
                }
                prev = (int)lots.size() - 1;
                placed = true;
            }
            if (!placed) { if (park) parkAt = s + 25.0f; s += 1.5f; prev = -1; alley = false; continue; }
            if (park) parkAt = s + rng.Range(260.0f, 420.0f);
            s += w / 0.74f;  // (the loop shrank w once more on its way out)
            if (--run <= 0 && kind != 2) { alley = true; s += 4.3f; run = rng.Int(2, 4); }
            else { alley = false; s += 0.08f; }
        }
    };
    // the end of every side street is closed off by a building looking straight down it
    for (const CityStreet& s : streets) {
        float w = 26.0f, d = 15.0f;
        for (int t = 0; t < 3; ++t, w *= 0.8f) {
            Obb o{Vector3Add(s.o, Vector3Scale(s.dir, s.len + 3.5f + d * 0.5f)), std::atan2(-s.dir.x, -s.dir.z), w * 0.5f, d * 0.5f};
            if (!fits(o, 12.0f)) continue;
            taken.push_back(o);
            lots.push_back({o.c, o.yaw, o.hw, o.hd, floorsToH(rng.Range(14.0f, 40.0f)), LotKind::Shop, 0, 0});
            break;
        }
    }
    for (int sd = -1; sd <= 1; sd += 2)
        row(total, [&](float s) { return Frame{{PointAt(s).x, 0, PointAt(s).z}, Vector3Scale(Sample((int)(s / SampleSpacing())).right, (float)sd)}; }, rhw + kFront, 0, kFront - 0.7f);
    for (const CityStreet& s : streets)
        for (int sd = -1; sd <= 1; sd += 2)
            row(s.len - rhw - 8.0f, [&](float u) { return Frame{Vector3Add(s.o, Vector3Scale(s.dir, rhw + 8.0f + u)), Vector3Scale(s.right, (float)sd)}; }, s.half + kFront - 0.6f, 1, 9.0f);
    for (int band = 0; band < 3; ++band)
        for (int sd = -1; sd <= 1; sd += 2)
            row(total, [&](float s) { return Frame{{PointAt(s).x, 0, PointAt(s).z}, Vector3Scale(Sample((int)(s / SampleSpacing())).right, (float)sd)}; },
                rhw + 28.0f + band * 25.0f, 2, 19.0f);
    // ---- which walls are hidden or look onto a neighbour
    for (size_t i = 0; i < lots.size(); ++i) {
        CityLot& L = lots[i];
        if (L.kind == LotKind::Park) continue;
        Matrix m = At(L.c, L.yaw);
        for (int f = 1; f < 4; ++f) {
            int hit = 0;
            float far = f == 1 ? 9.0f : 6.0f;
            bool close = true;
            for (int k = -1; k <= 1; ++k) {
                bool h = false, h2 = false;
                for (const CityLot& o : lots) {
                    if (&o == &L || o.kind == LotKind::Park) continue;
                    for (float g : {0.7f, far * 0.5f, far}) {
                        Vector3 q = f == 1 ? Vector3{k * 0.8f * L.hw, 0, -L.hd - g} : Vector3{(f == 2 ? 1.0f : -1.0f) * (L.hw + g), 0, k * 0.8f * L.hd};
                        Vector3 p = Vector3Transform(q, m);
                        if (Overlap({p, 0, 0.05f, 0.05f}, {o.c, o.yaw, o.hw, o.hd}, 0)) { h = true; if (g < 1.0f) h2 = true; }
                    }
                }
                hit += h;
                if (!h2) close = false;
            }
            if (close) L.blank |= 1u << f;
            else if (hit > 0 || (f == 1 && L.kind != LotKind::Tower)) L.service |= 1u << f;
        }
    }
    // ---- people walking the pavements, both ways, on both sides
#if defined(DUSTLINE_LIGHT)
    const int count = (int)(total / 16.0f);
#else
    const int count = (int)(total / 9.0f);
#endif
    static const Color coats[] = {Rgb(38, 42, 50), Rgb(92, 62, 44), Rgb(126, 128, 132), Rgb(44, 62, 92), Rgb(108, 34, 38), Rgb(196, 188, 170), Rgb(58, 76, 58), Rgb(150, 112, 64)};
    static const Color skins[] = {Rgb(236, 196, 160), Rgb(198, 150, 110), Rgb(140, 96, 64), Rgb(96, 64, 44)};
    for (int k = 0; k < count; ++k) {
        Walker w;
        w.s = rng.Range(0.0f, total);
        w.lat = (rng.Chance(0.5f) ? 1.0f : -1.0f) * (rhw + rng.Range(2.3f, 4.1f));
        w.speed = (rng.Chance(0.5f) ? 1.0f : -1.0f) * rng.Range(1.05f, 1.6f);
        w.phase = rng.Range(0.0f, 60.0f);
        w.scale = rng.Range(0.94f, 1.05f);
        w.jacket = coats[rng.Int(0, 7)];
        w.skin = skins[rng.Int(0, 3)];
        walkers.push_back(w);
    }
}

// ------------------------------------------------------------------------------------------------ the builder
void World::BuildCity(bool meshes, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage, std::vector<MeshBuilder>& glow,
                      std::vector<MeshBuilder>& glass, const std::function<int(float, float)>& region) {
    Rng rng(seed * 5u + 23u);
    const Theme& t = *theme;
    const float rhw = roadHalfWidth;
    const int n = (int)track.size();
    const bool night = t.night;
    auto P = [&](Vector3 p) -> MeshBuilder& { return props[region(p.x, p.z)]; };
    auto F = [&](Vector3 p) -> MeshBuilder& { return foliage[region(p.x, p.z)]; };
    auto G = [&](Vector3 p) -> MeshBuilder& { return glow[region(p.x, p.z)]; };
    auto S = [&](Vector3 p) -> MeshBuilder& { return glass[region(p.x, p.z)]; };
    auto roadD = [&](float x, float z) { return GridSample(roadDist, x, z); };
    const Color iron = Rgb(40, 43, 48), steel = Rgb(118, 122, 128);
    auto person = [&](Vector3 at, float yaw, float jitter) {
        static const Color jackets[] = {Rgb(120, 34, 36), Rgb(40, 60, 100), Rgb(190, 164, 84), Rgb(34, 36, 40), Rgb(204, 200, 190), Rgb(60, 86, 62), Rgb(150, 92, 46), Rgb(86, 88, 94)};
        static const Color skins[] = {Rgb(236, 196, 160), Rgb(198, 150, 110), Rgb(140, 96, 64), Rgb(96, 64, 44)};
        Person pe;
        pe.pos = {at.x, kSlab, at.z};
        pe.yaw = yaw + rng.Range(-jitter, jitter);
        pe.scale = rng.Range(0.95f, 1.05f);
        pe.jacket = jackets[rng.Int(0, 7)];
        pe.skin = skins[rng.Int(0, 3)];
        pe.hasFlag = false; pe.camera = false; pe.flag = pe.jacket;
        pe.away = {-std::sin(yaw), 0, -std::cos(yaw)};
        people.push_back(pe);
        AddSolid(at.x, at.z, 0.32f, 1.8f, ObsKind::Metal);
    };
    int paintAt = 0;
    auto parked = [&](Vector3 at, float yaw, float y) {
        int kind = rng.Chance(0.16f) ? 2 : (rng.Chance(0.4f) ? 1 : 0);
        at.y = y;
        paintAt = (paintAt + rng.Int(1, 7)) % 10;  // never two the same in a row
        ParkedCar(P(at), S(at), At(at, yaw), kCarPaints[paintAt], kind);
        for (int k = -1; k <= 1; ++k) AddSolid(at.x + std::sin(yaw) * k * 1.35f, at.z + std::cos(yaw) * k * 1.35f, 0.92f, 1.5f, ObsKind::Car);
    };
    auto tree = [&](Vector3 b, float h, bool grate) {
        StreetTree(F(b), b, h, t, rng);
        AddObstacle(b.x, b.z, 0.26f, h, ObsKind::Tree);
        if (grate) {
            Matrix m = MatrixTranslate(b.x, 0, b.z);
            P(b).Box({0, kSlab, 0}, {0.62f, 0.012f, 0.62f}, Rgb(58, 60, 63), &m);
            P(b).Box({0, kSlab + 0.012f, 0}, {0.40f, 0.006f, 0.40f}, Rgb(62, 48, 36), &m);
        }
    };
    auto wallSolids = [&](Vector3 c, float yaw, float hw, float hd, float h) {
        Matrix m = At(c, yaw);
        const float r = 1.3f;
        for (int e = 0; e < 4; ++e) {
            bool alongX = e < 2;
            float len = std::max(0.1f, (alongX ? hw : hd) - r * 0.6f), off = (alongX ? hd : hw) - r, sg = (e & 1) ? -1.0f : 1.0f;
            int cnt = std::max(1, (int)std::ceil(2.0f * len / 2.0f));
            for (int k = 0; k <= cnt; ++k) {
                float u = -len + 2.0f * len * k / cnt;
                Vector3 p = Vector3Transform(alongX ? Vector3{u, 0, sg * off} : Vector3{sg * off, 0, u}, m);
                AddObstacle(p.x, p.z, r, h, ObsKind::Metal);
            }
        }
    };
    auto inStreet = [&](Vector3 p, float margin) { return StreetDistance(p.x, p.z) < margin; };

    // ---- kerbs and slabs along the road, broken at the side streets and at the garage's drive
    if (meshes)
        for (int side = -1; side <= 1; side += 2)
            for (int i = 0; i < n; ++i) {
                const TrackSample& a = Sample(i);
                const TrackSample& b = Sample(i + 1);
                auto Q = [&](const TrackSample& s, float lat, float y) { return Vector3{s.pos.x + s.right.x * side * lat, y, s.pos.z + s.right.z * side * lat}; };
                // cut the strip exactly where a side street's own slab begins
                float f0 = 0, f1 = 1;
                bool skip = false;
                for (const CityStreet& cs : streets) {
                    if (cs.side != side) continue;
                    Vector3 pa = Vector3Subtract(a.pos, cs.o), pb = Vector3Subtract(b.pos, cs.o);
                    if (Vector3Length(pa) > 20.0f) continue;
                    float la = Vector3DotProduct(pa, cs.right), lb = Vector3DotProduct(pb, cs.right), e = cs.half + kSlabW;
                    if (std::fabs(la) < e && std::fabs(lb) < e) skip = true;
                    else if (la <= -e && lb > -e) f1 = (-e - la) / (lb - la);
                    else if (la < e && lb >= e) f0 = (e - la) / (lb - la);
                }
                Vector3 mid = Q(a, rhw + 1.5f, 0);
                if (garage.on) {
                    Vector3 l = garage.ToLocal(mid);
                    if (std::fabs(l.x) < garage.halfW + 3.4f && std::fabs(l.z) < garage.halfD + garage.driveLen + 6.0f) skip = true;
                }
                if (skip || roadD(mid.x, mid.z) < rhw + 0.6f) continue;
                auto L = [&](float f, float lat, float y) { return Vector3Lerp(Q(a, lat, y), Q(b, lat, y), f); };
                MeshBuilder& mb = P(a.pos);
                Vector3 below{mid.x, -5, mid.z}, out = Q(a, rhw + 1.0f, 0.05f);
                mb.QuadOut(L(f0, rhw, -0.02f), L(f1, rhw, -0.02f), L(f1, rhw + 0.02f, kSlab), L(f0, rhw + 0.02f, kSlab), out, kStone);
                mb.QuadOut(L(f0, rhw + 0.02f, kSlab), L(f1, rhw + 0.02f, kSlab), L(f1, rhw + 0.26f, kSlab), L(f0, rhw + 0.26f, kSlab), below, kStone);
                mb.QuadOut(L(f0, rhw + 0.26f, kSlab), L(f1, rhw + 0.26f, kSlab), L(f1, rhw + kSlabW, kSlab), L(f0, rhw + kSlabW, kSlab), below, kPave);
                mb.QuadOut(L(f0, rhw + kSlabW, kSlab), L(f1, rhw + kSlabW, kSlab), L(f1, rhw + kSlabW, -0.2f), L(f0, rhw + kSlabW, -0.2f), out, kPave);
                if (f1 < 1 || f0 > 0) continue;
                // yellow lines by the kerb, drain grates every so often
                if (i % 40 == 7) {
                    Matrix m = At(Q(a, rhw - 0.28f, 0.022f), std::atan2(a.tan.x, a.tan.z));
                    mb.Box({0, 0, 0}, {0.16f, 0.004f, 0.28f}, Rgb(34, 35, 37), &m);
                    for (int k = -3; k <= 3; ++k) mb.Box({0, 0.005f, k * 0.07f}, {0.13f, 0.003f, 0.012f}, Rgb(92, 94, 97), &m);
                }
            }

    // ---- side streets: kerbs, markings, crossings, traffic lights, parked cars, lamps and people waiting
    for (const CityStreet& cs : streets) {
        const float yaw = std::atan2(cs.dir.x, cs.dir.z), hw = cs.half;
        auto W = [&](float u, float l, float y) { return Vector3{cs.o.x + cs.dir.x * u + cs.right.x * l, y, cs.o.z + cs.dir.z * u + cs.right.z * l}; };
        MeshBuilder& mb = P(W(rhw + 10.0f, 0, 0));
        Vector3 below = W(rhw + 10.0f, 0, -50.0f);
        for (int e = -1; e <= 1; e += 2)
            for (float u = rhw; u < cs.len; u += 6.0f) {
                float v = std::min(cs.len, u + 6.0f);
                MeshBuilder& m2 = P(W(u, 0, 0));
                Vector3 in = W(u, e * (hw + 1.0f), 0.05f);
                m2.QuadOut(W(u, e * hw, -0.02f), W(v, e * hw, -0.02f), W(v, e * (hw + 0.02f), kSlab), W(u, e * (hw + 0.02f), kSlab), in, kStone);
                m2.QuadOut(W(u, e * (hw + 0.02f), kSlab), W(v, e * (hw + 0.02f), kSlab), W(v, e * (hw + 0.26f), kSlab), W(u, e * (hw + 0.26f), kSlab), below, kStone);
                m2.QuadOut(W(u, e * (hw + 0.26f), kSlab), W(v, e * (hw + 0.26f), kSlab), W(v, e * (hw + kSlabW), kSlab), W(u, e * (hw + kSlabW), kSlab), below, kPave);
                m2.QuadOut(W(u, e * (hw + kSlabW), kSlab), W(v, e * (hw + kSlabW), kSlab), W(v, e * (hw + kSlabW), -0.2f), W(u, e * (hw + kSlabW), -0.2f), in, kPave);
                if (u == rhw) m2.QuadOut(W(u, e * hw, -0.02f), W(u, e * (hw + kSlabW), -0.02f), W(u, e * (hw + kSlabW), kSlab), W(u, e * hw, kSlab), W(u + 1, e * (hw + 1.0f), 0), kStone);
            }
        // the far end: a kerb across, with bollards in front of the closing building
        mb.QuadOut(W(cs.len, -hw, -0.02f), W(cs.len, hw, -0.02f), W(cs.len, hw, kSlab), W(cs.len, -hw, kSlab), W(cs.len + 1, 0, 0), kStone);
        mb.QuadOut(W(cs.len, -hw - kSlabW, kSlab), W(cs.len, hw + kSlabW, kSlab), W(cs.len + 3.4f, hw + kSlabW, kSlab), W(cs.len + 3.4f, -hw - kSlabW, kSlab), below, kPave);
        for (int k = -1; k <= 1; ++k) {
            Vector3 q = W(cs.len + 0.6f, k * 2.2f, kSlab);
            mb.Cylinder(q, Vector3Add(q, {0, 0.95f, 0}), 0.075f, 0.07f, 10, iron, false, true);
            AddObstacle(q.x, q.z, 0.15f, 1.0f, ObsKind::Metal);
        }
        // markings: centre dashes, a stop line, the zebra over the main road
        auto mark = [&](float u, float l, float hu, float hl) {
            Vector3 a = W(u - hu, l - hl, 0.02f), b = W(u - hu, l + hl, 0.02f), c = W(u + hu, l + hl, 0.02f), d = W(u + hu, l - hl, 0.02f);
            P(a).QuadOut(a, b, c, d, below, kPaint);
        };
        for (float u = rhw + 9.0f; u < cs.len - 3.0f; u += 5.0f) mark(u, 0, 1.1f, 0.055f);
        mark(rhw + 1.6f, -cs.side * hw * 0.5f, 0.16f, hw * 0.5f - 0.15f);
        for (float l = -rhw + 0.7f; l < rhw - 0.4f; l += 1.05f) {
            Vector3 c = W(l, -hw - 5.2f, 0);
            const TrackSample& ts = Sample(cs.idx);
            c.y = ts.pos.y + 0.035f;
            Matrix m = At(c, std::atan2(cs.right.x, cs.right.z));
            P(c).Box({0, 0, 0}, {0.26f, 0.006f, 1.5f}, kPaint, &m);
        }
        // traffic lights on both corners, a street name on one
        for (int k = -1; k <= 1; k += 2) {
            Vector3 b = W(rhw + 0.8f, k * (hw + 1.0f), kSlab);
            float fy = std::atan2(cs.right.x * k, cs.right.z * k);
            MeshBuilder& m2 = P(b);
            m2.Cylinder(b, Vector3Add(b, {0, 0.5f, 0}), 0.13f, 0.12f, 12, iron, false, true);
            m2.Cylinder(b, Vector3Add(b, {0, 5.7f, 0}), 0.085f, 0.065f, 12, iron, false, true);
            Vector3 a0 = Vector3Add(b, {0, 5.35f, 0}), a1 = Vector3Add(a0, Vector3Add(Vector3Scale(cs.dir, -(rhw * 0.8f)), {0, 0.35f, 0}));
            m2.Cylinder(a0, a1, 0.055f, 0.04f, 8, iron, false, true);
            int lit = (cs.idx + k) & 1 ? 2 : 0;
            for (int h = 0; h < 2; ++h) {
                Matrix hx = At(h == 0 ? Vector3Add(a1, {0, -0.55f, 0}) : Vector3Add(b, Vector3Add({0, 2.9f, 0}, Vector3Scale(cs.right, k * 0.22f))), fy);
                m2.Box({0, 0, 0}, {0.165f, 0.50f, 0.12f}, Rgb(20, 21, 23), &hx);
                m2.Box({0, 0, -0.12f}, {0.24f, 0.58f, 0.012f}, Rgb(16, 17, 18), &hx);
                for (int l = 0; l < 3; ++l) {
                    Color on = l == 0 ? Rgb(255, 44, 34) : (l == 1 ? Rgb(255, 170, 30) : Rgb(50, 255, 130)), off = l == 0 ? Rgb(70, 16, 14) : (l == 1 ? Rgb(74, 50, 14) : Rgb(14, 60, 34));
                    bool isOn = l == lit;
                    Vector3 c0 = Vector3Transform({0, 0.31f - l * 0.31f, 0.11f}, hx), c1 = Vector3Transform({0, 0.31f - l * 0.31f, 0.135f}, hx);
                    (isOn ? G(b) : m2).Cylinder(c0, c1, 0.105f, 0.105f, 14, isOn ? on : off, false, true);
                    m2.Box({0, 0.425f - l * 0.31f, 0.19f}, {0.115f, 0.01f, 0.08f}, Rgb(20, 21, 23), &hx);
                }
            }
            AddObstacle(b.x, b.z, 0.2f, 5.6f, ObsKind::Metal);
            if (k > 0 && meshes) {
                static const char* st[] = {"MARINER ST", "ALDER ST", "FOUNDRY LANE", "SECOND AVE", "HOLLIS ST", "CANAL ROW", "TEMPLE ST", "GRANGE ST"};
                Vector3 nb = W(rhw + 1.4f, hw + 2.6f, kSlab);
                m2.Cylinder(nb, Vector3Add(nb, {0, 2.7f, 0}), 0.035f, 0.035f, 8, steel, false, true);
                Matrix sx = At(Vector3Add(nb, {0, 2.5f, 0}), std::atan2(-cs.dir.x, -cs.dir.z));
                const char* nm = st[(cs.idx / 7) % 8];
                float wS = SignWidth(nm, 0.13f) * 0.5f + 0.08f;
                for (int e = 0; e < 2; ++e) {
                    Matrix s2 = e ? MatrixMultiply(MatrixRotateY(kPi), sx) : sx;
                    if (!e) m2.Box({0, 0, 0}, {wS, 0.13f, 0.012f}, Rgb(24, 66, 54), &sx);
                    SignText(m2, s2, nm, 0, 0, 0.016f, 0.13f, Rgb(236, 236, 230));
                }
            }
        }
        // parked cars, tight to one kerb, facing the way the lane runs
        float ps = (cs.idx & 2) ? 1.0f : -1.0f;
        for (float u = rhw + 13.0f; u < cs.len - 5.0f; u += 5.6f)
            if (rng.Chance(0.72f)) parked(W(u, ps * (hw - 1.05f), 0), yaw + (ps > 0 ? 0.0f : kPi), 0.0f);
        // lamps, trees and a few people along the street
        for (float u = rhw + 11.0f; u < cs.len - 2.0f; u += 17.0f) {
            for (int e = -1; e <= 1; e += 2) {
                Vector3 b = W(u + (e > 0 ? 8.0f : 0.0f), e * (hw + 0.85f), kSlab);
                if (Vector3DotProduct(Vector3Subtract(b, cs.o), cs.dir) > cs.len - 1.0f) continue;
                if (((int)(u / 17.0f) + (e > 0)) & 1) tree(b, rng.Range(5.4f, 7.0f), true);
                else {
                    MeshBuilder& m2 = P(b);
                    Vector3 hd2 = Vector3Add(b, Vector3Add({0, 5.2f, 0}, Vector3Scale(cs.right, -e * 1.0f)));
                    m2.Cylinder(b, Vector3Add(b, {0, 0.8f, 0}), 0.10f, 0.085f, 10, iron, false, true);
                    m2.Cylinder(b, Vector3Add(b, {0, 5.1f, 0}), 0.06f, 0.045f, 10, iron, false, true);
                    m2.Cylinder(Vector3Add(b, {0, 5.08f, 0}), hd2, 0.035f, 0.03f, 8, iron, false, true);
                    Matrix lx = At(hd2, yaw);
                    m2.Box({0, 0, 0}, {0.16f, 0.05f, 0.24f}, iron, &lx);
                    G(b).Box({0, -0.056f, 0}, {0.12f, 0.006f, 0.19f}, night ? Rgb(255, 214, 150) : Rgb(150, 150, 142), &lx);
                    AddObstacle(b.x, b.z, 0.15f, 5.0f, ObsKind::Metal);
                }
            }
            if (rng.Chance(0.6f)) person(W(u + rng.Range(2.0f, 6.0f), (rng.Chance(0.5f) ? 1.0f : -1.0f) * (hw + rng.Range(1.9f, 2.8f)), 0), yaw + (rng.Chance(0.5f) ? kPi : 0.0f), 0.8f);
        }
        for (int k = 0; k < 3; ++k)
            if (rng.Chance(0.7f)) person(W(rhw + rng.Range(0.9f, 1.8f), -hw - 4.0f - k * 0.9f, 0), std::atan2(-cs.dir.x, -cs.dir.z), 0.4f);
    }

    // ---- the buildings
    static const Color walls[] = {Rgb(198, 188, 170), Rgb(150, 84, 62), Rgb(134, 72, 54), Rgb(214, 210, 200), Rgb(172, 154, 126), Rgb(160, 164, 168), Rgb(176, 104, 76), Rgb(188, 176, 150)};
    for (const CityLot& L : lots) {
        Matrix xf = At({L.c.x, 0.02f, L.c.z}, L.yaw);
        Vector3 c = L.c;
        MeshBuilder& mb = P(c);
        if (L.kind == LotKind::Park) {
            // a pocket park: a low wall, trees, benches either side of a path, people sitting about
            for (int e = -1; e <= 1; e += 2) {
                mb.Box({e * (L.hw - 0.9f), 0.32f, 0}, {0.18f, 0.32f, L.hd - 0.7f}, Rgb(168, 163, 152), &xf);
                mb.Box({e * (L.hw * 0.5f + 0.7f), 0.32f, L.hd - 0.9f}, {L.hw * 0.5f - 1.6f, 0.32f, 0.18f}, Rgb(168, 163, 152), &xf);
                for (int k = -1; k <= 1; ++k) {
                    Vector3 b = Vector3Transform({e * L.hw * 0.56f + rng.Range(-0.8f, 0.8f), 0.1f, k * L.hd * 0.58f + rng.Range(-0.8f, 0.8f)}, xf);
                    tree(b, rng.Range(7.0f, 9.5f), false);
                }
                for (int k = 0; k < 2; ++k) {
                    Matrix bx = MatrixMultiply(At({e * 1.9f, 0.12f, (k * 2 - 1) * L.hd * 0.4f}, -e * kPi * 0.5f), xf);
                    for (int q = 0; q < 4; ++q) mb.Box({0, 0.44f, -0.18f + q * 0.12f}, {0.85f, 0.018f, 0.045f}, Rgb(128, 88, 56), &bx);
                    for (int q = 0; q < 3; ++q) mb.Box({0, 0.60f + q * 0.13f, -0.27f - q * 0.02f}, {0.85f, 0.045f, 0.014f}, Rgb(128, 88, 56), &bx);
                    for (int q = -1; q <= 1; q += 2) mb.Box({q * 0.7f, 0.22f, -0.03f}, {0.025f, 0.22f, 0.22f}, iron, &bx);
                    Vector3 o = Vector3Transform({0, 0, 0}, bx);
                    AddObstacle(o.x, o.z, 0.5f, 0.9f, ObsKind::Wood);
                }
                Vector3 pp = Vector3Transform({e * 0.7f, 0, rng.Range(-4.0f, 4.0f)}, xf);
                person(pp, L.yaw + e * 1.2f, 0.8f);
            }
            for (int k = -8; k <= 8; ++k) {
                Vector3 l{k / 8.0f * (L.hw - 0.9f), 0, L.hd - 0.9f};
                if (std::fabs(l.x) < 1.8f) continue;
                Vector3 q = Vector3Transform(l, xf);
                AddObstacle(q.x, q.z, 0.4f, 0.65f, ObsKind::Metal);
            }
            // the path: slabs laid level with the lawn's edge
            mb.Box({0, kSlab - 0.02f, 0}, {1.25f, 0.03f, L.hd - 0.6f}, kPave, &xf);
            continue;
        }
        const bool tower = L.kind == LotKind::Tower, back = L.kind == LotKind::Back;
        Color wc = walls[rng.Int(0, 7)];
        bool brick = wc.r > wc.b + 60;
        FacadeStyle fs = tower ? (rng.Chance(0.55f) ? FacadeStyle::Curtain : FacadeStyle::Office) : (brick || rng.Chance(0.5f) ? FacadeStyle::Masonry : FacadeStyle::Office);
        BuildFacadeBuilding({mb, S(c), G(c)}, xf, L.hw, L.hd, L.H, wc, fs, night, rng, back ? 0u : 1u, true, L.blank, L.service);
        // on the roof: stair head, plant, ducts, vents, sometimes a water tank
        if (meshes) {
            const float H = L.H + 0.14f;
            float sx = rng.Range(-0.5f, 0.5f) * L.hw, sz = rng.Range(-0.5f, 0.1f) * L.hd;
            mb.Box({sx, H + 1.2f, sz}, {1.5f, 1.2f, 1.2f}, ColorScale(wc, 0.9f), &xf);
            mb.Box({sx, H + 2.45f, sz}, {1.62f, 0.06f, 1.32f}, Rgb(92, 92, 90), &xf);
            mb.Box({sx, H + 1.0f, sz + 1.21f}, {0.45f, 1.0f, 0.02f}, Rgb(66, 70, 74), &xf);
            for (int k = 0; k < 4; ++k) {
                float ux = rng.Range(-0.8f, 0.8f) * L.hw, uz = rng.Range(-0.8f, 0.8f) * L.hd;
                if (std::fabs(ux - sx) < 2.6f && std::fabs(uz - sz) < 2.2f) continue;
                if (k < 2) {
                    mb.Box({ux, H + 0.62f, uz}, {0.75f, 0.42f, 0.5f}, Rgb(178, 180, 180), &xf);
                    mb.Box({ux, H + 0.12f, uz}, {0.65f, 0.10f, 0.4f}, iron, &xf);
                    Vector3 fa = Vector3Transform({ux, H + 1.04f, uz}, xf);
                    mb.Cylinder(fa, Vector3Add(fa, {0, 0.06f, 0}), 0.36f, 0.36f, 14, Rgb(48, 50, 53), false, true);
                } else {
                    Vector3 v0 = Vector3Transform({ux, H, uz}, xf);
                    mb.Cylinder(v0, Vector3Add(v0, {0, 0.7f, 0}), 0.12f, 0.12f, 8, steel, false, true);
                    mb.Cone(Vector3Add(v0, {0, 0.74f, 0}), Vector3Add(v0, {0, 0.92f, 0}), 0.2f, 8, steel, steel);
                }
            }
            if (!tower && fs == FacadeStyle::Masonry && rng.Chance(0.4f)) {
                Vector3 tk = Vector3Transform({-sx * 0.9f, H, L.hd * 0.4f}, xf);
                for (int a = -1; a <= 1; a += 2)
                    for (int b = -1; b <= 1; b += 2) mb.Cylinder(Vector3Add(tk, {a * 0.75f, 0, b * 0.75f}), Vector3Add(tk, {a * 0.7f, 2.2f, b * 0.7f}), 0.05f, 0.05f, 5, iron, false, false);
                mb.Cylinder(Vector3Add(tk, {0, 2.2f, 0}), Vector3Add(tk, {0, 4.7f, 0}), 1.15f, 1.12f, 18, Rgb(118, 88, 64), false, false);
                for (int k = 0; k < 4; ++k) mb.Cylinder(Vector3Add(tk, {0, 2.5f + k * 0.65f, 0}), Vector3Add(tk, {0, 2.55f + k * 0.65f, 0}), 1.17f, 1.17f, 18, iron, false, false);
                mb.Cone(Vector3Add(tk, {0, 4.7f, 0}), Vector3Add(tk, {0, 5.5f, 0}), 1.25f, 18, Rgb(84, 80, 76), Rgb(84, 80, 76));
            }
            if (tower) {
                Vector3 m0 = Vector3Transform({sx, H + 2.4f, sz}, xf);
                mb.Cylinder(m0, Vector3Add(m0, {0, 8.0f, 0}), 0.09f, 0.03f, 8, steel, false, false);
                G(c).Box({sx, H + 10.5f, sz}, {0.12f, 0.12f, 0.12f}, Rgb(255, 40, 40), &xf);
            }
        }
        wallSolids({c.x, 0, c.z}, L.yaw, L.hw, L.hd, L.H);
        // outside the shops: cafe tables, menu boards, planters, kept against the wall so the pavement stays open
        if (L.kind == LotKind::Shop && rng.Chance(0.55f)) {
            float pick = rng.F();
            if (pick < 0.45f) {
                for (int k = 0; k < 2; ++k) {
                    Vector3 q = Vector3Transform({(k ? 1.0f : -1.0f) * L.hw * 0.45f, 0, L.hd + 0.95f}, xf);
                    q.y = kKerb;
                    mb.Cylinder(q, Vector3Add(q, {0, 0.72f, 0}), 0.025f, 0.025f, 8, iron, false, false);
                    mb.Cylinder(q, Vector3Add(q, {0, 0.025f, 0}), 0.22f, 0.20f, 14, iron, false, true);
                    mb.Cylinder(Vector3Add(q, {0, 0.72f, 0}), Vector3Add(q, {0, 0.75f, 0}), 0.34f, 0.34f, 18, Rgb(204, 198, 186), true, true);
                    for (int e = -1; e <= 1; e += 2) {
                        Matrix ch = MatrixMultiply(At({e * 0.68f, 0, 0}, -e * kPi * 0.5f), At(q, L.yaw));
                        mb.Box({0, 0.45f, 0}, {0.2f, 0.015f, 0.2f}, Rgb(134, 96, 62), &ch);
                        mb.Box({0, 0.70f, -0.20f}, {0.2f, 0.11f, 0.012f}, Rgb(134, 96, 62), &ch);
                        for (int a = -1; a <= 1; a += 2)
                            for (int b = -1; b <= 1; b += 2) mb.Box({a * 0.18f, b < 0 ? 0.40f : 0.22f, b * 0.18f}, {0.012f, b < 0 ? 0.40f : 0.22f, 0.012f}, iron, &ch);
                    }
                    AddObstacle(q.x, q.z, 0.6f, 0.8f, ObsKind::Wood);
                }
                person(Vector3Transform({L.hw * 0.05f, 0, L.hd + 1.2f}, xf), L.yaw + 1.2f, 0.6f);
            } else {
                for (int e = -1; e <= 1; e += 2) {
                    Vector3 q = Vector3Transform({e * (L.hw - 1.1f), kKerb, L.hd + 0.62f}, xf);
                    Matrix qx = At(q, L.yaw);
                    mb.Box({0, 0.26f, 0}, {0.55f, 0.26f, 0.24f}, Rgb(62, 66, 70), &qx);
                    mb.Box({0, 0.50f, 0}, {0.49f, 0.03f, 0.18f}, Rgb(56, 42, 32), &qx);
                    for (int k = -1; k <= 1; ++k) F(q).LeafCrown(Vector3Transform({k * 0.32f, 0.72f, 0}, qx), {0.26f, 0.24f, 0.2f}, 4, rng, ColorMix(t.leafA, t.leafB, rng.F()), 0.5f);
                    AddObstacle(q.x, q.z, 0.5f, 0.9f, ObsKind::Metal);
                }
            }
        }
    }

    // ---- the alleys
    for (const CityAlley& A : alleys) {
        Matrix xf = At({A.c.x, 0, A.c.z}, A.yaw);  // +z out to the street
        MeshBuilder& mb = P(A.c);
        const float w = A.hw, d = A.hd;
        const float g0 = kKerb + 0.02f;
        auto X = [&](Vector3 p) { return Vector3Transform(p, xf); };
        // asphalt floor with a drain running down the middle
        mb.QuadOut(X({-w, g0, -d}), X({w, g0, -d}), X({w, g0, d}), X({-w, g0, d}), X({0, -9, 0}), Rgb(78, 78, 79));
        mb.QuadOut(X({-0.14f, g0 + 0.012f, -d}), X({0.14f, g0 + 0.012f, -d}), X({0.14f, g0 + 0.012f, d}), X({-0.14f, g0 + 0.012f, d}), X({0, -9, 0}), Rgb(58, 58, 60));
        const float ws = rng.Chance(0.5f) ? 1.0f : -1.0f;  // the side the bins stand on
        // dumpsters: ribbed steel, sloping lids, castors
        auto dumpster = [&](float z, Color col) {
            Matrix m = MatrixMultiply(At({ws * (w - 0.72f), g0, z}, -ws * kPi * 0.5f), xf);
            auto M = [&](Vector3 p) { return Vector3Transform(p, m); };
            Vector3 b[8] = {{-0.85f, 0.16f, -0.42f}, {0.85f, 0.16f, -0.42f}, {0.85f, 0.16f, 0.36f}, {-0.85f, 0.16f, 0.36f}, {-0.92f, 1.22f, -0.5f}, {0.92f, 1.22f, -0.5f}, {0.92f, 1.02f, 0.5f}, {-0.92f, 1.02f, 0.5f}};
            Vector3 lid[8];
            for (int k = 0; k < 8; ++k) lid[k] = M({b[(k & 3) + 4].x * 1.03f, b[(k & 3) + 4].y + (k > 3 ? 0.05f : 0.005f), b[(k & 3) + 4].z * 1.04f});
            for (Vector3& q : b) q = M(q);
            mb.Hexa(b, col);
            mb.Hexa(lid, Rgb(36, 38, 41));
            for (int k = -2; k <= 2; ++k) mb.Box({k * 0.36f, 0.6f, 0.44f}, {0.025f, 0.36f, 0.05f}, ColorScale(col, 0.85f), &m);
            for (int e = -1; e <= 1; e += 2) {
                mb.Box({e * 0.96f, 0.86f, 0.1f}, {0.05f, 0.04f, 0.26f}, ColorScale(col, 0.8f), &m);
                for (int q = -1; q <= 1; q += 2) mb.Cylinder(M({e * 0.66f - 0.03f, 0.08f, q * 0.3f}), M({e * 0.66f + 0.03f, 0.08f, q * 0.3f}), 0.08f, 0.08f, 8, Rgb(26, 26, 28), true, true);
            }
            Vector3 o = M({0, 0, 0});
            AddObstacle(o.x, o.z, 0.75f, 1.2f, ObsKind::Metal);
        };
        static const Color binC[] = {Rgb(38, 78, 60), Rgb(44, 66, 98), Rgb(88, 84, 76)};
        dumpster(d * 0.25f, binC[rng.Int(0, 2)]);
        if (d > 6.5f) dumpster(d * 0.25f - 2.3f, binC[rng.Int(0, 2)]);
        // rubbish bags, cardboard, crates and a pallet leaning on the wall
        for (int k = 0; k < 4; ++k) {
            Vector3 q = X({ws * (w - rng.Range(0.35f, 0.8f)), g0 + 0.17f, d * 0.25f + 1.3f + k * 0.38f});
            mb.Blob(q, {0.27f, 0.24f, 0.25f}, 0.16f, rng, Rgb(27, 28, 31));
        }
        for (int k = 0; k < 3; ++k) {
            float s = 0.20f + 0.05f * k, y = k == 2 ? 0.52f : 0;
            Matrix bx = MatrixMultiply(At({-ws * (w - 0.5f), g0 + y + s * 0.9f, -d * 0.4f + (k == 1 ? 0.62f : 0.1f * k)}, rng.Range(-0.3f, 0.3f)), xf);
            mb.Box({0, 0, 0}, {s * 1.2f, s * 0.9f, s}, Rgb(156, 122, 84), &bx);
            mb.Box({0, s * 0.9f, 0}, {s * 1.2f, 0.004f, 0.03f}, Rgb(190, 164, 120), &bx);
        }
        {
            Matrix pl = MatrixMultiply(MatrixMultiply(MatrixRotateZ(-ws * 1.33f), MatrixTranslate(-ws * (w - 0.30f), g0 + 0.6f, d * 0.15f)), xf);
            for (int k = 0; k < 6; ++k) mb.Box({0, 0.055f, -0.5f + k * 0.2f}, {0.6f, 0.011f, 0.05f}, Rgb(160, 130, 92), &pl);
            for (int k = -1; k <= 1; ++k) mb.Box({k * 0.55f, 0, 0}, {0.04f, 0.045f, 0.55f}, Rgb(146, 116, 80), &pl);
        }
        // steel doors with a step, a caged lamp over each, conduit, meters, wall-hung air conditioners
        for (int e = -1; e <= 1; e += 2) {
            float x = e * (w - 0.03f), z = e * d * 0.12f - d * 0.12f - (e == ws ? 3.0f : 0.0f);
            if (z < -d + 1.0f) z = -d + 1.0f;
            mb.Box({x, g0 + 1.10f, z}, {0.045f, 1.12f, 0.56f}, Rgb(70, 72, 74), &xf);
            mb.Box({x - e * 0.03f, g0 + 1.08f, z}, {0.045f, 1.05f, 0.48f}, e > 0 ? Rgb(84, 40, 34) : Rgb(52, 66, 72), &xf);
            mb.Box({x - e * 0.09f, g0 + 1.02f, z + 0.38f}, {0.02f, 0.07f, 0.02f}, steel, &xf);
            mb.Box({x - e * 0.25f, g0 + 0.06f, z}, {0.28f, 0.07f, 0.62f}, Rgb(120, 119, 116), &xf);
            mb.Box({x - e * 0.10f, g0 + 2.55f, z}, {0.09f, 0.07f, 0.13f}, iron, &xf);
            G(A.c).Box({x - e * 0.13f, g0 + 2.46f, z}, {0.06f, 0.025f, 0.10f}, Rgb(255, 216, 150), &xf);
            if (night && lights.size() < 4000) lights.push_back({X({x - e * 0.4f, g0 + 2.35f, z}), {1.0f, 0.78f, 0.5f}, 3.0f});
            mb.Box({x, g0 + 1.45f, z + 1.5f}, {0.09f, 0.30f, 0.22f}, Rgb(140, 142, 142), &xf);
            mb.Cylinder(X({x - e * 0.03f, g0 + 1.75f, z + 1.5f}), X({x - e * 0.03f, 9.0f, z + 1.5f}), 0.022f, 0.022f, 6, steel, false, false);
            for (int k = 0; k < 3; ++k) {
                float ay = 4.9f + k * 3.3f, az = z + 2.9f - (k & 1) * 1.6f;
                mb.Box({x - e * 0.24f, ay, az}, {0.20f, 0.27f, 0.40f}, Rgb(190, 191, 188), &xf);
                mb.Cylinder(X({x - e * 0.44f, ay, az}), X({x - e * 0.452f, ay, az}), 0.2f, 0.2f, 14, Rgb(44, 46, 49), false, true);
                for (int q = -1; q <= 1; q += 2) mb.Box({x - e * 0.2f, ay - 0.30f, az + q * 0.3f}, {0.22f, 0.02f, 0.02f}, iron, &xf);
            }
        }
        // fire escape on the wall across from the bins: landings, railings, flights between them
        {
            const float e = -ws, x = e * (w - 0.52f), z0 = -d * 0.35f;
            for (int k = 0; k < 3; ++k) {
                float y = 4.3f + k * 3.3f;
                for (int q = 0; q < 7; ++q) mb.Box({x + e * (-0.40f + q * 0.135f), y, z0}, {0.035f, 0.015f, 1.5f}, iron, &xf);
                for (int q = -1; q <= 1; q += 2) mb.Box({x, y - 0.035f, z0 + q * 1.45f}, {0.46f, 0.025f, 0.025f}, iron, &xf);
                for (float h : {0.55f, 1.05f}) {
                    mb.Box({x - e * 0.46f, y + h, z0}, {0.014f, 0.014f, 1.5f}, iron, &xf);
                    for (int q = -1; q <= 1; q += 2) mb.Box({x, y + h, z0 + q * 1.5f}, {0.46f, 0.014f, 0.014f}, iron, &xf);
                }
                for (int q = 0; q < 9; ++q) mb.Box({x - e * 0.46f, y + 0.52f, z0 - 1.5f + q * 0.375f}, {0.010f, 0.52f, 0.010f}, iron, &xf);
                if (k < 2) {
                    Vector3 a = X({x - e * 0.05f, y, z0 - 1.2f}), b = X({x - e * 0.05f, y + 3.3f, z0 + 1.2f});
                    for (int q = -1; q <= 1; q += 2) {
                        Vector3 off = Vector3Scale(Vector3Subtract(X({0.24f, 0, 0}), X({0, 0, 0})), (float)q);
                        mb.Cylinder(Vector3Add(a, off), Vector3Add(b, off), 0.025f, 0.025f, 5, iron, false, false);
                    }
                    for (int q = 1; q < 11; ++q) mb.Box({x - e * 0.05f, y + 3.3f * q / 11.0f, z0 - 1.2f + 2.4f * q / 11.0f}, {0.24f, 0.012f, 0.09f}, iron, &xf);
                } 
            }
            for (int q = -1; q <= 1; q += 2) mb.Box({x - e * 0.2f + q * 0.2f, 3.4f, z0 + 1.2f}, {0.014f, 1.0f, 0.014f}, iron, &xf);  // drop ladder
            for (int q = 0; q < 6; ++q) mb.Box({x - e * 0.2f, 2.5f + q * 0.33f, z0 + 1.2f}, {0.2f, 0.011f, 0.011f}, iron, &xf);
        }
        // the far end: a chain-link gate between steel posts; cables across the gap high up
        for (int k = 0; k <= 4; ++k) mb.Cylinder(X({-w + 0.05f + k * (2 * w - 0.1f) / 4, g0, -d + 0.15f}), X({-w + 0.05f + k * (2 * w - 0.1f) / 4, g0 + 2.3f, -d + 0.15f}), 0.03f, 0.03f, 7, steel, false, true);
        for (float h : {0.1f, 1.2f, 2.25f}) mb.Cylinder(X({-w, g0 + h, -d + 0.15f}), X({w, g0 + h, -d + 0.15f}), 0.02f, 0.02f, 6, steel, false, false);
        for (int k = 0; k < 14; ++k) {
            float u = -w + (k + 0.5f) * 2 * w / 14;
            for (int q = -1; q <= 1; q += 2) mb.Cylinder(X({Clampf(u - q * 0.6f, -w, w), g0 + 0.1f, -d + 0.15f}), X({Clampf(u + q * 0.6f, -w, w), g0 + 2.25f, -d + 0.15f}), 0.005f, 0.005f, 3, steel, false, false);
        }
        for (float u = -w; u <= w; u += 0.8f) { Vector3 q = X({u, 0, -d + 0.15f}); AddObstacle(q.x, q.z, 0.4f, 2.3f, ObsKind::Metal); }
        for (int k = 0; k < 2; ++k) {
            Vector3 p0 = X({-w, 7.5f + k * 1.4f, d * 0.5f - k * 3.0f}), p1 = X({w, 7.8f + k * 1.2f, d * 0.4f - k * 3.2f}), pm = Vector3Add(Vector3Lerp(p0, p1, 0.5f), {0, -0.35f, 0});
            mb.Cylinder(p0, pm, 0.012f, 0.012f, 4, Rgb(24, 24, 26), false, false);
            mb.Cylinder(pm, p1, 0.012f, 0.012f, 4, Rgb(24, 24, 26), false, false);
        }
        if (rng.Chance(0.6f)) person(X({-ws * (w - 0.55f), 0, d - 1.4f}), A.yaw + ws * 1.2f, 0.3f);
    }

    // ---- along the main pavements: lamps, trees and furniture in a strip by the kerb, people keep to the rest
    float next[2] = {5.0f, 9.0f};
    int count[2] = {0, 1};
    for (int i = 0; i < n; ++i)
        for (int sd = 0; sd < 2; ++sd) {
            const TrackSample& s = Sample(i);
            if (s.dist < next[sd]) continue;
            next[sd] = s.dist + 6.4f;
            const float side = sd ? 1.0f : -1.0f;
            Vector3 b{s.pos.x + s.right.x * side * (rhw + 0.95f), kSlab, s.pos.z + s.right.z * side * (rhw + 0.95f)};
            if (InGarageLot(b.x, b.z, 3.0f) || inStreet(b, 7.0f) || roadD(b.x, b.z) < rhw + 0.7f || Blocked(b.x, b.z, 0.5f)) continue;
            Vector3 toRoad = Vector3Scale(s.right, -side);
            float fy = std::atan2(toRoad.x, toRoad.z);
            Matrix xf = At(b, fy);
            MeshBuilder& mb = P(b);
            int k = count[sd]++;
            if (k % 4 == 0) {
                // street lamp: a tapering mast, a swept arm and a slim head over the road
                mb.Cylinder(b, Vector3Add(b, {0, 1.1f, 0}), 0.13f, 0.115f, 12, iron, false, true);
                mb.Cylinder(b, Vector3Add(b, {0, 7.6f, 0}), 0.085f, 0.055f, 12, iron, false, false);
                Vector3 p = Vector3Add(b, {0, 7.6f, 0});
                for (int q = 1; q <= 4; ++q) {
                    float a = q / 4.0f * kPi * 0.5f;
                    Vector3 z = Vector3Add(Vector3Add(b, {0, 7.6f + 0.7f * std::sin(a), 0}), Vector3Scale(toRoad, 1.7f * (1.0f - std::cos(a))));
                    mb.Cylinder(p, z, 0.055f - q * 0.004f, 0.051f - q * 0.004f, 8, iron, false, false);
                    p = z;
                }
                Matrix lx = At(Vector3Add(p, Vector3Scale(toRoad, 0.35f)), fy);
                mb.Box({0, 0.02f, 0}, {0.13f, 0.035f, 0.42f}, iron, &lx);
                G(b).Box({0, -0.024f, 0.03f}, {0.10f, 0.006f, 0.34f}, night ? Rgb(255, 220, 164) : Rgb(156, 156, 148), &lx);
                if (k % 8 == 0) {  // a pair of banners on every other mast
                    static const Color bn[] = {Rgb(176, 52, 34), Rgb(30, 74, 104), Rgb(196, 146, 52)};
                    Color q = bn[(k / 8) % 3];
                    mb.Box({0.42f, 4.5f, 0}, {0.30f, 0.75f, 0.006f}, q, &xf);
                    for (float h : {3.73f, 5.27f}) mb.Box({0.38f, h, 0}, {0.36f, 0.015f, 0.015f}, iron, &xf);
                }
                AddObstacle(b.x, b.z, 0.2f, 7.6f, ObsKind::Metal);
                continue;
            }
            if (k % 4 == 2) { tree(b, rng.Range(6.2f, 8.4f), true); continue; }
            float pick = rng.F();
            if (pick < 0.2f) {
                // bench: timber slats on cast ends, its back to the road
                Matrix bx = At(b, fy + kPi);
                for (int q = 0; q < 4; ++q) mb.Box({0, 0.44f, -0.18f + q * 0.12f}, {0.9f, 0.018f, 0.045f}, Rgb(124, 84, 54), &bx);
                for (int q = 0; q < 3; ++q) mb.Box({0, 0.60f + q * 0.13f, -0.27f - q * 0.02f}, {0.9f, 0.045f, 0.014f}, Rgb(124, 84, 54), &bx);
                for (int q = -1; q <= 1; q += 2) { mb.Box({q * 0.74f, 0.22f, -0.03f}, {0.025f, 0.22f, 0.22f}, iron, &bx); mb.Box({q * 0.74f, 0.66f, -0.29f}, {0.025f, 0.24f, 0.02f}, iron, &bx); }
                AddObstacle(b.x, b.z, 0.5f, 0.9f, ObsKind::Wood);
            } else if (pick < 0.40f) {
                // litter bin
                mb.Cylinder(b, Vector3Add(b, {0, 0.86f, 0}), 0.25f, 0.27f, 16, Rgb(38, 44, 44), false, true);
                for (int q = 0; q < 16; ++q) {
                    float a = kTwoPi * q / 16;
                    Vector3 z = Vector3Add(b, {std::cos(a) * 0.272f, 0.05f, std::sin(a) * 0.272f});
                    mb.Cylinder(z, Vector3Add(z, {0, 0.76f, 0}), 0.012f, 0.012f, 4, Rgb(58, 64, 64), false, false);
                }
                mb.Cylinder(Vector3Add(b, {0, 0.98f, 0}), Vector3Add(b, {0, 1.06f, 0}), 0.30f, 0.12f, 16, Rgb(38, 44, 44), true, true);
                for (int q = 0; q < 3; ++q) mb.Box({std::cos(q * 2.09f) * 0.22f, 0.92f, std::sin(q * 2.09f) * 0.22f}, {0.012f, 0.07f, 0.012f}, iron, &xf);
                AddObstacle(b.x, b.z, 0.3f, 1.0f, ObsKind::Metal);
            } else if (pick < 0.54f) {
                // fire hydrant
                Color red = Rgb(176, 36, 28);
                mb.Cylinder(b, Vector3Add(b, {0, 0.06f, 0}), 0.17f, 0.17f, 14, red, false, true);
                mb.Cylinder(b, Vector3Add(b, {0, 0.52f, 0}), 0.105f, 0.10f, 14, red, false, false);
                mb.Cylinder(Vector3Add(b, {0, 0.52f, 0}), Vector3Add(b, {0, 0.56f, 0}), 0.14f, 0.14f, 14, red, true, true);
                mb.Cylinder(Vector3Add(b, {0, 0.56f, 0}), Vector3Add(b, {0, 0.68f, 0}), 0.115f, 0.05f, 14, red, false, true);
                mb.Cylinder(Vector3Add(b, {0, 0.68f, 0}), Vector3Add(b, {0, 0.73f, 0}), 0.03f, 0.03f, 6, red, false, true);
                mb.Cylinder(Vector3Transform({-0.19f, 0.40f, 0}, xf), Vector3Transform({0.19f, 0.40f, 0}, xf), 0.05f, 0.05f, 10, red, true, true);
                mb.Cylinder(Vector3Transform({0, 0.36f, 0}, xf), Vector3Transform({0, 0.36f, 0.18f}, xf), 0.065f, 0.065f, 10, red, false, true);
                AddObstacle(b.x, b.z, 0.2f, 0.7f, ObsKind::Metal);
            } else if (pick < 0.66f && std::fabs(s.curv) < 1.0f / 90.0f) {
                // bus shelter: glass on a slim frame, a bench, a lit poster
                Matrix sx = At(Vector3Add(b, Vector3Scale(toRoad, -0.35f)), fy);
                MeshBuilder& gl = S(b);
                mb.Box({0, 2.42f, 0.05f}, {2.0f, 0.045f, 0.78f}, iron, &sx);
                for (int e = -1; e <= 1; e += 2) for (int q = -1; q <= 1; q += 2) mb.Box({e * 1.9f, 1.2f, q * 0.62f}, {0.035f, 1.2f, 0.035f}, iron, &sx);
                for (int q = -1; q <= 1; ++q) gl.Box({q * 1.22f, 1.32f, -0.62f}, {0.58f, 0.98f, 0.008f}, Rgb(70, 92, 98), &sx);
                mb.Box({1.9f, 1.25f, 0}, {0.05f, 0.95f, 0.52f}, iron, &sx);
                G(b).Box({1.956f, 1.27f, 0}, {0.004f, 0.84f, 0.45f}, Rgb(150, 168, 172), &sx);
                G(b).Box({1.844f, 1.27f, 0}, {0.004f, 0.84f, 0.45f}, Rgb(172, 128, 84), &sx);
                mb.Box({-0.3f, 0.46f, -0.38f}, {1.1f, 0.025f, 0.16f}, Rgb(124, 84, 54), &sx);
                for (int e = -1; e <= 1; e += 2) mb.Box({-0.3f + e * 0.8f, 0.22f, -0.38f}, {0.03f, 0.22f, 0.13f}, iron, &sx);
                for (int q = -1; q <= 1; ++q) { Vector3 z = Vector3Transform({q * 1.5f, 0, -0.5f}, sx); AddObstacle(z.x, z.z, 0.4f, 2.4f, ObsKind::Metal); }
                for (int q = 0; q < 2; ++q) if (rng.Chance(0.7f)) person(Vector3Transform({-1.0f + q * 1.1f, 0, 0.15f}, sx), fy, 0.6f);
                next[sd] += 3.0f;
            } else if (pick < 0.80f) {
                // parking meter, someone paying now and then
                mb.Cylinder(b, Vector3Add(b, {0, 1.1f, 0}), 0.03f, 0.03f, 8, steel, false, false);
                mb.Box({0, 1.27f, 0}, {0.085f, 0.17f, 0.06f}, Rgb(62, 66, 71), &xf);
                mb.Box({0, 1.33f, 0.062f}, {0.055f, 0.05f, 0.003f}, Rgb(130, 150, 132), &xf);
                AddObstacle(b.x, b.z, 0.12f, 1.3f, ObsKind::Metal);
                if (rng.Chance(0.35f)) person(Vector3Transform({0, 0, -0.75f}, xf), fy, 0.3f);
            } else {
                // bicycles locked to hoops
                for (int q = -1; q <= 1; ++q) {
                    Matrix hx = MatrixMultiply(At({q * 0.8f, 0, 0}, 0), xf);
                    auto H = [&](Vector3 p) { return Vector3Transform(p, hx); };
                    Vector3 pts[6] = {{0, 0, -0.36f}, {0, 0.62f, -0.36f}, {0, 0.78f, -0.2f}, {0, 0.78f, 0.2f}, {0, 0.62f, 0.36f}, {0, 0, 0.36f}};
                    for (int z = 0; z < 5; ++z) mb.Cylinder(H(pts[z]), H(pts[z + 1]), 0.022f, 0.022f, 7, steel, false, false);
                    if (rng.Chance(0.35f)) continue;
                    Color fc = kCarPaints[rng.Int(0, 9)];
                    auto tube = [&](Vector3 a, Vector3 c, float r, Color col) { mb.Cylinder(H({a.x + 0.10f, a.y, a.z}), H({c.x + 0.10f, c.y, c.z}), r, r, 6, col, false, false); };
                    for (int e = -1; e <= 1; e += 2) {
                        for (int z = 0; z < 18; ++z) {
                            float a0 = kTwoPi * z / 18, a1 = kTwoPi * (z + 1) / 18;
                            tube({0, 0.34f + std::sin(a0) * 0.32f, e * 0.52f + std::cos(a0) * 0.32f}, {0, 0.34f + std::sin(a1) * 0.32f, e * 0.52f + std::cos(a1) * 0.32f}, 0.016f, Rgb(22, 22, 24));
                            if (z % 3 == 0) tube({0, 0.34f, e * 0.52f}, {0, 0.34f + std::sin(a0) * 0.31f, e * 0.52f + std::cos(a0) * 0.31f}, 0.002f, steel);
                        }
                    }
                    Vector3 bb{0, 0.30f, -0.06f}, seat{0, 0.80f, -0.22f}, headT{0, 0.82f, 0.38f}, headB{0, 0.68f, 0.42f}, rear{0, 0.34f, -0.52f}, front{0, 0.34f, 0.52f};
                    tube(bb, seat, 0.016f, fc); tube(bb, headB, 0.018f, fc); tube(Vector3Lerp(bb, seat, 0.85f), headT, 0.015f, fc); tube(rear, bb, 0.010f, fc);
                    tube(rear, Vector3Lerp(bb, seat, 0.85f), 0.010f, fc); tube(headT, front, 0.014f, fc); tube(headT, {0, 0.95f, 0.36f}, 0.012f, steel);
                    tube({-0.24f, 0.96f, 0.40f}, {0.24f, 0.96f, 0.40f}, 0.012f, Rgb(26, 26, 28));
                    Matrix se = MatrixMultiply(MatrixTranslate(0.10f, 0.84f, -0.24f), hx);
                    mb.Box({0, 0, 0}, {0.055f, 0.022f, 0.12f}, Rgb(26, 26, 28), &se);
                }
                AddObstacle(b.x, b.z, 0.7f, 1.0f, ObsKind::Metal);
            }
        }

    // ---- the skyline: towers well away from the streets, square to the city's grid
    for (int k = 0; k < 420; ++k) {
        float x = rng.Range(-half + 50.0f, half - 50.0f), z = rng.Range(-half + 50.0f, half - 50.0f);
        if (roadD(x, z) < 1e6f || CoarseTrackDist(x, z) < 118.0f) continue;
        Obb o{{x, 0, z}, 0.35f + (rng.Chance(0.5f) ? kPi * 0.5f : 0.0f), rng.Range(10.0f, 19.0f), rng.Range(10.0f, 19.0f)};
        bool ok = !Blocked(x, z, 24.0f);
        for (const CityLot& L : lots) if (ok && Overlap(o, {L.c, L.yaw, L.hw, L.hd}, 6.0f)) ok = false;
        for (const CityStreet& cs : streets)
            if (ok && Overlap(o, {Vector3Add(cs.o, Vector3Scale(cs.dir, cs.len * 0.5f)), std::atan2(cs.dir.x, cs.dir.z), cs.half + 8.0f, cs.len * 0.5f}, 0)) ok = false;
        if (!ok) continue;
        float H = 5.0f + 3.6f * rng.Int(6, 34) + 1.2f;
        FacadeStyle fs = rng.Chance(0.5f) ? FacadeStyle::Curtain : FacadeStyle::Office;
        Matrix xf = At(o.c, o.yaw);
        BuildFacadeBuilding({P(o.c), S(o.c), G(o.c)}, xf, o.hw, o.hd, H, walls[rng.Int(0, 7)], fs, night, rng, 0u, false);
        P(o.c).Box({0, H + 1.6f, 0}, {o.hw * 0.4f, 1.5f, o.hd * 0.4f}, Rgb(150, 150, 148), &xf);
        wallSolids(o.c, o.yaw, o.hw, o.hd, H);
    }
}

}  // namespace rally
