// Dustline Rally (Godot) - the game itself as one Godot node: the generated world, cars, rivals, traffic, people and
// the rules of each mode run in the shared C++ code; Godot draws, lights and plays the result. Scripts feed input in,
// call tick() once a frame and read the camera and hud() back.
#pragma once

#include "bridge.hpp"

#include "ai.hpp"
#include "audio.hpp"
#include "car.hpp"
#include "carmodel.hpp"
#include "crowd.hpp"
#include "freeroam.hpp"
#include "traffic.hpp"
#include "world.hpp"

#include <memory>

namespace dlg {

class EngineStream;

class EnginePlayback : public godot::AudioStreamPlayback {
    GDCLASS(EnginePlayback, godot::AudioStreamPlayback)
public:
    std::shared_ptr<rally::AudioEngine> engine;
    bool playing = false;
    void _start(double) override { playing = true; }
    void _stop() override { playing = false; }
    bool _is_playing() const override { return playing; }
    int32_t _get_loop_count() const override { return 0; }
    double _get_playback_position() const override { return 0; }
    void _seek(double) override {}
    int32_t _mix(godot::AudioFrame* buffer, float rate_scale, int32_t frames) override;
protected:
    static void _bind_methods() {}
private:
    std::vector<float> tmp;
    float last = 0;
    double frac = 0;
};

// the game's own sound engine (the owner's recorded engine, tyres, crashes, crowd, music) as a Godot audio stream
class EngineStream : public godot::AudioStream {
    GDCLASS(EngineStream, godot::AudioStream)
public:
    std::shared_ptr<rally::AudioEngine> engine;
    godot::Ref<godot::AudioStreamPlayback> _instantiate_playback() const override;
    godot::String _get_stream_name() const override { return "Dustline"; }
    double _get_length() const override { return 0; }
    bool _is_monophonic() const override { return true; }
protected:
    static void _bind_methods() {}
};

class GameCore : public godot::Node3D {
    GDCLASS(GameCore, godot::Node3D)
public:
    GameCore();
    ~GameCore();

    // what there is to play
    godot::Array stages() const;
    godot::Array cars() const;

    void set_material(const godot::String& slot, const godot::Ref<godot::Material>& m);
    // mode: "free", "race", "trial" or "drift". time_of_day: 0 the stage's own, 1 golden hour, 2 dusk
    void load_stage(int stage, int time_of_day);
    void start(const godot::String& mode);
    godot::Dictionary theme() const;
    godot::Array lights() const;
    godot::Array markers() const;

    void set_drive_input(float steer, float throttle, float brake, float handbrake);
    void shift(int dir);
    void set_walk_input(float turn, float move, bool run);
    void set_option(const godot::String& name, const godot::Variant& v);
    bool interact();           // does what the prompt offers; true if something happened
    void recover();
    void next_camera();
    void skip_intro() { if (state == Countdown && countdown > 4.0f) { countdown = 4.0f; } }
    void set_bay_car(int bay, int id);
    void teleport(float dist, float lateral);   // capture tool: stand the car on the road here

    void tick(double dt);
    godot::Dictionary hud() const;
    godot::Array standings() const;
    godot::Array wheels() const;                // for dust and smoke: where, how hard and what each tyre is doing
    godot::Transform3D camera_transform() const;
    float camera_fov() const { return cam.fovy; }
    godot::Transform3D car_transform() const { return ToGodot(car.Transform()); }
    godot::Vector3 car_velocity() const { return ToGodot(car.vel); }
    godot::Ref<godot::AudioStream> audio_stream();
    void set_paused(bool p) { audio->SetPaused(p); }
    void set_music(float v) { audio->SetMusic(v); }
    void set_volume(float v) { audio->SetMaster(v); }
    void beep(float f, float d, float v) { audio->Beep(f, d, v); }
    godot::Ref<godot::Image> decal_image();
    float ground_height(float x, float z) const { return loaded >= 0 ? world.Height(x, z) : 0.0f; }
    godot::Ref<godot::Image> ground_image() const;   // height, distance to the road, grass amount
    godot::Ref<godot::Image> ground_colors() const;
    float ground_half() const { return world.GridHalf(); }
    godot::PackedVector2Array map_line() const;      // the road's centre line for the mini map

protected:
    static void _bind_methods();
    void _notification(int what);

private:
    enum State { Idle, OnFoot, FreeDrive, Countdown, Racing, Finished };
    enum GameMode { Free, Race, Trial, Drift };
    struct Opponent {
        rally::Car car;
        rally::AiDriver ai;
        rally::CarInput in;
        int lastIdx = 0, personality = 0;
        float progress = 0, basePace = 0.95f, stuck = 0, offTimer = 0, finishTime = 0;
        bool finished = false;
    };

    void SelectCar(int id);
    void SetupCar(rally::Car& c) const;
    void RefreshBays();
    void PlaceForRace();
    void SetupOpponents();
    void RecoverOpponent(Opponent& o);
    void UpdateOpponents(float dt, bool hold);
    void PostOpponents(float dt, bool hold);
    void TrackProgress(const rally::Car& c, int& last, float& prog) const;
    void Step(const rally::CarInput& in, float dt);
    void UpdateFree(float dt);
    void UpdateRace(float dt);
    void UpdateDrift(float dt);
    void BankDrift();
    void Feedback();
    void ChaseCamera(float dt);
    void FinishCamera(float dt);
    void UpdateAudio();
    void Say(const std::string& s, float secs);
    int Laps() const { return mode == Race ? (stageKind == rally::kCircuitStage ? 3 : 2) : (mode == Drift ? 2 : 1); }
    float RaceLength() const { return world.TrackLength() * Laps(); }
    int Position() const;
    rally::CarPose Pose(const rally::Car& c, int slot) const;
    rally::CarPose Parked(int bay) const;
    void DrawScene(float dt);
    void BuildWorldInstances();
    void ClearInstances();
    void Kick(float y, float z) { kickYv += y * 9.0f; kickZv += z * 9.0f; }

    rally::World world;
    rally::FreeRoam fr;
    rally::Traffic traffic;
    rally::Crowd crowd;
    rally::Renderer rend;
    rally::CarModel model, bayModel[2], oppModel[5];
    int bayModelCar[2] = {-1, -1};
    int oppLivery = -1, modelCar = -1;
    int curCar = 0, bay[2] = {0, 1};
    rally::Car car;
    rally::AiDriver ai;
    rally::CarInput input;
    rally::WalkInput walk;
    std::vector<Opponent> opps;
    std::shared_ptr<rally::AudioEngine> audio;
    std::vector<Vector3> flashes;

    int loaded = -1, loadedTod = -1, stageKind = 0;
    State state = Idle;
    GameMode mode = Free;
    bool autoDrive = false, manual = false, assists = true, frCarOut = false;
    int frBay = -1, frAction = 0;
    std::string prompt, message;
    float msgT = 0, time = 0, physAcc = 0, countdown = 0, raceTime = 0, finalTime = 0, progress = 0, wrongT = 0;
    int lastIdx = 0, lastBeep = 99, finishPos = 0, lapShown = 0;
    float driftScore = 0, driftCombo = 0, driftMultT = 0, driftChainT = 0, driftAngle = 0;
    int driftMult = 1;
    bool driftActive = false;
    int lastBackfires = 0, lastCrackles = 0, lastShifts = 0;
    float exhaust = 0, flame = 0, brakeHeat[4] = {0, 0, 0, 0};
    Vector3 head{}, prevVel{};
    float dirt = 0;

    Camera3D cam{};
    int camMode = 0;
    float camYaw = 0, camY = 0, shake = 0, kickY = 0, kickYv = 0, kickZ = 0, kickZv = 0;

    // one drawn thing: a mesh in the scene. Slots are reused from frame to frame in drawing order
    struct Inst {
        godot::RID rid;
        MatSlot slot = kSlotCount;
        Color tint{0, 0, 0, 0};
        float dirt = -1;
        bool visible = false;
    };
    std::unordered_map<unsigned, std::vector<Inst>> pool;
    std::vector<godot::RID> worldInst;
    godot::Ref<godot::Material> mats[kSlotCount];
};

}  // namespace dlg
