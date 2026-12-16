// Dustline Rally - simple line-following driver used for the attract mode demo and self tests.
#pragma once

#include <vector>

#include "car.hpp"
#include "world.hpp"

namespace rally {

struct AiDriver {
    int idx = 0;
    float pace = 0.92f;  // fraction of the theoretical corner speed
    // traffic: an overtaking line to blend towards and a speed cap when boxed in behind a car
    float avoidLat = 0, avoidW = 0;
    float followSpeed = 1e9f;

    struct Other {
        const Car* car;
        float progress;
    };

    // Look for a car just ahead on our line; pick the side with room to pass, or tuck in behind it.
    void Traffic(const Car& self, float selfProgress, const std::vector<Other>& others, const World& w, float dt) {
        const TrackSample& s = w.Sample(idx);
        float myLat = Vector3DotProduct(Vector3Subtract(self.pos, s.pos), s.right);
        float bestGap = 1e9f, otherLat = 0, otherSpeed = 0;
        for (const Other& o : others) {
            if (o.car == &self) continue;
            float gap = o.progress - selfProgress;
            if (gap <= 0.5f || gap > 18.0f) continue;
            float lat = Vector3DotProduct(Vector3Subtract(o.car->pos, s.pos), s.right);
            if (std::fabs(lat - myLat) > 2.3f) continue;
            if (gap < bestGap) {
                bestGap = gap;
                otherLat = lat;
                otherSpeed = Vector3DotProduct(o.car->vel, s.tan);
            }
        }
        followSpeed = 1e9f;
        if (bestGap < 1e8f) {
            float hw = w.roadHalfWidth - 1.0f;
            float left = otherLat - 2.4f, right = otherLat + 2.4f;
            bool okL = std::fabs(left) <= hw, okR = std::fabs(right) <= hw;
            bool goRight = okR && (!okL || std::fabs(right - myLat) < std::fabs(left - myLat));
            avoidLat = Clampf(goRight ? right : left, -hw, hw);
            avoidW = std::min(1.0f, avoidW + dt * 3.0f);
            // tuck in behind a moving car; a stopped or crashed one is simply driven around
            if (bestGap < 9.0f && otherSpeed > 5.0f) followSpeed = otherSpeed + bestGap * 0.7f;
        } else {
            avoidW = std::max(0.0f, avoidW - dt * 1.2f);
        }
    }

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
        lateral += (avoidLat - lateral) * avoidW;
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
        vmax = std::min(vmax, std::max(followSpeed, 4.0f));
        if (speed < vmax) in.throttle = Sat((vmax - speed) / 3.0f + 0.4f);
        else if (speed > vmax + 1.5f) in.brake = Sat((speed - vmax) / 6.0f);
        return in;
    }
};

}  // namespace rally
