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
