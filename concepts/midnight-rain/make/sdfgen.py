"""Car bodies from a short description: wedge GT, saloon, van. Same rules as sdfcar.py (x sideways, u from the nose back, z up)."""
import numpy as np
from sdfcar import curve, imax, imin, cut, sm, rect, mesh, r3, F
def bow(X): return np.power(np.clip(X, 0, 1.2) / .8, 2.6)
def build(p):
    WF, WR, WZ, RA = p['wf'], p['wr'], .332, p.get('ra', .340); _t, _w, _s, _r = (curve(*p[k]) for k in ('top', 'w', 's', 'roof')); nz, nu = zip(*p['nose']); tz, tu = zip(*p['tail']); L, belt = p['len'], p['belt']; gx, gk = p['gside']; (s0, s1), (h0, h1) = p['screen'], p['hatch']; crown = p.get('crown', .045); nb, tb = p.get('nbow', .11), p.get('tbow', .07); bmp = p.get('bump', .5)
    nose = lambda X, Z: nb * bow(X) + np.interp(Z, nz, nu); tail = lambda X, Z: L - tb * bow(X) + np.interp(Z, tz, tu)
    def top(X, U): return _t(U) + .014 - crown * (X / .8) ** 2 + p.get('ridge', .010) * np.exp(-((X - .70) / .075) ** 2) * sm(.05, .4, U)
    side = lambda U, Z: _w(U) - _s(Z)
    gside = lambda U, Z: gx - gk * (Z - belt) - p.get('gc', .10) * (Z - belt) ** 2 - .035 * sm(L * .62, L * .95, U) - .020 * sm(s0[0] + .7, s0[0], U)
    sa, ha = np.arctan2(s1[1] - s0[1], s1[0] - s0[0]), np.arctan2(h0[1] - h1[1], h1[0] - h0[0])  # screen goes up and back, rear glass down and back
    screen = lambda X, U, Z: (U - s0[0] - .10 * (X / .7) ** 2) * -np.sin(sa) + (Z - s0[1]) * np.cos(sa) - .012 * np.sin(np.clip((Z - s0[1]) / (s1[1] - s0[1]), 0, 1) * np.pi)
    hatch = lambda X, U, Z: (U - h1[0] + .06 * (X / .65) ** 2) * np.sin(ha) + (Z - h1[1]) * np.cos(ha) - .012 * np.sin(np.clip((Z - h1[1]) / max(h0[1] - h1[1], .05), 0, 1) * np.pi)
    def cabin(X, U, Z): d = imax(screen(X, U, Z), X - gside(U, Z), .045); d = imax(d, hatch(X, U, Z), .04); d = imax(d, (Z - _r(U) + .045 * (X / .6) ** 2) * .97, p.get('rr', .055)); return np.maximum(np.maximum(d, belt - .14 - Z), U - tail(X, Z) + p.get('tcut', .06))
    rw = lambda U, Z, c: np.hypot(U - c, Z - WZ); PF, PB = p.get('pocketF', []), p.get('pocketB', [])
    def shell(X, U, Z):
        X = np.abs(X); b = imax(Z - top(X, U), X - side(U, Z), .028); b = imax(b, nose(X, Z) - U, .022); b = imax(b, U - tail(X, Z), .020); b = imax(b, .21 - Z, .02); b = imin(b, cabin(X, U, Z), .010)
        for c, w in ((WF, _w(WF)), (WR, _w(WR))):  # a rolled lip round the wheels
            r = rw(U, Z, c); lip = imax(np.abs(r - RA - .016) - .020, np.abs(X - w + .010) - .024 - p.get('fl', 0), .010); b = imin(b, np.maximum(np.maximum(lip, .20 - Z), .6 - X), .010)
        if bmp:
            f = nose(X, .44) - .045; k = imax(imax(imax(f - U, X - side(U, Z) - .010, .045), Z - bmp, .018), .235 - Z, .022); k = np.maximum(k, U - WF + RA + .02); b = imin(b, k, .003); g = tail(X, .5) + .050; k = imax(imax(imax(U - g, X - side(U, Z) - .010, .045), Z - bmp - .05, .018), .25 - Z, .022); b = imin(b, np.maximum(k, WR + RA + .02 - U), .003)
        for c in (WF, WR): b = cut(b, imax(rw(U, Z, c) - RA, .54 - X, .03), .007)
        for cx, cz, hx, hz, r, d in PF: b = cut(b, imax(rect(X, Z, cx, cz, hx, hz, r), U - nose(X, Z) - d, .005), .006)
        for cx, cz, hx, hz, r, d in PB: b = cut(b, imax(rect(X, Z, cx, cz, hx, hz, r), tail(X, Z) - U - d, .005), .006)
        for f in p.get('cuts', []): b = f(b, X, U, Z, nose, tail)
        for a in p.get('adds', []): b = imin(b, a(X, U, Z, top, side, tail), .006)
        return b
    def inside(A, U, Z):
        w = np.minimum(rw(U, Z, WF), rw(U, Z, WR)) - RA - .003; d = np.maximum(w, A - .80)
        for cx, cz, hx, hz, r, q in PF: d = np.minimum(d, np.where((U < 1) & (U > nose(A, Z) + .010), rect(A, Z, cx, cz, hx, hz, r) - .002, 9))
        for cx, cz, hx, hz, r, q in PB: d = np.minimum(d, np.where((U > L - 1) & (U < tail(A, Z) - .008), rect(A, Z, cx, cz, hx, hz, r) - .002, 9))
        for cx, cz, hx, hz, r in p.get('blackF', []): d = np.minimum(d, np.where(U < .5, rect(A, Z, cx, cz, hx, hz, r), 9))
        return d
    def fields(v):
        X, U, Z = v.T; A = np.abs(X); up = Z > belt - .03; far = np.full(len(v), 9., F); k6 = np.full_like(A, .6); ws, ht, rf, bl = -screen(k6, U, Z), -hatch(k6, U, Z), _r(U) - .018 - Z, Z - belt - .012; pil = p['pillars']; W = []
        for i in range(len(pil) + 1):
            if i not in p.get('windows', range(9)): continue
            e = [rf - p.get('wtop', .050), bl]; e.append(ws - .058 if i == 0 else U - pil[i - 1] - .034); e.append(ht - .085 if i == len(pil) else pil[i] - .034 - U); W.append(r3(e[0], e[2], e[1], e[3]))
        sd = np.minimum.reduce(W); sidey = gside(U, Z) - A < .03; sd = np.where(sidey & up, sd, 9); ed = gside(U, Z) - A; onw, onh = np.abs(screen(A, U, Z)) < .035, np.abs(hatch(A, U, Z)) < .035
        w = r3(ed - .052, s1[1] - .030 - .02 * (A / .6) ** 2 - Z, Z - s0[1] - .040, far); h = r3(ed - .062, p.get('htop', h0[1] - .030) - .02 * (A / .6) ** 2 - Z, Z - p.get('hbot', h1[1] + .040), far); w = np.where(onw & (U < s1[0] + .2), w, 9); h = np.where(onh & (U > h0[0] - .3), h, 9)
        if p.get('norear'): h = far
        gl = np.minimum(np.minimum(sd, w), h); door = far
        for u0, u1 in p['doors']: d = np.maximum(np.maximum(u0 + .08 * np.clip(.62 - Z, 0, 1) - U, U - u1), np.maximum(.30 - Z, np.maximum(Z - _r(U) + .034, RA + .055 - np.minimum(rw(U, Z, WF), rw(U, Z, WR))))); d = np.where(up, np.maximum(d, .022 - ws), d); door = np.where(np.abs(d) < np.abs(door), d, door)
        door = np.where((A > .5) & ~(onw & (ed > .03)), door, 9)
        for z in p.get('grooves', []): g = Z - z; door = np.where((np.abs(g) < np.abs(door)) & (A > .6) & (U > p['doors'][-1][0]), g, door)
        q = p['lids']; bon = np.maximum(np.maximum(q[0] + .10 * bow(A) - U, U - q[1] - .10 * (A / .7) ** 2), A - q[2]); lid = np.where((Z > top(A, U) - .05) & (U < s0[0] + .2), bon, 9)
        if len(q) > 3: bot = np.maximum(np.maximum(A - q[2], q[3] - U), q[4] - Z); bot = np.maximum(bot, Z - q[5]) if len(q) > 5 else bot; lid = np.where(U > q[3] - .3, bot, lid)
        t = p.get('tone'); tone = Z - t if t else far; tone = np.where(up, 9, tone) if t else tone; side1 = np.where(sidey & up, r3(ws - .058, rf - p.get('wtop', .050), bl, ht - .085), 9) if p.get('oneframe', 1) else gl
        return dict(glass=gl, seal=np.minimum(gl, side1) - .0125, inner=inside(A, U, Z), door=door, lid=lid, misc=far, tone=tone, stripe=far)
    none = lambda X, U, Z: np.full(np.broadcast(X, U, Z).shape, 9., F)
    return dict(WF=WF, WR=WR, WZ=WZ, RA=RA, OFF=L / 2, LEN=L, spec=p, top=top, side=side, nose=nose, tail=tail, screen=screen, hatch=hatch, gside=gside, cabin=cabin, shell=shell, inside=inside, fields=fields, bumper_f=none, bumper_r=none, bf=lambda v: {k: np.full(len(v), 9., F) for k in ('glass', 'seal', 'inner', 'door', 'lid', 'misc', 'tone', 'stripe')}, rw=rw)
