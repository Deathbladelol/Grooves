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
uniform float carMode;    // 1 while drawing a car body: dents from carDamage, local position for dirt
uniform vec4 carDamage;   // front, rear, left (+x), right (-x), 0..1
uniform float swayTime;   // > 0 while drawing foliage that moves in the wind (vertex alpha < 1 marks swaying tips)
out vec3 fragLocal;
out vec3 fragPosition;
out vec2 fragTexCoord;
out vec4 fragColor;
out vec3 fragNormal;
out vec4 fragAffine;      // (uv, world xz) * w  -> divided per pixel = screen-space affine mapping
out float fragW;
out vec3 vertLight;
out float vertFog;
void main() {
    vec3 p = vertexPosition;
    fragColor = vertexColor;
    if (carMode > 0.5) {
        // crumple: the struck end is pushed in along a rippled pattern
        float crump = 0.6 * (sin(p.x * 7.1 + p.z * 3.3) * 0.5 + 0.5) + 0.4 * (sin(p.z * 9.7 - p.y * 5.3) * 0.5 + 0.5);
        float fr = carDamage.x * smoothstep(1.0, 2.2, p.z);
        float rr = carDamage.y * (1.0 - smoothstep(-2.2, -1.1, p.z));
        float lf = carDamage.z * smoothstep(0.45, 0.9, p.x);
        float rt = carDamage.w * smoothstep(0.45, 0.9, -p.x);
        p.z += (rr - fr) * (0.08 + 0.16 * crump);
        p.y -= (fr + rr) * 0.06 * crump * step(0.0, p.y);
        p.x += (rt - lf) * (0.04 + 0.11 * crump);
    }
    if (swayTime > 0.0 && vertexColor.a < 0.99) {
        // grass and fern tips bend with gusts; the amount is stored in the vertex alpha
        float w = (1.0 - vertexColor.a) * 4.0;
        vec3 wp = vec3(matModel * vec4(p, 1.0));
        float g = sin(swayTime * 1.7 + wp.x * 0.21 + wp.z * 0.13) * 0.6 + sin(swayTime * 3.1 + wp.z * 0.5) * 0.25;
        p.x += g * 0.12 * w;
        p.z += g * 0.06 * w;
        fragColor.a = 1.0;
    }
    fragLocal = p;
    fragPosition = vec3(matModel * vec4(p, 1.0));
    fragTexCoord = vertexTexCoord;
    fragNormal = normalize(vec3(matNormal * vec4(vertexNormal, 0.0)));
    vec4 clip = mvp * vec4(p, 1.0);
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

inline const char* kLitFS = R"(in vec3 fragLocal;
in vec3 fragPosition;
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
uniform float carMode;
uniform vec4 carDamage;
uniform float carDirt;     // 0..1 how much mud has built up
uniform vec3 dirtColor;    // mud, sand or snow
uniform vec3 skyZen;
uniform vec3 skyHor;
uniform float rutOn;       // road: darker packed wheel tracks
uniform vec2 mist;         // x = valley mist amount, y = height of the valley floor
uniform float wtime;       // world clock (cloud shadows, puddle ripples)
uniform vec3 cloudSh;      // x = cloud shadow strength, yz = drift per second
uniform float bolt;        // lightning flash 0..1
uniform vec4 rivPos[4];    // rivals' headlights: position
uniform vec4 rivDir[4];    // direction, w = on
uniform float decal;       // 1 = texture0 holds the decal atlas (car numbers, sponsor stickers)
uniform float propDetail;  // 1 = world props: procedural grime, grain and bump so boxes read as real materials
uniform float leafMode;    // 1 = foliage: texture0 holds the leaf / fir atlas, cards have coordinates offset by 2
uniform float frameN;      // frame counter: rotates the soft-shadow and dither patterns (resolved by the temporal AA)
uniform float shadowExt;   // metres covered by the shadow map
uniform mat4 lightVPFar;   // far cascade
uniform sampler2D shadowFarMap;
uniform float shadowFarOn;
uniform float shadowFarTexel;
uniform sampler2D photo0;  // photo-scanned surfaces (rgb colour, a height), chosen per material kind
uniform sampler2D photo1;
uniform sampler2D photo2;
uniform sampler2D photo3;
uniform vec4 photoTile;    // 1 / metres covered by one tile of each scan
uniform float photoOn;
uniform vec3 rockTone;     // the stage's rock colour: boulders take the rock scan
out vec4 finalColor;
const mat2 kRot = mat2(0.8, -0.6, 0.6, 0.8);
// one scan sample at world position p (metres) with explicit gradients (safe inside branches)
vec4 PhotoT(sampler2D s, vec2 p, float tile, vec2 gx, vec2 gy) { return textureGrad(s, p * tile, gx * tile, gy * tile); }
// anti-tiling: a second, rotated and larger copy wins wherever its height is higher (plus a slow noise bias), so the
// repeat breaks up into natural patches instead of a visible grid
vec4 PhotoAT(sampler2D s, vec2 p, float tile, vec2 gx, vec2 gy, float k) {
    vec4 a = PhotoT(s, p, tile, gx, gy);
    float t2 = tile * 0.43;
    vec4 b = textureGrad(s, kRot * p * t2 + vec2(0.37, 0.71), kRot * gx * t2, kRot * gy * t2);
    return mix(a, b, smoothstep(-0.12, 0.12, b.a - a.a + (k - 0.5) * 0.9));
}
// the scan's average colour (its smallest mip): photos are applied relative to it, keeping the stage's palette
vec3 PhotoMean(sampler2D s) { return max(textureLod(s, vec2(0.5), 12.0).rgb, vec3(0.03)); }
float Luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// colour a surface with a scan: its detail relative to the scan's mean on top of the authored colour, plus some of
// the scan's own colour (real = how much)
vec3 PhotoColour(vec3 authored, vec3 ph, vec3 mean, float real) {
    vec3 rel = ph / mean;
    vec3 own = ph * (Luma(authored) / Luma(mean));
    return mix(authored * rel, own, real);
}
float IGN(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

float HashN(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
// one puddle per 14 m of road, lying in one of the two wheel ruts (mirrored on the CPU for splashes)
float PuddleMask(vec2 uv) {
    float id = floor(uv.y * 0.5);
    float h1 = HashN(id + 0.5), h2 = HashN(id * 1.7 + 11.3);
    if (h1 > 0.5) return 0.0;
    float cy = (id + 0.3 + 0.4 * h2) * 2.0;
    float cx = h2 > 0.5 ? 0.3 : 0.7;
    float len = 0.25 + 0.7 * h1;
    float wid = 0.085 + 0.05 * h2;
    vec2 d = vec2((uv.x - cx) / wid, (uv.y - cy) / len);
    return 1.0 - smoothstep(0.75, 1.0, length(d));
}

float Hash3(vec3 q) { return fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float Noise3(vec3 q) {
    vec3 i = floor(q), f = fract(q);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(Hash3(i), Hash3(i + vec3(1, 0, 0)), f.x), mix(Hash3(i + vec3(0, 1, 0)), Hash3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(Hash3(i + vec3(0, 0, 1)), Hash3(i + vec3(1, 0, 1)), f.x), mix(Hash3(i + vec3(0, 1, 1)), Hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

// where mud collects on a rally car: sills, wheel arches, the rear, thinning towards the roof; patchy splatter
float DirtMask() {
    vec3 q = fragLocal;
    float low = 1.0 - smoothstep(-0.4, 0.45, q.y);
    float rear = 1.0 - smoothstep(-2.2, -1.2, q.z);
    float archF = 1.0 - smoothstep(0.25, 0.7, length(vec2(q.z - 1.30, (q.y + 0.25) * 1.3)));
    float archR = 1.0 - smoothstep(0.25, 0.7, length(vec2(q.z + 1.25, (q.y + 0.25) * 1.3)));
    float n = Noise3(q * 9.0) * 0.6 + Noise3(q * 23.0) * 0.4;
    float m = (low * 1.0 + rear * 0.55 + max(archF, archR) * 0.9) * carDirt * 1.7 + carDirt * 0.25;
    return clamp(m - (1.0 - n) * 0.75, 0.0, 1.0);
}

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

// other cars' headlights falling on the road and scenery
vec3 RivalLights(vec3 n) {
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 4; ++i) {
        if (rivDir[i].w <= 0.0) continue;
        vec3 L = rivPos[i].xyz - fragPosition;
        float d = length(L);
        if (d > 110.0) continue;
        L /= max(d, 0.001);
        float c = dot(-L, rivDir[i].xyz);
        float cone = smoothstep(0.82, 0.95, c) + smoothstep(0.45, 0.82, c) * 0.2;
        // the lamps sit low and aim down the road: soft right in front of the car (no glare on the car ahead)
        float near = 0.25 + 0.75 * smoothstep(2.0, 12.0, d);
        acc += vec3(1.0, 0.94, 0.84) * rivDir[i].w * cone * near * (max(dot(n, L), 0.0) * 0.85 + 0.15) * 2.2 / (1.0 + d * d / 576.0);
    }
    return min(acc, vec3(1.6));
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

const vec2 PD[12] = vec2[12](vec2(-0.326, -0.406), vec2(-0.840, -0.074), vec2(-0.696, 0.457), vec2(-0.203, 0.621),
                              vec2(0.962, -0.195), vec2(0.473, -0.480), vec2(0.519, 0.767), vec2(0.185, -0.893),
                              vec2(0.507, 0.064), vec2(0.896, 0.412), vec2(-0.322, -0.933), vec2(-0.792, -0.598));
// percentage-closer soft shadows: find how far the blockers are above the receiver, widen the filter with it.
// A fence post's shadow is sharp at its foot and soft at the tip; a tree's crown casts a blurry pool.
// the far cascade: four bilinear depth comparisons
float ShadowFar(vec3 n, float ndl) {
    if (shadowFarOn < 0.5) return 1.0;
    vec4 lp = lightVPFar * vec4(fragPosition, 1.0);
    vec3 c = lp.xyz / lp.w * 0.5 + 0.5;
    if (c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || c.z >= 1.0) return 1.0;
    float z = c.z - max(0.0009 * (1.0 - ndl), 0.0003);
    float s = 0.0;
    for (int i = 0; i < 4; ++i) {
        vec2 o = (vec2(float(i % 2), float(i / 2)) - 0.5) * shadowFarTexel * 1.5;
        vec2 st = (c.xy + o) / shadowFarTexel - 0.5;
        vec2 f = fract(st);
        vec2 b = (floor(st) + 0.5) * shadowFarTexel;
        float a0 = z > texture(shadowFarMap, b).r ? 0.0 : 1.0;
        float a1 = z > texture(shadowFarMap, b + vec2(shadowFarTexel, 0.0)).r ? 0.0 : 1.0;
        float a2 = z > texture(shadowFarMap, b + vec2(0.0, shadowFarTexel)).r ? 0.0 : 1.0;
        float a3 = z > texture(shadowFarMap, b + vec2(shadowFarTexel)).r ? 0.0 : 1.0;
        s += mix(mix(a0, a1, f.x), mix(a2, a3, f.x), f.y);
    }
    vec2 e = abs(c.xy - 0.5) * 2.0;
    return mix(s * 0.25, 1.0, smoothstep(0.85, 1.0, max(e.x, e.y)));
}
float ShadowFactor(vec3 n, float ndl) {
    if (shadowOn < 0.5) return 1.0;
    vec4 lp = lightVP * vec4(fragPosition, 1.0);
    vec3 c = lp.xyz / lp.w * 0.5 + 0.5;
    if (c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || c.z >= 1.0) return ShadowFar(n, ndl);
    float bias = max(0.0012 * (1.0 - ndl), 0.00025);
    float z = c.z - bias;
    float a = IGN(gl_FragCoord.xy + frameN * 5.588238) * 6.2832;
    mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a));
    float searchR = 9.0 * shadowTexel;
    float bsum = 0.0, bcnt = 0.0;
    for (int i = 0; i < 6; ++i) {
        float d = texture(shadowMap, c.xy + rot * PD[i * 2] * searchR).r;
        if (d < z) { bsum += d; bcnt += 1.0; }
    }
    float s;
    if (bcnt < 0.5) {
        s = ShadowBilinear(c.xy, z);
    } else {
        // the light camera spans 420 m of depth; the sun's disc and sky scatter give about 1.4 cm of blur per metre
        float gap = (z - bsum / bcnt) * 420.0;
        float rad = clamp((0.04 + gap * 0.014) / shadowExt, 1.2 * shadowTexel, 12.0 * shadowTexel);
        s = 0.0;
        for (int i = 0; i < 12; ++i) s += ShadowTap(c.xy + rot * PD[i] * rad, z);
        s /= 12.0;
    }
    vec2 e = abs(c.xy - 0.5) * 2.0;
    float fade = smoothstep(0.8, 1.0, max(e.x, e.y));
    return mix(s, fade > 0.0 ? ShadowFar(n, ndl) : 1.0, fade);
}

void main() {
    vec3 base = fragColor.rgb * colDiffuse.rgb;
    float alpha = fragColor.a * colDiffuse.a;
    float dirtAmt = 0.0, crack = 0.0;
    if (carMode > 0.5) {
        if (specular > 0.95) {
            // glass: mud spray outside the wiper sweep, cracks from a big front hit
            vec3 q = fragLocal;
            float wiped = 1.0 - smoothstep(0.5, 0.62, length(vec2(abs(q.x) - 0.32, (q.y - 0.42) * 1.5)));
            float streak = Noise3(vec3(q.x * 30.0, q.y * 3.0, q.z * 3.0));
            dirtAmt = clamp(carDirt * (0.35 + streak * 0.7) * (1.0 - wiped * step(0.3, q.z)), 0.0, 0.8);
            if (carDamage.x > 0.35 && q.z > 0.3) {
                vec2 c = vec2(q.x - 0.18, q.y - 0.55);
                float a = atan(c.y, c.x);
                float rad = abs(sin(a * 9.0 + Noise3(q * 6.0) * 3.0));
                float ring = abs(sin(length(c) * 38.0));
                crack = (smoothstep(0.985, 1.0, rad) + smoothstep(0.97, 1.0, ring) * step(length(c), 0.25)) *
                        smoothstep(0.35, 0.8, carDamage.x) * smoothstep(0.55, 0.05, length(c));
            }
        } else {
            dirtAmt = DirtMask();
        }
        base = mix(base, dirtColor * (0.75 + 0.35 * Noise3(fragLocal * 40.0)), dirtAmt);
    }
    bool ps = retro > 0.5;
    vec4 aff = fragAffine / fragW;
    vec2 uv = ps ? aff.xy : fragTexCoord;
    vec2 wxz = ps ? aff.zw : fragPosition.xz;
    float texA = 1.0;
    bool card = false;
    float bumpH = 0.0, bumpK = 0.0;
    if (leafMode > 0.5) {
        // foliage: alpha-tested leaf clusters and fir branches; solid trunks, rocks and grass are untextured
        if (fragTexCoord.x > 1.5) {
            vec4 lt = texture(texture0, uv - 2.0);
            // dithered cut-out: the edge threshold changes every frame, so the temporal AA turns hard leaf
            // outlines into soft, anti-aliased ones (alpha to coverage without MSAA)
            if (lt.a < 0.3 + 0.4 * IGN(gl_FragCoord.xy + frameN * 7.13)) discard;
            base *= lt.rgb * 1.3;
            card = true;
        }
    } else if (uvMode > 0.5 && photoOn > 0.5 && !ps) {
        // photographed ground: grass / soil (or the stage's snow, sand, concrete), rock on steep ground, snow on
        // white peaks, mixed by the authored vertex colour and the slope
        float m = texture(texture0, wxz * 0.017 + vec2(0.37, 0.11)).r;
        vec2 gx = dFdx(fragPosition.xz), gy = dFdy(fragPosition.xz);
        float slope = 1.0 - normalize(fragNormal).y;
        float lumV = Luma(base);
        float sat = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b));
        float green = clamp((base.g - max(base.r, base.b)) * 7.0, 0.0, 1.0);
        float wRock = smoothstep(0.2, 0.42, slope + (m - 0.5) * 0.12);
        float wSnow = smoothstep(0.62, 0.74, lumV) * (1.0 - smoothstep(0.08, 0.16, sat)) * (1.0 - wRock);
        float wA = green * (1.0 - wRock) * (1.0 - wSnow);
        float wB = (1.0 - green) * (1.0 - wRock) * (1.0 - wSnow);
        vec3 rel = vec3(0.0), own = vec3(0.0);
        float hgt = 0.0;
        if (wA > 0.01) { vec4 t = PhotoAT(photo0, wxz, photoTile.x, gx, gy, m); vec3 mu = PhotoMean(photo0); rel += wA * t.rgb / mu; own += wA * t.rgb / Luma(mu); hgt += wA * t.a; }
        if (wB > 0.01) { vec4 t = PhotoAT(photo1, wxz, photoTile.y, gx, gy, m); vec3 mu = PhotoMean(photo1); rel += wB * t.rgb / mu; own += wB * t.rgb / Luma(mu); hgt += wB * t.a; }
        if (wRock > 0.01) {
            // cliffs: project the rock scan onto the face (side view) instead of stretching it from above
            vec3 an = abs(normalize(fragNormal));
            vec2 rp = an.x > an.z ? fragPosition.zy : fragPosition.xy;
            vec2 rgx = an.x > an.z ? dFdx(fragPosition.zy) : dFdx(fragPosition.xy), rgy = an.x > an.z ? dFdy(fragPosition.zy) : dFdy(fragPosition.xy);
            vec4 t = PhotoAT(photo2, mix(wxz, rp, smoothstep(0.3, 0.6, slope)), photoTile.z, mix(gx, rgx, smoothstep(0.3, 0.6, slope)), mix(gy, rgy, smoothstep(0.3, 0.6, slope)), m);
            vec3 mu = PhotoMean(photo2); rel += wRock * t.rgb / mu; own += wRock * t.rgb / Luma(mu); hgt += wRock * t.a;
        }
        if (wSnow > 0.01) { vec4 t = PhotoAT(photo3, wxz, photoTile.w, gx, gy, m); vec3 mu = PhotoMean(photo3); rel += wSnow * t.rgb / mu; own += wSnow * t.rgb / Luma(mu); hgt += wSnow * t.a; }
        float lumB = lumV;
        rel = mix(vec3(1.0), rel, 0.82);  // a touch softer than the raw scan: close-up grass gets busy otherwise
        base = mix(base * rel, own * lumB, 0.3);
        base *= 0.86 + m * 0.28;
        bumpH = hgt * 1.6;
        bumpK = 0.12;
        float green2 = clamp((base.g - max(base.r, base.b)) * 7.0, 0.0, 1.0);
        float patchN = Noise3(vec3(wxz * 0.028, 2.0)) * 0.7 + Noise3(vec3(wxz * 0.09, 7.0)) * 0.3;
        vec3 dryC = base * vec3(1.22, 1.1, 0.74), lushC = base * vec3(0.82, 0.98, 0.76);
        base = mix(base, mix(lushC, dryC, smoothstep(0.38, 0.72, patchN)), green2 * 0.5);
    } else if (uvMode > 0.5) {
        float d = texture(texture0, wxz * (ps ? 0.11 : 0.21)).r;
        bumpH = d * 0.9 + texture(texture0, wxz * 0.9 + vec2(0.21, 0.63)).r * 0.35;
        bumpK = 0.15;
        float m = texture(texture0, wxz * 0.017 + vec2(0.37, 0.11)).r;
        base *= (0.6 + d * 0.8) * (0.78 + m * 0.44);
        // green ground only (snow, sand and rock keep their look): sun-dried patches, lusher hollows, grass clumps
        float green = clamp((base.g - max(base.r, base.b)) * 7.0, 0.0, 1.0);
        float patchN = Noise3(vec3(wxz * 0.028, 2.0)) * 0.7 + Noise3(vec3(wxz * 0.09, 7.0)) * 0.3;
        vec3 dryC = base * vec3(1.28, 1.12, 0.68), lushC = base * vec3(0.78, 0.98, 0.72);
        base = mix(base, mix(lushC, dryC, smoothstep(0.38, 0.72, patchN)), green * 0.65);
        base *= mix(1.0, 0.84 + 0.32 * Noise3(vec3(wxz * 0.7, 5.0)), green);
    } else {
        vec4 t = texture(texture0, uv);
        if (rutOn > 0.5 && photoOn > 0.5 && !ps) {
            // road: the photographed gravel / asphalt / concrete, darkened where the generated map has its packed
            // wheel lines; the generated map still gives the soft edge
            vec2 gx = dFdx(fragPosition.xz), gy = dFdy(fragPosition.xz);
            float k = Noise3(vec3(fragPosition.xz * 0.15, 1.0));
            vec4 ph = PhotoAT(photo0, fragPosition.xz, photoTile.x, gx, gy, k);
            base = PhotoColour(base, ph.rgb, PhotoMean(photo0), 0.25) * mix(1.0, t.r * 1.2, 0.35);
            bumpH = ph.a * 1.4;
            bumpK = rutOn > 1.5 ? 0.04 : 0.1;
        } else {
            base *= t.rgb;
        }
        alpha *= t.a;
        texA = t.a;
        if (decal > 0.5 && t.a < 0.02) discard;
    }
    float photoBump = 0.0;
    if (photoOn > 0.5 && !ps && !card && emissive < 0.5 && carMode < 0.5 && uvMode < 0.5 && rutOn < 0.5) {
        // world props and tree trunks: photographed brick, render, concrete, rock and bark, projected along the
        // dominant axis of the surface (box mapping)
        vec3 P = fragPosition;
        vec3 an = abs(normalize(fragNormal));
        vec2 tp = an.y > 0.7 ? P.xz : (an.x > an.z ? P.zy : P.xy);
        vec2 gx = dFdx(tp), gy = dFdy(tp);
        float lumV = Luma(base);
        float vert = 1.0 - an.y;
        vec3 nb = normalize(base + 1e-4), nr = normalize(rockTone + 1e-4);
        bool rockish = dot(nb, nr) > 0.997 && abs(lumV - Luma(rockTone)) < 0.18;
        vec4 ph = vec4(0.0);
        vec3 mu = vec3(1.0);
        float real = 0.15;
        bool hit = true;
        if (leafMode > 0.5) {
            // trunks (brown) take bark, boulders take rock, grass and ferns stay as they are
            bool trunk = base.r > base.g * 1.05 && base.g > base.b * 1.02 && lumV < 0.42 && vert > 0.5;
            if (trunk) {
                // bark runs up the trunk: blend the two side projections so a round trunk shows no seam
                vec4 b1 = PhotoT(photo0, P.zy, photoTile.x, dFdx(P.zy), dFdy(P.zy));
                vec4 b2 = PhotoT(photo0, P.xy, photoTile.x, dFdx(P.xy), dFdy(P.xy));
                ph = mix(b1, b2, smoothstep(0.35, 0.65, an.z / max(an.x + an.z, 1e-3)));
                mu = PhotoMean(photo0);
                real = 0.35;
            } else if (rockish) {
                ph = PhotoT(photo1, tp, photoTile.y, gx, gy); mu = PhotoMean(photo1);
            } else hit = false;
        } else if (rockish && Luma(rockTone) > 0.0) {
            ph = PhotoT(photo3, tp, photoTile.w, gx, gy); mu = PhotoMean(photo3);
        } else if (vert > 0.5 && base.r > base.g * 1.12 && base.r > base.b * 1.25 && lumV < 0.62 &&
                   base.r - min(base.g, base.b) < 0.46) {  // brick tones only, not red paint
            ph = PhotoT(photo0, tp, photoTile.x, gx, gy); mu = PhotoMean(photo0);  // brickwork
            real = 0.55;
        } else if (vert > 0.5 && lumV > 0.42) {
            ph = PhotoT(photo2, tp, photoTile.z, gx, gy); mu = PhotoMean(photo2);  // rendered walls
        } else {
            ph = PhotoT(photo1, tp, photoTile.y, gx, gy); mu = PhotoMean(photo1);  // concrete
        }
        if (hit) {
            // fade to the plain colour far away and on small parts, where the scan would only shimmer
            float fade = 1.0 - smoothstep(60.0, 160.0, length(viewPos - P));
            base = mix(base, PhotoColour(base, ph.rgb, mu, real), fade);
            photoBump = ph.a;
        }
    }
    if (propDetail > 0.5 && !card && emissive < 0.5 && carMode < 0.5) {
        // weathered surfaces: broad blotches, fine grain, rain streaks running down walls, a little desaturation so
        // painted boxes stop looking like plastic toys
        vec3 P = fragPosition;
        vec3 an = abs(normalize(fragNormal));
        float macro = Noise3(P * 0.31);
        float fine = Noise3(P * 2.1) * 0.6 + Noise3(P * 5.3) * 0.4;
        float streak = Noise3(vec3(P.x * 1.6 + P.z * 1.6, P.y * 0.11, 0.5));
        float vert = 1.0 - an.y;
        base *= (0.92 + 0.13 * macro) * (0.96 + 0.07 * fine) * mix(1.0, 0.87 + 0.15 * streak, vert * 0.6);
        float lum = dot(base, vec3(0.299, 0.587, 0.114));
        base = mix(vec3(lum), base, 0.8);
        bumpH = photoBump > 0.0 ? photoBump * 1.5 : fine;
        bumpK = photoBump > 0.0 ? 0.035 : 0.014;
    } else if (card) {
        float lum = dot(base, vec3(0.299, 0.587, 0.114));
        base = mix(vec3(lum), base, 0.9);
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
    if (bumpK > 0.0) {
        // surface-gradient bump mapping from the procedural height, no tangents needed
        vec3 dpdx = dFdx(fragPosition), dpdy = dFdy(fragPosition);
        float hx = dFdx(bumpH), hy = dFdy(bumpH);
        vec3 r1 = cross(dpdy, n), r2 = cross(n, dpdx);
        float det = dot(dpdx, r1);
        vec3 grad = sign(det) * (hx * r1 + hy * r2);
        float fadeB = 1.0 - smoothstep(25.0, 90.0, length(viewPos - fragPosition));
        n = normalize(abs(det) * n - grad * bumpK * fadeB * 1.6);
        if (dot(n, n) < 0.5 || any(isnan(n))) n = normalize(fragNormal);
    }
    if (rutOn > 1.5) {
        // tarmac: fine aggregate, darker polished wheel lines, paint. 2 = city street, 3 = circuit, 4 = drift park
        float agg = 0.9 + 0.2 * Noise3(vec3(fragPosition.xz * 3.1, 0.0)) + 0.08 * Noise3(vec3(fragPosition.xz * 0.35, 4.0));
        base *= agg;
        float lane = exp(-pow((uv.x - 0.32) / 0.08, 2.0)) + exp(-pow((uv.x - 0.68) / 0.08, 2.0));
        base *= 1.0 - 0.1 * lane;
        vec3 paint = vec3(0.86, 0.86, 0.84);
        float edge = 1.0 - smoothstep(0.004, 0.012, abs(uv.x - 0.115)) + 1.0 - smoothstep(0.004, 0.012, abs(uv.x - 0.885));
        if (rutOn < 2.5) {
            // street: solid edge lines, a dashed yellow centre line
            float dash = step(fract(uv.y * 0.55), 0.45) * (1.0 - smoothstep(0.006, 0.014, abs(uv.x - 0.5)));
            base = mix(base, paint, clamp(edge, 0.0, 1.0) * 0.85);
            base = mix(base, vec3(0.86, 0.68, 0.18), dash * 0.9);
        } else if (rutOn < 3.5) {
            // circuit: white edge lines and red / white kerbs outside them
            base = mix(base, paint, clamp(edge, 0.0, 1.0) * 0.9);
            float kerb = step(uv.x, 0.1) + step(0.9, uv.x);
            vec3 kc = fract(uv.y * 0.9) < 0.5 ? vec3(0.78, 0.1, 0.08) : vec3(0.9, 0.9, 0.88);
            base = mix(base, kc, kerb);
        } else {
            // drift park: patched concrete slabs with expansion joints and old tyre marks
            vec2 slab = fract(fragPosition.xz / 6.0);
            float joint = (1.0 - smoothstep(0.0, 0.012, min(slab.x, slab.y))) + (1.0 - smoothstep(0.988, 1.0, max(slab.x, slab.y)));
            base *= 1.0 - 0.25 * clamp(joint, 0.0, 1.0);
            float marks = smoothstep(0.55, 0.85, Noise3(vec3(fragPosition.x * 0.6, fragPosition.z * 0.6, 2.0) + vec3(sin(fragPosition.z * 0.2), 0.0, 0.0)));
            base *= 1.0 - 0.35 * marks * smoothstep(0.1, 0.3, uv.x) * smoothstep(0.9, 0.7, uv.x);
        }
    } else if (rutOn > 0.5) {
        // two packed wheel ruts wandering along the stage and a loose gravel ridge between them; the rut walls
        // tilt the normal across the road so they catch the light
        float wob = sin(uv.y * 0.9) * 0.02 + sin(uv.y * 2.3 + 1.7) * 0.01;
        float a = (uv.x - 0.3 - wob) / 0.07, b = (uv.x - 0.7 - wob) / 0.07;
        float ga = exp(-a * a), gb = exp(-b * b);
        float rut = ga + gb;
        float berm = exp(-pow((uv.x - 0.5 - wob) / 0.06, 2.0));
        base *= (1.0 - 0.2 * rut) * (1.0 + 0.07 * berm);
        vec3 dp1 = dFdx(fragPosition), dp2 = dFdy(fragPosition);
        vec2 du1 = dFdx(uv), du2 = dFdy(uv);
        vec3 T = dp1 * du2.y - dp2 * du1.y;
        if (dot(T, T) > 1e-10) {
            T = normalize(T - n * dot(n, T));
            float slope = (-2.0 * a * ga - 2.0 * b * gb) * 0.18;
            n = normalize(n - T * slope);
        }
    }
    // puddles in the ruts: darker, flat, with rain rings
    float pud = (rutOn > 0.5 && rutOn < 1.5 && wet > 0.0) ? PuddleMask(uv) * clamp(wet * 1.2, 0.0, 1.0) : 0.0;
    if (pud > 0.0) {
        pud *= 0.75 + 0.25 * Noise3(vec3(fragPosition.xz * 1.3, 2.0));
        base *= 1.0 - 0.5 * pud;
        n = normalize(mix(n, vec3(0.0, 1.0, 0.0), pud));
        vec2 g = fragPosition.xz * 2.2;
        vec2 f = fract(g) - 0.5;
        float ph = fract(wtime * 0.9 + Hash3(vec3(floor(g), 1.0)));
        float r = length(f);
        float ring = sin((r - ph * 0.5) * 40.0) * smoothstep(0.08, 0.0, abs(r - ph * 0.5)) * (1.0 - ph);
        n = normalize(n + vec3(f.x, 0.0, f.y) / max(r, 0.001) * ring * 0.3 * pud);
    }
    // rock faces: layered strata and rough breaks on steep ground
    if (uvMode > 0.5) {
        float steep = smoothstep(0.86, 0.6, n.y);
        if (steep > 0.0) {
            float strata = Noise3(vec3(fragPosition.xz * 0.08, fragPosition.y * 1.6));
            float bands = 0.5 + 0.5 * sin(fragPosition.y * 2.3 + strata * 5.0);
            float grit = Noise3(fragPosition * 1.7);
            base *= mix(1.0, (0.7 + 0.38 * bands) * (0.85 + 0.3 * grit), steep);
        }
    }
    // open water (flat reflective surfaces): wind-driven waves as a sum of travelling wave slopes plus fine
    // ripples; the Fresnel reflection below then mirrors a moving, broken-up sky
    bool waterS = specular > 0.95 && carMode < 0.5 && n.y > 0.85;
    if (waterS) {
        vec2 q = fragPosition.xz;
        float t = wtime;
        vec2 g = vec2(0.0);
        g += 0.07 * cos(dot(q, vec2(0.8, 0.6)) * 1.7 + t * 2.1) * vec2(0.8, 0.6);
        g += 0.05 * cos(dot(q, vec2(-0.5, 0.85)) * 2.6 + t * 2.7) * vec2(-0.5, 0.85);
        g += 0.035 * cos(dot(q, vec2(0.95, -0.3)) * 4.3 + t * 3.6) * vec2(0.95, -0.3);
        g += 0.022 * cos(dot(q, vec2(-0.2, -0.98)) * 7.9 + t * 4.9) * vec2(-0.2, -0.98);
        g += (vec2(Noise3(vec3(q * 3.1, t * 0.9)), Noise3(vec3(q * 3.1 + 7.7, t * 0.9))) - 0.5) * 0.08;
        float fadeW = 1.0 - smoothstep(30.0, 160.0, length(viewPos - fragPosition));
        n = normalize(vec3(-g.x * fadeW, 1.0, -g.y * fadeW));
        // deeper water is darker and greener; the shallow edge shows the stream bed
        base = mix(base, vec3(0.05, 0.1, 0.09), 0.55);
    }
    float ndl = max(dot(n, sunDir), 0.0);
    float sh = ShadowFactor(n, ndl);
    if (cloudSh.x > 0.0) {
        // shadows of passing clouds drifting over the land
        vec2 q = fragPosition.xz * 0.0045 + cloudSh.yz * wtime;
        float c = Noise3(vec3(q, 0.0)) * 0.65 + Noise3(vec3(q * 2.3, 1.7)) * 0.35;
        sh *= 1.0 - cloudSh.x * smoothstep(0.42, 0.68, c);
    }
    vec3 amb = mix(groundAmbient, skyAmbient, n.y * 0.5 + 0.5);
    vec3 col;
    if (card) {
        // leaves: wrapped diffuse, and sunlight glowing through them when looking towards the sun
        float wrapL = clamp(dot(n, sunDir) * 0.55 + 0.45, 0.0, 1.0);
        float through = pow(max(dot(-v, sunDir), 0.0), 3.0) * 0.75;
        col = base * (amb * 0.95 + sunColor * (wrapL * 0.85 + through) * sh);
    } else {
        // sun bounce off the ground fills in undersides a little
        vec3 bounce = sunColor * 0.06 * clamp(-n.y * 0.5 + 0.5, 0.0, 1.0) * max(sunDir.y, 0.0);
        col = base * (amb + bounce + sunColor * ndl * sh);
        if (specular < 0.5 && emissive < 0.5) {
            // every surface is a dielectric: a broad sun highlight and a faint sky sheen at grazing angles
            vec3 h0 = normalize(sunDir + v);
            float rough = uvMode > 0.5 ? 0.9 : 0.6;
            float pw = 2.0 / (rough * rough * rough * rough) - 2.0;
            float fr0 = 0.04 + 0.96 * pow(1.0 - max(dot(h0, v), 0.0), 5.0);
            float spec0 = pow(max(dot(n, h0), 0.0), pw) * (pw + 8.0) / 25.13 * fr0 * ndl;
            col += sunColor * spec0 * sh * (1.0 - rough * 0.5);
            float fv = pow(1.0 - max(dot(n, v), 0.0), 5.0);
            col += mix(skyHor, skyZen, clamp(reflect(-v, n).y, 0.0, 1.0)) * fv * 0.12 * (1.0 - rough);
        }
    }
    if (headOn > 0.0) col += base * Headlights(n);
    if (rivDir[0].w + rivDir[1].w + rivDir[2].w + rivDir[3].w > 0.0) col += base * RivalLights(n);
    if (bolt > 0.0) col += base * bolt * vec3(0.75, 0.8, 1.0) * (0.55 + 0.45 * max(n.y, 0.0));
    if (specular > 0.0) {
        vec3 h = normalize(sunDir + v);
        float ndh = max(dot(n, h), 0.0);
        float gloss = specular * (1.0 - dirtAmt * 0.9);
        if (specular > 0.5) {
            // clear-coated paint and glass: sky and horizon reflected with Fresnel, a broad sheen and a sharp sun glint
            vec3 R = reflect(-v, n);
            // sky above; near the horizon the reflection is of trees, buildings and hills, darker than the sky
            vec3 env = R.y > 0.0 ? mix(mix(skyHor * 0.45 + groundAmbient * 0.15, skyHor, smoothstep(0.02, 0.3, R.y)), skyZen, smoothstep(0.25, 0.8, R.y))
                                 : mix(skyHor * 0.4, groundAmbient * 0.5, smoothstep(0.0, -0.3, R.y));
            float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
            bool isGlass = specular > 0.95;
            float k = clamp(fres * (isGlass ? 0.95 : 0.7) + (isGlass ? 0.22 : 0.05), 0.0, 1.0) * gloss;
            col = mix(col, env, k);
            col += sunColor * (pow(ndh, 60.0) * 0.25 + pow(ndh, 900.0) * 5.0) * gloss * sh;
            col = mix(col, vec3(0.92), crack * 0.85);
            // tinted glass: see-through head on, mirror-like at grazing angles, mud and cracks are opaque
            if (isGlass) alpha = mix(alpha, 1.0, clamp(fres * 1.3 + crack + dirtAmt * 1.2, 0.0, 1.0));
        } else {
            col += sunColor * pow(ndh, 8.0 + specular * 90.0) * gloss * sh;
            float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
            col += mix(groundAmbient, skyAmbient * 1.4, clamp(reflect(-v, n).y * 0.5 + 0.5, 0.0, 1.0)) * fres * gloss * 0.6;
        }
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
    if (pud > 0.0) {
        // mirror-like water: sky reflected with Fresnel, a sharp sun glint
        vec3 R = reflect(-v, n);
        vec3 env = mix(skyHor, skyZen, smoothstep(0.0, 0.6, R.y)) + vec3(bolt * 0.6);
        float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        col = mix(col, env * 0.85, pud * (0.3 + 0.65 * fres));
        col += sunColor * pow(max(dot(R, sunDir), 0.0), 300.0) * 3.0 * pud * sh;
    }
    col = mix(col, base * 1.8, emissive);
    float dist = length(viewPos - fragPosition);
    float fd0 = dist * fogDensity;
    // aerial perspective: a thin exponential haze from the first metres plus the stage's thick distance fog
    float f = 1.0 - exp(-fd0 * 0.38 - fd0 * fd0);
    float heightFade = exp(-max(fragPosition.y - viewPos.y + 30.0, 0.0) * 0.004);
    f *= mix(0.65, 1.0, heightFade);
    // light scattered towards the eye glows warm around the sun
    vec3 fogC = fogColor + sunColor * 0.3 * pow(max(dot(-v, sunDir), 0.0), 6.0) * (1.0 - bolt);
    col = mix(col, fogC + vec3(0.45, 0.48, 0.55) * bolt, clamp(f, 0.0, 1.0));
    if (mist.x > 0.0) {
        // low-lying mist pooled in the valleys: thick near the floor, thinning with height, builds up with distance
        float mh = exp(-max(fragPosition.y - mist.y, 0.0) / 7.0);
        float mf = mist.x * mh * (1.0 - exp(-dist * 0.016));
        col = mix(col, fogColor * 1.06 + sunColor * 0.05, clamp(mf, 0.0, 0.88));
    }
    col = clamp(col, vec3(0.0), vec3(32.0));
    finalColor = vec4(col, alpha);
}
)";

inline const char* kDepthVS = R"(in vec3 vertexPosition;
in vec2 vertexTexCoord;
uniform mat4 mvp;
out vec2 uv;
void main() { uv = vertexTexCoord; gl_Position = mvp * vec4(vertexPosition, 1.0); }
)";

// foliage cards (texture coordinates offset by 2) cast leaf-shaped shadows, not square ones
inline const char* kDepthFS = R"(in vec2 uv;
uniform sampler2D texture0;
uniform float leafMode;
out vec4 finalColor;
void main() {
    if (leafMode > 0.5 && uv.x > 1.5 && texture(texture0, uv - 2.0).a < 0.5) discard;
    finalColor = vec4(1.0);
}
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
uniform float physical;   // 0 = painted gradient only, 1 = full single-scattering sky
uniform vec3 ridgeCol;    // colour of the nearest distant mountain range
uniform float ridgeSnow;  // snow caps on the far peaks
uniform float mesa;       // 1 = flat-topped desert mesas instead of peaks
uniform float bolt;       // lightning flash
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
// relative optical air mass towards elevation y (Kasten & Young)
float AirMass(float y) {
    float el = degrees(asin(clamp(y, 0.0, 1.0)));
    return 1.0 / (max(y, 0.0) + 0.50572 * pow(el + 6.07995, -1.6364));
}
// single scattering: Rayleigh (blue sky, red sunsets) and Mie (bright haze around the sun)
vec3 Scatter(vec3 d, vec3 s) {
    const vec3 bR = vec3(0.058, 0.135, 0.331);
    const float bM = 0.021;
    float mu = dot(d, s);
    float phR = 0.0597 * (1.0 + mu * mu);
    const float g = 0.76;
    float phM = 0.1194 * (1.0 - g * g) * (1.0 + mu * mu) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
    vec3 ext = bR + vec3(bM * 1.1);
    vec3 sunT = exp(-ext * AirMass(s.y));                 // sunlight left after crossing the air
    vec3 viewT = exp(-ext * AirMass(max(d.y, 0.0) + 0.02));
    vec3 ins = (bR * phR + vec3(bM) * phM) / ext * (1.0 - viewT) * sunT;
    float sunUp = smoothstep(-0.12, 0.02, s.y);
    return ins * 14.0 * sunUp + vec3(0.012, 0.016, 0.03);
}
// height of a distant range at azimuth direction a (unit xz), seamless around the horizon
float Ridge(vec2 a, float layer) {
    vec2 q = a * (2.2 + layer * 1.3) + vec2(layer * 13.7, layer * 5.1);
    float h = fbm(q) - 0.35;
    if (mesa > 0.5) h = 0.35 * smoothstep(0.12, 0.2, h) + 0.08 * smoothstep(0.3, 0.42, h);
    return (0.012 + h * (0.11 - layer * 0.03)) * (1.0 - layer * 0.18);
}
void main() {
    vec3 d = normalize(dir);
    float h = d.y;
    vec3 col = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.55));
    if (physical > 0.0) {
        vec3 ph = Scatter(vec3(d.x, max(h, 0.0), d.z), sunDir);
        // keep each stage's own palette: the scattered sky is graded towards the painted gradient's brightness
        float gl = dot(col, vec3(0.333)), pl = dot(ph, vec3(0.333));
        ph *= mix(1.0, gl / max(pl, 0.02), 0.45);
        col = mix(col, ph, physical);
    }
    float sd = max(dot(d, sunDir), 0.0);
    col += sunColor * (pow(sd, 6.0) * 0.25 + pow(sd, 64.0) * 0.5);
    // the sun disc itself, far brighter than the sky (with an HDR target it drives the bloom)
    col += sunColor * (smoothstep(0.99955, 0.9999, sd) * 6.0 + pow(sd, 900.0) * 1.5);
    col = mix(col, vec3(1.0, 0.98, 0.92) * 1.6, smoothstep(0.9993, 0.9997, sd));
    if (h > 0.0) {
        // a lit cloud layer: density from noise shaped by the cover, light marched towards the sun through it
        // (thick cores go grey, thin edges glow), a forward-scattering silver lining and a layer of high cirrus
        vec2 uv = d.xz / (h + 0.12) * 1.6 + vec2(time * 0.004, time * 0.0015);
        float thr = 1.0 - cloudCover * 0.75 - 0.05;
        float c = fbm(uv);
        float dens = clamp((c - thr) * 3.2, 0.0, 1.0);
        float fadeH = smoothstep(0.0, 0.18, h);
        if (dens > 0.0) {
            vec2 st = normalize(sunDir.xz + vec2(1e-4)) * 0.05 / max(sunDir.y + 0.25, 0.25);
            float od = 0.0;
            for (int k = 1; k <= 3; ++k) {
                vec2 q = uv + st * float(k);
                float s3 = 0.0, a3 = 0.5;
                for (int o = 0; o < 3; ++o) { s3 += a3 * noise(q); q *= 2.03; a3 *= 0.5; }
                od += clamp((s3 / 0.875 - thr) * 3.2, 0.0, 1.0);
            }
            float beer = exp(-od * 1.3);
            float powder = 1.0 - exp(-dens * 3.0);
            float mu = dot(d, sunDir);
            float g1 = 0.65, g2 = -0.25;
            float hg = 0.75 * (1.0 - g1 * g1) / pow(1.0 + g1 * g1 - 2.0 * g1 * mu, 1.5) + 0.25 * (1.0 - g2 * g2) / pow(1.0 + g2 * g2 - 2.0 * g2 * mu, 1.5);
            vec3 ambC = mix(horizon, zenith, 0.35) * 0.75 + vec3(0.22, 0.23, 0.26);
            vec3 cloudCol = ambC * (0.62 + 0.38 * (1.0 - dens)) + sunColor * beer * (0.55 + 0.45 * powder) * (0.55 + hg * 0.5);
            // low sun: cloud undersides catch orange light
            cloudCol = mix(cloudCol, cloudCol * sunColor * 1.3, smoothstep(0.35, 0.05, sunDir.y) * 0.6);
            cloudCol *= clamp(dot(horizon, vec3(0.333)) * 1.4, 0.06, 1.0);
            cloudCol += vec3(0.7, 0.74, 0.9) * bolt * (0.5 + c);
            col = mix(col, cloudCol, smoothstep(0.0, 0.55, dens) * fadeH * 0.95);
        }
        // high, thin cirrus streaks stretched by the wind
        vec2 cu = d.xz / (h + 0.25) * vec2(0.6, 2.4) + vec2(time * 0.002, 0.0);
        float ci = smoothstep(0.55, 0.85, fbm(cu + 3.7)) * smoothstep(0.4, 0.75, noise(cu * 0.35 + 1.3));
        col = mix(col, vec3(1.0) * clamp(dot(horizon, vec3(0.333)) * 1.5, 0.06, 1.0) + sunColor * pow(max(dot(d, sunDir), 0.0), 6.0) * 0.4,
                  ci * 0.35 * fadeH * (0.4 + cloudCover * 0.6));
    }
    // stars on dark skies
    float dark = 1.0 - clamp(dot(zenith, vec3(0.333)) * 6.0, 0.0, 1.0);
    if (dark > 0.0 && h > 0.05) {
        vec3 sc = floor(d * 380.0);
        float st = hash(sc.xy + sc.z * 17.0);
        col += vec3(0.9, 0.92, 1.0) * smoothstep(0.9965, 1.0, st) * dark * smoothstep(0.05, 0.3, h);
    }
    col += vec3(0.5, 0.55, 0.7) * bolt * 0.35;
    col = mix(col, fogColor + vec3(0.45, 0.48, 0.55) * bolt, 1.0 - smoothstep(-0.02, 0.12, h));
    // distant mountain ranges: three layers fading into the haze, the farthest with snow caps
    vec2 az = normalize(d.xz + vec2(1e-5));
    for (int k = 2; k >= 0; --k) {
        float layer = float(k);
        float rh = Ridge(az, layer);
        if (h < rh) {
            float haze = 0.35 + layer * 0.2;
            vec3 rc = mix(ridgeCol, fogColor, haze);
            // lit flank towards the sun, a darker one away from it
            float side = dot(az, normalize(sunDir.xz + vec2(1e-5)));
            rc *= 0.9 + 0.12 * side;
            float cap = ridgeSnow * smoothstep(0.035, 0.06, rh) * smoothstep(rh - 0.016, rh - 0.004, h + 0.004 * noise(az * 300.0));
            rc = mix(rc, mix(vec3(0.92, 0.94, 0.98) * (0.8 + 0.25 * max(sunDir.y, 0.0)), fogColor, haze * 0.7) + sunColor * 0.08, cap);
            col = rc;
        }
    }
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
uniform float lensRain;  // raindrops sitting on the lens / windscreen, 0..1
uniform float wiperOn;   // cockpit: a wiper blade clears the drops
uniform float rays;      // light shafts strength
uniform sampler2D depthTex;
uniform float depthOn;   // 1 when depthTex holds the scene depth
uniform mat4 invVP;      // clip -> world for this frame
uniform mat4 prevVP;     // world -> clip for the previous frame (camera motion blur)
uniform vec3 camPos;
uniform float motionBlur;   // shutter: fraction of the frame-to-frame motion smeared
uniform vec4 trackObj;      // the car the camera follows (xyz, radius): moves with it, so it stays sharp
uniform vec3 trackDelta;    // how far that car moved since the previous frame
uniform vec3 dof;           // depth of field: x focus distance (m), y aperture 0..1, z max blur radius (px)
uniform float haze;         // desert heat shimmer
uniform vec4 exhaust;       // exhaust shimmer: xy uv, z radius (uv), w strength
uniform float lensDirt;     // smudges on the lens that light up against bright light
uniform float exposure;
uniform float filterMode;   // photo filters: 0 none, 1 mono, 2 sepia, 3 vivid, 4 cold film, 5 faded
uniform sampler2D bloomTex; // the summed bloom chain (same orientation as the scene)
uniform float bloomOn;      // its strength, 0 = no chain (falls back to a cheap glow)
uniform sampler2D aoTex;    // half-res ambient occlusion
uniform vec2 aoTexel;
uniform float aoOn;
uniform sampler2D lumTex;   // adapted scene brightness (log encoded, 1x1)
uniform float autoExp;      // eye adaptation strength
uniform float taaOn;        // texture0 is the temporally resolved image: sharpen instead of FXAA
uniform float ssrWet;       // wet ground: screen-space reflections of cars, lamps and buildings
uniform mat4 curVPJ;        // world -> clip for this frame (as drawn)
out vec4 finalColor;

float H21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float VN(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(H21(i), H21(i + vec2(1, 0)), u.x), mix(H21(i + vec2(0, 1)), H21(i + vec2(1, 1)), u.x), u.y);
}
vec3 WorldAt(vec2 uv) {
    float z = texture(depthTex, uv).r;
    vec4 w = invVP * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
    return w.xyz / w.w;
}
// fingerprints, dried drops and smears on the front element
float LensDirt(vec2 uv) {
    vec2 asp = vec2(resolution.x / resolution.y, 1.0);
    float m = 0.0;
    for (int l = 0; l < 2; ++l) {
        float cells = l == 0 ? 6.0 : 13.0;
        vec2 g = uv * asp * cells;
        vec2 id = floor(g) + float(l) * 17.0;
        vec2 f = fract(g);
        vec2 c = vec2(H21(id), H21(id + 3.1)) * 0.6 + 0.2;
        float r = (0.12 + 0.25 * H21(id + 5.7)) * (l == 0 ? 1.0 : 0.6);
        float d = length(f - c);
        m += smoothstep(r, r * 0.3, d) * (0.4 + 0.6 * H21(id + 9.2)) * step(H21(id + 1.7), 0.6);
    }
    float smear = VN(uv * asp * vec2(3.0, 9.0)) * VN(uv * asp * 7.0 + 3.0);
    return m * 0.6 + smear * 0.5;
}

// angle of the wiper blade (radians from vertical) at time t, and when it last swept angle a
const float kWipeP = 1.8;
float WiperAngle(float t) {
    float c = mod(t, kWipeP);
    float s = c < 0.55 ? c / 0.55 : (c < 1.1 ? 1.0 - (c - 0.55) / 0.55 : 0.0);
    s = s * s * (3.0 - 2.0 * s);
    return -1.25 + 2.5 * s;
}
float LastWipe(float t, float a) {
    float k = clamp((a + 1.25) / 2.5, 0.0, 1.0);
    // invert the smoothstep roughly with a few Newton steps
    float s = k;
    for (int i = 0; i < 4; ++i) s -= (s * s * (3.0 - 2.0 * s) - k) / max(6.0 * s * (1.0 - s), 0.05);
    float c0 = floor(t / kWipeP) * kWipeP;
    float up = c0 + s * 0.55, down = c0 + 1.1 - s * 0.55;
    if (down <= t) return down;
    if (up <= t) return up;
    return c0 - kWipeP + 1.1 - s * 0.55;
}

// raindrops on glass: returns uv offset (refraction) in xy and a highlight in z, coverage in w
vec4 Drops(vec2 uv) {
    vec2 asp = vec2(resolution.x / resolution.y, 1.0);
    vec4 res = vec4(0.0);
    vec2 piv = vec2(0.32, -0.2);
    float pa = atan((uv.x - piv.x) * asp.x, uv.y - piv.y);
    float lastWipe = wiperOn > 0.5 ? LastWipe(time, pa) : -1e9;
    for (int layer = 0; layer < 2; ++layer) {
        float cells = layer == 0 ? 9.0 : 17.0;
        vec2 g = uv * asp * cells;
        vec2 id = floor(g) + float(layer) * 31.0;
        vec2 f = fract(g);
        float h = H21(id);
        if (h > lensRain * 0.9) continue;
        float period = 2.5 + 4.0 * H21(id + 7.0);
        float ph = H21(id + 3.0) * period;
        float born = floor((time + ph) / period) * period - ph;
        if (born < lastWipe) continue;
        float age = time - born;
        vec2 c = vec2(0.25, 0.25) + 0.5 * vec2(H21(id + 1.0), H21(id + 2.0));
        c.y -= min(age * 0.02, 0.15) * step(0.7, H21(id + 5.0));   // some slide down slowly
        float r = (layer == 0 ? 0.22 : 0.3) * (0.5 + 0.5 * H21(id + 4.0)) * smoothstep(0.0, 0.25, age);
        vec2 d = f - c;
        float dl = length(d * vec2(1.0, 0.85));
        if (dl < r) {
            float k = dl / r;
            float lens = sqrt(1.0 - k * k);
            res.xy += -d / cells / asp * 2.2 * lens;
            res.z += smoothstep(0.5, 0.0, length(d / r - vec2(-0.3, 0.35))) * 0.35;
            res.w = max(res.w, smoothstep(1.0, 0.75, k));
        }
    }
    return res;
}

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

float LumT(vec3 c) { float l = dot(c, vec3(0.299, 0.587, 0.114)); return l / (1.0 + l); }  // tone-compressed for HDR
vec3 Fxaa(vec2 uv, vec2 px) {
    vec3 rgbNW = texture(texture0, uv + vec2(-1.0, -1.0) * px).rgb;
    vec3 rgbNE = texture(texture0, uv + vec2(1.0, -1.0) * px).rgb;
    vec3 rgbSW = texture(texture0, uv + vec2(-1.0, 1.0) * px).rgb;
    vec3 rgbSE = texture(texture0, uv + vec2(1.0, 1.0) * px).rgb;
    vec3 rgbM = texture(texture0, uv).rgb;
    float lNW = LumT(rgbNW), lNE = LumT(rgbNE), lSW = LumT(rgbSW), lSE = LumT(rgbSE), lM = LumT(rgbM);
    float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
    float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
    vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
    float reduce = max((lNW + lNE + lSW + lSE) * (0.25 / 8.0), 1.0 / 128.0);
    float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
    dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * px;
    vec3 a = 0.5 * (texture(texture0, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(texture0, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
    vec3 b = a * 0.5 + 0.25 * (texture(texture0, uv - dir * 0.5).rgb + texture(texture0, uv + dir * 0.5).rgb);
    float lB = LumT(b);
    return (lB < lMin || lB > lMax) ? a : b;
}

void main() {
    vec2 uv = fragTexCoord;
    if (retro > 0.5) { finalColor = vec4(Retro(uv), 1.0); return; }
    vec2 px = 1.0 / resolution;
    vec2 asp = vec2(resolution.x / resolution.y, 1.0);
    vec4 drop = vec4(0.0);
    if (lensRain > 0.0) { drop = Drops(uv); uv += drop.xy; }
    bool useDepth = depthOn > 0.5;
    vec3 wp = useDepth ? WorldAt(uv) : camPos + vec3(0.0, 0.0, 1e4);
    vec3 rel = wp - camPos;
    float dist = length(rel);
    if (haze > 0.0 && useDepth) {
        // heat haze: hot air over the ground wobbles the far distance, strongest just above the horizon
        float k = haze * smoothstep(50.0, 380.0, dist) * smoothstep(0.1, -0.01, rel.y / max(dist, 1.0));
        vec2 q = uv * vec2(70.0, 160.0) + vec2(0.0, time * 3.2);
        uv += (vec2(VN(q), VN(q + 7.3)) - 0.5) * 0.0045 * k;
    }
    if (exhaust.w > 0.0) {
        // shimmer of hot exhaust gas just behind the tailpipe
        vec2 d = (uv - exhaust.xy) * asp;
        d.y -= exhaust.z * 0.5;
        float m = exp(-dot(d, d) / (exhaust.z * exhaust.z));
        vec2 q = uv * vec2(180.0, 120.0) + vec2(0.0, -time * 7.0);
        uv += (vec2(VN(q), VN(q + 3.7)) - 0.5) * 0.007 * m * exhaust.w;
    }
    vec3 col;
    if (taaOn > 0.5) {
        // resolved image: a light unsharp mask restores crispness, and a touch of lateral chromatic aberration
        // towards the corners, like a real lens
        vec2 ca = (uv - 0.5) * dot(uv - 0.5, uv - 0.5) * 0.006;
        col = vec3(texture(texture0, uv + ca).r, texture(texture0, uv).g, texture(texture0, uv - ca).b);
        vec3 nb = texture(texture0, uv + vec2(px.x, 0.0)).rgb + texture(texture0, uv - vec2(px.x, 0.0)).rgb +
                  texture(texture0, uv + vec2(0.0, px.y)).rgb + texture(texture0, uv - vec2(0.0, px.y)).rgb;
        vec3 tc = col / (1.0 + col), tn = nb * 0.25 / (1.0 + nb * 0.25);
        tc = clamp(tc + (tc - tn) * 0.2, 0.0, 0.999);
        col = tc / (1.0 - tc);
    } else {
        col = Fxaa(uv, px);
    }
    // camera motion blur and depth of field share one gather
    vec2 vel = vec2(0.0);
    if (motionBlur > 0.0 && useDepth) {
        vec3 pw = wp;
        if (trackObj.w > 0.0 && distance(wp, trackObj.xyz) < trackObj.w) pw -= trackDelta;
        vec4 pp = prevVP * vec4(pw, 1.0);
        if (pp.w > 0.01) {
            vec2 puv = pp.xy / pp.w * 0.5 + 0.5;
            vel = (uv - puv) * motionBlur;
            float vl = length(vel);
            if (vl > 0.045) vel *= 0.045 / vl;
        }
    }
    float coc = 0.0;
    if (dof.y > 0.0 && useDepth) coc = clamp(abs(1.0 - dof.x / max(dist, 0.1)) * dof.y, 0.0, 1.0) * dof.z;
    if (coc > 0.6 || length(vel * resolution) > 1.2) {
        vec3 acc = col;
        float jit = H21(uv * resolution);
        for (int i = 0; i < 12; ++i) {
            float fi = float(i) + 0.5;
            float r = sqrt(fi / 12.0) * coc;
            float a = fi * 2.39996 + jit * 6.283;
            vec2 o = vec2(cos(a), sin(a)) * r * px + vel * ((fi + jit - 0.5) / 12.0 - 0.5);
            acc += texture(texture0, uv + o).rgb;
        }
        col = acc / 13.0;
    }
    if (ssrWet > 0.0 && useDepth && dist < 120.0) {
        // screen-space reflections on wet, level ground: march the mirrored view ray through the depth buffer
        vec3 pr = WorldAt(uv + vec2(px.x * 2.0, 0.0)), pu = WorldAt(uv + vec2(0.0, px.y * 2.0));
        vec3 nrm = normalize(cross(pr - wp, pu - wp));
        if (nrm.y < 0.0) nrm = -nrm;
        if (nrm.y > 0.94) {
            vec3 vd = normalize(rel);
            vec3 rd = reflect(vd, vec3(0.0, 1.0, 0.0));
            float jit = H21(uv * resolution);
            vec3 hitC = vec3(0.0);
            float hit = 0.0;
            float stepL = 0.35 + dist * 0.02;
            vec3 rp = wp + rd * stepL * jit;
            for (int i = 0; i < 20; ++i) {
                rp += rd * stepL;
                stepL *= 1.18;
                vec4 c = curVPJ * vec4(rp, 1.0);
                if (c.w <= 0.01) break;
                vec2 su = c.xy / c.w * 0.5 + 0.5;
                if (su.x < 0.0 || su.x > 1.0 || su.y < 0.0 || su.y > 1.0) break;
                vec3 sw = WorldAt(su);
                float dr = distance(rp, camPos), ds = distance(sw, camPos);
                if (dr > ds && dr - ds < stepL * 1.5 + 0.3) {
                    hitC = texture(texture0, su).rgb;
                    vec2 e = abs(su - 0.5) * 2.0;
                    hit = (1.0 - smoothstep(0.75, 1.0, max(e.x, e.y))) * (1.0 - float(i) / 20.0);
                    break;
                }
            }
            float fres = 0.04 + 0.96 * pow(1.0 - max(-vd.y, 0.0), 5.0);
            float k = ssrWet * hit * clamp(fres * 1.6 + 0.1, 0.0, 0.8) * (1.0 - smoothstep(60.0, 120.0, dist));
            col = mix(col, hitC * 0.9, k);
        }
    }
    if (aoOn > 0.0) {
        // ambient occlusion, lightly blurred
        // four bilinear taps between texels cover a 4x4 block of the half-res AO
        vec4 aq = (texture(aoTex, uv + aoTexel * vec2(1.0, 1.0)) + texture(aoTex, uv + aoTexel * vec2(-1.0, 1.0)) +
                   texture(aoTex, uv + aoTexel * vec2(1.0, -1.0)) + texture(aoTex, uv + aoTexel * vec2(-1.0, -1.0))) * 0.25;
        col *= mix(1.0, aq.r, aoOn);
        // bounced light: colour bleeding from sunlit surfaces nearby (a red car tints the road, grass greens a wall)
        vec3 gi = aq.gba / max(1.0 - aq.gba, vec3(0.05));
        float lc = dot(col, vec3(0.299, 0.587, 0.114));
        col += gi * aoOn * 0.22 * (0.35 + 0.65 * clamp(1.0 - lc * 1.5, 0.0, 1.0));
    }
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
    vec3 bloom = vec3(0.0);
    if (bloomOn > 0.0) {
        bloom = texture(bloomTex, uv).rgb * bloomOn;
    } else {
        for (int i = 0; i < 8; ++i) {
            float a = float(i) * 0.785398;
            vec2 o = vec2(cos(a), sin(a)) * px * 9.0;
            vec3 t1 = texture(texture0, uv + o).rgb;
            vec3 t2 = texture(texture0, uv + o * 2.6).rgb;
            bloom += max(t1 - 0.78, 0.0) + max(t2 - 0.78, 0.0) * 0.6;
        }
        bloom *= 0.11;
    }
    col += bloom;
    float sunLit = 0.0;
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
        vec2 dv = (uv - sunUV.xy) * asp;
        float d = length(dv);
        sunLit = vis * exp(-d * 2.2);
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
    // light shafts: march toward the sun and gather the bright sky showing between trees and ridges
    if (sunUV.z > 0.5 && rays > 0.0) {
        vec2 dir = (sunUV.xy - uv);
        float dl = length(dir);
        float acc = 0.0, w = 1.0;
        float jit = fract(sin(dot(uv * resolution, vec2(12.9898, 78.233))) * 43758.5453);
        for (int i = 0; i < 12; ++i) {
            vec2 q = uv + dir * ((float(i) + jit) / 12.0);
            if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) break;
            acc += smoothstep(0.72, 0.95, dot(texture(texture0, q).rgb, vec3(0.333))) * w;
            w *= 0.89;
        }
        float edge = smoothstep(-0.3, 0.1, min(min(sunUV.x, 1.0 - sunUV.x), min(sunUV.y, 1.0 - sunUV.y)));
        col += sunTint * acc / 12.0 * exp(-dl * 1.6) * rays * edge * 0.9;
    }
    if (lensDirt > 0.0) {
        // the smudges only show where strong light hits the lens
        float light = dot(bloom, vec3(0.333)) * 14.0 + sunLit * 1.4;
        col += LensDirt(fragTexCoord) * lensDirt * light * (sunTint * 0.5 + vec3(0.45));
    }
    if (drop.w > 0.0) col = col * (1.0 - 0.08 * drop.w) + vec3(drop.z * 0.7);
    if (wiperOn > 0.5) {
        // the blade itself, a dark arm sweeping across the bottom of the screen
        vec2 piv = vec2(0.32, -0.2);
        vec2 d = (uv - piv) * asp;
        float a = WiperAngle(time);
        vec2 ax = vec2(sin(a), cos(a));
        float along = dot(d, ax), across = abs(d.x * ax.y - d.y * ax.x);
        float blade = step(0.15, along) * step(along, 0.95) * smoothstep(0.011, 0.006, across);
        col = mix(col, vec3(0.02), blade);
    }
    // grading: filmic curve, warm highlights and slightly cool shadows
    float adapt = 1.0;
    if (autoExp > 0.0) {
        // eye adaptation: dark forests open up, bright snow and sky stop down (only part of the way, like an eye)
        float avgL = exp2(texture(lumTex, vec2(0.5)).r * 16.0 - 9.0);
        adapt = mix(1.0, clamp(pow(0.30 / avgL, 0.45), 0.62, 1.7), autoExp);
    }
    col = col * 1.08 * exposure * adapt;
    float lum0 = dot(col, vec3(0.299, 0.587, 0.114));
    col *= mix(vec3(0.96, 0.99, 1.05), vec3(1.05, 1.0, 0.93), smoothstep(0.15, 0.8, lum0));
    // ACES filmic reference transform (fitted RRT + ODT): saturated highlights roll off to white the way film does
    const mat3 acesIn = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
    const mat3 acesOut = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
    vec3 av = acesIn * (col * 2.0);
    av = (av * (av + 0.0245786) - 0.000090537) / (av * (0.983729 * av + 0.4329510) + 0.238081);
    col = clamp(acesOut * av, 0.0, 1.0);
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(l), col, 1.03 - desaturate);
    col = mix(col, col * vec3(1.03, 1.0, 0.96), 0.5);
    int fm = int(filterMode + 0.5);
    float vigK = 0.72;
    if (fm == 1) { l = dot(col, vec3(0.299, 0.587, 0.114)); col = clamp((vec3(l) - 0.5) * 1.18 + 0.52, 0.0, 1.0); vigK = 0.6; }
    else if (fm == 2) { l = dot(col, vec3(0.299, 0.587, 0.114)); col = vec3(l) * vec3(1.08, 0.93, 0.72) + vec3(0.05, 0.03, 0.0); vigK = 0.58; }
    else if (fm == 3) { l = dot(col, vec3(0.299, 0.587, 0.114)); col = clamp((mix(vec3(l), col, 1.45) - 0.5) * 1.08 + 0.5, 0.0, 1.0); }
    else if (fm == 4) { col = mix(col * vec3(0.9, 1.0, 1.1), vec3(dot(col, vec3(0.333))), 0.25) + vec3(0.0, 0.01, 0.03); }
    else if (fm == 5) { col = (col * 0.86 + vec3(0.08, 0.06, 0.04)) * vec3(1.06, 1.0, 0.86); vigK = 0.62; }
    // vignette
    float vig = smoothstep(0.95, 0.35, length((uv - 0.5) * vec2(1.25, 1.0)));
    col *= mix(vigK, 1.0, vig);
    col = mix(col, vec3(0.7, 0.05, 0.02), flash * (1.0 - vig) * 0.7);
    // grain
    float g = fract(sin(dot(uv * resolution + time * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
    col += (g - 0.5) * (fm == 2 || fm == 5 ? 0.05 : 0.018);
    finalColor = vec4(col, 1.0);
}
)";

// ---- bloom: a chain of half-size levels. Down: 13-tap filter (the first level also keeps only the bright part
// of the image, with a soft knee). Up: a 3x3 tent added onto the next larger level. Texture coordinates come from
// gl_FragCoord, so every target keeps the scene's own orientation.
inline const char* kBloomDownFS = R"(uniform sampler2D src;
uniform vec2 srcTexel;
uniform vec2 outSize;
uniform float prefilter;
uniform float threshold;
out vec4 finalColor;
vec3 S(vec2 uv) { return texture(src, uv).rgb; }
void main() {
    vec2 uv = gl_FragCoord.xy / outSize;
    vec2 t = srcTexel;
    vec3 a = S(uv + t * vec2(-2.0, 2.0)), b = S(uv + t * vec2(0.0, 2.0)), c = S(uv + t * vec2(2.0, 2.0));
    vec3 d = S(uv + t * vec2(-2.0, 0.0)), e = S(uv), f = S(uv + t * vec2(2.0, 0.0));
    vec3 g = S(uv + t * vec2(-2.0, -2.0)), h = S(uv + t * vec2(0.0, -2.0)), i = S(uv + t * vec2(2.0, -2.0));
    vec3 j = S(uv + t * vec2(-1.0, 1.0)), k = S(uv + t * vec2(1.0, 1.0)), l = S(uv + t * vec2(-1.0, -1.0)), m = S(uv + t * vec2(1.0, -1.0));
    vec3 col = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
    if (any(isnan(col)) || any(isinf(col))) col = vec3(0.0);
    col = max(col, vec3(0.0));
    if (prefilter > 0.5) {
        float br = max(col.r, max(col.g, col.b));
        float knee = threshold * 0.5;
        float soft = clamp(br - threshold + knee, 0.0, 2.0 * knee);
        soft = soft * soft / (4.0 * knee + 1e-4);
        col *= max(soft, br - threshold) / max(br, 1e-4);
        col = min(col, vec3(24.0));
    }
    finalColor = vec4(col, 1.0);
}
)";

inline const char* kBloomUpFS = R"(uniform sampler2D src;
uniform vec2 srcTexel;
uniform vec2 outSize;
out vec4 finalColor;
void main() {
    vec2 uv = gl_FragCoord.xy / outSize;
    vec2 t = srcTexel;
    vec3 c = texture(src, uv).rgb * 4.0;
    c += (texture(src, uv + vec2(t.x, 0.0)).rgb + texture(src, uv - vec2(t.x, 0.0)).rgb +
          texture(src, uv + vec2(0.0, t.y)).rgb + texture(src, uv - vec2(0.0, t.y)).rgb) * 2.0;
    c += texture(src, uv + t).rgb + texture(src, uv - t).rgb + texture(src, uv + vec2(t.x, -t.y)).rgb + texture(src, uv + vec2(-t.x, t.y)).rgb;
    finalColor = vec4(c / 16.0, 1.0);
}
)";

// ---- screen-space ambient occlusion at half resolution: positions rebuilt from the depth buffer, a rotated
// hemisphere kernel around the reconstructed normal. Creases, contact under cars and props, the inside of
// tree crowns and the foot of every wall darken the way bounced light would.
inline const char* kAoFS = R"(uniform sampler2D depthTex;
uniform mat4 invVP;
uniform mat4 vp;
uniform vec3 camPos;
uniform vec2 outSize;
uniform vec2 depthTexel;
uniform int samples;
uniform sampler2D sceneTex;   // lit scene colour: bounce light picks up the colour of nearby surfaces
uniform vec3 sunDir;
out vec4 finalColor;
vec3 W(vec2 uv) {
    float z = texture(depthTex, uv).r;
    vec4 w = invVP * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
    return w.xyz / w.w;
}
const vec3 K[12] = vec3[12](vec3(0.53, 0.18, 0.42), vec3(-0.27, 0.44, 0.31), vec3(-0.51, -0.33, 0.22), vec3(0.17, -0.58, 0.35),
                            vec3(0.71, -0.21, 0.55), vec3(-0.12, 0.83, 0.38), vec3(-0.78, 0.09, 0.51), vec3(0.24, -0.15, 0.93),
                            vec3(0.38, 0.69, 0.12), vec3(-0.61, -0.62, 0.41), vec3(0.88, 0.31, 0.27), vec3(-0.05, -0.37, 0.66));
void main() {
    vec2 uv = gl_FragCoord.xy / outSize;
    float z = texture(depthTex, uv).r;
    if (z >= 0.99999) { finalColor = vec4(1.0); return; }
    vec3 p = W(uv);
    // normal from neighbours two texels away (one texel apart, quantised depth can give equal rows)
    vec2 o = depthTexel * 2.0;
    vec3 pr = W(uv + vec2(o.x, 0.0)), pl = W(uv - vec2(o.x, 0.0));
    vec3 pu = W(uv + vec2(0.0, o.y)), pd = W(uv - vec2(0.0, o.y));
    vec3 dx = distance(pr, p) < distance(p, pl) ? pr - p : p - pl;
    vec3 dy = distance(pu, p) < distance(p, pd) ? pu - p : p - pd;
    vec3 cn = cross(dx, dy);
    vec3 n = dot(cn, cn) > 1e-10 ? normalize(cn) : vec3(0.0, 1.0, 0.0);
    if (dot(n, camPos - p) < 0.0) n = -n;
    float dist = distance(p, camPos);
    float R = clamp(0.45 + dist * 0.018, 0.45, 2.6);
    // interleaved 4x4 rotations: the post pass's 4x4 blur averages the pattern away completely
    ivec2 ip = ivec2(mod(gl_FragCoord.xy, 4.0));
    const float B[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    float ang = (B[ip.y * 4 + ip.x] + 0.5) / 16.0 * 6.2832;
    vec3 ref = abs(n.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(ref, n)), t2 = cross(n, t1);
    float ca = cos(ang), sa = sin(ang);
    float occ = 0.0, cnt = 0.0;
    vec3 gi = vec3(0.0);
    for (int i = 0; i < 12; ++i) {
        if (i >= samples) break;
        vec3 k = K[i];
        vec2 r = vec2(k.x * ca - k.y * sa, k.x * sa + k.y * ca);
        float sc = (float(i) + 1.0) / float(samples);
        sc = 0.2 + 0.8 * sc * sc;
        vec3 sp = p + (t1 * r.x + t2 * r.y + n * (k.z + 0.2)) * R * sc;
        vec4 c = vp * vec4(sp, 1.0);
        if (c.w <= 0.01) continue;
        vec2 su = c.xy / c.w * 0.5 + 0.5;
        if (su.x < 0.0 || su.x > 1.0 || su.y < 0.0 || su.y > 1.0) continue;
        vec3 q = W(su);
        float ds = distance(sp, camPos), dq = distance(q, camPos);
        float range = smoothstep(0.0, 1.0, R / max(abs(dist - dq), 1e-3));
        // the bias grows with distance: depth precision falls off with the square of it
        occ += (dq < ds - max(0.12 * R, dist * 0.008 + dist * dist * 0.0004)) ? range : 0.0;
        cnt += 1.0;
        // one bounce of indirect light: the surface found at the sample lights this point by how much it faces it
        vec3 dqp = q - p;
        float lq = length(dqp);
        if (lq > 0.05 && lq < R * 2.5) {
            float wgi = max(dot(n, dqp / lq), 0.0) * (1.0 - lq / (R * 2.5));
            gi += min(texture(sceneTex, su).rgb, vec3(4.0)) * wgi;
        }
    }
    float ao = 1.0 - occ / max(cnt, 1.0);
    // contact shadows: a short ray towards the sun through the depth buffer catches the small shadows the
    // shadow map is too coarse for (stones, kerbs, grass clumps, the gap under a car, window frames)
    float cs = 1.0;
    if (dot(n, sunDir) > 0.05 && dist < 70.0) {
        float len = clamp(0.25 + dist * 0.012, 0.25, 1.1);
        float jit = (B[(ip.y * 4 + ip.x + 5) % 16] + 0.5) / 16.0;
        for (int j = 0; j < 8; ++j) {
            vec3 sp = p + n * 0.03 * (1.0 + dist * 0.05) + sunDir * len * (float(j) + jit) / 8.0;
            vec4 c = vp * vec4(sp, 1.0);
            if (c.w <= 0.01) break;
            vec2 su = c.xy / c.w * 0.5 + 0.5;
            if (su.x < 0.0 || su.x > 1.0 || su.y < 0.0 || su.y > 1.0) break;
            vec3 q = W(su);
            float ds = distance(sp, camPos), dq = distance(q, camPos);
            float th = ds - dq;
            if (th > 0.02 + dist * 0.002 && th < 0.6) { cs = 0.0; break; }
        }
        cs = mix(cs, 1.0, smoothstep(40.0, 70.0, dist));
    }
    ao = mix(ao, 1.0, smoothstep(90.0, 160.0, dist));
    gi = gi / max(cnt, 1.0) * (1.0 - smoothstep(60.0, 120.0, dist));
    finalColor = vec4(ao * ao * mix(1.0, cs, 0.55), gi / (1.0 + gi));
}
)";


// ---- temporal anti-aliasing: every frame is drawn with a different sub-pixel offset; the previous result is
// reprojected through the depth buffer, clamped to the colours around the pixel (no ghosts) and blended in.
// Edges, leaves, fences and thin poles resolve to smooth, stable lines instead of crawling stair steps.
inline const char* kTaaFS = R"(uniform sampler2D curTex;
uniform sampler2D histTex;
uniform sampler2D depthTex;
uniform mat4 invVP;      // jittered, as the depth was drawn
uniform mat4 curVP;      // without jitter
uniform mat4 prevVP;     // previous frame, without jitter
uniform vec2 outSize;
uniform vec2 texel;
uniform vec4 trackObj;
uniform vec3 trackDelta;
uniform float reset;
out vec4 finalColor;
vec3 Tm(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }       // tone-weighted: bright glints don't flicker
vec3 ITm(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-3); }
vec3 YCoCg(vec3 c) { return vec3(0.25 * c.r + 0.5 * c.g + 0.25 * c.b, 0.5 * c.r - 0.5 * c.b, -0.25 * c.r + 0.5 * c.g - 0.25 * c.b); }
vec3 RGB(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
vec3 S(vec2 uv) { vec3 c = texture(curTex, uv).rgb; if (any(isnan(c))) c = vec3(0.0); return YCoCg(Tm(max(c, vec3(0.0)))); }
// 5-tap Catmull-Rom history sample: sharper than bilinear, so the image does not go soft over time
vec3 Hist(vec2 uv) {
    vec2 size = outSize;
    vec2 sp = uv * size;
    vec2 tc = floor(sp - 0.5) + 0.5;
    vec2 f = sp - tc;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
    vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
    vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
    vec2 w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2;
    vec2 o12 = w2 / w12;
    vec2 t0 = (tc - 1.0) / size, t3 = (tc + 2.0) / size, t12 = (tc + o12) / size;
    vec3 r = texture(histTex, vec2(t12.x, t0.y)).rgb * w12.x * w0.y +
             texture(histTex, vec2(t0.x, t12.y)).rgb * w0.x * w12.y +
             texture(histTex, t12).rgb * w12.x * w12.y +
             texture(histTex, vec2(t3.x, t12.y)).rgb * w3.x * w12.y +
             texture(histTex, vec2(t12.x, t3.y)).rgb * w12.x * w3.y;
    float wsum = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
    return max(r / wsum, vec3(0.0));
}
void main() {
    vec2 uv = gl_FragCoord.xy / outSize;
    vec3 c = S(uv);
    if (reset > 0.5) { finalColor = vec4(ITm(RGB(c)), 1.0); return; }
    // neighbourhood statistics, and the closest depth around the pixel (edges reproject with the front object)
    vec3 m1 = c, m2 = c * c, mn = c, mx = c;
    float zc = texture(depthTex, uv).r;
    vec2 best = uv;
    for (int i = 0; i < 8; ++i) {
        vec2 o = vec2(float(i % 3) - 1.0, float(i / 3) - 1.0);
        if (i >= 4) o = vec2(float((i + 1) % 3) - 1.0, float((i + 1) / 3) - 1.0);
        vec2 q = uv + o * texel;
        vec3 s = S(q);
        m1 += s; m2 += s * s; mn = min(mn, s); mx = max(mx, s);
        float z = texture(depthTex, q).r;
        if (z < zc) { zc = z; best = q; }
    }
    m1 /= 9.0; m2 /= 9.0;
    vec3 sd = sqrt(max(m2 - m1 * m1, vec3(0.0)));
    vec4 w = invVP * vec4(best * 2.0 - 1.0, zc * 2.0 - 1.0, 1.0);
    vec3 wp = w.xyz / w.w;
    vec3 pw = wp;
    if (trackObj.w > 0.0 && distance(wp, trackObj.xyz) < trackObj.w) pw -= trackDelta;
    vec4 cc = curVP * vec4(wp, 1.0), pc = prevVP * vec4(pw, 1.0);
    vec2 vel = (pc.w > 0.01 && cc.w > 0.01) ? (cc.xy / cc.w - pc.xy / pc.w) * 0.5 : vec2(0.0);
    vec2 huv = uv - vel;
    if (huv.x < 0.0 || huv.x > 1.0 || huv.y < 0.0 || huv.y > 1.0) { finalColor = vec4(ITm(RGB(c)), 1.0); return; }
    vec3 h = YCoCg(Tm(Hist(huv)));
    // variance clip towards the neighbourhood mean, then the hard min / max box
    vec3 lo = max(mn, m1 - sd * 1.25), hi = min(mx, m1 + sd * 1.25);
    vec3 dir = h - m1;
    vec3 ext = (hi - lo) * 0.5 + 1e-4;
    vec3 un = abs(dir / ext);
    float mu = max(un.x, max(un.y, un.z));
    if (mu > 1.0) h = m1 + dir / mu;
    h = clamp(h, mn, mx);
    // fast motion keeps more of the new frame (less smear); still pixels converge to a clean image
    float speed = length(vel * outSize);
    float a = mix(0.085, 0.3, clamp(speed / 24.0, 0.0, 1.0));
    vec3 r = mix(h, c, a);
    finalColor = vec4(ITm(RGB(r)), 1.0);
}
)";

// ---- eye adaptation: the log-average brightness of the frame, blended into a 1x1 target over time
inline const char* kLumFS = R"(uniform sampler2D src;
uniform float rate;
out vec4 finalColor;
void main() {
    float acc = 0.0, wsum = 0.0;
    for (int y = 0; y < 8; ++y)
        for (int x = 0; x < 12; ++x) {
            vec2 uv = (vec2(float(x), float(y)) + 0.5) / vec2(12.0, 8.0);
            // the centre of the picture counts more than the corners
            float w = 1.0 - 0.6 * length((uv - vec2(0.5, 0.45)) * vec2(1.2, 1.6));
            vec3 c = texture(src, uv).rgb;
            float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
            acc += log2(clamp(l, 0.004, 64.0)) * w;
            wsum += w;
        }
    float e = (acc / wsum + 9.0) / 16.0;   // log2 range -9..7 stored as 0..1
    finalColor = vec4(vec3(e), rate);
}
)";

// Prepends the right #version line: GLSL 330 on desktop GL, GLSL ES 300 on OpenGL ES 3 (Android).
inline std::string Build(const char* body, bool gles, bool fragment) {
    std::string h = gles ? "#version 300 es\nprecision highp float;\n" : "#version 330\n";
    if (gles && fragment) h += "precision highp sampler2D;\n";
    return h + body;
}

}  // namespace rally::shaders
