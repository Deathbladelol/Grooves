// Dustline Rally - rendering: lighting, shadow mapping, sky, post processing.
#pragma once

#include "common.hpp"
#include "world.hpp"

namespace rally {

enum class MatKind { Terrain, Road, Prop, Paint, Glass, Glow, Rubber };

class Renderer {
public:
    bool Init();
    void Unload();
    void ApplyTheme(const Theme& t);
    void EnsureTarget(int w, int h);

    void BeginShadowPass(Vector3 focus);
    void EndShadowPass();
    void BeginScenePass(const Camera3D& cam, float time);
    void EndScenePass();
    void Present(float speedBlur, float flash, float desaturate, float time);

    void Draw(const Mesh& m, MatKind kind, Matrix xf, Color tint = WHITE);
    void DrawWorld(const World& w, Vector3 focus);
    void SetHeadlights(Vector3 pos, Vector3 dir, float on);
    // car body state for the next draws (dents, mud); call with on=false afterwards
    void SetCarSurface(bool on, float dirt = 0.0f, Color dirtCol = BLANK, const float* damage4 = nullptr);
    void SetSway(float t);  // foliage wind animation, 0 = off
    void SetMist(float amount, float floorY);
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
    float renderScale = 1.0f;  // fraction of the window resolution used for the 3D scene
    int shadowRes = 2048;      // set before Init()
    bool retro = false;        // 32-bit console look: 240 lines, snapped vertices, affine textures, 15-bit dither
    static constexpr int kRetroLines = 240;
    bool UseShadowMap() const { return shadowsEnabled && !retro; }

private:
    void SetKindUniforms(MatKind k);

    Shader lit{}, depth{}, sky{}, post{};
    Material litMat{}, depthMat{}, skyMat{};
    Mesh skyMesh{};
    Texture2D detailTex{}, roadTex{}, whiteTex{}, smokeTex{};
    Texture2D detailRetro{}, roadRetro{};
    bool targetRetro = false;
    float FogDensity() const { return retro ? fogDensity * 1.4f : fogDensity; }
    RenderTexture2D scene{};
    RenderTexture2D shadow{};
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
