// Dustline Rally (Godot) - game rules, cameras and drawing for GameCore. The rules follow ../../rally/src/main.cpp.
#include "game_core.hpp"

#include <cstdio>


namespace dlg {

using namespace rally;
using godot::Array, godot::Dictionary, godot::String, godot::Ref, godot::Variant, godot::RID, godot::RenderingServer, godot::Transform3D,
    godot::Basis, godot::PackedVector2Array, godot::ClassDB, godot::D_METHOD, godot::AudioStream, godot::AudioStreamPlayback, godot::AudioFrame;
using V = ::Vector3;

static const float kStep = 1.0f / 120.0f;
static const int kRivals = 5, kGridSlot = 4, kNumber = 7;
static const char* kRivalNames[kRivals] = {"R. HALVORSEN", "M. DUVAL", "S. OKAFOR", "J. BRANDT", "L. MORENO"};
static const int kRivalPers[kRivals] = {0, 1, 2, 3, 1};
static const int kRivalNumbers[kRivals] = {11, 3, 9, 5, 12};
struct CarDef { const char* name; int cls, livery; float power, grip; int price; };
static const CarDef kCars[] = {
    {"VARGA RS", 0, 0, 1.0f, 1.0f, 0},
    {"KESTREL KIT", 1, 1, 1.0f, 1.0f, 0},
    {"STAMPEDE V8", 2, 5, 1.0f, 1.0f, 0},
    {"KESTREL SPRINT", 1, 2, 1.1f, 1.05f, 4500},
    {"VARGA RS EVO", 0, 3, 1.12f, 1.04f, 6500},
    {"STAMPEDE NIGHTFALL", 2, 4, 1.2f, 1.02f, 9000},
    {"VARGA TARMAC", 0, 5, 1.18f, 1.09f, 12000},
    {"STAMPEDE APEX", 2, 1, 1.34f, 1.07f, 18000},
};
static const int kCarCount = (int)(sizeof(kCars) / sizeof(kCars[0]));
static Rng& Fx() { static Rng r(0xD057u); return r; }

// ---------------------------------------------------------------------------------------------------------------------
// sound
// ---------------------------------------------------------------------------------------------------------------------
int32_t EnginePlayback::_mix(AudioFrame* buffer, float rate_scale, int32_t frames) {
    if (!engine || !playing) {
        for (int i = 0; i < frames; ++i) buffer[i].left = buffer[i].right = 0;
        return frames;
    }
    // the sound engine runs at 44.1 kHz, which project.godot also sets as the mix rate
    (void)rate_scale;
    tmp.resize((size_t)frames);
    engine->RenderOffline(tmp.data(), (unsigned)frames);
    for (int i = 0; i < frames; ++i) buffer[i].left = buffer[i].right = tmp[i];
    return frames;
}
Ref<AudioStreamPlayback> EngineStream::_instantiate_playback() const {
    Ref<EnginePlayback> p;
    p.instantiate();
    p->engine = engine;
    return p;
}
Ref<AudioStream> GameCore::audio_stream() {
    Ref<EngineStream> s;
    s.instantiate();
    s->engine = audio;
    return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// set-up
// ---------------------------------------------------------------------------------------------------------------------
GameCore::GameCore() {
    InstallFileReader();
    audio = std::make_shared<AudioEngine>();
    audio->LoadEngineSamples();
    cam.up = {0, 1, 0};
    cam.fovy = 60;
}
GameCore::~GameCore() {}

void GameCore::_notification(int what) {
    if (what == NOTIFICATION_PREDELETE) {
        ClearInstances();
        traffic.Unload();
        crowd.Unload();
        fr.Unload();
        world.Unload();
        model.Unload();
        for (CarModel& m : bayModel) m.Unload();
        for (CarModel& m : oppModel) m.Unload();
        FreeAll();
    }
}

Array GameCore::stages() const {
    Array a;
    const auto& s = Stages();
    for (int i = 0; i < (int)s.size(); ++i) {
        Dictionary d;
        d["name"] = s[i].name;
        d["region"] = s[i].region;
        d["kind"] = s[i].kind;
        a.push_back(d);
    }
    return a;
}
Array GameCore::cars() const {
    static const char* kDrive[3] = {"All-wheel drive", "Front-wheel drive", "Rear-wheel drive"};
    Array a;
    for (const CarDef& c : kCars) {
        Dictionary d;
        d["name"] = c.name;
        d["drive"] = kDrive[c.cls];
        d["power"] = c.power * (c.cls == 2 ? 1.38f : c.cls == 1 ? 0.86f : 1.0f);
        d["grip"] = c.grip;
        d["price"] = c.price;
        a.push_back(d);
    }
    return a;
}

void GameCore::set_material(const String& slot, const Ref<godot::Material>& m) {
    for (int i = 0; i < kSlotCount; ++i)
        if (slot == String(kSlotNames[i])) mats[i] = m;
}

void GameCore::ClearInstances() {
    RenderingServer* rs = RenderingServer::get_singleton();
    if (!rs) return;
    for (auto& [id, v] : pool)
        for (Inst& i : v) rs->free_rid(i.rid);
    pool.clear();
    for (RID r : worldInst) rs->free_rid(r);
    worldInst.clear();
}

void GameCore::BuildWorldInstances() {
    RenderingServer* rs = RenderingServer::get_singleton();
    RID scenario = get_world_3d()->get_scenario();
    for (const DrawChunk& c : world.chunks) {
        GpuMesh* g = FindMesh(c.mesh.vaoId);
        if (!g) continue;
        MatSlot s = kPropPhoto;
        switch (c.kind) {
            case ChunkKind::Terrain: s = kTerrain; break;
            case ChunkKind::Road: s = kRoad; break;
            case ChunkKind::Props: s = kPropPhoto; break;
            case ChunkKind::Foliage: s = kFoliage; break;
            case ChunkKind::Water: s = kGlassCity; break;
            case ChunkKind::Glow: s = kGlow; break;
        }
        RID r = rs->instance_create2(g->rid, scenario);
        if (mats[s].is_valid()) rs->instance_geometry_set_material_override(r, mats[s]->get_rid());
        bool solid = c.kind == ChunkKind::Terrain || c.kind == ChunkKind::Props || c.kind == ChunkKind::Foliage;
        rs->instance_geometry_set_cast_shadows_setting(r, solid ? RenderingServer::SHADOW_CASTING_SETTING_ON : RenderingServer::SHADOW_CASTING_SETTING_OFF);
        rs->instance_geometry_set_flag(r, RenderingServer::INSTANCE_FLAG_USE_BAKED_LIGHT, true);
        worldInst.push_back(r);
    }
}

void GameCore::load_stage(int stage, int tod) {
    const auto& defs = Stages();
    if (stage < 0 || stage >= (int)defs.size()) return;
    if (stage == loaded && tod == loadedTod) return;
    ClearInstances();
    traffic.Unload();
    fr.Unload();
    crowd.Unload();
    world.Unload();
    world.timeOfDay = tod;
    world.Generate(defs[stage]);
    loaded = stage;
    loadedTod = tod;
    stageKind = defs[stage].kind;
    fr.Build(world);
    if (fr.Ready()) traffic.Build(world, 77u);
    crowd.Reset(world);
    if (modelCar < 0) SelectCar(curCar);
    BuildWorldInstances();
    state = Idle;
}

Dictionary GameCore::theme() const {
    Dictionary d;
    if (!world.theme) return d;
    const Theme& t = *world.theme;
    d["name"] = t.name;
    d["sky_zenith"] = ToGodot(t.skyZenith);
    d["sky_horizon"] = ToGodot(t.skyHorizon);
    d["fog"] = ToGodot(t.fog);
    d["sun"] = ToGodot(t.sun);
    d["ambient_sky"] = ToGodot(t.ambientSky);
    d["ambient_ground"] = ToGodot(t.ambientGround);
    d["dust"] = ToGodot(t.dust);
    d["rock"] = ToGodot(t.rock);
    d["sun_dir"] = ToGodot(t.sunDir);
    d["fog_density"] = t.fogDensity;
    d["clouds"] = t.cloudCover;
    d["rain"] = t.rain;
    d["snowfall"] = t.snowfall;
    d["night"] = t.night;
    d["dusk"] = t.dusk;
    d["snow"] = t.snowyTrees;
    d["desert"] = t.desert;
    d["road_style"] = t.roadStyle;
    d["road_half"] = world.roadHalfWidth;
    return d;
}

Array GameCore::lights() const {
    Array a;
    for (const LightSrc& l : world.lights) {
        Dictionary d;
        d["pos"] = ToGodot(l.pos);
        d["color"] = godot::Color(l.col.x, l.col.y, l.col.z);
        d["power"] = l.power;
        d["dir"] = ToGodot(l.dir);
        a.push_back(d);
    }
    return a;
}
Array GameCore::markers() const {
    Array a;
    for (const EventMarker& m : fr.markers) {
        Dictionary d;
        d["pos"] = ToGodot(m.pos);
        d["name"] = FreeRoam::EventName(m.event);
        d["color"] = ToGodot(FreeRoam::EventColor(m.event));
        d["event"] = m.event;
        a.push_back(d);
    }
    return a;
}
PackedVector2Array GameCore::map_line() const {
    PackedVector2Array p;
    for (const TrackSample& s : world.track) p.push_back(godot::Vector2(s.pos.x, s.pos.z));
    return p;
}
Ref<godot::Image> GameCore::ground_image() const { return TakeTexture(world.groundTex.id); }
Ref<godot::Image> GameCore::ground_colors() const { return TakeTexture(world.groundColTex.id); }
Ref<godot::Image> GameCore::decal_image() {
    Font f = LoadFontEx("res://assets/shared/font.ttf", 96, nullptr, 0);
    Texture2D t = CarModel::BuildDecalAtlas(f);
    return TakeTexture(t.id);
}

void GameCore::SetupCar(Car& c) const {
    c.ApplyClass(kCars[curCar].cls);
    c.SetClassic(true);
    c.powerMul *= kCars[curCar].power;
    c.gripMul *= kCars[curCar].grip;
}
void GameCore::SelectCar(int id) {
    curCar = std::clamp(id, 0, kCarCount - 1);
    if (modelCar == curCar) return;
    // instances of the old car's meshes go with it
    model.Unload();
    model.Build(Liveries()[kCars[curCar].livery], kCars[curCar].cls, kNumber);
    modelCar = curCar;
}
void GameCore::RefreshBays() {
    for (int b = 0; b < 2; ++b) {
        if (bayModelCar[b] == bay[b]) continue;
        bayModel[b].Unload();
        bayModel[b].Build(Liveries()[kCars[bay[b]].livery], kCars[bay[b]].cls, kNumber);
        bayModelCar[b] = bay[b];
    }
}
void GameCore::set_bay_car(int b, int id) {
    if (b < 0 || b > 1 || id < 0 || id >= kCarCount || (frCarOut && frBay == b)) return;
    bay[b] = id;
    RefreshBays();
}

void GameCore::set_option(const String& name, const Variant& v) {
    if (name == String("auto_drive")) autoDrive = v;
    else if (name == String("manual")) manual = v;
    else if (name == String("assists")) assists = v;
    else if (name == String("car")) SelectCar(v);
    else if (name == String("camera")) camMode = std::clamp((int)v, 0, 3);
}
void GameCore::set_drive_input(float s, float t, float b, float h) {
    input.steer = Clampf(s, -1, 1);
    input.throttle = Sat(t);
    input.brake = Sat(b);
    input.handbrake = Sat(h);
}
void GameCore::shift(int dir) { (dir > 0 ? input.shiftUp : input.shiftDown) = true; }
void GameCore::set_walk_input(float turn, float move, bool run) {
    walk.turn = Clampf(turn, -1, 1);
    walk.move = Clampf(move, -1, 1);
    walk.run = run;
}
void GameCore::next_camera() { camMode = (camMode + 1) % 4; }
void GameCore::Say(const std::string& s, float secs) { message = s; msgT = secs; }

// ---------------------------------------------------------------------------------------------------------------------
// starting a mode
// ---------------------------------------------------------------------------------------------------------------------
void GameCore::start(const String& m) {
    if (loaded < 0) return;
    if (modelCar < 0) SelectCar(curCar);
    opps.clear();
    dirt = 0;
    exhaust = flame = 0;
    prompt.clear();
    physAcc = shake = kickY = kickYv = kickZ = kickZv = 0;
    if (m == String("free") && fr.Ready()) {
        mode = Free;
        RefreshBays();
        state = OnFoot;
        frCarOut = false;
        frBay = -1;
        fr.Place(fr.Garage().ToWorld({0, 0.06f, 1.0f}), fr.BayYaw());
        fr.UpdateCamera(cam, world, 0.016f, true);
        Say("WELCOME TO YOUR GARAGE", 2.5f);
        return;
    }
    mode = m == String("drift") ? Drift : m == String("trial") ? Trial : Race;
    PlaceForRace();
}

void GameCore::PlaceForRace() {
    driftScore = driftCombo = driftMultT = driftChainT = driftAngle = 0;
    driftMult = 1;
    driftActive = false;
    progress = -10.0f;
    float lat = 0;
    if (mode == Race) {
        progress = -8.0f - (kGridSlot / 2) * 9.0f;
        lat = kGridSlot % 2 ? 1.5f : -1.5f;
    }
    V p = world.PointAt(progress, lat);
    p.y = world.Height(p.x, p.z) + 0.75f;
    car = Car();
    SetupCar(car);
    car.Reset(p, world.TangentAt(progress));
    lastIdx = world.FindNearest(p, 0, -1);
    camYaw = std::atan2(car.Fwd().x, car.Fwd().z);
    camY = p.y + 2.0f;
    raceTime = finalTime = 0;
    wrongT = 0;
    countdown = autoDrive ? 4.0f : 6.0f;
    lastBeep = 99;
    lapShown = finishPos = 0;
    lastBackfires = lastCrackles = lastShifts = 0;
    ai = AiDriver();
    ai.idx = lastIdx;
    if (mode == Race) SetupOpponents();
    state = Countdown;
    audio->StartEngine();
}

void GameCore::SetupOpponents() {
    int nl = (int)Liveries().size(), mine = kCars[curCar].livery;
    if (oppLivery != mine) {
        for (int i = 0; i < kRivals; ++i) {
            oppModel[i].Unload();
            oppModel[i].Build(Liveries()[(mine + 1 + i) % nl], 0, kRivalNumbers[i]);
        }
        oppLivery = mine;
    }
    Rng r((uint32_t)(loaded * 7919 + (int)(time * 1000.0f)));
    opps.resize(kRivals);
    for (int i = 0; i < kRivals; ++i) {
        Opponent& o = opps[i];
        int slot = i < kGridSlot ? i : i + 1;
        o.personality = kRivalPers[i];
        o.progress = -8.0f - (slot / 2) * 9.0f;
        V p = world.PointAt(o.progress, slot % 2 ? 1.5f : -1.5f);
        p.y = world.Height(p.x, p.z) + 0.75f;
        o.car.SetClassic(true);
        o.car.Reset(p, world.TangentAt(o.progress));
        o.lastIdx = world.FindNearest(p, 0, -1);
        o.ai.idx = o.lastIdx;
        o.ai.rngState = 0x9e3779b9u * (unsigned)(i + 1) + (unsigned)loaded;
        if (o.personality == 1) o.ai.aggression = 1.0f;
        if (o.personality == 2) o.ai.block = 0.75f;
        if (o.personality == 3) o.ai.erratic = 1.0f;
        o.basePace = 0.955f - 0.014f * slot + r.Range(-0.01f, 0.01f) + (o.personality == 3 ? 0.012f : 0.0f);
    }
}

void GameCore::RecoverOpponent(Opponent& o) {
    float p = o.progress - 4.0f;
    V pos = world.PointAt(p);
    pos.y = world.Height(pos.x, pos.z) + 0.8f;
    o.car.Reset(pos, world.TangentAt(p));
    o.lastIdx = world.FindNearest(pos, o.lastIdx, 80);
    o.ai.idx = o.lastIdx;
    o.stuck = o.offTimer = 0;
}

void GameCore::UpdateOpponents(float dt, bool hold) {
    if (opps.empty()) return;
    std::vector<AiDriver::Other> others{{&car, progress}};
    for (const Opponent& o : opps) others.push_back({&o.car, o.progress});
    for (Opponent& o : opps) {
        float gap = progress - o.progress;
        o.ai.pace = o.finished ? 0.75f : o.basePace + Clampf(gap * 0.0002f, -0.04f, 0.05f);
        o.ai.Traffic(o.car, o.progress, others, world, dt);
        o.in = o.ai.Drive(o.car, world);
        if (hold) {
            o.in = CarInput();
            o.in.hold = true;
            o.in.handbrake = 1.0f;
        }
    }
}

void GameCore::PostOpponents(float dt, bool hold) {
    for (Opponent& o : opps) {
        TrackProgress(o.car, o.lastIdx, o.progress);
        o.car.impact = 0;
        if (hold) continue;
        if (!o.finished && o.progress >= RaceLength()) {
            o.finished = true;
            o.finishTime = raceTime;
        }
        const TrackSample& s = world.Sample(o.lastIdx);
        float lateral = std::fabs(Vector3DotProduct(Vector3Subtract(o.car.pos, s.pos), s.right));
        o.offTimer = lateral > 14.0f && world.ShortcutAt(o.car.pos) < 0 ? o.offTimer + dt : 0.0f;
        o.stuck = Vector3Length(o.car.vel) < 1.5f ? o.stuck + dt : 0.0f;
        bool wrongWay = Vector3DotProduct(o.car.Fwd(), s.tan) < -0.3f;
        if (o.car.upsideTimer > 1.5f || o.offTimer > 3.0f || o.stuck > 3.5f || (wrongWay && o.stuck > 1.0f)) RecoverOpponent(o);
    }
}

void GameCore::TrackProgress(const Car& c, int& last, float& prog) const {
    float frac = 0;
    int sc = world.ShortcutAt(c.pos, &frac), idx;
    if (sc >= 0) idx = world.shortcuts[sc].from + (int)std::round((world.shortcuts[sc].to - world.shortcuts[sc].from) * frac);
    else idx = world.FindNearest(c.pos, last, 30);
    float L = world.TrackLength();
    float d = world.Sample(idx).dist - world.Sample(last).dist;
    if (d > L * 0.5f) d -= L;
    if (d < -L * 0.5f) d += L;
    prog += d;
    last = idx;
}

int GameCore::Position() const {
    if (state == Finished) return finishPos;
    int p = 1;
    for (const Opponent& o : opps) p += o.finished || o.progress > progress ? 1 : 0;
    return p;
}

Array GameCore::standings() const {
    struct Row { int id; bool done; float t, prog; };
    std::vector<Row> v{{-1, state == Finished, finalTime, progress}};
    for (int i = 0; i < (int)opps.size(); ++i) v.push_back({i, opps[i].finished, opps[i].finishTime, opps[i].progress});
    std::stable_sort(v.begin(), v.end(), [](const Row& a, const Row& b) {
        if (a.done != b.done) return a.done;
        return a.done ? a.t < b.t : a.prog > b.prog;
    });
    Array out;
    for (const Row& r : v) {
        Dictionary d;
        d["name"] = r.id < 0 ? "YOU" : kRivalNames[r.id];
        d["player"] = r.id < 0;
        d["finished"] = r.done;
        d["time"] = r.t;
        d["gap"] = r.prog - progress;
        out.push_back(d);
    }
    return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// a frame
// ---------------------------------------------------------------------------------------------------------------------
void GameCore::Step(const CarInput& in, float dt) {
    physAcc += std::min(dt, 0.1f);
    for (int n = 0; physAcc >= kStep && n < 12; ++n) {
        car.tractionControl = mode != Drift;
        car.Step(in, world, kStep, assists, !manual);
        for (Opponent& o : opps) o.car.Step(o.in, world, kStep, true, true);
        for (size_t i = 0; i < opps.size(); ++i) {
            Car::CollideCars(car, opps[i].car);
            for (size_t j = i + 1; j < opps.size(); ++j) Car::CollideCars(opps[i].car, opps[j].car);
        }
        physAcc -= kStep;
    }
}

bool GameCore::interact() {
    int a = frAction;
    if (state == OnFoot || state == FreeDrive) {
        if (a == 2 || a == 3) {
            int b = a - 2;
            SelectCar(bay[b]);
            car = Car();
            SetupCar(car);
            car.Reset(Vector3Add(fr.BayPos(b), {0, 0.78f, 0}), {std::sin(fr.BayYaw()), 0, std::cos(fr.BayYaw())});
            physAcc = 0;
            frCarOut = true;
            frBay = b;
            state = FreeDrive;
            audio->StartEngine();
            camYaw = fr.BayYaw();
            camY = car.pos.y + 2.0f;
            lastIdx = world.FindNearest(car.pos, 0, -1);
            ai = AiDriver();
            ai.idx = lastIdx;
            Say(std::string(kCars[curCar].name) + "  -  DRIVE OUT THE DOOR", 2.5f);
            return true;
        }
        if (a == 4) {
            state = FreeDrive;
            audio->StartEngine();
            camYaw = std::atan2(car.Fwd().x, car.Fwd().z);
            return true;
        }
        if (a == 5) {
            V out = car.LocalToWorld({1.6f, 0, -0.2f});
            out.y = world.Height(out.x, out.z);
            if (fr.InsideGarage(out, 0.3f)) out.y = fr.Garage().pos.y + 0.06f;
            fr.Place(out, std::atan2(car.Fwd().x, car.Fwd().z));
            state = OnFoot;
            if (frBay >= 0) {
                V bp = fr.BayPos(frBay);
                float dx = car.pos.x - bp.x, dz = car.pos.z - bp.z;
                if (dx * dx + dz * dz < 16.0f) {
                    frCarOut = false;
                    frBay = -1;
                    Say("PARKED IN THE GARAGE", 2.0f);
                }
            }
            return true;
        }
    }
    return false;
}

void GameCore::recover() {
    if (state == FreeDrive) {
        V p = car.pos;
        p.y = world.Height(p.x, p.z) + 0.9f;
        if (fr.InsideGarage(p, 0.5f)) p.y = fr.Garage().pos.y + 0.8f;
        car.Reset(p, FlatNorm(car.Fwd()));
    } else if (state == Racing) {
        V p = world.PointAt(progress);
        p.y = world.Height(p.x, p.z) + 0.8f;
        car.Reset(p, world.TangentAt(progress));
        raceTime += 5.0f;
        Say("RECOVERED   +5.0", 1.6f);
    }
    camYaw = std::atan2(car.Fwd().x, car.Fwd().z);
}

void GameCore::teleport(float dist, float lateral) {
    if (!frCarOut) { car = Car(); SetupCar(car); frCarOut = true; frBay = -1; }
    V p = world.PointAt(dist, lateral);
    p.y = world.Height(p.x, p.z) + 0.75f;
    car.Reset(p, world.TangentAt(dist));
    lastIdx = world.FindNearest(p, 0, -1);
    ai = AiDriver();
    ai.idx = lastIdx;
    camYaw = std::atan2(car.Fwd().x, car.Fwd().z);
    camY = p.y + 2.0f;
    if (mode == Free) state = FreeDrive;
}

void GameCore::UpdateFree(float dt) {
    prompt.clear();
    frAction = 0;
    auto flat = [](V a, V b) { return std::sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z)); };
    auto shown = [&](int b) { return !(frCarOut && frBay == b); };
    if (state == OnFoot) {
        std::vector<Solid> solids;
        auto carSolids = [&](V c, float yaw) {
            for (int k = -1; k <= 1; ++k) solids.push_back({c.x + std::sin(yaw) * k * 1.3f, c.z + std::cos(yaw) * k * 1.3f, 0.95f});
        };
        for (int b = 0; b < 2; ++b)
            if (shown(b)) carSolids(fr.BayPos(b), fr.BayYaw());
        if (frCarOut) carSolids(car.pos, std::atan2(car.Fwd().x, car.Fwd().z));
        traffic.Update(world, fr.pos, nullptr, dt);
        std::vector<V> ts;
        traffic.Solids(fr.pos, ts);
        for (const V& q : ts) solids.push_back({q.x, q.z, q.y});
        fr.Walk(world, walk, dt, solids);
        fr.UpdateCamera(cam, world, dt, false);
        if (frCarOut) {
            CarInput park;
            park.brake = park.handbrake = 1.0f;
            Step(park, dt);
            car.impact = car.landing = 0;
        }
        if (flat(fr.pos, fr.KioskPos()) < 1.9f) { prompt = "SWAP CARS"; frAction = 1; }
        for (int b = 0; b < 2 && !frAction; ++b) {
            if (!shown(b)) continue;
            Matrix xf = MatrixMultiply(MatrixRotateY(fr.BayYaw()), MatrixTranslate(fr.BayPos(b).x, fr.BayPos(b).y, fr.BayPos(b).z));
            if (std::min(flat(fr.pos, Vector3Transform({1.15f, 0, -0.1f}, xf)), flat(fr.pos, Vector3Transform({-1.15f, 0, -0.1f}, xf))) < 1.6f) {
                prompt = std::string("DRIVE  ") + kCars[bay[b]].name;
                frAction = 2 + b;
            }
        }
        if (!frAction && frCarOut && flat(fr.pos, car.pos) < 3.0f) { prompt = "GET IN"; frAction = 4; }
        if (!frAction) {
            int mk = fr.NearestMarker(fr.pos, 4.5f);
            if (mk >= 0) { prompt = std::string("START  ") + FreeRoam::EventName(fr.markers[mk].event); frAction = 10 + fr.markers[mk].event; }
        }
        return;
    }
    CarInput in = autoDrive ? ai.Drive(car, world) : input;
    if (autoDrive && fr.InsideGarage(car.pos, 2.5f)) { in = CarInput{}; in.throttle = 0.45f; }
    Step(in, dt);
    traffic.Update(world, car.pos, &car, dt);
    lastIdx = world.FindNearest(car.pos, lastIdx, 40);
    Feedback();
    ChaseCamera(dt);
    if (car.upsideTimer > 2.0f) recover();
    float kmh = car.SpeedKmh();
    int mk = fr.NearestMarker(car.pos, 7.0f);
    if (mk >= 0 && kmh < 40.0f) {
        prompt = std::string("START  ") + FreeRoam::EventName(fr.markers[mk].event);
        frAction = 10 + fr.markers[mk].event;
    } else if (kmh < 8.0f) {
        prompt = "GET OUT";
        frAction = 5;
    }
}

void GameCore::UpdateRace(float dt) {
    CarInput in = autoDrive ? ai.Drive(car, world) : input;
    bool hold = state == Countdown;
    if (hold) {
        countdown -= dt;
        int sec = (int)std::ceil(countdown - 1.0f);
        if (sec != lastBeep && sec >= 0 && sec <= 2) { audio->Beep(523, 0.18f, 0.3f); lastBeep = sec; }
        if (countdown > 4.0f) in.throttle = 0;
        float launch = car.rpm;
        in.hold = true;
        in.brake = in.steer = 0;
        in.handbrake = 1.0f;
        if (countdown <= 1.0f) {
            state = Racing;
            audio->Beep(1046, 0.4f, 0.35f);
            if (launch > 2900.0f && launch < 4450.0f) { car.launch = 0.5f; Say("PERFECT LAUNCH!", 1.6f); }
            else if (launch >= 4450.0f) { car.launch = -0.35f; Say("WHEELSPIN!", 1.4f); }
            else Say("GO!", 1.0f);
            for (Opponent& o : opps) o.car.launch = Fx().Range(-0.15f, 0.35f);
        }
    } else raceTime += dt;
    if (state == Finished) {
        in = CarInput();
        in.brake = 0.5f;
        in.steer = ai.Drive(car, world).steer;
    }
    UpdateOpponents(dt, hold);
    Step(in, dt);
    TrackProgress(car, lastIdx, progress);
    PostOpponents(dt, hold);
    if (mode == Drift && state == Racing) UpdateDrift(dt);
    Feedback();
    if (state == Finished) { FinishCamera(dt); return; }
    ChaseCamera(dt);
    if (state != Racing) return;
    float L = world.TrackLength();
    int lap = (int)std::floor(std::max(progress, 0.0f) / L);
    if (lap > lapShown && lap < Laps()) {
        lapShown = lap;
        Say(lap == Laps() - 1 ? "FINAL LAP" : "LAP " + std::to_string(lap + 1), 2.0f);
        audio->Beep(880, 0.12f, 0.2f);
    }
    bool wrong = Vector3DotProduct(car.vel, world.Sample(lastIdx).tan) < -3.0f;
    wrongT = wrong ? wrongT + dt : 0.0f;
    if (car.upsideTimer > 2.0f) recover();
    if (progress >= RaceLength()) {
        if (mode == Drift) BankDrift();
        finalTime = raceTime;
        finishPos = 1;
        for (const Opponent& o : opps) finishPos += o.finished ? 1 : 0;
        state = Finished;
        audio->Beep(finishPos == 1 ? 1320 : 880, 0.35f, 0.25f);
    }
}

void GameCore::UpdateDrift(float dt) {
    float speed = Vector3Length(car.vel), ang = 0, road = 0;
    V vf = FlatNorm(car.vel), ff = FlatNorm(car.Fwd());
    if (speed > 4.0f && Vector3DotProduct(car.vel, car.Fwd()) > 0) ang = std::acos(Clampf(vf.x * ff.x + vf.z * ff.z, -1.0f, 1.0f)) * RAD2DEG;
    driftAngle = Damp(driftAngle, ang, 10.0f, dt);
    for (auto& w : car.wh) road += w.road * 0.25f;
    if (ang > 12.0f && ang < 100.0f && speed > 8.0f && road > 0.4f) {
        driftActive = true;
        driftChainT = 0;
        driftCombo += (ang - 8.0f) * speed * dt * 0.5f * driftMult;
        driftMultT += dt;
        if (driftMultT > 2.2f && driftMult < 5) { ++driftMult; driftMultT = 0; audio->Beep(700 + 120 * driftMult, 0.06f, 0.15f); }
    } else if (driftActive) {
        driftChainT += dt;
        if (driftChainT > 1.3f) BankDrift();
    }
    if (driftActive && (car.impact > 4.0f || (road < 0.25f && speed > 6.0f))) {
        Say(car.impact > 4.0f ? "HIT THE WALL  -  COMBO LOST" : "OFF COURSE  -  COMBO LOST", 1.6f);
        driftCombo = driftMultT = 0;
        driftMult = 1;
        driftActive = false;
    }
}
void GameCore::BankDrift() {
    if (driftCombo >= 1.0f) {
        driftScore += driftCombo;
        Say("+" + std::to_string((int)driftCombo), 1.2f);
    }
    driftCombo = driftMultT = driftChainT = 0;
    driftMult = 1;
    driftActive = false;
}

void GameCore::Feedback() {
    if (car.impact > 3.0f) {
        HitSound hs = HitSound::Thud;
        switch ((ObsKind)car.hitKind) {
            case ObsKind::Wood: hs = HitSound::Wood; break;
            case ObsKind::Hay: hs = HitSound::Hay; break;
            case ObsKind::Metal:
            case ObsKind::Car: hs = HitSound::Metal; break;
            default: break;
        }
        audio->Impact(car.impact, hs);
        shake = std::max(shake, Sat(car.impact / 20.0f) * 0.25f);
        Kick(0.25f * Sat(car.impact / 15.0f), -0.8f * Sat(car.impact / 15.0f));
    }
    car.impact = 0;
    if (car.landing > 0) {
        if (car.landing > 3.0f) {
            audio->Impact(car.landing * 1.4f, HitSound::Landing);
            shake = std::max(shake, Sat(car.landing / 14.0f) * 0.12f);
        }
        Kick(-0.12f * car.landing, 0.0f);
        car.landing = 0;
    }
    if (car.shifts != lastShifts) {
        Kick(-0.06f, car.gear > 1 ? -0.35f : 0.25f);
        lastShifts = car.shifts;
    }
    if (car.backfires != lastBackfires) { audio->Backfire(2 + Fx().Int(0, 1)); flame = 1.0f; exhaust = 1.0f; lastBackfires = car.backfires; }
    if (car.crackles != lastCrackles) { audio->Pop(Fx().Range(0.3f, 0.6f)); flame = std::max(flame, 0.5f); exhaust = std::max(exhaust, 0.6f); lastCrackles = car.crackles; }
}

void GameCore::ChaseCamera(float dt) {
    V fwd = car.Fwd(), ff = FlatNorm(fwd), dir = ff;
    float speed = Vector3Length(car.vel);
    if (speed > 4.0f && car.ForwardSpeed() > 0) dir = FlatNorm(Vector3Lerp(ff, FlatNorm(car.vel), 0.35f));
    float target = std::atan2(dir.x, dir.z);
    float fov = 62.0f + std::min(speed * 3.6f, 180.0f) * 0.075f;
    Rng& r = Fx();
    float rough = speed * 0.0012f * (0.12f + 0.88f * car.surfLoose) * (1.2f - car.wh[0].road * 0.6f) + shake;
    V jit{r.Range(-1, 1) * rough, r.Range(-1, 1) * rough, r.Range(-1, 1) * rough};
    if (camMode <= 1) {
        float dist = camMode == 0 ? 6.3f : 9.5f, height = camMode == 0 ? 2.0f : 3.3f;
        camYaw = DampAngle(camYaw, target, 4.0f, dt);
        V back{std::sin(camYaw), 0, std::cos(camYaw)};
        V want = Vector3Add(Vector3Subtract(car.pos, Vector3Scale(back, dist)), {0, height, 0});
        camY = Damp(camY, want.y, 6.0f, dt);
        V cp{want.x, camY, want.z};
        float gh = world.Height(cp.x, cp.z) + 0.7f;
        if (cp.y < gh) cp.y = camY = gh;
        if (fr.Ready() && fr.InsideGarage(car.pos, -0.2f)) {
            // indoors the camera stays between the walls
            V l = fr.Garage().ToLocal(cp);
            l.x = Clampf(l.x, -fr.Garage().halfW + 0.5f, fr.Garage().halfW - 0.5f);
            l.z = std::max(l.z, -fr.Garage().halfD + 0.7f);
            cp = fr.Garage().ToWorld(l);
        }
        cam.position = Vector3Add(cp, jit);
        cam.target = Vector3Add(Vector3Add(car.pos, {0, 0.9f, 0}), Vector3Scale(back, 2.5f));
        cam.up = {0, 1, 0};
        cam.fovy = fov;
    } else {
        V cp = car.LocalToWorld(camMode == 2 ? V{0, 0.58f, 1.12f} : V{0.36f, 0.64f, -0.30f});
        cam.position = Vector3Add(cp, Vector3Scale(jit, camMode == 3 ? 0.3f : 0.5f));
        cam.target = Vector3Add(cp, Vector3Scale(Vector3Add(fwd, Vector3Scale(car.Up(), camMode == 2 ? -0.03f : -0.06f)), 10.0f));
        cam.up = Vector3Normalize(Vector3Lerp(car.Up(), {0, 1, 0}, camMode == 3 ? 0.35f : 0.6f));
        cam.fovy = fov + (camMode == 3 ? 10.0f : 4.0f);
        camYaw = target;
        camY = car.pos.y + 2.0f;
    }
    kickYv += (-60.0f * kickY - 9.0f * kickYv) * dt;
    kickZv += (-45.0f * kickZ - 8.0f * kickZv) * dt;
    kickY = Clampf(kickY + kickYv * dt, -0.6f, 0.6f);
    kickZ = Clampf(kickZ + kickZv * dt, -0.8f, 0.8f);
    float k = camMode >= 2 ? 0.35f : 1.0f;
    V kick = Vector3Add(Vector3Scale(cam.up, kickY * k), Vector3Scale(ff, kickZ * k));
    cam.position = Vector3Add(cam.position, kick);
    cam.target = Vector3Add(cam.target, Vector3Scale(kick, 0.5f));
    shake = Damp(shake, 0, 6.0f, dt);
}

void GameCore::FinishCamera(float dt) {
    // a slow walk round the car as it rolls to a stop
    camYaw += dt * 0.25f;
    V p{car.pos.x + std::sin(camYaw) * 6.2f, 0, car.pos.z + std::cos(camYaw) * 6.2f};
    p.y = std::max(world.Height(p.x, p.z) + 0.6f, car.pos.y + 1.0f);
    cam.position = DampV(cam.position, p, 3.0f, dt);
    cam.target = Vector3Add(car.pos, {0, 0.4f, 0});
    cam.up = {0, 1, 0};
    cam.fovy = 48.0f;
}

void GameCore::UpdateAudio() {
    AudioParams ap;
    ap.rpm = car.rpm;
    ap.throttle = car.throttle;
    ap.speed = Vector3Length(car.vel);
    float sk = 0, road = 0;
    for (auto& w : car.wh) { sk = std::max(sk, w.contact ? w.skid : 0.0f); road += w.road * 0.25f; }
    ap.skid = sk;
    ap.surface = road;
    ap.loose = car.surfLoose;
    ap.boost = car.boost;
    ap.limiter = car.limiter;
    ap.airborne = !car.grounded;
    ap.scrape = car.scrape;
    for (const V& s : world.spectators) ap.crowd = std::max(ap.crowd, 1.0f - Vector3Distance(s, car.pos) / 70.0f);
    if (world.theme) {
        ap.material = world.theme->snowyTrees ? 1 : world.theme->desert ? 2 : 0;
        ap.rain = world.theme->rain;
    }
    if (state == OnFoot || state == Idle) ap.engine = 0, ap.skid = ap.speed = 0;
    audio->Update(ap);
}

void GameCore::tick(double delta) {
    float dt = (float)std::min(delta, 0.1);
    if (loaded < 0) return;
    time += dt;
    msgT = std::max(0.0f, msgT - dt);
    if (state == OnFoot || state == FreeDrive) UpdateFree(dt);
    else if (state != Idle) UpdateRace(dt);
    input.shiftUp = input.shiftDown = false;
    // things that show on the car: hot brakes and pipes, heads thrown about in the cabin, road dirt
    flame = std::max(0.0f, flame - dt * 9.0f);
    exhaust = Damp(exhaust, 0.0f, 1.2f, dt);
    for (int i = 0; i < 4; ++i) {
        float heat = Sat(car.brake) * Sat(Vector3Length(car.vel) / 35.0f) * (i < 2 ? 1.0f : 0.6f);
        brakeHeat[i] = Damp(brakeHeat[i], heat, heat > brakeHeat[i] ? 1.1f : 0.5f, dt);
    }
    if (dt > 0) {
        V a = Vector3Scale(Vector3Subtract(car.vel, prevVel), 1.0f / dt);
        prevVel = car.vel;
        V l{Vector3DotProduct(a, Neg(car.Right())), Vector3DotProduct(a, car.Up()), Vector3DotProduct(a, car.Fwd())};
        V want{Clampf(-l.x * 0.004f, -0.05f, 0.05f), Clampf(-l.y * 0.002f, -0.03f, 0.03f), Clampf(-l.z * 0.004f, -0.06f, 0.06f)};
        head = DampV(head, want, 9.0f, dt);
        if (state == Racing || state == FreeDrive) dirt = std::min(0.6f, dirt + dt * 0.0025f * car.surfLoose * Sat(Vector3Length(car.vel) / 20.0f));
    }
    std::vector<V> cp{state == OnFoot ? fr.pos : car.pos}, cv{state == OnFoot ? V{0, 0, 0} : car.vel};
    for (const Opponent& o : opps) { cp.push_back(o.car.pos); cv.push_back(o.car.vel); }
    if (mode == Free) for (const Traffic::Item& t : traffic.Items()) { cp.push_back(t.pos); cv.push_back({0, 0, 0}); }
    flashes.clear();
    crowd.Update(world, cp, cv, cam.position, time, dt, world.theme->night, flashes);
    UpdateAudio();
    DrawScene(dt);
}

// ---------------------------------------------------------------------------------------------------------------------
// drawing
// ---------------------------------------------------------------------------------------------------------------------
CarPose GameCore::Pose(const Car& c, int slot) const {
    CarPose p;
    p.xf = c.Transform();
    p.steer = c.steerAngle;
    for (int i = 0; i < 4; ++i) {
        p.spin[i] = c.wh[i].spin;
        p.spinRate[i] = c.wh[i].spinVel;
        p.wheelLocal[i] = c.WheelCenterLocal(i);
        p.brakeHeat[i] = slot == 0 ? brakeHeat[i] : 0.0f;
    }
    p.brake = Sat(c.brake + c.handbrake);
    p.exhaustGlow = slot == 0 ? exhaust : 0.0f;
    p.rpm01 = c.rpm / std::max(1000.0f, c.redline + 600.0f);
    p.speed01 = c.SpeedKmh() / 220.0f;
    if (slot == 0) { p.headDriver = head; p.headCo = Vector3Scale(head, 1.2f); }
    p.coLook = Sat(0.6f + 0.6f * std::sin(time * 0.9f + slot * 1.7f));
    return p;
}
CarPose GameCore::Parked(int b) const {
    CarPose p;
    V at = Vector3Add(fr.BayPos(b), {0, 0.70f, 0});
    p.xf = MatrixMultiply(MatrixRotateY(fr.BayYaw()), MatrixTranslate(at.x, at.y, at.z));
    for (int i = 0; i < 4; ++i) {
        V l = car.wh[i].local;
        p.wheelLocal[i] = {l.x, l.y - (car.restLength - 0.09f), l.z};
    }
    return p;
}

void GameCore::DrawScene(float) {
    std::vector<DrawCmd>& cmds = Commands();
    cmds.clear();
    if (crowd.GetMesh().vertexCount > 0) {
        rend.SetMaterialTags(true);
        rend.Draw(crowd.GetMesh(), MatKind::Prop, MatrixIdentity());
        rend.SetMaterialTags(false);
    }
    CarLook look;
    look.dirt = dirt;
    if (world.theme) look.dirtColor = world.theme->dust;
    for (int i = 0; i < 4; ++i) look.damage[i] = car.zoneDamage[i];
    if (fr.Ready()) fr.DrawGarage(rend, false);
    if (mode == Free && fr.Ready()) {
        for (int b = 0; b < 2; ++b)
            if (!(frCarOut && frBay == b) && bayModelCar[b] >= 0) bayModel[b].Draw(rend, Parked(b));
        if (frCarOut) model.Draw(rend, Pose(car, 0), WHITE, &look, state == FreeDrive && camMode == 3);
        if (state == OnFoot) fr.DrawWalker(rend);
        traffic.Draw(rend, cam.position, 320.0f);
    } else if (state != Idle) {
        model.Draw(rend, Pose(car, 0), WHITE, &look, state != Finished && camMode == 3);
        for (size_t i = 0; i < opps.size(); ++i) {
            CarLook ol;
            if (world.theme) ol.dirtColor = world.theme->dust;
            oppModel[i].Draw(rend, Pose(opps[i].car, (int)i + 1), WHITE, &ol);
        }
    }

    RenderingServer* rs = RenderingServer::get_singleton();
    RID scenario = get_world_3d()->get_scenario();
    std::unordered_map<unsigned, int> used;
    for (const DrawCmd& c : cmds) {
        GpuMesh* g = FindMesh(c.mesh);
        if (!g) continue;
        std::vector<Inst>& v = pool[c.mesh];
        int k = used[c.mesh]++;
        if (k >= (int)v.size()) {
            Inst n;
            n.rid = rs->instance_create2(g->rid, scenario);
            n.visible = true;
            v.push_back(n);
        }
        Inst& in = v[k];
        rs->instance_set_transform(in.rid, ToGodot(c.xf));
        if (!in.visible) { rs->instance_set_visible(in.rid, true); in.visible = true; }
        if (in.slot != c.slot) {
            in.slot = c.slot;
            if (mats[c.slot].is_valid()) rs->instance_geometry_set_material_override(in.rid, mats[c.slot]->get_rid());
            bool cast = c.slot != kGlow && c.slot != kDecal && c.slot != kGlassCar;
            rs->instance_geometry_set_cast_shadows_setting(in.rid, cast ? RenderingServer::SHADOW_CASTING_SETTING_ON : RenderingServer::SHADOW_CASTING_SETTING_OFF);
            in.tint = {1, 2, 3, 4};
            in.dirt = -1;
        }
        if (!ColorIsEqual(in.tint, c.tint)) {
            in.tint = c.tint;
            rs->instance_geometry_set_shader_parameter(in.rid, "tint", ToGodot(c.tint));
        }
        if (std::fabs(in.dirt - c.dirt) > 0.004f) {
            in.dirt = c.dirt;
            godot::Color d = ToGodot(c.dirtCol);
            d.a = c.dirt;
            if (c.slot == kPaint || c.slot == kGlassCar || c.slot == kRubber) rs->instance_geometry_set_shader_parameter(in.rid, "dirt", d);
        }
    }
    // whatever was not drawn this time disappears; pieces of cars that no longer exist are thrown away
    for (auto it = pool.begin(); it != pool.end();) {
        if (!FindMesh(it->first)) {
            for (Inst& i : it->second) rs->free_rid(i.rid);
            it = pool.erase(it);
            continue;
        }
        auto u = used.find(it->first);
        for (size_t i = u == used.end() ? 0 : (size_t)u->second; i < it->second.size(); ++i)
            if (it->second[i].visible) { rs->instance_set_visible(it->second[i].rid, false); it->second[i].visible = false; }
        ++it;
    }
}

Transform3D GameCore::camera_transform() const {
    godot::Vector3 p = ToGodot(cam.position), t = ToGodot(cam.target);
    if (p.distance_squared_to(t) < 1e-6f) t = p + godot::Vector3(0, 0, 1);
    return Transform3D(Basis(), p).looking_at(t, ToGodot(cam.up));
}

Array GameCore::wheels() const {
    Array a;
    auto add = [&](const Car& c) {
        for (const WheelState& w : c.wh) {
            Dictionary d;
            d["pos"] = ToGodot(w.contactPoint);
            d["contact"] = w.contact;
            d["skid"] = w.skid;
            d["loose"] = w.loose;
            d["road"] = w.road;
            d["load"] = w.load;
            d["speed"] = Vector3Length(c.vel);
            d["vel"] = ToGodot(c.vel);
            a.push_back(d);
        }
    };
    if (state == FreeDrive || state >= Countdown) add(car);
    for (const Opponent& o : opps) add(o.car);
    return a;
}

Dictionary GameCore::hud() const {
    static const char* kStates[] = {"idle", "foot", "drive", "countdown", "race", "finished"};
    static const char* kModes[] = {"free", "race", "trial", "drift"};
    static const char* kCams[] = {"CHASE", "FAR", "BONNET", "COCKPIT"};
    Dictionary d;
    d["state"] = kStates[state];
    d["mode"] = kModes[mode];
    d["speed"] = car.SpeedKmh();
    d["rpm"] = car.rpm;
    d["redline"] = car.redline;
    d["gear"] = car.gear;
    d["boost"] = car.boost;
    d["prompt"] = prompt.c_str();
    d["action"] = frAction;
    d["message"] = msgT > 0 ? message.c_str() : "";
    d["countdown"] = state == Countdown ? countdown - 1.0f : 0.0f;
    d["time"] = state == Finished ? finalTime : raceTime;
    d["lap"] = std::min(Laps(), (int)std::floor(std::max(progress, 0.0f) / std::max(1.0f, world.TrackLength())) + 1);
    d["laps"] = Laps();
    d["position"] = Position();
    d["field"] = (int)opps.size() + 1;
    d["progress"] = progress / std::max(1.0f, RaceLength());
    d["wrong_way"] = wrongT > 1.2f;
    d["drift_score"] = driftScore;
    d["drift_combo"] = driftCombo;
    d["drift_mult"] = driftMult;
    d["drift_angle"] = driftAngle;
    d["camera"] = kCams[camMode];
    d["car"] = kCars[curCar].name;
    d["car_id"] = curCar;
    d["bay0"] = bay[0];
    d["bay1"] = bay[1];
    d["flame"] = flame;
    d["brake"] = car.brake;
    d["pos"] = ToGodot(state == OnFoot ? fr.pos : car.pos);
    d["yaw"] = state == OnFoot ? fr.yaw : std::atan2(car.Fwd().x, car.Fwd().z);
    PackedVector2Array others;
    for (const Opponent& o : opps) others.push_back(godot::Vector2(o.car.pos.x, o.car.pos.z));
    d["rivals"] = others;
    return d;
}

void GameCore::_bind_methods() {
#define DL_BIND(name, ...) ClassDB::bind_method(D_METHOD(#name, ##__VA_ARGS__), &GameCore::name)
    DL_BIND(stages);
    DL_BIND(cars);
    DL_BIND(set_material, "slot", "material");
    DL_BIND(load_stage, "stage", "time_of_day");
    DL_BIND(start, "mode");
    DL_BIND(theme);
    DL_BIND(lights);
    DL_BIND(markers);
    DL_BIND(set_drive_input, "steer", "throttle", "brake", "handbrake");
    DL_BIND(shift, "dir");
    DL_BIND(set_walk_input, "turn", "move", "run");
    DL_BIND(set_option, "name", "value");
    DL_BIND(interact);
    DL_BIND(recover);
    DL_BIND(next_camera);
    DL_BIND(skip_intro);
    DL_BIND(set_bay_car, "bay", "car");
    DL_BIND(teleport, "distance", "lateral");
    DL_BIND(tick, "delta");
    DL_BIND(hud);
    DL_BIND(standings);
    DL_BIND(wheels);
    DL_BIND(camera_transform);
    DL_BIND(camera_fov);
    DL_BIND(car_transform);
    DL_BIND(car_velocity);
    DL_BIND(audio_stream);
    DL_BIND(set_paused, "paused");
    DL_BIND(set_music, "level");
    DL_BIND(set_volume, "volume");
    DL_BIND(beep, "frequency", "seconds", "volume");
    DL_BIND(decal_image);
    DL_BIND(ground_height, "x", "z");
    DL_BIND(ground_image);
    DL_BIND(ground_colors);
    DL_BIND(ground_half);
    DL_BIND(map_line);
#undef DL_BIND
}

}  // namespace dlg
