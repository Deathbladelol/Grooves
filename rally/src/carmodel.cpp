// Dustline Rally - car model construction.
//
// The body is a smooth loft: rounded (superellipse) cross sections placed along the car, with
// width, roof and floor profiles that give a compact rally hatchback with blistered arches.
// Livery colours are assigned per triangle from the triangle's position, which gives crisp
// two-tone paint schemes without textures.
#include "carmodel.hpp"
#include "mesh_builder.hpp"

namespace rally {

// materials marked in the vertex alpha (255 - id); the lit shader decodes them while matTags / carMode is on
constexpr int kMatChrome = 254, kMatCarbon = 253, kMatSatin = 252, kMatTyre = 251;
static Color Metal(Color c) { c.a = kMatSatin; return c; }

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
// round wheel arches: the side panel is cut away in a circle around each wheel
constexpr float kArchR = 0.43f, kArchY = -0.27f;
float BodyBottom(float z) {
    float b = -0.36f;
    float u = z > 0 ? z / kFrontZ : z / kRearZ;
    b += 0.10f * SmoothStep(0.82f, 1.0f, u);
    for (float wz : kWheelZ) {
        float dz = z - wz;
        if (std::fabs(dz) < kArchR) b = std::max(b, kArchY + std::sqrt(kArchR * kArchR - dz * dz));
    }
    return b;
}

// --- cabin (greenhouse) profiles
constexpr float kCabFront = 0.86f, kCabRear = -1.50f;
// cockpit ergonomics (car space, left-hand drive): the wheel sits about half a metre in front of the
// driver's eyes and a hand-span below them, its top leaning back towards the chest
constexpr float kWheelRim = 0.18f;
constexpr Vector3 kWheelPos{0.36f, 0.42f, 0.14f};
constexpr float kWheelTilt = -0.40f;
constexpr float kWheelTurns = 3.6f;  // wheel rotation per radian of road-wheel steer
float CabinHeight(float z) {
    float up = SmoothStep(kCabFront, 0.12f, z);           // windscreen
    float down = SmoothStep(kCabRear, -0.95f, z);          // rear window
    return 0.50f * std::min(up, down);
}
// The greenhouse (the cabin loft) is a rounded section that narrows towards the roof. CabinHalfWidthAt gives
// how far out from the centre line a point at height y can sit at z while staying `margin` inside the glass;
// FitCabin moves a point sideways (and only if it is above the roof, down) so cage tubes and trim never poke out.
float CabinHalfWidthAt(float y, float z, float margin) {
    float base = BodyTop(z) - 0.03f, h = std::max(CabinHeight(z) - margin, 0.01f), hwBase = BodyHalfWidth(z) - 0.07f - margin;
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

// Cross-section parameters around the unit superellipse, spaced by arc length, with extra samples through the
// shoulder crease so the feature line stays crisp
const std::vector<float>& SectionThetas() {
    static std::vector<float> th = [] {
        const float n = 4.2f;
        const int dense = 2000, C = 60;
        std::vector<float> a(dense + 1), len(dense + 1, 0.0f);
        Vector3 prev = Super(0, 1, 1, n);
        for (int i = 0; i <= dense; ++i) {
            a[i] = kTwoPi * i / dense;
            Vector3 q = Super(a[i], 1, 1, n);
            if (i > 0) len[i] = len[i - 1] + Vector3Distance(q, prev);
            prev = q;
        }
        std::vector<float> out;
        int k = 0;
        for (int j = 0; j < C; ++j) {
            float target = len[dense] * j / C;
            while (k < dense && len[k + 1] < target) ++k;
            float f = (target - len[k]) / std::max(len[k + 1] - len[k], 1e-6f);
            out.push_back(a[k] + (a[k + 1] - a[k]) * f);
        }
        // crease rows: y = +-sin(th)^(2/n) at these heights on both sides
        for (float yr : {0.22f, 0.28f, 0.32f, 0.35f, 0.37f, 0.40f, 0.45f, -0.30f, -0.45f, -0.60f}) {
            float t = std::asin(std::pow(std::fabs(yr), n / 2.0f));
            float sgn = yr < 0 ? -1.0f : 1.0f;
            out.push_back(std::fmod(sgn * t + kTwoPi, kTwoPi));          // right side (+x)
            out.push_back(kPi - sgn * t);                                 // left side (-x)
        }
        std::sort(out.begin(), out.end());
        std::vector<float> res;
        for (float v : out)
            if (res.empty() || v - res.back() > 0.004f) res.push_back(v);
        return res;
    }();
    return th;
}
// outward offset of the side surface at relative height yr (-1 floor .. 1 top): a sharp shoulder line catching the
// light along the car and a shallow scallop low on the doors
float SideSculpt(float yr) {
    float shoulder = yr < 0.35f ? SmoothStep(0.18f, 0.35f, yr) : 1.0f - SmoothStep(0.35f, 0.42f, yr);
    float scallop = std::exp(-std::pow((yr + 0.45f) / 0.16f, 2.0f));
    return 0.013f * shoulder - 0.009f * scallop;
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

// top surface of the body shell at (x, z)
float BodyTopAt(float x, float z) {
    float hw = BodyHalfWidth(z), top = BodyTop(z), bot = BodyBottom(z);
    float mid = 0.5f * (top + bot), hh = 0.5f * (top - bot);
    float u = std::min(std::fabs(x) / hw, 1.0f);
    return mid + hh * std::pow(std::max(0.0f, 1.0f - std::pow(u, 4.2f)), 1.0f / 4.2f);
}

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
        // stations: denser near the ends, plus pairs either side of each arch edge so the cut-outs stay sharp
        std::vector<float> zs;
        const int S0 = 104;
        for (int i = 0; i <= S0; ++i) zs.push_back(kRearZ + (kFrontZ - kRearZ) * (0.5f - 0.5f * std::cos((float)i / S0 * kPi)));
        for (float wz : kWheelZ)
            for (float e : {-1.0f, 1.0f})
                for (float o : {-0.012f, -0.003f, 0.003f, 0.012f}) zs.push_back(wz + e * kArchR + o);
        std::sort(zs.begin(), zs.end());
        std::vector<float> zf;
        for (float z : zs)
            if (zf.empty() || z - zf.back() > 0.004f) zf.push_back(z);
        const std::vector<float>& th = SectionThetas();
        const int S = (int)zf.size() - 1, C = (int)th.size();
        Loft lf;
        for (float z : zf) {
            float hw = BodyHalfWidth(z), top = BodyTop(z), bot = BodyBottom(z);
            float mid = 0.5f * (top + bot), hh = 0.5f * (top - bot);
            std::vector<Vector3> row;
            for (int j = 0; j < C; ++j) {
                Vector3 q = Super(th[j], hw, hh, 4.2f);
                // the sculpted lines follow the full-height body, so they run straight over the arches
                float yAbs = mid + q.y;
                float yr = (yAbs - (-0.36f + 0.0f)) / (BodyTop(z) + 0.36f) * 2.0f - 1.0f;
                float side = SmoothStep(0.55f, 0.85f, std::fabs(q.x) / std::max(hw, 0.01f));
                q.x += Sign(q.x) * SideSculpt(yr) * side * (1.0f - SmoothStep(0.85f, 1.0f, std::fabs(z > 0 ? z / kFrontZ : z / kRearZ)));
                row.push_back({q.x, yAbs, z});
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
                // wheel-well liners: the inside of the arches is black plastic
                if (fn.y < -0.35f) col = Rgb(22, 22, 24);
                // under the bonnet panel: the engine bay shows if the bonnet is torn off
                if (fn.y > 0.45f && cen.z > 0.9f && cen.z < kFrontZ - 0.16f && std::fabs(cen.x) < BodyHalfWidth(cen.z) - 0.16f)
                    col = Rgb(46, 46, 48);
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
    const Color chrome = Rgb(196, 198, 204, kMatChrome);
    Color trim = Rgb(24, 24, 28);
    // front bumper / splitter, grille, light pod
    // wrap-around bumpers: a rounded section swept along the plan shape of the nose / tail, curling back at the
    // corners towards the arches
    auto bumper = [&](MeshBuilder& m, float zEnd, float dir, float yc, float hh, float dd, Color col) {
        const int N = 26, R = 12;
        std::vector<std::vector<Vector3>> rings;
        for (int i = 0; i <= N; ++i) {
            float u = -1.0f + 2.0f * i / N;
            float x = u * 0.86f;
            float zc = zEnd - dir * (0.02f + 0.26f * std::pow(std::fabs(u), 5.0f));
            // tangent of the path in plan, to orient the section
            float dz = -dir * 0.26f * 5.0f * std::pow(std::fabs(u), 4.0f) * Sign(u) / 0.86f;
            Vector3 t = Vector3Normalize({1.0f, 0, dz});
            Vector3 out = Vector3Normalize({-t.z, 0, t.x});  // plan normal of the path, pointing away from the car
            if (out.z * dir < 0) out = Neg(out);
            std::vector<Vector3> ring;
            for (int k = 0; k < R; ++k) {
                float a = kTwoPi * k / R;
                Vector3 q = Super(a, dd, hh, 5.0f);  // q.x along `out`, q.y up
                ring.push_back(Vector3Add({x, yc + q.y, zc}, Vector3Scale(out, q.x)));
            }
            rings.push_back(ring);
        }
        for (int i = 0; i < N; ++i)
            for (int k = 0; k < R; ++k) {
                int k1 = (k + 1) % R;
                Vector3 a = rings[i][k], bb = rings[i][k1], c = rings[i + 1][k1], e = rings[i + 1][k];
                // normals from each ring's own centre, so neighbouring segments share them (no ribbing)
                Vector3 c0 = Vector3Scale(Vector3Add(rings[i][0], rings[i][R / 2]), 0.5f);
                Vector3 c1 = Vector3Scale(Vector3Add(rings[i + 1][0], rings[i + 1][R / 2]), 0.5f);
                Vector3 n1 = Vector3Normalize(Vector3Subtract(a, c0)), n2 = Vector3Normalize(Vector3Subtract(bb, c0)),
                        n3 = Vector3Normalize(Vector3Subtract(c, c1)), n4 = Vector3Normalize(Vector3Subtract(e, c1));
                m.TriN(a, bb, c, n1, n2, n3, col, col, col);
                m.TriN(a, c, e, n1, n3, n4, col, col, col);
            }
        for (int e = 0; e < 2; ++e) {  // end caps
            const auto& ring = rings[e == 0 ? 0 : N];
            Vector3 ctr{0, 0, 0};
            for (auto& q : ring) ctr = Vector3Add(ctr, Vector3Scale(q, 1.0f / R));
            for (int k = 0; k < R; ++k) m.TriOut(ctr, ring[k], ring[(k + 1) % R], Vector3Add(ctr, {e == 0 ? 1.0f : -1.0f, 0, 0}), col);
        }
    };
    bumper(pF, kFrontZ + 0.01f, 1.0f, -0.29f, 0.075f, 0.065f, trim);
    pF.Box({0, -0.37f, kFrontZ + 0.02f}, {0.74f, 0.01f, 0.07f}, Rgb(14, 14, 16, kMatCarbon));  // splitter
    d.Box({0, noseY - 0.03f, kFrontZ + 0.005f}, {0.38f, 0.06f, 0.012f}, Rgb(10, 10, 12));
    bumper(pR, kRearZ - 0.0f, -1.0f, -0.29f, 0.07f, 0.06f, trim);
    pR.Box({0, -0.24f, kRearZ - 0.03f}, {0.50f, 0.012f, 0.02f}, Rgb(200, 30, 30));  // reflector strip
    // the bonnet: a separate painted panel over the engine bay (it can be torn off)
    {
        const int NZ = 10, NX = 10;
        float z0 = 0.9f, z1 = kFrontZ - 0.16f;
        auto P = [&](int i, int j) {
            float z = z0 + (z1 - z0) * i / NZ;
            float hw = BodyHalfWidth(z) - 0.16f;
            float x = -hw + 2.0f * hw * j / NX;
            return Vector3{x, BodyTopAt(x, z) + 0.012f, z};
        };
        for (int i = 0; i < NZ; ++i)
            for (int j = 0; j < NX; ++j) {
                Vector3 a = P(i, j), bb = P(i, j + 1), c = P(i + 1, j + 1), dd = P(i + 1, j);
                Vector3 nrm = Vector3Normalize(Vector3CrossProduct(Vector3Subtract(dd, a), Vector3Subtract(bb, a)));
                if (nrm.y < 0) nrm = Neg(nrm);
                Vector3 cen = Vector3Scale(Vector3Add(Vector3Add(a, bb), Vector3Add(c, dd)), 0.25f);
                Color col = paint(cen, nrm);
                pB.TriN(a, bb, c, nrm, nrm, nrm, col, col, col);
                pB.TriN(a, c, dd, nrm, nrm, nrm, col, col, col);
            }
        // panel edge (shut line) so the bonnet reads as a separate part
        for (int sd = -1; sd <= 1; sd += 2) {
            float zc = (z0 + z1) * 0.5f, hw = BodyHalfWidth(zc) - 0.16f;
            pB.Box({sd * hw, BodyTopAt(hw, zc) + 0.008f, zc}, {0.006f, 0.008f, (z1 - z0) * 0.5f}, ColorScale(L.body, 0.45f));
        }
    }
    d.Box({0, -0.42f, 0}, {0.80f, 0.012f, 1.90f}, Rgb(18, 18, 20));  // underbody / skid plate
    // rear wing on pylons (the kit car has a small lip spoiler, the V8 a tall wing)
    if (variant == 1) {
        float zr = -1.95f, y = BodyTop(zr) + 0.02f;
        pW.Box({0, y, zr}, {0.70f, 0.025f, 0.10f}, L.accent);
    } else {
        float zr = -1.88f, y = BodyTop(zr) + (variant == 2 ? 0.40f : 0.26f);
        Vector3 c[8] = {{-0.82f, y - 0.02f, zr - 0.20f}, {0.82f, y - 0.02f, zr - 0.20f}, {0.82f, y + 0.035f, zr + 0.14f},
                        {-0.82f, y + 0.035f, zr + 0.14f}, {-0.82f, y + 0.01f, zr - 0.20f}, {0.82f, y + 0.01f, zr - 0.20f},
                        {0.82f, y + 0.06f, zr + 0.14f}, {-0.82f, y + 0.06f, zr + 0.14f}};
        pW.Hexa(c, L.accent);
        for (int s = -1; s <= 1; s += 2) {
            float py = variant == 2 ? 0.2f : 0.13f;
            pW.Box({s * 0.50f, y - py + 0.01f, zr}, {0.025f, py, 0.08f}, trim);
            pW.Box({s * 0.83f, y + 0.0f, zr - 0.03f}, {0.012f, 0.09f, 0.20f}, trim);  // end plates
        }
    }
    if (variant == 2) {
        // power bulge on the bonnet, second tailpipe
        float bz = 1.25f;
        pB.Box({0, BodyTop(bz) + 0.045f, bz}, {0.30f, 0.045f, 0.36f}, ColorScale(L.body, 0.9f));
        pB.Box({0, BodyTop(bz) + 0.07f, bz + 0.30f}, {0.22f, 0.03f, 0.012f}, Rgb(10, 10, 12));
        d.Cylinder({-0.48f, -0.32f, kRearZ + 0.05f}, {-0.48f, -0.32f, kRearZ - 0.10f}, 0.05f, 0.055f, 10, Rgb(80, 80, 84, kMatSatin), false, false);
        exhaustTips.push_back({-0.48f, -0.32f, kRearZ - 0.105f});
    }
    // windscreen wipers parked along the base of the glass
    for (float wx : {-0.12f, 0.42f}) {
        float wz = 0.74f, wy = BodyTop(wz) + CabinHeight(wz) + 0.01f;
        d.Cylinder({wx, wy, wz}, {wx - 0.46f, wy + 0.035f, wz - 0.06f}, 0.008f, 0.006f, 6, Rgb(12, 12, 14), true, true);
        d.Box({wx - 0.23f, wy + 0.01f, wz - 0.03f}, {0.22f, 0.006f, 0.008f}, Rgb(10, 10, 12));
    }
    // roof scoop and aerial
    d.Box({0, BodyTop(-0.3f) + CabinHeight(-0.3f) + 0.02f, -0.05f}, {0.12f, 0.035f, 0.14f}, trim);
    for (int s = -1; s <= 1; s += 2) {
        float x = s * (BodyHalfWidth(0.7f) + 0.02f);
        // door mirrors: an aero housing on a short stalk, the glass facing back
        Sphere(b, {x + s * 0.03f, 0.47f, 0.70f}, {0.075f, 0.048f, 0.07f}, L.body, 6, 12);
        d.Cylinder({x - s * 0.04f, 0.44f, 0.72f}, {x + s * 0.02f, 0.46f, 0.71f}, 0.014f, 0.012f, 6, Rgb(20, 20, 22), false, false);
        g.Box({x + s * 0.03f, 0.47f, 0.645f}, {0.06f, 0.036f, 0.004f}, Rgb(150, 170, 190));
        // door handles (recessed pull) and the fuel filler on the rear quarter
        for (float hz : {0.22f, -0.55f}) {
            float hxw = BodyHalfWidth(hz);
            d.Box({s * (hxw + 0.004f), 0.215f, hz}, {0.006f, 0.014f, 0.06f}, Rgb(24, 24, 26));
            b.Box({s * (hxw + 0.009f), 0.226f, hz}, {0.005f, 0.006f, 0.055f}, ColorScale(L.body, 0.8f));
        }
        if (s > 0) d.Cylinder({BodyHalfWidth(-0.96f) - 0.005f, 0.25f, -0.96f}, {BodyHalfWidth(-0.96f) + 0.012f, 0.25f, -0.96f}, 0.05f, 0.05f, 16,
                              chrome, false, true);
        // side skirt
        d.Box({s * (BodyHalfWidth(0.0f) - 0.01f), -0.33f, 0.04f}, {0.03f, 0.03f, 0.80f}, Rgb(24, 24, 26));
        // door number plates and sponsor stickers (decals: text reads left to right from either side)
        {
            Vector3 n{(float)s, 0, 0};
            float fwdSign = s > 0 ? -1.0f : 1.0f;  // direction of the text along z for a viewer on this side
            auto sideQuad = [&](float zc, float yc, float halfLen, float halfH, Rectangle uv) {
                float x0 = s * (BodyHalfWidth(zc - halfLen) + 0.006f), x1 = s * (BodyHalfWidth(zc + halfLen) + 0.006f);
                float za = zc - fwdSign * halfLen, zb = zc + fwdSign * halfLen;
                float xa = fwdSign > 0 ? x0 : x1, xb = fwdSign > 0 ? x1 : x0;
                DecalQuad(dec, {xa, yc + halfH, za}, {xb, yc + halfH, zb}, {xb, yc - halfH, zb}, {xa, yc - halfH, za}, n, uv);
            };
            sideQuad(-0.15f, 0.08f, 0.18f, 0.135f, AtlasNumber(number));
            sideQuad(0.5f, 0.235f, 0.32f, 0.035f, AtlasSponsor(number));
            sideQuad(-0.78f, 0.235f, 0.26f, 0.03f, AtlasSponsor(number * 7 + 3));
        }
        // mud flaps
        d.Box({s * 0.62f, -0.40f, kWheelZ[0] - 0.47f}, {0.20f, 0.14f, 0.012f}, L.accent);
        d.Box({s * 0.62f, -0.40f, kWheelZ[1] - 0.47f}, {0.20f, 0.14f, 0.012f}, L.accent);
        // exhaust
        if (s > 0) {
            d.Cylinder({0.48f, -0.32f, kRearZ + 0.05f}, {0.48f, -0.32f, kRearZ - 0.10f}, 0.05f, 0.055f, 10, Rgb(80, 80, 84, kMatSatin), false, false);
            exhaustTips.push_back({0.48f, -0.32f, kRearZ - 0.105f});
        }
        // door handle line / shut lines
        d.Box({s * (BodyHalfWidth(0.45f) + 0.002f), 0.05f, 0.45f}, {0.003f, 0.17f, 0.004f}, ColorScale(L.body, 0.5f));
        d.Box({s * (BodyHalfWidth(-0.75f) + 0.002f), 0.05f, -0.75f}, {0.003f, 0.17f, 0.004f}, ColorScale(L.body, 0.5f));
    }
    // headlights: a recessed black housing with two chrome reflector bowls, bright lamp cores, a clear cover and an
    // amber indicator at the outer corner; tail lights: housing, three round lamps on a red lens bar, reversing lamp
    for (int s = -1; s <= 1; s += 2) {
        float hy = noseY + 0.06f, hz = kFrontZ - 0.01f;
        d.Box({s * 0.58f, hy, hz - 0.03f}, {0.185f, 0.052f, 0.035f}, Rgb(14, 14, 16));
        for (float lx : {0.50f, 0.67f}) {
            b.Cylinder({s * lx, hy, hz}, {s * lx, hy, hz + 0.012f}, 0.05f, 0.044f, 16, chrome, false, false);
            Sphere(b, {s * lx, hy, hz + 0.004f}, {0.043f, 0.043f, 0.02f}, chrome, 5, 14);
            lm.Cylinder({s * lx, hy, hz + 0.006f}, {s * lx, hy, hz + 0.02f}, 0.03f, 0.026f, 14, Rgb(255, 250, 235), false, true);
        }
        g.Box({s * 0.585f, hy, hz + 0.026f}, {0.175f, 0.048f, 0.004f}, Rgb(70, 80, 92));
        d.Box({s * 0.79f, hy - 0.01f, hz - 0.05f}, {0.03f, 0.032f, 0.03f}, Rgb(236, 128, 18));  // indicator
        float ty = BodyTop(kRearZ + 0.05f) - 0.10f, tz = kRearZ + 0.01f;
        d.Box({s * 0.64f, ty, tz + 0.01f}, {0.165f, 0.06f, 0.02f}, Rgb(14, 14, 16));
        tl.Box({s * 0.64f, ty - 0.032f, tz - 0.012f}, {0.15f, 0.012f, 0.006f}, Rgb(200, 20, 20));
        for (float lx : {0.53f, 0.66f, 0.77f})
            tl.Cylinder({s * lx, ty + 0.012f, tz - 0.004f}, {s * lx, ty + 0.012f, tz - 0.016f}, 0.034f, 0.03f, 14, Rgb(210, 22, 20), false, true);
        d.Box({s * 0.45f, ty + 0.012f, tz - 0.01f}, {0.028f, 0.026f, 0.006f}, Rgb(220, 222, 226));  // reversing lamp
        // tow hooks
        d.Cylinder({s * 0.30f, -0.33f, kFrontZ + 0.02f}, {s * 0.30f, -0.33f, kFrontZ + 0.09f}, 0.012f, 0.012f, 6, Rgb(220, 30, 30), false, true);
        d.Cylinder({s * 0.30f, -0.33f, kRearZ - 0.0f}, {s * 0.30f, -0.33f, kRearZ - 0.08f}, 0.012f, 0.012f, 6, Rgb(220, 30, 30), false, true);
    }
    // number plates front and back
    d.Box({0, -0.20f, kFrontZ + 0.035f}, {0.24f, 0.055f, 0.006f}, Rgb(232, 232, 226));
    d.Box({0, BodyTop(kRearZ + 0.05f) - 0.20f, kRearZ - 0.025f}, {0.24f, 0.055f, 0.006f}, Rgb(232, 232, 226));

    // wheel arch flares: a black plastic extension following each arch, rolled over at the edge
    for (int s = -1; s <= 1; s += 2)
        for (float wz : kWheelZ) {
            const int K = 22;
            auto ring = [&](float phi, float rOff, float xOut) {
                float z = wz + (kArchR + rOff) * std::cos(phi), y = kArchY + (kArchR + rOff) * std::sin(phi);
                float hw = BodyHalfWidth(z);
                return Vector3{s * (hw * 0.93f + xOut), y, z};
            };
            Color fl = Rgb(30, 30, 33);
            for (int k = 0; k < K; ++k) {
                float p0 = -0.08f + (kPi + 0.16f) * k / K, p1 = -0.08f + (kPi + 0.16f) * (k + 1) / K;
                Vector3 a = ring(p0, -0.005f, 0.0f), bb = ring(p1, -0.005f, 0.0f), c = ring(p1, 0.075f, 0.07f), dd = ring(p0, 0.075f, 0.07f);
                Vector3 inside{0, kArchY, wz};
                d.QuadOut(a, bb, c, dd, inside, fl);
                // underside of the flare
                Vector3 a2 = ring(p0, 0.0f, 0.03f), b2 = ring(p1, 0.0f, 0.03f);
                d.QuadOut(a2, b2, bb, a, Vector3{s * 2.0f, kArchY + 0.5f, wz}, Rgb(18, 18, 20));
                d.Cylinder(c, dd, 0.012f, 0.012f, 6, fl, false, false);  // rolled lip
            }
        }

    // front grille: frame, horizontal slats over a black mesh; lower intake with slats; bonnet pins and vent
    d.Box({0, noseY - 0.03f, kFrontZ + 0.002f}, {0.36f, 0.06f, 0.01f}, Rgb(8, 8, 10));
    d.Box({0, noseY + 0.034f, kFrontZ + 0.012f}, {0.37f, 0.008f, 0.012f}, chrome);
    d.Box({0, noseY - 0.094f, kFrontZ + 0.012f}, {0.37f, 0.008f, 0.012f}, Rgb(30, 30, 34));
    for (int k = 0; k < 4; ++k) d.Box({0, noseY - 0.065f + k * 0.026f, kFrontZ + 0.012f}, {0.35f, 0.004f, 0.01f}, Rgb(36, 36, 40));
    for (int k = -3; k <= 3; ++k) d.Box({k * 0.1f, noseY - 0.03f, kFrontZ + 0.009f}, {0.004f, 0.058f, 0.006f}, Rgb(28, 28, 32));
    pF.Box({0, -0.265f, kFrontZ + 0.03f}, {0.42f, 0.032f, 0.01f}, Rgb(6, 6, 8));
    for (int k = 0; k < 2; ++k) pF.Box({0, -0.28f + k * 0.028f, kFrontZ + 0.04f}, {0.41f, 0.004f, 0.008f}, Rgb(40, 40, 44));
    for (int s = -1; s <= 1; s += 2) {
        float pz = kFrontZ - 0.30f;
        pB.Cylinder({s * 0.42f, BodyTopAt(0.42f, pz) + 0.01f, pz}, {s * 0.42f, BodyTopAt(0.42f, pz) + 0.03f, pz}, 0.018f, 0.018f, 10, chrome, false, true);
    }
    for (int k = 0; k < 6; ++k) {
        float vz = 1.18f + k * 0.045f;
        pB.Box({0.0f, BodyTopAt(0, vz) + 0.016f, vz}, {0.20f, 0.006f, 0.012f}, Rgb(16, 16, 18));
    }
    pF.Box({0, noseY - 0.13f, kFrontZ + 0.03f}, {0.56f, 0.06f, 0.03f}, trim);
    for (float x : {-0.42f, -0.14f, 0.14f, 0.42f})
        pL.Cylinder({x, noseY - 0.13f, kFrontZ + 0.05f}, {x, noseY - 0.13f, kFrontZ + 0.08f}, 0.08f, 0.08f, 12,
                    Rgb(255, 236, 170), false, true);
    // roof number and the windscreen sun strip
    {
        float roofY = BodyTop(-0.45f) + CabinHeight(-0.45f) - 0.03f + 0.014f;
        DecalQuad(dec, {0.2f, roofY, -0.3f}, {-0.2f, roofY, -0.3f}, {-0.2f, roofY, -0.6f}, {0.2f, roofY, -0.6f}, {0, 1, 0}, AtlasNumber(number));
        // follow the curved glass near the top of the windscreen
        auto glassPt = [&](float z, float th) {
            float base = BodyTop(z) - 0.03f, h = std::max(CabinHeight(z), 0.004f), hwBase = BodyHalfWidth(z) - 0.07f;
            float c = std::cos(th), sn = std::sin(th);
            float yy = std::pow(sn, 2.0f / 3.5f);
            float hw = hwBase - 0.16f * yy;
            return Vector3{Sign(c) * std::pow(std::fabs(c), 2.0f / 3.5f) * hw, base + yy * h, z};
        };
        Rectangle uv = AtlasBanner();
        const int K = 8;
        float zTop = 0.17f, zBot = 0.33f;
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
                w.Box({bx, 0.341f, 0}, {0.022f, 0.008f, 0.022f}, Rgb(30, 30, 32, kMatTyre), &xf);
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
        // six split spokes: each a pair of tapered arms from the hub to the lip
        for (int k = 0; k < 6; ++k) {
            float a = kTwoPi * k / 6;
            for (float off : {-0.11f, 0.11f}) {
                Matrix xf = MatrixMultiply(MatrixRotateX(a + off), MatrixTranslate(0.11f, 0, 0));
                Vector3 c[8] = {{-0.012f, 0.06f, -0.013f}, {0.012f, 0.06f, -0.013f}, {0.012f, 0.06f, 0.013f}, {-0.012f, 0.06f, 0.013f},
                                {-0.012f, 0.232f, -0.008f}, {0.006f, 0.232f, -0.008f}, {0.006f, 0.232f, 0.008f}, {-0.012f, 0.232f, 0.008f}};
                for (Vector3& v : c) v = Vector3Transform(v, xf);
                w.Hexa(c, rim);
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
        Color sc = ColorMix(L.accent, Rgb(250, 210, 40), 0.5f);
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
            Vector3 c[8] = {{-0.76f, 0.15f, 0.40f}, {0.76f, 0.15f, 0.40f}, {0.76f, 0.15f, 0.80f}, {-0.76f, 0.15f, 0.80f},
                            {-0.76f, 0.52f, 0.46f}, {0.76f, 0.52f, 0.46f}, {0.76f, 0.29f, 0.80f}, {-0.76f, 0.29f, 0.80f}};
            in.Hexa(c, dash);
        }
        // dash top: a softer, lighter-grey lower fascia under the dark anti-glare top
        {
            Vector3 c[8] = {{-0.77f, 0.15f, 0.39f}, {0.77f, 0.15f, 0.39f}, {0.77f, 0.15f, 0.41f}, {-0.77f, 0.15f, 0.41f},
                            {-0.77f, 0.40f, 0.44f}, {0.77f, 0.40f, 0.44f}, {0.77f, 0.40f, 0.46f}, {-0.77f, 0.40f, 0.46f}};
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
        in.Box({-0.5f, 0.535f, 0.53f}, {0.09f, 0.01f, 0.06f}, Rgb(240, 236, 220));   // pace-note book
        in.Box({-0.5f, 0.547f, 0.53f}, {0.03f, 0.004f, 0.05f}, Rgb(200, 40, 30));    // clip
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
                float base = BodyTop(z) - 0.03f, h = CabinHeight(z) - 0.014f, hwBase = BodyHalfWidth(z) - 0.07f - 0.014f;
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
                Vector3 hp = k == 0 ? Vector3Add({0.36f, 0.68f, -0.49f}, pose.headDriver) : Vector3Add({-0.36f, 0.68f, -0.49f}, pose.headCo);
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
        if (pose.exhaustGlow > 0.03f && !ghost)
            for (const Vector3& e : exhaustTips) {
                float gk = Sat(pose.exhaustGlow);
                Color gc = ColorMix(Rgb(120, 30, 10), Rgb(255, 170, 70), gk);
                r.Draw(exhaustTip, MatKind::Glow, MatrixMultiply(MatrixTranslate(e.x, e.y, e.z), pose.xf), ColorScale(gc, 0.3f + 0.7f * gk));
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
