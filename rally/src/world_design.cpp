// Dustline Rally - building a stage from its hand-drawn design (maps.hpp): terrain, lakes, rivers, side roads,
// what covers the ground, and the export the map sheets are drawn from.
#include <cmath>
#include <cstdio>
#include <string>

#include "mesh_builder.hpp"
#include "world.hpp"

namespace rally {

namespace {
float Cosine01(float k) { return 0.5f + 0.5f * std::cos(kPi * Clampf(k, 0.0f, 1.0f)); }

// Catmull-Rom through the points, resampled every `step` metres (closed if loop)
std::vector<V2> Smooth(const std::vector<V2>& p, float step, bool loop) {
    std::vector<V2> dense;
    int n = (int)p.size();
    if (n < 2) return p;
    auto P = [&](int i) {
        if (loop) return p[((i % n) + n) % n];
        return p[std::max(0, std::min(n - 1, i))];
    };
    int segs = loop ? n : n - 1;
    for (int i = 0; i < segs; ++i) {
        V2 a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
        float len = std::sqrt((c.x - b.x) * (c.x - b.x) + (c.z - b.z) * (c.z - b.z));
        int sub = std::max(2, (int)(len / 1.0f));
        for (int s = 0; s < sub; ++s) {
            float t = (float)s / sub, t2 = t * t, t3 = t2 * t;
            auto cr = [&](float p0, float p1, float p2, float p3) {
                return 0.5f * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
            };
            dense.push_back({cr(a.x, b.x, c.x, d.x), cr(a.z, b.z, c.z, d.z)});
        }
    }
    if (!loop) dense.push_back(p.back());
    std::vector<V2> out;
    out.push_back(dense[0]);
    float acc = 0;
    for (size_t i = 1; i < dense.size(); ++i) {
        float l = std::sqrt((dense[i].x - dense[i - 1].x) * (dense[i].x - dense[i - 1].x) + (dense[i].z - dense[i - 1].z) * (dense[i].z - dense[i - 1].z));
        acc += l;
        if (acc >= step) {
            out.push_back(dense[i]);
            acc = 0;
        }
    }
    if (!loop && (out.back().x != dense.back().x || out.back().z != dense.back().z)) out.push_back(dense.back());
    return out;
}
}  // namespace

// ------------------------------------------------------------------------------------------------ terrain
float World::DesignBase(float x, float z) const {
    const MapDesign& d = *design;
    float amp = d.baseAmp * theme->terrainAmp;
    float h = Fbm(x * 0.0026f, z * 0.0026f, seed, 5) * 10.0f * amp;
    h += Fbm(x * 0.012f, z * 0.012f, seed + 7, 3) * 2.2f * amp;
    for (const MapHill& hl : d.hills) {
        float dx = x - hl.x, dz = z - hl.z;
        float r = hl.r * (1.0f + 0.14f * Fbm(std::atan2(dz, dx) * 1.3f + hl.x * 0.01f, hl.z * 0.01f, seed + 41, 2));
        float dd = std::sqrt(dx * dx + dz * dz);
        if (dd >= r) continue;
        float k = dd / r;
        float prof = hl.flat > 0 ? 1.0f - SmoothStep(hl.flat, 1.0f, k) : Cosine01(k);
        if (hl.flat > 0) prof = std::pow(prof, 0.6f);  // mesa: steep cliffs under a flat top
        h += hl.h * prof;
    }
    for (const MapRidge& rg : d.ridges) {
        float dd = PolylineDist(rg.pts, x, z, false);
        if (dd >= rg.w) continue;
        float crest = 0.6f + 0.4f * RidgeFbm(x * 0.005f, z * 0.005f, seed + 43, 4);
        h += rg.h * Cosine01(dd / rg.w) * crest;
    }
    // mountains closing in round the edge of the map
    // a rounded square, so the corners have no crease along the diagonal
    float e = std::pow(std::pow(std::fabs(x), 4.0f) + std::pow(std::fabs(z), 4.0f), 0.25f);
    float rk = SmoothStep(half - 290.0f, half - 20.0f, e);
    h += d.rim * rk * rk * (0.55f + 0.45f * RidgeFbm(x * 0.004f, z * 0.004f, seed + 31, 4));
    return h;
}

float World::LakeShape(int i, float x, float z) const {
    const MapLake& L = design->lakes[i];
    float c = std::cos(L.angle), s = std::sin(L.angle);
    float dx = x - L.x, dz = z - L.z;
    float lx = (dx * c + dz * s) / L.stretch, lz = -dx * s + dz * c;
    float a = std::atan2(lz, lx);
    float rr = L.r * (1.0f + 0.2f * Fbm(std::cos(a) * 1.6f + i * 7.3f, std::sin(a) * 1.6f, seed + 51, 3));
    return std::sqrt(lx * lx + lz * lz) / rr;
}

float World::DesignNatural(float x, float z) const {
    float h = DesignBase(x, z);
    for (int i = 0; i < (int)design->lakes.size(); ++i) {
        const MapLake& L = design->lakes[i];
        float k = LakeShape(i, x, z);
        float band = 1.0f + 35.0f / L.r;
        if (k >= band) continue;
        float lv = lakeLevel[i];
        if (L.kind == LakeKind::Water) {
            if (k < 1.0f) {
                float bed = lv - L.depth * (1.0f - k * k) - 0.3f;
                h = std::min(h, bed);
            } else {
                // a shelving beach, and a low bank wherever the land falls away beyond the shore
                float t = SmoothStep(1.0f, band, k);
                float shore = lv + 0.35f + (h - lv - 0.35f) * t;
                h = h > lv + 0.35f ? std::min(h, lv + 0.35f + (h - lv - 0.35f) * std::sqrt(t)) : shore;
            }
        } else {
            // ice or a dry lake bed: dead flat, easing into the shore
            float t = SmoothStep(1.0f, band, k);
            h = lv + (h - lv) * t;
        }
    }
    return h;
}

void World::PrepareDesign() {
    const MapDesign& d = *design;
    // lakes sit a little below the lowest point of their shore
    lakeLevel.assign(d.lakes.size(), 0.0f);
    for (size_t i = 0; i < d.lakes.size(); ++i) {
        const MapLake& L = d.lakes[i];
        float lo = 1e9f;
        for (int k = 0; k < 24; ++k) {
            float a = kTwoPi * k / 24.0f;
            float c = std::cos(L.angle), s = std::sin(L.angle);
            float lx = std::cos(a) * L.r * L.stretch, lz = std::sin(a) * L.r;
            lo = std::min(lo, DesignBase(L.x + lx * c - lz * s, L.z + lx * s + lz * c));
        }
        lakeLevel[i] = lo - (L.kind == LakeKind::Water ? 0.6f : 0.2f);
    }
    // rivers: the water surface follows the valley floor and only ever falls along the flow
    riverRuns.clear();
    for (const MapRiver& r : d.rivers) {
        RiverRun run;
        run.pts = Smooth(r.pts, 4.0f, false);
        run.w = r.w;
        run.depth = r.depth;
        run.name = r.name;
        int n = (int)run.pts.size();
        std::vector<float> base(n);
        for (int i = 0; i < n; ++i) {
            // the lowest ground across the channel, so the river keeps to the bottom of its valley
            float lo = DesignBase(run.pts[i].x, run.pts[i].z);
            base[i] = lo;
        }
        // a lake the river flows out of holds it at the lake's level
        for (int i = 0; i < n; ++i)
            for (size_t L = 0; L < d.lakes.size(); ++L)
                if (d.lakes[L].kind == LakeKind::Water && LakeShape((int)L, run.pts[i].x, run.pts[i].z) < 1.15f)
                    base[i] = std::min(base[i], lakeLevel[L] + 0.6f);
        run.surf.resize(n);
        float cur = 1e9f;
        for (int i = 0; i < n; ++i) {
            cur = std::min(cur, base[i] - 0.7f);
            run.surf[i] = cur;
        }
        // ease the steps into a steady fall
        for (int pass = 0; pass < 3; ++pass) {
            std::vector<float> t = run.surf;
            for (int i = 1; i + 1 < n; ++i) t[i] = (run.surf[i - 1] + run.surf[i] + run.surf[i + 1]) / 3.0f;
            for (int i = 1; i < n; ++i) t[i] = std::min(t[i], t[i - 1]);
            run.surf.swap(t);
        }
        riverRuns.push_back(run);
    }
    // zones on a 5 m grid (later zones in the list win where they overlap)
    const float zc = 5.0f;
    zoneRes = (int)(size / zc) + 1;
    zoneGrid.assign((size_t)zoneRes * zoneRes, 0);
    for (size_t zi = 0; zi < d.zones.size() && zi < 254; ++zi) {
        const MapZone& zn = d.zones[zi];
        float x0 = 1e9f, x1 = -1e9f, z0 = 1e9f, z1 = -1e9f;
        for (const V2& p : zn.poly) { x0 = std::min(x0, p.x); x1 = std::max(x1, p.x); z0 = std::min(z0, p.z); z1 = std::max(z1, p.z); }
        int gx0 = std::max(0, (int)((x0 + half) / zc)), gx1 = std::min(zoneRes - 1, (int)((x1 + half) / zc) + 1);
        int gz0 = std::max(0, (int)((z0 + half) / zc)), gz1 = std::min(zoneRes - 1, (int)((z1 + half) / zc) + 1);
        for (int gz = gz0; gz <= gz1; ++gz)
            for (int gx = gx0; gx <= gx1; ++gx)
                if (PointInPoly(zn.poly, -half + gx * zc, -half + gz * zc)) zoneGrid[(size_t)gz * zoneRes + gx] = (unsigned char)(zi + 1);
    }
}

const MapZone* World::ZoneAt(float x, float z) const {
    if (!design || zoneGrid.empty()) return nullptr;
    int gx = (int)std::lround((x + half) / 5.0f), gz = (int)std::lround((z + half) / 5.0f);
    if (gx < 0 || gz < 0 || gx >= zoneRes || gz >= zoneRes) return nullptr;
    int v = zoneGrid[(size_t)gz * zoneRes + gx];
    return v ? &design->zones[v - 1] : nullptr;
}

float World::TreeDensityAt(float x, float z) const {
    if (!design) return 1.0f;
    if (WaterAt(x, z) > -1e8f) return 0.0f;
    const MapZone* zn = ZoneAt(x, z);
    if (!zn) return design->treeBase;
    switch (zn->kind) {
        case ZoneKind::Forest: return zn->density;
        case ZoneKind::Birch: return 0.75f * zn->density;
        case ZoneKind::Marsh: return 0.06f;
        case ZoneKind::Rock: return 0.04f;
        case ZoneKind::Village: return 0.05f;
        default: return 0.0f;
    }
}

float World::WaterAt(float x, float z) const {
    if (waterLevel.empty()) return -1e9f;
    int gx = (int)std::lround((x + half) / cell), gz = (int)std::lround((z + half) / cell);
    if (gx < 0 || gz < 0 || gx >= res || gz >= res) return -1e9f;
    float w = waterLevel[(size_t)gz * res + gx];
    return (w > -1e8f && Height(x, z) < w + 0.05f) ? w : -1e9f;
}

// ------------------------------------------------------------------------------------------------ side roads
void World::BuildSideRoads() {
    sideRoads.clear();
    if (!design) return;
    int n = (int)track.size();
    for (const MapRoad& r : design->roads) {
        std::vector<V2> p = Smooth(r.pts, 2.0f, r.loop);
        int m = (int)p.size();
        if (m < 2) continue;
        std::vector<float> h(m), t(m);
        for (int i = 0; i < m; ++i) h[i] = DesignNatural(p[i].x, p[i].z);
        for (int pass = 0; pass < 4; ++pass) {
            const int R = 7;
            for (int i = 0; i < m; ++i) {
                float s = 0;
                int c = 0;
                for (int k = -R; k <= R; ++k) {
                    int j = r.loop ? ((i + k) % m + m) % m : std::max(0, std::min(m - 1, i + k));
                    s += h[j];
                    ++c;
                }
                t[i] = s / c;
            }
            h.swap(t);
        }
        // where a side road meets the stage (or another side road), it comes in at that road's height
        auto joinHeight = [&](V2 q, float& out) {
            int best = -1;
            float bd = 1e9f;
            for (int i = 0; i < n; i += 2) {
                float dx = track[i].pos.x - q.x, dz = track[i].pos.z - q.z;
                float dd = dx * dx + dz * dz;
                if (dd < bd) { bd = dd; best = i; }
            }
            if (best >= 0 && bd < 14.0f * 14.0f) { out = track[best].pos.y; return true; }
            for (const SideRoad& o : sideRoads)
                for (const Vector3& op : o.pts) {
                    float dx = op.x - q.x, dz = op.z - q.z;
                    if (dx * dx + dz * dz < 10.0f * 10.0f) { out = op.y; return true; }
                }
            return false;
        };
        if (!r.loop) {
            for (int e = 0; e < 2; ++e) {
                float jh;
                if (!joinHeight(e == 0 ? p.front() : p.back(), jh)) continue;
                const int ramp = 18;
                for (int k = 0; k < std::min(ramp, m); ++k) {
                    int i = e == 0 ? k : m - 1 - k;
                    float w = SmoothStep((float)ramp, 0.0f, (float)k);
                    h[i] = h[i] + (jh - h[i]) * w;
                }
            }
        }
        SideRoad sr;
        sr.half = r.half;
        sr.surface = r.surface;
        sr.name = r.name;
        for (int i = 0; i < m; ++i) sr.pts.push_back({p[i].x, h[i], p[i].z});
        if (r.loop) sr.pts.push_back(sr.pts.front());
        sideRoads.push_back(sr);
    }
}

// ------------------------------------------------------------------------------------------------ rivers
void World::CarveRivers() {
    const float rhw = roadHalfWidth;
    for (const RiverRun& rr : riverRuns) {
        int n = (int)rr.pts.size();
        float hw = rr.w * 0.5f;
        const float reach = hw + 40.0f;
        // first the nearest point of the river for every cell around it, then one profile per cell: carving segment
        // by segment would let one segment's bank fill in the next one's bed
        std::vector<float> best((size_t)res * res, 1e9f), bestSurf((size_t)res * res, 0.0f);
        for (int i = 0; i + 1 < n; ++i) {
            V2 a = rr.pts[i], b = rr.pts[i + 1];
            int gx0 = std::max(0, (int)((std::min(a.x, b.x) - reach + half) / cell)), gx1 = std::min(res - 1, (int)((std::max(a.x, b.x) + reach + half) / cell) + 1);
            int gz0 = std::max(0, (int)((std::min(a.z, b.z) - reach + half) / cell)), gz1 = std::min(res - 1, (int)((std::max(a.z, b.z) + reach + half) / cell) + 1);
            float abx = b.x - a.x, abz = b.z - a.z, len2 = abx * abx + abz * abz + 1e-6f;
            for (int gz = gz0; gz <= gz1; ++gz)
                for (int gx = gx0; gx <= gx1; ++gx) {
                    float x = -half + gx * cell, z = -half + gz * cell;
                    float t = Clampf(((x - a.x) * abx + (z - a.z) * abz) / len2, 0.0f, 1.0f);
                    float px = a.x + abx * t - x, pz = a.z + abz * t - z;
                    float dd = std::sqrt(px * px + pz * pz);
                    size_t k = (size_t)gz * res + gx;
                    if (dd < best[k]) {
                        best[k] = dd;
                        bestSurf[k] = rr.surf[i] + (rr.surf[i + 1] - rr.surf[i]) * t;
                    }
                }
        }
        for (int gz = 0; gz < res; ++gz)
            for (int gx = 0; gx < res; ++gx) {
                size_t k = (size_t)gz * res + gx;
                if (best[k] > reach) continue;
                if (roadDist[k] < rhw + 1.0f) continue;  // the road (and its bridge) stays where it is
                float x = -half + gx * cell, z = -half + gz * cell;
                // the banks wander a little
                float dd = best[k] * (1.0f + 0.15f * Fbm(x * 0.02f, z * 0.02f, seed + 61, 2));
                float surf = bestSurf[k], bed = surf - rr.depth, h = heights[k];
                float target;
                if (dd < hw) {
                    float q = dd / hw;
                    target = bed + (surf - bed) * q * q;
                } else {
                    // banks slope back up to the land: gentle where it is low, a longer cut where the valley is deep
                    float bank = 4.0f + std::max(0.0f, h - surf) * 2.2f;
                    float tt = SmoothStep(hw, hw + bank, dd);
                    target = surf + 0.15f + (std::max(h, surf) - surf) * tt;
                    // a low bank keeps the water in where the land falls away on one side
                    if (h < surf + 0.3f && dd < hw + 8.0f) h = std::max(h, surf + 0.3f - 0.3f * SmoothStep(hw, hw + 8.0f, dd));
                }
                heights[k] = std::min(h, target);
            }
    }
}

void World::FindBridges() {
    bridges.clear();
    bridgeHalf.clear();
    int n = (int)track.size();
    busy.assign(n, 0);
    bridgeIdx = -1;
    for (const RiverRun& rr : riverRuns) {
        float hw = rr.w * 0.5f;
        int i = 0;
        while (i < n) {
            float d = PolylineDist(rr.pts, track[i].pos.x, track[i].pos.z, false);
            if (d > hw + 6.0f) { ++i; continue; }
            // a crossing: the run of samples close to the river
            int s0 = i, best = i;
            float bd = d;
            while (i < n) {
                float di = PolylineDist(rr.pts, track[i].pos.x, track[i].pos.z, false);
                if (di > hw + 6.0f) break;
                if (di < bd) { bd = di; best = i; }
                ++i;
            }
            int halfLen = std::max(5, (i - s0) / 2 + 3);
            bridges.push_back(best);
            bridgeHalf.push_back((float)halfLen);
            for (int k = -halfLen - 2; k <= halfLen + 2; ++k) busy[((best + k) % n + n) % n] = 1;
        }
    }
    if (!bridges.empty()) bridgeIdx = bridges[0];
}

// level pads under the designed buildings, so they stand square on the ground
void World::FlattenPads() {
    auto pad = [&](float cx, float cz, float r) {
        float sum = 0;
        int cnt = 0;
        for (int a = 0; a < 12; ++a) {
            float x = cx + std::cos(a * 0.52f) * r * 0.6f, z = cz + std::sin(a * 0.52f) * r * 0.6f;
            sum += Height(x, z);
            ++cnt;
        }
        sum += Height(cx, cz) * 4;
        cnt += 4;
        float h0 = sum / cnt;
        float reach = r + 12.0f;
        int gx0 = std::max(0, (int)((cx - reach + half) / cell)), gx1 = std::min(res - 1, (int)((cx + reach + half) / cell) + 1);
        int gz0 = std::max(0, (int)((cz - reach + half) / cell)), gz1 = std::min(res - 1, (int)((cz + reach + half) / cell) + 1);
        for (int gz = gz0; gz <= gz1; ++gz)
            for (int gx = gx0; gx <= gx1; ++gx) {
                size_t k = (size_t)gz * res + gx;
                if (roadDist[k] < roadHalfWidth + 2.0f) continue;
                float x = -half + gx * cell, z = -half + gz * cell;
                float dd = std::sqrt((x - cx) * (x - cx) + (z - cz) * (z - cz));
                float w = 1.0f - SmoothStep(r, reach, dd);
                heights[k] += (h0 - heights[k]) * w;
            }
    };
    for (const MapPlace& p : design->places) {
        float r = 0;
        switch (p.kind) {
            case PlaceKind::Farm: r = 22; break;
            case PlaceKind::Church: r = 16; break;
            case PlaceKind::ServicePark: r = 30; break;
            case PlaceKind::Sawmill: r = 24; break;
            case PlaceKind::GasStation: r = 16; break;
            case PlaceKind::Mine: r = 22; break;
            case PlaceKind::Camp: r = 12; break;
            case PlaceKind::Chalet: case PlaceKind::House: case PlaceKind::Cabin: case PlaceKind::Hut: r = 8; break;
            case PlaceKind::Silo: case PlaceKind::WaterTower: case PlaceKind::Windmill: case PlaceKind::Chapel: r = 8; break;
            default: r = 0;
        }
        if (r > 0) pad(p.x, p.z, r * p.scale);
    }
}

void World::ComputeWaterLevel() {
    waterLevel.assign((size_t)res * res, -1e9f);
    if (!design) {
        return;
    }
    for (int i = 0; i < (int)design->lakes.size(); ++i) {
        const MapLake& L = design->lakes[i];
        if (L.kind != LakeKind::Water) continue;
        float reach = L.r * L.stretch * 1.4f + 20.0f;
        int gx0 = std::max(0, (int)((L.x - reach + half) / cell)), gx1 = std::min(res - 1, (int)((L.x + reach + half) / cell) + 1);
        int gz0 = std::max(0, (int)((L.z - reach + half) / cell)), gz1 = std::min(res - 1, (int)((L.z + reach + half) / cell) + 1);
        for (int gz = gz0; gz <= gz1; ++gz)
            for (int gx = gx0; gx <= gx1; ++gx) {
                float x = -half + gx * cell, z = -half + gz * cell;
                if (LakeShape(i, x, z) < 1.0f + 12.0f / L.r) waterLevel[(size_t)gz * res + gx] = lakeLevel[i];
            }
    }
    for (const RiverRun& rr : riverRuns) {
        int n = (int)rr.pts.size();
        float hw = rr.w * 0.5f + 3.0f;
        for (int i = 0; i + 1 < n; ++i) {
            V2 a = rr.pts[i], b = rr.pts[i + 1];
            int gx0 = std::max(0, (int)((std::min(a.x, b.x) - hw * 1.3f + half) / cell)), gx1 = std::min(res - 1, (int)((std::max(a.x, b.x) + hw * 1.3f + half) / cell) + 1);
            int gz0 = std::max(0, (int)((std::min(a.z, b.z) - hw * 1.3f + half) / cell)), gz1 = std::min(res - 1, (int)((std::max(a.z, b.z) + hw * 1.3f + half) / cell) + 1);
            float abx = b.x - a.x, abz = b.z - a.z, len2 = abx * abx + abz * abz + 1e-6f;
            for (int gz = gz0; gz <= gz1; ++gz)
                for (int gx = gx0; gx <= gx1; ++gx) {
                    float x = -half + gx * cell, z = -half + gz * cell;
                    float t = Clampf(((x - a.x) * abx + (z - a.z) * abz) / len2, 0.0f, 1.0f);
                    float px = a.x + abx * t - x, pz = a.z + abz * t - z;
                    if (px * px + pz * pz > hw * hw * 1.3f) continue;
                    size_t k = (size_t)gz * res + gx;
                    float s = rr.surf[i] + (rr.surf[i + 1] - rr.surf[i]) * t;
                    if (waterLevel[k] < -1e8f) waterLevel[k] = s;
                    else waterLevel[k] = std::max(waterLevel[k], s);
                }
        }
    }
}

// ------------------------------------------------------------------------------------------------ ground colour
void World::ComputeGroundColors() {
    const Theme& t = *theme;
    groundCol.assign((size_t)res * res, Color{0, 0, 0, 255});
    grassAmt.assign((size_t)res * res, 0.0f);
    float rhw = roadHalfWidth;
    float peakH = t.desert ? 1e9f : (t.snowyTrees ? 40.0f : 105.0f);
    if (design) peakH = t.desert ? 1e9f : (t.snowyTrees ? 70.0f : 150.0f);
    const Color snow = Rgb(236, 240, 247);
    for (int gz = 0; gz < res; ++gz)
        for (int gx = 0; gx < res; ++gx) {
            size_t k = (size_t)gz * res + gx;
            float x = -half + gx * cell, z = -half + gz * cell;
            float h = heights[k];
            Vector3 n = Normal(x, z);
            float slope = 1.0f - n.y;
            float nz = Fbm(x * 0.02f, z * 0.02f, seed + 91, 3);
            float dirtN = Fbm(x * 0.011f, z * 0.011f, seed + 92, 3);
            Color c = ColorMix(t.grassA, t.grassB, nz * 0.5f + 0.5f);
            c = ColorMix(c, t.dirt, SmoothStep(0.2f, 0.6f, dirtN) * 0.55f);
            float g = 1.0f - 0.85f * SmoothStep(0.2f, 0.6f, dirtN);
            float speck = HashF(gx, gz, seed + 5u);
            if (design) {
                const MapZone* zn = ZoneAt(x + (speck - 0.5f) * 3.0f, z + (HashF(gz, gx, seed + 6u) - 0.5f) * 3.0f);
                if (!zn && design->treeBase > 0.4f && !t.desert) {
                    // the forest floor: needles, moss and bilberry, little grass
                    c = ColorMix(c, ColorMix(Rgb(78, 76, 46), Rgb(66, 92, 44), nz * 0.5f + 0.5f), 0.55f);
                    g *= 0.8f;
                }
                if (zn) {
                    float rx = std::cos(zn->rows), rz = std::sin(zn->rows);
                    float along = x * -rz + z * rx;  // across the rows
                    float row = 0.5f + 0.5f * std::sin(along * 2.1f);
                    float wide = 0.5f + 0.5f * std::sin(along * 0.33f);
                    switch (zn->kind) {
                        case ZoneKind::Field:
                            switch (zn->crop) {
                                case kWheat: c = ColorMix(Rgb(200, 170, 92), Rgb(176, 146, 74), row * 0.5f + nz * 0.3f); g = 1.0f; break;
                                case kPlough: c = ColorMix(Rgb(104, 80, 58), Rgb(72, 54, 40), row); g = 0.0f; break;
                                case kGreenCrop: c = ColorMix(Rgb(86, 128, 50), Rgb(98, 82, 58), SmoothStep(0.55f, 0.8f, row)); g = 0.55f; break;
                                case kHay: c = ColorMix(Rgb(126, 154, 70), Rgb(100, 130, 56), SmoothStep(0.4f, 0.6f, wide)); g = 0.45f; break;
                                case kRapeseed: c = ColorMix(Rgb(232, 206, 44), Rgb(196, 186, 52), nz * 0.4f + 0.2f); g = 1.0f; break;
                                default: c = ColorMix(Rgb(190, 168, 112), Rgb(160, 140, 92), row * 0.6f); g = 0.25f; break;
                            }
                            break;
                        case ZoneKind::Meadow:
                            c = ColorMix(Rgb(98, 142, 58), Rgb(128, 150, 62), nz * 0.5f + 0.5f);
                            if (speck > 0.93f) c = HashF(gx, gz, seed + 9u) < 0.5f ? Rgb(236, 230, 210) : (HashF(gx, gz, seed + 10u) < 0.5f ? Rgb(226, 196, 52) : Rgb(150, 96, 170));
                            g = 1.0f;
                            break;
                        case ZoneKind::Rock: c = ColorMix(t.rock, ColorScale(t.rock, 0.75f), speck); g = 0.05f; break;
                        case ZoneKind::Sand: c = ColorMix(Rgb(212, 192, 146), Rgb(196, 170, 122), nz * 0.5f + 0.5f); g = 0.04f; break;
                        case ZoneKind::Marsh: c = ColorMix(Rgb(84, 96, 54), Rgb(54, 62, 44), SmoothStep(0.1f, 0.4f, dirtN)); g = 0.9f; break;
                        case ZoneKind::Snowfield: c = snow; g = 0.0f; break;
                        case ZoneKind::Village: c = ColorMix(Rgb(92, 132, 56), Rgb(108, 140, 62), wide); g = 0.35f; break;
                        case ZoneKind::Clearing: c = ColorMix(Rgb(118, 104, 72), Rgb(92, 108, 54), nz * 0.5f + 0.5f); g = 0.55f; break;
                        default: break;
                    }
                    if (t.snowyTrees && zn->kind != ZoneKind::Rock) c = ColorMix(c, snow, zn->kind == ZoneKind::Field ? 0.8f - 0.25f * row : 0.85f);
                }
            }
            float d = roadDist[k];
            c = ColorMix(c, t.dirt, 1.0f - SmoothStep(rhw + 0.5f, rhw + 5.0f, d));
            Color rock = t.rock;
            if (t.desert) rock = ColorMix(t.rock, t.peak, 0.5f + 0.5f * std::sin(h * 0.75f));
            c = ColorMix(c, rock, SmoothStep(0.26f, 0.48f, slope));
            c = ColorMix(c, ColorScale(rock, 0.75f + 0.5f * speck), SmoothStep(0.12f, 0.3f, slope) * (speck > 0.55f ? 0.45f : 0.12f));
            c = ColorMix(c, t.peak, SmoothStep(peakH, peakH + 25.0f, h + nz * 10.0f) * (1.0f - SmoothStep(0.5f, 0.7f, slope)));
            if (design) {
                // shores and river beds: wet sand and mud under and beside the water, ice and dry clay on the flat lakes
                float wl = waterLevel.empty() ? -1e9f : waterLevel[k];
                if (wl > -1e8f) {
                    float under = SmoothStep(wl + 0.8f, wl - 0.2f, h);
                    c = ColorMix(c, ColorMix(Rgb(150, 138, 108), Rgb(92, 84, 64), SmoothStep(wl, wl - 2.0f, h)), under);
                    g *= 1.0f - under;
                }
                for (int i = 0; i < (int)design->lakes.size(); ++i) {
                    const MapLake& L = design->lakes[i];
                    if (L.kind == LakeKind::Water) continue;
                    float lk = LakeShape(i, x, z);
                    if (lk > 1.1f) continue;
                    float in = 1.0f - SmoothStep(0.96f, 1.08f, lk);
                    Color f = L.kind == LakeKind::Frozen
                                  ? ColorMix(Rgb(196, 214, 228), Rgb(226, 236, 244), SmoothStep(-0.2f, 0.5f, nz) + (speck > 0.97f ? 0.4f : 0.0f))
                                  : ColorMix(Rgb(222, 204, 170), Rgb(196, 176, 140), std::fabs(std::sin(x * 0.45f + nz * 6.0f) * std::sin(z * 0.45f - nz * 5.0f)) < 0.08f ? 1.0f : 0.15f);
                    c = ColorMix(c, f, in);
                    g *= 1.0f - in;
                }
            }
            if (t.roadStyle == 1) {
                // the city: pavements from kerb to wall, asphalt in the side streets, lawns only inside the small parks
                float sd = StreetDistance(x, z);
                c = ColorMix(Rgb(74, 75, 77), Rgb(154, 151, 144), SmoothStep(0.2f, 1.6f, sd));
                g = 0.0f;
                for (const CityLot& L : lots) {
                    if (L.kind != LotKind::Park) continue;
                    float dx = x - L.c.x, dz = z - L.c.z, cs = std::cos(L.yaw), sn = std::sin(L.yaw);
                    float lx = std::fabs(dx * cs - dz * sn) - (L.hw - 1.6f), lz = std::fabs(dx * sn + dz * cs) - (L.hd - 1.6f);
                    float in = 1.0f - SmoothStep(-1.2f, 0.2f, std::max(lx, lz));
                    if (in <= 0.0f) continue;
                    c = ColorMix(c, ColorMix(Rgb(78, 112, 48), Rgb(96, 128, 58), nz * 0.5f + 0.5f), in);
                    g = std::max(g, in * 0.8f);
                }
            }
            // blades of grass: not on dirt, the road shoulders, rock or snow
            g *= SmoothStep(rhw + 0.7f, rhw + 2.2f, d) * 0.7f + 0.3f * SmoothStep(rhw + 0.3f, rhw + 0.8f, d);
            g *= 1.0f - SmoothStep(0.22f, 0.4f, slope);
            g *= 1.0f - SmoothStep(peakH - 5.0f, peakH + 10.0f, h + nz * 10.0f);
            if (t.desert) g *= 0.22f;
            if (t.snowyTrees) g = 0.0f;
            grassAmt[k] = Sat(g);
            groundCol[k] = c;
        }
}

// ------------------------------------------------------------------------------------------------ meshes
void World::BuildWaterMeshes(std::vector<MeshBuilder>& water, const std::function<int(float, float)>& region) {
    if (waterLevel.empty()) return;
    const Theme& t = *theme;
    Color deep = t.snowyTrees ? Rgb(40, 62, 74) : (t.desert ? Rgb(60, 88, 92) : Rgb(34, 58, 62));
    Color shallow = t.desert ? Rgb(96, 120, 104) : Rgb(64, 92, 84);
    const int st = 2;  // 5 m water cells
    Vector3 up{0, 1, 0};
    for (int gz = 0; gz + st < res; gz += st)
        for (int gx = 0; gx + st < res; gx += st) {
            size_t k00 = (size_t)gz * res + gx, k10 = k00 + st, k01 = k00 + (size_t)st * res, k11 = k01 + st;
            float w[4] = {waterLevel[k00], waterLevel[k10], waterLevel[k01], waterLevel[k11]};
            float lv = -1e9f;
            for (float q : w) lv = std::max(lv, q);
            if (lv < -1e8f) continue;
            for (float& q : w)
                if (q < -1e8f) q = lv;
            float hmin = std::min(std::min(heights[k00], heights[k10]), std::min(heights[k01], heights[k11]));
            if (hmin > lv + 0.02f) continue;  // all dry ground
            float x0 = -half + gx * cell, z0 = -half + gz * cell, x1 = x0 + st * cell, z1 = z0 + st * cell;
            auto col = [&](size_t k, float lvl) {
                float dpt = lvl - heights[k];
                Color c = ColorMix(shallow, deep, SmoothStep(0.2f, 3.0f, dpt));
                c.a = 255;
                return c;
            };
            Vector3 a{x0, w[0], z0}, b{x1, w[1], z0}, c{x0, w[2], z1}, d{x1, w[3], z1};
            MeshBuilder& mb = water[region((x0 + x1) * 0.5f, (z0 + z1) * 0.5f)];
            mb.TriN(a, c, d, up, up, up, col(k00, w[0]), col(k01, w[2]), col(k11, w[3]));
            mb.TriN(a, d, b, up, up, up, col(k00, w[0]), col(k11, w[3]), col(k10, w[1]));
        }
}

void World::BuildSideRoadMeshes() {
    const Theme& t = *theme;
    const int cols = 5;
    const float us[cols] = {0.0f, 0.1f, 0.5f, 0.9f, 1.0f};
    const unsigned char al[cols] = {0, 255, 255, 255, 0};
    for (const SideRoad& sr : sideRoads) {
        int n = (int)sr.pts.size();
        float w = sr.half;
        const float so[cols] = {-(w + 0.8f), -(w - 0.3f), 0.0f, w - 0.3f, w + 0.8f};
        Color rc = sr.surface == Surface::Dirt ? ColorMix(t.road, t.dirt, 0.6f) : (sr.surface == Surface::Tarmac ? Rgb(70, 70, 72) : ColorMix(t.road, t.dirt, 0.2f));
        const int block = 200;
        float dist = 0;
        for (int start = 0; start + 1 < n; start += block) {
            int rows = std::min(block, n - 1 - start) + 1;
            Mesh m{};
            m.vertexCount = rows * cols;
            m.triangleCount = (rows - 1) * (cols - 1) * 2;
            m.vertices = (float*)MemAlloc(sizeof(float) * 3 * m.vertexCount);
            m.normals = (float*)MemAlloc(sizeof(float) * 3 * m.vertexCount);
            m.texcoords = (float*)MemAlloc(sizeof(float) * 2 * m.vertexCount);
            m.colors = (unsigned char*)MemAlloc(4 * m.vertexCount);
            m.indices = (unsigned short*)MemAlloc(sizeof(unsigned short) * m.triangleCount * 3);
            Vector3 bmin{1e9f, 1e9f, 1e9f}, bmax{-1e9f, -1e9f, -1e9f};
            for (int r = 0; r < rows; ++r) {
                int i = start + r;
                Vector3 a = sr.pts[std::max(0, i - 1)], b = sr.pts[std::min(n - 1, i + 1)];
                Vector3 tan = FlatNorm(Vector3Subtract(b, a));
                Vector3 right{-tan.z, 0, tan.x};
                if (r > 0) dist += Vector3Distance(sr.pts[i], sr.pts[i - 1]);
                // fade in where it joins the stage, so the two surfaces blend rather than overlap hard
                float fade = 1.0f;
                if (i < 6 || i > n - 7) fade = SmoothStep(0.0f, 6.0f, (float)std::min(i, n - 1 - i));
                for (int c = 0; c < cols; ++c) {
                    int v = r * cols + c;
                    Vector3 p = Vector3Add(sr.pts[i], Vector3Scale(right, so[c]));
                    p.y = Height(p.x, p.z) + (c == 0 || c == cols - 1 ? 0.035f : 0.055f);
                    Vector3 nn = Normal(p.x, p.z);
                    bmin = Vector3Min(bmin, p); bmax = Vector3Max(bmax, p);
                    m.vertices[v * 3 + 0] = p.x; m.vertices[v * 3 + 1] = p.y; m.vertices[v * 3 + 2] = p.z;
                    m.normals[v * 3 + 0] = nn.x; m.normals[v * 3 + 1] = nn.y; m.normals[v * 3 + 2] = nn.z;
                    m.texcoords[v * 2 + 0] = us[c]; m.texcoords[v * 2 + 1] = dist / 7.0f;
                    m.colors[v * 4 + 0] = rc.r; m.colors[v * 4 + 1] = rc.g; m.colors[v * 4 + 2] = rc.b;
                    m.colors[v * 4 + 3] = (unsigned char)(al[c] * fade);
                }
            }
            int q = 0;
            for (int r = 0; r + 1 < rows; ++r)
                for (int c = 0; c + 1 < cols; ++c) {
                    unsigned short a = (unsigned short)(r * cols + c), b = (unsigned short)(r * cols + c + 1);
                    unsigned short cc = (unsigned short)((r + 1) * cols + c + 1), d = (unsigned short)((r + 1) * cols + c);
                    m.indices[q++] = a; m.indices[q++] = b; m.indices[q++] = cc;
                    m.indices[q++] = a; m.indices[q++] = cc; m.indices[q++] = d;
                }
            UploadMesh(&m, false);
            chunks.push_back(DrawChunk{m, ChunkKind::Road, Vector3Scale(Vector3Add(bmin, bmax), 0.5f), Vector3Distance(bmin, bmax) * 0.5f});
        }
    }
}

// ------------------------------------------------------------------------------------------------ export
static const char* PlaceName(PlaceKind k) {
    static const char* names[] = {"farm", "house", "church", "chapel", "windmill", "windpump", "watertower", "windturbine", "radiomast",
                                  "skilift", "chalet", "cabin", "sauna", "sawmill", "timberstack", "silo", "ruin", "lighthouse",
                                  "servicepark", "camp", "mine", "gasstation", "trestle", "arch", "hut", "dam", "tower"};
    return names[(int)k];
}

static void JsonStr(FILE* f, const char* s) {
    std::fputc('"', f);
    for (const char* p = s ? s : ""; *p; ++p) {
        if (*p == '"' || *p == '\\') std::fputc('\\', f);
        std::fputc(*p, f);
    }
    std::fputc('"', f);
}

bool World::ExportPlan(const char* dir) const {
    std::string base(dir);
    auto raw = [&](const char* name, const void* data, size_t bytes) {
        FILE* f = std::fopen((base + "/" + name).c_str(), "wb");
        if (!f) return false;
        std::fwrite(data, 1, bytes, f);
        std::fclose(f);
        return true;
    };
    if (!raw("heights.f32", heights.data(), heights.size() * 4)) return false;
    raw("water.f32", waterLevel.data(), waterLevel.size() * 4);
    raw("ground.rgba", groundCol.data(), groundCol.size() * 4);
    raw("roaddist.f32", roadDist.data(), roadDist.size() * 4);
    FILE* f = std::fopen((base + "/map.json").c_str(), "w");
    if (!f) return false;
    std::fprintf(f, "{\n\"name\": ");
    JsonStr(f, def->name);
    std::fprintf(f, ", \"region\": ");
    JsonStr(f, def->region);
    std::fprintf(f, ", \"theme\": ");
    JsonStr(f, theme->name);
    std::fprintf(f, ", \"blurb\": ");
    JsonStr(f, design ? design->blurb : "");
    auto col = [&](const char* k, Color c) { std::fprintf(f, ", \"%s\": [%d,%d,%d]", k, c.r, c.g, c.b); };
    col("leafA", theme->leafA);
    col("leafB", theme->leafB);
    col("road", theme->road);
    col("rock", theme->rock);
    std::fprintf(f, ", \"snowy\": %d, \"desert\": %d, \"night\": %d", theme->snowyTrees ? 1 : 0, theme->desert ? 1 : 0, theme->night ? 1 : 0);
    std::fprintf(f, ",\n\"size\": %.1f, \"cell\": %.3f, \"res\": %d, \"roadHalf\": %.2f, \"length\": %.1f,\n", size, cell, res, roadHalfWidth, length);
    std::fprintf(f, "\"track\": [");
    for (size_t i = 0; i < track.size(); ++i)
        std::fprintf(f, "%s[%.1f,%.2f,%.1f,%.4f]", i ? "," : "", track[i].pos.x, track[i].pos.y, track[i].pos.z, track[i].curv);
    std::fprintf(f, "],\n\"notes\": [");
    for (size_t i = 0; i < notes.size(); ++i)
        std::fprintf(f, "%s[%.1f,%.1f,%d,%d,%d,%d]", i ? "," : "", notes[i].dist, notes[i].length, notes[i].dir, notes[i].severity, notes[i].crest ? 1 : 0, notes[i].jump ? 1 : 0);
    std::fprintf(f, "],\n\"sideRoads\": [");
    for (size_t r = 0; r < sideRoads.size(); ++r) {
        std::fprintf(f, "%s{\"half\": %.2f, \"surface\": %d, \"name\": ", r ? "," : "", sideRoads[r].half, (int)sideRoads[r].surface);
        JsonStr(f, sideRoads[r].name);
        std::fprintf(f, ", \"pts\": [");
        for (size_t i = 0; i < sideRoads[r].pts.size(); ++i) std::fprintf(f, "%s[%.1f,%.1f]", i ? "," : "", sideRoads[r].pts[i].x, sideRoads[r].pts[i].z);
        std::fprintf(f, "]}");
    }
    std::fprintf(f, "],\n\"rivers\": [");
    for (size_t r = 0; r < riverRuns.size(); ++r) {
        std::fprintf(f, "%s{\"w\": %.1f, \"name\": ", r ? "," : "", riverRuns[r].w);
        JsonStr(f, riverRuns[r].name);
        std::fprintf(f, ", \"pts\": [");
        for (size_t i = 0; i < riverRuns[r].pts.size(); ++i) std::fprintf(f, "%s[%.1f,%.1f]", i ? "," : "", riverRuns[r].pts[i].x, riverRuns[r].pts[i].z);
        std::fprintf(f, "]}");
    }
    std::fprintf(f, "],\n\"lakes\": [");
    if (design)
        for (size_t i = 0; i < design->lakes.size(); ++i) {
            const MapLake& L = design->lakes[i];
            std::fprintf(f, "%s{\"x\": %.1f, \"z\": %.1f, \"r\": %.1f, \"kind\": %d, \"level\": %.2f, \"name\": ", i ? "," : "", L.x, L.z, L.r * L.stretch, (int)L.kind, lakeLevel[i]);
            JsonStr(f, L.name);
            std::fprintf(f, "}");
        }
    std::fprintf(f, "],\n\"places\": [");
    if (design)
        for (size_t i = 0; i < design->places.size(); ++i) {
            const MapPlace& p = design->places[i];
            std::fprintf(f, "%s{\"kind\": \"%s\", \"x\": %.1f, \"z\": %.1f, \"yaw\": %.3f, \"x2\": %.1f, \"z2\": %.1f, \"label\": ", i ? "," : "", PlaceName(p.kind), p.x, p.z, p.yaw, p.x2, p.z2);
            JsonStr(f, p.label);
            std::fprintf(f, "}");
        }
    std::fprintf(f, "],\n\"villages\": [");
    if (design)
        for (size_t i = 0; i < design->villages.size(); ++i) {
            std::fprintf(f, "%s{\"x\": %.1f, \"z\": %.1f, \"name\": ", i ? "," : "", design->villages[i].x, design->villages[i].z);
            JsonStr(f, design->villages[i].name);
            std::fprintf(f, "}");
        }
    std::fprintf(f, "],\n\"bridges\": [");
    for (size_t i = 0; i < bridges.size(); ++i) std::fprintf(f, "%s%d", i ? "," : "", bridges[i]);
    std::fprintf(f, "], \"tunnel\": [%d, %d],\n", tunnelIdx, tunnelLen);
    std::fprintf(f, "\"buildings\": [");
    for (size_t i = 0; i < planBoxes.size(); ++i) {
        const PlanBox& b = planBoxes[i];
        std::fprintf(f, "%s[%.1f,%.1f,%.3f,%.2f,%.2f,%.1f,%d,%d,%d]", i ? "," : "", b.x, b.z, b.yaw, b.hw, b.hd, b.h, b.roof.r, b.roof.g, b.roof.b);
    }
    std::fprintf(f, "],\n\"obstacles\": [");
    for (size_t i = 0; i < obstacles.size(); ++i) {
        const Obstacle& o = obstacles[i];
        std::fprintf(f, "%s[%.1f,%.1f,%.2f,%.1f,%d]", i ? "," : "", o.x, o.z, o.r, o.h, (int)o.kind);
    }
    std::fprintf(f, "]\n}\n");
    std::fclose(f);
    return true;
}

}  // namespace rally
