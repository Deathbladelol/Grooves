// Last Light Harbor: island zombie survival
{
const A = window.ASSETS;
const WW = 6656, WH = 6656;           // surface size in pixels
const CT = 8, CW = 278, CH = 278, CS = 3; // cave: 8px tiles, 80x80 tiles, surface/3 scale
const $ = id => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d');
let VW = 200, VH = 300, SC = 3, RS = 2; // RS: canvas pixels per world unit (2 so the detailed character art keeps its pixels)

// ================= pixel art =================
const PAL = A.pal.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
function decode(o, tint) {
  const c = document.createElement('canvas'); c.width = o.w; c.height = o.h;
  const g = c.getContext('2d'), im = g.createImageData(o.w, o.h), eyes = [];
  o.d.split('|').forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch === '.') continue;
    const k = A.CH.indexOf(ch), p = (y * o.w + x) * 4; if (A.pal[k] === '#e5484d') eyes.push([x, y]);
    const v = tint ? [255, 255, 255] : PAL[k]; im.data[p] = v[0]; im.data[p + 1] = v[1]; im.data[p + 2] = v[2]; im.data[p + 3] = 255; } });
  g.putImageData(im, 0, 0); c.eyes = eyes; return c;
}
function flipped(src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); c.eyes = (src.eyes || []).map(([x, y]) => [src.width - 1 - x, y]); return c; }
const S = {};
for (const k in A.s) { const o = A.s[k]; S[k] = { o, img: decode(o), white: decode(o, true) }; S[k].flip = flipped(S[k].img); S[k].wflip = flipped(S[k].white); }
function mk(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return c; }
const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const VPOST = [0, 1, 2].map(st => mk(7, 12, g => { const top = st === 2 ? 0 : st === 1 ? 5 : 8; R(g, '#2b2a33', 0, top, 7, 12 - top); R(g, '#c9803f', 1, top + 1, 5, 10 - top); R(g, '#e8a865', 1, top + 1, 1, 10 - top); if (st === 2) { R(g, '#8f522b', 1, 4, 5, 1); R(g, '#8f522b', 1, 8, 5, 1); } }));
const STONEW = [0, 1, 2].map(st => mk(10, 12, g => { const top = st === 2 ? 0 : st === 1 ? 4 : 8; R(g, '#2b2a33', 0, top, 10, 12 - top); R(g, '#8d8a99', 1, top + 1, 8, 10 - top); R(g, '#b0adbb', 1, top + 1, 8, 2); R(g, '#6a6778', 1, 10, 8, 1); if (st > 0) { R(g, '#6a6778', 3, top + 5, 4, 1); R(g, '#6a6778', 5, top + 3, 1, 5); } }));
const GATEB = [0, 1, 2].map(st => mk(10, 12, g => { if (!st) { R(g, '#2b2a33', 0, 8, 10, 4); R(g, '#c9803f', 1, 9, 8, 2); return; } R(g, '#2b2a33', 0, 2, 10, 10); R(g, '#c9803f', 1, 3, 8, 8); R(g, '#8f522b', 1, 5, 8, 1); R(g, '#8f522b', 1, 8, 8, 1); R(g, '#ffd24a', 7, 6, 1, 1); if (st === 1) R(g, '#2b2a33', 3, 4, 2, 5); }));
// cave tiles: 0 floor, 1 rock, 2 ore, 3 gem, 4 bedrock
const TILE = [0, 1, 2, 3, 4].map(t => mk(8, 8, g => {
  if (t === 0) { R(g, '#3a3040', 0, 0, 8, 8); R(g, '#45394c', 2, 3, 1, 1); R(g, '#45394c', 6, 6, 1, 1); return; }
  R(g, t === 4 ? '#1d1924' : '#6a6778', 0, 0, 8, 8); R(g, t === 4 ? '#26212e' : '#8d8a99', 0, 0, 8, 2); R(g, t === 4 ? '#14111a' : '#4f4b5c', 0, 7, 8, 1);
  if (t === 2) { R(g, '#ff9a2e', 2, 3, 2, 1); R(g, '#e8a865', 5, 5, 1, 1); R(g, '#ff9a2e', 4, 2, 1, 1); }
  if (t === 3) { R(g, '#7fe0f0', 3, 3, 2, 2); R(g, '#ffffff', 3, 3, 1, 1); R(g, '#7fe0f0', 6, 5, 1, 1); }
}));
const url = c => (c.img || c).toDataURL();
const IC = { coins: url(S.coin), wood: url(S.plank), stone: url(S.i_stone), fiber: url(S.i_fiber), scrap: url(S.i_scrap), food: url(S.i_food), bandage: url(S.i_band) };
const HEART = 'img/ic_heart_24.png', HEART0 = 'img/ic_heart0_24.png', SUN = 'img/ic_sun_24.png', MOON = 'img/ic_moon_24.png';
$('i-crew').src = 'img/ic_crew_24.png';

// ================= world generation =================
let SEED = 7;
function hash(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + SEED * 144665 | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, s = t => t * t * (3 - 2 * t);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1), u = s(xf), v = s(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
let rs = 12345; const rnd = () => (rs = Math.imul(rs ^ (rs >>> 15), 2246822519) + 3266489917 | 0, ((rs >>> 0) % 100000) / 100000);
let rand = Math.random;
const MX = WW / 2, MY = WH / 2;
const O = { x: MX - 65, y: MY - 140 };  // camp origin
// islands: 0 is home. Others sit in a ring out at sea.
const ISLES = [{ name: 'Harbor Isle', x: MX, y: MY, r: 870, kind: 'home' }];
[['Palm Cay', 'palm', 165, 'Coconut palms, crab-walkers and a friendly trader'], ['Frostfang Isle', 'frost', 175, 'Snow and ice. Frost-dead slow you down. Big loot'], ['Ironback', 'iron', 160, 'A smoking volcano. Obsidian, lava and magma-dead'],
 ['Mangrove Isle', 'jungle', 175, 'Overgrown ruins. Vine creepers hide in the green'], ["Wreckers' Reef", 'reef', 150, 'A graveyard of ships. Drowned sailors walk here'], ['Lighthouse Rock', 'light', 140, 'A haunted lighthouse. Ghosts walk through walls']]
  .forEach(([name, kind, r, d], i) => { const a = i / 6 * 6.283 + .26, dd = 2300; ISLES.push({ name, kind, r: 870, d, x: Math.round(MX + Math.cos(a) * dd), y: Math.round(MY + Math.sin(a) * dd) }); });
const isleAt = (x, y) => { for (let i = 0; i < ISLES.length; i++) { const s = ISLES[i]; if (Math.abs(x - s.x) < 1150 && Math.abs(y - s.y) < 1150 && Math.hypot(x - s.x, y - s.y) < 1150) return i; } return -1; };
const CAMP = { x0: O.x - 7, y0: O.y + 52, x1: O.x + 135, y1: O.y + 180 };
const FIRE = { x: O.x + 59, y: O.y + 130 };
const HUTDOOR = { x: O.x + 21, y: O.y + 107 };
const ARC = { x: O.x + 74, y: O.y + 94 }; // arcade cabinet
const CAS = { x: O.x + 86, y: O.y + 116 }; // casino cabinet
const T = new Uint8Array(WW * WH); // 0 deep,1 shallow,2 foam,3 wet,4 sand,5 grass
const tAt = (x, y) => (x < 0 || y < 0 || x >= WW || y >= WH) ? 0 : T[(y | 0) * WW + (x | 0)];
const jungle = (x, y) => vn(x / 80 + 100, y / 80 + 20);
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const COL = {}; for (const [k, v] of Object.entries({ grass: '#97b44f', grass2: '#89a744', jgrass: '#9fc04c', tuft: '#5f8436', sand: '#f3dc9e', sand2: '#e3c47f', wet: '#d8b673', foam: '#eef9fb', shallow: '#6cc3e0', water: '#4cb0d6', water3: '#9adcf0', dgrass: '#97a35e', dgrass2: '#848f52', rgrass: '#a9b87a', rgrass2: '#9aa86c', stone: '#a8a3b3', path: '#f4f1d8', path2: '#d9d4b4' })) COL[k] = hex(v);
// spatial hash
class Grid {
  constructor(c = 32) { this.c = c; this.m = new Map(); }
  add(o, x0, y0, x1, y1) { const c = this.c; o._g = []; for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(y0 / c); j <= Math.floor(y1 / c); j++) { const k = i * 8192 + j; let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(o); o._g.push(a); } }
  remove(o) { for (const a of o._g || []) { const i = a.indexOf(o); if (i >= 0) a.splice(i, 1); } o._g = null; }
  query(x0, y0, x1, y1, fn) { const c = this.c, seen = new Set(); for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(y0 / c); j <= Math.floor(y1 / c); j++) { const a = this.m.get(i * 8192 + j); if (a) for (const o of a) if (!seen.has(o)) { seen.add(o); fn(o); } } }
}
// Terrain: heights on a 4px grid, smoothed into a per-pixel type map. The ground picture is painted in 256px tiles as they come into view.
const HS = 4, HW = Math.ceil(WW / HS) + 2, HH = Math.ceil(WH / HS) + 2;
const ISL = new Uint8Array(HW * HH).fill(255);
const islPx = (x, y) => { const v = ISL[(y / HS | 0) * HW + (x / HS | 0)]; return v === 255 ? -1 : v; };
const CHK = 256, decals = new Grid(CHK), propGrid = new Grid(64), chunks = new Map();
const props = [], wrecks = [], NODES0 = [];
let DOCK;
const ccx = O.x + 65, ccy = O.y + 118;
const kindAt = (x, y) => { const i = islPx(x, y); return i > 0 ? ISLES[i].kind : i === 0 ? 'home' : ''; };
function* genWorld() {
  const H = new Float32Array(HW * HH).fill(-1);
  for (let j = 0; j < HH; j++) {
    for (let i = 0; i < HW; i++) {
      const x = i * HS, y = j * HS, isl = isleAt(x, y);
      if (isl < 0) continue;
      ISL[j * HW + i] = isl;
      const s = ISLES[isl], d = Math.hypot(x - s.x, (y - s.y) * 1.05), qx = x - s.x + 960 + isl * 4000, qy = y - s.y + 960 + isl * 1700;
      let h = 1 - d / 870 + (vn(qx / 220, qy / 220) * .45 + vn(qx / 80 + 50, qy / 80) * .3 + vn(qx / 26 + 9, qy / 26 + 3) * .17 + vn(qx / 9, qy / 9) * .08 - .5) * 1.05;
      if (d > 960) h -= (d - 960) / 110;
      if (isl === 0) { const cd = Math.hypot((x - ccx) / 1.2, y - ccy); if (cd < 140) h = Math.max(h, .45 - cd / 600); }
      H[j * HW + i] = h;
    }
    if (j % 48 === 0) yield j / HH * .4;
  }
  const GTH = ISLES.map(s => s.kind === 'reef' ? .26 : s.kind === 'iron' ? .21 : .17);
  for (let y = 0; y < WH; y++) {
    const j = y / HS | 0, fy = (y % HS) / HS, row = j * HW;
    for (let x = 0; x < WW; x++) {
      const i = x >> 2, a = H[row + i], b = H[row + i + 1], c = H[row + HW + i], d = H[row + HW + i + 1];
      if (a < -.9 && b < -.9 && c < -.9 && d < -.9) continue; // open sea (T is already 0)
      const fx = (x & 3) / 4, h = (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy, isl = ISL[row + i];
      T[y * WW + x] = h > (isl === 255 ? .17 : GTH[isl]) ? 5 : h > .1 ? 4 : h > .085 ? 3 : h > .075 ? 2 : h > .02 ? 1 : 0;
    }
    if (y % 160 === 0) yield .4 + y / WH * .4;
  }
  const tiles = [[21, 104], [21, 109], [26, 112], [31, 116], [36, 120], [41, 124], [46, 128], [51, 132], [62, 150], [62, 155], [62, 160], [62, 172], [62, 178], [62, 184]];
  for (const [tx, ty] of tiles) { const o = { path: 1, x: O.x + tx, y: O.y + ty }; decals.add(o, o.x, o.y, o.x + 4, o.y + 4); }
  const inCamp = (x, y, m = 0) => x > CAMP.x0 - m && x < CAMP.x1 + m && y > CAMP.y0 - m && y < CAMP.y1 + m;
  const stamp = (k, x, y) => { const s = S[k], X = Math.round(x + s.o.ox), Y = Math.round(y + s.o.oy), o = { k, x: X, y: Y }; decals.add(o, X, Y, X + s.o.w, Y + s.o.h); };
  const prop = (k, x, y, b) => { const o = { k, x, y, b }; props.push(o); propGrid.add(o, x - 20, y - 50, x + 20, y + 20); };
  for (let gy = 4; gy < WH; gy += 10) {
    for (let gx = 4; gx < WW; gx += 10) {
      const x = gx + (hash(gx, gy) * 8 | 0) - 4, y = gy + (hash(gy, gx) * 8 | 0) - 4, t = tAt(x, y);
      if (t < 4 || inCamp(x, y, 16)) continue;
      const r = hash(x + 99, y + 7), kind = kindAt(x, y), rich = kind === 'iron';
      if (t === 5 && tAt(x, y + 13) === 5) {
        const j = jungle(x, y);
        const tr = kind === 'jungle' ? (j > .4 ? .7 : .35) : kind === 'frost' ? (j > .55 ? .32 : .03) : kind === 'iron' ? (j > .65 ? .25 : .02) : kind === 'palm' ? (j > .6 ? .4 : .04) : (j > .6 ? .68 : j > .5 ? .22 : .045);
        if (r < tr) NODES0.push({ k: 'tree', x, y });
        else if (r > (kind === 'jungle' ? .96 : .985)) NODES0.push({ k: 'berry', x, y });
        else if (r > (kind === 'jungle' ? .93 : .97)) NODES0.push({ k: 'fiber', x, y });
        else if (r > (rich ? .86 : .962)) NODES0.push({ k: 'rock', x, y, rich });
        else if (r > (rich ? .82 : .955)) NODES0.push({ k: 'pebble', x, y });
        else if (r > (rich ? .815 : .95)) stamp('bush', x, y);
      } else if (t === 4) {
        if (r < (kind === 'palm' ? .18 : .05)) prop(['palm', 'palm2', 'palm3'][(r * 60 | 0) % 3], x, y, y);
        else if (r > (rich ? .88 : .975)) NODES0.push({ k: 'pebble', x, y });
        else if (r > (rich ? .78 : .965)) NODES0.push({ k: 'rock', x, y, rich });
      }
    }
    if (gy % 300 < 10) yield .8 + gy / WH * .15;
  }
  prop('hut', O.x + 4, O.y + 70, O.y + 104); prop('arcade', ARC.x, ARC.y, ARC.y); prop('casino', CAS.x, CAS.y, CAS.y);
  prop('barrel', O.x + 51, O.y + 83, O.y + 92); prop('barrelw', O.x + 41, O.y + 91, O.y + 100); prop('crate', O.x + 50, O.y + 96, O.y + 105);
  let dy = O.y + 186; while (dy < WH - 40 && tAt(O.x + 64, dy) >= 3) dy++;
  stamp('dock', O.x + 58, dy - 6); DOCK = { x0: O.x + 58, x1: O.x + 70, y0: dy - 8, y1: dy + 34 };
  // shipwrecks around every island's shore
  for (const s of ISLES) {
    const n = s.kind === 'reef' ? 16 : s.kind === 'home' ? 14 : 5;
    for (let i = 0; i < n; i++) {
      const ang = i / n * 6.283 + .2 + ISLES.indexOf(s);
      let x = s.x, y = s.y, lastSand = null;
      for (let st = 0; st < 1200; st++) { x += Math.cos(ang); y += Math.sin(ang); const t = tAt(x, y); if (t === 4) lastSand = [x | 0, y | 0]; if (t <= 1 && lastSand && st > 80) break; }
      if (!lastSand) continue;
      stamp('wreck', x + Math.cos(ang) * 8 - 9, y + Math.sin(ang) * 8 - 4);
      wrecks.push({ x: lastSand[0] - 4, y: lastSand[1] - 6 });
    }
  }
  // island landmarks and secrets
  const landNear = (s, rr) => { for (let k = 0; k < 600; k++) { const a = rnd() * 6.283, d = rnd() * rr, x = s.x + Math.cos(a) * d | 0, y = s.y + Math.sin(a) * d | 0; if (tAt(x, y) >= 4 && tAt(x + 8, y + 8) >= 4 && tAt(x - 8, y - 4) >= 4 && Math.hypot(x - FIRE.x, y - FIRE.y) > 300) return [x, y]; } return null; };
  for (let i = 0; i < ISLES.length; i++) {
    const s = ISLES[i]; s.gold = []; s.spots = [];
    const ng = s.kind === 'frost' ? 6 : 4;
    for (let k = 0; k < ng; k++) { const g = landNear(s, 800); if (g) s.gold.push(g); }
    if (s.kind === 'light') { const q = landNear(s, 300); if (q) { s.lh = { x: q[0], y: q[1] }; prop('lighthouse', q[0], q[1], q[1]); } }
    for (let k = 0; k < (i ? 26 : 34); k++) { const q = landNear(s, 900); if (q) s.spots.push(q); }
  }
  yield 1;
}
function chunkCanvasOld(cx, cy) {
  const key = cx * 4096 + cy; let c = chunks.get(key);
  if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  c = document.createElement('canvas'); c.width = c.height = CHK;
  const g = c.getContext('2d'), im = g.createImageData(CHK, CHK), D = im.data, x0 = cx * CHK, y0 = cy * CHK;
  const set = (X, Y, col) => { const x = X - x0, y = Y - y0; if (x < 0 || y < 0 || x >= CHK || y >= CHK) return; const p = (y * CHK + x) * 4; D[p] = col[0]; D[p + 1] = col[1]; D[p + 2] = col[2]; };
  for (let y = 0; y < CHK; y++) for (let x = 0; x < CHK; x++) {
    const X = x0 + x, Y = y0 + y, t = tAt(X, Y), r = hash(X * 3 + 11, Y * 7 + 5);
    let col;
    if (t === 5) { const kind = kindAt(X, Y); col = kind === 'iron' ? (r < .3 ? COL.rgrass2 : COL.rgrass) : (kind === 'jungle' || jungle(X, Y) > .6) ? (r < .3 ? COL.jgrass : COL.grass2) : r < .05 ? COL.grass2 : COL.grass; }
    else col = t === 4 ? (r < .06 ? COL.sand2 : COL.sand) : t === 3 ? COL.wet : t === 2 ? COL.foam : t === 1 ? COL.shallow : COL.water;
    if (t >= 3) { const bc = biomeCol(kindAt(X, Y), t, r, X, Y); if (bc) col = bc; }
    const p = (y * CHK + x) * 4; D[p] = col[0]; D[p + 1] = col[1]; D[p + 2] = col[2]; D[p + 3] = 255;
  }
  for (let y = -2; y < CHK + 2; y++) for (let x = -3; x < CHK + 3; x++) {
    const X = x0 + x, Y = y0 + y; if (hash(X * 5 + 3, Y * 11 + 7) > 1 / 220) continue;
    const t = tAt(X, Y);
    if (t === 5 && tAt(X, Y + 1) === 5 && hash(X + 1, Y + 2) > .15) { set(X, Y, COL.tuft); set(X - 1, Y - 1, COL.tuft); set(X + 1, Y - 1, COL.tuft); }
    else if (t === 0 && tAt(X + 3, Y) === 0) { set(X, Y, COL.water3); set(X + 1, Y - 1, COL.water3); set(X + 2, Y - 1, COL.water3); set(X + 3, Y, COL.water3); }
    else if (t === 5) { set(X, Y, COL.fl1); set(X + 1, Y, COL.fl2); }
  }
  g.putImageData(im, 0, 0);
  decals.query(x0, y0, x0 + CHK - 1, y0 + CHK - 1, d => {
    if (d.path) { g.fillStyle = '#f4f1d8'; g.fillRect(d.x - x0, d.y - y0, 4, 3); g.fillStyle = '#d9d4b4'; g.fillRect(d.x - x0, d.y - y0 + 3, 4, 1); }
    else g.drawImage(S[d.k].img, d.x - x0, d.y - y0);
  });
  chunks.set(key, c); if (chunks.size > 90) chunks.delete(chunks.keys().next().value);
  return c;
}
// caves
const CAVE = new Uint8Array(CW * CH), SEEN = new Uint8Array(CW * CH), CHP = new Uint8Array(CW * CH);
const cAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= CW || ty >= CH) ? 4 : CAVE[ty * CW + tx];
const cSolidPx = (x, y) => cAt(Math.floor(x / CT), Math.floor(y / CT)) !== 0;
function genCave() {
  for (let ty = 0; ty < CH; ty++) for (let tx = 0; tx < CW; tx++) {
    const n = vn(tx / 7 + 300, ty / 7) * .65 + vn(tx / 3 + 70, ty / 3 + 40) * .35, r = hash(tx + 500, ty + 900);
    let t = n > .56 ? 0 : 1;
    if (t === 1 && r < .07) t = 2; else if (t === 1 && r > .985) t = 3;
    if (tx === 0 || ty === 0 || tx === CW - 1 || ty === CH - 1) t = 4;
    CAVE[ty * CW + tx] = t; CHP[ty * CW + tx] = 2;
  }
}

// ================= sound =================
let ac = null, muted = false;
function sfx(f, d = .08, type = 'square', v = .05, slide = 0) {
  if (muted) return;
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(v * SET.sfx + .00002, t); g.gain.exponentialRampToValueAtTime(.00001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02); } catch (e) {}
}
function wakeAudio() {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); window.Music?.init(ac); } catch (e) {}
}
addEventListener('pointerdown', wakeAudio, true); addEventListener('keydown', wakeAudio, true);
function pickMusic() {
  if (!window.Music) return;
  const th = window.Rally?.isOpen ? 'rally' : window.Casino?.isOpen ? 'casino' : G && G.x?.won && !$('win').hidden ? 'victory' : G && running && G.x?.boss ? 'boss' : G && running && (G.phase === 'night' || G.dark > .5) ? 'night' : 'day';
  Music.play(th, th === 'rally' || th === 'casino' || th === 'boss' || Music.theme === 'rally' || Music.theme === 'casino' ? .8 : 4);
}
const jingle = () => { sfx(523, .12, 'triangle', .06); setTimeout(() => sfx(659, .12, 'triangle', .06), 120); setTimeout(() => sfx(784, .2, 'triangle', .06), 240); };

// ================= data =================
const RES = ['coins', 'wood', 'stone', 'fiber', 'scrap', 'food', 'bandage'];
const RNAME = { coins: 'coins', wood: 'wood', stone: 'stone', fiber: 'fiber', scrap: 'scrap', food: 'food', bandage: 'bandage' };
const PERMA = { tree: 1, rock: 1, pebble: 1 }; // cleared for good: never regrow
const NODE = {
  tree: { hp: 3, block: [4, 3, 11], label: 'Chop', give: { wood: 2 } },
  rock: { hp: 3, block: [6, 3, 0], label: 'Mine', give: { stone: 3 }, need: 'pick' },
  pebble: { hp: 1, label: 'Pick up stone', give: { stone: 1 } },
  berry: { hp: 1, label: 'Pick berries', give: { food: 1 } },
  fiber: { hp: 1, label: 'Cut fiber', give: { fiber: 2 } },
};
const TOOLS = [
  { id: 'pick', name: 'Pickaxe', d: 'Mine rocks and cave walls', cost: { wood: 4, stone: 3 }, spr: 't_pick' },
  { id: 'shovel', name: 'Shovel', d: 'Dig holes into the caves (G)', cost: { wood: 4, stone: 2 }, spr: 't_shovel' },
  { id: 'axe', name: 'Stone axe', d: 'Fell trees in one swing', cost: { wood: 3, stone: 3 }, spr: 't_axe' },
  { id: 'rod', name: 'Fishing rod', d: 'Fish from the shore for food', cost: { wood: 3, fiber: 3 }, spr: 't_rod' },
  { id: 'lantern', name: 'Lantern', d: 'Much bigger light at night and in caves', cost: { scrap: 2, fiber: 2 }, spr: 't_lantern' },
  { id: 'spear2', name: 'Stone spear', d: '+1 spear damage', cost: { wood: 2, stone: 5 }, spr: 'spear' },
  { id: 'spear3', name: 'Scrap spear', d: '+1 more spear damage', cost: { wood: 3, scrap: 4 }, spr: 'spear', req: 'spear2' },
  { id: 'raft', name: 'Raft', d: 'Sail to the other islands. Launch it from the dock or any shore', cost: { wood: 16, fiber: 8 }, spr: 'raftI', boat: 1 },
  { id: 'sail', name: 'Sailboat', d: 'Much faster than a raft. Needs the Sailboat blueprint', cost: { wood: 12, scrap: 6, fiber: 6 }, spr: 'sailI', bp: 'sail', boat: 1 },
];
const ITEMS = [
  { id: 'bandage', name: 'Bandage', d: 'Heals 2 hearts (or give to someone hurt)', cost: { fiber: 3 }, spr: 'i_band' },
  { id: 'stew', name: 'Fish stew', d: 'Turn 1 fiber + 2 food into a full heal', cost: { food: 2, fiber: 1 }, spr: 'i_fish' },
];
const BUILDS = [
  { id: 'stake', name: 'Stake wall', d: 'Blocks zombies (70 strength)', cost: { wood: 2 }, w: 8, h: 8, spr: 'f2' },
  { id: 'gate', name: 'Gate', d: 'You and your people walk through, zombies don\'t', cost: { wood: 4 }, w: 8, h: 8 },
  { id: 'stone', name: 'Stone wall', d: 'Strong wall (220 strength)', cost: { stone: 4, wood: 1 }, w: 8, h: 8 },
  { id: 'metal', name: 'Metal wall', d: 'The strongest wall there is (480 strength). Too smooth to climb', cost: { scrap: 3, stone: 2 }, w: 8, h: 8 },
  { id: 'torch', name: 'Torch post', d: 'Lights up the dark. Works underground too', cost: { wood: 2, fiber: 1 }, w: 8, h: 8, spr: 'torch', cave: true },
  { id: 'spikes', name: 'Spike trap', d: 'Hurts zombies that walk over it', cost: { wood: 3, stone: 2 }, w: 8, h: 8, spr: 'spikes' },
  { id: 'tent', name: 'Tent', d: 'A bed for one new member', cost: { wood: 8, fiber: 4 }, w: 16, h: 16, spr: 'tent' },
  { id: 'plot', name: 'Farm plot', d: '4 more carrot beds', cost: { wood: 4, fiber: 2 }, w: 24, h: 24, spr: 'cell2' },
  { id: 'tower', name: 'Watchtower', d: 'Shoots at zombies in range', cost: { wood: 12, stone: 8, scrap: 2 }, w: 16, h: 16, spr: 'watchtower' },
  { id: 'cannon', name: 'Cannon', d: 'Heavy shots that hit groups of zombies', cost: { wood: 6, stone: 10, scrap: 6 }, w: 16, h: 16, spr: 'cannon', bp: 1 },
  { id: 'bonfire', name: 'Bonfire', d: 'Big light. Slowly heals people standing near it', cost: { wood: 10, stone: 6 }, w: 16, h: 16, spr: 'fire', bp: 1 },
];
const NAMES = ['Mira', 'Tomas', 'Juno', 'Ade', 'Kaito', 'Rosa', 'Bram', 'Lina', 'Otis', 'Priya', 'Sol', 'Wren', 'Iker', 'Nell', 'Femi', 'Hugo', 'Yara', 'Pip', 'Dax', 'Ines', 'Zeke', 'Marek', 'Ozzy', 'Tala', 'Arlo', 'Bea', 'Cato', 'Dina', 'Eli', 'Fern', 'Gus', 'Hana', 'Ivo', 'Jade', 'Kip', 'Lou', 'Mako', 'Nia', 'Omar', 'Pia', 'Quin', 'Rafe', 'Sana', 'Teo', 'Uma', 'Vito', 'Wes', 'Xia', 'Yuri', 'Zola', 'Abe', 'Coral', 'Drew', 'Esme'];
const ROLES = { farmer: { spr: 'farmer', d: 'Farmer: tends the carrot beds' }, builder: { spr: 'builder', d: 'Builder: repairs walls with camp wood and stone, even at night' }, guard: { spr: 'guard', d: 'Guard: fights zombies near camp' }, scav: { spr: 'scav', d: 'Scavenger: brings supplies each morning' }, medic: { spr: 'medic', d: 'Medic: heals you and other members in camp, day and night' } };
const RECRUIT_LINES = [
  'I\'ve been hiding in a hollow tree for a week. Is there room at your camp?',
  'Saw your fire from the hills. I can pull my weight. Can I join you?',
  'My boat went down off the reef. I\'m good with my hands. Let me in?',
  'I\'m fine, really. Just a scratch from a branch. Can I stay with you?',
  'Please, I can\'t spend another night out here alone.',
  'I counted six of you by the fire. Seven\'s a better number.', 'I can cook, sort of. I can fight, sort of. I\'m very good at not complaining.', 'Something out there is humming. I would like to be where it isn\'t.', 'I\'ve got nothing to trade but two hands.', 'You\'re the one lighting beacons? Then I\'m with you.', 'Is that real soup? I\'ll do anything for real soup.',
];
const TRADES = [
  [{ wood: 6 }, { stone: 3 }], [{ coins: 10 }, { bandage: 1 }], [{ stone: 4 }, { scrap: 2 }], [{ fiber: 5 }, { coins: 8 }], [{ coins: 15 }, { scrap: 3 }],
  [{ food: 3 }, { coins: 6 }], [{ scrap: 2 }, { coins: 12 }], [{ wood: 4, fiber: 2 }, { food: 3 }], [{ coins: 6 }, { wood: 6 }], [{ coins: 8 }, { fiber: 5 }],
];
const QUESTS = [['stone', 6], ['fiber', 6], ['food', 3], ['wood', 10], ['scrap', 2]];

// ================= extra pixel art (boats, relics, loot) =================
const PC = { w: '#ffffff', y: '#ffd24a', o: '#ff9a2e', b: '#8f522b', l: '#c9803f', t: '#e8a865', r: '#e5484d', g: '#4fa04a', G: '#3d8a43', c: '#7fe0f0', B: '#5ab0ff', p: '#9b6bd6', s: '#8d8a99', S: '#b0adbb', n: '#3b4466', P: '#ff8fb1', d: '#6a6778', k: '#2b2a33', e: '#f4f1d8', m: '#a35f2e', D: '#2a6fb0' };
function outl(src) {
  const w = src.width + 2, h = src.height + 2, a = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < src.width && y < src.height && a[(y * src.width + x) * 4 + 3] > 0;
  return mk(w, h, g => { g.fillStyle = PC.k; for (let y = -1; y <= src.height; y++) for (let x = -1; x <= src.width; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x + 1, y + 1, 1, 1); g.drawImage(src, 1, 1); });
}
function pat(rows) { const w = Math.max(...rows.map(r => r.length)); return outl(mk(w, rows.length, g => rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') { g.fillStyle = PC[r[x]]; g.fillRect(x, y, 1, 1); } }))); }
const P = {
  raft: pat(['ltlltlltlltllt', 'bbbbbbbbbbbbbb', 'ltlltlltlltllt', 'bbbbbbbbbbbbbb']),
  sail: pat(['b.....', 'bw....', 'bww...', 'bwww..', 'bwwww.', 'bwrrww', 'bwwwww', 'b.....', 'b.....']),
  hull: pat(['lllllllllllllll', '.tbbbbbbbbbbbt.', '..bbbbbbbbbbb..']),
  gold: pat(['.yyyyyyy.', 'yoooyoooy', 'yyyyryyyy', 'yoooooooy', 'yoooooooy', 'yyyyyyyyy']),
  barrel: pat(['.tllt.', 'bbbbbb', 'llllll', 'bbbbbb', '.tllt.']),
  bag: pat(['..bb..', '.tllt.', 'tllllt', 'llllll', '.llll.']),
  cannon: pat(['.........nnn', '.......nnnnn', '.....nnnnnn.', '...nnnnnnn..', '..nnnnnn....', '.sSSSSSSSs..', 'sSSSSSSSSSs.', 'sssssssssss.', '.ss.....ss..']),
  lighthouse: outl(mk(14, 40, g => {
    R(g, '#e5484d', 4, 0, 6, 1); R(g, '#e5484d', 3, 1, 8, 2);
    R(g, '#ffd24a', 3, 3, 8, 4); R(g, '#2b2a33', 5, 3, 1, 4); R(g, '#2b2a33', 8, 3, 1, 4); R(g, '#3b4466', 2, 7, 10, 1);
    for (let y = 8; y < 36; y++) { const w = Math.round(6 + (y - 8) / 28 * 5), x0 = Math.round(7 - w / 2); R(g, ((y - 8) / 5 | 0) % 2 ? '#e5484d' : '#f4f1d8', x0, y, w, 1); R(g, ((y - 8) / 5 | 0) % 2 ? '#b8363b' : '#d9d4b4', x0 + w - 1, y, 1, 1); }
    R(g, '#8d8a99', 0, 36, 14, 4); R(g, '#b0adbb', 0, 36, 14, 1); R(g, '#2b2a33', 6, 31, 2, 5);
  })),
};
P.raftF = flipped(P.raft); P.sailF = flipped(P.sail); P.hullF = flipped(P.hull);
function regS(k, c, ox, oy) { S[k] = { o: { ox, oy, w: c.width, h: c.height }, img: c }; }
P.arcade = pat(['.pppppppppp.', '.pyyyyyyyyp.', '.pppppppppp.', '.nnnnnnnnnn.', '.nDDDDDDDDn.', '.nDDDDDDDDn.', '.nDDDDDDDDn.', '.nDDDDDDDDn.', '.nnnnnnnnnn.', 'nddddddddddn', 'ndrdddddyBdn', '.nnnnnnnnnn.', '.nppnnnnppn.', '.nnnyyyynnn.', '.nnnnnnnnnn.', '.nnnnnnnnnn.', '.nnnnnnnnnn.']);
regS('arcade', P.arcade, -7, -18);
P.casino = pat(['.yyyyyyyyyy.', '.yryyryyryy.', '.yyyyyyyyyy.', '.GGGGGGGGGG.', '.GkkkkkkkkG.', '.GkkkkkkkkG.', '.GkkkkkkkkG.', '.GkkkkkkkkG.', '.GGGGGGGGGG.', 'GggggggggggG', 'GgyrgggggygG', '.GGGGGGGGGG.', '.GyyGGGGyyG.', '.GGGyyyyGGG.', '.GGGGGGGGGG.', '.GGGGGGGGGG.', '.GGGGGGGGGG.']);
regS('casino', P.casino, -7, -18);
regS('lighthouse', P.lighthouse, -8, -41); regS('goldchest', P.gold, -1, -1); regS('cannon', P.cannon, 0, 0);
const ICONP = {
  heartfruit: ['...gg..', '..g....', '.rr.rr.', 'rrwrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  whetstone: ['......SS', '....SSSs', '..SSSss.', 'SSSss...', 'sss.....'],
  gapple: ['...b...', '..bg...', '.yyyyy.', 'yywyyyo', 'yyyyyyo', 'yyyyyoo', '.yoooo.'],
  mapfrag: ['eeeeeeee', 'eetteree', 'eteeerre', 'eeteeree', 'eeetteee', 'teeeeeet'],
  raftI: ['ltlltllt', 'bbbbbbbb', 'ltlltllt', 'bbbbbbbb'],
  sailI: ['...b....', '...bw...', '...bww..', '...bwww.', '...b....', 'lllllllll', '.bbbbbbb.'],
  swift: ['......ww', '.....www', '..ttww..', '..ttw...', '..tt....', '.tttt...', 'bbbbbb..'],
  ironheart: ['.ss.ss.', 'sSSsSSs', 'sSwSSSs', 'sSSSSSs', '.sSSSs.', '..sSs..', '...s...'],
  fang: ['rrrrrrr', 'wwwwwww', '.wwwww.', '..www..', '..www..', '...w...'],
  lucky: ['..yyy..', '.yyyyy.', 'yygyGyy', 'yyggGyy', 'yyyGyyy', '.yyyyy.', '..yyy..'],
  owl: ['.p...p.', '.ppppp.', 'pyypyyp', 'pykpykp', 'ppppppp', '.ppopp.', '..ppp..'],
  thorns: ['..G.G..', '.GgggG.', 'Gg...gG', 'g.....g', 'Gg...gG', '.GgggG.', '..G.G..'],
  compass: ['..sss..', '.seree.', 'seerees', 'seewees', 'seeBees', '.eeBes.', '..sss..'],
  miner: ['.yyyyy.', 'y..b..y', '...b...', '...b...', '...b...', '...b...'],
  seed: ['.g...g.', '.gg.gg.', '..ggg..', '...g...', '..bbb..', '.btttb.', '.bbbbb.'],
  hat: ['...nnn...', '..nnnnn..', '.nnnwnnn.', 'nnnnnnnnn', 'yyyyyyyyy'],
  ghost: ['...b...', '..bbb..', '.bcccb.', '.bcwcb.', '.bcccb.', '..bbb..'],
  storm: ['....yy', '...yy.', '..yyyy', '....y.', '...y..', '..y...', '.b....', 'b.....'],
  dash: ['..w....', '...ww..', 'wwwwwww', '...ww..', '..w....'],
  shock: ['..ccc..', '.c...c.', 'c..w..c', 'c.www.c', 'c..w..c', '.c...c.', '..ccc..'],
  heal: ['...PPP', '...P.P', '...P.P', '.PPP.P', 'PPPP..', '.PP...'],
  flare: ['..oy..', '..ro..', '..rr..', '..rr..', '..ww..', '..rr..'],
};
const scrollP = c => ['ttttttt', '.eeeee.', `.e${c}${c}${c}e.`, `.e${c}e${c}e.`, `.e${c}${c}${c}e.`, '.eeeee.', 'ttttttt'];
const bpP = ['BBBBBBB', 'BwBBBwB', 'BwwwwwB', 'BwBBBwB', 'BwwwwwB', 'BBBBBBB'];
const PI = {}; for (const k in ICONP) PI[k] = pat(ICONP[k]);
const PIU = {}; for (const k in PI) PIU[k] = PI[k].toDataURL();

// ================= items, relics, abilities, blueprints =================
const RELICS = [
  { id: 'swift', name: 'Swift Sandals', d: 'You run 25% faster' },
  { id: 'ironheart', name: 'Iron Heart', d: '+2 max hearts' },
  { id: 'fang', name: 'Vampire Fang', d: 'Heal 1 heart for every 5 zombies you kill' },
  { id: 'lucky', name: 'Lucky Doubloon', d: 'Coins from zombies, chests and trades are worth 50% more' },
  { id: 'owl', name: 'Owl Eye Charm', d: 'You see much further at night and underground' },
  { id: 'thorns', name: 'Thorn Bracelet', d: 'Zombies that hit you take 2 damage' },
  { id: 'compass', name: "Mariner's Compass", d: 'Golden chests, sparkles and floating loot show on the map' },
  { id: 'miner', name: "Miner's Charm", d: 'Rocks and cave walls break in one hit' },
  { id: 'seed', name: 'Green Thumb Seed', d: 'Crops grow twice as fast' },
  { id: 'hat', name: "Captain's Hat", d: 'Boats sail 40% faster' },
  { id: 'ghost', name: 'Ghost Lantern', d: 'Night waves are 25% smaller' },
  { id: 'storm', name: 'Storm Spear', d: 'Your spear hits every zombie around you' },
];
const ABILS = [
  { id: 'dash', name: 'Dash', d: 'A long charge that knocks the dead aside', cd: 3 },
  { id: 'shock', name: 'Shockwave', d: 'Blast nearby zombies back for 2 damage', cd: 10 },
  { id: 'heal', name: 'Healing Song', d: 'Heal 2 hearts for you and nearby members', cd: 45 },
  { id: 'flare', name: 'Decoy Flare', d: 'Zombies chase a flare for 8 seconds', cd: 30 },
];
const BPS = [
  { id: 'cannon', name: 'Cannon', d: 'A build: heavy shots that hit groups of zombies' },
  { id: 'bonfire', name: 'Bonfire', d: 'A build: big light that slowly heals people near it' },
  { id: 'sail', name: 'Sailboat', d: 'Craft a fast sailboat in the Tools tab' },
];
const ITEMDEF = {
  wood: { n: 'Wood', d: 'Use to start building stake walls' }, stone: { n: 'Stone', d: 'Use to start building stone walls' }, fiber: { n: 'Fiber', d: 'Used for bandages, tents and boats' },
  scrap: { n: 'Scrap', d: 'Metal for good tools and towers' }, food: { n: 'Food', d: 'Use to eat: heals 1 heart' }, bandage: { n: 'Bandage', d: 'Use to heal 2 hearts' },
  heartfruit: { n: 'Heart fruit', d: 'Use for +1 max heart', ic: PIU.heartfruit },
  whetstone: { n: 'Whetstone', d: 'Use for +1 spear damage, for good', ic: PIU.whetstone },
  gapple: { n: 'Golden apple', d: 'Use to fully heal', ic: PIU.gapple },
  mapfrag: { n: 'Map piece', d: 'Use to mark buried treasure on your map', ic: PIU.mapfrag },
  raft: { n: 'Raft', d: 'Use near water (or Space on the dock) to sail', ic: PIU.raftI, stack: 1 },
  sail: { n: 'Sailboat', d: 'A fast boat. Use near water to sail', ic: PIU.sailI, stack: 1 },
};
for (const a of ABILS) ITEMDEF['sc_' + a.id] = { n: `${a.name} scroll`, d: `Use to learn: ${a.d}`, ic: pat(scrollP(a.id === 'dash' ? 'B' : a.id === 'shock' ? 'c' : a.id === 'heal' ? 'P' : 'r')).toDataURL() };
for (const b of BPS) ITEMDEF['bp_' + b.id] = { n: `${b.name} blueprint`, d: `Use to learn: ${b.d}`, ic: pat(bpP).toDataURL() };
const iname = k => ITEMDEF[k]?.n || RNAME[k] || k;
const STACK = k => ITEMDEF[k]?.stack || 200;
const INV = 30, HOT = 5;

// ================= weapons =================
const WPAT = {
  w_spear: ['......S', '.....b.', '....b..', '...b...', '..b....', '.b.....', 'b......'],
  w_machete: ['.......w', '......ws', '.....ws.', '....ws..', '...ws...', '..bs....', '.bb.....', 'b.......'],
  w_baxe: ['.SSs....', 'SSSSb...', 'SSSsbb..', '.Ss..b..', '......b.', '.......b'],
  w_club: ['.....ll.', '....llll', '....llll', '...bll..', '..b.....', '.b......', 'b.......'],
  w_katana: ['.......c', '......cw', '.....cw.', '....cw..', '...cw...', '.yy.....', '.ny.....', 'n.......'],
  w_trident: ['y.y.y', 'y.y.y', 'yyyyy', '..b..', '..b..', '..b..', '..b..', '..b..'],
  w_sling: ['brrrb', 'b...b', '.bbb.', '..b..', '..b..'],
  w_bow: ['..bb', '.b.w', 'b..w', 'b..w', '.b.w', '..bb'],
  w_xbow: ['b.....b', '.b...b.', '..sss..', 'sssssss', '...b...', '...b...'],
  w_pistol: ['snnnnnn', '.bbnnnn', '.bb....', '.b.....'],
  w_knife: ['....S', '...Sw', '..Sw.', '.b...', 'b....'],
  w_bomb: ['...o', '..y.', '.nn.', 'nnnn', 'nwnn', '.nn.'],
  w_staff: ['.cwc', '.ccc', '..b.', '.b..', '.b..', 'b...'],
  a_arrow: ['.....S', '....bS', '...b..', '..b...', 'ww....', 'w.....'],
  a_shot: ['nn.nn', 'nn.nn', '.....', '..nn.', '..nn.'],
};
for (const k in WPAT) { PI[k] = pat(WPAT[k]); PIU[k] = PI[k].toDataURL(); }
const WEAPONS = [
  { id: 'spear', n: 'Wooden spear', type: 'Melee', dmg: 1, range: 17, arc: .35, cd: .38, kb: 7, d: 'Your trusty spear. Quick jabs', base: 1, look: ['#8f522b', '#b9c0cc', 14] },
  { id: 'machete', n: 'Machete', type: 'Melee', dmg: 2, range: 15, arc: -.15, cd: .3, kb: 5, d: 'Fast, wide slashes', cost: { wood: 3, scrap: 3 }, look: ['#8f522b', '#e8edf2', 11], swing: 1 },
  { id: 'baxe', n: 'Battle axe', type: 'Melee', dmg: 3, range: 16, arc: .1, cd: .55, kb: 9, d: 'Heavy chops', cost: { wood: 4, stone: 4, scrap: 3 }, look: ['#8f522b', '#8d8a99', 12], swing: 1 },
  { id: 'club', n: 'War club', type: 'Melee', dmg: 4, range: 15, arc: .2, cd: .8, kb: 18, stun: .7, d: 'Slow. Smashes zombies back and stuns them', cost: { wood: 8, stone: 6 }, look: ['#8f522b', '#c9803f', 12], swing: 1 },
  { id: 'katana', n: 'Ghost katana', type: 'Melee', dmg: 4, range: 19, arc: -.3, cd: .26, kb: 6, d: 'Rare. Very fast, very sharp', rare: 1, look: ['#2b2a33', '#7fe0f0', 15], swing: 1 },
  { id: 'trident', n: "Sea King's trident", type: 'Melee', dmg: 3, range: 28, arc: .7, cd: .42, kb: 10, d: 'Rare. Long reach, stabs through a whole line', rare: 1, look: ['#8f522b', '#ffd24a', 20] },
  { id: 'sling', n: 'Slingshot', type: 'Ranged', dmg: 1, range: 95, cd: .45, ammo: 'stone', spd: 190, d: 'Fires stones from your bag', cost: { wood: 2, fiber: 3 } },
  { id: 'bow', n: 'Bow', type: 'Ranged', dmg: 2, range: 135, cd: .6, ammo: 'arrow', spd: 230, d: 'Long range. Needs arrows', cost: { wood: 5, fiber: 5 } },
  { id: 'xbow', n: 'Crossbow', type: 'Ranged', dmg: 4, range: 155, cd: 1.1, ammo: 'arrow', spd: 280, pierce: 3, d: 'Bolts punch through up to 3 zombies', cost: { wood: 6, scrap: 6, fiber: 4 }, req: 'bow' },
  { id: 'pistol', n: 'Flintlock pistol', type: 'Ranged', dmg: 6, range: 145, cd: 1.4, ammo: 'shot', spd: 340, d: 'Rare. One loud, huge shot. Needs shot', rare: 1 },
  { id: 'knife', n: 'Throwing knives', type: 'Thrown', dmg: 2, range: 105, cd: .28, ammo: 'knife', spd: 210, d: 'Fast throws. Each knife is used up', stackable: 1 },
  { id: 'bomb', n: 'Firebombs', type: 'Thrown', dmg: 4, range: 95, cd: .8, ammo: 'bomb', spd: 115, aoe: 24, d: 'Explodes and hurts everything nearby', stackable: 1 },
  { id: 'staff', n: 'Storm staff', type: 'Magic', dmg: 3, range: 115, cd: 1.3, chain: 4, d: 'Rare. Lightning jumps between up to 4 zombies. No ammo', rare: 1, look: ['#8f522b', '#7fe0f0', 14] },
];
const WBY = {}; for (const w of WEAPONS) WBY[w.id] = w;
const AMMO = [
  { id: 'arrow', n: 'Arrows', d: 'Ammo for the bow and crossbow', cost: { wood: 1, stone: 1 }, make: 4, ic: PIU.a_arrow },
  { id: 'knife', n: 'Throwing knives', d: 'Throw them at zombies (select in hotbar)', cost: { scrap: 1, wood: 1 }, make: 3, ic: PIU.w_knife },
  { id: 'bomb', n: 'Firebombs', d: 'Explode on impact (select in hotbar)', cost: { scrap: 1, fiber: 2, wood: 1 }, make: 2, ic: PIU.w_bomb },
  { id: 'shot', n: 'Pistol shot', d: 'Ammo for the flintlock pistol', cost: { scrap: 1, stone: 1 }, make: 4, ic: PIU.a_shot, req: 'pistol' },
];
for (const w of WEAPONS) if (!w.base) ITEMDEF[w.id] = { n: w.n, d: `${w.type} weapon: ${w.d}. Pick it in your hotbar to fight with it`, ic: PIU['w_' + w.id], stack: w.stackable ? 200 : 1 };
ITEMDEF.arrow = { n: 'Arrows', d: 'Ammo for the bow and crossbow', ic: PIU.a_arrow };
ITEMDEF.shot = { n: 'Pistol shot', d: 'Ammo for the flintlock pistol', ic: PIU.a_shot };
const curWeapon = () => (G.weapon && G.weapon !== 'spear' && invCount(G.weapon) > 0) ? WBY[G.weapon] : WBY.spear;
function selSlot(i) { G.sel = i; const q = G.inv[i]; if (q && WBY[q.id]) { if (G.weapon !== q.id) { G.weapon = q.id; toast(`Weapon: ${WBY[q.id].n}`); } } }
const ammoLeft = W => W.ammo ? invCount(W.ammo) : Infinity;
function aimTarget(W) {
  const p = G.p; let best = null, bs = 1e9;
  for (const z of prey(W.range)) { if (z.layer !== p.layer || z.hp <= 0) continue; const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy); if (d > W.range) continue;
    if (p.layer === 1 && cSolidPx((z.x + p.x) / 2, (z.y + p.y) / 2 - 3)) continue;
    const dot = d ? (dx * p.fx + dy * p.fy) / d : 1, sc = d - dot * 40; if (sc < bs) { bs = sc; best = z; } }
  return best;
}
function attack() {
  const p = G.p; if (G.home) return; if (G.x.grab) return choirStruggle(); if (p.cd > 0) return; const W = curWeapon(), bonus = pdmg() - 1 + wBonus(W);
  if (W.type === 'Melee') {
    if (isSpear(W) && V2READY) return spearAttack(p, W, bonus);
    p.atk = .22; p.cd = W.cd * wSpeed(W); heroAtkStart(p, W); sfx(W.swing ? 200 : 260, .05, 'square', .03, -100); if (!aimOn()) meleeTurn(W);
    HITW = W.id; for (const z of foes()) {
      if (z.layer !== p.layer) continue;
      const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy), dot = d ? (dx * p.fx + dy * p.fy) / d : 1;
      if (d < 7 || (d < W.range && dot > W.arc) || (G.relics.storm && d < Math.max(21, W.range))) { hurtZombie(z, W.dmg + bonus, dx, dy, d, W.kb); if (W.stun) z.stun = W.stun; }
    }
    HITW = null; G.zs = G.zs.filter(z => z.hp > 0); return;
  }
  if (ammoLeft(W) < 1) { p.cd = .4; toast(`Out of ${W.ammo === 'stone' ? 'stones' : iname(W.ammo).toLowerCase()}! Craft more in the Weapons tab`); sfx(120, .06); return; }
  const z = aimOn() ? aimAssist(W, W.chain ? .5 : .22) : aimTarget(W);
  let vx = p.fx, vy = p.fy;
  if (z) { const dx = z.x - p.x, dy = z.y - 5 - (p.y - 6), d = Math.hypot(dx, dy) || 1; vx = dx / d; vy = dy / d; p.fx = vx; p.fy = vy; if (Math.abs(vx) > .2) p.face = vx > 0 ? 1 : -1; }
  p.atk = .18; p.cd = W.cd * wSpeed(W); const rel = heroAtkStart(p, W);
  if (W.ammo) invRemove(W.ammo, 1);
  if (W.chain) {
    if (!z) { p.cd = .3; toast('No zombie in range'); return; }
    let cur = z, from = { x: p.x, y: p.y - 8 }; const hit = new Set();
    for (let k = 0; k < W.chain && cur; k++) {
      hit.add(cur); G.bolts.push({ x0: from.x, y0: from.y, x1: cur.x, y1: cur.y - 6, t: .18, layer: p.layer });
      HITW = 'staff'; hurtZombie(cur, W.dmg + bonus, cur.x - from.x, cur.y - from.y, 5, 4); from = { x: cur.x, y: cur.y - 6 };
      cur = nearest(G.zs, cur.x, cur.y, 55, o => [o.x, o.y], o => !hit.has(o) && o.layer === p.layer && o.hp > 0);
    }
    HITW = null; G.zs = G.zs.filter(q => q.hp > 0); sfx(1200, .15, 'sawtooth', .05, -900); G.shake = .08; return;
  }
  const kind = W.id === 'sling' ? 'stone' : W.ammo === 'arrow' ? 'arrow' : W.id;
  shotOut({ x: p.x + vx * 4, y: p.y - 6 + vy * 4, vx: vx * W.spd, vy: vy * W.spd, dmg: W.dmg + bonus, life: W.range * (1 + perkN('eagle') * .2) / W.spd, pierce: W.pierce || 1, aoe: W.aoe || 0, kind, wid: W.id, layer: p.layer, hit: new Set(), t: 0, dur: W.range * (1 + perkN('eagle') * .2) / W.spd }, rel);
  if (W.id === 'pistol') { sfx(90, .25, 'sawtooth', .08, -60); G.shake = .12; burst(p.x + vx * 8, p.y - 6 + vy * 8, '#ffd24a', 5, 25); }
  else if (W.id === 'bomb') sfx(300, .1, 'triangle', .04, -150);
  else sfx(W.ammo === 'arrow' ? 700 : 500, .06, 'triangle', .04, -300);
}
function boom(x, y, r, dmg, layer) {
  HITW = 'bomb';
  for (const z of foes()) if (z.layer === layer && Math.hypot(z.x - x, z.y - 4 - y) < r) hurtZombie(z, dmg, z.x - x, z.y - y, 4, 12);
  if (layer === G.p.layer) { if (!fxAdd('boom', x, y + 4, { layer })) { burst(x, y, '#ff9a2e', 16, 45); burst(x, y, '#ffd24a', 8, 30); burst(x, y, '#6a6778', 8, 20); } G.shake = .15; }
  if (G.p.layer === layer && Math.hypot(G.p.x - x, G.p.y - 4 - y) < 160) sfx(60, .35, 'sawtooth', .08, -30);
}
function updateShots(dt) {
  if (!G.shots.length && !G.bolts.length) return; const FO = foes();
  for (const s of G.shots) {
    s.t += dt; const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
    if (s.layer === 1 && cSolidPx(nx, ny + 6)) { s.life = 0; if (s.aoe) boom(s.x, s.y, s.aoe, s.dmg, s.layer); continue; }
    s.x = nx; s.y = ny; s.life -= dt;
    for (const z of FO) { if (z.layer !== s.layer || z.hp <= 0 || s.hit.has(z)) continue;
      if (Math.abs(z.x - s.x) < 6 && Math.abs(z.y - 6 - s.y) < 8) {
        if (s.aoe) { boom(s.x, s.y, s.aoe, s.dmg, s.layer); s.life = 0; break; }
        s.hit.add(z); HITW = s.wid; hurtZombie(z, s.dmg, s.vx, s.vy, Math.hypot(s.vx, s.vy), s.kind === 'pistol' ? 12 : 6); if (--s.pierce <= 0) { s.life = 0; break; } } }
    if (s.life <= 0 && s.aoe && !s.done) { s.done = 1; if (s.t >= s.dur - .001) boom(s.x, s.y, s.aoe, s.dmg, s.layer); }
  }
  HITW = null; G.shots = G.shots.filter(s => s.life > 0); G.zs = G.zs.filter(z => z.hp > 0);
  for (const b of G.bolts) b.t -= dt; G.bolts = G.bolts.filter(b => b.t > 0);
}
function drawShots(layer) {
  for (const s of G.shots) { if (s.layer !== layer) continue; const x = Math.round(s.x), y = Math.round(s.y), n = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / n, uy = s.vy / n;
    if (s.kind === 'arrow' || s.kind === 'xbow') { for (let i = 0; i < 5; i++) px(x - ux * i, y - uy * i, i === 0 ? '#e8edf2' : i > 3 ? '#ffffff' : '#8f522b'); }
    else if (s.kind === 'stone') { ctx.fillStyle = '#6a6778'; ctx.fillRect(x - 1, y - 1, 2, 2); }
    else if (s.kind === 'pistol') { px(x, y, '#ffd24a'); px(x - ux * 2, y - uy * 2, '#ff9a2e'); }
    else if (s.kind === 'knife') { const f = Math.floor(s.t * 20) % 2; ctx.fillStyle = '#e8edf2'; ctx.fillRect(x - (f ? 2 : 0), y - (f ? 0 : 2), f ? 4 : 1, f ? 1 : 4); }
    else if (s.kind === 'bomb') { const arc = Math.sin(Math.min(1, s.t / s.dur) * Math.PI) * 14; ctx.fillStyle = '#2b2a33'; ctx.fillRect(x - 2, Math.round(y - arc) - 2, 4, 4); px(x + 1, y - arc - 3, Math.floor(time * 16) % 2 ? '#ffd24a' : '#ff9a2e'); px(x, y + 2, 'rgba(0,0,0,.3)'); }
  }
  for (const b of G.bolts) { if (b.layer !== layer) continue; ctx.strokeStyle = Math.floor(time * 30) % 2 ? '#ffffff' : '#7fe0f0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(b.x0, b.y0);
    for (let i = 1; i < 5; i++) ctx.lineTo(b.x0 + (b.x1 - b.x0) * i / 5 + (rand() - .5) * 6, b.y0 + (b.y1 - b.y0) * i / 5 + (rand() - .5) * 6); ctx.lineTo(b.x1, b.y1); ctx.stroke(); }
}
function drawWeapon(p, bob, Wo) {
  const W = Wo || curWeapon(), hx = p.x + p.face * 5, hy = p.y - 6 - bob;
  if (p.fish > 0) { if (p.boat || !V2READY) drawSpear(p, bob); return; }
  if (!Wo && heroHasWeapon(p)) return;
  if (drawWeaponV2(p, bob, Wo)) return;
  if (W.type === 'Melee' || W.type === 'Magic') {
    const [shaft, head, L] = W.look; let ex, ey;
    if (p.atk > 0 && W.swing) { const base = Math.atan2(p.fy, p.fx), a = base + (p.atk / .22 - .5) * 2.4 * p.face; ex = hx + Math.cos(a) * L; ey = hy + Math.sin(a) * L; }
    else if (p.atk > 0) { const reach = L - 4 + (p.atk > .11 ? 6 : 2); ex = hx + p.fx * reach; ey = hy + p.fy * reach; }
    else { ex = hx + p.face * 2; ey = hy - L + 4; }
    const n = Math.max(Math.abs(ex - hx), Math.abs(ey - hy)) | 0, hl = W.id === 'spear' ? 2 : W.id === 'trident' ? 3 : Math.ceil(n * .55), lift = p.atk > 0 ? 0 : 4;
    for (let i = 0; i <= n; i++) px(hx + (ex - hx) * i / n, hy + (ey - hy) * i / n + lift, i > n - hl ? head : shaft);
    if (W.id === 'baxe' && n > 2) { const ux = (ex - hx) / n, uy = (ey - hy) / n; for (let k = 1; k <= 2; k++) { px(ex - uy * k, ey + ux * k + lift, '#8d8a99'); px(ex - ux - uy * k, ey - uy + ux * k + lift, '#6a6778'); } }
    if (W.id === 'trident' && n > 2) { const ux = (ex - hx) / n, uy = (ey - hy) / n; px(ex - uy * 2 - ux, ey + ux * 2 - uy + lift, head); px(ex + uy * 2 - ux, ey - ux * 2 - uy + lift, head); }
    if (W.id === 'staff') { px(ex, ey + lift - 1, Math.floor(time * 6) % 2 ? '#ffffff' : '#7fe0f0'); }
    return;
  }
  const ic = PI['w_' + W.id]; if (!ic) return;
  const f = p.face < 0, ox = Math.round(hx - (f ? ic.width - 2 : 2)), oy = Math.round(hy - ic.height / 2 + 2 + (p.atk > 0 ? -1 : 0));
  if (W.type === 'Thrown' && p.atk > 0) return;
  ctx.save(); if (f) { ctx.translate(ox + ic.width, 0); ctx.scale(-1, 1); ctx.drawImage(ic, 0, oy); } else ctx.drawImage(ic, ox, oy); ctx.restore();
}

// ================= state =================
let best = 0; try { best = +localStorage.getItem('llh-best') || 0; } catch (e) {}
const CAMP_TREES = [[14, 142], [30, 146]];
const CELLS = [[90, 80], [104, 80], [90, 91], [104, 91]];
let G, running = false, paused = false, ready = false;
let nodeGrid, wallGrid, buildGrid;
function addWall(x, y, w, h, kind, max, layer = 0, extra = {}) { const s = { x, y, w, h, kind, hp: max, max, layer, ...extra }; G.walls.push(s); wallGrid.add(s, x, y, x + w - 1, y + h - 1); return s; }
function makeFence() {
  const wm = 100 + G.wallBonus;
  for (let x = O.x - 2; x < O.x + 130; x += 8) addWall(x, O.y + 52, 8, 12, 'camp', wm);
  for (let x = O.x - 2; x < O.x + 54; x += 8) addWall(x, O.y + 166, 8, 12, 'camp', wm);
  addWall(O.x + 54, O.y + 166, 20, 12, 'campgate', 100 + G.wallBonus, 0, { gate: true });
  for (let x = O.x + 74; x < O.x + 130; x += 8) addWall(x, O.y + 166, 8, 12, 'camp', wm);
  for (let y = O.y + 60; y <= O.y + 172; y += 8) { addWall(O.x - 7, y, 5, 8, 'vpost', wm); addWall(O.x + 130, y, 5, 8, 'vpost', wm); }
}
function addNode(n) { n.hp = n.max = NODE[n.k].hp; nodeGrid.add(n, n.x - 8, n.y - 8, n.x + 8, n.y + 14); G.nodes.push(n); return n; }
function newGame(day = 1, carry) {
  if (RS0 !== null) rs = RS0;
  nodeGrid = new Grid(32); wallGrid = new Grid(32); buildGrid = new Grid(32);
  CAVE.set(CAVE0); SEEN.fill(0); CHP.fill(2);
  G = {
    day, phase: 'day', t: 0, dayLen: 150, dark: 0, kills: 0, nightT: 0,
    inv: carry?.inv ? carry.inv.map(q => q && { ...q }) : Array(INV).fill(null), coins: carry?.coins ?? 0, sel: 0,
    relics: { ...carry?.relics }, abil: { ...carry?.abil }, equip: carry?.equip || null, acd: 0, bps: { ...carry?.bps }, bonusDmg: carry?.bonusDmg ?? 0, fangN: 0,
    gold: [], spots: [], flot: [], bags: [], shots: [], bolts: [], weapon: carry?.weapon || 'spear', boat: null, flare: null, isle: 0, booms: [], cur: { x: 0, y: 0 },
    p: { x: O.x + 70, y: O.y + 142, fx: 0, fy: 1, face: 1, hp: carry?.hp ?? 5, max: carry?.max ?? 5, inv: 0, atk: 0, cd: 0, moving: 0, layer: 0, fish: 0 },
    wallBonus: carry?.wallBonus ?? 0, shopDmg: carry?.shopDmg ?? 0, boatOn: 0,
    walls: [], builds: [], nodes: [], cells: [], crates: [], zs: [], parts: [], arrows: [], members: [], npcs: [], holes: [], treasures: [], cchests: [],
    queue: 0, spawnT: 0, shake: 0, build: null,
    prices: carry?.prices ?? { dmg: 15, wall: 20, heart: 25 },
    prog: carry?.prog ? JSON.parse(JSON.stringify(carry.prog)) : { xp: 0, lvl: 1, perks: {} },
  };
  G.res = makeRes(); G.tools = makeTools();
  if (!carry?.inv) { give('wood', 6); give('food', 2); }
  makeFence();
  for (const n of NODES0) addNode({ ...n });
  for (const [x, y] of CAMP_TREES) addNode({ k: 'tree', x: O.x + x, y: O.y + y });
  for (const [x, y] of CELLS) G.cells.push({ x: O.x + x, y: O.y + y, st: 0, g: 0 });
  G.cells[0].st = G.cells[1].st = 2;
  if (day === 1) { G.walls[19].hp = 20; G.walls[27].hp = 35; }
  for (const w of wrecks) G.crates.push({ x: w.x, y: w.y, chest: true });
  spawnCrates(260);
  rand = seeded(777); populateIsles(); rand = Math.random; spawnFlot(90);
  for (let i = 0; i < 60; i++) { let tx, ty, k = 0; do { tx = 2 + rnd() * (CW - 4) | 0; ty = 2 + rnd() * (CH - 4) | 0; } while (cAt(tx, ty) !== 0 && ++k < 200); G.cchests.push({ x: tx * CT + 1, y: ty * CT, }); }
  for (let i = 0; i < 60; i++) { let tx, ty, k = 0; do { tx = 2 + rnd() * (CW - 4) | 0; ty = 2 + rnd() * (CH - 4) | 0; } while (cAt(tx, ty) !== 0 && ++k < 200); addZombie('drowned', tx * CT + 4, ty * CT + 6, true, 1); }
  geodeGen(rnd);
  spawnNPCs(4);
  if (day > 1) spawnWanderers();
  xNewGame(carry);
  toast(day === 1 ? 'Fix the fence, then explore. Press C to craft.' : 'Day ' + day);
}
// ---- inventory ----
function invCount(k) { let n = 0; for (const q of G.inv) if (q && q.id === k) n += q.n; return n; }
function invAdd(k, n) {
  for (const q of G.inv) if (n > 0 && q && q.id === k && q.n < STACK(k)) { const a = Math.min(n, STACK(k) - q.n); q.n += a; n -= a; }
  for (let i = 0; i < INV && n > 0; i++) if (!G.inv[i]) { const a = Math.min(n, STACK(k)); G.inv[i] = { id: k, n: a }; n -= a; }
  return n;
}
function invRemove(k, n) { for (let i = INV - 1; i >= 0 && n > 0; i--) { const q = G.inv[i]; if (q && q.id === k) { const a = Math.min(n, q.n); q.n -= a; n -= a; if (!q.n) G.inv[i] = null; } } }
function give(k, n) { const left = invAdd(k, n); if (left > 0) { dropBag([{ id: k, n: left }]); toast('Bag is full! Extra dropped on the ground'); } }
function dropBag(items) {
  if (bagAway(items)) return;
  const p = G.p, near = G.bags.find(b => b.layer === p.layer && Math.hypot(b.x - p.x, b.y - p.y) < 10);
  if (near) near.items.push(...items); else G.bags.push({ x: p.x, y: p.y + 3, layer: p.layer, items });
}
function makeRes() { return new Proxy({}, {
  get: (_, k) => k === 'coins' ? G.coins : typeof k === 'string' ? invCount(k) : undefined,
  set: (_, k, v) => { if (k === 'coins') { G.coins = v; return true; } const d = v - invCount(k); if (d > 0) give(k, d); else if (d < 0) invRemove(k, -d); return true; } }); }
function makeTools() { return new Proxy({}, { get: (_, k) => typeof k === 'string' && invCount(k) > 0, set: (_, k, v) => { if (v && !invCount(k)) give(k, 1); return true; } }); }
const itemIcon = k => icon32(k) || ITEMDEF[k]?.ic || IC[k] || TOOLIMG[k] || IC.coins;

// ---- islands, secrets and sea loot ----
function populateIsles() {
  for (let i = 0; i < ISLES.length; i++) { const s = ISLES[i];
    for (const [x, y] of s.gold) G.gold.push({ x, y, isl: i });
    for (const [x, y] of s.spots) G.spots.push({ x, y }); }
  const npcAt = (s, kind, extra) => { for (let k = 0; k < 200; k++) { const a = rand() * 6.28, d = rand() * s.r * .85, x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d; if (tAt(x, y) >= 4 && tAt(x + 6, y + 6) >= 4) { G.npcs.push({ kind, x, y, face: 1, wa: 0, wt: 0, isl: true, ...extra }); return; } } };
  for (const s of ISLES.slice(1)) {
    const zN = { frost: 40, reef: 24, iron: 14, jungle: 18, palm: 8, light: 10 }[s.kind] || 8;
    for (let k = 0, n = 0; k < 300 && n < zN; k++) { const a = rand() * 6.28, d = rand() * s.r, x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d; if (tAt(x, y) >= 4) { n++; addZombie(isleType(s.kind, n), x, y, true, 0); } }
    for (let k = 0; k < 3; k++) { const r = rand(), kind = r < .45 ? 'recruit' : r < .65 ? 'trader' : r < .82 ? 'hurt' : 'quest', role = Object.keys(ROLES)[rand() * 5 | 0];
      const used = new Set([...G.members, ...G.npcs].map(m => m.name)), free2 = NAMES.filter(n => !used.has(n)), name = free2[rand() * free2.length | 0] || 'Stranger';
      npcAt(s, kind, { name, role, spr: kind === 'trader' ? 'trader' : kind === 'hurt' ? 'hurt' : kind === 'quest' ? 'elder' : ROLES[role].spr,
        line: RECRUIT_LINES[rand() * RECRUIT_LINES.length | 0], infected: rand() < .15, offers: TRADES.slice().sort(() => rand() - .5).slice(0, 3), quest: (([k2, n2]) => ({ k: k2, n: n2, coins: 14 + (rand() * 14 | 0) }))(QUESTS[rand() * QUESTS.length | 0]) }); }
    if (s.kind === 'palm') npcAt(s, 'trader', { name: 'Coco', spr: 'trader', offers: TRADES.slice().sort(() => rand() - .5).slice(0, 4) });
    if (s.kind === 'jungle') npcAt(s, 'hermit', { name: 'Old Fen', spr: 'elder' });
    if (0) npcAt(s, 'recruit', { name: 'Keeper Ada', spr: 'guard', role: 'guard', infected: false, line: 'I have kept this light for twenty years. Take me to your camp and I will guard it like this lighthouse.' });
  }
}
function spawnFlot(n) { for (let i = 0, k = 0; i < n && k < 2000; k++) { const x = 20 + rand() * (WW - 40), y = 20 + rand() * (WH - 40); if (tAt(x, y) === 0 && isleAt(x, y) < 0) { G.flot.push({ x, y, ph: rand() * 6 }); i++; } } }
function spawnSpots(n) { for (let i = 0; i < n; i++) { const q = randomLand(-1, 150); if (q) G.spots.push({ x: q[0], y: q[1] }); } }
const freeRelics = () => RELICS.filter(r => !G.relics[r.id]);
const freeScrolls = () => ABILS.filter(a => !G.abil[a.id] && !invCount('sc_' + a.id));
const freeBps = () => BPS.filter(b => !G.bps[b.id] && !invCount('bp_' + b.id));
function giveRelic(r) {
  G.relics[r.id] = 1; if (r.id === 'ironheart') { G.p.max += 2; G.p.hp += 2; }
  jingle(); setTimeout(() => sfx(1047, .25, 'triangle', .06), 360);
  showFind(PI[r.id], r.name, 'Rare relic found!', r.d + '. Relics work as long as you have them. See them in the Treasures tab.');
}
function pickOne(a) { return a[rand() * a.length | 0]; }
function rollLoot(tier, x, y) {
  const r = rand(), R = freeRelics(), Sc = freeScrolls(), B = freeBps();
  const chance = { gold: [.5, .85, 1], spot: [.08, .2, .27], flot: [.03, .05, .06], cave: [.06, .13, .16] }[tier];
  const RW = WEAPONS.filter(w => w.rare && !invCount(w.id)), wc = { gold: .78, spot: .14, flot: .045, cave: .1 }[tier];
  if (RW.length && r >= (R.length ? chance[0] : 0) && r < wc) { const w = pickOne(RW); give(w.id, 1); if (w.ammo) give(w.ammo, 12); jingle(); setTimeout(() => sfx(880, .25, 'triangle', .06), 360);
    return showFind(PI['w_' + w.id], w.n, 'Rare weapon found!', `${w.d}. Put it in your hotbar and select it to fight with it.${w.ammo ? ' You also found 12 shot.' : ''}`); }
  if (R.length && r < chance[0]) return giveRelic(pickOne(R));
  if (Sc.length && r < chance[1]) { const a = pickOne(Sc); give('sc_' + a.id, 1); return showFind(PI[a.id], `${a.name} scroll`, 'Secret ability found!', `${a.d}. Use the scroll from your bag or hotbar to learn it, then press Q to use it.`); }
  if (B.length && r < chance[2]) { const b = pickOne(B); give('bp_' + b.id, 1); return showFind(null, `${b.name} blueprint`, 'Blueprint found!', `${b.d}. Use it from your bag or hotbar to learn it.`, ITEMDEF['bp_' + b.id].ic); }
  if (tier === 'gold') { toast(gain({ coins: 40, scrap: 4, heartfruit: 1 })); return jingle(); }
  const r2 = rand();
  if (tier !== 'cave' && r2 < (tier === 'spot' ? .45 : .12)) { const k = pickOne(['heartfruit', 'whetstone', 'gapple', 'mapfrag']); give(k, 1); toast(`Found something rare: ${iname(k)}!`); return jingle(); }
  if (lootChest(tier)) return;
  const g = tier === 'flot' ? pickOne([{ wood: 5, fiber: 2 }, { scrap: 2, coins: 4 }, { food: 3 }, { bandage: 1, fiber: 3 }, { coins: 10 }]) : tier === 'cave' ? { coins: 6 + (rand() * 10 | 0), scrap: 1 + (rand() * 3 | 0) } : pickOne([{ coins: 12, scrap: 2 }, { stone: 6, fiber: 4 }, { food: 3, bandage: 1 }, { wood: 8, coins: 5 }]);
  toast(gain(g)); sfx(520, .12, 'square', .05, 200);
}
let finding = false;
function showFind(cv0, title, role, text, icUrl) {
  talking = { find: true }; finding = true; paused = true; $('talk').hidden = false;
  faceOld(); const pg = $('portrait').getContext('2d'); pg.clearRect(0, 0, 14, 16);
  const draw = c => pg.drawImage(c, Math.round((14 - c.width) / 2), Math.round((16 - c.height) / 2));
  if (cv0) draw(cv0); else if (icUrl) { const im = new Image(); im.onload = () => draw(im); im.src = icUrl; }
  $('tname').textContent = title; $('trole').textContent = role; $('ttext').textContent = text;
  $('topts').innerHTML = '<button class="btn" data-o="0">Great!</button>';
  $('topts').querySelector('button').onclick = () => { $('talk').hidden = true; paused = false; talking = null; finding = false; };
  $('topts').querySelector('button').focus();
}
function useItem(i) {
  const q = G.inv[i]; if (!q) return; const k = q.id, p = G.p;
  if (G.visit) return;
  if (xUse(k)) return;
  const used = () => { invRemove(k, 1); sfx(700, .1, 'triangle', .05, 200); };
  if (k === 'food') return eat();
  if (k === 'bandage') return useBandage();
  if (k === 'heartfruit') { used(); p.max++; p.hp = Math.min(p.max, p.hp + 1); return toast('+1 max heart!'); }
  if (k === 'whetstone') { used(); G.bonusDmg++; return toast('Your spear is sharper: +1 damage'); }
  if (k === 'gapple') { if (p.hp >= p.max) return toast('You are already at full health'); used(); p.hp = p.max; return toast('Golden apple: fully healed!'); }
  if (k === 'mapfrag') { const q2 = randomLand(-1, 200); if (!q2) return; used(); G.treasures.push({ x: q2[0], y: q2[1] }); return toast('A red X appears on your map. Dig there with a shovel!'); }
  if (k.startsWith('sc_')) { const a = ABILS.find(x => 'sc_' + x.id === k); used(); G.abil[a.id] = 1; G.equip = a.id; jingle(); return toast(`Learned ${a.name}! Press Q (or the ★ button) to use it`); }
  if (k.startsWith('bp_')) { const b = BPS.find(x => 'bp_' + x.id === k); used(); G.bps[b.id] = 1; jingle(); return toast(`Learned the ${b.name} blueprint!`); }
  if (k === 'raft' || k === 'sail') return launchBoat(k);
  if (WBY[k]) { G.weapon = k; return toast(`Weapon: ${WBY[k].n}. ${WBY[k].d}`); }
  if (k === 'arrow' || k === 'shot') return toast(`${iname(k)}: ammo. Pick a ${k === 'arrow' ? 'bow or crossbow' : 'pistol'} in your hotbar`);
  if (k === 'wood') return enterBuild('stake');
  if (k === 'stone') return enterBuild('stone');
  const t = TOOLS.find(x => x.id === k); toast(t ? `${t.name}: ${t.d}. Tools work on their own while they're in your bag.` : `${iname(k)}: ${ITEMDEF[k]?.d || ''}`);
}

function randomLand(type, minCamp, maxCamp = 9999) {
  for (let i = 0; i < 300; i++) { const x = 6 + rnd() * (WW - 12), y = 6 + rnd() * (WH - 12), d = Math.hypot(x - FIRE.x, y - FIRE.y);
    if ((type < 0 ? tAt(x, y) >= 4 : tAt(x, y) === type) && tAt(x + 8, y + 8) >= 4 && d > minCamp && d < maxCamp) return [x | 0, y | 0]; }
  return null;
}
function spawnCrates(n) { for (let i = 0; i < n; i++) { const p = randomLand(4, 60); if (p) G.crates.push({ x: p[0], y: p[1] }); } }
function spawnWanderers() { const n = Math.min(40, G.day * 3 + 8, 230 - G.zs.filter(z => z.wander && z.layer === 0).length); for (let i = 0; i < n; i++) { const q = randomLand(5, 220); if (q && Math.hypot(q[0] - G.p.x, q[1] - G.p.y) > 140) addZombie(rand() < .3 ? 'drowned' : 'walker', q[0], q[1], true, 0); } }
function spawnNPCs(n) {
  for (let i = 0; i < n; i++) {
    const q = randomLand(-1, 120, 820); if (!q) continue;
    const r = rand(), kind = r < .4 ? 'recruit' : r < .55 ? 'trader' : r < .65 ? 'hurt' : 'quest';
    const used = new Set([...G.members, ...G.npcs].map(m => m.name)); const free = NAMES.filter(n => !used.has(n)), name = free[rand() * free.length | 0] || 'Stranger';
    const roleK = Object.keys(ROLES)[rand() * 5 | 0];
    const npc = { kind, name, x: q[0], y: q[1], face: 1, wa: 0, wt: 0, role: roleK,
      spr: kind === 'trader' ? 'trader' : kind === 'hurt' ? 'hurt' : kind === 'quest' ? 'elder' : ROLES[roleK].spr };
    if (kind === 'recruit') { npc.line = RECRUIT_LINES[rand() * RECRUIT_LINES.length | 0]; npc.infected = npc.line.includes('scratch') ? rand() < .7 : rand() < .1; }
    if (kind === 'trader') { const pool = TRADES.slice().sort(() => rand() - .5); npc.offers = pool.slice(0, 3); }
    if (kind === 'quest') { const [k, n2] = QUESTS[rand() * QUESTS.length | 0]; npc.quest = { k, n: n2, coins: 10 + (rand() * 12 | 0) }; }
    G.npcs.push(npc);
  }
}

// ================= input =================
const keys = {}; let actPressed = false; const mouse = { on: false, down: false, x: 0, y: 0 };
addEventListener('keydown', e => {
  if ((window.Rally && Rally.isOpen) || (window.Dustline && Dustline.isOpen)) return;
  if (window.Casino && Casino.isOpen) return;
  if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && running) e.preventDefault();
  keys[k] = true;
  if (!running) return;
  if (k === 'escape') { if (G.build) { stopBuild(); return; } if ($('mapbox').classList.contains('big')) { toggleMap(); return; } if (!$('menu').hidden) { closeMenu(); return; } if (!$('talk').hidden) return; togglePause(); return; }
  if (paused) return;
  if ((k === ' ' || k === 'j' || k === 'enter') && !e.repeat) actPressed = true;
  if (k === 'p') togglePause();
  if (k === 'm' && !e.repeat) toggleMap();
  if (e.repeat) return;
  if (k === 'c') openMenu('tools');
  if (k === 'i' || k === 'tab') { e.preventDefault(); openMenu('bag'); }
  if (k === 'b') { if (G.build) stopBuild(); else enterBuild(buildSel); }
  if (k === 'q') useAbility();
  if (k === 'e') useItem(G.sel);
  if (k === 'g') dig();
  if (k === 'f') eat();
  if (k === 'h') useBandage();
  if (/^[0-9]$/.test(k)) { const n = +k;
    if (G.build) { const list = availBuilds(); if (n === 0) enterBuild('demolish'); else if (list[n - 1]) enterBuild(list[n - 1].id); }
    else if (n >= 1 && n <= HOT) selSlot(n - 1);
    hudUpdate(); }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
const stick = { on: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
const frame = $('frame');
frame.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse') document.body.classList.add('touch');
  if (!running || paused || e.target.closest('button')) return;
  if (e.pointerType === 'mouse') { mouseAt(e); AIM.mt = performance.now(); if (G.build) { mouse.down = true; actPressed = true; return; } if (e.button === 2) { AIM.hold = 2; attack(); return; } AIM.hold = 1; actPressed = true; return; }
  const r = frame.getBoundingClientRect();
  stick.on = true; stick.id = e.pointerId; stick.ox = e.clientX - r.left; stick.oy = e.clientY - r.top; stick.dx = stick.dy = 0;
  const el = $('stick'); el.style.display = 'block'; el.style.left = stick.ox + 'px'; el.style.top = stick.oy + 'px'; el.firstChild.style.transform = '';
  frame.setPointerCapture?.(e.pointerId);
});
function mouseAt(e) { const r = cv.getBoundingClientRect(); mouse.x = (e.clientX - r.left) / SC; mouse.y = (e.clientY - r.top) / SC; mouse.cx = e.clientX - r.left; mouse.cy = e.clientY - r.top; if (camActive()) { const [x, y] = camS2W(mouse.cx, mouse.cy); mouse.x = x - camX; mouse.y = y - camY; } mouse.on = true; }
frame.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.target.closest('button,.over')) { mouseAt(e); AIM.mt = performance.now(); } });
frame.addEventListener('contextmenu', e => { if (running && !e.target.closest('.over,button,input')) e.preventDefault(); });
frame.addEventListener('pointerleave', () => { mouse.on = false; mouse.down = false; });
addEventListener('pointerup', () => { mouse.down = false; AIM.hold = 0; });
frame.addEventListener('wheel', e => { if (!running || paused || G.build) return; selSlot((G.sel + (e.deltaY > 0 ? 1 : HOT - 1)) % HOT); hudUpdate(); }, { passive: true });
frame.addEventListener('pointermove', e => {
  if (!stick.on || e.pointerId !== stick.id) return;
  const r = frame.getBoundingClientRect(); let dx = e.clientX - r.left - stick.ox, dy = e.clientY - r.top - stick.oy;
  const m = Math.hypot(dx, dy), lim = 28; if (m > lim) { dx *= lim / m; dy *= lim / m; }
  stick.dx = dx / lim; stick.dy = dy / lim; $('stick').firstChild.style.transform = `translate(${dx}px,${dy}px)`;
});
const endStick = e => { if (e.pointerId === stick.id) { stick.on = false; stick.dx = stick.dy = 0; $('stick').style.display = 'none'; } };
frame.addEventListener('pointerup', endStick); frame.addEventListener('pointercancel', endStick);
$('abtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (running && !paused) aDown(e); });
function toggleMap() { const b = $('mapbox'); b.classList.toggle('big'); b.setAttribute('aria-label', b.classList.contains('big') ? 'Map: tap to close' : 'Map: tap to enlarge'); }
$('mapbox').addEventListener('click', e => { if (mapClick(e)) return; toggleMap(); });
$('bcraft').onclick = () => running && !paused && openMenu();
$('bdig').onclick = () => running && !paused && dig();
$('bbag').onclick = () => running && !paused && openMenu('bag');
$('bbuild').onclick = () => { if (!running || paused) return; if (G.build) stopBuild(); else enterBuild(buildSel); hudUpdate(); };
$('qbtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (running && !paused) useAbility(); });

// ================= UI =================
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); toastT = 3; }
const img = (src, alt = '') => `<img class="ico" src="${src}" alt="${alt}">`;
function hudUpdate() {
  const r = G.res;
  const shown = RES.filter(k => k === 'coins' || k === 'wood' || r[k] > 0 || (!PHONEHUD.matches && ['stone', 'fiber', 'food'].includes(k)));
  const resKey = shown.map(k => k + r[k]).join();
  if ($('res').dataset.k !== resKey) { $('res').dataset.k = resKey; $('res').innerHTML = shown.map(k => `<span title="${RNAME[k]}">${img(IC[k], RNAME[k])}${fmtN(r[k])}</span>`).join(''); }
  const owned = TOOLS.filter(t => G.tools[t.id] && (t.spr.startsWith('t_') || t.boat));
  const tk = owned.map(t => t.id).join();
  if ($('tools').dataset.k !== tk) { $('tools').dataset.k = tk; $('tools').hidden = !owned.length; $('tools').innerHTML = owned.map(t => `<span title="${t.name}">${img(TOOLIMG[t.id], t.name)}</span>`).join(''); }
  const h = $('hearts'), want = G.p.max + ':' + G.p.hp; h.classList.toggle('low', G.p.hp <= Math.min(2, G.p.max - 1));
  if (h.dataset.k !== want) { h.dataset.k = want; h.innerHTML = ''; for (let i = 0; i < G.p.max; i++) { const im = new Image(); im.className = 'ico' + (i < G.p.hp ? '' : ' empty'); im.alt = ''; im.src = i < G.p.hp ? HEART : HEART0; h.appendChild(im); } h.setAttribute('aria-label', `Health ${G.p.hp} of ${G.p.max}`); }
  const night = G.phase !== 'day', cave = G.p.layer === 1;
  $('phase').classList.toggle('night', night && !cave); $('phase').classList.toggle('cave', cave);
  const w2 = night ? 'moon' : 'sun';
  if ($('i-phase').dataset.k !== w2) { $('i-phase').dataset.k = w2; $('i-phase').src = night ? MOON : SUN; }
  $('ptext').textContent = (cave ? (wkHold(G.p.x, G.p.y) ? 'HOLD · ' : 'CAVE · ') : '') + (night ? 'NIGHT ' : 'DAY ') + G.day;
  const left = G.queue + G.zs.filter(z => z.night).length;
  if ($('pbar')) $('pbar').style.width = (night ? 100 * Math.min(1, left / (G.waveTotal || 1)) : 100 * (1 - G.t / G.dayLen)) + '%'; hudV2(night, cave, left);
  $('crewn').textContent = `${G.members.length}/${beds()}`;
  $('bdig').hidden = !G.tools.shovel; document.body.classList.toggle('building', !!G.build);
  // relics next to tools
  const rk = Object.keys(G.relics).join();
  if ($('relics').dataset.k !== rk) { $('relics').dataset.k = rk; $('relics').hidden = !rk; $('relics').innerHTML = RELICS.filter(r => G.relics[r.id]).map(r => `<span title="${r.name}">${img(PIU[r.id], r.name)}</span>`).join(''); }
  // hotbar
  const hk = G.inv.slice(0, HOT).map(q => q ? q.id + q.n : '-').join() + G.sel + curWeapon().id;
  $('hot').hidden = !!G.build;
  if ($('hot').dataset.k !== hk) { $('hot').dataset.k = hk; $('hot').innerHTML = G.inv.slice(0, HOT).map((q, i) => `<button class="slot${i === G.sel ? ' on' : ''}${q && q.id === curWeapon().id ? ' wpn' : ''}" data-h="${i}" aria-label="Slot ${i + 1}${q ? ': ' + iname(q.id) + ' ' + q.n : ' empty'}"><em>${i + 1}</em>${q ? `<img src="${itemIcon(q.id)}" alt=""><span>${q.n > 1 ? q.n : ''}</span>` : ''}</button>`).join('');
    $('hot').querySelectorAll('button').forEach(b => b.onclick = () => { const i = +b.dataset.h; if (G.sel === i) useItem(i); else selSlot(i); hudUpdate(); }); }
  // weapon
  const W = curWeapon(), wk = W.id + (W.ammo ? ammoLeft(W) : '');
  if ($('wpn').dataset.k !== wk) { $('wpn').dataset.k = wk; $('wpn').innerHTML = `${img(icon24(W.id) || PIU['w_' + W.id], '')}<span>${W.n}${W.ammo ? ` · ${ammoLeft(W)}` : ''}</span>`; $('wpn').classList.toggle('empty', W.ammo ? ammoLeft(W) < 1 : false); }
  // ability
  const q = $('qbtn'); q.hidden = !G.equip;
  if (G.equip) { const qk = G.equip + Math.ceil(G.acd); if (q.dataset.k !== qk) { q.dataset.k = qk; q.innerHTML = `<img src="${PIU[G.equip]}" alt="">${G.acd > 0 ? `<span>${Math.ceil(G.acd)}</span>` : ''}`; q.setAttribute('aria-label', `Ability: ${ABILS.find(a => a.id === G.equip).name} (Q)`); q.classList.toggle('cool', G.acd > 0); } }
  // builder bar
  xHud();
  const bb = $('bbar'); bb.hidden = !G.build;
  if (G.build) {
    const list = availBuilds().concat([DEMOLISH]);
    const k = G.build.id + '|' + list.map(b => b.id + has(b.cost)).join() + '|' + ['wood', 'stone', 'fiber', 'scrap'].map(r => G.res[r]).join();
    if (bb.dataset.k !== k) { bb.dataset.k = k;
      bb.innerHTML = list.map((b, i) => `<button class="bb${b === G.build || b.id === G.build.id ? ' on' : ''}${has(b.cost) ? '' : ' no'}" data-bb="${b.id}" title="${b.name}: ${b.d}"><em>${b.id === 'demolish' ? 0 : i + 1}</em><img src="${b.id === 'demolish' ? PIU.flare : buildIcon(b)}" alt=""><b>${b.name}</b><small>${Object.entries(b.cost).map(([r, n]) => `<i>${n}${img(IC[r], RNAME[r])}</i>`).join('') || 'refunds half'}</small></button>`).join('') + '<button class="bb done" data-bb="done"><b>Done</b><small>Esc</small></button>';
      bb.querySelectorAll('button').forEach(x => x.onclick = () => { if (x.dataset.bb === 'done') stopBuild(); else enterBuild(x.dataset.bb); hudUpdate(); }); }
  }
}
const buildIcon = b => b.id === 'metal' ? url(wIcon('metal2') || STONEW[2]) : b.id === 'stone' ? url(wIcon('swall2') || STONEW[2]) : b.id === 'gate' ? url(GATEB[2]) : b.id === 'bonfire' && wIcon('bonfire') ? url(wIcon('bonfire')) : url(wIcon(b.spr) || S[b.spr] || VPOST[2]);
const TOOLIMG = {}; for (const t of TOOLS) TOOLIMG[t.id] = PIU[t.spr] || url(S[t.spr]);
const beds = () => G.builds.filter(b => b.kind === 'tent').length + hutBeds() + harborBeds();
function togglePause(force) { if (!$('menu').hidden || !$('talk').hidden || G.visit || G.x?.dead) return; paused = force ?? !paused; $('paused').hidden = !paused; if (paused) autosave(); }
$('pause').onclick = () => running && togglePause();
$('resume').onclick = () => togglePause(false);
$('restart').onclick = () => { const b = $('restart'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Erase save? Tap again'; return; } delete b.dataset.sure; b.textContent = 'Start over'; togglePause(false); start(); autosave(); };
$('mute').onclick = () => { muted = !muted; $('mute').querySelector('img').src = muted ? 'img/ic_mute_32.png' : 'img/ic_sound_32.png'; if (window.Music) Music.volume = muted ? 0 : SET.music; };
const musLabel = () => { $('mus').textContent = `Music: ${window.Music?.enabled ? 'on' : 'off'}`; };
$('mus').onclick = () => { if (window.Music) { Music.enabled = !Music.enabled; musLabel(); } };
musLabel();
function start(day, carry) { newGame(day || 1, carry); running = true; paused = false; ['title', 'dead', 'paused', 'menu', 'talk'].forEach(i => $(i).hidden = true); sfx(440, .1, 'square', .04, 220); }
$('play').onclick = () => { if (pendingSave) applySave(pendingSave); else start(); pendingSave = null; autosave(); };
$('again').onclick = () => { start(); autosave(); };
$('fresh').onclick = () => { const b = $('fresh'); if (b.dataset.sure) { delete b.dataset.sure; b.textContent = 'New game'; pendingSave = null; start(); autosave(); } else { b.dataset.sure = 1; b.textContent = 'Erase save? Tap again'; } };
$('tlogout').onclick = async () => { await window.Account?.logout(); $('title').hidden = true; window.Account ? Account.show(showTitle) : showTitle(null); };
$('plogout').onclick = async () => { autosave(); running = false; paused = false; $('paused').hidden = true; await Account.logout(); newGame(1); Account.show(showTitle); };
$('best').textContent = best ? `Best: survived ${best} night${best === 1 ? '' : 's'}` : '';

const has = cost => Object.entries(cost).every(([k, n]) => (G.res[k] || 0) >= n);
const pay = cost => { for (const [k, n] of Object.entries(cost)) G.res[k] -= n; };
const gain = (obj, at) => { const parts = []; for (let [k, n] of Object.entries(obj)) { if (k === 'coins' && G.relics.lucky) n = Math.round(n * 1.5); G.res[k] = (G.res[k] || 0) + n; parts.push(`+${n} ${iname(k)}`); } return parts.join(', '); };
const costHTML = cost => `<span class="cost">${Object.entries(cost).map(([k, n]) => `<span class="${(G.res[k] || 0) >= n ? '' : 'no'}">${img(IC[k], RNAME[k])}${n}</span>`).join('')}</span>`;

// ---- crafting / community menu ----
let tab = 'tools', invPick = null;
const SHOPUP = [
  ['dmg', 'Sharpening kit', '+1 spear damage', () => G.shopDmg++],
  ['wall', 'Thicker stakes', 'All walls +25 strength', () => { G.wallBonus += 25; G.walls.forEach(s => { s.max += 25; s.hp += 25; }); }],
  ['heart', 'Coconut stew', '+1 max heart and full heal', () => { G.p.max++; G.p.hp = G.p.max; }],
];
function openMenu(t) { if (G.visit) return; if (t) tab = t; invPick = null; if (G.build) stopBuild(); paused = true; $('menu').hidden = false; renderMenu(); }
function closeMenu() { $('menu').hidden = true; paused = false; }
$('menuclose').onclick = closeMenu;
function renderMenu() {
  const atHut = Math.hypot(G.p.x - HUTDOOR.x, G.p.y - HUTDOOR.y) < 14 && G.p.layer === 0;
  const tabs = [['bag', 'Bag'], ['tools', 'Tools'], ['weapons', 'Weapons'], ['armour', 'Armour'], ['items', 'Items'], ['build', 'Build'], ['treasure', 'Treasures'], ['camp', 'Community'], ['goals', 'Goals']].concat(atHut ? [['shop', 'Hut shop']] : []);
  if (!tabs.some(t => t[0] === tab)) tab = 'tools';
  $('menu').classList.remove('panel1');
  const TI = { bag: 'bag', tools: 'pick', weapons: 'machete', armour: 'bag', items: 'bandage', build: 'hammer', treasure: 'shovel', camp: 'crew', goals: 'lantern', shop: 'coins' };
  $('tabs').innerHTML = tabs.map(([k, n]) => `<button class="btn" role="tab" aria-selected="${k === tab}" data-t="${k}"><img src="img/ic_${TI[k]}_32.png" alt=""><span>${n}</span></button>`).join('');
  $('menuh').textContent = tabs.find(t => t[0] === tab)[1];
  $('menures').innerHTML = RES.filter(k => k === 'coins' || G.res[k] > 0).map(k => `<span title="${RNAME[k]}">${img(IC[k], RNAME[k])}${fmtN(G.res[k])}</span>`).join('');
  $('tabs').querySelectorAll('button').forEach(b => b.onclick = () => { tab = b.dataset.t; renderMenu(); });
  const row = (sprk, name, d, extra, btn) => `<div class="rec"><div class="pic"><img src="${sprk.startsWith('data:') ? sprk : PIU[sprk] || url(wIcon(sprk) || S[sprk] || VPOST[2])}" alt=""></div><div><b>${name}</b><small>${d}</small>${extra || ''}</div>${btn}</div>`;
  let h = '';
  if (tab === 'tools') h = TOOLS.map(t => { const own = G.tools[t.id], locked = (t.req && !G.tools[t.req]) || (t.bp && !G.bps[t.bp]);
    return row(t.spr, t.name, t.d, costHTML(t.cost), own ? '<button class="btn" disabled>Owned</button>' : `<button class="btn" data-c="${t.id}" ${has(t.cost) && !locked ? '' : 'disabled'}>${locked ? (t.bp ? 'Need blueprint' : 'Locked') : 'Craft'}</button>`); }).join('');
  if (tab === 'bag') {
    const q = invPick != null ? G.inv[invPick] : null;
    h = `<p>Tap an item, then tap another slot to move it. The first five, in gold, are your hotbar (keys 1-5, E or tap again to use). Stacks hold up to 200.</p><div class="inv">${G.inv.map((q2, i) => `<button class="slot${i < HOT ? ' hb' : ''}${i === invPick ? ' on' : ''}" data-slot="${i}" aria-label="Slot ${i + 1}${q2 ? ': ' + iname(q2.id) + ' ' + q2.n : ' empty'}">${q2 ? `<img src="${itemIcon(q2.id)}" alt=""><span>${q2.n > 1 ? q2.n : ''}</span>` : ''}</button>`).join('')}</div>`
      + (q ? `<div class="rec"><div class="pic"><img src="${itemIcon(q.id)}" alt=""></div><div><b>${iname(q.id)} × ${q.n}</b><small>${ITEMDEF[q.id]?.d || TOOLS.find(t => t.id === q.id)?.d || ''}</small></div><div class="row"><button class="btn" data-use="1">Use</button>${q.n > 1 ? '<button class="btn" data-split="1">Split</button>' : ''}<button class="btn" data-drop="1">Drop</button></div></div>` : `<p>Coins: <b>${G.coins}</b> · ${G.inv.filter(Boolean).length}/${INV} slots used</p>`);
  }
  if (tab === 'weapons') {
    const W = curWeapon();
    h = `<p>Holding: <b>${W.n}</b> (${W.type}). Pick a weapon in your hotbar to switch. Point with the mouse (or the right stick) to aim, and right-click (or RT) to attack that way. With keys or touch, ranged weapons aim at the closest zombie.</p>`
      + ['Melee', 'Ranged', 'Thrown', 'Magic'].map(type => `<p><b>${type}</b></p>` + WEAPONS.filter(w => w.type === type).map(w => {
        const stats = `<small>Damage ${w.dmg}${w.aoe ? ' (area)' : ''}${w.pierce ? ', pierces ' + w.pierce : ''}${w.chain ? ', jumps ' + w.chain : ''} · ${w.cd <= .3 ? 'very fast' : w.cd <= .45 ? 'fast' : w.cd <= .7 ? 'medium' : 'slow'} · ${w.range > 40 ? 'range ' + w.range : 'close'}${w.ammo && w.ammo !== w.id ? ' · ammo: ' + (w.ammo === 'stone' ? 'stone' : iname(w.ammo).toLowerCase()) : ''}</small>`;
        if (w.base) return row('w_spear', w.n, w.d, stats, '<button class="btn" disabled>Always have</button>');
        if (w.stackable) { const a = AMMO.find(x => x.id === w.id); return row('w_' + w.id, `${w.n} (${invCount(w.id)})`, w.d, stats + costHTML(a.cost), `<button class="btn" data-am="${a.id}" ${has(a.cost) ? '' : 'disabled'}>Make ${a.make}</button>`); }
        if (w.rare) return row(invCount(w.id) ? 'w_' + w.id : 'data:', invCount(w.id) ? w.n : '??? (rare)', invCount(w.id) ? w.d : 'Found only in golden chests and secret loot', invCount(w.id) ? stats : '', invCount(w.id) ? '<button class="btn" disabled>Owned</button>' : '');
        const own = invCount(w.id), locked = w.req && !invCount(w.req) && !own;
        return row('w_' + w.id, w.n, w.d, stats + costHTML(w.cost), own ? '<button class="btn" disabled>Owned</button>' : `<button class="btn" data-w="${w.id}" ${has(w.cost) && !locked ? '' : 'disabled'}>${locked ? 'Needs bow' : 'Craft'}</button>`);
      }).join('')).join('')
      + `<p><b>Ammo</b></p>` + AMMO.filter(a => a.id === 'arrow' || a.id === 'shot').map(a => { const locked = a.req && !invCount(a.req); return row(a.ic, `${a.n} (${invCount(a.id)})`, a.d, costHTML(a.cost), `<button class="btn" data-am="${a.id}" ${has(a.cost) && !locked ? '' : 'disabled'}>${locked ? 'Need pistol' : 'Make ' + a.make}</button>`); }).join('');
  }
  if (tab === 'armour') h = armHTML(row);
  if (tab === 'treasure') {
    h = `<p><b>Relics ${Object.keys(G.relics).length}/${RELICS.length}.</b> Hidden in golden chests, sparkles on the ground, floating barrels and caves.</p>` + RELICS.map(r => G.relics[r.id] ? row(r.id, r.name, r.d, '', '') : row('data:', '???', 'Not found yet', '', '')).join('')
      + lootTable() + `<p><b>Abilities</b> (Q or ★ to use)</p>` + (ABILS.filter(a => G.abil[a.id]).map(a => row(a.id, a.name, `${a.d}. Recharge ${a.cd}s`, '', G.equip === a.id ? '<button class="btn" disabled>Equipped</button>' : `<button class="btn" data-eq="${a.id}">Equip</button>`)).join('') || '<p>None yet. Look for scrolls.</p>')
      + `<p><b>Blueprints</b></p>` + (BPS.filter(b => G.bps[b.id]).map(b => row(ITEMDEF['bp_' + b.id].ic, b.name, b.d, '', '')).join('') || '<p>None yet.</p>');
  }
  if (tab === 'items') h = ITEMS.map(t => row(t.spr, t.name, t.d, costHTML(t.cost), `<button class="btn" data-i="${t.id}" ${has(t.cost) ? '' : 'disabled'}>${t.id === 'stew' ? 'Cook & eat' : 'Craft'}</button>`)).join('')
    + row('i_band', `Use a bandage (${G.res.bandage})`, 'Heal 2 hearts now. Key: H', '', `<button class="btn" data-u="1" ${G.res.bandage > 0 && G.p.hp < G.p.max ? '' : 'disabled'}>Use</button>`)
    + row('i_food', `Eat food (${G.res.food})`, 'Heal 1 heart. Key: F', '', `<button class="btn" data-e="1" ${G.res.food > 0 && G.p.hp < G.p.max ? '' : 'disabled'}>Eat</button>`) + fcraftHTML(row);
  if (tab === 'build') h = fenceRow(row) + `<p>Builder mode hides you and gives you a cursor: move it with WASD, the mouse or by dragging, and place with Space, a click or A. Build right up against anything. Keys 1-9 switch pieces, 0 demolishes, B or Esc to exit. ${G.p.layer ? 'Underground you can only place torches.' : ''}</p>` + BUILDS.map(b => { const lock = b.bp && !G.bps[b.id]; return row(buildIcon(b), b.name, lock ? 'Find its blueprint as secret loot' : b.d, costHTML(b.cost), `<button class="btn" data-b="${b.id}" ${!lock && (!G.p.layer || b.cave) ? '' : 'disabled'}>${lock ? 'Locked' : 'Build'}</button>`); }).join('');
  if (tab === 'camp') {
    const fed = G.members.length;
    h = `<p>${G.members.length} of ${beds()} tent beds used. Each member eats 1 food every morning (you have ${G.res.food}). Build tents to take in more survivors.</p>`
      + ppHTML(row)
      + (G.x.dog ? row(PIU.dog, esc(dogName()), 'Your dog: barks at zombies in the dark, bites the close ones and digs up finds in the daytime', `<small>Pets ${G.x.dog.pets || 0} · finds ${G.x.dog.dug || 0}</small>`, '<button class="btn" data-dogname="1">Rename</button>') : '');
  }
  if (tab === 'goals') h = goalsHTML();
  if (tab === 'shop') h = `<p>Coins: <b>${G.res.coins}</b></p>` + hutUpHTML() + SHOPUP.map(([k, n, d]) => row('coin', n, d, `<span class="cost"><span class="${G.res.coins >= G.prices[k] ? '' : 'no'}">${img(IC.coins)}${G.prices[k]}</span></span>`, `<button class="btn" data-s="${k}" ${G.res.coins >= G.prices[k] ? '' : 'disabled'}>Buy</button>`)).join('');
  $('menubody').innerHTML = `<div class="recipes">${h}</div>`; $('menubody').querySelector('[data-fence]')?.addEventListener('click', fenceUp);
  const B = $('menubody'); ppBind(B); fcraftBind(B); armBind(B);
  B.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const t = TOOLS.find(x => x.id === b.dataset.c); if (!has(t.cost)) return; pay(t.cost); G.tools[t.id] = 1; sfx(660, .15, 'square', .05, 300); toast(`Crafted: ${t.name}`); renderMenu(); });
  B.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const t = ITEMS.find(x => x.id === b.dataset.i); if (!has(t.cost)) return; pay(t.cost);
    if (t.id === 'stew') { G.p.hp = G.p.max; toast('Warm stew. Fully healed!'); } else { G.res.bandage++; toast('Crafted a bandage'); } sfx(660, .15, 'triangle', .05, 300); renderMenu(); });
  B.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { useBandage(); renderMenu(); });
  B.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { eat(); renderMenu(); });
  B.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { closeMenu(); enterBuild(b.dataset.b); hudUpdate(); });
  B.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { const w = WBY[b.dataset.w]; if (!has(w.cost)) return; pay(w.cost); give(w.id, 1); G.weapon = w.id; sfx(660, .15, 'square', .05, 300); toast(`Crafted: ${w.n}. Now holding it`); renderMenu(); });
  B.querySelectorAll('[data-am]').forEach(b => b.onclick = () => { const a = AMMO.find(x => x.id === b.dataset.am); if (!has(a.cost)) return; pay(a.cost); give(a.id, a.make); if (WBY[a.id]) G.weapon = a.id; sfx(600, .1, 'square', .04, 200); renderMenu(); });
  B.querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { G.equip = b.dataset.eq; renderMenu(); });
  B.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => { const i = +b.dataset.slot;
    if (invPick == null) { if (G.inv[i]) invPick = i; }
    else if (invPick === i) invPick = null;
    else { const a = G.inv[invPick], c = G.inv[i];
      if (c && c.id === a.id && c.n < STACK(c.id)) { const m = Math.min(a.n, STACK(c.id) - c.n); c.n += m; a.n -= m; if (!a.n) G.inv[invPick] = null; }
      else { G.inv[i] = a; G.inv[invPick] = c; }
      invPick = null; sfx(400, .05, 'square', .03); }
    renderMenu(); });
  B.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { const q = G.inv[invPick]; if (['wood', 'stone', 'raft', 'sail'].includes(q.id)) { closeMenu(); useItem(invPick); invPick = null; return; } useItem(invPick); if (!G.inv[invPick]) invPick = null; if (!$('menu').hidden) renderMenu(); });
  B.querySelectorAll('[data-split]').forEach(b => b.onclick = () => { const q = G.inv[invPick], e = G.inv.indexOf(null); if (e < 0) return toast('No empty slot'); const h2 = Math.floor(q.n / 2); q.n -= h2; G.inv[e] = { id: q.id, n: h2 }; renderMenu(); });
  B.querySelectorAll('[data-drop]').forEach(b => b.onclick = () => { const q = G.inv[invPick]; G.inv[invPick] = null; dropBag([q]); invPick = null; toast(`Dropped ${q.n} ${iname(q.id)}`); renderMenu(); });
  B.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { const m = G.members[+b.dataset.x]; G.members.splice(+b.dataset.x, 1); toast(`${m.name} leaves camp`); renderMenu(); });
  B.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const u = SHOPUP.find(x => x[0] === b.dataset.s); if (G.res.coins < G.prices[u[0]]) return; G.res.coins -= G.prices[u[0]]; G.prices[u[0]] = Math.round(G.prices[u[0]] * 1.6); u[3](); sfx(660, .15, 'square', .05, 300); renderMenu(); });
  bindMenuX(B);
  hudUpdate();
}
function eat() { if (G.res.food <= 0) { const m = RECIPES.map(r => r[0]).find(k => invCount(k)); if (m) return eatThing(m); return toast('No food. Harvest carrots, pick berries or fish.'); } eatThing('food'); }
function useBandage() { if (G.res.bandage <= 0) return toast('No bandages. Craft them from fiber.'); if (G.p.hp >= G.p.max) return toast('You are not hurt'); G.res.bandage--; G.p.hp = Math.min(G.p.max, G.p.hp + 2); sfx(600, .15, 'triangle', .05, 200); }

// ---- talking to people ----
let talking = null;
function talk(npc) {
  if (npc.kind === 'friend') return friendTalk(npc); if (npc.kind === 'thanks') return say(npc.name, 'Someone you helped', '"They told me everything. I told them to stop, twice."', [['Take care of each other', null]], npc.spr);
  talking = npc; paused = true; $('talk').hidden = false;
  facePic(npc.spr);
  $('tname').textContent = npc.name;
  const opts = [];
  const close = () => { $('talk').hidden = true; paused = false; talking = null; };
  const leave = (msg) => { G.npcs.splice(G.npcs.indexOf(npc), 1); close(); if (msg) toast(msg); };
  if (npc.kind === 'recruit') {
    $('trole').textContent = ROLES[npc.role].d; $('ttext').textContent = '"' + npc.line + '"';
    const free = beds() - G.members.length;
    opts.push([free > 0 ? 'Welcome to the camp' : 'Join us (you need a free tent first)', free > 0, () => {
      G.members.push({ name: npc.name, role: npc.role, x: npc.x, y: npc.y, hp: 4, max: 4, cd: 0, face: 1, cid: npc.cid, infected: npc.infected, tx: FIRE.x, ty: FIRE.y, wt: 0 });
      if (npc.cid) pOf(npc.cid).in = 1; leave(`${npc.name} joins your community!`); jingle(); }]);
    opts.push(['Not now', true, close]);
    opts.push(['Sorry, we can\'t take anyone', true, () => leave(`${npc.name} walks off into the trees`)]);
  } else if (npc.kind === 'trader') {
    $('trole').textContent = 'Wandering trader'; $('ttext').textContent = '"Fair trades for a fair captain. What do you need?"';
    for (const [give, get] of npc.offers) {
      const g = Object.entries(give).map(([k, n]) => `${n} ${RNAME[k]}`).join(' + '), r = Object.entries(get).map(([k, n]) => `${n} ${RNAME[k]}`).join(' + ');
      opts.push([`Give ${g} → get ${r}`, has(give), () => { pay(give); gain(get); sfx(660, .12, 'square', .05, 200); talk(npc); toast(`Traded for ${r}`); }]);
    }
    traderRare(npc, opts);
    opts.push(['Goodbye', true, close]);
  } else if (npc.kind === 'hurt') {
    $('trole').textContent = 'Injured stranger'; $('ttext').textContent = '"Please... I cut my leg on the reef. Do you have a bandage? I know where something is buried."';
    opts.push(['Give a bandage', G.res.bandage > 0, () => {
      G.res.bandage--; const q = randomLand(-1, 250); if (q) G.treasures.push({ x: q[0], y: q[1] });
      leave(`${npc.name} marks a red X on your map. Dig there with a shovel!`); jingle(); }]);
    opts.push(['Give 2 food', G.res.food >= 2, () => { G.res.food -= 2; G.res.coins += 6; leave(`${npc.name} thanks you and gives you 6 coins`); }]);
    opts.push(['I can\'t help right now', true, close]);
  } else if (npc.kind === 'hermit') {
    $('trole').textContent = 'Hermit of the mangroves'; $('ttext').textContent = '"Secrets wash up on these shores, captain. I keep them. For a price."';
    const sc = freeScrolls(), bp = freeBps();
    if (sc.length) { const a = sc[0]; opts.push([`Buy the ${a.name} scroll (40 coins)`, G.res.coins >= 40, () => { G.res.coins -= 40; give('sc_' + a.id, 1); jingle(); talk(npc); toast(`Got the ${a.name} scroll. Use it from your hotbar or bag`); }]); }
    if (bp.length) { const b = bp[0]; opts.push([`Buy the ${b.name} blueprint (50 coins)`, G.res.coins >= 50, () => { G.res.coins -= 50; give('bp_' + b.id, 1); jingle(); talk(npc); toast(`Got the ${b.name} blueprint`); }]); }
    choirTalk(npc, opts);
    opts.push(['Buy a map piece (15 coins)', G.res.coins >= 15, () => { G.res.coins -= 15; give('mapfrag', 1); talk(npc); toast('Got a map piece. Use it to mark treasure'); }]);
    opts.push(['Goodbye', true, close]);
  } else if (npc.kind === 'quest') {
    questTalk(npc, opts, close, leave);
  }
  $('topts').innerHTML = opts.map(([t, ok], i) => `<button class="btn" data-o="${i}" ${ok ? '' : 'disabled'}>${t}</button>`).join('');
  $('topts').querySelectorAll('button').forEach(b => b.onclick = () => opts[+b.dataset.o][2]());
  $('topts').querySelector('button:not([disabled])')?.focus();
}

// ================= world rules =================
const inR = (s, x, y) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h;
function wallAt(x, y, forPeople, layer) {
  if (layer === 1) return null;
  let hit = null;
  wallGrid.query(x, y, x, y, s => { if (!hit && s.hp > 0 && !(forPeople && (s.gate || s.kind === 'gate')) && inR(s, x, y)) hit = s; });
  return hit;
}
function solidNode(x, y) {
  let hit = null;
  nodeGrid.query(x - 8, y - 16, x + 8, y + 8, n => { const b = NODE[n.k].block; if (!hit && b && n.hp > 0 && Math.abs(n.x - x) < b[0] && Math.abs(n.y + b[2] - y) < b[1]) hit = n; });
  return hit;
}
const dockAt = (x, y) => DOCK && x >= DOCK.x0 && x < DOCK.x1 && y >= DOCK.y0 && y < DOCK.y1 || wkDeck(x, y);
function blockedSurface(x, y, who) {
  if (who.boat) return boatBlocked(x, y);
  if (x < 3 || y < 8 || x > WW - 3 || y > WH - 3) return true;
  if (WKS.length && wkStop(x, y, who)) return true;
  if (tAt(x, y) < 3 && !dockAt(x, y) && !iced()) return true;
  if (x > O.x + 5 && x < O.x + 38 && y > O.y + 84 && y < O.y + 105) return true;
  if (x > O.x + 39 && x < O.x + 58 && y > O.y + 84 && y < O.y + 105) return true;
  if (Math.hypot(x - FIRE.x, (y - FIRE.y) * 1.4) < 5) return true;
  if (x > ARC.x - 7 && x < ARC.x + 7 && y > ARC.y - 6 && y < ARC.y + 1) return true;
  if (x > CAS.x - 7 && x < CAS.x + 7 && y > CAS.y - 6 && y < CAS.y + 1) return true;
  if (xBlock(x, y)) return true;
  if (wallAt(x, y, true, 0) && !wallAt(who.x, who.y, true, 0)) return true;
  if (solidNode(x, y)) return true;
  let tw = false; buildGrid.query(x, y, x, y, b => { if (b.kind === 'tower' && b.layer === 0 && inR(b, x, y)) tw = true; }); if (tw) return true;
  return false;
}
function blockedCave(x, y) { return cSolidPx(x, y) || cSolidPx(x - 3, y) || cSolidPx(x + 3, y) || cSolidPx(x, y - 3); }
const blocked = (x, y, who) => who.layer === 1 ? blockedCave(x, y) : blockedSurface(x, y, who);
const ZT = { walker: { hp: 2, spd: 10, dmg: 1, coin: 1 }, drowned: { hp: 2, spd: 15, dmg: 1, coin: 2 }, bloater: { hp: 6, spd: 7, dmg: 2, coin: 4 } };
function addZombie(type, x, y, wander, layer, night) {
  const t = ZT[type];
  const z = { type, x, y, hp: Math.round(zGrow(t.hp) * (1 + .18 * (layer ? 0 : tierAt(x, y)))), spd: t.spd * (0.9 + rand() * .25), dmg: t.dmg, coin: t.coin, cd: 0, kx: 0, ky: 0, flash: 0, face: 1, wob: rand() * 6, wander, wa: rand() * 6.28, wt: 0, layer, night, trapT: 0 };
  zInit(z); G.zs.push(z); return z;
}
function spawnNight() {
  const r = rand(); let type = 'walker';
  if (G.day >= 2 && r < .35) type = 'drowned';
  if (G.day >= 3 && r > .85) type = 'bloater';
  type = dangerType(nightType(type)); if (type === 'burrower') return spawnBurrower();
  if (G.x.night === 'siege') return spawnSiege(type);
  const p = G.p, cx = p.layer === 0 ? p.x : FIRE.x, cy = p.layer === 0 ? p.y : FIRE.y;
  for (let i = 0; i < 80; i++) {
    const a = rand() * 6.28, d = (G.x.night === 'fog' ? 80 : 120) + rand() * 120, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    if (x > 4 && y > 4 && x < WW - 4 && y < WH - 4 && tAt(x, y) <= 1) return addZombie(type, x, y, false, 0, true);
  }
  const a = rand() * 6.28; addZombie(type, Math.max(4, Math.min(WW - 4, cx + Math.cos(a) * 150)), Math.max(10, Math.min(WH - 4, cy + Math.sin(a) * 150)), false, 0, true);
}
function burst(x, y, col, n = 6, sp = 30) { for (let i = 0; i < n; i++) { const a = rand() * 6.28, v = sp * (.4 + rand() * .6); G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, life: .5 + rand() * .3, col, layer: G.p.layer }); } }
function nearest(list, x, y, r, f, ok) { let b = null, bd = r; for (const o of list) { if (ok && !ok(o)) continue; const [ox, oy] = f(o); if (Math.abs(ox - x) > r || Math.abs(oy - y) > r) continue; const d = Math.hypot(ox - x, (oy - y) * 1.2); if (d < bd) { bd = d; b = o; } } return b; }
const wallMid = s => [s.x + s.w / 2, s.y + s.h / 2];
const pdmg = () => 1 + (G.tools.spear2 ? 1 : 0) + (G.tools.spear3 ? 1 : 0) + G.shopDmg + G.bonusDmg + (G.x?.buffs?.spicy > 0 ? 1 : 0);

// --- builder mode ---
const DEMOLISH = { id: 'demolish', name: 'Demolish', d: 'Remove something you built and get half the materials back', cost: {}, w: 8, h: 8 };
let buildSel = 'stake';
const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const availBuilds = () => BUILDS.filter(b => (!b.bp || G.bps[b.id]) && (G.p.layer === 0 || b.cave));
function enterBuild(id) { if (G.home) { if (!cancelPlace()) openFurn(); return; }
  const p = G.p; if (G.visit) return; if (coopGuest()) return toast('Only the host can build on their island');
  if (p.boat) return toast('Go ashore to build');
  const list = availBuilds();
  const b = id === 'demolish' ? DEMOLISH : list.find(x => x.id === id) || list[0];
  if (!b) return;
  if (!G.build) { G.cur = { x: p.x + p.fx * 18, y: p.y + p.fy * 18 - 4 }; G.bcam = { x: p.x, y: p.y }; toast(document.body.classList.contains('touch') ? 'Builder mode: drag to aim, A to place' : 'Builder mode: aim with mouse or WASD, click or Space to place'); }
  G.build = b; buildSel = b.id; G.lastSpot = ''; $('bbar').dataset.k = '';
}
function stopBuild() { if (!G) return; G.build = null; mouse.down = false; }
function placeSpot() {
  const b = G.build, c = G.cur, sn = b.w === 8 ? 8 : 4;
  return { x: Math.floor((c.x - b.w / 2 + sn / 2) / sn) * sn, y: Math.floor((c.y - b.h / 2 + sn / 2) / sn) * sn, w: b.w, h: b.h };
}
function spotOK(r) {
  const L = G.p.layer, b = G.build;
  if (L === 1) return !!b.cave && !cSolidPx(r.x + 1, r.y + 1) && !cSolidPx(r.x + r.w - 2, r.y + r.h - 2) && !G.builds.some(o => o.layer === 1 && over(r, o));
  for (const [cx, cy] of [[r.x, r.y], [r.x + r.w - 1, r.y], [r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]]) if (tAt(cx, cy) < 3 || dockAt(cx, cy)) return false;
  if (over(r, { x: ARC.x - 7, y: ARC.y - 7, w: 14, h: 8 }) || over(r, { x: CAS.x - 7, y: CAS.y - 7, w: 14, h: 8 }) || over(r, { x: O.x + 6, y: O.y + 85, w: 52, h: 20 }) || over(r, { x: FIRE.x - 5, y: FIRE.y - 4, w: 10, h: 8 })) return false;
  let bad = false;
  wallGrid.query(r.x, r.y, r.x + r.w - 1, r.y + r.h - 1, s => { if (over(r, s)) bad = true; });
  buildGrid.query(r.x, r.y, r.x + r.w - 1, r.y + r.h - 1, s => { if (s.layer === 0 && over(r, s)) bad = true; });
  nodeGrid.query(r.x - 8, r.y - 16, r.x + r.w + 8, r.y + r.h + 8, n => { if (n.hp > 0 && (n.k === 'tree' ? over(r, { x: n.x - 3, y: n.y + 8, w: 6, h: 5 }) : n.k === 'rock' && over(r, { x: n.x - 5, y: n.y - 2, w: 10, h: 5 }))) bad = true; });
  if (!bad && b.id !== 'plot') for (const c of G.cells) if (over(r, { x: c.x, y: c.y, w: 12, h: 11 })) { bad = true; break; }
  return !bad;
}
function demoTarget() {
  const { x, y } = G.cur; let t = null;
  buildGrid.query(x, y, x, y, b => { if (!t && b.layer === G.p.layer && inR(b, x, y)) t = b; });
  if (!t && G.p.layer === 0) wallGrid.query(x, y, x, y, s => { if (!t && inR(s, x, y)) t = s; });
  return t;
}
function removeThing(t) {
  coopRemoved(t); farmRemoved(t);
  if (G.walls.includes(t)) {
    G.walls.splice(G.walls.indexOf(t), 1); wallGrid.remove(t);
    toast(gain(t.kind === 'metal' ? { scrap: 1 } : t.kind === 'stone' ? { stone: 2 } : t.kind === 'gate' ? { wood: 2 } : { wood: 1 }));
  } else {
    G.builds.splice(G.builds.indexOf(t), 1); buildGrid.remove(t);
    if (t.kind === 'plot') G.cells = G.cells.filter(c => !inR(t, c.x + 1, c.y + 1));
    const B = BUILDS.find(b => b.id === t.kind), back = {}; for (const [k, n] of Object.entries(B.cost)) if (n >= 2) back[k] = Math.floor(n / 2);
    toast(Object.keys(back).length ? gain(back) : 'Removed');
  }
  burst(G.cur.x, G.cur.y, '#c9803f', 8); sfx(160, .1, 'square', .05, -60);
}
function placeBuild(silent) {
  const b = G.build;
  if (b.id === 'demolish') { const t = demoTarget(); if (!t) { if (!silent) { toast('Nothing built here'); sfx(120, .08); } return; } removeThing(t); return; }
  const r = placeSpot();
  if (!has(b.cost)) { if (!silent) { toast('Not enough materials'); sfx(120, .08); } return; }
  if (!spotOK(r)) { if (!silent) { toast('Can\'t build there'); sfx(120, .08); } return; }
  pay(b.cost); const L = G.p.layer; if (!L) stumpClear(r); G.lastSpot = r.x + ',' + r.y;
  if (b.id === 'stake') addWall(r.x, r.y, 8, 8, 'stake', WALLHP.stake + G.wallBonus);
  else if (b.id === 'metal') addWall(r.x, r.y, 8, 8, 'metal', WALLHP.metal + G.wallBonus);
  else if (b.id === 'stone') addWall(r.x, r.y, 8, 8, 'stone', WALLHP.stone + G.wallBonus);
  else if (b.id === 'gate') addWall(r.x, r.y, 8, 8, 'gate', WALLHP.gate + G.wallBonus, 0, { gate: true });
  else if (WALLHP[b.id]) addWall(r.x, r.y, 8, 8, b.id, WALLHP[b.id], 0, b.id.endsWith('gate') ? { gate: true } : {});
  if (WALLHP[b.id]) coopBuilt(b.id, r, true); else coopBuilt(b.id, r, false);
  if (WALLHP[b.id]) {} else {
    const o = { kind: b.id, ...r, layer: L, hp: buildHP(b.id), cd: 0, ht: 0 };
    G.builds.push(o); buildGrid.add(o, r.x, r.y, r.x + r.w - 1, r.y + r.h - 1);
    if (b.id === 'plot') for (const [dx, dy] of [[0, 2], [12, 2], [0, 13], [12, 13]]) G.cells.push({ x: r.x + dx, y: r.y + dy, st: 0, g: 0 });
    if (b.id === 'tent') toast('A new bed! Someone can now join your camp.');
  }
  burst(r.x + r.w / 2, r.y + r.h / 2, '#e8a865', 8); sfx(300, .07); sfx(420, .07, 'square', .04);
}
function updateBuild(dt, mx, my) {
  const p = G.p, c = G.cur;
  if (mouse.on) { c.x = camX + mouse.x; c.y = camY + mouse.y; } else { c.x += mx * 120 * dt; c.y += my * 120 * dt; }
  const lim = 240; c.x = Math.max(p.x - lim, Math.min(p.x + lim, c.x)); c.y = Math.max(p.y - lim, Math.min(p.y + lim, c.y));
  const MAXX = p.layer ? CW * CT : WW, MAXY = p.layer ? CH * CT : WH; c.x = Math.max(4, Math.min(MAXX - 4, c.x)); c.y = Math.max(4, Math.min(MAXY - 4, c.y));
  const bc = G.bcam, mX = Math.min(28, VW / 5), mY = Math.min(28, VH / 5), step = 260 * dt;
  const wantX = c.x < bc.x - VW / 2 + mX ? c.x + VW / 2 - mX : c.x > bc.x + VW / 2 - mX ? c.x - VW / 2 + mX : bc.x;
  const wantY = c.y < bc.y - VH / 2 + mY ? c.y + VH / 2 - mY : c.y > bc.y + VH / 2 - mY ? c.y - VH / 2 + mY : bc.y;
  bc.x += Math.max(-step, Math.min(step, wantX - bc.x)); bc.y += Math.max(-step, Math.min(step, wantY - bc.y));
  if ((keys[' '] || mouse.down) && G.build.id !== 'demolish') { const r = placeSpot(), k = r.x + ',' + r.y; if (k !== G.lastSpot && spotOK(r) && has(G.build.cost)) placeBuild(true); }
}

// --- boats ---
const boatBlocked = (x, y) => x < 4 || y < 8 || x > WW - 4 || y > WH - 4 || tAt(x, y) >= 3 || dockAt(x, y) || wkZone(x, y) > 0;
function waterNear() {
  const p = G.p; for (const d of [8, 12, 16, 20, 26, 32]) for (let a = 0; a < 16; a++) { const x = p.x + Math.cos(a / 16 * 6.283) * d, y = p.y + Math.sin(a / 16 * 6.283) * d; if (tAt(x, y) <= 2 && !boatBlocked(x, y) && !boatBlocked(x, y - 3)) return [x, y]; }
  return null;
}
function launchBoat(k) {
  const p = G.p; if (G.visit) return;
  if (iced()) return toast('The sea is frozen. You can walk across');
  if (p.layer === 1) return toast('No water down here');
  if (p.boat) return toast('You are already sailing');
  if (!k || !invCount(k)) k = invCount('sail') ? 'sail' : 'raft';
  if (!invCount(k)) return toast('Craft a raft first (C, Tools tab)');
  const w = waterNear(); if (!w) return toast('Walk to the shore or the dock to launch your boat');
  stopBuild(); p.boat = k; p.x = w[0]; p.y = w[1]; G.boat = null; p.fish = 0;
  sfx(300, .2, 'triangle', .05, -100); burst(p.x, p.y, '#eef9fb', 8, 20);
  if (!G.boatOn) { G.boatOn = 1; toast('Sailing! Islands are out at sea in every direction. Sail into a beach to land'); }
}
function goAshore(x, y) { const p = G.p; G.boat = { x: p.x, y: p.y, k: p.boat, face: p.face }; p.boat = 0; p.x = x; p.y = y; sfx(200, .1, 'triangle', .05, 100); }

// --- abilities ---
function useAbility() {
  if (G.visit) return; const id = G.equip; if (!id) return toast('No ability yet. Secret scrolls teach you one');
  const A = ABILS.find(x => x.id === id), p = G.p;
  if (G.acd > 0) return toast(`${A.name} is ready in ${Math.ceil(G.acd)}s`);
  if (G.build) stopBuild();
  G.acd = A.cd;
  if (id === 'dash') { p.dash = .32; p.ram = .34; p.ramId = time; p.inv = Math.max(p.inv, .5); sfx(600, .12, 'sawtooth', .04, -400); burst(p.x, p.y - 4, '#ffffff', 8, 20); }
  if (id === 'shock') { for (const z of G.zs) if (z.layer === p.layer) { const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy); if (d < 36) { hurtZombie(z, 2, dx, dy, d); z.kx += dx / (d || 1) * 14; z.ky += dy / (d || 1) * 14; } } G.zs = G.zs.filter(z => z.hp > 0); G.ring = { x: p.x, y: p.y - 4, t: .35, layer: p.layer }; G.shake = .15; sfx(80, .3, 'sawtooth', .07, -40); }
  if (id === 'heal') { p.hp = Math.min(p.max, p.hp + 2); for (const m of G.members) if (Math.hypot(m.x - p.x, m.y - p.y) < 70) m.hp = Math.min(m.max, m.hp + 2); jingle(); burst(p.x, p.y - 8, '#ff8fb1', 12, 25); }
  if (id === 'flare') { G.flare = { x: p.x + p.fx * 30, y: p.y + p.fy * 30, t: 8, layer: p.layer }; sfx(900, .3, 'square', .04, -600); }
}

// --- digging ---
function dig() { if (G.home) return;
  const p = G.p; if (G.visit) return;
  if (!G.tools.shovel) return toast('Craft a shovel first (C)');
  if (p.layer === 1) return toast('Use Space to mine walls down here');
  if (p.boat) return toast('You can\'t dig from a boat');
  if (tAt(p.x, p.y) < 4) return toast('Too wet to dig here');
  if (p.x > CAMP.x0 && p.x < CAMP.x1 && p.y > CAMP.y0 && p.y < CAMP.y1) return toast('Not inside camp');
  const tr = G.treasures.find(t => Math.hypot(t.x - p.x, t.y - p.y) < 14), stp = !tr && !DIGNOW && stumpNear(p.x, p.y, 14); if (stp) return digStump(stp); if (toolDig(p, !!tr)) return;
  if (tr) { G.treasures.splice(G.treasures.indexOf(tr), 1); coopDug(tr); const c = 25 + (rand() * 25 | 0), s = 2 + (rand() * 3 | 0); G.res.coins += c; G.res.scrap += s; burst(p.x, p.y, '#ffd24a', 16, 40); jingle(); return toast(`Buried treasure! +${c} coins, +${s} scrap`); }
  const near = G.holes.find(h => Math.hypot(h.x - p.x, h.y - p.y) < 30);
  if (near) return toast('There is already a hole close by');
  const hx = Math.round(p.x), hy = Math.round(p.y + 4);
  holeHere(hx, hy); coopHole(hx, hy);
  fxAdd('dirt', hx, hy) || burst(hx, hy, '#8a4e2b', 14, 30); sfx(120, .25, 'sawtooth', .05, -40);
  toast('You dug down into a cave!');
  goDown(G.holes[G.holes.length - 1]);
}
function goDown(h) { const p = G.p; p.layer = 1; p.x = h.cx; p.y = h.cy + 6; sfx(200, .2, 'triangle', .05, -120); reveal(); }
function goUp(h) { const p = G.p; p.layer = 0; p.x = h.x; p.y = h.y + 8; sfx(200, .2, 'triangle', .05, 200); }
function reveal() { const tx = Math.floor(G.p.x / CT), ty = Math.floor(G.p.y / CT), r = (G.tools.lantern ? 6 : 4) + (G.relics.owl ? 2 : 0); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 1 && tx + i >= 0 && ty + j >= 0 && tx + i < CW && ty + j < CH) SEEN[(ty + j) * CW + tx + i] = 1; }

// --- context action ---
function context() {
  const p = G.p, night = G.phase !== 'day', L = p.layer;
  if (G.visit) return visitContext();
  if (G.home) return homeContext();
  if (G.build) { if (G.build.id === 'demolish') return { t: demoTarget() ? 'Demolish' : 'Demolish: point at something you built', fn: () => placeBuild() };
    const ok = spotOK(placeSpot()), af = has(G.build.cost); return { t: `${ok && af ? 'Place' : !af ? 'Need materials for' : 'Can\'t place'} ${G.build.name}`, fn: () => placeBuild() }; }
  const W = curWeapon(), wr = W.type === 'Melee' ? 16 : Math.min(W.range, 70);
  if (nearest(G.zs, p.x, p.y, wr, o => [o.x, o.y], o => o.layer === L && (L === 0 || !cSolidPx((o.x + p.x) / 2, (o.y + p.y) / 2 - 3)))) return { t: W.type === 'Melee' ? 'Attack' : W.type === 'Thrown' ? 'Throw' : W.type === 'Magic' ? 'Cast lightning' : 'Shoot', fn: attack };
  if (p.boat) {
    const wb = wkContext(); if (wb) return wb;
    for (const d of [6, 10, 14]) { const x = p.x + p.fx * d, y = p.y + p.fy * d; if (tAt(x, y) >= 3 && !dockAt(x, y) && !blockedSurface(x, y, { x, y })) return { t: 'Go ashore', fn: () => goAshore(x, y) }; }
    if (G.tools.rod) return { t: p.fish > 0 ? 'Fishing…' : 'Fish (deep sea)', fn: () => { if (p.fish <= 0) { p.fish = 1.4 + rand() * 1.4; sfx(500, .08, 'triangle', .04); } } };
    return { t: 'Attack', fn: attack };
  }
  if (L === 1) {
    const wc = wkContext(); if (wc) return wc;
    const tc = templeContext(); if (tc) return tc;
    const bg = nearest(G.bags, p.x, p.y, 11, o => [o.x, o.y], o => o.layer === 1);
    if (bg) return { t: 'Pick up bag', fn: () => pickBag(bg) };
    const ch = nearest(G.cchests, p.x, p.y, 12, c => [c.x + 4, c.y + 8]);
    if (ch) return { t: 'Open chest', fn: () => { G.cchests.splice(G.cchests.indexOf(ch), 1); coopGone(ch.id); fxAdd('gold', ch.x + 4, ch.y + 8) || burst(ch.x + 4, ch.y + 4, '#ffd24a', 10); rollLoot('cave'); } };
    const tx = Math.floor((p.x + p.fx * 7) / CT), ty = Math.floor((p.y - 3 + p.fy * 7) / CT), t = cAt(tx, ty);
    const ld = nearest(G.holes, p.x, p.y, 7, h => [h.cx, h.cy + 4]);
    if (ld && !(t >= 1 && t <= 3 && G.tools.pick && Math.hypot(p.x - ld.cx, p.y - ld.cy - 4) > 4) && time - (p.mined || 0) > .6) return { t: 'Climb up', fn: () => goUp(ld) };
    if (t >= 1 && t <= 3) return G.tools.pick ? { t: t === 2 ? 'Mine ore' : t === 3 ? 'Mine gem' : 'Mine wall', gather: 1, fn: () => { G.p.mined = time; toolJob(p, 'hero_pick-mine', () => { if (cAt(tx, ty) >= 1 && cAt(tx, ty) <= 3) mineTile(tx, ty); }); } } : { t: 'Need a pickaxe to mine', fn: attack };
    if (t === 4) return { t: 'Bedrock: too hard', fn: attack };
    return { t: 'Attack', fn: attack };
  }
  const sc = wkContext() || meetContext() || storyContext() || dayContext() || harborContext() || luckyContext() || postContext() || templeContext(); if (sc) return sc;
  const xc = choirGate(xContext()); if (xc) return xc;
  const cc = choirContext(); if (cc) return cc;
  const npc = nearest(G.npcs, p.x, p.y, 14, o => [o.x, o.y]);
  if (npc) return { t: `Talk to ${npc.name}`, fn: () => talk(npc) };
  if (Math.hypot(p.x - ARC.x, p.y - ARC.y - 5) < 10) return { t: 'Play the arcade', fn: openArcPick };
  if (Math.hypot(p.x - CAS.x, p.y - CAS.y - 5) < 10) return { t: 'Lucky Tide Casino', fn: openCasino };
  const bg = nearest(G.bags, p.x, p.y, 11, o => [o.x, o.y], o => o.layer === 0);
  if (bg) return { t: 'Pick up bag', fn: () => pickBag(bg) };
  const gc = nearest(G.gold, p.x, p.y, 12, o => [o.x + 4, o.y + 4]);
  if (gc) return { t: 'Open golden chest', fn: () => { G.gold.splice(G.gold.indexOf(gc), 1); coopGone(gc.id); burst(gc.x + 4, gc.y + 2, '#ffd24a', 18, 40); rollLoot('gold'); } };
  const sp = nearest(G.spots, p.x, p.y, 11, o => [o.x, o.y]);
  if (sp) return { t: 'Search the sparkle', fn: () => { G.spots.splice(G.spots.indexOf(sp), 1); coopGone(sp.id); burst(sp.x, sp.y, '#fff6c2', 10, 25); rollLoot('spot'); } };
  if (G.boat && Math.hypot(G.boat.x - p.x, G.boat.y - p.y) < 16 && invCount(G.boat.k)) return { t: 'Board boat', fn: () => { p.boat = G.boat.k; p.x = G.boat.x; p.y = G.boat.y; G.boat = null; sfx(300, .15, 'triangle', .05, -100); } };
  if (dockAt(p.x, p.y) && (G.tools.raft || G.tools.sail)) return { t: 'Launch boat', fn: () => launchBoat() };
  const hole = nearest(G.holes, p.x, p.y, 10, h => [h.x, h.y]);
  if (hole) return { t: 'Climb down', fn: () => goDown(hole) };
  const cr = nearest(G.crates, p.x, p.y, 11, o => [o.x + 4, o.y + 8]);
  if (cr) return { t: cr.chest ? 'Open chest' : 'Open crate', fn: () => { G.crates.splice(G.crates.indexOf(cr), 1); coopGone(cr.id);
    const g = cr.chest ? { coins: 8 + (rand() * 8 | 0), wood: 3, scrap: 1 + (rand() * 2 | 0) } : rand() < .15 ? (rand() < .6 ? { arrow: 4, coins: 2 } : { knife: 2, coins: 2 }) : rand() < .5 ? { wood: 2 + (rand() * 2 | 0), coins: 2 + (rand() * 3 | 0) } : { fiber: 2, food: 1, coins: 2 };
    if (rand() < (cr.chest ? .5 : .2)) g[pickOne(['seed_corn', 'seed_corn', 'seed_herb', 'seed_pumpkin'])] = 1 + (rand() < .3 ? 1 : 0);
    toast(gain(g)); fxAdd(cr.chest ? 'gold' : 'crate', cr.x + 4, cr.y + 8) || burst(cr.x + 4, cr.y + 4, cr.chest ? '#ffd24a' : '#e8a865', 10); sfx(520, .12, 'square', .05, 200); } };
  let seg = null; wallGrid.query(p.x - 14, p.y - 14, p.x + 14, p.y + 14, s => { if (s.hp < s.max) { const [mx, my] = wallMid(s), d = Math.hypot(mx - p.x, my - p.y); if (d < 13 && (!seg || d < seg.d)) seg = { s, d }; } });
  if (seg) { const s = seg.s, cost = wallMat(s); return G.res[cost] > 0 ? { t: `Repair (1 ${cost})`, fn: () => { toolStart(p, 'hero_hammer-build'); G.res[cost]--; s.hp = Math.min(s.max, s.hp + wallFix(s)); coopWall(s); const [mx, my] = wallMid(s); burst(mx, my, '#e8a865', 6); sfx(300, .07); sfx(380, .07, 'square', .04); } } : { t: `Need ${cost} to repair`, fn: attack }; }
  const cell = nearest(G.cells, p.x, p.y, 10, o => [o.x + 6, o.y + 6]);
  if (cell) { const cc = cellContext(cell, night); if (cc) return cc; }
  let nd = null; nodeGrid.query(p.x - 14, p.y - 20, p.x + 14, p.y + 10, n => { if (n.hp <= 0) return; const by = n.k === 'tree' ? n.y + 12 : n.y + 2, d = Math.hypot(n.x - p.x, (by - p.y) * 1.2); if (d < 13 && (!nd || d < nd.d)) nd = { n, d }; });
  const hu = huntContext(p, nd ? nd.d : 99); if (hu) return hu;
  if (nd) { const n = nd.n, N = NODE[n.k];
    if (N.need && !G.tools[N.need]) return { t: 'Need a pickaxe', fn: attack };
    return { t: N.label, gather: 1, fn: () => toolJob(p, n.k === 'tree' && G.tools.axe ? 'hero_axe-chop' : n.k === 'rock' && G.tools.pick ? 'hero_pick-mine' : null, () => { if (n.hp <= 0) return; n.shake = .2; n.hp -= (n.k === 'tree' && G.tools.axe) || (n.k === 'rock' && G.relics.miner) ? 3 : 1; sfx(n.k === 'tree' ? 180 : 240, .06); coopNode(n);
      const drawn = fxNode(n); if (!drawn) burst(n.x, n.y + (n.k === 'tree' ? 6 : 0), n.k === 'tree' ? '#8a4e2b' : n.k === 'rock' ? '#9095a8' : '#4fa04a', 4, 20);
      if (n.hp <= 0) { const g = { ...N.give }; if (rand() < perkN('forage') * .35) for (const k in g) { g[k]++; break; } if (n.k === 'rock' && (n.rich || rand() < .25)) g.scrap = n.rich ? 1 + (rand() * 2 | 0) : 1; toast(gain(g)); if (n.k === 'tree' && !drawn) burst(n.x, n.y, '#3d8a43', 10, 35); } }) }; }
  const su = stumpContext(p); if (su) return su;
  if (G.tools.rod) { const wx = p.x + p.fx * 8, wy = p.y + p.fy * 8; if (tAt(wx, wy) <= 2 || (dockAt(p.x, p.y) && tAt(p.x + 7, p.y) <= 1)) return { t: p.fish > 0 ? 'Fishing…' : 'Fish', fn: () => { if (p.fish <= 0) { toolStart(p, 'hero_rod-cast'); fxAdd('plop', ...fxBob(p), { wait: .3 }); p.fish = 1.6 + rand() * 1.6; sfx(500, .08, 'triangle', .04); } } }; }
  if (!night && Math.hypot(p.x - HUTDOOR.x, p.y - HUTDOOR.y) < 9) return { t: 'Hut shop', fn: () => openMenu('shop') };
  if (!night && Math.hypot(p.x - FIRE.x, p.y - FIRE.y) < 13) return { t: 'Rest until dark', fn: () => { G.t = Math.max(G.t, G.dayLen - 4); toast('Night is coming...'); } };
  const bc = beastContext(); if (bc) return bc;
  if (p.ride && !G.zs.some(z => !z.layer && z.hp > 0 && Math.hypot(z.x - p.x, z.y - p.y) < 70)) return { t: `Get off ${p.ride.nm}`, fn: () => getOff() };
  return { t: 'Attack', fn: attack };
}
function openArcade() {
  if (!window.Rally) return toast('The arcade is out of order');
  paused = true; stopBuild(); for (const k in keys) keys[k] = false; stick.on = false; stick.dx = stick.dy = 0; $('stick').style.display = 'none';
  sfx(660, .08, 'square', .04); sfx(990, .12, 'square', .04);
  Rally.open({ muted, onPrize: place => {
    if (place > 3) return 'No prize for 4th. Top 3 win coins.'; const tk = raceTokens(place);
    if (G.arcadeDay === G.day) return tk ? tk.trim() : 'You already won a prize today. Come back tomorrow (island time).';
    const c = [15, 8, 4][place - 1]; G.arcadeDay = G.day; G.res.coins += c; return `Prize: +${c} coins added to your camp purse!${tk}`; },
    onExit: () => { paused = false; last = performance.now(); hudUpdate(); } });
}
const CASINO_RES = ['wood', 'stone', 'fiber', 'scrap', 'food', 'bandage', 'coins'];
function openCasino() {
  if (!window.Casino) return toast('The casino is closed');
  paused = true; stopBuild(); for (const k in keys) keys[k] = false; stick.on = false; stick.dx = stick.dy = 0; $('stick').style.display = 'none';
  sfx(880, .06, 'square', .04); sfx(1175, .1, 'square', .04);
  Casino.open({
    wallet: () => CASINO_RES.map(id => ({ id, name: iname(id).replace(/^./, c => c.toUpperCase()), n: G.res[id], icon: itemIcon(id) })),
    take: (id, n) => { if (G.res[id] < n) return false; G.res[id] -= n; return true; },
    pay: (id, n) => { G.res[id] += n; },
    icon: id => itemIcon(id), sfx: (f, d, t) => !muted && sfx(f, d, t || 'square', .04), ...casinoLimits(),
    onExit: () => { paused = false; last = performance.now(); hudUpdate(); autosave(); } });
}
function pickBag(bg) {
  if (bagAsk(bg)) return;
  const got = []; bg.items = bg.items.map(it => { const left = invAdd(it.id, it.n); if (left < it.n) got.push(`${it.n - left} ${iname(it.id)}`); return { id: it.id, n: left }; }).filter(it => it.n > 0);
  if (!bg.items.length) { G.bags.splice(G.bags.indexOf(bg), 1); bagGone(bg); }
  toast(got.length ? 'Picked up ' + got.join(', ') + (bg.items.length ? ' (bag full)' : '') : 'Your bag is full'); sfx(520, .1, 'square', .04, 150);
}
function mineTile(tx, ty) {
  const i = ty * CW + tx, t = CAVE[i]; G.p.mined = time; sfx(240, .06, 'square', .05);
  if (!fxMine(tx, ty, t, CHP[i] <= 1 || !!G.relics.miner)) burst(tx * CT + 4, ty * CT + 4, t === 2 ? '#ff9a2e' : t === 3 ? '#7fe0f0' : '#8d8a99', 4, 20);
  if (--CHP[i] > 0 && !G.relics.miner) return;
  CAVE[i] = 0; (G.x.mined = G.x.mined || []).push(i); coopMine(i); const g = { stone: 1 }; if (t === 2) g.scrap = 1 + (rand() * 2 | 0); if (t === 3) { g.coins = 6 + (rand() * 6 | 0); if (rand() < .3) g.moon = 1; }
  toast(gain(g)); if (t === 3) jingle(); reveal();
}
function hurtZombie(z, dmg, dx, dy, d, kb = 7) {
  if (z.pz) return smProxyHit(z, dmg, dx, dy, d, kb); if (z.an) return hurtBeast(z, dmg, dx, dy, d, kb);
  if (z.hp <= 0 || z.under > 0) return; if (coopGuest()) { coopHit(z, armHit(z, HITW, dmg, dx, dy), dx, dy); return; } dmg = weaponFx(z, dmg, dx, dy); if (dmg <= 0) { z.kx += dx * 2 / (d || 1); return; } dmg = xHit(z, dmg); dmg = smHit(z, dmg); if (dmg <= 0) return;
  z.hp -= dmg; z.flash = .12; hitFx(z, z.hp <= 0, dx, dy); const k = kb * (z.kbm ?? 1.35) / (d || 1); z.kx += dx * k; z.ky += dy * k; sfx(150, .08, 'square', .06, -60);
  if (z.layer === G.p.layer) burst(z.x, z.y - 6, fxTint(z), 4, 25);
  if (z.hp <= 0) { if (!G.noReward) { G.res.coins += Math.ceil(z.coin * (G.relics.lucky ? 1.5 : 1) * (1 + perkN('greed') * .25)) + (prize('magnet') ? 1 : 0); G.kills++; gainXP(xpOf(z), z.x, z.y - 22); } xKill(z);
    if (G.relics.fang && ++G.fangN % 5 === 0 && G.p.hp < G.p.max) { G.p.hp++; burst(G.p.x, G.p.y - 8, '#e5484d', 5, 15); } if (z.layer === G.p.layer) { if (!FXI.d_goo) burst(z.x, z.y - 5, '#9cc47f', 10, 40); burst(z.x, z.y - 5, '#ffd24a', 3, 25); } }
}

// ================= update =================
function sunrise() {
  const p = G.p;
  G.phase = 'day'; G.t = 0; G.res.coins += 5; if (p.hp < p.max) p.hp++;
  const burnt = G.zs.filter(z => z.night).length; G.zs = G.zs.filter(z => !z.night);
  for (const n of G.nodes) if (n.hp <= 0 && !PERMA[n.k] && rand() < .6) n.hp = n.max; // trees, rocks and stones you clear stay cleared
  if (G.crates.filter(c => !c.chest).length < 220) spawnCrates(40);
  for (const w of wrecks) if (rand() < .4 && !G.crates.some(c => c.chest && c.x === w.x)) G.crates.push({ x: w.x, y: w.y, chest: true });
  spawnWanderers(); if (G.npcs.filter(n => !n.isl).length < 7) spawnNPCs(2 + (rand() * 2 | 0));
  if (G.flot.length < 90) spawnFlot(90 - G.flot.length); if (G.spots.length < 150) spawnSpots(12);
  // community morning
  const msgs = []; crBreakfast(msgs);
  for (const m of G.members.slice()) {
    if (G.res.food > 0) G.res.food--; else { G.members.splice(G.members.indexOf(m), 1); msgs.push(`${m.name} left: no food`); continue; }
    m.hp = Math.min(m.max, m.hp + 1);
    if (m.role === 'scav' && crScavDawn(m, msgs)) { const pick = [{ wood: 3 }, { stone: 3 }, { fiber: 3 }, { scrap: 1 }, { food: 2 }, { coins: 6 }][rand() * 6 | 0]; msgs.push(`${m.name} found ${gain(pick).slice(1)}`); }
  }
  xSunrise(msgs);
  toast(msgs.length ? msgs.join(' · ') : `Sunrise! Day ${G.day}  +5 coins` + (burnt ? ' · the sun burns the rest' : ''));
  jingle();
}
function update(dt) {
  const p = G.p, night = G.phase === 'night';
  if (coopGuest()) { /* the host's game keeps the clock */ } else if (G.phase === 'day') {
    if (!G.visit) G.t += dt; G.dark = Math.max(0, Math.min(1, (G.t - (G.dayLen - 12)) / 12));
    if (Math.abs(G.t - (G.dayLen - 30)) < dt) xDusk();
    growCells(dt);
    if (G.t >= G.dayLen) {
      G.phase = 'night'; G.nightT = 0; G.queue = Math.round((waveSize(G.day)) * (G.relics.ghost ? .75 : 1)); G.waveTotal = G.queue; G.spawnT = 1; xNightStart();
      toast(p.layer ? 'Night falls above. Your camp is on its own!' : `Night ${G.day}: they are coming!`); sfx(110, .6, 'sawtooth', .05, -50);
      for (const m of G.members.slice()) if (m.infected) { G.members.splice(G.members.indexOf(m), 1); addZombie('walker', m.x, m.y, false, 0, true); toast(`${m.name} was bitten... and turned!`); }
      for (const n of G.npcs.slice()) if (!n.isl && !n.keep && rand() < .4) { G.npcs.splice(G.npcs.indexOf(n), 1); addZombie('walker', n.x, n.y, true, 0, false); }
    }
  } else if (G.phase === 'night') {
    G.dark = 1; G.spawnT -= dt; G.nightT += dt;
    if (G.queue > 0 && G.spawnT <= 0) { spawnNight(); G.queue--; G.spawnT = Math.max(.7, 3 - G.day * .25) * (.6 + rand() * .8); }
    if (p.layer === 1 && !wkHold(p.x, p.y) && rand() < dt / 9) { for (let i = 0; i < 20; i++) { const a = rand() * 6.28, x = p.x + Math.cos(a) * 70, y = p.y + Math.sin(a) * 70; if (!cSolidPx(x, y)) { addZombie('drowned', x, y, false, 1, true); break; } } }
    if (((G.queue === 0 && !G.zs.some(z => z.night)) || G.nightT > (G.x.nightMax || 150)) && !xNightBusy()) { G.phase = 'dawn'; G.dawn = 0; G.day++; xDawn(); setTimeout(autosave, 0); if (G.day - 1 > best) { best = G.day - 1; try { localStorage.setItem('llh-best', best); } catch (e) {} } }
  } else if (G.phase === 'dawn') { G.dawn += dt; G.dark = Math.max(0, 1 - G.dawn / 3); if (G.dawn >= 3) sunrise(); }

  // player
  let mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + stick.dx + PAD.dx;
  let my = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + stick.dy + PAD.dy;
  const m = Math.hypot(mx, my);
  G.acd = Math.max(0, G.acd - dt); pendTick(); spearTick(dt); postsTick(); dangerTick(dt); storyTick(dt); logTick(dt); worldTick(dt); dayTick(dt); questTick(dt); meetTick(dt); luckyTick(dt); afterTick(dt); caveTick(dt); websTick(dt); smTick(dt);
  if (G.flare) { G.flare.t -= dt; if (G.flare.t <= 0) G.flare = null; }
  if (G.ring) { G.ring.t -= dt; if (G.ring.t <= 0) G.ring = null; }
  if (G.home) { homeMove(dt, mx, my, m); p.moving = 0; }
  else if (choirHeld(dt, mx, my)) p.moving = 0;
  else if (G.build) { const n = Math.max(1, m); updateBuild(dt, m > .15 ? mx / n : 0, m > .15 ? my / n : 0); p.moving = 0; }
  else if (p.dash > 0) {
    p.dash -= dt; const sp = 210 * dt, nx = p.x + p.fx * sp, ny = p.y + p.fy * sp;
    if (!blocked(nx, p.y, p)) p.x = nx; if (!blocked(p.x, ny, p)) p.y = ny; if (rand() < .5) burst(p.x, p.y - 4, '#ffffff', 1, 5);
  } else if (heroLocked(p)) p.moving = 0;
  else if (m > .15) {
    mx /= Math.max(1, m); my /= Math.max(1, m);
    const sp = (p.boat ? (p.boat === 'sail' ? 115 : 72) * boatSpeed(p) * smDrag(p) * armBoat() * (harborHas('yard') ? 1.3 : 1) * (G.relics.hat ? 1.4 : 1) : 50 * (prize('boots') ? 1.08 : 1) * rideMul(p) * (G.relics.swift ? 1.25 : 1) * (p.slow > 0 ? .55 : 1) * (p.lava ? .7 : 1) * hungerSpeed() * (1 + perkN('swift') * .07)) * dt, nx = p.x + mx * sp, ny = p.y + my * sp;
    if (!blocked(nx, p.y, p)) p.x = nx;
    if (!blocked(p.x, ny, p)) p.y = ny;
    if (!aimOn()) { const n = Math.hypot(mx, my); p.fx = mx / n; p.fy = my / n; if (Math.abs(mx) > .2) p.face = mx > 0 ? 1 : -1; }
    p.moving += dt; p.fish = 0;
    if (p.layer === 1) reveal();
  } else p.moving = 0;
  if (!G.build && !(p.dash > 0) && !G.x.grab) aimFace(p);
  choirTick(dt);
  p.inv = Math.max(0, p.inv - dt); p.atk = Math.max(0, p.atk - dt); p.cd = Math.max(0, p.cd - dt);
  if (p.boat) for (const f of G.flot) if (Math.abs(f.x - p.x) < 12 && Math.abs(f.y - p.y) < 12) { G.flot.splice(G.flot.indexOf(f), 1); burst(f.x, f.y, '#e8a865', 8, 20); rollLoot('flot'); break; }
  if (!p.boat && p.layer === 0 && tAt(p.x, p.y) >= 3) { const i = isleAt(p.x, p.y); if (i >= 0 && i !== G.isle) { G.isle = i; xIsle(i); toast(i ? `${ISLES[i].name} · danger ${TIER[ISLES[i].kind]} of 6` : 'Home: Harbor Isle'); if (i) sfx(523, .15, 'triangle', .05, 260); } }
  if (p.fish > 0 && p.boat) { p.fish -= dt; if (p.fish <= 0) { if (rand() < .12) rollLoot('flot'); else { const n = (rand() < .4 ? 2 : 1) * (harborHas('net') ? 2 : 1); toast(gain({ food: n }) + ' (deep sea fish)'); sfx(800, .1, 'triangle', .05, 300); } } }
  else if (p.fish > 0) { p.fish -= dt; if (p.fish <= 0) { toolStart(p, 'hero_rod-reel'); fxAdd('splash', ...fxBob(p)); if (rand() < .75) { const n = harborHas('net') ? 2 : 1; G.res.food += n; toast(`Caught a fish! +${n} food`); sfx(800, .1, 'triangle', .05, 300); } else if (rand() < .5) { G.res.scrap++; toast('Fished up some scrap'); } else toast('It got away…'); } }
  G.ctx = context(); if (actPressed) G.ctx.fn(); actPressed = false;

  // people
  const humans = [p, ...G.members, ...coopHumans(), ...questHumans(), ...farmTargets()];
  for (const mb of coopGuest() ? [] : G.members) {
    mb.cd = Math.max(0, mb.cd - dt); mb.inv = Math.max(0, (mb.inv || 0) - dt);
    let tx = mb.tx, ty = mb.ty, act = null;
    if (G.phase !== 'day') {
      if (mb.role === 'guard') { const z = nearest(G.zs, mb.x, mb.y, 140, o => [o.x, o.y], o => o.layer === 0 && Math.hypot(o.x - FIRE.x, o.y - FIRE.y) < 150); if (z) { tx = z.x; ty = z.y; if (Math.hypot(z.x - mb.x, z.y - mb.y) < 10 && mb.cd <= 0) act = () => { mb.cd = .8; hurtZombie(z, 1, z.x - mb.x, z.y - mb.y, 5); G.zs = G.zs.filter(q => q.hp > 0); }; } else { tx = O.x + 64; ty = O.y + 158; } }
      else { const tents = G.builds.filter(b => b.kind === 'tent'); const tt = tents[G.members.indexOf(mb) % Math.max(1, tents.length)]; tx = tt ? tt.x + 8 : FIRE.x + 8; ty = tt ? tt.y + 16 : FIRE.y + 6; }
    } else {
      mb.wt -= dt;
      if (mb.role === 'farmer') { const c = nearest(G.cells, mb.x, mb.y, 400, o => [o.x + 6, o.y + 6], farmerWants); if (c) { tx = c.x + 6; ty = c.y + 10; if (Math.hypot(tx - mb.x, ty - mb.y) < 4 && mb.cd <= 0) act = () => farmerTend(mb, c); } }
      else if (mb.role === 'builder' && G.res.wood > 0) { let w = null; wallGrid.query(FIRE.x - 300, FIRE.y - 300, FIRE.x + 300, FIRE.y + 300, s => { if (s.hp < s.max && s.kind !== 'stone' && (!w || s.hp / s.max < w.hp / w.max)) w = s; }); if (w) { tx = w.x + w.w / 2; ty = w.y + w.h + 3; if (Math.hypot(tx - mb.x, ty - mb.y) < 5 && mb.cd <= 0) act = () => { mb.cd = 2.5; G.res.wood--; w.hp = Math.min(w.max, w.hp + 2); burst(tx, ty - 4, '#e8a865', 4); }; } }
      if (!act && tx === mb.tx && ty === mb.ty && mb.wt <= 0) { mb.wt = 3 + rand() * 4; mb.tx = O.x + 10 + rand() * 110; mb.ty = O.y + 110 + rand() * 50; tx = mb.tx; ty = mb.ty; }
    }
    const xo = xMember(mb, dt, tx, ty, act); if (xo) { tx = xo[0]; ty = xo[1]; act = xo[2]; }
    const dx = tx - mb.x, dy = ty - mb.y, d = Math.hypot(dx, dy);
    if (d > 2) { const s = Math.min(d, (G.phase === 'day' ? 24 : 30) * dt); const nx = mb.x + dx / d * s, ny = mb.y + dy / d * s; if (tAt(nx, ny) >= 3) { mb.x = nx; mb.y = ny; } else if (tAt(nx, mb.y) >= 3) mb.x = nx; else if (tAt(mb.x, ny) >= 3) mb.y = ny; mb.face = dx > 0 ? 1 : -1; mb.moving = (mb.moving || 0) + dt; } else mb.moving = 0;
    if (act) act();
  }
  for (const n of G.npcs) { n.wt -= dt; if (n.wt <= 0) { n.wt = 2 + rand() * 3; n.wa = rand() < .5 ? -1 : rand() * 6.28; } if (n.wa >= 0) { const nx = n.x + Math.cos(n.wa) * 8 * dt, ny = n.y + Math.sin(n.wa) * 8 * dt; if (tAt(nx, ny) >= 4) { n.x = nx; n.y = ny; n.face = Math.cos(n.wa) > 0 ? 1 : -1; } } }

  // zombies
  for (const z of coopGuest() ? [] : G.zs) {
    z.wob += dt; z.flash = Math.max(0, z.flash - dt); z.cd = Math.max(0, z.cd - dt);
    const far = zFar(z, p);
    if (far && !z.night) continue;
    const kd = Math.min(1, dt * 10), kxs = z.kx * kd, kys = z.ky * kd; z.kx -= kxs; z.ky -= kys;
    if (z.type === 'mother' || z.type === 'warden') { z.x += kxs; z.y += kys; lampBoss(z, dt); continue; }
    if (shyAI(z, dt)) continue;
    if (dangerAI(z, dt, humans)) continue;
    if (z.scout && scoutAI(z, dt, humans)) continue;
    if (smHook(z, dt, humans)) continue;
    if (z.mt && meetAI(z, dt, humans)) continue;
    if (CAVEM[z.type] && caveAI(z, dt, humans)) continue;
    if (z.ai && zAI(z, dt, humans, far)) continue;
    if (z.stun > 0) { z.stun -= dt; z.x += kxs; z.y += kys; if (z.layer === G.p.layer && rand() < dt * 8) G.parts.push({ x: z.x + (rand() - .5) * 6, y: z.y - 13, vx: 0, vy: -8, life: .3, col: '#ffd24a', layer: z.layer }); continue; }
    let tgt = null, td = z.wander && G.phase === 'day' ? 70 : 230;
    for (const h of humans) { if ((h === p ? p.layer : h.layer || 0) !== z.layer) continue; const d = Math.hypot(h.x - z.x, h.y - z.y); if (d < (h === p ? td * armHush() : td)) { td = d; tgt = h; } }
    let gx, gy;
    if (tgt) { gx = tgt.x; gy = tgt.y; } else if (z.night && z.layer === 0) { gx = FIRE.x; gy = FIRE.y; }
    if (z.home) { const h = postLeash(z, tgt); if (h === 'stay') continue; if (h) { gx = h[0]; gy = h[1]; tgt = null; } }
    if (G.flare && G.flare.layer === z.layer && !(tgt && td < 12) && Math.hypot(G.flare.x - z.x, G.flare.y - z.y) < 220) { gx = G.flare.x; gy = G.flare.y; tgt = null; }
    const water = z.layer === 0 && tAt(z.x, z.y) <= 1 && !iced(), sp = z.spd * (water ? .7 : 1) * (z.slowF || 1) * (z.numb > 0 ? .5 : 1) * dt;
    let vx, vy;
    if (gx === undefined) { z.wt -= dt; if (z.wt <= 0) { z.wa = rand() * 6.28; z.wt = 2 + rand() * 2; } vx = Math.cos(z.wa) * sp * .4; vy = Math.sin(z.wa) * sp * .4; if (z.layer === 0 ? tAt(z.x + vx * 20, z.y + vy * 20) < 3 : cSolidPx(z.x + vx * 20, z.y + vy * 20)) z.wa += 3.14; }
    else { const dx = gx - z.x, dy = gy - z.y, d = Math.hypot(dx, dy) || 1; vx = dx / d * sp; vy = dy / d * sp; }
    if (!far) for (const o of G.zs) if (o !== z && o.layer === z.layer) { const ex = z.x - o.x, ey = z.y - o.y; if (Math.abs(ex) < 7 && Math.abs(ey) < 7) { const e = Math.hypot(ex, ey); if (e > 0 && e < 7) { vx += ex / e * 8 * dt; vy += ey / e * 8 * dt; } } }
    let nx = z.x + vx + kxs, ny = z.y + vy + kys;
    if (z.layer === 1) { if (cSolidPx(nx, z.y)) nx = z.x; if (cSolidPx(nx, ny)) ny = z.y; }
    else {
      const hit = z.ghost ? null : wallAt(nx, ny, false, 0);
      if (hit && z.type === 'climber' && wallMat(hit) !== 'scrap') { z.climbT = (z.climbT || 0) + dt; if (z.climbT > (wallMat(hit) === 'stone' ? 5.2 : 2.6)) { startHop(z, vx, vy); continue; } }
      if (hit) {
        if (!wallAt(nx, z.y, false, 0)) ny = z.y; else if (!wallAt(z.x, ny, false, 0)) nx = z.x; else { nx = z.x; ny = z.y; }
        if (z.cd <= 0) { hit.hp = Math.max(0, hit.hp - wallPower(z)); z.cd = 1.6; const [hx, hy] = wallMid(hit); const near = p.layer === 0 && Math.abs(hx - p.x) < 140 && Math.abs(hy - p.y) < 140; if (near) { G.shake = .1; sfx(90, .1, 'square', .05, -30); burst(hx, hy, '#c9803f', 4, 25); }
          if (hit.hp === 0 && near) toast(hit.gate ? 'A gate is down!' : 'A wall broke!'); }
      }
      buildGrid.query(nx, ny, nx, ny, b => { if (b.kind === 'spikes' && b.layer === 0 && inR(b, nx, ny) && b.hp > 0) { z.trapT -= dt; if (z.trapT <= 0) { z.trapT = 1; b.hp--; hurtZombie(z, 1, 0, 1, 1); } } });
    }
    z.x = Math.max(2, Math.min(WW - 2, nx)); z.y = Math.max(8, Math.min(WH - 2, ny)); if (Math.abs(vx) > .01) z.face = vx > 0 ? 1 : -1;
    if (tgt && td < 7 && z.cd <= 0) {
      if (tgt === p) { if (p.inv <= 0) { z.cd = 1.1; zAttack(z, p, () => { if (G.relics.thorns) hurtZombie(z, 2, z.x - p.x, z.y - p.y, 5); hurtPlayer(z.dmg, z); }); } }
      else if (tgt.remote) { z.cd = 1.1; coopBite(z); }
      else if (!(tgt.inv > 0)) { if (V2[z.type + '_attack']) { z._adx = tgt.x - z.x; z._ady = tgt.y - z.y; v2play(z, z.type + '_attack'); } tgt.hp -= z.dmg; tgt.inv = 1; z.cd = 1.2; dmgNum(tgt.x, tgt.y - 14, z.dmg, '#ff8a8a'); if (tgt.hp <= 0) humanLost(tgt); }
    }
  }
  G.zs = G.zs.filter(z => z.hp > 0);
  for (const b of G.builds) if (b.hp <= 0) { G.builds.splice(G.builds.indexOf(b), 1); buildGrid.remove(b); break; }
  // towers
  for (const b of G.builds) if (b.kind === 'tower' && !coopGuest()) { b.cd -= dt; if (b.cd <= 0) { const cx = b.x + 8, cy = b.y - 6; const z = nearest(G.zs, cx, cy, 64, o => [o.x, o.y - 5], o => o.layer === 0); if (z) { b.cd = 1.2; G.arrows.push({ x: cx, y: cy, z, life: 1 }); if (p.layer === 0 && Math.hypot(cx - p.x, cy - p.y) < 160) sfx(900, .05, 'triangle', .03, -400); } } }
  for (const b of G.builds) if (b.kind === 'cannon' && !coopGuest()) { b.cd -= dt; if (b.cd <= 0) { const cx = b.x + 8, cy = b.y + 2; const z = nearest(G.zs, cx, cy, 96, o => [o.x, o.y - 3], o => o.layer === 0); if (z) { b.cd = 2.2; G.booms.push({ x: cx, y: cy, tx: z.x, ty: z.y - 3 }); if (p.layer === 0 && Math.hypot(cx - p.x, cy - p.y) < 200) sfx(70, .2, 'sawtooth', .06, -30); } } }
  for (const o of G.booms) { const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy); if (d < 4) { o.done = 1; for (const z of G.zs) if (z.layer === 0 && Math.hypot(z.x - o.tx, z.y - 3 - o.ty) < 15) hurtZombie(z, 3, z.x - o.tx, z.y - o.ty, 4); if (p.layer === 0) { burst(o.tx, o.ty, '#ff9a2e', 10, 35); burst(o.tx, o.ty, '#6a6778', 6, 20); } } else { o.x += dx / d * 140 * dt; o.y += dy / d * 140 * dt; } }
  G.booms = G.booms.filter(o => !o.done);
  for (const b of G.builds) if (b.kind === 'bonfire') { b.ht += dt; if (b.ht > 10) { b.ht = 0; for (const h of humans) if ((h === p ? p.layer : 0) === b.layer && Math.hypot(h.x - b.x - 8, h.y - b.y - 8) < 34 && h.hp < h.max) { h.hp++; if (h === p) burst(p.x, p.y - 8, '#ff9b3d', 4, 12); } } }
  for (const a of G.arrows) { const dx = a.z.x - a.x, dy = a.z.y - 6 - a.y, d = Math.hypot(dx, dy); a.life -= dt; if (d < 4 || a.z.hp <= 0) { if (a.z.hp > 0) hurtZombie(a.z, 1, dx, dy, d); a.life = 0; } else { a.x += dx / d * 160 * dt; a.y += dy / d * 160 * dt; } }
  G.arrows = G.arrows.filter(a => a.life > 0); G.zs = G.zs.filter(z => z.hp > 0);
  updateShots(dt);
  for (const q of G.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 90 * dt; }
  G.parts = G.parts.filter(q => q.life > 0);
  for (const n of G.nodes) if (n.shake) n.shake = Math.max(0, n.shake - dt);
  G.shake = Math.max(0, G.shake - dt);
  xUpdate(dt);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
}
function gameOver() { return xDeath(); }
function gameOverHard() {
  running = false; const n = G.day - 1;
  if (n > best) { best = n; try { localStorage.setItem('llh-best', best); } catch (e) {} }
  $('deadtext').textContent = `You fell on ${G.phase === 'day' ? 'day' : 'night'} ${G.day} after ${G.kills} zombie${G.kills === 1 ? '' : 's'}, with ${G.members.length} survivor${G.members.length === 1 ? '' : 's'} in your community. Best: survived ${best} night${best === 1 ? '' : 's'}.`;
  $('dead').hidden = false; $('again').focus(); $('best').textContent = `Best: survived ${best} night${best === 1 ? '' : 's'}`;
}

// ================= render =================
const light = document.createElement('canvas'); const lg = light.getContext('2d');
let time = 0, camX = 0, camY = 0; let TOURCAM = null; // the welcome tour moves the camera
const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
const at = (k, x, y) => { if (k[1] === '_' && k[0] === 'b' && bubbleAt(k, x, y)) return; if (wAt(k, x, y)) return; const s = S[k]; ctx.drawImage(s.img, Math.round(x + s.o.ox), Math.round(y + s.o.oy)); };
function feet(k, x, y, flip, white, clipRows) {
  const s = S[k], im = white ? (flip ? s.wflip : s.white) : (flip ? s.flip : s.img);
  const dx = Math.round(x - s.o.w / 2), dy = Math.round(y - s.o.h);
  if (clipRows) ctx.drawImage(im, 0, 0, s.o.w, clipRows, dx, dy + (s.o.h - clipRows), s.o.w, clipRows); else ctx.drawImage(im, dx, dy);
  return { dx, dy, img: im };
}
const vis = (x, y, m = 40) => x > camX - m && x < camX + VW + m && y > camY - m && y < camY + VH + m * 1.5;
function drawSpear(p, bob) {
  const hx = p.x + p.face * 5, hy = p.y - 6 - bob;
  let ex, ey; if (p.atk > 0) { const reach = 9 + (p.atk > .11 ? 5 : 2); ex = hx + p.fx * reach; ey = hy + p.fy * reach; } else { ex = hx + p.face; ey = hy - 10; }
  const n = Math.max(Math.abs(ex - hx), Math.abs(ey - hy)) | 0, tip = G.tools.spear3 ? '#ffffff' : G.tools.spear2 ? '#9095a8' : '#b9c0cc';
  for (let i = 0; i <= n; i++) px(hx + (ex - hx) * i / n, hy + (ey - hy) * i / n + (p.atk > 0 ? 0 : 4), i > n - 2 ? tip : '#8f522b');
  if (p.fish > 0) { const fx = p.x + p.fx * 12, fy = p.y + p.fy * 10; for (let i = 0; i < 8; i++) px(hx + (fx - hx) * i / 8, hy + (fy - hy) * i / 8 - 3, '#ffffff'); px(fx, fy + Math.floor(time * 3) % 2, '#e5484d'); }
}
function drawBoat(x, y, k, face, rider) {
  const bob = Math.floor(time * 2 + x) % 2, f = face < 0;
  px(x - 9, y + 1, '#eef9fb'); px(x + 8, y + 1, '#eef9fb');
  if (wBoat(x, y, k, face, rider, bob)) return;
  if (k === 'raft') { ctx.drawImage(f ? P.raftF : P.raft, x - 8, y - 4 + bob); if (rider) rider(y - 1 + bob); return; }
  const sw = P.sail.width; ctx.drawImage(f ? P.sailF : P.sail, f ? x - sw + 2 : x - 1, y - 14 + bob);
  if (rider) rider(y + 1 + bob);
  ctx.drawImage(f ? P.hullF : P.hull, x - 8, y - 4 + bob);
}
function drawPlayer(L) {
  const p = G.p;
  if (G.build) return;
  if (p.boat) { L.push([p.y, () => camHero(p, () => drawBoat(p.x, p.y, p.boat, p.face, yy => { if (p.inv > 0 && Math.floor(time * 20) % 2) return; const d = pdir(p), bx = p.x - (p.boat === 'sail' ? p.face * 3 : 0); if (backDir(d)) drawWeapon(p, p.y - yy); if (!drawHero(p, yy, { x: bx, moving: 0, noShadow: true })) feet8('survivor', bx, yy, d); if (!backDir(d)) drawWeapon(p, p.y - yy); }))]); return; }
  if (p.ride && drawRider(L)) return;
  L.push([p.y, () => camHero(p, () => { if (p.inv > 0 && Math.floor(time * 20) % 2) return; const bob = p.moving > 0 ? Math.floor(p.moving * 8) % 2 : 0; const d = pdir(p), v2 = V2READY; if (backDir(d)) drawWeapon(p, v2 ? 0 : bob); if (!drawHero(p, p.y)) feet8('survivor', p.x, p.y - bob, d); if (!backDir(d)) drawWeapon(p, v2 ? 0 : bob); drawAimMark(p); })]);
}
function drawZombies0(L, layer) {
  for (const z of G.zs) { z._e = null; if (z.layer !== layer || !vis(z.x, z.y)) continue; L.push([z.y, () => {
    const water = layer === 0 && tAt(z.x, z.y) <= 1;
    const r = z.type === 'stalker' ? drawStalker(z) : castDraw(z, z.type, z.x, z.y, z.flash > 0, water ? 7 : 0) || feet8(z.type, z.x, z.y, heading(z), z.flash > 0, water ? 7 : 0);
    if (water) { px(z.x - 6, z.y, '#eef9fb'); px(z.x + 5, z.y, '#eef9fb'); }
    z._e = { r, water };
  }]); }
}
const LCOL = { fire: '255,150,80', warm: '255,200,130', white: '235,240,255', arc: '220,140,255', cas: '150,255,180', red: '255,90,80' };
function glow(c2, X, Y, r, stops) { c2.save(); c2.translate(X, Y); c2.scale(1, .82); const g = c2.createRadialGradient(0, 0, 0, 0, 0, r); for (const [o, col] of stops) g.addColorStop(o, col); c2.fillStyle = g; c2.fillRect(-r, -r, r * 2, r * 2); c2.restore(); }
function darkness(alpha, lights, ox, oy) {
  lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, VW, VH);
  lg.fillStyle = `rgba(${darkRGB()},${alpha})`; lg.fillRect(0, 0, VW, VH);
  lg.globalCompositeOperation = 'destination-out';
  const vis = ([x, y, r]) => !(x + ox < -r || y + oy < -r || x + ox > VW + r || y + oy > VH + r);
  for (const L of lights) if (vis(L)) glow(lg, L[0] + ox, L[1] + oy, L[2], [[0, 'rgba(0,0,0,1)'], [.4, 'rgba(0,0,0,.9)'], [.75, 'rgba(0,0,0,.45)'], [1, 'rgba(0,0,0,0)']]);
  ctx.drawImage(light, 0, 0);
  // coloured light spilling over the ground
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  for (const L of lights) if (L[3] && vis(L)) { const c = LCOL[L[3]], k = alpha / .76; glow(ctx, L[0] + ox, L[1] + oy, L[2] * .95, [[0, `rgba(${c},${.75 * k})`], [.55, `rgba(${c},${.45 * k})`], [1, `rgba(${c},0)`]]); }
  ctx.globalCompositeOperation = 'lighter';
  for (const L of lights) if (L[3] && vis(L)) glow(ctx, L[0] + ox, L[1] + oy, L[2] * .45, [[0, `rgba(${LCOL[L[3]]},${.16 * alpha / .76})`], [1, `rgba(${LCOL[L[3]]},0)`]]);
  ctx.restore();
  nightEyes(ox, oy);
}
function nightEyes(ox, oy) {
  ctx.save(); ctx.translate(ox, oy);
  for (const z of G.zs) { const e = z._e; if (!e) continue; for (const [x, y] of (e.r && e.r.img && e.r.img.eyes || [])) { if (e.water && y > 6) continue; px(e.r.dx + x, e.r.dy + y + (e.water ? S[z.type].o.h - 7 : 0), '#ff5a5f'); } }
  ctx.restore();
}
// time-of-day colour, drifting cloud shadows and a soft vignette
let vig = null, cloud = null;
function atmosphere(ox, oy) {
  const p = G.p; if (p.layer !== 0) return vignette(.45);
  const k = G.t / G.dayLen; let col = null, a = 0;
  if (G.phase === 'day') { if (k < .18) { col = '255,205,130'; a = .2 * (1 - k / .18); } else if (k > .62) { col = '255,95,45'; a = .5 * Math.min(1, (k - .62) / .3); } }
  else if (G.phase === 'dawn') { col = '255,140,170'; a = .3; }
  if (a > 0) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = `rgba(${col},${a})`; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
  wxOverlay();
  if (G.phase === 'day' && G.dark < 1) {
    if (!cloud) { cloud = document.createElement('canvas'); cloud.width = 160; cloud.height = 90; const c = cloud.getContext('2d');
      for (const [x, y, r] of [[50, 50, 38], [92, 40, 34], [118, 56, 28], [72, 62, 30]]) glow(c, x, y, r, [[0, 'rgba(10,25,40,.55)'], [.6, 'rgba(10,25,40,.3)'], [1, 'rgba(10,25,40,0)']]); }
    const T = 720, wx = CLX, wy = CLY, cx = -ox, cy = -oy; ctx.globalAlpha = .26 * (1 - G.dark) * (1 + 1.1 * wxNow().oc);
    for (let j = 0; j < 4; j++) { const bx = (j * 211 + wx) % T, by = (j * 389 + wy) % T;
      for (let tx = Math.floor((cx - 160 - bx) / T); tx <= Math.floor((cx + VW - bx) / T); tx++) for (let ty = Math.floor((cy - 90 - by) / T); ty <= Math.floor((cy + VH - by) / T); ty++) ctx.drawImage(cloud, Math.round(bx + tx * T + ox), Math.round(by + ty * T + oy)); }
    ctx.globalAlpha = 1;
  }
  sunLight();
  drawWeather(ox, oy);
  xAtmos(ox, oy);
  vignette(.28);
}
function vignette(a) {
  if (!vig || vig.width !== VW || vig.height !== VH) { vig = document.createElement('canvas'); vig.width = VW; vig.height = VH; const c = vig.getContext('2d'), m = Math.max(VW, VH);
    const g = c.createRadialGradient(VW / 2, VH / 2, m * .35, VW / 2, VH / 2, m * .78); g.addColorStop(0, 'rgba(6,10,28,0)'); g.addColorStop(1, 'rgba(6,10,28,1)'); c.fillStyle = g; c.fillRect(0, 0, VW, VH); }
  ctx.globalAlpha = a; ctx.drawImage(vig, 0, 0); ctx.globalAlpha = 1;
}
function prefetch(c0, c1, r0, r1) {
  for (let cy = Math.max(0, r0); cy <= Math.min(Math.ceil(WH / CHK) - 1, r1); cy++) for (let cx = Math.max(0, c0); cx <= Math.min(Math.ceil(WW / CHK) - 1, c1); cx++) if (!chunkReady(cx, cy)) { chunkCanvas(cx, cy); return; }
}
function arcScreen() {
  if (WART && WART.arcade) { if (Math.hypot(G.p.x - ARC.x, G.p.y - ARC.y) < 40 && G.phase === 'day') { const b = Math.floor(time * 2) % 2; at('b_ex', ARC.x - 4, ARC.y - 31 - b); } return; }
  const x0 = ARC.x - 5, y0 = ARC.y - 14, f = Math.floor(time * 8);
  for (let i = 0; i < 8; i++) px(x0 + i, y0 + 1 + ((i + f) % 4 === 0 ? 1 : 0), '#c9a06a');
  px(x0 + ((f >> 1) % 8), y0 + 2, '#e5484d'); px(x0 + ((f + 5) % 8), y0 + 3, '#ffd24a');
  if (f % 6 < 3) px(x0 + 7, y0, '#ffffff');
  if (Math.hypot(G.p.x - ARC.x, G.p.y - ARC.y) < 40 && G.phase === 'day') { const b = Math.floor(time * 2) % 2; at('b_ex', ARC.x - 4, ARC.y - 31 - b); }
}
function casScreen() {
  if (WART && WART.casino) return;
  const x0 = CAS.x - 5, y0 = CAS.y - 14, f = Math.floor(time * 6), C = ['#ffd24a', '#e5484d', '#7fe0f0', '#4fa04a'];
  for (let i = 0; i < 3; i++) { const c = C[(f + i * 2) % 4]; px(x0 + 1 + i * 3, y0 + 1, c); px(x0 + 1 + i * 3, y0 + 2, c); }
  if (f % 4 < 2) for (let i = 0; i < 8; i++) px(x0 + i, y0 + 3, i % 2 ? '#ffd24a' : '#2b2a33');
  const b = f % 10; px(CAS.x - 6 + b, CAS.y - 17, '#ffffff');
}
function drawFx(layer) {
  if (G.ring && G.ring.layer === layer) { ctx.strokeStyle = '#7fe0f0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(G.ring.x, G.ring.y, 36 * (1 - G.ring.t / .35) + 4, (36 * (1 - G.ring.t / .35) + 4) * .8, 0, 0, 6.29); ctx.stroke(); }
  if (G.flare && G.flare.layer === layer) { const f = G.flare; ctx.fillStyle = '#e5484d'; ctx.fillRect(Math.round(f.x) - 1, Math.round(f.y) - 4, 2, 4); px(f.x - (Math.floor(time * 12) % 2), f.y - 5 - (Math.floor(time * 9) % 2), '#ffd24a'); if (rand() < .3) G.parts.push({ x: f.x, y: f.y - 5, vx: (rand() - .5) * 10, vy: -15, life: .4, col: '#ff9a2e', layer }); }
}
function drawCursor() {
  if (!G.build) return;
  const c = G.cur, b = G.build;
  if (b.id === 'demolish') { const t = demoTarget(); ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 1; if (t) ctx.strokeRect(t.x - .5, t.y - .5, t.w + 1, t.h + 1); px(c.x - 2, c.y - 2, '#e5484d'); px(c.x + 2, c.y + 2, '#e5484d'); px(c.x - 2, c.y + 2, '#e5484d'); px(c.x + 2, c.y - 2, '#e5484d'); px(c.x, c.y, '#e5484d'); return; }
  const r = placeSpot(), ok = spotOK(r) && has(b.cost);
  ctx.globalAlpha = .45; ctx.fillStyle = ok ? '#ffffff' : '#e5484d'; ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.globalAlpha = ok ? .75 : .4;
  if (b.id === 'stake') at('f2', r.x, r.y - 2); else if (b.id === 'metal') wBox('metal2', r.x, r.y) || ctx.drawImage(STONEW[2], r.x - 1, r.y - 3);
  else if (b.id === 'stone') wBox('swall2', r.x, r.y) || ctx.drawImage(STONEW[2], r.x - 1, r.y - 3); else if (b.id === 'gate') ctx.drawImage(GATEB[2], r.x - 1, r.y - 3);
  else if (b.id === 'torch') at('torch', r.x + 4, r.y - 2); else if (b.id === 'spikes') at('spikes', r.x + 1, r.y + 2); else if (b.id === 'tent') at('tent', r.x + 8, r.y + 4);
  else if (b.id === 'tower') at('watchtower', r.x + 1, r.y - 10); else if (b.id === 'cannon') at('cannon', r.x + 1, r.y + 3); else if (b.id === 'bonfire') wPivot('bonfire', r.x + 8, r.y + 8, 0) || at('fire', r.x + 2, r.y + 4);
  ctx.globalAlpha = 1; ctx.strokeStyle = ok ? '#2b2a33' : '#e5484d'; ctx.lineWidth = 1; ctx.strokeRect(r.x + .5, r.y + .5, r.w - 1, r.h - 1);
  const k = Math.floor(time * 4) % 2 ? '#ffffff' : '#2b2a33'; px(c.x, c.y - 3, k); px(c.x, c.y + 3, k); px(c.x - 3, c.y, k); px(c.x + 3, c.y, k);
}
function render() {
  bubbleFrame(); camSync();
  if (G.home) { drawHome(); if (typeof hurtFlash === 'function') hurtFlash(); drawMini(); blitMini(); return; }
  const tR = performance.now(); PROF.n++;
  const p = G.p, cave = p.layer === 1;
  const MAXX = cave ? CW * CT : WW, MAXY = cave ? CH * CT : WH;
  const fc = TOURCAM || (G.build ? G.bcam : p);
  if (!camAim(fc, cave, MAXX, MAXY)) {
  camX = Math.round(Math.max(0, Math.min(MAXX - VW, fc.x + (G.build || cave || TOURCAM ? 0 : Math.round(LEAD.x)) - VW / 2))); camY = Math.round(Math.max(0, Math.min(MAXY - VH, fc.y + (G.build || cave || TOURCAM ? 0 : Math.round(LEAD.y)) - VH / 2 - 6)));
  if (VW > MAXX) camX = Math.round((MAXX - VW) / 2); if (VH > MAXY) camY = Math.round((MAXY - VH) / 2);
  }
  { const want = window.LLH_RS || (QUAL.tier >= 2 ? 1 : camActive() && QUAL.tier === 0 ? 4 : 2); if (want !== RS) { RS = want; fit(); } }
  ctx.setTransform(RS, 0, 0, RS, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = cave ? '#141c28' : '#3b93c4'; ctx.fillRect(0, 0, VW, VH);
  let sx = 0, sy = 0; if (G.shake > 0 && SET.shake && !camActive()) { sx = Math.round((rand() - .5) * 2); sy = Math.round((rand() - .5) * 2); }
  const ox = -camX + sx, oy = -camY + sy;
  ctx.save(); ctx.translate(ox, oy);
  const L = [];
  if (cave) {
    const t0 = Math.max(0, Math.floor(camX / CT)), t1 = Math.min(CW - 1, Math.floor((camX + VW) / CT)), u0 = Math.max(0, Math.floor(camY / CT)), u1 = Math.min(CH - 1, Math.floor((camY + VH) / CT));
    if (!caveGround(L, t0, t1, u0, u1)) for (let ty = u0; ty <= u1; ty++) for (let tx = t0; tx <= t1; tx++) { const t = CAVE[ty * CW + tx]; ctx.drawImage(TILE[t], tx * CT, ty * CT); }
    for (const h of G.holes) if (vis(h.cx, h.cy)) { if (CVOK) { L.push([h.cy + 2, () => caveLadder(h)]); continue; } at('ladder', h.cx - 3, h.cy - 10); ctx.fillStyle = 'rgba(255,240,200,.25)'; ctx.fillRect(h.cx - 5, h.cy - 12, 11, 4); }
    for (const c of G.cchests) if (vis(c.x, c.y)) L.push([c.y + 8, () => { caveChest(c) || at('crate', c.x, c.y); }]);
    for (const b of G.builds) if (b.layer === 1 && vis(b.x, b.y)) L.push([b.y + 8, () => at('torch', b.x + 4, b.y - 2)]);
    for (const b of G.bags) if (b.layer === 1 && vis(b.x, b.y)) L.push([b.y, () => ctx.drawImage(P.bag, b.x - 4, b.y - 7)]);
    templeCave(L); cavesDraw(L); wkHoldDraw(L); lootDraw(L); hitDraw(L); drawZombies(L, 1); drawPlayer(L);
    drawSorted(L);
    for (const q of G.parts) if (q.layer === 1) px(q.x, q.y, q.col);
    bossFx(1);
    const bobY = Math.floor(time * 2) % 2;
    for (const c of G.cchests) if (vis(c.x, c.y)) at('b_ex', c.x, c.y - 12 - bobY);
    drawShots(1); drawFx(1); xDrawTop(1); drawCursor();
    ctx.restore();
    const lights = [[p.x, p.y - 6, (G.tools.lantern ? 56 : 30) * (G.relics.owl ? 1.5 : 1) * armLight(), undefined, 8, G.tools.lantern ? 'warm' : 'dim'], ...(G.flare && G.flare.layer === 1 ? [[G.flare.x, G.flare.y, 40, undefined, 6, 'red']] : []), ...(G.build ? [[G.cur.x, G.cur.y, 26, undefined, 10, 'white']] : []), ...G.holes.map(h => [h.cx, h.cy - 6, 20, undefined, 20, 'sky']), ...G.builds.filter(b => b.layer === 1).map(b => [b.x + 4, b.y, 34, undefined, 12, 'fire']), ...caveLights()];
    templeLights(lights); caveMobLights(lights); smCaveLights(lights); lootLights(lights); mateLight(lights); if (!llNight(1, lights, ox, oy)) darkness(.93, lights, ox, oy); caveEyes(ox, oy);
  } else {
    const c0 = Math.max(0, Math.floor(camX / CHK)), c1 = Math.min(Math.ceil(WW / CHK) - 1, Math.floor((camX + VW) / CHK)), r0 = Math.max(0, Math.floor(camY / CHK)), r1 = Math.min(Math.ceil(WH / CHK) - 1, Math.floor((camY + VH) / CHK));
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) ctx.drawImage(chunkCanvas(cx, cy), cx * CHK, cy * CHK, CHK, CHK);
    prefetch(c0 - 1, c1 + 1, r0 - 1, r1 + 1);
    for (const c of G.cells) if (vis(c.x, c.y)) drawCell(c);
    for (const b of G.builds) if (b.kind === 'plot' && vis(b.x, b.y)) { ctx.fillStyle = '#a8643f'; ctx.fillRect(b.x - 1, b.y, 26, 24); }
    for (const c of G.cells) if (vis(c.x, c.y) && G.builds.some(b => b.kind === 'plot' && inR(b, c.x + 1, c.y + 1))) drawCell(c);
    for (const h of G.holes) if (vis(h.x, h.y)) at('hole', h.x, h.y);
    for (const t of G.treasures) if (vis(t.x, t.y) && Math.hypot(t.x - p.x, t.y - p.y) < 60) at('x_mark', t.x - 2, t.y - 2);
    wallGrid.query(camX - 16, camY - 16, camX + VW + 16, camY + VH + 24, s => {
      const st = s.hp <= 0 ? 0 : s.hp / s.max > .55 ? 2 : 1;
      if (s.kind === 'paddock' || s.kind === 'pgate') L.push([s.y + 7, () => drawPaddock(s)]);
      else if (s.kind === 'vpost') L.push([s.y + 8, () => drawFence(s, st) || wBox('vpost' + st, s.x, s.y) || ctx.drawImage(VPOST[st], s.x - 1, s.y - 3)]);
      else if (s.kind === 'metal') L.push([s.y + 8, () => wBox('metal' + st, s.x, s.y) || ctx.drawImage(STONEW[st], s.x - 1, s.y - 3)]);
      else if (s.kind === 'stone') L.push([s.y + 8, () => wBox('swall' + st, s.x, s.y) || ctx.drawImage(STONEW[st], s.x - 1, s.y - 3)]);
      else if (s.kind === 'gate') L.push([s.y + 8, () => ctx.drawImage(GATEB[st], s.x - 1, s.y - 3)]);
      else if (s.kind === 'stake') L.push([s.y + 8, () => at('f' + st, s.x, s.y - 2)]);
      else if (s.kind === 'campgate' && campGate(s, st, L)) {} // the front gate opens by itself
      else L.push([s.y + 10, () => drawFence(s, st) || at((s.gate ? 'g' : 'f') + st, s.x + (s.gate ? 3 : 0), s.y)]);
    });
    buildGrid.query(camX - 24, camY - 30, camX + VW + 24, camY + VH + 30, b => { if (b.layer !== 0) return;
      if (b.kind === 'torch') L.push([b.y + 8, () => at('torch', b.x + 4, b.y - 2)]);
      else if (b.kind === 'spikes') L.push([b.y, () => at('spikes', b.x + 1, b.y + 2)]);
      else if (b.kind === 'tent') L.push([b.y + 14, () => at('tent', b.x + 8, b.y + 4)]);
      else if (b.kind === 'tower') L.push([b.y + 16, () => at('watchtower', b.x + 1, b.y - 10)]);
      else if (b.kind === 'cannon') L.push([b.y + 14, () => at('cannon', b.x + 1, b.y + 3)]);
      else if (b.kind === 'bonfire') L.push([b.y + 10, () => { if (wPivot('bonfire', b.x + 8, b.y + 8, 0)) { wBottom('bigflame', b.x + 8, b.y + 6.5); return; } ctx.fillStyle = '#8d8a99'; for (const [dx, dy] of [[1, 9], [13, 9], [3, 12], [11, 12], [7, 13], [2, 6], [12, 6]]) ctx.fillRect(b.x + dx, b.y + dy, 2, 2); at('fire', b.x + 2, b.y + 4); at('flame' + (Math.floor(time * 6 + 1) % 2), b.x, b.y - 1); }]);
      else xDrawBuild(b, L);
    });
    for (const g of G.gold) if (vis(g.x, g.y)) L.push([g.y + 6, () => at('goldchest', g.x, g.y)]);
    for (const b of G.bags) if (b.layer === 0 && vis(b.x, b.y)) L.push([b.y, () => ctx.drawImage(P.bag, b.x - 4, b.y - 7)]);
    for (const f of G.flot) if (vis(f.x, f.y)) { const bob = Math.floor(time * 1.5 + f.ph) % 2; if (wPivot('barrelf', f.x, f.y + 1, Math.floor(time * 3 + f.ph * 4) % 4)) continue; ctx.drawImage(P.barrel, Math.round(f.x - 4), Math.round(f.y - 4 + bob)); px(f.x - 5, f.y + 2, '#eef9fb'); px(f.x + 4, f.y + 2, '#eef9fb'); }
    if (G.boat && vis(G.boat.x, G.boat.y)) L.push([G.boat.y, () => drawBoat(G.boat.x, G.boat.y, G.boat.k, G.boat.face, null)]);
    L.push([O.y + 169, () => at('torch', O.x + 55, O.y + 164)], [O.y + 169, () => at('torch', O.x + 72, O.y + 164)]);
    L.push([FIRE.y + 1, () => { at('fire', O.x + 58, O.y + 128); at('flame' + (Math.floor(time * 6) % 2), O.x + 56, O.y + 123); }]);
    propGrid.query(camX - 30, camY - 30, camX + VW + 30, camY + VH + 60, o => L.push([o.b, () => { if (o.k.startsWith('palm')) swayAt(o.k, o.x, o.y, 1.25); else at(o.k, o.x, o.y); if (o.k === 'arcade') arcScreen(); else if (o.k === 'casino') casScreen(); }]));
    nodeGrid.query(camX - 20, camY - 20, camX + VW + 20, camY + VH + 30, n => {
      const sh = n.shake > 0 ? (Math.floor(time * 40) % 2 ? 1 : -1) : 0;
      if (n.k === 'tree') L.push([n.y + 12, () => { WTV = n; n.hp > 0 ? swayAt(n.sk || 'tree', n.x + sh, n.y, 1) : drawStump(n); WTV = null; }]);
      else if (n.hp > 0 && NODE[n.k].spr) L.push([n.y + 3, () => n.k === 'coconut' ? swayAt(NODE[n.k].spr, n.x + sh, n.y, 1.25) : at(NODE[n.k].spr, n.x + sh, n.y)]);
      else if (n.hp > 0 && (n.k === 'fiber' || n.k === 'berry')) L.push([n.y + 3, () => swayAt(n.k === 'fiber' ? 'fibergrass' : 'berry', n.x + sh - (n.k === 'fiber' ? 3 : 0), n.y, n.k === 'fiber' ? 1.6 : .7)]);
      else if (n.hp > 0) L.push([n.y + 3, () => at(n.k === 'rock' ? 'bigrock' : n.k === 'fiber' ? 'fibergrass' : n.k, n.x + sh - (n.k === 'rock' ? 5 : n.k === 'fiber' ? 3 : n.k === 'pebble' ? 2 : 0), n.y - (n.k === 'rock' ? 3 : 0))]);
    });
    for (const c of G.crates) if (vis(c.x, c.y)) L.push([c.y + 8, () => c.chest && wBox('wchest', c.x, c.y) || at('crate', c.x, c.y)]);
    for (const n of G.npcs) if (vis(n.x, n.y)) L.push([n.y, () => { if (OUTFIT[n.spr]) drawPerson(n, n.spr, n.x, n.y); else if (!(n.spr === 'elder' && drawElder(n)) && !castDraw(n, n.spr, n.x, n.y)) feet8(n.spr, n.x, n.y, heading(n)); }]);
    for (const m of G.members) if (!m.aboard && vis(m.x, m.y)) L.push([m.y, () => { if (m.inv > 0 && Math.floor(time * 20) % 2) return; if (crDraw(m)) return; feet8(ROLES[m.role].spr, m.x, m.y - (m.moving ? Math.floor(m.moving * 8) % 2 : 0), heading(m)); }]);
    xDrawWorld(L); drawZombies(L, 0); drawPlayer(L);
    { const t0 = performance.now(); castShadows(L, ox, oy); const t1 = performance.now(); drawSorted(L); const t2 = performance.now(); PROF.sh += t1 - t0; PROF.draw += t2 - t1; }
    for (const a of G.arrows) { ctx.fillStyle = a.bullet ? '#ffd24a' : '#8f522b'; ctx.fillRect(Math.round(a.x), Math.round(a.y), 2, 1); }
    for (const q of G.parts) if (q.layer === 0) px(q.x, q.y, q.col);
    iambDraw(); bossFx(0);
    ctx.fillStyle = '#2b2a33'; for (const o of G.booms) ctx.fillRect(Math.round(o.x) - 1, Math.round(o.y) - 1, 3, 3);
    for (const sp of G.spots) if (vis(sp.x, sp.y) && (G.relics.compass || Math.abs(sp.x - p.x) < 80 && Math.abs(sp.y - p.y) < 80)) { const k = Math.floor(time * 4 + sp.x) % 4; px(sp.x, sp.y - 2, k ? '#fff6c2' : '#ffd24a'); if (k < 2) { px(sp.x - 1, sp.y - 2, '#ffffff'); px(sp.x + 1, sp.y - 2, '#ffffff'); px(sp.x, sp.y - 3, '#ffffff'); px(sp.x, sp.y - 1, '#ffffff'); } if (k === 3) { px(sp.x + 3, sp.y - 5, '#fff6c2'); } }
    drawShots(0); drawFx(0); xDrawTop(0);
    const bobY = Math.floor(time * 2) % 2, night = G.phase !== 'day';
    for (const g of G.gold) if (vis(g.x, g.y)) at('b_ex', g.x, g.y - 13 - bobY);
    for (const c of G.cells) if (c.st === 3 && vis(c.x, c.y)) at('b_ex', c.x + 2, c.y - 12 - bobY);
    if (!night) wallGrid.query(camX - 16, camY - 16, camX + VW + 16, camY + VH + 16, s => { if (s.hp < s.max * .55) at('b_ham', s.x + s.w / 2 - 4, s.y - 14 - bobY); });
    for (const c of G.crates) if (vis(c.x, c.y)) at(c.chest ? 'b_heart' : 'b_ex', c.x, c.y - 12 - bobY);
    for (const n of G.npcs) if (vis(n.x, n.y)) at(n.kind === 'hurt' || n.kind === 'thanks' ? 'b_heart' : 'b_ex', n.x - 4, n.y - 26 - bobY);
    if (!night && Math.hypot(p.x - HUTDOOR.x, p.y - HUTDOOR.y) < 22) at('coin', HUTDOOR.x - 2, HUTDOOR.y + 1 - bobY);
    drawCursor();
    ctx.restore();
    { const t0 = performance.now(); atmosphere(ox, oy); llDay(); PROF.atm += performance.now() - t0; }
    if (G.dark > 0) {
      const fl = Math.sin(time * 9) * 1.2;
      const lights = [[FIRE.x, FIRE.y - 4, 44 + fl * 1.5, 'fire'], [O.x + 55, O.y + 162, 20 + fl, 'fire', 15], [O.x + 72, O.y + 162, 20 - fl, 'fire', 15], [p.x, p.y - 6, (G.tools.lantern ? 50 : 20) * (G.relics.owl ? 1.6 : 1) * armLight(), G.tools.lantern ? 'warm' : null]];
      for (const b of G.builds) if (b.layer === 0 && (b.kind === 'torch' || b.kind === 'tower' || b.kind === 'bonfire')) lights.push([b.x + (b.kind === 'bonfire' ? 8 : 4), b.y + (b.kind === 'bonfire' ? 6 : 0), b.kind === 'torch' ? 30 + fl : b.kind === 'bonfire' ? 58 + fl * 1.5 : 18, b.kind === 'tower' ? 'warm' : 'fire', b.kind === 'bonfire' ? 6 : b.kind === 'torch' ? 12 : 18]);
      for (const s of ISLES) if (s.lh) lights.push([s.lh.x, s.lh.y - 43, 54 + fl, 'warm', 43], [s.lh.x + Math.cos(time) * 60, s.lh.y - 30 + Math.sin(time) * 30, 24, 'white']);
      lights.push([ARC.x, ARC.y - 12, 22 + fl, 'arc', 14], [CAS.x, CAS.y - 12, 22 - fl, 'cas', 14]);
      if (G.flare && G.flare.layer === 0) lights.push([G.flare.x, G.flare.y, 48 + fl * 2, 'red']);
      if (G.build) lights.push([G.cur.x, G.cur.y, 32, 'white']);
      xLights(lights, fl);
      if (llNight(G.dark, lights, ox, oy)) nightEyes(ox, oy); else darkness(nightAlpha() * G.dark, lights, ox, oy);
      ctx.save(); ctx.translate(ox, oy); at('flame' + (Math.floor(time * 6) % 2), O.x + 56, O.y + 123); ctx.restore();
    }
  }
  { const t0 = performance.now(); hurtFlash(); PROF.post += performance.now() - t0; }
  drawMini(); blitMini(); { const ms = performance.now() - tR; PROF.all += ms; qualityTick(ms); }
}
// mini map
const MMS = 32, MW = WW / MMS, MH = WH / MMS;
const mm = document.createElement('canvas'); mm.width = MW; mm.height = MH; const mg = mm.getContext('2d');
// the corner map shows a close-up around the player; the full map shows when it is opened big
const MMV = $('mm'), mvg = MMV.getContext('2d'), MMZ = 4, MMR = 20;
function blitMini() {
  const big = $('mapbox').classList.contains('big');
  if (big) { if (MMV.width !== MW || MMV.height !== MH) { MMV.width = MW; MMV.height = MH; } mvg.drawImage(mm, 0, 0); return; }
  const N = MMR * 2 * MMZ; if (MMV.width !== N || MMV.height !== N) { MMV.width = N; MMV.height = N; }
  const p = G.p, cave = p.layer === 1, s = MW / CW, px = cave ? p.x / CT * s : p.x / MMS, py = cave ? p.y / CT * s : p.y / MMS;
  mvg.imageSmoothingEnabled = false; mvg.fillStyle = cave ? '#0d0b12' : '#2f7fae'; mvg.fillRect(0, 0, N, N);
  const sx = Math.round(px - MMR), sy = Math.round(py - MMR), x0 = Math.max(0, sx), y0 = Math.max(0, sy), x1 = Math.min(MW, sx + MMR * 2), y1 = Math.min(MH, sy + MMR * 2);
  if (x1 > x0 && y1 > y0) mvg.drawImage(mm, x0, y0, x1 - x0, y1 - y0, (x0 - sx) * MMZ, (y0 - sy) * MMZ, (x1 - x0) * MMZ, (y1 - y0) * MMZ);
  const cx = (px - sx) * MMZ, cy = (py - sy) * MMZ, f = p.face || 1;
  mvg.fillStyle = '#2b2a33'; mvg.fillRect(cx - 4, cy - 4, 9, 9); mvg.fillStyle = Math.floor(time * 3) % 2 ? '#ffffff' : '#ffd24a'; mvg.fillRect(cx - 3, cy - 3, 7, 7);
}
const MMBASE = document.createElement('canvas'); MMBASE.width = MW; MMBASE.height = MH;
function buildMini() {
  const g = MMBASE.getContext('2d'), im = g.createImageData(MW, MH), MC = ['#2f7fae', '#5fb6d6', '#eef9fb', '#e9cf8e', '#efd796', '#a9c957'].map(hex);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const c = MC[tAt(x * MMS + 6, y * MMS + 6)], p = (y * MW + x) * 4; im.data[p] = c[0]; im.data[p + 1] = c[1]; im.data[p + 2] = c[2]; im.data[p + 3] = 255; }
  g.putImageData(im, 0, 0);
  g.fillStyle = '#3d8a43'; for (const n of NODES0) if (n.k === 'tree') g.fillRect(n.x / MMS | 0, n.y / MMS | 0, 1, 1);
  g.fillStyle = '#8f522b'; g.fillRect(CAMP.x0 / MMS | 0, CAMP.y0 / MMS | 0, Math.ceil((CAMP.x1 - CAMP.x0) / MMS), Math.ceil((CAMP.y1 - CAMP.y0) / MMS));
  g.fillStyle = '#f4f1d8'; for (const s of ISLES) if (s.lh) g.fillRect((s.lh.x / MMS | 0) - 1, (s.lh.y / MMS | 0) - 2, 2, 3);
  g.fillStyle = '#ff9a2e'; g.fillRect(FIRE.x / MMS | 0, FIRE.y / MMS | 0, 2, 2);
}
const CMC = ['#5a4a5e', '#2a2430', '#c9803f', '#7fd6e6', '#14111a'];
function drawMini() {
  const p = G.p, night = G.phase !== 'day';
  if (p.layer === 1) {
    mg.fillStyle = '#0d0b12'; mg.fillRect(0, 0, MW, MH);
    const s = MW / CW;
    for (let i = 0; i < CW * CH; i++) if (SEEN[i]) { mg.fillStyle = CMC[CAVE[i]]; mg.fillRect((i % CW) * s, Math.floor(i / CW) * s, s, s); }
    mg.fillStyle = '#ffd24a'; for (const h of G.holes) mg.fillRect(h.cx / CT * s - 1, h.cy / CT * s - 1, 3, 3);
    for (const c of G.cchests) if (SEEN[Math.floor(c.y / CT) * CW + Math.floor(c.x / CT)]) mg.fillRect(c.x / CT * s, c.y / CT * s, 2, 2);
    mg.fillStyle = '#e5484d'; for (const z of G.zs) if (z.layer === 1 && Math.hypot(z.x - p.x, z.y - p.y) < 60) mg.fillRect(z.x / CT * s - 1, z.y / CT * s - 1, 2, 2);
    mg.fillStyle = Math.floor(time * 3) % 2 ? '#ffffff' : '#2b2a33'; mg.fillRect(p.x / CT * s - 1, p.y / CT * s - 1, 3, 3);
    return;
  }
  mg.drawImage(MMBASE, 0, 0);
  if (night) { mg.fillStyle = 'rgba(10,14,48,.35)'; mg.fillRect(0, 0, MW, MH); }
  mg.fillStyle = '#ffd24a'; for (const c of G.crates) mg.fillRect(c.x / MMS | 0, c.y / MMS | 0, c.chest ? 2 : 1, c.chest ? 2 : 1);
  if (G.relics.compass) { mg.fillStyle = '#fff6c2'; for (const s of G.spots) mg.fillRect(s.x / MMS | 0, s.y / MMS | 0, 1, 1); mg.fillStyle = '#e8a865'; for (const f of G.flot) mg.fillRect(f.x / MMS | 0, f.y / MMS | 0, 1, 1); }
  for (const g of G.gold) if (G.relics.compass || Math.hypot(g.x - p.x, g.y - p.y) < 300) { mg.fillStyle = Math.floor(time * 2) % 2 ? '#ffd24a' : '#ff9a2e'; mg.fillRect((g.x / MMS | 0) - 1, (g.y / MMS | 0) - 1, 3, 3); }
  if (G.boat) { mg.fillStyle = '#8f522b'; mg.fillRect((G.boat.x / MMS | 0) - 1, (G.boat.y / MMS | 0) - 1, 3, 2); }
  mg.fillStyle = '#c9803f'; for (const b of G.builds) if (b.layer === 0) mg.fillRect(b.x / MMS | 0, b.y / MMS | 0, 1, 1);
  mg.fillStyle = '#1b1726'; for (const h of G.holes) mg.fillRect((h.x / MMS | 0) - 1, (h.y / MMS | 0) - 1, 2, 2);
  mg.fillStyle = '#5ab0ff'; for (const n of G.npcs) mg.fillRect((n.x / MMS | 0) - 1, (n.y / MMS | 0) - 1, 2, 2);
  mg.fillStyle = '#ffffff'; for (const m of G.members) mg.fillRect(m.x / MMS | 0, m.y / MMS | 0, 1, 1);
  mg.fillStyle = '#e5484d'; for (const z of G.zs) if (z.layer === 0 && (z.night || Math.hypot(z.x - p.x, z.y - p.y) < 120)) mg.fillRect((z.x / MMS | 0), (z.y / MMS | 0), 1, 1);
  for (const t of G.treasures) { const x = t.x / MMS | 0, y = t.y / MMS | 0; mg.fillStyle = '#e5484d'; for (let i = -2; i <= 2; i++) { mg.fillRect(x + i, y + i, 1, 1); mg.fillRect(x + i, y - i, 1, 1); } }
  mg.strokeStyle = 'rgba(255,255,255,.8)'; mg.lineWidth = 1; mg.strokeRect((camX / MMS | 0) + .5, (camY / MMS | 0) + .5, Math.max(2, VW / MMS | 0), Math.max(2, VH / MMS | 0));
  xMini(mg);
  mg.fillStyle = Math.floor(time * 3) % 2 ? '#ffffff' : '#2b2a33'; mg.fillRect((p.x / MMS | 0) - 1, (p.y / MMS | 0) - 1, 3, 3);
}

// ================= loop =================
let last = performance.now(), hudT = 0;
function frameLoop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; pickMusic();
  if (G && !(window.Rally && Rally.isOpen) && !(window.Dustline && Dustline.isOpen)) {
    if (running && TOURCAM?.title) TOURCAM = null;
    if (running && !paused) { if (G.hs > 0) G.hs -= dt; else { time += dt; update(dt); iambTick(dt); markTick(); } if ((saveT += dt) > 30) { saveT = 0; autosave(); } }
    else if (!running) titleScene(dt);
    render(); camShow();
    hudT -= dt; if (hudT <= 0) { hudUpdate(); hudT = .12; }
    const a = $('act'), t = running && G.ctx ? G.ctx.t : '';
    if (a.dataset.k !== t) { a.dataset.k = t; a.innerHTML = t ? `<b>${actKey()}</b> ${t}${G.build ? (INPUT === 'pad' ? ' · Ⓑ to exit' : ' · B/Esc to exit') : ''}` : ''; a.style.visibility = t ? 'visible' : 'hidden'; }
  }
  requestAnimationFrame(frameLoop);
}
function fit() {
  const fw = frame.clientWidth, fh = frame.clientHeight;
  SC = Math.max(1.5, Math.floor(Math.min(fw, fh) / 200 * 2) / 2); if (SC >= 2) SC = Math.floor(SC);
  VW = Math.ceil(fw / SC); VH = Math.ceil(fh / SC); if (typeof CAM !== 'undefined' && CAM) { CAM.fw = fw; CAM.fh = fh; if (camActive()) { VW += 8; VH += 8; } }
  cv.width = VW * RS; cv.height = VH * RS; light.width = VW; light.height = VH;
  cv.style.width = VW * SC + 'px'; cv.style.height = VH * SC + 'px';
  ctx.imageSmoothingEnabled = false;
}
addEventListener('resize', fit); fit();
addEventListener('blur', () => { if (running && !paused) togglePause(true); });

// ================= saves =================
const WALLHP = { stake: 70, stone: 220, gate: 110, metal: 480 };
let pendingSave = null, saveT = 0;
function rallyRecs() { const r = {}; for (let i = 0; i < 3; i++) { try { const v = +localStorage.getItem('llh-rally-' + i); if (v) r[i] = v; } catch (e) {} } return r; }
function snapshotSave() {
  return { v: 2, day: G.day, best, kills: G.kills, arcadeDay: G.arcadeDay || 0,
    carry: { inv: G.inv, coins: G.coins, weapon: G.weapon, relics: G.relics, abil: G.abil, equip: G.equip, bps: G.bps, bonusDmg: G.bonusDmg, hp: Math.max(1, Math.ceil(G.p.hp)), max: G.p.max, wallBonus: G.wallBonus, shopDmg: G.shopDmg, prices: G.prices, prog: G.prog },
    walls: G.walls.filter(w => WALLHP[w.kind]).map(w => [w.kind, w.x, w.y, w.layer || 0, w.hp]),
    builds: G.builds.map(b => [b.kind, b.x, b.y, b.w, b.h, b.layer || 0]),
    members: G.members.map(m => [m.name, m.role, m.infected ? 1 : 0, m.hp, { cid: m.cid, lv: m.lv, xp: Math.round(m.xp || 0), post: m.post, follow: m.follow, ...crSave(m) }]), rally: rallyRecs(), x: xSave() };
}
function autosave() { if (G && running && !G.visit && window.Account?.online) { const sv = homeSave(); if (sv) { Account.save(sv); if (!coopGuest()) postScore(sv); } } else if (window.LLH_STANDALONE) localSave(); }
function applySave(sv) {
  start(sv.day || 1, sv.carry);
  G.kills = sv.kills || 0; G.arcadeDay = sv.arcadeDay || 0;
  for (const [kind, x, y, layer, hp] of sv.walls || []) if (WALLHP[kind]) { const w = addWall(x, y, 8, 8, kind, WALLHP[kind] + G.wallBonus, layer || 0, kind.endsWith('gate') ? { gate: true } : {}); if (hp != null) w.hp = Math.max(0, Math.min(w.max, hp)); }
  for (const [kind, x, y, w, h, layer] of sv.builds || []) { const o = { kind, x, y, w, h, layer: layer || 0, hp: buildHP(kind), cd: 0, ht: 0 }; G.builds.push(o); buildGrid.add(o, x, y, x + w - 1, y + h - 1);
    if (kind === 'plot') for (const [dx, dy] of [[0, 2], [12, 2], [0, 13], [12, 13]]) G.cells.push({ x: x + dx, y: y + dy, st: 0, g: 0 }); }
  for (const [name, role, inf, mhp, ex] of sv.members || []) if (ROLES[role]) G.members.push({ cid: ex && PPL[ex.cid] ? ex.cid : undefined, lv: ex?.lv || 1, xp: ex?.xp || 0, post: ex?.post || null, follow: ex?.follow || 0, ...crLoad(ex, role), name, role, x: FIRE.x + (Math.random() - .5) * 30, y: FIRE.y + 8 + Math.random() * 8, hp: Math.max(1, mhp || 4), max: 4, cd: 0, face: 1, infected: !!inf, tx: FIRE.x, ty: FIRE.y, wt: 0 });
  xLoad(sv.x || {}, sv);
  hudUpdate(); if (!G.visit) toast(`Welcome back! Day ${G.day} at camp.`);
}
function showTitle(sv) {
  pendingSave = sv && sv.day ? sv : null;
  if (sv) { if (sv.best > best) { best = sv.best; try { localStorage.setItem('llh-best', best); } catch (e) {} }
    for (const k in sv.rally || {}) try { const cur = +localStorage.getItem('llh-rally-' + k) || 0; if (!cur || sv.rally[k] < cur) localStorage.setItem('llh-rally-' + k, sv.rally[k]); } catch (e) {} }
  $('title').hidden = false; $('fresh').hidden = !pendingSave; delete $('fresh').dataset.sure; $('fresh').textContent = 'New game';
  $('tlogout').textContent = window.Account?.online ? 'Switch account' : 'Log in';
  if (window.Account?.online && !$('savestat').textContent) $('savestat').textContent = pendingSave ? `Saved on day ${pendingSave.day}` : 'New account';
  $('best').textContent = best ? `Best: survived ${best} night${best === 1 ? '' : 's'}` : '';
  setPlayLabel(); titleX(); $('play').focus();
}
function setPlayLabel() { if (!ready) return; const b = $('play'); b.disabled = false; b.textContent = pendingSave ? `Continue: day ${pendingSave.day}` : 'Play'; }
addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });
addEventListener('pagehide', autosave);

//@@EXT
// ================= boot =================
let CAVE0;
const hot = window.claude?.hot;
hot?.snapshot?.(() => G && running ? { day: G.day, carry: { inv: G.inv, coins: G.coins, weapon: G.weapon, relics: G.relics, abil: G.abil, equip: G.equip, bps: G.bps, bonusDmg: G.bonusDmg, hp: Math.max(1, G.p.hp), max: G.p.max, wallBonus: G.wallBonus, shopDmg: G.shopDmg, prices: G.prices } } : {});
function boot(d) {
  const gen = genWorld(), btn = $('play');
  const step = () => {
    const t0 = performance.now(); let r;
    do { r = gen.next(); } while (!r.done && performance.now() - t0 < 30);
    if (!r.done) { btn.textContent = `Building the island… ${Math.round(r.value * 100)}%`; requestAnimationFrame(step); return; }
    genCave(); CAVE0 = CAVE.slice(); worldReady(); templeGen(); storyGen(); marksGen(); harborGen(); denGen(); wkGen(); buildMini(); ready = true;
    newGame(1); setPlayLabel(); if (d && d.day) { $('login').hidden = true; start(d.day, d.carry); }
    requestAnimationFrame(frameLoop);
  };
  step();
}
window.__llh = { get X() { return XT; }, get G() { return G; }, get DOCK() { return DOCK; }, O, start, cAt, context, ISLES, useItem, enterBuild, launchBoat, rollLoot, giveRelic: id => giveRelic(RELICS.find(r => r.id === id)), tAt };
window.Account ? Account.show(showTitle) : showTitle(null);
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
}
