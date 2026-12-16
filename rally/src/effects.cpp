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
    q.maxLife = life * r.Range(0.75f, 1.25f) * (type == PType::Dust ? linger : 1.0f);
    q.size0 = size0;
    q.size1 = size1;
    q.rot = r.Range(0, 360);
    q.rotVel = r.Range(-40, 40);
    q.col = c;
    q.type = type;
    parts.push_back(q);
}

void Effects::Update(float dt, const World& w) {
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
                // settle into the breeze: velocity relaxes toward the wind, slight buoyancy
                float k = std::min(1.0f, 1.6f * dt);
                q.v = Vector3Add(Vector3Scale(q.v, 1.0f - k), Vector3Scale(wind, k * 0.8f));
                q.v.y += 0.35f * dt;
                break;
            }
            case PType::Spray:
                q.v = Vector3Scale(q.v, 1.0f - std::min(1.0f, 2.2f * dt));
                q.v.y -= kGravity * 0.45f * dt;
                break;
            case PType::Flash:
                break;
            case PType::Ember:
                q.v = Vector3Scale(q.v, 1.0f - std::min(1.0f, 0.9f * dt));
                q.v.y -= 3.0f * dt;
                break;
            case PType::Debris:
            case PType::Spark: {
                q.v.y -= kGravity * dt;
                float g = w.Height(q.p.x, q.p.z);
                if (q.p.y < g && q.v.y < 0) {
                    q.p.y = g;
                    q.v.y *= -0.35f;
                    q.v.x *= 0.6f;
                    q.v.z *= 0.6f;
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
}

void Effects::Draw(const Camera3D& cam, Texture2D smoke, Vector3 light) {
    order.resize(parts.size());
    std::vector<float> dist(parts.size());
    for (size_t i = 0; i < parts.size(); ++i) {
        order[i] = (int)i;
        dist[i] = Vector3DistanceSqr(parts[i].p, cam.position);
    }
    std::sort(order.begin(), order.end(), [&](int a, int b) { return dist[a] > dist[b]; });
    Rectangle src{0, 0, (float)smoke.width, (float)smoke.height};
    rlDisableDepthMask();
    auto lightColor = [&](Color c, float a) {
        return Color{(unsigned char)Clampf(c.r * light.x, 0, 255), (unsigned char)Clampf(c.g * light.y, 0, 255),
                     (unsigned char)Clampf(c.b * light.z, 0, 255), (unsigned char)Clampf(a * 255, 0, 255)};
    };
    auto additive = [](PType t) { return t == PType::Spark || t == PType::Flame || t == PType::Flash || t == PType::Ember; };
    for (int i : order) {
        const Particle& q = parts[i];
        if (additive(q.type)) continue;
        float t = q.life / q.maxLife;
        float size = q.size0 + (q.size1 - q.size0) * std::sqrt(t);
        float a = q.col.a / 255.0f;
        Color c;
        if (q.type == PType::Dust || q.type == PType::Spray) {
            // long soft tail so dust hangs in the air; looking toward the sun it lights up (forward scattering)
            a *= SmoothStep(0.0f, 0.08f, t) * std::pow(1.0f - t, 1.75f);
            Vector3 view = Vector3Normalize(Vector3Subtract(q.p, cam.position));
            float fwd = std::max(0.0f, Vector3DotProduct(view, sunDir));
            float scatter = std::pow(fwd, 6.0f) * 1.3f + std::pow(fwd, 2.0f) * 0.25f;
            Vector3 l = Vector3Add(light, Vector3Scale(sunColor, scatter));
            c = Color{(unsigned char)Clampf(q.col.r * l.x, 0, 255), (unsigned char)Clampf(q.col.g * l.y, 0, 255),
                      (unsigned char)Clampf(q.col.b * l.z, 0, 255), (unsigned char)Clampf(a * 255, 0, 255)};
        } else {
            c = lightColor(q.col, a);
        }
        DrawBillboardPro(cam, smoke, src, q.p, {0, 1, 0}, {size, size}, {size * 0.5f, size * 0.5f}, q.rot, c);
    }
    rlDrawRenderBatchActive();
    BeginBlendMode(BLEND_ADDITIVE);
    for (int i : order) {
        const Particle& q = parts[i];
        if (!additive(q.type)) continue;
        float t = q.life / q.maxLife;
        float size = q.size0 + (q.size1 - q.size0) * t;
        Color c = q.col;
        float fade = q.type == PType::Flash ? (1.0f - t) * (1.0f - t) : q.type == PType::Ember ? (1.0f - t * t) : (1.0f - t);
        c.a = (unsigned char)(c.a * fade);
        DrawBillboardPro(cam, smoke, src, q.p, {0, 1, 0}, {size, size}, {size * 0.5f, size * 0.5f}, q.rot, c);
    }
    EndBlendMode();
    rlEnableDepthMask();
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
