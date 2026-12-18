// Dustline Rally - vehicle dynamics.
#include "car.hpp"
#include "world.hpp"

namespace rally {

static const float kRatios[6] = {3.30f, 2.25f, 1.68f, 1.32f, 1.07f, 0.88f};
static const float kReverseRatio = 3.3f;

Car::Car() {
    const float tf = 0.80f, tr = 0.80f, zf = 1.30f, zr = -1.25f, y = -0.06f;
    wh[0].local = {tf, y, zf};  wh[0].front = true;  wh[0].left = true;
    wh[1].local = {-tf, y, zf}; wh[1].front = true;  wh[1].left = false;
    wh[2].local = {tr, y, zr};  wh[2].front = false; wh[2].left = true;
    wh[3].local = {-tr, y, zr}; wh[3].front = false; wh[3].left = false;
}

float Car::GearRatio(int g) const {
    if (g < 0) return -kReverseRatio;
    if (g == 0) return 0;
    return kRatios[std::min(g, 6) - 1];
}

float Car::TorqueAt(float r) const {
    static const float rpmPts[] = {0, 1000, 2500, 4000, 5500, 6500, 7500, 8200};
    static const float nm[] = {120, 190, 330, 425, 410, 375, 320, 240};
    if (r <= rpmPts[0]) return nm[0];
    for (int i = 1; i < 8; ++i)
        if (r < rpmPts[i]) {
            float t = (r - rpmPts[i - 1]) / (rpmPts[i] - rpmPts[i - 1]);
            return nm[i - 1] + (nm[i] - nm[i - 1]) * t;
        }
    return nm[7];
}

Vector3 Car::WheelCenterLocal(int i) const {
    const WheelState& w = wh[i];
    float susp = restLength - w.compression;
    return {w.local.x, w.local.y - susp, w.local.z};
}

void Car::Reset(Vector3 position, Vector3 forward) {
    forward = FlatNorm(forward);
    pos = position;
    rot = QuaternionFromAxisAngle({0, 1, 0}, std::atan2(forward.x, forward.z));
    vel = {0, 0, 0};
    angVel = {0, 0, 0};
    steerInput = steerAngle = 0;
    rpm = idleRpm;
    gear = 1;
    shiftTimer = 0;
    launch = 0;
    airTime = 0;
    upsideTimer = 0;
    reverseHold = 0;
    for (auto& w : wh) {
        w.compression = w.prevCompression = 0.1f;
        w.contact = false;
        w.skid = 0;
        w.spinVel = 0;
    }
}

Vector3 Car::InvInertiaWorld(Vector3 v) const {
    Quaternion inv = QuaternionInvert(rot);
    Vector3 l = Vector3RotateByQuaternion(v, inv);
    l = {l.x / inertia.x, l.y / inertia.y, l.z / inertia.z};
    return Vector3RotateByQuaternion(l, rot);
}

void Car::ApplyImpulse(Vector3 j, Vector3 at) {
    vel = Vector3Add(vel, Vector3Scale(j, 1.0f / mass));
    angVel = Vector3Add(angVel, InvInertiaWorld(Vector3CrossProduct(Vector3Subtract(at, pos), j)));
}

void Car::AddZoneDamage(Vector3 wp, float amount) {
    if (amount <= 0) return;
    Vector3 l = Vector3RotateByQuaternion(Vector3Subtract(wp, pos), QuaternionInvert(rot));
    int z;
    if (std::fabs(l.z) > std::fabs(l.x) * 1.6f) z = l.z > 0 ? 0 : 1;
    else z = l.x > 0 ? 2 : 3;
    zoneDamage[z] = Sat(zoneDamage[z] + amount);
    // the dent field: pull the hit onto the body shell (an ellipsoid round the car), then deepen a nearby dent
    // or press a new one, recycling the shallowest when all are used
    Vector3 e{l.x / 0.92f, (l.y - 0.25f) / 0.7f, l.z / 2.15f};
    float el = Vector3Length(e);
    if (el < 1e-3f) return;
    Vector3 s{l.x / el, 0.25f + (l.y - 0.25f) / el, l.z / el};
    float depth = std::min(0.05f + amount * 0.6f, 0.16f);
    int best = -1;
    for (int i = 0; i < kDents; ++i) {
        float* d = &dents[i * 4];
        if (d[3] <= 0) continue;
        float dx = d[0] - s.x, dy = d[1] - s.y, dz = d[2] - s.z;
        if (dx * dx + dy * dy + dz * dz < 0.3f * 0.3f) { best = i; break; }
    }
    if (best >= 0) {
        float* d = &dents[best * 4];
        d[3] = std::min(0.2f, d[3] + depth * 0.5f);
        return;
    }
    int slot = -1;
    for (int i = 0; i < kDents && slot < 0; ++i)
        if (dents[i * 4 + 3] <= 0) slot = i;
    if (slot < 0) {
        slot = 0;
        for (int i = 1; i < kDents; ++i)
            if (dents[i * 4 + 3] < dents[slot * 4 + 3]) slot = i;
    }
    float* d = &dents[slot * 4];
    d[0] = s.x; d[1] = s.y; d[2] = s.z; d[3] = depth;
    (void)dentHead;
}

float Car::CollideCars(Car& a, Car& b) {
    if (Vector3DistanceSqr(a.pos, b.pos) > 36.0f) return 0.0f;
    static const float zs[3] = {-1.35f, 0.0f, 1.35f};
    const float R = 0.92f;
    float hardest = 0;
    for (float za : zs)
        for (float zb : zs) {
            Vector3 pa = a.LocalToWorld({0, 0, za}), pb = b.LocalToWorld({0, 0, zb});
            if (std::fabs(pa.y - pb.y) > 1.3f) continue;
            Vector3 d{pb.x - pa.x, 0, pb.z - pa.z};
            float dist = Vector3Length(d);
            if (dist >= 2 * R || dist < 1e-4f) continue;
            Vector3 n = Vector3Scale(d, 1.0f / dist);
            float pen = 2 * R - dist;
            a.pos = Vector3Subtract(a.pos, Vector3Scale(n, pen * 0.5f));
            b.pos = Vector3Add(b.pos, Vector3Scale(n, pen * 0.5f));
            Vector3 at = Vector3Scale(Vector3Add(pa, pb), 0.5f);
            Vector3 rel = Vector3Subtract(b.PointVelocity(at), a.PointVelocity(at));
            float vn = Vector3DotProduct(rel, n);
            if (vn >= 0) continue;
            float j = -(1.0f + 0.2f) * vn / (1.0f / a.mass + 1.0f / b.mass);
            Vector3 J = Vector3Scale(n, j);
            // a little tangential friction so cars rub rather than glance off like ice
            Vector3 t = Vector3Subtract(rel, Vector3Scale(n, vn));
            t.y = 0;
            Vector3 F = Vector3Scale(t, 0.15f / (1.0f / a.mass + 1.0f / b.mass));
            Vector3 Ja = Vector3Add(J, F);
            a.vel = Vector3Subtract(a.vel, Vector3Scale(Ja, 1.0f / a.mass));
            b.vel = Vector3Add(b.vel, Vector3Scale(Ja, 1.0f / b.mass));
            // half-strength yaw response keeps shunts lively without spinning cars like tops
            a.angVel = Vector3Subtract(a.angVel, Vector3Scale(a.InvInertiaWorld(Vector3CrossProduct(Vector3Subtract(at, a.pos), Ja)), 0.5f));
            b.angVel = Vector3Add(b.angVel, Vector3Scale(b.InvInertiaWorld(Vector3CrossProduct(Vector3Subtract(at, b.pos), Ja)), 0.5f));
            hardest = std::max(hardest, -vn);
            if (-vn > 2.5f) {
                a.AddZoneDamage(at, (-vn - 2.5f) * 0.025f);
                b.AddZoneDamage(at, (-vn - 2.5f) * 0.025f);
                a.hitKind = b.hitKind = (int)ObsKind::Car;
            }
        }
    a.impact = std::max(a.impact, hardest);
    b.impact = std::max(b.impact, hardest);
    return hardest;
}

void Car::Step(const CarInput& in, const World& world, float dt, bool assists, bool autoShift) {
    Vector3 fwd = Fwd(), right = Right(), up = Up();
    float vFwd = Vector3DotProduct(vel, fwd);
    float speed = Vector3Length(vel);

    // ------------------------------------------------------------------ steering
    {
        float target = Clampf(in.steer, -1, 1);
        bool toward = std::fabs(target) > std::fabs(steerInput) && Sign(target) == Sign(steerInput);
        float rate = classic ? (toward ? 4.6f : 9.0f) : (toward ? 3.2f : 6.5f);
        steerInput = Approach(steerInput, target, rate * dt);
        float maxA = 0.58f + ((classic ? 0.21f : 0.16f) - 0.58f) * Sat(std::fabs(vFwd) / 40.0f);
        steerAngle = steerInput * maxA + damage * 0.035f;
        if (assists && vFwd > 6.0f) {
            // gentle countersteer help: steer towards the direction of travel
            float beta = std::atan2(Vector3DotProduct(vel, right), std::fabs(vFwd));
            float help = classic ? 0.6f : 0.45f;
            steerAngle += Clampf(beta * help, -0.3f, 0.3f) * (1.0f - std::fabs(steerInput) * 0.5f);
        }
        steerAngle = Clampf(steerAngle, -0.62f, 0.62f);
    }

    // ------------------------------------------------------------------ gearbox / engine
    float thr = Sat(in.throttle), brk = Sat(in.brake);
    handbrake = Sat(in.handbrake);
    if (in.hold) {
        brk = 1.0f;
        handbrake = 1.0f;
        if (gear != 1) gear = 1;
        reverseHold = 0;
    }
    // reverse handling: hold brake while (nearly) stopped to engage reverse
    if (in.hold) {
    } else if (gear > 0 && std::fabs(vFwd) < 1.2f && brk > 0.5f && thr < 0.1f) {
        reverseHold += dt;
        if (reverseHold > 0.35f) { gear = -1; ++shifts; reverseHold = 0; }
    } else if (gear < 0 && std::fabs(vFwd) < 1.2f && thr > 0.5f && brk < 0.1f) {
        reverseHold += dt;
        if (reverseHold > 0.2f) { gear = 1; ++shifts; reverseHold = 0; }
    } else {
        reverseHold = 0;
    }
    if (gear < 0) std::swap(thr, brk);  // in reverse the pedals swap roles

    if (!autoShift && shiftTimer <= 0) {
        if (in.shiftUp) {
            if (gear < 0) gear = 1;
            else if (gear < MaxGear()) ++gear;
            shiftTimer = 0.12f; ++shifts;
            if (rpm > 5000) ++backfires;
        }
        if (in.shiftDown) {
            if (gear > 1) {
                --gear; shiftTimer = 0.1f; ++shifts;
                if (rpm > 4200 && thr < 0.2f) ++backfires;  // throttle blip on the downshift
            }
            else if (gear == 1 && std::fabs(vFwd) < 2.0f) { gear = -1; shiftTimer = 0.1f; ++shifts; }
        }
    }

    float ratio = GearRatio(gear);
    float wheelRpm = std::fabs(vFwd) / wheelRadius * std::fabs(ratio) * finalDrive * 60.0f / kTwoPi;
    int contacts = 0;
    for (auto& w : wh) contacts += w.contact ? 1 : 0;
    grounded = contacts > 0;
    float targetRpm;
    if (grounded) {
        float slipRpm = idleRpm + thr * 3800.0f * Sat(1.0f - std::fabs(vFwd) / 9.0f);
        targetRpm = std::max(wheelRpm, slipRpm);
    } else {
        targetRpm = idleRpm + thr * (redline - idleRpm);
    }
    targetRpm = std::max(targetRpm, idleRpm);
    rpm = Damp(rpm, std::min(targetRpm, redline + 150.0f), grounded ? 18.0f : 5.0f, dt);

    if (autoShift && gear > 0 && shiftTimer <= 0 && grounded) {
        // shift points follow the engine: a low-revving V8 changes up earlier than a screaming kit car
        if (rpm > std::min(redline - 300.0f, 7450.0f) && gear < MaxGear()) {
            ++gear; shiftTimer = 0.13f; ++shifts;
            if (thr > 0.6f) ++backfires;
        } else if (gear > 1 && rpm < 3700.0f) {
            float after = rpm * GearRatio(gear - 1) / GearRatio(gear);
            if (after < redline - 800.0f) {
                --gear; shiftTimer = 0.09f; ++shifts;
                if (thr < 0.2f && brk > 0.3f && after > 4200.0f) ++backfires;  // rev-matched downshift under braking
            }
        }
    }
    if (shiftTimer > 0) shiftTimer -= dt;

    limiter = rpm >= redline;
    float engThr = (shiftTimer > 0 || limiter) ? 0.0f : thr;
    // turbo lag
    boost = Damp(boost, engThr * Sat((rpm - 2200.0f) / 2500.0f), engThr > boost ? 3.0f : 6.0f, dt);
    float torque = TorqueAt(rpm) * engThr * (0.72f + 0.28f * boost) * powerMul * (1.0f + launch);
    launch = Damp(launch, 0.0f, launch > 0 ? 0.6f : 1.5f, dt);
    float driveForce = torque * ratio * finalDrive * 0.88f / wheelRadius * (1.0f - 0.35f * damage);
    if (thr < 0.05f && gear != 0) {
        float eb = 60.0f * std::fabs(ratio) * finalDrive / wheelRadius * Sat(rpm / 3000.0f);
        driveForce -= Sign(vFwd) * eb;
    }
    // exhaust pops: a bang on a sharp lift from high revs, then a burst of crackles on the overrun that
    // thins out as the revs fall; the odd crack while bouncing on the limiter
    if (prevThrottle > 0.7f && thr < 0.15f && rpm > 4800.0f) {
        ++backfires;
        overrun = 1.0f + 0.8f * Sat((rpm - 4800.0f) / 2500.0f);
    }
    if (thr > 0.3f) overrun = 0;
    if (overrun > 0) {
        overrun -= dt;
        if (rpm > 2800.0f && gear != 0) {
            float rate = (3.0f + 9.0f * Sat((rpm - 2800.0f) / 4000.0f)) * Sat(overrun * 1.5f);
            if (PopRand() < rate * dt) ++crackles;
        }
    }
    if (limiter && PopRand() < 2.5f * dt) ++crackles;
    prevThrottle = thr;
    throttle = engThr;
    brake = brk;

    // ------------------------------------------------------------------ forces
    Vector3 force{0, -kGravity * mass, 0};
    Vector3 torqueSum{0, 0, 0};
    auto addForce = [&](Vector3 f, Vector3 at) {
        force = Vector3Add(force, f);
        torqueSum = Vector3Add(torqueSum, Vector3CrossProduct(Vector3Subtract(at, pos), f));
    };

    // suspension ray casts
    Vector3 mounts[4];
    for (int i = 0; i < 4; ++i) {
        WheelState& w = wh[i];
        mounts[i] = LocalToWorld(w.local);
        w.prevCompression = w.compression;
        w.contact = false;
        float gh = world.Height(mounts[i].x, mounts[i].z);
        Vector3 n = world.Normal(mounts[i].x, mounts[i].z);
        // loose roads are never smooth: washboard ripples and stones chatter through the suspension, and
        // the rough ground off the road is worse. Tarmac stays glassy.
        {
            float mx = mounts[i].x, mz = mounts[i].z;
            world.Surface(mx, mz, w.mu, w.loose);
            float rough = w.loose * (0.0025f + 0.0035f * (1.0f - world.RoadAmount(mx, mz)));
            if (rough > 0.0005f) {
                // a few metres between ripples: the chassis feels them as a fast patter (no unsprung mass
                // here to soak up anything finer)
                float b = std::sin(mx * 2.3f + mz * 0.9f) * std::sin(mz * 2.6f - mx * 0.7f) + 0.4f * std::sin(mx * 3.7f - mz * 3.1f);
                gh += b * rough;
            }
        }
        float denom = Vector3DotProduct(n, up);
        if (denom > 0.25f) {
            Vector3 g{mounts[i].x, gh, mounts[i].z};
            float t = Vector3DotProduct(n, Vector3Subtract(mounts[i], g)) / denom;
            float comp = restLength - (t - wheelRadius);
            if (comp > 0) {
                w.contact = true;
                w.compression = std::min(comp, restLength + 0.05f);
                w.contactPoint = Vector3Subtract(mounts[i], Vector3Scale(up, t));
                w.contactNormal = n;
                w.road = world.RoadAmount(w.contactPoint.x, w.contactPoint.z);
            } else {
                w.compression = Damp(w.compression, 0.0f, 20.0f, dt);
            }
        } else {
            w.compression = Damp(w.compression, 0.0f, 20.0f, dt);
        }
    }

    float arbF = (wh[0].compression - wh[1].compression) * arbFront;
    float arbR = (wh[2].compression - wh[3].compression) * arbRear;
    const float fd = frontDrive * 0.5f, rd = (1.0f - frontDrive) * 0.5f;
    const float driveSplit[4] = {fd, fd, rd, rd};
    const float brakeSplit[4] = {0.31f, 0.31f, 0.19f, 0.19f};
    const float brakeMax = mass * kGravity * 1.25f;
    const float quarterMass = mass * 0.25f;
    {
        float l = 0;
        int c = 0;
        for (const WheelState& w : wh)
            if (w.contact) { l += w.loose; ++c; }
        if (c > 0) surfLoose = l / c;
    }

    for (int i = 0; i < 4; ++i) {
        WheelState& w = wh[i];
        if (!w.contact) {
            w.load = 0;
            w.skid = Damp(w.skid, 0, 10, dt);
            // free spinning wheel
            float target = (!w.front && handbrake > 0.5f) ? 0.0f : w.spinVel + thr * 60.0f * dt;
            w.spinVel = Damp(w.spinVel, target, 1.0f, dt);
            w.spin += w.spinVel * dt;
            continue;
        }
        float cv = (w.compression - w.prevCompression) / dt;
        float fs = springK * w.compression + (cv > 0 ? bumpDamp : reboundDamp) * cv;
        if (w.compression > 0.30f) fs += (w.compression - 0.30f) * 260000.0f;
        fs += (i == 0 ? arbF : i == 1 ? -arbF : i == 2 ? arbR : -arbR);
        fs = std::max(0.0f, fs);
        w.load = fs;
        addForce(Vector3Scale(up, fs), mounts[i]);

        // --- tyre
        Vector3 n = w.contactNormal;
        Vector3 hdg = fwd;
        if (w.front) {
            hdg = Vector3Add(Vector3Scale(fwd, std::cos(steerAngle)), Vector3Scale(right, std::sin(steerAngle)));
        }
        Vector3 wf = Vector3Normalize(Vector3Subtract(hdg, Vector3Scale(n, Vector3DotProduct(hdg, n))));
        Vector3 ws = Vector3CrossProduct(wf, n);
        Vector3 pv = PointVelocity(w.contactPoint);
        float vx = Vector3DotProduct(pv, wf);
        float vy = Vector3DotProduct(pv, ws);
        float fz = std::min(fs, 9500.0f);
        const float L = w.loose;
        float mu = w.mu;
        // load sensitivity: a loaded tarmac tyre loses more of its grip coefficient than one digging into gravel
        mu *= (1.06f - (0.14f - 0.06f * L) * Sat(fz / 9500.0f)) * gripMul;
        float fmax = mu * fz * 1.08f;

        // lateral. The slip curve depends on the surface:
        //  tarmac: stiff and direct. Grip peaks at ~7 degrees of slip, then falls away, so a slide has to be
        //          provoked (power, handbrake, a lift) and caught quickly.
        //  gravel: soft. The tyre builds grip slowly up to ~20 degrees and holds it far beyond, so the car
        //          drifts on a balance of throttle and steering, and slides are easy to hold.
        float alpha = std::atan2(vy, std::max(std::fabs(vx), 2.5f));
        w.slipAngle = alpha;
        float B = 10.5f + (6.2f - 10.5f) * L;
        float C = 1.50f + (1.30f - 1.50f) * L;
        float latShape = std::sin(C * std::atan(B * alpha));
        float latGrip = (classic && w.front) ? 1.08f : 1.0f;
        if (!w.front) latGrip = 1.0f - (classic ? 0.7f : 0.55f) * handbrake;
        float fy = -latShape * fmax * latGrip;
        float planar = std::sqrt(vx * vx + vy * vy);
        if (planar < 3.0f) {
            float stat = Clampf(-vy * quarterMass / dt * 0.5f, -fmax, fmax);
            fy = fy + (stat - fy) * Sat(1.0f - planar / 3.0f);
        }

        // longitudinal
        float fx = driveForce * driveSplit[i];
        if (!w.front) fx *= (1.0f - handbrake);
        if (assists && tractionControl && fx * vx >= 0 && std::fabs(fx) > 1.0f && planar > 3.0f) {
            // traction control: keep the drive inside what the tyre has left after cornering. On tarmac it
            // holds the slip close to the peak; on loose ground it lets the wheels spin up, as they should
            float uy = Sat(std::fabs(fy) / fmax);
            float left = fmax * std::sqrt(std::max(0.0f, 1.0f - uy * uy));
            float limit = left * (1.05f + 0.7f * L) + fmax * (0.06f + 0.25f * L);
            if (std::fabs(fx) > limit) fx = Sign(fx) * limit;
        }
        float bmax = brk * brakeMax * brakeSplit[i];
        if (gear < 0) bmax = brk * brakeMax * brakeSplit[i];
        fx += Clampf(-vx * quarterMass / dt, -bmax, bmax);
        if (!w.front && handbrake > 0) {
            float hb = handbrake * fz * mu * 1.1f;
            fx += Clampf(-vx * quarterMass / dt, -hb, hb);
        }
        // rolling resistance: low on tarmac, more on gravel, a lot on grass and soft verges
        float crr = 0.012f + 0.02f * L + 0.03f * (1.0f - w.road);
        fx += -Clampf(vx * 2.0f, -1.0f, 1.0f) * crr * fz - vx * (7.0f + 2.0f * L + 24.0f * (1.0f - w.road));

        float over = 0;
        float ux = fx / fmax, uy = fy / fmax;
        float m2 = ux * ux + uy * uy;
        if (m2 > 1.0f) {
            float m = std::sqrt(m2);
            over = m - 1.0f;
            // a spinning or locked tyre grips less than a rolling one: a lot less on rubber over tarmac,
            // barely less on gravel, where the tread keeps biting into fresh stones
            float kinetic = 1.0f - Sat(over) * (0.14f * (1.0f - L) + 0.04f * L);
            fx = fx / m * kinetic;
            fy = fy / m * kinetic;
        }
        // loose material piles up against a tyre sliding sideways: it scrubs speed (and holds the car
        // in a slide) whatever the friction limit says
        if (L > 0.01f) {
            float plough = Clampf(-vy * 34.0f * L, -fz * 0.22f, fz * 0.22f);
            fy += plough * Sat((std::fabs(alpha) - 0.10f) / 0.25f);
        }
        float slideAmt = Sat((std::fabs(alpha) - 0.12f) / 0.35f) * Sat((planar - 2.0f) / 6.0f);
        float spinAmt = Sat(over * 1.4f) * Sat((std::fabs(driveForce * driveSplit[i]) - 200.0f) / 1500.0f);
        float lockAmt = (!w.front && handbrake > 0.5f) ? Sat(std::fabs(vx) / 4.0f) : 0.0f;
        w.skid = std::max(std::max(slideAmt, spinAmt), lockAmt);

        // wheel rotation for visuals
        float rolling = vx / wheelRadius;
        if (lockAmt > 0) rolling = 0;
        else if (brk > 0.8f && over > 0.2f) rolling *= 0.3f;
        rolling += spinAmt * Sign(driveForce) * 40.0f;
        w.spinVel = rolling;
        w.spin += w.spinVel * dt;

        Vector3 at = Vector3Add(w.contactPoint, Vector3Scale(up, 0.28f));
        addForce(Vector3Add(Vector3Scale(wf, fx), Vector3Scale(ws, fy)), at);
    }

    // aero
    force = Vector3Add(force, Vector3Scale(vel, -0.42f * speed));
    if (grounded) force = Vector3Add(force, Vector3Scale(up, -0.28f * speed * speed));

    // body vs ground (roll-overs, bottoming out)
    static const Vector3 bodyPts[] = {{0.86f, -0.3f, 2.0f},  {-0.86f, -0.3f, 2.0f},  {0.86f, -0.3f, -2.0f},
                                      {-0.86f, -0.3f, -2.0f}, {0.9f, -0.1f, 0.0f},    {-0.9f, -0.1f, 0.0f},
                                      {0.66f, 0.86f, -1.0f},  {-0.66f, 0.86f, -1.0f}, {0.66f, 0.86f, 0.1f},
                                      {-0.66f, 0.86f, 0.1f},  {0.85f, 0.25f, 2.0f},   {-0.85f, 0.25f, 2.0f},
                                      {0.85f, 0.3f, -2.0f},   {-0.85f, 0.3f, -2.0f}};
    scrape = 0;
    for (const Vector3& lp : bodyPts) {
        Vector3 p = LocalToWorld(lp);
        float gh = world.Height(p.x, p.z);
        if (p.y >= gh) continue;
        Vector3 n = world.Normal(p.x, p.z);
        float depth = (gh - p.y) * n.y;
        Vector3 pv = PointVelocity(p);
        float vn = Vector3DotProduct(pv, n);
        float fn = std::max(0.0f, 150000.0f * depth - 9000.0f * vn);
        Vector3 vt = Vector3Subtract(pv, Vector3Scale(n, vn));
        float vtl = Vector3Length(vt);
        Vector3 f = Vector3Scale(n, fn);
        if (vtl > 0.01f) f = Vector3Add(f, Vector3Scale(vt, -std::min(0.55f * fn, vtl * mass * 0.5f / dt * 0.1f) / vtl));
        addForce(f, p);
        scrape = std::max(scrape, Sat(vtl / 10.0f) * Sat(depth * 10.0f));
        if (vn < -5.0f) {
            impact = std::max(impact, -vn);
            damage = Sat(damage + (-vn - 5.0f) * 0.004f);
        }
    }

    // stability assist: damp yaw rate beyond what the steering asks for
    if (assists && grounded) {
        float yawRate = Vector3DotProduct(angVel, up);
        float desired = vFwd * std::tan(-steerAngle) / 2.55f;
        float excess = yawRate - desired;
        // gravel cars are meant to rotate: more yaw is allowed before the assist steps in
        float allow = (classic ? 0.85f : 0.6f) + 0.3f * surfLoose;
        if (std::fabs(excess) > allow) {
            float tq = -(excess - Sign(excess) * allow) * 2200.0f;
            torqueSum = Vector3Add(torqueSum, Vector3Scale(up, tq));
        }
    }

    // ------------------------------------------------------------------ integrate
    vel = Vector3Add(vel, Vector3Scale(force, dt / mass));
    angVel = Vector3Add(angVel, Vector3Scale(InvInertiaWorld(torqueSum), dt));
    angVel = Vector3Scale(angVel, 1.0f - 0.3f * dt);
    pos = Vector3Add(pos, Vector3Scale(vel, dt));
    Quaternion wq{angVel.x, angVel.y, angVel.z, 0};
    Quaternion dq = QuaternionMultiply(wq, rot);
    rot = QuaternionNormalize(Quaternion{rot.x + 0.5f * dt * dq.x, rot.y + 0.5f * dt * dq.y, rot.z + 0.5f * dt * dq.z,
                                         rot.w + 0.5f * dt * dq.w});

    if (!noCollide) Collide(world, dt);

    if (grounded && airTime > 0.25f) landing = std::max(landing, 2.0f + airTime * 6.0f);
    airTime = grounded ? 0.0f : airTime + dt;
    if (Up().y < 0.25f && speed < 4.0f) upsideTimer += dt;
    else upsideTimer = 0;
}

void Car::Collide(const World& world, float dt) {
    (void)dt;
    static const float circleZ[3] = {-1.35f, 0.0f, 1.35f};
    const float carR = 0.95f;
    for (float cz : circleZ) {
        Vector3 c = LocalToWorld({0, 0, cz});
        float ground = world.Height(c.x, c.z);
        world.ForEachObstacleNear(c.x, c.z, carR + 4.0f, [&](const Obstacle& o) {
            if (c.y - 0.5f > ground + o.h) return;  // flying over it
            float dx = c.x - o.x, dz = c.z - o.z;
            float d2 = dx * dx + dz * dz;
            float minD = carR + o.r;
            if (d2 >= minD * minD || d2 < 1e-6f) return;
            float d = std::sqrt(d2);
            Vector3 n{dx / d, 0, dz / d};
            float pen = minD - d;
            pos = Vector3Add(pos, Vector3Scale(n, pen));
            c = Vector3Add(c, Vector3Scale(n, pen));
            Vector3 cp{o.x + n.x * o.r, c.y, o.z + n.z * o.r};
            Vector3 v = PointVelocity(cp);
            float vn = Vector3DotProduct(v, n);
            if (vn >= 0) return;
            Vector3 r = Vector3Subtract(cp, pos);
            Vector3 rn = Vector3CrossProduct(r, n);
            float k = 1.0f / mass + Vector3DotProduct(n, Vector3CrossProduct(InvInertiaWorld(rn), r));
            float jn = -(1.0f + 0.25f) * vn / k;
            ApplyImpulse(Vector3Scale(n, jn), cp);
            // friction
            Vector3 v2 = PointVelocity(cp);
            Vector3 vt = Vector3Subtract(v2, Vector3Scale(n, Vector3DotProduct(v2, n)));
            float vtl = Vector3Length(vt);
            if (vtl > 0.01f) {
                Vector3 t = Vector3Scale(vt, 1.0f / vtl);
                Vector3 rt = Vector3CrossProduct(r, t);
                float kt = 1.0f / mass + Vector3DotProduct(t, Vector3CrossProduct(InvInertiaWorld(rt), r));
                float jt = std::min(vtl / kt, jn * 0.35f);
                ApplyImpulse(Vector3Scale(t, -jt), cp);
            }
            if (-vn > impact) hitKind = (int)o.kind;
            impact = std::max(impact, -vn);
            if (-vn > 3.0f) {
                float soft = o.kind == ObsKind::Hay ? 0.25f : 1.0f;  // hay bales cushion the blow
                damage = Sat(damage + (-vn - 3.0f) * 0.012f * soft);
                AddZoneDamage(cp, (-vn - 3.0f) * 0.035f * soft);
            }
        });
    }
    // invisible world boundary
    float lim = world.WorldHalf() - 25.0f;
    if (std::fabs(pos.x) > lim) { pos.x = Sign(pos.x) * lim; vel.x *= -0.3f; }
    if (std::fabs(pos.z) > lim) { pos.z = Sign(pos.z) * lim; vel.z *= -0.3f; }
}

}  // namespace rally
