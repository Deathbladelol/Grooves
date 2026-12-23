// The lake surface, in metres, seconds and m/s2.
// Linear deep-water theory: every wavelength travels at its own speed, w^2 = k(g + s k^2), so long waves outrun short
// ones, rings spread into trains and a moving hull leaves a real V-shaped (Kelvin) wake. Solved exactly in Fourier space,
// so it can't blow up whatever the frame rate.
// Grid axes stay fixed to the lake while the boat turns: +y is where the boat points at heading 0, +x is to its right.
const GRAV = 9.81, TENSION = 7.3e-5;
class Pool {
  constructor(n, size) {
    this.n = n; this.size = size; this.dx = size / n; const N = n * n; this.c = [0, 0]; this.quiet = 1e9;
    for (const k of ['h', 'p', 'f', 'g', 'zr', 'zi']) this[k] = new Float32Array(N); this.out = new Float32Array(N * 4); this.tr = new Float32Array(n); this.ti = new Float32Array(n);
    this.cos = new Float32Array(n); this.sin = new Float32Array(n); for (let i = 0; i < n; i++) { this.cos[i] = Math.cos(2 * Math.PI * i / n); this.sin[i] = Math.sin(2 * Math.PI * i / n); }
    const b = Math.log2(n); this.rev = new Uint16Array(n); for (let i = 0; i < n; i++) { let r = 0; for (let j = 0; j < b; j++) if (i >> j & 1) r |= 1 << b - 1 - j; this.rev[i] = r; }
    this.k = new Float32Array(n); for (let i = 0; i < n; i++) this.k[i] = 2 * Math.PI / size * (i < n / 2 ? i : i - n);
    // waves fade out in a soft border, so nothing bounces off the edge of the grid
    this.edge = new Float32Array(N); this.hard = new Float32Array(N); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.min(i, j, n - 1 - i, n - 1 - j) / (n * .13); this.edge[j * n + i] = d >= 1 ? 1 : 1 - .3 * (1 - d) ** 2; this.hard[j * n + i] = d >= 1 ? 1 : 1 - .97 * (1 - d) ** 1.3; }
    this.tab = {};
  }
  table(q) { // how each wave turns over in q/60 s
    if (this.tab[q]) return this.tab[q]; const n = this.n, dt = q / 60, C = new Float32Array(n * n), A = new Float32Array(n * n), B = new Float32Array(n * n), km = Math.PI / this.dx;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = Math.hypot(this.k[i], this.k[j]), o = j * n + i; if (!k) { C[o] = .98; continue; } const w = Math.sqrt(k * (GRAV + TENSION * k * k)), d = Math.exp(-(.05 + .0022 * k * k) * dt - 3 * (k / km) ** 8 * dt * 8); C[o] = Math.cos(w * dt) * d; A[o] = k / w * Math.sin(w * dt) * d; B[o] = -w / k * Math.sin(w * dt) * d; }
    return this.tab[q] = { C, A, B };
  }
  line(re, im, at, st, sg) {
    const n = this.n, a = this.tr, b = this.ti, R = this.rev; for (let i = 0; i < n; i++) { const o = at + R[i] * st; a[i] = re[o]; b[i] = im[o]; }
    for (let m = 2; m <= n; m <<= 1) { const q = m >> 1, s = n / m; for (let j = 0; j < q; j++) { const c = this.cos[j * s], d = sg * this.sin[j * s]; for (let i = j; i < n; i += m) { const e = i + q, x = a[e] * c - b[e] * d, y = a[e] * d + b[e] * c; a[e] = a[i] - x; b[e] = b[i] - y; a[i] += x; b[i] += y; } } }
    for (let i = 0, o = at; i < n; i++, o += st) { re[o] = a[i]; im[o] = b[i]; }
  }
  fft(re, im, sg) { const n = this.n; for (let i = 0; i < n; i++) this.line(re, im, i * n, 1, sg); for (let i = 0; i < n; i++) this.line(re, im, i, n, sg); }
  // q/60 s forward while the window slides (sx, sy) metres over the lake
  step(q, sx, sy) {
    const n = this.n, N = n * n, { C, A, B } = this.table(q), h = this.h, p = this.p, zr = this.zr, zi = this.zi; this.fft(h, p, -1); const w = 1 / N;
    for (let j = 0; j < n; j++) { const J = (n - j) % n; for (let i = 0; i < n; i++) {
      const o = j * n + i, m = J * n + (n - i) % n, hr = (h[o] + h[m]) / 2, hi = (p[o] - p[m]) / 2, pr = (p[o] + p[m]) / 2, pi = (h[m] - h[o]) / 2;
      const ar = hr * C[o] + pr * A[o], ai = hi * C[o] + pi * A[o], br = pr * C[o] + hr * B[o], bi = pi * C[o] + hi * B[o], x = ar - bi, y = ai + br;
      if (sx || sy) { const t = this.k[i] * sx + this.k[j] * sy, c = Math.cos(t), s = Math.sin(t); zr[o] = (x * c - y * s) * w; zi[o] = (x * s + y * c) * w; } else { zr[o] = x * w; zi[o] = y * w; }
    } }
    this.fft(zr, zi, 1); const E = Math.hypot(sx, sy) > this.dx * .3 ? this.hard : this.edge; let top = 0; for (let o = 0; o < N; o++) { const e = E[o]; h[o] = zr[o] * e; p[o] = zi[o] * e; const a = Math.abs(h[o]); if (a > top) top = a; } this.top = top;
    // foam rides along and fades
    const f = this.f, g = this.g, keep = Math.exp(-q / 60 * .75), ux = sx / this.dx, uy = sy / this.dx; let any = 0;
    if (this.foamy) { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i + ux, y = j + uy, X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y; let v = 0; if (X >= 0 && Y >= 0 && X < n - 1 && Y < n - 1) { const o = Y * n + X; v = (f[o] * (1 - a) + f[o + 1] * a) * (1 - b) + (f[o + n] * (1 - a) + f[o + n + 1] * a) * b; } v *= keep; g[j * n + i] = v; if (v > any) any = v; } this.f = g; this.g = f; this.foamy = any > .01; }
    this.quiet = top < .0008 && !this.foamy ? this.quiet + q / 60 : 0;
  }
  // run f(cell, falloff, distance/r) over a round patch
  patch(x, y, r, f) {
    const n = this.n, u = (x - this.c[0]) / this.dx + n / 2, v = (y - this.c[1]) / this.dx + n / 2, m = r / this.dx * 2.6;
    for (let j = Math.max(0, Math.ceil(v - m)); j <= Math.min(n - 1, v + m); j++) for (let i = Math.max(0, Math.ceil(u - m)); i <= Math.min(n - 1, u + m); i++) { const s = ((i - u) ** 2 + (j - v) ** 2) * (this.dx / r) ** 2; f(j * n + i, Math.exp(-s), s); }
    this.quiet = 0;
  }
  foam(x, y, r, a) { this.foamy = true; const f = this.f; this.patch(x, y, r, (o, e) => { f[o] = Math.min(1, f[o] + a * e); }); }
  clear() { this.h.fill(0); this.p.fill(0); this.f.fill(0); this.foamy = false; this.quiet = 1e9; }
  pack() { const n = this.n, h = this.h, a = this.out, d = .5 / this.dx, f = this.f; a.fill(0); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const o = j * n + i, q = o * 4; a[q] = h[o]; a[q + 1] = (h[o + 1] - h[o - 1]) * d; a[q + 2] = (h[o + n] - h[o - n]) * d; a[q + 3] = f[o]; } return a; }
  at(x, y) { const n = this.n, u = (x - this.c[0]) / this.dx + n / 2, v = (y - this.c[1]) / this.dx + n / 2, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > n - 2 || j > n - 2) return 0; const o = j * n + i, a = u - i, b = v - j, h = this.h; return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + n] * (1 - a) + h[o + n + 1] * a) * b; }
}

// gunwale of the boat (photo y at photo x), the same on both sides of the bow at x = 300
const hullY = x => { if (x < 300) x = 600 - x; return x < 560 ? 480 : x < 1000 ? 480 + (x - 560) * .345 : 632 + (x - 1000) * .49; };
const hullR = a => CAM / (hullY(CX + a * FOC) - YH);              // how far the hull reaches at an angle off the bow

const water = {
  near: new Pool(128, 28), far: new Pool(64, 13), pos: [0, 0], t: 0, acc: 0, cost: 0, h: 0, hull: new Float32Array(128 * 128), hullH: null, dirty: true,
  // Light evening breeze: [wavelength m, steepness, direction off the grid's +y]
  wind: [[3.6, .026, 2.75], [2.5, .028, 3.3], [1.7, .028, 2.45], [1.15, .029, 3.6], [.78, .029, 2.95], [.53, .027, 2.2]].map(([l, s, d], i) => { const k = 2 * Math.PI / l; return { k, x: k * Math.sin(d), y: k * Math.cos(d), w: Math.sqrt(k * (GRAV + TENSION * k * k)), a: s / k, ph: i * 1.9 }; }),
  amb: new Float32Array(24), body: { z: 0, vz: 0, pitch: 0, vp: 0, roll: 0, vr: 0 },
  grid(X, D) { const c = Math.cos(this.h), s = Math.sin(this.h); return [X * c + D * s, D * c - X * s]; },
  pool(x, y) { // rings by the boat meet the hull; far ones get a window of their own that follows the lure
    if (Math.hypot(x, y) < 11) return this.near; const f = this.far; if (Math.hypot(x - f.c[0], y - f.c[1]) > 4) { if (f.quiet < 1 && f.held > 0) return null; f.clear(); f.c = [x, y]; } return f;
  },
  // something hits the water: a crater with a raised rim that then collapses
  hit(X, D, amp = 1, r = .36 + .1 * amp) { const [x, y] = this.grid(X, D), P = this.pool(x, y); if (!P) return; const h = P.h, A = .19 * amp; P.patch(x, y, r, (o, e, s) => { h[o] -= A * (1 - s) * e; }); if (amp > .8) P.foam(x, y, r * .8, .3 * amp); this.dirty = true; },
  // something pushes down on the surface as it swims or is dragged along
  push(X, D, force, dt, r = .34) { const [x, y] = this.grid(X, D), P = this.pool(x, y); if (!P) return; const p = P.p; P.patch(x, y, r, (o, e) => { p[o] -= force * dt * e; }); },
  breeze(x, y) { let h = 0; const A = this.amb; for (let i = 0; i < 24; i += 4) h += A[i + 3] * Math.sin(A[i] * x + A[i + 1] * y + A[i + 2]); return h; },
  height(X, D) { const [x, y] = this.grid(X, D); return this.breeze(x, y) + this.near.at(x, y) + (this.far.quiet < 2 ? this.far.at(x, y) : 0); },
  shape() { // where the hull sits on the grid
    if (this.hullH !== null && Math.abs(this.hullH - this.h) < .008) return; this.hullH = this.h; const { n, dx } = this.near, H = this.hull;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i - n / 2) * dx, y = (j - n / 2) * dx, r = Math.hypot(x, y); let v = 0; if (r < 9) { let a = Math.atan2(x, y) - this.h; a = Math.atan2(Math.sin(a), Math.cos(a)); v = clamp((hullR(a) - r) / .5 + .3); } H[j * n + i] = v; }
  },
  step(dt, o) { // o: heading, speed, accel, turn, lean, follow (the lure)
    // slower phones step every other frame
    this.h = o.h; this.acc = Math.min(this.acc + dt * 60, 3.99); const q = Math.floor(this.acc); if (q < (this.cost > 4 ? 2 : 1)) return; const t0 = performance.now(); this.acc -= q; const T = q / 60; this.t += T;
    const U = o.speed, sx = Math.sin(o.h) * U * T, sy = Math.cos(o.h) * U * T; this.pos[0] += sx; this.pos[1] += sy;
    const gust = 1 + .3 * Math.sin(this.t * .11) + .2 * Math.sin(this.t * .29 + 1);
    this.wind.forEach((w, i) => { const blur = Math.exp(-(((w.x * sx + w.y * sy) * .5) ** 2)); this.amb.set([w.x, w.y, (w.x * this.pos[0] + w.y * this.pos[1] - w.w * this.t + w.ph) % (2 * Math.PI), w.a * gust * blur], i * 4); });
    // the boat floats: each corner is lifted by the water under it
    const b = this.body, bw = -.487, at = (a, r) => { const [x, y] = this.grid(r * Math.sin(a), r * Math.cos(a)); return this.breeze(x, y) + .5 * this.near.at(x, y); };
    const F = at(bw, 8.6), S = at(bw + Math.PI, 2.2), L = at(bw - 1.1, 5.6), Rr = at(bw + 1.1, 5.6), mean = (F + S + L + Rr) / 4;
    const lift = Math.min(1, U / 9); b.vz += (11 * (mean + lift * .05 - b.z) - 2.6 * b.vz) * T; b.vp += (13 * ((F - S) / 10 + o.accel * .02 + lift * .012 - b.pitch) - 2.4 * b.vp) * T; b.vr += (10 * ((Rr - L) / 7 - o.turn * .05 - o.lean - b.roll) - 1.9 * b.vr) * T;
    b.z += b.vz * T; b.pitch += b.vp * T; b.roll += b.vr * T;
    // ...and pushes back: bobbing sends out rings, speed digs a wake
    const P = this.near, H = this.hull, p = P.p, h = P.h; this.shape(); const press = GRAV * (.075 * Math.min(1, U / 5) * (1 + U * U * .013) + .9 * (mean - b.z) - .02 * b.vz) * T, damp = Math.pow(.93, q);
    for (let k = 0; k < H.length; k++) if (H[k]) { const m = H[k]; p[k] -= press * m; if (m > .6) { h[k] *= damp; p[k] *= damp; } }
    if (U > 3) { for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const a = o.h + (sd < 0 ? bw - .35 - i * .42 : bw + .35 + i * .42), r = hullR(a - o.h) + .12; P.foam(r * Math.sin(a), r * Math.cos(a), .3, Math.min(.7, U * .035) * (.4 + Math.random() * .5)); } }
    P.step(q, sx, sy);
    const f = this.far; f.held = o.follow && range(o.follow) > 11 ? 1 : 0; if (f.held) { const [x, y] = this.grid(o.follow.X, o.follow.D); let mx = x - f.c[0], my = y - f.c[1]; if (Math.hypot(mx, my) > 4) { f.clear(); f.c = [x, y]; mx = my = 0; } if (f.quiet < 2) f.step(q, mx, my); f.c = [x, y]; } else { if (U) { f.c[0] -= sx; f.c[1] -= sy; } if (f.quiet < 2) f.step(q, 0, 0); }
    this.dirty = true; this.cost += (Math.min(30, performance.now() - t0) - this.cost) * .05;
  }
};
