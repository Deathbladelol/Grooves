// Dustline Rally - city traffic for free roam: everyday cars that keep to their lane, slow for bends and queue behind
// whatever is in front of them, the player included. They give when they are hit, then carry on.
#pragma once

#include <vector>

#include "car.hpp"
#include "mesh_builder.hpp"
#include "renderer.hpp"
#include "world.hpp"

namespace rally {

class Traffic {
public:
    struct Item { float s, dir, v, cruise; int model; float hold = 0; Vector3 off{}, pos{}; float yaw = 0, kick = 0; };
#if defined(DUSTLINE_LIGHT)
    static constexpr int kCars = 12;
#else
    static constexpr int kCars = 26;
#endif
    static constexpr int kModels = 7;

    void Unload() {
        for (int i = 0; i < kModels; ++i) {
            if (matt[i].vboId) UnloadMesh(matt[i]);
            if (shiny[i].vboId) UnloadMesh(shiny[i]);
            matt[i] = shiny[i] = Mesh{};
        }
        items.clear();
    }
    void Build(const World& w, uint32_t seed) {
        Unload();
        static const Color paint[kModels] = {Rgb(196, 198, 202), Rgb(34, 35, 38), Rgb(132, 24, 26), Rgb(30, 58, 112), Rgb(222, 176, 40), Rgb(228, 228, 224), Rgb(92, 98, 104)};
        static const int kind[kModels] = {0, 0, 1, 1, 0, 2, 0};
        for (int i = 0; i < kModels; ++i) {
            MeshBuilder a, b;
            BuildCityCar(a, b, MatrixIdentity(), paint[i], kind[i]);
            matt[i] = a.Build();
            shiny[i] = b.Build();
        }
        Rng rng(seed);
        float L = w.TrackLength();
        for (int i = 0; i < kCars; ++i) {
            Item t{};
            t.dir = i & 1 ? 1.0f : -1.0f;
            t.s = L * (i / 2 + rng.Range(0.1f, 0.7f)) / (kCars / 2);
            t.cruise = rng.Range(9.5f, 13.5f);
            t.v = t.cruise;
            t.model = rng.Int(0, kModels - 1);
            Place(w, t);
            items.push_back(t);
        }
    }
    // player: where the player stands or drives; he is given way to like any other car. car = null when on foot.
    void Update(const World& w, Vector3 player, Car* car, float dt) {
        if (items.empty()) return;
        const float L = w.TrackLength(), lane = w.roadHalfWidth * 0.48f;
        int hint = -1;
        float ps = 0, pl = 99;
        w.TrackCoords(player, hint, ps, pl);
        for (size_t i = 0; i < items.size(); ++i) {
            Item& t = items[i];
            float gap = 1e9f, lead = 0;
            auto ahead = [&](float s2) {
                float d = std::fmod((s2 - t.s) * t.dir, L);
                return d < 0 ? d + L : d;
            };
            for (size_t k = 0; k < items.size(); ++k) {
                if (k == i || items[k].dir != t.dir) continue;
                float d = ahead(items[k].s);
                if (d < gap) { gap = d; lead = items[k].v; }
            }
            if (std::fabs(pl - t.dir * lane) < (car ? 2.1f : 1.8f)) {
                float d = ahead(ps), pv = car ? Vector3DotProduct(car->vel, Vector3Scale(w.TangentAt(ps), t.dir)) : 0.0f;
                if (d < gap && d < 60.0f) { gap = d; lead = std::max(0.0f, pv); }
            }
            float bend = 0;
            for (int k = 0; k < 5; ++k) bend = std::max(bend, std::fabs(w.Sample((int)((t.s + t.dir * k * 7.0f) / w.SampleSpacing())).curv));
            float want = std::min(t.cruise, std::sqrt(3.2f / std::max(bend, 1e-3f)));
            want = std::min(want, std::max(0.0f, lead * 0.9f + (gap - 7.5f) * 0.55f));
            if (t.hold > 0) { t.hold -= dt; want = 0; }
            t.v += Clampf(want - t.v, -7.5f * dt, 2.2f * dt);
            t.v = std::max(0.0f, t.v);
            t.s = std::fmod(t.s + t.dir * t.v * dt + L, L);
            float back = t.hold > 0 ? 0.0f : std::min(1.0f, dt * 0.7f);
            t.off = Vector3Scale(t.off, 1.0f - back);
            t.kick *= 1.0f - back;
            Place(w, t);
            if (car && Vector3DistanceSqr(car->pos, t.pos) < 30.0f) {
                Vector3 f{std::sin(t.yaw), 0, std::cos(t.yaw)};
                proxy.Reset({t.pos.x, car->pos.y, t.pos.z}, f);
                proxy.pos = {t.pos.x, car->pos.y, t.pos.z};
                proxy.vel = Vector3Scale(f, t.v);
                Vector3 p0 = proxy.pos;
                float hit = Car::CollideCars(*car, proxy);
                Vector3 moved = Vector3Subtract(proxy.pos, p0);
                moved.y = 0;
                if (Vector3Length(moved) > 1e-4f) {
                    Vector3 slide = Vector3Subtract(proxy.vel, Vector3Scale(f, Vector3DotProduct(proxy.vel, f)));
                    slide.y = 0;
                    t.off = Vector3Add(t.off, Vector3Add(moved, Vector3Scale(slide, dt * 3.0f)));
                    float m = Vector3Length(t.off);
                    if (m > 2.2f) t.off = Vector3Scale(t.off, 2.2f / m);
                    t.v = std::max(0.0f, std::min(14.0f, Vector3DotProduct(proxy.vel, f)));
                    t.kick = Clampf(t.kick + proxy.angVel.y * dt * 4.0f, -0.35f, 0.35f);
                    if (hit > 1.0f) { t.hold = 2.5f; car->impact = std::max(car->impact, hit); }
                    Place(w, t);
                }
            }
        }
    }
    void Draw(Renderer& r, Vector3 eye, float range) const {
        for (const Item& t : items) {
            if (Vector3DistanceSqr(t.pos, eye) > range * range) continue;
            Matrix xf = MatrixMultiply(MatrixRotateY(t.yaw), MatrixTranslate(t.pos.x, t.pos.y, t.pos.z));
            r.Draw(matt[t.model], MatKind::Prop, xf);
            r.Draw(shiny[t.model], MatKind::Glass, xf);
        }
    }
    void Solids(Vector3 near, std::vector<Vector3>& out) const {  // x, radius, z
        for (const Item& t : items) {
            if (Vector3DistanceSqr(t.pos, near) > 100.0f) continue;
            for (int k = -1; k <= 1; ++k) out.push_back({t.pos.x + std::sin(t.yaw) * k * 1.35f, 0.92f, t.pos.z + std::cos(t.yaw) * k * 1.35f});
        }
    }
    const std::vector<Item>& Items() const { return items; }

private:
    void Place(const World& w, Item& t) const {
        t.pos = Vector3Add(w.PointAt(t.s, t.dir * w.roadHalfWidth * 0.48f), t.off);
        t.pos.y = w.Height(t.pos.x, t.pos.z) + 0.02f;
        Vector3 tan = w.TangentAt(t.s);
        t.yaw = std::atan2(tan.x * t.dir, tan.z * t.dir) + t.kick;
    }
    std::vector<Item> items;
    Mesh matt[kModels]{}, shiny[kModels]{};
    Car proxy;
};

}  // namespace rally
