// Dustline Rally - renderer implementation.
#include "renderer.hpp"
#include "shaders.hpp"

#include "rlgl.h"
#if defined(__EMSCRIPTEN__)
#include <GLES3/gl3.h>
#endif

#include <string>
#include <vector>

namespace rally {

static const int kShadowSlot = 14;
static const int kSceneDepthSlot = 13;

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

// Low resolution, point sampled copy for the retro style (chunky texels, no smoothing).
static Texture2D MakeRetroTexture(const Image& src, int w, int h) {
    Image img = ImageCopy(src);
    ImageResizeNN(&img, w, h);
    Texture2D t = LoadTextureFromImage(img);
    UnloadImage(img);
    GenTextureMipmaps(&t);
    SetTextureFilter(t, TEXTURE_FILTER_POINT);
    SetTextureWrap(t, TEXTURE_WRAP_REPEAT);
    return t;
}

static Image GenDetailImage() {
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
    return img;
}

static Image GenRoadImage() {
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
    return img;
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
#if defined(__EMSCRIPTEN__)
        // WebGL 2 only takes sized depth formats up to 24 bit with UNSIGNED_INT (raylib may ask for 32)
        GLuint dt = 0;
        glGenTextures(1, &dt);
        glBindTexture(GL_TEXTURE_2D, dt);
        glTexImage2D(GL_TEXTURE_2D, 0, GL_DEPTH_COMPONENT24, size, size, 0, GL_DEPTH_COMPONENT, GL_UNSIGNED_INT, nullptr);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
        glBindTexture(GL_TEXTURE_2D, 0);
        target.depth.id = dt;
#else
        target.depth.id = rlLoadTextureDepth(size, size, false);
#endif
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

// colour + depth texture target: the post pass reads scene depth (depth of field, motion blur, heat haze)
static RenderTexture2D LoadSceneTarget(int w, int h, bool& depthOk) {
    RenderTexture2D t{};
    depthOk = false;
    t.id = rlLoadFramebuffer();
    if (t.id == 0) return LoadRenderTexture(w, h);
    rlEnableFramebuffer(t.id);
    t.texture.id = rlLoadTexture(nullptr, w, h, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8, 1);
    t.texture.width = w;
    t.texture.height = h;
    t.texture.format = PIXELFORMAT_UNCOMPRESSED_R8G8B8A8;
    t.texture.mipmaps = 1;
#if defined(__EMSCRIPTEN__)
    GLuint dt = 0;
    glGenTextures(1, &dt);
    glBindTexture(GL_TEXTURE_2D, dt);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_DEPTH_COMPONENT24, w, h, 0, GL_DEPTH_COMPONENT, GL_UNSIGNED_INT, nullptr);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
    glBindTexture(GL_TEXTURE_2D, 0);
    t.depth.id = dt;
#else
    t.depth.id = rlLoadTextureDepth(w, h, false);
#endif
    t.depth.width = w;
    t.depth.height = h;
    t.depth.format = 19;
    t.depth.mipmaps = 1;
    rlFramebufferAttach(t.id, t.texture.id, RL_ATTACHMENT_COLOR_CHANNEL0, RL_ATTACHMENT_TEXTURE2D, 0);
    rlFramebufferAttach(t.id, t.depth.id, RL_ATTACHMENT_DEPTH, RL_ATTACHMENT_TEXTURE2D, 0);
    bool ok = rlFramebufferComplete(t.id);
    rlDisableFramebuffer();
    if (!ok) {
        TraceLog(LOG_WARNING, "Dustline: scene depth texture unsupported, post effects without depth");
        rlUnloadFramebuffer(t.id);
        rlUnloadTexture(t.texture.id);
        return LoadRenderTexture(w, h);
    }
    depthOk = true;
    return t;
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
    locRetro = GetShaderLocation(lit, "retro");
    locHeadPos = GetShaderLocation(lit, "headPos");
    locHeadDir = GetShaderLocation(lit, "headDir");
    locHeadOn = GetShaderLocation(lit, "headOn");
    locWet = GetShaderLocation(lit, "wet");
    locCarMode = GetShaderLocation(lit, "carMode");
    locCarDamage = GetShaderLocation(lit, "carDamage");
    locCarDirt = GetShaderLocation(lit, "carDirt");
    locDirtColor = GetShaderLocation(lit, "dirtColor");
    locSkyZen = GetShaderLocation(lit, "skyZen");
    locSkyHor = GetShaderLocation(lit, "skyHor");
    locSway = GetShaderLocation(lit, "swayTime");
    locRutOn = GetShaderLocation(lit, "rutOn");
    locMist = GetShaderLocation(lit, "mist");
    locWTime = GetShaderLocation(lit, "wtime");
    locCloudSh = GetShaderLocation(lit, "cloudSh");
    locBolt = GetShaderLocation(lit, "bolt");
    locRivPos = GetShaderLocation(lit, "rivPos");
    locRivDir = GetShaderLocation(lit, "rivDir");
    locDecal = GetShaderLocation(lit, "decal");
    SetRivalLights(nullptr, nullptr, nullptr, 0);
    SetCarSurface(false);
    SetSway(0.0f);
    locSnapRes = GetShaderLocation(lit, "snapRes");

    locSkyZenith = GetShaderLocation(sky, "zenith");
    locSkyHorizon = GetShaderLocation(sky, "horizon");
    locSkyFog = GetShaderLocation(sky, "fogColor");
    locSkySun = GetShaderLocation(sky, "sunDir");
    locSkySunColor = GetShaderLocation(sky, "sunColor");
    locSkyCloud = GetShaderLocation(sky, "cloudCover");
    locSkyTime = GetShaderLocation(sky, "time");
    locSkyPhys = GetShaderLocation(sky, "physical");
    locSkyRidge = GetShaderLocation(sky, "ridgeCol");
    locSkySnow = GetShaderLocation(sky, "ridgeSnow");
    locSkyMesa = GetShaderLocation(sky, "mesa");
    locSkyBolt = GetShaderLocation(sky, "bolt");
    SetBolt(0.0f);

    locPostRes = GetShaderLocation(post, "resolution");
    locPostBlur = GetShaderLocation(post, "speedBlur");
    locPostFlash = GetShaderLocation(post, "flash");
    locPostTime = GetShaderLocation(post, "time");
    locPostDesat = GetShaderLocation(post, "desaturate");
    locPostRetro = GetShaderLocation(post, "retro");
    locPostSun = GetShaderLocation(post, "sunUV");
    locPostSunTint = GetShaderLocation(post, "sunTint");
    locPostGlare = GetShaderLocation(post, "glare");
    locPostLens = GetShaderLocation(post, "lensRain");
    locPostWiper = GetShaderLocation(post, "wiperOn");
    locPostRays = GetShaderLocation(post, "rays");
    locPostDepth = GetShaderLocation(post, "depthTex");
    locPostDepthOn = GetShaderLocation(post, "depthOn");
    locPostInvVP = GetShaderLocation(post, "invVP");
    locPostPrevVP = GetShaderLocation(post, "prevVP");
    locPostCamPos = GetShaderLocation(post, "camPos");
    locPostMotion = GetShaderLocation(post, "motionBlur");
    locPostTrack = GetShaderLocation(post, "trackObj");
    locPostTrackD = GetShaderLocation(post, "trackDelta");
    locPostDof = GetShaderLocation(post, "dof");
    locPostHaze = GetShaderLocation(post, "haze");
    locPostExhaust = GetShaderLocation(post, "exhaust");
    locPostDirt = GetShaderLocation(post, "lensDirt");
    locPostExposure = GetShaderLocation(post, "exposure");
    locPostFilter = GetShaderLocation(post, "filterMode");
    {
        int slot = kSceneDepthSlot;
        SetShaderValue(post, locPostDepth, &slot, SHADER_UNIFORM_INT);
    }

    Image detailImg = GenDetailImage();
    Image roadImg = GenRoadImage();
    detailRetro = MakeRetroTexture(detailImg, 32, 32);
    roadRetro = MakeRetroTexture(roadImg, 32, 64);
    detailTex = MakeTexture(detailImg);
    roadTex = MakeTexture(roadImg);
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
    UnloadTexture(detailRetro);
    UnloadTexture(roadRetro);
    UnloadTexture(smokeTex);
    if (scene.id) UnloadRenderTexture(scene);
    if (shadow.id) {
        rlUnloadFramebuffer(shadow.id);
        rlUnloadTexture(shadow.depth.id);
    }
}

void Renderer::ApplyTheme(const Theme& t) {
    roadStyle = t.roadStyle;
    kindValid = false;
    sunDir = t.sunDir;
    Vector3 sc = ColorVec(t.sun);
    sunLight = Vector3Scale(sc, 1.25f);
    Vector3 skyA = Vector3Scale(ColorVec(t.ambientSky), 0.75f);
    Vector3 grA = Vector3Scale(ColorVec(t.ambientGround), 0.7f);
    ambient = Vector3Scale(Vector3Add(skyA, grA), 0.5f);
    fog = t.fog;
    fogDensity = t.fogDensity;
    glare = t.glare;
    raysAmt = t.night ? 0.0f : t.glare * (t.desert ? 0.5f : 1.0f);
    SetMist(0.0f, 0.0f);
    rain = t.rain;
    snowfall = t.snowfall;
    headlights = t.night;
    wetLevel = t.rain;
    kindValid = false;
    SetHeadlights({0, -1000, 0}, {0, 0, 1}, 0.0f);
    Vector3 fc = ColorVec(t.fog);
    SetShaderValue(lit, locSunDir, &sunDir, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locSunColor, &sunLight, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locSkyAmb, &skyA, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locGroundAmb, &grA, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locFogColor, &fc, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locFogDensity, &fogDensity, SHADER_UNIFORM_FLOAT);
    {
        Vector3 zen = ColorVec(t.skyZenith), hor = ColorVec(t.skyHorizon);
        SetShaderValue(lit, locSkyZen, &zen, SHADER_UNIFORM_VEC3);
        SetShaderValue(lit, locSkyHor, &hor, SHADER_UNIFORM_VEC3);
    }

    Vector3 z = ColorVec(t.skyZenith), h = ColorVec(t.skyHorizon);
    SetShaderValue(sky, locSkyZenith, &z, SHADER_UNIFORM_VEC3);
    SetShaderValue(sky, locSkyHorizon, &h, SHADER_UNIFORM_VEC3);
    SetShaderValue(sky, locSkyFog, &fc, SHADER_UNIFORM_VEC3);
    SetShaderValue(sky, locSkySun, &sunDir, SHADER_UNIFORM_VEC3);
    SetShaderValue(sky, locSkySunColor, &sc, SHADER_UNIFORM_VEC3);
    SetShaderValue(sky, locSkyCloud, &t.cloudCover, SHADER_UNIFORM_FLOAT);
    // scattering sky on clear stages; storms and true night keep their painted skies
    float phys = (t.rain > 0 || (t.night && !t.dusk)) ? 0.0f : 0.85f;
    SetShaderValue(sky, locSkyPhys, &phys, SHADER_UNIFORM_FLOAT);
    Vector3 ridge = Vector3Lerp(Vector3Scale(ColorVec(t.desert ? t.peak : t.rock), t.desert ? 0.75f : 0.5f), Vector3Scale(z, 0.7f), 0.35f);
    if (t.night) ridge = Vector3Scale(ridge, t.dusk ? 0.45f : 0.2f);
    if (t.rain > 0) ridge = Vector3Lerp(ridge, ColorVec(t.fog), 0.4f);
    float snowCap = t.snowyTrees ? 1.0f : (t.desert ? 0.0f : 0.6f);
    if (t.night && !t.dusk) snowCap *= 0.3f;
    float mesaOn = t.desert ? 1.0f : 0.0f;
    SetShaderValue(sky, locSkyRidge, &ridge, SHADER_UNIFORM_VEC3);
    SetShaderValue(sky, locSkySnow, &snowCap, SHADER_UNIFORM_FLOAT);
    SetShaderValue(sky, locSkyMesa, &mesaOn, SHADER_UNIFORM_FLOAT);
    // drifting cloud shadows on fair-weather stages
    float cs = (t.rain > 0 || (t.night && !t.dusk)) ? 0.0f : t.cloudCover * (t.dusk ? 0.2f : 0.42f);
    cloudShadow = {cs, 0.03f, 0.012f};
    SetShaderValue(lit, locCloudSh, &cloudShadow, SHADER_UNIFORM_VEC3);
    SetBolt(0.0f);
    SetRivalLights(nullptr, nullptr, nullptr, 0);
}

void Renderer::SetBolt(float f) {
    SetShaderValue(lit, locBolt, &f, SHADER_UNIFORM_FLOAT);
    SetShaderValue(sky, locSkyBolt, &f, SHADER_UNIFORM_FLOAT);
}

void Renderer::SetRivalLights(const Vector3* pos, const Vector3* dir, const float* on, int n) {
    float p[16] = {}, d[16] = {};
    for (int i = 0; i < 4 && i < n; ++i) {
        p[i * 4 + 0] = pos[i].x; p[i * 4 + 1] = pos[i].y; p[i * 4 + 2] = pos[i].z;
        d[i * 4 + 0] = dir[i].x; d[i * 4 + 1] = dir[i].y; d[i * 4 + 2] = dir[i].z; d[i * 4 + 3] = on[i];
    }
    SetShaderValueV(lit, locRivPos, p, SHADER_UNIFORM_VEC4, 4);
    SetShaderValueV(lit, locRivDir, d, SHADER_UNIFORM_VEC4, 4);
}

void Renderer::EnsureTarget(int w, int h) {
    if (retro) {
        // fixed 240 visible lines like a 90s console; width follows the screen's aspect ratio
        float aspect = h > 0 ? (float)w / (float)h : 16.0f / 9.0f;
        h = kRetroLines;
        w = std::max(64, ((int)std::lround(h * aspect) + 1) & ~1);
    } else {
        w = std::max(64, (int)(w * renderScale));
        h = std::max(64, (int)(h * renderScale));
    }
    if (scene.id && scene.texture.width == w && scene.texture.height == h && targetRetro == retro) return;
    if (scene.id) UnloadRenderTexture(scene);
    scene = LoadSceneTarget(w, h, sceneDepth);
    camCut = true;
    targetRetro = retro;
    SetTextureFilter(scene.texture, retro ? TEXTURE_FILTER_POINT : TEXTURE_FILTER_BILINEAR);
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
    swayClock = time;
    BeginTextureMode(scene);
    ClearBackground(fog);
    rlSetClipPlanes(0.08, 2400.0);
    BeginMode3D(cam);
    {
        // view-projection for the post pass; a jump of the camera (a cut) skips motion blur for a frame
        prevVP = curVP;
        curVP = MatrixMultiply(rlGetMatrixModelview(), rlGetMatrixProjection());
        Vector3 fwd = Vector3Normalize(Vector3Subtract(cam.target, cam.position));
        if (Vector3Distance(cam.position, prevCamPos) > 6.0f || Vector3DotProduct(fwd, prevCamFwd) < 0.9f) camCut = true;
        prevCamPos = cam.position;
        prevCamFwd = fwd;
    }
    SetShaderValue(lit, locWTime, &time, SHADER_UNIFORM_FLOAT);

    SetShaderValueMatrix(lit, locLightVP, lightVP);
    float on = UseShadowMap() ? 1.0f : 0.0f;
    SetShaderValue(lit, locShadowOn, &on, SHADER_UNIFORM_FLOAT);
    float rf = retro ? 1.0f : 0.0f;
    SetShaderValue(lit, locRetro, &rf, SHADER_UNIFORM_FLOAT);
    Vector2 snap{(float)scene.texture.width, (float)scene.texture.height};
    SetShaderValue(lit, locSnapRes, &snap, SHADER_UNIFORM_VEC2);
    float fd = FogDensity();
    SetShaderValue(lit, locFogDensity, &fd, SHADER_UNIFORM_FLOAT);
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
    float rf = retro ? 1.0f : 0.0f;
    SetShaderValue(post, locPostRetro, &rf, SHADER_UNIFORM_FLOAT);
    // sun position on screen for the glare
    Vector3 fwd = Vector3Normalize(Vector3Subtract(cam.target, cam.position));
    Vector3 sunW = Vector3Add(cam.position, Vector3Scale(sunDir, 1000.0f));
    Vector2 sp = GetWorldToScreenEx(sunW, cam, scene.texture.width, scene.texture.height);
    Vector3 su{sp.x / scene.texture.width, 1.0f - sp.y / scene.texture.height, Vector3DotProduct(fwd, sunDir) > 0.05f ? 1.0f : 0.0f};
    SetShaderValue(post, locPostSun, &su, SHADER_UNIFORM_VEC3);
    Vector3 tint = Vector3Scale(sunLight, 0.8f);
    SetShaderValue(post, locPostSunTint, &tint, SHADER_UNIFORM_VEC3);
    SetShaderValue(post, locPostGlare, &glare, SHADER_UNIFORM_FLOAT);
    SetShaderValue(post, locPostLens, &lensRain, SHADER_UNIFORM_FLOAT);
    float wo = wiperOn ? 1.0f : 0.0f;
    SetShaderValue(post, locPostWiper, &wo, SHADER_UNIFORM_FLOAT);
    SetShaderValue(post, locPostRays, &raysAmt, SHADER_UNIFORM_FLOAT);
    {
        float dOn = sceneDepth ? 1.0f : 0.0f;
        SetShaderValue(post, locPostDepthOn, &dOn, SHADER_UNIFORM_FLOAT);
        SetShaderValueMatrix(post, locPostInvVP, MatrixInvert(curVP));
        SetShaderValueMatrix(post, locPostPrevVP, prevVP);
        SetShaderValue(post, locPostCamPos, &cam.position, SHADER_UNIFORM_VEC3);
        float mb = camCut ? 0.0f : pp.motionBlur;
        SetShaderValue(post, locPostMotion, &mb, SHADER_UNIFORM_FLOAT);
        float tr[4] = {pp.trackPos.x, pp.trackPos.y, pp.trackPos.z, pp.trackRadius};
        SetShaderValue(post, locPostTrack, tr, SHADER_UNIFORM_VEC4);
        SetShaderValue(post, locPostTrackD, &pp.trackDelta, SHADER_UNIFORM_VEC3);
        Vector3 dofv{pp.dofFocus, pp.dofAperture, pp.dofMaxPx * scene.texture.height / 720.0f};
        SetShaderValue(post, locPostDof, &dofv, SHADER_UNIFORM_VEC3);
        SetShaderValue(post, locPostHaze, &pp.haze, SHADER_UNIFORM_FLOAT);
        SetShaderValue(post, locPostExhaust, &pp.exhaust, SHADER_UNIFORM_VEC4);
        SetShaderValue(post, locPostDirt, &pp.lensDirt, SHADER_UNIFORM_FLOAT);
        SetShaderValue(post, locPostExposure, &pp.exposure, SHADER_UNIFORM_FLOAT);
        float fm = (float)pp.filter;
        SetShaderValue(post, locPostFilter, &fm, SHADER_UNIFORM_FLOAT);
        camCut = false;
    }
    if (sceneDepth) {
        rlActiveTextureSlot(kSceneDepthSlot);
        rlEnableTexture(scene.depth.id);
        rlActiveTextureSlot(0);
    }
    BeginShaderMode(post);
    DrawTexturePro(scene.texture, Rectangle{0, 0, res.x, -res.y},
                   Rectangle{0, 0, (float)GetScreenWidth(), (float)GetScreenHeight()}, Vector2{0, 0}, 0.0f, WHITE);
    EndShaderMode();
    if (sceneDepth) {
        rlActiveTextureSlot(kSceneDepthSlot);
        rlDisableTexture();
        rlActiveTextureSlot(0);
    }
}

// --------------------------------------------------------------------------- drawing
void Renderer::SetCarSurface(bool on, float dirt, Color dirtCol, const float* damage4) {
    float mode = on && !retro ? 1.0f : 0.0f;
    if (on && retro) mode = 1.0f;  // dents also show in the 32-bit style
    float d4[4] = {0, 0, 0, 0};
    if (damage4) for (int i = 0; i < 4; ++i) d4[i] = damage4[i];
    Vector3 dc = ColorVec(dirtCol);
    SetShaderValue(lit, locCarMode, &mode, SHADER_UNIFORM_FLOAT);
    SetShaderValue(lit, locCarDamage, d4, SHADER_UNIFORM_VEC4);
    SetShaderValue(lit, locCarDirt, &dirt, SHADER_UNIFORM_FLOAT);
    SetShaderValue(lit, locDirtColor, &dc, SHADER_UNIFORM_VEC3);
}

void Renderer::SetSway(float t) { SetShaderValue(lit, locSway, &t, SHADER_UNIFORM_FLOAT); }

void Renderer::SetMist(float amount, float floorY) {
    Vector2 m{retro ? amount * 0.6f : amount, floorY};
    SetShaderValue(lit, locMist, &m, SHADER_UNIFORM_VEC2);
}

void Renderer::SetKindUniforms(MatKind k) {
    if (kindValid && k == lastKind) return;
    float uvMode = k == MatKind::Terrain ? 1.0f : 0.0f;
    float spec = 0.0f, emis = 0.0f;
    switch (k) {
        case MatKind::Paint: spec = 0.85f; break;
        case MatKind::Glass: spec = 1.0f; break;
        case MatKind::Decal: spec = 0.7f; break;
        case MatKind::Glow: emis = 1.0f; break;
        case MatKind::Road: spec = 0.04f; break;
        case MatKind::Prop: spec = 0.05f; break;
        case MatKind::Rubber: spec = 0.08f; break;
        default: break;
    }
    SetShaderValue(lit, locUvMode, &uvMode, SHADER_UNIFORM_FLOAT);
    SetShaderValue(lit, locSpecular, &spec, SHADER_UNIFORM_FLOAT);
    SetShaderValue(lit, locEmissive, &emis, SHADER_UNIFORM_FLOAT);
    float rut = k == MatKind::Road ? (roadStyle > 0 ? 1.0f + roadStyle : 1.0f) : 0.0f;
    SetShaderValue(lit, locRutOn, &rut, SHADER_UNIFORM_FLOAT);
    float dec = k == MatKind::Decal ? 1.0f : 0.0f;
    SetShaderValue(lit, locDecal, &dec, SHADER_UNIFORM_FLOAT);
    float wet = (k == MatKind::Terrain || k == MatKind::Road) ? wetLevel : 0.0f;  // only the ground glistens
    SetShaderValue(lit, locWet, &wet, SHADER_UNIFORM_FLOAT);
    lastKind = k;
    kindValid = true;
}

void Renderer::Draw(const Mesh& m, MatKind kind, Matrix xf, Color tint) {
    if (m.vertexCount == 0) return;
    if (shadowPass) {
        if (kind == MatKind::Road || kind == MatKind::Glow || kind == MatKind::Decal) return;
        DrawMesh(m, depthMat, xf);
        return;
    }
    SetKindUniforms(kind);
    if (kind == MatKind::Terrain) litMat.maps[MATERIAL_MAP_DIFFUSE].texture = retro ? detailRetro : detailTex;
    else if (kind == MatKind::Road) litMat.maps[MATERIAL_MAP_DIFFUSE].texture = retro ? roadRetro : roadTex;
    else if (kind == MatKind::Decal) litMat.maps[MATERIAL_MAP_DIFFUSE].texture = decalTex.id ? decalTex : whiteTex;
    else litMat.maps[MATERIAL_MAP_DIFFUSE].texture = whiteTex;
    litMat.maps[MATERIAL_MAP_DIFFUSE].color = tint;
    DrawMesh(m, litMat, xf);
}

void Renderer::DrawWorld(const World& w, Vector3 focus) {
    Matrix id = MatrixIdentity();
    if (shadowPass) {
        for (const DrawChunk& c : w.chunks) {
            if (c.kind == ChunkKind::Road || c.kind == ChunkKind::Water || c.kind == ChunkKind::Glow) continue;
            float dx = c.center.x - focus.x, dz = c.center.z - focus.z;
            float d = std::sqrt(dx * dx + dz * dz);
            if (d - c.radius > shadowExtent * 0.75f) continue;
            Draw(c.mesh, MatKind::Prop, id);
        }
        return;
    }
    Vector3 camFwd = Vector3Normalize(Vector3Subtract(cam.target, cam.position));
    float farDist = 2.3f / FogDensity();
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
        if (c.kind == ChunkKind::Props && visible(c)) Draw(c.mesh, MatKind::Prop, id);
    SetSway(std::max(swayClock, 0.001f));
    for (const DrawChunk& c : w.chunks)
        if (c.kind == ChunkKind::Foliage && visible(c)) Draw(c.mesh, MatKind::Prop, id);
    SetSway(0.0f);
    for (const DrawChunk& c : w.chunks)
        if (c.kind == ChunkKind::Road && visible(c)) Draw(c.mesh, MatKind::Road, id);
    for (const DrawChunk& c : w.chunks) {
        if (!visible(c)) continue;
        if (c.kind == ChunkKind::Water) Draw(c.mesh, MatKind::Glass, id);
        else if (c.kind == ChunkKind::Glow) Draw(c.mesh, MatKind::Glow, id);
    }
}

void Renderer::DrawBeam(Vector3 p, Vector3 d, float len, float rad, float strength, Color tint) {
    if (strength <= 0.005f || retro) return;
    const int N = 16;
    const float ts[4] = {0.0f, 0.12f, 0.4f, 1.0f};
    Vector3 u, v;
    {
        Vector3 ref = std::fabs(d.y) < 0.9f ? Vector3{0, 1, 0} : Vector3{1, 0, 0};
        u = Vector3Normalize(Vector3CrossProduct(d, ref));
        v = Vector3CrossProduct(d, u);
    }
    auto pt = [&](int ring, int k, float& a) {
        float t = ts[ring];
        float ang = kTwoPi * k / N;
        Vector3 radial = Vector3Add(Vector3Scale(u, std::cos(ang)), Vector3Scale(v, std::sin(ang)));
        Vector3 q = Vector3Add(Vector3Add(p, Vector3Scale(d, len * t)), Vector3Scale(radial, 0.1f + rad * t));
        // glow fades along the beam and towards its silhouette, so the cone reads as lit air, not a solid
        Vector3 toCam = Vector3Normalize(Vector3Subtract(cam.position, q));
        float facing = std::fabs(Vector3DotProduct(radial, toCam));
        a = strength * std::pow(1.0f - t, 1.6f) * std::pow(facing, 1.4f) * (t < 0.01f ? 0.4f : 1.0f);
        return q;
    };
    rlDrawRenderBatchActive();
    BeginBlendMode(BLEND_ADDITIVE);
    rlDisableDepthMask();
    rlDisableBackfaceCulling();
    rlSetTexture(rlGetTextureIdDefault());
    rlBegin(RL_TRIANGLES);
    for (int ring = 0; ring < 3; ++ring)
        for (int k = 0; k < N; ++k) {
            float a00, a01, a10, a11;
            Vector3 p00 = pt(ring, k, a00), p01 = pt(ring, k + 1, a01), p10 = pt(ring + 1, k, a10), p11 = pt(ring + 1, k + 1, a11);
            auto vert = [&](Vector3 q, float a) {
                rlColor4ub(tint.r, tint.g, tint.b, (unsigned char)Clampf(a * 255.0f, 0, 255));
                rlVertex3f(q.x, q.y, q.z);
            };
            vert(p00, a00); vert(p10, a10); vert(p11, a11);
            vert(p00, a00); vert(p11, a11); vert(p01, a01);
        }
    rlEnd();
    rlSetTexture(0);
    rlDrawRenderBatchActive();
    EndBlendMode();
    rlEnableBackfaceCulling();
    rlEnableDepthMask();
}

void Renderer::DrawBolt(const std::vector<Vector3>& pts, float width, float intensity) {
    if (pts.size() < 2 || intensity <= 0.01f) return;
    rlDrawRenderBatchActive();
    BeginBlendMode(BLEND_ADDITIVE);
    rlDisableDepthMask();
    rlDisableBackfaceCulling();
    rlSetTexture(rlGetTextureIdDefault());
    for (int pass = 0; pass < 2; ++pass) {
        // wide faint glow, then the bright core
        float w = pass == 0 ? width * 6.0f : width;
        unsigned char a = (unsigned char)Clampf((pass == 0 ? 70.0f : 255.0f) * intensity, 0, 255);
        rlBegin(RL_QUADS);
        for (size_t i = 0; i + 1 < pts.size(); ++i) {
            Vector3 a0 = pts[i], a1 = pts[i + 1];
            Vector3 seg = Vector3Normalize(Vector3Subtract(a1, a0));
            Vector3 toCam = Vector3Normalize(Vector3Subtract(cam.position, a0));
            Vector3 side = Vector3Scale(Vector3Normalize(Vector3CrossProduct(seg, toCam)), w * 0.5f);
            rlColor4ub(pass == 0 ? 150 : 235, pass == 0 ? 160 : 240, 255, a);
            rlVertex3f(a0.x - side.x, a0.y - side.y, a0.z - side.z);
            rlVertex3f(a1.x - side.x, a1.y - side.y, a1.z - side.z);
            rlVertex3f(a1.x + side.x, a1.y + side.y, a1.z + side.z);
            rlVertex3f(a0.x + side.x, a0.y + side.y, a0.z + side.z);
        }
        rlEnd();
    }
    rlSetTexture(0);
    rlDrawRenderBatchActive();
    EndBlendMode();
    rlEnableBackfaceCulling();
    rlEnableDepthMask();
}

void Renderer::SetHeadlights(Vector3 pos, Vector3 dir, float on) {
    SetShaderValue(lit, locHeadPos, &pos, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locHeadDir, &dir, SHADER_UNIFORM_VEC3);
    SetShaderValue(lit, locHeadOn, &on, SHADER_UNIFORM_FLOAT);
}

void Renderer::DrawWeather(float time) {
    if (rain <= 0.0f && snowfall <= 0.0f) return;
    const bool isRain = rain > 0.0f;
    const float box = isRain ? 26.0f : 34.0f, boxY = 18.0f;
#if defined(DUSTLINE_LIGHT)
    const int count = (int)((isRain ? 1400 : 2200) * std::max(rain, snowfall));
#else
    const int count = (int)((isRain ? 2600 : 4200) * std::max(rain, snowfall));
#endif
    Vector3 c = cam.position;
    Vector3 fwd = Vector3Normalize(Vector3Subtract(cam.target, cam.position));
    Vector3 right = Vector3Normalize(Vector3CrossProduct(fwd, {0, 1, 0}));
    Vector3 up = Vector3CrossProduct(right, fwd);
    auto wrap = [](float v, float lo, float size) {
        float t = std::fmod(v - lo, size);
        if (t < 0) t += size;
        return lo + t;
    };
    rlDisableDepthMask();
    rlDisableBackfaceCulling();
    rlSetTexture(rlGetTextureIdDefault());
    Vector3 lc = Vector3Add(ambient, Vector3Scale(sunLight, 0.5f));
    unsigned char lr = (unsigned char)Clampf(lc.x * 255 + 50, 0, 255), lg = (unsigned char)Clampf(lc.y * 255 + 50, 0, 255),
                  lb = (unsigned char)Clampf(lc.z * 255 + 60, 0, 255);
    rlBegin(isRain ? RL_LINES : RL_QUADS);
    for (int i = 0; i < count; ++i) {
        float hx = HashF(i, 1, 91u), hy = HashF(i, 2, 91u), hz = HashF(i, 3, 91u), hs = HashF(i, 4, 91u);
        Vector3 p;
        if (isRain) {
            float fall = 16.0f + hs * 6.0f;
            p = {hx * box + time * 2.0f, hy * boxY - time * fall, hz * box + time * 1.2f};
        } else {
            float fall = 1.1f + hs * 0.8f;
            p = {hx * box + std::sin(time * 0.7f + hs * 6.0f) * 0.8f + time * 0.6f, hy * boxY - time * fall,
                 hz * box + std::cos(time * 0.5f + hs * 5.0f) * 0.8f};
        }
        p.x = wrap(p.x, c.x - box * 0.5f, box);
        p.y = wrap(p.y, c.y - boxY * 0.45f, boxY);
        p.z = wrap(p.z, c.z - box * 0.5f, box);
        float dist = Vector3Distance(p, c);
        float fade = Sat(1.0f - dist / (box * 0.55f));
        if (fade <= 0.02f) continue;
        if (i % 400 == 399) {  // stay inside the GLES batch limit
            rlEnd();
            rlDrawRenderBatchActive();
            rlBegin(isRain ? RL_LINES : RL_QUADS);
        }
        if (isRain) {
            rlColor4ub(lr, lg, lb, (unsigned char)(110 * fade));
            rlVertex3f(p.x, p.y, p.z);
            rlColor4ub(lr, lg, lb, 0);
            rlVertex3f(p.x - 0.07f, p.y + 0.75f, p.z - 0.045f);
        } else {
            float sz = 0.035f + hs * 0.045f;
            Vector3 r = Vector3Scale(right, sz), u = Vector3Scale(up, sz);
            rlColor4ub(250, 252, 255, (unsigned char)(230 * fade));
            Vector3 a = Vector3Subtract(Vector3Subtract(p, r), u), b = Vector3Subtract(Vector3Add(p, r), u),
                    cc = Vector3Add(Vector3Add(p, r), u), d = Vector3Add(Vector3Subtract(p, r), u);
            rlVertex3f(a.x, a.y, a.z);
            rlVertex3f(b.x, b.y, b.z);
            rlVertex3f(cc.x, cc.y, cc.z);
            rlVertex3f(d.x, d.y, d.z);
        }
    }
    rlEnd();
    rlSetTexture(0);
    rlDrawRenderBatchActive();
    rlEnableBackfaceCulling();
    rlEnableDepthMask();
}

void Renderer::DrawBlobShadow(const World& w, Matrix xf, float alpha) {
    Vector3 c{xf.m12, xf.m13, xf.m14};
    Vector3 fwd = FlatNorm(Vector3{xf.m8, xf.m9, xf.m10});
    Vector3 side{fwd.z, 0, -fwd.x};
    float ground = w.Height(c.x, c.z);
    float a = alpha * Sat(1.0f - (c.y - ground - 0.6f) / 5.0f);
    if (a <= 0.01f) return;
    const int N = 14;
    const float rx = 1.15f, rz = 2.45f;
    unsigned char ca = (unsigned char)(175 * a);
    auto at = [&](float u, float v) {
        Vector3 p = Vector3Add(c, Vector3Add(Vector3Scale(side, u), Vector3Scale(fwd, v)));
        p.y = w.Height(p.x, p.z) + 0.07f;
        return p;
    };
    Vector3 mid = at(0, 0);
    rlDisableBackfaceCulling();
    rlDisableDepthMask();
    rlSetTexture(rlGetTextureIdDefault());
    rlBegin(RL_TRIANGLES);
    for (int i = 0; i < N; ++i) {
        float a0 = kTwoPi * i / N, a1 = kTwoPi * (i + 1) / N;
        Vector3 p0 = at(std::cos(a0) * rx, std::sin(a0) * rz), p1 = at(std::cos(a1) * rx, std::sin(a1) * rz);
        rlColor4ub(0, 0, 0, ca);
        rlVertex3f(mid.x, mid.y, mid.z);
        rlColor4ub(0, 0, 0, (unsigned char)(ca / 4));
        rlVertex3f(p1.x, p1.y, p1.z);
        rlVertex3f(p0.x, p0.y, p0.z);
    }
    rlEnd();
    rlSetTexture(0);
    rlDrawRenderBatchActive();
    rlEnableDepthMask();
    rlEnableBackfaceCulling();
}

}  // namespace rally
