// Dustline Rally - shaders (GLSL 330 / GLSL ES 300 bodies; the #version line is added by Build).
#pragma once

#include <string>

namespace rally::shaders {

inline const char* kLitVS = R"(in vec3 vertexPosition;
in vec2 vertexTexCoord;
in vec3 vertexNormal;
in vec4 vertexColor;
uniform mat4 mvp;
uniform mat4 matModel;
uniform mat4 matNormal;
uniform float retro;      // 1 = 32-bit console style: snapped vertices, affine textures, Gouraud light
uniform vec2 snapRes;     // vertex snapping grid (scene resolution)
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform vec3 skyAmbient;
uniform vec3 groundAmbient;
uniform float fogDensity;
uniform vec3 viewPos;
uniform float emissive;
uniform vec3 headPos;
uniform vec3 headDir;
uniform float headOn;
out vec3 fragPosition;
out vec2 fragTexCoord;
out vec4 fragColor;
out vec3 fragNormal;
out vec4 fragAffine;      // (uv, world xz) * w  -> divided per pixel = screen-space affine mapping
out float fragW;
out vec3 vertLight;
out float vertFog;
void main() {
    fragPosition = vec3(matModel * vec4(vertexPosition, 1.0));
    fragTexCoord = vertexTexCoord;
    fragColor = vertexColor;
    fragNormal = normalize(vec3(matNormal * vec4(vertexNormal, 0.0)));
    vec4 clip = mvp * vec4(vertexPosition, 1.0);
    vertLight = vec3(1.0);
    vertFog = 0.0;
    if (retro > 0.5) {
        if (clip.w > 0.05) {
            vec2 half_ = snapRes * 0.5;
            vec2 ndc = clip.xy / clip.w;
            ndc = floor(ndc * half_ + 0.5) / half_;
            clip.xy = ndc * clip.w;
        }
        // per-vertex lighting; flip the normal on faces seen from behind (foliage cards)
        vec3 n = fragNormal;
        if (dot(n, viewPos - fragPosition) < 0.0) n = -n;
        float ndl = max(dot(n, sunDir), 0.0);
        vec3 amb = mix(groundAmbient, skyAmbient, n.y * 0.5 + 0.5);
        vertLight = amb * 1.12 + sunColor * ndl * 0.95;
        if (headOn > 0.0) {
            vec3 L = headPos - fragPosition;
            float d = length(L);
            L /= max(d, 0.001);
            float cone = smoothstep(0.80, 0.95, dot(-L, headDir)) + 0.25 * smoothstep(0.45, 0.8, dot(-L, headDir));
            vertLight += vec3(1.0, 0.94, 0.84) * headOn * cone * 3.4 / (1.0 + (d / 24.0) * (d / 24.0)) * max(dot(n, L), 0.15);
        }
        float dist = length(viewPos - fragPosition);
        vertFog = clamp(1.0 - exp(-pow(dist * fogDensity, 2.0)), 0.0, 1.0);
    }
    fragAffine = vec4(vertexTexCoord, fragPosition.xz) * clip.w;
    fragW = clip.w;
    gl_Position = clip;
}
)";

inline const char* kLitFS = R"(in vec3 fragPosition;
in vec2 fragTexCoord;
in vec4 fragColor;
in vec3 fragNormal;
in vec4 fragAffine;
in float fragW;
in vec3 vertLight;
in float vertFog;
uniform float retro;
uniform sampler2D texture0;
uniform vec4 colDiffuse;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform vec3 skyAmbient;
uniform vec3 groundAmbient;
uniform vec3 fogColor;
uniform float fogDensity;
uniform vec3 viewPos;
uniform float uvMode;
uniform float specular;
uniform float emissive;
uniform mat4 lightVP;
uniform sampler2D shadowMap;
uniform float shadowTexel;
uniform float shadowOn;
uniform vec3 headPos;
uniform vec3 headDir;
uniform float headOn;
uniform float wet;
out vec4 finalColor;

// twin headlight beams: a bright core and a wide dim spill, falling off with distance
vec3 Headlights(vec3 n) {
    vec3 L = headPos - fragPosition;
    float d = length(L);
    L /= max(d, 0.001);
    float c = dot(-L, headDir);
    float cone = smoothstep(0.82, 0.95, c) * 1.0 + smoothstep(0.42, 0.82, c) * 0.22;
    float ndl = max(dot(n, L), 0.0) * 0.85 + 0.15;
    float atten = 3.4 / (1.0 + (d / 24.0) * (d / 24.0));
    return vec3(1.0, 0.94, 0.84) * headOn * cone * ndl * atten * smoothstep(140.0, 60.0, d);
}

float ShadowTap(vec2 uv, float z) {
    return z > texture(shadowMap, uv).r ? 0.0 : 1.0;
}
// bilinear filtered depth comparison: removes the stair stepping of plain PCF
float ShadowBilinear(vec2 uv, float z) {
    vec2 st = uv / shadowTexel - 0.5;
    vec2 f = fract(st);
    vec2 b = (floor(st) + 0.5) * shadowTexel;
    float a = ShadowTap(b, z);
    float c = ShadowTap(b + vec2(shadowTexel, 0.0), z);
    float d = ShadowTap(b + vec2(0.0, shadowTexel), z);
    float e = ShadowTap(b + vec2(shadowTexel), z);
    return mix(mix(a, c, f.x), mix(d, e, f.x), f.y);
}

float ShadowFactor(vec3 n, float ndl) {
    if (shadowOn < 0.5) return 1.0;
    vec4 lp = lightVP * vec4(fragPosition, 1.0);
    vec3 c = lp.xyz / lp.w * 0.5 + 0.5;
    if (c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || c.z >= 1.0) return 1.0;
    float bias = max(0.0012 * (1.0 - ndl), 0.00025);
    float z = c.z - bias;
    float s = 0.0;
    for (int x = 0; x < 2; ++x)
        for (int y = 0; y < 2; ++y)
            s += ShadowBilinear(c.xy + (vec2(x, y) - 0.5) * shadowTexel * 1.5, z);
    s *= 0.25;
    vec2 e = abs(c.xy - 0.5) * 2.0;
    float fade = smoothstep(0.8, 1.0, max(e.x, e.y));
    return mix(s, 1.0, fade);
}

void main() {
    vec3 base = fragColor.rgb * colDiffuse.rgb;
    float alpha = fragColor.a * colDiffuse.a;
    bool ps = retro > 0.5;
    vec4 aff = fragAffine / fragW;
    vec2 uv = ps ? aff.xy : fragTexCoord;
    vec2 wxz = ps ? aff.zw : fragPosition.xz;
    float texA = 1.0;
    if (uvMode > 0.5) {
        float d = texture(texture0, wxz * (ps ? 0.11 : 0.21)).r;
        float m = texture(texture0, wxz * 0.017 + vec2(0.37, 0.11)).r;
        base *= (0.6 + d * 0.8) * (0.78 + m * 0.44);
    } else {
        vec4 t = texture(texture0, uv);
        base *= t.rgb;
        alpha *= t.a;
        texA = t.a;
    }
    if (ps) {
        if (texA < 0.5) discard;  // hard cut-out edges instead of smooth texture alpha
        vec3 c = mix(base * vertLight, base * 1.8, emissive);
        if (specular > 0.5) c += sunColor * 0.18 * pow(max(dot(normalize(fragNormal), normalize(sunDir + normalize(viewPos - fragPosition))), 0.0), 12.0);
        finalColor = vec4(mix(c, fogColor, vertFog), fragColor.a * colDiffuse.a);
        return;
    }
    vec3 n = normalize(fragNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(viewPos - fragPosition);
    float ndl = max(dot(n, sunDir), 0.0);
    float sh = ShadowFactor(n, ndl);
    vec3 amb = mix(groundAmbient, skyAmbient, n.y * 0.5 + 0.5);
    vec3 col = base * (amb + sunColor * ndl * sh);
    if (headOn > 0.0) col += base * Headlights(n);
    if (specular > 0.0) {
        vec3 h = normalize(sunDir + v);
        float sp = pow(max(dot(n, h), 0.0), 8.0 + specular * 90.0);
        col += sunColor * sp * specular * sh;
        float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
        col += mix(groundAmbient, skyAmbient * 1.4, clamp(reflect(-v, n).y * 0.5 + 0.5, 0.0, 1.0)) * fres * specular * 0.6;
    }
    if (wet > 0.0 && n.y > 0.7) {
        float fres = pow(1.0 - max(dot(n, v), 0.0), 5.0);
        col = col * (1.0 - 0.25 * wet) + mix(groundAmbient, skyAmbient * 1.3, 0.7) * fres * wet * 0.9;
        if (headOn > 0.0) {
            vec3 L = normalize(headPos - fragPosition);
            vec3 h = normalize(L + v);
            col += Headlights(n) * pow(max(dot(n, h), 0.0), 40.0) * 0.5 * wet;
        }
    }
    col = mix(col, base * 1.8, emissive);
    float dist = length(viewPos - fragPosition);
    float f = 1.0 - exp(-pow(dist * fogDensity, 2.0));
    float heightFade = exp(-max(fragPosition.y - viewPos.y + 30.0, 0.0) * 0.004);
    f *= mix(0.65, 1.0, heightFade);
    col = mix(col, fogColor, clamp(f, 0.0, 1.0));
    finalColor = vec4(col, alpha);
}
)";

inline const char* kDepthVS = R"(in vec3 vertexPosition;
uniform mat4 mvp;
void main() { gl_Position = mvp * vec4(vertexPosition, 1.0); }
)";

inline const char* kDepthFS = R"(out vec4 finalColor;
void main() { finalColor = vec4(1.0); }
)";

inline const char* kSkyVS = R"(in vec3 vertexPosition;
uniform mat4 mvp;
out vec3 dir;
void main() {
    dir = vertexPosition;
    gl_Position = mvp * vec4(vertexPosition, 1.0);
}
)";

inline const char* kSkyFS = R"(in vec3 dir;
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 fogColor;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform float cloudCover;
uniform float time;
out vec4 finalColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; ++i) { s += a * noise(p); p *= 2.03; a *= 0.5; }
    return s;
}
void main() {
    vec3 d = normalize(dir);
    float h = d.y;
    vec3 col = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.55));
    float sd = max(dot(d, sunDir), 0.0);
    col += sunColor * (pow(sd, 6.0) * 0.25 + pow(sd, 64.0) * 0.5);
    col = mix(col, vec3(1.0, 0.98, 0.92) * 1.6, smoothstep(0.9993, 0.9997, sd));
    if (h > 0.0) {
        vec2 uv = d.xz / (h + 0.12) * 1.6 + vec2(time * 0.004, time * 0.0015);
        float c = fbm(uv);
        float cov = smoothstep(1.0 - cloudCover * 0.75 - 0.1, 1.0 - cloudCover * 0.75 + 0.25, c);
        vec3 cloudCol = mix(vec3(0.82, 0.84, 0.88), vec3(1.0), clamp(fbm(uv + sunDir.xz * 0.08) - c + 0.6, 0.0, 1.0));
        cloudCol += sunColor * pow(sd, 8.0) * 0.4;
        cloudCol *= clamp(dot(horizon, vec3(0.333)) * 1.4, 0.06, 1.0);
        col = mix(col, cloudCol, cov * smoothstep(0.0, 0.18, h) * 0.9);
    }
    // stars on dark skies
    float dark = 1.0 - clamp(dot(zenith, vec3(0.333)) * 6.0, 0.0, 1.0);
    if (dark > 0.0 && h > 0.05) {
        vec3 sc = floor(d * 380.0);
        float st = hash(sc.xy + sc.z * 17.0);
        col += vec3(0.9, 0.92, 1.0) * smoothstep(0.9965, 1.0, st) * dark * smoothstep(0.05, 0.3, h);
    }
    col = mix(col, fogColor, 1.0 - smoothstep(-0.02, 0.12, h));
    finalColor = vec4(col, 1.0);
}
)";

inline const char* kPostFS = R"(in vec2 fragTexCoord;
in vec4 fragColor;
uniform sampler2D texture0;
uniform vec2 resolution;
uniform float speedBlur;
uniform float flash;
uniform float time;
uniform float desaturate;
uniform float retro;
uniform vec3 sunUV;      // xy = sun position in uv space, z = 1 when the sun is in front of the camera
uniform vec3 sunTint;
uniform float glare;     // per-theme glare strength
out vec4 finalColor;

const float kBayer[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);

// 15-bit colour (5 bits per channel) with a 4x4 ordered dither, at the scene's own pixel grid
vec3 Retro(vec2 uv) {
    vec2 pix = floor(uv * resolution);
    vec3 col = texture(texture0, (pix + 0.5) / resolution).rgb;
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(l), col, 1.18 - desaturate);
    col = clamp((col - 0.5) * 1.06 + 0.52, 0.0, 1.0);
    col = mix(col, vec3(0.75, 0.05, 0.02), flash * 0.35);
    int ix = int(mod(pix.x, 4.0)), iy = int(mod(pix.y, 4.0));
    float b = kBayer[iy * 4 + ix] / 16.0 - 0.47;
    col = floor(col * 31.0 + b + 0.5) / 31.0;
    return col;
}

vec3 Fxaa(vec2 uv, vec2 px) {
    vec3 rgbNW = texture(texture0, uv + vec2(-1.0, -1.0) * px).rgb;
    vec3 rgbNE = texture(texture0, uv + vec2(1.0, -1.0) * px).rgb;
    vec3 rgbSW = texture(texture0, uv + vec2(-1.0, 1.0) * px).rgb;
    vec3 rgbSE = texture(texture0, uv + vec2(1.0, 1.0) * px).rgb;
    vec3 rgbM = texture(texture0, uv).rgb;
    vec3 luma = vec3(0.299, 0.587, 0.114);
    float lNW = dot(rgbNW, luma), lNE = dot(rgbNE, luma), lSW = dot(rgbSW, luma), lSE = dot(rgbSE, luma), lM = dot(rgbM, luma);
    float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
    float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
    vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
    float reduce = max((lNW + lNE + lSW + lSE) * (0.25 / 8.0), 1.0 / 128.0);
    float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
    dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * px;
    vec3 a = 0.5 * (texture(texture0, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(texture0, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
    vec3 b = a * 0.5 + 0.25 * (texture(texture0, uv - dir * 0.5).rgb + texture(texture0, uv + dir * 0.5).rgb);
    float lB = dot(b, luma);
    return (lB < lMin || lB > lMax) ? a : b;
}

void main() {
    vec2 uv = fragTexCoord;
    if (retro > 0.5) { finalColor = vec4(Retro(uv), 1.0); return; }
    vec2 px = 1.0 / resolution;
    vec3 col = Fxaa(uv, px);
    // speed blur: radial streaks that grow towards the screen edges
    vec2 dc = uv - vec2(0.5, 0.42);
    float r = length(dc);
    float amt = speedBlur * smoothstep(0.08, 0.65, r);
    if (amt > 0.001) {
        vec3 acc = col;
        float jit = fract(sin(dot(uv * resolution, vec2(12.9898, 78.233))) * 43758.5453);
        for (int i = 1; i <= 8; ++i) acc += texture(texture0, uv - dc * amt * 0.075 * (float(i) + jit)).rgb;
        col = acc / 9.0;
    }
    // soft bloom from bright areas (sky, sun lit snow, lamps)
    {
        vec3 b = vec3(0.0);
        for (int i = 0; i < 8; ++i) {
            float a = float(i) * 0.785398;
            vec2 o = vec2(cos(a), sin(a)) * px * 9.0;
            vec3 t1 = texture(texture0, uv + o).rgb;
            vec3 t2 = texture(texture0, uv + o * 2.6).rgb;
            b += max(t1 - 0.78, 0.0) + max(t2 - 0.78, 0.0) * 0.6;
        }
        col += b * 0.11;
    }
    // sun glare: visibility measured from how bright the image is around the sun (trees and hills block it)
    if (sunUV.z > 0.5 && glare > 0.0) {
        float vis = 0.0;
        for (int i = 0; i < 9; ++i) {
            vec2 o = vec2(float(i % 3) - 1.0, float(i / 3) - 1.0) * 0.012;
            vec2 q = sunUV.xy + o;
            if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0)
                vis += smoothstep(0.80, 0.97, dot(texture(texture0, q).rgb, vec3(0.333)));
        }
        vis /= 9.0;
        float edge = smoothstep(-0.25, 0.05, min(min(sunUV.x, 1.0 - sunUV.x), min(sunUV.y, 1.0 - sunUV.y)));
        vis *= edge * glare;
        vec2 asp = vec2(resolution.x / resolution.y, 1.0);
        vec2 dv = (uv - sunUV.xy) * asp;
        float d = length(dv);
        vec3 g = sunTint * (exp(-d * 9.0) * 0.9 + exp(-d * 2.6) * 0.32);
        g += sunTint * exp(-abs(dv.y) * 90.0) * exp(-abs(dv.x) * 2.2) * 0.22;   // horizontal streak
        // ghosts along the line through the screen centre
        vec2 axis = (vec2(0.5) - sunUV.xy);
        for (int k = 1; k <= 3; ++k) {
            vec2 gp = sunUV.xy + axis * (0.55 * float(k));
            float gd = length((uv - gp) * asp);
            float gr = 0.025 + 0.03 * float(k);
            g += mix(vec3(1.0, 0.6, 0.3), vec3(0.4, 0.7, 1.0), float(k) / 3.0) * smoothstep(gr, gr * 0.6, gd) * 0.05;
        }
        col += g * vis;
        col = mix(col, col * 0.85 + sunTint * 0.18, vis * 0.35);   // veiling haze when looking into the sun
    }
    // grading: filmic curve, warm highlights and slightly cool shadows
    col = col * 1.08;
    float lum0 = dot(col, vec3(0.299, 0.587, 0.114));
    col *= mix(vec3(0.96, 0.99, 1.05), vec3(1.05, 1.0, 0.93), smoothstep(0.15, 0.8, lum0));
    col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(l), col, 1.12 - desaturate);
    col = mix(col, col * vec3(1.03, 1.0, 0.96), 0.5);
    // vignette
    float vig = smoothstep(0.95, 0.35, length((uv - 0.5) * vec2(1.25, 1.0)));
    col *= mix(0.72, 1.0, vig);
    col = mix(col, vec3(0.7, 0.05, 0.02), flash * (1.0 - vig) * 0.7);
    // grain
    float g = fract(sin(dot(uv * resolution + time * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
    col += (g - 0.5) * 0.018;
    finalColor = vec4(col, 1.0);
}
)";

// Prepends the right #version line: GLSL 330 on desktop GL, GLSL ES 300 on OpenGL ES 3 (Android).
inline std::string Build(const char* body, bool gles, bool fragment) {
    std::string h = gles ? "#version 300 es\nprecision highp float;\n" : "#version 330\n";
    if (gles && fragment) h += "precision highp sampler2D;\n";
    return h + body;
}

}  // namespace rally::shaders
