// Dustline Rally - renderer implementation.
#include "renderer.hpp"
#include <cstring>
#include "shaders.hpp"
#include "mesh_builder.hpp"

#include "rlgl.h"
#if defined(__EMSCRIPTEN__) || defined(__ANDROID__)
#include <GLES3/gl3.h>
#define DUSTLINE_GLES3_DIRECT 1
#endif

#include <cstdlib>
#include <string>
#include <vector>

// The few GL entry points rlgl does not wrap (cube maps with half float faces, mipmaps of a cube map). OpenGL ES 3 and
// WebGL 2 link them directly; desktop GL fetches them through GLFW, which raylib bundles.
#if defined(DUSTLINE_GLES3_DIRECT)
#define DL_GL(name) gl##name
#else
extern "C" void* glfwGetProcAddress(const char* procname);
namespace {
typedef unsigned int DlEnum;
struct DlGlFns {
    void (*GenTextures)(int, unsigned int*) = nullptr;
    void (*DeleteTextures)(int, const unsigned int*) = nullptr;
    void (*BindTexture)(DlEnum, unsigned int) = nullptr;
    void (*TexImage2D)(DlEnum, int, int, int, int, int, DlEnum, DlEnum, const void*) = nullptr;
    void (*TexParameteri)(DlEnum, DlEnum, int) = nullptr;
    void (*GenerateMipmap)(DlEnum) = nullptr;
    void (*Enable)(DlEnum) = nullptr;
    bool ok = false;
    void Load() {
        if (ok) return;
        GenTextures = (decltype(GenTextures))glfwGetProcAddress("glGenTextures");
        DeleteTextures = (decltype(DeleteTextures))glfwGetProcAddress("glDeleteTextures");
        BindTexture = (decltype(BindTexture))glfwGetProcAddress("glBindTexture");
        TexImage2D = (decltype(TexImage2D))glfwGetProcAddress("glTexImage2D");
        TexParameteri = (decltype(TexParameteri))glfwGetProcAddress("glTexParameteri");
        GenerateMipmap = (decltype(GenerateMipmap))glfwGetProcAddress("glGenerateMipmap");
        Enable = (decltype(Enable))glfwGetProcAddress("glEnable");
        ok = GenTextures && DeleteTextures && BindTexture && TexImage2D && TexParameteri && GenerateMipmap && Enable;
    }
} dlgl;
}  // namespace
#define DL_GL(name) dlgl.name
#endif
#ifndef GL_TEXTURE_CUBE_MAP
#define GL_TEXTURE_CUBE_MAP 0x8513
#define GL_TEXTURE_CUBE_MAP_POSITIVE_X 0x8515
#define GL_RGBA 0x1908
#define GL_UNSIGNED_BYTE 0x1401
#define GL_TEXTURE_MIN_FILTER 0x2801
#define GL_TEXTURE_MAG_FILTER 0x2800
#define GL_LINEAR 0x2601
#define GL_LINEAR_MIPMAP_LINEAR 0x2703
#define GL_TEXTURE_WRAP_S 0x2802
#define GL_TEXTURE_WRAP_T 0x2803
#define GL_CLAMP_TO_EDGE 0x812F
#endif
#ifndef GL_RGBA16F
#define GL_RGBA16F 0x881A
#define GL_HALF_FLOAT 0x140B
#endif
#ifndef GL_RGBA8
#define GL_RGBA8 0x8058
#endif
#ifndef GL_TEXTURE_WRAP_R
#define GL_TEXTURE_WRAP_R 0x8072
#endif
#ifndef GL_TEXTURE_MAX_LEVEL
#define GL_TEXTURE_MAX_LEVEL 0x813D
#endif
#ifndef GL_TEXTURE_CUBE_MAP_SEAMLESS
#define GL_TEXTURE_CUBE_MAP_SEAMLESS 0x884F
#endif

namespace rally {

static const int kEnvSlot = 5;      // reflection probe cube map (lit shader)
static const int kGroundSlot = 6;   // terrain grid for the grass (lit vertex shader)
static const int kGroundColSlot = 12;
static const int kPhotoNSlot = 8;   // photo normal / roughness / AO maps: slots 8-11 (lit shader)

static const int kShadowSlot = 14;
static const int kSceneDepthSlot = 13;
static const int kBloomSlot = 12;
static const int kAoSlot = 11;
static const int kPassSrcSlot = 10;
static const int kHistSlot = 9;
static const int kLumSlot = 8;
static const int kShadowFarSlot = 7;

// colour texture for a render target: RGBA16F (HDR) when asked, else RGBA8
static unsigned int MakeColorTexture(int w, int h, bool half) {
    if (!half) return rlLoadTexture(nullptr, w, h, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8, 1);
#if defined(DUSTLINE_GLES3_DIRECT)
    GLuint id = 0;
    glGenTextures(1, &id);
    glBindTexture(GL_TEXTURE_2D, id);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA16F, w, h, 0, GL_RGBA, GL_HALF_FLOAT, nullptr);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
    glBindTexture(GL_TEXTURE_2D, 0);
    return id;
#else
    return rlLoadTexture(nullptr, w, h, PIXELFORMAT_UNCOMPRESSED_R16G16B16A16, 1);
#endif
}

// a colour-only target (bloom levels, AO); falls back to 8 bit if the half float one is not renderable
static RenderTexture2D LoadColorTarget(int w, int h, bool half) {
    RenderTexture2D t{};
    t.id = rlLoadFramebuffer();
    if (t.id == 0) return t;
    rlEnableFramebuffer(t.id);
    t.texture.id = MakeColorTexture(w, h, half);
    t.texture.width = w;
    t.texture.height = h;
    t.texture.format = half ? PIXELFORMAT_UNCOMPRESSED_R16G16B16A16 : PIXELFORMAT_UNCOMPRESSED_R8G8B8A8;
    t.texture.mipmaps = 1;
    rlFramebufferAttach(t.id, t.texture.id, RL_ATTACHMENT_COLOR_CHANNEL0, RL_ATTACHMENT_TEXTURE2D, 0);
    bool ok = rlFramebufferComplete(t.id);
    rlDisableFramebuffer();
    if (!ok) {
        rlUnloadFramebuffer(t.id);
        rlUnloadTexture(t.texture.id);
        if (half) return LoadColorTarget(w, h, false);
        return RenderTexture2D{};
    }
    SetTextureFilter(t.texture, TEXTURE_FILTER_BILINEAR);
    SetTextureWrap(t.texture, TEXTURE_WRAP_CLAMP);
    return t;
}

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

// Photo-scanned surface: colour from NAME.jpg, height (displacement) from NAME_h.jpg packed into alpha.
static Texture2D LoadPhotoTexture(const char* name) {
    std::string base = std::string("tex/") + name;
#if defined(__ANDROID__)
    std::vector<std::string> dirs = {""};  // APK assets are read through the asset manager
#else
    std::vector<std::string> dirs = {std::string(GetApplicationDirectory()) + "assets/", "assets/"};
#endif
    for (const std::string& d : dirs) {
        std::string cp = d + base + ".jpg", hp = d + base + "_h.jpg";
#if !defined(__ANDROID__)
        if (!FileExists(cp.c_str())) continue;
#endif
        Image c = LoadImage(cp.c_str());
        if (!c.data) continue;
        ImageFormat(&c, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8);
        Image h = LoadImage(hp.c_str());
        Color* px = (Color*)c.data;
        if (h.data) {
            ImageFormat(&h, PIXELFORMAT_UNCOMPRESSED_GRAYSCALE);
            ImageResize(&h, c.width, c.height);
            const unsigned char* hp8 = (const unsigned char*)h.data;
            for (int i = 0; i < c.width * c.height; ++i) px[i].a = hp8[i];
            UnloadImage(h);
        } else {
            for (int i = 0; i < c.width * c.height; ++i) px[i].a = 128;
        }
        return MakeTexture(c);
    }
    return Texture2D{};
}

// The scan's surface detail: normal x / y and roughness from NAME_n.jpg, ambient occlusion (NAME_ao.jpg) in alpha.
static Texture2D LoadPhotoNormal(const char* name) {
    std::string base = std::string("tex/") + name;
#if defined(__ANDROID__)
    std::vector<std::string> dirs = {""};
#else
    std::vector<std::string> dirs = {std::string(GetApplicationDirectory()) + "assets/", "assets/"};
#endif
    for (const std::string& d : dirs) {
        std::string np = d + base + "_n.jpg", ap = d + base + "_ao.jpg";
#if !defined(__ANDROID__)
        if (!FileExists(np.c_str())) continue;
#endif
        Image n = LoadImage(np.c_str());
        if (!n.data) continue;
        ImageFormat(&n, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8);
        Image a = LoadImage(ap.c_str());
        Color* px = (Color*)n.data;
        if (a.data) {
            ImageFormat(&a, PIXELFORMAT_UNCOMPRESSED_GRAYSCALE);
            ImageResize(&a, n.width, n.height);
            const unsigned char* a8 = (const unsigned char*)a.data;
            for (int i = 0; i < n.width * n.height; ++i) px[i].a = a8[i];
            UnloadImage(a);
        } else {
            for (int i = 0; i < n.width * n.height; ++i) px[i].a = 255;
        }
        return MakeTexture(n);
    }
    return Texture2D{};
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

// Foliage atlas, 512 x 256: left half a cluster of broad leaves, right half a fir branch with its stem running
// from the bottom edge (base) to the top edge (tip). Grey levels are tinted by the vertex colour; the alpha is
// cut at 0.5. Mip levels are rescaled in alpha so leaves keep their coverage in the distance instead of
// thinning out, and transparent texels carry the leaf grey so no dark or white fringes bleed in.
// The foliage atlas: a leaf cluster and a fir branch drawn here, then (in the right half) the impostors, four whole
// conifers rendered at start-up and passed in as a 512 x 256 image.
static Texture2D GenFoliageTexture(const Image* impostors = nullptr) {
    const int W = 1024, H = 256;
    std::vector<float> lum(W * H, 0.0f), alpha(W * H, 0.0f);
    auto plot = [&](int x, int y, float l, float a) {
        if (x < 0 || y < 0 || x >= W || y >= H) return;
        int i = y * W + x;
        if (a >= alpha[i] - 0.02f) { lum[i] = l; alpha[i] = std::max(alpha[i], a); }
    };
    // a soft-edged segment of given thickness
    auto segment = [&](float x0, float y0, float x1, float y1, float th, float l0, float l1, int clipX0, int clipX1) {
        int bx0 = (int)std::floor(std::min(x0, x1) - th - 1), bx1 = (int)std::ceil(std::max(x0, x1) + th + 1);
        int by0 = (int)std::floor(std::min(y0, y1) - th - 1), by1 = (int)std::ceil(std::max(y0, y1) + th + 1);
        float dx = x1 - x0, dy = y1 - y0, L2 = std::max(dx * dx + dy * dy, 1e-4f);
        for (int y = by0; y <= by1; ++y)
            for (int x = std::max(bx0, clipX0); x <= std::min(bx1, clipX1); ++x) {
                float t = Sat(((x - x0) * dx + (y - y0) * dy) / L2);
                float ex = x - (x0 + dx * t), ey = y - (y0 + dy * t);
                float d = std::sqrt(ex * ex + ey * ey);
                float a = Sat(th - d + 0.5f);
                if (a > 0) plot(x, y, l0 + (l1 - l0) * t, a);
            }
    };
    Rng rng(4242);
    // ---- broad leaves (x 0..255): twigs first, then ~70 leaves drawn back to front
    for (int k = 0; k < 6; ++k) {
        float a = rng.Range(0.0f, kTwoPi);
        segment(128, 128, 128 + std::cos(a) * 100, 128 + std::sin(a) * 100, 1.4f, 0.32f, 0.3f, 0, 255);
    }
    for (int k = 0; k < 75; ++k) {
        float rad = 98.0f * std::sqrt(rng.F());
        float pa = rng.Range(0.0f, kTwoPi);
        float cx = 128 + std::cos(pa) * rad, cy = 128 + std::sin(pa) * rad;
        float len = rng.Range(16.0f, 28.0f) * (1.15f - 0.35f * rad / 98.0f), wid = len * rng.Range(0.36f, 0.5f);
        float ang = pa + rng.Range(-0.7f, 0.7f);
        float ca = std::cos(ang), sa = std::sin(ang);
        float tone = rng.Range(0.62f, 1.0f);
        int R = (int)len + 2;
        for (int y = (int)cy - R; y <= (int)cy + R; ++y)
            for (int x = std::max(0, (int)cx - R); x <= std::min(255, (int)cx + R); ++x) {
                float lx = (x - cx) * ca + (y - cy) * sa, ly = -(x - cx) * sa + (y - cy) * ca;
                // pointed oval: wide in the middle, narrowing to the tip
                float t = lx / len;
                if (t < -0.5f || t > 0.5f) continue;
                float halfW = wid * 0.5f * std::sqrt(std::max(0.0f, 1.0f - 4.0f * t * t)) * (1.0f - 0.35f * (t + 0.5f));
                float e = halfW - std::fabs(ly);
                if (e < -0.5f) continue;
                float a = Sat(e + 0.5f);
                float side = ly > 0 ? 1.0f : 0.86f;                       // two halves catch light differently
                float rib = 1.0f - 0.25f * Sat(1.2f - std::fabs(ly));      // darker midrib
                float l = tone * side * rib * (0.88f + 0.12f * Sat(e / 3.0f));
                plot(x, y, l, a);
            }
    }
    // fade the cluster's outline so it reads as a round clump
    for (int y = 0; y < H; ++y)
        for (int x = 0; x < 256; ++x) {
            float d = std::sqrt((x - 128.0f) * (x - 128.0f) + (y - 128.0f) * (y - 128.0f)) / 126.0f;
            if (d > 0.92f) alpha[y * W + x] *= Sat((1.0f - d) / 0.08f);
        }
    // ---- fir branch (x 256..511): stem bottom -> top with needles sweeping forward, side shoots
    auto needles = [&](float x0, float y0, float x1, float y1, float baseLen, float th) {
        float dx = x1 - x0, dy = y1 - y0, L = std::sqrt(dx * dx + dy * dy);
        float ux = dx / L, uy = dy / L, px = -uy, py = ux;
        segment(x0, y0, x1, y1, th, 0.34f, 0.42f, 256, 511);
        for (float s = 0; s < L; s += 1.6f) {
            float t = s / L;
            float nl = baseLen * (1.0f - 0.7f * t) * rng.Range(0.75f, 1.1f);
            for (int side = -1; side <= 1; side += 2) {
                float sx = x0 + ux * s, sy = y0 + uy * s;
                float fx = ux * 0.62f + px * side * 0.78f, fy = uy * 0.62f + py * side * 0.78f;
                float tone = rng.Range(0.6f, 1.0f) * (0.8f + 0.2f * t);
                segment(sx, sy, sx + fx * nl, sy + fy * nl, 0.8f, tone * 0.7f, tone, 256, 511);
            }
        }
    };
    needles(384, 252, 384, 6, 30.0f, 2.2f);
    for (int k = 0; k < 6; ++k) {
        float t = 0.12f + k * 0.13f;
        float sy = 252 - t * 246;
        float side = (k & 1) ? 1.0f : -1.0f;
        float len = 80.0f * (1.0f - t * 0.8f);
        needles(384, sy, 384 + side * len * 0.75f, sy - len * 0.66f, 20.0f * (1.0f - t * 0.6f), 1.3f);
    }
    // ---- image with coverage-preserving mips
    Image img = GenImageColor(W, H, BLANK);
    Color* px = (Color*)img.data;
    for (int i = 0; i < W * H; ++i) {
        float l = alpha[i] > 0.01f ? lum[i] : 0.62f;
        unsigned char c = (unsigned char)Clampf(l * 255.0f, 0, 255);
        px[i] = Color{c, c, c, (unsigned char)Clampf(alpha[i] * 255.0f, 0, 255)};
    }
    if (impostors && impostors->data && impostors->width == 512 && impostors->height == H &&
        impostors->format == PIXELFORMAT_UNCOMPRESSED_R8G8B8A8) {
        const Color* ip = (const Color*)impostors->data;
        for (int y = 0; y < H; ++y)
            for (int x = 0; x < 512; ++x) px[y * W + 512 + x] = ip[y * 512 + x];
    }
    ImageMipmaps(&img);
    auto coverage = [](const Color* d, int n, float scale) {
        int c = 0;
        for (int i = 0; i < n; ++i) c += d[i].a * scale > 127.5f;
        return (float)c / n;
    };
    {
        const Color* l0 = (const Color*)img.data;
        float target = coverage(l0, W * H, 1.0f);
        size_t off = (size_t)W * H;
        int w = W / 2, h = H / 2;
        for (int m = 1; m < img.mipmaps && w >= 1 && h >= 1; ++m) {
            Color* lv = (Color*)img.data + off;
            float lo = 1.0f, hi = 8.0f;
            for (int it = 0; it < 14; ++it) {
                float mid = 0.5f * (lo + hi);
                if (coverage(lv, w * h, mid) < target) lo = mid; else hi = mid;
            }
            for (int i = 0; i < w * h; ++i) lv[i].a = (unsigned char)Clampf(lv[i].a * hi, 0, 255);
            off += (size_t)w * h;
            w = std::max(1, w / 2);
            h = std::max(1, h / 2);
        }
    }
    Texture2D t = LoadTextureFromImage(img);
    UnloadImage(img);
    SetTextureFilter(t, TEXTURE_FILTER_TRILINEAR);
    SetTextureWrap(t, TEXTURE_WRAP_CLAMP);
    return t;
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

// a 24 bit depth texture (WebGL 2 only takes sized depth formats up to 24 bit with UNSIGNED_INT; raylib may ask for 32)
static unsigned int MakeDepthTexture(int w, int h) {
#if defined(DUSTLINE_GLES3_DIRECT)
    GLuint dt = 0;
    glGenTextures(1, &dt);
    glBindTexture(GL_TEXTURE_2D, dt);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_DEPTH_COMPONENT24, w, h, 0, GL_DEPTH_COMPONENT, GL_UNSIGNED_INT, nullptr);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
    glBindTexture(GL_TEXTURE_2D, 0);
    return dt;
#else
    return rlLoadTextureDepth(w, h, false);
#endif
}

static RenderTexture2D LoadShadowTarget(int size) {
    RenderTexture2D target{};
    target.id = rlLoadFramebuffer();
    target.texture.width = size;
    target.texture.height = size;
    if (target.id > 0) {
        rlEnableFramebuffer(target.id);
        target.depth.id = MakeDepthTexture(size, size);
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
static RenderTexture2D LoadSceneTarget(int w, int h, bool& depthOk, bool& half) {
    RenderTexture2D t{};
    depthOk = false;
    t.id = rlLoadFramebuffer();
    if (t.id == 0) { half = false; return LoadRenderTexture(w, h); }
    rlEnableFramebuffer(t.id);
    t.texture.id = MakeColorTexture(w, h, half);
    t.texture.width = w;
    t.texture.height = h;
    t.texture.format = half ? PIXELFORMAT_UNCOMPRESSED_R16G16B16A16 : PIXELFORMAT_UNCOMPRESSED_R8G8B8A8;
    t.texture.mipmaps = 1;
#if defined(DUSTLINE_GLES3_DIRECT)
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
        rlUnloadFramebuffer(t.id);
        rlUnloadTexture(t.texture.id);
        if (half) {
            TraceLog(LOG_INFO, "Dustline: half float scene target not renderable, using 8 bit");
            half = false;
            return LoadSceneTarget(w, h, depthOk, half);
        }
        TraceLog(LOG_WARNING, "Dustline: scene depth texture unsupported, post effects without depth");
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
    bloomDown = load(nullptr, shaders::kBloomDownFS);
    bloomUp = load(nullptr, shaders::kBloomUpFS);
    aoShader = load(nullptr, shaders::kAoFS);
    taaShader = load(nullptr, shaders::kTaaFS);
    lumShader = load(nullptr, shaders::kLumFS);
    volShader = load(nullptr, shaders::kVolFS);
    volComp = load(nullptr, shaders::kVolCompFS);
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
    locCarWx = GetShaderLocation(lit, "carWx");
    locCarDents = GetShaderLocation(lit, "carDents");
    {
        float dz[32] = {};
        SetShaderValueV(lit, locCarDents, dz, SHADER_UNIFORM_VEC4, 8);
    }
    locGrassMode = GetShaderLocation(lit, "grassMode");
    locGrassInfo = GetShaderLocation(lit, "grassInfo");
    locGroundTex = GetShaderLocation(lit, "groundTex");
    locGroundCol = GetShaderLocation(lit, "groundCol");
    locGroundInfo = GetShaderLocation(lit, "groundInfo");
    {
        int gs = kGroundSlot, gc = kGroundColSlot;
        SetShaderValue(lit, locGroundTex, &gs, SHADER_UNIFORM_INT);
        SetShaderValue(lit, locGroundCol, &gc, SHADER_UNIFORM_INT);
        float off = 0.0f;
        SetShaderValue(lit, locGrassMode, &off, SHADER_UNIFORM_FLOAT);
    }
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
    locLeafMode = GetShaderLocation(lit, "leafMode");
    locPropDetail = GetShaderLocation(lit, "propDetail");
    locDepthLeaf = GetShaderLocation(depth, "leafMode");
    locLitFrame = GetShaderLocation(lit, "frameN");
    locShadowExt = GetShaderLocation(lit, "shadowExt");
    SetRivalLights(nullptr, nullptr, nullptr, 0);
    SetCarSurface(false);
    SetSway(0.0f);
    locSnapRes = GetShaderLocation(lit, "snapRes");
    locEnvMap = GetShaderLocation(lit, "envMap");
    locEnvInfo = GetShaderLocation(lit, "envInfo");
    locQuality = GetShaderLocation(lit, "quality");
    locMatTags = GetShaderLocation(lit, "matTags");
    locLPos = GetShaderLocation(lit, "lPos");
    locLCol = GetShaderLocation(lit, "lCol");
    locLDir = GetShaderLocation(lit, "lDir");
    locLCount = GetShaderLocation(lit, "lCount");
    SetShaderValue(lit, locLCount, &nLights, SHADER_UNIFORM_INT);
    SetMaterialTags(false);
    {
        int es = kEnvSlot;
        SetShaderValue(lit, locEnvMap, &es, SHADER_UNIFORM_INT);
        Vector3 off{0, 0, 0};
        SetShaderValue(lit, locEnvInfo, &off, SHADER_UNIFORM_VEC3);
    }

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
    locSkyProbe = GetShaderLocation(sky, "probe");
    locSkyQuality = GetShaderLocation(sky, "quality");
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
    locPostFlow = GetShaderLocation(post, "dropFlow");
    locPostRays = GetShaderLocation(post, "rays");
    locPostDepth = GetShaderLocation(post, "depthTex");
    locPostDepthOn = GetShaderLocation(post, "depthOn");
    locPostInvVP = GetShaderLocation(post, "invVP");
    locPostPrevVP = GetShaderLocation(post, "prevVP");
    locPostCamPos = GetShaderLocation(post, "camPos");
    locPostMotion = GetShaderLocation(post, "motionBlur");
    locPostTrack = GetShaderLocation(post, "trackObj");
    locPostTrackD = GetShaderLocation(post, "trackPrev");
    locPostDof = GetShaderLocation(post, "dof");
    locPostHaze = GetShaderLocation(post, "haze");
    locPostExhaust = GetShaderLocation(post, "exhaust");
    locPostDirt = GetShaderLocation(post, "lensDirt");
    locPostExposure = GetShaderLocation(post, "exposure");
    locPostFilter = GetShaderLocation(post, "filterMode");
    locPostQuality = GetShaderLocation(post, "quality");
    locPostUpscale = GetShaderLocation(post, "upscale");
    {
        int slot = kSceneDepthSlot;
        SetShaderValue(post, locPostDepth, &slot, SHADER_UNIFORM_INT);
    }
    locPostBloom = GetShaderLocation(post, "bloomTex");
    locPostBloomOn = GetShaderLocation(post, "bloomOn");
    locPostAo = GetShaderLocation(post, "aoTex");
    locPostAoTexel = GetShaderLocation(post, "aoTexel");
    locPostAoOn = GetShaderLocation(post, "aoOn");
    {
        int b = kBloomSlot, a = kAoSlot, src = kPassSrcSlot, dslot = kSceneDepthSlot;
        SetShaderValue(post, locPostBloom, &b, SHADER_UNIFORM_INT);
        SetShaderValue(post, locPostAo, &a, SHADER_UNIFORM_INT);
        locBdSrc = GetShaderLocation(bloomDown, "src");
        locBdTexel = GetShaderLocation(bloomDown, "srcTexel");
        locBdOut = GetShaderLocation(bloomDown, "outSize");
        locBdPre = GetShaderLocation(bloomDown, "prefilter");
        locBdThr = GetShaderLocation(bloomDown, "threshold");
        locBuSrc = GetShaderLocation(bloomUp, "src");
        locBuTexel = GetShaderLocation(bloomUp, "srcTexel");
        locBuOut = GetShaderLocation(bloomUp, "outSize");
        SetShaderValue(bloomDown, locBdSrc, &src, SHADER_UNIFORM_INT);
        SetShaderValue(bloomUp, locBuSrc, &src, SHADER_UNIFORM_INT);
        locAoDepth = GetShaderLocation(aoShader, "depthTex");
        locAoInvVP = GetShaderLocation(aoShader, "invVP");
        locAoVP = GetShaderLocation(aoShader, "vp");
        locAoCam = GetShaderLocation(aoShader, "camPos");
        locAoOut = GetShaderLocation(aoShader, "outSize");
        locAoTexel = GetShaderLocation(aoShader, "depthTexel");
        locAoSamples = GetShaderLocation(aoShader, "samples");
        SetShaderValue(aoShader, locAoDepth, &dslot, SHADER_UNIFORM_INT);
#if defined(DUSTLINE_LIGHT)
        int ns = 8;
#else
        int ns = 12;
#endif
        SetShaderValue(aoShader, locAoSamples, &ns, SHADER_UNIFORM_INT);
        locAoScene = GetShaderLocation(aoShader, "sceneTex");
        locAoSun = GetShaderLocation(aoShader, "sunDir");
        SetShaderValue(aoShader, locAoScene, &src, SHADER_UNIFORM_INT);

        int hs = kHistSlot, ls = kLumSlot;
        locTaaCur = GetShaderLocation(taaShader, "curTex");
        locTaaHist = GetShaderLocation(taaShader, "histTex");
        locTaaDepth = GetShaderLocation(taaShader, "depthTex");
        locTaaInvVP = GetShaderLocation(taaShader, "invVP");
        locTaaCurVP = GetShaderLocation(taaShader, "curVP");
        locTaaPrevVP = GetShaderLocation(taaShader, "prevVP");
        locTaaOut = GetShaderLocation(taaShader, "outSize");
        locTaaTexel = GetShaderLocation(taaShader, "texel");
        locTaaTrack = GetShaderLocation(taaShader, "trackObj");
        locTaaTrackD = GetShaderLocation(taaShader, "trackPrev");
        locTaaReset = GetShaderLocation(taaShader, "reset");
        SetShaderValue(taaShader, locTaaCur, &src, SHADER_UNIFORM_INT);
        SetShaderValue(taaShader, locTaaHist, &hs, SHADER_UNIFORM_INT);
        SetShaderValue(taaShader, locTaaDepth, &dslot, SHADER_UNIFORM_INT);
        locLumSrc = GetShaderLocation(lumShader, "src");
        locLumRate = GetShaderLocation(lumShader, "rate");
        SetShaderValue(lumShader, locLumSrc, &src, SHADER_UNIFORM_INT);
        locPostLum = GetShaderLocation(post, "lumTex");
        locPostAuto = GetShaderLocation(post, "autoExp");
        locPostTaa = GetShaderLocation(post, "taaOn");
        locPostSsr = GetShaderLocation(post, "ssrWet");
        locPostCurVPJ = GetShaderLocation(post, "curVPJ");
        SetShaderValue(post, locPostLum, &ls, SHADER_UNIFORM_INT);
        // volumetric light
        locVolDepth = GetShaderLocation(volShader, "depthTex");
        locVolShadow = GetShaderLocation(volShader, "shadowMap");
        locVolInvVP = GetShaderLocation(volShader, "invVP");
        locVolLightVP = GetShaderLocation(volShader, "lightVP");
        locVolCam = GetShaderLocation(volShader, "camPos");
        locVolOut = GetShaderLocation(volShader, "outSize");
        locVolSunDir = GetShaderLocation(volShader, "sunDir");
        locVolSunCol = GetShaderLocation(volShader, "sunColor");
        locVolAmb = GetShaderLocation(volShader, "ambient");
        locVolMedium = GetShaderLocation(volShader, "medium");
        locVolTime = GetShaderLocation(volShader, "time");
        locVolFrame = GetShaderLocation(volShader, "frameN");
        locVolSteps = GetShaderLocation(volShader, "steps");
        locVolMax = GetShaderLocation(volShader, "maxDist");
        locVolShadowOn = GetShaderLocation(volShader, "shadowOn");
        locVolLPos = GetShaderLocation(volShader, "lPos");
        locVolLCol = GetShaderLocation(volShader, "lCol");
        locVolLCount = GetShaderLocation(volShader, "lCount");
        locVolLDir = GetShaderLocation(volShader, "lDir");
        locVolHeadPos = GetShaderLocation(volShader, "headPos");
        locVolHeadDir = GetShaderLocation(volShader, "headDir");
        locVolHeadOn = GetShaderLocation(volShader, "headOn");
        locVolRivPos = GetShaderLocation(volShader, "rivPos");
        locVolRivDir = GetShaderLocation(volShader, "rivDir");
        int shs = kShadowSlot;
        SetShaderValue(volShader, locVolDepth, &dslot, SHADER_UNIFORM_INT);
        SetShaderValue(volShader, locVolShadow, &shs, SHADER_UNIFORM_INT);
        locVcSrc = GetShaderLocation(volComp, "src");
        locVcOut = GetShaderLocation(volComp, "outSize");
        locVcStr = GetShaderLocation(volComp, "strength");
        SetShaderValue(volComp, locVcSrc, &src, SHADER_UNIFORM_INT);
    }

    Image detailImg = GenDetailImage();
    Image roadImg = GenRoadImage();
    detailRetro = MakeRetroTexture(detailImg, 32, 32);
    roadRetro = MakeRetroTexture(roadImg, 32, 64);
    detailTex = MakeTexture(detailImg);
    roadTex = MakeTexture(roadImg);
    smokeTex = GenSmokeTexture();
    leafTex = GenFoliageTexture();
    BakeImpostors();
    whiteTex = Texture2D{rlGetTextureIdDefault(), 1, 1, 1, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8};
    LoadPhotos();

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
    locLightVPFar = GetShaderLocation(lit, "lightVPFar");
    locShadowFarMap = GetShaderLocation(lit, "shadowFarMap");
    locShadowFarOn = GetShaderLocation(lit, "shadowFarOn");
    locShadowFarTexel = GetShaderLocation(lit, "shadowFarTexel");
    if (farShadows) {
        shadowFar = LoadShadowTarget(2048);
        int fs = kShadowFarSlot;
        SetShaderValue(lit, locShadowFarMap, &fs, SHADER_UNIFORM_INT);
        float ft = 1.0f / 2048.0f;
        SetShaderValue(lit, locShadowFarTexel, &ft, SHADER_UNIFORM_FLOAT);
    }
    float texel = 1.0f / shadowRes;
    SetShaderValue(lit, locShadowTexel, &texel, SHADER_UNIFORM_FLOAT);
    SetShaderValue(lit, locShadowExt, &shadowExtent, SHADER_UNIFORM_FLOAT);
    return true;
}

// the adapted brightness the eye adaptation works from (debug output only; reads back from the GPU)
float Renderer::DebugAdaptedLum() const {
    if (!lumRT.id) return -1.0f;
    void* px = rlReadTexturePixels(lumRT.texture.id, 1, 1, lumRT.texture.format);
    if (!px) return -1.0f;
    float e;
    if (lumRT.texture.format == PIXELFORMAT_UNCOMPRESSED_R16G16B16A16) {
        unsigned short h = ((unsigned short*)px)[0];
        int ex = (h >> 10) & 31, m = h & 1023;
        e = ex == 0 ? m / 1024.0f / 16384.0f : std::ldexp(1.0f + m / 1024.0f, ex - 15);
    } else {
        e = ((unsigned char*)px)[0] / 255.0f;
    }
    MemFree(px);
    return std::exp2(e * 16.0f - 9.0f);
}

void Renderer::Unload() {
    UnloadShader(lit);
    UnloadShader(depth);
    UnloadShader(sky);
    UnloadShader(post);
    UnloadShader(bloomDown);
    UnloadShader(bloomUp);
    UnloadShader(aoShader);
    UnloadShader(taaShader);
    UnloadShader(lumShader);
    if (grassMesh.vertexCount > 0) UnloadMesh(grassMesh);
    grassMesh = Mesh{};
    UnloadShader(volShader);
    UnloadShader(volComp);
    FreePostTargets();
    MemFree(litMat.maps);
    MemFree(depthMat.maps);
    MemFree(skyMat.maps);
    UnloadMesh(skyMesh);
    UnloadTexture(detailTex);
    UnloadTexture(roadTex);
    UnloadTexture(detailRetro);
    UnloadTexture(roadRetro);
    UnloadTexture(smokeTex);
    UnloadTexture(leafTex);
    for (Texture2D& t : photo)
        if (t.id) UnloadTexture(t);
    for (Texture2D& t : photoN)
        if (t.id) UnloadTexture(t);
    if (scene.id) UnloadRenderTexture(scene);
    FreeProbe();
    for (RenderTexture2D* sm : {&shadow, &shadowFar})
        if (sm->id) {
            rlUnloadFramebuffer(sm->id);
            rlUnloadTexture(sm->depth.id);
        }
}

void Renderer::LoadPhotos() {
    // real-world size of one tile of the scan, and how deep its relief is (parallax)
    struct Def { const char* name; float metres, depth; };
    static const Def defs[PhCount] = {{"grass", 2.0f, 0.035f}, {"soil", 2.0f, 0.03f}, {"rock", 4.0f, 0.12f}, {"snow", 3.0f, 0.03f},
                                      {"sand", 2.5f, 0.02f}, {"gravel", 2.4f, 0.05f}, {"asphalt", 3.0f, 0.008f},
                                      {"concrete", 2.7f, 0.006f}, {"brick", 2.0f, 0.022f}, {"bark", 1.0f, 0.03f},
                                      {"plaster", 2.2f, 0.006f}};
    photoOk = true;
    photoNOk = true;
    for (int i = 0; i < PhCount; ++i) {
        photo[i] = LoadPhotoTexture(defs[i].name);
        photoN[i] = LoadPhotoNormal(defs[i].name);
        photoTileM[i] = defs[i].metres;
        photoDepthM[i] = defs[i].depth;
        if (!photo[i].id) photoOk = false;
        if (!photoN[i].id) photoNOk = false;
    }
    if (!photoNOk) TraceLog(LOG_WARNING, "DUSTLINE: photo normal maps missing, using height bumps");
    if (!photoOk) TraceLog(LOG_WARNING, "DUSTLINE: photo textures missing, using procedural surfaces");
    locPhotoOn = GetShaderLocation(lit, "photoOn");
    locPhotoTile = GetShaderLocation(lit, "photoTile");
    locRockTone = GetShaderLocation(lit, "rockTone");
    const char* names[4] = {"photo0", "photo1", "photo2", "photo3"};
    const char* nnames[4] = {"photoN0", "photoN1", "photoN2", "photoN3"};
    for (int i = 0; i < 4; ++i) {
        int slot = 1 + i, nslot = kPhotoNSlot + i;
        SetShaderValue(lit, GetShaderLocation(lit, names[i]), &slot, SHADER_UNIFORM_INT);
        SetShaderValue(lit, GetShaderLocation(lit, nnames[i]), &nslot, SHADER_UNIFORM_INT);
    }
    locPhotoDepth = GetShaderLocation(lit, "photoDepth");
    locPhotoN = GetShaderLocation(lit, "photoNOn");
}

// the four photo surfaces a material kind uses, in slots 1-4 (photo0..photo3 in the lit shader)
void Renderer::BindPhotos(MatKind k) {
    float on = 0.0f;
    int set[4] = {-1, -1, -1, -1};
    if (photoOk && !retro) {
        switch (k) {
            case MatKind::Terrain: set[0] = groundA; set[1] = groundB; set[2] = PhRock; set[3] = PhSnow; on = 1; break;
            case MatKind::Road: set[0] = roadPhoto; on = 1; break;
            case MatKind::Prop:
                set[0] = PhBrick; set[1] = PhConcrete; set[2] = PhPlaster; set[3] = PhRock;
                on = photoPropsOn ? 1.0f : 0.0f;
                break;
            case MatKind::Foliage: set[0] = PhBark; set[1] = PhRock; on = 1; break;
            default: break;
        }
    }
    SetShaderValue(lit, locPhotoOn, &on, SHADER_UNIFORM_FLOAT);
    if (on < 0.5f) return;
    float tile[4] = {1, 1, 1, 1}, depthM[4] = {0, 0, 0, 0};
    // normal maps from medium up; parallax depth from high up (the shader picks the step count from the preset)
    float nOn = photoNOk && quality >= 1 ? 1.0f : 0.0f;
    for (int i = 0; i < 4; ++i) {
        if (set[i] < 0) continue;
        tile[i] = 1.0f / photoTileM[set[i]];
        depthM[i] = photoDepthM[set[i]];
        rlActiveTextureSlot(1 + i);
        rlEnableTexture(photo[set[i]].id);
        if (nOn > 0) {
            rlActiveTextureSlot(kPhotoNSlot + i);
            rlEnableTexture(photoN[set[i]].id);
        }
    }
    rlActiveTextureSlot(0);
    SetShaderValue(lit, locPhotoTile, tile, SHADER_UNIFORM_VEC4);
    SetShaderValue(lit, locPhotoDepth, depthM, SHADER_UNIFORM_VEC4);
    SetShaderValue(lit, locPhotoN, &nOn, SHADER_UNIFORM_FLOAT);
}

void Renderer::ApplyTheme(const Theme& t) {
    roadStyle = t.roadStyle;
    // which scans dress the ground: green land, snowfields, desert sand or the concrete drift park
    if (t.snowyTrees) { groundA = PhSnow; groundB = PhSnow; }
    else if (t.desert) { groundA = PhSand; groundB = PhSand; }
    else if (t.roadStyle == 3) { groundA = PhConcrete; groundB = PhConcrete; }
    else { groundA = PhGrass; groundB = PhSoil; }
    roadPhoto = t.roadStyle == 1 || t.roadStyle == 2 ? PhAsphalt : t.roadStyle == 3 ? PhConcrete : t.snowyTrees ? PhSnow : PhGravel;
    rockTone = ColorVec(t.rock);
    if (locRockTone >= 0) SetShaderValue(lit, locRockTone, &rockTone, SHADER_UNIFORM_VEC3);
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
    lightK = t.night ? (t.dusk ? 0.75f : 1.0f) : 0.22f;
    // the air the volumetric light lights up: some haze everywhere, thicker in rain, snow and at night
    // (the stage fog already dims the scene with distance; this is only the light the air scatters on top)
    medium = {0.0006f + t.fogDensity * 0.08f + t.rain * 0.0022f + t.snowfall * 0.0015f + (t.night ? 0.0016f : 0.0f), 0.012f, 0.0f,
              t.rain > 0 ? 0.4f : 0.7f};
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

void Renderer::SetLocalLights(const std::vector<LightSrc>& world, Vector3 eye) {
    int cap = retro ? 0 : quality >= 3 ? 24 : quality == 2 ? 16 : quality == 1 ? 8 : 4;
    struct Cand { float score; const LightSrc* l; float k; };
    static std::vector<Cand> cands;
    cands.clear();
    auto consider = [&](const LightSrc& l, float k) {
        float I = 18.0f * std::sqrt(l.power) * k;
        float d2 = Vector3DistanceSqr(l.pos, eye);
        float r = std::sqrt(I / 0.015f);
        if (d2 > (r + 60.0f) * (r + 60.0f)) return;
        cands.push_back({I / (d2 + 100.0f), &l, k});
    };
    if (cap > 0) {
        for (const LightSrc& l : world) consider(l, lightK);
        for (const LightSrc& l : dynLights) consider(l, 1.0f);
    }
    int n = std::min<int>(cap, (int)cands.size());
    std::partial_sort(cands.begin(), cands.begin() + n, cands.end(), [](const Cand& a, const Cand& b) { return a.score > b.score; });
    for (int i = 0; i < n; ++i) {
        const LightSrc& l = *cands[i].l;
        float I = 18.0f * std::sqrt(l.power) * cands[i].k;
        // the last few fade with their rank, so lights swapping in and out of the set do not pop
        float fade = Sat((float)(n - i) / 4.0f + (n < cap ? 1.0f : 0.0f));
        lPos[i * 4 + 0] = l.pos.x; lPos[i * 4 + 1] = l.pos.y; lPos[i * 4 + 2] = l.pos.z;
        lPos[i * 4 + 3] = std::sqrt(I / 0.015f);
        lCol[i * 4 + 0] = l.col.x * I * fade; lCol[i * 4 + 1] = l.col.y * I * fade; lCol[i * 4 + 2] = l.col.z * I * fade;
        lCol[i * 4 + 3] = I * fade;
        float dl = Vector3Length(l.dir);
        lDir[i * 4 + 0] = dl > 0 ? l.dir.x / dl : 0; lDir[i * 4 + 1] = dl > 0 ? l.dir.y / dl : 0; lDir[i * 4 + 2] = dl > 0 ? l.dir.z / dl : 0;
        lDir[i * 4 + 3] = dl > 0 ? 1.0f : 0.0f;
    }
    nLights = n;
    dynLights.clear();
    SetShaderValue(lit, locLCount, &nLights, SHADER_UNIFORM_INT);
    if (n > 0) {
        SetShaderValueV(lit, locLPos, lPos, SHADER_UNIFORM_VEC4, n);
        SetShaderValueV(lit, locLCol, lCol, SHADER_UNIFORM_VEC4, n);
        SetShaderValueV(lit, locLDir, lDir, SHADER_UNIFORM_VEC4, n);
    }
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
    for (int i = 0; i < 16; ++i) { rivPosV[i] = p[i]; rivDirV[i] = d[i]; }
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
    hdr = !retro;
    scene = LoadSceneTarget(w, h, sceneDepth, hdr);
    camCut = true;
    FreePostTargets();
    if (!retro) {
        // bloom levels from half size down to about 1/64, the AO at half size
#if defined(DUSTLINE_LIGHT)
        const int maxLv = 5;
#else
        const int maxLv = kMaxBloom;
#endif
        int bw = w / 2, bh = h / 2;
        for (int i = 0; i < maxLv && bw >= 8 && bh >= 8; ++i) {
            bloomRT[i] = LoadColorTarget(bw, bh, hdr);
            if (bloomRT[i].id == 0) break;
            bloomLevels = i + 1;
            bw /= 2;
            bh /= 2;
        }
        if (sceneDepth) aoRT = LoadColorTarget(std::max(8, w / 2), std::max(8, h / 2), false);
        if (sceneDepth) {
            for (auto& hrt : histRT) hrt = LoadColorTarget(w, h, hdr);
            if (!histRT[0].id || !histRT[1].id) {
                for (auto& hrt : histRT) if (hrt.id) UnloadRenderTexture(hrt);
                histRT[0] = histRT[1] = RenderTexture2D{};
            }
        }
        lumRT = LoadColorTarget(1, 1, hdr);
        if (sceneDepth) {
            // volumetric light at half size (quarter on the medium preset)
            int dv = quality >= 2 ? 2 : 4;
            volRT = LoadColorTarget(std::max(8, w / dv), std::max(8, h / dv), hdr);
        }
    }
    targetRetro = retro;
    SetTextureFilter(scene.texture, retro ? TEXTURE_FILTER_POINT : TEXTURE_FILTER_BILINEAR);
    SetTextureWrap(scene.texture, TEXTURE_WRAP_CLAMP);
}

// --------------------------------------------------------------------------- passes
void Renderer::BeginShadowPass(Vector3 focus, int cascade) {
    shadowPass = true;
    shadowCascade = cascade;
    const float ext = cascade ? farExtent : shadowExtent;
    const int res = cascade ? shadowFar.depth.width : shadowRes;
    Vector3 fwdL = Neg(sunDir);
    Vector3 rightL = Vector3Normalize(Vector3CrossProduct(fwdL, {0, 1, 0}));
    Vector3 upL = Vector3CrossProduct(rightL, fwdL);
    float texel = ext / res;
    float x = Vector3DotProduct(focus, rightL), y = Vector3DotProduct(focus, upL);
    float sx = std::floor(x / texel) * texel, sy = std::floor(y / texel) * texel;
    focus = Vector3Add(focus, Vector3Add(Vector3Scale(rightL, sx - x), Vector3Scale(upL, sy - y)));

    Camera3D lc{};
    lc.target = focus;
    lc.position = Vector3Add(focus, Vector3Scale(sunDir, cascade ? 900.0f : 300.0f));
    lc.up = {0, 1, 0};
    lc.fovy = ext;
    lc.projection = CAMERA_ORTHOGRAPHIC;

    rlActiveTextureSlot(kShadowSlot);
    rlDisableTexture();
    rlActiveTextureSlot(kShadowFarSlot);
    rlDisableTexture();
    rlActiveTextureSlot(0);

    BeginTextureMode(cascade ? shadowFar : shadow);
    ClearBackground(WHITE);
    if (cascade) rlSetClipPlanes(250.0, 1700.0);
    else rlSetClipPlanes(100.0, 520.0);
    BeginMode3D(lc);
    Matrix v = rlGetMatrixModelview();
    Matrix p = rlGetMatrixProjection();
    (cascade ? lightVPFar : lightVP) = MatrixMultiply(v, p);
    if (cascade) farValid = true;
}

void Renderer::EndShadowPass() {
    EndMode3D();
    EndTextureMode();
    shadowPass = false;
    kindValid = false;
}

// per-frame lit shader state shared by the probe faces and the main view: clock, shadow maps, style, fog
void Renderer::PrepareLit(float time) {
    SetShaderValue(lit, locWTime, &time, SHADER_UNIFORM_FLOAT);
    SetShaderValueMatrix(lit, locLightVP, lightVP);
    float on = UseShadowMap() ? 1.0f : 0.0f;
    SetShaderValue(lit, locShadowOn, &on, SHADER_UNIFORM_FLOAT);
    float farOn = (on > 0 && farShadows && shadowFar.id && farValid) ? 1.0f : 0.0f;
    SetShaderValue(lit, locShadowFarOn, &farOn, SHADER_UNIFORM_FLOAT);
    SetShaderValueMatrix(lit, locLightVPFar, lightVPFar);
    rlActiveTextureSlot(kShadowFarSlot);
    if (farOn > 0) rlEnableTexture(shadowFar.depth.id); else rlDisableTexture();
    rlActiveTextureSlot(0);
    float rf = retro ? 1.0f : 0.0f;
    SetShaderValue(lit, locRetro, &rf, SHADER_UNIFORM_FLOAT);
    Vector2 snap{(float)scene.texture.width, (float)scene.texture.height};
    SetShaderValue(lit, locSnapRes, &snap, SHADER_UNIFORM_VEC2);
    float fd = FogDensity();
    SetShaderValue(lit, locFogDensity, &fd, SHADER_UNIFORM_FLOAT);
    rlActiveTextureSlot(kShadowSlot);
    rlEnableTexture(shadow.depth.id);
    rlActiveTextureSlot(0);
    kindValid = false;
}

void Renderer::DrawSky(Vector3 at, float time, float radius) {
    SetShaderValue(sky, locSkyTime, &time, SHADER_UNIFORM_FLOAT);
    float pr = probePass ? 1.0f : 0.0f;
    SetShaderValue(sky, locSkyProbe, &pr, SHADER_UNIFORM_FLOAT);
    rlDisableDepthMask();
    rlDisableBackfaceCulling();
    Matrix xf = MatrixMultiply(MatrixScale(radius, radius, radius), MatrixTranslate(at.x, at.y, at.z));
    DrawMesh(skyMesh, skyMat, xf);
    rlEnableBackfaceCulling();
    rlEnableDepthMask();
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
        Matrix mv = rlGetMatrixModelview(), proj = rlGetMatrixProjection();
        curVP = MatrixMultiply(mv, proj);
        curVPJ = curVP;
        jitter = {0, 0};
        if (TaaActive()) {
            // Halton (2, 3) sub-pixel offsets, eight per cycle
            auto halton = [](unsigned i, unsigned b) {
                float f = 1.0f, r = 0.0f;
                while (i > 0) { f /= (float)b; r += f * (float)(i % b); i /= b; }
                return r;
            };
            unsigned k = (frameIdx % 8) + 1;
            jitter = {(halton(k, 2) - 0.5f) * 2.0f / scene.texture.width, (halton(k, 3) - 0.5f) * 2.0f / scene.texture.height};
            Matrix pj = MatrixMultiply(proj, MatrixTranslate(jitter.x, jitter.y, 0.0f));
            rlSetMatrixProjection(pj);
            curVPJ = MatrixMultiply(mv, pj);
        }
        ++frameIdx;
        float fn = (float)(frameIdx % 64);
        SetShaderValue(lit, locLitFrame, &fn, SHADER_UNIFORM_FLOAT);
        Vector3 fwd = Vector3Normalize(Vector3Subtract(cam.target, cam.position));
        if (Vector3Distance(cam.position, prevCamPos) > 6.0f || Vector3DotProduct(fwd, prevCamFwd) < 0.9f) camCut = true;
        prevCamPos = cam.position;
        prevCamFwd = fwd;
    }
    PrepareLit(time);
    SetShaderValue(lit, locViewPos, &cam.position, SHADER_UNIFORM_VEC3);
    BindProbe();
    DrawSky(cam.position, time, 1500.0f);
}

// --------------------------------------------------------------------------- reflection probe
void Renderer::FreeProbe() {
    for (int k = 0; k < 2; ++k) {
        for (int f = 0; f < 6; ++f)
            if (probeFbo[k][f]) {
                // detach the shared depth first: rlUnloadFramebuffer deletes whatever depth it finds attached
                rlFramebufferAttach(probeFbo[k][f], 0, RL_ATTACHMENT_DEPTH, RL_ATTACHMENT_TEXTURE2D, 0);
                rlUnloadFramebuffer(probeFbo[k][f]);
            }
        if (probeCube[k]) rlUnloadTexture(probeCube[k]);
        probeCube[k] = 0;
        for (int f = 0; f < 6; ++f) probeFbo[k][f] = 0;
    }
    if (probeDepth) rlUnloadTexture(probeDepth);
    probeDepth = 0;
    probeValid = false;
    probeFaces = 0;
}

bool Renderer::MakeProbe(int size) {
    FreeProbe();
    probeSize = size;
#if !defined(DUSTLINE_GLES3_DIRECT)
    dlgl.Load();
    if (!dlgl.ok) return false;
    DL_GL(Enable)(GL_TEXTURE_CUBE_MAP_SEAMLESS);
#endif
    probeLevels = 1;
    while ((size >> probeLevels) > 0) ++probeLevels;
    for (int attempt = 0; attempt < 2; ++attempt) {
        probeHdr = attempt == 0 && hdr;
        if (attempt == 1 && !hdr) break;
        bool ok = true;
        for (int k = 0; k < 2 && ok; ++k) {
            unsigned int id = 0;
            DL_GL(GenTextures)(1, &id);
            DL_GL(BindTexture)(GL_TEXTURE_CUBE_MAP, id);
            for (int f = 0; f < 6; ++f)
                DL_GL(TexImage2D)(GL_TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, probeHdr ? GL_RGBA16F : GL_RGBA8, size, size, 0, GL_RGBA,
                                  probeHdr ? GL_HALF_FLOAT : GL_UNSIGNED_BYTE, nullptr);
            DL_GL(TexParameteri)(GL_TEXTURE_CUBE_MAP, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
            DL_GL(TexParameteri)(GL_TEXTURE_CUBE_MAP, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
            DL_GL(TexParameteri)(GL_TEXTURE_CUBE_MAP, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
            DL_GL(TexParameteri)(GL_TEXTURE_CUBE_MAP, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
            DL_GL(TexParameteri)(GL_TEXTURE_CUBE_MAP, GL_TEXTURE_WRAP_R, GL_CLAMP_TO_EDGE);
            DL_GL(TexParameteri)(GL_TEXTURE_CUBE_MAP, GL_TEXTURE_MAX_LEVEL, probeLevels - 1);
            DL_GL(GenerateMipmap)(GL_TEXTURE_CUBE_MAP);
            DL_GL(BindTexture)(GL_TEXTURE_CUBE_MAP, 0);
            probeCube[k] = id;
        }
        if (!probeDepth) probeDepth = MakeDepthTexture(size, size);
        for (int k = 0; k < 2 && ok; ++k)
            for (int f = 0; f < 6 && ok; ++f) {
                unsigned int fb = rlLoadFramebuffer();
                rlEnableFramebuffer(fb);
                rlFramebufferAttach(fb, probeCube[k], RL_ATTACHMENT_COLOR_CHANNEL0, RL_ATTACHMENT_CUBEMAP_POSITIVE_X + f, 0);
                rlFramebufferAttach(fb, probeDepth, RL_ATTACHMENT_DEPTH, RL_ATTACHMENT_TEXTURE2D, 0);
                ok = rlFramebufferComplete(fb);
                rlDisableFramebuffer();
                probeFbo[k][f] = fb;
            }
        if (ok) {
            TraceLog(LOG_INFO, "Dustline: reflection probe %dpx (%s)", size, probeHdr ? "half float" : "8 bit");
            return true;
        }
        FreeProbe();
        probeSize = size;
    }
    TraceLog(LOG_WARNING, "Dustline: reflection probe unavailable");
    return false;
}

void Renderer::BindProbe() {
    bool on = probeValid && !retro && probeCube[probeRead];
    rlActiveTextureSlot(kEnvSlot);
    rlEnableTextureCubemap(on ? probeCube[probeRead] : 0);
    rlActiveTextureSlot(0);
    Vector3 info{on ? 1.0f : 0.0f, (float)(probeLevels - 1), probePass ? 1.0f : 0.0f};
    SetShaderValue(lit, locEnvInfo, &info, SHADER_UNIFORM_VEC3);
}

void Renderer::UpdateProbe(Vector3 center, float time, const std::function<void()>& draw) {
    static const bool noProbe = std::getenv("DL_NOPROBE") != nullptr;
    if (retro || noProbe) {
        probeValid = false;
        return;
    }
    int want = quality >= 3 ? 256 : quality == 2 ? 128 : 64;
    if (probeSize != want && !MakeProbe(want)) return;
    if (!probeCube[0]) return;
    // a jump (new stage, replay cut, teleport) restarts the sweep and draws all six faces at once
    if (probeValid && Vector3Distance(center, probeCenter) > 45.0f) {
        probeValid = false;
        probeFaces = 0;
    }
    int n = 6;
    if (probeValid) {
        unsigned t = probeTick++;
        n = quality >= 3 ? 2 : quality == 2 ? 1 : quality == 1 ? (t % 2 == 0 ? 1 : 0) : (t % 8 == 0 ? 1 : 0);
    }
    if (n <= 0) return;
    static const Vector3 dirs[6] = {{1, 0, 0}, {-1, 0, 0}, {0, 1, 0}, {0, -1, 0}, {0, 0, 1}, {0, 0, -1}};
    static const Vector3 ups[6] = {{0, -1, 0}, {0, -1, 0}, {0, 0, 1}, {0, 0, -1}, {0, -1, 0}, {0, -1, 0}};
    Camera3D saved = cam;
    probePass = true;
    PrepareLit(time);
    int w = 1 - probeRead;
    for (int i = 0; i < n; ++i) {
        if (probeFaces == 0) probeCenter = center;
        int f = probeFaces;
        Camera3D fc{};
        fc.position = probeCenter;
        fc.target = Vector3Add(probeCenter, dirs[f]);
        fc.up = ups[f];
        fc.fovy = 90.0f;
        fc.projection = CAMERA_PERSPECTIVE;
        cam = fc;
        RenderTexture2D rt{};
        rt.id = probeFbo[w][f];
        rt.texture = Texture2D{probeCube[w], probeSize, probeSize, 1, probeHdr ? PIXELFORMAT_UNCOMPRESSED_R16G16B16A16 : PIXELFORMAT_UNCOMPRESSED_R8G8B8A8};
        rt.depth = Texture2D{probeDepth, probeSize, probeSize, 1, 19};
        BeginTextureMode(rt);
        ClearBackground(fog);
        rlSetClipPlanes(0.25, 2000.0);
        BeginMode3D(fc);
        SetShaderValue(lit, locViewPos, &probeCenter, SHADER_UNIFORM_VEC3);
        BindProbe();
        kindValid = false;
        DrawSky(probeCenter, time, 1500.0f);
        draw();
        EndMode3D();
        EndTextureMode();
        if (++probeFaces == 6) {
            // the sweep is complete: blur levels for rough reflections and ambient light, then read from it
            rlActiveTextureSlot(0);
            DL_GL(BindTexture)(GL_TEXTURE_CUBE_MAP, probeCube[w]);
            DL_GL(GenerateMipmap)(GL_TEXTURE_CUBE_MAP);
            DL_GL(BindTexture)(GL_TEXTURE_CUBE_MAP, 0);
            probeRead = w;
            w = 1 - w;
            probeValid = true;
            probeFaces = 0;
        }
    }
    probePass = false;
    cam = saved;
    kindValid = false;
}

void Renderer::SetQuality(int q) {
    quality = std::clamp(q, 0, 3);
    int ns = quality >= 3 ? 16 : quality == 2 ? 12 : 8;
    SetShaderValue(aoShader, locAoSamples, &ns, SHADER_UNIFORM_INT);
    float qf = (float)quality;
    SetShaderValue(lit, locQuality, &qf, SHADER_UNIFORM_FLOAT);
    SetShaderValue(post, locPostQuality, &qf, SHADER_UNIFORM_FLOAT);
    SetShaderValue(sky, locSkyQuality, &quality, SHADER_UNIFORM_INT);
    grassBuiltQ = -1;
    // the volumetric target's size follows the preset: rebuild the targets on the next frame
    if (scene.id) {
        UnloadRenderTexture(scene);
        scene = RenderTexture2D{};
        FreePostTargets();
    }
}

void Renderer::EndScenePass() {
    EndMode3D();
    EndTextureMode();
}

void Renderer::FreePostTargets() {
    for (int i = 0; i < kMaxBloom; ++i)
        if (bloomRT[i].id) {
            UnloadRenderTexture(bloomRT[i]);
            bloomRT[i] = RenderTexture2D{};
        }
    bloomLevels = 0;
    if (aoRT.id) UnloadRenderTexture(aoRT);
    aoRT = RenderTexture2D{};
    for (auto& hrt : histRT) {
        if (hrt.id) UnloadRenderTexture(hrt);
        hrt = RenderTexture2D{};
    }
    histValid = false;
    if (lumRT.id) UnloadRenderTexture(lumRT);
    lumRT = RenderTexture2D{};
    if (volRT.id) UnloadRenderTexture(volRT);
    volRT = RenderTexture2D{};
    lastPresent = -1.0f;
}

// full-target pass: the active shader reads its source from kPassSrcSlot
static void FullPass(RenderTexture2D& dst, Shader& sh, unsigned int srcTex, bool additive) {
    rlActiveTextureSlot(kPassSrcSlot);
    rlEnableTexture(srcTex);
    rlActiveTextureSlot(0);
    BeginTextureMode(dst);
    if (!additive) ClearBackground(BLACK);
    BeginShaderMode(sh);
    if (additive) BeginBlendMode(BLEND_ADDITIVE);
    DrawRectangle(0, 0, dst.texture.width, dst.texture.height, WHITE);
    if (additive) EndBlendMode();
    EndShaderMode();
    EndTextureMode();
    rlActiveTextureSlot(kPassSrcSlot);
    rlDisableTexture();
    rlActiveTextureSlot(0);
}

void Renderer::RenderBloomAndAo() {
    if (retro) return;
    static const bool noAo = std::getenv("DL_NOAO") != nullptr;
    if (noAo) ambientOcclusion = false;
    if (aoRT.id && sceneDepth && ambientOcclusion) {
        rlActiveTextureSlot(kSceneDepthSlot);
        rlEnableTexture(scene.depth.id);
        rlActiveTextureSlot(0);
        SetShaderValueMatrix(aoShader, locAoInvVP, MatrixInvert(curVPJ));
        SetShaderValueMatrix(aoShader, locAoVP, curVPJ);
        SetShaderValue(aoShader, locAoSun, &sunDir, SHADER_UNIFORM_VEC3);
        rlActiveTextureSlot(kPassSrcSlot);
        rlEnableTexture(scene.texture.id);
        SetShaderValue(aoShader, locAoCam, &cam.position, SHADER_UNIFORM_VEC3);
        Vector2 os{(float)aoRT.texture.width, (float)aoRT.texture.height};
        Vector2 dt{1.0f / scene.texture.width, 1.0f / scene.texture.height};
        SetShaderValue(aoShader, locAoOut, &os, SHADER_UNIFORM_VEC2);
        SetShaderValue(aoShader, locAoTexel, &dt, SHADER_UNIFORM_VEC2);
        BeginTextureMode(aoRT);
        ClearBackground(WHITE);
        BeginShaderMode(aoShader);
        rlDrawRenderBatchActive();
        rlDisableColorBlend();
        DrawRectangle(0, 0, aoRT.texture.width, aoRT.texture.height, WHITE);
        rlDrawRenderBatchActive();
        rlEnableColorBlend();
        EndShaderMode();
        EndTextureMode();
        rlActiveTextureSlot(kSceneDepthSlot);
        rlDisableTexture();
        rlActiveTextureSlot(kPassSrcSlot);
        rlDisableTexture();
        rlActiveTextureSlot(0);
    }
    if (bloomLevels > 0) {
        float thr = hdr ? 1.05f : 0.72f;
        SetShaderValue(bloomDown, locBdThr, &thr, SHADER_UNIFORM_FLOAT);
        unsigned int src = scene.texture.id;
        int sw = scene.texture.width, sh = scene.texture.height;
        for (int i = 0; i < bloomLevels; ++i) {
            Vector2 tx{1.0f / sw, 1.0f / sh};
            Vector2 os{(float)bloomRT[i].texture.width, (float)bloomRT[i].texture.height};
            float pre = i == 0 ? 1.0f : 0.0f;
            SetShaderValue(bloomDown, locBdTexel, &tx, SHADER_UNIFORM_VEC2);
            SetShaderValue(bloomDown, locBdOut, &os, SHADER_UNIFORM_VEC2);
            SetShaderValue(bloomDown, locBdPre, &pre, SHADER_UNIFORM_FLOAT);
            FullPass(bloomRT[i], bloomDown, src, false);
            src = bloomRT[i].texture.id;
            sw = bloomRT[i].texture.width;
            sh = bloomRT[i].texture.height;
        }
        for (int i = bloomLevels - 1; i > 0; --i) {
            Vector2 tx{1.0f / bloomRT[i].texture.width, 1.0f / bloomRT[i].texture.height};
            Vector2 os{(float)bloomRT[i - 1].texture.width, (float)bloomRT[i - 1].texture.height};
            SetShaderValue(bloomUp, locBuTexel, &tx, SHADER_UNIFORM_VEC2);
            SetShaderValue(bloomUp, locBuOut, &os, SHADER_UNIFORM_VEC2);
            FullPass(bloomRT[i - 1], bloomUp, bloomRT[i].texture.id, true);
        }
    }
}

void Renderer::RenderTaaAndExposure(float time) {
    if (retro) return;
    bool taa = TaaActive() && histRT[0].id;
    if (taa) {
        int nxt = 1 - histCur;
        rlActiveTextureSlot(kPassSrcSlot);
        rlEnableTexture(scene.texture.id);
        rlActiveTextureSlot(kHistSlot);
        rlEnableTexture(histRT[histCur].texture.id);
        rlActiveTextureSlot(kSceneDepthSlot);
        rlEnableTexture(scene.depth.id);
        rlActiveTextureSlot(0);
        SetShaderValueMatrix(taaShader, locTaaInvVP, MatrixInvert(curVPJ));
        SetShaderValueMatrix(taaShader, locTaaCurVP, curVP);
        SetShaderValueMatrix(taaShader, locTaaPrevVP, prevVP);
        Vector2 os{(float)scene.texture.width, (float)scene.texture.height};
        Vector2 tx{1.0f / os.x, 1.0f / os.y};
        SetShaderValue(taaShader, locTaaOut, &os, SHADER_UNIFORM_VEC2);
        SetShaderValue(taaShader, locTaaTexel, &tx, SHADER_UNIFORM_VEC2);
        float tr[4] = {pp.trackPos.x, pp.trackPos.y, pp.trackPos.z, pp.trackRadius};
        SetShaderValue(taaShader, locTaaTrack, tr, SHADER_UNIFORM_VEC4);
        SetShaderValueMatrix(taaShader, locTaaTrackD, pp.trackPrev);
        float rs = (!histValid || camCut) ? 1.0f : 0.0f;
        SetShaderValue(taaShader, locTaaReset, &rs, SHADER_UNIFORM_FLOAT);
        BeginTextureMode(histRT[nxt]);
        BeginShaderMode(taaShader);
        rlDrawRenderBatchActive();
        rlDisableColorBlend();
        DrawRectangle(0, 0, histRT[nxt].texture.width, histRT[nxt].texture.height, WHITE);
        rlDrawRenderBatchActive();
        rlEnableColorBlend();
        EndShaderMode();
        EndTextureMode();
        rlActiveTextureSlot(kHistSlot);
        rlDisableTexture();
        rlActiveTextureSlot(kSceneDepthSlot);
        rlDisableTexture();
        rlActiveTextureSlot(kPassSrcSlot);
        rlDisableTexture();
        rlActiveTextureSlot(0);
        histCur = nxt;
        histValid = true;
    } else {
        histValid = false;
    }
    if (lumRT.id) {
        float dt = lastPresent < 0.0f ? 1.0f : std::clamp(time - lastPresent, 0.0f, 0.5f);
        float rate = (lastPresent < 0.0f || camCut) ? 1.0f : std::max(0.03f, 1.0f - std::exp(-dt * 1.8f));
        lastPresent = time;
        SetShaderValue(lumShader, locLumRate, &rate, SHADER_UNIFORM_FLOAT);
        rlActiveTextureSlot(kPassSrcSlot);
        rlEnableTexture(scene.texture.id);
        rlActiveTextureSlot(0);
        BeginTextureMode(lumRT);
        BeginShaderMode(lumShader);
        BeginBlendMode(BLEND_ALPHA);
        DrawRectangle(0, 0, 1, 1, WHITE);
        EndBlendMode();
        EndShaderMode();
        EndTextureMode();
        rlActiveTextureSlot(kPassSrcSlot);
        rlDisableTexture();
        rlActiveTextureSlot(0);
    }
}

void Renderer::RenderVolumetrics(float time) {
    if (!VolumetricOn()) return;
    rlActiveTextureSlot(kSceneDepthSlot);
    rlEnableTexture(scene.depth.id);
    rlActiveTextureSlot(kShadowSlot);
    rlEnableTexture(shadow.depth.id);
    rlActiveTextureSlot(0);
    SetShaderValueMatrix(volShader, locVolInvVP, MatrixInvert(curVPJ));
    SetShaderValueMatrix(volShader, locVolLightVP, lightVP);
    SetShaderValue(volShader, locVolCam, &cam.position, SHADER_UNIFORM_VEC3);
    Vector2 os{(float)volRT.texture.width, (float)volRT.texture.height};
    SetShaderValue(volShader, locVolOut, &os, SHADER_UNIFORM_VEC2);
    SetShaderValue(volShader, locVolSunDir, &sunDir, SHADER_UNIFORM_VEC3);
    SetShaderValue(volShader, locVolSunCol, &sunLight, SHADER_UNIFORM_VEC3);
    SetShaderValue(volShader, locVolAmb, &ambient, SHADER_UNIFORM_VEC3);
    Vector4 md = medium;
    md.z = cam.position.y - 12.0f;
    SetShaderValue(volShader, locVolMedium, &md, SHADER_UNIFORM_VEC4);
    SetShaderValue(volShader, locVolTime, &time, SHADER_UNIFORM_FLOAT);
    float fn = (float)(frameIdx % 64);
    SetShaderValue(volShader, locVolFrame, &fn, SHADER_UNIFORM_FLOAT);
    int steps = quality >= 3 ? 24 : quality == 2 ? 16 : 10;
    SetShaderValue(volShader, locVolSteps, &steps, SHADER_UNIFORM_INT);
    float maxD = 160.0f;
    SetShaderValue(volShader, locVolMax, &maxD, SHADER_UNIFORM_FLOAT);
    float so = UseShadowMap() ? 1.0f : 0.0f;
    SetShaderValue(volShader, locVolShadowOn, &so, SHADER_UNIFORM_FLOAT);
    int nl = std::min(nLights, 8);
    SetShaderValue(volShader, locVolLCount, &nl, SHADER_UNIFORM_INT);
    if (nl > 0) {
        SetShaderValueV(volShader, locVolLPos, lPos, SHADER_UNIFORM_VEC4, nl);
        SetShaderValueV(volShader, locVolLCol, lCol, SHADER_UNIFORM_VEC4, nl);
        SetShaderValueV(volShader, locVolLDir, lDir, SHADER_UNIFORM_VEC4, nl);
    }
    SetShaderValue(volShader, locVolHeadPos, &headPosV, SHADER_UNIFORM_VEC3);
    SetShaderValue(volShader, locVolHeadDir, &headDirV, SHADER_UNIFORM_VEC3);
    SetShaderValue(volShader, locVolHeadOn, &headOnV, SHADER_UNIFORM_FLOAT);
    SetShaderValueV(volShader, locVolRivPos, rivPosV, SHADER_UNIFORM_VEC4, 4);
    SetShaderValueV(volShader, locVolRivDir, rivDirV, SHADER_UNIFORM_VEC4, 4);
    BeginTextureMode(volRT);
    ClearBackground(BLACK);
    BeginShaderMode(volShader);
    rlDrawRenderBatchActive();
    rlDisableColorBlend();
    DrawRectangle(0, 0, volRT.texture.width, volRT.texture.height, WHITE);
    rlDrawRenderBatchActive();
    rlEnableColorBlend();
    EndShaderMode();
    EndTextureMode();
    rlActiveTextureSlot(kSceneDepthSlot);
    rlDisableTexture();
    rlActiveTextureSlot(0);
    // add it onto the scene (bilinear upsample; the scene's depth is not read here, it is attached to the target)
    Vector2 so2{(float)scene.texture.width, (float)scene.texture.height};
    SetShaderValue(volComp, locVcOut, &so2, SHADER_UNIFORM_VEC2);
    float str = 1.0f;
    SetShaderValue(volComp, locVcStr, &str, SHADER_UNIFORM_FLOAT);
    FullPass(scene, volComp, volRT.texture.id, true);
}

void Renderer::Present(float speedBlur, float flash, float desaturate, float time) {
    RenderVolumetrics(time);
    RenderBloomAndAo();
    RenderTaaAndExposure(time);
    Vector2 res{(float)scene.texture.width, (float)scene.texture.height};
    SetShaderValue(post, locPostRes, &res, SHADER_UNIFORM_VEC2);
    Vector2 ups{(float)GetScreenWidth() / res.x, (float)GetScreenHeight() / res.y};
    SetShaderValue(post, locPostUpscale, &ups, SHADER_UNIFORM_VEC2);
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
    SetShaderValue(post, locPostFlow, &dropFlow, SHADER_UNIFORM_VEC3);
    float wo = wiperOn ? 1.0f : 0.0f;
    SetShaderValue(post, locPostWiper, &wo, SHADER_UNIFORM_FLOAT);
    SetShaderValue(post, locPostRays, &raysAmt, SHADER_UNIFORM_FLOAT);
    {
        float dOn = sceneDepth ? 1.0f : 0.0f;
        SetShaderValue(post, locPostDepthOn, &dOn, SHADER_UNIFORM_FLOAT);
        SetShaderValueMatrix(post, locPostInvVP, MatrixInvert(curVPJ));
        SetShaderValueMatrix(post, locPostCurVPJ, curVPJ);
        float ssr = retro ? 0.0f : std::max(wetLevel, roadStyle > 0 && headlights ? 0.35f : 0.0f);
        SetShaderValue(post, locPostSsr, &ssr, SHADER_UNIFORM_FLOAT);
        SetShaderValueMatrix(post, locPostPrevVP, prevVP);
        SetShaderValue(post, locPostCamPos, &cam.position, SHADER_UNIFORM_VEC3);
        static const bool noMb = std::getenv("DL_NOMB") != nullptr;
        float mb = (camCut || noMb) ? 0.0f : pp.motionBlur;
        SetShaderValue(post, locPostMotion, &mb, SHADER_UNIFORM_FLOAT);
        float tr[4] = {pp.trackPos.x, pp.trackPos.y, pp.trackPos.z, pp.trackRadius};
        SetShaderValue(post, locPostTrack, tr, SHADER_UNIFORM_VEC4);
        SetShaderValueMatrix(post, locPostTrackD, pp.trackPrev);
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
    {
        float bOn = (!retro && bloomLevels > 0) ? 0.055f * bloomStrength : 0.0f;
        float aOn = (!retro && aoRT.id && sceneDepth && ambientOcclusion) ? 0.75f : 0.0f;
        SetShaderValue(post, locPostBloomOn, &bOn, SHADER_UNIFORM_FLOAT);
        SetShaderValue(post, locPostAoOn, &aOn, SHADER_UNIFORM_FLOAT);
        if (aoRT.id) {
            Vector2 at{1.0f / aoRT.texture.width, 1.0f / aoRT.texture.height};
            SetShaderValue(post, locPostAoTexel, &at, SHADER_UNIFORM_VEC2);
        }
        rlActiveTextureSlot(kBloomSlot);
        if (bOn > 0) rlEnableTexture(bloomRT[0].texture.id); else rlDisableTexture();
        rlActiveTextureSlot(kAoSlot);
        if (aOn > 0) rlEnableTexture(aoRT.texture.id); else rlDisableTexture();
        float ae = (!retro && lumRT.id) ? pp.autoExposure : 0.0f;
        SetShaderValue(post, locPostAuto, &ae, SHADER_UNIFORM_FLOAT);
        rlActiveTextureSlot(kLumSlot);
        if (ae > 0) rlEnableTexture(lumRT.texture.id); else rlDisableTexture();
        float tOn = (!retro && histValid) ? 1.0f : 0.0f;
        SetShaderValue(post, locPostTaa, &tOn, SHADER_UNIFORM_FLOAT);
        rlActiveTextureSlot(0);
    }
    Texture2D shown = (!retro && histValid) ? histRT[histCur].texture : scene.texture;
    BeginShaderMode(post);
    DrawTexturePro(shown, Rectangle{0, 0, res.x, -res.y},
                   Rectangle{0, 0, (float)GetScreenWidth(), (float)GetScreenHeight()}, Vector2{0, 0}, 0.0f, WHITE);
    EndShaderMode();
    if (sceneDepth) {
        rlActiveTextureSlot(kSceneDepthSlot);
        rlDisableTexture();
        rlActiveTextureSlot(0);
    }
    rlActiveTextureSlot(kBloomSlot);
    rlDisableTexture();
    rlActiveTextureSlot(kAoSlot);
    rlDisableTexture();
    rlActiveTextureSlot(kLumSlot);
    rlDisableTexture();
    rlActiveTextureSlot(0);
}

// --------------------------------------------------------------------------- drawing
void Renderer::SetCarSurface(bool on, float dirt, Color dirtCol, const float* damage4, const float* weather4, const float* dents32) {
    float mode = on && !retro ? 1.0f : 0.0f;
    if (on && retro) mode = 1.0f;  // dents also show in the 32-bit style
    float d4[4] = {0, 0, 0, 0};
    if (damage4) for (int i = 0; i < 4; ++i) d4[i] = damage4[i];
    Vector3 dc = ColorVec(dirtCol);
    SetShaderValue(lit, locCarMode, &mode, SHADER_UNIFORM_FLOAT);
    SetShaderValue(lit, locCarDamage, d4, SHADER_UNIFORM_VEC4);
    SetShaderValue(lit, locCarDirt, &dirt, SHADER_UNIFORM_FLOAT);
    SetShaderValue(lit, locDirtColor, &dc, SHADER_UNIFORM_VEC3);
    float w4[4] = {0, 0, 0, 0};
    if (weather4 && on && !retro) for (int i = 0; i < 4; ++i) w4[i] = weather4[i];
    SetShaderValue(lit, locCarWx, w4, SHADER_UNIFORM_VEC4);
    // dents: only upload when they change (most cars carry none)
    float dz[32] = {};
    if (dents32 && on) for (int i = 0; i < 32; ++i) dz[i] = dents32[i];
    if (std::memcmp(dz, lastDents, sizeof dz) != 0) {
        std::memcpy(lastDents, dz, sizeof dz);
        SetShaderValueV(lit, locCarDents, dz, SHADER_UNIFORM_VEC4, 8);
    }
}

void Renderer::SetMaterialTags(bool on) {
    float v = on ? 1.0f : 0.0f;
    SetShaderValue(lit, locMatTags, &v, SHADER_UNIFORM_FLOAT);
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
        case MatKind::Foliage: spec = 0.03f; break;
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
    float leaf = k == MatKind::Foliage ? 1.0f : 0.0f;
    SetShaderValue(lit, locLeafMode, &leaf, SHADER_UNIFORM_FLOAT);
    float pd = propDetailOn && (k == MatKind::Prop || k == MatKind::Foliage) ? 1.0f : 0.0f;
    SetShaderValue(lit, locPropDetail, &pd, SHADER_UNIFORM_FLOAT);
    float wet = (k == MatKind::Terrain || k == MatKind::Road) ? wetLevel : 0.0f;  // only the ground glistens
    SetShaderValue(lit, locWet, &wet, SHADER_UNIFORM_FLOAT);
    BindPhotos(k);
    lastKind = k;
    kindValid = true;
}

void Renderer::Draw(const Mesh& m, MatKind kind, Matrix xf, Color tint) {
    if (m.vertexCount == 0) return;
    if (shadowPass) {
        if (kind == MatKind::Road || kind == MatKind::Glow || kind == MatKind::Decal) return;
        float leaf = kind == MatKind::Foliage ? 1.0f : 0.0f;
        if (leaf != depthLeaf) {
            SetShaderValue(depth, locDepthLeaf, &leaf, SHADER_UNIFORM_FLOAT);
            depthLeaf = leaf;
        }
        depthMat.maps[MATERIAL_MAP_DIFFUSE].texture = leaf > 0.5f ? leafTex : whiteTex;
        DrawMesh(m, depthMat, xf);
        return;
    }
    SetKindUniforms(kind);
    if (kind == MatKind::Terrain) litMat.maps[MATERIAL_MAP_DIFFUSE].texture = retro ? detailRetro : detailTex;
    else if (kind == MatKind::Road) litMat.maps[MATERIAL_MAP_DIFFUSE].texture = retro ? roadRetro : roadTex;
    else if (kind == MatKind::Decal) litMat.maps[MATERIAL_MAP_DIFFUSE].texture = decalTex.id ? decalTex : whiteTex;
    else if (kind == MatKind::Foliage) litMat.maps[MATERIAL_MAP_DIFFUSE].texture = leafTex;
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
            if (d - c.radius > (shadowCascade ? farExtent : shadowExtent) * 0.75f) continue;
            if (shadowCascade && c.kind == ChunkKind::Props && d - c.radius > farExtent * 0.45f) continue;
            if (c.kind == ChunkKind::Foliage) {
                rlDisableBackfaceCulling();
                Draw(c.mesh, MatKind::Foliage, id);
                rlEnableBackfaceCulling();
            } else {
                Draw(c.mesh, MatKind::Prop, id);
            }
        }
        return;
    }
    Vector3 camFwd = Vector3Normalize(Vector3Subtract(cam.target, cam.position));
    float farDist = 2.3f / FogDensity();
    Vector3 camRight = Vector3Normalize(Vector3CrossProduct(camFwd, cam.up)), camUp = Vector3CrossProduct(camRight, camFwd);
    if (probePass) farDist = std::min(farDist, probeRange);
    auto visible = [&](const DrawChunk& c) {
        Vector3 to = Vector3Subtract(c.center, cam.position);
        float d = Vector3Length(to);
        if (d - c.radius > farDist) return false;
        float f = Vector3DotProduct(to, camFwd);
        if (f < -c.radius) return false;
        if (probePass) {
            // a probe face sees a 90 degree square: skip chunks wholly outside it, and small scenery far away
            float lim = f + c.radius * 1.42f;
            if (std::fabs(Vector3DotProduct(to, camRight)) > lim || std::fabs(Vector3DotProduct(to, camUp)) > lim) return false;
            if (c.kind == ChunkKind::Foliage && d - c.radius > 220.0f) return false;
            if (c.kind == ChunkKind::Props && d - c.radius > 320.0f) return false;
        }
        return true;
    };
    for (const DrawChunk& c : w.chunks)
        if (c.kind == ChunkKind::Terrain && visible(c)) Draw(c.mesh, MatKind::Terrain, id);
    SetPhotoProps(true);
    for (const DrawChunk& c : w.chunks)
        if (c.kind == ChunkKind::Props && visible(c)) Draw(c.mesh, MatKind::Prop, id);
    SetPhotoProps(false);
    SetSway(std::max(swayClock, 0.001f));
    rlDisableBackfaceCulling();  // leaf and branch cards are seen from both sides
    for (const DrawChunk& c : w.chunks)
        if (c.kind == ChunkKind::Foliage && visible(c)) Draw(c.mesh, MatKind::Foliage, id);
    rlEnableBackfaceCulling();
    SetSway(0.0f);
    if (!probePass) DrawGrass(w);
    for (const DrawChunk& c : w.chunks)
        if (c.kind == ChunkKind::Road && visible(c)) Draw(c.mesh, MatKind::Road, id);
    for (const DrawChunk& c : w.chunks) {
        if (!visible(c)) continue;
        if (c.kind == ChunkKind::Water) Draw(c.mesh, MatKind::Glass, id);
        else if (c.kind == ChunkKind::Glow) Draw(c.mesh, MatKind::Glow, id);
    }
}

// Impostors: four conifers built by the world's own tree code, in neutral grey (the distant trees' vertex colours
// tint them), rendered from the side with soft baked shading into the right half of the foliage atlas.
void Renderer::BakeImpostors() {
    int ver = rlGetVersion();
    bool es = ver == RL_OPENGL_ES_20 || ver == RL_OPENGL_ES_30;
    Shader bake = LoadShaderFromMemory(shaders::Build(shaders::kBakeVS, es, false).c_str(),
                                       shaders::Build(shaders::kBakeFS, es, true).c_str());
    if (!IsShaderValid(bake)) return;
    Material mat = LoadMaterialDefault();
    mat.shader = bake;
    mat.maps[MATERIAL_MAP_DIFFUSE].texture = leafTex;
    const int SW = 128, SH = 256;
    RenderTexture2D rt = LoadRenderTexture(SW * 4, SH);
    if (rt.id == 0) {
        UnloadShader(bake);
        MemFree(mat.maps);
        return;
    }
    Theme th{};
    th.trunk = Rgb(150, 132, 112);
    th.leafA = th.leafB = Rgb(200, 200, 200);
    th.snowyTrees = false;
    BeginTextureMode(rt);
    ClearBackground(BLANK);
    rlDrawRenderBatchActive();
    rlDisableBackfaceCulling();
    rlDisableColorBlend();
    rlEnableDepthTest();
    for (int slot = 0; slot < 4; ++slot) {
        MeshBuilder mb;
        Rng r(0x51a7u + (unsigned)slot * 977u);
        float h = BuildConifer(mb, 0, 0, 0, 10.0f + slot * 0.6f, th, r);
        Mesh m = mb.Build();
        rlViewport(slot * SW, 0, SW, SH);
        rlMatrixMode(RL_PROJECTION);
        rlPushMatrix();
        rlLoadIdentity();
        rlOrtho(-MeshBuilder::kImpHalfW * h, MeshBuilder::kImpHalfW * h, MeshBuilder::kImpBottom * h, MeshBuilder::kImpTop * h, -60.0, 60.0);
        rlMatrixMode(RL_MODELVIEW);
        rlPushMatrix();
        rlLoadIdentity();
        DrawMesh(m, mat, MatrixIdentity());
        rlMatrixMode(RL_PROJECTION);
        rlPopMatrix();
        rlMatrixMode(RL_MODELVIEW);
        rlPopMatrix();
        UnloadMesh(m);
    }
    rlEnableColorBlend();
    rlEnableBackfaceCulling();
    EndTextureMode();
    Image img = LoadImageFromTexture(rt.texture);
    UnloadRenderTexture(rt);
    UnloadShader(bake);
    MemFree(mat.maps);
    if (!img.data) return;
    ImageFormat(&img, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8);
    ImageFlipVertical(&img);  // the tree's top at the image's first row, as the cards expect
    // spread the colour into the empty pixels around the silhouettes so the mips do not darken the edges
    Color* p = (Color*)img.data;
    const int W = img.width, H = img.height;
    for (int pass = 0; pass < 6; ++pass) {
        std::vector<Color> src(p, p + W * H);
        for (int y = 0; y < H; ++y)
            for (int x = 0; x < W; ++x) {
                if (src[y * W + x].a > 0) continue;
                int r = 0, g = 0, b = 0, n = 0;
                for (int dy = -1; dy <= 1; ++dy)
                    for (int dx = -1; dx <= 1; ++dx) {
                        int xx = x + dx, yy = y + dy;
                        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
                        const Color& c = src[yy * W + xx];
                        if (c.a == 0 && !(c.r | c.g | c.b)) continue;
                        r += c.r; g += c.g; b += c.b; ++n;
                    }
                if (n) p[y * W + x] = Color{(unsigned char)(r / n), (unsigned char)(g / n), (unsigned char)(b / n), 0};
            }
    }
    UnloadTexture(leafTex);
    leafTex = GenFoliageTexture(&img);
    UnloadImage(img);
    TraceLog(LOG_INFO, "Dustline: tree impostors baked");
}

// The grass patch: N x N tiles of the same layout of clumps (so when the patch jumps a tile to follow the camera
// no blade moves). The vertex shader plants each clump on the terrain, turns and sizes it from its world
// position, and drops it on the road, dirt, rock and with distance.
void Renderer::BuildGrass() {
    if (grassMesh.vertexCount > 0) UnloadMesh(grassMesh);
    grassMesh = Mesh{};
    grassBuiltQ = quality;
    if (quality < 1 || retro) return;
    const int tiles = quality >= 3 ? 9 : quality == 2 ? 7 : 5;
    const int perTile = quality >= 3 ? 160 : quality == 2 ? 110 : 64;
    const int blades = quality >= 2 ? 5 : 4;
    const float T = grassTile;
    grassTiles = tiles;
    Rng r(0x9a55u);
    // a handful of clump shapes
    struct Blade { Vector3 a, b, tip, n; float sway; };
    const int kProto = 8;
    std::vector<Blade> proto[kProto];
    for (int k = 0; k < kProto; ++k)
        for (int b = 0; b < blades; ++b) {
            float ang = r.Range(0.0f, kTwoPi);
            Vector3 dir{std::cos(ang), 0, std::sin(ang)};
            Vector3 side{-dir.z, 0, dir.x};
            float h = r.Range(0.18f, 0.5f);
            float lean = r.Range(0.15f, 0.6f);
            float w = r.Range(0.018f, 0.04f);
            Vector3 base = Vector3Scale(dir, r.Range(0.0f, 0.09f));
            Blade bl;
            bl.a = Vector3Subtract(base, Vector3Scale(side, w));
            bl.b = Vector3Add(base, Vector3Scale(side, w));
            bl.tip = Vector3Add(base, {dir.x * h * lean, h, dir.z * h * lean});
            bl.n = Vector3Normalize(Vector3Add({0, 1.4f, 0}, Vector3Scale(dir, 0.5f)));
            bl.sway = Sat(h / 0.5f);
            proto[k].push_back(bl);
        }
    int gn = (int)std::ceil(std::sqrt((float)perTile));
    std::vector<Vector2> roots;
    for (int k = 0; k < perTile; ++k) {
        int gx = k % gn, gz = k / gn;
        roots.push_back({(gx + r.Range(0.1f, 0.9f)) / gn * T, (gz + r.Range(0.1f, 0.9f)) / gn * T});
    }
    int nv = tiles * tiles * perTile * blades * 3;
    Mesh m{};
    m.vertexCount = nv;
    m.triangleCount = nv / 3;
    m.vertices = (float*)MemAlloc(sizeof(float) * 3 * nv);
    m.normals = (float*)MemAlloc(sizeof(float) * 3 * nv);
    m.texcoords = (float*)MemAlloc(sizeof(float) * 2 * nv);
    m.colors = (unsigned char*)MemAlloc(4 * nv);
    int v = 0;
    for (int tz = 0; tz < tiles; ++tz)
        for (int tx = 0; tx < tiles; ++tx)
            for (int k = 0; k < perTile; ++k) {
                Vector2 rt{tx * T + roots[k].x, tz * T + roots[k].y};
                const std::vector<Blade>& pr = proto[(k * 7 + 3) % kProto];
                unsigned char cr = (unsigned char)r.Int(0, 255), cg = (unsigned char)r.Int(0, 255), cb = (unsigned char)r.Int(0, 255);
                for (const Blade& bl : pr) {
                    const Vector3 ps[3] = {bl.a, bl.b, bl.tip};
                    for (int q = 0; q < 3; ++q) {
                        m.vertices[v * 3] = ps[q].x; m.vertices[v * 3 + 1] = ps[q].y; m.vertices[v * 3 + 2] = ps[q].z;
                        m.normals[v * 3] = bl.n.x; m.normals[v * 3 + 1] = bl.n.y; m.normals[v * 3 + 2] = bl.n.z;
                        m.texcoords[v * 2] = rt.x; m.texcoords[v * 2 + 1] = rt.y;
                        m.colors[v * 4] = cr; m.colors[v * 4 + 1] = cg; m.colors[v * 4 + 2] = cb;
                        m.colors[v * 4 + 3] = q == 2 ? (unsigned char)(255 - (int)(60 * bl.sway)) : 255;
                        ++v;
                    }
                }
            }
    UploadMesh(&m, false);
    grassMesh = m;
    TraceLog(LOG_INFO, "Dustline: grass patch %d tiles, %d blades", tiles * tiles, nv / 3);
}

void Renderer::DrawGrass(const World& w) {
    if (retro || shadowPass || probePass || quality < 1 || w.groundTex.id == 0 || w.Tarmac() || w.groundColTex.id == 0) return;
    if (grassBuiltQ != quality) BuildGrass();
    if (grassMesh.vertexCount == 0) return;
    const float T = grassTile;
    const int N = grassTiles;
    float ox = (std::floor(cam.position.x / T) - (float)(N / 2)) * T;
    float oz = (std::floor(cam.position.z / T) - (float)(N / 2)) * T;
    float fadeR = (N * 0.5f - 0.6f) * T;
    float dens = quality >= 3 ? 1.0f : quality == 2 ? 0.9f : 0.75f;
    static const bool dbg = std::getenv("DL_GRASSDBG") != nullptr;
    if (dbg) dens = -1.0f;
    Vector4 gi{ox, oz, fadeR, dens};
    Vector4 gnf{w.GridHalf(), w.GridCell(), (float)w.GridRes(), w.roadHalfWidth};
    SetShaderValue(lit, locGrassInfo, &gi, SHADER_UNIFORM_VEC4);
    SetShaderValue(lit, locGroundInfo, &gnf, SHADER_UNIFORM_VEC4);
    rlActiveTextureSlot(kGroundSlot);
    rlEnableTexture(w.groundTex.id);
    rlActiveTextureSlot(kGroundColSlot);
    rlEnableTexture(w.groundColTex.id);
    rlActiveTextureSlot(0);
    float on = 1.0f, off = 0.0f;
    SetShaderValue(lit, locGrassMode, &on, SHADER_UNIFORM_FLOAT);
    SetSway(std::max(swayClock, 0.001f));
    rlDisableBackfaceCulling();
    Draw(grassMesh, MatKind::Foliage, MatrixIdentity());
    rlEnableBackfaceCulling();
    SetSway(0.0f);
    SetShaderValue(lit, locGrassMode, &off, SHADER_UNIFORM_FLOAT);
    rlActiveTextureSlot(kGroundSlot);
    rlDisableTexture();
    rlActiveTextureSlot(kGroundColSlot);
    rlDisableTexture();
    rlActiveTextureSlot(0);
}

void Renderer::DrawBeam(Vector3 p, Vector3 d, float len, float rad, float strength, Color tint) {
    if (strength <= 0.005f || retro) return;
    if (VolumetricOn()) return;  // the volumetric pass lights the air in the beam itself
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
    headPosV = pos;
    headDirV = dir;
    headOnV = on;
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
    rlSetTexture(isRain ? rlGetTextureIdDefault() : smokeTex.id);  // snow: soft round flakes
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
        if (dist < weatherClear) continue;  // the cockpit camera sits under a roof: no rain or snow inside the cabin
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
            float sz = (0.035f + hs * 0.045f) * 1.7f;
            Vector3 r = Vector3Scale(right, sz), u = Vector3Scale(up, sz);
            rlColor4ub(250, 252, 255, (unsigned char)(230 * fade));
            Vector3 a = Vector3Subtract(Vector3Subtract(p, r), u), b = Vector3Subtract(Vector3Add(p, r), u),
                    cc = Vector3Add(Vector3Add(p, r), u), d = Vector3Add(Vector3Subtract(p, r), u);
            rlTexCoord2f(0, 0); rlVertex3f(a.x, a.y, a.z);
            rlTexCoord2f(1, 0); rlVertex3f(b.x, b.y, b.z);
            rlTexCoord2f(1, 1); rlVertex3f(cc.x, cc.y, cc.z);
            rlTexCoord2f(0, 1); rlVertex3f(d.x, d.y, d.z);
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
