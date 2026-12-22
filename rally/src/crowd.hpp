// Dustline Rally - animated spectators: idle shuffling, cheering as cars approach, jumping back from cars
// that come close, flags waving, camera flashes at night. Nearby people are rebuilt into one dynamic mesh
// each frame; far ones are not drawn (fog hides them).
#pragma once

#include "human.hpp"
#include "mesh_builder.hpp"
#include "world.hpp"

#include <vector>

namespace rally {

class Crowd {
public:
#if defined(DUSTLINE_LIGHT)
    static constexpr int kMaxVerts = 200000;
    static constexpr float kNearRange = 5.0f, kMidRange = 15.0f;
#else
    static constexpr int kMaxVerts = 260000;
    static constexpr float kNearRange = 9.0f, kMidRange = 26.0f;
#endif

    void Reset(const World& w) {
        state.assign(w.people.size(), State{});
        Rng r(77);
        for (State& s : state) s.phase = r.Range(0.0f, 100.0f);
        if (!ready) {
            mesh = Mesh{};
            mesh.vertexCount = kMaxVerts;
            mesh.triangleCount = kMaxVerts / 3;
            mesh.vertices = (float*)MemAlloc(sizeof(float) * 3 * kMaxVerts);
            mesh.normals = (float*)MemAlloc(sizeof(float) * 3 * kMaxVerts);
            mesh.texcoords = (float*)MemAlloc(sizeof(float) * 2 * kMaxVerts);
            mesh.colors = (unsigned char*)MemAlloc(4 * kMaxVerts);
            UploadMesh(&mesh, true);
            ready = true;
        }
        mesh.vertexCount = 0;
    }
    void Unload() {
        if (ready) UnloadMesh(mesh);
        ready = false;
    }

    // cars: positions and velocities of every car on the stage. flashes: filled with camera-flash positions this frame.
    void Update(const World& w, const std::vector<Vector3>& carPos, const std::vector<Vector3>& carVel, Vector3 camPos, float time, float dt,
                bool night, std::vector<Vector3>& flashes) {
        if (!ready || state.size() != w.people.size()) return;
        mb.Clear();
        for (size_t i = 0; i < w.people.size(); ++i) {
            const World::Person& p = w.people[i];
            State& s = state[i];
            float dx = p.pos.x - camPos.x, dz = p.pos.z - camPos.z;
            bool near = dx * dx + dz * dz < 95.0f * 95.0f;
            // nearest car and whether it is coming this way fast
            float best = 1e9f, closing = 0;
            for (size_t c = 0; c < carPos.size(); ++c) {
                Vector3 d = Vector3Subtract(p.pos, carPos[c]);
                d.y = 0;
                float dist = Vector3Length(d);
                if (dist < best) {
                    best = dist;
                    closing = dist > 0.1f ? Vector3DotProduct(carVel[c], Vector3Scale(d, 1.0f / dist)) : 0.0f;
                }
            }
            float cheer = Sat(1.0f - (best - 15.0f) / 55.0f);
            float scare = Sat(1.0f - (best - 4.0f) / 12.0f) * Sat(closing / 12.0f + 0.3f);
            s.cheer += (cheer - s.cheer) * std::min(1.0f, dt * 3.0f);
            s.scare = std::max(scare, s.scare - dt * 0.6f);
            s.back += ((s.scare > 0.3f ? 1.2f : 0.0f) - s.back) * std::min(1.0f, dt * (s.scare > 0.3f ? 6.0f : 0.5f));
            if (night && p.camera && cheer > 0.4f && best < 45.0f) {
                s.flashT -= dt;
                if (s.flashT <= 0) {
                    s.flashT = 0.6f + std::fmod(s.phase * 7.3f, 1.4f);
                    if (near) flashes.push_back(Vector3Add(p.pos, {0, 1.6f * p.scale, 0}));
                }
            }
            if (!near || (int)mb.Count() > kMaxVerts - 42000) continue;
            float t = time + s.phase;
            float hop = s.cheer * std::max(0.0f, std::sin(t * 9.0f)) * 0.12f + s.scare * std::fabs(std::sin(t * 6.0f)) * 0.25f;
            Vector3 base = Vector3Add(p.pos, Vector3Scale(p.away, s.back));
            base.y += hop;
            float lean = -s.scare * 0.25f;  // flinch away
            Matrix xf = MatrixMultiply(MatrixRotateX(lean), MatrixMultiply(MatrixRotateY(p.yaw + std::sin(t * 0.7f) * 0.15f), MatrixTranslate(base.x, base.y, base.z)));
            float sc = p.scale;
            bool detailed = dx * dx + dz * dz < kMidRange * kMidRange;
            HumanLook look = HumanLookFrom((uint32_t)i, p.jacket, p.skin, sc);
            HumanPose pose;
            // weight shifts from foot to foot while idle; arms up and waving when cheering; covering up when scared
            float shift = std::sin(t * 0.9f) * 0.06f * (1.0f - s.cheer);
            pose.legPitch[0] = shift; pose.legPitch[1] = -shift;
            pose.knee[0] = 0.05f + std::max(0.0f, shift) * 1.5f + s.scare * 0.5f;
            pose.knee[1] = 0.05f + std::max(0.0f, -shift) * 1.5f + s.scare * 0.5f;
            for (int side = 0; side < 2; ++side) {
                float sgn = side == 0 ? -1.0f : 1.0f;
                float raise = s.cheer * (side == 1 || !p.hasFlag ? 1.0f : 0.6f);
                float wave = std::sin(t * 10.0f + sgn) * 0.35f * s.cheer;
                pose.armRoll[side] = 0.1f + raise * 2.5f + wave;
                pose.armPitch[side] = 0.05f + s.scare * 1.25f + 0.1f * std::sin(t * 0.8f + sgn);
                pose.elbow[side] = 0.25f + s.scare * 1.7f + raise * 0.35f;
            }
            pose.headYaw = std::sin(t * 0.37f) * 0.35f * (1.0f - s.cheer);
            HumanHands hh = BuildHuman(mb, xf, look, pose, detailed, dx * dx + dz * dz < kNearRange * kNearRange ? 1 : 0);
            if (p.hasFlag) {
                // a flag on a pole held in the right hand, flapping
                Vector3 h0 = hh.hand[1];
                Vector3 dir = Vector3Normalize(Vector3Add(hh.forearm[1], {0, 1.2f, 0}));
                Vector3 top = Vector3Add(h0, Vector3Scale(dir, 1.6f));
                mb.Cylinder(Vector3Subtract(h0, Vector3Scale(dir, 0.15f)), top, 0.015f, 0.012f, 4, Rgb(80, 80, 80), false, false);
                float flap = std::sin(t * 7.0f) * 0.4f;
                Vector3 side = Vector3Normalize(Vector3CrossProduct(dir, {std::cos(p.yaw + flap), 0, -std::sin(p.yaw + flap)}));
                if (Vector3Length(side) < 0.5f) side = {1, 0, 0};
                Vector3 across = Vector3Normalize(Vector3CrossProduct(side, dir));
                Vector3 a = top, b = Vector3Subtract(top, Vector3Scale(dir, 0.4f));
                Vector3 c2 = Vector3Add(b, Vector3Scale(across, 0.62f + 0.05f * std::sin(t * 9.0f)));
                Vector3 d2 = Vector3Add(a, Vector3Scale(across, 0.62f));
                Vector3 nn = side;
                mb.TriN(a, b, c2, nn, nn, nn, p.flag, p.flag, p.flag);
                mb.TriN(a, c2, d2, nn, nn, nn, p.flag, p.flag, p.flag);
                Vector3 nb = Vector3Negate(nn);
                mb.TriN(a, c2, b, nb, nb, nb, p.flag, p.flag, p.flag);
                mb.TriN(a, d2, c2, nb, nb, nb, p.flag, p.flag, p.flag);
            }
        }
        // people out walking: a steady stride along the pavement, stepping aside for a car that mounts the kerb
        const float total = w.walkers.empty() ? 1.0f : w.TrackLength();
        if (aside.size() != w.walkers.size()) aside.assign(w.walkers.size(), 0.0f);
        for (size_t i = 0; i < w.walkers.size(); ++i) {
            const World::Walker& k = w.walkers[i];
            float s = std::fmod(k.s + k.speed * time, total);
            if (s < 0) s += total;
            float side = k.lat > 0 ? 1.0f : -1.0f;
            Vector3 p = w.PointAt(s, k.lat);
            float dx = p.x - camPos.x, dz = p.z - camPos.z, d2 = dx * dx + dz * dz;
            if (d2 > 90.0f * 90.0f) continue;
            float want = 0;
            for (size_t c = 0; c < carPos.size(); ++c) {
                float ex = p.x - carPos[c].x, ez = p.z - carPos[c].z, e2 = ex * ex + ez * ez;
                float sp = carVel[c].x * carVel[c].x + carVel[c].z * carVel[c].z;
                if (e2 < 25.0f && sp > 1.0f) want = 1.0f;
            }
            aside[i] += (want - aside[i]) * std::min(1.0f, dt * (want > aside[i] ? 7.0f : 0.8f));
            float lat = k.lat + side * std::min(aside[i] * 1.4f, std::max(0.0f, w.roadHalfWidth + 4.45f - std::fabs(k.lat)));
            p = w.PointAt(s, lat);
            if ((int)mb.Count() > kMaxVerts - 42000) break;
            float ground = std::min(w.Height(p.x, p.z) + 0.015f, 0.145f);
            Vector3 tan = w.TangentAt(s);
            float yaw = std::atan2(tan.x, tan.z) + (k.speed < 0 ? kPi : 0.0f);
            HumanPose pose;
            float ph = (time + k.phase) * std::fabs(k.speed) / 0.74f * kPi;  // one step every 74 cm
            for (int e = 0; e < 2; ++e) {
                float q = ph + (e ? kPi : 0.0f), sw = std::sin(q);
                pose.legPitch[e] = sw * 0.42f;
                pose.knee[e] = 0.06f + 0.62f * std::max(0.0f, std::sin(q + 1.3f));
                pose.armPitch[e] = -sw * 0.36f + 0.03f;
                pose.armRoll[e] = 0.09f;
                pose.elbow[e] = 0.28f + 0.1f * std::max(0.0f, -sw);
            }
            pose.lean = 0.03f;
            pose.bob = std::fabs(std::cos(ph)) * 0.028f;
            pose.headYaw = std::sin(time * 0.31f + k.phase) * 0.22f;
            Matrix xf = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(p.x, ground, p.z));
            BuildHuman(mb, xf, HumanLookFrom((uint32_t)(i * 13 + 5), k.jacket, k.skin, k.scale), pose, d2 < kMidRange * kMidRange, d2 < kNearRange * kNearRange ? 1 : 0);
        }
        int n = std::min((int)mb.Count(), kMaxVerts);
        verts.resize((size_t)n * 3);
        norms.resize((size_t)n * 3);
        cols.resize((size_t)n * 4);
        for (int i = 0; i < n; ++i) {
            verts[i * 3] = mb.pos[i].x; verts[i * 3 + 1] = mb.pos[i].y; verts[i * 3 + 2] = mb.pos[i].z;
            norms[i * 3] = mb.nrm[i].x; norms[i * 3 + 1] = mb.nrm[i].y; norms[i * 3 + 2] = mb.nrm[i].z;
            cols[i * 4] = mb.col[i].r; cols[i * 4 + 1] = mb.col[i].g; cols[i * 4 + 2] = mb.col[i].b; cols[i * 4 + 3] = mb.col[i].a;
        }
        if (n > 0) {
            UpdateMeshBuffer(mesh, 0, verts.data(), n * 3 * (int)sizeof(float), 0);
            UpdateMeshBuffer(mesh, 2, norms.data(), n * 3 * (int)sizeof(float), 0);
            UpdateMeshBuffer(mesh, 3, cols.data(), n * 4, 0);
        }
        mesh.vertexCount = n;
        mesh.triangleCount = n / 3;
    }

    const Mesh& GetMesh() const { return mesh; }

private:
    struct State {
        float cheer = 0, scare = 0, back = 0, phase = 0, flashT = 0;
    };
    std::vector<State> state;
    std::vector<float> aside;  // how far each walker has stepped away from the road, 0..1
    MeshBuilder mb;
    Mesh mesh{};
    bool ready = false;
    std::vector<float> verts, norms;
    std::vector<unsigned char> cols;
};

}  // namespace rally
