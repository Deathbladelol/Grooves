// The streets round the night circuit: pavements, shops, towers, trees and people, stood along the track from the same Blender kit as the free roam city.
import { THREE, mat } from './engine.js';
import { rng, ribbon } from './world.js';
import { Scatter } from './kit.js';
import { View } from './view.js';
import { HALF } from './track.js';
import { HOUSES, DISTRICTS } from './plan.js';
const HP = Math.PI / 2;
// which part of town the track runs through, as shares of a lap. The boards over the road say the same
const PARTS = [[.0, 'neon'], [.17, 'harbour'], [.42, 'centre'], [.6, 'neon'], [.72, 'harbour'], [.86, 'old'], [.95, 'neon']];
export function dressTrack(T, scene, P, touch) {
  const r = rng(77), g = new THREE.Group(), S = new Scatter(P, g, 70, touch ? 16 : 26), pick = l => l[Math.floor(r() * l.length)], part = s => { const u = (s / T.L % 1 + 1) % 1; return PARTS.findLast(p => u >= p[0])[1]; };
  const side = (q, k) => { const t = q.yaw; return { x: q.p.x, z: q.p.z, yaw: t + k * HP }; }; // yaw that looks at the track from side k
  // ---- ground: kerb, paving, gutters, and dark yards behind the houses
  const strip = (k, a, b, y, name, y2 = y) => { for (let s = 0; s < T.L - 1; s += 120) { const to = Math.min(T.L, s + 120), q = ribbon(T, k > 0 ? [[a, y], [b, y2]] : [[-b, y2], [-a, y]], { from: s, to, n: Math.round((to - s) / 4) }); q.computeVertexNormals(); const [u, v] = P.cell(name), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v); g.add(new THREE.Mesh(q, P.ground)); } };
  for (const k of [-1, 1]) { strip(k, 8.1, 8.6, .02, 'IR'); strip(k, 8.6, 8.6, .02, 'KB', .16); strip(k, 8.6, 8.95, .16, 'KB'); strip(k, 8.95, 13.6, .16, 'PC'); strip(k, 10.9, 11.25, .165, 'TC'); strip(k, 13.6, 30, .1, 'AQ'); }
  const base = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-HP).translate(100, -.12, 220), mat('#2c2a45', { ink: 0, noShadow: 1, noMirror: 1 })); g.add(base);
  { // red and white on the inside and the outside of every real bend
    const red = [], wht = []; for (let s = 0; s < T.L; s += 2) { const c = T.at(s).k; if (Math.abs(c) < 1 / 150) continue; for (const k of [-1, 1]) (Math.floor(s / 2) % 2 ? red : wht).push([s, k]); }
    for (const [l, c] of [[red, '#e8203a'], [wht, '#f4f0fa']]) { const pos = [], idx = []; for (const [s, k] of l) { const n = pos.length / 3; for (const [a, o, y] of [[s, HALF - .75, .012], [s, HALF, .05], [s + 2, HALF - .75, .012], [s + 2, HALF, .05]]) { const q = T.at(a, k * o, y).p; pos.push(q.x, q.y, q.z); } k > 0 ? idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2) : idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); q.setIndex(idx); q.computeVertexNormals(); g.add(new THREE.Mesh(q, mat(c, { ink: 0, noShadow: 1, noMirror: 1, def: ['NORIM'] }))); } }
  // ---- houses. Each is a box on the ground; none may touch the road or another
  const boxes = [], walls = [], corners = b => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [b.x + c * b.d / 2 * i + s * b.w / 2 * j, b.z - s * b.d / 2 * i + c * b.w / 2 * j]); };
  const apart = (a, b) => { for (const q of [a, b]) for (const [ax, az] of [[Math.cos(q.yaw), -Math.sin(q.yaw)], [Math.sin(q.yaw), Math.cos(q.yaw)]]) { const f = l => { const v = l.map(p => p[0] * ax + p[1] * az); return [Math.min(...v), Math.max(...v)]; }, [a0, a1] = f(a.c), [b0, b1] = f(b.c); if (a1 < b0 + .15 || b1 < a0 + .15) return true; } return false; };
  const near = (x, z) => { let m = 1e9; for (let i = 0; i < T.n; i += 2) m = Math.min(m, (T.S[i].x - x) ** 2 + (T.S[i].z - z) ** 2); return Math.sqrt(m); };
  const fits = (b, gap) => { b.c = corners(b); b.R = Math.hypot(b.w, b.d) / 2; for (const [x, z] of [...b.c, [(b.c[0][0] + b.c[1][0]) / 2, (b.c[0][1] + b.c[1][1]) / 2]]) if (near(x, z) < gap) return false; return boxes.every(o => Math.hypot(o.x - b.x, o.z - b.z) > o.R + b.R || apart(o, b)); };
  const stand = (n, b, hood) => { boxes.push(b); S.add(n, b.x, .1, b.z, b.yaw, [b.d / HOUSES[n][1], b.k, b.w / HOUSES[n][0]], pick(DISTRICTS[hood].walls)); const m = Math.min(b.w, b.d) * .34; walls.push([b.x - m, -1, b.z - m, b.x + m, HOUSES[n][2] * b.k * .92, b.z + m]); };
  const choose = (hood, f = () => true) => { const l = Object.entries(DISTRICTS[hood].pool).filter(([n]) => n[0] !== 'l' && f(n)), sum = l.reduce((a, q) => a + q[1], 0); let k = r() * sum; for (const [n, v] of l) if ((k -= v) < 0) return n; return l[0]?.[0]; };
  let last = ''; for (const k of [-1, 1]) for (let s = 3; s < T.L - 3;) { const hood = part(s); let ok = 0; for (let t = 0; t < 7 && !ok; t++) { const n = choose(hood, q => q !== last || t > 4), [w, d] = HOUSES[n], c = s + w / 2, q = T.at(c, k * (13.6 + d / 2)), b = { x: q.p.x, z: q.p.z, yaw: side(q, k).yaw, w, d, k: .92 + r() * .2 }; if (!fits(b, 13)) continue; stand(n, b, hood); last = n; const a = T.at(c).k * -k; s += w * (1 - Math.max(-.3, Math.min(.3, a * 12))) * .5 + w * .5 + .2; ok = 1; } if (!ok) s += 3; }
  // the blocks behind, taller, on a loose grid
  { const x0 = -350, x1 = 560, z0 = -110, z1 = 580; for (let x = x0; x < x1; x += 25) for (let z = z0; z < z1; z += 25) { const X = x + r() * 6, Z = z + r() * 6, d0 = near(X, Z); if (d0 < 32 || d0 > (touch ? 105 : 130)) continue; let b = 0, m = 1e9; for (let i = 0; i < T.n; i += 6) { const e = (T.S[i].x - X) ** 2 + (T.S[i].z - Z) ** 2; if (e < m) { m = e; b = i; } } const hood = d0 > 58 && r() < .7 ? 'centre' : part(b * T.ds), n = choose(hood, q => HOUSES[q][2] > (d0 > 58 ? 24 : 12)) || 'r_apt2', [w, d] = HOUSES[n], q = { x: X, z: Z, yaw: Math.floor(r() * 4) * HP, w, d, k: 1 + r() * .35 }; if (fits(q, 26)) stand(n, q, hood); } }
  // ---- on the pavement
  const put = (n, s, k, o, yaw = 0, sc = 1, c) => { const q = T.at(s, k * o); S.add(n, q.p.x, .16, q.p.z, side(q, k).yaw + yaw, sc, c); };
  const PEOPLE = ['p_a', 'p_b', 'p_c', 'p_d', 'p_e', 'p_f']; for (const k of [-1, 1]) for (let s = 6 + (k > 0 ? 8 : 0), i = 0; s < T.L - 4; s += 15.5, i++) { const hood = part(s); if (i % 2 === 0) put('treebox', s, k, 10, i, .92); else if (i % 4 === 1) put('lamp', s, k, 9.3, 0); else put(pick(['vend', 'bikes', 'bench', 'scooter', 'bins', 'phone'].filter(n => P.geo[n])), s, k, 12.6, 0); }
  for (let i = 0; i < (touch ? 190 : 320); i++) { const s = r() < .35 ? (r() - .5) * 170 : r() * T.L, k = r() < .5 ? -1 : 1, crowd = r() < .72; put(pick(PEOPLE), s, k, crowd ? 9 + r() * .9 : 10 + r() * 3, crowd ? (r() - .5) * .7 : r() * 6); }
  for (const [s, k] of [[-46, 1], [-18, 1], [-46, -1], [-18, -1], [.31 * T.L, 1], [.55 * T.L, -1]]) for (let j = 0; j < 9; j++) put('hedge', s + j * 3.1, k, 9.2, 0, .8);
  for (let s = 0; s < T.L; s += 5) { const c = T.at(s).k; if (Math.abs(c) > 1 / 70) put('tyres', s, Math.sign(c), 8.4, HP); }
  const HOUSE = n => HOUSES[n] && P.geo[n + '_far']; S.build(n => HOUSE(n) ? [1e9, 2, touch ? 26 : 45, touch ? 80 : 140, true] : /^p_/.test(n) ? [120, 0, 24] : /^treebox/.test(n) ? [1e9, 1, 30, 100] : /^lamp/.test(n) ? [420, 1] : [170, 0]);
  const view = new View(walls); S.watch(view); g.traverse(m => { if (m.isMesh && !m.userData.live && m !== base) view.add(m); }); scene.add(g);
  return { view, group: g, houses: boxes.length };
}
