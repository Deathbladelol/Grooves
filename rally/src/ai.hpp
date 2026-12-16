// Dustline Rally - simple line-following driver used for the attract mode demo and self tests.
#pragma once

#include "car.hpp"
#include "world.hpp"

namespace rally {

struct AiDriver {
    int idx = 0;
    float pace = 0.92f;  // fraction of the theoretical corner speed

    CarInput Drive(const Car& car, const World& w) {
        CarInput in;
        idx = w.FindNearest(car.pos, idx, 40);
        float speed = Vector3Length(car.vel);
        float ds = w.SampleSpacing();
        float look = 7.0f + speed * 0.5f;
        const TrackSample& s = w.Sample(idx);
        // racing-line hint: cut slightly towards the inside of upcoming curvature
        float aheadCurv = w.Sample(idx + (int)(look / ds)).curv;
        float lateral = Clampf(-aheadCurv * 120.0f, -1.6f, 1.6f);
        Vector3 target = w.PointAt(s.dist + look, lateral);
        Vector3 to = Vector3Subtract(target, car.pos);
        float x = Vector3DotProduct(to, car.Right()), z = Vector3DotProduct(to, car.Fwd());
        float ang = std::atan2(x, std::max(z, 0.5f));
        in.steer = Clampf(ang * 2.4f, -1.0f, 1.0f);

        float mu = w.theme->roadGrip;
        float vmax = 60.0f;
        float horizon = 40.0f + speed * speed / (2.0f * 6.0f);
        for (float d = 0; d < horizon; d += 4.0f) {
            float c = std::fabs(w.Sample(idx + (int)(d / ds)).curv);
            float r = 1.0f / std::max(c, 1e-4f);
            float vc = std::sqrt(mu * kGravity * r * 1.05f) * pace;
            float allowed = std::sqrt(vc * vc + 2.0f * 6.0f * mu * d);
            vmax = std::min(vmax, allowed);
        }
        float off = std::fabs(Vector3DotProduct(Vector3Subtract(car.pos, s.pos), s.right));
        if (off > w.roadHalfWidth) vmax = std::min(vmax, 14.0f);
        float fwdDot = Vector3DotProduct(car.Fwd(), s.tan);
        if (fwdDot < 0.3f) vmax = std::min(vmax, 6.0f);
        if (speed < vmax) in.throttle = Sat((vmax - speed) / 3.0f + 0.4f);
        else if (speed > vmax + 1.5f) in.brake = Sat((speed - vmax) / 6.0f);
        return in;
    }
};

}  // namespace rally
