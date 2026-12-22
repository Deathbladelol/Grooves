// Dustline Rally - free roam: garage, walker, kiosk and event markers.
#include "freeroam.hpp"
#include "signtext.hpp"
#include "human.hpp"

#include <cstring>

#include "mesh_builder.hpp"
#include "rlgl.h"

namespace rally {

namespace {
const float kWallH = 5.2f;        // inside height of the garage
const float kDoorHalf = 6.2f;     // half width of the door opening
const float kBayX = 4.3f;         // bay centres either side of the middle
const float kBayZ = 0.6f;
const float kKioskZ = -6.2f;      // kiosk stands against the back wall, between the bays
const float kWalkerR = 0.32f;
constexpr unsigned char kSatin = 252, kRubber = 251, kFloorTag = 247;  // materials in the vertex alpha (lit shader)
}  // namespace

const char* FreeRoam::EventName(int e) {
    static const char* n[kEvCount] = {"STREET RACE", "TRACK RACE", "DRIFT COURSE", "RALLY STAGES"};
    return n[std::clamp(e, 0, kEvCount - 1)];
}

Color FreeRoam::EventColor(int e) {
    static const Color c[kEvCount] = {Rgb(255, 70, 160), Rgb(70, 170, 255), Rgb(255, 150, 30), Rgb(120, 230, 90)};
    return c[std::clamp(e, 0, kEvCount - 1)];
}

Vector3 FreeRoam::BayPos(int bay) const { return g.ToWorld({bay == 0 ? -kBayX : kBayX, 0.0f, kBayZ}); }
Vector3 FreeRoam::KioskPos() const { return g.ToWorld({0.0f, 0.0f, kKioskZ}); }

bool FreeRoam::InsideGarage(Vector3 p, float margin) const {
    if (!ready) return false;
    Vector3 l = g.ToLocal(p);
    return std::fabs(l.x) < g.halfW + margin && l.z > -g.halfD - margin && l.z < g.halfD + margin;
}

void FreeRoam::Unload() {
    if (!ready) return;
    for (Mesh* m : {&shell, &roof, &lights, &props, &drive})
        if (m->vertexCount > 0) UnloadMesh(*m);
    if (walker.vaoId || walker.vboId) UnloadMesh(walker);
    shell = roof = lights = props = drive = walker = Mesh{};
    markers.clear();
    wallA.clear();
    wallB.clear();
    ready = false;
}

void FreeRoam::Build(World& w) {
    Unload();
    if (!w.garage.on) return;
    g = w.garage;
    const float W = g.halfW, D = g.halfD;
    const float t = 0.25f;  // wall thickness
    Matrix xf = MatrixMultiply(MatrixRotateY(g.yaw), MatrixTranslate(g.pos.x, g.pos.y, g.pos.z));

    MeshBuilder sh, rf, gl, pr, dv;
    const Color graphite = Rgb(50, 54, 60), white = Rgb(216, 216, 211), steel = Rgb(176, 180, 186, kSatin), dark = Rgb(26, 28, 32);
    const Color signal = Rgb(236, 74, 38), clad = Rgb(66, 71, 78), line = Rgb(226, 226, 220);
    const bool night = w.theme && w.theme->night;
    auto V = [&](float x, float y, float z) { return Vector3Transform({x, y, z}, xf); };
    auto cyl = [&](MeshBuilder& mb, Vector3 p, Vector3 q, float r0, float r1, int n, Color c) {
        mb.Cylinder(V(p.x, p.y, p.z), V(q.x, q.y, q.z), r0, r1, n, c, true, true);
    };
    // a shape turned about an axis: profile of (distance along the axis, radius)
    auto lathe = [&](MeshBuilder& mb, Vector3 c, Vector3 ax, std::initializer_list<Vector2> prof, int seg, Color col) {
        ax = Vector3Normalize(ax);
        Vector3 u = Vector3Normalize(Vector3CrossProduct(ax, std::fabs(ax.y) > 0.8f ? Vector3{1, 0, 0} : Vector3{0, 1, 0})), v = Vector3CrossProduct(ax, u);
        Vector3 o = V(0, 0, 0);
        const Vector2* q = prof.begin();
        for (size_t i = 0; i + 1 < prof.size(); ++i) {
            Vector2 d{q[i + 1].x - q[i].x, q[i + 1].y - q[i].y};
            float l = std::max(1e-5f, Vector2Length(d));
            for (int k = 0; k < seg; ++k) {
                Vector3 p[4], n[4];
                for (int e = 0; e < 4; ++e) {
                    float t = kTwoPi * (k + (e == 1 || e == 2 ? 1 : 0)) / seg;
                    Vector2 g = q[i + (e >= 2 ? 1 : 0)];
                    Vector3 rd = Vector3Add(Vector3Scale(u, std::cos(t)), Vector3Scale(v, std::sin(t)));
                    p[e] = Vector3Transform(Vector3Add(c, Vector3Add(Vector3Scale(ax, g.x), Vector3Scale(rd, g.y))), xf);
                    n[e] = Vector3Normalize(Vector3Subtract(Vector3Transform(Vector3Add(Vector3Scale(rd, d.x / l), Vector3Scale(ax, -d.y / l)), xf), o));
                }
                Vector3 fn = Vector3CrossProduct(Vector3Subtract(p[1], p[0]), Vector3Subtract(p[2], p[0]));
                if (Vector3DotProduct(fn, n[0]) < 0) {
                    mb.TriN(p[0], p[2], p[1], n[0], n[2], n[1], col, col, col);
                    mb.TriN(p[0], p[3], p[2], n[0], n[3], n[2], col, col, col);
                } else {
                    mb.TriN(p[0], p[1], p[2], n[0], n[1], n[2], col, col, col);
                    mb.TriN(p[0], p[2], p[3], n[0], n[2], n[3], col, col, col);
                }
            }
        }
    };
    auto tyre = [&](Vector3 c, Vector3 ax, bool rim) {
        lathe(pr, c, ax, {{-0.09f, 0.215f}, {-0.112f, 0.25f}, {-0.112f, 0.295f}, {-0.09f, 0.322f}, {0.09f, 0.322f}, {0.112f, 0.295f}, {0.112f, 0.25f}, {0.09f, 0.215f}},
              24, Rgb(24, 24, 26, kRubber));
        lathe(pr, c, ax, {{0.09f, 0.215f}, {-0.09f, 0.215f}}, 20, rim ? steel : Rgb(16, 16, 17, kRubber));
        if (!rim) return;
        lathe(pr, c, ax, {{0.03f, 0.05f}, {0.045f, 0.0f}}, 12, steel);
        ax = Vector3Normalize(ax);
        Vector3 u = Vector3Normalize(Vector3CrossProduct(ax, {0, 1, 0})), v = Vector3CrossProduct(ax, u);
        for (int k = 0; k < 10; ++k) {
            float t = kTwoPi * k / 10;
            Vector3 rd = Vector3Add(Vector3Scale(u, std::cos(t)), Vector3Scale(v, std::sin(t)));
            Vector3 p0 = Vector3Add(c, Vector3Add(Vector3Scale(rd, 0.04f), Vector3Scale(ax, 0.03f))), p1 = Vector3Add(c, Vector3Add(Vector3Scale(rd, 0.212f), Vector3Scale(ax, 0.055f)));
            cyl(pr, p0, p1, 0.013f, 0.016f, 5, steel);
        }
    };
    // ---- floor: sealed, polished concrete, with thin bay lines and a walkway to the kiosk
    sh.Box({0, -0.2f, 0}, {W + 0.6f, 0.26f, D + 0.6f}, Rgb(150, 152, 153, kFloorTag), &xf);
    for (int b = 0; b < 2; ++b) {
        float cx = b == 0 ? -kBayX : kBayX;
        for (int e = -1; e <= 1; e += 2) sh.Box({cx + e * 1.75f, 0.0615f, kBayZ + 0.4f}, {0.035f, 0.002f, 3.4f}, line, &xf);
        sh.Box({cx, 0.0615f, kBayZ - 3.0f}, {1.785f, 0.002f, 0.035f}, line, &xf);
        sh.Box({cx, 0.0615f, kBayZ - 2.55f}, {0.9f, 0.002f, 0.05f}, signal, &xf);
    }
    // threshold drain across the door
    sh.Box({0, 0.062f, D - 0.35f}, {kDoorHalf, 0.003f, 0.11f}, Rgb(60, 62, 65, kSatin), &xf);
    for (float x = -kDoorHalf + 0.1f; x < kDoorHalf; x += 0.12f) sh.Box({x, 0.066f, D - 0.35f}, {0.018f, 0.002f, 0.085f}, Rgb(12, 12, 13), &xf);
    // ---- walls: graphite below, a thin signal line, white above; steel columns; cladding panels outside
    auto wall = [&](Vector3 c, Vector3 h, Vector3 in) {
        sh.Box(c, h, clad, &xf);
        float ox = in.x * (h.x + 0.012f), oz = in.z * (h.z + 0.012f);
        float px = in.x != 0 ? 0.012f : h.x - t, pz = in.z != 0 ? 0.012f : h.z - t;
        sh.Box({c.x + ox, 0.62f, c.z + oz}, {px, 0.56f, pz}, graphite, &xf);
        sh.Box({c.x + ox, 1.21f, c.z + oz}, {px + std::fabs(in.x) * 0.006f, 0.025f, pz + std::fabs(in.z) * 0.006f}, signal, &xf);
        sh.Box({c.x + ox, (1.235f + kWallH) * 0.5f, c.z + oz}, {px, (kWallH - 1.235f) * 0.5f, pz}, white, &xf);
        sh.Box({c.x + ox + in.x * 0.02f, 0.12f, c.z + oz + in.z * 0.02f}, {px, 0.06f, pz}, dark, &xf);
        // vertical seams in the white boarding
        float len = in.x != 0 ? h.z - t : h.x - t;
        for (float u = -len + 1.2f; u < len - 0.3f; u += 1.2f)
            sh.Box({c.x + ox + (in.x != 0 ? in.x * 0.0125f : u), 3.2f, c.z + oz + (in.z != 0 ? in.z * 0.0125f : u)},
                   {in.x != 0 ? 0.0015f : 0.004f, 1.95f, in.z != 0 ? 0.0015f : 0.004f}, Rgb(150, 150, 146), &xf);
        // cladding outside: standing seams, a concrete plinth
        for (float u = -len - t; u <= len + t; u += 0.45f)
            sh.Box({c.x - in.x * (h.x + 0.02f) + (in.x != 0 ? 0 : u), kWallH * 0.5f + 0.2f, c.z - in.z * (h.z + 0.02f) + (in.z != 0 ? 0 : u)},
                   {in.x != 0 ? 0.02f : 0.012f, kWallH * 0.5f - 0.2f, in.z != 0 ? 0.02f : 0.012f}, ColorScale(clad, 0.82f), &xf);
        sh.Box({c.x - in.x * (h.x + 0.03f), 0.2f, c.z - in.z * (h.z + 0.03f)}, {in.x != 0 ? 0.03f : h.x + 0.03f, 0.22f, in.z != 0 ? 0.03f : h.z + 0.03f}, Rgb(128, 127, 122), &xf);
    };
    wall({0, kWallH * 0.5f, -D}, {W + t, kWallH * 0.5f, t}, {0, 0, 1});
    wall({-W, kWallH * 0.5f, 0}, {t, kWallH * 0.5f, D}, {1, 0, 0});
    wall({W, kWallH * 0.5f, 0}, {t, kWallH * 0.5f, D}, {-1, 0, 0});
    float sideW = (W - kDoorHalf) * 0.5f;
    wall({-(kDoorHalf + sideW), kWallH * 0.5f, D}, {sideW + t, kWallH * 0.5f, t}, {0, 0, -1});
    wall({kDoorHalf + sideW, kWallH * 0.5f, D}, {sideW + t, kWallH * 0.5f, t}, {0, 0, -1});
    sh.Box({0, kWallH - 0.45f, D}, {kDoorHalf, 0.45f, t}, clad, &xf);                      // lintel
    sh.Box({0, kWallH - 0.45f, D - t - 0.013f}, {kDoorHalf, 0.45f, 0.012f}, white, &xf);
    for (int e = -1; e <= 1; e += 2) {
        // door surround, guide rails and a corner post painted for clearance
        sh.Box({e * (kDoorHalf + 0.06f), (kWallH - 0.9f) * 0.5f, D + 0.29f}, {0.10f, (kWallH - 0.9f) * 0.5f, 0.05f}, dark, &xf);
        sh.Box({e * (kDoorHalf - 0.04f), (kWallH - 0.9f) * 0.5f, D}, {0.04f, (kWallH - 0.9f) * 0.5f, 0.2f}, steel, &xf);
        for (int k = 0; k < 5; ++k) sh.Box({e * (kDoorHalf - 0.085f), 0.2f + k * 0.24f, D}, {0.008f, 0.12f, 0.255f}, k % 2 ? dark : Rgb(232, 186, 40), &xf);
    }
    sh.Box({0, kWallH - 0.95f, D + 0.29f}, {kDoorHalf + 0.16f, 0.06f, 0.05f}, dark, &xf);
    // the sectional door, rolled up under the ceiling
    for (int k = 0; k < 6; ++k) rf.Box({0, kWallH - 0.98f + 0.02f * k, D - 0.9f - k * 0.62f}, {kDoorHalf - 0.1f, 0.025f, 0.295f}, Rgb(196, 198, 200), &xf);
    for (int e = -1; e <= 1; e += 2) rf.Box({e * (kDoorHalf - 0.02f), kWallH - 0.95f, D - 2.4f}, {0.03f, 0.03f, 2.1f}, steel, &xf);
    // steel frame: columns against the side walls and open-web trusses under a dark ribbed roof
    for (int k = 0; k < 4; ++k) {
        float z = -D + 0.9f + k * (2 * D - 1.8f) / 3.0f;
        for (int e = -1; e <= 1; e += 2) {
            sh.Box({e * (W - 0.36f), kWallH * 0.5f, z}, {0.10f, kWallH * 0.5f, 0.012f}, graphite, &xf);
            for (int f = -1; f <= 1; f += 2) sh.Box({e * (W - 0.36f) + f * 0.10f, kWallH * 0.5f, z}, {0.01f, kWallH * 0.5f, 0.08f}, graphite, &xf);
        }
        rf.Box({0, kWallH - 0.10f, z}, {W - 0.3f, 0.035f, 0.05f}, graphite, &xf);
        rf.Box({0, kWallH - 0.52f, z}, {W - 0.3f, 0.03f, 0.04f}, graphite, &xf);
        for (int j = 0; j < 22; ++j) {
            float x0 = -W + 0.4f + j * (2 * W - 0.8f) / 22, x1 = x0 + (2 * W - 0.8f) / 22;
            cyl(rf, {x0, j % 2 ? kWallH - 0.12f : kWallH - 0.5f, z}, {x1, j % 2 ? kWallH - 0.5f : kWallH - 0.12f, z}, 0.016f, 0.016f, 5, graphite);
        }
    }
    rf.Box({0, kWallH + 0.17f, 0}, {W + t + 0.12f, 0.16f, D + t + 0.12f}, Rgb(74, 78, 84), &xf);
    for (float x = -W + 0.2f; x < W; x += 0.3f) rf.Box({x, kWallH - 0.005f, 0}, {0.09f, 0.02f, D - 0.2f}, Rgb(92, 95, 99), &xf);
    // parapet cap and gutter
    for (int e = -1; e <= 1; e += 2) {
        rf.Box({e * (W + t + 0.08f), kWallH + 0.42f, 0}, {0.09f, 0.12f, D + t + 0.17f}, dark, &xf);
        rf.Box({0, kWallH + 0.42f, e * (D + t + 0.08f)}, {W + t + 0.17f, 0.12f, 0.09f}, dark, &xf);
        cyl(sh, {e * (W + 0.05f), 0.2f, D + 0.36f}, {e * (W + 0.05f), kWallH + 0.3f, D + 0.36f}, 0.045f, 0.045f, 8, dark);
    }
    // light: long tubes hung over each bay and over the middle
    const Color tube = Rgb(255, 249, 238);
    for (int i = -1; i <= 1; ++i)
        for (int e = -1; e <= 1; e += 2) {
            float x = i * kBayX + e * (i ? 1.15f : 0.7f);
            gl.Box({x, kWallH - 0.86f, 0.1f}, {0.035f, 0.02f, 4.2f}, tube, &xf);
            rf.Box({x, kWallH - 0.81f, 0.1f}, {0.055f, 0.03f, 4.25f}, Rgb(196, 198, 200), &xf);
            for (int q = -1; q <= 1; q += 2) cyl(rf, {x, kWallH - 0.79f, q * 3.2f}, {x, kWallH, q * 3.2f}, 0.006f, 0.006f, 4, dark);
        }
    // clerestory windows in the side walls
    for (int e = -1; e <= 1; e += 2)
        for (int k = -1; k <= 1; ++k) {
            float z = k * 4.0f - 0.2f, x = e * (W - t - 0.03f);
            sh.Box({x, 3.95f, z}, {0.03f, 0.48f, 1.45f}, dark, &xf);
            (night ? sh : gl).Box({x - e * 0.012f, 3.95f, z}, {0.025f, 0.42f, 1.39f}, night ? Rgb(18, 24, 34) : Rgb(188, 208, 228), &xf);
            for (int q = -1; q <= 1; ++q) sh.Box({x - e * 0.03f, 3.95f, z + q * 0.7f}, {0.02f, 0.44f, 0.02f}, dark, &xf);
        }
    // ---- back wall: fitted cabinets with a steel worktop, wall units, and a tool board over them
    for (int e = -1; e <= 1; e += 2) {
        float x0 = e * 4.9f;
        for (int k = 0; k < 5; ++k) {
            float x = x0 + (k - 2) * 1.12f;
            pr.Box({x, 0.52f, -D + 0.60f}, {0.545f, 0.42f, 0.33f}, k == 2 ? signal : graphite, &xf);
            int nd = k % 2 ? 4 : 2;
            for (int d = 0; d < nd; ++d) {
                float y = 0.14f + (d + 0.5f) * 0.78f / nd;
                pr.Box({x, y, -D + 0.94f}, {0.525f, 0.39f / nd - 0.008f, 0.012f}, k == 2 ? Rgb(214, 62, 30) : Rgb(62, 66, 73), &xf);
                pr.Box({x, y + 0.39f / nd - 0.05f, -D + 0.965f}, {0.40f, 0.012f, 0.014f}, steel, &xf);
            }
        }
        pr.Box({x0, 0.965f, -D + 0.62f}, {2.84f, 0.025f, 0.38f}, steel, &xf);
        pr.Box({x0, 1.9f, -D + 0.29f}, {2.8f, 0.55f, 0.012f}, Rgb(92, 96, 102), &xf);  // tool board
        for (int k = 0; k < 13; ++k) {
            // spanners by size, then screwdrivers and hammers
            float x = x0 - 2.5f + k * 0.4f, y = 2.2f;
            Color tc = steel;
            if (k < 7) {
                float l = 0.13f + 0.022f * k;
                pr.Box({x, y - l, -D + 0.32f}, {0.014f, l, 0.008f}, tc, &xf);
                lathe(pr, {x, y - 2 * l, -D + 0.32f}, {0, 0, 1}, {{-0.01f, 0.018f}, {-0.01f, 0.036f}, {0.01f, 0.036f}, {0.01f, 0.018f}}, 10, tc);
                pr.Box({x - 0.02f, y + 0.02f, -D + 0.32f}, {0.012f, 0.035f, 0.009f}, tc, &xf);
                pr.Box({x + 0.02f, y + 0.02f, -D + 0.32f}, {0.012f, 0.035f, 0.009f}, tc, &xf);
            } else if (k < 11) {
                cyl(pr, {x, y, -D + 0.33f}, {x, y - 0.13f, -D + 0.33f}, 0.020f, 0.017f, 8, k % 2 ? signal : Rgb(210, 170, 40));
                cyl(pr, {x, y - 0.13f, -D + 0.33f}, {x, y - 0.33f, -D + 0.33f}, 0.006f, 0.006f, 6, tc);
            } else {
                cyl(pr, {x, y - 0.42f, -D + 0.33f}, {x, y, -D + 0.33f}, 0.016f, 0.014f, 7, Rgb(150, 110, 70));
                pr.Box({x, y, -D + 0.33f}, {0.075f, 0.026f, 0.024f}, tc, &xf);
            }
        }
        // on the worktop: cans, bottles, a parts bin
        static const Color cans[] = {Rgb(206, 60, 36), Rgb(40, 92, 160), Rgb(228, 190, 50), Rgb(52, 120, 74), Rgb(226, 226, 220), Rgb(34, 36, 40)};
        for (int k = 0; k < 9; ++k) {
            float x = x0 + e * (0.5f + k * 0.17f + (k % 3) * 0.05f), z = -D + 0.44f + (k % 2) * 0.12f, h = k % 3 == 0 ? 0.24f : 0.19f;
            cyl(pr, {x, 0.99f, z}, {x, 0.99f + h, z}, 0.034f, 0.034f, 12, cans[k % 6]);
            cyl(pr, {x, 0.99f + h, z}, {x, 1.03f + h, z}, 0.020f, 0.016f, 8, k % 2 ? steel : dark);
        }
        for (int k = 0; k < 3; ++k) {
            pr.Box({x0 - e * (0.6f + k * 0.48f), 1.06f, -D + 0.5f}, {0.2f, 0.07f, 0.15f}, k == 1 ? Rgb(40, 92, 160) : signal, &xf);
            pr.Box({x0 - e * (0.6f + k * 0.48f), 1.125f, -D + 0.5f}, {0.18f, 0.008f, 0.13f}, dark, &xf);
        }
        // wall units above the board
        for (int k = 0; k < 4; ++k) {
            float x = x0 + (k - 1.5f) * 1.38f;
            pr.Box({x, 2.95f, -D + 0.45f}, {0.67f, 0.36f, 0.2f}, graphite, &xf);
            pr.Box({x, 2.95f, -D + 0.66f}, {0.655f, 0.345f, 0.01f}, Rgb(62, 66, 73), &xf);
            pr.Box({x, 2.63f, -D + 0.675f}, {0.3f, 0.01f, 0.012f}, steel, &xf);
        }
        gl.Box({x0, 2.575f, -D + 0.42f}, {2.7f, 0.008f, 0.03f}, tube, &xf);  // strip light over the bench
    }
    // left wall: a timber workbench with a vice, a compressor and an air line
    pr.Box({-W + 0.72f, 0.93f, -2.0f}, {0.4f, 0.04f, 1.9f}, Rgb(150, 112, 74), &xf);
    for (int e = -1; e <= 1; e += 2)
        for (int q = -1; q <= 1; q += 2) pr.Box({-W + 0.72f + q * 0.33f, 0.47f, -2.0f + e * 1.8f}, {0.04f, 0.42f, 0.04f}, graphite, &xf);
    pr.Box({-W + 0.72f, 0.28f, -2.0f}, {0.36f, 0.015f, 1.8f}, Rgb(98, 102, 108), &xf);
    pr.Box({-W + 0.95f, 1.05f, -1.0f}, {0.07f, 0.08f, 0.10f}, Rgb(40, 84, 140), &xf);
    pr.Box({-W + 1.08f, 1.12f, -1.0f}, {0.03f, 0.06f, 0.10f}, steel, &xf);
    cyl(pr, {-W + 0.9f, 1.06f, -1.0f}, {-W + 1.34f, 1.06f, -1.0f}, 0.016f, 0.016f, 8, steel);
    cyl(pr, {-W + 1.33f, 1.06f, -1.12f}, {-W + 1.33f, 1.06f, -0.88f}, 0.008f, 0.008f, 6, steel);
    for (int k = 0; k < 3; ++k) pr.Box({-W + 0.72f, 0.42f, -3.2f + k * 1.1f}, {0.26f, 0.13f, 0.36f}, k == 1 ? signal : Rgb(70, 74, 80), &xf);
    lathe(pr, {-W + 0.95f, 0.62f, 2.4f}, {0, 0, 1}, {{-0.62f, 0.0f}, {-0.60f, 0.16f}, {-0.5f, 0.25f}, {0.5f, 0.25f}, {0.60f, 0.16f}, {0.62f, 0.0f}}, 20, signal);
    pr.Box({-W + 0.95f, 1.0f, 2.3f}, {0.15f, 0.14f, 0.2f}, Rgb(44, 47, 52), &xf);
    lathe(pr, {-W + 0.95f, 1.0f, 2.68f}, {0, 0, 1}, {{0.0f, 0.0f}, {0.0f, 0.17f}, {0.05f, 0.17f}, {0.05f, 0.0f}}, 16, dark);
    for (int e = -1; e <= 1; e += 2) pr.Box({-W + 0.95f, 0.22f, 2.4f + e * 0.4f}, {0.17f, 0.16f, 0.03f}, dark, &xf);
    for (int k = 0; k < 4; ++k)
        lathe(pr, {-W + 0.42f, 2.1f, 2.4f}, {1, 0, 0}, {{-0.05f + k * 0.03f, 0.20f}, {-0.035f + k * 0.03f, 0.225f}, {-0.02f + k * 0.03f, 0.20f}}, 20, Rgb(38, 100, 170));
    cyl(pr, {-W + 0.32f, 2.1f, 2.4f}, {-W + 0.56f, 2.1f, 2.4f}, 0.05f, 0.05f, 10, steel);
    // right wall: a rack of tyres on rims, a stack on the floor, fire extinguisher, jerry cans
    for (int row = 0; row < 3; ++row) {
        float y = 0.42f + row * 0.86f;
        for (int k = 0; k < 6; ++k) tyre({W - 0.72f, y + 0.02f, -4.9f + k * 0.72f}, {-1.0f, 0, 0}, row != 1);
        for (int q = -1; q <= 1; q += 2) cyl(pr, {W - 0.72f + q * 0.17f, y - 0.27f, -5.35f}, {W - 0.72f + q * 0.17f, y - 0.27f, -0.85f}, 0.02f, 0.02f, 6, graphite);
    }
    for (int e = 0; e < 3; ++e)
        for (int q = -1; q <= 1; q += 2) pr.Box({W - 0.72f + q * 0.28f, 1.32f, -5.35f + e * 2.25f}, {0.025f, 1.26f, 0.025f}, graphite, &xf);
    for (int k = 0; k < 4; ++k) tyre({W - 0.95f, 0.18f + k * 0.228f, 1.6f}, {0, 1, 0}, k == 3);
    lathe(pr, {W - 0.45f, 0.95f, 3.4f}, {0, 1, 0}, {{0.0f, 0.0f}, {0.0f, 0.075f}, {0.42f, 0.075f}, {0.48f, 0.035f}, {0.54f, 0.03f}, {0.54f, 0.0f}}, 16, Rgb(200, 30, 26));
    pr.Box({W - 0.45f, 1.5f, 3.4f}, {0.02f, 0.03f, 0.07f}, dark, &xf);
    for (int k = 0; k < 3; ++k) {
        pr.Box({W - 0.6f, 0.30f, 4.4f + k * 0.3f}, {0.18f, 0.23f, 0.08f}, k == 1 ? Rgb(196, 40, 30) : Rgb(70, 84, 56), &xf);
        pr.Box({W - 0.6f, 0.56f, 4.4f + k * 0.3f}, {0.10f, 0.015f, 0.05f}, dark, &xf);
    }
    // a trolley jack and a tool trolley on castors between the bays
    pr.Box({1.5f, 0.56f, -3.0f}, {0.24f, 0.36f, 0.34f}, signal, &xf);
    for (int d = 0; d < 4; ++d) pr.Box({1.5f, 0.31f + d * 0.17f, -2.655f}, {0.22f, 0.075f, 0.01f}, Rgb(214, 62, 30), &xf);
    for (int d = 0; d < 4; ++d) pr.Box({1.5f, 0.36f + d * 0.17f, -2.64f}, {0.17f, 0.008f, 0.01f}, steel, &xf);
    pr.Box({1.5f, 0.935f, -3.0f}, {0.25f, 0.015f, 0.35f}, dark, &xf);
    for (int e = -1; e <= 1; e += 2)
        for (int q = -1; q <= 1; q += 2) cyl(pr, {1.5f + e * 0.19f - 0.015f, 0.12f, -3.0f + q * 0.28f}, {1.5f + e * 0.19f + 0.015f, 0.12f, -3.0f + q * 0.28f}, 0.055f, 0.055f, 12, Rgb(22, 22, 24, kRubber));
    // ---- the kiosk: a slim stand with a tilted screen
    Matrix kx = MatrixMultiply(MatrixMultiply(MatrixRotateX(-0.42f), MatrixTranslate(0, 1.18f, kKioskZ + 0.05f)), xf);
    pr.Box({0, 0.08f, kKioskZ}, {0.34f, 0.02f, 0.26f}, dark, &xf);
    pr.Box({0, 0.6f, kKioskZ - 0.02f}, {0.09f, 0.52f, 0.05f}, steel, &xf);
    pr.Box({0, 0, 0}, {0.50f, 0.31f, 0.025f}, dark, &kx);
    gl.Box({0, 0, 0.026f}, {0.475f, 0.285f, 0.002f}, Rgb(24, 34, 46), &kx);
    gl.Box({-0.29f, 0.235f, 0.030f}, {0.16f, 0.018f, 0.001f}, Rgb(240, 244, 248), &kx);
    for (int k = 0; k < 5; ++k) {
        gl.Box({-0.23f, 0.15f - k * 0.085f, 0.030f}, {0.22f, 0.032f, 0.001f}, k == 1 ? signal : Rgb(58, 76, 96), &kx);
        gl.Box({0.24f, -0.06f - k * 0.045f, 0.030f}, {0.18f * (0.55f + 0.1f * ((k * 3) % 5)), 0.008f, 0.001f}, Rgb(226, 232, 238), &kx);
    }
    gl.Box({0.24f, 0.10f, 0.030f}, {0.19f, 0.10f, 0.001f}, Rgb(70, 112, 150), &kx);
    // ---- forecourt: paving draped over the ground from the door to the kerb
    {
        const float x0 = -(W + 3.4f), x1 = W + 3.4f, z0 = D + 0.45f, z1 = D + g.driveLen + 0.15f;
        const int nx = 26, nz = 11;
        auto P = [&](int i, int j) {
            Vector3 l{x0 + (x1 - x0) * i / nx, 0, z0 + (z1 - z0) * j / nz};
            Vector3 p = g.ToWorld(l);
            float h = -1e9f;
            for (int a = -1; a <= 1; ++a)
                for (int c = -1; c <= 1; ++c) h = std::max(h, w.Height(p.x + a * 0.8f, p.z + c * 0.8f));
            float edge = SmoothStep(0.0f, 0.12f, 1.0f - (float)j / nz);
            p.y = std::max(h, g.pos.y - 0.05f) + 0.03f + 0.03f * edge;
            return p;
        };
        for (int i = 0; i < nx; ++i)
            for (int j = 0; j < nz; ++j) {
                Vector3 a = P(i, j), b2 = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
                float lx = x0 + (x1 - x0) * (i + 0.5f) / nx;
                bool lane = std::fabs(lx) < kDoorHalf;
                dv.QuadOut(a, b2, c, d, Vector3Add(a, {0, -5, 0}), lane ? Rgb(148, 147, 143) : Rgb(166, 164, 158));
            }
        // clipped hedges in steel planters either side of the door, bollards at the drive edges
        for (int e = -1; e <= 1; e += 2) {
            float x = e * (kDoorHalf + 1.55f), z = D + 0.95f;
            sh.Box({x, 0.36f, z}, {1.0f, 0.36f, 0.34f}, dark, &xf);
            sh.Box({x, 0.735f, z}, {1.02f, 0.018f, 0.36f}, steel, &xf);
            for (int k = 0; k < 2; ++k) {
                float zz = D + 3.4f + k * 3.2f, xx = e * (kDoorHalf + 0.5f);
                cyl(sh, {xx, 0, zz}, {xx, 0.92f, zz}, 0.075f, 0.075f, 14, dark);
                cyl(sh, {xx, 0.76f, zz}, {xx, 0.84f, zz}, 0.077f, 0.077f, 14, signal);
                Vector3 q = g.ToWorld({xx, 0, zz});
                w.AddSolid(q.x, q.z, 0.14f, 0.9f, ObsKind::Metal);
            }
            // wall lamps washing the cladding
            sh.Box({x, 3.55f, D + 0.36f}, {0.09f, 0.16f, 0.08f}, dark, &xf);
            gl.Box({x, 3.385f, D + 0.37f}, {0.07f, 0.004f, 0.06f}, Rgb(255, 222, 170), &xf);
        }
    }
    // ---- the name over the door, solid lit letters on a dark board
    {
        const float h = 0.52f, half = SignWidth("DUSTLINE", h) * 0.5f;
        sh.Box({0, kWallH - 0.44f, D + 0.27f}, {half + 0.4f, 0.42f, 0.03f}, Rgb(20, 21, 24), &xf);
        SignText(gl, xf, "DUSTLINE", 0, kWallH - 0.44f, D + 0.33f, h, Rgb(255, 250, 242));
    }
    // the tubes light the room
    if (w.lights.size() > 0 || !night)
        for (int i = -1; i <= 1; ++i)
            for (int e = -1; e <= 1; e += 2) w.lights.push_back({V(i * 4.6f, kWallH - 1.2f, e * 2.6f), {1.0f, 0.96f, 0.9f}, night ? 5.0f : 9.0f});
    drive = dv.Build();

    shell = sh.Build();
    roof = rf.Build();
    lights = gl.Build();
    props = pr.Build();

    // walls as segments for walking, and as solid circles so cars bounce off them
    auto seg = [&](Vector3 a, Vector3 b) {
        Vector3 wa = g.ToWorld(a), wb = g.ToWorld(b);
        wallA.push_back({wa.x, wa.z});
        wallB.push_back({wb.x, wb.z});
        float len = Vector3Distance(wa, wb);
        int cnt = std::max(1, (int)(len / 0.9f));
        for (int k = 0; k <= cnt; ++k) {
            Vector3 p = Vector3Lerp(wa, wb, (float)k / cnt);
            w.AddSolid(p.x, p.z, 0.45f, kWallH, ObsKind::Metal);
        }
    };
    seg({-W, 0, -D}, {W, 0, -D});
    seg({-W, 0, -D}, {-W, 0, D});
    seg({W, 0, -D}, {W, 0, D});
    seg({-W, 0, D}, {-kDoorHalf, 0, D});
    seg({kDoorHalf, 0, D}, {W, 0, D});
    // kiosk and workbench block walking too (cars never get that far back)
    seg({-0.4f, 0, kKioskZ - 0.3f}, {0.4f, 0, kKioskZ - 0.3f});
    seg({-0.4f, 0, kKioskZ + 0.3f}, {0.4f, 0, kKioskZ + 0.3f});
    seg({-W + 1.05f, 0, -4.2f}, {-W + 1.05f, 0, 0.2f});
    seg({-W, 0, -D + 0.85f}, {W, 0, -D + 0.85f});

    // event markers: pull-offs at the roadside, spread round the city loop, the street race close to home
    markers.clear();
    int n = w.SampleCount();
    int home = w.FindNearest(g.doorWorld, 0, -1);
    const float fr[kEvCount] = {0.06f, 0.3f, 0.55f, 0.78f};
    for (int e = 0; e < kEvCount; ++e) {
        bool placed = false;
        for (int tries = 0; tries < 40 && !placed; ++tries) {
            int i = home + (int)(fr[e] * n) + tries * 3;
            const TrackSample& s = w.Sample(i);
            for (int side = 1; side >= -1 && !placed; side -= 2) {
                Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, side * (w.roadHalfWidth + 4.5f)));
                bool free = true;
                w.ForEachObstacleNear(p.x, p.z, 6.0f, [&](const Obstacle& o) {
                    float dx = o.x - p.x, dz = o.z - p.z;
                    if (dx * dx + dz * dz < (o.r + 3.5f) * (o.r + 3.5f)) free = false;
                });
                if (!free || InsideGarage(p, 6.0f)) continue;
                p.y = w.Height(p.x, p.z);
                markers.push_back({p, e});
                placed = true;
            }
        }
    }
    ready = true;
    Place(g.ToWorld({0, 0, -3.6f}), g.yaw);
}

void FreeRoam::Place(Vector3 p, float facingYaw) {
    pos = p;
    yaw = facingYaw;
    speed = 0;
    camYaw = facingYaw;
    camY = p.y + 2.0f;
}

void FreeRoam::Walk(const World& w, const WalkInput& in, float dt, const std::vector<Solid>& extra) {
    float turnRate = 2.6f;
    yaw += -in.turn * turnRate * dt;
    float target = in.move * (in.run ? 6.5f : 2.6f);
    if (in.move < 0) target *= 0.6f;
    speed = Approach(speed, target, 14.0f * dt);
    Vector3 fwd{std::sin(yaw), 0, std::cos(yaw)};
    Vector3 next = Vector3Add(pos, Vector3Scale(fwd, speed * dt));
    // walls: push the walker's circle out of every segment
    for (int it = 0; it < 2; ++it) {
        for (size_t k = 0; k < wallA.size(); ++k) {
            Vector2 a = wallA[k], b = wallB[k];
            Vector2 ab = Vector2Subtract(b, a);
            float tt = Clampf(Vector2DotProduct(Vector2Subtract({next.x, next.z}, a), ab) / std::max(Vector2DotProduct(ab, ab), 1e-6f), 0, 1);
            Vector2 c = Vector2Add(a, Vector2Scale(ab, tt));
            Vector2 d = Vector2Subtract({next.x, next.z}, c);
            float dl = Vector2Length(d);
            float minD = kWalkerR + 0.15f;
            if (dl < minD) {
                Vector2 nrm = dl > 1e-4f ? Vector2Scale(d, 1.0f / dl) : Vector2{-ab.y, ab.x};
                next.x = c.x + nrm.x * minD;
                next.z = c.y + nrm.y * minD;
            }
        }
        auto push = [&](float ox, float oz, float r) {
            float dx = next.x - ox, dz = next.z - oz;
            float dd = std::sqrt(dx * dx + dz * dz), minD = r + kWalkerR;
            if (dd < minD && dd > 1e-4f) {
                next.x = ox + dx / dd * minD;
                next.z = oz + dz / dd * minD;
            }
        };
        for (const Solid& s : extra) push(s.x, s.z, s.r);
        w.ForEachObstacleNear(next.x, next.z, 3.0f, [&](const Obstacle& o) {
            if (o.r > 0.6f || InsideGarage({o.x, 0, o.z}, 0.6f)) push(o.x, o.z, o.r * 0.9f);
            else push(o.x, o.z, o.r);
        });
    }
    float h = w.Height(next.x, next.z);
    if (InsideGarage(next, 0.3f)) h = g.pos.y + 0.06f;
    next.y = h;
    pos = next;
    phase += std::fabs(speed) * dt * 2.4f;
}

void FreeRoam::UpdateCamera(Camera3D& cam, const World& w, float dt, bool snap) {
    bool inside = InsideGarage(pos, -0.2f);
    float dist = inside ? 3.4f : 4.6f;
    float height = inside ? 1.75f : 2.1f;
    camYaw = snap ? yaw : DampAngle(camYaw, yaw, 3.5f, dt);
    Vector3 back{std::sin(camYaw), 0, std::cos(camYaw)};
    Vector3 cp = Vector3Add(Vector3Subtract(pos, Vector3Scale(back, dist)), {0, height, 0});
    if (inside) {
        // keep the camera inside the building so the walls never block the view
        Vector3 l = g.ToLocal(cp);
        l.x = Clampf(l.x, -g.halfW + 0.45f, g.halfW - 0.45f);
        l.z = Clampf(l.z, kKioskZ + 0.6f, g.halfD + 3.0f);  // never behind the kiosk
        l.y = std::min(l.y, kWallH - 0.5f);
        cp = g.ToWorld(l);
    } else {
        float gh = w.Height(cp.x, cp.z) + 0.5f;
        if (cp.y < gh) cp.y = gh;
    }
    camY = snap ? cp.y : Damp(camY, cp.y, 8.0f, dt);
    cam.position = {cp.x, camY, cp.z};
    cam.target = Vector3Add(Vector3Add(pos, {0, 1.35f, 0}), Vector3Scale(back, 1.2f));
    cam.up = {0, 1, 0};
    cam.fovy = 58.0f;
    cam.projection = CAMERA_PERSPECTIVE;
    if (camFixed) {
        cam.position = fixedPos;
        cam.target = fixedTarget;
        cam.fovy = fixedFov;
    }
}

void FreeRoam::DrawGarage(Renderer& r, bool shadowPass) const {
    if (!ready) return;
    Matrix id = MatrixIdentity();
    r.SetPhotoProps(false);
    if (!shadowPass) r.SetMaterialTags(true);
    r.Draw(shell, MatKind::Prop, id);
    r.Draw(props, MatKind::Prop, id);
    if (!shadowPass) {
        r.Draw(roof, MatKind::Prop, id);
        r.SetMaterialTags(false);
        r.SetPhotoProps(true);
        r.Draw(drive, MatKind::Prop, id);
        r.SetPhotoProps(false);
    }
    if (shadowPass) return;
    r.Draw(lights, MatKind::Glow, id);
}

void FreeRoam::DrawWalker(Renderer& r) const {
    if (!ready) return;
    // walk cycle: legs swing opposite each other with the knee folding through the swing, arms counter-swing
    float amt = Sat(std::fabs(speed) / 2.0f);
    float run = Sat((std::fabs(speed) - 2.5f) / 3.0f);
    HumanPose pose;
    for (int side = 0; side < 2; ++side) {
        float ph = phase + (side == 0 ? 0.0f : kPi);
        float sw = std::sin(ph);
        pose.legPitch[side] = sw * (0.45f + 0.25f * run) * amt;
        pose.knee[side] = (0.08f + (0.55f + 0.5f * run) * std::max(0.0f, std::sin(ph + 1.3f))) * amt + 0.04f;
        pose.armPitch[side] = -sw * (0.42f + 0.3f * run) * amt + 0.04f;
        pose.armRoll[side] = 0.1f;
        pose.elbow[side] = 0.25f + (0.25f + 0.9f * run) * amt;
    }
    pose.lean = 0.04f * amt + 0.12f * run;
    pose.bob = std::fabs(std::cos(phase)) * (0.035f + 0.04f * run) * amt + 0.004f * std::sin(phase * 0.3f);
    HumanLook look;
    look.skin = Rgb(214, 170, 136);
    look.top = Rgb(176, 52, 32);
    look.legs = Rgb(44, 58, 96);
    look.shoes = Rgb(236, 236, 232);
    look.hair = Rgb(40, 30, 24);
    look.hairStyle = 0;
    look.model = kManA;
    static PosedPerson fig;
    if (!PosePerson(fig, MatrixIdentity(), look, pose, 3)) return;
    const int n = (int)fig.pos.size();
    if (!walker.vboId) {
        walker.vertexCount = n;
        walker.triangleCount = (int)fig.idx->size() / 3;
        walker.vertices = (float*)MemAlloc(sizeof(float) * 3 * n);
        walker.normals = (float*)MemAlloc(sizeof(float) * 3 * n);
        walker.texcoords = (float*)MemAlloc(sizeof(float) * 2 * n);
        walker.colors = (unsigned char*)MemAlloc(4 * n);
        walker.indices = (unsigned short*)MemAlloc((unsigned)(fig.idx->size() * 2));
        std::memcpy(walker.indices, fig.idx->data(), fig.idx->size() * 2);
        UploadMesh(&walker, true);
    }
    UpdateMeshBuffer(walker, 0, fig.pos.data(), n * (int)sizeof(Vector3), 0);
    UpdateMeshBuffer(walker, 2, fig.nrm.data(), n * (int)sizeof(Vector3), 0);
    UpdateMeshBuffer(walker, 3, fig.col.data(), n * 4, 0);
    r.SetMaterialTags(true);   // skin and hair marks
    r.Draw(walker, MatKind::Prop, MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(pos.x, pos.y, pos.z)));
    r.SetMaterialTags(false);
}

void FreeRoam::DrawMarkers(float time, Vector3 camPos) const {
    if (!ready) return;
    rlDrawRenderBatchActive();
    rlDisableDepthMask();
    BeginBlendMode(BLEND_ADDITIVE);
    for (const EventMarker& m : markers) {
        float d = Vector3Distance(m.pos, camPos);
        if (d > 600.0f) continue;
        Color c = EventColor(m.event);
        float pulse = 0.75f + 0.25f * std::sin(time * 3.0f + m.event);
        // a tall beacon visible from afar and a ring on the ground
        Color beam = WithAlpha(c, 0.22f * pulse);
        DrawCylinderEx(Vector3Add(m.pos, {0, 0.05f, 0}), Vector3Add(m.pos, {0, 40.0f, 0}), 1.2f, 0.3f, 16, beam);
        DrawCylinderEx(Vector3Add(m.pos, {0, 0.05f, 0}), Vector3Add(m.pos, {0, 2.2f, 0}), 4.0f, 4.0f, 32, WithAlpha(c, 0.12f * pulse));
        DrawCylinderWiresEx(Vector3Add(m.pos, {0, 0.08f, 0}), Vector3Add(m.pos, {0, 0.1f, 0}), 4.0f, 4.0f, 32, WithAlpha(c, 0.9f));
    }
    EndBlendMode();
    rlEnableDepthMask();
}

int FreeRoam::NearestMarker(Vector3 p, float range) const {
    int best = -1;
    float bd = range * range;
    for (size_t i = 0; i < markers.size(); ++i) {
        float dx = markers[i].pos.x - p.x, dz = markers[i].pos.z - p.z;
        float d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = (int)i; }
    }
    return best;
}

}  // namespace rally
