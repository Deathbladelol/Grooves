// Dustline Rally - renderer implementation.
#include "renderer.hpp"
#include "shaders.hpp"

#include "rlgl.h"

#include <string>
#include <vector>

namespace rally {

static const int kShadowSlot = 14;

// --------------------------------------------------------------------------- procedural textures
static Texture2D MakeTexture(Image img) {
    Texture2D t = LoadTextureFromImage(img);
    UnloadImage(img);
    GenTextureMipmaps(&t);
    SetTextureFilter(t, TEXTURE_FILTER_TRILINEAR);
    SetTextureFilter(t, TEXTURE_FILTER_ANISOTROPIC_8X);
    SetTextureWrap(t, TEXTURE_WRAP_REPEAT);
    return t;
}

static Texture2D GenDetailTexture() {
    const int S = 256;
    Image img = GenImageColor(S, S, WHITE);
    Color* px = (Color*)img.data;
    for (int y = 0; y < S; ++y)
        for (int x = 0; x < S; ++x) {
            float v = 0.5f + 0.32f * Fbm(x / 32.0f, y / 32.0f, 11u, 4, 8);
            v += 0.12f * (HashF(x, y, 5u) - 0.5f);
            v += 0.1f * Fbm(x / 8.0f, y / 8.0f, 17u, 2, 32);
            unsigned char c = (unsigned char)Clampf(v * 255.0f, 0, 255);
            px[y * S + x] = Color{c, c, c, 255};
        }
    return MakeTexture(img);
}

static Texture2D GenRoadTexture() {
    const int W = 512, H = 512;
    std::vector<float> lum(W * H);
    for (int y = 0; y < H; ++y)
        for (int x = 0; x < W; ++x) {
            float u = (x + 0.5f) / W;
            float base = 0.8f + 0.1f * Fbm(x / 40.0f, y / 40.0f, 3u, 4, 0);
            base += 0.06f * Fbm(u * 6.0f, y / 96.0f, 4u, 3, 4);
            float rut = std::exp(-std::pow((u - 0.3f) / 0.065f, 2.0f)) + std::exp(-std::pow((u - 0.7f) / 0.065f, 2.0f));
            base -= 0.15f * rut;
            base += (HashF(x, y, 23u) - 0.5f) * 0.06f;
            lum[y * W + x] = base;
        }
    // scattered round stones, fewer in the packed wheel ruts
    Rng rng(99);
    for (int k = 0; k < 9000; ++k) {
        float cx = rng.Range(0, (float)W), cy = rng.Range(0, (float)H);
        float u = cx / W;
        float rut = std::exp(-std::pow((u - 0.3f) / 0.065f, 2.0f)) + std::exp(-std::pow((u - 0.7f) / 0.065f, 2.0f));
        if (rng.F() < rut * 0.8f) continue;
        float r = rng.Range(0.8f, 2.6f);
        float tone = rng.Range(-0.28f, 0.22f);
        int R = (int)std::ceil(r) + 1;
        for (int dy = -R; dy <= R; ++dy)
            for (int dx = -R; dx <= R; ++dx) {
                float d = std::sqrt((float)(dx * dx + dy * dy)) / r;
                if (d > 1.0f) continue;
                int px = ((int)cx + dx + W) % W, py = ((int)cy + dy + H) % H;
                float shade = tone + 0.08f * (-(float)dx - (float)dy) / (r + 1.0f);  // light from top-left
                float w = SmoothStep(1.0f, 0.6f, d);
                lum[py * W + px] += shade * w;
            }
    }
    Image img = GenImageColor(W, H, WHITE);
    Color* px = (Color*)img.data;
    for (int y = 0; y < H; ++y)
        for (int x = 0; x < W; ++x) {
            float u = (x + 0.5f) / W;
            float edgeNoise = 0.04f * Fbm(1.0f, y / 12.0f, 29u, 3, 0);
            float a = SmoothStep(0.0f, 0.12f + edgeNoise, u) * SmoothStep(1.0f, 0.88f - edgeNoise, u);
            unsigned char c = (unsigned char)Clampf(lum[y * W + x] * 255.0f, 0, 255);
            px[y * W + x] = Color{c, c, c, (unsigned char)(a * 255)};
        }
    return MakeTexture(img);
}

static Texture2D GenSmokeTexture() {
    const int S = 64;
    Image img = GenImageColor(S, S, BLANK);
    Color* px = (Color*)img.data;
    for (int y = 0; y < S; ++y)
        for (int x = 0; x < S; ++x) {
            float dx = (x + 0.5f) / S * 2 - 1, dy = (y + 0.5f) / S * 2 - 1;
            float r = std::sqrt(dx * dx + dy * dy);
            float n = 0.65f + 0.35f * Fbm(x / 10.0f, y / 10.0f, 77u, 3, 0);
            float a = Sat(1.0f - r) * Sat(1.0f - r) * n;
            px[y * S + x] = Color{255, 255, 255, (unsigned char)(Sat(a * 1.4f) * 255)};
        }
    Texture2D t = LoadTextureFromImage(img);
    UnloadImage(img);
    SetTextureFilter(t, TEXTURE_FILTER_BILINEAR);
    return t;
}

static RenderTexture2D LoadShadowTarget(int size) {
    RenderTexture2D target{};
    target.id = rlLoadFramebuffer();
    target.texture.width = size;
    target.texture.height = size;
    if (target.id > 0) {
        rlEnableFramebuffer(target.id);
        target.depth.id = rlLoadTextureDepth(size, size, false);
        target.depth.width = size;
        target.depth.height = size;
        target.depth.format = 19;  // DEPTH_COMPONENT_24BIT
        target.depth.mipmaps = 1;
        rlFramebufferAttach(target.id, target.depth.id, RL_ATTACHMENT_DEPTH, RL_ATTACHMENT_TEXTURE2D, 0);
        if (!rlFramebufferComplete(target.id)) TraceLog(LOG_WARNING, "Dustline: shadow framebuffer incomplete");
        rlDisableFramebuffer();
    }
    return target;
}

// --------------------------------------------------------------------------- setup
bool Renderer::Init() {
    int ver = rlGetVersion();
    bool es = ver == RL_OPENGL_ES_20 || ver == RL_OPENGL_ES_30;
    auto load = [es](const char* vs, const char* fs) {
        std::string v = vs ? shaders::Build(vs, es, false) : std::string();
        std::string f = shaders::Build(fs, es, true);
        return LoadShaderFromMemory(vs ? v.c_str() : nullptr, f.c_str());
    };
    lit = load(shaders::kLitVS, shaders::kLitFS);
    depth = load(shaders::kDepthVS, shaders::kDepthFS);
    sky = load(shaders::kSkyVS, shaders::kSkyFS);
    post = load(nullptr, shaders::kPostFS);
    if (!IsShaderValid(lit) || !IsShaderValid(sky) || !IsShaderValid(post)) return false;

    lit.locs[SHADER_LOC_MATRIX_MODEL] = GetShaderLocation(lit, "matModel");
    lit.locs[SHADER_LOC_MATRIX_NORMAL] = GetShaderLocation(lit, "matNormal");
    locSunDir = GetShaderLocation(lit, "sunDir");
    locSunColor = GetShaderLocation(lit, "sunColor");
    locSkyAmb = GetShaderLocation(lit, "skyAmbient");
    locGroundAmb = GetShaderLocation(lit, "groundAmbient");
    locFogColor = GetShaderLocation(lit, "fogColor");
    locFogDensity = GetShaderLocation(lit, "fogDensity");
    locViewPos = GetShaderLocation(lit, "viewPos");
    locUvMode = GetShaderLocation(lit, "uvMode");
    locSpecular = GetShaderLocation(lit, "specular");
    locEmissive = GetShaderLocation(lit, "emissive");
    locLightVP = GetShaderLocation(lit, "lightVP");
    locShadowMap = GetShaderLocation(lit, "shadowMap");
    locShadowTexel = GetShaderLocation(lit, "shadowTexel");
    locShadowOn = GetShaderLocation(lit, "shadowOn");

    locSkyZenith = GetShaderLocation(sky, "zenith");
    locSkyHorizon = GetShaderLocation(sky, "horizon");
    locSkyFog = GetShaderLocation(sky, "fogColor");
    locSkySun = GetShaderLocation(sky, "sunDir");
    locSkySunColor = GetShaderLocation(sky, "sunColor");
    locSkyCloud = GetShaderLocation(sky, "cloudCover");
    locSkyTime = GetShaderLocation(sky, "time");

    locPostRes = GetShaderLocation(post, "resolution");
    locPostBlur = GetShaderLocation(post, "speedBlur");
    locPostFlash = GetShaderLocation(post, "flash");
    locPostTime = GetShaderLocation(post, "time");
    locPostDesat = GetShaderLocation(post, "desaturate");

    detailTex = GenDetailTexture();
    roadTex = GenRoadTexture();
    smokeTex = GenSmokeTexture();
    whiteTex = Texture2D{rlGetTextureIdDefault(), 1, 1, 1, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8};

    litMat = LoadMaterialDefault();
    litMat.shader = lit;
    depthMat = LoadMaterialDefault();
    depthMat.shader = depth;
    skyMat = LoadMaterialDefault();
    skyMat.shader = sky;
    skyMesh = GenMeshSphere(1.0f, 16, 32);

    shadow = LoadShadowTarget(shadowRes);
    int slot = kShadowSlot;
    SetShaderValue(lit, locShadowMap, &slot, SHADER_UNIFORM_INT);
    float texel = 1.0f / shadowRes;
    SetShaderValue(lit, locShadowTexel, &texel, SHADER_UNIFORM_FLOAT);
    return true;
}

void Renderer::Unload() {
    UnloadShader(lit);
    UnloadShader(depth);
    UnloadShader(sky);
    UnloadShader(post);
    MemFree(litMat.maps);
    MemFree(depthMat.maps);
    MemFree(skyMat.maps);
    UnloadMesh(skyMesh);
    UnloadTexture(detailTex);
    UnloadTexture(roadTex);
    UnloadTexture(smokeTex);
    if (scene.id) UnloadRenderTexture(scene);
    if (shadow.id) {
        rlUnloadFramebuffer(shadow.id);
        rlUnloadTexture(shadow.depth.id);
    }
}

void Renderer::ApplyTheme(const Theme& t) {
    sunDir = t.sunDir;
    Vector3 sc = ColorVec(t.sun);
    sunLight = Vector3Scale(sc, 1.25f);
    Vector3 skyA = Vector3Scale(ColorVec(t.ambientSky), 0.75f);
    Vector3 grA = Vector3Scale(ColorVec(t.ambientGround), 0.7f);
    ambient = Vector3Scale(Vector3Add(skyA, grA), 0.5f);
    fog = t.fog;
    fogDensity = t.fogDensity;
    Vector3 fc = ColorVec(t.fog);
    SetShaderValue(lit, locSunDir, &sunDir, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locSunColor, &sunLight, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locSkyAmb, &skyA, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locGroundAmb, &grA, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locFogColor, &fc, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locFogDensity, &fogDensity, SHADER_UNIFORM_FLOAT);

    Vector3 z = ColorVec(t.skyZenith), h = ColorVec(t.skyHorizon);
    SetShaderValue(sky, locSkyZenith, &z, SHADER_UNIFORM_VEC3);
    SetShaderValue(sky, locSkyHorizon, &h, SHADER_UNIFORM_VEC3);
    SetShaderValue(sky, locSkyFog, &fc, SHADER_UNIFORM_VEC3);
    SetShaderValue(sky, locSkySun, &sunDir, SHADER_UNIFORM_VEC3);
    SetShaderValue(sky, locSkySunColor, &sc, SHADER_UNIFORM_VEC3);
    SetShaderValue(sky, locSkyCloud, &t.cloudCover, SHADER_UNIFORM_FLOAT);
}

void Renderer::EnsureTarget(int w, int h) {
    w = std::max(64, (int)(w * renderScale));
    h = std::max(64, (int)(h * renderScale));
    if (scene.id && scene.texture.width == w && scene.texture.height == h) return;
    if (scene.id) UnloadRenderTexture(scene);
    scene = LoadRenderTexture(w, h);
    SetTextureFilter(scene.texture, TEXTURE_FILTER_BILINEAR);
    SetTextureWrap(scene.texture, TEXTURE_WRAP_CLAMP);
}

// --------------------------------------------------------------------------- passes
void Renderer::BeginShadowPass(Vector3 focus) {
    shadowPass = true;
    Vector3 fwdL = Neg(sunDir);
    Vector3 rightL = Vector3Normalize(Vector3CrossProduct(fwdL, {0, 1, 0}));
    Vector3 upL = Vector3CrossProduct(rightL, fwdL);
    float texel = shadowExtent / shadowRes;
    float x = Vector3DotProduct(focus, rightL), y = Vector3DotProduct(focus, upL);
    float sx = std::floor(x / texel) * texel, sy = std::floor(y / texel) * texel;
    focus = Vector3Add(focus, Vector3Add(Vector3Scale(rightL, sx - x), Vector3Scale(upL, sy - y)));

    Camera3D lc{};
    lc.target = focus;
    lc.position = Vector3Add(focus, Vector3Scale(sunDir, 300.0f));
    lc.up = {0, 1, 0};
    lc.fovy = shadowExtent;
    lc.projection = CAMERA_ORTHOGRAPHIC;

    rlActiveTextureSlot(kShadowSlot);
    rlDisableTexture();
    rlActiveTextureSlot(0);

    BeginTextureMode(shadow);
    ClearBackground(WHITE);
    rlSetClipPlanes(100.0, 520.0);
    BeginMode3D(lc);
    Matrix v = rlGetMatrixModelview();
    Matrix p = rlGetMatrixProjection();
    lightVP = MatrixMultiply(v, p);
}

void Renderer::EndShadowPass() {
    EndMode3D();
    EndTextureMode();
    shadowPass = false;
    kindValid = false;
}

void Renderer::BeginScenePass(const Camera3D& c, float time) {
    cam = c;
    BeginTextureMode(scene);
    ClearBackground(fog);
    rlSetClipPlanes(0.15, 2400.0);
    BeginMode3D(cam);

    SetShaderValueMatrix(lit, locLightVP, lightVP);
    float on = shadowsEnabled ? 1.0f : 0.0f;
    SetShaderValue(lit, locShadowOn, &on, SHADER_UNIFORM_FLOAT);
    SetShaderValue(lit, locViewPos, &cam.position, SHADER_UNIFORM_VEC3);
    rlActiveTextureSlot(kShadowSlot);
    rlEnableTexture(shadow.depth.id);
    rlActiveTextureSlot(0);
    kindValid = false;

    // sky dome
    SetShaderValue(sky, locSkyTime, &time, SHADER_UNIFORM_FLOAT);
    rlDisableDepthMask();
    rlDisableBackfaceCulling();
    Matrix xf = MatrixMultiply(MatrixScale(1500, 1500, 1500), MatrixTranslate(cam.position.x, cam.position.y, cam.position.z));
    DrawMesh(skyMesh, skyMat, xf);
    rlEnableBackfaceCulling();
    rlEnableDepthMask();
}

void Renderer::EndScenePass() {
    EndMode3D();
    EndTextureMode();
}

void Renderer::Present(float speedBlur, float flash, float desaturate, float time) {
    Vector2 res{(float)scene.texture.width, (float)scene.texture.height};
    SetShaderValue(post, locPostRes, &res, SHADER_UNIFORM_VEC2);
    SetShaderValue(post, locPostBlur, &speedBlur, SHADER_UNIFORM_FLOAT);
    SetShaderValue(post, locPostFlash, &flash, SHADER_UNIFORM_FLOAT);
    SetShaderValue(post, locPostTime, &time, SHADER_UNIFORM_FLOAT);
    SetShaderValue(post, locPostDesat, &desaturate, SHADER_UNIFORM_FLOAT);
    BeginShaderMode(post);
    DrawTexturePro(scene.texture, Rectangle{0, 0, res.x, -res.y},
                   Rectangle{0, 0, (float)GetScreenWidth(), (float)GetScreenHeight()}, Vector2{0, 0}, 0.0f, WHITE);
    EndShaderMode();
}

// --------------------------------------------------------------------------- drawing
void Renderer::SetKindUniforms(MatKind k) {
    if (kindValid && k == lastKind) return;
    float uvMode = k == MatKind::Terrain ? 1.0f : 0.0f;
    float spec = 0.0f, emis = 0.0f;
    switch (k) {
        case MatKind::Paint: spec = 0.85f; break;
        case MatKind::Glass: spec = 1.0f; break;
        case MatKind::Glow: emis = 1.0f; break;
        case MatKind::Road: spec = 0.04f; break;
        case MatKind::Prop: spec = 0.05f; break;
        case MatKind::Rubber: spec = 0.08f; break;
        default: break;
    }
    SetShaderValue(lit, locUvMode, &uvMode, SHADER_UNIFORM_FLOAT);
    SetShaderValue(lit, locSpecular, &spec, SHADER_UNIFORM_FLOAT);
    SetShaderValue(lit, locEmissive, &emis, SHADER_UNIFORM_FLOAT);
    lastKind = k;
    kindValid = true;
}

void Renderer::Draw(const Mesh& m, MatKind kind, Matrix xf, Color tint) {
    if (m.vertexCount == 0) return;
    if (shadowPass) {
        if (kind == MatKind::Road || kind == MatKind::Glow) return;
        DrawMesh(m, depthMat, xf);
        return;
    }
    SetKindUniforms(kind);
    litMat.maps[MATERIAL_MAP_DIFFUSE].texture = kind == MatKind::Terrain ? detailTex : (kind == MatKind::Road ? roadTex : whiteTex);
    litMat.maps[MATERIAL_MAP_DIFFUSE].color = tint;
    DrawMesh(m, litMat, xf);
}

void Renderer::DrawWorld(const World& w, Vector3 focus) {
    Matrix id = MatrixIdentity();
    if (shadowPass) {
        for (const DrawChunk& c : w.chunks) {
            if (c.kind == ChunkKind::Road) continue;
            float dx = c.center.x - focus.x, dz = c.center.z - focus.z;
            float d = std::sqrt(dx * dx + dz * dz);
            if (d - c.radius > shadowExtent * 0.75f) continue;
            Draw(c.mesh, MatKind::Prop, id);
        }
        return;
    }
    Vector3 camFwd = Vector3Normalize(Vector3Subtract(cam.target, cam.position));
    float farDist = 2.3f / fogDensity;
    auto visible = [&](const DrawChunk& c) {
        Vector3 to = Vector3Subtract(c.center, cam.position);
        float d = Vector3Length(to);
        if (d - c.radius > farDist) return false;
        if (Vector3DotProduct(to, camFwd) < -c.radius) return false;
        return true;
    };
    for (const DrawChunk& c : w.chunks)
        if (c.kind == ChunkKind::Terrain && visible(c)) Draw(c.mesh, MatKind::Terrain, id);
    for (const DrawChunk& c : w.chunks)
        if ((c.kind == ChunkKind::Props || c.kind == ChunkKind::Foliage) && visible(c)) Draw(c.mesh, MatKind::Prop, id);
    for (const DrawChunk& c : w.chunks)
        if (c.kind == ChunkKind::Road && visible(c)) Draw(c.mesh, MatKind::Road, id);
}

}  // namespace rally
