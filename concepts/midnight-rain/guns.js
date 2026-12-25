// What people carry, where bullets go, and what they do.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// dmg per bullet. rate: seconds between shots. spread: radians. npc: damage when someone else shoots you with it
export const GUNS = {
  fist: { name: 'Fists', melee: 1, dmg: 24, rate: .42, reach: 1.45 },
  bat: { name: 'Bat', melee: 1, hold: 'bat', dmg: 46, rate: .62, reach: 1.8, price: 150, text: 'Quiet. Also opens display cases.' },
  pistol: { name: 'Pistol', hold: 'pistol', dmg: 34, rate: .20, mag: 12, max: 144, spread: .010, reload: 1.15, far: 70, npc: 8, price: 600, box: [36, 60], text: 'Small, handy and good enough for most evenings.' },
  smg: { name: 'Machine pistol', hold: 'long', auto: 1, dmg: 21, rate: .085, mag: 30, max: 240, spread: .026, reload: 1.6, far: 55, npc: 5, price: 2400, box: [90, 160], text: 'Empties itself in three seconds.' },
  shotgun: { name: 'Shotgun', hold: 'long', dmg: 17, shots: 8, rate: .82, mag: 6, max: 60, spread: .060, reload: 2.1, far: 24, npc: 4.5, price: 3200, box: [18, 140], text: 'For doors, and what stands behind them.' },
  rifle: { name: 'Rifle', hold: 'long', auto: 1, dmg: 38, rate: .115, mag: 30, max: 210, spread: .012, reload: 1.9, far: 120, npc: 8, price: 6800, box: [60, 260], text: 'Far, fast and very loud.' } };
export const ORDER = ['fist', 'bat', 'pistol', 'smg', 'shotgun', 'rifle'], MUZZLE = { pistol: [.05, .19], smg: [.05, .38], shotgun: [.05, .67], rifle: [.05, .66] };
const HIGH = { van: 1.9, sedan: 1.42, coupe: 1.28, gt: 1.16 };
// a straight line through the city. o: start, d: direction, both in the picture's space. Returns the first thing in the way
export function ray(C, o, d, far, skip) {
  let best = { t: far, what: 'none' }; const x0 = o.x, y0 = -o.z, dx = d.x, dy = -d.z, h = Math.hypot(dx, dy) || 1e-6;
  // people: upright cylinders with a head
  const men = m => { if (m === skip || m.gone || m.hide) return; const ex = m.x - x0, ey = m.py - y0, along = (ex * dx + ey * dy) / (h * h); if (along < 0 || along > best.t) return; const off = Math.abs(ex * dy - ey * dx) / h, lie = m.fall > .5; if (off > (lie ? .5 : .30)) return; const y = o.y + d.y * along - m.y, top = lie ? .4 : 1.78 - (m.s.crouch || 0) * .42; if (y < -.05 || y > top) return; best = { t: along, what: 'man', o: m, head: !lie && y > top - .27 && off < .17 }; };
  for (const m of C.men) men(m); if (C.me !== skip && !C.inCar) men(C.me);
  // cars: boxes turned with the car
  for (const c of C.cars()) { if (c === skip || c.gone) continue; const ex = x0 - c.x, ey = y0 + c.z; if (Math.abs(ex) > far + 3 || Math.abs(ey) > far + 3) continue; const co = Math.cos(c.a), si = Math.sin(c.a), a = ex * co + ey * si, b = -ex * si + ey * co, da = dx * co + dy * si, db = -dx * si + dy * co; let t0 = 0, t1 = best.t, ok = true; for (const [p, v, lo, hi] of [[a, da, -c.len, c.len], [b, db, -c.wide, c.wide], [o.y, d.y, .12, HIGH[c.model]]]) { if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) ok = false; continue; } let q = (lo - p) / v, r = (hi - p) / v; if (q > r) [q, r] = [r, q]; t0 = Math.max(t0, q); t1 = Math.min(t1, r); if (t0 > t1) ok = false; } if (ok && t0 < best.t && t0 > .01) best = { t: t0, what: 'car', o: c }; }
  const H = C.police?.heli; if (H?.on) { const ex = H.x - o.x, ey = H.y + 1.4 - o.y, ez = H.z - o.z, t = ex * d.x + ey * d.y + ez * d.z; if (t > 0 && t < best.t && (ex - d.x * t) ** 2 + (ey - d.y * t) ** 2 + (ez - d.z * t) ** 2 < 2.2) best = { t, what: 'heli', o: H }; }
  // display cases and walls, a step at a time
  const P = C.w.places; let t = 0, inside = P.at(x0, y0); if (d.y < 0) { const g = (o.y - (inside ? inside.floor : 0)) / -d.y; if (g < best.t) best = { t: g, what: 'ground' }; } else if (inside && d.y > .001) { const g = (2.95 - o.y) / d.y; if (g < best.t) best = { t: g, what: 'wall' }; }
  for (let i = 0; i < 90 && t < best.t; i++) { const x = x0 + dx * t, y = y0 + dy * t, z = o.y + d.y * t, p = P.at(x, y); let gap; if (p) { if (p.kind === 'jewel' && z < 1.35) for (let k = 0; k < p.k.cases.length; k++) { if (p.broken.has(k)) continue; const c = p.local(x, y), q = p.k.cases[k]; if (Math.hypot(c[0] - q[0], c[1] - q[1]) < .55) return { t, what: 'case', o: p, k }; } const q = p.local(x, y); gap = Math.min(q[0], p.w - q[0], p.depth - q[1], q[1]); if (gap < .02) gap = .06; gap = Math.min(gap, .35); if (p.shut() && q[1] < .1) return { t, what: 'wall' }; } else { const e = Math.max(C.W.city(x, y, 0), C.W.city(x, y, 2)); if (e < -.06 && t > .2) return { t, what: 'wall' }; gap = Math.max(.12, e); } if (z > 14) break; t += gap / h; }
  return best;
}
// nothing but walls: can one place be seen from another? The same walls that stop bullets, shop fronts too
export function clear(C, x0, y0, x1, y1) { const P = C.w.places, L = Math.hypot(x1 - x0, y1 - y0); if (L < .5) return true; const dx = (x1 - x0) / L, dy = (y1 - y0) / L; for (let t = .3, i = 0; t < L - .3 && i < 200; i++) { const x = x0 + dx * t, y = y0 + dy * t, p = P.at(x, y); if (p) { const q = p.local(x, y), gap = Math.min(q[0], p.w - q[0], q[1], p.depth - q[1]); if (p.shut() && q[1] < .3) return false; t += Math.min(.5, Math.max(.08, gap)); continue; } const e = Math.max(C.W.city(x, y, 0), C.W.city(x, y, 2)); if (e < -.06 && t > .3) return false; t += Math.max(.15, e); } return true; }
