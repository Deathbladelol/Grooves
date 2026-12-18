#!/usr/bin/env python3
"""Render a detailed top-down map sheet of a Dustline Rally stage.

The input is the plan the game writes with `dustline --mapdump DIR` (heights, water, ground colours, roads, buildings,
trees and rocks of the generated world), so the sheet shows exactly the map that is driven in the game:

    ./build/dustline --mapdump /tmp/maps
    python3 tools/mapsheet.py /tmp/maps/1 kallio.png

The map is drawn with +x to the right and +z down, as the in-game minimap draws it.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "..", "assets", "font.ttf")

PX_PER_M = 1.5           # map scale
PANEL_W = 980            # the information panel on the right


def font(size):
    try:
        return ImageFont.truetype(FONT, size)
    except OSError:
        return ImageFont.load_default()


def load(d):
    m = json.load(open(os.path.join(d, "map.json")))
    res = m["res"]
    rd = lambda n, dt=np.float32: np.fromfile(os.path.join(d, n), dtype=dt)
    m["H"] = rd("heights.f32").reshape(res, res)
    m["W"] = rd("water.f32").reshape(res, res)
    m["G"] = rd("ground.rgba", np.uint8).reshape(res, res, 4)[:, :, :3].astype(np.float32)
    m["R"] = rd("roaddist.f32").reshape(res, res)
    return m


def upsample(a, n):
    """Bicubic resample of a res x res grid (index [z][x]) to n x n pixels."""
    if a.ndim == 2:
        return np.asarray(Image.fromarray(a.astype(np.float32), "F").resize((n, n), Image.BICUBIC))
    return np.stack([upsample(a[:, :, c], n) for c in range(a.shape[2])], axis=2)


def box_blur(a, r, passes):
    """Repeated box blur of a 2D grid (approximately Gaussian), edges clamped."""
    for _ in range(passes):
        for ax in (0, 1):
            p = np.pad(a, [(r, r) if k == ax else (0, 0) for k in (0, 1)], mode="edge")
            c = np.cumsum(p, axis=ax, dtype=np.float64)
            c = np.concatenate([np.zeros_like(np.take(c, [0], axis=ax)), c], axis=ax)
            n = a.shape[ax]
            a = ((np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis=ax) - np.take(c, range(0, n), axis=ax)) / (2 * r + 1)).astype(np.float32)
    return a


def value_noise(n, cells, seed):
    rng = np.random.default_rng(seed)
    g = rng.random((cells + 1, cells + 1)).astype(np.float32)
    return upsample(g, n)


def render(m, out):
    half = m["size"] * 0.5
    N = int(m["size"] * PX_PER_M)
    to_px = lambda x, z: ((x + half) * PX_PER_M, (z + half) * PX_PER_M)

    # ------------------------------------------------------------------ terrain: ground colour, hillshade, texture
    H = upsample(m["H"], N)
    G = np.clip(upsample(m["G"], N), 0, 255)
    gz, gx = np.gradient(H, 1.0 / PX_PER_M)
    # light from the north-west, 40 degrees up, slopes exaggerated a little as on a printed relief map
    lx, ly, lz = -0.55, 0.64, -0.55
    nx, ny, nz = -gx * 1.6, np.ones_like(H), -gz * 1.6
    ln = np.sqrt(nx * nx + ny * ny + nz * nz)
    shade = (nx * lx + ny * ly + nz * lz) / ln
    shade = 0.45 + 0.75 * np.clip(shade, 0, 1)
    # ambient occlusion-ish darkening in hollows from a blurred height difference
    blur = upsample(box_blur(m["H"], 5, 3), N)
    cav = np.clip((H - blur) * 0.05, -0.12, 0.08)
    tex = 0.9 + 0.1 * value_noise(N, 400, 1) + 0.06 * (value_noise(N, 90, 2) - 0.5)
    img = G * (shade * (1 + cav) * tex)[:, :, None]

    # ------------------------------------------------------------------ water: depth tint, shore foam, sun glint
    W = upsample(m["W"], N)
    wet = W > -1e8
    depth = np.where(wet, W - H, 0)
    frozen_or_dry = np.zeros_like(wet)
    for L in m["lakes"]:
        if L["kind"] != 0:
            cx, cz = to_px(L["x"], L["z"])
            yy, xx = np.ogrid[:N, :N]
            frozen_or_dry |= ((xx - cx) ** 2 + (yy - cz) ** 2) < (L["r"] * PX_PER_M * 1.3) ** 2
    water = wet & (depth > 0.05) & ~frozen_or_dry
    if m.get("night"):
        shallow, deep = np.array([60, 92, 98]), np.array([14, 30, 44])
    else:
        shallow, deep = np.array([92, 140, 132]), np.array([22, 58, 84])
    t = np.clip(depth / 3.5, 0, 1)[:, :, None]
    wc = shallow * (1 - t) + deep * t
    ripple = 0.94 + 0.06 * value_noise(N, 260, 3)[:, :, None]
    img = np.where(water[:, :, None], wc * ripple, img)
    edge = water & (depth < 0.35)
    img = np.where(edge[:, :, None], img * 0.6 + np.array([210, 216, 206]) * 0.4, img)

    base = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB")

    # ------------------------------------------------------------------ vector layers
    ov = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    dr = ImageDraw.Draw(ov, "RGBA")
    road = tuple(m.get("road", [150, 130, 105]))

    def poly_line(pts, width, color):
        p = [to_px(x, z) for x, z in pts]
        dr.line(p, fill=color, width=max(1, int(width)), joint="curve")
        r = width * 0.5
        for q in (p[0], p[-1]):
            dr.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=color)

    # side roads: a darker verge, then the surface
    surf_col = {0: (176, 160, 136), 1: (88, 88, 92), 2: (150, 120, 90)}
    for sr in m["sideRoads"]:
        w = sr["half"] * 2 * PX_PER_M
        poly_line(sr["pts"], w + 3, (40, 36, 30, 150))
        poly_line(sr["pts"], w, surf_col.get(sr["surface"], road) + (255,))

    # the stage: verge, gravel surface and wheel tracks
    trk = m["track"]
    pts = [(p[0], p[2]) for p in trk] + [(trk[0][0], trk[0][2])]
    rw = m["roadHalf"] * 2 * PX_PER_M
    poly_line(pts, rw + 4, (34, 30, 26, 170))
    poly_line(pts, rw, tuple(road) + (255,))
    poly_line(pts, max(1, rw * 0.35), tuple(int(c * 0.86) for c in road) + (150,))

    # trees: soft shadow to the south-east, canopy, a lit crown on the north-west side
    rng = np.random.default_rng(7)
    la, lb = np.array(m.get("leafA", [60, 90, 50])), np.array(m.get("leafB", [80, 110, 60]))
    snowy = m.get("snowy", 0)
    trees = [o for o in m["obstacles"] if o[4] == 0]
    shadow_layer = Image.new("L", (N, N), 0)
    sd = ImageDraw.Draw(shadow_layer)
    crowns = []
    for o in trees:
        x, y = to_px(o[0], o[1])
        cr = (1.4 + 0.7 * rng.random() + o[3] * 0.06) * PX_PER_M
        crowns.append((x, y, cr, rng.random()))
        off = cr * 0.9
        sd.ellipse([x - cr + off, y - cr + off, x + cr + off, y + cr + off], fill=110)
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(2))
    base = Image.composite(Image.new("RGB", (N, N), (10, 14, 8)), base, shadow_layer)
    for x, y, cr, k in crowns:
        c = la * (1 - k) + lb * k
        c = c * (0.62 + 0.25 * rng.random())
        if snowy:
            c = c * 0.55 + np.array([226, 232, 238]) * 0.45
        dr.ellipse([x - cr, y - cr, x + cr, y + cr], fill=tuple(int(v) for v in c) + (255,))
        hl = c * 1.35 + 10
        r2 = cr * 0.55
        dr.ellipse([x - cr * 0.45 - r2 * 0.5, y - cr * 0.45 - r2 * 0.5, x - cr * 0.45 + r2, y - cr * 0.45 + r2],
                   fill=tuple(int(min(255, v)) for v in hl) + (200,))

    # rocks
    rk = np.array(m.get("rock", [120, 118, 112]))
    for o in m["obstacles"]:
        if o[4] != 1:
            continue
        x, y = to_px(o[0], o[1])
        r = max(1.2, o[2] * PX_PER_M)
        dr.ellipse([x - r + 1, y - r + 1, x + r + 1, y + r + 1], fill=(20, 20, 20, 120))
        c = rk * (0.85 + 0.3 * rng.random())
        dr.ellipse([x - r, y - r, x + r, y + r], fill=tuple(int(min(255, v)) for v in c) + (255,))

    # buildings: a cast shadow by their height, then a roof split along its ridge into a lit and a shaded half
    for b in m["buildings"]:
        x, z, yaw, hw, hd, h = b[:6]
        roof = np.array(b[6:9])
        ca, sa = math.cos(yaw), math.sin(yaw)

        def corner(u, v, dx=0.0, dz=0.0):
            wx = x + u * ca + v * sa + dx
            wz = z - u * sa + v * ca + dz
            return to_px(wx, wz)

        sh = min(h, 30) * 0.45
        quad = [corner(-hw, -hd), corner(hw, -hd), corner(hw, hd), corner(-hw, hd)]
        shq = [corner(-hw, -hd, sh, sh), corner(hw, -hd, sh, sh), corner(hw, hd, sh, sh), corner(-hw, hd, sh, sh)]
        dr.polygon(quad + shq[::-1][:0], fill=None)
        dr.polygon([quad[1], quad[2], shq[2], shq[3], quad[3], quad[0], shq[0], shq[1]], fill=(12, 12, 14, 110))
        dr.polygon(shq, fill=(12, 12, 14, 110))
        left = [corner(-hw, -hd), corner(0, -hd), corner(0, hd), corner(-hw, hd)]
        right = [corner(0, -hd), corner(hw, -hd), corner(hw, hd), corner(0, hd)]
        dr.polygon(left, fill=tuple(int(min(255, v * 1.18 + 8)) for v in roof) + (255,))
        dr.polygon(right, fill=tuple(int(v * 0.78) for v in roof) + (255,))
        dr.line([corner(0, -hd), corner(0, hd)], fill=tuple(int(v * 0.6) for v in roof) + (255,), width=1)

    # bridges: a plank deck with dark rails over the water
    for i in m["bridges"]:
        p0, p1 = trk[max(0, i - 6)], trk[min(len(trk) - 1, i + 6)]
        dx, dz = p1[0] - p0[0], p1[2] - p0[2]
        L = math.hypot(dx, dz) or 1
        nx, nz = -dz / L * (m["roadHalf"] + 1.2), dx / L * (m["roadHalf"] + 1.2)
        q = [to_px(p0[0] + nx, p0[2] + nz), to_px(p1[0] + nx, p1[2] + nz), to_px(p1[0] - nx, p1[2] - nz), to_px(p0[0] - nx, p0[2] - nz)]
        dr.polygon(q, fill=(140, 116, 86, 255), outline=(40, 30, 24, 255))
        dr.line([q[0], q[1]], fill=(30, 26, 22, 255), width=2)
        dr.line([q[2], q[3]], fill=(30, 26, 22, 255), width=2)

    base = Image.alpha_composite(base.convert("RGBA"), ov)

    # ------------------------------------------------------------------ the route overlay, km markers, start and finish
    top = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    td = ImageDraw.Draw(top, "RGBA")
    tun0, tunL = m["tunnel"]
    route = [to_px(p[0], p[2]) for p in trk] + [to_px(trk[0][0], trk[0][2])]
    for i in range(len(route) - 1):
        in_tunnel = tun0 >= 0 and tun0 <= i < tun0 + tunL
        if in_tunnel and (i // 4) % 2:
            continue
        td.line([route[i], route[i + 1]], fill=(255, 92, 40, 210), width=3)
    ds = m["length"] / len(trk)
    f_small, f_lab, f_big = font(15), font(19), font(26)
    # direction chevrons every 150 m
    for k in range(1, int(m["length"] / 150)):
        i = int(k * 150 / ds)
        if i + 2 >= len(trk):
            break
        (x0, y0), (x1, y1) = route[i - 1], route[i + 2]
        a = math.atan2(y1 - y0, x1 - x0)
        cx, cy = route[i]
        s = 7
        td.polygon([(cx + math.cos(a) * s, cy + math.sin(a) * s), (cx + math.cos(a + 2.5) * s, cy + math.sin(a + 2.5) * s),
                    (cx + math.cos(a - 2.5) * s, cy + math.sin(a - 2.5) * s)], fill=(255, 255, 255, 235))
    for km in range(1, int(m["length"] / 1000) + 1):
        i = int(km * 1000 / ds)
        if i >= len(trk):
            break
        x, y = route[i]
        td.ellipse([x - 13, y - 13, x + 13, y + 13], fill=(250, 250, 246, 255), outline=(30, 30, 30, 255), width=2)
        td.text((x, y), str(km), font=f_lab, fill=(20, 20, 20, 255), anchor="mm")
    # numbered pace-note corners (severity 1 hairpin .. 6 flat)
    for n in m["notes"]:
        i = int(n[0] / ds)
        if i >= len(trk) or n[3] > 3:
            continue
        x, y = route[i]
        col = {1: (200, 30, 30), 2: (230, 110, 20), 3: (230, 180, 30)}[max(1, n[3])]
        td.rectangle([x - 9, y - 9, x + 9, y + 9], fill=col + (235,), outline=(255, 255, 255, 255))
        td.text((x, y), str(n[3]), font=f_small, fill=(255, 255, 255, 255), anchor="mm")
    sx, sy = route[0]
    for k in range(4):
        for j in range(2):
            c = (20, 20, 20, 255) if (k + j) % 2 else (250, 250, 250, 255)
            td.rectangle([sx - 12 + k * 6, sy - 6 + j * 6, sx - 6 + k * 6, sy + j * 6], fill=c)
    td.text((sx + 16, sy - 22), "START / FINISH", font=f_lab, fill=(255, 255, 255, 255), stroke_width=3, stroke_fill=(0, 0, 0, 255))

    # labels: villages, lakes, rivers and named places
    def label(x, z, text, f, fill=(255, 255, 255, 255), dot=False, italic_blue=False):
        px, py = to_px(x, z)
        if dot:
            td.ellipse([px - 4, py - 4, px + 4, py + 4], fill=(250, 250, 250, 255), outline=(0, 0, 0, 255))
            px += 8
        stroke = (10, 30, 60, 255) if italic_blue else (0, 0, 0, 230)
        td.text((px, py), text, font=f, fill=fill, anchor="lm" if dot else "mm", stroke_width=3, stroke_fill=stroke)

    for v in m["villages"]:
        label(v["x"], v["z"] - 40, v["name"].upper(), f_big)
    for L in m["lakes"]:
        label(L["x"], L["z"], L["name"], f_lab, (190, 225, 255, 255), italic_blue=True)
    for r in m["rivers"]:
        p = r["pts"][len(r["pts"]) // 3]
        label(p[0] + 18, p[1], r["name"], f_small, (190, 225, 255, 255), italic_blue=True)
    for sr in m["sideRoads"]:
        if sr["name"]:
            p = sr["pts"][len(sr["pts"]) // 2]
            label(p[0], p[1] - 9, sr["name"], f_small, (255, 240, 200, 255))
    for p in m["places"]:
        if p["label"]:
            label(p["x"], p["z"] + 14, p["label"], f_small, (255, 255, 255, 255), dot=True)

    base = Image.alpha_composite(base, top)

    # ------------------------------------------------------------------ frame, grid ticks, panel
    sheet = Image.new("RGB", (N + PANEL_W + 60, N + 60), (24, 26, 30))
    sheet.paste(base.convert("RGB"), (30, 30))
    sd = ImageDraw.Draw(sheet)
    sd.rectangle([28, 28, 31 + N, 31 + N], outline=(230, 230, 230), width=2)
    for k in range(0, int(m["size"]) + 1, 200):
        p = 30 + k * PX_PER_M
        sd.line([p, 22, p, 30], fill=(200, 200, 200), width=2)
        sd.line([22, p, 30, p], fill=(200, 200, 200), width=2)
    # scale bar and north arrow
    bx, by = 60, N - 10
    for k in range(4):
        sd.rectangle([bx + k * 75, by, bx + (k + 1) * 75, by + 10], fill=(250, 250, 250) if k % 2 == 0 else (30, 30, 30), outline=(250, 250, 250))
    sd.text((bx, by - 22), "0", font=f_small, fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
    sd.text((bx + 300, by - 22), "200 m", font=f_small, fill=(255, 255, 255), anchor="ma", stroke_width=2, stroke_fill=(0, 0, 0))
    ax, ay = N - 20, 80
    sd.polygon([(ax, ay - 34), (ax - 14, ay + 10), (ax, ay), (ax + 14, ay + 10)], fill=(250, 250, 250), outline=(0, 0, 0))
    sd.text((ax, ay - 52), "N", font=f_big, fill=(255, 255, 255), anchor="mm", stroke_width=2, stroke_fill=(0, 0, 0))

    px0 = N + 90
    y = 40
    sd.text((px0, y), m["name"].upper(), font=font(64), fill=(255, 255, 255))
    y += 84
    sd.text((px0, y), f"{m['region']}  ·  Rally stage", font=font(28), fill=(255, 170, 70))
    y += 56
    words, line = m["blurb"].split(), ""
    fb = font(22)
    for wd in words:
        if sd.textlength(line + " " + wd, font=fb) > PANEL_W - 110:
            sd.text((px0, y), line.strip(), font=fb, fill=(214, 216, 220))
            y += 32
            line = ""
        line += " " + wd
    sd.text((px0, y), line.strip(), font=fb, fill=(214, 216, 220))
    y += 60

    heights = [p[1] for p in trk]
    climb = sum(max(0.0, heights[i + 1] - heights[i]) for i in range(len(heights) - 1))
    hairpins = sum(1 for n in m["notes"] if n[3] <= 2)
    stats = [("Length", f"{m['length'] / 1000:.2f} km"), ("Climb", f"{climb:.0f} m"),
             ("Highest", f"{max(heights):.0f} m"), ("Lowest", f"{min(heights):.0f} m"),
             ("Tight corners", str(hairpins)), ("Bridges", str(len(m["bridges"]))),
             ("Side roads", str(len(m["sideRoads"]))), ("Buildings", str(len(m["buildings"]))),
             ("Trees", f"{len(trees):,}"), ("Surface", "Gravel")]
    fs, fv = font(22), font(30)
    for k, (a, b) in enumerate(stats):
        cx = px0 + (k % 2) * 430
        cy = y + (k // 2) * 74
        sd.rectangle([cx, cy, cx + 400, cy + 62], fill=(36, 39, 45))
        sd.text((cx + 16, cy + 8), a.upper(), font=fs, fill=(150, 156, 166))
        sd.text((cx + 384, cy + 26), b, font=fv, fill=(255, 255, 255), anchor="ra")
    y += 5 * 74 + 30

    # elevation profile with the km marks and the bridges
    sd.text((px0, y), "ELEVATION PROFILE", font=fs, fill=(150, 156, 166))
    y += 36
    gw, gh = PANEL_W - 110, 220
    lo, hi = min(heights) - 5, max(heights) + 5
    sd.rectangle([px0, y, px0 + gw, y + gh], fill=(30, 33, 38))
    poly = [(px0, y + gh)]
    for i in range(0, len(heights), 2):
        poly.append((px0 + gw * i / len(heights), y + gh - gh * (heights[i] - lo) / (hi - lo)))
    poly.append((px0 + gw, y + gh))
    sd.polygon(poly, fill=(196, 120, 60))
    sd.line(poly[1:-1], fill=(255, 190, 120), width=3)
    for km in range(1, int(m["length"] / 1000) + 1):
        gx_ = px0 + gw * km * 1000 / m["length"]
        sd.line([gx_, y, gx_, y + gh], fill=(80, 84, 92), width=1)
        sd.text((gx_, y + gh + 6), f"{km} km", font=f_small, fill=(170, 176, 186), anchor="ma")
    for i in m["bridges"]:
        gx_ = px0 + gw * i / len(heights)
        sd.text((gx_, y + 12), "≡", font=f_lab, fill=(150, 200, 255), anchor="mm")
    sd.text((px0 + gw - 6, y + 6), f"{hi:.0f} m", font=f_small, fill=(170, 176, 186), anchor="ra")
    sd.text((px0 + gw - 6, y + gh - 22), f"{lo:.0f} m", font=f_small, fill=(170, 176, 186), anchor="ra")
    y += gh + 60

    # legend
    sd.text((px0, y), "LEGEND", font=fs, fill=(150, 156, 166))
    y += 40
    items = [("line", (255, 92, 40), "Stage route, with direction arrows"), ("road", (176, 160, 136), "Side road (free roam)"),
             ("km", None, "Kilometre marker"), ("note", (200, 30, 30), "Hairpin / tight corner (pace-note grade)"),
             ("bld", (140, 50, 40), "Building, shaded by its roof"), ("tree", tuple(m.get("leafA", [60, 90, 50])), "Tree canopy"),
             ("water", (40, 90, 110), "Water"), ("dot", (250, 250, 250), "Landmark")]
    for k, (kind, c, text) in enumerate(items):
        cx = px0 + (k % 2) * 430
        cy = y + (k // 2) * 46
        if kind == "line":
            sd.line([cx, cy + 14, cx + 40, cy + 14], fill=c, width=4)
        elif kind == "road":
            sd.line([cx, cy + 14, cx + 40, cy + 14], fill=c, width=8)
        elif kind == "km":
            sd.ellipse([cx + 8, cy, cx + 34, cy + 26], fill=(250, 250, 246), outline=(30, 30, 30), width=2)
            sd.text((cx + 21, cy + 13), "1", font=f_small, fill=(20, 20, 20), anchor="mm")
        elif kind == "note":
            sd.rectangle([cx + 10, cy + 3, cx + 30, cy + 23], fill=c, outline=(255, 255, 255))
        elif kind == "bld":
            sd.rectangle([cx + 6, cy + 2, cx + 20, cy + 24], fill=(190, 80, 64))
            sd.rectangle([cx + 20, cy + 2, cx + 34, cy + 24], fill=(110, 40, 32))
        elif kind == "tree":
            sd.ellipse([cx + 8, cy, cx + 34, cy + 26], fill=c)
        elif kind == "water":
            sd.rectangle([cx + 4, cy + 2, cx + 38, cy + 24], fill=c)
        elif kind == "dot":
            sd.ellipse([cx + 15, cy + 7, cx + 27, cy + 19], fill=c, outline=(0, 0, 0))
        sd.text((cx + 54, cy + 2), text, font=f_small, fill=(214, 216, 220))
    y += 4 * 46 + 30
    sd.text((px0, N + 20), "Dustline Rally  ·  map sheet rendered from the game's own world data", font=f_small, fill=(110, 116, 126))
    sheet.save(out)
    return sheet


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    render(load(sys.argv[1]), sys.argv[2])
    print("wrote", sys.argv[2])
