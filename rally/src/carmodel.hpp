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
    Vector3 wheelLocal[4] = {};
    float brake = 0;
};

// how a particular car looks right now: mud and visible damage
struct CarLook {
    float dirt = 0;           // 0..1
    Color dirtColor{110, 90, 70, 255};
    float damage[4] = {0, 0, 0, 0};  // front, rear, left, right
};

class CarModel {
public:
    // variant: car class (0 4WD hatch, 1 light FWD kit car, 2 V8 coupe) changes the aero and details
    void Build(const Livery& l, int variant = 0);
    void Unload();
    // cockpit: draw the interior and leave out the glass (camera sits inside the car)
    void Draw(Renderer& r, const CarPose& pose, Color tint = WHITE, const CarLook* look = nullptr, bool cockpit = false) const;

private:
    Mesh body{}, dark{}, glass{}, lamps{}, tail{}, wheel{}, interior{}, steeringWheel{};
    bool built = false;
};

}  // namespace rally
