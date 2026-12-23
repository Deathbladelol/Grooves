// Decides what is worth drawing. Each frame, every piece of the city is checked against the camera:
// 1. behind you or off the side of the screen, 2. too far away, 3. hidden behind a building. Any of those and it is skipped.
import { THREE } from './engine.js';
const B = new THREE.Box3(), F = new THREE.Box3(), V = new THREE.Vector3(), W = new THREE.Vector3(), SF = new THREE.Frustum(), M = new THREE.Matrix4(), S = new THREE.Sphere();
// Does the straight line from e to p pass through box o? Boxes are [x0, y0, z0, x1, y1, z1].
function through(ex, ey, ez, px, py, pz, o) { let a = 0, b = 1; for (let k = 0; k < 3; k++) { const e = k ? k === 1 ? ey : ez : ex, d = (k ? k === 1 ? py : pz : px) - e; if (Math.abs(d) < 1e-6) { if (e < o[k] || e > o[k + 3]) return false; continue; } let u = (o[k] - e) / d, v = (o[k + 3] - e) / d; if (u > v) { const t = u; u = v; v = t; } if (u > a) a = u; if (v < b) b = v; if (a > b) return false; } return true; }
export class View {
  constructor(walls) { this.items = []; this.walls = walls; this.near = []; this.frustum = new THREE.Frustum(); this.reach = 1; this.eye = new THREE.Vector3(); this.count = [0, 0, 0, 0]; this.hide = true; }
  // o.range: how far away it is still drawn; o.lo: lighter copy to use beyond o.close metres
  add(m, o = {}) { if (m.isInstancedMesh) { m.computeBoundingBox(); B.copy(m.boundingBox); } else if (m.isMesh) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); B.copy(m.geometry.boundingBox); } else return; m.updateWorldMatrix(true, false); B.applyMatrix4(m.matrixWorld); m.frustumCulled = false; m.matrixAutoUpdate = false; if (o.lo) { o.lo.frustumCulled = false; o.lo.matrixAutoUpdate = false; } this.items.push({ m, box: B.clone(), a: [B.min.x, B.min.y, B.min.z, B.max.x, B.max.y, B.max.z], range: o.range || 1e9, lo: o.lo, close: o.close || 0, see: true, wet: false, d: 0, by: -1 }); }
  look(cam) { cam.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const e = this.eye.copy(cam.position), n = this.count = [0, 0, 0, 0];
    this.near.length = 0; for (const w of this.walls) { if (w[6]) { if (e.y > w[4] + .3 || e.y < w[1] - .3) this.near.push([0, w]); continue; } const d = Math.hypot(Math.max(w[0] - e.x, 0, e.x - w[3]), Math.max(w[2] - e.z, 0, e.z - w[5])); if (d > .5 && d < 260) this.near.push([d, w]); } this.near.sort((a, b) => a[0] - b[0]);
    for (const q of this.items) { const a = q.a; q.d = Math.hypot(Math.max(a[0] - e.x, 0, e.x - a[3]), Math.max(a[2] - e.z, 0, e.z - a[5])); q.see = q.wet = false; if (q.d > q.range * this.reach) { n[1]++; continue; } const up = this.frustum.intersectsBox(q.box); q.wet = q.d < (q.range < 1e9 ? 110 : 420) * this.reach && this.frustum.intersectsBox(F.set(V.set(a[0], -a[4], a[2]), W.set(a[3], -a[1], a[5]))); if (!up && !q.wet) { n[0]++; continue; } if (this.hide && q.d > 6 && this.covered(q)) { n[2]++; q.see = q.wet = false; continue; } q.see = up; n[3]++; } }
  // The shadow of a box is a convex shape, so if one building hides all eight corners it hides everything between them.
  behind(q, w) { const a = q.a, e = this.eye; for (let i = 0; i < 8; i++) if (!through(e.x, e.y, e.z, a[i & 1 ? 3 : 0], a[i & 2 ? 4 : 1], a[i & 4 ? 5 : 2], w)) return false; return true; }
  covered(q) { if (q.by && q.by !== -1 && this.near.some(n => n[1] === q.by) && this.behind(q, q.by)) return true; for (const [d, w] of this.near) { if (d > q.d + 1) break; if (this.behind(q, w)) { q.by = w; return true; } } q.by = -1; return false; }
  // main: what you see. mirror: what the wet road reflects. shadow: whatever stands between the sun and the ground near the car, even off screen.
  apply(pass, sun) { if (sun) SF.setFromProjectionMatrix(M.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse)); for (const q of this.items) { const on = sun ? SF.intersectsBox(q.box) : pass === 'mirror' ? q.wet : q.see; const hi = !q.lo || q.d < q.close; q.m.visible = on && hi; if (q.lo) q.lo.visible = on && !hi; } }
  // for single moving things: traffic, people, police
  ball(x, y, z, r) { S.center.set(x, y, z); S.radius = r; return this.frustum.intersectsSphere(S); }
  all() { for (const q of this.items) { q.m.visible = true; if (q.lo) q.lo.visible = true; } }
}
