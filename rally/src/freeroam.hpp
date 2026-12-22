// Dustline Rally - free roam: the player's garage on the city map, walking about on foot, the car-swap kiosk
// and the event markers that start races from the open world.
#pragma once

#include "mesh_builder.hpp"

#include "common.hpp"
#include "renderer.hpp"
#include "world.hpp"

#include <string>
#include <vector>

namespace rally {

struct WalkInput {
    float turn = 0;   // -1 left .. +1 right
    float move = 0;   // -1 back .. +1 forward
    bool run = false;
};

// something solid the walker bumps into (parked cars)
struct Solid {
    float x, z, r;
};

// a place in the open world where an event starts
struct EventMarker {
    Vector3 pos{};
    int event = 0;  // FreeRoam::Event
};

class FreeRoam {
public:
    enum Event { kEvStreet = 0, kEvCircuit = 1, kEvDrift = 2, kEvRally = 3, kEvCount = 4 };
    static const char* EventName(int e);
    static Color EventColor(int e);

    ~FreeRoam() { Unload(); }
    // Builds the garage, its walls (added to the world as solids) and the event markers for a freshly generated
    // street map. Does nothing if the world has no garage.
    void Build(World& w);
    void Unload();
    bool Ready() const { return ready; }

    // garage layout (world space)
    Vector3 BayPos(int bay) const;   // where a car stands in bay 0 / 1 (ground level)
    float BayYaw() const { return g.yaw; }  // cars in the bays face out of the door
    Vector3 KioskPos() const;
    bool InsideGarage(Vector3 p, float margin = 0.0f) const;
    const World::Garage& Garage() const { return g; }

    // the player on foot
    Vector3 pos{};
    float yaw = 0;
    float speed = 0;
    float phase = 0;
    void Place(Vector3 p, float facingYaw);
    void Walk(const World& w, const WalkInput& in, float dt, const std::vector<Solid>& extra);
    bool camFixed = false;  // capture tool: hold the camera at fixedPos / fixedTarget
    Vector3 fixedPos{}, fixedTarget{};
    float fixedFov = 50.0f;
    void UpdateCamera(Camera3D& cam, const World& w, float dt, bool snap);

    // drawing (inside a scene or shadow pass)
    void DrawGarage(Renderer& r, bool shadowPass) const;
    void DrawWalker(Renderer& r) const;
    void DrawMarkers(float time, Vector3 camPos) const;  // additive glowing rings, call after opaque geometry

    std::vector<EventMarker> markers;
    int NearestMarker(Vector3 p, float range) const;

private:
    World::Garage g;
    bool ready = false;
    Mesh shell{}, roof{}, lights{}, props{}, drive{};
    mutable Mesh walker{};          // the player on foot, posed and rebuilt every frame
    float camYaw = 0, camY = 0;
    std::vector<Vector2> wallA, wallB;  // wall segments (world XZ) the walker cannot pass
};

}  // namespace rally
