// Dustline Rally - procedural stage: terrain, road, scenery, pace notes.
#pragma once

#include "common.hpp"
#include <string>
#include <vector>

namespace rally {

enum class ThemeId { Forest, Snow, Desert, Night, Rain };

struct Theme {
    const char* name;
    Color grassA, grassB, dirt, rock, peak, road, trunk, leafA, leafB;
    Color skyZenith, skyHorizon, fog, sun, ambientSky, ambientGround, dust;
    Vector3 sunDir;          // direction towards the sun
    float fogDensity;
    float roadGrip, offGrip;
    float treeDensity;
    float cloudCover;
    float terrainAmp;
    bool snowyTrees, desert;
    float rain = 0.0f;       // rain streak density 0..1
    float snowfall = 0.0f;   // falling snow density 0..1
    bool night = false;      // headlights on, dark sky
    float glare = 1.0f;      // sun glare strength in post processing
};
const Theme& GetTheme(ThemeId id);

struct StageDef {
    const char* name;
    const char* region;
    ThemeId theme;
    uint32_t seed;
    float radius;     // average loop radius (m)
    int controlPoints;
    float wiggle;     // radial irregularity 0..0.4
};
const std::vector<StageDef>& Stages();

struct TrackSample {
    Vector3 pos;    // centre line (road surface height)
    Vector3 tan;    // horizontal tangent
    Vector3 right;  // horizontal right vector
    float dist;
    float curv;     // signed curvature 1/m (positive = left)
};

struct PaceNote {
    float dist = 0, length = 0;
    int dir = 0;       // -1 left, +1 right, 0 none (crest / jump)
    int severity = 6;  // 1 (slow) .. 6 (fast); 0 = hairpin
    bool crest = false, jump = false, longCorner = false, tightens = false, opens = false;
    std::string Label() const;
};

enum class ObsKind : unsigned char { Tree, Rock, Wood, Hay, Metal, Car };

struct Obstacle {
    float x, z, r, h;
    ObsKind kind = ObsKind::Tree;
};

enum class ChunkKind { Terrain, Road, Props, Foliage };

struct DrawChunk {
    Mesh mesh{};
    ChunkKind kind;
    Vector3 center;
    float radius;
};

class World {
public:
    ~World() { Unload(); }

    // Builds all CPU-side data. If `buildMeshes` is false no GPU resources are created
    // (used by the headless physics self-test).
    void Generate(const StageDef& def, bool buildMeshes = true);
    void Unload();

    float Height(float x, float z) const;
    Vector3 Normal(float x, float z) const;
    float RoadAmount(float x, float z) const;
    float Grip(float x, float z) const;

    int SampleCount() const { return (int)track.size(); }
    const TrackSample& Sample(int i) const {
        int n = (int)track.size();
        return track[((i % n) + n) % n];
    }
    float TrackLength() const { return length; }
    float SampleSpacing() const { return ds; }
    int FindNearest(Vector3 p, int hint, int window) const;
    // Position on the centre line at arbitrary distance along the loop.
    Vector3 PointAt(float dist, float lateral = 0.0f) const;
    Vector3 TangentAt(float dist) const;

    template <typename F>
    void ForEachObstacleNear(float x, float z, float radius, F&& fn) const {
        int x0 = (int)std::floor((x - radius + half) / obsCell), x1 = (int)std::floor((x + radius + half) / obsCell);
        int z0 = (int)std::floor((z - radius + half) / obsCell), z1 = (int)std::floor((z + radius + half) / obsCell);
        for (int gz = std::max(z0, 0); gz <= std::min(z1, obsN - 1); ++gz)
            for (int gx = std::max(x0, 0); gx <= std::min(x1, obsN - 1); ++gx)
                for (int idx : obsGrid[gz * obsN + gx]) fn(obstacles[idx]);
    }

    float WorldHalf() const { return half; }

    const Theme* theme = nullptr;
    const StageDef* def = nullptr;
    float roadHalfWidth = 3.6f;

    std::vector<TrackSample> track;
    std::vector<PaceNote> notes;
    std::vector<DrawChunk> chunks;
    std::vector<Vector3> spectators;  // positions of spectator groups (for camera / audio flavour)
    struct Person {
        Vector3 pos;
        float yaw, scale;
        Color jacket, skin, flag;
        bool hasFlag, camera;
        Vector3 away;  // flat direction away from the road
    };
    std::vector<Person> people;      // animated spectators (drawn by Crowd)

    // Shortcuts: rough, narrow cut-throughs across the inside of long bends, each with a kicker.
    struct Shortcut {
        int from = 0, to = 0;  // track sample indices where it leaves and rejoins the stage
        Vector3 a{}, b{};      // end points on the centre line
        float len = 0;
    };
    std::vector<Shortcut> shortcuts;
    static constexpr float kShortcutHalfWidth = 2.8f;
    // If p is on a shortcut, returns its index and the fraction travelled (0..1); otherwise -1.
    int ShortcutAt(Vector3 p, float* frac = nullptr) const;
    float ShortcutHeight(const Shortcut& sc, float t) const;

private:
    float NaturalHeight(float x, float z) const;
    float CoarseTrackDist(float x, float z) const;
    float GridSample(const std::vector<float>& g, float x, float z) const;
    void BuildTrack(Rng& rng);
    void BuildHeightfield();
    void BuildNotes();
    void BuildScenery(Rng& rng, bool meshes);
    void BuildTerrainMeshes();
    void BuildRoadMesh();
    void FindShortcuts();
    void AddObstacle(float x, float z, float r, float h, ObsKind kind = ObsKind::Tree);

    float size = 1600.0f, half = 800.0f, cell = 2.5f;
    int res = 0;
    std::vector<float> heights, roadAmt, roadDist;
    int coarseRes = 0;
    float coarseCell = 16.0f;
    std::vector<float> coarseDist;

    float ds = 2.0f, length = 0;
    uint32_t seed = 1;

    std::vector<Obstacle> obstacles;
    std::vector<std::vector<int>> obsGrid;
    int obsN = 0;
    float obsCell = 20.0f;
};

}  // namespace rally
