// Dustline Rally - car model construction.
//
// The body is a smooth loft: rounded (superellipse) cross sections placed along the car, with
// width, roof and floor profiles that give a compact rally hatchback with blistered arches.
// Livery colours are assigned per triangle from the triangle's position, which gives crisp
// two-tone paint schemes without textures.
#include "carmodel.hpp"
#include "mesh_builder.hpp"

namespace rally {

const std::vector<Livery>& Liveries() {
    static const std::vector<Livery> l = {
        {"Nordic Blue", Rgb(22, 58, 150), Rgb(250, 196, 20), Rgb(240, 240, 240), Rgb(214, 170, 60)},
        {"Classic White", Rgb(236, 236, 232), Rgb(200, 24, 36), Rgb(20, 40, 110), Rgb(220, 220, 225)},
        {"Lime Hornet", Rgb(110, 190, 40), Rgb(20, 20, 24), Rgb(250, 250, 250), Rgb(40, 40, 44)},
        {"Sunset Orange", Rgb(236, 110, 20), Rgb(24, 24, 30), Rgb(250, 230, 200), Rgb(200, 200, 205)},
        {"Midnight", Rgb(24, 26, 34), Rgb(0, 190, 210), Rgb(230, 40, 120), Rgb(0, 190, 210)},
        {"Racing Red", Rgb(196, 18, 24), Rgb(245, 245, 245), Rgb(30, 30, 34), Rgb(220, 220, 225)},
    };
    return l;
}

namespace {

constexpr float kFrontZ = 2.06f, kRearZ = -2.04f;
constexpr float kWheelZ[2] = {1.30f, -1.25f};

float Bump(float z, float c, float w) { return std::exp(-((z - c) * (z - c)) / (w * w)); }

// --- body profiles (car space: +X left, +Y up, +Z forward)
float BodyHalfWidth(float z) {
    float w = 0.84f + 0.075f * (Bump(z, kWheelZ[0], 0.42f) + Bump(z, kWheelZ[1], 0.42f));
    float u = z > 0 ? z / kFrontZ : z / kRearZ;  // 0 centre .. 1 ends
    return w * std::sqrt(std::max(0.0f, 1.0f - std::pow(u, 10.0f))) * 0.97f + 0.03f;
}
float BodyTop(float z) {
    if (z > 0.80f) {  // bonnet sloping down to the nose
        float t = (z - 0.80f) / (kFrontZ - 0.80f);
        return 0.34f - 0.16f * t * t - 0.10f * SmoothStep(0.86f, 1.0f, t);
    }
    if (z < -1.30f) {  // short rear deck / tailgate
        float t = (-1.30f - z) / (-1.30f - kRearZ);
        return 0.36f - 0.06f * t - 0.14f * SmoothStep(0.85f, 1.0f, t);
    }
    return 0.34f + 0.02f * SmoothStep(0.80f, -1.30f, z);
}
float BodyBottom(float z) {
    float b = -0.36f;
    float u = z > 0 ? z / kFrontZ : z / kRearZ;
    b += 0.10f * SmoothStep(0.82f, 1.0f, u);
    // wheel tunnels: lift the floor around the wheels so the tyres show through
    for (float wz : kWheelZ) b = std::max(b, -0.02f - 0.9f * std::pow((z - wz) / 0.5f, 2.0f) * 0.36f);
    return b;
}

// --- cabin (greenhouse) profiles
constexpr float kCabFront = 0.86f, kCabRear = -1.50f;
float CabinHeight(float z) {
    float up = SmoothStep(kCabFront, 0.12f, z);           // windscreen
    float down = SmoothStep(kCabRear, -0.95f, z);          // rear window
    return 0.50f * std::min(up, down);
}

Vector3 Super(float theta, float hw, float hh, float n) {
    float c = std::cos(theta), s = std::sin(theta);
    float x = Sign(c) * std::pow(std::fabs(c), 2.0f / n) * hw;
    float y = Sign(s) * std::pow(std::fabs(s), 2.0f / n) * hh;
    return {x, y, 0};
}

// Lofted surface: rows of points (one per station) closed around; normals from the grid.
struct Loft {
    std::vector<std::vector<Vector3>> p;
    int Rows() const { return (int)p.size(); }
    int Cols() const { return p.empty() ? 0 : (int)p[0].size(); }
    Vector3 Normal(int i, int j, bool closed) const {
        int R = Rows(), C = Cols();
        int jp = closed ? (j + 1) % C : std::min(j + 1, C - 1), jm = closed ? (j + C - 1) % C : std::max(j - 1, 0);
        int ip = std::min(i + 1, R - 1), im = std::max(i - 1, 0);
        Vector3 du = Vector3Subtract(p[i][jp], p[i][jm]);
        Vector3 dv = Vector3Subtract(p[ip][j], p[im][j]);
        Vector3 n = Vector3CrossProduct(du, dv);
        if (Vector3Length(n) < 1e-7f) return {0, 1, 0};
        n = Vector3Normalize(n);
        Vector3 c{0, p[i][j].y > 0.3f ? 0.25f : 0.0f, p[i][j].z};  // rough axis point inside the shape
        if (Vector3DotProduct(n, Vector3Subtract(p[i][j], c)) < 0) n = Neg(n);
        return n;
    }
};

}  // namespace

void CarModel::Build(const Livery& L, int variant) {
    Unload();
    MeshBuilder b, d, g, lm, tl, w, in, sw;

    const Color sill = ColorScale(L.body, 0.45f);
    auto paint = [&](Vector3 c, Vector3 n) -> Color {
        // lower body plastics
        if (c.y < -0.25f) return Rgb(30, 30, 34);
        // centre stripe over bonnet, roof and tailgate
        if (std::fabs(c.x) < 0.17f && n.y > 0.55f) return L.stripe;
        if (std::fabs(c.x) < 0.21f && n.y > 0.55f) return L.accent;
        // sweeping side band rising towards the rear
        if (std::fabs(n.x) > 0.45f) {
            float centre = 0.02f - 0.075f * c.z;
            float dy = c.y - centre;
            if (std::fabs(dy) < 0.055f) return L.accent;
            if (dy < -0.055f && dy > -0.085f) return L.stripe;
            if (c.y < -0.17f) return sill;
        }
        return L.body;
    };

    // ----------------------------------------------------------------- body shell
    {
        const int S = 46, C = 28;
        Loft lf;
        for (int i = 0; i <= S; ++i) {
            float t = (float)i / S;
            // denser stations near the ends where the shape changes quickly
            float z = kRearZ + (kFrontZ - kRearZ) * (0.5f - 0.5f * std::cos(t * kPi));
            float hw = BodyHalfWidth(z), top = BodyTop(z), bot = BodyBottom(z);
            float mid = 0.5f * (top + bot), hh = 0.5f * (top - bot);
            std::vector<Vector3> row;
            for (int j = 0; j < C; ++j) {
                float th = kTwoPi * j / C;
                Vector3 q = Super(th, hw, hh, 4.2f);
                row.push_back({q.x, mid + q.y, z});
            }
            lf.p.push_back(row);
        }
        for (int i = 0; i < S; ++i)
            for (int j = 0; j < C; ++j) {
                int j1 = (j + 1) % C;
                Vector3 a = lf.p[i][j], bb = lf.p[i][j1], c = lf.p[i + 1][j1], dd = lf.p[i + 1][j];
                Vector3 na = lf.Normal(i, j, true), nb = lf.Normal(i, j1, true), nc = lf.Normal(i + 1, j1, true),
                        nd = lf.Normal(i + 1, j, true);
                Vector3 cen = Vector3Scale(Vector3Add(Vector3Add(a, bb), Vector3Add(c, dd)), 0.25f);
                Vector3 fn = Vector3Normalize(Vector3Add(Vector3Add(na, nb), Vector3Add(nc, nd)));
                // the panel under the cabin is covered by the glass from outside and would block the cockpit view
                if (fn.y > 0.5f && cen.z > kCabRear + 0.12f && cen.z < kCabFront - 0.08f &&
                    std::fabs(cen.x) < BodyHalfWidth(cen.z) - 0.09f)
                    continue;
                Color col = paint(cen, fn);
                b.TriN(a, bb, c, na, nb, nc, col, col, col);
                b.TriN(a, c, dd, na, nc, nd, col, col, col);
            }
        // end caps (bumpers)
        for (int e = 0; e < 2; ++e) {
            const auto& row = lf.p[e == 0 ? 0 : S];
            Vector3 n{0, 0, e == 0 ? -1.0f : 1.0f};
            Vector3 cen{0, 0, row[0].z};
            for (auto& q : row) cen.y += q.y / row.size();
            for (int j = 0; j < C; ++j) {
                int j1 = (j + 1) % C;
                b.TriN(cen, row[j], row[j1], n, n, n, Rgb(32, 32, 36), Rgb(32, 32, 36), Rgb(32, 32, 36));
            }
        }
    }

    // ----------------------------------------------------------------- cabin: glass with painted roof and pillars
    {
        const int S = 30, C = 18;
        Loft lf;
        for (int i = 0; i <= S; ++i) {
            float z = kCabRear + (kCabFront - kCabRear) * i / S;
            float base = BodyTop(z) - 0.03f;
            float h = std::max(CabinHeight(z), 0.004f);
            float hwBase = BodyHalfWidth(z) - 0.07f;
            std::vector<Vector3> row;
            for (int j = 0; j <= C; ++j) {
                float th = kPi * j / C;  // upper half only, right side (+x) to left
                float c = std::cos(th), s = std::sin(th);
                float yy = std::pow(s, 2.0f / 3.5f);
                float hw = hwBase - 0.16f * yy;  // tumblehome: narrower towards the roof
                float xx = Sign(c) * std::pow(std::fabs(c), 2.0f / 3.5f) * hw;
                row.push_back({xx, base + yy * h, z});
            }
            lf.p.push_back(row);
        }
        for (int i = 0; i < S; ++i)
            for (int j = 0; j < C; ++j) {
                Vector3 a = lf.p[i][j], bb = lf.p[i][j + 1], c = lf.p[i + 1][j + 1], dd = lf.p[i + 1][j];
                Vector3 na = lf.Normal(i, j, false), nb = lf.Normal(i, j + 1, false), nc = lf.Normal(i + 1, j + 1, false),
                        nd = lf.Normal(i + 1, j, false);
                Vector3 cen = Vector3Scale(Vector3Add(Vector3Add(a, bb), Vector3Add(c, dd)), 0.25f);
                float zc = cen.z;
                bool top = j > 3 && j < C - 4;
                bool roof = top && zc > -0.92f && zc < 0.10f;
                bool aPillar = !top && zc > 0.10f && (j == 3 || j == C - 4 || j == 2 || j == C - 3);
                bool bPillar = !top && zc > -0.46f && zc < -0.34f;
                bool cPillar = !top && zc < -0.92f;
                bool frame = !top && (j == 0 || j == C - 1);  // thin belt line under the windows
                bool painted = roof || aPillar || bPillar || cPillar || frame;
                MeshBuilder& m = painted ? b : g;
                Color col = painted ? (roof && std::fabs(cen.x) < 0.17f ? L.stripe : (roof && std::fabs(cen.x) < 0.21f ? L.accent : L.body))
                                    : Rgb(26, 32, 42);
                m.TriN(a, bb, c, na, nb, nc, col, col, col);
                m.TriN(a, c, dd, na, nc, nd, col, col, col);
            }
    }

    // ----------------------------------------------------------------- details
    const float noseY = 0.02f;
    Color trim = Rgb(24, 24, 28);
    // front bumper / splitter, grille, light pod
    d.Box({0, -0.30f, kFrontZ - 0.02f}, {0.80f, 0.07f, 0.06f}, trim);
    d.Box({0, -0.37f, kFrontZ + 0.02f}, {0.78f, 0.012f, 0.08f}, Rgb(14, 14, 16));
    d.Box({0, noseY - 0.03f, kFrontZ + 0.005f}, {0.38f, 0.06f, 0.012f}, Rgb(10, 10, 12));
    d.Box({0, -0.30f, kRearZ + 0.02f}, {0.80f, 0.07f, 0.05f}, trim);
    d.Box({0, -0.42f, 0}, {0.80f, 0.012f, 1.90f}, Rgb(18, 18, 20));  // underbody / skid plate
    // rear wing on pylons (the kit car has a small lip spoiler, the V8 a tall wing)
    if (variant == 1) {
        float zr = -1.95f, y = BodyTop(zr) + 0.02f;
        b.Box({0, y, zr}, {0.70f, 0.025f, 0.10f}, L.accent);
    } else {
        float zr = -1.88f, y = BodyTop(zr) + (variant == 2 ? 0.40f : 0.26f);
        Vector3 c[8] = {{-0.82f, y - 0.02f, zr - 0.20f}, {0.82f, y - 0.02f, zr - 0.20f}, {0.82f, y + 0.035f, zr + 0.14f},
                        {-0.82f, y + 0.035f, zr + 0.14f}, {-0.82f, y + 0.01f, zr - 0.20f}, {0.82f, y + 0.01f, zr - 0.20f},
                        {0.82f, y + 0.06f, zr + 0.14f}, {-0.82f, y + 0.06f, zr + 0.14f}};
        b.Hexa(c, L.accent);
        for (int s = -1; s <= 1; s += 2) {
            float py = variant == 2 ? 0.2f : 0.13f;
            d.Box({s * 0.50f, y - py + 0.01f, zr}, {0.025f, py, 0.08f}, trim);
            d.Box({s * 0.83f, y + 0.0f, zr - 0.03f}, {0.012f, 0.09f, 0.20f}, trim);  // end plates
        }
    }
    if (variant == 2) {
        // power bulge on the bonnet, second tailpipe
        float bz = 1.25f;
        d.Box({0, BodyTop(bz) + 0.035f, bz}, {0.30f, 0.045f, 0.36f}, ColorScale(L.body, 0.9f));
        d.Box({0, BodyTop(bz) + 0.06f, bz + 0.30f}, {0.22f, 0.03f, 0.012f}, Rgb(10, 10, 12));
        d.Cylinder({-0.48f, -0.32f, kRearZ + 0.05f}, {-0.48f, -0.32f, kRearZ - 0.10f}, 0.05f, 0.055f, 10, Rgb(80, 80, 84), false, false);
    }
    // roof scoop and aerial
    d.Box({0, BodyTop(-0.3f) + CabinHeight(-0.3f) + 0.02f, -0.05f}, {0.12f, 0.035f, 0.14f}, trim);
    for (int s = -1; s <= 1; s += 2) {
        float x = s * (BodyHalfWidth(0.7f) + 0.02f);
        b.Box({x, 0.47f, 0.70f}, {0.07f, 0.045f, 0.09f}, L.body);           // mirrors
        d.Box({x * 0.97f, 0.47f, 0.66f}, {0.055f, 0.035f, 0.012f}, Rgb(60, 70, 84));
        // number panel on the doors
        float dx = s * (BodyHalfWidth(-0.15f) + 0.003f);
        b.Box({dx, 0.08f, -0.15f}, {0.004f, 0.10f, 0.17f}, Rgb(245, 245, 245));
        d.Box({dx + s * 0.002f, 0.08f, -0.15f}, {0.004f, 0.065f, 0.035f}, Rgb(15, 15, 15));
        d.Box({dx + s * 0.002f, 0.08f, -0.07f}, {0.004f, 0.065f, 0.035f}, Rgb(15, 15, 15));
        // mud flaps
        d.Box({s * 0.62f, -0.40f, kWheelZ[0] - 0.47f}, {0.20f, 0.14f, 0.012f}, L.accent);
        d.Box({s * 0.62f, -0.40f, kWheelZ[1] - 0.47f}, {0.20f, 0.14f, 0.012f}, L.accent);
        // exhaust
        if (s > 0) d.Cylinder({0.48f, -0.32f, kRearZ + 0.05f}, {0.48f, -0.32f, kRearZ - 0.10f}, 0.05f, 0.055f, 10, Rgb(80, 80, 84), false, false);
        // door handle line / shut lines
        d.Box({s * (BodyHalfWidth(0.45f) + 0.002f), 0.05f, 0.45f}, {0.003f, 0.17f, 0.004f}, ColorScale(L.body, 0.5f));
        d.Box({s * (BodyHalfWidth(-0.75f) + 0.002f), 0.05f, -0.75f}, {0.003f, 0.17f, 0.004f}, ColorScale(L.body, 0.5f));
    }
    // headlights, auxiliary light pod, tail lights
    for (int s = -1; s <= 1; s += 2) {
        lm.Box({s * 0.58f, noseY + 0.06f, kFrontZ - 0.035f}, {0.17f, 0.045f, 0.04f}, Rgb(255, 250, 235));
        tl.Box({s * 0.64f, BodyTop(kRearZ + 0.05f) - 0.10f, kRearZ + 0.01f}, {0.15f, 0.05f, 0.02f}, Rgb(200, 20, 20));
    }
    d.Box({0, noseY - 0.13f, kFrontZ + 0.03f}, {0.56f, 0.06f, 0.03f}, trim);
    for (float x : {-0.42f, -0.14f, 0.14f, 0.42f})
        lm.Cylinder({x, noseY - 0.13f, kFrontZ + 0.05f}, {x, noseY - 0.13f, kFrontZ + 0.08f}, 0.08f, 0.08f, 12,
                    Rgb(255, 236, 170), false, true);

    // ----------------------------------------------------------------- wheel (rim on +X side)
    {
        Color tyre = Rgb(26, 26, 28);
        w.Cylinder({-0.12f, 0, 0}, {0.12f, 0, 0}, 0.345f, 0.345f, 24, tyre, false, false);
        w.Cylinder({0.12f, 0, 0}, {0.135f, 0, 0}, 0.345f, 0.31f, 24, Rgb(34, 34, 36), false, false);   // sidewall
        w.Cylinder({-0.12f, 0, 0}, {-0.135f, 0, 0}, 0.345f, 0.31f, 24, Rgb(34, 34, 36), false, true);
        w.Cylinder({0.135f, 0, 0}, {0.125f, 0, 0}, 0.31f, 0.24f, 24, Rgb(30, 30, 32), false, false);
        w.Cylinder({0.10f, 0, 0}, {0.12f, 0, 0}, 0.24f, 0.24f, 18, L.rim, false, true);              // rim face
        w.Cylinder({0.12f, 0, 0}, {0.14f, 0, 0}, 0.055f, 0.045f, 10, ColorScale(L.rim, 0.7f), false, true);
        for (int k = 0; k < 6; ++k) {
            float a = kTwoPi * k / 6;
            Matrix xf = MatrixMultiply(MatrixRotateX(a), MatrixTranslate(0.125f, 0, 0));
            w.Box({0, 0.13f, 0}, {0.006f, 0.095f, 0.028f}, ColorScale(L.rim, 0.55f), &xf);
        }
        // brake disc behind the spokes
        w.Cylinder({0.04f, 0, 0}, {0.06f, 0, 0}, 0.19f, 0.19f, 16, Rgb(110, 106, 100), false, true);
    }

    // ----------------------------------------------------------------- interior (seen from the cockpit camera)
    {
        Color dash = Rgb(30, 30, 33), cage = Rgb(205, 205, 210), cloth = Rgb(40, 40, 44);
        float roofY = BodyTop(-0.3f) + CabinHeight(-0.3f);
        // dashboard
        {
            // tall enough that the bonnet only shows above it in the distance, as from a real driver's seat
            Vector3 c[8] = {{-0.78f, 0.15f, 0.40f}, {0.78f, 0.15f, 0.40f}, {0.78f, 0.15f, 0.90f}, {-0.78f, 0.15f, 0.90f},
                            {-0.78f, 0.52f, 0.46f}, {0.78f, 0.52f, 0.46f}, {0.78f, 0.47f, 0.90f}, {-0.78f, 0.47f, 0.90f}};
            in.Hexa(c, dash);
        }
        // gauge binnacle and dials in front of the driver (left-hand drive: +X)
        in.Box({0.36f, 0.55f, 0.50f}, {0.20f, 0.04f, 0.07f}, dash);
        for (float gx : {0.28f, 0.44f})
            in.Cylinder({gx, 0.45f, 0.445f}, {gx, 0.45f, 0.435f}, 0.055f, 0.055f, 16, Rgb(230, 230, 226), false, true);
        in.Box({0.0f, 0.40f, 0.455f}, {0.10f, 0.05f, 0.01f}, Rgb(20, 60, 40));  // centre display
        // door cards, floor, seats
        for (int s = -1; s <= 1; s += 2) {
            in.Box({s * 0.76f, 0.15f, -0.25f}, {0.03f, 0.22f, 0.85f}, Rgb(46, 46, 50));
            in.Box({s * 0.36f, 0.05f, -0.42f}, {0.22f, 0.06f, 0.24f}, cloth);   // seat base
            in.Box({s * 0.36f, 0.42f, -0.66f}, {0.22f, 0.34f, 0.05f}, cloth);   // seat back
        }
        in.Box({0, -0.18f, -0.3f}, {0.76f, 0.02f, 1.05f}, Rgb(36, 36, 38));      // floor
        // headliner (faces inwards: a thin box seen from below)
        in.Box({0, roofY - 0.035f, -0.4f}, {0.62f, 0.012f, 0.5f}, Rgb(70, 70, 74));
        // roll cage: A-pillar bars, roof hoop, door bars, X brace
        float aTopZ = 0.12f, aBotZ = 0.78f;
        for (int s = -1; s <= 1; s += 2) {
            in.Cylinder({s * 0.66f, 0.30f, aBotZ}, {s * 0.56f, roofY - 0.06f, aTopZ}, 0.022f, 0.022f, 8, cage, false, false);
            in.Cylinder({s * 0.56f, roofY - 0.06f, aTopZ}, {s * 0.56f, roofY - 0.06f, -0.95f}, 0.022f, 0.022f, 8, cage, false, false);
            in.Cylinder({s * 0.60f, -0.15f, -0.95f}, {s * 0.56f, roofY - 0.06f, -0.95f}, 0.024f, 0.024f, 8, cage, false, false);
            in.Cylinder({s * 0.70f, 0.05f, 0.60f}, {s * 0.70f, 0.18f, -0.90f}, 0.02f, 0.02f, 8, cage, false, false);
            // A-pillar trim inside the glass so the windscreen has visible edges from inside
            in.Cylinder({s * 0.70f, 0.34f, aBotZ + 0.04f}, {s * 0.60f, roofY - 0.02f, aTopZ - 0.02f}, 0.045f, 0.045f, 6,
                        ColorScale(L.body, 0.5f), false, false);
        }
        in.Cylinder({-0.56f, roofY - 0.06f, -0.95f}, {0.56f, roofY - 0.06f, -0.95f}, 0.024f, 0.024f, 8, cage, false, false);
        in.Cylinder({-0.56f, roofY - 0.06f, aTopZ}, {0.56f, roofY - 0.06f, aTopZ}, 0.022f, 0.022f, 8, cage, false, false);
        in.Cylinder({-0.58f, -0.1f, -0.98f}, {0.56f, roofY - 0.08f, -0.98f}, 0.02f, 0.02f, 8, cage, false, false);
        in.Cylinder({0.58f, -0.1f, -0.98f}, {-0.56f, roofY - 0.08f, -0.98f}, 0.02f, 0.02f, 8, cage, false, false);
        // gear lever and handbrake
        in.Cylinder({0.0f, 0.0f, 0.15f}, {0.0f, 0.28f, 0.10f}, 0.012f, 0.012f, 6, Rgb(90, 90, 96), false, false);
        in.Box({0.0f, 0.29f, 0.10f}, {0.025f, 0.025f, 0.025f}, Rgb(20, 20, 20));
        in.Cylinder({0.12f, 0.05f, -0.05f}, {0.12f, 0.36f, 0.12f}, 0.014f, 0.014f, 6, Rgb(200, 40, 30), false, true);

        // steering wheel (built around its own axis, drawn with the steering rotation)
        const int R = 22;
        for (int k = 0; k < R; ++k) {
            float a0 = kTwoPi * k / R, a1 = kTwoPi * (k + 1) / R;
            Vector3 p0{std::cos(a0) * 0.17f, std::sin(a0) * 0.17f, 0}, p1{std::cos(a1) * 0.17f, std::sin(a1) * 0.17f, 0};
            sw.Cylinder(p0, p1, 0.018f, 0.018f, 6, Rgb(22, 22, 24), false, false);
        }
        sw.Box({0, 0.155f, 0}, {0.02f, 0.02f, 0.02f}, Rgb(230, 200, 30));  // top-centre marker
        for (int k = 0; k < 3; ++k) {
            float a = kPi * 0.5f + kTwoPi * (k + 0.5f) / 3;
            sw.Cylinder({0, 0, 0}, {std::cos(a) * 0.16f, std::sin(a) * 0.16f, 0}, 0.014f, 0.014f, 6, Rgb(60, 60, 64), false, false);
        }
        sw.Cylinder({0, 0, 0}, {0, 0, 0.09f}, 0.045f, 0.03f, 10, Rgb(30, 30, 32), true, false);
    }

    body = b.Build();
    dark = d.Build();
    glass = g.Build();
    lamps = lm.Build();
    tail = tl.Build();
    wheel = w.Build();
    interior = in.Build();
    steeringWheel = sw.Build();
    built = true;
}

void CarModel::Unload() {
    if (!built) return;
    for (Mesh* m : {&body, &dark, &glass, &lamps, &tail, &wheel, &interior, &steeringWheel}) UnloadMesh(*m);
    built = false;
}

void CarModel::Draw(Renderer& r, const CarPose& pose, Color tint, const CarLook* look, bool cockpit) const {
    if (!built) return;
    CarLook none;
    const CarLook& lk = look ? *look : none;
    bool shadow = r.InShadowPass();
    if (!shadow) r.SetCarSurface(true, lk.dirt, lk.dirtColor, lk.damage);
    r.Draw(body, MatKind::Paint, pose.xf, tint);
    r.Draw(dark, MatKind::Rubber, pose.xf, tint);
    if (!cockpit) r.Draw(glass, MatKind::Glass, pose.xf, tint);
    // smashed lamps go dark
    float headOk = lk.damage[0] > 0.6f ? 0.12f : 1.0f - lk.damage[0] * 0.4f;
    float tailOk = lk.damage[1] > 0.6f ? 0.15f : 1.0f;
    r.Draw(lamps, MatKind::Glow, pose.xf, ColorScale(tint, headOk));
    Color tailTint = ColorMix(Rgb(120, 120, 120, tint.a), Rgb(255, 255, 255, tint.a), pose.brake);
    r.Draw(tail, MatKind::Glow, pose.xf, ColorScale(tailTint, tailOk));
    if (!shadow) r.SetCarSurface(false);
    if (cockpit && !r.InShadowPass()) {
        r.Draw(interior, MatKind::Prop, pose.xf, tint);
        // column tilted towards the driver, wheel turns several times the road wheel angle
        Matrix m = MatrixMultiply(MatrixRotateZ(-pose.steer * 4.0f), MatrixRotateX(-0.42f));
        m = MatrixMultiply(m, MatrixTranslate(0.36f, 0.40f, 0.28f));
        r.Draw(steeringWheel, MatKind::Rubber, MatrixMultiply(m, pose.xf), tint);
    }
    for (int i = 0; i < 4; ++i) {
        bool left = pose.wheelLocal[i].x > 0;
        bool front = pose.wheelLocal[i].z > 0;
        Matrix m = MatrixRotateX(left ? pose.spin[i] : -pose.spin[i]);
        if (!left) m = MatrixMultiply(m, MatrixRotateY(kPi));
        if (front) m = MatrixMultiply(m, MatrixRotateY(-pose.steer));
        m = MatrixMultiply(m, MatrixTranslate(pose.wheelLocal[i].x, pose.wheelLocal[i].y, pose.wheelLocal[i].z));
        m = MatrixMultiply(m, pose.xf);
        r.Draw(wheel, MatKind::Rubber, m, tint);
    }
}

}  // namespace rally
