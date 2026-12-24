// The night circuit: a closed expressway loop with its city, signs and lamps, merged into a few chunks per material.
import { THREE, mat, canvasTex } from './engine.js';
import { rng, V, ribbon, roadTex } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const HALF = 7.5;
const PTS = [[0, 0], [150, 0], [300, 4], [410, 50], [450, 150], [400, 245], [290, 275], [205, 325], [170, 420], [85, 475], [-30, 460], [-95, 380], [-85, 285], [-150, 205], [-235, 150], [-250, 65], [-190, 8], [-90, -4]];
export function makeTrack() {
  const c = new THREE.CatmullRomCurve3(PTS.map(p => V(p[0], 0, p[1])), true, 'centripetal'); c.arcLengthDivisions = 3000; const L = c.getLength(), n = Math.round(L / 2), ds = L / n, S = [];
  for (let i = 0; i < n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n); S.push({ x: p.x, z: p.z, tx: t.x, tz: t.z, yaw: Math.atan2(-t.z, t.x), k: 0 }); }
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), raw = S.map((_, i) => wrap(S[(i + 1) % n].yaw - S[(i - 1 + n) % n].yaw) / (2 * ds)); S.forEach((q, i) => { let a = 0; for (let j = -4; j <= 4; j++) a += raw[(i + j + n) % n]; q.k = a / 9; });
  const at = (s, off = 0, y = 0) => { const f = ((s / ds) % n + n) % n, i = Math.floor(f), u = f - i, a = S[i], b = S[(i + 1) % n], tx = a.tx + (b.tx - a.tx) * u, tz = a.tz + (b.tz - a.tz) * u, m = Math.hypot(tx, tz); return { p: V(a.x + (b.x - a.x) * u - tz / m * off, y, a.z + (b.z - a.z) * u + tx / m * off), yaw: Math.atan2(-tz, tx), k: a.k }; };
  return { L, n, ds, S, at, wrap };
}
let KIT; // materials shared by the circuit and the free roam city
export function kit() {
  if (KIT) return KIT;
  const pal = ['#2b2866', '#1f3168', '#3b2367', '#232c5a'], wins = pal.map((base, k) => mat('#fff', { cut: 0, emit: .55, map: canvasTex(512, 1024, (x, w, h) => { const q = rng(k + 20); x.fillStyle = base; x.fillRect(0, 0, w, h); const nx = [8, 6, 10, 5][k], ny = [24, 20, 28, 32][k]; for (let j = 0; j < ny; j++) { const on = q(); for (let i = 0; i < nx; i++) { x.fillStyle = q() < (on > .75 ? .85 : .3) ? ['#ffe39a', '#ffc36b', '#9ff0ff', '#ff9fd6'][Math.floor(q() * q() * 4)] : 'rgba(10,8,40,.55)'; x.fillRect((i + .16) * w / nx, (j + .22) * h / ny, w / nx * .68, h / ny * .55); } } }, { repeat: 1 }) }));
  const names = ['疾走', '夜行', '電脳', '湾岸線', '無限', '音速', 'ドリフト', 'ラーメン', 'カラオケ', '居酒屋', '喫茶', '溝', '麺', '酒', 'グルーヴ', '幽霊'], cols = ['#ff2f8e', '#18e0ff', '#ffd23c', '#ff6a2b', '#8c5bff', '#3dffb0'];
  const atlas = canvasTex(2048, 2048, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 32; i++) { const vert = i < 16, n = [...names[i % 16]], W = vert ? 256 : 512, H = vert ? 768 : 128, X = vert ? i % 8 * 256 : i % 4 * 512, Y = vert ? Math.floor(i / 8) * 768 : 1536 + Math.floor((i - 16) / 4) * 128, col = cols[(i * 5 + (vert ? 0 : 2)) % 6], inv = i % 3 === 0; g.save(); g.translate(X, Y); g.fillStyle = inv ? col : '#120c33'; g.fillRect(0, 0, W, H); g.strokeStyle = inv ? '#fff' : col; g.lineWidth = 12; g.strokeRect(12, 12, W - 24, H - 24); g.fillStyle = inv ? '#20103c' : col; const f = vert ? Math.min(170, 660 / n.length) : Math.min(84, 440 / n.length); g.font = `${f}px "Dela Gothic One"`; n.forEach((ch, j) => vert ? g.fillText(ch === 'ー' ? '｜' : ch, W / 2, H / 2 + (j - (n.length - 1) / 2) * f * 1.05) : g.fillText(ch, W / 2 + (j - (n.length - 1) / 2) * f * 1.05, H / 2)); g.restore(); } }), signM = mat('#fff', { map: atlas, cut: 0, emit: .85, noShadow: 1 }), backM = mat('#1a1440');
  const signGeo = (i, w, h) => { const vert = i < 16, g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv, x0 = vert ? i % 8 / 8 : (i - 16) % 4 / 4, y0 = vert ? 1 - (Math.floor(i / 8) + 1) * .375 : .25 - (Math.floor((i - 16) / 4) + 1) / 16; for (let j = 0; j < 4; j++) u.setXY(j, x0 + u.getX(j) * (vert ? 1 / 8 : 1 / 4), y0 + u.getY(j) * (vert ? .375 : 1 / 16)); g.translate(0, 0, .2); return [g, new THREE.BoxGeometry(w + .2, h + .2, .3)]; };
  const tower = (w, h, d) => { const b = new THREE.BoxGeometry(w, h, d), uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) { const f = Math.floor(i / 4); f === 2 || f === 3 ? uv.setXY(i, .01, .001) : uv.setXY(i, uv.getX(i) * Math.max(1, Math.round((f < 2 ? d : w) / 9)), uv.getY(i) * h / 38); } return b; };
  return KIT = { wins, signM, backM, signGeo, tower, steel: mat('#6d66ad'), lampM: mat('#fff0c4', { emit: 1, noShadow: 1 }) };
}
export function buildWorld(T, scene) {
  const r = rng(21), bins = new Map(), CH = 170;
  const put = (m, g, s) => { const k = m.uuid + '|' + Math.floor(s / CH); (bins.get(k) || bins.set(k, { m, l: [] }).get(k)).l.push(g); };
  const place = (g, s, off, y, yaw = 0) => { const q = T.at(s, off, y); g.rotateY(q.yaw + yaw); g.translate(q.p.x, q.p.y, q.p.z); return g; };
  const rib = (prof, m, flat = 1) => { const q = new THREE.Mesh(ribbon({ L: T.L, at: T.at }, prof, { n: T.n, v: T.L / Math.round(T.L / 18), flat }), m); scene.add(q); return q; };
  const road = rib([[-HALF, 0], [HALF, 0]], mat('#fff', { map: roadTex({ base: '#383463', dash: [.35, .65], mid: '#e9e4ff' }), def: ['WET'] }), 0);
  const wall = mat('#4d4688'), steel = mat('#6d66ad'), lampM = mat('#fff0c4', { emit: 1, noShadow: 1 });
  for (const k of [-1, 1]) { rib([[k * HALF, 0], [k * 7.7, .9], [k * 8.1, .9], [k * 8.1, -3]], wall); rib([[k * 7.62, .62], [k * 7.67, .74]], mat(k > 0 ? '#ff3f9e' : '#22e6ff', { emit: 1, noShadow: 1 })); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), mat('#2a1c66', { ink: 0, noShadow: 1 })); ground.position.y = -12; scene.add(ground);
  for (let s = 14; s < T.L - 6; s += 28) for (const k of [-1, 1]) { put(steel, place(new THREE.CylinderGeometry(.07, .1, 7.5, 8), s, k * 7.9, 3.7), s); put(steel, place(new THREE.BoxGeometry(.14, .12, 2.4), s, k * 6.8, 7.45), s); put(lampM, place(new THREE.BoxGeometry(.34, .1, 1.1), s, k * 6, 7.36), s); }
  // chevrons on the outside of every real corner
  const chev = dir => canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#ffd23c'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1838'; g.beginPath(); const P = [[150, 14], [60, 64], [150, 114], [200, 114], [110, 64], [200, 14]]; for (const [x, y] of P) g.lineTo(dir > 0 ? x : w - x, y); g.fill(); }), cm = { 1: mat('#fff', { map: chev(1), cut: 0, emit: .8, noShadow: 1 }), [-1]: mat('#fff', { map: chev(-1), cut: 0, emit: .8, noShadow: 1 }) };
  for (let s = 0; s < T.L; s += 11) { const k = T.at(s).k; if (Math.abs(k) > 1 / 125) { const d = Math.sign(k); put(cm[d], place(new THREE.PlaneGeometry(2.6, 1.3), s, d * 7.8, 1.65, -Math.PI / 2 - d * .55), s); } } // k > 0 turns left, so the sign stands on the right
  // buildings
  const { wins, signM, backM, signGeo } = kit(), sign = (i, w, h, s, off, y, yaw) => { const [g, b] = signGeo(i, w, h); put(signM, place(g, s, off, y, yaw), s); put(backM, place(b, s, off, y, yaw), s); };
  const old = new THREE.Group(); scene.add(old); // plain stand-ins for the houses, until the Blender kit has been loaded (trackcity.js)
  const done = [], keep = new Map(bins); bins.clear(); const clear = (x, z, R) => { for (let i = 0; i < T.n; i += 3) { const q = T.S[i]; if ((q.x - x) ** 2 + (q.z - z) ** 2 < (R + 10.5) ** 2) return false; } return done.every(d => (d[0] - x) ** 2 + (d[1] - z) ** 2 > ((R + d[2]) * .86) ** 2); };
  for (let row = 0; row < 3; row++) for (let s = 0; s < T.L; s += 12 + row * 9 + r() * 5) for (const side of [-1, 1]) { const w = 10 + r() * 9, d = 10 + r() * 8, h = (22 + r() * 28) * (1 + row * .7), off = side * (13 + d / 2 + row * 26 + r() * 4), q = T.at(s, off), R = Math.hypot(w, d) / 2 * .92; if (!clear(q.p.x, q.p.z, R)) continue; done.push([q.p.x, q.p.z, R]);
    const b = new THREE.BoxGeometry(w, h, d), uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) { const f = Math.floor(i / 4); f === 2 || f === 3 ? uv.setXY(i, .01, .001) : uv.setXY(i, uv.getX(i) * Math.round(w / 9), uv.getY(i) * h / 38); } put(wins[Math.floor(r() * 4)], place(b, s, off, h / 2 - 12), s);
    if (row < 2 && r() < .85) { const sw = 2.4 + row; sign(Math.floor(r() * 16), sw, sw * 3, s - w / 2 - .4, side * (12.4 + row * 26), Math.max(7, h * .35) + r() * 4, -Math.PI / 2); } if (row === 0 && r() < .55) sign(16 + Math.floor(r() * 16), 9, 2.25, s, side * 12.7, 5 + r() * 4, side > 0 ? Math.PI : 0); }
  for (const { m, l } of bins.values()) old.add(new THREE.Mesh(mergeGeometries(l), m)); bins.clear(); for (const [k, v] of keep) bins.set(k, v); old.add(ground); scene.remove(ground);
  // gantries, and the start line
  const gantry = (s, tex, w = 9.2, h = 2.3) => { for (const z of [-8, 8]) put(steel, place(new THREE.BoxGeometry(.4, 9, .4), s, z, 4.5), s); put(steel, place(new THREE.BoxGeometry(.4, .5, 16.4), s, 0, 8.9), s); const g = new THREE.Mesh(place(new THREE.PlaneGeometry(w, h), s - .3, 0, 7.55, -Math.PI / 2), mat('#fff', { map: tex, cut: 0, emit: .75, noShadow: 1 })); scene.add(g); };
  const board = (jp, en, ar) => canvasTex(1536, 384, (x, w, h) => { x.fillStyle = '#0f7a55'; x.fillRect(0, 0, w, h); x.strokeStyle = '#eafff5'; x.lineWidth = 12; x.strokeRect(20, 20, w - 40, h - 40); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = '150px "Dela Gothic One"'; x.fillText(jp, 80, 150); x.font = 'italic 800 100px "Barlow Condensed"'; x.fillText(en, 85, 290); x.font = '180px "Dela Gothic One"'; x.fillText(ar, w - 260, 190); });
  gantry(T.L * .17, board('湾岸 環状線', 'BAYSIDE LOOP', '←')); gantry(T.L * .42, board('電脳 中央', 'CYBER CENTRAL', '↑')); gantry(T.L * .72, board('夜行 港町', 'NIGHT HARBOUR', '→'));
  gantry(0, canvasTex(2048, 384, (x, w, h) => { x.fillStyle = '#e8203a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#15122b'; x.fillRect(i * 64, j ? h - 48 : 0, 64, 48); } x.fillStyle = '#fff'; x.font = '210px "Dela Gothic One"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GROOVE LINE', w / 2, h / 2 + 8); }), 13, 2.45);
  const line = new THREE.Mesh(place(new THREE.PlaneGeometry(2.4, 15).rotateX(-Math.PI / 2), 0, 0, .012), mat('#fff', { cut: 0, ink: 0, noShadow: 1, map: canvasTex(64, 400, (x) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 25; j++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#15122b'; x.fillRect(i * 16, j * 16, 16, 16); } }) })); scene.add(line);
  for (const { m, l } of bins.values()) scene.add(new THREE.Mesh(mergeGeometries(l), m));
  return { road, old, count: done.length };
}
