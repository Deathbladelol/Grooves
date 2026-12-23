// The Blender city kit (models/city.glb): one palette, one material, drawn as instances in map chunks.
import { THREE, mat, canvasTex } from './engine.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export async function loadKit() {
  const [g, p] = await Promise.all([new GLTFLoader().loadAsync('./models/city.glb'), fetch('./models/city.palette.json').then(r => r.json())]), geo = {};
  g.scene.traverse(m => { if (m.isMesh) { m.geometry.computeBoundingSphere(); geo[m.name] = m.geometry; if (/^(grass|fern|reeds)/.test(m.name)) { const n = m.geometry.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); } } }); // blades of grass take the light the way the ground does
  const strip = f => { const t = canvasTex(p.names.length * 4, 4, c => p.names.forEach((n, i) => { c.fillStyle = f(i); c.fillRect(i * 4, 0, 4, 4); })); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; };
  const map = strip(i => p.colors[i]), mask = strip(i => `rgb(${Math.round(p.emit[i] * 255)},${p.gloss[i] * 255},${p.tint[i] * 255})`), mk = (def, o = {}) => mat('#fff', { map, mask, cut: 0, def: ['PROP', ...def], ...o });
  return { geo, solid: mk([]), small: mk([], { noShadow: 1, noMirror: 1 }), plant: mk([], { noShadow: 1, noMirror: 1, ink: 0, soft: .3 }), walk: mk(['WALK'], { noMirror: 1 }), hue: n => p.colors[p.names.indexOf(n)] };
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), K = new THREE.Vector3(); export const place = (im, i, x, y, z, yaw, s = 1) => im.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, yaw), typeof s === 'number' ? K.setScalar(s) : K.set(...s)));
// Collects placements, then makes one InstancedMesh per part per chunk. `range` is how far away the part is still drawn.
export class Scatter {
  constructor(kit, scene, size = 80, near = 26) { this.near = near; this.k = kit; this.scene = scene; this.size = size; this.bins = new Map(); this.meshes = []; }
  add(name, x, y, z, yaw = 0, s = 1, color) { const key = `${name}|${Math.floor(x / this.size)}|${Math.floor(z / this.size)}`; const e = [x, y, z, yaw, s, color]; (this.bins.get(key) || this.bins.set(key, []).get(key)).push(e); return e; }
  build(info) { const c = new THREE.Color(); for (const [key, l] of this.bins) { const name = key.split('|')[0], [range, solid] = info(name); if (!this.k.geo[name]) throw Error('no part ' + name); const m = new THREE.InstancedMesh(this.k.geo[name], solid === 3 ? this.k.plant : solid ? this.k.solid : this.k.small, l.length); l.forEach((p, i) => { place(m, i, ...p); p.m = m; p.i = i; if (p[5]) m.setColorAt(i, c.setStyle(p[5], THREE.LinearSRGBColorSpace)); }); if (!m.instanceColor && l.some(p => p[5])) throw Error(name); m.userData.range = range; m.userData.noMirror = solid !== 2; this.scene.add(m); this.meshes.push(m);
      const lo = this.k.geo[name + '_lo']; if (lo) { const q = new THREE.InstancedMesh(lo, m.material, l.length); q.instanceMatrix = m.instanceMatrix; q.instanceColor = m.instanceColor; q.userData.noShadow = 1; q.userData.noMirror = m.userData.noMirror; this.scene.add(q); m.userData.lo = q; } } this.bins.clear(); }
  show(e, on) { place(e.m, e.i, e[0], e[1], e[2], e[3], on ? e[4] : 0); e.m.instanceMatrix.needsUpdate = true; }
  watch(view) { for (const m of this.meshes) view.add(m, { range: m.userData.range, lo: m.userData.lo, close: this.near }); }
}
