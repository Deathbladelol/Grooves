// Dustline Rally - procedural rally car model.
#pragma once

#include "common.hpp"
#include "renderer.hpp"
#include <vector>

namespace rally {

struct Livery {
    const char* name;
    Color body, accent, stripe, rim;
};
const std::vector<Livery>& Liveries();

struct CarPose {
    Matrix xf = MatrixIdentity();
    float steer = 0;
    float spin[4] = {0, 0, 0, 0};
    float spinRate[4] = {0, 0, 0, 0};   // rad/s: fast wheels show a blurred disc instead of spokes
    Vector3 wheelLocal[4] = {};
    float brake = 0;
    float brakeHeat[4] = {0, 0, 0, 0};  // 0..1: brake discs glow when hot
    float exhaustGlow = 0;              // 0..1: hot tailpipe tip
    float rpm01 = 0, speed01 = 0;       // gauge needles
    Vector3 headDriver{}, headCo{};     // crew heads pushed around by g-forces (car space offsets)
    float coLook = 0;                   // co-driver looking down at the notes 0..1
};

// detachable panels
enum CarPart { kPartBumperF, kPartBumperR, kPartBonnet, kPartWing, kPartCount };

// how a particular car looks right now: mud and visible damage
struct CarLook {
    float dirt = 0;           // 0..1
    Color dirtColor{110, 90, 70, 255};
    float damage[4] = {0, 0, 0, 0};  // front, rear, left, right
    bool lost[kPartCount] = {false, false, false, false};
    float weather[4] = {0, 0, 0, 0};  // body wetness, fresh (wet) mud, settled dust, drying time
    float dents[32] = {};             // 8 x (local x, y, z, depth): impact dents pressed into the body
};

class CarModel {
public:
    // variant: car class (0 4WD hatch, 1 light FWD kit car, 2 V8 coupe) changes the aero and details
    // number: the competition number on the doors and roof
    void Build(const Livery& l, int variant = 0, int number = 7);
    void Unload();
    // cockpit: draw the interior and leave out the glass (camera sits inside the car)
    void Draw(Renderer& r, const CarPose& pose, Color tint = WHITE, const CarLook* look = nullptr, bool cockpit = false) const;
    // a part that has come off, drawn on its own
    void DrawPart(Renderer& r, int part, Matrix xf, const CarLook* look) const;
    Vector3 PartCenter(int part) const { return partCenter[part]; }
    // local positions of the headlights and tailpipes
    static Vector3 HeadlightLocal(int side) { return {side * 0.58f, 0.08f, 2.07f}; }
    Vector3 ExhaustLocal(int i) const { return exhaustTips[i % std::max(1, (int)exhaustTips.size())]; }
    int ExhaustCount() const { return (int)exhaustTips.size(); }

    // decal atlas: competition numbers, made-up sponsor stickers and the windscreen banner
    static Texture2D BuildDecalAtlas(const Font& font);

private:
    Mesh body{}, dark{}, glass{}, lamps{}, tail{}, wheel{}, wheelBlur{}, interior{}, steeringWheel{};
    Mesh parts[kPartCount]{}, partLamps{}, disc{}, exhaustTip{}, spring{}, damper{}, crewD{}, crewC{}, helmet{}, needle{}, hands{}, decals{};
    Mesh armSeg{};
    Color suitColor{200, 200, 200, 255};  // unit cylinder (radius 1, z 0..1): the driver's arms are posed every frame
    Vector3 partCenter[kPartCount]{};
    std::vector<Vector3> exhaustTips;
    Color helmetCol[2]{};
    bool built = false;
};

}  // namespace rally
