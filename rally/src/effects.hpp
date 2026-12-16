// Dustline Rally - particles (dust, gravel, sparks, flames) and skid marks.
#pragma once

#include "common.hpp"
#include <vector>

namespace rally {

class World;

enum class PType : unsigned char { Dust, Debris, Spark, Flame };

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

    // Skid marks: one trail per wheel (four per car, up to eight cars).
    static constexpr int kSkidTrails = 32;
    void Skid(int wheel, Vector3 p, Vector3 side, float intensity, bool active, Color tone);
    void DrawSkids() const;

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
};

}  // namespace rally
