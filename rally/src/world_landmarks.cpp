// Dustline Rally - the buildings and landmarks of the designed maps (maps.hpp): villages laid out along the
// roads, farms, churches, mills, lifts, masts and the rest. Everything is built in a local frame (x across,
// z along `yaw`, y up from the lowest corner of its footprint) and recorded as a footprint for the map sheet.
#include <cmath>

#include "mesh_builder.hpp"
#include "world.hpp"

namespace rally {

namespace {

struct Palette {
    Color wall[5], roof[3], trim, base, wood, glass;
};

// house colours by the look of the stage
Palette PaletteFor(const Theme& t) {
    Palette p{};
    if (t.desert) {
        p = {{Rgb(206, 170, 128), Rgb(196, 150, 108), Rgb(222, 196, 156), Rgb(186, 128, 92), Rgb(214, 186, 150)},
             {Rgb(168, 92, 62), Rgb(150, 82, 56), Rgb(120, 104, 90)},
             Rgb(120, 84, 60), Rgb(150, 120, 92), Rgb(124, 92, 64), Rgb(34, 40, 44)};
    } else if (t.snowyTrees) {
        p = {{Rgb(150, 98, 60), Rgb(132, 86, 52), Rgb(226, 220, 206), Rgb(166, 112, 70), Rgb(210, 200, 182)},
             {Rgb(70, 66, 64), Rgb(84, 70, 60), Rgb(60, 62, 66)},
             Rgb(236, 232, 222), Rgb(120, 116, 110), Rgb(122, 84, 52), Rgb(30, 36, 42)};
    } else if (t.rain > 0.0f) {
        p = {{Rgb(150, 144, 132), Rgb(176, 170, 156), Rgb(128, 120, 108), Rgb(196, 190, 176), Rgb(160, 150, 138)},
             {Rgb(58, 62, 68), Rgb(70, 72, 78), Rgb(96, 70, 56)},
             Rgb(220, 216, 206), Rgb(110, 106, 98), Rgb(98, 76, 56), Rgb(28, 34, 40)};
    } else {
        // Nordic: falu red, ochre, white and grey-blue boards with white trim
        p = {{Rgb(142, 38, 30), Rgb(196, 150, 64), Rgb(226, 224, 214), Rgb(120, 136, 150), Rgb(150, 44, 36)},
             {Rgb(52, 52, 56), Rgb(96, 46, 38), Rgb(70, 72, 70)},
             Rgb(238, 236, 228), Rgb(96, 94, 90), Rgb(120, 88, 58), Rgb(28, 36, 44)};
    }
    return p;
}

// a local frame on the ground: x across, z along the facing, y up from `y0`
struct Frame {
    Matrix xf;
    float yaw;
    Vector3 o;
    Vector3 P(float x, float y, float z) const { return Vector3Transform({x, y, z}, xf); }
};
Frame MakeFrame(float x, float y, float z, float yaw) {
    return Frame{MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(x, y, z)), yaw, {x, y, z}};
}

void Bx(MeshBuilder& mb, const Frame& f, float cx, float cy, float cz, float hx, float hy, float hz, Color c) {
    mb.Box({cx, cy, cz}, {hx, hy, hz}, c, &f.xf);
}
void Cyl(MeshBuilder& mb, const Frame& f, Vector3 a, Vector3 b, float ra, float rb, int segs, Color c, bool capA = false, bool capB = true) {
    mb.Cylinder(f.P(a.x, a.y, a.z), f.P(b.x, b.y, b.z), ra, rb, segs, c, capA, capB);
}

// a pitched roof over a hx by hz box whose eaves are at y0, ridge along z
void Roof(MeshBuilder& mb, const Frame& f, float hx, float hz, float y0, float rise, float over, Color roof, Color wall) {
    float ox = hx + over, oz = hz + over * 0.7f;
    for (int sd = -1; sd <= 1; sd += 2) {
        Vector3 c[8] = {f.P(sd * ox, y0 - 0.06f, -oz), f.P(0, y0 + rise, -oz), f.P(0, y0 + rise, oz), f.P(sd * ox, y0 - 0.06f, oz),
                        f.P(sd * ox, y0 + 0.14f, -oz), f.P(0, y0 + rise + 0.2f, -oz), f.P(0, y0 + rise + 0.2f, oz), f.P(sd * ox, y0 + 0.14f, oz)};
        mb.Hexa(c, roof);
    }
    for (int e = -1; e <= 1; e += 2) {
        Vector3 inside = f.P(0, y0, 0);
        mb.TriOut(f.P(-hx, y0, e * hz), f.P(hx, y0, e * hz), f.P(0, y0 + rise * 0.97f, e * hz), inside, wall);
    }
    // ridge cap
    Bx(mb, f, 0, y0 + rise + 0.18f, 0, 0.14f, 0.07f, oz, ColorScale(roof, 0.8f));
}

// a window on a wall facing +z (local), centred at (x, y), with a frame and sill
void Window(MeshBuilder& mb, MeshBuilder* glow, const Frame& f, float x, float y, float z, float w, float h, bool alongX, Color frame, Color glass, bool lit) {
    float s = z >= 0 ? 1.0f : -1.0f;
    if (alongX) {
        Bx(mb, f, x, y, z + s * 0.03f, w * 0.5f + 0.08f, h * 0.5f + 0.08f, 0.03f, frame);
        if (lit && glow) glow->Box(f.P(x, y, z + s * 0.065f), {w * 0.45f, h * 0.45f, 0.01f}, Rgb(255, 196, 120), &f.xf);
        else Bx(mb, f, x, y, z + s * 0.06f, w * 0.5f - 0.02f, h * 0.5f - 0.02f, 0.012f, glass);
        Bx(mb, f, x, y, z + s * 0.075f, 0.025f, h * 0.5f, 0.012f, frame);  // glazing bar
        Bx(mb, f, x, y - h * 0.5f - 0.08f, z + s * 0.08f, w * 0.5f + 0.12f, 0.035f, 0.06f, frame);
    } else {
        float sx = x >= 0 ? 1.0f : -1.0f;
        Bx(mb, f, x + sx * 0.03f, y, z, 0.03f, h * 0.5f + 0.08f, w * 0.5f + 0.08f, frame);
        if (lit && glow) glow->Box(f.P(x + sx * 0.065f, y, z), {0.01f, h * 0.45f, w * 0.45f}, Rgb(255, 196, 120), &f.xf);
        else Bx(mb, f, x + sx * 0.06f, y, z, 0.012f, h * 0.5f - 0.02f, w * 0.5f - 0.02f, glass);
        Bx(mb, f, x + sx * 0.075f, y, z, 0.012f, h * 0.5f, 0.025f, frame);
        Bx(mb, f, x + sx * 0.08f, y - h * 0.5f - 0.08f, z, 0.06f, 0.035f, w * 0.5f + 0.12f, frame);
    }
}

}  // namespace

// how far a landmark reaches from its centre (m, at scale 1), to keep it off the roads
float FootprintRadius(PlaceKind k) {
    switch (k) {
        case PlaceKind::Farm: return 22.0f;
        case PlaceKind::Church: return 14.0f;
        case PlaceKind::Sawmill: return 20.0f;
        case PlaceKind::ServicePark: return 22.0f;
        case PlaceKind::Camp: return 14.0f;
        case PlaceKind::Mine: return 18.0f;
        case PlaceKind::GasStation: return 13.0f;
        case PlaceKind::Ruin: return 15.0f;
        case PlaceKind::Arch: return 12.0f;
        case PlaceKind::Silo: return 9.0f;
        case PlaceKind::RadioMast: return 5.0f;
        case PlaceKind::Windmill:
        case PlaceKind::WindTurbine:
        case PlaceKind::Lighthouse: return 5.0f;
        case PlaceKind::TimberStack: return 3.5f;
        default: return 6.0f;
    }
}

// ------------------------------------------------------------------------------------------------ places
void World::BuildDesignPlaces(Rng& rng, bool meshes, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                              std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region) {
    if (!design) return;
    for (MapPlace p : design->places) {
        if (p.kind != PlaceKind::Trestle && p.kind != PlaceKind::Dam && p.kind != PlaceKind::SkiLift) {
            // a landmark never sits on a road: slide it straight off, away from the nearest road, until it clears
            float clear = roadHalfWidth + FootprintRadius(p.kind) * p.scale + 3.0f;
            for (int step = 0; step < 80 && RoadDistance(p.x, p.z) < clear; ++step) {
                float gx = RoadDistance(p.x + 1.5f, p.z) - RoadDistance(p.x - 1.5f, p.z);
                float gz = RoadDistance(p.x, p.z + 1.5f) - RoadDistance(p.x, p.z - 1.5f);
                float gl = std::sqrt(gx * gx + gz * gz);
                if (gl < 1e-4f) { gx = 1.0f; gz = 0.0f; gl = 1.0f; }
                p.x += gx / gl * 1.0f;
                p.z += gz / gl * 1.0f;
            }
        }
        BuildPlace(p, rng, meshes, props, foliage, glow, region);
    }

    // villages: houses lining the roads, each facing the nearest one, with gardens, fences and sheds
    const Theme& t = *theme;
    Palette pal = PaletteFor(t);
    const float rhw = roadHalfWidth;
    for (const MapVillage& v : design->villages) {
        int built = 0;
        for (int attempt = 0; attempt < v.houses * 40 && built < v.houses; ++attempt) {
            float a = rng.Range(0.0f, kTwoPi), r = v.r * std::sqrt(rng.F());
            float x = v.x + std::cos(a) * r, z = v.z + std::sin(a) * r;
            float rd = RoadDistance(x, z);
            float set = rng.Range(9.0f, 15.0f);
            if (rd < rhw + set - 2.0f || rd > rhw + set + 4.0f) continue;
            if (WaterAt(x, z) > -1e8f || Normal(x, z).y < 0.93f) continue;
            if (Blocked(x, z, 8.5f)) continue;
            // face the road: down the slope of the distance-to-road field
            float gx = RoadDistance(x + 2.0f, z) - RoadDistance(x - 2.0f, z), gz = RoadDistance(x, z + 2.0f) - RoadDistance(x, z - 2.0f);
            float yaw = std::atan2(-gx, -gz);
            MapPlace h{PlaceKind::House, x, z, yaw, rng.Range(0.85f, 1.15f)};
            BuildPlace(h, rng, meshes, props, foliage, glow, region);
            ++built;
            // a garden: a fruit tree, a woodshed or a parked car
            Frame f = MakeFrame(x, Height(x, z), z, yaw);
            float roll = rng.F();
            if (roll < 0.4f) {
                Vector3 tp = f.P(rng.Chance(0.5f) ? -6.5f : 6.5f, 0, -3.5f);
                tp.y = Height(tp.x, tp.z);
                if (!Blocked(tp.x, tp.z, 1.5f) && RoadDistance(tp.x, tp.z) > rhw + 3.0f) {
                    foliage[region(tp.x, tp.z)].Cylinder({tp.x, tp.y - 0.2f, tp.z}, {tp.x, tp.y + 1.6f, tp.z}, 0.14f, 0.1f, 6, ColorScale(t.trunk, 0.9f), false, false);
                    Color lc = t.desert ? Rgb(120, 130, 70) : ColorMix(t.leafA, t.leafB, rng.F());
                    if (t.snowyTrees) lc = ColorMix(lc, Rgb(236, 240, 248), 0.4f);
                    foliage[region(tp.x, tp.z)].LeafCrown({tp.x, tp.y + 2.4f, tp.z}, {1.6f, 1.3f, 1.6f}, 10, rng, lc);
                    AddObstacle(tp.x, tp.z, 0.3f, 3.0f);
                }
            } else if (roll < 0.65f) {
                Vector3 sp = f.P(rng.Chance(0.5f) ? -6.0f : 6.0f, 0, -2.0f);
                if (!Blocked(sp.x, sp.z, 2.0f) && RoadDistance(sp.x, sp.z) > rhw + 6.0f) {
                    Frame sf = MakeFrame(sp.x, Height(sp.x, sp.z), sp.z, yaw);
                    MeshBuilder& mb = props[region(sp.x, sp.z)];
                    Bx(mb, sf, 0, 1.0f, 0, 1.2f, 1.1f, 1.0f, ColorScale(pal.wall[rng.Int(0, 4)], 0.85f));
                    Roof(mb, sf, 1.2f, 1.0f, 2.1f, 0.7f, 0.25f, pal.roof[0], ColorScale(pal.wall[0], 0.85f));
                    AddObstacle(sp.x, sp.z, 1.4f, 2.5f, ObsKind::Wood);
                    AddPlanBox(sp.x, sp.z, yaw, 1.2f, 1.0f, 2.8f, pal.roof[0]);
                }
            }
            // picket fence along the front of the garden
            if (meshes && rng.Chance(0.6f)) {
                MeshBuilder& mb = props[region(x, z)];
                for (int k = -6; k <= 6; ++k) {
                    if (k == 0 || k == 1) continue;  // the gate
                    Vector3 q = f.P(k * 0.9f, 0, 6.8f);
                    float qy = Height(q.x, q.z);
                    if (RoadDistance(q.x, q.z) < rhw + 1.0f) continue;
                    Frame pf = MakeFrame(q.x, qy, q.z, yaw);
                    Bx(mb, pf, 0, 0.5f, 0, 0.04f, 0.5f, 0.03f, t.desert ? pal.wood : pal.trim);
                    if (k < 6) Bx(mb, pf, 0.45f, 0.62f, 0, 0.45f, 0.04f, 0.02f, t.desert ? pal.wood : pal.trim);
                }
            }
        }
    }
}

void World::BuildPlace(const MapPlace& p, Rng& rng, bool meshes, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                       std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region) {
    (void)meshes;
    const Theme& t = *theme;
    Palette pal = PaletteFor(t);
    const bool night = t.night || t.dusk;
    const float s = p.scale;
    // stand on the lowest corner of the footprint, foundations below
    auto groundMin = [&](float x, float z, float r) {
        float h = Height(x, z);
        for (int k = 0; k < 8; ++k) h = std::min(h, Height(x + std::cos(k * 0.785f) * r, z + std::sin(k * 0.785f) * r));
        return h;
    };
    MeshBuilder& mb = props[region(p.x, p.z)];
    MeshBuilder& gl = glow[region(p.x, p.z)];
    MeshBuilder& fol = foliage[region(p.x, p.z)];
    auto obstacleBox = [&](const Frame& f, float hx, float hz, float h, ObsKind k = ObsKind::Metal) {
        bool alongZ = hz >= hx;
        float rr = std::min(hx, hz);
        float len = alongZ ? hz : hx;
        int nCirc = std::max(1, (int)std::ceil(len / rr));
        for (int i = 0; i < nCirc; ++i) {
            float o = nCirc == 1 ? 0.0f : -len + rr + (2 * len - 2 * rr) * i / (nCirc - 1);
            Vector3 w = alongZ ? f.P(0, 0, o) : f.P(o, 0, 0);
            AddObstacle(w.x, w.z, rr * 1.05f, h, k);
        }
    };
    // a pitched-roof house with windows, door, chimney and a plinth
    auto house = [&](const Frame& f, float hx, float hy, float hz, float rise, Color wall, Color roof, bool chimney, bool lit) {
        Bx(mb, f, 0, -0.6f, 0, hx + 0.12f, 0.8f, hz + 0.12f, pal.base);  // foundation
        Bx(mb, f, 0, hy, 0, hx, hy, hz, wall);
        // board joints / corner boards
        for (int sx = -1; sx <= 1; sx += 2)
            for (int sz = -1; sz <= 1; sz += 2) Bx(mb, f, sx * hx, hy, sz * hz, 0.1f, hy, 0.1f, pal.trim);
        Roof(mb, f, hx, hz, hy * 2.0f, rise, 0.45f, roof, wall);
        int nw = std::max(1, (int)(hz / 1.6f));
        for (int floor = 0; floor < (hy > 2.4f ? 2 : 1); ++floor) {
            float wy = 1.3f + floor * 2.6f;
            for (int i = 0; i < nw; ++i) {
                float wz = -hz + (2 * hz) * (i + 0.5f) / nw;
                for (int sd = -1; sd <= 1; sd += 2)
                    Window(mb, &gl, f, sd * hx, wy, wz, 0.9f, 1.1f, false, pal.trim, pal.glass, lit && HashF((int)(wz * 10), floor * 3 + sd, seed) < 0.6f);
            }
            if (hx > 2.2f)
                for (int sd = -1; sd <= 1; sd += 2) Window(mb, &gl, f, sd * hx * 0.5f, wy, -hz, 0.8f, 1.0f, true, pal.trim, pal.glass, lit);
        }
        // front door and step on the gable end facing +z
        Bx(mb, f, 0, 1.05f, hz + 0.04f, 0.5f, 1.05f, 0.05f, ColorScale(pal.wood, 0.8f));
        Bx(mb, f, 0, 2.2f, hz + 0.06f, 0.62f, 0.07f, 0.07f, pal.trim);
        Bx(mb, f, 0, 0.1f, hz + 0.5f, 0.8f, 0.12f, 0.45f, pal.base);
        Window(mb, &gl, f, -hx * 0.55f, 1.3f, hz, 0.8f, 1.0f, true, pal.trim, pal.glass, lit);
        Window(mb, &gl, f, hx * 0.55f, 1.3f, hz, 0.8f, 1.0f, true, pal.trim, pal.glass, lit);
        if (hy > 2.4f) Window(mb, &gl, f, 0, hy * 2.0f + rise * 0.35f, hz, 0.7f, 0.8f, true, pal.trim, pal.glass, lit);
        if (chimney) {
            Bx(mb, f, hx * 0.35f, hy * 2.0f + rise * 0.7f, -hz * 0.3f, 0.35f, rise * 0.55f + 0.5f, 0.35f, Rgb(120, 82, 66));
            Bx(mb, f, hx * 0.35f, hy * 2.0f + rise * 1.25f + 0.55f, -hz * 0.3f, 0.42f, 0.06f, 0.42f, Rgb(90, 88, 86));
        }
    };
    float yawLocal = p.yaw;
    switch (p.kind) {
        // ----------------------------------------------------------------------------------------- homes
        case PlaceKind::House: {
            float hx = 3.6f * s, hz = 4.6f * s, hy = rng.Chance(0.35f) ? 2.7f : 1.5f;
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 5.0f * s), p.z, yawLocal);
            if (t.desert) {
                // adobe: flat roof with parapet and projecting vigas
                Color w = pal.wall[rng.Int(0, 4)];
                Bx(mb, f, 0, -0.5f, 0, hx + 0.1f, 0.7f, hz + 0.1f, pal.base);
                Bx(mb, f, 0, 1.6f, 0, hx, 1.6f, hz, w);
                Bx(mb, f, 0, 3.35f, 0, hx + 0.05f, 0.18f, hz + 0.05f, ColorScale(w, 0.92f));
                for (int k = -3; k <= 3; ++k) Cyl(mb, f, {k * hx / 3.6f, 2.9f, -hz - 0.4f}, {k * hx / 3.6f, 2.9f, hz + 0.4f}, 0.09f, 0.09f, 5, pal.wood, true, true);
                for (int sd = -1; sd <= 1; sd += 2) Window(mb, &gl, f, sd * hx, 1.5f, 0, 0.8f, 0.9f, false, pal.wood, pal.glass, night);
                Bx(mb, f, 0, 1.0f, hz + 0.04f, 0.5f, 1.0f, 0.05f, Rgb(70, 50, 36));
                AddPlanBox(p.x, p.z, yawLocal, hx, hz, 3.5f, ColorScale(w, 0.9f));
            } else if (t.snowyTrees) {
                // chalet: stone ground floor, timber above, deep eaves and a balcony
                Bx(mb, f, 0, 1.3f, 0, hx, 1.3f, hz, Rgb(170, 164, 152));
                Bx(mb, f, 0, 3.6f, 0, hx, 1.0f, hz, pal.wall[0]);
                Roof(mb, f, hx, hz, 4.6f, 1.6f, 1.2f, pal.roof[rng.Int(0, 2)], pal.wall[0]);
                Roof(mb, f, hx, hz, 4.85f, 1.6f, 1.3f, Rgb(238, 242, 248), pal.wall[0]);  // snow on the roof
                Bx(mb, f, 0, 2.75f, hz + 0.9f, hx + 0.3f, 0.08f, 0.9f, pal.wood);
                for (int k = -6; k <= 6; ++k) Bx(mb, f, k * hx / 6.0f, 3.25f, hz + 1.75f, 0.04f, 0.45f, 0.04f, pal.wood);
                Bx(mb, f, 0, 3.7f, hz + 1.75f, hx + 0.3f, 0.05f, 0.05f, pal.wood);
                for (int sd = -1; sd <= 1; sd += 2)
                    for (int k = -1; k <= 1; ++k) {
                        Window(mb, &gl, f, sd * hx, 1.3f, k * hz * 0.6f, 0.8f, 1.0f, false, pal.trim, pal.glass, night);
                        Window(mb, &gl, f, sd * hx, 3.6f, k * hz * 0.6f, 0.8f, 1.0f, false, pal.wood, pal.glass, night);
                    }
                Window(mb, &gl, f, -1.2f, 3.6f, hz, 0.9f, 1.1f, true, pal.wood, pal.glass, night);
                Window(mb, &gl, f, 1.2f, 3.6f, hz, 0.9f, 1.1f, true, pal.wood, pal.glass, night);
                Bx(mb, f, 0, 1.05f, hz + 0.04f, 0.55f, 1.05f, 0.05f, ColorScale(pal.wood, 0.8f));
                AddPlanBox(p.x, p.z, yawLocal, hx + 1.2f, hz + 0.8f, 6.0f, Rgb(232, 236, 242));
            } else {
                Color wall = pal.wall[rng.Int(0, 4)], roof = pal.roof[rng.Int(0, 2)];
                house(f, hx, hy, hz, 2.0f + hy * 0.2f, wall, roof, true, night);
                AddPlanBox(p.x, p.z, yawLocal, hx + 0.45f, hz + 0.3f, hy * 2 + 2.5f, roof);
            }
            obstacleBox(f, hx, hz, 5.0f);
            break;
        }
        case PlaceKind::Chalet: {
            MapPlace q = p;
            q.kind = PlaceKind::House;
            q.scale = 1.25f * s;
            BuildPlace(q, rng, meshes, props, foliage, glow, region);
            break;
        }
        case PlaceKind::Cabin:
        case PlaceKind::Sauna:
        case PlaceKind::Hut: {
            bool sauna = p.kind == PlaceKind::Sauna, hut = p.kind == PlaceKind::Hut;
            float hx = (sauna ? 2.0f : 3.0f) * s, hz = (sauna ? 2.4f : 3.6f) * s;
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 4.0f), p.z, yawLocal);
            Color log = hut ? Rgb(140, 134, 124) : ColorMix(pal.wood, Rgb(96, 70, 46), 0.4f);
            Bx(mb, f, 0, -0.4f, 0, hx + 0.1f, 0.6f, hz + 0.1f, pal.base);
            if (hut) {
                Bx(mb, f, 0, 1.2f, 0, hx, 1.2f, hz, log);
            } else {
                // stacked logs with the ends crossing at the corners
                for (int r = 0; r < 9; ++r) {
                    float y = 0.14f + r * 0.27f;
                    Color lc = ColorScale(log, 0.9f + 0.15f * HashF(r, (int)p.x, seed));
                    Cyl(mb, f, {-hx - 0.25f, y, -hz}, {hx + 0.25f, y, -hz}, 0.15f, 0.15f, 6, lc, true, true);
                    Cyl(mb, f, {-hx - 0.25f, y, hz}, {hx + 0.25f, y, hz}, 0.15f, 0.15f, 6, lc, true, true);
                    Cyl(mb, f, {-hx, y + 0.13f, -hz - 0.25f}, {-hx, y + 0.13f, hz + 0.25f}, 0.15f, 0.15f, 6, lc, true, true);
                    Cyl(mb, f, {hx, y + 0.13f, -hz - 0.25f}, {hx, y + 0.13f, hz + 0.25f}, 0.15f, 0.15f, 6, lc, true, true);
                }
                Bx(mb, f, 0, 1.25f, 0, hx - 0.1f, 1.2f, hz - 0.1f, ColorScale(log, 0.7f));
            }
            Color roof = hut ? Rgb(90, 88, 86) : pal.roof[0];
            Roof(mb, f, hx, hz, 2.5f, 1.4f, 0.5f, roof, log);
            if (t.snowyTrees) Roof(mb, f, hx, hz, 2.75f, 1.4f, 0.55f, Rgb(238, 242, 248), log);
            Bx(mb, f, 0, 0.95f, hz + 0.18f, 0.45f, 0.95f, 0.04f, ColorScale(pal.wood, 0.6f));
            Window(mb, &gl, f, hx + 0.15f, 1.4f, 0.6f, 0.6f, 0.6f, false, pal.trim, pal.glass, night);
            // chimney / stove pipe
            Cyl(mb, f, {hx * 0.4f, 3.0f, -hz * 0.4f}, {hx * 0.4f, 4.6f, -hz * 0.4f}, 0.12f, 0.12f, 6, Rgb(50, 50, 52), false, true);
            if (sauna) {
                // jetty out over the water along +z
                for (int k = 0; k < 9; ++k) {
                    float z0 = hz + 1.0f + k * 1.2f;
                    Vector3 c = f.P(0, 0, z0);
                    float wl = WaterAt(c.x, c.z);
                    float deck = std::max(f.o.y + 0.2f, wl > -1e8f ? wl + 0.5f : f.o.y + 0.2f);
                    Frame jf = MakeFrame(c.x, deck, c.z, yawLocal);
                    Bx(mb, jf, 0, 0, 0, 1.0f, 0.05f, 0.58f, ColorScale(pal.wood, 0.9f + 0.1f * (k & 1)));
                    for (int sd = -1; sd <= 1; sd += 2) Cyl(mb, jf, {sd * 0.95f, -2.5f, 0}, {sd * 0.95f, 0.2f, 0}, 0.08f, 0.08f, 5, ColorScale(pal.wood, 0.6f));
                }
            } else {
                // porch with posts and a woodpile
                Bx(mb, f, 0, 0.15f, hz + 1.1f, hx, 0.08f, 1.0f, pal.wood);
                for (int sd = -1; sd <= 1; sd += 2) Bx(mb, f, sd * (hx - 0.2f), 1.25f, hz + 1.9f, 0.08f, 1.1f, 0.08f, pal.wood);
                for (int r = 0; r < 3; ++r)
                    for (int k = 0; k < 6 - r; ++k)
                        Cyl(mb, f, {-hx - 0.9f, 0.15f + r * 0.26f, -hz + 0.3f + (k + r * 0.5f) * 0.28f}, {-hx - 0.3f, 0.15f + r * 0.26f, -hz + 0.3f + (k + r * 0.5f) * 0.28f},
                            0.13f, 0.13f, 6, Rgb(150, 112, 74), true, true);
            }
            obstacleBox(f, hx + 0.3f, hz + 0.3f, 3.5f, ObsKind::Wood);
            AddPlanBox(p.x, p.z, yawLocal, hx + 0.5f, hz + 0.4f, 4.0f, roof);
            break;
        }
        case PlaceKind::Farm: {
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 16.0f * s), p.z, yawLocal);
            // farmhouse on one side of the yard, the barn across from it, a shed closing the end
            Frame hf = MakeFrame(f.P(-11 * s, 0, 2).x, f.o.y, f.P(-11 * s, 0, 2).z, yawLocal + kPi * 0.5f);
            Color wall = pal.wall[t.desert ? 0 : 2], roof = pal.roof[0];
            if (t.desert) {
                MapPlace q{PlaceKind::House, hf.o.x, hf.o.z, hf.yaw, 1.2f};
                BuildPlace(q, rng, meshes, props, foliage, glow, region);
            } else if (t.snowyTrees) {
                MapPlace q{PlaceKind::House, hf.o.x, hf.o.z, hf.yaw, 1.15f};
                BuildPlace(q, rng, meshes, props, foliage, glow, region);
            } else {
                house(hf, 4.0f, 2.7f, 6.0f, 2.6f, wall, roof, true, night);
                obstacleBox(hf, 4.0f, 6.0f, 6.0f);
                AddPlanBox(hf.o.x, hf.o.z, hf.yaw, 4.4f, 6.4f, 8.0f, roof);
            }
            // the barn: big red (or timber, or adobe) with a gambrel-ish double pitch and big doors
            Frame bf = MakeFrame(f.P(10 * s, 0, 0).x, f.o.y, f.P(10 * s, 0, 0).z, yawLocal);
            Color bw = t.desert ? Rgb(150, 110, 80) : (t.snowyTrees ? Rgb(118, 80, 50) : Rgb(140, 36, 28));
            Color br = t.desert ? Rgb(140, 140, 138) : Rgb(60, 60, 62);
            Bx(mb, bf, 0, -0.5f, 0, 6.2f, 0.7f, 9.2f, pal.base);
            Bx(mb, bf, 0, 2.4f, 0, 6.0f, 2.4f, 9.0f, bw);
            for (int k = -4; k <= 4; ++k)
                for (int sd = -1; sd <= 1; sd += 2) Bx(mb, bf, sd * 6.02f, 2.4f, k * 2.0f, 0.04f, 2.4f, 0.05f, ColorScale(bw, 0.8f));  // boards
            Roof(mb, bf, 6.0f, 9.0f, 4.8f, 3.2f, 0.6f, br, bw);
            if (t.snowyTrees) Roof(mb, bf, 6.0f, 9.0f, 5.05f, 3.2f, 0.65f, Rgb(238, 242, 248), bw);
            Bx(mb, bf, 0, 1.9f, 9.04f, 2.2f, 1.9f, 0.05f, ColorScale(bw, 0.75f));      // doors
            Bx(mb, bf, 0, 1.9f, 9.08f, 0.06f, 1.9f, 0.03f, pal.trim);
            for (int sd = -1; sd <= 1; sd += 2) {
                // white X braces on the doors
                Vector3 a = bf.P(sd * 2.1f, 0.1f, 9.1f), b = bf.P(sd * 0.1f, 3.7f, 9.1f);
                mb.Cylinder(a, b, 0.05f, 0.05f, 4, pal.trim, false, false);
                Vector3 c = bf.P(sd * 0.1f, 0.1f, 9.1f), d2 = bf.P(sd * 2.1f, 3.7f, 9.1f);
                mb.Cylinder(c, d2, 0.05f, 0.05f, 4, pal.trim, false, false);
            }
            Bx(mb, bf, 0, 4.6f, 9.06f, 6.05f, 0.08f, 0.04f, pal.trim);
            obstacleBox(bf, 6.0f, 9.0f, 8.0f);
            AddPlanBox(bf.o.x, bf.o.z, yawLocal, 6.6f, 9.6f, 8.0f, br);
            // equipment shed open to the yard
            Frame sf = MakeFrame(f.P(0, 0, -12 * s).x, f.o.y, f.P(0, 0, -12 * s).z, yawLocal + kPi * 0.5f);
            for (int k = -2; k <= 2; ++k)
                for (int sd = -1; sd <= 1; sd += 2) Bx(mb, sf, sd * 2.4f, 1.6f, k * 2.4f, 0.12f, 1.6f, 0.12f, pal.wood);
            Bx(mb, sf, -2.6f, 1.6f, 0, 0.08f, 1.6f, 5.0f, ColorScale(pal.wood, 0.8f));
            Roof(mb, sf, 2.5f, 5.0f, 3.2f, 1.0f, 0.4f, Rgb(140, 140, 144), pal.wood);
            AddPlanBox(sf.o.x, sf.o.z, sf.yaw, 2.9f, 5.3f, 4.2f, Rgb(140, 140, 144));
            obstacleBox(sf, 2.5f, 5.0f, 4.0f, ObsKind::Wood);
            // a tractor in the shed
            {
                Frame tf = MakeFrame(sf.P(0, 0, 1.5f).x, f.o.y, sf.P(0, 0, 1.5f).z, sf.yaw + kPi * 0.5f);
                Color tc = rng.Chance(0.5f) ? Rgb(40, 110, 50) : Rgb(190, 40, 30);
                Bx(mb, tf, 0, 1.0f, 0.3f, 0.5f, 0.4f, 1.0f, tc);
                Bx(mb, tf, 0, 1.75f, -0.5f, 0.6f, 0.4f, 0.5f, ColorScale(tc, 0.8f));
                Bx(mb, tf, 0, 2.2f, -0.5f, 0.65f, 0.05f, 0.55f, Rgb(30, 30, 30));
                for (int sd = -1; sd <= 1; sd += 2) {
                    Cyl(mb, tf, {sd * 0.62f, 0.75f, -0.6f}, {sd * 0.95f, 0.75f, -0.6f}, 0.75f, 0.75f, 10, Rgb(24, 24, 24), true, true);
                    Cyl(mb, tf, {sd * 0.55f, 0.45f, 0.95f}, {sd * 0.8f, 0.45f, 0.95f}, 0.45f, 0.45f, 10, Rgb(24, 24, 24), true, true);
                }
            }
            // round bales and a fenced paddock
            for (int k = 0; k < 6; ++k) {
                Vector3 b = f.P(rng.Range(-4.0f, 4.0f) * s, 0, rng.Range(10.0f, 16.0f) * s);
                if (RoadDistance(b.x, b.z) < roadHalfWidth + 3.0f || Blocked(b.x, b.z, 1.0f)) continue;
                float by = Height(b.x, b.z);
                float ang = rng.Range(0.0f, kPi);
                Vector3 d{std::cos(ang) * 0.6f, 0, std::sin(ang) * 0.6f};
                Color bc = t.snowyTrees ? Rgb(236, 236, 230) : Rgb(208, 184, 110);  // wrapped white in winter
                mb.Cylinder({b.x - d.x, by + 0.72f, b.z - d.z}, {b.x + d.x, by + 0.72f, b.z + d.z}, 0.74f, 0.74f, 12, bc, true, true);
                AddObstacle(b.x, b.z, 0.8f, 1.4f, ObsKind::Hay);
            }
            for (int k = 0; k < 28; ++k) {
                float a0 = k / 28.0f * kTwoPi;
                Vector3 q = f.P(std::cos(a0) * 19.0f * s, 0, std::sin(a0) * 15.0f * s);
                if (RoadDistance(q.x, q.z) < roadHalfWidth + 2.5f || WaterAt(q.x, q.z) > -1e8f) continue;
                float qy = Height(q.x, q.z);
                mb.Cylinder({q.x, qy - 0.2f, q.z}, {q.x, qy + 1.1f, q.z}, 0.07f, 0.07f, 5, pal.wood, false, true);
                Vector3 q2 = f.P(std::cos(a0 + kTwoPi / 28) * 19.0f * s, 0, std::sin(a0 + kTwoPi / 28) * 15.0f * s);
                float q2y = Height(q2.x, q2.z);
                for (float rail : {0.5f, 0.95f}) mb.Cylinder({q.x, qy + rail, q.z}, {q2.x, q2y + rail, q2.z}, 0.04f, 0.04f, 4, pal.wood, false, false);
            }
            break;
        }
        // ----------------------------------------------------------------------------------------- church
        case PlaceKind::Church:
        case PlaceKind::Chapel: {
            bool chapel = p.kind == PlaceKind::Chapel;
            float hx = (chapel ? 2.6f : 5.0f) * s, hz = (chapel ? 3.6f : 9.0f) * s, hy = chapel ? 2.0f : 3.4f;
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, hz), p.z, yawLocal);
            Color wall = t.desert ? Rgb(228, 214, 186) : (t.snowyTrees ? Rgb(236, 232, 222) : (t.rain > 0 ? Rgb(150, 144, 132) : Rgb(150, 40, 30)));
            Color roof = t.desert ? Rgb(170, 96, 64) : Rgb(54, 54, 58);
            Bx(mb, f, 0, -0.6f, 0, hx + 0.3f, 0.9f, hz + 0.3f, pal.base);
            Bx(mb, f, 0, hy, 0, hx, hy, hz, wall);
            for (int sx = -1; sx <= 1; sx += 2)
                for (int sz = -1; sz <= 1; sz += 2) Bx(mb, f, sx * hx, hy, sz * hz, 0.16f, hy, 0.16f, pal.trim);
            Roof(mb, f, hx, hz, hy * 2.0f, hx * 1.2f, 0.5f, roof, wall);
            if (t.snowyTrees) Roof(mb, f, hx, hz, hy * 2.0f + 0.25f, hx * 1.2f, 0.55f, Rgb(238, 242, 248), wall);
            // tall arched windows along the nave
            int nw = chapel ? 2 : 5;
            for (int i = 0; i < nw; ++i) {
                float wz = -hz + (2 * hz) * (i + 0.5f) / nw;
                for (int sd = -1; sd <= 1; sd += 2) {
                    Window(mb, &gl, f, sd * hx, hy * 1.05f, wz, 0.9f, hy * 1.1f, false, pal.trim, pal.glass, night);
                    Bx(mb, f, sd * (hx + 0.05f), hy * 1.05f + hy * 0.62f, wz, 0.04f, 0.18f, 0.3f, pal.trim);
                }
            }
            if (!chapel) {
                // west tower with a tall spire, louvred belfry, clock faces and a weathercock
                float tz = hz + 2.0f, th = 13.0f, tw = 2.2f;
                Bx(mb, f, 0, th * 0.5f - 0.6f, tz, tw, th * 0.5f + 0.6f, tw, wall);
                for (int sx = -1; sx <= 1; sx += 2)
                    for (int sz = -1; sz <= 1; sz += 2) Bx(mb, f, sx * tw, th * 0.5f, tz + sz * tw, 0.14f, th * 0.5f, 0.14f, pal.trim);
                for (int sd = -1; sd <= 1; sd += 2) {
                    Bx(mb, f, sd * (tw + 0.02f), th - 2.0f, tz, 0.04f, 1.0f, 0.7f, Rgb(36, 32, 30));
                    Bx(mb, f, 0, th - 2.0f, tz + sd * (tw + 0.02f), 0.7f, 1.0f, 0.04f, Rgb(36, 32, 30));
                    for (int k = 0; k < 4; ++k) Bx(mb, f, 0, th - 2.8f + k * 0.45f, tz + sd * (tw + 0.06f), 0.7f, 0.04f, 0.03f, wall);
                }
                Cyl(mb, f, {0, th - 4.6f, tz + tw + 0.02f}, {0, th - 4.6f, tz + tw + 0.1f}, 0.75f, 0.75f, 14, Rgb(240, 238, 228), false, true);
                Cyl(mb, f, {0, th - 4.6f, tz + tw + 0.1f}, {0, th - 4.6f, tz + tw + 0.13f}, 0.08f, 0.08f, 6, Rgb(20, 20, 20), false, true);
                Bx(mb, f, 0, th - 4.4f, tz + tw + 0.14f, 0.03f, 0.45f, 0.02f, Rgb(20, 20, 20));
                Bx(mb, f, 0.2f, th - 4.6f, tz + tw + 0.14f, 0.3f, 0.03f, 0.02f, Rgb(20, 20, 20));
                // spire: an eight-sided cone, copper green or dark shingle
                Color sp = t.desert ? Rgb(200, 170, 130) : (t.rain > 0 ? Rgb(92, 140, 122) : Rgb(48, 48, 52));
                mb.Cone(f.P(0, th + 0.6f, tz), f.P(0, th + 10.0f, tz), tw * 1.25f, 8, sp, ColorScale(sp, 1.1f), true);
                Cyl(mb, f, {0, th + 9.8f, tz}, {0, th + 11.6f, tz}, 0.05f, 0.05f, 4, Rgb(200, 170, 60));
                Bx(mb, f, 0, th + 11.0f, tz, 0.4f, 0.05f, 0.05f, Rgb(200, 170, 60));
                Bx(mb, f, 0, 1.4f, tz + tw + 0.04f, 0.8f, 1.4f, 0.05f, Rgb(80, 54, 36));  // doors
                obstacleBox(f, hx, hz + tw + 2.0f, 8.0f);
                AddPlanBox(f.P(0, 0, tz).x, f.P(0, 0, tz).z, yawLocal, tw, tw, th + 10.0f, sp);
                // the churchyard: a low stone wall and rows of headstones
                Color stone = Rgb(150, 148, 142);
                for (int k = 0; k < 40; ++k) {
                    float a0 = k / 40.0f * kTwoPi;
                    Vector3 q0 = f.P(std::cos(a0) * (hx + 9), 0, std::sin(a0) * (hz + 8)), q1 = f.P(std::cos(a0 + kTwoPi / 40) * (hx + 9), 0, std::sin(a0 + kTwoPi / 40) * (hz + 8));
                    if (RoadDistance(q0.x, q0.z) < roadHalfWidth + 2.0f || RoadDistance(q1.x, q1.z) < roadHalfWidth + 2.0f) continue;
                    q0.y = Height(q0.x, q0.z);
                    q1.y = Height(q1.x, q1.z);
                    Vector3 c[8] = {{q0.x - 0.25f, q0.y - 0.3f, q0.z}, {q0.x + 0.25f, q0.y - 0.3f, q0.z}, {q1.x + 0.25f, q1.y - 0.3f, q1.z}, {q1.x - 0.25f, q1.y - 0.3f, q1.z},
                                    {q0.x - 0.25f, q0.y + 0.7f, q0.z}, {q0.x + 0.25f, q0.y + 0.7f, q0.z}, {q1.x + 0.25f, q1.y + 0.7f, q1.z}, {q1.x - 0.25f, q1.y + 0.7f, q1.z}};
                    mb.Hexa(c, ColorScale(stone, 0.85f + 0.2f * HashF(k, 2, seed)));
                }
                for (int r = 0; r < 4; ++r)
                    for (int k = 0; k < 6; ++k) {
                        float gx2 = (k - 2.5f) * 1.6f + (r & 1) * 0.5f;
                        for (int sd = -1; sd <= 1; sd += 2) {
                            Vector3 q = f.P(sd * (hx + 3.0f + r * 1.5f), 0, gx2 * 1.4f);
                            float qy = Height(q.x, q.z);
                            Frame gf = MakeFrame(q.x, qy, q.z, yawLocal + kPi * 0.5f);
                            Bx(mb, gf, 0, 0.45f, 0, 0.32f, 0.45f, 0.07f, ColorScale(stone, 0.75f + 0.3f * HashF(r, k * sd, seed)));
                        }
                    }
            } else {
                Bx(mb, f, 0, hy * 2 + hx * 1.2f + 0.8f, hz - 0.4f, 0.5f, 0.6f, 0.5f, wall);
                mb.Cone(f.P(0, hy * 2 + hx * 1.2f + 1.4f, hz - 0.4f), f.P(0, hy * 2 + hx * 1.2f + 3.2f, hz - 0.4f), 0.7f, 6, roof, roof, true);
                Bx(mb, f, 0, 1.1f, hz + 0.04f, 0.6f, 1.1f, 0.05f, Rgb(80, 54, 36));
                obstacleBox(f, hx, hz, 5.0f);
            }
            AddPlanBox(p.x, p.z, yawLocal, hx + 0.5f, hz + 0.4f, hy * 2 + hx, roof);
            break;
        }
        // ----------------------------------------------------------------------------------------- mills and towers
        case PlaceKind::Windmill: {
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 4.0f), p.z, yawLocal);
            Color body = t.desert ? Rgb(210, 190, 160) : Rgb(226, 222, 212);
            Cyl(mb, f, {0, -1.0f, 0}, {0, 11.0f * s, 0}, 3.4f * s, 2.3f * s, 12, body, false, false);
            for (int k = 0; k < 3; ++k) Cyl(mb, f, {0, 3.0f + k * 3.0f, 0}, {0, 3.15f + k * 3.0f, 0}, 3.2f - k * 0.3f, 3.2f - k * 0.3f, 12, ColorScale(body, 0.85f), false, false);
            mb.Cone(f.P(0, 11.0f * s, 0), f.P(0, 14.0f * s, 0), 2.7f * s, 12, Rgb(80, 66, 54), Rgb(96, 80, 64), true);
            Bx(mb, f, 0, 1.2f, 3.3f * s, 0.6f, 1.2f, 0.1f, Rgb(70, 50, 36));
            Window(mb, &gl, f, 0, 6.5f, 2.9f * s, 0.6f, 0.8f, true, pal.trim, pal.glass, night);
            // four lattice sails, fixed at a jaunty angle
            Vector3 hub = f.P(0, 11.8f * s, 3.0f * s);
            float a0 = 0.35f + HashF((int)p.x, (int)p.z, seed) * 1.5f;
            Matrix sailRot = MatrixRotateY(yawLocal);
            for (int k = 0; k < 4; ++k) {
                float a = a0 + k * kPi * 0.5f;
                Vector3 dl{std::cos(a), std::sin(a), 0};
                Vector3 d = Vector3Transform(dl, sailRot);
                Vector3 tip = Vector3Add(hub, Vector3Scale(d, 10.0f * s));
                mb.Cylinder(hub, tip, 0.14f, 0.1f, 5, Rgb(90, 70, 50), false, false);
                Vector3 side = Vector3Transform({-std::sin(a), std::cos(a), 0}, sailRot);
                for (int r = 1; r <= 9; ++r) {
                    Vector3 q = Vector3Add(hub, Vector3Scale(d, r * 1.05f * s));
                    mb.Cylinder(q, Vector3Add(q, Vector3Scale(side, 1.6f * s)), 0.04f, 0.04f, 4, Rgb(220, 214, 200), false, false);
                }
                mb.Cylinder(Vector3Add(Vector3Add(hub, Vector3Scale(d, 1.0f * s)), Vector3Scale(side, 1.6f * s)),
                            Vector3Add(tip, Vector3Scale(side, 1.6f * s)), 0.05f, 0.05f, 4, Rgb(220, 214, 200), false, false);
            }
            AddObstacle(p.x, p.z, 3.4f * s, 12.0f, ObsKind::Rock);
            AddPlanBox(p.x, p.z, yawLocal, 3.3f * s, 3.3f * s, 14.0f, Rgb(80, 66, 54));
            break;
        }
        case PlaceKind::WindPump:
        case PlaceKind::WaterTower: {
            bool pump = p.kind == PlaceKind::WindPump;
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 3.0f), p.z, yawLocal);
            float h = (pump ? 10.0f : 9.0f) * s, w0 = pump ? 1.6f : 2.2f, w1 = pump ? 0.4f : 1.6f;
            Color steel = pump ? Rgb(150, 150, 146) : Rgb(120, 96, 72);
            for (int sx = -1; sx <= 1; sx += 2)
                for (int sz = -1; sz <= 1; sz += 2) Cyl(mb, f, {sx * w0, -0.3f, sz * w0}, {sx * w1, h, sz * w1}, 0.07f, 0.06f, 4, steel, false, false);
            for (int k = 0; k < 4; ++k) {
                float y0 = k * h / 4, y1 = (k + 1) * h / 4;
                float a = w0 + (w1 - w0) * y0 / h, b = w0 + (w1 - w0) * y1 / h;
                for (int sd = -1; sd <= 1; sd += 2) {
                    Cyl(mb, f, {-a, y0, sd * a}, {b, y1, sd * b}, 0.035f, 0.035f, 4, steel, false, false);
                    Cyl(mb, f, {sd * a, y0, -a}, {sd * b, y1, b}, 0.035f, 0.035f, 4, steel, false, false);
                }
            }
            if (pump) {
                // the many-bladed wheel and its tail vane
                Vector3 hub = f.P(0, h + 0.3f, 0.5f);
                for (int k = 0; k < 18; ++k) {
                    float a = k * kTwoPi / 18;
                    Vector3 d = Vector3Transform({std::cos(a), std::sin(a), 0}, MatrixRotateY(yawLocal));
                    Vector3 r0 = Vector3Add(hub, Vector3Scale(d, 0.5f)), r1 = Vector3Add(hub, Vector3Scale(d, 2.2f * s));
                    mb.Cylinder(r0, r1, 0.09f, 0.18f, 3, Rgb(196, 196, 190), false, false);
                }
                Cyl(mb, f, {0, h + 0.3f, 0.5f}, {0, h + 0.3f, -3.0f}, 0.07f, 0.05f, 4, steel, false, false);
                Bx(mb, f, 0, h + 0.5f, -3.0f, 0.03f, 0.7f, 1.0f, Rgb(200, 60, 40));
                // the tank and trough beside it
                Vector3 tc = f.P(3.5f, 0, 0);
                float ty = Height(tc.x, tc.z);
                mb.Cylinder({tc.x, ty - 0.2f, tc.z}, {tc.x, ty + 1.6f, tc.z}, 2.0f, 2.0f, 16, Rgb(150, 148, 140), false, true);
                AddObstacle(tc.x, tc.z, 2.1f, 1.6f, ObsKind::Metal);
            } else {
                Cyl(mb, f, {0, h, 0}, {0, h + 4.0f * s, 0}, 2.6f * s, 2.6f * s, 14, Rgb(150, 104, 70), true, false);
                mb.Cone(f.P(0, h + 4.0f * s, 0), f.P(0, h + 5.5f * s, 0), 2.8f * s, 14, Rgb(90, 80, 72), Rgb(96, 86, 78), true);
            }
            AddObstacle(p.x, p.z, w0 + 0.2f, h, ObsKind::Metal);
            AddPlanBox(p.x, p.z, yawLocal, w0, w0, h, steel);
            break;
        }
        case PlaceKind::WindTurbine: {
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 3.0f), p.z, yawLocal);
            float h = 62.0f * s;
            Color white = Rgb(232, 234, 236);
            Cyl(mb, f, {0, -1.0f, 0}, {0, 1.0f, 0}, 4.0f, 4.0f, 16, Rgb(150, 150, 148), false, true);
            Cyl(mb, f, {0, 0.5f, 0}, {0, h, 0}, 2.0f * s, 1.1f * s, 16, white, false, false);
            Bx(mb, f, 0, h + 1.2f * s, -1.0f * s, 1.3f * s, 1.3f * s, 4.0f * s, white);
            Cyl(mb, f, {0, h + 1.2f * s, 3.0f * s}, {0, h + 1.2f * s, 4.8f * s}, 1.0f * s, 0.2f, 10, white, false, true);
            float a0 = HashF((int)p.x, (int)p.z, seed) * kTwoPi;
            Vector3 hub = f.P(0, h + 1.2f * s, 3.6f * s);
            for (int k = 0; k < 3; ++k) {
                float a = a0 + k * kTwoPi / 3;
                Vector3 d = Vector3Transform({std::cos(a), std::sin(a), 0}, MatrixRotateY(yawLocal));
                Vector3 sd = Vector3Transform({-std::sin(a), std::cos(a), 0}, MatrixRotateY(yawLocal));
                Vector3 r0 = Vector3Add(hub, Vector3Scale(d, 0.8f));
                Vector3 r1 = Vector3Add(hub, Vector3Scale(d, 34.0f * s));
                Vector3 w = Vector3Scale(sd, 1.3f * s);
                Vector3 fw = Vector3Transform({0, 0, 0.12f}, MatrixRotateY(yawLocal));
                Vector3 c[8] = {Vector3Subtract(r0, Vector3Scale(w, 0.5f)), Vector3Add(r0, w), Vector3Add(r1, Vector3Scale(w, 0.15f)), Vector3Subtract(r1, Vector3Scale(w, 0.1f)),
                                Vector3Add(Vector3Subtract(r0, Vector3Scale(w, 0.5f)), fw), Vector3Add(Vector3Add(r0, w), fw), Vector3Add(Vector3Add(r1, Vector3Scale(w, 0.15f)), fw), Vector3Add(Vector3Subtract(r1, Vector3Scale(w, 0.1f)), fw)};
                mb.Hexa(c, white);
            }
            gl.Box(f.P(0, h + 2.6f * s, -1.0f * s), {0.25f, 0.2f, 0.25f}, Rgb(255, 40, 30));
            AddObstacle(p.x, p.z, 2.2f * s, h, ObsKind::Metal);
            AddPlanBox(p.x, p.z, yawLocal, 2.0f * s, 2.0f * s, h, white);
            break;
        }
        case PlaceKind::RadioMast:
        case PlaceKind::Lighthouse:
        case PlaceKind::Tower: {
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 4.0f), p.z, yawLocal);
            if (p.kind == PlaceKind::RadioMast) {
                float h = 48.0f * s, w = 1.1f;
                Color c0 = Rgb(200, 60, 44), c1 = Rgb(230, 230, 226);
                for (int k = 0; k < 3; ++k) {
                    float a = k * kTwoPi / 3;
                    Cyl(mb, f, {std::cos(a) * w, -0.5f, std::sin(a) * w}, {std::cos(a) * w * 0.6f, h, std::sin(a) * w * 0.6f}, 0.07f, 0.05f, 4, c1, false, false);
                }
                for (int seg = 0; seg < 16; ++seg) {
                    float y0 = seg * h / 16, y1 = (seg + 1) * h / 16;
                    Color c = (seg / 2) & 1 ? c0 : c1;
                    for (int k = 0; k < 3; ++k) {
                        float a = k * kTwoPi / 3, b = (k + 1) * kTwoPi / 3;
                        float r0 = w * (1.0f - 0.4f * y0 / h), r1 = w * (1.0f - 0.4f * y1 / h);
                        Cyl(mb, f, {std::cos(a) * r0, y0, std::sin(a) * r0}, {std::cos(b) * r1, y1, std::sin(b) * r1}, 0.03f, 0.03f, 3, c, false, false);
                    }
                }
                for (int k = 0; k < 3; ++k) {
                    // guy wires
                    float a = k * kTwoPi / 3 + 0.4f;
                    Vector3 g = f.P(std::cos(a) * 26.0f, 0, std::sin(a) * 26.0f);
                    g.y = Height(g.x, g.z);
                    mb.Cylinder(g, f.P(0, h * 0.75f, 0), 0.02f, 0.02f, 3, Rgb(60, 60, 60), false, false);
                    mb.Box({g.x, g.y + 0.3f, g.z}, {0.4f, 0.4f, 0.4f}, Rgb(140, 140, 136));
                }
                gl.Box(f.P(0, h + 0.3f, 0), {0.25f, 0.25f, 0.25f}, Rgb(255, 30, 20));
                gl.Box(f.P(0, h * 0.5f, 0), {0.2f, 0.2f, 0.2f}, Rgb(255, 30, 20));
                Bx(mb, f, 3.5f, 1.3f, 0, 1.6f, 1.3f, 2.2f, Rgb(170, 168, 160));  // equipment hut
                AddObstacle(p.x, p.z, 1.4f, h, ObsKind::Metal);
                AddPlanBox(p.x, p.z, yawLocal, 1.2f, 1.2f, h, c0);
            } else if (p.kind == PlaceKind::Lighthouse) {
                float h = 22.0f * s;
                for (int k = 0; k < 6; ++k) {
                    float y0 = k * h / 6, y1 = (k + 1) * h / 6;
                    Cyl(mb, f, {0, y0 - (k == 0 ? 1.0f : 0.0f), 0}, {0, y1, 0}, 3.0f - 1.2f * y0 / h, 3.0f - 1.2f * y1 / h, 14, (k & 1) ? Rgb(196, 40, 36) : Rgb(240, 238, 232), false, false);
                }
                Cyl(mb, f, {0, h, 0}, {0, h + 0.3f, 0}, 2.4f, 2.4f, 14, Rgb(40, 40, 40), true, true);
                gl.Cylinder(f.P(0, h + 0.3f, 0), f.P(0, h + 2.2f, 0), 1.3f, 1.3f, 10, Rgb(255, 236, 170), false, false);
                mb.Cone(f.P(0, h + 2.2f, 0), f.P(0, h + 3.6f, 0), 1.7f, 10, Rgb(40, 40, 40), Rgb(50, 50, 50), true);
                AddObstacle(p.x, p.z, 3.0f, h, ObsKind::Rock);
                AddPlanBox(p.x, p.z, yawLocal, 3.0f, 3.0f, h, Rgb(196, 40, 36));
            } else {
                // wooden lookout tower: four legs, cross bracing, a stair, a roofed platform
                float h = 14.0f * s, w = 2.2f;
                for (int sx = -1; sx <= 1; sx += 2)
                    for (int sz = -1; sz <= 1; sz += 2) Cyl(mb, f, {sx * w * 1.3f, -0.4f, sz * w * 1.3f}, {sx * w, h + 2.4f, sz * w}, 0.16f, 0.14f, 6, pal.wood, false, true);
                for (int k = 0; k < 4; ++k) {
                    float y0 = k * h / 4, y1 = (k + 1) * h / 4;
                    for (int sd = -1; sd <= 1; sd += 2) {
                        Cyl(mb, f, {-w * 1.25f, y0, sd * w * 1.2f}, {w * 1.2f, y1, sd * w * 1.15f}, 0.06f, 0.06f, 4, ColorScale(pal.wood, 0.85f), false, false);
                        Cyl(mb, f, {sd * w * 1.2f, y0, -w * 1.25f}, {sd * w * 1.15f, y1, w * 1.2f}, 0.06f, 0.06f, 4, ColorScale(pal.wood, 0.85f), false, false);
                    }
                }
                Bx(mb, f, 0, h, 0, w + 0.5f, 0.1f, w + 0.5f, pal.wood);
                for (int sd = -1; sd <= 1; sd += 2) {
                    Bx(mb, f, sd * (w + 0.45f), h + 0.6f, 0, 0.05f, 0.5f, w + 0.5f, ColorScale(pal.wood, 0.9f));
                    Bx(mb, f, 0, h + 0.6f, sd * (w + 0.45f), w + 0.5f, 0.5f, 0.05f, ColorScale(pal.wood, 0.9f));
                }
                Roof(mb, f, w + 0.4f, w + 0.4f, h + 2.4f, 1.6f, 0.4f, pal.roof[0], pal.wood);
                for (int k = 0; k < 20; ++k) {
                    // zig-zag stair
                    float y = k * h / 20;
                    float x = ((k / 5) & 1) ? w - 0.5f - (k % 5) * 0.75f : -w + 0.5f + (k % 5) * 0.75f;
                    Bx(mb, f, x, y + 0.2f, -w * 0.6f + (k / 5) * 0.05f, 0.4f, 0.04f, 0.5f, ColorScale(pal.wood, 0.8f));
                }
                AddObstacle(p.x, p.z, w * 1.3f, h, ObsKind::Wood);
                AddPlanBox(p.x, p.z, yawLocal, w + 0.5f, w + 0.5f, h + 3.0f, pal.roof[0]);
            }
            break;
        }
        case PlaceKind::Silo: {
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 6.0f), p.z, yawLocal);
            for (int k = 0; k < 3; ++k) {
                float x = (k - 1) * 5.2f * s, h = (12.0f + (k == 1 ? 3.0f : 0.0f)) * s;
                Color c = k == 1 ? Rgb(196, 198, 196) : Rgb(176, 178, 176);
                Cyl(mb, f, {x, -1.0f, 0}, {x, h, 0}, 2.5f * s, 2.5f * s, 16, c, false, false);
                for (int r = 1; r < 6; ++r) Cyl(mb, f, {x, r * h / 6, 0}, {x, r * h / 6 + 0.12f, 0}, 2.55f * s, 2.55f * s, 16, ColorScale(c, 0.8f), false, false);
                mb.Cone(f.P(x, h, 0), f.P(x, h + 1.8f * s, 0), 2.6f * s, 16, ColorScale(c, 1.05f), c, true);
                Cyl(mb, f, {x + 2.6f * s, 0.5f, 0}, {x + 2.6f * s, h, 0}, 0.05f, 0.05f, 4, Rgb(60, 60, 60), false, false);
                AddObstacle(f.P(x, 0, 0).x, f.P(x, 0, 0).z, 2.6f * s, h, ObsKind::Metal);
                AddPlanBox(f.P(x, 0, 0).x, f.P(x, 0, 0).z, yawLocal, 2.5f * s, 2.5f * s, h, c);
            }
            break;
        }
        case PlaceKind::Ruin: {
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 10.0f), p.z, yawLocal);
            Color stone = t.desert ? Rgb(176, 136, 100) : Rgb(132, 128, 120);
            // a broken keep and stretches of curtain wall with gaps
            for (int k = 0; k < 4; ++k) {
                float h = 9.0f - k * 1.7f;
                Bx(mb, f, k == 1 || k == 2 ? 3.6f : -3.6f, h * 0.5f - 0.5f, k < 2 ? 3.6f : -3.6f, 0.7f, h * 0.5f + 0.5f, 3.8f, ColorScale(stone, 0.9f + 0.06f * k));
            }
            Bx(mb, f, 0, 4.0f, 3.6f, 3.6f, 4.5f, 0.7f, stone);
            for (int k = -3; k <= 3; ++k) Bx(mb, f, k * 1.0f, 8.8f, 3.6f, 0.3f, 0.35f, 0.72f, (k & 1) ? stone : ColorScale(stone, 0.8f));
            Bx(mb, f, 0, 2.2f, 3.6f, 0.9f, 1.6f, 0.75f, Rgb(30, 28, 26));  // doorway
            for (int k = 0; k < 6; ++k) {
                float a = k * 1.1f;
                Vector3 q = f.P(std::cos(a) * 14.0f, 0, std::sin(a) * 11.0f);
                float hq = 1.0f + 2.5f * HashF(k, 5, seed);
                Frame wf = MakeFrame(q.x, Height(q.x, q.z), q.z, yawLocal + a + kPi * 0.5f);
                Bx(mb, wf, 0, hq * 0.5f - 0.4f, 0, 0.6f, hq * 0.5f + 0.4f, 3.0f, ColorScale(stone, 0.85f));
                AddObstacle(q.x, q.z, 2.0f, hq, ObsKind::Rock);
            }
            for (int k = 0; k < 14; ++k) {
                Vector3 q = f.P(rng.Range(-9.0f, 9.0f), 0, rng.Range(-9.0f, 9.0f));
                float r = rng.Range(0.3f, 0.8f);
                fol.Blob({q.x, Height(q.x, q.z) + r * 0.3f, q.z}, {r, r * 0.6f, r}, 0.3f, rng, ColorScale(stone, rng.Range(0.8f, 1.05f)));
            }
            obstacleBox(f, 4.4f, 4.4f, 9.0f, ObsKind::Rock);
            AddPlanBox(p.x, p.z, yawLocal, 4.4f, 4.4f, 9.0f, stone);
            break;
        }
        case PlaceKind::Arch: {
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 8.0f), p.z, yawLocal);
            Color rock = ColorMix(t.rock, t.peak, 0.5f);
            float span = 16.0f * s, h = 14.0f * s;
            for (int sd = -1; sd <= 1; sd += 2) {
                for (int k = 0; k < 6; ++k) {
                    float y = k * h / 6;
                    float r = 3.6f * s - k * 0.25f;
                    fol.Blob(f.P(sd * span * 0.5f + rng.Range(-0.6f, 0.6f), y, rng.Range(-0.5f, 0.5f)), {r, h / 7.0f, r * 0.9f}, 0.25f, rng, ColorScale(rock, rng.Range(0.85f, 1.1f)));
                }
                Vector3 w = f.P(sd * span * 0.5f, 0, 0);
                AddObstacle(w.x, w.z, 3.6f * s, h, ObsKind::Rock);
            }
            for (int k = 0; k <= 10; ++k) {
                float u = k / 10.0f;
                float x = -span * 0.5f + span * u;
                float y = h * (0.82f + 0.25f * std::sin(u * kPi));
                fol.Blob(f.P(x, y, rng.Range(-0.4f, 0.4f)), {2.4f * s, 1.6f * s, 2.6f * s}, 0.3f, rng, ColorScale(rock, rng.Range(0.85f, 1.1f)));
            }
            AddPlanBox(p.x, p.z, yawLocal, span * 0.5f + 3.0f, 3.0f, h, rock);
            break;
        }
        // ----------------------------------------------------------------------------------------- work places
        case PlaceKind::Sawmill: {
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 18.0f), p.z, yawLocal);
            Color shed = t.snowyTrees ? Rgb(120, 84, 56) : Rgb(150, 120, 86), steel = Rgb(120, 124, 128);
            // long open-sided mill shed on posts with a corrugated roof
            for (int k = -5; k <= 5; ++k)
                for (int sd = -1; sd <= 1; sd += 2) Bx(mb, f, sd * 5.0f, 2.5f, k * 2.6f, 0.15f, 2.5f, 0.15f, ColorScale(shed, 0.8f));
            Bx(mb, f, 5.0f, 2.5f, 0, 0.08f, 2.5f, 14.0f, shed);
            Roof(mb, f, 5.0f, 14.0f, 5.0f, 1.6f, 0.6f, Rgb(150, 152, 156), shed);
            if (t.snowyTrees) Roof(mb, f, 5.0f, 14.0f, 5.25f, 1.6f, 0.65f, Rgb(238, 242, 248), shed);
            // saw line inside: a conveyor bed and the head saw
            Bx(mb, f, -1.0f, 0.8f, 0, 0.7f, 0.15f, 12.0f, steel);
            for (int k = -10; k <= 10; k += 2) Cyl(mb, f, {-1.7f, 0.95f, (float)k}, {-0.3f, 0.95f, (float)k}, 0.12f, 0.12f, 6, Rgb(70, 72, 74), true, true);
            Bx(mb, f, -1.0f, 1.6f, 2.0f, 1.0f, 0.8f, 0.4f, Rgb(200, 150, 40));
            Cyl(mb, f, {-1.0f, 1.6f, 1.5f}, {-1.0f, 1.6f, 1.45f}, 0.9f, 0.9f, 14, Rgb(180, 180, 186), true, true);
            if (night) gl.Box(f.P(0, 4.6f, 0), {0.3f, 0.1f, 0.3f}, Rgb(255, 230, 190));
            obstacleBox(f, 5.2f, 14.0f, 6.0f, ObsKind::Wood);
            AddPlanBox(p.x, p.z, yawLocal, 5.6f, 14.6f, 7.0f, Rgb(150, 152, 156));
            // log yard: long stacks of trunks, a heap of sawdust and stacks of sawn boards
            for (int st = 0; st < 3; ++st) {
                Frame lf = MakeFrame(f.P(-14.0f, 0, -10.0f + st * 9.0f).x, f.o.y, f.P(-14.0f, 0, -10.0f + st * 9.0f).z, yawLocal + kPi * 0.5f);
                for (int r = 0; r < 4; ++r)
                    for (int k = 0; k < 7 - r; ++k) {
                        float z = (k - (6 - r) * 0.5f) * 0.62f;
                        Color lc = ColorScale(Rgb(150, 116, 80), 0.85f + 0.25f * HashF(k, r + st * 7, seed));
                        Cyl(mb, lf, {-6.0f, 0.3f + r * 0.54f, z}, {6.0f, 0.3f + r * 0.54f, z}, 0.3f, 0.28f, 7, lc, true, true);
                        Cyl(mb, lf, {6.0f, 0.3f + r * 0.54f, z}, {6.02f, 0.3f + r * 0.54f, z}, 0.27f, 0.25f, 7, Rgb(214, 180, 128), false, true);
                    }
                obstacleBox(lf, 6.0f, 2.2f, 2.2f, ObsKind::Wood);
                AddPlanBox(lf.o.x, lf.o.z, lf.yaw, 6.0f, 2.2f, 2.2f, Rgb(150, 116, 80));
            }
            {
                Vector3 hp = f.P(12.0f, 0, 8.0f);
                fol.Blob({hp.x, Height(hp.x, hp.z) + 0.6f, hp.z}, {4.0f, 2.2f, 3.6f}, 0.15f, rng, Rgb(214, 182, 128));
                AddObstacle(hp.x, hp.z, 3.6f, 2.0f, ObsKind::Hay);
                for (int b = 0; b < 3; ++b) {
                    Frame bf = MakeFrame(f.P(12.0f, 0, -6.0f + b * 4.0f).x, f.o.y, f.P(12.0f, 0, -6.0f + b * 4.0f).z, yawLocal);
                    for (int r = 0; r < 8; ++r) Bx(mb, bf, 0, 0.2f + r * 0.16f, 0, 1.2f, 0.06f, 2.4f, ColorScale(Rgb(222, 196, 150), 0.9f + 0.05f * (r & 1)));
                    for (int r = 0; r < 4; ++r) Bx(mb, bf, 0, 0.2f + r * 0.34f, 0, 1.25f, 0.03f, 0.05f, Rgb(90, 70, 50));
                    obstacleBox(bf, 1.2f, 2.4f, 1.5f, ObsKind::Wood);
                }
            }
            break;
        }
        case PlaceKind::TimberStack: {
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 6.0f), p.z, yawLocal);
            int rows = 4;
            for (int r = 0; r < rows; ++r)
                for (int k = 0; k < 9 - r; ++k) {
                    float x = (k - (8 - r) * 0.5f) * 0.5f;
                    Color lc = ColorScale(Rgb(140, 108, 74), 0.85f + 0.25f * HashF(k, r, seed + (int)p.x));
                    Cyl(mb, f, {x, 0.25f + r * 0.44f, -2.8f}, {x, 0.25f + r * 0.44f, 2.8f}, 0.24f, 0.22f, 7, lc, true, true);
                    Cyl(mb, f, {x, 0.25f + r * 0.44f, 2.8f}, {x, 0.25f + r * 0.44f, 2.82f}, 0.21f, 0.2f, 7, Rgb(214, 180, 128), false, true);
                    if (t.snowyTrees && r == rows - 1) Cyl(mb, f, {x, 0.45f + r * 0.44f, -2.8f}, {x, 0.45f + r * 0.44f, 2.8f}, 0.12f, 0.12f, 5, Rgb(236, 240, 248), false, false);
                }
            obstacleBox(f, 2.4f, 2.9f, 1.8f, ObsKind::Wood);
            AddPlanBox(p.x, p.z, yawLocal, 2.4f, 2.9f, 1.8f, Rgb(150, 116, 80));
            break;
        }
        case PlaceKind::ServicePark:
        case PlaceKind::Camp: {
            bool park = p.kind == PlaceKind::ServicePark;
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, park ? 18.0f : 8.0f), p.z, yawLocal);
            const Color teams[] = {Rgb(210, 30, 36), Rgb(30, 80, 190), Rgb(250, 190, 20), Rgb(30, 140, 70), Rgb(240, 240, 240), Rgb(40, 40, 46)};
            int n = park ? 4 : 5;
            for (int i = 0; i < n; ++i) {
                float x = (i - (n - 1) * 0.5f) * (park ? 10.0f : 6.0f);
                Color tc = teams[(i + (int)p.x) % 6];
                if (park) {
                    // team awning: a pop-up gazebo, a truck behind it, a car under it
                    Frame gf = MakeFrame(f.P(x, 0, 0).x, f.o.y, f.P(x, 0, 0).z, yawLocal);
                    for (int sx = -1; sx <= 1; sx += 2)
                        for (int sz = -1; sz <= 1; sz += 2) Cyl(mb, gf, {sx * 3.8f, 0, sz * 3.0f}, {sx * 3.8f, 2.7f, sz * 3.0f}, 0.05f, 0.05f, 4, Rgb(180, 180, 184));
                    mb.Cone(gf.P(0, 2.7f, 0), gf.P(0, 3.6f, 0), 5.0f, 4, tc, ColorScale(tc, 1.1f), true);
                    Bx(mb, gf, 0, 2.55f, 3.0f, 3.8f, 0.15f, 0.02f, tc);
                    Bx(mb, gf, 0, 1.4f, -3.0f, 3.8f, 1.3f, 0.03f, ColorScale(tc, 0.85f));
                    Frame tf = MakeFrame(gf.P(0, 0, -7.0f).x, f.o.y, gf.P(0, 0, -7.0f).z, yawLocal + kPi * 0.5f);
                    Bx(mb, tf, 0, 2.2f, -1.0f, 4.2f, 1.6f, 1.25f, Rgb(236, 236, 234));
                    Bx(mb, tf, 0, 2.2f, -1.0f, 4.22f, 0.35f, 1.27f, tc);
                    Bx(mb, tf, 0, 1.6f, 1.6f, 1.2f, 1.0f, 1.2f, tc);
                    Bx(mb, tf, 0, 2.1f, 2.4f, 1.1f, 0.45f, 0.4f, pal.glass);
                    for (int w = -1; w <= 1; w += 2)
                        for (float ax : {-2.6f, 0.5f, 1.8f}) Cyl(mb, tf, {w * 1.1f, 0.5f, ax}, {w * 1.3f, 0.5f, ax}, 0.5f, 0.5f, 10, Rgb(24, 24, 24), true, true);
                    obstacleBox(tf, 1.3f, 4.2f, 3.8f);
                    AddPlanBox(gf.o.x, gf.o.z, yawLocal, 4.0f, 3.2f, 3.6f, tc);
                    AddPlanBox(tf.o.x, tf.o.z, tf.yaw, 1.3f, 4.2f, 3.8f, Rgb(236, 236, 234));
                    // a toolbox trolley, tyres stacked against the awning wall
                    Bx(mb, gf, 2.8f, 0.5f, -2.4f, 0.4f, 0.5f, 0.3f, Rgb(200, 30, 30));
                    for (int r = 0; r < 4; ++r) Cyl(mb, gf, {-2.8f, 0.15f + r * 0.26f, -2.4f}, {-2.8f, 0.37f + r * 0.26f, -2.4f}, 0.34f, 0.34f, 10, Rgb(22, 22, 22), true, true);
                    if (night) gl.Box(gf.P(0, 2.5f, 0), {1.2f, 0.04f, 0.1f}, Rgb(255, 250, 240));
                } else {
                    // spectator tents, a car and folding chairs round a fire
                    Vector3 tp = f.P(x, 0, rng.Range(-2.0f, 2.0f));
                    if (RoadDistance(tp.x, tp.z) < roadHalfWidth + 3.5f) continue;  // no tent on the road
                    Frame tf = MakeFrame(tp.x, f.o.y, tp.z, yawLocal + rng.Range(-0.4f, 0.4f));
                    Vector3 a = tf.P(-1.1f, 0, -1.4f), b = tf.P(1.1f, 0, -1.4f), c = tf.P(0, 1.3f, -1.4f);
                    Vector3 a2 = tf.P(-1.1f, 0, 1.4f), b2 = tf.P(1.1f, 0, 1.4f), c2 = tf.P(0, 1.3f, 1.4f);
                    Vector3 in = tf.P(0, 0.4f, 0);
                    mb.QuadOut(a, c, c2, a2, in, tc);
                    mb.QuadOut(b, b2, c2, c, in, ColorScale(tc, 0.85f));
                    mb.TriOut(a, b, c, in, ColorScale(tc, 0.7f));
                    mb.TriOut(a2, c2, b2, in, ColorScale(tc, 0.7f));
                    if (RoadDistance(tf.o.x, tf.o.z) > roadHalfWidth + 6.0f) AddObstacle(tf.o.x, tf.o.z, 1.3f, 1.3f, ObsKind::Wood);
                }
            }
            if (!park) {
                Vector3 fp = f.P(0, 0, 5.0f);
                float fy = Height(fp.x, fp.z);
                for (int k = 0; k < 8; ++k) {
                    float a = k * kTwoPi / 8;
                    mb.Box({fp.x + std::cos(a) * 0.6f, fy + 0.1f, fp.z + std::sin(a) * 0.6f}, {0.18f, 0.12f, 0.18f}, Rgb(110, 106, 100));
                }
                gl.Cone({fp.x, fy + 0.05f, fp.z}, {fp.x, fy + 0.9f, fp.z}, 0.4f, 6, Rgb(255, 150, 50), Rgb(255, 220, 120), false);
                AddPlanBox(p.x, p.z, yawLocal, 14.0f, 4.0f, 1.3f, Rgb(200, 60, 50));
            } else {
                // flags along the front and a big banner gantry
                for (int k = -4; k <= 4; ++k) {
                    Vector3 q = f.P(k * 5.0f, 0, 6.0f);
                    float qy = Height(q.x, q.z);
                    mb.Cylinder({q.x, qy, q.z}, {q.x, qy + 4.5f, q.z}, 0.04f, 0.03f, 4, Rgb(200, 200, 204), false, false);
                    Frame ff = MakeFrame(q.x, qy, q.z, yawLocal);
                    Bx(mb, ff, 0.35f, 3.6f, 0, 0.35f, 0.9f, 0.01f, teams[(k + 4) % 6]);
                }
            }
            break;
        }
        case PlaceKind::Mine: {
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 14.0f), p.z, yawLocal);
            Color steel = Rgb(110, 84, 64);
            // headframe: two raking legs up to the sheave wheel over the shaft
            for (int sd = -1; sd <= 1; sd += 2) {
                Cyl(mb, f, {sd * 2.0f, 0, -2.0f}, {sd * 1.0f, 16.0f, 0}, 0.25f, 0.2f, 6, steel, false, false);
                Cyl(mb, f, {sd * 2.0f, 0, 2.0f}, {sd * 1.0f, 16.0f, 0}, 0.25f, 0.2f, 6, steel, false, false);
                Cyl(mb, f, {sd * 2.0f, 0, 8.0f}, {sd * 1.0f, 15.0f, 0.5f}, 0.22f, 0.18f, 6, steel, false, false);
            }
            for (int k = 1; k < 5; ++k) Bx(mb, f, 0, k * 3.2f, 0, 2.0f - k * 0.2f, 0.12f, 2.0f - k * 0.2f, steel);
            Cyl(mb, f, {-0.3f, 16.4f, 0}, {0.3f, 16.4f, 0}, 2.0f, 2.0f, 16, Rgb(70, 70, 72), true, true);
            Bx(mb, f, 0, 1.6f, 14.0f, 4.0f, 1.6f, 3.5f, Rgb(150, 120, 90));  // winding house
            Roof(mb, f, 4.0f, 3.5f, 3.2f, 1.4f, 0.4f, Rgb(140, 140, 140), Rgb(150, 120, 90));
            // spoil heap and an ore car on its rails
            Vector3 sp = f.P(-16.0f, 0, 4.0f);
            fol.Blob({sp.x, Height(sp.x, sp.z) + 1.5f, sp.z}, {8.0f, 5.0f, 7.0f}, 0.2f, rng, ColorMix(t.rock, t.dirt, 0.5f));
            AddObstacle(sp.x, sp.z, 7.0f, 5.0f, ObsKind::Rock);
            for (int k = -6; k <= 6; ++k) Bx(mb, f, k * 1.0f - 6.0f, 0.06f, 4.0f, 0.08f, 0.06f, 0.7f, pal.wood);
            for (int sd = -1; sd <= 1; sd += 2) Bx(mb, f, -6.0f, 0.15f, 4.0f + sd * 0.5f, 6.5f, 0.04f, 0.04f, Rgb(90, 90, 92));
            Bx(mb, f, -4.0f, 0.8f, 4.0f, 0.9f, 0.5f, 0.6f, Rgb(120, 70, 50));
            obstacleBox(f, 2.4f, 2.4f, 16.0f);
            AddPlanBox(p.x, p.z, yawLocal, 2.4f, 4.0f, 16.0f, steel);
            AddPlanBox(f.P(0, 0, 14.0f).x, f.P(0, 0, 14.0f).z, yawLocal, 4.0f, 3.5f, 4.0f, Rgb(140, 140, 140));
            break;
        }
        case PlaceKind::GasStation: {
            Frame f = MakeFrame(p.x, groundMin(p.x, p.z, 10.0f), p.z, yawLocal);
            Color brand = Rgb(30, 110, 60);
            for (int sx = -1; sx <= 1; sx += 2)
                for (int sz = -1; sz <= 1; sz += 2) Bx(mb, f, sx * 4.0f, 2.3f, sz * 2.4f, 0.2f, 2.3f, 0.2f, Rgb(220, 220, 216));
            Bx(mb, f, 0, 4.8f, 0, 5.5f, 0.3f, 3.6f, Rgb(240, 240, 236));
            Bx(mb, f, 0, 4.8f, 0, 5.52f, 0.12f, 3.62f, brand);
            for (int k = -1; k <= 1; k += 2) {
                Bx(mb, f, k * 1.6f, 0.9f, 0, 0.35f, 0.9f, 0.5f, Rgb(230, 230, 226));
                Bx(mb, f, k * 1.6f, 1.4f, 0.52f, 0.25f, 0.2f, 0.02f, Rgb(20, 30, 30));
                Bx(mb, f, k * 1.6f, 0.15f, 0, 0.8f, 0.15f, 1.4f, Rgb(190, 190, 186));
                AddObstacle(f.P(k * 1.6f, 0, 0).x, f.P(k * 1.6f, 0, 0).z, 0.6f, 1.8f, ObsKind::Metal);
            }
            gl.Box(f.P(0, 4.45f, 0), {3.0f, 0.03f, 0.2f}, Rgb(255, 252, 240));
            Bx(mb, f, 0, 1.8f, -9.0f, 4.5f, 1.8f, 3.0f, Rgb(226, 222, 212));
            Bx(mb, f, 0, 3.7f, -9.0f, 4.6f, 0.15f, 3.1f, brand);
            Window(mb, &gl, f, 0, 1.6f, -6.0f, 5.0f, 1.6f, true, Rgb(80, 80, 80), pal.glass, true);
            Vector3 sp = f.P(7.0f, 0, 2.0f);
            float sy = Height(sp.x, sp.z);
            mb.Cylinder({sp.x, sy, sp.z}, {sp.x, sy + 6.0f, sp.z}, 0.15f, 0.15f, 6, Rgb(150, 150, 150), false, false);
            Frame sf = MakeFrame(sp.x, sy, sp.z, yawLocal);
            Bx(mb, sf, 0, 6.8f, 0, 1.2f, 0.9f, 0.15f, brand);
            gl.Box(sf.P(0, 6.8f, 0.17f), {1.0f, 0.6f, 0.01f}, Rgb(220, 255, 220), &sf.xf);
            obstacleBox(f, 4.5f, 3.0f, 4.0f);
            AddPlanBox(p.x, p.z, yawLocal, 5.5f, 3.6f, 5.0f, Rgb(240, 240, 236));
            AddPlanBox(f.P(0, 0, -9.0f).x, f.P(0, 0, -9.0f).z, yawLocal, 4.5f, 3.0f, 3.8f, brand);
            break;
        }
        case PlaceKind::Trestle:
        case PlaceKind::Dam:
        case PlaceKind::SkiLift: {
            float dx = p.x2 - p.x, dz = p.z2 - p.z;
            float len = std::sqrt(dx * dx + dz * dz);
            if (len < 1.0f) break;
            float yaw = std::atan2(dx, dz);
            Vector3 dir{dx / len, 0, dz / len};
            Vector3 side{dir.z, 0, -dir.x};
            if (p.kind == PlaceKind::Trestle) {
                // a timber railway trestle: a level deck carried on braced bents, rails on top
                float deckY = std::max(Height(p.x, p.z), Height(p.x2, p.z2)) + 0.5f;
                int bents = (int)(len / 5.0f);
                for (int k = 0; k <= bents; ++k) {
                    Vector3 c{p.x + dir.x * len * k / bents, 0, p.z + dir.z * len * k / bents};
                    float g = Height(c.x, c.z);
                    if (deckY - g > 0.8f) {
                        for (int sd = -1; sd <= 1; sd += 2) {
                            Vector3 top = Vector3Add(c, Vector3Scale(side, sd * 1.4f));
                            Vector3 foot = Vector3Add(c, Vector3Scale(side, sd * (1.6f + (deckY - g) * 0.18f)));
                            mb.Cylinder({foot.x, g - 0.4f, foot.z}, {top.x, deckY - 0.4f, top.z}, 0.16f, 0.14f, 5, Rgb(96, 74, 54), false, false);
                        }
                        for (float y = g + 2.0f; y < deckY - 1.0f; y += 3.0f) {
                            Vector3 l = Vector3Add(c, Vector3Scale(side, -1.6f)), r = Vector3Add(c, Vector3Scale(side, 1.6f));
                            mb.Cylinder({l.x, y, l.z}, {r.x, y + 2.4f, r.z}, 0.07f, 0.07f, 4, Rgb(110, 86, 62), false, false);
                            mb.Cylinder({r.x, y, r.z}, {l.x, y + 2.4f, l.z}, 0.07f, 0.07f, 4, Rgb(110, 86, 62), false, false);
                        }
                        AddObstacle(c.x, c.z, 1.6f, deckY - g, ObsKind::Wood);
                    }
                }
                Frame f = MakeFrame((p.x + p.x2) * 0.5f, deckY, (p.z + p.z2) * 0.5f, yaw);
                Bx(mb, f, 0, -0.25f, 0, 1.6f, 0.25f, len * 0.5f, Rgb(90, 70, 52));
                for (int k = 0; k < (int)(len / 0.7f); ++k) Bx(mb, f, 0, 0.05f, -len * 0.5f + k * 0.7f, 1.3f, 0.06f, 0.12f, Rgb(80, 62, 46));
                for (int sd = -1; sd <= 1; sd += 2) Bx(mb, f, sd * 0.72f, 0.16f, 0, 0.04f, 0.06f, len * 0.5f, Rgb(140, 132, 126));
                AddPlanBox(f.o.x, f.o.z, yaw, 1.6f, len * 0.5f, deckY, Rgb(110, 86, 62));
            } else if (p.kind == PlaceKind::Dam) {
                // a concrete gravity dam with a crest walkway, spillway steps and a valve house
                float top = std::max(Height(p.x, p.z), Height(p.x2, p.z2)) + 0.5f;
                Frame f = MakeFrame((p.x + p.x2) * 0.5f, 0, (p.z + p.z2) * 0.5f, yaw);
                int segs = (int)(len / 6.0f);
                for (int k = 0; k < segs; ++k) {
                    float z0 = -len * 0.5f + len * k / segs, z1 = z0 + len / segs;
                    Vector3 cm = f.P(0, 0, (z0 + z1) * 0.5f);
                    float g = Height(cm.x, cm.z) - 6.0f;
                    Vector3 c[8] = {f.P(-6.0f, g, z0), f.P(2.5f, g, z0), f.P(2.5f, g, z1), f.P(-6.0f, g, z1),
                                    f.P(-1.5f, top, z0), f.P(1.5f, top, z0), f.P(1.5f, top, z1), f.P(-1.5f, top, z1)};
                    mb.Hexa(c, ColorScale(Rgb(176, 172, 162), 0.92f + 0.08f * (k & 1)));
                    Bx(mb, f, 1.4f, top + 0.6f, (z0 + z1) * 0.5f, 0.12f, 0.6f, (z1 - z0) * 0.5f, Rgb(150, 146, 138));
                    Bx(mb, f, -1.4f, top + 0.6f, (z0 + z1) * 0.5f, 0.12f, 0.6f, (z1 - z0) * 0.5f, Rgb(150, 146, 138));
                    AddObstacle(cm.x, cm.z, 3.0f, top - g, ObsKind::Rock);
                }
                Bx(mb, f, 0, top + 2.0f, len * 0.35f, 2.2f, 2.0f, 2.2f, Rgb(196, 190, 176));
                Roof(mb, f, 2.2f, 2.2f, top + 4.0f, 1.2f, 0.3f, Rgb(120, 60, 50), Rgb(196, 190, 176));
                gl.Box(f.P(0, top + 1.8f, 0), {0.15f, 0.15f, 0.15f}, Rgb(255, 230, 180));
                AddPlanBox(f.o.x, f.o.z, yaw, 3.0f, len * 0.5f, 10.0f, Rgb(176, 172, 162));
            } else {
                // a chair lift: towers every ~45 m, the haul rope both ways, chairs hanging off it, a station at each end
                int towers = std::max(2, (int)(len / 45.0f));
                std::vector<Vector3> heads;
                for (int k = 0; k <= towers; ++k) {
                    Vector3 c{p.x + dir.x * len * k / towers, 0, p.z + dir.z * len * k / towers};
                    float g = Height(c.x, c.z);
                    float th = (k == 0 || k == towers) ? 5.0f : 11.0f;
                    if (k > 0 && k < towers) {
                        mb.Cylinder({c.x, g - 0.5f, c.z}, {c.x, g + th, c.z}, 0.45f, 0.35f, 10, Rgb(150, 156, 160), false, false);
                        Vector3 l = Vector3Add(c, Vector3Scale(side, -2.6f)), r = Vector3Add(c, Vector3Scale(side, 2.6f));
                        mb.Cylinder({l.x, g + th, l.z}, {r.x, g + th, r.z}, 0.2f, 0.2f, 6, Rgb(110, 116, 120), true, true);
                        AddObstacle(c.x, c.z, 0.6f, th, ObsKind::Metal);
                    } else {
                        Frame sf = MakeFrame(c.x, g, c.z, yaw);
                        Bx(mb, sf, 0, 2.2f, k == 0 ? -3.0f : 3.0f, 4.0f, 2.2f, 3.0f, Rgb(140, 98, 62));
                        Roof(mb, sf, 4.0f, 3.0f, 4.4f, 1.4f, 0.6f, Rgb(80, 74, 70), Rgb(140, 98, 62));
                        Roof(mb, sf, 4.0f, 3.0f, 4.65f, 1.4f, 0.65f, Rgb(238, 242, 248), Rgb(140, 98, 62));
                        Cyl(mb, sf, {0, th, 0}, {0, th + 0.4f, 0}, 2.8f, 2.8f, 16, Rgb(90, 92, 96), true, true);
                        obstacleBox(sf, 4.0f, 3.0f, 4.0f);
                        AddPlanBox(c.x, c.z, yaw, 4.0f, 3.0f, 5.0f, Rgb(238, 242, 248));
                    }
                    heads.push_back({c.x, g + th - 0.3f, c.z});
                }
                for (int sd = -1; sd <= 1; sd += 2)
                    for (size_t k = 0; k + 1 < heads.size(); ++k) {
                        Vector3 a = Vector3Add(heads[k], Vector3Scale(side, sd * 2.4f)), b = Vector3Add(heads[k + 1], Vector3Scale(side, sd * 2.4f));
                        mb.Cylinder(a, b, 0.04f, 0.04f, 3, Rgb(40, 40, 40), false, false);
                        int chairs = (int)(Vector3Distance(a, b) / 14.0f);
                        for (int c = 1; c <= chairs; ++c) {
                            Vector3 q = Vector3Lerp(a, b, (float)c / (chairs + 1));
                            q.y -= 0.6f * std::sin(kPi * (float)c / (chairs + 1));
                            mb.Cylinder(q, {q.x, q.y - 2.0f, q.z}, 0.03f, 0.03f, 3, Rgb(60, 60, 60), false, false);
                            Frame cf = MakeFrame(q.x, q.y - 2.0f, q.z, yaw);
                            Bx(mb, cf, 0, -0.1f, 0, 1.1f, 0.06f, 0.3f, Rgb(40, 60, 140));
                            Bx(mb, cf, 0, 0.3f, -0.3f, 1.1f, 0.4f, 0.04f, Rgb(40, 60, 140));
                        }
                    }
                AddPlanBox((p.x + p.x2) * 0.5f, (p.z + p.z2) * 0.5f, yaw, 0.6f, len * 0.5f, 10.0f, Rgb(60, 60, 60));
            }
            break;
        }
    }
}

}  // namespace rally
