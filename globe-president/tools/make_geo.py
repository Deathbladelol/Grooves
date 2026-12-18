"""Build the map overlay data for Globe President.

Input: the JSON files written by tools/geo_dump.js (from world-atlas and
us-atlas, which are made from Natural Earth and US Census data).

    python3 tools/make_geo.py /path/to/geo_dump/output

Output (in assets/ and the project root):
    assets/ids.png       country index in red, US state index in green (nearest-neighbour lookup)
    assets/borders.png   country borders in red, US state borders in green (anti-aliased lines)
    countries.json       [name, iso, label lat, label lon, main city, tz]
    states.json          [name, abbr, electoral votes, label lat, label lon, tz, polls-close local hour]
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else "."
IW, IH = 4096, 2048      # id texture
BW, BH = 8192, 4096      # border texture

STATES = {  # name: (abbr, EV 2024-2032 apportionment, main time zone, polls close local hour)
    "Alabama": ("AL", 9, "America/Chicago", 19), "Alaska": ("AK", 3, "America/Anchorage", 20),
    "Arizona": ("AZ", 11, "America/Phoenix", 19), "Arkansas": ("AR", 6, "America/Chicago", 19.5),
    "California": ("CA", 54, "America/Los_Angeles", 20), "Colorado": ("CO", 10, "America/Denver", 19),
    "Connecticut": ("CT", 7, "America/New_York", 20), "Delaware": ("DE", 3, "America/New_York", 20),
    "District of Columbia": ("DC", 3, "America/New_York", 20), "Florida": ("FL", 30, "America/New_York", 19),
    "Georgia": ("GA", 16, "America/New_York", 19), "Hawaii": ("HI", 4, "Pacific/Honolulu", 19),
    "Idaho": ("ID", 4, "America/Boise", 20), "Illinois": ("IL", 19, "America/Chicago", 19),
    "Indiana": ("IN", 11, "America/Indiana/Indianapolis", 18), "Iowa": ("IA", 6, "America/Chicago", 20),
    "Kansas": ("KS", 6, "America/Chicago", 19), "Kentucky": ("KY", 8, "America/New_York", 18),
    "Louisiana": ("LA", 8, "America/Chicago", 20), "Maine": ("ME", 4, "America/New_York", 20),
    "Maryland": ("MD", 10, "America/New_York", 20), "Massachusetts": ("MA", 11, "America/New_York", 20),
    "Michigan": ("MI", 15, "America/Detroit", 20), "Minnesota": ("MN", 10, "America/Chicago", 20),
    "Mississippi": ("MS", 6, "America/Chicago", 19), "Missouri": ("MO", 10, "America/Chicago", 19),
    "Montana": ("MT", 4, "America/Denver", 20), "Nebraska": ("NE", 5, "America/Chicago", 20),
    "Nevada": ("NV", 6, "America/Los_Angeles", 19), "New Hampshire": ("NH", 4, "America/New_York", 20),
    "New Jersey": ("NJ", 14, "America/New_York", 20), "New Mexico": ("NM", 5, "America/Denver", 19),
    "New York": ("NY", 28, "America/New_York", 21), "North Carolina": ("NC", 16, "America/New_York", 19.5),
    "North Dakota": ("ND", 3, "America/Chicago", 20), "Ohio": ("OH", 17, "America/New_York", 19.5),
    "Oklahoma": ("OK", 7, "America/Chicago", 19), "Oregon": ("OR", 8, "America/Los_Angeles", 20),
    "Pennsylvania": ("PA", 19, "America/New_York", 20), "Rhode Island": ("RI", 4, "America/New_York", 20),
    "South Carolina": ("SC", 9, "America/New_York", 19), "South Dakota": ("SD", 3, "America/Chicago", 20),
    "Tennessee": ("TN", 11, "America/Chicago", 19), "Texas": ("TX", 40, "America/Chicago", 19),
    "Utah": ("UT", 6, "America/Denver", 20), "Vermont": ("VT", 3, "America/New_York", 19),
    "Virginia": ("VA", 13, "America/New_York", 19), "Washington": ("WA", 12, "America/Los_Angeles", 20),
    "West Virginia": ("WV", 4, "America/New_York", 19.5), "Wisconsin": ("WI", 10, "America/Chicago", 20),
    "Wyoming": ("WY", 3, "America/Denver", 19),
}


def load(name):
    with open(os.path.join(SRC, name)) as f:
        return json.load(f)


def polygons(geom):
    if geom["type"] == "Polygon":
        return [geom["coordinates"]]
    if geom["type"] == "MultiPolygon":
        return geom["coordinates"]
    return []


def unwrap(ring):
    out = [list(ring[0])]
    for lon, lat in ring[1:]:
        prev = out[-1][0]
        while lon - prev > 180:
            lon -= 360
        while lon - prev < -180:
            lon += 360
        out.append([lon, lat])
    span = max(p[0] for p in out) - min(p[0] for p in out)
    if span > 350:  # ring goes around a pole (Antarctica): close it through the pole
        pole = -90 if sum(p[1] for p in out) < 0 else 90
        out += [[out[-1][0], pole], [out[0][0], pole]]
    return out


def ring_area(r):
    a = 0
    for i in range(len(r)):
        x1, y1 = r[i]
        x2, y2 = r[(i + 1) % len(r)]
        a += x1 * y2 - x2 * y1
    return abs(a) / 2


def centroid(r):
    a = cx = cy = 0
    for i in range(len(r)):
        x1, y1 = r[i]
        x2, y2 = r[(i + 1) % len(r)]
        c = x1 * y2 - x2 * y1
        a += c
        cx += (x1 + x2) * c
        cy += (y1 + y2) * c
    if abs(a) < 1e-9:
        return r[0]
    return [cx / (3 * a), cy / (3 * a)]


def draw_fill(draw, ring, value, W, H):
    pts = [((lon + 180) / 360 * W, (90 - lat) / 180 * H) for lon, lat in ring]
    for off in (-W, 0, W):
        draw.polygon([(x + off, y) for x, y in pts], fill=value)


def draw_lines(draw, lines, W, H, width):
    for line in lines:
        for (lo1, la1), (lo2, la2) in zip(line, line[1:]):
            if abs(lo2 - lo1) > 180:
                continue
            draw.line([((lo1 + 180) / 360 * W, (90 - la1) / 180 * H), ((lo2 + 180) / 360 * W, (90 - la2) / 180 * H)],
                      fill=255, width=width)


def main():
    countries = load("countries.json")
    states = [s for s in load("states.json") if s["name"] in STATES]
    assert len(countries) < 255 and len(states) == 51, (len(countries), len(states))

    # ---------- id texture
    rid = Image.new("L", (IW, IH), 0)
    d = ImageDraw.Draw(rid)
    shapes = []
    for i, c in enumerate(countries, start=1):
        for poly in polygons(c["geom"]):
            ring = unwrap(poly[0])
            shapes.append((ring_area(ring), i, ring))
    for _, i, ring in sorted(shapes, key=lambda s: -s[0]):
        draw_fill(d, ring, i, IW, IH)
    gid = Image.new("L", (IW, IH), 0)
    d = ImageDraw.Draw(gid)
    for i, s in enumerate(states, start=1):
        for poly in polygons(s["geom"]):
            draw_fill(d, unwrap(poly[0]), i, IW, IH)
    # Antarctica's ring wraps the pole and does not rasterize reliably: take it from the land mask
    from global_land_mask import globe
    lon = (np.arange(IW) + 0.5) / IW * 360 - 180
    lat = 90 - (np.arange(IH) + 0.5) / IH * 180
    LON, LAT = np.meshgrid(lon, lat)
    south = LAT < -60
    land = np.zeros((IH, IW), bool)
    land[south] = globe.is_land(LAT[south], LON[south])
    ant = next(i for i, c in enumerate(countries, start=1) if c["name"] == "Antarctica")
    r = np.array(rid)
    r[south] = np.where(land[south] | (LAT[south] < -65.5), ant, 0)  # the land mask has no Antarctica
    rid = Image.fromarray(r)
    Image.merge("RGB", (rid, gid, Image.new("L", (IW, IH), 0))).save(os.path.join(ROOT, "assets", "ids.png"), optimize=True)

    # ---------- border texture
    rb = Image.new("L", (BW, BH), 0)
    draw_lines(ImageDraw.Draw(rb), load("country_mesh.json"), BW, BH, 3)
    gb = Image.new("L", (BW, BH), 0)
    draw_lines(ImageDraw.Draw(gb), load("state_mesh.json"), BW, BH, 2)
    rb = rb.filter(ImageFilter.GaussianBlur(0.8))
    gb = gb.filter(ImageFilter.GaussianBlur(0.7))
    Image.merge("RGB", (rb, gb, Image.new("L", (BW, BH), 0))).save(os.path.join(ROOT, "assets", "borders.png"), optimize=True)

    # ---------- country table
    ids = np.array(rid)
    cities = json.load(open(os.path.join(ROOT, "cities.json")))

    def country_at(lat, lon):
        x = int((lon + 180) / 360 * IW) % IW
        y = min(IH - 1, max(0, int((90 - lat) / 180 * IH)))
        for r in range(0, 12):
            win = ids[max(0, y - r):y + r + 1, [(x + k) % IW for k in range(-r, r + 1)]]
            vals = win[win > 0]
            if vals.size:
                return int(np.bincount(vals).argmax())
        return 0

    best = {}
    for name, _cc, lat, lon, tz, pop in cities:
        ci = country_at(lat, lon)
        if ci and (ci not in best or pop > best[ci][2]):
            best[ci] = (name, tz, pop)

    def nearest_tz(lat, lon):
        def dist(c):
            a, b = math.radians(lat), math.radians(c[2])
            return math.acos(max(-1, min(1, math.sin(a) * math.sin(b) + math.cos(a) * math.cos(b) * math.cos(math.radians(lon - c[3])))))
        c = min(cities, key=dist)
        return c[0], c[4], dist(c) * 6371

    out = []
    for i, c in enumerate(countries, start=1):
        big = max((unwrap(p[0]) for p in polygons(c["geom"])), key=ring_area)
        lon, lat = centroid(big)
        lon = (lon + 540) % 360 - 180
        if i in best:
            city, tz = best[i][0], best[i][1]
        else:
            city, tz, km = nearest_tz(lat, lon)
            if km > 1500:
                off = round(lon / 15)
                tz = "UTC" if off == 0 else "Etc/GMT" + ("-" if off > 0 else "+") + str(abs(off))
                city = ""
            else:
                city = ""
        out.append([c["name"], str(c.get("id") or ""), round(lat, 2), round(lon, 2), city, tz])
    with open(os.path.join(ROOT, "countries.json"), "w") as f:
        f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in out) + "\n]\n")

    sout = []
    for s in states:
        ab, ev, tz, close = STATES[s["name"]]
        big = max((unwrap(p[0]) for p in polygons(s["geom"])), key=ring_area)
        lon, lat = centroid(big)
        sout.append([s["name"], ab, ev, round(lat, 2), round((lon + 540) % 360 - 180, 2), tz, close])
    assert sum(r[2] for r in sout) == 538, sum(r[2] for r in sout)
    with open(os.path.join(ROOT, "states.json"), "w") as f:
        f.write("[\n" + ",\n".join(json.dumps(r) for r in sout) + "\n]\n")
    print("countries", len(out), "states", len(sout))


if __name__ == "__main__":
    main()
