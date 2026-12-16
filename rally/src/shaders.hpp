// Dustline Rally - GLSL 330 shaders.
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
out vec3 fragPosition;
out vec2 fragTexCoord;
out vec4 fragColor;
out vec3 fragNormal;
void main() {
    fragPosition = vec3(matModel * vec4(vertexPosition, 1.0));
    fragTexCoord = vertexTexCoord;
    fragColor = vertexColor;
    fragNormal = normalize(vec3(matNormal * vec4(vertexNormal, 0.0)));
    gl_Position = mvp * vec4(vertexPosition, 1.0);
}
)";

inline const char* kLitFS = R"(in vec3 fragPosition;
in vec2 fragTexCoord;
in vec4 fragColor;
in vec3 fragNormal;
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
out vec4 finalColor;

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
    if (uvMode > 0.5) {
        float d = texture(texture0, fragPosition.xz * 0.21).r;
        float m = texture(texture0, fragPosition.xz * 0.017 + vec2(0.37, 0.11)).r;
        base *= (0.6 + d * 0.8) * (0.78 + m * 0.44);
    } else {
        vec4 t = texture(texture0, fragTexCoord);
        base *= t.rgb;
        alpha *= t.a;
    }
    vec3 n = normalize(fragNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(viewPos - fragPosition);
    float ndl = max(dot(n, sunDir), 0.0);
    float sh = ShadowFactor(n, ndl);
    vec3 amb = mix(groundAmbient, skyAmbient, n.y * 0.5 + 0.5);
    vec3 col = base * (amb + sunColor * ndl * sh);
    if (specular > 0.0) {
        vec3 h = normalize(sunDir + v);
        float sp = pow(max(dot(n, h), 0.0), 8.0 + specular * 90.0);
        col += sunColor * sp * specular * sh;
        float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
        col += mix(groundAmbient, skyAmbient * 1.4, clamp(reflect(-v, n).y * 0.5 + 0.5, 0.0, 1.0)) * fres * specular * 0.6;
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
        col = mix(col, cloudCol, cov * smoothstep(0.0, 0.18, h) * 0.9);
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
out vec4 finalColor;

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
    vec2 px = 1.0 / resolution;
    vec3 col = Fxaa(uv, px);
    // speed blur towards the edges
    vec2 dc = uv - vec2(0.5, 0.45);
    float r = length(dc);
    float amt = speedBlur * smoothstep(0.15, 0.7, r);
    if (amt > 0.001) {
        vec3 acc = col;
        for (int i = 1; i <= 6; ++i) acc += texture(texture0, uv - dc * amt * 0.06 * float(i)).rgb;
        col = acc / 7.0;
    }
    // grading
    col = col * 1.08;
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
