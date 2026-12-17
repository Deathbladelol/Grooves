// Dustline Rally - rendering: lighting, shadow mapping, sky, post processing.
#pragma once

#include "common.hpp"
#include "world.hpp"
#include <string>
#include <vector>

namespace rally {

enum class MatKind { Terrain, Road, Prop, Paint, Glass, Glow, Rubber, Decal, Foliage };

// per-frame post processing extras (reset by the game every frame)
struct PostParams {
    float motionBlur = 0;            // camera motion blur (shutter fraction)
    Vector3 trackPos{};              // the followed car stays sharp
    float trackRadius = 0;
    Vector3 trackDelta{};
    float dofFocus = 10, dofAperture = 0, dofMaxPx = 9;
    float haze = 0;                  // desert heat shimmer
    Vector4 exhaust{0, 0, 0, 0};     // exhaust shimmer (uv x, uv y, radius, strength)
    float lensDirt = 0;
    float exposure = 1;
    int filter = 0;
    float autoExposure = 1;          // 0 = fixed exposure (photo mode), 1 = eye adaptation

};

class Renderer {
public:
    bool Init();
    void Unload();
    void ApplyTheme(const Theme& t);
    void EnsureTarget(int w, int h);

    void BeginShadowPass(Vector3 focus, int cascade = 0);
    // far cascade: a second, coarse shadow map over ~1 km so distant hills and forests are shadowed too
    bool WantFarShadows() const { return farShadows && UseShadowMap() && shadowFar.id != 0 && (frameIdx & 1u) == 0; }
    void EndShadowPass();
    void BeginScenePass(const Camera3D& cam, float time);
    void EndScenePass();
    void Present(float speedBlur, float flash, float desaturate, float time);

    void Draw(const Mesh& m, MatKind kind, Matrix xf, Color tint = WHITE);
    void DrawWorld(const World& w, Vector3 focus);
    void SetHeadlights(Vector3 pos, Vector3 dir, float on);
    // car body state for the next draws (dents, mud); call with on=false afterwards
    void SetCarSurface(bool on, float dirt = 0.0f, Color dirtCol = BLANK, const float* damage4 = nullptr);
    void SetSway(float t);
    // world props get procedural weathering; cars and their interiors switch it off while they draw
    void SetPropDetail(bool on) { if (on != propDetailOn) { propDetailOn = on; kindValid = false; } }  // foliage wind animation, 0 = off
    // photographed materials (brick, plaster, concrete, rock) on the next prop draws: world geometry only, never people
    void SetPhotoProps(bool on) { if (on != photoPropsOn) { photoPropsOn = on; kindValid = false; } }
    bool PhotosLoaded() const { return photoOk; }
    void SetMist(float amount, float floorY);
    void SetBolt(float flash);  // lightning lights up the land and sky
    // up to four other cars' headlights lighting the road (on = 0 to switch one off)
    void SetRivalLights(const Vector3* pos, const Vector3* dir, const float* on, int n);
    void SetDecalAtlas(Texture2D t) { decalTex = t; }
    void DumpScene(const char* path) const {
        if (scene.texture.format == PIXELFORMAT_UNCOMPRESSED_R8G8B8A8) {
            Image im = LoadImageFromTexture(scene.texture);
            ImageFlipVertical(&im);
            ExportImage(im, path);
            UnloadImage(im);
        }
        if (aoRT.id) {
            Image im = LoadImageFromTexture(aoRT.texture);
            ImageFlipVertical(&im);
            ExportImage(im, (std::string(path) + "_ao.png").c_str());
            UnloadImage(im);
        }
    }
    // visible headlight beam: an additive cone of lit haze/rain/dust (call inside the scene pass)
    void DrawBeam(Vector3 pos, Vector3 dir, float length, float radius, float strength, Color tint = Color{255, 240, 214, 255});
    // a lightning bolt: camera-facing glowing strip through the points
    void DrawBolt(const std::vector<Vector3>& pts, float width, float intensity);
    PostParams pp;
    // lens: raindrops on the lens/windscreen (0..1), wiper blade (cockpit)
    void SetLens(float rainDrops, bool wiper) { lensRain = rainDrops; wiperOn = wiper; }
    // rain streaks / falling snow in a box that travels with the camera (call inside the scene pass)
    void DrawWeather(float time);
    bool Headlights() const { return headlights; }
    // soft dark ellipse under a car (used instead of shadow maps in the retro style)
    void DrawBlobShadow(const World& w, Matrix carXf, float alpha = 1.0f);

    bool InShadowPass() const { return shadowPass; }
    const Camera3D& Cam() const { return cam; }
    Texture2D SmokeTexture() const { return smokeTex; }
    Color FogColor() const { return fog; }
    Vector3 SunLight() const { return sunLight; }
    Vector3 Ambient() const { return ambient; }

    bool shadowsEnabled = true;
    int roadStyle = 0;         // from the theme: 0 gravel, 1 street, 2 circuit, 3 drift park
    float renderScale = 1.0f;  // fraction of the window resolution used for the 3D scene
    int shadowRes = 2048;      // set before Init()
    bool ambientOcclusion = true;
    bool temporalAA = true;
#if defined(DUSTLINE_LIGHT)
    bool farShadows = false;
#else
    bool farShadows = true;
#endif    // jittered frames resolved over time (modern style only)
    float bloomStrength = 1.0f;  // screen-space AO (modern style only)
    bool retro = false;        // 32-bit console look: 240 lines, snapped vertices, affine textures, 15-bit dither
    static constexpr int kRetroLines = 240;
    bool UseShadowMap() const { return shadowsEnabled && !retro; }
    bool TaaActive() const { return temporalAA && !retro && histRT[0].id != 0; }
    float DebugAdaptedLum() const;

private:
    void SetKindUniforms(MatKind k);

    Shader lit{}, depth{}, sky{}, post{}, bloomDown{}, bloomUp{}, aoShader{}, taaShader{}, lumShader{};
    // temporal anti-aliasing: two history targets used in turn, sub-pixel jitter of the projection
    RenderTexture2D histRT[2]{};
    int histCur = 0;
    bool histValid = false;
    unsigned frameIdx = 0;
    Vector2 jitter{0, 0};        // this frame's offset in NDC
    Matrix curVPJ = MatrixIdentity();  // the jittered view-projection the depth buffer was drawn with
    RenderTexture2D lumRT{};     // 1x1 adapted scene luminance (log encoded)
    float lastPresent = -1.0f;
    void RenderTaaAndExposure(float time);
    int locTaaCur = -1, locTaaHist = -1, locTaaDepth = -1, locTaaInvVP = -1, locTaaPrevVP = -1, locTaaCurVP = -1, locTaaOut = -1,
        locTaaTexel = -1, locTaaTrack = -1, locTaaTrackD = -1, locTaaReset = -1;
    int locLumSrc = -1, locLumRate = -1, locPostLum = -1, locPostAuto = -1, locPostTaa = -1, locAoScene = -1, locAoSun = -1,
        locLitFrame = -1, locShadowExt = -1, locPostSsr = -1, locPostCurVPJ = -1;
    // HDR scene (half float when the GPU can render to it), the bloom chain and the ambient occlusion target
    bool hdr = false;
    static constexpr int kMaxBloom = 6;
    RenderTexture2D bloomRT[kMaxBloom]{};
    int bloomLevels = 0;
    RenderTexture2D aoRT{};
    void FreePostTargets();
    void RenderBloomAndAo();
    int locBdSrc = -1, locBdTexel = -1, locBdOut = -1, locBdPre = -1, locBdThr = -1;
    int locBuSrc = -1, locBuTexel = -1, locBuOut = -1;
    int locAoDepth = -1, locAoInvVP = -1, locAoVP = -1, locAoCam = -1, locAoOut = -1, locAoTexel = -1, locAoSamples = -1;
    int locPostBloom = -1, locPostBloomOn = -1, locPostAo = -1, locPostAoTexel = -1, locPostAoOn = -1;
    Texture2D decalTex{};
    bool sceneDepth = false;
    Matrix curVP = MatrixIdentity(), prevVP = MatrixIdentity();
    Vector3 prevCamPos{}, prevCamFwd{0, 0, 1};
    bool camCut = true;
    int locWTime = -1, locCloudSh = -1, locBolt = -1, locRivPos = -1, locRivDir = -1, locDecal = -1;
    int locSkyPhys = -1, locSkyRidge = -1, locSkySnow = -1, locSkyMesa = -1, locSkyBolt = -1;
    int locPostDepth = -1, locPostDepthOn = -1, locPostInvVP = -1, locPostPrevVP = -1, locPostCamPos = -1, locPostMotion = -1,
        locPostTrack = -1, locPostTrackD = -1, locPostDof = -1, locPostHaze = -1, locPostExhaust = -1, locPostDirt = -1,
        locPostExposure = -1, locPostFilter = -1;
    Vector3 cloudShadow{0, 0, 0};
    Material litMat{}, depthMat{}, skyMat{};
    Mesh skyMesh{};
    Texture2D detailTex{}, roadTex{}, whiteTex{}, smokeTex{}, leafTex{};
    int locLeafMode = -1, locDepthLeaf = -1, locPropDetail = -1;
    float depthLeaf = -1.0f;
    bool propDetailOn = true;
    // CC0 photo-scanned surfaces (assets/tex): colour in rgb, height in alpha. Four are bound at once (slots 1-4),
    // picked per material kind and theme.
    enum Photo { PhGrass, PhSoil, PhRock, PhSnow, PhSand, PhGravel, PhAsphalt, PhConcrete, PhBrick, PhBark, PhPlaster, PhCount };
    Texture2D photo[PhCount]{};
    float photoTileM[PhCount]{};
    bool photoOk = false, photoPropsOn = false;
    int groundA = PhGrass, groundB = PhSoil, roadPhoto = PhGravel;
    Vector3 rockTone{0.4f, 0.4f, 0.4f};
    int locPhotoOn = -1, locPhotoTile = -1, locRockTone = -1;
    void LoadPhotos();
    void BindPhotos(MatKind k);
    Texture2D detailRetro{}, roadRetro{};
    bool targetRetro = false;
    float FogDensity() const { return retro ? fogDensity * 1.4f : fogDensity; }
    RenderTexture2D scene{};
    RenderTexture2D shadow{}, shadowFar{};
    Matrix lightVPFar = MatrixIdentity();
    int shadowCascade = 0;
    bool farValid = false;
    int locLightVPFar = -1, locShadowFarMap = -1, locShadowFarOn = -1, locShadowFarTexel = -1;
    float farExtent = 900.0f;
    float shadowExtent = 170.0f;
    Matrix lightVP = MatrixIdentity();
    Camera3D cam{};
    bool shadowPass = false;
    MatKind lastKind = MatKind::Rubber;
    bool kindValid = false;

    Vector3 sunDir{0, 1, 0}, sunLight{1, 1, 1}, ambient{0.4f, 0.4f, 0.4f};
    Color fog = GRAY;
    float fogDensity = 0.002f;

    int locSunDir = -1, locSunColor = -1, locSkyAmb = -1, locGroundAmb = -1, locFogColor = -1, locFogDensity = -1,
        locViewPos = -1, locUvMode = -1, locSpecular = -1, locEmissive = -1, locLightVP = -1, locShadowMap = -1,
        locShadowTexel = -1, locShadowOn = -1, locRetro = -1, locSnapRes = -1;
    int locSkyZenith = -1, locSkyHorizon = -1, locSkyFog = -1, locSkySun = -1, locSkySunColor = -1, locSkyCloud = -1,
        locSkyTime = -1;
    int locPostRes = -1, locPostBlur = -1, locPostFlash = -1, locPostTime = -1, locPostDesat = -1, locPostRetro = -1, locPostSun = -1,
        locPostSunTint = -1, locPostGlare = -1;
    float glare = 1.0f;
    float rain = 0.0f, snowfall = 0.0f, wetLevel = 0.0f;
    bool headlights = false;
    float swayClock = 0.0f;
    float lensRain = 0.0f, raysAmt = 0.0f;
    bool wiperOn = false;
    int locMist = -1, locPostLens = -1, locPostWiper = -1, locPostRays = -1;
    int locHeadPos = -1, locHeadDir = -1, locHeadOn = -1, locWet = -1;
    int locCarMode = -1, locCarDamage = -1, locCarDirt = -1, locDirtColor = -1, locSkyZen = -1, locSkyHor = -1, locSway = -1,
        locRutOn = -1;
};

}  // namespace rally
