// Dustline Rally - rigid body rally car with raycast suspension and a slip based tyre model.
#pragma once

#include "common.hpp"

namespace rally {

class World;

struct CarInput {
    float steer = 0;      // -1 left .. +1 right
    float throttle = 0;   // 0..1
    float brake = 0;      // 0..1
    float handbrake = 0;  // 0..1
    bool shiftUp = false, shiftDown = false;
    bool hold = false;    // on the start line: brakes on, first gear kept, throttle only revs the engine
};

struct WheelState {
    Vector3 local{};  // suspension mount in car space (+X left, +Y up, +Z forward)
    bool front = false, left = false;
    float compression = 0, prevCompression = 0;
    bool contact = false;
    Vector3 contactPoint{}, contactNormal{0, 1, 0};
    float load = 0;
    float slipAngle = 0;
    float skid = 0;      // 0..1 visual/audio slip intensity
    float spin = 0;      // rotation angle (rad)
    float spinVel = 0;   // rad/s
    float road = 1;      // 1 on the road, 0 off road
    float mu = 1;        // friction of the surface under the tyre
    float loose = 1;     // 1 gravel / dirt / snow .. 0 tarmac
};

class Car {
public:
    Car();

    void Reset(Vector3 position, Vector3 forward);
    void Step(const CarInput& in, const World& world, float dt, bool assists, bool autoShift);

    Vector3 Fwd() const { return Vector3RotateByQuaternion({0, 0, 1}, rot); }
    Vector3 Up() const { return Vector3RotateByQuaternion({0, 1, 0}, rot); }
    Vector3 Right() const { return Vector3RotateByQuaternion({-1, 0, 0}, rot); }
    Vector3 LocalToWorld(Vector3 l) const { return Vector3Add(pos, Vector3RotateByQuaternion(l, rot)); }
    Vector3 PointVelocity(Vector3 wp) const { return Vector3Add(vel, Vector3CrossProduct(angVel, Vector3Subtract(wp, pos))); }
    Matrix Transform() const { return MatrixMultiply(QuaternionToMatrix(rot), MatrixTranslate(pos.x, pos.y, pos.z)); }
    float SpeedKmh() const { return Vector3Length(vel) * 3.6f; }
    float ForwardSpeed() const { return Vector3DotProduct(vel, Fwd()); }
    float GearRatio(int g) const;
    int MaxGear() const { return 6; }
    Vector3 WheelCenterLocal(int i) const;

    // Classic handling: quicker steering, a lighter tail and slides that are easy to hold and catch.
    // Car-to-car contact (three circles along each body). Returns the closing speed of the hardest hit.
    static float CollideCars(Car& a, Car& b);

    void SetClassic(bool on) {
        classic = on;
        inertia.y = on ? 1700.0f : 2100.0f;
    }
    bool Classic() const { return classic; }

    // --- tunables
    float mass = 1230.0f;
    Vector3 inertia{1900.0f, 2100.0f, 680.0f};  // pitch, yaw, roll
    float wheelRadius = 0.34f;
    float restLength = 0.40f;
    float springK = 38000.0f;
    float bumpDamp = 3300.0f, reboundDamp = 4700.0f;
    float arbFront = 9000.0f, arbRear = 6500.0f;
    float finalDrive = 4.9f;
    float idleRpm = 950.0f, redline = 7800.0f;
    float frontDrive = 0.42f;  // share of drive torque at the front axle: 1 = FWD, 0 = RWD
    float powerMul = 1.0f;     // engine upgrades / car class
    float gripMul = 1.0f;      // tyre upgrades / car class
    float launch = 0;          // start boost (>0 perfect launch) or bog (<0 too many revs); decays
    // car classes picked in the garage
    enum Class { Hatch4wd = 0, KitFwd = 1, CoupeRwd = 2 };
    void ApplyClass(int cls) {
        switch (cls) {
            case KitFwd: mass = 990.0f; frontDrive = 1.0f; powerMul = 0.86f; gripMul = 1.03f; redline = 8400.0f; break;
            case CoupeRwd: mass = 1340.0f; frontDrive = 0.0f; powerMul = 1.38f; gripMul = 0.97f; redline = 7200.0f; break;
            default: mass = 1230.0f; frontDrive = 0.42f; powerMul = 1.0f; gripMul = 1.0f; redline = 7800.0f; break;
        }
    }

    // --- state
    Vector3 pos{}, vel{}, angVel{};
    Quaternion rot{0, 0, 0, 1};
    WheelState wh[4];
    float steerInput = 0, steerAngle = 0;
    float throttle = 0, brake = 0, handbrake = 0;  // effective (after gearbox logic)
    float rpm = 950;
    int gear = 1;  // -1 reverse, 1..6
    float shiftTimer = 0;
    bool limiter = false;
    float damage = 0;            // 0..1
    float zoneDamage[4] = {0, 0, 0, 0};  // visible damage: front, rear, left, right
    int hitKind = 0;             // ObsKind of the most recent hard hit (for the impact sound)
    float landing = 0;           // vertical speed of the last landing after air time (camera kick, rumble)
    void AddZoneDamage(Vector3 worldPoint, float amount);
    // individual dents pressed into the body where it was struck: local point (on the body shell) and depth in metres
    static constexpr int kDents = 8;
    float dents[kDents * 4] = {};
    int dentHead = 0;
    float impact = 0;            // most recent collision strength (decays outside)
    float scrape = 0;            // body scraping intensity
    int backfires = 0;           // monotonically increasing counter of big exhaust bangs (shifts, lift-off)
    int crackles = 0;            // smaller overrun / limiter pops
    int shifts = 0;              // monotonically increasing counter of gear changes
    float airTime = 0;
    float upsideTimer = 0;
    float boost = 0;             // turbo spool 0..1
    bool grounded = true;
    bool noCollide = false;
    bool tractionControl = true; // with assists on: trims power when the driven tyres are already at the limit      // test rigs: ignore obstacles
    float surfLoose = 1;         // looseness under the wheels on the ground (0 tarmac .. 1 gravel)

private:
    float TorqueAt(float rpm) const;
    void Collide(const World& world, float dt);
    void ApplyImpulse(Vector3 j, Vector3 at);
    Vector3 InvInertiaWorld(Vector3 v) const;
    bool classic = false;
    float prevThrottle = 0;
    float overrun = 0;           // seconds of overrun crackle left after a lift at high revs
    unsigned popRng = 0x9e3779b9u;
    float PopRand() {
        popRng ^= popRng << 13; popRng ^= popRng >> 17; popRng ^= popRng << 5;
        return (popRng & 0xFFFFFF) / 16777216.0f;
    }
    float reverseHold = 0;
};

}  // namespace rally
