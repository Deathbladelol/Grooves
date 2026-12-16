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

    bool InShadowPass() const { return shadowPass; }
    const Camera3D& Cam() const { return cam; }
    Texture2D SmokeTexture() const { return smokeTex; }
    Color FogColor() const { return fog; }
    Vector3 SunLight() const { return sunLight; }
    Vector3 Ambient() const { return ambient; }

    bool shadowsEnabled = true;
    float renderScale = 1.0f;  // fraction of the window resolution used for the 3D scene
    int shadowRes = 2048;      // set before Init()

private:
    void SetKindUniforms(MatKind k);

    Shader lit{}, depth{}, sky{}, post{};
    Material litMat{}, depthMat{}, skyMat{};
    Mesh skyMesh{};
    Texture2D detailTex{}, roadTex{}, whiteTex{}, smokeTex{};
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
        locShadowTexel = -1, locShadowOn = -1;
    int locSkyZenith = -1, locSkyHorizon = -1, locSkyFog = -1, locSkySun = -1, locSkySunColor = -1, locSkyCloud = -1,
        locSkyTime = -1;
    int locPostRes = -1, locPostBlur = -1, locPostFlash = -1, locPostTime = -1, locPostDesat = -1;
};

}  // namespace rally
