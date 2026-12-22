// =============================================================================
//  DUSTLINE RALLY
//  A procedural rally racing game written in C++17 on top of raylib.
// =============================================================================
#include "ai.hpp"
#include "audio.hpp"
#include "car.hpp"
#include "carmodel.hpp"
#include "crowd.hpp"
#include "effects.hpp"
#include "freeroam.hpp"
#include "traffic.hpp"
#include "signtext.hpp"
#include "haptics.hpp"
#include "hud.hpp"
#include "renderer.hpp"
#include "updater.hpp"
#include "world.hpp"

#include "rlgl.h"

#include <filesystem>
#include <cctype>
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
#include <array>
#include <sstream>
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
const int kChampRounds = 6;
const int kChampStages[kChampRounds] = {0, 2, 1, 7, 3, 6};
const int kChampPoints[6] = {10, 8, 6, 5, 4, 3};
const char* kClassNames[3] = {"GROUP 4WD HATCH", "FWD KIT CAR", "V8 RWD COUPE"};
const char* kClassBlurb[3] = {"Balanced all-wheel drive turbo. Forgiving and quick everywhere.",
                              "Light, rev-happy front driver. Carries speed, understeers on the limit.",
                              "Big power to the rear wheels. Slides on demand, needs a careful right foot."};
// stat bars in the garage: power, weight (lighter = more), grip, slide
const float kClassStats[3][4] = {{0.72f, 0.6f, 0.8f, 0.5f}, {0.52f, 0.9f, 0.85f, 0.3f}, {0.95f, 0.45f, 0.62f, 0.95f}};
// The car collection: every car the player can own. Prices in credits, earned from events.
struct CarDef {
    const char* name;
    int cls;      // body and drivetrain (Car::Class)
    int livery;   // factory paint
    float power, grip;
    int price;    // 0 = owned from the start
};
const CarDef kCars[] = {
    {"VARGA RS", 0, 0, 1.0f, 1.0f, 0},
    {"KESTREL KIT", 1, 1, 1.0f, 1.0f, 0},
    {"STAMPEDE V8", 2, 5, 1.0f, 1.0f, 0},
    {"KESTREL SPRINT", 1, 2, 1.1f, 1.05f, 4500},
    {"VARGA RS EVO", 0, 3, 1.12f, 1.04f, 6500},
    {"STAMPEDE NIGHTFALL", 2, 4, 1.2f, 1.02f, 9000},
    {"VARGA TARMAC", 0, 5, 1.18f, 1.09f, 12000},
    {"STAMPEDE APEX", 2, 1, 1.34f, 1.07f, 18000},
};
const int kCarCount = (int)(sizeof(kCars) / sizeof(kCars[0]));
// credits for finishing positions 1st..6th, and the start balance
const int kRaceReward[6] = {3000, 2000, 1400, 1000, 700, 500};
const int kStartCredits = 1500;

// rival personalities
const char* kPersonality[4] = {"STEADY", "AGGRESSIVE", "BLOCKER", "ERRATIC"};
const char* kRivalNames[5] = {"R. HALVORSEN", "M. DUVAL", "S. OKAFOR", "J. BRANDT", "L. MORENO"};
const int kRivalPers[5] = {0, 1, 2, 3, 1};
const int kPlayerNumber = 7;
const int kRivalNumbers[5] = {11, 3, 9, 5, 12};
const Vector3 kGaragePos{0.0f, 520.0f, 0.0f};  // the studio floats far above the stage, out of sight

struct Settings {
    bool retro = false;   // 32-bit console look (240 lines, wobbly polygons, dithered 15-bit colour)
    bool classic = true;  // classic arcade-leaning handling
    bool mph = true;      // speed in miles per hour (else km/h)
    bool manual = false;
    bool assists = true;
    bool notes = true;
    bool shadows = true;
    bool ghost = true;
    int livery = 0;
    int camMode = 0;
    float volume = 0.8f;
    int carClass = 0;
    bool rumble = true;  // gamepad rumble / phone vibration
    int tod = 0;         // time of day: 0 stage default, 1 golden hour, 2 dusk
    int curCar = 0;      // index into kCars of the car being driven
    int bay[2] = {0, 1}; // the two cars on show in the free roam garage
#if defined(DUSTLINE_LIGHT)
    float renderScale = 0.75f;
#else
    float renderScale = 1.0f;
#endif
    // graphics preset: 0 low, 1 medium, 2 high, 3 ultra
#if defined(__ANDROID__)
    int quality = 1;
#elif defined(DUSTLINE_LIGHT)
    int quality = 2;
#else
    int quality = 3;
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
    int personality = 0;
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

enum class Screen { Title, StageSelect, Options, Countdown, Race, Pause, Finish, Replay, Garage, Championship, Podium, Photo, RallyMenu, FreeRoam, Kiosk };
// what kind of event is running: rally (stages, championship, time trial), the tarmac modes, or free roam
enum class Mode { Rally, Street, Track, Drift, Free };

// per-car visual state that the physics does not keep: hot brakes, glowing tailpipes, crew heads, lost panels
struct CarVis {
    float brakeHeat[4] = {0, 0, 0, 0};
    float exhaustGlow = 0;
    bool lost[kPartCount] = {false, false, false, false};
    float damageSum = 0;
    Vector3 prevVel{}, head{}, headV{};
    bool init = false;
};

// a panel that came off a car, tumbling until it settles on the ground
struct FlyingPart {
    int owner;  // 0 = player, 1.. = rival model index + 1
    int part;
    Vector3 c, vel, angVel;
    Quaternion q;
    float age = 0;
    bool resting = false;
    CarLook look;
};

struct LaunchOptions {
    int mode = -1;  // -1 default, 0 time trial, 1 race
    bool demo = false;
    bool selftest = false;
    bool handling = false;
    std::string mapdump;
    float autotest = 0;
    std::string shots = "shot";
    int stage = 0;
    int width = 1600, height = 900;
    bool fullscreen = false;
    bool touch = false;
    int style = -1;  // -1 saved setting, 0 modern, 1 retro
    std::string engineWav;
    int cam = -1;  // force a camera (testing)
    bool wreck = false;  // start with a battered, muddy car (testing the damage look)
    std::string screen;  // capture a menu screen instead of racing (garage, champ, podium)
    int carClass = -1;   // force a car class (testing)
    int tod = -1;        // force a time of day (testing)
    std::string beauty;  // capture views without driving (testing): "dist,lat,height,yaw,pitch,fov;..." in m and degrees
    std::string event;   // start a tarmac event instead (testing): street, track, drift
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
    void UpdateGarage(float dt);
    void UpdateChampionship();
    void UpdatePodium(float dt);
    void DrawGarage();
    void DrawChampionship();
    void DrawPodium();
    Matrix PodiumFrame() const;
    void BuildPodium();
    void DrawPodiumScene();
    void RenderGarage();
    void BuildStudio();
    void SetupCar(Car& c) const;
    void Fireworks(float dt, Vector3 around);
    // modes, free roam and the car collection
    void StartEvent(Mode m);
    int Laps() const { return mode == Mode::Track ? 3 : kRaceLaps; }
    void SelectCar(int id);
    void RefreshBays();
    void EnterFreeRoam(bool atMarker);
    void UpdateFreeRoam(float dt);
    void DrawFreeRoam();
    void UpdateKiosk(float dt);
    void DrawKiosk();
    void UpdateRallyMenu();
    void DrawRallyMenu();
    void CarFeedback();  // impacts, landings and gear changes: sound, camera, rumble
    void UpdateDrift(float dt);
    void BankDrift();
    WalkInput ReadWalkInput();
    void DrawBayCars(bool shadowPass);
    bool BayShown(int b) const { return fr.Ready() && !(frCarOut && frBay == b); }
    bool StreetLoaded() const { return fr.Ready() && loadedStage == StageOfKind(kStreetStage); }
    Rectangle PromptButton() const {
        float s = hud.Scale();
        return Rectangle{GetScreenWidth() * 0.5f - 260 * s, GetScreenHeight() * 0.72f, 520 * s, 84 * s};
    }
    Rectangle ExitButton() const {
        float s = hud.Scale();
        return Rectangle{GetScreenWidth() - 280 * s, 392 * s, 250 * s, 70 * s};
    }
    bool InteractPressed() const {
        return IsKeyPressed(KEY_F) || (frOnFoot && (IsKeyPressed(KEY_E) || IsKeyPressed(KEY_ENTER))) ||
               (PadOk() && IsGamepadButtonPressed(0, frOnFoot ? GAMEPAD_BUTTON_RIGHT_FACE_DOWN : GAMEPAD_BUTTON_RIGHT_THUMB)) ||
               Tapped(PromptButton());
    }
    const char* EventTitle() const {
        switch (mode) {
            case Mode::Street: return "STREET RACE";
            case Mode::Track: return "TRACK RACE";
            case Mode::Drift: return "DRIFT";
            default: return raceMode ? "RALLY RACE" : "TIME TRIAL";
        }
    }
    // graphics extras
    void ApplyStageLighting(const Theme& th);
    void UpdateCarVis(const Car& c, int slot, float dt);
    void UpdateFlyingParts(float dt);
    void UpdateLightning(float dt);
    void UpdateHelicopter(float dt);
    void BuildHelicopter();
    void DrawExtras(const CarPose& pose, bool replay);
    void SetupPost();
    void EnterPhoto(Screen from);
    bool TickBeauty();
    void UpdatePhoto(float dt);
    void DrawPhoto();
    float BoltFlash() const;
    void GoTo(Screen sc) { screen = sc; fade = std::max(fade, 0.85f); }
    std::vector<int> ChampOrder() const;  // driver slots (0 = player, 1.. = rivals) sorted by points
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
    float RaceLength() const { return world.TrackLength() * (raceMode ? Laps() : (mode == Mode::Drift ? 2 : 1)); }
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
    CarPose PoseFromCar(const Car& c, int slot = 0) const;
    static void LostParts(const Car& c, bool* lost) {
        lost[kPartBumperF] = c.zoneDamage[0] > 0.55f;
        lost[kPartBonnet] = c.zoneDamage[0] > 0.8f;
        lost[kPartBumperR] = c.zoneDamage[1] > 0.55f;
        lost[kPartWing] = c.zoneDamage[1] > 0.72f;
    }
    CarLook MakeLook(const Car& c, float dirt, int slot = -1) const {
        CarLook l;
        if (slot >= 0 && slot < 8) {
            l.weather[0] = carWx[slot].wet;
            l.weather[1] = carWx[slot].mud;
            l.weather[2] = carWx[slot].dust;
            l.weather[3] = carWx[slot].dryT;
        }
        const Theme& th = *world.theme;
        l.dirt = Sat(dirt);
        l.dirtColor = th.snowyTrees ? Rgb(222, 226, 234) : (th.desert ? ColorScale(th.dust, 0.85f) : ColorScale(th.dirt, th.rain > 0 ? 0.45f : 0.62f));
        for (int i = 0; i < 4; ++i) l.damage[i] = c.zoneDamage[i];
        static const bool noDents = std::getenv("DL_NODENT") != nullptr;  // test captures: compare without dents
        if (!noDents) for (int i = 0; i < 32; ++i) l.dents[i] = c.dents[i];
        LostParts(c, l.lost);
        return l;
    }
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
    float menuRow = 58.0f;  // pitch of menu rows (the long options list packs them tighter)
    float MphOr(float kmh) const { return set.mph ? kmh * 0.621371f : kmh; }
    const char* SpeedUnit() const { return set.mph ? "MPH" : "KM/H"; }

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
            if (Tapped(Rectangle{x, y + i * menuRow * s, w, (menuRow - 10) * s})) return i;
        return -1;
    }
    Rectangle BackButton() const {
        float s = hud.Scale();
        return Rectangle{80 * s, GetScreenHeight() - 120 * s, 220 * s, 64 * s};
    }
    TouchLayout Layout() const;
    // Android: a button under the build number that asks GitHub for a newer release right now
    Rectangle CheckButton() const {
        float s = hud.Scale();
        return Rectangle{GetScreenWidth() - 460 * s, GetScreenHeight() - 150 * s, 420 * s, 70 * s};
    }
    float lastUpdateCheck = 0.0f;
    Rectangle UpdateButton() const {
        float s = hud.Scale();
        return Rectangle{GetScreenWidth() - 560 * s, 40 * s, 520 * s, 110 * s};
    }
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
    Crowd crowd;
    std::vector<Vector3> crowdFlashes;
    AudioEngine audio;
    Haptics haptics;
    Updater updater;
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
    // camera kick: a damped spring nudged by gear shifts, exhaust bangs, landings and hits
    float kickY = 0, kickYv = 0, kickZ = 0, kickZv = 0;
    int lastShifts = 0;
    float fade = 1.0f;  // black overlay for screen changes
    // championship
    bool champ = false;
    int champRound = 0;
    int champPts[kOpponents + 1] = {};
    int champLast[kOpponents + 1] = {};
    int upEngine = 0, upGrip = 0;
    bool champUpgraded = true;
    int champSel = 0, garageSel = 0;
    float garageSpin = 0;
    Mesh studio{}, turntable{}, studioGlow{};
    bool studioReady = false;
    float fireworkTimer = 0;
    Mesh podiumMesh{}, cupMesh{}, podiumMan[3]{};
    PosedPerson podiumFig[3];
    float podiumSeen = -10;
    // race moments
    float airNow = 0;
    int lastShortcut = -1;
    bool launchJudged = false;
    // graphics extras
    int loadedTod = -1;
    CarVis vis[kOpponents + 1];
    std::vector<FlyingPart> flying;
    float boltTimer = 4.0f, boltAge = 99.0f, boltDist = 500.0f, thunderDelay = -1.0f, thunderStr = 0;
    std::vector<std::vector<Vector3>> bolts;
    Mesh heliBody{}, heliRotor{}, heliTail{};
    bool heliReady = false;
    Vector3 heliPos{0, -1000, 0}, heliVel{};
    float heliYaw = 0, rotorAng = 0;
    float lensDirtAmt = 0.1f;
    Vector3 prevTrackPos{};
    Matrix prevTrackXf = MatrixIdentity();
    bool prevTrackWalking = false;
    Texture2D decalAtlas{};
    // photo mode
    Screen photoReturn = Screen::Pause;
    Vector3 photoPos{};
    float photoYaw = 0, photoPitch = 0, photoFov = 50, photoFocus = 8, photoAperture = 0.4f, photoExposure = 1.0f;
    int photoFilter = 0, photoTod = 0, photoSel = 0, photoCount = 0;
    bool photoHideUi = false, photoShot = false;
    std::string photoMsg;
    float photoMsgT = 0;
    Theme photoTheme{};
    // replay director
    int replayShot = 0;
    float replayShotTimer = 0, replayRate = 1.0f;
    void Kick(float up, float fwd) { kickYv += up; kickZv += fwd; }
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
    // weathering per car (0 = player, then rivals): water on the body, how fresh the mud is, dust settled on top
    struct CarWx {
        float wet = 0, mud = 0, dust = 0, dryT = 0;
    };
    CarWx carWx[8];
    void ResetWeathering() {
        const Theme& th = *world.theme;
        for (CarWx& w : carWx) {
            w.wet = th.rain > 0 ? 0.85f : 0.0f;
            w.mud = th.rain > 0 ? 1.0f : (th.snowyTrees ? 0.7f : 0.25f);
            w.dust = th.desert ? 0.25f : 0.0f;
            w.dryT = 0;
        }
    }
    void UpdateWeathering(int slot, const Car& c, float dt, bool puddle) {
        if (slot < 0 || slot >= 8) return;
        const Theme& th = *world.theme;
        CarWx& w = carWx[slot];
        float speed = Vector3Length(c.vel);
        bool loose = !world.Tarmac() && !th.snowyTrees;
        if (th.rain > 0) {
            // rain wets the body and washes the dust off; the mud stays soaked
            w.wet = std::min(1.0f, w.wet + dt * 0.35f);
            w.mud = std::min(1.0f, w.mud + dt * 0.2f);
            w.dust = std::max(0.0f, w.dust - dt * 0.08f);
            w.dryT = 0;
        } else {
            // the airflow and the sun dry the body: slowly when parked, quickly at speed
            w.wet = std::max(0.0f, w.wet - dt * (0.006f + speed * 0.0009f));
            w.mud = std::max(th.snowyTrees ? 0.5f : 0.0f, w.mud - dt * (0.004f + speed * 0.0002f));
            w.dryT += dt;
            // dry gravel: fine dust settles out of the car's own cloud and the cloud of whoever is ahead
            if (loose) w.dust = std::min(1.0f, w.dust + dt * (speed * 0.00009f + (th.desert ? 0.002f : 0.0006f)));
        }
        if (puddle) {
            w.wet = 1.0f;
            w.mud = 1.0f;
            w.dryT = 0;
        }
    }
    float offMud = 0;  // extra mud from going off the road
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

    // modes, free roam, garage and kiosk
    Mode mode = Mode::Rally;
    bool fromFree = false;  // the event was started from free roam: return there afterwards
    int frEvent = -1;
    FreeRoam fr;
    Traffic traffic;
    bool frOnFoot = true, frCarOut = false;
    int frBay = -1;  // which bay the car being driven came out of (-1 none)
    CarModel bayModel[2];
    int bayModelCar[2] = {-1, -1}, bayModelPaint[2] = {-1, -1};
    std::string frPrompt;
    int frAction = 0;
    int kioskSel = 0;
    std::string kioskMsg;
    float kioskMsgT = 0;
    int credits = kStartCredits;
    bool owned[kCarCount] = {};
    int paint[kCarCount] = {};
    int lastReward = 0;
    int rallySel = 0;
    // drift scoring
    float driftScore = 0, driftCombo = 0, driftAngle = 0, driftChainT = 0, driftMultT = 0, driftFlash = 0;
    int driftMult = 1;
    bool driftActive = false;

    // autotest
    float autotestClock = 0;
    int autotestFrames = 0;
    int testPhase = 0;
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
    decalAtlas = CarModel::BuildDecalAtlas(hud.TextFont());
    rend.SetDecalAtlas(decalAtlas);
    BuildHelicopter();
    audio.Init();
    updater.Start();
    best.resize(Stages().size(), 0.0f);
    for (int i = 0; i < kCarCount; ++i) {
        owned[i] = kCars[i].price == 0;
        paint[i] = kCars[i].livery;
    }
    LoadSave();
    set.curCar = std::clamp(set.curCar, 0, kCarCount - 1);
    if (!owned[set.curCar]) set.curCar = 0;
    for (int b = 0; b < 2; ++b)
        if (set.bay[b] < 0 || set.bay[b] >= kCarCount || !owned[set.bay[b]]) set.bay[b] = b;
    if (set.bay[0] == set.bay[1]) set.bay[1] = set.bay[0] == 0 ? 1 : 0;
    set.carClass = kCars[set.curCar].cls;
    set.livery = paint[set.curCar];
    rend.renderScale = set.renderScale;
    if (const char* q = std::getenv("DL_QUALITY")) set.quality = std::clamp(std::atoi(q), 0, 3);
    rend.SetQuality(set.quality);
    if (o.style >= 0) set.retro = o.style == 1;
    if (o.mode >= 0) raceMode = o.mode == 1;
    ApplyStyle();
    set.livery %= (int)Liveries().size();
    audio.SetMaster(set.volume);
    if (opts.carClass >= 0) set.carClass = opts.carClass % 3;
    if (opts.tod >= 0) set.tod = opts.tod % 3;
    model.Build(Liveries()[set.livery], set.carClass, kPlayerNumber);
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
    for (auto& m : bayModel) m.Unload();
    fr.Unload();
    traffic.Unload();
    for (Mesh* m : {&podiumMesh, &cupMesh, &podiumMan[0], &podiumMan[1], &podiumMan[2]})
        if (m->vboId) UnloadMesh(*m);
    crowd.Unload();
    if (studioReady) { UnloadMesh(studio); UnloadMesh(turntable); UnloadMesh(studioGlow); }
    if (heliReady) { UnloadMesh(heliBody); UnloadMesh(heliRotor); UnloadMesh(heliTail); }
    if (decalAtlas.id) UnloadTexture(decalAtlas);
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
        else if (!std::strcmp(key, "mph")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.mph = v; }
        else if (!std::strcmp(key, "assists")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.assists = v; }
        else if (!std::strcmp(key, "notes")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.notes = v; }
        else if (!std::strcmp(key, "shadows")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.shadows = v; }
        else if (!std::strcmp(key, "ghost")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.ghost = v; }
        else if (!std::strcmp(key, "livery")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.livery = std::max(0, v); }
        else if (!std::strcmp(key, "camera")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.camMode = ((v % 4) + 4) % 4; }
        else if (!std::strcmp(key, "volume")) { float v; if (std::fscanf(f, "%f", &v) == 1) set.volume = Clampf(v, 0, 1); }
        else if (!std::strcmp(key, "retro")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.retro = v; }
        else if (!std::strcmp(key, "classic")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.classic = v; }
        else if (!std::strcmp(key, "class")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.carClass = std::clamp(v, 0, 2); }
        else if (!std::strcmp(key, "rumble")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.rumble = v; }
        else if (!std::strcmp(key, "tod")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.tod = std::clamp(v, 0, 2); }
        else if (!std::strcmp(key, "scale")) { float v; if (std::fscanf(f, "%f", &v) == 1) set.renderScale = Clampf(v, 0.5f, 1.0f); }
        else if (!std::strcmp(key, "quality")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.quality = std::clamp(v, 0, 3); }
        else if (!std::strcmp(key, "credits")) { int v; if (std::fscanf(f, "%d", &v) == 1) credits = std::max(0, v); }
        else if (!std::strcmp(key, "car")) { int v; if (std::fscanf(f, "%d", &v) == 1) set.curCar = v; }
        else if (!std::strcmp(key, "bays")) { int a, b; if (std::fscanf(f, "%d %d", &a, &b) == 2) { set.bay[0] = a; set.bay[1] = b; } }
        else if (!std::strcmp(key, "owned")) { int v; if (std::fscanf(f, "%d", &v) == 1 && v >= 0 && v < kCarCount) owned[v] = true; }
        else if (!std::strcmp(key, "paint")) {
            int i, v;
            if (std::fscanf(f, "%d %d", &i, &v) == 2 && i >= 0 && i < kCarCount) paint[i] = ((v % (int)Liveries().size()) + (int)Liveries().size()) % (int)Liveries().size();
        }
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
    std::fprintf(f, "retro %d\nclassic %d\nrumble %d\nclass %d\ntod %d\n", set.retro, set.classic, set.rumble, set.carClass, set.tod);
    std::fprintf(f, "credits %d\ncar %d\nbays %d %d\n", credits, set.curCar, set.bay[0], set.bay[1]);
    for (int i = 0; i < kCarCount; ++i) {
        if (owned[i]) std::fprintf(f, "owned %d\n", i);
        std::fprintf(f, "paint %d %d\n", i, paint[i]);
    }
    std::fprintf(f, "mph %d\nquality %d\n", set.mph, set.quality);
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
        hud.Text(def.region, W * 0.5f, H * 0.555f, 26, WHITE, Align::Center);
        EndDrawing();
    }
    world.timeOfDay = set.tod;
    world.Generate(def);
    if (world.garage.on) {
        fr.Build(world);
        if (fr.Ready()) traffic.Build(world, 77u); else traffic.Unload();
        bayModelCar[0] = bayModelCar[1] = -1;  // rebuilt on demand
    } else {
        fr.Unload();
    }
    crowd.Reset(world);
    fx.Clear();
    flying.clear();
    bolts.clear();
    boltTimer = 4.0f;
    ApplyStageLighting(*world.theme);
    loadedTod = set.tod;
    loadedStage = idx;
    stageIdx = idx;
    LoadGhost(idx);
}

void Game::ApplyStageLighting(const Theme& th) {
    rend.ApplyTheme(th);
    // dry stages keep their dust hanging in the air much longer; the breeze slowly carries it off
    float linger = th.desert ? 1.6f : (th.rain > 0 || th.snowyTrees ? 0.9f : 1.25f);
    Rng wr(world.def ? world.def->seed ^ 0x51u : 1u);
    float a = wr.Range(0.0f, 6.283f);
    Vector3 wind{std::cos(a) * 1.4f, 0.0f, std::sin(a) * 1.4f};
    fx.SetAir(wind, th.sunDir, rend.SunLight(), linger);
    // valley mist settles below the average height of the road; it thickens at dusk
    float lo = 0;
    for (const TrackSample& t : world.track) lo += t.pos.y;
    lo = world.track.empty() ? 0.0f : lo / world.track.size();
    float mist = th.desert ? 0.0f : th.rain > 0 ? 0.45f : th.dusk ? 0.45f : th.night ? 0.4f : th.snowyTrees ? 0.12f : 0.14f;
    rend.SetMist(mist, lo - 4.0f);
}

void Game::StartRace() {
    if (loadedStage != stageIdx || loadedTod != set.tod) LoadStage(stageIdx);
    fx.Clear();
    flying.clear();
    for (CarVis& v : vis) v = CarVis();
    {
        const Theme& th = *world.theme;
        lensDirtAmt = th.desert ? 0.3f : (th.rain > 0 ? 0.05f : 0.12f);
    }
    ResetWeathering();
    driftScore = driftCombo = driftAngle = driftChainT = driftMultT = driftFlash = 0;
    driftMult = 1;
    driftActive = false;
    lastReward = 0;
    frCarOut = false;
    frBay = -1;
    progress = -10.0f;
    float lat = 0;
    if (raceMode) {
        progress = -8.0f - (kPlayerGridSlot / 2) * 9.0f;
        lat = kPlayerGridSlot % 2 ? 1.5f : -1.5f;
    }
    Vector3 p = world.PointAt(progress, lat);
    p.y = world.Height(p.x, p.z) + 0.75f;
    car = Car();
    SetupCar(car);
    car.Reset(p, world.TangentAt(progress));
    lastIdx = world.FindNearest(p, 0, -1);
    camYaw = std::atan2(car.Fwd().x, car.Fwd().z);
    camY = p.y + 2.0f;
    raceTime = penalty = 0;
    splitsPassed = 0;
    splitFlash = 0;
    for (int i = 0; i < 3; ++i) { splitTimes[i] = splitDeltas[i] = 0; splitHasDelta[i] = false; }
    rec.clear();
    offMud = 0;
    if (opts.wreck) {
        float zd[4] = {0.85f, 0.5f, 0.6f, 0.3f};
        for (int i = 0; i < 4; ++i) car.zoneDamage[i] = zd[i];
        // a wreck also carries its dents: the nose, a door, the rear quarter and the roof edge
        const float wreckDents[16] = {0.45f, 0.35f, 2.0f, 0.13f, 0.9f, 0.3f, 0.2f, 0.1f, -0.85f, 0.4f, -1.3f, 0.08f, 0.5f, 0.85f, -0.4f, 0.06f};
        for (int i = 0; i < 16; ++i) car.dents[i] = wreckDents[i];
        offMud = 0.75f;
    }
    recTimer = 0;
    msgTimer = 0;
    wrongWayTimer = offTimer = 0;
    newRecord = false;
    lastBackfires = lastCrackles = 0;
    lastNote = nullptr;
    countdown = opts.autotest > 0 ? 4.0f : 6.6f;  // the first seconds fly over the stage
    lastCountdownBeep = 99;
    airNow = 0;
    lastShortcut = -1;
    launchJudged = false;
    fade = 1.0f;
    ai = AiDriver();
    ai.idx = lastIdx;
    lapShown = 0;
    finishPos = 0;
    SetupOpponents();
    physAcc = 0;
    shake = flash = 0;
    kickY = kickYv = kickZ = kickZv = 0;
    lastShifts = 0;
    screen = Screen::Countdown;
    audio.StartEngine();
    camNameTimer = 2.0f;
}

void Game::Finish() {
    finalTime = raceTime + penalty;
    prevBest = best[stageIdx];
    lastReward = 0;
    if (mode == Mode::Drift) {
        // drift: the score is the result; the best score is kept where rally stages keep their best time
        BankDrift();
        newRecord = driftScore > prevBest;
        if (newRecord) {
            best[stageIdx] = driftScore;
            ghost = rec;
            SaveGhost(stageIdx);
        }
        lastReward = ((int)(driftScore / 8.0f) / 10) * 10;
        credits += lastReward;
        SaveSave();
        screen = Screen::Finish;
        finishSel = 0;
        tvAnchor = -1e9f;
        audio.Beep(1320, 0.35f, 0.25f);
        return;
    }
    if (raceMode) {
        finishPos = 1;
        for (const Opponent& o : opps) finishPos += o.finished ? 1 : 0;
        lastReward = (int)(kRaceReward[std::clamp(finishPos, 1, 6) - 1] * (mode == Mode::Track ? 1.2f : 1.0f));
        credits += lastReward;
        SaveSave();
        screen = Screen::Finish;
        finishSel = 0;
        tvAnchor = -1e9f;
        newRecord = false;
        fireworkTimer = 0;
        audio.Beep(finishPos == 1 ? 1320 : 880, 0.35f, 0.25f);
        if (champ) {
            // points by finishing order (rivals still running are placed by how far they have got)
            std::vector<Standing> st = Standings();
            for (int i = 0; i <= kOpponents; ++i) champLast[i] = 0;
            for (size_t k = 0; k < st.size() && k < 6; ++k) {
                int slot = st[k].opp < 0 ? 0 : st[k].opp + 1;
                champLast[slot] = kChampPoints[k];
                champPts[slot] += kChampPoints[k];
            }
        }
        return;
    }
    newRecord = prevBest <= 0 || finalTime < prevBest;
    lastReward = newRecord ? 1200 : 600;
    credits += lastReward;
    if (newRecord) {
        best[stageIdx] = finalTime;
        ghost = rec;
        SaveGhost(stageIdx);
    }
    SaveSave();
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
        car.tractionControl = mode != Mode::Drift;  // drift events are about power slides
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
    float frac = 0;
    int sc = world.ShortcutAt(c.pos, &frac);
    int idx;
    if (sc >= 0) {
        // on a cut-through: progress advances in proportion to the distance it skips
        const World::Shortcut& S = world.shortcuts[sc];
        idx = S.from + (int)std::round((S.to - S.from) * frac);
    } else {
        idx = world.FindNearest(c.pos, last, 30);
    }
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
        for (int i = 0; i < kOpponents; ++i) oppModel[i].Build(Liveries()[(set.livery + 1 + i) % nl], 0, kRivalNumbers[i]);
        oppModelLivery = set.livery;
    }
    Rng r((uint32_t)(stageIdx * 7919 + (int)(time * 1000.0f)));
    opps.resize(kOpponents);
    for (int i = 0; i < kOpponents; ++i) {
        Opponent& o = opps[i];
        int slot = i < kPlayerGridSlot ? i : i + 1;
        o.name = kRivalNames[i];
        o.personality = kRivalPers[i];
        o.progress = -8.0f - (slot / 2) * 9.0f;
        float lat = slot % 2 ? 1.5f : -1.5f;
        Vector3 p = world.PointAt(o.progress, lat);
        p.y = world.Height(p.x, p.z) + 0.75f;
        o.car.SetClassic(true);
        o.car.Reset(p, world.TangentAt(o.progress));
        o.lastIdx = world.FindNearest(p, 0, -1);
        o.ai = AiDriver();
        o.ai.idx = o.lastIdx;
        o.ai.rngState = 0x9e3779b9u * (unsigned)(i + 1) + (unsigned)stageIdx;
        switch (o.personality) {
            case 1: o.ai.aggression = 1.0f; break;
            case 2: o.ai.block = 0.75f; break;
            case 3: o.ai.erratic = 1.0f; break;
            default: break;
        }
        // the front of the grid is quicker; a little spread so the pack strings out
        o.basePace = 0.955f - 0.014f * slot + r.Range(-0.01f, 0.01f) + (o.personality == 3 ? 0.012f : 0.0f);
        if (champ) o.basePace += 0.003f * champRound;  // the field gets sharper as the season goes on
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
            o.in.hold = true;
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
        o.offTimer = lateral > 14.0f && world.ShortcutAt(o.car.pos) < 0 ? o.offTimer + dt : 0.0f;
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
    Vector3 ex = c.LocalToWorld({0.36f, -0.30f, -2.16f});
    for (int k = 0; k < count; ++k) {
        Vector3 v = Vector3Add(Vector3Add(Vector3Scale(c.Fwd(), -r.Range(3, 7) * size), c.vel), {r.Range(-0.6f, 0.6f), r.Range(0, 0.6f), r.Range(-0.6f, 0.6f)});
        fx.Emit(PType::Flame, ex, v, Color{255, (unsigned char)r.Int(110, 190), 40, 255}, 0.55f * size, 0.15f * size, 0.12f + 0.08f * size);
    }
}

void Game::EmitCarFx(const Car& c, float dt, int slot, float* acc, int* bf, int* cr, float popGain) {
    bool player = acc == nullptr;
    if (!acc) acc = dustAcc;
    if (!bf) bf = &lastBackfires;
    if (!cr) cr = &lastCrackles;
    const Theme& th = *world.theme;
    Rng& r = FxRng();
    float speed = Vector3Length(c.vel);
    Color dust = th.dust;
    UpdateCarVis(c, slot, dt);
    bool hitPuddle = false;
    int hint = slot == 0 ? lastIdx : (slot - 1 < (int)opps.size() ? opps[slot - 1].lastIdx : -1);
    for (int i = 0; i < 4; ++i) {
        const WheelState& w = c.wh[i];
        bool tarmac = th.roadStyle > 0 && w.road > 0.5f;
        Color tone = tarmac ? Rgb(18, 18, 20) : (th.snowyTrees ? Rgb(150, 156, 170) : ColorScale(th.dirt, 0.5f));
        // slides leave dark marks; plain rolling still presses tracks into snow and loose gravel (not into tarmac)
        float track = tarmac ? 0.0f : th.snowyTrees ? 0.34f : (w.road < 0.5f ? 0.3f : (th.desert ? 0.26f : 0.21f));
        fx.Skid(slot * 4 + i, w.contactPoint, c.Right(), std::max(w.skid, track), w.contact, tone);
        if (!w.contact) continue;
        if (th.rain > 0 && speed > 6.0f && r.Chance(std::min(1.0f, (speed - 6.0f) * 0.9f * dt * (i >= 2 ? 2.0f : 1.0f)))) {
            // wet roads: a fan of spray thrown up behind the tyres
            for (int k = 0; k < 2; ++k) {
                Vector3 p = Vector3Add(w.contactPoint, {r.Range(-0.2f, 0.2f), 0.2f, r.Range(-0.2f, 0.2f)});
                Vector3 v = Vector3Add(Vector3Scale(c.vel, r.Range(0.25f, 0.55f)), {r.Range(-1.2f, 1.2f), r.Range(1.2f, 3.2f) + speed * 0.04f, r.Range(-1.2f, 1.2f)});
                fx.Emit(PType::Spray, p, v, Color{190, 198, 210, 120}, 0.4f, 1.8f + speed * 0.03f, 0.7f);
            }
        }
        if (th.rain > 0 && speed > 4.0f && hint >= 0) {
            // puddles in the ruts: a sheet of water bursts out sideways
            float dd, lat;
            world.TrackCoords(w.contactPoint, hint, dd, lat);
            float pud = world.PuddleAt(dd, lat);
            if (pud > 0.3f) hitPuddle = true;
            if (pud > 0.3f && r.Chance(std::min(1.0f, speed * 0.5f * dt * 4.0f))) {
                float side = i % 2 == 0 ? 1.0f : -1.0f;
                for (int k = 0; k < 5; ++k) {
                    Vector3 p = Vector3Add(w.contactPoint, {r.Range(-0.25f, 0.25f), 0.1f, r.Range(-0.25f, 0.25f)});
                    Vector3 out = Vector3Scale(c.Right(), -side * r.Range(1.5f, 4.0f) * Sat(speed / 20.0f));
                    Vector3 v = Vector3Add(Vector3Add(Vector3Scale(c.vel, r.Range(0.3f, 0.7f)), out), {0, r.Range(1.5f, 4.0f) + speed * 0.05f, 0});
                    fx.Emit(PType::Spray, p, v, Color{200, 208, 220, 160}, 0.35f, 1.6f + speed * 0.04f, 0.8f);
                }
                if (player && r.Chance(0.3f)) lensDirtAmt = std::max(0.0f, lensDirtAmt - 0.01f);
            }
        }
        if (th.snowyTrees && speed > 6.0f && hint >= 0) {
            // ploughing into the snow banks: a powder plume
            const TrackSample& s = world.Sample(hint);
            float lat = std::fabs(Vector3DotProduct(Vector3Subtract(w.contactPoint, s.pos), s.right));
            if (lat > world.roadHalfWidth + 0.8f && r.Chance(std::min(1.0f, speed * 0.35f * dt * 4.0f))) {
                for (int k = 0; k < 3; ++k) {
                    Vector3 p = Vector3Add(w.contactPoint, {r.Range(-0.4f, 0.4f), 0.3f, r.Range(-0.4f, 0.4f)});
                    Vector3 v = Vector3Add(Vector3Scale(c.vel, r.Range(0.2f, 0.5f)), {r.Range(-1.5f, 1.5f), r.Range(2.0f, 4.5f), r.Range(-1.5f, 1.5f)});
                    fx.Emit(PType::Dust, p, v, Color{244, 247, 252, (unsigned char)(player ? 200 : 150)}, 0.9f, 3.6f + speed * 0.08f, 2.4f);
                }
            }
        }
        if (tarmac) {
            // tarmac: no dust, but sliding tyres pour out white smoke
            if (w.skid > 0.22f && speed > 3.0f) {
                acc[i] += (w.skid - 0.15f) * 55.0f * dt;
                while (acc[i] >= 1.0f) {
                    acc[i] -= 1.0f;
                    Vector3 p = Vector3Add(w.contactPoint, {r.Range(-0.3f, 0.3f), 0.2f, r.Range(-0.3f, 0.3f)});
                    Vector3 v = Vector3Add(Vector3Scale(c.vel, r.Range(0.05f, 0.25f)), {r.Range(-1.0f, 1.0f), r.Range(0.6f, 1.8f), r.Range(-1.0f, 1.0f)});
                    unsigned char g = (unsigned char)r.Range(205, 235);
                    fx.Emit(PType::Dust, p, v, Color{g, g, (unsigned char)(g + 6 > 255 ? 255 : g + 6), (unsigned char)(player ? 150 : 110)}, 0.8f,
                            3.4f + w.skid * 2.5f, 2.6f + w.skid);
                }
            }
            continue;
        }
        float surf = 0.55f + 0.45f * w.road;
        float rate = (std::max(0.0f, speed - 3.0f) * 0.55f + w.skid * 30.0f) * surf;
        acc[i] += rate * dt;
        while (acc[i] >= 1.0f) {
            acc[i] -= 1.0f;
            Vector3 p = Vector3Add(w.contactPoint, {r.Range(-0.3f, 0.3f), 0.15f, r.Range(-0.3f, 0.3f)});
            Vector3 v = Vector3Add(Vector3Scale(c.vel, r.Range(0.05f, 0.3f)), {r.Range(-1.5f, 1.5f), r.Range(0.4f, 2.2f), r.Range(-1.5f, 1.5f)});
            Color dc = ColorScale(dust, r.Range(0.85f, 1.1f));
            dc.a = (unsigned char)((th.snowyTrees ? 170 : 150) * (player ? 1.0f : 0.72f));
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
            fx.Emit(PType::Spark, p, v, WHITE, 0.18f, 0.05f, 0.5f);
        }
    }
    // a damaged engine bay steams, then smokes black
    if (c.zoneDamage[0] > 0.45f) {
        float sev = Sat((c.zoneDamage[0] - 0.45f) / 0.4f);
        if (r.Chance((4.0f + 10.0f * sev) * dt * 4.0f)) {
            Vector3 p = c.LocalToWorld({r.Range(-0.4f, 0.4f), 0.45f, 1.5f});
            Vector3 v = Vector3Add(Vector3Scale(c.vel, 0.85f), {r.Range(-0.5f, 0.5f), r.Range(1.0f, 2.2f), r.Range(-0.5f, 0.5f)});
            unsigned char g = (unsigned char)(200 - 150 * sev);
            fx.Emit(PType::Dust, p, v, Color{g, g, g, (unsigned char)(110 + 60 * sev)}, 0.4f, 1.6f + sev, 1.4f);
        }
    }
    // exhaust bangs: big ones on shifts and lift-off, crackles on the overrun
    int bangs = c.backfires - *bf, cracks = c.crackles - *cr;
    *bf = c.backfires;
    *cr = c.crackles;
    if (bangs > 0 || cracks > 0) {
        float& g = vis[std::clamp(slot, 0, kOpponents)].exhaustGlow;
        g = std::min(1.0f, g + (bangs > 0 ? 0.8f : 0.35f));
    }
    if (bangs > 0) {
        if (popGain > 0.02f) {
            int after = std::min(3, bangs) + (FxRng().Chance(0.5f) ? 1 : 0);
            audio.Pop(popGain);
            for (int k = 0; k < after; ++k) audio.Pop((0.4f + 0.25f * FxRng().F()) * popGain);
        }
        ExhaustFlame(c, 1.0f, 8);
        if (player) {
            Kick(0.05f, 0.12f);
            haptics.Pulse(0.35f, 0.06f, set.rumble && PadOk(), false);
        }
    }
    if (cracks > 0) {
        if (popGain > 0.02f) for (int k = 0; k < std::min(2, cracks); ++k) audio.Pop((0.35f + 0.3f * FxRng().F()) * popGain);
        ExhaustFlame(c, 0.6f, 3);
    }
    UpdateWeathering(slot, c, dt, hitPuddle);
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

CarPose Game::PoseFromCar(const Car& c, int slot) const {
    CarPose p;
    p.xf = c.Transform();
    p.steer = c.steerAngle;
    const CarVis& v = vis[std::clamp(slot, 0, kOpponents)];
    for (int i = 0; i < 4; ++i) {
        p.spin[i] = c.wh[i].spin;
        p.spinRate[i] = c.wh[i].spinVel;
        p.wheelLocal[i] = c.WheelCenterLocal(i);
        p.brakeHeat[i] = v.brakeHeat[i];
    }
    p.brake = Sat(c.brake + c.handbrake);
    p.exhaustGlow = v.exhaustGlow;
    p.rpm01 = c.rpm / std::max(1000.0f, c.redline + 600.0f);
    p.speed01 = c.SpeedKmh() / 220.0f;
    p.headDriver = v.head;
    p.headCo = Vector3Scale(v.head, 1.2f);
    p.coLook = Sat(0.6f + 0.6f * std::sin(time * 0.9f + slot * 1.7f));
    return p;
}

CarPose Game::PoseFromFrame(const Frame& f, float spin) const {
    CarPose p;
    p.xf = MatrixMultiply(QuaternionToMatrix(f.rot), MatrixTranslate(f.pos.x, f.pos.y, f.pos.z));
    p.steer = f.steer;
    for (int i = 0; i < 4; ++i) {
        p.spin[i] = spin;
        p.spinRate[i] = f.speed / 0.345f;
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
    // loose ground patters through the car; tarmac is nearly glass-smooth
    float roadShake = speed * 0.0012f * (0.12f + 0.88f * car.surfLoose) * (1.2f - car.wh[0].road * 0.6f) + shake;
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
        // (the eye sits low in the bucket seat, under the roof rails, looking just over the dash)
        Vector3 local = mode == 2 ? Vector3{0, 0.58f, 1.12f} : Vector3{0.36f, 0.64f, -0.30f};
        Vector3 cp = car.LocalToWorld(local);
        cam.position = Vector3Add(cp, Vector3Scale(jitter, mode == 3 ? 0.3f : 0.5f));
        Vector3 look = Vector3Add(fwd, Vector3Scale(car.Up(), mode == 2 ? -0.03f : -0.06f));
        cam.target = Vector3Add(cp, Vector3Scale(look, 10.0f));
        cam.up = Vector3Normalize(Vector3Lerp(car.Up(), {0, 1, 0}, mode == 3 ? 0.35f : 0.6f));
        cam.fovy = fov + (mode == 3 ? 10.0f : 4.0f);
        camYaw = targetYaw;
        camY = car.pos.y + 2.0f;
    }
    // spring for the kicks
    kickYv += (-60.0f * kickY - 9.0f * kickYv) * dt;
    kickZv += (-45.0f * kickZ - 8.0f * kickZv) * dt;
    kickY += kickYv * dt;
    kickZ += kickZv * dt;
    kickY = Clampf(kickY, -0.6f, 0.6f);
    kickZ = Clampf(kickZ, -0.8f, 0.8f);
    float kscale = mode >= 2 ? 0.35f : 1.0f;
    Vector3 kick = Vector3Add(Vector3Scale(cam.up, kickY * kscale), Vector3Scale(ff, kickZ * kscale));
    cam.position = Vector3Add(cam.position, kick);
    cam.target = Vector3Add(cam.target, Vector3Scale(kick, 0.5f));
    cam.projection = CAMERA_PERSPECTIVE;
}

void Game::TvCamera(Vector3 target, float targetProgress, float dt) {
    (void)dt;
    Rng& r = FxRng();
    if (targetProgress > tvAnchor + 28.0f || targetProgress < tvAnchor - 160.0f) {
        // pick a trackside spot that is not inside a tree canopy (wide conifers reach ~5 m from the trunk)
        bool found = false;
        for (int attempt = 0; attempt < 48; ++attempt) {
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
            // nothing tall right in front of the lens, and no roof or crown on the way to the car
            Vector3 aim = world.PointAt(tvAnchor - 25.0f), look = FlatNorm(Vector3Subtract(aim, p));
            world.ForEachObstacleNear(p.x + look.x * 8.0f, p.z + look.z * 8.0f, 11.0f, [&](const Obstacle& o) {
                float dx = o.x - p.x, dz = o.z - p.z, along = dx * look.x + dz * look.z, off = std::fabs(dx * look.z - dz * look.x);
                if (o.h > 2.0f && along > 0 && off < along * 0.8f + 2.0f + o.r) blocked = true;
            });
            for (int k = 1; k <= 5 && !blocked; ++k) {
                Vector3 q = Vector3Lerp(p, aim, k / 6.0f);
                world.ForEachObstacleNear(q.x, q.z, 5.0f, [&](const Obstacle& o) {
                    float dx = o.x - q.x, dz = o.z - q.z;
                    if (o.h > 3.0f && q.y < world.Height(o.x, o.z) + o.h + 1.0f && dx * dx + dz * dz < 4.0f * 4.0f) blocked = true;
                });
            }
            tvPos = p;
            if (!blocked) { found = true; break; }
        }
        if (!found) {  // dense forest: hover over the road instead of sitting inside a canopy
            tvPos = world.PointAt(tvAnchor, 0.0f);
            tvPos.y += 5.5f;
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
        case Screen::Garage:
            UpdateGarage(dt);
            break;
        case Screen::Championship:
            UpdateTitle(dt);
            break;
        case Screen::Podium:
            UpdatePodium(dt);
            break;
        case Screen::Photo:
            UpdatePhoto(dt);
            break;
        case Screen::RallyMenu:
            UpdateTitle(dt);
            break;
        case Screen::FreeRoam:
            UpdateFreeRoam(dt);
            break;
        case Screen::Kiosk:
            UpdateKiosk(dt);
            break;
    }
    fade = std::max(0.0f, fade - dt * 2.0f);
    bool frozen = screen == Screen::Pause || screen == Screen::Photo;
    {
        float edt = frozen ? 0.0f : dt;
        UpdateLightning(edt);
        UpdateHelicopter(edt);
        UpdateFlyingParts(edt);
        if (screen == Screen::Race && loadedStage >= 0) {
            // the lens collects dust in the desert and off the road; rain slowly washes it clean
            const Theme& th = *world.theme;
            float sp = Sat(Vector3Length(car.vel) / 25.0f);
            float off = 0;
            for (auto& w : car.wh) off += (1.0f - w.road) * 0.25f;
            float gain = (th.desert ? 0.006f : th.snowyTrees ? 0.0015f : 0.0025f) * sp * (1.0f + 2.0f * off);
            if (th.rain > 0) gain = -0.02f;
            if (th.roadStyle > 0) gain = -0.004f;
            lensDirtAmt = Clampf(lensDirtAmt + gain * dt, 0.03f, 0.85f);
        }
    }
    ap.heli = heliReady && heliPos.y > -500.0f && !frozen ? Sat(1.0f - Vector3Distance(heliPos, cam.position) / 170.0f) : 0.0f;
    if (screen != Screen::Replay) {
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
        float crowd = 0;
        for (const Vector3& s : world.spectators) crowd = std::max(crowd, 1.0f - Vector3Distance(s, car.pos) / 70.0f);
        ap.crowd = crowd;
        if (loadedStage >= 0) {
            const Theme& th = *world.theme;
            ap.material = th.snowyTrees ? 1 : (th.desert ? 2 : 0);
            ap.rain = th.rain;
        }
    }
    {
        bool menu = screen == Screen::Title || screen == Screen::StageSelect || screen == Screen::Options || screen == Screen::Garage ||
                    screen == Screen::Championship || screen == Screen::Podium || screen == Screen::RallyMenu || screen == Screen::Kiosk;
        audio.SetMusic(opts.autotest > 0 ? 0.0f : menu ? 1.0f : screen == Screen::Finish ? 0.3f : 0.0f);
    }
    bool menuQuiet = screen == Screen::Title || screen == Screen::StageSelect || screen == Screen::Options || screen == Screen::Garage ||
                     screen == Screen::Championship || screen == Screen::RallyMenu || screen == Screen::Kiosk;
    // on foot in free roam the engine is switched off
    ap.engine = (mode == Mode::Free && frOnFoot && (screen == Screen::FreeRoam || screen == Screen::Kiosk || screen == Screen::Pause)) ? 0.0f : 1.0f;
    audio.SetMaster(set.volume * (menuQuiet ? 0.35f : 1.0f));
    audio.SetPaused(frozen);
    audio.Update(ap);
    if (!frozen && loadedStage >= 0) {
        std::vector<Vector3> cp{car.pos}, cv{car.vel};
        if (oppsActive)
            for (const Opponent& o : opps) { cp.push_back(o.car.pos); cv.push_back(o.car.vel); }
        if (opts.autotest > 0 && opts.screen == "crowd" && !world.people.empty()) {
            // test view: look at a spectator group from the road
            const World::Person& pp = world.people[world.people.size() / 2];
            cam.position = Vector3Add(Vector3Subtract(pp.pos, Vector3Scale(pp.away, 8.0f)), {0, 1.7f, 0});
            cam.target = Vector3Add(pp.pos, {0, 1.0f, 0});
            cam.up = {0, 1, 0};
            cam.fovy = 50;
        }
        if (mode == Mode::Free && StreetLoaded())
            for (const Traffic::Item& t : traffic.Items()) { cp.push_back(t.pos); cv.push_back({0, 0, 0}); }  // stood clear of, not cheered
        crowdFlashes.clear();
        crowd.Update(world, cp, cv, cam.position, time, dt, world.theme->night, crowdFlashes);
        for (const Vector3& f : crowdFlashes) fx.Emit(PType::Flash, f, {0, 0, 0}, Color{255, 250, 235, 255}, 1.6f, 0.9f, 0.09f);
    }
    fx.Update(frozen ? 0.0f : dt, world);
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
        if (Updater::Supported()) {
            // look again every ten minutes while the title screen is up (the game may have been left open)
            if (time - lastUpdateCheck > 600.0f && updater.Checking() != Updater::CheckState::Checking) {
                lastUpdateCheck = time;
                if (time > 5.0f) updater.Check();
            }
            if (Tapped(CheckButton()) || IsKeyPressed(KEY_C)) {
                if (updater.Checking() != Updater::CheckState::Checking) {
                    ConfirmBeep();
                    lastUpdateCheck = time;
                    updater.Check();
                }
                return;
            }
        }
        if (updater.Available() && (IsKeyPressed(KEY_U) || Tapped(UpdateButton()))) {
            Updater::Install st = updater.State();
            if (st != Updater::Install::Downloading && st != Updater::Install::Installing) {
                ConfirmBeep();
                updater.StartInstall();
            }
            return;
        }
        const int items = 8;
        if (Up()) { menuSel = (menuSel + items - 1) % items; MenuBeep(); }
        if (Down()) { menuSel = (menuSel + 1) % items; MenuBeep(); }
        int tap = TapIndex(items, 80 * s, 280 * s, 420 * s);
        if (tap >= 0) menuSel = tap;
        if (Confirm() || tap >= 0) {
            ConfirmBeep();
            fromFree = false;
            switch (menuSel) {
                case 0: EnterFreeRoam(false); return;
                case 1: screen = Screen::RallyMenu; rallySel = 0; break;
                case 2: StartEvent(Mode::Street); return;
                case 3: StartEvent(Mode::Track); return;
                case 4: StartEvent(Mode::Drift); return;
                case 5: GoTo(Screen::Garage); garageSel = set.curCar; garageSpin = 0; break;
                case 6: screen = Screen::Options; optionsReturn = Screen::Title; optSel = 0; break;
                default: quit = true; break;
            }
        }
        if (Back()) quit = true;
    } else if (screen == Screen::RallyMenu) {
        UpdateRallyMenu();
    } else if (screen == Screen::StageSelect) {
        std::vector<int> ids;
        for (int i = 0; i < (int)Stages().size(); ++i)
            if (Stages()[i].kind == kRallyStage) ids.push_back(i);
        int n = (int)ids.size();
        stageSel = std::clamp(stageSel, 0, n - 1);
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
            stageIdx = ids[stageSel];
            mode = Mode::Rally;
            champ = false;
            StartRace();
            return;
        }
        if (Back() || Tapped(BackButton())) {
            MenuBeep();
            if (fromFree) { EnterFreeRoam(true); return; }
            screen = Screen::RallyMenu;
        }
    } else if (screen == Screen::Championship) {
        UpdateChampionship();
    } else if (screen == Screen::Options) {
        const int items = 15;
        if (Up()) { optSel = (optSel + items - 1) % items; MenuBeep(); }
        if (Down()) { optSel = (optSel + 1) % items; MenuBeep(); }
        int dir = Left() ? -1 : (Right() ? 1 : 0);
        menuRow = 46.0f;
        int tap = TapIndex(items, 80 * s, 140 * s, 620 * s);
        menuRow = 58.0f;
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
                    paint[set.curCar] = set.livery;
                    model.Build(Liveries()[set.livery], set.carClass, kPlayerNumber);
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
                case 10:
                    set.quality = ((set.quality + dir) % 4 + 4) % 4;
                    rend.SetQuality(set.quality);
                    break;
                case 11:
                    set.rumble = !set.rumble;
                    if (set.rumble) haptics.Pulse(0.6f, 0.15f, PadOk(), touchMode);
                    break;
                case 12: set.tod = ((set.tod + dir) % 3 + 3) % 3; break;
                case 13: set.mph = !set.mph; break;
                default: break;
            }
        }
        if ((Confirm() && optSel == items - 1) || tapBack || Back()) {
            SaveSave();
            screen = optionsReturn;
            MenuBeep();
            if (loadedStage >= 0 && loadedTod != set.tod) {
                // relight the stage behind the menu (golden hour / dusk)
                Vector3 keepPos = car.pos;
                Quaternion keepRot = car.rot;
                LoadStage(loadedStage);
                car.pos = keepPos;
                car.rot = keepRot;
            }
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
        if (countdown > 4.0f && (Confirm() || in.throttle > 0.5f || IsMouseButtonPressed(MOUSE_BUTTON_LEFT))) {
            countdown = 4.0f;  // skip the flyover
            fade = 0.8f;
            in.throttle = 0;
        }
        if (countdown > 4.0f) in.throttle = 0;
        float launchRpm = car.rpm;
        in.hold = true;
        in.brake = 0.0f;
        in.handbrake = 1.0f;
        in.steer = 0;
        if (countdown <= 1.0f) {
            screen = Screen::Race;
            audio.Beep(1046, 0.4f, 0.35f);
            // launch control: hold the revs in the green band as the lights go out
            if (launchRpm > 2900.0f && launchRpm < 4450.0f) {
                car.launch = 0.5f;
                Message("PERFECT LAUNCH!", 1.6f);
            } else if (launchRpm >= 4450.0f) {
                car.launch = -0.35f;
                Message("WHEELSPIN!", 1.4f);
            } else {
                Message("GO!", 1.0f);
            }
            for (Opponent& o : opps) o.car.launch = FxRng().Range(-0.15f, 0.35f);
        }
    } else {
        raceTime += dt;
    }

    UpdateOpponents(dt, countdownPhase);
    StepCar(in, dt);
    TrackProgress();
    EmitCarFx(car, dt);
    PostStepOpponents(dt, countdownPhase);
    {
        float onRoad = 0;
        for (auto& w : car.wh) onRoad += w.road * 0.25f;
        if (onRoad < 0.5f && Vector3Length(car.vel) > 5.0f) offMud = std::min(0.45f, offMud + dt * 0.012f);
    }

    if (mode == Mode::Drift && screen == Screen::Race) UpdateDrift(dt);
    CarFeedback();
    if (screen == Screen::Race) {
        float rough = 0, sk = 0;
        for (auto& w : car.wh) { rough += (1.0f - w.road) * 0.25f; sk = std::max(sk, w.contact ? w.skid : 0.0f); }
        float sp = Sat(Vector3Length(car.vel) / 40.0f);
        haptics.Rumble(sp * (0.08f + 0.22f * rough) + car.scrape * 0.4f, sk * 0.35f + (car.limiter ? 0.15f : 0.0f), set.rumble && PadOk());
    }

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
        if (raceMode || mode == Mode::Drift) {
            int laps = raceMode ? Laps() : 2;
            int lap = (int)std::floor(std::max(progress, 0.0f) / L);
            if (lap > lapShown && lap < laps) {
                lapShown = lap;
                Message(lap == laps - 1 ? "FINAL LAP" : "LAP " + std::to_string(lap + 1), 2.0f);
                audio.Beep(880, 0.12f, 0.2f);
            }
        }
        while (!raceMode && mode != Mode::Drift && splitsPassed < 3 && progress >= L * (splitsPassed + 1) * 0.25f) {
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
        int onShortcut = world.ShortcutAt(car.pos);
        offTimer = lateral > 30.0f && onShortcut < 0 ? offTimer + dt : 0.0f;
        if (onShortcut >= 0 && onShortcut != lastShortcut) Message("SHORTCUT!", 1.4f);
        lastShortcut = onShortcut;
        bool backwards = Vector3DotProduct(car.vel, s.tan) < -3.0f && Vector3DotProduct(car.Fwd(), s.tan) < -0.2f;
        wrongWayTimer = backwards ? wrongWayTimer + dt : 0.0f;
        bool resetPressed = IsKeyPressed(KEY_R) || touchPressed(8) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_MIDDLE_LEFT));
        if (resetPressed || car.upsideTimer > 2.0f || offTimer > 8.0f || (aiDrive && Vector3Length(car.vel) < 1.0f && raceTime > 5 && ai.idx >= 0 && car.upsideTimer > 0.5f))
            RecoverCar(!raceMode);
    }

    ChaseCamera(dt);
    if (countdownPhase && countdown > 4.0f) {
        // stage flyover: a helicopter sweep back down the road to the grid
        float k = Sat((6.6f - countdown) / 2.6f);
        float e = k * k * (3.0f - 2.0f * k);
        float p = 420.0f * (1.0f - e) + 10.0f;
        Vector3 at = world.PointAt(p - 25.0f);
        Vector3 c = world.PointAt(p + 10.0f, 18.0f - 10.0f * e);
        c.y = std::max(c.y, world.Height(c.x, c.z)) + 26.0f - 14.0f * e;
        cam.position = c;
        cam.target = Vector3Add(at, {0, 1.0f, 0});
        cam.up = {0, 1, 0};
        cam.fovy = 55.0f;
        if (countdown - dt <= 4.0f) fade = 0.9f;
    }
    // big air
    if (!car.grounded) airNow += dt;
    else {
        if (airNow > 0.85f && screen == Screen::Race) {
            char b[32];
            std::snprintf(b, sizeof(b), "BIG AIR  %.1fs", airNow);
            Message(b, 1.5f);
        }
        airNow = 0;
    }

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

void Game::CarFeedback() {
    // impacts
    if (car.impact > 3.0f) {
        HitSound hs = HitSound::Thud;
        switch ((ObsKind)car.hitKind) {
            case ObsKind::Wood: hs = HitSound::Wood; break;
            case ObsKind::Hay: hs = HitSound::Hay; break;
            case ObsKind::Metal:
            case ObsKind::Car: hs = HitSound::Metal; break;
            default: break;
        }
        audio.Impact(car.impact, hs);
        shake = std::max(shake, Sat(car.impact / 20.0f) * 0.25f);
        Kick(0.25f * Sat(car.impact / 15.0f), -0.8f * Sat(car.impact / 15.0f));
        haptics.Pulse(Sat(car.impact / 14.0f), 0.25f, set.rumble && PadOk(), set.rumble && touchMode);
        if (car.impact > 6.0f) flash = std::max(flash, Sat(car.impact / 18.0f));
    }
    car.impact = 0;
    if (car.landing > 0) {
        // heavy landing: the suspension bottoms out, the camera dips
        float l = car.landing;
        if (l > 3.0f) {
            audio.Impact(l * 1.4f, HitSound::Landing);
            haptics.Pulse(Sat(l / 10.0f), 0.18f, set.rumble && PadOk(), set.rumble && touchMode);
            shake = std::max(shake, Sat(l / 14.0f) * 0.12f);
        }
        Kick(-0.12f * l, 0.0f);
        car.landing = 0;
    }
    if (car.shifts != lastShifts) {
        // gear change: the body squats and the view lurches a little
        Kick(-0.06f, car.gear > 1 ? -0.35f : 0.25f);
        lastShifts = car.shifts;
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
    if (raceMode && finishPos == 1) Fireworks(dt, car.pos);
    const int items = champ ? 3 : 4;
    if (Up()) { finishSel = (finishSel + items - 1) % items; MenuBeep(); }
    if (Down()) { finishSel = (finishSel + 1) % items; MenuBeep(); }
    float s = hud.Scale();
    int tap = TapIndex(items, 80 * s, GetScreenHeight() - 300 * s, 420 * s);
    if (tap >= 0) finishSel = tap;
    if (champ && (Confirm() || tap >= 0)) {
        ConfirmBeep();
        if (finishSel == 0) {
            ++champRound;
            champSel = 0;
            champUpgraded = false;
            fx.Clear();
            GoTo(champRound >= kChampRounds ? Screen::Podium : Screen::Championship);
            fireworkTimer = 0;
        } else if (finishSel == 1) {
            screen = Screen::Replay;
            replayTime = 0;
            replayTv = true;
            replayShot = 0;
            replayShotTimer = 0;
            tvAnchor = -1e9f;
            fx.Clear();
        } else {
            champ = false;
            GoTo(Screen::Title);
            menuSel = 0;
            tvAnchor = -1e9f;
        }
        return;
    }
    if (Confirm() || tap >= 0) {
        ConfirmBeep();
        if (finishSel == 0) StartRace();
        else if (finishSel == 1) {
            screen = Screen::Replay;
            replayTime = 0;
            replayTv = true;
            replayShot = 0;
            replayShotTimer = 0;
            tvAnchor = -1e9f;
            fx.Clear();
        } else if (finishSel == 2 && mode == Mode::Rally) {
            int n = (int)Stages().size();
            do stageIdx = (stageIdx + 1) % n; while (Stages()[stageIdx].kind != kRallyStage);
            StartRace();
        } else if (finishSel == 2 || fromFree) {
            EnterFreeRoam(true);
        } else {
            screen = Screen::Title;
            menuSel = 0;
            tvAnchor = -1e9f;
            mode = Mode::Rally;
        }
    }
}

void Game::UpdateReplay(float dt) {
    // director: slow motion through jumps and big hits
    {
        Frame now, before;
        if (SampleFrames(rec, replayTime, now) && SampleFrames(rec, replayTime - 0.12f, before)) {
            bool air = now.pos.y - world.Height(now.pos.x, now.pos.z) > 1.3f;
            bool crash = before.speed - now.speed > 4.0f;
            replayRate = Damp(replayRate, (air || crash) ? 0.33f : 1.0f, air || crash ? 10.0f : 3.0f, dt);
        }
    }
    float rdt = dt * replayRate;
    replayTime += rdt;
    Frame f;
    if (!SampleFrames(rec, replayTime, f)) { screen = Screen::Finish; return; }
    replaySpin += f.speed / car.wheelRadius * rdt;
    EmitFrameFx(f, rdt);
    float rs = hud.Scale();
    Rectangle exitBtn{GetScreenWidth() - 250 * rs, 30 * rs, 220 * rs, 64 * rs};
    Rectangle photoBtn{GetScreenWidth() - 250 * rs, 106 * rs, 220 * rs, 64 * rs};
    bool exitTap = Tapped(exitBtn);
    if (IsKeyPressed(KEY_F) || Tapped(photoBtn) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_FACE_LEFT))) {
        car.pos = f.pos;
        car.rot = f.rot;
        EnterPhoto(Screen::Replay);
        return;
    }
    if (IsKeyPressed(KEY_C) || IsKeyPressed(KEY_SPACE) || (!exitTap && IsMouseButtonPressed(MOUSE_BUTTON_LEFT)) ||
        (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_FACE_UP)))
        replayTv = !replayTv;
    if (replayTv) {
        // battle focus: frame the player together with a rival running close by
        Vector3 focus = f.pos;
        for (const Opponent& o : opps) {
            Frame of;
            if (o.rec.size() > 1 && SampleFrames(o.rec, replayTime, of) && std::fabs(of.progress - f.progress) < 18.0f) {
                focus = Vector3Lerp(f.pos, of.pos, 0.5f);
                break;
            }
        }
        replayShotTimer += dt;
        if (replayShotTimer > 6.0f) {
            replayShotTimer = 0;
            replayShot = (replayShot + 1) % 3;
            tvAnchor = -1e9f;
        }
        Vector3 fwd = FlatNorm(Vector3RotateByQuaternion({0, 0, 1}, f.rot));
        if (replayShot == 0) {
            TvCamera(focus, f.progress, dt);
        } else if (replayShot == 1) {
            // helicopter: high and behind, drifting
            Vector3 want = Vector3Add(Vector3Subtract(focus, Vector3Scale(fwd, 16.0f)), {std::sin(time * 0.3f) * 6.0f, 15.0f, 0});
            cam.position = replayShotTimer < 0.05f ? want : Vector3Lerp(cam.position, want, Sat(dt * 2.0f));
            cam.target = Vector3Add(focus, {0, 0.5f, 0});
            cam.up = {0, 1, 0};
            cam.fovy = 50;
        } else {
            // low tracking shot alongside
            Vector3 side{-fwd.z, 0, fwd.x};
            Vector3 want = Vector3Add(Vector3Add(focus, Vector3Scale(side, 5.5f)), Vector3Scale(fwd, 2.0f));
            want.y = std::max(want.y, world.Height(want.x, want.z) + 0.5f) + 0.3f;
            cam.position = replayShotTimer < 0.05f ? want : Vector3Lerp(cam.position, want, Sat(dt * 5.0f));
            cam.target = Vector3Add(focus, {0, 0.6f, 0});
            cam.up = {0, 1, 0};
            cam.fovy = 58;
        }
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
    ap.heli = heliReady ? Sat(1.0f - Vector3Distance(heliPos, cam.position) / 170.0f) : 0.0f;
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
// Graphics extras: car details, flying panels, lightning, TV helicopter, post settings
// =============================================================================
void Game::UpdateCarVis(const Car& c, int slot, float dt) {
    CarVis& v = vis[std::clamp(slot, 0, kOpponents)];
    float speed = Vector3Length(c.vel);
    bool now[kPartCount];
    LostParts(c, now);
    if (!v.init || dt <= 0) {
        v = CarVis();
        v.init = true;
        for (int i = 0; i < kPartCount; ++i) v.lost[i] = now[i];
        v.prevVel = c.vel;
        return;
    }
    // brake discs heat up under hard braking at speed and cool off slowly
    for (int i = 0; i < 4; ++i) {
        float load = c.brake * (i < 2 ? 1.0f : 0.75f) + (i >= 2 ? c.handbrake * 0.5f : 0.0f);
        float heat = load * Sat(speed / 30.0f) * 0.55f;
        v.brakeHeat[i] = Sat(v.brakeHeat[i] + heat * dt - v.brakeHeat[i] * 0.28f * dt);
    }
    float rpm01 = c.rpm / std::max(1000.0f, c.redline);
    v.exhaustGlow = Damp(v.exhaustGlow, 0.22f * c.throttle * rpm01 * rpm01, 1.5f, dt);
    // crew heads: pushed against the g-forces, sprung by the neck
    Vector3 acc = Vector3Scale(Vector3Subtract(c.vel, v.prevVel), 1.0f / dt);
    v.prevVel = c.vel;
    Vector3 la{-Vector3DotProduct(acc, c.Right()), Vector3DotProduct(acc, c.Up()) - 9.81f * c.Up().y, Vector3DotProduct(acc, c.Fwd())};
    Vector3 want{Clampf(-la.x * 0.0035f, -0.06f, 0.06f), Clampf(-la.y * 0.002f, -0.04f, 0.04f), Clampf(-la.z * 0.003f, -0.06f, 0.06f)};
    v.headV = Vector3Add(v.headV, Vector3Scale(Vector3Subtract(Vector3Scale(Vector3Subtract(want, v.head), 140.0f), Vector3Scale(v.headV, 15.0f)), dt));
    v.head = Vector3Add(v.head, Vector3Scale(v.headV, dt));
    v.head = {Clampf(v.head.x, -0.08f, 0.08f), Clampf(v.head.y, -0.05f, 0.05f), Clampf(v.head.z, -0.08f, 0.08f)};
    // panels torn off by heavy damage fly away
    const CarModel& m = slot == 0 ? model : oppModel[std::clamp(slot - 1, 0, kOpponents - 1)];
    Rng& r = FxRng();
    for (int p = 0; p < kPartCount; ++p) {
        if (now[p] && !v.lost[p]) {
            FlyingPart fp;
            fp.owner = slot;
            fp.part = p;
            fp.c = c.LocalToWorld(m.PartCenter(p));
            fp.q = c.rot;
            Vector3 out = Vector3Subtract(fp.c, c.pos);
            out.y = 0;
            out = Vector3Length(out) > 0.01f ? Vector3Normalize(out) : c.Fwd();
            fp.vel = Vector3Add(Vector3Scale(c.vel, 0.65f), Vector3Add(Vector3Scale(out, r.Range(2.0f, 4.5f)), {0, r.Range(2.5f, 5.0f), 0}));
            fp.angVel = {r.Range(-7, 7), r.Range(-5, 5), r.Range(-7, 7)};
            fp.look = MakeLook(c, slot == 0 ? Sat(std::max(progress, 0.0f) / 2200.0f) + offMud : 0.3f);
            for (bool& l : fp.look.lost) l = false;
            flying.push_back(fp);
            bool nearCam = Vector3Distance(c.pos, cam.position) < 70.0f;
            if (nearCam) audio.Impact(slot == 0 ? 12.0f : 7.0f, HitSound::Metal);
            // headlight and indicator glass shatters across the road
            int shards = p == kPartBumperF || p == kPartBumperR ? 22 : 10;
            for (int k = 0; k < shards; ++k) {
                Vector3 sp = Vector3Add(fp.c, {r.Range(-0.6f, 0.6f), r.Range(-0.1f, 0.2f), r.Range(-0.3f, 0.3f)});
                Vector3 sv = Vector3Add(Vector3Scale(c.vel, r.Range(0.4f, 0.8f)), {r.Range(-3, 3), r.Range(1.5f, 4.5f), r.Range(-3, 3)});
                Color sc = k % 3 == 0 ? Color{255, 170, 80, 255} : Color{200, 230, 255, 255};
                if (p == kPartBumperR && k % 2 == 0) sc = Color{255, 70, 60, 255};
                fx.Emit(PType::Debris, sp, sv, sc, 0.07f, 0.05f, 1.3f);
            }
        }
        v.lost[p] = now[p];
    }
    (void)speed;
}

void Game::UpdateFlyingParts(float dt) {
    if (dt <= 0) return;
    for (FlyingPart& p : flying) {
        p.age += dt;
        if (p.resting) continue;
        p.vel.y -= 9.81f * dt;
        p.c = Vector3Add(p.c, Vector3Scale(p.vel, dt));
        float w = Vector3Length(p.angVel);
        if (w > 1e-3f) p.q = QuaternionNormalize(QuaternionMultiply(QuaternionFromAxisAngle(Vector3Scale(p.angVel, 1.0f / w), w * dt), p.q));
        float g = world.Height(p.c.x, p.c.z) + 0.08f;
        if (p.c.y < g) {
            p.c.y = g;
            if (p.vel.y < -2.0f) {
                p.vel.y = -p.vel.y * 0.3f;
                p.vel.x *= 0.6f;
                p.vel.z *= 0.6f;
                p.angVel = Vector3Scale(p.angVel, 0.6f);
                if (Vector3Distance(p.c, cam.position) < 40.0f) audio.Impact(Clampf(-p.vel.y, 2, 6), HitSound::Metal);
            } else {
                p.vel.y = 0;
                float k = std::max(0.0f, 1.0f - 4.0f * dt);
                p.vel.x *= k;
                p.vel.z *= k;
                p.angVel = Vector3Scale(p.angVel, std::max(0.0f, 1.0f - 6.0f * dt));
                // settle flat on the ground
                Vector3 up = Vector3RotateByQuaternion({0, 1, 0}, p.q);
                Quaternion lie = QuaternionFromVector3ToVector3(up, up.y >= 0 ? Vector3{0, 1, 0} : Vector3{0, -1, 0});
                p.q = QuaternionNormalize(QuaternionSlerp(p.q, QuaternionMultiply(lie, p.q), Sat(dt * 3.0f)));
            }
            if (Vector3Length(p.vel) < 0.3f && Vector3Length(p.angVel) < 0.5f) p.resting = true;
        }
    }
    flying.erase(std::remove_if(flying.begin(), flying.end(), [](const FlyingPart& p) { return p.age > 90.0f; }), flying.end());
    while (flying.size() > 16) flying.erase(flying.begin());
}

float Game::BoltFlash() const {
    if (boltAge > 1.2f) return 0.0f;
    // the main stroke, then a couple of re-strikes down the same channel
    float f = std::exp(-boltAge * 8.0f);
    if (boltAge > 0.13f && boltAge < 0.19f) f = std::max(f, 0.75f);
    if (boltAge > 0.31f && boltAge < 0.36f) f = std::max(f, 0.5f);
    return f;
}

void Game::UpdateLightning(float dt) {
    if (loadedStage < 0 || world.theme->rain <= 0) {
        bolts.clear();
        rend.SetBolt(0.0f);
        return;
    }
    if (screen == Screen::Garage || screen == Screen::Championship) {
        rend.SetBolt(0.0f);
        return;
    }
    boltAge += dt;
    if (thunderDelay >= 0) {
        thunderDelay -= dt;
        if (thunderDelay < 0) audio.Thunder(thunderStr);
    }
    boltTimer -= dt;
    if (boltTimer <= 0) {
        Rng& r = FxRng();
        boltTimer = r.Range(6.0f, 16.0f);
        float dist = r.Range(250.0f, 640.0f);
        Vector3 view = FlatNorm(Vector3Subtract(cam.target, cam.position));
        float ang = std::atan2(view.x, view.z) + (r.Chance(0.75f) ? r.Range(-0.6f, 0.6f) : r.Range(-3.14f, 3.14f));
        Vector3 ground = Vector3Add(cam.position, {std::sin(ang) * dist, 0, std::cos(ang) * dist});
        ground.y = world.Height(ground.x, ground.z);
        Vector3 top = Vector3Add(ground, {r.Range(-60, 60), r.Range(240, 330), r.Range(-60, 60)});
        bolts.clear();
        std::vector<Vector3> main;
        const int segs = 18;
        for (int i = 0; i <= segs; ++i) {
            float t = (float)i / segs;
            Vector3 p = Vector3Lerp(top, ground, t);
            if (i > 0 && i < segs) p = Vector3Add(p, {r.Range(-14, 14), r.Range(-4, 4), r.Range(-14, 14)});
            main.push_back(p);
        }
        bolts.push_back(main);
        int branches = r.Int(2, 4);
        for (int b = 0; b < branches; ++b) {
            int from = r.Int(2, segs - 6);
            std::vector<Vector3> br{main[from]};
            Vector3 dir{r.Range(-1, 1), -r.Range(0.6f, 1.2f), r.Range(-1, 1)};
            Vector3 p = main[from];
            int n = r.Int(3, 6);
            for (int k = 0; k < n; ++k) {
                p = Vector3Add(p, Vector3Add(Vector3Scale(dir, r.Range(9, 16)), {r.Range(-5, 5), 0, r.Range(-5, 5)}));
                br.push_back(p);
            }
            bolts.push_back(br);
        }
        boltAge = 0;
        boltDist = dist;
        thunderDelay = dist / 340.0f;
        thunderStr = Sat(1.25f - dist / 700.0f);
    }
    rend.SetBolt(0.75f * BoltFlash() * Sat(1.35f - boltDist / 900.0f));
}

void Game::BuildHelicopter() {
    // a small TV camera helicopter: white with a red stripe, a nose camera ball
    MeshBuilder b, rot, tail;
    Color white = Rgb(228, 230, 234), red = Rgb(196, 36, 32), dark = Rgb(26, 28, 32), grey = Rgb(90, 94, 100);
    b.Taper(-0.7f, 0.75f, 0.85f, -1.6f, 1.7f, 0.7f, -1.2f, 1.0f, 0, white);
    b.Cone({0, 0.0f, 1.65f}, {0, -0.15f, 2.65f}, 0.75f, 12, white, white);
    b.Box({0, -0.15f, 1.6f}, {0.82f, 0.12f, 0.2f}, red);
    b.Box({0, 0.3f, 1.55f}, {0.72f, 0.32f, 0.5f}, dark);   // cockpit glazing
    b.Box({0.86f, 0.15f, 0.2f}, {0.02f, 0.3f, 0.5f}, dark);
    b.Box({-0.86f, 0.15f, 0.2f}, {0.02f, 0.3f, 0.5f}, dark);
    b.Cylinder({0, 0.1f, -1.5f}, {0, 0.45f, -6.2f}, 0.38f, 0.14f, 8, white, true, true);
    b.Box({0, 0.95f, -6.0f}, {0.05f, 0.6f, 0.35f}, red);       // fin
    b.Box({0, 0.45f, -5.6f}, {0.9f, 0.04f, 0.22f}, white);     // tailplane
    b.Box({0, 0.92f, 0.1f}, {0.35f, 0.2f, 0.6f}, grey);        // engine cowl
    b.Cylinder({0, 1.1f, 0.1f}, {0, 1.35f, 0.1f}, 0.09f, 0.09f, 8, dark, true, true);  // mast
    for (int s = -1; s <= 1; s += 2) {
        b.Cylinder({s * 0.75f, -1.25f, -1.3f}, {s * 0.75f, -1.25f, 1.6f}, 0.06f, 0.06f, 6, dark, true, true);  // skids
        b.Cylinder({s * 0.6f, -0.65f, 0.9f}, {s * 0.75f, -1.25f, 0.9f}, 0.04f, 0.04f, 6, dark, false, false);
        b.Cylinder({s * 0.6f, -0.65f, -0.8f}, {s * 0.75f, -1.25f, -0.8f}, 0.04f, 0.04f, 6, dark, false, false);
    }
    b.Cylinder({0, -0.75f, 2.0f}, {0, -1.05f, 2.0f}, 0.05f, 0.05f, 6, dark, false, false);
    b.Blob({0, -1.15f, 2.0f}, {0.24f, 0.24f, 0.24f}, 0.0f, FxRng(), grey);  // gyro camera ball
    for (int k = 0; k < 2; ++k) {
        float a = k * kPi * 0.5f;
        Matrix m = MatrixRotateY(a);
        rot.Box({0, 0, 0}, {0.13f, 0.025f, 4.6f}, dark, &m);
    }
    tail.Box({0, 0, 0}, {0.03f, 0.75f, 0.08f}, dark);
    heliBody = b.Build();
    heliRotor = rot.Build();
    heliTail = tail.Build();
    heliReady = true;
}

void Game::UpdateHelicopter(float dt) {
    bool live = loadedStage >= 0 && screen != Screen::Garage && screen != Screen::Championship && screen != Screen::Podium && mode != Mode::Free;
    if (mode == Mode::Free && dt > 0) heliPos.y = -1000.0f;
    if (!heliReady || !live || dt <= 0) return;
    rotorAng += dt * 31.0f;
    Vector3 target = car.pos;
    Vector3 fwd = Vector3Length(car.vel) > 2.0f ? FlatNorm(car.vel) : FlatNorm(car.Fwd());
    Vector3 side{-fwd.z, 0, fwd.x};
    // hang back and to one side of the leader, high enough to clear the trees
    Vector3 want = Vector3Add(Vector3Add(target, Vector3Scale(fwd, -22.0f)), Vector3Scale(side, 26.0f + 8.0f * std::sin(time * 0.13f)));
    want.y = std::max(target.y, world.Height(want.x, want.z)) + 42.0f + 6.0f * std::sin(time * 0.21f);
    if (heliPos.y < -500.0f || Vector3Distance(heliPos, want) > 300.0f) {
        heliPos = want;
        heliVel = Vector3Scale(car.vel, 0.8f);
    }
    Vector3 err = Vector3Subtract(want, heliPos);
    Vector3 accel = Vector3Subtract(Vector3Scale(err, 1.1f), Vector3Scale(Vector3Subtract(heliVel, car.vel), 1.6f));
    float al = Vector3Length(accel);
    if (al > 14.0f) accel = Vector3Scale(accel, 14.0f / al);
    heliVel = Vector3Add(heliVel, Vector3Scale(accel, dt));
    heliPos = Vector3Add(heliPos, Vector3Scale(heliVel, dt));
    heliPos.y = std::max(heliPos.y, world.Height(heliPos.x, heliPos.z) + 30.0f);
    Vector3 look = FlatNorm(Vector3Subtract(target, heliPos));
    heliYaw = DampAngle(heliYaw, std::atan2(look.x, look.z), 1.2f, dt);
}

void Game::DrawExtras(const CarPose& pose, bool replay) {
    (void)replay;
    bool shadow = rend.InShadowPass();
    for (const FlyingPart& p : flying) {
        if (Vector3DistanceSqr(p.c, cam.position) > 220.0f * 220.0f) continue;
        const CarModel& m = p.owner == 0 ? model : oppModel[std::clamp(p.owner - 1, 0, kOpponents - 1)];
        Vector3 pc = m.PartCenter(p.part);
        Matrix xf = MatrixMultiply(MatrixMultiply(MatrixTranslate(-pc.x, -pc.y, -pc.z), QuaternionToMatrix(p.q)), MatrixTranslate(p.c.x, p.c.y, p.c.z));
        m.DrawPart(rend, p.part, xf, &p.look);
    }
    if (heliReady && heliPos.y > -500.0f && !set.retro) {
        Vector3 v = heliVel;
        float cy = std::cos(heliYaw), sy = std::sin(heliYaw);
        float fwdV = v.x * sy + v.z * cy, sideV = v.x * cy - v.z * sy;
        Matrix tilt = MatrixMultiply(MatrixRotateX(Clampf(fwdV * 0.012f, -0.25f, 0.25f)), MatrixRotateZ(Clampf(-sideV * 0.012f, -0.25f, 0.25f)));
        Matrix body = MatrixMultiply(MatrixMultiply(tilt, MatrixRotateY(heliYaw)), MatrixTranslate(heliPos.x, heliPos.y, heliPos.z));
        if (Vector3DistanceSqr(heliPos, cam.position) < 600.0f * 600.0f) {
            rend.Draw(heliBody, MatKind::Prop, body);
            rend.Draw(heliRotor, MatKind::Rubber, MatrixMultiply(MatrixMultiply(MatrixRotateY(rotorAng), MatrixTranslate(0, 1.38f, 0.1f)), body));
            rend.Draw(heliTail, MatKind::Rubber, MatrixMultiply(MatrixMultiply(MatrixRotateX(rotorAng * 1.7f), MatrixTranslate(0.12f, 0.75f, -6.25f)), body));
        }
        // at night the crew lights the leader with a searchlight
        if (!shadow && rend.Headlights()) {
            Vector3 from = Vector3Transform({0, -1.15f, 2.0f}, body);
            Vector3 to{pose.xf.m12, pose.xf.m13, pose.xf.m14};
            Vector3 d = Vector3Subtract(to, from);
            float len = Vector3Length(d);
            if (len > 5.0f) rend.DrawBeam(from, Vector3Scale(d, 1.0f / len), len * 1.05f, 4.5f, 0.1f, Color{220, 230, 255, 255});
        }
    }
    if (!shadow && !bolts.empty()) {
        float f = BoltFlash();
        for (size_t i = 0; i < bolts.size(); ++i) rend.DrawBolt(bolts[i], i == 0 ? 1.4f : 0.6f, f * (i == 0 ? 1.0f : 0.7f));
    }
}

void Game::SetupPost() {
    PostParams& pp = rend.pp;
    pp = PostParams();
    Screen view = screen == Screen::Photo ? photoReturn : screen;
    bool racing = view == Screen::Race || view == Screen::Countdown || view == Screen::Pause;
    Vector3 cpos = car.pos;
    if (screen == Screen::Garage) cpos = Vector3Add(kGaragePos, {0, 0.64f, 0});
    // on foot the walker is what the camera follows: keep them sharp (no motion smear, no temporal ghosting)
    bool walking = mode == Mode::Free && frOnFoot && (screen == Screen::FreeRoam || screen == Screen::Pause);
    Vector3 followed = walking ? Vector3Add(fr.pos, {0, 0.6f, 0}) : car.pos;
    pp.trackPos = walking ? followed : Vector3Add(cpos, {0, 0.3f, 0});
    pp.trackRadius = screen == Screen::Garage ? 0.0f : (walking ? 1.3f : 2.9f);
    {
        // the followed car's own motion this frame, turn included: its cabin and crew stay put relative to it
        Vector3 delta = Vector3Subtract(followed, prevTrackPos);
        Matrix curXf = walking ? MatrixTranslate(followed.x, followed.y, followed.z) : car.Transform();
        if (Vector3Length(delta) > 6.0f || walking != prevTrackWalking) pp.trackPrev = MatrixIdentity();  // a reset, a teleport or getting in/out
        else if (walking) pp.trackPrev = MatrixTranslate(-delta.x, -delta.y, -delta.z);
        else pp.trackPrev = MatrixMultiply(MatrixInvert(curXf), prevTrackXf);
        prevTrackXf = curXf;
        prevTrackWalking = walking;
        prevTrackPos = followed;
    }
    float camToCar = Vector3Distance(cam.position, cpos);
    const Theme* th = loadedStage >= 0 ? world.theme : nullptr;
    switch (screen) {
        case Screen::Race:
        case Screen::Countdown:
            pp.motionBlur = set.camMode >= 2 ? 0.12f : 0.18f;
            break;
        case Screen::Replay:
            pp.motionBlur = 0.55f;
            pp.dofFocus = camToCar;
            pp.dofAperture = 0.35f;
            break;
        case Screen::Finish:
            pp.motionBlur = 0.4f;
            pp.dofFocus = camToCar;
            pp.dofAperture = 0.25f;
            break;
        case Screen::Garage:
            pp.dofFocus = camToCar;
            pp.dofAperture = opts.screen == "portrait" ? 0.0f : 0.55f;
            break;
        case Screen::Podium:
            pp.motionBlur = 0.3f;
            pp.dofFocus = Vector3Distance(cam.position, cam.target);
            pp.dofAperture = 0.4f;
            break;
        case Screen::Title:
        case Screen::StageSelect:
        case Screen::Options:
        case Screen::Championship:
            pp.motionBlur = 0.35f;
            break;
        case Screen::Photo:
            pp.dofFocus = photoFocus;
            pp.dofAperture = photoAperture;
            pp.exposure = photoExposure;
            pp.filter = photoFilter;
            pp.trackRadius = 0;
            break;
        default:
            break;
    }
    bool studio = screen == Screen::Garage;
    if (th && !studio) {
        if (th->desert) pp.haze = 1.0f;
        if (racing || view == Screen::Replay || view == Screen::Finish) {
            pp.lensDirt = lensDirtAmt * (set.camMode == 3 && racing ? 0.5f : 1.0f);
            if (screen == Screen::Photo) pp.lensDirt *= 0.5f;
        }
    }
    // shimmer of hot exhaust behind the car in the chase cameras
    if ((screen == Screen::Race || screen == Screen::Countdown) && set.camMode <= 1 && model.ExhaustCount() > 0) {
        Vector3 tip = car.LocalToWorld(model.ExhaustLocal(0));
        tip = Vector3Add(tip, Vector3Scale(car.Fwd(), -0.35f));
        Vector3 toTip = Vector3Subtract(tip, cam.position);
        Vector3 fwd = Vector3Normalize(Vector3Subtract(cam.target, cam.position));
        if (Vector3DotProduct(toTip, fwd) > 0.5f) {
            int W = GetScreenWidth(), H = GetScreenHeight();
            Vector2 sp = GetWorldToScreenEx(tip, cam, W, H);
            float r = Clampf(0.35f / std::max(1.0f, Vector3Length(toTip)), 0.01f, 0.08f);
            pp.exhaust = {sp.x / W, 1.0f - sp.y / H, r, Sat(0.35f + car.throttle) * Sat(1.2f - Vector3Length(car.vel) / 40.0f)};
        }
    }
    if (set.retro) {
        pp.motionBlur = 0;
        pp.dofAperture = 0;
        pp.haze = 0;
        pp.exhaust = {0, 0, 0, 0};
        pp.lensDirt = 0;
    }
}

// =============================================================================
// Photo mode: a free camera with focus, exposure, filters and time of day
// =============================================================================
namespace {
const char* kFilterNames[6] = {"NONE", "MONO", "SEPIA", "VIVID", "COLD", "FADED"};
const int kPhotoRows = 9;
}

void Game::EnterPhoto(Screen from) {
    photoReturn = from;
    screen = Screen::Photo;
    photoPos = cam.position;
    Vector3 carC = car.pos;
    if (Vector3Distance(photoPos, carC) < 3.2f) {
        // from the cockpit or bonnet: step outside for a three-quarter view
        Vector3 f = FlatNorm(car.Fwd());
        Vector3 side{-f.z, 0, f.x};
        photoPos = Vector3Add(Vector3Add(carC, Vector3Scale(f, 4.5f)), Vector3Scale(side, 3.5f));
        photoPos.y = std::max(photoPos.y, world.Height(photoPos.x, photoPos.z)) + 1.2f;
        cam.target = Vector3Add(carC, {0, 0.5f, 0});
    }
    Vector3 d = Vector3Normalize(Vector3Subtract(cam.target, photoPos));
    photoYaw = std::atan2(d.x, d.z);
    photoPitch = std::asin(Clampf(d.y, -1.0f, 1.0f));
    photoFov = Clampf(cam.fovy, 20.0f, 90.0f);
    photoFocus = Clampf(Vector3Distance(photoPos, carC), 1.0f, 300.0f);
    photoAperture = 0.3f;
    photoExposure = 1.0f;
    photoFilter = 0;
    photoTod = set.tod;
    photoSel = 0;
    photoHideUi = false;
    photoShot = false;
    photoMsgT = 0;
    MenuBeep();
}

void Game::UpdatePhoto(float dt) {
    float s = hud.Scale();
    float W = (float)GetScreenWidth();
    bool shift = IsKeyDown(KEY_LEFT_SHIFT) || IsKeyDown(KEY_RIGHT_SHIFT);
    float mv = (shift ? 16.0f : 5.0f) * dt;
    Vector3 flatF{std::sin(photoYaw), 0, std::cos(photoYaw)};
    Vector3 right{-flatF.z, 0, flatF.x};
    if (photoMsgT > 0) photoMsgT -= dt;

    auto applyTod = [&]() {
        if (loadedStage < 0) return;
        photoTheme = ThemeAtTime(GetTheme(Stages()[loadedStage].theme), photoTod);
        ApplyStageLighting(photoTheme);
    };
    auto exitPhoto = [&]() {
        if (photoTod != set.tod) ApplyStageLighting(*world.theme);
        screen = photoReturn;
        MenuBeep();
    };
    auto adjust = [&](int row, int dir) {
        switch (row) {
            case 0: photoFocus = Clampf(photoFocus * (dir > 0 ? 1.15f : 1.0f / 1.15f), 0.5f, 400.0f); break;
            case 1: photoAperture = Clampf(photoAperture + dir * 0.1f, 0.0f, 1.0f); break;
            case 2: photoExposure = Clampf(photoExposure * std::pow(2.0f, dir / 3.0f), 0.25f, 4.0f); break;
            case 3: photoFilter = (photoFilter + dir + 6) % 6; break;
            case 4: photoTod = (photoTod + dir + 3) % 3; applyTod(); break;
            case 5: photoFov = Clampf(photoFov + dir * 5.0f, 15.0f, 95.0f); break;
            case 6: photoShot = true; break;
            case 7: photoHideUi = !photoHideUi; break;
            case 8: exitPhoto(); break;
        }
    };

    // panel rows: tap the arrows or the row
    Rectangle panel{W - 560 * s, 130 * s, 500 * s, kPhotoRows * 54 * s + 20 * s};
    bool overPanel = !photoHideUi && CheckCollisionPointRec(GetMousePosition(), panel);
    if (!photoHideUi && IsMouseButtonPressed(MOUSE_BUTTON_LEFT) && overPanel) {
        Vector2 m = GetMousePosition();
        int row = (int)((m.y - panel.y - 10 * s) / (54 * s));
        if (row >= 0 && row < kPhotoRows) {
            photoSel = row;
            if (row >= 6) adjust(row, 1);
            else adjust(row, m.x < panel.x + panel.width * 0.62f ? -1 : 1);
            MenuBeep();
        }
    } else if (photoHideUi && IsMouseButtonPressed(MOUSE_BUTTON_LEFT) && touchMode) {
        photoHideUi = false;  // a tap brings the panel back on touch screens
    }

    // keyboard
    if (IsKeyPressed(KEY_ESCAPE) || IsKeyPressed(KEY_BACKSPACE) || IsKeyPressed(KEY_BACK) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_FACE_RIGHT))) {
        exitPhoto();
        return;
    }
    if (IsKeyDown(KEY_W)) photoPos = Vector3Add(photoPos, Vector3Scale(flatF, mv));
    if (IsKeyDown(KEY_S)) photoPos = Vector3Add(photoPos, Vector3Scale(flatF, -mv));
    if (IsKeyDown(KEY_D)) photoPos = Vector3Add(photoPos, Vector3Scale(right, mv));
    if (IsKeyDown(KEY_A)) photoPos = Vector3Add(photoPos, Vector3Scale(right, -mv));
    if (IsKeyDown(KEY_E)) photoPos.y += mv;
    if (IsKeyDown(KEY_Q)) photoPos.y -= mv;
    if (IsKeyDown(KEY_LEFT)) photoYaw += dt * 1.2f;
    if (IsKeyDown(KEY_RIGHT)) photoYaw -= dt * 1.2f;
    if (IsKeyDown(KEY_UP)) photoPitch += dt * 0.9f;
    if (IsKeyDown(KEY_DOWN)) photoPitch -= dt * 0.9f;
    if (IsKeyDown(KEY_Z)) photoFocus = Clampf(photoFocus * (1.0f - dt * 1.2f), 0.5f, 400.0f);
    if (IsKeyDown(KEY_X)) photoFocus = Clampf(photoFocus * (1.0f + dt * 1.2f), 0.5f, 400.0f);
    if (IsKeyDown(KEY_C)) photoAperture = Clampf(photoAperture - dt * 0.6f, 0.0f, 1.0f);
    if (IsKeyDown(KEY_V)) photoAperture = Clampf(photoAperture + dt * 0.6f, 0.0f, 1.0f);
    if (IsKeyDown(KEY_LEFT_BRACKET)) photoExposure = Clampf(photoExposure * std::exp(-dt * 0.9f), 0.25f, 4.0f);
    if (IsKeyDown(KEY_RIGHT_BRACKET)) photoExposure = Clampf(photoExposure * std::exp(dt * 0.9f), 0.25f, 4.0f);
    if (IsKeyPressed(KEY_F)) photoFocus = Clampf(Vector3Distance(photoPos, car.pos), 0.5f, 400.0f);
    if (IsKeyPressed(KEY_TAB)) adjust(3, 1);
    if (IsKeyPressed(KEY_T)) adjust(4, 1);
    if (IsKeyPressed(KEY_H)) photoHideUi = !photoHideUi;
    if (IsKeyPressed(KEY_P) || IsKeyPressed(KEY_ENTER) || IsKeyPressed(KEY_KP_ENTER)) photoShot = true;
    float wheel = GetMouseWheelMove();
    if (wheel != 0) photoFov = Clampf(photoFov - wheel * 3.0f, 15.0f, 95.0f);

    // mouse / touch drag: look around (touch: the left half of the screen moves the camera instead)
    static Vector2 dragLast{};
    static bool dragging = false, dragMove = false;
    if (IsMouseButtonPressed(MOUSE_BUTTON_LEFT) && !overPanel) {
        dragging = true;
        dragMove = touchMode && GetMousePosition().x < W * 0.5f;
        dragLast = GetMousePosition();
    }
    if (!IsMouseButtonDown(MOUSE_BUTTON_LEFT)) dragging = false;
    if (dragging) {
        Vector2 m = GetMousePosition();
        Vector2 d{m.x - dragLast.x, m.y - dragLast.y};
        dragLast = m;
        if (dragMove) {
            photoPos = Vector3Add(photoPos, Vector3Scale(flatF, -d.y * 0.02f / s));
            photoPos = Vector3Add(photoPos, Vector3Scale(right, d.x * 0.02f / s));
        } else {
            photoYaw -= d.x * 0.004f / s;
            photoPitch -= d.y * 0.004f / s;
        }
    }

    // gamepad: sticks fly, triggers rise and sink, d-pad works the panel
    if (PadOk()) {
        auto dz = [](float v) { return std::fabs(v) < 0.15f ? 0.0f : v; };
        float lx = dz(GetGamepadAxisMovement(0, GAMEPAD_AXIS_LEFT_X)), ly = dz(GetGamepadAxisMovement(0, GAMEPAD_AXIS_LEFT_Y));
        float rx = dz(GetGamepadAxisMovement(0, GAMEPAD_AXIS_RIGHT_X)), ry = dz(GetGamepadAxisMovement(0, GAMEPAD_AXIS_RIGHT_Y));
        float lt = (GetGamepadAxisMovement(0, GAMEPAD_AXIS_LEFT_TRIGGER) + 1.0f) * 0.5f;
        float rt = (GetGamepadAxisMovement(0, GAMEPAD_AXIS_RIGHT_TRIGGER) + 1.0f) * 0.5f;
        photoPos = Vector3Add(photoPos, Vector3Scale(flatF, -ly * mv));
        photoPos = Vector3Add(photoPos, Vector3Scale(right, lx * mv));
        photoPos.y += (rt - lt) * mv;
        photoYaw -= rx * dt * 1.6f;
        photoPitch -= ry * dt * 1.2f;
        if (IsGamepadButtonPressed(0, GAMEPAD_BUTTON_LEFT_FACE_UP)) photoSel = (photoSel + kPhotoRows - 1) % kPhotoRows;
        if (IsGamepadButtonPressed(0, GAMEPAD_BUTTON_LEFT_FACE_DOWN)) photoSel = (photoSel + 1) % kPhotoRows;
        if (IsGamepadButtonPressed(0, GAMEPAD_BUTTON_LEFT_FACE_LEFT)) adjust(photoSel, -1);
        if (IsGamepadButtonPressed(0, GAMEPAD_BUTTON_LEFT_FACE_RIGHT)) adjust(photoSel, 1);
        if (IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_FACE_DOWN)) adjust(photoSel, 1);
        if (IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_FACE_UP)) photoHideUi = !photoHideUi;
        if (IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_FACE_LEFT)) photoShot = true;
    }
    if (screen != Screen::Photo) return;

    // keep the camera near the action and above ground
    photoPitch = Clampf(photoPitch, -1.45f, 1.45f);
    Vector3 off = Vector3Subtract(photoPos, car.pos);
    float od = Vector3Length(off);
    if (od > 60.0f) photoPos = Vector3Add(car.pos, Vector3Scale(off, 60.0f / od));
    photoPos.y = std::max(photoPos.y, world.Height(photoPos.x, photoPos.z) + 0.25f);
    Vector3 dir{std::sin(photoYaw) * std::cos(photoPitch), std::sin(photoPitch), std::cos(photoYaw) * std::cos(photoPitch)};
    cam.position = photoPos;
    cam.target = Vector3Add(photoPos, dir);
    cam.up = {0, 1, 0};
    cam.fovy = photoFov;
    cam.projection = CAMERA_PERSPECTIVE;
}

void Game::DrawPhoto() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    if (photoMsgT > 0) {
        float a = Sat(photoMsgT);
        Rectangle r{W * 0.5f - 330 * s, H - 150 * s, 660 * s, 60 * s};
        hud.Panel(r, Color{10, 12, 16, (unsigned char)(200 * a)}, 0.3f);
        hud.Text(photoMsg, W * 0.5f, r.y + 15 * s, 24, WithAlpha(WHITE, a), Align::Center, false);
    }
    if (photoHideUi) return;
    hud.Text("PHOTO MODE", 60 * s, 50 * s, 48, WHITE);
    // rule-of-thirds guide
    Color guide{255, 255, 255, 40};
    for (int k = 1; k < 3; ++k) {
        DrawLineEx({W * k / 3.0f, 0}, {W * k / 3.0f, H}, 1.5f, guide);
        DrawLineEx({0, H * k / 3.0f}, {W, H * k / 3.0f}, 1.5f, guide);
    }
    Rectangle panel{W - 560 * s, 130 * s, 500 * s, kPhotoRows * 54 * s + 20 * s};
    hud.Panel(panel, Color{10, 12, 16, 200}, 0.06f);
    char v[64];
    for (int row = 0; row < kPhotoRows; ++row) {
        Rectangle r{panel.x + 10 * s, panel.y + 10 * s + row * 54 * s, panel.width - 20 * s, 48 * s};
        bool on = row == photoSel;
        if (on) hud.Panel(r, Color{255, 180, 40, 235}, 0.2f);
        Color tc = on ? Color{20, 20, 24, 255} : Color{235, 235, 235, 255};
        const char* label = "";
        v[0] = 0;
        switch (row) {
            case 0: label = "FOCUS"; std::snprintf(v, sizeof(v), "%.1f M", photoFocus); break;
            case 1:
                label = "APERTURE";
                if (photoAperture < 0.01f) std::snprintf(v, sizeof(v), "PINHOLE");
                else std::snprintf(v, sizeof(v), "F/%.1f", 16.0f - photoAperture * 14.6f);
                break;
            case 2: label = "EXPOSURE"; std::snprintf(v, sizeof(v), "%+.1f EV", std::log2(photoExposure)); break;
            case 3: label = "FILTER"; std::snprintf(v, sizeof(v), "%s", kFilterNames[photoFilter]); break;
            case 4: label = "TIME OF DAY"; std::snprintf(v, sizeof(v), "%s", TimeOfDayName(photoTod)); break;
            case 5: label = "FIELD OF VIEW"; std::snprintf(v, sizeof(v), "%d", (int)photoFov); break;
            case 6: label = "TAKE PHOTO"; break;
            case 7: label = "HIDE INTERFACE"; break;
            case 8: label = "EXIT PHOTO MODE"; break;
        }
        hud.Text(label, r.x + 18 * s, r.y + 12 * s, 22, tc, Align::Left, false);
        if (row < 6) {
            hud.Text(std::string("<  ") + v + "  >", r.x + r.width - 18 * s, r.y + 12 * s, 22, tc, Align::Right, false);
        }
    }
    const char* help = touchMode ? "DRAG LEFT SIDE  move     DRAG RIGHT SIDE  look     TAP < >  adjust"
                                 : "WASD/QE move   ARROWS/MOUSE look   WHEEL zoom   Z/X focus   F focus car   C/V aperture   [ ] exposure   TAB filter   T time   H hide   P photo   ESC back";
    hud.Text(help, W * 0.5f, H - 46 * s, 17, Color{230, 230, 230, 210}, Align::Center);
}

// =============================================================================
// Rendering
// =============================================================================
void Game::RenderScene() {
    if (screen == Screen::Garage) { RenderGarage(); return; }
    // photo mode shows the frozen moment it was opened from
    Screen view = screen == Screen::Photo ? photoReturn : screen;
    bool replay = view == Screen::Replay;
    Frame rf{};
    if (replay) SampleFrames(rec, replayTime, rf);
    CarPose pose = replay ? PoseFromFrame(rf, replaySpin) : PoseFromCar(car);
    float dirt = world.Tarmac() ? 0.0f : Sat((replay ? rf.progress : std::max(progress, 0.0f)) / 2200.0f);
    bool inFree = mode == Mode::Free && (view == Screen::FreeRoam || view == Screen::Kiosk || view == Screen::Pause);
    bool showPlayer = !inFree || frCarOut;
    bool showWalker = inFree && frOnFoot;

    bool ghostVisible = false;
    Frame gf{};
    if (!raceMode && set.ghost && (view == Screen::Race || view == Screen::Countdown) && ghost.size() > 1) {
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
                op = PoseFromCar(opps[i].car, (int)i + 1);
            }
            Vector3 p{op.xf.m12, op.xf.m13, op.xf.m14};
            if (Vector3DistanceSqr(p, cam.position) > 320.0f * 320.0f) continue;
            oppDraws.push_back({(int)i, op});
        }
    }
    if (rend.UseShadowMap()) {
        rend.BeginShadowPass(focus);
        rend.DrawWorld(world, focus);
        if (crowd.GetMesh().vertexCount > 0) { rend.SetMaterialTags(true); rend.Draw(crowd.GetMesh(), MatKind::Prop, MatrixIdentity()); rend.SetMaterialTags(false); }
        if (StreetLoaded()) {
            fr.DrawGarage(rend, true);
            DrawBayCars(true);
            if (showWalker) fr.DrawWalker(rend);
            if (inFree) traffic.Draw(rend, focus, 70.0f);
        }
        if (showPlayer) model.Draw(rend, pose);
        if (view == Screen::Podium) DrawPodiumScene();
        for (const OppDraw& od : oppDraws)
            if (Vector3Distance({od.pose.xf.m12, od.pose.xf.m13, od.pose.xf.m14}, focus) < 60.0f) oppModel[od.i].Draw(rend, od.pose);
        DrawExtras(pose, replay);
        rend.EndShadowPass();
        if (rend.WantFarShadows()) {
            rend.BeginShadowPass(focus, 1);
            rend.DrawWorld(world, focus);
            if (StreetLoaded()) fr.DrawGarage(rend, true);
            rend.EndShadowPass();
        }
    }
    if (rend.Headlights() && !showPlayer) rend.SetHeadlights({0, -1000, 0}, {0, -1, 0}, 0.0f);
    if (rend.Headlights() && showPlayer) {
        Vector3 cp{pose.xf.m12, pose.xf.m13, pose.xf.m14};
        Vector3 f{pose.xf.m8, pose.xf.m9, pose.xf.m10}, u{pose.xf.m4, pose.xf.m5, pose.xf.m6};
        Vector3 lp = Vector3Add(Vector3Add(cp, Vector3Scale(f, 2.1f)), Vector3Scale(u, 0.05f));
        Vector3 ld = Vector3Normalize(Vector3Subtract(f, Vector3Scale(u, 0.07f)));
        rend.SetHeadlights(lp, ld, 1.0f);
    }
    // the nearest rivals' headlights light the road too
    {
        Vector3 rp[4] = {}, rd[4] = {};
        float ron[4] = {};
        int n = 0;
        if (rend.Headlights() && !rend.retro) {
            std::vector<std::pair<float, int>> near;
            for (size_t k = 0; k < oppDraws.size(); ++k) {
                Vector3 p{oppDraws[k].pose.xf.m12, oppDraws[k].pose.xf.m13, oppDraws[k].pose.xf.m14};
                near.push_back({Vector3DistanceSqr(p, cam.position), (int)k});
            }
            std::sort(near.begin(), near.end());
            for (const auto& nk : near) {
                if (n >= 4) break;
                const OppDraw& od = oppDraws[nk.second];
                const Matrix& x = od.pose.xf;
                Vector3 cp{x.m12, x.m13, x.m14}, f{x.m8, x.m9, x.m10}, u{x.m4, x.m5, x.m6};
                rp[n] = Vector3Add(Vector3Add(cp, Vector3Scale(f, 2.1f)), Vector3Scale(u, 0.05f));
                rd[n] = Vector3Normalize(Vector3Subtract(f, Vector3Scale(u, 0.07f)));
                ron[n] = opps[od.i].car.zoneDamage[0] > 0.6f ? 0.15f : 1.0f;
                ++n;
            }
        }
        rend.SetRivalLights(rp, rd, ron, 4);
    }
    {
        // tail and brake lights glow red on the road behind the cars after dark, brighter while braking
        auto tailLights = [&](const CarPose& p, float brake) {
            if (!rend.Headlights()) return;  // daylight drowns it
            float k = 0.35f + brake * 0.5f;
            rend.AddDynamicLight(Vector3Transform({0.0f, 0.15f, -2.35f}, p.xf), {1.0f, 0.08f, 0.05f}, k * k, {-p.xf.m8, -p.xf.m9, -p.xf.m10});
        };
        if (showPlayer) tailLights(pose, pose.brake);
        for (const OppDraw& od : oppDraws) tailLights(od.pose, od.pose.brake);
        rend.SetLocalLights(world.lights, cam.position);
    }
    {
        // reflection probe around the player's car: the land, buildings, spectators and rivals (not the car itself)
        Vector3 pc = showPlayer ? Vector3{pose.xf.m12, pose.xf.m13 + 0.9f, pose.xf.m14} : Vector3Add(cam.position, {0, 0.5f, 0});
        rend.UpdateProbe(pc, time, [&]() {
            rend.DrawWorld(world, focus);
            if (crowd.GetMesh().vertexCount > 0) { rend.SetMaterialTags(true); rend.Draw(crowd.GetMesh(), MatKind::Prop, MatrixIdentity()); rend.SetMaterialTags(false); }
            if (StreetLoaded()) fr.DrawGarage(rend, false);
            for (const OppDraw& od : oppDraws)
                if (Vector3DistanceSqr({od.pose.xf.m12, od.pose.xf.m13, od.pose.xf.m14}, pc) < 70.0f * 70.0f) oppModel[od.i].Draw(rend, od.pose);
        });
    }
    rend.BeginScenePass(cam, time);
    rend.DrawWorld(world, focus);
    if (crowd.GetMesh().vertexCount > 0) { rend.SetMaterialTags(true); rend.Draw(crowd.GetMesh(), MatKind::Prop, MatrixIdentity()); rend.SetMaterialTags(false); }
    if (rend.retro && rend.shadowsEnabled) {
        rend.DrawBlobShadow(world, pose.xf);
        for (const OppDraw& od : oppDraws) rend.DrawBlobShadow(world, od.pose.xf);
        if (ghostVisible) rend.DrawBlobShadow(world, PoseFromFrame(gf, 0).xf, 0.4f);
    }
    bool cockpit = !replay && screen != Screen::Photo && set.camMode == 3 && (screen == Screen::Race || screen == Screen::Countdown || screen == Screen::Pause);
    CarLook look = MakeLook(car, world.Tarmac() ? 0.0f : dirt + offMud, 0);
    if (StreetLoaded()) {
        fr.DrawGarage(rend, false);
        DrawBayCars(false);
        if (showWalker) fr.DrawWalker(rend);
        if (inFree) traffic.Draw(rend, cam.position, 320.0f);
    }
    if (view == Screen::Podium) DrawPodiumScene();
    if (inFree) cockpit = !frOnFoot && set.camMode == 3 && view == Screen::FreeRoam;
    if (showPlayer) model.Draw(rend, pose, WHITE, &look, cockpit);
    for (const OppDraw& od : oppDraws) {
        CarLook ol = MakeLook(opps[od.i].car, Sat(opps[od.i].progress / 2200.0f), od.i + 1);
        oppModel[od.i].Draw(rend, od.pose, WHITE, &ol);
    }
    fx.DrawSkids(cam.position);
    if (ghostVisible) model.Draw(rend, PoseFromFrame(gf, raceTime * 30.0f), Color{150, 200, 255, 80});
    DrawExtras(pose, replay);
    // headlight beams: light hanging in the damp night air
    if (rend.Headlights() && !rend.retro) {
        const Theme& th = *world.theme;
        float base = th.rain > 0 ? 0.5f : th.dusk ? 0.25f : 0.35f;
        auto beams = [&](const CarPose& p, float frontDamage, float k) {
            float ok = frontDamage > 0.6f ? 0.12f : 1.0f - frontDamage * 0.4f;
            Vector3 f{p.xf.m8, p.xf.m9, p.xf.m10}, u{p.xf.m4, p.xf.m5, p.xf.m6};
            Vector3 d = Vector3Normalize(Vector3Subtract(f, Vector3Scale(u, 0.06f)));
            for (int side = -1; side <= 1; side += 2) {
                Vector3 hp = Vector3Transform(CarModel::HeadlightLocal(side), p.xf);
                rend.DrawBeam(hp, d, 26.0f, 3.2f, base * ok * k);
            }
        };
        bool inside = cockpit || (!replay && set.camMode == 2 && (view == Screen::Race || view == Screen::Countdown || view == Screen::Pause));
        if (showPlayer) beams(pose, car.zoneDamage[0], inside ? 0.4f : 1.0f);
        for (const OppDraw& od : oppDraws)
            if (Vector3DistanceSqr({od.pose.xf.m12, od.pose.xf.m13, od.pose.xf.m14}, cam.position) < 180.0f * 180.0f)
                beams(od.pose, opps[od.i].car.zoneDamage[0], 1.0f);
    }
    if (inFree) fr.DrawMarkers(time, cam.position);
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
    {
        // raindrops collect on the lens; inside the car the windscreen wiper keeps clearing them
        float rainAmt = loadedStage >= 0 ? world.theme->rain : 0.0f;
        bool inCar = racing || screen == Screen::Pause;
        bool cockpit = inCar && set.camMode == 3;
        float drops = rainAmt <= 0 ? 0.0f : (cockpit ? 1.0f : (inCar && set.camMode == 2) ? 0.8f : 0.35f);
        // the airflow drives the water: still drops at a standstill, running streams at speed
        float air = inCar ? Sat((speed - 4.0f) / 30.0f) : 0.0f;
        float drift = inCar ? Clampf(-car.angVel.y * 0.6f + Vector3DotProduct(car.vel, car.Right()) * 0.08f, -1.0f, 1.0f) : 0.0f;
        rend.SetWeatherClearance(cockpit ? 1.7f : 0.0f);
        rend.SetLens(set.retro ? 0.0f : Sat(drops * (0.5f + rainAmt)), cockpit && rainAmt > 0,
                     {air, drift, (inCar && set.camMode >= 2) ? 1.0f : 0.0f});
    }
    SetupPost();
    rend.Present(blur, screen == Screen::Photo ? 0.0f : flash, desat, time);
    if (screen == Screen::Photo && photoShot) {
        // capture the clean frame before any interface is drawn on top
        photoShot = false;
        rlDrawRenderBatchActive();
        char name[64];
        do {
            std::snprintf(name, sizeof(name), "dustline_photo_%03d.png", ++photoCount);
        } while (FileExists(name) && photoCount < 999);
#if defined(__EMSCRIPTEN__)
        {
            // the page cannot write files: hand the PNG to the browser as a download
            Image img = LoadImageFromScreen();
            int size = 0;
            unsigned char* png = ExportImageToMemory(img, ".png", &size);
            UnloadImage(img);
            if (png && size > 0) {
                EM_ASM({
                    var blob = new Blob([HEAPU8.slice($0, $0 + $1)], {type: 'image/png'});
                    var a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = UTF8ToString($2);
                    document.body.appendChild(a);
                    a.click();
                    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
                }, png, size, name);
            }
            if (png) MemFree(png);
        }
#else
        TakeScreenshot(name);
#endif
#if defined(__EMSCRIPTEN__)
        photoMsg = std::string("PHOTO DOWNLOADED  -  ") + name;
#else
        photoMsg = std::string("PHOTO SAVED  -  ") + name;
#endif
        photoMsgT = 2.5f;
        audio.Beep(1500, 0.03f, 0.25f);
        flash = 0.0f;
    }

    switch (screen) {
        case Screen::Title: DrawTitle(); break;
        case Screen::StageSelect: DrawStageSelect(); break;
        case Screen::Options: DrawOptions(); break;
        case Screen::Countdown: DrawHud(); DrawCountdown(); DrawTouchControls(); break;
        case Screen::Race: DrawHud(); DrawTouchControls(); break;
        case Screen::Pause: DrawHud(); DrawPause(); break;
        case Screen::Finish: DrawFinish(); break;
        case Screen::Garage: DrawGarage(); break;
        case Screen::Championship: DrawChampionship(); break;
        case Screen::Podium: DrawPodium(); break;
        case Screen::Photo: DrawPhoto(); break;
        case Screen::RallyMenu: DrawRallyMenu(); break;
        case Screen::FreeRoam: DrawFreeRoam(); DrawTouchControls(); break;
        case Screen::Kiosk: DrawKiosk(); break;
        case Screen::Replay: {
            float s = hud.Scale();
            float a = 0.5f + 0.5f * std::sin(time * 3.0f);
            DrawCircle((int)(60 * s), (int)(60 * s), 12 * s, WithAlpha(Color{230, 30, 30, 255}, a));
            hud.Text(replayRate < 0.6f ? "REPLAY  -  SLOW MOTION" : "REPLAY", 84 * s, 44 * s, 30, WHITE);
            Frame f;
            if (SampleFrames(rec, replayTime, f)) {
                hud.Text(Hud::FormatTime(f.t), 84 * s, 82 * s, 24, Color{220, 220, 220, 255});
                char b[32];
                std::snprintf(b, sizeof(b), "%d %s", (int)MphOr(f.speed * 3.6f), SpeedUnit());
                hud.Text(b, GetScreenWidth() - 40 * s, GetScreenHeight() - 70 * s, 34, WHITE, Align::Right);
            }
            hud.Text(touchMode ? "TAP  switch camera" : "C / SPACE  switch camera     F  photo mode     ENTER / ESC  exit", GetScreenWidth() * 0.5f,
                     GetScreenHeight() - 50 * s, 18, Color{220, 220, 220, 200}, Align::Center);
            Rectangle exitBtn{GetScreenWidth() - 250 * s, 30 * s, 220 * s, 64 * s};
            hud.Panel(exitBtn, Color{10, 12, 16, 190}, 0.25f);
            hud.Text("EXIT REPLAY", exitBtn.x + exitBtn.width * 0.5f, exitBtn.y + 18 * s, 26, WHITE, Align::Center, false);
            Rectangle photoBtn{GetScreenWidth() - 250 * s, 106 * s, 220 * s, 64 * s};
            hud.Panel(photoBtn, Color{10, 12, 16, 190}, 0.25f);
            hud.Text("PHOTO MODE", photoBtn.x + photoBtn.width * 0.5f, photoBtn.y + 18 * s, 26, WHITE, Align::Center, false);
            break;
        }
    }

    if (fade > 0.01f) DrawRectangle(0, 0, GetScreenWidth(), GetScreenHeight(), Color{0, 0, 0, (unsigned char)(255 * Sat(fade))});
    if (opts.autotest > 0 && (opts.screen == "photo" || opts.screen == "replay")) {
        // test captures: a replay frame with motion blur and depth of field, or photo mode with a filter
        if (screen == Screen::Race && autotestClock > (std::getenv("DL_TESTAT") ? std::atof(std::getenv("DL_TESTAT")) : 10.0f) && testPhase == 0) {
            testPhase = 1;
            if (opts.screen == "replay") {
                screen = Screen::Replay;
                replayTime = std::max(0.0f, rec.back().t - 6.0f);
                replayTv = true;
                replayShot = 2;
                replayShotTimer = 0;
                tvAnchor = -1e9f;
            } else {
                screen = Screen::Pause;
                EnterPhoto(Screen::Pause);
                Vector3 f = FlatNorm(car.Fwd());
                Vector3 side{-f.z, 0, f.x};
                photoPos = Vector3Add(Vector3Add(car.pos, Vector3Scale(f, 5.0f)), Vector3Scale(side, 3.0f));
                photoPos.y = world.Height(photoPos.x, photoPos.z) + 0.9f;
                Vector3 d = Vector3Normalize(Vector3Subtract(Vector3Add(car.pos, {0, 0.3f, 0}), photoPos));
                photoYaw = std::atan2(d.x, d.z);
                photoPitch = std::asin(d.y);
                photoFocus = Vector3Distance(photoPos, car.pos);
                photoAperture = 0.7f;
                photoFilter = opts.tod >= 0 ? 0 : 3;
                photoFov = 45;
            }
        } else if (testPhase > 0 && (screen == Screen::Replay || screen == Screen::Photo) && ++testPhase == 50) {
            rlDrawRenderBatchActive();
            Image img = LoadImageFromScreen();
            ExportImage(img, (opts.shots + "_" + opts.screen + ".png").c_str());
            UnloadImage(img);
            if (std::getenv("DL_DEBUG")) rend.DumpScene((opts.shots + "_raw.png").c_str());
            std::printf("[autotest] wrote %s_%s.png fps=%d\n", opts.shots.c_str(), opts.screen.c_str(), GetFPS());
            quit = true;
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
            if (std::getenv("DL_DEBUG")) { rend.DumpScene((std::string(path) + "_raw.png").c_str()); printf("adapted lum %s = %.4f\n", path, rend.DebugAdaptedLum()); }
            std::printf("[autotest] wrote %s (t=%.1f progress=%.0f speed=%.0f km/h fps=%d crowd=%d people=%d)\n", path, raceTime, progress,
                        car.SpeedKmh(), GetFPS(), crowd.GetMesh().vertexCount, (int)world.people.size());
            std::fflush(stdout);
            ++shotIndex;
        }
    }
    EndDrawing();
}

void Game::DrawHud() {
    HudData d;
    d.speedKmh = MphOr(car.SpeedKmh());
    d.unit = SpeedUnit();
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
    float gt = raceMode || mode == Mode::Drift ? -1.0f : GhostTimeAtProgress(progress);
    d.hasDelta = gt >= 0 && progress > 20.0f && screen != Screen::Countdown;
    if (raceMode && oppsActive) {
        d.race = true;
        d.laps = Laps();
        d.lap = std::clamp((int)std::floor(std::max(progress, 0.0f) / world.TrackLength()) + 1, 1, Laps());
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
    d.showNotes = set.notes && mode == Mode::Rally;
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
    if (d.noteCount > 0 && cands[0].n != lastNote && set.notes && mode == Mode::Rally && screen == Screen::Race) {
        lastNote = cands[0].n;
        audio.Beep(cands[0].n->severity <= 2 && !cands[0].n->crest ? 620 : 900, 0.05f, 0.12f);
    }
    const TrackSample& s = world.Sample(lastIdx);
    d.wrongWay = wrongWayTimer > 1.2f;
    d.offStage = !d.wrongWay && world.ShortcutAt(car.pos) < 0 && std::fabs(Vector3DotProduct(Vector3Subtract(car.pos, s.pos), s.right)) > 25.0f;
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
    // name tags over nearby rivals, with their racing style
    if (raceMode && oppsActive && screen == Screen::Race && raceTime > 1.5f) {
        float sc = hud.Scale();
        Vector3 cf = Vector3Normalize(Vector3Subtract(cam.target, cam.position));
        int nl = (int)Liveries().size();
        // nearest first, so a pack shows the closest names
        std::vector<int> ord;
        for (size_t i = 0; i < opps.size(); ++i) ord.push_back((int)i);
        std::sort(ord.begin(), ord.end(), [&](int a, int b) {
            return Vector3DistanceSqr(opps[a].car.pos, cam.position) < Vector3DistanceSqr(opps[b].car.pos, cam.position);
        });
        std::vector<Vector2> tagSpots;
        for (int i : ord) {
            const Opponent& o = opps[i];
            Vector3 p = Vector3Add(o.car.pos, {0, 1.9f, 0});
            Vector3 rel = Vector3Subtract(p, cam.position);
            float dist = Vector3Length(rel);
            if (dist < 4.0f || dist > 55.0f || Vector3DotProduct(rel, cf) < 0.5f * dist) continue;
            Vector2 sp = GetWorldToScreen(p, cam);
            bool overlap = false;
            for (const Vector2& q : tagSpots)
                if (std::fabs(q.x - sp.x) < 170 * sc && std::fabs(q.y - sp.y) < 44 * sc) overlap = true;
            if (overlap) continue;
            tagSpots.push_back(sp);
            float a = Sat((55.0f - dist) / 15.0f) * Sat((dist - 4.0f) / 4.0f);
            float size = Clampf(30.0f - dist * 0.18f, 16.0f, 28.0f);
            Color lc = Liveries()[(set.livery + 1 + i) % nl].body;
            float w = hud.Measure(o.name, size);
            DrawRectangle((int)(sp.x - w * 0.5f - 12 * sc), (int)(sp.y - 4 * sc), (int)(5 * sc), (int)(size * sc * 1.05f), WithAlpha(lc, a));
            hud.Text(o.name, sp.x, sp.y - 6 * sc, size, WithAlpha(WHITE, a), Align::Center);
            static const Color kPc[4] = {{180, 200, 220, 255}, {255, 110, 80, 255}, {120, 190, 255, 255}, {250, 210, 70, 255}};
            hud.Text(kPersonality[o.personality & 3], sp.x, sp.y + size * 0.9f * sc, size * 0.6f, WithAlpha(kPc[o.personality & 3], a * 0.9f), Align::Center);
        }
    }
    if (mode == Mode::Drift && (screen == Screen::Race || screen == Screen::Countdown)) {
        // drift scoring: banked total, the live combo with its multiplier, and the current angle
        float sc = hud.Scale();
        float W = (float)GetScreenWidth();
        float cx = W * 0.5f, y = 24 * sc;
        hud.Panel(Rectangle{cx - 200 * sc, y, 400 * sc, 70 * sc}, Color{10, 12, 16, 170}, 0.25f);
        char b[64];
        std::snprintf(b, sizeof(b), "%d", (int)driftScore);
        float pulse = driftFlash > 0 ? driftFlash : 0.0f;
        Color tc = {(unsigned char)(255), (unsigned char)(255 - 60 * pulse), (unsigned char)(255 - 200 * pulse), 255};
        hud.Text("DRIFT SCORE", cx, y + 8 * sc, 16, Color{180, 190, 210, 255}, Align::Center, false);
        hud.Text(b, cx, y + 26 * sc, 38 + 8 * pulse, tc, Align::Center, false);
        if (driftActive && driftCombo >= 1.0f) {
            std::snprintf(b, sizeof(b), "+%d", (int)driftCombo);
            hud.Text(b, cx, y + 104 * sc, 44, Color{255, 200, 60, 255}, Align::Center);
            std::snprintf(b, sizeof(b), "x%d", driftMult);
            Color mc = driftMult >= 4 ? Color{255, 90, 70, 255} : (driftMult >= 2 ? Color{255, 170, 60, 255} : Color{220, 220, 220, 255});
            hud.Text(b, cx, y + 156 * sc, 30, mc, Align::Center);
            // combo chain timer: drains while the car is straight
            float keep = Sat(1.0f - driftChainT / 1.3f);
            DrawRectangle((int)(cx - 90 * sc), (int)(y + 194 * sc), (int)(180 * sc), (int)(5 * sc), Color{0, 0, 0, 140});
            DrawRectangle((int)(cx - 90 * sc), (int)(y + 194 * sc), (int)(180 * sc * keep), (int)(5 * sc), Color{255, 200, 60, 230});
        }
        std::snprintf(b, sizeof(b), "%d DEG", (int)driftAngle);
        hud.Text(driftAngle > 12.0f ? b : "", cx + 170 * sc, y + 30 * sc, 22, Color{150, 220, 255, 255}, Align::Right, false);
    }
}

void Game::DrawCountdown() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    int lit = (int)std::ceil(countdown - 1.0f);
    float cx = W * 0.5f, cy = H * 0.34f;
    if (countdown > 4.0f) {
        // flyover: just the stage card
        const StageDef& d = Stages()[stageIdx];
        float a = Sat((6.6f - countdown) * 2.0f);
        hud.Text(d.name, W * 0.5f, H * 0.70f, 64, WithAlpha(WHITE, a), Align::Center);
        char b[64];
        std::snprintf(b, sizeof(b), "%s  -  %.2f KM%s", d.region, world.TrackLength() / 1000.0f, champ ? "  -  CHAMPIONSHIP" : "");
        hud.Text(b, W * 0.5f, H * 0.70f + 76 * s, 26, WithAlpha(WHITE, a), Align::Center);
        hud.Text(touchMode ? "TAP TO SKIP" : "ENTER / GAS to skip", W * 0.5f, H - 60 * s, 18, Color{220, 220, 220, 160}, Align::Center);
        return;
    }
    {
        // launch meter: keep the revs in the green band when the lights go out
        Rectangle bar{cx - 180 * s, cy + 186 * s, 360 * s, 16 * s};
        float lo = car.idleRpm, hi = 5000.0f;
        auto X = [&](float r) { return bar.x + bar.width * Sat((r - lo) / (hi - lo)); };
        DrawRectangleRec(bar, Color{20, 20, 24, 200});
        DrawRectangle((int)X(2900), (int)bar.y, (int)(X(4450) - X(2900)), (int)bar.height, Color{60, 200, 90, 220});
        DrawRectangle((int)X(4450), (int)bar.y, (int)(bar.x + bar.width - X(4450)), (int)bar.height, Color{220, 60, 40, 200});
        float m = X(car.rpm);
        DrawRectangle((int)(m - 3 * s), (int)(bar.y - 6 * s), (int)(6 * s), (int)(bar.height + 12 * s), WHITE);
        hud.Text("LAUNCH", bar.x, bar.y - 30 * s, 20, Color{230, 230, 230, 220});
    }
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
    hud.Text(b, cx, cy + 118 * s, 22, WHITE, Align::Center);
    if (best[stageIdx] > 0) hud.Text("BEST  " + Hud::FormatTime(best[stageIdx]), cx, cy + 150 * s, 22, Color{200, 220, 255, 255}, Align::Center);
}

// "QUICK RACE" -> "Quick race"; names with digits or short codes (V8, RS, MPH) keep their capitals
static std::string Sentence(const std::string& in) {
    std::string out;
    size_t i = 0;
    bool first = true, named = false;
    while (i < in.size()) {
        if (!std::isalpha((unsigned char)in[i])) { out += in[i++]; continue; }
        size_t j = i;
        while (j < in.size() && std::isalnum((unsigned char)in[j])) ++j;
        std::string w = in.substr(i, j - i);
        bool code = w == "RS" || w == "V8" || w == "MPH" || w == "KM" || w == "CR" || w == "EVO" || w == "FWD" || w == "RWD" || w == "WD";
        bool maker = w == "VARGA" || w == "KESTREL" || w == "STAMPEDE";  // car names keep a capital on each word
        if (!code)
            for (size_t k = first || maker || named ? 1 : 0; k < w.size(); ++k) w[k] = (char)std::tolower((unsigned char)w[k]);
        out += w;
        first = false;
        named = maker;
        i = j;
    }
    return out;
}

void Game::DrawMenuList(const std::vector<std::string>& items, int sel, float x, float y, float w) {
    float s = hud.Scale();
    for (size_t i = 0; i < items.size(); ++i) {
        Rectangle r{x, y + i * menuRow * s, w, (menuRow - 10) * s};
        bool on = (int)i == sel;
        // "LABEL      VALUE" rows show the value at the right-hand end
        std::string label = items[i], value;
        size_t gap = label.find("  ");
        if (gap != std::string::npos) {
            size_t v = label.find_first_not_of(' ', gap);
            if (v != std::string::npos) value = label.substr(v);
            label = label.substr(0, gap);
        }
        bool caps = label.find_first_of("abcdefghijklmnopqrstuvwxyz") == std::string::npos;
        if (caps && !set.retro) label = Sentence(label);
        if (value.find_first_of("abcdefghijklmnopqrstuvwxyz") == std::string::npos && !set.retro) value = Sentence(value);
        if (set.retro) {
            hud.Panel(r, on ? Color{255, 180, 40, 235} : Color{10, 12, 16, 170}, 0.2f);
            Color tc = on ? Color{20, 20, 24, 255} : Color{235, 235, 235, 255};
            hud.Text(label, r.x + 24 * s, r.y + (menuRow - 38) * s, 28, tc, Align::Left, false);
            if (!value.empty()) hud.Text(value, r.x + r.width - 20 * s, r.y + (menuRow - 38) * s, 24, tc, Align::Right, false);
            continue;
        }
        if (on) {
            // the selected row is a leaning bar; from the left-hand column it runs in from the edge of the screen
            float x0 = x < 100 * s ? -30 * s : x;
            hud.Slab(Rectangle{x0, r.y - 3 * s, r.x + r.width - x0, r.height + 6 * s}, Hud::kSignal);
        }
        float size = value.empty() ? (on ? 38.0f : 33.0f) : (on ? 32.0f : 30.0f);
        if (menuRow < 50) size -= 2;
        size = std::max(size, 30.0f);
        float ty = r.y + r.height * 0.5f - size * 0.5f * s;
        hud.Text(label, r.x + 20 * s, ty, size, on ? WHITE : Color{232, 233, 229, 255}, Align::Left, !on);
        if (!value.empty()) hud.Text(value, r.x + r.width - 24 * s, r.y + r.height * 0.5f - 13 * s, 26, WHITE, Align::Right, !on);
    }
}

static void DrawLogo(const Hud& hud, float x, float y) {
    float s = hud.Scale();
    hud.Text("DUSTLINE", x, y, 138, WHITE);
    hud.Text(hud.Retro() ? "RALLY CHAMPIONSHIP" : "Rally Championship", x + 8 * s, y + 140 * s, 28, WHITE);
}

void Game::DrawTitle() {
    float s = hud.Scale();
    float H = (float)GetScreenHeight();
    DrawRectangleGradientH(0, 0, (int)(900 * s), (int)H, Color{8, 11, 13, 235}, Color{8, 11, 13, 0});
    DrawRectangleGradientV(0, (int)(H - 260 * s), GetScreenWidth(), (int)(260 * s), Color{8, 11, 13, 0}, Color{8, 11, 13, 190});
    DrawLogo(hud, 76 * s, 62 * s);
    DrawMenuList({"FREE ROAM", "RALLY", "STREET RACE", "TRACK RACE", "DRIFT", "GARAGE", "OPTIONS", "QUIT"}, menuSel, 80 * s, 280 * s, 420 * s);
    static const char* kHints[8] = {"Walk round your garage, pick a car and drive the city",
                                    "Gravel stages: quick race, championship, time trial",
                                    "Five rivals, two laps through the city streets",
                                    "Three laps of the circuit against five rivals",
                                    "Go sideways in the drift park: chain drifts for points",
                                    "Choose and buy cars, change their paint",
                                    "Sound, controls and display", "See you on the next stage"};
    hud.Text(kHints[std::clamp(menuSel, 0, 7)], 96 * s, 770 * s, 25, WHITE);
    char cl[96];
    std::snprintf(cl, sizeof(cl), "%d credits", credits);
    hud.Text(cl, GetScreenWidth() - 64 * s, 48 * s, 32, WHITE, Align::Right);
    hud.Text(kCars[set.curCar].name, GetScreenWidth() - 64 * s, H - 190 * s, 56, WHITE, Align::Right);
    hud.Text(std::string("Your car, ") + Liveries()[set.livery % Liveries().size()].name, GetScreenWidth() - 64 * s, H - 122 * s, 25, WHITE, Align::Right);
    hud.Text(touchMode ? "Tap to select" : "Arrows to move, Enter to select, or use a gamepad", 96 * s, H - 60 * s, 18,
             Color{200, 200, 200, 180});
    if (Updater::ThisBuild() > 0) {
        std::string status;
        Updater::CheckState cs = updater.Checking();
        if (cs == Updater::CheckState::Checking) status = "  -  CHECKING...";
        else if (cs == Updater::CheckState::Failed) status = "  -  CHECK FAILED: " + updater.CheckError();
        else if (updater.Available()) status = "  -  BUILD " + std::to_string(updater.LatestBuild()) + " AVAILABLE";
        else if (updater.LatestBuild() > 0) status = "  -  UP TO DATE";
        hud.Text("BUILD " + std::to_string(Updater::ThisBuild()) + status, GetScreenWidth() - 40 * s, H - 60 * s, 18,
                 cs == Updater::CheckState::Failed ? Color{255, 140, 120, 220} : Color{200, 200, 200, 170}, Align::Right);
    }
    if (Updater::Supported()) {
        Rectangle cb = CheckButton();
        bool busy = updater.Checking() == Updater::CheckState::Checking;
        hud.Panel(cb, busy ? Color{60, 60, 70, 200} : Color{30, 34, 44, 215}, 0.25f);
        std::string label = busy ? "CHECKING..." : "CHECK FOR UPDATES";
        hud.Text(label, cb.x + cb.width * 0.5f, cb.y + 20 * s, 24, Color{235, 235, 240, 255}, Align::Center, false);
    }
    if (updater.Available()) {
        // a newer release is out: one tap downloads and installs it without leaving the game
        Rectangle r = UpdateButton();
        Updater::Install st = updater.State();
        std::string build = std::to_string(updater.LatestBuild());
        std::string title = "UPDATE AVAILABLE", line = (touchMode ? "TAP TO UPDATE TO BUILD " : "PRESS U TO UPDATE TO BUILD ") + build;
        Color bg{255, 75, 38, 245};
        float pulse = 0.85f + 0.15f * std::sin(time * 4.0f);
        if (st == Updater::Install::Downloading) {
            int pct = (int)(updater.Progress() * 100.0f + 0.5f);
            title = "DOWNLOADING  " + std::to_string(std::clamp(pct, 0, 100)) + "%";
            line = "BUILD " + build + "  -  KEEP THE GAME OPEN";
            pulse = 1.0f;
        } else if (st == Updater::Install::Installing) {
            title = "INSTALLING";
            line = "TAP  UPDATE  ON THE ANDROID PROMPT";
            bg = Color{120, 220, 120, 235};
        } else if (st == Updater::Install::Failed) {
            title = "UPDATE FAILED";
            std::string e = updater.Error();
            if (e.size() > 34) e = e.substr(0, 33) + "...";
            line = (e.empty() ? std::string("") : e + "  -  ") + (touchMode ? "TAP TO RETRY" : "PRESS U TO RETRY");
            bg = Color{240, 90, 70, 235};
        } else if (st == Updater::Install::NeedsPermission) {
            title = "ALLOW UPDATES";
            line = "TURN ON  ALLOW FROM THIS SOURCE,  THEN TAP HERE";
            bg = Color{120, 180, 255, 235};
        }
        hud.Panel(r, Color{(unsigned char)(bg.r * pulse), bg.g, bg.b, bg.a}, 0.2f);
        hud.Text(title, r.x + r.width * 0.5f, r.y + 14 * s, 32, Color{20, 20, 24, 255}, Align::Center, false);
        hud.Text(line, r.x + r.width * 0.5f, r.y + 62 * s, line.size() > 34 ? 16 : 20, Color{20, 20, 24, 255}, Align::Center, false);
        if (st == Updater::Install::Downloading) {
            Rectangle bar{r.x + 16 * s, r.y + r.height - 14 * s, r.width - 32 * s, 6 * s};
            DrawRectangleRec(bar, Color{20, 20, 24, 120});
            DrawRectangleRec(Rectangle{bar.x, bar.y, bar.width * std::clamp(updater.Progress(), 0.0f, 1.0f), bar.height}, Color{20, 20, 24, 255});
        }
    }
}

void Game::DrawStageSelect() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    // a dark leaning column for the list; the stage itself shows in the rest of the screen
    if (set.retro) DrawRectangle(0, 0, (int)W, (int)H, Color{0, 0, 0, 140});
    else {
        Color col{14, 17, 19, 242};
        Vector2 a{0, 0}, b{0, H}, c{560 * s, H}, d{690 * s, 0};
        DrawTriangle(a, b, d, col);
        DrawTriangle(d, b, c, col);
        DrawRectangleGradientV(0, (int)(H - 560 * s), (int)W, (int)(560 * s), Color{8, 11, 13, 0}, Color{8, 11, 13, 225});
    }
    hud.Text(set.retro ? "STAGE SELECT" : "Choose a stage", 76 * s, 56 * s, 72, WHITE);
    std::vector<std::string> names;
    std::vector<int> ids;
    for (int i = 0; i < (int)Stages().size(); ++i)
        if (Stages()[i].kind == kRallyStage) { names.push_back(Stages()[i].name); ids.push_back(i); }
    int sel = std::clamp(stageSel, 0, (int)ids.size() - 1);
    DrawMenuList(names, sel, 80 * s, 160 * s, 440 * s);
    const StageDef& def = Stages()[ids[sel]];
    int bestIdx = ids[sel];
    const Theme& th = GetTheme(def.theme);
    float x = 640 * s;
    Rectangle modeBtn{620 * s, 440 * s, 480 * s, 56 * s};
    if (set.retro) hud.Panel(modeBtn, Color{40, 44, 52, 220}, 0.3f);
    else hud.Slab(modeBtn, Color{14, 17, 19, 225});
    hud.Text(raceMode ? "<   Quick race, 5 rivals   >" : "<   Time trial   >", modeBtn.x + modeBtn.width * 0.5f, modeBtn.y + 14 * s, 27, WHITE, Align::Center, false);
    hud.Text(def.name, x, 540 * s, 96, WHITE);
    std::string what = th.snowyTrees ? "Packed snow and ice, falling snow"
                       : (th.desert ? "Hard packed sand and gravel"
                                    : (th.rain > 0 ? "Wet gravel in heavy rain" : (th.glare <= 0 ? "Loose gravel at night" : "Loose forest gravel")));
    hud.Text(std::string(def.region) + ". " + what, x + 4 * s, 652 * s, 27, WHITE);
    char b[96];
    std::snprintf(b, sizeof(b), "%.0f%%", th.roadGrip * 100.0f);
    hud.Text(best[bestIdx] > 0 ? Hud::FormatTime(best[bestIdx]) : std::string("No time yet"), x, 716 * s, 56, WHITE);
    hud.Text("your best", x + 4 * s, 780 * s, 24, WHITE);
    float x2 = x + std::max(hud.Measure(best[bestIdx] > 0 ? Hud::FormatTime(best[bestIdx]) : std::string("No time yet"), 56), 120 * s) + 70 * s;
    hud.Text(b, x2, 716 * s, 56, WHITE);
    hud.Text("surface grip", x2 + 4 * s, 780 * s, 24, WHITE);
    hud.Text(touchMode ? "Tap the stage again to start" : "Enter to start, left and right for the mode, Esc to go back", x + 4 * s, 850 * s, 24, Color{214, 217, 214, 255});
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
        std::string("GRAPHICS QUALITY  ") + (set.quality == 0 ? "LOW" : set.quality == 1 ? "MEDIUM" : set.quality == 2 ? "HIGH" : "ULTRA"),
        std::string(touchMode ? "VIBRATION         " : "RUMBLE            ") + (set.rumble ? "ON" : "OFF"),
        std::string("TIME OF DAY       ") + TimeOfDayName(set.tod),
        std::string("SPEED UNITS       ") + (set.mph ? "MPH" : "KM/H"),
        "BACK"};
    menuRow = 46.0f;
    DrawMenuList(items, optSel, 80 * s, 140 * s, 620 * s);
    float y = 140 * s + items.size() * menuRow * s + 20 * s;
    menuRow = 58.0f;
    hud.Text(touchMode ? "TAP AN OPTION TO CHANGE IT" : "LEFT / RIGHT to change", 80 * s, y, 20, Color{200, 200, 200, 200});
    // controls card
    Rectangle c{760 * s, 160 * s, 520 * s, 450 * s};
    hud.Panel(c, Color{10, 12, 16, 200}, 0.06f);
    hud.Text("CONTROLS", c.x + 30 * s, c.y + 24 * s, 30, WHITE);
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
    if (mode == Mode::Free) {
        DrawMenuList({"RESUME", "PHOTO MODE", "BACK TO GARAGE", "QUIT TO MENU"}, pauseSel, W * 0.5f - 220 * s, H * 0.42f, 440 * s);
        return;
    }
    DrawMenuList({"RESUME", "PHOTO MODE", mode == Mode::Drift ? "RESTART DRIFT" : (raceMode ? "RESTART RACE" : "RESTART STAGE"), "QUIT TO MENU"}, pauseSel,
                 W * 0.5f - 220 * s, H * 0.42f, 440 * s);
}

void Game::UpdatePause() {
    const int items = 4;
    if (Up()) { pauseSel = (pauseSel + items - 1) % items; MenuBeep(); }
    if (Down()) { pauseSel = (pauseSel + 1) % items; MenuBeep(); }
    bool resume = IsKeyPressed(KEY_P) || IsKeyPressed(KEY_ESCAPE) || IsKeyPressed(KEY_BACK) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_MIDDLE_RIGHT));
    float s = hud.Scale();
    int tap = TapIndex(items, GetScreenWidth() * 0.5f - 220 * s, GetScreenHeight() * 0.42f, 440 * s);
    if (tap >= 0) pauseSel = tap;
    if (Confirm() || tap >= 0) {
        ConfirmBeep();
        if (pauseSel == 0) resume = true;
        else if (pauseSel == 1) { EnterPhoto(Screen::Pause); return; }
        else if (pauseSel == 2) {
            if (mode == Mode::Free) EnterFreeRoam(false);
            else StartRace();
            return;
        } else {
            if (mode == Mode::Free) {
                // put the car back on the road for the title screen's attract laps
                Vector3 p = world.PointAt(world.Sample(lastIdx).dist);
                p.y = world.Height(p.x, p.z) + 0.8f;
                car.Reset(p, world.TangentAt(world.Sample(lastIdx).dist));
                progress = world.Sample(lastIdx).dist;
                frCarOut = false;
                frBay = -1;
            }
            screen = Screen::Title;
            menuSel = 0;
            tvAnchor = -1e9f;
            mode = Mode::Rally;
            fromFree = false;
            return;
        }
    }
    if (resume) screen = mode == Mode::Free ? Screen::FreeRoam : (raceTime > 0 ? Screen::Race : Screen::Countdown);
}

void Game::DrawFinish() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    DrawRectangleGradientH(0, 0, (int)(760 * s), (int)H, Color{0, 0, 0, 210}, Color{0, 0, 0, 0});
    const StageDef& def = Stages()[stageIdx];
    if (lastReward > 0) {
        char rb[64];
        std::snprintf(rb, sizeof(rb), "+%d CR    BALANCE  %d CR", lastReward, credits);
        hud.Text(rb, W - 40 * s, 40 * s, 30, Color{120, 230, 140, 255}, Align::Right);
    }
    if (mode == Mode::Drift) {
        hud.Text("DRIFT COMPLETE", 80 * s, 70 * s, 64, WHITE);
        hud.Text(def.name, 80 * s, 146 * s, 30, WHITE);
        char b[64];
        std::snprintf(b, sizeof(b), "%d", (int)driftScore);
        hud.Text(b, 80 * s, 196 * s, 96, Color{255, 150, 40, 255});
        hud.Text("POINTS", 84 * s, 300 * s, 26, Color{220, 220, 220, 255});
        if (newRecord) {
            float a = 0.65f + 0.35f * std::sin(time * 6.0f);
            hud.Text("NEW BEST SCORE!", 84 * s, 350 * s, 36, WithAlpha(Color{90, 230, 110, 255}, a));
        } else {
            std::snprintf(b, sizeof(b), "BEST  %d", (int)best[stageIdx]);
            hud.Text(b, 84 * s, 350 * s, 30, Color{200, 220, 255, 255});
        }
        hud.Text("TIME  " + Hud::FormatTime(finalTime), 84 * s, 400 * s, 26, Color{220, 220, 220, 255});
        DrawMenuList({"RETRY", "WATCH REPLAY", "FREE ROAM", "MAIN MENU"}, finishSel, 80 * s, H - 300 * s, 420 * s);
        return;
    }
    if (raceMode) {
        static const char* kOrd[] = {"1ST", "2ND", "3RD", "4TH", "5TH", "6TH", "7TH", "8TH"};
        hud.Text(mode == Mode::Rally ? "RACE FINISHED" : (mode == Mode::Track ? "TRACK RACE FINISHED" : "STREET RACE FINISHED"), 80 * s, 70 * s, 64, WHITE);
        hud.Text(def.name, 80 * s, 146 * s, 30, WHITE);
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
        if (champ) {
            char b[64];
            std::snprintf(b, sizeof(b), "CHAMPIONSHIP ROUND %d / %d   +%d PTS", champRound + 1, kChampRounds, champLast[0]);
            hud.Text(b, 80 * s, 300 * s, 24, Color{120, 210, 255, 255});
            DrawMenuList({champRound + 1 >= kChampRounds ? "FINAL RESULTS" : "CONTINUE", "WATCH REPLAY", "RETIRE"}, finishSel, 80 * s, H - 300 * s, 420 * s);
        } else {
            DrawMenuList({"RESTART RACE", "WATCH REPLAY", mode == Mode::Rally ? "NEXT STAGE" : "FREE ROAM",
                          mode == Mode::Rally && fromFree ? "FREE ROAM" : "MAIN MENU"},
                         finishSel, 80 * s, H - 300 * s, 420 * s);
        }
        (void)W;
        return;
    }
    hud.Text("STAGE COMPLETE", 80 * s, 70 * s, 64, WHITE);
    hud.Text(def.name, 80 * s, 146 * s, 30, WHITE);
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
    DrawMenuList({"RETRY STAGE", "WATCH REPLAY", mode == Mode::Rally ? "NEXT STAGE" : "FREE ROAM",
                  mode == Mode::Rally && fromFree ? "FREE ROAM" : "MAIN MENU"},
                 finishSel, 80 * s, H - 300 * s, 420 * s);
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
    if (opts.autotest > 0 && std::getenv("DL_SKIP")) {
        // captures only: frames well before the next picture are simulated but not drawn
        static const float at[] = {3.0f, 9.0f, 15.0f, 24.0f, 34.0f, 46.0f};
        bool need = true;
        if (screen == Screen::Countdown) need = false;
        else if (screen == Screen::Race) need = shotIndex < 6 && autotestClock > at[shotIndex] - 0.2f;
        else if (screen == Screen::Title) need = autotestFrames > 108;
        else if (opts.screen == "freedrive") need = autotestFrames > 48 + (std::getenv("DL_FRAMES") ? std::atoi(std::getenv("DL_FRAMES")) : 200);
        else if (!opts.screen.empty()) need = autotestFrames >= 60;
        if (!need) {
            if (!opts.screen.empty()) { ++autotestFrames; if (autotestFrames == 60 || autotestFrames == 70) --autotestFrames, need = true; }
            else if (screen == Screen::Title) ++autotestFrames;
        }
        if (!need) return true;
    }
    Render();
    if (opts.autotest > 0 && !opts.screen.empty() && opts.screen != "photo" && opts.screen != "replay") {
        ++autotestFrames;
        if (autotestFrames == 60) {
            if (opts.screen == "garage" || opts.screen == "portrait" || opts.screen == "carclose") { GoTo(Screen::Garage); garageSel = set.curCar; }
            else if (opts.screen == "freeroam" || opts.screen == "kiosk" || opts.screen == "freedrive" || opts.screen == "outside" || opts.screen == "frviews") {
                EnterFreeRoam(false);
                if (opts.screen == "kiosk") { screen = Screen::Kiosk; kioskSel = 3; }
                if (opts.screen == "outside") {
                    // stand on the driveway looking back at the garage
                    fr.Place(fr.Garage().ToWorld({2.0f, 0.0f, fr.Garage().halfD + 7.0f}), fr.BayYaw() + kPi);
                    fr.UpdateCamera(cam, world, 0.016f, true);
                }
            }
            else if (opts.screen == "crowd") { car.pos = world.people[world.people.size() / 2].pos; }
            else {
                champ = true;
                champRound = opts.screen == "podium" ? kChampRounds : 2;
                int pts[kOpponents + 1] = {38, 44, 30, 22, 26, 18};
                for (int i = 0; i <= kOpponents; ++i) { champPts[i] = pts[i]; champLast[i] = kChampPoints[i]; }
                upEngine = 1;
                champUpgraded = opts.screen != "champ";
                GoTo(opts.screen == "podium" ? Screen::Podium : Screen::Championship);
            }
        }
        if (autotestFrames == 70 && opts.screen == "freedrive") {
            // walk up to bay 1 and get in: the car rolls out of the door under AI control
            frAction = 2;
            Vector3 p = Vector3Add(fr.BayPos(0), {0, 0.78f, 0});
            SelectCar(set.bay[0]);
            car = Car();
            SetupCar(car);
            car.Reset(p, {std::sin(fr.BayYaw()), 0, std::cos(fr.BayYaw())});
            frCarOut = true;
            frBay = 0;
            frOnFoot = false;
            audio.StartEngine();
            camYaw = fr.BayYaw();
            camY = p.y + 2.0f;
        }
        if (opts.screen == "frviews" && autotestFrames >= 62) {
            // DL_VIEWS="x,y,z,yaw,pitch,fov;..." relative to the garage (z out of the door), a few frames each
            static std::vector<std::array<float, 6>> views;
            if (views.empty()) {
                const char* e = std::getenv("DL_VIEWS");
                std::stringstream ss(e ? e : "0,2,-4,0,-5,58");
                for (std::string v; std::getline(ss, v, ';');) {
                    std::array<float, 6> q{0, 2, 0, 0, 0, 55};
                    int al = -1;
                    if (v[0] == 'a' || v[0] == 's') {  // aN:... in alley N, sN:... in side street N, both looking in from the road
                        al = std::atoi(v.c_str() + 1) + (v[0] == 's' ? 1000 : 0);
                        v = v.substr(v.find(':') + 1);
                    }
                    std::sscanf(v.c_str(), "%f,%f,%f,%f,%f,%f", &q[0], &q[1], &q[2], &q[3], &q[4], &q[5]);
                    if (al >= 0) {
                        Vector3 c{}; float yaw = 0;
                        if (al >= 1000 && !world.streets.empty()) {
                            const World::CityStreet& st = world.streets[(al - 1000) % world.streets.size()];
                            c = st.o; yaw = std::atan2(st.dir.x, st.dir.z);
                        } else if (al < 1000 && !world.alleys.empty()) {
                            const World::CityAlley& A = world.alleys[al % world.alleys.size()];
                            c = A.c; yaw = A.yaw;
                        }
                        Vector3 w{c.x + std::cos(yaw) * q[0] + std::sin(yaw) * q[2], 0, c.z - std::sin(yaw) * q[0] + std::cos(yaw) * q[2]};
                        Vector3 l = fr.Garage().ToLocal(w);
                        q[0] = l.x; q[2] = l.z; q[3] += (yaw - fr.BayYaw()) * RAD2DEG;
                    }
                    views.push_back(q);
                }
            }
            const int settle = std::getenv("DL_SETTLE") ? std::atoi(std::getenv("DL_SETTLE")) : 9;
            int k = (autotestFrames - 62) / settle, ph = (autotestFrames - 62) % settle;
            if (ph == 0 && k > 0) {
                Image img = LoadImageFromScreen();
                ExportImage(img, (opts.shots + "_" + std::to_string(k - 1) + ".png").c_str());
                UnloadImage(img);
            }
            if (k >= (int)views.size()) return false;
            const auto& q = views[k];
            fr.camFixed = true;
            fr.fixedPos = fr.Garage().ToWorld({q[0], 0, q[2]});
            fr.fixedPos.y = (std::fabs(q[2]) < fr.Garage().halfD ? fr.Garage().pos.y : world.Height(fr.fixedPos.x, fr.fixedPos.z)) + q[1];
            float ya = fr.BayYaw() + q[3] * DEG2RAD, pi = q[4] * DEG2RAD;
            fr.fixedTarget = Vector3Add(fr.fixedPos, {std::sin(ya) * std::cos(pi), std::sin(pi), std::cos(ya) * std::cos(pi)});
            fr.fixedFov = q[5];
            return true;
        }
        if (autotestFrames == 60 + (opts.screen == "freedrive" ? (std::getenv("DL_FRAMES") ? std::atoi(std::getenv("DL_FRAMES")) : 200) : 30)) {
            Image img = LoadImageFromScreen();
            ExportImage(img, (opts.shots + "_" + opts.screen + ".png").c_str());
            UnloadImage(img);
            return false;
        }
        return true;
    }
    if (!opts.beauty.empty()) return TickBeauty();
    if (opts.autotest > 0 && screen == Screen::Title && ++autotestFrames == 120) {
        Image img = LoadImageFromScreen();
        ExportImage(img, (opts.shots + "_title.png").c_str());
        UnloadImage(img);
        if (opts.event == "street") StartEvent(Mode::Street);
        else if (opts.event == "track") StartEvent(Mode::Track);
        else if (opts.event == "drift") StartEvent(Mode::Drift);
        else StartRace();
    }
    return true;
}


// Test captures: the photo camera is put at each view in turn, given a few frames for the temporal passes to settle,
// and saved. The car stands on the road 9 m ahead of the first view.
bool Game::TickBeauty() {
    static size_t at = 0;
    static int n = 0, frames = 0;
    if (frames == 0) StartRace();
    if (frames > 0 && frames < 14) { ++frames; return true; }
    const int settle = std::getenv("DL_SETTLE") ? std::atoi(std::getenv("DL_SETTLE")) : 14;
    int k = frames == 0 ? 0 : (frames - 14) % settle;
    ++frames;
    if (frames == 1) return true;
    fade = 0;
    if (k == 0) {
        float v[6] = {40, 0, 1.6f, 0, 0, 60};
        std::string one = opts.beauty.substr(at, opts.beauty.find(';', at) - at);
        std::sscanf(one.c_str(), "%f,%f,%f,%f,%f,%f", v, v + 1, v + 2, v + 3, v + 4, v + 5);
        if (!one.empty() && one[0] == 'c') v[0] = 191.0f;
        Vector3 t = world.TangentAt(v[0]);
        Vector3 cp = world.PointAt(v[0] + 9.0f, 1.2f);
        cp.y = world.Height(cp.x, cp.z) + 0.62f;
        car.Reset(cp, world.TangentAt(v[0] + 9.0f));
        photoPos = world.PointAt(v[0], v[1]);
        photoPos.y = world.Height(photoPos.x, photoPos.z) + v[2];
        Vector3 pp = photoPos;
        screen = Screen::Pause;
        EnterPhoto(Screen::Pause);
        photoPos = pp;
        photoYaw = std::atan2(t.x, t.z) + v[3] * DEG2RAD;
        photoPitch = v[4] * DEG2RAD;
        photoFov = v[5];
        if (one.size() > 1 && one[0] == 'c') {
            // "c azimuth,elevation,distance,aim height,fov": look at the car from around it (0 = from the front)
            float c[5] = {35, 8, 6, 0.0f, 35};
            std::sscanf(one.c_str() + 1, "%f,%f,%f,%f,%f", c, c + 1, c + 2, c + 3, c + 4);
            Vector3 f = world.TangentAt(v[0] + 9.0f);
            float a = std::atan2(f.x, f.z) + c[0] * DEG2RAD, el = c[1] * DEG2RAD;
            Vector3 aim = Vector3Add(car.pos, {0, c[3], 0});
            photoPos = Vector3Add(aim, {std::sin(a) * std::cos(el) * c[2], std::sin(el) * c[2], std::cos(a) * std::cos(el) * c[2]});
            photoYaw = a + kPi;
            photoPitch = -el;
            photoFov = c[4];
        }
        photoAperture = 0;
        photoFilter = 0;
        photoHideUi = true;
    }
    if (k == settle - 1) {
        rlDrawRenderBatchActive();
        Image img = LoadImageFromScreen();
        ExportImage(img, (opts.shots + "_b" + std::to_string(n) + ".png").c_str());
        if (std::getenv("DL_DEBUG")) rend.DumpScene((opts.shots + "_b" + std::to_string(n) + "_raw.png").c_str());
        ++n;
        UnloadImage(img);
        at = opts.beauty.find(';', at);
        if (at == std::string::npos) return false;
        ++at;
    }
    return true;
}

// =============================================================================
// Car classes, championship, garage, podium
// =============================================================================
void Game::SetupCar(Car& c) const {
    c.ApplyClass(set.carClass);
    c.SetClassic(set.classic);
    if (kCars[set.curCar].cls == set.carClass) {
        c.powerMul *= kCars[set.curCar].power;
        c.gripMul *= kCars[set.curCar].grip;
    }
    if (champ) {
        c.powerMul *= 1.0f + 0.04f * upEngine;
        c.gripMul *= 1.0f + 0.025f * upGrip;
    }
}

std::vector<int> Game::ChampOrder() const {
    std::vector<int> v;
    for (int i = 0; i <= kOpponents; ++i) v.push_back(i);
    std::stable_sort(v.begin(), v.end(), [&](int a, int b) { return champPts[a] > champPts[b]; });
    return v;
}

void Game::Fireworks(float dt, Vector3 around) {
    fireworkTimer -= dt;
    if (fireworkTimer > 0) return;
    Rng& r = FxRng();
    fireworkTimer = r.Range(0.35f, 0.9f);
    Vector3 c = Vector3Add(around, {r.Range(-30.0f, 30.0f), r.Range(24.0f, 40.0f), r.Range(-30.0f, 30.0f)});
    static const Color kCols[5] = {{255, 80, 60, 255}, {255, 210, 80, 255}, {90, 200, 255, 255}, {140, 255, 120, 255}, {255, 120, 230, 255}};
    Color col = kCols[r.Int(0, 4)];
    for (int k = 0; k < 70; ++k) {
        Vector3 d{r.Range(-1.0f, 1.0f), r.Range(-1.0f, 1.0f), r.Range(-1.0f, 1.0f)};
        d = Vector3Scale(Vector3Normalize(d), r.Range(9.0f, 14.0f));
        fx.Emit(PType::Ember, c, d, col, 2.2f, 0.6f, 1.8f);
    }
    fx.Emit(PType::Flash, c, {0, 0, 0}, Color{255, 250, 230, 255}, 9.0f, 5.0f, 0.18f);
    audio.Pop(r.Range(0.3f, 0.55f));
}

void Game::UpdateChampionship() {
    float s = hud.Scale();
    bool upgrading = !champUpgraded && champRound > 0;
    const int items = 2;
    if (Up()) { champSel = (champSel + items - 1) % items; MenuBeep(); }
    if (Down()) { champSel = (champSel + 1) % items; MenuBeep(); }
    int tap = TapIndex(items, 80 * s, GetScreenHeight() - 260 * s, 560 * s);
    if (tap >= 0) champSel = tap;
    if (Confirm() || tap >= 0) {
        ConfirmBeep();
        if (upgrading) {
            if (champSel == 0) ++upEngine; else ++upGrip;
            champUpgraded = true;
            champSel = 0;
        } else if (champSel == 0) {
            stageIdx = kChampStages[champRound % kChampRounds];
            raceMode = true;
            StartRace();
        } else {
            champ = false;
            GoTo(Screen::Title);
        }
    } else if (Back() || Tapped(BackButton())) {
        champ = false;
        GoTo(Screen::Title);
        MenuBeep();
    }
}

void Game::DrawChampionship() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    auto cased = [&](const std::string& t) { return set.retro ? t : Sentence(t); };
    const Color soft{232, 233, 229, 190};
    DrawRectangleGradientH(0, 0, (int)(1100 * s), (int)H, Color{8, 11, 13, 240}, Color{8, 11, 13, 0});
    int round = std::min(champRound, kChampRounds - 1);
    const StageDef& next = Stages()[kChampStages[round]];
    char b[128];
    hud.Text(set.retro ? "CHAMPIONSHIP" : "Championship", 80 * s, 48 * s, 84, WHITE);
    std::snprintf(b, sizeof(b), "Round %d of %d, %s", round + 1, kChampRounds, next.name);
    hud.Text(b, 84 * s, 140 * s, 30, soft);
    // standings
    std::vector<int> order = ChampOrder();
    int nl = (int)Liveries().size();
    float y = 214 * s;
    for (size_t i = 0; i < order.size(); ++i) {
        int slot = order[i];
        bool me = slot == 0;
        if (me) hud.Slab(Rectangle{-30 * s, y - 6 * s, 730 * s, 50 * s}, Hud::kSignal);
        std::snprintf(b, sizeof(b), "%d", (int)i + 1);
        hud.Text(b, 84 * s, y + 2 * s, 34, WHITE, Align::Left, false);
        Color lc = me ? Liveries()[set.livery].body : Liveries()[(set.livery + slot) % nl].body;
        DrawRectangleRec({130 * s, y + 7 * s, 24 * s, 24 * s}, lc);
        std::string who = me ? "You" : kRivalNames[slot - 1];
        hud.Text(who, 172 * s, y + 4 * s, 30, WHITE, Align::Left, false);
        if (!me) hud.Text(cased(kPersonality[kRivalPers[slot - 1]]), 400 * s, y + 8 * s, 24, soft, Align::Left, false);
        if (champRound > 0 && champLast[slot] > 0) {
            std::snprintf(b, sizeof(b), "+%d", champLast[slot]);
            hud.Text(b, 590 * s, y + 8 * s, 24, me ? WHITE : soft, Align::Right, false);
        }
        std::snprintf(b, sizeof(b), "%d", champPts[slot]);
        hud.Text(b, 664 * s, y + 2 * s, 34, WHITE, Align::Right, false);
        y += 54 * s;
    }
    // the car and what has been done to it
    y += 26 * s;
    hud.Text(cased(kClassNames[set.carClass % 3]), 84 * s, y, 28, WHITE, Align::Left, false);
    std::snprintf(b, sizeof(b), "Engine +%d%% power, tyres +%.1f%% grip", upEngine * 4, upGrip * 2.5f);
    hud.Text(b, 84 * s, y + 38 * s, 24, soft, Align::Left, false);
    bool upgrading = !champUpgraded && champRound > 0;
    if (upgrading) {
        hud.Text("Pick one upgrade for the next round", 84 * s, H - 306 * s, 26, soft);
        DrawMenuList({"ENGINE  +4% power", "TYRES  +2.5% grip"}, champSel, 80 * s, H - 260 * s, 560 * s);
    } else {
        std::snprintf(b, sizeof(b), "START ROUND %d", round + 1);
        DrawMenuList({b, "QUIT CHAMPIONSHIP"}, champSel, 80 * s, H - 260 * s, 560 * s);
    }
    (void)W;
}

// The podium stands beside the road next to the player's car, facing back down the stage.
Matrix Game::PodiumFrame() const {
    const TrackSample& ts = world.Sample((int)(30.0f / world.SampleSpacing()));
    Vector3 c = Vector3Add(ts.pos, Vector3Scale(ts.right, 1.9f));
    c.y = std::max(world.Height(c.x, c.z), ts.pos.y);
    return MatrixMultiply(MatrixRotateY(std::atan2(ts.tan.x, ts.tan.z)), MatrixTranslate(c.x, c.y, c.z));
}

void Game::BuildPodium() {
    MeshBuilder mb, gb;
    Matrix id = MatrixIdentity();
    const Color dark = Rgb(26, 28, 32), step = Rgb(214, 215, 213), orange = Rgb(236, 74, 36);
    const float hs[3] = {0.62f, 0.92f, 0.40f};
    for (int k = 0; k < 3; ++k) {
        float x = (k - 1) * -1.42f;  // seen from the front: second on the left, third on the right
        mb.Box({x, hs[k] * 0.5f - 0.6f, 0}, {0.70f, hs[k] * 0.5f + 0.6f, 0.66f}, dark, &id);
        mb.Box({x, hs[k] + 0.02f, 0}, {0.72f, 0.025f, 0.69f}, step, &id);
        mb.Box({x, hs[k] - 0.035f, 0.675f}, {0.70f, 0.03f, 0.012f}, orange, &id);
        SignText(mb, id, std::to_string(k == 1 ? 1 : k == 0 ? 2 : 3), x, hs[k] * 0.5f - 0.03f, 0.668f, std::min(0.42f, hs[k] * 0.62f), Rgb(238, 238, 234));
    }
    // sponsor wall on a tube frame
    mb.Box({0, 1.75f, -1.35f}, {3.3f, 1.45f, 0.04f}, dark, &id);
    mb.Box({0, 0.24f, -1.33f}, {3.3f, 0.05f, 0.05f}, orange, &id);
    for (int r = 0; r < 4; ++r)
        for (int c = 0; c < 4; ++c) {
            float x = -2.35f + c * 1.6f + (r & 1 ? 0.3f : -0.1f), y = 0.62f + r * 0.72f;
            SignText(mb, id, (r + c) & 1 ? "DUSTLINE" : "RALLY CHAMPIONSHIP", x, y, -1.305f, (r + c) & 1 ? 0.2f : 0.1f, (r + c) & 1 ? Rgb(236, 236, 232) : Rgb(236, 110, 72));
        }
    for (int e = -1; e <= 1; e += 2) {
        mb.Cylinder({e * 3.36f, -0.8f, -1.35f}, {e * 3.36f, 3.3f, -1.35f}, 0.05f, 0.05f, 10, Rgb(150, 153, 158), false, true);
        mb.Cylinder({e * 3.36f, 2.6f, -1.35f}, {e * 3.36f, -0.6f, -2.6f}, 0.03f, 0.03f, 8, Rgb(150, 153, 158), false, true);
    }
    mb.Cylinder({-3.36f, 3.25f, -1.35f}, {3.36f, 3.25f, -1.35f}, 0.05f, 0.05f, 10, Rgb(150, 153, 158), false, true);
    podiumMesh = mb.Build();
    // the cup, turned on a lathe: foot, stem, bowl, two handles
    static const Vector2 prof[] = {{0.075f, 0.0f}, {0.075f, 0.03f}, {0.03f, 0.05f}, {0.018f, 0.10f}, {0.03f, 0.14f}, {0.075f, 0.18f}, {0.105f, 0.25f}, {0.118f, 0.34f}, {0.122f, 0.36f}};
    Color gold{232, 176, 74, 254};
    for (int i = 0; i + 1 < 9; ++i) gb.Cylinder({0, prof[i].y, 0}, {0, prof[i + 1].y, 0}, prof[i].x, prof[i + 1].x, 24, gold, i == 0, false);
    for (int e = -1; e <= 1; e += 2)
        for (int k = 0; k < 8; ++k) {
            float a0 = -1.3f + k * 0.34f, a1 = a0 + 0.34f;
            gb.Cylinder({e * (0.09f + std::cos(a0) * 0.07f), 0.27f + std::sin(a0) * 0.08f, 0}, {e * (0.09f + std::cos(a1) * 0.07f), 0.27f + std::sin(a1) * 0.08f, 0}, 0.009f, 0.009f, 6, gold, false, true);
        }
    cupMesh = gb.Build();
}

void Game::DrawPodiumScene() {
    if (!podiumMesh.vboId) BuildPodium();
    Matrix P = PodiumFrame();
    rend.SetPhotoProps(false);
    rend.Draw(podiumMesh, MatKind::Prop, P);
    std::vector<int> order = ChampOrder();
    const float hs[3] = {0.92f, 0.62f, 0.40f}, xs[3] = {0.0f, 1.42f, -1.42f};
    static const Color skins[6] = {Rgb(214, 170, 136), Rgb(236, 196, 160), Rgb(222, 178, 142), Rgb(112, 76, 52), Rgb(228, 186, 150), Rgb(190, 142, 104)};
    static const Color hairs[6] = {Rgb(40, 30, 24), Rgb(150, 112, 70), Rgb(70, 46, 30), Rgb(20, 17, 16), Rgb(96, 66, 42), Rgb(28, 22, 20)};
    static const int models[6] = {kManA, kManB, kWomanTail, kManBald, kManA, kWomanLong};
    int nl = (int)Liveries().size();
    for (int place = 0; place < 3; ++place) {
        int slot = order[place];
        Color suit = slot == 0 ? Liveries()[set.livery].body : Liveries()[(set.livery + slot) % nl].body;
        HumanLook L;
        L.skin = skins[slot % 6]; L.hair = hairs[slot % 6]; L.model = models[slot % 6];
        L.top = L.legs = ColorMix(suit, Rgb(30, 32, 36), 0.18f);  // race overalls
        L.shoes = Rgb(24, 24, 26); L.trim = Rgb(236, 236, 232);
        HumanPose q;
        float t = time + place * 2.1f, bounce = std::max(0.0f, std::sin(t * 5.2f));
        q.headYaw = std::sin(t * 0.6f) * 0.22f;
        q.legPitch[0] = 0.03f; q.legPitch[1] = -0.03f;
        if (place == 0) {          // the cup held high in both hands
            for (int e = 0; e < 2; ++e) { q.armPitch[e] = 2.72f + 0.10f * std::sin(t * 3.0f); q.armRoll[e] = 0.02f; q.elbow[e] = 0.30f; }
            q.bob = bounce * 0.03f;
        } else if (place == 1) {   // waving
            q.armPitch[1] = 0.25f; q.armRoll[1] = 2.35f + 0.22f * std::sin(t * 6.0f); q.elbow[1] = 0.45f;
            q.armPitch[0] = 0.06f; q.elbow[0] = 0.25f;
        } else {                   // clapping
            float c = 0.5f + 0.5f * std::sin(t * 11.0f);
            for (int e = 0; e < 2; ++e) { q.armPitch[e] = 0.62f; q.armRoll[e] = -0.02f + 0.14f * c; q.elbow[e] = 1.35f; }
        }
        PosedPerson& f = podiumFig[place];
        if (!PosePerson(f, MatrixIdentity(), L, q, 3)) continue;
        Mesh& m = podiumMan[place];
        const int n = (int)f.pos.size();
        if (m.vboId && m.vertexCount != n) { UnloadMesh(m); m = Mesh{}; }
        if (!m.vboId) {
            m.vertexCount = n;
            m.triangleCount = (int)f.idx->size() / 3;
            m.vertices = (float*)MemAlloc(sizeof(float) * 3 * n);
            m.normals = (float*)MemAlloc(sizeof(float) * 3 * n);
            m.texcoords = (float*)MemAlloc(sizeof(float) * 2 * n);
            m.colors = (unsigned char*)MemAlloc(4 * n);
            m.indices = (unsigned short*)MemAlloc((unsigned)(f.idx->size() * 2));
            std::memcpy(m.indices, f.idx->data(), f.idx->size() * 2);
            UploadMesh(&m, true);
        }
        UpdateMeshBuffer(m, 0, f.pos.data(), n * (int)sizeof(Vector3), 0);
        UpdateMeshBuffer(m, 2, f.nrm.data(), n * (int)sizeof(Vector3), 0);
        UpdateMeshBuffer(m, 3, f.col.data(), n * 4, 0);
        Matrix at = MatrixMultiply(MatrixTranslate(xs[place], hs[place] + 0.045f, 0.05f), P);
        rend.SetMaterialTags(true);
        rend.Draw(m, MatKind::Prop, at);
        if (place == 0) {
            Vector3 c = Vector3Lerp(f.hands.hand[0], f.hands.hand[1], 0.5f);
            rend.Draw(cupMesh, MatKind::Prop, MatrixMultiply(MatrixTranslate(c.x, c.y - 0.10f, c.z), at));
        }
        rend.SetMaterialTags(false);
    }
    rend.SetPhotoProps(true);
}

void Game::UpdatePodium(float dt) {
    if (time - podiumSeen > 0.5f) {
        // the car is parked up beside the podium, nose towards the photographers
        const TrackSample& ts = world.Sample((int)(30.0f / world.SampleSpacing()));
        Vector3 p = Vector3Add(Vector3Subtract(ts.pos, Vector3Scale(ts.right, 2.9f)), Vector3Scale(ts.tan, 0.4f));
        p.y = world.Height(p.x, p.z) + 0.62f;
        car.Reset(p, FlatNorm(Vector3Add(ts.tan, Vector3Scale(ts.right, 0.35f))));
        lastIdx = world.FindNearest(car.pos, -1, -1);
    }
    podiumSeen = time;
    CarInput in;
    in.brake = 1.0f;
    in.handbrake = 1.0f;
    StepCar(in, dt);
    car.impact = 0;
    {
        Matrix P = PodiumFrame();
        float sway = std::sin(time * 0.22f);
        cam.position = Vector3Transform({0.9f + sway * 0.9f, 1.55f, 7.6f}, P);
        cam.position.y = std::max(cam.position.y, world.Height(cam.position.x, cam.position.z) + 0.8f);
        cam.target = Vector3Transform({0.75f, 1.75f, 0}, P);
        cam.up = {0, 1, 0};
        cam.fovy = 44;
    }
    Fireworks(dt, Vector3Add(car.pos, Vector3Scale(world.Sample(lastIdx).tan, -45.0f)));
    float s = hud.Scale();
    int tap = TapIndex(1, 80 * s, GetScreenHeight() - 140 * s, 420 * s);
    if (Confirm() || Back() || tap >= 0) {
        ConfirmBeep();
        champ = false;
        menuSel = 0;
        tvAnchor = -1e9f;
        GoTo(Screen::Title);
    }
}

void Game::DrawPodium() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    DrawRectangleGradientV(0, 0, (int)W, (int)(H * 0.3f), Color{8, 11, 13, 190}, Color{8, 11, 13, 0});
    DrawRectangleGradientV(0, (int)(H * 0.7f), (int)W, (int)(H * 0.3f) + 1, Color{8, 11, 13, 0}, Color{8, 11, 13, 200});
    std::vector<int> order = ChampOrder();
    bool won = order[0] == 0;
    hud.Text(set.retro ? (won ? "CHAMPION" : "SEASON COMPLETE") : (won ? "Champion" : "Season complete"), 80 * s, 40 * s, 84, WHITE);
    int myPos = 1;
    for (size_t i = 0; i < order.size(); ++i) if (order[i] == 0) myPos = (int)i + 1;
    char b[96];
    static const char* kNth[6] = {"first", "second", "third", "fourth", "fifth", "sixth"};
    std::snprintf(b, sizeof(b), "You finished %s with %d points", kNth[std::clamp(myPos - 1, 0, 5)], champPts[0]);
    hud.Text(b, 84 * s, 132 * s, 28, Color{232, 233, 229, 235});
    // the final table, bottom right
    float tx = W - 560 * s, ty = H - (56 + 46 * order.size()) * s;
    for (size_t i = 0; i < order.size(); ++i) {
        int slot = order[i];
        float y = ty + i * 46 * s;
        if (slot == 0) hud.Slab(Rectangle{tx - 14 * s, y - 4 * s, 510 * s, 42 * s}, Hud::kSignal);
        hud.Text(std::to_string(i + 1), tx + 8 * s, y, 32, WHITE);
        hud.Text(slot == 0 ? "You" : kRivalNames[slot - 1], tx + 60 * s, y + 3 * s, 28, WHITE);
        std::snprintf(b, sizeof(b), "%d", champPts[slot]);
        hud.Text(b, tx + 470 * s, y, 32, WHITE, Align::Right);
    }
    DrawMenuList({"MAIN MENU"}, 0, 80 * s, H - 140 * s, 420 * s);
}

void Game::BuildStudio() {
    // a round photo studio: concrete floor, dark walls with a ring of light strips, a ceiling light panel
    MeshBuilder st, tt, gl;
    const int segs = 48;
    const float R = 15.0f, Hh = 9.0f;
    Color floorC = Rgb(34, 35, 40), wallC = Rgb(18, 19, 23), ceilC = Rgb(14, 14, 17);
    for (int i = 0; i < segs; ++i) {
        float a0 = kTwoPi * i / segs, a1 = kTwoPi * (i + 1) / segs;
        Vector3 p0{std::cos(a0) * R, 0, std::sin(a0) * R}, p1{std::cos(a1) * R, 0, std::sin(a1) * R};
        Vector3 c{0, 0, 0};
        st.TriOut(c, p0, p1, {0, -1, 0}, floorC);
        Vector3 q0 = Vector3Add(p0, {0, Hh, 0}), q1 = Vector3Add(p1, {0, Hh, 0});
        Vector3 outside = Vector3Scale(Vector3Add(p0, p1), 1.5f);
        outside.y = Hh * 0.5f;
        st.QuadOut(p0, p1, q1, q0, outside, wallC);
        st.TriOut({0, Hh, 0}, q0, q1, {0, Hh + 5, 0}, ceilC);
        // light strips: a horizontal band and vertical bars every few segments
        Vector3 in0 = Vector3Scale(p0, 0.995f), in1 = Vector3Scale(p1, 0.995f);
        gl.QuadOut(Vector3Add(in0, {0, 2.55f, 0}), Vector3Add(in1, {0, 2.55f, 0}), Vector3Add(in1, {0, 2.7f, 0}), Vector3Add(in0, {0, 2.7f, 0}), outside, Rgb(150, 160, 175));
        if (i % 6 == 0) {
            Vector3 d = Vector3Scale(Vector3Normalize(Vector3Subtract(p1, p0)), 0.12f);
            gl.QuadOut(in0, Vector3Add(in0, d), Vector3Add(Vector3Add(in0, d), {0, Hh, 0}), Vector3Add(in0, {0, Hh, 0}), outside, Rgb(110, 120, 135));
        }
        // ceiling light panel
        float r = 2.4f;
        Vector3 l0{std::cos(a0) * r, Hh - 0.05f, std::sin(a0) * r}, l1{std::cos(a1) * r, Hh - 0.05f, std::sin(a1) * r};
        gl.TriOut({0, Hh - 0.05f, 0}, l0, l1, {0, Hh + 5, 0}, Rgb(255, 245, 225));
        // turntable with radial stripes so the rotation reads
        float tr = 3.4f;
        Vector3 t0{std::cos(a0) * tr, 0.07f, std::sin(a0) * tr}, t1{std::cos(a1) * tr, 0.07f, std::sin(a1) * tr};
        tt.TriOut({0, 0.07f, 0}, t0, t1, {0, -1, 0}, (i / 3) % 2 ? Rgb(66, 68, 76) : Rgb(52, 54, 62));
        Vector3 b0{t0.x, 0.0f, t0.z}, b1{t1.x, 0.0f, t1.z};
        tt.QuadOut(b0, b1, t1, t0, {0, 0.03f, 0}, Rgb(150, 150, 158));
    }
    studio = st.Build();
    turntable = tt.Build();
    studioGlow = gl.Build();
    studioReady = true;
}

void Game::UpdateGarage(float dt) {
    garageSpin += dt * 0.35f;
    if (opts.screen == "carclose" || opts.screen == "portrait") garageSpin = 0;  // still turntable for captures
    float a = time * 0.11f + 0.6f;
    Vector3 G = kGaragePos;
    cam.position = Vector3Add(G, {std::sin(a) * 7.4f, 1.9f + 0.4f * std::sin(time * 0.23f), std::cos(a) * 7.4f});
    cam.target = Vector3Add(G, {0, 0.55f, 0});
    cam.up = {0, 1, 0};
    cam.fovy = 42.0f;
    cam.projection = CAMERA_PERSPECTIVE;
    (void)dt;
    float s = hud.Scale();
    // the car list, then paint and back
    const int items = kCarCount + 2;
    int before = garageSel;
    if (Up()) { garageSel = (garageSel + items - 1) % items; MenuBeep(); }
    if (Down()) { garageSel = (garageSel + 1) % items; MenuBeep(); }
    int tap = -1;
    for (int i = 0; i < items; ++i)
        if (Tapped(Rectangle{80 * s, 170 * s + i * 50 * s, 560 * s, 44 * s})) tap = i;
    if (tap >= 0) garageSel = tap;
    int shown = garageSel < kCarCount ? garageSel : set.curCar;
    if (garageSel != before && garageSel < kCarCount) {
        // show the highlighted car on the turntable, in its own paint
        model.Build(Liveries()[paint[shown]], kCars[shown].cls, kPlayerNumber);
    }
    int dir = Left() ? -1 : (Right() ? 1 : 0);
    // a tap on a car highlights it, a second tap picks it; paint and back act on the first tap
    bool pick = Confirm() || (tap >= 0 && (tap == before || tap >= kCarCount));
    if (garageSel < kCarCount && pick) {
        int id = garageSel;
        if (!owned[id]) {
            if (credits >= kCars[id].price) {
                credits -= kCars[id].price;
                owned[id] = true;
                Message(std::string("BOUGHT  ") + kCars[id].name, 2.0f);
                ConfirmBeep();
            } else {
                Message("NOT ENOUGH CREDITS", 1.5f);
                audio.Beep(220, 0.15f, 0.2f);
            }
        }
        if (owned[id]) {
            SelectCar(id);
            model.Build(Liveries()[set.livery], set.carClass, kPlayerNumber);
            audio.Pop(0.6f);
            ConfirmBeep();
            SaveSave();
        }
    } else if (garageSel == kCarCount && (pick || dir != 0)) {
        int n = (int)Liveries().size();
        paint[set.curCar] = ((paint[set.curCar] + (dir != 0 ? dir : 1)) % n + n) % n;
        set.livery = paint[set.curCar];
        model.Build(Liveries()[set.livery], set.carClass, kPlayerNumber);
        bayModelCar[0] = bayModelCar[1] = -1;
        MenuBeep();
    } else if ((garageSel == kCarCount + 1 && pick) || Back()) {
        model.Build(Liveries()[set.livery], set.carClass, kPlayerNumber);
        SaveSave();
        MenuBeep();
        tvAnchor = -1e9f;
        GoTo(Screen::Title);
    }
}

void Game::DrawGarage() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    DrawRectangleGradientH(0, 0, (int)(860 * s), (int)H, Color{8, 11, 13, 238}, Color{8, 11, 13, 0});
    DrawRectangleGradientV(0, (int)(H - 420 * s), (int)W, (int)(420 * s), Color{8, 11, 13, 0}, Color{8, 11, 13, 225});
    hud.Text(set.retro ? "GARAGE" : "Garage", 76 * s, 50 * s, 84, WHITE);
    char cb[64];
    std::snprintf(cb, sizeof(cb), "%d credits", credits);
    hud.Text(cb, W - 64 * s, 48 * s, 32, WHITE, Align::Right);
    for (int i = 0; i < kCarCount + 2; ++i) {
        Rectangle row{80 * s, 170 * s + i * 50 * s, 560 * s, 44 * s};
        bool sel = i == garageSel;
        if (sel) hud.Slab(Rectangle{-30 * s, row.y - 1 * s, row.x + row.width + 30 * s, row.height + 2 * s}, Hud::kSignal);
        else if (set.retro) hud.Panel(row, Color{12, 14, 18, 190}, 0.2f);
        float ty = row.y + 6 * s;
        if (i < kCarCount) {
            hud.Text(kCars[i].name, row.x + 16 * s, ty, 31, WHITE, Align::Left, !sel);
            std::string tag = owned[i] ? (i == set.curCar ? "Driving" : "Owned") : std::to_string(kCars[i].price) + " credits";
            hud.Text(tag, row.x + row.width - 20 * s, row.y + 10 * s, 24, WHITE, Align::Right, !sel);
        } else if (i == kCarCount) {
            const Livery& lv = Liveries()[set.livery % Liveries().size()];
            hud.Text("Paint", row.x + 16 * s, ty, 31, WHITE, Align::Left, !sel);
            hud.Slab(Rectangle{row.x + 116 * s, row.y + 9 * s, 44 * s, 26 * s}, lv.body);
            hud.Slab(Rectangle{row.x + 164 * s, row.y + 9 * s, 20 * s, 26 * s}, lv.stripe);
            hud.Text(lv.name, row.x + row.width - 20 * s, row.y + 10 * s, 24, WHITE, Align::Right, !sel);
        } else {
            hud.Text("Back", row.x + 16 * s, ty, 31, WHITE, Align::Left, !sel);
        }
    }
    int shown = garageSel < kCarCount ? garageSel : set.curCar;
    const CarDef& c = kCars[shown];
    float x = W - 640 * s, y0 = H - 380 * s;
    hud.Text(c.name, W - 64 * s, y0, 76, WHITE, Align::Right);
    hud.Text(kClassBlurb[c.cls], W - 64 * s, y0 + 92 * s, 24, WHITE, Align::Right);
    static const char* kStat[4] = {"Power", "Lightness", "Grip", "Slide"};
    float stats[4] = {kClassStats[c.cls][0] * c.power, kClassStats[c.cls][1], kClassStats[c.cls][2] * c.grip, kClassStats[c.cls][3]};
    for (int k = 0; k < 4; ++k) {
        float y = y0 + 142 * s + k * 38 * s;
        hud.Text(kStat[k], x + 180 * s, y, 25, WHITE, Align::Right);
        Rectangle bar{x + 206 * s, y + 10 * s, W - 64 * s - x - 206 * s, 8 * s};
        DrawRectangleRec(bar, Color{255, 255, 255, 60});
        DrawRectangleRec({bar.x, bar.y, bar.width * Sat(stats[k]), bar.height}, WHITE);
    }
    if (msgTimer > 0) hud.Text(msg, W * 0.5f, 60 * s, 40, WithAlpha(WHITE, Sat(msgTimer)), Align::Center);
    hud.Text(touchMode ? "Tap a car to see it, tap again to drive or buy it" : "Enter to drive or buy, left and right to change the paint, Esc to go back",
             96 * s, H - 56 * s, 24, Color{214, 217, 214, 255});
}

void Game::RenderGarage() {
    if (!studioReady) BuildStudio();
    Vector3 G = kGaragePos;
    Matrix base = MatrixTranslate(G.x, G.y, G.z);
    // debug captures: --screen portrait (faces next to the car) / carclose (front three-quarter of the car)
    static Mesh portraitMesh{};
    bool portrait = opts.screen == "portrait";
    if (portrait) {
        if (portraitMesh.vertexCount == 0) {
            MeshBuilder pm;
            const Color skins[3] = {Rgb(224, 182, 150), Rgb(150, 100, 70), Rgb(96, 62, 44)};
            const Color tops[3] = {Rgb(40, 70, 130), Rgb(170, 40, 40), Rgb(60, 110, 60)};
            for (int k = 0; k < 3; ++k) {
                HumanLook lk = HumanLookFrom((uint32_t)(k * 7 + 3), tops[k], skins[k], 1.0f);
                lk.hairStyle = k;
                HumanPose ps;
                ps.headYaw = (k - 1) * 0.25f;
                Matrix xf = MatrixMultiply(MatrixRotateY(kPi * 0.5f + (k - 1) * 0.2f), MatrixTranslate(G.x + 2.6f, G.y, G.z - 0.7f + k * 0.7f));
                BuildHuman(pm, xf, lk, ps, true, 2);
            }
            portraitMesh = pm.Build();
        }
        cam.position = Vector3Add(G, {3.75f, 1.66f, 0.1f});
        cam.target = Vector3Add(G, {2.6f, 1.64f, 0.0f});
        cam.fovy = 30.0f;
    } else if (opts.screen == "carclose") {
        cam.position = Vector3Add(G, {3.4f, 1.0f, 4.2f});
        cam.target = Vector3Add(G, {0.0f, 0.55f, 0.3f});
        cam.fovy = 38.0f;
        if (const char* e = std::getenv("DL_CAM")) {
            float v[6];
            if (std::sscanf(e, "%f,%f,%f,%f,%f,%f", &v[0], &v[1], &v[2], &v[3], &v[4], &v[5]) == 6) {
                cam.position = Vector3Add(G, {v[0], v[1], v[2]});
                cam.target = Vector3Add(G, {v[3], v[4], v[5]});
            }
        }
    }
    Frame f{};
    f.pos = Vector3Add(G, {0, 0.64f, 0});
    f.rot = QuaternionFromAxisAngle({0, 1, 0}, garageSpin);
    CarPose pose = PoseFromFrame(f, 0);
    Matrix tt = MatrixMultiply(MatrixRotateY(garageSpin), base);
    if (rend.UseShadowMap()) {
        rend.BeginShadowPass(G);
        model.Draw(rend, pose);
        rend.EndShadowPass();
    }
    rend.SetHeadlights({0, 0, 0}, {0, -1, 0}, 0.0f);
    rend.SetLocalLights({}, cam.position);
    rend.UpdateProbe(Vector3Add(G, {0, 1.0f, 0}), time, [&]() {
        rend.Draw(studio, MatKind::Prop, base);
        rend.Draw(turntable, MatKind::Prop, tt);
        rend.Draw(studioGlow, MatKind::Glow, base);
    });
    rend.BeginScenePass(cam, time);
    rend.Draw(studio, MatKind::Prop, base);
    rend.Draw(turntable, MatKind::Prop, tt);
    rend.Draw(studioGlow, MatKind::Glow, base);
    if (portrait && portraitMesh.vertexCount > 0) { rend.SetMaterialTags(true); rend.Draw(portraitMesh, MatKind::Prop, MatrixIdentity()); rend.SetMaterialTags(false); }
    if (rend.retro) rend.DrawBlobShadow(world, pose.xf);
    CarLook look;
    look.dirt = 0;
    model.Draw(rend, pose, WHITE, &look);
    // a soft beam from the ceiling light
    rlDrawRenderBatchActive();
    rlDisableDepthMask();
    BeginBlendMode(BLEND_ADDITIVE);
    DrawCylinderEx(Vector3Add(G, {0, 8.9f, 0}), Vector3Add(G, {0, 0.1f, 0}), 2.2f, 4.6f, 40, Color{255, 236, 200, 14});
    EndBlendMode();
    rlEnableDepthMask();
    rend.EndScenePass();
}

// =============================================================================
// Modes, car collection, free roam and the kiosk
// =============================================================================
void Game::StartEvent(Mode m) {
    mode = m;
    champ = false;
    int kind = m == Mode::Street ? kStreetStage : (m == Mode::Track ? kCircuitStage : kDriftStage);
    stageIdx = StageOfKind(kind);
    raceMode = m != Mode::Drift;
    StartRace();
}

void Game::SelectCar(int id) {
    id = std::clamp(id, 0, kCarCount - 1);
    bool changed = id != set.curCar || set.carClass != kCars[id].cls || set.livery != paint[id];
    set.curCar = id;
    set.carClass = kCars[id].cls;
    set.livery = paint[id];
    if (changed) model.Build(Liveries()[set.livery], set.carClass, kPlayerNumber);
}

void Game::RefreshBays() {
    for (int b = 0; b < 2; ++b) {
        int id = set.bay[b];
        if (bayModelCar[b] == id && bayModelPaint[b] == paint[id]) continue;
        bayModel[b].Build(Liveries()[paint[id]], kCars[id].cls, kPlayerNumber);
        bayModelCar[b] = id;
        bayModelPaint[b] = paint[id];
    }
}

void Game::UpdateRallyMenu() {
    float s = hud.Scale();
    const int items = 5;
    if (Up()) { rallySel = (rallySel + items - 1) % items; MenuBeep(); }
    if (Down()) { rallySel = (rallySel + 1) % items; MenuBeep(); }
    int tap = TapIndex(items, 80 * s, 300 * s, 420 * s);
    if (tap >= 0) rallySel = tap;
    if (Confirm() || tap >= 0) {
        ConfirmBeep();
        mode = Mode::Rally;
        if (rallySel == 0) {
            raceMode = true;
            champ = false;
            if (Stages()[stageIdx].kind != kRallyStage) stageIdx = 0;
            StartRace();
        } else if (rallySel == 1) {
            // a fresh season: six rounds, points for the top six, an upgrade between rounds
            champ = true;
            champRound = 0;
            upEngine = upGrip = 0;
            champUpgraded = true;
            for (int i = 0; i <= kOpponents; ++i) champPts[i] = champLast[i] = 0;
            champSel = 0;
            GoTo(Screen::Championship);
        } else if (rallySel == 2) {
            raceMode = false;
            champ = false;
            if (Stages()[stageIdx].kind != kRallyStage) stageIdx = 0;
            StartRace();
        } else if (rallySel == 3) {
            screen = Screen::StageSelect;
            stageSel = 0;
            int k = 0;
            for (int i = 0; i < (int)Stages().size(); ++i)
                if (Stages()[i].kind == kRallyStage) { if (i == stageIdx) stageSel = k; ++k; }
        } else {
            screen = Screen::Title;
        }
        return;
    }
    if (Back()) { screen = Screen::Title; MenuBeep(); }
}

void Game::DrawRallyMenu() {
    float s = hud.Scale();
    float H = (float)GetScreenHeight();
    DrawRectangleGradientH(0, 0, (int)(700 * s), (int)H, Color{0, 0, 0, 200}, Color{0, 0, 0, 0});
    hud.Text("RALLY", 80 * s, 120 * s, 72, WHITE);
    hud.Text("Gravel, snow and sand stages", 80 * s, 200 * s, 24, WHITE);
    DrawMenuList({"QUICK RACE", "CHAMPIONSHIP", "TIME TRIAL", "STAGE SELECT", "BACK"}, rallySel, 80 * s, 300 * s, 420 * s);
    static const char* kHints[5] = {"Race 5 rivals over 2 laps", "Six rounds, points and upgrades, a podium at the end",
                                    "Solo run against the clock and your ghost", "Pick a stage, race or time trial", ""};
    hud.Text(kHints[std::clamp(rallySel, 0, 4)], 80 * s, 610 * s, 20, WHITE);
    const StageDef& def = Stages()[Stages()[stageIdx].kind == kRallyStage ? stageIdx : 0];
    hud.Text(std::string("NEXT STAGE:  ") + def.name + "  (" + def.region + ")", 80 * s, 650 * s, 22, Color{230, 230, 230, 230});
}

void Game::EnterFreeRoam(bool atMarker) {
    int st = StageOfKind(kStreetStage);
    mode = Mode::Free;
    champ = false;
    raceMode = false;
    oppsActive = false;
    opps.clear();
    stageIdx = st;
    if (loadedStage != st || loadedTod != set.tod) LoadStage(st);
    fx.Clear();
    flying.clear();
    for (CarVis& v : vis) v = CarVis();
    RefreshBays();
    physAcc = 0;
    shake = flash = 0;
    kickY = kickYv = kickZ = kickZv = 0;
    msgTimer = 0;
    progress = 0;
    int mk = -1;
    if (atMarker && frEvent >= 0)
        for (size_t i = 0; i < fr.markers.size(); ++i)
            if (fr.markers[i].event == frEvent) mk = (int)i;
    if (mk >= 0) {
        // back from an event: in the same car, at the marker it started from
        Vector3 p = fr.markers[mk].pos;
        int idx = world.FindNearest(p, 0, -1);
        Vector3 dir = world.Sample(idx).tan;
        p.y = world.Height(p.x, p.z) + 0.8f;
        car = Car();
        SetupCar(car);
        car.Reset(p, dir);
        lastIdx = idx;
        frOnFoot = false;
        audio.StartEngine();
        frCarOut = true;
        frBay = set.bay[0] == set.curCar ? 0 : (set.bay[1] == set.curCar ? 1 : -1);
        camYaw = std::atan2(dir.x, dir.z);
        camY = p.y + 2.0f;
    } else {
        frOnFoot = true;
        frCarOut = false;
        frBay = -1;
        fr.Place(fr.Garage().ToWorld({0, 0.06f, 1.0f}), fr.BayYaw());
        fr.UpdateCamera(cam, world, 0.016f, true);
    }
    frEvent = -1;
    fromFree = false;
    screen = Screen::FreeRoam;
    fade = 1.0f;
    if (mk < 0) Message("WELCOME TO YOUR GARAGE", 2.5f);
}

WalkInput Game::ReadWalkInput() {
    WalkInput w;
    if (IsKeyDown(KEY_A) || IsKeyDown(KEY_LEFT)) w.turn -= 1;
    if (IsKeyDown(KEY_D) || IsKeyDown(KEY_RIGHT)) w.turn += 1;
    if (IsKeyDown(KEY_W) || IsKeyDown(KEY_UP)) w.move += 1;
    if (IsKeyDown(KEY_S) || IsKeyDown(KEY_DOWN)) w.move -= 1;
    w.run = IsKeyDown(KEY_LEFT_SHIFT) || IsKeyDown(KEY_SPACE);
    if (PadOk()) {
        float sx = GetGamepadAxisMovement(0, GAMEPAD_AXIS_LEFT_X), sy = GetGamepadAxisMovement(0, GAMEPAD_AXIS_LEFT_Y);
        if (std::fabs(sx) > 0.15f) w.turn = sx;
        if (std::fabs(sy) > 0.15f) w.move = -sy;
        if (IsGamepadButtonDown(0, GAMEPAD_BUTTON_RIGHT_FACE_LEFT)) w.run = true;
    }
    if (touchMode) {
        CarInput t = ReadTouchInput(CarInput());
        if (touchSteering) w.turn = t.steer;
        if (t.throttle > 0) w.move = 1;
        if (t.brake > 0) w.move = -1;
        if (t.handbrake > 0) w.run = true;
    }
    return w;
}

void Game::DrawBayCars(bool shadowPass) {
    if (!fr.Ready()) return;
    for (int b = 0; b < 2; ++b) {
        if (!BayShown(b) || bayModelCar[b] < 0) continue;
        Frame f{};
        f.pos = Vector3Add(fr.BayPos(b), {0, 0.70f, 0});
        f.rot = QuaternionFromAxisAngle({0, 1, 0}, fr.BayYaw());
        CarPose pose = PoseFromFrame(f, 0);
        if (shadowPass) {
            bayModel[b].Draw(rend, pose);
        } else {
            CarLook look;
            look.dirt = 0;
            bayModel[b].Draw(rend, pose, WHITE, &look);
        }
    }
}

void Game::UpdateFreeRoam(float dt) {
    auto touchPressed = [&](int b) { return touchMode && touchHeld[b] && !touchPrev[b]; };
    bool pausePressed = IsKeyPressed(KEY_ESCAPE) || IsKeyPressed(KEY_P) || IsKeyPressed(KEY_BACK) || (!IsWindowFocused() && opts.autotest <= 0) ||
                        (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_MIDDLE_RIGHT));
    frPrompt.clear();
    frAction = 0;
    if (frOnFoot) {
        WalkInput wi = opts.autotest > 0 ? WalkInput{0.0f, 0.0f, false} : ReadWalkInput();
        if (touchPressed(6)) pausePressed = true;
        std::vector<Solid> solids;
        auto carSolids = [&](Vector3 c, float yaw) {
            Vector3 f{std::sin(yaw), 0, std::cos(yaw)};
            for (int k = -1; k <= 1; ++k) {
                Vector3 p = Vector3Add(c, Vector3Scale(f, k * 1.3f));
                solids.push_back({p.x, p.z, 0.95f});
            }
        };
        for (int b = 0; b < 2; ++b)
            if (BayShown(b)) carSolids(fr.BayPos(b), fr.BayYaw());
        if (frCarOut) carSolids(car.pos, std::atan2(car.Fwd().x, car.Fwd().z));
        traffic.Update(world, fr.pos, nullptr, dt);
        std::vector<Vector3> ts;
        traffic.Solids(fr.pos, ts);
        for (const Vector3& q : ts) solids.push_back({q.x, q.z, q.y});
        fr.Walk(world, wi, dt, solids);
        fr.UpdateCamera(cam, world, dt, false);
        if (frCarOut) {
            // the parked car settles on its springs with the handbrake on
            CarInput park;
            park.brake = 1.0f;
            park.handbrake = 1.0f;
            StepCar(park, dt);
            car.impact = 0;
            car.landing = 0;
        }
        // what is within reach
        auto flatDist = [](Vector3 a, Vector3 b) { return std::sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z)); };
        if (flatDist(fr.pos, fr.KioskPos()) < 1.9f) {
            frPrompt = "USE KIOSK  -  SWAP CARS";
            frAction = 1;
        }
        for (int b = 0; b < 2 && !frAction; ++b) {
            if (!BayShown(b)) continue;
            Matrix xf = MatrixMultiply(MatrixRotateY(fr.BayYaw()), MatrixTranslate(fr.BayPos(b).x, fr.BayPos(b).y, fr.BayPos(b).z));
            Vector3 door = Vector3Transform({1.15f, 0, -0.1f}, xf), door2 = Vector3Transform({-1.15f, 0, -0.1f}, xf);
            if (std::min(flatDist(fr.pos, door), flatDist(fr.pos, door2)) < 1.6f) {
                frPrompt = std::string("DRIVE  ") + kCars[set.bay[b]].name;
                frAction = 2 + b;
            }
        }
        if (!frAction && frCarOut && flatDist(fr.pos, car.pos) < 3.0f) {
            frPrompt = std::string("GET IN  ") + kCars[set.curCar].name;
            frAction = 4;
        }
        if (!frAction) {
            int mk = fr.NearestMarker(fr.pos, 4.5f);
            if (mk >= 0) {
                frPrompt = std::string("START  ") + FreeRoam::EventName(fr.markers[mk].event);
                frAction = 10 + fr.markers[mk].event;
            }
        }
    } else {
        CarInput in = opts.autotest > 0 ? ai.Drive(car, world) : ReadDriveInput();
        if (opts.autotest > 0 && fr.InsideGarage(car.pos, 2.5f)) { in = CarInput{}; in.throttle = 0.45f; }  // straight out of the door
        if (touchMode && opts.autotest <= 0) in = ReadTouchInput(in);
        if (touchPressed(6)) pausePressed = true;
        if (IsKeyPressed(KEY_C) || touchPressed(7) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_RIGHT_FACE_UP))) {
            set.camMode = (set.camMode + 1) % 4;
            camNameTimer = 1.6f;
        }
        StepCar(in, dt);
        traffic.Update(world, car.pos, &car, dt);
        lastIdx = world.FindNearest(car.pos, lastIdx, 40);
        EmitCarFx(car, dt);
        CarFeedback();
        ChaseCamera(dt);
        bool resetPressed = IsKeyPressed(KEY_R) || touchPressed(8) || (PadOk() && IsGamepadButtonPressed(0, GAMEPAD_BUTTON_MIDDLE_LEFT));
        if (resetPressed || car.upsideTimer > 2.0f) {
            // set the car back on its wheels where it is
            Vector3 p = car.pos;
            p.y = world.Height(p.x, p.z) + 0.9f;
            if (fr.InsideGarage(p, 0.5f)) p.y = fr.Garage().pos.y + 0.8f;
            car.Reset(p, FlatNorm(car.Fwd()));
        }
        float kmh = car.SpeedKmh();
        int mk = fr.NearestMarker(car.pos, 7.0f);
        if (mk >= 0 && kmh < 40.0f) {
            frPrompt = std::string("START  ") + FreeRoam::EventName(fr.markers[mk].event);
            frAction = 10 + fr.markers[mk].event;
        } else if (kmh < 8.0f) {
            frPrompt = "GET OUT";
            frAction = 5;
        }
        if (kmh < 8.0f && (IsKeyPressed(KEY_F) || Tapped(ExitButton()))) frAction = 5, frPrompt = "GET OUT";
    }
    if (pausePressed) {
        screen = Screen::Pause;
        pauseSel = 0;
        MenuBeep();
        return;
    }
    bool act = frAction != 0 && InteractPressed();
    if (!frOnFoot && frAction == 5 && Tapped(ExitButton())) act = true;
    if (!act) return;
    ConfirmBeep();
    if (frAction == 1) {
        screen = Screen::Kiosk;
        kioskSel = set.bay[0];
        kioskMsgT = 0;
    } else if (frAction == 2 || frAction == 3) {
        int b = frAction - 2;
        SelectCar(set.bay[b]);
        car = Car();
        SetupCar(car);
        Vector3 p = Vector3Add(fr.BayPos(b), {0, 0.78f, 0});
        Vector3 f{std::sin(fr.BayYaw()), 0, std::cos(fr.BayYaw())};
        car.Reset(p, f);
        physAcc = 0;
        frCarOut = true;
        frBay = b;
        frOnFoot = false;
        audio.StartEngine();
        camYaw = fr.BayYaw();
        camY = p.y + 2.0f;
        lastIdx = world.FindNearest(p, 0, -1);
        audio.Pop(0.3f);
        Message(std::string(kCars[set.curCar].name) + "  -  DRIVE OUT THE DOOR", 2.5f);
    } else if (frAction == 4) {
        frOnFoot = false;
        audio.StartEngine();
        camYaw = std::atan2(car.Fwd().x, car.Fwd().z);
    } else if (frAction == 5) {
        // step out on the driver's side; parked back in its own bay it stays there
        Vector3 out = car.LocalToWorld({1.6f, 0, -0.2f});
        out.y = world.Height(out.x, out.z);
        if (fr.InsideGarage(out, 0.3f)) out.y = fr.Garage().pos.y + 0.06f;
        float yaw = std::atan2(car.Fwd().x, car.Fwd().z);
        fr.Place(out, yaw);
        frOnFoot = true;
        if (frBay >= 0) {
            Vector3 bp = fr.BayPos(frBay);
            float dx = car.pos.x - bp.x, dz = car.pos.z - bp.z;
            if (dx * dx + dz * dz < 4.0f * 4.0f) {
                frCarOut = false;
                frBay = -1;
                Message("PARKED IN THE GARAGE", 2.0f);
            }
        }
    } else if (frAction >= 10) {
        // start the event at this marker in the current car
        frEvent = frAction - 10;
        if (frOnFoot && !frCarOut) SelectCar(set.curCar);
        if (frEvent == FreeRoam::kEvRally) {
            fromFree = true;
            mode = Mode::Rally;
            raceMode = true;
            screen = Screen::StageSelect;
            stageSel = 0;
            return;
        }
        Mode m = frEvent == FreeRoam::kEvStreet ? Mode::Street : (frEvent == FreeRoam::kEvCircuit ? Mode::Track : Mode::Drift);
        int ev = frEvent;
        StartEvent(m);
        frEvent = ev;
        fromFree = true;
    }
}

void Game::DrawFreeRoam() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    auto cased = [&](const std::string& t) { return set.retro ? t : Sentence(t); };
    // labels over the event markers in view
    Vector3 cf = Vector3Normalize(Vector3Subtract(cam.target, cam.position));
    bool camIndoors = fr.InsideGarage(cam.position, 0.0f);  // walls hide the markers from in here
    for (const EventMarker& m : fr.markers) {
        if (camIndoors) break;
        Vector3 p = Vector3Add(m.pos, {0, 4.0f, 0});
        Vector3 rel = Vector3Subtract(p, cam.position);
        float dist = Vector3Length(rel);
        if (dist > 400.0f || Vector3DotProduct(rel, cf) < 0.3f * dist) continue;
        Vector2 sp = GetWorldToScreen(p, cam);
        float a = Sat((400.0f - dist) / 80.0f);
        // a slim pin over the place: name, how far, a stem down to it
        float size = Clampf(32.0f - dist * 0.03f, 22.0f, 30.0f);
        Color mc = FreeRoam::EventColor(m.event);
        char b[48];
        if (set.mph) std::snprintf(b, sizeof(b), dist > 160 ? "%.1f mi" : "%.0f yd", dist > 160 ? dist / 1609.0f : dist * 1.094f);
        else std::snprintf(b, sizeof(b), "%d m", (int)dist);
        std::string nm = cased(FreeRoam::EventName(m.event));
        float tw = std::max(hud.Measure(nm, size), hud.Measure(b, 20)) + 34 * s, th = (size + 32) * s;
        Rectangle r{sp.x - tw * 0.5f, sp.y - th - 26 * s, tw, th};
        DrawLineEx({sp.x, r.y + th}, sp, 2 * s, WithAlpha(WHITE, a * 0.7f));
        DrawRectangleRec(r, Color{12, 15, 18, (unsigned char)(190 * a)});
        DrawRectangleRec({r.x, r.y, 5 * s, r.height}, WithAlpha(mc, a));
        hud.Text(nm, r.x + 17 * s, r.y + 5 * s, size, WithAlpha(WHITE, a), Align::Left, false);
        hud.Text(b, r.x + 17 * s, r.y + (size + 7) * s, 20, WithAlpha(WHITE, a * 0.75f), Align::Left, false);
    }
    // top bar: mode, credits, car
    DrawRectangleGradientV(0, 0, (int)W, (int)(150 * s), Color{8, 11, 13, 120}, Color{8, 11, 13, 0});
    hud.Text(set.retro ? "DUSTLINE BAY" : "Dustline Bay", 48 * s, 30 * s, 44, WHITE);
    hud.Text(frOnFoot ? (set.retro ? "ON FOOT" : "On foot") : cased(kCars[set.curCar].name), 50 * s, 80 * s, 24, Color{232, 233, 229, 230});
    char cb[96];
    std::snprintf(cb, sizeof(cb), "%d credits", credits);
    hud.Text(cb, 50 * s, 110 * s, 24, Color{232, 233, 229, 230});
    {
        HudData d;
        d.roam = true;
        d.length = 1.0f;
        d.carPos = frOnFoot ? fr.pos : car.pos;
        d.carFwd = frOnFoot ? Vector3{std::sin(fr.yaw), 0, std::cos(fr.yaw)} : car.Fwd();
        for (const EventMarker& m : fr.markers)
            if (d.poiCount < 5) { d.poi[d.poiCount] = m.pos; d.poiColor[d.poiCount++] = FreeRoam::EventColor(m.event); }
        d.poi[d.poiCount] = fr.Garage().pos; d.poiColor[d.poiCount++] = WHITE;
        hud.DrawMinimap(d, world);
        if (!frOnFoot) {
            d.speedKmh = MphOr(car.SpeedKmh());
            d.unit = SpeedUnit();
            d.rpm = car.rpm; d.redline = car.redline; d.boost = car.boost; d.gear = car.gear; d.manual = set.manual;
            d.touch = touchMode;
            if (touchMode) hud.DrawSpeedo(d, {W * 0.5f, H - (set.retro ? 128 : 62) * s}, set.retro ? 0.72f : 0.78f);
            else hud.DrawSpeedo(d, set.retro ? Vector2{W - 200 * s, H - 190 * s} : Vector2{W - 296 * s, H - 72 * s}, 1.0f);
        }
    }
    if (msgTimer > 0) hud.Text(cased(msg), W * 0.5f, H * 0.2f, 38, WithAlpha(WHITE, Sat(msgTimer)), Align::Center);
    if (!frPrompt.empty()) {
        Rectangle r = PromptButton();
        DrawRectangleRec(r, Color{12, 15, 18, 215});
        DrawRectangleRec({r.x, r.y + r.height - 5 * s, r.width, 5 * s}, Hud::kSignal);
        const char* key = touchMode ? "TAP" : (frOnFoot ? "E" : "F");
        std::string text = frPrompt;
        for (size_t k; (k = text.find("  ")) != std::string::npos;) text.erase(k, 1);
        text = cased(text);
        float kw = hud.Measure(key, 26) + 26 * s, tw = hud.Measure(text, 30), x = r.x + (r.width - kw - 18 * s - tw) * 0.5f, cy = r.y + r.height * 0.5f - 2 * s;
        DrawRectangleRec({x, cy - 21 * s, kw, 42 * s}, WHITE);
        hud.Text(key, x + kw * 0.5f, cy - 13 * s, 26, Color{16, 19, 22, 255}, Align::Center, false);
        hud.Text(text, x + kw + 18 * s, cy - 15 * s, 30, WHITE, Align::Left, false);
    }
    if (touchMode && !frOnFoot && car.SpeedKmh() < 8.0f && frAction != 5) {
        Rectangle r = ExitButton();
        DrawRectangleRec(r, Color{12, 15, 18, 200});
        hud.Text(set.retro ? "GET OUT" : "Get out", r.x + r.width * 0.5f, r.y + 20 * s, 26, WHITE, Align::Center, false);
    }
    if (!touchMode) {
        const char* help = frOnFoot ? "W S walk    A D turn    Shift run    E use    Esc pause"
                                    : "Drive to a marker to start an event    F get out    C camera    R reset    Esc pause";
        hud.Text(help, 48 * s, H - 48 * s, 21, Color{232, 233, 229, 190}, Align::Left);
    } else if (frOnFoot) {
        hud.Text("Steer to turn    Gas to walk    Hand to run", 320 * s, H - 300 * s, 22, Color{255, 255, 255, 150}, Align::Center, false);
    }
}

void Game::UpdateKiosk(float dt) {
    fr.UpdateCamera(cam, world, dt, false);
    if (kioskMsgT > 0) kioskMsgT -= dt;
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    if (Up()) { kioskSel = (kioskSel + kCarCount - 1) % kCarCount; MenuBeep(); }
    if (Down()) { kioskSel = (kioskSel + 1) % kCarCount; MenuBeep(); }
    int tap = TapIndex(kCarCount, 60 * s, 170 * s, 640 * s);
    if (tap >= 0) { kioskSel = tap; MenuBeep(); }
    Rectangle bay1{740 * s, H - 250 * s, 300 * s, 70 * s}, bay2{1060 * s, H - 250 * s, 300 * s, 70 * s};
    Rectangle buy{740 * s, H - 250 * s, 620 * s, 70 * s}, close{W - 260 * s, 40 * s, 220 * s, 64 * s};
    bool own = owned[kioskSel];
    auto putInBay = [&](int b) {
        int other = 1 - b;
        int id = kioskSel;
        if (set.bay[b] == id) return;
        // a bay change takes back the car that came out of it
        if (frCarOut && (frBay == b || (frBay == other && set.bay[other] == id))) {
            frCarOut = false;
            frBay = -1;
            kioskMsg = "YOUR CAR WAS RETURNED TO STORAGE";
        } else {
            kioskMsg = std::string(kCars[id].name) + "  MOVED TO BAY " + std::to_string(b + 1);
        }
        if (set.bay[other] == id) set.bay[other] = set.bay[b];
        set.bay[b] = id;
        kioskMsgT = 2.5f;
        RefreshBays();
        SaveSave();
        audio.Pop(0.4f);
    };
    if (own) {
        if (IsKeyPressed(KEY_ONE) || IsKeyPressed(KEY_ENTER) || Tapped(bay1)) putInBay(0);
        if (IsKeyPressed(KEY_TWO) || Tapped(bay2)) putInBay(1);
    } else if (IsKeyPressed(KEY_ENTER) || IsKeyPressed(KEY_B) || Tapped(buy)) {
        if (credits >= kCars[kioskSel].price) {
            credits -= kCars[kioskSel].price;
            owned[kioskSel] = true;
            kioskMsg = std::string("BOUGHT  ") + kCars[kioskSel].name + "  -  PUT IT IN A BAY TO DRIVE IT";
            ConfirmBeep();
            SaveSave();
        } else {
            kioskMsg = "NOT ENOUGH CREDITS  -  WIN EVENTS TO EARN MORE";
            audio.Beep(220, 0.15f, 0.2f);
        }
        kioskMsgT = 2.5f;
    }
    if (Back() || Tapped(close) || IsKeyPressed(KEY_E)) {
        MenuBeep();
        screen = Screen::FreeRoam;
    }
}

void Game::DrawKiosk() {
    float s = hud.Scale();
    float W = (float)GetScreenWidth(), H = (float)GetScreenHeight();
    auto cased = [&](const std::string& t) { return set.retro ? t : Sentence(t); };
    const Color soft{232, 233, 229, 200}, plate{12, 15, 18, 200};
    DrawRectangleGradientH(0, 0, (int)(W * 0.55f), (int)H, Color{8, 11, 13, 245}, Color{8, 11, 13, 200});
    DrawRectangleGradientH((int)(W * 0.55f), 0, (int)(W * 0.45f) + 1, (int)H, Color{8, 11, 13, 200}, Color{8, 11, 13, 120});
    hud.Text(set.retro ? "YOUR CARS" : "Your cars", 60 * s, 40 * s, 72, WHITE);
    char cb[64];
    std::snprintf(cb, sizeof(cb), "%d credits", credits);
    hud.Text(cb, 64 * s, 118 * s, 28, soft);
    for (int i = 0; i < kCarCount; ++i) {
        Rectangle row{60 * s, 170 * s + i * 58 * s, 640 * s, 48 * s};
        bool sel = i == kioskSel;
        if (sel) hud.Slab(Rectangle{-30 * s, row.y - 3 * s, row.x + row.width + 30 * s, row.height + 6 * s}, Hud::kSignal);
        DrawRectangleRec({row.x + 4 * s, row.y + 10 * s, 28 * s, 28 * s}, Liveries()[paint[i]].body);
        hud.Text(cased(kCars[i].name), row.x + 46 * s, row.y + 8 * s, 32, WHITE, Align::Left, false);
        std::string tag;
        Color tc = sel ? WHITE : soft;
        if (set.bay[0] == i) tag = "Bay 1";
        else if (set.bay[1] == i) tag = "Bay 2";
        else if (owned[i]) tag = "In storage";
        else { tag = std::to_string(kCars[i].price) + " credits"; if (!sel && credits < kCars[i].price) tc = Color{232, 233, 229, 110}; }
        hud.Text(tag, row.x + row.width - 20 * s, row.y + 11 * s, 26, tc, Align::Right, false);
    }
    const CarDef& c = kCars[kioskSel];
    float x = 780 * s, y = 170 * s;
    hud.Text(cased(c.name), x, y, 64, WHITE);
    hud.Text(cased(kClassNames[c.cls]), x + 3 * s, y + 72 * s, 26, soft);
    hud.Text(kClassBlurb[c.cls], x + 3 * s, y + 106 * s, 24, soft);
    static const char* kStat[4] = {"Power", "Lightness", "Grip", "Slide"};
    float stats[4] = {kClassStats[c.cls][0] * c.power, kClassStats[c.cls][1], kClassStats[c.cls][2] * c.grip, kClassStats[c.cls][3]};
    for (int k = 0; k < 4; ++k) {
        float yy = y + 170 * s + k * 46 * s;
        hud.Text(kStat[k], x + 3 * s, yy, 26, WHITE);
        DrawRectangleRec({x + 180 * s, yy + 11 * s, 420 * s, 6 * s}, Color{255, 255, 255, 50});
        DrawRectangleRec({x + 180 * s, yy + 11 * s, 420 * s * Sat(stats[k]), 6 * s}, WHITE);
    }
    auto button = [&](Rectangle r, const std::string& t, bool on) {
        DrawRectangleRec(r, on ? Hud::kSignal : plate);
        hud.Text(t, r.x + r.width * 0.5f, r.y + r.height * 0.5f - 16 * s, 32, on ? WHITE : soft, Align::Center, false);
    };
    if (owned[kioskSel]) {
        button({740 * s, H - 250 * s, 300 * s, 70 * s}, set.bay[0] == kioskSel ? "In bay 1" : "Put in bay 1", set.bay[0] != kioskSel);
        button({1060 * s, H - 250 * s, 300 * s, 70 * s}, set.bay[1] == kioskSel ? "In bay 2" : "Put in bay 2", set.bay[1] != kioskSel);
    } else {
        button({740 * s, H - 250 * s, 620 * s, 70 * s}, "Buy for " + std::to_string(c.price) + " credits", credits >= c.price);
    }
    button({W - 260 * s, 40 * s, 220 * s, 64 * s}, "Close", false);
    if (kioskMsgT > 0) {
        std::string m = kioskMsg;
        for (size_t k; (k = m.find("  ")) != std::string::npos;) m.erase(k, 1);
        hud.Text(cased(m), 740 * s, H - 160 * s, 30, WithAlpha(WHITE, Sat(kioskMsgT)), Align::Left);
    }
    hud.Text(touchMode ? "Tap a car, then a bay. Two cars fit in the garage." : "Up and down choose    1 or 2 put in bay    Enter buy    Esc close", 60 * s, H - 56 * s, 22, soft, Align::Left);
}

// Drift scoring: points flow while the car is sideways at speed on the course; the combo multiplier climbs the
// longer a chain lasts. A short pause banks the chain; a wall or the grass loses it.
void Game::UpdateDrift(float dt) {
    if (driftFlash > 0) driftFlash -= dt;
    float speed = Vector3Length(car.vel);
    Vector3 vf = FlatNorm(car.vel), ff = FlatNorm(car.Fwd());
    float ang = 0;
    if (speed > 4.0f && Vector3DotProduct(car.vel, car.Fwd()) > 0)
        ang = std::acos(Clampf(vf.x * ff.x + vf.z * ff.z, -1.0f, 1.0f)) * RAD2DEG;
    driftAngle = Damp(driftAngle, ang, 10.0f, dt);
    float road = 0;
    for (auto& w : car.wh) road += w.road * 0.25f;
    bool sideways = ang > 12.0f && ang < 100.0f && speed > 8.0f && road > 0.4f;
    if (sideways) {
        driftActive = true;
        driftChainT = 0;
        driftCombo += (ang - 8.0f) * speed * dt * 0.5f * driftMult;
        driftMultT += dt;
        if (driftMultT > 2.2f && driftMult < 5) {
            ++driftMult;
            driftMultT = 0;
            audio.Beep(700 + 120 * driftMult, 0.06f, 0.15f);
        }
    } else if (driftActive) {
        driftChainT += dt;
        if (driftChainT > 1.3f) BankDrift();
    }
    if (driftActive && (car.impact > 4.0f || (road < 0.25f && speed > 6.0f))) {
        Message(car.impact > 4.0f ? "HIT THE WALL  -  COMBO LOST" : "OFF COURSE  -  COMBO LOST", 1.6f);
        driftCombo = 0;
        driftMult = 1;
        driftMultT = 0;
        driftActive = false;
    }
}

void Game::BankDrift() {
    if (driftCombo >= 1.0f) {
        driftScore += driftCombo;
        char b[48];
        std::snprintf(b, sizeof(b), "+%d", (int)driftCombo);
        Message(b, 1.2f);
        driftFlash = 1.0f;
    }
    driftCombo = 0;
    driftMult = 1;
    driftMultT = 0;
    driftActive = false;
    driftChainT = 0;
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

// Handling rig: measures each car on uniform surfaces (a flat map with collisions off) so the tyre model
// can be tuned against numbers: acceleration, braking, steady cornering, a handbrake turn and steering response.
int RunHandlingTest() {
    SetTraceLogLevel(LOG_WARNING);
    World w;
    w.Generate(Stages()[StageOfKind(kDriftStage)], false);
    struct Surf { const char* name; float mu, loose; };
    const Surf surfs[] = {{"tarmac", 1.20f, 0.0f}, {"gravel", 1.00f, 1.0f}, {"snow", 0.74f, 1.0f}, {"grass", 0.68f, 1.0f}};
    const char* cls[3] = {"4WD", "FWD", "RWD"};
    Theme th = *w.theme;
    w.theme = &th;
    Vector3 start{0, 0, 0};
    auto fresh = [&](int c, bool classic) {
        Car car;
        car.ApplyClass(c);
        car.SetClassic(classic);
        car.noCollide = true;
        Vector3 p = start;
        p.y = w.Height(p.x, p.z) + 0.75f;
        car.Reset(p, {0, 0, 1});
        for (int i = 0; i < 120; ++i) { CarInput in; in.hold = true; car.Step(in, w, kPhysDt, true, true); }
        return car;
    };
    auto run = [&](Car& car, float secs, const std::function<CarInput(const Car&, float)>& drive) {
        for (float t = 0; t < secs; t += kPhysDt) car.Step(drive(car, t), w, kPhysDt, true, true);
    };
    // gearbox: drive in manual on the limiter in first, switch to automatic, and the car must change up
    th.roadGrip = th.offGrip = 1.2f;
    th.roadLoose = th.offLoose = 0.0f;
    for (int c = 0; c < 3; ++c) {
        Car car = fresh(c, true);
        for (float t = 0; t < 3; t += kPhysDt) { CarInput in; in.throttle = 1; car.Step(in, w, kPhysDt, true, false); }
        int manualGear = car.gear;
        for (float t = 0; t < 8; t += kPhysDt) { CarInput in; in.throttle = 1; car.Step(in, w, kPhysDt, true, true); }
        std::printf("gearbox %s: manual held gear %d at %.0f rpm, then automatic reached gear %d at %.0f km/h  %s\n", cls[c], manualGear, car.rpm,
                    car.gear, car.SpeedKmh(), car.gear >= 3 ? "OK" : "FAIL");
    }
    std::printf("%-7s %-4s %7s %8s %7s %7s %7s %8s %8s\n", "surface", "car", "0-100", "100-0 m", "lat g", "beta", "hb deg", "hb loss", "yaw t63");
    for (int classic = 1; classic >= 0; --classic) {
        std::printf("--- %s handling\n", classic ? "classic" : "sim");
        for (const Surf& sf : surfs) {
            th.roadGrip = th.offGrip = sf.mu;
            th.roadLoose = th.offLoose = sf.loose;
            for (int c = 0; c < 3; ++c) {
                // 0-100 km/h
                Car car = fresh(c, classic);
                float t100 = -1;
                for (float t = 0; t < 30; t += kPhysDt) {
                    CarInput in; in.throttle = 1;
                    car.Step(in, w, kPhysDt, true, true);
                    if (car.SpeedKmh() >= 100) { t100 = t; break; }
                }
                // 100-0: stopping distance from 100 km/h
                float dist = 0;
                {
                    Vector3 p0 = car.pos;
                    for (float t = 0; t < 20 && car.SpeedKmh() > 1.0f; t += kPhysDt) {
                        CarInput in; in.brake = 1;
                        car.Step(in, w, kPhysDt, true, true);
                    }
                    dist = Vector3Distance(car.pos, p0);
                }
                // steady cornering: full lock held at 70 km/h by a speed controller, measure lateral g and body slip
                car = fresh(c, classic);
                run(car, 8, [](const Car& k, float) { CarInput in; in.throttle = k.SpeedKmh() < 70 ? 1.0f : 0.0f; return in; });
                float latG = 0, beta = 0; int n = 0;
                run(car, 6, [&](const Car& k, float t) {
                    CarInput in;
                    in.steer = getenv("RIGSTEER") ? (float)std::atof(getenv("RIGSTEER")) : 0.75f;
                    float v = k.SpeedKmh();
                    float b = std::fabs(std::atan2(Vector3DotProduct(k.vel, k.Right()), std::max(0.5f, Vector3DotProduct(k.vel, k.Fwd())))) * RAD2DEG;
                    in.throttle = b > 14.0f ? 0.0f : Clampf((70 - v) * 0.15f + 0.3f, 0, 1);  // lift when the tail steps out
                    if (b > 20.0f) in.steer = -0.3f;  // and catch it
                    if (t > 3) {
                        Vector3 f = k.Fwd(), r = k.Right();
                        float sp = Vector3Length(k.vel);
                        float yaw = k.angVel.y;
                        latG += std::fabs(yaw * sp) / kGravity;
                        beta += std::fabs(std::atan2(Vector3DotProduct(k.vel, r), std::max(0.5f, Vector3DotProduct(k.vel, f)))) * RAD2DEG;
                        ++n;
                    }
                    return in;
                });
                latG /= std::max(n, 1); beta /= std::max(n, 1);
                // handbrake turn from 60 km/h: how far the car rotates in 1.5 s, and the speed it costs
                car = fresh(c, classic);
                run(car, 6, [](const Car& k, float) { CarInput in; in.throttle = k.SpeedKmh() < 60 ? 1.0f : 0.0f; return in; });
                Vector3 f0 = car.Fwd();
                float v0 = car.SpeedKmh();
                run(car, 1.5f, [](const Car&, float t) { CarInput in; in.steer = 1; in.handbrake = t < 0.8f ? 1.0f : 0.0f; return in; });
                Vector3 f1 = car.Fwd();
                float hb = std::acos(Clampf(f0.x * f1.x + f0.z * f1.z, -1, 1)) * RAD2DEG;
                float hbLoss = v0 - car.SpeedKmh();
                // step steer at 100 km/h: time to 63% of the settled yaw rate
                car = fresh(c, classic);
                run(car, 12, [](const Car& k, float) { CarInput in; in.throttle = k.SpeedKmh() < 100 ? 1.0f : 0.3f; return in; });
                std::vector<float> yr;
                run(car, 2.0f, [&](const Car& k, float) { yr.push_back(std::fabs(k.angVel.y)); CarInput in; in.steer = 0.3f; in.throttle = 0.4f; return in; });
                float settled = 0;
                for (size_t i = yr.size() * 3 / 4; i < yr.size(); ++i) settled += yr[i];
                settled /= std::max<size_t>(1, yr.size() - yr.size() * 3 / 4);
                float t63 = -1;
                for (size_t i = 0; i < yr.size(); ++i) if (yr[i] >= 0.63f * settled) { t63 = i * kPhysDt; break; }
                std::printf("%-7s %-4s %6.2fs %7.1fm %6.2fg %6.1f%c %6.0f%c %6.0fkm %7.2fs\n", sf.name, cls[c], t100, dist, latG, beta, 'd', hb, 'd', hbLoss, t63);
            }
        }
    }
    return 0;
}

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
        float stuckT = 0;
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
            stuckT = Vector3Length(c.vel) < 1.5f && t > 3 ? stuckT + kPhysDt : 0.0f;
            if (c.upsideTimer > 2 || stuckT > 3.5f || !std::isfinite(c.pos.y)) {
                if (std::getenv("DL_DEBUG") && resets < 6)
                    std::printf("  solo reset t=%.1f prog=%.0f pos=(%.0f,%.0f) upside=%.1f h=%.1f\n", t, prog, c.pos.x, c.pos.z, c.upsideTimer, c.pos.y - w.Height(c.pos.x, c.pos.z));
                stuckT = 0;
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
        if (!ok) {
            const TrackSample& ts = w.Sample(last);
            std::printf("         stopped at %.0fm: speed %.1f, %.1fm off the centre line, heading %.2f to the road, gear %d\n", prog,
                        Vector3Length(c.vel), Vector3DotProduct(Vector3Subtract(c.pos, ts.pos), ts.right), Vector3DotProduct(c.Fwd(), ts.tan), c.gear);
        }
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
                    if (std::getenv("DL_DEBUG")) {
                        float dd, lat;
                        w.TrackCoords(c.pos, last[i], dd, lat);
                        int kind = -1;
                        float best = 99;
                        w.ForEachObstacleNear(c.pos.x, c.pos.z, 4.0f, [&](const Obstacle& o) {
                            float q = std::hypot(o.x - c.pos.x, o.z - c.pos.z) - o.r;
                            if (q < best) { best = q; kind = (int)o.kind; }
                        });
                        std::printf("  reset car %d t=%.1f prog=%.0f upside=%.1f stuck=%.1f lat=%.1f obs=%d@%.1f h=%.1f\n", i, t, prog[i], c.upsideTimer,
                                    stuck[i], lat, kind, best, c.pos.y - w.Height(c.pos.x, c.pos.z));
                    }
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
        else if (a == "--mapdump") o.mapdump = next("maps");
        else if (a == "--handling") o.handling = true;
        else if (a == "--autotest") o.autotest = (float)std::atof(next("50"));
        else if (a == "--shots") o.shots = next("shot");
        else if (a == "--stage") o.stage = std::max(0, std::atoi(next("1")) - 1);
        else if (a == "--width") o.width = std::max(640, std::atoi(next("1600")));
        else if (a == "--height") o.height = std::max(360, std::atoi(next("900")));
        else if (a == "--fullscreen") o.fullscreen = true;
        else if (a == "--touch") o.touch = true;
        else if (a == "--modern") o.style = 0;
        else if (a == "--race") o.mode = 1;
        else if (a == "--wreck") o.wreck = true;
        else if (a == "--screen") o.screen = next("garage");
        else if (a == "--class") o.carClass = std::atoi(next("0"));
        else if (a == "--tod") o.tod = std::atoi(next("0"));
        else if (a == "--trial") o.mode = 0;
        else if (a == "--beauty") { o.beauty = next("40,0,1.6,0,0,60"); if (o.autotest <= 0) o.autotest = 1; }
        else if (a == "--event") o.event = next("street");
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
    if (!o.mapdump.empty()) {
        // writes the plan of every hand-designed stage (heights, water, ground colours, roads, buildings) for tools/mapsheet.py
        SetTraceLogLevel(LOG_WARNING);
        int n = 0;
        for (size_t s = 0; s < Stages().size(); ++s) {
            if (!FindDesign(Stages()[s].name)) continue;
            World w;
            w.Generate(Stages()[s], false);
            std::string dir = o.mapdump + "/" + std::to_string(s + 1);
            std::filesystem::create_directories(dir);
            bool ok = w.ExportPlan(dir.c_str());
            std::printf("%-18s %s  %s\n", Stages()[s].name, ok ? "OK  " : "FAIL", dir.c_str());
            n += ok;
        }
        return n > 0 ? 0 : 1;
    }
    if (o.handling) return RunHandlingTest();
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
