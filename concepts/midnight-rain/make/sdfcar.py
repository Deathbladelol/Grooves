"""The shape of the car, as distance functions. x sideways, u from the nose back, z up, in metres."""
import numpy as np
from scipy.interpolate import PchipInterpolator as P
from skimage.measure import marching_cubes
F = np.float32
def curve(*p): a = np.array(p, float).reshape(-1, 2); f = P(a[:, 0], a[:, 1], extrapolate=False); lo, hi = a[0], a[-1]; xs = np.linspace(lo[0], hi[0], 4000); ys = f(xs); return lambda v: np.interp(v, xs, ys).astype(F)
def imax(a, b, r): return np.minimum(np.maximum(a, b), -r) + np.hypot(np.maximum(a + r, 0), np.maximum(b + r, 0)) if r else np.maximum(a, b)
def imin(a, b, r): return -imax(-a, -b, r)
def cut(a, b, r=.004): return imax(a, -b, r)
def sm(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rect(a, b, ca, cb, ha, hb, r): p, q = np.abs(a - ca) - ha + r, np.abs(b - cb) - hb + r; return np.minimum(np.maximum(p, q), 0) + np.hypot(np.maximum(p, 0), np.maximum(q, 0)) - r
def poly(px, py, pts, r=0):
    """signed distance to a closed shape, corners rounded by r (shape is drawn at full size)"""
    pts = np.array(pts, float); n = len(pts)
    if r:  # shrink the convex shape by r, then grow it back
        c = pts.mean(0); L = []
        area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n)); s = 1 if area > 0 else -1
        for i in range(n): a, b = pts[i], pts[(i + 1) % n]; d = (b - a) / np.linalg.norm(b - a); nn = np.array([-d[1], d[0]]) * s; L.append((a + nn * r, d))
        q = []
        for i in range(n): (a, d), (b, e) = L[i - 1], L[i]; t = np.linalg.solve(np.array([d, -e]).T, b - a); q.append(a + d * t[0])
        pts = np.array(q)
    d = np.full(px.shape, 1e9, F); ins = np.zeros(px.shape, bool)
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]; ex, ey = b - a; wx, wy = px - a[0], py - a[1]; t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1); d = np.minimum(d, np.hypot(wx - ex * t, wy - ey * t))
        c = ((a[1] <= py) != (b[1] <= py)) & (px < (b[0] - a[0]) * (py - a[1]) / ((b[1] - a[1]) or 1e-9) + a[0]); ins ^= c
    return (np.where(ins, -d, d) - r).astype(F)

WF, WR, WZ, RA = .80, 3.25, .332, .336   # wheels, and the arch around them
_top = curve(-.1, .640, 0, .652, .06, .672, .16, .698, .5, .764, .9, .832, 1.30, .884, 1.7, .905, 2.4, .922, 3.2, .938, 3.75, .950, 4.02, .958, 4.14, .972, 4.3, .978)
_w = curve(-.1, .745, 0, .758, .15, .788, .5, .816, 1, .828, 2, .838, 3, .838, 3.7, .822, 4.1, .795, 4.3, .77)
_s = curve(.10, .090, .20, .062, .30, .034, .46, .012, .655, 0, .660, .0005, .80, .030, .92, .066, 1.0, .10)
_roof = curve(1.0, 1.10, 1.6, 1.246, 1.95, 1.284, 2.35, 1.298, 2.75, 1.287, 3.05, 1.258, 3.4, 1.20, 4, 1.05)
def bow(X): return np.power(np.clip(X, 0, 1.2) / .8, 2.6)
def nose(X, Z): return .035 + .115 * bow(X) + .085 * np.clip((Z - .44) / .24, -.3, 1.4)
def tail(X, Z): return 4.185 - .075 * bow(X) + .05 * np.clip((Z - .60) / .35, -1, 1.2)
def top(X, U):
    b = .020 * sm(.42, .27, X) * sm(.30, .55, U) * sm(1.32, 1.05, U)  # raised middle of the bonnet
    return _top(U) + .016 - .046 * (X / .8) ** 2 + .012 * np.exp(-((X - .70) / .075) ** 2) * sm(.05, .4, U) + b
def side(U, Z): return _w(U) - _s(Z)
def glassside(U, Z): return .752 - .43 * (Z - .90) - .10 * (Z - .90) ** 2 - .050 * sm(2.5, 3.9, U) - .030 * sm(1.9, 1.2, U)
def screen(X, U, Z): a = np.arctan2(.405, .685); return (U - 1.225 - .115 * (X / .7) ** 2) * -np.sin(a) + (Z - .872) * np.cos(a) - .012 * np.sin(np.clip((Z - .87) / .4, 0, 1) * np.pi)
def hatch(X, U, Z): a = np.arctan2(.330, .800); return (U - 3.80 + .075 * (X / .65) ** 2) * np.sin(a) + (Z - .945) * np.cos(a) - .014 * np.sin(np.clip((Z - .94) / .33, 0, 1) * np.pi)
def cabin(X, U, Z, off=0):
    d = imax(screen(X, U, Z), X - glassside(U, Z), .045); d = imax(d, hatch(X, U, Z), .04); d = imax(d, (Z - _roof(U) + .050 * (X / .6) ** 2) * .97, .055); return np.maximum(d, .80 - Z) + off
def rw(U, Z, c): return np.hypot(U - c, Z - WZ)
def flare(X, U, Z, c, w):
    r = rw(U, Z, c); k = np.clip((r - RA) / .085, 0, 1.3); d = imax(r - RA - .085, X - (w - .062 * k ** 1.7), .012); return np.maximum(np.maximum(d, .195 - Z), .70 - X)
def shell(X, U, Z):
    X = np.abs(X); b = imax(Z - top(X, U), X - side(U, Z), .026); b = imax(b, nose(X, Z) - U, .020); b = imax(b, U - tail(X, Z), .018); b = imax(b, .21 - Z, .02)
    b = imin(b, cabin(X, U, Z), .010)
    b = imin(b, flare(X, U, Z, WF, .893), .006); b = imin(b, flare(X, U, Z, WR, .905), .006)
    for c in (WF, WR): b = cut(b, imax(rw(U, Z, c) - RA, .54 - X, .03), .007)
    n = U - nose(X, Z); t = tail(X, Z) - U
    b = cut(b, imax(rect(X, Z, 0, .592, .752, .066, .014), n - .075, .005), .006)       # lights and grille sit in one band
    b = cut(b, imax(rect(X, Z, 0, .725, .748, .082, .016), t - .040, .005), .006)       # and so do the tail lights
    b = cut(b, np.maximum(rect(U, Z, 2.255, .795, .066, .020, .018), np.abs(X - side(U, Z)) - .014), .004)  # door handle
    # inside is empty, so the windows show a cabin
    ins = np.maximum(cabin(X, U, Z) + .028, .62 - Z); b2 = imax(imax(X - side(U, Z) + .075, 1.32 - U, .03), U - 3.72, .03); b2 = np.maximum(np.maximum(b2, Z - .96), .30 - Z); return cut(b, np.minimum(np.where(Z > .90, ins, 1), b2), .01)
def fb(X, Z): return -.040 + .120 * bow(X) - .012 * np.clip((.36 - Z) / .12, -1, 1)
def bumper_f(X, U, Z):
    X = np.abs(X); f = fb(X, Z); b = imax(f - U, X - side(U, Z) - .012, .045); b = imax(imax(b, Z - .500 - .01 * X, .018), .232 - Z, .022); b = np.maximum(b, U - .47)
    b = cut(b, rw(U, Z, WF) - RA + .004, .006); b = cut(b, np.maximum(rect(X, Z, 0, .335, .475, .050, .022), U - f - .16), .010)
    b = cut(b, np.maximum(rect(X, Z, .615, .335, .095, .044, .02), U - f - .06), .008); return cut(b, np.maximum(np.abs(Z - .425) - .006, U - f - .010), .004)
def bumper_r(X, U, Z):
    X = np.abs(X); f = tail(X, .5) + .062 + .008 * np.clip((.42 - Z) / .1, -1, 1); b = imax(U - f, X - side(U, Z) - .012, .045); b = imax(imax(b, Z - .575, .018), .25 + .06 * sm(.62, .50, X) - Z, .022); b = np.maximum(b, 3.62 - U)
    b = cut(b, rw(U, Z, WR) - RA + .004, .006); b = cut(b, np.maximum(rect(X, Z, 0, .452, .205, .072, .012), f - U - .030), .006); return cut(b, np.maximum(np.abs(Z - .372) - .005, f - U - .009), .004)
def lip(X, U, Z): X = np.abs(X); f = fb(X, .24) - .055; b = imax(f - U, X - side(U, .3) - .028, .05); b = np.maximum(imax(b, np.abs(Z - .190) - .009, .006), U - .50); return np.maximum(b, RA + .01 - rw(U, Z, WF))
def skirt(X, U, Z): X = np.abs(X); b = imax(X - side(U, .3) - .030 - .022 * sm(.24, .17, Z), Z - .262, .014); b = imax(b, .150 - Z, .010); b = np.maximum(np.maximum(b, .62 - X), np.maximum(RA + .012 - rw(U, Z, WF), RA + .012 - rw(U, Z, WR))); return np.maximum(b, np.maximum(WF - U, U - WR))
def duck(X, U, Z): X = np.abs(X); h = top(X, U) + .062 * sm(3.90, 4.235, U) ** 1.5; b = imax(Z - h, X - side(U, .9) + .025, .02); b = imax(b, U - tail(X, 1.0) - .035, .010); return np.maximum(np.maximum(b, 3.88 - U), .90 - Z)
def mesh(f, lo, hi, h):
    """surface of f, pulled exactly on to it, with true normals"""
    ax = [np.arange(a - 2 * h, b + 2.5 * h, h, dtype=F) for a, b in zip(lo, hi)]; X, U, Z = np.meshgrid(*ax, indexing='ij', sparse=True); X, U, Z = np.broadcast_arrays(X, U, Z)
    out = np.empty(X.shape, F)
    for i in range(0, X.shape[1], 96): s = np.s_[:, i:i + 96]; out[s] = f(X[s], U[s], Z[s])
    v, t, _, _ = marching_cubes(out, 0, spacing=(h, h, h), allow_degenerate=False); v = v.astype(np.float64) + [a[0] for a in ax]
    def g(v, e=.0012): return np.stack([(f(*(v + d).T) - f(*(v - d).T)) / (2 * e) for d in np.eye(3) * e], 1)
    for _ in range(3): n = g(v); q = f(*v.T); v -= n * np.clip(q / np.maximum((n * n).sum(1), .3), -h * .6, h * .6)[:, None]
    n = g(v, .0015); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-6)[:, None]; return v, t[:, ::-1] if np.einsum('ij,ij->i', np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), n[t[:, 0]]).mean() < 0 else t, n
# ---- the lines drawn on the body
def fields(v):
    X, U, Z = v.T; A = np.abs(X); up = Z > .905; far = np.full(len(v), 9., F)
    # side glass: follows the pillars
    ws = -screen(np.full_like(A, .6), U, Z); ht = -hatch(np.full_like(A, .6), U, Z); rf = _roof(U) - .018 - Z; belt = Z - .932
    g1 = -np.minimum(np.minimum(ws - .058, rf - .050), np.minimum(belt, 2.405 - U)); g2 = -np.minimum(np.minimum(rf - .050, ht - .085), np.minimum(belt, U - 2.475)); g1 = r3(ws - .058, rf - .050, belt, 2.405 - U); g2 = r3(rf - .050, ht - .085, belt, U - 2.475)
    sd = np.minimum(g1, g2); sidey = glassside(U, Z) - A < .03; sd = np.where(sidey & up, sd, 9)
    # windscreen and rear glass: distance to the pillar edges
    ed = glassside(U, Z) - A; onw = np.abs(screen(A, U, Z)) < .035; onh = np.abs(hatch(A, U, Z)) < .035
    w = r3(ed - .052, 1.248 - .02 * (A / .6) ** 2 - Z, Z - .912 - .012 * (A / .6) ** 2, far); h = r3(ed - .062, 1.226 - .02 * (A / .6) ** 2 - Z, Z - .985, far)
    w = np.where(onw & (U < 2.1), w, 9); h = np.where(onh & (U > 2.6), h, 9); gl = np.minimum(np.minimum(sd, w), h)
    # doors: shut line round the window and down the side
    door = np.maximum(np.maximum(1.215 + .10 * np.clip(.62 - Z, 0, 1) ** 1.4 - U, U - 2.440 + .03 * np.clip(.5 - Z, 0, 1)), .285 - Z); dtop = -np.minimum(ws - .022, rf - .012); door = np.where(up, np.maximum(dtop, U - 2.440), np.maximum(door, np.where(Z > .87, dtop, -9))); door = np.where(A > .50, door, 9)
    door = np.where((A > .5) & ~(onw & (ed > .03)), door, 9)
    bon = np.maximum(np.maximum(.150 + .10 * bow(A) - U, U - 1.262 - .10 * (A / .7) ** 2), A - (.640 + .035 * np.clip((U - .1) / 1.1, 0, 1))); bon = np.where((Z > top(A, U) - .05) & (U < 1.5), bon, 9)
    bot = np.maximum(np.maximum(A - .655, 3.845 - .05 * (A / .65) ** 2 - U), .845 - Z); bot = np.where(U > 3.5, bot, 9); lid = np.where(U < 2, bon, bot)
    fuel = np.where(X < 0, np.maximum(np.abs(U - 3.62), np.abs(Z - .80)) - .062, 9); seam = np.where((U < 1.3) & (A > .66), U - 9, 9); misc = fuel
    tone = np.maximum(Z - .655, 0) if False else Z - .655; tone = np.where(up, 9, tone); fl = np.minimum(rw(U, Z, WF), rw(U, Z, WR)) - RA - .0845; tone = np.where((A > .70), np.minimum(tone, fl), tone); stripe = far
    side1 = np.where(sidey & up, r3(ws - .058, rf - .050, belt, ht - .085), 9)
    return dict(glass=gl, seal=np.minimum(gl, side1) - .0125, inner=np.where(shell(X * 0 + A, U, Z) < 9, inside(A, U, Z), 9), door=door, lid=lid, misc=misc, tone=tone, stripe=stripe)
def r3(*a, r=.030):
    """rounded shape from distances to its edges, all positive inside"""
    d = -a[0]
    for b in a[1:]: d = imax(d, -b, r)
    return d
def inside(A, U, Z):  # wheel wells, cabin and the insides of the light pockets are dark
    w = np.minimum(np.maximum(rw(U, Z, WF), 0), rw(U, Z, WR)) - RA - .003; w = np.maximum(w, A - .84); c = np.maximum(cabin(A, U, Z) + .015, .5 - Z); f = np.maximum(nose(A, Z) + .012 - U, rect(A, Z, 0, .592, .752, .066, .014) - .003); f = np.where((U < .5) & (U > nose(A, Z) + .010), rect(A, Z, 0, .592, .752, .066, .014) - .002, 9); t = np.where((U > 3.8) & (U < tail(A, Z) - .008), rect(A, Z, 0, .725, .748, .082, .016) - .002, 9)
    low = np.maximum(np.maximum(1.30 - U, U - 3.74), A - side(U, Z) + .05); return np.minimum(np.minimum(np.minimum(w, c), np.minimum(f, t)), np.where(Z < .90, low, 9))
def bf(v): X, U, Z = v.T; A = np.abs(X); far = np.full(len(v), 9., F); return dict(glass=far, seal=far, inner=np.minimum(np.where(U < 1, np.maximum(fb(A, Z) + .012 - U, np.minimum(rect(A, Z, 0, .335, .475, .050, .022), rect(A, Z, .615, .335, .095, .044, .02)) - .002), 9), np.where(U > 3, np.maximum(rect(A, Z, 0, .452, .205, .072, .012) - .001, U - tail(A, .5) - .055), 9)), door=far, lid=far, misc=far, tone=Z - 9 if False else far, stripe=far)
