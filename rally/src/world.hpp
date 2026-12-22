// Dustline Rally - procedural stage: terrain, road, scenery, pace notes.
#pragma once

#include "common.hpp"
#include "maps.hpp"
#include <functional>
#include <string>
#include <vector>

namespace rally {

class MeshBuilder;

enum class ThemeId { Forest, Snow, Desert, Night, Rain, City, Circuit, Docks };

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
    bool dusk = false;       // low sun after sunset: headlights on, but the sky still glows
    int roadStyle = 0;       // 0 gravel rally stage, 1 city street, 2 race circuit, 3 concrete drift park
    float roadHalf = 3.6f;   // half the width of the road (m)
    // how loose the surface is: 1 = gravel / dirt / snow (soft, progressive tyre grip, high drag),
    // 0 = sealed tarmac or concrete (stiff, sharp grip with a clear peak, low drag)
    float roadLoose = 1.0f;
    float offLoose = 1.0f;
};
const Theme& GetTheme(ThemeId id);
// Time of day: 0 = the stage's own light, 1 = golden hour (low warm sun), 2 = dusk (sun on the horizon, lights on).
// Night and storm stages keep their own light.
Theme ThemeAtTime(const Theme& base, int timeOfDay);
const char* TimeOfDayName(int timeOfDay);

struct StageDef {
    const char* name;
    const char* region;
    ThemeId theme;
    uint32_t seed;
    float radius;     // average loop radius (m)
    int controlPoints;
    float wiggle;     // radial irregularity 0..0.4
    int kind = 0;     // StageKind
};
// what a stage is used for: rally stages, street races in the city (also the free roam map), circuit races, drift
enum StageKind { kRallyStage = 0, kStreetStage = 1, kCircuitStage = 2, kDriftStage = 3 };
int StageOfKind(int kind, int nth = 0);  // index into Stages() of the nth stage of a kind (-1 if none)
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

enum class ChunkKind { Terrain, Road, Props, Foliage, Water, Glow };

// a light source found in the stage's glowing geometry (lamp heads, lit windows, signs, flood lights)
struct LightSrc {
    Vector3 pos;
    Vector3 col;      // colour, brightest channel 1
    float power;      // brightness (scaled emissive area)
    Vector3 dir{0, 0, 0};  // facing for a one-sided light (tail lamps shine backwards only); zero = all round
};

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
    // tyre surface under a point: friction coefficient and looseness (see Theme::roadLoose)
    void Surface(float x, float z, float& mu, float& loose) const;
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
    // Puddles sit in the wheel ruts of wet stages. `dist` along the stage, `lateral` from the centre line (+ = right).
    // Mirrors the road shader so splashes happen where the water is drawn. Returns 0..1.
    float PuddleAt(float dist, float lateral) const;
    // along-track distance and lateral offset of a point near the road
    void TrackCoords(Vector3 p, int hint, float& dist, float& lateral) const;

    const Theme* theme = nullptr;
    const StageDef* def = nullptr;
    int timeOfDay = 0;   // set before Generate
    Theme themeStore{};
    float roadHalfWidth = 3.6f;

    std::vector<TrackSample> track;
    std::vector<PaceNote> notes;
    std::vector<DrawChunk> chunks;
    std::vector<LightSrc> lights;     // every lamp, lit window and sign, as point lights (built with the meshes)
    // the terrain grid on the GPU, for scenery drawn by the shaders themselves (the dense grass around the camera):
    // groundTex = height, distance to the road, grass amount; groundColTex = the terrain's colour
    Texture2D groundTex{}, groundColTex{};
    float GridHalf() const { return half; }
    float GridCell() const { return cell; }
    int GridRes() const { return res; }
    std::vector<Vector3> spectators;  // positions of spectator groups (for camera / audio flavour)
    struct Person {
        Vector3 pos;
        float yaw, scale;
        Color jacket, skin, flag;
        bool hasFlag, camera;
        Vector3 away;  // flat direction away from the road
    };
    // people strolling along the pavements of the city (drawn and animated by Crowd)
    struct Walker {
        float s, lat, speed;  // start along the road (m), offset from the centre line, metres per second (negative = back)
        float phase, scale;
        Color jacket, skin;
    };
    std::vector<Walker> walkers;
    // the city's plan: side streets, building lots, alleys and small parks (world_city.cpp)
    struct CityStreet { Vector3 o, dir, right; float d0, len, half; int idx, side; };  // o = on the main road's centre line
    enum class LotKind { Shop, Tower, Back, Park };
    struct CityLot { Vector3 c; float yaw, hw, hd, H; LotKind kind; unsigned blank, service; };  // +z faces the street
    struct CityAlley { Vector3 c; float yaw, hw, hd; };
    std::vector<CityStreet> streets;
    std::vector<CityLot> lots;
    std::vector<CityAlley> alleys;
    static constexpr float kKerb = 0.13f;       // the pavements' height above the road
    float StreetDistance(float x, float z) const;  // to the edge of the nearest side street's asphalt (negative = on it)
    void PlanCity();
    void BuildCity(bool meshes, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage, std::vector<MeshBuilder>& glow,
                   std::vector<MeshBuilder>& glass, const std::function<int(float, float)>& region);
    std::vector<Person> people;      // animated spectators (drawn by Crowd)

    // Shortcuts: rough, narrow cut-throughs across the inside of long bends, each with a kicker.
    struct Shortcut {
        int from = 0, to = 0;  // track sample indices where it leaves and rejoins the stage
        Vector3 a{}, b{};      // end points on the centre line
        float len = 0;
    };
    std::vector<Shortcut> shortcuts;
    int bridgeIdx = -1;               // track sample at the middle of the wooden bridge (-1 = none)
    int tunnelIdx = -1, tunnelLen = 0;  // first sample and length (samples) of the tunnel (-1 = none)
    std::vector<char> busy;           // samples taken by the bridge / tunnel (no poles or boards there)
    static constexpr float kShortcutHalfWidth = 2.8f;
    // The player's garage on the street map: a flat lot beside the road with a short driveway.
    // Local frame: +Z points out through the door towards the road; the transform is
    // MatrixRotateY(yaw) * MatrixTranslate(pos), the same as ToWorld.
    struct Garage {
        bool on = false;
        Vector3 pos{};    // centre of the floor
        float yaw = 0;    // rotation about Y of the building's local frame
        float halfW = 9.0f, halfD = 7.5f;  // floor half extents (local X, local Z)
        Vector3 ToWorld(Vector3 l) const {
            float c = std::cos(yaw), s = std::sin(yaw);
            return {pos.x + l.x * c + l.z * s, pos.y + l.y, pos.z - l.x * s + l.z * c};
        }
        Vector3 ToLocal(Vector3 w) const {
            float c = std::cos(yaw), s = std::sin(yaw);
            float dx = w.x - pos.x, dz = w.z - pos.z;
            return {dx * c - dz * s, w.y - pos.y, dx * s + dz * c};
        }
        Vector3 doorWorld{};  // middle of the door opening
        float driveLen = 0;   // driveway length from the door to the road edge
    } garage;
    // solid obstacles added after generation (garage walls); kept in the same grid as trees and rocks
    void AddSolid(float x, float z, float r, float h, ObsKind kind = ObsKind::Metal) { AddObstacle(x, z, r, h, kind); }
    bool Tarmac() const { return theme && theme->roadStyle > 0; }
    // If p is on a shortcut, returns its index and the fraction travelled (0..1); otherwise -1.
    int ShortcutAt(Vector3 p, float* frac = nullptr) const;
    float ShortcutHeight(const Shortcut& sc, float t) const;

    // --- hand-designed maps (maps.hpp)
    const MapDesign* design = nullptr;
    // side roads, resampled every 2 m with their road heights
    struct SideRoad {
        std::vector<Vector3> pts;
        float half = 2.8f;
        rally::Surface surface = rally::Surface::Gravel;
        const char* name = nullptr;
    };
    std::vector<SideRoad> sideRoads;
    // rivers resampled every 4 m with the height of their water surface (falling along the flow)
    struct RiverRun {
        std::vector<V2> pts;
        std::vector<float> surf;
        float w = 12, depth = 2.6f;
        const char* name = nullptr;
    };
    std::vector<RiverRun> riverRuns;
    std::vector<float> lakeLevel;      // per design lake
    std::vector<int> bridges;          // track samples at the middle of each bridge
    std::vector<float> bridgeHalf;     // half length of each bridge (samples)
    // a building's footprint for the map sheet
    struct PlanBox {
        float x, z, yaw, hw, hd, h;
        Color roof;
    };
    std::vector<PlanBox> planBoxes;
    // the water surface height on the terrain grid (-1e9 where dry)
    std::vector<float> waterLevel;
    float WaterAt(float x, float z) const;  // water surface height at a point (-1e9 where dry)
    const MapZone* ZoneAt(float x, float z) const;
    float TreeDensityAt(float x, float z) const;
    // writes the built map for the map sheet renderer (tools/mapsheet.py)
    bool ExportPlan(const char* dir) const;
    float Res() const { return (float)res; }
    const std::vector<float>& HeightGrid() const { return heights; }

private:
    float NaturalHeight(float x, float z) const;
    float DesignBase(float x, float z) const;     // design terrain before lakes and rivers
    float DesignNatural(float x, float z) const;  // with the lake basins
    float LakeShape(int i, float x, float z) const;  // 0 at the centre, 1 on the shore
    void PrepareDesign();
    void BuildSideRoads();
    void CarveRivers();
    void FindBridges();
    void FlattenPads();
    void ComputeWaterLevel();
    void ComputeGroundColors();
    void BuildWaterMeshes(std::vector<MeshBuilder>& water, const std::function<int(float, float)>& region);
    void BuildSideRoadMeshes();
    void BuildDesignPlaces(Rng& rng, bool meshes, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                           std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region);
    void BuildPlace(const MapPlace& p, Rng& rng, bool meshes, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                    std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region);
    void AddPlanBox(float x, float z, float yaw, float hw, float hd, float h, Color roof) {
        planBoxes.push_back({x, z, yaw, hw, hd, h, roof});
    }
    std::vector<unsigned char> zoneGrid;  // design zone index + 1 every 5 m (0 = none)
    int zoneRes = 0;
    std::vector<float> grassAmt;          // where blades of grass grow (0..1) on the terrain grid
    float CoarseTrackDist(float x, float z) const;
    float GridSample(const std::vector<float>& g, float x, float z) const;
    void BuildTrack(Rng& rng);
    void BuildHeightfield();
    void BuildNotes();
    void BuildScenery(Rng& rng, bool meshes);
    void BuildTerrainMeshes();
    void BuildRoadMesh();
    void BuildVergeMesh();
    void BuildOutcrops(bool meshes);
    std::vector<Color> groundCol;  // the terrain's colour at each grid point (kept for the verge strips)
    Color GroundColorAt(float x, float z) const;
    void FindShortcuts();
    void PlaceGarage();
    void FlattenGarage(std::vector<float>& h);
    bool InGarageLot(float x, float z, float margin) const;
    void BuildTarmacScenery(Rng& rng, bool meshes, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                            std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region);
    void BuildCircuitDetail(Rng& rng, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                            std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region);
    void BuildDriftDetail(Rng& rng, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                          std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region);
    void BuildRallyDetail(Rng& rng, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                          std::vector<MeshBuilder>& glow, const std::function<int(float, float)>& region);
    float RoadDistance(float x, float z) const { return GridSample(roadDist, x, z); }
    bool KeptOut(float x, float z, float r) const;
    float roadD(float x, float z) const { return GridSample(roadDist, x, z); }
    std::vector<Vector3> keepOut;      // (x, radius, z) circles nothing may be built in
    std::vector<MeshBuilder>* glassOut = nullptr;  // window glass goes here while scenery is built (drawn reflective)
    friend struct DetailCtx;
    void FlushChunks(std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage, std::vector<MeshBuilder>& glow,
                     std::vector<MeshBuilder>& water);
    void CarveBridge();       // picks a dip in the road and cuts a gully across it for the wooden bridge
    void PickTunnel();
    void BuildStructures(Rng& rng, bool meshes, std::vector<MeshBuilder>& props, std::vector<MeshBuilder>& foliage,
                         std::vector<MeshBuilder>& glow, std::vector<MeshBuilder>& water,
                         const std::function<int(float, float)>& region);
    bool NearShortcut(float x, float z, float margin) const;
    bool Blocked(float x, float z, float r) const;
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

class MeshBuilder;
// A conifer standing at (x, y, z), h its base height before a random stretch; returns the final height. Shared
// with the renderer, which renders a few into the impostors that stand in for the distant forest.
float BuildConifer(MeshBuilder& mb, float x, float y, float z, float h, const Theme& t, Rng& rng);

// a broadleaf tree with forked limbs and a crown of several clumps (world_city.cpp)
void StreetTree(MeshBuilder& fb, Vector3 b, float h, const Theme& t, Rng& rng, bool birch = false);
// an everyday road car (world_city.cpp): matt parts and reflective parts. kind: 0 saloon, 1 hatch, 2 van
void BuildCityCar(MeshBuilder& matt, MeshBuilder& shiny, const Matrix& xf, Color body, int kind);

}  // namespace rally
