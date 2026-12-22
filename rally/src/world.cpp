// Dustline Rally - procedural stage generation.
#include "world.hpp"
#include "scans.hpp"
#include <unordered_map>
#include "mesh_builder.hpp"

#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace rally {

Rng& FxRng() {
    static Rng r(0xC0FFEE);
    return r;
}

// ---------------------------------------------------------------------------
// Themes & stage list
// ---------------------------------------------------------------------------
const Theme& GetTheme(ThemeId id) {
    static const Theme forest = {
        "Nordic Forest",
        Rgb(70, 100, 44), Rgb(98, 120, 52), Rgb(122, 102, 76), Rgb(112, 108, 102), Rgb(232, 234, 238),
        Rgb(176, 158, 130), Rgb(84, 60, 42), Rgb(34, 66, 38), Rgb(52, 86, 44),
        Rgb(44, 98, 184), Rgb(168, 202, 234), Rgb(150, 182, 214), Rgb(255, 234, 200),
        Rgb(112, 138, 182), Rgb(78, 70, 54), Rgb(150, 130, 104),
        Vector3Normalize({0.45f, 0.40f, 0.35f}), 0.0021f, 1.00f, 0.68f, 1.0f, 0.5f, 1.0f, false, false};
    static const Theme snow = {
        "Alpine Winter",
        Rgb(228, 232, 240), Rgb(206, 214, 228), Rgb(176, 180, 190), Rgb(92, 92, 102), Rgb(246, 248, 252),
        Rgb(220, 224, 234), Rgb(70, 52, 40), Rgb(28, 50, 40), Rgb(40, 64, 50),
        Rgb(86, 128, 186), Rgb(206, 216, 230), Rgb(200, 210, 224), Rgb(255, 246, 236),
        Rgb(146, 162, 190), Rgb(120, 122, 134), Rgb(236, 240, 250),
        Vector3Normalize({-0.5f, 0.45f, 0.3f}), 0.0025f, 0.74f, 0.50f, 0.9f, 0.7f, 1.25f, true, false, 0.0f, 0.8f};
    static const Theme desert = {
        "High Desert",
        Rgb(196, 140, 90), Rgb(180, 120, 76), Rgb(206, 162, 112), Rgb(152, 88, 60), Rgb(176, 104, 72),
        Rgb(178, 160, 140), Rgb(78, 112, 58), Rgb(96, 118, 58), Rgb(128, 118, 72),
        Rgb(56, 104, 178), Rgb(244, 202, 160), Rgb(232, 196, 162), Rgb(255, 222, 176),
        Rgb(150, 138, 150), Rgb(124, 82, 60), Rgb(214, 162, 112),
        Vector3Normalize({0.62f, 0.33f, -0.42f}), 0.0016f, 0.88f, 0.66f, 0.35f, 0.15f, 0.9f, false, true};
    static const Theme night = {
        "Nordic Night",
        Rgb(56, 76, 38), Rgb(72, 88, 42), Rgb(104, 88, 68), Rgb(96, 94, 90), Rgb(190, 194, 200),
        Rgb(170, 152, 126), Rgb(66, 48, 34), Rgb(26, 50, 32), Rgb(38, 64, 38),
        Rgb(4, 7, 20), Rgb(26, 36, 66), Rgb(10, 14, 26), Rgb(48, 62, 100),
        Rgb(20, 27, 48), Rgb(8, 8, 12), Rgb(110, 104, 96),
        Vector3Normalize({-0.35f, 0.42f, 0.6f}), 0.0032f, 0.98f, 0.66f, 1.0f, 0.25f, 1.0f, false, false, 0.0f, 0.0f, true, 0.0f};
    static const Theme rain = {
        "Forest Storm",
        Rgb(58, 92, 40), Rgb(76, 104, 46), Rgb(92, 76, 58), Rgb(92, 92, 90), Rgb(210, 214, 220),
        Rgb(128, 116, 100), Rgb(58, 44, 34), Rgb(28, 56, 34), Rgb(42, 70, 40),
        Rgb(56, 62, 74), Rgb(110, 116, 126), Rgb(98, 104, 114), Rgb(80, 82, 90),
        Rgb(128, 136, 154), Rgb(60, 62, 60), Rgb(128, 128, 130),
        Vector3Normalize({0.3f, 0.7f, 0.4f}), 0.0037f, 0.80f, 0.56f, 1.1f, 1.0f, 1.05f, false, false, 1.0f, 0.0f, true, 0.0f};
    // tarmac worlds: the city (street races and free roam), a race circuit and a concrete drift park
    static const Theme city = [] {
        Theme t = {"City Streets",
                   Rgb(92, 106, 70), Rgb(112, 120, 86), Rgb(150, 148, 142), Rgb(120, 118, 112), Rgb(214, 216, 222),
                   Rgb(66, 68, 72), Rgb(70, 54, 40), Rgb(48, 86, 44), Rgb(70, 104, 52),
                   Rgb(70, 112, 182), Rgb(204, 212, 222), Rgb(184, 190, 200), Rgb(255, 236, 206),
                   Rgb(122, 136, 166), Rgb(80, 76, 70), Rgb(170, 170, 172),
                   Vector3Normalize({0.5f, 0.55f, -0.4f}), 0.0022f, 1.18f, 0.72f, 0.12f, 0.35f, 0.22f, false, false};
        t.roadStyle = 1;
        t.roadHalf = 5.4f;
        t.roadLoose = 0.0f;  // asphalt; the verges are grass
        return t;
    }();
    static const Theme circuit = [] {
        Theme t = {"Race Circuit",
                   Rgb(70, 128, 50), Rgb(88, 144, 60), Rgb(204, 188, 150), Rgb(120, 116, 108), Rgb(232, 234, 238),
                   Rgb(76, 78, 82), Rgb(76, 58, 42), Rgb(40, 82, 42), Rgb(60, 100, 48),
                   Rgb(58, 112, 192), Rgb(198, 216, 234), Rgb(186, 204, 222), Rgb(255, 244, 222),
                   Rgb(122, 142, 176), Rgb(70, 80, 56), Rgb(196, 186, 166),
                   Vector3Normalize({0.3f, 0.68f, 0.4f}), 0.0017f, 1.26f, 0.62f, 0.2f, 0.3f, 0.16f, false, false};
        t.roadStyle = 2;
        t.roadHalf = 6.6f;
        t.roadLoose = 0.0f;  // fresh circuit asphalt; the run-off is grass
        return t;
    }();
    static const Theme docks = [] {
        Theme t = {"Drift Park",
                   Rgb(112, 110, 106), Rgb(100, 100, 98), Rgb(132, 128, 120), Rgb(100, 98, 94), Rgb(200, 200, 204),
                   Rgb(112, 110, 106), Rgb(70, 54, 40), Rgb(48, 86, 44), Rgb(70, 104, 52),
                   Rgb(44, 60, 108), Rgb(226, 156, 112), Rgb(166, 138, 130), Rgb(255, 176, 116),
                   Rgb(96, 100, 134), Rgb(62, 54, 50), Rgb(214, 214, 218),
                   Vector3Normalize({-0.6f, 0.2f, 0.5f}), 0.0024f, 1.04f, 0.9f, 0.0f, 0.4f, 0.04f, false, false};
        t.roadLoose = 0.12f;  // polished, dusty concrete: smoother breakaway than asphalt
        t.offLoose = 0.45f;   // the concrete apron beyond the barriers
        t.glare = 1.3f;
        t.roadStyle = 3;
        t.roadHalf = 7.2f;
        return t;
    }();
    switch (id) {
        case ThemeId::City: return city;
        case ThemeId::Circuit: return circuit;
        case ThemeId::Docks: return docks;
        case ThemeId::Night: return night;
        case ThemeId::Rain: return rain;
        case ThemeId::Snow: return snow;
        case ThemeId::Desert: return desert;
        default: return forest;
    }
}

const char* TimeOfDayName(int t) {
    static const char* n[3] = {"STAGE DEFAULT", "GOLDEN HOUR", "DUSK"};
    return n[((t % 3) + 3) % 3];
}

Theme ThemeAtTime(const Theme& b, int tod) {
    Theme t = b;
    if (tod <= 0 || b.night || b.rain > 0) return t;
    Vector3 flat = FlatNorm(b.sunDir);
    auto mix = [](Color a, Color c, float k) { return ColorMix(a, c, k); };
    if (tod == 1) {
        // golden hour: sun about 9 degrees up, long shadows, everything warm
        t.sunDir = Vector3Normalize(Vector3Add(flat, {0, 0.16f, 0}));
        t.sun = b.snowyTrees ? Rgb(255, 206, 150) : Rgb(255, 188, 118);
        t.skyZenith = mix(b.skyZenith, Rgb(74, 104, 168), 0.6f);
        t.skyHorizon = mix(b.skyHorizon, Rgb(250, 192, 138), 0.75f);
        t.fog = mix(b.fog, Rgb(226, 184, 146), 0.65f);
        t.ambientSky = mix(b.ambientSky, Rgb(126, 120, 150), 0.6f);
        t.ambientGround = mix(b.ambientGround, Rgb(110, 72, 46), 0.5f);
        t.dust = mix(b.dust, Rgb(230, 170, 110), 0.4f);
        t.glare = 1.35f;
        t.fogDensity = b.fogDensity * 0.95f;
    } else {
        // dusk: the sun sits on the horizon, the sky glows orange to violet, car lights on
        t.sunDir = Vector3Normalize(Vector3Add(flat, {0, 0.045f, 0}));
        t.sun = Rgb(236, 120, 68);
        t.skyZenith = Rgb(36, 46, 92);
        t.skyHorizon = Rgb(232, 132, 92);
        t.fog = mix(Rgb(128, 96, 104), b.fog, 0.2f);
        t.ambientSky = Rgb(66, 70, 108);
        t.ambientGround = Rgb(44, 34, 32);
        t.dust = mix(b.dust, Rgb(150, 110, 100), 0.5f);
        t.glare = 0.9f;
        t.night = true;
        t.dusk = true;
        t.fogDensity = b.fogDensity * 1.1f;
    }
    return t;
}

const std::vector<StageDef>& Stages() {
    static const std::vector<StageDef> stages = {
        {"Kallio Ridge", "Nordic Forest", ThemeId::Forest, 1337u, 400.0f, 22, 0.30f},
        {"Col de Givre", "Alpine Winter", ThemeId::Snow, 4242u, 380.0f, 20, 0.28f},
        {"Red Mesa Run", "High Desert", ThemeId::Desert, 9001u, 410.0f, 24, 0.30f},
        {"Pine Hollow", "Nordic Forest", ThemeId::Forest, 2718u, 370.0f, 26, 0.32f},
        {"Frostbite Pass", "Alpine Winter", ThemeId::Snow, 777u, 400.0f, 24, 0.31f},
        {"Dust Devil", "High Desert", ThemeId::Desert, 31415u, 390.0f, 20, 0.26f},
        {"Midnight Pines", "Nordic Night", ThemeId::Night, 5150u, 390.0f, 24, 0.30f},
        {"Storm Valley", "Forest Storm", ThemeId::Rain, 8086u, 400.0f, 22, 0.29f},
        {"Dustline Bay", "City Streets", ThemeId::City, 6060u, 330.0f, 18, 0.30f, kStreetStage},
        {"Ridgeway Circuit", "Race Circuit", ThemeId::Circuit, 4040u, 300.0f, 14, 0.22f, kCircuitStage},
        {"Dockside Drift Park", "Drift Course", ThemeId::Docks, 2020u, 175.0f, 14, 0.34f, kDriftStage},
    };
    return stages;
}

int StageOfKind(int kind, int nth) {
    const auto& st = Stages();
    for (int i = 0; i < (int)st.size(); ++i)
        if (st[i].kind == kind && nth-- == 0) return i;
    return -1;
}

std::string PaceNote::Label() const {
    if (jump) return "JUMP";
    if (crest) return "CREST";
    std::string s;
    if (longCorner) s += "LONG ";
    if (severity == 0) s += dir < 0 ? "HAIRPIN L" : "HAIRPIN R";
    else {
        s += dir < 0 ? "L" : "R";
        s += std::to_string(severity);
    }
    if (tightens) s += " TIGHTENS";
    else if (opens) s += " OPENS";
    return s;
}

// ---------------------------------------------------------------------------
// Sampling helpers
// ---------------------------------------------------------------------------
float World::GridSample(const std::vector<float>& g, float x, float z) const {
    float fx = Clampf((x + half) / cell, 0.0f, res - 1.001f);
    float fz = Clampf((z + half) / cell, 0.0f, res - 1.001f);
    int ix = (int)fx, iz = (int)fz;
    float tx = fx - ix, tz = fz - iz;
    const float* r0 = &g[iz * res + ix];
    const float* r1 = r0 + res;
    float a = r0[0] + (r0[1] - r0[0]) * tx;
    float b = r1[0] + (r1[1] - r1[0]) * tx;
    return a + (b - a) * tz;
}

float World::Height(float x, float z) const { return GridSample(heights, x, z); }

Vector3 World::Normal(float x, float z) const {
    float e = cell;
    float hx = Height(x - e, z) - Height(x + e, z);
    float hz = Height(x, z - e) - Height(x, z + e);
    return Vector3Normalize({hx, 2 * e, hz});
}

float World::RoadAmount(float x, float z) const { return GridSample(roadAmt, x, z); }

float World::Grip(float x, float z) const {
    float r = RoadAmount(x, z);
    return theme->offGrip + (theme->roadGrip - theme->offGrip) * r;
}

void World::Surface(float x, float z, float& mu, float& loose) const {
    float r = RoadAmount(x, z);
    loose = theme->offLoose + (theme->roadLoose - theme->offLoose) * r;
    mu = theme->offGrip + (theme->roadGrip - theme->offGrip) * r;
    // rubber on stones and dust never grips like rubber on asphalt: loose surfaces lose a fair share of
    // the grip the stage's own figure suggests
    mu *= 1.0f - 0.17f * loose;
    // loose surfaces are patchy: deeper gravel, packed lines, damp shade; a few percent either way
    if (loose > 0.01f) {
        float n = std::sin(x * 0.37f + std::sin(z * 0.21f) * 2.0f) * std::sin(z * 0.43f + x * 0.11f) +
                  0.5f * std::sin(x * 1.13f - z * 0.87f);
        mu *= 1.0f + 0.055f * n * loose;
    }
}

float World::CoarseTrackDist(float x, float z) const {
    float fx = Clampf((x + half) / coarseCell, 0.0f, coarseRes - 1.001f);
    float fz = Clampf((z + half) / coarseCell, 0.0f, coarseRes - 1.001f);
    int ix = (int)fx, iz = (int)fz;
    float tx = fx - ix, tz = fz - iz;
    const float* r0 = &coarseDist[iz * coarseRes + ix];
    const float* r1 = r0 + coarseRes;
    float a = r0[0] + (r0[1] - r0[0]) * tx;
    float b = r1[0] + (r1[1] - r1[0]) * tx;
    return a + (b - a) * tz;
}

float World::NaturalHeight(float x, float z) const {
    if (design) return DesignNatural(x, z);
    if (theme->roadStyle == 1) return 0.0f;  // the city stands on level ground
    const Theme& t = *theme;
    float amp = t.terrainAmp;
    float h = Fbm(x * 0.0024f, z * 0.0024f, seed, 5) * 34.0f * amp;
    h += Fbm(x * 0.013f, z * 0.013f, seed + 7, 3) * 4.5f * amp;
    float d = CoarseTrackDist(x, z);
    float m = SmoothStep(60.0f, 430.0f, d);
    float ridge = RidgeFbm(x * 0.004f, z * 0.004f, seed + 31, 4);
    h += m * m * 160.0f * amp * (0.45f + 0.55f * ridge);
    if (t.desert) {
        // flat topped mesas away from the road
        float mesa = SmoothStep(0.12f, 0.2f, Fbm(x * 0.005f, z * 0.005f, seed + 77, 3));
        h += mesa * 26.0f * SmoothStep(35.0f, 90.0f, d);
    }
    return h;
}

int World::FindNearest(Vector3 p, int hint, int window) const {
    int n = (int)track.size();
    int best = hint;
    float bestD = 1e30f;
    if (window < 0 || window * 2 >= n) {
        for (int i = 0; i < n; ++i) {
            float dx = track[i].pos.x - p.x, dz = track[i].pos.z - p.z;
            float d = dx * dx + dz * dz;
            if (d < bestD) { bestD = d; best = i; }
        }
        return best;
    }
    for (int k = -window; k <= window; ++k) {
        int i = ((hint + k) % n + n) % n;
        float dx = track[i].pos.x - p.x, dz = track[i].pos.z - p.z;
        float d = dx * dx + dz * dz;
        if (d < bestD) { bestD = d; best = i; }
    }
    return best;
}

Vector3 World::PointAt(float dist, float lateral) const {
    float L = length;
    dist = std::fmod(dist, L);
    if (dist < 0) dist += L;
    float f = dist / ds;
    int i = (int)f;
    float t = f - i;
    const TrackSample& a = Sample(i);
    const TrackSample& b = Sample(i + 1);
    Vector3 p = Vector3Lerp(a.pos, b.pos, t);
    Vector3 r = Vector3Normalize(Vector3Lerp(a.right, b.right, t));
    return Vector3Add(p, Vector3Scale(r, lateral));
}

Vector3 World::TangentAt(float dist) const {
    float L = length;
    dist = std::fmod(dist, L);
    if (dist < 0) dist += L;
    float f = dist / ds;
    int i = (int)f;
    float t = f - i;
    return Vector3Normalize(Vector3Lerp(Sample(i).tan, Sample(i + 1).tan, t));
}

// ---------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------
static Vector2 CatmullRom(Vector2 p0, Vector2 p1, Vector2 p2, Vector2 p3, float t) {
    // centripetal parametrisation avoids cusps and self intersections
    auto knot = [](Vector2 a, Vector2 b, float ti) {
        return ti + std::sqrt(std::max(Vector2Distance(a, b), 0.01f));
    };
    float t0 = 0, t1 = knot(p0, p1, t0), t2 = knot(p1, p2, t1), t3 = knot(p2, p3, t2);
    float tt = t1 + (t2 - t1) * t;
    auto L = [](Vector2 a, Vector2 b, float ta, float tb, float x) {
        return Vector2Add(Vector2Scale(a, (tb - x) / (tb - ta)), Vector2Scale(b, (x - ta) / (tb - ta)));
    };
    Vector2 A1 = L(p0, p1, t0, t1, tt), A2 = L(p1, p2, t1, t2, tt), A3 = L(p2, p3, t2, t3, tt);
    Vector2 B1 = L(A1, A2, t0, t2, tt), B2 = L(A2, A3, t1, t3, tt);
    return L(B1, B2, t1, t2, tt);
}

void World::BuildTrack(Rng& rng) {
    const StageDef& d = *def;
    int N = d.controlPoints;
    std::vector<Vector2> cp(N);
    std::vector<float> rad(N);
    float rot = rng.Range(0, kTwoPi);
    if (design) {
        // the designed route, waypoint by waypoint (the random draws above keep the stream as before)
        N = (int)design->route.size();
        cp.resize(N);
        for (int i = 0; i < N; ++i) cp[i] = {design->route[i].x, design->route[i].z};
    } else {
    for (int i = 0; i < N; ++i) {
        float n = ValueNoise(i * 0.55f, 3.7f, seed);
        rad[i] = d.radius * (1.0f + d.wiggle * (0.6f * n + 0.4f * rng.Range(-1, 1)));
    }
    // A couple of deep pockets produce hairpins.
    int p1 = rng.Int(2, N / 2 - 2), p2 = rng.Int(N / 2 + 2, N - 3);
    rad[p1] *= 0.62f;
    rad[p2] *= 0.66f;
    for (int i = 0; i < N; ++i) {
        float a = rot + kTwoPi * i / N + rng.Range(-0.25f, 0.25f) * kTwoPi / N;
        cp[i] = {std::cos(a) * rad[i] * 1.1f, std::sin(a) * rad[i] * 0.9f};
    }
    }

    std::vector<Vector2> dense;
    const int sub = 48;
    for (int i = 0; i < N; ++i) {
        Vector2 a = cp[(i - 1 + N) % N], b = cp[i], c = cp[(i + 1) % N], e = cp[(i + 2) % N];
        for (int s = 0; s < sub; ++s) dense.push_back(CatmullRom(a, b, c, e, (float)s / sub));
    }
    // arc-length resample
    std::vector<float> cum(dense.size() + 1, 0.0f);
    for (size_t i = 0; i < dense.size(); ++i)
        cum[i + 1] = cum[i] + Vector2Distance(dense[i], dense[(i + 1) % dense.size()]);
    float total = cum.back();
    int count = (int)(total / ds);
    ds = total / count;
    length = total;
    track.resize(count);
    size_t j = 0;
    for (int i = 0; i < count; ++i) {
        float s = i * ds;
        while (j + 1 < cum.size() - 1 && cum[j + 1] < s) ++j;
        float seg = cum[j + 1] - cum[j];
        float t = seg > 1e-6f ? (s - cum[j]) / seg : 0.0f;
        Vector2 p = Vector2Lerp(dense[j], dense[(j + 1) % dense.size()], t);
        track[i].pos = {p.x, 0, p.y};
        track[i].dist = s;
    }
    for (int i = 0; i < count; ++i) {
        Vector3 a = Sample(i - 1).pos, b = Sample(i + 1).pos;
        Vector3 t = FlatNorm(Vector3Subtract(b, a));
        track[i].tan = t;
        track[i].right = {-t.z, 0, t.x};
    }
    const int k = 5;
    for (int i = 0; i < count; ++i) {
        Vector3 t0 = Sample(i - k).tan, t1 = Sample(i + k).tan;
        float cr = t0.z * t1.x - t0.x * t1.z;
        float dt = t0.x * t1.x + t0.z * t1.z;
        track[i].curv = std::atan2(cr, dt) / (2 * k * ds);
    }
}

void World::BuildHeightfield() {
    res = (int)(size / cell) + 1;
    int n = (int)track.size();

    // Coarse distance-to-track field drives the mountains.
    coarseRes = (int)(size / coarseCell) + 1;
    coarseDist.assign(coarseRes * coarseRes, 1e9f);
    const float splat = 520.0f;
    int cr = (int)(splat / coarseCell) + 1;
    for (int i = 0; i < n; i += 2) {
        float px = track[i].pos.x, pz = track[i].pos.z;
        int cx = (int)((px + half) / coarseCell), cz = (int)((pz + half) / coarseCell);
        for (int gz = std::max(0, cz - cr); gz <= std::min(coarseRes - 1, cz + cr); ++gz)
            for (int gx = std::max(0, cx - cr); gx <= std::min(coarseRes - 1, cx + cr); ++gx) {
                float x = -half + gx * coarseCell, z = -half + gz * coarseCell;
                float dd = std::sqrt((x - px) * (x - px) + (z - pz) * (z - pz));
                float& slot = coarseDist[gz * coarseRes + gx];
                if (dd < slot) slot = dd;
            }
    }

    // Road heights follow the natural terrain, heavily smoothed.
    std::vector<float> rh(n), tmp(n);
    for (int i = 0; i < n; ++i) rh[i] = NaturalHeight(track[i].pos.x, track[i].pos.z);
    for (int pass = 0; pass < 4; ++pass) {
        const int R = 12;
        for (int i = 0; i < n; ++i) {
            float s = 0;
            for (int k = -R; k <= R; ++k) s += rh[((i + k) % n + n) % n];
            tmp[i] = s / (2 * R + 1);
        }
        rh.swap(tmp);
    }
    if (design) {
        // a designed stage is a real road, graded to at most ~11%: it cuts through crests and rides embankments
        // over hollows, the terrain blend below then makes the cuttings and fills
        const float lim = 0.11f * ds;
        // the cut envelope (crests lowered) and the fill envelope (hollows raised), each held to the grade by
        // sweeping both ways round the loop; their average keeps the grade and splits the earthworks between them
        std::vector<float> cut = rh, fill = rh;
        for (int round = 0; round < 2; ++round) {
            for (int i = 0; i < 2 * n; ++i) {
                int a = i % n, b = (i + 1) % n;
                cut[b] = std::min(cut[b], cut[a] + lim);
                fill[b] = std::max(fill[b], fill[a] - lim);
            }
            for (int i = 2 * n; i > 0; --i) {
                int a = i % n, b = (i - 1) % n;
                cut[b] = std::min(cut[b], cut[a] + lim);
                fill[b] = std::max(fill[b], fill[a] - lim);
            }
        }
        for (int i = 0; i < n; ++i) rh[i] = 0.5f * (cut[i] + fill[i]);
        for (int pass = 0; pass < 2; ++pass) {
            const int R = 4;
            for (int i = 0; i < n; ++i) {
                float s = 0;
                for (int k = -R; k <= R; ++k) s += rh[((i + k) % n + n) % n];
                tmp[i] = s / (2 * R + 1);
            }
            rh.swap(tmp);
        }
    }
    // Kickers: a few jumps on straight sections.
    Rng jr(seed * 31u + 7u);
    std::vector<char> bumped(n, 0);
    int jumps = 0;
    for (int attempt = 0; attempt < 200 && jumps < 3 && !Tarmac(); ++attempt) {
        int c = jr.Int(60, n - 60);
        bool straight = true;
        for (int k = -35; k <= 25 && straight; ++k)
            if (std::fabs(Sample(c + k).curv) > 1.0f / 260.0f) straight = false;
        if (!straight) continue;
        bool farFromOthers = true;
        for (int k = -150; k <= 150; ++k)
            if (bumped[((c + k) % n + n) % n]) farFromOthers = false;
        if (!farFromOthers) continue;
        bumped[c] = 1;
        for (int k = -14; k <= 8; ++k) {
            float x = (float)k;
            float bump = x <= 0 ? std::cos(x / 14.0f * kPi * 0.5f) : std::cos(x / 8.0f * kPi * 0.5f);
            rh[((c + k) % n + n) % n] += 1.5f * bump * bump;
        }
        ++jumps;
    }
    for (int i = 0; i < n; ++i) track[i].pos.y = theme->roadStyle == 1 ? 0.0f : rh[i];
    if (design) {
        BuildSideRoads();
        // the side roads count as roads for the scenery too
        for (const SideRoad& sr : sideRoads)
            for (size_t i = 0; i < sr.pts.size(); i += 2) {
                float px = sr.pts[i].x, pz = sr.pts[i].z;
                int cx = (int)((px + half) / coarseCell), cz = (int)((pz + half) / coarseCell);
                for (int gz = std::max(0, cz - cr); gz <= std::min(coarseRes - 1, cz + cr); ++gz)
                    for (int gx = std::max(0, cx - cr); gx <= std::min(coarseRes - 1, cx + cr); ++gx) {
                        float x = -half + gx * coarseCell, z = -half + gz * coarseCell;
                        float dd = std::sqrt((x - px) * (x - px) + (z - pz) * (z - pz));
                        float& slot = coarseDist[gz * coarseRes + gx];
                        if (dd < slot) slot = dd;
                    }
            }
    }
    if (Tarmac() || design) shortcuts.clear();
    else FindShortcuts();
    garage = Garage();
    if (def->kind == kStreetStage) PlaceGarage();

    // Fine height field.
    heights.assign(res * res, 0.0f);
    roadAmt.assign(res * res, 0.0f);
    roadDist.assign(res * res, 1e9f);
    std::vector<float> roadH(res * res, 0.0f);
    const float influence = roadHalfWidth + 20.0f;
    for (int i = 0; i < n; ++i) {
        const Vector3 a = track[i].pos, b = Sample(i + 1).pos;
        float ha = a.y, hb = b.y;
        float minx = std::min(a.x, b.x) - influence, maxx = std::max(a.x, b.x) + influence;
        float minz = std::min(a.z, b.z) - influence, maxz = std::max(a.z, b.z) + influence;
        int gx0 = std::max(0, (int)((minx + half) / cell)), gx1 = std::min(res - 1, (int)((maxx + half) / cell) + 1);
        int gz0 = std::max(0, (int)((minz + half) / cell)), gz1 = std::min(res - 1, (int)((maxz + half) / cell) + 1);
        float abx = b.x - a.x, abz = b.z - a.z;
        float len2 = abx * abx + abz * abz + 1e-6f;
        for (int gz = gz0; gz <= gz1; ++gz)
            for (int gx = gx0; gx <= gx1; ++gx) {
                float x = -half + gx * cell, z = -half + gz * cell;
                float t = Clampf(((x - a.x) * abx + (z - a.z) * abz) / len2, 0.0f, 1.0f);
                float px = a.x + abx * t - x, pz = a.z + abz * t - z;
                float dd = std::sqrt(px * px + pz * pz);
                int k = gz * res + gx;
                if (dd < roadDist[k]) { roadDist[k] = dd; roadH[k] = ha + (hb - ha) * t; }
            }
    }
    // shortcuts: narrower, so their distance is measured from a thinner ribbon
    std::vector<char> onShort(res * res, 0);
    for (const Shortcut& sc : shortcuts) {
        const float extra = roadHalfWidth - kShortcutHalfWidth;
        int steps = (int)(sc.len / 1.0f);
        for (int i = 0; i < steps; ++i) {
            float t0 = (float)i / steps, t1 = (float)(i + 1) / steps;
            Vector3 a = Vector3Lerp(sc.a, sc.b, t0), b = Vector3Lerp(sc.a, sc.b, t1);
            float ha = ShortcutHeight(sc, t0), hb = ShortcutHeight(sc, t1);
            float minx = std::min(a.x, b.x) - influence, maxx = std::max(a.x, b.x) + influence;
            float minz = std::min(a.z, b.z) - influence, maxz = std::max(a.z, b.z) + influence;
            int gx0 = std::max(0, (int)((minx + half) / cell)), gx1 = std::min(res - 1, (int)((maxx + half) / cell) + 1);
            int gz0 = std::max(0, (int)((minz + half) / cell)), gz1 = std::min(res - 1, (int)((maxz + half) / cell) + 1);
            float abx = b.x - a.x, abz = b.z - a.z;
            float len2 = abx * abx + abz * abz + 1e-6f;
            for (int gz = gz0; gz <= gz1; ++gz)
                for (int gx = gx0; gx <= gx1; ++gx) {
                    float x = -half + gx * cell, z = -half + gz * cell;
                    float t = Clampf(((x - a.x) * abx + (z - a.z) * abz) / len2, 0.0f, 1.0f);
                    float px = a.x + abx * t - x, pz = a.z + abz * t - z;
                    float dd = std::sqrt(px * px + pz * pz) + extra;
                    int k = gz * res + gx;
                    if (dd < roadDist[k]) { roadDist[k] = dd; roadH[k] = ha + (hb - ha) * t; onShort[k] = 1; }
                }
        }
    }
    for (const SideRoad& sr : sideRoads) {
        const float extra = roadHalfWidth - sr.half;
        for (size_t i = 0; i + 1 < sr.pts.size(); ++i) {
            Vector3 a = sr.pts[i], b = sr.pts[i + 1];
            float minx = std::min(a.x, b.x) - influence, maxx = std::max(a.x, b.x) + influence;
            float minz = std::min(a.z, b.z) - influence, maxz = std::max(a.z, b.z) + influence;
            int gx0 = std::max(0, (int)((minx + half) / cell)), gx1 = std::min(res - 1, (int)((maxx + half) / cell) + 1);
            int gz0 = std::max(0, (int)((minz + half) / cell)), gz1 = std::min(res - 1, (int)((maxz + half) / cell) + 1);
            float abx = b.x - a.x, abz = b.z - a.z;
            float len2 = abx * abx + abz * abz + 1e-6f;
            for (int gz = gz0; gz <= gz1; ++gz)
                for (int gx = gx0; gx <= gx1; ++gx) {
                    float x = -half + gx * cell, z = -half + gz * cell;
                    float t = Clampf(((x - a.x) * abx + (z - a.z) * abz) / len2, 0.0f, 1.0f);
                    float px = a.x + abx * t - x, pz = a.z + abz * t - z;
                    float dd = std::sqrt(px * px + pz * pz) + extra;
                    int k = gz * res + gx;
                    if (dd < roadDist[k]) { roadDist[k] = dd; roadH[k] = a.y + (b.y - a.y) * t; }
                }
        }
    }
    for (int gz = 0; gz < res; ++gz)
        for (int gx = 0; gx < res; ++gx) {
            int k = gz * res + gx;
            float x = -half + gx * cell, z = -half + gz * cell;
            float hn = NaturalHeight(x, z);
            float d = roadDist[k];
            float t = SmoothStep(roadHalfWidth + 0.6f, roadHalfWidth + 16.0f, d);
            heights[k] = d < 1e8f ? roadH[k] + (hn - roadH[k]) * t : hn;
            roadAmt[k] = 1.0f - SmoothStep(roadHalfWidth - 0.2f, roadHalfWidth + 1.2f, d);
            if (onShort[k]) roadAmt[k] *= 0.45f;  // loose, rutted surface: less grip than the stage itself
        }
    streets.clear(); lots.clear(); alleys.clear(); walkers.clear();
    if (theme->roadStyle == 1) {
        PlanCity();
        // pavements stand a kerb's height above the asphalt, everywhere away from the streets
        for (int gz = 0; gz < res; ++gz)
            for (int gx = 0; gx < res; ++gx) {
                size_t k = (size_t)gz * res + gx;
                float x = -half + gx * cell, z = -half + gz * cell;
                float d = std::min(roadDist[k] - roadHalfWidth, StreetDistance(x, z));
                heights[k] = kKerb * SmoothStep(0.9f, 2.5f, d);
                roadAmt[k] = 1.0f;  // all of it is hard ground
            }
    }
    if (garage.on) FlattenGarage(heights);
    if (design) {
        FlattenPads();
        CarveRivers();
        FindBridges();
    } else if (Tarmac()) {
        busy.assign(n, 0);
        bridgeIdx = -1;
    } else {
        CarveBridge();
    }
    ComputeWaterLevel();
}

// The garage sits on a straight, a short driveway away from the road, with nothing else of the road close by.
void World::PlaceGarage() {
    int n = (int)track.size();
    const float drive = 9.0f;
    for (int attempt = 0; attempt < 2 && !garage.on; ++attempt) {
        for (int i = n / 10; i < n / 2 && !garage.on; i += 3) {
            bool straight = true;
            for (int k = -14; k <= 14 && straight; ++k)
                if (std::fabs(Sample(i + k).curv) > (attempt == 0 ? 1.0f / 220.0f : 1.0f / 120.0f)) straight = false;
            if (!straight) continue;
            for (int side = 1; side >= -1 && !garage.on; side -= 2) {
                const TrackSample& s = Sample(i);
                Garage g;
                g.driveLen = drive;
                Vector3 toRoad = Vector3Scale(s.right, (float)-side);
                g.yaw = std::atan2(toRoad.x, toRoad.z);
                Vector3 c = Vector3Add(s.pos, Vector3Scale(s.right, side * (roadHalfWidth + drive + g.halfD)));
                g.pos = {c.x, s.pos.y, c.z};
                // the lot, its driveway and a margin must stay clear of every other part of the road
                bool ok = std::fabs(c.x) < half - 60.0f && std::fabs(c.z) < half - 60.0f;
                for (int j = 0; j < n && ok; j += 2) {
                    int dj = std::abs(j - i);
                    dj = std::min(dj, n - dj);
                    if (dj < 12) continue;
                    Vector3 l = g.ToLocal(track[j].pos);
                    float dx = std::max(0.0f, std::fabs(l.x) - g.halfW), dz = std::max(0.0f, std::fabs(l.z) - g.halfD);
                    if (std::sqrt(dx * dx + dz * dz) < roadHalfWidth + 14.0f) ok = false;
                }
                if (!ok) continue;
                g.on = true;
                g.doorWorld = g.ToWorld({0, 0, g.halfD});
                garage = g;
            }
        }
    }
}

bool World::InGarageLot(float x, float z, float margin) const {
    if (!garage.on) return false;
    Vector3 l = garage.ToLocal({x, 0, z});
    return std::fabs(l.x) < garage.halfW + 2.0f + margin && l.z > -garage.halfD - 2.0f - margin &&
           l.z < garage.halfD + garage.driveLen + 1.0f + margin;
}

void World::FlattenGarage(std::vector<float>& h) {
    const float blend = 10.0f;
    float y0 = garage.pos.y;
    float reach = std::max(garage.halfW, garage.halfD) + garage.driveLen + blend + 6.0f;
    int gx0 = std::max(0, (int)((garage.pos.x - reach + half) / cell)), gx1 = std::min(res - 1, (int)((garage.pos.x + reach + half) / cell) + 1);
    int gz0 = std::max(0, (int)((garage.pos.z - reach + half) / cell)), gz1 = std::min(res - 1, (int)((garage.pos.z + reach + half) / cell) + 1);
    for (int gz = gz0; gz <= gz1; ++gz)
        for (int gx = gx0; gx <= gx1; ++gx) {
            float x = -half + gx * cell, z = -half + gz * cell;
            Vector3 l = garage.ToLocal({x, 0, z});
            float ax = garage.halfW + 1.5f, z0 = -garage.halfD - 1.5f, z1 = garage.halfD + garage.driveLen + 0.5f;
            float dx = std::max(0.0f, std::fabs(l.x) - ax);
            float dz = l.z < z0 ? z0 - l.z : (l.z > z1 ? l.z - z1 : 0.0f);
            float d = std::sqrt(dx * dx + dz * dz);
            float t = SmoothStep(0.0f, blend, d);
            int k = gz * res + gx;
            if (d <= 0.0f) roadAmt[k] = 1.0f;  // paved: the floor and the driveway grip like the road
            if (l.z > z1 - 1.0f && dx <= 0.0f) continue;  // the driveway meets the road at the road's own height
            h[k] = y0 + (h[k] - y0) * t;
        }
}

static bool SmoothRoadAt(const World& w, int c, int span, float maxCurv) {
    for (int k = -span; k <= span; ++k) {
        if (std::fabs(w.Sample(c + k).curv) > maxCurv) return false;
        float y0 = w.Sample(c + k - 1).pos.y, y1 = w.Sample(c + k).pos.y, y2 = w.Sample(c + k + 1).pos.y;
        if (std::fabs(y0 - 2 * y1 + y2) > 0.06f) return false;  // a kicker or sharp crest
    }
    return true;
}

void World::CarveBridge() {
    int n = (int)track.size();
    busy.assign(n, 0);
    bridgeIdx = -1;
    float bestScore = 0.6f;
    for (int c = n / 6; c < n - n / 8; c += 3) {
        if (!SmoothRoadAt(*this, c, 7, 1.0f / 220.0f)) continue;
        bool nearShort = false;
        for (const Shortcut& sc : shortcuts)
            if (std::abs(sc.from - c) < 40 || std::abs(sc.to - c) < 40) nearShort = true;
        if (nearShort) continue;
        // a dip in the road is where a stream would cross
        float dip = 0.5f * (Sample(c - 18).pos.y + Sample(c + 18).pos.y) - Sample(c).pos.y;
        if (dip > bestScore) { bestScore = dip; bridgeIdx = c; }
    }
    if (bridgeIdx < 0) {
        // no natural dip: take the straightest stretch past the first quarter
        for (int c = n / 4; c < n - n / 8 && bridgeIdx < 0; c += 5)
            if (SmoothRoadAt(*this, c, 7, 1.0f / 300.0f)) bridgeIdx = c;
    }
    if (bridgeIdx < 0) return;
    for (int k = -9; k <= 9; ++k) busy[((bridgeIdx + k) % n + n) % n] = 1;
    const TrackSample& s = track[bridgeIdx];
    const float rhw = roadHalfWidth, reach = 75.0f;
    int g0x = std::max(0, (int)((s.pos.x - reach + half) / cell)), g1x = std::min(res - 1, (int)((s.pos.x + reach + half) / cell));
    int g0z = std::max(0, (int)((s.pos.z - reach + half) / cell)), g1z = std::min(res - 1, (int)((s.pos.z + reach + half) / cell));
    for (int gz = g0z; gz <= g1z; ++gz)
        for (int gx = g0x; gx <= g1x; ++gx) {
            int k = gz * res + gx;
            float d = roadDist[k];
            if (d < rhw + 1.1f) continue;  // the road itself is untouched: the cars drive on it as before
            float x = -half + gx * cell, z = -half + gz * cell;
            Vector3 rel{x - s.pos.x, 0, z - s.pos.z};
            float lat = Vector3DotProduct(rel, s.right), along = Vector3DotProduct(rel, s.tan);
            float al = std::fabs(lat);
            // the gully meanders once it is clear of the road
            along -= std::sin(al * 0.07f) * 4.0f * SmoothStep(12.0f, 35.0f, al);
            float w = 1.0f - (along / 7.0f) * (along / 7.0f);
            if (w <= 0) continue;
            float depth = 2.3f * w * SmoothStep(rhw + 1.1f, rhw + 3.2f, d) * (1.0f - SmoothStep(45.0f, reach, al));
            heights[k] -= depth;
        }
}

void World::TrackCoords(Vector3 p, int hint, float& dist, float& lateral) const {
    int i = FindNearest(p, hint, hint < 0 ? -1 : 30);
    const TrackSample& s = track[i];
    Vector3 rel = Vector3Subtract(p, s.pos);
    lateral = Vector3DotProduct(rel, s.right);
    dist = i * ds + Vector3DotProduct(rel, s.tan);
}

static float HashN(float p) {
    p = p * 0.1031f;
    p -= std::floor(p);
    p *= p + 33.33f;
    p *= p + p;
    return p - std::floor(p);
}

float World::PuddleAt(float dist, float lateral) const {
    if (!theme || theme->rain <= 0) return 0.0f;
    float L = length;
    dist = std::fmod(dist, L);
    if (dist < 0) dist += L;
    float ux = 0.5f + 0.4f * lateral / (roadHalfWidth - 0.3f);
    float uy = dist / 7.0f;
    float id = std::floor(uy * 0.5f);
    float h1 = HashN(id + 0.5f), h2 = HashN(id * 1.7f + 11.3f);
    if (h1 > 0.5f) return 0.0f;
    float cy = (id + 0.3f + 0.4f * h2) * 2.0f;
    float cx = h2 > 0.5f ? 0.3f : 0.7f;
    float len = 0.25f + 0.7f * h1, wid = 0.085f + 0.05f * h2;
    float dx = (ux - cx) / wid, dy = (uy - cy) / len;
    return 1.0f - SmoothStep(0.75f, 1.0f, std::sqrt(dx * dx + dy * dy));
}

bool World::NearShortcut(float x, float z, float margin) const {
    for (const Shortcut& sc : shortcuts) {
        float abx = sc.b.x - sc.a.x, abz = sc.b.z - sc.a.z;
        float len2 = abx * abx + abz * abz + 1e-6f;
        float t = Clampf(((x - sc.a.x) * abx + (z - sc.a.z) * abz) / len2, 0.0f, 1.0f);
        float px = sc.a.x + abx * t - x, pz = sc.a.z + abz * t - z;
        if (px * px + pz * pz < (kShortcutHalfWidth + margin) * (kShortcutHalfWidth + margin)) return true;
    }
    return false;
}

bool World::Blocked(float x, float z, float r) const {
    if (InGarageLot(x, z, r)) return true;
    bool b = false;
    ForEachObstacleNear(x, z, r + 6.0f, [&](const Obstacle& o) {
        if (o.kind == ObsKind::Tree) return;
        float dx = o.x - x, dz = o.z - z;
        if (dx * dx + dz * dz < (r + o.r) * (r + o.r)) b = true;
    });
    return b;
}

void World::PickTunnel() {
    int n = (int)track.size();
    tunnelIdx = -1;
    tunnelLen = 15;
    float best = -1e9f;
    if (design && design->tunnelAt < 0) return;
    for (int c = n / 5; c < n - n / 6; c += 2) {
        int mid = c + tunnelLen / 2;
        if (design && std::abs(c - (int)(design->tunnelAt * n)) > 60) continue;
        if (!SmoothRoadAt(*this, mid, tunnelLen / 2 + 6, 1.0f / 230.0f)) continue;
        bool clash = false;
        for (int k = -30; k <= tunnelLen + 30 && !clash; ++k)
            if (busy[((c + k) % n + n) % n]) clash = true;
        for (const Shortcut& sc : shortcuts)
            if (std::abs(sc.from - mid) < 50 || std::abs(sc.to - mid) < 50) clash = true;
        if (clash) continue;
        // prefer a cutting: high ground on both sides makes the tunnel believable
        float score = 0;
        for (int k = 0; k < tunnelLen; k += 3) {
            const TrackSample& s = Sample(c + k);
            for (int sd = -1; sd <= 1; sd += 2) {
                Vector3 q = Vector3Add(s.pos, Vector3Scale(s.right, sd * (roadHalfWidth + 14.0f)));
                score += std::min(NaturalHeight(q.x, q.z) - s.pos.y, 12.0f);
            }
        }
        if (score > best) { best = score; tunnelIdx = c; }
    }
    if (tunnelIdx >= 0)
        for (int k = -6; k <= tunnelLen + 6; ++k) busy[((tunnelIdx + k) % n + n) % n] = 1;
}

float World::ShortcutHeight(const Shortcut& sc, float t) const {
    float h = sc.a.y + (sc.b.y - sc.a.y) * t;
    // kicker a little past the middle: a long ramp up and a short drop
    float x = (t - 0.5f) * sc.len;
    if (x > -13.0f && x < 6.0f) {
        float bump = x <= 0 ? std::cos(x / 13.0f * kPi * 0.5f) : std::cos(x / 6.0f * kPi * 0.5f);
        h += 1.9f * bump * bump;
    }
    return h;
}

void World::FindShortcuts() {
    shortcuts.clear();
    int n = (int)track.size();
    if (n < 400) return;
    auto flatDist = [](Vector3 a, Vector3 b) { return std::sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z)); };
    Rng sr(seed * 97u + 13u);
    int startI = sr.Int(90, 160);
    for (int i = startI; i < n - 120 && shortcuts.size() < 2; i += 6) {
        bool nearOther = false;
        for (const Shortcut& o : shortcuts)
            if (std::abs(i - o.from) < 250) nearOther = true;
        if (nearOther) continue;
        for (int j = i + 25; j <= i + 120 && j < n - 20; j += 2) {
            Vector3 a = track[i].pos, b = track[j].pos;
            float D = flatDist(a, b);
            float along = (j - i) * ds;
            if (D < 30.0f || D > 110.0f || along / D < 1.22f || along / D > 1.75f) continue;
            if (std::fabs(a.y - b.y) > D * 0.16f) continue;
            // the cut must stay well clear of the stage everywhere except where it joins
            bool clear = true;
            for (float t = 0.0f; t <= 1.0f && clear; t += 2.0f / D) {
                Vector3 p = Vector3Lerp(a, b, t);
                float edge = std::min(t, 1.0f - t) * D;
                if (edge < 10.0f) continue;
                for (int k = 0; k < n; k += 2) {
                    if (flatDist(track[k].pos, p) < roadHalfWidth + kShortcutHalfWidth + 3.0f) { clear = false; break; }
                }
                float hn = NaturalHeight(p.x, p.z), hl = a.y + (b.y - a.y) * t;
                if (std::fabs(hn - hl) > 20.0f) clear = false;  // no deep canyons
            }
            if (!clear) continue;
            Shortcut sc;
            sc.from = i;
            sc.to = j;
            sc.a = a;
            sc.b = b;
            sc.len = D;
            shortcuts.push_back(sc);
            break;
        }
    }
    TraceLog(LOG_INFO, "Dustline: %d shortcut(s) on this stage", (int)shortcuts.size());
}

int World::ShortcutAt(Vector3 p, float* frac) const {
    for (size_t i = 0; i < shortcuts.size(); ++i) {
        const Shortcut& sc = shortcuts[i];
        float abx = sc.b.x - sc.a.x, abz = sc.b.z - sc.a.z;
        float len2 = abx * abx + abz * abz;
        float t = ((p.x - sc.a.x) * abx + (p.z - sc.a.z) * abz) / len2;
        if (t < 0.04f || t > 0.96f) continue;
        float px = sc.a.x + abx * t - p.x, pz = sc.a.z + abz * t - p.z;
        if (px * px + pz * pz > (kShortcutHalfWidth + 3.0f) * (kShortcutHalfWidth + 3.0f)) continue;
        if (frac) *frac = t;
        return (int)i;
    }
    return -1;
}

void World::BuildNotes() {
    notes.clear();
    int n = (int)track.size();
    const float enter = 1.0f / 200.0f;
    int i = 0;
    // Start at a straight-ish place so corners are not split over the loop seam.
    int start = 0;
    for (int k = 0; k < n; ++k)
        if (std::fabs(track[k].curv) < enter * 0.5f) { start = k; break; }
    std::vector<PaceNote> corners;
    while (i < n) {
        int idx = (start + i) % n;
        float c = track[idx].curv;
        if (std::fabs(c) < enter) { ++i; continue; }
        int sgn = c > 0 ? 1 : -1;
        int j = i;
        float minR = 1e9f;
        std::vector<float> radii;
        while (j < n) {
            float cj = track[(start + j) % n].curv;
            if (std::fabs(cj) < enter * 0.8f || (cj > 0 ? 1 : -1) != sgn) break;
            float r = 1.0f / std::fabs(cj);
            radii.push_back(r);
            minR = std::min(minR, r);
            ++j;
        }
        float len = (j - i) * ds;
        if (len >= 10.0f) {
            PaceNote pn;
            pn.dist = track[idx].dist;
            pn.length = len;
            pn.dir = sgn > 0 ? -1 : 1;  // positive curvature turns left
            if (minR < 13) pn.severity = 0;
            else if (minR < 22) pn.severity = 1;
            else if (minR < 36) pn.severity = 2;
            else if (minR < 56) pn.severity = 3;
            else if (minR < 86) pn.severity = 4;
            else if (minR < 135) pn.severity = 5;
            else pn.severity = 6;
            pn.longCorner = len > 75.0f;
            size_t third = radii.size() / 3;
            if (third >= 2) {
                float a = 0, b = 0;
                for (size_t q = 0; q < third; ++q) { a += radii[q]; b += radii[radii.size() - 1 - q]; }
                if (b < a * 0.6f) pn.tightens = true;
                else if (a < b * 0.6f) pn.opens = true;
            }
            if (pn.severity < 6 || pn.longCorner) corners.push_back(pn);
        }
        i = std::max(j, i + 1);
    }
    // Crests and jumps from vertical curvature.
    float lastCrest = -1000;
    for (int k = 0; k < n; ++k) {
        float h0 = Sample(k - 8).pos.y, h1 = track[k].pos.y, h2 = Sample(k + 8).pos.y;
        float c = h0 + h2 - 2 * h1;
        float cp = Sample(k - 9).pos.y + Sample(k + 7).pos.y - 2 * Sample(k - 1).pos.y;
        float cn = Sample(k - 7).pos.y + Sample(k + 9).pos.y - 2 * Sample(k + 1).pos.y;
        if (c < -0.55f && c <= cp && c <= cn && track[k].dist - lastCrest > 50.0f) {
            PaceNote pn;
            pn.dist = std::max(0.0f, track[k].dist - 25.0f);
            pn.crest = true;
            pn.jump = c < -1.25f;
            corners.push_back(pn);
            lastCrest = track[k].dist;
        }
    }
    std::sort(corners.begin(), corners.end(), [](const PaceNote& a, const PaceNote& b) { return a.dist < b.dist; });
    notes = corners;
}

void World::AddObstacle(float x, float z, float r, float h, ObsKind kind) {
    int gx = (int)((x + half) / obsCell), gz = (int)((z + half) / obsCell);
    if (gx < 0 || gz < 0 || gx >= obsN || gz >= obsN) return;
    obstacles.push_back({x, z, r, h, kind});
    obsGrid[gz * obsN + gx].push_back((int)obstacles.size() - 1);
}

// Metal crowd-control barrier section (about 2.2 m long), local +Z along the section.
static void CrowdBarrier(MeshBuilder& mb, const Matrix& xf) {
    Color metal = Rgb(176, 180, 186), dark = Rgb(120, 124, 130);
    const float L = 1.1f;
    mb.Box({0, 1.05f, 0}, {0.022f, 0.022f, L}, metal, &xf);
    mb.Box({0, 0.22f, 0}, {0.022f, 0.022f, L}, metal, &xf);
    for (int e = -1; e <= 1; e += 2) {
        mb.Box({0, 0.63f, e * L}, {0.024f, 0.44f, 0.024f}, metal, &xf);
        mb.Box({0, 0.02f, e * (L - 0.15f)}, {0.32f, 0.02f, 0.03f}, dark, &xf);  // feet
    }
    for (int k = 1; k < 11; ++k) mb.Box({0, 0.63f, -L + 2 * L * k / 11.0f}, {0.009f, 0.40f, 0.009f}, metal, &xf);
}

// Feather (teardrop) flag on a bent pole, two sided, coloured in bands.
static void FeatherFlag(MeshBuilder& mb, Vector3 base, float yaw, const Color bands[3]) {
    Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(base.x, base.y, base.z));
    mb.Box({0, 1.75f, 0}, {0.025f, 1.75f, 0.025f}, Rgb(60, 60, 64), &xf);
    const int N = 10;
    for (int i = 0; i < N; ++i) {
        float t0 = (float)i / N, t1 = (float)(i + 1) / N;
        auto edge = [](float t) {
            float w = 0.62f * std::pow(std::sin(kPi * std::min(t * 1.08f, 1.0f)), 0.75f) * (1.0f - 0.25f * t);
            return Vector2{w, 0.5f + t * 2.9f};
        };
        Vector2 a = edge(t0), b = edge(t1);
        Color c = bands[std::min(2, (int)(t0 * 3.0f))];
        Vector3 p0 = Vector3Transform({0, a.y, 0.03f}, xf), p1 = Vector3Transform({0, b.y, 0.03f}, xf);
        Vector3 q0 = Vector3Transform({0, a.y - 0.08f * t0, 0.03f + a.x}, xf), q1 = Vector3Transform({0, b.y - 0.08f * t1, 0.03f + b.x}, xf);
        Vector3 side = Vector3Transform({1, a.y, 0.3f}, xf), other = Vector3Transform({-1, a.y, 0.3f}, xf);
        mb.QuadOut(p0, q0, q1, p1, side, c);
        mb.QuadOut(p0, q0, q1, p1, other, c);
    }
}

// ---------------------------------------------------------------------------
// Man-made scenery: tunnel, wooden bridge, farms, stone walls, power lines, marshal posts
// ---------------------------------------------------------------------------
namespace {
// gabled building: walls box, pitched roof, gable ends; xf = placement
void House(MeshBuilder& mb, const Matrix& xf, Vector3 halfSize, float roofH, float overhang, Color wall, Color roof, Color trim) {
    float hx = halfSize.x, hy = halfSize.y, hz = halfSize.z;
    mb.Box({0, hy, 0}, {hx, hy, hz}, wall, &xf);
    // roof: two sloping slabs meeting at the ridge along z
    float y0 = hy * 2.0f, ox = hx + overhang, oz = hz + overhang * 0.6f;
    for (int sd = -1; sd <= 1; sd += 2) {
        Vector3 c[8] = {{sd * ox, y0 - 0.05f, -oz}, {0.0f, y0 + roofH, -oz}, {0.0f, y0 + roofH, oz}, {sd * ox, y0 - 0.05f, oz},
                        {sd * ox, y0 + 0.12f, -oz}, {0.0f, y0 + roofH + 0.17f, -oz}, {0.0f, y0 + roofH + 0.17f, oz},
                        {sd * ox, y0 + 0.12f, oz}};
        for (auto& p : c) p = Vector3Transform(p, xf);
        mb.Hexa(c, roof);
    }
    // gable triangles (as thin wedges) in the wall colour
    for (int e = -1; e <= 1; e += 2) {
        Vector3 a = Vector3Transform({-hx, y0, e * hz}, xf), b = Vector3Transform({hx, y0, e * hz}, xf),
                c = Vector3Transform({0, y0 + roofH * 0.97f, e * hz}, xf);
        Vector3 inside = Vector3Transform({0, y0, 0}, xf);
        mb.TriOut(a, b, c, inside, wall);
    }
    // corner trims
    for (int sx = -1; sx <= 1; sx += 2)
        for (int sz = -1; sz <= 1; sz += 2) mb.Box({sx * hx, hy, sz * hz}, {0.09f, hy, 0.09f}, trim, &xf);
}
}  // namespace

void World::BuildStructures(Rng& rng, bool meshes, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                            std::vector<MeshBuilder>& glow, std::vector<MeshBuilder>& water,
                            const std::function<int(float, float)>& region) {
    const Theme& t = *theme;
    const float rhw = roadHalfWidth;
    const int n = (int)track.size();
    auto roadD = [&](float x, float z) { return GridSample(roadDist, x, z); };
    auto yawAt = [&](int i) { const TrackSample& s = Sample(i); return std::atan2(s.tan.x, s.tan.z); };
    (void)foliage;

    // --- tunnel: concrete walls and roof over ~30 m of straight road, stone portals, lamps inside
    PickTunnel();
    if (tunnelIdx >= 0) {
        Color concrete = t.snowyTrees ? Rgb(150, 150, 156) : Rgb(132, 128, 120);
        Color stone = t.desert ? Rgb(170, 120, 84) : Rgb(148, 142, 130);
        const float wallIn = rhw + 1.1f, wallOut = rhw + 1.9f, roofY = 5.2f;
        for (int k = 0; k < tunnelLen; ++k) {
            const TrackSample& a = Sample(tunnelIdx + k);
            const TrackSample& b = Sample(tunnelIdx + k + 1);
            auto P = [&](const TrackSample& s, float lat, float y) {
                Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, lat));
                return Vector3{p.x, s.pos.y + y, p.z};
            };
            MeshBuilder& mb = props[region(a.pos.x, a.pos.z)];
            Color cw = ColorScale(concrete, 0.92f + 0.12f * HashF(k, 3, seed));
            for (int sd = -1; sd <= 1; sd += 2) {
                Vector3 c[8] = {P(a, sd * wallIn, -0.8f), P(a, sd * wallOut, -0.8f), P(b, sd * wallOut, -0.8f), P(b, sd * wallIn, -0.8f),
                                P(a, sd * wallIn, roofY), P(a, sd * wallOut, roofY), P(b, sd * wallOut, roofY), P(b, sd * wallIn, roofY)};
                mb.Hexa(c, cw);
                Vector3 w = P(a, sd * (wallIn + 0.4f), 0);
                AddObstacle(w.x, w.z, 0.55f, roofY, ObsKind::Rock);
                if (k % 3 == 1 && meshes) {
                    // warm lamps along both walls
                    Vector3 lp = P(a, sd * (wallIn - 0.04f), 4.1f);
                    glow[region(lp.x, lp.z)].Box(lp, {0.12f, 0.07f, 0.35f}, Rgb(255, 214, 150));
                }
            }
            Vector3 r[8] = {P(a, -wallOut, roofY), P(a, wallOut, roofY), P(b, wallOut, roofY), P(b, -wallOut, roofY),
                            P(a, -wallOut, roofY + 0.9f), P(a, wallOut, roofY + 0.9f), P(b, wallOut, roofY + 0.9f), P(b, -wallOut, roofY + 0.9f)};
            mb.Hexa(r, ColorScale(concrete, 0.8f));
            // earth heaped over the roof, blending into the hillside
            Color soil = t.snowyTrees ? Rgb(232, 236, 244) : (t.desert ? t.grassA : ColorMix(t.grassA, t.dirt, 0.4f));
            Vector3 m[8] = {P(a, -(wallOut + 5.0f), roofY + 0.2f), P(a, wallOut + 5.0f, roofY + 0.2f), P(b, wallOut + 5.0f, roofY + 0.2f),
                            P(b, -(wallOut + 5.0f), roofY + 0.2f), P(a, -(wallOut - 0.5f), roofY + 2.4f), P(a, wallOut - 0.5f, roofY + 2.4f),
                            P(b, wallOut - 0.5f, roofY + 2.4f), P(b, -(wallOut - 0.5f), roofY + 2.4f)};
            mb.Hexa(m, soil);
        }
        // portals
        for (int e = 0; e < 2; ++e) {
            int i = e == 0 ? tunnelIdx : tunnelIdx + tunnelLen;
            const TrackSample& s = Sample(i);
            Matrix xf = MatrixMultiply(MatrixRotateY(yawAt(i)), MatrixTranslate(s.pos.x, s.pos.y, s.pos.z));
            MeshBuilder& mb = props[region(s.pos.x, s.pos.z)];
            float zf = e == 0 ? -0.2f : 0.2f;
            for (int sd = -1; sd <= 1; sd += 2) {
                // note: car space here has +X = right of the road (s.right) mirrored by the rotation; use both sides
                mb.Box({sd * (wallIn + 3.2f), 3.4f, zf}, {3.2f, 4.6f, 0.55f}, stone, &xf);
                for (float q : {wallIn + 1.0f, wallIn + 3.5f, wallIn + 6.0f}) {
                    Vector3 w = Vector3Transform({sd * q, 0, zf}, xf);
                    AddObstacle(w.x, w.z, 1.2f, 7.0f, ObsKind::Rock);
                }
            }
            mb.Box({0, roofY + 1.6f, zf}, {wallIn + 0.1f, 1.6f, 0.55f}, stone, &xf);
            // hazard stripes on the portal edges
            for (int sd = -1; sd <= 1; sd += 2)
                for (int k = 0; k < 6; ++k)
                    mb.Box({sd * (wallIn + 0.03f), 0.4f + k * 0.8f, zf + (e == 0 ? -0.58f : 0.58f)}, {0.06f, 0.2f, 0.02f},
                           (k & 1) ? Rgb(20, 20, 20) : Rgb(250, 200, 30), &xf);
        }
    }

    // --- wooden bridge over the gully carved by CarveBridge
    for (size_t bi = 0; bi < (bridges.empty() ? (bridgeIdx >= 0 ? 1u : 0u) : bridges.size()); ++bi) {
        const int bIdx = bridges.empty() ? bridgeIdx : bridges[bi];
        const int bh = bridges.empty() ? 5 : (int)bridgeHalf[bi];
        Color wood = Rgb(122, 96, 70), woodDark = Rgb(84, 64, 46);
        for (int k = -bh; k < bh; ++k) {
            const TrackSample& a = Sample(bIdx + k);
            const TrackSample& b = Sample(bIdx + k + 1);
            auto P = [&](const TrackSample& s, float lat, float y) {
                Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, lat));
                return Vector3{p.x, s.pos.y + y, p.z};
            };
            MeshBuilder& mb = props[region(a.pos.x, a.pos.z)];
            // planks across the deck (4 per 2 m), slightly uneven in colour
            for (int q = 0; q < 4; ++q) {
                float f0 = q / 4.0f + 0.01f, f1 = (q + 1) / 4.0f - 0.01f;
                TrackSample sa = a, sb = a;
                sa.pos = Vector3Lerp(a.pos, b.pos, f0);
                sb.pos = Vector3Lerp(a.pos, b.pos, f1);
                Color pc = ColorScale(wood, 0.82f + 0.3f * HashF(k * 4 + q, 9, seed));
                Vector3 c[8] = {P(sa, -(rhw + 0.4f), 0.05f), P(sa, rhw + 0.4f, 0.05f), P(sb, rhw + 0.4f, 0.05f), P(sb, -(rhw + 0.4f), 0.05f),
                                P(sa, -(rhw + 0.4f), 0.11f), P(sa, rhw + 0.4f, 0.11f), P(sb, rhw + 0.4f, 0.11f), P(sb, -(rhw + 0.4f), 0.11f)};
                mb.Hexa(c, pc);
            }
            for (int sd = -1; sd <= 1; sd += 2) {
                // kerb beam, deck edge beam hanging over the drop, and railings
                Vector3 kb[8] = {P(a, sd * (rhw + 0.25f), 0.0f), P(a, sd * (rhw + 0.6f), 0.0f), P(b, sd * (rhw + 0.6f), 0.0f),
                                 P(b, sd * (rhw + 0.25f), 0.0f), P(a, sd * (rhw + 0.25f), 0.32f), P(a, sd * (rhw + 0.6f), 0.32f),
                                 P(b, sd * (rhw + 0.6f), 0.32f), P(b, sd * (rhw + 0.25f), 0.32f)};
                mb.Hexa(kb, woodDark);
                Vector3 eb[8] = {P(a, sd * (rhw + 0.6f), -1.0f), P(a, sd * (rhw + 1.0f), -1.0f), P(b, sd * (rhw + 1.0f), -1.0f),
                                 P(b, sd * (rhw + 0.6f), -1.0f), P(a, sd * (rhw + 0.6f), 0.1f), P(a, sd * (rhw + 1.0f), 0.1f),
                                 P(b, sd * (rhw + 1.0f), 0.1f), P(b, sd * (rhw + 0.6f), 0.1f)};
                mb.Hexa(eb, ColorScale(woodDark, 0.85f));
                for (float rail : {0.62f, 1.12f}) {
                    Vector3 rr[8] = {P(a, sd * (rhw + 0.7f), rail), P(a, sd * (rhw + 0.84f), rail), P(b, sd * (rhw + 0.84f), rail),
                                     P(b, sd * (rhw + 0.7f), rail), P(a, sd * (rhw + 0.7f), rail + 0.12f), P(a, sd * (rhw + 0.84f), rail + 0.12f),
                                     P(b, sd * (rhw + 0.84f), rail + 0.12f), P(b, sd * (rhw + 0.7f), rail + 0.12f)};
                    mb.Hexa(rr, wood);
                }
                Vector3 post = P(a, sd * (rhw + 0.77f), 0.0f);
                Matrix px = MatrixMultiply(MatrixRotateY(yawAt(bIdx + k)), MatrixTranslate(post.x, post.y, post.z));
                mb.Box({0, 0.6f, 0}, {0.09f, 0.66f, 0.09f}, woodDark, &px);
                // trestle legs down into the gully
                if ((k & 1) == 0) {
                    Vector3 leg = P(a, sd * (rhw + 0.8f), 0.0f);
                    float ground = Height(leg.x, leg.z);
                    float drop = leg.y - ground;
                    if (drop > 0.4f) {
                        mb.Cylinder({leg.x, ground - 0.3f, leg.z}, {leg.x, leg.y - 0.9f, leg.z}, 0.16f, 0.16f, 6, woodDark, false, false);
                        Vector3 leg2 = P(a, sd * (rhw + 3.2f), 0.0f);
                        float g2 = Height(leg2.x, leg2.z);
                        mb.Cylinder({leg2.x, g2 - 0.3f, leg2.z}, {leg.x, leg.y - 0.95f, leg.z}, 0.12f, 0.12f, 6, woodDark, false, false);
                    }
                }
                AddObstacle(post.x, post.z, 0.2f, 1.2f, ObsKind::Wood);
            }
        }
        // the stream (or a dry sandy wash in the desert) along the gully floor on both sides
        if (meshes && !design) {
            const TrackSample& s = track[bIdx];
            for (int sd = -1; sd <= 1; sd += 2) {
                const int steps = 26;
                for (int k = 0; k < steps; ++k) {
                    float l0 = rhw + 1.8f + k * 2.2f, l1 = l0 + 2.2f;
                    auto C = [&](float lat) {
                        float al = lat;
                        float along = std::sin(al * 0.07f) * 4.0f * SmoothStep(12.0f, 35.0f, al);
                        Vector3 p = Vector3Add(Vector3Add(s.pos, Vector3Scale(s.right, sd * lat)), Vector3Scale(s.tan, along));
                        return p;
                    };
                    Vector3 c0 = C(l0), c1 = C(l1);
                    float y0 = Height(c0.x, c0.z) + 0.45f, y1 = Height(c1.x, c1.z) + 0.45f;
                    Vector3 a0 = Vector3Add(c0, Vector3Scale(s.tan, -1.6f)), a1 = Vector3Add(c0, Vector3Scale(s.tan, 1.6f));
                    Vector3 b0 = Vector3Add(c1, Vector3Scale(s.tan, -1.6f)), b1 = Vector3Add(c1, Vector3Scale(s.tan, 1.6f));
                    a0.y = a1.y = y0;
                    b0.y = b1.y = y1;
                    Color wc = t.desert ? Rgb(214, 176, 128) : (t.snowyTrees ? Rgb(196, 214, 228) : Rgb(52, 74, 80));
                    MeshBuilder& wm = t.desert ? props[region(c0.x, c0.z)] : water[region(c0.x, c0.z)];
                    Vector3 up{0, 1, 0};
                    wm.TriN(a0, a1, b1, up, up, up, wc, wc, wc);
                    wm.TriN(a0, b1, b0, up, up, up, wc, wc, wc);
                }
            }
        }
    }

    // --- farms: a barn and a house on flat ground near the road (a chalet in the Alps, an adobe ranch in the desert)
    {
        int farms = design ? 0 : (t.desert ? 2 : 3), built = 0;
        for (int attempt = 0; attempt < 500 && built < farms; ++attempt) {
            int i = rng.Int(0, n - 1);
            if (busy[i]) continue;
            float side = rng.Chance(0.5f) ? 1.0f : -1.0f;
            float lat = side * (rhw + rng.Range(24.0f, 50.0f));
            Vector3 p = PointAt(i * ds, lat);
            if (roadD(p.x, p.z) < rhw + 16.0f || NearShortcut(p.x, p.z, 18.0f) || Blocked(p.x, p.z, 14.0f)) continue;
            if (CoarseTrackDist(p.x, p.z) > 120.0f) continue;
            float h0 = Height(p.x, p.z), hmin = h0, hmax = h0;
            for (int q = 0; q < 8; ++q) {
                float a = q * kTwoPi / 8;
                float hq = Height(p.x + std::cos(a) * 9.0f, p.z + std::sin(a) * 9.0f);
                hmin = std::min(hmin, hq);
                hmax = std::max(hmax, hq);
            }
            if (hmax - hmin > 2.2f) continue;
            float yaw = yawAt(i) + rng.Range(-0.3f, 0.3f);
            Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(p.x, hmin - 0.2f, p.z));
            MeshBuilder& mb = props[region(p.x, p.z)];
            Vector3 hsize;
            if (t.desert) {
                hsize = {3.0f, 1.4f, 4.0f};
                mb.Box({0, 1.4f, 0}, hsize, Rgb(200, 150, 104), &xf);
                mb.Box({0, 2.85f, 0}, {3.3f, 0.08f, 4.3f}, Rgb(150, 150, 146), &xf);  // tin roof
                mb.Box({3.02f, 0.95f, 1.0f}, {0.03f, 0.95f, 0.5f}, Rgb(70, 50, 36), &xf);  // door
                // water tank on stilts
                Matrix tx = MatrixMultiply(MatrixTranslate(6.0f, 0, -2.0f), xf);
                for (int sx = -1; sx <= 1; sx += 2)
                    for (int sz = -1; sz <= 1; sz += 2) mb.Box({sx * 0.9f, 2.0f, sz * 0.9f}, {0.07f, 2.0f, 0.07f}, Rgb(90, 76, 60), &tx);
                Vector3 tc = Vector3Transform({0, 4.0f, 0}, tx);
                mb.Cylinder(tc, Vector3Add(tc, {0, 2.0f, 0}), 1.3f, 1.3f, 12, Rgb(130, 132, 134), true, true);
            } else {
                bool chalet = t.snowyTrees;
                Color wall = chalet ? Rgb(112, 76, 48) : Rgb(150, 38, 30);
                Color roof = chalet ? Rgb(236, 240, 248) : Rgb(58, 58, 62);
                hsize = {3.0f, 2.0f, 5.0f};
                House(mb, xf, hsize, chalet ? 3.0f : 2.4f, 0.5f, wall, roof, Rgb(236, 232, 220));
                mb.Box({0, 1.4f, -5.02f}, {1.6f, 1.4f, 0.04f}, ColorScale(wall, 0.6f), &xf);  // barn doors
                mb.Box({0, 1.4f, -5.05f}, {1.7f, 0.06f, 0.03f}, Rgb(236, 232, 220), &xf);
                // the farmhouse beside it, windows lit after dark
                Matrix hx = MatrixMultiply(MatrixMultiply(MatrixRotateY(0.08f), MatrixTranslate(9.5f, 0.0f, 3.0f)), xf);
                Color hw = chalet ? Rgb(140, 100, 66) : (rng.Chance(0.5f) ? Rgb(222, 194, 112) : Rgb(232, 230, 222));
                House(mb, hx, {2.4f, 1.6f, 3.4f}, 2.0f, 0.4f, hw, roof, Rgb(250, 250, 246));
                mb.Box({1.2f, 4.6f, 1.0f}, {0.3f, 0.8f, 0.3f}, Rgb(120, 60, 50), &hx);  // chimney
                bool lit = t.night;
                for (int sx = -1; sx <= 1; sx += 2)
                    for (int wz = -1; wz <= 1; ++wz) {
                        Vector3 wpos{sx * 2.42f, 1.7f, wz * 1.9f};
                        Vector3 wc = Vector3Transform(wpos, hx);
                        MeshBuilder& wm = lit && meshes ? glow[region(wc.x, wc.z)] : mb;
                        wm.Box(wpos, {0.04f, 0.42f, 0.38f}, lit ? Rgb(255, 196, 110) : Rgb(40, 52, 64), &hx);
                        mb.Box({wpos.x + sx * 0.04f, 1.7f, wpos.z}, {0.03f, 0.48f, 0.05f}, Rgb(250, 250, 246), &hx);  // mullion, 3 cm proud of the pane
                    }
                for (float ox = -2.0f; ox <= 11.5f; ox += 2.2f)
                    for (float oz = -4.6f; oz <= 4.6f; oz += 2.3f) {
                        if (ox > 3.4f && ox < 6.5f) continue;
                        Vector3 w = Vector3Transform({ox, 0, oz}, xf);
                        AddObstacle(w.x, w.z, 1.4f, 4.0f, ObsKind::Wood);
                    }
                ++built;
                continue;
            }
            for (float ox = -2.4f; ox <= 2.4f; ox += 2.4f)
                for (float oz = -3.4f; oz <= 3.4f; oz += 2.3f) {
                    Vector3 w = Vector3Transform({ox, 0, oz}, xf);
                    AddObstacle(w.x, w.z, 1.4f, 3.0f, ObsKind::Rock);
                }
            ++built;
        }
    }

    // --- dry stone walls along the fields
    if (!t.desert) {
        Rng wr(seed * 7u + 3u);
        for (int run = 0; run < 6; ++run) {
            int i0 = wr.Int(0, n - 1);
            float side = wr.Chance(0.5f) ? 1.0f : -1.0f;
            float lat0 = rhw + wr.Range(5.5f, 9.0f);
            int len = wr.Int(18, 38);
            for (int k = 0; k < len; ++k) {
                int i = i0 + k;
                if (busy[((i % n) + n) % n]) continue;
                for (float f = 0.0f; f < 1.0f; f += 0.5f) {
                    float d = (i + f) * ds;
                    float lat = side * (lat0 + std::sin(d * 0.05f) * 1.2f);
                    Vector3 p = PointAt(d, lat);
                    if (roadD(p.x, p.z) < rhw + 3.5f || NearShortcut(p.x, p.z, 4.0f)) continue;
                    p.y = Height(p.x, p.z);
                    MeshBuilder& mb = props[region(p.x, p.z)];
                    float yaw = std::atan2(TangentAt(d).x, TangentAt(d).z);
                    for (int course = 0; course < 2; ++course) {
                        Matrix sx = MatrixMultiply(MatrixRotateY(yaw + wr.Range(-0.2f, 0.2f)), MatrixTranslate(p.x, p.y, p.z));
                        float s = wr.Range(0.28f, 0.4f);
                        Color c = ColorScale(t.rock, wr.Range(0.75f, 1.1f));
                        if (wr.Chance(0.3f)) c = ColorMix(c, Rgb(80, 110, 50), 0.35f);  // moss
                        if (t.snowyTrees && course == 1) c = Rgb(236, 240, 248);
                        mb.Box({wr.Range(-0.1f, 0.1f), 0.2f + course * 0.42f, wr.Range(-0.15f, 0.15f)}, {0.34f, s * 0.6f, s}, c, &sx);
                    }
                    if (f == 0.0f) AddObstacle(p.x, p.z, 0.6f, 0.9f, ObsKind::Rock);
                }
            }
        }
    }

    // --- power lines on wooden poles, crossing the stage
    {
        Rng pr(seed * 13u + 5u);
        int lines = t.night ? 1 : 2;
        for (int L = 0; L < lines; ++L) {
            int i = pr.Int(n / 6, n - n / 6);
            const TrackSample& s = Sample(i);
            float ang = pr.Range(0.5f, 1.0f) * (pr.Chance(0.5f) ? 1.0f : -1.0f);
            Vector3 dir = Vector3RotateByAxisAngle(s.tan, {0, 1, 0}, ang);
            Vector3 start = Vector3Subtract(s.pos, Vector3Scale(dir, 150.0f));
            std::vector<Vector3> poles;
            for (float d = 0; d <= 300.0f; d += 34.0f) {
                Vector3 p = Vector3Add(start, Vector3Scale(dir, d));
                if (std::fabs(p.x) > half - 20 || std::fabs(p.z) > half - 20) continue;
                // keep poles off the road and shortcuts
                for (int tries = 0; tries < 6 && (roadD(p.x, p.z) < rhw + 4.0f || NearShortcut(p.x, p.z, 3.0f)); ++tries)
                    p = Vector3Add(p, Vector3Scale(dir, 4.0f));
                if (roadD(p.x, p.z) < rhw + 4.0f) continue;
                p.y = Height(p.x, p.z);
                poles.push_back(p);
            }
            Vector3 side{-dir.z, 0, dir.x};
            for (size_t k = 0; k < poles.size(); ++k) {
                Vector3 p = poles[k];
                MeshBuilder& mb = props[region(p.x, p.z)];
                mb.Cylinder({p.x, p.y - 0.5f, p.z}, {p.x, p.y + 9.0f, p.z}, 0.16f, 0.12f, 6, Rgb(96, 76, 58), false, true);
                Vector3 a = Vector3Add(p, Vector3Scale(side, -1.3f)), b = Vector3Add(p, Vector3Scale(side, 1.3f));
                mb.Cylinder({a.x, p.y + 8.4f, a.z}, {b.x, p.y + 8.4f, b.z}, 0.08f, 0.08f, 4, Rgb(90, 70, 54), true, true);
                for (float o : {-1.1f, 0.0f, 1.1f}) {
                    Vector3 q = Vector3Add(p, Vector3Scale(side, o));
                    mb.Cylinder({q.x, p.y + 8.45f, q.z}, {q.x, p.y + 8.75f, q.z}, 0.05f, 0.04f, 5, Rgb(220, 222, 214), false, true);
                }
                AddObstacle(p.x, p.z, 0.25f, 9.0f, ObsKind::Wood);
                if (k + 1 < poles.size() && meshes) {
                    Vector3 p2 = poles[k + 1];
                    for (float o : {-1.1f, 0.0f, 1.1f}) {
                        Vector3 q0 = Vector3Add(p, Vector3Scale(side, o)), q1 = Vector3Add(p2, Vector3Scale(side, o));
                        q0.y = p.y + 8.72f;
                        q1.y = p2.y + 8.72f;
                        const int segs = 8;
                        for (int g = 0; g < segs; ++g) {
                            float t0 = (float)g / segs, t1 = (float)(g + 1) / segs;
                            Vector3 w0 = Vector3Lerp(q0, q1, t0), w1 = Vector3Lerp(q0, q1, t1);
                            w0.y -= 1.3f * 4.0f * t0 * (1.0f - t0);  // sag
                            w1.y -= 1.3f * 4.0f * t1 * (1.0f - t1);
                            props[region(w0.x, w0.z)].Cylinder(w0, w1, 0.025f, 0.025f, 3, Rgb(28, 28, 30), false, false);
                        }
                    }
                }
            }
        }
    }

    // --- marshal posts: a hut, a numbered board, an extinguisher and a marshal with a yellow flag
    {
        int posts = std::max(3, n / 260);
        for (int k = 0; k < posts; ++k) {
            int i = (n * (k + 1)) / (posts + 1) + 7;
            if (busy[((i % n) + n) % n]) i += 25;
            const TrackSample& s = Sample(i);
            float side = (k & 1) ? 1.0f : -1.0f;
            Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + 6.5f)));
            if (roadD(p.x, p.z) < rhw + 4.0f || NearShortcut(p.x, p.z, 4.0f) || Blocked(p.x, p.z, 2.0f)) continue;
            p.y = Height(p.x, p.z);
            float yaw = yawAt(i);
            Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(p.x, p.y, p.z));
            MeshBuilder& mb = props[region(p.x, p.z)];
            mb.Box({side * 1.2f, 1.1f, 0}, {0.6f, 1.1f, 0.6f}, Rgb(236, 236, 230), &xf);      // hut
            mb.Box({side * 1.2f, 2.25f, 0}, {0.75f, 0.06f, 0.75f}, Rgb(30, 110, 60), &xf);
            mb.Box({side * 1.2f, 1.4f, side * 0.0f - 0.61f}, {0.3f, 0.25f, 0.01f}, Rgb(30, 110, 60), &xf);
            mb.Box({-side * 0.2f, 1.0f, 0}, {0.05f, 1.0f, 0.05f}, Rgb(60, 60, 60), &xf);      // board on a pole
            mb.Box({-side * 0.2f, 2.0f, 0}, {0.04f, 0.32f, 0.42f}, Rgb(250, 250, 250), &xf);
            for (int b = 0; b < k % 4 + 1; ++b)
                mb.Box({-side * 0.2f - side * 0.03f, 2.0f, -0.25f + b * 0.16f}, {0.012f, 0.22f, 0.045f}, Rgb(20, 110, 50), &xf);
            Vector3 ex = Vector3Transform({side * 0.5f, 0, 0.8f}, xf);
            mb.Cylinder(ex, Vector3Add(ex, {0, 0.6f, 0}), 0.11f, 0.11f, 8, Rgb(200, 20, 20), false, true);
            AddObstacle(p.x, p.z, 1.2f, 2.3f, ObsKind::Wood);
            World::Person m;
            m.pos = Vector3Transform({0, 0, 1.6f}, xf);
            m.pos.y = Height(m.pos.x, m.pos.z);
            m.yaw = yaw + side * kPi * 0.5f;
            m.scale = 1.0f;
            m.jacket = Rgb(250, 120, 20);
            m.skin = Rgb(220, 180, 150);
            m.hasFlag = true;
            m.flag = Rgb(250, 220, 30);
            m.camera = false;
            m.away = FlatNorm(Vector3Scale(s.right, side));
            people.push_back(m);
            spectators.push_back(m.pos);
        }
    }
}

void World::BuildScenery(Rng& rng, bool meshes) {
    const Theme& t = *theme;
    obsN = (int)(size / obsCell) + 1;
    obsGrid.assign(obsN * obsN, {});
    obstacles.clear();
    spectators.clear();
    people.clear();
    keepOut.clear();

    const int regionsPerSide = 8;
    const float regionSize = size / regionsPerSide;
    std::vector<MeshBuilder> foliage(regionsPerSide * regionsPerSide), props(regionsPerSide * regionsPerSide);
    std::vector<MeshBuilder> glow(regionsPerSide * regionsPerSide), water(regionsPerSide * regionsPerSide);
    auto region = [&](float x, float z) {
        int rx = Clampf((x + half) / regionSize, 0, regionsPerSide - 1);
        int rz = Clampf((z + half) / regionSize, 0, regionsPerSide - 1);
        return rz * regionsPerSide + rx;
    };
    auto roadD = [&](float x, float z) { return GridSample(roadDist, x, z); };
    float rhw = roadHalfWidth;
    if ((int)busy.size() != (int)track.size()) busy.assign(track.size(), 0);
    if (t.roadStyle > 0) {
        Rng sr(seed * 3u + 11u);
        glassOut = &water;
        if (t.roadStyle == 1) BuildCity(meshes, props, foliage, glow, water, region);
        BuildTarmacScenery(sr, meshes, props, foliage, glow, region);
        glassOut = nullptr;
        if (meshes) FlushChunks(props, foliage, glow, water);
        return;
    }
    {
        // tunnel, bridge, farms, walls, power lines and marshal posts first, so trees and rocks keep clear of them
        Rng sr(seed * 3u + 11u);
        BuildStructures(sr, meshes, props, foliage, glow, water, region);
    }
    if (design) {
        // the designed villages and landmarks, then the lakes and rivers
        Rng pr(seed * 13u + 5u);
        BuildDesignPlaces(pr, meshes, props, foliage, glow, region);
        if (meshes) BuildWaterMeshes(water, region);
    }

    // --- Trees / cacti / bushes
    int attempts = (int)(70000 * t.treeDensity);
    // the forest's memory budget: the attempts are scattered at random, so stopping early thins it evenly
    const int treeBudget = 16000;
    int treesPlaced = 0;
    for (int a = 0; a < attempts; ++a) {
        if (design && treesPlaced >= treeBudget) break;
        float x = rng.Range(-half + 30, half - 30), z = rng.Range(-half + 30, half - 30);
        float cd = CoarseTrackDist(x, z);
        if (cd > 280.0f) continue;
        float rd = roadD(x, z);
        if (rd < rhw + 4.5f + rng.F() * 3.0f) continue;
        float dens = Fbm(x * 0.008f, z * 0.008f, seed + 55, 3);
        if (design) {
            if (rng.F() > TreeDensityAt(x, z) * (0.8f + 0.5f * dens)) continue;
        } else if (dens < -0.12f + rng.F() * 0.35f) {
            continue;
        }
        Vector3 nn = Normal(x, z);
        if (nn.y < 0.78f) continue;
        if (Blocked(x, z, 2.5f)) continue;
        float y = Height(x, z);
        MeshBuilder& mb = foliage[region(x, z)];
        float kindRoll = rng.F();
        if (!t.desert && kindRoll < 0.12f) {
            // low bush: a few leafy clumps (no collision, the car pushes through)
            int clumps = 2 + (int)(kindRoll * 20.0f) % 2;
            for (int k = 0; k < clumps; ++k) {
                Color c = ColorScale(ColorMix(t.leafA, t.leafB, rng.F()), rng.Range(0.9f, 1.25f));
                if (t.snowyTrees) c = ColorMix(c, Rgb(236, 240, 248), 0.55f);
                float r = rng.Range(0.45f, 1.0f);
                mb.LeafCrown({x + rng.Range(-0.6f, 0.6f), y + r * 0.45f, z + rng.Range(-0.6f, 0.6f)}, {r * 1.2f, r * 0.8f, r * 1.2f}, 5, rng, c);
            }
            continue;
        }
        if (!t.desert && kindRoll < 0.175f) {
            // dead pine: grey snag with broken branch stubs
            float h = rng.Range(6.0f, 12.0f);
            Color bark = t.snowyTrees ? Rgb(108, 100, 94) : Rgb(126, 118, 106);
            mb.Cylinder({x, y - 0.3f, z}, {x, y + h, z}, 0.22f, 0.05f, 6, bark, false, false);
            int stubs = rng.Int(4, 8);
            for (int k = 0; k < stubs; ++k) {
                float a = rng.Range(0.0f, kTwoPi), by = y + h * rng.Range(0.3f, 0.9f), l = rng.Range(0.4f, 1.4f) * (1.2f - (by - y) / h);
                Vector3 p0{x, by, z}, p1{x + std::cos(a) * l, by - l * 0.35f, z + std::sin(a) * l};
                mb.Cylinder(p0, p1, 0.06f, 0.015f, 4, ColorScale(bark, 0.9f), false, false);
            }
            AddObstacle(x, z, 0.3f, h);
            ++treesPlaced;
            // its fallen neighbour: a scanned trunk lying in the undergrowth, now and then a cut stump
            if (meshes) {
                float hv = HashF((int)(x * 5.0f), (int)(z * 5.0f), seed + 311u);
                float ang = hv * 57.0f;
                Vector3 lp{x + std::cos(ang) * 2.6f, 0, z + std::sin(ang) * 2.6f};
                lp.y = Height(lp.x, lp.z);
                if (roadD(lp.x, lp.z) > rhw + 4.0f) {
                    Color wood = t.snowyTrees ? Rgb(120, 110, 100) : ColorScale(t.trunk, 0.95f);
                    if (hv < 0.55f) AddScan(mb, ScanId::Log, lp, ang, 3.2f + hv * 2.5f, wood, 0.45f, 0.08f);
                    else AddScan(mb, ScanId::Stump, lp, ang, 0.9f + hv * 0.5f, wood, 0.5f, 0.05f);
                }
            }
            continue;
        }
        if (t.desert) {
            if (rng.Chance(0.3f)) {
                float h = rng.Range(2.2f, 4.8f);
                Color c = ColorScale(t.trunk, rng.Range(0.85f, 1.1f));
                mb.Cylinder({x, y - 0.3f, z}, {x, y + h, z}, 0.28f, 0.22f, 7, c, false, true);
                int arms = rng.Int(0, 2);
                for (int k = 0; k < arms; ++k) {
                    float ang = rng.Range(0, kTwoPi);
                    float ah = h * rng.Range(0.35f, 0.6f);
                    Vector3 dir{std::cos(ang), 0, std::sin(ang)};
                    Vector3 p0{x, y + ah, z};
                    Vector3 p1 = Vector3Add(p0, Vector3Scale(dir, 0.8f));
                    mb.Cylinder(p0, p1, 0.16f, 0.16f, 6, c, false, false);
                    mb.Cylinder(p1, Vector3Add(p1, {0, h * 0.35f, 0}), 0.16f, 0.13f, 6, c, true, true);
                }
                AddObstacle(x, z, 0.35f, h);
                ++treesPlaced;
            } else {
                Color c = ColorMix(t.leafA, t.leafB, rng.F());
                float s = rng.Range(0.6f, 1.4f);
                mb.LeafCrown({x, y + s * 0.3f, z}, {s * 1.3f, s * 0.8f, s * 1.3f}, 5, rng, c, 0.6f);
            }
            continue;
        }
        const MapZone* tz = design ? ZoneAt(x, z) : nullptr;
        bool birch = !t.snowyTrees && rng.Chance(tz && tz->kind == ZoneKind::Birch ? 0.75f : 0.13f);
        float h = rng.Range(7.0f, 15.0f);
        if (birch) {
            h *= 0.8f;
            mb.Cylinder({x, y - 0.3f, z}, {x, y + h * 0.75f, z}, 0.2f, 0.14f, 6, Rgb(214, 210, 198), false, false);
            for (int k = 0; k < 5; ++k) {  // dark bark marks
                float a = rng.Range(0.0f, kTwoPi), by = y + h * rng.Range(0.05f, 0.65f);
                mb.Box({x + std::cos(a) * 0.17f, by, z + std::sin(a) * 0.17f}, {0.06f, 0.025f, 0.06f}, Rgb(40, 38, 34));
            }
            // birch crown: a few overlapping darker clumps rather than one bright blob
            for (int k = 0; k < 4; ++k) {
                Color c = ColorScale(ColorMix(Rgb(62, 92, 40), Rgb(90, 112, 46), rng.F()), rng.Range(0.75f, 1.0f));
                Vector3 o{rng.Range(-0.18f, 0.18f) * h, rng.Range(0.55f, 0.85f) * h, rng.Range(-0.18f, 0.18f) * h};
                float r = h * rng.Range(0.13f, 0.2f);
                mb.LeafCrown({x + o.x, y + o.y, z + o.z}, {r, r * 1.2f, r}, 11, rng, c);
            }
        } else {
            h = BuildConifer(mb, x, y, z, h, t, rng);
        }
        AddObstacle(x, z, 0.42f, h);
        ++treesPlaced;
    }

    // --- Rocks
    int rockCount = t.desert ? 3500 : 1600;
#if defined(DUSTLINE_LIGHT)
    const int kMaxScans = 140;
#else
    const int kMaxScans = 520;
#endif
    int scanCount = 0;
    for (int a = 0; a < rockCount; ++a) {
        float x = rng.Range(-half + 30, half - 30), z = rng.Range(-half + 30, half - 30);
        if (CoarseTrackDist(x, z) > 240.0f) continue;
        float rd = roadD(x, z);
        if (rd < rhw + 2.5f) continue;
        if (design && WaterAt(x, z) > -1e8f) continue;
        float r = rng.Range(0.4f, t.desert ? 3.6f : 2.4f);
        if (rd < rhw + 6.0f) r = std::min(r, 0.9f);
        if (Blocked(x, z, r)) continue;
        float y = Height(x, z);
        Color c = ColorScale(t.rock, rng.Range(0.8f, 1.15f));
        if (t.snowyTrees) c = ColorMix(c, Rgb(240, 242, 248), rng.Range(0.0f, 0.4f));
        // rocks within sight of the road are photo-scanned boulders and stones; the rest stay simple
        // (decided by position, so the random stream, and with it every obstacle, is the same either way)
        bool scanned = meshes && rd < 70.0f && scanCount < kMaxScans && HashF((int)(x * 7.0f), (int)(z * 7.0f), seed + 301u) < 0.85f;
        if (scanned) {
            MeshBuilder scratch;
            scratch.Blob({x, y + r * 0.15f, z}, {r, r * rng.Range(0.5f, 0.9f), r * rng.Range(0.8f, 1.2f)}, 0.3f, rng, c);
            float hv = HashF((int)(x * 3.0f), (int)(z * 3.0f), seed + 302u);
            ScanId id = r < 0.75f ? (hv < 0.5f ? ScanId::RockA : ScanId::RockB) : (t.desert && hv < 0.6f ? ScanId::DesertBoulder : ScanId::Boulder);
            float size = r * (id == ScanId::RockA || id == ScanId::RockB ? 2.2f : 2.0f);
            if (AddScan(foliage[region(x, z)], id, {x, y, z}, hv * 40.0f, size, c, 0.3f, r * 0.12f, 0.75f + 0.5f * HashF((int)x, (int)z, seed + 303u)))
                ++scanCount;
            else
                foliage[region(x, z)].Append(scratch);
        } else {
            foliage[region(x, z)].Blob({x, y + r * 0.15f, z}, {r, r * rng.Range(0.5f, 0.9f), r * rng.Range(0.8f, 1.2f)}, 0.3f, rng, c);
        }
        if (r > 0.8f) AddObstacle(x, z, r * 0.85f, r * 0.7f, ObsKind::Rock);
    }

    int n = (int)track.size();
    // --- Rock outcrops with scree fans spilling down the steeper slopes
    {
        Rng sr(seed * 17u + 1u);
#if defined(DUSTLINE_LIGHT)
        const int tries = 1600;
#else
        const int tries = 3200;
#endif
        for (int a = 0; a < tries; ++a) {
            float x = sr.Range(-half + 30, half - 30), z = sr.Range(-half + 30, half - 30);
            if (CoarseTrackDist(x, z) > 250.0f) continue;
            Vector3 nn = Normal(x, z);
            if (nn.y > 0.88f || nn.y < 0.45f) continue;
            if (roadD(x, z) < rhw + 4.0f || NearShortcut(x, z, 4.0f) || Blocked(x, z, 2.5f)) continue;
            float y = Height(x, z);
            MeshBuilder& mb = foliage[region(x, z)];
            Color c = ColorScale(t.desert ? ColorMix(t.rock, t.peak, 0.4f) : t.rock, sr.Range(0.8f, 1.1f));
            if (t.snowyTrees) c = ColorMix(c, Rgb(236, 240, 248), sr.Range(0.0f, 0.3f));
            float r = sr.Range(0.9f, 2.4f);
            mb.Blob({x, y + r * 0.2f, z}, {r, r * sr.Range(0.6f, 1.0f), r * sr.Range(0.8f, 1.3f)}, 0.35f, sr, c);
            AddObstacle(x, z, r * 0.85f, r * 0.8f, ObsKind::Rock);
            Vector3 down = FlatNorm({nn.x, 0, nn.z});
            Vector3 across{-down.z, 0, down.x};
            int stones = sr.Int(5, 11);
            for (int k = 0; k < stones; ++k) {
                float along = sr.Range(r, r + 7.0f), spread = sr.Range(-0.5f, 0.5f) * along * 0.6f;
                float sx = x + down.x * along + across.x * spread, sz = z + down.z * along + across.z * spread;
                if (roadD(sx, sz) < rhw + 1.5f) continue;
                float sz2 = sr.Range(0.12f, 0.42f);
                Color sc = ColorScale(c, sr.Range(0.8f, 1.15f));
                mb.Blob({sx, Height(sx, sz) + sz2 * 0.25f, sz}, {sz2, sz2 * 0.6f, sz2 * sr.Range(0.8f, 1.3f)}, 0.3f, sr, sc);
            }
        }
    }
    // --- Fallen logs lying in the forest
    if (!t.desert) {
        Rng lr(seed * 19u + 4u);
        for (int a = 0; a < 140; ++a) {
            int i = lr.Int(0, n - 1);
            float lat = (lr.Chance(0.5f) ? 1.0f : -1.0f) * (rhw + lr.Range(6.0f, 26.0f));
            Vector3 p = PointAt(i * ds, lat);
            if (roadD(p.x, p.z) < rhw + 4.5f || NearShortcut(p.x, p.z, 5.0f) || Blocked(p.x, p.z, 3.5f)) continue;
            if (Normal(p.x, p.z).y < 0.9f) continue;
            float ang = lr.Range(0.0f, kTwoPi), len = lr.Range(2.5f, 6.5f), r = lr.Range(0.16f, 0.32f);
            Vector3 d{std::cos(ang), 0, std::sin(ang)};
            Vector3 a0 = Vector3Subtract(p, Vector3Scale(d, len * 0.5f)), a1 = Vector3Add(p, Vector3Scale(d, len * 0.5f));
            a0.y = Height(a0.x, a0.z) + r * 0.8f;
            a1.y = Height(a1.x, a1.z) + r * 0.8f;
            if (roadD(a0.x, a0.z) < rhw + 3.0f || roadD(a1.x, a1.z) < rhw + 3.0f) continue;
            MeshBuilder& mb = foliage[region(p.x, p.z)];
            Color bark = ColorScale(t.trunk, lr.Range(0.7f, 1.0f));
            if (lr.Chance(0.4f)) bark = ColorMix(bark, Rgb(70, 100, 46), 0.3f);  // mossy
            mb.Cylinder(a0, a1, r, r * 0.9f, 7, bark, false, false);
            Color cut = Rgb(196, 160, 112);
            mb.Cylinder(Vector3Subtract(a0, Vector3Scale(d, 0.01f)), a0, r * 0.95f, r * 0.95f, 7, cut, true, false);
            mb.Cylinder(a1, Vector3Add(a1, Vector3Scale(d, 0.01f)), r * 0.85f, r * 0.85f, 7, cut, false, true);
            if (t.snowyTrees) mb.Cylinder(Vector3Add(a0, {0, r * 0.7f, 0}), Vector3Add(a1, {0, r * 0.7f, 0}), r * 0.5f, r * 0.45f, 5, Rgb(236, 240, 248), false, false);
            for (float f = -0.4f; f <= 0.41f; f += 0.4f) {
                Vector3 q = Vector3Add(p, Vector3Scale(d, len * f));
                AddObstacle(q.x, q.z, r + 0.3f, r * 2.0f, ObsKind::Wood);
            }
        }
    }
    // --- Distant forest from the end of the detailed woods out towards the horizon: impostors (flat pictures of
    // real trees, see Renderer::BakeImpostors) on crossed cards
    if (meshes && !t.desert) {
        Rng fr(seed * 23u + 9u);
        const bool impostors = true;
#if defined(DUSTLINE_LIGHT)
        const int tries = (int)(9000 * t.treeDensity);
        const int segs = 4;
#else
        const int tries = (int)(26000 * t.treeDensity);
        const int segs = 5;
#endif
        for (int a = 0; a < tries; ++a) {
            float x = fr.Range(-half + 10, half - 10), z = fr.Range(-half + 10, half - 10);
            float cd = CoarseTrackDist(x, z);
            if (cd < 270.0f || cd > 720.0f) continue;
            float dens = Fbm(x * 0.008f, z * 0.008f, seed + 55, 3);
            if (design) {
                if (fr.F() > TreeDensityAt(x, z) * (0.8f + 0.5f * dens)) continue;
            } else if (dens < -0.05f + fr.F() * 0.3f) {
                continue;
            }
            if (Normal(x, z).y < 0.75f) continue;
            float y = Height(x, z);
            if (!t.snowyTrees && y > 105.0f + fr.F() * 15.0f) continue;  // tree line
            float h = fr.Range(8.0f, 16.0f);
            Color leaf = ColorScale(ColorMix(t.leafA, t.leafB, fr.F()), fr.Range(0.7f, 0.95f));
            if (impostors) {
                // an impostor: one of the four conifers rendered into the foliage atlas, on two crossed cards
                if (t.snowyTrees) leaf = ColorMix(leaf, Rgb(236, 240, 248), 0.45f);
                MeshBuilder::Cell cell = MeshBuilder::Impostor(fr.Int(0, 3));
                float a = fr.Range(0.0f, kPi);
                Vector3 c{x, y - 0.4f + h * (MeshBuilder::kImpBottom + MeshBuilder::kImpTop) * 0.5f, z};
                Vector3 v{0, h * (MeshBuilder::kImpTop - MeshBuilder::kImpBottom) * 0.5f, 0};
                for (int k = 0; k < 2; ++k) {
                    float ak = a + k * kPi * 0.5f;
                    Vector3 u{std::cos(ak) * h * MeshBuilder::kImpHalfW, 0, std::sin(ak) * h * MeshBuilder::kImpHalfW};
                    Vector3 n = Vector3Normalize({-std::sin(ak) * 0.6f, 0.8f, std::cos(ak) * 0.6f});
                    foliage[region(x, z)].Card(c, u, v, n, cell, leaf, 0.0f);
                }
                continue;
            }
            Color tip = ColorScale(leaf, 1.15f);
            if (t.snowyTrees) tip = ColorMix(tip, Rgb(236, 240, 248), 0.6f);
            foliage[region(x, z)].Cone({x, y - 0.5f, z}, {x, y + h, z}, h * 0.24f, segs, leaf, tip, false);
        }
    }
    // --- Verge vegetation: grass tufts, ferns and pebbles along both edges of the road. Blade tips carry a
    // vertex alpha below 1, which the shader reads as how far they bend in the wind. Separate random stream so
    // obstacles stay identical with and without meshes.
    if (meshes && t.roadStyle != 1) {
#if defined(DUSTLINE_LIGHT)
        const float step = 2.4f;
#else
        const float step = 1.25f;
#endif
        Rng vr(0x5eedu + (unsigned)n * 31u);
        Color gA = t.grassA, gB = ColorScale(t.grassB, 1.15f);
        if (t.desert) { gA = Rgb(150, 128, 78); gB = Rgb(196, 172, 108); }
        if (t.snowyTrees) { gA = Rgb(96, 104, 86); gB = Rgb(150, 150, 120); }
        float L = length;
        for (float d = 0; d < L; d += step * vr.Range(0.7f, 1.3f)) {
            if (busy[((int)(d / ds) % n + n) % n]) continue;
            for (int side = -1; side <= 1; side += 2) {
                float lat = side * (rhw + 0.7f + vr.Range(0.0f, 4.0f) * vr.F());
                Vector3 p = PointAt(d, lat);
                if (roadD(p.x, p.z) < rhw + 0.45f) continue;
                if (t.snowyTrees && vr.F() < 0.55f) continue;  // mostly buried
                p.y = Height(p.x, p.z);
                MeshBuilder& mb = foliage[region(p.x, p.z)];
                float kind = vr.F();
                // dust thrown up by passing cars settles on the plants nearest a dry gravel road
                float dustK = (t.rain > 0 || t.snowyTrees || t.roadStyle > 0) ? 0.0f
                              : 0.6f * std::exp(-std::max(0.0f, std::fabs(lat) - rhw - 0.5f) / 2.2f);
                auto dusty = [&](Color c) { return ColorMix(c, ColorMix(t.dust, c, 0.25f), dustK); };
                if (kind < 0.72f) {
                    // a clump of long roadside grass on two crossed cards
                    float w = vr.Range(0.32f, 0.55f), h = (t.desert ? 0.36f : 0.46f) * vr.Range(0.7f, 1.35f), a0 = vr.Range(0.0f, kPi);
                    Color ct = dusty(ColorScale(ColorMix(gA, gB, vr.F()), 1.25f)), cb = dusty(ColorScale(gA, 0.75f));
                    MeshBuilder::Cell cell = MeshBuilder::Turf(t.desert || t.snowyTrees ? 3 : vr.Int(1, 3));
                    for (int q = 0; q < 2; ++q) {
                        float a = a0 + q * 1.5708f;
                        Vector3 u{std::cos(a) * w, 0, std::sin(a) * w};
                        mb.Card(Vector3Add(p, {0, h * 0.5f - 0.03f, 0}), u, {0, h * 0.5f, 0}, {0, 1, 0}, {0, 1, 0}, cell, cb, ct, 0.8f);
                    }
                } else if (kind < 0.88f && !t.desert && !t.snowyTrees) {
                    // fern: fronds rise and droop at the tip
                    int fronds = 6 + vr.Int(0, 3);
                    float size = vr.Range(0.6f, 1.05f);
                    Color fc = ColorScale(ColorMix(gA, Rgb(70, 120, 40), 0.5f), vr.Range(0.85f, 1.1f));
                    for (int f = 0; f < fronds; ++f) {
                        float ang = (f + vr.F() * 0.5f) / fronds * kTwoPi;
                        Vector3 dir{std::cos(ang), 0, std::sin(ang)};
                        Vector3 sideV{-dir.z, 0, dir.x};
                        // one feathery frond card (the fir-branch half of the foliage atlas), arching up and out
                        float rise = vr.Range(0.25f, 0.5f);
                        Vector3 tip = Vector3Add(p, {dir.x * size, size * rise, dir.z * size});
                        Vector3 mid = Vector3Scale(Vector3Add(p, tip), 0.5f);
                        mid.y += size * 0.08f;
                        Vector3 v = Vector3Scale(Vector3Subtract(tip, p), 0.5f);
                        float tilt = vr.Range(0.2f, 0.6f);
                        Vector3 w = Vector3Normalize(Vector3Add(Vector3Scale(sideV, std::cos(tilt)), {0, std::sin(tilt), 0}));
                        Vector3 u = Vector3Scale(w, size * 0.26f);
                        Vector3 nrm = Vector3Normalize(Vector3Add({0, 1, 0}, Vector3Scale(dir, 0.4f)));
                        mb.Card(mid, u, v, nrm, MeshBuilder::kFern, dusty(ColorScale(fc, 1.15f)), 0.5f);
                    }
                } else {
                    // a few loose stones
                    int stones = 2 + vr.Int(0, 3);
                    for (int k = 0; k < stones; ++k) {
                        float r = vr.Range(0.07f, 0.2f);
                        Vector3 q = Vector3Add(p, {vr.Range(-0.5f, 0.5f), r * 0.3f, vr.Range(-0.5f, 0.5f)});
                        Color c = ColorScale(t.rock, vr.Range(0.75f, 1.15f));
                        if (t.snowyTrees) c = ColorMix(c, Rgb(235, 238, 244), 0.5f);
                        mb.Blob(q, {r, r * 0.6f, r * vr.Range(0.8f, 1.3f)}, 0.3f, vr, c);
                    }
                }
            }
        }
    }
    // --- Marker poles every ~24 m, alternating sides
    for (int i = 6; i < n; i += 12) {
        if (busy[i] || t.roadStyle == 1) continue;
        const TrackSample& s = track[i];
        float side = ((i / 12) & 1) ? 1.0f : -1.0f;
        Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + 1.4f)));
        p.y = Height(p.x, p.z);
        MeshBuilder& mb = props[region(p.x, p.z)];
        if (t.snowyTrees) {
            mb.Box({p.x, p.y + 1.1f, p.z}, {0.05f, 1.1f, 0.05f}, Rgb(240, 110, 30));
        } else {
            mb.Box({p.x, p.y + 0.5f, p.z}, {0.07f, 0.5f, 0.07f}, Rgb(236, 236, 230));
            mb.Box({p.x, p.y + 1.1f, p.z}, {0.075f, 0.1f, 0.075f}, Rgb(30, 30, 30));
        }
    }

    // --- Corner boards, hay bales and spectators
    Color jackets[] = {Rgb(220, 40, 40), Rgb(40, 90, 210), Rgb(250, 200, 30), Rgb(30, 150, 70), Rgb(240, 120, 20),
                       Rgb(230, 230, 230), Rgb(40, 40, 46), Rgb(150, 40, 160)};
    Color skins[] = {Rgb(236, 196, 160), Rgb(200, 150, 110), Rgb(150, 100, 70), Rgb(96, 64, 44)};
    for (const PaceNote& pn : notes) {
        if (pn.crest) {
            if (!rng.Chance(0.5f)) continue;
        } else if (pn.severity > 3) {
            continue;
        }
        float apexDist = pn.dist + pn.length * 0.5f;
        if (busy[((int)(apexDist / ds) % n + n) % n]) continue;
        Vector3 tan = TangentAt(apexDist);
        float yaw = std::atan2(tan.x, tan.z);
        if (!pn.crest) {
            // chevron board on the outside of the corner
            float lat = (pn.dir > 0 ? -1.0f : 1.0f) * (rhw + 2.8f);
            Vector3 p = PointAt(apexDist, lat);
            p.y = Height(p.x, p.z);
            MeshBuilder& mb = props[region(p.x, p.z)];
            Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(p.x, p.y, p.z));
            for (int k = -2; k <= 2; ++k)
                mb.Box({k * 0.32f, 1.15f, 0}, {0.16f, 0.32f, 0.05f}, (k & 1) ? Rgb(24, 24, 24) : Rgb(250, 200, 30), &xf);
            mb.Box({-0.7f, 0.5f, 0.0f}, {0.05f, 0.5f, 0.05f}, Rgb(60, 60, 60), &xf);
            mb.Box({0.7f, 0.5f, 0.0f}, {0.05f, 0.5f, 0.05f}, Rgb(60, 60, 60), &xf);
            AddObstacle(p.x, p.z, 0.8f, 1.5f, ObsKind::Wood);
            if (pn.severity <= 1) {
                // hay bales protecting the outside of hairpins
                for (int k = -3; k <= 3; ++k) {
                    Vector3 q = PointAt(apexDist + k * 3.0f, lat * 0.92f);
                    q.y = Height(q.x, q.z);
                    Matrix bx = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(q.x, q.y, q.z));
                    props[region(q.x, q.z)].Box({0, 0.45f, 0}, {0.6f, 0.45f, 1.2f}, Rgb(206, 180, 96), &bx);
                    AddObstacle(q.x, q.z, 0.9f, 0.9f, ObsKind::Hay);
                }
            }
        }
        if (!rng.Chance(0.75f)) continue;
        float side = pn.crest ? (rng.Chance(0.5f) ? 1.0f : -1.0f) : (pn.dir < 0 ? -1.0f : 1.0f);
        Vector3 c = PointAt(apexDist, side * (rhw + rng.Range(8.0f, 12.0f)));
        spectators.push_back(c);
        {
            // barrier line between the crowd and the road
            float lat = side * (rhw + 6.0f);
            for (int k = -2; k <= 2; ++k) {
                float dd = apexDist + k * 2.25f;
                Vector3 q = PointAt(dd, lat);
                q.y = Height(q.x, q.z);
                Vector3 tq = TangentAt(dd);
                Matrix bx = MatrixMultiply(MatrixRotateY(std::atan2(tq.x, tq.z)), MatrixTranslate(q.x, q.y, q.z));
                CrowdBarrier(props[region(q.x, q.z)], bx);
            }
        }
        int nPeople = rng.Int(6, 16);
        for (int k = 0; k < nPeople; ++k) {
            float px = c.x + rng.Range(-5.0f, 5.0f), pz = c.z + rng.Range(-5.0f, 5.0f);
            if (roadD(px, pz) < rhw + 6.0f) continue;
            float py = Height(px, pz);
            Vector3 toRoad = Vector3Subtract(PointAt(apexDist, 0), Vector3{px, py, pz});
            float fy = std::atan2(toRoad.x, toRoad.z) + rng.Range(-0.4f, 0.4f);
            // people are animated and drawn each frame by Crowd (they react to passing cars)
            World::Person pe;
            pe.pos = {px, py, pz};
            pe.yaw = fy;
            pe.scale = rng.Range(0.92f, 1.08f);
            pe.jacket = jackets[rng.Int(0, 7)];
            pe.skin = skins[rng.Int(0, 3)];
            pe.hasFlag = rng.Chance(0.15f);
            pe.flag = jackets[rng.Int(0, 7)];
            pe.camera = rng.Chance(0.25f);
            pe.away = FlatNorm(Vector3Negate(toRoad));
            people.push_back(pe);
            AddObstacle(px, pz, 0.35f, 1.8f, ObsKind::Metal);
        }
    }

    // --- Shortcut entrances: a pair of striped posts and an arrow board on the inside of the bend
    if (meshes) {
        for (const Shortcut& sc : shortcuts) {
            Vector3 dir = FlatNorm(Vector3Subtract(sc.b, sc.a));
            float yaw = std::atan2(dir.x, dir.z);
            Vector3 p = Vector3Add(sc.a, Vector3Scale(dir, 12.0f));
            p.y = Height(p.x, p.z);
            Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(p.x, p.y, p.z));
            MeshBuilder& mb = props[region(p.x, p.z)];
            for (int sd = -1; sd <= 1; sd += 2) {
                float x = sd * (kShortcutHalfWidth + 1.3f);
                for (int k = 0; k < 4; ++k)
                    mb.Box({x, 0.25f + k * 0.5f, 0}, {0.09f, 0.25f, 0.09f}, (k & 1) ? Rgb(240, 240, 240) : Rgb(240, 120, 20), &xf);
                Vector3 w = Vector3Transform({x, 0, 0}, xf);
                AddObstacle(w.x, w.z, 0.15f, 2.0f, ObsKind::Wood);
            }
            Vector3 bp = Vector3Transform({kShortcutHalfWidth + 2.6f, 0, -10.0f}, xf);
            Matrix bx = MatrixMultiply(MatrixRotateY(yaw + kPi * 0.5f), MatrixTranslate(bp.x, Height(bp.x, bp.z), bp.z));
            mb.Box({0, 0.8f, 0}, {0.06f, 0.8f, 0.06f}, Rgb(60, 50, 40), &bx);
            mb.Box({0, 1.7f, 0}, {0.9f, 0.32f, 0.04f}, Rgb(250, 210, 40), &bx);
            for (int k = 0; k < 3; ++k)  // chevrons
                mb.Box({-0.5f + k * 0.45f, 1.7f, 0.05f}, {0.12f, 0.22f, 0.01f}, Rgb(20, 20, 20), &bx);
        }
    }

    // --- Start / finish gantry
    {
        const TrackSample& s = track[0];
        float yaw = std::atan2(s.tan.x, s.tan.z);
        Vector3 p = s.pos;
        Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(p.x, p.y, p.z));
        MeshBuilder& mb = props[region(p.x, p.z)];
        float w = rhw + 1.8f;
        mb.Box({w, 3.2f, 0}, {0.3f, 3.4f, 0.3f}, Rgb(40, 40, 44), &xf);
        mb.Box({-w, 3.2f, 0}, {0.3f, 3.4f, 0.3f}, Rgb(40, 40, 44), &xf);
        mb.Box({0, 6.4f, 0}, {w + 0.3f, 0.7f, 0.25f}, Rgb(200, 30, 30), &xf);
        int squares = 16;
        for (int k = 0; k < squares; ++k) {
            float x0 = -w + (2 * w) * (k + 0.5f) / squares;
            for (int r = 0; r < 2; ++r) {
                Color c = ((k + r) & 1) ? Rgb(20, 20, 20) : Rgb(240, 240, 240);
                mb.Box({x0, 6.25f + r * 0.32f, -0.27f}, {w / squares, 0.16f, 0.02f}, c, &xf);
                mb.Box({x0, 6.25f + r * 0.32f, 0.27f}, {w / squares, 0.16f, 0.02f}, c, &xf);
            }
        }
        Vector3 pl = Vector3Add(p, Vector3Scale(s.right, w)), pr = Vector3Subtract(p, Vector3Scale(s.right, w));
        AddObstacle(pl.x, pl.z, 0.45f, 7.0f, ObsKind::Metal);
        AddObstacle(pr.x, pr.z, 0.45f, 7.0f, ObsKind::Metal);
        // feather flags and crowd barriers lining the start straight
        static const Color flagSets[4][3] = {{Rgb(20, 20, 20), Rgb(220, 30, 30), Rgb(250, 200, 20)},
                                             {Rgb(240, 240, 240), Rgb(30, 70, 190), Rgb(240, 240, 240)},
                                             {Rgb(250, 120, 20), Rgb(250, 250, 250), Rgb(30, 150, 70)},
                                             {Rgb(30, 60, 160), Rgb(250, 220, 30), Rgb(30, 60, 160)}};
        int set = rng.Int(0, 3);
        for (int k = -3; k <= 12; ++k) {
            for (int sd = -1; sd <= 1; sd += 2) {
                float dd = k * 9.0f + 4.5f;
                Vector3 q = PointAt(dd, sd * (rhw + 5.2f));
                q.y = Height(q.x, q.z);
                Vector3 tq = TangentAt(dd);
                FeatherFlag(props[region(q.x, q.z)], q, std::atan2(tq.x, tq.z) + kPi, flagSets[(set + (k & 1)) % 4]);
                AddObstacle(q.x, q.z, 0.2f, 3.5f, ObsKind::Wood);
            }
        }
        for (int k = -18; k <= 30; ++k) {
            for (int sd = -1; sd <= 1; sd += 2) {
                float dd = k * 2.25f;
                Vector3 q = PointAt(dd, sd * (rhw + 6.6f));
                q.y = Height(q.x, q.z);
                Vector3 tq = TangentAt(dd);
                Matrix bx = MatrixMultiply(MatrixRotateY(std::atan2(tq.x, tq.z)), MatrixTranslate(q.x, q.y, q.z));
                CrowdBarrier(props[region(q.x, q.z)], bx);
            }
        }
        // advertising boards along the start straight
        Color boards[] = {Rgb(220, 30, 40), Rgb(250, 250, 250), Rgb(20, 70, 170), Rgb(250, 190, 20)};
        for (int k = -10; k <= 14; ++k) {
            if (k == 0) continue;
            for (int sd = -1; sd <= 1; sd += 2) {
                Vector3 q = PointAt(k * 4.0f, sd * (rhw + 3.2f));
                q.y = Height(q.x, q.z);
                Vector3 tq = TangentAt(k * 4.0f);
                Matrix bx = MatrixMultiply(MatrixRotateY(std::atan2(tq.x, tq.z)), MatrixTranslate(q.x, q.y, q.z));
                // a framed banner on two legs: printed face with a darker lower band and two logo blocks
                MeshBuilder& bm = props[region(q.x, q.z)];
                int v = (k + 20) % 4;
                Color face = boards[v], accent = boards[(v + 2) % 4];
                float fx = sd * 0.045f;  // the side that faces the road
                bm.Box({0, 0.55f, 0}, {0.035f, 0.42f, 1.92f}, Rgb(46, 48, 52), &bx);                   // frame / back
                bm.Box({fx * 0.5f, 0.6f, 0}, {0.03f, 0.32f, 1.85f}, face, &bx);                        // printed face
                bm.Box({fx * 0.8f, 0.33f, 0}, {0.02f, 0.06f, 1.85f}, ColorScale(face, 0.62f), &bx);    // lower band
                bm.Box({fx, 0.66f, -0.55f}, {0.012f, 0.14f, 0.85f}, v == 1 ? Rgb(28, 30, 34) : Rgb(246, 246, 242), &bx);
                bm.Box({fx, 0.66f, 1.05f}, {0.012f, 0.17f, 0.42f}, accent, &bx);
                for (int lg = -1; lg <= 1; lg += 2) bm.Box({0, 0.08f, lg * 1.6f}, {0.03f, 0.1f, 0.03f}, Rgb(60, 62, 66), &bx);
            }
        }
    }

    // --- Snow banks ploughed up along both edges of the alpine stages
    if (meshes && t.snowyTrees) {
        const float prof[5] = {0.95f, 1.5f, 2.3f, 3.1f, 4.0f};  // lateral offsets beyond the road half width
        for (int side = -1; side <= 1; side += 2) {
            for (int i = 0; i < n; ++i) {
                float d0 = i * ds;
                if (busy[i] || busy[(i + 1) % n] || d0 < 60.0f || d0 > length - 40.0f) continue;
                Vector3 pts[2][5], nrm[2][5];
                bool ok = true;
                for (int e = 0; e < 2 && ok; ++e) {
                    const TrackSample& s = Sample(i + e);
                    float dd = (i + e) * ds;
                    float hb = 0.55f + 0.75f * Sat(Fbm(dd * 0.03f, side * 3.1f, seed + 300, 2) * 0.5f + 0.5f);
                    const float hp[5] = {0.0f, hb * 0.75f, hb, hb * 0.55f, -0.05f};
                    for (int j = 0; j < 5; ++j) {
                        Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + prof[j])));
                        if (j > 0 && j < 4 && (NearShortcut(p.x, p.z, 1.0f) || roadD(p.x, p.z) < rhw + 0.6f)) ok = false;
                        p.y = Height(p.x, p.z) + hp[j];
                        pts[e][j] = p;
                    }
                    for (int j = 0; j < 5; ++j) {
                        int a = std::max(j - 1, 0), b = std::min(j + 1, 4);
                        Vector3 acrossV = Vector3Subtract(pts[e][b], pts[e][a]);
                        Vector3 n0 = Vector3Normalize(Vector3CrossProduct(acrossV, s.tan));
                        if (n0.y < 0) n0 = Neg(n0);
                        nrm[e][j] = n0;
                    }
                }
                if (!ok) continue;
                MeshBuilder& mb = props[region(pts[0][2].x, pts[0][2].z)];
                for (int j = 0; j < 4; ++j) {
                    Color c0 = j == 0 ? Rgb(176, 178, 186) : (j == 1 ? Rgb(214, 222, 236) : Rgb(240, 244, 250));
                    Color c1 = j == 0 ? Rgb(214, 222, 236) : (j == 1 ? Rgb(240, 244, 250) : Rgb(232, 238, 248));
                    mb.TriN(pts[0][j], pts[0][j + 1], pts[1][j + 1], nrm[0][j], nrm[0][j + 1], nrm[1][j + 1], c0, c1, c1);
                    mb.TriN(pts[0][j], pts[1][j + 1], pts[1][j], nrm[0][j], nrm[1][j + 1], nrm[1][j], c0, c1, c0);
                }
            }
        }
    }

    {
        Rng dr(seed * 5u + 3u);
        BuildRallyDetail(dr, props, foliage, glow, region);
    }
    if (!meshes) return;
    {
        size_t vp = 0, vf = 0, vg = 0, vw = 0, nt = 0;
        for (auto& m : props) vp += m.Count();
        for (auto& m : foliage) vf += m.Count();
        for (auto& m : glow) vg += m.Count();
        for (auto& m : water) vw += m.Count();
        for (auto& o : obstacles) nt += o.kind == ObsKind::Tree;
        TraceLog(LOG_INFO, "Dustline: verts props %zu foliage %zu glow %zu water %zu, trees %zu obstacles %zu", vp, vf, vg, vw, nt, obstacles.size());
    }
    FlushChunks(props, foliage, glow, water);
}

static void GatherLights(const MeshBuilder& g, std::vector<LightSrc>& out);

void World::FlushChunks(std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage, std::vector<MeshBuilder>& glow,
                        std::vector<MeshBuilder>& water) {
    const int regionsPerSide = 8;
    const float regionSize = size / regionsPerSide;
    for (int r = 0; r < regionsPerSide * regionsPerSide; ++r) {
        float cx0 = -half + (r % regionsPerSide + 0.5f) * regionSize;
        float cz0 = -half + (r / regionsPerSide + 0.5f) * regionSize;
        float rad0 = regionSize * 0.75f + 20.0f;
        if (!glow[r].Empty()) {
            GatherLights(glow[r], lights);
            chunks.push_back(DrawChunk{glow[r].Build(), ChunkKind::Glow, {cx0, Height(cx0, cz0), cz0}, rad0});
        }
        if (!water[r].Empty()) chunks.push_back(DrawChunk{water[r].Build(), ChunkKind::Water, {cx0, Height(cx0, cz0), cz0}, rad0});
    }
    for (int r = 0; r < regionsPerSide * regionsPerSide; ++r) {
        float cx = -half + (r % regionsPerSide + 0.5f) * regionSize;
        float cz = -half + (r / regionsPerSide + 0.5f) * regionSize;
        float rad = regionSize * 0.75f + 20.0f;
        if (!foliage[r].Empty()) {
            DrawChunk ch{foliage[r].Build(), ChunkKind::Foliage, {cx, Height(cx, cz), cz}, rad};
            chunks.push_back(ch);
        }
        if (!props[r].Empty()) {
            DrawChunk ch{props[r].Build(), ChunkKind::Props, {cx, Height(cx, cz), cz}, rad};
            chunks.push_back(ch);
        }
    }
}

// A conifer made of branches cut from a scanned fir: a bark trunk, branches spiralling up it (long and drooping at
// the bottom, short and rising near the top) and the scan's own treetop. h is the base height (before its random
// stretch); returns the final height.
float BuildConifer(MeshBuilder& mb, float x, float y, float z, float h, const Theme& t, Rng& rng) {
    h *= rng.Range(1.0f, 1.35f);
    Color trunk = ColorScale(t.trunk, rng.Range(0.75f, 1.1f));
    float girth = 0.10f + h * 0.0095f;
    mb.Cylinder({x, y - 0.3f, z}, {x, y + h * 0.9f, z}, girth, 0.02f, 7, trunk, false, false);
    mb.Cone({x, y - 0.25f, z}, {x, y + 1.1f, z}, girth * 1.9f, 6, ColorScale(trunk, 0.8f), trunk, false);
    Color leaf = ColorMix(t.leafA, t.leafB, rng.F());
    leaf = ColorScale(leaf, rng.Range(0.9f, 1.2f));
#if defined(DUSTLINE_LIGHT)
    const int branches = 34;
    const bool bend = false;
#else
    const int branches = 46;
    const bool bend = true;
#endif
    float start = h * rng.Range(0.07f, 0.26f);      // where the living crown begins
    float full = h * rng.Range(0.19f, 0.25f);        // its radius near the bottom
    float topLen = std::min(h * 0.24f, 3.2f);        // the treetop card
    float a = rng.Range(0.0f, kTwoPi);
    Color white = Rgb(236, 240, 248);
    for (int k = 0; k < branches; ++k) {
        float f = (k + rng.Range(-0.4f, 0.4f)) / (branches - 1);  // 0 bottom .. 1 top
        f = Sat(f);
        // more branches low down, where the crown is wide
        float g = 0.62f * f + 0.38f * f * f;
        float by = start + (h - topLen * 0.8f - start) * g;
        a += 2.39996f + rng.Range(-0.35f, 0.35f);    // golden angle, as shoots grow
        Vector3 d{std::cos(a), 0, std::sin(a)};
        // crown outline: fullest a little above its foot, tapering to the top
        float hf = (by - start) / (h - start);
        float r = full * std::pow(1.0f - hf, 0.7f) * (0.72f + 0.28f * Sat(hf * 6.0f)) + 0.35f;
        float len = r * rng.Range(0.78f, 1.22f);
        float rise0 = -0.32f + 0.75f * hf + rng.Range(-0.1f, 0.1f), rise1 = rise0 + rng.Range(-0.05f, 0.4f);
        Vector3 out = Vector3Normalize({d.x, 0.15f + 0.5f * hf, d.z});
        Color tip = ColorScale(leaf, rng.Range(0.82f, 1.15f) * (0.86f + 0.24f * hf));
        Color inner = ColorScale(leaf, 0.42f + 0.3f * hf);
        if (t.snowyTrees) {
            tip = ColorMix(tip, white, rng.Range(0.35f, 0.75f));
            inner = ColorMix(inner, white, 0.12f);
        }
        Vector3 base{x + d.x * 0.05f, y + by, z + d.z * 0.05f};
        int c = rng.Int(0, 3);
        float tilt = rng.Range(0.12f, 0.45f) * ((k & 1) ? 1.0f : -1.0f);
        mb.FirBranch(base, d, len, rise0, rise1, tilt, len * 0.3f, MeshBuilder::FirTop(c), bend, out, inner, tip);
        // the same branch seen from the side, so the crown is as full from eye level as from above
        mb.FirBranch(base, d, len * 0.97f, rise0, rise1, 1.35f + rng.Range(-0.25f, 0.25f), len * 0.27f, MeshBuilder::FirSide(c), false, out,
                     ColorScale(inner, 0.9f), ColorScale(tip, 0.88f));
    }
    // the treetop on two crossed cards
    {
        float r = rng.Range(0.0f, kPi);
        Color tip = ColorScale(leaf, 1.08f), low = ColorScale(leaf, 0.7f);
        if (t.snowyTrees) { tip = ColorMix(tip, white, 0.6f); low = ColorMix(low, white, 0.25f); }
        for (int k = 0; k < 2; ++k) {
            float ak = r + k * kPi * 0.5f;
            Vector3 u{std::cos(ak) * topLen * 0.33f, 0, std::sin(ak) * topLen * 0.33f};
            Vector3 n{-std::sin(ak) * 0.5f, 0.8f, std::cos(ak) * 0.5f};
            mb.Card({x, y + h - topLen * 0.5f, z}, u, {0, topLen * 0.5f, 0}, n, n, MeshBuilder::kTreeTop, low, tip, 0.35f);
        }
    }
    return h;
}

void World::BuildTerrainMeshes() {
    const Theme& t = *theme;
    const int Q = 64;
    std::vector<Color> groundCols((size_t)res * res, Color{0, 0, 0, 255});
    int chunksPerSide = (res - 1) / Q;
    (void)t;
    for (int cz = 0; cz < chunksPerSide; ++cz)
        for (int cx = 0; cx < chunksPerSide; ++cx) {
            int V = Q + 1;
            Mesh m{};
            m.vertexCount = V * V;
            m.triangleCount = Q * Q * 2;
            m.vertices = (float*)MemAlloc(sizeof(float) * 3 * V * V);
            m.normals = (float*)MemAlloc(sizeof(float) * 3 * V * V);
            m.texcoords = (float*)MemAlloc(sizeof(float) * 2 * V * V);
            m.colors = (unsigned char*)MemAlloc(4 * V * V);
            m.indices = (unsigned short*)MemAlloc(sizeof(unsigned short) * Q * Q * 6);
            float minY = 1e9f, maxY = -1e9f;
            for (int j = 0; j < V; ++j)
                for (int i = 0; i < V; ++i) {
                    int gx = cx * Q + i, gz = cz * Q + j;
                    int k = gz * res + gx;
                    int v = j * V + i;
                    float x = -half + gx * cell, z = -half + gz * cell;
                    float h = heights[k];
                    minY = std::min(minY, h); maxY = std::max(maxY, h);
                    Vector3 n = Normal(x, z);
                    m.vertices[v * 3 + 0] = x; m.vertices[v * 3 + 1] = h; m.vertices[v * 3 + 2] = z;
                    m.normals[v * 3 + 0] = n.x; m.normals[v * 3 + 1] = n.y; m.normals[v * 3 + 2] = n.z;
                    m.texcoords[v * 2 + 0] = x * 0.1f; m.texcoords[v * 2 + 1] = z * 0.1f;
                    Color c = groundCol[k];
                    groundCols[k] = c;
                    m.colors[v * 4 + 0] = c.r; m.colors[v * 4 + 1] = c.g; m.colors[v * 4 + 2] = c.b; m.colors[v * 4 + 3] = 255;
                }
            int q = 0;
            for (int j = 0; j < Q; ++j)
                for (int i = 0; i < Q; ++i) {
                    unsigned short a = (unsigned short)(j * V + i), b = (unsigned short)((j + 1) * V + i);
                    unsigned short c = (unsigned short)((j + 1) * V + i + 1), d = (unsigned short)(j * V + i + 1);
                    m.indices[q++] = a; m.indices[q++] = b; m.indices[q++] = c;
                    m.indices[q++] = a; m.indices[q++] = c; m.indices[q++] = d;
                }
            UploadMesh(&m, false);
            float x0 = -half + cx * Q * cell, z0 = -half + cz * Q * cell;
            float sz = Q * cell;
            DrawChunk ch{m, ChunkKind::Terrain, {x0 + sz * 0.5f, (minY + maxY) * 0.5f, z0 + sz * 0.5f},
                         std::sqrt(sz * sz * 0.5f + (maxY - minY) * (maxY - minY) * 0.25f)};
            chunks.push_back(ch);
        }
    // upload the grid for the grass shader
    if (groundTex.id) UnloadTexture(groundTex);
    if (groundColTex.id) UnloadTexture(groundColTex);
    groundTex = Texture2D{};
    groundColTex = Texture2D{};
    std::vector<float> px((size_t)res * res * 3);
    for (size_t k = 0; k < (size_t)res * res; ++k) {
        px[k * 3] = heights[k];
        px[k * 3 + 1] = std::min(roadDist[k], 999.0f);
        px[k * 3 + 2] = grassAmt[k];
    }
    Image im{px.data(), res, res, 1, PIXELFORMAT_UNCOMPRESSED_R32G32B32};
    groundTex = LoadTextureFromImage(im);
    Image ic{groundCols.data(), res, res, 1, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8};
    groundColTex = LoadTextureFromImage(ic);
    if (groundColTex.id) {
        SetTextureFilter(groundColTex, TEXTURE_FILTER_BILINEAR);
        SetTextureWrap(groundColTex, TEXTURE_WRAP_CLAMP);
    }
}

Color World::GroundColorAt(float x, float z) const {
    if (groundCol.empty()) return theme->grassA;
    float fx = Clampf((x + half) / cell, 0.0f, res - 1.001f);
    float fz = Clampf((z + half) / cell, 0.0f, res - 1.001f);
    int ix = (int)fx, iz = (int)fz;
    float tx = fx - ix, tz = fz - iz;
    const Color* r0 = &groundCol[iz * res + ix];
    const Color* r1 = r0 + res;
    return ColorMix(ColorMix(r0[0], r0[1], tx), ColorMix(r1[0], r1[1], tx), tz);
}

// The road's edges as graded on a real gravel stage: a ridge of loose stones swept off the driving line, a
// shallow drainage ditch, then a bank of earth. Where the road cuts into a hillside the bank is bare and
// furrowed by rain running down it. The strip only ever rises above the terrain (never into it, where the
// coarse terrain grid would hide it); its outer edge meets the ground in the ground's own colour.
void World::BuildVergeMesh() {
    const Theme& t = *theme;
    int n = (int)track.size();
    float rhw = roadHalfWidth;
    const int cols = 8;
    const float off[cols] = {0.55f, 1.15f, 1.6f, 2.1f, 2.7f, 3.4f, 4.3f, 5.4f};
    // height above the ground along the profile: ridge, ditch floor, bank, back to the ground
    const float prof[cols] = {-0.05f, 0.09f, 0.04f, 0.035f, 0.1f, 0.16f, 0.09f, 0.03f};
    const int block = 200;
    Color gravel = ColorMix(t.road, t.dirt, 0.25f);
    Color ditch = ColorScale(ColorMix(t.dirt, t.road, 0.3f), t.rain > 0 ? 0.62f : 0.8f);
    Color soil = t.snowyTrees ? Rgb(226, 230, 238) : ColorScale(t.dirt, 0.92f);
    for (int side = -1; side <= 1; side += 2)
        for (int start = 0; start < n; start += block) {
            int rows = std::min(block, n - start) + 1;
            Mesh m{};
            m.vertexCount = rows * cols;
            m.triangleCount = (rows - 1) * (cols - 1) * 2;
            m.vertices = (float*)MemAlloc(sizeof(float) * 3 * m.vertexCount);
            m.normals = (float*)MemAlloc(sizeof(float) * 3 * m.vertexCount);
            m.texcoords = (float*)MemAlloc(sizeof(float) * 2 * m.vertexCount);
            m.colors = (unsigned char*)MemAlloc(4 * m.vertexCount);
            m.indices = (unsigned short*)MemAlloc(sizeof(unsigned short) * m.triangleCount * 3);
            Vector3 bmin{1e9f, 1e9f, 1e9f}, bmax{-1e9f, -1e9f, -1e9f};
            for (int r = 0; r < rows; ++r) {
                int idx = start + r;
                const TrackSample& s = Sample(idx);
                float dist = (float)idx * ds;
                // how much the ground climbs away from the road here (a cutting): the bank becomes bare and eroded
                Vector3 far = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + 6.0f)));
                float rise = Height(far.x, far.z) - s.pos.y;
                float cut = SmoothStep(0.6f, 2.5f, rise);
                const float wob = 0.28f * std::sin(dist * 0.43f + side * 1.7f) + 0.2f * std::sin(dist * 1.07f + side) + 0.12f * std::sin(dist * 2.9f);
                for (int c = 0; c < cols; ++c) {
                    int v = r * cols + c;
                    Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, side * (rhw + off[c] + wob * (c < 5 ? 1.0f : 0.3f))));
                    float g = Height(p.x, p.z);
                    // furrows down the bank: ridged noise that changes along the road, deeper on a cutting
                    float fur = 0.0f;
                    if (c >= 3 && c <= 6) {
                        float q = std::fabs(std::sin(dist * 1.9f + std::sin(dist * 0.37f) * 2.0f + side));
                        fur = (1.0f - q) * (0.1f + 0.28f * cut) * (c == 6 ? 0.5f : 1.0f);
                    }
                    p.y = g + prof[c] + fur + (c == 5 ? 0.12f * cut : 0.0f);
                    Vector3 nn = Normal(p.x, p.z);
                    // tilt the normal with the profile so ridge and bank catch the light
                    float slopeL = (c > 0 && c < cols - 1) ? (prof[c + 1] - prof[c - 1]) / (off[c + 1] - off[c - 1]) : 0.0f;
                    nn = Vector3Normalize(Vector3Subtract(nn, Vector3Scale(s.right, side * slopeL * 1.5f)));
                    Color col;
                    Color edge = GroundColorAt(p.x, p.z);
                    if (c == 0) col = edge;   // dips under the ground in the ground's own colour: no hard line along the road
                    else if (c == 1) col = ColorMix(gravel, edge, 0.5f);
                    else if (c <= 3) col = ColorMix(ditch, edge, c == 3 ? 0.45f : 0.2f);
                    else if (c == cols - 1) col = edge;
                    else col = ColorMix(edge, ColorMix(soil, t.rock, fur * 1.5f), cut * (c == 6 ? 0.5f : 0.85f) + 0.1f);
                    bmin = Vector3Min(bmin, p);
                    bmax = Vector3Max(bmax, p);
                    m.vertices[v * 3 + 0] = p.x; m.vertices[v * 3 + 1] = p.y; m.vertices[v * 3 + 2] = p.z;
                    m.normals[v * 3 + 0] = nn.x; m.normals[v * 3 + 1] = nn.y; m.normals[v * 3 + 2] = nn.z;
                    m.texcoords[v * 2 + 0] = p.x * 0.1f; m.texcoords[v * 2 + 1] = p.z * 0.1f;
                    m.colors[v * 4 + 0] = col.r; m.colors[v * 4 + 1] = col.g; m.colors[v * 4 + 2] = col.b; m.colors[v * 4 + 3] = 255;
                }
            }
            int q = 0;
            for (int r = 0; r + 1 < rows; ++r)
                for (int c = 0; c + 1 < cols; ++c) {
                    unsigned short a = (unsigned short)(r * cols + c), b = (unsigned short)(r * cols + c + 1);
                    unsigned short cc = (unsigned short)((r + 1) * cols + c + 1), d = (unsigned short)((r + 1) * cols + c);
                    if (side > 0) {
                        m.indices[q++] = a; m.indices[q++] = b; m.indices[q++] = cc;
                        m.indices[q++] = a; m.indices[q++] = cc; m.indices[q++] = d;
                    } else {
                        m.indices[q++] = a; m.indices[q++] = cc; m.indices[q++] = b;
                        m.indices[q++] = a; m.indices[q++] = d; m.indices[q++] = cc;
                    }
                }
            UploadMesh(&m, false);
            Vector3 center = Vector3Scale(Vector3Add(bmin, bmax), 0.5f);
            chunks.push_back(DrawChunk{m, ChunkKind::Terrain, center, Vector3Distance(bmin, bmax) * 0.5f});
        }
}

// Rock outcrops on the steep ground near the stage: photo-scanned rock faces turned to face down the slope,
// sunk into it so they read as bedrock breaking through (their tops overhang the slope below).
void World::BuildOutcrops(bool meshes) {
    const Theme& t = *theme;
    Rng orng(seed * 131u + 17u);
#if defined(DUSTLINE_LIGHT)
    const int maxN = 26;
#else
    const int maxN = 70;
#endif
    const int regionsPerSide = 8;
    const float regionSize = size / regionsPerSide;
    auto region = [&](float x, float z) {
        int rx = (int)Clampf((x + half) / regionSize, 0, regionsPerSide - 1);
        int rz = (int)Clampf((z + half) / regionSize, 0, regionsPerSide - 1);
        return rz * regionsPerSide + rx;
    };
    std::vector<MeshBuilder> mbs(regionsPerSide * regionsPerSide);
    int placed = 0;
    for (int a = 0; a < 5000 && placed < maxN; ++a) {
        float x = orng.Range(-half + 40, half - 40), z = orng.Range(-half + 40, half - 40);
        float rd = roadD(x, z);
        if (rd < roadHalfWidth + 9.0f || rd > 130.0f) continue;
        Vector3 nn = Normal(x, z);
        if (nn.y > 0.86f || nn.y < 0.45f) continue;
        float size = orng.Range(4.5f, 11.0f) * (rd < 30.0f ? 0.7f : 1.0f);
        if (Blocked(x, z, size * 0.4f)) continue;
        Vector2 down = {nn.x, nn.z};
        float dl = std::sqrt(down.x * down.x + down.y * down.y);
        if (dl < 1e-3f) continue;
        float yaw = std::atan2(down.x / dl, down.y / dl) + orng.Range(-0.35f, 0.35f);
        ScanId id = orng.Chance(0.55f) ? ScanId::RockFaceA : ScanId::RockFaceB;
        float y = Height(x, z);
        AddObstacle(x, z, size * 0.32f, size * 0.5f, ObsKind::Rock);
        ++placed;
        if (!meshes) continue;
        Color c = ColorScale(t.rock, orng.Range(0.85f, 1.1f));
        if (t.snowyTrees) c = ColorMix(c, Rgb(236, 240, 248), 0.25f);
        MeshBuilder& mb = mbs[region(x, z)];
        AddScan(mb, id, {x, y, z}, yaw, size, c, 0.3f, size * 0.12f, orng.Range(0.8f, 1.15f));
        // loose blocks fallen from it at its foot
        int fallen = orng.Int(1, 3);
        for (int k = 0; k < fallen; ++k) {
            float fa = yaw + orng.Range(-0.8f, 0.8f), fd = size * orng.Range(0.45f, 0.8f);
            Vector3 fp{x + std::sin(fa) * fd, 0, z + std::cos(fa) * fd};
            fp.y = Height(fp.x, fp.z);
            AddScan(mb, ScanId::Boulder, fp, orng.Range(0.0f, kTwoPi), orng.Range(0.6f, 1.6f), c, 0.3f, 0.1f);
        }
    }
    if (!meshes) return;
    for (size_t i = 0; i < mbs.size(); ++i) {
        if (mbs[i].Empty()) continue;
        Mesh m = mbs[i].Build();
        Vector3 bmin{1e9f, 1e9f, 1e9f}, bmax{-1e9f, -1e9f, -1e9f};
        for (const Vector3& p : mbs[i].pos) { bmin = Vector3Min(bmin, p); bmax = Vector3Max(bmax, p); }
        chunks.push_back(DrawChunk{m, ChunkKind::Props, Vector3Scale(Vector3Add(bmin, bmax), 0.5f), Vector3Distance(bmin, bmax) * 0.5f});
    }
}

void World::BuildRoadMesh() {
    const Theme& t = *theme;
    int n = (int)track.size();
    const int cols = 5;
    float rhw = roadHalfWidth;
    const float off[cols] = {-(rhw + 0.9f), -(rhw - 0.3f), 0.0f, rhw - 0.3f, rhw + 0.9f};
    const float us[cols] = {0.0f, 0.1f, 0.5f, 0.9f, 1.0f};
    const unsigned char al[cols] = {0, 255, 255, 255, 0};
    const int block = 256;
    for (int start = 0; start < n; start += block) {
        int rows = std::min(block, n - start) + 1;
        Mesh m{};
        m.vertexCount = rows * cols;
        m.triangleCount = (rows - 1) * (cols - 1) * 2;
        m.vertices = (float*)MemAlloc(sizeof(float) * 3 * m.vertexCount);
        m.normals = (float*)MemAlloc(sizeof(float) * 3 * m.vertexCount);
        m.texcoords = (float*)MemAlloc(sizeof(float) * 2 * m.vertexCount);
        m.colors = (unsigned char*)MemAlloc(4 * m.vertexCount);
        m.indices = (unsigned short*)MemAlloc(sizeof(unsigned short) * m.triangleCount * 3);
        Vector3 bmin{1e9f, 1e9f, 1e9f}, bmax{-1e9f, -1e9f, -1e9f};
        for (int r = 0; r < rows; ++r) {
            const TrackSample& s = Sample(start + r);
            float dist = (float)(start + r) * ds;
            for (int c = 0; c < cols; ++c) {
                int v = r * cols + c;
                Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, off[c]));
                p.y = Height(p.x, p.z) + (c == 0 || c == cols - 1 ? 0.03f : 0.06f);
                Vector3 nn = Normal(p.x, p.z);
                bmin = Vector3Min(bmin, p); bmax = Vector3Max(bmax, p);
                m.vertices[v * 3 + 0] = p.x; m.vertices[v * 3 + 1] = p.y; m.vertices[v * 3 + 2] = p.z;
                m.normals[v * 3 + 0] = nn.x; m.normals[v * 3 + 1] = nn.y; m.normals[v * 3 + 2] = nn.z;
                m.texcoords[v * 2 + 0] = us[c]; m.texcoords[v * 2 + 1] = dist / 7.0f;
                m.colors[v * 4 + 0] = t.road.r; m.colors[v * 4 + 1] = t.road.g; m.colors[v * 4 + 2] = t.road.b;
                m.colors[v * 4 + 3] = al[c];
            }
        }
        int q = 0;
        for (int r = 0; r + 1 < rows; ++r)
            for (int c = 0; c + 1 < cols; ++c) {
                unsigned short a = (unsigned short)(r * cols + c), b = (unsigned short)(r * cols + c + 1);
                unsigned short cc = (unsigned short)((r + 1) * cols + c + 1), d = (unsigned short)((r + 1) * cols + c);
                m.indices[q++] = a; m.indices[q++] = b; m.indices[q++] = cc;
                m.indices[q++] = a; m.indices[q++] = cc; m.indices[q++] = d;
            }
        UploadMesh(&m, false);
        Vector3 center = Vector3Scale(Vector3Add(bmin, bmax), 0.5f);
        DrawChunk ch{m, ChunkKind::Road, center, Vector3Distance(bmin, bmax) * 0.5f};
        chunks.push_back(ch);
    }
    // shortcut ribbons: narrower, darker and muddier than the stage
    for (const Shortcut& sc : shortcuts) {
        Vector3 dir = FlatNorm(Vector3Subtract(sc.b, sc.a));
        Vector3 right{-dir.z, 0, dir.x};
        float sw = kShortcutHalfWidth;
        const float so[cols] = {-(sw + 0.8f), -(sw - 0.3f), 0.0f, sw - 0.3f, sw + 0.8f};
        int rows = (int)(sc.len / 1.5f) + 1;
        Mesh m{};
        m.vertexCount = rows * cols;
        m.triangleCount = (rows - 1) * (cols - 1) * 2;
        m.vertices = (float*)MemAlloc(sizeof(float) * 3 * m.vertexCount);
        m.normals = (float*)MemAlloc(sizeof(float) * 3 * m.vertexCount);
        m.texcoords = (float*)MemAlloc(sizeof(float) * 2 * m.vertexCount);
        m.colors = (unsigned char*)MemAlloc(4 * m.vertexCount);
        m.indices = (unsigned short*)MemAlloc(sizeof(unsigned short) * m.triangleCount * 3);
        Color rc = ColorLerp(t.road, t.dirt, 0.55f);
        Vector3 bmin{1e9f, 1e9f, 1e9f}, bmax{-1e9f, -1e9f, -1e9f};
        for (int r = 0; r < rows; ++r) {
            float tt = (float)r / (rows - 1);
            Vector3 cp = Vector3Lerp(sc.a, sc.b, tt);
            float edgeFade = SmoothStep(0.0f, 0.08f, std::min(tt, 1.0f - tt));  // blend into the stage at both ends
            for (int c = 0; c < cols; ++c) {
                int v = r * cols + c;
                Vector3 p = Vector3Add(cp, Vector3Scale(right, so[c]));
                p.y = Height(p.x, p.z) + (c == 0 || c == cols - 1 ? 0.04f : 0.07f);
                Vector3 nn = Normal(p.x, p.z);
                bmin = Vector3Min(bmin, p); bmax = Vector3Max(bmax, p);
                m.vertices[v * 3 + 0] = p.x; m.vertices[v * 3 + 1] = p.y; m.vertices[v * 3 + 2] = p.z;
                m.normals[v * 3 + 0] = nn.x; m.normals[v * 3 + 1] = nn.y; m.normals[v * 3 + 2] = nn.z;
                m.texcoords[v * 2 + 0] = us[c]; m.texcoords[v * 2 + 1] = tt * sc.len / 7.0f;
                m.colors[v * 4 + 0] = rc.r; m.colors[v * 4 + 1] = rc.g; m.colors[v * 4 + 2] = rc.b;
                m.colors[v * 4 + 3] = (unsigned char)(al[c] * edgeFade);
            }
        }
        int q = 0;
        for (int r = 0; r + 1 < rows; ++r)
            for (int c = 0; c + 1 < cols; ++c) {
                unsigned short a = (unsigned short)(r * cols + c), b = (unsigned short)(r * cols + c + 1);
                unsigned short cc = (unsigned short)((r + 1) * cols + c + 1), d = (unsigned short)((r + 1) * cols + c);
                m.indices[q++] = a; m.indices[q++] = b; m.indices[q++] = cc;
                m.indices[q++] = a; m.indices[q++] = cc; m.indices[q++] = d;
            }
        UploadMesh(&m, false);
        Vector3 center = Vector3Scale(Vector3Add(bmin, bmax), 0.5f);
        chunks.push_back(DrawChunk{m, ChunkKind::Road, center, Vector3Distance(bmin, bmax) * 0.5f});
    }
}

void World::Generate(const StageDef& d, bool buildMeshes) {
    Unload();
    def = &d;
    themeStore = ThemeAtTime(GetTheme(d.theme), timeOfDay);
    theme = &themeStore;
    roadHalfWidth = theme->roadHalf;
    seed = d.seed;
    half = size * 0.5f;
    ds = 2.0f;
    design = FindDesign(d.name);
    sideRoads.clear();
    riverRuns.clear();
    bridges.clear();
    bridgeHalf.clear();
    planBoxes.clear();
    if (design) PrepareDesign();
    Rng rng(d.seed);
    BuildTrack(rng);
    BuildHeightfield();
    BuildNotes();
    ComputeGroundColors();
    if (buildMeshes) {
        BuildTerrainMeshes();
        BuildRoadMesh();
        BuildSideRoadMeshes();
        if (!Tarmac()) BuildVergeMesh();
    }
    BuildScenery(rng, buildMeshes);
    if (!Tarmac()) BuildOutcrops(buildMeshes);
    if (std::getenv("DL_DEBUG")) std::printf("  %s: bridge at %.0f m, tunnel at %.0f-%.0f m\n", d.name, bridgeIdx * ds, tunnelIdx * ds, (tunnelIdx + tunnelLen) * ds);
}

void World::Unload() {
    if (groundTex.id) UnloadTexture(groundTex);
    if (groundColTex.id) UnloadTexture(groundColTex);
    groundTex = Texture2D{};
    groundColTex = Texture2D{};
    for (auto& c : chunks) UnloadMesh(c.mesh);
    chunks.clear();
    lights.clear();
}

// Turns glowing geometry into point lights: emissive triangles are gathered into 4 m cells; each cell becomes one
// light at the area-weighted centre, with the average colour and a brightness that grows with the glowing area.
static void GatherLights(const MeshBuilder& g, std::vector<LightSrc>& out) {
    struct Acc { double x = 0, y = 0, z = 0, r = 0, gg = 0, b = 0, area = 0, power = 0; };
    std::unordered_map<long long, Acc> cells;
    const float cell = 4.0f;
    for (size_t i = 0; i + 2 < g.pos.size(); i += 3) {
        Vector3 a = g.pos[i], b = g.pos[i + 1], c = g.pos[i + 2];
        float area = 0.5f * Vector3Length(Vector3CrossProduct(Vector3Subtract(b, a), Vector3Subtract(c, a)));
        if (area <= 1e-5f) continue;
        Color k = g.col[i];
        float lum = (0.3f * k.r + 0.59f * k.g + 0.11f * k.b) / 255.0f;
        if (lum < 0.18f) continue;
        Vector3 m = Vector3Scale(Vector3Add(Vector3Add(a, b), c), 1.0f / 3.0f);
        long long key = ((long long)std::floor(m.x / cell) + 100000) * 400000000LL + ((long long)std::floor(m.z / cell) + 100000) * 2000LL +
                        ((long long)std::floor(m.y / cell) + 1000);
        Acc& q = cells[key];
        q.x += m.x * area; q.y += m.y * area; q.z += m.z * area;
        q.r += k.r / 255.0 * area; q.gg += k.g / 255.0 * area; q.b += k.b / 255.0 * area;
        q.area += area;
        q.power += area * lum;
    }
    for (const auto& kv : cells) {
        const Acc& q = kv.second;
        if (q.power < 0.02 || q.area <= 0) continue;
        Vector3 col{(float)(q.r / q.area), (float)(q.gg / q.area), (float)(q.b / q.area)};
        float mx = std::max(col.x, std::max(col.y, col.z));
        if (mx <= 0) continue;
        out.push_back(LightSrc{{(float)(q.x / q.area), (float)(q.y / q.area), (float)(q.z / q.area)}, Vector3Scale(col, 1.0f / mx),
                               (float)q.power});
    }
}

}  // namespace rally
