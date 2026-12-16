// Dustline Rally - particles (dust, gravel, sparks, flames) and skid marks.
#pragma once

#include "common.hpp"
#include <vector>

namespace rally {

class World;

// Spray: water thrown up by tyres. Flash: brief additive glare (camera flashes). Ember: firework sparks (no ground bounce).
enum class PType : unsigned char { Dust, Debris, Spark, Flame, Spray, Flash, Ember };

struct Particle {
    Vector3 p, v;
    float life, maxLife;
    float size0, size1;
    float rot, rotVel;
    Color col;
    PType type;
};

class Effects {
public:
    void Clear();
    void Emit(PType type, Vector3 p, Vector3 v, Color c, float size0, float size1, float life);
    void Update(float dt, const World& w);
    void Draw(const Camera3D& cam, Texture2D smoke, Vector3 light);
    // wind drifts lingering dust; sun direction/colour give dust its back-lit glow
    void SetAir(Vector3 wind, Vector3 sunDir, Vector3 sunColor, float dustLinger) {
        this->wind = wind; this->sunDir = sunDir; this->sunColor = sunColor; linger = dustLinger;
    }
    size_t Count() const { return parts.size(); }

    // Skid marks: one trail per wheel (four per car, up to eight cars).
    static constexpr int kSkidTrails = 32;
    void Skid(int wheel, Vector3 p, Vector3 side, float intensity, bool active, Color tone);
    void DrawSkids(Vector3 camPos) const;

private:
    struct SkidQuad {
        Vector3 a0, a1, b0, b1;
        Color c;
    };
    struct Trail {
        bool active = false;
        Vector3 l, r, p;
        float intensity = 0;
    };
    std::vector<Particle> parts;
    std::vector<SkidQuad> skids;
    size_t skidHead = 0;
    Trail trails[kSkidTrails];
    std::vector<int> order;
    Vector3 wind{0, 0, 0}, sunDir{0, 1, 0}, sunColor{1, 1, 1};
    float linger = 1.0f;
};

}  // namespace rally
