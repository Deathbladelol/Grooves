// How a car moves. Plan view: x east, y north, heading a (0 = east, turning left is positive). The picture's z is minus y.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, G = 9.81, L = 2.45, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const HALF = 2.12, WIDE = .86;
// Where you can drive: distance to the nearest kerb or wall, from a picture. ch 0 is the open city, ch 1 only the race course
export function makeGround(edge, wet, box) {
  const { w, h, d } = edge, sx = w / box[2], sy = h / box[3], g = { d: 0, nx: 0, ny: 0 }, at = (i, j, c) => (d[(j * w + i) * 4 + c] - 128) / 16;
  const dist = (x, y, ch = 0) => { const u = clamp((x - box[0]) * sx - .5, 0, w - 2), v = clamp((y - box[1]) * sy - .5, 0, h - 2), i = u | 0, j = v | 0, f = u - i, k = v - j, a = at(i, j, ch), b = at(i + 1, j, ch), c = at(i, j + 1, ch), e = at(i + 1, j + 1, ch); g.nx = ((b - a) * (1 - k) + (e - c) * k) * sx; g.ny = ((c - a) * (1 - f) + (e - b) * f) * sy; return g.d = (a * (1 - f) + b * f) * (1 - k) + (c * (1 - f) + e * f) * k; };
  // how deep the water stands here, 0 to 1, the same puddles the road shader draws
  const tap = (x, z, k, o) => { const u = x / k + o, v = z / k + o; return wet.d[(((v - Math.floor(v)) * wet.h | 0) * wet.w + ((u - Math.floor(u)) * wet.w | 0)) * 4] / 255; };
  const puddle = (x, y) => { if (!wet || dist(x, y, 0) < -.05) return 0; const e = clamp((.75 - dist(x, y, 0)) / .65, 0, 1), t = clamp((tap(x, -y, 34, 0) * .8 + tap(x, -y, 9.7, .37) * .2 + e * e * (3 - 2 * e) * .30 - .56) / .14, 0, 1); return t * t * (3 - 2 * t) * (W.level ?? 1); };
  // how high the ground is: pavements stand 15 cm above the road
  const up = (x, y) => { const a = g.nx, b = g.ny, d = dist(x, y, 0); g.nx = a; g.ny = b; return .15 * clamp((.06 - d) / .12, 0, 1); };
  const W = { raw: dist, dist, puddle, up, g, level: 1, gates: [], ends: [] };
  // for the open city with people on foot: closed shutters and the ends of the map are walls too. own: the car that asks, whose middle says which side of a shutter it is on
  W.city = (x, y, ch = 0, own) => { let d = dist(x, y, ch); for (const e of W.ends) { const a = x - e[0], b = y - e[1]; if (Math.abs(a) > 14 || Math.abs(b) > 14 || Math.abs(-a * e[3] + b * e[2]) > 13) continue; const k = -(a * e[2] + b * e[3]) - .7; if (k < d) { d = k; g.nx = -e[2]; g.ny = -e[3]; } } for (const p of W.gates) { if (!p.shut()) continue; const q = p.local(x, y), D = p.k.door; if (q[0] < D[0] - .5 || q[0] > D[1] + .5 || q[1] < -3 || q[1] > p.depth) continue; const inn = own ? p.local(own.x, -own.z)[1] > 0 : q[1] > 0, k = inn ? q[1] - .15 : -q[1] - .1; if (k < d) { d = k; const s = inn ? 1 : -1; g.nx = p.n[0] * s; g.ny = p.n[1] * s; } } return g.d = d; };
  return W;
}
const GEARS = [0, 3.35, 2.12, 1.52, 1.17, .94], FINAL = 4.1, RAD = .312, RED = 8200;
const torque = r => { const t = r / 1000; return t < 1 ? .5 : t < 5.2 ? .62 + .38 * Math.sin((t - 1) / 4.2 * Math.PI / 2) : t < 7.2 ? 1 - .03 * (t - 5.2) : Math.max(0, .94 - .42 * (t - 7.2)); };
export class Car {
  constructor(o = {}) { Object.assign(this, { model: 'coupe', x: 0, y: 0, z: 0, a: 0, u: 0, v: 0, r: 0, steer: 0, spin: 0, pitch: 0, roll: 0, lift: 0, rpm: 900, gear: 1, thr: 0, brk: 0, hand: 0, cut: 0, mass: 1180, power: 1, grip: 1, assist: 1, lights: [1, .5, 0, 1], ax: 0, ay: 0, slip: 0, wetness: 0, beta: 0, hit: 0, scrape: 0, wy: [0, 0, 0, 0], vp: 0, vr: 0, auto: true, wheelspin: 0 }, o); }
  get speed() { return Math.hypot(this.u, this.v); } get mph() { return Math.abs(this.u) * 2.23694; }
  place(x, y, a) { Object.assign(this, { x, z: -y, a, u: 0, v: 0, r: 0, steer: 0, gear: 1, rpm: 900, pitch: 0, roll: 0, thr: 0, brk: 0, hit: 0, ax: 0, ay: 0, cut: 0, back: false }); }
  // i: { gas 0-1, brake 0-1, steer -1 to 1 (left is plus), hand 0-1, up, down }
  step(dt, i, W, ch = 0) {
    const m = this.mass, A = this.assist; let { u, v, r } = this; const V = Math.abs(u), px = this.x, py = -this.z, ca = Math.cos(this.a), sa = Math.sin(this.a);
    // brake past a standstill to reverse
    let gas = i.gas, brk = i.brake; if (this.back) { if (i.gas > .1 && u > -1.5) this.back = false; else { gas = i.brake; brk = i.gas; } } else if (i.brake > .1 && i.gas < .1 && u < .6) { this.back = true; gas = i.brake; brk = 0; }
    // water under the front and the rear wheels
    const wf = W.puddle(px + ca * 1.25, py + sa * 1.25), wr = W.puddle(px - ca * 1.2, py - sa * 1.2), aq = .10 + .30 * clamp((V - 12) / 30, 0, 1), mu = 1.16 * this.grip, muf = mu * (1 - aq * wf), mur = mu * (1.03 - aq * wr); this.wetness = (wf + wr) / 2;
    // steering: the faster, the less lock, never far past what the front tyres can use
    const beta = V > 3 ? Math.atan2(v, V) : 0, lock = Math.min(.56, Math.atan(L * mu * G * 1.05 / Math.max(V * V, 1)) + .135), want = clamp(i.steer * lock + (u > 3 ? beta * (.35 + .4 * A) : 0), -.62, .62), rate = 5.2 - 2.4 * clamp(V / 45, 0, 1); this.steer += clamp(want - this.steer, -rate * dt, rate * dt); const D = this.steer;
    // weight moves back when you accelerate, forward when you brake
    const tr = clamp(m * this.ax * .50 / L, -m * G * .22, m * G * .22), Nf = m * G * .5 - tr, Nr = m * G * .5 + tr;
    // engine and gearbox
    const ratio = this.back ? 3.2 : GEARS[this.gear], wheel = Math.abs(u) / RAD * ratio * FINAL * 9.549; this.cut = Math.max(0, this.cut - dt); const free = 900 + gas * 5200 * clamp(1 - V / 9, 0, 1); this.rpm += (Math.max(900, wheel * (1 + this.wheelspin * .35), free * (this.gear === 1 || this.back ? 1 : 0)) - this.rpm) * Math.min(1, dt * 14);
    if (!this.back && this.cut <= 0) { if (this.auto) { const lo = this.gear > 1 ? wheel * GEARS[this.gear - 1] / ratio : 0; if (wheel > (gas > .7 ? 7700 : 5200) && this.gear < 5 && this.wheelspin < .4) { this.gear++; this.cut = .17; this.shifted = 1; } else if (this.gear > 1 && lo < (gas > .7 ? 6900 : 3900)) { this.gear--; this.cut = .10; this.shifted = -1; } } else { if (i.up && this.gear < 5) { this.gear++; this.cut = .15; this.shifted = 1; } else if (i.down && this.gear > 1 && wheel * GEARS[this.gear - 1] / ratio < 8900) { this.gear--; this.cut = .09; this.shifted = -1; } } }
    let F = 0; if (this.cut <= 0) F = gas * 252 * this.power * torque(Math.max(this.rpm, wheel)) * ratio * FINAL / RAD * .9 * (wheel > RED + 300 ? 0 : 1); if (this.back) F *= -.55 * clamp(1 - V / 11, 0, 1); if (gas < .05 && V > 1) F -= Math.sign(u) * Math.min(900, 60 * V) * ratio * .55;
    const lim = mur * Nr; let k = Math.abs(F) / lim; if (A > .5 && k > .92 && !i.hand) { F *= .92 / k; k = .92; } const sp = clamp(k - 1, 0, 1); this.wheelspin += (sp - this.wheelspin) * Math.min(1, dt * 9); if (k > 1) F = Math.sign(F) * lim * (1 - .18 * sp);
    // brakes: 58 percent at the front, with anti-lock
    const sgn = clamp(u / .6, -1, 1), Bf = brk * muf * Nf * .96 * sgn, Br = Math.min(brk * mur * Nr * .80, lim * .85) * sgn, Hb = i.hand * lim * .62 * sgn; let Fxr = F - Br - Hb; Fxr = clamp(Fxr, -lim, lim);
    // sideways grip: rises with slip angle, then falls away
    const U = Math.max(V, 3), af = Math.atan2(v + 1.225 * r, U) - D * (u >= -.2 ? 1 : -1), ar = Math.atan2(v - 1.225 * r, U), kf = Math.sqrt(Math.max(.12, 1 - (Bf / (muf * Nf)) ** 2)), kr = Math.sqrt(Math.max(.16, 1 - (Fxr / lim) ** 2)) * (1 - .45 * i.hand) * (1 - .30 * sp), curve = (s, b, c) => Math.sin(c * Math.atan(b * s)), Fyf = -muf * Nf * kf * curve(af, 11.5, 1.38), Fyr = -mur * Nr * kr * curve(ar, 13.5, 1.32);
    const drag = .42 * u * V + 170 * sgn + this.wetness * V * 9 * sgn, fx = Fxr - (Bf + 0) - drag - Fyf * Math.sin(D), fy = Fyr + Fyf * Math.cos(D), ax = fx / m, ay = fy / m; let du = ax + v * r, dv = ay - u * r, dr = (Fyf * Math.cos(D) * 1.225 - Fyr * 1.225) / (m * 1.5);
    dr -= r * (.5 + 1.1 * A) * (i.hand ? .4 : 1); if (A > 0 && V > 8 && !i.hand && r * beta < 0) dr -= clamp(Math.abs(beta) - .20, 0, .6) * Math.sign(r) * 9 * A; // holds a slide before it becomes a spin
    u += du * dt; v += dv * dt; r += dr * dt; if (gas < .05 && brk < .05 && !i.hand && Math.abs(u) < .25) u *= 1 - Math.min(1, dt * 6); if ((brk > .05 || i.hand) && Math.abs(u) < .5) { u *= 1 - Math.min(1, dt * 12); }
    // at walking pace the wheels simply roll where they point
    const s = clamp((V - 1.2) / 3.2, 0, 1), rk = u * Math.tan(D) / L; r = rk + (r - rk) * s; const vk = r * 1.225; v = vk + (v - vk) * s;
    this.u = u; this.v = v; this.r = r; this.ax += (ax - this.ax) * Math.min(1, dt * 10); this.ay += (ay - this.ay) * Math.min(1, dt * 10); this.slip = V > 4 ? Math.max(clamp((Math.abs(ar) - .13) * 4, 0, 1), sp * .8, i.hand * .7 * clamp(V / 10, 0, 1), clamp((Math.abs(af) - .22) * 3, 0, 1) * .6) : sp * .6; this.beta = beta; this.thr = gas; this.brk = brk; this.hand = i.hand;
    this.a = wrap(this.a + r * dt); const c = Math.cos(this.a), q = Math.sin(this.a); this.x += (u * c - v * q) * dt; this.z -= (u * q + v * c) * dt; this.spin += u / RAD * (1 + this.wheelspin * .8) * dt * -1; this.touch(W, ch, dt);
  }
  // body movement on its springs, and the lamps
  settle(dt) { const wp = clamp(-this.ax * .0040, -.030, .034), wr = clamp(-this.ay * .0052, -.052, .052), k = 130, d = 15; this.vp += ((wp - this.pitch) * k - this.vp * d) * dt; this.pitch += this.vp * dt; this.vr += ((wr - this.roll) * k - this.vr * d) * dt; this.roll += this.vr * dt; const V = Math.abs(this.u); this.lift = Math.sin(this.x * 1.7) * Math.sin(this.z * 1.3) * .006 * clamp(V / 20, 0, 1); this.lights[1] = this.brk > .05 && !this.back || this.hand > .3 ? 1.6 : .5; this.lights[2] = this.back ? 1 : 0; this.hit = Math.max(0, this.hit - dt * 2.5); this.scrape = Math.max(0, this.scrape - dt * 6); }
  push(nx, ny, rx, ry, e, f) { // a knock at point r from the middle, along n
    const c = Math.cos(this.a), s = Math.sin(this.a); let vx = this.u * c - this.v * s, vy = this.u * s + this.v * c; const m = this.mass, I = m * 1.5, pvx = vx - this.r * ry, pvy = vy + this.r * rx, vn = pvx * nx + pvy * ny; if (vn >= 0) return 0; const rn = rx * ny - ry * nx, j = -(1 + e) * vn / (1 / m + rn * rn / I), tx = -ny, ty = nx, vt = pvx * tx + pvy * ty, rt = rx * ty - ry * tx, jt = clamp(-vt / (1 / m + rt * rt / I), -f * j, f * j); this.kick(nx * j + tx * jt, ny * j + ty * jt, rx, ry); return -vn;
  }
  kick(jx, jy, rx, ry) { const c = Math.cos(this.a), s = Math.sin(this.a); this.u += (jx * c + jy * s) / this.mass; this.v += (-jx * s + jy * c) / this.mass; this.r = clamp(this.r + (rx * jy - ry * jx) / (this.mass * 1.5), -3.5, 3.5); }
  touch(W, ch, dt) {
    const c = Math.cos(this.a), s = Math.sin(this.a), g = W.g; if (W.dist(this.x, -this.z, ch) > 2.6) return; let worst = 0, wx = 0, wy = 0; const len = this.len || HALF, wide = this.wide || WIDE;
    for (const [f, l] of [[len, wide], [len, -wide], [-len, wide], [-len, -wide], [0, wide], [0, -wide]]) { const rx = f * c - l * s, ry = f * s + l * c, d = W.dist(this.x + rx, -this.z + ry, ch); if (d >= 0) continue; const n = Math.hypot(g.nx, g.ny) || 1, nx = g.nx / n, ny = g.ny / n, k = this.push(nx, ny, rx, ry, .12, .16); if (k > .8) { this.hit = Math.max(this.hit, clamp(k / 12, 0, 1)); this.bump = Math.max(this.bump || 0, k); } if (Math.abs(this.u) > 4) { this.scrape = 1; this.at = [this.x + rx, -this.z + ry]; } if (-d > worst) { worst = -d; wx = nx; wy = ny; } }
    if (worst > 0) { this.x += wx * Math.min(worst, .6); this.z -= wy * Math.min(worst, .6); }
  }
}
// two cars against each other: three discs along each car
export function knock(a, b) {
  const dx = b.x - a.x, dy = a.z - b.z; if (dx * dx + dy * dy > 27) return 0; const ca = Math.cos(a.a), sa = Math.sin(a.a), cb = Math.cos(b.a), sb = Math.sin(b.a); let best = 0, B; const la = (a.len || HALF) - .9, lb = (b.len || HALF) - .9;
  for (const f of [-la, 0, la]) for (const h of [-lb, 0, lb]) { const ex = dx + h * cb - f * ca, ey = dy + h * sb - f * sa, d = Math.hypot(ex, ey), o = 1.78 - d; if (o > best) { best = o; B = [ex / (d || 1), ey / (d || 1), f * ca + ex / 2, f * sa + ey / 2, h * cb - ex / 2, h * sb - ey / 2]; } }
  if (!best) return 0; const [nx, ny, ax, ay, bx, by] = B, ma = a.fixed ? 1e6 : a.mass, mb = b.fixed ? 1e6 : b.mass, t = ma + mb; a.x -= nx * best * mb / t; a.z += ny * best * mb / t; b.x += nx * best * ma / t; b.z -= ny * best * ma / t;
  const vel = (c, C, S, rx, ry) => [c.u * C - c.v * S - c.r * ry, c.u * S + c.v * C + c.r * rx], [ux, uy] = vel(a, ca, sa, ax, ay), [vx, vy] = vel(b, cb, sb, bx, by), vn = (vx - ux) * nx + (vy - uy) * ny; if (vn >= 0) return 0; const ra = ax * ny - ay * nx, rb = bx * ny - by * nx, j = -1.25 * vn / (1 / ma + 1 / mb + ra * ra / (ma * 1.5) + rb * rb / (mb * 1.5)); if (!a.fixed) a.kick(-nx * j, -ny * j, ax, ay); if (!b.fixed) b.kick(nx * j, ny * j, bx, by); const k = clamp(-vn / 12, 0, 1); for (const q of [a, b]) { q.hit = Math.max(q.hit, k); q.bump = Math.max(q.bump || 0, -vn); q.at = [a.x + ax, -a.z + ay]; } return -vn;
}
