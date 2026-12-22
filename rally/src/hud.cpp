// Dustline Rally - HUD implementation.
#include "hud.hpp"

#include <cctype>
#include <cmath>
#include <cstdio>
#include <vector>

namespace rally {

[[maybe_unused]] static const char* kFontCandidates[] = {
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/liberation-sans/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
    "C:/Windows/Fonts/segoeuib.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/Library/Fonts/Arial Bold.ttf",
};

static std::string gFontPath;

static bool LoadFace(const char* name, int size, Font& out) {
#if defined(__ANDROID__)
    std::string path = name;
#else
    std::string path = std::string(GetApplicationDirectory()) + "assets/" + name;
    if (!FileExists(path.c_str())) path = std::string("assets/") + name;
    if (!FileExists(path.c_str())) return false;
#endif
    Font f = LoadFontEx(path.c_str(), size, nullptr, 0);
    if (f.texture.id == 0 || f.glyphCount == 0 || f.texture.id == GetFontDefault().texture.id) return false;
    GenTextureMipmaps(&f.texture);
    SetTextureFilter(f.texture, TEXTURE_FILTER_TRILINEAR);
    out = f;
    return true;
}

static bool TryFont(const char* path, Font& out) {
    Font f = LoadFontEx(path, 96, nullptr, 0);
    if (f.texture.id == 0 || f.glyphCount == 0 || f.texture.id == GetFontDefault().texture.id) return false;
    out = f;
    gFontPath = path;
    return true;
}

// Rasterise the face at a tiny size, then threshold the coverage so every texel is either on or off.
// Drawn large with point sampling this gives chunky, crisp 90s console style lettering.
static Font MakePixelFont(const char* path, int size) {
    Font f{};
    int bytes = 0;
    unsigned char* data = LoadFileData(path, &bytes);
    if (!data) return f;
    f.baseSize = size;
    f.glyphCount = 95;
    f.glyphPadding = 2;
    f.glyphs = LoadFontData(data, bytes, size, nullptr, 95, FONT_DEFAULT);
    UnloadFileData(data);
    if (!f.glyphs) return Font{};
    Image atlas = GenImageFontAtlas(f.glyphs, &f.recs, f.glyphCount, size, f.glyphPadding, 0);
    ImageFormat(&atlas, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8);
    Color* px = (Color*)atlas.data;
    for (int i = 0; i < atlas.width * atlas.height; ++i) px[i] = px[i].a >= 100 ? WHITE : BLANK;
    f.texture = LoadTextureFromImage(atlas);
    UnloadImage(atlas);
    SetTextureFilter(f.texture, TEXTURE_FILTER_POINT);
    return f;
}

void Hud::Init() {
#if defined(__ANDROID__)
    // bundled in the APK assets; raylib reads assets transparently
    customFont = TryFont("font.ttf", font);
#else
    std::string bundled = std::string(GetApplicationDirectory()) + "assets/font.ttf";
    if (FileExists(bundled.c_str())) customFont = TryFont(bundled.c_str(), font);
    if (!customFont && FileExists("assets/font.ttf")) customFont = TryFont("assets/font.ttf", font);
    for (const char* path : kFontCandidates) {
        if (customFont) break;
        if (FileExists(path)) customFont = TryFont(path, font);
    }
#endif
    if (customFont) {
        GenTextureMipmaps(&font.texture);
        SetTextureFilter(font.texture, TEXTURE_FILTER_TRILINEAR);
        pixelFont = MakePixelFont(gFontPath.c_str(), 16);
    } else {
        font = GetFontDefault();
    }
    ui = display = font;
    haveUi = LoadFace("ui.ttf", 64, ui);
    if (haveUi && !LoadFace("display.ttf", 144, display)) display = ui;
}

void Hud::Unload() {
    if (haveUi) {
        if (display.texture.id != ui.texture.id) UnloadFont(display);
        UnloadFont(ui);
    }
    if (customFont) UnloadFont(font);
    if (pixelFont.texture.id) UnloadFont(pixelFont);
}

std::string Hud::FormatTime(float t, bool sign) {
    char buf[32];
    const char* s = "";
    if (sign) s = t < 0 ? "-" : "+";
    t = std::fabs(t);
    int m = (int)(t / 60.0f);
    float sec = t - m * 60.0f;
    if (m > 0) std::snprintf(buf, sizeof(buf), "%s%d:%06.3f", s, m, sec);
    else std::snprintf(buf, sizeof(buf), "%s%.3f", s, sec);
    return buf;
}

float Hud::Measure(const std::string& s, float size) const {
    float px = Px(size);
    return MeasureTextEx(F(size), s.c_str(), px, Spacing(px, size >= kDisplayFrom)).x;
}

void Hud::Text(const std::string& s, float x, float y, float size, Color c, Align a, bool shadow) const {
    float px = Px(size);
    float spacing = Spacing(px, size >= kDisplayFrom);
    const Font& f = F(size);
    if (!retro && haveUi) y -= (px - size * Scale()) * 0.5f;  // the condensed face is set larger: keep it centred
    Vector2 m = MeasureTextEx(f, s.c_str(), px, spacing);
    if (a == Align::Center) x -= m.x * 0.5f;
    else if (a == Align::Right) x -= m.x;
    if (retro) {
        // hard drop shadow, snapped to the font's texel grid
        float u = std::max(1.0f, std::round(px / 16.0f));
        x = std::round(x);
        y = std::round(y);
        DrawTextEx(f, s.c_str(), {x + u, y + u}, px, spacing, Color{0, 0, 0, (unsigned char)(c.a * 0.85f)});
    } else if (shadow) {
        DrawTextEx(f, s.c_str(), {x + 2 * Scale(), y + 2 * Scale()}, px, spacing, Color{0, 0, 0, (unsigned char)(c.a * 0.55f)});
    }
    DrawTextEx(f, s.c_str(), {x, y}, px, spacing, c);
}

// the condensed faces read smaller than their size, so they are set larger
float Hud::Px(float size) const { return size * Scale() * (retro || !haveUi ? 1.0f : 1.24f); }

void Hud::Slab(Rectangle r, Color c, float slant) const {
    if (retro) { Panel(r, c, 0); return; }
    float k = r.height * slant;
    Vector2 a{r.x + k, r.y}, b{r.x, r.y + r.height}, d{r.x + r.width + k, r.y}, e{r.x + r.width, r.y + r.height};
    DrawTriangle(a, b, d, c);
    DrawTriangle(d, b, e, c);
}

float Hud::Spacing(float px, bool big) const {
    if (retro) return px / 16.0f;
    if (haveUi) return big ? -px * 0.004f : px * 0.012f;
    return customFont ? px * 0.04f : px * 0.1f;
}

void Hud::Panel(Rectangle r, Color c, float round) const {
    if (!retro) {
        DrawRectangleRounded(r, round * 0.25f, 6, c);
        return;
    }
    // square, bevelled 90s menu panel: vertical gradient, light top/left edge, dark bottom/right edge
    float b = std::max(2.0f, std::round(3 * Scale()));
    Color top = ColorScale(c, 1.25f), bot = ColorScale(c, 0.7f);
    top.a = bot.a = c.a;
    DrawRectangleGradientV((int)r.x, (int)r.y, (int)r.width, (int)r.height, top, bot);
    unsigned char ea = (unsigned char)std::min(255, c.a + 40);
    DrawRectangleRec({r.x, r.y, r.width, b}, Color{255, 255, 255, (unsigned char)(ea * 0.45f)});
    DrawRectangleRec({r.x, r.y, b, r.height}, Color{255, 255, 255, (unsigned char)(ea * 0.3f)});
    DrawRectangleRec({r.x, r.y + r.height - b, r.width, b}, Color{0, 0, 0, (unsigned char)(ea * 0.6f)});
    DrawRectangleRec({r.x + r.width - b, r.y, b, r.height}, Color{0, 0, 0, (unsigned char)(ea * 0.5f)});
}

// --------------------------------------------------------------------------- speedometer
void Hud::DrawSpeedo(const HudData& d, Vector2 c, float ks) {
    if (!retro) {
        // speed and gear as big figures over a leaning rev strip; c is the middle of the strip
        float s = Scale() * ks, w = 460 * s, x0 = c.x - w * 0.5f, y = c.y;
        const int N = 24;
        const float maxRpm = 8000.0f, from = 1500.0f;
        float frac = Sat((d.rpm - from) / (maxRpm - from));
        bool shift = d.rpm > 7000 && std::fmod(GetTime(), 0.12) < 0.07;
        for (int k = 0; k < N; ++k) {
            bool on = frac * N > k, hot = k >= N - 4;
            Color col = hot ? kSignal : WHITE;
            if (shift && on) col = kSignal;
            col.a = on ? 255 : 60;
            Slab({x0 + k * w / N, y, w / N - 4 * s, 20 * s}, col, 0.25f);
        }
        char buf[16];
        const char* g = d.gear < 0 ? "R" : (d.gear == 0 ? "N" : nullptr);
        if (!g) { std::snprintf(buf, sizeof(buf), "%d", d.gear); g = buf; }
        Text(g, x0 + w - 6 * s, y - 100 * s, 86 * ks, kSignal, Align::Right);
        char sp[16];
        std::snprintf(sp, sizeof(sp), "%d", (int)(d.speedKmh + 0.5f));
        Text(sp, x0 + w - 78 * s, y - 146 * s, 134 * ks, WHITE, Align::Right);
        float sw = Measure(sp, 134 * ks);
        std::string unit = d.unit;
        for (char& ch : unit) ch = (char)std::tolower((unsigned char)ch);
        Text(unit, x0 + w - 92 * s - sw, y - 48 * s, 25 * ks, WHITE, Align::Right);
        if (d.manual) Text("manual", x0 + w - 92 * s - sw, y - 76 * s, 21 * ks, Color{200, 204, 202, 255}, Align::Right);
        DrawRectangleRec({x0, y + 27 * s, w * Sat(d.boost), 4 * s}, Color{255, 255, 255, 170});
        return;
    }
    float s = Scale() * ks;
    float R = 150 * s;
    DrawCircleV(c, R + 14 * s, Color{8, 10, 14, 170});
    DrawRing(c, R + 10 * s, R + 14 * s, 0, 360, 72, Color{255, 255, 255, 40});
    const float a0 = 135.0f, sweep = 270.0f, maxRpm = 8000.0f;
    // redline zone
    float rl = a0 + sweep * (7000.0f / maxRpm);
    DrawRing(c, R - 10 * s, R, rl, a0 + sweep, 24, Color{200, 30, 30, 150});
    // rpm fill
    float frac = Sat(d.rpm / maxRpm);
    Color fill = d.rpm > 7000 ? Color{255, 70, 50, 240} : Color{255, 255, 255, 230};
    DrawRing(c, R - 22 * s, R - 12 * s, a0, a0 + sweep * frac, 64, fill);
    // ticks
    for (int k = 0; k <= 8; ++k) {
        float ang = (a0 + sweep * k / 8.0f) * DEG2RAD;
        Vector2 dir{std::cos(ang), std::sin(ang)};
        DrawLineEx(Vector2Add(c, Vector2Scale(dir, R - 30 * s)), Vector2Add(c, Vector2Scale(dir, R - 8 * s)), 3 * s,
                   k >= 7 ? Color{255, 90, 80, 255} : Color{230, 230, 230, 255});
        char buf[12];
        std::snprintf(buf, sizeof(buf), "%d", k);
        Vector2 lp = Vector2Add(c, Vector2Scale(dir, R - 48 * s));
        Text(buf, lp.x, lp.y - 11 * s, 22 * ks, Color{220, 220, 220, 220}, Align::Center, false);
    }
    for (int k = 0; k < 16; ++k) {
        float ang = (a0 + sweep * (k + 0.5f) / 16.0f) * DEG2RAD;
        Vector2 dir{std::cos(ang), std::sin(ang)};
        DrawLineEx(Vector2Add(c, Vector2Scale(dir, R - 18 * s)), Vector2Add(c, Vector2Scale(dir, R - 8 * s)), 2 * s,
                   Color{200, 200, 200, 160});
    }
    // needle
    float na = (a0 + sweep * frac) * DEG2RAD;
    Vector2 nd{std::cos(na), std::sin(na)};
    DrawLineEx(Vector2Add(c, Vector2Scale(nd, 40 * s)), Vector2Add(c, Vector2Scale(nd, R - 14 * s)), 4 * s, Color{255, 120, 40, 255});
    // speed and gear
    char buf[16];
    std::snprintf(buf, sizeof(buf), "%d", (int)(d.speedKmh + 0.5f));
    Text(buf, c.x, c.y - 52 * s, 76 * ks, WHITE, Align::Center);
    Text(d.unit, c.x, c.y + 22 * s, 20 * ks, Color{200, 200, 200, 200}, Align::Center, false);
    const char* g = d.gear < 0 ? "R" : (d.gear == 0 ? "N" : nullptr);
    char gb[12];
    if (!g) { std::snprintf(gb, sizeof(gb), "%d", d.gear); g = gb; }
    Rectangle gr{c.x - 28 * s, c.y + 50 * s, 56 * s, 56 * s};
    Panel(gr, Color{255, 255, 255, 30}, 0.25f);
    Text(g, c.x, c.y + 52 * s, 50 * ks, d.rpm > 7300 ? Color{255, 80, 60, 255} : Color{255, 200, 60, 255}, Align::Center, false);
    Text(d.manual ? "MAN" : "AUTO", c.x + 44 * s, c.y + 82 * s, 16 * ks, Color{200, 200, 200, 160}, Align::Left, false);
    // boost bar
    Rectangle bb{c.x - 60 * s, c.y + 118 * s, 120 * s, 6 * s};
    DrawRectangleRec(bb, Color{255, 255, 255, 40});
    bb.width *= Sat(d.boost);
    DrawRectangleRec(bb, Color{80, 190, 255, 220});
}

// --------------------------------------------------------------------------- pace notes
static Color SeverityColor(const PaceNote& n) {
    if (n.crest || n.jump) return Color{90, 160, 255, 255};
    if (n.severity <= 1) return Color{230, 50, 40, 255};
    if (n.severity <= 3) return Color{245, 150, 30, 255};
    if (n.severity <= 4) return Color{240, 210, 40, 255};
    return Color{90, 200, 90, 255};
}

void Hud::DrawNoteIcon(const PaceNote& n, Vector2 c, float r, Color col) {
    if (retro) {
        DrawCircleV(c, r, Color{10, 12, 16, 200});
        DrawRing(c, r - 4 * Scale() * (r / 58.0f), r, 0, 360, 48, col);
    }
    float th = std::max(3.0f, r * 0.12f);
    if (n.crest || n.jump) {
        std::vector<Vector2> pts;
        for (int i = 0; i <= 16; ++i) {
            float a = kPi + kPi * i / 16.0f;
            pts.push_back({c.x + std::cos(a) * r * 0.5f, c.y + r * 0.25f + std::sin(a) * r * 0.35f});
        }
        for (size_t i = 1; i < pts.size(); ++i) DrawLineEx(pts[i - 1], pts[i], th, WHITE);
        DrawLineEx({c.x - r * 0.65f, c.y + r * 0.25f}, {c.x + r * 0.65f, c.y + r * 0.25f}, th * 0.6f, Color{255, 255, 255, 120});
        if (n.jump) {
            DrawTriangle({c.x, c.y - r * 0.62f}, {c.x - r * 0.18f, c.y - r * 0.32f}, {c.x + r * 0.18f, c.y - r * 0.32f}, col);
        }
        return;
    }
    float bend;
    switch (n.severity) {
        case 0: bend = 180; break;
        case 1: bend = 140; break;
        case 2: bend = 115; break;
        case 3: bend = 95; break;
        case 4: bend = 75; break;
        case 5: bend = 55; break;
        default: bend = 35; break;
    }
    bend *= DEG2RAD;
    float dir = (float)n.dir;  // +1 right
    float stem = r * 0.45f, rr = r * 0.32f;
    std::vector<Vector2> pts;
    Vector2 p{0, 0}, h{0, -1};
    pts.push_back(p);
    int steps = 6;
    for (int i = 0; i < steps; ++i) { p = Vector2Add(p, Vector2Scale(h, stem / steps)); pts.push_back(p); }
    int arcSteps = 18;
    float ds = rr * bend / arcSteps;
    for (int i = 0; i < arcSteps; ++i) {
        float a = dir * bend / arcSteps;
        h = {h.x * std::cos(a) - h.y * std::sin(a), h.x * std::sin(a) + h.y * std::cos(a)};
        p = Vector2Add(p, Vector2Scale(h, ds));
        pts.push_back(p);
    }
    Vector2 tipDir = h;
    // centre the shape
    Vector2 mn{1e9f, 1e9f}, mx{-1e9f, -1e9f};
    for (auto& q : pts) { mn = Vector2Min(mn, q); mx = Vector2Max(mx, q); }
    Vector2 off = Vector2Subtract(c, Vector2Scale(Vector2Add(mn, mx), 0.5f));
    off.y += r * 0.05f;
    for (auto& q : pts) q = Vector2Add(q, off);
    for (size_t i = 1; i < pts.size(); ++i) {
        DrawLineEx(pts[i - 1], pts[i], th, WHITE);
        DrawCircleV(pts[i], th * 0.5f, WHITE);
    }
    Vector2 tip = Vector2Add(pts.back(), Vector2Scale(tipDir, r * 0.2f));
    Vector2 side{-tipDir.y, tipDir.x};
    Vector2 b1 = Vector2Add(pts.back(), Vector2Scale(side, r * 0.17f));
    Vector2 b2 = Vector2Subtract(pts.back(), Vector2Scale(side, r * 0.17f));
    float cross = (b1.x - tip.x) * (b2.y - tip.y) - (b1.y - tip.y) * (b2.x - tip.x);
    if (cross < 0) DrawTriangle(tip, b1, b2, WHITE);
    else DrawTriangle(tip, b2, b1, WHITE);
    if (!retro) return;   // the grade is set beside the arrow
    // severity number
    char buf[4];
    if (n.severity == 0) std::snprintf(buf, sizeof(buf), "H");
    else std::snprintf(buf, sizeof(buf), "%d", n.severity);
    float fs = r / Scale() * 0.55f;
    Vector2 np{c.x + r * 0.62f * (n.dir > 0 ? -1.0f : 1.0f), c.y + r * 0.1f};
    DrawCircleV({np.x, np.y + r * 0.05f}, r * 0.3f, col);
    Text(buf, np.x, np.y - fs * Scale() * 0.45f + r * 0.05f, fs, WHITE, Align::Center, false);
}

void Hud::DrawNotes(const HudData& d) {
    if (!d.showNotes || d.noteCount == 0) return;
    float s = Scale();
    float cx = GetScreenWidth() * 0.5f;
    float y = 92 * s;
    float bigR = 58 * s, smallR = 38 * s;
    // first note big in the centre, the following ones to the right
    const HudNote& first = d.notes[0];
    Color col = SeverityColor(*first.note);
    if (!retro) {
        // the road-book way: a big arrow and grade for the next note, the following ones smaller beside it
        float x = cx - 60 * s;
        for (int i = 0; i < d.noteCount; ++i) {
            const PaceNote& n = *d.notes[i].note;
            float k = i == 0 ? 1.0f : 0.56f, r = 66 * s * k, yc = 86 * s + (i == 0 ? 0.0f : 18 * s);
            bool bend = !(n.crest || n.jump);
            DrawNoteIcon(n, {x, yc}, r, WHITE);
            float xr = x + r * 0.85f;
            if (bend) {
                char g[8];
                if (n.severity == 0) std::snprintf(g, sizeof(g), "H");
                else std::snprintf(g, sizeof(g), "%d", n.severity);
                Text(g, xr, yc - 56 * s * k, 104 * k, i == 0 ? (n.severity <= 3 ? kSignal : WHITE) : Color{255, 255, 255, 215});
                xr += Measure(g, 104 * k);
            }
            if (i == 0) {
                char b[64];
                std::snprintf(b, sizeof(b), "%s in %d m", n.Label().c_str(), (int)(d.notes[0].distance / 10.0f + 0.5f) * 10);
                Text(b, x - r * 0.6f, yc + 66 * s, 24, WHITE);
            }
            x = xr + 62 * s;
        }
        return;
    }
    float appear = Sat((d.notes[0].distance < 9999) ? 1.0f : 0.0f);
    (void)appear;
    DrawNoteIcon(*first.note, {cx, y}, bigR, col);
    Text(first.note->Label(), cx, y + bigR + 8 * s, 26, WHITE, Align::Center);
    char buf[32];
    std::snprintf(buf, sizeof(buf), "%d m", (int)(first.distance / 10.0f + 0.5f) * 10);
    Text(buf, cx, y + bigR + 38 * s, 20, Color{210, 210, 210, 220}, Align::Center);
    float x = cx + bigR + 30 * s + smallR;
    for (int i = 1; i < d.noteCount; ++i) {
        const PaceNote& n = *d.notes[i].note;
        Color c2 = SeverityColor(n);
        c2.a = 200;
        DrawNoteIcon(n, {x, y - 10 * s}, smallR, c2);
        float gap = d.notes[i].distance - d.notes[i - 1].distance;
        const char* link = gap < 25 ? "INTO" : (gap < 60 ? "AND" : nullptr);
        if (link) Text(link, x - smallR - 16 * s, y - 20 * s, 14, Color{255, 220, 120, 230}, Align::Center);
        Text(n.Label(), x, y + smallR - 2 * s, 16, Color{230, 230, 230, 210}, Align::Center);
        x += smallR * 2 + 28 * s;
    }
}

// --------------------------------------------------------------------------- race standings
void Hud::DrawStandings(const HudData& d, float x, float y) {
    float s = Scale();
    for (int i = 0; i < d.cars && i < 8; ++i) {
        const HudData::Standing& e = d.standings[i];
        Color bg = e.player ? Color{255, 75, 38, 235} : Color{8, 11, 13, 130};
        if (retro) DrawRectangle((int)x, (int)y, (int)(300 * s), (int)(28 * s), bg);
        else DrawRectangleGradientH((int)x, (int)y, (int)(300 * s), (int)(28 * s), bg, Color{6, 8, 12, 0});
        char b[16];
        std::snprintf(b, sizeof(b), "%d", i + 1);
        Text(b, x + 26 * s, y + 4 * s, 18, WHITE, Align::Left, false);
        DrawRectangle((int)(x + 50 * s), (int)(y + 6 * s), (int)(6 * s), (int)(16 * s), e.color);
        Text(e.name, x + 66 * s, y + 4 * s, 18, WHITE, Align::Left, false);
        if (!e.player) {
            std::string g = e.finished ? "FIN" : FormatGap(e.gap);
            Text(g, x + 290 * s, y + 4 * s, 18, e.gap > 0 ? Color{255, 140, 110, 255} : Color{140, 230, 150, 255}, Align::Right, false);
        }
        y += 31 * s;
    }
}

std::string Hud::FormatGap(float g) {
    char b[24];
    std::snprintf(b, sizeof(b), "%s%.1f", g >= 0 ? "+" : "-", std::fabs(g));
    return b;
}

// --------------------------------------------------------------------------- minimap
void Hud::DrawMinimap(const HudData& d, const World& w) {
    float s = Scale();
    float size = 250 * s;
    Rectangle r{GetScreenWidth() - size - 30 * s, 30 * s, size, size};
    if (retro) Panel(r, Color{8, 10, 14, 150}, 0.08f);
    float minx = 1e9f, maxx = -1e9f, minz = 1e9f, maxz = -1e9f;
    int n = w.SampleCount();
    for (int i = 0; i < n; i += 8) {
        const Vector3& p = w.Sample(i).pos;
        minx = std::min(minx, p.x); maxx = std::max(maxx, p.x);
        minz = std::min(minz, p.z); maxz = std::max(maxz, p.z);
    }
    float span = std::max(maxx - minx, maxz - minz) * 1.1f;
    float cxw = (minx + maxx) * 0.5f, czw = (minz + maxz) * 0.5f;
    auto map = [&](Vector3 p) {
        return Vector2{r.x + r.width * 0.5f + (p.x - cxw) / span * r.width, r.y + r.height * 0.5f + (p.z - czw) / span * r.height};
    };
    if (!retro)
        for (const World::CityStreet& st : w.streets) {
            Vector2 a = map(st.o), b = map(Vector3Add(st.o, Vector3Scale(st.dir, st.len)));
            DrawLineEx(a, b, 6 * s, Color{10, 13, 15, 130});
            DrawLineEx(a, b, 2.5f * s, Color{255, 255, 255, 150});
        }
    if (!retro) {  // a dark edge keeps the line readable over sky and snow
        Vector2 q = map(w.Sample(0).pos);
        for (int i = 4; i <= n; i += 4) {
            Vector2 e = map(w.Sample(i).pos);
            DrawLineEx(q, e, 9 * s, Color{10, 13, 15, 150});
            DrawCircleV(e, 4.5f * s, Color{10, 13, 15, 150});
            q = e;
        }
    }
    Vector2 prev = map(w.Sample(0).pos);
    int doneIdx = (int)(std::fmod(std::max(d.progress, 0.0f), w.TrackLength()) / w.SampleSpacing());
    if (d.race && d.progress >= d.length) doneIdx = n;
    for (int i = 4; i <= n; i += 4) {
        Vector2 cur = map(w.Sample(i).pos);
        bool done = d.progress > 0 && i <= doneIdx;
        DrawLineEx(prev, cur, 4 * s, done ? kSignal : Color{255, 255, 255, 240});
        if (!retro) DrawCircleV(cur, 2 * s, done ? kSignal : Color{255, 255, 255, 240});
        prev = cur;
    }
    // split markers and start
    for (int i = 0; i < d.poiCount; ++i) {
        Vector2 q = map(d.poi[i]);
        DrawCircleV(q, 9 * s, Color{10, 13, 15, 220});
        DrawCircleV(q, 6.5f * s, d.poiColor[i]);
    }
    for (int k = 1; k <= 3 && !d.race && !d.roam; ++k) {
        Vector2 sp = map(w.PointAt(w.TrackLength() * k * 0.25f));
        DrawCircleV(sp, 4 * s, Color{80, 170, 255, 255});
    }
    Vector2 st = map(w.Sample(0).pos);
    if (!d.roam) DrawRectangle((int)(st.x - 5 * s), (int)(st.y - 5 * s), (int)(10 * s), (int)(10 * s), Color{20, 20, 20, 255});
    if (!d.roam) DrawRectangleLines((int)(st.x - 5 * s), (int)(st.y - 5 * s), (int)(10 * s), (int)(10 * s), WHITE);
    if (d.hasGhost) DrawCircleV(map(d.ghostPos), 5 * s, Color{120, 200, 255, 220});
    for (int i = 0; i < d.rivalCount; ++i) {
        Vector2 rp = map(d.rivalPos[i]);
        DrawCircleV(rp, 6 * s, Color{10, 10, 10, 220});
        DrawCircleV(rp, 4.5f * s, d.rivalColor[i]);
    }
    Vector2 cp = map(d.carPos);
    Vector2 f = Vector2Normalize({d.carFwd.x, d.carFwd.z});
    Vector2 side{-f.y, f.x};
    Vector2 tip = Vector2Add(cp, Vector2Scale(f, 11 * s));
    Vector2 b1 = Vector2Add(Vector2Subtract(cp, Vector2Scale(f, 6 * s)), Vector2Scale(side, 7 * s));
    Vector2 b2 = Vector2Subtract(Vector2Subtract(cp, Vector2Scale(f, 6 * s)), Vector2Scale(side, 7 * s));
    float cross = (b1.x - tip.x) * (b2.y - tip.y) - (b1.y - tip.y) * (b2.x - tip.x);
    if (cross < 0) DrawTriangle(tip, b1, b2, retro ? Color{255, 70, 50, 255} : WHITE);
    else DrawTriangle(tip, b2, b1, retro ? Color{255, 70, 50, 255} : WHITE);
}

// --------------------------------------------------------------------------- full race HUD
void Hud::DrawRace(const HudData& d, const World& w) {
    float s = Scale();
    int W = GetScreenWidth(), H = GetScreenHeight();

    if (retro) {
        // time panel
        Rectangle tp{30 * s, 30 * s, 330 * s, 150 * s + 34 * s * d.splitsPassed};
        Panel(tp, Color{8, 10, 14, 160}, 0.08f);
        Text("STAGE TIME", tp.x + 20 * s, tp.y + 14 * s, 18, Color{190, 190, 190, 220}, Align::Left, false);
        Text(FormatTime(d.time + d.penalty), tp.x + 20 * s, tp.y + 36 * s, 54, WHITE);
        float yy = tp.y + 98 * s;
        if (d.hasDelta) {
            Color dc = d.delta <= 0 ? Color{90, 230, 110, 255} : Color{255, 90, 70, 255};
            Text(FormatTime(d.delta, true), tp.x + 20 * s, yy, 28, dc);
            Text("VS BEST", tp.x + 170 * s, yy + 8 * s, 16, Color{180, 180, 180, 200}, Align::Left, false);
        } else if (d.race) {
            char rb[48];
            std::snprintf(rb, sizeof(rb), "POS %d/%d   LAP %d/%d", d.position, d.cars, d.lap, d.laps);
            Text(rb, tp.x + 20 * s, yy + 2 * s, 26, WHITE);
        } else {
            Text("NO BEST TIME", tp.x + 20 * s, yy + 6 * s, 18, Color{160, 160, 160, 200}, Align::Left, false);
        }
        if (d.penalty > 0) {
            char pb[32];
            std::snprintf(pb, sizeof(pb), "+%.0fs PEN", d.penalty);
            Text(pb, tp.x + tp.width - 20 * s, tp.y + 14 * s, 18, Color{255, 120, 80, 255}, Align::Right, false);
        }
        yy += 40 * s;
        for (int i = 0; i < d.splitsPassed; ++i) {
            char lb[8];
            std::snprintf(lb, sizeof(lb), "S%d", i + 1);
            Color base = Color{230, 230, 230, 230};
            if (i == d.splitsPassed - 1 && d.splitFlash > 0) base = ColorMix(base, Color{255, 220, 80, 255}, Sat(d.splitFlash));
            Text(lb, tp.x + 20 * s, yy, 22, Color{120, 180, 255, 255}, Align::Left, false);
            Text(FormatTime(d.splitTimes[i]), tp.x + 64 * s, yy, 22, base, Align::Left, false);
            if (d.splitHasDelta[i]) {
                Color dc = d.splitDeltas[i] <= 0 ? Color{90, 230, 110, 255} : Color{255, 90, 70, 255};
                Text(FormatTime(d.splitDeltas[i], true), tp.x + tp.width - 20 * s, yy, 22, dc, Align::Right, false);
            }
            yy += 34 * s;
        }

        // progress bar
        float bw = d.touch ? tp.width : 520 * s;
        Rectangle pb{W * 0.5f - bw * 0.5f, H - 46 * s, bw, 8 * s};
        if (d.touch) pb = {tp.x, tp.y + tp.height + 44 * s, bw, 8 * s};
        DrawRectangleRounded(pb, 1.0f, 4, Color{0, 0, 0, 120});
        Rectangle pf = pb;
        pf.width *= Sat(d.progress / d.length);
        DrawRectangleRounded(pf, 1.0f, 4, Color{255, 190, 60, 230});
        for (int k = 1; k <= 3 && !d.race; ++k) DrawRectangle((int)(pb.x + pb.width * k * 0.25f - 1), (int)(pb.y - 4 * s), (int)(2 * s + 1), (int)(16 * s), Color{80, 170, 255, 230});
        char kb[32];
        std::snprintf(kb, sizeof(kb), "%.2f / %.2f KM", std::max(0.0f, d.progress) / 1000.0f, d.length / 1000.0f);
        Text(kb, pb.x + pb.width * 0.5f, pb.y - 30 * s, 18, Color{230, 230, 230, 210}, Align::Center);

        if (d.race) DrawStandings(d, tp.x, tp.y + tp.height + (d.touch ? 120 : 14) * s);
        // damage
        {
            Rectangle dr{30 * s, H - 80 * s, 230 * s, 50 * s};
            if (d.touch) dr = {pb.x, pb.y + 24 * s, 230 * s, 50 * s};
            Panel(dr, Color{8, 10, 14, 150}, 0.2f);
            Text("DAMAGE", dr.x + 16 * s, dr.y + 8 * s, 16, Color{190, 190, 190, 220}, Align::Left, false);
            Rectangle bar{dr.x + 16 * s, dr.y + 32 * s, 198 * s, 8 * s};
            DrawRectangleRec(bar, Color{255, 255, 255, 40});
            Color dc = ColorMix(Color{90, 220, 100, 255}, Color{255, 60, 40, 255}, d.damage * 1.6f);
            bar.width *= Sat(d.damage);
            DrawRectangleRec(bar, dc);
            char db[16];
            std::snprintf(db, sizeof(db), "%d%%", (int)(d.damage * 100 + 0.5f));
            Text(db, dr.x + dr.width - 16 * s, dr.y + 8 * s, 16, WHITE, Align::Right, false);
        }
    } else {
        // edge shading keeps the figures readable without boxes behind them
        DrawRectangleGradientV(0, 0, W, (int)(250 * s), Color{8, 11, 13, 150}, Color{8, 11, 13, 0});
        DrawRectangleGradientV(0, (int)(H - 260 * s), W, (int)(260 * s), Color{8, 11, 13, 0}, Color{8, 11, 13, 165});
        const float x = 56 * s;
        const Color good{127, 224, 138, 255}, bad{255, 120, 88, 255}, soft{214, 217, 214, 255};
        std::string clock = FormatTime(d.time + d.penalty);
        if (d.time + d.penalty > 0 && clock.size() > 1) clock.pop_back();  // hundredths are plenty while driving
        float yy = 34 * s;
        if (d.race) {
            char pb[16], lb[32];
            std::snprintf(pb, sizeof(pb), "%d", d.position);
            Text(pb, x, yy, 92, d.position == 1 ? kSignal : WHITE);
            float w0 = x + Measure(pb, 92) + 14 * s;
            std::snprintf(lb, sizeof(lb), "of %d", d.cars);
            Text(lb, w0, yy + 12 * s, 28, WHITE);
            std::snprintf(lb, sizeof(lb), "Lap %d of %d", d.lap, d.laps);
            Text(lb, w0, yy + 48 * s, 28, WHITE);
            Text(clock, w0 + 170 * s, yy + 34 * s, 40, WHITE);
        } else {
            Text(clock, x, yy, 76, WHITE);
        }
        yy += 98 * s;
        auto row = [&](const std::string& value, const std::string& label, Color vc) {
            Text(value, x, yy, 36, vc);
            Text(label, x + Measure(value, 36) + 14 * s, yy + 8 * s, 23, WHITE);
            yy += 46 * s;
        };
        if (d.hasDelta) row(FormatTime(d.delta, true), d.delta <= 0 ? "ahead of your best" : "behind your best", d.delta <= 0 ? good : bad);
        if (d.splitsPassed > 0 && d.splitFlash > 0) {
            int i = d.splitsPassed - 1;
            char lb[24];
            std::snprintf(lb, sizeof(lb), "at split %d", i + 1);
            Color c = d.splitHasDelta[i] ? (d.splitDeltas[i] <= 0 ? good : bad) : WHITE;
            row(d.splitHasDelta[i] ? FormatTime(d.splitDeltas[i], true) : FormatTime(d.splitTimes[i]), lb, c);
        }
        if (d.penalty > 0) {
            char pb[32];
            std::snprintf(pb, sizeof(pb), "+%.0f s", d.penalty);
            row(pb, "penalty", bad);
        }
        if (d.damage > 0.02f) {
            char db[24];
            std::snprintf(db, sizeof(db), "%d%%", (int)(d.damage * 100 + 0.5f));
            row(db, "damage", ColorMix(WHITE, bad, Sat(d.damage * 1.6f)));
        }
        if (!d.touch) {
            // how far along the stage, with its splits
            char kb[40];
            std::snprintf(kb, sizeof(kb), "%.2f of %.2f km", std::max(0.0f, d.progress) / 1000.0f, d.length / 1000.0f);
            Rectangle pb{x, H - 56 * s, 430 * s, 8 * s};
            Text(kb, pb.x, pb.y - 42 * s, 25, WHITE);
            DrawRectangleRec(pb, Color{255, 255, 255, 70});
            DrawRectangleRec({pb.x, pb.y, pb.width * Sat(d.progress / d.length), pb.height}, kSignal);
            for (int k = 1; k <= 3 && !d.race; ++k) DrawRectangleRec({pb.x + pb.width * k * 0.25f - 1.5f * s, pb.y - 6 * s, 3 * s, 20 * s}, WHITE);
        }
        (void)soft;
        if (d.race && !d.touch) DrawStandings(d, 30 * s, yy + 6 * s);
    }

    if (d.touch && !retro) DrawSpeedo(d, {W * 0.5f, H - 62 * s}, 0.78f);
    else if (d.touch) DrawSpeedo(d, {W * 0.5f, H - 128 * s}, 0.72f);
    else if (!retro) DrawSpeedo(d, {W - 296 * s, H - 72 * s}, 1.0f);
    else DrawSpeedo(d, {W - 200 * s, H - 190 * s}, 1.0f);
    DrawNotes(d);
    DrawMinimap(d, w);

    if (d.wrongWay) {
        float a = 0.6f + 0.4f * std::sin(GetTime() * 8.0f);
        Text("WRONG WAY", W * 0.5f, H * 0.36f, 64, WithAlpha(Color{255, 60, 40, 255}, a), Align::Center);
    } else if (d.offStage) {
        Text("RETURN TO THE STAGE  -  PRESS R TO RECOVER", W * 0.5f, H * 0.36f, 30, WHITE, Align::Center);
    }
    if (d.messageAlpha > 0.01f && !d.message.empty()) {
        Text(d.message, W * 0.5f, H * 0.27f, 50, WithAlpha(WHITE, Sat(d.messageAlpha)), Align::Center);
    }
    if (d.cameraNameAlpha > 0.01f) {
        Text(d.cameraName, W * 0.5f, H - 120 * s, 22, WithAlpha(WHITE, Sat(d.cameraNameAlpha)), Align::Center);
    }
}

}  // namespace rally
