// Dustline Rally - car model construction.
#include "carmodel.hpp"
#include "mesh_builder.hpp"

namespace rally {

const std::vector<Livery>& Liveries() {
    static const std::vector<Livery> l = {
        {"Nordic Blue", Rgb(22, 64, 160), Rgb(250, 196, 20), Rgb(240, 240, 240), Rgb(214, 170, 60)},
        {"Classic White", Rgb(236, 236, 232), Rgb(200, 24, 36), Rgb(20, 40, 110), Rgb(220, 220, 225)},
        {"Lime Hornet", Rgb(110, 190, 40), Rgb(20, 20, 24), Rgb(250, 250, 250), Rgb(40, 40, 44)},
        {"Sunset Orange", Rgb(236, 110, 20), Rgb(24, 24, 30), Rgb(250, 230, 200), Rgb(200, 200, 205)},
        {"Midnight", Rgb(24, 26, 34), Rgb(0, 190, 210), Rgb(230, 40, 120), Rgb(0, 190, 210)},
    };
    return l;
}

void CarModel::Build(const Livery& L) {
    Unload();
    MeshBuilder b, d, g, lm, tl, w;
    const float wz[2] = {1.30f, -1.25f};

    // --- painted body
    b.Taper(-0.40f, 0.12f, 0.86f, -1.95f, 1.95f, 0.88f, -2.0f, 2.03f, 0, L.body);
    {   // sloped bonnet
        Vector3 c[8] = {{-0.86f, 0.12f, 0.70f}, {0.86f, 0.12f, 0.70f}, {0.86f, 0.12f, 2.03f}, {-0.86f, 0.12f, 2.03f},
                        {-0.80f, 0.31f, 0.72f}, {0.80f, 0.31f, 0.72f}, {0.80f, 0.19f, 1.94f}, {-0.80f, 0.19f, 1.94f}};
        b.Hexa(c, L.body);
    }
    {   // rear deck
        Vector3 c[8] = {{-0.86f, 0.12f, -2.0f}, {0.86f, 0.12f, -2.0f}, {0.86f, 0.12f, -1.25f}, {-0.86f, 0.12f, -1.25f},
                        {-0.80f, 0.28f, -1.96f}, {0.80f, 0.28f, -1.96f}, {0.80f, 0.33f, -1.28f}, {-0.80f, 0.33f, -1.28f}};
        b.Hexa(c, L.body);
    }
    b.Taper(0.80f, 0.87f, 0.67f, -0.98f, 0.17f, 0.62f, -0.9f, 0.1f, 0, L.body);  // roof
    for (int s = -1; s <= 1; s += 2) {
        for (float z : wz) b.Box({s * 0.87f, 0.02f, z}, {0.07f, 0.13f, 0.5f}, L.body);  // flares
        b.Box({s * 0.885f, -0.08f, 0.0f}, {0.006f, 0.05f, 1.92f}, L.accent);              // side stripe
        b.Box({s * 0.886f, -0.12f, -0.2f}, {0.006f, 0.16f, 0.24f}, L.stripe);             // number board
        b.Box({s * 0.887f, -0.12f, -0.2f}, {0.006f, 0.09f, 0.04f}, Rgb(20, 20, 20));
        b.Box({s * 0.95f, 0.36f, 0.66f}, {0.07f, 0.05f, 0.09f}, L.body);                   // mirrors
        b.Box({s * 0.5f, -0.42f, wz[0] - 0.52f + 0.0f}, {0.22f, 0.13f, 0.012f}, L.accent); // mud flaps
        b.Box({s * 0.6f, -0.42f, wz[1] - 0.52f}, {0.22f, 0.13f, 0.012f}, L.accent);
    }
    b.Box({0, 0.875f, -0.4f}, {0.16f, 0.006f, 0.55f}, L.accent);   // roof stripe
    b.Box({0, 0.62f, -1.9f}, {0.8f, 0.025f, 0.2f}, L.accent);      // rear wing
    {   // bonnet stripe following the slope
        Vector3 c[8] = {{-0.18f, 0.315f, 0.74f}, {0.18f, 0.315f, 0.74f}, {0.18f, 0.195f, 1.93f}, {-0.18f, 0.195f, 1.93f},
                        {-0.18f, 0.322f, 0.74f}, {0.18f, 0.322f, 0.74f}, {0.18f, 0.202f, 1.93f}, {-0.18f, 0.202f, 1.93f}};
        b.Hexa(c, L.stripe);
    }

    // --- dark trim
    Color trim = Rgb(26, 26, 30);
    d.Box({0, -0.33f, 2.04f}, {0.86f, 0.09f, 0.05f}, trim);
    d.Box({0, -0.33f, -2.02f}, {0.86f, 0.09f, 0.05f}, trim);
    d.Box({0, -0.02f, 2.035f}, {0.42f, 0.07f, 0.01f}, Rgb(12, 12, 14));
    d.Box({0, -0.41f, 0}, {0.84f, 0.012f, 1.95f}, Rgb(18, 18, 20));
    d.Box({0, 0.26f, 1.99f}, {0.6f, 0.07f, 0.05f}, trim);  // light pod
    for (int s = -1; s <= 1; s += 2) {
        d.Box({s * 0.5f, 0.47f, -1.9f}, {0.03f, 0.15f, 0.05f}, trim);
        d.Box({s * 0.8f, 0.6f, -1.9f}, {0.012f, 0.09f, 0.22f}, trim);
    }
    d.Cylinder({0.5f, -0.34f, -1.9f}, {0.5f, -0.34f, -2.08f}, 0.05f, 0.05f, 8, Rgb(70, 70, 74), false, false);
    // windscreen frame / pillars
    for (int s = -1; s <= 1; s += 2) {
        d.Box({s * 0.74f, 0.55f, 0.47f}, {0.03f, 0.27f, 0.03f}, ColorScale(L.body, 0.6f));
    }

    // --- glass cabin
    g.Taper(0.25f, 0.80f, 0.82f, -1.32f, 0.74f, 0.66f, -0.96f, 0.16f, 0, Rgb(30, 36, 46));

    // --- lamps
    for (int s = -1; s <= 1; s += 2) {
        lm.Box({s * 0.62f, 0.02f, 2.03f}, {0.17f, 0.05f, 0.012f}, Rgb(255, 250, 230));
        tl.Box({s * 0.66f, 0.18f, -2.006f}, {0.15f, 0.05f, 0.01f}, Rgb(200, 20, 20));
    }
    for (float x : {-0.45f, -0.15f, 0.15f, 0.45f})
        lm.Cylinder({x, 0.26f, 2.03f}, {x, 0.26f, 2.06f}, 0.085f, 0.085f, 10, Rgb(255, 236, 170), false, true);

    // --- wheel (rim on +X side)
    Color tyre = Rgb(28, 28, 30);
    w.Cylinder({-0.13f, 0, 0}, {0.13f, 0, 0}, 0.34f, 0.34f, 18, tyre, true, true);
    w.Cylinder({0.131f, 0, 0}, {0.137f, 0, 0}, 0.23f, 0.23f, 16, L.rim, false, true);
    w.Cylinder({0.137f, 0, 0}, {0.15f, 0, 0}, 0.05f, 0.04f, 8, ColorScale(L.rim, 0.7f), false, true);
    for (int k = 0; k < 6; ++k) {
        float a = kTwoPi * k / 6;
        Matrix xf = MatrixMultiply(MatrixRotateX(a), MatrixTranslate(0.14f, 0, 0));
        w.Box({0, 0.12f, 0}, {0.006f, 0.1f, 0.025f}, ColorScale(L.rim, 0.55f), &xf);
    }

    body = b.Build();
    dark = d.Build();
    glass = g.Build();
    lamps = lm.Build();
    tail = tl.Build();
    wheel = w.Build();
    built = true;
}

void CarModel::Unload() {
    if (!built) return;
    UnloadMesh(body);
    UnloadMesh(dark);
    UnloadMesh(glass);
    UnloadMesh(lamps);
    UnloadMesh(tail);
    UnloadMesh(wheel);
    built = false;
}

void CarModel::Draw(Renderer& r, const CarPose& pose, Color tint, float dirt) const {
    if (!built) return;
    Color paintTint = ColorMix(tint, Rgb(150, 130, 110, tint.a), dirt * 0.45f);
    r.Draw(body, MatKind::Paint, pose.xf, paintTint);
    r.Draw(dark, MatKind::Rubber, pose.xf, tint);
    r.Draw(glass, MatKind::Glass, pose.xf, tint);
    r.Draw(lamps, MatKind::Glow, pose.xf, tint);
    Color tailTint = ColorMix(Rgb(120, 120, 120, tint.a), Rgb(255, 255, 255, tint.a), pose.brake);
    r.Draw(tail, MatKind::Glow, pose.xf, tailTint);
    for (int i = 0; i < 4; ++i) {
        bool left = pose.wheelLocal[i].x > 0;
        bool front = pose.wheelLocal[i].z > 0;
        Matrix m = MatrixRotateX(left ? pose.spin[i] : -pose.spin[i]);
        if (!left) m = MatrixMultiply(m, MatrixRotateY(kPi));
        if (front) m = MatrixMultiply(m, MatrixRotateY(-pose.steer));
        m = MatrixMultiply(m, MatrixTranslate(pose.wheelLocal[i].x, pose.wheelLocal[i].y, pose.wheelLocal[i].z));
        m = MatrixMultiply(m, pose.xf);
        r.Draw(wheel, MatKind::Rubber, m, tint);
    }
}

}  // namespace rally
