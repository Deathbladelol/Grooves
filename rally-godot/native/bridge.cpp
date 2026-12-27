// Dustline Rally (Godot) - raylib calls used by the shared game code, answered with Godot objects.
#include "bridge.hpp"

#include <cstdarg>
#include <cstdio>
#include <cstring>
#include <string>


using godot::Array, godot::Basis, godot::FileAccess, godot::PackedByteArray, godot::PackedColorArray, godot::PackedInt32Array, godot::PackedVector2Array,
    godot::PackedVector3Array, godot::Ref, godot::RenderingServer, godot::RID, godot::String, godot::Transform3D;
using RayMesh = ::Mesh;

namespace dlg {

const char* const kSlotNames[kSlotCount] = {"terrain", "road", "prop_photo", "prop", "prop_tag", "foliage", "paint", "rubber", "glass_city", "glass_car", "glow", "decal"};

static std::unordered_map<unsigned, GpuMesh> gMeshes;
static std::unordered_map<unsigned, Ref<godot::Image>> gTextures;
static unsigned gNextMesh = 1, gNextTex = 1;
static std::vector<DrawCmd> gCmds;

GpuMesh* FindMesh(unsigned id) {
    auto it = gMeshes.find(id);
    return it == gMeshes.end() ? nullptr : &it->second;
}
std::vector<DrawCmd>& Commands() { return gCmds; }

Transform3D ToGodot(const Matrix& m) {
    return Transform3D(Basis(m.m0, m.m4, m.m8, m.m1, m.m5, m.m9, m.m2, m.m6, m.m10), godot::Vector3(m.m12, m.m13, m.m14));
}

// raylib winds front faces counter-clockwise, Godot clockwise: each triangle's last two corners swap places
static void AddSurface(RID rid, int n, const float* pos, const float* nrm, const float* uv, const unsigned char* col, const int* idx, int ni) {
    PackedVector3Array P, N;
    PackedVector2Array U;
    PackedColorArray C;
    P.resize(n); N.resize(n); U.resize(n); C.resize(n);
    godot::Vector3* p = P.ptrw();
    godot::Vector3* q = N.ptrw();
    godot::Vector2* u = U.ptrw();
    godot::Color* c = C.ptrw();
    for (int i = 0; i < n; ++i) {
        int k = idx || i % 3 == 0 ? i : (i % 3 == 1 ? i + 1 : i - 1);
        if (k >= n) k = i;
        p[i] = godot::Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
        q[i] = nrm ? godot::Vector3(nrm[k * 3], nrm[k * 3 + 1], nrm[k * 3 + 2]) : godot::Vector3(0, 1, 0);
        if (!q[i].is_finite() || q[i].length_squared() < 1e-8f) q[i] = godot::Vector3(0, 1, 0);
        u[i] = uv ? godot::Vector2(uv[k * 2], uv[k * 2 + 1]) : godot::Vector2();
        c[i] = col ? godot::Color(col[k * 4] / 255.0f, col[k * 4 + 1] / 255.0f, col[k * 4 + 2] / 255.0f, col[k * 4 + 3] / 255.0f) : godot::Color(1, 1, 1, 1);
    }
    Array a;
    a.resize(godot::Mesh::ARRAY_MAX);
    a[godot::Mesh::ARRAY_VERTEX] = P;
    a[godot::Mesh::ARRAY_NORMAL] = N;
    a[godot::Mesh::ARRAY_TEX_UV] = U;
    a[godot::Mesh::ARRAY_COLOR] = C;
    if (idx) {
        PackedInt32Array I;
        I.resize(ni);
        int32_t* w = I.ptrw();
        for (int i = 0; i + 2 < ni; i += 3) { w[i] = idx[i]; w[i + 1] = idx[i + 2]; w[i + 2] = idx[i + 1]; }
        a[godot::Mesh::ARRAY_INDEX] = I;
    }
    RenderingServer::get_singleton()->mesh_add_surface_from_arrays(rid, RenderingServer::PRIMITIVE_TRIANGLES, a);
}

void FlushDynamic(GpuMesh& m) {
    if (!m.dynamic || !m.dirty) return;
    m.dirty = false;
    RenderingServer::get_singleton()->mesh_clear(m.rid);
    int n = std::min(m.drawCount, m.verts);
    if (m.idx.empty()) n -= n % 3;
    if (n < 3) return;
    AddSurface(m.rid, n, m.pos.data(), m.nrm.data(), m.uv.data(), m.col.data(), m.idx.empty() ? nullptr : m.idx.data(), (int)m.idx.size());
}

Ref<godot::Image> TakeTexture(unsigned id) {
    auto it = gTextures.find(id);
    if (it == gTextures.end()) return Ref<godot::Image>();
    Ref<godot::Image> im = it->second;
    gTextures.erase(it);
    return im;
}

void FreeAll() {
    if (RenderingServer* rs = RenderingServer::get_singleton())
        for (auto& [id, m] : gMeshes) rs->free_rid(m.rid);
    gMeshes.clear();
    gTextures.clear();
    gCmds.clear();
}

static unsigned char* ReadFile(const char* name, int* size) {
    *size = 0;
    Ref<FileAccess> f = FileAccess::open(name, FileAccess::READ);
    if (f.is_null()) f = FileAccess::open(String("res://") + name, FileAccess::READ);
    if (f.is_null()) f = FileAccess::open(String("res://assets/") + name, FileAccess::READ);   // Android spells paths from the assets folder
    if (f.is_null()) return nullptr;
    PackedByteArray b = f->get_buffer(f->get_length());
    if (b.is_empty()) return nullptr;
    unsigned char* d = (unsigned char*)MemAlloc((unsigned)b.size() + 1);
    std::memcpy(d, b.ptr(), b.size());
    *size = (int)b.size();
    return d;
}
void InstallFileReader() {
    SetLoadFileDataCallback(ReadFile);
    SetTraceLogLevel(LOG_WARNING);
}

}  // namespace dlg

// ---------------------------------------------------------------------------------------------------------------------
// raylib: meshes
// ---------------------------------------------------------------------------------------------------------------------
extern "C" {

void UploadMesh(RayMesh* m, bool dynamic) {
    if (m->vaoId || m->vertexCount <= 0) return;
    unsigned id = dlg::gNextMesh++;
    m->vaoId = id;
    m->vboId = (unsigned*)MemAlloc(sizeof(unsigned) * 16);
    dlg::GpuMesh g;
    g.rid = RenderingServer::get_singleton()->mesh_create();
    g.verts = g.drawCount = m->vertexCount;
    std::vector<int> idx;
    if (m->indices) idx.assign(m->indices, m->indices + m->triangleCount * 3);
    if (dynamic) {
        size_t n = (size_t)m->vertexCount;
        g.dynamic = true;
        g.pos.assign(n * 3, 0.0f);
        g.nrm.assign(n * 3, 0.0f);
        g.uv.assign(n * 2, 0.0f);
        g.col.assign(n * 4, 255);
        g.idx = std::move(idx);
    } else {
        dlg::AddSurface(g.rid, m->vertexCount, m->vertices, m->normals, m->texcoords, m->colors, idx.empty() ? nullptr : idx.data(), (int)idx.size());
        // the pictures live in Godot now: the big arrays are not needed any more
        MemFree(m->vertices); MemFree(m->normals); MemFree(m->texcoords); MemFree(m->colors); MemFree(m->indices);
        m->vertices = m->normals = m->texcoords = nullptr;
        m->colors = nullptr;
        m->indices = nullptr;
    }
    dlg::gMeshes[id] = std::move(g);
}

void UpdateMeshBuffer(RayMesh m, int index, const void* data, int size, int offset) {
    dlg::GpuMesh* g = dlg::FindMesh(m.vaoId);
    if (!g || !g->dynamic) return;
    auto put = [&](void* dst, size_t cap) { if ((size_t)(offset + size) <= cap) std::memcpy((char*)dst + offset, data, size); };
    if (index == 0) put(g->pos.data(), g->pos.size() * 4);
    else if (index == 1) put(g->uv.data(), g->uv.size() * 4);
    else if (index == 2) put(g->nrm.data(), g->nrm.size() * 4);
    else if (index == 3) put(g->col.data(), g->col.size());
    g->dirty = true;
}

void UnloadMesh(RayMesh m) {
    if (dlg::GpuMesh* g = dlg::FindMesh(m.vaoId)) {
        if (RenderingServer* rs = RenderingServer::get_singleton()) rs->free_rid(g->rid);
        dlg::gMeshes.erase(m.vaoId);
    }
    MemFree(m.vboId); MemFree(m.vertices); MemFree(m.normals); MemFree(m.texcoords); MemFree(m.colors); MemFree(m.indices);
}

// ---------------------------------------------------------------------------------------------------------------------
// raylib: files, log, sound files
// ---------------------------------------------------------------------------------------------------------------------
const char* GetApplicationDirectory(void) { return "res://"; }
bool FileExists(const char* p) { return FileAccess::file_exists(p) || FileAccess::file_exists(String("res://") + p); }
bool IsFileExtension(const char* name, const char* ext) {
    std::string n(name), list(ext);
    size_t dot = n.rfind('.');
    if (dot == std::string::npos) return false;
    std::string e = n.substr(dot);
    for (char& c : e) c = (char)tolower(c);
    size_t a = 0;
    while (a <= list.size()) {
        size_t b = list.find(';', a);
        if (b == std::string::npos) b = list.size();
        if (list.substr(a, b - a) == e) return true;
        a = b + 1;
    }
    return false;
}
const char* GetFileExtension(const char* p) { const char* d = std::strrchr(p, '.'); return d && d != p ? d : nullptr; }

// WAV, 16 bit PCM: all the game ships
Wave LoadWave(const char* path) {
    Wave w{};
    int n = 0;
    unsigned char* d = LoadFileData(path, &n);
    if (!d) return w;
    if (n > 44 && !std::memcmp(d, "RIFF", 4)) {
        int channels = 1, rate = 0, bits = 0;
        for (int i = 12; i + 8 <= n;) {
            uint32_t len;
            std::memcpy(&len, d + i + 4, 4);
            const unsigned char* b = d + i + 8;
            if (!std::memcmp(d + i, "fmt ", 4)) {
                channels = b[2] | b[3] << 8;
                rate = b[4] | b[5] << 8 | b[6] << 16;
                bits = b[14] | b[15] << 8;
            } else if (!std::memcmp(d + i, "data", 4) && bits == 16 && channels > 0) {
                len = std::min<uint32_t>(len, (uint32_t)(n - i - 8));
                w.frameCount = len / 2 / channels;
                w.sampleRate = rate;
                w.sampleSize = 32;
                w.channels = 1;
                float* out = (float*)MemAlloc(w.frameCount * sizeof(float));
                for (unsigned k = 0; k < w.frameCount; ++k) {
                    int16_t s;
                    std::memcpy(&s, b + (size_t)k * 2 * channels, 2);
                    out[k] = s / 32768.0f;
                }
                w.data = out;
                break;
            }
            i += 8 + (int)len + (len & 1);
        }
    }
    UnloadFileData(d);
    return w;
}
void WaveFormat(Wave*, int, int, int) {}  // LoadWave already gives mono float
float* LoadWaveSamples(Wave w) {
    float* out = (float*)MemAlloc(w.frameCount * sizeof(float));
    std::memcpy(out, w.data, w.frameCount * sizeof(float));
    return out;
}
void UnloadWaveSamples(float* s) { MemFree(s); }
void UnloadWave(Wave w) { MemFree(w.data); }

// ---------------------------------------------------------------------------------------------------------------------
// rlgl: textures are kept as images for Godot to pick up; everything else has nothing to do
// ---------------------------------------------------------------------------------------------------------------------
unsigned rlLoadTexture(const void* data, int w, int h, int format, int mips) {
    unsigned id = dlg::gNextTex++;
    if (!data) return id;
    godot::Image::Format f = godot::Image::FORMAT_RGBA8;
    int bpp = 4;
    switch (format) {
        case PIXELFORMAT_UNCOMPRESSED_GRAYSCALE: f = godot::Image::FORMAT_L8; bpp = 1; break;
        case PIXELFORMAT_UNCOMPRESSED_GRAY_ALPHA: f = godot::Image::FORMAT_LA8; bpp = 2; break;
        case PIXELFORMAT_UNCOMPRESSED_R8G8B8: f = godot::Image::FORMAT_RGB8; bpp = 3; break;
        case PIXELFORMAT_UNCOMPRESSED_R32G32B32: f = godot::Image::FORMAT_RGBF; bpp = 12; break;
        default: break;
    }
    (void)mips;
    PackedByteArray b;
    b.resize((int64_t)w * h * bpp);
    std::memcpy(b.ptrw(), data, (size_t)b.size());
    dlg::gTextures[id] = godot::Image::create_from_data(w, h, false, f, b);
    return id;
}
void rlUnloadTexture(unsigned id) { dlg::gTextures.erase(id); }

}  // extern "C"
