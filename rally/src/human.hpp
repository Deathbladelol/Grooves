// Dustline Rally - people: a jointed figure with a shaped torso, tapered limbs that bend at the knees and
// elbows, an ellipsoid head with hair, hands and shoes. Built straight into a MeshBuilder in world space so
// crowds and the free roam walker can be posed every frame.
#pragma once

#include "mesh_builder.hpp"

namespace rally {

struct HumanLook {
    Color skin, top, legs, shoes, hair;
    float scale = 1.0f;
    int hairStyle = 0;    // 0 short, 1 long, 2 cap, 3 bald / buzz cut
    Color cap{};
};

struct HumanPose {
    float legPitch[2] = {0, 0};   // thigh swing forward (+) / back (-), radians; [0] = left (-x), [1] = right (+x)
    float knee[2] = {0, 0};       // knee bend
    float armPitch[2] = {0, 0};   // upper arm forward (+)
    float armRoll[2] = {0.1f, 0.1f};  // upper arm out to the side
    float elbow[2] = {0.2f, 0.2f};    // forearm bend forwards
    float lean = 0.0f;            // whole body pitch forward
    float headYaw = 0.0f;
    float bob = 0.0f;             // vertical offset of the body
};

// world positions of the hands after BuildHuman (flags, cameras)
struct HumanHands { Vector3 hand[2]; Vector3 forearm[2]; };

namespace human_detail {
inline Vector3 LimbDir(float pitch, float roll) {
    // (0,-1,0) swung forward by pitch, then out to the side by roll
    float cp = std::cos(pitch), sp = std::sin(pitch);
    return {cp * std::sin(roll), -cp * std::cos(roll), sp};
}
inline Vector3 Nrm(const Matrix& xf, Vector3 n) {
    Vector3 o = Vector3Transform({0, 0, 0}, xf);
    return Vector3Normalize(Vector3Subtract(Vector3Transform(n, xf), o));
}
}  // namespace human_detail

// ellipsoid (optionally only the part above latitude `minLat`, -1..1) with smooth normals, in local space of xf
inline void HumanEllipsoid(MeshBuilder& mb, const Matrix& xf, Vector3 c, Vector3 r, int seg, int rings, Color col, float minLat = -1.0f) {
    using human_detail::Nrm;
    auto P = [&](int i, int j, Vector3& p, Vector3& n) {
        float th = kTwoPi * i / seg;
        float la = -kPi * 0.5f + kPi * j / rings;
        float s = std::sin(la);
        if (s < minLat) { la = std::asin(minLat); s = minLat; }
        float cl = std::cos(la);
        Vector3 d{cl * std::sin(th), s, cl * std::cos(th)};
        p = Vector3Transform({c.x + d.x * r.x, c.y + d.y * r.y, c.z + d.z * r.z}, xf);
        n = Nrm(xf, Vector3Normalize({d.x / r.x, d.y / r.y, d.z / r.z}));
    };
    int j0 = 0;
    while (j0 < rings && std::sin(-kPi * 0.5f + kPi * (j0 + 1) / rings) <= minLat) ++j0;
    for (int j = j0; j < rings; ++j)
        for (int i = 0; i < seg; ++i) {
            Vector3 a, b, cc, d, na, nb, nc, nd;
            P(i, j, a, na); P(i + 1, j, b, nb); P(i + 1, j + 1, cc, nc); P(i, j + 1, d, nd);
            mb.TriN(a, b, cc, na, nb, nc, col, col, col);
            mb.TriN(a, cc, d, na, nc, nd, col, col, col);
        }
}

// torso: a loft through elliptical rings (hips, waist, chest, shoulders, neck base)
inline void HumanTorso(MeshBuilder& mb, const Matrix& xf, float s, int seg, Color top, Color low) {
    using human_detail::Nrm;
    struct Ring { float y, rx, rz, z; Color c; };
    const Ring R[] = {{0.90f, 0.165f, 0.112f, 0.0f, low},  {1.00f, 0.168f, 0.11f, 0.0f, low},  {1.04f, 0.152f, 0.10f, 0.0f, top},
                      {1.18f, 0.150f, 0.10f, 0.005f, top}, {1.33f, 0.185f, 0.118f, 0.012f, top}, {1.43f, 0.19f, 0.10f, 0.0f, top},
                      {1.485f, 0.10f, 0.07f, 0.0f, top}};
    const int nr = 7;
    for (int k = 0; k + 1 < nr; ++k) {
        const Ring &A = R[k], &B = R[k + 1];
        for (int i = 0; i < seg; ++i) {
            float t0 = kTwoPi * i / seg, t1 = kTwoPi * (i + 1) / seg;
            auto pt = [&](const Ring& r, float t) { return Vector3Transform({std::sin(t) * r.rx * s, r.y * s, (std::cos(t) * r.rz + r.z) * s}, xf); };
            auto nn = [&](const Ring& r, float t) { return Nrm(xf, Vector3Normalize({std::sin(t) / r.rx, 0.0f, std::cos(t) / r.rz})); };
            Vector3 a = pt(A, t0), b = pt(A, t1), c = pt(B, t1), d = pt(B, t0);
            mb.TriN(a, b, c, nn(A, t0), nn(A, t1), nn(B, t1), A.c, A.c, B.c);
            mb.TriN(a, c, d, nn(A, t0), nn(B, t1), nn(B, t0), A.c, B.c, B.c);
        }
    }
}

inline HumanHands BuildHuman(MeshBuilder& mb, const Matrix& root, const HumanLook& L, const HumanPose& P, bool detailed) {
    const float s = L.scale;
    const int seg = detailed ? 8 : 5;
    Matrix body = MatrixMultiply(MatrixMultiply(MatrixRotateX(P.lean), MatrixTranslate(0, P.bob, 0)), root);
    HumanHands out{};
    // legs: thigh and shin, knee bending backwards, shoes
    for (int side = 0; side < 2; ++side) {
        float sx = side == 0 ? -1.0f : 1.0f;
        Vector3 hip{sx * 0.092f * s, 0.93f * s, 0};
        Vector3 kn = Vector3Add(hip, Vector3Scale(human_detail::LimbDir(P.legPitch[side], sx * 0.03f), 0.45f * s));
        Vector3 an = Vector3Add(kn, Vector3Scale(human_detail::LimbDir(P.legPitch[side] - P.knee[side], sx * 0.02f), 0.43f * s));
        Vector3 hipW = Vector3Transform(hip, body), knW = Vector3Transform(kn, body), anW = Vector3Transform(an, body);
        mb.Cylinder(hipW, knW, 0.088f * s, 0.06f * s, seg, L.legs, false, false);
        mb.Cylinder(knW, anW, 0.062f * s, 0.042f * s, seg, L.legs, false, false);
        if (detailed) HumanEllipsoid(mb, body, kn, {0.06f * s, 0.06f * s, 0.06f * s}, 6, 4, L.legs);
        // shoe: a tapered block pointing along the foot, sole flat
        float fp = P.legPitch[side] - P.knee[side];
        float footPitch = std::clamp(fp * 0.6f, -0.5f, 0.6f);
        Matrix foot = MatrixMultiply(MatrixRotateX(-footPitch), MatrixTranslate(an.x, an.y, an.z));
        foot = MatrixMultiply(foot, body);
        Vector3 c[8] = {{-0.045f, -0.075f, -0.06f}, {0.045f, -0.075f, -0.06f}, {0.05f, -0.075f, 0.18f}, {-0.05f, -0.075f, 0.18f},
                        {-0.042f, 0.01f, -0.055f}, {0.042f, 0.01f, -0.055f}, {0.04f, -0.035f, 0.17f}, {-0.04f, -0.035f, 0.17f}};
        for (auto& v : c) v = Vector3Transform(Vector3Scale(v, s), foot);
        mb.Hexa(c, L.shoes);
    }
    // torso, neck, head
    HumanTorso(mb, body, s, detailed ? 10 : 6, L.top, L.legs);
    Matrix head = MatrixMultiply(MatrixRotateY(P.headYaw), MatrixTranslate(0, 0, 0));
    head = MatrixMultiply(head, body);
    mb.Cylinder(Vector3Transform({0, 1.47f * s, 0}, body), Vector3Transform({0, 1.58f * s, 0.005f}, body), 0.052f * s, 0.048f * s, seg, L.skin,
                false, false);
    int hs = detailed ? 10 : 6, hr = detailed ? 7 : 4;
    HumanEllipsoid(mb, head, {0, 1.665f * s, 0.012f * s}, {0.088f * s, 0.112f * s, 0.102f * s}, hs, hr, L.skin);
    if (detailed) {
        // nose, ears
        HumanEllipsoid(mb, head, {0, 1.655f * s, 0.112f * s}, {0.016f * s, 0.026f * s, 0.02f * s}, 5, 3, ColorScale(L.skin, 0.95f));
        HumanEllipsoid(mb, head, {0.088f * s, 1.66f * s, 0.0f}, {0.012f * s, 0.028f * s, 0.02f * s}, 5, 3, ColorScale(L.skin, 0.92f));
        HumanEllipsoid(mb, head, {-0.088f * s, 1.66f * s, 0.0f}, {0.012f * s, 0.028f * s, 0.02f * s}, 5, 3, ColorScale(L.skin, 0.92f));
    }
    if (L.hairStyle == 2) {
        HumanEllipsoid(mb, head, {0, 1.69f * s, 0.005f * s}, {0.096f * s, 0.1f * s, 0.108f * s}, hs, hr, L.cap, 0.15f);
        // peak
        Vector3 c[8] = {{-0.075f, 1.71f, 0.08f}, {0.075f, 1.71f, 0.08f}, {0.07f, 1.705f, 0.2f}, {-0.07f, 1.705f, 0.2f},
                        {-0.075f, 1.725f, 0.08f}, {0.075f, 1.725f, 0.08f}, {0.07f, 1.715f, 0.2f}, {-0.07f, 1.715f, 0.2f}};
        for (auto& v : c) v = Vector3Transform(Vector3Scale(v, s), head);
        mb.Hexa(c, ColorScale(L.cap, 0.85f));
    } else if (L.hairStyle != 3) {
        // hair: a slightly larger shell over the top and back of the head
        HumanEllipsoid(mb, head, {0, 1.68f * s, -0.008f * s}, {0.094f * s, 0.112f * s, 0.106f * s}, hs, hr, L.hair, 0.05f);
        if (L.hairStyle == 1)
            HumanEllipsoid(mb, head, {0, 1.57f * s, -0.06f * s}, {0.085f * s, 0.11f * s, 0.06f * s}, hs, hr, L.hair);
    } else {
        HumanEllipsoid(mb, head, {0, 1.675f * s, -0.004f * s}, {0.09f * s, 0.11f * s, 0.104f * s}, hs, hr, ColorMix(L.skin, L.hair, 0.5f), 0.25f);
    }
    // arms: upper arm, forearm bending at the elbow, hands
    for (int side = 0; side < 2; ++side) {
        float sx = side == 0 ? -1.0f : 1.0f;
        Vector3 sh{sx * 0.19f * s, 1.405f * s, 0};
        Vector3 du = human_detail::LimbDir(P.armPitch[side], P.armRoll[side] + 0.06f);
        du.x *= sx;
        Vector3 el = Vector3Add(sh, Vector3Scale(du, 0.29f * s));
        Vector3 df = human_detail::LimbDir(P.armPitch[side] + P.elbow[side], P.armRoll[side] * 0.85f + 0.04f);
        df.x *= sx;
        Vector3 wr = Vector3Add(el, Vector3Scale(df, 0.25f * s));
        Vector3 hd = Vector3Add(wr, Vector3Scale(df, 0.075f * s));
        Vector3 shW = Vector3Transform(sh, body), elW = Vector3Transform(el, body), wrW = Vector3Transform(wr, body);
        if (detailed) HumanEllipsoid(mb, body, sh, {0.07f * s, 0.07f * s, 0.07f * s}, 6, 4, L.top);
        mb.Cylinder(shW, elW, 0.058f * s, 0.046f * s, seg, L.top, false, false);
        mb.Cylinder(elW, wrW, 0.047f * s, 0.036f * s, seg, L.top, false, false);
        Vector3 hdW = Vector3Transform(hd, body);
        out.hand[side] = hdW;
        out.forearm[side] = Vector3Normalize(Vector3Subtract(wrW, elW));
        Matrix hm = MatrixTranslate(hd.x, hd.y, hd.z);
        hm = MatrixMultiply(hm, body);
        HumanEllipsoid(mb, hm, {0, 0, 0}, {0.032f * s, 0.06f * s, 0.045f * s}, detailed ? 6 : 4, detailed ? 4 : 3, L.skin);
    }
    return out;
}

// a varied look from a seed: clothes, hair, shoes
inline HumanLook HumanLookFrom(uint32_t seed, Color top, Color skin, float scale) {
    static const Color legsC[] = {Rgb(46, 58, 88), Rgb(36, 40, 52), Rgb(150, 132, 100), Rgb(70, 72, 70), Rgb(58, 76, 110), Rgb(30, 30, 32)};
    static const Color hairC[] = {Rgb(36, 26, 20), Rgb(70, 46, 28), Rgb(20, 18, 18), Rgb(150, 110, 60), Rgb(110, 104, 98), Rgb(92, 52, 30)};
    static const Color shoeC[] = {Rgb(236, 236, 232), Rgb(30, 30, 32), Rgb(90, 60, 40), Rgb(60, 70, 90)};
    static const Color capC[] = {Rgb(170, 30, 30), Rgb(30, 50, 110), Rgb(240, 240, 236), Rgb(30, 30, 32), Rgb(220, 160, 30)};
    uint32_t h = Hash32(seed * 2654435761u + 17u);
    HumanLook L;
    L.skin = skin;
    L.top = top;
    L.legs = legsC[h % 6];
    L.hair = hairC[(h >> 4) % 6];
    L.shoes = shoeC[(h >> 8) % 4];
    L.hairStyle = (int)((h >> 12) % 4);
    L.cap = capC[(h >> 16) % 5];
    L.scale = scale;
    return L;
}

}  // namespace rally
