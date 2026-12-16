// Dustline Rally - shared math, noise and small utilities.
#pragma once

#include "raylib.h"
#include "raymath.h"

// Phones and browsers get lighter scenery and weather.
#if defined(__ANDROID__) || defined(__EMSCRIPTEN__)
#define DUSTLINE_LIGHT 1
#endif

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace rally {

constexpr float kPi = 3.14159265358979f;
constexpr float kTwoPi = 6.28318530717958f;
constexpr float kGravity = 9.81f;

inline float Sat(float x) { return x < 0.0f ? 0.0f : (x > 1.0f ? 1.0f : x); }
inline float Clampf(float x, float a, float b) { return x < a ? a : (x > b ? b : x); }
inline float SmoothStep(float e0, float e1, float x) {
    float t = Sat((x - e0) / (e1 - e0));
    return t * t * (3.0f - 2.0f * t);
}
inline float Sign(float x) { return x < 0.0f ? -1.0f : 1.0f; }
inline float Approach(float cur, float target, float delta) {
    if (cur < target) return std::min(cur + delta, target);
    return std::max(cur - delta, target);
}
// Frame-rate independent exponential smoothing.
inline float Damp(float a, float b, float lambda, float dt) { return a + (b - a) * (1.0f - std::exp(-lambda * dt)); }
inline Vector3 DampV(Vector3 a, Vector3 b, float lambda, float dt) {
    return Vector3Lerp(a, b, 1.0f - std::exp(-lambda * dt));
}
inline float WrapAngle(float a) {
    while (a > kPi) a -= kTwoPi;
    while (a < -kPi) a += kTwoPi;
    return a;
}
inline float DampAngle(float a, float b, float lambda, float dt) {
    return a + WrapAngle(b - a) * (1.0f - std::exp(-lambda * dt));
}

inline Vector3 V3(float x, float y, float z) { return Vector3{x, y, z}; }
inline Vector3 Neg(Vector3 v) { return Vector3{-v.x, -v.y, -v.z}; }
inline Vector3 FlatNorm(Vector3 v) {
    v.y = 0;
    float l = std::sqrt(v.x * v.x + v.z * v.z);
    return l > 1e-5f ? Vector3{v.x / l, 0, v.z / l} : Vector3{0, 0, 1};
}

inline Color Rgb(int r, int g, int b, int a = 255) {
    return Color{(unsigned char)r, (unsigned char)g, (unsigned char)b, (unsigned char)a};
}
inline Color ColorScale(Color c, float k) {
    auto f = [k](unsigned char v) { return (unsigned char)Clampf(v * k, 0.0f, 255.0f); };
    return Color{f(c.r), f(c.g), f(c.b), c.a};
}
inline Color ColorMix(Color a, Color b, float t) {
    t = Sat(t);
    return Color{(unsigned char)(a.r + (b.r - a.r) * t), (unsigned char)(a.g + (b.g - a.g) * t),
                 (unsigned char)(a.b + (b.b - a.b) * t), (unsigned char)(a.a + (b.a - a.a) * t)};
}
inline Color WithAlpha(Color c, float a) {
    c.a = (unsigned char)Clampf(a * 255.0f, 0.0f, 255.0f);
    return c;
}
inline Vector3 ColorVec(Color c) { return Vector3{c.r / 255.0f, c.g / 255.0f, c.b / 255.0f}; }

// ---------------------------------------------------------------------------
// Hashing / noise
// ---------------------------------------------------------------------------
inline uint32_t Hash32(uint32_t x) {
    x ^= x >> 16; x *= 0x7feb352du;
    x ^= x >> 15; x *= 0x846ca68bu;
    x ^= x >> 16;
    return x;
}
inline uint32_t Hash2(int x, int y, uint32_t seed) {
    return Hash32((uint32_t)x * 0x8da6b343u ^ Hash32((uint32_t)y * 0xd8163841u ^ seed));
}
inline float HashF(int x, int y, uint32_t seed) { return (Hash2(x, y, seed) & 0xFFFFFFu) / 16777215.0f; }

// Smooth value noise in [-1, 1]. If period > 0 the noise tiles with that period.
inline float ValueNoise(float x, float y, uint32_t seed, int period = 0) {
    float fx0 = std::floor(x), fy0 = std::floor(y);
    int xi = (int)fx0, yi = (int)fy0;
    float fx = x - fx0, fy = y - fy0;
    float u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    auto H = [&](int a, int b) {
        if (period > 0) { a = ((a % period) + period) % period; b = ((b % period) + period) % period; }
        return HashF(a, b, seed);
    };
    float a = H(xi, yi), b = H(xi + 1, yi), c = H(xi, yi + 1), d = H(xi + 1, yi + 1);
    return ((a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v) * 2.0f - 1.0f;
}
inline float Fbm(float x, float y, uint32_t seed, int octaves, int period = 0) {
    float sum = 0, amp = 0.5f, norm = 0;
    for (int i = 0; i < octaves; ++i) {
        sum += amp * ValueNoise(x, y, seed + (uint32_t)i * 1013u, period);
        norm += amp;
        x *= 2.0f; y *= 2.0f; amp *= 0.5f;
        if (period > 0) period *= 2;
    }
    return sum / norm;
}
inline float RidgeFbm(float x, float y, uint32_t seed, int octaves) {
    float sum = 0, amp = 0.5f, norm = 0;
    for (int i = 0; i < octaves; ++i) {
        float n = 1.0f - std::fabs(ValueNoise(x, y, seed + (uint32_t)i * 7919u));
        sum += amp * n * n;
        norm += amp;
        x *= 2.03f; y *= 2.03f; amp *= 0.5f;
    }
    return sum / norm;
}

// Small fast deterministic RNG (xorshift64*).
struct Rng {
    uint64_t s;
    explicit Rng(uint64_t seed = 1) : s(seed * 0x9E3779B97F4A7C15ull + 0x632BE59BD9B4E019ull) {
        if (s == 0) s = 1;
    }
    uint32_t Next() {
        s ^= s >> 12; s ^= s << 25; s ^= s >> 27;
        return (uint32_t)((s * 0x2545F4914F6CDD1Dull) >> 32);
    }
    float F() { return (Next() & 0xFFFFFFu) / 16777216.0f; }
    float Range(float a, float b) { return a + (b - a) * F(); }
    int Int(int lo, int hi) { return lo + (int)(Next() % (uint32_t)(hi - lo + 1)); }
    bool Chance(float p) { return F() < p; }
};

Rng& FxRng();  // shared RNG for cosmetic randomness

}  // namespace rally
