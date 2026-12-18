// Dustline Rally - free roam: garage, walker, kiosk and event markers.
#include "freeroam.hpp"
#include "human.hpp"

#include "mesh_builder.hpp"
#include "rlgl.h"

namespace rally {

namespace {
const float kWallH = 5.2f;        // inside height of the garage
const float kDoorHalf = 6.2f;     // half width of the door opening
const float kBayX = 4.3f;         // bay centres either side of the middle
const float kBayZ = 0.6f;
const float kKioskZ = -6.2f;      // kiosk stands against the back wall, between the bays
const float kWalkerR = 0.32f;
}  // namespace

const char* FreeRoam::EventName(int e) {
    static const char* n[kEvCount] = {"STREET RACE", "TRACK RACE", "DRIFT COURSE", "RALLY STAGES"};
    return n[std::clamp(e, 0, kEvCount - 1)];
}

Color FreeRoam::EventColor(int e) {
    static const Color c[kEvCount] = {Rgb(255, 70, 160), Rgb(70, 170, 255), Rgb(255, 150, 30), Rgb(120, 230, 90)};
    return c[std::clamp(e, 0, kEvCount - 1)];
}

Vector3 FreeRoam::BayPos(int bay) const { return g.ToWorld({bay == 0 ? -kBayX : kBayX, 0.0f, kBayZ}); }
Vector3 FreeRoam::KioskPos() const { return g.ToWorld({0.0f, 0.0f, kKioskZ}); }

bool FreeRoam::InsideGarage(Vector3 p, float margin) const {
    if (!ready) return false;
    Vector3 l = g.ToLocal(p);
    return std::fabs(l.x) < g.halfW + margin && l.z > -g.halfD - margin && l.z < g.halfD + margin;
}

void FreeRoam::Unload() {
    if (!ready) return;
    for (Mesh* m : {&shell, &roof, &lights, &props})
        if (m->vertexCount > 0) UnloadMesh(*m);
    if (walker.vaoId || walker.vboId) UnloadMesh(walker);
    shell = roof = lights = props = walker = Mesh{};
    markers.clear();
    wallA.clear();
    wallB.clear();
    ready = false;
}

void FreeRoam::Build(World& w) {
    Unload();
    if (!w.garage.on) return;
    g = w.garage;
    const float W = g.halfW, D = g.halfD;
    const float t = 0.25f;  // wall thickness
    Matrix xf = MatrixMultiply(MatrixRotateY(g.yaw), MatrixTranslate(g.pos.x, g.pos.y, g.pos.z));

    MeshBuilder sh, rf, gl, pr;
    Color outside = Rgb(92, 104, 120), inside = Rgb(214, 214, 210), floorC = Rgb(150, 154, 160), trim = Rgb(40, 42, 46);
    // floor slab (stands a little above the flattened lot) and the driveway out to the road
    sh.Box({0, -0.2f, 0}, {W + 0.6f, 0.26f, D + 0.6f}, floorC, &xf);
    sh.Box({0, -0.25f, D + g.driveLen * 0.5f + 0.5f}, {kDoorHalf - 0.2f, 0.27f, g.driveLen * 0.5f + 0.6f}, Rgb(96, 98, 102), &xf);
    // painted bay lines and a stripe down the middle
    for (int b = 0; b < 2; ++b) {
        float cx = b == 0 ? -kBayX : kBayX;
        for (int e = -1; e <= 1; e += 2) sh.Box({cx + e * 1.75f, 0.065f, kBayZ}, {0.06f, 0.01f, 3.0f}, Rgb(236, 196, 40), &xf);
        sh.Box({cx, 0.065f, kBayZ - 3.0f}, {1.8f, 0.01f, 0.06f}, Rgb(236, 196, 40), &xf);
    }
    // walls: outer skin in corrugated blue-grey, inner skin painted light
    // in = unit vector (local) pointing into the building: a thin light panel lines that face
    auto wall = [&](Vector3 c, Vector3 h, Vector3 in) {
        sh.Box(c, h, outside, &xf);
        Vector3 pc = Vector3Add(c, {in.x * (h.x + 0.01f), 0, in.z * (h.z + 0.01f)});
        Vector3 ph{in.x != 0 ? 0.01f : h.x - t, h.y, in.z != 0 ? 0.01f : h.z - t};
        sh.Box(pc, ph, inside, &xf);
        // dark skirting along the floor
        sh.Box(Vector3Add(pc, {in.x * 0.02f, -h.y + 0.12f, in.z * 0.02f}), {ph.x, 0.12f, ph.z}, trim, &xf);
    };
    wall({0, kWallH * 0.5f, -D}, {W + t, kWallH * 0.5f, t}, {0, 0, 1});
    wall({-W, kWallH * 0.5f, 0}, {t, kWallH * 0.5f, D}, {1, 0, 0});
    wall({W, kWallH * 0.5f, 0}, {t, kWallH * 0.5f, D}, {-1, 0, 0});
    float sideW = (W - kDoorHalf) * 0.5f;
    wall({-(kDoorHalf + sideW), kWallH * 0.5f, D}, {sideW + t, kWallH * 0.5f, t}, {0, 0, -1});
    wall({kDoorHalf + sideW, kWallH * 0.5f, D}, {sideW + t, kWallH * 0.5f, t}, {0, 0, -1});
    sh.Box({0, kWallH - 0.55f, D}, {kDoorHalf, 0.55f, t}, outside, &xf);        // lintel over the door
    sh.Box({0, kWallH - 0.35f, D + 0.45f}, {kDoorHalf + 0.2f, 0.35f, 0.3f}, trim, &xf);  // rolled-up door drum
    // corrugation ribs on the outside
    for (float x = -W; x <= W + 0.01f; x += 0.7f) sh.Box({x, kWallH * 0.5f, -D - t - 0.03f}, {0.05f, kWallH * 0.5f, 0.03f}, ColorScale(outside, 0.85f), &xf);
    for (float z = -D; z <= D + 0.01f; z += 0.7f) {
        sh.Box({-W - t - 0.03f, kWallH * 0.5f, z}, {0.03f, kWallH * 0.5f, 0.05f}, ColorScale(outside, 0.85f), &xf);
        sh.Box({W + t + 0.03f, kWallH * 0.5f, z}, {0.03f, kWallH * 0.5f, 0.05f}, ColorScale(outside, 0.85f), &xf);
    }
    // sign board over the door
    sh.Box({0, kWallH + 0.9f, D + 0.3f}, {4.2f, 0.75f, 0.12f}, Rgb(24, 26, 32), &xf);
    gl.Box({0, kWallH + 0.9f, D + 0.43f}, {3.8f, 0.12f, 0.02f}, Rgb(255, 170, 40), &xf);
    gl.Box({0, kWallH + 1.25f, D + 0.43f}, {3.8f, 0.05f, 0.02f}, Rgb(255, 230, 200), &xf);
    gl.Box({0, kWallH + 0.55f, D + 0.43f}, {3.8f, 0.05f, 0.02f}, Rgb(255, 230, 200), &xf);
    // roof (kept out of the shadow pass so the bays stay bright, as if lit by the light panels)
    rf.Box({0, kWallH + 0.15f, 0}, {W + t + 0.3f, 0.18f, D + t + 0.3f}, Rgb(70, 74, 80), &xf);
    rf.Box({0, kWallH - 0.04f, 0}, {W, 0.03f, D}, Rgb(228, 228, 226), &xf);
    for (int i = -1; i <= 1; ++i)
        for (int j = -1; j <= 1; j += 2) gl.Box({i * 5.6f, kWallH - 0.1f, j * 3.0f}, {1.4f, 0.03f, 0.35f}, Rgb(255, 250, 236), &xf);
    // back wall: tool chests, a workbench, tyre racks; a car lift post in each bay
    for (int k = -3; k <= 3; ++k) {
        if (k == 0) continue;
        float x = k * 1.25f + (k > 0 ? 0.6f : -0.6f);
        pr.Box({x, 0.55f, -D + 0.5f}, {0.55f, 0.55f, 0.3f}, k % 2 ? Rgb(196, 30, 30) : Rgb(40, 44, 52), &xf);
        for (int d = 0; d < 4; ++d) pr.Box({x, 0.25f + d * 0.25f, -D + 0.81f}, {0.48f, 0.02f, 0.01f}, Rgb(200, 200, 206), &xf);
    }
    pr.Box({-W + 0.6f, 0.95f, -2.0f}, {0.45f, 0.05f, 2.2f}, Rgb(120, 90, 60), &xf);  // workbench top
    for (int e = -1; e <= 1; e += 2) pr.Box({-W + 0.6f, 0.45f, -2.0f + e * 2.0f}, {0.4f, 0.45f, 0.05f}, Rgb(60, 62, 66), &xf);
    for (int k = 0; k < 6; ++k) {
        Vector3 a = Vector3Transform({W - 0.6f, 0.4f + (k % 3) * 0.75f, -4.5f + (k / 3) * 0.9f - 0.13f}, xf);
        Vector3 b = Vector3Transform({W - 0.6f, 0.4f + (k % 3) * 0.75f, -4.5f + (k / 3) * 0.9f + 0.13f}, xf);
        pr.Cylinder(a, b, 0.33f, 0.33f, 10, Rgb(26, 26, 28), true, true);
    }
    pr.Box({W - 0.6f, 1.2f, -4.05f}, {0.4f, 1.2f, 0.06f}, Rgb(150, 150, 156), &xf);
    // the kiosk: a pedestal with a glowing touch screen
    pr.Box({0, 0.6f, kKioskZ}, {0.35f, 0.6f, 0.25f}, Rgb(36, 38, 44), &xf);
    pr.Box({0, 1.4f, kKioskZ + 0.05f}, {0.5f, 0.38f, 0.08f}, Rgb(24, 24, 28), &xf);
    gl.Box({0, 1.4f, kKioskZ + 0.14f}, {0.44f, 0.32f, 0.02f}, Rgb(90, 200, 255), &xf);
    gl.Box({0, 0.04f, kKioskZ + 0.9f}, {0.6f, 0.01f, 0.4f}, Rgb(60, 150, 220), &xf);  // stand-here pad

    shell = sh.Build();
    roof = rf.Build();
    lights = gl.Build();
    props = pr.Build();

    // walls as segments for walking, and as solid circles so cars bounce off them
    auto seg = [&](Vector3 a, Vector3 b) {
        Vector3 wa = g.ToWorld(a), wb = g.ToWorld(b);
        wallA.push_back({wa.x, wa.z});
        wallB.push_back({wb.x, wb.z});
        float len = Vector3Distance(wa, wb);
        int cnt = std::max(1, (int)(len / 0.9f));
        for (int k = 0; k <= cnt; ++k) {
            Vector3 p = Vector3Lerp(wa, wb, (float)k / cnt);
            w.AddSolid(p.x, p.z, 0.45f, kWallH, ObsKind::Metal);
        }
    };
    seg({-W, 0, -D}, {W, 0, -D});
    seg({-W, 0, -D}, {-W, 0, D});
    seg({W, 0, -D}, {W, 0, D});
    seg({-W, 0, D}, {-kDoorHalf, 0, D});
    seg({kDoorHalf, 0, D}, {W, 0, D});
    // kiosk and workbench block walking too (cars never get that far back)
    seg({-0.4f, 0, kKioskZ - 0.3f}, {0.4f, 0, kKioskZ - 0.3f});
    seg({-0.4f, 0, kKioskZ + 0.3f}, {0.4f, 0, kKioskZ + 0.3f});
    seg({-W + 1.05f, 0, -4.2f}, {-W + 1.05f, 0, 0.2f});
    seg({-W, 0, -D + 0.85f}, {W, 0, -D + 0.85f});

    // event markers: pull-offs at the roadside, spread round the city loop, the street race close to home
    markers.clear();
    int n = w.SampleCount();
    int home = w.FindNearest(g.doorWorld, 0, -1);
    const float fr[kEvCount] = {0.06f, 0.3f, 0.55f, 0.78f};
    for (int e = 0; e < kEvCount; ++e) {
        bool placed = false;
        for (int tries = 0; tries < 40 && !placed; ++tries) {
            int i = home + (int)(fr[e] * n) + tries * 3;
            const TrackSample& s = w.Sample(i);
            for (int side = 1; side >= -1 && !placed; side -= 2) {
                Vector3 p = Vector3Add(s.pos, Vector3Scale(s.right, side * (w.roadHalfWidth + 4.5f)));
                bool free = true;
                w.ForEachObstacleNear(p.x, p.z, 6.0f, [&](const Obstacle& o) {
                    float dx = o.x - p.x, dz = o.z - p.z;
                    if (dx * dx + dz * dz < (o.r + 3.5f) * (o.r + 3.5f)) free = false;
                });
                if (!free || InsideGarage(p, 6.0f)) continue;
                p.y = w.Height(p.x, p.z);
                markers.push_back({p, e});
                placed = true;
            }
        }
    }
    ready = true;
    Place(g.ToWorld({0, 0, -3.6f}), g.yaw);
}

void FreeRoam::Place(Vector3 p, float facingYaw) {
    pos = p;
    yaw = facingYaw;
    speed = 0;
    camYaw = facingYaw;
    camY = p.y + 2.0f;
}

void FreeRoam::Walk(const World& w, const WalkInput& in, float dt, const std::vector<Solid>& extra) {
    float turnRate = 2.6f;
    yaw += -in.turn * turnRate * dt;
    float target = in.move * (in.run ? 6.5f : 2.6f);
    if (in.move < 0) target *= 0.6f;
    speed = Approach(speed, target, 14.0f * dt);
    Vector3 fwd{std::sin(yaw), 0, std::cos(yaw)};
    Vector3 next = Vector3Add(pos, Vector3Scale(fwd, speed * dt));
    // walls: push the walker's circle out of every segment
    for (int it = 0; it < 2; ++it) {
        for (size_t k = 0; k < wallA.size(); ++k) {
            Vector2 a = wallA[k], b = wallB[k];
            Vector2 ab = Vector2Subtract(b, a);
            float tt = Clampf(Vector2DotProduct(Vector2Subtract({next.x, next.z}, a), ab) / std::max(Vector2DotProduct(ab, ab), 1e-6f), 0, 1);
            Vector2 c = Vector2Add(a, Vector2Scale(ab, tt));
            Vector2 d = Vector2Subtract({next.x, next.z}, c);
            float dl = Vector2Length(d);
            float minD = kWalkerR + 0.15f;
            if (dl < minD) {
                Vector2 nrm = dl > 1e-4f ? Vector2Scale(d, 1.0f / dl) : Vector2{-ab.y, ab.x};
                next.x = c.x + nrm.x * minD;
                next.z = c.y + nrm.y * minD;
            }
        }
        auto push = [&](float ox, float oz, float r) {
            float dx = next.x - ox, dz = next.z - oz;
            float dd = std::sqrt(dx * dx + dz * dz), minD = r + kWalkerR;
            if (dd < minD && dd > 1e-4f) {
                next.x = ox + dx / dd * minD;
                next.z = oz + dz / dd * minD;
            }
        };
        for (const Solid& s : extra) push(s.x, s.z, s.r);
        w.ForEachObstacleNear(next.x, next.z, 3.0f, [&](const Obstacle& o) {
            if (o.r > 0.6f || InsideGarage({o.x, 0, o.z}, 0.6f)) push(o.x, o.z, o.r * 0.9f);
            else push(o.x, o.z, o.r);
        });
    }
    float h = w.Height(next.x, next.z);
    if (InsideGarage(next, 0.3f)) h = g.pos.y + 0.06f;
    next.y = h;
    pos = next;
    phase += std::fabs(speed) * dt * 2.4f;
}

void FreeRoam::UpdateCamera(Camera3D& cam, const World& w, float dt, bool snap) {
    bool inside = InsideGarage(pos, -0.2f);
    float dist = inside ? 3.4f : 4.6f;
    float height = inside ? 1.75f : 2.1f;
    camYaw = snap ? yaw : DampAngle(camYaw, yaw, 3.5f, dt);
    Vector3 back{std::sin(camYaw), 0, std::cos(camYaw)};
    Vector3 cp = Vector3Add(Vector3Subtract(pos, Vector3Scale(back, dist)), {0, height, 0});
    if (inside) {
        // keep the camera inside the building so the walls never block the view
        Vector3 l = g.ToLocal(cp);
        l.x = Clampf(l.x, -g.halfW + 0.45f, g.halfW - 0.45f);
        l.z = Clampf(l.z, kKioskZ + 0.6f, g.halfD + 3.0f);  // never behind the kiosk
        l.y = std::min(l.y, kWallH - 0.5f);
        cp = g.ToWorld(l);
    } else {
        float gh = w.Height(cp.x, cp.z) + 0.5f;
        if (cp.y < gh) cp.y = gh;
    }
    camY = snap ? cp.y : Damp(camY, cp.y, 8.0f, dt);
    cam.position = {cp.x, camY, cp.z};
    cam.target = Vector3Add(Vector3Add(pos, {0, 1.35f, 0}), Vector3Scale(back, 1.2f));
    cam.up = {0, 1, 0};
    cam.fovy = 58.0f;
    cam.projection = CAMERA_PERSPECTIVE;
}

void FreeRoam::DrawGarage(Renderer& r, bool shadowPass) const {
    if (!ready) return;
    Matrix id = MatrixIdentity();
    r.SetPhotoProps(true);
    r.Draw(shell, MatKind::Prop, id);
    r.Draw(props, MatKind::Prop, id);
    if (!shadowPass) r.Draw(roof, MatKind::Prop, id);
    r.SetPhotoProps(false);
    if (shadowPass) return;
    r.Draw(lights, MatKind::Glow, id);
}

void FreeRoam::DrawWalker(Renderer& r) const {
    if (!ready) return;
    if (!walker.vboId) {
        walker.vertexCount = kWalkerVerts;
        walker.triangleCount = kWalkerVerts / 3;
        walker.vertices = (float*)MemAlloc(sizeof(float) * 3 * kWalkerVerts);
        walker.normals = (float*)MemAlloc(sizeof(float) * 3 * kWalkerVerts);
        walker.texcoords = (float*)MemAlloc(sizeof(float) * 2 * kWalkerVerts);
        walker.colors = (unsigned char*)MemAlloc(4 * kWalkerVerts);
        for (int i = 0; i < kWalkerVerts * 4; ++i) walker.colors[i] = 255;
        UploadMesh(&walker, true);
    }
    // walk cycle: legs swing opposite each other with the knee folding through the swing, arms counter-swing
    float amt = Sat(std::fabs(speed) / 2.0f);
    float run = Sat((std::fabs(speed) - 2.5f) / 3.0f);
    HumanPose pose;
    for (int side = 0; side < 2; ++side) {
        float ph = phase + (side == 0 ? 0.0f : kPi);
        float sw = std::sin(ph);
        pose.legPitch[side] = sw * (0.45f + 0.25f * run) * amt;
        pose.knee[side] = (0.08f + (0.55f + 0.5f * run) * std::max(0.0f, std::sin(ph + 1.3f))) * amt + 0.04f;
        pose.armPitch[side] = -sw * (0.42f + 0.3f * run) * amt + 0.04f;
        pose.armRoll[side] = 0.1f;
        pose.elbow[side] = 0.25f + (0.25f + 0.9f * run) * amt;
    }
    pose.lean = 0.04f * amt + 0.12f * run;
    pose.bob = std::fabs(std::cos(phase)) * (0.035f + 0.04f * run) * amt + 0.004f * std::sin(phase * 0.3f);
    HumanLook look;
    look.skin = Rgb(214, 170, 136);
    look.top = Rgb(176, 52, 32);
    look.legs = Rgb(44, 58, 96);
    look.shoes = Rgb(236, 236, 232);
    look.hair = Rgb(40, 30, 24);
    look.hairStyle = 0;
    walkerMb.Clear();
    Matrix base = MatrixMultiply(MatrixRotateY(yaw), MatrixTranslate(pos.x, pos.y, pos.z));
    BuildHuman(walkerMb, base, look, pose, true, 2);
    int n = std::min((int)walkerMb.Count(), kWalkerVerts);
    std::vector<float> v((size_t)n * 3), nr((size_t)n * 3);
    std::vector<unsigned char> c((size_t)n * 4);
    for (int i = 0; i < n; ++i) {
        v[i * 3] = walkerMb.pos[i].x; v[i * 3 + 1] = walkerMb.pos[i].y; v[i * 3 + 2] = walkerMb.pos[i].z;
        nr[i * 3] = walkerMb.nrm[i].x; nr[i * 3 + 1] = walkerMb.nrm[i].y; nr[i * 3 + 2] = walkerMb.nrm[i].z;
        c[i * 4] = walkerMb.col[i].r; c[i * 4 + 1] = walkerMb.col[i].g; c[i * 4 + 2] = walkerMb.col[i].b; c[i * 4 + 3] = walkerMb.col[i].a;
    }
    UpdateMeshBuffer(walker, 0, v.data(), n * 3 * (int)sizeof(float), 0);
    UpdateMeshBuffer(walker, 2, nr.data(), n * 3 * (int)sizeof(float), 0);
    UpdateMeshBuffer(walker, 3, c.data(), n * 4, 0);
    walker.vertexCount = n;
    walker.triangleCount = n / 3;
    r.SetMaterialTags(true);   // skin and hair marks
    r.Draw(walker, MatKind::Prop, MatrixIdentity());
    r.SetMaterialTags(false);
}

void FreeRoam::DrawMarkers(float time, Vector3 camPos) const {
    if (!ready) return;
    rlDrawRenderBatchActive();
    rlDisableDepthMask();
    BeginBlendMode(BLEND_ADDITIVE);
    for (const EventMarker& m : markers) {
        float d = Vector3Distance(m.pos, camPos);
        if (d > 600.0f) continue;
        Color c = EventColor(m.event);
        float pulse = 0.75f + 0.25f * std::sin(time * 3.0f + m.event);
        // a tall beacon visible from afar and a ring on the ground
        Color beam = WithAlpha(c, 0.22f * pulse);
        DrawCylinderEx(Vector3Add(m.pos, {0, 0.05f, 0}), Vector3Add(m.pos, {0, 40.0f, 0}), 1.2f, 0.3f, 16, beam);
        DrawCylinderEx(Vector3Add(m.pos, {0, 0.05f, 0}), Vector3Add(m.pos, {0, 2.2f, 0}), 4.0f, 4.0f, 32, WithAlpha(c, 0.12f * pulse));
        DrawCylinderWiresEx(Vector3Add(m.pos, {0, 0.08f, 0}), Vector3Add(m.pos, {0, 0.1f, 0}), 4.0f, 4.0f, 32, WithAlpha(c, 0.9f));
    }
    EndBlendMode();
    rlEnableDepthMask();
}

int FreeRoam::NearestMarker(Vector3 p, float range) const {
    int best = -1;
    float bd = range * range;
    for (size_t i = 0; i < markers.size(); ++i) {
        float dx = markers[i].pos.x - p.x, dz = markers[i].pos.z - p.z;
        float d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = (int)i; }
    }
    return best;
}

}  // namespace rally
