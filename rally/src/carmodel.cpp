// Dustline Rally - car model construction.
//
// The body is a smooth loft: rounded (superellipse) cross sections placed along the car, with
// width, roof and floor profiles that give a compact rally hatchback with blistered arches.
// Livery colours are assigned per triangle from the triangle's position, which gives crisp
// two-tone paint schemes without textures.
#include "carmodel.hpp"
#include "mesh_builder.hpp"
#include <functional>

namespace rally {

// materials marked in the vertex alpha (255 - id); the lit shader decodes them while matTags / carMode is on
constexpr int kMatChrome = 254, kMatCarbon = 253, kMatSatin = 252, kMatTyre = 251;
static Color Metal(Color c) { c.a = kMatSatin; return c; }

const std::vector<Livery>& Liveries() {
    static const std::vector<Livery> l = {
        // body, accent (pinstripe), second colour, wheels
        {"Nordic Blue", Rgb(18, 40, 82), Rgb(190, 146, 48), Rgb(214, 216, 218), Rgb(132, 134, 138)},
        {"Classic White", Rgb(222, 222, 218), Rgb(168, 22, 30), Rgb(20, 30, 62), Rgb(112, 114, 118)},
        {"Lime Hornet", Rgb(86, 132, 34), Rgb(226, 228, 226), Rgb(20, 21, 24), Rgb(78, 80, 84)},
        {"Sunset Orange", Rgb(186, 74, 14), Rgb(228, 226, 220), Rgb(24, 25, 30), Rgb(150, 152, 156)},
        {"Midnight", Rgb(22, 25, 32), Rgb(0, 150, 168), Rgb(96, 100, 108), Rgb(118, 88, 54)},
        {"Racing Red", Rgb(142, 12, 18), Rgb(224, 224, 222), Rgb(22, 22, 26), Rgb(150, 152, 156)},
    };
    return l;
}

namespace {

constexpr float kFrontZ = 2.06f, kRearZ = -2.04f;
constexpr float kWheelZ[2] = {1.30f, -1.25f};

// --- body profiles (car space: +X left, +Y up, +Z forward)
float Fender(float z) {  // boxed wheel arches: 1 over a wheel, 0 between them
    float d = std::min(std::fabs(z - kWheelZ[0]), std::fabs(z - kWheelZ[1]));
    return 1.0f - SmoothStep(0.36f, 0.68f, d);
}
float BodyHalfWidth(float z) {  // the widest point of the side at z
    float w = 0.862f - 0.02f * SmoothStep(0.9f, 2.0f, std::fabs(z));
    return w + 0.055f * Fender(z);
}
float BodyTop(float z) {  // the deck on the centre line: bonnet, belt line under the cabin, top of the tailgate
    if (z > 0.80f) {
        float t = (z - 0.80f) / (kFrontZ - 0.80f);
        return 0.345f - 0.125f * std::pow(t, 1.8f);
    }
    if (z < -1.30f) return 0.365f - 0.02f * SmoothStep(-1.30f, kRearZ, z);
    return 0.345f + 0.02f * SmoothStep(0.80f, -1.30f, z);
}
// round wheel arches: the side panel is cut away in a circle around each wheel
constexpr float kArchR = 0.405f, kArchY = -0.27f, kSillY = -0.37f;
float BodyBottom(float z) {
    float b = kSillY;
    for (float wz : kWheelZ) {
        float dz = z - wz;
        if (std::fabs(dz) < kArchR) b = std::max(b, kArchY + std::sqrt(kArchR * kArchR - dz * dz));
    }
    return b;
}
constexpr float kShoulder = 0.062f;  // the side ends this far below the deck
float ShoulderY(float z) { return BodyTop(z) - kShoulder; }
// Half width of the side panel at height y: rocker tucked in, scalloped doors, a crisp character line below the
// windows, then leaning in to the shoulder. Over the wheels the boxed arches stand proud with a flat shelf on top.
float SideX(float y, float z) {
    float f = Fender(z), hw = BodyHalfWidth(z), w0 = hw - 0.055f * f;
    float crease = 0.175f - 0.03f * (z + 0.2f) * 0.5f;
    float x = w0;
    if (y > crease) x -= 0.030f * std::pow((y - crease) / 0.12f, 1.25f) + 0.010f * SmoothStep(crease, crease + 0.014f, y);
    else x -= 0.022f * std::exp(-std::pow((y - (crease - 0.17f)) / 0.10f, 2.0f)) * (1.0f - f);
    x -= 0.045f * SmoothStep(-0.22f, kSillY, y) * (1.0f - 0.6f * f);
    x += 0.055f * f * (1.0f - SmoothStep(0.185f, 0.235f, y));
    return x;
}
// deck height at x: lightly crowned, with the front wings standing a little above the bonnet
float DeckY(float x, float z) {
    float u = std::min(std::fabs(x) / 0.80f, 1.0f);
    float y = BodyTop(z) - 0.030f * u * u;
    float nose = SmoothStep(0.85f, 1.15f, z);
    y += nose * 0.016f * std::exp(-std::pow((std::fabs(x) - 0.66f) / 0.10f, 2.0f));
    y += nose * 0.010f * (SmoothStep(0.44f, 0.36f, std::fabs(x) + 0.06f * (z - 1.4f)));
    return y;
}
// plan and lean of the nose and tail: the corners sweep back into the wings and the top edge leans in
float EndWarp(float z, float x, float y) {
    float u = std::min(std::fabs(x) / 0.86f, 1.0f);
    if (z > 1.72f) {
        float w = std::pow((z - 1.72f) / (kFrontZ - 1.72f), 1.25f);
        float in = 0.155f * std::pow(u, 3.2f) + 0.075f * SmoothStep(-0.02f, 0.24f, y) + 0.03f * SmoothStep(-0.2f, -0.36f, y);
        return z - w * in;
    }
    if (z < -1.72f) {
        float w = std::pow((-1.72f - z) / (-1.72f - kRearZ), 1.25f);
        float in = 0.115f * std::pow(u, 3.6f) + 0.085f * SmoothStep(0.02f, 0.36f, y) + 0.05f * SmoothStep(-0.18f, -0.36f, y);
        return z + w * in;
    }
    return z;
}
// The body skin on the +X side: z along the car, t from the sill (0) over the shoulder (kTSide..kTRound) to the
// centre line (1). `cutArch` clips it at the wheel arches.
constexpr float kTSide = 0.60f, kTRound = 0.74f;
Vector3 Shell(float z, float t, bool cutArch) {
    const float r = 0.055f;
    float e = z > 0 ? kFrontZ - z : z - kRearZ;
    float inset = e < r ? r * (1.0f - std::sqrt(std::max(0.0f, 1.0f - (1.0f - e / r) * (1.0f - e / r)))) : 0.0f;
    float ys = ShoulderY(z), xs = SideX(ys, z);
    Vector3 q{0, 0, z};
    if (t <= kTSide) {
        q.y = Lerp(kSillY + inset, ys - inset, t / kTSide);
        if (cutArch) q.y = std::max(q.y, std::min(BodyBottom(z), ys - inset));
        q.x = SideX(q.y, z);
    } else {
        float xb = xs - 0.075f;
        if (t <= kTRound) {
            float k = (t - kTSide) / (kTRound - kTSide), a = (1 - k) * (1 - k), b = 2 * k * (1 - k), c = k * k;
            q.x = a * xs + b * (xs - 0.014f) + c * xb;
            q.y = a * ys + b * (DeckY(xs, z) - 0.006f) + c * DeckY(xb, z);
        } else {
            q.x = xb * (1.0f - (t - kTRound) / (1.0f - kTRound));
            q.y = DeckY(q.x, z);
        }
        q.y -= inset;
    }
    q.x = std::max(q.x - inset, 0.0f);
    q.z = EndWarp(z, q.x, q.y);
    return q;
}
Vector3 ShellNormal(float z, float t) {
    const float e = 0.004f;
    float z0 = std::max(z - e, kRearZ), z1 = std::min(z + e, kFrontZ), t0 = std::max(t - e, 0.0f), t1 = std::min(t + e, 1.0f);
    Vector3 n = Vector3CrossProduct(Vector3Subtract(Shell(z, t1, false), Shell(z, t0, false)),
                                    Vector3Subtract(Shell(z1, t, false), Shell(z0, t, false)));
    if (Vector3Length(n) < 1e-9f) return {0, 1, 0};
    n = Vector3Normalize(n);
    if (n.x * (t < kTRound ? 1.0f : 0.0f) + n.y * (t >= kTSide ? 1.0f : 0.0f) < 0) n = Vector3Scale(n, -1.0f);
    return n;
}

// --- cabin (greenhouse) profiles
constexpr float kCabFront = 0.90f, kCabRear = -1.90f;
// cockpit ergonomics (car space, left-hand drive): the wheel sits about half a metre in front of the
// driver's eyes and a hand-span below them, its top leaning back towards the chest
constexpr float kWheelRim = 0.18f;
constexpr Vector3 kWheelPos{0.36f, 0.42f, 0.14f};
constexpr float kWheelTilt = -0.40f;
constexpr float kWheelTurns = 3.6f;  // wheel rotation per radian of road-wheel steer
float SMin(float a, float b, float k) {
    float h = std::max(k - std::fabs(a - b), 0.0f) / k;
    return std::min(a, b) - h * h * k * 0.25f;
}
float CabinHeight(float z) {  // straight windscreen and tailgate glass, a roof that falls gently to the rear
    float roof = 0.530f - 0.05f * std::pow(std::fabs(z + 0.20f) / 1.2f, 2.0f);
    float h = SMin(SMin(roof, (kCabFront - z) * 0.70f, 0.10f), (z - kCabRear) * 1.02f, 0.10f);
    return std::max(h, 0.0f);
}
float CabinBase(float z) { return 0.785f - 0.05f * SmoothStep(-0.7f, -1.9f, z) - 0.03f * SmoothStep(0.3f, 0.9f, z); }
// The greenhouse (the cabin loft) is a rounded section that narrows towards the roof. CabinHalfWidthAt gives
// how far out from the centre line a point at height y can sit at z while staying `margin` inside the glass;
// FitCabin moves a point sideways (and only if it is above the roof, down) so cage tubes and trim never poke out.
float CabinHalfWidthAt(float y, float z, float margin) {
    float base = BodyTop(z) - 0.03f, h = std::max(CabinHeight(z) - margin, 0.01f), hwBase = CabinBase(z) - margin;
    float yy = Clampf((y - base) / h, 0.0f, 1.0f);
    float hw = std::max(hwBase - 0.16f * yy, 0.0f);
    return hw * std::pow(std::max(0.0f, 1.0f - std::pow(yy, 3.5f)), 1.0f / 3.5f);
}
Vector3 FitCabin(Vector3 p, float margin) {
    float top = BodyTop(p.z) - 0.03f + std::max(CabinHeight(p.z) - margin, 0.01f);
    p.y = std::min(p.y, top - 0.005f);
    float w = CabinHalfWidthAt(p.y, p.z, margin);
    p.x = Clampf(p.x, -w, w);
    return p;
}
// the highest point a tube can run at, `x` out from the centre line at z (following the curve of the roof)
float RoofYAt(float x, float z, float margin) {
    float lo = BodyTop(z) - 0.03f, hi = lo + std::max(CabinHeight(z) - margin, 0.01f);
    for (int it = 0; it < 24; ++it) {
        float mid = 0.5f * (lo + hi);
        if (CabinHalfWidthAt(mid, z, margin) >= std::fabs(x)) lo = mid; else hi = mid;
    }
    return lo;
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

// ---- crisp panels: polygons cut along implicit lines, so windows, shut lines and paint never follow the mesh
struct PV { Vector3 p, n; };
using Poly = std::vector<PV>;
using Field = std::function<float(const Vector3&)>;
void Cut(const Poly& in, const Field& f, Poly& pos, Poly& neg) {
    pos.clear(); neg.clear();
    int n = (int)in.size();
    if (n < 3) return;
    std::vector<float> d(n);
    for (int i = 0; i < n; ++i) d[i] = f(in[i].p);
    for (int i = 0; i < n; ++i) {
        int j = (i + 1) % n;
        (d[i] >= 0 ? pos : neg).push_back(in[i]);
        if ((d[i] >= 0) != (d[j] >= 0)) {
            float t = d[i] / (d[i] - d[j]);
            PV m{Vector3Lerp(in[i].p, in[j].p, t), Vector3Normalize(Vector3Lerp(in[i].n, in[j].n, t))};
            pos.push_back(m); neg.push_back(m);
        }
    }
}
struct Layer {
    Field f;                 // inside where positive
    Color col;
    MeshBuilder* mesh;
    float lift;              // moved out along the normal (sits proud of what is under it)
    bool under;              // also leave a dark backing below (for panels that can come off)
    float band;              // > 0: only a line this wide around f = 0
};
void EmitPoly(MeshBuilder& m, const Poly& q, Color c, float lift) {
    for (size_t i = 1; i + 1 < q.size(); ++i) {
        Vector3 a = q[0].p, b = q[i].p, d = q[i + 1].p;
        if (Vector3Length(Vector3CrossProduct(Vector3Subtract(b, a), Vector3Subtract(d, a))) < 1e-9f) continue;
        m.TriN(Vector3Add(a, Vector3Scale(q[0].n, lift)), Vector3Add(b, Vector3Scale(q[i].n, lift)),
               Vector3Add(d, Vector3Scale(q[i + 1].n, lift)), q[0].n, q[i].n, q[i + 1].n, c, c, c);
    }
}
void Paint(Poly q, const std::vector<Layer>& layers, MeshBuilder& baseMesh, Color base, size_t from = 0) {
    Poly in, out, a, b;
    for (size_t k = from; k < layers.size() && q.size() >= 3; ++k) {
        const Layer& L = layers[k];
        if (L.band > 0) {
            Cut(q, [&](const Vector3& p) { return L.f(p) + L.band * 0.5f; }, a, b);
            Poly rest = b;
            Cut(a, [&](const Vector3& p) { return L.band * 0.5f - L.f(p); }, in, out);
            EmitPoly(*L.mesh, in, L.col, L.lift);
            if (rest.size() >= 3 && out.size() >= 3) { Paint(rest, layers, baseMesh, base, k + 1); q = out; }
            else q = rest.size() >= 3 ? rest : out;
            continue;
        }
        Cut(q, L.f, in, out);
        if (in.size() >= 3) {
            EmitPoly(*L.mesh, in, L.col, L.lift);
            if (L.under) EmitPoly(baseMesh, in, Rgb(18, 18, 20, kMatTyre), -0.02f);
        }
        q = out;
    }
    if (q.size() >= 3) EmitPoly(baseMesh, q, base, 0);
}
// signed distance to a rounded, optionally sheared box (positive inside)
float RBox(float x, float y, float cx, float cy, float hx, float hy, float r, float shear = 0) {
    x -= cx + shear * (y - cy); y -= cy;
    float qx = std::fabs(x) - hx + r, qy = std::fabs(y) - hy + r;
    float o = std::sqrt(std::max(qx, 0.0f) * std::max(qx, 0.0f) + std::max(qy, 0.0f) * std::max(qy, 0.0f));
    return r - o - std::min(std::max(qx, qy), 0.0f);
}
// top surface of the body shell at (x, z)
float BodyTopAt(float x, float z) { return DeckY(x, z); }

// UV sphere (ellipsoid) with smooth normals
void Sphere(MeshBuilder& mb, Vector3 c, Vector3 r, Color col, int rings = 7, int segs = 10) {
    auto P = [&](int i, int j, Vector3& n) {
        float th = kPi * i / rings, ph = kTwoPi * j / segs;
        Vector3 u{std::sin(th) * std::cos(ph), std::cos(th), std::sin(th) * std::sin(ph)};
        n = Vector3Normalize({u.x / r.x, u.y / r.y, u.z / r.z});
        return Vector3{c.x + u.x * r.x, c.y + u.y * r.y, c.z + u.z * r.z};
    };
    for (int i = 0; i < rings; ++i)
        for (int j = 0; j < segs; ++j) {
            Vector3 n0, n1, n2, n3;
            Vector3 a = P(i, j, n0), b = P(i + 1, j, n1), cc = P(i + 1, j + 1, n2), d = P(i, j + 1, n3);
            mb.TriN(a, b, cc, n0, n1, n2, col, col, col);
            mb.TriN(a, cc, d, n0, n2, n3, col, col, col);
        }
}

// surface of revolution around the X axis from a profile of (radius, x) points, smooth normals
void Lathe(MeshBuilder& mb, const std::vector<Vector2>& prof, int segs, Color col, Vector2 inner) {
    int P = (int)prof.size();
    std::vector<Vector2> pn(P);
    for (int i = 0; i < P; ++i) {
        Vector2 a = prof[std::max(i - 1, 0)], b = prof[std::min(i + 1, P - 1)];
        Vector2 t{b.x - a.x, b.y - a.y};
        Vector2 n{t.y, -t.x};
        float l = std::sqrt(n.x * n.x + n.y * n.y);
        n = l > 1e-6f ? Vector2{n.x / l, n.y / l} : Vector2{1, 0};
        if (n.x * (prof[i].x - inner.x) + n.y * (prof[i].y - inner.y) < 0) n = {-n.x, -n.y};
        pn[i] = n;
    }
    auto V = [&](int i, int k, Vector3& nrm) {
        float a = kTwoPi * k / segs, c = std::cos(a), sn = std::sin(a);
        nrm = Vector3Normalize({pn[i].y, pn[i].x * c, pn[i].x * sn});
        return Vector3{prof[i].y, prof[i].x * c, prof[i].x * sn};
    };
    for (int i = 0; i + 1 < P; ++i)
        for (int k = 0; k < segs; ++k) {
            Vector3 n0, n1, n2, n3;
            Vector3 a = V(i, k, n0), b = V(i + 1, k, n1), c = V(i + 1, k + 1, n2), d = V(i, k + 1, n3);
            mb.TriN(a, b, c, n0, n1, n2, col, col, col);
            mb.TriN(a, c, d, n0, n2, n3, col, col, col);
        }
}

// textured quad for decals: corners in order (top-left, top-right, bottom-right, bottom-left as seen), uv rect
void DecalQuad(MeshBuilder& mb, Vector3 tl, Vector3 tr, Vector3 br, Vector3 bl, Vector3 n, Rectangle uv) {
    Vector2 t0{uv.x, uv.y}, t1{uv.x + uv.width, uv.y}, t2{uv.x + uv.width, uv.y + uv.height}, t3{uv.x, uv.y + uv.height};
    Color w = WHITE;
    // winding: counter clockwise seen from the outside (along -n)
    Vector3 fn = Vector3CrossProduct(Vector3Subtract(tr, tl), Vector3Subtract(br, tl));
    if (Vector3DotProduct(fn, n) >= 0) {
        mb.Vert(tl, n, t0, w); mb.Vert(tr, n, t1, w); mb.Vert(br, n, t2, w);
        mb.Vert(tl, n, t0, w); mb.Vert(br, n, t2, w); mb.Vert(bl, n, t3, w);
    } else {
        mb.Vert(tl, n, t0, w); mb.Vert(br, n, t2, w); mb.Vert(tr, n, t1, w);
        mb.Vert(tl, n, t0, w); mb.Vert(bl, n, t3, w); mb.Vert(br, n, t2, w);
    }
}

constexpr float kAtlasW = 1024.0f, kAtlasH = 512.0f;
Rectangle AtlasNumber(int number) {
    int idx = ((number - 1) % 12 + 12) % 12;
    return {(idx % 8) * 128.0f / kAtlasW, (idx / 8) * 96.0f / kAtlasH, 128.0f / kAtlasW, 96.0f / kAtlasH};
}
Rectangle AtlasSponsor(int k) {
    k = ((k % 6) + 6) % 6;
    return {(k % 2) * 512.0f / kAtlasW, (192.0f + (k / 2) * 56.0f) / kAtlasH, 512.0f / kAtlasW, 56.0f / kAtlasH};
}
Rectangle AtlasBanner() { return {0.0f, 432.0f / kAtlasH, 1.0f, 64.0f / kAtlasH}; }

Vector3 Centroid(const MeshBuilder& m) {
    Vector3 c{0, 0, 0};
    for (const Vector3& p : m.pos) c = Vector3Add(c, p);
    return m.pos.empty() ? c : Vector3Scale(c, 1.0f / m.pos.size());
}

}  // namespace

Texture2D CarModel::BuildDecalAtlas(const Font& font) {
    Image img = GenImageColor((int)kAtlasW, (int)kAtlasH, BLANK);
    auto text = [&](const char* s, Rectangle cell, float size, Color c) {
        Vector2 m = MeasureTextEx(font, s, size, size * 0.06f);
        ImageDrawTextEx(&img, font, s, {cell.x + (cell.width - m.x) * 0.5f, cell.y + (cell.height - m.y) * 0.5f}, size, size * 0.06f, c);
    };
    // competition number plates: white with a black border and a bold number
    for (int i = 0; i < 12; ++i) {
        Rectangle c{(i % 8) * 128.0f, (i / 8) * 96.0f, 128.0f, 96.0f};
        ImageDrawRectangleRec(&img, {c.x + 2, c.y + 2, c.width - 4, c.height - 4}, Color{20, 20, 22, 255});
        ImageDrawRectangleRec(&img, {c.x + 7, c.y + 7, c.width - 14, c.height - 14}, Color{248, 248, 244, 255});
        char b[8];
        std::snprintf(b, sizeof(b), "%d", i + 1);
        text(b, c, 76, Color{16, 16, 18, 255});
    }
    // made-up sponsors
    struct Sp { const char* name; Color bg, fg; };
    const Sp sp[6] = {{"KESTREL OIL", {20, 20, 24, 255}, {250, 200, 30, 255}},  {"NORDVIK", {200, 24, 30, 255}, {250, 250, 250, 255}},
                      {"HALCYON", {24, 60, 160, 255}, {250, 250, 250, 255}},      {"BRISA TYRES", {245, 245, 240, 255}, {20, 20, 24, 255}},
                      {"TUNDRA GRIP", {30, 130, 70, 255}, {250, 250, 250, 255}}, {"OXBOW RACING", {240, 120, 20, 255}, {20, 20, 24, 255}}};
    for (int k = 0; k < 6; ++k) {
        Rectangle c{(k % 2) * 512.0f, 192.0f + (k / 2) * 56.0f, 512.0f, 56.0f};
        ImageDrawRectangleRec(&img, {c.x + 2, c.y + 3, c.width - 4, c.height - 6}, sp[k].bg);
        ImageDrawRectangleRec(&img, {c.x + 10, c.y + c.height - 12, c.width - 20, 3}, sp[k].fg);
        text(sp[k].name, {c.x, c.y - 3, c.width, c.height}, 44, sp[k].fg);
    }
    // windscreen sun strip
    ImageDrawRectangleRec(&img, {0, 432, kAtlasW, 64}, Color{18, 20, 26, 255});
    text("DUSTLINE RALLY", {0, 432, kAtlasW, 64}, 52, Color{245, 245, 245, 255});
    if (const char* dir = std::getenv("DL_DUMPTEX")) ExportImage(img, (std::string(dir) + "/decals.png").c_str());
    Texture2D t = LoadTextureFromImage(img);
    UnloadImage(img);
    GenTextureMipmaps(&t);
    SetTextureFilter(t, TEXTURE_FILTER_TRILINEAR);
    return t;
}

void CarModel::Build(const Livery& L, int variant, int number) {
    Unload();
    MeshBuilder b, d, g, lm, tl, w, in, sw;
    MeshBuilder pF, pR, pB, pW, pL, dsc, ext, spr, dmp, crD, crC, hel, ndl, hnd, dec, wb;

    const Color blk = Rgb(17, 17, 19, kMatTyre), gloss = Rgb(9, 9, 11), gap = Rgb(6, 6, 7, kMatTyre);
    const Color carbon = Rgb(20, 20, 22, kMatCarbon);

    // ----------------------------------------------------------------- body shell
    {
        // the bonnet and both bumpers are their own panels (they can come off)
        Field bonnet = [](const Vector3& p) {
            return std::min({p.z - 0.93f, 1.90f - 0.10f * p.x * p.x - p.z, 0.635f - 0.05f * (p.z - 1.0f) - std::fabs(p.x)});
        };
        auto lineDown = [&](const Vector3& p) {  // the livery's sweep: low at the front wheel, climbing to the tail
            float t = Clampf((1.2f - p.z) / 3.2f, 0.0f, 1.0f);
            return -0.27f + 0.52f * std::pow(t, 1.7f) - p.y;
        };
        std::vector<Layer> side = {
            {[](const Vector3& p) { return -0.265f - p.y; }, blk, &b, 0.004f, false, 0},                               // sills
            {[](const Vector3& p) { float d = 1e9f; for (float wz : kWheelZ) d = std::min(d, std::hypot(p.z - wz, p.y - kArchY)); return kArchR + 0.030f - d; },
             blk, &b, 0.006f, false, 0},                                                                               // arch lips
            {[](const Vector3& p) { return RBox(p.z, p.y, 0.10f, 0.10f, 0.50f, 0.46f, 0.06f, 0.10f); }, gap, &b, 0, false, 0.007f},   // front door
            {[](const Vector3& p) { return std::min(RBox(p.z, p.y, -0.68f, 0.10f, 0.29f, 0.46f, 0.06f, 0.10f), std::hypot(p.z - kWheelZ[1], p.y - kArchY) - 0.47f); },
             gap, &b, 0, false, 0.007f},                                                                               // rear door
            {[](const Vector3& p) { return RBox(p.z, p.y, -1.46f, 0.225f, 0.065f, 0.055f, 0.02f); }, gap, &b, 0, false, 0.006f},      // fuel flap
            {[](const Vector3& p) { return RBox(p.z, p.y, 1.72f, 0.02f, 0.034f, 0.012f, 0.008f); }, Rgb(214, 104, 14), &b, 0.002f, false, 0},  // side repeater
            {[&](const Vector3& p) { return lineDown(p); }, L.stripe, &b, 0, false, 0},
            {[&](const Vector3& p) { return lineDown(p) + 0.022f; }, L.body, &b, 0, false, 0},
            {[&](const Vector3& p) { return lineDown(p) + 0.036f; }, L.accent, &b, 0, false, 0},
        };
        const bool dark2 = L.stripe.r + L.stripe.g + L.stripe.b < 200;
        std::vector<Layer> deck = {
            {bonnet, gap, &b, 0, false, 0.008f},
        };
        std::vector<Layer> bon = {
            {[](const Vector3& p) { return RBox(std::fabs(p.x), p.z, 0.30f, 1.32f, 0.105f, 0.075f, 0.02f, 0.25f); }, gap, &pB, -0.012f, false, 0},   // vents
            {[](const Vector3& p) { return RBox(std::fabs(p.x), p.z, 0.30f, 1.32f, 0.117f, 0.087f, 0.03f, 0.25f); }, carbon, &pB, 0.004f, false, 0},
            {[](const Vector3& p) { return 0.012f - std::fabs(std::fabs(p.x) - 0.165f - 0.02f * (p.z - 1.4f)); }, L.accent, &pB, 0, false, 0},
            {[](const Vector3& p) { return 0.145f + 0.02f * (p.z - 1.4f) - std::fabs(p.x); }, dark2 ? L.stripe : Rgb(18, 19, 22), &pB, 0, false, 0},
        };
        std::vector<float> zs;
        const int S0 = 92;
        for (int i = 0; i <= S0; ++i) zs.push_back(kRearZ + (kFrontZ - kRearZ) * (0.5f - 0.5f * std::cos((float)i / S0 * kPi)));
        for (float wz : kWheelZ)
            for (float e : {-1.0f, 1.0f})
                for (float o : {-0.02f, -0.008f, -0.002f, 0.002f, 0.012f}) zs.push_back(wz + e * (kArchR + o));
        std::sort(zs.begin(), zs.end());
        std::vector<float> zf, ts;
        for (float z : zs)
            if (zf.empty() || z - zf.back() > 0.0015f) zf.push_back(z);
        for (int i = 0; i < 24; ++i) ts.push_back(kTSide * i / 24);
        for (int i = 0; i < 7; ++i) ts.push_back(kTSide + (kTRound - kTSide) * i / 7);
        for (int i = 0; i <= 10; ++i) ts.push_back(kTRound + (1.0f - kTRound) * i / 10);
        const int S = (int)zf.size() - 1, C = (int)ts.size() - 1;
        std::vector<std::vector<PV>> g0(S + 1);
        for (int i = 0; i <= S; ++i)
            for (float t : ts) g0[i].push_back({Shell(zf[i], t, true), ShellNormal(zf[i], t)});
        for (int sd = -1; sd <= 1; sd += 2) {
            auto M = [&](PV v) { v.p.x *= sd; v.n.x *= sd; return v; };
            for (int i = 0; i < S; ++i)
                for (int j = 0; j < C; ++j) {
                    Poly q{M(g0[i][j]), M(g0[i][j + 1]), M(g0[i + 1][j + 1]), M(g0[i + 1][j])};
                    if (ts[j] < kTSide - 0.001f) { Paint(q, side, b, L.body); continue; }
                    Vector3 cen = Vector3Scale(Vector3Add(q[0].p, q[2].p), 0.5f);
                    // the deck under the cabin is covered by the glass from outside and would block the cockpit view
                    if (ts[j] >= kTRound - 0.001f && cen.z > kCabRear + 0.10f && cen.z < kCabFront - 0.05f && std::fabs(cen.x) < CabinBase(cen.z) - 0.03f) continue;
                    Poly in, out;
                    Cut(q, bonnet, in, out);
                    if (in.size() >= 3) {
                        EmitPoly(b, in, Rgb(34, 34, 36, kMatTyre), -0.02f);
                        Paint(in, bon, pB, L.body);
                    }
                    if (out.size() >= 3) Paint(out, deck, b, L.body);
                }
            // wheel wells and the floor's edge: from the cut side inwards
            for (int i = 0; i < S; ++i) {
                PV a = M(g0[i][0]), c = M(g0[i + 1][0]);
                Vector3 a1{sd * 0.42f, a.p.y, a.p.z}, c1{sd * 0.42f, c.p.y, c.p.z};
                Vector3 n = Vector3Normalize(Vector3CrossProduct(Vector3Subtract(c.p, a.p), {(float)sd, 0, 0}));
                if (n.y > 0) n = Neg(n);
                b.TriN(a.p, c.p, c1, n, n, n, gap, gap, gap);
                b.TriN(a.p, c1, a1, n, n, n, gap, gap, gap);
                if (a.p.y > kSillY + 0.03f || c.p.y > kSillY + 0.03f) {  // the well's inner wall
                    Vector3 a2{a1.x, kSillY - 0.03f, a1.z}, c2{c1.x, kSillY - 0.03f, c1.z}, nw{(float)sd, 0, 0};
                    b.TriN(a1, c1, c2, nw, nw, nw, gap, gap, gap);
                    b.TriN(a1, c2, a2, nw, nw, nw, gap, gap, gap);
                }
            }
        }

        // ---- nose and tail
        auto cap = [&](bool front, const std::vector<Layer>& layers) {
            const float zE = front ? kFrontZ : kRearZ, dir = front ? 1.0f : -1.0f, yc = front ? -0.06f : 0.0f;
            const std::vector<PV>& row = g0[front ? S : 0];
            auto F = [&](float x, float y) {
                PV v;
                const float e = 0.003f;
                v.p = {x, y, EndWarp(zE, x, y)};
                float dx = (EndWarp(zE, x + e, y) - EndWarp(zE, x - e, y)) / (2 * e), dy = (EndWarp(zE, x, y + e) - EndWarp(zE, x, y - e)) / (2 * e);
                v.n = Vector3Normalize({-dx * dir, -dy * dir, dir});
                return v;
            };
            const float x1 = 0.90f, y0 = -0.38f, y1 = 0.40f;
            const int NX = 64, NY = 30;
            // a regular grid trimmed by the outline of the last row of the shell
            std::vector<Vector2> ol;
            for (auto& v : row) ol.push_back({v.p.x, v.p.y});
            Field inside = [&](const Vector3& p) {
                float x = std::fabs(p.x), best = 1e9f;
                bool in = false;
                int n = (int)ol.size();
                for (int i = 0; i + 1 < n; ++i) {
                    Vector2 a = ol[i], c = ol[i + 1];
                    float ex = c.x - a.x, ey = c.y - a.y, l2 = ex * ex + ey * ey;
                    float t = l2 > 0 ? Clampf(((x - a.x) * ex + (p.y - a.y) * ey) / l2, 0, 1) : 0;
                    best = std::min(best, std::hypot(x - a.x - ex * t, p.y - a.y - ey * t));
                    if ((a.y > p.y) != (c.y > p.y) && x < a.x + (p.y - a.y) / ey * ex) in = !in;
                }
                best = std::min(best, std::fabs(p.y - ol[0].y));
                return (in && p.y > ol[0].y) ? best : -best;
            };
            for (int i = 0; i < NX; ++i)
                for (int j = 0; j < NY; ++j) {
                    float xa = -x1 + 2 * x1 * i / NX, xb = -x1 + 2 * x1 * (i + 1) / NX, ya = y0 + (y1 - y0) * j / NY, yb = y0 + (y1 - y0) * (j + 1) / NY;
                    Poly in, out;
                    Cut({F(xa, ya), F(xb, ya), F(xb, yb), F(xa, yb)}, inside, in, out);
                    if (in.size() >= 3) Paint(in, layers, b, L.body);
                }
        };
        auto AX = [](const Vector3& p) { return std::fabs(p.x); };
        // headlamps: a slim wedge rising into the wing, black inside, with a light bar along the lower edge
        Field lampF = [&](const Vector3& p) {
            float x = AX(p), k = (x - 0.42f) / 0.40f;
            return std::min({p.y - (0.030f + 0.045f * k), (0.118f + 0.062f * k) - p.y, x - 0.435f - 0.5f * (p.y - 0.03f), 0.835f - x});
        };
        std::vector<Layer> nose = {
            {[&](const Vector3& p) { return std::min(lampF(p) - 0.006f, (0.052f + 0.045f * (AX(p) - 0.42f) / 0.40f) - p.y); }, Rgb(236, 242, 255), &lm, 0.003f, false, 0},
            {lampF, gloss, &b, -0.004f, false, 0},
            {[&](const Vector3& p) { return lampF(p) + 0.007f; }, gap, &b, 0, false, 0},
            // upper grille with slats, and its bright lower line
            {[&](const Vector3& p) { return std::min(RBox(p.x, p.y, 0, 0.078f, 0.400f, 0.036f, 0.012f), 0.0022f - std::fabs(std::fmod(p.y + 1.0f, 0.018f) - 0.009f)); }, Rgb(40, 40, 44), &b, 0.004f, false, 0},
            {[&](const Vector3& p) { return RBox(p.x, p.y, 0, 0.078f, 0.400f, 0.036f, 0.012f); }, gap, &b, -0.004f, false, 0},
            {[&](const Vector3& p) { return RBox(p.x, p.y, 0, 0.078f, 0.410f, 0.045f, 0.018f); }, gloss, &b, 0.002f, false, 0},
            // bumper: the line where it meets the wings, big lower intake, brake ducts, black chin
            {[&](const Vector3& p) { return p.y - 0.016f; }, gap, &b, 0, false, 0.006f},
        };
        std::vector<Layer> bump = {
            {[&](const Vector3& p) { return std::min(RBox(p.x, p.y, 0, -0.145f, 0.46f, 0.088f, 0.03f, 0), 0.0025f - std::fabs(std::fmod(p.y + 1.0f, 0.034f) - 0.017f)); }, Rgb(34, 34, 38, kMatTyre), &pF, 0.004f, false, 0},
            {[&](const Vector3& p) { return RBox(p.x, p.y, 0, -0.145f, 0.46f - 0.35f * (p.y + 0.145f), 0.088f, 0.03f); }, gap, &pF, -0.006f, false, 0},
            {[&](const Vector3& p) { return RBox(p.x, p.y, 0, -0.145f, 0.475f - 0.35f * (p.y + 0.145f), 0.103f, 0.04f); }, blk, &pF, 0.003f, false, 0},
            {[&](const Vector3& p) { return RBox(AX(p), p.y, 0.66f, -0.13f, 0.085f, 0.062f, 0.02f, 0.35f); }, gap, &pF, -0.006f, false, 0},
            {[&](const Vector3& p) { return RBox(AX(p), p.y, 0.66f, -0.13f, 0.098f, 0.075f, 0.03f, 0.35f); }, blk, &pF, 0.003f, false, 0},
            {[&](const Vector3& p) { return -0.262f - p.y; }, blk, &pF, 0.004f, false, 0},
        };
        // tail: wrap-round lamps with a light signature, tailgate line, bumper with a black diffuser
        Field tailF = [&](const Vector3& p) { return RBox(AX(p), p.y, 0.665f, 0.185f, 0.175f, 0.052f, 0.016f, 0.45f); };
        std::vector<Layer> tailL = {
            {[&](const Vector3& p) { return std::min(tailF(p) - 0.007f, 0.0075f - std::fabs(tailF(p) - 0.0145f)); }, Rgb(196, 14, 14), &tl, 0.003f, false, 0},
            {[&](const Vector3& p) { return std::min(tailF(p) - 0.026f, 0.055f - std::fabs(AX(p) - 0.60f)); }, Rgb(150, 10, 10), &tl, 0.002f, false, 0},
            {tailF, Rgb(38, 5, 7), &b, 0, false, 0},
            {[&](const Vector3& p) { return tailF(p) + 0.006f; }, gap, &b, 0, false, 0},
            {[&](const Vector3& p) { return RBox(p.x, p.y, 0, 0.185f, 0.47f, 0.020f, 0.004f); }, gloss, &b, 0.002f, false, 0},   // trim between the lamps
            {[&](const Vector3& p) { return RBox(p.x, p.y, 0, 0.30f, 0.60f, 0.285f, 0.05f); }, gap, &b, 0, false, 0.006f},       // tailgate
            {[&](const Vector3& p) { return RBox(p.x, p.y, 0, 0.082f, 0.285f, 0.064f, 0.015f); }, gloss, &b, -0.004f, false, 0},  // plate recess
        };
        std::vector<Layer> rbump = {
            {[&](const Vector3& p) { return RBox(AX(p), p.y, 0.70f, -0.105f, 0.075f, 0.010f, 0.006f); }, Rgb(120, 10, 12), &pR, 0.002f, false, 0},
            {[&](const Vector3& p) { return RBox(p.x, p.y, 0, -0.30f, 0.60f - 0.5f * (p.y + 0.30f), 0.135f, 0.02f); }, blk, &pR, 0.002f, false, 0},
            {[&](const Vector3& p) { return -0.265f - p.y; }, blk, &pR, 0.004f, false, 0},
        };
        // bumpers: painted into their own mesh, over a dark crash structure on the body
        auto withBumper = [&](bool front, std::vector<Layer>& upper, const std::vector<Layer>& lower, float split, MeshBuilder& part) {
            MeshBuilder shellPart;
            std::swap(b, shellPart);  // collect the lower half separately
            std::vector<Layer> all = lower;
            Field above = [split](const Vector3& p) { return p.y - split; };
            MeshBuilder junk;
            all.insert(all.begin(), Layer{above, L.body, &junk, 0, false, 0});
            cap(front, all);
            part.Append(b);
            b.Clear();
            std::swap(b, shellPart);
            upper.push_back({[split](const Vector3& p) { return split - p.y; }, gap, &b, -0.02f, false, 0});
            cap(front, upper);
        };
        withBumper(true, nose, bump, 0.013f, pF);
        withBumper(false, tailL, rbump, 0.005f, pR);
    }

    // ----------------------------------------------------------------- cabin: glass in black frames, painted roof
    {
        const int S = 72, C = 44;
        Loft lf;
        for (int i = 0; i <= S; ++i) {
            float z = kCabRear + (kCabFront - kCabRear) * i / S;
            float base = BodyTop(z) - 0.03f, h = std::max(CabinHeight(z), 0.004f), hwBase = CabinBase(z);
            std::vector<Vector3> row;
            for (int j = 0; j <= C; ++j) {
                float th = kPi * j / C;
                float c = std::cos(th), sn = std::sin(th);
                float yy = std::pow(sn, 2.0f / 3.5f);
                float hw = hwBase - 0.16f * yy;  // tumblehome: narrower towards the roof
                row.push_back({Sign(c) * std::pow(std::fabs(c), 2.0f / 3.5f) * hw, base + yy * h, z});
            }
            lf.p.push_back(row);
        }
        auto edgeX = [](float z) { return CabinBase(z) - 0.16f; };  // where the roof turns down into the side
        // the three glazed areas, as distances to their edges
        Field screen = [&](const Vector3& p) { return std::min({edgeX(p.z) - 0.055f + 0.05f * (p.z - 0.2f) - std::fabs(p.x), p.z - 0.185f, 0.875f - p.z}); };
        Field rearG = [&](const Vector3& p) { return std::min({edgeX(p.z) - 0.075f - std::fabs(p.x), -1.49f - p.z, p.z + 1.80f}); };
        Field sideG = [&](const Vector3& p) {
            float base = BodyTop(p.z) - 0.03f, top = base + CabinHeight(p.z);
            return std::min({p.y - (base + 0.055f), (top - 0.085f - p.y) * 0.85f, (p.z - (-1.33f + 0.50f * (p.y - base))) * 0.9f});
        };
        Field bPost = [](const Vector3& p) { return 0.040f - std::fabs(p.z + 0.42f - 0.10f * (p.y - 0.35f)); };
        const Color glassCol = Rgb(20, 25, 31);
        std::vector<Layer> sideL = {
            {bPost, gloss, &b, 0, false, 0}, {sideG, glassCol, &g, 0, false, 0},
            {[&](const Vector3& p) { return sideG(p) + 0.018f; }, gloss, &b, 0.002f, false, 0}};
        std::vector<Layer> topL = {
            {screen, glassCol, &g, 0, false, 0}, {[&](const Vector3& p) { return screen(p) + 0.022f; }, gloss, &b, 0.001f, false, 0},
            {rearG, glassCol, &g, 0, false, 0}, {[&](const Vector3& p) { return rearG(p) + 0.024f; }, gloss, &b, 0.001f, false, 0},
            {[](const Vector3& p) { return p.z < -1.36f ? -1.0f : 0.004f - std::fabs(std::fabs(p.x) - 0.52f); }, gap, &b, 0, false, 0}};   // roof ditches
        // the post layer must only colour the glazed part
        sideL[0].f = [&](const Vector3& p) { return std::min(bPost(p), sideG(p)); };
        for (int i = 0; i < S; ++i)
            for (int j = 0; j < C; ++j) {
                Poly q{{lf.p[i][j], lf.Normal(i, j, false)}, {lf.p[i][j + 1], lf.Normal(i, j + 1, false)},
                       {lf.p[i + 1][j + 1], lf.Normal(i + 1, j + 1, false)}, {lf.p[i + 1][j], lf.Normal(i + 1, j, false)}};
                Vector3 cen = Vector3Scale(Vector3Add(q[0].p, q[2].p), 0.5f);
                bool sideFace = std::fabs(cen.x) > edgeX(cen.z) - 0.035f;
                Paint(q, sideFace ? sideL : topL, b, L.body);
            }
    }

    // ----------------------------------------------------------------- details
    const Color chrome = Rgb(196, 198, 204, kMatChrome);
    Color trim = Rgb(24, 24, 28);
    // a flat blade following the nose or tail in plan (splitter, diffuser floor)
    auto blade = [&](MeshBuilder& m, float zE, float out, float y, float th, float halfW, float depth, Color col) {
        const int N = 22;
        float dir = zE > 0 ? 1.0f : -1.0f;
        for (int i = 0; i < N; ++i) {
            float xa = -halfW + 2 * halfW * i / N, xb = -halfW + 2 * halfW * (i + 1) / N;
            float za = EndWarp(zE, xa, -0.25f) + dir * out, zb = EndWarp(zE, xb, -0.25f) + dir * out;
            Vector3 c[8] = {{xa, y - th, za}, {xb, y - th, zb}, {xb, y + th, zb}, {xa, y + th, za},
                            {xa, y - th, za - dir * depth}, {xb, y - th, zb - dir * depth}, {xb, y + th, zb - dir * depth}, {xa, y + th, za - dir * depth}};
            m.Hexa(c, col);
        }
    };
    blade(pF, kFrontZ, 0.045f, -0.375f, 0.007f, 0.80f, 0.16f, carbon);
    blade(pR, kRearZ, 0.0f, -0.375f, 0.007f, 0.62f, 0.20f, carbon);
    for (int k = -2; k <= 2; ++k) pR.Box({k * 0.20f, -0.32f, kRearZ + 0.03f}, {0.006f, 0.055f, 0.055f}, carbon);  // diffuser fins
    d.Box({0, -0.40f, 0}, {0.72f, 0.012f, 1.80f}, Rgb(18, 18, 20));  // skid plate
    // an aerofoil: cambered section swept across the car
    auto foil = [&](MeshBuilder& m, float halfW, Vector3 at, float chord, float angle, Color col) {
        const int N = 12, K = 14;
        auto sec = [&](int k, Vector3& n) {
            float a = kTwoPi * k / K, u = 0.5f + 0.5f * std::cos(a);  // 1 = leading edge
            float th = 0.075f * std::sin(a) * (0.25f + 0.75f * std::sqrt(u)) * (1.15f - 0.55f * u), cam = -0.09f * 4 * u * (1 - u);
            Vector3 q{0, (th + cam) * chord, (u - 0.5f) * chord};
            n = {0, std::sin(a), std::cos(a) * 0.25f};
            float c = std::cos(angle), sn = std::sin(angle);
            n = Vector3Normalize({0, n.y * c - n.z * sn, n.y * sn + n.z * c});
            return Vector3{0, q.y * c - q.z * sn, q.y * sn + q.z * c};
        };
        for (int i = 0; i < N; ++i)
            for (int k = 0; k < K; ++k) {
                Vector3 n0, n1, p0 = Vector3Add(at, sec(k, n0)), p1 = Vector3Add(at, sec((k + 1) % K, n1));
                float xa = -halfW + 2 * halfW * i / N, xb = -halfW + 2 * halfW * (i + 1) / N;
                Vector3 a = p0, bb = p1, c = p1, e = p0;
                a.x = bb.x = xa; c.x = e.x = xb;
                m.TriN(a, bb, c, n0, n1, n1, col, col, col);
                m.TriN(a, c, e, n0, n1, n0, col, col, col);
            }
    };
    auto roofAt = [](float z) { return BodyTop(z) - 0.03f + CabinHeight(z); };
    if (variant == 1) {
        // a small roof spoiler
        foil(pW, 0.54f, {0, roofAt(-1.40f) + 0.030f, -1.52f}, 0.26f, 0.05f, L.body);
        for (int s = -1; s <= 1; s += 2) pW.Box({s * 0.36f, roofAt(-1.40f) + 0.004f, -1.44f}, {0.012f, 0.03f, 0.06f}, gloss);
    } else {
        // rally wing over the end of the roof: main plane, flap above it, end plates and two swan-neck mounts
        float y = roofAt(-1.35f) + (variant == 2 ? 0.17f : 0.115f), zr = -1.62f;
        foil(pW, 0.70f, {0, y, zr}, 0.30f, 0.16f, carbon);
        foil(pW, 0.70f, {0, y + 0.075f, zr - 0.15f}, 0.13f, 0.42f, L.body);
        for (int s = -1; s <= 1; s += 2) {
            Vector3 c[8];
            const float xs[2] = {s * 0.700f, s * 0.709f};
            for (int q = 0; q < 2; ++q) {
                c[q * 4 + 0] = {xs[q], y - 0.085f, zr + 0.10f}; c[q * 4 + 1] = {xs[q], y + 0.055f, zr + 0.17f};
                c[q * 4 + 2] = {xs[q], y + 0.125f, zr - 0.22f}; c[q * 4 + 3] = {xs[q], y - 0.055f, zr - 0.19f};
            }
            pW.Hexa(c, L.body);
            Vector3 foot{s * 0.40f, roofAt(-1.32f) - 0.01f, -1.30f}, knee{s * 0.40f, y - 0.01f, zr + 0.10f};
            Vector3 m[8] = {{foot.x - 0.008f, foot.y, foot.z + 0.07f}, {foot.x + 0.008f, foot.y, foot.z + 0.07f}, {foot.x + 0.008f, foot.y - 0.02f, foot.z - 0.08f}, {foot.x - 0.008f, foot.y - 0.02f, foot.z - 0.08f},
                            {knee.x - 0.008f, knee.y, knee.z + 0.02f}, {knee.x + 0.008f, knee.y, knee.z + 0.02f}, {knee.x + 0.008f, knee.y - 0.012f, knee.z - 0.10f}, {knee.x - 0.008f, knee.y - 0.012f, knee.z - 0.10f}};
            pW.Hexa(m, gloss);
        }
    }
    if (variant == 2) {
        // supercharger scoop on the bonnet, second tailpipe
        Sphere(pB, {0, BodyTopAt(0, 1.32f) + 0.005f, 1.30f}, {0.125f, 0.065f, 0.26f}, L.body, 10, 18);
        pB.Box({0, BodyTopAt(0, 1.52f) + 0.030f, 1.50f}, {0.075f, 0.018f, 0.02f}, gap);
        d.Cylinder({-0.36f, -0.30f, kRearZ + 0.12f}, {-0.36f, -0.30f, kRearZ - 0.035f}, 0.046f, 0.050f, 20, Rgb(120, 120, 126, kMatSatin), false, false);
        exhaustTips.push_back({-0.36f, -0.30f, kRearZ - 0.04f});
    }
    // windscreen wipers parked along the base of the glass
    for (float wx : {-0.12f, 0.42f}) {
        float wz = 0.74f, wy = BodyTop(wz) + CabinHeight(wz) + 0.01f;
        d.Cylinder({wx, wy, wz}, {wx - 0.46f, wy + 0.035f, wz - 0.06f}, 0.008f, 0.006f, 6, Rgb(12, 12, 14), true, true);
        d.Box({wx - 0.23f, wy + 0.01f, wz - 0.03f}, {0.22f, 0.006f, 0.008f}, Rgb(10, 10, 12));
    }
    // roof scoop and aerial
    Sphere(d, {0, roofAt(-0.12f) + 0.002f, -0.14f}, {0.115f, 0.048f, 0.20f}, carbon, 10, 18);
    d.Box({0, roofAt(0.0f) + 0.020f, 0.012f}, {0.075f, 0.013f, 0.02f}, gap);
    d.Cylinder({0.30f, roofAt(-0.75f), -0.75f}, {0.30f, roofAt(-0.75f) + 0.22f, -0.86f}, 0.0045f, 0.0025f, 6, gloss, false, true);
    for (int s = -1; s <= 1; s += 2) {
        // door mirrors: an aero housing on a blade stalk, the glass facing back
        float mx = s * 0.90f, my = 0.445f, mz = 0.50f;
        Sphere(b, {mx, my, mz}, {0.088f, 0.056f, 0.062f}, L.body, 10, 18);
        d.Box({mx, my, mz - 0.036f}, {0.074f, 0.043f, 0.012f}, gloss);
        g.Box({mx, my, mz - 0.050f}, {0.066f, 0.036f, 0.003f}, Rgb(120, 134, 148));
        d.Cylinder({s * 0.755f, 0.375f, mz + 0.03f}, {mx, my - 0.03f, mz + 0.005f}, 0.022f, 0.014f, 8, gloss, false, false);
        for (float hz : {-0.30f, -0.86f}) {  // door handles, body coloured over a shallow dark recess
            float hy = 0.205f, hx = SideX(hy, hz);
            Sphere(d, {s * (hx - 0.004f), hy - 0.004f, hz}, {0.008f, 0.024f, 0.070f}, gap, 6, 14);
            Sphere(b, {s * (hx + 0.008f), hy + 0.002f, hz}, {0.009f, 0.010f, 0.080f}, L.body, 6, 14);
        }
        // side skirt blade
        d.Box({s * (SideX(-0.33f, 0.0f) + 0.012f), -0.365f, 0.02f}, {0.030f, 0.008f, 0.80f}, carbon);
        // door number plates and sponsor stickers (decals: text reads left to right from either side)
        {
            Vector3 n{(float)s, 0, 0};
            float fwdSign = s > 0 ? -1.0f : 1.0f;  // direction of the text along z for a viewer on this side
            auto sideQuad = [&](float zc, float yc, float halfLen, float halfH, Rectangle uv) {
                const int NU = 6, NV = 4;  // laid onto the curved door
                auto P = [&](int u, int v) {
                    float z = zc + fwdSign * halfLen * (2.0f * u / NU - 1.0f), y = yc + halfH * (1.0f - 2.0f * v / NV);
                    return Vector3{s * (SideX(y, z) + 0.004f), y, z};
                };
                for (int u = 0; u < NU; ++u)
                    for (int v = 0; v < NV; ++v)
                        DecalQuad(dec, P(u, v), P(u + 1, v), P(u + 1, v + 1), P(u, v + 1), n,
                                  Rectangle{uv.x + uv.width * u / NU, uv.y + uv.height * v / NV, uv.width / NU, uv.height / NV});
            };
            sideQuad(0.12f, 0.0f, 0.155f, 0.118f, AtlasNumber(number));
            sideQuad(-0.28f, -0.215f, 0.20f, 0.022f, AtlasSponsor(number));
            sideQuad(1.02f, 0.225f, 0.17f, 0.019f, AtlasSponsor(number * 7 + 3));
        }
        // mud flaps
        d.Box({s * 0.76f, -0.42f, kWheelZ[0] - 0.42f}, {0.12f, 0.12f, 0.006f}, blk);
        d.Box({s * 0.76f, -0.42f, kWheelZ[1] - 0.42f}, {0.12f, 0.12f, 0.006f}, blk);
        // exhaust
        if (s > 0) {
            d.Cylinder({0.36f, -0.30f, kRearZ + 0.12f}, {0.36f, -0.30f, kRearZ - 0.035f}, 0.046f, 0.050f, 20, Rgb(120, 120, 126, kMatSatin), false, false);
            d.Cylinder({0.36f, -0.30f, kRearZ + 0.02f}, {0.36f, -0.30f, kRearZ + 0.018f}, 0.045f, 0.045f, 16, gap, false, true);
            exhaustTips.push_back({0.36f, -0.30f, kRearZ - 0.04f});
        }
    }
    // headlamp internals: two projector lenses in chrome bezels behind a clear cover; small fog lamps in the ducts
    auto onNose = [](float x, float y, float out) { return Vector3{x, y, EndWarp(kFrontZ, x, y) + out}; };
    for (int s = -1; s <= 1; s += 2) {
        for (int k = 0; k < 2; ++k) {
            float lx = s * (0.555f + k * 0.125f), ly = 0.092f + k * 0.018f;
            Vector3 c = onNose(lx, ly, -0.008f);
            d.Cylinder(c, Vector3Add(c, {0, 0, 0.012f}), 0.034f, 0.031f, 24, chrome, false, false);
            lm.Cylinder(Vector3Add(c, {0, 0, 0.004f}), Vector3Add(c, {0, 0, 0.0075f}), 0.026f, 0.024f, 20, Rgb(255, 250, 238), false, true);
        }
        Vector3 f = onNose(s * 0.655f, -0.13f, -0.010f);
        pF.Cylinder(f, Vector3Add(f, {0, 0, 0.016f}), 0.036f, 0.034f, 20, chrome, false, false);
        pL.Cylinder(Vector3Add(f, {0, 0, 0.004f}), Vector3Add(f, {0, 0, 0.010f}), 0.030f, 0.028f, 18, Rgb(255, 246, 224), false, true);
        // tow loops
        d.Cylinder({s * 0.30f, -0.30f, kFrontZ - 0.05f}, {s * 0.30f, -0.30f, kFrontZ + 0.03f}, 0.010f, 0.010f, 8, Rgb(176, 24, 22), false, true);
    }
    // number plates front and back
    d.Box({0, -0.075f, kFrontZ + 0.006f}, {0.20f, 0.040f, 0.004f}, Rgb(206, 206, 200));
    d.Box({0, 0.082f, EndWarp(kRearZ, 0, 0.082f) - 0.004f}, {0.21f, 0.043f, 0.004f}, Rgb(206, 206, 200));

    // bonnet pins and a small badge
    for (int s = -1; s <= 1; s += 2) {
        float pz = kFrontZ - 0.27f;
        pB.Cylinder({s * 0.46f, BodyTopAt(0.46f, pz), pz}, {s * 0.46f, BodyTopAt(0.46f, pz) + 0.008f, pz}, 0.016f, 0.014f, 16, chrome, false, true);
    }
    {
        Vector3 c = onNose(0, 0.078f, 0.0f);
        d.Cylinder(c, Vector3Add(c, {0, 0, 0.010f}), 0.027f, 0.025f, 24, chrome, false, true);
        d.Cylinder(Vector3Add(c, {0, 0, 0.010f}), Vector3Add(c, {0, 0, 0.012f}), 0.019f, 0.019f, 24, Rgb(20, 22, 28), false, true);
    }
    // roof number and the windscreen sun strip
    {
        float roofY = roofAt(-0.62f) + 0.008f, roofB = roofAt(-0.92f) + 0.008f;
        DecalQuad(dec, {0.2f, roofY, -0.62f}, {-0.2f, roofY, -0.62f}, {-0.2f, roofB, -0.92f}, {0.2f, roofB, -0.92f}, {0, 1, 0}, AtlasNumber(number));
        // follow the curved glass near the top of the windscreen
        auto glassPt = [&](float z, float th) {
            float base = BodyTop(z) - 0.03f, h = std::max(CabinHeight(z), 0.004f), hwBase = CabinBase(z);
            float c = std::cos(th), sn = std::sin(th);
            float yy = std::pow(sn, 2.0f / 3.5f);
            float hw = hwBase - 0.16f * yy;
            return Vector3{Sign(c) * std::pow(std::fabs(c), 2.0f / 3.5f) * hw, base + yy * h, z};
        };
        Rectangle uv = AtlasBanner();
        const int K = 8;
        float zTop = 0.205f, zBot = 0.315f;
        for (int k = 0; k < K; ++k) {
            // th runs from the right (+x .. viewer's right when seen from the front is +x)
            float th0 = kPi * (0.25f + 0.5f * k / K), th1 = kPi * (0.25f + 0.5f * (k + 1) / K);
            Vector3 a = glassPt(zTop, th0), bb = glassPt(zTop, th1), c = glassPt(zBot, th1), dd = glassPt(zBot, th0);
            Vector3 nrm = Vector3Normalize(Vector3CrossProduct(Vector3Subtract(bb, a), Vector3Subtract(dd, a)));
            if (nrm.z < 0) nrm = Neg(nrm);
            Vector3 off = Vector3Scale(nrm, 0.007f);
            a = Vector3Add(a, off); bb = Vector3Add(bb, off); c = Vector3Add(c, off); dd = Vector3Add(dd, off);
            // th0 is further right (+x) than th1: text left edge is at -x
            float u0 = uv.x + uv.width * (1.0f - (float)k / K), u1 = uv.x + uv.width * (1.0f - (float)(k + 1) / K);
            DecalQuad(dec, bb, a, dd, c, nrm, Rectangle{u1, uv.y, u0 - u1, uv.height});
        }
    }

    // ----------------------------------------------------------------- wheel (rim on +X side)
    {
        Color tyre = Rgb(26, 26, 28, kMatTyre);
        // tyre carcass: rounded shoulders, bulging sidewalls running into the rim bead
        std::vector<Vector2> prof = {{0.24f, -0.118f}, {0.27f, -0.128f}, {0.30f, -0.134f}, {0.322f, -0.13f}, {0.336f, -0.118f},
                                     {0.336f, 0.118f}, {0.322f, 0.13f}, {0.30f, 0.134f}, {0.27f, 0.128f}, {0.24f, 0.118f}};
        Lathe(w, prof, 40, tyre, {0.26f, 0.0f});
        // gravel tread: four rows of staggered chunky blocks
        for (int row = 0; row < 4; ++row) {
            float bx = -0.088f + row * 0.0587f;
            int N = 30;
            for (int k = 0; k < N; ++k) {
                float a = kTwoPi * (k + (row & 1) * 0.5f) / N;
                Matrix xf = MatrixRotateX(a);
                w.Box({bx, 0.338f, 0}, {0.025f, 0.006f, 0.025f}, Rgb(30, 30, 32, kMatTyre), &xf);
            }
        }
        // rim: outer lip, deep barrel, face with a raised centre and lug nuts
        const Color rim = Metal(L.rim);
        w.Cylinder({0.118f, 0, 0}, {0.126f, 0, 0}, 0.245f, 0.238f, 28, Metal(ColorScale(L.rim, 1.1f)), false, false);  // lip
        w.Cylinder({-0.10f, 0, 0}, {0.118f, 0, 0}, 0.232f, 0.232f, 24, Metal(ColorScale(L.rim, 0.45f)), false, false);  // barrel
        w.Cylinder({0.07f, 0, 0}, {0.09f, 0, 0}, 0.232f, 0.232f, 24, Metal(ColorScale(L.rim, 0.35f)), true, false);   // back of the face
        w.Cylinder({0.09f, 0, 0}, {0.13f, 0, 0}, 0.075f, 0.06f, 16, rim, false, true);                     // hub
        w.Cylinder({0.13f, 0, 0}, {0.14f, 0, 0}, 0.035f, 0.03f, 12, Metal(ColorScale(L.rim, 0.6f)), false, true);   // centre nut
        for (int k = 0; k < 5; ++k) {
            float a = kTwoPi * k / 5 + 0.3f;
            Vector3 c{0.132f, std::cos(a) * 0.048f, std::sin(a) * 0.048f};
            w.Cylinder(c, Vector3Add(c, {0.014f, 0, 0}), 0.009f, 0.008f, 6, Rgb(180, 180, 186, kMatChrome), false, true);
        }
        w.Cylinder({0.10f, 0, 0}, {0.12f, 0, 0}, 0.24f, 0.24f, 18, ColorScale(L.rim, 0.25f), false, false);  // shadowed well
        wb = w;  // the blurred wheel shares the tyre and rim, without separate spokes
        // seven twin spokes, dished in towards the hub, rounded on the face
        for (int k = 0; k < 14; ++k) {
            float a = kTwoPi * (k / 2) / 7 + ((k & 1) ? 0.115f : -0.115f);
            float lean = (k & 1) ? 0.045f : -0.045f;
            const int N = 5;
            Vector3 pr[4], pn[4];
            for (int i = 0; i <= N; ++i) {
                float t = (float)i / N, r = 0.05f + 0.188f * t, an = a + lean * t;
                float x = 0.094f + 0.026f * std::pow(t, 1.6f), hw = 0.0145f - 0.0035f * t;
                Vector3 rad{0, std::cos(an), std::sin(an)}, tan{0, -std::sin(an), std::cos(an)};
                Vector3 c = Vector3Scale(rad, r);
                c.x = x;
                Vector3 q[4] = {Vector3Add(c, Vector3Add(Vector3Scale(tan, -hw), {-0.022f, 0, 0})), Vector3Add(c, Vector3Scale(tan, -hw * 0.62f)),
                                Vector3Add(c, Vector3Scale(tan, hw * 0.62f)), Vector3Add(c, Vector3Add(Vector3Scale(tan, hw), {-0.022f, 0, 0}))};
                Vector3 n[4] = {Vector3Normalize(Vector3Add(Vector3Scale(tan, -1), {0.25f, 0, 0})), Vector3Normalize(Vector3Add(Vector3Scale(tan, -0.45f), {1, 0, 0})),
                                Vector3Normalize(Vector3Add(Vector3Scale(tan, 0.45f), {1, 0, 0})), Vector3Normalize(Vector3Add(tan, {0.25f, 0, 0}))};
                if (i > 0)
                    for (int e = 0; e < 3; ++e) {
                        w.TriN(pr[e], pr[e + 1], q[e + 1], pn[e], pn[e + 1], n[e + 1], rim, rim, rim);
                        w.TriN(pr[e], q[e + 1], q[e], pn[e], n[e + 1], n[e], rim, rim, rim);
                    }
                for (int e = 0; e < 4; ++e) { pr[e] = q[e]; pn[e] = n[e]; }
            }
        }
        // spokes smeared into a translucent disc at speed
        Color blur = ColorMix(L.rim, ColorScale(L.rim, 0.55f), 0.5f);
        blur.a = 170;
        wb.Cylinder({0.121f, 0, 0}, {0.126f, 0, 0}, 0.235f, 0.235f, 20, blur, false, true);
        Color ring = ColorScale(L.rim, 0.6f);
        ring.a = 120;
        wb.Cylinder({0.127f, 0, 0}, {0.128f, 0, 0}, 0.14f, 0.14f, 20, ring, false, true);
        // brake disc behind the spokes (drawn on its own so it can glow when hot) and a caliper
        dsc.Cylinder({0.04f, 0, 0}, {0.06f, 0, 0}, 0.19f, 0.19f, 16, Rgb(255, 255, 255), true, true);
    }
    // tailpipe tip ring (glows after bangs) and the suspension: a coil spring around a damper, unit height
    ext.Cylinder({0, 0, 0.004f}, {0, 0, -0.004f}, 0.046f, 0.046f, 10, WHITE, false, true);
    {
        const int turns = 6, per = 10;
        Color sc = Rgb(120, 24, 22);
        for (int k = 0; k < turns * per; ++k) {
            float a0 = kTwoPi * k / per, a1 = kTwoPi * (k + 1) / per;
            Vector3 p0{std::cos(a0) * 0.075f, (float)k / (turns * per), std::sin(a0) * 0.075f};
            Vector3 p1{std::cos(a1) * 0.075f, (float)(k + 1) / (turns * per), std::sin(a1) * 0.075f};
            spr.Cylinder(p0, p1, 0.014f, 0.014f, 4, sc, false, false);
        }
        dmp.Cylinder({0, 0, 0}, {0, 0.55f, 0}, 0.032f, 0.032f, 8, Rgb(40, 40, 44), true, false);
        dmp.Cylinder({0, 0.55f, 0}, {0, 1.0f, 0}, 0.014f, 0.014f, 6, Rgb(200, 200, 205, kMatChrome), false, true);
    }

    // ----------------------------------------------------------------- interior (seen from the cockpit camera)
    {
        Color dash = Rgb(30, 30, 33), cage = Rgb(205, 205, 210, kMatSatin), cloth = Rgb(40, 40, 44);
        float roofY = BodyTop(-0.3f) - 0.03f + CabinHeight(-0.3f);  // the inside of the roof skin
        // a tube following the cabin's shape from a to b, kept inside the glass and roof
        auto tube = [&](Vector3 a, Vector3 b, float r, Color c, int n, float margin, int sides = 8) {
            Vector3 prev = FitCabin(a, margin);
            for (int k = 1; k <= n; ++k) {
                Vector3 q = FitCabin(Vector3Lerp(a, b, (float)k / n), margin);
                in.Cylinder(prev, q, r, r, sides, c, false, false);
                prev = q;
            }
        };
        // dashboard
        {
            // tall enough that the bonnet only shows above it in the distance, as from a real driver's seat
            // its top slopes down under the windscreen so it never pokes up through the scuttle in front of the glass
            Vector3 c[8] = {{-0.72f, 0.15f, 0.40f}, {0.72f, 0.15f, 0.40f}, {0.72f, 0.15f, 0.80f}, {-0.72f, 0.15f, 0.80f},
                            {-0.60f, 0.50f, 0.46f}, {0.60f, 0.50f, 0.46f}, {0.66f, 0.29f, 0.80f}, {-0.66f, 0.29f, 0.80f}};
            in.Hexa(c, dash);
        }
        // dash top: a softer, lighter-grey lower fascia under the dark anti-glare top
        {
            Vector3 c[8] = {{-0.73f, 0.15f, 0.39f}, {0.73f, 0.15f, 0.39f}, {0.73f, 0.15f, 0.41f}, {-0.73f, 0.15f, 0.41f},
                            {-0.66f, 0.40f, 0.44f}, {0.66f, 0.40f, 0.44f}, {0.66f, 0.40f, 0.46f}, {-0.66f, 0.40f, 0.46f}};
            in.Hexa(c, Rgb(58, 58, 62));
        }
        // gauge hood: a low cowl over the dials in front of the driver (left-hand drive: +X)
        {
            Vector3 c[8] = {{0.14f, 0.50f, 0.42f}, {0.58f, 0.50f, 0.42f}, {0.58f, 0.50f, 0.56f}, {0.14f, 0.50f, 0.56f},
                            {0.17f, 0.545f, 0.40f}, {0.55f, 0.545f, 0.40f}, {0.55f, 0.525f, 0.56f}, {0.17f, 0.525f, 0.56f}};
            in.Hexa(c, Rgb(22, 22, 24));
        }
        in.Box({0.36f, 0.45f, 0.452f}, {0.20f, 0.05f, 0.006f}, Rgb(14, 14, 16));  // dial panel
        for (float gx : {0.27f, 0.45f}) {
            in.Cylinder({gx, 0.45f, 0.447f}, {gx, 0.45f, 0.437f}, 0.062f, 0.062f, 18, Rgb(150, 150, 156), false, true);  // bezel
            in.Cylinder({gx, 0.45f, 0.446f}, {gx, 0.45f, 0.434f}, 0.054f, 0.054f, 18, Rgb(236, 236, 230), false, true);  // face
            for (int k = 0; k <= 8; ++k) {  // tick marks over 270 degrees
                float a = 2.36f - 4.71f * k / 8.0f + kPi * 0.5f;
                Vector3 p{gx + std::cos(a) * 0.045f, 0.45f + std::sin(a) * 0.045f, 0.433f};
                in.Box(p, {0.0035f, 0.0035f, 0.001f}, k >= 7 ? Rgb(220, 40, 30) : Rgb(30, 30, 30));
            }
        }
        in.Cylinder({0.36f, 0.405f, 0.447f}, {0.36f, 0.405f, 0.437f}, 0.03f, 0.03f, 14, Rgb(236, 236, 230), false, true);  // oil temp
        // shift lights across the top of the dials
        for (int k = 0; k < 7; ++k)
            in.Box({0.24f + k * 0.04f, 0.51f, 0.447f}, {0.012f, 0.007f, 0.004f}, k < 3 ? Rgb(40, 140, 60) : (k < 5 ? Rgb(170, 140, 30) : Rgb(170, 40, 30)));
        // centre stack: rally trip computer, a switch panel with guarded toggles, the vents
        in.Box({0.0f, 0.40f, 0.452f}, {0.11f, 0.055f, 0.008f}, Rgb(18, 18, 20));
        in.Box({0.0f, 0.405f, 0.443f}, {0.09f, 0.035f, 0.002f}, Rgb(30, 90, 60));
        for (int k = 0; k < 6; ++k) {
            float x = -0.09f + k * 0.036f;
            Color tc = k == 0 ? Rgb(210, 40, 30) : (k < 3 ? Rgb(230, 190, 40) : Rgb(200, 200, 205));
            in.Box({x, 0.28f, 0.425f}, {0.012f, 0.016f, 0.01f}, Rgb(40, 40, 44));
            in.Box({x, 0.29f, 0.413f}, {0.005f, 0.012f, 0.005f}, tc);
        }
        for (float vx : {-0.6f, 0.68f, -0.16f, 0.16f})
            in.Cylinder({vx, 0.36f, 0.43f}, {vx, 0.36f, 0.425f}, 0.04f, 0.04f, 12, Rgb(12, 12, 14), false, true);
        // co-driver's side: the trip meter on a bracket and a map light
        in.Box({-0.36f, 0.53f, 0.42f}, {0.11f, 0.035f, 0.03f}, Rgb(24, 24, 26));
        in.Box({-0.36f, 0.53f, 0.389f}, {0.09f, 0.022f, 0.002f}, Rgb(200, 110, 30));
        in.Cylinder({-0.2f, 0.52f, 0.43f}, {-0.16f, 0.62f, 0.34f}, 0.008f, 0.008f, 6, Rgb(60, 60, 64), false, false);
        // interior mirror
        float mirY = FitCabin({0.0f, 0.75f, 0.30f}, 0.05f).y;  // just under the top of the windscreen
        in.Box({0.0f, mirY, 0.32f}, {0.095f, 0.026f, 0.01f}, Rgb(20, 20, 22));
        in.Box({0.0f, mirY, 0.308f}, {0.087f, 0.019f, 0.002f}, Rgb(72, 84, 98));
        in.Cylinder({0.0f, mirY + 0.02f, 0.32f}, FitCabin({0.0f, mirY + 0.08f, 0.33f}, 0.01f), 0.008f, 0.008f, 6, Rgb(30, 30, 32), false, false);
        // fire extinguisher by the co-driver's seat
        in.Cylinder({-0.12f, -0.12f, -0.05f}, {-0.12f, -0.12f, 0.32f}, 0.05f, 0.05f, 10, Rgb(200, 30, 26), true, true);
        // door cards, floor, seats
        for (int s = -1; s <= 1; s += 2) {
            in.Box({s * 0.76f, 0.15f, -0.25f}, {0.03f, 0.22f, 0.85f}, Rgb(46, 46, 50));
            in.Box({s * 0.36f, 0.05f, -0.42f}, {0.22f, 0.06f, 0.24f}, cloth);   // seat base
            in.Box({s * 0.36f, 0.42f, -0.66f}, {0.22f, 0.34f, 0.05f}, cloth);   // seat back
        }
        in.Box({0, -0.18f, -0.3f}, {0.76f, 0.02f, 1.05f}, Rgb(36, 36, 38));      // floor
        // bucket seats: side bolsters at the hips and shoulders, a head-restraint wing and the harness slots
        for (int s = -1; s <= 1; s += 2) {
            float sx = s * 0.36f;
            for (int w = -1; w <= 1; w += 2) {
                in.Box({sx + w * 0.205f, 0.13f, -0.44f}, {0.03f, 0.09f, 0.22f}, ColorScale(cloth, 1.15f));   // hip bolster
                in.Box({sx + w * 0.215f, 0.36f, -0.6f}, {0.035f, 0.18f, 0.07f}, ColorScale(cloth, 1.15f));   // shoulder wing
                in.Box({sx + w * 0.14f, 0.62f, -0.62f}, {0.03f, 0.07f, 0.08f}, ColorScale(cloth, 1.1f));     // head wing
            }
            in.Box({sx, 0.73f, -0.66f}, {0.12f, 0.02f, 0.05f}, cloth);                                       // seat top
            in.Box({sx, 0.60f, -0.612f}, {0.12f, 0.012f, 0.012f}, Rgb(12, 12, 14));                           // harness slots
            in.Box({sx + s * 0.002f, 0.50f, -0.608f}, {0.06f, 0.05f, 0.002f}, ColorScale(L.accent, 0.7f));     // seat logo panel
            // five-point harness: shoulder straps through the seat back to the harness bar, a cam-lock buckle,
            // lap belts and the crotch strap (all red webbing with satin hardware)
            Color web = Rgb(190, 26, 26);
            for (int w = -1; w <= 1; w += 2) {
                in.Box({sx + w * 0.07f, 0.60f, -0.83f}, {0.022f, 0.005f, 0.12f}, web);
                in.Box({sx + w * 0.11f, 0.14f, -0.36f}, {0.022f, 0.005f, 0.1f}, web);
                in.Box({sx + w * 0.07f, 0.60f, -0.74f}, {0.03f, 0.016f, 0.008f}, Rgb(190, 190, 196, kMatSatin));  // adjusters
            }
            in.Cylinder({sx, 0.19f, -0.30f}, {sx, 0.19f, -0.29f}, 0.04f, 0.04f, 14, Rgb(200, 200, 206, kMatChrome), true, true);  // cam buckle
            in.Box({sx, 0.10f, -0.32f}, {0.022f, 0.08f, 0.005f}, web);
        }
        // harness bar across the main hoop with padding on the bars by the crew's heads
        in.Cylinder(FitCabin({-0.62f, 0.60f, -0.95f}, 0.05f), FitCabin({0.62f, 0.60f, -0.95f}, 0.05f), 0.02f, 0.02f, 8, cage, false, false);
        for (int s = -1; s <= 1; s += 2) {
            tube({s * 0.5f, RoofYAt(0.5f, -0.1f, 0.035f), -0.1f}, {s * 0.5f, RoofYAt(0.5f, -0.6f, 0.035f), -0.6f}, 0.034f, Rgb(20, 20, 22), 2,
                 0.02f, 10);
            in.Cylinder({s * 0.70f, 0.08f, 0.1f}, {s * 0.70f, 0.14f, -0.5f}, 0.032f, 0.032f, 10, Rgb(20, 20, 22), true, true);
        }
        // driver's door: a window net in a frame (mesh of thin straps) and a pull strap on each door card
        {
            // a fine mesh of narrow straps just inside the side glass (which leans in towards the roof)
            const float nx = 0.76f, z0 = -0.6f, z1 = -0.12f, y0 = 0.34f, y1 = roofY - 0.16f;
            Color net = Rgb(28, 28, 30);
            for (int k = 0; k <= 11; ++k) {
                float z = z0 + (z1 - z0) * k / 11.0f;
                tube({nx, y0, z}, {nx, y1, z}, 0.003f, net, 3, 0.035f, 4);
            }
            for (int k = 0; k <= 7; ++k) {
                float y = y0 + (y1 - y0) * k / 7.0f;
                tube({nx, y, z0}, {nx, y, z1}, 0.003f, net, 1, 0.035f, 4);
            }
            tube({nx, y0, z0}, {nx, y0, z1}, 0.01f, net, 1, 0.035f, 6);    // hem
            tube({nx, y1, z0}, {nx, y1, z1}, 0.01f, cage, 1, 0.035f, 6);   // net rod
        }
        for (int s = -1; s <= 1; s += 2) {
            in.Box({s * 0.735f, 0.24f, -0.1f}, {0.006f, 0.012f, 0.16f}, Rgb(200, 30, 26));                    // door pull strap
            in.Box({s * 0.735f, 0.02f, -0.3f}, {0.006f, 0.1f, 0.3f}, ColorScale(Rgb(46, 46, 50), 0.8f));      // card recess
        }
        // footwells: a chequer-plate floor (ribbed aluminium) and a pedal box with an organ-hinged throttle
        for (int s = -1; s <= 1; s += 2) {
            float fx = s * 0.34f;
            in.Box({fx, -0.158f, 0.18f}, {0.2f, 0.003f, 0.2f}, Rgb(150, 152, 156, kMatSatin));
            for (int k = 0; k < 9; ++k) {
                float z = 0.02f + k * 0.04f;
                for (int j = 0; j < 5; ++j)
                    in.Box({fx - 0.16f + j * 0.08f + (k & 1) * 0.04f, -0.152f, z}, {0.016f, 0.004f, 0.004f},
                           Rgb(176, 178, 182, kMatSatin));
            }
        }
        {
            Color ped = Rgb(170, 170, 176, kMatSatin);
            in.Box({0.36f, 0.08f, 0.38f}, {0.16f, 0.03f, 0.04f}, Rgb(30, 30, 32));                   // pedal box housing
            const float px[3] = {0.25f, 0.36f, 0.46f};
            for (int k = 0; k < 3; ++k) {
                float top = k == 2 ? -0.02f : 0.06f;
                in.Cylinder({px[k], 0.08f, 0.36f}, {px[k], top - 0.06f, 0.30f}, 0.008f, 0.008f, 6, Rgb(40, 40, 44), false, false);
                Vector3 pc{px[k], top - 0.08f, 0.29f};
                in.Box(pc, {k == 1 ? 0.045f : 0.035f, 0.045f, 0.008f}, ped);
                for (int r = -1; r <= 1; ++r) in.Box(Vector3Add(pc, {0, r * 0.025f, -0.009f}), {0.03f, 0.004f, 0.003f}, Rgb(30, 30, 32));
            }
            in.Box({0.52f, -0.12f, 0.24f}, {0.04f, 0.03f, 0.09f}, Rgb(60, 60, 64));  // dead pedal
        }
        // co-driver's footrest plate, intercom box with coiled cables, and a pace-note book clipped to the dash
        in.Box({-0.36f, -0.08f, 0.32f}, {0.14f, 0.07f, 0.008f}, Rgb(150, 152, 156, kMatSatin));
        in.Box({0.0f, 0.12f, 0.30f}, {0.05f, 0.03f, 0.04f}, Rgb(24, 24, 26));
        for (int s = -1; s <= 1; s += 2)
            for (int k = 0; k < 6; ++k) {
                float a0 = k * 1.2f, a1 = (k + 1) * 1.2f;
                Vector3 p0{s * (0.05f + k * 0.035f), 0.12f + std::sin(a0) * 0.015f, 0.28f - k * 0.05f + std::cos(a0) * 0.015f};
                Vector3 p1{s * (0.05f + (k + 1) * 0.035f), 0.12f + std::sin(a1) * 0.015f, 0.28f - (k + 1) * 0.05f + std::cos(a1) * 0.015f};
                in.Cylinder(p0, p1, 0.005f, 0.005f, 4, Rgb(16, 16, 18), false, false);
            }
        in.Box({-0.44f, 0.49f, 0.50f}, {0.08f, 0.008f, 0.05f}, Rgb(150, 146, 134));   // pace-note book
        in.Box({-0.44f, 0.50f, 0.50f}, {0.025f, 0.003f, 0.04f}, Rgb(120, 30, 24));    // clip
        // switch panel: lit LED rings beside each toggle, a big rotary for the lights and a fuse-box cover
        for (int k = 0; k < 6; ++k) {
            float x = -0.09f + k * 0.036f;
            in.Box({x, 0.255f, 0.414f}, {0.004f, 0.004f, 0.002f}, k < 2 ? Rgb(255, 60, 40) : Rgb(60, 230, 90));
        }
        in.Cylinder({0.12f, 0.27f, 0.42f}, {0.12f, 0.27f, 0.405f}, 0.02f, 0.016f, 12, Rgb(36, 36, 40), true, true);
        in.Box({-0.2f, 0.22f, 0.43f}, {0.07f, 0.05f, 0.006f}, Rgb(54, 54, 58));
        // roof: a scoop vent and the extinguisher pull handle
        in.Box({0.0f, roofY - 0.052f, -0.25f}, {0.12f, 0.008f, 0.1f}, Rgb(28, 28, 30));
        for (int k = 0; k < 5; ++k) in.Box({0.0f, roofY - 0.06f, -0.33f + k * 0.04f}, {0.11f, 0.003f, 0.004f}, Rgb(14, 14, 16));
        in.Cylinder({-0.05f, roofY - 0.06f, 0.05f}, {-0.05f, roofY - 0.1f, 0.05f}, 0.012f, 0.012f, 6, Rgb(200, 30, 26), false, true);
        // headliner (faces inwards: a thin box seen from below)
        {
            // the inside of the roof skin, following its curve (the roof itself is only drawn from outside)
            const int S = 12, C = 12;
            const float z0 = -0.96f, z1 = 0.14f;
            auto P = [&](int ii, int jj, Vector3& n) {
                float z = z0 + (z1 - z0) * ii / S;
                float th = kPi * (0.16f + 0.68f * jj / C);
                float base = BodyTop(z) - 0.03f, h = CabinHeight(z) - 0.014f, hwBase = CabinBase(z) - 0.014f;
                float c = std::cos(th), sn = std::sin(th);
                float yy = std::pow(sn, 2.0f / 3.5f);
                float hw = hwBase - 0.16f * yy;
                Vector3 q{Sign(c) * std::pow(std::fabs(c), 2.0f / 3.5f) * hw, base + yy * h, z};
                n = Vector3Normalize({-q.x / std::max(hw, 0.1f), -(q.y - base) / std::max(h, 0.1f), 0.0f});
                return q;
            };
            Color hl = Rgb(70, 70, 74);
            for (int i = 0; i < S; ++i)
                for (int j = 0; j < C; ++j) {
                    Vector3 na, nb, nc, nd;
                    Vector3 a = P(i, j, na), bq = P(i, j + 1, nb), c = P(i + 1, j + 1, nc), d = P(i + 1, j, nd);
                    in.TriN(a, bq, c, na, nb, nc, hl, hl, hl);
                    in.TriN(a, c, d, na, nc, nd, hl, hl, hl);
                }
        }
        // roll cage: A-pillar bars, roof hoop, door bars, X brace
        float aTopZ = 0.12f, aBotZ = 0.78f;
        const float railX = 0.5f;  // the roof rails run along the roof edges, beside the crew's helmets
        for (int s = -1; s <= 1; s += 2) {
            // the cage follows the shell: A-pillar bars up the windscreen pillars, rails along the roof edges
            tube({s * 0.66f, 0.30f, aBotZ}, {s * railX, RoofYAt(railX, aTopZ, 0.035f), aTopZ}, 0.022f, cage, 8, 0.035f);
            tube({s * railX, RoofYAt(railX, aTopZ, 0.035f), aTopZ}, {s * railX, RoofYAt(railX, -0.95f, 0.035f), -0.95f}, 0.022f, cage, 3, 0.035f);
            tube({s * 0.60f, -0.15f, -0.95f}, {s * railX, RoofYAt(railX, -0.95f, 0.035f), -0.95f}, 0.024f, cage, 6, 0.035f);
            in.Cylinder({s * 0.70f, 0.05f, 0.60f}, {s * 0.70f, 0.18f, -0.90f}, 0.02f, 0.02f, 8, cage, false, false);
            // A-pillar trim inside the glass so the windscreen has visible edges from inside
            tube({s * 0.70f, 0.34f, aBotZ + 0.04f}, {s * 0.50f, RoofYAt(0.5f, 0.24f, 0.05f), 0.24f}, 0.045f, ColorScale(L.body, 0.5f), 8,
                 0.05f, 6);
        }
        // front and rear roof bars arch with the roof between the rails
        for (float bz : {aTopZ, -0.95f}) {
            const int n = 8;
            Vector3 prev{-railX, RoofYAt(railX, bz, 0.035f), bz};
            for (int k = 1; k <= n; ++k) {
                float x = -railX + 2.0f * railX * k / n;
                Vector3 q{x, RoofYAt(x, bz, 0.035f), bz};
                in.Cylinder(prev, q, 0.022f, 0.022f, 8, cage, false, false);
                prev = q;
            }
        }
        in.Cylinder(FitCabin({-0.58f, -0.1f, -0.98f}, 0.035f), {railX, RoofYAt(railX, -0.98f, 0.035f), -0.98f}, 0.02f, 0.02f, 8, cage, false, false);
        in.Cylinder(FitCabin({0.58f, -0.1f, -0.98f}, 0.035f), {-railX, RoofYAt(railX, -0.98f, 0.035f), -0.98f}, 0.02f, 0.02f, 8, cage, false, false);
        // gear lever and handbrake
        // sequential shifter: a tall lever leaning back towards the driver, with a gaiter and a knob
        in.Cylinder({0.10f, -0.02f, 0.16f}, {0.10f, 0.06f, 0.14f}, 0.05f, 0.03f, 10, Rgb(26, 26, 28), true, true);
        in.Cylinder({0.10f, 0.05f, 0.14f}, {0.13f, 0.40f, 0.02f}, 0.012f, 0.012f, 6, Rgb(170, 170, 176), false, false);
        Sphere(in, {0.13f, 0.42f, 0.015f}, {0.025f, 0.03f, 0.025f}, Rgb(20, 20, 22), 4, 8);
        in.Cylinder({0.12f, 0.05f, -0.05f}, {0.12f, 0.36f, 0.12f}, 0.014f, 0.014f, 6, Rgb(200, 40, 30), false, true);

        // steering wheel (built around its own axis, drawn with the steering rotation): a deep-dish rally
        // wheel with a suede rim, three brushed spokes dished away from the driver and a yellow top stripe
        const int R = 30;
        const float rimR = kWheelRim;
        for (int k = 0; k < R; ++k) {
            float a0 = kTwoPi * k / R, a1 = kTwoPi * (k + 1) / R;
            Vector3 p0{std::cos(a0) * rimR, std::sin(a0) * rimR, 0}, p1{std::cos(a1) * rimR, std::sin(a1) * rimR, 0};
            sw.Cylinder(p0, p1, 0.022f, 0.022f, 8, Rgb(34, 32, 32), false, false);
        }
        sw.Box({0, rimR, 0}, {0.007f, 0.0235f, 0.0235f}, Rgb(240, 200, 30));  // top-centre stripe
        for (float a : {0.0f, kPi, -kPi * 0.5f}) {
            Vector3 tip{std::cos(a) * (rimR - 0.01f), std::sin(a) * (rimR - 0.01f), 0};
            Vector3 mid{std::cos(a) * 0.07f, std::sin(a) * 0.07f, 0.045f};
            sw.Cylinder(tip, mid, 0.011f, 0.016f, 6, Rgb(150, 150, 156), false, false);
            sw.Cylinder(mid, {0, 0, 0.06f}, 0.016f, 0.02f, 6, Rgb(150, 150, 156), false, false);
        }
        sw.Cylinder({0, 0, 0.06f}, {0, 0, 0.035f}, 0.05f, 0.05f, 14, Rgb(24, 24, 26), true, true);  // centre pad
        sw.Cylinder({0, 0, 0.034f}, {0, 0, 0.03f}, 0.03f, 0.03f, 14, Rgb(200, 40, 34), false, true);  // horn badge
        sw.Cylinder({0, 0, 0.06f}, {0, 0, 0.16f}, 0.03f, 0.03f, 10, Rgb(40, 40, 44), false, false);   // quick release / column

        // gauge needle (unit: points up from the dial centre)
        ndl.Box({0, 0.022f, 0}, {0.003f, 0.024f, 0.002f}, Rgb(255, 60, 30));
        // gloved hands gripping the rim at a quarter to three (they turn with the wheel; arms posed per frame)
        Color glove = Rgb(30, 30, 34), gloveCuff = ColorScale(L.accent, 0.8f);
        for (int s = -1; s <= 1; s += 2) {
            Vector3 hp{s * kWheelRim, 0.012f, -0.012f};
            Sphere(hnd, hp, {0.036f, 0.05f, 0.04f}, glove, 5, 8);                            // fist round the rim
            hnd.Box(Vector3Add(hp, {-s * 0.012f, 0.0f, 0.03f}), {0.022f, 0.042f, 0.012f}, ColorScale(glove, 1.3f));  // knuckles
            Sphere(hnd, Vector3Add(hp, {-s * 0.03f, 0.03f, -0.01f}), {0.014f, 0.022f, 0.014f}, glove, 4, 6);  // thumb over the rim
            hnd.Cylinder(Vector3Add(hp, {s * 0.004f, -0.02f, -0.04f}), Vector3Add(hp, {s * 0.01f, -0.03f, -0.075f}), 0.034f, 0.038f, 8,
                         gloveCuff, true, true);  // cuff
        }
        {
            MeshBuilder arm;
            arm.Cylinder({0, 0, 0}, {0, 0, 1}, 1.0f, 1.0f, 10, WHITE, true, true);
            armSeg = arm.Build();
        }
        // crew: race suits, belts; heads are drawn separately (they move)
        Color suit = ColorScale(L.body, 0.8f), suitCo = ColorScale(L.accent, 0.75f);
        suitColor = suit;
        auto crewBody = [&](MeshBuilder& m, float x, Color sc, bool driver) {
            m.Box({x, 0.32f, -0.5f}, {0.17f, 0.2f, 0.11f}, sc);                      // torso
            m.Box({x, 0.13f, -0.32f}, {0.16f, 0.06f, 0.16f}, ColorScale(sc, 0.85f));  // thighs
            m.Box({x, 0.0f, 0.02f}, {0.13f, 0.17f, 0.06f}, ColorScale(sc, 0.8f));     // shins
            m.Cylinder({x, 0.52f, -0.5f}, {x, 0.6f, -0.49f}, 0.05f, 0.05f, 6, Rgb(30, 30, 30), false, false);  // neck / HANS
            for (int s = -1; s <= 1; s += 2)
                m.Box({x + s * 0.09f, 0.34f, -0.385f}, {0.022f, 0.2f, 0.006f}, Rgb(200, 30, 30));  // harness
            if (driver) {
                // the driver's arms are posed every frame so the hands stay on the turning wheel
            } else {
                for (int s = -1; s <= 1; s += 2)
                    m.Cylinder({x + s * 0.17f, 0.47f, -0.5f}, {x + s * 0.11f, 0.24f, -0.2f}, 0.045f, 0.04f, 6, sc, true, true);
                m.Box({x, 0.24f, -0.14f}, {0.11f, 0.008f, 0.08f}, Rgb(240, 238, 228));  // pace notes
            }
        };
        crewBody(crD, 0.36f, suit, true);
        crewBody(crC, -0.36f, suitCo, false);
        // helmet (white, tinted per crew member when drawn) with a dark visor
        Sphere(hel, {0, 0, 0}, {0.125f, 0.135f, 0.14f}, Rgb(250, 250, 250));
        hel.Box({0, -0.005f, 0.1f}, {0.095f, 0.035f, 0.04f}, Rgb(20, 22, 28));
        hel.Box({0, 0.135f, 0}, {0.03f, 0.008f, 0.12f}, Rgb(60, 60, 64));
        helmetCol[0] = L.accent;
        helmetCol[1] = ColorMix(L.stripe, Rgb(250, 250, 250), 0.5f);
    }

    MeshBuilder* pb[kPartCount] = {&pF, &pR, &pB, &pW};
    for (int i = 0; i < kPartCount; ++i) {
        partCenter[i] = Centroid(*pb[i]);
        parts[i] = pb[i]->Build();
    }
    partLamps = pL.Build();
    body = b.Build();
    dark = d.Build();
    glass = g.Build();
    lamps = lm.Build();
    tail = tl.Build();
    wheel = w.Build();
    wheelBlur = wb.Build();
    interior = in.Build();
    steeringWheel = sw.Build();
    disc = dsc.Build();
    exhaustTip = ext.Build();
    spring = spr.Build();
    damper = dmp.Build();
    crewD = crD.Build();
    crewC = crC.Build();
    helmet = hel.Build();
    needle = ndl.Build();
    hands = hnd.Build();
    decals = dec.Build();
    built = true;
}

void CarModel::Unload() {
    if (!built) return;
    for (Mesh* m : {&body, &dark, &glass, &lamps, &tail, &wheel, &wheelBlur, &interior, &steeringWheel, &partLamps, &disc, &exhaustTip,
                    &spring, &damper, &crewD, &crewC, &helmet, &needle, &hands, &decals, &armSeg})
        if (m->vertexCount > 0) UnloadMesh(*m);
    for (Mesh& m : parts)
        if (m.vertexCount > 0) UnloadMesh(m);
    exhaustTips.clear();
    built = false;
}

void CarModel::DrawPart(Renderer& r, int part, Matrix xf, const CarLook* look) const {
    if (!built || part < 0 || part >= kPartCount) return;
    CarLook none;
    const CarLook& lk = look ? *look : none;
    bool shadow = r.InShadowPass();
    if (!shadow) r.SetCarSurface(true, lk.dirt, lk.dirtColor, lk.damage, lk.weather, lk.dents);
    if (!shadow) r.SetMaterialTags(true);
    r.Draw(parts[part], part == kPartBonnet || part == kPartWing ? MatKind::Paint : MatKind::Rubber, xf);
    if (part == kPartBumperF) r.Draw(partLamps, MatKind::Rubber, xf, Rgb(150, 140, 120));  // smashed lamps, dark
    if (!shadow) r.SetCarSurface(false);
    if (!shadow) r.SetMaterialTags(false);
}

void CarModel::Draw(Renderer& r, const CarPose& pose, Color tint, const CarLook* look, bool cockpit) const {
    if (!built) return;
    CarLook none;
    const CarLook& lk = look ? *look : none;
    bool shadow = r.InShadowPass();
    bool ghost = tint.a < 250;
    r.SetPropDetail(false);
    if (!shadow) r.SetMaterialTags(!ghost);
    if (!shadow) r.SetCarSurface(true, lk.dirt, lk.dirtColor, lk.damage, lk.weather, lk.dents);
    r.Draw(body, MatKind::Paint, pose.xf, tint);
    r.Draw(dark, MatKind::Rubber, pose.xf, tint);
    for (int i = 0; i < kPartCount; ++i)
        if (!lk.lost[i]) r.Draw(parts[i], i == kPartBonnet || i == kPartWing ? MatKind::Paint : MatKind::Rubber, pose.xf, tint);
    // smashed lamps go dark
    float headOk = lk.damage[0] > 0.6f ? 0.12f : 1.0f - lk.damage[0] * 0.4f;
    float tailOk = lk.damage[1] > 0.6f ? 0.15f : 1.0f;
    r.Draw(lamps, MatKind::Glow, pose.xf, ColorScale(tint, headOk));
    if (!lk.lost[kPartBumperF]) r.Draw(partLamps, MatKind::Glow, pose.xf, ColorScale(tint, headOk));
    Color tailTint = ColorMix(Rgb(120, 120, 120, tint.a), Rgb(255, 255, 255, tint.a), pose.brake);
    r.Draw(tail, MatKind::Glow, pose.xf, ColorScale(tailTint, tailOk));
    if (shadow) {
        r.Draw(glass, MatKind::Glass, pose.xf, tint);
    } else {
        r.SetCarSurface(false);
        if (!ghost) {
            // the cabin is seen through the glass: interior, crew, steering wheel and gauges
            r.Draw(interior, MatKind::Prop, pose.xf, tint);
            r.Draw(crewC, MatKind::Prop, pose.xf, tint);
            if (!cockpit) r.Draw(crewD, MatKind::Prop, pose.xf, tint);
            for (int k = cockpit ? 1 : 0; k < 2; ++k) {
                Vector3 hp = k == 0 ? Vector3Add({0.36f, 0.645f, -0.49f}, pose.headDriver) : Vector3Add({-0.36f, 0.645f, -0.49f}, pose.headCo);
                Matrix hm = k == 1 ? MatrixRotateX(0.45f * pose.coLook) : MatrixIdentity();
                hm = MatrixMultiply(hm, MatrixTranslate(hp.x, hp.y, hp.z));
                r.Draw(helmet, MatKind::Paint, MatrixMultiply(hm, pose.xf), helmetCol[k]);
            }
            // column tilted towards the driver, wheel turns several times the road wheel angle
            Matrix m = MatrixMultiply(MatrixRotateZ(-pose.steer * kWheelTurns), MatrixRotateX(kWheelTilt));
            m = MatrixMultiply(m, MatrixTranslate(kWheelPos.x, kWheelPos.y, kWheelPos.z));
            r.Draw(steeringWheel, MatKind::Rubber, MatrixMultiply(m, pose.xf), tint);
            r.Draw(hands, MatKind::Prop, MatrixMultiply(m, pose.xf), tint);
            // arms: shoulders stay in the seat, wrists follow the gloves round the rim, elbows bend out and down
            for (int s = -1; s <= 1; s += 2) {
                Vector3 sh{kWheelPos.x + s * 0.2f, 0.50f + pose.headDriver.y * 0.5f, -0.46f + pose.headDriver.z * 0.5f};
                Vector3 wrist = Vector3Transform({s * kWheelRim, -0.01f, -0.07f}, m);
                const float l1 = 0.32f, l2 = 0.31f;
                Vector3 d = Vector3Subtract(wrist, sh);
                float dist = Clampf(Vector3Length(d), 0.1f, l1 + l2 - 0.005f);
                Vector3 dir = Vector3Normalize(d);
                Vector3 pole{s * 0.75f, -0.65f, 0.05f};
                pole = Vector3Normalize(Vector3Subtract(pole, Vector3Scale(dir, Vector3DotProduct(pole, dir))));
                float a = (l1 * l1 - l2 * l2 + dist * dist) / (2.0f * dist);
                float h = std::sqrt(std::max(0.0f, l1 * l1 - a * a));
                Vector3 elbow = Vector3Add(Vector3Add(sh, Vector3Scale(dir, a)), Vector3Scale(pole, h));
                Vector3 hand = Vector3Add(sh, Vector3Scale(dir, Vector3Length(d)));
                auto seg = [&](Vector3 A, Vector3 B, float rad) {
                    Vector3 z = Vector3Subtract(B, A);
                    float len = Vector3Length(z);
                    if (len < 1e-4f) return;
                    z = Vector3Scale(z, 1.0f / len);
                    Vector3 ref = std::fabs(z.y) < 0.9f ? Vector3{0, 1, 0} : Vector3{1, 0, 0};
                    Vector3 x = Vector3Normalize(Vector3CrossProduct(ref, z));
                    Vector3 y = Vector3CrossProduct(z, x);
                    Matrix sm = MatrixIdentity();
                    sm.m0 = x.x * rad; sm.m1 = x.y * rad; sm.m2 = x.z * rad;
                    sm.m4 = y.x * rad; sm.m5 = y.y * rad; sm.m6 = y.z * rad;
                    sm.m8 = z.x * len; sm.m9 = z.y * len; sm.m10 = z.z * len;
                    sm.m12 = A.x; sm.m13 = A.y; sm.m14 = A.z;
                    r.Draw(armSeg, MatKind::Prop, MatrixMultiply(sm, pose.xf), ColorTint(suitColor, tint));
                };
                seg(sh, elbow, 0.05f);
                seg(elbow, hand, 0.042f);
            }
            if (cockpit) {
                // rev counter and speedometer needles sweep 270 degrees
                const float gx[2] = {0.27f, 0.45f};
                const float val[2] = {Sat(pose.rpm01), Sat(pose.speed01)};
                for (int k = 0; k < 2; ++k) {
                    Matrix nm = MatrixMultiply(MatrixRotateZ(2.36f - 4.71f * val[k]), MatrixTranslate(gx[k], 0.45f, 0.430f));
                    r.Draw(needle, MatKind::Glow, MatrixMultiply(nm, pose.xf), WHITE);
                }
            }
        }
        // hot tailpipes glow orange after bangs
        if (pose.exhaustGlow > 0.12f && !ghost)
            for (const Vector3& e : exhaustTips) {
                float gk = Sat((pose.exhaustGlow - 0.12f) / 0.88f);
                Color gc = ColorMix(Rgb(120, 30, 10), Rgb(255, 170, 70), gk);
                r.Draw(exhaustTip, MatKind::Glow, MatrixMultiply(MatrixTranslate(e.x, e.y, e.z + 0.052f), pose.xf), ColorScale(gc, 0.05f + 0.5f * gk * gk));
            }
    }
    for (int i = 0; i < 4; ++i) {
        bool left = pose.wheelLocal[i].x > 0;
        bool front = pose.wheelLocal[i].z > 0;
        Matrix m = MatrixRotateX(left ? pose.spin[i] : -pose.spin[i]);
        if (!left) m = MatrixMultiply(m, MatrixRotateY(kPi));
        if (front) m = MatrixMultiply(m, MatrixRotateY(-pose.steer));
        m = MatrixMultiply(m, MatrixTranslate(pose.wheelLocal[i].x, pose.wheelLocal[i].y, pose.wheelLocal[i].z));
        m = MatrixMultiply(m, pose.xf);
        bool fast = std::fabs(pose.spinRate[i]) > 22.0f && !shadow;
        if (!shadow) {
            // brake disc: steel grey, glowing cherry to orange when hot
            float h = Sat(pose.brakeHeat[i]);
            if (h > 0.08f) {
                Color hc = ColorMix(Rgb(110, 22, 8), Rgb(255, 150, 50), h);
                r.Draw(disc, MatKind::Glow, m, ColorScale(hc, 0.25f + 0.75f * h));
            } else {
                r.Draw(disc, MatKind::Rubber, m, Rgb(112, 108, 102));
            }
        }
        r.Draw(fast ? wheelBlur : wheel, MatKind::Rubber, m, tint);
        if (!shadow && !ghost) {
            // coil-over: from the hub up into the arch, compressing with the suspension
            Vector3 wl = pose.wheelLocal[i];
            float x = wl.x > 0 ? wl.x - 0.24f : wl.x + 0.24f;
            Vector3 bot{x, wl.y + 0.06f, wl.z};
            float top = 0.32f;
            float len = std::max(0.15f, top - bot.y);
            Matrix sm = MatrixMultiply(MatrixScale(1.0f, len, 1.0f), MatrixTranslate(bot.x, bot.y, bot.z));
            sm = MatrixMultiply(sm, pose.xf);
            r.Draw(spring, MatKind::Paint, sm, tint);
            r.Draw(damper, MatKind::Rubber, sm, tint);
        }
    }
    if (!shadow) {
        r.SetCarSurface(true, lk.dirt, lk.dirtColor, lk.damage, lk.weather, lk.dents);
        if (!cockpit) r.Draw(glass, MatKind::Glass, pose.xf, ghost ? tint : ColorAlpha(tint, 0.8f));
        if (!ghost) r.Draw(decals, MatKind::Decal, pose.xf, tint);
        r.SetCarSurface(false);
        r.SetMaterialTags(false);
    }
    r.SetPropDetail(true);
}

}  // namespace rally
