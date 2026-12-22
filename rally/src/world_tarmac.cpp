// Dustline Rally - scenery for the tarmac maps: city streets, the race circuit and the drift park.
#include "mesh_builder.hpp"
#include "world.hpp"
#include "signtext.hpp"
#include "facade.hpp"

#include <functional>

namespace rally {

namespace {

}  // namespace

void World::BuildTarmacScenery(Rng& rng, bool meshes, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                               std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region) {
    const Theme& t = *theme;
    const float rhw = roadHalfWidth;
    const int n = (int)track.size();
    const int style = t.roadStyle;
    auto roadD = [&](float x, float z) { return GridSample(roadDist, x, z); };
    auto ground = [&](float x, float z) { return Height(x, z); };
    // keep-out test for anything with a footprint: the road, the garage lot and what is already placed
    auto clear = [&](float x, float z, float r, float roadGap) {
        return roadD(x, z) > rhw + roadGap + r && !InGarageLot(x, z, r + 1.0f) && !Blocked(x, z, r) && !KeptOut(x, z, r) &&
               std::fabs(x) < half - 20.0f && std::fabs(z) < half - 20.0f;
    };
    // a rectangular footprint (rotated) is walled with small solid circles so cars and walkers bump into its sides
    auto wallFootprint = [&](Vector3 c, float yaw, float hw, float hd, float h, ObsKind kind) {
        Vector3 ax{std::cos(yaw), 0, -std::sin(yaw)}, az{std::sin(yaw), 0, std::cos(yaw)};
        const float step = 2.2f, r = 1.3f;
        for (int side = 0; side < 4; ++side) {
            bool alongX = side < 2;
            float len = alongX ? hw : hd;
            float off = alongX ? hd : hw;
            float sg = (side % 2) ? -1.0f : 1.0f;
            int cnt = std::max(1, (int)std::ceil(2.0f * len / step));
            for (int k = 0; k <= cnt; ++k) {
                float u = -len + 2.0f * len * k / cnt;
                Vector3 p = alongX ? Vector3Add(Vector3Add(c, Vector3Scale(ax, u)), Vector3Scale(az, sg * (off - r * 0.5f)))
                                   : Vector3Add(Vector3Add(c, Vector3Scale(az, u)), Vector3Scale(ax, sg * (off - r * 0.5f)));
                AddObstacle(p.x, p.z, r, h, kind);
            }
        }
    };
    // footprint corners all clear of the road?
    auto footprintClear = [&](Vector3 c, float yaw, float hw, float hd, float gap) {
        Vector3 ax{std::cos(yaw), 0, -std::sin(yaw)}, az{std::sin(yaw), 0, std::cos(yaw)};
        for (int i = -1; i <= 1; ++i)
            for (int j = -1; j <= 1; ++j) {
                Vector3 p = Vector3Add(Vector3Add(c, Vector3Scale(ax, i * hw)), Vector3Scale(az, j * hd));
                if (!clear(p.x, p.z, 0.5f, gap)) return false;
            }
        return true;
    };
    auto yawAt = [&](int i) { const TrackSample& s = Sample(i); return std::atan2(s.tan.x, s.tan.z); };

    // --- start / finish gantry with a chequered banner
    {
        const TrackSample& s = track[0];
        float yaw = yawAt(0);
        Vector3 p = s.pos;
        Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(p.x, p.y, p.z));
        MeshBuilder& mb = props[region(p.x, p.z)];
        float w = rhw + 1.4f;
        Color post = style == 2 ? Rgb(230, 230, 234) : Rgb(40, 40, 44);
        mb.Box({w, 3.6f, 0}, {0.35f, 3.8f, 0.35f}, post, &xf);
        mb.Box({-w, 3.6f, 0}, {0.35f, 3.8f, 0.35f}, post, &xf);
        mb.Box({0, 7.2f, 0}, {w + 0.35f, 0.8f, 0.3f}, style == 3 ? Rgb(240, 120, 20) : Rgb(24, 70, 170), &xf);
        int squares = 20;
        for (int k = 0; k < squares; ++k) {
            float x0 = -w + (2 * w) * (k + 0.5f) / squares;
            for (int r = 0; r < 2; ++r) {
                Color c = ((k + r) & 1) ? Rgb(20, 20, 20) : Rgb(240, 240, 240);
                mb.Box({x0, 7.0f + r * 0.36f, -0.32f}, {w / squares, 0.18f, 0.02f}, c, &xf);
                mb.Box({x0, 7.0f + r * 0.36f, 0.32f}, {w / squares, 0.18f, 0.02f}, c, &xf);
            }
        }
        Vector3 pl = Vector3Add(p, Vector3Scale(s.right, w)), pr = Vector3Subtract(p, Vector3Scale(s.right, w));
        AddObstacle(pl.x, pl.z, 0.5f, 7.0f, ObsKind::Metal);
        AddObstacle(pr.x, pr.z, 0.5f, 7.0f, ObsKind::Metal);
    }

    if (style == 1) {
        // the city has its own planner and builder (world_city.cpp)
    } else if (style == 2) {
        // ================= CIRCUIT =================
        // armco barrier around the outside of the run-off, tyre walls where the corners are tight
        float armco = rhw + 11.0f;
        for (int side = -1; side <= 1; side += 2) {
            for (int i = 0; i < n; i += 2) {
                const TrackSample& s = Sample(i);
                const TrackSample& s2 = Sample(i + 2);
                Vector3 a = Vector3Add(s.pos, Vector3Scale(s.right, side * armco));
                Vector3 b = Vector3Add(s2.pos, Vector3Scale(s2.right, side * armco));
                if (roadD(a.x, a.z) < armco - 1.0f || roadD(b.x, b.z) < armco - 1.0f) continue;
                if (i < 30 || i > n - 30) continue;  // start straight: pit wall / grandstand instead
                a.y = ground(a.x, a.z);
                b.y = ground(b.x, b.z);
                Vector3 d = Vector3Subtract(b, a);
                float len = Vector3Length(d);
                if (len < 0.5f) continue;
                float yaw = std::atan2(d.x, d.z);
                Vector3 m = Vector3Lerp(a, b, 0.5f);
                MeshBuilder& mb = props[region(m.x, m.z)];
                Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(m.x, m.y, m.z));
                mb.Box({0, 0.62f, 0}, {0.05f, 0.16f, len * 0.5f + 0.05f}, Rgb(196, 200, 206), &xf);
                if (i % 4 == 0) mb.Box({side * 0.15f, 0.36f, 0}, {0.06f, 0.36f, 0.06f}, Rgb(120, 124, 130), &xf);
                AddObstacle(m.x, m.z, 0.5f, 1.0f, ObsKind::Metal);
                // tyre wall on the outside of fast corners
                const TrackSample& sc = Sample(i);
                bool outside = sc.curv * side < 0;  // curving away from this side
                if (outside && std::fabs(sc.curv) > 1.0f / 90.0f && i % 4 == 0) {
                    Vector3 tw = Vector3Add(sc.pos, Vector3Scale(sc.right, side * (armco - 0.9f)));
                    tw.y = ground(tw.x, tw.z);
                    for (int r = 0; r < 3; ++r) {
                        Color tc = (i / 4 + r) % 2 ? Rgb(24, 24, 26) : Rgb(220, 220, 224);
                        mb.Cylinder(Vector3Add(tw, {0, r * 0.27f, 0}), Vector3Add(tw, {0, r * 0.27f + 0.26f, 0}), 0.36f, 0.36f, 8, tc, true, true);
                    }
                }
            }
        }
        // grandstand along the start straight, the pit building opposite
        {
            for (int side = -1; side <= 1; side += 2) {
                const TrackSample& s = Sample(12);
                float yaw = yawAt(12);
                if (side > 0) {
                    Vector3 c = Vector3Add(s.pos, Vector3Scale(s.right, rhw + 16.0f));
                    if (!footprintClear(c, yaw, 5.0f, 29.0f, 2.0f)) continue;
                    c.y = ground(c.x, c.z) - 0.3f;
                    MeshBuilder& mb = props[region(c.x, c.z)];
                    // local x runs away from the track, z along it
                    Matrix xf = MatrixMultiply(MatrixRotateY(yaw + kPi), MatrixTranslate(c.x, c.y, c.z));
                    const Color conc = Rgb(168, 168, 164), steel = Rgb(74, 78, 84), seat = Rgb(34, 62, 118), seat2 = Rgb(206, 208, 210);
                    const int rows = 9;
                    mb.Box({-4.72f, 1.05f, 0}, {0.10f, 1.05f, 28.4f}, Rgb(226, 227, 226), &xf);   // front parapet and its rail
                    mb.Box({-4.72f, 2.32f, 0}, {0.03f, 0.03f, 28.4f}, steel, &xf);
                    static const Color shirts[] = {Rgb(178, 44, 40), Rgb(226, 226, 222), Rgb(38, 70, 140), Rgb(206, 170, 66), Rgb(40, 42, 46), Rgb(52, 110, 74), Rgb(120, 132, 146)};
                    static const Color skins[] = {Rgb(236, 196, 160), Rgb(198, 150, 110), Rgb(140, 96, 64), Rgb(96, 64, 44)};
                    for (int r = 0; r < rows; ++r) {
                        float top = 1.2f + r * 0.48f, x = -4.1f + r * 0.92f;
                        mb.Box({x, top * 0.5f, 0}, {0.46f, top * 0.5f, 28.4f}, conc, &xf);
                        for (int b = 0; b < 5; ++b) {  // blocks of seats with stairs between them
                            float z0 = -28.0f + b * 11.4f;
                            mb.Box({x + 0.30f, top + 0.40f, z0 + 5.0f}, {0.03f, 0.22f, 4.9f}, (b + r / 3) % 3 ? seat : seat2, &xf);
                            mb.Box({x + 0.12f, top + 0.40f, z0 + 5.0f}, {0.20f, 0.03f, 4.9f}, (b + r / 3) % 3 ? seat : seat2, &xf);
                        }
#if defined(DUSTLINE_LIGHT)
                        const float take = 0.12f;
#else
                        const float take = 0.34f;
#endif
                        for (int k = 0; k < 62; ++k) {
                            if (!rng.Chance(take)) continue;
                            Person pe;
                            pe.pos = Vector3Transform({x - 0.14f, top, -27.6f + k * 0.9f + rng.Range(-0.12f, 0.12f)}, xf);
                            pe.yaw = std::atan2(-s.right.x, -s.right.z) + rng.Range(-0.35f, 0.35f);
                            pe.scale = rng.Range(0.94f, 1.05f);
                            pe.jacket = shirts[rng.Int(0, 6)];
                            pe.skin = skins[rng.Int(0, 3)];
                            pe.hasFlag = rng.Chance(0.05f); pe.camera = rng.Chance(0.1f); pe.flag = shirts[rng.Int(0, 6)];
                            pe.away = {0, 0, 0};
                            people.push_back(pe);
                        }
                    }
                    // back wall with vertical cladding, end walls, a cantilevered roof on raking beams
                    mb.Box({4.75f, 4.4f, 0}, {0.10f, 4.4f, 28.4f}, Rgb(214, 216, 218), &xf);
                    for (int k = -14; k <= 14; ++k) mb.Box({4.88f, 4.4f, k * 2.0f}, {0.03f, 4.4f, 0.05f}, Rgb(176, 179, 183), &xf);
                    for (int e = -1; e <= 1; e += 2) mb.Box({0.2f, 1.6f, e * 28.5f}, {4.6f, 1.6f, 0.08f}, Rgb(214, 216, 218), &xf);
                    for (int k = -4; k <= 4; ++k) {
                        Vector3 foot = Vector3Transform({4.5f, 0, k * 7.0f}, xf), head = Vector3Transform({4.5f, 9.0f, k * 7.0f}, xf), tip = Vector3Transform({-5.6f, 9.7f, k * 7.0f}, xf), low = Vector3Transform({4.5f, 7.2f, k * 7.0f}, xf);
                        mb.Cylinder(foot, head, 0.15f, 0.15f, 8, steel, false, true);
                        mb.Cylinder(head, tip, 0.11f, 0.07f, 6, steel, false, true);
                        mb.Cylinder(low, Vector3Lerp(head, tip, 0.55f), 0.07f, 0.07f, 6, steel, false, true);
                    }
                    Vector3 rf[4] = {Vector3Transform({4.95f, 9.12f, -29.0f}, xf), Vector3Transform({4.95f, 9.12f, 29.0f}, xf), Vector3Transform({-5.9f, 9.85f, 29.0f}, xf), Vector3Transform({-5.9f, 9.85f, -29.0f}, xf)};
                    mb.QuadOut(rf[0], rf[1], rf[2], rf[3], Vector3Transform({0, 0, 0}, xf), Rgb(232, 233, 234));
                    mb.QuadOut(rf[0], rf[1], rf[2], rf[3], Vector3Transform({0, 40, 0}, xf), Rgb(206, 208, 210));
                    mb.Box({-5.9f, 9.70f, 0}, {0.06f, 0.30f, 29.0f}, Rgb(200, 58, 34), &xf);
                    wallFootprint(c, yaw, 5.0f, 29.0f, 9.0f, ObsKind::Metal);
                } else {
                    Vector3 c = Vector3Add(s.pos, Vector3Scale(s.right, -(rhw + 14.0f)));
                    if (!footprintClear(c, yaw, 5.0f, 30.0f, 2.0f)) continue;
                    c.y = ground(c.x, c.z) - 0.3f;
                    MeshBuilder& mb = props[region(c.x, c.z)];
                    Matrix xf = MatrixMultiply(MatrixRotateY(yaw + kPi), MatrixTranslate(c.x, c.y, c.z));
                    mb.Box({-0.2f, 4.0f, 0}, {4.8f, 4.0f, 30.0f}, Rgb(224, 225, 224), &xf);
                    mb.Box({0.2f, 8.2f, 0}, {5.8f, 0.18f, 30.6f}, Rgb(58, 62, 68), &xf);
                    mb.Box({5.94f, 8.2f, 0}, {0.05f, 0.24f, 30.6f}, Rgb(200, 58, 34), &xf);
                    for (int k = -5; k <= 5; ++k) {
                        // open garages at ground level, hospitality windows and a balcony above
                        float z = k * 5.4f;
                        mb.Box({4.62f, 1.55f, z}, {0.02f, 1.55f, 2.2f}, Rgb(26, 28, 31), &xf);
                        mb.Box({4.68f, 3.02f, z}, {0.06f, 0.14f, 2.3f}, Rgb(150, 153, 157), &xf);
                        for (int e = -1; e <= 1; e += 2) mb.Box({4.68f, 1.55f, z + e * 2.26f}, {0.08f, 1.55f, 0.06f}, Rgb(150, 153, 157), &xf);
                        for (int q = 0; q < 6; ++q) mb.Box({4.66f, 2.86f - q * 0.10f, z}, {0.015f, 0.008f, 2.18f}, Rgb(70, 74, 80), &xf);
                        mb.Box({4.62f, 5.75f, z}, {0.02f, 1.05f, 2.45f}, Rgb(34, 44, 54), &xf);
                        for (int q = -1; q <= 1; ++q) mb.Box({4.66f, 5.75f, z + q * 1.6f}, {0.03f, 1.05f, 0.035f}, Rgb(196, 198, 200), &xf);
                        mb.Box({4.66f, 6.84f, z}, {0.05f, 0.05f, 2.5f}, Rgb(196, 198, 200), &xf);
                        Matrix sx = MatrixMultiply(MatrixRotateY(kPi * 0.5f), xf);
                        SignText(mb, sx, std::to_string(k + 6), -z, 3.55f, 4.64f, 0.42f, Rgb(40, 43, 48));
                    }
                    mb.Box({5.2f, 4.15f, 0}, {0.62f, 0.09f, 30.0f}, Rgb(186, 187, 186), &xf);
                    mb.Box({5.78f, 5.2f, 0}, {0.025f, 0.025f, 30.0f}, Rgb(74, 78, 84), &xf);
                    for (int k = -20; k <= 20; ++k) mb.Box({5.78f, 4.7f, k * 1.5f}, {0.015f, 0.5f, 0.015f}, Rgb(74, 78, 84), &xf);
                    // pit wall
                    Vector3 w = Vector3Add(s.pos, Vector3Scale(s.right, -(rhw + 2.5f)));
                    w.y = ground(w.x, w.z);
                    Matrix wx = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(w.x, w.y, w.z));
                    mb.Box({0, 0.55f, 0}, {0.3f, 0.55f, 36.0f}, Rgb(236, 236, 240), &wx);
                    for (int k = -16; k <= 16; ++k) {
                        Vector3 q = Vector3Add(w, Vector3Scale(s.tan, k * 2.2f));
                        if (roadD(q.x, q.z) < rhw + 1.5f) continue;
                        AddObstacle(q.x, q.z, 0.45f, 1.1f, ObsKind::Metal);
                    }
                    wallFootprint(c, yaw, 5.0f, 30.0f, 8.0f, ObsKind::Metal);
                }
            }
        }
        // trackside advertising boards and trees beyond the barriers
        static const Color boards[] = {Rgb(220, 30, 40), Rgb(250, 250, 250), Rgb(20, 70, 170), Rgb(250, 190, 20), Rgb(20, 140, 70)};
        for (int i = 40; i < n - 20; i += 23) {
            const TrackSample& s = Sample(i);
            for (int side = -1; side <= 1; side += 2) {
                Vector3 q = Vector3Add(s.pos, Vector3Scale(s.right, side * (armco + 1.2f)));
                if (roadD(q.x, q.z) < armco) continue;
                q.y = ground(q.x, q.z);
                Matrix bx = MatrixMultiply(MatrixRotateY(yawAt(i)), MatrixTranslate(q.x, q.y, q.z));
                props[region(q.x, q.z)].Box({0, 0.9f, 0}, {0.06f, 0.55f, 3.0f}, boards[(i / 23 + side + 5) % 5], &bx);
            }
        }
        if (meshes) {
            for (int k = 0; k < 620; ++k) {
                float x = rng.Range(-half + 40, half - 40), z = rng.Range(-half + 40, half - 40);
                float d = roadD(x, z);
                if (d < rhw + 24.0f || d > 260.0f || !clear(x, z, 1.5f, 20.0f)) continue;
                float y = ground(x, z);
                MeshBuilder& fb = foliage[region(x, z)];
                float h = rng.Range(6.0f, 11.0f);
                StreetTree(fb, {x, y - 0.1f, z}, h, t, rng);
                AddObstacle(x, z, 0.4f, h, ObsKind::Tree);
            }
        }
    } else {
        // ================= DRIFT PARK =================
        // concrete barriers line the course: the walls you aim the tail at
        for (int side = -1; side <= 1; side += 2) {
            for (int i = 0; i < n; i += 2) {
                const TrackSample& s = Sample(i);
                const TrackSample& s2 = Sample(i + 2);
                float lat = rhw + 1.4f;
                Vector3 a = Vector3Add(s.pos, Vector3Scale(s.right, side * lat));
                Vector3 b = Vector3Add(s2.pos, Vector3Scale(s2.right, side * lat));
                if (roadD(a.x, a.z) < lat - 0.6f || roadD(b.x, b.z) < lat - 0.6f) continue;
                if (i < 8 || i > n - 8) continue;
                a.y = ground(a.x, a.z);
                b.y = ground(b.x, b.z);
                Vector3 d = Vector3Subtract(b, a);
                float len = Vector3Length(d);
                if (len < 0.5f) continue;
                float yaw = std::atan2(d.x, d.z);
                Vector3 m = Vector3Lerp(a, b, 0.5f);
                MeshBuilder& mb = props[region(m.x, m.z)];
                Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(m.x, m.y, m.z));
                bool stripe = (i / 2) % 4 < 2;
                Color c = stripe ? Rgb(206, 204, 198) : Rgb(190, 40, 36);
                mb.Box({0, 0.18f, 0}, {0.36f, 0.18f, len * 0.5f}, c, &xf);
                mb.Box({0, 0.62f, 0}, {0.16f, 0.27f, len * 0.5f}, c, &xf);
                AddObstacle(m.x, m.z, 0.5f, 0.9f, ObsKind::Metal);
            }
        }
        // shipping container stacks, warehouses and dock cranes around the course
        static const Color boxes[] = {Rgb(170, 60, 40), Rgb(40, 90, 150), Rgb(40, 120, 70), Rgb(220, 170, 40), Rgb(130, 132, 136), Rgb(200, 90, 30)};
        for (int k = 0; k < 420; ++k) {
            float x = rng.Range(-380.0f, 380.0f), z = rng.Range(-380.0f, 380.0f);
            float yaw = rng.Chance(0.5f) ? 0.0f : kPi * 0.5f;
            int len = rng.Int(1, 4);
            float hw = 1.25f, hd = 3.05f * len;
            Vector3 c{x, 0, z};
            if (!footprintClear(c, yaw, hw + 1.0f, hd + 1.0f, 6.0f)) continue;
            c.y = ground(x, z) - 0.05f;
            int hgt = rng.Int(1, 4);
            MeshBuilder& mb = props[region(x, z)];
            Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(c.x, c.y, c.z));
            for (int l = 0; l < len; ++l)
                for (int h = 0; h < hgt; ++h) {
                    if (h > 0 && rng.Chance(0.2f)) break;
                    Color col = boxes[rng.Int(0, 5)];
                    float zc = -hd + 3.05f * (2 * l + 1);
                    mb.Box({0, 1.3f + h * 2.6f, zc}, {1.22f, 1.28f, 3.0f}, col, &xf);
                    for (int r = -4; r <= 4; ++r) mb.Box({1.24f, 1.3f + h * 2.6f, zc + r * 0.66f}, {0.03f, 1.15f, 0.08f}, ColorScale(col, 0.75f), &xf);
                    for (int r = -4; r <= 4; ++r) mb.Box({-1.24f, 1.3f + h * 2.6f, zc + r * 0.66f}, {0.03f, 1.15f, 0.08f}, ColorScale(col, 0.75f), &xf);
                }
            wallFootprint(c, yaw, hw, hd, 2.6f * hgt, ObsKind::Metal);
        }
        for (int k = 0; k < 4; ++k) {
            // dock gantry crane: four legs, a beam and a cab, far from the course
            float x = rng.Range(-450.0f, 450.0f), z = rng.Range(-450.0f, 450.0f);
            if (!clear(x, z, 14.0f, 25.0f)) continue;
            float y = ground(x, z);
            float yaw = rng.Range(0.0f, kPi);
            MeshBuilder& mb = props[region(x, z)];
            Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(x, y, z));
            Color yel = Rgb(232, 180, 30);
            for (int a = -1; a <= 1; a += 2)
                for (int b = -1; b <= 1; b += 2) mb.Box({a * 9.0f, 18.0f, b * 6.0f}, {0.5f, 18.0f, 0.5f}, yel, &xf);
            mb.Box({0, 36.0f, 0}, {1.0f, 1.2f, 30.0f}, yel, &xf);
            mb.Box({0, 31.0f, 4.0f}, {9.5f, 0.6f, 0.6f}, yel, &xf);
            mb.Box({0, 31.0f, -4.0f}, {9.5f, 0.6f, 0.6f}, yel, &xf);
            mb.Box({0, 34.0f, 10.0f}, {2.0f, 1.5f, 2.0f}, Rgb(240, 240, 240), &xf);
            for (int a = -1; a <= 1; a += 2)
                for (int b = -1; b <= 1; b += 2) {
                    Vector3 p = Vector3Transform({a * 9.0f, 0, b * 6.0f}, xf);
                    AddObstacle(p.x, p.z, 0.8f, 30.0f, ObsKind::Metal);
                }
            glow[region(x, z)].Box({0, 37.4f, 30.0f}, {0.3f, 0.3f, 0.3f}, Rgb(255, 50, 40), &xf);
        }
        // flood light towers lighting the course
        for (int i = 20; i < n; i += 60) {
            const TrackSample& s = Sample(i);
            float side = (i / 60) % 2 ? 1.0f : -1.0f;
            Vector3 b = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + 6.0f)));
            if (!clear(b.x, b.z, 0.6f, 4.0f)) continue;
            b.y = ground(b.x, b.z);
            float yaw = std::atan2(-side * s.right.x, -side * s.right.z);
            Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(b.x, b.y, b.z));
            props[region(b.x, b.z)].Box({0, 8.0f, 0}, {0.2f, 8.0f, 0.2f}, Rgb(90, 92, 98), &xf);
            props[region(b.x, b.z)].Box({0, 16.2f, 0.3f}, {1.6f, 0.7f, 0.2f}, Rgb(60, 62, 66), &xf);
            glow[region(b.x, b.z)].Box({0, 16.2f, 0.52f}, {1.45f, 0.55f, 0.03f}, Rgb(255, 246, 220), &xf);
            AddObstacle(b.x, b.z, 0.35f, 16.0f, ObsKind::Metal);
        }
    }
    if (style == 2) BuildCircuitDetail(rng, props, foliage, glow, region);
    if (style == 3) BuildDriftDetail(rng, props, foliage, glow, region);
}

}  // namespace rally
