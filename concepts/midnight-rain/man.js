// Anyone on foot: how they move, what stops them, how they are hurt, and how they think when they are out to get you.
// Everything here works in the plan: x east, y north. The picture's z is minus y.
import { GUNS } from './guns.js';
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];
// lamp posts, railings and boxes: too small for the map of distances
export class Posts {
  constructor(city) { this.g = new Map(); const add = (x, y, r, kind) => { const k = Math.floor(x / 4) + ',' + Math.floor(y / 4); (this.g.get(k) || this.g.set(k, []).get(k)).push([x, y, r, kind]); }; for (const p of city.poles) add(p[0], p[1], .15, 0); for (const s of city.signals) add(s[0], s[1], .15, 0); for (const r of city.rails) for (let i = 0; i < r.length; i++) { add(r[i][0], r[i][1], .07, 1); if (i) add((r[i][0] + r[i - 1][0]) / 2, (r[i][1] + r[i - 1][1]) / 2, .07, 1); } for (const p of city.props) if (p[0] === 'utility_box_01') add(p[1], p[2], .42, 0); else if (p[0] === 'metal_trash_can') add(p[1], p[2], .3, 0); }
  near(x, y, r, f) { const a = Math.floor((x - r) / 4), b = Math.floor((x + r) / 4), c = Math.floor((y - r) / 4), d = Math.floor((y + r) / 4); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const l = this.g.get(i + ',' + j); if (l) for (const p of l) f(p); } }
}
export class Man {
  constructor(C, kind, x, y, a = 0, o = {}) { Object.assign(this, C.w.people.make(kind), { C, vx: 0, vy: 0, hp: 100, armour: 0, down: 0, hop: 0, r: .3, kindOf: 'man', s: { speed: 0 } }, o); this.x = x; this.z = -y; this.a = a; this.y = C.up(x, y); }
  get py() { return -this.z; } get dead() { return this.hp <= 0; } get up() { return this.hp > 0 && this.fall < .05 && !this.gone; } get speed() { return Math.hypot(this.vx, this.vy); }
  put(x, y, a) { this.x = x; this.z = -y; if (a !== undefined) this.a = a; this.vx = this.vy = 0; this.y = this.C.up(x, y); }
  // wx, wy: the speed they want. face: where they look, else where they go
  step(dt, wx = 0, wy = 0, face, turn = 9) {
    const C = this.C, s = this.s; this.flash = Math.max(0, (this.flash || 0) - dt * 4); if (this.fall > 0 || this.down > 0 || this.hp <= 0) return this.lie(dt);
    const k = 1 - Math.exp(-dt * 10); this.vx += (wx - this.vx) * k; this.vy += (wy - this.vy) * k; const v = this.speed, go = Math.atan2(this.vy, this.vx), f = face ?? (v > .25 ? go : this.a), d = wrap(f - this.a), t = clamp(d * 9, -turn, turn); s.turn = clamp(-t / 5, -1, 1); this.a = wrap(this.a + clamp(d, -Math.abs(t) * dt, Math.abs(t) * dt));
    this.x += this.vx * dt; this.z -= this.vy * dt; this.walls(); this.things(dt); const rel = wrap(go - this.a); s.speed = v < .08 ? 0 : v; s.back = v > .1 && Math.abs(rel) > 1.9; s.side = v < .1 ? 0 : s.back ? wrap(rel + Math.PI) : rel;
    if (this.hop > 0) this.hop -= dt; s.air = this.hop > .06 ? 1 : 0; const g = C.up(this.x, this.py) + (this.hop > 0 ? Math.sin(clamp(this.hop / .42, 0, 1) * Math.PI) * .62 : 0); this.y += (g - this.y) * Math.min(1, dt * 16);
  }
  walls() { const W = this.C.W, g = W.g; for (let i = 0; i < 2; i++) { const d = W.city(this.x, this.py, 2); if (d >= this.r) return; const n = Math.hypot(g.nx, g.ny) || 1, nx = g.nx / n, ny = g.ny / n, q = Math.min(this.r - d, .5); this.x += nx * q; this.z -= ny * q; const v = this.vx * nx + this.vy * ny; if (v < 0) { this.vx -= v * nx; this.vy -= v * ny; } this.wall = 1; } }
  things(dt) {
    const C = this.C, x = this.x, y = this.py; C.posts.near(x, y, .8, p => { const dx = this.x - p[0], dy = this.py - p[1], d = Math.hypot(dx, dy), R = p[2] + this.r; if (d >= R) return; if (p[3]) { if (this.hop <= 0 && this.speed > .6) this.hop = .42; return; } this.x = p[0] + dx / (d || 1) * R; this.z = -(p[1] + dy / (d || 1) * R); });
    for (const c of C.close) { const dx = this.x - c.x, dy = this.py + c.z, co = Math.cos(c.a), si = Math.sin(c.a), a = dx * co + dy * si, b = -dx * si + dy * co, l = c.len + this.r * .8, w = c.wide + this.r * .8; if (Math.abs(a) >= l || Math.abs(b) >= w || c === this.free) continue; const V = c.speed, to = a * c.u + b * c.v; if (V > 3.4 && to > 0) { this.struck(c, V); return; } const ea = l - Math.abs(a), eb = w - Math.abs(b); let na = 0, nb = 0; if (ea < eb) na = Math.sign(a) * ea; else nb = Math.sign(b) * eb; this.x += na * co - nb * si; this.z -= na * si + nb * co; }
  }
  // hit by a car
  struck(c, V) { const co = Math.cos(c.a), si = Math.sin(c.a), vx = c.u * co - c.v * si, vy = c.u * si + c.v * co; this.C.struck(this, c, V); this.hurt(Math.max(0, (V - 3) * (this.hero ? 4 : 7.5)), 'car', c); this.knock(vx * .82, vy * .82, 1.2 + V * .07); if (V > 7) c.bump = Math.max(c.bump || 0, 1.5); c.u *= .985; }
  knock(vx, vy, t) { this.vx = vx; this.vy = vy; this.down = Math.max(this.down, t); this.fall = Math.max(this.fall, .02); const a = Math.atan2(vy, vx); this.way = wrap(a - this.a - 0); this.s.act = null; this.s.hold = null; this.s.aim = 0; }
  lie(dt) { const k = Math.exp(-dt * 2.6); this.vx *= k; this.vy *= k; this.x += this.vx * dt; this.z -= this.vy * dt; this.walls(); this.s.speed = 0; this.s.aim = 0; const g = this.C.up(this.x, this.py); this.y += (g - this.y) * Math.min(1, dt * 10); if (this.hp <= 0 || this.down > 0) { this.down -= dt; this.fall = Math.min(1, this.fall + dt * 3.4); if (this.hp <= 0) this.gone_ = (this.gone_ || 0) + dt; } else { this.fall = Math.max(0, this.fall - dt * 1.5); if (!this.fall) this.vx = this.vy = 0; } }
  // how: 'gun', 'car', 'fist', 'fire'. from: who did it
  hurt(n, how, from) { if (this.hp <= 0 || this.safe) return; this.flash = 1; if (this.armour > 0 && how !== 'fire') { const a = Math.min(this.armour, n * .75); this.armour -= a; n -= a; } this.hp -= n; this.last = how; this.C.hurt(this, n, how, from); if (this.hp <= 0) { this.hp = 0; if (!this.fall) { const a = from ? Math.atan2(this.py + from.z, this.x - from.x) : this.a + Math.PI; this.knock(Math.cos(a) * 1.6, Math.sin(a) * 1.6, 1); } this.C.fell(this, how, from); } }
  // where the head and the chest are
  get eye() { return this.y + (this.fall > .4 ? .3 : 1.58 - (this.s.crouch || 0) * .42); } get chest() { return this.y + (this.fall > .4 ? .2 : 1.18 - (this.s.crouch || 0) * .34); }
}
// Someone who fights: gang members, guards and officers. mode: 'gun' shoots, 'fist' hits, 'arrest' wants to grab you
export class Fighter extends Man {
  constructor(C, kind, x, y, a, o = {}) { super(C, kind, x, y, a, { team: 'gang', gun: 'pistol', mode: 'gun', acc: .5, range: 24, pace: 4.1, cool: rnd(.3, 1.2), see: 0, seen: false, burst: 0, strafe: 0, ...o }); this.ammo = GUNS[this.gun]?.mag || 9; }
  think(dt) {
    if (this.fall > 0 || this.hp <= 0) { this.step(dt); return; } const C = this.C, T = C.target, s = this.s, dx = T.x - this.x, dy = -T.z - this.py, D = Math.hypot(dx, dy), G = GUNS[this.gun], at = Math.atan2(dy, dx); this.D = D; if ((this.see -= dt) < 0) { this.see = .22 + rnd(.1); const was = this.seen; this.seen = D < 75 && C.clear(this.x, this.py, T.x, -T.z); if (this.seen && !was) this.cool = Math.max(this.cool, .35 + rnd(.4)); if (this.seen) { this.lx = T.x; this.ly = -T.z; } }
    const wake = this.calm ? (this.calm = !(this.seen && D < (this.wary || 0)), !this.calm) : true; if (!wake) { this.idle?.(dt); if (!this.idle) this.step(dt); return; }
    let wx = 0, wy = 0, face; const fists = this.mode === 'fist' || this.mode === 'arrest', close = C.inCar ? 2.5 : 1.25; s.act = null; s.kick = Math.max(0, (s.kick || 0) - dt * 7); s.hold = this.mode === 'fist' ? null : this.mode === 'arrest' ? null : G.hold; s.aim = 0; s.crouch = 0;
    const run = (x, y, v) => { const a = Math.atan2(y - this.py, x - this.x); wx = Math.cos(a) * v; wy = Math.sin(a) * v; }, way = v => { const p = this.feet.aim(this.x, this.py, 7); if (p) run(p[0], p[1], v); else if (this.seen) run(T.x, -T.z, v); };
    if (this.act > 0) { this.act -= dt; s.act = this.actName; s.at = 1 - this.act / this.actT; if (this.actHit && s.at > .3) { this.actHit = 0; if (D < 1.7 && T.man) { C.sound('punch', this.x, this.py, .8); T.man?.hurt(this.fist || 7, 'fist', this); } } face = at; }
    else if (fists) { if (D > close) { if (this.seen && D < 14) run(T.x, -T.z, this.pace * (D > 3 ? 1.15 : .8)); else way(this.pace * 1.1); face = this.seen && D < 3 ? at : undefined; if (this.mode === 'fist' && D < 3) { s.act = 'punch'; s.at = 0; } } else { face = at; if (this.mode === 'arrest') { s.act = 'grab'; C.grabbed(this, dt); } else if ((this.cool -= dt) < 0) { this.actName = 'punch'; this.act = this.actT = .55; this.actHit = 1; s.arm = Math.random() < .5 ? 0 : 1; this.cool = rnd(.35, 1.1); } else { s.act = 'punch'; s.at = 0; } } }
    else { const good = this.range * .62; if (!this.seen) { if (D < 9 && T.man && !this.push) way(this.pace * .6); else way(this.pace); s.aim = D < 20 ? .4 : 0; } else { face = at; s.aim = D < this.range + 6 ? 1 : 0; s.pitch = Math.atan2(T.cy - this.eye + .1, Math.max(D, 1)); if (D > good + (this.stay || 0)) run(T.x, -T.z, D > this.range ? this.pace : 1.9); else { if ((this.strafe -= dt) < 0) { this.strafe = rnd(1, 3.2); this.dir = pick([-1, 0, 0, 1]); this.duck = Math.random() < .4; } if (this.dir) { wx = -Math.sin(at) * this.dir * 1.5; wy = Math.cos(at) * this.dir * 1.5; } else if (this.duck) s.crouch = 1; if (D < 4) { wx -= Math.cos(at) * 1.4; wy -= Math.sin(at) * 1.4; } }
      if (this.reload > 0) { this.reload -= dt; s.act = 'reload'; s.at = 1 - this.reload / G.reload; } else if (D < this.range && (this.cool -= dt) < 0 && Math.abs(wrap(at - this.a)) < .3 && !C.peace) { C.foeShot(this, G, T, D); s.kick = 1; if (--this.ammo <= 0) { this.ammo = G.mag; this.reload = G.reload; } if (--this.burst > 0) this.cool = G.rate * 1.1 + rnd(.05); else { this.burst = G.auto ? Math.ceil(rnd(2, 5)) : 1; this.cool = rnd(.55, 1.5) * (this.slow || 1); } } } }
    if (this.hold && this.seen && !this.calm) { const h = Math.hypot(this.x - this.hold[0], this.py - this.hold[1]); if (h > this.hold[2]) { run(this.hold[0], this.hold[1], 1.6); } }
    // do not stand inside each other
    for (const o of C.men) if (o !== this && o.up) { const ex = this.x - o.x, ey = this.py - o.py, e = Math.hypot(ex, ey); if (e < 1.1 && e > .01) { const k = (1.1 - e) * 3; wx += ex / e * k; wy += ey / e * k; } }
    this.step(dt, wx, wy, face);
  }
}
