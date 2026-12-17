// Dustline Rally - set dressing that makes the maps read as real places: sidewalks, side streets, traffic
// lights, street furniture, parked cars and pedestrians in the city; gravel traps, catch fences, marshals, a
// footbridge and a pit lane at the circuit; cones, tyre stacks, warehouses and a judges' tower at the drift
// park; road signs, timber piles, spectator camps and fences along the rally stages.
//
// Everything that adds an obstacle runs whether or not meshes are being built, from the generator's own
// random stream, so the physics world is identical with and without graphics (the self-test relies on it).
#include "mesh_builder.hpp"
#include "world.hpp"
#include "facade.hpp"

#include <functional>

namespace rally {

namespace {

Vector3 Xf(Vector3 p, const Matrix& m) { return Vector3Transform(p, m); }

void HexaXf(MeshBuilder& mb, Vector3 c[8], const Matrix& m, Color col) {
    Vector3 t[8];
    for (int i = 0; i < 8; ++i) t[i] = Xf(c[i], m);
    mb.Hexa(t, col);
}

// A parked road car (local +Z forward): sedan, hatch or van.
void ParkedCar(MeshBuilder& mb, const Matrix& xf, Color body, int kind) {
    Color glass = Rgb(34, 42, 52), tyre = Rgb(22, 22, 24), trim = Rgb(40, 40, 44);
    float len = kind == 1 ? 1.9f : (kind == 2 ? 2.4f : 2.2f);
    float w = kind == 2 ? 0.95f : 0.88f;
    if (kind == 2) {
        mb.Box({0, 1.2f, -0.25f}, {w, 0.85f, len - 0.25f}, body, &xf);         // box body
        mb.Box({0, 0.62f, len - 0.35f}, {w, 0.3f, 0.35f}, body, &xf);           // nose
        Vector3 ws[8] = {{-w + 0.05f, 1.0f, len - 0.62f}, {w - 0.05f, 1.0f, len - 0.62f}, {w - 0.05f, 1.0f, len - 0.5f},
                         {-w + 0.05f, 1.0f, len - 0.5f},  {-w + 0.05f, 1.8f, len - 0.52f}, {w - 0.05f, 1.8f, len - 0.52f},
                         {w - 0.05f, 1.8f, len - 0.49f}, {-w + 0.05f, 1.8f, len - 0.49f}};
        HexaXf(mb, ws, xf, glass);
        mb.Box({0, 1.5f, -0.25f}, {w + 0.01f, 0.25f, len - 1.0f}, ColorScale(body, 0.92f), &xf);  // side stripe
    } else {
        mb.Box({0, 0.6f, 0}, {w, 0.3f, len}, body, &xf);
        float zf = kind == 1 ? 0.55f : 0.75f, zr = kind == 1 ? -len + 0.15f : -1.25f;
        Vector3 cab[8] = {{-w + 0.04f, 0.9f, zr}, {w - 0.04f, 0.9f, zr}, {w - 0.04f, 0.9f, zf}, {-w + 0.04f, 0.9f, zf},
                          {-w + 0.14f, 1.42f, zr + (kind == 1 ? 0.05f : 0.35f)}, {w - 0.14f, 1.42f, zr + (kind == 1 ? 0.05f : 0.35f)},
                          {w - 0.14f, 1.42f, zf - 0.45f}, {-w + 0.14f, 1.42f, zf - 0.45f}};
        HexaXf(mb, cab, xf, glass);
        float rz0 = cab[4].z, rz1 = cab[6].z;
        mb.Box({0, 1.43f, (rz0 + rz1) * 0.5f}, {w - 0.12f, 0.025f, (rz1 - rz0) * 0.5f + 0.02f}, body, &xf);  // roof
        mb.Box({0, 1.15f, (zr + zf) * 0.5f}, {w - 0.02f, 0.04f, 0.04f}, body, &xf);                         // B pillar
    }
    for (int sx = -1; sx <= 1; sx += 2)
        for (int sz = -1; sz <= 1; sz += 2) {
            float wz = sz * (len - (kind == 1 ? 0.5f : 0.65f));
            Vector3 a = Xf({sx * (w - 0.06f), 0.33f, wz}, xf), b = Xf({sx * (w + 0.04f), 0.33f, wz}, xf);
            mb.Cylinder(a, b, 0.33f, 0.33f, 10, tyre, true, true);
            mb.Box({sx * (w + 0.045f), 0.33f, wz}, {0.01f, 0.16f, 0.16f}, Rgb(150, 150, 156), &xf);
        }
    mb.Box({0, 0.5f, len + 0.02f}, {w - 0.05f, 0.08f, 0.03f}, trim, &xf);  // bumpers
    mb.Box({0, 0.5f, -len - 0.02f}, {w - 0.05f, 0.08f, 0.03f}, trim, &xf);
    for (int sx = -1; sx <= 1; sx += 2) {
        mb.Box({sx * (w - 0.2f), 0.72f, len + 0.01f}, {0.14f, 0.06f, 0.02f}, Rgb(230, 230, 220), &xf);
        mb.Box({sx * (w - 0.2f), 0.74f, -len - 0.01f}, {0.14f, 0.05f, 0.02f}, Rgb(170, 30, 26), &xf);
    }
}

const Color kCarPaints[] = {Rgb(200, 200, 204), Rgb(30, 30, 34), Rgb(150, 30, 30), Rgb(40, 70, 130), Rgb(220, 220, 214),
                            Rgb(110, 116, 122), Rgb(70, 100, 70), Rgb(190, 150, 60), Rgb(140, 140, 146), Rgb(60, 40, 30)};

}  // namespace

// ------------------------------------------------------------------------------------------------ helpers
struct DetailCtx {
    World& w;
    Rng& rng;
    std::vector<MeshBuilder>& props;
    std::vector<MeshBuilder>& foliage;
    std::vector<MeshBuilder>& glow;
    const std::function<int(float, float)>& region;
    float rhw;
    int n;
    float roadD(float x, float z) const { return w.RoadDistance(x, z); }
    float ground(float x, float z) const { return w.Height(x, z); }
    MeshBuilder& P(Vector3 p) { return props[region(p.x, p.z)]; }
    MeshBuilder& F(Vector3 p) { return foliage[region(p.x, p.z)]; }
    MeshBuilder& G(Vector3 p) { return glow[region(p.x, p.z)]; }
    bool clear(float x, float z, float r, float gap) const {
        return roadD(x, z) > rhw + gap + r && !w.InGarageLot(x, z, r + 1.0f) && !w.Blocked(x, z, r) && !w.KeptOut(x, z, r) &&
               std::fabs(x) < w.WorldHalf() - 20.0f && std::fabs(z) < w.WorldHalf() - 20.0f;
    }
    float yawAt(int i) const { const TrackSample& s = w.Sample(i); return std::atan2(s.tan.x, s.tan.z); }
    Matrix At(Vector3 p, float yaw) const { return MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(p.x, p.y, p.z)); }
    // a flat strip glued to the ground between two offsets from the centre line, sample a to sample b
    void Strip(MeshBuilder& mb, int a, int b, float side, float lat0, float lat1, float lift, Color c0, Color c1, int tone = 2) {
        for (int i = a; i < b; ++i) {
            const TrackSample& s0 = w.Sample(i);
            const TrackSample& s1 = w.Sample(i + 1);
            Vector3 p[4] = {Vector3Add(s0.pos, Vector3Scale(s0.right, side * lat0)), Vector3Add(s0.pos, Vector3Scale(s0.right, side * lat1)),
                            Vector3Add(s1.pos, Vector3Scale(s1.right, side * lat1)), Vector3Add(s1.pos, Vector3Scale(s1.right, side * lat0))};
            for (Vector3& q : p) q.y = std::max(ground(q.x, q.z), s0.pos.y - 0.3f) + lift;
            Color c = ((i / tone) & 1) ? c0 : c1;
            Vector3 below = Vector3Scale(Vector3Add(Vector3Add(p[0], p[1]), Vector3Add(p[2], p[3])), 0.25f);
            below.y -= 5.0f;
            mb.QuadOut(p[0], p[1], p[2], p[3], below, c);
        }
    }
    void Person(Vector3 at, Vector3 face, float jitter, bool flag) {
        static const Color jackets[] = {Rgb(200, 40, 40), Rgb(40, 80, 170), Rgb(240, 200, 40), Rgb(30, 30, 34),
                                        Rgb(230, 230, 230), Rgb(60, 130, 70), Rgb(230, 120, 30), Rgb(120, 60, 140)};
        static const Color skins[] = {Rgb(236, 196, 160), Rgb(198, 150, 110), Rgb(140, 96, 64), Rgb(96, 64, 44)};
        World::Person pe;
        pe.pos = {at.x, ground(at.x, at.z), at.z};
        pe.yaw = std::atan2(face.x, face.z) + rng.Range(-jitter, jitter);
        pe.scale = rng.Range(0.9f, 1.08f);
        pe.jacket = jackets[rng.Int(0, 7)];
        pe.skin = skins[rng.Int(0, 3)];
        pe.hasFlag = flag && rng.Chance(0.3f);
        pe.flag = jackets[rng.Int(0, 7)];
        pe.camera = rng.Chance(0.12f);
        pe.away = FlatNorm(Vector3Negate(face));
        w.people.push_back(pe);
        w.AddSolid(at.x, at.z, 0.35f, 1.8f, ObsKind::Metal);
    }
    void Car(Vector3 at, float yaw, int kind = -1) {
        if (kind < 0) kind = rng.Chance(0.15f) ? 2 : (rng.Chance(0.35f) ? 1 : 0);
        at.y = ground(at.x, at.z);
        Matrix xf = At(at, yaw);
        ParkedCar(P(at), xf, kCarPaints[rng.Int(0, 9)], kind);
        Vector3 f{std::sin(yaw), 0, std::cos(yaw)};
        for (int k = -1; k <= 1; ++k) {
            Vector3 q = Vector3Add(at, Vector3Scale(f, k * 1.35f));
            w.AddSolid(q.x, q.z, 0.95f, 1.5f, ObsKind::Car);
        }
    }
};

bool World::KeptOut(float x, float z, float r) const {
    for (const Vector3& k : keepOut)
        if ((x - k.x) * (x - k.x) + (z - k.z) * (z - k.z) < (k.y + r) * (k.y + r)) return true;
    return false;
}

// ================================================================================================= CITY
void World::BuildCityDetail(Rng& rng, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                            std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region, bool beforeBuildings) {
    DetailCtx c{*this, rng, props, foliage, glow, region, roadHalfWidth, (int)track.size()};
    const float rhw = roadHalfWidth;
    const int n = c.n;
    const Theme& t = *theme;

    if (beforeBuildings) {
        // ---- side streets: short stubs between the blocks, reserved before the buildings go up
        junctions.clear();
        float lastDist = -1e9f;
        int side = 1;
        for (int i = 20; i < n - 20 && junctions.size() < 9; i += 3) {
            const TrackSample& s = Sample(i);
            if (s.dist - lastDist < 150.0f || std::fabs(s.curv) > 1.0f / 160.0f) continue;
            side = -side;
            bool ok = true;
            const float len = 46.0f;
            for (float d = rhw + 3.0f; d < len && ok; d += 3.0f) {
                Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, side * d));
                if (roadD(p.x, p.z) < d - 1.5f || InGarageLot(p.x, p.z, 6.0f) || std::fabs(p.x) > half - 30.0f || std::fabs(p.z) > half - 30.0f) ok = false;
            }
            if (!ok) continue;
            junctions.push_back({i, side});
            lastDist = s.dist;
            for (float d = rhw + 4.0f; d < len + 4.0f; d += 5.0f) {
                Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, side * d));
                keepOut.push_back({p.x, 9.0f, p.z});
            }
        }
        return;
    }

    auto nearJunction = [&](int i, float side, float span) {
        for (const Junction& j : junctions) {
            if (j.side != side) continue;
            float d = std::fabs(Sample(i).dist - Sample(j.idx).dist);
            d = std::min(d, TrackLength() - d);
            if (d < span) return true;
        }
        return false;
    };

    // ---- sidewalks: concrete slabs a kerb's height above the road, the whole way round, both sides
    {
        Color slabA = Rgb(170, 168, 162), slabB = Rgb(160, 158, 152), kerb = Rgb(196, 194, 188);
        for (int side = -1; side <= 1; side += 2) {
            for (int i = 0; i < n; ++i) {
                const TrackSample& s0 = Sample(i);
                const TrackSample& s1 = Sample(i + 1);
                Vector3 o0 = Vector3Add(s0.pos, Vector3Scale(s0.right, side * (rhw + 3.8f)));
                if (InGarageLot(o0.x, o0.z, 1.0f) || nearJunction(i, (float)side, 5.6f)) continue;
                if (roadD(o0.x, o0.z) < rhw + 3.0f) continue;  // the other side of a tight bend
                auto P = [&](const TrackSample& s, float lat, float lift) {
                    Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, side * lat));
                    p.y = std::max(s.pos.y, Height(p.x, p.z)) + lift;
                    return p;
                };
                MeshBuilder& mb = c.P(s0.pos);
                Vector3 below = Vector3Add(s0.pos, {0, -6.0f, 0});
                // kerb face, kerb top, slabs
                Vector3 r0 = P(s0, rhw, 0.0f), r1 = P(s1, rhw, 0.0f);
                Vector3 k0 = P(s0, rhw, 0.13f), k1 = P(s1, rhw, 0.13f);
                Vector3 m0 = P(s0, rhw + 0.3f, 0.13f), m1 = P(s1, rhw + 0.3f, 0.13f);
                Vector3 e0 = P(s0, rhw + 3.8f, 0.13f), e1 = P(s1, rhw + 3.8f, 0.13f);
                Vector3 g0 = P(s0, rhw + 3.8f, -0.3f), g1 = P(s1, rhw + 3.8f, -0.3f);
                Vector3 outside = Vector3Add(s0.pos, Vector3Scale(s0.right, side * (rhw + 2.0f)));
                mb.QuadOut(r0, r1, k1, k0, outside, kerb);
                mb.QuadOut(k0, k1, m1, m0, below, kerb);
                bool alt = ((int)(s0.dist / 3.0f)) & 1;
                mb.QuadOut(m0, m1, e1, e0, below, alt ? slabA : slabB);
                mb.QuadOut(e0, e1, g1, g0, s0.pos, ColorScale(slabB, 0.8f));
            }
        }
    }

    // ---- the side streets themselves: asphalt, centre line, stop line, zebra across the main road,
    //      traffic lights on the corners and cars parked along the kerb
    for (const Junction& j : junctions) {
        const TrackSample& s = Sample(j.idx);
        float side = (float)j.side;
        Vector3 dir = Vector3Scale(s.right, side);
        Vector3 along = s.tan;
        const float len = 46.0f, hwS = 4.0f;
        float yaw = std::atan2(dir.x, dir.z);
        for (float d = rhw - 0.2f; d < len; d += 2.0f) {
            Vector3 a = Vector3Add(s.pos, Vector3Scale(dir, d)), b = Vector3Add(s.pos, Vector3Scale(dir, d + 2.0f));
            auto Lp = [&](Vector3 p, float l, float lift) {
                Vector3 q = Vector3Add(p, Vector3Scale(along, l));
                q.y = std::max(Height(q.x, q.z), s.pos.y - 0.4f) + lift;
                return q;
            };
            MeshBuilder& mb = c.P(a);
            Vector3 below = Vector3Add(a, {0, -6.0f, 0});
            mb.QuadOut(Lp(a, -hwS, 0.03f), Lp(a, hwS, 0.03f), Lp(b, hwS, 0.03f), Lp(b, -hwS, 0.03f), below, t.road);
            if (((int)(d / 2.0f)) % 3 == 0 && d > rhw + 4.0f)
                mb.QuadOut(Lp(a, -0.07f, 0.045f), Lp(a, 0.07f, 0.045f), Lp(b, 0.07f, 0.045f), Lp(b, -0.07f, 0.045f), below, Rgb(220, 220, 214));
            if (d > rhw + 1.0f) {  // sidewalks along the side street
                for (int sg = -1; sg <= 1; sg += 2) {
                    mb.QuadOut(Lp(a, sg * hwS, 0.13f), Lp(a, sg * (hwS + 3.0f), 0.13f), Lp(b, sg * (hwS + 3.0f), 0.13f), Lp(b, sg * hwS, 0.13f),
                               below, ((int)(d / 3.0f)) & 1 ? Rgb(170, 168, 162) : Rgb(160, 158, 152));
                    mb.QuadOut(Lp(a, sg * hwS, 0.0f), Lp(b, sg * hwS, 0.0f), Lp(b, sg * hwS, 0.13f), Lp(a, sg * hwS, 0.13f),
                               Vector3Add(a, Vector3Scale(along, sg * (hwS + 2.0f))), Rgb(196, 194, 188));
                }
            }
        }
        // stop line where the side street meets the main road
        {
            Vector3 p = Vector3Add(s.pos, Vector3Scale(dir, rhw + 1.2f));
            p.y = std::max(Height(p.x, p.z), s.pos.y) + 0.05f;
            Matrix xf = c.At(p, yaw);
            c.P(p).Box({-hwS * 0.5f, 0, 0}, {hwS * 0.5f - 0.1f, 0.012f, 0.2f}, Rgb(226, 226, 220), &xf);
        }
        // zebra crossing over the main road, just before the junction
        {
            Vector3 zc = Vector3Add(s.pos, Vector3Scale(along, -hwS - 3.0f));
            float zy = std::atan2(along.x, along.z);
            for (float l = -rhw + 0.6f; l < rhw - 0.4f; l += 1.1f) {
                Vector3 p = Vector3Add(zc, Vector3Scale(s.right, l));
                p.y = s.pos.y + 0.035f;
                Matrix xf = c.At(p, zy);
                c.P(p).Box({0, 0, 0}, {0.28f, 0.008f, 1.6f}, Rgb(230, 230, 226), &xf);
            }
        }
        // traffic lights on both corners: a pole, an arm over the main road and a head facing the traffic
        for (int k = -1; k <= 1; k += 2) {
            Vector3 b = Vector3Add(Vector3Add(s.pos, Vector3Scale(dir, rhw + 1.3f)), Vector3Scale(along, k * (hwS + 1.6f)));
            b.y = Height(b.x, b.z) + 0.13f;
            float fy = std::atan2(-along.x * k, -along.z * k);  // faces the cars coming towards the junction
            Matrix xf = c.At(b, fy);
            MeshBuilder& mb = c.P(b);
            Color pole = Rgb(56, 60, 66);
            mb.Cylinder(b, Vector3Add(b, {0, 5.6f, 0}), 0.11f, 0.09f, 8, pole, false, true);
            Vector3 armEnd = Vector3Add(Vector3Add(b, {0, 5.4f, 0}), Vector3Scale(dir, -(rhw * 0.9f)));
            mb.Cylinder(Vector3Add(b, {0, 5.4f, 0}), armEnd, 0.07f, 0.06f, 6, pole, false, true);
            Vector3 hl = Xf({0, 0, 0}, MatrixInvert(xf));
            (void)hl;
            Matrix hx = c.At(Vector3Add(armEnd, {0, -0.6f, 0}), fy);
            mb.Box({0, 0, 0}, {0.22f, 0.62f, 0.18f}, Rgb(24, 24, 26), &hx);
            mb.Box({0, 0, -0.1f}, {0.26f, 0.68f, 0.02f}, Rgb(30, 30, 32), &hx);
            int lit = (j.idx + k) & 1 ? 2 : 0;  // red or green
            for (int l = 0; l < 3; ++l) {
                Color off = Rgb(40, 40, 40);
                Color on = l == 0 ? Rgb(255, 50, 40) : (l == 1 ? Rgb(255, 180, 30) : Rgb(60, 255, 120));
                bool isOn = (l == 0 && lit == 0) || (l == 2 && lit == 2);
                (isOn ? c.G(b) : mb).Box({0, 0.4f - l * 0.4f, 0.19f}, {0.13f, 0.13f, 0.02f}, isOn ? on : off, &hx);
                mb.Box({0, 0.52f - l * 0.4f, 0.24f}, {0.15f, 0.02f, 0.06f}, Rgb(24, 24, 26), &hx);  // visor
            }
            // a pedestrian push-button signal on the pole
            Matrix px = c.At(Vector3Add(b, {0, 2.6f, 0}), fy);
            mb.Box({0, 0, 0.14f}, {0.14f, 0.24f, 0.1f}, Rgb(24, 24, 26), &px);
            c.G(b).Box({0, 0.08f, 0.25f}, {0.08f, 0.08f, 0.01f}, Rgb(255, 240, 220), &px);
            AddObstacle(b.x, b.z, 0.25f, 5.6f, ObsKind::Metal);
        }
        // parked cars along one kerb of the side street
        for (float d = rhw + 9.0f; d < len - 4.0f; d += 6.0f) {
            if (!rng.Chance(0.75f)) continue;
            Vector3 p = Vector3Add(Vector3Add(s.pos, Vector3Scale(dir, d)), Vector3Scale(along, (j.idx & 1 ? 1.0f : -1.0f) * (hwS - 1.2f)));
            c.Car(p, yaw + (rng.Chance(0.5f) ? kPi : 0.0f));
        }
        // a few people waiting at the crossing
        for (int k = 0; k < 3; ++k) {
            if (!rng.Chance(0.6f)) continue;
            Vector3 p = Vector3Add(Vector3Add(s.pos, Vector3Scale(dir, rhw + 2.0f + rng.Range(0.0f, 1.2f))),
                                   Vector3Scale(along, -hwS - rng.Range(1.0f, 4.5f)));
            c.Person(p, Vector3Negate(dir), 0.6f, false);
        }
    }

    // ---- street furniture on the outer half of the sidewalks
    {
        float next = 6.0f;
        for (int side = -1; side <= 1; side += 2) {
            for (int i = 0; i < n; ++i) {
                const TrackSample& s = Sample(i);
                if (s.dist < next) continue;
                next = s.dist + rng.Range(7.0f, 15.0f);
                if (nearJunction(i, (float)side, 9.0f)) continue;
                Vector3 b = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + 2.9f)));
                if (InGarageLot(b.x, b.z, 2.0f) || roadD(b.x, b.z) < rhw + 2.6f || Blocked(b.x, b.z, 0.6f)) continue;
                b.y = std::max(s.pos.y, Height(b.x, b.z)) + 0.13f;
                Vector3 toRoad = Vector3Scale(s.right, (float)-side);
                float fy = std::atan2(toRoad.x, toRoad.z);
                Matrix xf = c.At(b, fy);
                MeshBuilder& mb = c.P(b);
                float pick = rng.F();
                if (pick < 0.2f) {
                    // bench, facing the road
                    Color wood = Rgb(120, 80, 50), iron = Rgb(40, 42, 46);
                    mb.Box({0, 0.45f, 0}, {0.9f, 0.04f, 0.22f}, wood, &xf);
                    mb.Box({0, 0.75f, -0.22f}, {0.9f, 0.18f, 0.03f}, wood, &xf);
                    for (int k = -1; k <= 1; k += 2) mb.Box({k * 0.8f, 0.3f, 0}, {0.04f, 0.3f, 0.2f}, iron, &xf);
                    AddObstacle(b.x, b.z, 0.5f, 0.9f, ObsKind::Wood);
                    if (rng.Chance(0.4f)) c.Person(Vector3Add(b, Vector3Scale(toRoad, 0.5f)), toRoad, 0.3f, false);
                } else if (pick < 0.38f) {
                    // litter bin
                    mb.Cylinder(b, Vector3Add(b, {0, 0.95f, 0}), 0.3f, 0.32f, 10, Rgb(40, 70, 50), false, true);
                    mb.Cylinder(Vector3Add(b, {0, 0.95f, 0}), Vector3Add(b, {0, 1.02f, 0}), 0.34f, 0.3f, 10, Rgb(30, 30, 32), false, true);
                    AddObstacle(b.x, b.z, 0.35f, 1.0f, ObsKind::Metal);
                } else if (pick < 0.5f) {
                    // fire hydrant
                    Color red = Rgb(200, 36, 30);
                    mb.Cylinder(b, Vector3Add(b, {0, 0.6f, 0}), 0.13f, 0.12f, 8, red, false, false);
                    mb.Cylinder(Vector3Add(b, {0, 0.6f, 0}), Vector3Add(b, {0, 0.72f, 0}), 0.12f, 0.06f, 8, red, false, true);
                    mb.Box({0, 0.42f, 0}, {0.22f, 0.05f, 0.05f}, red, &xf);
                    AddObstacle(b.x, b.z, 0.22f, 0.7f, ObsKind::Metal);
                } else if (pick < 0.62f) {
                    // bus shelter with a lit advert panel and a timetable post
                    Color frame = Rgb(70, 74, 80), pane = Rgb(150, 170, 180);
                    mb.Box({0, 2.4f, 0}, {1.9f, 0.06f, 0.8f}, frame, &xf);
                    mb.Box({0, 1.25f, -0.75f}, {1.85f, 1.1f, 0.03f}, pane, &xf);
                    for (int k = -1; k <= 1; k += 2) {
                        mb.Box({k * 1.85f, 1.2f, -0.75f}, {0.05f, 1.2f, 0.05f}, frame, &xf);
                        mb.Box({k * 1.85f, 1.2f, 0.7f}, {0.05f, 1.2f, 0.05f}, frame, &xf);
                    }
                    (t.night ? c.G(b) : mb).Box({1.85f, 1.3f, -0.05f}, {0.04f, 0.9f, 0.6f}, Rgb(240, 200, 120), &xf);
                    mb.Box({0, 0.5f, -0.5f}, {1.4f, 0.04f, 0.16f}, Rgb(60, 60, 64), &xf);
                    mb.Cylinder(Xf({-2.4f, 0, 0.4f}, xf), Xf({-2.4f, 2.8f, 0.4f}, xf), 0.05f, 0.05f, 6, frame, false, false);
                    mb.Box({-2.4f, 2.6f, 0.4f}, {0.04f, 0.25f, 0.25f}, Rgb(40, 90, 170), &xf);
                    for (int k = -1; k <= 1; ++k) {
                        Vector3 q = Xf({k * 1.6f, 0, -0.7f}, xf);
                        AddObstacle(q.x, q.z, 0.45f, 2.4f, ObsKind::Metal);
                    }
                    for (int k = 0; k < 2; ++k)
                        if (rng.Chance(0.6f)) c.Person(Xf({rng.Range(-1.2f, 1.2f), 0, 0.2f}, xf), toRoad, 0.5f, false);
                } else if (pick < 0.72f) {
                    // planter with a clipped shrub
                    mb.Box({0, 0.3f, 0}, {0.7f, 0.3f, 0.7f}, Rgb(120, 116, 110), &xf);
                    c.F(b).LeafCrown(Xf({0, 0.95f, 0}, xf), {0.65f, 0.5f, 0.65f}, 6, rng, ColorMix(t.leafA, t.leafB, rng.F()));
                    AddObstacle(b.x, b.z, 0.75f, 1.2f, ObsKind::Metal);
                } else if (pick < 0.8f) {
                    // newspaper boxes
                    static const Color np[] = {Rgb(30, 80, 160), Rgb(200, 40, 40), Rgb(230, 190, 40)};
                    for (int k = 0; k < 2; ++k) {
                        mb.Box({k * 0.55f - 0.27f, 0.55f, 0}, {0.24f, 0.55f, 0.22f}, np[rng.Int(0, 2)], &xf);
                        mb.Box({k * 0.55f - 0.27f, 0.75f, 0.225f}, {0.18f, 0.15f, 0.01f}, Rgb(160, 180, 190), &xf);
                    }
                    AddObstacle(b.x, b.z, 0.5f, 1.1f, ObsKind::Metal);
                } else if (pick < 0.9f) {
                    // bollards
                    for (int k = -1; k <= 1; ++k) {
                        Vector3 q = Xf({k * 1.3f, 0, 0.6f}, xf);
                        mb.Cylinder(q, Vector3Add(q, {0, 0.9f, 0}), 0.1f, 0.1f, 8, Rgb(50, 52, 58), false, true);
                        mb.Cylinder(Vector3Add(q, {0, 0.7f, 0}), Vector3Add(q, {0, 0.78f, 0}), 0.105f, 0.105f, 8, Rgb(230, 230, 230), false, false);
                        AddObstacle(q.x, q.z, 0.15f, 0.9f, ObsKind::Metal);
                    }
                } else {
                    // parking meter and a pedestrian or two
                    mb.Cylinder(b, Vector3Add(b, {0, 1.1f, 0}), 0.04f, 0.04f, 6, Rgb(60, 60, 64), false, false);
                    mb.Box({0, 1.25f, 0}, {0.1f, 0.16f, 0.08f}, Rgb(70, 72, 78), &xf);
                    AddObstacle(b.x, b.z, 0.15f, 1.3f, ObsKind::Metal);
                    if (rng.Chance(0.7f)) c.Person(Xf({0.8f, 0, -0.4f}, xf), Vector3Scale(s.tan, rng.Chance(0.5f) ? 1.0f : -1.0f), 0.4f, false);
                }
            }
            next = 6.0f;
        }
    }

    // ---- forecourt paving between the sidewalks and the building fronts, so blocks sit on hard ground
    for (int side = -1; side <= 1; side += 2) {
        for (int i = 0; i < n; i += 1) {
            if (nearJunction(i, (float)side, 6.0f)) continue;
            Vector3 o = Vector3Add(Sample(i).pos, Vector3Scale(Sample(i).right, side * (rhw + 10.0f)));
            if (InGarageLot(o.x, o.z, 2.0f) || roadD(o.x, o.z) < rhw + 9.0f) continue;
            c.Strip(c.P(o), i, i + 1, (float)side, rhw + 3.8f, rhw + 10.0f, 0.02f, Rgb(150, 146, 138), Rgb(142, 138, 130), 3);
        }
    }

    // ---- a second row of buildings behind the first, and towers on the skyline, so the city has depth
    {
        static const Color walls[] = {Rgb(186, 176, 160), Rgb(140, 80, 62), Rgb(112, 122, 138), Rgb(204, 202, 196),
                                      Rgb(160, 140, 112), Rgb(92, 98, 108), Rgb(172, 104, 78)};
        auto building = [&](Vector3 ctr, float yaw, float hw, float hd, float H, bool glassTower, bool detailed) {
            float lo = 1e9f;
            for (int a = -1; a <= 1; a += 2)
                for (int b = -1; b <= 1; b += 2) {
                    Vector3 q = Xf({a * hw, 0, b * hd}, c.At({ctr.x, 0, ctr.z}, yaw));
                    lo = std::min(lo, Height(q.x, q.z));
                }
            ctr.y = lo - 0.5f;
            Matrix xf = c.At(ctr, yaw);
            MeshBuilder& mb = c.P(ctr);
            Color wc = glassTower ? Rgb(70, 100, 130) : walls[rng.Int(0, 6)];
            bool brick = wc.r > wc.b + 30;
            FacadeStyle fs = glassTower ? FacadeStyle::Curtain : (brick || (H < 30.0f && rng.Chance(0.4f)) ? FacadeStyle::Masonry : FacadeStyle::Office);
            MeshBuilder& gb = glassOut ? (*glassOut)[region(ctr.x, ctr.z)] : mb;
            BuildFacadeBuilding({mb, gb, c.G(ctr)}, xf, hw, hd, H, wc, fs, t.night, rng, detailed ? 1u : 0u, detailed);
            // roof clutter: plant rooms, AC units, a water tank on legs, a mast with a warning light
            mb.Box({rng.Range(-hw * 0.4f, hw * 0.4f), H + 1.6f, rng.Range(-hd * 0.4f, hd * 0.4f)}, {hw * 0.3f, 1.3f, hd * 0.3f},
                   ColorScale(wc, 0.9f), &xf);
            for (int k = 0; k < 3; ++k)
                mb.Box({rng.Range(-hw + 1.5f, hw - 1.5f), H + 0.9f, rng.Range(-hd + 1.5f, hd - 1.5f)}, {0.7f, 0.5f, 0.5f}, Rgb(150, 152, 156), &xf);
            if (!glassTower && rng.Chance(0.35f)) {
                Vector3 tk = Xf({hw * 0.5f, H + 0.5f, -hd * 0.5f}, xf);
                for (int a = -1; a <= 1; a += 2)
                    for (int b = -1; b <= 1; b += 2) mb.Cylinder(Vector3Add(tk, {a * 0.8f, 0, b * 0.8f}), Vector3Add(tk, {a * 0.8f, 2.2f, b * 0.8f}), 0.07f, 0.07f, 4, Rgb(70, 60, 50), false, false);
                mb.Cylinder(Vector3Add(tk, {0, 2.2f, 0}), Vector3Add(tk, {0, 4.6f, 0}), 1.2f, 1.2f, 10, Rgb(120, 90, 66), false, false);
                mb.Cone(Vector3Add(tk, {0, 4.6f, 0}), Vector3Add(tk, {0, 5.3f, 0}), 1.25f, 10, Rgb(90, 70, 52), Rgb(90, 70, 52));
            }
            if (H > 34.0f) {
                Vector3 m0 = Xf({0, H + 2.9f, 0}, xf);
                mb.Cylinder(m0, Vector3Add(m0, {0, 8.0f, 0}), 0.12f, 0.06f, 5, Rgb(170, 170, 174), false, false);
                c.G(ctr).Box({0, H + 11.0f, 0}, {0.18f, 0.18f, 0.18f}, Rgb(255, 40, 40), &xf);
            }
            // walls for the car
            Vector3 ax{std::cos(yaw), 0, -std::sin(yaw)}, az{std::sin(yaw), 0, std::cos(yaw)};
            for (int side = 0; side < 4; ++side) {
                bool alongX = side < 2;
                float l = alongX ? hw : hd, off = alongX ? hd : hw, sg = (side % 2) ? -1.0f : 1.0f;
                int cnt = std::max(1, (int)std::ceil(2.0f * l / 2.2f));
                for (int k = 0; k <= cnt; ++k) {
                    float u = -l + 2.0f * l * k / cnt;
                    Vector3 p = alongX ? Vector3Add(Vector3Add(ctr, Vector3Scale(ax, u)), Vector3Scale(az, sg * (off - 0.65f)))
                                       : Vector3Add(Vector3Add(ctr, Vector3Scale(az, u)), Vector3Scale(ax, sg * (off - 0.65f)));
                    AddObstacle(p.x, p.z, 1.3f, H, ObsKind::Metal);
                }
            }
        };
        auto footprintFree = [&](Vector3 ctr, float yaw, float hw, float hd, float gap) {
            for (int a = -1; a <= 1; ++a)
                for (int b = -1; b <= 1; ++b) {
                    Vector3 q = Xf({a * hw, 0, b * hd}, c.At({ctr.x, 0, ctr.z}, yaw));
                    if (!c.clear(q.x, q.z, 0.5f, gap)) return false;
                }
            return true;
        };
        // second row
        for (int i = 0; i < n; i += 7) {
            for (int side = -1; side <= 1; side += 2) {
                if (!rng.Chance(0.75f)) continue;
                const TrackSample& s = Sample(i);
                float hw = rng.Range(7.0f, 14.0f), hd = rng.Range(7.0f, 12.0f);
                float lat = rhw + 36.0f + hd + rng.Range(0.0f, 14.0f);
                Vector3 ctr = Vector3Add(s.pos, Vector3Scale(s.right, side * lat));
                float yaw = c.yawAt(i);
                if (!footprintFree(ctr, yaw, hw + 1.0f, hd + 1.0f, 20.0f)) continue;
                bool tower = rng.Chance(0.22f);
                float H = tower ? rng.Range(40.0f, 80.0f) : rng.Range(12.0f, 32.0f);
                building(ctr, yaw, hw, hd, H, tower && rng.Chance(0.6f), true);
            }
        }
        // skyline: tall towers well away from the streets
        for (int k = 0; k < 160; ++k) {
            float x = rng.Range(-half + 50.0f, half - 50.0f), z = rng.Range(-half + 50.0f, half - 50.0f);
            float d = roadD(x, z);
            if (d < 110.0f) continue;
            float hw = rng.Range(10.0f, 18.0f), hd = rng.Range(10.0f, 18.0f), yaw = rng.Range(0.0f, kPi);
            if (!footprintFree({x, 0, z}, yaw, hw + 2.0f, hd + 2.0f, 60.0f)) continue;
            building({x, 0, z}, yaw, hw, hd, rng.Range(45.0f, 130.0f), rng.Chance(0.55f), false);
        }
    }
}

// ================================================================================================= CIRCUIT
void World::BuildCircuitDetail(Rng& rng, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                               std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region) {
    DetailCtx c{*this, rng, props, foliage, glow, region, roadHalfWidth, (int)track.size()};
    const float rhw = roadHalfWidth;
    const int n = c.n;
    const float armco = rhw + 11.0f;

    // ---- gravel traps on the outside of the corners, and a band of kerb-side astroturf
    for (int i = 0; i < n; ++i) {
        const TrackSample& s = Sample(i);
        if (std::fabs(s.curv) < 1.0f / 110.0f) continue;
        float side = s.curv < 0 ? 1.0f : -1.0f;  // outside of the bend
        Vector3 o = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + 6.0f)));
        if (roadD(o.x, o.z) < rhw + 5.0f) continue;
        bool alt = ((i * 7) % 5) < 2;
        c.Strip(c.P(o), i, i + 1, side, rhw + 1.6f, armco - 0.6f, 0.04f, alt ? Rgb(196, 176, 138) : Rgb(188, 168, 130),
                Rgb(200, 182, 144), 1);
        c.Strip(c.P(o), i, i + 1, side, rhw + 0.9f, rhw + 1.6f, 0.05f, Rgb(40, 110, 60), Rgb(44, 120, 66), 1);
    }
    // ---- catch fencing behind the barriers on the outside of the fast corners
    for (int i = 0; i < n; i += 4) {
        const TrackSample& s = Sample(i);
        const TrackSample& s2 = Sample(i + 4);
        if (std::fabs(s.curv) < 1.0f / 150.0f || i < 30 || i > n - 30) continue;
        float side = s.curv < 0 ? 1.0f : -1.0f;
        Vector3 a = Vector3Add(s.pos, Vector3Scale(s.right, side * (armco + 0.7f)));
        Vector3 b = Vector3Add(s2.pos, Vector3Scale(s2.right, side * (armco + 0.7f)));
        if (roadD(a.x, a.z) < armco || roadD(b.x, b.z) < armco) continue;
        a.y = Height(a.x, a.z);
        b.y = Height(b.x, b.z);
        MeshBuilder& mb = c.P(a);
        Color pole = Rgb(120, 124, 130), wire = Rgb(150, 154, 160);
        mb.Cylinder(a, Vector3Add(a, {0, 3.8f, 0}), 0.05f, 0.05f, 5, pole, false, true);
        mb.Cylinder(Vector3Add(a, {0, 3.8f, 0}), Vector3Add(Vector3Add(a, {0, 4.3f, 0}), Vector3Scale(s.right, -side * 0.5f)), 0.04f, 0.04f, 4, pole, false, true);
        for (float y = 0.6f; y < 4.0f; y += 0.45f)
            mb.Cylinder(Vector3Add(a, {0, y, 0}), Vector3Add(b, {0, y, 0}), 0.012f, 0.012f, 3, wire, false, false);
        // a mesh look: diagonal strands
        for (int k = 0; k < 3; ++k) {
            float y0 = 0.4f + k * 1.15f;
            mb.Cylinder(Vector3Add(a, {0, y0, 0}), Vector3Add(b, {0, y0 + 1.1f, 0}), 0.008f, 0.008f, 3, wire, false, false);
            mb.Cylinder(Vector3Add(a, {0, y0 + 1.1f, 0}), Vector3Add(b, {0, y0, 0}), 0.008f, 0.008f, 3, wire, false, false);
        }
    }
    // ---- marshal posts, distance boards before the big stops
    int post = 0;
    for (int i = 50; i < n - 20; i += 55) {
        const TrackSample& s = Sample(i);
        float side = (post++ & 1) ? 1.0f : -1.0f;
        Vector3 b = Vector3Add(s.pos, Vector3Scale(s.right, side * (armco + 3.2f)));
        if (!c.clear(b.x, b.z, 1.6f, 11.5f)) continue;
        b.y = Height(b.x, b.z);
        Vector3 toRoad = Vector3Scale(s.right, -side);
        Matrix xf = c.At(b, std::atan2(toRoad.x, toRoad.z));
        MeshBuilder& mb = c.P(b);
        mb.Box({0, 1.2f, 0}, {1.2f, 1.2f, 1.0f}, Rgb(236, 236, 240), &xf);
        mb.Box({0, 2.5f, 0}, {1.4f, 0.1f, 1.2f}, Rgb(200, 60, 40), &xf);
        mb.Box({0, 1.5f, 1.01f}, {0.9f, 0.4f, 0.02f}, Rgb(54, 66, 84), &xf);
        mb.Box({0, 3.0f, 0}, {0.35f, 0.35f, 0.03f}, Rgb(20, 20, 20), &xf);  // post number board
        mb.Box({0, 3.0f, 0.035f}, {0.25f, 0.25f, 0.01f}, Rgb(240, 240, 240), &xf);
        Vector3 fp = Xf({1.6f, 0, 0.8f}, xf);
        mb.Cylinder(fp, Vector3Add(fp, {0, 3.4f, 0}), 0.03f, 0.03f, 4, Rgb(200, 200, 204), false, false);
        mb.Box({1.6f, 3.1f, 0.8f + 0.4f}, {0.02f, 0.25f, 0.4f}, rng.Chance(0.5f) ? Rgb(240, 200, 30) : Rgb(40, 160, 70), &xf);
        AddObstacle(b.x, b.z, 1.4f, 2.6f, ObsKind::Metal);
        c.Person(Xf({-1.8f, 0, 0.9f}, xf), toRoad, 0.3f, true);
    }
    for (int i = 0; i < n; ++i) {
        // the sample where a long straight ends in a tight corner
        const TrackSample& s = Sample(i);
        if (std::fabs(s.curv) < 1.0f / 45.0f || std::fabs(Sample(i - 8).curv) > 1.0f / 300.0f) continue;
        float side = Sample(i - 40).curv < 0 ? -1.0f : 1.0f;
        int step = (int)(50.0f / SampleSpacing());
        for (int k = 1; k <= 3; ++k) {
            int j = i - k * step;
            const TrackSample& b0 = Sample(j);
            Vector3 b = Vector3Add(b0.pos, Vector3Scale(b0.right, side * (rhw + 4.5f)));
            if (!c.clear(b.x, b.z, 0.6f, 3.0f)) continue;
            b.y = Height(b.x, b.z);
            Matrix xf = c.At(b, c.yawAt(j));
            MeshBuilder& mb = c.P(b);
            mb.Box({0, 0.9f, 0}, {0.04f, 0.6f, 0.6f}, Rgb(240, 240, 240), &xf);
            for (int st = 0; st < k; ++st) mb.Box({0.045f, 0.55f + st * 0.32f, 0}, {0.01f, 0.08f, 0.55f}, Rgb(20, 20, 20), &xf);
            mb.Box({0, 0.15f, 0}, {0.05f, 0.15f, 0.08f}, Rgb(90, 90, 96), &xf);
            AddObstacle(b.x, b.z, 0.35f, 1.5f, ObsKind::Wood);
        }
        i += 40;
    }
    // ---- a footbridge with sponsor banners across a straight, well away from the start
    for (int i = n / 3; i < n - 30; i += 4) {
        const TrackSample& s = Sample(i);
        if (std::fabs(s.curv) > 1.0f / 400.0f) continue;
        float span = armco + 3.0f;
        Vector3 L = Vector3Add(s.pos, Vector3Scale(s.right, span)), R = Vector3Subtract(s.pos, Vector3Scale(s.right, span));
        if (!c.clear(L.x, L.z, 2.0f, 10.0f) || !c.clear(R.x, R.z, 2.0f, 10.0f)) continue;
        float yaw = c.yawAt(i);
        float deck = std::max(Height(L.x, L.z), Height(R.x, R.z)) + 6.8f;
        Vector3 mid{s.pos.x, deck, s.pos.z};
        Matrix xf = c.At(mid, yaw);
        MeshBuilder& mb = c.P(mid);
        Color steel = Rgb(220, 222, 226);
        mb.Box({0, 0, 0}, {span, 0.25f, 1.4f}, steel, &xf);
        for (int k = -1; k <= 1; k += 2) mb.Box({0, 0.6f, k * 1.35f}, {span, 0.35f, 0.05f}, steel, &xf);
        mb.Box({0, 2.4f, 0}, {span, 0.08f, 1.5f}, Rgb(60, 62, 70), &xf);  // roof
        static const Color ban[] = {Rgb(220, 30, 40), Rgb(30, 80, 190), Rgb(250, 190, 20)};
        Color bc = ban[rng.Int(0, 2)];
        for (int k = -1; k <= 1; k += 2) {
            mb.Box({0, -0.9f, k * 1.42f}, {rhw + 4.0f, 0.65f, 0.04f}, bc, &xf);
            mb.Box({0, -0.9f, k * 1.47f}, {rhw * 0.6f, 0.32f, 0.01f}, Rgb(250, 250, 250), &xf);
        }
        for (int k = -1; k <= 1; k += 2) {
            Vector3 tw = k > 0 ? L : R;
            tw.y = Height(tw.x, tw.z);
            Matrix tx = c.At(tw, yaw);
            mb.Box({0, (deck - tw.y) * 0.5f + 1.3f, 0}, {1.6f, (deck - tw.y) * 0.5f + 1.3f, 1.6f}, Rgb(200, 202, 206), &tx);
            AddObstacle(tw.x, tw.z, 2.2f, deck - tw.y, ObsKind::Metal);
        }
        break;
    }
    // ---- spectator camps on the grass banks beyond the fences: tents, camper vans, people
    for (int k = 0; k < 7; ++k) {
        int i = rng.Int(40, n - 40);
        const TrackSample& s = Sample(i);
        float side = rng.Chance(0.5f) ? 1.0f : -1.0f;
        Vector3 base = Vector3Add(s.pos, Vector3Scale(s.right, side * (armco + 9.0f)));
        Vector3 toRoad = Vector3Scale(s.right, -side);
        for (int m = 0; m < 9; ++m) {
            Vector3 p = Vector3Add(Vector3Add(base, Vector3Scale(s.tan, rng.Range(-18.0f, 18.0f))), Vector3Scale(toRoad, -rng.Range(0.0f, 10.0f)));
            if (!c.clear(p.x, p.z, 1.8f, 16.0f)) continue;
            p.y = Height(p.x, p.z);
            float pick = rng.F();
            if (pick < 0.35f) {
                static const Color tents[] = {Rgb(230, 80, 40), Rgb(40, 120, 200), Rgb(70, 150, 70), Rgb(240, 200, 40)};
                c.P(p).Cone(p, Vector3Add(p, {0, 1.6f, 0}), 1.5f, 4, tents[rng.Int(0, 3)], tents[rng.Int(0, 3)]);
                AddObstacle(p.x, p.z, 1.3f, 1.6f, ObsKind::Wood);
            } else if (pick < 0.55f) {
                c.Car(p, rng.Range(0.0f, kTwoPi), 2);
            } else {
                c.Person(p, toRoad, 0.4f, true);
            }
        }
    }
    // ---- start lights on the gantry, the grid slots and a pit lane with cars in it
    {
        const TrackSample& s = Sample(0);
        float yaw = c.yawAt(0);
        Matrix xf = c.At(s.pos, yaw);
        MeshBuilder& mb = c.P(s.pos);
        mb.Box({0, 6.0f, -0.4f}, {1.6f, 0.35f, 0.12f}, Rgb(20, 20, 22), &xf);
        for (int k = 0; k < 5; ++k) c.G(s.pos).Box({-1.2f + k * 0.6f, 6.0f, -0.53f}, {0.14f, 0.14f, 0.01f}, Rgb(255, 40, 30), &xf);
        for (int g = 1; g <= 8; ++g) {
            const TrackSample& gs = Sample(-g * (int)(8.0f / SampleSpacing()));
            float side = (g & 1) ? 1.0f : -1.0f;
            Vector3 p = Vector3Add(gs.pos, Vector3Scale(gs.right, side * rhw * 0.45f));
            p.y = gs.pos.y + 0.035f;
            Matrix gx = c.At(p, std::atan2(gs.tan.x, gs.tan.z));
            c.P(p).Box({0, 0, 0}, {1.0f, 0.008f, 0.08f}, Rgb(236, 236, 232), &gx);
            c.P(p).Box({side * 0.95f, 0, -0.6f}, {0.08f, 0.008f, 0.6f}, Rgb(236, 236, 232), &gx);
        }
        // pit lane asphalt between the pit wall and the garages, with team cars at their boxes
        const TrackSample& ps = Sample(12);
        for (int i = -10; i <= 34; ++i) c.Strip(c.P(ps.pos), i, i + 1, -1.0f, rhw + 2.9f, rhw + 8.9f, 0.03f, Rgb(58, 60, 64), Rgb(62, 64, 68), 4);
        static const Color team[] = {Rgb(200, 30, 30), Rgb(30, 70, 170), Rgb(240, 200, 30), Rgb(30, 140, 70), Rgb(240, 240, 240)};
        for (int k = -4; k <= 4; k += 2) {
            Vector3 p = Vector3Add(Vector3Add(ps.pos, Vector3Scale(ps.right, -(rhw + 6.5f))), Vector3Scale(ps.tan, k * 5.4f));
            if (Blocked(p.x, p.z, 1.0f)) continue;
            p.y = Height(p.x, p.z);
            Matrix px = c.At(p, std::atan2(ps.right.x, ps.right.z));
            ParkedCar(c.P(p), px, team[(k + 4) / 2 % 5], 1);
            for (int m = -1; m <= 1; ++m) {
                Vector3 q = Vector3Add(p, Vector3Scale(ps.right, m * 1.3f));
                AddObstacle(q.x, q.z, 0.95f, 1.5f, ObsKind::Car);
            }
            if (rng.Chance(0.7f)) c.Person(Vector3Add(p, Vector3Scale(ps.tan, 2.2f)), ps.right, 0.8f, false);
        }
    }
}

// ================================================================================================= DRIFT PARK
void World::BuildDriftDetail(Rng& rng, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                             std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region) {
    DetailCtx c{*this, rng, props, foliage, glow, region, roadHalfWidth, (int)track.size()};
    const float rhw = roadHalfWidth;
    const int n = c.n;
    // ---- clipping zones: painted outer zone lines along the walls on the corners, cones at the inside points
    for (int i = 0; i < n; ++i) {
        const TrackSample& s = Sample(i);
        if (std::fabs(s.curv) < 1.0f / 60.0f) continue;
        float out = s.curv < 0 ? 1.0f : -1.0f;
        c.Strip(c.P(s.pos), i, i + 1, out, rhw - 1.7f, rhw - 1.5f, 0.03f, Rgb(236, 236, 230), Rgb(236, 236, 230));
        if (i % 6 == 0) {
            Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, -out * (rhw - 0.9f)));
            p.y = s.pos.y + 0.03f;
            Matrix xf = c.At(p, c.yawAt(i));
            c.P(p).Box({0, 0, 0}, {0.5f, 0.01f, 0.5f}, ((i / 6) & 1) ? Rgb(200, 40, 36) : Rgb(236, 236, 230), &xf);
        }
        if (i % 9 == 0) {
            // a cone just off the inside edge (visual only: hitting it would end the slide)
            Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, -out * (rhw + 0.6f)));
            p.y = Height(p.x, p.z);
            c.P(p).Box(Vector3Add(p, {0, 0.02f, 0}), {0.22f, 0.02f, 0.22f}, Rgb(30, 30, 30));
            c.P(p).Cone(Vector3Add(p, {0, 0.04f, 0}), Vector3Add(p, {0, 0.75f, 0}), 0.17f, 8, Rgb(250, 110, 20), Rgb(250, 110, 20));
            c.P(p).Cylinder(Vector3Add(p, {0, 0.36f, 0}), Vector3Add(p, {0, 0.46f, 0}), 0.1f, 0.085f, 8, Rgb(240, 240, 240), false, false);
        }
    }
    // ---- tyre stacks behind the walls on the outside of the corners, sponsor boards along the walls
    for (int i = 0; i < n; i += 7) {
        const TrackSample& s = Sample(i);
        float out = s.curv < 0 ? 1.0f : -1.0f;
        if (std::fabs(s.curv) > 1.0f / 70.0f) {
            Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, out * (rhw + 2.8f)));
            if (!c.clear(p.x, p.z, 0.6f, 1.8f)) continue;
            p.y = Height(p.x, p.z);
            int h = rng.Int(3, 5);
            for (int k = 0; k < h; ++k)
                c.P(p).Cylinder(Vector3Add(p, {0, k * 0.26f, 0}), Vector3Add(p, {0, k * 0.26f + 0.25f, 0}), 0.36f, 0.36f, 10,
                                k % 2 ? Rgb(22, 22, 24) : Rgb(32, 32, 34), true, true);
            AddObstacle(p.x, p.z, 0.4f, h * 0.26f, ObsKind::Hay);
        } else if (i % 21 == 0) {
            Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, out * (rhw + 1.42f)));
            p.y = Height(p.x, p.z);
            Matrix xf = c.At(p, c.yawAt(i));
            static const Color boards[] = {Rgb(220, 40, 40), Rgb(30, 30, 34), Rgb(250, 190, 30), Rgb(40, 110, 200)};
            Color bc = boards[rng.Int(0, 3)];
            c.P(p).Box({0, 1.25f, 0}, {0.03f, 0.35f, 2.8f}, bc, &xf);
            c.P(p).Box({out * 0.035f, 1.25f, 0}, {0.005f, 0.15f, 1.8f}, Rgb(250, 250, 250), &xf);
        }
    }
    // ---- warehouses with roller doors, pallets and oil drums, bollards
    for (int k = 0; k < 90; ++k) {
        // close enough to the course to be seen from it, facing it
        const TrackSample& ws = Sample(rng.Int(0, n - 1));
        float hw = rng.Range(14.0f, 24.0f), hd = rng.Range(10.0f, 18.0f);
        float wside = rng.Chance(0.5f) ? 1.0f : -1.0f;
        Vector3 wc = Vector3Add(ws.pos, Vector3Scale(ws.right, wside * (rhw + 22.0f + hd + rng.Range(0.0f, 30.0f))));
        float x = wc.x, z = wc.z;
        float yaw = std::atan2(-wside * ws.right.x, -wside * ws.right.z);
        bool ok = true;
        for (int a = -1; a <= 1 && ok; ++a)
            for (int b = -1; b <= 1 && ok; ++b) {
                Vector3 q = Xf({a * (hw + 2.0f), 0, b * (hd + 2.0f)}, c.At({x, 0, z}, yaw));
                if (!c.clear(q.x, q.z, 0.5f, 18.0f)) ok = false;
            }
        if (!ok) continue;
        float y = Height(x, z) - 0.3f;
        Matrix xf = c.At({x, y, z}, yaw);
        MeshBuilder& mb = c.P({x, y, z});
        float H = rng.Range(8.0f, 12.0f);
        Color wall = rng.Chance(0.5f) ? Rgb(160, 164, 170) : Rgb(120, 134, 150);
        mb.Box({0, H * 0.5f, 0}, {hw, H * 0.5f, hd}, wall, &xf);
        for (float u = -hw + 0.6f; u < hw; u += 1.2f) {  // corrugated ribs on the long faces
            mb.Box({u, H * 0.5f, hd + 0.04f}, {0.08f, H * 0.5f - 0.2f, 0.04f}, ColorScale(wall, 0.86f), &xf);
            mb.Box({u, H * 0.5f, -hd - 0.04f}, {0.08f, H * 0.5f - 0.2f, 0.04f}, ColorScale(wall, 0.86f), &xf);
        }
        Vector3 rc[8] = {{-hw - 0.4f, H, -hd - 0.4f}, {hw + 0.4f, H, -hd - 0.4f}, {hw + 0.4f, H, hd + 0.4f}, {-hw - 0.4f, H, hd + 0.4f},
                         {-hw - 0.4f, H + 0.3f, -hd - 0.4f}, {hw + 0.4f, H + 0.3f, -hd - 0.4f}, {hw + 0.4f, H + 0.3f, hd + 0.4f}, {-hw - 0.4f, H + 0.3f, hd + 0.4f}};
        HexaXf(mb, rc, xf, Rgb(90, 92, 98));
        int doors = (int)(hw / 6.0f);
        for (int d = 0; d < doors; ++d) {
            float u = -hw + (2 * hw) * (d + 0.5f) / doors;
            mb.Box({u, 2.6f, hd + 0.1f}, {2.2f, 2.6f, 0.05f}, Rgb(196, 198, 200), &xf);
            for (float yy = 0.3f; yy < 5.2f; yy += 0.35f) mb.Box({u, yy, hd + 0.16f}, {2.15f, 0.02f, 0.01f}, Rgb(150, 152, 156), &xf);
            mb.Box({u, 5.5f, hd + 0.12f}, {2.4f, 0.25f, 0.06f}, Rgb(240, 180, 30), &xf);
            (theme->dusk || theme->night ? c.G({x, y, z}) : mb).Box({u, 6.2f, hd + 0.3f}, {0.3f, 0.1f, 0.2f}, Rgb(255, 230, 180), &xf);
        }
        // apron clutter in front of the doors
        for (int m = 0; m < 6; ++m) {
            Vector3 q = Xf({rng.Range(-hw, hw), 0, hd + rng.Range(3.0f, 9.0f)}, xf);
            if (!c.clear(q.x, q.z, 1.2f, 6.0f)) continue;
            q.y = Height(q.x, q.z);
            MeshBuilder& qb = c.P(q);
            if (rng.Chance(0.5f)) {
                int stack = rng.Int(1, 4);
                for (int s = 0; s < stack; ++s) {
                    qb.Box(Vector3Add(q, {0, 0.07f + s * 0.7f, 0}), {0.6f, 0.07f, 0.5f}, Rgb(150, 116, 74));
                    qb.Box(Vector3Add(q, {0, 0.42f + s * 0.7f, 0}), {0.55f, 0.28f, 0.45f}, rng.Chance(0.5f) ? Rgb(200, 180, 140) : Rgb(80, 110, 160));
                }
                AddObstacle(q.x, q.z, 0.75f, stack * 0.7f, ObsKind::Wood);
            } else {
                static const Color drums[] = {Rgb(40, 90, 170), Rgb(200, 50, 40), Rgb(40, 130, 70)};
                Color dc = drums[rng.Int(0, 2)];
                for (int a = 0; a < 3; ++a) {
                    Vector3 dpos = Vector3Add(q, {(a - 1) * 0.62f, 0, rng.Range(-0.1f, 0.1f)});
                    qb.Cylinder(dpos, Vector3Add(dpos, {0, 0.88f, 0}), 0.29f, 0.29f, 10, dc, false, true);
                    qb.Cylinder(Vector3Add(dpos, {0, 0.3f, 0}), Vector3Add(dpos, {0, 0.33f, 0}), 0.3f, 0.3f, 10, ColorScale(dc, 0.7f), false, false);
                }
                AddObstacle(q.x, q.z, 0.95f, 0.9f, ObsKind::Metal);
            }
        }
        for (int a = -1; a <= 1; a += 2)
            for (int b = -1; b <= 1; b += 2) {
                (void)a;
                (void)b;
            }
        {
            Vector3 ax{std::cos(yaw), 0, -std::sin(yaw)}, az{std::sin(yaw), 0, std::cos(yaw)};
            for (int side = 0; side < 4; ++side) {
                bool alongX = side < 2;
                float l = alongX ? hw : hd, off = alongX ? hd : hw, sg = (side % 2) ? -1.0f : 1.0f;
                int cnt = std::max(1, (int)std::ceil(2.0f * l / 2.2f));
                for (int m = 0; m <= cnt; ++m) {
                    float u = -l + 2.0f * l * m / cnt;
                    Vector3 p = alongX ? Vector3Add(Vector3Add({x, 0, z}, Vector3Scale(ax, u)), Vector3Scale(az, sg * (off - 0.65f)))
                                       : Vector3Add(Vector3Add({x, 0, z}, Vector3Scale(az, u)), Vector3Scale(ax, sg * (off - 0.65f)));
                    AddObstacle(p.x, p.z, 1.3f, H, ObsKind::Metal);
                }
            }
        }
    }
    // ---- judges' tower and a small grandstand by the start, with spectators
    {
        const TrackSample& s = Sample(6);
        for (int side = -1; side <= 1; side += 2) {
            Vector3 b = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + 9.0f)));
            if (!c.clear(b.x, b.z, 3.0f, 5.0f)) continue;
            b.y = Height(b.x, b.z);
            Vector3 toRoad = Vector3Scale(s.right, (float)-side);
            float fy = std::atan2(toRoad.x, toRoad.z);
            Matrix xf = c.At(b, fy);
            MeshBuilder& mb = c.P(b);
            if (side < 0) {
                for (int a = -1; a <= 1; a += 2)
                    for (int d = -1; d <= 1; d += 2) mb.Box({a * 1.6f, 2.5f, d * 1.6f}, {0.12f, 2.5f, 0.12f}, Rgb(80, 82, 88), &xf);
                mb.Box({0, 6.2f, 0}, {2.2f, 1.2f, 2.2f}, Rgb(230, 230, 234), &xf);
                (theme->dusk || theme->night ? c.G(b) : mb).Box({0, 6.4f, 2.22f}, {1.9f, 0.6f, 0.02f}, Rgb(150, 190, 220), &xf);
                mb.Box({0, 7.5f, 0}, {2.5f, 0.1f, 2.5f}, Rgb(200, 40, 36), &xf);
                AddObstacle(b.x, b.z, 2.6f, 7.5f, ObsKind::Metal);
            } else {
                for (int r = 0; r < 5; ++r) {
                    mb.Box({0, 0.35f + r * 0.45f, -r * 0.8f}, {9.0f, 0.35f + r * 0.45f, 0.4f}, Rgb(150, 152, 158), &xf);
                    for (int k = 0; k < 16; ++k) {
                        if (!rng.Chance(0.7f)) continue;
                        static const Color shirts[] = {Rgb(220, 40, 40), Rgb(250, 250, 250), Rgb(30, 80, 200), Rgb(250, 200, 30), Rgb(30, 30, 34)};
                        mb.Box({-8.4f + k * 1.1f, 1.1f + r * 0.9f, -r * 0.8f}, {0.2f, 0.3f, 0.2f}, shirts[rng.Int(0, 4)], &xf);
                    }
                }
                for (int k = -1; k <= 1; ++k) {
                    Vector3 q = Xf({k * 7.0f, 0, -1.6f}, xf);
                    AddObstacle(q.x, q.z, 2.6f, 2.5f, ObsKind::Metal);
                }
            }
        }
    }
}

// ================================================================================================= RALLY
void World::BuildRallyDetail(Rng& rng, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                             std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region) {
    DetailCtx c{*this, rng, props, foliage, glow, region, roadHalfWidth, (int)track.size()};
    const float rhw = roadHalfWidth;
    const int n = c.n;
    const Theme& t = *theme;
    // ---- warning signs before the corners: a red-bordered triangle with a bend arrow on a post
    for (int i = 0; i < n; ++i) {
        const TrackSample& s = Sample(i);
        if (std::fabs(s.curv) < 1.0f / 40.0f || std::fabs(Sample(i - 12).curv) > 1.0f / 120.0f) continue;
        int j = i - (int)(70.0f / SampleSpacing());
        const TrackSample& b0 = Sample(j);
        float side = -1.0f;  // right-hand verge
        Vector3 b = Vector3Add(b0.pos, Vector3Scale(b0.right, side * (rhw + 2.2f)));
        if (!c.clear(b.x, b.z, 0.3f, 1.6f)) { i += 20; continue; }
        b.y = Height(b.x, b.z);
        float fy = std::atan2(-b0.tan.x, -b0.tan.z);  // faces the oncoming car
        Matrix xf = c.At(b, fy);
        MeshBuilder& mb = c.P(b);
        mb.Cylinder(b, Vector3Add(b, {0, 2.3f, 0}), 0.04f, 0.04f, 5, Rgb(140, 140, 146), false, true);
        Vector3 tri[3] = {Xf({-0.48f, 1.9f, 0.06f}, xf), Xf({0.48f, 1.9f, 0.06f}, xf), Xf({0, 2.73f, 0.06f}, xf)};
        Vector3 behind = Xf({0, 2.2f, -1.0f}, xf);
        mb.TriOut(tri[0], tri[1], tri[2], behind, Rgb(200, 30, 30));
        Vector3 in3[3] = {Xf({-0.34f, 1.98f, 0.075f}, xf), Xf({0.34f, 1.98f, 0.075f}, xf), Xf({0, 2.57f, 0.075f}, xf)};
        mb.TriOut(in3[0], in3[1], in3[2], behind, Rgb(244, 244, 240));
        float dir = s.curv < 0 ? 1.0f : -1.0f;  // which way the bend goes, as seen on the sign
        mb.Box({0, 2.12f, 0.08f}, {0.03f, 0.12f, 0.01f}, Rgb(20, 20, 20), &xf);
        mb.Box({dir * 0.06f, 2.26f, 0.08f}, {0.08f, 0.03f, 0.01f}, Rgb(20, 20, 20), &xf);
        mb.TriOut(Xf({dir * 0.13f, 2.33f, 0.085f}, xf), Xf({dir * 0.13f, 2.19f, 0.085f}, xf), Xf({dir * 0.22f, 2.26f, 0.085f}, xf), behind, Rgb(20, 20, 20));
        mb.QuadOut(Xf({-0.48f, 1.9f, 0.05f}, xf), Xf({0.48f, 1.9f, 0.05f}, xf), Xf({0, 2.73f, 0.05f}, xf), Xf({0, 2.73f, 0.05f}, xf),
                   Xf({0, 2.2f, 1.0f}, xf), Rgb(150, 150, 156));  // back of the plate
        AddObstacle(b.x, b.z, 0.15f, 2.3f, ObsKind::Metal);
        i += 20;
    }
    // ---- kilometre posts every 500 m: white post, coloured cap, black band
    for (float d = 250.0f; d < TrackLength() - 50.0f; d += 500.0f) {
        int i = (int)(d / SampleSpacing());
        const TrackSample& s = Sample(i);
        Vector3 b = Vector3Add(s.pos, Vector3Scale(s.right, rhw + 1.6f));
        if (!c.clear(b.x, b.z, 0.2f, 1.2f)) continue;
        b.y = Height(b.x, b.z);
        MeshBuilder& mb = c.P(b);
        Matrix xf = c.At(b, c.yawAt(i));
        mb.Box({0, 0.5f, 0}, {0.1f, 0.5f, 0.08f}, Rgb(236, 236, 230), &xf);
        mb.Box({0, 1.02f, 0}, {0.11f, 0.06f, 0.09f}, Rgb(200, 40, 30), &xf);
        mb.Box({0, 0.75f, 0}, {0.105f, 0.04f, 0.085f}, Rgb(20, 20, 20), &xf);
        AddObstacle(b.x, b.z, 0.15f, 1.0f, ObsKind::Wood);
    }
    // ---- spectator camps behind the crowds: parked cars, tents and gazebos
    {
        std::vector<Vector3> spots = spectators;
        for (size_t k = 0; k < spots.size(); k += 2) {
            Vector3 sp = spots[k];
            int idx = FindNearest(sp, 0, -1);
            const TrackSample& s = Sample(idx);
            float side = Vector3DotProduct(Vector3Subtract(sp, s.pos), s.right) > 0 ? 1.0f : -1.0f;
            Vector3 base = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + 22.0f)));
            for (int m = 0; m < 6; ++m) {
                Vector3 p = Vector3Add(Vector3Add(base, Vector3Scale(s.tan, rng.Range(-22.0f, 22.0f))), Vector3Scale(s.right, side * rng.Range(0.0f, 14.0f)));
                if (!c.clear(p.x, p.z, 2.4f, 14.0f)) continue;
                p.y = Height(p.x, p.z);
                float pick = rng.F();
                if (pick < 0.45f) {
                    c.Car(p, std::atan2(s.tan.x, s.tan.z) + rng.Range(-0.5f, 0.5f) + (rng.Chance(0.5f) ? kPi : 0.0f));
                } else if (pick < 0.75f) {
                    static const Color tents[] = {Rgb(230, 80, 40), Rgb(40, 120, 200), Rgb(70, 150, 70), Rgb(240, 200, 40), Rgb(200, 200, 200)};
                    Color tc = tents[rng.Int(0, 4)];
                    c.P(p).Cone(p, Vector3Add(p, {0, 1.5f, 0}), 1.4f, 4, tc, ColorScale(tc, 1.15f));
                    AddObstacle(p.x, p.z, 1.2f, 1.5f, ObsKind::Wood);
                } else {
                    // gazebo: four poles, a pitched canopy in a team colour, a table underneath
                    static const Color cans[] = {Rgb(220, 30, 40), Rgb(30, 70, 170), Rgb(250, 250, 250), Rgb(30, 30, 34)};
                    Color cc = cans[rng.Int(0, 3)];
                    float yaw = rng.Range(0.0f, kPi);
                    Matrix xf = c.At(p, yaw);
                    MeshBuilder& mb = c.P(p);
                    for (int a = -1; a <= 1; a += 2)
                        for (int b = -1; b <= 1; b += 2) mb.Box({a * 1.4f, 1.05f, b * 1.4f}, {0.03f, 1.05f, 0.03f}, Rgb(180, 180, 186), &xf);
                    Vector3 cp[4] = {Xf({-1.5f, 2.1f, -1.5f}, xf), Xf({1.5f, 2.1f, -1.5f}, xf), Xf({1.5f, 2.1f, 1.5f}, xf), Xf({-1.5f, 2.1f, 1.5f}, xf)};
                    Vector3 apex = Xf({0, 2.8f, 0}, xf);
                    for (int e = 0; e < 4; ++e) mb.TriOut(cp[e], cp[(e + 1) % 4], apex, Xf({0, 1.0f, 0}, xf), cc);
                    for (int e = 0; e < 4; ++e) mb.TriOut(cp[e], cp[(e + 1) % 4], apex, Xf({0, 5.0f, 0}, xf), ColorScale(cc, 0.6f));
                    mb.Box({0, 0.72f, 0}, {0.6f, 0.03f, 0.4f}, Rgb(220, 220, 220), &xf);
                    AddObstacle(p.x, p.z, 1.6f, 2.1f, ObsKind::Metal);
                    if (rng.Chance(0.7f)) c.Person(Xf({0.5f, 0, 0.6f}, xf), Vector3Scale(s.right, -side), 0.8f, true);
                }
            }
        }
    }
    // ---- timber piles by the forest roads, round hay bales in the open fields
    if (!t.desert && !t.snowyTrees) {
        for (int k = 0; k < 14; ++k) {
            int i = rng.Int(0, n - 1);
            const TrackSample& s = Sample(i);
            float side = rng.Chance(0.5f) ? 1.0f : -1.0f;
            Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + rng.Range(5.0f, 9.0f))));
            if (!c.clear(p.x, p.z, 3.2f, 3.5f)) continue;
            p.y = Height(p.x, p.z);
            Matrix xf = c.At(p, c.yawAt(i));
            MeshBuilder& mb = c.P(p);
            Color bark = Rgb(110, 84, 60), cut = Rgb(214, 182, 130);
            for (int row = 0; row < 3; ++row)
                for (int l = 0; l < 5 - row; ++l) {
                    float x = (l - (4 - row) * 0.5f) * 0.52f;
                    float y = 0.26f + row * 0.45f;
                    Vector3 a = Xf({x, y, -3.0f}, xf), b = Xf({x, y, 3.0f}, xf);
                    mb.Cylinder(a, b, 0.25f, 0.25f, 7, bark, false, false);
                    mb.Cylinder(Vector3Add(a, Vector3Scale(Vector3Normalize(Vector3Subtract(a, b)), 0.0f)), Vector3Add(a, Vector3Scale(Vector3Normalize(Vector3Subtract(a, b)), 0.01f)),
                                0.24f, 0.24f, 7, cut, true, false);
                    mb.Cylinder(Vector3Add(b, Vector3Scale(Vector3Normalize(Vector3Subtract(b, a)), 0.0f)), Vector3Add(b, Vector3Scale(Vector3Normalize(Vector3Subtract(b, a)), 0.01f)),
                                0.24f, 0.24f, 7, cut, true, false);
                }
            for (int m = -1; m <= 1; ++m) {
                Vector3 q = Xf({0, 0, m * 2.4f}, xf);
                AddObstacle(q.x, q.z, 1.4f, 1.4f, ObsKind::Wood);
            }
        }
        for (int k = 0; k < 40; ++k) {
            float x = rng.Range(-half + 40.0f, half - 40.0f), z = rng.Range(-half + 40.0f, half - 40.0f);
            float d = roadD(x, z);
            if (d < rhw + 18.0f || d > 160.0f || !c.clear(x, z, 1.0f, 18.0f)) continue;
            Vector3 nrm = Normal(x, z);
            if (nrm.y < 0.96f) continue;
            int cnt = rng.Int(2, 5);
            for (int m = 0; m < cnt; ++m) {
                float bx = x + rng.Range(-8.0f, 8.0f), bz = z + rng.Range(-8.0f, 8.0f);
                if (!c.clear(bx, bz, 0.9f, 16.0f)) continue;
                float by = Height(bx, bz);
                float yaw = rng.Range(0.0f, kPi);
                Vector3 ax{std::cos(yaw), 0, -std::sin(yaw)};
                Vector3 a = Vector3Add({bx, by + 0.7f, bz}, Vector3Scale(ax, -0.6f)), b = Vector3Add({bx, by + 0.7f, bz}, Vector3Scale(ax, 0.6f));
                bool wrapped = rng.Chance(0.4f);
                c.P({bx, by, bz}).Cylinder(a, b, 0.72f, 0.72f, 12, wrapped ? Rgb(236, 236, 232) : Rgb(196, 170, 100), true, true);
                AddObstacle(bx, bz, 0.8f, 1.4f, ObsKind::Hay);
            }
        }
    }
    // ---- post-and-rail fences along stretches of the open verges
    {
        int runs = 0;
        for (int i = 10; i < n - 60 && runs < 10; i += 37) {
            if (!rng.Chance(0.45f)) continue;
            float side = rng.Chance(0.5f) ? 1.0f : -1.0f;
            int len = rng.Int(20, 45);
            bool any = false;
            Vector3 prev{};
            bool hasPrev = false;
            Color wood = t.snowyTrees ? Rgb(96, 80, 66) : (t.desert ? Rgb(150, 120, 90) : Rgb(120, 96, 70));
            for (int j = i; j < i + len; j += 2) {
                const TrackSample& s = Sample(j);
                Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + 7.5f)));
                if (!c.clear(p.x, p.z, 0.2f, 6.5f)) { hasPrev = false; continue; }
                p.y = Height(p.x, p.z);
                MeshBuilder& mb = c.P(p);
                mb.Box(Vector3Add(p, {0, 0.6f, 0}), {0.07f, 0.6f, 0.07f}, wood);
                if (t.snowyTrees) mb.Box(Vector3Add(p, {0, 1.22f, 0}), {0.09f, 0.04f, 0.09f}, Rgb(240, 242, 248));
                if (hasPrev && Vector3Distance(prev, p) < 6.0f) {
                    for (float y : {0.55f, 1.0f}) mb.Cylinder(Vector3Add(prev, {0, y, 0}), Vector3Add(p, {0, y, 0}), 0.045f, 0.045f, 5, wood, false, false);
                    if (t.snowyTrees) mb.Cylinder(Vector3Add(prev, {0, 1.05f, 0}), Vector3Add(p, {0, 1.05f, 0}), 0.05f, 0.05f, 5, Rgb(240, 242, 248), false, false);
                }
                AddObstacle(p.x, p.z, 0.15f, 1.2f, ObsKind::Wood);
                prev = p;
                hasPrev = true;
                any = true;
            }
            if (any) ++runs;
        }
    }
    // ---- denser ground cover: wildflowers, shrubs and tall grass clumps out to the tree line
    {
        Rng vr(seed * 7u + 5u);
        int count = t.desert ? 1400 : (t.snowyTrees ? 700 : 2600);
        Color flowers[] = {Rgb(240, 220, 60), Rgb(240, 240, 240), Rgb(180, 90, 200), Rgb(230, 80, 60)};
        for (int k = 0; k < count; ++k) {
            int i = vr.Int(0, n - 1);
            const TrackSample& s = Sample(i);
            float side = vr.Chance(0.5f) ? 1.0f : -1.0f;
            float lat = rhw + vr.Range(2.5f, 28.0f);
            Vector3 p = Vector3Add(Vector3Add(s.pos, Vector3Scale(s.right, side * lat)), Vector3Scale(s.tan, vr.Range(-1.5f, 1.5f)));
            if (roadD(p.x, p.z) < rhw + 2.0f || InGarageLot(p.x, p.z, 1.0f)) continue;
            p.y = Height(p.x, p.z);
            MeshBuilder& fb = c.F(p);
            float pick = vr.F();
            if (t.desert) {
                // dry scrub
                Color sc = ColorMix(Rgb(140, 130, 80), Rgb(170, 150, 100), vr.F());
                for (int b = 0; b < 5; ++b) {
                    float a = vr.Range(0.0f, kTwoPi), r = vr.Range(0.2f, 0.5f);
                    Vector3 tip = Vector3Add(p, {std::cos(a) * r, vr.Range(0.3f, 0.6f), std::sin(a) * r});
                    fb.TriOut(Vector3Add(p, {0.04f, 0, 0}), Vector3Add(p, {-0.04f, 0, 0}), tip, Vector3Add(p, {0, -1, 0}), sc);
                }
            } else if (pick < 0.35f && !t.snowyTrees) {
                // a clump of wildflowers: stalks with coloured heads
                Color fc = flowers[vr.Int(0, 3)];
                for (int b = 0; b < 5; ++b) {
                    Vector3 q = Vector3Add(p, {vr.Range(-0.3f, 0.3f), 0, vr.Range(-0.3f, 0.3f)});
                    float h = vr.Range(0.25f, 0.5f);
                    fb.TriOut(Vector3Add(q, {0.015f, 0, 0}), Vector3Add(q, {-0.015f, 0, 0}), Vector3Add(q, {0, h, 0}), Vector3Add(q, {0, 0, 1}), t.leafA);
                    // the head: five petals splayed round a darker centre, tilted a little towards the light
                    Vector3 hc = Vector3Add(q, {0, h, 0});
                    float rot = vr.Range(0.0f, kTwoPi), tilt = vr.Range(-0.25f, 0.25f);
                    Vector3 up = Vector3Normalize({tilt, 1.0f, tilt * 0.5f});
                    Color pc = ColorScale(fc, vr.Range(0.9f, 1.05f));
                    for (int pt = 0; pt < 5; ++pt) {
                        float a0 = rot + pt * kTwoPi / 5.0f;
                        Vector3 d0{std::cos(a0 - 0.32f), 0, std::sin(a0 - 0.32f)}, d1{std::cos(a0 + 0.32f), 0, std::sin(a0 + 0.32f)};
                        Vector3 dm{std::cos(a0), 0.25f, std::sin(a0)};
                        Vector3 e0 = Vector3Add(hc, Vector3Scale(d0, 0.035f)), e1 = Vector3Add(hc, Vector3Scale(d1, 0.035f));
                        Vector3 tipP = Vector3Add(hc, Vector3Scale(dm, 0.06f));
                        fb.TriN(hc, e0, tipP, up, up, up, ColorScale(pc, 0.8f), pc, pc);
                        fb.TriN(hc, tipP, e1, up, up, up, ColorScale(pc, 0.8f), pc, pc);
                    }
                    Color cc = fc.r > 200 && fc.g > 200 ? Rgb(230, 180, 40) : Rgb(90, 70, 30);
                    fb.TriN(Vector3Add(hc, {0.012f, 0.008f, 0}), Vector3Add(hc, {-0.008f, 0.008f, 0.01f}), Vector3Add(hc, {-0.008f, 0.008f, -0.01f}),
                            up, up, up, cc, cc, cc);
                }
            } else if (pick < 0.75f) {
                // tall grass clump that leans in the wind (vertex alpha below 1 marks the swaying tips)
                Color gc = ColorMix(t.grassA, t.leafB, vr.F() * 0.5f);
                Color tip = ColorMix(gc, Rgb(210, 200, 140), t.snowyTrees ? 0.6f : 0.35f);
                tip.a = 120;
                for (int b = 0; b < 7; ++b) {
                    float a = vr.Range(0.0f, kTwoPi), r = vr.Range(0.05f, 0.25f), h = vr.Range(0.45f, 0.95f);
                    Vector3 base = Vector3Add(p, {std::cos(a) * r * 0.4f, 0, std::sin(a) * r * 0.4f});
                    Vector3 top = Vector3Add(p, {std::cos(a) * r * 1.6f, h, std::sin(a) * r * 1.6f});
                    Vector3 sideV{-std::sin(a) * 0.035f, 0, std::cos(a) * 0.035f};
                    fb.TriN(Vector3Add(base, sideV), Vector3Subtract(base, sideV), top, {0, 1, 0}, {0, 1, 0}, {0, 1, 0}, gc, gc, tip);
                }
            } else {
                // a low shrub
                fb.LeafCrown(Vector3Add(p, {0, 0.35f, 0}), {vr.Range(0.4f, 0.8f), vr.Range(0.3f, 0.55f), vr.Range(0.4f, 0.8f)}, 4, vr,
                             ColorMix(t.leafA, t.leafB, vr.F()));
            }
        }
    }
}

}  // namespace rally
