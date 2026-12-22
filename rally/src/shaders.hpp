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
uniform vec4 carDents[8]; // impact dents: local point on the shell (xyz) and depth in metres (w)
uniform float swayTime;   // > 0 while drawing foliage that moves in the wind (vertex alpha < 1 marks swaying tips)
uniform float grassMode;  // 1 = the dense grass patch around the camera: blades are planted on the terrain here
uniform vec4 grassInfo;   // xy = patch origin (world xz), z = fade-out radius, w = density
uniform sampler2D groundTex;  // terrain grid: height, distance to the road, grass amount
uniform sampler2D groundCol;  // terrain colour
uniform vec4 groundInfo;  // x = grid half size, y = cell, z = cells per side, w = road half width
out vec3 fragLocal;
out vec3 fragPosition;
out vec2 fragTexCoord;
out vec4 fragColor;
out vec3 fragNormal;
out vec4 fragAffine;      // (uv, world xz) * w  -> divided per pixel = screen-space affine mapping
out float fragW;
out vec3 vertLight;
out float vertFog;
vec3 GroundAt(vec2 xz) {
    // the grid holds full-precision floats, which are not filtered: bilinear by hand
    vec2 f = clamp((xz + groundInfo.x) / groundInfo.y, vec2(0.0), vec2(groundInfo.z - 1.001));
    ivec2 i = ivec2(floor(f));
    vec2 t = f - vec2(i);
    vec3 a = texelFetch(groundTex, i, 0).rgb, b = texelFetch(groundTex, i + ivec2(1, 0), 0).rgb;
    vec3 c = texelFetch(groundTex, i + ivec2(0, 1), 0).rgb, d = texelFetch(groundTex, i + ivec2(1, 1), 0).rgb;
    return mix(mix(a, b, t.x), mix(c, d, t.x), t.y);
}
void main() {
    vec3 p = vertexPosition;
    fragColor = vertexColor;
    vec2 texc = vertexTexCoord;
    vec3 nrmIn = vertexNormal;
    if (grassMode > 0.5) {
        // a blade of the grass patch: its root (texcoord) is placed on the terrain grid. Clumps thin out with
        // distance and where the ground is dirt, rock or road; each root gets its own turn, height and lean
        vec2 root = grassInfo.xy + vertexTexCoord;
        vec3 g = GroundAt(root);
        float rnd = fract(sin(dot(floor(root * 23.0), vec2(12.9898, 78.233))) * 43758.5453);
        float rnd2 = fract(rnd * 31.17 + 0.13);
        float camD = length(root - viewPos.xz);
        float fadeR = grassInfo.z;
        float dens = g.z * grassInfo.w * (1.0 - smoothstep(fadeR * 0.5, fadeR, camD));
        float keep = step(rnd, dens) * step(groundInfo.w + 0.4, g.y);
        if (grassInfo.w < 0.0) { keep = 1.0; dens = 1.0; }
        // the last clumps before the fade shrink into the ground instead of popping
        float grow = smoothstep(0.0, 0.12, dens - rnd) * keep;
        float ang = rnd2 * 6.2832;
        float ca = cos(ang), sa = sin(ang);
        vec3 off = vec3(ca * p.x - sa * p.z, p.y, sa * p.x + ca * p.z);
        off.y *= (0.55 + 0.75 * fract(rnd * 57.3)) * grow;
        // far blades get wider so they still cover a pixel or two instead of shimmering away to nothing
        off.xz *= grow * (1.0 + camD * 0.012);
        p = vec3(root.x, g.x - 0.03, root.y) + off;
        // follow the slope along the card, so clumps sit in a hillside instead of cutting through it
        float gx = GroundAt(root + vec2(0.6, 0.0)).x - g.x, gz = GroundAt(root + vec2(0.0, 0.6)).x - g.x;
        p.y += (gx * off.x + gz * off.z) / 0.6;
        texc = vertexNormal.xy + 2.0;
        nrmIn = normalize(vec3(-gx / 0.6 + (rnd2 - 0.5) * 0.35, 1.0, -gz / 0.6 + (rnd - 0.5) * 0.35));
        // colour: the ground's own colour, darker at the root, lighter and a touch yellower at the tip
        vec2 uvc = (clamp((root + groundInfo.x) / groundInfo.y, vec2(0.0), vec2(groundInfo.z - 1.0)) + 0.5) / groundInfo.z;
        vec3 gc = texture(groundCol, uvc).rgb;
        float tip = clamp(vertexPosition.y / 0.45, 0.0, 1.0);
        vec3 tint = vec3(0.92 + 0.16 * vertexColor.r, 1.0, 0.9 + 0.16 * vertexColor.b);
        fragColor.rgb = gc * tint * mix(0.95, 2.0, tip) * (0.78 + 0.44 * vertexColor.g) * mix(vec3(1.0), vec3(1.08, 1.04, 0.8), tip * rnd2 * 0.6);
        if (grassInfo.w < 0.0) fragColor.rgb = vec3(1.0, 0.0, 0.0);
    }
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
        // the dent field: each hit presses a round dent with a creased rim into the panel it struck, pushing the
        // metal in towards the middle of the car; the normal follows the slope so the dent catches the light
        vec3 bend = vec3(0.0);
        for (int i = 0; i < 8; ++i) {
            vec4 d = carDents[i];
            if (d.w <= 0.0) continue;
            vec3 rel = p - d.xyz;
            float r = 0.22 + d.w * 2.2;
            float q = dot(rel, rel) / (r * r);
            if (q > 4.0) continue;
            vec3 inward = -normalize(vec3(d.x / 0.92, (d.y - 0.25) / 0.7 * 0.6, d.z / 2.15));
            float crease = 1.0 + 0.22 * sin(sqrt(q) * 9.0 + d.x * 13.0 + d.z * 7.0);
            float f = d.w * exp(-q) * crease;
            p += inward * f;
            bend += (-2.0 * f / (r * r)) * rel * max(0.0, -dot(inward, nrmIn) + 0.3);
        }
        bend -= nrmIn * dot(bend, nrmIn);
        nrmIn = normalize(nrmIn + bend);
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
    fragTexCoord = texc;
    fragNormal = normalize(vec3(matNormal * vec4(nrmIn, 0.0)));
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
    fragAffine = vec4(texc, fragPosition.xz) * clip.w;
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
uniform vec4 carWx;        // weathering: x = body wetness, y = how fresh (wet) the mud is, z = dust settled on top, w = drying time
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
uniform float cityGround;  // 1 = city streets (2 = after dark): grey ground and pavements are laid slabs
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
uniform sampler2D photoN0; // the scans' surface detail: normal x / y, roughness, ambient occlusion
uniform sampler2D photoN1;
uniform sampler2D photoN2;
uniform sampler2D photoN3;
uniform float photoNOn;
uniform vec4 photoDepth;   // relief depth of each scan in metres (parallax occlusion)
uniform vec3 rockTone;     // the stage's rock colour: boulders take the rock scan
uniform samplerCube envMap; // reflection probe: the surroundings around the player's car
uniform vec3 envInfo;      // x = probe valid, y = its smallest mip level, z = 1 while drawing the probe itself
uniform float quality;     // graphics preset 0..3
uniform float matTags;     // 1 = vertex alpha marks a material (car parts: chrome, carbon, metal, tyres)
uniform vec4 lPos[24];     // local lights near the eye: position, range
uniform vec4 lCol[24];     // colour * intensity
uniform vec4 lDir[24];     // facing of a one-sided light (w = 1), e.g. tail lamps light the road behind, not the cabin
uniform int lCount;
out vec4 finalColor;
const mat2 kRot = mat2(0.8, -0.6, 0.6, 0.8);
// what the surroundings look like in direction R, blurred for a rough surface (0 mirror .. 1 matte)
vec3 EnvRefl(vec3 R, float rough) { return textureLod(envMap, R, clamp(rough, 0.0, 1.0) * max(envInfo.y - 1.5, 0.0)).rgb; }
// light arriving from around a surface facing n: the probe's two smallest levels (a smooth average per direction)
vec3 EnvIrr(vec3 n) { return textureLod(envMap, n, max(envInfo.y - 1.0, 0.0)).rgb * 0.6 + textureLod(envMap, n, max(envInfo.y - 2.0, 0.0)).rgb * 0.4; }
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
// the scan's surface detail at the same place: xy = slope of the surface along the projection's two axes (metres
// per metre, from the GL normal map; image rows run top-down, so v is flipped), z roughness, w ambient occlusion
vec4 PhotoNT(sampler2D s, vec2 p, float tile, vec2 gx, vec2 gy) {
    vec4 t = textureGrad(s, p * tile, gx * tile, gy * tile);
    vec2 nxy = t.xy * 2.0 - 1.0;
    float nz = sqrt(max(1.0 - dot(nxy, nxy), 0.05));
    return vec4(-nxy.x / nz, nxy.y / nz, t.z, t.w);
}
// both maps with the anti-tiling blend of PhotoAT (the rotated copy's slope is turned back into the plane's axes)
vec4 PhotoATN(sampler2D s, sampler2D sn, vec2 p, float tile, vec2 gx, vec2 gy, float k, out vec4 det) {
    vec4 a = PhotoT(s, p, tile, gx, gy);
    float t2 = tile * 0.43;
    vec2 q = kRot * p * t2 + vec2(0.37, 0.71);
    vec4 b = textureGrad(s, q, kRot * gx * t2, kRot * gy * t2);
    float w = smoothstep(-0.12, 0.12, b.a - a.a + (k - 0.5) * 0.9);
    det = vec4(0.0, 0.0, 0.7, 1.0);
    if (photoNOn > 0.5) {
        vec4 da = PhotoNT(sn, p, tile, gx, gy);
        vec4 tb = textureGrad(sn, q, kRot * gx * t2, kRot * gy * t2);
        vec2 nxy = tb.xy * 2.0 - 1.0;
        float nz = sqrt(max(1.0 - dot(nxy, nxy), 0.05));
        vec4 db = vec4(transpose(kRot) * vec2(-nxy.x / nz, nxy.y / nz), tb.z, tb.w);
        det = mix(da, db, w);
    }
    return mix(a, b, w);
}
// parallax occlusion: march the view ray down into the scan's height field (alpha = height) and return where it
// lands, as an offset in the projection plane (metres). vts = direction to the eye in the plane's frame (x, y along
// the projection axes, z out of the surface).
vec2 Parallax(sampler2D s, vec2 p, float tile, vec2 gx, vec2 gy, vec3 vts, float depthM, int steps) {
    vec2 dir = -vts.xy / max(vts.z, 0.25) * depthM;
    float stepD = 1.0 / float(steps);
    vec2 delta = dir * stepD;
    vec2 cur = p;
    float layer = 0.0;
    float d = 1.0 - PhotoT(s, cur, tile, gx, gy).a;
    float prevD = d, prevL = 0.0;
    for (int i = 0; i < 24; ++i) {
        if (i >= steps || layer >= d) break;
        prevD = d;
        prevL = layer;
        cur += delta;
        layer += stepD;
        d = 1.0 - PhotoT(s, cur, tile, gx, gy).a;
    }
    float a = d - layer, b = prevD - prevL;
    float t = clamp(a / (a - b + 1e-5), 0.0, 1.0);
    return mix(cur, cur - delta, t) - p;
}
int PomSteps(float dist) {
    if (quality < 1.5 || dist > 24.0) return 0;
    return quality > 2.5 ? (dist < 10.0 ? 20 : 10) : (dist < 10.0 ? 10 : 6);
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

// Interior mapping: a room behind a building window, traced in the pixel shader. The window quad's texture
// coordinates run 0..1 across it (offset by 4 + 2 * its id); the view ray is taken into that frame through the
// screen-space derivatives (so any window size works) and hits the room's back wall, side walls, floor or ceiling.
vec3 Interior(vec2 wuv, float id, vec3 n, vec3 v) {
    vec3 dpx = dFdx(fragPosition), dpy = dFdy(fragPosition);
    vec2 dux = dFdx(fragTexCoord), duy = dFdy(fragTexCoord);
    vec3 dp2 = cross(dpy, n), dp1 = cross(n, dpx);
    float det = dot(dpx, dp2);
    if (abs(det) < 1e-12) return vec3(0.02);
    vec3 gu = (dp2 * dux.x + dp1 * duy.x) / det;   // d(u)/d(world)
    vec3 gv = (dp2 * dux.y + dp1 * duy.y) / det;   // d(v)/d(world)
    vec3 rd = -v;                                   // eye to fragment
    float roomD = 3.8;                              // metres deep
    vec3 r = vec3(dot(rd, gu), dot(rd, gv), dot(rd, -n) / roomD);
    vec3 o = vec3(wuv, 0.0);
    r = sign(r) * max(abs(r), vec3(1e-5));
    vec3 tWall = (step(0.0, r) - o) / r;            // to the far plane on each axis
    float t = min(tWall.x, min(tWall.y, tWall.z));
    vec3 hp = o + r * t;
    float h1 = Hash3(vec3(id, 3.1, 7.7)), h2 = Hash3(vec3(id, 9.4, 1.3)), h3 = Hash3(vec3(id, 5.5, 2.9));
    vec3 wallC = mix(vec3(0.78, 0.74, 0.66), mix(vec3(0.62, 0.7, 0.72), vec3(0.8, 0.66, 0.56), h2), h1 * 0.8);
    vec3 c;
    if (t == tWall.y && r.y < 0.0) {
        // floor: boards or carpet
        c = h3 > 0.5 ? vec3(0.42, 0.3, 0.2) * (0.85 + 0.15 * step(0.5, fract(hp.x * 6.0))) : vec3(0.32, 0.33, 0.36);
    } else if (t == tWall.y) {
        c = vec3(0.86) * (1.0 - 0.6 * smoothstep(0.06, 0.0, length(hp.xz - vec2(0.5, 0.55)) - 0.05));   // ceiling, a lamp
        c += vec3(1.4, 1.2, 0.9) * smoothstep(0.08, 0.04, length(hp.xz - vec2(0.5, 0.55)));
    } else if (t == tWall.z) {
        // back wall: a sofa or desk along the bottom, a picture or shelf above, a door to one side
        c = wallC;
        float furn = step(hp.y, 0.28 + 0.1 * h2) * step(0.18 + 0.2 * h1, hp.x) * step(hp.x, 0.62 + 0.3 * h3);
        c = mix(c, mix(vec3(0.25, 0.22, 0.2), vec3(0.45, 0.2, 0.16), h3), furn);
        float pic = step(abs(hp.x - 0.3 - 0.4 * h2), 0.12) * step(abs(hp.y - 0.62), 0.1);
        c = mix(c, mix(vec3(0.2, 0.3, 0.4), vec3(0.6, 0.5, 0.3), h1), pic);
        float door = step(abs(hp.x - (h1 > 0.5 ? 0.88 : 0.12)), 0.08) * step(hp.y, 0.72);
        c = mix(c, c * 0.7, door);
    } else {
        // side walls: a little darker, a shelf now and then
        c = wallC * 0.82;
        c = mix(c, vec3(0.3, 0.24, 0.18), step(abs(hp.y - 0.45), 0.04) * step(0.3, hp.z) * step(h2, 0.6));
    }
    // light: daylight from the window falling off into the room, or at night a lamp in some rooms
    bool dark = cityGround > 1.5;
    float dayK = dark ? 0.0 : clamp(dot(skyAmbient, vec3(0.333)) * 3.0, 0.0, 1.0);
    float lit = step(h1 * 0.7 + h3 * 0.3, dark ? 0.52 : mix(0.12, 0.25, 1.0 - dayK));
    vec3 day = (skyAmbient * 1.2 + sunColor * 0.12) * mix(1.0, 0.35, hp.z) * (0.7 + 0.3 * (1.0 - hp.y));
    vec3 lamp = mix(vec3(1.0, 0.76, 0.48), vec3(0.95, 0.88, 0.78), step(0.6, h2)) * (0.55 + 0.5 * h3) * (1.0 - 0.4 * hp.z);
    vec3 tv = vec3(0.35, 0.5, 0.9) * 0.25 * (0.7 + 0.3 * sin(wtime * 7.0 + id));
    c *= mix(day * 0.55, lamp * lit + tv * step(0.85, h2) * (1.0 - lit) + vec3(0.015), 1.0 - dayK);
    if (id > 899.5) {
        // a shop: shelves of goods along the back and sides, warm ceiling lights, on all day
        float kindS = fract(id * 0.137), tone = Hash3(vec3(id, 1.7, 4.4));
        vec3 g;
        bool lay = t == tWall.y, bk = t == tWall.z;
        vec3 wallS = mix(vec3(0.72, 0.68, 0.6), mix(vec3(0.24, 0.32, 0.3), vec3(0.5, 0.3, 0.22), tone), step(0.45, Hash3(vec3(id, 6.1, 2.2))));
        if (kindS < 0.36) {
            // shelves of goods, one family of colours to a shop
            vec2 sp = bk ? hp.xy * vec2(21.0, 5.0) : hp.zy * vec2(18.0, 5.0);
            vec2 cellS = floor(sp), fs = fract(sp);
            float pk = Hash3(vec3(cellS, id));
            vec3 hueA = mix(vec3(0.62, 0.3, 0.2), vec3(0.24, 0.4, 0.5), tone), hueB = mix(vec3(0.78, 0.7, 0.5), vec3(0.5, 0.56, 0.42), tone);
            g = mix(hueA, hueB, pk) * (0.7 + 0.5 * Hash3(vec3(cellS.yx, id + 3.0)));
            g *= mix(0.12, 1.0, step(fs.y, 0.35 + 0.45 * pk) * step(0.12, fs.x) * step(0.12, pk));
            g = mix(g, vec3(0.34, 0.24, 0.15), step(0.9, fs.y));
        } else if (kindS < 0.7) {
            // a cafe: panelling to waist height, a counter, a menu board on the back wall
            g = mix(wallS, vec3(0.26, 0.18, 0.12) * (0.8 + 0.2 * step(0.08, fract((bk ? hp.x : hp.z) * 9.0))), step(hp.y, 0.36));
            if (bk) {
                g = mix(g, vec3(0.05, 0.055, 0.06) + 0.35 * step(0.6, fract(hp.y * 26.0)) * step(0.45, Noise3(vec3(hp.x * 60.0, floor(hp.y * 26.0), id))), step(abs(hp.x - 0.5), 0.28) * step(abs(hp.y - 0.66), 0.13));
                g = mix(g, vec3(0.2, 0.14, 0.1), step(hp.y, 0.3) * step(0.25, hp.x));
                g = mix(g, vec3(0.8, 0.78, 0.72), step(abs(hp.y - 0.31), 0.012) * step(0.25, hp.x));
            }
        } else {
            // a showroom: pale walls, a rail of clothes, a picture light
            g = mix(vec3(0.82, 0.8, 0.76), wallS, 0.3);
            float u = bk ? hp.x : hp.z, cl = floor(u * 34.0), hc = Hash3(vec3(cl, id, 1.0));
            float rail = step(abs(hp.y - 0.40), 0.16 + 0.03 * hc) * step(0.15, u) * step(u, 0.85);
            g = mix(g, mix(vec3(0.12, 0.13, 0.16), mix(vec3(0.55, 0.42, 0.32), vec3(0.3, 0.36, 0.44), tone), hc) * (0.7 + 0.3 * fract(u * 34.0)), rail);
        }
        c = lay ? (r.y < 0.0 ? mix(vec3(0.36, 0.26, 0.17), vec3(0.5), step(0.7, kindS)) : vec3(0.7) + vec3(3.0) * smoothstep(0.07, 0.03, length(fract(hp.xz * vec2(3.0, 2.0)) - 0.5) * 0.33)) : g;
        c *= (vec3(1.0, 0.84, 0.62) * mix(0.42, 0.75, 1.0 - dayK) + day * 0.18) * (0.6 + 0.4 * hp.y);
        return c;
    }
    // by day a room is far darker than the street: what shows is the blind, the curtain and the first metre or two
    c *= mix(1.0, 0.42, dayK);
    float bl = h2 < 0.45 ? h3 * 0.75 : 0.0;       // a roller blind drawn part way, or slats
    float blind = step(1.0 - bl, wuv.y);
    vec3 blC = mix(vec3(0.72, 0.69, 0.62), vec3(0.5, 0.52, 0.54), step(0.5, h1)) * (h1 > 0.75 ? 0.72 + 0.28 * step(0.3, fract(wuv.y * 34.0)) : 1.0);
    vec3 inL = day * 0.55 + lamp * lit * 0.6 * (1.0 - dayK) + vec3(0.02);
    float cur = smoothstep(0.14 + 0.08 * h3, 0.11 + 0.08 * h3, min(wuv.x, 1.0 - wuv.x)) * step(0.55, h2);
    c = mix(c, mix(vec3(0.7, 0.66, 0.6), vec3(0.5, 0.36, 0.3), h3) * inL * (0.8 + 0.2 * sin(wuv.x * 90.0)), cur);
    c = mix(c, blC * inL, blind);
    return c;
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

// laid paving: 60 x 40 cm slabs in running bond, each a slightly different tone, sanded joints, old stains
vec3 Paving(vec2 p, vec3 base, float dist, out float joint) {
    vec2 q = p / vec2(0.6, 0.4);
    float row = floor(q.y);
    q.x += 0.5 * mod(row, 2.0);
    vec2 id = floor(q), f = fract(q);
    vec2 w = max(fwidth(p / vec2(0.6, 0.4)), vec2(1e-4));
    vec2 e = min(f, 1.0 - f) * vec2(0.6, 0.4);
    float px = max(w.x * 0.6, w.y * 0.4);
    joint = (1.0 - smoothstep(0.004, 0.006 + px, min(e.x, e.y))) * clamp(0.012 / max(px, 0.012), 0.0, 1.0);
    float tone = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
    float near = 1.0 - smoothstep(18.0, 60.0, dist);
    float st = Noise3(vec3(p * 0.45, 3.0)) * 0.6 + Noise3(vec3(p * 1.9, 8.0)) * 0.4;
    vec3 c = base * mix(1.0, 0.90 + 0.18 * tone, near) * (0.84 + 0.28 * st);
    return c * (1.0 - 0.42 * joint);
}

// worn street asphalt: fine aggregate up close, darker repairs and tyre-polished patches further off
vec3 Asphalt(vec2 p, vec3 base, float dist) {
    float near = 1.0 - smoothstep(8.0, 30.0, dist);
    float st = Noise3(vec3(p * 0.3, 11.0)) * 0.6 + Noise3(vec3(p * 1.4, 4.0)) * 0.4;
    vec3 c = base * (0.78 + 0.42 * st);
    vec2 id = floor(p * 70.0);
    float g = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
    return c * mix(1.0, 0.8 + 0.4 * g, near * 0.8);
}

void main() {
    vec3 base = fragColor.rgb * colDiffuse.rgb;
    float alpha = fragColor.a * colDiffuse.a;
    // car parts carry a material in the vertex alpha: 1 chrome, 2 carbon fibre, 3 satin metal, 4 tyre rubber
    float matId = (carMode > 0.5 || matTags > 0.5) ? floor((1.0 - fragColor.a) * 255.0 + 0.5) : 0.0;
    if (matId > 8.5) matId = 0.0;  // real translucency (spinning wheel blur)
    else if (matId > 0.5) alpha = colDiffuse.a;
    float dirtAmt = 0.0, crack = 0.0;
    float wetCar = 0.0, beadA = 0.0;
    vec2 beadD = vec2(0.0);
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
        // fresh mud is dark and soaked; drying, it pales and turns powdery, the thin edges first
        float mudTone = mix(1.12, 0.72, carWx.y * smoothstep(0.1, 0.6, dirtAmt));
        base = mix(base, dirtColor * mudTone * (0.75 + 0.35 * Noise3(fragLocal * 40.0)), dirtAmt);
        if (specular < 0.95) {
            vec3 nn0 = normalize(fragNormal);
            float up = smoothstep(0.35, 0.85, nn0.y);
            // dust settles on the bonnet, roof and boot lid; the airflow keeps the leading edges cleaner
            float dustA = carWx.z * up * (0.45 + 0.55 * Noise3(fragLocal * 13.0)) * (1.0 - carWx.x * 0.9);
            dustA *= 1.0 - 0.5 * smoothstep(1.3, 2.0, fragLocal.z);
            base = mix(base, dirtColor * 1.2 + 0.04, clamp(dustA, 0.0, 0.7));
            dirtAmt = max(dirtAmt, dustA * 0.85);
            // water on the body dries in shrinking patches; the tops and the panel middles go first
            if (carWx.x > 0.0) {
                float dn = Noise3(fragLocal * vec3(2.6, 4.0, 2.6)) * 0.65 + Noise3(fragLocal * 9.0) * 0.35;
                wetCar = smoothstep(0.0, 0.18, carWx.x - dn * 0.7 - up * 0.15 + 0.1);
                // beads on the flat tops, runs on the sides
                vec3 an = abs(nn0);
                vec2 bq = (an.y > 0.6 ? fragLocal.xz : (an.x > an.z ? fragLocal.zy : fragLocal.xy)) * vec2(1.0, an.y > 0.6 ? 1.0 : 0.3) * 75.0;
                vec2 bc = floor(bq), bf = fract(bq) - 0.5;
                float br = 0.16 + 0.2 * Hash3(vec3(bc, 1.0));
                vec2 bo = (vec2(Hash3(vec3(bc, 2.0)), Hash3(vec3(bc, 3.0))) - 0.5) * 0.45;
                beadD = (bf - bo) / br;
                beadA = step(dot(beadD, beadD), 1.0) * step(0.3, Hash3(vec3(bc, 4.0))) * wetCar;
                base *= 1.0 - 0.18 * wetCar - 0.12 * beadA * smoothstep(0.4, 1.0, length(beadD));
                // wet mud: dark and glossy
                dirtAmt *= 1.0 - wetCar * 0.6;
            }
        }
    }
    bool ps = retro > 0.5;
    vec4 aff = fragAffine / fragW;
    vec2 uv = ps ? aff.xy : fragTexCoord;
    vec2 wxz = ps ? aff.zw : fragPosition.xz;
    float texA = 1.0;
    bool card = false;
    float bumpH = 0.0, bumpK = 0.0;
    // scanned surface detail: screen-space height derivatives from the normal maps, roughness and occlusion
    float nmx = 0.0, nmy = 0.0, pRough = -1.0, pAo = 1.0;
    bool nmOn = false;
    float camDist = length(viewPos - fragPosition);
    vec3 Vv = (viewPos - fragPosition) / max(camDist, 1e-4);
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
        vec4 dacc = vec4(0.0);
        // parallax occlusion close to the camera: pebbles, roots and ruts stand out of the ground and hide what is
        // behind them, shifting with the viewpoint
        int pomN = PomSteps(camDist);
        if (pomN > 0 && wRock < 0.5) {
            vec3 vts = vec3(Vv.x, Vv.z, max(dot(Vv, normalize(fragNormal)), 0.05));
            float fadeP = 1.0 - smoothstep(12.0, 24.0, camDist);
            if (wA >= wB) wxz += Parallax(photo0, wxz, photoTile.x, gx, gy, vts, photoDepth.x * fadeP, pomN);
            else wxz += Parallax(photo1, wxz, photoTile.y, gx, gy, vts, photoDepth.y * fadeP, pomN);
        }
        vec4 dt;
        if (wA > 0.01) { vec4 t = PhotoATN(photo0, photoN0, wxz, photoTile.x, gx, gy, m, dt); vec3 mu = PhotoMean(photo0); rel += wA * t.rgb / mu; own += wA * t.rgb / Luma(mu); hgt += wA * t.a; dacc += wA * vec4(dot(dt.xy, gx), dot(dt.xy, gy), dt.zw); }
        if (wB > 0.01) { vec4 t = PhotoATN(photo1, photoN1, wxz, photoTile.y, gx, gy, m, dt); vec3 mu = PhotoMean(photo1); rel += wB * t.rgb / mu; own += wB * t.rgb / Luma(mu); hgt += wB * t.a; dacc += wB * vec4(dot(dt.xy, gx), dot(dt.xy, gy), dt.zw); }
        if (wRock > 0.01) {
            // cliffs: project the rock scan onto the face (side view) instead of stretching it from above
            vec3 an = abs(normalize(fragNormal));
            vec2 rp = an.x > an.z ? fragPosition.zy : fragPosition.xy;
            vec2 rgx = an.x > an.z ? dFdx(fragPosition.zy) : dFdx(fragPosition.xy), rgy = an.x > an.z ? dFdy(fragPosition.zy) : dFdy(fragPosition.xy);
            float sw = smoothstep(0.3, 0.6, slope);
            vec2 rgx2 = mix(gx, rgx, sw), rgy2 = mix(gy, rgy, sw);
            vec4 t = PhotoATN(photo2, photoN2, mix(wxz, rp, sw), photoTile.z, rgx2, rgy2, m, dt);
            vec3 mu = PhotoMean(photo2); rel += wRock * t.rgb / mu; own += wRock * t.rgb / Luma(mu); hgt += wRock * t.a;
            dacc += wRock * vec4(dot(dt.xy, rgx2), dot(dt.xy, rgy2), dt.zw);
        }
        if (wSnow > 0.01) { vec4 t = PhotoATN(photo3, photoN3, wxz, photoTile.w, gx, gy, m, dt); vec3 mu = PhotoMean(photo3); rel += wSnow * t.rgb / mu; own += wSnow * t.rgb / Luma(mu); hgt += wSnow * t.a; dacc += wSnow * vec4(dot(dt.xy, gx), dot(dt.xy, gy), dt.zw); }
        if (photoNOn > 0.5) { nmOn = true; nmx = dacc.x; nmy = dacc.y; pRough = dacc.z; pAo = dacc.w; }
        float lumB = lumV;
        rel = mix(vec3(1.0), rel, 0.82);  // a touch softer than the raw scan: close-up grass gets busy otherwise
        base = mix(base * rel, own * lumB, 0.3);
        base *= 0.86 + m * 0.28;
        bumpH = hgt * 1.6;
        bumpK = nmOn ? 0.0 : 0.12;
        if (cityGround > 0.5) {
            float jt, wp = clamp(wB * 1.6 - 0.3, 0.0, 1.0);
            vec3 pv = mix(Asphalt(fragPosition.xz, vec3(lumB), camDist), Paving(fragPosition.xz, vec3(lumB) * vec3(1.02, 1.0, 0.96), camDist, jt), smoothstep(0.34, 0.46, lumB));
            base = mix(base, pv, wp);
            nmx *= 1.0 - wp; nmy *= 1.0 - wp; pAo = mix(pAo, 1.0, wp); bumpH *= 1.0 - wp; bumpK *= 1.0 - wp;
            if (wp > 0.5) pRough = -1.0;
        }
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
            vec2 rq = fragPosition.xz;
            int pomN = PomSteps(camDist);
            if (pomN > 0) {
                // loose stones and potholes with real depth up close
                vec3 vts = vec3(Vv.x, Vv.z, max(dot(Vv, normalize(fragNormal)), 0.05));
                rq += Parallax(photo0, rq, photoTile.x, gx, gy, vts, photoDepth.x * (1.0 - smoothstep(12.0, 24.0, camDist)), pomN);
            }
            vec4 dt;
            vec4 ph = PhotoATN(photo0, photoN0, rq, photoTile.x, gx, gy, k, dt);
            base = PhotoColour(base, ph.rgb, PhotoMean(photo0), 0.25) * mix(1.0, t.r * 1.2, 0.35);
            bumpH = ph.a * 1.4;
            bumpK = rutOn > 1.5 ? 0.04 : 0.1;
            if (photoNOn > 0.5) {
                nmOn = true;
                nmx = dot(dt.xy, gx);
                nmy = dot(dt.xy, gy);
                pRough = dt.z;
                pAo = dt.w;
                bumpK = 0.0;
            }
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
        bool rockish = cityGround < 0.5 && dot(nb, nr) > 0.997 && abs(lumV - Luma(rockTone)) < 0.18;
        vec4 ph = vec4(0.0);
        vec3 mu = vec3(1.0);
        float real = 0.15;
        bool hit = true;
        vec4 dn = vec4(0.0, 0.0, -1.0, 1.0);
        // the projection's axes, for parallax: u, v in the plane, out of the surface
        vec3 axU = an.y > 0.7 ? vec3(1.0, 0.0, 0.0) : (an.x > an.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0));
        vec3 axV = an.y > 0.7 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        vec3 vts = vec3(dot(Vv, axU), dot(Vv, axV), max(dot(Vv, normalize(fragNormal)), 0.05));
        int pomN = PomSteps(camDist);
        float pomFade = 1.0 - smoothstep(10.0, 22.0, camDist);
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
                if (pomN > 0) tp += Parallax(photo1, tp, photoTile.y, gx, gy, vts, photoDepth.y * pomFade, pomN);
                ph = PhotoT(photo1, tp, photoTile.y, gx, gy); mu = PhotoMean(photo1);
                if (photoNOn > 0.5) dn = PhotoNT(photoN1, tp, photoTile.y, gx, gy);
            } else hit = false;
        } else if (rockish && Luma(rockTone) > 0.0) {
            if (pomN > 0) tp += Parallax(photo3, tp, photoTile.w, gx, gy, vts, photoDepth.w * pomFade, pomN);
            ph = PhotoT(photo3, tp, photoTile.w, gx, gy); mu = PhotoMean(photo3);
            if (photoNOn > 0.5) dn = PhotoNT(photoN3, tp, photoTile.w, gx, gy);
        } else if (vert > 0.5 && base.r > base.g * 1.12 && base.r > base.b * 1.25 && lumV < 0.62 &&
                   base.r - min(base.g, base.b) < 0.46 &&
                   (cityGround < 0.5 || (base.r > base.g * 1.6 && base.r < base.g * 2.04 && lumV > 0.26))) {  // brick tones only, not red paint or timber
            // brickwork: the mortar joints sink back between the bricks
            if (pomN > 0) tp += Parallax(photo0, tp, photoTile.x, gx, gy, vts, photoDepth.x * pomFade, pomN);
            ph = PhotoT(photo0, tp, photoTile.x, gx, gy); mu = PhotoMean(photo0);
            if (photoNOn > 0.5) dn = PhotoNT(photoN0, tp, photoTile.x, gx, gy);
            real = 0.55;
        } else if (vert > 0.5 && lumV > 0.42) {
            ph = PhotoT(photo2, tp, photoTile.z, gx, gy); mu = PhotoMean(photo2);  // rendered walls
            if (photoNOn > 0.5) dn = PhotoNT(photoN2, tp, photoTile.z, gx, gy);
        } else {
            ph = PhotoT(photo1, tp, photoTile.y, gx, gy); mu = PhotoMean(photo1);  // concrete
            if (photoNOn > 0.5) dn = PhotoNT(photoN1, tp, photoTile.y, gx, gy);
        }
        if (cityGround > 0.5 && leafMode < 0.5) {
            float chroma = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b));
            if (an.y > 0.9) {
                // level grey surfaces are laid paving or asphalt, never the raw concrete scan
                hit = false;
                float jt;
                if (chroma < 0.09 && lumV > 0.42 && lumV < 0.76) base = Paving(P.xz, base, camDist, jt);
                else if (chroma < 0.06 && lumV <= 0.42) base = Asphalt(P.xz, base, camDist);
            } else if (lumV <= 0.42 && real < 0.5) hit = false;  // painted joinery and metal stay clean
            else if (chroma > 0.16 && real < 0.5) hit = false;     // so do timber, card and paint
        }
        if (hit) {
            // fade to the plain colour far away and on small parts, where the scan would only shimmer
            float fade = 1.0 - smoothstep(60.0, 160.0, length(viewPos - P));
            base = mix(base, PhotoColour(base, ph.rgb, mu, real), fade);
            photoBump = ph.a;
            if (dn.z >= 0.0) {
                nmOn = true;
                nmx = dot(dn.xy, gx) * fade;
                nmy = dot(dn.xy, gy) * fade;
                pRough = dn.z;
                pAo = mix(1.0, dn.w, fade);
            }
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
        bumpK = nmOn ? 0.0 : (photoBump > 0.0 ? 0.035 : 0.014);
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
    if (!gl_FrontFacing && !card) n = -n;   // leaf cards carry the crown's (or the ground's) normal on both sides
    vec3 v = normalize(viewPos - fragPosition);
    if (bumpK > 0.0 || nmOn) {
        // surface-gradient bump mapping (no tangents needed): from the procedural height, or from the scans'
        // normal maps turned into screen-space height slopes (true relief, any projection)
        vec3 dpdx = dFdx(fragPosition), dpdy = dFdy(fragPosition);
        float hx = dFdx(bumpH), hy = dFdy(bumpH);
        vec3 r1 = cross(dpdy, n), r2 = cross(n, dpdx);
        float det = dot(dpdx, r1);
        float fadeB = 1.0 - smoothstep(25.0, 90.0, length(viewPos - fragPosition));
        float kb = bumpK * fadeB * 1.6;
        float fadeN = 1.0 - smoothstep(60.0, 140.0, camDist);
        vec3 grad = sign(det) * ((hx * kb + nmx * fadeN) * r1 + (hy * kb + nmy * fadeN) * r2);
        n = normalize(abs(det) * n - grad);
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
    float occl = mix(1.0, pAo, 0.85);  // the scan's crevices and pebble undersides get less sky
    bool envOk = envInfo.x > 0.5;
    if (envOk) {
        // indirect light: the blurred probe is the light arriving from every direction around the surface, so sunlit
        // grass greens a wall, a lit shop front warms the pavement and a forest canopy darkens the road under it
        vec3 e = EnvIrr(n);
        amb = mix(amb, e, 0.6);
    }
    // between buildings shade is lit by sunlit walls and paving as much as by the open sky, so it stays near neutral
    if (cityGround > 0.5) amb = mix(vec3(Luma(amb)), amb, 0.38) * 1.12;
    amb *= occl;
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
            if (pRough >= 0.0) rough = clamp(mix(rough, pRough, 0.85) - wet * 0.4, 0.22, 1.0);
            float pw = 2.0 / (rough * rough * rough * rough) - 2.0;
            float fr0 = 0.04 + 0.96 * pow(1.0 - max(dot(h0, v), 0.0), 5.0);
            float spec0 = pow(max(dot(n, h0), 0.0), pw) * (pw + 8.0) / 25.13 * fr0 * ndl;
            col += sunColor * spec0 * sh * (1.0 - rough * 0.5);
            float fv = pow(1.0 - max(dot(n, v), 0.0), 5.0);
            vec3 sheen = envOk ? EnvRefl(reflect(-v, n), rough) : mix(skyHor, skyZen, clamp(reflect(-v, n).y, 0.0, 1.0));
            col += sheen * fv * 0.12 * (1.0 - rough);
        }
    }
    if (headOn > 0.0) col += base * Headlights(n);
    if (rivDir[0].w + rivDir[1].w + rivDir[2].w + rivDir[3].w > 0.0) col += base * RivalLights(n);
    if (lCount > 0) {
        // street lamps, lit windows, shop signs and flood lights: inverse-square falloff, mostly cast downwards,
        // with a highlight whose size follows the surface's roughness (long glints on wet tarmac)
        float lr = specular > 0.5 ? 0.12 : (pRough >= 0.0 ? pRough : (uvMode > 0.5 ? 0.9 : 0.6));
        lr = clamp(lr - wet * 0.55, 0.1, 1.0);
        float lpw = 2.0 / (lr * lr * lr * lr) - 2.0;
        float lsk = (specular > 0.5 ? 0.25 : 0.04 + wet * 0.35) * (lpw + 8.0) / 25.13;
        vec3 llD = vec3(0.0), llS = vec3(0.0);
        for (int i = 0; i < 24; ++i) {
            if (i >= lCount) break;
            vec3 L = lPos[i].xyz - fragPosition;
            float d2 = dot(L, L);
            float r = lPos[i].w;
            if (d2 > r * r) continue;
            float d = sqrt(d2);
            L /= max(d, 1e-3);
            float att = (1.0 - smoothstep(r * 0.5, r, d)) / (d2 + 0.6);
            float dirK = mix(0.5, 1.0, clamp(L.y * 1.5, 0.0, 1.0));
            if (lDir[i].w > 0.5) dirK *= smoothstep(0.05, 0.5, dot(-L, lDir[i].xyz));
            float nl = max(dot(n, L), 0.0);
            llD += lCol[i].rgb * att * dirK * (card ? nl * 0.6 + 0.4 : nl);
            vec3 hh = normalize(L + v);
            llS += lCol[i].rgb * att * pow(max(dot(n, hh), 0.0), lpw) * nl;
        }
        col += base * llD * occl + llS * lsk * (emissive > 0.5 ? 0.0 : 1.0);
    }
    if (bolt > 0.0) col += base * bolt * vec3(0.75, 0.8, 1.0) * (0.55 + 0.45 * max(n.y, 0.0));
    bool special = matId > 0.5 && emissive < 0.5;
    if (special) {
        // car metals, carbon and tyres (marked in the vertex alpha), whatever kind of mesh they are part of
        vec3 R2 = reflect(-v, n);
        vec3 h2 = normalize(sunDir + v);
        float ndh2 = max(dot(n, h2), 0.0);
        float fr2 = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        float clean = 1.0 - dirtAmt;
        vec3 envFb = mix(groundAmbient, skyAmbient * 1.4, clamp(R2.y * 0.5 + 0.5, 0.0, 1.0));
        if (matId < 1.5) {
            // chrome: a mirror tinted by the metal, almost no diffuse light of its own
            vec3 e2 = envOk ? EnvRefl(R2, 0.03 + dirtAmt * 0.4) : envFb * 1.3;
            col = mix(col, col * 0.15 + e2 * (base * 0.85 + 0.1), clean);
            col += sunColor * pow(ndh2, 700.0) * 7.0 * sh * clean;
        } else if (matId < 2.5) {
            // carbon fibre: a woven twill of black tows whose fibres catch the light along their length,
            // sealed under a clear coat
            vec3 an = abs(n);
            vec2 wq = (an.y > 0.6 ? fragLocal.xz : (an.x > an.z ? fragLocal.zy : fragLocal.xy)) * 190.0;
            float tw = mod(floor(wq.x) + floor(wq.y * 0.5 + floor(wq.x) * 0.5), 2.0);
            vec3 ta = an.y > 0.6 ? vec3(1.0, 0.0, 0.0) : (an.x > an.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0));
            ta = normalize(ta - n * dot(n, ta) + vec3(1e-4));
            vec3 tb = normalize(cross(n, ta));
            vec3 T = tw > 0.5 ? ta : tb;
            float th = dot(T, h2);
            float aniso = pow(sqrt(max(1.0 - th * th, 0.0)), 90.0);
            vec3 cb = vec3(0.028, 0.03, 0.034) * (0.8 + 0.4 * tw);
            vec3 cc = cb * (amb + sunColor * ndl * sh) + sunColor * aniso * 0.3 * sh;
            vec3 e2 = envOk ? EnvRefl(R2, 0.04) : envFb;
            cc = mix(cc, e2, clamp(fr2 * 0.9 + 0.03, 0.0, 1.0)) + sunColor * pow(ndh2, 900.0) * 4.0 * sh;
            col = mix(col, cc, clean);
        } else if (matId < 3.5) {
            // satin metal: wheel rims, exhaust, roll cage tubes
            vec3 e2 = envOk ? EnvRefl(R2, 0.32) : envFb;
            col = col * 0.35 + e2 * base * 0.75 * clean;
            col += sunColor * pow(ndh2, 70.0) * 0.9 * sh * clean;
        } else if (matId < 4.5) {
            // tyre: deep black rubber, dusty on the shoulders, a faint broad sheen and never shiny
            vec3 tb = mix(base * 0.8, dirtColor * 0.45, clamp(carDirt * 0.8, 0.0, 0.7) * smoothstep(0.3, 0.95, abs(n.x)));
            col = tb * (amb + sunColor * ndl * sh) + sunColor * pow(ndh2, 6.0) * 0.012 * sh;
            col += (envOk ? EnvRefl(R2, 0.8) : envFb) * fr2 * 0.08;
        } else if (matId < 5.5) {
            // skin: light enters, scatters and comes out again further on, reddened by the blood under it. The
            // terminator wraps round softly, shadows go warm at their edges, thin ears and noses glow when
            // backlit, and an oily two-lobe sheen sits on top
            float ndl0 = max(dot(n, sunDir), 0.0);
            float wr = clamp((dot(n, sunDir) + 0.5) / 1.5, 0.0, 1.0);
            float shS = mix(sh, 1.0, 0.35);
            col += base * sunColor * max(wr * wr * 0.95 - ndl0 * 0.85, 0.0) * vec3(1.0, 0.4, 0.28) * shS;
            float back = pow(max(dot(-v, sunDir), 0.0), 3.0) * (1.0 - abs(dot(n, v)));
            col += base * sunColor * vec3(1.0, 0.32, 0.2) * back * 0.45 * shS;
            col += sunColor * sh * (pow(ndh2, 56.0) * 0.12 + pow(ndh2, 14.0) * 0.035) * (0.5 + fr2 * 2.5);
            col += (envOk ? EnvRefl(R2, 0.45) : envFb) * fr2 * 0.22;
        } else if (matId < 6.5) {
            // hair: strands run down from the crown. Light reflects off each strand as a band across the hair
            // (Kajiya-Kay): a white one shifted towards the tips and a dimmer one tinted by the hair, broken by
            // the strands
            vec3 down = vec3(0.0, -1.0, 0.0);
            vec3 T = down - n * dot(n, down);
            T = length(T) > 0.15 ? normalize(T) : normalize(cross(n, vec3(1.0, 0.0, 0.0)));
            vec3 B = normalize(cross(n, T));
            float strand = Noise3(vec3(dot(fragLocal, B) * 900.0, dot(fragLocal, T) * 6.0, 0.0));
            float strand2 = Noise3(vec3(dot(fragLocal, B) * 260.0, 3.1, dot(fragLocal, T) * 3.0));
            vec3 hb = base * (0.78 + 0.34 * strand) * (0.85 + 0.3 * strand2);
            float sft = (strand - 0.5) * 0.35;
            vec3 T1 = normalize(T + n * (0.12 + sft));
            vec3 T2 = normalize(T + n * (-0.1 + sft));
            float d1 = dot(T1, h2), d2 = dot(T2, h2);
            float s1 = pow(sqrt(max(1.0 - d1 * d1, 0.0)), 120.0);
            float s2 = pow(sqrt(max(1.0 - d2 * d2, 0.0)), 36.0) * (0.4 + 0.6 * strand2);
            float ndl0 = max(dot(n, sunDir), 0.0);
            col = hb * (amb * occl + sunColor * mix(0.25, 1.0, ndl0) * sh * 0.9);
            col += sunColor * sh * (s1 * 0.32 + s2 * 0.5 * (base * 2.2 + 0.1)) * smoothstep(-0.1, 0.25, dot(n, sunDir));
            // a soft rim where light passes through the outer strands
            col += hb * sunColor * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.25 * sh;
        } else if (matId > 7.5) {
            // sealed workshop floor: smooth concrete under clear resin, saw-cut joints, faint tyre scuffs, and a
            // soft reflection of the lights and cars that sharpens towards the horizon
            vec2 fp = fragPosition.xz;
            float cl = Noise3(vec3(fp * 0.55, 2.0)) * 0.6 + Noise3(vec3(fp * 2.7, 5.0)) * 0.4;
            float gr = Noise3(vec3(fp * 60.0, 1.0));
            float fine = 1.0 - smoothstep(4.0, 14.0, length(viewPos - fragPosition));
            vec3 fb = base * (0.86 + 0.24 * cl) * mix(1.0, 0.94 + 0.12 * gr, fine);
            fb *= 1.0 - 0.16 * smoothstep(0.62, 0.8, Noise3(vec3(fp * 1.3, 9.0)));
            col = fb * (amb * occl + sunColor * ndl * sh);
            float rgh = 0.16 + 0.22 * cl;
            col += (envOk ? EnvRefl(R2, rgh) : envFb) * (0.05 + 0.6 * fr2) * occl;
            col += sunColor * pow(ndh2, 160.0) * 0.5 * sh;
        } else if (matId < 7.5) {
            // cloth: a fine weave, no shine, and the soft bright edge that loose fibres give when seen side on
            vec3 q = fragLocal * 900.0;
            float weave = 0.5 + 0.25 * sin(q.x + q.y) + 0.25 * sin(q.y * 1.3 - q.z);
            weave = mix(0.5, weave, clamp(1.6 - length(viewPos - fragPosition) * 0.5, 0.0, 1.0));
            float wear = Noise3(fragLocal * 9.0) * 0.6 + Noise3(fragLocal * 31.0) * 0.4;
            vec3 cb = base * (0.84 + 0.32 * weave) * (0.86 + 0.26 * wear);
            col = cb * (amb * occl + sunColor * ndl * sh);
            col += cb * (amb * 0.6 + sunColor * sh * 0.35) * pow(1.0 - max(dot(n, v), 0.0), 3.0);
        }
    }
    if (specular > 0.0 && !special) {
        vec3 h = normalize(sunDir + v);
        float ndh = max(dot(n, h), 0.0);
        float gloss = specular * (1.0 - dirtAmt * 0.9);
        if (specular > 0.5) {
            // clear-coated paint and glass: sky and horizon reflected with Fresnel, a broad sheen and a sharp sun glint
            vec3 R = reflect(-v, n);
            bool isGlass = specular > 0.95;
            // the paint of street cars shares a mesh with their windows: told apart by how dark it is
            bool streetPaint = isGlass && cityGround > 0.5 && carMode < 0.5 && fragTexCoord.x < 3.5 && Luma(base) > 0.1;
            if (streetPaint) isGlass = false;
            vec3 env;
            if (envOk) {
                // the real surroundings: trees, buildings, the road and the other cars' lamps, blurred a touch for paint
                env = EnvRefl(R, isGlass ? 0.0 : 0.06 + dirtAmt * 0.5);
            } else {
                // sky above; near the horizon the reflection is of trees, buildings and hills, darker than the sky
                env = R.y > 0.0 ? mix(mix(skyHor * 0.45 + groundAmbient * 0.15, skyHor, smoothstep(0.02, 0.3, R.y)), skyZen, smoothstep(0.25, 0.8, R.y))
                                : mix(skyHor * 0.4, groundAmbient * 0.5, smoothstep(0.0, -0.3, R.y));
            }
            float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
            float camD = length(viewPos - fragPosition);
            if (carMode > 0.5 && !isGlass) {
                // two-layer paint: metallic flakes glinting in the base coat (each a tiny mirror at its own angle),
                // a blurred tinted reflection under the clear coat
                vec3 fq = floor(fragLocal * 380.0);
                vec3 fnr = normalize(n + (vec3(Hash3(fq), Hash3(fq + 17.1), Hash3(fq + 41.7)) - 0.5) * 0.8);
                float flake = pow(max(dot(fnr, h), 0.0), 220.0) * step(0.5, Hash3(fq + 3.3));
                float flakeFade = 1.0 - smoothstep(3.0, 16.0, camD);
                col += sunColor * flake * sh * 3.0 * flakeFade * gloss;
                vec3 under = envOk ? EnvRefl(R, 0.5) : env * 0.6;
                col += base * under * 0.3 * (1.0 - fres) * gloss;
            }
            if (streetPaint) {
                vec3 under = envOk ? EnvRefl(R, 0.6) : env * 0.6;
                col += base * under * 0.25;
            }
            if (carMode > 0.5 && !isGlass) {
                // orange peel: the clear coat is not a perfect mirror; its fine waviness breaks up sharp reflections
                float op = (Noise3(fragLocal * 55.0) - 0.5) * 0.04 * (1.0 - smoothstep(2.0, 10.0, camD));
                if (envOk) env = EnvRefl(normalize(R + vec3(op, op * 0.7, -op)), 0.05 + dirtAmt * 0.5);
            }
            float k = clamp(fres * (isGlass ? 0.95 : 0.85) + (isGlass ? 0.22 : 0.035), 0.0, 1.0) * gloss;
            if (isGlass && carMode < 0.5 && fragTexCoord.x > 3.5) {
                // a building window: the room behind it, then the reflection on the glass in front
                vec2 wuv = vec2(fract(fragTexCoord.x), fragTexCoord.y - 4.0);
                col = Interior(wuv, floor((fragTexCoord.x - 4.0) * 0.5), n, v);
                float rid = floor((fragTexCoord.x - 4.0) * 0.5);
                float shopW = step(899.5, rid);
                k = clamp(fres * 0.9 + mix(0.30, 0.12, shopW), 0.0, 1.0);
                // the frame: a dark surround, a transom and a mullion, in metres whatever the pane's size
                vec2 mPer = vec2(length(vec2(dFdx(wuv.x), dFdy(wuv.x))), length(vec2(dFdx(wuv.y), dFdy(wuv.y))));
                float wpx = length(vec2(length(dFdx(fragPosition)), length(dFdy(fragPosition))));
                vec2 size = clamp(vec2(wpx) / max(mPer, vec2(1e-6)), vec2(0.5), vec2(12.0));  // about the pane's width and height
                vec2 em = min(wuv, 1.0 - wuv) * size;
                float fr0 = 1.0 - smoothstep(0.05, 0.05 + wpx, min(em.x, em.y));
                if (shopW < 0.5) {
                    if (size.x > 1.1) fr0 = max(fr0, 1.0 - smoothstep(0.03, 0.03 + wpx, abs(wuv.x - 0.5) * size.x));
                    fr0 = max(fr0, 1.0 - smoothstep(0.025, 0.025 + wpx, abs(wuv.y - 0.7) * size.y));
                }
                vec3 frC = mix(vec3(0.05, 0.052, 0.056), vec3(0.42, 0.41, 0.38), step(0.55, Hash3(vec3(floor(rid / 40.0), 2.0, 8.0))) * (1.0 - shopW));
                col = mix(col, frC * (skyAmbient * 0.9 + sunColor * max(dot(n, sunDir), 0.0) * sh), fr0);
                k *= 1.0 - fr0;
                alpha = 1.0;
            }
            col = mix(col, env, k);
            col += sunColor * (pow(ndh, 60.0) * 0.25 + pow(ndh, 900.0) * 5.0) * gloss * sh;
            col = mix(col, vec3(0.92), crack * 0.85);
            // tinted glass: see-through head on, mirror-like at grazing angles, mud and cracks are opaque
            if (isGlass && fragTexCoord.x < 3.5) alpha = mix(alpha, 1.0, clamp(fres * 1.3 + crack + dirtAmt * 1.2, 0.0, 1.0));
        } else {
            col += sunColor * pow(ndh, 8.0 + specular * 90.0) * gloss * sh;
            float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
            vec3 envR = envOk ? EnvRefl(reflect(-v, n), 0.55) : mix(groundAmbient, skyAmbient * 1.4, clamp(reflect(-v, n).y * 0.5 + 0.5, 0.0, 1.0));
            col += envR * fres * gloss * 0.6;
        }
    }
    if (wet > 0.0 && n.y > 0.7) {
        float fres = pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 wetEnv = envOk ? EnvRefl(reflect(-v, n), 0.18) : mix(groundAmbient, skyAmbient * 1.3, 0.7);
        col = col * (1.0 - 0.25 * wet) + wetEnv * fres * wet * 0.9;
        if (headOn > 0.0) {
            vec3 L = normalize(headPos - fragPosition);
            vec3 h = normalize(L + v);
            col += Headlights(n) * pow(max(dot(n, h), 0.0), 40.0) * 0.5 * wet;
        }
    }
    if (wetCar > 0.0) {
        // a film of water over the paint and mud: sharper reflections; each bead a tiny lens with its own glint
        float fresW = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 Rw = reflect(-v, n);
        col += (envOk ? EnvRefl(Rw, 0.02) : mix(groundAmbient, skyAmbient * 1.4, 0.7)) * fresW * wetCar * 0.5;
        if (beadA > 0.0) {
            vec3 an = abs(n);
            vec3 ta = an.y > 0.6 ? vec3(1.0, 0.0, 0.0) : (an.x > an.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0));
            ta = normalize(ta - n * dot(n, ta) + vec3(1e-4));
            vec3 tb = normalize(cross(n, ta));
            vec3 nb = normalize(n * sqrt(max(1.0 - dot(beadD, beadD), 0.02)) + (ta * beadD.x + tb * beadD.y) * 0.9);
            vec3 Rb = reflect(-v, nb);
            col += sunColor * pow(max(dot(Rb, sunDir), 0.0), 400.0) * 5.0 * sh * beadA;
            col += (envOk ? EnvRefl(Rb, 0.0) : skyAmbient) * 0.12 * beadA;
        }
    }
    if (pud > 0.0) {
        // mirror-like water: sky reflected with Fresnel, a sharp sun glint
        vec3 R = reflect(-v, n);
        vec3 env = (envOk ? EnvRefl(R, 0.0) : mix(skyHor, skyZen, smoothstep(0.0, 0.6, R.y))) + vec3(bolt * 0.6);
        float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        col = mix(col, env * 0.85, pud * (0.3 + 0.65 * fres));
        col += sunColor * pow(max(dot(R, sunDir), 0.0), 300.0) * 3.0 * pud * sh;
    }
    col = mix(col, base * 1.8, emissive);
    float dist = length(viewPos - fragPosition);
    float fd0 = dist * fogDensity;
    // aerial perspective: a thin exponential haze from the first metres plus the stage's thick distance fog
    float f = 1.0 - exp(-fd0 * 0.42 - fd0 * fd0 * 0.55);
    float heightFade = exp(-max(fragPosition.y - viewPos.y + 30.0, 0.0) * 0.004);
    f *= mix(0.65, 1.0, heightFade);
    // light scattered towards the eye glows warm around the sun
    vec3 fogC = fogColor + sunColor * (0.22 * pow(max(dot(-v, sunDir), 0.0), 6.0) + 0.05 * max(dot(-v, sunDir), 0.0)) * (1.0 - bolt);
    // blue light scatters most: the red in a distant hill goes last, its blue is replaced first
    vec3 f3 = 1.0 - pow(vec3(1.0 - clamp(f, 0.0, 1.0)), vec3(0.82, 1.0, 1.22));
    col = mix(col, fogC + vec3(0.45, 0.48, 0.55) * bolt, f3);
    if (mist.x > 0.0) {
        // low-lying mist pooled in the valleys: thick near the floor, thinning with height, builds up with distance
        float mh = exp(-max(fragPosition.y - mist.y, 0.0) / 7.0);
        float mf = mist.x * mh * (1.0 - exp(-max(dist - 30.0, 0.0) * 0.006));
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
    if (leafMode > 0.5 && uv.x > 1.5 && (uv.y > 2.8 || texture(texture0, uv - 2.0).a < 0.5)) discard;   // turf casts none (it would only darken itself)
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
uniform float probe;      // 1 while drawing the reflection probe: no sun disc (the sun's own light is added directly)
uniform int quality;      // graphics preset: 2+ marches real 3D clouds
out vec4 finalColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise3(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// cloud density at p (km, camera at the origin): a slab from 1.4 km to 3.6 km, flat bases, rounded towers,
// edges eroded by fine noise. `lod` 0 = coarse (empty-space test and light march), 1 = full detail
const float kCloudLo = 1.4, kCloudHi = 3.6;
float CloudDensity(vec3 p, float thr, int lod) {
    float hgt = (p.y - kCloudLo) / (kCloudHi - kCloudLo);
    if (hgt < 0.0 || hgt > 1.0) return 0.0;
    vec3 q = p * 0.42 + vec3(time * 0.006, 0.0, time * 0.0022);
    float n = vnoise3(q) * 0.5 + vnoise3(q * 2.03 + 1.7) * 0.27 + vnoise3(q * 4.07 + 3.1) * 0.15;
    if (lod > 0) n += (vnoise3(q * 8.3 + 5.3) - 0.5) * 0.12;
    n /= 0.92;
    // cumulus profile: a sharp base, towers that narrow towards their tops
    float prof = smoothstep(0.0, 0.08, hgt) * smoothstep(1.0, 0.35, hgt);
    float d = (n - thr) * 2.6 - (1.0 - prof) * 0.8;
    if (lod > 0 && d > 0.0) {
        // edges torn into wisps: billowing detail eats into the thin parts and leaves the dense core alone
        vec3 w = q + vec3(0.0, time * 0.002, 0.0);
        float b = abs(vnoise3(w * 14.0 + 7.0) * 2.0 - 1.0) * 0.6 + abs(vnoise3(w * 31.0 + 2.0) * 2.0 - 1.0) * 0.4;
        d -= b * 0.42 * (1.0 - smoothstep(0.1, 0.75, d));
    }
    return clamp(d, 0.0, 1.0);
}
// colour of the sky the clouds sit in, used for their ambient light and for haze between them and the camera
vec3 SkyAmbient() { return mix(horizon, zenith, 0.5); }
// march the view ray through the cloud slab: rgb = light scattered towards the camera, a = transmittance left
vec4 MarchClouds(vec3 d, float thr) {
    float t0 = kCloudLo / d.y, t1 = min(kCloudHi / d.y, t0 + 14.0);
    if (t0 > 45.0) return vec4(0.0, 0.0, 0.0, 1.0);
    int n = quality >= 3 ? 40 : 24;
    float dt = (t1 - t0) / float(n);
    float jit = hash(gl_FragCoord.xy + fract(time * 7.13) * 91.0);
    float t = t0 + dt * jit;
    float mu = dot(d, sunDir);
    // two-lobe phase: bright silver lining towards the sun, a little back-scatter
    float g1 = 0.72, g2 = -0.2;
    float hg = 0.8 * (1.0 - g1 * g1) / pow(1.0 + g1 * g1 - 2.0 * g1 * mu, 1.5) + 0.2 * (1.0 - g2 * g2) / pow(1.0 + g2 * g2 - 2.0 * g2 * mu, 1.5);
    hg *= 0.0796;   // 1 / (4 pi)
    vec3 amb = SkyAmbient() * 0.75 + vec3(0.05);
    float sunUp = smoothstep(-0.08, 0.06, sunDir.y);
    vec3 sunL = sunColor * sunUp * 1.25;
    vec3 acc = vec3(0.0);
    float T = 1.0;
    const float sigma = 7.0;   // extinction per km at density 1
    for (int i = 0; i < 40; ++i) {
        if (i >= n || T < 0.02) break;
        vec3 p = d * t;
        float den = CloudDensity(p, thr, 0);
        if (den > 0.0) {
            den = CloudDensity(p, thr, 1);
            // optical depth towards the sun through 4 short steps
            float od = 0.0;
            vec3 ls = p;
            float stepL = 0.12;
            for (int k = 0; k < 4; ++k) {
                ls += sunDir * stepL;
                od += CloudDensity(ls, thr, 0) * stepL;
                stepL *= 1.7;
            }
            // Beer-Lambert towards the sun plus a softer multiple-scattering term; powder darkens thin dark-side edges
            float beer = exp(-od * sigma) * 0.85 + 0.30 * exp(-od * sigma * 0.22);
            float powder = 1.0 - exp(-den * 6.0);
            float hgt = (p.y - kCloudLo) / (kCloudHi - kCloudLo);
            vec3 S = sunL * beer * mix(1.0, powder, 0.5) * (hg * 6.0 + 0.25) + amb * mix(0.45, 1.0, hgt);
            S += vec3(0.7, 0.74, 0.9) * bolt * 1.5;
            float ext = den * sigma;
            float Ts = exp(-ext * dt);
            acc += T * S * (1.0 - Ts);     // energy-conserving integration over the step
            T *= Ts;
        }
        t += dt;
    }
    // aerial perspective: far clouds fade into the air between
    float haze = 1.0 - exp(-t0 * 0.045);
    vec3 hz = mix(horizon, fogColor, 0.4);
    acc = mix(acc, hz * (1.0 - T), haze);
    return vec4(acc, T);
}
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
    // ozone absorbs orange and green high up: what keeps the zenith deep blue at dusk instead of grey
    const vec3 bO = vec3(0.032, 0.028, 0.0015);
    vec3 sunT = exp(-ext * AirMass(s.y) - bO * AirMass(max(s.y, 0.0) * 0.6 + 0.04));   // sunlight left after crossing the air
    vec3 viewT = exp(-ext * AirMass(max(d.y, 0.0) + 0.02));
    vec3 ins = (bR * phR + vec3(bM) * phM * 0.45) / ext * (1.0 - viewT) * sunT;
    float sunUp = smoothstep(-0.12, 0.02, s.y);
    // light scattered more than once: a soft fill that keeps the sky blue right down to the horizon
    vec3 multi = bR * (1.0 - viewT) * (sunT.g * 0.6 + 0.4) * smoothstep(-0.1, 0.3, s.y) * 0.9;
    return ins * 14.0 * sunUp + multi + vec3(0.012, 0.016, 0.03);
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
    col += sunColor * (pow(sd, 10.0) * 0.07 + pow(sd, 90.0) * 0.4);
    // the sun disc itself, far brighter than the sky (with an HDR target it drives the bloom)
    if (probe < 0.5) {
        col += sunColor * (smoothstep(0.99955, 0.9999, sd) * 6.0 + pow(sd, 900.0) * 1.5);
        col = mix(col, vec3(1.0, 0.98, 0.92) * 1.6, smoothstep(0.9993, 0.9997, sd));
    }
    if (h > 0.0) {
        // a lit cloud layer: density from noise shaped by the cover, light marched towards the sun through it
        // (thick cores go grey, thin edges glow), a forward-scattering silver lining and a layer of high cirrus
        vec2 uv = d.xz / (h + 0.12) * 1.6 + vec2(time * 0.004, time * 0.0015);
        float thr = 1.0 - cloudCover * 0.75 - 0.05;
        float c = fbm(uv);
        float dens = clamp((c - thr) * 3.2, 0.0, 1.0);
        float fadeH = smoothstep(0.0, 0.18, h);
        if (quality >= 2 && h > 0.02) {
            // real 3D clouds: marched through a slab with lighting towards the sun
            vec4 cl = MarchClouds(d, thr - 0.03);
            col = col * mix(1.0, cl.a, fadeH) + cl.rgb * fadeH;
        } else if (dens > 0.0) {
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
    col = mix(col, fogColor + vec3(0.45, 0.48, 0.55) * bolt, (1.0 - smoothstep(-0.02, 0.10, h)) * 0.85);
    // distant mountain ranges: three layers fading into the haze, the farthest with snow caps
    vec2 az = normalize(d.xz + vec2(1e-5));
    for (int k = 2; k >= 0; --k) {
        float layer = float(k);
        float rh = Ridge(az, layer);
        if (h < rh) {
            float haze = 0.30 + layer * 0.2;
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
uniform vec3 dropFlow;   // x airflow 0..1, y sideways drift, z 1 = windscreen (water runs up) 0 = lens (runs outwards)
uniform float rays;      // light shafts strength
uniform sampler2D depthTex;
uniform float depthOn;   // 1 when depthTex holds the scene depth
uniform mat4 invVP;      // clip -> world for this frame
uniform mat4 prevVP;     // world -> clip for the previous frame (camera motion blur)
uniform vec3 camPos;
uniform float motionBlur;   // shutter: fraction of the frame-to-frame motion smeared
uniform vec4 trackObj;      // the car the camera follows (xyz, radius): moves with it, so it stays sharp
uniform mat4 trackPrev;     // a point on that car now -> where it was a frame ago (move and turn)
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
uniform float quality;      // graphics preset 0..3
uniform vec2 upscale;       // screen size / scene size (> 1 when the scene is drawn below screen resolution)
out vec4 finalColor;

// 5-tap Catmull-Rom: a sharp bicubic upscale of the scene (bilinear smears when the scene is drawn at reduced size)
vec3 CatRom(vec2 uv, vec2 texSize) {
    vec2 sp = uv * texSize;
    vec2 tc = floor(sp - 0.5) + 0.5;
    vec2 f = sp - tc;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
    vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
    vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
    vec2 w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2;
    vec2 tc0 = (tc - 1.0) / texSize, tc3 = (tc + 2.0) / texSize, tc12 = (tc + w2 / w12) / texSize;
    vec3 r = texture(texture0, vec2(tc12.x, tc0.y)).rgb * (w12.x * w0.y) + texture(texture0, vec2(tc0.x, tc12.y)).rgb * (w0.x * w12.y) +
             texture(texture0, tc12).rgb * (w12.x * w12.y) + texture(texture0, vec2(tc3.x, tc12.y)).rgb * (w3.x * w12.y) +
             texture(texture0, vec2(tc12.x, tc3.y)).rgb * (w12.x * w3.y);
    float ws = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
    return max(r / ws, vec3(0.0));
}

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
// Still drops sit where they land and slowly sag; as the airflow builds the small ones cling while the bigger ones
// are blown along it (up the windscreen, outwards across a lens), stretching into runners that leave a wet trail
vec2 FlowDir(vec2 uv) {
    if (dropFlow.z > 0.5) return normalize(vec2((uv.x - 0.5) * 0.7 + dropFlow.y * 0.9, 1.0));
    vec2 c = uv - vec2(0.5, 0.45);
    return normalize(normalize(vec2(c.x >= 0.0 ? 1.0 : -1.0, 0.25 + c.y * 0.8)) + vec2(dropFlow.y * 0.5, 0.0));
}

vec4 Drops(vec2 uv) {
    vec2 asp = vec2(resolution.x / resolution.y, 1.0);
    vec4 res = vec4(0.0);
    vec2 piv = vec2(0.32, -0.2);
    float pa = atan((uv.x - piv.x) * asp.x, uv.y - piv.y);
    float lastWipe = wiperOn > 0.5 ? LastWipe(time, pa) : -1e9;
    float air = dropFlow.x;
    vec2 fd = FlowDir(uv);
    for (int layer = 0; layer < 2; ++layer) {
        float cells = layer == 0 ? 9.0 : 17.0;
        vec2 g = uv * asp * cells;
        vec2 id = floor(g) + float(layer) * 31.0;
        vec2 f = fract(g);
        float h = H21(id);
        // the wind strips the bigger still drops first
        float keep = layer == 0 ? 1.0 - 0.75 * air : 1.0 - 0.35 * air;
        if (h > lensRain * 0.9 * keep) continue;
        float period = 2.5 + 4.0 * H21(id + 7.0);
        float ph = H21(id + 3.0) * period;
        float born = floor((time + ph) / period) * period - ph;
        if (born < lastWipe) continue;
        float age = time - born;
        vec2 c = vec2(0.25, 0.25) + 0.5 * vec2(H21(id + 1.0), H21(id + 2.0));
        c.y -= min(age * 0.02, 0.15) * step(0.7, H21(id + 5.0)) * (1.0 - air);   // some sag down slowly
        // at speed the drop creeps along the airflow and stretches out
        vec2 fdc = fd;   // the flow in cell space (cells are square in aspect-corrected space)
        c += fdc * min(age * air * 0.12, 0.2) * step(0.4, H21(id + 6.0));
        float r = (layer == 0 ? 0.22 : 0.3) * (0.5 + 0.5 * H21(id + 4.0)) * smoothstep(0.0, 0.25, age);
        vec2 d = f - c;
        vec2 dr = vec2(dot(d, vec2(fdc.y, -fdc.x)), dot(d, fdc));
        float dl = length(dr * vec2(1.0 + air * 0.3, 0.85 - air * 0.3));
        if (dl < r) {
            float k = dl / r;
            float lens = sqrt(1.0 - k * k);
            res.xy += -d / cells / asp * 2.2 * lens;
            res.z += smoothstep(0.5, 0.0, length(d / r - vec2(-0.3, 0.35))) * 0.35;
            res.w = max(res.w, smoothstep(1.0, 0.75, k));
        }
    }
    if (air > 0.05) {
        // runners: in a frame turned to the airflow, each lane carries a drop streaming along it with a thin wet trail
        vec2 p = uv * asp;
        vec2 perp = vec2(fd.y, -fd.x);
        vec2 q = vec2(dot(p, perp), dot(p, fd));
        const float laneW = 0.045;
        float lane = floor(q.x / laneW);
        float hl = H21(vec2(lane, 17.0) + floor(time * 0.15 + H21(vec2(lane, 3.0))) * 13.0);
        if (hl < lensRain * 0.75 && (wiperOn < 0.5 || LastWipe(time, pa) < time - 0.6)) {
            float spd = (0.35 + 0.9 * H21(vec2(lane, 5.0))) * air;
            float pos = fract(time * spd * 0.5 + H21(vec2(lane, 9.0))) * 2.4 - 0.7;
            float wob = (sin(q.y * 31.0 + lane * 4.1) * 0.5 + sin(q.y * 13.0 - lane * 2.3) * 0.5) * 0.25;
            float x = (fract(q.x / laneW) - 0.5 - wob * 0.5) * laneW;
            float y = q.y - pos;
            float rad = laneW * (0.16 + 0.12 * H21(vec2(lane, 21.0)));
            vec2 dd = vec2(x, y * (0.75 - 0.2 * air));
            float dl = length(dd);
            vec2 dScreen = (perp * x + fd * y) / asp;
            if (dl < rad) {
                float k = dl / rad;
                float lens = sqrt(1.0 - k * k);
                res.xy += -dScreen * 2.0 * lens;
                res.z += smoothstep(0.6, 0.0, length(dd / rad - vec2(-0.35, 0.4))) * 0.4;
                res.w = max(res.w, smoothstep(1.0, 0.7, k));
            } else if (y < 0.0 && y > -0.35 * air - 0.05) {
                // the trail: a narrowing wet streak broken into beads
                float tw = rad * 0.35 * (1.0 + y / (0.35 * air + 0.05));
                float bead = smoothstep(0.35, 0.0, abs(fract(y * 60.0 + lane) - 0.5)) * 0.6 + 0.4;
                float m = smoothstep(tw, tw * 0.3, abs(x)) * bead;
                res.xy += -perp / asp * x * 1.4 * m;
                res.w = max(res.w, m * 0.6);
            }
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
    if (quality > 0.5) {
        // the lens's own barrel distortion: straight lines bow out a touch towards the edges of the frame
        vec2 dc0 = (uv - 0.5) * asp;
        float rmax = 0.25 * (asp.x * asp.x + 1.0);
        uv = 0.5 + (uv - 0.5) * (1.0 + 0.03 * dot(dc0, dc0)) / (1.0 + 0.03 * rmax);
    }
    vec4 drop = vec4(0.0);
    if (lensRain > 0.0) {
        drop = Drops(uv);
        // from the driver's seat the drops sit on the glass: none over the roof lining, pillars or dash
        if (dropFlow.z > 0.5 && depthOn > 0.5) drop *= smoothstep(0.95, 1.15, length(WorldAt(uv) - camPos));
        uv += drop.xy;
    }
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
        vec3 c0 = texture(texture0, uv).rgb;
        col = max(upscale.x > 1.01 ? CatRom(uv, resolution) : c0, vec3(0.0));
        col.r = max(col.r + texture(texture0, uv + ca).r - c0.r, 0.0);
        col.b = max(col.b + texture(texture0, uv - ca).b - c0.b, 0.0);
        // contrast-adaptive sharpening: strong on soft, low-contrast detail (gravel, bark, distant trees), gentle on
        // edges that are already crisp, so nothing rings. Stronger when the scene was upscaled.
        vec3 nA = texture(texture0, uv - vec2(0.0, px.y)).rgb, nB = texture(texture0, uv - vec2(px.x, 0.0)).rgb;
        vec3 nD = texture(texture0, uv + vec2(px.x, 0.0)).rgb, nE = texture(texture0, uv + vec2(0.0, px.y)).rgb;
        vec3 tA = nA / (1.0 + nA), tB = nB / (1.0 + nB), tC = col / (1.0 + col), tD = nD / (1.0 + nD), tE = nE / (1.0 + nE);
        vec3 mn = min(min(tA, tB), min(min(tC, tD), tE)), mx = max(max(tA, tB), max(max(tC, tD), tE));
        vec3 amp = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, vec3(1e-4)), 0.0, 1.0));
        float sharp = clamp(0.25 + quality * 0.1 + (upscale.x - 1.0) * 0.6, 0.0, 1.0);
        vec3 wgt = amp * (-1.0 / mix(8.0, 4.6, sharp));
        vec3 tc = clamp((tC + (tA + tB + tD + tE) * wgt) / (1.0 + 4.0 * wgt), 0.0, 0.999);
        col = tc / (1.0 - tc);
    } else {
        col = Fxaa(uv, px);
    }
    // camera motion blur and depth of field share one gather
    vec2 vel = vec2(0.0);
    if (motionBlur > 0.0 && useDepth) {
        vec3 pw = wp;
        if (trackObj.w > 0.0 && distance(wp, trackObj.xyz) < trackObj.w) pw = (trackPrev * vec4(wp, 1.0)).xyz;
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
    if (ssrWet > 0.0 && useDepth && dist < 120.0 && dist > 1.2) {
        // screen-space reflections on wet, level ground: march the mirrored view ray through the depth buffer
        // (not the cabin around a cockpit camera, and only surfaces facing up: a roof lining seen from below is not a puddle)
        vec3 pr = WorldAt(uv + vec2(px.x * 2.0, 0.0)), pu = WorldAt(uv + vec2(0.0, px.y * 2.0));
        vec3 nrm = normalize(cross(pr - wp, pu - wp));
        if (dot(nrm, camPos - wp) < 0.0) nrm = -nrm;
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
        vec3 g = sunTint * (exp(-d * 11.0) * 0.8 + exp(-d * 3.4) * 0.16);
        g += sunTint * exp(-abs(dv.y) * 90.0) * exp(-abs(dv.x) * 2.2) * 0.22;   // horizontal streak
        // starburst: diffraction spikes from a six-bladed aperture, broken into fine rays
        float ang = atan(dv.y, dv.x);
        float spikes = pow(abs(cos(ang * 3.0 + 0.35)), 90.0);
        float fine = H21(vec2(floor(ang * 57.3), 3.0)) * H21(vec2(floor(ang * 23.1), 7.0));
        g += sunTint * (spikes * 0.55 + fine * 0.18) * exp(-d * 5.5) * (quality > 0.5 ? 1.0 : 0.0);
        // halo: a thin ring round the sun split into colours by the lens
        float hr = d - 0.34;
        g += vec3(smoothstep(0.022, 0.0, abs(hr + 0.008)), smoothstep(0.022, 0.0, abs(hr)), smoothstep(0.022, 0.0, abs(hr - 0.008))) *
             0.045 * smoothstep(0.9, 0.2, d);
        // ghosts along the line through the screen centre: soft hexagons (the aperture's shape), rings and discs,
        // each tinted by the coatings
        vec2 axis = (vec2(0.5) - sunUV.xy);
        for (int k = 0; k < 6; ++k) {
            float t = k == 0 ? -0.35 : k == 1 ? 0.42 : k == 2 ? 0.7 : k == 3 ? 1.0 : k == 4 ? 1.35 : 1.75;
            vec2 gp = sunUV.xy + axis * 2.0 * t * 0.5;
            vec2 q = (uv - gp) * asp;
            float gr = k == 0 ? 0.02 : k == 3 ? 0.1 : k == 5 ? 0.16 : 0.03 + 0.012 * float(k);
            vec2 aq = abs(q);
            float hex = max(aq.x * 0.866 + aq.y * 0.5, aq.y);
            float disc = smoothstep(gr, gr * 0.75, hex);
            float ring = smoothstep(gr * 0.12, 0.0, abs(hex - gr * 0.92));
            float shape = (k == 3 || k == 5) ? ring * 0.8 + disc * 0.15 : disc;
            vec3 tint = k == 0 ? vec3(1.0, 0.75, 0.4) : k == 1 ? vec3(0.45, 1.0, 0.55) : k == 2 ? vec3(1.0, 0.45, 0.3)
                      : k == 3 ? vec3(0.4, 0.65, 1.0) : k == 4 ? vec3(0.9, 0.5, 1.0) : vec3(0.5, 0.85, 1.0);
            g += tint * shape * (k == 5 ? 0.035 : 0.055);
        }
        col += g * vis;
        col = mix(col, col * 0.9 + sunTint * 0.10, vis * 0.35);   // veiling haze when looking into the sun
    }
    // ghosts of every bright source (lamps, headlights, the sun off chrome): the bloom image mirrored through the
    // centre at a few scales, faded towards the frame edge, split into colours, plus a thin halo ring
    if (bloomOn > 0.0 && quality > 1.5) {
        vec2 tuv = vec2(1.0) - uv;
        vec2 gv = (vec2(0.5) - tuv) * 0.38;
        vec3 gh = vec3(0.0);
        for (int i = 1; i <= 4; ++i) {
            vec2 o = tuv + gv * float(i);
            if (o.x < 0.0 || o.x > 1.0 || o.y < 0.0 || o.y > 1.0) continue;
            float w = pow(1.0 - min(length(vec2(0.5) - o) / 0.7071, 1.0), 6.0);
            vec2 ca = normalize(gv + 1e-5) * px * 4.0 * float(i);
            vec3 b = vec3(texture(bloomTex, o + ca).r, texture(bloomTex, o).g, texture(bloomTex, o - ca).b);
            gh += max(b - 0.35, 0.0) * w * (i == 2 ? vec3(0.5, 0.8, 1.0) : i == 3 ? vec3(1.0, 0.7, 0.45) : vec3(0.9));
        }
        vec2 hv = normalize(gv + 1e-5) * 0.42;
        vec2 ho = tuv + hv;
        if (ho.x > 0.0 && ho.x < 1.0 && ho.y > 0.0 && ho.y < 1.0) {
            float hw = pow(1.0 - min(length(vec2(0.5) - fract(ho)) / 0.7071, 1.0), 5.0);
            gh += max(texture(bloomTex, ho).rgb - 0.35, 0.0) * hw * vec3(0.8, 0.9, 1.0) * 1.5;
        }
        col += gh * bloomOn * 0.35;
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
    col *= mix(vec3(0.95, 0.99, 1.06), vec3(1.03, 1.0, 0.96), smoothstep(0.15, 0.8, lum0));
    // ACES filmic reference transform (fitted RRT + ODT): saturated highlights roll off to white the way film does
    const mat3 acesIn = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
    const mat3 acesOut = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
    vec3 av = acesIn * (col * 1.75);
    av = (av * (av + 0.0245786) - 0.000090537) / (av * (0.983729 * av + 0.4329510) + 0.238081);
    col = clamp(acesOut * av, 0.0, 1.0);
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    // print curve: deeper shadows, a firm middle, highlights that keep their colour
    col = mix(col, col * col * (3.0 - 2.0 * col), 0.38);
    col = clamp(mix(vec3(l), col, 1.16 - desaturate), 0.0, 1.0);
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
    if (z >= 0.99999) { finalColor = vec4(1.0, 0.0, 0.0, 0.0); return; }   // sky: open, and no bounced light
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


// ---- volumetric light: march each pixel's view ray through a thin, drifting haze up to the first surface. Sunlight
// is scattered where the shadow map says it reaches (shafts between trees and buildings, darker air in a forest),
// lamps light a glowing halo of mist around them, and headlights cut cones through dust, rain and night air.
// Drawn at reduced resolution with a per-frame jitter; the temporal AA averages the noise away.
inline const char* kVolFS = R"(uniform sampler2D depthTex;
uniform sampler2D shadowMap;
uniform mat4 invVP;
uniform mat4 lightVP;
uniform vec3 camPos;
uniform vec2 outSize;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform vec3 ambient;
uniform vec4 medium;      // x density (1/m), y height falloff (1/m), z valley floor height, w patchiness
uniform float time;
uniform float frameN;
uniform int steps;
uniform float maxDist;
uniform float shadowOn;
uniform vec4 lDir[8];
uniform vec4 lPos[8];
uniform vec4 lCol[8];
uniform int lCount;
uniform vec3 headPos;
uniform vec3 headDir;
uniform float headOn;
uniform vec4 rivPos[4];
uniform vec4 rivDir[4];
out vec4 finalColor;
float IGN(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float Hash3(vec3 q) { return fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float Noise3(vec3 q) {
    vec3 i = floor(q), f = fract(q);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(Hash3(i), Hash3(i + vec3(1, 0, 0)), f.x), mix(Hash3(i + vec3(0, 1, 0)), Hash3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(Hash3(i + vec3(0, 0, 1)), Hash3(i + vec3(1, 0, 1)), f.x), mix(Hash3(i + vec3(0, 1, 1)), Hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float HG(float mu, float g) { float g2 = g * g; return (1.0 - g2) / (12.566 * pow(1.0 + g2 - 2.0 * g * mu, 1.5)); }
float SunVis(vec3 p) {
    if (shadowOn < 0.5) return 1.0;
    vec4 lp = lightVP * vec4(p, 1.0);
    vec3 c = lp.xyz / lp.w * 0.5 + 0.5;
    if (c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || c.z >= 1.0) return 1.0;
    return c.z - 0.002 > texture(shadowMap, c.xy).r ? 0.0 : 1.0;
}
float Density(vec3 p) {
    float h = exp(-max(p.y - medium.z, 0.0) * medium.y);
    float nz = Noise3(p * 0.045 + vec3(time * 0.35, time * 0.05, time * 0.2)) * 0.65 + Noise3(p * 0.17 + vec3(0.0, -time * 0.3, 0.0)) * 0.35;
    return medium.x * h * mix(1.0, 0.25 + 1.5 * nz, medium.w);
}
vec3 Spot(vec3 p, vec3 pos, vec3 dir, float on) {
    vec3 L = pos - p;
    float d = length(L);
    float c = dot(-L / max(d, 1e-3), dir);
    float cone = smoothstep(0.86, 0.96, c) + smoothstep(0.6, 0.86, c) * 0.12;
    return vec3(1.0, 0.94, 0.84) * on * cone * 3.0 / (1.0 + d * d / 300.0) * smoothstep(90.0, 40.0, d);
}
void main() {
    vec2 uv = gl_FragCoord.xy / outSize;
    float z = texture(depthTex, uv).r;
    vec4 w = invVP * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
    vec3 P = w.xyz / w.w;
    vec3 rd = P - camPos;
    float tMax = length(rd);
    rd /= max(tMax, 1e-4);
    tMax = min(tMax, maxDist);
    float jit = IGN(gl_FragCoord.xy + frameN * 5.588238);
    float dt = tMax / float(steps);
    float muS = dot(rd, sunDir);
    float phS = HG(muS, 0.62) * 0.75 + HG(muS, -0.25) * 0.25;
    vec3 acc = vec3(0.0);
    float T = 1.0;
    for (int i = 0; i < 32; ++i) {
        if (i >= steps) break;
        float t = (float(i) + jit) * dt;
        vec3 p = camPos + rd * t;
        float sig = Density(p);
        if (sig < 1e-6) continue;
        vec3 Ls = sunColor * phS * SunVis(p) + ambient * 0.05;
        for (int k = 0; k < 8; ++k) {
            if (k >= lCount) break;
            vec3 L = lPos[k].xyz - p;
            float d2 = dot(L, L);
            float r = lPos[k].w * 0.7;
            if (d2 > r * r) continue;
            float side = lDir[k].w > 0.5 ? smoothstep(-0.1, 0.5, dot(-L, lDir[k].xyz) / max(sqrt(d2), 1e-3)) : 1.0;
            Ls += lCol[k].rgb * 0.6 / (d2 + 1.5) * (1.0 - smoothstep(r * 0.4, r, sqrt(d2))) * side;
        }
        if (headOn > 0.0) Ls += Spot(p, headPos, headDir, headOn) * 0.9;
        for (int k = 0; k < 4; ++k)
            if (rivDir[k].w > 0.0) Ls += Spot(p, rivPos[k].xyz, rivDir[k].xyz, rivDir[k].w) * 0.9;
        acc += T * sig * Ls * dt;
        T *= exp(-sig * dt);
    }
    finalColor = vec4(acc, 1.0);
}
)";

// adds the (upsampled) volumetric light onto the scene
inline const char* kVolCompFS = R"(uniform sampler2D src;
uniform vec2 outSize;
uniform float strength;
out vec4 finalColor;
void main() {
    vec2 uv = gl_FragCoord.xy / outSize;
    finalColor = vec4(texture(src, uv).rgb * strength, 1.0);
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
uniform mat4 trackPrev;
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
    if (trackObj.w > 0.0 && distance(wp, trackObj.xyz) < trackObj.w) pw = (trackPrev * vec4(wp, 1.0)).xyz;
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

// ---- impostor bake: whole trees rendered once into the foliage atlas (soft light from the front and above)
inline const char* kBakeVS = R"(in vec3 vertexPosition;
in vec2 vertexTexCoord;
in vec3 vertexNormal;
in vec4 vertexColor;
uniform mat4 mvp;
out vec2 fragTexCoord;
out vec4 fragColor;
out vec3 fragNormal;
void main() {
    fragTexCoord = vertexTexCoord;
    fragColor = vertexColor;
    fragNormal = vertexNormal;
    gl_Position = mvp * vec4(vertexPosition, 1.0);
}
)";

inline const char* kBakeFS = R"(in vec2 fragTexCoord;
in vec4 fragColor;
in vec3 fragNormal;
uniform sampler2D texture0;
out vec4 finalColor;
void main() {
    vec3 c = fragColor.rgb;
    if (fragTexCoord.x > 1.5) {
        vec4 t = texture(texture0, fragTexCoord - 2.0);
        if (t.a < 0.5) discard;
        c *= t.rgb * 1.3;
    }
    vec3 n = normalize(fragNormal);
    if (n.z < 0.0) n = -n;
    float l = 0.66 + 0.34 * max(dot(n, normalize(vec3(0.3, 0.75, 0.6))), 0.0);
    finalColor = vec4(c * l, 1.0);
}
)";

// Prepends the right #version line: GLSL 330 on desktop GL, GLSL ES 300 on OpenGL ES 3 (Android).
inline std::string Build(const char* body, bool gles, bool fragment) {
    std::string h = gles ? "#version 300 es\nprecision highp float;\n" : "#version 330\n";
    if (gles && fragment) h += "precision highp sampler2D;\n";
    return h + body;
}

}  // namespace rally::shaders
