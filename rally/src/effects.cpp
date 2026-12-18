// Dustline Rally - particle and skid mark implementation.
#include "effects.hpp"
#include "world.hpp"

#include "rlgl.h"

namespace rally {

static const size_t kMaxParticles = 5000;
// skid marks and the fainter rolling tracks left in snow and loose gravel (oldest are recycled)
#if defined(DUSTLINE_LIGHT)
static const size_t kMaxSkids = 9000;
#else
static const size_t kMaxSkids = 20000;
#endif

void Effects::Clear() {
    parts.clear();
    skids.clear();
    skidHead = 0;
    for (auto& t : trails) t.active = false;
}

void Effects::Emit(PType type, Vector3 p, Vector3 v, Color c, float size0, float size1, float life) {
    if (parts.size() >= kMaxParticles) {
        // recycle the oldest-ish particle
        size_t i = FxRng().Next() % parts.size();
        parts[i] = parts.back();
        parts.pop_back();
    }
    Rng& r = FxRng();
    Particle q;
    q.p = p;
    q.v = v;
    q.life = 0;
    // stone chips land and lie on the ground for a moment before they vanish
    float lifeK = type == PType::Dust ? linger : type == PType::Debris ? 2.4f : 1.0f;
    q.maxLife = life * r.Range(0.75f, 1.25f) * lifeK;
    q.size0 = size0;
    q.size1 = size1;
    q.rot = r.Range(0, 360);
    q.rotVel = type == PType::Debris ? r.Range(-900, 900) : r.Range(-40, 40);
    q.col = c;
    q.type = type;
    parts.push_back(q);
    // a fan of mist carries heavy droplets that fall out of it and splash
    if (type == PType::Spray && r.Chance(0.6f)) {
        Particle d = q;
        d.type = PType::Drop;
        d.v = Vector3Add(Vector3Scale(v, r.Range(0.9f, 1.25f)), {r.Range(-0.6f, 0.6f), r.Range(0.0f, 1.2f), r.Range(-0.6f, 0.6f)});
        d.size0 = d.size1 = r.Range(0.018f, 0.04f);
        d.maxLife = r.Range(0.7f, 1.3f);
        d.col = Color{215, 224, 236, 200};
        parts.push_back(d);
    }
}

void Effects::Update(float dt, const World& w) {
    Rng& rng = FxRng();
    spawned.clear();
    for (size_t i = 0; i < parts.size();) {
        Particle& q = parts[i];
        q.life += dt;
        if (q.life >= q.maxLife) {
            q = parts.back();
            parts.pop_back();
            continue;
        }
        switch (q.type) {
            case PType::Dust: {
                // settle into the breeze: velocity relaxes toward the wind, slight buoyancy, and a slow
                // turbulent curl so plumes billow instead of drifting as one sheet
                float k = std::min(1.0f, 1.6f * dt);
                q.v = Vector3Add(Vector3Scale(q.v, 1.0f - k), Vector3Scale(wind, k * 0.8f));
                q.v.y += 0.35f * dt;
                float ph = q.life * 0.9f + q.rot * 0.05f;
                q.v.x += std::sin(q.p.y * 1.3f + ph) * 0.45f * dt;
                q.v.z += std::cos(q.p.x * 1.1f - ph) * 0.45f * dt;
                break;
            }
            case PType::Spray:
                q.v = Vector3Scale(q.v, 1.0f - std::min(1.0f, 2.2f * dt));
                q.v.y -= kGravity * 0.45f * dt;
                break;
            case PType::Drop: {
                q.v = Vector3Scale(q.v, 1.0f - std::min(1.0f, 0.35f * dt));
                q.v.y -= kGravity * dt;
                float g = w.Height(q.p.x, q.p.z);
                if (q.p.y < g + 0.03f && q.v.y < 0) {
                    // hits the ground: a little crown of mist and the drop is gone
                    if (spawned.size() < 64 && rng.Chance(0.5f)) {
                        Particle s = q;
                        s.type = PType::Spray;
                        s.p.y = g + 0.05f;
                        s.v = {q.v.x * 0.15f, 0.6f, q.v.z * 0.15f};
                        s.size0 = 0.08f;
                        s.size1 = 0.4f;
                        s.life = 0;
                        s.maxLife = 0.35f;
                        s.col = Color{205, 214, 226, 110};
                        spawned.push_back(s);
                    }
                    q.life = q.maxLife;
                }
                break;
            }
            case PType::Flash:
                break;
            case PType::Ember:
                q.v = Vector3Scale(q.v, 1.0f - std::min(1.0f, 0.9f * dt));
                q.v.y -= 3.0f * dt;
                break;
            case PType::Debris: {
                if (q.resting) break;
                q.v.y -= kGravity * dt;
                q.v = Vector3Scale(q.v, 1.0f - std::min(1.0f, 0.08f * dt));  // air drag on a small stone
                float g = w.Height(q.p.x, q.p.z) + q.size0 * 0.3f;
                if (q.p.y < g && q.v.y < 0) {
                    // bounce: a chip keeps a little of its fall, loses most of its slide, and kicks off at a random
                    // angle because it lands on an edge; once it is slow it settles and lies there
                    q.p.y = g;
                    float e = rng.Range(0.18f, 0.45f);
                    float in = -q.v.y;
                    q.v.y = in * e;
                    q.v.x = q.v.x * 0.55f + rng.Range(-1.0f, 1.0f) * in * 0.18f;
                    q.v.z = q.v.z * 0.55f + rng.Range(-1.0f, 1.0f) * in * 0.18f;
                    q.rotVel = q.rotVel * 0.5f + rng.Range(-1.0f, 1.0f) * in * 120.0f;
                    if (in < 1.1f && q.v.x * q.v.x + q.v.z * q.v.z < 0.8f) {
                        q.resting = true;
                        q.v = {0, 0, 0};
                        q.rotVel = 0;
                    }
                }
                break;
            }
            case PType::Spark: {
                q.v.y -= kGravity * dt;
                q.v = Vector3Scale(q.v, 1.0f - std::min(1.0f, 0.6f * dt));
                float g = w.Height(q.p.x, q.p.z);
                if (q.p.y < g && q.v.y < 0) {
                    // sparks skip along the road: lively bounce, little loss of slide, and they shed a smaller spark
                    q.p.y = g;
                    q.v.y *= -rng.Range(0.3f, 0.55f);
                    q.v.x *= 0.82f;
                    q.v.z *= 0.82f;
                    if (spawned.size() < 64 && q.size0 > 0.08f && rng.Chance(0.35f)) {
                        Particle s = q;
                        s.size0 *= 0.6f;
                        s.size1 *= 0.6f;
                        s.v = {q.v.x * 0.7f + rng.Range(-1.5f, 1.5f), q.v.y * 1.2f, q.v.z * 0.7f + rng.Range(-1.5f, 1.5f)};
                        s.maxLife = std::max(0.08f, (q.maxLife - q.life) * 0.7f);
                        s.life = 0;
                        spawned.push_back(s);
                    }
                }
                break;
            }
            case PType::Flame:
                q.v = Vector3Scale(q.v, 1.0f - std::min(1.0f, 5.0f * dt));
                break;
        }
        q.p = Vector3Add(q.p, Vector3Scale(q.v, dt));
        q.rot += q.rotVel * dt;
        ++i;
    }
    for (const Particle& s : spawned)
        if (parts.size() < kMaxParticles) parts.push_back(s);
}

namespace {

inline unsigned char U8(float v) { return (unsigned char)Clampf(v, 0, 255); }

// one textured quad with a colour per corner (corners given in order around the quad)
void Quad(const Vector3 c[4], const Color k[4]) {
    static const float uv[4][2] = {{0, 0}, {1, 0}, {1, 1}, {0, 1}};
    for (int i = 0; i < 4; ++i) {
        rlColor4ub(k[i].r, k[i].g, k[i].b, k[i].a);
        rlTexCoord2f(uv[i][0], uv[i][1]);
        rlVertex3f(c[i].x, c[i].y, c[i].z);
    }
}

// a soft sprite stretched along its motion: `dir` is the world-space direction, `len` its full length
void Streak(const Camera3D& cam, Vector3 p, Vector3 dir, float len, float width, Color head, Color tail) {
    Vector3 toCam = Vector3Normalize(Vector3Subtract(cam.position, p));
    Vector3 side = Vector3CrossProduct(dir, toCam);
    float sl = Vector3Length(side);
    if (sl < 1e-4f) side = {1, 0, 0};
    else side = Vector3Scale(side, width / sl);
    Vector3 a = Vector3Add(p, Vector3Scale(dir, width * 0.5f));
    Vector3 b = Vector3Subtract(p, Vector3Scale(dir, len));
    Vector3 c[4] = {Vector3Subtract(b, side), Vector3Subtract(a, side), Vector3Add(a, side), Vector3Add(b, side)};
    Color k[4] = {tail, head, head, tail};
    Quad(c, k);
}

// the colour of a spark as it cools: white-hot, yellow, orange, then a dull red
Color SparkColor(float t, float a) {
    float r = 255, g, b;
    if (t < 0.2f) { float u = t / 0.2f; g = 250 - 50 * u; b = 220 - 140 * u; }
    else if (t < 0.6f) { float u = (t - 0.2f) / 0.4f; g = 200 - 90 * u; b = 80 - 55 * u; }
    else { float u = (t - 0.6f) / 0.4f; r = 255 - 80 * u; g = 110 - 80 * u; b = 25 - 15 * u; }
    return Color{U8(r), U8(g), U8(b), U8(a * 255)};
}

}  // namespace

void Effects::Draw(const Camera3D& cam, Texture2D smoke, Vector3 light) {
    Matrix view = GetCameraMatrix(cam);
    Vector3 camR{view.m0, view.m4, view.m8}, camU{view.m1, view.m5, view.m9};
    rlDisableBackfaceCulling();

    // stone chips: small irregular solids, tumbling, lit per face by the sun (opaque, so they write depth)
    {
        rlSetTexture(rlGetTextureIdDefault());
        rlBegin(RL_TRIANGLES);
        static const Vector3 kV[6] = {{1, 0, 0}, {-1, 0, 0}, {0, 1, 0}, {0, -1, 0}, {0, 0, 1}, {0, 0, -1}};
        static const int kF[8][3] = {{0, 2, 4}, {4, 2, 1}, {1, 2, 5}, {5, 2, 0}, {4, 3, 0}, {1, 3, 4}, {5, 3, 1}, {0, 3, 5}};
        for (const Particle& q : parts) {
            if (q.type != PType::Debris) continue;
            if (Vector3DistanceSqr(q.p, cam.position) > 70.0f * 70.0f) continue;
            float t = q.life / q.maxLife;
            float s = (q.size0 + (q.size1 - q.size0) * t) * 0.5f * (t > 0.85f ? (1.0f - t) / 0.15f : 1.0f);
            // a per-chip shape from its seed: flattened, elongated, never two alike
            unsigned seed = (unsigned)(q.size0 * 9973.0f) ^ (unsigned)(q.maxLife * 7919.0f);
            float sx = 0.7f + (seed % 7) * 0.08f, sy = 0.45f + ((seed / 7) % 5) * 0.08f, sz = 0.8f + ((seed / 35) % 6) * 0.07f;
            Vector3 axis = Vector3Normalize({std::sin(q.maxLife * 31.0f), 0.6f, std::cos(q.maxLife * 17.0f)});
            Matrix m = MatrixRotate(axis, q.rot * DEG2RAD);
            Vector3 v[6];
            for (int i = 0; i < 6; ++i) {
                Vector3 l{kV[i].x * sx * s, kV[i].y * sy * s, kV[i].z * sz * s};
                v[i] = Vector3Add(q.p, Vector3Transform(l, m));
            }
            for (const auto& f : kF) {
                Vector3 n = Vector3Normalize(Vector3CrossProduct(Vector3Subtract(v[f[1]], v[f[0]]), Vector3Subtract(v[f[2]], v[f[0]])));
                Vector3 c = Vector3Scale(Vector3Add(Vector3Add(v[f[0]], v[f[1]]), v[f[2]]), 1.0f / 3.0f);
                if (Vector3DotProduct(n, Vector3Subtract(c, q.p)) < 0) n = Vector3Negate(n);
                float sun = std::max(0.0f, Vector3DotProduct(n, sunDir));
                float sky = 0.5f + 0.5f * n.y;
                float k = 0.42f + 0.25f * sky;
                Color col{U8(q.col.r * (light.x * k + sunColor.x * sun * 0.75f)), U8(q.col.g * (light.y * k + sunColor.y * sun * 0.75f)),
                          U8(q.col.b * (light.z * k + sunColor.z * sun * 0.75f)), 255};
                rlColor4ub(col.r, col.g, col.b, 255);
                for (int j = 0; j < 3; ++j) rlVertex3f(v[f[j]].x, v[f[j]].y, v[f[j]].z);
            }
        }
        rlEnd();
        rlSetTexture(0);
        rlDrawRenderBatchActive();
    }

    order.clear();
    std::vector<float> dist(parts.size());
    for (size_t i = 0; i < parts.size(); ++i) {
        if (parts[i].type == PType::Debris) continue;
        order.push_back((int)i);
        dist[i] = Vector3DistanceSqr(parts[i].p, cam.position);
    }
    std::sort(order.begin(), order.end(), [&](int a, int b) { return dist[a] > dist[b]; });
    rlDisableDepthMask();
    auto additive = [](PType t) { return t == PType::Spark || t == PType::Flame || t == PType::Flash || t == PType::Ember; };
    rlSetTexture(smoke.id);
    rlBegin(RL_QUADS);
    for (int i : order) {
        const Particle& q = parts[i];
        if (additive(q.type)) continue;
        float t = q.life / q.maxLife;
        float a = q.col.a / 255.0f;
        if (q.type == PType::Drop) {
            // a falling droplet: a thin bright streak along its motion, lit by the sky with a glint of sun
            float sp = Vector3Length(q.v);
            if (sp < 0.01f) continue;
            Vector3 dir = Vector3Scale(q.v, 1.0f / sp);
            float glint = std::pow(std::max(0.0f, Vector3DotProduct(Vector3Normalize(Vector3Subtract(q.p, cam.position)), sunDir)), 8.0f);
            Color head{U8(q.col.r * (light.x + sunColor.x * glint)), U8(q.col.g * (light.y + sunColor.y * glint)),
                       U8(q.col.b * (light.z + sunColor.z * glint)), U8(a * 255 * (1.0f - t * t))};
            Color tail = head;
            tail.a = 0;
            Streak(cam, q.p, dir, Clampf(sp * 0.03f, 0.05f, 0.35f), q.size0, head, tail);
            continue;
        }
        float size = q.size0 + (q.size1 - q.size0) * std::sqrt(t);
        Vector3 scatterL{0, 0, 0};
        if (q.type == PType::Dust || q.type == PType::Spray) {
            // long soft tail so dust hangs in the air; looking toward the sun it lights up (forward scattering)
            a *= SmoothStep(0.0f, 0.08f, t) * std::pow(1.0f - t, 1.75f);
            Vector3 vd = Vector3Normalize(Vector3Subtract(q.p, cam.position));
            float fwd = std::max(0.0f, Vector3DotProduct(vd, sunDir));
            float scatter = std::pow(fwd, 6.0f) * 1.3f + std::pow(fwd, 2.0f) * 0.25f;
            scatterL = Vector3Scale(sunColor, scatter);
        }
        // lit smoke: every corner of the puff gets a normal bulging out of a sphere around its centre, so the side
        // facing the sun is bright and the far side falls into its own shadow (thick puffs shade more)
        Vector3 toCam = Vector3Normalize(Vector3Subtract(cam.position, q.p));
        float ang = q.rot * DEG2RAD, ca = std::cos(ang), sa = std::sin(ang);
        Vector3 ax = Vector3Add(Vector3Scale(camR, ca), Vector3Scale(camU, sa));
        Vector3 ay = Vector3Subtract(Vector3Scale(camU, ca), Vector3Scale(camR, sa));
        float h = size * 0.5f;
        static const float cs[4][2] = {{-1, 1}, {1, 1}, {1, -1}, {-1, -1}};
        float thick = Clampf(a * 1.6f, 0.0f, 1.0f);
        Vector3 c[4];
        Color k[4];
        for (int j = 0; j < 4; ++j) {
            Vector3 off = Vector3Add(Vector3Scale(ax, cs[j][0] * h), Vector3Scale(ay, cs[j][1] * h));
            c[j] = Vector3Add(q.p, off);
            Vector3 n = Vector3Normalize(Vector3Add(Vector3Scale(Vector3Normalize(off), 0.8f), Vector3Scale(toCam, 0.6f)));
            float wrap = Vector3DotProduct(n, sunDir) * 0.5f + 0.5f;
            float sh = 1.0f + thick * (wrap * 0.5f - 0.32f);
            float up = 0.94f + 0.12f * n.y;
            k[j] = Color{U8(q.col.r * (light.x * sh * up + scatterL.x)), U8(q.col.g * (light.y * sh * up + scatterL.y)),
                         U8(q.col.b * (light.z * sh * up + scatterL.z)), U8(a * 255)};
        }
        Quad(c, k);
    }
    rlEnd();
    rlDrawRenderBatchActive();
    BeginBlendMode(BLEND_ADDITIVE);
    rlSetTexture(smoke.id);
    rlBegin(RL_QUADS);
    for (int i : order) {
        const Particle& q = parts[i];
        if (!additive(q.type)) continue;
        float t = q.life / q.maxLife;
        if (q.type == PType::Spark) {
            // a hot streak whose length follows its speed (the eye's own motion blur), cooling as it flies
            float sp = Vector3Length(q.v);
            Vector3 dir = sp > 0.01f ? Vector3Scale(q.v, 1.0f / sp) : Vector3{0, 1, 0};
            Color head = SparkColor(t, 1.0f - t * 0.6f), tail = SparkColor(std::min(1.0f, t + 0.15f), 0.0f);
            float width = std::max(0.02f, (q.size0 + (q.size1 - q.size0) * t) * 0.32f);
            Streak(cam, q.p, dir, Clampf(sp * 0.045f, 0.06f, 0.9f), width, head, tail);
            continue;
        }
        float size = q.size0 + (q.size1 - q.size0) * t;
        Color col = q.col;
        float fade = q.type == PType::Flash ? (1.0f - t) * (1.0f - t) : q.type == PType::Ember ? (1.0f - t * t) : (1.0f - t);
        col.a = (unsigned char)(col.a * fade);
        float ang = q.rot * DEG2RAD, ca = std::cos(ang), sa = std::sin(ang);
        Vector3 ax = Vector3Scale(Vector3Add(Vector3Scale(camR, ca), Vector3Scale(camU, sa)), size * 0.5f);
        Vector3 ay = Vector3Scale(Vector3Subtract(Vector3Scale(camU, ca), Vector3Scale(camR, sa)), size * 0.5f);
        Vector3 c[4] = {Vector3Add(Vector3Subtract(q.p, ax), ay), Vector3Add(Vector3Add(q.p, ax), ay),
                        Vector3Subtract(Vector3Add(q.p, ax), ay), Vector3Subtract(Vector3Subtract(q.p, ax), ay)};
        Color k[4] = {col, col, col, col};
        Quad(c, k);
    }
    rlEnd();
    rlDrawRenderBatchActive();
    rlSetTexture(0);
    EndBlendMode();
    rlEnableDepthMask();
    rlEnableBackfaceCulling();
}

void Effects::Skid(int wheel, Vector3 p, Vector3 side, float intensity, bool active, Color tone) {
    Trail& t = trails[wheel];
    if (!active || intensity < 0.18f) {
        t.active = false;
        return;
    }
    const float halfW = 0.13f;
    Vector3 lift{0, 0.09f, 0};
    Vector3 l = Vector3Add(Vector3Add(p, Vector3Scale(side, -halfW)), lift);
    Vector3 r = Vector3Add(Vector3Add(p, Vector3Scale(side, halfW)), lift);
    if (!t.active) {
        t.active = true;
        t.l = l; t.r = r; t.p = p; t.intensity = intensity;
        return;
    }
    // rolling tracks (low intensity) are laid in longer pieces than real slides
    float minStep = intensity < 0.4f ? 1.1f : 0.5f;
    if (Vector3DistanceSqr(t.p, p) < minStep * minStep) return;
    if (Vector3DistanceSqr(t.p, p) > 16.0f) {  // teleported / reset
        t.l = l; t.r = r; t.p = p;
        return;
    }
    SkidQuad q;
    q.a0 = t.l; q.a1 = t.r; q.b0 = l; q.b1 = r;
    float a = Sat((intensity + t.intensity) * 0.5f) * 0.55f;
    q.c = Color{tone.r, tone.g, tone.b, (unsigned char)(a * 255)};
    if (skids.size() < kMaxSkids) skids.push_back(q);
    else { skids[skidHead] = q; skidHead = (skidHead + 1) % kMaxSkids; }
    t.l = l; t.r = r; t.p = p; t.intensity = intensity;
}

void Effects::DrawSkids(Vector3 camPos) const {
    if (skids.empty()) return;
    rlDisableBackfaceCulling();
    rlDisableDepthMask();
    rlSetTexture(rlGetTextureIdDefault());
    rlBegin(RL_QUADS);
    int batch = 0;
    for (const SkidQuad& q : skids) {
        float dx = q.a0.x - camPos.x, dz = q.a0.z - camPos.z;
        if (dx * dx + dz * dz > 160.0f * 160.0f) continue;
        if (++batch == 400) {  // keep within the GLES batch limit
            batch = 0;
            rlEnd();
            rlDrawRenderBatchActive();
            rlBegin(RL_QUADS);
        }
        rlColor4ub(q.c.r, q.c.g, q.c.b, q.c.a);
        rlVertex3f(q.a0.x, q.a0.y, q.a0.z);
        rlVertex3f(q.b0.x, q.b0.y, q.b0.z);
        rlVertex3f(q.b1.x, q.b1.y, q.b1.z);
        rlVertex3f(q.a1.x, q.a1.y, q.a1.z);
    }
    rlEnd();
    rlSetTexture(0);
    rlDrawRenderBatchActive();
    rlEnableDepthMask();
    rlEnableBackfaceCulling();
}

}  // namespace rally
