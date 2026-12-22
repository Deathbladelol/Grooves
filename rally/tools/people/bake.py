# Dressed, skinned people from the MakeHuman base mesh (CC0). usage: bake.py MAKEHUMAN_DATA OUT_DIR [preview.png]
import sys, json, numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree
import fast_simplification as fs
D, OUT = sys.argv[1], sys.argv[2]
V = []; groups = {}; g = None
for l in open(D + "/3dobjs/base.obj"):
    t = l.split()
    if not t: continue
    if t[0] == "v": V.append([float(x) for x in t[1:4]])
    elif t[0] == "g": g = t[1]
    elif t[0] == "f": groups.setdefault(g, []).append([int(x.split("/")[0]) - 1 for x in t[1:5]])
V = np.array(V)
def target(name):
    d = np.zeros_like(V)
    for l in open(f"{D}/targets/{name}.target"):
        t = l.split()
        if len(t) == 4 and t[0][0] != "#": d[int(t[0])] = [float(x) for x in t[1:]]
    return d
def tris(q):
    q = np.array(q); a = q[:, :3]; b = q[:, [0, 2, 3]]
    t = np.concatenate([a, b]); return t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
rig = json.load(open(D + "/rigs/default.mhskel")); wj = json.load(open(D + "/rigs/default_weights.mhw"))["weights"]
J = ["pelvis", "chest", "head", "uarm+", "farm+", "hand+", "uarm-", "farm-", "hand-", "thigh+", "shin+", "foot+", "thigh-", "shin-", "foot-"]
def jmap(b):
    s = "+" if b.endswith(".L") else "-"
    if b.startswith(("upperarm",)): return [("uarm" + s, 1)]
    if b.startswith("lowerarm"): return [("farm" + s, 1)]
    if b.startswith(("wrist", "metacarpal", "finger")): return [("hand" + s, 1)]
    if b.startswith("upperleg"): return [("thigh" + s, 1)]
    if b.startswith("lowerleg"): return [("shin" + s, 1)]
    if b.startswith(("foot", "toe")): return [("foot" + s, 1)]
    if b.startswith("shoulder"): return [("uarm" + s, .3), ("chest", .7)]
    if b.startswith(("clavicle", "breast", "spine01", "spine02", "spine03")): return [("chest", 1)]
    if b.startswith("spine04"): return [("chest", .5), ("pelvis", .5)]
    if b.startswith(("spine05", "root", "pelvis")): return [("pelvis", 1)]
    if b.startswith("neck01"): return [("chest", .7), ("head", .3)]
    if b.startswith("neck02"): return [("chest", .35), ("head", .65)]
    return [("head", 1)]
W = np.zeros((len(V), len(J)))
for b, l in wj.items():
    for j, k in jmap(b):
        for v, w in l: W[int(v), J.index(j)] += w * k
def normals(P, T):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, T[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def lap(n, T):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A.data[:] = 1
    d = np.asarray(A.sum(1)).ravel(); return diags(1 / np.maximum(d, 1)) @ A
def subset(T, keep):
    T = T[keep[T].all(1)]; u, i = np.unique(T, return_inverse=True); return u, i.reshape(-1, 3)
def subdiv(P, T, *attr):
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True)
    inv = inv.ravel(); n = len(P); m = len(T); a, b, c = inv[:m] + n, inv[m:2 * m] + n, inv[2 * m:] + n
    T2 = np.concatenate([np.stack([T[:, 0], a, c], 1), np.stack([a, T[:, 1], b], 1), np.stack([c, b, T[:, 2]], 1), np.stack([a, b, c], 1)])
    return [np.concatenate([X, (X[u[:, 0]] + X[u[:, 1]]) / 2]) for X in (P, *attr)], T2
def noise(p, f, seed):
    r = np.random.default_rng(seed); o = np.zeros(len(p))
    for k in range(5):
        d = r.normal(size=3); d /= np.linalg.norm(d); o += np.sin(p @ d * f * (1 + .35 * k) + r.random() * 6.28 + 1.5 * np.sin(p @ r.normal(size=3) * f * .4))
    return o / 5
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# regions (the game colours them): skin top legs shoe sole hair eyewhite iris pupil lips brow trim
SKIN, TOP, LEGS, SHOE, SOLE, HAIR, WHITE, IRIS, PUPIL, LIPS, BROW, TRIM, LASH = range(13)

def person(female, race, old, hairlen, seed):
    sx = "female" if female else "male"; P = V.copy()
    for r, k in race.items(): P += k * ((1 - old) * target(f"macrodetails/{r}-{sx}-young") + old * target(f"macrodetails/{r}-{sx}-old"))
    P += target(f"macrodetails/universal-{sx}-young-averagemuscle-averageweight") * (1 - old) + old * target(f"macrodetails/universal-{sx}-old-averagemuscle-averageweight")
    rng = np.random.default_rng(seed)
    for n, a in (("head/head-oval", .5), ("head/head-square", .5), ("nose/nose-scale-horiz-incr", .4), ("chin/chin-width-incr", .5), ("head/head-fat-incr", .4)):
        if female: n = {"head/head-square": "head/head-oval", "chin/chin-width-incr": "chin/chin-width-decr", "head/head-fat-incr": "head/head-scale-horiz-decr"}.get(n, n)
        try: P += target(n) * a * rng.random()
        except FileNotFoundError: pass
    BT = tris(groups["body"]); used = np.unique(BT); y0 = P[used, 1].min(); H = P[used, 1].max() - y0
    sc = (1.68 if female else 1.79) / H; P = (P - [0, y0, 0]) * sc
    jp = {k: P[v].mean(0) for k, v in rig["joints"].items()}
    head = lambda b: jp[rig["bones"][b]["head"]]
    Jp = [head("root"), head("spine03"), head("neck02")] + sum([[head(f"{b}.{s}") for b in ("upperarm01", "lowerarm01", "wrist")] for s in "LR"], []) + sum([[head(f"{b}.{s}") for b in ("upperleg01", "lowerleg01", "foot")] for s in "LR"], [])
    Jp = np.array(Jp); Jp[:3, 0] = 0
    BW = {b: np.zeros(len(V)) for b in wj}
    for b, l in wj.items():
        for v, q in l: BW[b][int(v)] += q
    for sd in "LR":
        kn = head("finger2-1." + sd) - head("finger5-1." + sd); mid = head("finger3-3." + sd) - head("finger3-1." + sd); mid /= np.linalg.norm(mid)
        ax = kn / np.linalg.norm(kn); body_ = np.array([-np.sign(mid[0]), -.6, 0])
        if np.cross(ax, mid) @ body_ < 0: ax = -ax
        for fi in (2, 3, 4, 5):
            for k in (3, 2, 1):
                wt = sum(BW[f"finger{fi}-{q}.{sd}"] for q in range(k, 4))[:, None]; o = head(f"finger{fi}-{k}.{sd}"); an = {1: .28, 2: .42, 3: .25}[k] * (1 + .12 * (fi - 2))
                r = P - o; rot = r * np.cos(an) + np.cross(ax, r) * np.sin(an) + ax * (r @ ax)[:, None] * (1 - np.cos(an)); P = P + wt * (rot - r)
    w = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
    arm = w[:, [3, 4, 5, 6, 7, 8]].sum(1); hand = w[:, [5, 8]].sum(1); leg = w[:, 9:].sum(1); hd = w[:, 2]
    N = normals(P, BT); y = P[:, 1]; hipY = Jp[0, 1]; neckY = Jp[2, 1]
    L = lap(len(P), BT)
    # distance along the arm (0 elbow .. 1 wrist)
    fa = np.zeros(len(P))
    for e, h, s in ((4, 5, 1), (7, 8, -1)):
        d = Jp[h] - Jp[e]; t = (P - Jp[e]) @ d / (d @ d); fa = np.where(P[:, 0] * s > 0, t, fa)
    ua = np.zeros(len(P))
    for e, h, s in ((3, 4, 1), (6, 7, -1)):
        d = Jp[h] - Jp[e]; t = (P - Jp[e]) @ d / (d @ d); ua = np.where(P[:, 0] * s > 0, t, ua)
    parts = []
    def add(P, T, R, w, shade=None):
        parts.append((P, T, np.broadcast_to(np.asarray(R), (len(P),)).copy() if np.ndim(R) == 0 else np.asarray(R), w, np.ones(len(P)) if shade is None else shade))
    # ---- skin: head, neck and hands (the rest is under the clothes)
    bodyv = np.zeros(len(P), bool); bodyv[used] = True
    cuff = .90
    skin = bodyv & (((arm > .5) & (fa > cuff - .12)) | ((arm < .3) & (y > neckY - .055 + .5 * np.minimum(0, P[:, 2] - Jp[2, 2]) * -1)))
    u, T = subset(BT, skin); (Ps, ws, ys), T = (P[u], w[u], y[u]), T
    fc = Ps[:, 2]; Rs = np.full(len(u), SKIN); eyeL = P[np.unique(groups["helper-l-eye"])].mean(0); eyeR = P[np.unique(groups["helper-r-eye"])].mean(0)
    shade = np.ones(len(u))
    mo = (jp[rig["bones"]["oris03.L"]["tail"]] + jp[rig["bones"]["oris03.R"]["tail"]]) / 2; mw = abs(jp[rig["bones"]["oris03.L"]["tail"]][0]) 
    up, lo = jp[rig["bones"]["oris05"]["tail"]], jp[rig["bones"]["oris01"]["tail"]]
    # ---- eyes
    for grp, c in (("helper-l-eye", eyeL), ("helper-r-eye", eyeR)):
        T0 = tris(groups[grp]); uu, t = np.unique(T0, return_inverse=True); t = t.reshape(-1, 3); (pp, ww), t = subdiv(P[uu], t, w[uu])
        r = np.linalg.norm(pp - c, axis=1).max(); d = (pp - c) / np.linalg.norm(pp - c, axis=1, keepdims=True); ang = np.degrees(np.arccos(np.clip(d[:, 2], -1, 1)))
        R = np.where(ang < 11, PUPIL, np.where(ang < 27, IRIS, WHITE)); fr = pp[:, 2] > c[2] - r * .1
        k, t2 = subset(t, fr); wh = np.zeros((len(k), len(J))); wh[:, 2] = 1; add(pp[k], t2, R[k], wh, 1 - .35 * sm(.2, 1, d[k][:, 1]))
    btree = cKDTree(P[used])
    for grp in groups:
        if "eyelashes" in grp:
            T0 = tris(groups[grp]); uu, t = np.unique(T0, return_inverse=True); q = P[uu]
            if q[:, 1].mean() < eyeL[1] + .001: continue
            near = P[used][btree.query(q)[1]]; q = near + (q - near) * .45; wh = np.zeros((len(uu), len(J))); wh[:, 2] = 1
            t = t.reshape(-1, 3); add(q, np.concatenate([t, t[:, ::-1]]), LASH, wh, np.full(len(uu), .6))
    # face: subdivide the head so lips, brows and stubble have clean edges
    Pf, wf, Tf = Ps, ws, T; Nf = normals(Pf, Tf); x, yy, z = Pf.T; Rf = np.full(len(Pf), SKIN); sh = np.ones(len(Pf)); front = Nf[:, 2] > -.1
    pr = (np.abs(x) < .004) & front & (yy > mo[1] - .03) & (yy < mo[1] + .02) & (z > mo[2] - .004); o_ = np.argsort(yy[pr]); py_, pz_ = yy[pr][o_], z[pr][o_]
    gy = np.linspace(mo[1] - .012, mo[1] + .006, 60); gz = np.interp(gy, py_, pz_); mouthY = gy[np.argmin(gz + 1.5 * np.abs(gy - mo[1] + .003) * .3)]; pass
    mx = np.abs(x) / (mw * 1.04); half = np.sqrt(np.clip(1 - mx ** 2, 0, 1)); dy = yy - mouthY
    lipw = np.where(dy > 0, 1 - sm(.0065, .0105, dy + .0105 * (1 - half)), 1 - sm(.0085, .0125, -dy + .0125 * (1 - half))) * (z > mo[2] - .014) * front * (mx < 1.02)
    sh -= .4 * np.exp(-(dy / .0018) ** 2) * (mx < 1) * front * (z > mo[2] - .015)
    BT0 = cKDTree(Pf[:, :2] + 10 * (Nf[:, 2:3] < .15))
    for e in (eyeL, eyeR):
        s = np.sign(e[0]); q = np.hypot((x - e[0]) / .021, (yy - e[1]) / .012); sh -= .15 * np.exp(-q ** 2 * .8) * front
        kk = np.linspace(-1, 1.12, 15); rows = []; thick = .0050 if not female else .0032
        for r, off in enumerate((-1, -.35, .35, 1)):
            px = e[0] + s * kk * .0215; py = e[1] + .0150 + .0062 * np.sin(np.clip((kk + 1) / 2.12, 0, 1) * 2.3) - .0015 * kk + off * thick * np.clip(1.1 - .75 * ((kk + 1) / 2.12) ** 1.6, .15, 1)
            dd, ii = BT0.query(np.stack([px, py], 1), 5); wi = 1 / np.maximum(dd, 1e-4); pz = (Pf[ii, 2] * wi).sum(1) / wi.sum(1); rows.append(np.stack([px, py, pz + (.0030 if r in (1, 2) else .0008)], 1))
        bp = np.concatenate(rows); m = 15; bt = np.array([[a * m + i, a * m + i + 1, (a + 1) * m + i + 1] for a in range(3) for i in range(14)] + [[a * m + i, (a + 1) * m + i + 1, (a + 1) * m + i] for a in range(3) for i in range(14)])
        if s < 0: bt = bt[:, ::-1]
        wh = np.zeros((len(bp), len(J))); wh[:, 2] = 1; fade = np.ones(len(bp)); fade[m:3 * m] = .12 + .18 * (np.arange(2 * m) % 3 == 0); fade[[m, 2 * m, 2 * m - 1, 3 * m - 1]] = .8
        add(bp, bt, BROW, wh, np.ones(len(bp))); parts[-1] = parts[-1] + (fade,)
    # ---- hair: the scalp grown outwards, falling over the forehead and nape
    top = P[used, 1].max(); hc = np.array([0, eyeL[1] + .035, Jp[2, 2] + .02]); d = Pf - hc
    el = d[:, 1]; az = np.arctan2(np.abs(d[:, 0]), d[:, 2])       # 0 front .. pi back
    line = np.interp(az, [0, .55, .95, 1.25, 1.65, 2.0, 2.6, 3.15], [.026, .024, .012, -.030, -.046, -.036, -.070, -.080]) + .0035 * np.sin(az * 23) + .002 * np.sin(az * 57)
    grow = sm(0, .020, el - line); scalp = (el - line > -.004) & (wf[:, 2] > .6)
    ear = (np.abs(d[:, 0]) > .073) & (el < -.024) & (az > 1.2) & (az < 2.1)
    if hairlen < 2: scalp &= ~ear
    if hairlen >= 0:
        (P2, N2, g2, w2, a2, s2), T2 = subdiv(Pf, Tf, Nf, grow[:, None], wf, az[:, None], scalp[:, None].astype(float)); k, t = subset(T2, s2[:, 0] > .75); (hp, hn, hg, hw, ha), t = (P2[k], N2[k], g2[k], w2[k], a2[k]), t; hg = hg[:, 0]; ha = ha[:, 0]
        side = sm(.4, 1.0, np.abs(hn[:, 1]) + .0 * ha); vol = ((.0055 if hairlen < 1 else .009) + .010 * side) * hg + .0007; clump = (noise(hp * [1, .3, 1], 190, seed) * .0022 + noise(hp, 60, seed + 1) * .0035) * hg
        hp = hp + hn * (vol + clump)[:, None] + np.array([0, .004, .005]) * (sm(1.2, .2, ha) * hg)[:, None]
        add(hp, t, HAIR, hw, .78 + .22 * hg + 45 * clump); parts[-1] = parts[-1] + (np.clip(1 - hg * 2.0, 0, 1),)
        def sheet(rows, cols, fn, wfn, two=True):
            A, B = np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, 1, cols), indexing="ij"); p, q = fn(A.ravel(), B.ravel()); tt = []
            for a in range(rows - 1):
                for i in range(cols - 1): v = a * cols + i; tt += [[v, v + 1, v + cols + 1], [v, v + cols + 1, v + cols]]
            tt = np.array(tt); n_ = len(p); add(np.concatenate([p, p]), np.concatenate([tt, tt[:, ::-1] + n_]), HAIR, wfn(np.concatenate([p, p])), np.concatenate([q, q]))
        def hwt(p):
            wh = np.zeros((len(p), len(J))); wh[:, 2] = np.clip(1 - (neckY + .02 - p[:, 1]) * 5, .3, 1); wh[:, 1] = 1 - wh[:, 2]; return wh
        ht = cKDTree(hp)
        if hairlen == 1:      # tied back in a ponytail
            bk = hp[(np.abs(hp[:, 0]) < .012) & (hp[:, 1] > eyeL[1] + .005) & (hp[:, 1] < eyeL[1] + .035)]; b0 = bk[np.argmin(bk[:, 2])]
            def tail(a, b):
                th = b * 2 * np.pi; r = np.interp(a, [0, .06, .12, .3, .7, 1], [.012, .017, .012, .026, .024, .004]) * (1 + .10 * np.sin(th * 5) + .06 * np.sin(th * 11 + 1))
                c = b0 + np.stack([0 * a, -.21 * a ** 1.35 + .018 * np.sin(a * 3), .006 - .052 * np.sin(np.clip(a * 1.5, 0, 1.45)) + .018 * a], 1)
                return c + np.stack([np.sin(th) * r, 0 * a, np.cos(th) * r * .8], 1), np.where((a > .05) & (a < .13), .35, .8 + .25 * np.sin(th * 5) * np.sin(th * 11 + 1))
            sheet(18, 29, tail, hwt)
        elif hairlen >= 2:    # falling straight to the collar
            def fall(a, b):
                th = np.radians(50 + 260 * b); ed = np.minimum(b, 1 - b); y1 = eyeL[1] + .072 - a * (.222 - .025 * np.exp(-(ed / .1) ** 2)); lx = np.interp(a, [0, .25, .5, .8, 1], [.074, .092, .092, .085, .074]); lz = np.interp(a, [0, .25, .5, .8, 1], [.092, .108, .100, .086, .076])
                w_ = 1 + .030 * np.sin(b * 95 + 2 * a) + .022 * np.sin(b * 41 + 1); return np.stack([np.sin(th) * lx * w_, y1 + .006 * np.sin(b * 60) * a, hc[2] - .012 + np.cos(th) * lz * w_], 1), .82 + .16 * np.sin(b * 95 + 2 * a) + .1 * np.sin(b * 41 + 1) - .15 * a
            sheet(12, 73, fall, hwt)
    stub = sm(.004, -.012, yy - (mouthY + .022)) * sm(neckY + .005, neckY + .035, yy) * sm(.2, .6, Nf[:, 2] + .5) * (Rf == SKIN) * (np.abs(x) < .075) * (z > Jp[2, 2] + .02)
    Rf = np.where(lipw > .02, LIPS, Rf); add(Pf, Tf, Rf, wf, sh); parts[-1] = parts[-1] + (np.where(lipw > .02, lipw, stub * (not female)), 1)
    # ---- clothes: the smoothed body moved outwards, with folds where cloth bunches
    S = P.copy()
    for _ in range(14): S = np.where(bodyv[:, None], .5 * S + .5 * (L @ S), S)
    NS = normals(S, BT)
    def garment(mask, thick, fold, seed2, snap, sub=1, flat=0):
        k, t = subset(BT, mask & bodyv); e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); ue, ct = np.unique(e, axis=0, return_counts=True); bd = np.unique(ue[ct == 1])
        S0 = S.copy(); S0[k[bd]] = snap(k[bd], S0[k[bd]]); S_ = S0; NN = NS.copy(); NN[:, 1] *= 1 - flat; X = [S_[k], w[k], NN[k], thick[k][:, None], fold[k][:, None], fa[k][:, None], ua[k][:, None], arm[k][:, None]]
        for _ in range(sub):
            (A, *R), t = subdiv(X[0], t, *X[1:]); X = [A, *R]
        n = X[2] / np.linalg.norm(X[2], axis=1, keepdims=True); f = X[4][:, 0]
        c = f * (.55 * noise(X[0] * [1, 1.7, 1], 38, seed2) + .45 * noise(X[0] * [.6, 2.2, .6], 75, seed2 + 5))
        return X[0] + n * (X[3][:, 0] + c)[:, None], t, X[1], 1 + np.clip(c * 42, -.4, .22), n, X
    waist = hipY - .035
    elbow = np.exp(-((fa) / .22) ** 2) * (arm > .5) + np.exp(-((fa - .85) / .15) ** 2) * (arm > .5)
    pit = np.exp(-((ua - .02) / .22) ** 2) * (y < Jp[3, 1] + .04)
    colY = lambda p: neckY + .012 - .30 * (p[:, 2] - Jp[2, 2])
    tm = ((arm < .5) & (y > waist) & (y < colY(P))) | ((arm >= .5) & (fa < cuff))
    th = np.where(arm > .5, .013, .016 + .012 * sm(hipY + .22, hipY + .02, y)); fd = .0025 + .0055 * elbow + .005 * pit + .0045 * np.exp(-((y - waist - .07) / .06) ** 2) * (arm < .5)
    hem = np.exp(-((y - waist - .012) / .02) ** 2) * (arm < .5) + np.exp(-((fa - cuff + .05) / .05) ** 2) * (arm >= .5); th = th - .006 * hem; fd = fd * (1 - .8 * np.clip(hem, 0, 1))
    colr = sm(-.055, -.02, y - colY(P)) * (arm < .3); th = th - .004 * colr; fd = fd * (1 - .85 * colr)
    def snapj(k, p):
        p = p.copy(); lo_ = (arm[k] < .5) & (np.abs(y[k] - waist) < .05); hi = (arm[k] < .5) & (y[k] > neckY - .09); cu = (arm[k] >= .5) & (fa[k] > .5)
        p[lo_, 1] = waist; c_ = np.median(p[hi][:, [0, 2]], 0); r_ = np.linalg.norm(p[hi][:, [0, 2]] - c_, axis=1); lim = 1.06 * np.median(r_); f_ = np.minimum(1, lim / np.maximum(r_, 1e-6)); h_ = p[hi]; h_[:, [0, 2]] = c_ + (h_[:, [0, 2]] - c_) * f_[:, None]; h_[:, 1] = colY(h_); p[hi] = h_
        for e, h, s in ((4, 5, 1), (7, 8, -1)):
            q = cu & (p[:, 0] * s > 0); d = Jp[h] - Jp[e]; tt = (p[q] - Jp[e]) @ d / (d @ d); p[q] += (cuff - tt)[:, None] * d
        return p
    pj, t, wjk, shj, nj, X = garment(tm, th, fd, seed + 11, snapj, 0, colr)
    fj, uj, aj = X[5][:, 0], X[6][:, 0], X[7][:, 0]; Rj = np.full(len(pj), TOP)
    Rj[((aj >= .5) & (fj > cuff - .14))] = TRIM; Rj[(aj < .3) & (pj[:, 1] > colY(pj) - .035) & (pj[:, 1] > neckY - .06)] = TRIM
    add(pj, t, Rj, wjk, shj)
    zy = np.linspace(waist + .01, neckY - .035, 26); fr = (np.abs(pj[:, 0]) < .02) & (nj[:, 2] > .2); tr = cKDTree(pj[fr][:, 1:2])
    zz = np.array([pj[fr][tr.query([[q]], 4)[1][0], 2].max() for q in zy]) + .0025; zz = np.convolve(np.pad(zz, 2, "edge"), np.ones(5) / 5, "valid")
    zp = np.concatenate([np.stack([np.full(26, sx2), zy, zz], 1) for sx2 in (-.0035, .0035)]); zt = np.array([[i, i + 26, i + 27] for i in range(25)] + [[i, i + 27, i + 1] for i in range(25)])
    q = np.argmin(np.linalg.norm(pj[:, None, :] - zp[None], axis=2), 0) if len(pj) < 9000 else cKDTree(pj).query(zp)[1]; add(zp, zt, SOLE, wjk[q], np.full(52, .45))
    # jeans
    ank = Jp[11, 1]; lm = (y < waist + .10) & (y > ank - .035) & (arm < .3)
    knee = np.exp(-((y - Jp[10, 1]) / .07) ** 2); bot = sm(ank + .16, ank - .02, y); crotch = np.exp(-((y - hipY + .07) / .06) ** 2)
    pl, t, wl, shl, nl, X = garment(lm, .009 + .013 * bot + .006 * sm(Jp[10, 1] + .1, Jp[10, 1] - .1, y), .0022 + .0045 * knee + .007 * bot + .0045 * crotch, seed + 23, lambda k, p: np.stack([p[:, 0], np.where(y[k] < Jp[10, 1], ank - .030, p[:, 1]), p[:, 2]], 1), 0)
    add(pl, t, LEGS, wl, shl)
    # sneakers: lofted round the foot, a moulded sole under a stitched upper
    for sd, ji in ((1, 11), (-1, 14)):
        fv = P[bodyv & (y < .05) & (P[:, 0] * sd > 0)]; a0 = fv[np.argmin(fv[:, 2])]; a1 = fv[np.argmax(fv[:, 2])]; hz, tz = a0[2] - .014, a1[2] + .018; Lf = tz - hz; cx0 = Jp[ji, 0]; cx1 = fv[fv[:, 2] > tz - .11][:, 0].mean(); nt, na = 25, 19
        u_ = np.linspace(0, 1, nt); wd = np.interp(u_, [0, .03, .1, .3, .5, .68, .85, .95, 1], [.012, .026, .034, .034, .040, .047, .043, .028, .008]); ht_ = np.interp(u_, [0, .05, .15, .3, .42, .55, .75, .92, 1], [.075, .092, .098, .100, .092, .070, .053, .042, .026])
        rowsP, rowsS = [], []
        for q, u in enumerate(u_):
            cx = cx0 + (cx1 - cx0) * sm(.1, .8, u) ; toe = .010 * sm(.75, 1, u); an_ = np.linspace(0, np.pi, na); ww_ = wd[q]
            up_ = np.stack([cx + np.cos(an_) * ww_ * .93 * (1 - .18 * np.sin(an_) ** 4), .027 + toe + (ht_[q] - .027 - toe) * np.sin(an_) ** .62, np.full(na, hz + Lf * u)], 1); rowsP.append(up_)
            so = np.array([[cx + ww_ * 1.0, .029 + toe], [cx + ww_ * 1.05, .020 + toe], [cx + ww_ * 1.0, .001 + toe * .8], [cx - ww_ * 1.0, .001 + toe * .8], [cx - ww_ * 1.05, .020 + toe], [cx - ww_ * 1.0, .029 + toe]]); rowsS.append(np.column_stack([so, np.full(6, hz + Lf * u)]))
        for rows, reg in ((rowsP, SHOE), (rowsS, SOLE)):
            pp = np.concatenate(rows); m = len(rows[0]); tt = np.array([[a * m + i, (a + 1) * m + i + 1, a * m + i + 1] for a in range(nt - 1) for i in range(m - 1)] + [[a * m + i, (a + 1) * m + i, (a + 1) * m + i + 1] for a in range(nt - 1) for i in range(m - 1)]); tt = tt[:, ::-1]
            if (normals(pp, tt)[:, 1] * (pp[:, 1] - pp[:, 1].mean())).sum() < 0: tt = tt[:, ::-1]
            wh = np.zeros((len(pp), len(J))); wh[:, ji] = 1; shs = np.ones(len(pp)); rr = np.ones(len(pp), int) * reg
            if reg == SHOE:
                uu = np.repeat(u_, m); aa = np.tile(np.linspace(0, np.pi, m), nt); lace = (np.abs(aa - np.pi / 2) < .42) & (uu > .40) & (uu < .68); shs[lace & (np.repeat(np.arange(nt), m) % 2 == 0)] = .55; rr[lace & (np.repeat(np.arange(nt), m) % 2 == 1)] = SOLE; shs[(uu > .78)] = .86
            add(pp, tt, rr, wh, shs)
    return parts, Jp

def ao(P, N, n=72):
    r = np.random.default_rng(3); vis = np.zeros(len(P)); tot = np.zeros(len(P))
    for i in range(n):
        d = r.normal(size=3); d /= np.linalg.norm(d); d[1] = abs(d[1]) if i % 4 else d[1]
        a = np.cross(d, [.3, .9, .2]); a /= np.linalg.norm(a); b = np.cross(d, a); R = .011
        ix = np.floor(P @ a / R).astype(int); iy = np.floor(P @ b / R).astype(int); ix -= ix.min() - 1; iy -= iy.min() - 1
        z = np.full((ix.max() + 2, iy.max() + 2), -9.); dep = P @ d; np.maximum.at(z, (ix, iy), dep)
        c = np.maximum(N @ d, 0); vis += c * (dep > z[ix, iy] - .035); tot += c
    return vis / np.maximum(tot, 1e-6)

def pack(parts, Jp, lod):
    out = []
    for p in parts:
        X, T, R, w, sh = p[:5]; st = p[5] if len(p) > 5 else np.zeros(len(X)); face_ = len(p) > 6
        if len(T) > 60 and lod:
            keep = {1: (.42 if face_ else .30), 2: (.11 if face_ else .09), 3: (.028 if face_ else .035)}[lod]
            if len(T) < 900: keep = min(1, keep * 1.6)
            if lod == 1 and (R[0] in (LASH, BROW, SOLE) or len(T) < 120): keep = .999
            if lod == 3 and len(T) < 300: continue
            q, tt = fs.simplify(X.astype(np.float32), T.astype(np.int32), target_reduction=float(1 - keep))
            i = cKDTree(X).query(q)[1]; X, T, R, w, sh, st = q.astype(float), tt, R[i], w[i], sh[i], st[i]
        elif lod >= 2 and R[0] in (LASH,): continue
        N = normals(X, T); out.append((X, T, R, w, sh, st, N))
    n = np.cumsum([0] + [len(o[0]) for o in out]); X, R, w, sh, st, N = (np.concatenate([o[i] for o in out]) for i in (0, 2, 3, 4, 5, 6)); T = np.concatenate([o[1] + n[i] for i, o in enumerate(out)])
    a = ao(X, N); eye = np.isin(R, (WHITE, IRIS, PUPIL)); a[eye] = .9; sh = np.clip(sh * (.42 + .62 * a), 0, 1.25)
    o = np.argsort(-w, 1)[:, :3]; ww = np.take_along_axis(w, o, 1); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-9)
    return X, N, T, R, sh, st, o, ww
def write(name, lods, Jp):
    with open(f"{OUT}/{name}.hum", "wb") as f:
        f.write(b"HUM1"); np.array([len(lods), len(Jp)], "<u4").tofile(f); Jp.astype("<f4").tofile(f)
        for X, N, T, R, sh, st, o, ww in lods:
            assert len(X) < 65536
            np.array([len(X), T.size], "<u4").tofile(f); np.clip(np.round(X * 8000), -32767, 32767).astype("<i2").tofile(f); np.round(N * 127).astype("i1").tofile(f)
            R.astype("u1").tofile(f); np.clip(sh * 200, 0, 255).astype("u1").tofile(f); np.clip(st * 255, 0, 255).astype("u1").tofile(f); o.astype("u1").tofile(f); np.round(ww * 255).astype("u1").tofile(f); T.astype("<u2").tofile(f)
PAL = np.array([[214, 170, 136], [150, 40, 30], [44, 58, 92], [60, 60, 64], [225, 225, 220], [46, 32, 24], [232, 228, 222], [86, 60, 36], [8, 8, 8], [176, 100, 90], [40, 28, 20], [30, 32, 38], [20, 16, 14]]) / 255.
def draw(L, view, cx, cy, span, W2=420, H2=640):
    X, N, T, R, sh, st = L[:6]; c, s = np.cos(view), np.sin(view); rot = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); p = X @ rot.T; n = N @ rot.T
    k = H2 / span; sx, sy = (p[:, 0] - cx) * k + W2 / 2, H2 / 2 - (p[:, 1] - cy) * k; img = np.full((H2, W2, 3), .62); zb = np.full((H2, W2), -9.)
    l = np.array([.45, .6, .66]); base = PAL[R] ** 2.2; sk = PAL[0] ** 2.2; hr = PAL[5] ** 2.2; q = st[:, None]; base = np.where((R == LIPS)[:, None], sk * (1 - q) + base * q, np.where(np.isin(R, (HAIR, BROW))[:, None], base * (1 - q) + sk * q, np.where((R == SKIN)[:, None], sk * (1 - .3 * q) + hr * .3 * q, base))); col = base * sh[:, None] * (.35 + .9 * np.clip(n @ l, 0, 1))[:, None]
    for t in T:
        a, b, d = t; x0, x1 = int(max(min(sx[a], sx[b], sx[d]), 0)), int(min(max(sx[a], sx[b], sx[d]) + 1, W2 - 1)); y0, y1 = int(max(min(sy[a], sy[b], sy[d]), 0)), int(min(max(sy[a], sy[b], sy[d]) + 1, H2 - 1))
        if x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); D2 = (sx[b] - sx[a]) * (sy[d] - sy[a]) - (sx[d] - sx[a]) * (sy[b] - sy[a])
        if D2 >= 0: continue
        u = ((gx - sx[a]) * (sy[d] - sy[a]) - (sx[d] - sx[a]) * (gy - sy[a])) / D2; v = ((sx[b] - sx[a]) * (gy - sy[a]) - (gx - sx[a]) * (sy[b] - sy[a])) / D2
        z = p[a, 2] * (1 - u - v) + p[b, 2] * u + p[d, 2] * v; m = (u >= -.001) & (v >= -.001) & (u + v <= 1.001) & (z > zb[y0:y1 + 1, x0:x1 + 1])
        zb[y0:y1 + 1, x0:x1 + 1][m] = z[m]; img[y0:y1 + 1, x0:x1 + 1][m] = ((1 - u - v)[..., None] * col[a] + u[..., None] * col[b] + v[..., None] * col[d])[m]
    return np.clip(img, 0, 1) ** (1 / 2.2)
if __name__ == "__main__":
    cast = [("man_a", False, {"caucasian": 1}, .15, 0, 5, True), ("man_b", False, {"african": .7, "asian": .3}, .1, 0, 9, False), ("man_c", False, {"caucasian": .6, "asian": .4}, .7, -1, 14, False),
            ("woman_a", True, {"caucasian": 1}, .1, 1, 21, False), ("woman_b", True, {"asian": .6, "african": .4}, .1, 2, 33, False)]
    if len(sys.argv) > 3 and len(sys.argv) > 4: cast = [c for c in cast if c[0] in sys.argv[4].split(",")]
    rows = []
    for name, fem, race, old, hl, seed, hero in cast:
        parts, Jp = person(fem, race, old, hl, seed); b = [0, 1, 2, 3] if hero else [1, 2, 3]
        lods = [pack(parts, Jp, k) for k in b]; write(name, lods, Jp); print(name, [(len(l[0]), len(l[2])) for l in lods], sum(len(p[1]) for p in parts), Jp[:, 1].round(2))
        if len(sys.argv) > 3:
            q = lods[0]; ey = Jp[2, 1] + .10; rows.append(np.concatenate([draw(q, 0, 0, .9, 1.95), draw(q, -2.5, 0, .9, 1.95), draw(q, .5, 0, ey, .36), draw(q, 0, 0, ey, .36), draw(lods[-1], .5, 0, .9, 1.95)], 1))
    if rows:
        from PIL import Image
        Image.fromarray((np.concatenate(rows) * 255).astype(np.uint8)).save(sys.argv[3])
