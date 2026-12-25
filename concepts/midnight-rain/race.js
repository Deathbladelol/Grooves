// The course, the line the rivals drive, how they think, and who is in front.
import { Car, knock } from './drive.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function makeCourse(city, W) {
  const P = city.loop, n = P.length, st = city.loopLen / n, N = i => ((i % n) + n) % n, C = P.map((p, i) => { const a = P[N(i - 2)], b = P[N(i + 2)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: p[0], y: p[1], tx: (b[0] - a[0]) / d, ty: (b[1] - a[1]) / d, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; });
  for (const c of C) { let l = 0, r = 0; while (l < 8 && W.dist(c.x - c.ty * l, c.y + c.tx * l, 1) > 1.5) l += .25; while (r < 8 && W.dist(c.x + c.ty * r, c.y - c.tx * r, 1) > 1.5) r += .25; c.l = Math.max(0, l - .5); c.r = Math.max(0, r - .5); c.o = 0; }
  // the shortest smooth way round: every point is pulled between its neighbours, near ones and far ones, but stays on the road
  for (const [k, m] of [[24, 260], [12, 260], [6, 200], [3, 120]]) for (let q = 0; q < m; q++) for (let i = 0; i < n; i++) { const c = C[i], a = C[N(i - k)], b = C[N(i + k)], mx = (a.x - a.ty * a.o + b.x - b.ty * b.o) / 2 - c.x, my = (a.y + a.tx * a.o + b.y + b.tx * b.o) / 2 - c.y; c.o += (clamp(-mx * c.ty + my * c.tx, -c.r, c.l) - c.o) * .6; }
  const X = i => { const c = C[N(i)]; return [c.x - c.ty * c.o, c.y + c.tx * c.o]; }; for (let i = 0; i < n; i++) { const a = X(i - 4), b = X(i), c = X(i + 4), h1 = Math.atan2(b[1] - a[1], b[0] - a[0]), h2 = Math.atan2(c[1] - b[1], c[0] - b[0]); C[i].k = wrap(h2 - h1) / ((Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2); }
  const K = C.map((_, i) => { let s = 0; for (let j = -3; j <= 3; j++) s += C[N(i + j)].k; return s / 7; }); K.forEach((k, i) => { C[i].k = k; });
  const S = { C, n, st, len: city.loopLen, N, pace: null };
  // how fast each bit can be taken with this much grip, braking in time for the next bend
  S.speeds = (mu = .95, brake = 7) => { const v = C.map(c => Math.min(66, Math.sqrt(mu * 9.81 / Math.max(Math.abs(c.k), .0012)))); for (let q = 0; q < 2; q++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[N(i + 1)] ** 2 + 2 * brake * st)); return v; };
  // nearest point, looking only near where the car last was
  S.find = (x, y, from = -1) => { let b = 0, bd = 1e9; const lo = from < 0 ? 0 : from - 14, hi = from < 0 ? n : from + 15; for (let i = lo; i < hi; i++) { const c = C[N(i)], d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < bd) { bd = d; b = N(i); } } if (from >= 0 && bd > 900) return S.find(x, y); const c = C[b]; return { i: b, s: b * st + (x - c.x) * c.tx + (y - c.y) * c.ty, o: -(x - c.x) * c.ty + (y - c.y) * c.tx, d: Math.sqrt(bd) }; };
  S.at = s => { const f = ((s / st) % n + n) % n, i = f | 0, k = f - i, a = C[i], b = C[N(i + 1)]; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, tx: a.tx, ty: a.ty, a: a.a, i }; };
  return S;
}
// one rival. skill sets how much of the grip they use; they hold a line, look for a gap, and make small mistakes
export class Rival {
  constructor(car, course, o) { Object.assign(this, { car, T: course, skill: 1, side: 0, off: 0, i: -1, stuck: 0, mood: Math.random() * 9, inp: { gas: 0, brake: 0, steer: 0, hand: 0 } }, o); this.V = course.speeds(.93 * this.skill ** 2, 6.6 * this.skill); }
  think(dt, cars, pull) {
    const c = this.car, T = this.T, px = c.x, py = -c.z, f = T.find(px, py, this.i); this.i = f.i; this.s = f.s; this.mood += dt; const V = Math.max(c.u, 0), p = T.C[f.i];
    // room on the left and right of the car ahead
    let want = 0, slow = 1; for (const o of cars) { if (o === c || o.gone) continue; const dx = o.x - px, dy = c.z - o.z, along = dx * p.tx + dy * p.ty, across = -dx * p.ty + dy * p.tx; if (along < -4 || along > 9 + V * .62) continue; const closing = V - Math.max(o.u, 0); if (Math.abs(across) < 2.3 && along > 3) { if (closing > -1.2) { const lineAt = f.o + across, L = p.l - lineAt, R = p.r + lineAt; want = (L > R ? 1 : -1) * 2.7 + across; if (along < 7 + closing * .9 && Math.abs(across) < 1.7) slow = Math.min(slow, clamp((Math.max(o.u, 0) + (along - 5.2) * 1.4) / Math.max(V, 5), .2, 1)); } } else if (Math.abs(across) < 2.5 && along <= 3) want -= Math.sign(across || 1) * 1.1; }
    this.off += clamp(want - this.off, -dt * 3.4, dt * 3.4); const wob = Math.sin(this.mood * .37 + this.skill * 40) * .35;
    const la = 5.5 + V * .36, j = T.N(f.i + Math.round(la / T.st)), t = T.C[j], o = clamp(t.o + this.off + wob, -t.r, t.l), tx = t.x - t.ty * o - px, ty = t.y + t.tx * o - py, h = wrap(Math.atan2(ty, tx) - c.a), D = Math.hypot(tx, ty), delta = Math.atan(2 * 2.45 * Math.sin(h) / D) - c.beta * .25, lock = Math.min(.56, Math.atan(2.45 * 1.16 * 9.81 * 1.05 / Math.max(V * V, 1)) + .135);
    const I = this.inp; I.steer = clamp(delta / lock * 1.15, -1, 1); const g = this.V[T.N(f.i + Math.round(V * .10 / T.st))] * slow * pull, e = g - V; I.gas = clamp(e * .5 + .25, 0, 1) * (1 - clamp(Math.abs(c.beta) * 2 - .3, 0, .7)); I.brake = clamp(-e * .22 - .12, 0, 1); I.hand = 0; if (I.brake > .05) I.gas = 0; if (Math.abs(h) > 1.9 && V < 5) { I.gas = 0; I.brake = 1; I.steer *= -1; }
    // help from the marshals after getting stuck
    if (Math.abs(c.u) < 2 && this.go) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2); if (this.stuck > 3.2) { this.stuck = 0; const q = T.C[f.i]; c.place(q.x, q.y, q.a); c.u = 6; }
    return I;
  }
}
// places, laps and times for everyone in a race
export class Race {
  constructor(course, cars, laps, start) { Object.assign(this, { T: course, laps, start, t: 0, list: cars.map((car, k) => ({ car, k, i: -1, lap: 0, last: null, dist: 0, laps: [], done: 0, t0: 0 })) }); for (const e of this.list) { const f = course.find(e.car.x, -e.car.z); e.i = f.i; e.last = this.rel(f.s); e.lap = e.last > course.len / 2 ? 0 : 1; e.dist = this.total(e); } this.order = [...this.list].sort((a, b) => b.dist - a.dist); this.order.forEach((e, i) => { e.pos = i + 1; }); }
  rel(s) { const L = this.T.len; return ((s - this.start) % L + L) % L; } total(e) { return (e.lap - 1) * this.T.len + e.last; }
  step(dt) { this.t += dt; const L = this.T.len; for (const e of this.list) { const f = this.T.find(e.car.x, -e.car.z, e.i); e.i = f.i; const s = this.rel(f.s); if (e.last > L * .75 && s < L * .25) { e.lap++; if (e.lap > 1 && !e.done && e.lap - 1 > e.laps.length) { e.laps.push(this.t - e.t0); e.t0 = this.t; if (e.laps.length >= this.laps) e.done = this.t; e.crossed = 1; } } else if (e.last < L * .25 && s > L * .75) e.lap--; e.last = s; if (!e.done) e.dist = this.total(e); const q = this.T.C[f.i]; e.wrong = Math.cos(e.car.a) * q.tx + Math.sin(e.car.a) * q.ty < -.3; } this.order.sort((a, b) => a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.dist - a.dist); this.order.forEach((e, i) => { e.pos = i + 1; }); }
}
export { knock, Car };
