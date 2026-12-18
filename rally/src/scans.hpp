// Dustline Rally - photo-scanned models (CC0, Poly Haven; see assets/CREDITS.txt).
// Each scan is stored in assets/models/NAME.dlm: decimated to a game budget with the colour of the photographed
// surface baked into its vertices, its base at y = 0 and centred in x / z (tools: pack_models.py, not shipped).
#pragma once

#include "mesh_builder.hpp"
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

namespace rally {

enum class ScanId { Boulder, RockA, RockB, Stump, Log, DesertBoulder, RockFaceA, RockFaceB, Count };

struct ScanModel {
    std::vector<Vector3> pos, nrm;
    std::vector<Color> col;
    std::vector<uint16_t> idx;
    Vector3 mn{}, mx{};
    Vector3 meanCol{0.4f, 0.4f, 0.4f};
    bool ok = false;
};

namespace scan_detail {
inline const char* FileName(ScanId id) {
    switch (id) {
        case ScanId::Boulder: return "boulder_01";
        case ScanId::RockA: return "rock_07";
        case ScanId::RockB: return "rock_09";
        case ScanId::Stump: return "tree_stump_01";
        case ScanId::Log: return "dead_tree_trunk";
        case ScanId::DesertBoulder: return "namaqualand_boulder_04";
        case ScanId::RockFaceA: return "rock_face_01";
        case ScanId::RockFaceB: return "rock_face_02";
        default: return "";
    }
}

inline bool Parse(const unsigned char* d, int n, ScanModel& m) {
    if (n < 40 || std::memcmp(d, "DLM1", 4) != 0) return false;
    uint32_t nv, ni;
    std::memcpy(&nv, d + 4, 4);
    std::memcpy(&ni, d + 8, 4);
    float bb[6];
    std::memcpy(bb, d + 12, 24);
    size_t need = 36 + (size_t)nv * (12 + 3 + 3) + (size_t)ni * 2;
    if ((size_t)n < need || nv == 0 || nv > 65535 || ni % 3 != 0) return false;
    m.mn = {bb[0], bb[1], bb[2]};
    m.mx = {bb[3], bb[4], bb[5]};
    const unsigned char* p = d + 36;
    m.pos.resize(nv);
    std::memcpy(m.pos.data(), p, (size_t)nv * 12);
    p += (size_t)nv * 12;
    m.nrm.resize(nv);
    for (uint32_t i = 0; i < nv; ++i) {
        const signed char* s = (const signed char*)p + i * 3;
        m.nrm[i] = Vector3Normalize({s[0] / 127.0f, s[1] / 127.0f, s[2] / 127.0f});
    }
    p += (size_t)nv * 3;
    m.col.resize(nv);
    Vector3 sum{};
    for (uint32_t i = 0; i < nv; ++i) {
        m.col[i] = Color{p[i * 3], p[i * 3 + 1], p[i * 3 + 2], 255};
        sum = Vector3Add(sum, {p[i * 3] / 255.0f, p[i * 3 + 1] / 255.0f, p[i * 3 + 2] / 255.0f});
    }
    m.meanCol = Vector3Scale(sum, 1.0f / nv);
    p += (size_t)nv * 3;
    m.idx.resize(ni);
    std::memcpy(m.idx.data(), p, (size_t)ni * 2);
    for (uint16_t i : m.idx)
        if (i >= nv) return false;
    return true;
}
}  // namespace scan_detail

// Loaded on first use and kept for the whole run.
inline const ScanModel& GetScan(ScanId id) {
    static ScanModel models[(int)ScanId::Count];
    static bool tried[(int)ScanId::Count] = {};
    int k = (int)id;
    if (!tried[k]) {
        tried[k] = true;
        std::string rel = std::string("models/") + scan_detail::FileName(id) + ".dlm";
#if defined(__ANDROID__)
        std::vector<std::string> paths = {rel};
#else
        std::vector<std::string> paths = {std::string(GetApplicationDirectory()) + "assets/" + rel, "assets/" + rel};
#endif
        for (const std::string& p : paths) {
#if !defined(__ANDROID__)
            if (!FileExists(p.c_str())) continue;
#endif
            int bytes = 0;
            unsigned char* data = LoadFileData(p.c_str(), &bytes);
            if (!data) continue;
            ScanModel m;
            m.ok = scan_detail::Parse(data, bytes, m);
            UnloadFileData(data);
            if (m.ok) {
                models[k] = std::move(m);
                break;
            }
        }
    }
    return models[k];
}

// Adds a scan to a mesh: scaled so its largest horizontal size is `size` metres (height follows), turned by yaw,
// sunk by `sink` metres. The scan's colour is kept as variation around `tint` (its average maps to the tint),
// mixed back towards the photographed colour by `own`.
inline bool AddScan(MeshBuilder& mb, ScanId id, Vector3 at, float yaw, float size, Color tint, float own = 0.35f, float sink = 0.05f,
                    float squash = 1.0f) {
    const ScanModel& m = GetScan(id);
    if (!m.ok) return false;
    float ext = std::max(m.mx.x - m.mn.x, m.mx.z - m.mn.z);
    float s = size / std::max(ext, 1e-4f);
    float c = std::cos(yaw), sn = std::sin(yaw);
    Vector3 tv{tint.r / 255.0f, tint.g / 255.0f, tint.b / 255.0f};
    auto xf = [&](Vector3 p) {
        p = Vector3Scale(p, s);
        p.y *= squash;
        return Vector3{at.x + c * p.x + sn * p.z, at.y - sink + p.y, at.z - sn * p.x + c * p.z};
    };
    auto xn = [&](Vector3 n) {
        n.y /= std::max(squash, 0.2f);
        n = Vector3Normalize(n);
        return Vector3{c * n.x + sn * n.z, n.y, -sn * n.x + c * n.z};
    };
    auto colour = [&](Color sc) {
        Vector3 v{sc.r / 255.0f, sc.g / 255.0f, sc.b / 255.0f};
        // relative to the scan's own average, applied to the tint; then a share of the true photographed colour
        Vector3 rel{v.x / std::max(m.meanCol.x, 0.02f), v.y / std::max(m.meanCol.y, 0.02f), v.z / std::max(m.meanCol.z, 0.02f)};
        Vector3 out{tv.x * rel.x, tv.y * rel.y, tv.z * rel.z};
        out = Vector3Lerp(out, v, own);
        return Color{(unsigned char)Clampf(out.x * 255.0f, 0, 255), (unsigned char)Clampf(out.y * 255.0f, 0, 255),
                     (unsigned char)Clampf(out.z * 255.0f, 0, 255), 255};
    };
    for (size_t i = 0; i + 2 < m.idx.size(); i += 3) {
        uint16_t a = m.idx[i], b = m.idx[i + 1], cc = m.idx[i + 2];
        Vector3 pa = xf(m.pos[a]), pb = xf(m.pos[b]), pc = xf(m.pos[cc]);
        mb.Vert(pa, xn(m.nrm[a]), {0, 0}, colour(m.col[a]));
        mb.Vert(pb, xn(m.nrm[b]), {1, 0}, colour(m.col[b]));
        mb.Vert(pc, xn(m.nrm[cc]), {1, 1}, colour(m.col[cc]));
    }
    return true;
}

}  // namespace rally
