// Dustline Rally - CPU side mesh construction helpers (flat/smooth shaded, vertex coloured).
#pragma once

#include "common.hpp"
#include <vector>

namespace rally {

class MeshBuilder {
public:
    std::vector<Vector3> pos, nrm;
    std::vector<Vector2> uv;
    std::vector<Color> col;

    size_t Count() const { return pos.size(); }
    void Append(const MeshBuilder& o) {
        pos.insert(pos.end(), o.pos.begin(), o.pos.end());
        nrm.insert(nrm.end(), o.nrm.begin(), o.nrm.end());
        uv.insert(uv.end(), o.uv.begin(), o.uv.end());
        col.insert(col.end(), o.col.begin(), o.col.end());
    }
    bool Empty() const { return pos.empty(); }
    void Clear() { pos.clear(); nrm.clear(); uv.clear(); col.clear(); }

    void Vert(Vector3 p, Vector3 n, Vector2 t, Color c) {
        pos.push_back(p); nrm.push_back(n); uv.push_back(t); col.push_back(c);
    }

    // Triangle with explicit per-vertex normals. Winding is fixed automatically so the
    // face points along the supplied normals (front faces are counter clockwise in GL).
    void TriN(Vector3 a, Vector3 b, Vector3 c, Vector3 na, Vector3 nb, Vector3 nc, Color ca, Color cb, Color cc) {
        Vector3 fn = Vector3CrossProduct(Vector3Subtract(b, a), Vector3Subtract(c, a));
        Vector3 avg = Vector3Add(Vector3Add(na, nb), nc);
        if (Vector3DotProduct(fn, avg) < 0) { std::swap(b, c); std::swap(nb, nc); std::swap(cb, cc); }
        Vert(a, na, {0, 0}, ca); Vert(b, nb, {1, 0}, cb); Vert(c, nc, {1, 1}, cc);
    }
    // Flat triangle facing away from `inside`.
    void TriOut(Vector3 a, Vector3 b, Vector3 c, Vector3 inside, Color color) {
        Vector3 n = Vector3Normalize(Vector3CrossProduct(Vector3Subtract(b, a), Vector3Subtract(c, a)));
        Vector3 center = Vector3Scale(Vector3Add(Vector3Add(a, b), c), 1.0f / 3.0f);
        if (Vector3DotProduct(n, Vector3Subtract(center, inside)) < 0) { std::swap(b, c); n = Neg(n); }
        Vert(a, n, {0, 0}, color); Vert(b, n, {1, 0}, color); Vert(c, n, {1, 1}, color);
    }
    void QuadOut(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 inside, Color color) {
        TriOut(a, b, c, inside, color);
        TriOut(a, c, d, inside, color);
    }
    // Hexahedron from 8 corners: c[0..3] one ring, c[4..7] the opposite ring in the same order.
    void Hexa(const Vector3 c[8], Color color) {
        Vector3 center{0, 0, 0};
        for (int i = 0; i < 8; ++i) center = Vector3Add(center, c[i]);
        center = Vector3Scale(center, 1.0f / 8.0f);
        QuadOut(c[0], c[1], c[2], c[3], center, color);
        QuadOut(c[4], c[5], c[6], c[7], center, color);
        for (int i = 0; i < 4; ++i) {
            int j = (i + 1) % 4;
            QuadOut(c[i], c[j], c[j + 4], c[i + 4], center, color);
        }
    }
    // Axis aligned box (optionally transformed).
    void Box(Vector3 center, Vector3 half, Color color, const Matrix* xf = nullptr) {
        Vector3 c[8] = {
            {center.x - half.x, center.y - half.y, center.z - half.z}, {center.x + half.x, center.y - half.y, center.z - half.z},
            {center.x + half.x, center.y - half.y, center.z + half.z}, {center.x - half.x, center.y - half.y, center.z + half.z},
            {center.x - half.x, center.y + half.y, center.z - half.z}, {center.x + half.x, center.y + half.y, center.z - half.z},
            {center.x + half.x, center.y + half.y, center.z + half.z}, {center.x - half.x, center.y + half.y, center.z + half.z}};
        if (xf) for (auto& p : c) p = Vector3Transform(p, *xf);
        Hexa(c, color);
    }
    // Tapered box: bottom rectangle (bx,bz half sizes at y0, z offset bz0..bz1) and top rectangle.
    void Taper(float y0, float y1, float bxHalf, float bzMin, float bzMax, float txHalf, float tzMin, float tzMax,
               float xCenter, Color color) {
        Vector3 c[8] = {
            {xCenter - bxHalf, y0, bzMin}, {xCenter + bxHalf, y0, bzMin}, {xCenter + bxHalf, y0, bzMax}, {xCenter - bxHalf, y0, bzMax},
            {xCenter - txHalf, y1, tzMin}, {xCenter + txHalf, y1, tzMin}, {xCenter + txHalf, y1, tzMax}, {xCenter - txHalf, y1, tzMax}};
        Hexa(c, color);
    }

    static void Basis(Vector3 axis, Vector3& u, Vector3& v) {
        Vector3 ref = std::fabs(axis.y) < 0.9f ? Vector3{0, 1, 0} : Vector3{1, 0, 0};
        u = Vector3Normalize(Vector3CrossProduct(axis, ref));
        v = Vector3CrossProduct(axis, u);
    }

    void Cylinder(Vector3 a, Vector3 b, float ra, float rb, int segs, Color color, bool capA, bool capB) {
        Vector3 axis = Vector3Normalize(Vector3Subtract(b, a));
        Vector3 u, v;
        Basis(axis, u, v);
        for (int i = 0; i < segs; ++i) {
            float t0 = kTwoPi * i / segs, t1 = kTwoPi * (i + 1) / segs;
            Vector3 d0 = Vector3Add(Vector3Scale(u, std::cos(t0)), Vector3Scale(v, std::sin(t0)));
            Vector3 d1 = Vector3Add(Vector3Scale(u, std::cos(t1)), Vector3Scale(v, std::sin(t1)));
            Vector3 a0 = Vector3Add(a, Vector3Scale(d0, ra)), a1 = Vector3Add(a, Vector3Scale(d1, ra));
            Vector3 b0 = Vector3Add(b, Vector3Scale(d0, rb)), b1 = Vector3Add(b, Vector3Scale(d1, rb));
            TriN(a0, a1, b1, d0, d1, d1, color, color, color);
            TriN(a0, b1, b0, d0, d1, d0, color, color, color);
            if (capA && ra > 0) TriN(a, a1, a0, Neg(axis), Neg(axis), Neg(axis), color, color, color);
            if (capB && rb > 0) TriN(b, b0, b1, axis, axis, axis, color, color, color);
        }
    }

    void Cone(Vector3 base, Vector3 apex, float r, int segs, Color color, Color tipColor, bool cap = true) {
        Vector3 axis = Vector3Subtract(apex, base);
        float h = Vector3Length(axis);
        axis = Vector3Scale(axis, 1.0f / h);
        Vector3 u, v;
        Basis(axis, u, v);
        float slope = r / h;
        for (int i = 0; i < segs; ++i) {
            float t0 = kTwoPi * i / segs, t1 = kTwoPi * (i + 1) / segs, tm = (t0 + t1) * 0.5f;
            Vector3 d0 = Vector3Add(Vector3Scale(u, std::cos(t0)), Vector3Scale(v, std::sin(t0)));
            Vector3 d1 = Vector3Add(Vector3Scale(u, std::cos(t1)), Vector3Scale(v, std::sin(t1)));
            Vector3 dm = Vector3Add(Vector3Scale(u, std::cos(tm)), Vector3Scale(v, std::sin(tm)));
            Vector3 n0 = Vector3Normalize(Vector3Add(d0, Vector3Scale(axis, slope)));
            Vector3 n1 = Vector3Normalize(Vector3Add(d1, Vector3Scale(axis, slope)));
            Vector3 nm = Vector3Normalize(Vector3Add(dm, Vector3Scale(axis, slope)));
            Vector3 p0 = Vector3Add(base, Vector3Scale(d0, r)), p1 = Vector3Add(base, Vector3Scale(d1, r));
            TriN(p0, p1, apex, n0, n1, nm, color, color, tipColor);
            if (cap) TriN(base, p1, p0, Neg(axis), Neg(axis), Neg(axis), color, color, color);
        }
    }

    // One drooping, star shaped branch tier of a conifer: a jagged skirt of `spikes` branch tips
    // around a raised centre, with a darker underside. Normals lean outwards for soft foliage lighting.
    void PineTier(Vector3 c, float th, float r, int spikes, float droop, float rot, Color inner, Color tip, Color under, Rng& rng) {
        Vector3 apex{c.x, c.y + th, c.z};
        Vector3 low{c.x, c.y + th * 0.05f, c.z};
        std::vector<Vector3> tips(spikes), notch(spikes), tipN(spikes), notchN(spikes);
        std::vector<Color> tipC(spikes);
        for (int k = 0; k < spikes; ++k) {
            float a = rot + kTwoPi * k / spikes + rng.Range(-0.18f, 0.18f);
            float an = rot + kTwoPi * (k + 0.5f) / spikes;
            float rr = r * rng.Range(0.82f, 1.12f);
            Vector3 d{std::cos(a), 0, std::sin(a)}, dn{std::cos(an), 0, std::sin(an)};
            tips[k] = {c.x + d.x * rr, c.y - droop * rng.Range(0.7f, 1.2f), c.z + d.z * rr};
            notch[k] = {c.x + dn.x * r * 0.52f, c.y + th * 0.22f, c.z + dn.z * r * 0.52f};
            tipN[k] = Vector3Normalize({d.x, 0.75f, d.z});
            notchN[k] = Vector3Normalize({dn.x * 0.6f, 1.0f, dn.z * 0.6f});
            tipC[k] = ColorScale(tip, rng.Range(0.85f, 1.12f));
        }
        Vector3 up{0, 1, 0};
        for (int k = 0; k < spikes; ++k) {
            int k1 = (k + 1) % spikes;
            int km = (k + spikes - 1) % spikes;
            TriN(apex, notch[km], tips[k], up, notchN[km], tipN[k], inner, inner, tipC[k]);
            TriN(apex, tips[k], notch[k], up, tipN[k], notchN[k], inner, tipC[k], inner);
            Vector3 dn{0, -1, 0};
            TriN(low, tips[k1], tips[k], dn, Vector3Normalize({tipN[k1].x, -0.6f, tipN[k1].z}),
                 Vector3Normalize({tipN[k].x, -0.6f, tipN[k].z}), under, under, ColorScale(under, 1.2f));
        }
    }

    // ---- foliage cards: alpha-tested quads that sample the foliage atlas. Their texture coordinates are offset
    // by +2 so the shader can tell them from solid triangles (whose coordinates stay within 0..1).
    // Atlas regions: kLeafUV = a cluster of broad leaves, kFirUV = a drooping fir branch (stem along +v), then
    // four impostors: whole conifers rendered from the side at start-up (stand-ins for distant trees)
    static constexpr float kLeafU0 = 0.0f, kLeafU1 = 0.25f, kFirU0 = 0.25f, kFirU1 = 0.5f;
    static constexpr float kImpU0 = 0.5f, kImpW = 0.125f;
    // the impostor's frame around a tree of height h standing at the origin: x within +-kImpHalfW * h, y from
    // kImpBottom * h to kImpTop * h
    static constexpr float kImpHalfW = 0.3f, kImpBottom = -0.02f, kImpTop = 1.02f;
    // Quad centred at c spanned by half-axes u and v, lit with normal n. `sway` (0..1) bends the top edge.
    void Card(Vector3 c, Vector3 u, Vector3 v, Vector3 n, float u0, float u1, Color color, float sway = 0.0f) {
        Color top = color;
        top.a = (unsigned char)(255 - (int)(Sat(sway) * 60.0f));
        Vector3 p00 = Vector3Subtract(Vector3Subtract(c, u), v), p10 = Vector3Subtract(Vector3Add(c, u), v);
        Vector3 p11 = Vector3Add(Vector3Add(c, u), v), p01 = Vector3Add(Vector3Subtract(c, u), v);
        const float e = 0.004f;
        Vector2 t00{2.0f + u0 + e, 2.0f + 1.0f - e}, t10{2.0f + u1 - e, 2.0f + 1.0f - e};
        Vector2 t11{2.0f + u1 - e, 2.0f + e}, t01{2.0f + u0 + e, 2.0f + e};
        // front face along n (the renderer draws foliage double sided)
        Vector3 fn = Vector3CrossProduct(Vector3Subtract(p10, p00), Vector3Subtract(p01, p00));
        if (Vector3DotProduct(fn, n) < 0) { std::swap(p10, p01); std::swap(t10, t01); }
        Color ctop = top, cbot = color;
        Vert(p00, n, t00, cbot); Vert(p10, n, t10, cbot); Vert(p11, n, t11, ctop);
        Vert(p00, n, t00, cbot); Vert(p11, n, t11, ctop); Vert(p01, n, t01, ctop);
    }
    // A broadleaf crown: a darker solid core for body and `cards` leaf clusters scattered over its surface,
    // each facing outward (spherical normals give the soft, rounded shading of real canopies).
    void LeafCrown(Vector3 c, Vector3 scale, int cards, Rng& rng, Color color, float coreShade = 0.55f) {
        Blob(c, Vector3Scale(scale, 0.72f), 0.25f, rng, ColorScale(color, coreShade));
        for (int k = 0; k < cards; ++k) {
            float a = rng.Range(0.0f, kTwoPi), y = rng.Range(-0.55f, 0.95f);
            float rr = std::sqrt(std::max(0.0f, 1.0f - y * y));
            Vector3 d{std::cos(a) * rr, y, std::sin(a) * rr};
            Vector3 p{c.x + d.x * scale.x * 0.82f, c.y + d.y * scale.y * 0.82f, c.z + d.z * scale.z * 0.82f};
            Vector3 n = Vector3Normalize(Vector3Add(d, {0, 0.25f, 0}));
            // a random in-plane orientation, tilted partly towards the viewer-independent outward direction
            Vector3 ref = std::fabs(n.y) < 0.9f ? Vector3{0, 1, 0} : Vector3{1, 0, 0};
            Vector3 t1 = Vector3Normalize(Vector3CrossProduct(n, ref)), t2 = Vector3CrossProduct(n, t1);
            float rot = rng.Range(0.0f, kTwoPi), sz = std::max(scale.x, scale.y) * rng.Range(0.42f, 0.62f);
            Vector3 u = Vector3Scale(Vector3Add(Vector3Scale(t1, std::cos(rot)), Vector3Scale(t2, std::sin(rot))), sz);
            Vector3 v = Vector3Scale(Vector3Add(Vector3Scale(t1, -std::sin(rot)), Vector3Scale(t2, std::cos(rot))), sz);
            // lean the card off the surface a little so it reads from the side too
            v = Vector3Add(v, Vector3Scale(n, sz * 0.35f));
            Color cc = ColorScale(color, rng.Range(0.82f, 1.15f));
            Card(p, u, v, n, kLeafU0, kLeafU1, cc, 0.6f);
        }
    }
    // A fir branch reaching out from the trunk at c in direction d (horizontal unit), drooping, `len` long.
    void FirBranch(Vector3 c, Vector3 d, float len, float droop, float tilt, Color color) {
        Vector3 side{-d.z, 0, d.x};
        Vector3 up{0, 1, 0};
        // the card's stem runs along v (from base to tip); u spans its width, tilted so it is never edge-on
        Vector3 tip = Vector3Add(Vector3Add(c, Vector3Scale(d, len)), {0, -droop, 0});
        Vector3 mid = Vector3Scale(Vector3Add(c, tip), 0.5f);
        Vector3 v = Vector3Scale(Vector3Subtract(tip, c), 0.5f);
        Vector3 w = Vector3Normalize(Vector3Add(Vector3Scale(side, std::cos(tilt)), Vector3Scale(up, std::sin(tilt))));
        Vector3 u = Vector3Scale(w, len * 0.36f);
        Vector3 n = Vector3Normalize(Vector3Add(Vector3Scale(d, 0.6f), {0, 0.8f, 0}));
        Card(mid, u, v, n, kFirU0, kFirU1, color, 0.5f);
    }

    // Low poly jittered rock / blob (subdivided octahedron, flat shaded).
    void Blob(Vector3 c, Vector3 scale, float jitter, Rng& rng, Color color) {
        static const Vector3 oct[6] = {{1, 0, 0}, {-1, 0, 0}, {0, 1, 0}, {0, -1, 0}, {0, 0, 1}, {0, 0, -1}};
        static const int faces[8][3] = {{0, 2, 4}, {4, 2, 1}, {1, 2, 5}, {5, 2, 0}, {0, 4, 3}, {4, 1, 3}, {1, 5, 3}, {5, 0, 3}};
        // one subdivision -> 18 unique points; jitter radially per direction (deterministic per point).
        auto J = [&](Vector3 d) {
            d = Vector3Normalize(d);
            uint32_t h = Hash32((uint32_t)(d.x * 977 + 1000) * 73856093u ^ (uint32_t)(d.y * 977 + 1000) * 19349663u ^
                                (uint32_t)(d.z * 977 + 1000) * 83492791u ^ rng.s);
            float k = 1.0f + jitter * (((h & 1023) / 1023.0f) * 2 - 1);
            return Vector3{c.x + d.x * scale.x * k, c.y + d.y * scale.y * k, c.z + d.z * scale.z * k};
        };
        for (auto& f : faces) {
            Vector3 a = oct[f[0]], b = oct[f[1]], d = oct[f[2]];
            Vector3 ab = Vector3Add(a, b), bd = Vector3Add(b, d), da = Vector3Add(d, a);
            Vector3 P[6] = {J(a), J(b), J(d), J(ab), J(bd), J(da)};
            Color c2 = ColorScale(color, 0.9f + 0.2f * rng.F());
            TriOut(P[0], P[3], P[5], c, c2);
            TriOut(P[3], P[1], P[4], c, c2);
            TriOut(P[5], P[4], P[2], c, c2);
            TriOut(P[3], P[4], P[5], c, c2);
        }
        rng.Next();
    }

    // Upload as a non-indexed raylib mesh.
    Mesh Build() const {
        Mesh m{};
        if (pos.empty()) return m;
        int n = (int)pos.size();
        m.vertexCount = n;
        m.triangleCount = n / 3;
        m.vertices = (float*)MemAlloc(sizeof(float) * 3 * n);
        m.normals = (float*)MemAlloc(sizeof(float) * 3 * n);
        m.texcoords = (float*)MemAlloc(sizeof(float) * 2 * n);
        m.colors = (unsigned char*)MemAlloc(4 * n);
        for (int i = 0; i < n; ++i) {
            m.vertices[i * 3 + 0] = pos[i].x; m.vertices[i * 3 + 1] = pos[i].y; m.vertices[i * 3 + 2] = pos[i].z;
            m.normals[i * 3 + 0] = nrm[i].x; m.normals[i * 3 + 1] = nrm[i].y; m.normals[i * 3 + 2] = nrm[i].z;
            m.texcoords[i * 2 + 0] = uv[i].x; m.texcoords[i * 2 + 1] = uv[i].y;
            m.colors[i * 4 + 0] = col[i].r; m.colors[i * 4 + 1] = col[i].g; m.colors[i * 4 + 2] = col[i].b; m.colors[i * 4 + 3] = col[i].a;
        }
        UploadMesh(&m, false);
        return m;
    }
};

}  // namespace rally
