// Dustline Rally - procedural stage generation.
#include "world.hpp"
#include "mesh_builder.hpp"

#include <cstdio>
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
        Rgb(66, 116, 188), Rgb(192, 212, 228), Rgb(182, 200, 214), Rgb(255, 240, 214),
        Rgb(120, 140, 172), Rgb(78, 70, 54), Rgb(150, 130, 104),
        Vector3Normalize({0.45f, 0.62f, 0.35f}), 0.0021f, 1.00f, 0.68f, 1.0f, 0.55f, 1.0f, false, false};
    static const Theme snow = {
        "Alpine Winter",
        Rgb(228, 232, 240), Rgb(206, 214, 228), Rgb(176, 180, 190), Rgb(92, 92, 102), Rgb(246, 248, 252),
        Rgb(220, 224, 234), Rgb(70, 52, 40), Rgb(28, 50, 40), Rgb(40, 64, 50),
        Rgb(86, 128, 186), Rgb(206, 216, 230), Rgb(200, 210, 224), Rgb(255, 246, 236),
        Rgb(146, 162, 190), Rgb(120, 122, 134), Rgb(236, 240, 250),
        Vector3Normalize({-0.5f, 0.45f, 0.3f}), 0.0025f, 0.66f, 0.48f, 0.9f, 0.7f, 1.25f, true, false, 0.0f, 0.8f};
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
        Rgb(84, 92, 102), Rgb(142, 148, 154), Rgb(128, 134, 140), Rgb(96, 98, 102),
        Rgb(160, 170, 186), Rgb(74, 76, 72), Rgb(150, 150, 150),
        Vector3Normalize({0.3f, 0.7f, 0.4f}), 0.0037f, 0.80f, 0.56f, 1.1f, 1.0f, 1.05f, false, false, 1.0f, 0.0f, true, 0.0f};
    switch (id) {
        case ThemeId::Night: return night;
        case ThemeId::Rain: return rain;
        case ThemeId::Snow: return snow;
        case ThemeId::Desert: return desert;
        default: return forest;
    }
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
    };
    return stages;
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
    // Kickers: a few jumps on straight sections.
    Rng jr(seed * 31u + 7u);
    std::vector<char> bumped(n, 0);
    int jumps = 0;
    for (int attempt = 0; attempt < 200 && jumps < 3; ++attempt) {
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
    for (int i = 0; i < n; ++i) track[i].pos.y = rh[i];
    FindShortcuts();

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

void World::BuildScenery(Rng& rng, bool meshes) {
    const Theme& t = *theme;
    obsN = (int)(size / obsCell) + 1;
    obsGrid.assign(obsN * obsN, {});
    obstacles.clear();
    spectators.clear();
    people.clear();

    const int regionsPerSide = 8;
    const float regionSize = size / regionsPerSide;
    std::vector<MeshBuilder> foliage(regionsPerSide * regionsPerSide), props(regionsPerSide * regionsPerSide);
    auto region = [&](float x, float z) {
        int rx = Clampf((x + half) / regionSize, 0, regionsPerSide - 1);
        int rz = Clampf((z + half) / regionSize, 0, regionsPerSide - 1);
        return rz * regionsPerSide + rx;
    };
    auto roadD = [&](float x, float z) { return GridSample(roadDist, x, z); };
    float rhw = roadHalfWidth;

    // --- Trees / cacti / bushes
    int attempts = (int)(70000 * t.treeDensity);
    for (int a = 0; a < attempts; ++a) {
        float x = rng.Range(-half + 30, half - 30), z = rng.Range(-half + 30, half - 30);
        float cd = CoarseTrackDist(x, z);
        if (cd > 280.0f) continue;
        float rd = roadD(x, z);
        if (rd < rhw + 4.5f + rng.F() * 3.0f) continue;
        float dens = Fbm(x * 0.008f, z * 0.008f, seed + 55, 3);
        if (dens < -0.12f + rng.F() * 0.35f) continue;
        Vector3 nn = Normal(x, z);
        if (nn.y < 0.78f) continue;
        float y = Height(x, z);
        MeshBuilder& mb = foliage[region(x, z)];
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
            } else {
                Color c = ColorMix(t.leafA, t.leafB, rng.F());
                float s = rng.Range(0.6f, 1.4f);
                mb.Blob({x, y + s * 0.3f, z}, {s * 1.3f, s * 0.8f, s * 1.3f}, 0.25f, rng, c);
            }
            continue;
        }
        bool birch = !t.snowyTrees && rng.Chance(0.07f);
        float h = rng.Range(7.0f, 15.0f);
        if (birch) {
            h *= 0.8f;
            mb.Cylinder({x, y - 0.3f, z}, {x, y + h * 0.75f, z}, 0.2f, 0.14f, 6, Rgb(214, 210, 198), false, false);
            // birch crown: a few overlapping darker clumps rather than one bright blob
            for (int k = 0; k < 4; ++k) {
                Color c = ColorScale(ColorMix(Rgb(62, 92, 40), Rgb(90, 112, 46), rng.F()), rng.Range(0.75f, 1.0f));
                Vector3 o{rng.Range(-0.18f, 0.18f) * h, rng.Range(0.55f, 0.85f) * h, rng.Range(-0.18f, 0.18f) * h};
                float r = h * rng.Range(0.13f, 0.2f);
                mb.Blob({x + o.x, y + o.y, z + o.z}, {r, r * 1.2f, r}, 0.35f, rng, c);
            }
        } else {
            // conifer: tall trunk with stacked drooping branch tiers, denser and darker towards the core
            h *= rng.Range(1.0f, 1.35f);
            Color trunk = ColorScale(t.trunk, rng.Range(0.75f, 1.1f));
            mb.Cylinder({x, y - 0.3f, z}, {x, y + h * 0.92f, z}, 0.24f + h * 0.008f, 0.06f, 6, trunk, false, false);
            Color leaf = ColorMix(t.leafA, t.leafB, rng.F());
            leaf = ColorScale(leaf, rng.Range(0.8f, 1.05f));
#if defined(DUSTLINE_LIGHT)
            const int tiers = 5, spikes = 7;
#else
            const int tiers = 7, spikes = 8;
#endif
            float start = h * rng.Range(0.22f, 0.34f);
            float rot = rng.Range(0.0f, kTwoPi);
            for (int k = 0; k < tiers; ++k) {
                float f = (float)k / (tiers - 1);  // 0 bottom .. 1 top
                float by = y + start + (h - start) * f * 0.93f;
                float r = (h * 0.23f) * (1.0f - f * 0.85f) * rng.Range(0.9f, 1.1f) + 0.25f;
                float th = (h - start) / tiers * 1.35f;
                Color inner = ColorScale(leaf, 0.45f + 0.2f * f);
                Color tip = ColorScale(leaf, 1.0f + 0.15f * f);
                if (t.snowyTrees) {
                    tip = ColorMix(tip, Rgb(236, 240, 248), rng.Range(0.45f, 0.8f));
                    inner = ColorMix(inner, Rgb(200, 208, 220), 0.35f);
                }
                Color under = ColorScale(leaf, 0.35f);
                mb.PineTier({x, by, z}, th, r, spikes, r * 0.28f, rot + k * 0.7f, inner, tip, under, rng);
            }
        }
        AddObstacle(x, z, 0.42f, h);
    }

    // --- Rocks
    int rockCount = t.desert ? 3500 : 1600;
    for (int a = 0; a < rockCount; ++a) {
        float x = rng.Range(-half + 30, half - 30), z = rng.Range(-half + 30, half - 30);
        if (CoarseTrackDist(x, z) > 240.0f) continue;
        float rd = roadD(x, z);
        if (rd < rhw + 2.5f) continue;
        float r = rng.Range(0.4f, t.desert ? 3.6f : 2.4f);
        if (rd < rhw + 6.0f) r = std::min(r, 0.9f);
        float y = Height(x, z);
        Color c = ColorScale(t.rock, rng.Range(0.8f, 1.15f));
        if (t.snowyTrees) c = ColorMix(c, Rgb(240, 242, 248), rng.Range(0.0f, 0.4f));
        foliage[region(x, z)].Blob({x, y + r * 0.15f, z}, {r, r * rng.Range(0.5f, 0.9f), r * rng.Range(0.8f, 1.2f)}, 0.3f, rng, c);
        if (r > 0.8f) AddObstacle(x, z, r * 0.85f, r * 0.7f, ObsKind::Rock);
    }

    int n = (int)track.size();
    // --- Verge vegetation: grass tufts, ferns and pebbles along both edges of the road. Blade tips carry a
    // vertex alpha below 1, which the shader reads as how far they bend in the wind. Separate random stream so
    // obstacles stay identical with and without meshes.
    if (meshes) {
#if defined(DUSTLINE_LIGHT)
        const float step = 2.4f;
        const int blades = 4;
#else
        const float step = 1.25f;
        const int blades = 6;
#endif
        Rng vr(0x5eedu + (unsigned)n * 31u);
        Color gA = t.grassA, gB = ColorScale(t.grassB, 1.15f);
        if (t.desert) { gA = Rgb(150, 128, 78); gB = Rgb(196, 172, 108); }
        if (t.snowyTrees) { gA = Rgb(96, 104, 86); gB = Rgb(150, 150, 120); }
        auto blade2 = [&](MeshBuilder& mb, Vector3 a, Vector3 b, Vector3 tip, Vector3 nrm, Color cb, Color ct) {
            mb.Vert(a, nrm, {0, 0}, cb); mb.Vert(b, nrm, {1, 0}, cb); mb.Vert(tip, nrm, {0.5f, 1}, ct);
            mb.Vert(a, nrm, {0, 0}, cb); mb.Vert(tip, nrm, {0.5f, 1}, ct); mb.Vert(b, nrm, {1, 0}, cb);
        };
        float L = length;
        for (float d = 0; d < L; d += step * vr.Range(0.7f, 1.3f)) {
            for (int side = -1; side <= 1; side += 2) {
                float lat = side * (rhw + 0.7f + vr.Range(0.0f, 4.0f) * vr.F());
                Vector3 p = PointAt(d, lat);
                if (roadD(p.x, p.z) < rhw + 0.45f) continue;
                if (t.snowyTrees && vr.F() < 0.55f) continue;  // mostly buried
                p.y = Height(p.x, p.z);
                MeshBuilder& mb = foliage[region(p.x, p.z)];
                float kind = vr.F();
                if (kind < 0.72f) {
                    // tuft: blades fanning out and leaning
                    float hBase = t.desert ? 0.32f : 0.42f;
                    Color base = ColorScale(gA, 0.7f);
                    for (int b = 0; b < blades; ++b) {
                        float ang = vr.Range(0.0f, kTwoPi);
                        Vector3 dir{std::cos(ang), 0, std::sin(ang)};
                        Vector3 sideV{-dir.z, 0, dir.x};
                        float h = hBase * vr.Range(0.55f, 1.35f);
                        Vector3 root = Vector3Add(p, Vector3Scale(dir, vr.Range(0.0f, 0.12f)));
                        Vector3 tip = Vector3Add(root, {dir.x * h * 0.45f, h, dir.z * h * 0.45f});
                        Color ct = ColorMix(gA, gB, vr.F());
                        ct.a = (unsigned char)(255 - (int)(70 * Sat(h / 0.55f)));
                        Vector3 nrm = Vector3Normalize(Vector3Add({0, 1, 0}, Vector3Scale(dir, 0.6f)));
                        blade2(mb, Vector3Subtract(root, Vector3Scale(sideV, 0.035f)), Vector3Add(root, Vector3Scale(sideV, 0.035f)), tip, nrm, base, ct);
                    }
                } else if (kind < 0.88f && !t.desert && !t.snowyTrees) {
                    // fern: fronds rise and droop at the tip
                    int fronds = 6 + vr.Int(0, 3);
                    float size = vr.Range(0.45f, 0.85f);
                    Color fc = ColorScale(ColorMix(gA, Rgb(70, 120, 40), 0.5f), vr.Range(0.85f, 1.1f));
                    for (int f = 0; f < fronds; ++f) {
                        float ang = (f + vr.F() * 0.5f) / fronds * kTwoPi;
                        Vector3 dir{std::cos(ang), 0, std::sin(ang)};
                        Vector3 sideV{-dir.z, 0, dir.x};
                        Vector3 mid = Vector3Add(p, {dir.x * size * 0.5f, size * 0.45f, dir.z * size * 0.5f});
                        Vector3 tip = Vector3Add(p, {dir.x * size, size * 0.2f, dir.z * size});
                        Color cm = fc, ctp = ColorScale(fc, 1.15f);
                        cm.a = 220; ctp.a = 175;
                        Vector3 nrm{0, 1, 0};
                        blade2(mb, Vector3Subtract(p, Vector3Scale(sideV, 0.03f)), Vector3Add(p, Vector3Scale(sideV, 0.03f)), Vector3Add(mid, Vector3Scale(sideV, 0.11f)), nrm, ColorScale(fc, 0.7f), cm);
                        blade2(mb, Vector3Subtract(p, Vector3Scale(sideV, 0.03f)), Vector3Add(mid, Vector3Scale(sideV, 0.11f)), Vector3Subtract(mid, Vector3Scale(sideV, 0.11f)), nrm, ColorScale(fc, 0.7f), cm);
                        blade2(mb, Vector3Subtract(mid, Vector3Scale(sideV, 0.11f)), Vector3Add(mid, Vector3Scale(sideV, 0.11f)), tip, nrm, cm, ctp);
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
                props[region(q.x, q.z)].Box({0, 0.5f, 0}, {0.04f, 0.45f, 1.9f}, boards[(k + 20) % 4], &bx);
            }
        }
    }

    if (!meshes) return;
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

void World::BuildTerrainMeshes() {
    const Theme& t = *theme;
    const int Q = 64;
    int chunksPerSide = (res - 1) / Q;
    float rhw = roadHalfWidth;
    float peakH = t.desert ? 1e9f : (t.snowyTrees ? 40.0f : 105.0f);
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
                    float slope = 1.0f - n.y;
                    float nz = Fbm(x * 0.02f, z * 0.02f, seed + 91, 3);
                    Color c = ColorMix(t.grassA, t.grassB, nz * 0.5f + 0.5f);
                    c = ColorMix(c, t.dirt, SmoothStep(0.2f, 0.6f, Fbm(x * 0.011f, z * 0.011f, seed + 92, 3)) * 0.55f);
                    float d = roadDist[k];
                    c = ColorMix(c, t.dirt, 1.0f - SmoothStep(rhw + 0.5f, rhw + 5.0f, d));
                    Color rock = t.rock;
                    if (t.desert) rock = ColorMix(t.rock, t.peak, 0.5f + 0.5f * std::sin(h * 0.75f));
                    c = ColorMix(c, rock, SmoothStep(0.26f, 0.48f, slope));
                    c = ColorMix(c, t.peak, SmoothStep(peakH, peakH + 25.0f, h + nz * 10.0f) * (1.0f - SmoothStep(0.5f, 0.7f, slope)));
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
    theme = &GetTheme(d.theme);
    seed = d.seed;
    half = size * 0.5f;
    ds = 2.0f;
    Rng rng(d.seed);
    BuildTrack(rng);
    BuildHeightfield();
    BuildNotes();
    if (buildMeshes) {
        BuildTerrainMeshes();
        BuildRoadMesh();
    }
    BuildScenery(rng, buildMeshes);
}

void World::Unload() {
    for (auto& c : chunks) UnloadMesh(c.mesh);
    chunks.clear();
}

}  // namespace rally
