// Dustline Rally - the hand-designed rally maps (see maps.hpp).
#include "maps.hpp"

#include <cmath>
#include <cstring>

namespace rally {

bool PointInPoly(const std::vector<V2>& poly, float x, float z) {
    bool in = false;
    size_t n = poly.size();
    for (size_t i = 0, j = n - 1; i < n; j = i++) {
        const V2& a = poly[i];
        const V2& b = poly[j];
        if (((a.z > z) != (b.z > z)) && (x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x)) in = !in;
    }
    return in;
}

float PolylineDist(const std::vector<V2>& pts, float x, float z, bool loop, int* seg, float* tOut) {
    float best = 1e9f;
    size_t n = pts.size();
    if (n == 0) return best;
    if (n == 1) return std::sqrt((x - pts[0].x) * (x - pts[0].x) + (z - pts[0].z) * (z - pts[0].z));
    size_t segs = loop ? n : n - 1;
    for (size_t i = 0; i < segs; ++i) {
        const V2& a = pts[i];
        const V2& b = pts[(i + 1) % n];
        float abx = b.x - a.x, abz = b.z - a.z;
        float len2 = abx * abx + abz * abz + 1e-6f;
        float t = ((x - a.x) * abx + (z - a.z) * abz) / len2;
        t = t < 0 ? 0 : (t > 1 ? 1 : t);
        float px = a.x + abx * t - x, pz = a.z + abz * t - z;
        float d = px * px + pz * pz;
        if (d < best) {
            best = d;
            if (seg) *seg = (int)i;
            if (tOut) *tOut = t;
        }
    }
    return std::sqrt(best);
}

namespace {

// a rectangle as a polygon: centre, half extents and a turn (radians)
std::vector<V2> Rect(float cx, float cz, float hx, float hz, float ang = 0.0f) {
    float c = std::cos(ang), s = std::sin(ang);
    std::vector<V2> p;
    const float k[4][2] = {{-1, -1}, {1, -1}, {1, 1}, {-1, 1}};
    for (auto& q : k) {
        float lx = q[0] * hx, lz = q[1] * hz;
        p.push_back({cx + lx * c - lz * s, cz + lx * s + lz * c});
    }
    return p;
}

// ---------------------------------------------------------------------------------------------------------------
// Kallio Ridge - Nordic forest. Fast, flowing gravel through pine forest between two lakes: it climbs the flank
// of the Kallio ridge in the north, drops past the village church, runs the east shore of Kallionjarvi, crosses
// the Myllyjoki river on the old mill bridge and sweeps back west over a string of crests.
MapDesign Kallio() {
    MapDesign d;
    d.key = "Kallio Ridge";
    d.blurb = "Fast pine forest gravel between two lakes: crests, a river bridge and the Kallio climb";
    d.baseAmp = 1.7f;
    d.rim = 150.0f;
    d.treeBase = 0.85f;
    d.route = {
        {-90, -250},  {20, -285},   {120, -255},  {175, -175},  {215, -95},   {300, -45},   {400, -60},
        {480, -20},   {515, 60},    {480, 130},   {410, 120},   {360, 160},   {330, 240},   {360, 320},
        {330, 410},   {240, 460},   {130, 440},   {30, 410},    {-70, 450},   {-180, 470},  {-290, 430},
        {-410, 420},  {-500, 340},  {-510, 230},  {-450, 140},  {-360, 90},   {-330, 10},   {-400, -60},
        {-470, -150}, {-450, -250}, {-380, -330}, {-280, -360}, {-180, -310},
    };
    d.ridges = {
        {{{-760, -180}, {-560, -250}, {-380, -400}, {-160, -520}, {80, -620}}, 62.0f, 210.0f},
    };
    d.hills = {
        {-150, 150, 150, 26},
        {200, 250, 120, 30},
        {470, 330, 160, 42},
        {-600, 120, 140, 40},
        {60, 0, 110, 14},
    };
    d.lakes = {
        {330, -330, 150, 6.0f, LakeKind::Water, 1.35f, 0.5f, "Kallionjarvi"},
        {-300, 250, 95, 4.0f, LakeKind::Water, 1.2f, -0.4f, "Pikkulampi"},
    };
    d.rivers = {
        {{{20, 650}, {45, 560}, {70, 430}, {95, 320}, {110, 200}, {150, 90}, {150, -20}, {205, -110}, {240, -210}}, 13.0f, 2.8f, "Myllyjoki"},
    };
    d.zones = {
        // the village fields and gardens north of the river bend
        {ZoneKind::Village, {{-200, -250}, {-40, -235}, {-25, -150}, {-190, -140}}},
        {ZoneKind::Field, Rect(-60, -110, 75, 40, 0.15f), 1.0f, kWheat, 0.15f},
        {ZoneKind::Field, Rect(-200, -80, 55, 45, -0.3f), 1.0f, kHay, -0.3f},
        {ZoneKind::Field, Rect(40, -175, 45, 35, 0.4f), 1.0f, kPlough, 0.4f},
        {ZoneKind::Meadow, {{-260, -230}, {-205, -250}, {-200, -150}, {-280, -150}}},
        // the farm by the river in the south
        {ZoneKind::Field, Rect(190, 360, 60, 40, 0.6f), 1.0f, kRapeseed, 0.6f},
        {ZoneKind::Field, Rect(10, 330, 55, 45, -0.2f), 1.0f, kStubble, -0.2f},
        {ZoneKind::Meadow, Rect(-20, 520, 70, 40, 0.1f)},
        // logged clearings and a bog
        {ZoneKind::Clearing, Rect(-430, 0, 70, 50, 0.7f)},
        {ZoneKind::Clearing, Rect(420, 210, 60, 45, -0.5f)},
        {ZoneKind::Marsh, {{-420, 250}, {-380, 200}, {-330, 330}, {-410, 340}}},
        // birch woods around the small lake
        {ZoneKind::Birch, {{-420, 160}, {-200, 160}, {-190, 360}, {-400, 380}}, 0.8f},
        // bare granite on the ridge top
        {ZoneKind::Rock, {{-300, -470}, {-120, -500}, {-60, -440}, {-250, -420}}},
    };
    d.roads = {
        // village street from the stage down to the lake shore, past the church
        {{{-120, -270}, {-110, -200}, {-60, -160}, {40, -140}, {130, -150}, {190, -230}}, 3.0f, Surface::Gravel, false, "Kirkkotie"},
        // forest road over the central hill to the river farm
        {{{-110, -200}, {-150, -60}, {-100, 60}, {20, 120}, {100, 230}, {140, 340}, {200, 445}}, 2.8f, Surface::Gravel, false, "Metsatie"},
        // track to the small lake and the cabins
        {{{-360, 90}, {-300, 160}, {-250, 190}}, 2.4f, Surface::Dirt},
        // logging road up onto the ridge
        {{{-280, -360}, {-230, -430}, {-140, -470}, {-40, -480}}, 2.6f, Surface::Dirt, false, "Harjutie"},
    };
    d.villages = {{-110, -195, 95, 16, "Kallio"}};
    d.places = {
        {PlaceKind::Church, -150, -205, 0.3f, 1.0f, "Kallio church"},
        {PlaceKind::ServicePark, -60, -300, 0.0f, 1.0f, "Service park"},
        {PlaceKind::Farm, 150, 300, 2.2f, 1.0f, "Myllyla farm"},
        {PlaceKind::Farm, -260, -60, 0.9f, 1.0f},
        {PlaceKind::Sawmill, 260, 160, 1.6f, 1.0f, "Sawmill"},
        {PlaceKind::Sauna, 205, -300, -1.9f, 1.0f},
        {PlaceKind::Sauna, 410, -200, 2.6f, 1.0f},
        {PlaceKind::Sauna, -250, 200, 2.2f, 1.0f},
        {PlaceKind::Cabin, -230, 160, 0.4f, 1.0f},
        {PlaceKind::Cabin, -360, 310, 1.2f, 1.0f},
        {PlaceKind::Tower, -60, -470, 0.0f, 1.0f, "Lookout"},
        {PlaceKind::RadioMast, 150, -520, 0.0f, 1.0f},
        {PlaceKind::TimberStack, 450, -40, 1.1f},
        {PlaceKind::TimberStack, -340, -350, 2.6f},
        {PlaceKind::TimberStack, -495, 290, 1.4f},
        {PlaceKind::Camp, 520, 110, 0.0f, 1.0f, "Spectator camp"},
        {PlaceKind::Camp, -20, 435, 0.0f},
        {PlaceKind::Windmill, -10, -95, 0.0f, 1.0f, "Old mill"},
    };
    return d;
}

std::vector<MapDesign> Build() {
    std::vector<MapDesign> v;
    v.push_back(Kallio());
    return v;
}

}  // namespace

const std::vector<MapDesign>& Designs() {
    static const std::vector<MapDesign> d = Build();
    return d;
}

const MapDesign* FindDesign(const char* stageName) {
    if (!stageName) return nullptr;
    for (const MapDesign& d : Designs())
        if (std::strcmp(d.key, stageName) == 0) return &d;
    return nullptr;
}

}  // namespace rally
