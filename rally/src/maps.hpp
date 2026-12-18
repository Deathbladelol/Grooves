// Dustline Rally - hand-designed rally maps.
//
// Each rally stage is drawn up as a map: the route (a closed loop of waypoints, in the order it is driven),
// the land it runs through (hills, ridges, rivers, lakes), what covers the ground (forest, fields, meadows,
// rock, sand), the side roads, villages and the landmarks along the way. The world builder turns a design into
// terrain, water, roads and scenery, and the map sheets (tools/mapsheet.py) are drawn from that same world, so a
// sheet and the stage you drive are one and the same place.
//
// Coordinates are metres on the 1600 m square map, x to the east, z to the south (the map sheets put north at
// the top), the centre of the map at (0, 0).
#pragma once

#include <vector>

namespace rally {

struct V2 {
    float x, z;
};

// a hill, or a mesa when `flat` > 0 (the fraction of its radius that is a flat top with steep sides)
struct MapHill {
    float x, z, r, h;
    float flat = 0.0f;
};
// a mountain chain along a line: `h` high at its crest, `w` its half width at the foot
struct MapRidge {
    std::vector<V2> pts;
    float h, w;
};
// a river channel, flowing from its first point to its last: `w` wide at the water line, `depth` below its banks
struct MapRiver {
    std::vector<V2> pts;
    float w = 12.0f, depth = 2.6f;
    const char* name = nullptr;
};
enum class LakeKind : unsigned char { Water, Frozen, DryBed };
// a lake: a basin `depth` deep with a ragged shore `r` from its centre (frozen lakes and dry lake beds are flat
// and can be driven on)
struct MapLake {
    float x, z, r;
    float depth = 4.0f;
    LakeKind kind = LakeKind::Water;
    float stretch = 1.0f, angle = 0.0f;  // elongation along `angle` (radians from +x)
    const char* name = nullptr;
};
enum class ZoneKind : unsigned char {
    Forest,     // dense woods (conifers, or the theme's own trees)
    Birch,      // light broadleaf woods
    Field,      // farmland in rows (see MapZone::crop)
    Meadow,     // long grass and wild flowers
    Rock,       // bare rock and scree
    Sand,       // beach, dunes or a sandy wash
    Marsh,      // wet ground, reeds
    Snowfield,  // open snow
    Village,    // gardens and lawns between the houses
    Clearing,   // logged ground: stumps and brash, no standing trees
};
enum Crop { kWheat = 0, kPlough = 1, kGreenCrop = 2, kHay = 3, kRapeseed = 4, kStubble = 5 };
struct MapZone {
    ZoneKind kind;
    std::vector<V2> poly;     // outline (any simple polygon)
    float density = 1.0f;     // trees per unit for woods
    int crop = kWheat;        // fields
    float rows = 0.0f;        // direction of the furrows / mowing stripes (radians from +x)
};
enum class Surface : unsigned char { Gravel, Tarmac, Dirt };
// a side road (not part of the stage): farm tracks, village streets, forest roads; open unless `loop`
struct MapRoad {
    std::vector<V2> pts;
    float half = 2.8f;
    Surface surface = Surface::Gravel;
    bool loop = false;
    const char* name = nullptr;
};
enum class PlaceKind : unsigned char {
    Farm,         // farmhouse, barn and yard
    House,        // a single house
    Church,       // church with a steeple
    Chapel,       // small wayside chapel
    Windmill,     // tower windmill with sails
    WindPump,     // steel farm wind pump with a tank
    WaterTower,
    WindTurbine,  // modern three-blade turbine
    RadioMast,    // lattice mast with red lights
    SkiLift,      // chair lift from (x, z) up to (x2, z2)
    Chalet,
    Cabin,        // log cabin
    Sauna,        // lakeside sauna with a jetty (faces the water along yaw)
    Sawmill,      // mill shed, log yard and stacks
    TimberStack,  // roadside pile of logs
    Silo,         // grain silos
    Ruin,         // castle / tower ruin
    Lighthouse,
    ServicePark,  // team tents and trucks
    Camp,         // spectator camp: tents, cars, fire
    Mine,         // headframe, sheds and spoil heap
    GasStation,
    Trestle,      // timber railway trestle from (x, z) to (x2, z2)
    Arch,         // natural rock arch
    Hut,          // mountain refuge / shepherd's hut
    Dam,          // concrete dam wall from (x, z) to (x2, z2)
    Tower,        // wooden observation tower
};
struct MapPlace {
    PlaceKind kind;
    float x, z;
    float yaw = 0.0f;           // facing (radians, 0 = +z)
    float scale = 1.0f;
    const char* label = nullptr;  // shown on the map sheet
    float x2 = 0.0f, z2 = 0.0f;   // second point for lifts, trestles and dams
};
// a cluster of houses lining the roads near (x, z), out to `r`
struct MapVillage {
    float x, z, r;
    int houses;
    const char* name;
};

struct MapDesign {
    const char* key;         // the stage name it belongs to
    std::vector<V2> route;   // closed loop of waypoints in driving order; the start line is at the first one
    float baseAmp = 1.0f;    // rolling ground between the features
    float rim = 140.0f;      // height of the mountains around the edge of the map
    float treeBase = 0.12f;  // scattered trees outside the woods (0..1)
    float tunnelAt = -1.0f;  // where along the stage a tunnel is dug (fraction of its length), -1 none
    std::vector<MapHill> hills;
    std::vector<MapRidge> ridges;
    std::vector<MapRiver> rivers;
    std::vector<MapLake> lakes;
    std::vector<MapZone> zones;
    std::vector<MapRoad> roads;
    std::vector<MapPlace> places;
    std::vector<MapVillage> villages;
    const char* blurb = nullptr;  // one line about the stage, for the map sheet
};

// the design for a stage, by its name (nullptr for stages that are still generated, like the city)
const MapDesign* FindDesign(const char* stageName);
// all the designs (map sheet export)
const std::vector<MapDesign>& Designs();

bool PointInPoly(const std::vector<V2>& poly, float x, float z);
// distance from (x, z) to a polyline (closed if `loop`); `seg` and `t` say where the nearest point is
float PolylineDist(const std::vector<V2>& pts, float x, float z, bool loop, int* seg = nullptr, float* t = nullptr);

}  // namespace rally
