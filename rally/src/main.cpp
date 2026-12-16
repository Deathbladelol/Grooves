// =============================================================================
//  DUSTLINE RALLY
//  A procedural rally racing game written in C++17 on top of raylib.
// =============================================================================
#include "ai.hpp"
#include "audio.hpp"
#include "car.hpp"
#include "carmodel.hpp"
#include "effects.hpp"
#include "hud.hpp"
#include "renderer.hpp"
#include "world.hpp"

#include "rlgl.h"

#include <cstdio>
#include <cstdlib>
#if defined(__ANDROID__)
#include <android/native_activity.h>
#include <android/window.h>
#include <unistd.h>
#include <android_native_app_glue.h>
extern "C" struct android_app* GetAndroidApp(void);  // provided by raylib's Android backend
#endif
#if defined(__EMSCRIPTEN__)
#include <emscripten/emscripten.h>
#endif
#include <cstring>
#include <string>
#include <vector>

using namespace rally;

namespace {

const float kPhysDt = 1.0f / 120.0f;
const float kRecDt = 1.0f / 30.0f;
const float kRecoveryPenalty = 5.0f;
const int kOpponents = 5;       // AI rivals in a quick race
const int kRaceLaps = 2;
const int kPlayerGridSlot = 4;  // third row: work your way through the field
const char* kSaveFile = "dustline_save.txt";
const char* kCameraNames[] = {"CHASE CAM", "FAR CHASE CAM", "BONNET CAM", "COCKPIT CAM"};

struct Settings {
    bool retro = false;   // 32-bit console look (240 lines, wobbly polygons, dithered 15-bit colour)
    bool classic = true;  // classic arcade-leaning handling
    bool manual = false;
    bool assists = true;
    bool notes = true;
    bool shadows = true;
    bool ghost = true;
    int livery = 0;
    int camMode = 0;
    float volume = 0.8f;
#if defined(DUSTLINE_LIGHT)
    float renderScale = 0.75f;
#else
    float renderScale = 1.0f;
#endif
};

// On-screen controls for touch devices (positions scale with screen height).
struct TouchLayout {
    Rectangle steer, gas, brake, hand, shiftUp, shiftDown, pause, camera, reset;
};

struct Frame {
    float t, progress;
    Vector3 pos;
    Quaternion rot;
    float steer, speed;
};

struct Opponent {
    Car car;
    AiDriver ai;
    CarInput in;
    std::string name;
    float basePace = 0.92f;
    float progress = 0;
    int lastIdx = 0;
    bool finished = false;
    float finishTime = 0;
    float stuck = 0, offTimer = 0;
    float dust[4] = {};
    int lastBackfires = 0, lastCrackles = 0;
    std::vector<Frame> rec;
};

enum class Screen { Title, StageSelect, Options, Countdown, Race, Pause, Finish, Replay };

struct LaunchOptions {
    int mode = -1;  // -1 default, 0 time trial, 1 race
    bool demo = false;
    bool selftest = false;
    float autotest = 0;
    std::string shots = "shot";
    int stage = 0;
    int width = 1600, height = 900;
    bool fullscreen = false;
    bool touch = false;
    int style = -1;  // -1 saved setting, 0 modern, 1 retro
    std::string engineWav;
    int cam = -1;  // force a camera (testing)
};

class Game {
public:
    bool Init(const LaunchOptions& o);
    void Run();
    bool Tick();  // one update + render; false when the game wants to quit
    void Shutdown();

private:
    // flow
    void LoadStage(int idx);
    void StartRace();
    void Finish();
    void RecoverCar(bool withPenalty);
    void Message(const std::string& m, float dur = 2.0f) { msg = m; msgTimer = dur; }

    // per frame
    void Update(float dt);
    void UpdateTitle(float dt);
    void UpdateRace(float dt, bool countdown);
    void UpdateFinish(float dt);
    void UpdateReplay(float dt);
    void UpdatePause();
    void StepCar(const CarInput& in, float dt);
    void TrackProgress();
    void TrackProgressOf(const Car& c, int& idx, float& prog) const;
    void SetupOpponents();
    void UpdateOpponents(float dt, bool hold);
    void PostStepOpponents(float dt, bool hold);
    void RecoverOpponent(Opponent& o);
    bool OppsLive() const {
        return oppsActive && screen != Screen::Title && screen != Screen::StageSelect && screen != Screen::Options;
    }
    float RaceLength() const { return raceMode ? world.TrackLength() * kRaceLaps : world.TrackLength(); }
    struct Standing {
        int opp;  // -1 = player
        bool finished;
        float time, progress;
    };
    std::vector<Standing> Standings() const;
    void EmitCarFx(const Car& c, float dt, int slot = 0, float* acc = nullptr, int* bf = nullptr, int* cr = nullptr, float popGain = 1.0f);
    void ExhaustFlame(const Car& c, float size, int count);
    void EmitFrameFx(const Frame& f, float dt);
    void ChaseCamera(float dt);
    void TvCamera(Vector3 target, float targetProgress, float dt);
    CarInput ReadDriveInput();
    CarPose PoseFromCar(const Car& c) const;
    CarPose PoseFromFrame(const Frame& f, float spin) const;
    bool SampleFrames(const std::vector<Frame>& v, float t, Frame& out) const;
    float GhostTimeAtProgress(float p) const;

    // rendering
    void Render();
    void RenderScene();
    void DrawHud();
    void DrawTitle();
    void DrawStageSelect();
    void DrawOptions();
    void DrawPause();
    void DrawFinish();
    void DrawCountdown();
    void DrawMenuList(const std::vector<std::string>& items, int sel, float x, float y, float w);

    // input helpers
    bool PadOk() const { return IsGamepadAvailable(0); }
    bool Up() const { return IsKeyPressed(KEY_UP) || IsKeyPressed(KEY_W) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_LEFT_FACE_UP)); }
    bool Down() const { return IsKeyPressed(KEY_DOWN) || IsKeyPressed(KEY_S) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_LEFT_FACE_DOWN)); }
    bool Left() const { return IsKeyPressed(KEY_LEFT) || IsKeyPressed(KEY_A) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_LEFT_FACE_LEFT)); }
    bool Right() const { return IsKeyPressed(KEY_RIGHT) || IsKeyPressed(KEY_D) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_LEFT_FACE_RIGHT)); }
    bool Confirm() const { return IsKeyPressed(KEY_ENTER) || IsKeyPressed(KEY_KP_ENTER) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_FACE_DOWN)); }
    bool Back() const { return IsKeyPressed(KEY_ESCAPE) || IsKeyPressed(KEY_BACKSPACE) || IsKeyPressed(KEY_BACK) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_FACE_RIGHT)); }
    // touch / mouse
    bool Tapped(Rectangle r) const { return IsMouseButtonPressed(MOUSE_BUTTON_LEFT) && CheckCollisionPointRec(GetMousePosition(), r); }
    int TapIndex(int count, float x, float y, float w) const {
        float s = hud.Scale();
        for (int i = 0; i < count; ++i)
            if (Tapped(Rectangle{x, y + i * 58 * s, w, 48 * s})) return i;
        return -1;
    }
    Rectangle BackButton() const {
        float s = hud.Scale();
        return Rectangle{80 * s, GetScreenHeight() - 120 * s, 220 * s, 64 * s};
    }
    TouchLayout Layout() const;
    CarInput ReadTouchInput(CarInput in);
    void DrawTouchControls();
    void MenuBeep() { audio.Beep(740, 0.04f, 0.15f); }
    void ConfirmBeep() { audio.Beep(1040, 0.07f, 0.2f); }

    // persistence
    void LoadSave();
    void ApplyStyle();
    void SaveSave();
    void LoadGhost(int idx);
    void SaveGhost(int idx);

    // subsystems
    LaunchOptions opts;
    Settings set;
    Renderer rend;
    World world;
    Car car;
    CarModel model;
    Effects fx;
    AudioEngine audio;
    Hud hud;
    AiDriver ai;
    std::vector<Opponent> opps;
    CarModel oppModel[kOpponents];
    int oppModelLivery = -1;
    bool raceMode = true;
    bool oppsActive = false;
    int finishPos = 0;
    int lapShown = 0;

    // state
    Screen screen = Screen::Title;
    Screen optionsReturn = Screen::Title;
    int stageIdx = 0;
    int loadedStage = -1;
    int menuSel = 0, stageSel = 0, optSel = 0, pauseSel = 0, finishSel = 0;
    float time = 0;
    float physAcc = 0;
    Camera3D cam{};
    float camYaw = 0, camY = 0;
    float shake = 0, flash = 0;
    float camNameTimer = 0;

    // run
    float raceTime = 0, penalty = 0, progress = 0, countdown = 0;
    int lastIdx = 0;
    int splitsPassed = 0;
    float splitTimes[3] = {}, splitDeltas[3] = {};
    bool splitHasDelta[3] = {};
    float splitFlash = 0;
    std::vector<Frame> rec, ghost;
    float recTimer = 0;
    std::vector<float> best;
    std::string msg;
    float msgTimer = 0;
    float wrongWayTimer = 0, offTimer = 0;
    bool newRecord = false;
    float finalTime = 0, prevBest = 0;
    int lastBackfires = 0, lastCrackles = 0;
    float dustAcc[4] = {};
    const PaceNote* lastNote = nullptr;
    int lastCountdownBeep = 99;

    // replay / tv camera
    float replayTime = 0;
    bool replayTv = true;
    float replaySpin = 0;
    float tvAnchor = -1e9f;
    Vector3 tvPos{};
    float titleProgress = 0;
    bool quit = false;

    // touch
    bool touchMode = false;
    bool touchHeld[9] = {};
    bool touchPrev[9] = {};
    float touchSteer = 0;
    bool touchSteering = false;

    // autotest
    float autotestClock = 0;
    int autotestFrames = 0;
    int shotIndex = 0;
};

// =============================================================================
// Init / shutdown
// =============================================================================
bool Game::Init(const LaunchOptions& o) {
    opts = o;
    SetConfigFlags(FLAG_WINDOW_RESIZABLE | FLAG_VSYNC_HINT);
#if defined(__ANDROID__)
    InitWindow(0, 0, "DUSTLINE RALLY");  // 0x0 = native display resolution, no letterboxing
#elif defined(__EMSCRIPTEN__)
    // fill the page; raylib follows the browser window from here on (FLAG_WINDOW_RESIZABLE)
    InitWindow(EM_ASM_INT({ return window.innerWidth; }), EM_ASM_INT({ return window.innerHeight; }), "DUSTLINE RALLY");
#else
    InitWindow(o.width, o.height, "DUSTLINE RALLY");
#endif
    if (!IsWindowReady()) return false;
    if (o.fullscreen) ToggleFullscreen();
    SetExitKey(KEY_NULL);
#if defined(__ANDROID__)
    touchMode = true;
    if (struct android_app* app = GetAndroidApp()) {
        if (app->activity) {
            // saves go to the app's private storage; keep the display awake while racing
            if (app->activity->internalDataPath && chdir(app->activity->internalDataPath) != 0)
                TraceLog(LOG_WARNING, "Dustline: cannot enter internal data path");
            ANativeActivity_setWindowFlags(app->activity, AWINDOW_FLAG_KEEP_SCREEN_ON | AWINDOW_FLAG_FULLSCREEN, 0);
        }
    }
    rend.shadowRes = 1536;
    SetTargetFPS(60);
#elif defined(__EMSCRIPTEN__)
    touchMode = o.touch;
    if (touchMode) rend.shadowRes = 1536;
#else
    touchMode = o.touch;
    SetTargetFPS(o.autotest > 0 ? 0 : 144);
#endif
    if (!rend.Init()) {
        TraceLog(LOG_ERROR, "Dustline: shader compilation failed");
        return false;
    }
    hud.Init();
    audio.Init();
    best.resize(Stages().size(), 0.0f);
    LoadSave();
    rend.renderScale = set.renderScale;
    if (o.style >= 0) set.retro = o.style == 1;
    if (o.mode >= 0) raceMode = o.mode == 1;
    ApplyStyle();
    set.livery %= (int)Liveries().size();
    audio.SetMaster(set.volume);
    model.Build(Liveries()[set.livery]);
    stageIdx = stageSel = std::min<int>(o.stage, (int)Stages().size() - 1);
    LoadStage(stageIdx);
    // attract mode car
    car.Reset(Vector3Add(world.PointAt(0), {0, 1.0f, 0}), world.TangentAt(0));
    car.pos.y = world.Height(car.pos.x, car.pos.z) + 0.8f;
    ai = AiDriver();
    ai.pace = 0.95f;
    titleProgress = 0;
    lastIdx = 0;
    if (o.demo) StartRace();
    return true;
}

void Game::Shutdown() {
    SaveSave();
    model.Unload();
    for (auto& m : oppModel) m.Unload();
    world.Unload();
    hud.Unload();
    rend.Unload();
    audio.Shutdown();
    CloseWindow();
}

// =============================================================================
// Persistence
// =============================================================================
void Game::LoadSave() {
    FILE* f = std::fopen(kSaveFile, "r");
    if (!f) return;
    char key[64];
    while (std::fscanf(f, "%63s", key) == 1) {
        if (!std::strcmp(key, "best")) {
            int i; float t;
            if (std::fscanf(f, "%d %f", &i, &t) == 2 && i >= 0 && i < (int)best.size()) best[i] = t;
        } else if (!std::strcmp(key, "manual")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.manual = v; }
        else if (!std::strcmp(key, "assists")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.assists = v; }
        else if (!std::strcmp(key, "notes")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.notes = v; }
        else if (!std::strcmp(key, "shadows")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.shadows = v; }
        else if (!std::strcmp(key, "ghost")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.ghost = v; }
        else if (!std::strcmp(key, "livery")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.livery = std::max(0, v); }
        else if (!std::strcmp(key, "camera")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.camMode = ((v % 4) + 4) % 4; }
        else if (!std::strcmp(key, "volume")) { float v; if (std::fscanf(f, "%f", &v) == 1) set.volume = Clampf(v, 0, 1); }
        else if (!std::strcmp(key, "retro")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.retro = v; }
        else if (!std::strcmp(key, "classic")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.classic = v; }
        else if (!std::strcmp(key, "scale")) { float v; if (std::fscanf(f, "%f", &v) == 1) set.renderScale = Clampf(v, 0.5f, 1.0f); }
    }
    std::fclose(f);
    rend.shadowsEnabled = set.shadows;
}

void Game::ApplyStyle() {
    rend.retro = set.retro;
    hud.SetRetro(set.retro);
    audio.SetLofi(set.retro);
    car.SetClassic(set.classic);
}

void Game::SaveSave() {
    if (opts.autotest > 0) return;
    FILE* f = std::fopen(kSaveFile, "w");
    if (!f) return;
    for (size_t i = 0; i < best.size(); ++i)
        if (best[i] > 0) std::fprintf(f, "best %d %.4f\n", (int)i, best[i]);
    std::fprintf(f, "retro %d\nclassic %d\n", set.retro, set.classic);
    std::fprintf(f, "manual %d\nassists %d\nnotes %d\nshadows %d\nghost %d\nlivery %d\ncamera %d\nvolume %.2f\nscale %.2f\n", set.manual,
                 set.assists, set.notes, set.shadows, set.ghost, set.livery, set.camMode, set.volume, set.renderScale);
    std::fclose(f);
}

void Game::LoadGhost(int idx) {
    ghost.clear();
    char path[64];
    std::snprintf(path, sizeof(path), "dustline_ghost_%d.bin", idx);
    FILE* f = std::fopen(path, "rb");
    if (!f) return;
    uint32_t n = 0;
    if (std::fread(&n, 4, 1, f) == 1 && n < 200000) {
        ghost.resize(n);
        if (std::fread(ghost.data(), sizeof(Frame), n, f) != n) ghost.clear();
    }
    std::fclose(f);
}

void Game::SaveGhost(int idx) {
    if (opts.autotest > 0) return;
    char path[64];
    std::snprintf(path, sizeof(path), "dustline_ghost_%d.bin", idx);
    FILE* f = std::fopen(path, "wb");
    if (!f) return;
    uint32_t n = (uint32_t)ghost.size();
    std::fwrite(&n, 4, 1, f);
    std::fwrite(ghost.data(), sizeof(Frame), n, f);
    std::fclose(f);
}

// =============================================================================
// Stage flow
// =============================================================================
void Game::LoadStage(int idx) {
    const StageDef& def = Stages()[idx];
    for (int i = 0; i < 2; ++i) {
        BeginDrawing();
        ClearBackground(Color{10, 12, 16, 255});
        float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
        hud.Text("LOADING STAGE", W * 0.5f, H * 0.42f, 28, Color{200, 200, 200, 255}, Align::Center);
        hud.Text(def.name, W * 0.5f, H * 0.47f, 60, WHITE, Align::Center);
        hud.Text(def.region, W * 0.5f, H * 0.555f, 26, Color{255, 190, 60, 255}, Align::Center);
        EndDrawing();
    }
    world.Generate(def);
    rend.ApplyTheme(*world.theme);
    fx.Clear();
    loadedStage = idx;
    stageIdx = idx;
    LoadGhost(idx);
}

void Game::StartRace() {
    if (loadedStage != stageIdx) LoadStage(stageIdx);
    fx.Clear();
    progress = -10.0f;
    float lat = 0;
    if (raceMode) {
        progress = -8.0f - (kPlayerGridSlot / 2) * 9.0f;
        lat = kPlayerGridSlot % 2 ? 1.5f : -1.5f;
    }
    Vector3 p = world.PointAt(progress, lat);
    p.y = world.Height(p.x, p.z) + 0.75f;
    car = Car();
    car.SetClassic(set.classic);
    car.Reset(p, world.TangentAt(progress));
    lastIdx = world.FindNearest(p, 0, -1);
    camYaw = std::atan2(car.Fwd().x, car.Fwd().z);
    camY = p.y + 2.0f;
    raceTime = penalty = 0;
    splitsPassed = 0;
    splitFlash = 0;
    for (int i = 0; i < 3; ++i) { splitTimes[i] = splitDeltas[i] = 0; splitHasDelta[i] = false; }
    rec.clear();
    recTimer = 0;
    msgTimer = 0;
    wrongWayTimer = offTimer = 0;
    newRecord = false;
    lastBackfires = lastCrackles = 0;
    lastNote = nullptr;
    countdown = 4.0f;
    lastCountdownBeep = 99;
    ai = AiDriver();
    ai.idx = lastIdx;
    lapShown = 0;
    finishPos = 0;
    SetupOpponents();
    physAcc = 0;
    shake = flash = 0;
    screen = Screen::Countdown;
    camNameTimer = 2.0f;
}

void Game::Finish() {
    finalTime = raceTime + penalty;
    prevBest = best[stageIdx];
    if (raceMode) {
        finishPos = 1;
        for (const Opponent& o : opps) finishPos += o.finished ? 1 : 0;
        screen = Screen::Finish;
        finishSel = 0;
        tvAnchor = -1e9f;
        newRecord = false;
        audio.Beep(finishPos == 1 ? 1320 : 880, 0.35f, 0.25f);
        return;
    }
    newRecord = prevBest <= 0 || finalTime < prevBest;
    if (newRecord) {
        best[stageIdx] = finalTime;
        ghost = rec;
        SaveGhost(stageIdx);
        SaveSave();
    }
    screen = Screen::Finish;
    finishSel = 0;
    tvAnchor = -1e9f;
    audio.Beep(1320, 0.35f, 0.25f);
}

void Game::RecoverCar(bool withPenalty) {
    float p = std::max(progress, -10.0f);
    Vector3 pos = world.PointAt(p);
    pos.y = world.Height(pos.x, pos.z) + 0.8f;
    float d = car.damage;
    car.Reset(pos, world.TangentAt(p));
    car.damage = d;
    lastIdx = world.FindNearest(pos, lastIdx, 80);
    for (int i = 0; i < 4; ++i) fx.Skid(i, pos, {1, 0, 0}, 0, false, BLACK);
    if (withPenalty) {
        penalty += kRecoveryPenalty;
        Message("RECOVERY  +5s");
    }
}

// =============================================================================
// Input
// =============================================================================
CarInput Game::ReadDriveInput() {
    CarInput in;
    float ks = 0;
    if (IsKeyDown(KEY_A) || IsKeyDown(KEY_LEFT)) ks -= 1;
    if (IsKeyDown(KEY_D) || IsKeyDown(KEY_RIGHT)) ks += 1;
    in.steer = ks;
    in.throttle = (IsKeyDown(KEY_W) || IsKeyDown(KEY_UP)) ? 1.0f : 0.0f;
    in.brake = (IsKeyDown(KEY_S) || IsKeyDown(KEY_DOWN)) ? 1.0f : 0.0f;
    in.handbrake = IsKeyDown(KEY_SPACE) ? 1.0f : 0.0f;
    in.shiftUp = IsKeyPressed(KEY_E) || IsKeyPressed(KEY_LEFT_SHIFT);
    in.shiftDown = IsKeyPressed(KEY_Q) || IsKeyPressed(KEY_LEFT_CONTROL);
    if (PadOk()) {
        float sx = GetGamepadAxisMovement(0, GAMEPAD_AXIS_LEFT_X);
        if (std::fabs(sx) > 0.1f) {
            float v = (std::fabs(sx) - 0.1f) / 0.9f;
            in.steer = Sign(sx) * v * (0.6f + 0.4f * v);
        }
        float rt = (GetGamepadAxisMovement(0, GAMEPAD_AXIS_RIGHT_TRIGGER) + 1.0f) * 0.5f;
        float lt = (GetGamepadAxisMovement(0, GAMEPAD_AXIS_LEFT_TRIGGER) + 1.0f) * 0.5f;
        if (rt > 0.03f) in.throttle = std::max(in.throttle, rt);
        if (lt > 0.03f) in.brake = std::max(in.brake, lt);
        if (IsGamepadButtonDown(0, GAMEPAD_BUTTON_RIGHT_FACE_DOWN) || IsGamepadButtonDown(0, GAMEPAD_BUTTON_RIGHT_FACE_LEFT))
            in.handbrake = 1.0f;
        if (IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_TRIGGER_1)) in.shiftUp = true;
        if (IsGamepadButtonPressed(0, GAMEPAD_BUTTON_LEFT_TRIGGER_1)) in.shiftDown = true;
    }
    return in;
}

// =============================================================================
// Touch controls
// =============================================================================
TouchLayout Game::Layout() const {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    TouchLayout L;
    L.steer = {40 * s, H - 260 * s, 560 * s, 200 * s};
    L.gas = {W - 250 * s, H - 440 * s, 210 * s, 400 * s};
    L.brake = {W - 490 * s, H - 290 * s, 220 * s, 250 * s};
    L.hand = {W - 490 * s, H - 560 * s, 220 * s, 240 * s};
    L.shiftUp = {40 * s, H - 430 * s, 170 * s, 140 * s};
    L.shiftDown = {230 * s, H - 430 * s, 170 * s, 140 * s};
    L.pause = {W - 280 * s, 300 * s, 78 * s, 78 * s};
    L.camera = {W - 194 * s, 300 * s, 78 * s, 78 * s};
    L.reset = {W - 108 * s, 300 * s, 78 * s, 78 * s};
    return L;
}

static Rectangle Grow(Rectangle r, float p) { return Rectangle{r.x - p, r.y - p, r.width + 2 * p, r.height + 2 * p}; }

CarInput Game::ReadTouchInput(CarInput in) {
    TouchLayout L = Layout();
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    for (int i = 0; i < 9; ++i) { touchPrev[i] = touchHeld[i]; touchHeld[i] = false; }
    std::vector<Vector2> pts;
    int n = GetTouchPointCount();
    for (int i = 0; i < n; ++i) pts.push_back(GetTouchPosition(i));
    if (pts.empty() && IsMouseButtonDown(MOUSE_BUTTON_LEFT)) pts.push_back(GetMousePosition());  // desktop testing
    const Rectangle btn[9] = {L.steer, Grow(L.gas, 20 * s), Grow(L.brake, 14 * s), Grow(L.hand, 14 * s), L.shiftUp, L.shiftDown,
                              Grow(L.pause, 10 * s), Grow(L.camera, 10 * s), Grow(L.reset, 10 * s)};
    touchSteering = false;
    for (Vector2 p : pts) {
        bool used = false;
        for (int b = 1; b < 9; ++b) {
            if ((b == 4 || b == 5) && !set.manual) continue;
            if (CheckCollisionPointRec(p, btn[b])) { touchHeld[b] = true; used = true; break; }
        }
        // steering: anywhere in the lower-left area, horizontal position relative to the bar centre
        if (!used && !touchSteering && p.x < W * 0.45f && p.y > H * 0.42f) {
            float cx = L.steer.x + L.steer.width * 0.5f;
            float v = Clampf((p.x - cx) / (L.steer.width * 0.42f), -1.0f, 1.0f);
            if (std::fabs(v) < 0.06f) v = 0;
            touchSteer = v;
            touchSteering = true;
            touchHeld[0] = true;
        }
    }
    if (!touchSteering) touchSteer = 0;
    if (touchSteering) in.steer = touchSteer;
    if (touchHeld[1]) in.throttle = 1.0f;
    if (touchHeld[2]) in.brake = 1.0f;
    if (touchHeld[3]) in.handbrake = 1.0f;
    if (touchHeld[4] && !touchPrev[4]) in.shiftUp = true;
    if (touchHeld[5] && !touchPrev[5]) in.shiftDown = true;
    return in;
}

void Game::DrawTouchControls() {
    if (!touchMode) return;
    TouchLayout L = Layout();
    float s = hud.Scale();
    auto pad = [&](Rectangle r, const char* label, bool on, Color accent, float size) {
        hud.Panel(r, on ? WithAlpha(accent, 0.55f) : Color{10, 12, 16, 110}, 0.22f);
        DrawRectangleRoundedLinesEx(r, 0.22f, 8, 3 * s, on ? accent : Color{255, 255, 255, 90});
        hud.Text(label, r.x + r.width * 0.5f, r.y + r.height * 0.5f - size * s * 0.55f, size, Color{255, 255, 255, (unsigned char)(on ? 255 : 190)},
                 Align::Center, false);
    };
    pad(L.gas, "GAS", touchHeld[1], Color{80, 220, 110, 255}, 34);
    pad(L.brake, "BRAKE", touchHeld[2], Color{240, 70, 60, 255}, 30);
    pad(L.hand, "HAND", touchHeld[3], Color{255, 180, 40, 255}, 30);
    if (set.manual) {
        pad(L.shiftUp, "+", touchHeld[4], Color{120, 180, 255, 255}, 48);
        pad(L.shiftDown, "-", touchHeld[5], Color{120, 180, 255, 255}, 48);
    }
    pad(L.pause, "II", touchHeld[6], WHITE, 28);
    pad(L.camera, "CAM", touchHeld[7], WHITE, 20);
    pad(L.reset, "RST", touchHeld[8], WHITE, 20);
    // steering bar
    Rectangle r = L.steer;
    float cy = r.y + r.height * 0.5f;
    Rectangle bar{r.x, cy - 10 * s, r.width, 20 * s};
    DrawRectangleRounded(bar, 1.0f, 8, Color{10, 12, 16, 130});
    float cx = r.x + r.width * 0.5f;
    float kx = cx + touchSteer * r.width * 0.42f;
    DrawRectangleRounded(Rectangle{std::min(cx, kx), cy - 10 * s, std::fabs(kx - cx), 20 * s}, 1.0f, 8, Color{255, 180, 40, 160});
    hud.Text("<", r.x + 20 * s, cy - 40 * s, 56, Color{255, 255, 255, 150}, Align::Left, false);
    hud.Text(">", r.x + r.width - 20 * s, cy - 40 * s, 56, Color{255, 255, 255, 150}, Align::Right, false);
    DrawCircleV({kx, cy}, 46 * s, touchSteering ? Color{255, 180, 40, 200} : Color{255, 255, 255, 70});
    DrawCircleLinesV({kx, cy}, 46 * s, Color{255, 255, 255, 160});
    if (!touchSteering) hud.Text("STEER", cx, cy + 50 * s, 18, Color{255, 255, 255, 140}, Align::Center, false);
}

// =============================================================================
// Simulation helpers
// =============================================================================
void Game::StepCar(const CarInput& in, float dt) {
    physAcc += std::min(dt, 0.1f);
    int steps = 0;
    while (physAcc >= kPhysDt && steps < 12) {
        car.Step(in, world, kPhysDt, set.assists, !set.manual);
        if (OppsLive()) {
            for (Opponent& o : opps) o.car.Step(o.in, world, kPhysDt, true, true);
            for (size_t i = 0; i < opps.size(); ++i) {
                Car::CollideCars(car, opps[i].car);
                for (size_t j = i + 1; j < opps.size(); ++j) Car::CollideCars(opps[i].car, opps[j].car);
            }
        }
        physAcc -= kPhysDt;
        ++steps;
    }
}

void Game::TrackProgress() { TrackProgressOf(car, lastIdx, progress); }

void Game::TrackProgressOf(const Car& c, int& last, float& prog) const {
    int idx = world.FindNearest(c.pos, last, 30);
    float L = world.TrackLength();
    float d = world.Sample(idx).dist - world.Sample(last).dist;
    if (d > L * 0.5f) d -= L;
    if (d < -L * 0.5f) d += L;
    prog += d;
    last = idx;
}

// -----------------------------------------------------------------------------
// Opponents
// -----------------------------------------------------------------------------
void Game::SetupOpponents() {
    opps.clear();
    oppsActive = raceMode;
    if (!raceMode) return;
    int nl = (int)Liveries().size();
    if (oppModelLivery != set.livery) {
        for (int i = 0; i < kOpponents; ++i) oppModel[i].Build(Liveries()[(set.livery + 1 + i) % nl]);
        oppModelLivery = set.livery;
    }
    static const char* kNames[kOpponents] = {"R. HALVORSEN", "M. DUVAL", "S. OKAFOR", "J. BRANDT", "L. MORENO"};
    Rng r((uint32_t)(stageIdx * 7919 + (int)(time * 1000.0f)));
    opps.resize(kOpponents);
    for (int i = 0; i < kOpponents; ++i) {
        Opponent& o = opps[i];
        int slot = i < kPlayerGridSlot ? i : i + 1;
        o.name = kNames[i];
        o.progress = -8.0f - (slot / 2) * 9.0f;
        float lat = slot % 2 ? 1.5f : -1.5f;
        Vector3 p = world.PointAt(o.progress, lat);
        p.y = world.Height(p.x, p.z) + 0.75f;
        o.car.SetClassic(true);
        o.car.Reset(p, world.TangentAt(o.progress));
        o.lastIdx = world.FindNearest(p, 0, -1);
        o.ai = AiDriver();
        o.ai.idx = o.lastIdx;
        // the front of the grid is quicker; a little spread so the pack strings out
        o.basePace = 0.955f - 0.014f * slot + r.Range(-0.01f, 0.01f);
    }
}

void Game::RecoverOpponent(Opponent& o) {
    float p = o.progress - 4.0f;
    Vector3 pos = world.PointAt(p);
    pos.y = world.Height(pos.x, pos.z) + 0.8f;
    o.car.Reset(pos, world.TangentAt(p));
    o.lastIdx = world.FindNearest(pos, o.lastIdx, 80);
    o.ai.idx = o.lastIdx;
    o.stuck = o.offTimer = 0;
}

void Game::UpdateOpponents(float dt, bool hold) {
    if (!OppsLive()) return;
    std::vector<AiDriver::Other> others;
    others.push_back({&car, progress});
    for (const Opponent& o : opps) others.push_back({&o.car, o.progress});
    for (Opponent& o : opps) {
        // gentle rubber band: rivals far behind find a little pace, runaway leaders ease off
        float gap = progress - o.progress;
        o.ai.pace = o.finished ? 0.75f : o.basePace + Clampf(gap * 0.0002f, -0.04f, 0.05f);
        o.ai.Traffic(o.car, o.progress, others, world, dt);
        o.in = o.ai.Drive(o.car, world);
        if (hold) {
            o.in = CarInput();
            o.in.brake = 1.0f;
            o.in.handbrake = 1.0f;
        }
    }
}

void Game::PostStepOpponents(float dt, bool hold) {
    if (!OppsLive()) return;
    float RL = RaceLength();
    for (size_t i = 0; i < opps.size(); ++i) {
        Opponent& o = opps[i];
        TrackProgressOf(o.car, o.lastIdx, o.progress);
        float camDist = Vector3Distance(o.car.pos, cam.position);
        if (camDist < 150.0f) {
            float near = Sat(1.0f - camDist / 110.0f);
            EmitCarFx(o.car, dt, (int)i + 1, o.dust, &o.lastBackfires, &o.lastCrackles, near * near * 0.7f);
        } else {
            o.lastBackfires = o.car.backfires;
            o.lastCrackles = o.car.crackles;
        }
        o.car.impact = 0;
        if (hold) continue;
        if (!o.finished && o.progress >= RL) {
            o.finished = true;
            o.finishTime = raceTime;
        }
        const TrackSample& s = world.Sample(o.lastIdx);
        float lateral = std::fabs(Vector3DotProduct(Vector3Subtract(o.car.pos, s.pos), s.right));
        o.offTimer = lateral > 14.0f ? o.offTimer + dt : 0.0f;
        o.stuck = Vector3Length(o.car.vel) < 1.5f ? o.stuck + dt : 0.0f;
        bool wrongWay = Vector3DotProduct(o.car.Fwd(), s.tan) < -0.3f;
        if (o.car.upsideTimer > 1.5f || o.offTimer > 3.0f || o.stuck > 3.5f || (wrongWay && o.stuck > 1.0f)) RecoverOpponent(o);
    }
}

std::vector<Game::Standing> Game::Standings() const {
    std::vector<Standing> v;
    bool playerDone = screen == Screen::Finish || screen == Screen::Replay;
    v.push_back({-1, raceMode && playerDone, finalTime, progress});
    for (size_t i = 0; i < opps.size(); ++i) v.push_back({(int)i, opps[i].finished, opps[i].finishTime, opps[i].progress});
    std::stable_sort(v.begin(), v.end(), [](const Standing& a, const Standing& b) {
        if (a.finished != b.finished) return a.finished;
        if (a.finished) return a.time < b.time;
        return a.progress > b.progress;
    });
    // the player's finishing order is fixed at the line
    if (playerDone && finishPos > 0) {
        auto it = std::find_if(v.begin(), v.end(), [](const Standing& s) { return s.opp < 0; });
        Standing me = *it;
        v.erase(it);
        v.insert(v.begin() + std::min<int>(finishPos - 1, (int)v.size()), me);
    }
    return v;
}


void Game::ExhaustFlame(const Car& c, float size, int count) {
    Rng& r = FxRng();
    Vector3 ex = c.LocalToWorld({0.5f, -0.34f, -2.12f});
    for (int k = 0; k < count; ++k) {
        Vector3 v = Vector3Add(Vector3Add(Vector3Scale(c.Fwd(), -r.Range(3, 7) * size), c.vel), {r.Range(-0.6f, 0.6f), r.Range(0, 0.6f), r.Range(-0.6f, 0.6f)});
        fx.Emit(PType::Flame, ex, v, Color{255, (unsigned char)r.Int(110, 190), 40, 255}, 0.55f * size, 0.15f * size, 0.12f + 0.08f * size);
    }
}

void Game::EmitCarFx(const Car& c, float dt, int slot, float* acc, int* bf, int* cr, float popGain) {
    if (!acc) acc = dustAcc;
    if (!bf) bf = &lastBackfires;
    if (!cr) cr = &lastCrackles;
    const Theme& th = *world.theme;
    Rng& r = FxRng();
    float speed = Vector3Length(c.vel);
    Color dust = th.dust;
    for (int i = 0; i < 4; ++i) {
        const WheelState& w = c.wh[i];
        Color tone = th.snowyTrees ? Rgb(150, 156, 170) : ColorScale(th.dirt, 0.5f);
        fx.Skid(slot * 4 + i, w.contactPoint, c.Right(), w.skid, w.contact, tone);
        if (!w.contact) continue;
        float surf = 0.55f + 0.45f * w.road;
        float rate = (std::max(0.0f, speed - 3.0f) * 0.55f + w.skid * 30.0f) * surf;
        acc[i] += rate * dt;
        while (acc[i] >= 1.0f) {
            acc[i] -= 1.0f;
            Vector3 p = Vector3Add(w.contactPoint, {r.Range(-0.3f, 0.3f), 0.15f, r.Range(-0.3f, 0.3f)});
            Vector3 v = Vector3Add(Vector3Scale(c.vel, r.Range(0.05f, 0.3f)), {r.Range(-1.5f, 1.5f), r.Range(0.4f, 2.2f), r.Range(-1.5f, 1.5f)});
            Color dc = ColorScale(dust, r.Range(0.85f, 1.1f));
            dc.a = (unsigned char)(th.snowyTrees ? 170 : 150);
            float big = th.snowyTrees ? 1.3f : 1.0f;
            fx.Emit(PType::Dust, p, v, dc, 0.7f * big, (3.0f + speed * 0.06f + w.skid * 2.0f) * big, 2.2f + w.skid);
            if ((w.skid > 0.3f || speed > 18.0f) && r.Chance(0.35f)) {
                Vector3 dv = Vector3Add(Vector3Scale(c.vel, -0.15f), {r.Range(-2, 2), r.Range(2.5f, 5.5f), r.Range(-2, 2)});
                fx.Emit(PType::Debris, p, Vector3Add(dv, Vector3Scale(c.vel, 0.6f)), ColorScale(th.dirt, 0.45f), 0.1f, 0.08f, 1.0f);
            }
        }
    }
    if (c.scrape > 0.25f) {
        for (int k = 0; k < 3; ++k) {
            Vector3 p = c.LocalToWorld({r.Range(-0.8f, 0.8f), -0.3f, r.Range(-1.8f, 1.8f)});
            Vector3 v = Vector3Add(Vector3Scale(c.vel, 0.5f), {r.Range(-3, 3), r.Range(1, 4), r.Range(-3, 3)});
            fx.Emit(PType::Spark, p, v, Color{255, 200, 90, 255}, 0.18f, 0.05f, 0.5f);
        }
    }
    // exhaust bangs: big ones on shifts and lift-off, crackles on the overrun
    int bangs = c.backfires - *bf, cracks = c.crackles - *cr;
    *bf = c.backfires;
    *cr = c.crackles;
    if (bangs > 0) {
        if (popGain > 0.02f) {
            int after = std::min(3, bangs) + (FxRng().Chance(0.5f) ? 1 : 0);
            audio.Pop(popGain);
            for (int k = 0; k < after; ++k) audio.Pop((0.4f + 0.25f * FxRng().F()) * popGain);
        }
        ExhaustFlame(c, 1.0f, 8);
    }
    if (cracks > 0) {
        if (popGain > 0.02f) for (int k = 0; k < std::min(2, cracks); ++k) audio.Pop((0.35f + 0.3f * FxRng().F()) * popGain);
        ExhaustFlame(c, 0.6f, 3);
    }
}

void Game::EmitFrameFx(const Frame& f, float dt) {
    // simplified dust for replays: wheels are at rest pose
    const Theme& th = *world.theme;
    Rng& r = FxRng();
    float rate = std::max(0.0f, f.speed - 3.0f) * 2.0f;
    dustAcc[0] += rate * dt;
    while (dustAcc[0] >= 1.0f) {
        dustAcc[0] -= 1.0f;
        Vector3 local{r.Chance(0.5f) ? 0.8f : -0.8f, -0.65f, r.Chance(0.5f) ? 1.3f : -1.25f};
        Vector3 p = Vector3Add(f.pos, Vector3RotateByQuaternion(local, f.rot));
        Vector3 fwd = Vector3RotateByQuaternion({0, 0, 1}, f.rot);
        Vector3 v = Vector3Add(Vector3Scale(fwd, f.speed * r.Range(0.05f, 0.3f)), {r.Range(-1.5f, 1.5f), r.Range(0.4f, 2.2f), r.Range(-1.5f, 1.5f)});
        Color dc = th.dust;
        dc.a = 150;
        fx.Emit(PType::Dust, p, v, dc, 0.7f, 3.0f + f.speed * 0.06f, 2.2f);
    }
}

bool Game::SampleFrames(const std::vector<Frame>& v, float t, Frame& out) const {
    if (v.size() < 2) return false;
    if (t <= v.front().t) { out = v.front(); return true; }
    if (t >= v.back().t) { out = v.back(); return true; }
    size_t lo = 0, hi = v.size() - 1;
    while (hi - lo > 1) {
        size_t mid = (lo + hi) / 2;
        if (v[mid].t <= t) lo = mid; else hi = mid;
    }
    const Frame& a = v[lo];
    const Frame& b = v[hi];
    float k = (t - a.t) / std::max(1e-5f, b.t - a.t);
    out.t = t;
    out.progress = a.progress + (b.progress - a.progress) * k;
    out.pos = Vector3Lerp(a.pos, b.pos, k);
    out.rot = QuaternionSlerp(a.rot, b.rot, k);
    out.steer = a.steer + (b.steer - a.steer) * k;
    out.speed = a.speed + (b.speed - a.speed) * k;
    return true;
}

float Game::GhostTimeAtProgress(float p) const {
    if (ghost.size() < 2) return -1;
    size_t lo = 0, hi = ghost.size() - 1;
    if (p <= ghost.front().progress) return ghost.front().t;
    if (p >= ghost.back().progress) return ghost.back().t;
    while (hi - lo > 1) {
        size_t mid = (lo + hi) / 2;
        if (ghost[mid].progress <= p) lo = mid; else hi = mid;
    }
    const Frame& a = ghost[lo];
    const Frame& b = ghost[hi];
    float k = (p - a.progress) / std::max(1e-4f, b.progress - a.progress);
    return a.t + (b.t - a.t) * Sat(k);
}

CarPose Game::PoseFromCar(const Car& c) const {
    CarPose p;
    p.xf = c.Transform();
    p.steer = c.steerAngle;
    for (int i = 0; i < 4; ++i) {
        p.spin[i] = c.wh[i].spin;
        p.wheelLocal[i] = c.WheelCenterLocal(i);
    }
    p.brake = Sat(c.brake + c.handbrake);
    return p;
}

CarPose Game::PoseFromFrame(const Frame& f, float spin) const {
    CarPose p;
    p.xf = MatrixMultiply(QuaternionToMatrix(f.rot), MatrixTranslate(f.pos.x, f.pos.y, f.pos.z));
    p.steer = f.steer;
    for (int i = 0; i < 4; ++i) {
        p.spin[i] = spin;
        Vector3 l = car.wh[i].local;
        p.wheelLocal[i] = {l.x, l.y - (car.restLength - 0.09f), l.z};
    }
    return p;
}

// =============================================================================
// Cameras
// =============================================================================
void Game::ChaseCamera(float dt) {
    Vector3 fwd = car.Fwd();
    Vector3 ff = FlatNorm(fwd);
    float speed = Vector3Length(car.vel);
    Vector3 dir = ff;
    if (speed > 4.0f && car.ForwardSpeed() > 0) dir = FlatNorm(Vector3Lerp(ff, FlatNorm(car.vel), 0.35f));
    float targetYaw = std::atan2(dir.x, dir.z);
    int mode = set.camMode;
    float fov = (set.retro ? 56.0f : 62.0f) + std::min(speed * 3.6f, 180.0f) * 0.075f;
    Rng& r = FxRng();
    float roadShake = speed * 0.0012f * (1.2f - car.wh[0].road * 0.6f) + shake;
    Vector3 jitter{r.Range(-1, 1) * roadShake, r.Range(-1, 1) * roadShake, r.Range(-1, 1) * roadShake};
    if (mode <= 1) {
        // the retro style uses a low, tight chase camera that swings round a little later
        float dist = mode == 0 ? (set.retro ? 5.4f : 6.3f) : 9.5f;
        float height = mode == 0 ? (set.retro ? 1.55f : 2.0f) : 3.3f;
        camYaw = DampAngle(camYaw, targetYaw, set.retro ? 3.2f : 4.0f, dt);
        Vector3 back{std::sin(camYaw), 0, std::cos(camYaw)};
        Vector3 desired = Vector3Add(Vector3Subtract(car.pos, Vector3Scale(back, dist)), {0, height, 0});
        camY = Damp(camY, desired.y, 6.0f, dt);
        Vector3 cp{desired.x, camY, desired.z};
        float gh = world.Height(cp.x, cp.z) + 0.7f;
        if (cp.y < gh) { cp.y = gh; camY = gh; }
        cam.position = Vector3Add(cp, jitter);
        cam.target = Vector3Add(Vector3Add(car.pos, {0, 0.9f, 0}), Vector3Scale(back, 2.5f));
        cam.up = {0, 1, 0};
        cam.fovy = fov;
    } else {
        // bonnet: low on the hood looking over it; cockpit: driver's eye point (left-hand drive)
        Vector3 local = mode == 2 ? Vector3{0, 0.58f, 1.12f} : Vector3{0.36f, 0.68f, -0.30f};
        Vector3 cp = car.LocalToWorld(local);
        cam.position = Vector3Add(cp, Vector3Scale(jitter, mode == 3 ? 0.3f : 0.5f));
        Vector3 look = Vector3Add(fwd, Vector3Scale(car.Up(), mode == 2 ? -0.03f : -0.06f));
        cam.target = Vector3Add(cp, Vector3Scale(look, 10.0f));
        cam.up = Vector3Normalize(Vector3Lerp(car.Up(), {0, 1, 0}, mode == 3 ? 0.35f : 0.6f));
        cam.fovy = fov + (mode == 3 ? 10.0f : 4.0f);
        camYaw = targetYaw;
        camY = car.pos.y + 2.0f;
    }
    cam.projection = CAMERA_PERSPECTIVE;
}

void Game::TvCamera(Vector3 target, float targetProgress, float dt) {
    (void)dt;
    Rng& r = FxRng();
    if (targetProgress > tvAnchor + 28.0f || targetProgress < tvAnchor - 160.0f) {
        // pick a trackside spot that is not inside a tree canopy (wide conifers reach ~5 m from the trunk)
        for (int attempt = 0; attempt < 16; ++attempt) {
            tvAnchor = targetProgress + r.Range(50.0f, 85.0f);
            float side = r.Chance(0.5f) ? -1.0f : 1.0f;
            Vector3 p = world.PointAt(tvAnchor, side * (world.roadHalfWidth + r.Range(4.0f, 11.0f)));
            p.y = std::max(world.Height(p.x, p.z), world.PointAt(tvAnchor).y) + r.Range(1.3f, 4.5f);
            bool blocked = false;
            world.ForEachObstacleNear(p.x, p.z, 7.0f, [&](const Obstacle& o) {
                float dx = o.x - p.x, dz = o.z - p.z;
                if (o.h > 4.0f && dx * dx + dz * dz < 6.0f * 6.0f) blocked = true;
                else if (dx * dx + dz * dz < (o.r + 1.0f) * (o.r + 1.0f)) blocked = true;
            });
            tvPos = p;
            if (!blocked) break;
        }
    }
    cam.position = tvPos;
    cam.target = Vector3Add(target, {0, 0.6f, 0});
    cam.up = {0, 1, 0};
    float dist = Vector3Distance(tvPos, target);
    cam.fovy = Clampf(2.0f * std::atan(9.0f / std::max(dist, 1.0f)) * RAD2DEG, 14.0f, 65.0f);
    cam.projection = CAMERA_PERSPECTIVE;
}

// =============================================================================
// Update
// =============================================================================
void Game::Update(float dt) {
    time += dt;
    if (msgTimer > 0) msgTimer -= dt;
    if (splitFlash > 0) splitFlash -= dt;
    if (camNameTimer > 0) camNameTimer -= dt;
    shake = Damp(shake, 0, 6, dt);
    flash = Damp(flash, 0, 3, dt);

    if (IsKeyPressed(KEY_F11)) ToggleFullscreen();

    AudioParams ap;
    switch (screen) {
        case Screen::Title:
        case Screen::StageSelect:
        case Screen::Options:
            UpdateTitle(dt);
            break;
        case Screen::Countdown:
            UpdateRace(dt, true);
            break;
        case Screen::Race:
            UpdateRace(dt, false);
            break;
        case Screen::Pause:
            UpdatePause();
            break;
        case Screen::Finish:
            UpdateFinish(dt);
            break;
        case Screen::Replay:
            UpdateReplay(dt);
            break;
    }
    if (screen != Screen::Replay) {
        ap.rpm = car.rpm;
        ap.throttle = car.throttle;
        ap.speed = Vector3Length(car.vel);
        float sk = 0, road = 0;
        for (auto& w : car.wh) { sk = std::max(sk, w.contact ? w.skid : 0.0f); road += w.road * 0.25f; }
        ap.skid = sk;
        ap.surface = road;
        ap.boost = car.boost;
        ap.limiter = car.limiter;
        ap.airborne = !car.grounded;
        ap.scrape = car.scrape;
        float crowd = 0;
        for (const Vector3& s : world.spectators) crowd = std::max(crowd, 1.0f - Vector3Distance(s, car.pos) / 70.0f);
        ap.crowd = crowd;
    }
    bool menuQuiet = screen == Screen::Title || screen == Screen::StageSelect || screen == Screen::Options;
    audio.SetMaster(set.volume * (menuQuiet ? 0.35f : 1.0f));
    audio.SetPaused(screen == Screen::Pause);
    audio.Update(ap);
    fx.Update(screen == Screen::Pause ? 0.0f : dt, world);
}

void Game::UpdateTitle(float dt) {
    // attract mode: AI lapping the stage with TV cameras
    CarInput in = ai.Drive(car, world);
    StepCar(in, dt);
    TrackProgress();
    titleProgress = progress;
    if (car.upsideTimer > 1.5f) RecoverCar(false);
    EmitCarFx(car, dt);
    TvCamera(car.pos, progress, dt);
    if (car.impact > 0) car.impact = 0;

    float s = hud.Scale();
    if (screen == Screen::Title) {
        const int items = 5;
        if (Up()) { menuSel = (menuSel + items - 1) % items; MenuBeep(); }
        if (Down()) { menuSel = (menuSel + 1) % items; MenuBeep(); }
        int tap = TapIndex(items, 80 * s, 330 * s, 420 * s);
        if (tap >= 0) menuSel = tap;
        if (Confirm() || tap >= 0) {
            ConfirmBeep();
            if (menuSel == 0) { raceMode = true; StartRace(); }
            else if (menuSel == 1) { raceMode = false; StartRace(); }
            else if (menuSel == 2) { screen = Screen::StageSelect; stageSel = stageIdx; }
            else if (menuSel == 3) { screen = Screen::Options; optionsReturn = Screen::Title; optSel = 0; }
            else quit = true;
        }
        if (Back()) quit = true;
    } else if (screen == Screen::StageSelect) {
        int n = (int)Stages().size();
        if (Up()) { stageSel = (stageSel + n - 1) % n; MenuBeep(); }
        if (Down()) { stageSel = (stageSel + 1) % n; MenuBeep(); }
        int tap = TapIndex(n, 80 * s, 160 * s, 440 * s);
        Rectangle modeBtn{620 * s, 440 * s, 480 * s, 56 * s};
        if (Left() || Right() || Tapped(modeBtn)) { raceMode = !raceMode; MenuBeep(); }
        bool start = Confirm() || (tap >= 0 && tap == stageSel) ||
                     (Tapped(Rectangle{580 * s, 160 * s, 560 * s, 400 * s}) && !Tapped(modeBtn));
        if (tap >= 0 && tap != stageSel) { stageSel = tap; MenuBeep(); }
        if (start) {
            ConfirmBeep();
            stageIdx = stageSel;
            StartRace();
        }
        if (Back() || Tapped(BackButton())) { screen = Screen::Title; MenuBeep(); }
    } else if (screen == Screen::Options) {
        const int items = 11;
        if (Up()) { optSel = (optSel + items - 1) % items; MenuBeep(); }
        if (Down()) { optSel = (optSel + 1) % items; MenuBeep(); }
        int dir = Left() ? -1 : (Right() ? 1 : 0);
        int tap = TapIndex(items, 80 * s, 160 * s, 620 * s);
        bool tapBack = tap == items - 1;
        if (tap >= 0) optSel = tap;
        if ((Confirm() || tap >= 0) && optSel != items - 1) dir = 1;
        if (dir != 0) {
            MenuBeep();
            switch (optSel) {
                case 0: set.retro = !set.retro; ApplyStyle(); break;
                case 1: set.classic = !set.classic; ApplyStyle(); break;
                case 2: set.manual = !set.manual; break;
                case 3: set.assists = !set.assists; break;
                case 4: set.notes = !set.notes; break;
                case 5: set.ghost = !set.ghost; break;
                case 6: set.shadows = !set.shadows; rend.shadowsEnabled = set.shadows; break;
                case 7: {
                    int n = (int)Liveries().size();
                    set.livery = ((set.livery + dir) % n + n) % n;
                    model.Build(Liveries()[set.livery]);
                    break;
                }
                case 8: {
                    float v = set.volume + dir * 0.1f;
                    if (tap >= 0 && v > 1.05f) v = 0.0f;  // taps cycle round
                    set.volume = Clampf(v, 0.0f, 1.0f);
                    break;
                }
                case 9: {
                    float v = set.renderScale + dir * 0.125f;
                    if (v > 1.01f) v = tap >= 0 || Confirm() ? 0.5f : 1.0f;
                    set.renderScale = Clampf(v, 0.5f, 1.0f);
                    rend.renderScale = set.renderScale;
                    break;
                }
                default: break;
            }
        }
        if ((Confirm() && optSel == items - 1) || tapBack || Back()) {
            SaveSave();
            screen = optionsReturn;
            MenuBeep();
        }
    }
}

void Game::UpdateRace(float dt, bool countdownPhase) {
    bool aiDrive = opts.demo || opts.autotest > 0;
    CarInput in = aiDrive ? ai.Drive(car, world) : ReadDriveInput();
    if (touchMode && !aiDrive) in = ReadTouchInput(in);
    auto touchPressed = [&](int b) { return touchMode && touchHeld[b] && !touchPrev[b]; };

    if (IsKeyPressed(KEY_C) || touchPressed(7) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_FACE_UP))) {
        set.camMode = (set.camMode + 1) % 4;
        camNameTimer = 1.6f;
    }
    if (IsKeyPressed(KEY_ESCAPE) || IsKeyPressed(KEY_P) || IsKeyPressed(KEY_BACK) || touchPressed(6) || (!IsWindowFocused() && opts.autotest <= 0) ||
        (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_MIDDLE_RIGHT))) {
        screen = Screen::Pause;
        pauseSel = 0;
        MenuBeep();
        return;
    }

    if (countdownPhase) {
        countdown -= dt;
        int sec = (int)std::ceil(countdown - 1.0f);
        if (sec != lastCountdownBeep && sec >= 0 && sec <= 2) {
            audio.Beep(523, 0.18f, 0.3f);
            lastCountdownBeep = sec;
        }
        in.brake = 1.0f;
        in.handbrake = 1.0f;
        in.steer = 0;
        if (countdown <= 1.0f) {
            screen = Screen::Race;
            audio.Beep(1046, 0.4f, 0.35f);
            Message("GO!", 1.0f);
        }
    } else {
        raceTime += dt;
    }

    UpdateOpponents(dt, countdownPhase);
    StepCar(in, dt);
    TrackProgress();
    EmitCarFx(car, dt);
    PostStepOpponents(dt, countdownPhase);

    // impacts
    if (car.impact > 3.0f) {
        audio.Impact(car.impact);
        shake = std::max(shake, Sat(car.impact / 20.0f) * 0.25f);
        if (car.impact > 6.0f) flash = std::max(flash, Sat(car.impact / 18.0f));
    }
    car.impact = 0;

    if (!countdownPhase) {
        // recording
        recTimer += dt;
        if (recTimer >= kRecDt || rec.empty()) {
            recTimer = 0;
            rec.push_back(Frame{raceTime + penalty, progress, car.pos, car.rot, car.steerAngle, Vector3Length(car.vel)});
            for (Opponent& o : opps)
                o.rec.push_back(Frame{raceTime + penalty, o.progress, o.car.pos, o.car.rot, o.car.steerAngle, Vector3Length(o.car.vel)});
        }
        // splits
        float L = world.TrackLength();
        if (raceMode) {
            int lap = (int)std::floor(std::max(progress, 0.0f) / L);
            if (lap > lapShown && lap < kRaceLaps) {
                lapShown = lap;
                Message(lap == kRaceLaps - 1 ? "FINAL LAP" : "LAP " + std::to_string(lap + 1), 2.0f);
                audio.Beep(880, 0.12f, 0.2f);
            }
        }
        while (!raceMode && splitsPassed < 3 && progress >= L * (splitsPassed + 1) * 0.25f) {
            int k = splitsPassed;
            splitTimes[k] = raceTime + penalty;
            float gt = GhostTimeAtProgress(progress);
            splitHasDelta[k] = gt >= 0;
            splitDeltas[k] = gt >= 0 ? splitTimes[k] - gt : 0;
            ++splitsPassed;
            splitFlash = 2.5f;
            char buf[64];
            if (splitHasDelta[k]) std::snprintf(buf, sizeof(buf), "SPLIT %d   %s", k + 1, Hud::FormatTime(splitDeltas[k], true).c_str());
            else std::snprintf(buf, sizeof(buf), "SPLIT %d   %s", k + 1, Hud::FormatTime(splitTimes[k]).c_str());
            Message(buf, 2.5f);
            audio.Beep(splitHasDelta[k] && splitDeltas[k] > 0 ? 440 : 880, 0.12f, 0.2f);
        }
        if (progress >= RaceLength()) {
            Finish();
            return;
        }
        // recovery
        const TrackSample& s = world.Sample(lastIdx);
        float lateral = std::fabs(Vector3DotProduct(Vector3Subtract(car.pos, s.pos), s.right));
        offTimer = lateral > 30.0f ? offTimer + dt : 0.0f;
        bool backwards = Vector3DotProduct(car.vel, s.tan) < -3.0f && Vector3DotProduct(car.Fwd(), s.tan) < -0.2f;
        wrongWayTimer = backwards ? wrongWayTimer + dt : 0.0f;
        bool resetPressed = IsKeyPressed(KEY_R) || touchPressed(8) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_MIDDLE_LEFT));
        if (resetPressed || car.upsideTimer > 2.0f || offTimer > 8.0f || (aiDrive && Vector3Length(car.vel) < 1.0f && raceTime > 5 && ai.idx >= 0 && car.upsideTimer > 0.5f))
            RecoverCar(!raceMode);
    }

    ChaseCamera(dt);

    // autotest: cycle cameras and capture screenshots
    if (opts.autotest > 0 && !countdownPhase) {
        autotestClock += dt;
        static const float shotTimes[] = {3.0f, 9.0f, 15.0f, 24.0f, 34.0f, 46.0f};
        static const int shotCams[] = {0, 0, 1, 3, 2, 0};
        for (int k = 0; k < 6; ++k)
            if (shotIndex == k && autotestClock > shotTimes[k] - 1.5f) set.camMode = opts.cam >= 0 ? opts.cam : shotCams[k];
        if (autotestClock >= opts.autotest) quit = true;
    }
}

void Game::UpdateFinish(float dt) {
    // car rolls to a stop
    CarInput in;
    in.brake = 0.5f;
    in.steer = ai.Drive(car, world).steer;
    if (oppsActive) raceTime += dt;  // keep the clock running for the rest of the field
    UpdateOpponents(dt, false);
    StepCar(in, dt);
    TrackProgress();
    EmitCarFx(car, dt);
    PostStepOpponents(dt, false);
    car.impact = 0;
    TvCamera(car.pos, progress, dt);
    const int items = 4;
    if (Up()) { finishSel = (finishSel + items - 1) % items; MenuBeep(); }
    if (Down()) { finishSel = (finishSel + 1) % items; MenuBeep(); }
    float s = hud.Scale();
    int tap = TapIndex(items, 80 * s, GetScreenHeight() - 300 * s, 420 * s);
    if (tap >= 0) finishSel = tap;
    if (Confirm() || tap >= 0) {
        ConfirmBeep();
        if (finishSel == 0) StartRace();
        else if (finishSel == 1) {
            screen = Screen::Replay;
            replayTime = 0;
            replayTv = true;
            tvAnchor = -1e9f;
            fx.Clear();
        } else if (finishSel == 2) {
            stageIdx = (stageIdx + 1) % (int)Stages().size();
            StartRace();
        } else {
            screen = Screen::Title;
            menuSel = 0;
            tvAnchor = -1e9f;
        }
    }
}

void Game::UpdateReplay(float dt) {
    replayTime += dt;
    Frame f;
    if (!SampleFrames(rec, replayTime, f)) { screen = Screen::Finish; return; }
    replaySpin += f.speed / car.wheelRadius * dt;
    EmitFrameFx(f, dt);
    float rs = hud.Scale();
    Rectangle exitBtn{GetScreenWidth() - 250 * rs, 30 * rs, 220 * rs, 64 * rs};
    bool exitTap = Tapped(exitBtn);
    if (IsKeyPressed(KEY_C) || IsKeyPressed(KEY_SPACE) || (!exitTap && IsMouseButtonPressed(MOUSE_BUTTON_LEFT)) ||
        (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_FACE_UP)))
        replayTv = !replayTv;
    if (replayTv) {
        TvCamera(f.pos, f.progress, dt);
    } else {
        Vector3 fwd = Vector3RotateByQuaternion({0, 0, 1}, f.rot);
        Vector3 back = FlatNorm(fwd);
        camYaw = DampAngle(camYaw, std::atan2(back.x, back.z), 4.0f, dt);
        Vector3 b{std::sin(camYaw), 0, std::cos(camYaw)};
        cam.position = Vector3Add(Vector3Subtract(f.pos, Vector3Scale(b, 6.5f)), {0, 2.1f, 0});
        cam.target = Vector3Add(f.pos, {0, 0.9f, 0});
        cam.fovy = 65;
        cam.up = {0, 1, 0};
    }
    // aesthetics: keep "car" at the replay position for shadow focus & audio
    car.pos = f.pos;
    car.rot = f.rot;
    car.vel = Vector3Scale(Vector3RotateByQuaternion({0, 0, 1}, f.rot), f.speed);
    float wr = f.speed / car.wheelRadius * car.GearRatio(3) * car.finalDrive * 60.0f / kTwoPi;
    AudioParams ap;
    ap.rpm = Clampf(wr, 1500, 7600);
    ap.throttle = 0.7f;
    ap.speed = f.speed;
    audio.Update(ap);
    if (Back() || Confirm() || exitTap || replayTime > rec.back().t + 1.0f) {
        screen = Screen::Finish;
        tvAnchor = -1e9f;
        fx.Clear();
        // put the physics car back where the run ended
        const Frame& last = rec.back();
        car.pos = last.pos;
        car.rot = last.rot;
        car.vel = {0, 0, 0};
        car.angVel = {0, 0, 0};
    }
}

// =============================================================================
// Rendering
// =============================================================================
void Game::RenderScene() {
    bool replay = screen == Screen::Replay;
    Frame rf{};
    if (replay) SampleFrames(rec, replayTime, rf);
    CarPose pose = replay ? PoseFromFrame(rf, replaySpin) : PoseFromCar(car);
    float dirt = Sat((replay ? rf.progress : std::max(progress, 0.0f)) / 2500.0f);

    bool ghostVisible = false;
    Frame gf{};
    if (!raceMode && set.ghost && (screen == Screen::Race || screen == Screen::Countdown) && ghost.size() > 1) {
        ghostVisible = SampleFrames(ghost, raceTime + penalty, gf);
        if (ghostVisible && Vector3Distance(gf.pos, car.pos) < 3.0f) ghostVisible = false;
    }

    Vector3 focus = Vector3Add(cam.position, Vector3Scale(Vector3Normalize(Vector3Subtract(cam.target, cam.position)), 25.0f));
    if (Vector3Distance(cam.position, pose.xf.m12 == 0 ? car.pos : Vector3{pose.xf.m12, pose.xf.m13, pose.xf.m14}) < 60.0f)
        focus = Vector3{pose.xf.m12, pose.xf.m13, pose.xf.m14};
    // rivals: live cars while racing, recorded frames in the replay
    struct OppDraw {
        int i;
        CarPose pose;
    };
    std::vector<OppDraw> oppDraws;
    if (oppsActive && (OppsLive() || replay)) {
        for (size_t i = 0; i < opps.size(); ++i) {
            CarPose op;
            if (replay) {
                Frame of;
                if (!SampleFrames(opps[i].rec, replayTime, of)) continue;
                op = PoseFromFrame(of, replaySpin);
            } else {
                op = PoseFromCar(opps[i].car);
            }
            Vector3 p{op.xf.m12, op.xf.m13, op.xf.m14};
            if (Vector3DistanceSqr(p, cam.position) > 320.0f * 320.0f) continue;
            oppDraws.push_back({(int)i, op});
        }
    }
    if (rend.UseShadowMap()) {
        rend.BeginShadowPass(focus);
        rend.DrawWorld(world, focus);
        model.Draw(rend, pose);
        for (const OppDraw& od : oppDraws)
            if (Vector3Distance({od.pose.xf.m12, od.pose.xf.m13, od.pose.xf.m14}, focus) < 60.0f) oppModel[od.i].Draw(rend, od.pose);
        rend.EndShadowPass();
    }
    if (rend.Headlights()) {
        Vector3 cp{pose.xf.m12, pose.xf.m13, pose.xf.m14};
        Vector3 f{pose.xf.m8, pose.xf.m9, pose.xf.m10}, u{pose.xf.m4, pose.xf.m5, pose.xf.m6};
        Vector3 lp = Vector3Add(Vector3Add(cp, Vector3Scale(f, 2.1f)), Vector3Scale(u, 0.05f));
        Vector3 ld = Vector3Normalize(Vector3Subtract(f, Vector3Scale(u, 0.07f)));
        rend.SetHeadlights(lp, ld, 1.0f);
    }
    rend.BeginScenePass(cam, time);
    rend.DrawWorld(world, focus);
    if (rend.retro && rend.shadowsEnabled) {
        rend.DrawBlobShadow(world, pose.xf);
        for (const OppDraw& od : oppDraws) rend.DrawBlobShadow(world, od.pose.xf);
        if (ghostVisible) rend.DrawBlobShadow(world, PoseFromFrame(gf, 0).xf, 0.4f);
    }
    bool cockpit = !replay && set.camMode == 3 && (screen == Screen::Race || screen == Screen::Countdown || screen == Screen::Pause);
    model.Draw(rend, pose, WHITE, dirt, cockpit);
    for (const OppDraw& od : oppDraws) oppModel[od.i].Draw(rend, od.pose, WHITE, Sat(opps[od.i].progress / 2500.0f));
    fx.DrawSkids();
    if (ghostVisible) model.Draw(rend, PoseFromFrame(gf, raceTime * 30.0f), Color{150, 200, 255, 80});
    Vector3 light = Vector3Add(rend.Ambient(), Vector3Scale(rend.SunLight(), 0.55f));
    fx.Draw(cam, rend.SmokeTexture(), light);
    rend.DrawWeather(time);
    rend.EndScenePass();
}

void Game::Render() {
    rend.EnsureTarget(GetScreenWidth(), GetScreenHeight());
    RenderScene();
    BeginDrawing();
    ClearBackground(BLACK);
    float speed = Vector3Length(car.vel);
    bool racing = screen == Screen::Race || screen == Screen::Countdown;
    float blur = racing && !set.retro ? Sat((speed - 22.0f) / 40.0f) * (set.camMode == 3 ? 0.4f : 0.62f) : 0.0f;
    float desat = screen == Screen::Pause ? 0.7f : 0.0f;
    rend.Present(blur, flash, desat, time);

    switch (screen) {
        case Screen::Title: DrawTitle(); break;
        case Screen::StageSelect: DrawStageSelect(); break;
        case Screen::Options: DrawOptions(); break;
        case Screen::Countdown: DrawHud(); DrawCountdown(); DrawTouchControls(); break;
        case Screen::Race: DrawHud(); DrawTouchControls(); break;
        case Screen::Pause: DrawHud(); DrawPause(); break;
        case Screen::Finish: DrawFinish(); break;
        case Screen::Replay: {
            float s = hud.Scale();
            float a = 0.5f + 0.5f * std::sin(time * 3.0f);
            DrawCircle((int)(60 * s), (int)(60 * s), 12 * s, WithAlpha(Color{230, 30, 30, 255}, a));
            hud.Text("REPLAY", 84 * s, 44 * s, 30, WHITE);
            Frame f;
            if (SampleFrames(rec, replayTime, f)) {
                hud.Text(Hud::FormatTime(f.t), 84 * s, 82 * s, 24, Color{220, 220, 220, 255});
                char b[32];
                std::snprintf(b, sizeof(b), "%d KM/H", (int)(f.speed * 3.6f));
                hud.Text(b, GetScreenWidth() - 40 * s, GetScreenHeight() - 70 * s, 34, WHITE, Align::Right);
            }
            hud.Text(touchMode ? "TAP  switch camera" : "C / SPACE  switch camera     ENTER / ESC  exit", GetScreenWidth() * 0.5f,
                     GetScreenHeight() - 50 * s, 18, Color{220, 220, 220, 200}, Align::Center);
            Rectangle exitBtn{GetScreenWidth() - 250 * s, 30 * s, 220 * s, 64 * s};
            hud.Panel(exitBtn, Color{10, 12, 16, 190}, 0.25f);
            hud.Text("EXIT REPLAY", exitBtn.x + exitBtn.width * 0.5f, exitBtn.y + 18 * s, 26, WHITE, Align::Center, false);
            break;
        }
    }

    if (opts.autotest > 0 && screen == Screen::Race) {
        static const float shotTimes[] = {3.0f, 9.0f, 15.0f, 24.0f, 34.0f, 46.0f};
        if (shotIndex < 6 && autotestClock >= shotTimes[shotIndex]) {
            rlDrawRenderBatchActive();
            Image img = LoadImageFromScreen();
            char path[256];
            std::snprintf(path, sizeof(path), "%s_%d.png", opts.shots.c_str(), shotIndex);
            ExportImage(img, path);
            UnloadImage(img);
            std::printf("[autotest] wrote %s (t=%.1f progress=%.0f speed=%.0f km/h fps=%d)\n", path, raceTime, progress,
                        car.SpeedKmh(), GetFPS());
            std::fflush(stdout);
            ++shotIndex;
        }
    }
    EndDrawing();
}

void Game::DrawHud() {
    HudData d;
    d.speedKmh = car.SpeedKmh();
    d.rpm = car.rpm;
    d.redline = car.redline;
    d.boost = car.boost;
    d.gear = car.gear;
    d.manual = set.manual;
    d.time = raceTime;
    d.penalty = penalty;
    d.progress = progress;
    d.length = RaceLength();
    d.damage = car.damage;
    float gt = raceMode ? -1.0f : GhostTimeAtProgress(progress);
    d.hasDelta = gt >= 0 && progress > 20.0f && screen != Screen::Countdown;
    if (raceMode && oppsActive) {
        d.race = true;
        d.laps = kRaceLaps;
        d.lap = std::clamp((int)std::floor(std::max(progress, 0.0f) / world.TrackLength()) + 1, 1, kRaceLaps);
        std::vector<Standing> st = Standings();
        d.cars = (int)st.size();
        float spd = std::max(Vector3Length(car.vel), 12.0f);
        int nl = (int)Liveries().size();
        for (size_t i = 0; i < st.size() && i < 8; ++i) {
            HudData::Standing& hs = d.standings[i];
            bool me = st[i].opp < 0;
            if (me) d.position = (int)i + 1;
            hs.player = me;
            hs.name = me ? "YOU" : opps[st[i].opp].name;
            hs.color = me ? Liveries()[set.livery].body : Liveries()[(set.livery + 1 + st[i].opp) % nl].body;
            hs.gap = me ? 0.0f : (st[i].progress - progress) / spd;
            hs.finished = st[i].finished;
        }
        for (size_t i = 0; i < opps.size() && i < 8; ++i) {
            d.rivalPos[i] = opps[i].car.pos;
            d.rivalColor[i] = Liveries()[(set.livery + 1 + i) % nl].body;
        }
        d.rivalCount = std::min<int>(8, (int)opps.size());
    }
    d.delta = (raceTime + penalty) - gt;
    d.splitsPassed = splitsPassed;
    for (int i = 0; i < 3; ++i) {
        d.splitTimes[i] = splitTimes[i];
        d.splitDeltas[i] = splitDeltas[i];
        d.splitHasDelta[i] = splitHasDelta[i];
    }
    d.splitFlash = splitFlash;
    d.showNotes = set.notes;
    // upcoming pace notes
    float L = world.TrackLength();
    float pm = std::fmod(progress, L);
    if (pm < 0) pm += L;
    float look = 90.0f + Vector3Length(car.vel) * 3.4f;
    struct Cand { const PaceNote* n; float rel; };
    std::vector<Cand> cands;
    for (const PaceNote& n : world.notes) {
        float rel = n.dist - pm;
        if (rel < -L * 0.5f) rel += L;
        if (rel > L * 0.5f) rel -= L;
        if (rel > -3.0f && rel < look && progress + rel <= RaceLength()) cands.push_back({&n, rel});
    }
    std::sort(cands.begin(), cands.end(), [](const Cand& a, const Cand& b) { return a.rel < b.rel; });
    d.noteCount = std::min<int>(3, (int)cands.size());
    for (int i = 0; i < d.noteCount; ++i) d.notes[i] = {cands[i].n, std::max(0.0f, cands[i].rel)};
    if (d.noteCount > 0 && cands[0].n != lastNote && set.notes && screen == Screen::Race) {
        lastNote = cands[0].n;
        audio.Beep(cands[0].n->severity <= 2 && !cands[0].n->crest ? 620 : 900, 0.05f, 0.12f);
    }
    const TrackSample& s = world.Sample(lastIdx);
    d.wrongWay = wrongWayTimer > 1.2f;
    d.offStage = !d.wrongWay && std::fabs(Vector3DotProduct(Vector3Subtract(car.pos, s.pos), s.right)) > 25.0f;
    d.message = msg;
    d.messageAlpha = msgTimer;
    d.carPos = car.pos;
    d.carFwd = car.Fwd();
    Frame gf;
    d.hasGhost = set.ghost && SampleFrames(ghost, raceTime + penalty, gf);
    d.ghostPos = d.hasGhost ? gf.pos : Vector3{};
    d.cameraName = kCameraNames[set.camMode];
    d.cameraNameAlpha = camNameTimer;
    d.touch = touchMode;
    hud.DrawRace(d, world);
}

void Game::DrawCountdown() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    int lit = (int)std::ceil(countdown - 1.0f);
    float cx = W * 0.5f, cy = H * 0.34f;
    Rectangle panel{cx - 190 * s, cy - 50 * s, 380 * s, 100 * s};
    hud.Panel(panel, Color{10, 10, 12, 220}, 0.3f);
    for (int i = 0; i < 3; ++i) {
        Vector2 c{cx + (i - 1) * 115 * s, cy};
        bool on = lit >= 0 && i < 3 - lit;
        DrawCircleV(c, 36 * s, Color{40, 10, 10, 255});
        if (on) {
            DrawCircleV(c, 34 * s, Color{240, 30, 20, 255});
            DrawCircleV(c, 50 * s, Color{255, 30, 20, 50});
        }
    }
    const StageDef& def = Stages()[stageIdx];
    hud.Text(def.name, cx, cy + 70 * s, 40, WHITE, Align::Center);
    char b[64];
    std::snprintf(b, sizeof(b), "%s  -  %.2f KM", def.region, world.TrackLength() / 1000.0f);
    hud.Text(b, cx, cy + 118 * s, 22, Color{255, 190, 60, 255}, Align::Center);
    if (best[stageIdx] > 0) hud.Text("BEST  " + Hud::FormatTime(best[stageIdx]), cx, cy + 150 * s, 22, Color{200, 220, 255, 255}, Align::Center);
}

void Game::DrawMenuList(const std::vector<std::string>& items, int sel, float x, float y, float w) {
    float s = hud.Scale();
    for (size_t i = 0; i < items.size(); ++i) {
        Rectangle r{x, y + i * 58 * s, w, 48 * s};
        bool on = (int)i == sel;
        if (on) {
            hud.Panel(r, Color{255, 180, 40, 235}, 0.2f);
            hud.Text(items[i], r.x + 24 * s, r.y + 10 * s, 28, Color{20, 20, 24, 255}, Align::Left, false);
        } else {
            hud.Panel(r, Color{10, 12, 16, 170}, 0.2f);
            hud.Text(items[i], r.x + 24 * s, r.y + 10 * s, 28, Color{235, 235, 235, 255}, Align::Left, false);
        }
    }
}

static void DrawLogo(const Hud& hud, float x, float y) {
    float s = hud.Scale();
    hud.Text("DUSTLINE", x, y, 110, WHITE);
    float w = hud.Measure("DUSTLINE", 110);
    DrawRectangle((int)x, (int)(y + 112 * s), (int)w, (int)(8 * s), Color{255, 180, 40, 255});
    hud.Text("RALLY CHAMPIONSHIP", x + 4 * s, y + 128 * s, 30, Color{255, 200, 90, 255});
}

void Game::DrawTitle() {
    float s = hud.Scale();
    float H = (float)GetScreenHeight();
    DrawRectangleGradientH(0, 0, (int)(700 * s), (int)H, Color{0, 0, 0, 200}, Color{0, 0, 0, 0});
    DrawLogo(hud, 80 * s, 90 * s);
    DrawMenuList({"QUICK RACE", "TIME TRIAL", "STAGE SELECT", "OPTIONS", "QUIT"}, menuSel, 80 * s, 330 * s, 420 * s);
    const StageDef& def = Stages()[stageIdx];
    hud.Text(std::string("NEXT STAGE:  ") + def.name + "  (" + def.region + ")", 80 * s, 640 * s, 22, Color{230, 230, 230, 230});
    hud.Text(menuSel == 0 ? "Race 5 rivals over 2 laps" : (menuSel == 1 ? "Solo run against the clock and your ghost" : ""), 80 * s,
             674 * s, 20, Color{255, 190, 60, 220});
    hud.Text(touchMode ? "TAP TO SELECT" : "W/S or arrows to navigate  -  ENTER to select  -  gamepad supported", 80 * s, H - 60 * s, 18,
             Color{200, 200, 200, 180});
}

void Game::DrawStageSelect() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    DrawRectangle(0, 0, (int)W, (int)H, Color{0, 0, 0, 140});
    hud.Text("STAGE SELECT", 80 * s, 60 * s, 56, WHITE);
    std::vector<std::string> names;
    for (auto& st : Stages()) names.push_back(st.name);
    DrawMenuList(names, stageSel, 80 * s, 160 * s, 440 * s);
    const StageDef& def = Stages()[stageSel];
    const Theme& th = GetTheme(def.theme);
    Rectangle info{580 * s, 160 * s, 560 * s, 400 * s};
    hud.Panel(info, Color{10, 12, 16, 200}, 0.06f);
    DrawRectangle((int)info.x, (int)info.y, (int)(10 * s), (int)info.height, th.grassA);
    hud.Text(def.name, info.x + 40 * s, info.y + 30 * s, 48, WHITE);
    hud.Text(def.region, info.x + 40 * s, info.y + 90 * s, 26, Color{255, 190, 60, 255});
    char b[96];
    std::snprintf(b, sizeof(b), "Surface grip   %.0f%%", th.roadGrip * 100.0f);
    hud.Text(b, info.x + 40 * s, info.y + 150 * s, 24, Color{220, 220, 220, 255});
    hud.Text(th.snowyTrees ? "Packed snow and ice, falling snow"
                           : (th.desert ? "Hard packed sand and gravel"
                                        : (th.rain > 0 ? "Wet gravel in heavy rain" : (th.glare <= 0 ? "Night stage - loose gravel" : "Loose forest gravel"))),
             info.x + 40 * s, info.y + 186 * s, 24, Color{220, 220, 220, 255});
    hud.Text(best[stageSel] > 0 ? "BEST TIME   " + Hud::FormatTime(best[stageSel]) : std::string("BEST TIME   --:--.---"),
             info.x + 40 * s, info.y + 250 * s, 30, Color{200, 220, 255, 255});
    Rectangle modeBtn{620 * s, 440 * s, 480 * s, 56 * s};
    hud.Panel(modeBtn, Color{40, 44, 52, 220}, 0.3f);
    hud.Text(raceMode ? "<   QUICK RACE  (5 RIVALS)   >" : "<   TIME TRIAL   >", modeBtn.x + modeBtn.width * 0.5f, modeBtn.y + 14 * s, 26,
             Color{255, 220, 120, 255}, Align::Center, false);
    hud.Text(touchMode ? "TAP AGAIN TO START" : "ENTER  start      LEFT/RIGHT  mode      ESC  back", info.x + 40 * s, info.y + info.height - 50 * s, 20,
             Color{200, 200, 200, 200});
    Rectangle bb = BackButton();
    hud.Panel(bb, Color{10, 12, 16, 200}, 0.25f);
    hud.Text("BACK", bb.x + bb.width * 0.5f, bb.y + 16 * s, 30, WHITE, Align::Center, false);
}

void Game::DrawOptions() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    DrawRectangle(0, 0, (int)W, (int)H, Color{0, 0, 0, 150});
    hud.Text("OPTIONS", 80 * s, 60 * s, 56, WHITE);
    char vol[32];
    std::snprintf(vol, sizeof(vol), "%d%%", (int)(set.volume * 100 + 0.5f));
    std::vector<std::string> items = {
        std::string("VISUAL STYLE      ") + (set.retro ? "32-BIT" : "MODERN"),
        std::string("HANDLING          ") + (set.classic ? "CLASSIC" : "SIMULATION"),
        std::string("TRANSMISSION      ") + (set.manual ? "MANUAL" : "AUTOMATIC"),
        std::string("DRIVING ASSISTS   ") + (set.assists ? "ON" : "OFF"),
        std::string("PACE NOTES        ") + (set.notes ? "ON" : "OFF"),
        std::string("GHOST CAR         ") + (set.ghost ? "ON" : "OFF"),
        std::string("SHADOWS           ") + (set.shadows ? (set.retro ? "BLOB" : "ON") : "OFF"),
        std::string("LIVERY            ") + Liveries()[set.livery % Liveries().size()].name,
        std::string("MASTER VOLUME     ") + vol,
        std::string("RENDER SCALE      ") + (set.retro ? std::string("240 LINES") : std::to_string((int)(set.renderScale * 100 + 0.5f)) + "%"),
        "BACK"};
    DrawMenuList(items, optSel, 80 * s, 160 * s, 620 * s);
    float y = 160 * s + items.size() * 58 * s + 30 * s;
    hud.Text(touchMode ? "TAP AN OPTION TO CHANGE IT" : "LEFT / RIGHT to change", 80 * s, y, 20, Color{200, 200, 200, 200});
    // controls card
    Rectangle c{760 * s, 160 * s, 520 * s, 450 * s};
    hud.Panel(c, Color{10, 12, 16, 200}, 0.06f);
    hud.Text("CONTROLS", c.x + 30 * s, c.y + 24 * s, 30, Color{255, 190, 60, 255});
    const char* touchLines[] = {"GAS / BRAKE     right-hand pedals", "HAND            handbrake",
                                "Steering        slide on the left bar", "Hold BRAKE when stopped: reverse",
                                "CAM             change camera", "RESET           recover (+5s)", "II              pause",
                                "Manual: + / -   shift up / down", "Back button     pause / back", "Gamepads also work"};
    const char* lines[] = {"W / UP          throttle", "S / DOWN        brake / reverse", "A D / LEFT RIGHT  steer",
                           "SPACE           handbrake", "E / Q           shift up / down", "C               camera",
                           "R               recover (+5s)", "ESC / P         pause", "F11             fullscreen",
                           "Gamepad: RT/LT pedals, A handbrake, RB/LB shift"};
    for (int i = 0; i < 10; ++i) hud.Text(touchMode ? touchLines[i] : lines[i], c.x + 30 * s, c.y + (76 + i * 36) * s, 20, Color{225, 225, 225, 255}, Align::Left, false);
}

void Game::DrawPause() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    DrawRectangle(0, 0, (int)W, (int)H, Color{0, 0, 0, 120});
    hud.Text("PAUSED", W * 0.5f, H * 0.28f, 72, WHITE, Align::Center);
    DrawMenuList({"RESUME", raceMode ? "RESTART RACE" : "RESTART STAGE", "QUIT TO MENU"}, pauseSel, W * 0.5f - 220 * s, H * 0.42f, 440 * s);
}

void Game::UpdatePause() {
    const int items = 3;
    if (Up()) { pauseSel = (pauseSel + items - 1) % items; MenuBeep(); }
    if (Down()) { pauseSel = (pauseSel + 1) % items; MenuBeep(); }
    bool resume = IsKeyPressed(KEY_P) || IsKeyPressed(KEY_ESCAPE) || IsKeyPressed(KEY_BACK) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_MIDDLE_RIGHT));
    float s = hud.Scale();
    int tap = TapIndex(items, GetScreenWidth() * 0.5f - 220 * s, GetScreenHeight() * 0.42f, 440 * s);
    if (tap >= 0) pauseSel = tap;
    if (Confirm() || tap >= 0) {
        ConfirmBeep();
        if (pauseSel == 0) resume = true;
        else if (pauseSel == 1) { StartRace(); return; }
        else { screen = Screen::Title; menuSel = 0; tvAnchor = -1e9f; return; }
    }
    if (resume) screen = raceTime > 0 ? Screen::Race : Screen::Countdown;
}

void Game::DrawFinish() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    DrawRectangleGradientH(0, 0, (int)(760 * s), (int)H, Color{0, 0, 0, 210}, Color{0, 0, 0, 0});
    const StageDef& def = Stages()[stageIdx];
    if (raceMode) {
        static const char* kOrd[] = {"1ST", "2ND", "3RD", "4TH", "5TH", "6TH", "7TH", "8TH"};
        hud.Text("RACE FINISHED", 80 * s, 70 * s, 64, WHITE);
        hud.Text(def.name, 80 * s, 146 * s, 30, Color{255, 190, 60, 255});
        Color pc = finishPos == 1 ? Color{255, 210, 70, 255} : (finishPos <= 3 ? Color{220, 220, 230, 255} : Color{230, 160, 120, 255});
        hud.Text(kOrd[std::clamp(finishPos, 1, 8) - 1], 80 * s, 196 * s, 96, pc);
        hud.Text(Hud::FormatTime(finalTime), 330 * s, 232 * s, 48, WHITE);
        std::vector<Standing> st = Standings();
        float y = 340 * s;
        for (size_t i = 0; i < st.size(); ++i) {
            const Standing& e = st[i];
            bool me = e.opp < 0;
            Rectangle row{80 * s, y - 4 * s, 560 * s, 36 * s};
            if (me) DrawRectangleRec(row, Color{255, 190, 60, 60});
            char b[16];
            std::snprintf(b, sizeof(b), "%d", (int)i + 1);
            hud.Text(b, 96 * s, y, 24, WHITE, Align::Left, false);
            int nl = (int)Liveries().size();
            Color lc = me ? Liveries()[set.livery].body : Liveries()[(set.livery + 1 + e.opp) % nl].body;
            DrawRectangle((int)(130 * s), (int)(y + 2 * s), (int)(8 * s), (int)(22 * s), lc);
            hud.Text(me ? "YOU" : opps[e.opp].name, 150 * s, y, 24, me ? Color{255, 220, 120, 255} : WHITE, Align::Left, false);
            std::string t = e.finished ? Hud::FormatTime(e.time) : "RUNNING";
            hud.Text(t, 620 * s, y, 24, e.finished ? Color{220, 220, 220, 255} : Color{150, 150, 150, 255}, Align::Right, false);
            y += 40 * s;
        }
        DrawMenuList({"RESTART RACE", "WATCH REPLAY", "NEXT STAGE", "MAIN MENU"}, finishSel, 80 * s, H - 300 * s, 420 * s);
        (void)W;
        return;
    }
    hud.Text("STAGE COMPLETE", 80 * s, 70 * s, 64, WHITE);
    hud.Text(def.name, 80 * s, 146 * s, 30, Color{255, 190, 60, 255});
    hud.Text(Hud::FormatTime(finalTime), 80 * s, 200 * s, 84, WHITE);
    float y = 300 * s;
    if (penalty > 0) {
        char b[48];
        std::snprintf(b, sizeof(b), "includes %.0fs of penalties", penalty);
        hud.Text(b, 84 * s, y, 22, Color{255, 140, 100, 255});
        y += 34 * s;
    }
    if (newRecord) {
        float a = 0.65f + 0.35f * std::sin(time * 6.0f);
        hud.Text("NEW STAGE RECORD!", 84 * s, y, 36, WithAlpha(Color{90, 230, 110, 255}, a));
        if (prevBest > 0) hud.Text("previous best  " + Hud::FormatTime(prevBest) + "   (" + Hud::FormatTime(finalTime - prevBest, true) + ")", 84 * s, y + 44 * s, 22, Color{220, 220, 220, 255});
    } else {
        hud.Text("BEST  " + Hud::FormatTime(best[stageIdx]) + "   (" + Hud::FormatTime(finalTime - best[stageIdx], true) + ")", 84 * s, y, 30, Color{255, 120, 90, 255});
    }
    y += 90 * s;
    for (int i = 0; i < 3; ++i) {
        char b[64];
        std::snprintf(b, sizeof(b), "SPLIT %d    %s", i + 1, Hud::FormatTime(splitTimes[i]).c_str());
        hud.Text(b, 84 * s, y, 22, Color{220, 220, 220, 255});
        if (splitHasDelta[i]) hud.Text(Hud::FormatTime(splitDeltas[i], true), 400 * s, y, 22, splitDeltas[i] <= 0 ? Color{90, 230, 110, 255} : Color{255, 90, 70, 255});
        y += 32 * s;
    }
    DrawMenuList({"RETRY STAGE", "WATCH REPLAY", "NEXT STAGE", "MAIN MENU"}, finishSel, 80 * s, H - 300 * s, 420 * s);
    (void)W;
}

// =============================================================================
// Main loop
// =============================================================================
bool Game::Tick() {
    float dt = std::min(GetFrameTime(), 0.1f);
    if (opts.autotest > 0) dt = 1.0f / 60.0f;  // deterministic stepping for captures
    Update(dt);
#if defined(__EMSCRIPTEN__)
    if (quit) {  // a web page cannot close itself: back to the title instead
        quit = false;
        screen = Screen::Title;
        menuSel = 0;
    }
#endif
    if (quit) return false;
    Render();
    if (opts.autotest > 0 && screen == Screen::Title && ++autotestFrames == 120) {
        Image img = LoadImageFromScreen();
        ExportImage(img, (opts.shots + "_title.png").c_str());
        UnloadImage(img);
        StartRace();
    }
    return true;
}

void Game::Run() {
#if defined(__EMSCRIPTEN__)
    // the browser owns the loop: one Frame() per animation frame
    emscripten_set_main_loop_arg([](void* g) { static_cast<Game*>(g)->Tick(); }, this, 0, 1);
#else
    while (!WindowShouldClose() && !quit)
        if (!Tick()) break;
#endif
}

// -----------------------------------------------------------------------------
// Headless physics regression: the AI must complete every stage.
// -----------------------------------------------------------------------------
int RunSelfTest() {
    SetTraceLogLevel(LOG_WARNING);
    int failures = 0;
    for (int classic = 1; classic >= 0; --classic)
    for (size_t s = 0; s < Stages().size(); ++s) {
        World w;
        w.Generate(Stages()[s], false);
        Car c;
        c.SetClassic(classic != 0);
        AiDriver ai;
        Vector3 p = w.PointAt(-10);
        p.y = w.Height(p.x, p.z) + 0.8f;
        c.Reset(p, w.TangentAt(-10));
        float prog = -10, t = 0;
        int last = w.FindNearest(c.pos, 0, -1), resets = 0;
        while (t < 400 && prog < w.TrackLength()) {
            c.Step(ai.Drive(c, w), w, kPhysDt, true, true);
            int idx = w.FindNearest(c.pos, last, 30);
            float d = w.Sample(idx).dist - w.Sample(last).dist;
            float L = w.TrackLength();
            if (d > L / 2) d -= L;
            if (d < -L / 2) d += L;
            prog += d;
            last = idx;
            t += kPhysDt;
            if (c.upsideTimer > 2 || !std::isfinite(c.pos.y)) {
                ++resets;
                Vector3 q = w.PointAt(prog);
                q.y = w.Height(q.x, q.z) + 1;
                c.Reset(q, w.TangentAt(prog));
            }
        }
        bool ok = prog >= w.TrackLength() && resets <= 2;
        failures += ok ? 0 : 1;
        std::printf("%-8s %-16s %5.0fm  %2zu notes  %s  %s  resets=%d\n", classic ? "classic" : "sim", Stages()[s].name, w.TrackLength(), w.notes.size(),
                    Hud::FormatTime(t).c_str(), ok ? "OK" : "FAIL", resets);
    }
    // pack racing: six AI cars from a grid, with traffic avoidance and car-to-car contact, one lap
    for (size_t s = 0; s < Stages().size(); ++s) {
        World w;
        w.Generate(Stages()[s], false);
        const int n = 6;
        Car cars[n];
        AiDriver ais[n];
        float prog[n];
        int last[n], resets = 0, contacts = 0, finished = 0;
        for (int i = 0; i < n; ++i) {
            prog[i] = -8.0f - (i / 2) * 9.0f;
            Vector3 p = w.PointAt(prog[i], i % 2 ? 1.5f : -1.5f);
            p.y = w.Height(p.x, p.z) + 0.75f;
            cars[i].SetClassic(true);
            cars[i].Reset(p, w.TangentAt(prog[i]));
            last[i] = ais[i].idx = w.FindNearest(p, 0, -1);
            ais[i].pace = 0.955f - 0.014f * i;
        }
        float t = 0, stuck[n] = {};
        bool done[n] = {};
        CarInput in[n];
        for (int step = 0; t < 400 && finished < n; ++step) {
            if (step % 4 == 0) {
                std::vector<AiDriver::Other> others;
                for (int i = 0; i < n; ++i) others.push_back({&cars[i], prog[i]});
                for (int i = 0; i < n; ++i) {
                    ais[i].Traffic(cars[i], prog[i], others, w, kPhysDt * 4);
                    in[i] = ais[i].Drive(cars[i], w);
                }
            }
            for (int i = 0; i < n; ++i) cars[i].Step(in[i], w, kPhysDt, true, true);
            for (int i = 0; i < n; ++i)
                for (int j = i + 1; j < n; ++j) contacts += Car::CollideCars(cars[i], cars[j]) > 0.5f ? 1 : 0;
            t += kPhysDt;
            for (int i = 0; i < n; ++i) {
                Car& c = cars[i];
                int idx = w.FindNearest(c.pos, last[i], 30);
                float d = w.Sample(idx).dist - w.Sample(last[i]).dist, L = w.TrackLength();
                if (d > L / 2) d -= L;
                if (d < -L / 2) d += L;
                prog[i] += d;
                last[i] = idx;
                if (!done[i] && prog[i] >= L) { done[i] = true; ++finished; }
                stuck[i] = Vector3Length(c.vel) < 1.5f && t > 3 ? stuck[i] + kPhysDt : 0.0f;
                if (c.upsideTimer > 1.5f || stuck[i] > 3.5f || !std::isfinite(c.pos.y)) {
                    ++resets;
                    if (std::getenv("DL_DEBUG")) std::printf("  reset car %d t=%.1f prog=%.0f upside=%.1f stuck=%.1f\n", i, t, prog[i], c.upsideTimer, stuck[i]);
                    stuck[i] = 0;
                    Vector3 q = w.PointAt(prog[i] - 4);
                    q.y = w.Height(q.x, q.z) + 1;
                    c.Reset(q, w.TangentAt(prog[i] - 4));
                    last[i] = ais[i].idx = w.FindNearest(q, last[i], 80);
                }
            }
        }
        bool ok = finished == n && resets <= 3;
        failures += ok ? 0 : 1;
        std::printf("race     %-16s %d/%d finished  %s  %s  contacts=%d resets=%d\n", Stages()[s].name, finished, n, Hud::FormatTime(t).c_str(),
                    ok ? "OK" : "FAIL", contacts, resets);
    }
    return failures == 0 ? 0 : 1;
}

}  // namespace

int main(int argc, char** argv) {
    LaunchOptions o;
    for (int i = 1; i < argc; ++i) {
        std::string a = argv[i];
        auto next = [&](const char* def) { return i + 1 < argc ? argv[++i] : def; };
        if (a == "--demo") o.demo = true;
        else if (a == "--selftest") o.selftest = true;
        else if (a == "--autotest") o.autotest = (float)std::atof(next("50"));
        else if (a == "--shots") o.shots = next("shot");
        else if (a == "--stage") o.stage = std::max(0, std::atoi(next("1")) - 1);
        else if (a == "--width") o.width = std::max(640, std::atoi(next("1600")));
        else if (a == "--height") o.height = std::max(360, std::atoi(next("900")));
        else if (a == "--fullscreen") o.fullscreen = true;
        else if (a == "--touch") o.touch = true;
        else if (a == "--modern") o.style = 0;
        else if (a == "--race") o.mode = 1;
        else if (a == "--trial") o.mode = 0;
        else if (a == "--engine-wav") o.engineWav = next("engine.wav");
        else if (a == "--cam") o.cam = std::atoi(next("0")) % 4;
        else if (a == "--retro") o.style = 1;
        else if (a == "--help" || a == "-h") {
            std::printf("Dustline Rally\n  --stage N       start on stage N (1-%d)\n  --demo          AI drives\n"
                        "  --fullscreen    start fullscreen\n  --width W --height H\n  --retro / --modern  visual style\n  --selftest      headless physics test\n",
                        (int)Stages().size());
            return 0;
        }
    }
    if (o.selftest) return RunSelfTest();
    if (!o.engineWav.empty()) {
        // writes an engine sweep (idle, full throttle run to the limiter, lift off, idle) as 16-bit mono WAV
        AudioEngine eng;
        eng.SetMaster(0.9f);
        eng.LoadEngineSamples();
        const int sr = 44100, secs = 12;
        std::vector<float> buf((size_t)sr * secs);
        const int block = 441;
        for (int i = 0; i < sr * secs / block; ++i) {
            float t = (float)i * block / sr;
            AudioParams p;
            if (t < 2) { p.rpm = 900; p.throttle = 0; }
            else if (t < 8) { p.rpm = 900 + (t - 2) / 6 * 6600; p.throttle = 1; }
            else if (t < 9.5f) { p.rpm = 7500 - (t - 8) / 1.5f * 5000; p.throttle = 0; }
            else { p.rpm = 1100; p.throttle = 0; }
            // exhaust: a bang on the lift, then overrun crackle while the revs fall
            float tb = (float)(i * block) / sr, tn = (float)((i + 1) * block) / sr;
            if (tb < 8.0f && tn >= 8.0f) eng.Backfire(3);
            if (t > 8.15f && t < 9.6f && ((i * 2654435761u) >> 16) % 100 < 7) eng.Pop(0.35f + 0.3f * (((i * 40503u) >> 8) % 100) / 100.0f);
            eng.Update(p);
            eng.RenderOffline(&buf[(size_t)i * block], block);
        }
        Wave wv{(unsigned int)buf.size(), (unsigned int)sr, 32, 1, buf.data()};
        Wave w16 = WaveCopy(wv);
        WaveFormat(&w16, sr, 16, 1);
        ExportWave(w16, o.engineWav.c_str());
        UnloadWave(w16);
        return 0;
    }
#if defined(__EMSCRIPTEN__)
    // the page keeps running after main() returns, so the game must outlive this stack frame
    static Game* game = new Game();
    if (!game->Init(o)) return 1;
    game->Run();
    return 0;
#else
    Game game;
    if (!game.Init(o)) return 1;
    game.Run();
    game.Shutdown();
    return 0;
#endif
}
