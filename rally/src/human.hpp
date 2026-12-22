// Dustline Rally - people: a jointed figure with a shaped torso, tapered limbs that bend at the knees and
// elbows, an ellipsoid head with hair, hands and shoes. Built straight into a MeshBuilder in world space so
// crowds and the free roam walker can be posed every frame.
#pragma once

#include "mesh_builder.hpp"
#include "people.hpp"

namespace rally {

struct HumanLook {
    Color skin, top, legs, shoes, hair;
    float scale = 1.0f;
    int hairStyle = 0;    // 0 short, 1 long, 2 cap, 3 bald / buzz cut
    Color cap{};
    Color eyes{70, 50, 30, 255};
    float beard = 0.0f;   // 0 clean shaven .. 1 full beard
    float age = 0.0f;     // 0..1: deeper creases, greyer brows
    int model = -1;       // which figure (kManA..), -1 = picked from the hair style
    Color trim{30, 32, 38, 255};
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


// --------------------------------------------------------------------------- the face (close-ups)
namespace human_detail {
inline float G2(float x, float y, float sx, float sy) { return std::exp(-(x * x) / (sx * sx) - (y * y) / (sy * sy)); }
// sculpted skull and face: offset (metres, unscaled) of the surface along unit direction d (+z forward)
inline Vector3 FaceShape(Vector3 d) {
    float x = d.x * 0.083f, y = d.y * 0.114f, z = d.z * 0.099f;
    float front = SmoothStep(0.15f, 0.75f, d.z);
    float low = SmoothStep(-0.05f, -0.95f, d.y);
    x *= 1.0f - 0.26f * low * front - 0.1f * low;                     // jaw narrowing to the chin
    z += 0.012f * low * SmoothStep(0.65f, 0.98f, d.z);               // chin
    z -= 0.010f * SmoothStep(-0.78f, -0.98f, d.y) * front;           // under the chin
    z += 0.006f * G2(d.x, d.y - 0.18f, 0.5f, 0.07f) * front;         // brow ridge
    x *= 1.0f - 0.05f * G2(d.z, d.y - 0.25f, 0.45f, 0.3f);            // flat temples
    for (float sx : {-1.0f, 1.0f}) {
        z -= 0.013f * G2(d.x - sx * 0.35f, d.y - 0.04f, 0.15f, 0.09f) * front;              // eye sockets
        float cb = G2(d.x - sx * 0.56f, d.y + 0.14f, 0.17f, 0.11f);
        x += sx * 0.004f * cb; z += 0.004f * cb * front;                                    // cheekbones
        z -= 0.003f * G2(d.x - sx * 0.3f, d.y + 0.45f, 0.06f, 0.16f) * front;              // smile lines
    }
    z += 0.0055f * G2(d.x, d.y + 0.56f, 0.22f, 0.09f) * front;        // lips
    z -= 0.0035f * G2(d.x, d.y + 0.565f, 0.19f, 0.018f) * front;     // the line between them
    z += 0.003f * G2(d.x, d.y + 0.46f, 0.05f, 0.05f) * front;         // philtrum
    z -= 0.004f * G2(d.x, d.y + 0.7f, 0.2f, 0.05f) * front;           // dip under the lower lip
    z += 0.008f * SmoothStep(-0.2f, -0.9f, d.z) * SmoothStep(-0.4f, 0.4f, d.y);  // back of the skull
    return {x, y, z};
}
inline Color FaceColour(Vector3 d, const HumanLook& L) {
    Color c = L.skin;
    float front = SmoothStep(0.3f, 0.8f, d.z);
    float lips = G2(d.x, d.y + 0.565f, 0.19f, 0.06f) * front;
    c = ColorMix(c, ColorMix(ColorScale(L.skin, 0.8f), Rgb(150, 60, 62), 0.55f), Clampf(lips * 1.8f, 0, 0.9f));
    for (float sx : {-1.0f, 1.0f}) {
        float cheek = G2(d.x - sx * 0.5f, d.y + 0.22f, 0.18f, 0.12f) * front;
        c = ColorMix(c, ColorMix(L.skin, Rgb(200, 90, 80), 0.5f), cheek * 0.18f);
        float under = G2(d.x - sx * 0.35f, d.y + 0.07f, 0.14f, 0.04f) * front;
        c = ColorMix(c, ColorScale(L.skin, 0.78f), under * (0.25f + 0.3f * L.age));
    }
    if (L.beard > 0.0f) {
        float jaw = SmoothStep(-0.3f, -0.5f, d.y) * SmoothStep(-0.2f, 0.4f, d.z) * (1.0f - lips);
        c = ColorMix(c, L.hair, jaw * L.beard * 0.85f);
    }
    return c;
}
// shell over the head whose lower edge runs from `cutFront` (forehead) to `cutBack` (nape), as latitudes -1..1
inline void HairShell(MeshBuilder& mb, const Matrix& xf, Vector3 c, Vector3 r, int seg, int rings, Color col, float cutFront, float cutBack,
                      float jitter = 0.0f) {
    auto P = [&](int i, int j, Vector3& p, Vector3& n) {
        float th = kTwoPi * i / seg;
        float f = 0.5f + 0.5f * std::cos(th);                // 1 front .. 0 back
        float cut = cutBack + (cutFront - cutBack) * f * f;
        float la0 = std::asin(Clampf(cut, -0.99f, 0.99f));
        float la = la0 + (kPi * 0.5f - la0) * j / rings;
        float cl = std::cos(la), sl = std::sin(la);
        Vector3 d{cl * std::sin(th), sl, cl * std::cos(th)};
        float k = 1.0f + jitter * std::sin(th * 7.0f + la * 5.0f) * (1.0f - (float)j / rings);
        p = Vector3Transform({c.x + d.x * r.x * k, c.y + d.y * r.y * k, c.z + d.z * r.z * k}, xf);
        n = Nrm(xf, Vector3Normalize({d.x / r.x, d.y / r.y, d.z / r.z}));
    };
    for (int j = 0; j < rings; ++j)
        for (int i = 0; i < seg; ++i) {
            Vector3 a, b, cc, d, na, nb, nc, nd;
            P(i, j, a, na); P(i + 1, j, b, nb); P(i + 1, j + 1, cc, nc); P(i, j + 1, d, nd);
            Color e = j == 0 ? ColorScale(col, 0.82f) : col;   // the hairline edge a touch darker
            mb.TriN(a, b, cc, na, nb, nc, e, e, col);
            mb.TriN(a, cc, d, na, nc, nd, e, col, col);
        }
}
}  // namespace human_detail

// A close-up head: sculpted skull, jaw, cheekbones, brow, sockets and lips, with eyeballs (whites, irises,
// pupils, lids), a modelled nose, brows and ears. hq: the player's walker gets a denser mesh.
inline void HumanFace(MeshBuilder& mb, const Matrix& head, float s, const HumanLook& L, bool hq) {
    using namespace human_detail;
    const Vector3 C{0, 1.665f, 0.012f};
    const int U = hq ? 40 : 30, V = hq ? 28 : 20;
    auto dirOf = [&](int i, int j) {
        float u = -1.0f + 2.0f * i / U;
        float th = kPi * Sign(u) * std::pow(std::fabs(u), 1.6f);           // denser over the face
        float v = (float)j / V;
        float f = v + 0.6f * std::sin(kTwoPi * v) / kTwoPi;                // denser round the eyes and mouth
        float la = -kPi * 0.5f + kPi * Clampf(f, 0, 1);
        return Vector3{std::cos(la) * std::sin(th), std::sin(la), std::cos(la) * std::cos(th)};
    };
    auto local = [&](Vector3 d) { return Vector3Add(C, FaceShape(d)); };
    std::vector<Vector3> P((U + 1) * (V + 1)), N((U + 1) * (V + 1));
    std::vector<Color> Cc((U + 1) * (V + 1));
    for (int j = 0; j <= V; ++j)
        for (int i = 0; i <= U; ++i) {
            Vector3 d = dirOf(i, j);
            P[j * (U + 1) + i] = local(d);
            Cc[j * (U + 1) + i] = FaceColour(d, L);
        }
    for (int j = 0; j <= V; ++j)
        for (int i = 0; i <= U; ++i) {
            Vector3 p = P[j * (U + 1) + i];
            Vector3 du = Vector3Subtract(P[j * (U + 1) + std::min(i + 1, U)], P[j * (U + 1) + std::max(i - 1, 0)]);
            if (i == 0 || i == U) du = Vector3Subtract(P[j * (U + 1) + 1], P[j * (U + 1) + U - 1]);
            Vector3 dv = Vector3Subtract(P[std::min(j + 1, V) * (U + 1) + i], P[std::max(j - 1, 0) * (U + 1) + i]);
            Vector3 n = Vector3CrossProduct(du, dv);
            if (Vector3Length(n) < 1e-9f) n = Vector3Subtract(p, C);
            n = Vector3Normalize(n);
            if (Vector3DotProduct(n, Vector3Subtract(p, C)) < 0) n = Neg(n);
            N[j * (U + 1) + i] = n;
        }
    auto W = [&](Vector3 p) { return Vector3Transform(Vector3Scale(p, s), head); };
    for (int j = 0; j < V; ++j)
        for (int i = 0; i < U; ++i) {
            int a = j * (U + 1) + i, b = a + 1, c = a + U + 2, d = a + U + 1;
            mb.TriN(W(P[a]), W(P[b]), W(P[c]), Nrm(head, N[a]), Nrm(head, N[b]), Nrm(head, N[c]), Cc[a], Cc[b], Cc[c]);
            mb.TriN(W(P[a]), W(P[c]), W(P[d]), Nrm(head, N[a]), Nrm(head, N[c]), Nrm(head, N[d]), Cc[a], Cc[c], Cc[d]);
        }
    auto Ell = [&](Vector3 c, Vector3 r, int sg, int rg, Color col, float minLat = -1.0f) {
        HumanEllipsoid(mb, head, Vector3Scale(c, s), Vector3Scale(r, s), sg, rg, col, minLat);
    };
    auto surf = [&](float dx, float dy) {
        Vector3 d = Vector3Normalize({dx, dy, std::sqrt(std::max(0.05f, 1.0f - dx * dx - dy * dy))});
        return local(d);
    };
    // eyes: a white ball sitting in the socket, a coloured iris and a dark pupil on its front, lids over the top
    Color brow = ColorMix(L.hair, Rgb(150, 150, 150), L.age * 0.5f);
    for (float sx : {-1.0f, 1.0f}) {
        Vector3 sp = surf(sx * 0.35f, 0.04f);
        Vector3 ec{sp.x, sp.y, sp.z - 0.0045f};
        Ell(ec, {0.0125f, 0.0118f, 0.0125f}, 10, 7, Rgb(232, 226, 220));
        Ell({ec.x, ec.y, ec.z + 0.0105f}, {0.0062f, 0.0062f, 0.0026f}, 10, 4, L.eyes);
        Ell({ec.x, ec.y, ec.z + 0.0128f}, {0.0027f, 0.0027f, 0.001f}, 8, 3, Rgb(12, 10, 10));
        Ell({ec.x, ec.y + 0.0012f, ec.z + 0.0008f}, {0.0138f, 0.0132f, 0.0138f}, 10, 6, ColorScale(L.skin, 0.9f), 0.56f);   // upper lid
        Ell({ec.x, ec.y - 0.0008f, ec.z + 0.0004f}, {0.0134f, 0.0128f, 0.0134f}, 10, 4, ColorScale(L.skin, 0.94f), 0.0f);   // lid fold
        // brow: three flattened tufts along an arch above the socket
        // brow: a continuous arch of thin overlapping strands, thicker at the inner end
        for (int k = 0; k < 6; ++k) {
            float t = k / 5.0f;
            float bx = sx * (0.16f + 0.34f * t), by = 0.165f + 0.035f * std::sin(t * kPi * 0.9f) - 0.012f * t;
            Vector3 bp = surf(bx, by);
            Ell({bp.x, bp.y, bp.z + 0.001f}, {0.0075f, 0.0028f - 0.0011f * t, 0.0035f}, 6, 3, brow);
        }
        // ears: outer rim and a darker inner bowl
        Vector3 ep = local(Vector3Normalize({sx, 0.06f, -0.08f}));
        Ell({ep.x + sx * 0.004f, ep.y, ep.z - 0.004f}, {0.008f, 0.03f, 0.019f}, 8, 5, ColorScale(L.skin, 0.95f));
        Ell({ep.x + sx * 0.008f, ep.y - 0.002f, ep.z - 0.002f}, {0.004f, 0.019f, 0.011f}, 6, 4, ColorScale(L.skin, 0.72f));
        // nostril wing
        Vector3 np = surf(sx * 0.1f, -0.33f);
        Ell({np.x, np.y + 0.002f, np.z + 0.007f}, {0.0085f, 0.0072f, 0.0085f}, 6, 4, ColorScale(L.skin, 0.96f));
        Ell({np.x - sx * 0.004f, np.y - 0.004f, np.z + 0.008f}, {0.0034f, 0.0016f, 0.0034f}, 5, 3, ColorScale(L.skin, 0.4f));
    }
    // nose: a narrow bridge sloping out from between the eyes, widening into the tip
    Vector3 nb = surf(0, 0.06f), nt = surf(0, -0.27f);
    {
        // one long ellipsoid tilted along the bridge, from flush between the eyes to proud at the tip
        Vector3 A{0, nb.y, nb.z - 0.002f}, B{0, nt.y, nt.z + 0.011f};
        Vector3 v = Vector3Subtract(B, A), mid = Vector3Scale(Vector3Add(A, B), 0.5f);
        float tilt = std::atan2(v.z, -v.y);
        Matrix xfN = MatrixMultiply(MatrixMultiply(MatrixRotateX(-tilt), MatrixTranslate(mid.x * s, mid.y * s, mid.z * s)), head);
        HumanEllipsoid(mb, xfN, {0, 0, 0}, Vector3Scale({0.0078f, Vector3Length(v) * 0.5f + 0.006f, 0.0085f}, s), 10, 8, L.skin);
    }
    Ell({nt.x, nt.y - 0.002f, nt.z + 0.0125f}, {0.0095f, 0.0085f, 0.0085f}, 8, 5, ColorMix(L.skin, Rgb(200, 110, 100), 0.06f));
    // lips: a fuller lower lip, a defined upper lip and the dark line of the mouth between them
    Color lipC = ColorMix(ColorScale(L.skin, 0.78f), Rgb(160, 66, 66), 0.5f);
    Vector3 ul = surf(0, -0.535f), ll = surf(0, -0.6f), ml = surf(0, -0.565f);
    Ell({ul.x, ul.y, ul.z + 0.001f}, {0.021f, 0.0042f, 0.0058f}, 10, 4, lipC);
    Ell({ll.x, ll.y, ll.z + 0.0012f}, {0.019f, 0.0052f, 0.0062f}, 10, 4, ColorScale(lipC, 1.06f));
    Ell({ml.x, ml.y, ml.z + 0.0016f}, {0.0205f, 0.0012f, 0.0048f}, 10, 3, Rgb(70, 34, 34));
}

// material marks in the vertex alpha, read by the lit shader when material tags are on (matId = 255 - alpha)
constexpr unsigned char kMatSkin = 250, kMatHair = 249;
namespace human_detail {
inline void TagRange(MeshBuilder& mb, size_t from, unsigned char a) {
    for (size_t i = from; i < mb.Count(); ++i) mb.col[i].a = a;
}
// in the face: skin where the colour is the skin's own hue and brightness (eyes, brows, lips and teeth stay plain)
inline void TagSkinByColour(MeshBuilder& mb, size_t from, Color skin) {
    float ss = (float)skin.r + skin.g + skin.b + 1.0f;
    float sr = skin.r / ss, sg = skin.g / ss;
    for (size_t i = from; i < mb.Count(); ++i) {
        Color c = mb.col[i];
        float cs = (float)c.r + c.g + c.b + 1.0f;
        float dr = c.r / cs - sr, dg = c.g / cs - sg;
        float k = cs / ss;
        if (std::fabs(dr) + std::fabs(dg) < 0.045f && k > 0.6f && k < 1.12f) mb.col[i].a = kMatSkin;
    }
}
}  // namespace human_detail

constexpr unsigned char kMatCloth = 248;

// a posed figure: shared scratch buffers, valid until the next call
struct PosedPerson {
    std::vector<Vector3> pos, nrm;
    std::vector<Color> col;
    const std::vector<uint16_t>* idx = nullptr;
    HumanHands hands{};
    Matrix head{};
    const PersonModel* model = nullptr;
};

inline int PersonModelFor(const HumanLook& L) {
    if (L.model >= 0) return L.model;
    uint32_t v = (uint32_t)L.top.r * 7u + L.skin.g * 3u + L.legs.b;
    if (L.hairStyle == 1) return v % 2 ? kWomanTail : kWomanLong;
    if (L.hairStyle == 3) return kManBald;
    return v % 2 ? kManA : kManB;
}

// detail: 3 the player, 2 near, 1 middle distance, 0 far. False when the figure's file is missing.
inline bool PosePerson(PosedPerson& out, const Matrix& root, const HumanLook& L, const HumanPose& P, int detail) {
    const PersonModel& m = GetPerson(PersonModelFor(L));
    if (!m.ok) return false;
    const PersonLod& l = m.lods[std::clamp((int)m.lods.size() - 1 - detail, 0, (int)m.lods.size() - 1)];
    const std::vector<Vector3>& J = m.joints;
    const float s = L.scale;
    enum { PELVIS, CHEST, HEAD, UARM, FARM, HAND, THIGH = 9, SHIN, FOOT };
    Matrix M[15];
    auto at = [](Vector3 rest, Quaternion q, Vector3 to) {
        return MatrixMultiply(MatrixMultiply(MatrixTranslate(-rest.x, -rest.y, -rest.z), QuaternionToMatrix(q)), MatrixTranslate(to.x, to.y, to.z));
    };
    auto dir = [](Vector3 a, Vector3 b) { return Vector3Normalize(Vector3Subtract(b, a)); };
    // the hips and shoulders turn against each other as the legs swing
    float stride = P.legPitch[1] - P.legPitch[0];
    Quaternion qp = QuaternionFromAxisAngle({0, 1, 0}, -stride * 0.10f), qc = QuaternionFromAxisAngle({0, 1, 0}, stride * 0.12f);
    Quaternion qh = QuaternionFromAxisAngle({0, 1, 0}, P.headYaw);
    // legs first: they decide how high the hips ride so the lower foot stays on the ground
    Vector3 hip[2], kn[2], an[2];
    float low = 9.0f;
    for (int side = 0; side < 2; ++side) {
        int b = side == 1 ? THIGH : THIGH + 3;
        float sx = side == 1 ? 1.0f : -1.0f;
        hip[side] = Vector3Add(J[PELVIS], Vector3RotateByQuaternion(Vector3Subtract(J[b], J[PELVIS]), qp));
        kn[side] = Vector3Add(hip[side], Vector3Scale(human_detail::LimbDir(P.legPitch[side], sx * 0.05f), Vector3Distance(J[b], J[b + 1])));
        an[side] = Vector3Add(kn[side], Vector3Scale(human_detail::LimbDir(P.legPitch[side] - P.knee[side], sx * 0.03f), Vector3Distance(J[b + 1], J[b + 2])));
        low = std::min(low, an[side].y);
    }
    Vector3 up{0, J[FOOT].y - low + P.bob * 0.35f, 0};
    Vector3 pel = Vector3Add(J[PELVIS], up), che = Vector3Add(J[CHEST], up);
    M[PELVIS] = at(J[PELVIS], qp, pel);
    M[CHEST] = at(J[CHEST], qc, che);
    Vector3 hd = Vector3Add(che, Vector3RotateByQuaternion(Vector3Subtract(J[HEAD], J[CHEST]), qc));
    M[HEAD] = at(J[HEAD], qh, hd);
    Vector3 wrist[2], fdir[2];
    for (int side = 0; side < 2; ++side) {
        float sx = side == 1 ? 1.0f : -1.0f;
        int b = side == 1 ? THIGH : THIGH + 3;
        Vector3 h = Vector3Add(hip[side], up), k = Vector3Add(kn[side], up), a = Vector3Add(an[side], up);
        M[b] = at(J[b], QuaternionFromVector3ToVector3(dir(J[b], J[b + 1]), dir(h, k)), h);
        M[b + 1] = at(J[b + 1], QuaternionFromVector3ToVector3(dir(J[b + 1], J[b + 2]), dir(k, a)), k);
        float fp = P.legPitch[side] - P.knee[side];
        M[b + 2] = at(J[b + 2], QuaternionFromAxisAngle({1, 0, 0}, -std::clamp(fp * 0.6f, -0.5f, 0.6f)), a);
        b = side == 1 ? UARM : UARM + 3;
        Vector3 du = human_detail::LimbDir(P.armPitch[side], P.armRoll[side] + 0.09f);
        du.x *= sx;
        Vector3 df = human_detail::LimbDir(P.armPitch[side] + P.elbow[side], P.armRoll[side] * 0.85f + 0.02f);
        df.x *= sx;
        Vector3 sh = Vector3Add(che, Vector3RotateByQuaternion(Vector3Subtract(J[b], J[CHEST]), qc));
        // a raised arm lifts its shoulder with it
        sh.y += 0.05f * SmoothStep(-0.2f, 0.9f, du.y);
        Vector3 el = Vector3Add(sh, Vector3Scale(du, Vector3Distance(J[b], J[b + 1])));
        Vector3 wr = Vector3Add(el, Vector3Scale(df, Vector3Distance(J[b + 1], J[b + 2])));
        Quaternion qu = QuaternionFromVector3ToVector3(dir(J[b], J[b + 1]), du), qf = QuaternionFromVector3ToVector3(dir(J[b + 1], J[b + 2]), df);
        M[b] = at(J[b], qu, sh);
        M[b + 1] = at(J[b + 1], qf, el);
        M[b + 2] = at(J[b + 2], qf, wr);
        wrist[side] = wr;
        fdir[side] = df;
    }
    Matrix body = MatrixMultiply(MatrixMultiply(MatrixScale(s, s, s), MatrixRotateX(P.lean)), root);
    for (int side = 0; side < 2; ++side) {
        out.hands.hand[side] = Vector3Transform(Vector3Add(wrist[side], Vector3Scale(fdir[side], 0.08f)), body);
        out.hands.forearm[side] = human_detail::Nrm(body, fdir[side]);
    }
    for (Matrix& q : M) q = MatrixMultiply(q, body);
    out.head = M[HEAD];
    out.model = &m;
    out.idx = &l.idx;
    // colours by region: skin top legs shoe sole hair white iris pupil lips brow trim lash
    Color hair = ColorMix(L.hair, Rgb(150, 148, 146), L.age > 0.6f ? (L.age - 0.6f) * 1.6f : 0.0f);
    Color lips = ColorMix(ColorScale(L.skin, 0.80f), Rgb(150, 62, 62), 0.38f), sole = Rgb(222, 220, 212);
    const Color base[13] = {L.skin, L.top, L.legs, L.shoes, sole, hair, Rgb(226, 220, 214), L.eyes, Rgb(8, 7, 7), lips, ColorScale(hair, 0.85f), L.trim, Rgb(20, 16, 14)};
    const unsigned char tag[13] = {kMatSkin, kMatCloth, kMatCloth, 255, 255, kMatHair, 255, 255, 255, kMatSkin, 255, kMatCloth, 255};
    const int n = l.Count();
    out.pos.resize(n); out.nrm.resize(n); out.col.resize(n);
    for (int i = 0; i < n; ++i) {
        const float px = l.pos[i * 3] / 8000.0f, py = l.pos[i * 3 + 1] / 8000.0f, pz = l.pos[i * 3 + 2] / 8000.0f;
        const float nx = l.nrm[i * 3], ny = l.nrm[i * 3 + 1], nz = l.nrm[i * 3 + 2];
        Vector3 p{}, q{};
        for (int k = 0; k < 3; ++k) {
            float w = l.weight[i * 3 + k] / 255.0f;
            if (w <= 0.0f) continue;
            const Matrix& A = M[l.joint[i * 3 + k]];
            p.x += w * (A.m0 * px + A.m4 * py + A.m8 * pz + A.m12);
            p.y += w * (A.m1 * px + A.m5 * py + A.m9 * pz + A.m13);
            p.z += w * (A.m2 * px + A.m6 * py + A.m10 * pz + A.m14);
            q.x += w * (A.m0 * nx + A.m4 * ny + A.m8 * nz);
            q.y += w * (A.m1 * nx + A.m5 * ny + A.m9 * nz);
            q.z += w * (A.m2 * nx + A.m6 * ny + A.m10 * nz);
        }
        out.pos[i] = p;
        out.nrm[i] = Vector3Normalize(q);
        int r = std::min<int>(l.region[i], 12);
        float b = l.blend[i] / 255.0f;
        Color c = base[r];
        unsigned char a = tag[r];
        if (r == 0) c = ColorMix(c, hair, b * (0.12f + 0.5f * L.beard));
        else if (r == 9) c = ColorMix(L.skin, c, b);
        else if (r == 5 || r == 10) { c = ColorMix(c, L.skin, b); if (b > 0.5f) a = kMatSkin; }
        c = ColorScale(c, l.shade[i] / 200.0f);
        c.a = a;
        out.col[i] = c;
    }
    return true;
}

// face: 0 simple head, 1 sculpted face (crowd close-ups), 2 dense sculpted face (the player's walker)
inline HumanHands BuildHuman(MeshBuilder& mb, const Matrix& root, const HumanLook& L, const HumanPose& P, bool detailed, int face = 0) {
    const float s = L.scale;
    static PosedPerson fig;
    if (PosePerson(fig, root, L, P, face > 1 ? 3 : face == 1 ? 2 : detailed ? 1 : 0)) {
        for (size_t i = 0; i + 2 < fig.idx->size(); i += 3) {
            int a = (*fig.idx)[i], b = (*fig.idx)[i + 1], c = (*fig.idx)[i + 2];
            mb.TriN(fig.pos[a], fig.pos[b], fig.pos[c], fig.nrm[a], fig.nrm[b], fig.nrm[c], fig.col[a], fig.col[b], fig.col[c]);
        }
        if (L.hairStyle == 2) {
            // a cap pulled down over the hair: six-panel crown and a curved peak
            size_t mark = mb.Count();
            Vector3 c = fig.model->capC, r{fig.model->capR.x + 0.007f, fig.model->capR.y + 0.010f, fig.model->capR.z + 0.008f};
            HumanEllipsoid(mb, fig.head, c, r, detailed ? 20 : 10, detailed ? 12 : 6, L.cap, 0.02f);
            const int k = detailed ? 10 : 4;
            for (int i = 0; i < k; ++i) {
                auto rim = [&](int q, float out2, Vector3& p) {
                    float t = -0.95f + 1.9f * q / k;
                    float len = out2 * 0.075f * std::sqrt(std::max(0.0f, 1.0f - t * t * 0.95f));
                    p = Vector3Transform({c.x + std::sin(t) * r.x, c.y + 0.004f - out2 * 0.012f - 0.012f * t * t, c.z + std::cos(t) * r.z + len}, fig.head);
                };
                Vector3 a, b, d, e;
                rim(i, 0, a); rim(i + 1, 0, b); rim(i, 1, d); rim(i + 1, 1, e);
                Vector3 n = human_detail::Nrm(fig.head, {0, 1, 0.1f}), nd = Neg(n);
                Color pc = ColorScale(L.cap, 0.85f), un = ColorScale(L.cap, 0.4f);
                mb.TriN(a, d, e, n, n, n, pc, pc, pc); mb.TriN(a, e, b, n, n, n, pc, pc, pc);
                mb.TriN(a, e, d, nd, nd, nd, un, un, un); mb.TriN(a, b, e, nd, nd, nd, un, un, un);
            }
            human_detail::TagRange(mb, mark, kMatCloth);
        }
        return fig.hands;
    }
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
    size_t mark = mb.Count();
    mb.Cylinder(Vector3Transform({0, 1.47f * s, 0}, body), Vector3Transform({0, 1.58f * s, 0.005f}, body), 0.052f * s, 0.048f * s, seg, L.skin,
                false, false);
    human_detail::TagRange(mb, mark, kMatSkin);
    int hs = detailed ? 10 : 6, hr = detailed ? 7 : 4;
    if (face > 0) {
        mark = mb.Count();
        HumanFace(mb, head, s, L, face > 1);
        human_detail::TagSkinByColour(mb, mark, L.skin);
        mark = mb.Count();
        using human_detail::HairShell;
        int hsg = face > 1 ? 28 : 18, hrg = face > 1 ? 10 : 7;
        Vector3 hc{0, 1.672f * s, 0.004f * s}, hrr{0.092f * s, 0.121f * s, 0.109f * s};
        if (L.hairStyle == 0) HairShell(mb, head, hc, hrr, hsg, hrg, L.hair, 0.46f, -0.3f, 0.025f);
        else if (L.hairStyle == 1) {
            HairShell(mb, head, hc, hrr, hsg, hrg, L.hair, 0.42f, -0.55f, 0.02f);
            HumanEllipsoid(mb, head, {0, 1.57f * s, -0.06f * s}, {0.085f * s, 0.11f * s, 0.06f * s}, hs, hr, L.hair);
        } else if (L.hairStyle == 2) {
            HairShell(mb, head, {0, 1.675f * s, 0.004f * s}, {0.09f * s, 0.118f * s, 0.107f * s}, hsg, hrg, L.hair, 0.3f, -0.3f);
            human_detail::TagRange(mb, mark, kMatHair);
            HumanEllipsoid(mb, head, {0, 1.69f * s, 0.005f * s}, {0.097f * s, 0.1f * s, 0.11f * s}, hsg, hrg, L.cap, 0.3f);
            Vector3 c[8] = {{-0.075f, 1.72f, 0.085f}, {0.075f, 1.72f, 0.085f}, {0.07f, 1.712f, 0.2f}, {-0.07f, 1.712f, 0.2f},
                            {-0.075f, 1.733f, 0.085f}, {0.075f, 1.733f, 0.085f}, {0.07f, 1.722f, 0.2f}, {-0.07f, 1.722f, 0.2f}};
            for (auto& v : c) v = Vector3Transform(Vector3Scale(v, s), head);
            mb.Hexa(c, ColorScale(L.cap, 0.85f));
        } else {
            HairShell(mb, head, {0, 1.667f * s, 0.006f * s}, {0.087f * s, 0.117f * s, 0.103f * s}, hsg, hrg, ColorMix(L.skin, L.hair, 0.55f), 0.5f, -0.2f);
        }
        if (L.hairStyle != 2) human_detail::TagRange(mb, mark, kMatHair);
    } else {
    mark = mb.Count();
    HumanEllipsoid(mb, head, {0, 1.665f * s, 0.012f * s}, {0.088f * s, 0.112f * s, 0.102f * s}, hs, hr, L.skin);
    if (detailed) {
        // nose, ears
        HumanEllipsoid(mb, head, {0, 1.655f * s, 0.112f * s}, {0.016f * s, 0.026f * s, 0.02f * s}, 5, 3, ColorScale(L.skin, 0.95f));
        HumanEllipsoid(mb, head, {0.088f * s, 1.66f * s, 0.0f}, {0.012f * s, 0.028f * s, 0.02f * s}, 5, 3, ColorScale(L.skin, 0.92f));
        HumanEllipsoid(mb, head, {-0.088f * s, 1.66f * s, 0.0f}, {0.012f * s, 0.028f * s, 0.02f * s}, 5, 3, ColorScale(L.skin, 0.92f));
    }
    human_detail::TagRange(mb, mark, kMatSkin);
    mark = mb.Count();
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
    if (L.hairStyle != 2) human_detail::TagRange(mb, mark, kMatHair);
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
        mark = mb.Count();
        HumanEllipsoid(mb, hm, {0, 0, 0}, {0.032f * s, 0.06f * s, 0.045f * s}, detailed ? 6 : 4, detailed ? 4 : 3, L.skin);
        human_detail::TagRange(mb, mark, kMatSkin);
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
    static const Color eyeC[] = {Rgb(70, 46, 26), Rgb(46, 30, 20), Rgb(60, 90, 120), Rgb(80, 96, 60), Rgb(96, 70, 40)};
    L.eyes = eyeC[(h >> 20) % 5];
    uint32_t h2 = Hash32(h + 99u);
    L.beard = (h2 % 5) == 0 ? 1.0f : ((h2 % 5) == 1 ? 0.35f : 0.0f);
    L.age = ((h2 >> 4) % 100) / 100.0f;
    L.scale = scale;
    return L;
}

}  // namespace rally
