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

class CarModel {
public:
    void Build(const Livery& l);
    void Unload();
    void Draw(Renderer& r, const CarPose& pose, Color tint = WHITE, float dirt = 0.0f) const;

private:
    Mesh body{}, dark{}, glass{}, lamps{}, tail{}, wheel{};
    bool built = false;
};

}  // namespace rally
