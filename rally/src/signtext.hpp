// Dustline Rally - solid lettering: glyphs of the display typeface turned into a few flat trapezoids each, so signs
// in the world are crisp at any distance and need no texture.
#pragma once

#include <string>
#include <vector>

#include "mesh_builder.hpp"

namespace rally {

struct SignGlyph {
    struct Trap { float y0, y1, a0, b0, a1, b1; };  // left/right edges at the top (y0) and bottom (y1), cap height = 1
    std::vector<Trap> traps;
    float advance = 0.4f;
};

inline const std::vector<SignGlyph>& SignFont() {
    static std::vector<SignGlyph> font;
    static bool tried = false;
    if (tried) return font;
    tried = true;
#if defined(__ANDROID__)
    std::string path = "display.ttf";
#else
    std::string path = std::string(GetApplicationDirectory()) + "assets/display.ttf";
    if (!FileExists(path.c_str())) path = "assets/display.ttf";
#endif
    int bytes = 0;
    unsigned char* data = LoadFileData(path.c_str(), &bytes);
    if (!data) return font;
    const int size = 64;
    GlyphInfo* g = LoadFontData(data, bytes, size, nullptr, 95, FONT_DEFAULT);
    UnloadFileData(data);
    if (!g) return font;
    int top = 1000, bottom = 0;  // of the capital H
    {
        const Image& im = g['H' - 32].image;
        const unsigned char* px = (const unsigned char*)im.data;
        for (int y = 0; px && y < im.height; ++y)
            for (int x = 0; x < im.width; ++x)
                if (px[y * im.width + x] > 127) { top = std::min(top, y + g['H' - 32].offsetY); bottom = std::max(bottom, y + 1 + g['H' - 32].offsetY); }
    }
    const float k = 1.0f / std::max(1, bottom - top);
    font.resize(95);
    for (int c = 0; c < 95; ++c) {
        SignGlyph& out = font[c];
        out.advance = g[c].advanceX * k;
        const Image& im = g[c].image;
        const unsigned char* px = (const unsigned char*)im.data;
        if (!px || c == 0) continue;
        typedef std::vector<Vector2> Runs;
        std::vector<Runs> rows(im.height);
        for (int y = 0; y < im.height; ++y)
            for (int x = 0; x < im.width;) {
                if (px[y * im.width + x] < 128) { ++x; continue; }
                int e = x;
                while (e < im.width && px[y * im.width + e] >= 128) ++e;
                float l = x - (x > 0 ? px[y * im.width + x - 1] / 255.0f : 0.0f), r = e + (e < im.width ? px[y * im.width + e] / 255.0f : 0.0f);
                rows[y].push_back({l, r});
                x = e;
            }
        auto joined = [&](int a, int b) {
            if (rows[a].size() != rows[b].size() || rows[a].empty()) return false;
            for (size_t i = 0; i < rows[a].size(); ++i)
                if (rows[a][i].x > rows[b][i].y || rows[b][i].x > rows[a][i].y) return false;
            return true;
        };
        for (int y = 0; y < im.height;) {
            if (rows[y].empty()) { ++y; continue; }
            int e = y;
            for (int t = y + 1; t < im.height; ++t) {
                bool ok = joined(t - 1, t);
                for (int m = y + 1; ok && m < t; ++m)
                    for (size_t i = 0; ok && i < rows[y].size(); ++i) {
                        float f = (float)(m - y) / (t - y);
                        ok = std::fabs(rows[y][i].x + (rows[t][i].x - rows[y][i].x) * f - rows[m][i].x) < 0.55f &&
                             std::fabs(rows[y][i].y + (rows[t][i].y - rows[y][i].y) * f - rows[m][i].y) < 0.55f;
                    }
                if (!ok) break;
                e = t;
            }
            for (size_t i = 0; i < rows[y].size(); ++i) {
                float oy = (float)(g[c].offsetY - top), ox = (float)g[c].offsetX;
                out.traps.push_back({(y + oy) * k, (e + 1 + oy) * k, (rows[y][i].x + ox) * k, (rows[y][i].y + ox) * k, (rows[e][i].x + ox) * k, (rows[e][i].y + ox) * k});
            }
            y = e + 1;
        }
    }
    UnloadFontData(g, 95);
    return font;
}

inline float SignWidth(const std::string& s, float h) {
    float w = 0;
    const std::vector<SignGlyph>& f = SignFont();
    if (f.empty()) return 0;
    for (char ch : s) w += f[Clampf((float)ch - 32.0f, 0.0f, 94.0f)].advance * h;
    return w;
}

// text in the plane of xf (x right, y up, facing +z), centred on (cx, cy), capitals h metres tall
inline void SignText(MeshBuilder& mb, const Matrix& xf, const std::string& s, float cx, float cy, float z, float h, Color c) {
    const std::vector<SignGlyph>& f = SignFont();
    if (f.empty()) return;
    float x = cx - SignWidth(s, h) * 0.5f, y = cy + h * 0.5f;
    Vector3 o = Vector3Transform({0, 0, 0}, xf), n = Vector3Normalize(Vector3Subtract(Vector3Transform({0, 0, 1}, xf), o));
    for (char ch : s) {
        const SignGlyph& g = f[Clampf((float)ch - 32.0f, 0.0f, 94.0f)];
        for (const SignGlyph::Trap& t : g.traps) {
            Vector3 a = Vector3Transform({x + t.a0 * h, y - t.y0 * h, z}, xf), b = Vector3Transform({x + t.b0 * h, y - t.y0 * h, z}, xf);
            Vector3 d = Vector3Transform({x + t.a1 * h, y - t.y1 * h, z}, xf), e = Vector3Transform({x + t.b1 * h, y - t.y1 * h, z}, xf);
            mb.TriN(a, d, e, n, n, n, c, c, c);
            mb.TriN(a, e, b, n, n, n, c, c, c);
        }
        x += g.advance * h;
    }
}

}  // namespace rally
