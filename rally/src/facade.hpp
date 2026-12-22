// Dustline Rally - architectural facades: a building is a core block wrapped in real relief. Piers and floor
// bands stand proud of the glass so every window sits in a recess that catches shadow and ambient occlusion;
// a stone plinth or shop fronts at street level, sills under punched windows, a cornice and parapet at the top.
#pragma once

#include "mesh_builder.hpp"
#include "signtext.hpp"

namespace rally {

enum class FacadeStyle { Masonry, Office, Curtain };

struct FacadeOut {
    MeshBuilder& wall;   // walls, piers, cornices
    MeshBuilder& glass;  // reflective window glass
    MeshBuilder& glow;   // lit windows at night, shop signs
};

// A facade element seen only from the front, top, bottom and the two ends (the back is against the core):
// 10 triangles instead of a box's 12, and no hidden faces to shade.
inline void FacadeBlock(MeshBuilder& mb, const Matrix& xf, Vector3 t, Vector3 n, float u, float y, float out, float hu, float hy,
                        float ho, Color c) {
    Vector3 up{0, 1, 0};
    Vector3 ctr = Vector3Add(Vector3Add(Vector3Scale(t, u), Vector3Scale(n, out)), Vector3Scale(up, y));
    auto P = [&](float a, float b, float d) {
        return Vector3Transform(Vector3Add(ctr, Vector3Add(Vector3Add(Vector3Scale(t, a * hu), Vector3Scale(up, b * hy)), Vector3Scale(n, d * ho))), xf);
    };
    Vector3 inside = Vector3Transform(Vector3Subtract(ctr, Vector3Scale(n, ho * 4.0f)), xf);
    mb.QuadOut(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), inside, c);                       // front
    mb.QuadOut(P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1), inside, ColorScale(c, 1.02f));    // top
    mb.QuadOut(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), inside, ColorScale(c, 0.9f)); // soffit
    Vector3 cs = Vector3Transform(ctr, xf);
    (void)cs;
    // ends: inside point shifted along t so they face outwards along the facade
    Vector3 inL = Vector3Transform(Vector3Add(ctr, Vector3Scale(t, hu * 4.0f)), xf);
    Vector3 inR = Vector3Transform(Vector3Subtract(ctr, Vector3Scale(t, hu * 4.0f)), xf);
    mb.QuadOut(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), inL, c);
    mb.QuadOut(P(1, -1, -1), P(1, -1, 1), P(1, 1, 1), P(1, 1, -1), inR, c);
}

// flat quad on a face (glass, lit windows, signs), `out` metres in front of the face plane
inline void FacadeQuad(MeshBuilder& mb, const Matrix& xf, Vector3 t, Vector3 n, float u, float y, float out, float hu, float hy, Color c) {
    Vector3 up{0, 1, 0};
    Vector3 ctr = Vector3Add(Vector3Add(Vector3Scale(t, u), Vector3Scale(n, out)), Vector3Scale(up, y));
    auto P = [&](float a, float b) { return Vector3Transform(Vector3Add(ctr, Vector3Add(Vector3Scale(t, a * hu), Vector3Scale(up, b * hy))), xf); };
    Vector3 inside = Vector3Transform(Vector3Subtract(ctr, n), xf);
    mb.QuadOut(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), inside, c);
}

// a window pane with an interior behind it: texture coordinates run 0..1 across the pane, offset by 4 + 2 * id
// (the lit shader traces a room behind it, see Interior())
inline void FacadeWindow(MeshBuilder& mb, const Matrix& xf, Vector3 t, Vector3 n, float u, float y, float out, float hu, float hy, Color c, int id) {
    Vector3 up{0, 1, 0};
    Vector3 ctr = Vector3Add(Vector3Add(Vector3Scale(t, u), Vector3Scale(n, out)), Vector3Scale(up, y));
    auto P = [&](float a, float b) { return Vector3Transform(Vector3Add(ctr, Vector3Add(Vector3Scale(t, a * hu), Vector3Scale(up, b * hy))), xf); };
    Vector3 nw = Vector3Normalize(Vector3Subtract(Vector3Transform(n, xf), Vector3Transform({0, 0, 0}, xf)));
    float u0 = 4.0f + 2.0f * (float)(id % 1000) + 0.002f, u1 = u0 + 0.996f;
    Vector3 p00 = P(-1, -1), p10 = P(1, -1), p11 = P(1, 1), p01 = P(-1, 1);
    Vector2 t00{u0, 4.002f}, t10{u1, 4.002f}, t11{u1, 4.998f}, t01{u0, 4.998f};
    Vector3 fn = Vector3CrossProduct(Vector3Subtract(p10, p00), Vector3Subtract(p01, p00));
    if (Vector3DotProduct(fn, nw) < 0) { std::swap(p10, p01); std::swap(t10, t01); }
    mb.Vert(p00, nw, t00, c); mb.Vert(p10, nw, t10, c); mb.Vert(p11, nw, t11, c);
    mb.Vert(p00, nw, t00, c); mb.Vert(p11, nw, t11, c); mb.Vert(p01, nw, t01, c);
}

// A complete building on a hw x hd footprint, H tall, local origin at the centre of its base.
// shopFace: which faces get shop fronts at street level (bit 0 = +z, 1 = -z, 2 = +x, 3 = -x).
inline void BuildFacadeBuilding(FacadeOut o, const Matrix& xf, float hw, float hd, float H, Color wc, FacadeStyle style, bool night,
                                Rng& rng, unsigned shopFace, bool detailed = true, unsigned blank = 0, unsigned service = 0) {
    // blank: faces built against a neighbour (a plain party wall). service: faces on an alley or yard (small windows).
    const bool curtain = style == FacadeStyle::Curtain, masonry = style == FacadeStyle::Masonry;
    const float floorH = curtain ? 3.6f : 3.3f;
    const float ground = curtain ? 5.0f : 4.2f;
    const float bayW = masonry ? 2.7f : (curtain ? 1.6f : 3.1f);
    const float pierW = masonry ? 0.55f : (curtain ? 0.045f : 0.32f);
    const float pierD = masonry ? 0.32f : (curtain ? 0.14f : 0.42f);
    const float bandH = masonry ? 0.62f : (curtain ? 0.05f : 0.55f);
    const float bandD = masonry ? 0.22f : (curtain ? 0.10f : 0.30f);
    Color stone = masonry ? ColorMix(wc, Rgb(196, 188, 170), 0.65f) : ColorScale(wc, 0.86f);
    Color frame = curtain ? Rgb(150, 160, 170) : wc;
    Color glassC = curtain ? Rgb(84, 112, 136) : Rgb(46, 56, 70);
    Color base = masonry ? ColorScale(stone, 0.92f) : Rgb(168, 165, 158);
    // the core, set well back behind the facade plane: nothing is ever drawn a few millimetres in front of
    // another surface (that z-fights and flickers at a distance); windows sit in the plane at the back of the
    // piers, 22 cm in front of the core
    const float kCoreInset = 0.22f;
    o.wall.Box({0, H * 0.5f, 0}, {hw - kCoreInset, H * 0.5f, hd - kCoreInset}, curtain ? Rgb(52, 62, 74) : ColorScale(wc, 0.9f), &xf);
    const Vector3 T[4] = {{1, 0, 0}, {-1, 0, 0}, {0, 0, -1}, {0, 0, 1}};
    const Vector3 N[4] = {{0, 0, 1}, {0, 0, -1}, {1, 0, 0}, {-1, 0, 0}};
    static const Color awnings[] = {Rgb(170, 40, 36), Rgb(34, 96, 60), Rgb(36, 62, 130), Rgb(200, 140, 40), Rgb(60, 60, 64)};
    for (int f = 0; f < 4; ++f) {
        float L = f < 2 ? hw : hd, D = f < 2 ? hd : hw;
        Vector3 t = T[f], n = N[f];
        bool shop = (shopFace >> f) & 1u;
        if (((blank | service) >> f) & 1u) {
            const bool plain = (blank >> f) & 1u;
            Color wallC = ColorScale(masonry ? wc : ColorMix(wc, Rgb(168, 162, 152), 0.5f), 0.92f);
            FacadeQuad(o.wall, xf, t, n, 0, H * 0.5f + 0.45f, D, L, H * 0.5f + 0.45f, wallC);
            FacadeBlock(o.wall, xf, t, n, 0, H + 0.95f, D - 0.10f, L, 0.06f, 0.16f, stone);  // coping
            if (plain || !detailed) continue;
            int nb = std::max(1, (int)(2.0f * L / 4.6f));
            for (float y = ground; y < H - 3.0f; y += floorH)
                for (int k = 0; k < nb; ++k) {
                    if (rng.Chance(0.3f)) continue;
                    float u = -L + (k + 0.5f) * 2.0f * L / nb, wy = y + 1.75f;
                    if (night && !detailed && rng.Chance(0.35f)) FacadeQuad(o.glow, xf, t, n, u, wy, D + 0.03f, 0.5f, 0.75f, Rgb(140, 104, 62));
                    else FacadeWindow(o.glass, xf, t, n, u, wy, D + 0.03f, 0.5f, 0.75f, glassC, (int)(std::fabs(u * 31.7f + y * 5.3f + xf.m12)) % 900);
                    FacadeBlock(o.wall, xf, t, n, u, wy - 0.80f, D + 0.07f, 0.60f, 0.05f, 0.07f, stone);
                    FacadeBlock(o.wall, xf, t, n, u, wy + 0.84f, D + 0.04f, 0.62f, 0.09f, 0.04f, stone);
                }
            Vector3 q0 = Vector3Add(Vector3Scale(t, -L + 0.5f), Vector3Scale(n, D + 0.10f));
            o.wall.Cylinder(Vector3Transform(q0, xf), Vector3Transform(Vector3Add(q0, {0, H, 0}), xf), 0.06f, 0.06f, 6, Rgb(66, 68, 70), false, false);
            continue;
        }
        // piers: full height columns between the bays, wider at the corners
        int nb = std::max(1, (int)std::lround(2.0f * L / bayW));
        float b = 2.0f * L / nb;
        for (int k = 0; k <= nb; ++k) {
            float u = -L + k * b;
            bool corner = k == 0 || k == nb;
            float pw = corner ? std::max(pierW * 1.4f, 0.3f) : pierW;
            if (corner) u += (k == 0 ? pw : -pw);
            FacadeBlock(o.wall, xf, t, n, u, (ground + H) * 0.5f, D + pierD * 0.5f, pw, (H - ground) * 0.5f, pierD * 0.5f, frame);
        }
        // floor bands (spandrels) at every floor line; sills under punched windows; lit windows at night
        int floors = 0;
        float stripFrom = ground;  // top of the last window row: a plain spandrel fills up to the cornice
        for (float y = ground; y < H - 1.2f; y += floorH, ++floors) {
            FacadeBlock(o.wall, xf, t, n, 0, y, D + bandD * 0.5f, L, bandH * 0.5f, bandD * 0.5f, frame);
            float wy = y + bandH * 0.5f + (floorH - bandH) * 0.5f;
            float wh = (floorH - bandH) * 0.5f;
            stripFrom = y + bandH * 0.5f;
            if (y + floorH > H - 1.2f) break;
            stripFrom = y + floorH - bandH * 0.5f;
            // each window is ONE quad in the glass plane: clear glass, a drawn blind, or lit at night. It runs a
            // centimetre into the piers and bands so no gap shows the core behind.
            float gw = b * 0.5f - pierW + 0.01f, gh = wh + 0.01f;
            for (int k = 0; k < nb; ++k) {
                float u = -L + (k + 0.5f) * b;
                if (masonry && detailed && floors < 10)
                    FacadeBlock(o.wall, xf, t, n, u, wy - wh + 0.05f, D + 0.12f, b * 0.5f - pierW - 0.05f, 0.06f, 0.12f, stone);
                if (night && !detailed && rng.Chance(0.42f)) {  // up close the glass shader lights the room itself
                    Color lc = rng.Chance(0.3f) ? Rgb(200, 220, 255) : Rgb(255, 212, 150);
                    FacadeQuad(o.glow, xf, t, n, u, wy, D, gw, gh, ColorScale(lc, 0.55f));
                } else if (!night && !detailed && !curtain && rng.Chance(0.25f)) {
                    // a blind drawn part way down: blind above, glass below, side by side in the same plane
                    float drop = rng.Range(0.2f, 1.0f);
                    FacadeQuad(o.wall, xf, t, n, u, wy + gh - gh * drop, D, gw, gh * drop,
                               rng.Chance(0.5f) ? Rgb(214, 206, 186) : Rgb(150, 150, 146));
                    if (drop < 0.98f) FacadeQuad(o.glass, xf, t, n, u, wy - gh * drop, D, gw, gh * (1.0f - drop), glassC);
                } else if (detailed) {
                    // the room's look comes from the window's place (the random stream is left alone, so the
                    // stage's layout never depends on how detailed its buildings are)
                    int wid = (int)std::fabs(u * 13.7f + wy * 7.31f + f * 101.0f + xf.m12 * 3.17f + xf.m14 * 1.73f) % 900;
                    FacadeWindow(o.glass, xf, t, n, u, wy, D, gw, gh, glassC, wid);
                } else {
                    FacadeQuad(o.glass, xf, t, n, u, wy, D, gw, gh, glassC);
                }
            }
        }
        if (H - 0.7f > stripFrom + 0.02f)
            FacadeQuad(o.wall, xf, t, n, 0, (stripFrom + H - 0.7f) * 0.5f, D, L, (H - 0.7f - stripFrom) * 0.5f + 0.01f, frame);
        // cornice and parapet
        FacadeBlock(o.wall, xf, t, n, 0, H - 0.35f, D + 0.32f, L + 0.32f, 0.35f, 0.32f, curtain ? frame : stone);
        FacadeBlock(o.wall, xf, t, n, 0, H + 0.45f, D - 0.12f, L, 0.45f, 0.12f, frame);
        // street level: shop fronts with frames, fascia and awnings, or a stone plinth with a few windows
        if (shop) {
            // one pane per bay with a lit shop behind it (rooms 900 and up are shops in the shader); one bay is the door
            int ns = std::max(1, (int)std::lround(2.0f * L / 3.0f));
            float sw = 2.0f * L / ns;
            const int doorBay = rng.Int(0, ns - 1), shopId = 900 + rng.Int(0, 99);
            static const Color paints[] = {Rgb(30, 44, 40), Rgb(38, 40, 46), Rgb(88, 30, 34), Rgb(28, 46, 78), Rgb(196, 190, 176), Rgb(120, 92, 58)};
            const Color joinery = paints[rng.Int(0, 5)];
            const float top = ground - 1.12f;
            for (int k = 0; k < ns; ++k) {
                float u = -L + (k + 0.5f) * sw, lo = k == doorBay ? 0.16f : 0.46f;
                if (detailed) FacadeWindow(o.glass, xf, t, n, u, (lo + top) * 0.5f, D + 0.02f, sw * 0.5f - 0.09f, (top - lo) * 0.5f, Rgb(40, 52, 64), shopId);
                else FacadeQuad(night ? o.glow : o.glass, xf, t, n, u, (lo + top) * 0.5f, D + 0.02f, sw * 0.5f - 0.09f, (top - lo) * 0.5f, night ? Rgb(150, 124, 86) : Rgb(40, 52, 64));
                if (k == doorBay) {
                    for (int e = -1; e <= 1; e += 2) FacadeBlock(o.wall, xf, t, n, u + e * 0.56f, 1.22f, D + 0.07f, 0.045f, 1.10f, 0.05f, joinery);
                    FacadeBlock(o.wall, xf, t, n, u, 2.34f, D + 0.07f, 0.60f, 0.05f, 0.05f, joinery);
                    FacadeBlock(o.wall, xf, t, n, u + 0.40f, 1.15f, D + 0.10f, 0.015f, 0.22f, 0.02f, Rgb(200, 190, 160));
                    FacadeBlock(o.wall, xf, t, n, u, 0.08f, D + 0.18f, 0.75f, 0.08f, 0.18f, Rgb(150, 147, 140));
                } else {
                    FacadeBlock(o.wall, xf, t, n, u, 0.23f, D + 0.10f, sw * 0.5f - 0.1f, 0.23f, 0.09f, joinery);
                    FacadeBlock(o.wall, xf, t, n, u, top - 0.62f, D + 0.05f, sw * 0.5f - 0.1f, 0.03f, 0.03f, joinery);
                }
            }
            for (int k = 0; k <= ns; ++k)
                FacadeBlock(o.wall, xf, t, n, Clampf(-L + k * sw, -L + 0.12f, L - 0.12f), ground * 0.5f - 0.1f, D + 0.12f, 0.12f, ground * 0.5f - 0.1f, 0.12f, joinery);
            Color sign = awnings[rng.Int(0, 4)];
            FacadeBlock(o.wall, xf, t, n, 0, ground - 0.55f, D + 0.16f, L, 0.42f, 0.16f, joinery);  // fascia
            FacadeBlock(o.wall, xf, t, n, 0, ground - 0.08f, D + 0.24f, L + 0.02f, 0.06f, 0.24f, stone);
            {
                static const char* names[] = {"HALDEN BAKERY", "NORTH PIER COFFEE", "ORSON BOOKS", "MIRA FLOWERS", "TANAGER HARDWARE", "LUMEN CAMERAS",
                                              "QUAYSIDE DINER", "PELICAN LAUNDRY", "VESPER RECORDS", "SALT AND ROPE", "COBALT CYCLES", "OLD MILL DELI",
                                              "FERNWAY PHARMACY", "THE LONG TABLE", "JUNIPER TAILORS", "HARBOUR GROCERY", "KITE AND CO", "SUNDIAL OPTICS"};
                const char* nm = names[rng.Int(0, 17)];
                Vector3 up{0, 1, 0};
                Matrix f0 = MatrixIdentity();
                f0.m0 = t.x; f0.m1 = t.y; f0.m2 = t.z; f0.m4 = up.x; f0.m5 = up.y; f0.m6 = up.z; f0.m8 = n.x; f0.m9 = n.y; f0.m10 = n.z;
                float h = std::min(0.42f, 0.42f * (2.0f * L - 1.0f) / std::max(0.1f, SignWidth(nm, 0.42f)));
                bool pale = joinery.r > 150;
                if (detailed) SignText(night ? o.glow : o.wall, MatrixMultiply(f0, xf), nm, 0, ground - 0.55f, D + 0.345f, h, pale ? Rgb(40, 40, 44) : Rgb(240, 232, 212));
            }
            if (detailed && rng.Chance(0.55f)) {
                // a sloped awning over the windows
                float aw = std::min(L - 0.6f, rng.Range(2.5f, 6.0f)), au = rng.Range(-L + aw + 0.4f, L - aw - 0.4f);
                Vector3 a0 = Vector3Add(Vector3Add(Vector3Scale(t, au - aw), Vector3Scale(n, D + 0.2f)), {0, ground - 1.02f, 0});
                Vector3 a1 = Vector3Add(Vector3Add(Vector3Scale(t, au + aw), Vector3Scale(n, D + 0.2f)), {0, ground - 1.02f, 0});
                Vector3 a2 = Vector3Add(a1, Vector3Add(Vector3Scale(n, 1.5f), {0, -0.7f, 0}));
                Vector3 a3 = Vector3Add(a0, Vector3Add(Vector3Scale(n, 1.5f), {0, -0.7f, 0}));
                Vector3 q[4] = {Vector3Transform(a0, xf), Vector3Transform(a1, xf), Vector3Transform(a2, xf), Vector3Transform(a3, xf)};
                Vector3 below = Vector3Transform(Vector3Add(Vector3Scale(Vector3Add(a0, a2), 0.5f), {0, -2.0f, 0}), xf);
                o.wall.QuadOut(q[0], q[1], q[2], q[3], below, sign);
                Vector3 above = Vector3Transform(Vector3Add(Vector3Scale(Vector3Add(a0, a2), 0.5f), {0, 2.0f, 0}), xf);
                o.wall.QuadOut(q[0], q[1], q[2], q[3], above, ColorScale(sign, 0.75f));
                // valance hanging from the front edge
                Vector3 v0 = Vector3Add(a3, {0, -0.28f, 0}), v1 = Vector3Add(a2, {0, -0.28f, 0});
                Vector3 front = Vector3Transform(Vector3Add(Vector3Scale(Vector3Add(a2, a3), 0.5f), Vector3Scale(n, -2.0f)), xf);
                o.wall.QuadOut(q[3], q[2], Vector3Transform(v1, xf), Vector3Transform(v0, xf), front, ColorScale(sign, 0.9f));
            }
        } else {
            FacadeBlock(o.wall, xf, t, n, 0, ground * 0.5f, D + 0.16f, L + 0.16f, ground * 0.5f, 0.16f, base);
            // plinth course
            FacadeBlock(o.wall, xf, t, n, 0, ground - 0.15f, D + 0.26f, L + 0.26f, 0.15f, 0.1f, ColorScale(base, 1.1f));
            if (detailed) {
                int nw = std::max(1, (int)(2.0f * L / 4.5f));
                for (int k = 0; k < nw; ++k) {
                    float u = -L + (k + 0.5f) * 2.0f * L / nw;
                    // proud of the plinth face by a clear 6 cm, glass or lit (not both)
                    if (night && !detailed && rng.Chance(0.3f)) FacadeQuad(o.glow, xf, t, n, u, ground * 0.55f, D + 0.38f, 0.8f, 0.9f, Rgb(255, 210, 150));
                    else FacadeWindow(o.glass, xf, t, n, u, ground * 0.55f, D + 0.38f, 0.8f, 0.9f, Rgb(40, 50, 62), (int)std::fabs(u * 17.3f + xf.m12) % 900);
                    FacadeBlock(o.wall, xf, t, n, u, ground * 0.55f - 0.96f, D + 0.40f, 0.92f, 0.06f, 0.09f, stone);
                    FacadeBlock(o.wall, xf, t, n, u, ground * 0.55f + 0.98f, D + 0.37f, 0.92f, 0.08f, 0.06f, stone);
                }
            }
        }
        // a drainpipe down one corner
        if (detailed && f < 2) {
            Vector3 p0 = Vector3Transform(Vector3Add(Vector3Add(Vector3Scale(t, L - 0.7f), Vector3Scale(n, D + 0.12f)), {0, 0, 0}), xf);
            Vector3 p1 = Vector3Transform(Vector3Add(Vector3Add(Vector3Scale(t, L - 0.7f), Vector3Scale(n, D + 0.12f)), {0, H, 0}), xf);
            o.wall.Cylinder(p0, p1, 0.06f, 0.06f, 5, Rgb(70, 72, 74), false, false);
        }
    }
    // the roof deck
    o.wall.Box({0, H + 0.08f, 0}, {hw - kCoreInset - 0.05f, 0.06f, hd - kCoreInset - 0.05f}, Rgb(96, 94, 92), &xf);
}

}  // namespace rally
