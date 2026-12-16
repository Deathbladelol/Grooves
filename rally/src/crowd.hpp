// Dustline Rally - animated spectators: idle shuffling, cheering as cars approach, jumping back from cars
// that come close, flags waving, camera flashes at night. Nearby people are rebuilt into one dynamic mesh
// each frame; far ones are not drawn (fog hides them).
#pragma once

#include "mesh_builder.hpp"
#include "world.hpp"

#include <vector>

namespace rally {

class Crowd {
public:
    static constexpr int kMaxVerts = 60000;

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
            if (!near || (int)mb.Count() > kMaxVerts - 400) continue;
            float t = time + s.phase;
            float hop = s.cheer * std::max(0.0f, std::sin(t * 9.0f)) * 0.12f + s.scare * std::fabs(std::sin(t * 6.0f)) * 0.25f;
            Vector3 base = Vector3Add(p.pos, Vector3Scale(p.away, s.back));
            base.y += hop;
            float lean = -s.scare * 0.25f;  // flinch away
            Matrix xf = MatrixMultiply(MatrixRotateX(lean), MatrixMultiply(MatrixRotateY(p.yaw + std::sin(t * 0.7f) * 0.15f), MatrixTranslate(base.x, base.y, base.z)));
            float sc = p.scale;
            Color legs = Rgb(40, 44, 60);
            mb.Box({-0.1f, 0.42f * sc, 0}, {0.08f, 0.42f * sc, 0.09f}, legs, &xf);
            mb.Box({0.1f, 0.42f * sc, 0}, {0.08f, 0.42f * sc, 0.09f}, legs, &xf);
            mb.Box({0, 1.12f * sc, 0}, {0.23f, 0.3f * sc, 0.13f}, p.jacket, &xf);
            mb.Box({0, 1.56f * sc, 0}, {0.11f, 0.13f, 0.11f}, p.skin, &xf);
            // arms: down when calm, up and waving when cheering, covering the face when scared
            for (int side = -1; side <= 1; side += 2) {
                float raise = std::max(s.cheer, s.scare) * (side > 0 || !p.hasFlag ? 1.0f : 0.6f);
                float wave = std::sin(t * 10.0f + side) * 0.35f * s.cheer;
                float ang = raise * 2.6f + wave;
                Matrix arm = MatrixMultiply(MatrixTranslate(0, -0.28f * sc, 0), MatrixRotateZ(side * ang));
                arm = MatrixMultiply(arm, MatrixTranslate(side * 0.29f, 1.38f * sc, 0));
                arm = MatrixMultiply(arm, xf);
                mb.Box({0, 0, 0}, {0.06f, 0.28f * sc, 0.06f}, p.jacket, &arm);
                if (side > 0 && p.hasFlag) {
                    Matrix fl = MatrixMultiply(MatrixTranslate(0, -0.55f * sc, 0), MatrixMultiply(MatrixRotateZ(side * ang), MatrixTranslate(side * 0.29f, 1.38f * sc, 0)));
                    fl = MatrixMultiply(fl, xf);
                    mb.Box({0, -0.9f, 0}, {0.02f, 0.9f, 0.02f}, Rgb(80, 80, 80), &fl);
                    float flap = std::sin(t * 7.0f) * 0.4f;
                    Matrix cloth = MatrixMultiply(MatrixRotateY(flap), MatrixTranslate(0, -1.65f, 0));
                    cloth = MatrixMultiply(cloth, fl);
                    mb.Box({0.32f, 0, 0}, {0.3f, 0.2f, 0.01f}, p.flag, &cloth);
                }
            }
        }
        int n = std::min((int)mb.Count(), kMaxVerts);
        verts.resize((size_t)n * 3);
        norms.resize((size_t)n * 3);
        cols.resize((size_t)n * 4);
        for (int i = 0; i < n; ++i) {
            verts[i * 3] = mb.pos[i].x; verts[i * 3 + 1] = mb.pos[i].y; verts[i * 3 + 2] = mb.pos[i].z;
            norms[i * 3] = mb.nrm[i].x; norms[i * 3 + 1] = mb.nrm[i].y; norms[i * 3 + 2] = mb.nrm[i].z;
            cols[i * 4] = mb.col[i].r; cols[i * 4 + 1] = mb.col[i].g; cols[i * 4 + 2] = mb.col[i].b; cols[i * 4 + 3] = 255;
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
    MeshBuilder mb;
    Mesh mesh{};
    bool ready = false;
    std::vector<float> verts, norms;
    std::vector<unsigned char> cols;
};

}  // namespace rally
