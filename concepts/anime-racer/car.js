// Original car designs, generated from parameters. No real-world makes.
import { THREE, mat, css } from './engine.js';
import { SHAPES } from './art.js';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const curve = pts => x => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i], t = (x - a) / (c - a); return b + (d - b) * (t * t * (3 - 2 * t) * .5 + t * .5); } return pts.at(-1)[1]; };

export const CARS = {
  hayate: { name: 'HAYATE', jp: '疾風', a: '#f7f5f0', b: '#e8203a', c: '#15182b', num: '86', rim: '#f2c230', lamp: '#fffbe0', wing: 'gt', stripe: 'slash',
    fx: 1.32, rx: -1.28, top: [[-2.15, .93], [-1.6, .97], [.7, .93], [1.3, .85], [1.8, .71], [2.2, .60]],
    cab: [[-1.72, .94], [-1.35, 1.08], [-.75, 1.27], [-.3, 1.315], [.1, 1.27], [.86, .91]], roofW: .55, hw: .86 },
  yurei: { name: 'YUREI', jp: '幽霊', a: '#2a2350', b: '#22e6d6', c: '#0c0a1c', num: '13', rim: '#22e6d6', lamp: '#c9fff8', wing: 'duck', stripe: 'flame',
    fx: 1.38, rx: -1.26, top: [[-2.15, .88], [-1.5, .93], [.4, .86], [1.3, .76], [1.8, .62], [2.2, .50]],
    cab: [[-1.9, .88], [-1.2, 1.07], [-.55, 1.19], [-.15, 1.215], [.2, 1.17], [1.1, .82]], roofW: .52, hw: .89 },
  mame: { name: 'MAMETA', jp: '豆太', a: '#ffc21f', b: '#ff5a1f', c: '#23202e', num: '07', rim: '#ffffff', lamp: '#fffbe0', wing: 'roof', stripe: 'check', round: 1,
    fx: 1.18, rx: -1.16, sx: .86, top: [[-2.15, .96], [-1.6, 1.0], [.8, .99], [1.4, .93], [1.9, .82], [2.2, .70]],
    cab: [[-2.12, .95], [-2.0, 1.22], [-1.7, 1.46], [-.8, 1.53], [.1, 1.47], [.95, .98]], roofW: .62, hw: .82 },
  kitsune: {name:  'KITSUNE', jp:  '狐', a:  '#ff7a2b', b:  '#fff6ea', c:  '#2a1420', num:  '09', rim:  '#fff6ea', lamp:  '#fff2c0', wing:  'gt', stripe:  'fox', fx:  1.34, rx:  -1.27, top:  [[-2.15, 0.9], [-1.6, 0.95], [0.6, 0.9], [1.3, 0.82], [1.8, 0.67], [2.2, 0.55]], cab:  [[-2.0, 0.92], [-1.35, 1.12], [-0.75, 1.245], [-0.28, 1.28], [0.12, 1.235], [0.98, 0.87]], roofW:  0.54, hw:  0.88},
  tora: {name:  'TORA', jp:  '虎', a:  '#ffb21f', b:  '#1a1626', c:  '#17131f', num:  '55', rim:  '#d9dbe6', lamp:  '#fff3c8', wing:  'duck', stripe:  'tiger', fx:  1.36, rx:  -1.25, top:  [[-2.15, 0.97], [-1.6, 1.02], [0.3, 1.0], [1.3, 0.965], [1.85, 0.89], [2.2, 0.79]], cab:  [[-1.95, 0.99], [-1.5, 1.14], [-1.02, 1.31], [-0.62, 1.345], [-0.24, 1.3], [0.52, 0.975]], roofW:  0.57, hw:  0.92},
  tsubame: {name:  'TSUBAME', jp:  '燕', a:  '#eaf6ff', b:  '#2456e6', c:  '#121a3a', num:  '22', rim:  '#2456e6', lamp:  '#eafcff', wing:  'lip', stripe:  'wing', sx:  0.9, fx:  1.28, rx:  -1.2, top:  [[-2.15, 0.86], [-1.6, 0.91], [0.5, 0.89], [1.3, 0.8], [1.8, 0.68], [2.2, 0.56]], cab:  [[-1.5, 0.89], [-1.12, 1.06], [-0.72, 1.19], [-0.38, 1.225], [-0.02, 1.185], [0.76, 0.865]], roofW:  0.52, hw:  0.83},
  raijin: {name:  'RAIJIN', jp:  '雷神', a:  '#8d1fe0', b:  '#ffe21f', c:  '#0d0818', num:  '01', rim:  '#ffe21f', lamp:  '#fffbd0', wing:  'gt', stripe:  'bolt', fx:  1.42, rx:  -1.24, top:  [[-2.15, 0.92], [-1.5, 0.96], [-0.3, 0.89], [0.9, 0.75], [1.6, 0.6], [2.2, 0.46]], cab:  [[-1.75, 0.93], [-1.05, 1.085], [-0.42, 1.15], [-0.02, 1.165], [0.36, 1.115], [1.28, 0.765]], roofW:  0.5, hw:  0.93},
  kaede: {name:  'KAEDE', jp:  '楓', a:  '#1f6b4a', b:  '#fff1cf', c:  '#1a1420', num:  '72', rim:  '#e9e4d8', lamp:  '#fff2c0', wing:  'lip', stripe:  'grand', fx:  1.44, rx:  -1.3, top:  [[-2.15, 0.86], [-1.6, 0.93], [-0.5, 0.92], [0.9, 0.93], [1.5, 0.9], [1.9, 0.82], [2.2, 0.72]], cab:  [[-2.0, 0.88], [-1.55, 1.05], [-1.12, 1.2], [-0.78, 1.245], [-0.44, 1.21], [0.22, 0.925]], roofW:  0.5, hw:  0.85},
  dango: {name:  'DANGO', jp:  '団子', a:  '#8fd3f0', b:  '#fff6e6', c:  '#4a2e2a', num:  '58', rim:  '#fff6e6', lamp:  '#fff8d8', wing: "lip", stripe:  'cream', round:  1, fx:  1.2, rx:  -1.18, sx:  0.8, top:  [[-2.15, 0.8], [-1.7, 0.98], [-0.9, 1.0], [0.7, 1.0], [1.4, 0.98], [1.9, 0.88], [2.2, 0.7]], cab:  [[-2.0, 0.93], [-1.72, 1.2], [-1.2, 1.42], [-0.5, 1.5], [0.12, 1.43], [0.82, 0.99]], roofW:  0.58, hw:  0.82},
  kabuto: {name:  'KABUTO', jp:  '兜', a:  '#e9ebf2', b:  '#23253a', c:  '#15151f', num:  '88', rim:  '#23253a', lamp:  '#fff6c8', wing:  'gt', stripe:  'retro', fx:  1.35, rx:  -1.3, top:  [[-2.15, 1.0], [-1.9, 1.01], [-0.9, 0.985], [0.9, 0.95], [1.6, 0.88], [2.0, 0.76], [2.2, 0.66]], cab:  [[-1.7, 0.99], [-1.42, 1.16], [-1.12, 1.315], [-0.7, 1.35], [-0.2, 1.325], [0.62, 0.965]], roofW:  0.6, hw:  0.9},
  inoshi: {name:  'INOSHI', jp:  '猪', a:  '#2456e6', b:  '#ffd23c', c:  '#14172c', num:  '17', rim:  '#ffd23c', lamp:  '#fffbe0', wing:  'roof', stripe:  'rally', round:  1, fx:  1.3, rx:  -1.2, sx:  0.92, top:  [[-2.15, 0.99], [-1.6, 1.02], [0.8, 1.0], [1.4, 0.96], [1.9, 0.86], [2.2, 0.76]], cab:  [[-2.12, 0.98], [-2.0, 1.2], [-1.72, 1.4], [-0.9, 1.47], [-0.1, 1.41], [0.78, 0.99]], roofW:  0.6, hw:  0.93},
};
const S = 700;

function painter(p, o) {
  const mk = k => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(3220 * k)); c.height = Math.max(1, Math.round(4200 * k)); const g = c.getContext('2d'); g.scale(k, k); return g; };
  const C = mk(o.k || 1), M = mk(o.k ? .001 : 1); /* a home-made livery is painted smaller, and keeps the factory lamps */ C.fillStyle = p.a; C.fillRect(0, 0, 3220, 4200); M.fillStyle = '#000'; M.fillRect(0, 0, 3220, 4200);
  const views = { sideL: [0, 945, x => (x + 2.3) * S, y => (1.35 - y) * S], sideR: [945, 1890, x => (x + 2.3) * S, y => 945 + (1.35 - y) * S],
    top: [1890, 3290, x => (x + 2.3) * S, z => 1890 + (z + 1) * S], front: [3290, 4200, z => (1 - z) * S, y => 3290 + (1.3 - y) * S, 0, 1400], back: [3290, 4200, z => 1610 + (1 + z) * S, y => 3290 + (1.3 - y) * S, 1610, 1400] };
  const on = (v, f) => { const w = views[v]; for (const g of [C, M]) { g.save(); g.beginPath(); g.rect(w[4] || 0, w[0], w[5] || 3220, w[1] - w[0]); g.clip(); } f(w[2], w[3]); C.restore(); M.restore(); };
  const poly = (v, pts, col, m = '#000', stroke) => on(v, (X, Y) => { for (const [g, k] of [[C, col], [M, m]]) { g.beginPath(); pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); if (stroke) { g.lineWidth = stroke * S; g.lineJoin = 'round'; if (g === C) { g.strokeStyle = k; g.stroke(); } } else { g.closePath(); g.fillStyle = k; g.fill(); g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = k; g.stroke(); } } });
  const disc = (v, x, y, rx, ry, col, m = '#000') => on(v, (X, Y) => { for (const [g, k] of [[C, col], [M, m]]) { g.beginPath(); g.ellipse(X(x), Y(y), rx * S, ry * S, 0, 0, 7); g.fillStyle = k; g.fill(); } });
  const text = (v, s, x, y, size, col, o = {}) => on(v, (X, Y) => { C.save(); C.translate(X(x), Y(y)); if (v === 'sideR') C.scale(-1, 1); if (o.rot) C.rotate(o.rot); if (o.skew) C.transform(1, 0, -.22, 1, 0, 0); C.font = `${size * S}px ${o.font || 'Dela Gothic One'}`; C.textAlign = 'center'; C.textBaseline = 'middle'; if (o.line) { C.lineWidth = o.line * S; C.strokeStyle = o.lineC || '#fff'; C.lineJoin = 'round'; C.strokeText(s, 0, 0); } C.fillStyle = col; C.fillText(s, 0, 0); C.restore(); });
  const both = f => { f('sideL'); f('sideR'); };
  // stickers: shapes are mirrored from side to side, words are turned round so they read from both
  const stick = (v, q) => on(v, (X, Y) => { C.save(); C.translate(X(q.x), Y(q.y)); C.rotate(q.r * Math.PI / 180); const [h, l] = [parseInt(q.c.slice(1, 3), 16), parseInt(q.c.slice(3, 5), 16)], edge = h * .3 + l * .6 > 105 ? '#15182b' : '#ffffff'; C.lineJoin = 'round'; C.fillStyle = q.c; C.strokeStyle = edge;
    if (q.k === 'text') { if (v === 'sideR') C.scale(-1, 1); C.font = `${q.s * S * .8}px "Dela Gothic One", sans-serif`; C.textAlign = 'center'; C.textBaseline = 'middle'; if (q.o) { C.lineWidth = q.s * S * .14; C.strokeText(q.t, 0, 0); } C.fillText(q.t, 0, 0); }
    else { const k = q.s * S / 100, d = SHAPES[q.k][1], l = typeof d === 'string' ? [[d, 0]] : d; C.scale(k, k); for (const pass of q.o ? [1, 0] : [0]) for (const [s, a] of l) { C.save(); C.rotate(a * Math.PI / 180); const h = new Path2D(s); if (pass) { C.lineWidth = 11; C.stroke(h); } else C.fill(h); C.restore(); } }
    C.restore(); });
  return { poly, disc, text, both, stick, C, M };
}
const GLASS = '#0f0', MATTE = '#00f', LAMP = '#f00';

export function paint(p, o = {}) {
  const P = painter(p, o), { poly, disc, text, both, stick } = P, trim = o.trim || p.stripe, cab = curve(p.cab), top = curve(p.top), k = p.c, W = p.fx, w2 = p.rx;
  // --- livery
  both(s => {
    if (p.stripe === 'slash') { poly(s, [[-2.4, .2], [-1.0, .2], [-.25, .95], [-2.4, .95]], p.b); poly(s, [[-.92, .2], [-.78, .2], [-.03, .95], [-.17, .95]], p.b); poly(s, [[-.7, .2], [-.64, .2], [.11, .95], [.05, .95]], k); poly(s, [[-2.4, .2], [2.4, .2], [2.4, .27], [-2.4, .27]], k, MATTE); }
    if (p.stripe === 'flame') { poly(s, [[2.4, .56], [1.0, .60], [.2, .50], [.5, .60], [-.6, .56], [-.2, .66], [-1.5, .68], [-2.4, .82], [-2.4, .74], [-1.3, .56], [-.5, .47], [-.8, .43], [.3, .42], [0, .36], [1.2, .42], [2.4, .46]], p.b); poly(s, [[-2.4, .1], [2.4, .1], [2.4, .26], [-2.4, .26]], k, MATTE); poly(s, [[-1.5, .285], [2.0, .285], [2.0, .305], [-1.5, .305]], '#ff3fa4'); }
    if (p.stripe === 'check') { poly(s, [[-2.4, .2], [2.4, .2], [2.4, .42], [-2.4, .42]], p.b); for (let i = 0; i < 34; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) poly(s, [[-2.4 + i * .14, .42 + j * .07], [-2.26 + i * .14, .42 + j * .07], [-2.26 + i * .14, .49 + j * .07], [-2.4 + i * .14, .49 + j * .07]], k); poly(s, [[-2.4, .1], [2.4, .1], [2.4, .25], [-2.4, .25]], k, MATTE); }
  });
  both(s => { const low = (h, c = k) => poly(s, [[-2.4, .1], [2.4, .1], [2.4, h], [-2.4, h]], c, MATTE);
    if (p.stripe === 'fox') { poly(s, [[-2.4, .2], [2.4, .2], [2.4, .30], [1.1, .36], [.2, .46], [-.7, .66], [-1.4, .98], [-1.75, .98], [-1.3, .72], [-1.8, .90], [-2.4, .98]], p.b); poly(s, [[-2.4, .46], [-1.9, .52], [-2.05, .60], [-1.6, .66], [-2.4, .74]], k); poly(s, [[2.4, .335], [1.1, .395], [.2, .495], [-.62, .69], [-.68, .66], [.2, .46], [1.1, .36], [2.4, .30]], k); low(.25); }
    if (p.stripe === 'tiger') { for (const [x, w, h] of [[-2.05, .13, .42], [-1.72, .11, .5], [-1.0, .14, .38], [-.66, .12, .52], [.46, .13, .45], [.8, .1, .36], [1.72, .12, .34], [2.02, .1, .24]]) { poly(s, [[x - .16, 1.05], [x + w, 1.05], [x + w * .7, .92 - h * .25], [x + w * .9, .9 - h * .55], [x + .03, .92 - h], [x - .01, .9 - h * .5], [x - .1, .92 - h * .22]], p.b); poly(s, [[x + .1, .25], [x + w + .16, .25], [x + w * .8, .25 + h * .4], [x + .02, .3 + h * .62], [x + .06, .25 + h * .3]], p.b); } low(.27); }
    if (p.stripe === 'wing') { poly(s, [[1.5, .74], [.1, .50], [-1.2, .60], [-2.4, .9], [-2.4, .78], [-1.1, .45], [-.1, .36], [.7, .42]], p.b); poly(s, [[.75, .39], [-.1, .33], [-1.1, .415], [-2.4, .72], [-2.4, .66], [-1.1, .375], [-.1, .295], [.6, .345]], '#ff4f8a'); low(.25, p.b); }
    if (p.stripe === 'bolt') { poly(s, [[2.4, .50], [1.2, .66], [1.32, .55], [.1, .74], [.3, .58], [-1.0, .78], [-.72, .62], [-2.4, .86], [-2.4, .70], [-.9, .46], [-1.1, .56], [.02, .42], [-.14, .52], [1.1, .40], [.98, .48], [2.4, .42]], p.b); poly(s, [[-2.4, .29], [2.4, .29], [2.4, .312], [-2.4, .312]], '#22e6ff'); low(.26); } });
  if (p.stripe === 'fox') { poly('top', [[2.4, -.3], [2.4, .3], [1.5, .22], [.9, 0], [1.5, -.22]], p.b); for (const z of [-1, 1]) poly('top', [[2.0, z * .5], [1.5, z * .36], [1.1, z * .5], [1.55, z * .56]], p.b); poly('top', [[-2.4, -.34], [-2.4, .34], [-.4, .1], [-.4, -.1]], p.b); }
  if (p.stripe === 'tiger') for (const z of [-1, 1]) for (let i = 0; i < 12; i++) { const x = -2.1 + i * .38; poly('top', [[x, z * .8], [x + .14, z * .8], [x + .24, z * (.3 + i % 3 * .09)], [x + .1, z * .5]], p.b); }
  if (p.stripe === 'wing') for (const z of [-1, 1]) { poly('top', [[2.3, z * .02], [1.2, z * .3], [.7, z * .72], [1.05, z * .72], [1.6, z * .36], [2.3, z * .14]], p.b); poly('top', [[-.4, z * .05], [-1.4, z * .2], [-2.4, z * .62], [-2.4, z * .42], [-1.4, z * .05]], p.b); }
  if (p.stripe === 'bolt') { poly('top', [[2.4, .06], [1.55, .2], [1.68, .06], [.7, .2], [.7, -.02], [1.5, -.14], [1.36, -.02], [2.4, -.16]], p.b); poly('top', [[-.4, .16], [-1.5, .24], [-1.36, .08], [-2.4, .2], [-2.4, -.04], [-1.3, -.16], [-1.46, 0], [-.4, -.1]], p.b); }
  // the old cars from the barns, and the rally car
  both(s => { const low = (h, c = k) => poly(s, [[-2.4, .1], [2.4, .1], [2.4, h], [-2.4, h]], c, MATTE);
    if (p.stripe === 'grand') { poly(s, [[-2.4, .60], [2.4, .60], [2.4, .70], [-2.4, .70]], p.b); poly(s, [[-2.4, .565], [2.4, .565], [2.4, .582], [-2.4, .582]], p.b); poly(s, [[-1.5, .25], [1.9, .25], [1.9, .30], [-1.5, .30]], '#c9ccd8'); low(.24); }
    if (p.stripe === 'cream') { poly(s, [[-2.4, .1], [2.4, .1], [2.4, .60], [1.5, .62], [.9, .72], [.1, .60], [-1.0, .60], [-2.4, .68]], p.b); poly(s, [[2.4, .60], [1.5, .62], [.9, .72], [.1, .60], [-1.0, .60], [-2.4, .68], [-2.4, .705], [-1.0, .625], [.1, .625], [.9, .745], [1.5, .645], [2.4, .625]], '#c9ccd8'); low(.24); }
    if (p.stripe === 'retro') { poly(s, [[-2.4, .1], [2.4, .1], [2.4, .52], [-2.4, .52]], p.b); [['#ff2f6d', .54], ['#ff8a2b', .575], ['#ffd23c', .61]].forEach(([c, y]) => poly(s, [[-2.4, y], [2.4, y], [2.4, y + .028], [-2.4, y + .028]], c)); poly(s, [[-2.4, .36], [2.4, .36], [2.4, .385], [-2.4, .385]], '#8d92a8', MATTE); low(.27); }
    if (p.stripe === 'rally') { poly(s, [[-2.4, .2], [-.9, .2], [-.2, .62], [-1.1, 1.0], [-2.4, 1.0]], p.b); poly(s, [[-.78, .2], [-.6, .2], [.1, .62], [-.8, 1.0], [-1.0, 1.0], [-.08, .62]], '#ffffff'); poly(s, [[-.5, .2], [-.32, .2], [.38, .62], [-.52, 1.0], [-.7, 1.0], [.2, .62]], '#e8203a'); for (const [x, y, r] of [[-1.7, .3, .1], [-.95, .27, .07], [.9, .3, .09], [.5, .26, .06], [1.6, .28, .07], [-2.1, .3, .08], [.2, .29, .05]]) disc(s, x, y, r, r, '#a97a4c', MATTE); low(.27); } });
  if (p.stripe === 'grand') { for (const z of [-.2, .2]) poly('top', [[-2.4, z - .09], [2.4, z - .09], [2.4, z + .09], [-2.4, z + .09]], p.b); }
  if (p.stripe === 'cream') { poly('top', [[-1.6, -.5], [.1, -.5], [.1, .5], [-1.6, .5]], p.b); poly('top', [[.9, -.03], [2.4, -.03], [2.4, .03], [.9, .03]], '#c9ccd8'); }
  if (p.stripe === 'retro') { poly('top', [[.8, -.52], [2.0, -.44], [2.0, .44], [.8, .52]], p.b); [['#ff2f6d', -.06], ['#ff8a2b', 0], ['#ffd23c', .06]].forEach(([c, z]) => poly('top', [[.6, z - .02], [2.4, z - .02], [2.4, z + .02], [.6, z + .02]], c)); }
  if (p.stripe === 'rally') { poly('top', [[.9, -.62], [1.9, 0], [.9, .62], [.6, .62], [1.55, 0], [.6, -.62]], p.b); poly('top', [[1.25, -.62], [2.25, 0], [1.25, .62], [1.1, .62], [2.05, 0], [1.1, -.62]], '#ffffff'); poly('top', [[-1.9, -.5], [-.3, -.5], [-.3, .5], [-1.9, .5]], p.b); text('top', '17', -1.1, 0, .6, k, { rot: -Math.PI / 2 }); }
  if (p.stripe === 'slash') { poly('top', [[2.4, -.1], [2.4, .32], [-2.4, .32], [-2.4, -.1]], p.b); poly('top', [[2.4, .37], [2.4, .42], [-2.4, .42], [-2.4, .37]], k); }
  if (p.stripe === 'flame') { for (const z of [-1, 1]) poly('top', [[2.4, .1 * z], [1.0, .16 * z], [1.4, .24 * z], [.6, .34 * z], [1.3, .42 * z], [.9, .55 * z], [2.4, .5 * z]], p.b); }
  if (p.stripe === 'check') for (let i = 0; i < 34; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) poly('top', [[-2.4 + i * .14, -.28 + j * .14], [-2.26 + i * .14, -.28 + j * .14], [-2.26 + i * .14, -.14 + j * .14], [-2.4 + i * .14, -.14 + j * .14]], p.b);
  // patterns only the livery editor has
  const low = c => both(s => poly(s, [[-2.4, .1], [2.4, .1], [2.4, .26], [-2.4, .26]], c, MATTE));
  if (p.stripe === 'none') low(k);
  if (p.stripe === 'bars') { low(k); for (const z of [-1, 1]) poly('top', [[-2.4, z * .07], [2.4, z * .07], [2.4, z * .3], [-2.4, z * .3]], p.b); both(s => poly(s, [[-2.4, .3], [2.4, .3], [2.4, .37], [-2.4, .37]], p.b)); }
  if (p.stripe === 'duo') { both(s => poly(s, [[-2.4, .1], [2.4, .1], [2.4, .46], [.9, .5], [-1.2, .66], [-2.4, .72]], p.b)); low(k); poly('top', [[.8, -1], [2.4, -1], [2.4, 1], [.8, 1]], p.b); }
  if (p.stripe === 'waves') { const wv = (y, h) => { const l = []; for (let x = -2.4; x <= 2.41; x += .05) l.push([x, y + Math.abs(Math.sin(x * 3.6)) * h]); return [...l, [2.4, .1], [-2.4, .1]]; }; both(s => { poly(s, wv(.5, .2), p.b); poly(s, wv(.44, .17), p.a); poly(s, wv(.34, .16), p.b); }); low(k); for (const z of [-1, 1]) for (let i = 0; i < 3; i++) { const l = []; for (let x = -2.4; x <= 2.41; x += .05) l.push([x, z * (.26 + i * .2 + Math.abs(Math.sin(x * 3.6)) * .1)]); poly('top', [...l, ...l.map(q => [q[0], q[1] + z * .06]).reverse()], p.b); } }
  const strew = (kind, n, q0) => { let q = q0; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; low(k); for (let i = 0; i < n; i++) { const x = -2.2 + i / n * 4.4 + r() * .15, w = { k: kind, x, r: r() * 360, c: p.b, s: .1 + r() * .2 * (1.15 - i / n) }; both(s => stick(s, { ...w, y: .34 + r() * .55 })); stick('top', { ...w, y: -.85 + r() * 1.7 }); } };
  if (p.stripe === 'petals') strew('blossom', 34, 77); if (p.stripe === 'stars') strew('star', 30, 41);
  for (const q of p.stickers || []) if (q.z === 'top') stick('top', q); else both(s => stick(s, q));
  // --- greenhouse
  const x0 = p.cab[0][0], xe = p.cab.at(-1)[0], belt = Math.max(p.cab[0][1], p.cab.at(-1)[1]) + .035;
  const up = []; for (let i = 0; i <= 40; i++) { const x = x0 + (xe - x0) * i / 40; up.push([x, cab(x)]); }
  const win = (a, b) => { const q = up.filter(v => v[0] > a && v[0] < b).map(v => [v[0], v[1] - .075]).filter(v => v[1] > belt + .02); if (!q.length) return; q.unshift([q[0][0] - .05, belt]); q.push([Math.min(q.at(-1)[0] + .07, xe - .12), belt]); return q; };
  both(s => { const big = win(x0 + .12, xe - .06); poly(s, big, k, MATTE); const bp = p.round ? -.55 : -.62; for (const [a, b] of [[x0 + .22, bp - .03], [bp + .05, xe - .12]]) { const q = win(a, b); if (q) poly(s, q.map(v => [v[0], v[1] === belt ? v[1] + .02 : v[1] - .015]), '#223', GLASS); } });
  const ws0 = p.cab.at(-1)[0], ws1 = p.cab.at(-2)[0], rw1 = p.round ? null : p.cab[2][0], rw0 = p.cab[0][0];
  poly('top', [[ws0 - .02, -.74], [ws0 + .02, .74], [ws1 - .02, .56], [ws1 - .02, -.56]], k, MATTE);
  poly('top', [[ws0 - .06, -.68], [ws0 - .03, 0], [ws0 - .06, .68], [ws1 + .03, .51], [ws1 + .03, -.51]], '#223', GLASS);
  poly('top', [[ws1 + .03, -.52], [ws1 + .03, .52], [ws1 + .19, .55], [ws1 + .19, -.55]], p.b); text('top', p.name, ws1 + .11, 0, .1, o.name || (trim === 'fox' || trim === 'bolt' ? k : '#fff'), { rot: -Math.PI / 2 });
  if (rw1 != null) { poly('top', [[rw0 + .06, -.72], [rw0 + .06, .72], [rw1 + .02, .54], [rw1 + .02, -.54]], k, MATTE); poly('top', [[rw0 + .14, -.62], [rw0 + .14, .62], [rw1 - .03, .48], [rw1 - .03, -.48]], '#223', GLASS); }
  else { poly('back', [[-.62, 1.02], [.62, 1.02], [.54, 1.4], [-.54, 1.4]], '#223', GLASS); }
  // --- shut lines, handles, vents
  const L = .011, ink = '#1a1730';
  both(s => { const d0 = -.6, d1 = W - .52; poly(s, [[d0, belt], [d0 - .04, .6], [d0 + .1, .3], [d1 - .04, .3], [d1, .6], [d1 - .1, belt]], ink, 0, L); poly(s, [[-.42, .80], [-.24, .80], [-.24, .765], [-.42, .765]], k, MATTE);
    poly(s, [[W - .47, .72], [W - .38, .72], [W - .42, .5], [W - .49, .5]], k, MATTE); poly(s, [[-2.4, .33], [w2 - .4, .33]], ink, 0, L); poly(s, [[W + .4, .36], [2.4, .36]], ink, 0, L); poly(s, [[-1.02, .78], [-.76, .74], [-.8, .52], [-.95, .56]], k, MATTE);
    if (p.num) { disc(s, .1, .60, .2, .2, '#fff'); text(s, p.num, .1, .59, .25, o.name ? '#15182b' : k); } text(s, p.jp, 1.86, .47, .1, o.name ? p.b : trim === 'flame' || trim === 'bolt' ? '#fff' : k); });
  for (const z of [-1, 1]) { poly('top', [[ws0 + .1, z * .77], [1.2, z * .74], [2.0, z * .62]], ink, 0, L); poly('top', [[1.35, z * .2], [1.35, z * .46], [1.24, z * .5], [1.24, z * .2]], k, MATTE); poly('top', [[1.17, z * .2], [1.17, z * .5], [1.12, z * .5], [1.12, z * .2]], k, MATTE); }
  poly('top', [[rw0 - .06, -.68], [rw0 - .06, .68]], ink, 0, L); 
  // --- face
  const nose = top(2.2), g = 'front';
  if (p.round) { poly(g, [[-.62, .30], [.62, .30], [.56, .46], [-.56, .46]], k, MATTE); for (const z of [-1, 1]) { disc(g, z * .5, .62, .125, .125, k, MATTE); disc(g, z * .5, .62, .105, .105, p.lamp, LAMP); disc(g, z * .5, .62, .055, .055, '#fff', LAMP); disc(g, z * .42, .37, .06, .06, '#ffd24a', LAMP); } poly(g, [[-.3, .58], [.3, .58], [.3, .67], [-.3, .67]], k, MATTE); }
  else { const y = nose - .1; poly(g, [[-.86, y - .06], [.86, y - .06], [.9, y + .12], [.34, y + .03], [-.34, y + .03], [-.9, y + .12]], k, MATTE);
    for (const z of [-1, 1]) { poly(g, [[z * .30, y - .0], [z * .64, y + .055], [z * .82, y + .1], [z * .82, y + .02], [z * .6, y - .035], [z * .34, y - .035]], p.lamp, LAMP); poly(g, [[z * .9, .22], [z * .52, .22], [z * .58, .40], [z * .9, .43]], k, MATTE); poly(g, [[z * .62, .30], [z * .8, .30], [z * .8, .325], [z * .62, .325]], trim === 'flame' ? '#22e6d6' : '#ffb52e', LAMP); }
    poly(g, [[-.46, .22], [.46, .22], [.38, .41], [-.38, .41]], k, MATTE); for (let i = 0; i < 5; i++) poly(g, [[-.44, .235 + i * .036], [.44, .235 + i * .036]], '#3a3f58', 0, .007); }
  if (p.stripe === 'retro') { const y = nose - .08; poly(g, [[-.86, y - .1], [.86, y - .1], [.86, y + .1], [-.86, y + .1]], k, MATTE); for (const z of [-1, 1]) { poly(g, [[z * .42, y - .07], [z * .6, y - .07], [z * .6, y + .07], [z * .42, y + .07]], p.lamp, LAMP); poly(g, [[z * .63, y - .07], [z * .81, y - .07], [z * .81, y + .07], [z * .63, y + .07]], p.lamp, LAMP); } for (let i = 0; i < 5; i++) poly(g, [[-.38, y - .07 + i * .035], [.38, y - .07 + i * .035]], '#8d92a8', 0, .008); }
  if (p.stripe === 'grand') { const y = nose - .1; poly(g, [[-.88, y - .12], [.88, y - .12], [.88, y + .12], [-.88, y + .12]], k, MATTE); for (const z of [-1, 1]) for (const q of [.42, .68]) { disc(g, z * q, y, .105, .105, '#c9ccd8'); disc(g, z * q, y, .085, .085, p.lamp, LAMP); disc(g, z * q, y, .04, .04, '#fff', LAMP); } }
  if (p.stripe === 'rally') for (const z of [-.45, -.16, .16, .45]) { disc(g, z, .74, .1, .1, k, MATTE); disc(g, z, .74, .082, .082, '#ffe98a', LAMP); disc(g, z, .74, .04, .04, '#fff', LAMP); }
  // --- tail
  const b = 'back', ty = top(-2.15) - .16; poly(b, [[-.9, ty - .07], [.9, ty - .07], [.9, ty + .08], [-.9, ty + .08]], k, MATTE); poly(b, [[-.9, .18], [.9, .18], [.74, .34], [-.74, .34]], k, MATTE);
  const bar = trim === 'flame' || trim === 'bolt'; if (bar) { poly(b, [[-.82, ty - .02], [.82, ty - .02], [.82, ty + .03], [-.82, ty + .03]], '#ff2f6d', LAMP); for (const z of [-1, 1]) poly(b, [[z * .5, ty - .055], [z * .82, ty - .055], [z * .82, ty + .06], [z * .62, ty + .06]], '#ff2f6d', LAMP); }
  else for (const z of [-1, 1]) for (const q of (p.round ? [.62] : [.42, .66])) { disc(b, z * q, ty, .078, .07, '#ff2a2a', LAMP); disc(b, z * q, ty, .036, .032, '#ffd0c0', LAMP); }
  poly(b, [[-.2, .42], [.2, .42], [.2, .55], [-.2, .55]], '#fff'); text(b, '湾岸 ' + (p.num || '00'), 0, .485, .09, '#1d6b3a'); 
  if (!bar) { both(s => poly(s, [[-2.4, ty + .05], [-2.08, ty + .05], [-2.05, ty - .05], [-2.4, ty - .05]], '#ff2a2a', LAMP)); }
  if (o.k) return P.C.canvas; const T = c => { const t = new THREE.CanvasTexture(c.canvas); t.anisotropy = 16; return t; }; return [T(P.C), T(P.M)];
}

function loft(rows, close) { // rows: [station][point]=[x,y,z] on the +z half; mirrored
  const pos = [], idx = [], n = rows[0].length, F = rows.map(r => [...r, ...r.slice(0, -1).reverse().map(q => [q[0], q[1], -q[2]])]), m = F[0].length;
  F.forEach(r => r.forEach(q => pos.push(...q)));
  for (let i = 0; i < F.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
  if (close) for (const [i, f] of [[0, 1], [F.length - 1, 0]]) for (let j = 0; j < n - 1; j++) { const a = i * m + j, b = a + 1, c = i * m + m - 1 - j, d = c - 1; f ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const o = toCreasedNormals(g, .55); o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(o.attributes.position.count * 2), 2)); return o;
}
const box = (x, y, z, px, py, pz, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(x, y, z); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(px, py, pz); return g; };

export function makeCar(key, o = {}) {
  const p = CARS[key], car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const [map, mask] = paint(p), arch = new THREE.Vector4(p.fx, p.rx, .33, .385);
  const paintM = mat('#fff', { def: ['CAR'], map: null, mask, arch }); paintM.uniforms.uMap.value = map;
  const top = curve(p.top), cab = curve(p.cab), bump = x => Math.exp(-(((x - p.fx) / .62) ** 2)) + Math.exp(-(((x - p.rx) / .64) ** 2)) * 1.15;
  const rows = [], N = 90;
  for (let i = 0; i <= N; i++) { const x = -2.15 + 4.35 * i / N, f = sm(1.55, 2.2, x), r = sm(-1.75, -2.15, x) || (1 - sm(-2.15, -1.75, x)); const t = top(x), bp = bump(x);
    const w = p.hw + .085 * bp - .2 * f ** 2.2 - .1 * r ** 2, waist = .03 * (1 - Math.min(1, bp)), yb = .19 + .05 * r, sh = t - .035 + .045 * Math.min(1, bp);
    const lean = (y) => x - f * .34 * Math.max(0, y - .42) + r * .22 * Math.max(0, .5 - y);
    const y1 = yb + .06, sp = sh - y1, y2 = Math.min(.40, y1 + sp * .33), y3 = Math.min(.56, y1 + sp * .56), y4 = Math.max(sh - .16, y1 + sp * .72);
    const P = [[w - .05, yb], [w, y1], [w - waist * .6, y2], [w - waist, y3], [w - .008, y4], [w - .035, sh - .05], [w - .085, sh], [w - .17, t + .012], [w * .45, t + .03], [0, t + .038]];
    const row = []; for (let j = 0; j < P.length - 1; j++) for (let q = 0; q < 3; q++) { const u = q / 3; const y = P[j][1] + (P[j + 1][1] - P[j][1]) * u; row.push([lean(y), y, P[j][0] + (P[j + 1][0] - P[j][0]) * u]); } const e = P.at(-1); row.push([lean(e[1]), e[1], 0]); rows.push(row); }
  body.add(new THREE.Mesh(loft(rows, true), paintM));
  const cr = [], x0 = p.cab[0][0], x1 = p.cab.at(-1)[0], rh = Math.max(...p.cab.map(v => v[1]));
  for (let i = 0; i <= 60; i++) { const x = x0 + (x1 - x0) * i / 60, h = cab(x), lo = .80, bw = p.hw - .1 - .10 * sm(-.9, -1.9, x) - .06 * sm(.4, 1.1, x), u = (h - .9) / (rh - .9), tw = bw + (p.roofW - bw) * Math.max(0, u);
    const row = []; for (let j = 0; j <= 6; j++) { const v = j / 6; row.push([x, lo + (h - .035 - lo) * v, bw + (tw + .015 - bw) * v]); } row.push([x, h - .008, tw - .03]); for (let j = 1; j <= 5; j++) row.push([x, h + .02 * (j / 5) * (2 - j / 5), (tw - .06) * (1 - j / 5)]); cr.push(row); }
  body.add(new THREE.Mesh(loft(cr, true), paintM));
  const cv = c => mat(c, { def: ['GLOSS'] }), dark = mat(p.c), acc = cv(p.b), main = cv(p.a);
  const add = (g, m) => { const q = new THREE.Mesh(g, m); body.add(q); return q; };
  add(box(3.5, .3, 1.1, 0, .42, 0), mat('#0b0b14')); // inner tub
  add(box(.5, .03, 1.62, 2.02, .175, 0), dark); add(box(1.75, .06, .1, 0, .2, .87), dark); add(box(1.75, .06, .1, 0, .2, -.87), dark); add(box(.4, .05, 1.4, -2.02, .22, 0, 0, 0, -.2), dark);
  for (let i = -2; i <= 2; i++) add(box(.36, .12, .02, -2.02, .2, i * .22), dark);
  for (const s of [-1, 1]) {
    const m = new THREE.SphereGeometry(.1, 20, 14); m.scale(.75, .62, 1.15); m.translate(x1 - .28, belt(p) + .09, s * (p.hw + .07)); add(m, key === 'yurei' ? acc : main); add(box(.05, .03, .16, x1 - .3, belt(p) + .04, s * (p.hw - .03)), dark);
    add(box(.16, .012, .16, 1.98, .36, s * .80, 0, 0, .3), dark);
    for (const wx of [p.fx, p.rx]) { const sh = new THREE.Shape(); sh.absarc(0, 0, .425, -.12, Math.PI + .12, false); sh.absarc(0, 0, .375, Math.PI + .12, -.12, true); const g = new THREE.ExtrudeGeometry(sh, { depth: .13, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2, curveSegments: 40 }); g.translate(wx, .33, s > 0 ? p.hw - .035 : -p.hw - .095); add(g, p.stripe === 'slash' && wx < 0 ? acc : p.stripe === 'check' ? dark : main); }
    const ex = new THREE.CylinderGeometry(.06, .055, .22, 24, 1, true); ex.rotateZ(Math.PI / 2); ex.translate(-2.14, .27, s * .5); add(ex, mat('#c9ccd8', { def: ['GLOSS'] }));
  }
  const ty = top(-2.1);
  if (p.wing === 'gt') { const w = new THREE.Shape(); w.moveTo(-.17, 0); w.quadraticCurveTo(0, .05, .17, -.015); w.quadraticCurveTo(0, .02, -.17, 0); const g = new THREE.ExtrudeGeometry(w, { depth: 1.72, bevelEnabled: false }); g.translate(-1.98, ty + .36, -.86); add(g, acc); add(box(.05, .06, 1.72, -2.15, ty + .385, 0), dark); for (const s of [-1, 1]) { add(box(.42, .2, .025, -1.98, ty + .34, s * .87), dark); add(box(.1, .38, .03, -1.93, ty + .17, s * .42, 0, 0, .15), dark); } }
  if (p.wing === 'duck') { add(box(.34, .03, 1.5, -2.08, ty + .09, 0, 0, 0, -.42), main); add(box(.05, .035, 1.5, -2.23, ty + .165, 0), acc); }
  if (p.wing === 'roof') { add(box(.42, .04, 1.16, -2.08, 1.44, 0, 0, 0, -.12), acc); for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(.1, .1, .09, 24); g.rotateZ(Math.PI / 2 - .3); g.translate(.42, 1.42, s * .26); add(g, dark); const l = new THREE.CylinderGeometry(.08, .08, .1, 24); l.rotateZ(Math.PI / 2 - .3); l.translate(.435, 1.417, s * .26); add(l, mat('#fff3b0', { emit: 1 })); } }
  // wheels
  const wheels = []; const tireM = mat('#1c1c28'), rimM = mat(p.rim, { def: ['GLOSS'] }), hub = mat('#0d0d16'), disk = mat('#8b90a8');
  for (const [wx, front] of [[p.fx, 1], [p.rx, 0]]) for (const s of [-1, 1]) {
    const w = new THREE.Group(), spin = new THREE.Group(); w.position.set(wx, .33, s * (p.hw - .065)); w.add(spin); const wd = .25;
    const pr = [[.235, -wd / 2], [.31, -wd / 2], [.33, -wd / 2 + .03], [.33, wd / 2 - .03], [.31, wd / 2], [.235, wd / 2]].map(q => new THREE.Vector2(...q)); const t = new THREE.LatheGeometry(pr, 48); t.rotateX(Math.PI / 2); spin.add(new THREE.Mesh(t, tireM));
    const lip = new THREE.TorusGeometry(.236, .014, 10, 48); lip.translate(0, 0, s * wd / 2); spin.add(new THREE.Mesh(lip, rimM));
    const barrel = new THREE.CylinderGeometry(.236, .236, wd * .9, 40, 1, true); barrel.rotateX(Math.PI / 2); spin.add(new THREE.Mesh(barrel, hub)); const bk = new THREE.CircleGeometry(.236, 40); bk.translate(0, 0, s * -.02); spin.add(new THREE.Mesh(bk, hub)); const dk = new THREE.CircleGeometry(.17, 40); dk.translate(0, 0, s * .01); spin.add(new THREE.Mesh(dk, disk));
    const n = key === 'mame' ? 8 : key === 'yurei' ? 10 : 6, sp = []; for (let i = 0; i < n; i++) { const g = box(.215, key === 'hayate' ? .052 : .034, .03, .125, 0, 0); g.rotateY(-s * .12); g.rotateZ(i / n * Math.PI * 2); g.translate(0, 0, s * (wd / 2 - .035)); sp.push(g); } const hb = new THREE.CylinderGeometry(.05, .055, .05, 20); hb.rotateX(Math.PI / 2); hb.translate(0, 0, s * (wd / 2 - .02)); sp.push(hb.toNonIndexed ? hb : hb); spin.add(new THREE.Mesh(mergeGeometries(sp), rimM));
    if (front) w.rotation.y = o.steer || 0; spin.rotation.z = .3 + wx; car.add(w); wheels.push(spin);
  }
  if (p.sx) car.scale.set(p.sx, 1, .95); body.rotation.set(o.roll || 0, 0, o.pitch || 0); body.position.y = -.02; car.userData = { wheels, body }; return car;
}
const belt = p => p.cab.at(-1)[1];
