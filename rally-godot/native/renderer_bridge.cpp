// Dustline Rally (Godot) - rally::Renderer as the shared game code sees it. Cars, people, traffic and the garage
// draw themselves through this class; here each draw is noted down and GameCore turns the list into instances.
#include "bridge.hpp"

namespace rally {

static bool gTags = false, gCarSurf = false;
static float gDirt = 0;
static Color gDirtCol{110, 90, 70, 255};

void Renderer::SetMaterialTags(bool on) { gTags = on; }
void Renderer::SetCarSurface(bool on, float dirt, Color col, const float*, const float*, const float*) {
    gCarSurf = on;
    gDirt = on ? dirt : 0.0f;
    if (on) gDirtCol = col;
}

void Renderer::Draw(const Mesh& m, MatKind kind, Matrix xf, Color tint) {
    if (!m.vaoId || m.vertexCount <= 0) return;
    using namespace dlg;
    if (GpuMesh* g = FindMesh(m.vaoId)) {
        g->drawCount = m.vertexCount;
        FlushDynamic(*g);
    }
    MatSlot s = kProp;
    switch (kind) {
        case MatKind::Terrain: s = kTerrain; break;
        case MatKind::Road: s = kRoad; break;
        case MatKind::Prop: s = gTags ? kPropTag : photoPropsOn ? kPropPhoto : kProp; break;
        case MatKind::Paint: s = kPaint; break;
        case MatKind::Glass: s = gCarSurf ? kGlassCar : kGlassCity; break;
        case MatKind::Glow: s = kGlow; break;
        case MatKind::Rubber: s = kRubber; break;
        case MatKind::Decal: s = kDecal; break;
        case MatKind::Foliage: s = kFoliage; break;
    }
    Commands().push_back({m.vaoId, s, xf, tint, gDirt, gDirtCol});
}

}  // namespace rally
