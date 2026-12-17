// Dustline Rally - head-up display and UI text helpers.
#pragma once

#include "common.hpp"
#include "world.hpp"
#include <string>

namespace rally {

struct HudNote {
    const PaceNote* note = nullptr;
    float distance = 0;
};

struct HudData {
    float speedKmh = 0, rpm = 0, redline = 7800, boost = 0;  // speedKmh holds the speed in the chosen unit
    const char* unit = "MPH";
    int gear = 1;
    bool manual = false;
    float time = 0, penalty = 0;
    float progress = 0, length = 1;
    float damage = 0;
    bool hasDelta = false;
    float delta = 0;
    int splitsPassed = 0;
    float splitTimes[3] = {0, 0, 0};
    float splitDeltas[3] = {0, 0, 0};
    bool splitHasDelta[3] = {false, false, false};
    float splitFlash = 0;
    HudNote notes[3];
    int noteCount = 0;
    bool showNotes = true;
    bool wrongWay = false, offStage = false;
    std::string message;
    float messageAlpha = 0;
    Vector3 carPos{}, carFwd{0, 0, 1};
    bool hasGhost = false;
    Vector3 ghostPos{};
    const char* cameraName = "";
    float cameraNameAlpha = 0;
    bool touch = false;  // touch-screen layout (pedals occupy the bottom corners)
    // race against rivals
    bool race = false;
    int position = 0, cars = 0, lap = 0, laps = 0;
    struct Standing {
        std::string name;
        Color color{};
        float gap = 0;  // seconds to the player (+ ahead)
        bool player = false, finished = false;
    };
    Standing standings[8];
    Vector3 rivalPos[8] = {};
    Color rivalColor[8] = {};
    int rivalCount = 0;
};

enum class Align { Left, Center, Right };

class Hud {
public:
    void Init();
    void Unload();
    void SetRetro(bool on) { retro = on && pixelFont.texture.id != 0; }
    bool Retro() const { return retro; }

    void DrawRace(const HudData& d, const World& w);

    // text helpers (size in pixels at 1080p, scaled to screen)
    float Scale() const { return GetScreenHeight() / 1080.0f; }
    void Text(const std::string& s, float x, float y, float size, Color c, Align a = Align::Left, bool shadow = true) const;
    float Measure(const std::string& s, float size) const;
    void Panel(Rectangle r, Color c, float round = 0.15f) const;
    float Spacing(float px) const;
    const Font& TextFont() const { return font; }

    static std::string FormatTime(float t, bool sign = false);
    static std::string FormatGap(float g);

private:
    void DrawSpeedo(const HudData& d, Vector2 c, float ks);
    void DrawNotes(const HudData& d);
    void DrawStandings(const HudData& d, float x, float y);
    void DrawMinimap(const HudData& d, const World& w);
    void DrawNoteIcon(const PaceNote& n, Vector2 c, float r, Color col);
    const Font& F() const { return retro ? pixelFont : font; }
    Font font{};
    Font pixelFont{};  // hard-edged low resolution rasterisation of the same face, scaled up with point sampling
    bool customFont = false;
    bool retro = false;
};

}  // namespace rally
