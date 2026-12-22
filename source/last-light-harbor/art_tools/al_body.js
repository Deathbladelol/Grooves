// ================= how armour looks on the hero =================
// Worn pieces are painted over the hero's own sprite sheets, one row of a sheet at a time, the first time it is needed.
// A small layer (64x64 a frame) holds only the pixels that change, so the sheets themselves stay as they are.
// armLook() (x_zr_armour.js) says what is worn: { head, body, feet }, each a set id or null.
// ALH: where the head is in every frame and which way it looks, 3 characters a frame (made by art/al_heads.py).
const ALH = __HEADS__;
// colour ramps: outline, dark, middle, light, shine. a = main, t = trim, g = extra
const ALK = {
  hide: { a: ['#33200f', '#7a4f2a', '#b17a43', '#d9a667', '#f0cd97'], t: ['#51402f', '#a58d6b', '#dccaa4', '#f4ead0', '#fffaf0'], legs: ['#2c1c12', '#59402b', '#7a5a3c', '#97744f', '#b28d64'] },
  wool: { a: ['#1a2f23', '#38623f', '#579159', '#86bb78', '#b9dea1'], t: ['#4a4038', '#b3a58e', '#e6dcc4', '#faf4e2', '#ffffff'], legs: ['#26242e', '#48465a', '#66647c', '#8583a0', '#a5a4bf'] },
  scrap: { a: ['#1f222b', '#505766', '#838c9c', '#b6bfcc', '#f0f5fa'], t: ['#2c150f', '#74371d', '#b05c2e', '#d98a4a', '#f4bb7c'], legs: ['#201c20', '#413a3f', '#5e5559', '#7a7074', '#968c8e'] },
  fisher: { a: ['#46300f', '#b98018', '#efb429', '#ffd95c', '#fff2b0'], t: ['#16262f', '#2f5262', '#4e7f90', '#83b2bf', '#c0e0e6'], legs: ['#3f2c10', '#a5701a', '#d99c26', '#f2c04a', '#ffe08a'] },
  miner: { a: ['#36140b', '#9a3a1a', '#d9612a', '#f7914c', '#ffc68f'], t: ['#1b1c26', '#343748', '#4e5369', '#70778f', '#9aa2b8'], g: ['#7a5a1a', '#ffd24a', '#ffec9a', '#fffbe0', '#ffffff'], legs: ['#171820', '#2f3240', '#454a5c', '#5f667a', '#7d8598'] },
  watch: { a: ['#0d1020', '#1f2747', '#323f6d', '#4d5f97', '#8596cf'], t: ['#3a2510', '#9a6a1e', '#dca536', '#ffd76a', '#fff3bc'], g: ['#3b3a44', '#a4a2ae', '#dcdbe2', '#f7f7fa', '#ffffff'], legs: ['#12131d', '#282b3b', '#3b4054', '#535a72', '#6f7791'] },
  shell: { a: ['#350d1b', '#83263a', '#c5464c', '#ec7a68', '#ffbda0'], t: ['#4d3a30', '#b79c7c', '#ead7b2', '#fbf1d8', '#ffffff'], legs: ['#2a1220', '#542438', '#77364a', '#97505f', '#b57078'] },
  choir: { a: ['#36303f', '#8b8299', '#c9c1d5', '#eee8f3', '#ffffff'], t: ['#1c1130', '#472a74', '#7548bd', '#a47ce8', '#dcc6ff'], legs: ['#322b3c', '#7a7188', '#aaa1b8', '#cbc3d6', '#e5dfec'] },
  frost: { a: ['#1f3a5a', '#6496c2', '#9fcbe8', '#d4eefb', '#ffffff'], t: ['#5a6a7c', '#b7c8d6', '#e6eff5', '#ffffff', '#ffffff'], legs: ['#1d3049', '#466c92', '#6b94b8', '#95b9d5', '#c0dbec'] },
  ember: { a: ['#0f0a12', '#291d2d', '#433146', '#665067', '#a48fa6'], t: ['#611206', '#d1360f', '#ff7a1e', '#ffc24c', '#fff4b8'], legs: ['#120c14', '#271c2a', '#3a2b3d', '#524054', '#6f5b70'] },
  keeper: { a: ['#1a2540', '#56709a', '#92afd2', '#cfe3f6', '#ffffff'], t: ['#5a431a', '#c79a38', '#ffdd70', '#fff4b8', '#ffffff'], g: ['#1f5f7a', '#48c8e8', '#a0f0ff', '#e6fdff', '#ffffff'], cape: ['#10163a', '#1f2c66', '#31459a', '#5068c0', '#8098e0'], legs: ['#18203a', '#34466c', '#50688f', '#748db0', '#a0b6d0'] },
  deep: { a: ['#07202a', '#115058', '#1c7f78', '#45b79b', '#a4efcc'], t: ['#523410', '#c08a22', '#f7c13c', '#ffe586', '#fffbe0'], g: ['#561530', '#bd3858', '#f0687a', '#ffa9a2', '#ffe3d6'], cape: ['#2a0c26', '#5c1c48', '#8c2f64', '#b54e80', '#d880a4'], legs: ['#081c28', '#123f4c', '#1b5f68', '#2f8484', '#5cb0a4'] },
};
// ---- heads. paint(f, s, u, m): f forward, s side, u up, all -1..1 on a ball; m is what the pixel was: 1 hair, 2 skin, 3 eye.
// It answers [ramp, shade shift] or null to leave the pixel alone. add: balls in the same space, [f, s, u, radius, ramp, shade shift]
const ALHEAD = {
  hide: { paint: (f, s, u, m) => m !== 1 ? null : u < .16 ? ['t', 0] : Math.abs(s) < .09 && f < .75 ? ['a', -2] : ['a', 0], add: [[.05, .62, .86, .27, 't', -1], [.05, -.62, .86, .27, 't', -1], [.1, .66, .9, .17, 'a', -1], [.1, -.66, .9, .17, 'a', -1], [.1, .88, -.08, .26, 't', 0], [.1, -.88, -.08, .26, 't', 0], [.1, .86, -.34, .21, 't', -1], [.1, -.86, -.34, .21, 't', -1]] },
  wool: { paint: (f, s, u, m) => m !== 1 ? null : u < .2 ? ['t', Math.floor((Math.atan2(s, f) + 9) * 5) % 2 ? 0 : -1] : u > .42 && u < .62 ? ['t', 0] : ['a', 0], add: [[-.05, 0, 1.14, .31, 't', 0]] },
  scrap: { paint: (f, s, u, m) => m !== 1 ? null : u < .18 ? ['a', Math.floor((Math.atan2(s, f) + 9) * 2.2) !== Math.floor((Math.atan2(s, f) + 9.12) * 2.2) ? 2 : -1] : s > .15 && f > -.5 && u > .3 && s + u * .4 < .95 ? ['t', 0] : Math.abs(s) < .08 ? ['a', 1] : ['a', 0], add: [[1.02, 0, .1, .13, 'a', 1], [1.05, 0, -.08, .12, 'a', 0], [0, 0, 1.08, .17, 't', 0], [.1, 1, .05, .2, 't', 0], [.1, -1, .05, .2, 'a', 0]] },
  fisher: { paint: (f, s, u, m) => m !== 1 ? null : u > .3 && u < .46 ? ['t', 0] : Math.abs(s) < .06 && u > .46 ? ['a', -1] : ['a', 0], ring: [.2, 1.16, .1, 'a', 0, .14, .17] },
  miner: { paint: (f, s, u, m) => m !== 1 ? null : u < .16 ? ['t', 0] : Math.abs(s) < .13 ? ['a', 1] : Math.abs(s) > .5 && Math.abs(s) < .58 ? ['a', -1] : ['a', 0], add: [[.95, 0, .52, .33, 't', 1], [1.12, 0, .55, .24, 'g', -1]], ring: [.2, 1.12, .1, 'a', 0, .02, .13] },
  watch: { paint: (f, s, u, m) => m !== 1 ? null : u > .26 && u < .44 ? ['t', 0] : ['a', 0], add: [[.93, 0, .5, .2, 't', 1], [.5, 0, .97, .13, 'g', 0], [.2, 0, 1.12, .15, 'g', 0], [-.12, 0, 1.18, .17, 'g', 0], [-.45, 0, 1.08, .17, 'g', 0], [-.75, 0, .85, .15, 'g', 0]], ring: [.2, 1.16, .1, 'a', 0, .08, .14] },
  shell: { paint: (f, s, u, m) => m !== 1 ? null : u < .12 ? ['t', -1] : Math.floor((f + 2) * 3.2) !== Math.floor((f + 2.11) * 3.2) ? ['a', -2] : ['a', 0], add: [[.62, 0, .9, .16, 't', 0], [.1, 0, 1.1, .19, 't', 0], [-.45, 0, 1.02, .17, 't', 0], [.2, .92, .45, .2, 't', 0], [.25, 1.14, .66, .13, 't', 1], [.2, -.92, .45, .2, 't', 0], [.25, -1.14, .66, .13, 't', 1]] },
  choir: { paint: (f, s, u, m) => m === 3 ? ['t', 2] : m === 2 ? ['t', -3] : u < .1 && f > 0 || Math.abs(s) < .1 ? ['t', 0] : ['a', 0], add: [[-.5, 0, .95, .4, 'a', 0], [-.85, 0, 1.02, .25, 'a', -1], [.97, 0, .5, .15, 't', 1], [-.75, 0, -.35, .5, 'a', -1]] },
  frost: { paint: (f, s, u, m) => m !== 1 ? null : u < .24 || f > .72 && u < .5 ? ['t', 0] : ['a', 0], add: [[.15, .8, .62, .24, 'a', 1], [.15, 1.08, .8, .19, 'a', 1], [.15, 1.2, 1.05, .15, 'a', 2], [.15, 1.16, 1.28, .11, 'a', 2], [.15, -.8, .62, .24, 'a', 1], [.15, -1.08, .8, .19, 'a', 1], [.15, -1.2, 1.05, .15, 'a', 2], [.15, -1.16, 1.28, .11, 'a', 2], [.2, .95, -.15, .27, 't', 0], [.2, -.95, -.15, .27, 't', 0]] },
  ember: { paint: (f, s, u, m) => m !== 1 ? null : u < .14 ? ['a', -1] : Math.abs(Math.sin(f * 5 + s * 3) + Math.sin(s * 7 - u * 5)) < .2 ? ['t', 0] : ['a', 0], add: [[.72, 0, .8, .15, 't', -1], [.45, 0, 1.03, .2, 't', 0], [.1, 0, 1.2, .25, 't', 1], [-.25, 0, 1.18, .24, 't', 0], [-.58, 0, .98, .2, 't', 0], [-.85, 0, .72, .16, 't', -1], [.1, 0, 1.42, .13, 't', 1], [.1, .98, .2, .2, 'a', 0], [.1, -.98, .2, .2, 'a', 0]] },
  keeper: { paint: (f, s, u, m) => m !== 1 ? null : u < .2 ? ['t', 0] : Math.abs(s) < .1 && u < .9 ? ['t', 0] : Math.abs(Math.abs(s) - .52) < .06 ? ['a', -1] : ['a', 0], add: [[.93, 0, .42, .22, 'g', 1], ...[-3, -2, -1, 0, 1, 2, 3].map(i => { const a = i * .5; return [.5, Math.sin(a) * .56, 1.42 - Math.cos(a) * .52, .19 - Math.abs(i) * .025, 't', 0]; }), [0, .97, .1, .22, 't', 0], [0, -.97, .1, .22, 't', 0]] },
  deep: { paint: (f, s, u, m) => m !== 1 ? null : u > .3 && u < .52 ? ['t', 0] : ['a', (Math.floor(u * 6 + 9) + Math.floor((Math.atan2(s, f) + 9) * 3)) % 2 ? 0 : -1], add: [...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(i => { const a = i * Math.PI / 4, r = i % 2 ? .8 : .84; return i % 2 ? [[Math.cos(a) * r, Math.sin(a) * r, .7, .12, 't', 0]] : [[Math.cos(a) * r, Math.sin(a) * r, .7, .14, 't', 0], [Math.cos(a) * r, Math.sin(a) * r, .93, .13, i ? 't' : 'g', 1]]; }), [.92, 0, .42, .17, 'g', 0]] },
};
for (const k in ALHEAD) { const h = ALHEAD[k]; h.add = h.add || []; if (h.ring) { const [u, r, b, c, sh, back, tilt] = h.ring; for (let q0 = .92; q0 <= 1.001; q0 += .02) for (let i = 0; i < 40; i++) { const a = i * Math.PI / 20, out = r - back * Math.cos(a), q = .9 + (out - .9) * (q0 - .92) / .08; h.add.push([Math.cos(a) * q, Math.sin(a) * q, u + tilt * Math.cos(a) - (q - .9) * .35, b, c, sh, q0 > .99 ? 2 : 1]); } } }
// ---- bodies. paint(f, s, h): f and s around the chest, h 0 at the collar to 1 at the hem. pads: shoulder balls; cape: the pack turns into one
const alStep = (v, n) => Math.floor(v * n) !== Math.floor((v + .1) * n);
const ALBODY = {
  hide: { paint: (f, s, h) => h < .2 || h > .9 ? ['t', 0] : f > 0 && Math.abs(s) < .16 ? alStep(h, 4) ? ['t', 0] : ['a', -2] : ['a', 0], pads: [[.92, .3, 't', 0]] },
  wool: { paint: (f, s, h) => h > .34 && h < .5 ? ['t', 0] : h > .62 && h < .74 ? ['t', Math.floor((s + 2) * 6) % 2 ? -1 : 0] : h > .92 ? ['t', -1] : ['a', 0] },
  scrap: { paint: (f, s, h) => alStep(h, 3) ? ['a', -2] : s > .1 && h > .3 && h < .66 && f > -.2 ? ['t', 0] : Math.abs(s) > .55 && Math.abs(s) < .7 && Math.floor(h * 8) % 3 === 1 ? ['a', 2] : ['a', 0], pads: [[.98, .42, 't', 0, 1], [-.98, .42, 'a', 0, 1]], glove: 'a' },
  fisher: { paint: (f, s, h) => f > 0 && Math.abs(s) < .1 ? ['a', -2] : f > 0 && s > .12 && s < .34 && Math.floor(h * 9) % 3 === 1 ? ['t', 1] : h > .9 ? ['a', -1] : ['a', 0] },
  miner: { paint: (f, s, h) => Math.abs(Math.abs(s) - .48) < .14 ? ['a', 0] : h > .5 && h < .64 ? ['a', 0] : f > 0 && Math.abs(s) < .12 && h > .5 && h < .7 ? ['g', 0] : ['t', 0], pads: [[.92, .3, 't', 1]] },
  watch: { paint: (f, s, h) => h < .14 ? ['t', 0] : f > 0 && Math.abs(Math.abs(s) - .42) < .1 && Math.floor(h * 9) % 2 === 1 ? ['t', 1] : f < .3 && Math.abs(s - (h - .5) * 1.5) < .17 ? ['g', 0] : h > .9 ? ['t', -1] : ['a', 0], pads: [[.95, .33, 't', 0]], glove: 'g' },
  shell: { paint: (f, s, h) => alStep(h, 4) ? ['a', -2] : f > 0 && Math.abs(s) < .4 && h > .2 ? ['t', 0] : ['a', 0], pads: [[.98, .42, 'a', 1], [1.32, .2, 't', 1]], glove: 'a' },
  choir: { paint: (f, s, h) => Math.abs(s) < .14 ? ['t', 0] : f > 0 && Math.abs(s) < .5 && h < .3 ? ['t', -1] : h > .88 ? ['t', 0] : ['a', 0], robe: 1 },
  frost: { paint: (f, s, h) => h < .24 || h > .88 || f > 0 && Math.abs(s) < .17 ? ['t', 0] : Math.abs(Math.abs(s) - .55) < .1 && h > .4 && h < .7 ? ['a', 2] : ['a', 0], pads: [[.92, .44, 't', 0]], glove: 't' },
  ember: { paint: (f, s, h) => Math.abs(Math.sin(s * 6 + h * 7) + Math.sin(s * 4 - h * 9)) < .3 ? ['t', 0] : ['a', 0], pads: [[.98, .42, 'a', 1], [1.05, .22, 't', 1, 0, -.3]], glove: 'a' },
  keeper: { paint: (f, s, h) => h < .14 || h > .9 ? ['t', 0] : f > 0 && Math.hypot(s * 1.1, (h - .42) * 1.7) < .27 ? ['g', 1] : f > 0 && Math.hypot(s * 1.1, (h - .42) * 1.7) < .5 ? ['t', 0] : alStep(h, 2) && h > .5 ? ['a', -2] : ['a', 0], pads: [[.98, .46, 'a', 0], [1.12, .22, 't', 0, 0, -.32]], glove: 'a', cape: 1 },
  deep: { paint: (f, s, h) => h < .14 || h > .9 ? ['t', 0] : ['a', (Math.floor(h * 6) + Math.floor((s + 3) * 4)) % 2 ? 1 : -1], pads: [[.98, .42, 'g', 0], [1.3, .24, 'g', 1, 0, -.25], [1, .2, 'g', 1, 0, -.45]], glove: 't', cape: 1 },
};
// boots: ramp of the boot, ramp of the band at the top
const ALFEET = { hide: ['a', 't'], wool: ['t', 'a'], scrap: ['a', 't'], fisher: ['t', 't'], miner: ['t', 'a'], watch: ['a', 't'], shell: ['a', 't'], choir: ['a', 't'], frost: ['a', 't'], ember: ['a', 't'], keeper: ['a', 't'], deep: ['a', 't'] };
const alRGB = {}; const alC = (set, r, i) => { const K = ALK[set], h = (K[r] || K.a)[Math.max(0, Math.min(4, i))]; return alRGB[h] || (alRGB[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]); };
// what a pixel of the hero is: [class, shade 0..3]. 1 hair, 2 skin, 3 dark line, 4 tunic, 5 scarf, 6 trousers, 7 boots, 8 pack, 9 belt, 10 something else (a weapon, a swing)
const ALPAL = (() => { const o = []; const add = (c, l) => l.forEach(([h, s]) => o.push([parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), c, s]));
  add(1, [['a8693a', 2], ['7a4628', 1], ['4a2a1c', 0], ['432a28', 0]]); add(2, [['f0b48c', 2], ['ffd9b8', 3], ['b8735a', 1], ['644a48', 0], ['513336', 0], ['503736', 0]]);
  add(3, [['3b2425', 0], ['2a1a21', 0], ['331f23', 0], ['22182a', 0], ['3d2c2b', 0], ['372a42', 0], ['352a47', 0], ['37293a', 0], ['3b3045', 0], ['362828', 0], ['312b2b', 0], ['3b1626', 0], ['3d212a', 0], ['3e272c', 0]]);
  add(4, [['3a62b0', 2], ['5a8ad8', 3], ['24396e', 1], ['252e55', 0], ['1d1f3d', 0], ['303c63', 0], ['212649', 0]]); add(5, [['c8423c', 2], ['ef7058', 3], ['7a1f2a', 0]]);
  add(6, [['86684c', 2], ['a8896a', 3], ['5a4636', 1], ['3f3032', 0], ['34262c', 0], ['322f43', 0]]); add(7, [['47302a', 1], ['664538', 2], ['291c26', 0], ['2a1d18', 0], ['1f151f', 0], ['34232b', 0], ['2d2028', 0], ['30242a', 0]]);
  add(8, [['7c4a2a', 1], ['4e2e1c', 0], ['8c8a5a', 2], ['b4b27a', 3], ['5c5a3a', 1], ['413b36', 0], ['a66a3c', 2]]); add(9, [['f0aa22', 3], ['4e3231', 0], ['462c2e', 0]]); return o; })();
const alMemo = new Map();
function alKind(r, g, b) { const id = r << 16 | g << 8 | b; let v = alMemo.get(id); if (v !== undefined) return v; let best = 9e9; v = null; for (const q of ALPAL) { const d = Math.max(Math.abs(q[0] - r), Math.abs(q[1] - g), Math.abs(q[2] - b)); if (d < best) { best = d; v = q; } } if (best > 5) v = null; alMemo.set(id, v); return v; }
// ---- the painter: one 64x64 cell. src = the frame's own pixels in the cell, hx hy = middle of the head
const ALN = 64, ALX = 32, ALY = 50, ALR = 9.8, ALCA = Math.cos(.61), ALSA = Math.sin(.61), alZ = new Float32Array(ALN * ALN), alCls = new Uint8Array(ALN * ALN), alShade = new Uint8Array(ALN * ALN), alNew = new Uint8Array(ALN * ALN);
const ALL = [-.5, -.68, .54];
function alBalls(out, set, list, cx, cy, R, dir, layer) {
  const sn = Math.sin(dir * Math.PI / 4), cs = Math.cos(dir * Math.PI / 4);
  for (const [f, s, u, r0, ramp, sh, flat] of list) { // flat: part of a brim, lit from above and not like a ball
    const X = f * sn + s * cs, D = f * cs - s * sn, bx = cx + X * R, by = cy + (-u * ALCA + D * ALSA) * R, bz = (u * ALSA + D * ALCA) * R, r = r0 * R;
    for (let y = Math.max(0, Math.floor(by - r)); y <= Math.min(ALN - 1, by + r); y++) for (let x = Math.max(0, Math.floor(bx - r)); x <= Math.min(ALN - 1, bx + r); x++) {
      const nx = (x - bx) / r, ny = (y - by) / r, q = nx * nx + ny * ny; if (q > 1) continue; const nz = Math.sqrt(1 - q), z = bz + nz * r, i = y * ALN + x; if (z <= alZ[i]) continue;
      const l = nx * ALL[0] + ny * ALL[1] + nz * ALL[2], c = alC(set, ramp, (flat ? flat === 2 ? (ny > .1 ? 1 : 3) : X < -.2 ? 3 : 2 : l > .88 ? 4 : l > .5 ? 3 : l > .05 ? 2 : 1) + sh); alZ[i] = z; alNew[i] = layer; out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = 255; } }
}
function alPaint(src, out, look, hx, hy, dir) {
  const put = (i, c) => { out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = 255; }, sn = Math.sin(dir * Math.PI / 4), cs = Math.cos(dir * Math.PI / 4), H = look.head && ALHEAD[look.head], B = look.body && ALBODY[look.body], F = look.feet && ALFEET[look.feet];
  // the middle of the chest leans with the head
  const tx = ALX + (hx - ALX) * .55, top = hy + 7.5, hem = Math.max(top + 7, hy + 17.5);
  alNew.fill(0);
  for (let y = 0; y < ALN; y++) for (let x = 0; x < ALN; x++) { const i = y * ALN + x, j = i * 4; let c = 0, s = 0; if (src[j + 3] > 100) { const k = alKind(src[j], src[j + 1], src[j + 2]); if (k) { c = k[3]; s = k[4]; } else c = 10; const d = Math.hypot(x - hx, y - hy);
      if (c === 1 && (d > 13 || y > hy + 9 && d > 10.6)) c = 8; else if (c === 8 && d < 9) c = 1; else if (c === 3 && y > ALY - 6) c = 7; else if (c === 7 && y < ALY - 8) c = 3; else if (c === 7 && s === 2 && y < ALY - 5.5) { c = 6; s = 1; }
    } alCls[i] = c; alShade[i] = s; }
  for (let y = 1; y < ALN - 1; y++) for (let x = 1; x < ALN - 1; x++) {
    const i = y * ALN + x, c = alCls[i], sh = alShade[i]; if (!c || c === 10) continue; const nx = (x - hx) / ALR, ny = (y - hy) / ALR, q = nx * nx + ny * ny, onHead = q < 1.3;
    if (H && onHead && (c === 1 || c === 2 || c === 3)) {
      const nz = Math.sqrt(Math.max(0, 1 - q)), k = q > 1 ? Math.sqrt(q) : 1, X = nx / k, Y = ny / k, u = -Y * ALCA + nz * ALSA, D = Y * ALSA + nz * ALCA, f = X * sn + D * cs, s = X * cs - D * sn;
      const eye = c === 3 && q < .72 && f > .3, m = c === 1 ? 1 : c === 2 ? 2 : eye ? 3 : 0; if (!m) { if (q > .7 && u > -.25) put(i, alC(look.head, 'a', 0)); continue; } if (m !== 1 && u > .45) continue;
      const r = H.paint(f, s, u, m); if (!r) continue; const l = X * ALL[0] + Y * ALL[1] + nz * ALL[2]; let v = m === 1 ? sh === 0 ? 1 : l > .93 ? 4 : l > .62 ? 3 : l > .12 ? 2 : 1 : 3; if (q > 1.02 && m === 1) v = Math.min(v, 1); put(i, alC(look.head, r[0], Math.max(m === 1 ? 1 : 0, v + r[1]))); continue;
    }
    if (B && c === 4) { const h = (y - top) / (hem - top), a = Math.max(-1, Math.min(1, (x - tx) / 7.2)), D = Math.sqrt(1 - a * a), r = B.paint(a * sn + D * cs, a * cs - D * sn, Math.max(0, Math.min(1, h))); put(i, sh === 0 ? alC(look.body, 'a', 0) : alC(look.body, r[0], Math.max(1, sh + r[1]))); }
    else if (B && B.glove && c === 2 && !onHead) put(i, alC(look.body, B.glove, sh + 1));
    else if (B && B.cape && c === 8) put(i, alC(look.body, 'cape', sh === 0 ? 0 : Math.min(3, sh + (x < tx ? 1 : 0))));
    else if (B && B.robe && c === 6 && y < ALY - 5) put(i, alC(look.body, 'a', sh));
    else if (F && c === 6) put(i, alC(look.feet, 'legs', sh));
    else if (F && c === 7) { const up = alCls[i - ALN] === 6 || alCls[i - ALN * 2] === 6; put(i, alC(look.feet, up && sh ? F[1] : F[0], sh === 0 ? 0 : sh + 1)); }
  }
  if (H && H.add.length) { for (let i = 0; i < alZ.length; i++) { const c = alCls[i]; if (!c) { alZ[i] = -99; continue; } if (c === 10) { alZ[i] = 99; continue; } const nx = (i % ALN - hx) / ALR, ny = ((i / ALN | 0) - hy) / ALR, q = nx * nx + ny * ny; alZ[i] = q < 1 && c <= 3 ? Math.sqrt(1 - q) * ALR : -9; } alBalls(out, look.head, H.add, hx, hy, ALR, dir, 1); }
  if (B && B.pads) { const L = []; for (const [s, r, c, sh, one, u] of B.pads) for (const m of one ? [1] : [1, -1]) L.push([0, s * m, u ? -u + .1 : .1, r, c, sh]);
    for (let i = 0; i < alZ.length; i++) { const c = alCls[i], x = i % ALN; alZ[i] = alNew[i] || c === 1 || c === 10 || (c === 2 || c === 3 || c === 5) && Math.hypot(x - hx, (i / ALN | 0) - hy) < 11 ? 99 : c === 0 ? -99 : c === 4 || c === 9 || c === 3 ? 7 * Math.sqrt(Math.max(0, 1 - ((x - tx) / 7.5) ** 2)) - 3 : c === 8 ? (cs < 0 ? 7 : -5) : -4; } alBalls(out, look.body, L, tx, top + 3, 7.4, dir, 2); }
  // a dark line round everything that was added
  for (let y = 1; y < ALN - 1; y++) for (let x = 1; x < ALN - 1; x++) { const i = y * ALN + x; if (alNew[i]) continue; const n = alNew[i - 1] || alNew[i + 1] || alNew[i - ALN] || alNew[i + ALN]; if (!n || alCls[i] === 10) continue; if (!alCls[i]) put(i, alC(n === 1 ? look.head : look.body, 'a', 0)); }
}
// ---- the layer over a sheet
let AL = { key: '', sheets: {}, off: 0, work: null };
const alLook = () => { try { return typeof armLook === 'function' ? armLook() : null; } catch (e) { return null; } };
const alKey = l => l ? (l.head || '') + '|' + (l.body || '') + '|' + (l.feet || '') : '||';
function alRow(store, k, row, look) {
  const s = V2[k], hd = ALH[k]; if (!s || !s.img || !hd) return null; let t = store[k]; if (!t) t = store[k] = { c: mk(s.n * ALN, 8 * ALN, () => {}), rows: 0 }; if (t.rows & 1 << row) return t.c;
  const W = AL.work || (AL.work = mk(ALN, ALN, () => {})), w = W._g || (W._g = W.getContext('2d', { willReadFrequently: true })), g = t.c.getContext('2d');
  for (let f = 0; f < s.n; f++) { const o = (row * s.n + f) * 3, hx = ALX - .5 + hd.charCodeAt(o) - 81, hy = ALY - 23.3 + hd.charCodeAt(o + 1) - 81; w.clearRect(0, 0, ALN, ALN);
    // only this frame's own pixels: a neighbour must not leak into the cell
    const x0 = Math.max(0, s.px - ALX), y0 = Math.max(0, s.py - ALY), x1 = Math.min(s.fw, s.px - ALX + ALN), y1 = Math.min(s.fh, s.py - ALY + ALN); w.drawImage(s.img, f * s.fw + x0, row * s.fh + y0, x1 - x0, y1 - y0, x0 - s.px + ALX, y0 - s.py + ALY, x1 - x0, y1 - y0);
    const src = w.getImageData(0, 0, ALN, ALN), out = w.createImageData(ALN, ALN); alPaint(src.data, out.data, look, hx, hy, +hd[o + 2]); g.putImageData(out, f * ALN, row * ALN); }
  t.rows |= 1 << row; return t.c;
}
// called by v2draw right after a hero sheet was drawn with its corner at dx, dy
function alDraw(k, f, row, dx, dy) {
  if (AL.off) return; const l = alLook(), key = alKey(l); if (key === '||') return; if (key !== AL.key) { AL.key = key; AL.sheets = {}; }
  try { const c = alRow(AL.sheets, k, row, l), s = V2[k]; if (c) ctx.drawImage(c, f * ALN, row * ALN, ALN, ALN, dx + (s.px - ALX) * V2PX, dy + (s.py - ALY) * V2PX, ALN * V2PX, ALN * V2PX); } catch (e) { AL.off = 1; console.warn('armour cannot be drawn on this device', e); }
}
// ---- pictures for menus ----
// what the hero looks like in these pieces, or null while the sprites are still loading
const alPics = {};
function armPortrait(look, dir = 7) {
  if (!V2READY) return null; const id = alKey(look) + dir; if (alPics[id]) return alPics[id]; const s = V2.hero_idle, st = {}; let c = null; try { c = alKey(look) === '||' ? null : alRow(st, 'hero_idle', dir, look); } catch (e) {}
  return alPics[id] = mk(40, 44, g => { g.drawImage(s.img, 0, dir * s.fh, s.fw, s.fh, 20 - s.px, 42 - s.py, s.fw, s.fh); if (c) g.drawImage(c, 0, dir * ALN, ALN, ALN, 20 - ALX, 42 - ALY, ALN, ALN); }).toDataURL();
}
// icons, 24x24, made from the same patterns so a piece looks the same in the bag and on you
const ALT = { body: ['........................', '........................', '.......oo......oo.......', '.....oo33oooooo33oo.....', '....o3333o1111o3322o....', '...o33333310013322221...', '..o3333333333332222221..', '..o3333333333332222221..', '.o33333333333322222111o.', '.o333o3333333322221o11o.', '.o33oo3333333322221oo1o.', '.o22o.333333332222o.o1o.', '.o22o.o33333322222o.o1o.', '..oo..o33333322221o..o..', '......o33333322221o.....', '......o33333222221o.....', '......o33332222211o.....', '......o33322222211o.....', '......o33222222111o.....', '......o32222221111o.....', '.......oooooooooooo.....', '........................'],
  feet: ['........................', '........................', '........................', '........................', '...oooooo....oooooo.....', '...obbbbbo...obbbbbo....', '...obbbbbo...obbbbbo....', '...o33221o...o33221o....', '...o33221o...o33221o....', '...o33221o...o33221o....', '...o33221oo..o33221oo...', '...o333221oo.o333221oo..', '...o33332211oo33332211o.', '...o33322221oo33322221o.', '...o22222211oo22222211o.', '...oooooooooooooooooooo.', '........................'] };
const alIcons = {};
function armIcon(set, slot) {
  const id = set + '_' + slot; if (alIcons[id]) return alIcons[id]; if (!ALK[set]) set = 'hide';
  return alIcons[id] = mk(24, 24, g => { const im = g.createImageData(24, 24), d = im.data, put = (x, y, c) => { if (x < 0 || y < 0 || x > 23 || y > 23) return; const i = (y * 24 + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
    if (slot === 'head') { const src = new Uint8ClampedArray(ALN * ALN * 4), out = new Uint8ClampedArray(ALN * ALN * 4); const hx = 31.5, hy = 30;
      for (let y = 14; y < 46; y++) for (let x = 14; x < 50; x++) { const nx = (x - hx) / ALR, ny = (y - hy) / ALR, q = nx * nx + ny * ny; if (q > 1.1) continue; const nz = Math.sqrt(Math.max(0, 1 - q)), u = -ny * ALCA + nz * ALSA, D = ny * ALSA + nz * ALCA, f = -nx * .7071 + D * .7071; if (u < (set === 'choir' ? -.45 : -.08)) continue; const j = (y * ALN + x) * 4, c = q > .94 ? [59, 36, 37] : set === 'choir' && f > .45 && u < .22 ? [240, 180, 140] : [168, 105, 58]; src[j] = c[0]; src[j + 1] = c[1]; src[j + 2] = c[2]; src[j + 3] = 255; }
      alPaint(src, out, { head: set }, hx, hy, 7); let x0 = 99, y0 = 99, x1 = 0, y1 = 0; for (let y = 0; y < ALN; y++) for (let x = 0; x < ALN; x++) if (out[(y * ALN + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const ox = Math.round((x0 + x1) / 2) - 12, oy = Math.round((y0 + y1) / 2) - 12; for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const j = ((y + oy) * ALN + x + ox) * 4; if (out[j + 3]) put(x, y, [out[j], out[j + 1], out[j + 2]]); } }
    else { const T = ALT[slot], F = ALFEET[set], B = ALBODY[set]; T.forEach((r, y) => [...r].forEach((q, x) => { if (q === '.') return; const Y = y + (slot === 'body' ? 1 : 2); if (q === 'o') return put(x, Y, alC(set, 'a', 0)); if (slot === 'feet') return put(x, Y, q === 'b' ? alC(set, F[1], x % 10 < 6 ? 3 : 2) : alC(set, F[0], +q + (q === '3' && y === 12 ? 1 : 0)));
        const sleeve = x < 6 || x > 17, s = (x - 11.5) / 6, r2 = q === '0' ? null : B.paint(1, Math.max(-1, Math.min(1, sleeve ? .8 * Math.sign(s) : -s)), (y - 4) / 15); put(x, Y, q === '0' ? alC(set, 'a', 0) : B.glove && sleeve && y > 10 ? alC(set, B.glove, 3) : alC(set, r2[0], Math.max(1, Math.min(4, +q + r2[1])))); }));
      if (slot === 'body' && B.pads) for (const [s, r, c, sh, one, u] of B.pads) for (const m of one ? [1] : [1, -1]) { const X = 11.5 - s * m * 7.6, Y = 7 + (u || 0) * 9, R = r * 7.6; for (let y = Math.floor(Y - R - 1); y <= Y + R + 1; y++) for (let x = Math.floor(X - R - 1); x <= X + R + 1; x++) { const nx = (x - X) / R, ny = (y - Y) / R, q = nx * nx + ny * ny; if (q <= 1) { const l = nx * ALL[0] + ny * ALL[1] + Math.sqrt(1 - q) * ALL[2]; put(x, y, alC(set, c, (l > .88 ? 4 : l > .5 ? 3 : l > .05 ? 2 : 1) + sh)); } else if (Math.hypot(x - X, y - Y) < R + .9 && x >= 0 && y >= 0 && x < 24 && !d[(y * 24 + x) * 4 + 3]) put(x, y, alC(set, 'a', 0)); } } }
    g.putImageData(im, 0, 0); });
}
const armIconURL = (set, slot) => { const c = armIcon(set, slot); return c._u || (c._u = c.toDataURL()); };
XT.armlook = { sets: () => Object.keys(ALK), sheets: () => Object.keys(ALH), stat: () => ({ key: AL.key, off: AL.off, rows: Object.values(AL.sheets).reduce((n, t) => n + t.rows.toString(2).split('1').length - 1, 0) }), icon: armIconURL, portrait: armPortrait,
  sheet: (k, look) => { const st = {}, s = V2[k]; const c = mk(s.img.width, s.img.height, g => { g.drawImage(s.img, 0, 0); for (let r = 0; r < 8; r++) { const o = alRow(st, k, r, look); for (let f = 0; f < s.n; f++) g.drawImage(o, f * ALN, r * ALN, ALN, ALN, f * s.fw + s.px - ALX, r * s.fh + s.py - ALY, ALN, ALN); } }); return c.toDataURL(); },
  time: look => { const st = {}, t = performance.now(); let n = 0; for (const k in ALH) for (let r = 0; r < 8; r++) { alRow(st, k, r, look); n++; } return [Math.round((performance.now() - t) / n * 100) / 100, n]; } };
