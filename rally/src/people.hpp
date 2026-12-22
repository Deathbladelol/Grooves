// Dustline Rally - people models: dressed figures with three levels of detail, skinned to fifteen joints. Baked from the
// MakeHuman base mesh (CC0) by tools/people/bake.py; the game colours skin, hair and clothes per person.
#pragma once

#include "mesh_builder.hpp"

#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

namespace rally {

struct PersonLod {
    std::vector<int16_t> pos;     // 1/8000 m
    std::vector<int8_t> nrm;
    std::vector<uint8_t> region, shade, blend, joint, weight;
    std::vector<uint16_t> idx;
    int Count() const { return (int)region.size(); }
};
struct PersonModel {
    std::vector<Vector3> joints;
    std::vector<PersonLod> lods;  // most detailed first
    Vector3 capC{}, capR{};       // box round the top of the head, for hats
    bool ok = false;
};

namespace people_detail {
inline bool Parse(const unsigned char* d, size_t n, PersonModel& m) {
    size_t at = 0;
    auto take = [&](void* dst, size_t k) {
        if (at + k > n) return false;
        std::memcpy(dst, d + at, k);
        at += k;
        return true;
    };
    char tag[4];
    uint32_t nl = 0, nj = 0;
    if (!take(tag, 4) || std::memcmp(tag, "HUM1", 4) != 0 || !take(&nl, 4) || !take(&nj, 4) || nl == 0 || nl > 8 || nj != 15) return false;
    m.joints.resize(nj);
    if (!take(m.joints.data(), nj * 12)) return false;
    m.lods.resize(nl);
    for (PersonLod& l : m.lods) {
        uint32_t nv = 0, ni = 0;
        if (!take(&nv, 4) || !take(&ni, 4) || nv == 0 || nv > 65535 || ni > 400000 || ni % 3) return false;
        l.pos.resize(nv * 3); l.nrm.resize(nv * 3); l.region.resize(nv); l.shade.resize(nv); l.blend.resize(nv);
        l.joint.resize(nv * 3); l.weight.resize(nv * 3); l.idx.resize(ni);
        if (!take(l.pos.data(), nv * 6) || !take(l.nrm.data(), nv * 3) || !take(l.region.data(), nv) || !take(l.shade.data(), nv) ||
            !take(l.blend.data(), nv) || !take(l.joint.data(), nv * 3) || !take(l.weight.data(), nv * 3) || !take(l.idx.data(), ni * 2))
            return false;
        for (uint16_t i : l.idx) if (i >= nv) return false;
        // the three weights must add up to exactly 255, or skin far from the world's origin stretches towards it
        for (uint32_t i = 0; i < nv; ++i) {
            int rest = 255 - l.weight[i * 3 + 1] - l.weight[i * 3 + 2];
            if (rest < 0) return false;
            l.weight[i * 3] = (uint8_t)rest;
        }
        for (uint8_t j : l.joint) if (j >= nj) return false;
    }
    const PersonLod& l = m.lods[0];
    int top = -32768;
    for (int i = 0; i < l.Count(); ++i) top = std::max(top, (int)l.pos[i * 3 + 1]);
    Vector3 mn{9, 9, 9}, mx{-9, -9, -9};
    for (int i = 0; i < l.Count(); ++i) {
        Vector3 p{l.pos[i * 3] / 8000.0f, l.pos[i * 3 + 1] / 8000.0f, l.pos[i * 3 + 2] / 8000.0f};
        if (p.y < top / 8000.0f - 0.095f) continue;
        mn = Vector3Min(mn, p); mx = Vector3Max(mx, p);
    }
    m.capC = Vector3Scale(Vector3Add(mn, mx), 0.5f);
    m.capC.y = mn.y;
    m.capR = {(mx.x - mn.x) * 0.5f, mx.y - mn.y, (mx.z - mn.z) * 0.5f};
    return m.ok = true;
}
}  // namespace people_detail

enum { kManA = 0, kManB, kManBald, kWomanTail, kWomanLong, kPersonCount };

inline const PersonModel& GetPerson(int k) {
    static PersonModel models[kPersonCount];
    static bool tried[kPersonCount] = {};
    static const char* names[kPersonCount] = {"man_a", "man_b", "man_c", "woman_a", "woman_b"};
    k = std::clamp(k, 0, kPersonCount - 1);
    if (!tried[k]) {
        tried[k] = true;
        std::string rel = std::string("people/") + names[k] + ".hum";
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
            PersonModel m;
            bool ok = people_detail::Parse(data, (size_t)bytes, m);
            UnloadFileData(data);
            if (ok) { models[k] = std::move(m); break; }
        }
    }
    return models[k];
}

}  // namespace rally
