// Finding the way. A field holds, for every 2 metres of street, how far it still is to one goal; whoever wants to get there walks or drives downhill.
const S = 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, NB = [[1, 0, 5], [-1, 0, 5], [0, 1, 5], [0, -1, 5], [1, 1, 7], [-1, 1, 7], [1, -1, 7], [-1, -1, 7]];
const costs = {};
// what each square costs to cross: 0 is blocked. Cars keep away from kerbs, people prefer the pavement
// and where in the square one can best stand: a door is narrower than a square
function cost(W, box, feet) {
  const key = feet ? 'feet' : 'car'; if (costs[key]) return costs[key]; const nx = Math.ceil(box[2] / S), ny = Math.ceil(box[3] / S), c = new Uint8Array(nx * ny), ox = new Float32Array(nx * ny), oy = new Float32Array(nx * ny), ch = feet ? 2 : 0, w0 = feet ? .34 : .9;
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const x = box[0] + (i + .5) * S, y = box[1] + (j + .5) * S, k = j * nx + i; let d = W.city(x, y, ch); if (d < -1.4) continue; if (d < w0 + .45) for (const [u, v] of [[-.6, 0], [.6, 0], [0, -.6], [0, .6], [-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) { const e = W.city(x + u, y + v, ch); if (e > d + .05) { d = e; ox[k] = u; oy[k] = v; } } c[k] = feet ? d < .34 ? 0 : d < .8 ? 2 : 1 : d < .9 ? 0 : d < 1.8 ? 4 : d < 2.6 ? 2 : 1; }
  return costs[key] = { c, nx, ny, ox, oy };
}
export class Field {
  constructor(W, box, feet = false) { this.W = W; this.box = box; this.feet = feet; Object.assign(this, cost(W, box, feet)); this.d = new Int32Array(this.nx * this.ny).fill(-1); this.x = this.y = 1e9; this.min = feet ? .3 : .95; }
  cell(x, y) { const i = Math.floor((x - this.box[0]) / S), j = Math.floor((y - this.box[1]) / S); return i < 1 || j < 1 || i >= this.nx - 1 || j >= this.ny - 1 ? -1 : j * this.nx + i; }
  // the closest square that is not blocked
  near(x, y, r = 5) { const k = this.cell(x, y); if (k >= 0 && this.c[k]) return k; let b = -1, bd = 1e9; const i0 = Math.floor((x - this.box[0]) / S), j0 = Math.floor((y - this.box[1]) / S); for (let j = Math.max(1, j0 - r); j <= Math.min(this.ny - 2, j0 + r); j++) for (let i = Math.max(1, i0 - r); i <= Math.min(this.nx - 2, i0 + r); i++) if (this.c[j * this.nx + i]) { const e = (i - i0) ** 2 + (j - j0) ** 2; if (e < bd) { bd = e; b = j * this.nx + i; } } return b; }
  // spread out from the goal, nearest squares first
  to(x, y) { const s = this.near(x, y, 12); this.x = x; this.y = y; if (s < 0) return false; if (s === this.goal) return true; this.goal = s; const { d, c, nx } = this, B = this.B ||= Array.from({ length: 32 }, () => []); d.fill(-1); for (const b of B) b.length = 0; d[s] = 0; B[0].push(s); let left = 1; for (let t = 0; left > 0; t++) { const b = B[t & 31]; for (let q = 0; q < b.length; q++) { const k = b[q]; left--; if (d[k] !== t) continue; for (const [a, e, w] of NB) { const n = k + a + e * nx, m = c[n]; if (!m) continue; if (a && e && (!c[k + a] || !c[k + e * nx])) continue; const v = t + w * m; if (d[n] < 0 || v < d[n]) { d[n] = v; B[v & 31].push(n); left++; } } } b.length = 0; } return true; }
  // metres still to go, roughly
  far(x, y) { const k = this.near(x, y); return k < 0 || this.d[k] < 0 ? 1e9 : this.d[k] * S / 5; }
  down(k) { let b = k, v = this.d[k]; for (const [a, e] of NB) { const n = k + a + e * this.nx; if (this.d[n] >= 0 && this.d[n] < v && !(a && e && (!this.c[k + a] || !this.c[k + e * this.nx]))) { v = this.d[n]; b = n; } } return b; }
  mid(k) { return [this.box[0] + (k % this.nx + .5) * S + this.ox[k], this.box[1] + (Math.floor(k / this.nx) + .5) * S + this.oy[k]]; }
  free(x0, y0, x1, y1, min = this.min) { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / (this.feet ? .45 : 1.1))), ch = this.feet ? 2 : 0; for (let i = 1; i <= n; i++) if (this.W.city(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, ch) < min) return false; return true; }
  // the furthest point on the way that can be reached in a straight line
  aim(x, y, steps = 8) { let k = this.near(x, y), b = null; if (k < 0 || this.d[k] < 0) return null; for (let i = 0; i < steps; i++) { const n = this.down(k); if (n === k) { if (!b || this.free(x, y, this.x, this.y)) b = [this.x, this.y]; break; } k = n; const p = this.mid(k); if (i > 0 && !this.free(x, y, p[0], p[1])) break; b = p; } return b; }
  // the whole way as a line, for the map
  route(x, y) { let k = this.near(x, y, 8); const out = [[x, y]]; if (k < 0 || this.d[k] < 0) return out; for (let i = 0; i < 1200; i++) { const n = this.down(k); if (n === k) break; k = n; if (i % 3 === 2) out.push(this.mid(k)); } out.push([this.x, this.y]); for (let q = 0; q < 2; q++) for (let i = 1; i < out.length - 1; i++) out[i] = [(out[i - 1][0] + out[i][0] * 2 + out[i + 1][0]) / 4, (out[i - 1][1] + out[i][1] * 2 + out[i + 1][1]) / 4]; return out; }
}
