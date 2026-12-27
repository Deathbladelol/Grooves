// Dustline Rally (Godot) - the bridge under the shared C++ game code in ../../rally/src.
// That code was written against raylib. Here raylib's mesh, texture and file calls land in this small layer, which
// hands the data to Godot's RenderingServer instead of OpenGL. No window, GL context or raylib renderer exists.
#pragma once

#include "godot_first.hpp"

#include "common.hpp"
#include "renderer.hpp"

#include <unordered_map>
#include <vector>

namespace dlg {

struct GpuMesh {
    godot::RID rid;
    int verts = 0;
    bool dynamic = false, dirty = false;
    // dynamic meshes (people, the player on foot): the newest data, turned into a surface when it is next drawn
    std::vector<float> pos, nrm, uv;
    std::vector<unsigned char> col;
    std::vector<int> idx;
    int drawCount = 0;
};

// which Godot material a draw takes
enum MatSlot { kTerrain, kRoad, kPropPhoto, kProp, kPropTag, kFoliage, kPaint, kRubber, kGlassCity, kGlassCar, kGlow, kDecal, kSlotCount };
extern const char* const kSlotNames[kSlotCount];

struct DrawCmd {
    unsigned mesh;
    MatSlot slot;
    Matrix xf;
    Color tint;
    float dirt;
    Color dirtCol;
};

GpuMesh* FindMesh(unsigned id);
void FlushDynamic(GpuMesh& m);      // uploads new data of a dynamic mesh
std::vector<DrawCmd>& Commands();   // everything drawn through rally::Renderer since the last clear
godot::Ref<godot::Image> TakeTexture(unsigned id);
void FreeAll();

godot::Transform3D ToGodot(const Matrix& m);
inline godot::Vector3 ToGodot(Vector3 v) { return godot::Vector3(v.x, v.y, v.z); }
inline godot::Color ToGodot(Color c) { return godot::Color(c.r / 255.0f, c.g / 255.0f, c.b / 255.0f, c.a / 255.0f); }

void InstallFileReader();

}  // namespace dlg
