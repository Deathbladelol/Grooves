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
  stamp('barrel', O.x + 41, O.y + 82); stamp('barrelw', O.x + 41, O.y + 92); stamp('crate', O.x + 49, O.y + 95);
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
const NAMES = ['Mira', 'Tomas', 'Juno', 'Ade', 'Kaito', 'Rosa', 'Bram', 'Lina', 'Otis', 'Priya', 'Sol', 'Wren', 'Iker', 'Nell', 'Femi', 'Hugo', 'Yara', 'Pip', 'Dax', 'Ines', 'Zeke', 'Maren', 'Ozzy', 'Tala', 'Arlo', 'Bea', 'Cato', 'Dina', 'Eli', 'Fern', 'Gus', 'Hana', 'Ivo', 'Jade', 'Kip', 'Lou', 'Mako', 'Nia', 'Omar', 'Pia', 'Quin', 'Rafe', 'Sana', 'Teo', 'Uma', 'Vito', 'Wes', 'Xia', 'Yuri', 'Zola', 'Abe', 'Coral', 'Drew', 'Esme'];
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
  for (const z of G.zs) { if (z.layer !== p.layer || z.hp <= 0) continue; const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy); if (d > W.range) continue;
    if (p.layer === 1 && cSolidPx((z.x + p.x) / 2, (z.y + p.y) / 2 - 3)) continue;
    const dot = d ? (dx * p.fx + dy * p.fy) / d : 1, sc = d - dot * 40; if (sc < bs) { bs = sc; best = z; } }
  return best;
}
function attack() {
  const p = G.p; if (G.home) return; if (G.x.grab) return choirStruggle(); if (p.cd > 0) return; const W = curWeapon(), bonus = pdmg() - 1 + wBonus(W);
  if (W.type === 'Melee') {
    if (isSpear(W) && V2READY) return spearAttack(p, W, bonus);
    p.atk = .22; p.cd = W.cd * wSpeed(W); heroAtkStart(p, W); sfx(W.swing ? 200 : 260, .05, 'square', .03, -100); if (!aimOn()) meleeTurn(W);
    HITW = W.id; for (const z of G.zs) {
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
  for (const z of G.zs) if (z.layer === layer && Math.hypot(z.x - x, z.y - 4 - y) < r) hurtZombie(z, dmg, z.x - x, z.y - y, 4, 12);
  if (layer === G.p.layer) { if (!fxAdd('boom', x, y + 4, { layer })) { burst(x, y, '#ff9a2e', 16, 45); burst(x, y, '#ffd24a', 8, 30); burst(x, y, '#6a6778', 8, 20); } G.shake = .15; }
  if (G.p.layer === layer && Math.hypot(G.p.x - x, G.p.y - 4 - y) < 160) sfx(60, .35, 'sawtooth', .08, -30);
}
function updateShots(dt) {
  for (const s of G.shots) {
    s.t += dt; const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
    if (s.layer === 1 && cSolidPx(nx, ny + 6)) { s.life = 0; if (s.aoe) boom(s.x, s.y, s.aoe, s.dmg, s.layer); continue; }
    s.x = nx; s.y = ny; s.life -= dt;
    for (const z of G.zs) { if (z.layer !== s.layer || z.hp <= 0 || s.hit.has(z)) continue;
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
  for (let i = 0; i < 80; i++) { let tx, ty, k = 0; do { tx = 2 + rnd() * (CW - 4) | 0; ty = 2 + rnd() * (CH - 4) | 0; } while (cAt(tx, ty) !== 0 && ++k < 200); addZombie('drowned', tx * CT + 4, ty * CT + 6, true, 1); }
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
  const g = tier === 'flot' ? pickOne([{ wood: 5, fiber: 2 }, { scrap: 2, coins: 4 }, { food: 3 }, { bandage: 1, fiber: 3 }, { coins: 10 }]) : tier === 'cave' ? { coins: 6 + (rand() * 10 | 0), scrap: 1 + (rand() * 3 | 0) } : pickOne([{ coins: 12, scrap: 2 }, { stone: 6, fiber: 4 }, { food: 3, bandage: 1 }, { wood: 8, coins: 5 }]);
  toast(gain(g)); sfx(520, .12, 'square', .05, 200);
}
let finding = false;
function showFind(cv0, title, role, text, icUrl) {
  talking = { find: true }; finding = true; paused = true; $('talk').hidden = false;
  const pg = $('portrait').getContext('2d'); pg.clearRect(0, 0, 14, 16);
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
    const r = rand(), kind = r < .5 ? 'recruit' : r < .7 ? 'trader' : r < .85 ? 'hurt' : 'quest';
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
  $('ptext').textContent = (cave ? 'CAVE · ' : '') + (night ? 'NIGHT ' : 'DAY ') + G.day;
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
const beds = () => G.builds.filter(b => b.kind === 'tent').length + hutBeds();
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
  const tabs = [['bag', 'Bag'], ['tools', 'Tools'], ['weapons', 'Weapons'], ['items', 'Items'], ['build', 'Build'], ['treasure', 'Treasures'], ['camp', 'Community'], ['goals', 'Goals']].concat(atHut ? [['shop', 'Hut shop']] : []);
  if (!tabs.some(t => t[0] === tab)) tab = 'tools';
  $('menu').classList.remove('panel1');
  const TI = { bag: 'bag', tools: 'pick', weapons: 'machete', items: 'bandage', build: 'hammer', treasure: 'shovel', camp: 'crew', goals: 'lantern', shop: 'coins' };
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
  if (tab === 'treasure') {
    h = `<p><b>Relics ${Object.keys(G.relics).length}/${RELICS.length}.</b> Hidden in golden chests, sparkles on the ground, floating barrels and caves.</p>` + RELICS.map(r => G.relics[r.id] ? row(r.id, r.name, r.d, '', '') : row('data:', '???', 'Not found yet', '', '')).join('')
      + `<p><b>Abilities</b> (Q or ★ to use)</p>` + (ABILS.filter(a => G.abil[a.id]).map(a => row(a.id, a.name, `${a.d}. Recharge ${a.cd}s`, '', G.equip === a.id ? '<button class="btn" disabled>Equipped</button>' : `<button class="btn" data-eq="${a.id}">Equip</button>`)).join('') || '<p>None yet. Look for scrolls.</p>')
      + `<p><b>Blueprints</b></p>` + (BPS.filter(b => G.bps[b.id]).map(b => row(ITEMDEF['bp_' + b.id].ic, b.name, b.d, '', '')).join('') || '<p>None yet.</p>');
  }
  if (tab === 'items') h = ITEMS.map(t => row(t.spr, t.name, t.d, costHTML(t.cost), `<button class="btn" data-i="${t.id}" ${has(t.cost) ? '' : 'disabled'}>${t.id === 'stew' ? 'Cook & eat' : 'Craft'}</button>`)).join('')
    + row('i_band', `Use a bandage (${G.res.bandage})`, 'Heal 2 hearts now. Key: H', '', `<button class="btn" data-u="1" ${G.res.bandage > 0 && G.p.hp < G.p.max ? '' : 'disabled'}>Use</button>`)
    + row('i_food', `Eat food (${G.res.food})`, 'Heal 1 heart. Key: F', '', `<button class="btn" data-e="1" ${G.res.food > 0 && G.p.hp < G.p.max ? '' : 'disabled'}>Eat</button>`);
  if (tab === 'build') h = fenceRow(row) + `<p>Builder mode hides you and gives you a cursor: move it with WASD, the mouse or by dragging, and place with Space, a click or A. Build right up against anything. Keys 1-9 switch pieces, 0 demolishes, B or Esc to exit. ${G.p.layer ? 'Underground you can only place torches.' : ''}</p>` + BUILDS.map(b => { const lock = b.bp && !G.bps[b.id]; return row(buildIcon(b), b.name, lock ? 'Find its blueprint as secret loot' : b.d, costHTML(b.cost), `<button class="btn" data-b="${b.id}" ${!lock && (!G.p.layer || b.cave) ? '' : 'disabled'}>${lock ? 'Locked' : 'Build'}</button>`); }).join('');
  if (tab === 'camp') {
    const fed = G.members.length;
    h = `<p>${G.members.length} of ${beds()} tent beds used. Each member eats 1 food every morning (you have ${G.res.food}). Build tents to take in more survivors.</p>`
      + (G.members.length ? G.members.map(m => row(ROLES[m.role].spr, m.name, ROLES[m.role].d, `<small>Health ${m.hp}/${m.max}</small>`, `<button class="btn" data-x="${G.members.indexOf(m)}">Send away</button>`)).join('') : '<p><b>No one has joined yet.</b> Look for people with a speech bubble out on the island.</p>')
      + (G.x.dog ? row(PIU.dog, esc(dogName()), 'Your dog: barks at zombies in the dark, bites the close ones and digs up finds in the daytime', `<small>Pets ${G.x.dog.pets || 0} · finds ${G.x.dog.dug || 0}</small>`, '<button class="btn" data-dogname="1">Rename</button>') : '');
  }
  if (tab === 'goals') h = goalsHTML();
  if (tab === 'shop') h = `<p>Coins: <b>${G.res.coins}</b></p>` + hutUpHTML() + SHOPUP.map(([k, n, d]) => row('coin', n, d, `<span class="cost"><span class="${G.res.coins >= G.prices[k] ? '' : 'no'}">${img(IC.coins)}${G.prices[k]}</span></span>`, `<button class="btn" data-s="${k}" ${G.res.coins >= G.prices[k] ? '' : 'disabled'}>Buy</button>`)).join('');
  $('menubody').innerHTML = `<div class="recipes">${h}</div>`; $('menubody').querySelector('[data-fence]')?.addEventListener('click', fenceUp);
  const B = $('menubody');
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
  talking = npc; paused = true; $('talk').hidden = false;
  const pg = $('portrait').getContext('2d'); pg.clearRect(0, 0, 14, 16); const s = S[npc.spr]; pg.drawImage(s.img, Math.round((14 - s.o.w) / 2), 16 - s.o.h);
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
    const q = npc.quest; $('trole').textContent = 'Old islander';
    $('ttext').textContent = `"I need ${q.n} ${RNAME[q.k]} to patch up my shack before the next storm. I'll pay ${q.coins} coins and share a trick or two."`;
    opts.push([`Give ${q.n} ${RNAME[q.k]}`, G.res[q.k] >= q.n, () => {
      G.res[q.k] -= q.n; G.res.coins += q.coins; const bonus = rand() < .5 ? { scrap: 2 } : { bandage: 1 }; const b = gain(bonus);
      leave(`+${q.coins} coins, ${b}. "Bless you, captain."`); jingle(); }]);
    opts.push(['I\'ll come back', true, close]);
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
const dockAt = (x, y) => DOCK && x >= DOCK.x0 && x < DOCK.x1 && y >= DOCK.y0 && y < DOCK.y1;
function blockedSurface(x, y, who) {
  if (who.boat) return boatBlocked(x, y);
  if (x < 3 || y < 8 || x > WW - 3 || y > WH - 3) return true;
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
  coopRemoved(t);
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
  pay(b.cost); const L = G.p.layer; G.lastSpot = r.x + ',' + r.y;
  if (b.id === 'stake') addWall(r.x, r.y, 8, 8, 'stake', WALLHP.stake + G.wallBonus);
  else if (b.id === 'metal') addWall(r.x, r.y, 8, 8, 'metal', WALLHP.metal + G.wallBonus);
  else if (b.id === 'stone') addWall(r.x, r.y, 8, 8, 'stone', WALLHP.stone + G.wallBonus);
  else if (b.id === 'gate') addWall(r.x, r.y, 8, 8, 'gate', WALLHP.gate + G.wallBonus, 0, { gate: true });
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
const boatBlocked = (x, y) => x < 4 || y < 8 || x > WW - 4 || y > WH - 4 || tAt(x, y) >= 3 || dockAt(x, y);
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
  const tr = G.treasures.find(t => Math.hypot(t.x - p.x, t.y - p.y) < 14); if (toolDig(p, !!tr)) return;
  if (tr) { G.treasures.splice(G.treasures.indexOf(tr), 1); const c = 25 + (rand() * 25 | 0), s = 2 + (rand() * 3 | 0); G.res.coins += c; G.res.scrap += s; burst(p.x, p.y, '#ffd24a', 16, 40); jingle(); return toast(`Buried treasure! +${c} coins, +${s} scrap`); }
  const near = G.holes.find(h => Math.hypot(h.x - p.x, h.y - p.y) < 30);
  if (near) return toast('There is already a hole close by');
  const hx = Math.round(p.x), hy = Math.round(p.y + 4);
  const tx = Math.max(2, Math.min(CW - 3, Math.floor(hx / CS / CT))), ty = Math.max(2, Math.min(CH - 3, Math.floor(hy / CS / CT)));
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) CAVE[(ty + j) * CW + tx + i] = 0;
  G.holes.push({ x: hx, y: hy, cx: tx * CT + 4, cy: ty * CT + 6 });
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
    for (const d of [6, 10, 14]) { const x = p.x + p.fx * d, y = p.y + p.fy * d; if (tAt(x, y) >= 3 && !dockAt(x, y) && !blockedSurface(x, y, { x, y })) return { t: 'Go ashore', fn: () => goAshore(x, y) }; }
    if (G.tools.rod) return { t: p.fish > 0 ? 'Fishing…' : 'Fish (deep sea)', fn: () => { if (p.fish <= 0) { p.fish = 1.4 + rand() * 1.4; sfx(500, .08, 'triangle', .04); } } };
    return { t: 'Attack', fn: attack };
  }
  if (L === 1) {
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
  const sc = storyContext() || postContext() || templeContext(); if (sc) return sc;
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
  if (nd) { const n = nd.n, N = NODE[n.k];
    if (N.need && !G.tools[N.need]) return { t: 'Need a pickaxe', fn: attack };
    return { t: N.label, gather: 1, fn: () => toolJob(p, n.k === 'tree' && G.tools.axe ? 'hero_axe-chop' : n.k === 'rock' && G.tools.pick ? 'hero_pick-mine' : null, () => { if (n.hp <= 0) return; n.shake = .2; n.hp -= (n.k === 'tree' && G.tools.axe) || (n.k === 'rock' && G.relics.miner) ? 3 : 1; sfx(n.k === 'tree' ? 180 : 240, .06); coopNode(n);
      const drawn = fxNode(n); if (!drawn) burst(n.x, n.y + (n.k === 'tree' ? 6 : 0), n.k === 'tree' ? '#8a4e2b' : n.k === 'rock' ? '#9095a8' : '#4fa04a', 4, 20);
      if (n.hp <= 0) { const g = { ...N.give }; if (rand() < perkN('forage') * .35) for (const k in g) { g[k]++; break; } if (n.k === 'rock' && (n.rich || rand() < .25)) g.scrap = n.rich ? 1 + (rand() * 2 | 0) : 1; toast(gain(g)); if (n.k === 'tree' && !drawn) burst(n.x, n.y, '#3d8a43', 10, 35); } }) }; }
  if (G.tools.rod) { const wx = p.x + p.fx * 8, wy = p.y + p.fy * 8; if (tAt(wx, wy) <= 2 || (dockAt(p.x, p.y) && tAt(p.x + 7, p.y) <= 1)) return { t: p.fish > 0 ? 'Fishing…' : 'Fish', fn: () => { if (p.fish <= 0) { toolStart(p, 'hero_rod-cast'); fxAdd('plop', ...fxBob(p), { wait: .3 }); p.fish = 1.6 + rand() * 1.6; sfx(500, .08, 'triangle', .04); } } }; }
  if (!night && Math.hypot(p.x - HUTDOOR.x, p.y - HUTDOOR.y) < 9) return { t: 'Hut shop', fn: () => openMenu('shop') };
  if (!night && Math.hypot(p.x - FIRE.x, p.y - FIRE.y) < 13) return { t: 'Rest until dark', fn: () => { G.t = Math.max(G.t, G.dayLen - 4); toast('Night is coming...'); } };
  return { t: 'Attack', fn: attack };
}
function openArcade() {
  if (!window.Rally) return toast('The arcade is out of order');
  paused = true; stopBuild(); for (const k in keys) keys[k] = false; stick.on = false; stick.dx = stick.dy = 0; $('stick').style.display = 'none';
  sfx(660, .08, 'square', .04); sfx(990, .12, 'square', .04);
  Rally.open({ muted, onPrize: place => {
    if (place > 3) return 'No prize for 4th. Top 3 win coins.';
    if (G.arcadeDay === G.day) return 'You already won a prize today. Come back tomorrow (island time).';
    const c = [15, 8, 4][place - 1]; G.arcadeDay = G.day; G.res.coins += c; return `Prize: +${c} coins added to your camp purse!`; },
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
  const got = []; bg.items = bg.items.map(it => { const left = invAdd(it.id, it.n); if (left < it.n) got.push(`${it.n - left} ${iname(it.id)}`); return { id: it.id, n: left }; }).filter(it => it.n > 0);
  if (!bg.items.length) G.bags.splice(G.bags.indexOf(bg), 1);
  toast(got.length ? 'Picked up ' + got.join(', ') + (bg.items.length ? ' (bag full)' : '') : 'Your bag is full'); sfx(520, .1, 'square', .04, 150);
}
function mineTile(tx, ty) {
  const i = ty * CW + tx, t = CAVE[i]; G.p.mined = time; sfx(240, .06, 'square', .05);
  if (!fxMine(tx, ty, t, CHP[i] <= 1 || !!G.relics.miner)) burst(tx * CT + 4, ty * CT + 4, t === 2 ? '#ff9a2e' : t === 3 ? '#7fe0f0' : '#8d8a99', 4, 20);
  if (--CHP[i] > 0 && !G.relics.miner) return;
  CAVE[i] = 0; (G.x.mined = G.x.mined || []).push(i); const g = { stone: 1 }; if (t === 2) g.scrap = 1 + (rand() * 2 | 0); if (t === 3) { g.coins = 6 + (rand() * 6 | 0); if (rand() < .3) g.moon = 1; }
  toast(gain(g)); if (t === 3) jingle(); reveal();
}
function hurtZombie(z, dmg, dx, dy, d, kb = 7) {
  if (z.hp <= 0 || z.under > 0) return; if (coopGuest()) { coopHit(z, dmg, dx, dy); return; } dmg = weaponFx(z, dmg, dx, dy); if (dmg <= 0) { z.kx += dx * 2 / (d || 1); return; } dmg = xHit(z, dmg); if (dmg <= 0) return;
  z.hp -= dmg; z.flash = .12; hitFx(z, z.hp <= 0, dx, dy); const k = kb * (z.kbm ?? 1.35) / (d || 1); z.kx += dx * k; z.ky += dy * k; sfx(150, .08, 'square', .06, -60);
  if (z.layer === G.p.layer) burst(z.x, z.y - 6, fxTint(z), 4, 25);
  if (z.hp <= 0) { if (!G.noReward) { G.res.coins += Math.ceil(z.coin * (G.relics.lucky ? 1.5 : 1) * (1 + perkN('greed') * .25)); G.kills++; gainXP(xpOf(z), z.x, z.y - 22); } xKill(z);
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
  const msgs = [];
  for (const m of G.members.slice()) {
    if (G.res.food > 0) G.res.food--; else { G.members.splice(G.members.indexOf(m), 1); msgs.push(`${m.name} left: no food`); continue; }
    m.hp = Math.min(m.max, m.hp + 1);
    if (m.role === 'scav') { const pick = [{ wood: 3 }, { stone: 3 }, { fiber: 3 }, { scrap: 1 }, { food: 2 }, { coins: 6 }][rand() * 6 | 0]; msgs.push(`${m.name} found ${gain(pick).slice(1)}`); }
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
      for (const n of G.npcs.slice()) if (!n.isl && rand() < .4) { G.npcs.splice(G.npcs.indexOf(n), 1); addZombie('walker', n.x, n.y, true, 0, false); }
    }
  } else if (G.phase === 'night') {
    G.dark = 1; G.spawnT -= dt; G.nightT += dt;
    if (G.queue > 0 && G.spawnT <= 0) { spawnNight(); G.queue--; G.spawnT = Math.max(.7, 3 - G.day * .25) * (.6 + rand() * .8); }
    if (p.layer === 1 && rand() < dt / 9) { for (let i = 0; i < 20; i++) { const a = rand() * 6.28, x = p.x + Math.cos(a) * 70, y = p.y + Math.sin(a) * 70; if (!cSolidPx(x, y)) { addZombie('drowned', x, y, false, 1, true); break; } } }
    if (((G.queue === 0 && !G.zs.some(z => z.night)) || G.nightT > (G.x.nightMax || 150)) && !xNightBusy()) { G.phase = 'dawn'; G.dawn = 0; G.day++; xDawn(); setTimeout(autosave, 0); if (G.day - 1 > best) { best = G.day - 1; try { localStorage.setItem('llh-best', best); } catch (e) {} } }
  } else if (G.phase === 'dawn') { G.dawn += dt; G.dark = Math.max(0, 1 - G.dawn / 3); if (G.dawn >= 3) sunrise(); }

  // player
  let mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + stick.dx + PAD.dx;
  let my = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + stick.dy + PAD.dy;
  const m = Math.hypot(mx, my);
  G.acd = Math.max(0, G.acd - dt); pendTick(); spearTick(dt); postsTick(); dangerTick(dt); storyTick(dt); logTick(dt); worldTick(dt);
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
    const sp = (p.boat ? (p.boat === 'sail' ? 115 : 72) * boatSpeed(p) * (G.relics.hat ? 1.4 : 1) : 50 * (G.relics.swift ? 1.25 : 1) * (p.slow > 0 ? .55 : 1) * (p.lava ? .7 : 1) * hungerSpeed() * (1 + perkN('swift') * .07)) * dt, nx = p.x + mx * sp, ny = p.y + my * sp;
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
  if (p.fish > 0 && p.boat) { p.fish -= dt; if (p.fish <= 0) { if (rand() < .12) rollLoot('flot'); else { const n = rand() < .4 ? 2 : 1; toast(gain({ food: n }) + ' (deep sea fish)'); sfx(800, .1, 'triangle', .05, 300); } } }
  else if (p.fish > 0) { p.fish -= dt; if (p.fish <= 0) { toolStart(p, 'hero_rod-reel'); fxAdd('splash', ...fxBob(p)); if (rand() < .75) { G.res.food++; toast('Caught a fish! +1 food'); sfx(800, .1, 'triangle', .05, 300); } else if (rand() < .5) { G.res.scrap++; toast('Fished up some scrap'); } else toast('It got away…'); } }
  G.ctx = context(); if (actPressed) G.ctx.fn(); actPressed = false;

  // people
  const humans = [p, ...G.members, ...coopHumans()];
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
    if (d > 2) { const s = Math.min(d, (G.phase === 'day' ? 24 : 30) * dt); const nx = mb.x + dx / d * s, ny = mb.y + dy / d * s; if (tAt(nx, ny) >= 3) { mb.x = nx; mb.y = ny; } mb.face = dx > 0 ? 1 : -1; mb.moving = (mb.moving || 0) + dt; } else mb.moving = 0;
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
    if (z.ai && zAI(z, dt, humans, far)) continue;
    if (z.stun > 0) { z.stun -= dt; z.x += kxs; z.y += kys; if (z.layer === G.p.layer && rand() < dt * 8) G.parts.push({ x: z.x + (rand() - .5) * 6, y: z.y - 13, vx: 0, vy: -8, life: .3, col: '#ffd24a', layer: z.layer }); continue; }
    let tgt = null, td = z.wander && G.phase === 'day' ? 70 : 230;
    for (const h of humans) { if ((h === p ? p.layer : h.layer || 0) !== z.layer) continue; const d = Math.hypot(h.x - z.x, h.y - z.y); if (d < td) { td = d; tgt = h; } }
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
      else if (!(tgt.inv > 0)) { if (V2[z.type + '_attack']) { z._adx = tgt.x - z.x; z._ady = tgt.y - z.y; v2play(z, z.type + '_attack'); } tgt.hp -= z.dmg; tgt.inv = 1; z.cd = 1.2; dmgNum(tgt.x, tgt.y - 14, z.dmg, '#ff8a8a'); if (tgt.hp <= 0) { G.members.splice(G.members.indexOf(tgt), 1); toast(`${tgt.name} was killed by the horde`); } }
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
    templeCave(L); hitDraw(L); drawZombies(L, 1); drawPlayer(L);
    L.sort((a, b) => a[0] - b[0]).forEach(f => f[1]());
    for (const q of G.parts) if (q.layer === 1) px(q.x, q.y, q.col);
    bossFx(1);
    const bobY = Math.floor(time * 2) % 2;
    for (const c of G.cchests) if (vis(c.x, c.y)) at('b_ex', c.x, c.y - 12 - bobY);
    drawShots(1); drawFx(1); xDrawTop(1); drawCursor();
    ctx.restore();
    const lights = [[p.x, p.y - 6, (G.tools.lantern ? 56 : 30) * (G.relics.owl ? 1.5 : 1)], ...(G.flare && G.flare.layer === 1 ? [[G.flare.x, G.flare.y, 40]] : []), ...(G.build ? [[G.cur.x, G.cur.y, 26]] : []), ...G.holes.map(h => [h.cx, h.cy - 6, 20]), ...G.builds.filter(b => b.layer === 1).map(b => [b.x + 4, b.y, 34]), ...caveLights()];
    templeLights(lights); darkness(.93, lights, ox, oy);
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
      if (s.kind === 'vpost') L.push([s.y + 8, () => drawFence(s, st) || wBox('vpost' + st, s.x, s.y) || ctx.drawImage(VPOST[st], s.x - 1, s.y - 3)]);
      else if (s.kind === 'metal') L.push([s.y + 8, () => wBox('metal' + st, s.x, s.y) || ctx.drawImage(STONEW[st], s.x - 1, s.y - 3)]);
      else if (s.kind === 'stone') L.push([s.y + 8, () => wBox('swall' + st, s.x, s.y) || ctx.drawImage(STONEW[st], s.x - 1, s.y - 3)]);
      else if (s.kind === 'gate') L.push([s.y + 8, () => ctx.drawImage(GATEB[st], s.x - 1, s.y - 3)]);
      else if (s.kind === 'stake') L.push([s.y + 8, () => at('f' + st, s.x, s.y - 2)]);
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
    for (const f of G.flot) if (vis(f.x, f.y)) { const bob = Math.floor(time * 1.5 + f.ph) % 2; ctx.drawImage(P.barrel, Math.round(f.x - 4), Math.round(f.y - 4 + bob)); px(f.x - 5, f.y + 2, '#eef9fb'); px(f.x + 4, f.y + 2, '#eef9fb'); }
    if (G.boat && vis(G.boat.x, G.boat.y)) L.push([G.boat.y, () => drawBoat(G.boat.x, G.boat.y, G.boat.k, G.boat.face, null)]);
    L.push([O.y + 169, () => at('torch', O.x + 55, O.y + 164)], [O.y + 169, () => at('torch', O.x + 72, O.y + 164)]);
    L.push([FIRE.y + 1, () => { at('fire', O.x + 58, O.y + 128); at('flame' + (Math.floor(time * 6) % 2), O.x + 56, O.y + 123); }]);
    propGrid.query(camX - 30, camY - 30, camX + VW + 30, camY + VH + 60, o => L.push([o.b, () => { if (o.k.startsWith('palm')) swayAt(o.k, o.x, o.y, 1.25); else at(o.k, o.x, o.y); if (o.k === 'arcade') arcScreen(); else if (o.k === 'casino') casScreen(); }]));
    nodeGrid.query(camX - 20, camY - 20, camX + VW + 20, camY + VH + 30, n => {
      const sh = n.shake > 0 ? (Math.floor(time * 40) % 2 ? 1 : -1) : 0;
      if (n.k === 'tree') L.push([n.y + 12, () => { WTV = n; n.hp > 0 ? swayAt(n.sk || 'tree', n.x + sh, n.y, 1) : at('stump', n.x, n.y + 9); WTV = null; }]);
      else if (n.hp > 0 && NODE[n.k].spr) L.push([n.y + 3, () => n.k === 'coconut' ? swayAt(NODE[n.k].spr, n.x + sh, n.y, 1.25) : at(NODE[n.k].spr, n.x + sh, n.y)]);
      else if (n.hp > 0 && (n.k === 'fiber' || n.k === 'berry')) L.push([n.y + 3, () => swayAt(n.k === 'fiber' ? 'fibergrass' : 'berry', n.x + sh - (n.k === 'fiber' ? 3 : 0), n.y, n.k === 'fiber' ? 1.6 : .7)]);
      else if (n.hp > 0) L.push([n.y + 3, () => at(n.k === 'rock' ? 'bigrock' : n.k === 'fiber' ? 'fibergrass' : n.k, n.x + sh - (n.k === 'rock' ? 5 : n.k === 'fiber' ? 3 : n.k === 'pebble' ? 2 : 0), n.y - (n.k === 'rock' ? 3 : 0))]);
    });
    for (const c of G.crates) if (vis(c.x, c.y)) L.push([c.y + 8, () => at('crate', c.x, c.y)]);
    for (const n of G.npcs) if (vis(n.x, n.y)) L.push([n.y, () => { if (!(n.spr === 'elder' && drawElder(n)) && !castDraw(n, n.spr, n.x, n.y)) feet8(n.spr, n.x, n.y, heading(n)); }]);
    for (const m of G.members) if (!m.aboard && vis(m.x, m.y)) L.push([m.y, () => { if (m.inv > 0 && Math.floor(time * 20) % 2) return; if (castDraw(m, ROLES[m.role].spr, m.x, m.y)) return; feet8(ROLES[m.role].spr, m.x, m.y - (m.moving ? Math.floor(m.moving * 8) % 2 : 0), heading(m)); }]);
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
    for (const n of G.npcs) if (vis(n.x, n.y)) at(n.kind === 'hurt' ? 'b_heart' : 'b_ex', n.x - 4, n.y - 26 - bobY);
    if (!night && Math.hypot(p.x - HUTDOOR.x, p.y - HUTDOOR.y) < 22) at('coin', HUTDOOR.x - 2, HUTDOOR.y + 1 - bobY);
    drawCursor();
    ctx.restore();
    { const t0 = performance.now(); atmosphere(ox, oy); PROF.atm += performance.now() - t0; }
    if (G.dark > 0) {
      const fl = Math.sin(time * 9) * 1.2;
      const lights = [[FIRE.x, FIRE.y - 4, 44 + fl * 1.5, 'fire'], [O.x + 55, O.y + 162, 20 + fl, 'fire'], [O.x + 72, O.y + 162, 20 - fl, 'fire'], [p.x, p.y - 6, (G.tools.lantern ? 50 : 20) * (G.relics.owl ? 1.6 : 1), G.tools.lantern ? 'warm' : null]];
      for (const b of G.builds) if (b.layer === 0 && (b.kind === 'torch' || b.kind === 'tower' || b.kind === 'bonfire')) lights.push([b.x + (b.kind === 'bonfire' ? 8 : 4), b.y + (b.kind === 'bonfire' ? 6 : 0), b.kind === 'torch' ? 30 + fl : b.kind === 'bonfire' ? 58 + fl * 1.5 : 18, b.kind === 'tower' ? 'warm' : 'fire']);
      for (const s of ISLES) if (s.lh) lights.push([s.lh.x, s.lh.y - 43, 54 + fl, 'warm'], [s.lh.x + Math.cos(time) * 60, s.lh.y - 30 + Math.sin(time) * 30, 24, 'white']);
      lights.push([ARC.x, ARC.y - 12, 22 + fl, 'arc'], [CAS.x, CAS.y - 12, 22 - fl, 'cas']);
      if (G.flare && G.flare.layer === 0) lights.push([G.flare.x, G.flare.y, 48 + fl * 2, 'red']);
      if (G.build) lights.push([G.cur.x, G.cur.y, 32, 'white']);
      xLights(lights, fl);
      darkness(nightAlpha() * G.dark, lights, ox, oy);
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
    members: G.members.map(m => [m.name, m.role, m.infected ? 1 : 0, m.hp, { cid: m.cid, lv: m.lv, xp: Math.round(m.xp || 0), post: m.post, follow: m.follow }]), rally: rallyRecs(), x: xSave() };
}
function autosave() { if (G && running && !G.visit && window.Account?.online) { const sv = homeSave(); if (sv) { Account.save(sv); if (!coopGuest()) postScore(sv); } } else if (window.LLH_STANDALONE) localSave(); }
function applySave(sv) {
  start(sv.day || 1, sv.carry);
  G.kills = sv.kills || 0; G.arcadeDay = sv.arcadeDay || 0;
  for (const [kind, x, y, layer, hp] of sv.walls || []) if (WALLHP[kind]) { const w = addWall(x, y, 8, 8, kind, WALLHP[kind] + G.wallBonus, layer || 0, kind === 'gate' ? { gate: true } : {}); if (hp != null) w.hp = Math.max(0, Math.min(w.max, hp)); }
  for (const [kind, x, y, w, h, layer] of sv.builds || []) { const o = { kind, x, y, w, h, layer: layer || 0, hp: buildHP(kind), cd: 0, ht: 0 }; G.builds.push(o); buildGrid.add(o, x, y, x + w - 1, y + h - 1);
    if (kind === 'plot') for (const [dx, dy] of [[0, 2], [12, 2], [0, 13], [12, 13]]) G.cells.push({ x: x + dx, y: y + dy, st: 0, g: 0 }); }
  for (const [name, role, inf, mhp, ex] of sv.members || []) if (ROLES[role]) G.members.push({ cid: ex && PPL[ex.cid] ? ex.cid : undefined, lv: ex?.lv || 1, xp: ex?.xp || 0, post: ex?.post || null, follow: ex?.follow || 0, name, role, x: FIRE.x + (Math.random() - .5) * 30, y: FIRE.y + 8 + Math.random() * 8, hp: Math.max(1, mhp || 4), max: 4, cd: 0, face: 1, infected: !!inf, tx: FIRE.x, ty: FIRE.y, wt: 0 });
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

// ---- x_a_base.js ----
// ================= extensions: helpers, settings, new art =================
function seeded(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let RS0 = null;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = (tag, attrs = {}, parent) => { const e = document.createElement(tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k]; else e.setAttribute(k, attrs[k]); } if (parent) parent.appendChild(e); return e; };
const XT = {}; // test hooks

// ---- settings (kept on this device) ----
const SET = { music: 1, sfx: 1, shake: true, nums: true, shadows: true, flash: true, touch: 'm', lefty: false };
try { Object.assign(SET, JSON.parse(localStorage.getItem('llh-settings') || '{}')); } catch (e) {}
function applySet() { document.body.dataset.tsize = SET.touch; document.body.classList.toggle('lefty', !!SET.lefty); if (window.Music && !muted) Music.volume = SET.music; }
function saveSet() { try { localStorage.setItem('llh-settings', JSON.stringify(SET)); } catch (e) {} applySet(); }
applySet();

// ---- sprites ----
Object.assign(PC, { a: '#4f5f80', f: '#9cc47f', h: '#86b9a9', i: '#e8ecff', I: '#9fd3f0', j: '#5b4b55', q: '#c9ccd6', u: '#b84545', v: '#3a3646', x: '#ff6a2e', z: '#6aa84f', A: '#d6e06a', C: '#25643a' });
function decodeMap(o, map) {
  const c = document.createElement('canvas'); c.width = o.w; c.height = o.h;
  const g = c.getContext('2d'), im = g.createImageData(o.w, o.h), eyes = [];
  o.d.split('|').forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch === '.') continue;
    const col = map[ch] || A.pal[A.CH.indexOf(ch)], v = hex(col), p = (y * o.w + x) * 4; if (col === '#e5484d') eyes.push([x, y]);
    im.data[p] = v[0]; im.data[p + 1] = v[1]; im.data[p + 2] = v[2]; im.data[p + 3] = 255; } });
  g.putImageData(im, 0, 0); c.eyes = eyes; return c;
}
const whiteOf = c => mk(c.width, c.height, g => { g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); });
function addSpr(k, img, ox = -1, oy = -1) { S[k] = { o: { ox, oy, w: img.width, h: img.height }, img, white: whiteOf(img) }; S[k].flip = flipped(img); S[k].wflip = flipped(S[k].white); }
function scaleUp(c, n) {
  const o = mk(c.width * n, c.height * n, g => { g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, c.width * n, c.height * n); });
  o.eyes = []; for (const [x, y] of c.eyes || []) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) o.eyes.push([x * n + i, y * n + j]); return o;
}
const recol = (k, map) => decodeMap(A.s[k], map);
// zombie variants (walker: 9 skin, a shade, c shirt, d shirt shade, e trousers · drowned: f hair, g skin, h shade, i shirt, j shade · bloater: k skin, l spots)
addSpr('climber', recol('walker', { 9: '#a99bc4', a: '#7c6f9a', c: '#5b4b55', d: '#3b3040', e: '#3b4466' }));
addSpr('burrower', recol('walker', { 9: '#c09a6a', a: '#8a6440', c: '#6b3a22', d: '#4a2a18', e: '#5b4a3e' }));
addSpr('spitter', recol('bloater', { k: '#d6e06a', l: '#8fb03a' }));
addSpr('frost', recol('walker', { 9: '#bfe3f5', a: '#8cc3e0', c: '#e8ecff', d: '#a8bcd8', e: '#4f6f9f' }));
addSpr('magma', recol('walker', { 9: '#5b4b55', a: '#ff9a2e', c: '#3a2e2a', d: '#ff6a2e', e: '#3a2e2a' }));
addSpr('creeper', recol('walker', { 9: '#6fbf4a', a: '#3d8a43', c: '#25643a', d: '#4fa04a', e: '#3f7d4a' }));
addSpr('sailor', recol('drowned', { i: '#f4f1d8', j: '#3b4466', f: '#3b4466', e: '#2a6fb0' }));
addSpr('ghost', recol('walker', { 9: '#e8ecff', a: '#b8c4e8', c: '#d8e0f8', d: '#aab4d8', e: '#c8d0f0' }));
addSpr('crab', recol('walker', { 9: '#ff8a5a', a: '#d9603a', c: '#f3dc9e', d: '#e3c47f', e: '#2a6fb0' }));
{ const k = scaleUp(recol('drowned', { g: '#5f9586', h: '#3f6f66', i: '#6a4c99', j: '#8e6bbf', f: '#25643a' }), 2);
  const g = k.getContext('2d'); g.fillStyle = '#2b2a33'; g.fillRect(4, 0, 14, 5); g.fillStyle = '#ffd24a'; for (const x of [5, 9, 13]) g.fillRect(x, 0, 3, 4); g.fillRect(5, 2, 11, 2); g.fillStyle = '#e5484d'; g.fillRect(10, 2, 1, 1);
  addSpr('king', k); }
addSpr('hive', scaleUp(recol('bloater', { k: '#9b6bd6', l: '#6a4c99', e: '#3b3040' }), 2));
addSpr('captain', scaleUp(recol('drowned', { i: '#b84545', j: '#8a3030', f: '#2b2a33', e: '#2b2a33' }), 2));
addSpr('stalker', mk(16, 26, () => {}), -1, -1); // stand-in; the Shadow Stalker draws from its own sheets
addSpr('medic', recol('guard', { V: '#f4f1d8', W: '#e5484d', 5: '#e5484d' }));
// tree skins
const TSKIN = { frost: ['snowtree', { m: '#eef3fa', n: '#c9d8ea', o: '#8fa8c4' }], iron: ['ashtree', { m: '#7c7886', n: '#5c5868', o: '#3e3a4a', p: '#3a2e2a', q: '#2b2420' }],
  light: ['ghosttree', { m: '#8e7fa8', n: '#6a5a88', o: '#4a3c66' }], jungle: ['jtree', { m: '#4fa04a', n: '#2f7a3a', o: '#1d5a30' }], palm: ['bananatree', { m: '#7fcf52' }], reef: ['windtree', { m: '#8fa65a' }] };
for (const k in TSKIN) addSpr(TSKIN[k][0], recol('tree', TSKIN[k][1]), A.s.tree.ox, A.s.tree.oy);
// resource nodes and their items
const NP = {
  coconut: ['..g.g..', '.gGgGg.', 'gG.b.Gg', '...b...', '.mmbmm.', 'mbmmmbm', '.mm.mm.'],
  ice: ['...c...', '..cwc..', '.Icwc..', '.IcwcI.', 'IIcwcIc', 'IcccIcc'],
  obsidian: ['...k...', '..kpk..', '.kkpkk.', 'kkpkkpk', 'kkkkkkk', '.vvvvv.'],
  glyph: ['.ssss.', 'sSyySs', 'sSySSs', 'sSyySs', 'sSSySs', 'sSyySs', 'ssssss'],
  salvage: ['..b.....', '.bll..s.', 'bltlb.ss', 'lllbbsSs', '.bbbbss.'],
  lily: ['.c...c.', 'cwc.cwc', '.cwcwc.', '..cwc..', '...g...', '..gg...', '.g.....'],
};
const NODEX = {
  coconut: { hp: 1, label: 'Shake down coconuts', give: { coconut: 2 }, isle: 'palm' },
  ice: { hp: 3, block: [5, 3, 0], label: 'Mine ice', give: { ice: 2 }, need: 'pick', isle: 'frost' },
  obsidian: { hp: 4, block: [5, 3, 0], label: 'Mine obsidian', give: { obsidian: 2 }, need: 'pick', isle: 'iron' },
  glyph: { hp: 3, block: [5, 3, 0], label: 'Chip the glyph stone', give: { glyph: 1 }, need: 'pick', isle: 'jungle' },
  salvage: { hp: 2, label: 'Salvage the wreckage', give: { brass: 1, wood: 1 }, isle: 'reef' },
  lily: { hp: 1, label: 'Pick a spirit lily', give: { lily: 1 }, isle: 'light' },
};
const XRES = { coconut: ['Coconut', 'Use to eat: heals 2 hearts'], ice: ['Ice crystal', 'Cold as the Frostfang wind. Used to light its beacon and for upgrades'], obsidian: ['Obsidian', 'Volcanic glass from Ironback. Used for beacons and weapon upgrades'],
  glyph: ['Glyph shard', 'Carved stone from the Mangrove ruins'], brass: ['Brass fitting', 'Salvage from the wrecks of the reef'], lily: ['Spirit lily', 'A pale flower that glows at night on Lighthouse Rock'] };
for (const k in NP) { const c = pat(NP[k]); PI['n_' + k] = c; PIU['n_' + k] = c.toDataURL(); regS('n_' + k, c, -Math.floor(c.width / 2), -c.height + 3); NODE[k] = { ...NODEX[k], spr: 'n_' + k }; }
for (const k in XRES) ITEMDEF[k] = { n: XRES[k][0], d: XRES[k][1], ic: PIU['n_' + (k === 'brass' ? 'salvage' : k)] };
// landmarks and camp buildings
const XP = {
  beacon: pat(['tttttttttttt', 'blllllllllll', '.bbbbbbbbbb.', '...SSSSSS...', '...SsSSsS...', '...SSSSSS...', '...SSsSSS...', '...SSSSsS...', '...SsSSSS...', '..SSSSSSSS..', '.SSSsSSSSsS.', 'SSSSSSSSSSSS', 'ssssssssssss']),
  pyre: pat(['.....bb.....', '....bltb....', '...bltltb...', '..bltltltb..', '.bltltltltb.', 'bltltltltltb', 'ssssssssssss', 'sSsSsSsSsSss']),
  board: pat(['tlllllllllllt', 'lbbbbbbbbbbbl', 'lbeeebbeeebbl', 'lbeeebbeeebbl', 'lbbbbbbeeebbl', 'lbeeebbeeebbl', 'lbeeebbbbbbbl', 'tlllllllllllt', '.b.........b.', '.b.........b.', '.b.........b.']),
  stash: pat(['.lllllllllll.', 'ltttttttttttl', 'lbbbbbyybbbbl', 'bbbbbbyybbbbb', 'blllllllllllb', 'blllllllllllb', 'bbbbbbbbbbbbb']),
  stash2: pat(['.SSSSSSSSSSS.', 'SqqqqqqqqqqqS', 'SsssssyysssSS', 'ssssssyysssss', 'slllllllllllS', 'slllllllllllS', 'sssssssssssss']),
  tiki: pat(['.lll.', 'lyyyl', 'lkykl', 'lllll', '.rrr.', 'lwlwl', 'lllll', '.lll.', '.lll.', '.lll.']),
  spire: pat(['..c..', '..c..', '.cwc.', '.cwI.', '.cwI.', 'IcwII', 'IcwcI', 'IIIII']),
  pillar: pat(['ssssss', 'sSSSSs', 'sSyySs', 'sSySSs', 'sSyySs', 'sSSySs', 'sSSSSs', 'sSyySs', 'sSSSSs', 'ssssss']),
  pillarOn: pat(['ssssss', 'sSSSSs', 'sScwSs', 'sScSSs', 'sScwSs', 'sSScSs', 'sSSSSs', 'sScwSs', 'sSSSSs', 'ssssss']),
  pillarHi: pat(['ssssss', 'sSSSSs', 'sSyySs', 'sSyySs', 'sSyySs', 'sSyySs', 'sSSSSs', 'sSyySs', 'sSSSSs', 'ssssss']),
  grave: pat(['.SSS.', 'SsssS', 'SsksS', 'SkkkS', 'SsksS', 'SsssS', 'sssss']),
};
XP.workshop = outl(mk(28, 24, g => {
  R(g, '#8f522b', 2, 0, 24, 2); R(g, '#a35f2e', 0, 2, 28, 5); R(g, '#c9803f', 0, 2, 28, 1); R(g, '#6b3a22', 0, 6, 28, 1);
  R(g, '#c9803f', 2, 7, 24, 13); for (let x = 2; x < 26; x += 4) R(g, '#a35f2e', x, 7, 1, 13);
  R(g, '#3a2e2a', 9, 10, 10, 10); R(g, '#5b4a3e', 9, 10, 10, 1);
  R(g, '#6a6778', 11, 15, 6, 2); R(g, '#8d8a99', 10, 14, 8, 1); R(g, '#4f4b5c', 13, 17, 2, 3); R(g, '#ff9a2e', 4, 16, 3, 2); R(g, '#ffd24a', 5, 15, 1, 1);
  R(g, '#8d8a99', 0, 20, 28, 4); R(g, '#b0adbb', 0, 20, 28, 1);
  R(g, '#e8edf2', 21, 9, 4, 1); R(g, '#8f522b', 22, 10, 1, 4);
}));
XP.ship = outl(mk(64, 44, g => {
  R(g, '#8f522b', 30, 2, 2, 30); R(g, '#8f522b', 14, 8, 2, 24); R(g, '#8f522b', 46, 10, 2, 22);
  for (const [x, y, w, h] of [[20, 4, 22, 22], [6, 10, 18, 16], [38, 12, 18, 14]]) { R(g, '#f4f1d8', x, y, w, h); R(g, '#d9d4b4', x, y + h - 3, w, 3); }
  R(g, '#e5484d', 32, 0, 8, 4); R(g, '#e5484d', 25, 12, 12, 2);
  R(g, '#6b3a22', 0, 30, 64, 4); R(g, '#a35f2e', 2, 34, 60, 5); R(g, '#8f522b', 6, 39, 52, 4); R(g, '#c9803f', 2, 34, 60, 1);
  for (let x = 8; x < 58; x += 8) R(g, '#2b2a33', x, 36, 3, 2);
}));
for (const k in XP) regS('x_' + k, XP[k], -Math.floor(XP[k].width / 2), -XP[k].height + 2);
// tiny pixel digits for damage numbers
const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001010010', '111101111101111', '111101111001111'];
function drawNum(n, x, y, col) {
  const s = String(n), w = s.length * 4 - 1; x = Math.round(x - w / 2); y = Math.round(y);
  ctx.fillStyle = '#2b2a33'; for (let k = 0; k < s.length; k++) { const d = DIG[+s[k]]; if (!d) continue; for (let i = 0; i < 15; i++) if (d[i] === '1') ctx.fillRect(x + k * 4 + i % 3 - 1, y + (i / 3 | 0) - 1, 3, 3); }
  ctx.fillStyle = col; for (let k = 0; k < s.length; k++) { const d = DIG[+s[k]]; if (!d) continue; for (let i = 0; i < 15; i++) if (d[i] === '1') ctx.fillRect(x + k * 4 + i % 3, y + (i / 3 | 0), 1, 1); }
}
// the artifact carries the world, cave and effect sprites in one file (art-pack.js, made by site_tools/make_pack.py); the website has them one by one
function artURL(p) { return (window.ARTPACK && window.ARTPACK[p]) || p; }

// ---- x_ab_turn.js ----
// ================= 8 facing directions for people and zombies =================
// The art is drawn facing the camera. The side, three-quarter and back views are made from it:
// the face rows are repainted (hair over the face for the back, one eye at the front edge for the side).
// Directions: 0 east, 1 south-east, 2 south, 3 south-west, 4 west, 5 north-west, 6 north, 7 north-east.
const DIR8 = [['e', 0], ['se', 0], [null, 0], ['se', 1], ['e', 1], ['ne', 1], ['n', 0], ['ne', 0]];
const OUTC = 0xff332a2b; // #2b2a33 as little-endian RGBA
function turnImg(src, v) {
  const w = src.width, h = src.height, g0 = src.getContext ? src.getContext('2d') : null;
  const c = mk(w, h, g => g.drawImage(src, 0, 0)), g = c.getContext('2d'), im = g.getImageData(0, 0, w, h), px32 = new Uint32Array(im.data.buffer);
  // big bosses are the small art drawn at 2x: work on the small grid
  const k = w % 2 === 0 && h % 2 === 0 && w >= 24 && h >= 28 ? 2 : 1;
  const W = w / k, H = h / k, at = (x, y) => px32[y * k * w + x * k];
  const put = (x, y, col) => { for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) px32[(y * k + j) * w + x * k + i] = col; };
  const eyeRow = H === 15 ? 3 : 4;
  const span = y => { let L = -1, R = -1; for (let x = 0; x < W; x++) if (at(x, y) === OUTC) { if (L < 0) L = x; R = x; } return R - L > 2 ? [L + 1, R - 1] : null; };
  const most = (rows, skip) => { const n = new Map(); for (const y of rows) { const s = y >= 0 && span(y); if (!s) continue; for (let x = s[0]; x <= s[1]; x++) { const q = at(x, y); if (q >>> 24 && q !== OUTC && q !== skip) n.set(q, (n.get(q) || 0) + 1); } }
    let b = null, bn = 0; for (const [q, m] of n) if (m > bn) { b = q; bn = m; } return b; };
  const skin = most([eyeRow + 1]) ?? OUTC, hair = most([eyeRow - 3, eyeRow - 2, eyeRow - 1]) ?? OUTC;
  let eye = OUTC; { const s = span(eyeRow); if (s) for (let x = s[0]; x <= s[1]; x++) { const q = at(x, eyeRow); if (q !== skin && q !== hair && q >>> 24) { eye = q; break; } } }
  for (let y = eyeRow - 1; y <= eyeRow + 1; y++) {
    const s = span(y); if (!s) continue; const [a, b] = s, n = b - a + 1, old = []; for (let x = a; x <= b; x++) old.push(at(x, y));
    for (let i = 0; i < n; i++) {
      let col = old[i];
      if (v === 'n' || v === 'ne') col = (v === 'ne' && i >= n - 2) ? skin : hair;
      else if (v === 'e') col = i < Math.floor(n * .4) ? hair : (y === eyeRow && i === n - 2) ? eye : skin;
      else if (v === 'se') col = i === 0 ? (old[0] === skin ? skin : hair) : old[i - 1];
      put(a + i, y, col);
    }
  }
  // a side step: show one leg forward when seen from the side
  if (v === 'e' || v === 'ne' || v === 'n') { /* legs read fine as they are at this size */ }
  g.putImageData(im, 0, 0);
  const eyes = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px32[y * w + x] === 0xff4d48e5) eyes.push([x, y]);
  c.eyes = (v === 'n' || v === 'ne') ? [] : eyes; return c;
}
function spr8(k, d) {
  const [v, f] = DIR8[d] || DIR8[2]; if (!v || !S[k]) return [k, false];
  const key = k + '~' + v; if (!S[key]) { const b = S[k]; try { addSpr(key, turnImg(b.img, v), b.o.ox, b.o.oy); } catch (e) { return [k, f]; } }
  return [key, !!f];
}
// which of the 8 directions a heading points to, with a little stickiness so sprites don't flicker on the borders
function dir8(o, hx, hy) {
  if (!hx && !hy) return o._d ?? 2;
  const a = Math.atan2(hy, hx), cur = o._d;
  if (cur != null) { let df = a - cur * Math.PI / 4; df = Math.atan2(Math.sin(df), Math.cos(df)); if (Math.abs(df) < Math.PI / 8 + .17) return cur; }
  return (o._d = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8);
}
// heading from movement, for everyone whose code only tracks left/right
function heading(o) {
  if (o._lx == null) { o._lx = o.x; o._ly = o.y; o.hx = (o.face || 0) * .3; o.hy = 1; }
  const dx = o.x - o._lx, dy = o.y - o._ly, d = Math.hypot(dx, dy); o._lx = o.x; o._ly = o.y;
  if (d > .05 && d < 30) { o.hx = o.hx * .6 + dx / d * .4; o.hy = o.hy * .6 + dy / d * .4; }
  return dir8(o, o.hx, o.hy);
}
function feet8(k, x, y, d, white, clip) { const [key, f] = spr8(k, d); return feet(key, x, y, f, white, clip); }
// the player's own facing (from aim or movement)
const pdir = p => dir8(p, p.fx, p.fy);
const backDir = d => d === 5 || d === 6 || d === 7;
XT.turn = { spr8, dir8, turnImg, sheet(ks, z = 6) { const order = [2, 1, 0, 7, 6, 5, 4, 3], cw = 36;
  const c = mk(order.length * cw * z, ks.length * cw * z, g => { g.imageSmoothingEnabled = false; g.fillStyle = '#7a9a5a'; g.fillRect(0, 0, 1e4, 1e4);
    ks.forEach((k, r) => order.forEach((d, i) => { const [key, f] = spr8(k, d), s = S[key]; if (!s) return; const im = f ? s.flip : s.img; g.drawImage(im, (i * cw + (cw - im.width) / 2) * z, (r * cw + cw - im.height - 2) * z, im.width * z, im.height * z); })); });
  return c.toDataURL(); } };
// the current transform in world units per screen unit (without the canvas's RS pixel density)
function worldM() { const M = ctx.getTransform(); return new DOMMatrix([M.a / RS, M.b / RS, M.c / RS, M.d / RS, M.e / RS, M.f / RS]); }

// ---- x_ac_aim.js ----
// ================= aiming: point with the mouse or the right stick, attack any way you face =================
const AIM = { mt: -1e9, pt: -1e9, px: 0, py: 1, hold: 0 };
// mouse aim is on while the mouse is in use (moved in the last few seconds, or a button is held)
function aimMouse() { return SET.aim !== false && INPUT === 'kb' && mouse.on && (AIM.hold || performance.now() - AIM.mt < 6000); }
function aimPad() { return INPUT === 'pad' && performance.now() - AIM.pt < 250; }
function aimOn() { return !!G && !G.build && (aimPad() || aimMouse() || aimTouch()); }
function aimFace(p) {
  if (AS && G.ctx && G.ctx.gather && !G.build) { // holding A on a tree, rock or cave wall keeps chopping/mining
    if (AS.aim) { p.fx = AIM.tx; p.fy = AIM.ty; if (Math.abs(p.fx) > .2) p.face = p.fx > 0 ? 1 : -1; }
    const now = performance.now(); if (AS.aim || now - AS.t0 > 300) { AS.tap = false; if (now - (AS.g || 0) > 320) { AS.g = now; G.ctx.fn(); } }
    return; }
  if (AS && !AS.aim && G.ctx && G.ctx.fn === attack && performance.now() - AS.t0 > 300) { AS.tap = false; attack(); }
  if (aimTouch()) { p.fx = AIM.tx; p.fy = AIM.ty; if (Math.abs(p.fx) > .2) p.face = p.fx > 0 ? 1 : -1; attack(); return; }
  if (aimPad()) { p.fx = AIM.px; p.fy = AIM.py; }
  else if (aimMouse()) {
    const dx = camX + mouse.x - p.x, dy = camY + mouse.y - (p.y - 6), d = Math.hypot(dx, dy);
    if (d > 6) { p.fx = dx / d; p.fy = dy / d; if (Math.abs(p.fx) > .2) p.face = p.fx > 0 ? 1 : -1; }
  }
  // hold a mouse button to keep attacking (right button always attacks, left only when a zombie is in reach)
  if (AIM.hold === 2 || (AIM.hold === 1 && G.ctx && G.ctx.fn === attack)) attack();
}
// with manual aim, ranged shots go where you point, nudged onto a zombie that is almost in line
function aimAssist(W, cone) {
  const p = G.p; let best = null, bd = 1e9;
  for (const z of G.zs) { if (z.layer !== p.layer || z.hp <= 0) continue; const dx = z.x - p.x, dy = z.y - 5 - (p.y - 6), d = Math.hypot(dx, dy); if (d > W.range || d < 1) continue;
    if (p.layer === 1 && cSolidPx((z.x + p.x) / 2, (z.y + p.y) / 2 - 3)) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, (dx * p.fx + dy * p.fy) / d))); if (ang > cone) continue;
    const sc = d * (1 + ang * 3); if (sc < bd) { bd = sc; best = z; } }
  return best;
}
// with keys or touch, a swing turns you toward the closest zombie in reach if none is in front of you
function meleeTurn(W) {
  const p = G.p; let near = null, nd = 1e9;
  for (const z of G.zs) { if (z.layer !== p.layer || z.hp <= 0) continue; const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy); if (d > W.range) continue;
    if (d < 7 || (dx * p.fx + dy * p.fy) / d > W.arc) return; if (d < nd) { nd = d; near = z; } }
  if (near) { const dx = near.x - p.x, dy = near.y - p.y, d = Math.hypot(dx, dy) || 1; p.fx = dx / d; p.fy = dy / d; if (Math.abs(p.fx) > .2) p.face = p.fx > 0 ? 1 : -1; }
}
// a small aim mark ahead of you while aiming by hand
function drawAimMark(p) {
  if (!aimOn() || p.layer !== G.p.layer) return; const W = curWeapon(), r = W.type === 'Melee' ? 14 : 22, x = Math.round(p.x + p.fx * r), y = Math.round(p.y - 6 + p.fy * r);
  const col = W.type === 'Melee' ? 'rgba(255,243,176,.75)' : 'rgba(255,210,74,.9)'; px(x, y - 2, col); px(x, y + 2, col); px(x - 2, y, col); px(x + 2, y, col);
}
setTimeout(() => {
  const f = $('s_flash'); if (!f) return;
  const lab = el('label', { class: 'chk', html: '<input type="checkbox" id="s_aim"> Aim with the mouse (point to face, right-click to attack)' }); f.closest('label').after(lab);
  const box = $('s_aim'); box.checked = SET.aim !== false; box.onchange = e => { SET.aim = e.target.checked; saveSet(); };
}, 0);
// ---- the touch A button is a second stick: tap for the action, drag to attack that way ----
let AS = null;
const aimTouch = () => !!(AS && AS.aim);
const zInReach = r => { const p = G.p; return G.zs.some(z => z.layer === p.layer && z.hp > 0 && Math.hypot(z.x - p.x, z.y - p.y) < r); };
const ABTN = $('abtn'), AKNOB = el('i', { class: 'aknob', 'aria-hidden': 'true' }, ABTN);
function aKnob(dx, dy) { AKNOB.style.transform = dx || dy ? `translate(${dx}px,${dy}px)` : ''; ABTN.classList.toggle('aiming', !!(dx || dy)); }
function aDown(e) {
  if (AS) return; AS = { id: e.pointerId, x0: e.clientX, y0: e.clientY, aim: false, tap: true, t0: performance.now() };
  try { ABTN.setPointerCapture(e.pointerId); } catch (er) {}
  // in a fight a tap swings at once (turning to the closest zombie); other actions wait for the release, so a drag can still become aiming
  if (!G.build && G.ctx && G.ctx.fn === attack && curWeapon().type === 'Melee' && zInReach(18)) { attack(); AS.tap = false; }
}
ABTN.addEventListener('pointermove', e => {
  if (!AS || e.pointerId !== AS.id || !G || G.build) return;
  let dx = e.clientX - AS.x0, dy = e.clientY - AS.y0; const m = Math.hypot(dx, dy), lim = Math.max(26, ABTN.offsetWidth * .45);
  if (!AS.aim && m < 12) return;
  if (!AS.aim) { AS.aim = true; AS.tap = false; if (!G.x.tipAim) { G.x.tipAim = 1; toast('Aiming: you face and attack the way you drag'); } }
  AIM.tx = dx / m; AIM.ty = dy / m; if (m > lim) { dx *= lim / m; dy *= lim / m; } aKnob(dx, dy);
});
const aUp = e => { if (!AS || e.pointerId !== AS.id) return; if (AS.tap && running && !paused) actPressed = true; AS = null; aKnob(0, 0); };
ABTN.addEventListener('pointerup', aUp); ABTN.addEventListener('pointercancel', aUp); ABTN.addEventListener('lostpointercapture', aUp);
// first fight on a touch screen: say the A button can aim
let aTold = false;
setInterval(() => { if (aTold || !G || !running || paused || !document.body.classList.contains('touch') || G.x.tipAim || !G.ctx || G.ctx.fn !== attack) return; aTold = true; toast('Tip: drag the A button to aim your attacks'); }, 1000);
XT.aim = { as: () => AS && { ...AS, now: performance.now() }, touch: () => AS && { ...AS },  scr: (x, y) => { const r = cv.getBoundingClientRect(), s = camW2S(x, y); return [r.left + s[0], r.top + s[1]]; }, AIM, aimOn, aimAssist, meleeTurn, face: () => G && [G.p.fx, G.p.fy, pdir(G.p)] };

// ---- x_ad_v2.js ----
// ================= v2 character sprites: 8-direction sheets with real animation frames =================
// Rows top to bottom: S, SE, E, NE, N, NW, W, SW. Columns are frames. Each sheet's pivot is the feet.
// The art has twice the pixels of the world art, so each sprite pixel is half a world unit. The main canvas
// is drawn at RS (2) canvas pixels per world unit, so the new characters keep their detail at the old size.
const V2META = { // every sheet from the sprite handoff (v1-v9), then the bosses and new dead sculpted for this game
  'mother_float': { file: 'mother_float_sheet.png', fw: 112, fh: 128, n: 4, fps: 5, once: false, px: 56, py: 112 },
  'mother_cast': { file: 'mother_cast_sheet.png', fw: 112, fh: 128, n: 5, fps: 8, once: true, px: 56, py: 112 },
  'warden_idle': { file: 'warden_idle_sheet.png', fw: 96, fh: 96, n: 2, fps: 2, once: false, px: 48, py: 80 },
  'warden_walk': { file: 'warden_walk_sheet.png', fw: 96, fh: 96, n: 4, fps: 6, once: false, px: 48, py: 80 },
  'warden_attack': { file: 'warden_attack_sheet.png', fw: 96, fh: 96, n: 6, fps: 10, once: true, px: 48, py: 80 },
  'hound_idle': { file: 'hound_idle_sheet.png', fw: 56, fh: 48, n: 2, fps: 2, once: false, px: 28, py: 36 },
  'hound_walk': { file: 'hound_walk_sheet.png', fw: 56, fh: 48, n: 4, fps: 11, once: false, px: 28, py: 36 },
  'hound_attack': { file: 'hound_attack_sheet.png', fw: 56, fh: 48, n: 4, fps: 14, once: true, px: 28, py: 36, combat: {"active_frames": [3], "reach_px": 20} },
  'runner_idle': { file: 'runner_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 40 },
  'runner_walk': { file: 'runner_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 11, once: false, px: 24, py: 40 },
  'runner_attack': { file: 'runner_attack_sheet.png', fw: 48, fh: 48, n: 6, fps: 15, once: true, px: 24, py: 40, combat: {"active_frames": [4], "reach_px": 24} },
  'breaker_idle': { file: 'breaker_idle_sheet.png', fw: 80, fh: 80, n: 2, fps: 2, once: false, px: 40, py: 66 },
  'breaker_walk': { file: 'breaker_walk_sheet.png', fw: 80, fh: 80, n: 4, fps: 6, once: false, px: 40, py: 66 },
  'breaker_attack': { file: 'breaker_attack_sheet.png', fw: 80, fh: 80, n: 6, fps: 15, once: true, px: 40, py: 66, combat: {"active_frames": [4], "reach_px": 30} },
  'bomber_idle': { file: 'bomber_idle_sheet.png', fw: 56, fh: 56, n: 2, fps: 2, once: false, px: 28, py: 46 },
  'bomber_walk': { file: 'bomber_walk_sheet.png', fw: 56, fh: 56, n: 4, fps: 7, once: false, px: 28, py: 46 },
  'bomber_attack': { file: 'bomber_attack_sheet.png', fw: 56, fh: 56, n: 6, fps: 15, once: true, px: 28, py: 46, combat: {"active_frames": [4], "reach_px": 23} },
  'shield_idle': { file: 'shield_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 40 },
  'shield_walk': { file: 'shield_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 7, once: false, px: 24, py: 40 },
  'shield_attack': { file: 'shield_attack_sheet.png', fw: 48, fh: 48, n: 6, fps: 15, once: true, px: 24, py: 40, combat: {"active_frames": [4], "reach_px": 22} },
  'shieldless_idle': { file: 'shieldless_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 40 },
  'shieldless_walk': { file: 'shieldless_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 7, once: false, px: 24, py: 40 },
  'shieldless_attack': { file: 'shieldless_attack_sheet.png', fw: 48, fh: 48, n: 6, fps: 15, once: true, px: 24, py: 40, combat: {"active_frames": [4], "reach_px": 22} },
  'hero_idle': { file: 'hero_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'hero_walk': { file: 'hero_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'hero_armedidle': { file: 'hero_armedidle_sheet.png', fw: 64, fh: 64, n: 2, fps: 2, once: false, px: 32, py: 46 },
  'hero_armedwalk': { file: 'hero_armedwalk_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: false, px: 32, py: 46 },
  'hero_thrust': { file: 'hero_thrust_sheet.png', fw: 96, fh: 96, n: 6, fps: 12, once: true, px: 48, py: 62, combat: {"active_frames": [3, 4], "shape": "line from pivot along facing", "reach_px": 35, "width_px": 10} },
  'hero_sweep': { file: 'hero_sweep_sheet.png', fw: 96, fh: 96, n: 7, fps: 14, once: true, px: 48, py: 62, combat: {"active_frames": [3, 4], "shape": "half-circle in front of facing", "radius_px": 34} },
  'hero_spin': { file: 'hero_spin_sheet.png', fw: 96, fh: 96, n: 8, fps: 14, once: true, px: 48, py: 62, combat: {"active_frames": [3, 4, 5, 6], "shape": "full circle around pivot", "radius_px": 34} },
  'hero_throw': { file: 'hero_throw_sheet.png', fw: 96, fh: 96, n: 6, fps: 12, once: true, px: 48, py: 62, combat: {"spawn_projectile_on_frame": 4, "spawn_offset_px": {"forward": 14, "up": 24}, "projectile": "spearfly_fly_sheet.png", "suggested_speed_px_per_s": 240} },
  'spearfly_fly': { file: 'spearfly_fly_sheet.png', fw: 64, fh: 64, n: 2, fps: 10, once: false, px: 32, py: 32, combat: {"note": "pivot is the spear's middle; draw it ~20 px above its ground shadow"} },
  'elder_idle': { file: 'elder_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'elder_walk': { file: 'elder_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 6, once: false, px: 24, py: 38 },
  'chicken_walk': { file: 'chicken_walk_sheet.png', fw: 24, fh: 24, n: 4, fps: 8, once: false, px: 12, py: 17 },
  'chicken_peck': { file: 'chicken_peck_sheet.png', fw: 24, fh: 24, n: 3, fps: 8, once: true, px: 12, py: 17 },
  'stalker_float': { file: 'stalker_float_sheet.png', fw: 64, fh: 64, n: 4, fps: 6, once: false, px: 32, py: 51 },
  'stalker_lunge': { file: 'stalker_lunge_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 51 },
  'hero_machete-slash': { file: 'hero_machete-slash_sheet.png', fw: 128, fh: 128, n: 5, fps: 16, once: true, px: 64, py: 78 },
  'hero_machete-backslash': { file: 'hero_machete-backslash_sheet.png', fw: 128, fh: 128, n: 5, fps: 16, once: true, px: 64, py: 78 },
  'hero_baxe-chop': { file: 'hero_baxe-chop_sheet.png', fw: 128, fh: 128, n: 6, fps: 12, once: true, px: 64, py: 78 },
  'hero_club-smash': { file: 'hero_club-smash_sheet.png', fw: 128, fh: 128, n: 7, fps: 10, once: true, px: 64, py: 78 },
  'hero_katana-slash': { file: 'hero_katana-slash_sheet.png', fw: 128, fh: 128, n: 5, fps: 18, once: true, px: 64, py: 78 },
  'hero_katana-upslash': { file: 'hero_katana-upslash_sheet.png', fw: 128, fh: 128, n: 5, fps: 18, once: true, px: 64, py: 78 },
  'hero_trident-lunge': { file: 'hero_trident-lunge_sheet.png', fw: 128, fh: 128, n: 6, fps: 14, once: true, px: 64, py: 78 },
  'hero_staff-cast': { file: 'hero_staff-cast_sheet.png', fw: 128, fh: 128, n: 6, fps: 10, once: true, px: 64, py: 78 },
  'hero_sling-shoot': { file: 'hero_sling-shoot_sheet.png', fw: 128, fh: 128, n: 5, fps: 12, once: true, px: 64, py: 78 },
  'hero_bow-shoot': { file: 'hero_bow-shoot_sheet.png', fw: 128, fh: 128, n: 5, fps: 10, once: true, px: 64, py: 78 },
  'hero_xbow-shoot': { file: 'hero_xbow-shoot_sheet.png', fw: 128, fh: 128, n: 5, fps: 10, once: true, px: 64, py: 78 },
  'hero_pistol-fire': { file: 'hero_pistol-fire_sheet.png', fw: 128, fh: 128, n: 5, fps: 10, once: true, px: 64, py: 78 },
  'hero_knife-throw': { file: 'hero_knife-throw_sheet.png', fw: 128, fh: 128, n: 4, fps: 14, once: true, px: 64, py: 78 },
  'hero_bomb-lob': { file: 'hero_bomb-lob_sheet.png', fw: 128, fh: 128, n: 6, fps: 10, once: true, px: 64, py: 78 },
  'walker_idle': { file: 'walker_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'walker_walk': { file: 'walker_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'walker_attack': { file: 'walker_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 18} },
  'drowned_idle': { file: 'drowned_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'drowned_walk': { file: 'drowned_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'drowned_attack': { file: 'drowned_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 18} },
  'bloater_idle': { file: 'bloater_idle_sheet.png', fw: 64, fh: 64, n: 2, fps: 2, once: false, px: 32, py: 44 },
  'bloater_walk': { file: 'bloater_walk_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: false, px: 32, py: 44 },
  'bloater_attack': { file: 'bloater_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: true, px: 32, py: 44, combat: {"active_frames": [3], "shape": "full circle around pivot", "radius_px": 23, "note": "gas burst; can also leave a poison cloud"} },
  'climber_idle': { file: 'climber_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'climber_walk': { file: 'climber_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'climber_attack': { file: 'climber_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 24, "note": "pounce: moves ~12 px forward on 2-3"} },
  'burrower_idle': { file: 'burrower_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'burrower_walk': { file: 'burrower_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'burrower_attack': { file: 'burrower_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 18} },
  'spitter_idle': { file: 'spitter_idle_sheet.png', fw: 64, fh: 64, n: 2, fps: 2, once: false, px: 32, py: 45 },
  'spitter_walk': { file: 'spitter_walk_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: false, px: 32, py: 45 },
  'spitter_attack': { file: 'spitter_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: true, px: 32, py: 45, combat: {"spawn_projectile_on_frame": 4, "spawn_offset_px": {"forward": 14, "up": 16}, "projectile": "spit_fly_sheet.png", "suggested_speed_px_per_s": 140} },
  'frost_idle': { file: 'frost_idle_sheet.png', fw: 64, fh: 64, n: 2, fps: 2, once: false, px: 32, py: 50 },
  'frost_walk': { file: 'frost_walk_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: false, px: 32, py: 50 },
  'frost_attack': { file: 'frost_attack_sheet.png', fw: 96, fh: 96, n: 4, fps: 10, once: true, px: 48, py: 66, combat: {"active_frames": [3, 4], "shape": "line of ice spikes along facing", "reach_px": 34, "width_px": 16, "note": "frozen-fist ground smash; spikes travel out on 3-4: good place to apply a slow or freeze"} },
  'magma_idle': { file: 'magma_idle_sheet.png', fw: 64, fh: 64, n: 2, fps: 2, once: false, px: 32, py: 50 },
  'magma_walk': { file: 'magma_walk_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: false, px: 32, py: 50 },
  'magma_attack': { file: 'magma_attack_sheet.png', fw: 96, fh: 96, n: 4, fps: 10, once: true, px: 48, py: 66, combat: {"active_frames": [3], "shape": "full circle in front of facing", "radius_px": 17, "forward_px": 16, "note": "double-fist ground slam, lava eruption: good place to apply burn"} },
  'creeper_idle': { file: 'creeper_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'creeper_walk': { file: 'creeper_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'creeper_attack': { file: 'creeper_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 30, "note": "vine whip: long thin reach"} },
  'sailor_idle': { file: 'sailor_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'sailor_walk': { file: 'sailor_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'sailor_attack': { file: 'sailor_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 22} },
  'ghost_float': { file: 'ghost_float_sheet.png', fw: 48, fh: 48, n: 4, fps: 6, once: false, px: 24, py: 41 },
  'ghost_attack': { file: 'ghost_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 49, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 20} },
  'crab_idle': { file: 'crab_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'crab_walk': { file: 'crab_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'crab_attack': { file: 'crab_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 20, "note": "pincer snap"} },
  'king_idle': { file: 'king_idle_sheet.png', fw: 96, fh: 96, n: 2, fps: 2, once: false, px: 48, py: 71 },
  'king_walk': { file: 'king_walk_sheet.png', fw: 96, fh: 96, n: 4, fps: 8, once: false, px: 48, py: 71 },
  'king_attack': { file: 'king_attack_sheet.png', fw: 96, fh: 96, n: 6, fps: 10, once: true, px: 48, py: 71, combat: {"active_frames": [4], "shape": "full circle around the trident tip, in front", "radius_px": 34, "forward_px": 36, "note": "slam, ice rings: good place to apply a slow"} },
  'hive_idle': { file: 'hive_idle_sheet.png', fw: 96, fh: 96, n: 2, fps: 2, once: false, px: 48, py: 60 },
  'hive_walk': { file: 'hive_walk_sheet.png', fw: 96, fh: 96, n: 4, fps: 8, once: false, px: 48, py: 60 },
  'hive_attack': { file: 'hive_attack_sheet.png', fw: 96, fh: 96, n: 6, fps: 10, once: true, px: 48, py: 60, combat: {"active_frames": [3, 4], "shape": "full circle around pivot", "radius_px": 30, "note": "spore burst"} },
  'captain_idle': { file: 'captain_idle_sheet.png', fw: 96, fh: 96, n: 2, fps: 2, once: false, px: 48, py: 70 },
  'captain_walk': { file: 'captain_walk_sheet.png', fw: 96, fh: 96, n: 4, fps: 8, once: false, px: 48, py: 70 },
  'captain_attack': { file: 'captain_attack_sheet.png', fw: 96, fh: 96, n: 6, fps: 12, once: true, px: 48, py: 70, combat: {"active_frames": [3, 4], "shape": "half-circle in front of facing", "radius_px": 40} },
  'farmer_idle': { file: 'farmer_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'farmer_walk': { file: 'farmer_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'builder_idle': { file: 'builder_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'builder_walk': { file: 'builder_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'guard_idle': { file: 'guard_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'guard_walk': { file: 'guard_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'scav_idle': { file: 'scav_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'scav_walk': { file: 'scav_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'medic_idle': { file: 'medic_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'medic_walk': { file: 'medic_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'trader_idle': { file: 'trader_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'trader_walk': { file: 'trader_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'hurt_idle': { file: 'hurt_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'hurt_walk': { file: 'hurt_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'goat_idle': { file: 'goat_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 34 },
  'goat_walk': { file: 'goat_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 34 },
  'goat_graze': { file: 'goat_graze_sheet.png', fw: 48, fh: 48, n: 3, fps: 6, once: true, px: 24, py: 34 },
  'dog_idle': { file: 'dog_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 31 },
  'dog_walk': { file: 'dog_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 31 },
  'dog_sit': { file: 'dog_sit_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 31 },
  'dog_dig': { file: 'dog_dig_sheet.png', fw: 48, fh: 48, n: 2, fps: 8, once: false, px: 24, py: 31 },
  'dog_lie': { file: 'dog_lie_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 31 },
  'hero_axe-chop': { file: 'hero_axe-chop_sheet.png', fw: 128, fh: 128, n: 6, fps: 14, once: true, px: 64, py: 78 },
  'hero_pick-mine': { file: 'hero_pick-mine_sheet.png', fw: 128, fh: 128, n: 6, fps: 12, once: true, px: 64, py: 78 },
  'hero_shovel-dig': { file: 'hero_shovel-dig_sheet.png', fw: 128, fh: 128, n: 7, fps: 12, once: true, px: 64, py: 78 },
  'hero_rod-cast': { file: 'hero_rod-cast_sheet.png', fw: 128, fh: 128, n: 5, fps: 12, once: true, px: 64, py: 78 },
  'hero_rod-wait': { file: 'hero_rod-wait_sheet.png', fw: 128, fh: 128, n: 2, fps: 3, once: false, px: 64, py: 78 },
  'hero_rod-reel': { file: 'hero_rod-reel_sheet.png', fw: 128, fh: 128, n: 4, fps: 12, once: true, px: 64, py: 78 },
  'hero_hammer-build': { file: 'hero_hammer-build_sheet.png', fw: 128, fh: 128, n: 6, fps: 16, once: true, px: 64, py: 78 },
  'spit_fly': { file: 'spit_fly_sheet.png', fw: 24, fh: 24, n: 2, fps: 10, once: false, px: 12, py: 12, combat: {"note": "pivot is the glob's middle; draw it ~16 px above its ground shadow"} },
};
const V2 = {}; let V2READY = 0;
const V2PX = .5; // world units per sprite pixel
{
  let left = 0; const done = () => { if (--left === 0) { V2READY = 1; v2Derived(); } };
  for (const k in V2META) { left++; const im = new Image(); im.onload = done; im.onerror = () => { console.warn('sprite sheet failed to load', V2META[k].file); }; im.src = 'sprites/' + V2META[k].file; V2[k] = { ...V2META[k], img: im }; }
}
// white copies for hit flashes, and a recoloured hero for the co-op friend (blue jacket to red, like before)
function v2Derived() {
  for (const k of ['stalker_float', 'stalker_lunge']) { const s = V2[k]; s.white = whiteOf(s.img); }
  for (const k of ['hero_idle', 'hero_walk']) try { const s = V2[k], c = mk(s.img.width, s.img.height, g => g.drawImage(s.img, 0, 0)), g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2]; if (d[i + 3] && b > r + 30 && b > gg) { d[i] = b; d[i + 1] = Math.round(gg * .75); d[i + 2] = Math.round(r * .7); } }
    g.putImageData(im, 0, 0); V2['mate' + k.slice(4)] = { ...s, img: c }; } catch (e) { V2['mate' + k.slice(4)] = V2[k]; }
}
// facing row from a screen-space vector (x right, y down); keeps the last row when there is no movement
function v2row(o, dx, dy) {
  if (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4) o._r = ((Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) % 8) + 8) % 8;
  return o._r || 0;
}
// row from how far something moved since it was last drawn (for things whose code only keeps x and y)
function v2move(o) {
  if (o._vx == null) { o._vx = o.x; o._vy = o.y; }
  const dx = o.x - o._vx, dy = o.y - o._vy, d = Math.hypot(dx, dy); o._vx = o.x; o._vy = o.y;
  o._mv = d > .02 && d < 30 ? .15 : Math.max(0, (o._mv || 0) - .016); // still "walking" for a moment between steps
  return d > .02 && d < 30 ? v2row(o, dx, dy) : (o._r || 0);
}
// animation state: loops run on; a one-shot plays through once, then falls back to the base loop
function v2play(o, name) { o._an = name; o._at = time; }
function v2frame(o, base) {
  if (o._an) { const s = V2[o._an], f = Math.floor((time - o._at) * s.fps); if (f >= 0 && f < s.n) return [o._an, f]; o._an = null; }
  if (o._base !== base) { o._base = base; o._bt = time; }
  const s = V2[base]; return [base, Math.floor(Math.max(0, time - o._bt) * s.fps) % s.n];
}
// draw one frame with its pivot on (x, y), snapped to whole canvas pixels, nearest-neighbour only
function v2draw(k, f, row, x, y, white) {
  const s = V2[k]; if (!s || !V2READY) return false;
  const w = s.fw * V2PX, h = s.fh * V2PX, dx = Math.round((x - s.px * V2PX) * RS) / RS, dy = Math.round((y - s.py * V2PX) * RS) / RS;
  ctx.drawImage(white ? (s.white || (s.white = whiteOf(s.img))) : s.img, f * s.fw, row * s.fh, s.fw, s.fh, dx, dy, w, h);
  return true;
}
// soft dark ellipse on the ground at the pivot (the sheets have no shadow of their own)
function v2shadow(x, y, rx, ry, a = .3) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(18,12,28,${a})`); g.addColorStop(.7, `rgba(18,12,28,${a * .7})`); g.addColorStop(1, 'rgba(18,12,28,0)');
  ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.283); ctx.fill(); ctx.restore();
}
// ---- the characters ----
function drawHero(p, y, opts = {}) {
  const x = opts.x ?? p.x, row = v2row(p, opts.fx ?? p.fx, opts.fy ?? p.fy), walking = (opts.moving ?? p.moving) > 0;
  if (!opts.noShadow) v2shadow(x, y, 4.5, 1.6);
  if (!opts.mate && p === G.p && rolling(p)) { const q = (time - p.rollT) / .26; ctx.save(); ctx.translate(x, y - 7); ctx.rotate((p.face || 1) * q * 6.283); ctx.scale(.92, .82); const r = v2draw('hero_walk', 1, row, 0, 7); ctx.restore(); return r; }
  if (!opts.mate && p === G.p && heroAnimOn(p)) { const a = p._wa, s = V2[a.k]; return v2draw(a.k, Math.min(s.n - 1, Math.floor((time - a.t0) * (a.fps || s.fps))), row, x, y); } // the weapon's own attack sheet
  if (!opts.mate && p === G.p && p.fish > 0 && !p.boat && V2['hero_rod-wait']) return v2draw('hero_rod-wait', Math.floor(time * V2['hero_rod-wait'].fps) % 2, row, x, y); // line and bobber are in the sheet
  const armed = !opts.mate && p === G.p && !opts.noShadow && heroHasWeapon(p), base = (opts.mate ? 'mate' : armed ? 'hero_armed' : 'hero') + (walking ? (armed ? 'walk' : '_walk') : (armed ? 'idle' : '_idle'));
  const [k, f] = v2frame(p, base); return v2draw(k, f, row, x, y);
}
function drawElder(n) {
  const row = v2move(n), [k, f] = v2frame(n, n._mv > 0 ? 'elder_walk' : 'elder_idle');
  v2shadow(n.x, n.y, 4.5, 1.6); return v2draw(k, f, row, n.x, n.y);
}
function drawChicken(a) {
  const row = v2move(a);
  // peck now and then while the game's peck timer runs (a one-shot, replayed after a short pause)
  if (a.peck > 0 && !a._an && (!a._pk || time - a._pk > .75)) { a._pk = time; v2play(a, 'chicken_peck'); }
  v2shadow(a.x, a.y, 3, 1.1, .25);
  const walking = a.moving > 0 || a._mv > 0, [k, f] = v2frame(a, 'chicken_walk');
  // no idle sheet: hold walk frame 1 when standing
  return v2draw(k, k === 'chicken_walk' && !walking ? 0 : f, row, a.x, a.y);
}
function drawStalker(z) {
  const lunging = z._an === 'stalker_lunge', row = lunging && z.ldx != null ? v2row(z, z.ldx, z.ldy) : v2move(z);
  const bob = Math.sin(time * 3 + (z.wob || 0)); v2shadow(z.x, z.y, 6 - bob * .6, 1.8 - bob * .2, .32);
  const [k, f] = v2frame(z, 'stalker_float');
  if (z.type === 'stalker' && G.phase !== 'day' && z.layer === 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, z.x, z.y - 14, 9, [[0, 'rgba(120,60,200,.18)'], [1, 'rgba(120,60,200,0)']]); ctx.restore(); }
  v2draw(k, f, row, z.x, z.y, z.flash > 0);
  return { dx: z.x, dy: z.y, img: { eyes: [] } };
}
XT.v2 = { V2, ready: () => V2READY, row: (dx, dy) => v2row({}, dx, dy), addZ: (t, x, y) => addZombie(t, x, y, false, 0, true), wild: () => WILD, rs: () => RS };
// test/export hooks: the art of a sprite in a facing, and the animals' frames, as data URLs
XT.art = { dir: (k, d) => { const [key, f] = spr8(k, d), sp = S[key]; return sp ? (f ? sp.flip : sp.img).toDataURL() : null; }, animals: () => ({ goat: ['goat', 'goat2', 'graze'].map(n => RANI[n][0].toDataURL()), dog: ['a', 'b', 'sit', 'dig', 'lie'].map(n => DOGI[n][0].toDataURL()) }) };

// ---- x_ae_choir.js ----
// ================= the Pale Choir =================
// The Shadow Stalkers are not dead. They are the Pale Choir: masked islanders who walk with the dead
// and take captains away to make them stay. A lunge seizes you; struggle free or be carried to a shrine,
// where the Mother of Lanterns asks you to put on the mask.
const CHOIR_PAGES = [
  'We were the lighthouse families. When the supply ships stopped coming, we stopped waiting for them.',
  'She came up out of the tide caves with a lantern that gave no heat. She said the dead are not dead. They are the island breathing. We listened.',
  'The masks are carved from driftwood a hundred years bleached. Behind a mask nobody is anybody. That is the gift.',
  'The Choir does not fight the dead. We hum, and they walk past us. The ones with fires and walls are the ones the dead come for.',
  'Every captain who lights a beacon calls the ships. Ships mean leaving. Leaving means the island dies alone. It must not happen again.',
  'We do not kill the captains. We carry them to the stones, and we ask. Most say yes in the end. The quiet is very kind.',
  'Brother Ash refused three times. On the fourth night he asked for his mask himself. He hums with us now. He has never been so calm.',
  'If you are reading this, the Mother has seen you. She is patient. Light your fires if you must. We will be in the trees, humming.'
];
const CHOIR_GRAB = 5, CHOIR_NEED = 8;
const choirOff = () => !G || G.visit || (typeof COOP !== 'undefined' && COOP.role);
function choirState() { const x = G.x; if (!x.choir) x.choir = { sh: [], pages: 0, seen: 0, taken: 0, refused: 0, mask: 0, joined: 0, wrath: 0 }; return x.choir; }
function choirShrines() {
  const c = choirState(); if (c.sh.length) return c.sh;
  for (let k = 0; k < 3; k++) for (let i = 0; i < 400; i++) {
    const x = 10 + rand() * (WW - 20), y = 10 + rand() * (WH - 20);
    if (Math.hypot(x - FIRE.x, y - FIRE.y) < 260 || tAt(x, y) < 4 || tAt(x + 10, y + 8) < 4 || tAt(x - 10, y - 6) < 4) continue;
    if (c.sh.some(s => Math.hypot(s[0] - x, s[1] - y) < 400)) continue;
    let busy = i < 330 && ISLES.some((q, k) => k && q.bc && Math.hypot(q.bc.x - x, q.bc.y - y) < 90); if (!busy && i < 330) nodeGrid.query(x - 26, y - 34, x + 26, y + 14, n => { if (n.hp > 0 && Math.abs(n.x - x) < 24 && n.y > y - 30 && n.y < y + 12) busy = true; }); if (!busy && i < 330) propGrid.query(x - 26, y - 34, x + 26, y + 14, o => { if (Math.abs(o.x - x) < 26 && o.y > y - 16 && o.y < y + 44) busy = true; });
    if (busy) continue;
    c.sh.push([x | 0, y | 0, 0, 0]); break;
  }
  return c.sh;
}
const choirMasked = () => !!(G && G.x.choir && G.x.choir.mask > 0);
function choirNearest(x, y) { let b = null, bd = 1e9; for (const s of choirShrines()) { const d = Math.hypot(s[0] - x, s[1] - y); if (d < bd) { bd = d; b = s; } } return b; }
function choirHum() { sfx(220, .9, 'sine', .035); sfx(277, .9, 'sine', .028); sfx(330, 1.1, 'sine', .024, -20); }

// ---- pages ----
function choirPage(src) {
  const c = choirState(); if (c.pages >= CHOIR_PAGES.length) return false;
  c.pages++; banner(`Choir page ${c.pages} of ${CHOIR_PAGES.length}`, CHOIR_PAGES[c.pages - 1]); G.x.bannerT = 8; choirHum();
  if (c.pages === 1) setTimeout(() => toast('Old Fen in the mangroves can tell you more about the masks'), 8500);
  return true;
}
function choirKill(z) { if (z.type !== 'stalker' || choirOff()) return; const c = choirState(); c.kills = (c.kills || 0) + 1; if (c.kills === 1 || rand() < .35) choirPage('kill'); }

// ---- first sighting, shrine discovery ----
function choirWatch(z) {
  if (choirOff()) return; const c = choirState(), p = G.p;
  if (!c.seen && z.layer === p.layer && Math.hypot(z.x - p.x, z.y - p.y) < 90) { c.seen = 1; choirShrines(); banner('The Pale Choir', 'Masked islanders who walk with the dead. They do not want you dead. They want you to stay.'); G.x.bannerT = 7; choirHum(); }
}
function choirTick(dt) {
  if (FADE && FADE.classList.contains('on') && $('talk').hidden && !choirPend) choirFade(false);
  if (choirOff() || !G.x.choir) return; const c = G.x.choir, p = G.p;
  if (p.layer === 0) for (const s of c.sh) if (!s[3] && Math.hypot(s[0] - p.x, s[1] - p.y) < 70) { s[3] = 1; toast('A Choir shrine. Pale masks hang from the stones'); choirHum(); }
}

// ---- the grab ----
function choirSeize(z) {
  const p = G.p; if (choirOff() || G.x.grab || p.boat || p.layer || p.dash > 0 || G.x.dead) return false;
  choirShrines(); stopBuild(); p.fish = 0;
  G.x.grab = { z, t: 0, got: 0, last: 0, wig: 0 }; z.lunge = 0; z.held = 1; G.shake = .25;
  banner('Seized by the Pale Choir!', isTouch() ? 'Mash A or wiggle the stick to break free' : 'Mash attack or wiggle to break free'); G.x.bannerT = 2.5;
  sfx(180, .3, 'sawtooth', .06, -90); choirHum(); return true;
}
const isTouch = () => matchMedia('(pointer:coarse)').matches;
function choirStruggle() {
  const g = G.x.grab; if (!g || time - g.last < .14) return; g.last = time; g.got++;
  const p = G.p; burst(p.x, p.y - 8, '#ffffff', 3, 18); sfx(300 + g.got * 30, .05, 'square', .04);
  if (g.got >= CHOIR_NEED) choirFree(true);
}
function choirFree(won) {
  const g = G.x.grab; if (!g) return; const z = g.z, p = G.p; G.x.grab = null; z.held = 0;
  if (won) { const d = Math.max(1, Math.hypot(z.x - p.x, z.y - p.y)); z.stun = 1.6; z.cdL = 3.5; for (let i = 0; i < 6; i++) { const nx = z.x + (z.x - p.x) / d * 3, ny = z.y + (z.y - p.y) / d * 3; if (tAt(nx, ny) >= 1 && !wallAt(nx, ny, false, 0)) { z.x = nx; z.y = ny; } }
    p.inv = 1.2; toast('You tore free!'); sfx(520, .12, 'square', .05, 200); }
}
// runs in place of walking while you are held; returns true if you are held
function choirHeld(dt, mx, my) {
  const g = G.x.grab; if (!g) return false; const p = G.p, z = g.z;
  if (z.hp <= 0 || !G.zs.includes(z) || G.x.dead || choirOff()) { choirFree(false); return false; }
  if (actPressed) { actPressed = false; choirStruggle(); }
  const m = Math.hypot(mx, my); if (m > .6) { const a = Math.atan2(my, mx); if (g.wa == null || Math.abs(((a - g.wa + 9.42) % 6.28) - 3.14) < 1.6) { if (g.wa != null) choirStruggle(); g.wa = a; } }
  g.t += dt; const s = choirNearest(p.x, p.y);
  if (s) { const d = Math.max(1, Math.hypot(s[0] - z.x, s[1] - z.y)), sp = 15 * dt, nx = z.x + (s[0] - z.x) / d * sp, ny = z.y + (s[1] - z.y) / d * sp;
    if (tAt(nx, ny) >= 1 && !wallAt(nx, ny, false, 0)) { z.x = nx; z.y = ny; z.ldx = (s[0] - z.x) / d; z.ldy = (s[1] - z.y) / d; } }
  const tx = z.x - (z.ldx || 0) * 5, ty = z.y - (z.ldy || 0) * 5 + 1; if (!blocked(tx, ty, p)) { p.x = tx; p.y = ty; }
  p.fx = z.x - p.x || .001; p.fy = z.y - p.y; const n = Math.hypot(p.fx, p.fy); p.fx /= n; p.fy /= n;
  if (g.t >= CHOIR_GRAB) choirTake();
  return true;
}

// ---- taken to the stones ----
let FADE = null, choirPend = 0;
function choirFade(on) { if (!FADE) FADE = el('div', { id: 'choirfade', 'aria-hidden': 'true' }, $('talk').parentNode); FADE.classList.toggle('on', on); }
function choirTake() {
  const g = G.x.grab; if (!g) return; g.z.held = 0; const c = choirState(); c.taken++; G.x.grab = null; paused = true;
  choirFade(true); sfx(90, 1.4, 'sawtooth', .05, -30);
  choirPend = 1; setTimeout(() => { choirPend = 0; choirScene(); }, 900);
}
function maskPortrait() {
  const g = $('portrait').getContext('2d'); g.clearRect(0, 0, 14, 16);
  g.fillStyle = '#3a2a55'; g.fillRect(2, 1, 10, 15); g.fillStyle = '#eeeae0'; g.fillRect(4, 3, 6, 9); g.fillRect(3, 4, 8, 6);
  g.fillStyle = '#c9c2b2'; g.fillRect(4, 11, 6, 1); g.fillStyle = '#1a1324'; g.fillRect(4, 6, 2, 2); g.fillRect(8, 6, 2, 2); g.fillRect(6, 9, 2, 1);
  g.fillStyle = '#a77bff'; g.fillRect(6, 1, 2, 1);
}
function choirScene(asked) {
  const c = choirState(), p = G.p; $('talk').hidden = false; paused = true; maskPortrait();
  $('tname').textContent = 'The Mother of Lanterns'; $('trole').textContent = 'Voice of the Pale Choir';
  const lines = [
    '"Hush, captain. You build fires, and fires call ships, and ships take everyone away. Stay with us. Put on the mask, and the dead will walk right past you."',
    '"You again. The stones remember you. The mask still fits, captain. It always will."',
    '"Three times you have said no. Brother Ash said no three times. Do you know where he is now? Right behind you, humming."'
  ];
  $('ttext').textContent = asked ? '"We were the lighthouse families. The ships stopped coming, so we learned to live with the dead instead of waiting to be saved. Now we keep the island company. Every captain who leaves takes a little more of it away."' : lines[Math.min(2, c.refused)];
  const opts = [];
  if (!asked) opts.push(['Who are you?', () => choirScene(true)]);
  opts.push(['Put on the mask (join the Choir for 3 nights)', () => choirJoin()]);
  opts.push(['Never. Let me go', () => choirRefuse()]);
  $('topts').innerHTML = opts.map(([t], i) => `<button class="btn" data-o="${i}">${t}</button>`).join('');
  $('topts').querySelectorAll('button').forEach(b => b.onclick = () => opts[+b.dataset.o][1]());
  $('topts').querySelector('button')?.focus();
}
function choirWake(msg) {
  const p = G.p, s = choirNearest(p.x, p.y);
  if (s) { s[3] = 1; let ok = false; for (let i = 0; i < 24 && !ok; i++) { const a = i / 24 * 6.28, x = s[0] + Math.cos(a) * 14, y = s[1] + 12 + Math.sin(a) * 6; if (!blocked(x, y, p)) { p.x = x; p.y = y; ok = true; } } if (!ok) { p.x = s[0]; p.y = s[1] + 12; } }
  G.zs = G.zs.filter(z => !(z.type === 'stalker' && Math.hypot(z.x - p.x, z.y - p.y) < 220) && Math.hypot(z.x - p.x, z.y - p.y) > 60);
  p.hp = Math.max(p.hp, Math.min(p.max, 2)); p.inv = 3; G.x.hurtT = 0;
  $('talk').hidden = true; paused = false; setTimeout(() => choirFade(false), 50); toast(msg); hudUpdate(); autosave();
}
function choirJoin() {
  const c = choirState(); c.mask = 3; c.joined++; jingle(); choirHum();
  choirWake('You wear the pale mask. The Choir will not touch you, but beacons and the signal fire will not light for you');
  banner('You joined the Pale Choir', 'For 3 nights the Choir leaves you offerings and its stalkers let you pass. Break the mask at any shrine.'); G.x.bannerT = 7;
}
function choirRefuse() {
  const c = choirState(); c.refused++; const t = Math.floor(G.coins * .15); G.coins -= t;
  const gotPage = c.pages < CHOIR_PAGES.length;
  choirWake(`"Then sleep and think on it." You wake by the stones${t ? `. The Choir kept ${t} coins as a tithe` : ''}. Find your way home`);
  if (gotPage) setTimeout(() => choirPage('mother'), 3200);
}

// ---- shrines: draw, use ----
function choirContext() {
  if (choirOff() || !G.x.choir) return null; const p = G.p, c = G.x.choir; if (p.layer || p.boat) return null;
  const s = c.sh.find(s => Math.hypot(s[0] - p.x, s[1] + 4 - p.y) < 16); if (!s) return null;
  if (c.mask > 0) return { t: 'Break the pale mask', fn: () => { c.mask = 0; c.wrath = 1; burst(p.x, p.y - 12, '#eeeae0', 14, 30); sfx(150, .4, 'sawtooth', .06, -80); toast('The mask cracks in two. Somewhere in the trees, the humming stops'); } };
  if (!s[2] && c.pages < CHOIR_PAGES.length) return { t: 'Read the altar', fn: () => { s[2] = 1; choirPage('altar'); } };
  return { t: 'Choir shrine', fn: () => toast(c.pages ? `Choir pages found: ${c.pages}/${CHOIR_PAGES.length}. Old Fen can read them back to you` : 'Pale masks hang from the stones, swaying without wind') };
}
function choirGate(xc) {
  if (xc && choirMasked() && /^Light|^Build the signal/.test(xc.t)) return { t: 'The pale mask will not let you light it', fn: () => toast('Break the mask at a Choir shrine first') };
  return xc;
}
function choirDraw(L) {
  if (!G.x.choir) return; const c = G.x.choir, night = G.phase !== 'day';
  for (const s of c.sh) { const [x, y] = s; if (!vis(x, y, 30)) continue;
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + .3, sx = x + Math.cos(a) * 13, sy = y + Math.sin(a) * 7;
      L.push([sy + 2, () => { if (wPivot(i % 2 ? 'choirwax' : 'choirmask', sx, sy)) { if (night && i % 2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, sx, sy - 9, 5 + Math.sin(time * 8 + i), [[0, 'rgba(230,215,255,.95)'], [.3, 'rgba(170,130,255,.5)'], [1, 'rgba(150,110,255,0)']]); ctx.restore(); } return; } ctx.fillStyle = '#6f6c7a'; ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 6, 4, 7); ctx.fillStyle = '#8d8a99'; ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 6, 3, 2);
        if (i % 2 === 0) { const sw = Math.round(Math.sin(time * 1.3 + i) * .8); ctx.fillStyle = '#eeeae0'; ctx.fillRect(Math.round(sx) - 1 + sw, Math.round(sy) - 4, 3, 3); ctx.fillStyle = '#1a1324'; ctx.fillRect(Math.round(sx) - 1 + sw, Math.round(sy) - 3, 1, 1); ctx.fillRect(Math.round(sx) + 1 + sw, Math.round(sy) - 3, 1, 1); }
        if (night && i % 2) { const f = Math.floor(time * 8 + i) % 2; ctx.fillStyle = '#e6dcff'; ctx.fillRect(Math.round(sx), Math.round(sy) - 8 - f, 1, 1 + f); } }]); }
    L.push([y + 1, () => { const rx = Math.round(x), ry = Math.round(y);
      if (!wPivot('choirpole', rx, ry)) {
      ctx.fillStyle = '#4b3a2a'; ctx.fillRect(rx - 1, ry - 14, 2, 15); ctx.fillStyle = '#eeeae0'; ctx.fillRect(rx - 3, ry - 18, 6, 6); ctx.fillRect(rx - 2, ry - 19, 4, 8);
      ctx.fillStyle = '#1a1324'; ctx.fillRect(rx - 2, ry - 16, 1, 2); ctx.fillRect(rx + 1, ry - 16, 1, 2); ctx.fillRect(rx - 1, ry - 13, 2, 1);
      ctx.fillStyle = '#8d8a99'; ctx.fillRect(rx - 5, ry - 1, 10, 3); }
      if (!s[2] && c.pages < CHOIR_PAGES.length) { ctx.fillStyle = '#f5ecd0'; ctx.fillRect(rx - 2, ry + 1, 4, 3); }
      if (night) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, rx, ry - 10, 18, [[0, 'rgba(160,110,255,.22)'], [1, 'rgba(160,110,255,0)']]); ctx.restore(); } }]);
  }
  const g = G.x.grab; if (g) { const p = G.p; L.push([p.y + 30, () => { const w = 18, f = Math.min(1, g.got / CHOIR_NEED), t = Math.min(1, g.t / CHOIR_GRAB), bx = Math.round(p.x - w / 2), by = Math.round(p.y - 30);
    ctx.fillStyle = '#1a1324'; ctx.fillRect(bx - 1, by - 1, w + 2, 5); ctx.fillStyle = '#5b3f8c'; ctx.fillRect(bx, by, Math.round(w * (1 - t)), 1); ctx.fillStyle = '#ffd24a'; ctx.fillRect(bx, by + 1, Math.round(w * f), 2);
    if (Math.floor(time * 6) % 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(bx + w + 2, by - 1, 1, 3); ctx.fillRect(bx + w + 2, by + 3, 1, 1); } }]); }
  if (choirMasked()) { const p = G.p; if (p.layer === 0 && night) L.push([p.y - .1, () => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - 10, 12, [[0, 'rgba(160,110,255,.16)'], [1, 'rgba(160,110,255,0)']]); ctx.restore(); }]); }
}
function choirMini(g) { if (!G.x.choir) return; for (const s of G.x.choir.sh) if (s[3]) { g.fillStyle = '#1a1324'; g.fillRect((s[0] / MMS | 0) - 2, (s[1] / MMS | 0) - 2, 4, 4); g.fillStyle = '#a77bff'; g.fillRect((s[0] / MMS | 0) - 1, (s[1] / MMS | 0) - 1, 2, 2); } }

// ---- dawn: offerings, doubts, wrath ----
function choirDawn() {
  if (choirOff() || !G.x.choir) return; const c = G.x.choir;
  if (c.mask > 0) { c.mask--; G.coins += 8; let msg = 'The Choir left 8 coins at the fire overnight';
    if (G.members.length && Math.random() < .3) { const m = G.members.splice(Math.random() * G.members.length | 0, 1)[0]; msg += `. ${m.name} saw your mask and left the camp`; }
    if (c.mask === 0) msg += '. The mask crumbles to dust. They will come asking again';
    setTimeout(() => toast(msg), 2500); }
}
function choirNight() {
  if (choirOff() || !G.x.choir) return; const c = G.x.choir;
  if (c.wrath) { c.wrath = 0; setTimeout(() => { if (G.phase === 'day') return; banner('The Choir is angry', 'You broke the mask. Pale figures are coming for you tonight.'); G.x.bannerT = 5;
    for (let k = 0; k < 3; k++) for (let i = 0; i < 40; i++) { const a = rand() * 6.28, d = 120 + rand() * 50, x = G.p.x + Math.cos(a) * d, y = G.p.y + Math.sin(a) * d; if (tAt(x, y) >= 1 && tAt(x, y) <= 4) { addZombie('stalker', x, y, false, 0, true); break; } } }, 6000); }
}

// ---- Old Fen knows ----
function choirTalk(npc, opts) {
  if (choirOff() || !G.x.choir || !G.x.choir.seen) return; const c = G.x.choir;
  opts.push(['Ask about the pale masks', true, () => { $('ttext').textContent = '"The Pale Choir. Lighthouse folk, once. When the dead rose they stopped fighting and started humming, and the dead let them be. Now they take captains to their stones and ask them to stay forever. Struggle when they grab you, captain. Hard."'; }]);
  if (c.pages) opts.push([`Read your Choir pages (${c.pages}/${CHOIR_PAGES.length})`, true, () => choirRead(npc, 0)]);
}
function choirRead(npc, i) {
  const c = G.x.choir; $('trole').textContent = `Choir page ${i + 1} of ${c.pages}`; $('ttext').textContent = CHOIR_PAGES[i];
  const o = []; if (i + 1 < c.pages) o.push(['Next page', () => choirRead(npc, i + 1)]); o.push(['Done reading', () => talk(npc)]);
  $('topts').innerHTML = o.map(([t], k) => `<button class="btn" data-o="${k}">${t}</button>`).join('');
  $('topts').querySelectorAll('button').forEach(b => b.onclick = () => o[+b.dataset.o][1]()); $('topts').querySelector('button')?.focus();
}
XT.choir = { state: choirState, shrines: choirShrines, seize: choirSeize, take: choirTake, join: choirJoin, refuse: choirRefuse, page: choirPage, need: CHOIR_NEED };

// ---- x_af_world.js ----
// ================= world art (sprite handoff v6-v9) =================
// New environment sprites at 1 sprite pixel = 0.5 world units. at() and swayAt() look here first,
// so every old atlas key keeps its place, y-sort and shadow; anything not loaded yet falls back to the old art.
var WSPEC = {"tree":[1,46,49,0,23,46,"b",[-9,-9,19,23]],"tree2":[1,41,49,0,20,47,"b",[-9,-9,19,23]],"tree3":[1,40,53,0,20,50,"b",[-9,-9,19,23]],"bigtree":[1,73,74,0,35,69,"b",[-13,-13,27,31]],"tree_spring":[1,46,49,0,23,46,"b",[-9,-9,19,23]],"tree2_spring":[1,41,49,0,20,47,"b",[-9,-9,19,23]],"tree3_spring":[1,40,53,0,20,50,"b",[-9,-9,19,23]],"bigtree_spring":[1,73,75,0,35,70,"b",[-13,-13,27,31]],"tree_autumn":[1,46,49,0,23,46,"b",[-9,-9,19,23]],"tree2_autumn":[1,41,49,0,20,47,"b",[-9,-9,19,23]],"tree3_autumn":[1,40,53,0,20,50,"b",[-9,-9,19,23]],"bigtree_autumn":[1,73,74,0,35,69,"b",[-13,-13,27,31]],"tree_winter":[1,46,50,0,23,47,"b",[-9,-9,19,23]],"tree2_winter":[1,41,50,0,20,48,"b",[-9,-9,19,23]],"tree3_winter":[1,40,54,0,20,51,"b",[-9,-9,19,23]],"bigtree_winter":[1,73,74,0,35,69,"b",[-13,-13,27,31]],"stump":[1,12,12,0,6,8,"b",[-3,-1,7,5]],"bush":[1,31,21,0,15,17,"b",[-7,-5,15,11]],"berry":[1,31,22,0,15,17,"b",[-7,-5,15,11]],"fibergrass":[1,19,19,0,9,14,"b",[-1,-8,9,10]],"rock":[1,16,12,0,9,9,"b",[-1,-1,9,7]],"bigrock":[1,23,17,0,12,13,"b",[-1,-1,12,9]],"pebble":[1,9,6,0,5,4,"b",[-1,-1,6,5]],"palm":[1,50,63,0,14,59,"p",null],"palm2":[1,54,64,0,36,60,"p",null],"palm3":[1,56,63,0,23,59,"p",null],"f2":[1,18,25,0,9,23,"b",[-1,-1,9,12]],"vpost2":[1,12,31,0,6,26,"b",[-1,-3,7,12]],"g2":[1,28,19,0,14,19,"b",[-1,2,16,8]],"swall2":[1,18,21,0,9,18,"b",[-1,-3,10,12]],"f1":[1,18,26,0,9,24,"b",[-1,-1,9,12]],"vpost1":[1,12,20,0,6,15,"b",[-1,-3,7,12]],"g1":[1,28,20,0,14,19,"b",[-1,2,16,8]],"swall1":[1,20,19,0,11,13,"b",[-1,-3,10,12]],"f0":[1,22,16,0,10,9,"b",[-1,5,9,6]],"vpost0":[1,12,14,0,6,9,"b",[-1,-3,7,12]],"g0":[1,28,17,0,14,8,"b",[-1,6,16,4]],"swall0":[1,19,15,0,9,8,"b",[-1,-3,10,12]],"hut":[1,82,84,0,41,61,"b",[-2,-1,38,35]],"hut2":[1,82,84,0,41,61,"b",[-2,-1,38,35]],"hut3":[1,82,97,0,41,61,"b",[-2,-1,38,35]],"fire":[1,24,15,0,12,9,"b",[-6,-2,15,9]],"flame":[4,10,17,8,5,16,"b",[0,0,7,6]],"torch":[4,6,30,8,3,29,"b",[-2,-2,5,15]],"barrel":[1,18,26,0,9,21,"b",[-1,-1,9,10]],"barrelw":[1,18,28,0,9,23,"b",[-1,-1,9,10]],"crate":[1,20,27,0,10,20,"b",[-1,-1,10,10]],"cell0":[1,26,14,0,13,8,"c",[0,0,12,9]],"cell1":[1,26,15,0,13,9,"c",[0,0,12,9]],"cell2":[1,26,16,0,13,10,"c",[0,0,12,9]],"cell3":[1,26,18,0,13,12,"c",[0,0,12,9]],"tent":[1,46,38,0,23,28,"b",[-11,-1,23,12]],"board":[1,30,30,0,15,29,"p",null],"stash":[1,28,22,0,14,17,"p",null],"stash2":[1,28,22,0,14,17,"p",null],"workshop":[1,62,71,0,28,58,"p",null],"goldchest":[1,29,21,0,10,13,"b",[-1,-1,11,8]],"arcade":[8,31,58,8,15,52,"b",[-7,-18,14,19]],"casino":[8,29,50,8,14,44,"b",[-7,-18,14,19]],"henhouse":[1,32,39,0,16,27,"b",[0,-1,18,17]],"penback":[1,52,31,0,26,24,"b",null],"penfront":[1,52,15,0,26,6,"b",null],"hole":[1,28,14,0,14,8,"c",[-6,-4,13,9]],"ladder":[1,28,26,0,14,18,"b",[-1,-1,8,16]],"watchtower":[1,42,77,0,21,63,"b",[-2,-5,19,32]],"spikes":[1,22,14,0,11,10,"c",[-1,-1,11,7]],"cannon":[1,35,27,0,18,21,"b",[0,0,14,11]],"turret":[1,32,26,0,16,19,"b",[1,2,16,13]],"flood":[1,16,31,0,8,28,"b",[-3,-11,9,14]],"floodOn":[1,16,31,0,8,28,"b",[-3,-11,9,14]],"wire":[1,22,11,0,11,10,"c",null],"bonfire":[1,36,23,0,18,15,"p",null],"bigflame":[4,18,29,8,9,26,"b",null],"dock":[1,38,99,0,19,51,"c",[-2,-1,16,42]],"wreck":[1,50,19,0,25,13,"b",[-1,-1,20,11]],"plank":[1,24,11,0,12,8,"b",[-1,1,13,9]],"raft":[1,38,22,0,18,12,"b",null],"hull":[1,36,14,0,18,9,"b",null],"sail":[1,21,32,0,9,31,"b",null],"ship":[1,135,100,0,59,95,"b",[-33,-44,66,46]],"pyre":[1,38,35,0,19,27,"p",null]}; // name: [frames, fw, fh, fps, pivotX, pivotY, align b|c|p, oldBox]
Object.assign(WSPEC, {"bush_frost":[1,30,20,0,15,16,"b",[-7,-5,15,11]],"bush_iron":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"bush_light":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"bush_jungle":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"bush_palm":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"bush_reef":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"beacon_palm":[1,26,45,0,13,39,"p"],"beacon_frost":[1,30,47,0,15,39,"p"],"beacon_iron":[1,28,50,0,14,43,"p"],"beacon_jungle":[1,25,44,0,12,39,"p"],"beacon_reef":[1,32,45,0,16,39,"p"],"lighthouse":[1,52,116,0,26,107,"p"],"lighthouseon":[1,52,116,0,26,107,"p"],"tiki":[1,20,38,0,10,35,"p"],"spire":[1,21,35,0,10,29,"p"],"pillar":[1,17,35,0,8,32,"p"],"pillarOn":[1,17,35,0,8,32,"p"],"pillarHi":[1,17,35,0,8,32,"p"],"grave":[1,20,27,0,10,22,"p"],"clam":[1,50,41,0,25,30,"p"],"idol":[1,46,64,0,23,55,"p"],"ribs":[1,89,39,0,46,29,"p"],"iceberg":[1,56,60,0,28,49,"p"],"vent":[1,51,35,0,26,25,"p"],"columns":[1,45,50,0,22,39,"p"],"shrooms":[1,53,55,0,27,47,"p"],"serpent":[1,49,52,0,26,46,"p"],"anchor":[1,48,57,0,23,48,"p"],"coral":[1,52,38,0,27,28,"p"],"figure":[1,54,48,0,27,39,"p"],"lamptree":[1,50,57,0,25,50,"p"],"keeper":[1,32,56,0,16,50,"p"],"gp_palm":[1,19,8,0,10,5,"p"],"gp_palm2":[1,18,10,0,9,8,"p"],"gp_frost":[1,23,11,0,12,6,"p"],"gp_frost2":[1,12,12,0,6,8,"p"],"gp_iron":[1,20,11,0,10,7,"p"],"gp_iron2":[1,18,14,0,9,11,"p"],"gp_jungle":[1,20,13,0,10,11,"p"],"gp_jungle2":[1,18,16,0,10,13,"p"],"gp_reef":[1,19,13,0,10,10,"p"],"gp_reef2":[1,20,9,0,10,5,"p"],"gp_light":[1,16,14,0,8,10,"p"],"gp_light2":[1,14,18,0,7,14,"p"],"n_coconut":[1,24,18,0,12,14,"p"],"n_ice":[1,18,23,0,9,18,"p"],"n_obsidian":[1,22,21,0,11,16,"p"],"n_glyph":[1,20,22,0,10,18,"p"],"n_salvage":[1,24,16,0,12,13,"p"],"n_lily":[1,21,20,0,11,17,"p"],"snowtree":[1,40,59,0,19,55,"t"],"snowtree2":[1,40,54,0,20,50,"t"],"snowtree3":[1,40,64,0,20,60,"t"],"ashtree":[1,48,47,0,28,41,"t"],"ashtree2":[1,55,46,0,28,40,"t"],"ashtree3":[1,50,47,0,28,41,"t"],"ghosttree":[1,41,58,0,21,52,"t"],"ghosttree2":[1,41,57,0,21,51,"t"],"ghosttree3":[1,41,58,0,23,52,"t"],"jtree":[1,53,55,0,26,48,"t"],"jtree_autumn":[1,53,55,0,26,48,"t"],"jtree_winter":[1,53,55,0,26,48,"t"],"jtree2":[1,53,55,0,26,48,"t"],"jtree2_autumn":[1,53,55,0,26,48,"t"],"jtree2_winter":[1,53,55,0,26,48,"t"],"jtree3":[1,52,55,0,26,48,"t"],"jtree3_autumn":[1,52,55,0,26,48,"t"],"jtree3_winter":[1,52,55,0,26,48,"t"],"choirpole":[1,22,44,0,11,38,"p"],"choirmask":[1,13,16,0,7,13,"p"],"choirwax":[1,13,19,0,7,16,"p"],"bananatree":[1,46,54,0,24,49,"t"],"bananatree2":[1,47,54,0,23,49,"t"],"bananatree3":[1,46,53,0,20,48,"t"],"windtree":[1,48,42,0,17,37,"t"],"windtree2":[1,50,42,0,18,37,"t"],"windtree3":[1,49,44,0,18,39,"t"],"berry_frost":[1,30,20,0,15,16,"b",[-7,-5,15,11]],"fibergrass_frost":[1,26,17,0,13,15,"b",[-1,-8,9,10]],"berry_iron":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"fibergrass_iron":[1,26,17,0,13,15,"b",[-1,-8,9,10]],"berry_light":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"fibergrass_light":[1,26,15,0,13,13,"b",[-1,-8,9,10]],"berry_jungle":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"fibergrass_jungle":[1,26,17,0,13,15,"b",[-1,-8,9,10]],"berry_palm":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"fibergrass_palm":[1,26,17,0,13,15,"b",[-1,-8,9,10]],"berry_reef":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"fibergrass_reef":[1,26,17,0,13,15,"b",[-1,-8,9,10]],"templeopen":[1,68,59,0,34,50,"p"],"templeshut":[1,68,59,0,34,50,"p"],"altar":[1,38,28,0,19,19,"p"],"moonstone":[1,14,17,0,7,13,"p"],"crop_corn1":[1,22,9,0,11,6,"p"],"crop_corn2":[1,22,15,0,11,12,"p"],"crop_corn3":[1,22,22,0,11,19,"p"],"crop_pumpkin1":[1,20,7,0,10,5,"p"],"crop_pumpkin2":[1,24,9,0,12,6,"p"],"crop_pumpkin3":[1,26,12,0,13,9,"p"],"crop_herb1":[1,18,8,0,9,5,"p"],"crop_herb2":[1,20,11,0,10,8,"p"],"crop_herb3":[1,22,13,0,11,10,"p"]}); // landmarks, beacons, shrines, resources, crops and island trees
var WART = null, WTV = null, TEXR = null, TEX = {}, WCH = new Map();
var WMAP = { x_board: 'board', x_stash: 'stash', x_stash2: 'stash2', x_workshop: 'workshop', x_ship: 'ship', x_pyre: 'pyre', flame0: 'flame', flame1: 'flame', x_tiki: 'tiki', x_spire: 'spire', x_grave: 'grave', x_pillar: 'pillar', x_pillarOn: 'pillarOn', x_pillarHi: 'pillarHi' };
var WSEAS = { tree: 1, tree2: 1, tree3: 1, bigtree: 1 };
var WNOSH = { fire: 1, flame: 1, bigflame: 1, spikes: 1, hole: 1, wire: 1, cell0: 1, cell1: 1, cell2: 1, cell3: 1, dock: 1, wreck: 1, plank: 1, penfront: 0 };
function wLoad() {
  const A = {}; let left = Object.keys(WSPEC).length;
  for (const k in WSPEC) { const [n, fw, fh] = WSPEC[k], im = new Image();
    im.onload = () => { const f = []; for (let i = 0; i < n; i++) { const c = mk(fw, fh, g => g.drawImage(im, i * fw, 0, fw, fh, 0, 0, fw, fh)); if (WNOSH[k]) c.nosh = 1; f.push(c); }
      A[k] = { f, ff: null }; if (!--left) { isleTrees(A); metalArt(A); WART = A; WCH.clear(); } };
    im.onerror = () => { if (!--left) { isleTrees(A); metalArt(A); WART = A; WCH.clear(); } }; im.src = artURL('sprites/world_' + k + '.png'); }
  const T = { grass: 'grass', grass_spring: 'grass_spring', grass_autumn: 'grass_autumn', grass_winter: 'grass_winter', sand: 'sand', wet: 'wet', shallow: 'shallow', water: 'water' }; let tl = Object.keys(T).length;
  for (const k in T) { const im = new Image(); im.onload = () => { try { const c = mk(128, 128, g => g.drawImage(im, 0, 0)); TEX[k] = c.getContext('2d').getImageData(0, 0, 128, 128).data; } catch (e) {} if (!--tl && TEX.grass && TEX.sand && TEX.water) { T32C.clear(); T32M.clear(); TEXR = 1; WCH.clear(); } };
    im.onerror = () => { --tl; }; im.src = 'sprites/terrain_' + T[k] + '.png'; }
}
wLoad();
function wName(k, x, y) {
  if (!WART) return null; let n = WMAP[k] || k;
  if (k === 'tree') { const t = WTV || { x, y }; n = ['tree', 'tree2', 'tree3'][Math.floor(hash(Math.round(t.x) * 3 + 17, Math.round(t.y) * 5 + 3) * 2.999)]; }
  else if (ISLETREE[k]) { const t = WTV || { x, y }, v = ['tree', 'tree2', 'tree3'][Math.floor(hash(Math.round(t.x) * 3 + 17, Math.round(t.y) * 5 + 3) * 2.999)], sn = k === 'jtree' ? seasonK() : ''; n = ISLETREE[k] + v + (sn === 'winter' || sn === 'autumn' ? '_' + sn : ''); }
  else if (k === 'berry' || k === 'fibergrass') { const q = k + '_' + kindAt(x, y); if (WART[q]) return q; }
  else if (k === 'lighthouse') n = lit('light') ? 'lighthouseon' : k;
  else if (k === 'hut') { const h = G && G.x ? G.x.hut || 1 : 1; n = h >= 3 ? 'hut3' : h === 2 ? 'hut2' : 'hut'; }
  if (WSEAS[n]) { const s = seasonK(); if (s !== 'summer') n += '_' + s; }
  return WART[n] ? n : null;
}
// draw a world sprite with image point (ix, iy) on world point (wx, wy); 3-argument drawImage so castShadows sees it
function wDraw(n, wx, wy, ix, iy, fi = 0, flip = false) {
  const a = WART && WART[n]; if (!a) return false; const sp = WSPEC[n]; let im;
  if (flip) { a.ff = a.ff || a.f.map(c => { const d = flipped(c); d.nosh = c.nosh; return d; }); im = a.ff[fi % sp[0]]; ix = sp[1] - ix; } else im = a.f[fi % sp[0]];
  const x = Math.round((wx - ix * .5) * RS) / RS, y = Math.round((wy - iy * .5) * RS) / RS;
  ctx.save(); ctx.translate(x, y); ctx.scale(.5, .5); ctx.drawImage(im, 0, 0); ctx.restore(); return true;
}
const wFrame = (n, x, y) => { const sp = WSPEC[n]; return sp[0] > 1 ? Math.floor(time * sp[3] + hash(Math.round(x) + 7, Math.round(y) + 13) * sp[0]) : 0; };
// where an old at(k, x, y) call lands: [worldX, worldY, imageX, imageY]
function wAnchor(n, k, x, y) {
  const sp = WSPEC[n], s = S[k], o = sp[7] || (s ? [s.o.ox, s.o.oy, s.o.w, s.o.h] : [0, 0, 0, 0]);
  if (sp[6] === 'p') return [x, y + (n.startsWith('palm') ? 1 : 0), sp[4], sp[5]];
  if (sp[6] === 't') return [x + .5, y + 13, sp[4], sp[5]];
  if (sp[6] === 'c') return [x + o[0] + o[2] / 2, y + o[1] + o[3] / 2, sp[1] / 2, sp[2] / 2];
  return [x + o[0] + o[2] / 2, y + o[1] + o[3], sp[1] / 2, sp[2]];
}
function wAt(k, x, y) { const n = wName(k, x, y); if (!n) return false; let [ax, ay, ix, iy] = wAnchor(n, k, x, y);
  if (n === 'hut2' || n === 'hut3') { const h = WSPEC.hut, sp = WSPEC[n]; ay = ay - (h[2] - h[5]) * .5; ix = sp[4]; iy = sp[5]; } /* every hut level shares the level-1 pivot */ return wDraw(n, ax, ay, ix, iy, wFrame(n, x, y)); }
// draw by a name whose old box is relative to (x, y) (fence posts, stone walls)
function wBox(n, x, y) { if (!WART || !WART[n]) return false; const sp = WSPEC[n], o = sp[7]; return wDraw(n, x + o[0] + o[2] / 2, y + o[1] + o[3], sp[1] / 2, sp[2]); }
function wPivot(n, x, y, fi) { if (!WART || !WART[n]) return false; const sp = WSPEC[n]; return wDraw(n, x, y, sp[4], sp[5], fi == null ? wFrame(n, x, y) : fi); }
function wBottom(n, x, y, flip, fi) { if (!WART || !WART[n]) return false; const sp = WSPEC[n]; return wDraw(n, x, y, sp[1] / 2, sp[2], fi == null ? wFrame(n, x, y) : fi, flip); }
// sway height and base for swayAt
function wSway(k, x, y) { const n = wName(k, x, y); if (!n) return null; const sp = WSPEC[n]; return { h: sp[2] * .5, y0: wAnchor(n, k, x, y)[1] }; }
// first frame as a picture (builder bar, recipes)
function wIcon(k) { const n = wName(k, 0, 0); return n ? WART[n].f[0] : null; }
// ---- the boats ----
function wBoat(x, y, k, face, rider, bob) {
  if (!WART || !WART.raft || !WART.hull) return false; const f = face < 0, d = f ? -1 : 1;
  if (k === 'raft') { wBottom('raft', x, y + 2 + bob, f, 0); if (rider) rider(y - 1 + bob); return true; }
  if (WART.sail) { const sp = WSPEC.sail; wDraw('sail', x - 3 * d, y - 3 + bob, sp[4], sp[5], 0, f); } // mast foot on the deck, behind the hull centre
  if (rider) rider(y + 1 + bob);
  wBottom('hull', x, y + 1 + bob, f, 0); return true;
}
// ---- the ground: 2 px per world unit, seamless textures with lips where tiles meet ----
var WRIM = { 4: [0xe9, 0xd0, 0x8e], 3: [0xf4, 0xec, 0xd0], 1: [0x5a, 0xae, 0xd2], 2: [0x5a, 0xae, 0xd2] };
var T32C = new Map(), T32M = new Map();
// a texture as packed pixels (optionally mixed 3:1 with a colour, for the foam line)
function tex32(t, mix) { const C = mix ? T32M : T32C; if (C.has(t)) return C.get(t); const o = new Uint32Array(128 * 128);
  for (let i = 0; i < 128 * 128; i++) { const q = i * 4; let r = t[q], g = t[q + 1], b = t[q + 2]; if (mix) { r = (r + mix[0] * 3) >> 2; g = (g + mix[1] * 3) >> 2; b = (b + mix[2] * 3) >> 2; } o[i] = (255 << 24 | b << 16 | g << 8 | r) >>> 0; }
  C.set(t, o); return o; }
var WGRIM = { summer: '#78953f', spring: '#67963e', autumn: '#92773a', winter: '#b8c6d8' };
function chunkCanvas(cx, cy) {
  if (!TEXR) return chunkCanvasOld(cx, cy);
  const key = cx * 4096 + cy; let c = WCH.get(key);
  if (c) { WCH.delete(key); WCH.set(key, c); return c; }
  const N = CHK * 2, M = CHK + 2; c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), im = g.createImageData(N, N), D = im.data, x0 = cx * CHK, y0 = cy * CHK, T = new Uint8Array(M * M);
  for (let y = -1; y <= CHK; y++) for (let x = -1; x <= CHK; x++) T[(y + 1) * M + x + 1] = tAt(x0 + x, y0 + y);
  const s = seasonK(), grass = TEX[s === 'summer' ? 'grass' : 'grass_' + s] || TEX.grass, FO = COL.foam, D32 = new Uint32Array(D.buffer);
  const pk = c => (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0, gr = pk(hex(WGRIM[s] || WGRIM.summer));
  const T32 = [tex32(TEX.water), tex32(TEX.shallow || TEX.water), tex32(TEX.shallow || TEX.water, FO), tex32(TEX.wet || TEX.sand), tex32(TEX.sand), tex32(grass)]; if (iced() && iceTex()) { T32[0] = ICET[0]; T32[1] = T32[2] = ICET[1]; }
  const RIM = { 4: pk(WRIM[4]), 3: pk(WRIM[3]), 1: pk(WRIM[1]), 2: pk(WRIM[2]) };
  for (let y = 0; y < CHK; y++) for (let x = 0; x < CHK; x++) {
    const X = x0 + x, Y = y0 + y, i = (y + 1) * M + x + 1, t = T[i], p0 = y * 2 * N + x * 2; let col = 0, tx = T32[t], it = null;
    if (t >= 3) { let kind = kindAt(X, Y);
      if (kind === 'iron' && t >= 4 && lavaAt(X, Y) >= 0) { for (let j = 0; j < 4; j++) { const xx = X + (j & 1) / 2, yy = Y + (j >> 1) / 2, q = lavaAt(xx, yy), n = vn(xx / 3.1 + 40, yy / 2.3 + 9); D32[p0 + (j & 1) + (j >> 1) * N] = pk(q < 0 || q > .8 ? LAVA_C[hash(xx * 2, yy * 2) < .5 ? 3 : 4] : n > .62 ? LAVA_C[3] : n > .54 ? LAVA_C[0] : n < .3 ? LAVA_C[2] : LAVA_C[1]); } continue; }
      if (!ISLEPAL[kind]) kind = t === 5 && kind !== 'frost' && jungle(X, Y) + (hash(X * 3 + 11, Y * 7 + 5) - .5) * .16 > .66 && !(X > O.x - 45 && X < O.x + 175 && Y > O.y + 10 && Y < O.y + 215) ? 'dense' : null;
      if (kind) { it = isleTex(kind, T32); tx = it[t]; } }
    { const lo = Math.min(T[i - 1], T[i + 1], T[i - M], T[i + M]); if (lo < t && !(t === 2 && lo === 1)) col = it && t === 5 ? it.rim5 : it && t === 4 && it.rim4 ? it.rim4 : t === 5 ? gr : RIM[t] || 0; }
    const p = y * 2 * N + x * 2;
    if (col) { D32[p] = D32[p + 1] = D32[p + N] = D32[p + N + 1] = col; }
    else { const u = (X * 2) & 127, v = (Y * 2) & 127, q = v * 128 + u; D32[p] = tx[q]; D32[p + 1] = tx[q + 1]; D32[p + N] = tx[q + 128]; D32[p + N + 1] = tx[q + 129]; }
  }
  const set = (X, Y, col) => { const x = X - x0, y = Y - y0; if (x < 0 || y < 0 || x >= CHK || y >= CHK) return; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const p = ((y * 2 + dy) * N + x * 2 + dx) * 4; D[p] = col[0]; D[p + 1] = col[1]; D[p + 2] = col[2]; } };
  for (let y = -2; y < CHK + 2; y++) for (let x = -3; x < CHK + 3; x++) { // water sparkles stay; textured grass has its own tufts
    const X = x0 + x, Y = y0 + y; if (hash(X * 5 + 3, Y * 11 + 7) > 1 / 220) continue;
    if (tAt(X, Y) === 0 && tAt(X + 3, Y) === 0) { set(X, Y, COL.water3); set(X + 1, Y - 1, COL.water3); set(X + 2, Y - 1, COL.water3); set(X + 3, Y, COL.water3); }
  }
  g.putImageData(im, 0, 0); g.imageSmoothingEnabled = false;
  decals.query(x0, y0, x0 + CHK - 1, y0 + CHK - 1, d => {
    if (d.path) { g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = '#f4f1d8'; g.fillRect(d.x - x0, d.y - y0, 4, 3); g.fillStyle = '#d9d4b4'; g.fillRect(d.x - x0, d.y - y0 + 3, 4, 1); return; }
    const s = S[d.k], a = WART && WART[d.k];
    if (a && (d.k === 'dock' || d.k === 'wreck')) { const sp = WSPEC[d.k], im = a.f[0]; g.setTransform(1, 0, 0, 1, 0, 0);
      const cxw = d.x + s.o.w / 2, cyw = d.k === 'dock' ? d.y + s.o.h / 2 : d.y + s.o.h; g.drawImage(im, Math.round((cxw - x0) * 2 - sp[1] / 2), Math.round((cyw - y0) * 2 - (d.k === 'dock' ? sp[2] / 2 : sp[2]))); return; }
    if (d.k === 'bush') { const q = 'bush_' + kindAt(d.x + 7, d.y + 6), n = WART && WART[q] ? q : 'bush'; if (WART && WART[n]) { const im = WART[n].f[0], sp = WSPEC[n]; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(im, Math.round((d.x + s.o.w / 2 - x0) * 2 - sp[4]), Math.round((d.y + s.o.h - 1 - y0) * 2 - sp[5])); return; } }
    g.setTransform(2, 0, 0, 2, 0, 0); g.drawImage(s.img, d.x - x0, d.y - y0);
  });
  WCH.set(key, c); if (WCH.size > 40) WCH.delete(WCH.keys().next().value);
  return c;
}
const chunkReady = (cx, cy) => TEXR ? WCH.has(cx * 4096 + cy) : chunks.has(cx * 4096 + cy);
XT.world = { ready: () => !!WART && !!TEXR, names: () => Object.keys(WART || {}), tex: () => Object.keys(TEX) };
// test hook: put a build or wall down without builder mode
XT.world.add = (kind, x, y) => { const B = BUILDS.find(b => b.id === kind); const w = B ? B.w : 8, h = B ? B.h : 8;
  if (WALLHP[kind]) return addWall(x, y, 8, 8, kind, WALLHP[kind], 0, kind === 'gate' ? { gate: true } : {});
  const o = { kind, x, y, w, h, layer: 0, hp: buildHP(kind), cd: 0, ht: 0 }; G.builds.push(o); buildGrid.add(o, x, y, x + w - 1, y + h - 1); return 1; };

// ---- x_ag_hud.js ----
// ================= weapons, icons and HUD (sprite handoff v8) =================
var IMGP = k => `img/${k}.png`;
var WPNS = ['spear', 'machete', 'baxe', 'club', 'katana', 'trident', 'staff', 'sling', 'bow', 'xbow', 'pistol', 'knife', 'bomb'];
var ICN = { coins: 'coins', wood: 'wood', stone: 'stone', fiber: 'fiber', scrap: 'scrap', food: 'food', bandage: 'bandage', stew: 'stew', arrow: 'arrow', shot: 'shot', knife: 'knife', bomb: 'bomb',
  pick: 'pick', shovel: 'shovel', axe: 'axe', rod: 'rod', lantern: 'lantern', raft: 'raft', sail: 'sail', spear2: 'spear', spear3: 'spear' };
for (const w of WPNS) ICN[w] = w;
// 32 px icons for the hotbar, the bag and the recipe lists; 24 px for counters
function icon32(k) { const n = ICN[k]; return n ? IMGP('ic_' + n + '_32') : null; }
const icon24 = k => ICN[k] ? IMGP('ic_' + ICN[k] + '_24') : null;
for (const w of WPNS) PIU['w_' + w] = IMGP('ic_' + w + '_32');
Object.assign(PIU, { a_arrow: IMGP('ic_arrow_32'), a_shot: IMGP('ic_shot_32'), i_band: IMGP('ic_bandage_32'), i_fish: IMGP('ic_stew_32'), raftI: IMGP('ic_raft_32'), sailI: IMGP('ic_sail_32'),
  t_pick: IMGP('ic_pick_32'), t_shovel: IMGP('ic_shovel_32'), t_axe: IMGP('ic_axe_32'), t_rod: IMGP('ic_rod_32'), t_lantern: IMGP('ic_lantern_32') });
for (const t of TOOLS) if (icon24(t.id)) TOOLIMG[t.id] = icon24(t.id);
if (ITEMDEF.raft) ITEMDEF.raft.ic = IMGP('ic_raft_32'); if (ITEMDEF.sail) ITEMDEF.sail.ic = IMGP('ic_sail_32');
for (const k in IC) IC[k] = IMGP('ic_' + k + '_24');
for (const it of ITEMS || []) if (it.id === 'arrow' || it.id === 'shot') it.ic = IMGP('ic_' + it.id + '_32');
const fmtN = n => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'K' : n;
// ---- weapons in the hand: one sprite each, pointing right, pivot on the grip ----
var WHAND = {};
{ const HP = { spear: [5, 3], machete: [4, 3], baxe: [4, 11], club: [6, 5], katana: [6, 6], trident: [5, 5], staff: [5, 6], sling: [4, 6], bow: [2, 16], xbow: [9, 11], pistol: [8, 3], knife: [5, 2], bomb: [2, 4] };
  for (const id in HP) { const im = new Image(); im.onload = () => { WHAND[id] = { img: im, px: HP[id][0], py: HP[id][1] }; }; im.src = 'sprites/wh_' + id + '.png'; } }
function drawWeaponV2(p, bob, Wo) {
  const W = Wo || curWeapon(), hx = p.x + p.face * 5, hy = p.y - 6 - bob;
  const s = WHAND[W.id.startsWith('spear') ? 'spear' : W.id]; if (!s) return false;
  if (W.type === 'Thrown' && p.atk > 0) return true; // the projectile is in flight
  const aim = Math.atan2(p.fy, p.fx); let a = aim, reach = 0;
  if (W.type === 'Melee' || W.type === 'Magic') {
    if (p.atk > 0 && W.swing) a = aim + (p.atk / .22 - .5) * 2.4 * p.face; // slash arc
    else if (p.atk > 0) reach = p.atk > .11 ? 4 : 1; // thrust: slide forward
    else a = -Math.PI / 2 + p.face * .35; // carried upright, tilted forward
  }
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round((hx + Math.cos(a) * reach) * RS) / RS, Math.round((hy + Math.sin(a) * reach) * RS) / RS);
  ctx.rotate(a); if (Math.cos(a) < 0) ctx.scale(1, -1); ctx.scale(V2PX, V2PX);
  ctx.drawImage(s.img, -s.px, -s.py, s.img.width, s.img.height); ctx.restore(); return true;
}
// ---- speech bubbles: smaller, pivot on the tail tip, at most 3 (nearest to you) ----
var BUB = {}, BUBF = [], BUBOK = null;
for (const k of ['ex', 'coin', 'ham', 'heart', 'skull']) { const im = new Image(); im.onload = () => { const c = mk(20, 22, g => g.drawImage(im, 0, 0)); c.nosh = 1; BUB['b_' + k] = c; }; im.src = 'sprites/ui_b_' + k + '.png'; }
function bubbleAt(k, x, y) {
  const c = BUB[k], s = S[k]; if (!c || !s) return false;
  const bx = x + s.o.ox + s.o.w / 2, by = y + s.o.oy + s.o.h, d = Math.hypot(bx - G.p.x, by - G.p.y), id = Math.round(bx) + ',' + Math.round(by);
  BUBF.push([d, id]); if (BUBOK && !BUBOK.has(id) && BUBOK.size >= 3) return true;
  wDrawImg(c, bx, by, 9, 21); return true;
}
function bubbleFrame() { if (!BUBF.length && !BUBOK) return; BUBF.sort((a, b) => a[0] - b[0]); BUBOK = new Set(BUBF.slice(0, 3).map(b => b[1])); BUBF = []; }
function wDrawImg(im, wx, wy, ix, iy) { const x = Math.round((wx - ix * .5) * RS) / RS, y = Math.round((wy - iy * .5) * RS) / RS; ctx.save(); ctx.translate(x, y); ctx.scale(.5, .5); ctx.drawImage(im, 0, 0); ctx.restore(); }
// ---- HUD bits ----
function hudV2(night, cave, left) {
  const dial = document.querySelector('#phase .dial'); if (!dial) return;
  const pct = night ? 100 * Math.min(1, left / (G.waveTotal || 1)) : 100 * (1 - G.t / G.dayLen);
  dial.style.setProperty('--p', Math.max(0, pct).toFixed(1)); $('pleft').textContent = night && !cave ? left : '';
  document.body.classList.toggle('night', night && !cave);
}
$('mute').innerHTML = '<img src="img/ic_sound_32.png" alt=""><em>M</em>';
XT.hud = { wh: () => Object.keys(WHAND), bub: () => Object.keys(BUB), icon32 };
// phones: fewer counters (only what you have), and the guide box opens on a tap
var PHONEHUD = matchMedia('(pointer:coarse) and (max-height:520px),(pointer:coarse) and (max-width:560px)');
PHONEHUD.addEventListener?.('change', () => { $('res').dataset.k = ''; if (G) hudUpdate(); });
document.addEventListener('click', e => { const c = e.target.closest && e.target.closest('#coach'); if (c && !e.target.closest('button')) c.classList.toggle('open'); });

// ---- x_ah_attack.js ----
// ================= the hero's attack animations (sprite handoff v9) and the spear combo (v2) =================
var ATKS = { machete: ['hero_machete-slash', 'hero_machete-backslash'], baxe: ['hero_baxe-chop'], club: ['hero_club-smash'], katana: ['hero_katana-slash', 'hero_katana-upslash'], trident: ['hero_trident-lunge'],
  staff: ['hero_staff-cast'], sling: ['hero_sling-shoot'], bow: ['hero_bow-shoot'], xbow: ['hero_xbow-shoot'], pistol: ['hero_pistol-fire'], knife: ['hero_knife-throw'], bomb: ['hero_bomb-lob'] };
var AREL = { sling: 4, bow: 4, xbow: 3, pistol: 3, knife: 2, bomb: 4 }, AIMP = { baxe: 5, club: 5 };
var PEND = []; // shots and hits waiting for their animation frame
const isSpear = W => W && W.id && W.id.startsWith('spear');
function later(t, fn) { PEND.push({ t: time + t, fn, g: G }); }
function pendTick() { if (!PEND.length) return; const now = PEND.filter(q => q.g === G && q.t <= time); PEND = PEND.filter(q => q.g === G && q.t > time); for (const q of now) q.fn(); }
// start the weapon's own sheet; returns how long until a shot should leave the hand
function heroAtkStart(p, W) {
  const L = ATKS[W.id]; if (!L || !V2READY || p !== G.p) return 0;
  const prev = p._wa; let k = L[0]; if (L.length > 1 && prev && prev.id === W.id && time - prev.end < .6 && prev.k === L[0]) k = L[1];
  const s = V2[k]; p._wa = { k, id: W.id, t0: time, end: time + s.n / s.fps };
  if (AIMP[W.id]) later((AIMP[W.id] - 1) / s.fps, () => { G.shake = Math.max(G.shake, .1); });
  return AREL[W.id] ? (AREL[W.id] - 1) / s.fps : 0;
}
// a shot that leaves on the release frame (same values as the instant one)
function shotOut(s, delay) { if (delay > 0) later(delay, () => G.shots.push(s)); else G.shots.push(s); }
const heroAnimOn = p => !!(p._wa && time < p._wa.end && V2[p._wa.k]);
// the sheet already has the weapon in it: no hand sprite while it plays, or while the spear is held (armed sheets)
function heroHasWeapon(p) { if (p !== G.p || !V2READY) return false; if (heroAnimOn(p)) return true; return isSpear(curWeapon()) && !SPEAR.fly && !SPEAR.out && !p.fish && !p.boat; }
// ---- the spear: thrust -> sweep -> spin, and a throw on its own button ----
var SPEAR = { fly: null, out: null, tip: 0 };
const SPM = ['hero_thrust', 'hero_sweep', 'hero_spin'];
function spearAttack(p, W, bonus) {
  if (SPEAR.fly || SPEAR.out) { // empty-handed: a shove
    p.atk = .22; p.cd = .45; for (const z of G.zs) { if (z.layer !== p.layer) continue; const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy); if (d < 10) hurtZombie(z, 1, dx, dy, d, 6); }
    G.zs = G.zs.filter(z => z.hp > 0); if (!SPEAR.tip) { SPEAR.tip = 1; toast('Your spear is on the ground. Walk over it to pick it up'); } return; }
  const prev = p._wa; let m = 0;
  if (prev && prev.id === 'spear') { const i = SPM.indexOf(prev.k), s = V2[prev.k], f = Math.floor((time - prev.t0) * s.fps); if (i >= 0 && i < 2 && (f >= s.n - 2 || time - prev.end < .25)) m = i + 1; }
  const k = SPM[m], s = V2[k]; p._wa = { k, id: 'spear', t0: time, end: time + s.n / s.fps, lock: 1 };
  p.atk = .22; p.cd = Math.max(.12, (s.n - 2) / s.fps); sfx(m === 2 ? 180 : 230, .06, 'square', .03, -100); if (!aimOn()) meleeTurn(W);
  const af = s.combat.active_frames, fx = p.fx, fy = p.fy, dmg = W.dmg + bonus + (m === 2 ? 1 : 0);
  later((af[0] - 1) / s.fps, () => {
    if (G.p !== p) return; HITW = 'spear'; const R = (s.combat.reach_px || s.combat.radius_px) * V2PX;
    for (const z of G.zs) { if (z.layer !== p.layer || z.hp <= 0) continue;
      const dx = z.x - p.x, dy = (z.y - p.y) / .6, d = Math.hypot(dx, dy); let hit = false; // N/S reach is 0.6x (the camera tilt)
      if (m === 0) { const along = dx * fx + dy * fy, side = Math.abs(dx * fy - dy * fx); hit = (along > -2 && along < R && side < s.combat.width_px * V2PX * .5 + 3) || d < 6; }
      else if (m === 1) hit = d < R && (dx * fx + dy * fy) > -3;
      else hit = d < R;
      if (hit) { FXSRC = m ? 'machete' : ''; hurtZombie(z, dmg, z.x - p.x, z.y - p.y, Math.max(1, Math.hypot(z.x - p.x, z.y - p.y)), W.kb + (m === 2 ? 4 : 0)); FXSRC = ''; if (W.stun) z.stun = W.stun; } }
    HITW = null; G.zs = G.zs.filter(z => z.hp > 0); if (m === 2) G.shake = Math.max(G.shake, .08); });
}
function spearThrow() {
  const p = G.p, W = curWeapon(); if (!running || paused || !isSpear(W) || SPEAR.fly || SPEAR.out || p.cd > 0 || p.boat || G.build || (heroLocked(p) && !p._wa.tool) || !V2READY) return;
  const s = V2.hero_throw, sp = s.combat; if (!aimOn()) { const z = aimTarget({ ...W, range: 90 }); if (z) { const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy) || 1; p.fx = dx / d; p.fy = dy / d; } }
  p._wa = { k: 'hero_throw', id: 'spear', t0: time, end: time + s.n / s.fps, lock: 1 }; p.cd = s.n / s.fps; sfx(300, .08, 'triangle', .04, -200);
  const fx = p.fx, fy = p.fy, dmg = (W.dmg + pdmg() - 1 + wBonus(W)) * 2, L = p.layer;
  later((sp.spawn_projectile_on_frame - 1) / s.fps, () => { const v = sp.suggested_speed_px_per_s * V2PX * 2;
    SPEAR.fly = { x: p.x + fx * sp.spawn_offset_px.forward * V2PX, y: p.y + fy * 3, h: 10, vx: fx * v, vy: fy * v, t: 0, life: .75, dmg, layer: L, a: Math.atan2(fy, fx) }; SPEAR.tip = 0; });
}
function spearTick(dt) {
  const f = SPEAR.fly, p = G.p;
  if (f) { f.t += dt; const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt;
    const solid = f.layer === 1 ? cSolidPx(nx, ny) : (wallAt(nx, ny, false, 0) || tAt(nx, ny) < 1);
    let hitZ = null; for (const z of G.zs) if (z.layer === f.layer && z.hp > 0 && Math.abs(z.x - nx) < 6 && Math.abs(z.y - ny) < 6) { hitZ = z; break; }
    if (hitZ) { FXSRC = 'spear'; hurtZombie(hitZ, f.dmg, f.vx, f.vy, Math.hypot(f.vx, f.vy), 10); FXSRC = ''; G.zs = G.zs.filter(z => z.hp > 0); }
    if (hitZ || solid || f.t >= f.life) { SPEAR.out = { x: hitZ ? hitZ.x : f.x, y: hitZ ? hitZ.y + 2 : f.y, layer: f.layer, a: f.a, t: time }; SPEAR.fly = null; if (!hitZ) sfx(140, .05, 'square', .03); }
    else { f.x = nx; f.y = ny; } }
  const o = SPEAR.out;
  if (o) { if (o.layer === p.layer && Math.hypot(o.x - p.x, o.y - p.y) < 9) { SPEAR.out = null; sfx(520, .06, 'square', .04, 120); }
    else if (time - o.t > 25 || o.layer !== p.layer || Math.hypot(o.x - p.x, o.y - p.y) > 320 || p.boat) { SPEAR.out = null; toast('You fetch your spear back'); } }
  if (!isSpear(curWeapon()) && (SPEAR.fly || SPEAR.out)) { SPEAR.fly = null; SPEAR.out = null; }
}
function spearDraw(L) {
  const f = SPEAR.fly, o = SPEAR.out;
  if (f && f.layer === G.p.layer) L.push([f.y, () => { v2shadow(f.x, f.y, 4, 1.2, .25); const s = V2.spearfly_fly; if (!s) return; const row = ((Math.round(Math.atan2(f.vx, f.vy) / (Math.PI / 4)) % 8) + 8) % 8; v2draw('spearfly_fly', Math.floor(f.t * s.fps) % s.n, row, f.x, f.y - f.h); }]);
  if (o && o.layer === G.p.layer) L.push([o.y, () => { const w = WHAND.spear; if (!w) return; ctx.save(); ctx.translate(Math.round(o.x * RS) / RS, Math.round((o.y - 1) * RS) / RS); ctx.rotate(Math.cos(o.a) < 0 ? Math.PI - .25 : .25); ctx.scale(Math.cos(o.a) < 0 ? -V2PX : V2PX, V2PX); ctx.drawImage(w.img, -24, -3, w.img.width, w.img.height); ctx.restore();
    if (Math.floor(time * 3) % 3 === 0) px(o.x + 3, o.y - 3, '#fff6c2'); }]);
}
const heroLocked = p => !!(p._wa && p._wa.lock && time < p._wa.end);
// T on the keyboard, Y on a pad, the small button by A on touch screens
addEventListener('keydown', e => { if ((e.key === 't' || e.key === 'T') && !e.repeat && !e.ctrlKey && !e.metaKey && G && document.activeElement?.tagName !== 'INPUT') spearThrow(); });
var TBTN = el('button', { class: 'btn', id: 'tbtn', 'aria-label': 'Throw the spear (T)', hidden: '' }, $('touch'));
TBTN.innerHTML = '<img src="img/ic_spear_32.png" alt="">'; TBTN.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); spearThrow(); });
setInterval(() => { if (!G) return; const on = isSpear(curWeapon()) && !SPEAR.fly && !SPEAR.out && !G.build; if (TBTN.hidden === on) TBTN.hidden = !on; }, 250);
let padY = false; setInterval(() => { const gp = navigator.getGamepads && [...navigator.getGamepads()].find(g => g); const b = !!(gp && gp.buttons[3] && gp.buttons[3].pressed); if (b && !padY) spearThrow(); padY = b; }, 50);
XT.atk = { wa: () => G.p._wa && { ...G.p._wa, on: heroAnimOn(G.p) }, spear: () => ({ fly: !!SPEAR.fly, out: SPEAR.out && { ...SPEAR.out } }), thr: () => spearThrow(), pend: () => PEND.length };
XT.attack = () => attack();

// ---- x_ai_cast.js ----
// ================= the cast: 24 characters from the old atlas as 8-direction sheets (sprite handoff v3-v5) =================
var CAST = { walker: 1, drowned: 1, bloater: 1, climber: 1, burrower: 1, spitter: 1, frost: 1, magma: 1, creeper: 1, sailor: 1, ghost: 1, crab: 1, king: 1, hive: 1, captain: 1,
  farmer: 1, builder: 1, guard: 1, scav: 1, medic: 1, trader: 1, hurt: 1, goat: 1, dog: 1, hound: 1, runner: 1, breaker: 1, bomber: 1, shield: 1, shieldless: 1 };
const castSheets = spr => spr === 'ghost' ? ['ghost_float', 'ghost_float'] : [spr + '_idle', spr + '_walk'];
// draw o as spr with its pivot on (x, y); clip sinks the feet into water by that many world units
function castDraw(o, spr, x, y, white, clip) {
  if (!V2READY || !CAST[spr]) return null; const [idle, walk] = castSheets(spr); if (!V2[idle]) return null;
  const atk = o._an && o._an.endsWith('_attack'), row = atk && o._adx != null ? v2row(o, o._adx, o._ady) : v2move(o);
  let [k, f] = v2frame(o, (o._mv > 0 || o.moving > 0) && !atk ? walk : idle); if (spr === 'shieldless') k = k.replace('shield_', 'shieldless_'); const s = V2[k], big = s.fw >= 80;
  if (!clip) v2shadow(x, y, big ? 9 : 4.5, big ? 2.6 : 1.6, spr === 'ghost' ? .18 : .3);
  if (clip) { ctx.save(); ctx.beginPath(); ctx.rect(x - 60, y - 120, 120, 120); ctx.clip(); v2draw(k, f, row, x, y + clip, white); ctx.restore(); }
  else v2draw(k, f, row, x, y, white);
  return true;
}
// enemy attack: play the sheet once and land the hit on its active frame, if you are still in reach
function zAttack(z, tgt, hit) {
  const k = (z.crew != null ? 'sailor' : z.type) + '_attack', s = V2READY && V2[k]; if (!s) { hit(); return; }
  z._adx = tgt.x - z.x; z._ady = tgt.y - z.y; v2play(z, k);
  const af = s.combat && s.combat.active_frames ? s.combat.active_frames[0] : 3, reach = Math.max(9, (s.combat?.reach_px || s.combat?.radius_px || 18) * V2PX + 3);
  later((af - 1) / s.fps, () => { if (z.hp <= 0 || !G.zs.includes(z) || z.stun > 0) return; if (tgt.layer != null && tgt !== G.p && tgt.layer !== z.layer) return;
    const L = tgt === G.p ? G.p.layer : (tgt.layer || 0); if (L !== z.layer || Math.hypot(tgt.x - z.x, tgt.y - z.y) > reach) return; hit(); });
}
// the dog: walk, dig, and idle variants picked at random (sit, lie, stand)
function drawDogV2(d) {
  if (!V2READY || !V2.dog_idle) return false; const row = v2move(d);
  let base = d.mode === 'dig' ? 'dog_dig' : d.moving > 0 || d._mv > 0 ? 'dog_walk' : null;
  if (!base) { if (!d._iv || time > d._ivt) { const opts = d.mode === 'wild' ? ['dog_sit', 'dog_lie'] : ['dog_idle', 'dog_sit', 'dog_lie']; d._iv = opts[Math.floor(rand() * opts.length)]; d._ivt = time + 5 + rand() * 6; } base = d._iv; }
  v2shadow(d.x, d.y, 4, 1.4, .25); const [k, f] = v2frame(d, base); return v2draw(k, f, row, d.x, d.y - (d.bite > 0 ? 1 : 0));
}
// the goat: graze plays once and holds its last frame while it eats
function drawGoatV2(a) {
  if (!V2READY || !V2.goat_idle) return false; const row = v2move(a);
  v2shadow(a.x, a.y, 4.5, 1.5, .25);
  if (a.peck > 0) { const s = V2.goat_graze; if (!a._gz) a._gz = time; return v2draw('goat_graze', Math.min(s.n - 1, Math.floor((time - a._gz) * s.fps)), row, a.x, a.y); }
  a._gz = 0; const [k, f] = v2frame(a, a.moving > 0 || a._mv > 0 ? 'goat_walk' : 'goat_idle'); return v2draw(k, f, row, a.x, a.y);
}
// the spitter's glob in flight
function drawGlob(a, xx, yy, k) {
  const s = V2READY && V2.spit_fly; if (!s) return false; const gx = a.x0 + (a.x1 - a.x0) * k, gy = a.y0 + 10 + (a.y1 - a.y0 - 10) * k;
  v2shadow(gx, gy, 2.5, .9, .2); const row = ((Math.round(Math.atan2(a.x1 - a.x0, a.y1 - a.y0) / (Math.PI / 4)) % 8) + 8) % 8;
  return v2draw('spit_fly', Math.floor(a.t * s.fps) % s.n, row, xx, yy);
}
XT.cast = { ready: () => V2READY, has: k => !!V2[k] };
function castScaled(z, hy, water) { const spr = z.type === 'shield' && !(z.sh > 0) ? 'shieldless' : z.crew != null ? 'sailor' : z.type, k = ZSCALE[z.type] || (z.elite ? 1.25 : 1); if (k === 1) return castDraw(z, spr, z.x, z.y - hy, z.flash > 0, water ? 7 : 0); ctx.save(); ctx.translate(z.x, z.y - hy); ctx.scale(k, k); ctx.translate(-z.x, -(z.y - hy)); const r = castDraw(z, spr, z.x, z.y - hy, z.flash > 0, water ? 7 : 0); ctx.restore(); return r; }

// ---- x_aj_level.js ----
// ================= experience and levels: XP from fights, nights and goals; a perk to pick on every level =================
var PERKS = [
  { id: 'heart', n: 'Big heart', d: '+1 max heart (and heal 1)', cap: 5 },
  { id: 'might', n: 'Heavy hands', d: '+1 damage with every weapon', cap: 3 },
  { id: 'haste', n: 'Quick strikes', d: 'Attack 8% faster', cap: 3 },
  { id: 'swift', n: 'Light feet', d: 'Move 7% faster', cap: 3 },
  { id: 'eagle', n: 'Eagle eye', d: 'Arrows, shots and throws fly 20% farther', cap: 2 },
  { id: 'greed', n: 'Treasure hunter', d: '+25% coins from kills', cap: 3 },
  { id: 'tough', n: 'Thick skin', d: 'Longer safe time after you get hit', cap: 2 },
  { id: 'mend', n: 'Mending', d: 'Heal 1 heart every minute (faster when taken twice)', cap: 2 },
  { id: 'forage', n: 'Forager', d: 'Chopping and mining often gives 1 extra', cap: 2 },
];
const prog = () => G && G.prog || { xp: 0, lvl: 1, perks: {} };
const perkN = id => (G && G.prog && G.prog.perks[id]) || 0;
const xpNeed = l => 30 + (l - 1) * 30; // XP to go from level l to l + 1
function xpOf(z) { if (z.boss) return 60; if (z.elite) return 30; if (z.type === 'stalker') return 14; return 3 + Math.round((z.coin || 1) * 1.5); }
var LVMUTE = 0, LVQ = 0; // level-ups waiting for their perk choice
function gainXP(n, x, y) {
  if (!G || !G.prog || !(n > 0) || G.visit) return; const P = G.prog; P.xp += n;
  if (x != null) dmgNum(x, y, n, '#7fe0f0', '+');
  while (P.xp >= xpNeed(P.lvl)) { P.xp -= xpNeed(P.lvl); P.lvl++; LVQ++; toast(`Level ${P.lvl}! Pick a perk when it's quiet`); jingle(); }
  lvHud(); if (LVQ) setTimeout(lvOpen, 700);
}
// ---- the choice ----
const LV = el('div', { class: 'over', id: 'lvlup', hidden: '', role: 'dialog', 'aria-label': 'Level up' }, $('talk').parentNode);
function lvOpen() {
  if (!LVQ || !LV.hidden || !G || !running || LVMUTE) return;
  // wait for a quiet moment: nothing hunting you, no banner on screen
  if (G.x.dead || G.x.grab || choirPend || G.x.trial || G.build || G.home || (G.x.boss && G.x.boss.hp > 0) || G.x.bannerT > 0 || G.zs.some(z => z.layer === G.p.layer && z.hp > 0 && Math.hypot(z.x - G.p.x, z.y - G.p.y) < 130) || ['talk', 'menu', 'paused', 'dead', 'board', 'arcpick', 'saves', 'settings', 'tour'].some(id => $(id) && !$(id).hidden)) { setTimeout(lvOpen, 1200); return; }
  const P = G.prog, open = PERKS.filter(k => (P.perks[k.id] || 0) < k.cap), pick = [];
  while (pick.length < 3 && open.length) pick.push(open.splice(Math.floor(rand() * open.length), 1)[0]);
  if (!pick.length) { LVQ = 0; return; }
  const have = PERKS.filter(k => P.perks[k.id]).map(k => `${k.n}${P.perks[k.id] > 1 ? ' ×' + P.perks[k.id] : ''}`).join(', ');
  LV.innerHTML = `<div class="card"><h2>Level ${P.lvl - LVQ + 1}</h2><p>Choose one perk. It lasts for the rest of the game.</p><div class="opts lvopts">${pick.map((k, i) => `<button class="btn" data-k="${k.id}"><b>${k.n}${P.perks[k.id] ? ` (${P.perks[k.id] + 1})` : ''}</b><small>${k.d}</small></button>`).join('')}</div>${have ? `<p class="fine">Your perks: ${have}</p>` : ''}</div>`;
  LV.hidden = false; paused = true; LV.querySelector('button').focus();
  LV.querySelectorAll('button').forEach(b => b.onclick = () => { const id = b.dataset.k; P.perks[id] = (P.perks[id] || 0) + 1; if (id === 'heart') { G.p.max++; G.p.hp = Math.min(G.p.max, G.p.hp + 1); }
    LVQ--; LV.hidden = true; paused = false; sfx(880, .12, 'square', .05, 300); toast(`${PERKS.find(k => k.id === id).n}!`); hudUpdate(); lvHud(); if (LVQ) setTimeout(lvOpen, 300); autosave(); });
}
// ---- HUD: level badge and bar next to the day ----
{ const d = $('daytext'); if (d) el('span', { id: 'lvl', html: '<b>LV 1</b><i><u></u></i>' }, d); }
function lvHud() { const e = $('lvl'); if (!e || !G || !G.prog) return; const P = G.prog; e.querySelector('b').textContent = 'LV ' + P.lvl; e.querySelector('u').style.width = Math.min(100, 100 * P.xp / xpNeed(P.lvl)).toFixed(0) + '%'; e.title = `Level ${P.lvl}: ${P.xp}/${xpNeed(P.lvl)} XP`; }
// mending ticks once a second; it also catches up a level-up that waited for a closed menu
var MENDT = 0; setInterval(() => { if (!G || !running || paused || !G.prog) return; lvHud(); const m = perkN('mend'); if (!m) return; MENDT += 1; if (MENDT >= (m >= 2 ? 40 : 60)) { MENDT = 0; if (G.p.hp < G.p.max && !G.x.dead) { G.p.hp++; hudUpdate(); dmgNum(G.p.x, G.p.y - 20, 1, '#7dd87d', '+'); } } }, 1000);
XT.level = { mute: v => { LVMUTE = v; }, force: () => { LVMUTE = 0; if (G) { G.zs.length = 0; G.x.bannerT = 0; } lvOpen(); }, prog: () => G.prog && JSON.parse(JSON.stringify(G.prog)), gain: n => gainXP(n), need: xpNeed, pick: i => LV.querySelectorAll('button')[i]?.click(), open: () => !LV.hidden };

// ---- x_ak_outpost.js ----
// ================= enemy outposts on the outer islands =================
// Three walled camps per island, held by the island's dead and an elite warlord. Clear one for loot and XP; it stays cleared.
var POSTS = [];
var POSTG = { palm: ['crab', 'walker', 'crab'], frost: ['frost', 'bloater', 'frost'], iron: ['magma', 'climber', 'walker'], jungle: ['walker', 'spitter', 'walker'], reef: ['sailor', 'drowned', 'sailor'], light: ['ghost', 'walker', 'sailor'] };
var POSTL = { palm: 'crab', frost: 'frost', iron: 'magma', jungle: 'walker', reef: 'sailor', light: 'ghost' }; // the warlord's kind
// placed once, from the world seed, while the islands are built
function postsGen(R, land, clearAround) {
  for (let i = 1; i < ISLES.length; i++) { const s = ISLES[i], B = s.bc; let n = 0;
    for (let k = 0; k < 2500 && n < 3; k++) { const a = R() * 6.283, d = 110 + R() * 620, x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d);
      if (isleAt(x, y) !== i || Math.hypot(x - B.x, y - B.y) < 140 || POSTS.some(o => Math.hypot(o.x - x, o.y - y) < 170)) continue;
      if (![[0, 0], [-34, 0], [34, 0], [0, -26], [0, 26], [-26, -18], [26, -18], [-26, 18], [26, 18], [0, 34]].every(([dx, dy]) => land(x + dx, y + dy))) continue;
      if (s.kind === 'iron' && lavaAt(x, y, 40) >= 0) continue;
      clearAround(x, y, 44); POSTS.push({ id: i + '.' + n, i, kind: s.kind, x, y, n }); n++; } }
}
const postDone = o => !!(G && G.x.posts && G.x.posts[o.id]);
var POSTA = {}; // the camps whose guards are up right now
function postsTick() {
  if (!G || G.visit || coopGuest() || !POSTS.length) return; const p = G.p;
  for (const o of POSTS) { if (postDone(o)) continue; const d = p.layer === 0 ? Math.hypot(p.x - o.x, p.y - o.y) : 1e9, A = POSTA[o.id];
    if (!A && d < 210) {
      const zs = [], diff = o.i, kinds = POSTG[o.kind], n = 3 + Math.min(5, diff) + (G.day > 8 ? 1 : 0);
      for (let k = 0; k < n; k++) { const a = k / n * 6.283, z = addZombie(kinds[k % kinds.length], o.x + Math.cos(a) * 18, o.y + Math.sin(a) * 13, false, 0, false); z.home = { x: o.x + Math.cos(a) * 14, y: o.y + Math.sin(a) * 10 }; z.post = o.id; zs.push(z); }
      const w = addZombie(POSTL[o.kind], o.x, o.y + 4, false, 0, false); w.home = { x: o.x, y: o.y + 4 }; w.post = o.id; w.elite = 1; w.hp = w.max = (w.hp + 2) * 4; w.dmg = 2; w.coin = (w.coin || 1) * 4; w.spd *= .9; zs.push(w);
      for (const z of zs) z.max = z.max || z.hp;
      POSTA[o.id] = { zs }; postSpawned(o, zs);
      if (!(G.x.postSeen = G.x.postSeen || {})[o.id]) { G.x.postSeen[o.id] = 1; banner('Enemy outpost!', `The dead of ${ISLES[o.i].name} hold this camp, led by a warlord. Clear it for loot.`); G.x.bannerT = 5; sfx(110, .5, 'sawtooth', .05, -40); }
    } else if (A) {
      const alive = A.zs.filter(z => z.hp > 0 && G.zs.includes(z));
      if (!alive.length) { delete POSTA[o.id]; postClear(o); }
      else if (d > 650) { G.zs = G.zs.filter(z => !A.zs.includes(z)); delete POSTA[o.id]; } // you left: they wait for you
    } }
}
function postClear(o) {
  (G.x.posts = G.x.posts || {})[o.id] = 1; const nk = Object.keys(NODEX).find(k => NODEX[k].isle === o.kind);
  const loot = { coins: 20 + o.i * 8, scrap: 2 }; if (nk) loot[NODEX[nk].give ? Object.keys(NODEX[nk].give)[0] : nk] = 3;
  const got = gain(loot); gainXP(40 + o.i * 5, o.x, o.y - 30); jingle(); burst(o.x, o.y - 10, '#ffd24a', 24, 45);
  const extra = postExtras(o), left = POSTS.filter(q => q.i === o.i && !postDone(q)).length;
  banner('Outpost cleared!', `${got}.${extra} ${left ? `${left} more on ${ISLES[o.i].name}.` : `${ISLES[o.i].name} is free of outposts!`}`); G.x.bannerT = 6; autosave();
}
// guards stay home: they chase you near their camp and walk back when you leave
function postLeash(z, tgt) { if (!z.home) return null; const far = !tgt || Math.hypot(tgt.x - z.home.x, tgt.y - z.home.y) > 150; if (!far) return null; return Math.hypot(z.x - z.home.x, z.y - z.home.y) > 6 ? [z.home.x, z.home.y] : 'stay'; }
// ---- drawing: a stake wall with a gap, a tent, a fire, crates and the war banner ----
function postsDraw(L) {
  for (const o of POSTS) { if (!vis(o.x, o.y, 70)) continue; const done = postDone(o);
    for (let k = 0; k < 16; k++) { if (k === 4 || k === 5) continue; const a = k / 16 * 6.283, x = Math.round(o.x + Math.cos(a) * 34), y = Math.round(o.y + Math.sin(a) * 25); L.push([y + 8, () => at(done ? 'f1' : 'f2', x - 4, y - 8)]); }
    postDecor(o, L, done); L.push([o.y - 6, () => at('tent', o.x - 14, o.y - 12)]);
    L.push([o.y + 14, () => { at('crate', o.x + 14, o.y + 6); at('crate', o.x + 20, o.y + 10); }]);
    L.push([o.y + 18, () => { if (!wPivot('bonfire', o.x - 12, o.y + 14, 0)) at('fire', o.x - 20, o.y + 10); else if (!done) wBottom('bigflame', o.x - 12, o.y + 12.5); }]);
    L.push([o.y + 2, () => flagAt(postKind(o) === 'camp' ? o.x + 6 : o.x - 2, o.y - 2, done, G.x.posts && G.x.posts[o.id] === 2)]);
  }
  // the warlord's pennant
  for (const z of G.zs) if (z.elite && z.layer === G.p.layer && vis(z.x, z.y)) L.push([z.y + .2, () => { const x = Math.round(z.x), y = Math.round(z.y - (V2[z.type + '_idle'] ? V2[z.type + '_idle'].py * V2PX + 4 : 22)), b = Math.floor(time * 4) % 2;
    ctx.fillStyle = '#2b2a33'; ctx.fillRect(x - 3, y - 4 - b, 7, 5); ctx.fillStyle = '#ffd24a'; ctx.fillRect(x - 2, y - 3 - b, 5, 3); ctx.fillStyle = '#a8202a'; ctx.fillRect(x - 1, y - 2 - b, 1, 1); ctx.fillRect(x + 1, y - 2 - b, 1, 1); }]);
}
function postsMini(g) { if (!G || !G.x) return; for (const o of POSTS) { const seen = G.x.postSeen && G.x.postSeen[o.id], vis2 = seen || G.x.visited[o.i]; if (!vis2) continue;
  g.fillStyle = '#1a1324'; g.fillRect((o.x / MMS | 0) - 2, (o.y / MMS | 0) - 2, 4, 4); g.fillStyle = postDone(o) ? '#4fa04a' : (Math.floor(time * 2) % 2 ? '#e5484d' : '#ff8a8a'); g.fillRect((o.x / MMS | 0) - 1, (o.y / MMS | 0) - 1, 2, 2); } }
XT.posts = { list: () => POSTS.map(o => ({ ...o, done: postDone(o) })), active: () => Object.keys(POSTA), tick: () => postsTick() };
function flagAt(X, Y, done, mine) { const x = Math.round(X), y = Math.round(Y), f = Math.floor(time * 3 + X) % 2; ctx.fillStyle = '#2b2a33'; ctx.fillRect(x, y - 22, 2, 23); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x, y - 21, 1, 21); if (done && mine === false) return;
  ctx.fillStyle = done ? '#2f6fb3' : '#a8202a'; ctx.fillRect(x + 2, y - 21 + f, 9, 6); ctx.fillRect(x + 2, y - 15 + f, 7 + f, 1); ctx.fillStyle = done ? '#ffd24a' : '#eeeae0'; ctx.fillRect(x + 5, y - 19 + f, 3, 2); ctx.fillRect(x + 5, y - 17 + f, 1, 1); ctx.fillRect(x + 7, y - 17 + f, 1, 1); }

// ---- x_al_isles.js ----
// ================= outer islands in the new art: tinted ground, lava, trees per biome; ambience; combat punch =================
const ISLEPAL = { // [grass low, high], [sand low, high], [wet low, high]
  frost: [null, ['#b4c6d9', '#eef4fa'], ['#9db3c9', '#c9d8e6']],
  iron: [['#544d5a', '#7a727c'], ['#574e48', '#8f847a'], ['#443d3a', '#655c55']],
  jungle: [['#42693a', '#668c45'], null, null],
  palm: [['#97b44e', '#b4c965'], null, null],
  reef: [['#b3b16a', '#d2d291'], null, null],
  dense: [['#7fae45', '#a3cc58'], null, null], // thick woods on the home island
  light: [['#6a7a72', '#8d9c86'], ['#aaa28a', '#ddd6bd'], null],
};
const ISLEAUT = { jungle: ['#6a5029', '#a0853f'], palm: ['#9f8639', '#c7b35c'], reef: ['#9a8648', '#d8c48a'] };
const lumOf = (r, g, b) => r * .3 + g * .59 + b * .11;
function tintTex(tex, lo, hi) {
  lo = hex(lo); hi = hex(hi); const L = []; for (let i = 0; i < tex.length; i += 4) L.push(lumOf(tex[i], tex[i + 1], tex[i + 2]));
  const S2 = L.slice().sort((a, b) => a - b), a = S2[S2.length * .02 | 0], b = S2[S2.length * .98 | 0] || a + 1, o = new Uint8ClampedArray(tex.length);
  for (let i = 0; i < L.length; i++) { const k = Math.max(0, Math.min(1.15, (L[i] - a) / (b - a || 1))); for (let c = 0; c < 3; c++) o[i * 4 + c] = lo[c] + (hi[c] - lo[c]) * k; o[i * 4 + 3] = 255; }
  return o;
}
var ISLET = new Map();
// packed ground textures for one biome in the current season: { 5, 4, 3, rim5, rim4 }
function isleTex(kind, base) {
  const s = seasonK(), key = kind + s; let r = ISLET.get(key); if (r) return r;
  const P = ISLEPAL[kind], pk = c => { c = hex(c); return (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0; };
  const g = kind === 'frost' || (s === 'winter' && kind !== 'iron' && kind !== 'light') ? null : (s === 'autumn' && ISLEAUT[kind]) || P[0];
  r = { 5: g ? tex32(tintTex(TEX.grass, g[0], g[1])) : tex32(TEX.grass_winter || TEX.grass), 4: P[1] ? tex32(tintTex(TEX.sand, ...P[1])) : base[4], 3: P[2] ? tex32(tintTex(TEX.wet || TEX.sand, ...P[2])) : base[3],
    rim5: pk(g ? g[0] : '#a9bbd0'), rim4: P[1] ? pk(P[1][0]) : 0 };
  ISLET.set(key, r); return r;
}
// new-art trees for the other islands, recoloured from the home trees (falls back to the old ones if pixels can't be read)
const TREEPAL = { ashtree: ['#26222c', '#8b8592', .02], ghosttree: ['#372a55', '#bda9e2', 0], jtree: ['#17482a', '#6fb34a', 0] };
function isleTrees(A) {
  for (const v of ['tree', 'tree2', 'tree3']) {
    if (A[v + '_winter'] && !A['snow' + v]) { A['snow' + v] = A[v + '_winter']; WSPEC['snow' + v] = WSPEC[v + '_winter']; }
    for (const k in TREEPAL) if (!A[k.replace('tree', v)]) try { const [lo, hi, em] = TREEPAL[k], a = hex(lo), b = hex(hi), src = A[v].f[0];
      const c = mk(src.width, src.height, g => { g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, src.width, src.height), d = im.data;
        for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const L = lumOf(d[i], d[i + 1], d[i + 2]);
          if (d[i + 1] > d[i] && d[i + 1] > d[i + 2] && L > 34) { const t = Math.max(0, Math.min(1, (L - 60) / 130)); for (let q = 0; q < 3; q++) d[i + q] = a[q] + (b[q] - a[q]) * t; if (em && hash(i, 7) < em) { d[i] = 255; d[i + 1] = 138; d[i + 2] = 58; } }
          else if (k === 'ashtree') { d[i] *= .55; d[i + 1] *= .5; d[i + 2] *= .55; } }
        g.putImageData(im, 0, 0); });
      const n = k.replace('tree', v); A[n] = { f: [c], ff: null }; WSPEC[n] = WSPEC[v]; } catch (e) {}
  }
}
const ISLETREE = { snowtree: 'snow', ashtree: 'ash', ghosttree: 'ghost', jtree: 'j', bananatree: 'banana', windtree: 'wind' };
// ---- ambience: snow on Frostfang, embers on Ironback, spores in the Mangrove, wisps by the lighthouse, butterflies at home ----
var IAMB = [];
const IAMBK = { frost: [70, ['#ffffff', '#dfeaf6']], iron: [34, ['#ff9a2e', '#ff5f2e', '#8d8590']], jungle: [30, ['#d9f27a', '#a8e05a']], light: [22, ['#cdbcf5', '#e8e2ff']], palm: [8, ['#ffd24a', '#ff8fb1']], home: [7, ['#ffe07a', '#ffffff', '#ff9ec0']], reef: [8, ['#ffffff', '#bfe9f5']] };
function iambTick(dt) {
  const p = G.p; if (p.layer !== 0 || p.boat || SET.shadows === false) { IAMB.length = 0; return; }
  const kind = ISLES[Math.max(0, isleAt(p.x, p.y))].kind, K = IAMBK[kind]; if (!K) { IAMB.length = 0; return; }
  if (IAMB.kind !== kind) { IAMB.length = 0; IAMB.kind = kind; }
  const night = G.phase !== 'day', fly = kind === 'home' || kind === 'palm' || kind === 'reef', want = fly && (night || wxNow().rain > .1) ? 0 : K[0];
  if (IAMB.length < want && rand() < .6) IAMB.push({ x: camX + rand() * VW, y: camY + rand() * VH, l: 3 + rand() * 5, t: 0, ph: rand() * 6.28, c: K[1][rand() * K[1].length | 0] });
  for (const a of IAMB) { a.t += dt; const w = Math.sin(a.ph + a.t * 1.7);
    if (kind === 'frost') { a.x += (-9 + w * 7) * dt; a.y += 17 * dt; } else if (kind === 'iron') { a.x += (5 + w * 6) * dt; a.y -= 11 * dt; }
    else if (fly) { a.x += Math.cos(a.ph + a.t * .7) * 15 * dt; a.y += (Math.sin(a.ph * 2 + a.t * 1.1) * 9 + w * 6) * dt; } else { a.x += w * 5 * dt; a.y += Math.cos(a.ph + a.t) * 3 * dt; } }
  for (let i = IAMB.length - 1; i >= 0; i--) { const a = IAMB[i]; if (a.t > a.l || a.x < camX - 20 || a.x > camX + VW + 20 || a.y < camY - 20 || a.y > camY + VH + 20) IAMB.splice(i, 1); }
}
function iambDraw() {
  const k = IAMB.kind, fly = k === 'home' || k === 'palm' || k === 'reef'; ctx.save();
  for (const a of IAMB) { ctx.globalAlpha = Math.min(1, a.t * 2, (a.l - a.t) * 1.5) * (k === 'light' || k === 'jungle' ? .75 : .95); ctx.fillStyle = a.c;
    if (fly) { const w = Math.floor(a.t * 11) % 2 ? 1.5 : .75; ctx.fillRect(a.x - w, a.y, w, 1.5); ctx.fillRect(a.x + .5, a.y, w, 1.5); } else ctx.fillRect(Math.round(a.x * 2) / 2, Math.round(a.y * 2) / 2, k === 'frost' && a.ph > 3 ? 1.5 : 1, k === 'frost' && a.ph > 3 ? 1.5 : 1); }
  ctx.restore();
}
// ---- hits: a short freeze, a white spark, and bodies that fall and fade ----
var HITFX = [], FALLEN = [];
function hitFx(z, dead, dx, dy) {
  if (z.layer !== G.p.layer) return; const drawn = fxHit(z, dead, dx, dy); if (!drawn) HITFX.push({ x: z.x, y: z.y - 8, a: rand() * 3, t: time, big: dead });
  if (!COOP.role) G.hs = Math.max(G.hs || 0, dead ? .06 : .03);
  if (dead && V2READY && !(drawn && FXGONE[z.type])) { const k = z.type === 'stalker' ? 'stalker_float' : castSheets(z.type)[0]; if (V2[k]) FALLEN.push({ k, r: z._r || 0, x: z.x, y: z.y, t: time, layer: z.layer, s: z.kx > 0 ? 1 : -1 }); }
}
function hitDraw(L) {
  fxDraw(L);
  FALLEN = FALLEN.filter(f => time - f.t < .55); HITFX = HITFX.filter(h => time - h.t < .13);
  for (const f of FALLEN) if (f.layer === G.p.layer) L.push([f.y - 1, () => { const q = (time - f.t) / .55; ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - q * q); ctx.translate(f.x + f.s * q * 5, f.y); ctx.rotate(f.s * Math.min(1, q * 2.2) * 1.35); v2draw(f.k, 0, f.r, 0, 0, q < .15); ctx.restore(); }]);
  if (HITFX.length) L.push([1e9, () => { for (const h of HITFX) { const q = (time - h.t) / .13, n = h.big ? 6 : 4, r0 = 2 + q * (h.big ? 8 : 5), r1 = r0 + (1 - q) * (h.big ? 9 : 6); ctx.strokeStyle = q < .5 ? '#ffffff' : '#ffe07a'; ctx.lineWidth = h.big ? 1.5 : 1; ctx.beginPath();
    for (let i = 0; i < n; i++) { const a = h.a + i / n * 6.283, c = Math.cos(a), s = Math.sin(a) * .8; ctx.moveTo(h.x + c * r0, h.y + s * r0); ctx.lineTo(h.x + c * r1, h.y + s * r1); } ctx.stroke(); } }]);
}

// ---- x_am_shell.js ----
// ================= title scene: the camp at dusk behind the menu =================
function titleScene(dt) {
  time += dt; G.phase = 'day'; G.t = G.dayLen * .9; G.dark = .66 + Math.sin(time * .15) * .05;
  const w = VW > 420 ? VW * .17 : 0; TOURCAM = { x: O.x + 62 - w + Math.sin(time * .08) * 10, y: O.y + 118 + Math.cos(time * .06) * 6, title: 1 };
}

// ---- x_an_caves.js ----
// Tide caves (art handoff v13): raised rock walls, wet stone floor, ore, gems, glowing algae and washed-up sea things.
// Look only: collision, mining, loot and the map are unchanged. Until the art has loaded, the old tiles are drawn.
const CVM = new Int8Array(256).fill(-1); [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,19,23,27,31,38,39,46,47,55,63,76,77,78,79,95,110,111,127,137,139,141,143,155,159,175,191,205,207,223,239,255].forEach((m, i) => { CVM[m] = i; });
const CVP = {"ladder":[0,0,24,42,12,38,1],"stal1":[25,0,22,23,11,19,1],"chest":[48,0,25,18,12,13,1],"algae1":[74,0,20,17,11,13,4],"stal2":[155,0,22,17,11,13,1],"amphora":[178,0,13,16,6,13,1],"anemone":[192,0,15,14,7,11,4],"coral1":[0,43,14,13,7,12,1],"coral2":[15,43,14,13,7,10,1],"gem1":[30,43,15,13,8,10,1],"gem3":[46,43,14,13,6,10,1],"algae2":[61,43,17,11,7,9,4],"gem2":[130,43,14,11,8,9,1],"kelp":[145,43,23,10,8,7,1],"ore2":[169,43,11,10,6,6,1],"ore1":[181,43,14,9,7,5,1],"ore3":[196,43,14,9,8,5,1],"scallop":[211,43,12,9,6,7,1],"conch":[224,43,15,8,7,6,1],"starfish":[240,43,12,8,6,5,1],"pebbles2":[0,57,14,7,9,5,1],"bones":[15,57,20,6,10,4,1],"pebbles1":[36,57,14,6,6,5,1]};   // name: [x, y, w, h, pivotX, pivotY, frames] in cave_props.png
const CVA = {}; let CVOK = false, CVMINED = null, CVMN = -1, CVLIT = [];
{ let n = 5; for (const k of ['floor', 'wall', 'shade', 'puddle', 'props']) { const im = new Image(); im.onload = () => { CVA[k] = im; if (!--n) CVOK = true; }; im.src = artURL('sprites/cave_' + k + '.png'); }
  const im = new Image(); im.onload = () => { CVA.crack = im; }; im.src = artURL('sprites/cave_crack.png'); }
LCOL.algae = '110,255,215'; CMC[0] = '#5d7284'; CMC[1] = '#25303c'; CMC[4] = '#141c28';
const cvSnap = v => Math.round(v * RS) / RS;
function cvProp(k, x, y, f = 0) { const s = CVP[k]; ctx.drawImage(CVA.props, s[0] + s[2] * (f % s[6]), s[1], s[2], s[3], cvSnap(x - s[4] / 2), cvSnap(y - s[5] / 2), s[2] / 2, s[3] / 2); }
// what lies on a floor tile: null, or [name, x, y, flat]. Decided by the tile's position, so it never moves.
function cvDecor(tx, ty) {
  const h = hash(tx * 3 + 911, ty * 5 + 77); if (h > .2) return null;
  if (CVMINED.has(ty * CW + tx)) return null;                       // a tile you dug out is bare rock
  const n = cAt(tx, ty - 1) !== 0, side = cAt(tx - 1, ty) !== 0 || cAt(tx + 1, ty) !== 0, s = cAt(tx, ty + 1) !== 0;
  const q = hash(tx * 7 + 13, ty * 11 + 5), glow = vn(tx / 9 + 40, ty / 9 + 90), x = tx * CT + 2.5 + hash(tx, ty + 31) * 3, y = ty * CT + 4 + hash(tx + 31, ty) * 3;
  if (n) {                                                         // at the foot of a wall: things that grow
    if (glow > .52) return q < .55 ? ['algae1', x, y] : q < .85 ? ['algae2', x, y] : ['anemone', x, y];
    return q < .22 ? ['stal1', x, y] : q < .42 ? ['stal2', x, y] : q < .54 ? ['coral1', x, y] : q < .66 ? ['coral2', x, y] : q < .78 ? ['algae2', x, y] : q < .86 ? ['amphora', x, y] : ['pebbles1', x, y, 1];
  }
  if (side || s) return h < .09 ? (q < .4 ? ['pebbles2', x, y, 1] : q < .7 ? ['kelp', x, y, 1] : ['pebbles1', x, y, 1]) : null;
  if (h < .035) return ['puddle', tx * CT + 4, ty * CT + 4, 1, Math.floor(q * 2.99)];
  if (h < .085) return q < .26 ? ['scallop', x, y, 1] : q < .46 ? ['conch', x, y, 1] : q < .64 ? ['starfish', x, y, 1] : q < .72 ? ['bones', x, y, 1] : q < .86 ? ['pebbles2', x, y, 1] : ['kelp', x, y, 1];
  return null;
}
// Rock and floor are kept as ready-made strips (16 tiles wide) and only redrawn when a tile near them changes.
const CVG = new Map(), CVR = new Map();
function cvSig(x0, y0, w, h) { let s = 17; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) s = Math.imul(s, 31) + (cAt(x, y) * 4 + (x < 0 || y < 0 || x >= CW || y >= CH ? 0 : CHP[y * CW + x])) | 0; return s; }
function cvKeep(map, key, sig, make, max) { let e = map.get(key); if (e && e.sig === sig) return e; if (!e && map.size >= max) map.delete(map.keys().next().value); e = make(); e.sig = sig; map.set(key, e); return e; }
// one 16 x 16 tile piece of floor: stone, wall shadows, and the list of what lies on it
function cvFloor(cx, cy) {
  return cvKeep(CVG, cy * 64 + cx, cvSig(cx * 16 - 1, cy * 16 - 1, 18, 18), () => { const list = [];
    const c = mk(256, 256, g => { for (let i = 0; i < 4; i++) g.drawImage(CVA.floor, (i & 1) * 128, (i >> 1) * 128);
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const tx = cx * 16 + i, ty = cy * 16 + j; if (cAt(tx, ty)) continue;
        const n = cAt(tx, ty - 1), w = cAt(tx - 1, ty), X = i * 16, Y = j * 16;
        if (n) g.drawImage(CVA.shade, 0, 0, 16, 16, X, Y, 16, 16); if (w) g.drawImage(CVA.shade, 16, 0, 16, 16, X, Y, 16, 16); else if (!n && cAt(tx - 1, ty - 1)) g.drawImage(CVA.shade, 32, 0, 16, 16, X, Y, 16, 16);
        const d = cvDecor(tx, ty); if (d) { d.i = ty * CW + tx; list.push(d); } } });
    return { c, list }; }, 40);
}
// one row of rock, 16 tiles wide, with 16 px of headroom for crystals
function cvRock(cx, ty) {
  return cvKeep(CVR, ty * 64 + cx, cvSig(cx * 16 - 1, ty - 1, 18, 3), () => { let any = false;
    const c = mk(264, 42, g => { const oy = (ty & 3) * 4;
      for (let k = 0; k < 16; k++) { const tx = cx * 16 + k, t = cAt(tx, ty); if (!t || tx >= CW) continue; any = true;
        const n = cAt(tx, ty - 1) !== 0, e = cAt(tx + 1, ty) !== 0, s = cAt(tx, ty + 1) !== 0, w = cAt(tx - 1, ty) !== 0, X = 4 + k * 16;
        let m = (n ? 1 : 0) | (e ? 2 : 0) | (s ? 4 : 0) | (w ? 8 : 0);
        if (n && e && cAt(tx + 1, ty - 1)) m |= 16; if (s && e && cAt(tx + 1, ty + 1)) m |= 32; if (s && w && cAt(tx - 1, ty + 1)) m |= 64; if (n && w && cAt(tx - 1, ty - 1)) m |= 128;
        g.drawImage(CVA.wall, CVM[m] * 16, (oy + (tx & 3)) * 26, 16, 26, X, 16, 16, 26);
        if (t === 4) { g.fillStyle = 'rgba(8,10,18,.5)'; g.fillRect(X, 16, 16, s ? 16 : 26); continue; }
        if (CHP[ty * CW + tx] < 2 && CVA.crack) g.drawImage(CVA.crack, 0, 0, 16, s ? 16 : 26, X, 16, 16, s ? 16 : 26); }
      for (let k = 0; k < 16; k++) { const tx = cx * 16 + k, t = cAt(tx, ty); if (t !== 2 && t !== 3) continue; const p = CVP[(t === 2 ? 'ore' : 'gem') + (1 + Math.floor(hash(tx + 5, ty + 9) * 2.99))];
        let shut = true; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (!cAt(tx + i, ty + j)) shut = false;
        g.globalAlpha = shut ? .5 : 1;                               // ore buried inside the rock is only a hint
        g.drawImage(CVA.props, p[0], p[1], p[2], p[3], 12 + k * 16 - p[4], 26 + (cAt(tx, ty + 1) ? 2 : 7) - p[5], p[2], p[3]); } });
    return { c: any ? c : null }; }, 260);
}
// floor, walls and decorations on screen. Walls go into the y-sorted list L, so they cover what stands behind them.
function caveGround(L, t0, t1, u0, u1) {
  if (!CVOK) return false;
  const mined = G.x.mined || []; if (CVMN !== mined.length || !CVMINED) { CVMINED = new Set(mined); CVMN = mined.length; }
  if (CVA.seed !== SEED) { CVA.seed = SEED; CVG.clear(); CVR.clear(); }
  CVLIT = [];
  const c0 = Math.max(0, t0 >> 4), c1 = t1 >> 4, skip = new Set();
  for (const o of G.holes) if (vis(o.cx, o.cy)) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) skip.add((Math.floor(o.cy / CT) + j) * CW + Math.floor(o.cx / CT) + i);
  for (const o of G.cchests) if (vis(o.x, o.y)) skip.add(Math.floor((o.y + 4) / CT) * CW + Math.floor((o.x + 4) / CT));
  const lie = [];
  for (let cy = Math.max(0, (u0 - 1) >> 4); cy <= (Math.min(CH - 1, u1 + 2) >> 4); cy++) for (let cx = c0; cx <= c1; cx++) { const f = cvFloor(cx, cy); ctx.drawImage(f.c, 0, 0, 256, 256, cx * 128, cy * 128, 128, 128);
    for (const d of f.list) if (!skip.has(d.i) && vis(d[1], d[2], 24)) lie.push(d); }
  for (const d of lie) if (d[3]) {
    if (d[0] !== 'puddle') { cvProp(d[0], d[1], d[2]); continue; }
    const ph = hash(d[1], d[2]) * 5, t = (time + ph) % 4.2;        // a drip from the ceiling lands in it now and then
    ctx.drawImage(CVA.puddle, 32 * (Math.floor(time * 3 + ph) % 4), 18 * d[4], 32, 18, d[1] - 8, d[2] - 4.5, 16, 9);
    if (t < .42 && typeof fxFrame === 'function') fxFrame('ripple', Math.floor(t * 12), d[1], d[2]);
    else if (t > 4.0) { ctx.fillStyle = '#cfeaf2'; ctx.fillRect(d[1], Math.round(d[2] - (4.2 - t) * 150), .5, 2); }
  } else { const f = CVP[d[0]][6] > 1 ? Math.floor(time * 4 + d[1]) : 0; L.push([d[2], () => cvProp(d[0], d[1], d[2], f)]);
    if (d[0].startsWith('algae') || d[0] === 'anemone') CVLIT.push([d[1], d[2] - 5, (d[0] === 'algae1' ? 17 : 12) + Math.sin(time * 1.6 + d[1]) * 1.2, 'algae']); }
  for (let ty = u0; ty <= Math.min(CH, u1 + 1); ty++) L.push([ty * CT + CT - .01, () => { for (let cx = c0; cx <= c1; cx++) { const r = cvRock(cx, ty); if (r.c) ctx.drawImage(r.c, 0, 0, 264, 42, cx * 128 - 2, ty * CT - 13, 132, 21); } }]);
  return true;
}
function caveLadder(h) {
  if (!CVOK) return false;
  cvProp('ladder', h.cx, h.cy + 2);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';            // daylight falling down the hole, in three clear steps
  for (const [w, a] of [[15, .07], [10, .07], [5, .08]]) { ctx.fillStyle = `rgba(255,236,190,${a})`; ctx.beginPath(); ctx.moveTo(h.cx - w * .55, h.cy - 34); ctx.lineTo(h.cx + w * .55, h.cy - 34); ctx.lineTo(h.cx + w, h.cy + 3); ctx.lineTo(h.cx - w, h.cy + 3); ctx.fill(); }
  ctx.restore(); return true;
}
function caveChest(c) { if (!CVOK) return false; cvProp('chest', c.x + 4, c.y + 8); return true; }
const caveLights = () => CVOK ? CVLIT : [];

// ---- x_ao_fx.js ----
// Drawn effects (art handoff v13): hits, deaths, gathering and weather. Every one-shot lasts half a second at most.
// Look only: damage, drops, sounds, hit-freeze and screen shake are unchanged. Until the art has loaded, the old look is drawn.
const FXM = {"slash":[5,64,64,32,32,20,8],"blunt":[5,56,56,28,28,20,1],"pierce":[5,64,64,32,32,20,8],"spark":[4,32,32,16,16,20,1],"zap":[6,64,64,32,32,18,1],"boom":[9,128,128,64,82,20,1],"d_goo":[8,96,108,48,86,19,1],"d_water":[8,96,108,48,86,19,1],"d_acid":[8,96,108,48,86,19,1],"d_dirt":[8,96,108,48,86,19,1],"d_ice":[9,96,108,48,86,19,1],"d_magma":[9,96,108,48,86,19,1],"d_ghost":[9,88,96,44,78,19,1],"d_shade":[9,88,96,44,78,19,1],"d_leaf":[8,96,108,48,86,19,1],"d_bone":[8,96,108,48,86,19,1],"d_shell":[8,96,108,48,86,19,1],"chips":[7,72,72,36,56,18,1],"leaves":[7,104,100,52,74,16,5],"fell":[9,156,136,78,110,19,5],"stone":[7,72,72,36,56,18,1],"rubble":[8,88,84,44,66,18,1],"ore":[7,72,72,36,56,18,1],"gem":[8,72,72,36,56,18,1],"gold":[9,72,72,36,56,18,1],"fiber":[7,72,72,36,56,18,1],"dirt":[8,80,80,40,66,18,1],"crate":[8,88,84,44,66,18,1],"plop":[7,48,44,24,32,16,1],"splash":[9,88,100,44,84,19,1],"rain":[4,14,10,7,9,22,1],"ripple":[5,24,14,12,7,12,1],"snow":[6,9,9,4,4,0,1],"fog":[1,256,96,0,48,0,1],"strike":[8,112,88,56,66,18,1]};   // name: [frames, w, h, pivotX, pivotY, fps, rows]
const FXI = {}; let FXL = [], FXSRC = '';              // FXSRC: hit shape when it differs from the weapon in HITW
for (const k in FXM) { const im = new Image(); im.onload = () => { FXI[k] = im; }; im.src = artURL('sprites/fx_' + k + '.png'); }
function fxFrame(k, f, x, y, row = 0) { const im = FXI[k], m = FXM[k]; if (!im || f < 0 || f >= m[0]) return; ctx.drawImage(im, f * m[1], row * m[2], m[1], m[2], Math.round((x - m[3] / 2) * RS) / RS, Math.round((y - m[4] / 2) * RS) / RS, m[1] / 2, m[2] / 2); }
// play one: returns false when the art is not there yet, so the caller can fall back
function fxAdd(k, x, y, o = {}) { if (!FXI[k] || !G) return false; FXL.push({ k, x, y, row: o.row || 0, layer: o.layer ?? G.p.layer, t: time + (o.wait || 0) - ((k === 'boom' || k === 'strike') && !SET.flash ? 1 / FXM[k][5] : 0) }); if (FXL.length > 70) FXL.shift(); return true; }
function fxDraw(L) {
  FXL = FXL.filter(f => time - f.t < FXM[f.k][0] / FXM[f.k][5] && time - f.t > -2);
  if (FXL.length) L.push([1e9, () => { for (const f of FXL) if (f.layer === G.p.layer && vis(f.x, f.y, 60)) fxFrame(f.k, Math.floor((time - f.t) * FXM[f.k][5]), f.x, f.y, f.row); }]);
}
// ---- hits: the shape tells you the weapon ----
const FXW = { machete: 'slash', katana: 'slash', baxe: 'slash', spear: 'pierce', trident: 'pierce', arrow: 'pierce', bow: 'pierce', xbow: 'pierce', knife: 'pierce', club: 'blunt', sling: 'blunt', stone: 'blunt', staff: 'zap', pistol: 'blunt', bomb: '' };
const FXD = { walker: 'goo', climber: 'goo', drowned: 'water', bloater: 'acid', spitter: 'acid', burrower: 'dirt', frost: 'ice', magma: 'magma', creeper: 'leaf', sailor: 'bone', captain: 'bone', ghost: 'ghost', stalker: 'shade', crab: 'shell', king: 'water', hive: 'acid',
  hound: 'bone', runner: 'goo', shield: 'goo', bomber: 'magma', breaker: 'goo', warden: 'ice', mother: 'shade' };
const FXC = { goo: '#76a160', water: '#8ad4ee', acid: '#c8ea4a', dirt: '#a07c56', ice: '#c6f0ff', magma: '#ff9a2e', leaf: '#6fb04a', bone: '#e8e2cc', ghost: '#cdeaff', shade: '#9a7ae0', shell: '#e8805a' };
const FXGONE = { frost: 1, magma: 1, ghost: 1, stalker: 1 };        // these break apart, so no toppling body
const fxTint = z => FXC[FXD[z.type]] || '#76a160';
function fxHit(z, dead, dx, dy) {
  const y = z.y - (z.boss ? 14 : 8), k = FXW[FXSRC || HITW] ?? 'spark', row = FXM[k] && FXM[k][6] > 1 ? Math.round(Math.atan2(dy || 0, dx || 1) / .7854) & 7 : 0;
  const ok = !k || fxAdd(k, z.x + (rand() - .5) * 2, y + (rand() - .5) * 2, { row });
  if (dead) { const d = 'd_' + (FXD[z.type] || 'goo'); if (!fxAdd(d, z.x, z.y)) return false;
    if (z.boss) for (let i = 1; i < 6; i++) fxAdd(i === 3 ? 'boom' : d, z.x + (rand() - .5) * 30, z.y - 4 - rand() * 16, { wait: i * .13 }); }
  return ok;
}
// ---- gathering ----
const fxLeafRow = n => n.sk === 'snowtree' ? 2 : n.sk === 'ashtree' || n.sk === 'ghosttree' ? 4 : n.sk === 'jtree' ? 0 : ({ summer: 0, autumn: 1, winter: 2, spring: 3 })[seasonK()] || 0;
function fxNode(n) {
  const down = n.hp <= 0;
  if (n.k === 'tree') { const row = fxLeafRow(n); return down ? fxAdd('fell', n.x, n.y + 12, { row }) : fxAdd('chips', n.x, n.y + 11) && fxAdd('leaves', n.x, n.y + 13, { row }); }
  if (n.k === 'rock' || n.k === 'pebble') return fxAdd(down && n.k === 'rock' ? 'rubble' : 'stone', n.x, n.y + 2);
  return fxAdd('fiber', n.x, n.y + 2);
}
function fxMine(tx, ty, t, broke) { const x = tx * CT + 4, y = ty * CT + 8; return broke ? fxAdd('rubble', x, y) && (t === 2 ? fxAdd('ore', x, y - 2) : t === 3 ? fxAdd('gem', x, y - 2) : true) : fxAdd(t === 2 ? 'ore' : t === 3 ? 'gem' : 'stone', x, y); }
// where the fishing sheets show the bobber, for each of the 8 directions
const BOBXY = [[0, 12], [15.5, 9], [21.5, 0], [15, -9], [0, -12], [-15.5, -9], [-21.5, 0], [-15.5, 9]];
const fxBob = p => { const o = BOBXY[v2row({}, p.fx, p.fy)] || [0, 0]; return [p.x + o[0], p.y + o[1]]; };
// ---- weather ----
const WXD = {};
function wxDropImg(sl, st) {                                         // a slanted streak in clean pixel steps, bright at the tip
  const key = sl + '|' + st; if (WXD[key]) return WXD[key];
  const w = Math.abs(st) + 1; return WXD[key] = mk(w, sl, g => { for (let i = 0; i < sl; i++) { const q = i / (sl - 1); g.fillStyle = q > .72 ? '#f2f8ff' : q > .35 ? 'rgba(190,214,246,.8)' : 'rgba(160,190,232,.42)'; g.fillRect(st < 0 ? Math.round(q * -st) : Math.round((1 - q) * st), sl - 1 - (sl - 1 - i), 1, 1); } });
}
function wxDrop(d, x, y, wind, sl) { const near = d.ph > 4.4 ? 1.5 : d.ph > 2 ? 1.1 : .8, l = Math.max(4, Math.round(sl * 2 * near)), im = wxDropImg(l, -Math.round(wind * l * .7)); ctx.drawImage(im, Math.round((x - (wind > 0 ? im.width / 2 : 0)) * 2) / 2, Math.round((y - l / 2) * 2) / 2, im.width / 2, l / 2); }
function wxSplash(s, X, Y) { const k = s.w ? 'ripple' : 'rain'; if (!FXI[k]) return false; fxFrame(k, Math.floor(s.t * FXM[k][5]), X, Y); return true; }
function wxFlake(d, x, y) { if (!FXI.snow) { ctx.fillRect(Math.round(x), Math.round(y), 1, 1); return; } const q = (d.ph * 7.3) % 1; fxFrame('snow', q < .3 ? 0 : q < .56 ? 1 : q < .76 ? 2 : q < .87 ? 3 : q < .95 ? 4 : 5, x, y); }
function wxFog(a, ox, oy) {
  const im = FXI.fog; if (!im) return false;
  ctx.save(); ctx.fillStyle = `rgba(214,222,234,${.2 * a})`; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = Math.min(1, a * 1.1);
  const H = 60, n = Math.ceil(VH / H) + 2;                           // banks sit on the ground and slide past each other
  for (let k = 0; k < n; k++) { const wy = Math.floor((-oy) / H) + k - 1, y = wy * H + oy + Math.sin(time * .2 + wy) * 4, v = .6 + hash(wy, 5) * .9, x0 = ((CLX * v + hash(wy, 9) * 256 + ox) % 256 + 256) % 256 - 256;
    for (let x = x0; x < VW; x += 256) ctx.drawImage(im, 0, 0, 256, 96, Math.round(x), Math.round(y), 256, 96); }
  ctx.restore(); return true;
}
// lightning as a chunky pixel bolt: stepped blocks with a blue edge and a white core
function wxBolt(b, I) {
  if (!FXI.strike) return false;
  ctx.save(); ctx.translate(-camX, -camY);
  for (const [w, c] of [[6, `rgba(110,150,255,${.35 * I})`], [3.5, `rgba(170,215,255,${.9 * I})`], [1.5, `rgba(255,255,255,${I})`]]) { ctx.fillStyle = c;
    for (const path of [b.pts, b.fork]) { const f = path === b.fork ? .6 : 1; for (let i = 1; i < path.length; i++) { const [x0, y0] = path[i - 1], [x1, y1] = path[i], n = Math.max(1, Math.round(Math.abs(y1 - y0) / 3)), W = Math.max(1, w * f);
      for (let j = 0; j < n; j++) { const q = j / n, x = Math.round(x0 + (x1 - x0) * q), nx = Math.round(x0 + (x1 - x0) * (j + 1) / n); ctx.fillRect(Math.min(x, nx) - W / 2, y0 + (y1 - y0) * q, Math.abs(nx - x) + W, (y1 - y0) / n + .5); } } } }
  ctx.restore(); return true;
}

// ---- x_ap_tools.js ----
// Tools in his hands (art handoff v12): the equipped weapon is always what he holds. The axe, pickaxe, shovel, rod and
// hammer only appear while their own job is being done, then he is straight back to the weapon.
const TOOLHIT = { 'hero_axe-chop': 4, 'hero_pick-mine': 5, 'hero_shovel-dig': 3 }, TOOLFPS = { 'hero_axe-chop': 16, 'hero_pick-mine': 16 }; // chopping and mining keep the game's own pace
const toolFps = k => TOOLFPS[k] || V2[k].fps;
// play a tool sheet once; the weapon attack mechanism hides the weapon and an attack or a roll cuts it short
function toolStart(p, k) {
  const s = V2READY && V2[k]; if (!s || p !== G.p || p.boat || G.build) return false;
  p._wa = { k, id: 'tool', tool: 1, t0: time, end: time + s.n / toolFps(k), fps: toolFps(k), lock: 1 }; p.moving = 0; return true;
}
// chop or mine: the hit lands when the tool does. Without a tool the weapon swings, as before
function toolJob(p, k, hit) {
  const a = p._wa, s = k && V2READY && V2[k], at = s ? (TOOLHIT[k] - 1) / toolFps(k) : 0;
  if (!s || p.boat) { p.atk = .2; hit(); return; }
  if (!(a && a.k === k && time - a.t0 < at)) toolStart(p, k); // tapping faster than he can swing: the swing goes on
  later(at, hit);
}
// digging: the shovel first, the hole when it is done. Returns true while the dig still has to happen
var DIGNOW = 0;
function toolDig(p, treasure) {
  if (DIGNOW) return false; if (p._wa && p._wa.k === 'hero_shovel-dig' && time < p._wa.end) return true;
  if (!treasure && G.holes.some(h => Math.hypot(h.x - p.x, h.y - p.y) < 30)) return false; // dig() says why not
  if (!toolStart(p, 'hero_shovel-dig')) return false; const a = p._wa; sfx(180, .1, 'sawtooth', .03, -60);
  later(a.end - a.t0, () => { if (p._wa !== a) return; DIGNOW = 1; try { dig(); } finally { DIGNOW = 0; } });
  return true;
}
XT.tools = { state: () => { const a = G.p._wa; return a && time < a.end ? a.k : G.p.fish > 0 ? 'rod-wait' : null; } };

// ---- x_aq_camera.js ----
// ================= smooth camera =================
// The game is drawn to its own canvas as before (camX/camY stay whole numbers, so every layer lines up). This step then shows that
// picture through WebGL and adds the missing fraction of a unit, so the world glides and the hero no longer shakes against it.
// Same distance and same flat view as before: no zoom, no tilt, no blur. Look only: nothing here moves a thing in the world.
// Settings > Smooth camera turns it off (SET.smoothcam). Without WebGL, and inside the house, the old camera is used.
var CAM = { gl: null, cv: null, was: null, x: 0, y: 0, mx: 0, my: 0, lx: 0, ly: 0, vlx: 0, vly: 0, ox: 0, oy: 0, px: null, py: null, last: 0, danger: 0, sh: 0, sx: 0, sy: 0, fw: 1, fh: 1 };
function camActive() { return typeof CAM !== 'undefined' && !!CAM && !!CAM.gl && SET.smoothcam !== false && !(G && G.home); }
const camCalm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// how much of the world is on screen in the middle of the picture, in world units
function camVW() { return camActive() ? CAM.fw / SC : VW; }
function camVH() { return camActive() ? CAM.fh / SC : VH; }
// world <-> screen (css pixels inside the frame)
function camS2W(cx, cy) { return camActive() ? [CAM.x + CAM.sx + (cx / CAM.fw - .5) * camVW(), CAM.y + CAM.sy + (cy / CAM.fh - .5) * camVH()] : [camX + cx / SC, camY + cy / SC]; }
function camW2S(x, y) { return camActive() ? [((x - CAM.x - CAM.sx) / camVW() + .5) * CAM.fw, ((y - CAM.y - CAM.sy) / camVH() + .5) * CAM.fh] : [(x - camX) * SC, (y - camY) * SC]; }
// a spring that never overshoots: [value, speed]
function camSpring(v, s, to, w, dt) { const e = Math.exp(-w * dt), d = v - to, t = (s + w * d) * dt; return [to + (d + t) * e, (s - w * t) * e]; }
// Sprites sit on a grid, the camera does not, so the hero would tremble by half a pixel. He is drawn once on the grid, on a small
// canvas of his own, and that picture is put down at his exact spot. Only on fast machines (RS 4); the world is not touched.
let camHC = null;
function camHero(p, draw) {
  if (!camActive() || RS < 4 || Object.prototype.hasOwnProperty.call(ctx, SHNO[0])) return draw(); // SHNO: the shadow pass
  const x = p.x, y = p.y, ix = Math.round(x), iy = Math.round(y), S2 = 128 * RS; if (!camHC) camHC = document.createElement('canvas').getContext('2d');
  const h = camHC; if (h.canvas.width !== S2) h.canvas.width = h.canvas.height = S2; h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, S2, S2); h.imageSmoothingEnabled = false;
  const own = Object.prototype.hasOwnProperty.call(ctx, 'drawImage') ? ctx.drawImage : null, M0 = ctx.getTransform(), hx = Math.round(M0.a * ix + M0.e) - S2 / 2, hy = Math.round(M0.d * iy + M0.f) - S2 * .6 | 0, dx = (x - ix) * M0.a, dy = (y - iy) * M0.d;
  ctx.save(); ctx.translate(x - ix, y - iy); p.x = ix; p.y = iy;
  ctx.drawImage = function () { const m = ctx.getTransform(); h.setTransform(m.a, m.b, m.c, m.d, m.e - dx - hx, m.f - dy - hy); h.globalAlpha = ctx.globalAlpha; h.globalCompositeOperation = ctx.globalCompositeOperation; h.drawImage.apply(h, arguments); };
  try { draw(); } finally { p.x = x; p.y = y; if (own) ctx.drawImage = own; else delete ctx.drawImage; ctx.restore(); }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; CanvasRenderingContext2D.prototype.drawImage.call(ctx, h.canvas, hx + dx, hy + dy); ctx.restore();
}
// inside the house (and without WebGL) the old picture is shown; swap when that changes
function camSync() { const on = camActive(); if (on === CAM.was) return; CAM.was = on; fit(); CAM.px = null; if (CAM.cv) CAM.cv.style.display = on ? 'block' : 'none'; cv.style.visibility = on ? 'hidden' : ''; }
// the old render asks this for camX/camY. Returns false when the old camera should be used
function camAim(fc, cave, MAXX, MAXY) {
  if (!camActive()) return false;
  const now = performance.now(), dt = Math.min(.05, Math.max(0, (now - CAM.last) / 1000)); CAM.last = now;
  const p = G.p, tour = !!TOURCAM, build = !!G.build && !tour, live = running && !paused;
  let fx = fc.x, fy = fc.y - (tour || build ? 0 : 6);
  // someone jumped (a new day, a ladder, build mode): glide there if it is close, cut if it is far
  if (CAM.px == null) { CAM.ox = CAM.oy = CAM.lx = CAM.ly = CAM.vlx = CAM.vly = 0; }
  else { const jx = fx - CAM.px, jy = fy - CAM.py, d = Math.hypot(jx, jy); if (d > 14) { if (d < 220 && CAM.layer === p.layer) { CAM.ox -= jx; CAM.oy -= jy; } else CAM.ox = CAM.oy = 0; CAM.mx = CAM.my = 0; }
    else if (live && dt > 0) { const q = 1 - Math.exp(-dt * 9); CAM.mx = (CAM.mx || 0) + (jx / dt - (CAM.mx || 0)) * q; CAM.my = (CAM.my || 0) + (jy / dt - (CAM.my || 0)) * q; } }
  CAM.px = fx; CAM.py = fy; CAM.layer = p.layer; { const q = Math.exp(-dt * 5); CAM.ox *= q; CAM.oy *= q; }
  // danger: 0 calm, 1 fighting. Comes quickly, leaves slowly; he looks ahead less then, so the fight stays in the middle
  let near = 0; if (live) for (const z of G.zs) if (z.layer === p.layer && z.hp > 0 && !z.under && Math.hypot(z.x - p.x, z.y - p.y) < (z.boss ? 420 : 120)) near += z.boss ? 3 : 1;
  const want = near ? Math.min(1, .55 + near * .15) : G.phase === 'night' && !cave ? .55 : 0;
  CAM.danger += (want - CAM.danger) * (1 - Math.exp(-dt * (want > CAM.danger ? 2.2 : .45)));
  // look ahead where he walks (not where the mouse points)
  const sp = Math.hypot(CAM.mx || 0, CAM.my || 0), ahead = tour || build || cave ? 0 : (p.boat ? 30 : 15) * Math.min(1, sp / 45) * (1 - .55 * CAM.danger), tx = sp > 4 ? CAM.mx / sp * ahead : 0, ty = sp > 4 ? CAM.my / sp * ahead * .7 : 0;
  [CAM.lx, CAM.vlx] = camSpring(CAM.lx, CAM.vlx, tx, 2.6, dt); [CAM.ly, CAM.vly] = camSpring(CAM.ly, CAM.vly, ty, 2.6, dt);
  // shake: a soft wobble that dies out, instead of a random jump every frame
  if (live && G.shake > 0 && SET.shake) { CAM.sh = Math.max(CAM.sh, Math.min(1, G.shake * 4)); }
  CAM.sh *= Math.exp(-dt * 7);
  const t = now / 1000, am = SET.shake && !camCalm() ? CAM.sh * 1.8 : 0; CAM.sx = (Math.sin(t * 61) + Math.sin(t * 37 + 2)) * .5 * am; CAM.sy = (Math.sin(t * 53 + 1) + Math.sin(t * 43)) * .5 * am;
  // where the middle of the screen is
  let X = fx + CAM.ox + CAM.lx, Y = fy + CAM.oy + CAM.ly; const w2 = camVW() / 2, h2 = camVH() / 2;
  X = w2 * 2 > MAXX ? MAXX / 2 : Math.max(w2, Math.min(MAXX - w2, X)); Y = h2 * 2 > MAXY ? MAXY / 2 : Math.max(h2, Math.min(MAXY - h2, Y));
  CAM.x = X; CAM.y = Y;
  camX = Math.floor(X - VW / 2); camY = Math.floor(Y - VH / 2);
  if (mouse.cx != null) { const [mx, my] = camS2W(mouse.cx, mouse.cy); mouse.x = mx - camX; mouse.y = my - camY; } // the pointer stays put on the screen while the world glides under it
  return true;
}
// show the finished picture
function camShow() {
  if (!camActive()) return; const gl = CAM.gl, u = CAM.u, d = Math.min(2, devicePixelRatio || 1), w = Math.round(CAM.fw * d), h = Math.round(CAM.fh * d);
  if (CAM.cv.width !== w || CAM.cv.height !== h) { CAM.cv.width = w; CAM.cv.height = h; } gl.viewport(0, 0, w, h);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.uniform2f(u.res, w, h); gl.uniform2f(u.view, camVW(), camVH()); gl.uniform2f(u.mid, CAM.x + CAM.sx - camX, CAM.y + CAM.sy - camY); gl.uniform2f(u.size, VW, VH); gl.uniform1f(u.rs, RS); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
{
  const c = document.createElement('canvas'); c.id = 'camgl'; c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;display:none'; cv.after(c);
  const gl = c.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    try {
      const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
      gl.attachShader(P, sh(gl.FRAGMENT_SHADER, `precision highp float;
uniform sampler2D t; uniform vec2 res,view,mid,size; uniform float rs;
// only the thin line between two art pixels is blended, so they stay crisp
vec3 px(vec2 w,vec2 fw){ vec2 q=w*rs, i=floor(q-.5)+.5, f=q-i; f=clamp((f-.5)/max(fw,vec2(1e-4))+.5,0.,1.); return texture2D(t,(i+f)/(size*rs)).rgb; }
void main(){
  vec2 n=vec2(gl_FragCoord.x/res.x,1.-gl_FragCoord.y/res.y)-.5;
  gl_FragColor=vec4(px(mid+n*view,min(view/res*rs,vec2(1.))),1.);
}`));
      gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P)); gl.useProgram(P);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const U = k => gl.getUniformLocation(P, k); CAM.u = { res: U('res'), view: U('view'), mid: U('mid'), size: U('size'), rs: U('rs') }; CAM.gl = gl; CAM.cv = c;
      c.addEventListener('webglcontextlost', () => { CAM.gl = null; }); // the old camera takes over
    } catch (e) { console.warn('camera: old camera used,', e.message); }
  }
}
function camSet(on) { SET.smoothcam = on; saveSet(); fit(); }
setTimeout(() => { // Settings: on or off
  const f = $('s_shake'); if (!f) return;
  f.closest('label').before(el('label', { class: 'chk', html: '<input type="checkbox" id="s_cam"> Smooth camera' }));
  const b = $('s_cam'); b.checked = SET.smoothcam !== false; b.onchange = e => camSet(e.target.checked);
}, 0);
XT.cam = { CAM, set: camSet, w2s: camW2S, s2w: camS2W };

// ---- x_b_world.js ----
// ================= islands: biomes, beacons, landmarks, the signal fire =================
const BIOME = {
  palm: { 5: ['#c6e06a', '#b4d25a'], 4: ['#f8e4ae', '#ead08c'] },
  frost: { 5: ['#eef3fa', '#dce6f2'], 4: ['#e2e9f1', '#ccd8e5'], 3: ['#b9c8d8'] },
  iron: { 5: ['#7a7380', '#6a6370'], 4: ['#8f857c', '#7c7269'], 3: ['#5e5650'] },
  jungle: { 5: ['#7fae45', '#5f9e3a'] },
  reef: { 5: ['#c9cf8a', '#b5bb76'], 4: ['#efdaa0', '#dcc283'] },
  light: { 5: ['#9aa38c', '#868f78'], 4: ['#d9d1b4', '#c4bc9e'] },
};
for (const k in BIOME) for (const t in BIOME[k]) BIOME[k][t] = BIOME[k][t].map(hex);
const LAVA = [], LAVA_C = ['#ff6a2e', '#ff9a2e', '#ffd24a', '#5b2a1a', '#8a3030'].map(hex);
function lavaAt(x, y, pad = 0) { for (const l of LAVA) { const dx = (x - l.x) / (l.r + pad), dy = (y - l.y) / ((l.r + pad) * .7); const q = dx * dx + dy * dy; if (q < 1) return q; } return -1; }
function biomeCol(kind, t, r, X, Y) {
  const b = BIOME[kind]; if (!b) return null;
  if (kind === 'iron' && t >= 4) { const q = lavaAt(X, Y); if (q >= 0) return q > .72 ? (r < .5 ? LAVA_C[3] : LAVA_C[4]) : r < .12 ? LAVA_C[2] : r < .55 ? LAVA_C[0] : LAVA_C[1]; }
  const c = b[t]; if (!c) return null;
  return c.length > 1 && r < .22 ? c[1] : c[0];
}
// camp buildings
const BOARD = { x: O.x + 10, y: O.y + 126 }, STASH = { x: O.x + 50, y: O.y + 113 }, WORK = { x: O.x + 110, y: O.y + 152 };
let PYRE = { x: O.x + 30, y: O.y + 200 };
const XB = []; // extra solid rectangles
const xBlock = (x, y) => { for (const b of XB) if (x > b[0] && x < b[2] && y > b[1] && y < b[3] && (!b[4] || b[4]())) return true; return false; };
const BEACON_COST = { palm: { coconut: 8, wood: 15, fiber: 8 }, frost: { ice: 8, wood: 20, scrap: 4 }, iron: { obsidian: 8, stone: 20, scrap: 6 }, jungle: { glyph: 6, wood: 15, fiber: 10 }, reef: { brass: 6, wood: 20, scrap: 6 }, light: { lily: 6, wood: 15, scrap: 8 } };
const PERK = { palm: 'Each morning the palms give +2 food', frost: '+1 max heart from the frost spirits', iron: 'Volcano forge: every weapon hits +1 harder', jungle: 'Ruin magic: crops grow 50% faster',
  reef: 'Salvagers bring +8 coins each morning', light: 'Your own light reaches 40% further at night' };
const TRIAL = { palm: ['Tide Trial', 'Crab-walkers swarm up the beach. Keep the beacon standing for 45 seconds!'], frost: ['Blizzard Watch', 'A blizzard howls in. Hold off the frost-dead for 50 seconds!'],
  iron: ['Eruption', 'The volcano wakes! Dodge the lava bombs and survive 45 seconds!'], jungle: ['Glyph Puzzle', 'Watch the glyph stones light up, then touch them in the same order. Three rounds.'],
  reef: ['The Drowned Captain', 'The captain of the ghost fleet rises from the reef. Defeat him!'], light: ['Haunted Lamp', 'The ghosts come for the lamp. Keep it burning for 60 seconds!'] };
const SIGNAL_COST = { wood: 60, stone: 30, scrap: 15, coins: 100 };
const costTxt = c => Object.entries(c).map(([k, n]) => `${n} ${iname(k).toLowerCase()}`).join(', ');
function worldReady() {
  RS0 = rs; const R = seeded(4242), outer = ISLES.slice(1);
  const land = (x, y) => tAt(x, y) >= 4;
  const clearAround = (x, y, rad) => {
    for (let i = NODES0.length - 1; i >= 0; i--) { const n = NODES0[i]; if (Math.abs(n.x - x) < rad && Math.abs(n.y - y) < rad) NODES0.splice(i, 1); }
    for (let i = props.length - 1; i >= 0; i--) { const o = props[i]; if (o.k !== 'lighthouse' && Math.abs(o.x - x) < rad && Math.abs(o.y - y) < rad) { propGrid.remove(o); props.splice(i, 1); } }
  };
  for (const s of outer) {
    if (s.lh) s.bc = { x: s.lh.x, y: s.lh.y + 4 };
    else for (let k = 0; k < 800; k++) { const a = R() * 6.283, d = 40 + R() * 220, x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d);
      if ([[0, 0], [-26, -14], [26, -14], [-26, 14], [26, 14], [0, -24], [0, 24]].every(([dx, dy]) => land(x + dx, y + dy))) { s.bc = { x, y }; break; } }
    if (!s.bc) s.bc = { x: s.x, y: s.y };
    const B = s.bc; clearAround(B.x, B.y, s.kind === 'jungle' ? 52 : 34);
    XB.push([B.x - 7, B.y - 5, B.x + 7, B.y + 2]);
    s.deco = [];
    const ring = (n, rad, spr, a0 = 0) => { for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.283, x = Math.round(B.x + Math.cos(a) * rad), y = Math.round(B.y + Math.sin(a) * rad * .75); if (land(x, y)) s.deco.push([spr, x, y]); } };
    if (s.kind === 'palm') ring(4, 26, 'x_tiki', .4);
    if (s.kind === 'frost') ring(6, 30, 'x_spire', .2);
    if (s.kind === 'reef') ring(3, 34, 'wreck', 1);
    if (s.kind === 'light') ring(5, 34, 'x_grave', .5);
    if (s.kind === 'jungle') { s.pillars = []; for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + .785, x = Math.round(B.x + Math.cos(a) * 40), y = Math.round(B.y + Math.sin(a) * 30); s.pillars.push({ x, y }); XB.push([x - 4, y - 4, x + 4, y + 2]); } }
    for (const [spr, x, y] of s.deco) if (spr !== 'wreck') XB.push([x - 3, y - 3, x + 3, y + 2]);
    // the island's own resource
    const nk = Object.keys(NODEX).find(k => NODEX[k].isle === s.kind);
    for (let k = 0, n = 0; k < 3000 && n < 46; k++) { const a = R() * 6.283, d = R() * 840, x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d);
      if (land(x, y) && land(x, y + 8) && land(x - 6, y) && land(x + 6, y) && Math.hypot(x - B.x, y - B.y) > 60 && !NODES0.some(o => Math.abs(o.x - x) < 12 && Math.abs(o.y - y) < 12)) { NODES0.push({ k: nk, x, y }); n++; } }
    if (s.kind === 'iron') for (let k = 0, n = 0; k < 2000 && n < 20; k++) { const a = R() * 6.283, d = 80 + R() * 640, x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d), r = 9 + R() * 13 | 0;
      if (land(x - r, y) && land(x + r, y) && land(x, y - r) && land(x, y + r) && Math.hypot(x - B.x, y - B.y) > 70 && !LAVA.some(l => Math.hypot(l.x - x, l.y - y) < l.r + r + 12)) { LAVA.push({ x, y, r }); n++;
        for (let i = NODES0.length - 1; i >= 0; i--) { const o = NODES0[i]; if (lavaAt(o.x, o.y, 8) >= 0) NODES0.splice(i, 1); } } }
  }
  postsGen(R, land, clearAround);
  for (const n of NODES0) if (n.k === 'tree') { const t = TSKIN[kindAt(n.x, n.y)]; if (t) n.sk = t[0]; }
  // the signal fire site: on the sand next to the dock
  for (let k = 0; k < 400; k++) { const x = DOCK.x0 - 22 - (k % 20) * 3, y = DOCK.y0 - 4 + (k / 20 | 0) * 3;
    if ([[0, 0], [-10, -6], [10, -6], [-10, 3], [10, 3]].every(([dx, dy]) => tAt(x + dx, y + dy) >= 4) && y > CAMP.y1 + 10) { PYRE = { x, y }; break; } }
  XB.push([PYRE.x - 7, PYRE.y - 5, PYRE.x + 7, PYRE.y + 2, () => G && G.x && G.x.signal]);
  XB.push([BOARD.x - 6, BOARD.y - 3, BOARD.x + 6, BOARD.y + 1], [STASH.x - 7, STASH.y - 5, STASH.x + 7, STASH.y + 1, () => G && G.x && G.x.stash], [WORK.x - 14, WORK.y - 9, WORK.x + 14, WORK.y + 1, () => G && G.x && G.x.work]);
}
const isleType = (kind, n) => ({ palm: n % 2 ? 'crab' : 'walker', frost: n % 4 === 0 ? 'bloater' : 'frost', iron: n % 2 ? 'magma' : 'walker', jungle: n % 2 ? 'creeper' : 'walker', reef: n % 3 ? 'sailor' : 'drowned', light: n % 2 ? 'ghost' : 'walker' })[kind] || 'walker';
const litCount = () => G.x ? Object.keys(G.x.beacons).length : 0;
const lit = kind => { const i = ISLES.findIndex(s => s.kind === kind); return !!(G.x && G.x.beacons[i]); };

// ---- beacon trials ----
function startTrial(i) {
  const s = ISLES[i], cost = BEACON_COST[s.kind];
  if (G.x.trial) return toast('Finish the trial you started first');
  if (s.kind === 'light' && G.phase === 'day') return toast('The ghosts only come at night. Come back after dark to relight the lamp');
  if (!has(cost)) return toast(`To light this beacon you need ${costTxt(cost)}`);
  pay(cost);
  const [title, d] = TRIAL[s.kind];
  G.x.trial = { i, kind: s.kind, t: 0, dur: { palm: 45, frost: 50, iron: 45, light: 60 }[s.kind] || 0, hp: 24, max: 24, spawnT: 1.5, cost };
  if (s.kind === 'jungle') Object.assign(G.x.trial, { round: 0, seq: [], step: 0, show: 0, showT: 0, lit: [] });
  if (s.kind === 'reef') { const B = s.bc; for (let k = 0; k < 40; k++) { const a = rand() * 6.28, x = B.x + Math.cos(a) * 70, y = B.y + Math.sin(a) * 50; if (tAt(x, y) >= 3) { const z = addZombie('captain', x, y, false, 0, false); z.trial = 1; G.x.trial.cap = z; G.x.boss = z; break; } } }
  banner(title, d); sfx(110, .5, 'sawtooth', .05, -40); G.shake = .3;
  if (s.kind === 'jungle') trialPuzzleNext();
}
function trialPuzzleNext() {
  const tr = G.x.trial; tr.round++; tr.seq = []; const n = 2 + tr.round;
  for (let k = 0; k < n; k++) tr.seq.push(rand() * 4 | 0);
  tr.step = 0; tr.show = 1; tr.showT = -.6; tr.lit = [];
  toast(`Round ${tr.round} of 3: watch the stones…`);
}
function touchPillar(k) {
  const tr = G.x.trial; if (!tr || tr.show) return;
  if (tr.seq[tr.step] === k) { tr.lit.push(k); tr.step++; sfx(500 + tr.step * 120, .12, 'triangle', .05); burst(ISLES[tr.i].pillars[k].x, ISLES[tr.i].pillars[k].y - 8, '#7fe0f0', 8, 20);
    if (tr.step >= tr.seq.length) { if (tr.round >= 3) return trialWin(); jingle(); trialPuzzleNext(); } }
  else { sfx(120, .3, 'sawtooth', .06, -40); G.shake = .2; toast('Wrong stone! The vines wake up…'); const B = ISLES[tr.i].bc;
    for (let q = 0; q < 3; q++) { const a = rand() * 6.28, z = addZombie('creeper', B.x + Math.cos(a) * 60, B.y + Math.sin(a) * 45, false, 0, false); z.trial = 1; z.awake = 1; }
    tr.step = 0; tr.lit = []; tr.show = 1; tr.showT = -1.2; }
}
function trialSpawn(type, rad) {
  const B = ISLES[G.x.trial.i].bc;
  for (let k = 0; k < 30; k++) { const a = rand() * 6.28, d = rad * (.8 + rand() * .4), x = B.x + Math.cos(a) * d, y = B.y + Math.sin(a) * d * .8; if (tAt(x, y) >= 3) { const z = addZombie(type, x, y, false, 0, false); z.trial = 1; z.ai = true; return z; } }
}
function updateTrial(dt) {
  const tr = G.x.trial; if (!tr) return; const s = ISLES[tr.i], B = s.bc, p = G.p;
  tr.t += dt;
  if (p.layer !== 0 || p.boat || Math.hypot(p.x - B.x, p.y - B.y) > 300) return trialFail('You left the beacon. The trial is lost');
  if (tr.hp <= 0) return trialFail('The beacon was smashed!');
  tr.spawnT -= dt;
  if (tr.kind === 'palm' && tr.spawnT <= 0) { tr.spawnT = .9; trialSpawn('crab', 130); }
  if (tr.kind === 'frost' && tr.spawnT <= 0) { tr.spawnT = 1.5; trialSpawn(rand() < .2 ? 'bloater' : 'frost', 120); }
  if (tr.kind === 'light' && tr.spawnT <= 0) { tr.spawnT = 1.3; trialSpawn(rand() < .7 ? 'ghost' : 'walker', 120); }
  if (tr.kind === 'iron') {
    if (tr.spawnT <= 0) { tr.spawnT = 2.4; trialSpawn('magma', 110); }
    tr.bombT = (tr.bombT || 0) - dt;
    if (tr.bombT <= 0) { tr.bombT = .55; const near = rand() < .5, x = near ? p.x + (rand() - .5) * 50 : B.x + (rand() - .5) * 180, y = near ? p.y + (rand() - .5) * 40 : B.y + (rand() - .5) * 140; tele(x, y, 14, 1.1, 'lava'); }
  }
  if (tr.kind === 'jungle' && tr.show) { tr.showT += dt; const k = Math.floor(tr.showT / .7); if (tr.showT >= 0 && k >= tr.seq.length) { tr.show = 0; toast('Your turn: touch the stones in the same order'); } }
  if (tr.dur && tr.t >= tr.dur) trialWin();
}
function trialEnd() { for (const z of G.zs) if (z.trial && z.hp > 0) { z.hp = 0; burst(z.x, z.y - 5, '#fff6c2', 6, 25); } G.zs = G.zs.filter(z => z.hp > 0); if (G.x.boss && G.x.boss.trial) G.x.boss = null; G.x.trial = null; }
function trialFail(msg) { const tr = G.x.trial, back = {}; for (const [k, n] of Object.entries(tr.cost)) back[k] = Math.floor(n / 2); trialEnd(); gain(back); toast(msg + '. Half your materials were saved'); sfx(140, .4, 'sawtooth', .05, -60); }
function trialWin() {
  const tr = G.x.trial, s = ISLES[tr.i]; trialEnd();
  G.x.beacons[tr.i] = G.day; const n = litCount();
  if (s.kind === 'frost' && !G.x.frostHeart) { G.x.frostHeart = 1; G.p.max++; G.p.hp = G.p.max; }
  G.res.coins += 30; jingle(); setTimeout(jingle, 420); G.shake = .3;
  for (let k = 0; k < 4; k++) burst(s.bc.x, s.bc.y - 14, ['#ffd24a', '#ff9a2e', '#ffffff', '#e5484d'][k], 14, 50);
  banner(`${s.name} beacon is lit!`, `${n} of 6 beacons burn. ${PERK[s.kind]}.` + (n === 6 ? ' All six are lit: build the signal fire by the dock at Harbor Isle!' : ''));
  setTimeout(() => G && running && rollLoot('gold'), 2600);
  beaconLit(s.kind); autosave();
}
// telegraphed blasts: lava bombs, boss slams
function tele(x, y, r, dur, kind, dmg = 1, from) { (G.x.tele = G.x.tele || []).push({ x, y, r, t: 0, dur, kind, dmg, from }); }
function updateTele(dt) {
  const p = G.p; if (!G.x.tele) return;
  for (const o of G.x.tele) { o.t += dt; if (o.t < o.dur || o.done) continue; o.done = 1;
    if (o.kind === 'lava') { burst(o.x, o.y, '#ff9a2e', 14, 40); burst(o.x, o.y, '#ffd24a', 6, 30); }
    else { burst(o.x, o.y, '#9cc47f', 10, 40); burst(o.x, o.y, '#6a6778', 12, 50); }
    if (Math.hypot(p.x - o.x, p.y - o.y) < o.r + 4 && p.layer === 0) { hurtPlayer(o.dmg, null); const d = Math.hypot(p.x - o.x, p.y - o.y) || 1; p.x += (p.x - o.x) / d * 6; p.y += (p.y - o.y) / d * 6; }
    for (const z of G.zs) if (z !== o.from && !z.boss && z.layer === 0 && Math.hypot(z.x - o.x, z.y - o.y) < o.r + 4) hurtZombie(z, 2, z.x - o.x, z.y - o.y, 4, 10);
    for (const m of G.members) if (Math.hypot(m.x - o.x, m.y - o.y) < o.r) { m.hp -= 1; dmgNum(m.x, m.y - 14, 1, '#ff8a8a'); }
    if (o.kind === 'slam') wallGrid.query(o.x - o.r, o.y - o.r, o.x + o.r, o.y + o.r, w => { const [mx, my] = wallMid(w); if (Math.hypot(mx - o.x, my - o.y) < o.r) w.hp = Math.max(0, w.hp - 50); });
    if (Math.abs(o.x - p.x) < 200 && Math.abs(o.y - p.y) < 160) { G.shake = .25; sfx(60, .35, 'sawtooth', .08, -30); }
    G.members = G.members.filter(m => m.hp > 0);
  }
  G.x.tele = G.x.tele.filter(o => !o.done); G.zs = G.zs.filter(z => z.hp > 0);
}

// ---- signal fire, last night and rescue ----
function signalContext() {
  const n = litCount();
  if (n < 6) return { t: `Signal fire site: light all 6 beacons first (${n}/6)`, fn: () => toast('Light a beacon on each outer island. Each one has a landmark trial.') };
  if (!G.x.signal) return { t: `Build the signal fire (${costTxt(SIGNAL_COST)})`, fn: () => { if (!has(SIGNAL_COST)) return toast(`You need ${costTxt(SIGNAL_COST)}`); pay(SIGNAL_COST); G.x.signal = 1; burst(PYRE.x, PYRE.y - 6, '#e8a865', 16, 40); jingle(); toast('The signal fire is built. Light it in daylight to call for rescue, then survive the last night'); autosave(); } };
  if (G.x.won) return { t: 'The rescue ship came. You stayed', fn: () => toast('You can sail home any time. For now, the island needs you') };
  if (G.x.final) return { t: 'The signal fire roars', fn: () => toast('Hold out until dawn!') };
  if (G.phase !== 'day') return { t: 'Light the signal fire in daylight', fn: () => toast('Wait for morning') };
  return { t: 'Light the signal fire (starts the last night!)', fn: () => { G.x.final = 1; G.x.nightPick = 'final'; G.t = Math.max(G.t, G.dayLen - 8); banner('The signal fire burns!', 'Every dead thing on the sea saw that. Survive the last night and the rescue ship will come at dawn.'); sfx(90, .8, 'sawtooth', .06, -30); G.shake = .4; autosave(); } };
}
function startRescue() { G.x.ship = { t: 0 }; banner('A ship on the horizon!', 'They saw your signal. Rescue is here.'); }
function updateShip(dt) {
  const sh = G.x.ship; if (!sh) return; sh.t += dt;
  if (sh.t > 9 && !sh.shown) { sh.shown = 1; finale(); }
}
const shipPos = sh => { const k = Math.min(1, sh.t / 8), e = 1 - (1 - k) * (1 - k); return { x: DOCK.x1 + 40 + (1 - e) * 160, y: DOCK.y1 + 18 + (1 - e) * 220 }; };
function showVictory() {
  const x = G.x; x.won = x.won || G.day; paused = true;
  const st = [['Days survived', G.day - 1], ['Zombies defeated', G.kills], ['Bosses beaten', x.bossKills || 0], ['Survivors in camp', G.members.length], ['Beacons lit', litCount() + ' / 6'], ['Times you fell', x.deaths || 0]];
  $('winstats').innerHTML = st.map(([a, b]) => `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join('');
  $('win').hidden = false; $('wincont').focus(); autosave();
}

// ---- drawing ----
function xDrawWorld(L) {
  drawDog(L); drawMate(L); drawRanch(L); choirDraw(L); spearDraw(L); postsDraw(L); hitDraw(L); storyDraw(L); templeDraw(L); shyDraw(L); if (flagged().length && vis(HFLAG.x, HFLAG.y)) L.push([HFLAG.y, () => flagAt(HFLAG.x, HFLAG.y, true)]);
  const p = G.p, f = Math.floor(time * 6) % 2, bob = Math.floor(time * 2) % 2, night = G.phase !== 'day';
  for (let i = 1; i < ISLES.length; i++) { const s = ISLES[i], B = s.bc; if (!B || !vis(B.x, B.y, 80)) continue;
    for (const [spr, x, y] of s.deco) L.push([y, () => at(spr, x, y)]);
    if (s.pillars) s.pillars.forEach((q, k) => L.push([q.y, () => { const tr = G.x.trial, showing = tr && tr.kind === 'jungle' && tr.show && tr.showT >= 0 && tr.seq[Math.floor(tr.showT / .7)] === k && (tr.showT % .7) < .5;
      at(showing ? 'x_pillarHi' : tr && tr.kind === 'jungle' && tr.lit.includes(k) || G.x.beacons[i] ? 'x_pillarOn' : 'x_pillar', q.x, q.y); }]));
    if (s.lh) continue;
    L.push([B.y, () => { if (wPivot('beacon_' + s.kind, B.x, B.y)) { if (G.x.beacons[i]) wPivot('bigflame', B.x, B.y - 15.5); return; } at('x_beacon', B.x, B.y); if (G.x.beacons[i]) { at('flame' + f, B.x - 3, B.y - 19); at('flame' + (1 - f), B.x - 1, B.y - 17); } }]);
  }
  for (const l of LAVA) if (vis(l.x, l.y, 30)) for (let k = 0; k < 2; k++) { const h = hash(l.x + k * 7, Math.floor(time * 3 + k * 1.7)); if (h < .5) L.push([l.y - 40, () => px(l.x + (h - .25) * l.r * 2.4, l.y + (hash(k, l.y) - .5) * l.r, '#ffd24a')]); }
  if (vis(O.x + 60, O.y + 120, 120)) {
    L.push([BOARD.y, () => { at('x_board', BOARD.x, BOARD.y); }]);
    L.push([STASH.y, () => G.x.stash ? at(G.x.stash > 1 ? 'x_stash2' : 'x_stash', STASH.x, STASH.y) : site(STASH.x, STASH.y, 14, 7)]);
    L.push([WORK.y, () => G.x.work ? (at('x_workshop', WORK.x, WORK.y), WART && WART.workshop || at('flame' + f, WORK.x - 11, WORK.y - 9)) : site(WORK.x, WORK.y, 28, 12)]);
    const h = G.x.hut || 1;
    if (h >= 2) L.push([O.y + 105, () => { if (WART && WART.hut2) { if (rand() < .08) G.parts.push({ x: O.x + 30, y: O.y + 59, vx: 3 + rand() * 4, vy: -14, life: .9, col: '#d9d4b4', layer: 0 }); return; } ctx.fillStyle = '#2b2a33'; ctx.fillRect(O.x + 27, O.y + 60, 7, 11); ctx.fillStyle = '#8d8a99'; ctx.fillRect(O.x + 28, O.y + 61, 5, 10); ctx.fillStyle = '#b0adbb'; ctx.fillRect(O.x + 28, O.y + 61, 5, 2);
      ctx.fillStyle = '#2b2a33'; ctx.fillRect(O.x + 7, O.y + 54, 1, 18); ctx.fillStyle = h >= 3 ? '#ffd24a' : '#e5484d'; ctx.fillRect(O.x + 8, O.y + 54 + (f ? 1 : 0), 6, 3); ctx.fillRect(O.x + 8, O.y + 57, 4 + f, 1);
      if (h >= 3) { ctx.fillStyle = '#6a6778'; ctx.fillRect(O.x + 3, O.y + 101, 36, 3); ctx.fillStyle = '#b0adbb'; for (let x = 4; x < 38; x += 5) ctx.fillRect(O.x + x, O.y + 101, 3, 1); at('torch', O.x + 41, O.y + 103); }
      if (rand() < .08) G.parts.push({ x: O.x + 30, y: O.y + 59, vx: 3 + rand() * 4, vy: -14, life: .9, col: '#d9d4b4', layer: 0 }); }]);
  }
  if (vis(PYRE.x, PYRE.y, 60)) L.push([PYRE.y, () => { if (!G.x.signal) { site(PYRE.x, PYRE.y, 22, 8); if (litCount() < 6) return; } else at('x_pyre', PYRE.x, PYRE.y);
    if (G.x.final || G.x.won) { for (let k = 0; k < 3; k++) at('flame' + ((f + k) % 2), PYRE.x - 9 + k * 6, PYRE.y - 13 - (k === 1 ? 4 : 0)); if (rand() < .3) G.parts.push({ x: PYRE.x + (rand() - .5) * 10, y: PYRE.y - 18, vx: (rand() - .5) * 6, vy: -30, life: .7, col: rand() < .5 ? '#ffd24a' : '#ff9a2e', layer: 0 }); } }]);
  if (G.x.ship) { const q = shipPos(G.x.ship); if (vis(q.x, q.y, 80)) L.push([q.y + 100, () => { at('x_ship', q.x, q.y + Math.round(Math.sin(time * 2) * 1)); px(q.x - 34, q.y - 1, '#eef9fb'); px(q.x + 33, q.y - 1, '#eef9fb'); }]); }
}
function site(x, y, w, h) { ctx.strokeStyle = Math.floor(time * 2) % 2 ? 'rgba(255,255,255,.75)' : 'rgba(43,42,51,.6)'; ctx.setLineDash([2, 2]); ctx.strokeRect(Math.round(x - w / 2) + .5, Math.round(y - h) + .5, w, h); ctx.setLineDash([]); }

// ---- x_c_night.js ----
// ================= nights: special nights, new dead, bosses, camp roles =================
Object.assign(ZT, {
  climber: { hp: 2, spd: 13, dmg: 1, coin: 2 }, burrower: { hp: 3, spd: 11, dmg: 1, coin: 3 }, spitter: { hp: 4, spd: 8, dmg: 1, coin: 4 },
  frost: { hp: 3, spd: 10, dmg: 1, coin: 2 }, magma: { hp: 4, spd: 9, dmg: 1, coin: 3 }, creeper: { hp: 3, spd: 12, dmg: 1, coin: 3 }, sailor: { hp: 3, spd: 16, dmg: 1, coin: 3 },
  ghost: { hp: 2, spd: 12, dmg: 1, coin: 3 }, stalker: { hp: 4, spd: 12, dmg: 1, coin: 5 }, crab: { hp: 1, spd: 21, dmg: 1, coin: 1 },
  king: { hp: 70, spd: 10, dmg: 2, coin: 60 }, hive: { hp: 60, spd: 7, dmg: 2, coin: 60 }, captain: { hp: 36, spd: 13, dmg: 2, coin: 40 },
});
const ZNAME = { walker: 'walkers', drowned: 'drowned', bloater: 'bloaters', climber: 'climbers', burrower: 'burrowers', spitter: 'spitters', frost: 'frost-dead', magma: 'magma-dead', creeper: 'vine creepers', sailor: 'drowned sailors', ghost: 'ghosts', crab: 'crab-walkers', stalker: 'Pale Choir stalkers' };
const BOSSN = { king: 'The Drowned King', hive: 'The Hive Mother', captain: 'The Drowned Captain' };
LCOL.ghost = '150,220,255'; LCOL.acid = '190,240,90';
function zInit(z) {
  const t = z.type;
  if (['spitter', 'burrower', 'creeper', 'king', 'hive', 'captain', 'stalker'].includes(t)) z.ai = true;
  if (t === 'stalker') { z.cdL = 1.5 + rand(); z.wob = rand() * 6; }
  if (t === 'ghost') z.ghost = true;
  if (t === 'shield') z.sh = 4;
  if (BOSSN[t]) { z.boss = true; z.kbm = .12; const d = G.day; z.hp = z.max = ZT[t].hp + d * (t === 'captain' ? 3 : 7); z.cdA = 4; z.cdB = 7; }
  else z.max = z.hp;
  if (G.x && G.x.night === 'blood' && z.night) { z.spd *= 1.25; z.coin *= 2; }
}
function nightType(type) {
  const d = G.day, r = rand(), p = G.p;
  if (p.layer === 0 && G.isle > 0 && isleAt(p.x, p.y) === G.isle && rand() < .55) return isleType(ISLES[G.isle].kind, rand() * 4 | 0 || 1);
  const sz = seasonZombie(); if (sz) return sz;
  if (d >= 5 && r < .1) return 'spitter';
  if (d >= 3 && r >= .1 && r < .18 && G.phase !== 'day') return 'stalker';
  if (d >= 4 && r > .9) return 'burrower';
  if (d >= 3 && r > .7 && r < (G.x.night === 'blood' ? .9 : .82)) return 'climber';
  if (G.x.night === 'siege' && r < .5) return 'drowned';
  return type;
}
function pickNight() {
  const d = G.day, r = rand();
  if (G.x.final || G.x.nightPick === 'final') return 'final';
  if (d >= 4 && r < .14) return 'siege';
  if (d >= 3 && r < .3) return 'blood';
  if (d >= 2 && r < .52) return 'fog';
  return 'normal';
}
const NIGHTS = { fog: ['A thick fog rolls in', 'Your lights reach less far tonight, and the dead come close before you see them.'], blood: ['Blood moon rising', 'The dead are faster and hungrier tonight, but drop double coins.'],
  siege: ['Siege from the sea', 'Tonight they all come out of the water south of camp. Man the shore!'], final: ['The last night', 'Everything the sea holds is coming for your fire. Survive until dawn.'] };
const bossTonight = () => G.day % 5 === 0 || G.x.night === 'final';
function xDusk() {
  G.x.nightPick = pickNight(); const n = NIGHTS[G.x.nightPick], boss = G.day % 5 === 0 && G.x.nightPick !== 'final';
  if (n || boss) banner(boss ? `Night ${G.day}: a great one stirs` : n[0], (n ? n[1] + ' ' : '') + (boss ? `${G.day % 10 === 0 ? BOSSN.hive : BOSSN.king} will rise tonight.` : ''));
  else toast('Dusk is coming. Head back to camp!');
}
function xNightStart() {
  const x = G.x; x.night = x.nightPick || pickNight(); x.nightPick = null; x.bossSpawned = 0; x.nightMax = 150 + seasonNight();
  if (x.night === 'blood') G.queue = Math.round(G.queue * 1.5);
  if (x.night === 'siege') G.queue = Math.round(G.queue * 1.25);
  if (x.night === 'final') { G.queue = Math.round(G.queue * 1.6) + 16; x.nightMax = 300; }
  if (bossTonight()) x.nightMax = Math.max(x.nightMax, 240);
  G.waveTotal = G.queue; choirNight(); raidNight();
  if (x.night !== 'normal' && !G.p.layer) toast(NIGHTS[x.night][0] + '!');
}
const xNightBusy = () => !!(G.x.boss && G.x.boss.hp > 0 && !G.x.boss.trial) || (G.x.night === 'final' && G.x.bossSpawned < 2);
function xDawn() {
  const x = G.x; x.nightsOk = (x.nightsOk || 0) + 1; const wasFinal = x.night === 'final'; x.night = 'normal'; choirDawn(); postDawn(); setTimeout(() => gainXP(Math.min(40, 10 + G.day * 2)), 1800);
  for (const z of G.zs) if (z.boss && !z.trial) z.hp = 0;
  if (x.boss && !x.boss.trial) x.boss = null;
  if (wasFinal && !x.won) setTimeout(startRescue, 1500);
}
function spawnBoss(type) {
  const p = G.p, cx = p.layer === 0 ? p.x : FIRE.x, cy = p.layer === 0 ? p.y : FIRE.y; let z = null;
  for (let i = 0; i < 120 && !z; i++) { const a = rand() * 6.28, d = 110 + rand() * 60, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; if (tAt(x, y) >= 1 && tAt(x, y) <= 3) z = addZombie(type, x, y, false, 0, true); }
  if (!z) z = addZombie(type, cx + 120, cy, false, 0, true);
  G.x.boss = z; G.x.bossSpawned++; banner(BOSSN[type], type === 'king' ? 'Watch for the ring before he slams the ground.' : 'She spits acid from afar and calls burrowers up through the ground.');
  sfx(55, 1.2, 'sawtooth', .08, -20); G.shake = .5;
}
function spawnBurrower() {
  const p = G.p, near = p.layer === 0 && Math.hypot(p.x - FIRE.x, p.y - FIRE.y) > 300, cx = near ? p.x : FIRE.x, cy = near ? p.y : FIRE.y;
  for (let i = 0; i < 60; i++) { const a = rand() * 6.28, d = 160 + rand() * 60, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    if (tAt(x, y) >= 4) { const z = addZombie('burrower', x, y, false, 0, true); z.under = 1; z.tx = cx + (rand() - .5) * 30; z.ty = cy + (rand() - .5) * 20; return z; } }
  return addZombie('walker', cx + 150, cy, false, 0, true);
}
function spawnSiege(type) {
  for (let i = 0; i < 80; i++) { const x = FIRE.x + (rand() - .5) * 360, y = DOCK.y1 + 30 + rand() * 120; if (tAt(x, y) <= 1) return addZombie(type, x, y, false, 0, true); }
  return addZombie(type, FIRE.x, DOCK.y1 + 80, false, 0, true);
}
function startHop(z, vx, vy) {
  const n = Math.hypot(vx, vy) || 1; let tx = z.x + vx / n * 16, ty = z.y + vy / n * 16;
  for (let k = 16; k < 30 && wallAt(tx, ty, false, 0); k += 3) { tx = z.x + vx / n * k; ty = z.y + vy / n * k; }
  z.climbT = 0; z.hop = { t: 0, x0: z.x, y0: z.y, x1: tx, y1: ty }; z.ai = true;
}
// special movement: returns true when it moved the zombie itself
function zAI(z, dt, humans, far) {
  const p = G.p;
  if (z.type === 'stalker') return stalkerAI(z, dt, humans);
  if (z.hop) { const h = z.hop; h.t += dt / .6; const k = Math.min(1, h.t); z.x = h.x0 + (h.x1 - h.x0) * k; z.y = h.y0 + (h.y1 - h.y0) * k; z.hy = Math.sin(k * Math.PI) * 10; if (k >= 1) { z.hop = null; z.hy = 0; z.ai = z.type !== 'climber' || !!z.trial; } return true; }
  if (z.under > 0) {
    const dx = z.tx - z.x, dy = z.ty - z.y, d = Math.hypot(dx, dy); const sp = 16 * dt;
    if (d > 4) { z.x += dx / d * sp; z.y += dy / d * sp; if (rand() < dt * 10 && Math.abs(z.x - p.x) < 300) G.parts.push({ x: z.x + (rand() - .5) * 6, y: z.y, vx: (rand() - .5) * 20, vy: -18, life: .4, col: '#8a4e2b', layer: 0 }); }
    if (d <= 6 || humans.some(h => (h === p ? p.layer : 0) === 0 && Math.hypot(h.x - z.x, h.y - z.y) < 14)) { z.under = 0; burst(z.x, z.y - 3, '#8a4e2b', 14, 40); burst(z.x, z.y - 3, '#c09a6a', 6, 30); if (Math.abs(z.x - p.x) < 180 && Math.abs(z.y - p.y) < 140) { G.shake = .15; sfx(90, .25, 'sawtooth', .06, -40); toast('A burrower bursts out of the ground!'); } z.ai = false; }
    return true;
  }
  if (z.type === 'creeper' && !z.awake) { if (Math.hypot(p.x - z.x, p.y - z.y) < 34 && p.layer === 0) { z.awake = 1; z.pounce = 1.1; burst(z.x, z.y - 6, '#3d8a43', 10, 30); sfx(300, .12, 'sawtooth', .05, -200); } return true; }
  if (z.type === 'creeper') { if (z.pounce > 0) { z.pounce -= dt; z.spd = 30; } else z.spd = 12; return false; }
  if (z.trial && !z.boss) { // trial zombies go for the beacon when no one is close
    const tr = G.x.trial; if (!tr) return false; const B = ISLES[tr.i].bc;
    if (humans.some(h => Math.hypot(h.x - z.x, h.y - z.y) < 46)) return false;
    const dx = B.x - z.x, dy = B.y - 2 - z.y, d = Math.hypot(dx, dy);
    if (d > 9) { const sp = z.spd * dt; z.x += dx / d * sp + z.kx * Math.min(1, dt * 10); z.y += dy / d * sp + z.ky * Math.min(1, dt * 10); z.kx *= .8; z.ky *= .8; z.face = dx > 0 ? 1 : -1; }
    else if (z.cd <= 0) { z.cd = 1.2; tr.hp -= z.dmg; burst(B.x, B.y - 6, '#c9803f', 4, 20); sfx(90, .08, 'square', .04, -30); }
    z.wob += 0; return true;
  }
  if (z.type === 'spitter' || z.type === 'hive') {
    const range = z.type === 'hive' ? 110 : 86; let tgt = null, td = 160;
    for (const h of humans) { if ((h === p ? p.layer : 0) !== 0) continue; const d = Math.hypot(h.x - z.x, h.y - z.y); if (d < td) { td = d; tgt = h; } }
    if (!tgt) { const b = nearest(G.builds, z.x, z.y, 150, o => [o.x + 8, o.y + 8], o => o.layer === 0 && (o.kind === 'tower' || o.kind === 'cannon' || o.kind === 'bonfire')); if (b) { tgt = { x: b.x + 8, y: b.y + 10, b }; td = Math.hypot(tgt.x - z.x, tgt.y - z.y); } }
    if (z.type === 'hive') { z.cdB -= dt; if (z.cdB <= 0) { z.cdB = 9; for (let k = 0; k < 2; k++) { const a = rand() * 6.28, q = addZombie('burrower', z.x + Math.cos(a) * 40, z.y + Math.sin(a) * 30, false, 0, true); q.under = 1; q.tx = p.x; q.ty = p.y; } toast('The Hive Mother calls her burrowers!'); } }
    if (tgt && td < range) {
      z.cdA -= dt; z.face = tgt.x > z.x ? 1 : -1;
      if (td < range * .55) { const d = td || 1; const nx = z.x - (tgt.x - z.x) / d * z.spd * .6 * dt, ny = z.y - (tgt.y - z.y) / d * z.spd * .6 * dt; if (!wallAt(nx, ny, false, 0) && tAt(nx, ny) >= 1) { z.x = nx; z.y = ny; } }
      if (z.cdA <= 0) { z.cdA = z.type === 'hive' ? 3.4 : 2.4; const n = z.type === 'hive' ? 5 : 1;
        for (let k = 0; k < n; k++) { const sx = tgt.x + (n > 1 ? (rand() - .5) * 60 : 0), sy = tgt.y + (n > 1 ? (rand() - .5) * 40 : 0); (G.x.acid = G.x.acid || []).push({ x0: z.x, y0: z.y - 10, x1: sx, y1: sy, t: z.type === 'spitter' && V2READY && V2.spitter_attack ? -.375 : 0, dur: .8 + k * .08 }); }
        if (V2READY && V2[z.type + '_attack']) { z._adx = tgt.x - z.x; z._ady = tgt.y - z.y; v2play(z, z.type + '_attack'); }
        if (Math.abs(z.x - p.x) < 220 && Math.abs(z.y - p.y) < 180) sfx(400, .15, 'sawtooth', .04, -300); }
      const kd = Math.min(1, dt * 10); z.x += z.kx * kd; z.y += z.ky * kd; z.kx -= z.kx * kd; z.ky -= z.ky * kd;
      return true;
    }
    return false;
  }
  if (z.type === 'king' || z.type === 'captain') {
    if (z.wind > 0) { z.wind -= dt; if (z.wind <= 0) { if (z.type === 'king') tele(z.x, z.y - 2, 36, .01, 'slam', 2, z); } return true; }
    if (z.dash > 0) { z.dash -= dt; const sp = 120 * dt; const nx = z.x + z.dx * sp, ny = z.y + z.dy * sp; if (tAt(nx, ny) >= 1 && !wallAt(nx, ny, false, 0)) { z.x = nx; z.y = ny; } if (rand() < .5) burst(z.x, z.y - 6, '#b84545', 2, 10); return true; }
    z.cdA -= dt; z.cdB -= dt; const d = Math.hypot(p.x - z.x, p.y - z.y);
    if (z.cdA <= 0 && d < 120 && p.layer === 0) {
      if (z.type === 'king') { z.cdA = 5.5; z.wind = 1.1; tele(z.x, z.y - 2, 36, 1.1, 'slamwarn', 0, z); sfx(70, .4, 'sawtooth', .05, 40); }
      else { z.cdA = 4.2; z.dash = .45; z.dx = (p.x - z.x) / (d || 1); z.dy = (p.y - z.y) / (d || 1); sfx(300, .2, 'sawtooth', .05, -200); }
      return true;
    }
    if (z.cdB <= 0) { z.cdB = z.type === 'king' ? 11 : 12;
      for (let k = 0; k < (z.type === 'king' ? 3 : 2); k++) { const a = rand() * 6.28, q = addZombie(z.type === 'king' ? 'drowned' : 'sailor', z.x + Math.cos(a) * 30, z.y + Math.sin(a) * 22, false, 0, z.night); q.trial = z.trial; if (q.trial) q.ai = true; burst(q.x, q.y - 4, '#6cc3e0', 8, 25); }
      toast(z.type === 'king' ? 'The Drowned King calls the drowned!' : 'The captain calls his crew!'); }
    return false;
  }
  return false;
}
function updateAcid(dt) {
  const p = G.p; if (!G.x.acid) return;
  for (const a of G.x.acid) { a.t += dt; if (a.t < a.dur || a.done) continue; a.done = 1;
    if (Math.abs(a.x1 - p.x) < 260) burst(a.x1, a.y1, '#bfe05a', 8, 22);
    if (p.layer === 0 && Math.hypot(p.x - a.x1, p.y - a.y1) < 9) hurtPlayer(1, { type: 'spitter' });
    for (const m of G.members) if (Math.hypot(m.x - a.x1, m.y - a.y1) < 8 && !(m.inv > 0)) { m.hp--; m.inv = 1; dmgNum(m.x, m.y - 14, 1, '#bfe05a'); }
    buildGrid.query(a.x1 - 4, a.y1 - 4, a.x1 + 4, a.y1 + 4, b => { if (b.layer === 0 && inR(b, a.x1, a.y1 + 2)) { b.hp -= 4; dmgNum(b.x + b.w / 2, b.y - 6, 4, '#bfe05a'); } });
    const w = wallAt(a.x1, a.y1, false, 0); if (w) w.hp = Math.max(0, w.hp - 2);
  }
  G.x.acid = G.x.acid.filter(a => !a.done);
  const dead = G.members.filter(m => m.hp <= 0); for (const m of dead) toast(`${m.name} was killed by acid`); G.members = G.members.filter(m => m.hp > 0);
}
function updateNight(dt) {
  const x = G.x;
  if (G.phase === 'night' && bossTonight() && !G.p.layer) {
    if (x.night === 'final') { if (x.bossSpawned === 0 && G.nightT > 20) spawnBoss('king'); if (x.bossSpawned === 1 && G.nightT > 90 && !(x.boss && x.boss.hp > 0)) spawnBoss('hive'); }
    else if (!x.bossSpawned && G.nightT > 25) spawnBoss(G.day % 10 === 0 ? 'hive' : 'king');
  }
  if (x.boss && x.boss.hp <= 0) x.boss = null;
}

// ---- camp members' jobs ----
function xMember(mb, dt, tx, ty, act) {
  const night = G.phase !== 'day', p = G.p, hut = G.x.hut || 1;
  mb.max = hut >= 3 ? 6 : 4; const mp = memberPlan(mb, dt); if (mp) return mp;
  if (mb.role === 'medic') {
    mb.ht = (mb.ht || 0) - dt;
    const hurt = [p, ...G.members].filter(h => h.hp < h.max && (h !== p || p.layer === 0) && Math.hypot(h.x - FIRE.x, h.y - FIRE.y) < 170);
    const h = hurt.sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    if (h) { const d = Math.hypot(h.x - mb.x, h.y - mb.y); if (d > 10) return [h.x + 6, h.y + 2, null];
      if (mb.ht <= 0) return [mb.x, mb.y, () => { mb.ht = 6; h.hp = Math.min(h.max, h.hp + 1); burst(h.x, h.y - 10, '#ff8fb1', 6, 15); dmgNum(h.x, h.y - 16, 1, '#7dff8a', '+'); if (h === p) sfx(800, .1, 'triangle', .04, 200); }]; }
    if (night) return [FIRE.x - 10, FIRE.y + 10, null];
    return null;
  }
  if (mb.role === 'builder' && night) {
    let w = null; const ok = s => s.hp < s.max && G.res[wallMat(s)] > 0 && !G.zs.some(z => z.layer === 0 && Math.abs(z.x - s.x) < 26 && Math.abs(z.y - s.y) < 26);
    wallGrid.query(FIRE.x - 160, FIRE.y - 160, FIRE.x + 160, FIRE.y + 160, s => { if (ok(s) && (!w || s.hp / s.max < w.hp / w.max)) w = s; });
    if (w) { const wx = w.x + w.w / 2, wy = w.y + w.h + 3; if (Math.hypot(wx - mb.x, wy - mb.y) < 5 && mb.cd <= 0) return [wx, wy, () => { mb.cd = 2.2; G.res[wallMat(w)]--; w.hp = Math.min(w.max, w.hp + wallFix(w)); burst(wx, wy - 4, '#e8a865', 4); }]; return [wx, wy, null]; }
  }
  if (mb.role === 'builder' && !night && G.res.stone > 0) {
    let w = null; wallGrid.query(FIRE.x - 300, FIRE.y - 300, FIRE.x + 300, FIRE.y + 300, s => { if (s.hp < s.max && s.kind === 'stone' && (!w || s.hp / s.max < w.hp / w.max)) w = s; });
    if (w && !act && tx === mb.tx) { const wx = w.x + w.w / 2, wy = w.y + w.h + 3; if (Math.hypot(wx - mb.x, wy - mb.y) < 5 && mb.cd <= 0) return [wx, wy, () => { mb.cd = 2.5; G.res.stone--; w.hp = Math.min(w.max, w.hp + wallFix(w)); burst(wx, wy - 4, '#b0adbb', 4); }]; return [wx, wy, null]; }
  }
  if (mb.role === 'guard' && night && act === null) {
    const z = nearest(G.zs, mb.x, mb.y, 60, o => [o.x, o.y], o => o.layer === 0 && !o.under && Math.hypot(o.x - FIRE.x, o.y - FIRE.y) < 200);
    if (z && Math.hypot(z.x - mb.x, z.y - mb.y) < 10 && mb.cd <= 0) return [z.x, z.y, () => { mb.cd = .8; hurtZombie(z, 1 + (hut >= 3 ? 1 : 0) + (lit('iron') ? 1 : 0), z.x - mb.x, z.y - mb.y, 5); G.zs = G.zs.filter(q => q.hp > 0); }];
  }
  return null;
}

// ---- getting hurt, falling ----
function hurtPlayer(d, z) {
  const p = G.p; if (p.inv > 0 || G.visit || G.x.dead) return false; if (G.x.grab && z === G.x.grab.z) return false;
  p.hp -= d; p.inv = 1 + perkN('tough') * .35; G.x.hurtT = .4; G.x.lastHurt = time;
  if (G.build) { stopBuild(); toast('You are under attack!'); }
  G.shake = .22; sfx(120, .2, 'sawtooth', .07, -60); burst(p.x, p.y - 6, '#e5484d', 6, 30); dmgNum(p.x, p.y - 18, d, '#ff5a5f');
  const warm = G.x.buffs?.warm > 0;
  if (z && z.type === 'frost' && !warm) { p.slow = 1.8; toast('Frozen! You slow down'); }
  if (z && z.type === 'spitter' && !warm) p.slow = Math.max(p.slow || 0, .6);
  if (p.hp <= 0) { gameOver(); return true; }
  return false;
}
const SAFE = new Set(['raft', 'sail', 'heartfruit', 'whetstone', 'gapple', 'mapfrag']);
function xDeath() {
  const p = G.p, x = G.x; if (x.dead) return; if (coopGuest()) { coopDown(); return; } x.dead = 1; x.deaths = (x.deaths || 0) + 1;
  const lost = [], bag = [];
  for (let i = 0; i < INV; i++) { const q = G.inv[i]; if (!q) continue; if (WBY[q.id] && !WBY[q.id].stackable) continue; if (q.id.startsWith('sc_') || q.id.startsWith('bp_') || SAFE.has(q.id) || TOOLS.some(t => t.id === q.id)) continue;
    const n = Math.floor(q.n / 3); if (n > 0) { q.n -= n; bag.push({ id: q.id, n }); } }
  for (const it of bag) { const l = lost.find(o => o.id === it.id); if (l) l.n += it.n; else lost.push({ ...it }); }
  const cl = Math.floor(G.coins * .1); G.coins -= cl;
  if (bag.length) { G.bags.push({ x: p.x, y: p.y + 3, layer: p.layer, items: bag, grave: 1 }); x.grave = { x: p.x, y: p.y, layer: p.layer }; }
  let walls = 0; for (const w of G.walls) if (w.layer === 0 && Math.hypot(w.x - FIRE.x, w.y - FIRE.y) < 260 && w.hp > 0) { w.hp = Math.max(0, Math.floor(w.hp * .85)); walls++; }
  for (const b of G.builds) b.hp = Math.max(1, Math.floor(b.hp * .9));
  const left = null;
  if (x.trial) trialEnd();
  const wasNight = G.phase !== 'day';
  const lines = [`You fell on ${wasNight ? 'night' : 'day'} ${G.day}. Your camp dragged you back to the fire.`,
    lost.length ? `A third of your supplies spilled where you fell: ${lost.map(o => `${o.n} ${iname(o.id).toLowerCase()}`).join(', ')}. Find the bag with the skull to get them back.` : 'You carried nothing worth losing.',
    cl ? `${cl} coins are gone.` : '', walls ? 'The dead battered the camp walls while you were down.' : '', left ? `${left.name} lost hope and left the camp.` : '', wasNight ? 'You wake at dawn.' : ''].filter(Boolean);
  $('deadtext').textContent = lines.join(' ');
  $('dead').hidden = false; paused = true; $('wake').focus();
  x.wasNight = wasNight;
}
function wakeUp() {
  const p = G.p, x = G.x; x.dead = 0; $('dead').hidden = true; paused = false;
  p.layer = 0; p.boat = 0; p.x = HUTDOOR.x + 6; p.y = HUTDOOR.y + 10; p.hp = Math.max(1, Math.ceil(p.max / 2)); p.inv = 2; p.slow = 0; stopBuild();
  if (x.wasNight) { G.zs = G.zs.filter(z => !z.night); G.queue = 0; x.boss = null; if (x.night === 'final') { x.final = 0; toast('The last night was lost. Rebuild and light the signal fire again'); } x.night = 'normal'; G.phase = 'dawn'; G.dawn = 0; G.day++; }
  else G.zs = G.zs.filter(z => Math.hypot(z.x - p.x, z.y - p.y) > 120 || z.wander);
  G.p.fish = 0; hudUpdate(); autosave();
}

// the Shadow Stalker: drifts after you like the other dead, then lunges across a short gap
function stalkerAI(z, dt, humans) {
  const p = G.p; z.cdL -= dt; if (z.held) return true; choirWatch(z);
  if (z.lunge > 0) {
    z.lunge -= dt; const sp = 92 * dt, nx = z.x + z.ldx * sp, ny = z.y + z.ldy * sp;
    if (z.layer === 1 ? !cSolidPx(nx, ny) : (tAt(nx, ny) >= 1 && !wallAt(nx, ny, false, 0))) { z.x = nx; z.y = ny; } else z.lunge = 0;
    if (!z.bit && p.layer === z.layer && Math.hypot(p.x - z.x, p.y - z.y) < 8 && p.inv <= 0) { z.bit = 1; if (choirSeize(z)) return true; if (hurtPlayer(z.dmg, z)) return true; }
    return true;
  }
  if (z.stun > 0) return false;
  let tgt = null, td = 60; for (const h of humans) { if ((h === p ? p.layer : h.layer || 0) !== z.layer || (h === p && choirMasked())) continue; const d = Math.hypot(h.x - z.x, h.y - z.y); if (d < td) { td = d; tgt = h; } }
  if (choirMasked()) { if (tgt) return false; z.wob += dt; const nx = z.x + Math.cos(z.wob * .7) * 5 * dt; if (tAt(nx, z.y) >= 1) z.x = nx; return true; }
  if (tgt === p && td > 12 && td < 34 && z.cdL <= 0) {
    z.cdL = 2.6 + rand(); z.lunge = .38; z.bit = 0; z.ldx = (p.x - z.x) / td; z.ldy = (p.y - z.y) / td; v2play(z, 'stalker_lunge');
    if (Math.abs(z.x - p.x) < 200 && Math.abs(z.y - p.y) < 160) sfx(220, .18, 'sawtooth', .05, -160);
    return true;
  }
  return false;
}

// ---- x_d_progress.js ----
// ================= goals, jobs and the camp economy =================
const campWalls = () => G.walls.filter(w => w.kind === 'camp' || w.kind === 'vpost' || w.kind === 'campgate');
const STEPS = [
  { t: 'Repair the broken fence', h: 'Walk up to the cracked fence pieces (hammer bubble) and press Space. Each fix costs 1 wood.', done: () => campWalls().every(w => w.hp >= w.max), r: { coins: 5 } },
  { t: 'Gather 12 wood', h: 'Chop trees: walk up to one and press Space.', p: () => `${Math.min(12, G.res.wood)}/12`, done: () => G.res.wood >= 12, r: { fiber: 4 } },
  { t: 'Craft a pickaxe', h: 'Press C (Craft) and open the Tools tab.', done: () => G.tools.pick, r: { stone: 4 } },
  { t: 'Build a torch post', h: 'Press B for builder mode, pick the torch and place it.', done: () => G.builds.some(b => b.kind === 'torch'), r: { coins: 6 } },
  { t: 'Survive your first night', h: 'Stay near the fire when it gets dark. Fight at the fence.', done: () => (G.x.nightsOk || 0) >= 1, r: { bandage: 2 } },
  { t: 'Build a tent and take in a survivor', h: 'Tents give beds. People with a ! bubble out on the island want to join.', done: () => G.members.length >= 1, r: { coins: 10 } },
  { t: 'Craft a raft', h: 'Tools tab: 16 wood and 8 fiber. Launch it from the dock.', done: () => G.tools.raft || G.tools.sail, r: { food: 4 } },
  { t: 'Sail to another island', h: 'Six islands lie out at sea. Sail into a beach to land.', done: () => Object.keys(G.x.visited).some(k => +k > 0), r: { coins: 10 } },
  { t: 'Light a beacon on an outer island', h: 'Each island has a beacon at its landmark. Gather the island\'s own resource and take on its trial.', p: () => `${litCount()}/1`, done: () => litCount() >= 1, r: { coins: 25, heartfruit: 1 } },
  { t: 'Light all six beacons', h: 'Palm Cay, Frostfang, Ironback, Mangrove, the Reef and Lighthouse Rock.', p: () => `${litCount()}/6`, done: () => litCount() >= 6, r: { coins: 60 } },
  { t: 'Build the signal fire by the dock', h: 'The stone ring on the beach next to the dock at Harbor Isle.', done: () => G.x.signal, r: {} },
  { t: 'Light the signal fire and survive the last night', h: 'Light it in daylight. Both great dead will come. Hold on until dawn.', done: () => G.x.won, r: {} },
  { t: 'Rescued! Keep playing: jobs, bosses, records', h: 'The island is yours. Beat your records on the leaderboard.', done: () => false, r: {} },
];
function checkGoal() {
  const s = STEPS[G.x.q]; if (!s || !s.done()) return;
  const got = Object.keys(s.r).length ? gain(s.r) : ''; G.x.q++; jingle(); gainXP(12);
  toast(`Goal done: ${s.t}${got ? ' · ' + got : ''}`); $('goal').classList.add('pop'); setTimeout(() => $('goal').classList.remove('pop'), 700);
}
// ---- job board ----
const JOBRES = [['wood', 25], ['stone', 18], ['fiber', 16], ['food', 8], ['scrap', 6]];
function makeOffers() {
  const R = seeded(G.day * 7919 + (G.x.jobSalt || 0)), d = G.day, o = [], pick = a => a[R() * a.length | 0];
  const types = ['kill', 'deliver', 'hunt', 'unique', 'scout', 'deliver', 'kill'];
  const seen = new Set();
  for (let k = 0; o.length < 3 && k < 20; k++) { const t = pick(types); if (seen.has(t)) continue; seen.add(t);
    if (t === 'kill') { const n = 8 + d * 2; o.push({ t, n, txt: `Clear the dead: defeat ${n} zombies`, r: { coins: 10 + d * 2 } }); }
    if (t === 'deliver') { const [k2, b] = pick(JOBRES), n = b + d * 2; o.push({ t, k: k2, n, txt: `Supply run: bring ${n} ${iname(k2).toLowerCase()} to the board`, r: { coins: Math.round(n * .9) + 4, ...(R() < .4 ? { bandage: 2 } : {}) } }); }
    if (t === 'hunt') { const pool = ['walker', 'drowned', ...(d >= 3 ? ['bloater', 'climber'] : []), ...(d >= 5 ? ['spitter'] : [])], ty = pick(pool), n = 4 + (d / 2 | 0); o.push({ t, k: ty, n, txt: `Hunt ${n} ${ZNAME[ty]}`, r: { coins: 14 + d * 2, scrap: 2 } }); }
    if (t === 'unique') { const s = pick(ISLES.slice(1)), k2 = Object.keys(NODEX).find(q => NODEX[q].isle === s.kind), n = 4 + (R() * 4 | 0); o.push({ t, k: k2, n, txt: `Bring ${n} ${iname(k2).toLowerCase()} from ${s.name}`, r: { coins: 35 + n * 4, ...pick([{ whetstone: 1 }, { mapfrag: 1 }, { gapple: 1 }, { heartfruit: 1 }]) } }); }
    if (t === 'scout') { const i = 1 + (R() * 6 | 0); o.push({ t, i, txt: `Scout ${ISLES[i].name}: set foot there, then report back`, r: { coins: 22, food: 3 } }); }
  }
  return o;
}
function jobProg(j) {
  if (j.t === 'kill') return Math.min(j.n, G.kills - j.base);
  if (j.t === 'hunt') return Math.min(j.n, (G.x.kt[j.k] || 0) - j.base);
  if (j.t === 'deliver' || j.t === 'unique') return Math.min(j.n, G.res[j.k]);
  if (j.t === 'scout') return G.x.scouted && G.x.scouted.includes(j.id) ? 1 : 0;
  return 0;
}
const jobGoal = j => j.t === 'scout' ? 1 : j.n;
function openJobs() {
  const x = G.x; if (x.offerDay !== G.day) { x.offerDay = G.day; x.offers = makeOffers(); }
  openPanel('Job board', () => {
    const act = x.jobs.map((j, k) => { const pr = jobProg(j), done = pr >= jobGoal(j); return `<div class="rec"><div class="pic"><img src="${url(S.x_board)}" alt=""></div><div><b>${esc(j.txt)}</b><small>${j.t === 'scout' ? (done ? 'Scouted! Claim your pay' : 'Not there yet') : `${pr} / ${j.n}`} · Pay: ${esc(costTxt(j.r))}</small></div><div class="row">${done ? `<button class="btn" data-claim="${k}">Claim</button>` : ''}<button class="btn small" data-drop="${k}">Drop</button></div></div>`; }).join('');
    const off = x.offers.map((j, k) => `<div class="rec"><div class="pic"><img src="${PIU.mapfrag}" alt=""></div><div><b>${esc(j.txt)}</b><small>Pay: ${esc(costTxt(j.r))}</small></div><button class="btn" data-take="${k}" ${x.jobs.length >= 3 ? 'disabled' : ''}>Take</button></div>`).join('');
    return `<p>Take up to 3 jobs. New ones are pinned up every morning. Supply jobs take the items from your bag when you claim.</p><p><b>Your jobs (${x.jobs.length}/3)</b></p>${act || '<p>None yet.</p>'}<p><b>Today's notices</b></p>${off || '<p>All taken. Come back tomorrow.</p>'}<p class="fine">Jobs done: ${x.jobsDone || 0}</p>`;
  }, B => {
    B.querySelectorAll('[data-take]').forEach(b => b.onclick = () => { const j = x.offers.splice(+b.dataset.take, 1)[0]; j.id = Date.now() % 1e8 + '' + (rand() * 99 | 0); j.base = j.t === 'kill' ? G.kills : j.t === 'hunt' ? (G.x.kt[j.k] || 0) : 0; x.jobs.push(j); sfx(600, .08, 'square', .04); refreshPanel(); });
    B.querySelectorAll('[data-drop]').forEach(b => b.onclick = () => { x.jobs.splice(+b.dataset.drop, 1); refreshPanel(); });
    B.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => { const j = x.jobs[+b.dataset.claim]; if (jobProg(j) < jobGoal(j)) return;
      if (j.t === 'deliver' || j.t === 'unique') G.res[j.k] -= j.n; x.jobs.splice(+b.dataset.claim, 1); x.jobsDone = (x.jobsDone || 0) + 1; toast('Job done! ' + gain(j.r)); jingle(); refreshPanel(); });
  });
}
// ---- generic panel inside the menu card ----
let panelFns = null;
function openPanel(title, html, bind) {
  if (G.build) stopBuild(); paused = true; $('menu').hidden = false; panelFns = { title, html, bind }; refreshPanel();
}
function refreshPanel() {
  const P = panelFns; if (!P) return;
  $('tabs').innerHTML = ''; $('menuh').textContent = P.title; $('menu').classList.add('panel1');
  $('menures').innerHTML = RES.filter(k => k === 'coins' || G.res[k] > 0).map(k => `<span title="${RNAME[k]}">${img(IC[k], RNAME[k])}${fmtN(G.res[k])}</span>`).join('');
  $('menubody').innerHTML = `<div class="recipes">${P.html()}</div>`; P.bind($('menubody')); hudUpdate();
}
$('menuclose').addEventListener('click', () => { panelFns = null; });
// ---- hut upgrades ----
const HUTUP = [null, null, { wood: 30, stone: 20, coins: 40 }, { stone: 40, scrap: 15, coins: 120 }];
const hutBeds = () => G.x ? ((G.x.hut || 1) - 1) * 2 : 0;
function hutUpHTML() {
  const h = G.x.hut || 1, row = (n, d, c, lv) => `<div class="rec"><div class="pic"><img src="${url(S.hut)}" alt=""></div><div><b>${n}</b><small>${d}</small>${costHTML(c)}</div><button class="btn" data-hut="${lv}" ${has(c) ? '' : 'disabled'}>Build</button></div>`;
  if (h === 1) return row('Hut level 2: chimney and bunks', '+2 beds without tents. You heal an extra heart every morning', HUTUP[2], 2);
  if (h === 2) return row('Hut level 3: stone hall', '+2 more beds, members get 6 health, guards hit harder, camp fence +40 strength', HUTUP[3], 3);
  return '<p><b>Your hut is fully upgraded.</b></p>';
}
function bindMenuX(B) {
  B.querySelectorAll('[data-hut]').forEach(b => b.onclick = () => { const lv = +b.dataset.hut, c = HUTUP[lv]; if (!has(c)) return; pay(c); G.x.hut = lv; fenceApply(false);
    if (lv === 3) for (const w of campWalls()) { w.max += 3; w.hp += 3; } jingle(); toast(`Hut upgraded to level ${lv}!`); renderMenu(); autosave(); });
  B.querySelectorAll('[data-log]').forEach(b => b.onclick = () => openLog());
  B.querySelectorAll('[data-help]').forEach(b => b.onclick = () => openHelp());
  B.querySelectorAll('[data-goal]').forEach(b => b.onclick = () => { closeMenu(); });
  B.querySelectorAll('[data-dogname]').forEach(b => b.onclick = () => renameDog());
}
function goalsHTML() {
  const s = STEPS[G.x.q], n = litCount();
  const bc = ISLES.slice(1).map((is, k) => { const i = k + 1, on = G.x.beacons[i]; return `<div class="rec"><div class="pic"><img src="${on ? url(S.x_pyre) : url(S.x_beacon)}" alt=""></div><div><b>${esc(is.name)}${on ? ' · lit' : ''}</b><small>${on ? esc(PERK[is.kind]) : `${esc(TRIAL[is.kind][0])}: ${esc(TRIAL[is.kind][1])} Needs ${esc(costTxt(BEACON_COST[is.kind]))}.`}</small></div></div>`; }).join('');
  return `<p><b>Goal:</b> ${esc(s.t)}${s.p ? ` (${s.p()})` : ''}</p><p class="fine">${GUIDE[G.x.q] ? fillKeys(GUIDE[G.x.q]) : esc(s.h)}</p>${whyHTML()}<div class="row"><button class="btn small" data-help>More help with this goal</button><button class="btn small" data-log>Captain's log</button></div><p><b>Beacons ${n} / 6</b>. Light all six, then build and light the signal fire by the dock to call a rescue ship.</p>${bc}
    ${seasonHTML()}<p><b>Story</b></p>${STEPS.map((q, k) => `<p class="fine">${k < G.x.q ? '✔' : k === G.x.q ? '▶' : '·'} ${esc(q.t)}</p>`).join('')}${achHTML()}`;
}
// ---- stash ----
const STASH_COST = [null, { wood: 20, scrap: 4 }, { wood: 30, scrap: 10, coins: 50 }];
function openStash() {
  const x = G.x; const size = x.stash > 1 ? 40 : 20; while (x.box.length < size) x.box.push(null);
  const slot = (q, i, w) => `<button class="slot" data-${w}="${i}" aria-label="${q ? esc(iname(q.id)) + ' ' + q.n : 'empty'}">${q ? `<img src="${itemIcon(q.id)}" alt=""><span>${q.n > 1 ? q.n : ''}</span>` : ''}</button>`;
  openPanel('Camp stash', () => `<p>Tap an item to move the whole stack. Things in the stash are safe when you fall.</p><p><b>Bag</b></p><div class="inv">${G.inv.map((q, i) => slot(q, i, 'bi')).join('')}</div>
    <p><b>Stash</b> (${x.box.filter(Boolean).length}/${size})</p><div class="inv">${x.box.map((q, i) => slot(q, i, 'si')).join('')}</div>
    <div class="row"><button class="btn" data-dep="1">Store all resources</button>${x.stash < 2 ? `<button class="btn" data-sup="1" ${has(STASH_COST[2]) ? '' : 'disabled'}>Bigger stash: ${esc(costTxt(STASH_COST[2]))}</button>` : ''}</div>`, B => {
    const toBox = i => { const q = G.inv[i]; if (!q) return; let n = q.n; for (const b of x.box) if (b && b.id === q.id && b.n < STACK(q.id)) { const a = Math.min(n, STACK(q.id) - b.n); b.n += a; n -= a; }
      for (let k = 0; k < x.box.length && n > 0; k++) if (!x.box[k]) { const a = Math.min(n, STACK(q.id)); x.box[k] = { id: q.id, n: a }; n -= a; } if (n === q.n) toast('The stash is full'); q.n = n; if (!n) G.inv[i] = null; };
    B.querySelectorAll('[data-bi]').forEach(b => b.onclick = () => { toBox(+b.dataset.bi); sfx(400, .05, 'square', .03); refreshPanel(); });
    B.querySelectorAll('[data-si]').forEach(b => b.onclick = () => { const i = +b.dataset.si, q = x.box[i]; if (!q) return; const left = invAdd(q.id, q.n); if (left === q.n) toast('Your bag is full'); q.n = left; if (!left) x.box[i] = null; sfx(400, .05, 'square', .03); refreshPanel(); });
    B.querySelectorAll('[data-dep]').forEach(b => b.onclick = () => { for (let i = 0; i < INV; i++) { const q = G.inv[i]; if (q && (RES.includes(q.id) || XRES[q.id])) toBox(i); } refreshPanel(); });
    B.querySelectorAll('[data-sup]').forEach(b => b.onclick = () => { if (!has(STASH_COST[2])) return; pay(STASH_COST[2]); x.stash = 2; jingle(); openStash(); });
  });
}
// ---- workshop: weapon upgrades ----
const WORK_COST = { wood: 25, stone: 15, scrap: 8 };
const WUP = [null, { coins: 30, scrap: 5 }, { coins: 70, scrap: 10, obsidian: 4 }, { coins: 150, scrap: 20, obsidian: 6, ice: 6 }];
const wBonus = W => (G.x && G.x.wlv[W.id] || 0) + (G.x && lit('iron') ? 1 : 0) + perkN('might');
const wSpeed = W => ((G.x && G.x.wlv[W.id] >= 3) ? .85 : 1) * (1 - perkN('haste') * .08);
function openWorkshop() {
  openPanel('Workshop', () => {
    const own = WEAPONS.filter(w => w.base || (!w.stackable && invCount(w.id) > 0) || (w.stackable && invCount(w.id) > 0));
    return `<p>Upgrade your weapons: each level adds +1 damage, and level 3 also makes them 15% faster. Level 2 and 3 need volcanic obsidian and Frostfang ice. Level 4 needs moonstones, from cave crystals and the temple under the Mangrove.</p>` + own.map(w => { const lv = G.x.wlv[w.id] || 0, c = WUP[lv + 1];
      return `<div class="rec"><div class="pic"><img src="${PIU['w_' + w.id]}" alt=""></div><div><b>${esc(w.n)} ${'★'.repeat(lv)}${'☆'.repeat(Math.max(0, 4 - lv))}</b><small>Damage ${w.dmg + lv}${lv >= 3 ? ', faster' : ''}</small>${c ? costHTML(c) : ''}</div>${c ? `<button class="btn" data-up="${w.id}" ${has(c) ? '' : 'disabled'}>Upgrade</button>` : '<button class="btn" disabled>Maxed</button>'}</div>`; }).join('');
  }, B => B.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const id = b.dataset.up, lv = G.x.wlv[id] || 0, c = WUP[lv + 1]; if (!c || !has(c)) return; pay(c); G.x.wlv[id] = lv + 1; sfx(900, .1, 'square', .05); setTimeout(() => sfx(1200, .15, 'square', .05), 90); burst(WORK.x, WORK.y - 8, '#ffd24a', 10, 30); toast(`${WBY[id].n} is now level ${lv + 1}!`); refreshPanel(); }));
}
// ---- trader rare goods ----
function traderRare(npc, opts) {
  if (npc.rareSold || (npc.id && G.x.rare.includes(npc.id))) return;
  const R = seeded((npc.x | 0) * 31 + (npc.y | 0)), RW = WEAPONS.filter(w => w.rare && !invCount(w.id)), B = freeBps();
  const pool = [['whetstone', 55], ['heartfruit', 75], ['gapple', 35], ['mapfrag', 18]]; if (B.length) pool.push(['bp_' + B[0].id, 90]); if (RW.length) pool.push([RW[R() * RW.length | 0].id, 180]);
  const [k, c] = pool[R() * pool.length | 0];
  opts.push([`Rare: ${iname(k)} for ${c} coins`, G.coins >= c, () => { G.coins -= c; give(k, 1); if (WBY[k]?.ammo) give(WBY[k].ammo, 12); npc.rareSold = 1; if (npc.id) G.x.rare.push(npc.id); jingle(); talk(npc); toast(`Bought ${iname(k)}!`); }]);
}
// ---- casino limits ----
const casMax = () => 10 + G.day * 8, casRounds = () => 12 + G.day * 2;
function casinoLimits() {
  const x = G.x; if (x.casDay !== G.day) { x.casDay = G.day; x.casN = 0; }
  return {
    check: (id, n, extra) => { if (!extra && x.casN >= casRounds()) return 'The dealer is tired. Come back tomorrow (island time).'; if (!extra && n > casMax()) return `The table limit today is ${casMax()}. It goes up every day.`; return null; },
    round: (id, n, extra) => { if (!extra) x.casN++; },
    info: () => `Table limit ${casMax()} per bet · ${Math.max(0, casRounds() - x.casN)} rounds left today`,
  };
}

// ---- x_e_glue.js ----
// ================= glue: state, update, drawing, HUD, settings =================
function xNewGame(carry) {
  G.x = { wallv: 2, night: 'normal', beacons: {}, visited: {}, q: 0, jobs: [], offers: [], kt: {}, stepV: STEPV, food: 80, hut: 1, stash: 0, box: [], work: 0, wlv: {}, rare: [], scouted: [], tele: [], acid: [], nums: [], bossSpawned: 0, nightsOk: 0 };
  G.hs = 0; G.p.slow = 0;
  if (VISIT) G.visit = VISIT;
  if (COOP.joining) G.coop = { guest: 1 };
  tipQ.length = 0; tipNow = null;
  G.crates.forEach((c, i) => c.id = 'c' + i); G.gold.forEach((g, i) => g.id = 'g' + i); G.spots.forEach((s, i) => s.id = 's' + i); G.cchests.forEach((c, i) => c.id = 'k' + i);
  G.npcs.forEach((n, i) => { if (n.isl) n.id = 'n' + i; });
  dogInit(); ranchInit();
  G.x.ids0 = { crates: G.crates.map(c => c.id), gold: G.gold.map(g => g.id), spots: G.spots.map(s => s.id), cchests: G.cchests.map(c => c.id), npcs: G.npcs.filter(n => n.id).map(n => n.id) };
}
let VISIT = null, goalT = 0;
function xUpdate(dt) {
  const p = G.p, x = G.x;
  p.slow = Math.max(0, (p.slow || 0) - dt); x.hurtT = Math.max(0, (x.hurtT || 0) - dt);
  for (const n of x.nums) { n.t += dt; n.y -= dt * 14; } x.nums = x.nums.filter(n => n.t < .9);
  applySeason(); if (G.dayLen !== SE().day && G.phase === 'day' && G.t < SE().day - 1) G.dayLen = SE().day; seasonHud();
  updateWeather(dt); updateHunger(dt); updateDefence(dt); updateTips(dt); updateAch(dt); updateDog(dt); updateRanch(dt); updateGroans(dt); updateBackup(dt); coopFrame(dt); updateAcid(dt); updateTele(dt); updateTrial(dt); updateNight(dt); updateShip(dt);
  // lava
  p.lava = false;
  if (LAVA.length && p.layer === 0 && !p.boat && G.isle > 0 && ISLES[G.isle].kind === 'iron' && lavaAt(p.x, p.y) >= 0) { p.lava = true; if (p.inv <= 0) { toast('Lava! Get out!'); hurtPlayer(1, null); } }
  if (lit('jungle') && G.phase === 'day') for (const c of G.cells) if (c.st > 0 && c.st < 3) c.g += dt * .5;
  if ((goalT -= dt) <= 0) { goalT = .5; if (!G.visit && !coopGuest()) checkGoal(); }
  if (x.bannerT > 0 && (x.bannerT -= dt) <= 0) $('banner').classList.remove('on');
}
function xSunrise(msgs) {
  const x = G.x;
  if (lit('palm')) G.res.food += 2;
  if (lit('reef')) G.res.coins += 8;
  if ((x.hut || 1) >= 2 && G.p.hp < G.p.max) G.p.hp++;
  if (lit('palm') || lit('reef')) msgs.push('the beacons bring gifts');
  if (x.offerDay !== G.day) { x.offerDay = G.day; x.offers = makeOffers(); }
  wxSunrise(); seasonSunrise(msgs); ranchSunrise(msgs); setTimeout(() => backupNow('morning'), 50);
}
function xIsle(i) {
  G.x.visited[i] = 1;
  for (const j of G.x.jobs) if (j.t === 'scout' && j.i === i && !G.x.scouted.includes(j.id)) { G.x.scouted.push(j.id); toast(`Scouted ${ISLES[i].name}! Report to the job board`); }
}
function xKill(z) {
  const x = G.x; x.kt[z.type] = (x.kt[z.type] || 0) + 1; choirKill(z); crewKill(z);
  if (z.type === 'magma') { tele(z.x, z.y - 2, 16, .35, 'lava', 1, z); }
  if (z.type === 'mother' || z.type === 'warden') { x.bossKills = (x.bossKills || 0) + 1; if (x.boss === z) x.boss = null; for (let k = 0; k < 5; k++) burst(z.x, z.y - 14, ['#fff3c4', '#ffd24a', '#ffffff', '#cfe8ff', '#ff9a2e'][k], 18, 65); G.shake = .5; G.hs = .3; setTimeout(jingle, 300); return z.type === 'mother' ? motherDown() : wardenDown(); }
  if (z.boss) {
    x.bossKills = (x.bossKills || 0) + 1; if (x.boss === z) x.boss = null;
    for (let k = 0; k < 5; k++) burst(z.x, z.y - 12, ['#ffd24a', '#ff9a2e', '#ffffff', '#9cc47f', '#e5484d'][k], 16, 60);
    G.shake = .5; G.hs = .25; sfx(60, .8, 'sawtooth', .08, -20); setTimeout(jingle, 300);
    if (z.type === 'captain' && x.trial && x.trial.kind === 'reef') { trialWin(); return; }
    banner(`${BOSSN[z.type]} is defeated!`, `+${z.coin} coins and a treasure.`); setTimeout(() => G && running && rollLoot('gold'), 1800);
  }
}
function xHit(z, dmg) {
  const p = G.p;
  if (p.atk > .12 && z.layer === p.layer && Math.hypot(z.x - p.x, z.y - p.y) < 40) { G.hs = Math.max(G.hs, z.boss ? .07 : .045); if (dmg >= 3) G.shake = Math.max(G.shake, .1); }
  dmgNum(z.x, z.y - (z.boss ? 30 : 16), dmg, z.boss ? '#ffd24a' : dmg >= 4 ? '#ff9a2e' : '#ffffff');
  return dmg;
}
function dmgNum(x, y, v, col, pre) { if (!SET.nums || !G.x) return; G.x.nums.push({ x: x + (rand() - .5) * 6, y, v, col, t: 0, pre }); }
function xUse(k) {
  if (FOODS[k] && k !== 'food') return eatThing(k);
  if (XRES[k]) { toast(`${iname(k)}: ${XRES[k][1]}`); return true; }
  return false;
}
function xContext() {
  const hc = hutContext(); if (hc) return hc;
  const p = G.p; if (p.layer !== 0 || p.boat) return null;
  for (let i = 1; i < ISLES.length; i++) { const s = ISLES[i], B = s.bc; if (!B || Math.abs(p.x - B.x) > 60 || Math.abs(p.y - B.y) > 60) continue;
    const tr = G.x.trial;
    if (tr && tr.i === i && tr.kind === 'jungle') { const k = s.pillars.findIndex(q => Math.hypot(q.x - p.x, q.y + 2 - p.y) < 12); if (k >= 0) return { t: tr.show ? 'Watch the stones…' : 'Touch the glyph stone', fn: () => touchPillar(k) }; }
    if (Math.hypot(p.x - B.x, p.y - B.y - 3) < 16) {
      if (G.x.beacons[i]) return { t: `${s.name} beacon: lit`, fn: () => toast(PERK[s.kind]) };
      if (tr) return { t: tr.i === i ? `${TRIAL[s.kind][0]}!` : 'Finish your other trial first', fn: attack };
      const c = BEACON_COST[s.kind]; return { t: `${has(c) ? 'Light the beacon' : 'Beacon needs'}: ${costTxt(c)}`, fn: () => startTrial(i) }; }
  }
  const dg = dogContext(); if (dg) return dg;
  const rc = ranchContext(); if (rc) return rc;
  const dc = defContext(); if (dc) return dc;
  const ck = cookContext(); if (ck) return ck;
  if (Math.abs(p.x - FIRE.x) < 200 && Math.abs(p.y - FIRE.y) < 200) {
    if (Math.hypot(p.x - BOARD.x, p.y - BOARD.y - 3) < 13) return { t: 'Job board', fn: openJobs };
    if (Math.hypot(p.x - STASH.x, p.y - STASH.y - 3) < 13) return G.x.stash ? { t: 'Open camp stash', fn: openStash } : { t: `Build a stash (${costTxt(STASH_COST[1])})`, fn: () => { if (!has(STASH_COST[1])) return toast(`A stash needs ${costTxt(STASH_COST[1])}`); pay(STASH_COST[1]); G.x.stash = 1; burst(STASH.x, STASH.y - 4, '#e8a865', 12); jingle(); toast('Stash built: 20 safe slots'); } };
    if (Math.hypot(p.x - WORK.x, p.y - WORK.y - 3) < 17) return G.x.work ? { t: 'Workshop: upgrade weapons', fn: openWorkshop } : { t: `Build a workshop (${costTxt(WORK_COST)})`, fn: () => { if (!has(WORK_COST)) return toast(`A workshop needs ${costTxt(WORK_COST)}`); pay(WORK_COST); G.x.work = 1; burst(WORK.x, WORK.y - 8, '#e8a865', 16, 35); jingle(); toast('Workshop built: upgrade your weapons here'); } };
  }
  if (Math.hypot(p.x - PYRE.x, p.y - PYRE.y - 3) < 16 && (litCount() > 0 || G.x.signal)) return signalContext();
  return null;
}
function visitContext() { return { t: `Visiting ${G.visit}'s camp · Esc to leave`, fn: () => {} }; }
function banner(t, d) { const b = $('banner'); b.querySelector('b').textContent = t; b.querySelector('span').textContent = d || ''; b.classList.add('on'); if (G && G.x) G.x.bannerT = 5.5; }

// ---- drawing ----
function drawZombies(L, layer) {
  for (const z of G.zs) { z._e = null; if (z.layer !== layer || !vis(z.x, z.y, z.boss ? 60 : 40)) continue;
    if (z.under > 0) { L.push([z.y, () => { ctx.fillStyle = '#8a4e2b'; ctx.fillRect(Math.round(z.x) - 4, Math.round(z.y) - 1, 8, 2); ctx.fillStyle = '#6b3a22'; ctx.fillRect(Math.round(z.x) - 2, Math.round(z.y) - 2 - Math.floor(time * 8) % 2, 4, 1); }]); continue; }
    if (z.type === 'creeper' && !z.awake) { L.push([z.y, () => at('bush', z.x - 6, z.y - 8)]); continue; }
    L.push([z.y, () => {
      const water = layer === 0 && tAt(z.x, z.y) <= 1 && !z.boss && !iced(), hy = Math.round(z.hy || 0);
      if (z.type === 'ghost') ctx.globalAlpha = .45 + Math.sin(time * 5 + z.wob) * .15;
      if (z.boss) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(z.x, z.y, 14, 4, 0, 0, 6.29); ctx.fill(); }
      if (hy) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(Math.round(z.x) - 4, Math.round(z.y) - 1, 8, 2); }
      const sq = z.flash > 0 && !water; if (sq) { ctx.save(); ctx.translate(z.x, z.y); ctx.scale(1.2, .8); ctx.translate(-z.x, -z.y); }
      const r = z.type === 'mother' || z.type === 'warden' ? drawLampBoss(z) : z.type === 'stalker' ? drawStalker(z) : castScaled(z, hy, water) || feet8(z.type, z.x, z.y - hy, heading(z), z.flash > 0, water && z.type !== 'stalker' ? 7 : 0);
      if (sq) ctx.restore(); zExtras(z);
      ctx.globalAlpha = 1;
      if (water) { px(z.x - 6, z.y, '#eef9fb'); px(z.x + 5, z.y, '#eef9fb'); }
      if (z.type === 'magma' && rand() < .15) G.parts.push({ x: z.x + (rand() - .5) * 8, y: z.y - 8, vx: 0, vy: -12, life: .4, col: '#ff9a2e', layer });
      if (z.type === 'frost' && rand() < .06) G.parts.push({ x: z.x + (rand() - .5) * 8, y: z.y - 10, vx: 0, vy: 6, life: .5, col: '#ffffff', layer });
      if (!z.boss && z.max > 2 && z.hp < z.max) { ctx.fillStyle = '#2b2a33'; ctx.fillRect(Math.round(z.x) - 5, Math.round(z.y) - 18 - hy, 10, 3); ctx.fillStyle = '#e5484d'; ctx.fillRect(Math.round(z.x) - 4, Math.round(z.y) - 17 - hy, Math.max(1, Math.round(8 * z.hp / z.max)), 1); }
      z._e = { r, water };
    }]); }
}
function xDrawTop(layer) {
  const x = G.x, p = G.p, bob = Math.floor(time * 2) % 2;
  if (layer === 0) {
    for (const o of x.tele) { const k = Math.min(1, o.t / o.dur); if (o.kind === 'slam' || o.kind === 'lava' && o.dur < .5) continue;
      ctx.strokeStyle = o.kind === 'lava' ? (Math.floor(time * 10) % 2 ? '#ff9a2e' : '#e5484d') : '#e5484d'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r, o.r * .75, 0, 0, 6.29); ctx.stroke();
      ctx.fillStyle = o.kind === 'lava' ? 'rgba(255,106,46,.35)' : 'rgba(229,72,77,.3)'; ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r * k, o.r * .75 * k, 0, 0, 6.29); ctx.fill();
      if (o.kind === 'lava') { const h = (1 - k) * 90; ctx.fillStyle = '#2b2a33'; ctx.fillRect(Math.round(o.x) - 2, Math.round(o.y - h) - 2, 5, 5); ctx.fillStyle = '#ff9a2e'; ctx.fillRect(Math.round(o.x) - 1, Math.round(o.y - h) - 1, 3, 3); } }
    for (const a of x.acid) { const k = Math.min(1, a.t / a.dur), xx = a.x0 + (a.x1 - a.x0) * k, yy = a.y0 + (a.y1 - a.y0) * k - Math.sin(k * Math.PI) * 24;
      if (a.t < 0) continue; if (!drawGlob(a, xx, yy, k)) { ctx.fillStyle = '#2b2a33'; ctx.fillRect(Math.round(xx) - 2, Math.round(yy) - 2, 4, 4); ctx.fillStyle = '#bfe05a'; ctx.fillRect(Math.round(xx) - 1, Math.round(yy) - 1, 2, 2); } px(a.x1, a.y1, 'rgba(191,224,90,.6)'); }
    for (const b of G.bags) if (b.grave && b.layer === 0 && vis(b.x, b.y)) at('b_skull', b.x - 5, b.y - 21 - bob);
    for (let i = 1; i < ISLES.length; i++) { const B = ISLES[i].bc; if (B && !x.beacons[i] && vis(B.x, B.y) && Math.hypot(p.x - B.x, p.y - B.y) < 90) at('b_ex', B.x - 5, B.y - (ISLES[i].lh ? 72 : 36) - bob); }
    if (vis(BOARD.x, BOARD.y) && x.jobs.some(j => jobProg(j) >= jobGoal(j))) at('b_coin', BOARD.x - 5, BOARD.y - 26 - bob); else if (vis(BOARD.x, BOARD.y) && x.offerDay !== G.day && G.phase === 'day') at('b_ex', BOARD.x - 5, BOARD.y - 26 - bob);
    const tr = x.trial; if (tr && tr.hp != null && tr.kind !== 'jungle' && tr.kind !== 'reef') { const B = ISLES[tr.i].bc, w = 24; ctx.fillStyle = '#2b2a33'; ctx.fillRect(B.x - w / 2 - 1, B.y - 41, w + 2, 4); ctx.fillStyle = '#ffd24a'; ctx.fillRect(B.x - w / 2, B.y - 40, Math.max(0, Math.round(w * tr.hp / tr.max)), 2); }
  }
  if (layer === 0) drawGuides();
  for (const n of x.nums) { if (n.t > .6 && Math.floor(n.t * 20) % 2) continue; drawNum(n.v, n.x, n.y, n.col); if (n.pre === '+') { ctx.fillStyle = n.col; const w = String(n.v).length * 4; ctx.fillRect(Math.round(n.x - w / 2) - 4, Math.round(n.y) + 2, 3, 1); ctx.fillRect(Math.round(n.x - w / 2) - 3, Math.round(n.y) + 1, 1, 3); } }
}
function xLights(lights, fl) {
  wxLights(lights); defLights(lights, fl); dogLights(lights);
  const x = G.x, p = G.p;
  if (lit('light') && lights[3]) lights[3][2] *= 1.4;
  for (let i = 1; i < ISLES.length; i++) { const B = ISLES[i].bc; if (B && x.beacons[i] && !ISLES[i].lh) lights.push([B.x, B.y - 16, 64 + fl, 'fire']); if (ISLES[i].lh && x.beacons[i]) lights.push([B.x, B.y - 44, 90 + fl, 'warm']); }
  markLights(lights, fl);
  for (const l of LAVA) if (Math.abs(l.x - p.x) < 300 && Math.abs(l.y - p.y) < 300) lights.push([l.x, l.y, l.r * 2.2 + fl, 'fire']);
  if (x.work) lights.push([WORK.x - 8, WORK.y - 8, 20 + fl, 'fire']);
  if ((x.hut || 1) >= 3) lights.push([O.x + 43, O.y + 101, 22 + fl, 'fire']);
  if (x.final || x.won) lights.push([PYRE.x, PYRE.y - 12, 110 + fl * 2, 'fire']);
  if (x.ship) { const q = shipPos(x.ship); lights.push([q.x, q.y - 20, 60, 'warm']); }
  for (const z of G.zs) if (z.layer === 0 && Math.abs(z.x - p.x) < 260 && Math.abs(z.y - p.y) < 220) { if (z.type === 'magma') lights.push([z.x, z.y - 6, 18, 'fire']); else if (z.type === 'ghost') lights.push([z.x, z.y - 6, 14, 'ghost']); }
  if (G.isle > 0 && ISLES[G.isle].kind === 'light') nodeGrid.query(p.x - 220, p.y - 180, p.x + 220, p.y + 180, n => { if (n.k === 'lily' && n.hp > 0) lights.push([n.x, n.y - 3, 12, 'ghost']); });
  for (const a of x.acid) if (a.t >= 0) lights.push([a.x1, a.y1, 8, 'acid']);
  if (x.night === 'fog') for (const L of lights) L[2] *= .68;
}
const nightAlpha = () => Math.max(.25, Math.min(.92, (({ fog: .86, blood: .8, final: .8 })[G.x.night] || .76) + .07 * wxNow().oc - .55 * wxFlashI()));
const darkRGB = () => G.x.night === 'blood' ? '30,3,12' : G.x.night === 'fog' ? '22,26,44' : '8,12,44';
const flake = (k, sp, vx) => { const h1 = hash(k, 3), h2 = hash(k, 9); return [((h1 * VW + time * vx * (1 + h2)) % VW + VW) % VW, ((h2 * VH + time * sp * (.6 + h1)) % VH + VH) % VH]; };
function xAtmos() {
  const x = G.x, p = G.p, kind = G.isle > 0 && p.layer === 0 ? ISLES[G.isle].kind : '', night = G.phase !== 'day';
  if (p.layer === 1) return;
  const bl = x.trial && x.trial.kind === 'frost';
  if (kind === 'frost' || bl) { ctx.fillStyle = '#ffffff'; for (let k = 0; k < (bl ? 160 : 50); k++) { const [a, b] = flake(k, bl ? 70 : 18, bl ? -90 : -8); ctx.fillRect(Math.round(a), Math.round(b), 1, 1); } if (bl) { ctx.fillStyle = 'rgba(230,240,255,.28)'; ctx.fillRect(0, 0, VW, VH); } }
  if (kind === 'iron') { for (let k = 0; k < 30; k++) { const [a, b] = flake(k + 500, -14, 4); px(a, b, k % 3 ? 'rgba(120,110,120,.7)' : '#ff9a2e'); } ctx.fillStyle = 'rgba(90,40,30,.08)'; ctx.fillRect(0, 0, VW, VH); }
  if (kind === 'jungle' && night) for (let k = 0; k < 18; k++) { const [a, b] = flake(k + 900, 3, 5); if (Math.sin(time * 3 + k) > .2) px(a + Math.sin(time + k) * 6, b, '#e7ff8a'); }
  if (kind === 'light' || x.night === 'fog') { const a = (kind === 'light' ? .12 : 0) + (x.night === 'fog' ? .22 : 0) + (night && kind === 'light' ? .08 : 0); ctx.save(); ctx.globalAlpha = a;
    for (let k = 0; k < 4; k++) { const y = ((k * 97 + time * 4) % (VH + 60)) - 30, w = VW * 1.4, xx = -((time * (6 + k * 2) + k * 140) % (w * .5)); const g = ctx.createLinearGradient(0, y - 24, 0, y + 24); g.addColorStop(0, 'rgba(220,226,240,0)'); g.addColorStop(.5, 'rgba(220,226,240,1)'); g.addColorStop(1, 'rgba(220,226,240,0)'); ctx.fillStyle = g; ctx.fillRect(xx, y - 24, w, 48); }
    ctx.restore(); }
  if (x.night === 'blood' && G.dark > 0) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(255,110,110,${.55 * G.dark})`; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
}
function hurtFlash() { postFx(); wxFlash(); const t = G.x && G.x.hurtT; if (!t) return; ctx.save(); ctx.globalAlpha = Math.min(1, t * 2.2) * .45; ctx.drawImage(redVig(), 0, 0); ctx.restore(); }
let rv = null; function redVig() { if (!rv || rv.width !== VW || rv.height !== VH) { rv = mk(VW, VH, g => { const m = Math.max(VW, VH), gr = g.createRadialGradient(VW / 2, VH / 2, m * .25, VW / 2, VH / 2, m * .7); gr.addColorStop(0, 'rgba(229,72,77,0)'); gr.addColorStop(1, 'rgba(229,72,77,1)'); g.fillStyle = gr; g.fillRect(0, 0, VW, VH); }); } return rv; }
function xMini(g) {
  const x = G.x; dogMini(g); miniPins(g); coopMini(g); choirMini(g); postsMini(g); storyMini(g); if (TEMP && x.templeOpen && x.templeDone !== 2) { g.fillStyle = '#1a1224'; g.fillRect((TEMP.x / MMS | 0) - 2, (TEMP.y / MMS | 0) - 2, 5, 5); g.fillStyle = '#cfe8ff'; g.fillRect((TEMP.x / MMS | 0) - 1, (TEMP.y / MMS | 0) - 1, 3, 3); }
  for (let i = 1; i < ISLES.length; i++) { const B = ISLES[i].bc; if (!B) continue; g.fillStyle = '#2b2a33'; g.fillRect((B.x / MMS | 0) - 2, (B.y / MMS | 0) - 2, 5, 5); g.fillStyle = x.beacons[i] ? (Math.floor(time * 3) % 2 ? '#ffd24a' : '#ff9a2e') : '#b0adbb'; g.fillRect((B.x / MMS | 0) - 1, (B.y / MMS | 0) - 1, 3, 3); }
  if (litCount() > 0) { g.fillStyle = x.signal ? '#ff9a2e' : '#8d8a99'; g.fillRect((PYRE.x / MMS | 0) - 1, (PYRE.y / MMS | 0) - 1, 2, 2); }
  if (x.grave) { g.fillStyle = '#ffffff'; g.fillRect((x.grave.x / MMS | 0) - 1, (x.grave.y / MMS | 0), 3, 1); g.fillRect((x.grave.x / MMS | 0), (x.grave.y / MMS | 0) - 1, 1, 3); }
  if (x.boss && x.boss.layer === 0) { g.fillStyle = Math.floor(time * 4) % 2 ? '#e5484d' : '#ffffff'; g.fillRect((x.boss.x / MMS | 0) - 1, (x.boss.y / MMS | 0) - 1, 3, 3); }
}
// ---- HUD ----
{
  const tl = $('tl'); el('button', { class: 'panel', id: 'goal', 'aria-label': 'Current goal' }, tl);
  $('goal').onclick = () => { if (running && !paused && !G.visit) openMenu('goals'); };
  el('div', { class: 'panel', id: 'bossbar', hidden: '', html: '<b></b><span class="bar"><i></i></span>' }, $('frame').querySelector('.hud'));
  el('div', { class: 'panel', id: 'banner', html: '<b></b><span></span>' }, $('frame').querySelector('.hud'));
  el('div', { class: 'panel', id: 'visitbar', hidden: '', html: '<span></span><button class="btn small" id="visitleave">Leave (Esc)</button>' }, $('frame').querySelector('.hud'));
}
function xHud() {
  const x = G.x, g = $('goal');
  if (G.visit) { g.hidden = true; } else { const s = STEPS[x.q] || STEPS[STEPS.length - 1], tr = x.trial; let t;
    if (tr) t = tr.dur ? `${TRIAL[tr.kind][0]}: ${Math.max(0, Math.ceil(tr.dur - tr.t))}s` : tr.kind === 'jungle' ? `${TRIAL[tr.kind][0]}: round ${tr.round}/3` : TRIAL[tr.kind][0];
    else t = `★ ${s.t}${s.p ? ' ' + s.p() : ''}`;
    const jd = x.jobs.filter(j => jobProg(j) >= jobGoal(j)).length; if (!tr && jd) t += ` · ${jd} job${jd > 1 ? 's' : ''} to claim`;
    g.hidden = false; if (g.textContent !== t) g.textContent = t; g.classList.toggle('trial', !!tr); }
  const b = x.boss, bb = $('bossbar');
  if (b && b.hp > 0) { bb.hidden = false; bb.querySelector('b').textContent = BOSSN[b.type]; bb.querySelector('i').style.width = Math.max(0, 100 * b.hp / b.max) + '%'; } else bb.hidden = true;
  const night = G.phase !== 'day';
  if (night && x.night !== 'normal' && G.p.layer === 0) $('ptext').textContent = ({ fog: 'FOG ', blood: 'BLOOD MOON ', siege: 'SIEGE ', final: 'LAST NIGHT ' })[x.night] + G.day;
  wxHud(night); bellyHud(); coachHud();
  $('phase').classList.toggle('blood', night && x.night === 'blood');
  $('crewn').textContent = `${G.members.length}/${beds()}`;
}
// ---- settings ----
{
  const ov = el('div', { class: 'over', id: 'settings', hidden: '' }, $('frame'));
  ov.innerHTML = `<div class="card"><h2>Settings</h2>
  <label class="field">Music volume <input type="range" id="s_music" min="0" max="1" step="0.05"></label>
  <label class="field">Sound effects <input type="range" id="s_sfx" min="0" max="1" step="0.05"></label>
  <label class="chk"><input type="checkbox" id="s_shake"> Screen shake</label>
  <label class="chk"><input type="checkbox" id="s_nums"> Damage numbers</label>
  <label class="chk"><input type="checkbox" id="s_shadows"> Lighting effects (shadows, reflections, glow)</label>
  <label class="chk"><input type="checkbox" id="s_flash"> Lightning flashes</label>
  <p class="fine" id="s_q"></p>
  <div class="field">Touch buttons<div class="ltabs" role="group" aria-label="Touch button size"><button type="button" class="btn small" data-ts="s">Small</button><button type="button" class="btn small" data-ts="m">Medium</button><button type="button" class="btn small" data-ts="l">Large</button></div></div>
  <label class="chk"><input type="checkbox" id="s_lefty"> Left-handed touch layout (action button on the left)</label>
  <p class="fine">Settings are kept on this device.</p>
  <div class="row"><button class="btn" id="s_done">Done</button></div></div>`;
  const sync = () => { $('s_music').value = SET.music; $('s_sfx').value = SET.sfx; $('s_shake').checked = SET.shake; $('s_nums').checked = SET.nums; $('s_shadows').checked = SET.shadows; $('s_flash').checked = SET.flash; $('s_q').textContent = `Effects quality: ${QNAME[QUAL.tier]}` + (QUAL.tier && (SET.qual ?? 'auto') === 'auto' ? ' (lowered automatically to keep the game smooth)' : ''); $('s_lefty').checked = SET.lefty; ov.querySelectorAll('[data-ts]').forEach(b => { b.classList.toggle('on', b.dataset.ts === SET.touch); b.setAttribute('aria-pressed', b.dataset.ts === SET.touch); }); };
  $('s_music').oninput = e => { SET.music = +e.target.value; saveSet(); };
  $('s_sfx').oninput = e => { SET.sfx = +e.target.value; saveSet(); };
  $('s_sfx').onchange = () => sfx(660, .1, 'square', .05);
  $('s_shake').onchange = e => { SET.shake = e.target.checked; saveSet(); };
  $('s_nums').onchange = e => { SET.nums = e.target.checked; saveSet(); };
  $('s_shadows').onchange = e => { SET.shadows = e.target.checked; saveSet(); };
  $('s_flash').onchange = e => { SET.flash = e.target.checked; saveSet(); };
  $('s_lefty').onchange = e => { SET.lefty = e.target.checked; saveSet(); };
  ov.querySelectorAll('[data-ts]').forEach(b => b.onclick = () => { SET.touch = b.dataset.ts; saveSet(); sync(); });
  let back = null;
  window.openSettings = from => { back = from; sync(); ov.hidden = false; if (from) $(from).hidden = true; $('s_done').focus({ preventScroll: true }); ov.querySelector('.card').scrollTop = 0; };
  $('s_done').onclick = () => { ov.hidden = true; if (back) $(back).hidden = false; };
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); $('s_done').click(); } });
  const pr = $('paused').querySelector('.row'); el('button', { class: 'btn', id: 'psettings', text: 'Settings' }, pr).onclick = () => openSettings('paused');
  el('button', { class: 'btn', id: 'pboard', text: 'Leaderboard' }, pr).onclick = () => openBoard('paused');
  $('restart').textContent = 'Start over';
  const tr = $('title').querySelector('.row'); el('button', { class: 'btn', id: 'tsettings', text: 'Settings' }, tr).onclick = () => openSettings('title');
}
// ---- death and victory cards ----
{
  const row = $('dead').querySelector('.row'); const w = el('button', { class: 'btn', id: 'wake', text: 'Wake up at camp' }); row.insertBefore(w, row.firstChild);
  w.onclick = wakeUp; $('dead').querySelector('h2').textContent = 'You fell…'; $('again').textContent = 'Start over';
  $('again').onclick = () => { const b = $('again'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Erase your save? Tap again'; return; } delete b.dataset.sure; b.textContent = 'Start over'; start(); autosave(); };
  const ov = el('div', { class: 'over', id: 'win', hidden: '' }, $('frame'));
  ov.innerHTML = `<div class="card win"><h2>Rescued!</h2><p>The ship drops anchor by your dock. Your people climb aboard, singing. Last Light Harbor kept its light.</p><ul id="winstats" class="stats"></ul>
    <div class="row"><button class="btn" id="wincont">Keep playing</button><button class="btn" id="wintitle">Back to title</button></div><p class="fine">Keep playing to take on jobs, bosses and the leaderboard. Your camp stays as it is.</p></div>`;
  $('wincont').onclick = () => { ov.hidden = true; paused = false; G.x.ship = null; toast('The ship will wait in the harbor of your heart. Back to work!'); autosave(); };
  $('wintitle').onclick = () => { ov.hidden = true; G.x.ship = null; autosave(); running = false; paused = false; pendingSave = homeSave(); showTitle(pendingSave); };
}
XT.startTrial = startTrial; XT.trialWin = () => trialWin(); XT.spawnBoss = t => spawnBoss(t); XT.openJobs = () => openJobs(); XT.openStash = () => openStash(); XT.openWorkshop = () => openWorkshop();
XT.showVictory = () => showVictory(); XT.startRescue = () => startRescue(); XT.ISLES = ISLES; XT.LAVA = LAVA; XT.PYRE = () => PYRE; XT.BOARD = BOARD; XT.STASH = STASH; XT.WORK = WORK; XT.STEPS = STEPS;
XT.addZombie = (t, x, y, n) => addZombie(t, x, y, false, 0, !!n); XT.touchPillar = k => touchPillar(k); XT.hurtPlayer = d => hurtPlayer(d, null); XT.casino = () => casinoLimits(); XT.hurt = (z, d) => { hurtZombie(z, d, 1, 0, 1); G.zs = G.zs.filter(q => q.hp > 0); }; XT.wakeUp = () => wakeUp(); XT.xContext = () => xContext();

// ---- x_f_social.js ----
// ================= saving the world, leaderboard, visiting friends =================
const keepX = ['tags', 'woke', 'crewDay', 'toured', 'beacons', 'visited', 'q', 'jobs', 'offers', 'offerDay', 'kt', 'hut', 'stash', 'box', 'work', 'wlv', 'rare', 'scouted', 'casDay', 'casN', 'deaths', 'signal', 'final', 'won', 'bossKills', 'nightsOk', 'frostHeart', 'jobsDone', 'grave', 'wx', 'food', 'buffs', 'plantPref', 'harvests', 'waters', 'cooked', 'meals', 'stepV', 'tips', 'guideOff', 'pins', 'pinN', 'pinsMade', 'ach', 'caved', 'dog', 'feasts', 'cooped', 'loads', 'dogSpot', 'barks', 'seasons', 'years', 'pens', 'flock', 'animals', 'eggsGot', 'milkGot', 'tamed', 'lostAnimals', 'wildGen', 'choir', 'mined', 'posts', 'postSeen', 'fence', 'wallv', 'ppl', 'logs', 'raid', 'captive', 'fin', 'finPick', 'ending', 'templeOpen', 'templeDone', 'templeHint', 'adaTold', 'drill', 'once', 'dustDay'];
function xSave() {
  const x = G.x, o = {}; for (const k of keepX) if (x[k] !== undefined) o[k] = x[k];
  const now = { crates: new Set(G.crates.map(c => c.id)), gold: new Set(G.gold.map(c => c.id)), spots: new Set(G.spots.map(c => c.id)), cchests: new Set(G.cchests.map(c => c.id)), npcs: new Set(G.npcs.map(c => c.id)) };
  o.gone = []; for (const k in x.ids0) for (const id of x.ids0[k]) if (!now[k].has(id)) o.gone.push(id);
  o.nodes = G.nodes.filter(n => n.hp < n.max).map(n => [Math.round(n.x), Math.round(n.y), Math.max(0, n.hp)]); // chopped, broken and half-chopped
  o.holes = G.holes.map(h => [h.x, h.y]); o.treasures = G.treasures.map(t => [t.x, t.y]);
  o.bags = G.bags.filter(b => b.items.length).slice(-30).map(b => [b.x | 0, b.y | 0, b.layer, b.items.map(i => [i.id, i.n]), b.grave ? 1 : 0]);
  o.cells = G.cells.map(c => [c.st, Math.round(c.g), c.crop || 0, Math.round(c.wet || 0)]); o.camp = campWalls().map(w => w.hp);
  o.tam = G.builds.filter(b => b.kind === 'turret').map(b => b.ammo ?? 40);
  if (G.boat) o.boat = [G.boat.x | 0, G.boat.y | 0, G.boat.k]; o.t = Math.round(G.phase === 'day' ? G.t : 0);
  if (o.captive) o.captive = { m: o.captive.m, s: o.captive.s }; return o;
}
function xLoad(s, sv) {
  const x = G.x; for (const k of keepX) if (s[k] !== undefined) x[k] = s[k];
  x.beacons = x.beacons || {}; x.visited = x.visited || {}; x.kt = x.kt || {}; x.wlv = x.wlv || {}; x.rare = x.rare || []; x.jobs = x.jobs || []; x.offers = x.offers || []; x.box = x.box || []; x.scouted = x.scouted || [];
  if (x.q == null || x.q > STEPS.length - 1) x.q = Math.min(STEPS.length - 1, x.q || 0);
  if (sv && sv.v === 1 && !s.q) { x.q = 0; } // older saves: the story catches up on its own
  if (!s.stepV) { if (x.q >= 5) x.q = Math.min(STEPS.length - 1, x.q + 2); x.stepV = STEPV; }
  const gone = new Set(s.gone || []);
  G.crates = G.crates.filter(c => !gone.has(c.id)); G.gold = G.gold.filter(c => !gone.has(c.id)); G.spots = G.spots.filter(c => !gone.has(c.id)); G.cchests = G.cchests.filter(c => !gone.has(c.id)); G.npcs = G.npcs.filter(c => !gone.has(c.id));
  for (const [hx, hy] of s.holes || []) { const tx = Math.max(2, Math.min(CW - 3, Math.floor(hx / CS / CT))), ty = Math.max(2, Math.min(CH - 3, Math.floor(hy / CS / CT)));
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) CAVE[(ty + j) * CW + tx + i] = 0; G.holes.push({ x: hx, y: hy, cx: tx * CT + 4, cy: ty * CT + 6 }); }
  for (const [tx, ty] of s.treasures || []) G.treasures.push({ x: tx, y: ty });
  if (s.nodes && s.nodes.length) { const hp = new Map(s.nodes.map(([x, y, h]) => [x + ',' + y, h])); for (const n of G.nodes) { const h = hp.get(Math.round(n.x) + ',' + Math.round(n.y)); if (h != null) n.hp = Math.min(n.max, h); } }
  for (const i of x.mined || []) if (i >= 0 && i < CAVE.length) CAVE[i] = 0;
  for (const [bx, by, layer, items, grave] of s.bags || []) G.bags.push({ x: bx, y: by, layer, items: items.map(([id, n]) => ({ id, n })), grave: !!grave });
  (s.cells || []).forEach(([st, g, cr, wet], i) => { if (G.cells[i]) { G.cells[i].st = st; G.cells[i].g = g; G.cells[i].crop = cr && CROPS[cr] ? cr : null; G.cells[i].wet = wet || 0; } });
  const cw = campWalls(), oldW = !s.wallv; x.wallv = 2; fenceApply(true);
  (s.camp || []).forEach((hp, i) => { if (cw[i] && !oldW) cw[i].hp = Math.max(0, Math.min(cw[i].max, hp)); });
  if (oldW) for (const w of G.walls) w.hp = w.max; // saves from before the wall change start fully repaired
  (s.tam || []).forEach((a, i) => { const t = G.builds.filter(b => b.kind === 'turret')[i]; if (t) t.ammo = a; });
  if (s.boat) G.boat = { x: s.boat[0], y: s.boat[1], k: s.boat[2], face: 1 };
  if (s.t) G.t = Math.min(G.dayLen - 20, s.t);
  if (x.frostHeart && G.p.max < 6) {} // the heart is already part of the saved max
  if (x.final && !x.won) x.nightPick = 'final';
  dogInit(); ranchInit();
}
// ---- leaderboard ----
let lastScore = '';
function postScore(sv) {
  const db = window.Account?.db, id = window.Account?.id; if (!db || !id || G.visit) return;
  const r = sv.rally || {}, doc = { display: Account.user, bestDay: Math.max(sv.best || 0, (sv.day || 1) - 1), day: sv.day || 0, kills: sv.kills || 0, beacons: Object.keys(sv.x?.beacons || {}).length, won: sv.x?.won || 0, members: (sv.members || []).length, ach: Object.keys(sv.x?.ach || {}).length };
  for (const k of [0, 1, 2]) if (r[k]) doc['rally' + k] = r[k];
  const str = JSON.stringify(doc); if (str === lastScore) return; lastScore = str;
  db.doc('scores/' + id).set({ ...doc, updated: Date.now() }).catch(() => { lastScore = ''; });
}
const fmtT = v => { v = +v; if (!(v > 0)) return '–'; const s = v > 1000 ? v / 1000 : v; return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`; };
let boardTab = 'day', boardBack = null;
{
  const ov = el('div', { class: 'over', id: 'board', hidden: '' }, $('frame'));
  ov.innerHTML = `<div class="card wide"><h2>Leaderboard</h2><div class="ltabs" role="group" aria-label="Board" id="btabs"></div><p id="bmsg" class="fine" role="status"></p><ol id="blist" class="board"></ol><div class="row"><button class="btn" id="bclose">Close</button></div></div>`;
  $('bclose').onclick = () => { ov.hidden = true; if (boardBack) $(boardBack).hidden = false; };
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); $('bclose').click(); } });
  const tr = $('title').querySelector('.row'); el('button', { class: 'btn', id: 'tboard', text: 'Leaderboard' }, tr).onclick = () => openBoard('title');
}
const TRACKS = ['Pine Ridge', 'Red Canyon', 'Moonlight Dunes'];
async function openBoard(from) {
  boardBack = from; if (from) $(from).hidden = true; $('board').hidden = false; $('bclose').focus();
  const tabs = [['day', 'Longest survival'], ['r0', 'Rally 1'], ['r1', 'Rally 2'], ['r2', 'Rally 3']];
  $('btabs').innerHTML = tabs.map(([k, n]) => `<button type="button" class="btn small${k === boardTab ? ' on' : ''}" data-bt="${k}" aria-pressed="${k === boardTab}">${n}</button>`).join('');
  $('btabs').querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { boardTab = b.dataset.bt; openBoard(from); });
  const list = $('blist'), msg = $('bmsg'); list.textContent = '';
  const db = window.Account?.db; if (!db) { msg.textContent = 'The leaderboard needs cloud saves. Log in to see it and get on it.'; return; }
  msg.textContent = 'Loading…'; let done = false; const timer = setTimeout(() => { if (!done) msg.textContent = 'The leaderboard is taking a while. Try again in a moment.'; }, 10000);
  try {
    const field = boardTab === 'day' ? 'bestDay' : 'rally' + boardTab[1];
    const snap = await db.collection('scores').orderBy(field, boardTab === 'day' ? 'desc' : 'asc').limit(15).get();
    done = true; clearTimeout(timer); if ($('board').hidden) return;
    const rows = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(r => boardTab === 'day' ? r.bestDay > 0 : r[field] > 0);
    msg.textContent = rows.length ? (boardTab === 'day' ? 'Most nights survived. Tap Visit to walk around someone\'s camp.' : `Best race times on ${TRACKS[+boardTab[1]]}.`) : 'No one is on this board yet. Be the first!';
    rows.forEach((r, i) => { const li = el('li', {}, list); el('b', { text: `${i + 1}.` }, li); el('span', { class: 'who', text: String(r.display || r.id).slice(0, 16) }, li);
      el('span', { class: 'val', text: boardTab === 'day' ? `${r.bestDay} night${r.bestDay === 1 ? '' : 's'}${r.won ? ' · rescued' : ''} · ${r.beacons || 0}/6 beacons${r.ach > 0 ? ` · ${+r.ach | 0} feats` : ''}` : fmtT(r[field]) }, li);
      if (r.id !== window.Account?.id) { const b = el('button', { class: 'btn small', text: 'Visit' }, li); b.onclick = () => visitCamp(r.id, String(r.display || r.id).slice(0, 16)); } else el('span', { class: 'you', text: 'you' }, li); });
  } catch (e) { done = true; clearTimeout(timer); msg.textContent = 'Couldn\'t load the leaderboard right now.'; }
}
// ---- visiting a friend's camp ----
let ownState = null, visitFrom = null;
async function visitCamp(id, name) {
  const db = window.Account?.db; if (!db) return;
  $('bmsg').textContent = `Sailing to ${name}'s camp…`;
  try {
    const snap = await db.doc('players/' + id).get(), d = snap.exists ? snap.data() : null; let sv = null;
    try { sv = d && d.save ? JSON.parse(d.save) : null; } catch (e) { sv = null; }
    if (!sv || !sv.day) { $('bmsg').textContent = `${name} hasn't saved a camp yet.`; return; }
    visitFrom = boardBack === 'title' ? 'title' : 'game';
    ownState = visitFrom === 'game' && G && running && !G.visit ? snapshotSave() : null;
    if (visitFrom === 'game') autosave();
    $('board').hidden = true; $('paused').hidden = true; $('title').hidden = true;
    VISIT = name; applySave(sv); VISIT = null;
    G.zs = []; G.npcs = []; G.phase = 'day'; G.t = G.dayLen * .3; G.dark = 0; G.p.x = FIRE.x + 6; G.p.y = FIRE.y + 14; G.p.layer = 0; G.p.boat = 0; G.x.trial = null; G.x.boss = null;
    const vb = $('visitbar'); vb.hidden = false; vb.querySelector('span').textContent = `Visiting ${name}'s camp · day ${sv.day} · ${Object.keys(sv.x?.beacons || {}).length}/6 beacons`;
    toast(`Welcome to ${name}'s camp! Look around. Nothing here can be changed`);
  } catch (e) { $('bmsg').textContent = 'Couldn\'t reach that camp right now.'; }
}
function leaveVisit() {
  if (!G || !G.visit) return; $('visitbar').hidden = true; $('menu').hidden = true;
  if (ownState) { applySave(ownState); ownState = null; toast('Back home at your own camp'); }
  else { running = false; paused = false; newGame(1); showTitle(pendingSave); }
}
$('visitleave').onclick = leaveVisit;
addEventListener('keydown', e => { if (e.key === 'Escape' && G && G.visit && running && $('board').hidden) { e.preventDefault(); e.stopImmediatePropagation(); leaveVisit(); } }, true);
function titleX() { backupTitle(); }
XT.visitCamp = (id, n) => visitCamp(id, n); XT.leaveVisit = () => leaveVisit(); XT.openBoard = f => openBoard(f); XT.snapshot = () => snapshotSave(); XT.applySave = sv => applySave(sv);
XT.sunrise = () => sunrise(); XT.mine = (tx, ty) => mineTile(tx, ty); XT.cave = (tx, ty) => cAt(tx, ty);

// ---- x_g_light.js ----
// ================= sunlight, cast shadows and light play =================
// Every upright thing drawn in the sorted world pass (trees, huts, walls, props, people, zombies)
// casts a pixel shadow. By day the sun crosses the sky: long shadows to the west at sunrise, short
// at noon, long to the east at sunset, and they fade under passing clouds. At night fires, torches
// and your lantern throw shadows away from themselves.
const SIL = new WeakMap();
let SHC = null, SHG = null, SHN = null, SHNG = null, NOSH = null;
function silOf(img) {
  let s = SIL.get(img); if (s) return s;
  s = document.createElement('canvas'); s.width = img.width; s.height = img.height;
  const c = s.getContext('2d'); c.drawImage(img, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#000'; c.fillRect(0, 0, s.width, s.height);
  dapple(img, s); SIL.set(img, s); return s;
}
const CONTACT = new Map();
function contactOf(w) { const k = Math.min(60, Math.round(w)); let c = CONTACT.get(k); if (c) return c;
  const rx = Math.max(2, k * .34), ry = Math.max(1.2, Math.min(3, k * .1)); c = document.createElement('canvas'); c.width = Math.ceil(rx * 2) + 2; c.height = Math.ceil(ry * 2) + 2;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.beginPath(); g.ellipse(c.width / 2, c.height / 2, rx, ry, 0, 0, 6.283); g.fill(); CONTACT.set(k, c); return c; }
// Where the sun is. The sun rises due east, climbs along a tilted arc that passes a little north of
// overhead (we are on a tropical island) and sets due west. A shadow points directly away from the
// sun along the ground, and its length is height / tan(elevation): long at dawn and dusk, short at noon.
// s: 0 = sunrise, .5 = noon, 1 = sunset. Screen: +x east, +y south.
const SUN_TILT = .42;
function sunPos(s) {
  const th = .06 + s * (Math.PI - .12);                       // angle travelled along the arc
  const east = Math.cos(th), up = Math.sin(th) * Math.cos(SUN_TILT), north = Math.sin(th) * Math.sin(SUN_TILT);
  return { east, up, north, elev: Math.asin(up) * 180 / Math.PI, az: (Math.atan2(east, north) * 180 / Math.PI + 360) % 360 };
}
function sunState() {
  if (!G || G.p.layer !== 0 || G.phase === 'night' || G.dark >= 1) return null;
  const s = G.phase === 'dawn' ? 0 : Math.max(0, Math.min(1, G.t / (G.dayLen - 6)));
  const P = sunPos(s);
  // ground shadow of a point 1 unit high: away from the sun, length 1/tan(elevation), capped for very low sun
  let gx = -P.east / P.up, gy = P.north / P.up; const L = Math.hypot(gx, gy), MAXL = 1.35; // longer than this and dawn shadows turn into streaks
  if (L > MAXL) { gx *= MAXL / L; gy *= MAXL / L; }
  const elev = P.up / Math.cos(SUN_TILT), low = 1 - elev;   // 0 at the highest sun, 1 on the horizon
  const wx = wxNow(), clear = 1 - .88 * wx.oc;
  const a = (0.4 + 0.12 * elev) * (1 - G.dark) * Math.min(1, .45 + P.elev / 10) * clear;
  const n = Math.hypot(gx, gy);
  return { s, elev, low, shx: -gx, sy: -gy, gx, gy, len: L, a, dx: gx / n, dy: gy / n, sunElev: P.elev, sunAz: P.az, clear };
}
// how much cloud sits over a world point (matches the drifting cloud shadows in atmosphere())
const CB = [[50, 50, 38], [92, 40, 34], [118, 56, 28], [72, 62, 30]];
function coverAt(X, Y) {
  if (G.phase !== 'day') return 0; let c = 0; const wx = CLX, wy = CLY;
  for (let j = 0; j < 4; j++) { const bx = (j * 211 + wx) % 720, by = (j * 389 + wy) % 720, rx = ((X - bx) % 720 + 720) % 720, ry = ((Y - by) % 720 + 720) % 720;
    if (rx > 160 || ry > 90) continue;
    for (const [x, y, r] of CB) { const d = Math.hypot(rx - x, (ry - y) / .82) / r; if (d < 1) c += (1 - d) * 1.1; } }
  return Math.min(1, c);
}
function shadowLights() {
  if (G.p.layer !== 0) return [];
  const p = G.p, out = [], fl = Math.sin(time * 9), k = G.dark, bl = wxBoltLight();
  if (bl) out.push(bl);
  if (G.dark <= 0) return out;
  const add = (x, y, r, a) => { if (vis(x, y, r)) out.push([x, y, r, a * k, fl]); };
  add(FIRE.x, FIRE.y - 1, 78 + fl * 2, .55);
  add(O.x + 55, O.y + 163, 38, .38); add(O.x + 72, O.y + 163, 38, .38);
  for (const b of G.builds) if (b.layer === 0 && (b.kind === 'bonfire' || b.kind === 'torch')) add(b.x + (b.kind === 'bonfire' ? 8 : 4), b.y + (b.kind === 'bonfire' ? 8 : 3), b.kind === 'torch' ? 44 : 70, b.kind === 'torch' ? .38 : .5);
  if (G.x && (G.x.final || G.x.won)) add(PYRE.x, PYRE.y - 2, 90, .55);
  if (G.tools.lantern) add(p.x, p.y - 1, 64 * (G.relics.owl ? 1.4 : 1), .42);
  out.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y));
  return (bl ? [bl, ...out.filter(q => q !== bl)] : out).slice(0, 6);
}
function shCanvas(c, g) { if (!c || c.width !== VW || c.height !== VH) { c = document.createElement('canvas'); c.width = VW; c.height = VH; } g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#000'; return [c, g]; }
let SHX = { sun: null, pts: [], ox: 0, oy: 0 }; let SHF = 0, SHL = null;
function caster(img, x, y) {
  const w = img.width, h = img.height;
  if (h < 5 || w > 140 || img.nosh || NOSH.has(img) || ctx.globalAlpha < .7) return;
  const sil = silOf(img), M = worldM(), Y0 = y + h, fx = x + w / 2;
  const wx = M.a * fx + M.c * Y0 + M.e - SHX.ox, wy = M.b * fx + M.d * Y0 + M.f - SHX.oy;
  const sun = SHX.sun;
  if (SHX.ref) refCast(img, x, y, M, Y0, wx, wy, w, h);
  if (sun) {
    const k = 1 - .8 * coverAt(wx, wy);
    if (k > .04) {
      SHG.globalAlpha = k; SHG.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
      SHG.transform(1, 0, sun.shx, sun.sy, -sun.shx * Y0, (1 - sun.sy) * Y0); SHG.drawImage(sil, x, y);
      // contact shadow so everything sits on the ground, even at noon
      const cs = contactOf(w); SHG.setTransform(M.a, M.b, M.c, M.d, M.e, M.f); SHG.drawImage(cs, Math.round(fx - sun.shx * 1.2 - cs.width / 2), Math.round(Y0 - cs.height / 2 - .5));
    }
  }
  for (const [lx, ly, r, a, fl] of SHX.pts) {
    const dx = wx - lx, dy = wy - ly, d = Math.hypot(dx, dy); if (d < 7 || d > r) continue;
    const len = Math.min(1.7, .35 + d / r * 1.5) * (1 + fl * .04), ux = dx / d, uy = dy / d;
    let shx = -ux * len, sy = -uy * len; if (Math.abs(sy) < .28) sy = sy < 0 ? -.28 : .28;
    SHNG.globalAlpha = Math.min(.8, a * 1.35 * Math.pow(1 - d / r, .55)); SHNG.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
    SHNG.transform(1, 0, shx, sy, -shx * Y0, (1 - sy) * Y0); SHNG.drawImage(sil, x, y);
  }
}
const SHNO = ['fillRect', 'strokeRect', 'fill', 'stroke', 'fillText', 'strokeText', 'putImageData', 'clearRect'];
function castShadows(L, ox, oy) {
  if (G.p.layer !== 0) return;
  const sun = sunState();
  wxGround();
  if (!SET.shadows) { waterGlints(sun); return; }
  const water = OFF('water') || iced() ? false : waterBegin(ox, oy, sun);
  if (OFF('shadow')) return;
  const pts = OFF('pts') ? [] : shadowLights(); if (!sun && !pts.length && !water) { waterGlints(sun); return; }
  if (!NOSH) NOSH = new Set(['fire', 'flame0', 'flame1', 'b_ex', 'b_heart', 'b_ham', 'coin', 'spikes', 'hole', 'x_mark'].filter(k => S[k]).map(k => S[k].img));
  // inland, the shadow layer is rebuilt every other frame; in between, last frame's layer is slid by the camera move
  const cvs = ctx.canvas; SHF = (SHF + 1) % (sun ? 2 : 3);
  if (SHF && !water && SHL && SHL.w === cvs.width && SHL.h === cvs.height && Math.abs(SHL.ox - ox) < 40 && Math.abs(SHL.oy - oy) < 40 && !!SHL.sun === !!sun && SHL.np === pts.length && (!sun || Math.abs(SHL.a - sun.a) < .03)) {
    ctx.save(); ctx.setTransform(RS, 0, 0, RS, 0, 0); const dx = ox - SHL.ox, dy = oy - SHL.oy;
    if (sun && SHC) { ctx.globalAlpha = sun.a; ctx.drawImage(SHC, dx, dy); } if (pts.length && SHN) { ctx.globalAlpha = 1; ctx.drawImage(SHN, dx, dy); }
    ctx.restore(); waterGlints(sun); return;
  }
  SHL = { w: cvs.width, h: cvs.height, ox, oy, sun: !!sun, np: pts.length, a: sun ? sun.a : 0 };
  if (sun) [SHC, SHG] = shCanvas(SHC, SHG); if (pts.length) [SHN, SHNG] = shCanvas(SHN, SHNG);
  SHX = { sun, pts, ox, oy, ref: water };
  const NO = () => {}; for (const k of SHNO) ctx[k] = NO;
  ctx.drawImage = function (img, x, y) { if (arguments.length === 3) caster(img, x, y); };
  const parts = G.parts, alpha = ctx.globalAlpha; G.parts = [];
  try { for (const f of L) f[1](); }
  finally { for (const k of SHNO) delete ctx[k]; delete ctx.drawImage; G.parts = parts; ctx.globalAlpha = alpha; }
  if (water) refComposite(ox, oy, sun);
  waterGlints(sun);
  ctx.save(); ctx.setTransform(RS, 0, 0, RS, 0, 0);
  if (sun) {
    // cool blue shadows at noon, violet in the golden hours
    const c = sun.low > .55 ? '52,26,74' : '22,34,74';
    SHG.setTransform(1, 0, 0, 1, 0, 0); SHG.globalAlpha = 1; SHG.globalCompositeOperation = 'source-in'; SHG.fillStyle = `rgb(${c})`; SHG.fillRect(0, 0, SHC.width, SHC.height);
    ctx.globalAlpha = sun.a; ctx.drawImage(SHC, 0, 0);
  }
  if (pts.length) {
    SHNG.setTransform(1, 0, 0, 1, 0, 0); SHNG.globalAlpha = 1; SHNG.globalCompositeOperation = 'source-in'; SHNG.fillStyle = 'rgb(12,6,20)'; SHNG.fillRect(0, 0, SHN.width, SHN.height);
    ctx.globalAlpha = 1; ctx.drawImage(SHN, 0, 0);
  }
  ctx.restore();
}
// sun glitter on the sea, brighter and warmer when the sun is low
function waterGlints(sun) {
  if (!sun || iced()) return;
  const st = 6, x0 = Math.floor(camX / st) * st, y0 = Math.floor(camY / st) * st, thr = (.03 + .06 * sun.low) * (1 - G.dark) * sun.clear;
  const col = sun.low > .6 ? '#ffe3a3' : '#ffffff', col2 = sun.low > .6 ? '#ffbf6b' : '#d9f6ff';
  for (let y = y0; y < camY + VH; y += st) for (let x = x0; x < camX + VW; x += st) {
    if (tAt(x, y) > 1) continue;
    const ph = hash(x * 7, y * 3), tb = Math.floor(time * 1.6 + ph * 5), h = hash(x + tb * 131, y - tb * 71);
    if (h > thr) continue;
    const jx = x + Math.floor(hash(x, y + tb) * st), jy = y + Math.floor(hash(y, x - tb) * st);
    if (coverAt(jx, jy) > .5) continue;
    px(jx, jy, col);
    if (h < thr * .35) { px(jx - 1, jy, col2); px(jx + 1, jy, col2); if (sun.low > .4) { px(jx - 2, jy, col2); px(jx + 2, jy, col2); } }
  }
}
// screen-space sunlight: a warm wash from the sun's side, slow light shafts and a golden-hour glow
function sunLight() {
  const sun = sunState(); if (!sun || !SET.shadows || OFF('sunl')) return;
  const fade = (1 - G.dark) * sun.clear, g = sun.low, cov = coverAt(G.p.x, G.p.y), lit = fade * (1 - .55 * cov);
  const R = Math.hypot(VW, VH) / 2, cx = VW / 2, cy = VH / 2, sx = cx - sun.dx * R, sy = cy - sun.dy * R;
  ctx.save();
  // warm light on the sun side, cool skylight on the far side
  let gr = ctx.createLinearGradient(sx, sy, cx + sun.dx * R, cy + sun.dy * R);
  gr.addColorStop(0, `rgba(255,${g > .6 ? 196 : 226},${g > .6 ? 130 : 170},${(.18 + .22 * g) * lit})`); gr.addColorStop(.55, 'rgba(255,230,190,0)'); gr.addColorStop(1, `rgba(70,100,180,${(.14 + .1 * g) * fade})`);
  ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
  // light shafts running with the sunlight
  ctx.globalCompositeOperation = 'screen'; ctx.translate(cx, cy); ctx.rotate(Math.atan2(sun.dy, sun.dx));
  const span = R * 2.4;
  for (let i = 0; i < 4; i++) {
    const w = 34 + (i * 37 % 3) * 22, off = ((i * 131 + time * (3 + i)) % span) - span / 2, a = (.025 + .06 * g) * lit * (.6 + .4 * Math.sin(time * .4 + i * 1.7));
    if (a <= .002) continue;
    const bg = ctx.createLinearGradient(0, off - w, 0, off + w); bg.addColorStop(0, 'rgba(255,236,190,0)'); bg.addColorStop(.5, `rgba(255,236,190,${a})`); bg.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = bg; ctx.fillRect(-R * 1.2, off - w, R * 2.4, w * 2);
  }
  ctx.setTransform(RS, 0, 0, RS, 0, 0);
  // sun glow at the edge of the screen in the golden hours
  if (g > .35) { const k = (g - .35) / .65 * lit, rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 1.1);
    rg.addColorStop(0, `rgba(255,190,110,${.32 * k})`); rg.addColorStop(.5, `rgba(255,150,90,${.1 * k})`); rg.addColorStop(1, 'rgba(255,150,90,0)'); ctx.fillStyle = rg; ctx.fillRect(0, 0, VW, VH); }
  ctx.restore();
}
XT.sun = () => sunState(); XT.sunPos = s => sunPos(s); XT.cover = (x, y) => coverAt(x, y);

// ---- x_h_weather.js ----
// ================= weather =================
// The sky changes through the day: clear, cloudy, rain, storms, morning fog and wind. Weather fades in
// and out over a few seconds, darkens and greys the island, hides the sun's shadows, sends the clouds
// racing with the wind and plays rain and wind sound. Rain waters crops and makes fish bite sooner;
// storms throw lightning that can strike the dead. Snow falls instead of rain on Frostfang Isle.
const WX = {
  clear:  { n: 'Clear',  tag: '',       oc: 0,   rain: 0,   wind: .12, fog: 0 },
  cloudy: { n: 'Cloudy', tag: 'CLOUDY', oc: .6,  rain: 0,   wind: .3,  fog: 0 },
  rain:   { n: 'Rain',   tag: 'RAIN',   oc: .82, rain: .55, wind: .3,  fog: .06 },
  storm:  { n: 'Storm',  tag: 'STORM',  oc: 1,   rain: 1,   wind: 1,   fog: .1, bolt: 1 },
  fog:    { n: 'Fog',    tag: 'FOG',    oc: .5,  rain: 0,   wind: .05, fog: .62 },
  windy:  { n: 'Windy',  tag: 'WINDY',  oc: .12, rain: 0,   wind: .9,  fog: 0 },
};
const WXMSG = { cloudy: 'Clouds roll in over the island', rain: 'Rain! Crops grow faster and fish bite sooner', storm: 'A storm breaks! Lightning strikes the dead. Stay off the open beach', fog: 'Fog rolls in off the sea', windy: 'The wind picks up', clear: 'The sky clears' };
let CLX = 0, CLY = 0, BOLT = null, wxLast = 0;
const DROPS = [], SPL = [], LEAF = [], SCORCH = [];
function wxState() {
  const x = G && G.x; if (!x) return null;
  if (!x.wx || !WX[x.wx.k]) x.wx = { k: 'clear', tk: 'clear', amt: 1, T: 50, dir: 1, wet: 0 };
  if (!WX[x.wx.tk]) x.wx.tk = x.wx.k;
  return x.wx;
}
const WXO = { k: 'clear', oc: 0, rain: 0, wind: .12, fog: 0, bolt: 0, wet: 0, dir: 1, snow: false };
function wxNow() {
  const w = wxState(), o = WXO;
  if (!w) { o.k = 'clear'; o.oc = o.rain = o.fog = o.bolt = o.wet = 0; o.wind = .12; o.snow = false; return o; }
  const d = WX[w.k], a = Math.max(0, Math.min(1, w.amt));
  o.k = w.k; o.oc = d.oc * a; o.rain = d.rain * a; o.wind = .12 + (d.wind - .12) * a; o.fog = d.fog * a; o.bolt = d.bolt && a > .6 ? 1 : 0;
  o.wet = w.wet || 0; o.dir = w.dir || 1; o.snow = G.isle > 0 && ISLES[G.isle] && ISLES[G.isle].kind === 'frost' || seasonSnow();
  return o;
}
// ---- choosing the weather ----
function wxPick(w) {
  if (G.day < 2) return 'clear';
  if (w.then) { const t = w.then; w.then = null; return t; }
  const s = G.phase === 'day' ? G.t / G.dayLen : 1;
  const W = { clear: 34, cloudy: 22, rain: 15, storm: 8, fog: s < .35 ? 12 : 0, windy: 12 };
  seasonWx(W); W[w.k] = (W[w.k] || 0) + 10;   // weather likes to linger
  let r = rand() * Object.values(W).reduce((a, b) => a + b, 0), k = 'clear';
  for (const [kk, v] of Object.entries(W)) if ((r -= v) < 0) { k = kk; break; }
  // rain and storms build up through clouds, storms ease off through rain
  if ((k === 'rain' || k === 'storm') && !['cloudy', 'rain', 'storm', 'windy'].includes(w.k)) { w.then = k; k = 'cloudy'; }
  if (k === 'storm' && w.k === 'cloudy' && rand() < .5) { w.then = 'storm'; k = 'rain'; }
  if (w.k === 'storm' && (k === 'clear' || k === 'fog')) k = 'rain';
  if (k === 'fog' && w.k !== 'clear' && w.k !== 'cloudy') k = 'cloudy';
  return k;
}
function wxSunrise() {
  const w = wxState(); if (!w || G.day < 2) return;
  if (rand() < .2 && w.k !== 'storm') { w.tk = 'fog'; w.T = 30 + rand() * 25; w.then = null; }   // misty mornings
  else w.T = Math.min(w.T, 6 + rand() * 20);
}
function updateWeather(dt) {
  const w = wxState(); if (!w || G.visit) return;
  const o = wxNow();
  CLX += dt * 7 * (1 + 2.4 * o.wind) * o.dir; CLY += dt * 3 * (1 + o.wind);
  if (w.tk !== w.k) { w.amt -= dt / 6; if (w.amt <= 0) { const prev = w.k; w.k = w.tk; w.amt = 0; wxAnnounce(w.k, prev); } }
  else w.amt = Math.min(1, w.amt + dt / 6);
  if ((w.T -= dt) <= 0) { const k = wxPick(w); w.T = w.then ? 12 + rand() * 10 : 40 + rand() * 65; if (k !== w.k) { w.tk = k; if (rand() < .35) w.dir = -w.dir; } }
  if (w.k === 'fog' && G.phase === 'day' && G.t > G.dayLen * .5 && w.tk === 'fog') { w.tk = 'clear'; w.T = 40 + rand() * 30; }   // the sun burns the fog off
  // the ground soaks up rain and dries in the sun
  w.wet = Math.max(0, Math.min(1, (w.wet || 0) + dt * (o.rain > .1 ? o.rain * .07 : -(G.phase === 'day' ? .012 + .01 * (1 - o.oc) : .003))));
  if (o.rain > .1) {
    const p = G.p; if (p.fish > .15) p.fish = Math.max(.1, p.fish - dt * .8 * o.rain);
  }
  updateWater(dt);
  if (BOLT) { BOLT.t += dt; if (BOLT.t > .9) BOLT = null; }
  if (o.bolt && G.p.layer === 0) { w.bt = (w.bt ?? 3) - dt; if (w.bt <= 0) { w.bt = 4 + rand() * 9; strike(); } }
}
function wxAnnounce(k, prev) {
  if (G.visit || G.p.layer !== 0) return;
  if (k === 'clear' && !['rain', 'storm', 'fog'].includes(prev)) return;
  const snow = wxNow().snow; toast(snow && (k === 'rain' || k === 'storm') ? (k === 'storm' ? 'A blizzard howls in! Lightning flickers in the snow' : 'Snow starts to fall') : WXMSG[k]);
}
// ---- lightning ----
function strike() {
  const p = G.p; let tx = 0, ty = 0, z = null;
  const zs = G.zs.filter(q => q.layer === 0 && q.hp > 0 && !q.under && !q.dormant && vis(q.x, q.y, -12) && Math.hypot(q.x - p.x, q.y - p.y) > 32);
  if (zs.length && rand() < .6) { z = zs[Math.floor(rand() * zs.length)]; tx = z.x; ty = z.y; }
  else for (let i = 0; i < 12; i++) { tx = camX + 12 + rand() * (VW - 24); ty = camY + 24 + rand() * (VH - 36); if (Math.hypot(tx - p.x, ty - p.y) > 50) break; }
  const far = !z && rand() < .4;
  let pts = null, fork = null;
  if (!far) {
    pts = []; const sx = tx + (rand() - .5) * 60, sy = camY - 30, n = 10;
    for (let i = 0; i <= n; i++) { const k = i / n; pts.push([sx + (tx - sx) * k + (i && i < n ? (rand() - .5) * 16 : 0), sy + (ty - sy) * k]); }
    const fi = 3 + Math.floor(rand() * 4), sd = rand() < .5 ? -1 : 1; fork = [pts[fi]];
    for (let i = 1; i < 4; i++) fork.push([pts[fi][0] + sd * i * 6 + (rand() - .5) * 4, pts[fi][1] + i * 8]);
  }
  BOLT = { x: tx, y: ty, pts, fork, t: 0, I: far ? .4 : 1 };
  const dist = Math.hypot(tx - p.x, ty - p.y);
  thunder(far ? 1.4 + rand() * 1.6 : .08 + dist / 420, far ? .45 : 1);
  if (far) return; fxAdd('strike', tx, ty, { layer: 0 });
  if (z) XT.hurt(z, 40 + G.day * 4);
  for (const q of G.zs) if (q !== z && q.layer === 0 && q.hp > 0 && Math.hypot(q.x - tx, q.y - ty) < 16) XT.hurt(q, 20);
  for (let i = 0; i < 20; i++) G.parts.push({ x: tx, y: ty - 2, vx: (rand() - .5) * 80, vy: -30 - rand() * 60, life: .3 + rand() * .5, col: i % 3 ? '#fff6c2' : '#9fe8ff', layer: 0 });
  SCORCH.push({ x: tx, y: ty, t: time }); if (SCORCH.length > 14) SCORCH.shift();
  nodeGrid.query(tx - 16, ty - 24, tx + 16, ty + 16, n => { if (n.k === 'tree' && n.hp > 0) n.shake = .7; });
  G.shake = Math.max(G.shake, dist < 90 ? .35 : .12);
}
function wxFlashI() { const b = BOLT; if (!b) return 0; const t = b.t, i = t < .05 ? 1 : t < .09 ? .2 : t < .15 ? .85 : Math.max(0, 1 - (t - .15) / .45); return i * b.I * (SET.flash ? 1 : .3); }
function wxBoltLight() { const b = BOLT, I = wxFlashI(); return b && b.pts && I > .08 ? [b.x, b.y - 4, 280, Math.min(.8, .8 * I), 0] : null; }
function wxLights(lights) { const b = BOLT, I = wxFlashI(); if (b && I > 0) lights.push([b.x, b.y, (b.pts ? 260 : 160) * I, 'white']); }
function wxFlash() {
  const b = BOLT; if (!b || !G || G.p.layer !== 0) return;
  const I = wxFlashI();
  if (b.pts && I > .15 && !wxBolt(b, I)) {
    ctx.save(); ctx.translate(-camX, -camY); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const [w, c] of [[4, 'rgba(140,190,255,.35)'], [2, 'rgba(200,230,255,.8)'], [1, '#ffffff']]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      for (const path of [b.pts, b.fork]) { ctx.beginPath(); path.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
    }
    ctx.restore();
  }
  if (I > 0) { ctx.save(); ctx.fillStyle = `rgba(228,238,255,${(SET.flash ? .5 : .1) * I})`; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
}
// ---- sound: rain hiss, wind and thunder made from filtered noise ----
let NOISE = null, WXA = null;
function noiseBuf() { if (!NOISE) { const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; NOISE = b; } return NOISE; }
function thunder(delay, vol) {
  if (!ac || muted || !SET.sfx) return;
  try {
    const t = ac.currentTime + delay, v = vol * SET.sfx;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf(); s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(vol > .8 ? 1100 : 320, t); f.frequency.exponentialRampToValueAtTime(80, t + 2.6);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.55 * v, t + .04); g.gain.exponentialRampToValueAtTime(.2 * v, t + .6); g.gain.exponentialRampToValueAtTime(.0001, t + 3.2);
    s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + 3.3);
    if (vol > .8) { const c = ac.createBufferSource(), h = ac.createBiquadFilter(), cg = ac.createGain(); c.buffer = noiseBuf(); h.type = 'highpass'; h.frequency.value = 1800;
      cg.gain.setValueAtTime(.3 * v, t); cg.gain.exponentialRampToValueAtTime(.0001, t + .18); c.connect(h).connect(cg).connect(ac.destination); c.start(t); c.stop(t + .2); }
  } catch (e) {}
}
setInterval(() => {
  if (!ac) return;
  try {
    if (!WXA) { const mk = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noiseBuf(); s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(ac.destination); s.start(); return g; };
      WXA = { r: mk('highpass', 1400, .4), r2: mk('bandpass', 600, .6), w: mk('lowpass', 300, .9) }; }
    const on = G && running && !paused && !muted && !G.visit && !(window.Rally && Rally.isOpen) && !(window.Casino && Casino.isOpen);
    const o = wxNow(), cave = G && G.p.layer === 1, v = on ? SET.sfx * (cave ? .25 : 1) : 0, t = ac.currentTime, rain = o.snow ? 0 : o.rain;
    WXA.r.gain.setTargetAtTime(.05 * rain * v, t, .5); WXA.r2.gain.setTargetAtTime(.035 * rain * v, t, .5);
    const ms = performance.now(), gust = .5 + .5 * Math.abs(Math.sin(ms / 1300) * Math.sin(ms / 3100 + 1));
    WXA.w.gain.setTargetAtTime(Math.max(0, o.wind - .12) * .16 * gust * v, t, .6);
  } catch (e) {}
}, 150);
// ---- drawing ----
// greyer, darker light under heavy cloud
function wxOverlay() {
  const o = wxNow(); if (o.oc <= .01) return;
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgba(150,160,184,${.42 * o.oc})`; ctx.fillRect(0, 0, VW, VH);
  if (o.rain > 0) { ctx.fillStyle = `rgba(112,124,150,${.36 * o.rain})`; ctx.fillRect(0, 0, VW, VH); }
  ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = `rgba(128,128,128,${.32 * o.oc})`; ctx.fillRect(0, 0, VW, VH);
  ctx.restore();
}
// puddles that grow as the ground soaks, and scorch marks where lightning hit (drawn on the ground)
function wxGround() {
  const w = wxState(); if (!w) return;
  for (const s of SCORCH) { const a = 1 - (time - s.t) / 30; if (a <= 0 || !vis(s.x, s.y)) continue;
    ctx.fillStyle = `rgba(30,24,28,${.45 * a})`; ctx.beginPath(); ctx.ellipse(s.x, s.y, 7, 3.2, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(30,24,28,${.6 * a})`; ctx.beginPath(); ctx.ellipse(s.x, s.y, 3.5, 1.6, 0, 0, 6.283); ctx.fill(); }
  PUD.length = 0; waterGround(); drawLitter();
  const wet = w.wet || 0; if (wet < .05) return;
  const C = 26, x0 = Math.floor(camX / C), x1 = Math.floor((camX + VW) / C), y0 = Math.floor(camY / C), y1 = Math.floor((camY + VH) / C), grow = Math.min(1, wet * 1.6), a = Math.min(1, wet * 2);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const h = hash(cx * 7 + 3, cy * 13 + 5); if (h > .15) continue;
    const x = Math.round(cx * C + 6 + hash(cx, cy) * (C - 12)), y = Math.round(cy * C + 6 + hash(cy, cx) * (C - 12));
    if (tAt(x, y) < 4 || tAt(x - 7, y) < 4 || tAt(x + 7, y) < 4) continue;
    const r = (3 + h / .15 * 5) * grow; if (r < 1.5) continue;
    PUD.push({ x, y, r });
    ctx.fillStyle = `rgba(92,122,158,${.5 * a})`; ctx.beginPath(); ctx.ellipse(x + .5, y + .5, r, r * .45, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(200,222,248,${.4 * a})`; ctx.fillRect(Math.round(x - r * .45), y - 1, Math.max(1, Math.round(r * .45)), 1);
  }
}
function newDrop(d, snow, init) {
  d.x = camX - 16 + Math.random() * (VW + 32); d.y = camY - 8 + Math.random() * (VH + 24);
  d.life = snow ? 2 + Math.random() * 3 : .26 + Math.random() * .3; d.t = init ? Math.random() * d.life : 0; d.ph = Math.random() * 6.28; d.h = 26 + Math.random() * 14;
  return d;
}
function fogLayer(a, ox, oy) {
  if (wxFog(a, ox, oy)) return;
  ctx.save(); ctx.fillStyle = `rgba(222,228,238,${.36 * a})`; ctx.fillRect(0, 0, VW, VH);
  ctx.globalAlpha = Math.min(1, .55 * a);
  for (let k = 0; k < 5; k++) {
    const y = ((k * 83 + CLY * 2 + oy * .5) % (VH + 80) + VH + 80) % (VH + 80) - 40, w = VW * 1.6, xx = (((CLX * (1 + k * .3) + k * 170 + ox * .5) % (w * .5)) + w * .5) % (w * .5) - w * .5;
    const g = ctx.createLinearGradient(0, y - 30, 0, y + 30); g.addColorStop(0, 'rgba(232,236,244,0)'); g.addColorStop(.5, 'rgba(232,236,244,1)'); g.addColorStop(1, 'rgba(232,236,244,0)');
    ctx.fillStyle = g; ctx.fillRect(xx, y - 30, w, 60);
  }
  ctx.restore();
}
function drawWeather(ox, oy) {
  const o = wxNow(), rdt = Math.max(0, Math.min(.05, time - wxLast)); wxLast = time;
  if (G.p.layer !== 0) return;
  const wind = o.wind * o.dir, snow = o.snow;
  if (o.fog > .01) fogLayer(o.fog, ox, oy);
  // rain or snow
  const want = Math.round((snow ? 320 : 320) * o.rain * VW * VH / 69000);
  while (DROPS.length < want) DROPS.push(newDrop({}, snow, true));
  if (DROPS.length > want) DROPS.length = want;
  if (DROPS.length) {
    ctx.save();
    if (snow) { ctx.fillStyle = '#ffffff';
      for (const d of DROPS) { d.t += rdt; if (d.t >= d.life || d.y > camY + VH + 10) { newDrop(d, true, false); continue; }
        d.x += (wind * 34 + Math.sin(time * 2 + d.ph) * 9) * rdt; d.y += (13 + d.ph * 2) * rdt; wxFlake(d, d.x + ox, d.y + oy); } }
    else {
      ctx.strokeStyle = `rgba(206,222,255,${.35 + .3 * o.rain})`; ctx.lineWidth = 1; ctx.beginPath();
      for (const d of DROPS) {
        d.t += rdt;
        if (d.t >= d.life) { if (SPL.length < 240 && vis(d.x, d.y, 0)) SPL.push({ x: d.x, y: d.y, t: 0, w: tAt(d.x, d.y) <= 1 || PUD.some(q => Math.hypot(d.x - q.x, (d.y - q.y) / .45) < q.r) }); newDrop(d, false, false); continue; }
        // a drop falls toward the spot where it will land; height shows as distance up the screen
        const k = 1 - d.t / d.life, hx = d.x - wind * 22 * k + ox, hy = d.y - d.h * k + oy, sl = 3 + 3 * o.rain;
        wxDrop(d, hx, hy, wind, sl);
      }
      ctx.stroke();
      // splashes: little rings on water, flicks on the ground
      ctx.lineWidth = 1;
      for (let i = SPL.length - 1; i >= 0; i--) { const s = SPL[i]; s.t += rdt; const L = s.w ? .41 : .18; if (s.t > L) { SPL.splice(i, 1); continue; }
        const X = Math.round(s.x + ox), Y = Math.round(s.y + oy);
        if (wxSplash(s, X, Y)) continue;
        if (s.w) { const r = 1 + s.t * 9; ctx.strokeStyle = `rgba(225,240,255,${.6 * (1 - s.t / L)})`; ctx.beginPath(); ctx.ellipse(X + .5, Y + .5, r, r * .45, 0, 0, 6.283); ctx.stroke(); }
        else { ctx.fillStyle = 'rgba(220,232,255,.75)'; if (s.t < .07) { ctx.fillRect(X - 1, Y - 1, 1, 1); ctx.fillRect(X + 1, Y - 1, 1, 1); } else ctx.fillRect(X, Y, 1, 1); }
      }
    }
    ctx.restore();
  } else SPL.length = 0;
  drawLeaves(ox, oy, rdt, wind);
}
// ---- leaves blown off the trees ----
// Every tree and palm on screen sheds leaves now and then; wind and storms tear many more off.
// A leaf flutters down from the canopy, drifts downwind (gusts can lift it), lands, lies on the
// ground for a while and fades.
const LCOLS = { bananatree: ['#74a648', '#569243'], windtree: ['#a9bd62', '#6f9150'], tree: ['#6fae3f', '#e8c64a', '#f0d25a', '#d9b44a', '#e08a3a', '#c9662e', '#e8a040'], jtree: ['#4a8a42', '#6aa84a', '#b98236'], snowtree: ['#eef3fa', '#c9d8ea'], ashtree: ['#7c7886', '#ff9a2e', '#5c5868'], ghosttree: ['#b7a2da', '#8069b0'], palm: ['#9cc47f', '#b8d65a', '#d9b44a'] };
const LITTER = []; let SRC = [], srcT = 0, leafAcc = 0;
function leafSources() {
  SRC = [];
  nodeGrid.query(camX - 30, camY - 30, camX + VW + 30, camY + VH + 30, n => { if (n.k === 'tree' && n.hp > 0 && vis(n.x, n.y, 16)) SRC.push([n.x, n.y - 2, n.y + 12, n.sk || 'tree', 9]); });
  propGrid.query(camX - 30, camY - 40, camX + VW + 30, camY + VH + 30, o => { if (o.k.startsWith('palm') && vis(o.x, o.y, 16)) SRC.push([o.x + (o.k === 'palm' ? 5 : -3), o.y - 20, o.y + 1, 'palm', 11]); });
}
function drawLeaves(ox, oy, rdt, wind) {
  if (G.p.layer !== 0) { LEAF.length = 0; return; }
  if ((srcT -= rdt) <= 0) { srcT = .5; leafSources(); }
  const w = Math.max(0, Math.min(1, (Math.abs(wind) - .12) / .88)), dir = Math.sign(wind) || 1, storm = wxNow().bolt;
  // leaves per second across the screen: a steady trickle when calm, a flurry in storms
  const rate = SRC.length ? Math.min(60, (11 + 26 * w + (storm ? 20 : 0)) * Math.min(1, SRC.length / 8)) : 0;
  leafAcc += rate * rdt;
  while (leafAcc >= 1 && LEAF.length < 150) { leafAcc--; const t = SRC[Math.floor(Math.random() * SRC.length)], cols = LCOLS[t[3]] || LCOLS.tree;
    const x = t[0] + (Math.random() - .5) * 2 * t[4], y = t[1] + (Math.random() - .5) * 10;
    LEAF.push({ x, g: t[2] + Math.random() * 3, z: t[2] - y, vx: dir * (6 + 40 * w) * (.6 + Math.random() * .8), ph: Math.random() * 6.28, c: cols[Math.floor(Math.random() * cols.length)], fall: 4 + Math.random() * 5 }); }
  if (leafAcc > 1) leafAcc = 1;
  for (let i = LEAF.length - 1; i >= 0; i--) { const l = LEAF[i];
    const gust = w * Math.pow(Math.max(0, Math.sin(l.x * .013 + l.g * .004 - time * (1 + w) * dir)), 3);
    l.x += (l.vx + Math.sin(time * 3.2 + l.ph) * (6 + 6 * w) + dir * gust * 40) * rdt;
    l.g += (Math.sin(time * 2.1 + l.ph) * 3 + w * 4) * rdt;             // drifting across the ground plane too
    l.z += (-l.fall * (1 - .6 * w) + Math.sin(time * 4 + l.ph) * 4 + gust * 22) * rdt;   // flutter, and gusts lift it
    if (l.z <= 0) { if (LITTER.length < 220 && tAt(l.x, l.g) >= 3) LITTER.push({ x: Math.round(l.x), y: Math.round(l.g), c: l.c, t: time, life: 8 + Math.random() * 8 }); LEAF.splice(i, 1); continue; }
    if (l.x < camX - 60 || l.x > camX + VW + 60 || l.g < camY - 60 || l.g > camY + VH + 80 || l.z > 90) { LEAF.splice(i, 1); continue; }
    const X = Math.round(l.x + ox), Y = Math.round(l.g - l.z + oy), flip = Math.sin(time * 9 + l.ph);
    // a tumbling leaf: wide when flat, thin when edge-on, with a dark underside
    ctx.fillStyle = 'rgba(43,42,51,.7)';
    if (flip > .3) { ctx.fillRect(X - 1, Y, 1, 2); ctx.fillRect(X + 3, Y, 1, 2); ctx.fillRect(X, Y + 2, 3, 1); ctx.fillStyle = l.c; ctx.fillRect(X, Y, 3, 2); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(X, Y, 2, 1); }
    else if (flip < -.3) { ctx.fillRect(X + 1, Y - 1, 1, 3); ctx.fillStyle = l.c; ctx.fillRect(X, Y - 1, 1, 3); }
    else { ctx.fillRect(X, Y + 1, 2, 1); ctx.fillStyle = l.c; ctx.fillRect(X, Y, 2, 1); }
    // its little shadow on the ground below, so height reads
    ctx.fillStyle = 'rgba(43,42,51,.18)'; ctx.fillRect(Math.round(l.x + ox), Math.round(l.g + oy), 2, 1);
  }
}
// fallen leaves lying on the ground, drawn under everything
function drawLitter() {
  for (let i = LITTER.length - 1; i >= 0; i--) { const q = LITTER[i], a = 1 - (time - q.t) / q.life; if (a <= 0) { LITTER.splice(i, 1); continue; } if (!vis(q.x, q.y)) continue;
    ctx.globalAlpha = Math.min(1, a * 2) * .85; ctx.fillStyle = 'rgba(43,42,51,.35)'; ctx.fillRect(q.x, q.y + 1, 2, 1); ctx.fillStyle = q.c; ctx.fillRect(q.x, q.y, 2, 1); }
  ctx.globalAlpha = 1;
}
XT.leaves = () => ({ air: LEAF.length, ground: LITTER.length, src: SRC.length, cam: [camX, camY, VW, VH], s: LEAF.slice(0, 4).map(l => [Math.round(l.x - camX), Math.round(l.g - l.z - camY), Math.round(l.z)]) });
function wxHud(night) {
  const w = wxState(); if (!w || G.p.layer !== 0 || w.amt < .35) return;
  if (night && G.x.night !== 'normal') return;
  let tag = WX[w.k].tag; if (!tag) return; if (wxNow().snow && (w.k === 'rain' || w.k === 'storm')) tag = w.k === 'storm' ? 'BLIZZARD' : 'SNOW';
  $('ptext').textContent += ' · ' + tag;
}
XT.wx = (k, amt = 1) => { const w = wxState(); w.k = w.tk = k; w.amt = amt; w.T = 999; }; XT.wxNow = () => ({ ...wxNow() }); XT.strike = () => strike(); XT.wxState = () => wxState();
// ---- trees, palms and grass bend with the wind ----
// A gentle sway in calm weather, stronger lean and gusts when it is windy, and hard bending in storms.
// The sprite is sheared about its base so trunks stay planted and the tops move; cast shadows follow.
const RMOT = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
function swayOff(x, y) {
  const o = wxNow(), w = Math.max(0, Math.min(1, (o.wind - .12) / .88)), dir = o.dir || 1, ph = hash(x | 0, (y | 0) + 31) * 6.283;
  const gust = Math.pow(Math.max(0, Math.sin(x * .013 + y * .004 - time * (1 + w) * dir)), 3);   // gust fronts sweep across the island
  const osc = Math.sin(time * (1.3 + 2.2 * w) + ph) + .35 * Math.sin(time * (3.1 + 2 * w) + ph * 2.3);
  return (dir * w * 1.4 + osc * (.7 + 1.3 * w) + dir * gust * (.4 + 2 * w)) * (RMOT.matches ? .35 : 1);
}
function swayAt(k, x, y, flex) {
  const s = S[k], X = Math.round(x + s.o.ox), Y = Math.round(y + s.o.oy), W = wSway(k, x, y), h = W ? W.h : s.o.h; let off = swayOff(x, y) * flex * Math.min(1.4, h / 24);
  // grass and bushes bend away when you walk through them
  if (flex >= 1.5 || k === 'berry') { const p = G.p, dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy * 1.6); if (d < 14 && p.layer === 0) off += Math.sign(dx || 1) * (14 - d) / 14 * 4; }
  const draw = () => W ? wAt(k, x, y) : ctx.drawImage(s.img, X, Y);
  if (Math.abs(off) < .3) { draw(); return; }
  const k2 = off / h, Y0 = W ? W.y0 : Y + h;
  ctx.save(); ctx.transform(1, 0, -k2, 1, k2 * Y0, 0); draw(); ctx.restore();
}
XT.swayOff = (x, y) => swayOff(x, y);

// ---- x_i_water.js ----
// ================= water: reflections, ripples, caustics, foam, wakes, footprints =================
// Every 256px chunk gets three cached masks (open water, shallows, surf). Each frame they are laid
// out for the screen and used to: tint the water with the colour of the sky, play animated caustics
// over the shallows, make the surf shimmer, and mirror nearby trees, people, boats and zombies in the
// water and in rain puddles, wobbling with ripples. Moving through water leaves rings and wakes.
const WMC = new Map(); let WMB = 0;
function maskChunk(cx, cy) {
  const key = cx * 4096 + cy; let m = WMC.get(key);
  if (m) { WMC.delete(key); WMC.set(key, m); return m; }
  if (WMB-- <= 0) return null;   // build at most one new mask a frame
  const x0 = cx * CHK, y0 = cy * CHK, ims = [0, 0, 0].map(() => new ImageData(CHK, CHK)), has = [0, 0, 0];
  for (let y = 0; y < CHK; y++) for (let x = 0; x < CHK; x++) {
    const X = x0 + x, Y = y0 + y, t = tAt(X, Y), p = (y * CHK + x) * 4 + 3;
    if (t <= 1 && !dockAt(X, Y)) { ims[0].data[p] = 255; has[0] = 1; if (t === 1) { ims[1].data[p] = 255; has[1] = 1; } }
    else if (t === 2) { ims[2].data[p] = 255; has[2] = 1; }
  }
  m = ims.map((im, i) => { if (!has[i]) return null; const c = document.createElement('canvas'); c.width = c.height = CHK; c.getContext('2d').putImageData(im, 0, 0); return c; });
  WMC.set(key, m); if (WMC.size > 48) WMC.delete(WMC.keys().next().value);
  return m;
}
const PUD = [];   // rain puddles on screen this frame (world x, y, radius)
let WM = null, SM = null, FM = null, TM = null, RF = null, RF2 = null, CAUS = null, FOAMN = null;
function scr(c) { if (!c || c.width !== VW || c.height !== VH) { c = document.createElement('canvas'); c.width = VW; c.height = VH; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; return c; }
// animated caustic flipbook: tileable Voronoi edges, the cell points circle so the light net wobbles
function causticFrames() {
  if (CAUS) return CAUS; const N = 48, F = 8, pts = [];
  for (let i = 0; i < 9; i++) pts.push([Math.random() * N, Math.random() * N, 2 + Math.random() * 3, Math.random() * 6.28]);
  CAUS = [];
  for (let f = 0; f < F; f++) {
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), a = f / F * 6.283;
    const P = pts.map(([x, y, r, ph]) => [x + Math.cos(a + ph) * r, y + Math.sin(a + ph) * r]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let d1 = 1e9, d2 = 1e9;
      for (const [px0, py0] of P) for (let ox = -N; ox <= N; ox += N) for (let oy = -N; oy <= N; oy += N) { const d = Math.hypot(x - px0 - ox, y - py0 - oy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      const e = d2 - d1, v = e < 1 ? 255 : e < 2.2 ? 110 : 0, p = (y * N + x) * 4;
      im.data[p] = 225; im.data[p + 1] = 248; im.data[p + 2] = 255; im.data[p + 3] = v;
    }
    g.putImageData(im, 0, 0); CAUS.push(c);
  }
  return CAUS;
}
// soft moving noise that makes surf brighten in travelling patches
function foamNoise() {
  if (FOAMN) return FOAMN; const N = 96, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  for (let i = 0; i < 14; i++) { const x = Math.random() * N, y = Math.random() * N, r = 10 + Math.random() * 22;
    for (const [dx, dy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } }
  return FOAMN = c;
}
// sky colour by time of day and weather, reflected by all water
function skyOnWater(sun) {
  const o = wxNow(), out = [];
  if (G.phase === 'night' || G.dark > .7) return out;
  const day = 1 - G.dark;
  if (sun) {
    if (sun.low < .7) out.push(['screen', `rgba(185,228,255,${.16 * (1 - sun.low) * day * (1 - o.oc)})`]);
    if (sun.low > .4) out.push(['soft-light', `rgba(255,160,95,${.55 * (sun.low - .4) / .6 * day * (1 - .7 * o.oc)})`]);
  }
  if (G.phase === 'dawn') out.push(['soft-light', `rgba(255,150,190,${.4 * day})`]);
  if (o.oc > .05) out.push(['multiply', `rgba(140,150,168,${.45 * o.oc})`]);
  return out;
}
let MKEY = '', MHAS = [0, 0, 0], CA = null, CKEY = '', FO = null, FKEY = '', RB = null;
function waterBegin(ox, oy, sun) {
  WMB = 1;
  const c0 = Math.floor(camX / CHK), c1 = Math.floor((camX + VW) / CHK), r0 = Math.floor(camY / CHK), r1 = Math.floor((camY + VH) / CHK), ms = [];
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) { const m = maskChunk(cx, cy); if (m) ms.push([m, cx * CHK + ox, cy * CHK + oy]); }
  const w = wxState(), key = `${ox},${oy},${ms.length},${PUD.length},${PUD.length ? Math.round(((w && w.wet) || 0) * 24) : 0},${ctx.canvas.width}x${ctx.canvas.height}`;
  // the screen masks only change when the camera moves or puddles grow
  if (key !== MKEY) { MKEY = key; WM = scr(WM); SM = scr(SM); FM = scr(FM);
    const wg = WM.getContext('2d'), sg = SM.getContext('2d'), fg = FM.getContext('2d'); let hw = 0, hs = 0, hf = 0;
    for (const [m, X, Y] of ms) { if (m[0]) { wg.drawImage(m[0], X, Y); hw = 1; } if (m[1]) { sg.drawImage(m[1], X, Y); hs = 1; } if (m[2]) { fg.drawImage(m[2], X, Y); hf = 1; } }
    if (PUD.length) { wg.fillStyle = '#000'; for (const q of PUD) { wg.beginPath(); wg.ellipse(q.x + ox + .5, q.y + oy + .5, q.r, q.r * .45, 0, 0, 6.283); wg.fill(); } hw = 1; }
    MHAS = [hw, hs, hf]; }
  const [hw, hs, hf] = MHAS;
  if (!hw && !hf) return false;
  ctx.save(); ctx.setTransform(RS, 0, 0, RS, 0, 0);
  const day = (1 - G.dark), o = wxNow();
  // the sky's colour on the water
  if (hw && !OFF('sky')) for (const [op, col] of skyOnWater(sun)) { TM = scr(TM); const tg = TM.getContext('2d'); tg.drawImage(WM, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = col; tg.fillRect(0, 0, TM.width, TM.height); ctx.globalCompositeOperation = op; ctx.drawImage(TM, 0, 0); }
  ctx.globalCompositeOperation = 'source-over';
  // caustics dancing on the sandy bottom of the shallows (re-rendered at the flipbook's 7 fps)
  if (hs && day > .05 && !OFF('caus')) { const F = causticFrames(), fi = Math.floor(time * 7) % F.length, dr = Math.floor(time * 2), ck = MKEY + '|' + fi + '|' + dr;
    if (ck !== CKEY) { CKEY = ck; CA = scr(CA); const tg = CA.getContext('2d'); tg.drawImage(SM, 0, 0); tg.globalCompositeOperation = 'source-in';
      const pt = tg.createPattern(F[fi], 'repeat'); pt.setTransform(new DOMMatrix().translate(ox + dr, oy + Math.floor(dr / 2))); tg.fillStyle = pt; tg.fillRect(0, 0, CA.width, CA.height); }
    ctx.globalAlpha = .3 * day * (1 - .75 * o.oc); ctx.drawImage(CA, 0, 0); ctx.globalAlpha = 1; }
  // surf brightening in patches that roll along the shore (re-rendered 10 times a second)
  if (hf && !OFF('foam')) { const ft = Math.floor(time * 10), fk = MKEY + '|' + ft;
    if (fk !== FKEY) { FKEY = fk; FO = scr(FO); const tg = FO.getContext('2d'), tq = ft / 10; tg.drawImage(FM, 0, 0); tg.drawImage(FM, 0, Math.round(Math.sin(tq * 1.3))); tg.globalCompositeOperation = 'source-in';
      const pt = tg.createPattern(foamNoise(), 'repeat'); pt.setTransform(new DOMMatrix().translate(Math.round(ox + tq * 9), Math.round(oy + tq * 4))); tg.fillStyle = pt; tg.fillRect(0, 0, FO.width, FO.height); }
    ctx.globalAlpha = .75 * (.55 + .45 * Math.sin(time * 1.3)); ctx.drawImage(FO, 0, 0); ctx.globalAlpha = 1; }
  ctx.restore();
  RF = scr(RF); RB = null;
  return hw;
}
// mirror a sprite below its base when there is water (or a puddle) under it
function nearPuddle(x, y, w, h) { for (const q of PUD) if (Math.abs(q.x - x) < q.r + w / 2 && q.y > y - 2 && q.y < y + h) return true; return false; }
function refCast(img, x, y, M, Y0, wx, wy, w, h) {
  if (!(tAt(wx, wy + 3) <= 1 || tAt(wx, wy + h * .45) <= 1 || tAt(wx, wy + h * .9) <= 1 || tAt(wx - w * .45, wy + 4) <= 1 || tAt(wx + w * .45, wy + 4) <= 1 || (PUD.length && nearPuddle(wx, wy, w, h)))) return;
  const g = RF.getContext('2d'); g.setTransform(M.a, M.b, M.c, M.d, M.e, M.f); g.transform(1, 0, 0, -1, 0, 2 * Y0); g.drawImage(img, x, y);
  // remember the area touched so only those rows are rippled
  const xs = M.a * x + M.c * Y0 + M.e, ys = M.d * Y0 + M.f, b = [xs - 10, ys - 3, xs + w * Math.abs(M.a) + 10, ys + h * Math.abs(M.d) + 4];
  RB = RB ? [Math.min(RB[0], b[0]), Math.min(RB[1], b[1]), Math.max(RB[2], b[2]), Math.max(RB[3], b[3])] : b;
}
function refComposite(ox, oy, sun) {
  if (!RB || OFF('refl')) return;
  const o = wxNow(), amp = .9 + o.rain * 1.2 + (o.wind - .12) * .8, H = RF.height, W = RF.width;
  const x0 = Math.max(0, Math.floor(RB[0])), x1 = Math.min(W, Math.ceil(RB[2])), y0 = Math.max(0, Math.floor(RB[1]) & ~1), y1 = Math.min(H, Math.ceil(RB[3])), bw = x1 - x0, bh = y1 - y0;
  if (bw <= 0 || bh <= 0) return;
  RF2 = scr(RF2); const g = RF2.getContext('2d');
  // ripples: shift each pair of rows sideways by a travelling wave
  for (let y = y0; y < y1; y += 2) { const wy = y - oy, off = Math.round(Math.sin(wy * .33 + time * 2.4) * amp + Math.sin(wy * .09 - time * 1.1) * amp * .6); g.drawImage(RF, x0, y, bw, 2, x0 + off, y, bw, 2); }
  g.globalCompositeOperation = 'destination-in'; g.drawImage(WM, x0 - 4, y0, bw + 8, bh, x0 - 4, y0, bw + 8, bh);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(28,78,118,.38)'; g.fillRect(x0 - 4, y0, bw + 8, bh);
  ctx.save(); ctx.setTransform(RS, 0, 0, RS, 0, 0); ctx.globalAlpha = (sun ? .4 + .16 * sun.low : .45) * (1 - .35 * o.oc); ctx.drawImage(RF2, x0 - 4, y0, bw + 8, bh, x0 - 4, y0, bw + 8, bh); ctx.restore();
}
// ---- rings, wakes, jumping fish and footprints ----
const RIPS = [], WAKE = [], PRINTS = [], FISH = []; let stepT = 0, printD = 0, lastPX = 0, lastPY = 0, fishT = 3, wakeT = 0, wadeT = 0;
function ring(x, y, big) { if (RIPS.length < 90) RIPS.push({ x, y, t: 0, big }); }
function updateWater(dt) {
  const p = G.p; updateLead(dt); if (G.visit) return;
  const moved = Math.hypot(p.x - lastPX, p.y - lastPY); lastPX = p.x; lastPY = p.y;
  for (const r of RIPS) r.t += dt; for (let i = RIPS.length - 1; i >= 0; i--) if (RIPS[i].t > (RIPS[i].big ? 1.1 : .75)) RIPS.splice(i, 1);
  for (const w of WAKE) { w.t += dt; w.x += w.vx * dt; w.y += w.vy * dt; w.vx *= .96; w.vy *= .96; } for (let i = WAKE.length - 1; i >= 0; i--) if (WAKE[i].t > 1.2) WAKE.splice(i, 1);
  for (const f of FISH) f.t += dt; for (let i = FISH.length - 1; i >= 0; i--) if (FISH[i].t > .8) FISH.splice(i, 1);
  if (p.layer === 1 && p.moving > 0 && moved < 40 && (stepT -= dt) <= 0) { stepT = .3; stepSnd('stone'); }
  if (p.layer !== 0 || moved > 40) return;
  const t = tAt(p.x, p.y);
  if (p.boat && moved > .05 && (wakeT -= dt) <= 0) { wakeT = .05; const bx = p.x - p.face * 8, by = p.y + 1;
    for (const s of [-1, 1]) if (WAKE.length < 160) WAKE.push({ x: bx, y: by + s, vx: -p.face * 6 + (Math.random() - .5) * 4, vy: s * (8 + Math.random() * 6), t: 0 }); if (Math.random() < .3) ring(bx, by, 1); }
  else if (!p.boat && t <= 2 && !dockAt(p.x, p.y) && p.moving > 0 && (wadeT -= dt) <= 0) { wadeT = .22; ring(p.x, p.y, 0); }
  for (const z of G.zs) if (z.layer === 0 && !z.under && vis(z.x, z.y) && tAt(z.x, z.y) <= 1) { z._rip = (z._rip || Math.random()) - dt; if (z._rip <= 0) { z._rip = .45 + Math.random() * .3; ring(z.x, z.y, 0); } }
  if (G.boat && vis(G.boat.x, G.boat.y) && Math.random() < dt * .8) ring(G.boat.x + (Math.random() - .5) * 10, G.boat.y + 1, 0);
  // a fish jumps now and then
  if ((fishT -= dt) <= 0) { fishT = 2.5 + Math.random() * 4;
    for (let i = 0; i < 8; i++) { const x = camX + Math.random() * VW, y = camY + Math.random() * VH; if (tAt(x, y) === 0 && tAt(x + 10, y) === 0 && Math.hypot(x - p.x, y - p.y) > 20) { FISH.push({ x, y, t: 0, d: Math.random() < .5 ? -1 : 1 }); ring(x, y, 1); break; } } }
  // footprints in sand, snow and mud
  printD += p.boat ? 0 : moved;
  if (printD > 6 && !p.boat) { printD = 0; const o = wxNow(), sand = t === 4 || t === 3, mud = t === 5 && o.wet > .3;
    if (sand || o.snow && t >= 4 || mud) { const side = (PRINTS.length % 2) ? 1 : -1, nx = -p.fy, ny = p.fx; PRINTS.push({ x: Math.round(p.x + nx * side * 1.5), y: Math.round(p.y + ny * side * 1.5), t: time, c: o.snow ? 's' : mud ? 'm' : 'd' }); if (PRINTS.length > 180) PRINTS.shift(); } }
  // footsteps: a short burst of filtered noise that sounds different on each surface
  if (!p.boat && p.moving > 0 && (stepT -= dt) <= 0) { stepT = .3; stepSnd(p.layer === 1 ? 'stone' : dockAt(p.x, p.y) ? 'wood' : t <= 2 ? 'water' : wxNow().snow && t >= 4 ? 'snow' : t >= 3 && t <= 4 ? 'sand' : kindAt(p.x, p.y) === 'iron' ? 'stone' : seasonK() === 'autumn' && t === 5 ? 'leaf' : 'grass'); }
}
function stepSnd(kind) {
  if (!ac || muted || !SET.sfx || !running || paused) return;
  try {
    const P = { sand: [2600, 1.2, .022, .06], grass: [1500, 1, .016, .05], water: [800, 1.6, .04, .13], wood: [320, 4, .05, .05], stone: [1900, 3, .02, .04], snow: [3400, .8, .024, .09], leaf: [3800, .5, .02, .08] }[kind];
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf(); f.type = 'bandpass'; f.frequency.value = P[0] * (.88 + Math.random() * .24); f.Q.value = P[1];
    g.gain.setValueAtTime(P[2] * SET.sfx, t); g.gain.exponentialRampToValueAtTime(.0001, t + P[3]);
    s.connect(f).connect(g).connect(ac.destination); s.start(t, Math.random() * 1.5); s.stop(t + P[3] + .02);
  } catch (e) {}
}
// drawn on the ground layer, before anything stands on it
function waterGround() {
  const day = 1 - G.dark;
  for (const q of PRINTS) { const a = 1 - (time - q.t) / 25; if (a <= 0 || !vis(q.x, q.y)) continue;
    ctx.fillStyle = q.c === 's' ? `rgba(120,140,175,${.5 * a})` : q.c === 'm' ? `rgba(60,48,40,${.35 * a})` : `rgba(120,88,58,${.4 * a})`; ctx.fillRect(q.x, q.y, 2, 1); }
  ctx.lineWidth = 1;
  for (const r of RIPS) { if (!vis(r.x, r.y)) continue; const L = r.big ? 1.1 : .75, k = r.t / L, rad = 1.5 + k * (r.big ? 11 : 7);
    ctx.strokeStyle = `rgba(235,248,255,${.55 * (1 - k)})`; ctx.beginPath(); ctx.ellipse(Math.round(r.x) + .5, Math.round(r.y) + .5, rad, rad * .45, 0, 0, 6.283); ctx.stroke(); }
  for (const w of WAKE) { if (tAt(w.x, w.y) > 2) continue; ctx.fillStyle = `rgba(238,249,251,${.8 * (1 - w.t / 1.2)})`; ctx.fillRect(Math.round(w.x), Math.round(w.y), 1, 1); }
  for (const f of FISH) { const k = f.t / .8, x = f.x + f.d * k * 10, y = f.y - Math.sin(k * Math.PI) * 9; if (k > .95 && !f.sp) { f.sp = 1; ring(x, f.y, 1); }
    ctx.fillStyle = '#9fb6c6'; ctx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); ctx.fillStyle = '#dbe8f0'; ctx.fillRect(Math.round(x) + (f.d > 0 ? 1 : -1), Math.round(y) - 1, 1, 1); }
}
// moonlight and starlight glitter on the sea at night (drawn after the darkness so it shows)
function nightSparkles() {
  if (G.p.layer !== 0 || G.dark < .5 || iced()) return; const o = wxNow(); if (o.oc > .7) return;
  const st = 7, x0 = Math.floor(camX / st) * st, y0 = Math.floor(camY / st) * st, thr = .022 * (1 - o.oc) * G.dark, tb = Math.floor(time * 2);
  for (let y = y0; y < camY + VH; y += st) for (let x = x0; x < camX + VW; x += st) {
    if (tAt(x, y) > 1) continue; const h = hash(x * 5 + tb * 37 + Math.floor(hash(x, y) * 3), y - tb * 13); if (h > thr) continue;
    ctx.fillStyle = h < thr * .3 ? 'rgba(235,242,255,.85)' : 'rgba(170,195,240,.6)'; ctx.fillRect(Math.round(x - camX + hash(y, x) * st), Math.round(y - camY + hash(x + 3, y) * st), 1, 1);
  }
}
XT.water = () => ({ masks: WMC.size, rips: RIPS.length, prints: PRINTS.length, wake: WAKE.length, pud: PUD.length });

// ---- x_j_post.js ----
// ================= rim light, bloom, eye adaptation, heat shimmer and camera feel =================
// Rim light: in the golden hours the sun-facing edge of every sprite catches warm light (backlit
// leaves, glowing outlines), and at night people and zombies near a fire get an orange edge on
// the side facing the flames. Bloom: bright things (fire, lanterns, glints, lightning) glow softly.
// Eye adaptation: stepping out of a cave dazzles, climbing down takes a moment to see.
// Heat shimmer: the air wobbles above fires and lava. Camera: leads a little ahead of where you walk.
const RIM = new Map();
function rimOf(img, side, col) {
  let m = RIM.get(img); if (!m) { m = {}; RIM.set(img, m); } const key = side + col; if (m[key]) return m[key];
  const w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0); let src; try { src = g.getImageData(0, 0, w, h); } catch (e) { g.clearRect(0, 0, w, h); m[key] = c; return c; } const out = g.createImageData(w, h), D = src.data, O = out.data;
  const [r, gg, b] = col.split(',').map(Number), A = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : D[(y * w + x) * 4 + 3];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!A(x, y)) continue; const edge = !A(x + side, y), top = !A(x, y - 1);
    if (edge || top && !A(x + side, y - 1)) { const p = (y * w + x) * 4; O[p] = r; O[p + 1] = gg; O[p + 2] = b; O[p + 3] = edge ? 255 : 150; } }
  g.clearRect(0, 0, w, h); g.putImageData(out, 0, 0); m[key] = c; return c;
}
const PDI = CanvasRenderingContext2D.prototype.drawImage; let SHMC = null;
let RIMS = null;
function rimState() {
  if (!SET.shadows || G.p.layer !== 0) return null;
  const sun = sunState(), r = { sun: null, fires: [] };
  if (sun && sun.low > .3 && sun.clear > .35) r.sun = { side: sun.gx < 0 ? 1 : -1, a: Math.min(.75, (sun.low - .3) / .7 * sun.clear * (1 - G.dark) * .9) };
  if (G.dark > .3) for (const L of shadowLights()) if (L[2] < 200) r.fires.push(L);
  return r.sun || r.fires.length ? r : null;
}
function rimDraw(img, x, y) {
  const w = img.width, h = img.height; if (h < 6 || w > 90 || NOSH.has(img) || ctx.globalAlpha < .7) return;
  const R = RIMS, a0 = ctx.globalAlpha;
  if (R.sun) { ctx.globalAlpha = R.sun.a; PDI.call(ctx, rimOf(img, R.sun.side, '255,214,150'), x, y); }
  if (R.fires.length) { const M = worldM(), wx = M.a * (x + w / 2) + M.c * (y + h) + M.e + camX, wy = M.b * (x + w / 2) + M.d * (y + h) + M.f + camY;
    for (const [lx, ly, rr, a] of R.fires) { const d = Math.hypot(wx - lx, wy - ly); if (d < 6 || d > rr * .8) continue;
      ctx.globalAlpha = Math.min(.9, a * 1.8 * (1 - d / (rr * .8))); PDI.call(ctx, rimOf(img, lx > wx ? 1 : -1, '255,170,90'), x, y); break; } }
  ctx.globalAlpha = a0;
}
// the sorted world pass, with rim light added to each sprite as it is drawn
function drawSorted(L) {
  L.sort((a, b) => a[0] - b[0]);
  RIMS = OFF('rim') ? null : rimState(); if (!RIMS || !NOSH) { for (const f of L) f[1](); return; }
  ctx.drawImage = function (img, x, y) { PDI.apply(ctx, arguments); if (arguments.length === 3) rimDraw(img, x, y); };
  try { for (const f of L) f[1](); } finally { delete ctx.drawImage; }
}
// dappled tree shadows: sunlight leaks through gaps in the leaves
const FOLIAGE = ['tree', 'bigtree', 'palm', 'palm2', 'palm3', 'berry', 'snowtree', 'ashtree', 'ghosttree', 'jtree', 'bananatree', 'windtree'];
let FOLS = null;
function dapple(img, c) {
  if (!FOLS) FOLS = new Set(FOLIAGE.filter(k => S[k]).map(k => S[k].img)); if (!FOLS.has(img)) return;
  const g = c.getContext('2d'), w = c.width, h = c.height;
  for (let y = 1; y < h * .7; y++) for (let x = 1; x < w - 1; x++) if (hash(x * 13 + y * 3, y * 7 + x + 5) < .11) g.clearRect(x, y, (hash(x, y) < .4 ? 2 : 1), 1);
}
// ---- post: after the darkness, so glows and flashes show at night ----
let BLF = 0, BL1 = null, BL2 = null, ADAPT = { layer: 0, t: 9, dir: 0 }, postLast = 0;
function bloom() {
  if (!SET.shadows) return; const cv = ctx.canvas, W = cv.width, H = cv.height, w1 = Math.max(1, Math.ceil(VW / 4)), h1 = Math.max(1, Math.ceil(VH / 4));
  const k = G.p.layer === 1 ? .35 : .5 * G.dark + .4 * wxFlashI(); if (k < .12) return;   // daylight bloom is too faint to be worth it
  if (!BL1 || BL1.width !== w1 || BL1.height !== h1) { BL1 = document.createElement('canvas'); BL1.width = w1; BL1.height = h1; BL2 = document.createElement('canvas'); BL2.width = Math.ceil(w1 / 2); BL2.height = Math.ceil(h1 / 2); }
  const g1 = BL1.getContext('2d'), g2 = BL2.getContext('2d');
  if ((BLF ^= 1) || !BL2._ok) { BL2._ok = 1;
  g1.imageSmoothingEnabled = true; g1.globalCompositeOperation = 'copy'; g1.drawImage(cv, 0, 0, w1, h1);
  // raise to the 8th power so only the brightest colours survive
  g1.globalCompositeOperation = 'multiply'; g1.drawImage(BL1, 0, 0); g1.drawImage(BL1, 0, 0); g1.drawImage(BL1, 0, 0);
  g2.imageSmoothingEnabled = true; g2.globalCompositeOperation = 'copy'; g2.drawImage(BL1, 0, 0, BL2.width, BL2.height); }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = Math.min(1, k); ctx.drawImage(BL2, 0, 0, W, H); ctx.globalAlpha = Math.min(1, k * .6); ctx.drawImage(BL1, 0, 0, W, H);
  ctx.restore(); ctx.imageSmoothingEnabled = false;
}
function shimmer() {
  if (!SET.shadows || G.p.layer !== 0) return; const cv = ctx.canvas, src = [];
  const add = (x, y, w, h) => { if (src.length < 5 && vis(x, y, 20)) src.push([x, y, w, h]); };
  add(FIRE.x, FIRE.y - 4, 22, 26);
  for (const b of G.builds) if (b.layer === 0 && b.kind === 'bonfire') add(b.x + 8, b.y + 2, 24, 28);
  if (G.x && (G.x.final || G.x.won)) add(PYRE.x, PYRE.y - 12, 26, 32);
  if (G.isle > 0 && ISLES[G.isle].kind === 'iron') for (const l of LAVA) add(l.x, l.y, l.r * 2.4, 24);
  for (const [sx, sy, w0, h0] of src) { const w = Math.round(w0), h = Math.round(h0), x0 = Math.round(sx - w / 2 - camX), y0 = Math.round(sy - h - camY);
    if (x0 < 1 || y0 < 0 || x0 + w >= VW - 1 || y0 + h >= VH) continue;
    // copy the patch once, then lay its rows back down with small sideways wobbles
    const W = w * RS, H = h * RS; if (!SHMC || SHMC.width < W || SHMC.height < H) { SHMC = document.createElement('canvas'); SHMC.width = Math.max(64, W); SHMC.height = Math.max(64, H); }
    const sg = SHMC.getContext('2d'); sg.clearRect(0, 0, W, H); sg.drawImage(cv, x0 * RS, y0 * RS, W, H, 0, 0, W, H);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let r = 0; r < H; r++) { const k = 1 - r / H, off = Math.round(Math.sin(time * 11 + (r / RS) * .8 + sx) * .9 * (.35 + k * .65)) * RS; if (off) PDI.call(ctx, SHMC, 0, r, W, 1, x0 * RS + off, y0 * RS + r, W, 1); }
    ctx.restore(); }
}
function adaptation() {
  const L = G.p.layer, dt = Math.max(0, Math.min(.1, time - postLast)); postLast = time;
  if (L !== ADAPT.layer) { ADAPT = { layer: L, t: 0, dir: L === 0 ? 1 : -1 }; }
  ADAPT.t += dt; const d = ADAPT.dir ? (ADAPT.dir > 0 ? 1.5 : 1.2) : 0; if (!ADAPT.dir || ADAPT.t > d) return;
  const k = 1 - ADAPT.t / d, e = k * k * (ADAPT.dir > 0 ? .8 : .7) * (ADAPT.dir > 0 ? (1 - G.dark * .8) : 1);
  ctx.save(); ctx.fillStyle = ADAPT.dir > 0 ? `rgba(255,250,235,${e})` : `rgba(4,3,8,${e})`; ctx.fillRect(0, 0, VW, VH); ctx.restore();
}
const FXOFF = {}; XT.fxoff = FXOFF;
// automatic quality: if frames start running late, switch off the costliest effects a tier at a
// time; when there is plenty of headroom again, bring them back
const QUAL = { tier: (navigator.hardwareConcurrency || 8) <= 4 || matchMedia('(pointer:coarse)').matches ? 1 : 0, ema: 16.7, cost: 2, last: 0, bad: 0, good: 0 }, QT = { bloom: 1, shimmer: 1, caus: 1, foam: 2, rim: 2, refl: 2, pts: 2, sky: 3, sunl: 3, shadow: 3, water: 3 };
const QNAME = ['Full', 'High', 'Medium', 'Low'];
const OFF = k => !!FXOFF[k] || QUAL.tier >= (QT[k] || 9);
function qualityTick(renderMs) {
  if (SET.qual !== 'auto' && SET.qual != null && QNAME[+SET.qual]) { QUAL.tier = +SET.qual; return; }
  const now = performance.now(), d = now - QUAL.last; QUAL.last = now; if (!running || paused || d <= 0 || d > 120) return;
  QUAL.ema += (d - QUAL.ema) * .05; QUAL.cost += (renderMs - QUAL.cost) * .05;
  if (QUAL.ema > 21.5 && SET.shadows) { QUAL.bad += d; QUAL.good = 0; if (QUAL.bad > (QUAL.tier ? 2000 : 1200) && QUAL.tier < 3) { QUAL.tier++; QUAL.bad = 0; QUAL.ema = 16.7; } }
  else if (QUAL.ema < 18 && QUAL.cost < 5) { QUAL.good += d; QUAL.bad = 0; if (QUAL.good > 10000 && QUAL.tier > 0) { QUAL.tier--; QUAL.good = 0; } }
  else { QUAL.bad = Math.max(0, QUAL.bad - d * .5); QUAL.good = 0; }
}
XT.qual = () => ({ ...QUAL }); const PROF = { n: 0, sh: 0, draw: 0, atm: 0, post: 0, all: 0 }; XT.prof = () => { const o = {}; for (const k in PROF) o[k] = k === 'n' ? PROF.n : +(PROF[k] / Math.max(1, PROF.n)).toFixed(2); for (const k in PROF) PROF[k] = 0; return o; };
function postFx() { if (!G) return; if (!OFF('shimmer')) shimmer(); nightSparkles(); if (!OFF('bloom')) bloom(); adaptation(); }
// ---- camera leads ahead of where you are walking or sailing ----
const LEAD = { x: 0, y: 0 };
function updateLead(dt) {
  const p = G.p, mv = p.moving > .15 && !G.build, k = p.boat ? 26 : 14, tx = mv ? p.fx * k : 0, ty = mv ? p.fy * k * .75 : 0, s = Math.min(1, dt * (mv ? 1.8 : 1.2));
  LEAD.x += (tx - LEAD.x) * s; LEAD.y += (ty - LEAD.y) * s;
}
XT.lead = () => ({ ...LEAD }); XT.rim = () => !!rimState();

// ---- x_k_farm.js ----
// ================= farming, cooking and hunger =================
// Crops: carrots (no seeds needed), corn, pumpkins and herbs. Seeds come from crates, traders and harvests.
// Dry soil grows slowly; rain or a watering can keeps it wet. Meals are cooked at the camp fire or a bonfire.
const CROPS = {
  carrot: { n: 'Carrots', t: 18, give: { food: 2 } },
  corn: { n: 'Corn', t: 30, give: { corn: 3 }, seed: 'seed_corn', back: [1, .5] },
  pumpkin: { n: 'Pumpkin', t: 44, give: { pumpkin: 1 }, seed: 'seed_pumpkin', back: [1, .6] },
  herb: { n: 'Herbs', t: 24, give: { herb: 2 }, seed: 'seed_herb', back: [1, .4] },
};
const WET = 200; // seconds a watered bed stays wet
// crop art drawn over the soil bed (12×11), stage 1 sprout, 2 growing, 3 ripe
const CROPP = {
  corn: [['.....', '..g..', '.gGg.'], ['..g..', '.gGg.', 'gGgGg', '.gGg.', '..G..'], ['.y.y.', 'gyGyg', 'GyGyG', '.gGg.', 'gGgGg', '..G..']],
  pumpkin: [['.g.g.', '..G..'], ['g.g.g', '.gGg.', 'gGgGg'], ['..G..', '.ooo.', 'oyooo', 'ooooo', '.ooo.']],
  herb: [['.g.', 'gGg'], ['.p.p.', 'gpgpg', '.gGg.'], ['p.p.p', 'PpPpP', 'gpgpg', 'gGgGg']],
};
const CROPI = {};
for (const k in CROPP) CROPI[k] = CROPP[k].map(r => pat(r));
// item icons
const FARMI = {
  corn: ['..g...', '.yyg..', 'yyyyg.', 'yyyyg.', '.yyyg.', '..yg..', '..g...'],
  pumpkin: ['...G...', '..ooo..', '.ooyoo.', 'oooyooo', 'oooyooo', '.ooooo.'],
  herb: ['.p.p.', 'pgpgp', '.ggg.', 'g.G.g', '..G..'],
  seed_corn: ['.....', '.y.y.', '..y..', '.y.y.', '.....', 'lllll', 'bbbbb'],
  seed_pumpkin: ['.....', '.e.e.', '..e..', '.e.e.', '.....', 'lllll', 'bbbbb'],
  seed_herb: ['.....', '.k.k.', '..k..', '.k.k.', '.....', 'lllll', 'bbbbb'],
  can: ['..ssss.', '.s....s', 'SSSSS.s', 'SBBBS..', 'SBBBSSS', 'SSSSS..'],
  meal_roast: ['.......', '.ooroo.', 'oroooro', 'wwwwwww', '.wwwww.'],
  meal_bread: ['.lllll.', 'lttttll', 'ltytytl', 'llllllb', '.bbbbb.'],
  meal_soup: ['..w.w..', '.w.w...', 'kkkkkkk', 'kooyook', '.kooook.', '..kkk..'],
  meal_tea: ['..w.w..', '.......', 'SSSSS..', 'SgggSSS', 'SgggS.S', '.SSS.S.'],
  meal_curry: ['.......', 'ywwwwwy', 'wyoyoyw', 'wooyoow', '.wwwww.'],
  meal_feast: ['..r.y..', '.oyoroy', 'ooooooo', 'wwwwwww', 'bbbbbbb'],
};
for (const k in FARMI) { const c = pat(FARMI[k]); PIU['f_' + k] = c.toDataURL(); }
const FOODS = {
  food: { h: 12, hp: 1 }, coconut: { h: 20, hp: 2 },
  corn: { h: 8, hp: 0 }, pumpkin: { h: 10, hp: 0 }, herb: { h: 3, hp: 1 },
  meal_roast: { h: 32, hp: 1, n: 'Roast carrots', d: 'Fills you up a bit and heals 1 heart' },
  meal_bread: { h: 50, hp: 1, n: 'Corn bread', d: 'Fills half your belly. Heals 1 heart' },
  meal_soup: { h: 60, hp: 2, buff: 'warm', n: 'Pumpkin soup', d: 'Heals 2 hearts. Warm: frost and spit can\'t slow you for 3 minutes' },
  meal_tea: { h: 12, hp: 3, n: 'Herb tea', d: 'Heals 3 hearts' },
  meal_curry: { h: 80, hp: 2, buff: 'spicy', n: 'Coconut curry', d: 'Heals 2 hearts. Spicy: +1 damage for 3 minutes' },
  meal_feast: { h: 100, hp: 99, buff: 'fed', n: 'Harbor feast', d: 'Full belly, full heal, heals your whole camp. Well fed: move faster for 3 minutes' },
};
const BUFFN = { warm: 'Warm', spicy: 'Spicy', fed: 'Well fed' };
const RECIPES = [
  ['meal_roast', { food: 2 }], ['meal_bread', { corn: 2, food: 1 }], ['meal_tea', { herb: 2 }],
  ['meal_soup', { pumpkin: 1, food: 1 }], ['meal_curry', { coconut: 2, corn: 1, herb: 1 }], ['meal_feast', { pumpkin: 1, corn: 2, food: 2, herb: 1 }],
];
Object.assign(ITEMDEF, {
  corn: { n: 'Corn', d: 'A crop. Cook it at the fire, or eat it raw', ic: PIU.f_corn }, pumpkin: { n: 'Pumpkin', d: 'A crop for soups and feasts', ic: PIU.f_pumpkin },
  herb: { n: 'Herbs', d: 'Healing leaves. Brew tea at the fire', ic: PIU.f_herb },
  seed_corn: { n: 'Corn seeds', d: 'Pick them in your hotbar, then plant in an empty farm bed', ic: PIU.f_seed_corn },
  seed_pumpkin: { n: 'Pumpkin seeds', d: 'Pick them in your hotbar, then plant in an empty farm bed', ic: PIU.f_seed_pumpkin },
  seed_herb: { n: 'Herb seeds', d: 'Pick them in your hotbar, then plant in an empty farm bed', ic: PIU.f_seed_herb },
});
for (const [k] of RECIPES) ITEMDEF[k] = { n: FOODS[k].n, d: 'Use to eat. ' + FOODS[k].d, ic: PIU['f_' + k] };
for (const k of ['corn', 'pumpkin', 'herb', 'seed_corn', 'seed_pumpkin', 'seed_herb', ...RECIPES.map(r => r[0])]) { IC[k] = ITEMDEF[k].ic; RNAME[k] = ITEMDEF[k].n.toLowerCase(); }
for (const k in XRES) if (!IC[k]) { IC[k] = ITEMDEF[k].ic; RNAME[k] = RNAME[k] || XRES[k][0].toLowerCase(); }
TOOLS.splice(TOOLS.findIndex(t => t.id === 'lantern') + 1, 0, { id: 'can', name: 'Watering can', d: 'Water dry crop beds so they grow at full speed', cost: { wood: 2, scrap: 1 }, spr: 't_can' });
PIU.t_can = PIU.f_can; TOOLIMG.can = PIU.f_can;
TRADES.push([{ coins: 6 }, { seed_corn: 2 }], [{ coins: 8 }, { seed_pumpkin: 2 }], [{ coins: 5 }, { seed_herb: 2 }], [{ wood: 5 }, { seed_corn: 1, seed_herb: 1 }]);

// ---- crop beds ----
function growCells(dt) {
  const rain = wxNow().rain > .2 && G.p.layer === 0;
  for (const c of G.cells) {
    if (rain) c.wet = WET; else if (c.wet > 0) c.wet = Math.max(0, c.wet - dt * seasonDry());
    if (c.st > 0 && c.st < 3) { const C = CROPS[c.crop || 'carrot']; c.g += dt * (G.relics.seed ? 2 : 1) * (c.wet > 0 ? 1 : .45) * seasonGrow(c.crop || 'carrot'); if (c.g > C.t) { c.st++; c.g = 0; } }
  }
}
function drawCell(c) {
  const k = c.crop || 'carrot';
  if (k === 'carrot') at('cell' + c.st, c.x, c.y); else { at('cell0', c.x, c.y); if (c.st > 0 && !wPivot('crop_' + k + c.st, c.x + 6, c.y + 5)) { const im = CROPI[k][c.st - 1]; ctx.drawImage(im, Math.round(c.x + 6 - im.width / 2), Math.round(c.y + 8 - im.height)); } }
  if (c.wet > 0) { ctx.fillStyle = 'rgba(40,30,60,.18)'; ctx.fillRect(c.x + 1, c.y + 8, 10, 2); }
  else if (c.st > 0 && c.st < 3 && Math.floor(time * 1.5) % 2) { ctx.fillStyle = '#e3c47f'; ctx.fillRect(c.x + 2, c.y + 9, 1, 1); ctx.fillRect(c.x + 8, c.y + 8, 1, 1); }
}
function harvest(c, who) {
  const C = CROPS[c.crop || 'carrot'], g = { ...C.give };
  if (G.x.buffs?.fed && !who) for (const k in g) g[k]++;
  if (SE().harvest && rand() < SE().harvest) for (const k in C.give) g[k] = (g[k] || 0) + 1;
  if (C.seed) { g[C.seed] = C.back[0] + (rand() < C.back[1] ? 1 : 0); }
  if (!C.seed && rand() < .12) g[pickOne(['seed_corn', 'seed_herb'])] = 1;
  const t = gain(g); burst(c.x + 6, c.y + 4, c.crop === 'pumpkin' ? '#ff9a2e' : '#ffd24a', 6); c.st = 0; c.g = 0; c.crop = null;
  sfx(700, .1, 'triangle', .06, 300);
  G.x.harvests = (G.x.harvests || 0) + 1; coopCell(c); return t;
}
function plant(c, k) {
  const C = CROPS[k]; if (C.seed) invRemove(C.seed, 1);
  c.crop = k === 'carrot' ? null : k; c.st = 1; c.g = 0;
  burst(c.x + 6, c.y + 5, '#4fa04a', 4, 15); sfx(500, .06, 'triangle', .05); coopCell(c);
}
function seedPick() { const q = G.inv[G.sel]; if (q && q.id.startsWith('seed_')) return q.id.slice(5); for (const k of ['corn', 'pumpkin', 'herb']) if (invCount('seed_' + k) && G.x.plantPref === k) return k; return 'carrot'; }
function cellContext(c, night) {
  const C = CROPS[c.crop || 'carrot'];
  if (c.st === 3) return { t: `Harvest ${C.n.toLowerCase()}`, fn: () => toast(harvest(c)) };
  if (c.st > 0 && !(c.wet > 0) && G.tools.can) return { t: `Water the ${C.n.toLowerCase()}`, fn: () => { c.wet = WET; for (let k = 0; k < 8; k++) G.parts.push({ x: c.x + 2 + rand() * 8, y: c.y + 1, vx: (rand() - .5) * 8, vy: 10 + rand() * 10, life: .35, col: '#7fe0f0', layer: 0 }); sfx(900, .12, 'sine', .03, -500); G.x.waters = (G.x.waters || 0) + 1; coopCell(c); } };
  if (c.st === 0 && !night) { const k = seedPick(); return { t: `Plant ${CROPS[k].n.toLowerCase()}${k === 'carrot' && ['corn', 'pumpkin', 'herb'].some(s => invCount('seed_' + s)) ? ' (pick seeds in your hotbar for others)' : ''}`, fn: () => plant(c, k) }; }
  if (c.st > 0) return { t: `${C.n} growing${c.wet > 0 ? '' : G.tools.can ? '' : ' · dry: water speeds it up'}`, fn: attack };
  return null;
}
function farmerTend(mb, c) {
  mb.cd = 2;
  if (c.st === 3) { const C = CROPS[c.crop || 'carrot'], keep = c.crop; harvest(c, mb); if (keep && invCount(C.seed)) plant(c, keep); else plant(c, 'carrot'); return; }
  if (c.st === 0) { plant(c, 'carrot'); return; }
  c.wet = WET; burst(c.x + 6, c.y + 4, '#7fe0f0', 4, 10);
}
const farmerWants = c => c.st === 3 || c.st === 0 || (c.st > 0 && !(c.wet > 0));

// ---- hunger ----
function updateHunger(dt) {
  const x = G.x, p = G.p; if (G.visit) return;
  if (x.food == null) x.food = 80;
  const before = x.food, drain = (G.phase === 'day' ? .19 : .24) * (p.boat ? .7 : 1) * seasonHunger() * restHunger();
  x.food = Math.max(0, x.food - drain * dt);
  if (before >= 25 && x.food < 25) { toast('You\'re getting hungry. Eat (F) or cook something at the camp fire'); tip('hunger'); }
  if (before > 0 && x.food <= 0) toast('Starving! You move slower until you eat');
  // well fed bodies heal on their own; hungry ones don't
  if (x.food >= 45 && p.hp < p.max && time - (x.lastHurt || -99) > 8 && !x.dead) { x.regT = (x.regT || 0) + dt * (x.food >= 80 ? 1.4 : 1); if (x.regT >= 28) { x.regT = 0; p.hp = Math.min(p.max, p.hp + 1); burst(p.x, p.y - 8, '#ff8fb1', 4, 10); } } else if (x.food < 45) x.regT = 0;
  for (const k in x.buffs || {}) { x.buffs[k] -= dt; if (x.buffs[k] <= 0) { delete x.buffs[k]; toast(`${BUFFN[k]} wore off`); } }
}
const hungerSpeed = () => (G.x.food <= 0 ? .85 : 1) * (G.x.buffs?.fed > 0 ? 1.2 : 1);
function eatThing(k) {
  const F = FOODS[k], x = G.x, p = G.p; if (!F) return false;
  if (x.food >= 97 && p.hp >= p.max) { toast('You are full'); return true; }
  invRemove(k, 1); x.food = Math.min(100, (x.food ?? 80) + F.h); p.hp = Math.min(p.max, p.hp + F.hp);
  if (F.buff) { x.buffs = x.buffs || {}; x.buffs[F.buff] = 180; }
  if (k === 'meal_feast') { for (const m of G.members) m.hp = m.max; x.feasts = (x.feasts || 0) + 1; }
  x.meals = (x.meals || 0) + (k.startsWith('meal_') ? 1 : 0);
  sfx(700, .1, 'triangle', .05, 200); sfx(900, .08, 'triangle', .03, 150); burst(p.x, p.y - 8, '#ff9b3d', 6, 15);
  toast(`${iname(k)}: belly ${Math.round(x.food)}%${F.hp ? ` · +${F.hp >= 99 ? 'all' : F.hp} heart${F.hp === 1 ? '' : 's'}` : ''}${F.buff ? ` · ${BUFFN[F.buff]}!` : ''}`);
  return true;
}
// ---- cooking ----
function openCook(rest) {
  openPanel('Cooking fire', () => `<p>Cook meals from your crops. Meals fill your belly much more than raw food, and some give a boost for 3 minutes. Belly: <b>${Math.round(G.x.food)}%</b>${Object.keys(G.x.buffs || {}).length ? ' · ' + Object.keys(G.x.buffs).map(k => BUFFN[k]).join(', ') : ''}</p>`
    + RECIPES.map(([k, cost]) => `<div class="rec"><div class="pic"><img src="${PIU['f_' + k]}" alt=""></div><div><b>${esc(FOODS[k].n)} (${invCount(k)})</b><small>${esc(FOODS[k].d)} · fills ${FOODS[k].h >= 100 ? 'all' : FOODS[k].h + '%'}</small>${costHTML(cost)}</div><div class="row"><button class="btn" data-ck="${k}" ${has(cost) ? '' : 'disabled'}>Cook</button>${invCount(k) ? `<button class="btn" data-et="${k}">Eat</button>` : ''}</div></div>`).join('')
    + (rest ? `<div class="row"><button class="btn" data-rest="1">Rest until dark</button></div>` : '')
    + `<p class="fine">Crops: plant corn, pumpkin and herb seeds in farm beds. Seeds come from crates, traders and every harvest.</p>`, B => {
    B.querySelectorAll('[data-ck]').forEach(b => b.onclick = () => { const r = RECIPES.find(q => q[0] === b.dataset.ck); if (!has(r[1])) return; pay(r[1]); give(r[0], 1); G.x.cooked = (G.x.cooked || 0) + 1; sfx(400, .08, 'square', .04, 300); setTimeout(() => sfx(800, .1, 'triangle', .04, 200), 90); burst(FIRE.x, FIRE.y - 6, '#ffd24a', 8, 20); refreshPanel(); });
    B.querySelectorAll('[data-et]').forEach(b => b.onclick = () => { eatThing(b.dataset.et); refreshPanel(); });
    B.querySelectorAll('[data-rest]').forEach(b => b.onclick = () => { closeMenu(); G.t = Math.max(G.t, G.dayLen - 4); toast('Night is coming...'); });
  });
}
function cookContext() {
  const p = G.p; if (p.layer !== 0) return null;
  if (Math.hypot(p.x - FIRE.x, p.y - FIRE.y) < 13) return { t: G.phase === 'day' ? 'Cook or rest' : 'Cook', fn: () => openCook(G.phase === 'day') };
  let bf = null; buildGrid.query(p.x - 20, p.y - 20, p.x + 20, p.y + 20, b => { if (b.kind === 'bonfire' && Math.hypot(b.x + 8 - p.x, b.y + 12 - p.y) < 14) bf = b; });
  return bf ? { t: 'Cook at the bonfire', fn: () => openCook(false) } : null;
}
// ---- HUD: belly bar ----
{
  const tr = $('tr'), h = el('div', { class: 'panel', id: 'belly', role: 'img', 'aria-label': 'Belly' });
  $('crew') ? $('crew').after(h) : tr.insertBefore(h, $('phase'));
  h.innerHTML = `<img class="ico" src="${PIU.f_meal_roast}" alt=""><span class="bar"><i></i></span><em></em>`;
}
function bellyHud() {
  const x = G.x, b = $('belly'); if (!x || x.food == null) return;
  const v = Math.round(x.food), bf = Object.keys(x.buffs || {}).map(k => BUFFN[k]).join(' · '), k = v + bf;
  if (b.dataset.k === k) return; b.dataset.k = k;
  b.querySelector('i').style.width = v + '%'; b.classList.toggle('hungry', v < 25); b.classList.toggle('starving', v <= 0);
  b.querySelector('em').textContent = bf; b.setAttribute('aria-label', `Belly ${v}%${v < 25 ? ', hungry' : ''}${bf ? '. ' + bf : ''}`);
}
XT.farm = () => ({ cells: G.cells.map(c => [c.crop || 'carrot', c.st, Math.round(c.g), Math.round(c.wet || 0)]), food: G.x.food, buffs: { ...G.x.buffs } });
XT.cook = k => { const r = RECIPES.find(q => q[0] === k); if (r && has(r[1])) { pay(r[1]); give(k, 1); return true; } return false; };
XT.eat = k => eatThing(k); XT.openCook = () => openCook(true);
XT.cellCtx = i => { const c = G.cells[i]; G.p.x = c.x + 6; G.p.y = c.y + 12; return context().t; };

// ---- x_l_defence.js ----
// ================= base defence: floodlights, barbed wire, scrap turrets =================
const DEFP = {
  flood: pat(['.SSSSS.', 'SwwwwwS', 'SwyyywS', '.SSSSS.', '...k...', '...s...', '...s...', '...s...', '...s...', '...s...', '..sss..', '.sssss.']),
  floodOn: pat(['.SSSSS.', 'SwwwwwS', 'SwwwwwS', '.SSSSS.', '...k...', '...s...', '...s...', '...s...', '...s...', '...s...', '..sss..', '.sssss.']),
  wire: pat(['b.s.s.s.b', 'bsSsSsSsb', 'b.s.s.s.b', 'bsSsSsSsb', 'b.......b']),
  turret: pat(['....ssssss....', '...sSSSSSSs...', '..sSddddddSs..', '..sdkkkkkkds..', '..sSddddddSs..', '...ssssssss...', '.oyoyoyoyoyoy.', '.ssssssssssss.', '.sSSSSSSSSSSs.', '.llllllllllll.', '.lbbbbbbbbbbl.']),
};
regS('flood', DEFP.flood, -3, -11); regS('floodOn', DEFP.floodOn, -3, -11); regS('wire', DEFP.wire, 0, 0); regS('turret', DEFP.turret, 1, 2);
BUILDS.splice(BUILDS.findIndex(b => b.id === 'tower') + 1, 0,
  { id: 'wire', name: 'Barbed wire', d: 'Zombies crossing it slow right down and get scratched. Wears out', cost: { fiber: 3, scrap: 1 }, w: 8, h: 8, spr: 'wire' },
  { id: 'flood', name: 'Floodlight', d: 'Bright light at night. Zombies in its beam are dazzled and slow', cost: { wood: 3, scrap: 3, stone: 2 }, w: 8, h: 8, spr: 'flood' },
  { id: 'turret', name: 'Scrap turret', d: 'Fires fast at zombies in range. Load it with scrap (Space)', cost: { wood: 6, stone: 4, scrap: 8 }, w: 16, h: 16, spr: 'turret' });
const TAMMO = 40, FLOODR = 58;
function turretAim(b) { return b.aim ?? -Math.PI / 2; }
function xDrawBuild(b, L) {
  if (b.kind === 'wire') L.push([b.y + 1, () => { at('wire', b.x - 1, b.y + 2); if (b.hp < 6) { ctx.fillStyle = 'rgba(43,42,51,.35)'; ctx.fillRect(b.x + 1, b.y + 3, 2, 1); } }]);
  else if (b.kind === 'flood') L.push([b.y + 8, () => { const on = G.phase !== 'day' || G.dark > .3; at(on ? 'floodOn' : 'flood', b.x + 1, b.y + 6); }]);
  else if (b.kind === 'turret') L.push([b.y + 14, () => {
    at('turret', b.x, b.y + 3); const cx = b.x + 8, cy = b.y + 8, a = turretAim(b), r = 9 - (b.kick > 0 ? 2 : 0), ux = Math.cos(a), uy = Math.sin(a) * .75;
    ctx.fillStyle = '#2b2a33'; for (let i = 0; i <= r; i++) ctx.fillRect(Math.round(cx + ux * i) - 1, Math.round(cy + uy * i) - 1, 3, 3);
    ctx.fillStyle = '#8d8a99'; for (let i = 1; i < r; i++) ctx.fillRect(Math.round(cx + ux * i), Math.round(cy + uy * i), 1, 1);
    ctx.fillStyle = '#b0adbb'; ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 2, 2);
    if (b.kick > .05) { ctx.fillStyle = '#ffd24a'; ctx.fillRect(Math.round(cx + ux * (r + 2)) - 1, Math.round(cy + uy * (r + 2)) - 1, 2, 2); px(cx + ux * (r + 4), cy + uy * (r + 4), '#ffffff'); }
    const am = b.ammo ?? TAMMO; ctx.fillStyle = '#2b2a33'; ctx.fillRect(b.x + 2, b.y + 15, 12, 3); ctx.fillStyle = am > 8 ? '#9cc47f' : '#e5484d'; ctx.fillRect(b.x + 3, b.y + 16, Math.round(10 * am / TAMMO), 1);
    if (am <= 0 && Math.floor(time * 2) % 2) at('b_ex', b.x + 3, b.y - 14);
  }]);
  else ranchDrawBuild(b, L);
}
function defLights(lights, fl) {
  for (const b of G.builds) if (b.layer === 0 && b.kind === 'flood' && Math.abs(b.x - G.p.x) < 320 && Math.abs(b.y - G.p.y) < 260) lights.push([b.x + 4, b.y + 2, FLOODR + 6 + fl * .5, 'white']);
}
// zombie slowdown and wire damage, worked out once a frame for every nearby zombie
function updateDefence(dt) {
  if (coopGuest()) return;
  const p = G.p, night = G.phase !== 'day' || G.dark > .3;
  for (const z of G.zs) {
    z.slowF = 1; if (z.layer !== 0 || z.boss) continue;
    if (Math.abs(z.x - p.x) > 520 && Math.abs(z.x - FIRE.x) > 400) continue;
    buildGrid.query(z.x - FLOODR, z.y - FLOODR, z.x + FLOODR, z.y + FLOODR, b => {
      if (b.layer !== 0 || b.hp <= 0) return;
      if (b.kind === 'wire' && inR(b, z.x, z.y)) { z.slowF *= .4; z.wireT = (z.wireT ?? .6) - dt; if (z.wireT <= 0) { z.wireT = 1.4; b.hp--; hurtZombie(z, 1, 0, 0, 1, 0); if (b.hp <= 0) toast('Some barbed wire snapped'); } }
      else if (b.kind === 'flood' && night && Math.hypot(b.x + 4 - z.x, b.y + 2 - z.y) < FLOODR) { z.slowF *= z.type === 'ghost' ? .4 : .62; if (rand() < dt * 1.5 && z.layer === p.layer) G.parts.push({ x: z.x + (rand() - .5) * 6, y: z.y - 15, vx: 0, vy: -6, life: .3, col: '#fff6c2', layer: 0 }); }
    });
  }
  for (const b of G.builds) if (b.kind === 'turret') {
    if (b.ammo == null) b.ammo = TAMMO; b.kick = Math.max(0, (b.kick || 0) - dt); b.cd = (b.cd || 0) - dt;
    if (b.cd > 0 || b.ammo <= 0) continue;
    const cx = b.x + 8, cy = b.y + 6, z = nearest(G.zs, cx, cy, 86, o => [o.x, o.y - 5], o => o.layer === 0 && o.hp > 0 && !o.under);
    if (!z) continue;
    b.cd = .42; b.ammo--; b.kick = .1; b.aim = Math.atan2(z.y - 5 - cy, z.x - cx);
    G.arrows.push({ x: cx + Math.cos(b.aim) * 8, y: cy + Math.sin(b.aim) * 6, z, life: 1, bullet: 1 });
    if (p.layer === 0 && Math.hypot(cx - p.x, cy - p.y) < 170) sfx(1300, .03, 'square', .025, -900);
    if (b.ammo === 0 && Math.hypot(cx - p.x, cy - p.y) < 300) toast('A turret is out of ammo. Load it with scrap');
  }
}
function defContext() {
  const p = G.p; if (p.layer !== 0 || p.boat) return null; let r = null;
  buildGrid.query(p.x - 22, p.y - 22, p.x + 22, p.y + 22, b => { if (r) return;
    if (b.kind === 'turret' && (b.ammo ?? TAMMO) < TAMMO && Math.hypot(b.x + 8 - p.x, b.y + 14 - p.y) < 14) r = G.res.scrap >= 2 ? { t: `Load turret (2 scrap) · ${b.ammo} shots`, fn: () => { G.res.scrap -= 2; b.ammo = TAMMO; sfx(500, .06, 'square', .04, 300); setTimeout(() => sfx(700, .05, 'square', .04), 80); burst(b.x + 8, b.y + 4, '#b0adbb', 6, 20); G.x.loads = (G.x.loads || 0) + 1; } } : { t: 'Turret needs 2 scrap to load', fn: attack };
    else if (b.kind === 'spikes' && b.hp < 10 && Math.hypot(b.x + 4 - p.x, b.y + 6 - p.y) < 11) r = G.res.wood > 0 ? { t: 'Sharpen spikes (1 wood)', fn: () => { G.res.wood--; b.hp = 10; burst(b.x + 4, b.y + 4, '#e8a865', 5); sfx(300, .07); } } : null;
    else if (b.kind === 'wire' && b.hp < 12 && Math.hypot(b.x + 4 - p.x, b.y + 6 - p.y) < 11) r = G.res.fiber > 0 ? { t: 'Mend wire (1 fiber)', fn: () => { G.res.fiber--; b.hp = 12; burst(b.x + 4, b.y + 4, '#b0adbb', 5); sfx(600, .05, 'square', .03); } } : null;
  });
  return r;
}
const buildHP = k => k === 'spikes' ? 10 : k === 'wire' ? 12 : 30;
XT.defence = () => G.builds.filter(b => ['wire', 'flood', 'turret'].includes(b.kind)).map(b => ({ k: b.kind, hp: b.hp, ammo: b.ammo }));
XT.placeAt = (id, x, y) => { const B = BUILDS.find(b => b.id === id), o = { kind: id, x, y, w: B.w, h: B.h, layer: 0, hp: buildHP(id), cd: 0, ht: 0 }; G.builds.push(o); buildGrid.add(o, x, y, x + B.w - 1, y + B.h - 1); return o; };

// ---- x_m_pad.js ----
// ================= game controllers (standard gamepad layout) =================
// In the world: left stick moves, right stick aims, Ⓐ act, Ⓑ back, Ⓧ use item, Ⓨ ability, LB/RB hotbar,
// LT dig, RT attack, D-pad: ↑ bag, ↓ craft, ← build, → eat, Start pause, View map, R3 bandage.
// Menus: D-pad or left stick moves between buttons, Ⓐ picks, Ⓑ goes back, LB/RB switch tabs, LT/RT flip pages.
let INPUT = matchMedia('(hover:none) and (pointer:coarse)').matches ? 'touch' : 'kb';
const PAD = { dx: 0, dy: 0, prev: [], rep: 0, dir: null, held: {}, on: false };
const PADMAP = { on: false, x: 0, y: 0 };
function setInput(m) {
  if (INPUT === m) return; INPUT = m; document.body.classList.toggle('pad', m === 'pad');
  const a = $('act'); if (a) a.dataset.k = ''; if (G && G.x) coachHud(true);
}
addEventListener('keydown', e => { if (!e.isTrusted) return; setInput('kb'); }, true);
addEventListener('pointerdown', e => setInput(e.pointerType === 'mouse' ? 'kb' : 'touch'), true);
addEventListener('gamepadconnected', () => { PAD.on = true; setInput('pad'); if (G && running) { toast('Controller connected'); tip('pad'); } });
addEventListener('gamepaddisconnected', () => { PAD.on = false; PAD.dx = PAD.dy = 0; });
const actKey = () => INPUT === 'pad' ? 'Ⓐ' : INPUT === 'touch' || document.body.classList.contains('touch') && INPUT !== 'kb' ? 'A' : keyName(bindOf('act'));
const dz = (x, y, d = .22) => { const m = Math.hypot(x, y); if (m < d) return [0, 0]; const k = Math.min(1, (m - d) / (1 - d)) / m; return [x * k, y * k]; };
function key(k, down) { const o = { key: k, bubbles: true, cancelable: true }; (document.activeElement || document.body).dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', o)); }
function holdKey(k, on) { if (!!PAD.held[k] === !!on) return; PAD.held[k] = on; key(k, on); }
const visibleEl = e => e && !e.hidden && e.offsetParent !== null;
// which piece of UI is in front right now
function padLayer() {
  if (window.Rally && Rally.isOpen) return visibleEl($('rmenu')) ? $('rmenu') : 'race';
  if (window.Casino && Casino.isOpen) return $('casino');
  for (const id of ['lvlup', 'intro', 'tour', 'arcpick', 'saves', 'coopov', 'settings', 'board', 'win', 'dead', 'talk', 'menu', 'paused', 'title', 'login']) { const e = $(id); if (e && !e.hidden) return e; }
  return null;
}
function focusables(root) { return [...root.querySelectorAll('button:not([disabled]),input:not([disabled]),select,[tabindex="0"]')].filter(e => e.offsetParent !== null && !e.closest('[hidden]')); }
function navMove(root, dx, dy) {
  const list = focusables(root); if (!list.length) return;
  const cur = document.activeElement; if (!list.includes(cur)) { list[0].focus(); return; }
  if (cur.type === 'range' && dx) { cur.value = +cur.value + dx * (+cur.step || .05); cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); return; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bs = 1e9;
  for (const e of list) { if (e === cur) continue; const q = e.getBoundingClientRect(), ex = q.left + q.width / 2 - cx, ey = q.top + q.height / 2 - cy;
    const along = ex * dx + ey * dy, side = Math.abs(ex * dy - ey * dx); if (along <= 4) continue; const s = along + side * 2.2; if (s < bs) { bs = s; best = e; } }
  if (best) { best.focus(); best.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
}
function tabStep(d) { const tabs = [...document.querySelectorAll('#tabs [role="tab"]')]; if (!tabs.length || $('menu').hidden) return; const i = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'); const n = tabs[(i + d + tabs.length) % tabs.length]; n.click(); setTimeout(() => n.focus?.(), 0); }
function padLoop() {
  requestAnimationFrame(padLoop);
  const gps = navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected) : [];
  const gp = gps[0]; if (!gp) { PAD.dx = PAD.dy = 0; return; }
  const B = gp.buttons.map(b => b.pressed || b.value > .5), prev = PAD.prev; PAD.prev = B;
  const hit = i => B[i] && !prev[i];
  let [lx, ly] = dz(gp.axes[0] || 0, gp.axes[1] || 0); const [rx, ry] = dz(gp.axes[2] || 0, gp.axes[3] || 0, .35);
  if (B.some(Boolean) || lx || ly || rx || ry) setInput('pad');
  if (INPUT !== 'pad') { PAD.dx = PAD.dy = 0; return; }
  // a direction from the D-pad or the stick, with key repeat for menus
  let dx = (B[15] ? 1 : 0) - (B[14] ? 1 : 0), dy = (B[13] ? 1 : 0) - (B[12] ? 1 : 0);
  if (!dx && !dy && Math.hypot(lx, ly) > .55) { if (Math.abs(lx) > Math.abs(ly)) dx = Math.sign(lx); else dy = Math.sign(ly); }
  const dk = dx || dy ? dx + ',' + dy : null, now = performance.now(); let step = false;
  if (dk !== PAD.dir) { PAD.dir = dk; PAD.rep = now + 380; step = !!dk; } else if (dk && now > PAD.rep) { PAD.rep = now + 130; step = true; }
  const layer = window.Dustline && Dustline.isOpen ? (Dustline.menu || 'race') : padLayer();
  if (layer === 'race') {
    PAD.dx = PAD.dy = 0;
    holdKey('ArrowLeft', lx < -.3 || B[14]); holdKey('ArrowRight', lx > .3 || B[15]); holdKey('ArrowUp', B[0] || B[7]); holdKey('ArrowDown', B[1] || B[6]); holdKey(' ', B[2] || B[5]);
    if (hit(3)) { key('v', true); key('v', false); } if (hit(9)) key('Escape', true);
    return;
  }
  for (const k in PAD.held) if (PAD.held[k]) holdKey(k, false);
  if (layer) {
    PAD.dx = PAD.dy = 0;
    if (step) navMove(layer, dx, dy);
    if (hit(0)) { const a = document.activeElement; if (a && layer.contains(a) && a !== document.body) a.click(); else focusables(layer)[0]?.focus(); }
    if (hit(1)) { const bx = layer.querySelector('#menuclose,#s_done,#bclose,#wincont,#resume'); if (layer.id === 'talk') { const c = [...layer.querySelectorAll('#topts button')].pop(); c?.click(); } else if (layer.id === 'title' || layer.id === 'login') {} else key('Escape', true); if (layer.id === 'menu' && !$('menu').hidden) bx?.click(); }
    if (hit(4) || hit(5)) { const d = hit(5) ? 1 : -1; if (layer.id !== 'menu' || layer.classList.contains('panel1')) kitPage(d); else tabStep(d); } if (hit(6)) kitPage(-1); if (hit(7)) kitPage(1);
    if (hit(9) && layer.id === 'paused') $('resume').click();
    return;
  }
  if (!running || !G) return;
  const big = $('mapbox').classList.contains('big');
  if (big) {
    PAD.dx = PAD.dy = 0; if (!PADMAP.on) { PADMAP.on = true; PADMAP.x = G.p.x; PADMAP.y = G.p.y; }
    PADMAP.x = Math.max(0, Math.min(WW, PADMAP.x + lx * 1100 / 60)); PADMAP.y = Math.max(0, Math.min(WH, PADMAP.y + ly * 1100 / 60));
    if (hit(0)) pinAt(PADMAP.x, PADMAP.y); if (hit(1) || hit(8)) toggleMap(); return;
  }
  PADMAP.on = false;
  if (paused) return;
  PAD.dx = lx; PAD.dy = ly;
  const p = G.p; if ((rx || ry) && !G.build) { const m = Math.hypot(rx, ry); p.fx = rx / m; p.fy = ry / m; if (Math.abs(rx) > .2) p.face = rx > 0 ? 1 : -1; AIM.pt = performance.now(); AIM.px = p.fx; AIM.py = p.fy; }
  keys[' '] = !!(G.build && B[0]);
  if (hit(0)) actPressed = true;
  if (hit(1) && G.build) stopBuild();
  if (hit(2)) useItem(G.sel);
  if (hit(3)) useAbility();
  if (hit(4) || hit(5)) { const d = hit(5) ? 1 : -1; if (G.build) { const list = availBuilds().concat([DEMOLISH]), i = list.findIndex(b => b.id === G.build.id); enterBuild(list[(i + d + list.length) % list.length].id); } else selSlot((G.sel + d + HOT) % HOT); hudUpdate(); }
  if (hit(6)) dig();
  if (B[7] && !G.build) attack();
  if (hit(9)) togglePause();
  if (hit(8)) toggleMap();
  if (hit(12)) openMenu('bag'); if (hit(13)) openMenu('tools'); if (hit(15)) eat(); if (hit(11)) useBandage();
  if (hit(14)) { if (G.build) stopBuild(); else enterBuild(buildSel); hudUpdate(); }
}
requestAnimationFrame(padLoop);
XT.input = m => setInput(m); XT.pad = () => ({ ...PAD, input: INPUT });

// ---- x_n_dog.js ----
// ================= the dog =================
// A stray waits somewhere on Harbor Isle. Give it food and it follows you: it barks at zombies in the dark,
// bites the ones that get close, and now and then digs up something it sniffed out. It never dies.
const DOGP = {
  a: ['.........l.', '........ltt', 't.......tkt', '.tttttttttk', '.tttwwwtt..', '.t.t..t.t..'],
  b: ['.........l.', '........ltt', 't.......tkt', '.tttttttttk', '.tttwwwtt..', '..t.t..t.t.'],
  sit: ['.......l.', '......ltt', '......tkt', 't...ttttk', '.tttttt..', '.ttwwtt..', '.t.t.tt..'],
  dig: ['...........', '.l.........', 'tttttt.....', '.ttttttl...', '.tttwwttttk', '.t.t..t.t..'],
  lie: ['.............', '..........l..', 't.......lttt.', '.tttttttttkt.', '.ttwwwwttttt.'],
};
const DOGI = {}; for (const k in DOGP) { const c = pat(DOGP[k]); DOGI[k] = [c, flipped(c)]; }
PIU.dog = pat(DOGP.sit).toDataURL();
let DOG = null; // runtime: { x, y, face, mode, t, barkT, biteT, digT, dig, moving }
function dogInit() {
  const x = G.x; DOG = null;
  if (G.visit || G.coop?.guest) return;
  if (!x.dog && !x.dogSpot) { const save = rs; rs = 4242; let q = null; for (let i = 0; i < 40 && !q; i++) { const c = randomLand(-1, 240, 560); if (c && isleAt(c[0], c[1]) === 0) q = c; } rs = save; x.dogSpot = q || [FIRE.x + 260, FIRE.y + 40]; }
  if (x.dog) DOG = { x: G.p.x - 12, y: G.p.y + 4, face: 1, mode: 'follow', t: 0, barkT: 0, biteT: 0, digT: 60 + rand() * 40, moving: 0 };
  else DOG = { x: x.dogSpot[0], y: x.dogSpot[1], face: -1, mode: 'wild', t: 0, barkT: 0, biteT: 0, digT: 0, moving: 0 };
}
const dogName = () => G.x.dog?.name || 'the dog';
function updateDog(dt) {
  if (!DOG || G.visit || DOG.mirror) return; const d = DOG, p = G.p, x = G.x; d.t += dt; d.barkT -= dt; d.biteT -= dt;
  if (d.mode === 'wild') { if (Math.hypot(p.x - d.x, p.y - d.y) < 60 && p.layer === 0 && rand() < dt * .5) { sfx(700, .12, 'sine', .03, 300); d.face = p.x > d.x ? 1 : -1; } return; }
  let tx = p.x - p.face * 12, ty = p.y + 5;
  if (p.layer !== 0) { d.moving = 0; d.mode = 'wait'; return; }
  if (d.mode === 'wait') { d.mode = 'follow'; d.x = p.x - 10; d.y = p.y + 4; }
  if (p.boat) { d.x = p.x - p.face * 4; d.y = p.y; d.moving = 0; return; }
  const night = G.phase !== 'day';
  // a zombie close by: bark, then go for it
  const z = nearest(G.zs, d.x, d.y, night ? 120 : 70, o => [o.x, o.y], o => o.layer === 0 && o.hp > 0 && !o.under && !(o.type === 'creeper' && !o.awake));
  if (z) { const zd = Math.hypot(z.x - d.x, z.y - d.y);
    if (d.barkT <= 0) { d.barkT = 3.5; sfx(420, .06, 'square', .045, -150); setTimeout(() => sfx(400, .06, 'square', .04, -150), 140); d.bark = .8; x.barks = (x.barks || 0) + 1; }
    if (zd < 60 && Math.hypot(p.x - d.x, p.y - d.y) < 90) { tx = z.x - Math.sign(z.x - d.x) * 6; ty = z.y; }
    if (zd < 11 && d.biteT <= 0) { d.biteT = 1.1; hurtZombie(z, 1, z.x - d.x, z.y - d.y, zd || 1, 4); G.zs = G.zs.filter(q => q.hp > 0); d.bite = .2; }
  }
  if (d.bark > 0) d.bark -= dt; if (d.bite > 0) d.bite -= dt;
  // digging for treasure in the daytime
  if (!night && !z && d.mode === 'follow') { d.digT -= dt; if (d.digT <= 0) { d.mode = 'dig'; d.dig = 2.4; d.digT = 80 + rand() * 60; toast(`${dogName()} sniffs at something…`); } }
  if (d.mode === 'dig') { d.moving = 0; d.dig -= dt; if (rand() < dt * 18) G.parts.push({ x: d.x + d.face * 5, y: d.y - 1, vx: (rand() - .5) * 30, vy: -20 - rand() * 20, life: .4, col: rand() < .5 ? '#a8643f' : '#8a4e2b', layer: 0 });
    if (Math.hypot(p.x - d.x, p.y - d.y) > 120) d.mode = 'follow';
    if (d.dig <= 0) { d.mode = 'follow'; dogFind(); } return; }
  const dx = tx - d.x, dy = ty - d.y, dd = Math.hypot(dx, dy);
  if (dd > 300) { d.x = p.x - 10; d.y = p.y + 4; return; }
  if (dd > 6) { const sp = Math.min(dd, (dd > 60 ? 80 : 52) * dt); const nx = d.x + dx / dd * sp, ny = d.y + dy / dd * sp; if (tAt(nx, ny) >= 2) { d.x = nx; d.y = ny; } else { d.x += dx / dd * sp * .3; } if (Math.abs(dx) > 1) d.face = dx > 0 ? 1 : -1; d.moving += dt; } else d.moving = 0;
}
function dogFind() {
  const x = G.x, r = rand(); let g;
  if (r < .05 && !invCount('mapfrag')) g = { mapfrag: 1 }; else if (r < .25) g = { scrap: 1 + (rand() * 2 | 0) }; else if (r < .45) g = { coins: 4 + (rand() * 8 | 0) };
  else if (r < .65) g = { [pickOne(['seed_corn', 'seed_herb', 'seed_pumpkin'])]: 1 }; else if (r < .8) g = { stone: 2 + (rand() * 3 | 0) }; else g = { wood: 2 + (rand() * 3 | 0), fiber: 1 };
  x.dog.dug = (x.dog.dug || 0) + 1; toast(`${dogName()} dug up ${gain(g).replace(/\+/g, '')}!`); sfx(600, .08, 'triangle', .05, 300); burst(DOG.x + DOG.face * 5, DOG.y - 2, '#ffd24a', 6, 20);
}
function dogContext() {
  const d = DOG, p = G.p; if (!d || p.layer !== 0 || p.boat || Math.hypot(p.x - d.x, p.y - d.y) > 13) return null;
  if (d.mode === 'wild') return G.res.food > 0 ? { t: 'Give the dog some food (1 food)', fn: befriend } : { t: 'A hungry stray. Bring it some food', fn: attack };
  return { t: `Pet ${dogName()}`, fn: petDog };
}
function befriend() {
  if (G.res.food < 1) return; G.res.food--; G.x.dog = { name: 'Biscuit', pets: 0, dug: 0, day: G.day }; DOG.mode = 'follow'; DOG.digT = 50;
  for (let k = 0; k < 6; k++) G.parts.push({ x: DOG.x + (rand() - .5) * 8, y: DOG.y - 10, vx: (rand() - .5) * 10, vy: -20, life: .8, col: '#ff8fb1', layer: 0 });
  sfx(600, .08, 'square', .04, 200); setTimeout(() => sfx(760, .08, 'square', .04, 200), 120); jingle();
  banner('Biscuit joins you!', 'A loyal friend. It barks at zombies and digs up treasure. Rename it in the Community tab.'); tip('dog');
}
function petDog() {
  const x = G.x, d = DOG; x.dog.pets = (x.dog.pets || 0) + 1; d.bark = .5; sfx(820, .06, 'triangle', .04, 200);
  for (let k = 0; k < 3; k++) G.parts.push({ x: d.x + (rand() - .5) * 6, y: d.y - 9, vx: (rand() - .5) * 8, vy: -16 - rand() * 8, life: .9, col: '#ff8fb1', layer: 0 });
  if (x.dog.petDay !== G.day) { x.dog.petDay = G.day; if (G.p.hp < G.p.max) { G.p.hp++; toast(`Good dog! ${dogName()} cheers you up: +1 heart`); return; } }
  toast(['Good dog!', `${dogName()} wags its tail`, `${dogName()} rolls over`, 'Who\'s a good dog?'][x.dog.pets % 4]);
}
function drawDog(L) {
  const d = DOG; if (!d || !vis(d.x, d.y) || G.p.layer !== 0 || (G.p.boat && d.mode !== 'wild')) return;
  L.push([d.y, () => {
    const f = d.face < 0 ? 1 : 0, mode = d.mode, k = mode === 'dig' ? 'dig' : mode === 'wild' ? (Math.floor(d.t * .5) % 4 === 0 ? 'lie' : 'sit') : d.moving > 0 ? (Math.floor(d.moving * 9) % 2 ? 'a' : 'b') : 'sit';
    const im = DOGI[k][f], hop = d.bite > 0 ? -2 : 0;
    if (!drawDogV2(d)) { ctx.fillStyle = 'rgba(43,42,51,.22)'; ctx.fillRect(Math.round(d.x - 5), Math.round(d.y - 1), 10, 2);
    ctx.drawImage(im, Math.round(d.x - im.width / 2), Math.round(d.y - im.height + hop)); }
    if (mode === 'wild') at('b_ex', d.x - 5, d.y - 20 - Math.floor(time * 2) % 2);
    if (d.bark > 0) { const bx = Math.round(d.x + d.face * 6), by = Math.round(d.y - 13); ctx.fillStyle = '#2b2a33'; ctx.fillRect(bx - 1, by - 1, 5, 7); ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, 3, 3); ctx.fillRect(bx + 1, by + 4, 1, 1); ctx.fillRect(bx + 1, by, 1, 3); }
    if (G.x.dog && mode !== 'wild' && G.phase !== 'day') { ctx.fillStyle = '#e5484d'; ctx.fillRect(Math.round(d.x - 2 * d.face), Math.round(d.y - 7), 2, 1); }
  }]);
}
function dogLights(lights) { if (DOG && DOG.bark > 0 && G.phase !== 'day') lights.push([DOG.x, DOG.y - 6, 10, 'warm']); }
function dogMini(g) { if (!DOG) return; if (DOG.mode === 'wild' && !G.relics.compass) return; g.fillStyle = '#e8a865'; g.fillRect((DOG.x / MMS | 0) - 1, (DOG.y / MMS | 0) - 1, 2, 2); }
function renameDog() {
  openPanel('Your dog', () => `<p><b>${esc(dogName())}</b> has been with you since day ${G.x.dog.day || 1}. Pets: ${G.x.dog.pets || 0} · Things dug up: ${G.x.dog.dug || 0}.</p>
    <label class="field">New name <input id="dogname" maxlength="14" value="${esc(dogName())}"></label><div class="row"><button class="btn" data-dn="1">Save name</button></div>`, B => {
    B.querySelector('[data-dn]').onclick = () => { const v = B.querySelector('#dogname').value.replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 14); if (v) { G.x.dog.name = v; toast(`Your dog is now called ${v}`); } refreshPanel(); };
  });
}
XT.dog = () => DOG && { ...DOG, friend: G.x.dog, spot: G.x.dogSpot }; XT.dogFind = () => dogFind(); XT.befriend = () => { G.res.food = Math.max(1, G.res.food); DOG.x = G.p.x + 6; DOG.y = G.p.y; befriend(); };

// ---- x_o_meta.js ----
// ================= guided first days, first-time tips, map pins, achievements =================
// two new story steps after the first night: grow food, then cook it
STEPS.splice(5, 0,
  { t: 'Harvest a crop', h: 'The beds by the hut grow carrots. Water them with a watering can (Tools tab) or wait for rain, then harvest when they ripen.', done: () => (G.x.harvests || 0) >= 1, r: { seed_corn: 2, seed_herb: 1 } },
  { t: 'Cook a meal at the camp fire', h: 'Stand at the camp fire and use it (Space or A). Roast carrots need 2 food. Meals fill your belly, and a full belly heals you over time.', done: () => (G.x.cooked || 0) >= 1, r: { seed_pumpkin: 2 } });
const STEPV = 2; // saves from before the two new steps get their place moved forward
// ---- coach card: what to do next, with the right buttons for keyboard, touch or controller ----
const KL = {
  act: ['Space', 'the A button', 'Ⓐ'], craft: ['C', 'the Craft button', 'D-pad ↓'], build: ['B', 'the Build button', 'D-pad ←'], bag: ['I', 'the Bag button', 'D-pad ↑'],
  map: ['M', 'the map', 'the View button'], use: ['E', 'the hotbar slot (tap it twice)', 'Ⓧ'], ability: ['Q', 'the ★ button', 'Ⓨ'], dig: ['G', 'the Dig button', 'LT'], eat: ['F', 'the hotbar slot (tap food twice)', 'D-pad →'],
  move: ['WASD', 'the left side of the screen', 'the left stick'], pause: ['Esc', 'the II button', 'Start'], hot: ['1-5', 'the hotbar', 'LB / RB'],
};
const keyL = k => KL[k] ? KL[k][INPUT === 'pad' ? 2 : INPUT === 'touch' ? 1 : 0] : k;
const fillKeys = s => esc(s).replace(/\{(\w+)\}/g, (_, k) => `<b>${esc(keyL(k))}</b>`);
const GUIDE = [
  'Walk ({move}) to the cracked fence with the hammer bubble and press {act} to fix it. Each fix costs 1 wood.',
  'Walk up to a tree and press {act} to chop it. Trees give 2 wood.',
  'Press {craft} to open crafting. In the Tools tab, craft a pickaxe so you can mine rocks.',
  'Press {build} for builder mode. Pick the torch post and press {act} to place it. Press {build} again to leave.',
  'Night falls soon. Zombies walk out of the sea. Stay inside the fence near the fire and press {act} to fight.',
  'Farm beds are by the hut. Water dry beds, wait for the crop to ripen, then press {act} to harvest.',
  'Go to the camp fire and press {act} to cook. Roast carrots fill your belly so you heal on your own.',
  'Build a tent (2 tents give 2 beds). People with a ! bubble out on the island want to join you.',
  'Press {craft}, Tools tab: a raft needs 16 wood and 8 fiber.',
  'Walk onto the dock and press {act} to launch your raft. Sail into another island\'s beach to land.',
];
const TIPS = {
  night: ['Your first night', 'Zombies come out of the sea at night and head for your fire. Fight at the fence, repair it with {act}, and hold until sunrise.'],
  hunger: ['Getting hungry', 'Your belly bar is low. Eat food ({eat}) or cook a meal at the camp fire. With a full belly you heal on your own.'],
  build: ['Builder mode', 'You vanish and get a cursor. Move it ({move}), place with {act}, switch pieces with {hot}, leave with {build}.'],
  cave: ['Underground', 'It\'s dark down here. Mine walls with a pickaxe, open chests, and climb back up at the ladder hole.'],
  boat: ['Sailing', 'Steer ({move}) to another island and sail into its beach to land. Fishing from a boat catches deep-sea fish.'],
  seed: ['Seeds!', 'Put seeds in your hotbar and pick them, then press {act} at an empty farm bed to plant. Corn, pumpkins and herbs cook into better meals.'],
  member: ['A new member', 'Members work during the day and sleep in tents at night. Feed them: each eats 1 food every morning.'],
  dog: ['A friend', 'The dog follows you, barks at zombies in the dark and digs up things it sniffs out. Press {act} next to it to pet it.'],
  map: ['Map pins', 'Tap or click the big map to drop a pin. Your newest pin shows an arrow on screen. Tap a pin again to remove it.'],
  turret: ['Turrets need ammo', 'Each load of 2 scrap gives 40 shots. Stand by a turret and press {act} to load it.'],
  pad: ['Controller connected', 'Move with the left stick, {act} to act, Ⓑ to go back, Start to pause. Menus: D-pad or stick to move, Ⓐ to pick, LB/RB to switch tabs.'],
  animals: ['Animals', 'Lead it to a henhouse or goat pen (Build menu, after the farm plot). Each morning, collect eggs or milk with {act}. Put out feed for double. Keep pens inside your walls: the dead go for them at night.'],
  coop: ['Playing together', 'Your friend fights at your side. Zombies go for either of you. What your friend gathers goes home with them.'],
};
{
  el('div', { class: 'panel', id: 'coach', hidden: '', role: 'status', html: '<b></b><span></span><button class="btn small" id="coachx" aria-label="Hide tips">Got it</button>' }, $('tl'));
}
let tipQ = [], tipNow = null, tipT = 0;
function tip(k) { const x = G?.x; if (!x || G.visit || SET.tips === false) return; x.tips = x.tips || {}; if (x.tips[k] || tipQ.includes(k) || tipNow === k) return; x.tips[k] = 1; tipQ.push(k); }
$('coachx').onclick = () => { if (tipNow) { tipNow = null; tipT = 0; } else { G.x.guideOff = 1; } coachHud(true); };
function coachHud(force) {
  const c = $('coach'); if (!G || !G.x || !running) { c.hidden = true; return; }
  if (!tipNow && tipQ.length && !paused) { tipNow = tipQ.shift(); tipT = 9; }
  let head = '', body = '';
  if (tipNow) { [head, body] = TIPS[tipNow]; }
  else if (SET.tips !== false && !G.x.guideOff && !G.visit && G.x.q < GUIDE.length && !G.build && !G.x.trial) { head = `Goal ${G.x.q + 1}: ${STEPS[G.x.q].t}`; body = GUIDE[G.x.q]; }
  const k = head + body + INPUT;
  if (!head) { c.hidden = true; c.dataset.k = ''; return; }
  c.hidden = false; if (c.dataset.k === k && !force) return; c.dataset.k = k;
  c.querySelector('b').textContent = head; c.querySelector('span').innerHTML = fillKeys(body); $('coachx').textContent = tipNow ? 'Got it' : 'Hide guide';
}
function updateTips(dt) {
  if (tipNow && (tipT -= dt) <= 0) tipNow = null;
  const p = G.p, x = G.x;
  if (G.phase === 'day' && G.t > G.dayLen - 30 && G.day === 1) tip('night');
  if (G.build) tip('build'); if (p.layer === 1) tip('cave'); if (p.boat) tip('boat');
  if (['seed_corn', 'seed_pumpkin', 'seed_herb'].some(k => invCount(k))) tip('seed');
  if (G.members.length) tip('member');
  if (G.builds.some(b => b.kind === 'turret')) tip('turret');
  if ($('mapbox').classList.contains('big')) tip('map');
}
// arrow toward the current guide target
function guideTarget() {
  const x = G.x, p = G.p; if (p.layer !== 0 || x.guideOff || SET.tips === false || G.visit || x.q >= GUIDE.length) return null;
  const q = x.q;
  if (q === 0) { const w = campWalls().filter(w => w.hp < w.max).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; return w ? wallMid(w) : null; }
  if (q === 1) { let best = null, bd = 1e9; nodeGrid.query(p.x - 260, p.y - 200, p.x + 260, p.y + 200, n => { if (n.k === 'tree' && n.hp > 0) { const d = Math.hypot(n.x - p.x, n.y - p.y); if (d < bd) { bd = d; best = [n.x, n.y + 4]; } } }); return bd > 30 ? best : null; }
  if (q === 4) return G.phase !== 'day' || G.t > G.dayLen - 30 ? [FIRE.x, FIRE.y] : null;
  if (q === 5) { const c = G.cells.find(c => c.st === 3) || G.cells.find(c => c.st > 0 && !(c.wet > 0)) || G.cells[0]; return c ? [c.x + 6, c.y + 6] : null; }
  if (q === 6) return [FIRE.x, FIRE.y];
  if (q === 7) { const n = nearest(G.npcs, p.x, p.y, 900, o => [o.x, o.y], o => o.kind === 'recruit'); return n && beds() > G.members.length ? [n.x, n.y - 10] : null; }
  if (q === 9) return [(DOCK.x0 + DOCK.x1) / 2, DOCK.y0 + 12];
  return guideMore(q);
}
function edgeArrow(tx, ty, col, lab) {
  if (camActive()) { // the same arrow, measured on the screen itself
    const [px, py] = camW2S(tx, ty), M = 14 * SC, w = CAM.fw, h = CAM.fh; if (px > M && px < w - M && py > M * 1.7 && py < h - M) { arrowAt(tx, ty - 14 + Math.round(Math.sin(time * 5) * 2), Math.PI / 2, col); return; }
    const [qx, qy] = camW2S(G.p.x, G.p.y - 6), a = Math.atan2(ty - G.p.y, tx - G.p.x), ux = Math.cos(a), uy = Math.sin(a), k = Math.min((ux > 0 ? w - M - qx : qx - M) / Math.abs(ux || 1e-6), (uy > 0 ? h - M - qy : qy - M) / Math.abs(uy || 1e-6)), [ex, ey] = camS2W(qx + ux * k, qy + uy * k);
    arrowAt(ex, ey, a, col); if (lab) drawNum(Math.round(Math.hypot(tx - G.p.x, ty - G.p.y) / 8), ex - ux * 12, ey - uy * 12 - 3, col); return;
  }
  const sx = tx - camX, sy = ty - camY, m = 14;
  if (sx > m && sx < VW - m && sy > m + 10 && sy < VH - m) { const bob = Math.round(Math.sin(time * 5) * 2); arrowAt(tx, ty - 14 + bob, Math.PI / 2, col); return; }
  const cx = VW / 2, cy = VH / 2, dx = sx - cx, dy = sy - cy, k = Math.min((VW / 2 - m) / Math.abs(dx || 1e-6), (VH / 2 - m) / Math.abs(dy || 1e-6));
  const ex = camX + cx + dx * k, ey = camY + cy + dy * k; arrowAt(ex, ey, Math.atan2(dy, dx), col);
  if (lab) { const d = Math.round(Math.hypot(tx - G.p.x, ty - G.p.y) / 8); drawNum(d, ex - Math.cos(Math.atan2(dy, dx)) * 12, ey - Math.sin(Math.atan2(dy, dx)) * 12 - 3, col); }
}
function arrowAt(x, y, a, col) {
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(a);
  ctx.fillStyle = '#2b2a33'; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -5); ctx.lineTo(-2, 0); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-3, -3); ctx.lineTo(-1, 0); ctx.lineTo(-3, 3); ctx.closePath(); ctx.fill(); ctx.restore();
}
function drawGuides() {
  if (G.build) return;
  const t = guideTarget(); if (t) edgeArrow(t[0], t[1], '#ffd24a'); helpDraw();
  const pin = (G.x.pins || []).find(q => q.way); if (pin && G.p.layer === 0) { if (Math.hypot(pin.x - G.p.x, pin.y - G.p.y) > 24) edgeArrow(pin.x, pin.y, PINC[pin.c], true); }
  for (const q of G.x.pins || []) if (G.p.layer === 0 && vis(q.x, q.y)) { ctx.fillStyle = '#2b2a33'; ctx.fillRect(q.x, q.y - 12, 1, 12); ctx.fillRect(q.x + 1, q.y - 13, 6, 6); ctx.fillStyle = PINC[q.c]; ctx.fillRect(q.x + 1, q.y - 12, 5, 4); }
}
// ---- map pins ----
const PINC = ['#e5484d', '#ffd24a', '#5ab0ff', '#9cc47f', '#ff8fb1', '#ffffff'];
function mapClick(e) {
  const b = $('mapbox'); if (!b.classList.contains('big') || e.target !== $('mm') || !running || G.p.layer !== 0) return false;
  const r = $('mm').getBoundingClientRect(); pinAt((e.clientX - r.left) / r.width * WW, (e.clientY - r.top) / r.height * WH); return true;
}
function pinAt(wx, wy) {
  const x = G.x; x.pins = x.pins || [];
  const hit = x.pins.findIndex(q => Math.hypot(q.x - wx, q.y - wy) < MMS * 4);
  if (hit >= 0) { const was = x.pins[hit].way; x.pins.splice(hit, 1); if (was && x.pins.length) x.pins[x.pins.length - 1].way = 1; sfx(300, .06, 'square', .04, -100); return; }
  if (x.pins.length >= 12) { toast('You can have 12 pins. Tap one to remove it'); return; }
  for (const q of x.pins) q.way = 0;
  x.pins.push({ x: Math.round(wx), y: Math.round(wy), c: (x.pinN = ((x.pinN ?? -1) + 1) % PINC.length), way: 1 }); x.pinsMade = (x.pinsMade || 0) + 1;
  sfx(700, .08, 'triangle', .05, 200); toast('Pin dropped. An arrow on screen points the way. Tap it again to remove');
}
function miniPins(g) {
  for (const q of G.x.pins || []) { const x = q.x / MMS | 0, y = q.y / MMS | 0; g.fillStyle = '#2b2a33'; g.fillRect(x - 2, y - 6, 5, 5); g.fillRect(x, y - 2, 1, 3); g.fillStyle = PINC[q.c]; g.fillRect(x - 1, y - 5, 3, 3); if (q.way && Math.floor(time * 3) % 2) { g.fillStyle = '#ffffff'; g.fillRect(x, y - 4, 1, 1); } }
  if (PADMAP.on && $('mapbox').classList.contains('big')) { const x = PADMAP.x / MMS | 0, y = PADMAP.y / MMS | 0; g.fillStyle = '#ffffff'; g.fillRect(x - 4, y, 3, 1); g.fillRect(x + 2, y, 3, 1); g.fillRect(x, y - 4, 1, 3); g.fillRect(x, y + 2, 1, 3); }
}
// ---- achievements ----
const ACH = [
  ['blood', 'First blood', 'Defeat a zombie', () => G.kills >= 1],
  ['k100', 'Horde breaker', 'Defeat 100 zombies', () => G.kills >= 100],
  ['k500', 'Dead tired', 'Defeat 500 zombies', () => G.kills >= 500],
  ['n1', 'First light', 'Survive your first night', () => (G.x.nightsOk || 0) >= 1 || G.day > 1],
  ['n10', 'Ten dawns', 'Reach day 11', () => G.day >= 11],
  ['n25', 'Old salt', 'Reach day 26', () => G.day >= 26],
  ['boss', 'Giant slayer', 'Defeat one of the great dead', () => (G.x.bossKills || 0) >= 1],
  ['b1', 'Spark', 'Light a beacon', () => litCount() >= 1],
  ['b6', 'Six fires', 'Light all six beacons', () => litCount() >= 6],
  ['won', 'Rescued', 'Survive the last night and get rescued', () => !!G.x.won],
  ['sail', 'Off the map', 'Sail to another island', () => Object.keys(G.x.visited).some(k => +k > 0)],
  ['isles', 'Island hopper', 'Set foot on all seven islands', () => Object.keys(G.x.visited).length >= 7 || ISLES.every((_, i) => i === 0 || G.x.visited[i])],
  ['crew3', 'Community', 'Have 3 members in camp', () => G.members.length >= 3],
  ['crew8', 'Village', 'Have 8 members in camp', () => G.members.length >= 8],
  ['cave', 'Down below', 'Dig down into the caves', () => G.p.layer === 1 || !!G.x.caved],
  ['relic', 'Curio', 'Find a relic', () => Object.keys(G.relics).length >= 1],
  ['relic5', 'Collector', 'Find 5 relics', () => Object.keys(G.relics).length >= 5],
  ['abil', 'Learned', 'Learn an ability from a scroll', () => Object.keys(G.abil).length >= 1],
  ['harv', 'Green thumb', 'Harvest 10 crops', () => (G.x.harvests || 0) >= 10],
  ['chef', 'Camp cook', 'Cook 5 meals', () => (G.x.cooked || 0) >= 5],
  ['feast', 'Feast day', 'Cook a harbor feast', () => invCount('meal_feast') > 0 || (G.x.feasts || 0) > 0],
  ['dog', 'Best friend', 'Befriend the dog', () => !!G.x.dog],
  ['pets', 'Good dog', 'Pet the dog 10 times', () => (G.x.dog?.pets || 0) >= 10],
  ['turret', 'Gunsmith', 'Build a scrap turret', () => G.builds.some(b => b.kind === 'turret')],
  ['fort', 'Fortress', 'Have 40 walls you built standing', () => G.walls.filter(w => (w.kind === 'stake' || w.kind === 'metal' || w.kind === 'stone' || w.kind === 'gate') && w.hp > 0).length >= 40],
  ['rich', 'Treasure chest', 'Hold 300 coins at once', () => G.coins >= 300],
  ['jobs', 'Odd jobs', 'Finish 5 jobs from the board', () => (G.x.jobsDone || 0) >= 5],
  ['hut', 'Home sweet home', 'Upgrade the hut to level 3', () => (G.x.hut || 1) >= 3],
  ['pin', 'Cartographer', 'Drop a pin on the map', () => (G.x.pinsMade || 0) >= 1],
  ['coop', 'Together', 'Play with a friend', () => !!G.x.cooped],
  ['tame', 'Animal friend', 'Lead a wild hen or goat home', () => (G.x.animals || 0) >= 1],
  ['ranch', 'Rancher', 'Keep 3 hens and 2 goats', () => G.builds.some(b => b.kind === 'henhouse' && penOf(b).n >= 3) && G.builds.some(b => b.kind === 'goatpen' && penOf(b).n >= 2)],
  ['eggs', 'Egg basket', 'Collect 25 eggs', () => (G.x.eggsGot || 0) >= 25],
  ['year', 'A year on the island', 'See all four seasons', () => G.day >= 13],
  ['winter', 'Winter warmth', 'Survive a winter', () => G.day >= 17],
];
let achT = 0;
function updateAch(dt) {
  if ((achT -= dt) > 0 || G.visit) return; achT = 1;
  const x = G.x; x.ach = x.ach || {}; if (G.p.layer === 1) x.caved = 1;
  for (const [id, n, d, test] of ACH) if (!x.ach[id]) { let ok = false; try { ok = test(); } catch (e) {} if (ok) { x.ach[id] = G.day; achPop(n, d); break; } }
}
{ el('div', { id: 'achpop', class: 'panel', hidden: '', role: 'status', html: '<img class="ico" alt=""><div><b></b><span></span></div>' }, $('frame').querySelector('.hud')); }
let achHide = 0;
const TROPHY = pat(['yyyyyyy', 'yoyyyoy', '.yyyyy.', '..yyy..', '...o...', '..ooo..', '.bbbbb.']).toDataURL();
function achPop(n, d) {
  const a = $('achpop'); a.querySelector('img').src = TROPHY; a.querySelector('b').textContent = `Achievement: ${n}`; a.querySelector('span').textContent = d; a.hidden = false;
  a.classList.remove('on'); void a.offsetWidth; a.classList.add('on'); clearTimeout(achHide); achHide = setTimeout(() => { a.hidden = true; }, 4200);
  sfx(880, .08, 'triangle', .04); setTimeout(() => sfx(1175, .12, 'triangle', .04), 90);
}
function achHTML() {
  const got = G.x.ach || {}, n = ACH.filter(a => got[a[0]]).length;
  return `<p><b>Achievements ${n} / ${ACH.length}</b></p><div class="achs">${ACH.map(([id, nm, d]) => `<div class="ach${got[id] ? ' got' : ''}"><img src="${TROPHY}" alt=""><div><b>${esc(nm)}</b><small>${esc(d)}${got[id] ? ` · day ${got[id]}` : ''}</small></div></div>`).join('')}</div>`;
}
// settings: tips on or off
{
  const q = $('s_q'); const lab = el('label', { class: 'chk', html: '<input type="checkbox" id="s_tips"> Tutorial guide and tips' }); q.parentNode.insertBefore(lab, q);
  $('s_tips').onchange = e => { SET.tips = e.target.checked; if (SET.tips && G?.x) G.x.guideOff = 0; saveSet(); };
  const sync0 = window.openSettings; window.openSettings = from => { $('s_tips').checked = SET.tips !== false; sync0(from); };
}
XT.ach = () => ({ ...G.x.ach }); XT.tip = k => tip(k); XT.pinAt = (x, y) => pinAt(x, y); XT.guide = () => guideTarget(); XT.coach = () => ({ hidden: $('coach').hidden, text: $('coach').textContent });

// ---- x_p_coop.js ----
// ================= play together: live co-op through the artifact's room =================
// The host's game runs the world (zombies, time, the camp). The friend loads the host's saved island,
// then both games trade their state about ten times a second through room presence. Everything that
// arrives from the other game is untrusted data: numbers are clamped and names are only ever shown as text.
const COOP = { role: null, code: '', named: null, mate: null, mp: null, seq: 0, ev: [], seen: 0, sendT: 0, joining: false, own: null, rdyFor: null, nid: 0, loaded: false, msg: '' };
let ROOMNS = null, REM = null;
(async () => { await 0; try { ROOMNS = window.claude && window.claude.use ? await window.claude.use('room') : null; } catch (e) { ROOMNS = null; } if (!ROOMNS && window.LLH_STANDALONE) ROOMNS = P2PNS; coopUI(); })();
const isP2P = () => ROOMNS && ROOMNS.kind === 'p2p';
let CV = 'pick';
const CODEA = 'ACDEFHJKMNPRTWXY3479';
const cleanName = v => String(v ?? '').replace(/[^\p{L}\p{N} _.'-]/gu, '').slice(0, 16) || 'Friend';
const num = (v, lo, hi, d = 0) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const myName = () => { let n = window.Account?.user; if (!n) try { n = localStorage.getItem('llh-name'); } catch (e) {} return cleanName(n || 'Friend'); };
// ---- the overlay ----
{
  const ov = el('div', { class: 'over', id: 'coopov', hidden: '' }, $('frame'));
  ov.innerHTML = `<div class="card coopcard"><h2>Multiplayer</h2><p id="coopmsg" role="status"></p>
    <label class="field" id="cnamew" hidden>Your name<input id="cname" maxlength="16" autocomplete="nickname" spellcheck="false" placeholder="Friend"></label>
    <div id="cpick" class="cpick"><button class="btn cbig" id="chost"><b>Host a game</b><small>Get a room code to send to a friend. They join your island.</small></button>
      <button class="btn cbig" id="cjoinopen"><b>Join a game</b><small>Type in the room code your friend sent you.</small></button></div>
    <div id="chostv" hidden><p class="clab">Your room code</p><p class="codebig" id="ccodeshow"></p>
      <div class="row"><button class="btn small" id="ccopy">Copy code</button><button class="btn small" id="clink" hidden>Copy invite link</button></div>
      <p class="cwait" id="cwait"></p></div>
    <div id="cjoinv" hidden><label class="field clab">Room code<input id="ccode" class="codein" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD" inputmode="text"></label>
      <div class="row"><button class="btn" id="cjoin">Join game</button></div></div>
    <div class="row"><button class="btn" id="cback" hidden>Back</button><button class="btn" id="cstop" hidden>Leave multiplayer</button><button class="btn" id="coopclose">Close</button></div>
    <p class="fine" id="cfine"></p></div>`;
  let back = null;
  window.openCoop = (from, view) => { back = from; if (from) $(from).hidden = true; ov.hidden = false; if (!COOP.role) CV = view || 'pick'; coopUI(); (CV === 'join' && !COOP.role ? $('ccode') : $('coopclose')).focus({ preventScroll: true }); };
  $('coopclose').onclick = () => { ov.hidden = true; if (back && !(back === 'paused' && !paused) && !(back === 'title' && running)) $(back).hidden = false; if (back === 'paused' && running && !$('paused').hidden) {} };
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); (!$('cback').hidden ? $('cback') : $('coopclose')).click(); } });
  $('chost').onclick = () => { if (!running) { if (!ready) return; back = null; $('title').hidden = true; $('play').click(); } hostStart(); };
  try { $('cname').value = localStorage.getItem('llh-name') || ''; } catch (e) {}
  $('cname').addEventListener('input', e => { const v = cleanName(e.target.value); try { localStorage.setItem('llh-name', e.target.value.trim() ? v : ''); } catch (er) {} });
  $('cjoinopen').onclick = () => { CV = 'join'; coopUI(); $('ccode').focus(); };
  $('cback').onclick = () => { CV = 'pick'; coopUI(); };
  $('cjoin').onclick = () => joinStart($('ccode').value); $('ccode').addEventListener('keydown', e => { if (e.key === 'Enter') joinStart($('ccode').value); });
  $('ccode').addEventListener('input', e => { const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); if (v !== e.target.value) e.target.value = v; });
  const copy = (t, b, done) => { const ok = () => { const o = b.textContent; b.textContent = done; setTimeout(() => b.textContent = o, 1500); };
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(ok, () => { const a = el('textarea', {}, document.body); a.value = t; a.select(); try { document.execCommand('copy'); ok(); } catch (e) {} a.remove(); }); };
  $('ccopy').onclick = () => copy(COOP.code, $('ccopy'), 'Copied!');
  $('clink').onclick = () => copy(inviteLink(), $('clink'), 'Link copied!');
  $('cstop').onclick = () => { coopEnd(true); CV = 'pick'; coopUI(); };
  el('button', { class: 'btn', id: 'pcoop', text: 'Multiplayer' }, $('paused').querySelector('.row')).onclick = () => openCoop('paused');
  el('button', { class: 'btn', id: 'tcoop', text: 'Multiplayer' }, $('title').querySelector('.row')).onclick = () => openCoop('title');
  el('div', { class: 'tag', id: 'matetag', hidden: '' }, $('frame').querySelector('.hud'));
  el('div', { class: 'panel', id: 'coopbar', hidden: '' }, $('frame').querySelector('.hud'));
}
const inviteLink = () => { try { const u = new URL(location.href); u.search = '?join=' + COOP.code; u.hash = ''; return u.href; } catch (e) { return COOP.code; } };
function coopUI() {
  const ov = $('coopov'); if (!ov) return; const on = !!COOP.role, host = COOP.role === 'host', guest = COOP.role === 'guest';
  let m = COOP.msg;
  if (!m) m = !ROOMNS ? 'Multiplayer isn\'t available in this view. Open the game while signed in to Claude (a public link can\'t connect), or ask whoever shared it to invite you.'
    : host ? (COOP.mate ? `${cleanName(COOP.mp?.n)} joined your island! Close this to play.` : '')
    : guest ? (COOP.loaded ? `Playing on ${cleanName(COOP.mp?.n)}'s island.` : COOP.mate ? 'Connected! Loading your friend\'s island…' : 'Connecting to your friend…')
    : CV === 'join' ? 'Ask your friend for their 4-letter room code and type it here.' : 'Play live with a friend on one island.';
  $('coopmsg').textContent = m;
  const view = !ROOMNS ? 'none' : host ? 'host' : guest ? 'busy' : CV;
  $('cpick').hidden = view !== 'pick'; $('chostv').hidden = view !== 'host'; $('cjoinv').hidden = view !== 'join';
  $('cnamew').hidden = !isP2P() || on || window.Account?.online;
  $('chost').disabled = !ready; $('cback').hidden = view !== 'join'; $('cstop').hidden = !on;
  $('ccodeshow').textContent = COOP.code; $('clink').hidden = !isP2P();
  $('cwait').textContent = host ? (COOP.mate ? `✔ ${cleanName(COOP.mp?.n)} is here` : 'Waiting for your friend to join…') : '';
  $('cwait').classList.toggle('on', !!(host && !COOP.mate));
  $('cfine').textContent = isP2P() ? 'Your games connect directly over the internet, so both of you need to be online. Your friend plays on your island, and whatever they gather goes home with them. Some school or work networks block direct connections.'
    : 'Two players on one island, live. Both of you need to have this game open while signed in to Claude, and the friend must have been invited to it. The host needs to be logged in to a game account so the island can be loaded.';
  $('pcoop').textContent = on ? 'Multiplayer (on)' : 'Multiplayer';
}
// ---- starting ----
async function hostStart() {
  if (!ROOMNS || COOP.role) return;
  if (!isP2P() && !window.Account?.online) { COOP.msg = 'Log in to a game account first (title screen, Log in). Your island is loaded from your cloud save.'; coopUI(); COOP.msg = ''; return; }
  let code = '', named = null; COOP.msg = 'Opening a room…'; CV = 'pick'; coopUI(); COOP.msg = '';
  for (let k = 0; k < 4 && !named; k++) { code = ''; for (let i = 0; i < 4; i++) code += CODEA[Math.random() * CODEA.length | 0];
    try { named = await ROOMNS.join('llh-' + code.toLowerCase(), 'host'); } catch (e) { if (!(e && e.type === 'unavailable-id')) break; } }
  if (!named) { COOP.msg = isP2P() ? 'Couldn\'t open a room. Check your internet connection and try again.' : 'Couldn\'t open a room right now. Try again in a moment.'; coopUI(); COOP.msg = ''; return; }
  COOP.named = named;
  Object.assign(COOP, { role: 'host', code, mate: null, mp: null, seq: 0, ev: [], seen: 0, rdyFor: null, nid: 0 });
  G.coop = { host: 1 }; autosave();
  COOP.named.onPeers(coopPeers, () => { toast('Lost the connection for playing together'); coopEnd(false); });
  coopSend(true); coopUI();
}
async function joinStart(raw) {
  const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  if (!ROOMNS || COOP.role) return; if (code.length !== 4) { COOP.msg = 'Codes are 4 letters and numbers.'; coopUI(); COOP.msg = ''; return; }
  if (!ready) { COOP.msg = 'One moment, the island is still loading…'; coopUI(); COOP.msg = ''; return; }
  COOP.msg = 'Connecting to your friend…'; coopUI(); COOP.msg = ''; $('cjoin').disabled = true;
  try { COOP.named = await ROOMNS.join('llh-' + code.toLowerCase(), 'guest'); } catch (e) { $('cjoin').disabled = false; COOP.msg = isP2P() ? 'Couldn\'t connect. Check your internet connection and try again.' : 'Couldn\'t reach that room right now. Try again in a moment.'; coopUI(); COOP.msg = ''; return; }
  $('cjoin').disabled = false;
  Object.assign(COOP, { role: 'guest', code, mate: null, mp: null, seq: 0, ev: [], seen: 0, loaded: false });
  COOP.named.presence({ r: 'g', c: code, n: myName(), p: null, ev: [] });
  COOP.named.onPeers(coopPeers, why => { const was = COOP.loaded; coopEnd(was); COOP.msg = why === 'nohost' ? 'No one is hosting with that code. Check it with your friend.' : why === 'busy' ? 'That game already has a friend in it.' : 'Lost the connection to your friend.'; CV = 'join'; if (!was) { $('coopov').hidden = false; } else toast(COOP.msg); coopUI(); COOP.msg = ''; });
  coopUI();
  setTimeout(() => { if (COOP.role === 'guest' && !COOP.mate) { COOP.msg = 'No one is hosting with that code. Check it with your friend.'; coopUI(); COOP.msg = ''; coopEnd(false); coopUI(); } }, 15000);
}
function coopPeers(ch) {
  const want = COOP.role === 'host' ? 'g' : 'h';
  if (COOP.mate && ch.left.some(q => q.peer === COOP.mate)) { toast(`${cleanName(COOP.mp?.n)} left`); if (COOP.role === 'guest') { coopEnd(true); return; } COOP.mate = null; COOP.mp = null; REM = null; coopUI(); }
  if (!COOP.mate) { const q = ch.peers.find(q => !q.isMe && q.presence && q.presence.r === want && q.presence.c === COOP.code); if (q) coopMeet(q); }
}
async function coopMeet(q) {
  COOP.mate = q.peer; COOP.mp = q.presence; COOP.seen = 0;
  if (COOP.role === 'host') {
    toast(`${cleanName(q.presence.n)} joined your island!`); G.x.cooped = 1; tip('coop'); autosave();
    try { await window.Account?.settled?.(); } catch (e) {}
    COOP.rdyFor = q.peer; coopSend(true); coopUI();
  } else coopUI();
}
// the friend loads the host's island once the host says the save is fresh
async function guestLoad(hp) {
  if (COOP.loaded || COOP.loading) return; COOP.loading = true;
  const id = String(hp.a || '').slice(0, 40); let sv = null;
  try { sv = COOP.named && COOP.named.getSave ? p2pSave(await COOP.named.getSave()) : XT.coopFetch ? await XT.coopFetch(id) : await fetchSave(id); } catch (e) { sv = null; }
  COOP.loading = false;
  if (!sv || !sv.day) { COOP.msg = 'Couldn\'t load your friend\'s island. Ask them to check they are logged in.'; coopUI(); COOP.msg = ''; coopEnd(false); coopUI(); return; }
  const mine = running && G && !G.visit ? snapshotSave() : pendingSave;
  COOP.own = mine ? JSON.parse(JSON.stringify(mine)) : null;
  const carry = mine ? mine.carry : null, food = mine?.x?.food;
  ['title', 'paused', 'coopov', 'board', 'menu'].forEach(i => $(i).hidden = true);
  COOP.joining = true; applySave({ ...sv, carry: carry || { inv: Array(INV).fill(null), coins: 0, hp: 5, max: 5 } }); COOP.joining = false;
  G.coop = { guest: 1 }; G.x.food = food ?? 80; G.x.cooped = 1; G.npcs = []; G.members = []; G.zs = []; G.x.trial = null; G.x.boss = null; G.x.tips = { ...(mine?.x?.tips || {}) };
  G.p.x = FIRE.x + 10; G.p.y = FIRE.y + 16; G.p.layer = 0; G.p.boat = 0;
  COOP.loaded = true; paused = false; running = true; tip('coop');
  banner(`On ${cleanName(hp.n)}'s island`, 'Fight side by side. What you gather goes home with you.'); coopUI();
}
async function fetchSave(id) { const db = window.Account?.db || window.Account?.anyDb?.(); if (!db || !id) return null; const s = await db.doc('players/' + id).get(), d = s.exists ? s.data() : null; return d && d.save ? JSON.parse(d.save) : null; }
function coopEnd(restore) {
  const was = COOP.role, named = COOP.named;
  Object.assign(COOP, { role: null, named: null, mate: null, mp: null, rdyFor: null, loaded: false, loading: false }); REM = null; $('matetag').hidden = true; $('coopbar').hidden = true;
  try { named && named.leave(); } catch (e) {}
  if (G) delete G.coop;
  if (was === 'guest' && restore && G && G.x) {
    const carry = snapshotSave().carry, food = G.x.food, own = COOP.own; COOP.own = null;
    if (own) { own.carry = carry; own.x = { ...(own.x || {}), food, cooped: 1 }; applySave(own); } else { start(1, carry); G.x.food = food; G.x.cooped = 1; }
    toast('Back home, with everything you gathered'); autosave();
  }
  coopUI();
}
// ---- what each game sends ----
function evPush(...a) { if (!COOP.mate && COOP.role !== 'guest') return; COOP.ev.push([++COOP.seq, ...a]); if (COOP.ev.length > 24) COOP.ev.shift(); }
const r1 = v => Math.round(v * 10) / 10;
function coopSend(force) {
  const n = COOP.named; if (!n) return;
  const p = G.p, me = [Math.round(p.x), Math.round(p.y), p.face, p.moving > 0 ? 1 : 0, p.layer, p.boat ? 1 : 0, p.atk > 0 ? 1 : 0, G.weapon || 'spear', Math.ceil(p.hp), p.max];
  if (COOP.role === 'host') {
    const o = { r: 'h', c: COOP.code, n: myName(), a: window.Account?.id || null, rdy: COOP.rdyFor, p: me, ev: COOP.ev };
    o.t = [G.phase === 'day' ? 0 : G.phase === 'night' ? 1 : 2, Math.round(G.phase === 'day' ? G.t : G.phase === 'night' ? G.nightT : G.dawn * 10), G.day, Math.round(G.dark * 100), G.x.night || 'normal'];
    if (REM) {
      const zs = G.zs.filter(z => z.hp > 0 && !z.under && Math.abs(z.x - REM.x) < 260 && Math.abs(z.y - REM.y) < 200 && z.layer === REM.layer).sort((a, b) => Math.hypot(a.x - REM.x, a.y - REM.y) - Math.hypot(b.x - REM.x, b.y - REM.y)).slice(0, 40);
      o.z = zs.map(z => [z.nid || (z.nid = ++COOP.nid), z.type, Math.round(z.x), Math.round(z.y), z.hp, z.max || z.hp, z.face, z.flash > 0 ? 1 : 0]);
      o.m = G.members.filter(m => Math.abs(m.x - REM.x) < 300 && Math.abs(m.y - REM.y) < 240).slice(0, 10).map(m => [m.role, Math.round(m.x), Math.round(m.y), m.face, m.moving > 0 ? 1 : 0]);
      o.d = DOG && G.x.dog ? [Math.round(DOG.x), Math.round(DOG.y), DOG.face, DOG.moving > 0 ? 1 : 0, DOG.mode === 'dig' ? 1 : 0] : null;
      const wl = []; wallGrid.query(REM.x - 200, REM.y - 160, REM.x + 200, REM.y + 160, w => { if (w.hp < w.max && wl.length < 80) wl.push([w.x, w.y, w.hp]); }); o.wl = wl;
      o.cl = G.cells.map(c => [c.st, c.crop ? Object.keys(CROPS).indexOf(c.crop) : 0, c.wet > 0 ? 1 : 0]);
    }
    let s = JSON.stringify(o); while (s.length > 3900 && o.z && o.z.length) { o.z.length = Math.floor(o.z.length * .7); s = JSON.stringify(o); }
    n.presence(o).catch(() => {});
  } else n.presence({ r: 'g', c: COOP.code, n: myName(), p: COOP.loaded ? me : null, ev: COOP.ev }).catch(() => {});
}
// ---- what each game does with the other's state ----
function coopTick(dt) {
  if (!COOP.role || !COOP.named) return;
  coopSend();
  const peer = COOP.mate && COOP.named.peers().find(q => q.peer === COOP.mate), pr = peer && peer.presence;
  if (!pr) return;
  if (COOP.role === 'guest' && !COOP.loaded) { if (pr.rdy && pr.rdy === COOP.named.peers().find(q => q.isMe && q.sameTab)?.peer) guestLoad(pr); return; }
  COOP.mp = pr;
  // the other player
  const q = Array.isArray(pr.p) ? pr.p : null;
  if (q) { const x = num(q[0], 0, WW), y = num(q[1], 0, WH);
    if (!REM) REM = { x, y, hp: 99, max: 99, inv: 0, remote: 1 };
    Object.assign(REM, { tx: x, ty: y, face: q[2] < 0 ? -1 : 1, moving: q[3] ? 1 : 0, layer: q[4] === 1 ? 1 : 0, boat: !!q[5], atk: !!q[6], w: WBY[q[7]] ? q[7] : 'spear', php: num(q[8], 0, 99), pmax: num(q[9], 1, 99, 5) });
    if (Math.hypot(REM.x - x, REM.y - y) > 120) { REM.x = x; REM.y = y; } }
  // events, in order, each once
  const evs = Array.isArray(pr.ev) ? pr.ev.filter(e => Array.isArray(e) && +e[0] > COOP.seen).sort((a, b) => a[0] - b[0]) : [];
  for (const e of evs) { COOP.seen = +e[0]; try { coopApply(e); } catch (er) {} }
  if (COOP.role === 'guest') guestMirror(pr);
  const bar = $('coopbar'); bar.hidden = false; const t = `Playing with ${cleanName(pr.n)}`; if (bar.textContent !== t) bar.textContent = t;
}
function coopMove(dt) { if (REM) { const k = Math.min(1, dt * 12); REM.x += ((REM.tx ?? REM.x) - REM.x) * k; REM.y += ((REM.ty ?? REM.y) - REM.y) * k; REM.mv = REM.moving ? (REM.mv || 0) + dt : 0; } }
const byNid = id => G.zs.find(z => z.nid === id);
function nodeAt(x, y) { let r = null; nodeGrid.query(x - 24, y - 24, x + 24, y + 24, n => { if (n.x === x && n.y === y) r = n; }); return r; }
function goneId(id) { for (const k of ['crates', 'gold', 'spots', 'cchests']) { const i = G[k].findIndex(o => o.id === id); if (i >= 0) G[k].splice(i, 1); } }
function coopApply(e) {
  const t = e[1], host = COOP.role === 'host';
  if (t === 'n') { const n = nodeAt(+e[2], +e[3]); if (n) { n.hp = num(e[4], -9, 9); n.shake = .2; } }
  else if (t === 'g') goneId(String(e[2]));
  else if (host && t === 'h') { const z = byNid(+e[2]); if (z && z.hp > 0) { const before = z.hp; G.noReward = 1; hurtZombie(z, num(e[3], 0, 30), num(e[4], -50, 50), num(e[5], -50, 50), 5); G.noReward = 0; if (z.hp <= 0 && before > 0) { evPush('kc', z.coin || 1); xKill(z); } G.zs = G.zs.filter(q => q.hp > 0); } }
  else if (host && t === 'wr') { let w = null; wallGrid.query(+e[2], +e[3], +e[2], +e[3], s => { if (s.x === +e[2] && s.y === +e[3]) w = s; }); if (w) w.hp = num(e[4], 0, w.max); }
  else if (host && t === 'cell') { const c = G.cells[+e[2]]; if (c) { c.st = num(e[3], 0, 3) | 0; c.crop = Object.keys(CROPS)[num(e[4], 0, 3) | 0]; if (c.crop === 'carrot') c.crop = null; c.wet = e[5] ? WET : c.wet; c.g = 0; } }
  else if (!host && t === 'bt') { if (!G.x.dead) hurtPlayer(num(e[2], 0, 6), { type: String(e[3]) }); }
  else if (!host && t === 'kc') { G.res.coins += num(e[2], 0, 50) | 0; G.kills++; gainXP(4); }
  else if (!host && t === 'b') { const B = BUILDS.find(b => b.id === e[2]); if (B) { const o = { kind: B.id, x: +e[3], y: +e[4], w: B.w, h: B.h, layer: e[5] ? 1 : 0, hp: buildHP(B.id), cd: 0, ht: 0 }; G.builds.push(o); buildGrid.add(o, o.x, o.y, o.x + o.w - 1, o.y + o.h - 1); if (B.id === 'plot') for (const [dx, dy] of [[0, 2], [12, 2], [0, 13], [12, 13]]) G.cells.push({ x: o.x + dx, y: o.y + dy, st: 0, g: 0 }); } }
  else if (!host && t === 'wa') { if (WALLHP[e[2]]) addWall(+e[3], +e[4], 8, 8, e[2], WALLHP[e[2]] + G.wallBonus, e[5] ? 1 : 0, e[2] === 'gate' ? { gate: true } : {}); }
  else if (!host && t === 'rm') { const x = +e[2], y = +e[3]; const w = G.walls.find(s => s.x === x && s.y === y); if (w) { G.walls.splice(G.walls.indexOf(w), 1); wallGrid.remove(w); } else { const b = G.builds.find(s => s.x === x && s.y === y); if (b) { G.builds.splice(G.builds.indexOf(b), 1); buildGrid.remove(b); if (b.kind === 'plot') G.cells = G.cells.filter(c => !inR(b, c.x + 1, c.y + 1)); } } }
}
function guestMirror(pr) {
  // the clock
  if (Array.isArray(pr.t)) { const [ph, v, day, dark, nt] = pr.t; G.phase = ph === 0 ? 'day' : ph === 1 ? 'night' : 'dawn'; if (ph === 0) G.t = num(v, 0, G.dayLen); else if (ph === 1) G.nightT = num(v, 0, 999); else G.dawn = num(v, 0, 40) / 10; G.day = num(day, 1, 9999, G.day) | 0; G.dark = num(dark, 0, 100) / 100; G.x.night = ['normal', 'fog', 'blood', 'siege', 'final'].includes(nt) ? nt : 'normal'; }
  // zombies: the host's are the real ones, these follow them
  if (Array.isArray(pr.z)) { const keep = new Set();
    for (const a of pr.z) { if (!Array.isArray(a)) continue; const id = +a[0], type = ZT[a[1]] ? a[1] : 'walker'; keep.add(id); let z = byNid(id);
      if (!z) { z = addZombie(type, num(a[2], 0, WW), num(a[3], 0, WH), false, REM ? REM.layer : G.p.layer, true); z.nid = id; }
      z.tx = num(a[2], 0, WW); z.ty = num(a[3], 0, WH); z.hp = num(a[4], 0, 999); z.max = num(a[5], 1, 999); z.face = a[6] < 0 ? -1 : 1; if (a[7]) z.flash = Math.max(z.flash, .08); }
    G.zs = G.zs.filter(z => z.nid && keep.has(z.nid)); }
  // members, the dog, walls and farm beds
  if (Array.isArray(pr.m)) G.members = pr.m.filter(Array.isArray).map((a, i) => { const role = ROLES[a[0]] ? a[0] : 'farmer', old = G.members[i];
    const o = old && old.role === role ? old : { name: '', role, x: num(a[1], 0, WW), y: num(a[2], 0, WH), hp: 4, max: 4, cd: 0, face: 1, tx: 0, ty: 0, wt: 0 };
    o.tx2 = num(a[1], 0, WW); o.ty2 = num(a[2], 0, WH); o.face = a[3] < 0 ? -1 : 1; o.mv2 = !!a[4]; return o; });
  if (Array.isArray(pr.d)) { const [x, y, f, mv, dig] = pr.d; if (!DOG || !DOG.mirror) DOG = { x: num(x, 0, WW), y: num(y, 0, WH), face: 1, mode: 'follow', t: 0, moving: 0, mirror: 1 };
    DOG.tx = num(x, 0, WW); DOG.ty = num(y, 0, WH); DOG.face = f < 0 ? -1 : 1; DOG.mv = !!mv; DOG.mode = dig ? 'dig' : 'follow'; } else if (DOG && DOG.mirror) DOG = null;
  if (Array.isArray(pr.wl)) { const m = new Map(pr.wl.filter(Array.isArray).map(a => [a[0] + ',' + a[1], num(a[2], 0, 99)])); const p = G.p; wallGrid.query(p.x - 190, p.y - 150, p.x + 190, p.y + 150, w => { const v = m.get(w.x + ',' + w.y); w.hp = v == null ? w.max : Math.min(w.max, v); }); }
  if (Array.isArray(pr.cl)) pr.cl.forEach((a, i) => { const c = G.cells[i]; if (!c || !Array.isArray(a)) return; if (c.st !== a[0]) c.g = 0; c.st = num(a[0], 0, 3) | 0; const k = Object.keys(CROPS)[num(a[1], 0, 3) | 0]; c.crop = k === 'carrot' ? null : k; c.wet = a[2] ? Math.max(c.wet || 0, 1) : 0; });
}
// smooth movement between updates, every frame
function coopFrame(dt) {
  coopMove(dt); if (!coopGuest()) return; const k = Math.min(1, dt * 12);
  for (const z of G.zs) { if (z.tx != null) { const mx = z.tx - z.x; z.x += mx * k; z.y += (z.ty - z.y) * k; z.moving = Math.abs(mx) > .05 ? 1 : 0; } z.flash = Math.max(0, z.flash - dt); z.wob += dt; }
  for (const m of G.members) if (m.tx2 != null) { m.x += (m.tx2 - m.x) * k; m.y += (m.ty2 - m.y) * k; m.moving = m.mv2 ? (m.moving || 0) + dt : 0; }
  if (DOG && DOG.mirror && DOG.tx != null) { DOG.x += (DOG.tx - DOG.x) * k; DOG.y += (DOG.ty - DOG.y) * k; DOG.moving = DOG.mv ? DOG.moving + dt : 0; DOG.t += dt; }
}
setInterval(() => { try { coopTick(.1); } catch (e) {} }, 100);
// ---- hooks the rest of the game calls ----
const coopGuest = () => !!(G && G.coop && G.coop.guest);
function coopHit(z, dmg, dx, dy) { z.flash = .12; sfx(150, .08, 'square', .06, -60); burst(z.x, z.y - 6, '#76a160', 4, 25); dmgNum(z.x, z.y - 16, dmg, '#ffffff'); if (z.nid) evPush('h', z.nid, dmg, r1(dx || 0), r1(dy || 0)); }
function coopBite(z) { evPush('bt', z.dmg || 1, z.type); }
function coopNode(n) { if (COOP.role) evPush('n', n.x, n.y, n.hp); }
function coopGone(id) { if (COOP.role) evPush('g', id); }
function coopWall(s) { if (coopGuest()) evPush('wr', s.x, s.y, s.hp); }
function coopCell(c) { if (coopGuest()) evPush('cell', G.cells.indexOf(c), c.st, Object.keys(CROPS).indexOf(c.crop || 'carrot'), c.wet > 0 ? 1 : 0); }
function coopBuilt(kind, r, wall) { if (COOP.role === 'host') evPush(wall ? 'wa' : 'b', kind, r.x, r.y, G.p.layer); }
function coopRemoved(t) { if (COOP.role === 'host') evPush('rm', t.x, t.y); }
const coopHumans = () => REM && COOP.role === 'host' && REM.php > 0 ? [REM] : [];
const zFar = (z, p) => (Math.abs(z.x - p.x) > 500 || Math.abs(z.y - p.y) > 500) && !(REM && COOP.role === 'host' && Math.abs(z.x - REM.x) < 500 && Math.abs(z.y - REM.y) < 500);
function coopDown() { const p = G.p; p.hp = Math.max(1, Math.ceil(p.max / 2)); p.inv = 2; p.x = FIRE.x + 10; p.y = FIRE.y + 16; p.layer = 0; p.boat = 0; G.x.hurtT = 0; toast('You were knocked out and woke by the fire. Nothing was lost'); }
// the other player, drawn like you in a different shirt, with a name tag
let MATE = null;
function mateSprite() { if (MATE) return MATE; const s = S.survivor, c = mk(s.img.width, s.img.height, g => g.drawImage(s.img, 0, 0)), g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2]; if (d[i + 3] && b > r + 30 && b > gg) { d[i] = b; d[i + 1] = Math.round(gg * .75); d[i + 2] = Math.round(r * .7); } }
  g.putImageData(im, 0, 0); MATE = { img: c, flip: flipped(c) }; return MATE; }
function drawMate(L) {
  const R = REM, tag = $('matetag'); if (!R || !COOP.mate || R.layer !== G.p.layer || !vis(R.x, R.y)) { tag.hidden = true; return; }
  L.push([R.y, () => { const m = mateSprite(), bob = R.mv > 0 ? Math.floor(R.mv * 8) % 2 : 0, d = heading(R), hn = Math.hypot(R.hx, R.hy) || 1;
    if (!S.mate) addSpr('mate', m.img, S.survivor.o.ox, S.survivor.o.oy);
    if (R.boat) drawBoat(R.x, R.y, 'raft', R.face, yy => feet8('mate', R.x, yy, d));
    else { v2shadow(R.x, R.y, 4.5, 1.6);
      const wpn = () => drawWeapon({ ...G.p, x: R.x, y: R.y - bob, face: R.hx < -.2 ? -1 : R.hx > .2 ? 1 : R.face, fx: R.hx / hn, fy: R.hy / hn, atk: R.atk ? .2 : 0, fish: 0 }, 0, WBY[R.w] || WBY.spear);
      if (backDir(d)) wpn(); if (!drawHero(R, R.y, { mate: true, fx: R.hx / hn, fy: R.hy / hn, moving: R.mv > 0 ? 1 : 0, noShadow: true })) feet8('mate', R.x, R.y - bob, d); if (!backDir(d)) wpn(); }
    if (R.pmax) { const w = 12, k = R.php / R.pmax; ctx.fillStyle = '#2b2a33'; ctx.fillRect(Math.round(R.x) - w / 2 - 1, Math.round(R.y) - 23, w + 2, 3); ctx.fillStyle = k > .4 ? '#9cc47f' : '#e5484d'; ctx.fillRect(Math.round(R.x) - w / 2, Math.round(R.y) - 22, Math.max(1, Math.round(w * k)), 1); }
  }]);
  const [sx, sy] = camW2S(R.x, R.y - 26);
  tag.hidden = false; const nm = cleanName(COOP.mp?.n); if (tag.textContent !== nm) tag.textContent = nm; tag.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(-50%,-100%)`;
}
function coopMini(g) { if (REM && COOP.mate && REM.layer === 0 && G.p.layer === 0) { g.fillStyle = Math.floor(time * 3) % 2 ? '#ff9a2e' : '#ffffff'; g.fillRect((REM.x / MMS | 0) - 1, (REM.y / MMS | 0) - 1, 3, 3); } }
XT.coop = () => ({ role: COOP.role, code: COOP.code, mate: COOP.mate, loaded: COOP.loaded, rem: REM && { x: Math.round(REM.x), y: Math.round(REM.y), hp: REM.php }, zs: G.zs.length, seq: COOP.seq, seen: COOP.seen, guest: coopGuest() });
XT.coopHost = () => hostStart(); XT.coopJoin = c => joinStart(c); XT.coopEnd = () => coopEnd(true); XT.room = () => !!ROOMNS;

// ---- x_pa_p2p.js ----
// ================= multiplayer on the website: a direct connection between two browsers (WebRTC through PeerJS) =================
// It offers the same small interface as the artifact's room (presence, peers, onPeers, leave), so the co-op code
// above works unchanged. The host's game is reachable under a name made from the room code. Everything the other
// browser sends is untrusted: messages are size-limited and parsed as data only, then clamped by the co-op code.
const P2P_PREFIX = 'lastlightharbor-v1-';
function loadPeerLib() {
  if (window.Peer) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = () => window.Peer ? res() : rej(new Error('lib')); s.onerror = () => rej(new Error('lib')); document.head.appendChild(s); });
}
function p2pRoom(peer) {
  const R = { kind: 'p2p', peer, conn: null, mine: null, theirs: null, cbs: [], errs: [], lastSent: 0, timer: null, save: null, saveWait: [], dead: false };
  R.peers = () => { const a = [{ peer: peer.id, isMe: true, sameTab: true, presence: R.mine }]; if (R.conn && R.theirs) a.push({ peer: R.conn.peer, isMe: false, presence: R.theirs }); return a; };
  R.emit = left => { const ch = { peers: R.peers(), left: left || [] }; for (const f of R.cbs.slice()) try { f(ch); } catch (e) {} };
  R.fail = why => { R.why = why; for (const f of R.errs.slice()) try { f(why); } catch (e) {} };
  R.send = m => { try { if (R.conn && R.conn.open) R.conn.send(JSON.stringify(m)); } catch (e) {} };
  R.flush = () => {
    if (!R.conn || !R.conn.open || !R.mine) return; const now = performance.now();
    if (now - R.lastSent < 66) { if (!R.timer) R.timer = setTimeout(() => { R.timer = null; R.flush(); }, 70); return; }
    R.lastSent = now; R.send({ t: 'p', o: R.mine });
  };
  R.presence = o => { R.mine = o; R.flush(); return Promise.resolve(); };
  R.onPeers = (cb, err) => { R.cbs.push(cb); if (err) R.errs.push(err); };
  R.leave = () => { R.send({ t: 'bye' }); R.dead = true; R.cbs = []; R.errs = []; try { R.conn && R.conn.close(); } catch (e) {} try { peer.destroy(); } catch (e) {} };
  R.wire = conn => {
    R.conn = conn;
    conn.on('data', raw => {
      if (typeof raw !== 'string' || raw.length > 600000) return; let m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m !== 'object' || Array.isArray(m)) return;
      if (m.t === 'p' && m.o && typeof m.o === 'object' && !Array.isArray(m.o)) { const first = !R.theirs; R.theirs = m.o; if (first) R.emit(); }
      else if (m.t === 'getsave' && R.onSaveReq) R.onSaveReq();
      else if (m.t === 'save' && typeof m.s === 'string') { R.save = m.s; R.saveWait.splice(0).forEach(f => f(m.s)); }
      else if (m.t === 'busy') R.fail('busy');
      else if (m.t === 'bye' && R.conn === conn) { R.conn = null; R.theirs = null; R.emit([{ peer: conn.peer }]); }
    });
    conn.on('open', () => R.flush());
    conn.on('close', () => { if (R.conn === conn) { R.conn = null; const had = !!R.theirs; R.theirs = null; if (had) R.emit([{ peer: conn.peer }]); else if (R.guest && !R.dead) R.fail('lost'); } });
    conn.on('error', () => {});
  };
  return R;
}
function p2pOpts() { return Object.assign({ debug: 0 }, window.LLH_PEER_OPTS || {}); }
function p2pHost(code) {
  return new Promise((res, rej) => {
    const peer = new Peer(P2P_PREFIX + code.toLowerCase(), p2pOpts()), R = p2pRoom(peer); let ok = false;
    const to = setTimeout(() => { if (!ok) { try { peer.destroy(); } catch (e) {} rej(new Error('timeout')); } }, 15000);
    peer.on('open', () => { ok = true; clearTimeout(to); res(R); });
    peer.on('connection', conn => {
      if (R.conn && R.conn.open && R.theirs) { conn.on('open', () => { try { conn.send(JSON.stringify({ t: 'busy' })); } catch (e) {} setTimeout(() => { try { conn.close(); } catch (e) {} }, 400); }); return; }
      R.wire(conn);
    });
    peer.on('error', e => { if (!ok) { clearTimeout(to); try { peer.destroy(); } catch (er) {} rej(e); } });
    peer.on('disconnected', () => { if (!R.dead) setTimeout(() => { try { if (!R.dead && peer.disconnected && !peer.destroyed) peer.reconnect(); } catch (e) {} }, 1500); });
    R.onSaveReq = () => { if (typeof snapshotSave === 'function' && G) R.send({ t: 'save', s: JSON.stringify(snapshotSave()) }); };
  });
}
function p2pGuest(code) {
  return new Promise((res, rej) => {
    const peer = new Peer(p2pOpts()), R = p2pRoom(peer); let ok = false; R.guest = true;
    const to = setTimeout(() => { if (!ok) { try { peer.destroy(); } catch (e) {} rej(new Error('timeout')); } }, 15000);
    peer.on('open', () => { ok = true; clearTimeout(to); R.wire(peer.connect(P2P_PREFIX + code.toLowerCase(), { reliable: true })); res(R); });
    peer.on('error', e => { if (!ok) { clearTimeout(to); try { peer.destroy(); } catch (er) {} rej(e); } else if (e && e.type === 'peer-unavailable') R.fail('nohost'); });
    R.getSave = () => new Promise((ok2, no) => {
      if (R.save) return ok2(R.save); R.saveWait.push(ok2);
      const ask = () => R.send({ t: 'getsave' }); if (R.conn && R.conn.open) ask(); else if (R.conn) R.conn.on('open', ask);
      setTimeout(() => no(new Error('timeout')), 25000);
    });
  });
}
const P2PNS = {
  kind: 'p2p',
  async join(name, role) { await loadPeerLib(); const code = String(name).replace(/^llh-/, ''); return role === 'host' ? p2pHost(code) : p2pGuest(code); },
};
// a save sent by the host, checked before it is used
function p2pSave(s) {
  if (typeof s !== 'string' || s.length > 500000) return null; let sv; try { sv = JSON.parse(s); } catch (e) { return null; }
  if (!sv || typeof sv !== 'object' || Array.isArray(sv) || !Number.isFinite(+sv.day) || +sv.day < 1 || +sv.day > 100000) return null;
  sv.day = Math.floor(+sv.day); return sv;
}
// an invite link (?join=CODE) opens the join screen with the code filled in
{
  let jc = ''; try { jc = (new URLSearchParams(location.search).get('join') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); } catch (e) {}
  if (jc.length === 4) { const iv = setInterval(() => { if (window.INTRO_ON || !ready || !ROOMNS || running || $('title').hidden) return; clearInterval(iv); openCoop('title', 'join'); $('ccode').value = jc; $('coopmsg').textContent = 'Your friend invited you! Press Join game.'; $('cjoin').focus(); }, 400); }
}

// ---- x_q_season.js ----
// ================= seasons =================
// Every 4 days the season turns: spring → summer → autumn → winter. Each one recolours the ground and the
// trees, changes the weather, which crops grow well, how fast you get hungry, how long days and nights are,
// and which of the dead come ashore at night. Frostfang, the volcano and the ghost isle keep their own look.
const SLEN = 4;
const SEAS = {
  spring: { n: 'Spring', col: '#ff8fb1', day: 150, night: 0, hunger: 1, crop: ['carrot', 'herb'], z: 'creeper',
    d: 'Rain is common and crops grow quickly. Carrots and herbs grow best. Vine creepers hide in the bushes.',
    wx: { rain: 1.8, cloudy: 1.3, fog: 1.2, storm: .8, clear: .8 },
    pal: { grass: '#8dba56', grass2: '#7fae4c', jgrass: '#8fc650', tuft: '#4c8231', fl1: '#ff8fb1', fl2: '#ffffff' },
    tree: { m: '#7cc457', n: '#5aa547', o: '#3d7a3a' }, leaf: ['#ff8fb1', '#ffc2d4', '#ffffff', '#9fd06a'] },
  summer: { n: 'Summer', col: '#ffd24a', day: 175, night: -20, hunger: 1, crop: ['corn'], z: 'crab', dry: 1.7,
    d: 'Long days and short nights. Beds dry out fast, so water them. Corn grows best. Storms hit hard. Crab-walkers come up the beach.',
    wx: { clear: 1.5, storm: 1.5, rain: .55, fog: .3, cloudy: .8 }, pal: null, tree: null, leaf: null },
  autumn: { n: 'Autumn', col: '#ff9a2e', day: 140, night: 10, hunger: 1.1, crop: ['pumpkin'], z: 'ghost', harvest: .5,
    d: 'Windy and foggy. Pumpkins grow best, and every harvest may give extra. Ghosts drift in on foggy nights.',
    wx: { windy: 2.2, fog: 1.8, cloudy: 1.2, clear: .8 },
    pal: { grass: '#b49f50', grass2: '#bd8b44', jgrass: '#b8a84c', tuft: '#8c5828', fl1: '#e5484d', fl2: '#ff9a2e' },
    tree: { m: '#e8963a', n: '#c4682e', o: '#8a4a2a' }, leaf: ['#e08a3a', '#c9662e', '#e8a040', '#d9b44a', '#b84545'] },
  winter: { n: 'Winter', col: '#9fd3f0', day: 120, night: 40, hunger: 1.3, crop: [], z: 'frost', grow: .35, snow: 1,
    d: 'Short days and long, cold nights. You get hungry faster and crops barely grow (herbs cope best). Snow falls instead of rain. Frost-dead freeze you as they bite. Warm soup helps.',
    wx: { cloudy: 1.5, rain: 1.2, storm: .6, fog: .8, windy: 1.1 },
    pal: { grass: '#e6edf4', grass2: '#d3deea', jgrass: '#dbe4ee', tuft: '#b4c4d6', fl1: '#ffffff', fl2: '#9fd3f0' },
    tree: { m: '#eef3fa', n: '#c9d8ea', o: '#8fa8c4' }, leaf: ['#ffffff', '#e8ecff'] },
};
const SORD = ['spring', 'summer', 'autumn', 'winter'];
const seasonOf = d => SORD[Math.floor(Math.max(0, (d || 1) - 1) / SLEN) % 4];
const seasonK = () => G ? seasonOf(G.day) : 'spring';
const SE = () => SEAS[seasonK()];
const seasonDay = () => ((Math.max(1, G.day) - 1) % SLEN) + 1;
// colours as the world started (summer is the island's own look)
const SBASE = { col: {}, biome: {}, leaf: LCOLS.tree.slice(), jleaf: LCOLS.jtree.slice(), tree: null, jtree: null };
COL.fl1 = hex('#ffd24a'); COL.fl2 = hex('#e5484d');
for (const k of ['grass', 'grass2', 'jgrass', 'tuft', 'fl1', 'fl2']) SBASE.col[k] = COL[k];
for (const k of ['palm', 'reef', 'jungle']) SBASE.biome[k] = BIOME[k][5];
const SBIOME = { // grass on the other green islands
  spring: { palm: ['#cce872', '#b8da60'], reef: ['#cfd890', '#bcc47c'], jungle: ['#86b84a', '#68a83e'] },
  autumn: { palm: ['#d6c860', '#c8a64e'], reef: ['#d6c27e', '#c4a468'], jungle: ['#b0983e', '#9a7a34'] },
  winter: { palm: ['#eef2f6', '#dde5ee'], reef: ['#e9eef4', '#d6dfe9'], jungle: ['#dfe8f0', '#c9d6e3'] },
};
const STREE = {};
function treeSkin(base, s) {
  const key = base + '_' + s; if (STREE[key]) return STREE[key];
  const src = SEAS[s].tree; if (!src) return null;
  const m = base === 'jtree' && s !== 'winter' ? { m: shade(src.m, -.08), n: shade(src.n, -.1), o: shade(src.o, -.1) } : src;
  addSpr('__t', recol('tree', m), A.s.tree.ox, A.s.tree.oy); STREE[key] = S.__t; delete S.__t; return STREE[key];
}
function shade(h, k) { const c = hex(h); return '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v * (1 + k)))).toString(16).padStart(2, '0')).join(''); }
let SEASON_ON = null;
function applySeason(force) {
  const s = seasonK(); if (s === SEASON_ON && !force) return; SEASON_ON = s;
  const E = SEAS[s];
  for (const k in SBASE.col) COL[k] = E.pal && E.pal[k] ? hex(E.pal[k]) : SBASE.col[k];
  for (const k in SBASE.biome) BIOME[k][5] = SBIOME[s] ? SBIOME[s][k].map(hex) : SBASE.biome[k];
  if (!SBASE.tree) { SBASE.tree = S.tree; SBASE.jtree = S.jtree; }
  S.tree = treeSkin('tree', s) || SBASE.tree; S.jtree = treeSkin('jtree', s) || SBASE.jtree;
  LCOLS.tree = E.leaf || SBASE.leaf; LCOLS.jtree = E.leaf || SBASE.jleaf;
  chunks.clear(); WCH.clear();
  seasonHud(true);
}
// crops: in-season ones grow faster, winter slows nearly everything
function seasonGrow(crop) {
  const E = SE(); if (seasonK() === 'winter') return crop === 'herb' ? .7 : E.grow;
  return E.crop.includes(crop) ? 1.3 : 1;
}
const seasonDry = () => SE().dry || 1;
const seasonHunger = () => SE().hunger * (seasonK() === 'winter' && G.x.buffs?.warm > 0 ? .8 : 1);
const seasonNight = () => SE().night;
function seasonZombie() { const E = SE(); return G.p.layer === 0 && (G.isle === 0 || isleAt(G.p.x, G.p.y) === 0) && rand() < (seasonK() === 'winter' ? .25 : .16) ? E.z : null; }
function seasonWx(W) { const m = SE().wx; for (const k in W) W[k] *= m[k] ?? 1; }
const seasonSnow = () => !!SE().snow && G.p.layer === 0;
function seasonSunrise(msgs) {
  const d = G.day; if (d < 2) return;
  if ((d - 1) % SLEN === 0) { const E = SE(); applySeason(); banner(`${E.n} comes to the harbor`, E.d); G.x.seasons = (G.x.seasons || 0) + 1; if (seasonK() === 'spring') G.x.years = (G.x.years || 0) + 1; }
  else if ((d - 1) % SLEN === SLEN - 1) msgs.push(`${SEAS[seasonOf(d + 1)].n} starts tomorrow`);
}
// ---- HUD: a small season badge under the day ----
const SICON = {
  spring: pat(['.P.P.', 'PwPwP', '.PyP.', 'PwPwP', '.PgP.', '..g..']),
  summer: pat(['y.y.y', '.yyy.', 'yyoyy', '.yyy.', 'y.y.y']),
  autumn: pat(['..b..', '.oxo.', 'oxoxo', '.oxo.', '..o..']),
  winter: pat(['..w..', 'w.w.w', '.www.', 'wwIww', '.www.', 'w.w.w', '..w..']),
};
if (!$('season')) { const b = el('div', { class: 'panel', id: 'season', role: 'status', html: '<img class="ico" alt=""><span></span>' }); $('phase').after(b); }
function seasonHud(force) {
  const b = $('season'); if (!G || !G.x) return;
  const s = seasonK(), k = s + seasonDay() + (G.visit ? 'v' : ''); if (b.dataset.k === k && !force) return; b.dataset.k = k;
  b.querySelector('img').src = 'img/ic_' + s + '_24.png'; b.querySelector('span').textContent = `${SEAS[s].n.toUpperCase()} ${seasonDay()}/${SLEN}`;
  b.dataset.s = s; b.title = SEAS[s].d; b.setAttribute('aria-label', `${SEAS[s].n}, day ${seasonDay()} of ${SLEN}. ${SEAS[s].d}`);
}
function seasonHTML() {
  const s = seasonK(), E = SEAS[s], nx = SEAS[seasonOf(G.day + SLEN - seasonDay() + 1)];
  return `<h3>${esc(E.n)} · day ${seasonDay()} of ${SLEN}</h3><p class="fine">${esc(E.d)}</p><p class="fine">Next: ${esc(nx.n)} in ${SLEN - seasonDay() + 1} day${SLEN - seasonDay() ? 's' : ''}.</p>`;
}
XT.season = () => ({ k: seasonK(), day: seasonDay(), dayLen: G.dayLen, grass: COL.grass.slice(), tree: S.tree === SBASE.tree ? 'base' : 'skin' });
XT.applySeason = () => applySeason(true);

// ---- x_r_ranch.js ----
// ================= animals: hens and goats =================
// Wild hens and goats roam Harbor Isle. Feed one and it follows you; walk it to a henhouse or goat pen and it
// moves in. Every morning hens lay eggs and goats give milk (more if you put out feed, and in winter only if
// you do). Eggs and milk cook into new meals. At night the dead go for the animals, so build pens inside your
// walls, or guard them.
const RANP = {
  hen: ['....r..', '...wwr.', '...wky.', 'wwwwww.', 'wwSwww.', '.wwww..', '..y.y..'],
  hen2: ['....r..', '...wwr.', '...wky.', 'wwwwww.', 'wwSwww.', '.wwww..', '.y..y..'],
  peck: ['.......', '.......', 'wwww...', 'wwSwwr.', '.wwwwwr', '.wwwwky', '..y.y..'],
  goat: ['........s.s.', '........ss..', '........eeee', '.......eekeq', 'e.eeeeeeee..', '.eeeqqeeeS..', '.eeeeeeeee..', '.e.e...e.e..', '.s.s...s.s..'],
  goat2: ['........s.s.', '........ss..', '........eeee', '.......eekeq', 'e.eeeeeeee..', '.eeeqqeeeS..', '.eeeeeeeee..', '..e.e...e.e.', '..s.s...s.s.'],
  graze: ['............', '............', '............', 'e.eeeeeeee..', '.eeeqqeeeess', '.eeeeeeeeeek', '.eeeeeeee.eq', '.e.e...e.e..', '.s.s...s.s..'],
  henhouse: ['.......rr.......', '.....rrrrrr.....', '...rrrrrrrrrr...', '.rrrrrrrrrrrrrr.', 'rrrrrrrrrrrrrrrr', '.llllllllllllll.', '.ltttltttltttll.', '.llllllllllllll.', '.lttkkkktttyttl.', '.lllkkkkllllll.', '.ltlkkkkltttll.', '.lllkkkkllllll.', '.bbbbbbbbbbbbbb.', '....ttt.........', '...ttt..........'],
  penback: ['b..........b..........b.', 'blllllllllllllllllllllb', 'b..........b..........b', 'blllllllllllllllllllllb', 'b...yoy...........ssss.', 'b..yoyoy..........skkkb', 'b..........b..........b'],
  penfront: ['b..........b..........b', 'blllllllllllllllllllllb', 'b..........b..........b', 'bbllllllllllllllllllllbb'],
  egg: ['.ee.', 'eeee', 'eeee', '.ee.'],
  milk: ['.SS.', 'swws', 'swws', 'swws', 'ssss'],
};
const RANI = {}; for (const k in RANP) { const c = pat(RANP[k]); RANI[k] = [c, flipped(c)]; }
regS('henhouse', RANI.henhouse[0], 0, -1); regS('goatpen', pat([...RANP.penback, '.'.repeat(23), '.'.repeat(23), '.'.repeat(23), '.'.repeat(23), '.'.repeat(23), ...RANP.penfront]), 0, 0);
PIU.r_hen = RANI.hen[0].toDataURL(); PIU.r_goat = RANI.goat[0].toDataURL();
const RFOOD = {
  egg: ['.ee.', 'eeee', 'eeee', 'eeee', '.ee.'], milk: ['.SS.', 'S..S', 'swws', 'swws', 'swws', 'ssss'],
  meal_egg: ['.ee.ee.', 'eyyeyye', 'eyyeyye', '.ee.ee.', 'wwwwwww', '.wwwww.'],
  meal_omelette: ['.......', '.yyyyy.', 'yygyyyy', 'yyyyyyy', 'wwwwwww', '.wwwww.'],
  meal_pie: ['..w.w..', '.ttttt.', 'tlolotl', 'tooooot', 'bbbbbbb'],
  meal_milk: ['..w.w..', '.w.w...', 'SSSSS..', 'SwwwSSS', 'SwwwS.S', '.SSS.S.'],
};
for (const k in RFOOD) PIU['f_' + k] = pat(RFOOD[k]).toDataURL();
Object.assign(FOODS, {
  milk: { h: 10, hp: 1 },
  meal_egg: { h: 28, hp: 1, n: 'Boiled eggs', d: 'Heals 1 heart' },
  meal_omelette: { h: 50, hp: 2, n: 'Herb omelette', d: 'Heals 2 hearts' },
  meal_milk: { h: 20, hp: 2, buff: 'warm', n: 'Warm milk', d: 'Heals 2 hearts. Warm: frost and spit can\'t slow you for 3 minutes' },
  meal_pie: { h: 85, hp: 3, buff: 'fed', n: 'Pumpkin pie', d: 'Heals 3 hearts. Well fed: move faster for 3 minutes' },
});
const RREC = [['meal_egg', { egg: 2 }], ['meal_omelette', { egg: 2, herb: 1, food: 1 }], ['meal_milk', { milk: 1, herb: 1 }], ['meal_pie', { pumpkin: 1, egg: 2, milk: 1, corn: 1 }]];
RECIPES.push(...RREC);
Object.assign(ITEMDEF, { egg: { n: 'Eggs', d: 'Laid by your hens. Cook them at the fire', ic: PIU.f_egg }, milk: { n: 'Milk', d: 'From your goats. Drink it (use) or cook with it', ic: PIU.f_milk } });
for (const [k] of RREC) ITEMDEF[k] = { n: FOODS[k].n, d: 'Use to eat. ' + FOODS[k].d, ic: PIU['f_' + k] };
for (const k of ['egg', 'milk', ...RREC.map(r => r[0])]) { IC[k] = ITEMDEF[k].ic; RNAME[k] = ITEMDEF[k].n.toLowerCase(); }
BUILDS.splice(BUILDS.findIndex(b => b.id === 'plot') + 1, 0,
  { id: 'henhouse', name: 'Henhouse', d: 'Home for 3 hens. They lay eggs every morning', cost: { wood: 8, fiber: 4 }, w: 16, h: 16, spr: 'henhouse' },
  { id: 'goatpen', name: 'Goat pen', d: 'Home for 2 goats. They give milk every morning', cost: { wood: 10, stone: 4, fiber: 2 }, w: 24, h: 16, spr: 'goatpen' });
const RAN = {
  hen: { n: 'hen', pen: 'henhouse', cap: 3, price: 10, feed: 'corn', feedN: 1, feedT: 'corn', make: 'egg', max: 12, spd: 34, raid: 10, food: [['corn', 1], ['seed_corn', 1], ['seed_herb', 1], ['seed_pumpkin', 1], ['food', 1]] },
  goat: { n: 'goat', pen: 'goatpen', cap: 2, price: 18, feed: 'fiber', feedN: 3, feedT: 'hay (3 fiber)', make: 'milk', max: 8, spd: 40, raid: 6, food: [['fiber', 2], ['herb', 1]] },
};
const penKey = b => b.x + ',' + b.y;
const penKind = b => b.kind === 'henhouse' ? 'hen' : b.kind === 'goatpen' ? 'goat' : null;
function penOf(b) { const x = G.x; x.pens = x.pens || {}; return x.pens[penKey(b)] ||= { n: 0, out: 0, feed: 0 }; }
let WILD = []; const PENA = new Map();
function ranchInit() {
  WILD = []; PENA.clear(); const x = G.x;
  if (G.visit || G.coop?.guest) return;
  const save = rs; rs = 777 + (x.wildGen || 0) * 31;
  for (let i = 0; i < 5; i++) wildAdd('hen', 160, 640);
  for (let i = 0; i < 3; i++) wildAdd('goat', 320, 900);
  rs = save;
  for (const k of x.flock || []) if (RAN[k]) WILD.push(animal(k, G.p.x - 10 - rand() * 10, G.p.y + 6, 'follow'));
}
function animal(k, ax, ay, mode) { return { k, x: ax, y: ay, hx: ax, hy: ay, tx: ax, ty: ay, face: 1, mode, t: rand() * 5, moving: 0, peck: 0 }; }
function wildAdd(k, a, b) { let q = null; for (let i = 0; i < 40 && !q; i++) { const c = randomLand(5, a, b); if (c && isleAt(c[0], c[1]) === 0) q = c; } if (q) WILD.push(animal(k, q[0], q[1], 'wild')); }
const followers = () => WILD.filter(a => a.mode === 'follow');
function penAt(x, y, r, kind) { let best = null, bd = r; for (const b of G.builds) { if (b.layer || !penKind(b) || (kind && penKind(b) !== kind)) continue; const d = Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y); if (d < bd) { bd = d; best = b; } } return best; }
function updateRanch(dt) {
  if (G.visit || coopGuest()) return; const p = G.p, x = G.x, night = G.phase !== 'day';
  // animals following you, or wandering
  const fl = followers(); let i = 0;
  for (const a of WILD) {
    a.t += dt; a.peck = Math.max(0, a.peck - dt);
    if (a.mode === 'follow') {
      if (p.layer !== 0 || p.boat) { a.moving = 0; continue; }
      const k = fl.indexOf(a), tx = p.x - p.face * (12 + k * 9), ty = p.y + 6 + (k % 2) * 4;
      const home = penAt(a.x, a.y, 50, a.k);
      if (home && penOf(home).n < RAN[a.k].cap) { penOf(home).n++; a.gone = 1; x.animals = (x.animals || 0) + 1; burst(a.x, a.y - 4, '#ff8fb1', 6, 14); sfx(a.k === 'hen' ? 1200 : 300, .1, 'triangle', .04, a.k === 'hen' ? -400 : 80); toast(`The ${RAN[a.k].n} moved into the ${a.k === 'hen' ? 'henhouse' : 'goat pen'} (${penOf(home).n}/${RAN[a.k].cap})`); continue; }
      moveTo(a, tx, ty, dt, Math.hypot(tx - a.x, ty - a.y) > 50 ? RAN[a.k].spd * 2 : RAN[a.k].spd * 1.3);
      if (Math.hypot(p.x - a.x, p.y - a.y) > 320) { a.x = p.x - 12; a.y = p.y + 6; }
    } else {
      if (Math.abs(a.x - p.x) > 700 || Math.abs(a.y - p.y) > 600) continue;
      if (a.t > 2.5 + (a.k === 'goat' ? 2 : 0)) { a.t = rand(); const r = rand() * 30; a.tx = a.hx + (rand() - .5) * 2 * r; a.ty = a.hy + (rand() - .5) * r; if (rand() < .4) a.peck = 1.2; }
      if (a.peck > 0) a.moving = 0; else moveTo(a, a.tx, a.ty, dt, RAN[a.k].spd * .45);
      if (Math.hypot(p.x - a.x, p.y - a.y) < 70 && rand() < dt * .08) animalSound(a.k);
    }
    i++;
  }
  WILD = WILD.filter(a => !a.gone);
  x.flock = followers().map(a => a.k);
  // the dead go for penned animals at night
  for (const b of G.builds) { const k = penKind(b); if (!k || b.layer) continue; const pn = penOf(b); if (!pn.n) { pn.raid = 0; continue; }
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const z = night ? nearest(G.zs, cx, cy, 20, o => [o.x, o.y], o => o.layer === 0 && o.hp > 0 && !o.under) : null;
    if (z) { pn.raid = (pn.raid || 0) + dt; if (rand() < dt * 3) G.parts.push({ x: cx + (rand() - .5) * 10, y: cy - 6, vx: (rand() - .5) * 20, vy: -20, life: .5, col: k === 'hen' ? '#ffffff' : '#f4f1d8', layer: 0 });
      if (pn.raid > RAN[k].raid) { pn.raid = 0; pn.n--; x.lostAnimals = (x.lostAnimals || 0) + 1; toast(`The dead broke into your ${k === 'hen' ? 'henhouse' : 'goat pen'}! You lost a ${RAN[k].n}`); animalSound(k); } }
    else pn.raid = Math.max(0, (pn.raid || 0) - dt * .5);
  }
}
function moveTo(a, tx, ty, dt, sp) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
  if (d < 2) { a.moving = 0; return; }
  const s = Math.min(d, sp * dt), nx = a.x + dx / d * s, ny = a.y + dy / d * s;
  if (tAt(nx, ny) >= 3) { a.x = nx; a.y = ny; } else { a.tx = a.hx; a.ty = a.hy; }
  if (Math.abs(dx) > .5) a.face = dx > 0 ? 1 : -1; a.moving += dt;
}
function animalSound(k) { if (k === 'hen') { sfx(1100, .05, 'square', .02, -300); setTimeout(() => sfx(900, .07, 'square', .02, -200), 90); } else sfx(330, .28, 'sawtooth', .02, 40); }
// mornings: eggs and milk
function ranchSunrise(msgs) {
  const x = G.x; if (!x.pens) return; const have = new Set(G.builds.map(penKey)); let eggs = 0, milk = 0;
  for (const key in x.pens) if (!have.has(key)) delete x.pens[key];
  for (const b of G.builds) { const k = penKind(b); if (!k) continue; const pn = penOf(b), R = RAN[k]; if (!pn.n) continue;
    let n = pn.n * (pn.feed > 0 ? 2 : 1); if (seasonK() === 'winter' && !(pn.feed > 0)) n = Math.floor(pn.n / 2);
    if (pn.feed > 0) pn.feed--;
    const add = Math.min(R.max - pn.out, n); pn.out += Math.max(0, add); if (k === 'hen') eggs += Math.max(0, add); else milk += Math.max(0, add); }
  if (eggs) msgs.push(`your hens laid ${eggs} egg${eggs > 1 ? 's' : ''}`); if (milk) msgs.push(`${milk} milk from the goats`);
  if (WILD.filter(a => a.mode === 'wild').length < 4) { x.wildGen = (x.wildGen || 0) + 1; wildAdd(rand() < .6 ? 'hen' : 'goat', 200, 800); }
}
// pressing act at a pen or an animal
function ranchContext() {
  const p = G.p; if (p.layer !== 0 || p.boat) return null;
  const a = nearest(WILD, p.x, p.y, 13, o => [o.x, o.y], o => o.mode === 'wild');
  if (a) { const R = RAN[a.k], f = R.food.find(([k, n]) => invCount(k) >= n);
    if (followers().length >= 5) return { t: 'You can only lead 5 animals at once', fn: () => {} };
    return f ? { t: `Feed the ${R.n} (${f[1]} ${RNAME[f[0]] || f[0]}) so it follows you`, fn: () => tame(a, f) } : { t: a.k === 'hen' ? 'A wild hen. Bring corn, seeds or food' : 'A wild goat. Bring 2 fiber or a herb', fn: () => animalSound(a.k) }; }
  const b = penAt(p.x, p.y + 4, 20); if (!b) return null;
  const k = penKind(b), R = RAN[k], pn = penOf(b), item = R.make, nm = k === 'hen' ? 'Henhouse' : 'Goat pen';
  if (pn.out > 0) return { t: `Collect ${pn.out} ${item === 'egg' ? 'egg' + (pn.out > 1 ? 's' : '') : 'milk'}`, fn: () => { const n = pn.out; pn.out = 0; give(item, n); x2(k === 'hen' ? 'eggsGot' : 'milkGot', n); toast(`+${n} ${RNAME[item]}`); sfx(700, .08, 'triangle', .05, 200); burst(b.x + b.w / 2, b.y + 4, '#f4f1d8', 6, 16); } };
  if (pn.n && !(pn.feed > 0) && invCount(R.feed) >= R.feedN) return { t: `Put out ${R.feedT}: double ${item} tomorrow`, fn: () => { invRemove(R.feed, R.feedN); pn.feed = 2; toast(`Fed for 2 mornings. ${pn.n} ${R.n}${pn.n > 1 ? 's' : ''} will make more ${item === 'egg' ? 'eggs' : 'milk'}`); sfx(500, .06, 'triangle', .05); } };
  if (pn.n < R.cap && G.coins >= R.price && !followers().some(f => f.k === k)) return { t: `${nm} ${pn.n}/${R.cap}: buy a ${R.n} (${R.price} coins)`, fn: () => { if (G.coins < R.price) return; G.coins -= R.price; pn.n++; G.x.animals = (G.x.animals || 0) + 1; toast(`A ${R.n} moves in (${pn.n}/${R.cap})`); animalSound(k); hudUpdate(); } };
  return { t: `${nm}: ${pn.n}/${R.cap} ${R.n}s${pn.feed > 0 ? ' · fed' : ''}${pn.n ? ' · ' + (item === 'egg' ? 'eggs' : 'milk') + ' every morning' : ' · lead a wild ' + R.n + ' here'}`, fn: () => { if (pn.n) animalSound(k); } };
}
function x2(k, n) { G.x[k] = (G.x[k] || 0) + n; }
function tame(a, f) {
  if (invCount(f[0]) < f[1]) return; invRemove(f[0], f[1]); a.mode = 'follow'; G.x.tamed = (G.x.tamed || 0) + 1;
  for (let k = 0; k < 4; k++) G.parts.push({ x: a.x + (rand() - .5) * 8, y: a.y - 8, vx: (rand() - .5) * 10, vy: -18, life: .7, col: '#ff8fb1', layer: 0 });
  animalSound(a.k); toast(`The ${RAN[a.k].n} follows you. Lead it to a ${a.k === 'hen' ? 'henhouse' : 'goat pen'} (Build menu)`); tip('animals');
}
// ---- drawing ----
function penAnimals(b) {
  const k = penKind(b), pn = penOf(b), key = penKey(b); let arr = PENA.get(key);
  if (!arr || arr.length !== pn.n) { arr = []; for (let i = 0; i < pn.n; i++) { const a = animal(k, 0, 0, 'pen'); arr.push(a); } PENA.set(key, arr); arr.forEach((a, i) => penSpot(b, a, i, true)); }
  return arr;
}
function penSpot(b, a, i, snap) {
  const k = penKind(b); let tx, ty;
  if (k === 'hen') { tx = b.x + 2 + rand() * 18 - 2; ty = b.y + 17 + rand() * 9; } else { tx = b.x + 4 + rand() * 14; ty = b.y + 10 + rand() * 5; }
  a.tx = tx; a.ty = ty; if (snap) { a.x = tx; a.y = ty; }
}
function drawRanch(L) {
  if (G.p.layer !== 0 || G.visit) return; const night = G.phase !== 'day';
  for (const a of WILD) if (vis(a.x, a.y, 20)) L.push([a.y, () => drawAnimal(a)]);
  for (const b of G.builds) { const k = penKind(b); if (!k || b.layer || !vis(b.x + 12, b.y + 8, 40)) continue;
    if (k === 'hen' && night) continue; // asleep inside
    for (const [i, a] of penAnimals(b).entries()) { a.t += .016; if (a.t > 2 + i) { a.t = rand(); if (rand() < .5) penSpot(b, a, i); else a.peck = 1; }
      a.peck = Math.max(0, a.peck - .016); if (!a.peck) { const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy); if (d > 1) { a.x += dx / d * .35; a.y += dy / d * .35; a.face = dx > 0 ? 1 : -1; a.moving += .016; } else a.moving = 0; }
      L.push([a.y, () => drawAnimal(a)]); }
  }
}
function drawAnimal(a) {
  if (a.k === 'goat' && drawGoatV2(a)) { if (a.mode === 'follow' && Math.floor(time * 2) % 2) px(a.x, a.y - 14, '#ff8fb1'); return; }
  if (a.k === 'hen' && drawChicken(a)) { if (a.mode === 'follow' && Math.floor(time * 2) % 2) px(a.x, a.y - 10, '#ff8fb1'); return; }
  const f = a.face < 0 ? 1 : 0, step = a.moving > 0 && Math.floor(time * 8) % 2;
  const im = a.k === 'hen' ? (a.peck > 0 && Math.floor(time * 5) % 2 ? RANI.peck : step ? RANI.hen2 : RANI.hen) : (a.peck > 0 ? RANI.graze : step ? RANI.goat2 : RANI.goat);
  const c = im[f]; ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(Math.round(a.x) - (a.k === 'hen' ? 3 : 5), Math.round(a.y), a.k === 'hen' ? 7 : 11, 1);
  ctx.drawImage(c, Math.round(a.x - c.width / 2), Math.round(a.y - c.height + 1));
  if (a.mode === 'follow' && Math.floor(time * 2) % 2) px(a.x, a.y - c.height - 2, '#ff8fb1');
}
function ranchDrawBuild(b, L) {
  if (b.kind === 'henhouse') L.push([b.y + 13, () => { at('henhouse', b.x, b.y - 1); const pn = penOf(b); if (pn.out > 0) { const n = Math.min(3, pn.out); for (let i = 0; i < n; i++) ctx.drawImage(RANI.egg[0], b.x + 10 + i * 3, b.y + 13); } }]);
  else if (b.kind === 'goatpen') { L.push([b.y + 4, () => wBottom('penback', b.x + 12, b.y + 12, false, 0) || ctx.drawImage(RANI.penback[0], b.x, b.y)]); L.push([b.y + 16, () => { wBottom('penfront', b.x + 12, b.y + 17, false, 0) || ctx.drawImage(RANI.penfront[0], b.x, b.y + 12); const pn = penOf(b); if (pn.out > 0) ctx.drawImage(RANI.milk[0], b.x + 18, b.y + 7); }]); }
}
function ranchMini(g) { g.fillStyle = '#ffffff'; for (const a of WILD) if (a.mode === 'wild' && G.x.mapAnimals) g.fillRect(a.x / MMS | 0, a.y / MMS | 0, 1, 1); }
XT.ranch = () => ({ wild: WILD.map(a => [a.k, a.mode, a.x | 0, a.y | 0]), pens: JSON.parse(JSON.stringify(G.x.pens || {})), flock: G.x.flock });
XT.tame = i => { const a = WILD.filter(q => q.mode === 'wild')[i]; if (a) { a.mode = 'follow'; } return !!a; };
XT.ranchSunrise = () => { const m = []; ranchSunrise(m); return m; };
XT.ranchCtx = () => ranchContext();

// ---- x_s_access.js ----
// ================= accessibility: key remapping, text size, colour vision, effects quality =================
// ---- keyboard remapping ----
// The game still listens for its own keys; a key you pick is translated to the action's original key before
// the game sees it, and the original key stops doing that action.
const KACT = [
  ['up', 'Move up', 'w'], ['left', 'Move left', 'a'], ['down', 'Move down', 's'], ['right', 'Move right', 'd'],
  ['act', 'Act / attack', ' '], ['use', 'Use item', 'e'], ['ability', 'Ability', 'q'], ['dig', 'Dig', 'g'], ['eat', 'Eat', 'f'],
  ['bandage', 'Bandage', 'h'], ['bag', 'Bag', 'i'], ['craft', 'Craft', 'c'], ['build', 'Build mode', 'b'], ['map', 'Map', 'm'], ['pause', 'Pause', 'p'],
];
const KDEF = Object.fromEntries(KACT.map(a => [a[0], a[2]]));
const KFIXED = new Set(['escape', 'tab', 'enter', 'j', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
if (!SET.keys || typeof SET.keys !== 'object') SET.keys = {};
const bindOf = a => { const k = SET.keys[a]; return typeof k === 'string' && k.length && k.length < 16 ? k : KDEF[a]; };
const keyName = k => k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1);
let KMAP = null; // pressed key → original key, and original keys that no longer do anything
function remapBuild() {
  const to = {}, dead = new Set(); let any = false;
  for (const [a] of KACT) { const b = bindOf(a), d = KDEF[a]; if (b !== d) { any = true; to[b] = d; dead.add(d); } }
  for (const k in to) dead.delete(k);
  KMAP = any ? { to, dead } : null; keysHint();
}
let KCAP = null; // the settings screen is waiting for a key
function remapKey(e) {
  if (!e.isTrusted || !KMAP && !KCAP) return;
  if (KCAP && e.type === 'keydown') { e.preventDefault(); e.stopImmediatePropagation(); KCAP(e.key.toLowerCase()); return; }
  if (!KMAP || window.Rally?.isOpen || window.Casino?.isOpen) return;
  if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (KMAP.to[k] !== undefined) { e.preventDefault(); e.stopImmediatePropagation(); dispatchEvent(new KeyboardEvent(e.type, { key: KMAP.to[k], repeat: e.repeat, bubbles: true })); }
  else if (KMAP.dead.has(k)) { e.stopImmediatePropagation(); if (e.type === 'keyup') keys[k] = false; }
}
addEventListener('keydown', remapKey, true); addEventListener('keyup', remapKey, true);
function keysHint() {
  const h = document.querySelector('header .keys'); if (!h) return;
  const mv = ['up', 'left', 'down', 'right'].map(a => keyName(bindOf(a))).join('');
  h.textContent = `Move ${mv === 'WASD' ? 'WASD' : mv} · Act ${keyName(bindOf('act'))} · Bag ${keyName(bindOf('bag'))} · Craft ${keyName(bindOf('craft'))} · Build ${keyName(bindOf('build'))} · Use item ${keyName(bindOf('use'))} · Ability ${keyName(bindOf('ability'))} · Dig ${keyName(bindOf('dig'))} · Map ${keyName(bindOf('map'))}`;
  for (const a of ['act', 'craft', 'build', 'bag', 'map', 'use', 'ability', 'dig', 'eat']) KL[a][0] = keyName(bindOf(a));
  KL.move[0] = ['up', 'left', 'down', 'right'].map(a => keyName(bindOf(a))).join('');
  KL.move[0] = KL.move[0] === 'WASD' ? 'WASD' : KL.move[0] + ' or arrows';
  const a = $('act'); if (a) a.dataset.k = ''; if (G && G.x) coachHud(true);
}
// ---- colour vision: a daltonising colour matrix over the whole game frame ----
// Machado et al. (2009) simulation matrices; lost contrast is shifted into channels the viewer can see (Fidaner et al.)
const CBSIM = {
  prot: [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]],
  deut: [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.011820, .042940, .968881]],
  trit: [[1.255528, -.076749, -.178779], [-.078411, .930809, .147602], [.004733, .691367, .303900]],
};
const CBSHORT = { off: 'Normal', deut: 'Deuteranopia', prot: 'Protanopia', trit: 'Tritanopia' };
const CBNAME = { off: 'Off', deut: 'Red-green (deuteranopia)', prot: 'Red-green (protanopia)', trit: 'Blue-yellow (tritanopia)' };
function cbMatrix(t) {
  const S = CBSIM[t], sh = t === 'trit' ? [[1, 0, .7], [0, 1, .7], [0, 0, 0]] : [[0, 0, 0], [.7, 1, 0], [.7, 0, 1]];
  const E = [0, 1, 2].map(i => [0, 1, 2].map(j => (i === j ? 1 : 0) - S[i][j]));
  const M = [0, 1, 2].map(i => [0, 1, 2].map(j => (i === j ? 1 : 0) + [0, 1, 2].reduce((s, k) => s + sh[i][k] * E[k][j], 0)));
  return M.map(r => [...r.map(v => +v.toFixed(4)), 0].join(' ')).join(' ') + ' 0 0 0 1 0';
}
{
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.setAttribute('aria-hidden', 'true'); svg.style.position = 'absolute';
  for (const t in CBSIM) { const f = document.createElementNS(ns, 'filter'); f.id = 'cb-' + t; f.setAttribute('color-interpolation-filters', 'sRGB');
    const m = document.createElementNS(ns, 'feColorMatrix'); m.setAttribute('type', 'matrix'); m.setAttribute('values', cbMatrix(t)); f.appendChild(m); svg.appendChild(f); }
  document.body.appendChild(svg);
}
// ---- applying settings ----
const TSIZE = { s: .9, m: 1, l: 1.15, xl: 1.3 };
function applyAccess() {
  const b = document.body; b.dataset.text = TSIZE[SET.text] ? SET.text : 'm';
  const cb = CBSIM[SET.cb] ? SET.cb : 'off'; b.dataset.cb = cb; $('frame').style.filter = cb === 'off' ? '' : `url(#cb-${cb})`;
  if (SET.qual !== 'auto' && SET.qual != null && QNAME[+SET.qual]) QUAL.tier = +SET.qual;
}
const applySet0 = applySet; applySet = function () { applySet0(); applyAccess(); };
// ---- the settings screen ----
{
  const card = $('settings').querySelector('.card'), done = $('s_done').parentNode;
  const box = el('div', { id: 's_access' }); card.insertBefore(box, done.previousElementSibling);
  box.innerHTML = `<div class="field">Text size<div class="ltabs" role="group" aria-label="Text size">${Object.keys(TSIZE).map(k => `<button type="button" class="btn small" data-tx="${k}">${{ s: 'Small', m: 'Normal', l: 'Large', xl: 'Huge' }[k]}</button>`).join('')}</div></div>
  <div class="field">Colour vision<div class="ltabs wrap" role="group" aria-label="Colour vision">${Object.entries(CBSHORT).map(([k, n]) => `<button type="button" class="btn small" data-cb="${k}" title="${CBNAME[k]}">${n}</button>`).join('')}</div></div>
  <p class="fine">Red-green: deuteranopia or protanopia. Blue-yellow: tritanopia. Shifts the game's colours so ones that look alike pull apart.</p>
  <div class="field">Effects quality<div class="ltabs wrap" role="group" aria-label="Effects quality"><button type="button" class="btn small" data-qq="auto">Auto</button>${QNAME.map((n, i) => `<button type="button" class="btn small" data-qq="${i}">${n}</button>`).join('')}</div></div>
  <details class="keymap"><summary>Keyboard controls</summary><p class="fine">Pick an action, then press the key you want. Arrow keys, Enter, Esc and the number keys always keep their jobs.</p><div id="s_keys"></div><div class="row"><button type="button" class="btn small" id="s_kreset">Reset keys</button></div></details>`;
  const kbox = $('s_keys');
  const sync = () => {
    box.querySelectorAll('[data-tx]').forEach(b => { const on = b.dataset.tx === (SET.text || 'm'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    box.querySelectorAll('[data-qq]').forEach(b => { const on = b.dataset.qq === String(SET.qual ?? 'auto'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    box.querySelectorAll('[data-cb]').forEach(b => { const on = b.dataset.cb === (CBSIM[SET.cb] ? SET.cb : 'off'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    kbox.innerHTML = KACT.map(([a, n]) => `<div class="krow"><span>${esc(n)}</span><button type="button" class="btn small" data-km="${a}" aria-label="${esc(n)}: ${esc(keyName(bindOf(a)))}. Change">${esc(keyName(bindOf(a)))}</button></div>`).join('');
    kbox.querySelectorAll('[data-km]').forEach(b => b.onclick = () => capture(b));
  };
  const capture = b => {
    const a = b.dataset.km; b.textContent = 'Press a key…'; b.classList.add('wait');
    KCAP = k => { KCAP = null; b.classList.remove('wait');
      if (k === 'escape' || KFIXED.has(k)) { if (k !== 'escape') toast(`${keyName(k)} can't be changed`); sync(); return; }
      const other = KACT.find(([o]) => o !== a && bindOf(o) === k);
      if (other) SET.keys[other[0]] = bindOf(a);   // swap, so no action is left without a key
      SET.keys[a] = k; for (const [o] of KACT) if (SET.keys[o] === KDEF[o]) delete SET.keys[o];
      saveSet(); remapBuild(); sync(); kbox.querySelector(`[data-km="${a}"]`)?.focus();
    };
  };
  box.querySelectorAll('[data-tx]').forEach(b => b.onclick = () => { SET.text = b.dataset.tx; saveSet(); sync(); });
  box.querySelectorAll('[data-qq]').forEach(b => b.onclick = () => { SET.qual = b.dataset.qq === 'auto' ? 'auto' : +b.dataset.qq; if (SET.qual === 'auto') QUAL.tier = 0; saveSet(); sync(); $('s_q').textContent = `Effects quality: ${QNAME[QUAL.tier]}`; });
  box.querySelectorAll('[data-cb]').forEach(b => b.onclick = () => { SET.cb = b.dataset.cb; saveSet(); sync(); });
  $('s_kreset').onclick = () => { SET.keys = {}; saveSet(); remapBuild(); sync(); toast('Keys reset'); };
  const open0 = window.openSettings; window.openSettings = from => { sync(); open0(from); };
  $('settings').addEventListener('keydown', e => { if (KCAP) e.stopPropagation(); }, true);
}
remapBuild(); applyAccess();
XT.remap = () => ({ map: KMAP && { to: { ...KMAP.to }, dead: [...KMAP.dead] }, keys: { ...SET.keys } });
XT.cbMatrix = t => cbMatrix(t);

// ---- x_t_sound.js ----
// ================= ambience and zombie groans =================
// Waves that swell louder near the shore, birds and gulls by day, crickets, frogs and owls at night, cave
// drips, the volcano's rumble and the ghost isle's hum. The dead groan now and then: louder the closer they
// are, and from the side they're on, so you hear them coming before you see them. All made from oscillators
// and filtered noise, like the rest of the game's sound.
if (SET.amb == null) SET.amb = 1;
let AMB = null;
const ambOn = () => !!(ac && G && running && !paused && !muted && SET.sfx > 0 && !(window.Rally && Rally.isOpen) && !(window.Casino && Casino.isOpen));
function ambNode(type, f, q, src) {
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ac.createGain(); g.gain.value = 0;
  if (!src) { src = ac.createBufferSource(); src.buffer = noiseBuf(); src.loop = true; src.start(0, Math.random() * 1.5); }
  src.connect(fl).connect(g).connect(AMB.out); return g;
}
function ambSetup() {
  AMB = { out: ac.createGain(), T: {} }; AMB.out.connect(ac.destination);
  AMB.wave = ambNode('lowpass', 380, .7); AMB.wave2 = ambNode('bandpass', 1100, .45); AMB.lava = ambNode('lowpass', 70, 1.2);
  const hum = ac.createOscillator(), hum2 = ac.createOscillator(), mix = ac.createGain(); hum.type = hum2.type = 'sine'; hum.frequency.value = 110; hum2.frequency.value = 164.3; mix.gain.value = .5;
  hum.connect(mix); hum2.connect(mix); hum.start(); hum2.start(); AMB.hum = ambNode('lowpass', 600, .5, mix);
  AMB.cave = ambNode('lowpass', 140, .8);
}
// a short sound panned to one side
function blip(at, f0, f1, dur, vol, type = 'sine', pan = 0, filt) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  let n = o.connect(g); if (filt) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filt; n = n.connect(fl); }
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n = n.connect(p); }
  n.connect(AMB.out); o.start(t); o.stop(t + dur + .03);
}
const rpan = () => (Math.random() - .5) * 1.6;
const AMBEV = {
  bird(v) { const pan = rpan(), base = 2400 + Math.random() * 1600, n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) blip(i * .11, base * (1 + (i % 2) * .15), base * (.85 + Math.random() * .4), .07, .02 * v, 'sine', pan); },
  gull(v) { const pan = rpan(); for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) blip(i * .32, 1350, 950, .26, .008 * v, 'triangle', pan, 2400); },
  cricket(v) { const pan = rpan(), f = 4300 + Math.random() * 500; for (let i = 0; i < 8; i++) blip(i * .045, f, f * .98, .025, .011 * v, 'sine', pan); },
  owl(v) { const pan = rpan(); blip(0, 390, 350, .22, .016 * v, 'sine', pan); blip(.42, 395, 330, .42, .016 * v, 'sine', pan); },
  frog(v) { const pan = rpan(); for (let i = 0; i < 3; i++) blip(i * .14, 210, 150, .1, .012 * v, 'square', pan, 700); },
  drip(v) { const pan = rpan(); blip(0, 1500 + Math.random() * 500, 600, .07, .02 * v, 'sine', pan); blip(.22, 1300, 500, .06, .006 * v, 'sine', -pan); },
  insect(v) { const pan = rpan(); blip(0, 5200, 5000, .6, .003 * v, 'sawtooth', pan, 6000); },
};
// how much open water is around you, 0 to 1
function shoreness(p) { let w = 0, n = 0; for (let r = 60; r <= 150; r += 45) for (let a = 0; a < 6.28; a += .785) { n++; if (tAt(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * .8) <= 1) w++; } return w / n; }
let ambShore = 0, ambTick = 0;
setInterval(() => {
  if (!ac) return;
  try {
    if (!AMB) ambSetup();
    const on = ambOn(), v = on ? SET.sfx * SET.amb : 0, t = ac.currentTime, p = G?.p;
    if (!on || !p) { for (const k of ['wave', 'wave2', 'lava', 'hum', 'cave']) AMB[k].gain.setTargetAtTime(0, t, .3); return; }
    const cave = p.layer === 1, kind = G.isle > 0 ? ISLES[G.isle].kind : 'home', night = G.phase !== 'day', s = seasonK();
    if (++ambTick % 4 === 0) ambShore = cave ? 0 : shoreness(p);
    const ms = performance.now() / 1000, swell = .55 + .45 * Math.sin(ms * .55) * Math.sin(ms * .21 + 1.3);
    AMB.wave.gain.setTargetAtTime((p.boat ? .7 : ambShore) * .09 * swell * v, t, .5);
    AMB.wave2.gain.setTargetAtTime((p.boat ? .5 : ambShore) * .016 * Math.max(0, swell - .3) * v, t, .4);
    AMB.lava.gain.setTargetAtTime(!cave && kind === 'iron' ? .09 * v : 0, t, 1);
    AMB.hum.gain.setTargetAtTime(!cave && kind === 'light' ? (night ? .012 : .006) * v : 0, t, 1.5);
    AMB.cave.gain.setTargetAtTime(cave ? .05 * v : 0, t, 1);
    // occasional sounds
    const T = AMB.T, dt = .15, R = (k, every, chance = 1) => { T[k] = (T[k] ?? Math.random() * every) - dt; if (T[k] <= 0) { T[k] = every * (.5 + Math.random()); if (Math.random() < chance) AMBEV[k](v); } };
    if (cave) { R('drip', 3.5); return; }
    const green = kind === 'home' || kind === 'palm' || kind === 'jungle' || kind === 'reef', rain = wxNow().rain;
    if (!night && green && s !== 'winter' && rain < .3) R('bird', s === 'spring' ? 3 : s === 'autumn' ? 9 : 5);
    if (!night && ambShore > .15 && kind !== 'frost' && kind !== 'iron') R('gull', 14, ambShore);
    if (night && s !== 'winter' && kind !== 'frost' && kind !== 'iron' && rain < .5) R('cricket', s === 'summer' ? 1.2 : 2.4);
    if (night && (kind === 'home' || kind === 'light' || kind === 'frost')) R('owl', 24);
    if (kind === 'jungle') { if (night) R('frog', 3); else R('insect', 6); }
    if (night && kind === 'reef') R('frog', 7);
  } catch (e) {}
}, 150);
// ---- groans from the dead nearby ----
const GROAN = { stalker: [60, 1.5, 'breath'], walker: [105, 1], drowned: [92, 1.1], bloater: [70, 1.4], climber: [130, .8], burrower: [85, 1], spitter: [150, .9], frost: [100, 1, 'breath'], magma: [80, 1.2], creeper: [120, .9], sailor: [95, 1.1], ghost: [330, 1.5, 'wail'], crab: [160, .6] };
let groanT = 0, groanN = 0;
function updateGroans(dt) {
  if (!ambOn() || !AMB || G.visit) return; groanT -= dt; if (groanT > 0) return; groanT = .35;
  const p = G.p; let best = null, bd = 230;
  for (const z of G.zs) { if (z.layer !== p.layer || z.hp <= 0 || z.under > 0 || (z.type === 'creeper' && !z.awake)) continue;
    const d = Math.hypot(z.x - p.x, z.y - p.y); if (d > 230) continue; z.groanT = (z.groanT ?? 1 + Math.random() * 6) - .35;
    if (z.groanT <= 0 && d < bd) { bd = d; best = z; } }
  if (!best || groanN >= 2) return;
  best.groanT = 5 + Math.random() * 7; groan(best, bd);
}
function groan(z, d) {
  const v = SET.sfx * Math.pow(1 - d / 230, 1.6) * (z.boss ? 1.6 : 1), [f0, len, kind] = GROAN[z.type] || [100, 1];
  if (v < .02) return;
  const pan = Math.max(-1, Math.min(1, (z.x - G.p.x) / 140)), t = ac.currentTime, dur = (.55 + Math.random() * .45) * len, f = f0 * (.85 + Math.random() * .3) * (z.boss ? .6 : 1);
  try {
    groanN++; setTimeout(() => groanN--, dur * 1000 + 100);
    const g = ac.createGain(), fl = ac.createBiquadFilter(), bp = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = kind === 'wail' ? 1400 : 700; bp.type = 'peaking'; bp.frequency.value = kind === 'wail' ? 900 : 520; bp.gain.value = 8; bp.Q.value = 2;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.04 * v, t + dur * .25); g.gain.setValueAtTime(.04 * v, t + dur * .55); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let src;
    if (kind === 'breath') { src = ac.createBufferSource(); src.buffer = noiseBuf(); src.start(t, Math.random()); src.stop(t + dur + .05); fl.frequency.value = 900; }
    else { src = ac.createOscillator(); src.type = kind === 'wail' ? 'triangle' : 'sawtooth'; src.frequency.setValueAtTime(f, t); src.frequency.linearRampToValueAtTime(f * (kind === 'wail' ? 1.35 : 1.18), t + dur * .35); src.frequency.linearRampToValueAtTime(f * (kind === 'wail' ? .8 : .78), t + dur);
      const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = kind === 'wail' ? 5 : 7 + Math.random() * 4; lg.gain.value = f * .04; lfo.connect(lg).connect(src.frequency); lfo.start(t); lfo.stop(t + dur + .05); src.start(t); src.stop(t + dur + .05); }
    let n = src.connect(fl).connect(bp).connect(g);
    if (ac.createStereoPanner) { const pn = ac.createStereoPanner(); pn.pan.value = pan; n = n.connect(pn); }
    n.connect(AMB.out);
  } catch (e) {}
}
// ---- settings: a volume for the island's ambience ----
{
  const s = $('s_sfx').closest('label'), lab = el('label', { class: 'field', html: 'Nature sounds <input type="range" id="s_amb" min="0" max="1" step="0.05">' }); s.after(lab);
  $('s_amb').oninput = e => { SET.amb = +e.target.value; saveSet(); };
  const open0 = window.openSettings; window.openSettings = from => { $('s_amb').value = SET.amb; open0(from); };
}
XT.amb = () => ({ shore: ambShore, groans: groanN, on: ambOn(), t: AMB && { ...AMB.T } });
XT.groan = (type, dx) => groan({ type, x: G.p.x + dx, y: G.p.y }, Math.abs(dx));
XT.ambEv = k => AMBEV[k](1);

// ---- x_u_backup.js ----
// ================= save safety: backups on this device, save files, guest saves =================
// Every morning, every 5 minutes of play and before anything that wipes a save, the game keeps a copy on
// this device (the last 8). The Saves screen restores any of them, downloads the save as a file or as text,
// and loads one back. Guests, who have no cloud save, can continue from their last copy too.
const BK_MAX = 8, BK_EVERY = 300;
const bkKey = () => 'llh-bk-' + (window.Account?.id || 'guest');
function bkList(key = bkKey()) { try { const a = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(a) ? a.filter(b => b && typeof b.s === 'string' && b.day > 0) : []; } catch (e) { return []; } }
function bkWrite(list, key = bkKey()) {
  while (list.length) { try { localStorage.setItem(key, JSON.stringify(list)); return true; } catch (e) { list.shift(); } }   // full: drop the oldest and try again
  return false;
}
function backupNow(why) {
  if (!G || !running && why !== 'title' || G.visit || coopGuest()) return false;
  let s; try { s = JSON.stringify(snapshotSave()); } catch (e) { return false; }
  const list = bkList(); if (list.length && list[list.length - 1].s === s) return false;
  list.push({ t: Date.now(), day: G.day, why: String(why || '').slice(0, 40), s }); while (list.length > BK_MAX) list.shift();
  G.x.backups = (G.x.backups || 0) + 1; return bkWrite(list);
}
let bkT = 0, lsT = 0;
function updateBackup(dt) { if ((bkT += dt) >= BK_EVERY) { bkT = 0; backupNow('every 5 minutes'); } if (window.LLH_STANDALONE && (lsT += dt) >= 20) { lsT = 0; localSave(); } }
// the standalone website keeps the current game in this browser (plus the copies above)
const LS_KEY = 'llh-save-local';
// what counts as "my game": on a friend's island it is your own home world, with what you carry now, never theirs
function homeSave() {
  const s = snapshotSave(); if (!coopGuest()) return s;
  const own = COOP.own; if (!own) return null;
  const h = JSON.parse(JSON.stringify(own)); h.carry = s.carry; h.x = { ...(h.x || {}), food: G.x.food, cooped: 1 }; return h;
}
function localSave() {
  if (!window.LLH_STANDALONE || !G || !running || G.visit) return false;
  const hs = homeSave(); if (!hs) return false;
  let s; try { s = JSON.stringify(hs); } catch (e) { return false; }
  try { localStorage.setItem(LS_KEY, s); return true; } catch (e) { const l = bkList(); l.splice(0, 3); bkWrite(l); try { localStorage.setItem(LS_KEY, s); return true; } catch (e2) { toast('This browser is out of storage: download a save from the Saves screen'); return false; } }
}
addEventListener('pagehide', () => { backupNow('when you left'); localSave(); });
addEventListener('visibilitychange', () => { if (document.hidden) { backupNow('when you left'); localSave(); } });
// anything that erases a save keeps a copy first
for (const id of ['restart', 'fresh', 'again']) $(id).addEventListener('click', () => { if ($(id).dataset.sure) backupNow('before starting over'); }, true);
// ---- checking a save that came from a file or pasted text ----
function saveCheck(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return 'That isn\'t a Last Light Harbor save.';
  if (!Number.isFinite(o.day) || o.day < 1 || o.day > 100000) return 'That save has no day in it.';
  if (o.carry != null && typeof o.carry !== 'object') return 'That save is damaged.';
  for (const k of ['walls', 'builds', 'members']) if (o[k] != null && !Array.isArray(o[k])) return 'That save is damaged.';
  if (o.x != null && typeof o.x !== 'object') return 'That save is damaged.';
  return '';
}
function parseSave(txt) {
  if (typeof txt !== 'string' || txt.length > 900000) return [null, 'That file is too big to be a save.'];
  let o; try { o = JSON.parse(txt.trim()); } catch (e) { return [null, 'That isn\'t a Last Light Harbor save.']; }
  if (o && o.game === 'last-light-harbor' && o.save) o = o.save;
  const bad = saveCheck(o); return bad ? [null, bad] : [o, ''];
}
// load a save into the game; if it breaks partway, go back to how things were
function loadSave(sv, from) {
  if (running && G && !G.visit) backupNow('before loading a save');
  const before = running && G ? snapshotSave() : null;
  try { applySave(sv); running = true; paused = false; ['title', 'dead', 'paused', 'menu', 'talk'].forEach(i => $(i).hidden = true); autosave(); toast(`Loaded day ${G.day}${from ? ' from ' + from : ''}`); return true; }
  catch (e) { if (before) try { applySave(before); } catch (e2) {} return false; }
}
// ---- the Saves screen ----
{
  const ov = el('div', { class: 'over', id: 'saves', hidden: '' }, $('frame'));
  ov.innerHTML = `<div class="card"><h2>Saves</h2><p class="fine" id="svwho"></p>
  <h3>Copies on this device</h3><div id="svlist"></div>
  <h3>Save file</h3><p class="fine">Keep your own copy, or move it to another device. Loading a save replaces the game you're playing (a copy of it is kept above first).</p>
  <div class="row"><button class="btn small" id="svdown">Download save</button><button class="btn small" id="svtext">Show save code</button><label class="btn small" id="svpick">Load save file<input type="file" id="svfile" accept=".json,application/json,text/plain" hidden></label></div>
  <div id="svbox" hidden><textarea id="svcode" rows="4" spellcheck="false" aria-label="Save code"></textarea><div class="row"><button class="btn small" id="svcopy">Copy</button><button class="btn small" id="svpaste">Load this code</button></div></div>
  <p id="svmsg" class="fine" role="status"></p>
  <div class="row"><button class="btn" id="svclose">Close</button></div></div>`;
  let back = null;
  const msg = (t, bad) => { const m = $('svmsg'); m.textContent = t; m.classList.toggle('bad', !!bad); };
  const ago = t => { const s = (Date.now() - t) / 1000; return s < 90 ? 'just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`; };
  const live = () => running && G && !G.visit && !coopGuest();
  function draw() {
    const list = bkList().slice().reverse(); $('svwho').textContent = window.LLH_STANDALONE ? 'Your game saves in this browser on its own. Download a save file to keep a copy safe or to carry on on another device.' : window.Account?.online ? `Playing as ${Account.user}. Your game also saves to the cloud.` : 'Playing as a guest: these copies are your only save, and they stay in this browser.';
    $('svlist').innerHTML = list.length ? list.map((b, i) => `<div class="svrow"><span><b>Day ${b.day | 0}</b> · ${esc(ago(b.t))}${b.why ? ' · ' + esc(b.why) : ''}</span><button class="btn small" data-bk="${i}">Restore</button></div>`).join('') : '<p class="fine">No copies yet. One is kept every morning and every 5 minutes.</p>';
    $('svlist').querySelectorAll('[data-bk]').forEach(btn => btn.onclick = () => {
      if (!btn.dataset.sure) { btn.dataset.sure = 1; btn.textContent = 'Tap again'; return; }
      const b = bkList().slice().reverse()[+btn.dataset.bk]; const [sv, bad] = b ? parseSave(b.s) : [null, 'That copy is gone.'];
      if (!sv) return msg(bad, true);
      if (live()) { if (loadSave(sv, 'a copy')) close(true); else msg('That copy couldn\'t be loaded.', true); }
      else { pendingSave = sv; setPlayLabel(); $('fresh').hidden = false; close(); toast(`Day ${sv.day} is ready: press Continue`); }
    });
    $('svdown').disabled = $('svtext').disabled = !(live() || pendingSave);
  }
  const current = () => live() ? homeSave() : pendingSave;
  const exportTxt = () => JSON.stringify({ game: 'last-light-harbor', v: 1, made: new Date().toISOString(), save: current() });
  $('svdown').onclick = () => {
    const s = current(); if (!s) return; if (live()) backupNow('download');
    try { const url = URL.createObjectURL(new Blob([exportTxt()], { type: 'application/json' })), a = el('a', { href: url, download: `last-light-harbor-day-${s.day}.json` }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      msg('Downloading… If nothing downloads, use Show save code and keep the text somewhere safe.'); } catch (e) { msg('Downloads are blocked here. Use Show save code instead.', true); }
  };
  $('svtext').onclick = () => { const bx = $('svbox'); bx.hidden = !bx.hidden; if (!bx.hidden) { $('svcode').value = current() ? exportTxt() : ''; $('svcode').select(); } };
  $('svcopy').onclick = async () => { $('svcode').select(); try { await navigator.clipboard.writeText($('svcode').value); msg('Copied.'); } catch (e) { try { document.execCommand('copy'); msg('Copied.'); } catch (e2) { msg('Select the text and copy it yourself.'); } } };
  const useText = (txt, from) => {
    const [sv, bad] = parseSave(txt); if (!sv) return msg(bad, true);
    if (live()) { if (loadSave(sv, from)) close(true); else msg('That save couldn\'t be loaded. Your game is unchanged.', true); }
    else { pendingSave = sv; setPlayLabel(); $('fresh').hidden = false; close(); toast(`Day ${sv.day} is ready: press Continue`); }
  };
  $('svpaste').onclick = () => { if (!$('svbox').hidden && $('svcode').value.trim()) useText($('svcode').value, 'pasted code'); else { $('svbox').hidden = false; $('svcode').value = ''; $('svcode').focus(); msg('Paste a save code into the box, then press Load this code.'); } };
  $('svfile').onchange = e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 900000) return msg('That file is too big to be a save.', true);
    const r = new FileReader(); r.onload = () => useText(String(r.result), 'a file'); r.onerror = () => msg('Couldn\'t read that file.', true); r.readAsText(f); };
  $('svpick').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('svfile').click(); } }); $('svpick').tabIndex = 0;
  function close(loaded) { ov.hidden = true; $('svbox').hidden = true; msg(''); if (loaded) { if (back === 'paused') { paused = false; } return; } if (back) $(back).hidden = false; }
  $('svclose').onclick = () => close();
  ov.addEventListener('keydown', e => { if (e.key === 'Escape' && !(e.target && e.target.tagName === 'TEXTAREA')) { e.stopPropagation(); close(); } });
  window.openSaves = from => { back = from; if (from) $(from).hidden = true; ov.hidden = false; msg(''); draw(); $('svclose').focus({ preventScroll: true }); ov.querySelector('.card').scrollTop = 0; };
  el('button', { class: 'btn', id: 'psaves', text: 'Saves' }, $('paused').querySelector('.row')).onclick = () => openSaves('paused');
  el('button', { class: 'btn', id: 'tsaves', text: 'Saves' }, $('title').querySelector('.row')).onclick = () => openSaves('title');
}
// guests: the title screen offers the last copy kept on this device
function backupTitle() {
  if (window.Account?.online || pendingSave) return;
  let sv = null; if (window.LLH_STANDALONE) { try { const t = localStorage.getItem(LS_KEY); if (t) sv = parseSave(t)[0]; } catch (e) {} }
  if (!sv) { const b = bkList('llh-bk-guest').pop(); if (b) sv = parseSave(b.s)[0]; } if (!sv) return;
  pendingSave = sv; $('fresh').hidden = false; setPlayLabel();
  $('best').textContent = (($('best').textContent || '') + (window.LLH_STANDALONE ? ` · Saved in this browser (day ${sv.day})` : ` · Guest game kept on this device (day ${sv.day})`)).replace(/^ · /, '');
}
XT.localSave = () => localSave(); XT.backups = () => bkList().map(b => ({ day: b.day, why: b.why, n: b.s.length })); XT.backupNow = w => backupNow(w); XT.parseSave = t => parseSave(t)[1] || 'ok'; XT.openSaves = f => openSaves(f);

// ---- x_v_help.js ----
// ================= quest help: clear hints for every goal, a "More help" checklist and "Show me" arrows =================
// coach text for every story step: what you need, where it is, which button to press
GUIDE.length = 0;
GUIDE.push(
  'Walk ({move}) to the cracked fence pieces around camp (they show a hammer bubble) and press {act} to fix them. Each fix costs 1 wood. Follow the yellow arrow.',
  'Trees grow all around camp. Walk up to one and press {act} to chop it: each tree gives 2 wood, so 12 wood is about 6 trees.',
  'A pickaxe needs 4 wood and 3 stone. Pick up the small grey stones lying in the grass with {act} (big boulders need the pickaxe itself). Then press {craft}, open Tools and choose Pickaxe.',
  'A torch post needs 2 wood and 1 fiber. Cut the tall grass tufts with {act} to get fiber. Then press {build}, pick the torch, place it with {act} and press {build} again to leave.',
  'Night falls at the end of the day and zombies walk out of the sea. Stay inside the fence near the camp fire, fight with {act}, and fix broken fence pieces.',
  'The farm beds are by the hut. Water dry beds (watering can, Tools tab) or wait for rain. When a crop is ripe, press {act} on it to harvest.',
  'Cooking needs food. Pick berries from bushes with red dots, or use your carrots. Stand at the camp fire, press {act} and choose Roast carrots.',
  'A tent needs 8 wood and 4 fiber: press {build} and pick Tent. Then find a person with a ! bubble out on the island and press {act} to talk.',
  'A raft needs 16 wood and 8 fiber. Chop trees and cut grass, then press {craft}, open Tools and choose Raft.',
  'Walk onto the dock at the south of camp and press {act} to launch your raft. Steer ({move}) and sail into another island\'s beach to land.',
  'Each outer island has a beacon at its landmark. Gather that island\'s own resource (and some wood), walk up to the beacon and press {act} to start its trial.',
  'Light the beacon on every outer island. Each one needs its own island resource. Open More help to see what the nearest one still needs.',
  'The signal fire needs 60 wood, 30 stone, 15 scrap and 100 coins. Go to the stone ring on the beach by the dock and press {act} to build it.',
  'Light the signal fire in daylight with {act}. The last night is the hardest: both great dead come. Hold on until dawn.',
);
STEPS.forEach((s, i) => { if (GUIDE[i]) s.h = GUIDE[i].replace(/\{(\w+)\}/g, (_, k) => keyL(k)); });

// ---- where things are ----
const RWHERE = {
  wood: () => 'Chop trees with {act}. 2 wood each.',
  stone: () => G.tools.pick ? 'Mine big grey boulders (3 each), or pick up the small stones in the grass.' : 'Pick up the small grey stones lying in the grass (1 each). Big boulders need a pickaxe.',
  fiber: () => 'Cut the tall green grass tufts with {act}. 2 fiber each.',
  food: () => 'Pick berry bushes (the bushes with red dots), harvest crops or go fishing.',
  scrap: () => 'Break open crates and barrels, loot wreck chests, or do jobs from the board.',
  coins: () => 'Do jobs from the board in camp, finish goals, or win races at the arcade.',
};
const RNODE = { wood: 'tree', fiber: 'fiber', food: 'berry', coconut: 'coconut', ice: 'ice', obsidian: 'obsidian', glyph: 'glyph', brass: 'salvage', lily: 'lily' };
const isleOfRes = r => { const k = RNODE[r] && NODEX[RNODE[r]] && NODEX[RNODE[r]].isle; return k ? ISLES.findIndex(s => s.kind === k) : -1; };
function whereRes(r) {
  if (RWHERE[r]) return RWHERE[r]();
  const i = isleOfRes(r); if (i > 0) return `${NODEX[RNODE[r]].label} on ${ISLES[i].name}.${NODEX[RNODE[r]].need ? ' You need a pickaxe.' : ''}`;
  return 'Found out on the islands.';
}
const resN = r => G.res[r] || 0;
function needRows(cost) { return Object.entries(cost).map(([r, n]) => [resN(r) >= n, `${n} ${iname(r)} <small>(you have ${Math.min(resN(r), 9999)})</small>`, 'r:' + r, whereRes(r)]); }
function nearNode(kinds, x, y) {
  for (const R of [300, 800, 1600, 3200]) {
    let best = null, bd = 1e9;
    nodeGrid.query(x - R, y - R, x + R, y + R, n => { if (n.hp > 0 && kinds.includes(n.k)) { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = n; } } });
    if (best) return best;
  }
  return null;
}
const nextBeacon = () => { const p = G.p; let b = -1, bd = 1e9; for (let i = 1; i < ISLES.length; i++) { const B = ISLES[i].bc; if (!B || G.x.beacons[i]) continue; const d = Math.hypot(B.x - p.x, B.y - p.y); if (d < bd) { bd = d; b = i; } } return b; };
// a finder returns [x, y, what it is] for the nearest one, or null
function findT(f) {
  const p = G.p;
  if (f.startsWith('r:')) {
    const r = f.slice(2);
    if (r === 'coins') return [BOARD.x, BOARD.y, 'the job board'];
    if (r === 'scrap') { const c = nearest(G.crates, p.x, p.y, 4000, o => [o.x, o.y]); return c ? [c.x, c.y, c.chest ? 'a wreck chest' : 'a crate'] : [BOARD.x, BOARD.y, 'the job board']; }
    if (r === 'stone') { const n = nearNode(G.tools.pick ? ['pebble', 'rock'] : ['pebble'], p.x, p.y); return n ? [n.x, n.y, n.k === 'rock' ? 'a boulder' : 'a small stone'] : null; }
    const ii = isleOfRes(r); if (ii > 0 && isleAt(p.x, p.y) !== ii) return [ISLES[ii].x, ISLES[ii].y, ISLES[ii].name];
    const k = RNODE[r]; if (!k) return null; const n = nearNode([k], p.x, p.y);
    return n ? [n.x, n.y, k === 'tree' ? 'a tree' : k === 'berry' ? 'a berry bush' : k === 'fiber' ? 'tall grass' : iname(r)] : null;
  }
  if (f === 'fence') { const w = campWalls().filter(w => w.hp < w.max).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; return w ? [...wallMid(w), 'a broken fence'] : null; }
  if (f === 'fire') return [FIRE.x, FIRE.y, 'the camp fire'];
  if (f === 'board') return [BOARD.x, BOARD.y, 'the job board'];
  if (f === 'crops') { const c = G.cells.find(c => c.st === 3) || G.cells.find(c => c.st > 0 && !(c.wet > 0)) || G.cells[0]; return c ? [c.x + 6, c.y + 6, 'the farm beds'] : null; }
  if (f === 'recruit') { const n = nearest(G.npcs, p.x, p.y, 6000, o => [o.x, o.y], o => o.kind === 'recruit'); return n ? [n.x, n.y - 6, 'someone who wants to join'] : null; }
  if (f === 'dock') return [(DOCK.x0 + DOCK.x1) / 2, DOCK.y0 + 12, 'the dock'];
  if (f === 'island') { let b = -1, bd = 1e9; for (let i = 1; i < ISLES.length; i++) { if (G.x.visited[i]) continue; const d = Math.hypot(ISLES[i].x - p.x, ISLES[i].y - p.y); if (d < bd) { bd = d; b = i; } } return b > 0 ? [ISLES[b].x, ISLES[b].y, ISLES[b].name] : null; }
  if (f === 'beacon') { const i = nextBeacon(); return i > 0 ? [ISLES[i].bc.x, ISLES[i].bc.y, `the ${ISLES[i].name} beacon`] : null; }
  if (f === 'pyre') return [PYRE.x, PYRE.y, 'the signal fire ring'];
  return null;
}
// ---- the checklist for each goal: [done, text, finder, extra] ----
function helpFor(q) {
  const x = G.x, p = G.p, tb = id => TOOLS.find(t => t.id === id) || BUILDS.find(t => t.id === id), built = k => G.builds.some(b => b.kind === k);
  switch (q) {
    case 0: { const n = campWalls().filter(w => w.hp < w.max).length; return [[resN('wood') >= 1, `Wood to fix with <small>(1 per piece, you have ${resN('wood')})</small>`, 'r:wood', RWHERE.wood()], [n === 0, `Fix the cracked fence pieces <small>(${n} left)</small>`, 'fence', 'Walk up to one and press {act}.']]; }
    case 1: return needRows({ wood: 12 });
    case 2: return [...needRows(tb('pick').cost), [!!G.tools.pick, 'Craft it: press {craft}, open Tools, choose Pickaxe', null, 'You can craft anywhere, no table needed.']];
    case 3: return [...needRows(tb('torch').cost), [built('torch'), 'Build it: press {build}, pick Torch post, place it with {act}', null, 'Put it near your camp so it lights up the dark.']];
    case 4: return [[G.phase !== 'day', 'Wait for night to fall', null, 'The day bar at the top shows how long is left.'], [false, 'Stay inside the fence near the camp fire', 'fire', 'The dead head for your fire.'], [campWalls().every(w => w.hp >= w.max), 'Keep the fence fixed', 'fence', 'Press {act} at a broken piece. Costs 1 wood.'], [resN('bandage') > 0, 'Bandages heal you', null, 'Use one from your hotbar if you get hurt.']];
    case 5: return [[G.cells.some(c => c.st > 0), 'Crops are growing in the farm beds', 'crops', 'The beds are by the hut. Plant seeds with {act} if a bed is empty.'], [G.cells.some(c => c.st === 3), 'Wait for a crop to ripen', 'crops', 'Water dry beds with a watering can (Tools tab), or wait for rain.'], [(x.harvests || 0) >= 1, 'Harvest a ripe crop with {act}', 'crops', '']];
    case 6: return [[resN('food') >= 2, `2 food to cook <small>(you have ${resN('food')})</small>`, 'r:food', RWHERE.food()], [(x.cooked || 0) >= 1, 'Cook at the camp fire: press {act} there', 'fire', 'Roast carrots fill your belly so you heal on your own.']];
    case 7: return [...(beds() > G.members.length ? [] : needRows(tb('tent').cost)), [beds() > G.members.length, 'A free bed: press {build} and pick Tent', null, 'Each tent is a bed for one member.'], [G.members.length >= 1, 'Find someone with a ! bubble and ask them to join', 'recruit', 'Press {act} next to them to talk.']];
    case 8: return [...needRows(tb('raft').cost), [!!(G.tools.raft || G.tools.sail), 'Craft it: press {craft}, open Tools, choose Raft', null, '']];
    case 9: return [[!!(G.tools.raft || G.tools.sail), 'Have a raft', null, 'Craft one in the Tools tab.'], [!!p.boat, 'Launch it: walk onto the dock and press {act}', 'dock', 'You can also launch from any shore.'], [false, 'Sail into another island\'s beach', 'island', 'Six islands lie out at sea.']];
    case 10: case 11: {
      const i = nextBeacon(); if (i < 0) return [[true, 'Every beacon is lit', null, '']];
      const s = ISLES[i];
      return [[litCount() >= (q === 10 ? 1 : 6), `Beacons lit: ${litCount()} of ${q === 10 ? 1 : 6}`, null, `Next up: ${s.name}.`], ...needRows(BEACON_COST[s.kind]), [false, `Go to the ${s.name} beacon and press {act}`, 'beacon', esc(TRIAL[s.kind][1])]];
    }
    case 12: return [...needRows(SIGNAL_COST), [!!x.signal, 'Build it at the stone ring by the dock', 'pyre', 'Press {act} at the ring.']];
    case 13: return [[G.phase === 'day', 'Wait for daylight', null, 'It can only be lit by day.'], [false, 'Light the signal fire with {act}', 'pyre', ''], [!!x.won, 'Hold on until dawn', 'fire', 'Repair walls, load turrets and keep bandages in your hotbar.']];
  }
  return [[false, 'Take jobs from the board and beat your records', 'board', '']];
}
const keysIn = s => s.replace(/\{(\w+)\}/g, (_, k) => `<kbd>${esc(keyL(k))}</kbd>`);
let HELPT = null, helpT = 0, helpPos = null;
function openHelp() {
  if (!G || G.visit) return;
  openPanel('Help', () => {
    const q = G.x.q, s = STEPS[q], rows = helpFor(q);
    const list = rows.map(([ok, t, f, e]) => `<div class="hrow${ok ? ' ok' : ''}"><span class="hk" aria-hidden="true">${ok ? '✔' : '○'}</span><div><b>${keysIn(t)}</b>${e ? `<small>${keysIn(e)}</small>` : ''}</div>${f ? `<button class="btn small" data-show="${esc(f)}">Show me</button>` : ''}</div>`).join('');
    return `<p class="hgoal"><b>Goal ${q + 1}:</b> ${esc(s.t)}${s.p ? ` (${s.p()})` : ''}</p>${GUIDE[q] ? `<p class="fine">${fillKeys(GUIDE[q])}</p>` : ''}${whyHTML()}
      <div class="hlist">${list}</div>
      <p class="fine">"Show me" closes this and puts a <b style="color:#3aa7d8">blue arrow</b> on screen that leads you to the nearest one.</p>
      <div class="row"><button class="btn small" data-hall>All goals</button><button class="btn small" data-log>Captain's log</button><button class="btn small" data-tour>Show me around</button></div>`;
  }, B => {
    B.querySelectorAll('[data-show]').forEach(b => b.onclick = () => showMe(b.dataset.show));
    B.querySelector('[data-log]').onclick = () => openLog();
    B.querySelector('[data-hall]').onclick = () => openMenu('goals');
    B.querySelector('[data-tour]').onclick = () => { closeMenu(); startTour(true); };
  });
}
function showMe(f) {
  closeMenu(); const t = findT(f);
  if (!t) { HELPT = null; toast('Nothing like that nearby right now. Try exploring a little further'); return; }
  if (Math.hypot(t[0] - G.p.x, t[1] - G.p.y) < 20) { toast(`It's right here: ${t[2]}`); return; }
  HELPT = { f, q: G.x.q }; helpPos = t; helpT = .5; toast(`Follow the blue arrow to ${t[2]}`); sfx(660, .08, 'triangle', .05, 220);
}
function helpDraw() {
  if (!HELPT || G.build || G.p.layer !== 0) return;
  if (G.x.q !== HELPT.q && !HELPT.f.startsWith('r:')) { HELPT = null; return; }
  if ((helpT -= 1 / 60) <= 0) { helpT = .5; helpPos = findT(HELPT.f); if (!helpPos) { HELPT = null; return; } }
  const [tx, ty, lab] = helpPos, d = Math.hypot(tx - G.p.x, ty - G.p.y);
  const there = HELPT.f === 'island' ? isleAt(G.p.x, G.p.y) > 0 && !G.p.boat : d < (HELPT.f === 'fire' || HELPT.f === 'crops' ? 30 : 18);
  if (there) { toast(`You found ${lab}!`); jingle(); HELPT = null; return; }
  edgeArrow(tx, ty, '#5ad1ff', true);
}
// ---- buttons that open help ----
{
  const c = $('coach'), hb = el('button', { class: 'btn small', id: 'coachhelp', text: 'More help' });
  const row = el('div', { class: 'cbtns' }, c); row.append(hb, $('coachx'));
  hb.onclick = () => { if (running && !paused) openHelp(); };
  $('goal').onclick = () => { if (running && !paused && !G.visit) openHelp(); };
  $('goal').title = 'Tap for help with this goal';
  const pb = el('button', { class: 'btn', id: 'phelp', text: 'Help' }); $('resume').after(pb);
  pb.onclick = () => { $('paused').hidden = true; paused = false; openHelp(); };
}
// yellow guide arrow for the crafting goals: point at whatever is still missing
let gmT = 0, gmPos = null, gmQ = -1;
function guideMore(q) {
  if (HELPT) return null;
  const miss = c => Object.entries(c).find(([r, n]) => resN(r) < n), tb = id => TOOLS.find(t => t.id === id) || BUILDS.find(t => t.id === id);
  let f = null;
  if (q === 2 && !G.tools.pick) { const m = miss(tb('pick').cost); f = m && 'r:' + m[0]; }
  else if (q === 3) { const m = miss(tb('torch').cost); f = m && 'r:' + m[0]; }
  else if (q === 8) { const m = miss(tb('raft').cost); f = m && 'r:' + m[0]; }
  else if (q === 10 || q === 11) f = 'beacon';
  else if (q === 12 || q === 13) f = 'pyre';
  if (!f) return null;
  if (gmQ !== q || (gmT -= 1 / 60) <= 0) { gmT = .6; gmQ = q; gmPos = findT(f); }
  if (!gmPos || Math.hypot(gmPos[0] - G.p.x, gmPos[1] - G.p.y) < 24) return null;
  return [gmPos[0], gmPos[1]];
}
XT.help = { findT, helpFor, openHelp, showMe, get target() { return HELPT; } };

// ---- x_w_tour.js ----
// ================= welcome tour: a friendly walk around the screen and the camp for new players =================
const TOUR = [
  { t: 'Welcome to Last Light Harbor!', b: 'The Petrel is gone, but you made it to shore. This empty camp on Harbor Isle is yours now, and the whole plan starts here.\n\nLet\'s look around so you know where everything is. It takes about a minute.', first: 1 },
  { t: 'This is you', b: 'Move with {move}. Walk up to anything and press {act} to use it: chop trees, pick things up, talk to people, open chests and fix the fence.', w: () => [G.p.x, G.p.y - 6], r: 22 },
  { t: 'Your supplies', b: 'Wood, stone, fiber, food and coins show up here as you gather them. Everything also goes in your Bag ({bag}): 30 slots that hold up to 200 each.', e: ['res'] },
  { t: 'Health and hunger', b: 'Hearts are your health. The bowl is your belly: eat food ({eat}) or cook a meal at the fire. With a full belly you heal on your own.', e: ['hearts', 'belly'] },
  { t: 'Day, night and seasons', b: 'This bar shows how much daylight is left. At night the drowned walk out of the sea, so be home by dark. Every 4 days the season changes.', e: ['phase', 'season'] },
  { t: 'Your goal', b: 'This always shows what to do next. Tap it any time for a step-by-step checklist, where to find what you need, and a "Show me" arrow that leads you there.', e: ['goal'] },
  { t: 'Tips and help', b: 'This card explains the next step and which buttons to press. "More help" opens the checklist. The yellow arrow on screen points the way.', e: ['coach'] },
  { t: 'The map', b: 'The corner map shows the land around you. The blinking square is you. Tap it (or press {map}) to see the whole sea and drop pins.', e: ['mapbox'] },
  { t: 'Your hotbar', b: 'The first 5 slots of your bag. Pick one with {hot} to hold a tool, weapon, seeds or food, and press {use} to use it.', e: ['hot'] },
  { t: 'Menus', b: 'Bag ({bag}), Craft ({craft}) and Build ({build}). Craft makes tools like the pickaxe. Build places walls, torches and tents. Pause with {pause}.', e: ['mini'] },
  { t: 'The camp fire', b: 'The heart of your camp. Cook meals here. At night the dead head straight for it, so keep the fence around camp fixed.', w: () => [FIRE.x, FIRE.y], r: 26 },
  { t: 'The job board', b: 'People post jobs here for coins and loot. Come back whenever you want something to do.', w: () => [BOARD.x, BOARD.y - 4], r: 22 },
  { t: 'The stash', b: 'Keep spare loot safe in here. Later you can upgrade weapons at the workshop on the other side of camp.', w: () => [STASH.x, STASH.y - 2], r: 20 },
  { t: 'Arcade and casino', b: 'Play Dustline Rally or the classic Turbo Dust Rally (top 3 wins coins), or bet your supplies at the Lucky Tide Casino. Walk up and press {act}.', w: () => [(ARC.x + CAS.x) / 2, ARC.y + 6], r: 30 },
  { t: 'The dock', b: 'Once you craft a raft, launch it from here to sail to six more islands. Each one has a beacon to light.', w: () => [(DOCK.x0 + DOCK.x1) / 2, DOCK.y0 + 10], r: 30 },
  { t: 'You\'re all set!', b: 'Your first goal: fix the broken fence. Follow the yellow arrow, and tap the goal at the top whenever you\'re not sure what to do.\n\nGood luck out there, and keep the fire burning.', last: 1 },
];
let tourI = -1, tourList = [], tourRaf = 0, tourWait = 0;
const tourEl = el('div', { id: 'tour', hidden: '', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tourh' }, $('frame'));
tourEl.innerHTML = '<div class="tspot" aria-hidden="true"></div><div class="card tcard"><p class="tstep"></p><h2 id="tourh"></h2><div class="tbody"></div><div class="row"><button class="btn small" id="tback">Back</button><button class="btn" id="tnext">Next</button></div><button class="linkbtn" id="tskip">Skip the tour</button></div>';
const tSpot = tourEl.querySelector('.tspot'), tCard = tourEl.querySelector('.tcard');
const shown = e => e && !e.hidden && e.offsetParent !== null && e.getBoundingClientRect().width > 0;
function tourOK(s) { return s.w || s.first || s.last || (s.e && s.e.some(id => shown($(id)))); }
function startTour(force) {
  if (!G || !running || G.visit || tourI >= 0) return;
  if (G.build) stopBuild(); if (!$('menu').hidden) closeMenu();
  tourList = TOUR.filter(s => !force || !s.first); paused = true; tourEl.hidden = false; tourI = 0;
  TOURCAM = { x: G.p.x, y: G.p.y }; tourShow(); tourRaf = requestAnimationFrame(tourTick);
}
function tourEnd() {
  tourEl.hidden = true; tourI = -1; TOURCAM = null; cancelAnimationFrame(tourRaf);
  try { localStorage.setItem('llh-toured', '1'); } catch (e) {}
  if (G?.x) G.x.toured = 1; paused = false; coachHud(true); autosave();
}
function tourGo(d) {
  let i = tourI + d;
  while (i >= 0 && i < tourList.length && !tourOK(tourList[i])) i += d;
  if (i >= tourList.length) return tourEnd(); if (i < 0) return;
  tourI = i; tourShow(); sfx(520 + i * 20, .05, 'triangle', .04, 60);
}
function tourShow() {
  const s = tourList[tourI]; if (!s) return;
  const n = tourList.filter(tourOK).length, k = tourList.slice(0, tourI + 1).filter(tourOK).length;
  tourEl.querySelector('.tstep').textContent = s.first ? '' : `${k} of ${n}`;
  $('tourh').textContent = s.t;
  const body = s.b;
  tourEl.querySelector('.tbody').innerHTML = body.split('\n\n').map(p => `<p>${fillKeys(p)}</p>`).join('');
  $('tback').hidden = !!s.first || tourI === 0; $('tskip').hidden = !!s.last;
  $('tnext').textContent = s.first ? 'Show me around' : s.last ? 'Let\'s go!' : 'Next';
  $('tskip').textContent = s.first ? 'No thanks, I\'ll explore on my own' : 'Skip the tour';
  tourEl.classList.toggle('center', !!(s.first || s.last)); tourPlace(); $('tnext').focus();
}
function tourRect(s) {
  const f = $('frame').getBoundingClientRect();
  if (s.e) {
    const rs = s.e.map($).filter(shown).map(e => e.getBoundingClientRect()); if (!rs.length) return null;
    const x0 = Math.min(...rs.map(r => r.left)), y0 = Math.min(...rs.map(r => r.top)), x1 = Math.max(...rs.map(r => r.right)), y1 = Math.max(...rs.map(r => r.bottom));
    return { x: x0 - f.left - 5, y: y0 - f.top - 5, w: x1 - x0 + 10, h: y1 - y0 + 10 };
  }
  if (s.w && camActive()) { const [wx, wy] = s.w(), [cx, cy] = camW2S(wx, wy), r = s.r * SC; return { x: cx - r - 4, y: cy - r - 4, w: r * 2 + 8, h: r * 2 + 8, round: 1 }; }
  if (s.w) { const [wx, wy] = s.w(), r = s.r * SC; return { x: (wx - camX) * SC - r - 4, y: (wy - camY) * SC - r - 4, w: r * 2 + 8, h: r * 2 + 8, round: 1 }; }
  return null;
}
function tourPlace() {
  const s = tourList[tourI]; if (!s) return;
  const R = tourRect(s), F = $('frame'), W = F.clientWidth, H = F.clientHeight;
  if (!R) { tSpot.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0`; tCard.style.cssText = ''; return; }
  tSpot.style.cssText = `left:${R.x}px;top:${R.y}px;width:${R.w}px;height:${R.h}px;border-radius:${R.round ? '50%' : '10px'}`;
  const cw = Math.min(340, W - 16), ch = tCard.offsetHeight || 180;
  let x = Math.min(Math.max(8, R.x + R.w / 2 - cw / 2), W - cw - 8), y;
  if (R.y + R.h + 12 + ch < H) y = R.y + R.h + 12; else if (R.y - 12 - ch > 0) y = R.y - 12 - ch;
  else { y = Math.max(8, (H - ch) / 2); x = R.x + R.w / 2 < W / 2 ? Math.min(W - cw - 8, R.x + R.w + 12) : Math.max(8, R.x - cw - 12); }
  tCard.style.cssText = `left:${x}px;top:${y}px;width:${cw}px`;
}
let tourLast = 0;
function tourTick(now) {
  if (tourI < 0) return;
  const dt = Math.min(.05, ((now || 0) - tourLast) / 1000 || .016); tourLast = now || 0;
  const s = tourList[tourI], tgt = s && s.w ? s.w() : [G.p.x, G.p.y];
  TOURCAM.x += (tgt[0] - TOURCAM.x) * Math.min(1, dt * 4); TOURCAM.y += (tgt[1] - TOURCAM.y) * Math.min(1, dt * 4);
  if (s && (s.w || s.e)) tourPlace();
  tourRaf = requestAnimationFrame(tourTick);
}
$('tnext').onclick = () => tourGo(1); $('tback').onclick = () => tourGo(-1); $('tskip').onclick = () => tourEnd();
addEventListener('keydown', e => {
  if (tourI < 0) return; const k = e.key;
  if (k === 'Escape') tourEnd(); else if (k === 'ArrowRight' || k === 'Enter' && document.activeElement === document.body) tourGo(1); else if (k === 'ArrowLeft') tourGo(-1); else if (k === 'Tab' || k === 'Enter' || k === ' ') return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
addEventListener('resize', () => { if (tourI >= 0) tourPlace(); });
// new players get the welcome a moment after they first arrive
setInterval(() => {
  if (tourI >= 0 || !G || !G.x || !running || paused || G.visit || G.x.toured || G.x.q > 0 || G.day > 1 || window.INTRO_ON) { tourWait = 0; return; }
  let seen = 0; try { seen = +localStorage.getItem('llh-toured') || 0; } catch (e) {}
  if (seen) { G.x.toured = 1; return; }
  if ((tourWait += .25) >= 1.2) startTour(false);
}, 250);
{
  const b = el('button', { class: 'btn', id: 'ptour', text: 'Show me around' }); $('phelp').after(b);
  b.onclick = () => { $('paused').hidden = true; paused = false; startTour(true); };
}
XT.tour = { start: startTour, end: tourEnd, next: () => tourGo(1), get i() { return tourI; }, get list() { return tourList; } };

// ---- x_x_intro.js ----
// ================= the intro: who you are, how you got here and what you have to do =================
// The whole story plays the first time (and from "Watch intro"). After that a short version recaps your own game.
window.INTRO_ON = false;
const INTRO = (() => {
  const W = 384, H = 216, HZ = 128;
  const ov = el('div', { id: 'intro', role: 'dialog', 'aria-label': 'Intro', hidden: '' }, document.body);
  ov.innerHTML = `<canvas width="${W}" height="${H}"></canvas><div class="icap" aria-live="polite"></div>
    <div class="ititle"><h1>Last Light Harbor</h1><p>Keep the fire burning.</p></div><p class="ipress"></p><div class="idots" aria-hidden="true"></div>
    <button class="isnd" type="button">♪ Tap for sound</button><div class="ibtns"><button class="btn small inext" type="button">Next ›</button><button class="btn small iskip" type="button">Skip intro</button></div>`;
  const Q = s => ov.querySelector(s), cv = Q('canvas'), g = cv.getContext('2d'), cap = Q('.icap'), ttl = Q('.ititle'), press = Q('.ipress'), snd = Q('.isnd'), skip = Q('.iskip'), next = Q('.inext'), dots = Q('.idots');
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const STARS = Array.from({ length: 110 }, () => [rnd() * W, rnd() * (HZ - 8), rnd() * 6, rnd() < .15]);
  const WAVES = Array.from({ length: 90 }, () => [rnd(), rnd(), rnd()]);
  const CLOUDS = Array.from({ length: 11 }, () => [rnd() * 480 - 50, 6 + rnd() * 44, 34 + rnd() * 56, rnd()]);
  const RAIN = Array.from({ length: 150 }, () => [rnd() * W, rnd() * H, .7 + rnd() * .6]);
  const LOST = Array.from({ length: 40 }, (_, i) => { const a = i * 2.4, r = 62 + (i * 37 % 40); return [192 + Math.cos(a) * r * 1.35, 86 + Math.sin(a) * r * .72]; });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = 0, clock = 0, si = 0, list = [], last = 0, raf = 0, done = true, capK = '', ending = 0, ac = null, master = null, fired = {}, onEnd = null, wait = 0, full = false;
  const cl = k => k < 0 ? 0 : k > 1 ? 1 : k, lerp = (a, b, k) => a + (b - a) * cl(k), ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
  const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',')})`; };
  const glowAt = (x, y, r, rgb, a) => { if (a <= 0) return; const q = g.createRadialGradient(x, y, 1, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(.4, `rgba(${rgb},${a * .42})`); q.addColorStop(1, `rgba(${rgb},0)`); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
  // ---------- the game's own sprites ----------
  const IM = {}; let left = 0;
  const FILES = { ship: 'world_ship', hut: 'world_hut', f0: 'world_f0', f1: 'world_f1', f2: 'world_f2', plank: 'world_plank', palm: 'world_palm', palm2: 'world_palm2', tree: 'world_tree', crate: 'world_crate', barrel: 'world_barrel', wreck: 'world_wreck', bfire: 'world_bonfire', mother: 'mother_float_sheet', hero: 'hero_idle_sheet', herow: 'hero_walk_sheet', sailor: 'sailor_walk_sheet', drowned: 'drowned_walk_sheet', sand: 'terrain_sand', grass: 'terrain_grass', lh: 'world_lighthouse', lhon: 'world_lighthouseon', b0: 'world_beacon_palm', b1: 'world_beacon_reef', b2: 'world_beacon_jungle', b3: 'world_beacon_frost', b4: 'world_beacon_iron' };
  function load() { if (IM.ship) return; for (const k in FILES) { left++; const im = IM[k] = new Image(); im.onload = im.onerror = () => left--; im.src = `sprites/${FILES[k]}.png`; } }
  const ok = k => IM[k] && IM[k].complete && IM[k].naturalWidth > 0;
  // whole picture, standing on (x, y); sheet frame with its own pivot
  const dim = {}; const dimmed = (k, d) => { const n = k + Math.round(d * 5); if (!dim[n]) { const c = document.createElement('canvas'), q = c.getContext('2d'), im = IM[k]; c.width = im.width; c.height = im.height; q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = `rgba(16,24,60,${Math.round(d * 5) / 5})`; q.fillRect(0, 0, c.width, c.height); dim[n] = c; } return dim[n]; };
  const pic = (k, x, y, w, d) => { if (!ok(k)) return; const im = d > .1 ? dimmed(k, d) : IM[k], q = w ? w / im.width : 1; g.drawImage(im, Math.round(x - im.width * q / 2), Math.round(y - im.height * q), im.width * q, im.height * q); };
  const frm = (k, f, row, x, y, fw = 48, fh = 48, px = 24, py = 38) => { if (ok(k)) g.drawImage(IM[k], f * fw, row * fh, fw, fh, Math.round(x - px), Math.round(y - py), fw, fh); };
  const tile = (k, y0, y1) => { if (!ok(k)) { rect(k === 'sand' ? '#eed48f' : '#7fae4c', 0, y0, W, y1 - y0); return; } g.save(); g.beginPath(); g.rect(0, y0, W, y1 - y0); g.clip(); for (let y = 0; y < H; y += 128) for (let x = 0; x < W; x += 128) g.drawImage(IM[k], x, y); g.restore(); };
  // ---------- sea and sky ----------
  function sky(dawn, flash, moon = 1, stars = 1) {
    const gr = g.createLinearGradient(0, 0, 0, HZ);
    gr.addColorStop(0, mix('#070c22', '#3a3f78', dawn)); gr.addColorStop(.7, mix('#13234a', '#c96f6a', dawn)); gr.addColorStop(1, mix('#1d3561', '#ffc27a', dawn));
    g.fillStyle = gr; g.fillRect(0, 0, W, HZ);
    if (stars) for (const [x, y, ph, big] of STARS) { const a = (.45 + .55 * Math.sin(clock * 2 + ph * 3)) * (1 - dawn); if (a <= .05) continue; g.globalAlpha = a; rect('#f4f1d8', x, y, big ? 2 : 1, 1); }
    g.globalAlpha = 1;
    if (moon) { const mx = 262, my = 40; glowAt(mx, my, 38, '244,241,216', .3 * (1 - dawn)); g.globalAlpha = 1 - dawn * .8; rect('#f4f1d8', mx - 6, my - 6, 12, 12); rect('#f4f1d8', mx - 7, my - 4, 14, 8); rect('#dcd6b0', mx - 2, my - 3, 3, 3); rect('#dcd6b0', mx + 2, my + 1, 2, 2); g.globalAlpha = 1; }
    if (flash > 0) { g.globalAlpha = flash; rect('#dfe8ff', 0, 0, W, HZ); g.globalAlpha = 1; }
  }
  function clouds(dark, speed) {
    for (const c of CLOUDS) { const x = ((c[0] + clock * speed * (6 + c[3] * 6)) % 540) - 80; g.globalAlpha = dark; rect('#0a1128', x, c[1], c[2], 7); rect('#0a1128', x + 7, c[1] - 5, c[2] - 16, 6); rect('#16224a', x + 5, c[1] + 7, c[2] - 8, 2); } g.globalAlpha = 1;
  }
  function sea(dawn, y0 = HZ, rough = 1) {
    const gr = g.createLinearGradient(0, HZ, 0, H); gr.addColorStop(0, mix('#173a63', '#d08a6a', dawn * .8)); gr.addColorStop(1, mix('#06142a', '#2b4a6e', dawn)); g.fillStyle = gr; g.fillRect(0, y0, W, H - y0);
    for (const [a, b, c] of WAVES) { const d = b * b, y = HZ + 2 + d * (H - HZ - 4); if (y < y0) continue; const len = 3 + d * 16, x = ((a * 460 + clock * rough * (4 + d * 14) * (c < .5 ? 1 : -1)) % 460 + 460) % 460 - 40; g.globalAlpha = .35 + d * .5; rect(c < .3 ? mix('#5fb6d6', '#ffe0a8', dawn) : mix('#2f6f9e', '#f0a070', dawn), x, y + Math.sin(clock * 2 + a * 9) * rough, len, 1); } g.globalAlpha = 1;
  }
  const rain = a => { if (a <= 0) return; g.globalAlpha = a * .5; for (const r of RAIN) { const x = (r[0] - clock * 70 * r[2]) % W, y = (r[1] + clock * 240 * r[2]) % H; rect('#9fc3e8', (x + W) % W, y, 1, 5); } g.globalAlpha = 1; };
  // the Petrel, floating; the sea in front hides the bottom of her hull
  const SHADE = {}; const shaded = d => { const k = Math.round(d * 10); if (!k) return IM.ship; if (!SHADE[k]) { const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = IM.ship.width; c.height = IM.ship.height; q.drawImage(IM.ship, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = `rgba(16,24,60,${k / 10})`; q.fillRect(0, 0, c.width, c.height); SHADE[k] = c; } return SHADE[k]; };
  function petrel(x, y, tilt, s = 1, dark = 0) {
    if (!ok('ship')) return; const im = shaded(dark), w = im.width * s, h = im.height * s;
    g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(tilt); g.drawImage(im, -w / 2, -h + 6, w, h); g.restore();
  }
  const bow = (x, y, w, dawn) => { for (let i = 0; i < 26; i++) { const u = i / 25 - .5; g.globalAlpha = .8 - Math.abs(u); rect(mix('#bfe3f2', '#fff0d0', dawn), x + u * w, y + Math.sin(clock * 5 + i) * 1.4 + Math.abs(u) * 3, 5, 2); } g.globalAlpha = 1; };
  function fire(x, y, k, big = 1) {
    if (k <= 0) return; const f = Math.floor(clock * 10) % 3, h = (5 + 6 * k) * big;
    for (let i = 0; i < h; i++) { const w = Math.max(1, Math.round((h - i) * .7 + Math.sin(clock * 13 + i))); rect(i < h * .35 ? '#ffe066' : i < h * .7 ? '#ff9a2e' : '#e5484d', x - w / 2 + (i > 3 ? Math.sin(clock * 9 + i + f) : 0), y - 1 - i, w, 1); }
    for (let i = 0; i < 4; i++) { const ph = (clock * .8 + i * .26 + x * .01) % 1; g.globalAlpha = 1 - ph; rect('#ffb05a', x + Math.sin(i * 7 + clock * 2) * 6 * ph, y - h - ph * 20, 1, 1); } g.globalAlpha = 1;
  }
  // ---------- the camp, seen the way the game shows it ----------
  const LAMPS = [], SHORE = 172;
  function camp(o) { // night 0..1, lit 0..1 (the fire), hero [x, y, row, walking, lying], dead [[x, y, kind]]
    tile('sand', 0, H); tile('grass', 0, 118);
    for (let x = 0; x < W; x += 3) rect('#7fae4c', x, 116 + Math.round(Math.sin(x * .13) * 2 + Math.sin(x * .05) * 3), 3, 5);
    const wl = x => SHORE + Math.sin(x * .05 + clock * .9) * 2.5 + Math.sin(x * .021) * 5;
    for (let x = 0; x < W; x += 2) { const y = Math.round(wl(x)); rect('#d9b36c', x, y - 5, 2, 6); rect('#58b7dd', x, y, 2, H - y); rect('#ffffff', x, y, 2, 2); rect('#8fd6ee', x, y + 3, 2, 3); }
    for (const [a, b, c] of WAVES) if (b > .55) rect('#a9e2f4', (a * 460 + clock * 5 * (c < .5 ? 1 : -1) + 460) % 460 - 40, 184 + (b - .55) * 66, 6 + c * 8, 1);
    const L = [];
    for (const [k, x, y] of [['palm', 58, 134], ['palm2', 92, 108], ['palm', 330, 128], ['palm2', 362, 150], ['tree', 26, 92], ['tree', 128, 66], ['tree', 300, 60], ['tree', 348, 84]]) L.push([y, () => pic(k, x, y + 2)]);
    L.push([98, () => pic('hut', 232, 98)]);
    for (let i = 0; i < 9; i++) { const x = 126 + i * 17, bad = i === 1 || i === 2 || i === 6; if (i === 4) continue; L.push([114, () => pic(bad ? 'f0' : i % 3 ? 'f1' : 'f2', x, 114)]); }
    for (const [k, x, y] of [['plank', 118, 164], ['plank', 252, 168], ['crate', 274, 160], ['barrel', 100, 156]]) L.push([y, () => pic(k, x, y)]);
    // the fire ring
    const fx = 188, fy = 138; L.push([fy, () => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; rect('#2a2433', fx + Math.cos(a) * 10 - 3, fy - 2 + Math.sin(a) * 5 - 2, 6, 5); rect(i % 2 ? '#8d8a9c' : '#a9a6b6', fx + Math.cos(a) * 10 - 2, fy - 2 + Math.sin(a) * 5 - 1, 4, 3); } rect('#2b1d16', fx - 6, fy - 3, 12, 2); rect('#46301f', fx - 4, fy - 5, 9, 2); if (o.lit > 0) fire(fx, fy - 3, o.lit, 1.5); else { rect('#6d6a75', fx - 3, fy - 2, 6, 1); } }]);
    for (const [x, y, k, row = 4] of o.dead || []) L.push([y, () => { g.save(); const w = wl(x); if (y > w) { g.beginPath(); g.rect(x - 24, 0, 48, Math.round(w + (y - w) * .1)); g.clip(); } frm(k, Math.floor(clock * 5 + x) % 4, row, x, y); g.restore(); }]);
    const h = o.hero; if (h) L.push([h[1], () => { if (h[4]) { g.save(); g.translate(Math.round(h[0]), Math.round(h[1] - 5)); g.rotate(Math.PI / 2); frm('hero', 0, 0, 0, 14); g.restore(); } else frm(h[3] ? 'herow' : 'hero', Math.floor(clock * (h[3] ? 8 : 2)) % (h[3] ? 4 : 2), h[2], h[0], h[1]); }]);
    L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());
    if (o.night > 0) { if (!LAMPS[0]) { LAMPS[0] = document.createElement('canvas'); LAMPS[0].width = W; LAMPS[0].height = H; } const c = LAMPS[0].getContext('2d'); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); c.fillStyle = `rgba(16,24,66,${.62 * o.night})`; c.fillRect(0, 0, W, H);
      if (o.lit > 0) { c.globalCompositeOperation = 'destination-out'; const r = 26 + 86 * o.lit + Math.sin(clock * 9) * 2, q = c.createRadialGradient(fx, fy - 6, 4, fx, fy - 6, r); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(.5, 'rgba(0,0,0,.75)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H); }
      g.drawImage(LAMPS[0], 0, 0); if (o.lit > 0) glowAt(fx, fy - 6, 80 * o.lit + 10, '255,150,60', .34 * o.lit);
      for (const [x, y] of o.dead || []) if (y < wl(x) + 14) { glowAt(x, y - 21, 7, '255,70,60', .5 * o.night); } }
    if (o.warm > 0) { g.globalAlpha = o.warm; rect('#ff9a5a', 0, 0, W, H); g.globalAlpha = 1; }
  }
  // ---------- scenes: draw(t, at, length); at[i] is when line i starts ----------
  const FL = [.9, 3.1, 5.2, 7.6, 9.8], flash = () => SET.flash === false || reduce ? 0 : FL.reduce((m, s) => Math.max(m, t > s && t < s + .5 ? (1 - (t - s) / .5) * (t - s < .08 ? .7 : .45) : 0), 0);
  const thunders = FL.map(s => [s + .25, () => thunder()]);
  const isle = (x, y, r, c) => { g.fillStyle = '#8a6a3c'; g.beginPath(); g.ellipse(x, y, r + 2, r * .66 + 2, 0, 0, 6.29); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * .66, 0, 0, 6.29); g.fill(); g.fillStyle = 'rgba(70,48,24,.35)'; g.fillRect(x - r * .4 | 0, y - 1 | 0, r * .5 | 0, 1); g.fillRect(x | 0, y + r * .2 | 0, r * .45 | 0, 1); };
  const ISL = [[192, 88, 17, '#a9b468'], [132, 58, 11, '#b9bd6a'], [192, 38, 11, '#cfd6cf'], [252, 58, 12, '#8f8175'], [258, 112, 11, '#7f9f5a'], [196, 138, 10, '#b7a970'], [126, 114, 11, '#9c97a6']];
  const S = {
    chart: { caps: ['Seven islands lie far out at sea. Supply ships brought them food, letters and lamp oil.', 'Eight winters ago the ships stopped coming. The lighthouse ran out of oil and went dark.', 'Since then, forty ships have sailed out to help. Not one has come back.'],
      draw(at) {
        rect('#d9bf8b', 0, 0, W, H); for (let i = 0; i < 160; i++) { g.globalAlpha = .25; rect(i % 2 ? '#c4a56c' : '#e8d3a4', (i * 97) % W, (i * 61) % H, 5 + i % 9, 1); } g.globalAlpha = .3; for (let x = 24; x < W; x += 48) rect('#8a6a3c', x, 0, 1, H); for (let y = 8; y < H; y += 48) rect('#8a6a3c', 0, y, W, 1); g.globalAlpha = 1;
        g.fillStyle = '#b08a52'; g.beginPath(); g.moveTo(0, 0); g.lineTo(52, 0); g.lineTo(44, 36); g.lineTo(60, 70); g.lineTo(40, 104); g.lineTo(56, 150); g.lineTo(38, 190); g.lineTo(48, H); g.lineTo(0, H); g.fill(); g.strokeStyle = '#6d4c26'; g.lineWidth = 2; g.stroke();
        for (const [a, b] of [[46, 60], [44, 108], [50, 152]]) { g.strokeStyle = '#7a4a28'; g.lineWidth = 1; g.setLineDash([3, 4]); g.lineDashOffset = -clock * (t < at[1] ? 9 : 0); g.globalAlpha = t < at[1] ? .9 : .35; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(110, b - 14, 176, 86); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1;
        ISL.forEach(([x, y, r, c], i) => { isle(x, y, r, c); const off = at[1] + 1.2 + (i ? i * .45 : 3.4), on = t < off ? 1 : Math.max(0, 1 - (t - off) / .5); rect('#3a2a1c', x - 2, y - 14, 4, 12); rect(on > .3 ? '#fff0a0' : '#5a4a3a', x - 2, y - 18, 4, 4); if (on > 0) glowAt(x, y - 16, 18 + Math.sin(clock * 5 + i) * 1.5, '255,190,60', .8 * on); });
        const n = Math.floor(cl((t - at[2] - .5) / 3.2) * 40); for (let i = 0; i < n; i++) { const [x, y] = LOST[i]; for (let k = -2; k <= 2; k++) { rect('#a3231d', x + k, y + k, 1, 1); rect('#a3231d', x + k, y - k, 1, 1); } }
        const k = cl((t - at[1]) / 4) * .45; g.globalAlpha = k; g.globalCompositeOperation = 'multiply'; rect('#5a5c86', 0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      }, ev: at => [...Array.from({ length: 10 }, (_, i) => [at[2] + .5 + i * .32, () => tick1(300 - i * 9)])] },
    petrel: { caps: ['You are the captain of the Petrel, ship number forty-one.', 'You carry twelve crew, a hold full of lamp oil and one order: find out who is still alive, and light the harbor again.'],
      draw(at, len) { const k = t / len, y = HZ + 34 + Math.sin(clock * 1.4) * 1.6; sky(.95 - k * .25, 0, 0); glowAt(120, HZ - 4, 90, '255,200,120', .5); rect('#fff0c0', 108, HZ - 12, 24, 12); rect('#fff0c0', 112, HZ - 15, 16, 4); sea(.9 - k * .2); for (let y2 = HZ + 2; y2 < H; y2 += 3) { g.globalAlpha = .35; rect('#ffe9b0', 120 - (y2 - HZ) * .3 + Math.sin(clock * 2 + y2) * 3, y2, 8 + (y2 - HZ) * .5, 1); } g.globalAlpha = 1;
        const x = lerp(172, 206, k); petrel(x, y, Math.sin(clock * 1.1) * .02); sea2(y - 3, .85); bow(x, y - 3, 150, 1); for (let i = 0; i < 4; i++) { const gx = (clock * 9 + i * 63) % 440 - 30, gy = 30 + i * 11 + Math.sin(clock * 2 + i) * 4, w = Math.sin(clock * 7 + i * 2) > 0 ? -1 : 1; rect('#fdf6e3', gx - 3, gy + w, 3, 1); rect('#fdf6e3', gx + 1, gy + w, 3, 1); rect('#fdf6e3', gx, gy, 1, 1); } }, ev: () => [[1, () => bell()], [1.6, () => bell()]] },
    storm: { caps: ['On the third night, a storm closed in.', 'Then Jun, your youngest sailor, called down from the mast: "Light ahead, Captain!"', 'It was right where the harbor should be. You steered straight for it.'],
      draw(at, len) { const f = flash(), y = HZ + 32 + Math.sin(clock * 2.3) * 5, x = lerp(150, 178, t / len), a = Math.sin(clock * 1.9) * .1; sky(0, f, 0, 0); clouds(.95, 2.2); sea(0, HZ, 2.6);
        const k = ease((t - at[1]) / 1.5); if (k > 0) { const lx = 300 - k * 14; glowAt(lx, HZ - 10, 30 + Math.sin(clock * 3) * 3, '255,200,90', .9 * k); rect('#fff3c4', lx - 1, HZ - 11, 3, 3); for (let i = 0; i < 9; i++) { g.globalAlpha = .55 * k * (1 - i / 10); rect('#ffd97a', lx - 5 - i + Math.sin(clock * 3 + i) * 3, HZ + 3 + i * 5, 10 + i * 2, 1); } g.globalAlpha = 1; }
        petrel(x, y, a, 1, .62 - f * .5); if (k > 0) { g.save(); g.translate(x, y); g.rotate(a); rect('#1b2348', 6, -85, 4, 7); rect('#f0c08a', 6, -88, 4, 3); rect('#4a2c1a', 6, -89, 4, 1); rect('#1b2348', 10, -84, 5, 1); g.restore(); } sea2(y - 3, .9, 2.6); bow(x, y - 3, 150, 0); rain(1); }, ev: () => thunders },
    lantern: { caps: ['But it was not the lighthouse. The light was moving.', 'It was a woman carrying a lantern, walking on the water. She was leading you onto the rocks.'],
      draw(at, len) { const f = flash() * .8, k = ease((t - at[1] + .6) / 2.2), hit = cl((t - len + .55) / .3); sky(0, f, 0, 0); clouds(.95, 1.6); sea(0, HZ, 1.8);
        for (const [x, h, w] of [[196, 20, 16], [222, 34, 20], [292, 40, 24], [318, 24, 18]]) { g.globalAlpha = .35 + f + k * .5; g.fillStyle = '#101830'; g.beginPath(); g.moveTo(x - w, HZ + 22); g.lineTo(x - w * .3, HZ + 22 - h); g.lineTo(x + w * .2, HZ + 22 - h * .7); g.lineTo(x + w, HZ + 22); g.fill(); g.globalAlpha = 1; rect('#7fb0c9', x - w, HZ + 21 + Math.sin(clock * 3 + x), w * 2, 1); }
        const x = 252 - (1 - k) * 6 + Math.sin(clock * .7) * 3, y = HZ + 44; if (k > 0) { g.globalAlpha = k; frm('mother', Math.floor(clock * 5) % 4, 7, x, y, 112, 128, 56, 112); g.globalAlpha = 1; }
        glowAt(x - 22, y - 38, 34 + k * 26 + Math.sin(clock * 6) * 2, '255,190,80', .75 - k * .4); if (k < 1) { g.globalAlpha = 1 - k; rect('#fff3c4', x - 24, y - 40, 4, 4); g.globalAlpha = 1; }
        for (let i = 0; i < 8; i++) { g.globalAlpha = .5 * (1 - i / 9); rect('#ffd97a', x - 32 - i + Math.sin(clock * 3 + i) * 3, y + 4 + i * 4, 22 + i * 2, 1); } g.globalAlpha = 1;
        const sx = lerp(58, 118, t / len), sy = HZ + 58; petrel(sx, sy + Math.sin(clock * 2.3) * 3, Math.sin(clock * 1.9) * .07 + hit * .2, 1, .55 - f * .4); sea2(sy - 3, .92, 1.8); bow(sx, sy - 2, 150, 0); rain(.8); if (hit > 0 && !reduce) { g.globalAlpha = hit * .8; rect('#e8f0ff', 0, 0, W, H); g.globalAlpha = 1; } }, ev: (at, len) => [...thunders.slice(0, 3), [at[1] - .3, () => hum()], [len - .45, () => crash()]] },
    wreck: { caps: ['The Petrel broke in two on the reef. In the dark water you lost sight of your crew, one by one.', 'You held on to a plank until morning.'],
      draw(at, len) { const d = ease((t - at[1] + 1) / 3) * .8, bob = Math.sin(clock * 1.6) * 1.5; sky(d, 0, 0, 0); clouds(.85 * (1 - d * .6), .7); sea(d, HZ, 1.3);
        if (ok('ship')) { const im = shaded(.55 * (1 - d * .8)); for (const [sx, w, x, a, dy] of [[0, 70, 150, -.32, 14], [70, 65, 236, .4, 20]]) { g.save(); g.translate(x, HZ + 12 + dy + bob * .5 + t * .7); g.rotate(a); g.drawImage(im, sx, 0, w, 100, -w / 2, -92, w, 100); g.restore(); } }
        sea2(HZ + 12, 1, 1.3, d); for (const [x, h, w] of [[104, 22, 16], [192, 18, 22], [286, 28, 20]]) { g.fillStyle = mix('#141c36', '#4a4058', d); g.beginPath(); g.moveTo(x - w, HZ + 24); g.lineTo(x - w * .3, HZ + 24 - h); g.lineTo(x + w * .3, HZ + 24 - h * .75); g.lineTo(x + w, HZ + 24); g.fill(); rect('#cfe6f0', x - w, HZ + 23 + Math.sin(clock * 3 + x), w * 2, 1); }
        const px = lerp(172, 200, t / len), py = 170 + bob * 1.6; for (const [x, y] of [[96, 164], [270, 162], [318, 182], [62, 184]]) pic('plank', x + Math.sin(clock + x) * 3, y + Math.sin(clock * 1.7 + x) * 1.5); g.save(); g.translate(px, py); g.scale(1.6, 1.4); if (ok('plank')) g.drawImage(IM.plank, -12, -6); g.restore(); g.save(); g.translate(Math.round(px + 2), Math.round(py - 6)); g.rotate(Math.PI / 2 - .1); frm('hero', 0, 0, 0, 14); g.restore(); for (let i = 0; i < 12; i++) rect(mix('#bfe3f2', '#fff0d0', d), px - 26 + i * 4.6, py + 3 + Math.sin(clock * 4 + i), 4, 2); rain(1 - d * 1.6); }, ev: () => [[1.2, () => thunder()], [3.4, () => bell(.5)]] },
    shore: { caps: ['The sea left you here, on Harbor Isle.', 'Somebody lived in this camp once. Now the hut is empty, the fence is broken and the fire is cold.'],
      draw(at, len) { const up = at[1] - .3, w = ease((t - up - .5) / 3.4), walk = t > up + .5 && w < 1; camp({ night: 0, lit: 0, warm: .16 * (1 - t / len), hero: t < up ? [160, 168, 0, 0, 1] : [lerp(160, 176, w), lerp(166, 148, w), 4, walk] }); }, ev: () => [[.5, () => gull()], [3, () => gull()]] },
    night: { caps: ['At night, the drowned walk out of the sea. Some of them still wear your crew\'s caps.', 'The dead are drawn to fire. But so are the living, and so are ships. So you light one anyway.'],
      draw(at, len) { const li = ease((t - at[1] - 3) / 1.2), D = [[150, 0, 'sailor'], [232, .8, 'sailor'], [204, 1.7, 'drowned'], [268, 2.2, 'drowned'], [118, 2.8, 'sailor']].map(([x, d, k]) => { const u = cl((t - .6 - d) / 7.5); return [x + (192 - x) * u * .08, 208 - u * 38 + li * 7, k]; }); camp({ night: ease(t / 1.2 + .3), lit: li, hero: [172, 134, li > 0 ? 0 : 0, 0], dead: D }); }, ev: at => [[1.2, () => groan(0)], [2.4, () => groan(.2)], [4.2, () => groan(.1)], [at[1] + 3, () => whoosh()]] },
    beacons: { caps: ['Keep this fire burning. Then sail to the other six islands and light their old beacons.', 'Seven lights in a line will bring a rescue ship in safely. But the woman with the lantern wants no one to leave.'],
      draw(at, len) { const n = beaconRow(0, i => ease((t - 1.6 - i * .62) / .5)); const k = ease((t - at[1] - .3) / 2); if (k > 0) { const sx = lerp(420, 318, ease((t - at[1]) / 5)); petrel(sx, HZ + 26, 0, .42, .4); const m = ease((t - at[1] - 2.6) / 1.6); if (m > 0) { const x = 136 + Math.sin(clock * .5) * 2, y = 196; g.globalAlpha = m; frm('mother', Math.floor(clock * 5) % 4, 1, x, y, 112, 128, 56, 112); g.globalAlpha = 1; glowAt(x + 20, y - 40, 34, '255,190,80', .3 * m); } } }, ev: at => [...[0, 1, 2, 3, 4, 5].map(i => [1.6 + i * .62, () => ting(i)]), [at[1] + 2.7, () => hum()]] },
    title: { caps: [''], len: 9, title: 1, draw() { const k = ease(t / 5); camp({ night: 1 - k * .45, lit: 1, warm: .1 * k, hero: [170, 142, 1, 0] }); const q = g.createLinearGradient(0, 0, 0, 130); q.addColorStop(0, 'rgba(6,8,26,.82)'); q.addColorStop(.75, 'rgba(6,8,26,.62)'); q.addColorStop(1, 'rgba(6,8,26,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 130); }, ev: () => [[.3, () => chime()]] },
    // the short version, for people who know the story
    recapA: { caps: ['A woman with a lantern led forty-one ships onto these rocks. Yours was the last.'], draw(at, len) { S.lantern.draw([0, 1.2], len); }, ev: () => [...thunders.slice(0, 2), [1.4, () => hum()]] },
    recapB: { caps: () => recapLines(), draw() { const n = RECAP ? RECAP.lit || [] : []; beaconRow(0, i => n.includes(i) ? ease((t - .5 - i * .3) / .5) : 0); }, ev: () => [[1, () => ting(2)]] },
  };
  // a strip of sea drawn over the ship's hull, so she sits in the water
  function sea2(y, a, rough = 1, dawn) { const d = dawn ?? (list[si] === S.petrel ? .8 : 0); g.save(); g.beginPath(); g.rect(0, y, W, H - y); g.clip(); g.globalAlpha = a; sea(d, y, rough); g.restore(); }
  const ROW = [['b0', 108], ['b1', 134], ['b2', 160], ['lh', 192], ['b3', 226], ['b4', 254]]; // left to right on the horizon
  const RID = [0, 1, 2, 5, 3, 4]; // the same order as the story: palm, reef, jungle, frost, iron, light
  function beaconRow(dawn, on) {
    sky(dawn, 0, 0); clouds(.3, .3); sea(dawn);
    ROW.forEach(([k, x], j) => { const i = RID[j], q = on(i), hill = k === 'lh' ? 12 : 7, y = HZ - hill + 3; g.fillStyle = '#101c30'; g.beginPath(); g.ellipse(x, HZ + 1, k === 'lh' ? 24 : 16, hill, 0, Math.PI, 0); g.fill(); pic(k === 'lh' && q > .5 ? 'lhon' : k, x, y + 2, k === 'lh' ? 34 : 17, .6 * (1 - q));
      const ty = k === 'lh' ? y - 62 : y - 25; if (q > 0) { if (k !== 'lh') fire(x, ty + 1, q * .5, .8); glowAt(x, ty, 14 + q * 18 + Math.sin(clock * 7 + i) * 1.5, '255,180,80', .8 * q); for (let r = 0; r < 9; r++) { g.globalAlpha = .5 * q * (1 - r / 10); rect('#ffc36a', x - 4 - r * .4 + Math.sin(clock * 3 + r + i) * 2, HZ + 4 + r * 5, 8 + r * .8, 1); } g.globalAlpha = 1; } });
  }
  // ---------- your own game, in a sentence or two ----------
  let RECAP = null; const RKEY = 'llh-recap';
  function recapLines() { const r = RECAP; if (!r || !r.day) return ['Keep the fire burning, light the six beacons and bring a ship in.']; const n = (r.lit || []).length, w = r.who || [], ppl = w.length ? w.length > 2 ? `${w[0]}, ${w[1]} and ${w.length - 2} more keep the fire with you.` : `${w.join(' and ')} ${w.length > 1 ? 'keep' : 'keeps'} the fire with you.` : 'You keep the fire alone.';
    return [r.won ? `Day ${r.day} on Harbor Isle. The harbor is lit again.` : `Day ${r.day} on Harbor Isle. ${n ? `${n} of the 6 beacons ${n > 1 ? 'are' : 'is'} burning again.` : 'The six beacons are still dark.'}`, `${ppl}${r.next && !r.won ? ` Next: ${r.next[0].toLowerCase()}${r.next.slice(1)}.` : ''}`]; }
  // ---------- sound (starts after a tap or key, as browsers require) ----------
  function noiseBuf() { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  let pad = [], third = null;
  function audioOn() {
    if (ac || muted) return;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination); master.gain.linearRampToValueAtTime(.55 * (SET.music ?? 1), ac.currentTime + 2);
    const nb = noiseBuf(), sea = ac.createBufferSource(); sea.buffer = nb; sea.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const sg = ac.createGain(); sg.gain.value = .12; const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .13; lg.gain.value = .08; lfo.connect(lg); lg.connect(sg.gain);
    sea.connect(lp); lp.connect(sg); sg.connect(master); sea.start(); lfo.start();
    const pf = ac.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 900; pf.connect(master);
    for (const [f, v] of [[110, .05], [164.8, .035], [261.6, .025], [55, .04]]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = (Math.random() - .5) * 8; og.gain.value = 0; og.gain.linearRampToValueAtTime(v, ac.currentTime + 3); o.connect(og); og.connect(pf); o.start(); pad.push(o); if (f === 261.6) third = o; }
    snd.hidden = true;
  }
  const tone = (f, v, d, type = 'sine', at = 0) => { if (!ac) return; const n = ac.currentTime + at, o = ac.createOscillator(), gg = ac.createGain(); o.type = type; o.frequency.value = f; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(v, n + Math.min(.05, d / 4)); gg.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(gg); gg.connect(master); o.start(n); o.stop(n + d + .1); };
  const bell = (v = 1) => { tone(880, .07 * v, 2.4); tone(2210, .03 * v, 1.2); }, ting = i => tone([392, 440, 523, 587, 659, 784][i] || 523, .07, 1.6, 'triangle'), tick1 = f => tone(f, .05, .12, 'square'), hum = () => [220, 277, 330].forEach((f, i) => tone(f, .05, 3.2, 'sine', i * .35)), gull = () => [0, .22, .4].forEach(a => tone(1250 - a * 700, .02, .2, 'triangle', a)), crash = () => { thunder(); whoosh(); };
  function thunder() { if (!ac) return; const s = ac.createBufferSource(); s.buffer = noiseBuf(); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; const gg = ac.createGain(), n = ac.currentTime; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.5, n + .05); gg.gain.exponentialRampToValueAtTime(.001, n + 2.6); s.connect(f); f.connect(gg); gg.connect(master); s.start(); s.stop(n + 2.7); }
  function groan(d) { if (!ac) return; const n = ac.currentTime + d, o = ac.createOscillator(), v = ac.createOscillator(), vg = ac.createGain(), f = ac.createBiquadFilter(), gg = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95 + Math.random() * 30, n); o.frequency.linearRampToValueAtTime(70, n + 1.6); v.frequency.value = 6; vg.gain.value = 6; v.connect(vg); vg.connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 420; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.06, n + .4); gg.gain.linearRampToValueAtTime(0, n + 1.7); o.connect(f); f.connect(gg); gg.connect(master); o.start(n); v.start(n); o.stop(n + 1.8); v.stop(n + 1.8); }
  function whoosh() { if (!ac) return; const s = ac.createBufferSource(); s.buffer = noiseBuf(); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; const gg = ac.createGain(), n = ac.currentTime; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.25, n + .15); gg.gain.exponentialRampToValueAtTime(.001, n + 1.2); s.connect(f); f.connect(gg); gg.connect(master); s.start(); s.stop(n + 1.3); if (third) third.frequency.linearRampToValueAtTime(277.2, n + 2); }
  function crackle() { if (!ac) return; const n = ac.currentTime + Math.random() * .2, o = ac.createBufferSource(); o.buffer = noiseBuf(); const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2000; const gg = ac.createGain(); gg.gain.setValueAtTime(.08, n); gg.gain.exponentialRampToValueAtTime(.001, n + .05); o.connect(f); f.connect(gg); gg.connect(master); o.start(n, Math.random()); o.stop(n + .06); }
  function chime() { if (!ac) return; [523.3, 659.3, 784, 1046.5].forEach((f, i) => { const n = ac.currentTime + i * .18, o = ac.createOscillator(), gg = ac.createGain(); o.type = 'sine'; o.frequency.value = f; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.07, n + .02); gg.gain.exponentialRampToValueAtTime(.001, n + 2.2); o.connect(gg); gg.connect(master); o.start(n); o.stop(n + 2.3); }); }
  // ---------- running it ----------
  const FULL = ['chart', 'petrel', 'storm', 'lantern', 'wreck', 'shore', 'night', 'beacons', 'title'], SHORT = ['recapA', 'recapB', 'title'];
  const caps = s => s._c || (s._c = typeof s.caps === 'function' ? s.caps() : s.caps);
  // each line stays up long enough to read it
  const timing = s => { if (s._at) return s; let q = .5; s._at = []; for (const c of caps(s)) { s._at.push(q); q += c ? 1.2 + c.split(' ').length * .21 : 0; } s._len = s.len || q + .5; s._ev = s.ev ? s.ev(s._at, s._len) : []; return s; };
  const capAt = s => s._at.reduce((m, a, i) => t >= a ? i : m, -1);
  const PAN = { storm: 58, lantern: 66, recapA: 66, beacons: 52, shore: 48, night: 48 }; // which part of the picture a tall phone shows
  function scene(i) { cv.style.objectPosition = `${PAN[list[i].k] ?? 50}% 50%`; si = i; t = 0; fired = {}; timing(list[i]); dots.innerHTML = list.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'was' : ''}"></i>`).join(''); next.hidden = !!list[i].title; }
  function step() { const s = list[si]; if (ending || done) return; if (s.title) return end(); const c = capAt(s); if (c + 1 < s._at.length) t = s._at[c + 1]; else scene(si + 1); }
  function tick(now) {
    const dt = isUpright() ? 0 : Math.min(.05, (now - last) / 1000 || 0); last = now; raf = requestAnimationFrame(tick);
    if (left > 0 && (wait += dt) < 5) { rect('#000000', 0, 0, W, H); return; }
    t += dt; clock += dt; let s = list[si]; if (!ending && t > s._len) { if (si + 1 < list.length) { scene(si + 1); s = list[si]; } else ending = .001; }
    s._ev.forEach(([at, fn], i) => { if (t >= at && !fired[i]) { fired[i] = 1; if (ac && t - at < .6) fn(); } });
    if (ac && (s.title || s === S.night && t > s._at[1] + 3.2) && Math.random() < dt * 9) crackle();
    const ci = capAt(s), k = si + ':' + ci, txt = ci < 0 || t > s._len - .5 ? '' : caps(s)[ci];
    if (k + !txt !== capK) { capK = k + !txt; if (txt) cap.textContent = txt; cap.classList.toggle('on', !!txt); cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in'); }
    ttl.classList.toggle('on', !!s.title && t > .5); press.classList.toggle('on', !!s.title && t > 1.6 && !ending);
    if (ending) { ending += dt / .7; if (ending >= 1) return finish(); ov.style.opacity = String(1 - Math.max(0, ending - .4) / .6); }
    g.globalAlpha = 1; g.imageSmoothingEnabled = false; s.draw(s._at, s._len);
    const blk = Math.max(1 - t / .6, s.title ? 0 : (t - s._len + .5) / .5, ending); if (blk > 0) { g.globalAlpha = Math.min(1, blk); rect('#000000', 0, 0, W, H); g.globalAlpha = 1; }
  }
  function finish() {
    cancelAnimationFrame(raf); done = true; window.INTRO_ON = false; ov.hidden = true; ov.style.opacity = ''; if (full && list[si].title) window.STORYSEEN = 1; if (full) try { localStorage.setItem('llh-story1', '1'); } catch (e) {}
    if (ac) { const a = ac; master.gain.linearRampToValueAtTime(0, a.currentTime + .4); setTimeout(() => a.close().catch(() => {}), 600); ac = null; pad = []; third = null; }
    const f = !$('login').hidden ? $('luser') : !$('title').hidden ? $('play') : null; if (f) f.focus({ preventScroll: true });
    onEnd && onEnd();
  }
  function end() { if (!done && !ending) ending = .001; }
  function play(cb, all) {
    load(); let seen = 0; try { seen = localStorage.getItem('llh-story1'); RECAP = JSON.parse(localStorage.getItem(RKEY) || 'null'); } catch (e) {}
    full = !!all || !seen; list = (full ? FULL : SHORT).map(k => { const s = S[k]; s.k = k; delete s._c; delete s._at; return s; });
    onEnd = cb; done = false; window.INTRO_ON = true; clock = 0; wait = 0; last = performance.now(); capK = ''; ending = 0; scene(0);
    ov.hidden = false; cap.textContent = ''; ttl.classList.remove('on'); press.classList.remove('on');
    press.textContent = INPUT === 'touch' ? 'Tap to begin' : INPUT === 'pad' ? 'Press Ⓐ to begin' : 'Press any key to begin';
    snd.hidden = !!muted; try { audioOn(); if (ac && ac.state !== 'running') { ac.close().catch(() => {}); ac = null; pad = []; third = null; snd.hidden = !!muted; } } catch (e) {}
    next.focus({ preventScroll: true }); raf = requestAnimationFrame(tick);
  }
  // tap, click or any key: the next line. Skip or Escape: straight to the game
  skip.onclick = e => { e.stopPropagation(); end(); };
  next.onclick = e => { e.stopPropagation(); if (!ac) audioOn(); step(); };
  snd.onclick = e => { e.stopPropagation(); audioOn(); };
  ov.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; if (!ac && !muted) audioOn(); if (clock > .4) step(); });
  addEventListener('keydown', e => {
    if (done) return; if (e.key === 'Tab') return; if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === skip) { e.preventDefault(); e.stopImmediatePropagation(); return end(); } e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return; if (e.key === 'm' || e.key === 'M') { audioOn(); return; } if (e.key === 'Escape') return end();
    if (!ac && !muted) audioOn(); if (clock > .4) step();
  }, true);
  return { play, end, step, scene: i => scene(i), get on() { return !done; }, get t() { return t; }, set t(v) { t = v; }, get info() { return { si, n: list.length, len: list[si]?._len, at: list[si]?._at, full, total: list.reduce((a, s) => a + timing(s)._len, 0) }; }, RKEY };
})();
// ---- every time the game opens; Settings can turn it off ----
{
  let off = SET.intro === false; try { off = off || localStorage.getItem('llh-nointro') === '1' || /[?&]nointro\b/.test(location.search); } catch (e) {}
  if (!off) INTRO.play();
  const lab = el('label', { class: 'chk', html: '<input type="checkbox" id="s_intro"> Play the intro when the game opens' }); $('s_flash').closest('label').after(lab);
  const box = $('s_intro'); box.checked = SET.intro !== false; box.onchange = e => { SET.intro = e.target.checked; saveSet(); };
  const b = el('button', { class: 'btn', id: 'tintro', text: 'Watch intro' }); $('tlogout').after(b);
  b.onclick = () => INTRO.play(null, true);
}
XT.intro = INTRO;

// ---- x_z_dustline.js ----
// ================= the arcade cabinet: pick Dustline Rally (the player's own 3D racer, shown live) or the classic Turbo Dust Rally =================
{
  const pick = el('div', { class: 'over', id: 'arcpick', hidden: '' }, $('frame'));
  pick.innerHTML = `<div class="card arccard"><h2>Arcade</h2><p>Pick a game.</p>
    <button class="btn cbig" id="arcdust"><b>Dustline Rally</b><small>3D rally: race five rivals or chase the clock on eight stages.</small></button>
    <button class="btn cbig" id="arcturbo"><b>Turbo Dust Rally</b><small>The classic. Finish in the top 3 to win coins once a day.</small></button>
    <div class="row"><button class="btn" id="arcclose">Leave</button></div></div>`;
  const closePick = () => { pick.hidden = true; paused = false; last = performance.now(); };
  $('arcclose').onclick = closePick;
  pick.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closePick(); } });
  $('arcturbo').onclick = () => { pick.hidden = true; paused = false; openArcade(); };
  $('arcdust').onclick = () => { pick.hidden = true; openDustline(); };
}
function openArcPick() {
  if (G.visit) return; paused = true; stopBuild(); for (const k in keys) keys[k] = false; stick.on = false; stick.dx = stick.dy = 0; $('stick').style.display = 'none';
  sfx(660, .08, 'square', .04); sfx(990, .12, 'square', .04); $('arcpick').hidden = false; $('arcdust').focus({ preventScroll: true });
}
function openDustline() {
  paused = true; G.x.dustPlays = (G.x.dustPlays || 0) + 1; const mv = window.Music ? Music.volume : 0; if (window.Music) Music.volume = 0;
  Dustline.open({ muted, sfx: SET.sfx, touch: document.body.classList.contains('touch') || matchMedia('(pointer:coarse)').matches, onPrize: place => { if (G.x.dustDay === G.day) return 'You already won coins here today. Come back tomorrow'; G.x.dustDay = G.day; const n = [40, 25, 15][place - 1]; G.res.coins += n; gainXP(15); return `Your camp wins ${n} coins!`; },
    onExit: () => { paused = false; last = performance.now(); if (window.Music) Music.volume = muted ? 0 : SET.music; hudUpdate(); window.focus(); autosave(); } });
}
function closeDustline() { Dustline.close(); }
XT.arcade = { pick: openArcPick, dust: openDustline, close: closeDustline, embed: false };

// ---- x_za_danger.js ----
// ================= danger: walls worth building, enemies worth fearing, weapons with a job, and a roll for everyone =================
var FENCEHP = [100, 240, 520], FENCEN = ['wooden', 'stone', 'metal'], FENCEC = [null, { stone: 60, wood: 20 }, { scrap: 40, stone: 30 }];
const wallMat = s => s.kind === 'metal' ? 'scrap' : s.kind === 'stone' ? 'stone' : ['camp', 'vpost', 'campgate'].includes(s.kind) && G.x && G.x.fence ? ['wood', 'stone', 'scrap'][G.x.fence] : 'wood';
const wallFix = s => Math.ceil(s.max * .4);
// the camp fence is one thing: upgrading it upgrades every piece
function fenceApply(full) { const lv = G.x.fence || 0; for (const w of campWalls()) { const k = w.max ? w.hp / w.max : 1; w.max = FENCEHP[lv] + G.wallBonus + ((G.x.hut || 1) >= 3 ? 40 : 0); w.hp = full ? w.max : Math.round(w.max * Math.min(1, k)); } }
function fenceUp() { const lv = (G.x.fence || 0) + 1, c = FENCEC[lv]; if (!c || !has(c)) return; pay(c); G.x.fence = lv; fenceApply(true); jingle(); for (const w of campWalls()) if (rand() < .3) burst(w.x + 4, w.y + 6, '#b0adbb', 3, 20); toast(`The camp fence is ${FENCEN[lv]} now`); closeMenu(); autosave(); }
const fenceRow = row => { const lv = (G.x.fence || 0) + 1, c = FENCEC[lv]; return c ? row('stone', `Camp fence: ${FENCEN[lv]}`, `Every piece goes from ${FENCEHP[lv - 1]} to ${FENCEHP[lv]} strength, and is fully repaired`, costHTML(c), `<button class="btn" data-fence="1" ${has(c) ? '' : 'disabled'}>Upgrade</button>`) : row('stone', 'Camp fence: metal', 'As strong as it gets', '', '<button class="btn" disabled>Done</button>'); };
function drawFence(s, st) { const lv = G.x.fence || 0; if (!lv || s.kind === 'campgate') return false; return wBox((lv > 1 ? 'metal' : 'swall') + st, s.x + (s.kind === 'vpost' ? -1 : 0), s.y + (s.kind === 'vpost' ? 0 : 3)); }
// ---- new dead, recoloured from the cast ----
Object.assign(ZT, { hound: { hp: 2, spd: 42, dmg: 1, coin: 2 }, runner: { hp: 2, spd: 34, dmg: 1, coin: 3 }, shield: { hp: 4, spd: 13, dmg: 1, coin: 4 }, bomber: { hp: 3, spd: 17, dmg: 2, coin: 4 }, breaker: { hp: 16, spd: 11, dmg: 2, coin: 8 } });
Object.assign(ZNAME, { hound: 'dead hounds', runner: 'runners', shield: 'shield-dead', bomber: 'bombers', breaker: 'wall-breakers' });
for (const k of ['walker', 'drowned', 'bloater', 'climber', 'spitter', 'frost', 'magma', 'creeper', 'sailor', 'crab', 'burrower']) ZT[k].spd = Math.round(ZT[k].spd * 1.45);
const ZSCALE = {};
// after a zombie is drawn: shield, fuse, bleeding
function zExtras(z) {
  if (z.type === 'shield' && z.shT > 0 && z.sh > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, z.x + (z.face || 1) * 4, z.y - 7, 8, [[0, 'rgba(255,250,220,.9)'], [1, 'rgba(255,220,150,0)']]); ctx.restore(); }
  if (z.fuse > 0 && Math.floor(time * 14) % 2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, z.x, z.y - 9, 14, [[0, 'rgba(255,150,40,.8)'], [1, 'rgba(255,90,20,0)']]); ctx.restore(); }
}
const bigDead = z => z.boss || z.elite || ['breaker', 'bloater', 'bomber'].includes(z.type);
// ---- what each weapon is for ----
var WTRAIT = { spear: 'First strike: +1 damage to anything unhurt', machete: 'Bleeding: cuts keep hurting', baxe: 'Breaks shields, +2 against big dead', club: 'Breaks shields, stuns', katana: '1 in 4 cuts is a double-damage critical', trident: 'Pinned: whatever it stabs slows down',
  sling: 'Stones daze for half a second', bow: '+2 damage from far away', xbow: 'Goes straight through shields', pistol: 'Goes straight through shields, huge knockback', knife: 'Double damage to anything that hasn\'t noticed you', bomb: 'Sets the dead on fire', staff: 'Shocked dead move slower' };
for (const w of WEAPONS) if (WTRAIT[w.id]) w.d += '. ' + WTRAIT[w.id];
var HITW = null;
function weaponFx(z, dmg, dx, dy) {
  const w = HITW; if (z.shy && !z.alert) { dmg *= w === 'knife' ? 4 : 3; if (w) toast('Sneak attack!'); } z.alert = 1;
  if (w) {
    if (w === 'spear' && z.hp >= z.max) dmg += 1; if (w === 'baxe' && bigDead(z)) dmg += 2; if (w === 'katana' && rand() < .25) { dmg *= 2; sfx(1500, .06, 'square', .04, -500); }
    if (w === 'bow' && Math.hypot(z.x - G.p.x, z.y - G.p.y) > 75) dmg += 2;
    if (w === 'machete') z.bleed = Math.min(4, (z.bleed || 0) + 2); if (w === 'bomb') z.burn = 4; if (w === 'sling' && !z.boss) z.stun = Math.max(z.stun || 0, .5); if (w === 'trident' || w === 'staff') z.numb = 1.6;
  }
  if (z.sh > 0) { if (w === 'xbow' || w === 'pistol') return dmg; z.shT = .15; const heavy = w === 'baxe' || w === 'club' || w === 'bomb'; z.sh -= heavy ? 9 : 1; sfx(heavy ? 180 : 900, .07, 'square', .05, -100);
    if (z.sh <= 0) { burst(z.x, z.y - 8, '#7a5a38', 12, 45); toast('Shield broken!'); } return 0; }
  return dmg;
}
function boomAt(x, y, r) { if (!fxAdd('boom', x, y + 2, { layer: 0 })) { burst(x, y - 4, '#ff9a2e', 22, 60); burst(x, y - 4, '#ffd24a', 10, 40); burst(x, y - 4, '#6a6778', 12, 30); } G.shake = Math.max(G.shake, .28); sfx(55, .4, 'sawtooth', .09, -30);
  wallGrid.query(x - r, y - r, x + r, y + r, w => { const [mx, my] = wallMid(w); if (w.hp > 0 && Math.hypot(mx - x, my - y) < r) w.hp = Math.max(0, w.hp - 60); });
  if (G.p.layer === 0 && Math.hypot(G.p.x - x, G.p.y - y) < r) hurtPlayer(2, { type: 'bomber' });
  HITW = null; for (const o of G.zs.slice()) if (o.hp > 0 && o.type !== 'bomber' && o.layer === 0 && Math.hypot(o.x - x, o.y - y) < r) hurtZombie(o, 6, o.x - x, o.y - y, 6, 10); }
// runs before the normal zombie brain; true = it already moved
function dangerAI(z, dt, humans) {
  const p = G.p; z.shT = Math.max(0, (z.shT || 0) - dt); z.numb = Math.max(0, (z.numb || 0) - dt);
  if (z.bleed > 0 || z.burn > 0) { z.dotT = (z.dotT ?? .7) - dt; if (z.dotT <= 0) { z.dotT = .7; const n = (z.bleed > 0 ? 1 : 0) + (z.burn > 0 ? 1 : 0); z.bleed = Math.max(0, (z.bleed || 0) - 1); z.burn = Math.max(0, (z.burn || 0) - 1); burst(z.x, z.y - 7, z.burn > 0 ? '#ff9a2e' : '#c0392b', 3, 14); HITW = null; z.alert = 1; const s = z.sh; z.sh = 0; hurtZombie(z, n, 0, 0, 1, 0); z.sh = s; if (z.hp <= 0) return true; } }
  if (z.fuse > 0) { z.fuse -= dt; if (z.fuse <= 0) { z.hp = 0; boomAt(z.x, z.y, 24); } return true; }
  if (z.type === 'bomber') { let near = p.layer === z.layer && Math.hypot(p.x - z.x, p.y - z.y) < 13; if (!near) { const w = wallAt(z.x + (G.p.x > z.x ? 7 : -7), z.y, false, 0) || wallAt(z.x, z.y + (G.p.y > z.y ? 7 : -7), false, 0); near = !!w; } if (near) { z.fuse = .9; sfx(1200, .3, 'square', .04, 600); return true; } }
  // packs circle you, then take turns to dash in
  if ((z.type === 'hound' || z.type === 'runner') && !z.hop && p.layer === z.layer && !(z.stun > 0)) {
    const dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy) || 1; if (d > 150) return false;
    if (z.type === 'hound' && z.wander && d > 110) return false;
    z.ring = (z.ring ?? rand() * 6.28) + dt * (z.type === 'hound' ? .9 : .3); z.dashT = (z.dashT ?? 1 + rand() * 2) - dt;
    if (z.dashT > 0 && d < 70) { const gx = p.x + Math.cos(z.ring) * 30, gy = p.y + Math.sin(z.ring) * 24, ex = gx - z.x, ey = gy - z.y, e = Math.hypot(ex, ey) || 1, sp = Math.min(e, z.spd * dt * (z.slowF || 1)), kx = z.kx * Math.min(1, dt * 10), ky = z.ky * Math.min(1, dt * 10); z.kx -= kx; z.ky -= ky;
      const nx = z.x + ex / e * sp + kx, ny = z.y + ey / e * sp + ky; if (!wallAt(nx, ny, false, 0) && tAt(nx, ny) >= 1) { z.x = nx; z.y = ny; z.face = dx > 0 ? 1 : -1; return true; } }
    else if (z.dashT < -1.3) z.dashT = 1.2 + rand() * 1.8;
  }
  return false;
}
const wallPower = z => z.type === 'breaker' ? 22 : z.boss ? 16 : z.type === 'bloater' ? 4 : z.type === 'hound' ? 1 : 2;
// tougher as the days go by, instead of only more of them
const zGrow = hp => Math.round(hp * (1 + .1 * (G.day - 1)));
const waveSize = d => Math.min(60, Math.round(6 + d * 2.2 + G.members.length));
function dangerType(t) { const d = G.day, r = rand(); if (['burrower', 'stalker', 'spitter'].includes(t)) return t; if (d >= 6 && r < .06) return 'breaker'; if (d >= 5 && r < .13) return 'bomber'; if (d >= 4 && r < .23) return 'shield'; if (d >= 3 && r < .35) return 'runner'; if (d >= 2 && r < .4) return 'hound'; return t; }
// ---- packs roam by day, away from camp ----
var PACKT = 45;
function packTick(dt) {
  if (coopGuest() || G.visit || G.p.layer !== 0 || G.p.boat || G.phase !== 'day' || G.day < 2) return; const p = G.p; if (Math.hypot(p.x - FIRE.x, p.y - FIRE.y) < 260) return;
  PACKT -= dt; if (PACKT > 0) return; PACKT = 75 + rand() * 70; const n = Math.min(6, 2 + (G.day / 4 | 0) + (rand() * 2 | 0)), a0 = rand() * 6.28; let made = 0;
  for (let i = 0; i < n * 8 && made < n; i++) { const a = a0 + made / n * 6.28 + rand() * .5, x = p.x + Math.cos(a) * 135, y = p.y + Math.sin(a) * 120; if ((tAt(x, y) >= 4 || iced()) && !wallAt(x, y, false, 0)) { const z = addZombie(rand() < .75 ? 'hound' : 'runner', x, y, false, 0, false); z.pack = time; made++; } }
  if (made) { toast('Howling, from every side…'); sfx(300, .9, 'sine', .05, 160); setTimeout(() => sfx(340, .8, 'sine', .04, 140), 350); }
}
// ---- the roll: Shift, the left stick button, or the small button by A ----
var ROLL = { cd: 0 };
function roll() {
  const p = G && G.p; if (!p || !running || paused || G.build || p.boat || G.x.dead || G.x.grab || G.home || ROLL.cd > 0 || p.dash > 0) return;
  let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + stick.dx + PAD.dx, dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + stick.dy + PAD.dy; const n = Math.hypot(dx, dy); if (n < .2) { dx = p.fx; dy = p.fy; } else { dx /= n; dy /= n; }
  p.fx = dx; p.fy = dy; if (Math.abs(dx) > .2) p.face = dx > 0 ? 1 : -1; p.dash = .17; p.inv = Math.max(p.inv, .32); p.rollT = time; p.rolled = (p.rolled || 0) + 1; p._wa = null; ROLL.cd = .95; sfx(420, .1, 'triangle', .05, -220); burst(p.x, p.y - 1, '#d9cfa8', 5, 18);
}
const rolling = p => p.rollT != null && time - p.rollT < .26 && time >= p.rollT;
addEventListener('keydown', e => { if (e.key === 'Shift' && !e.repeat && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) roll(); });
var RBTN = el('button', { class: 'btn', id: 'rbtn', 'aria-label': 'Roll (Shift)' }, $('touch')); RBTN.textContent = 'Roll'; RBTN.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); roll(); });
let padL3 = false; setInterval(() => { const gp = navigator.getGamepads && [...navigator.getGamepads()].find(g => g); const b = !!(gp && gp.buttons[10] && gp.buttons[10].pressed); if (b && !padL3) roll(); padL3 = b; }, 40);
function dangerTick(dt) { ROLL.cd = Math.max(0, ROLL.cd - dt); packTick(dt); const p = G.p; if (p.ram > 0) { p.ram -= dt; for (const z of G.zs) if (z.hp > 0 && z.layer === p.layer && Math.hypot(z.x - p.x, z.y - p.y) < 13 && z.rammed !== p.ramId) { z.rammed = p.ramId; HITW = null; hurtZombie(z, 2, z.x - p.x, z.y - p.y, 5, 16); } G.zs = G.zs.filter(z => z.hp > 0); } }
XT.danger = { roll, rolling: () => rolling(G.p), wave: waveSize, fence: () => ({ lv: G.x.fence || 0, hp: campWalls().map(w => w.hp), max: campWalls()[0].max }), fenceUp, add: (t, x, y, n) => addZombie(t, x, y, false, 0, n), pack: () => { PACKT = 0; } };
function metalArt(A) { for (let i = 0; i < 3; i++) { const s = A['swall' + i]; if (!s) continue; const im = s.f[0]; A['metal' + i] = { f: [mk(im.width, im.height, g => { g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(70,96,138,.5)'; g.fillRect(0, 0, im.width, im.height); g.fillStyle = 'rgba(214,232,255,.5)'; g.fillRect(0, 3, im.width, 1); g.fillStyle = '#e3a13c'; for (const x of [3, im.width - 5]) for (const y of [8, im.height - 8]) g.fillRect(x, y, 2, 2); })], ff: null }; WSPEC['metal' + i] = WSPEC['swall' + i]; } }

// ---- x_zb_story.js ----
// ================= the story: ten people, six island chapters, a Choir that answers back, and three endings =================
// a page of talk in the dialogue box; opts are [label, fn]
function say(name, role, text, opts, spr) {
  paused = true; talking = { story: 1 }; $('talk').hidden = false; $('tname').textContent = name; $('trole').textContent = role || ''; $('ttext').textContent = text;
  if (spr === 'mask') maskPortrait(); else { const pg = $('portrait').getContext('2d'); pg.clearRect(0, 0, 14, 16); const s = S[spr || 'elder']; if (s) pg.drawImage(s.img, Math.round((14 - s.o.w) / 2), 16 - s.o.h); }
  $('topts').innerHTML = opts.map(([t], i) => `<button class="btn" data-o="${i}">${esc(t)}</button>`).join('');
  $('topts').querySelectorAll('button').forEach(b => b.onclick = () => { sayEnd(); opts[+b.dataset.o][1]?.(); }); $('topts').querySelector('button')?.focus();
}
function sayEnd() { $('talk').hidden = true; paused = false; talking = null; }
function pages(name, role, list, spr, done, i = 0) { say(name, role, list[i], [[i + 1 < list.length ? 'Go on' : 'Close', () => i + 1 < list.length ? pages(name, role, list, spr, done, i + 1) : done?.()]], spr); }
// ---- ten people ----
const PPL = {
  mara: { n: 'Mara', role: 'builder', at: 'home', line: 'You mended that fence yourself? The knots are awful. Let me stay and I\'ll do them properly.', fav: ['wood', 30], favT: 'I want to lay a keel. Not to leave, just to remember how. Thirty wood would do it.', gift: ['Every wall is 40 stronger', () => { G.wallBonus += 40; for (const w of G.walls) { w.max += 40; w.hp += 40; } }],
    s: ['I built boats on the mainland. Good ones. Then I built one for my brother.', 'He sailed it here to look for work at the lighthouse. That was nine years ago.', 'I found his name carved on the dock, under the third plank. So he landed. He got that far.'], choir: -1 },
  tobias: { n: 'Dr. Tobias', role: 'medic', at: 'home', line: 'I am a doctor. I was a doctor. Do you have clean water and somebody who needs me?', fav: ['bandage', 4], favT: 'Four clean bandages. I cannot bear to be caught without them again.', gift: ['+1 max heart', () => { G.p.max++; G.p.hp++; }],
    s: ['There were eleven patients on the hospital ship. I had one lifeboat.', 'I took the six who could walk. I tell myself that is what anyone would do.', 'Some nights I hear humming from the trees and count the voices. I keep getting five.'], choir: -2 },
  pip: { n: 'Pip', role: 'scav', at: 'home', line: 'I didn\'t steal that crate, I found it early. Need someone who finds things early?', fav: ['scrap', 10], favT: 'Ten scrap. Don\'t ask. Fine, it\'s for a music box. Don\'t laugh.', gift: ['60 coins from a hidden stash', () => { G.coins += 60; }],
    s: ['I ran cigarettes and lamp oil to these islands. Nobody asked who was buying so much oil.', 'The last order was four hundred gallons for Lighthouse Rock. The light was already out by then.', 'What do you do with that much oil if you aren\'t lighting a lamp? I think about that a lot.'], choir: 0 },
  sefa: { n: 'Sefa', role: 'farmer', at: 'palm', line: 'They fed me coconuts and sang at me for nine days. Get me out and I will grow you anything.', fav: ['coconut', 6], favT: 'Six coconuts. I know, I know. But my grandmother\'s curry needs them.', gift: ['A feast for the whole camp', () => give('meal_feast', 2)],
    s: ['My family planted every palm on that beach. You can tell. They stand in rows.', 'When the ships stopped, half of us went to the singing and half of us stayed with the trees.', 'I am the half that stayed. I would like to stop being the only one.'], choir: -2 },
  brandt: { n: 'Captain Brandt', role: 'guard', at: 'reef', line: 'Forty ships on this reef and I put one of them here. I won\'t lose another crew. Take me on.', fav: ['brass', 5], favT: 'Five brass fittings from the reef. My ship\'s bell can still be put back together.', gift: ['Your guards hit harder', () => { G.x.drill = 1; }],
    s: ['Follow the light, the charts said. So I followed it, straight on to the rocks.', 'It wasn\'t on the headland. Somebody had moved it. Somebody was carrying it.', 'A woman with a lantern, walking along the water. She waved us in. You saw her too, didn\'t you? I can tell by the way you look at the sea.'], choir: -2 },
  iris: { n: 'Iris', role: 'medic', at: 'jungle', line: 'I came to study the glyph stones. They are not old, you know. That is what frightened me.', fav: ['glyph', 4], favT: 'Four glyph shards, so I can finish the translation.', gift: ['She marks the Choir\'s temple', () => { G.x.templeHint = 1; }],
    s: ['Everyone says ruins. The chisel marks are younger than I am.', 'They read: what the sea takes, she keeps. What she keeps, she teaches to sing.', 'There is a door under the Mangrove. The stones are not a warning. They are an address.'], choir: 1 },
  olen: { n: 'Olen', role: 'builder', at: 'frost', line: 'I stopped feeling the cold on the fourth day. Then I heard you. Is there a fire?', fav: ['ice', 5], favT: 'Five ice crystals. I will make a cold store. Food will last us all winter.', gift: ['+40 food for the camp', () => { G.res.food += 40; }],
    s: ['We were surveyors. Four of us, a tent, a stove.', 'They came masked and very polite. They asked each of us, one at a time, if we were tired.', 'I was the only one who said no. I have wondered every day whether that was brave or just stubborn.'], choir: -1 },
  rook: { n: 'Rook', role: 'scav', at: 'iron', line: 'They had me digging. Not for iron. Straight down. Get me away from that hole.', fav: ['obsidian', 5], favT: 'Five obsidian. I am going to make a blade and then I am going to feel a lot better.', gift: ['15 firebombs', () => give('bomb', 15)],
    s: ['Thirty of us dug for the Choir. No whips. They just sang until you wanted to help.', 'We broke through into a room that was already there. It had a lamp in it, burning.', 'It gave no heat at all. I put my hand right into it. I still can\'t feel these two fingers.'], choir: -2 },
  ada: { n: 'Keeper Ada', role: 'guard', at: 'light', line: 'I kept this light for twenty years. The woman who took it from me is my sister. Let me help you end this.', fav: ['lily', 5], favT: 'Five spirit lilies. We planted them for our mother, Maren and I.', gift: ['She knows how to weaken the Mother', () => { G.x.adaTold = 1; }],
    s: ['Two sisters kept the lamp. I kept the glass clean. Maren kept the watch.', 'The winter the ships stopped, she walked down to the tide caves to look for oil. She came back with a lantern that gave no heat.', 'She isn\'t a monster. She just could not bear for one more person to leave her. If you light that fire, she will come.'], choir: -3 },
  wren: { n: 'Wren', role: 'farmer', at: 'shrine', line: 'I wore one of their masks for a year. I took it off this morning. Please don\'t make me go back.', fav: ['herb', 5], favT: 'Five herbs. The mask leaves marks. There is a tea for it.', gift: ['Two Choir pages', () => { choirPage('wren'); setTimeout(() => choirPage('wren'), 9000); }],
    s: ['It isn\'t like being trapped. It is like finally being allowed to sit down.', 'Nobody dies in the Choir. Nobody does anything else either.', 'What I missed was being annoyed. You all bicker about soup and it is the best sound I ever heard.'], choir: 2 },
};
const pState = () => (G.x.ppl = G.x.ppl || {});
const pOf = id => (pState()[id] = pState()[id] || { b: 0, t: 0 });
const inCampP = id => G.members.some(m => m.cid === id);
function joinP(id) { const P = PPL[id]; pOf(id).in = 1; G.members.push({ name: P.n, role: P.role, cid: id, x: G.p.x + 8, y: G.p.y, hp: 4, max: 4, cd: 0, face: 1, infected: false, tx: FIRE.x, ty: FIRE.y, wt: 0, lv: 1, xp: 0 }); jingle(); toast(`${P.n} joins your camp`); }
// everyone in camp has a view on what you do
function opine(kind) { for (const m of G.members) { const P = PPL[m.cid]; if (!P) continue; const o = pOf(m.cid), d = kind === 'mask' ? P.choir * 2 : kind === 'beacon' ? (P.choir > 0 ? 0 : 1) : kind === 'saved' ? 1 : 0; o.b += d; }
  const m = G.members.filter(q => PPL[q.cid]); if (!m.length) return; const q = m[rand() * m.length | 0], P = PPL[q.cid]; const L = { mask: P.choir < 0 ? 'Take that thing off. Please.' : 'It suits you. That is what worries me.', beacon: P.choir < 0 ? 'Good. Let them see it from the mainland.' : 'She will have seen that, you know.', saved: 'You went back for them. I won\'t forget it.' };
  setTimeout(() => G && toast(`${P.n}: "${L[kind]}"`), 7000); }
// ---- talking to people who live with you ----
function memberTalk(m) {
  const P = PPL[m.cid], o = P ? pOf(m.cid) : { b: 0, t: 0 }, mood = o.b <= -3 ? 'Barely speaking to you' : o.b >= 4 ? 'Trusts you completely' : o.b >= 1 ? 'Glad you\'re here' : 'Settling in';
  const role = `${ROLES[m.role].d.split(':')[0]}, level ${m.lv || 1}${P ? ' · ' + mood : ''}`, back = () => memberTalk(m), opts = [];
  const txt = o.b <= -3 ? 'I\'ll do my work. I don\'t have to like who I do it for.' : m.follow ? 'Right behind you.' : G.phase !== 'day' ? 'Talk later. Eyes on the fence.' : ['Quiet morning. I don\'t trust it.', 'We could use more wood. We could always use more wood.', 'Did you sleep? You look like you didn\'t sleep.', 'I keep listening for that humming.'][(G.day + m.name.length) % 4];
  if (P && o.t < 3) opts.push([o.t ? 'Tell me more' : `Tell me about yourself`, () => { const need = [0, 1, 2][o.t]; if (G.day < (o.next || 0)) return say(P.n, role, 'Another day. That\'s enough for one evening.', [['All right', back]], ROLES[m.role].spr); const t = P.s[o.t]; o.t++; o.b++; o.next = G.day + 1; gainXP(6); say(P.n, role, t, [['Thank you for telling me', back]], ROLES[m.role].spr); }]);
  if (P && !o.fav) opts.push([`Is there anything you need?`, () => { const [k, n] = P.fav; say(P.n, role, P.favT, [...(G.res[k] >= n ? [[`Give ${n} ${iname(k).toLowerCase()}`, () => { G.res[k] -= n; o.fav = 1; o.b += 3; P.gift[1](); jingle(); gainXP(25); say(P.n, role, `You remembered. Here, this is for you. (${P.gift[0]})`, [['Any time', () => autosave()]], ROLES[m.role].spr); }]] : []), [G.res[k] >= n ? 'Not yet' : `I'll look for it (${G.res[k]}/${n})`, null]], ROLES[m.role].spr); }]);
  opts.push([m.follow ? 'Head home, I\'ll be fine' : 'Come with me', () => { if (o.b <= -3) return toast(`${m.name} shakes their head`); for (const q of G.members) q.follow = 0; m.follow = m.follow ? 0 : 1; if (!m.follow && Math.hypot(m.x - FIRE.x, m.y - FIRE.y) > 300) { m.x = FIRE.x; m.y = FIRE.y + 10; } m.post = null; toast(m.follow ? `${m.name} follows you, even out to sea` : `${m.name} heads home`); }]);
  if (Math.hypot(G.p.x - FIRE.x, G.p.y - FIRE.y) < 320) opts.push([m.post ? 'Leave this post' : 'Guard this spot at night', () => { m.post = m.post ? null : [Math.round(G.p.x), Math.round(G.p.y)]; m.follow = 0; toast(m.post ? `${m.name} will stand here every night` : `${m.name} is off duty`); }]);
  opts.push(['Goodbye', null]); say(m.name, role, txt, opts, ROLES[m.role].spr);
}
// posts, trips and learning: runs before the normal camp routine
function memberPlan(mb, dt) {
  const p = G.p, night = G.phase !== 'day'; mb.lv = mb.lv || 1; mb.xp = (mb.xp || 0) + dt * (night ? .06 : .02); if (mb.xp >= 8 * mb.lv && mb.lv < 5) { mb.xp = 0; mb.lv++; mb.hp++; toast(`${mb.name} is level ${mb.lv} now: tougher and stronger`); }
  mb.max += mb.lv - 1; const atk = z => () => { mb.cd = .8; mb.xp += .5; hurtZombie(z, 1 + Math.floor(mb.lv / 2) + (G.x.drill && mb.role === 'guard' ? 1 : 0), z.x - mb.x, z.y - mb.y, 5, 6); G.zs = G.zs.filter(q => q.hp > 0); };
  const fight = r => { const z = nearest(G.zs, mb.x, mb.y, r, o => [o.x, o.y], o => o.layer === 0 && !o.under && !(o.shy && !o.alert)); return z ? [z.x, z.y, Math.hypot(z.x - mb.x, z.y - mb.y) < 11 && mb.cd <= 0 ? atk(z) : null] : null; };
  if (mb.follow) { if (p.boat || p.layer) { mb.x = p.x; mb.y = p.y; mb.aboard = 1; mb.inv = 1; return [p.x, p.y, null]; } mb.aboard = 0; if (Math.hypot(mb.x - p.x, mb.y - p.y) > 130) { mb.x = p.x - p.fx * 10; mb.y = p.y - p.fy * 8; } return fight(46) || (Math.hypot(p.x - mb.x, p.y - mb.y) > 16 ? [p.x - p.fx * 11, p.y - p.fy * 9, null] : [mb.x, mb.y, null]); }
  mb.aboard = 0; if (mb.post && night) return fight(38) || [mb.post[0], mb.post[1], null];
  return null;
}
// ---- six island chapters, in order ----
const CHAPO = ['palm', 'reef', 'jungle', 'frost', 'iron', 'light'];
const CHAP = {
  palm: { t: 'The half that stayed', log: ['Keeper\'s log, Palm Cay. The Tavita family planted these trees in rows so the ships would know someone lived here.', 'On the day the ships stopped, a woman came along the beach with a lantern. By evening half the family had gone with her, singing.', 'The other half lit this beacon every night for a year. Then there was nobody left to carry the wood.'], end: 'Somewhere in the palms, the humming misses a note.' },
  reef: { t: 'Forty ships', log: ['Keeper\'s log, Wreckers\' Reef. Forty hulls. The insurance men called it bad luck.', 'It was not bad luck. The light was on the wrong side of the channel. Each time, it was on the wrong side.', 'You cannot leave an island if every boat that comes for you is on the rocks. I think she knew exactly what she was doing.'], end: 'For the first time in years, the reef has a true light on it.' },
  jungle: { t: 'An address', log: ['Keeper\'s log, Mangrove Isle. The new neighbours have been carving stones. Very friendly. Very quiet.', 'They dug a stair beneath the roots and carried something down it wrapped in sailcloth. It shone through the cloth.', 'When enough beacons burn, the door will not be able to stay shut. That is what the stones say, if you read them backwards.'], end: 'Under the roots, something heavy shifts on its hinges.' },
  frost: { t: 'Are you tired?', log: ['Keeper\'s log, Frostfang. They asked my wife if she was tired. She had buried two sons that winter. She said yes.', 'She was not taken. I need whoever reads this to understand that. She took the mask from their hands herself.', 'I asked to go with her and they said no. They said I was still angry, and to come back when I wasn\'t.'], end: 'The snow stops, just for a moment, as if it is listening.' },
  iron: { t: 'The lamp below', log: ['Keeper\'s log, Ironback. Thirty miners went down singing. They did not come up for eleven days.', 'What they found was a lamp. It was here before any of us. The dead lean toward it, the way flowers lean.', 'She didn\'t make the dead walk. She found the thing that does, and she is keeping it company so that it will not call louder.'], end: 'The ground is warm. Far below, a cold light goes out in one room and on in another.' },
  light: { t: 'Two sisters', log: ['Keeper\'s log, Lighthouse Rock. Maren\'s handwriting: The oil is gone. Ada says to wait for the ship. There is no ship. There is only waiting.', 'I found a light that needs no oil. When I hold it the dead walk past me. When I hold it nobody leaves.', 'Ada won\'t come. She says I am not myself. She is wrong. I am everyone now, a little. Forgive me. Stay.'], end: 'Across the water, a lantern stops moving. She has seen it. She is coming.' },
};
const LOGS = {};
function storyGen() { for (const s of ISLES.slice(1)) { const B = s.bc; for (let k = 0; k < 400; k++) { const a = hash(k * 7 + s.x, s.y) * 6.283, d = 95 + hash(s.y, k * 3 + s.x) * 90, x = Math.round(B.x + Math.cos(a) * d), y = Math.round(B.y + Math.sin(a) * d); if ([[0, 0], [-9, 0], [9, 0], [0, 9], [0, -9]].every(([dx, dy]) => tAt(x + dx, y + dy) >= 4) && lavaAt(x, y, 14) < 0) { LOGS[s.kind] = { x, y }; for (let i = NODES0.length - 1; i >= 0; i--) if (Math.abs(NODES0[i].x - x) < 16 && Math.abs(NODES0[i].y - y) < 18) NODES0.splice(i, 1); break; } } } }
const logs = () => (G.x.logs = G.x.logs || {});
// what to do next: read the log, clear an outpost, light the beacon
function chapterNow() {
  if (!G || !G.x) return null; const here = G.isle > 0 ? ISLES[G.isle].kind : null, open = k => !lit(k), k = here && open(here) ? here : CHAPO.find(open); if (!k) return null;
  const i = ISLES.findIndex(s => s.kind === k), nm = ISLES[i].name, cleared = POSTS.some(o => o.i === i && postDone(o)), L = LOGS[k], B = ISLES[i].bc, P = POSTS.filter(o => o.i === i && !postDone(o)).sort((a, b) => Math.hypot(a.x - G.p.x, a.y - G.p.y) - Math.hypot(b.x - G.p.x, b.y - G.p.y))[0];
  if (!logs()[k]) return { k, i, t: `${nm}: find the keeper's log`, x: L?.x, y: L?.y }; if (!cleared && P) return { k, i, t: `${nm}: clear an outpost`, x: P.x, y: P.y }; return { k, i, t: `${nm}: light the beacon`, x: B.x, y: B.y };
}
{ const t0 = STEPS[10], t1 = STEPS[11]; for (const [s, base] of [[t0, t0.t], [t1, t1.t]]) Object.defineProperty(s, 't', { get: () => { const c = chapterNow(); return c ? c.t : base; } }); }
function storyContext() {
  const p = G.p; if (p.layer || p.boat) return null;
  for (const s of ISLES.slice(1)) { const L = LOGS[s.kind]; if (L && Math.hypot(L.x - p.x, L.y - p.y) < 13) return { t: logs()[s.kind] ? 'Read the log again' : 'Read the keeper\'s log', fn: () => { const C = CHAP[s.kind], first = !logs()[s.kind]; logs()[s.kind] = 1; pages(C.t, `${s.name} · chapter ${CHAPO.indexOf(s.kind) + 1} of 6`, C.log, 'elder', () => { if (first) { gainXP(20); gain({ coins: 10 }); choirPageMaybe(); autosave(); } }); } }; }
  const m = nearest(G.members, p.x, p.y, 13, o => [o.x, o.y], o => !o.aboard); if (m && !G.zs.some(z => z.layer === 0 && Math.hypot(z.x - p.x, z.y - p.y) < 40)) return { t: `Talk to ${m.name}`, fn: () => memberTalk(m) };
  if (G.x.fin && !G.x.won && !(G.x.boss && G.x.boss.hp > 0) && Math.hypot(p.x - PYRE.x, p.y - PYRE.y - 3) < 22) return { t: 'Face the Mother of Lanterns', fn: finale };
  return null;
}
function choirPageMaybe() { if (rand() < .5) setTimeout(() => G && choirPage('log'), 1500); }
// ---- the Choir answers every beacon ----
var LETTERS = ['', 'You have woken the first one. I am sorry about your ship. I thought you would be glad to rest. Please, no more.', 'Two. You are not a cruel person, so you must not understand. Tonight I will send people to explain.', 'Three lights. You keep taking pieces of my quiet. So I will keep a piece of yours.', 'Four. They are angry with me for being patient. Tonight I will let them be angry.', 'Five. Ada would be proud of you. Is she with you? Does she still hum when she cleans the glass?', 'All six. Then there is nothing left to say in letters. Light your fire, and I will come and say it myself.'];
function beaconLit(kind) {
  const n = litCount(), C = CHAP[kind]; opine('beacon'); if (choirOff()) return; choirState().seen = 1; choirShrines();
  setTimeout(() => { if (!G || !running) return; const msg = LETTERS[n];
    pages(n === 6 ? 'The Mother of Lanterns' : 'A letter, tied to the beacon', 'It wasn\'t there a moment ago', [C.end, `"${msg}"`, ...(n === 3 ? ['Folded inside the letter is a blue cap with a small bird sewn into it. It is Jun\'s. It is dry, and it has been mended.'] : [])], 'mask', () => { if (n === 2 || n === 4) { G.x.raid = n; toast('The Choir will come tonight. Be ready'); } if (n === 3) kidnap(); if (n >= 3) templeOpen(); autosave(); }); }, 5200);
}
function raidNight() { const r = G.x.raid; if (!r || choirOff()) return; G.x.raid = 0; setTimeout(() => { if (!G || G.phase === 'day') return; banner('The Choir has come', 'Pale masks at the tree line, humming the same note.'); choirHum(); const N = r >= 4 ? 7 : 4; for (let k = 0; k < N; k++) spawnNear('stalker', FIRE.x, FIRE.y, 150, true); if (r >= 4) { const z = spawnNear('stalker', FIRE.x, FIRE.y, 150, true); if (z) { z.elite = 1; z.hp = z.max = z.hp * 4; z.dmg = 2; z.coin = 25; } } }, 9000); }
function spawnNear(type, x, y, d, night) { for (let i = 0; i < 40; i++) { const a = rand() * 6.28, q = d + rand() * 40, X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q * .85; if (tAt(X, Y) >= 1 && !wallAt(X, Y, false, 0)) return addZombie(type, X, Y, false, 0, !!night); } return null; }
function kidnap() { const c = G.members.filter(m => !m.follow); if (!c.length) return; const m = c[rand() * c.length | 0]; G.members.splice(G.members.indexOf(m), 1); G.x.captive = { m: { name: m.name, role: m.role, cid: m.cid, lv: m.lv, xp: m.xp }, s: rand() * choirShrines().length | 0 }; choirShrines()[G.x.captive.s][3] = 1; banner(`${m.name} is gone`, 'A pale mask lies on the empty bed. The shrine is marked on your map. Go and get them back.'); G.x.bannerT = 8; }
function captiveTick() {
  const c = G.x.captive; if (!c || choirOff()) return; const s = choirShrines()[c.s], p = G.p; if (!s) return; const d = p.layer ? 1e9 : Math.hypot(p.x - s[0], p.y - s[1]);
  if (!c.up && d < 90) { c.up = []; for (let k = 0; k < 4; k++) { const z = spawnNear('stalker', s[0], s[1], 28, false); if (z) c.up.push(z); } banner('They are waiting for you', `Bring ${c.m.name} home.`); choirHum(); }
  else if (c.up && !c.up.some(z => z.hp > 0 && G.zs.includes(z)) && d < 120) { G.x.captive = null; G.members.push({ ...c.m, x: s[0], y: s[1] + 12, hp: 4, max: 4, cd: 0, face: 1, tx: FIRE.x, ty: FIRE.y, wt: 0, follow: 1 }); jingle(); gainXP(40); banner(`${c.m.name} is free!`, 'They hold on to your sleeve all the way home.'); opine('saved'); autosave(); }
  else if (c.up && d > 400) { G.zs = G.zs.filter(z => !c.up.includes(z)); c.up = null; }
}
// people appear in the world until they join: three on the home island, the rest where the story puts them
var PPLT = 0;
function pplTick(dt) {
  PPLT -= dt; if (PPLT > 0 || G.visit || coopGuest()) return; PPLT = 1; captiveTick(); const st = pState();
  for (const id in PPL) { const P = PPL[id]; if (inCampP(id) || G.npcs.some(n => n.cid === id) || G.x.captive?.m.cid === id || pOf(id).in) continue; let at = null;
    if (P.at === 'home') { const i = ['mara', 'tobias', 'pip'].indexOf(id); if (G.day < 1 + i) continue; if (!st[id].xy) { const q = randomLand(5, 110 + i * 60, 260 + i * 90); if (!q) continue; st[id].xy = q; } at = st[id].xy; }
    else if (P.at === 'shrine') { if (litCount() < 2 || !choirState().sh.length) continue; const s = choirState().sh[0]; at = [s[0] + 26, s[1] + 14]; }
    else if (P.at === 'light') { const s = ISLES.find(q => q.kind === 'light'); at = [s.bc.x + 24, s.bc.y + 16]; }
    else { const o = POSTS.find(q => q.kind === P.at && q.n === 1); if (!o || !postDone(o)) continue; at = [o.x + 10, o.y + 16]; }
    G.npcs.push({ kind: 'recruit', cid: id, name: P.n, role: P.role, spr: ROLES[P.role].spr, line: P.line, infected: false, x: at[0], y: at[1], face: 1, wa: -1, wt: 1e9 }); }
}
// ---- the Mother of Lanterns and the Warden of the temple ----
Object.assign(ZT, { mother: { hp: 150, spd: 17, dmg: 2, coin: 150 }, warden: { hp: 95, spd: 14, dmg: 2, coin: 80 } });
Object.assign(BOSSN, { mother: 'The Mother of Lanterns', warden: 'The Lamp Warden' }); Object.assign(ZNAME, { mother: 'the Mother', warden: 'the Warden' });
var HAZ = [], ORBS = [];
function haz(x, y, r, dur, layer, dmg = 1) { HAZ.push({ x, y, r, t: 0, dur, layer, dmg }); }
function lampBoss(z, dt) {
  const p = G.p, k = z.hp / z.max, mom = z.type === 'mother', ph = k < .33 ? 2 : k < .66 ? 1 : 0, d = Math.hypot(p.x - z.x, p.y - z.y) || 1; z.shT = 0; z.cdA = (z.cdA ?? 2) - dt; z.cdB = (z.cdB ?? 6) - dt; z.cdC = (z.cdC ?? 3.5) - dt;
  if (p.layer !== z.layer || d > 330) return true;
  const sp = z.spd * (1 + ph * .25) * dt, free = (x, y) => z.layer ? !cSolidPx(x, y) : tAt(x, y) >= 1; if (d > 24) { const nx = z.x + (p.x - z.x) / d * sp, ny = z.y + (p.y - z.y) / d * sp; if (free(nx, z.y)) z.x = nx; if (free(z.x, ny)) z.y = ny; } z.face = p.x > z.x ? 1 : -1;
  if (d < 12 && z.cd <= 0) { z.cd = 1.4; hurtPlayer(z.dmg, z); }
  if (z.cdA <= 0) { v2play(z, mom ? 'mother_cast' : 'warden_attack'); z.cdA = 3.6 - ph * .7; const n = 5 + ph * 2, a0 = rand() * 6.28; if (rand() < .5) for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283; haz(z.x + Math.cos(a) * 34, z.y + Math.sin(a) * 27, 13, 1.05, z.layer); } else for (let i = 0; i < 4 + ph; i++) setTimeout(() => G && G.p === p && haz(p.x + p.fx * 8, p.y + p.fy * 8, 13, .85, z.layer), i * 330); sfx(140, .4, 'sine', .06, 60); }
  if (z.cdC <= 0) { v2play(z, mom ? 'mother_cast' : 'warden_attack'); z.cdC = 4.2 - ph; for (let i = 0; i < 2 + ph; i++) ORBS.push({ x: z.x, y: z.y - 14, a: Math.atan2(p.y - z.y, p.x - z.x) + (i - (1 + ph) / 2) * .6, t: 0, layer: z.layer }); sfx(600, .3, 'sine', .04, -200); }
  if (z.cdB <= 0) { z.cdB = 11 - ph * 2; if (mom) { const a = rand() * 6.28; for (let i = 0; i < 10; i++) { const x = p.x + Math.cos(a + i) * 62, y = p.y + Math.sin(a + i) * 50; if (free(x, y)) { burst(z.x, z.y - 10, '#ffe9a8', 16, 40); z.x = x; z.y = y; burst(x, y - 10, '#ffe9a8', 16, 40); break; } } for (let i = 0; i < 1 + ph; i++) spawnNear('stalker', z.x, z.y, 40, false); choirHum(); } else for (let i = 0; i < 2; i++) { const a = rand() * 6.28, x = z.x + Math.cos(a) * 26, y = z.y + Math.sin(a) * 22; if (!cSolidPx(x, y)) addZombie('walker', x, y, false, 1, false); } }
  return true;
}
function bossTick(dt) {
  const p = G.p; for (const h of HAZ) { h.t += dt; if (h.t >= h.dur && !h.done) { h.done = 1; if (h.layer === p.layer) { burst(h.x, h.y, '#ffe9a8', 12, 45); sfx(220, .12, 'triangle', .05, -80); if (Math.hypot(p.x - h.x, (p.y - h.y) * 1.2) < h.r + 2) hurtPlayer(h.dmg, null); } } } HAZ = HAZ.filter(h => !h.done);
  for (const o of ORBS) { o.t += dt; const w = Math.atan2(p.y - 6 - o.y, p.x - o.x); let q = ((w - o.a + 9.42478) % 6.28318) - 3.14159; o.a += Math.max(-1.3 * dt, Math.min(1.3 * dt, q)); o.x += Math.cos(o.a) * 46 * dt; o.y += Math.sin(o.a) * 46 * dt; if (o.layer === p.layer && Math.hypot(o.x - p.x, o.y - p.y + 6) < 7) { o.t = 99; hurtPlayer(1, null); } } ORBS = ORBS.filter(o => o.t < 4.2);
  if (G.x.dead) { HAZ = []; ORBS = []; }
}
function bossFx(layer) { for (const h of HAZ) { if (h.layer !== layer) continue; const k = h.t / h.dur; ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r, h.r * .8, 0, 0, 6.29); ctx.stroke(); ctx.fillStyle = `rgba(255,214,110,${.15 + k * .3})`; ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r * k, h.r * .8 * k, 0, 0, 6.29); ctx.fill(); }
  for (const o of ORBS) if (o.layer === layer) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, o.x, o.y, 11, [[0, 'rgba(255,236,170,.9)'], [.4, 'rgba(255,190,80,.45)'], [1, 'rgba(255,160,60,0)']]); ctx.restore(); px(o.x, o.y, '#ffffff'); } }
function drawLampBoss(z) { const mom = z.type === 'mother', row = v2move(z), base = mom ? 'mother_float' : z._mv > 0 ? 'warden_walk' : 'warden_idle', [k, f] = v2frame(z, base);
  v2shadow(z.x, z.y, mom ? 11 : 13, mom ? 3 : 3.6, .4); v2draw(k, f, row, z.x, z.y, z.flash > 0);
  const a = row * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), up = k === 'mother_cast' ? Math.sin(Math.min(1, f / 4) * Math.PI) * 9 : 0, P = mom ? [[16, 17, 34 + up * 2, 30], [0, -3, 62, 26]] : [[0, 13, 31, 22]], N = 'rgba(' + (mom ? '255,190,90,' : '130,190,255,');
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const [x, y, h, r] of P) { if (!mom && c < -.1) continue; glow(ctx, z.x + (x * c + y * s) / 2, z.y + ((y * c - x * s) * .41 - h * .91) / 2, r + Math.sin(time * 9 + h) * 1.5, [[0, N + '.42)'], [.35, N + '.2)'], [1, N + '0)']]); } ctx.restore(); return { dx: 0, dy: 0, img: { eyes: [] } }; }
// ---- the end: the ship is here, and so is she ----
function finale() {
  G.x.fin = 1; autosave(); const told = G.x.adaTold, ada = inCampP('ada');
  pages('The Mother of Lanterns', 'She stands on the beach, between you and the ship', ['She is smaller than you expected. The lantern in her hand lights nothing around it.', '"There it is. The ship. I used to dream about that ship." She doesn\'t look at it. "Then I learned to dream about people who stay."', ...(ada ? ['"Maren," says Ada behind you. The lantern shakes, once. "You got old," says the Mother. "I would have liked to see it."'] : [])], 'mask', () =>
    say('The Mother of Lanterns', 'She waits', '"So. What will you do, captain?"', [['Board the ship. We are going home', () => finFight('leave')], ['Send the ship away. This island needs its people', () => finFight('stay')], ['Take the mask. Stay in the quiet', () => finEnd('join')], ['I need more time', () => toast('Come back to the signal fire when you are ready')]], 'mask'));
}
function finFight(pick) { G.x.finPick = pick; for (const n of G.nodes) if (n.hp > 0 && Math.hypot(n.x - PYRE.x - 10, n.y - PYRE.y) < 95) { n.hp = 0; burst(n.x, n.y, '#ffe9a8', 4, 30); } const z = addZombie('mother', PYRE.x + 34, PYRE.y + 4, false, 0, false); z.boss = true; z.trial = 1; z.kbm = .08; z.hp = z.max = Math.round((150 + G.day * 3) * (G.x.templeDone ? .7 : 1) * (G.x.adaTold ? .85 : 1)); G.x.boss = z; banner(pick === 'leave' ? '"Nobody leaves."' : '"Then keep them the way I kept them!"', G.x.templeDone ? 'The broken lamp has left her weaker.' : 'Dodge the rings of light. Roll with Shift or the Roll button.'); choirHum(); }
function motherDown() { const pick = G.x.finPick || 'leave'; HAZ = []; ORBS = []; G.zs = G.zs.filter(z => z.type !== 'stalker'); setTimeout(() => { if (!G || !running) return; pages('Maren', 'The mask lies broken in the sand', ['Under the mask she is only a tired woman with grey hair and lamp-black on her fingers.', inCampP('ada') ? 'Ada sits down next to her in the surf and starts, very quietly, to hum. After a while Maren joins in. It is a different song.' : '"Is it still burning?" she asks. You look at the signal fire. You tell her it is. "Good," she says. "Somebody should see it."'], 'elder', () => finEnd(pick)); }, 1800); }
function fates(pick) { const L = G.members.filter(m => PPL[m.cid]), out = []; for (const m of L.slice(0, 6)) { const o = pOf(m.cid), g = o.fav || o.b >= 4; out.push({ mara: g ? 'Mara finds her brother\'s boat on a museum wall and laughs until she cries.' : 'Mara takes the first boat out and never says where.', tobias: g ? 'Dr. Tobias opens a clinic with eleven beds. He never leaves one empty.' : 'Dr. Tobias stops counting voices, most nights.', pip: g ? 'Pip goes honest for almost a month.' : 'Pip is gone before anyone wakes. So are the spoons.', sefa: g ? 'Sefa plants a new row of palms. You can see it from the sea.' : 'Sefa goes back to tend the old trees alone.', brandt: g ? 'Captain Brandt rings a mended bell at noon, every noon.' : 'Captain Brandt never goes near a lighthouse again.', iris: g ? 'Iris publishes one paper. Nobody believes it. She is delighted.' : 'Iris burns her notes.', olen: g ? 'Olen learns to say yes, when people ask if he is tired.' : 'Olen still sleeps next to the fire.', rook: g ? 'Rook gets the feeling back in one finger, and is rude with it.' : 'Rook fills in the hole. It takes a year.', ada: pick === 'join' ? 'Ada watches from the lighthouse window. She does not wave.' : 'Ada keeps the light. On Sundays, two people clean the glass.', wren: g ? 'Wren argues about soup, loudly, for the rest of a long life.' : 'Wren still wakes up humming.' }[m.cid]); } return out; }
function finEnd(pick) {
  const T = { leave: ['Going home', ['The ship smells of diesel and coffee. Somebody hands you a blanket. Nobody can think of anything to say.', 'On the beach the Choir take off their masks, one after another. The youngest walks up the gangway in a blue coat. "Captain," says Jun. "I saw a light."', 'Behind you seven lights burn in a line, all the way to the horizon. You watch until the last one goes under.']], stay: ['Last Light Harbor', ['On the beach the Choir take off their masks, one after another. The youngest is Jun. "I steered you wrong, Captain." You say that you both did, and hand Jun a broom.', 'The ship leaves with letters, a list of what you need, and a promise to come back in spring.', 'In spring it does. After that the ships keep coming, because now there is a light to steer by, and it is always on the right side of the channel.']], join: ['The quiet', ['The mask is cool and fits perfectly. All at once you are not tired any more.', 'The ship waits until dark and then it goes. You hum with the others until you cannot hear the engine. The voice next to yours is young, and you almost know the name. The dead walk past you, very gently.', 'Every night somebody has to put the fires out. You don\'t mind. It is such a small thing to do.']] }[pick];
  G.x.fin = 0; G.x.ending = pick; G.x.boss = null; if (pick === 'join') { const c = choirState(); c.mask = 9; opine('mask'); } const f = fates(pick);
  pages(T[0], pick === 'join' ? 'Ending: the Choir' : pick === 'stay' ? 'Ending: the harbor' : 'Ending: the ship', [...T[1], ...(f.length ? [f.slice(0, 3).join(' ')] : []), ...(f.length > 3 ? [f.slice(3).join(' ')] : [])], pick === 'join' ? 'mask' : 'survivor', () => { showVictory(); const c = $('win').querySelector('h2'), q = $('win').querySelector('.card p'); if (c) c.textContent = T[0]; if (q) q.textContent = pick === 'join' ? 'You joined the Choir. There are two other endings.' : `You reached the "${T[0]}" ending. There are two others.`; });
}
function storyTick(dt) { pplTick(dt); bossTick(dt); }
function storyDraw(L) {
  for (const k in LOGS) { const o = LOGS[k]; if (!vis(o.x, o.y)) continue; const done = logs()[k]; L.push([o.y, () => { const x = Math.round(o.x), y = Math.round(o.y); ctx.fillStyle = '#1a1224'; ctx.fillRect(x - 5, y - 9, 10, 10); ctx.fillStyle = '#7a4a28'; ctx.fillRect(x - 4, y - 5, 8, 5); ctx.fillStyle = '#a8683a'; ctx.fillRect(x - 4, y - 5, 8, 1); ctx.fillStyle = '#f4e9cf'; ctx.fillRect(x - 3, y - 8, 6, 3); ctx.fillStyle = '#b3261e'; ctx.fillRect(x, y - 8, 1, 4); if (!done) at('b_ex', x - 5, y - 24 - Math.floor(time * 2) % 2); }]); }
  const c = G.x.captive; if (c && !coopGuest()) { const s = G.x.choir?.sh[c.s]; if (s && vis(s[0], s[1], 40)) L.push([s[1] + 14, () => { castDraw(c.fake = c.fake || { x: s[0], y: s[1] + 12 }, ROLES[c.m.role].spr, s[0], s[1] + 12); ctx.fillStyle = '#cbb27a'; ctx.fillRect(s[0] - 5, s[1] + 4, 10, 1); ctx.fillRect(s[0] - 5, s[1] + 7, 10, 1); }]); }
}
function storyMini(g) { const c = chapterNow(), dot = (x, y, a, b) => { g.fillStyle = '#1a1224'; g.fillRect((x / MMS | 0) - 2, (y / MMS | 0) - 2, 5, 5); g.fillStyle = Math.floor(time * 2) % 2 ? a : b; g.fillRect((x / MMS | 0) - 1, (y / MMS | 0) - 1, 3, 3); }; if (c && c.x && G.x.q >= 9) dot(c.x, c.y, '#ffd24a', '#fff3c4'); const k = G.x.captive, s = k && G.x.choir?.sh[k.s]; if (s) dot(s[0], s[1], '#ff8fb1', '#ffffff'); }
XT.story = { chapter: chapterNow, logs: () => LOGS, lit: k => beaconLit(k), join: joinP, people: () => Object.keys(PPL), talk: i => memberTalk(G.members[i]), finale, fight: finFight, end: finEnd, kidnap, raid: raidNight, state: () => JSON.parse(JSON.stringify({ ppl: G.x.ppl, logs: G.x.logs, captive: G.x.captive && { m: G.x.captive.m, s: G.x.captive.s }, ending: G.x.ending, fin: G.x.fin, won: G.x.won })), next: () => $('topts').querySelector('button')?.click(), opts: () => [...$('topts').querySelectorAll('button')].map(b => b.textContent), text: () => $('talk').hidden ? null : $('ttext').textContent };

// ---- x_zc_world.js ----
// ================= the wider world: harder islands, three kinds of outpost, the temple under the Mangrove, and winter ice =================
const TIER = { home: 0, palm: 1, reef: 2, jungle: 3, frost: 4, iron: 5, light: 6 };
const tierAt = (x, y) => { const i = isleAt(x, y); return i > 0 ? TIER[ISLES[i].kind] : 0; };
{ const D = ['', 'Calm waters. A good first trip', 'Calm waters', 'Calm waters, dangerous land', 'Rough water: take a sailboat', 'Rough water: take a sailboat', 'Rough water: take a sailboat']; for (const s of ISLES.slice(1)) s.d += `. Danger ${TIER[s.kind]} of 6. ${D[TIER[s.kind]]}`; }
// each island's first cleared outpost holds something you can't get by luck
const GEAR = { palm: ['sc_dash', 'dash'], reef: ['bp_sail', 'sail'], jungle: ['trident'], frost: ['bp_bonfire', 'bonfire'], iron: ['bp_cannon', 'cannon'], light: ['staff'] };
function postGear(o) { const [id, k] = GEAR[o.kind], have = id.startsWith('sc_') ? G.abil[k] : id.startsWith('bp_') ? G.bps[k] : invCount(id); if (have || invCount(id)) { G.res.coins += 60; return '60 coins'; } give(id, 1); return iname(id) || WBY[id]?.n || id; }
var ROUGHT = 0;
function boatSpeed(p) { if (p.boat !== 'raft') return 1; let near = 9, d0 = 1e9; for (const s of ISLES.slice(1)) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < d0) { d0 = d; near = TIER[s.kind]; } } if (near < 4 || d0 > 1450) return 1; if (time - ROUGHT > 25) { ROUGHT = time; toast('Rough water. The raft can barely move. A sailboat would cut through this'); } return .45; }
// ---- outposts: a raiders' camp, a prison, and a watch post you can sneak into ----
const PKIND = ['camp', 'prison', 'watch'];
const postKind = o => PKIND[o.n % 3];
const prisoner = o => Object.keys(PPL).find(id => PPL[id].at === o.kind);
function postSpawned(o, zs) { if (postKind(o) !== 'watch') return; for (const z of zs) { z.shy = 1; z.lookA = rand() * 6.28; } toastOnce('watch', 'They haven\'t seen you. Stay out of their sight: a sneak attack does triple damage'); }
function toastOnce(k, t) { G.x.once = G.x.once || {}; if (G.x.once[k]) return; G.x.once[k] = 1; setTimeout(() => G && toast(t), 5200); }
const LOOKR = 58;
function shyAI(z, dt) { // stands guard, turning slowly; sees a cone in front and very little behind
  if (!z.shy || z.alert) return false; const p = G.p; z.lookA += Math.sin(time * .5 + (z.wob || 0)) * dt * .8; z.wob += 0; z.face = Math.cos(z.lookA) > 0 ? 1 : -1; if (p.layer !== z.layer) return true;
  const dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy), q = Math.abs(((Math.atan2(dy, dx) - z.lookA + 9.42478) % 6.28318) - 3.14159);
  if (d < 11 || (d < LOOKR * (G.phase !== 'day' ? .7 : 1) && q < .6)) { for (const o of G.zs) if (o.shy && o.post === z.post) o.alert = 1; sfx(700, .15, 'square', .05, 300); dmgNum(z.x, z.y - 24, 1, '#ff5a4a'); toast('They\'ve seen you!'); G.x.sneakFail = z.post; return false; }
  return true;
}
function shyDraw(L) { for (const z of G.zs) if (z.shy && !z.alert && z.layer === G.p.layer && vis(z.x, z.y, 60)) L.push([-1e6, () => { const r = LOOKR * (G.phase !== 'day' ? .7 : 1); ctx.fillStyle = 'rgba(255,220,110,.16)'; ctx.beginPath(); ctx.moveTo(z.x, z.y); ctx.arc(z.x, z.y, r, z.lookA - .6, z.lookA + .6); ctx.closePath(); ctx.fill(); }]); }
function postExtras(o) { // what else you get for clearing one; returns text for the banner
  const k = postKind(o); let t = ''; const first = POSTS.filter(q => q.i === o.i && postDone(q)).length === 1; if (first) t += ` You also found: ${postGear(o)}.`;
  if (k === 'prison') { const id = prisoner(o); if (id && !inCampP(id)) t += ` ${PPL[id].n} steps out of the cage.`; } if (k === 'watch' && G.x.sneakFail !== o.id) { G.res.coins += 40; gainXP(30); t += ' Nobody saw you coming: +40 coins.'; } return t;
}
const flagged = () => POSTS.filter(o => G.x.posts && G.x.posts[o.id] === 2);
const HFLAG = { x: O.x + 92, y: O.y + 198 };
function postContext() {
  const p = G.p; if (p.layer || p.boat) return null;
  for (const o of POSTS) { if (!postDone(o) || Math.hypot(p.x - o.x - 6, p.y - o.y - 2) > 14) continue;
    if (G.x.posts[o.id] === 2) return { t: 'Your flag: travel', fn: travelMenu }; const c = { wood: 10, stone: 5 };
    return { t: `Raise your flag (10 wood, 5 stone)`, fn: () => { if (!has(c)) return toast('You need 10 wood and 5 stone'); pay(c); G.x.posts[o.id] = 2; jingle(); gainXP(20); burst(o.x + 8, o.y - 18, '#ffd24a', 20, 40); banner('This outpost is yours', 'It sends supplies every morning, heals you by its fire, and you can travel between your flags.'); autosave(); } }; }
  if (flagged().length && Math.hypot(p.x - HFLAG.x, p.y - HFLAG.y) < 13) return { t: 'Home flag: travel', fn: travelMenu };
  return null;
}
function travelMenu() {
  if (G.zs.some(z => z.layer === 0 && Math.hypot(z.x - G.p.x, z.y - G.p.y) < 90)) return toast('Not with the dead this close'); if (G.x.trial) return toast('Not during a trial');
  const go = (x, y, n) => () => { if (G.phase === 'day') G.t = Math.min(G.dayLen - 12, G.t + 25); G.p.x = x; G.p.y = y; G.isle = -1; HAZ = []; for (const m of G.members) if (m.follow) { m.x = x - 8; m.y = y; } sfx(300, .4, 'triangle', .05, 200); toast(`You reach ${n}`); };
  say('Travel', 'Takes a little of the day', 'Your people know the way between the flags.', [...(Math.hypot(G.p.x - HFLAG.x, G.p.y - HFLAG.y) > 200 ? [['Home', go(HFLAG.x, HFLAG.y + 8, 'home')]] : []), ...flagged().filter(o => Math.hypot(G.p.x - o.x, G.p.y - o.y) > 200).map(o => [`${ISLES[o.i].name}: ${{ camp: 'raiders\' camp', prison: 'old prison', watch: 'watch post' }[postKind(o)]}`, go(o.x + 6, o.y + 12, ISLES[o.i].name)]), ['Stay here', null]], 'survivor');
}
function postDawn() { const F = flagged(); if (!F.length || coopGuest()) return; const got = {}; for (const o of F) { const nk = Object.keys(NODEX).find(k => NODEX[k].isle === o.kind), r = nk && Object.keys(NODEX[nk].give)[0]; got.coins = (got.coins || 0) + 4; if (r) got[r] = (got[r] || 0) + 1; } setTimeout(() => G && toast(`Your outposts sent ${gain(got)}`), 4200); }
var HEALT = 0;
function worldTick(dt) {
  const p = G.p; HEALT -= dt; if (HEALT <= 0) { HEALT = 7; if (!p.layer && p.hp < p.max && !G.x.dead && flagged().some(o => Math.hypot(p.x - o.x, p.y - o.y) < 40)) { p.hp++; dmgNum(p.x, p.y - 18, 1, '#7dff8a', '+'); } }
  iceTick(); templeTick();
}
function postDecor(o, L, done) {
  const k = postKind(o); if (k === 'prison') { const id = prisoner(o); L.push([o.y + 9, () => { if (!done && id) { o.fake = o.fake || { x: o.x + 14, y: o.y + 6 }; castDraw(o.fake, ROLES[PPL[id].role].spr, o.x + 14, o.y + 6); } const x = Math.round(o.x + 5), y = Math.round(o.y - 13); ctx.fillStyle = '#1a1224'; ctx.fillRect(x, y, 19, 2); ctx.fillRect(x, y + 20, 19, 2); for (let i = 0; i < 6; i++) { if (done && (i === 2 || i === 3)) continue; ctx.fillStyle = '#1a1224'; ctx.fillRect(x + i * 3.5 | 0, y, 2, 21); ctx.fillStyle = '#9a94a8'; ctx.fillRect(x + i * 3.5 | 0, y + 1, 1, 19); } }]); }
  if (k === 'watch') L.push([o.y + 4, () => at('watchtower', o.x + 9, o.y - 24)]);
}
// ---- the temple of the lamp, under the Mangrove ----
const TW = 26, TH = 18; let TEMP = null;
function templeGen() { const s = ISLES.find(q => q.kind === 'jungle'), sx = s.bc.x + 74, sy = s.bc.y + 40; let x = sx, y = sy; for (let k = 0; k < 600; k++) { const a = hash(k, 91) * 6.283, d = 60 + k * .6, X = Math.round(s.bc.x + Math.cos(a) * d), Y = Math.round(s.bc.y + Math.sin(a) * d); if ([[0, 0], [-12, 0], [12, 0], [0, -10], [0, 12]].every(([p, q]) => tAt(X + p, Y + q) >= 4)) { x = X; y = Y; break; } }
  for (let i = NODES0.length - 1; i >= 0; i--) if (Math.abs(NODES0[i].x - x) < 26 && Math.abs(NODES0[i].y - y) < 28) NODES0.splice(i, 1);
  const tx = Math.max(16, Math.min(CW - 17, Math.floor(x / CS / CT))), ty = Math.max(12, Math.min(CH - 13, Math.floor(y / CS / CT))); TEMP = { x, y, tx, ty, cx: tx * CT, cy: ty * CT, ex: tx * CT, ey: (ty + TH / 2 - 2) * CT };
  for (let j = -TH / 2 - 1; j <= TH / 2; j++) for (let i = -TW / 2 - 1; i <= TW / 2; i++) { const e = i < -TW / 2 + 1 || i > TW / 2 - 2 || j < -TH / 2 + 1 || j > TH / 2 - 2, c = (Math.abs(i) === 6 || Math.abs(i) === 7) && (Math.abs(j) === 4); const n = (ty + j) * CW + tx + i; CAVE[n] = CAVE0[n] = e ? 4 : c ? 4 : 0; } }
const templeReady = () => litCount() >= 3 || G.x.templeOpen;
function templeOpen() { if (G.x.templeOpen) return; G.x.templeOpen = 1; setTimeout(() => G && banner('A door opens under the Mangrove', 'Three lights were enough. The stair is marked on your map.'), 1500); }
var WARD = null;
function templeContext() {
  const p = G.p; if (!TEMP) return null;
  if (!p.layer && !p.boat && Math.hypot(p.x - TEMP.x, p.y - TEMP.y) < 14) return templeReady() ? { t: 'Go down the old stair', fn: () => { p.layer = 1; p.x = TEMP.ex; p.y = TEMP.ey - 4; for (const m of G.members) if (m.follow) m.aboard = 1; reveal(); sfx(120, .8, 'sine', .06, -40); if (!G.x.templeDone) banner('The Temple of the Lamp', 'A cold light burns in the middle of the room. Something is standing next to it.'); } } : { t: 'A sealed stone door', fn: () => toast('Carved into the stone: when enough beacons burn. Three might do it') };
  if (p.layer === 1 && Math.hypot(p.x - TEMP.ex, p.y - TEMP.ey - 2) < 9) return { t: 'Climb the stair', fn: () => { p.layer = 0; p.x = TEMP.x; p.y = TEMP.y + 14; } };
  if (p.layer === 1 && G.x.templeDone === 1 && Math.hypot(p.x - TEMP.cx, p.y - TEMP.cy) < 15) return { t: 'Break the cold lamp', fn: () => { G.x.templeDone = 2; G.shake = .6; burst(TEMP.cx, TEMP.cy - 8, '#cfe8ff', 40, 70); gain({ moon: 3, coins: 80 }); gainXP(80); jingle(); banner('The cold lamp goes out', 'Far away, the Mother of Lanterns stumbles. You take three moonstones from the ashes. The workshop can use them.'); autosave(); } };
  return null;
}
function templeTick() { const p = G.p; if (!TEMP || p.layer !== 1 || G.x.templeDone || coopGuest()) { if (WARD && p.layer !== 1) { G.zs = G.zs.filter(z => z !== WARD); if (G.x.boss === WARD) G.x.boss = null; WARD = null; } return; }
  const near = Math.hypot(p.x - TEMP.cx, p.y - TEMP.cy) < 62; if (near && !WARD) { WARD = addZombie('warden', TEMP.cx, TEMP.cy - 20, false, 1, false); WARD.boss = true; WARD.trial = 1; WARD.kbm = .08; WARD.hp = WARD.max = 95 + G.day * 3; G.x.boss = WARD; choirHum(); } }
function wardenDown() { WARD = null; HAZ = []; ORBS = []; G.x.templeDone = 1; banner('The Warden falls', 'Nothing stands between you and the lamp now.'); }
function templeDraw(L) { if (!TEMP || !vis(TEMP.x, TEMP.y, 40)) return; const op = templeReady(); L.push([TEMP.y - 4, () => { const x = Math.round(TEMP.x), y = Math.round(TEMP.y); if (wPivot(op ? 'templeopen' : 'templeshut', x, y - 4)) return; ctx.fillStyle = '#1a1224'; ctx.fillRect(x - 13, y - 17, 26, 20); ctx.fillStyle = '#7c7788'; ctx.fillRect(x - 12, y - 16, 24, 18); ctx.fillStyle = '#9a94a8'; ctx.fillRect(x - 12, y - 16, 24, 3); ctx.fillStyle = '#1a1224'; ctx.fillRect(x - 7, y - 11, 14, 13); if (op) { for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#5d5868', '#4a4555', '#363142', '#241f30'][i]; ctx.fillRect(x - 6, y - 1 - i * 3, 12, 3); } } else { ctx.fillStyle = '#5d5868'; ctx.fillRect(x - 6, y - 10, 12, 12); ctx.fillStyle = '#cfe8ff'; ctx.fillRect(x - 1, y - 7, 2, 5); ctx.fillRect(x - 3, y - 5, 6, 1); } }]); }
function templeCave(L) { if (!TEMP || !vis(TEMP.cx, TEMP.cy, 130)) return; const { cx, cy } = TEMP; L.push([-1e6, () => { for (let r = 3; r > 0; r--) { ctx.strokeStyle = `rgba(190,220,255,${.12 * r})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, cy, r * 17, r * 13, 0, 0, 6.29); ctx.stroke(); } for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#8d8a99', '#75717f', '#5d5868', '#454050'][i]; ctx.fillRect(TEMP.ex - 8, TEMP.ey + 6 - i * 3, 16, 3); } }]);
  L.push([cy - 1, () => wPivot('altar', cx, cy)]);
  if (G.x.templeDone !== 2) L.push([cy, () => { if (WART && WART.moonstone) { const b = Math.sin(time * 2); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy - 13, 26 + b * 2, [[0, 'rgba(190,225,255,.8)'], [.35, 'rgba(120,180,255,.35)'], [1, 'rgba(90,140,255,0)']]); ctx.restore(); wPivot('moonstone', cx, cy - 9 + b * .8); return; } ctx.fillStyle = '#1a1224'; ctx.fillRect(cx - 5, cy - 5, 10, 7); ctx.fillStyle = '#8d8a99'; ctx.fillRect(cx - 4, cy - 4, 8, 5); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy - 11, 24 + Math.sin(time * 2) * 2, [[0, 'rgba(210,235,255,.95)'], [.3, 'rgba(130,190,255,.45)'], [1, 'rgba(90,140,255,0)']]); ctx.restore(); ctx.fillStyle = '#1a1224'; ctx.fillRect(cx - 4, cy - 16, 8, 11); ctx.fillStyle = '#eaf6ff'; ctx.fillRect(cx - 3, cy - 14, 6, 8); }]); }
function templeLights(l) { if (TEMP && Math.hypot(G.p.x - TEMP.cx, G.p.y - TEMP.cy) < 160) { l.push([TEMP.cx, TEMP.cy - 8, G.x.templeDone === 2 ? 30 : 105], [TEMP.ex, TEMP.ey, 34]); } for (const o of ORBS) if (o.layer === 1) l.push([o.x, o.y, 16]); }
// ---- moonstone: cave crystals and the temple; a fourth weapon level ----
{ const c = pat(['..ww..', '.wccw.', 'wcWWcw', 'wcWccw', '.wccw.', '..ww..'].map(r => r.replace(/W/g, 'w'))); ITEMDEF.moon = { n: 'Moonstone', d: 'Cold and faintly singing. The workshop sets it into a weapon for its fourth level', ic: c.toDataURL() }; IC.moon = ITEMDEF.moon.ic; RNAME.moon = 'moonstone'; WUP[4] = { coins: 200, moon: 3 }; }
// ---- winter: the sea freezes and you can walk to the islands ----
const iced = () => !!G && seasonK() === 'winter';
var ICEW = null;
function iceTick() { const p = G.p, on = iced(); if (ICEW === null) ICEW = on; if (on !== ICEW) { ICEW = on; if (on) { banner('The sea has frozen', 'You can walk across the ice to the islands until spring. So can they.'); } else toast('The ice is breaking up'); }
  if (on && p.boat) { p.boat = 0; toast('The boat is stuck in the ice. You climb out and walk'); }
  if (!on && !p.layer && !p.boat && !G.x.dead && tAt(p.x, p.y) < 3 && !dockAt(p.x, p.y)) { let best = null; for (let r = 6; r < 1500 && !best; r += 12) for (let i = 0; i < 24; i++) { const x = p.x + Math.cos(i / 24 * 6.283) * r, y = p.y + Math.sin(i / 24 * 6.283) * r; if (tAt(x, y) >= 4 && !blockedSurface(x, y, { x, y })) { best = [x, y]; break; } } if (best) { p.x = best[0]; p.y = best[1]; p.hp = Math.max(1, p.hp - 1); toast('The ice broke under you! You drag yourself ashore, freezing'); } } }
let ICET = null; function iceTex() { if (!ICET && TEX.grass_winter) { ICET = [tex32(tintTex(TEX.water, '#8fbdd9', '#c4e2f0')), tex32(tintTex(TEX.shallow || TEX.water, '#a9d0e4', '#dcf0f8'))]; } return ICET; }
XT.world2 = { temple: () => TEMP, tier: tierAt, kind: o => postKind(o), travel: travelMenu, iced, ctx: () => context().t, act: () => context().fn(), haz: () => HAZ.length, orbs: () => ORBS.length, member: () => G.members.map(m => ({ n: m.name, cid: m.cid, lv: m.lv, follow: m.follow, post: m.post })) };

// ---- x_zd_home.js ----
// ================= home: step inside the hut. Bed, kitchen and chest, plus furniture you buy and arrange =================
const HDOOR = { x: O.x + 20, y: O.y + 106 };
const WALLH = 24;
const roomDim = () => { const h = G.x.hut || 1; return h >= 3 ? { W: 152, H: 88 } : h === 2 ? { W: 128, H: 80 } : { W: 104, H: 72 }; };
// built-in pieces; f = blocks the floor (x, y, w, h)
function fixedRects() {
  const { W, H } = roomDim(), h = G.x.hut || 1, r = [
    { id: 'bed', x: 6, y: 26, w: 18, h: 26, f: [6, 26, 18, 26] },
    { id: 'chest', x: 28, y: 27, w: 14, h: 10, f: [28, 28, 14, 9] },
    { id: 'kitchen', x: W - 34, y: 16, w: 28, h: 16, f: [W - 34, 24, 28, 8] },
  ];
  if (h >= 2) r.push({ id: 'fireplace', x: W / 2 - 10, y: 6, w: 20, h: 20, f: [W / 2 - 10, 24, 20, 3], wall: 1 });
  const wins = h >= 2 ? [Math.round(W * .3) - 7, Math.round(W * .7) - 9] : [Math.round(W / 2) - 7];
  for (const x of wins) r.push({ id: 'window', x, y: 5, w: 14, h: 11, wall: 1 });
  r.push({ id: 'door', x: W / 2 - 9, y: H - 14, w: 18, h: 14, clear: 1 });
  return r;
}
const FURN = [
  ['rug', 'Red rug', 'Soft and warm underfoot', { fiber: 6 }, 24, 14, 2, { rug: 1 }],
  ['rug2', 'Blue round rug', 'Woven from sea-grass', { fiber: 8, coins: 5 }, 20, 16, 2, { rug: 1 }],
  ['table', 'Table', 'For meals and maps', { wood: 5 }, 18, 12, 1],
  ['chair', 'Chair', 'Take a seat', { wood: 2 }, 8, 12, 1],
  ['plant', 'Potted plant', 'A bit of green indoors', { fiber: 3, stone: 1 }, 10, 14, 2],
  ['flowers', 'Flower vase', 'Wildflowers from the meadow', { fiber: 2, stone: 1 }, 6, 10, 1],
  ['lamp', 'Oil lamp', 'Lights the room at night', { scrap: 1, fiber: 2 }, 6, 16, 2, { light: 1 }],
  ['candles', 'Candles', 'A soft little glow', { fiber: 1, food: 1 }, 6, 6, 1, { light: .5 }],
  ['bookcase', 'Bookcase', 'Stories from the old world', { wood: 8, coins: 10 }, 16, 20, 2],
  ['dogbed', 'Dog bed', 'A spot by the fire for your friend', { fiber: 4 }, 14, 8, 2],
  ['shelf', 'Wall shelf', 'Jars, shells and keepsakes', { wood: 4 }, 16, 6, 1, { wall: 1 }],
  ['painting', 'Painting', 'A sunset over the harbor', { wood: 2, coins: 15 }, 14, 11, 2, { wall: 1 }],
  ['banner', 'Banner', 'Your camp\'s colours', { fiber: 4, coins: 10 }, 8, 14, 1, { wall: 1 }],
  ['trophy', 'Boss trophy', 'Proof you beat one of the great dead', { scrap: 3, wood: 2 }, 12, 10, 3, { wall: 1, req: () => (G.x.bossKills || 0) >= 1, reqT: 'Defeat a boss first' }],
].map(([id, n, d, cost, w, h, cozy, o = {}]) => ({ id, n, d, cost, w, h, cozy, ...o }));
const FBY = Object.fromEntries(FURN.map(f => [f.id, f]));
function homeX() { const x = G.x; if (!x.room) x.room = [{ id: 'rug', x: 40, y: 48 }, { id: 'candles', x: 30, y: 39 }]; x.fown = x.fown || {}; x.hbox = x.hbox || []; return x; }
const comfort = () => { const x = homeX(); return 2 * ((x.hut || 1) - 1) + x.room.reduce((s, q) => s + (FBY[q.id] ? FBY[q.id].cozy : 0), 0); };
const cozyName = c => c >= 18 ? 'Lovely' : c >= 10 ? 'Snug' : c >= 5 ? 'Cozy' : 'Bare';
const restSecs = () => Math.min(420, 90 + comfort() * 12);
function restHunger() { return G?.x?.rested > 0 ? .6 : 1; }
// ---------- drawing ----------
let HG = null;
const HR = (c, x, y, w, h) => { HG.fillStyle = c; HG.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const FD = {
  rug: (x, y, w, h) => { HR('#2b2a33', x, y, w, h); HR('#b3434a', x + 1, y + 1, w - 2, h - 2); HR('#e8a865', x + 3, y + 3, w - 6, h - 6); HR('#b3434a', x + 5, y + 5, w - 10, h - 10); for (let i = 2; i < w - 1; i += 3) { HR('#f4f1d8', x + i, y - 1, 1, 1); HR('#f4f1d8', x + i, y + h, 1, 1); } },
  rug2: (x, y, w, h) => { HR('#2b2a33', x + 3, y, w - 6, h); HR('#2b2a33', x, y + 3, w, h - 6); HR('#3d6fa3', x + 3, y + 1, w - 6, h - 2); HR('#3d6fa3', x + 1, y + 3, w - 2, h - 6); HR('#9fd3f0', x + 5, y + 4, w - 10, h - 8); HR('#3d6fa3', x + 8, y + 6, w - 16, h - 12); },
  table: (x, y, w) => { HR('#2b2a33', x, y + 1, w, 6); HR('#a35f2e', x + 1, y + 2, w - 2, 4); HR('#c9803f', x + 1, y + 2, w - 2, 1); HR('#6b3a22', x + 1, y + 7, 2, 5); HR('#6b3a22', x + w - 3, y + 7, 2, 5); HR('#f4f1d8', x + 4, y - 1, 3, 3); HR('#8d8a99', x + 11, y, 4, 2); },
  chair: (x, y) => { HR('#2b2a33', x, y, 8, 12); HR('#8f522b', x + 1, y + 1, 6, 5); HR('#a35f2e', x + 1, y + 6, 6, 2); HR('#6b3a22', x + 1, y + 8, 1, 4); HR('#6b3a22', x + 6, y + 8, 1, 4); HR('#2b2a33', x + 2, y + 8, 4, 4); },
  plant: (x, y) => { HR('#2b2a33', x + 2, y + 8, 6, 6); HR('#b3434a', x + 3, y + 9, 4, 4); HR('#3d8a43', x + 1, y + 2, 8, 7); HR('#4fa04a', x, y + 4, 4, 3); HR('#4fa04a', x + 6, y + 1, 4, 4); HR('#4fa04a', x + 3, y, 3, 4); HR('#9cc47f', x + 4, y + 1, 1, 2); },
  flowers: (x, y) => { HR('#2b2a33', x + 1, y + 5, 4, 5); HR('#9fd3f0', x + 2, y + 6, 2, 3); HR('#3d8a43', x + 2, y + 2, 1, 4); HR('#3d8a43', x + 4, y + 3, 1, 3); HR('#ff8fb1', x + 1, y, 2, 2); HR('#ffd24a', x + 4, y + 1, 2, 2); HR('#e5484d', x, y + 2, 2, 2); },
  lamp: (x, y) => { HR('#2b2a33', x + 1, y + 13, 4, 3); HR('#6b3a22', x + 2, y + 5, 2, 9); HR('#2b2a33', x, y, 6, 6); HR('#ffd24a', x + 1, y + 1, 4, 4); HR('#fff6c2', x + 2, y + 2, 2, 2); },
  candles: (x, y) => { const f = Math.floor(time * 6) % 2; HR('#f4f1d8', x, y + 2, 2, 4); HR('#f4f1d8', x + 3, y + 1, 2, 5); HR('#ffd24a', x, y + f, 2, 2); HR('#ff9a2e', x + 3, y - 1 + f, 2, 2); },
  bookcase: (x, y, w, h) => { HR('#2b2a33', x, y, w, h); HR('#6b3a22', x + 1, y + 1, w - 2, h - 2); const C = ['#b3434a', '#3d6fa3', '#4fa04a', '#ffd24a', '#8d8a99', '#e8a865']; for (let r = 0; r < 3; r++) { HR('#3b2414', x + 2, y + 2 + r * 6, w - 4, 5); for (let i = 0; i < 5; i++) HR(C[(i + r * 2) % 6], x + 3 + i * 2, y + 3 + r * 6 + (i % 2), 2, 4 - (i % 2)); } },
  dogbed: (x, y, w, h) => { HR('#2b2a33', x + 1, y, w - 2, h); HR('#2b2a33', x, y + 1, w, h - 2); HR('#5a6b8a', x + 1, y + 1, w - 2, h - 2); HR('#e8d9b0', x + 3, y + 2, w - 6, h - 4); if (typeof DOG !== 'undefined' && DOG && DOG.mode !== 'wild' && G.phase !== 'day') { HR('#c9803f', x + 4, y + 2, 7, 3); HR('#8f522b', x + 9, y + 1, 3, 3); } },
  shelf: (x, y, w) => { HR('#2b2a33', x, y + 4, w, 2); HR('#a35f2e', x, y + 4, w, 1); HR('#9fd3f0', x + 2, y, 3, 4); HR('#e8a865', x + 7, y + 1, 3, 3); HR('#f4f1d8', x + 12, y + 2, 3, 2); },
  painting: (x, y, w, h) => { HR('#2b2a33', x, y, w, h); HR('#c9a030', x + 1, y + 1, w - 2, h - 2); HR('#ff9a6a', x + 2, y + 2, w - 4, 3); HR('#ffd24a', x + 8, y + 4, 2, 1); HR('#3d6fa3', x + 2, y + 5, w - 4, h - 7); HR('#2b2a33', x + 3, y + 6, 3, 1); HR('#9fd3f0', x + 6, y + 7, 4, 1); },
  banner: (x, y) => { HR('#2b2a33', x - 1, y, 10, 1); HR('#2b2a33', x, y + 1, 8, 12); HR('#b3434a', x + 1, y + 1, 6, 11); HR('#ffd24a', x + 3, y + 4, 2, 4); HR('#b3434a', x + 1, y + 12, 2, 2); HR('#b3434a', x + 5, y + 12, 2, 2); },
  trophy: (x, y, w, h) => { HR('#2b2a33', x, y, w, h); HR('#6b3a22', x + 1, y + 1, w - 2, h - 2); HR('#e8e4d0', x + 3, y + 2, 6, 5); HR('#2b2a33', x + 4, y + 4, 1, 1); HR('#2b2a33', x + 7, y + 4, 1, 1); HR('#e8e4d0', x + 4, y + 7, 4, 1); },
};
const FX = {
  bed: (x, y) => { const lv = G.x.hut || 1; HR('#2b2a33', x, y, 18, 26); HR('#6b3a22', x + 1, y + 1, 16, 5); HR('#8f522b', x + 1, y + 1, 16, 2); HR('#f4f1d8', x + 2, y + 6, 14, 19); HR('#ffffff', x + 3, y + 7, 12, 5); HR(lv >= 3 ? '#b3434a' : '#4a7fb5', x + 2, y + 13, 14, 12); HR(lv >= 3 ? '#d4656b' : '#6a9fd5', x + 2, y + 13, 14, 2); if (!(G.home && G.home.sleep)) for (let i = 0; i < 3; i++) HR(lv >= 3 ? '#ffd24a' : '#f4f1d8', x + 4 + i * 4, y + 18, 2, 2); },
  chest: (x, y) => { HR('#2b2a33', x, y, 14, 10); HR('#8f522b', x + 1, y + 1, 12, 8); HR('#a35f2e', x + 1, y + 1, 12, 3); HR('#6b3a22', x + 1, y + 4, 12, 1); HR('#ffd24a', x + 6, y + 4, 2, 3); },
  kitchen: (x, y, w) => {
    HR('#2b2a33', x + 2, y - 10, w - 4, 2); HR('#a35f2e', x + 2, y - 10, w - 4, 1); HR('#f4f1d8', x + 4, y - 13, 3, 3); HR('#9fd3f0', x + 9, y - 14, 3, 4); HR('#e8a865', x + 15, y - 13, 4, 3);
    HR('#2b2a33', x, y, w, 16); HR('#a35f2e', x + 1, y + 1, w - 2, 14); HR('#c9ccd6', x + 1, y + 1, w - 2, 3); HR('#6b3a22', x + 1, y + 8, w - 2, 1); HR('#ffd24a', x + 5, y + 10, 2, 1); HR('#ffd24a', x + 19, y + 10, 2, 1);
    HR('#2b2a33', x + 15, y - 2, 10, 4); HR('#4a4652', x + 16, y - 1, 8, 2); if (G.home && G.home.cook > 0) { const f = Math.floor(time * 8) % 2; HR('#ff9a2e', x + 17, y + 2 + f, 6, 1); HR('#f4f1d8', x + 19, y - 5 - f, 1, 2); }
    HR('#8d8a99', x + 4, y - 3, 6, 4); HR('#6a6778', x + 4, y - 3, 6, 1);
  },
  fireplace: (x, y) => { const f = Math.floor(time * 8) % 3; HR('#2b2a33', x, y, 20, 21); HR('#8d8a99', x + 1, y + 1, 18, 20); for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) HR('#6a6778', x + 1 + c * 6 + (r % 2) * 3, y + 1 + r * 4, 1, 3); HR('#1b1726', x + 4, y + 8, 12, 13); HR('#6b3a22', x + 5, y + 18, 10, 2); HR('#ff9a2e', x + 6, y + 13 - f, 8, 5 + f); HR('#ffd24a', x + 8, y + 15 - f, 4, 3 + f); HR('#a35f2e', x - 1, y + 6, 22, 2); },
  window: (x, y) => { const d = G.dark || 0, sky = d > .6 ? '#1a2550' : G.phase === 'day' && G.t > G.dayLen - 20 ? '#ff9a6a' : '#7cc4ec'; HR('#2b2a33', x, y, 14, 11); HR(sky, x + 1, y + 1, 12, 9); if (d > .6) { HR('#f4f1d8', x + 3, y + 3, 1, 1); HR('#f4f1d8', x + 9, y + 2, 1, 1); } else HR('#ffffff', x + 2, y + 2, 4, 1); HR('#6b3a22', x + 6, y + 1, 2, 9); HR('#6b3a22', x + 1, y + 5, 12, 1); HR('#a35f2e', x - 1, y + 10, 16, 2); if (typeof wxNow === 'function' && wxNow().rain > .2) for (let i = 0; i < 4; i++) HR('#cfe6f7', x + 2 + i * 3, y + 1 + Math.floor(time * 20 + i * 3) % 8, 1, 2); },
};
let hk = 2, hox = 0, hoy = 0;
function drawHome() {
  const H = G.home, { W, H: RH } = roomDim(), lv = G.x.hut || 1, x = homeX();
  hk = Math.max(1, Math.min(4, Math.floor(Math.min(VW / (W + 12), VH / (RH + 26)) * 2) / 2)); hox = Math.round((VW / hk - W) / 2); hoy = Math.round((VH / hk - RH) / 2) + 4;
  HG = ctx; ctx.setTransform(RS, 0, 0, RS, 0, 0); ctx.imageSmoothingEnabled = false; HR('#120e14', 0, 0, VW, VH); ctx.save(); ctx.scale(hk, hk); ctx.translate(hox, hoy);
  // walls and floor
  if (!hiRoom(W, RH, lv)) {
  HR('#2b2a33', -3, -3, W + 6, RH + 6);
  if (lv >= 3) { HR('#8d8a99', 0, 0, W, WALLH); for (let r = 0; r < 6; r++) for (let c = 0; c < W; c += 10) HR('#6a6778', c + (r % 2) * 5, r * 4, 1, 4); for (let r = 1; r < 6; r++) HR('#6a6778', 0, r * 4, W, 1); }
  else { HR('#8f522b', 0, 0, W, WALLH); for (let c = 0; c < W; c += 6) HR('#6b3a22', c, 0, 1, WALLH); HR('#a35f2e', 0, 0, W, 2); }
  HR('#2b2a33', 0, WALLH - 2, W, 2); HR(lv >= 3 ? '#b0adbb' : '#c9803f', 0, WALLH - 3, W, 1);
  if (lv >= 3) { HR('#b0adbb', 0, WALLH, W, RH - WALLH); for (let yy = WALLH; yy < RH; yy += 8) for (let c = 0; c < W; c += 8) { HR('#9a97a6', c + ((yy / 8) % 2) * 4, yy, 4, 4); HR('#8d8a99', c, yy, W, 0); } }
  else { HR('#c9803f', 0, WALLH, W, RH - WALLH); for (let yy = WALLH + 5; yy < RH; yy += 6) HR('#a35f2e', 0, yy, W, 1); for (let yy = WALLH; yy < RH; yy += 6) for (let c = ((yy / 6) % 3) * 13; c < W; c += 37) HR('#a35f2e', c, yy, 1, 5); }
  }
  HR('#2b2a33', W / 2 - 7, RH - 1, 14, 4); HR('#e9cf8e', W / 2 - 6, RH, 12, 3);
  const fix = fixedRects();
  for (const f of fix) if (f.wall) FX[f.id](f.x, f.y);
  for (const q of x.room) { const d = FBY[q.id]; if (d && d.wall) FD[q.id](q.x, q.y, d.w, d.h); }
  for (const q of x.room) { const d = FBY[q.id]; if (d && d.rug) FD[q.id](q.x, q.y, d.w, d.h); }
  hiSun(fix);
  const L = [];
  for (const f of fix) if (!f.wall && FX[f.id]) L.push([f.y + f.h, () => FX[f.id](f.x, f.y, f.w, f.h)]);
  for (const q of x.room) { const d = FBY[q.id]; if (d && !d.wall && !d.rug) L.push([q.y + d.h, () => FD[q.id](q.x, q.y, d.w, d.h)]); }
  if (!H.sleep) L.push([H.y, () => { const bob = H.moving > 0 ? Math.floor(H.moving * 8) % 2 : 0; if (V2READY) { ctx.save(); ctx.translate(H.x, H.y); ctx.scale(.85, .85); v2draw(H.moving > 0 ? 'hero_walk' : 'hero_idle', Math.floor(time * (H.moving > 0 ? 8 : 2)) % (H.moving > 0 ? 4 : 2), H.row || 0, 0, 0); ctx.restore(); } else feet('survivor', H.x, H.y - bob, H.face < 0); }]);
  else L.push([60, () => { HR('#e8a865', 11, 31, 6, 5); HR('#5a3a22', 11, 30, 6, 2); }]);
  L.sort((a, b) => a[0] - b[0]); for (const [, f] of L) f();
  const P = H.place; if (P) { const d = FBY[P.id], ok = placeOK(P); ctx.globalAlpha = .75; FD[P.id](P.x, P.y, d.w, d.h); ctx.globalAlpha = 1; ctx.strokeStyle = ok ? '#9cff6a' : '#ff5a5a'; ctx.lineWidth = 1; ctx.strokeRect(P.x - .5, P.y - .5, d.w + 1, d.h + 1); }
  // light: a dim evening and warm pools around lamps, candles, the fireplace and the stove
  const dark = Math.max(G.dark || 0, H.sleep ? .7 : 0);
  if (dark > .05) {
    ctx.fillStyle = `rgba(14,10,34,${.5 * dark})`; ctx.fillRect(0, 0, W, RH);
    ctx.globalCompositeOperation = 'lighter';
    const pool = (px, py, r, a) => { const g = ctx.createRadialGradient(px, py, 1, px, py, r); g.addColorStop(0, `rgba(255,170,80,${a * dark})`); g.addColorStop(1, 'rgba(255,170,80,0)'); ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2); };
    for (const q of x.room) { const d = FBY[q.id]; if (d && d.light) pool(q.x + d.w / 2, q.y + 2, 30 * d.light + 10, .22 * d.light + .08); }
    for (const f of fix) if (f.id === 'fireplace') pool(f.x + 10, f.y + 16, 46, .28);
    pool(W - 15, 18, 16, .1); ctx.globalCompositeOperation = 'source-over';
  }
  if (H.sleep) { const a = Math.min(.55, H.sleepT * .5); ctx.fillStyle = `rgba(6,8,20,${a})`; ctx.fillRect(-4, -4, W + 8, RH + 8); for (let i = 0; i < 3; i++) { const ph = (time * .6 + i / 3) % 1; ctx.globalAlpha = 1 - ph; drawZ(20 + ph * 10 + i * 2, 30 - ph * 18); } ctx.globalAlpha = 1; }
  ctx.restore();
  ctx.font = '8px "Pixelify Sans",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#f4f1d8';
  const lab = H.place ? `${HCTL().place}` : H.sleep ? (H.sleep === 'night' ? 'Sleeping through the night…' : 'Napping until evening…') : `Home · ${cozyName(comfort())} (comfort ${comfort()})`;
  ctx.fillText(lab, VW / 2, Math.max(9, (hoy - 6) * hk)); ctx.textAlign = 'left';
}
function drawZ(x, y) { HR('#f4f1d8', x, y, 4, 1); HR('#f4f1d8', x + 2, y + 1, 1, 1); HR('#f4f1d8', x + 1, y + 2, 1, 1); HR('#f4f1d8', x, y + 3, 4, 1); }
const HCTL = () => ({ place: `Move ${keyL('move')} · place ${keyL('act')} · cancel ${keyL('build')}` });
// ---------- rules ----------
const ovr = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
function placeOK(P) {
  const d = FBY[P.id], { W, H } = roomDim(), r = [P.x, P.y, d.w, d.h];
  if (d.wall) { if (P.x < 1 || P.x + d.w > W - 1 || P.y < 1 || P.y + d.h > WALLH - 3) return false; }
  else if (P.x < 2 || P.x + d.w > W - 2 || P.y < WALLH + (d.rug ? 0 : 1) || P.y + d.h > H - 1) return false;
  for (const f of fixedRects()) { if (d.rug && !f.clear) continue; if (d.wall ? f.wall && ovr(r, [f.x, f.y, f.w, f.h]) : f.clear ? !d.rug && ovr(r, [f.x, f.y, f.w, f.h]) : f.f && ovr(r, f.f) || (!f.wall && ovr(r, [f.x, f.y, f.w, f.h]))) return false; }
  for (const q of homeX().room) { const e = FBY[q.id]; if (!e || q === P.from) continue; if (!!e.wall !== !!d.wall || !!e.rug !== !!d.rug) continue; if (ovr(r, [q.x, q.y, e.w, e.h])) return false; }
  return true;
}
function hBlocked(x, y) {
  const { W, H } = roomDim(), r = [x - 3, y - 2, 6, 3];
  if (x < 5 || x > W - 5 || y < WALLH + 4) return true;
  if (y > H - 2 && Math.abs(x - W / 2) > 5) return true;
  for (const f of fixedRects()) if (f.f && ovr(r, f.f)) return true;
  for (const q of homeX().room) { const e = FBY[q.id]; if (e && !e.wall && !e.rug && ovr(r, [q.x, q.y + Math.max(0, e.h - 6), e.w, Math.min(6, e.h)])) return true; }
  return false;
}
function enterHome() {
  const p = G.p; if (G.build) stopBuild(); homeX();
  const { W, H } = roomDim(); G.home = { x: W / 2, y: H - 6, face: 1, moving: 0, hp: p.hp, sleep: null, sleepT: 0, place: null, cook: 0 };
  p.x = HDOOR.x; p.y = HDOOR.y + 2; sfx(260, .12, 'triangle', .05, 80); sfx(390, .14, 'triangle', .04, 60);
  G.x.homeVisits = (G.x.homeVisits || 0) + 1; if (G.x.homeVisits === 1) tip('home');
}
function leaveHome(msg) {
  if (!G.home) return; const H = G.home; if (H.place && H.place.from) homeX().room.push(H.place.from);
  G.home = null; G.p.face = 1; sfx(330, .1, 'triangle', .05, -80); if (msg) toast(msg);
}
function homeMove(dt, mx, my, m) {
  const H = G.home, p = G.p;
  if (p.hp < H.hp) { H.hp = p.hp; return leaveHome('Something is clawing at the door! You rush outside'); } H.hp = p.hp;
  if (G.p.layer !== 0) return leaveHome();
  H.cook = Math.max(0, H.cook - dt); if (G.x.rested > 0) G.x.rested -= dt;
  if (H.sleep) return sleepTick(dt);
  if (m > .15) { mx /= Math.max(1, m); my /= Math.max(1, m); }
  else { mx = 0; my = 0; }
  if (H.place) { const P = H.place, d = FBY[P.id], { W, H: RH } = roomDim(); P.fx = (P.fx ?? P.x) + mx * 45 * dt; P.fy = (P.fy ?? P.y) + my * 45 * dt;
    P.fx = Math.max(0, Math.min(W - d.w, P.fx)); P.fy = Math.max(0, Math.min(RH - d.h, P.fy)); P.x = Math.round(P.fx); P.y = Math.round(P.fy); H.moving = 0; return; }
  if (mx || my) { H.row = ((Math.round(Math.atan2(mx, my) / (Math.PI / 4)) % 8) + 8) % 8;
    const sp = 42 * dt, nx = H.x + mx * sp, ny = H.y + my * sp, { W, H: RH } = roomDim();
    if (!hBlocked(nx, H.y)) H.x = nx; if (!hBlocked(H.x, ny)) H.y = ny; if (Math.abs(mx) > .2) H.face = mx > 0 ? 1 : -1; H.moving += dt;
    if (H.y > RH + 1) return leaveHome();
  } else H.moving = 0;
}
function homeContext() {
  const H = G.home, x = homeX(), none = { t: '', fn: () => {} };
  if (H.sleep) return { t: 'Wake up', fn: () => wake('You get up.') };
  if (H.place) { const P = H.place, ok = placeOK(P), d = FBY[P.id]; return { t: ok ? `Place ${d.n.toLowerCase()}` : `Can't place it here`, fn: () => { if (!placeOK(P)) { sfx(150, .08, 'square', .03); return; } x.room.push({ id: P.id, x: P.x, y: P.y }); if (!P.from) x.fown[P.id] = Math.max(0, (x.fown[P.id] || 0) - 1); H.place = null; sfx(520, .08, 'triangle', .05, 140); x.placed = (x.placed || 0) + 1; } }; }
  const { W, H: RH } = roomDim(), px = H.x, py = H.y - 4, cand = [];
  const fix = fixedRects(); for (const f of fix) cand.push([f.id, f.id === 'door' ? W / 2 : f.x + f.w / 2, f.id === 'door' ? RH - 3 : f.id === 'kitchen' ? f.y + f.h + 2 : f.id === 'fireplace' ? WALLH + 2 : f.y + f.h / 2, f]);
  for (const q of x.room) { const d = FBY[q.id]; if (d) cand.push(['f', q.x + d.w / 2, d.wall ? WALLH + 3 : q.y + d.h / 2, q]); }
  let best = null, bd = 16; for (const c of cand) { if (c[0] === 'window') continue; const dd = Math.hypot(c[1] - px, c[2] - py); if (dd < bd) { bd = dd; best = c; } }
  if (!best) return none;
  const [k, , , o] = best;
  if (k === 'bed') return { t: G.phase === 'day' ? 'Nap until evening' : 'Sleep', fn: trySleep };
  if (k === 'chest') return { t: 'Open chest', fn: openHomeChest };
  if (k === 'kitchen') return { t: 'Cook', fn: () => { H.cook = 3; openCook(false); } };
  if (k === 'fireplace') return { t: 'Warm your hands', fn: () => { if (G.p.hp < G.p.max && !(G.x.warmDay === G.day)) { G.x.warmDay = G.day; G.p.hp++; toast('The fire warms you. +1 heart'); } else toast('Toasty.'); } };
  if (k === 'door') return { t: 'Go outside', fn: () => leaveHome() };
  if (k === 'f') { const d = FBY[o.id]; return { t: `${d.n}: move or put away`, fn: () => furnPiece(o) }; }
  return none;
}
// ---------- sleep ----------
function zedsAtCamp() { return G.zs.some(z => z.layer === 0 && z.x > CAMP.x0 - 24 && z.x < CAMP.x1 + 24 && z.y > CAMP.y0 - 24 && z.y < CAMP.y1 + 24); }
function trySleep() {
  const H = G.home, x = G.x;
  if (x.trial) return toast('Not now: a beacon trial is running');
  if (G.phase === 'day') { if (G.t > G.dayLen - 34) return toast('It\'s almost evening already'); H.sleep = 'day'; }
  else { if (G.phase === 'dawn') return toast('The sun is already coming up');
    if (xNightBusy() || x.night === 'final' || x.boss) return toast('Too dangerous to sleep tonight. Something big is out there');
    if (zedsAtCamp()) return toast('You can\'t sleep with the dead at your walls!'); H.sleep = 'night'; }
  H.sleepT = 0; H.slept = 0; sfx(392, .3, 'sine', .04); setTimeout(() => sfx(330, .4, 'sine', .035), 250); setTimeout(() => sfx(262, .6, 'sine', .03), 520);
}
function sleepTick(dt) {
  const H = G.home; H.sleepT += dt; if (H.sleepT < 1) return;
  const ex = dt * 7; H.slept += ex;
  if (H.sleep === 'day') {
    if (G.phase !== 'day') return wake('You wake up. It\'s getting dark');
    G.t += ex; growCells(ex); if (G.t >= G.dayLen - 30) wake('You wake up as the sun sets. Time to light the torches');
  } else {
    if (zedsAtCamp()) return wake('Scratching at the walls! You jump out of bed');
    if (G.phase === 'night') G.nightT += ex; else wake('Good morning! You slept through the night');
  }
}
function wake(msg) {
  const H = G.home; if (!H || !H.sleep) return; const night = H.sleep === 'night', long = H.slept > 40;
  H.sleep = null; H.sleepT = 0; const { W, H: RH } = roomDim(); H.x = 28; H.y = 56; if (hBlocked(H.x, H.y)) { H.x = W / 2; H.y = RH - 8; }
  if (long || night && G.phase !== 'night') { G.x.rested = restSecs(); if (night && G.phase !== 'night') G.p.hp = G.p.max; G.x.sleeps = (G.x.sleeps || 0) + 1;
    msg += `. Well rested for ${Math.round(G.x.rested / 60)} min: you get hungry slower` + (comfort() >= 10 ? ' (your cozy home helps)' : ''); }
  toast(msg); H.hp = G.p.hp;
}
// ---------- furniture ----------
let furnUrls = {};
var furnIcon = function (id) {
  if (furnUrls[id]) return furnUrls[id]; const d = FBY[id], c = mk(d.w + 2, d.h + 2, () => {}), g = c.getContext('2d');
  const old = HG; HG = g; try { g.translate(1, 1); FD[id](0, 0, d.w, d.h); } finally { HG = old; } return (furnUrls[id] = c.toDataURL());
}
function openFurn() {
  const x = homeX();
  openPanel('Decorate your home', () => {
    const c = comfort(), placed = id => x.room.filter(q => q.id === id).length;
    return `<p>Comfort: <b>${c}</b> (${cozyName(c)}). A cozier home means you stay well rested longer after you sleep. Right now: <b>${Math.round(restSecs() / 60 * 10) / 10} min</b>.</p>
      <p class="fine">Buy a piece, then place it anywhere you like. Walk up to a piece and press ${esc(keyL('act'))} to move it or put it away.</p>
      ${FURN.map(d => { const own = x.fown[d.id] || 0, lock = d.req && !d.req(), can = has(d.cost) && !lock;
        return `<div class="rec"><div class="pic"><img src="${furnIcon(d.id)}" alt="" style="image-rendering:pixelated"></div><div><b>${esc(d.n)}</b><small>${esc(d.d)} · comfort +${d.cozy}${d.wall ? ' · hangs on the wall' : ''}${placed(d.id) ? ` · ${placed(d.id)} placed` : ''}${own ? ` · <b>${own} stored</b>` : ''}</small>${lock ? `<small>${esc(d.reqT)}</small>` : costHTML(d.cost)}
        <div class="row">${own ? `<button class="btn small" data-fplace="${d.id}">Place</button>` : ''}<button class="btn small" data-fbuy="${d.id}" ${can ? '' : 'disabled'}>${own ? 'Buy another' : 'Buy and place'}</button></div></div></div>`; }).join('')}`;
  }, B => {
    B.querySelectorAll('[data-fbuy]').forEach(b => b.onclick = () => { const d = FBY[b.dataset.fbuy]; if (!has(d.cost) || d.req && !d.req()) return; pay(d.cost); x.fown[d.id] = (x.fown[d.id] || 0) + 1; x.bought = (x.bought || 0) + 1; jingle(); startPlace(d.id); });
    B.querySelectorAll('[data-fplace]').forEach(b => b.onclick = () => startPlace(b.dataset.fplace));
  });
}
function startPlace(id, from) {
  closeMenu(); const H = G.home; if (!H) return; const d = FBY[id];
  const x0 = from ? from.x : Math.round(H.x - d.w / 2), y0 = from ? from.y : d.wall ? 8 : Math.round(H.y - d.h - 4);
  H.place = { id, x: x0, y: y0, fx: x0, fy: y0, from }; toast(HCTL().place);
}
function furnPiece(q) {
  const d = FBY[q.id], x = homeX();
  openPanel(d.n, () => `<p>${esc(d.d)}. Comfort +${d.cozy}.</p><div class="row"><button class="btn" data-fm>Move it</button><button class="btn" data-fa>Put it away</button></div><p class="fine">Pieces you put away stay in storage. Place them again from the Build menu (${esc(keyL('build'))}) while you're inside.</p>`, B => {
    B.querySelector('[data-fm]').onclick = () => { x.room.splice(x.room.indexOf(q), 1); startPlace(q.id, q); };
    B.querySelector('[data-fa]').onclick = () => { x.room.splice(x.room.indexOf(q), 1); x.fown[q.id] = (x.fown[q.id] || 0) + 1; closeMenu(); toast(`${d.n} put away`); };
  });
}
function cancelPlace() { const H = G.home, P = H && H.place; if (!P) return false; if (P.from) homeX().room.push(P.from); H.place = null; toast('Cancelled'); return true; }
// ---------- the chest by the bed ----------
function openHomeChest() {
  const x = homeX(), size = (x.hut || 1) >= 3 ? 30 : 20; while (x.hbox.length < size) x.hbox.push(null);
  const slot = (q, i, w) => `<button class="slot" data-${w}="${i}" aria-label="${q ? esc(iname(q.id)) + ' ' + q.n : 'empty'}">${q ? `<img src="${itemIcon(q.id)}" alt=""><span>${q.n > 1 ? q.n : ''}</span>` : ''}</button>`;
  openPanel('Home chest', () => `<p>Tap an item to move the whole stack. The chest is safe when you fall.</p><p><b>Bag</b></p><div class="inv">${G.inv.map((q, i) => slot(q, i, 'bi')).join('')}</div>
    <p><b>Chest</b> (${x.hbox.filter(Boolean).length}/${size})</p><div class="inv">${x.hbox.map((q, i) => slot(q, i, 'hi')).join('')}</div>`, B => {
    B.querySelectorAll('[data-bi]').forEach(b => b.onclick = () => { const i = +b.dataset.bi, q = G.inv[i]; if (!q) return; let n = q.n;
      for (const s of x.hbox) if (s && s.id === q.id && s.n < STACK(q.id)) { const a = Math.min(n, STACK(q.id) - s.n); s.n += a; n -= a; }
      for (let k = 0; k < x.hbox.length && n > 0; k++) if (!x.hbox[k]) { const a = Math.min(n, STACK(q.id)); x.hbox[k] = { id: q.id, n: a }; n -= a; }
      if (n === q.n) toast('The chest is full'); q.n = n; if (!n) G.inv[i] = null; sfx(400, .05, 'square', .03); refreshPanel(); });
    B.querySelectorAll('[data-hi]').forEach(b => b.onclick = () => { const i = +b.dataset.hi, q = x.hbox[i]; if (!q) return; const left = invAdd(q.id, q.n); if (left === q.n) toast('Your bag is full'); q.n = left; if (!left) x.hbox[i] = null; sfx(500, .05, 'square', .03); refreshPanel(); });
  });
}
// ---------- the door outside ----------
function hutContext() {
  const p = G.p; if (p.layer !== 0 || p.boat || G.visit || coopGuest()) return null;
  if (Math.abs(p.x - HDOOR.x) < 9 && p.y > HDOOR.y - 6 && p.y < HDOOR.y + 10) return { t: 'Go inside', fn: enterHome };
  return null;
}
// ---------- hooks ----------
TIPS.home = ['Home sweet home', 'Sleep in the bed to skip to morning (or nap until evening), cook in the kitchen and keep things in the chest. Press {build} in here to buy and arrange furniture.'];
ACH.push(['home', 'Homebody', 'Place 6 pieces of furniture in your home', () => (G.x.room || []).length >= 6], ['sleep', 'Sweet dreams', 'Sleep through a night in your bed', () => (G.x.sleeps || 0) >= 1]);
keepX.push('room', 'fown', 'hbox', 'rested', 'homeVisits', 'sleeps', 'warmDay', 'placed', 'bought');
TOUR.splice(TOUR.findIndex(s => s.t === 'The camp fire'), 0, { t: 'Your home', b: 'Walk up to the hut door and press {act} to go inside. Sleep in your bed, cook in the kitchen, keep things in the chest, and press {build} inside to decorate.', w: () => [HDOOR.x, HDOOR.y - 14], r: 24 });
XT.home = { enter: enterHome, leave: leaveHome, get state() { return G.home; }, sleep: trySleep, wake, openFurn, startPlace, placeOK, comfort, ctx: () => homeContext(), FURN, roomDim, fixedRects, hBlocked, chest: openHomeChest };

// ---- x_ze_tidy.js ----
// ================= a quieter tutorial: each tip shows for a few seconds, then tucks away behind the goal =================
var COACHK = '', COACHT = 0;
setInterval(() => { const c = $('coach'); if (!c || c.hidden) { COACHK = ''; return; } const k = c.querySelector('b').textContent; if (k !== COACHK) { COACHK = k; COACHT = performance.now(); c.classList.remove('tucked', 'open'); }
  if (!paused && !c.classList.contains('open') && !c.matches(':hover') && performance.now() - COACHT > 9000) c.classList.add('tucked'); if (paused) COACHT += 500; }, 500);
$('goal')?.addEventListener('click', e => { const c = $('coach'); if (!c.hidden && c.classList.contains('tucked')) { e.stopImmediatePropagation(); c.classList.remove('tucked'); c.classList.add('open'); COACHT = performance.now(); } }, true);

// ---- x_zf_art.js ----
// ================= island landmarks, the furnished home, and pixel icons for every item =================
// Things you find on one island only. They go where nothing grows, so no saved tree or rock ever moves.
var MARKS = { // name: [how many, half width of the solid base, its depth, night light: [height, radius, tint]]
  palm: { idol: [5, 8, 6], clam: [5, 11, 6, [6, 24, 'white']] }, frost: { ribs: [4, 19, 5], iceberg: [6, 13, 6, [14, 22, 'white']] }, iron: { vent: [6, 13, 8, [12, 40, 'fire']], columns: [7, 12, 8] },
  jungle: { shrooms: [9, 5, 4, [16, 42, 'white']], serpent: [4, 12, 6, [21, 26, 'white']] }, reef: { anchor: [5, 9, 5], coral: [7, 10, 5], figure: [4, 11, 6] }, light: { lamptree: [8, 4, 4, [18, 46, 'warm']], keeper: [5, 8, 6, [28, 34, 'warm']] } };
var MARKL = [];
function marksGen() {
  const R = seeded(90210), all = ISLES.slice(1), land = (x, y) => tAt(x, y) >= 4, put = (k, x, y) => { const o = { k, x, y, b: y }; props.push(o); propGrid.add(o, x - 24, y - 40, x + 24, y + 6); };
  const N = new Map(), key = (x, y) => (x >> 5) + ',' + (y >> 5); for (const n of NODES0) { const k = key(n.x, n.y); if (!N.has(k)) N.set(k, []); N.get(k).push(n); }
  const clear = (x, y, w, up) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const n of N.get(key(x + a * 32, y + b * 32)) || []) if (Math.abs(n.x - x) < w && n.y > y - up && n.y < y + 12) return false; return !LAVA.some(l => Math.hypot(l.x - x, l.y - y) < l.r + w); };
  for (const s of all) { const B = s.bc, D = MARKS[s.kind], busy = (x, y, d) => Math.hypot(x - B.x, y - B.y) < d || POSTS.some(q => Math.hypot(q.x - x, q.y - y) < d) || Object.values(LOGS).some(q => q && Math.hypot(q.x - x, q.y - y) < 30) || (TEMP && Math.hypot(TEMP.x - x, TEMP.y - y) < 60);
    if (!D) continue; const here = [];
    for (const k in D) { const [n, w, d, L] = D[k]; let c = 0; for (let i = 0; i < 2600 && c < n; i++) { const a = R() * 6.283, r = 40 + R() * 760, x = Math.round(s.x + Math.cos(a) * r), y = Math.round(s.y + Math.sin(a) * r);
      if (![[0, 0], [-w - 5, 0], [w + 5, 0], [0, -d - 8], [0, 9], [-w, 7], [w, 7]].every(([p, q]) => land(x + p, y + q)) || busy(x, y, 85) || here.some(q => Math.hypot(q[0] - x, q[1] - y) < (i < 1300 ? 130 : 70)) || !clear(x, y, w + (i < 1800 ? 9 : 5), 22)) continue;
      c++; here.push([x, y]); put(k, x, y); const X0 = x - w, X1 = x + w, Y0 = y - d, Y1 = y + 3; XB.push([X0, Y0, X1, Y1, () => !(G && G.p && G.p.x > X0 && G.p.x < X1 && G.p.y > Y0 && G.p.y < Y1)]); MARKL.push([x, y, L, k]); } }
    for (let i = 0, c = 0; i < 2400 && c < 90; i++) { const a = R() * 6.283, r = R() * 820, x = Math.round(s.x + Math.cos(a) * r), y = Math.round(s.y + Math.sin(a) * r); if (!land(x, y) || !land(x - 7, y) || !land(x + 7, y) || !land(x, y + 4) || !clear(x, y, 9, 8) || busy(x, y, 26) || here.some(q => Math.abs(q[0] - x) < 24 && Math.abs(q[1] - y) < 16)) continue; c++; put('gp_' + s.kind + (R() < .5 ? '' : '2'), x, y); } }
}
function markLights(l, fl) { for (const z of G.zs) if ((z.type === 'mother' || z.type === 'warden') && z.hp > 0 && (z.layer || 0) === (G.p.layer || 0) && vis(z.x, z.y, 70)) { const m = z.type === 'mother', a = (z._r || 0) * Math.PI / 4, c = Math.cos(a), q = Math.sin(a); l.push([z.x + (m ? 8 * c + 8 * q : 0), z.y - 17, (m ? 62 : 44) + fl, m ? 'warm' : 'white']); if (m) l.push([z.x, z.y - 28, 30 + fl, 'warm']); } for (const [x, y, L] of MARKL) if (L && vis(x, y, 60)) l.push([x, y - L[0], L[1] + fl, L[2]]); for (const s of G.x.choir ? G.x.choir.sh : []) if (vis(s[0], s[1], 40)) l.push([s[0], s[1] - 8, 26, 'white']); if (TEMP && vis(TEMP.x, TEMP.y, 40)) l.push([TEMP.x, TEMP.y - 14, 26, 'white']); }
function markTick() { if (G.p.layer || paused) return; for (const [x, y, , k] of MARKL) if (k === 'vent' && vis(x, y, 40) && rand() < .16) G.parts.push({ x: x + rand() * 6 - 3, y: y - 11, vx: 2 + rand() * 5, vy: -13 - rand() * 8, life: 1.3, col: rand() < .3 ? '#ffb04a' : ['#8b8592', '#6d6675'][rand() * 2 | 0], layer: 0 }); }
{ const none = mk(1, 1, () => {}); for (const k in MARKS) { for (const n in MARKS[k]) if (!S[n]) regS(n, none, 0, 0); for (const n of ['', '2']) regS('gp_' + k + n, none, 0, 0); } }
// ---------- the home ----------
var HI = {}, HMETA = {"bed":[38,55,19,37],"bed3":[38,55,19,37],"chest":[28,21,14,17],"kitchen":[58,35,29,30],"cshelf":[54,19,27,13],"fireplace":[46,63,23,57],"table":[38,29,19,23],"chair":[16,31,8,26],"plant":[26,31,13,28],"flowers":[17,22,8,21],"lamp":[18,40,9,37],"candles":[16,18,8,14],"bookcase":[34,55,17,52],"dogbed":[34,19,17,13],"shelf":[35,17,17,12],"trophy":[24,24,12,15],"rug":[48,30,24,30],"rug2":[40,32,20,32],"painting":[28,22,14,22],"banner":[16,28,8,28],"window":[28,24,14,24],"curtains":[38,26,19,26],"floor1":[128,64,64,64],"floor3":[128,64,64,64],"wall1":[128,48,64,48],"wall3":[128,48,64,48]};
for (const k in HMETA) { const im = new Image(); im.onload = () => { HI[k] = im; }; im.src = 'sprites/home_' + k + '.png'; }
// bottom middle of the picture on (x, y); g is whatever canvas the room is drawing to
function hiDraw(k, x, y, top) { const im = HI[k]; if (!im) return false; const g = HG; g.save(); g.translate(Math.round((x - im.width / 4) * 2) / 2, Math.round((top ? y : y - im.height / 2) * 2) / 2); g.scale(.5, .5); g.drawImage(im, 0, 0); g.restore(); return true; }
const hiShade = (x, y, w) => { HG.fillStyle = 'rgba(40,18,30,.22)'; HG.beginPath(); HG.ellipse(x, y - 1, w / 2 + 1.5, 2.6, 0, 0, 6.29); HG.fill(); };
for (const d of FURN) { const old = FD[d.id]; FD[d.id] = (x, y, w, h) => { if (!HI[d.id]) return old(x, y, w, h); const cx = x + w / 2;
  if (d.rug) return hiDraw(d.id, cx, y + h / 2 - HI[d.id].height / 4, 1); if (d.wall) return hiDraw(d.id, cx, y + h / 2 - HI[d.id].height / 4, 1); hiShade(cx, y + h, w); hiDraw(d.id, cx, y + h);
  if (d.id === 'dogbed' && HG === ctx && typeof DOG !== 'undefined' && DOG && DOG.mode !== 'wild' && G.phase !== 'day' && V2.dog_lie) v2draw('dog_lie', Math.floor(time * 2) % V2.dog_lie.n, 1, cx, y + h - 3); }; }
{ const o = { ...FX };
  FX.bed = (x, y, w, h) => { const k = (G.x.hut || 1) >= 3 ? 'bed3' : 'bed'; if (!HI[k]) return o.bed(x, y, w, h); hiShade(x + 9, y + 26, 18); hiDraw(k, x + 9, y + 26); };
  FX.chest = (x, y, w, h) => { if (!HI.chest) return o.chest(x, y, w, h); hiShade(x + 7, y + 10, 14); hiDraw('chest', x + 7, y + 10); };
  FX.kitchen = (x, y, w, h) => { if (!HI.kitchen) return o.kitchen(x, y, w, h); hiDraw('cshelf', x + 14, y - 13, 1); hiShade(x + 14, y + 16, 28); hiDraw('kitchen', x + 14, y + 16);
    if (G.home && G.home.cook > 0) for (let i = 0; i < 3; i++) { const p = (time * .8 + i / 3) % 1; HG.globalAlpha = .7 * (1 - p); HR('#fff8ee', x + 20 + Math.sin(p * 6 + i) * 2, y - 4 - p * 9, 1.5, 1.5); HG.globalAlpha = 1; } };
  FX.fireplace = (x, y) => { if (!HI.fireplace) return o.fireplace(x, y); HG.save(); HG.beginPath(); HG.rect(x - 9, 0, 40, 60); HG.clip(); hiDraw('fireplace', x + 10, y + 21); HG.restore(); if (WART && WART.fire && HG === ctx) wPivot('fire', x + 10, y + 17.5); };
  FX.window = (x, y) => { if (!HI.window) return o.window(x, y); const d = G.dark || 0, dusk = G.phase === 'day' && G.t > G.dayLen - 20; HR(d > .6 ? '#1b2450' : dusk ? '#ff9a6a' : '#86cdf2', x + 1, y + 1, 12, 9); HR(d > .6 ? '#2a3570' : dusk ? '#c86a8a' : '#cfeefb', x + 1, y + 7, 12, 3); if (d > .6) { HR('#fff8e0', x + 3, y + 3, .5, .5); HR('#fff8e0', x + 9, y + 2, .5, .5); HR('#fff8e0', x + 10, y + 5, 1, 1); } else HR('#ffffff', x + 2, y + 3, 4, 1); hiDraw('window', x + 7, y, 1); hiDraw('curtains', x + 7, y - 1.5, 1); }; }
furnIcon = id => `sprites/home_${id}.png`;
function hiRoom(W, RH, lv) { const f = HI[lv >= 3 ? 'floor3' : 'floor1'], w = HI[lv >= 3 ? 'wall3' : 'wall1']; if (!f || !w) return false; const g = ctx; HR('#2a1a22', -4, -4, W + 8, RH + 8); HR('#5f3d2a', -3, -3, W + 6, RH + 6); HR('#8a5a3a', -3, -3, W + 6, 1); g.save(); g.beginPath(); g.rect(0, 0, W, RH); g.clip(); g.scale(.5, .5); for (let y = WALLH * 2; y < RH * 2; y += 64) for (let x = 0; x < W * 2; x += 128) g.drawImage(f, x, y); for (let x = 0; x < W * 2; x += 128) g.drawImage(w, x, 0); g.restore(); HR('rgba(40,18,30,.28)', 0, WALLH, W, 2); HR('rgba(40,18,30,.14)', 0, WALLH, 2, RH - WALLH); return true; }
function hiSun(fix) { const d = G.dark || 0; if (d > .4) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,226,150,${.13 * (1 - d * 2)})`; for (const f of fix) if (f.id === 'window') { ctx.beginPath(); ctx.moveTo(f.x + 5, WALLH + 1); ctx.lineTo(f.x + f.w + 5, WALLH + 1); ctx.lineTo(f.x + f.w + 17, WALLH + 24); ctx.lineTo(f.x + 13, WALLH + 24); ctx.fill(); } ctx.restore(); }
// ---------- icons ----------
{ const own = ['corn', 'pumpkin', 'herb', 'seed_corn', 'seed_pumpkin', 'seed_herb', 'meal_roast', 'meal_bread', 'meal_soup', 'meal_tea', 'meal_curry', 'meal_feast', 'egg', 'milk', 'meal_egg', 'meal_omelette', 'meal_milk', 'meal_pie', 'coconut', 'ice', 'obsidian', 'glyph', 'brass', 'lily', 'moon'];
  const P = k => `sprites/it_${k}.png`; for (const k of own) { if (ITEMDEF[k]) ITEMDEF[k].ic = P(k); if (IC[k]) IC[k] = P(k); if (PIU['f_' + k]) PIU['f_' + k] = P(k); }
  for (const a of ABILS) { const d = ITEMDEF['sc_' + a.id]; if (d) d.ic = P('sc_' + (['dash', 'shock', 'heal'].includes(a.id) ? a.id : 'other')); } for (const b of BPS) if (ITEMDEF['bp_' + b.id]) ITEMDEF['bp_' + b.id].ic = P('bp'); TOOLIMG.can = PIU.t_can = PIU.f_can = P('can'); }
XT.marks = () => MARKL.map(m => [m[3], m[0], m[1]]);

// ---- x_zg_log.js ----
// ================= the captain's log: the intro's story carried through the game =================
// why each goal matters, in the same order as STEPS
var WHY = [
  'Whoever lived here put this fence up for a reason. You have until dark to find out what it was.',
  'Everything you need starts with wood: walls, a boat, and a fire a ship could see.',
  'The walls that hold are made of stone, and so is the ring for the signal fire.',
  'The harbor has been dark for eight winters. Start with one small light.',
  'The sea took your crew, and at night it brings them back. Get through one night and you will know that you can.',
  'The supply ships are never coming. If anyone is to stay here, the island has to feed them.',
  'A hot meal is what makes this a camp and not a wreck.',
  'You were sent to find out who is still alive. Here is where you keep them.',
  'The lights you need are on the other islands. You arrived by ship and you will have to leave the same way.',
  'Forty ships came before yours. Somebody out there may know what happened to them.',
  'She led you onto the rocks because there was no true light to steer by. Put one back.',
  'Six beacons mark the safe way through the reef. Until they all burn, no rescue ship will get in alive.',
  'The seventh light tells a ship that somebody is here.',
  'She knows what you are doing. This is the night she comes to stop it.',
  'The harbor is lit. What happens to it now is up to you.',
];
function whyHTML() { const w = WHY[G.x.q]; return w ? `<p class="fine why">${esc(w)}</p>` : ''; }
// ---- the crew of the Petrel: one of them walks out of the sea each night ----
var CREW = [
  ['Agnes', 'first mate', 'Agnes told you the light looked wrong. You said it was the rain.'],
  ['Tomas', 'cook', 'Tomas always saved an extra potato for whoever had the night watch.'],
  ['Anders', 'bosun', 'Anders could tie any knot with one hand, and did, to show off.'],
  ['Odile', 'navigator', 'Odile\'s last chart is folded in the coat. The harbor is marked in the right place.'],
  ['Yusuf', 'carpenter', 'Yusuf had already patched the hull twice that night.'],
  ['Nell', 'sailmaker', 'Nell sewed a small bird inside every coat. Here it is.'],
  ['Calder', 'keeper of the oil', 'Calder counted the barrels every morning. Two hundred, none missing.'],
  ['Ines', 'at the wheel', 'Ines had the wheel. You gave the order.'],
  ['Hob', 'deckhand', 'Hob could not swim, and only ever told you.'],
  ['Perrin', 'deckhand', 'Perrin was carrying a letter for somebody on Palm Cay. The ink has run.'],
  ['Old Silas', 'deckhand', 'Silas had been here when the light still worked. "You\'ll see," he kept saying.'],
];
var crewT = 0;
const crewOK = () => !!(G && G.x && !G.visit && !coopGuest());
const tagsOf = () => (G.x.tags = G.x.tags || []);
function crewTick(dt) {
  if ((crewT -= dt) > 0 || !crewOK()) return; crewT = 1; recapSave();
  if (G.phase !== 'night' || tagsOf().length >= CREW.length || G.x.crewDay === G.day || G.nightT < 6 || G.zs.some(z => z.crew != null && z.hp > 0)) return;
  const z = G.zs.find(q => q.night && q.hp > 0 && !q.boss && q.layer === 0 && (q.type === 'drowned' || q.type === 'walker')); if (z) z.crew = tagsOf().length;
}
function crewKill(z) {
  if (z.crew == null || !crewOK() || G.x.crewDay === G.day) return; const C = CREW[z.crew], T = tagsOf(); if (!C || T.length !== z.crew) return;
  T.push(G.day); G.x.crewDay = G.day; gainXP(10); gain({ coins: 5 }); burst(z.x, z.y - 10, '#9fd8ff', 10, 30); sfx(520, .5, 'sine', .05, -120);
  setTimeout(() => { if (G && running) banner(`${C[0]}, ${C[1]} of the Petrel`.replace('at the wheel of', 'helm of'), C[2]); }, 500);
  if (T.length === CREW.length) setTimeout(() => { if (!G || !running || paused) return; G.p.max++; G.p.hp++; pages('Eleven name tags', 'The crew of the Petrel', ['You lay them out by the fire in the order they used to stand watch. Eleven. You count again.', 'There were twelve in your crew. Jun\'s tag is not here. (+1 max heart)'], 'survivor', () => autosave()); }, 6500);
}
XT.crew = { list: CREW, tick: () => { crewT = 0; crewTick(0); }, tags: () => tagsOf(), kill: z => hurtZombie(z, 999, 1, 0, 1) };
// ---- the log itself ----
function openLog() {
  if (!G || G.visit) return;
  openPanel('Captain\'s log', () => {
    const P = t => `<p class="lp">${esc(t)}</p>`, n = litCount(), T = tagsOf(), ppl = G.members.filter(m => PPL[m.cid]);
    const row = (ok, a, b) => `<div class="hrow${ok ? ' ok' : ''}"><span class="hk" aria-hidden="true">${ok ? '✔' : '○'}</span><div><b>${esc(a)}</b><small>${esc(b)}</small></div></div>`;
    return `<p class="hgoal"><b>Now:</b> ${esc((STEPS[G.x.q] || STEPS[STEPS.length - 1]).t)}</p>${whyHTML()}
      <h3 class="lh">How I got here</h3>
      ${P('I am the captain of the Petrel. Eight winters ago the supply ships to these seven islands stopped, and the lighthouse went dark. Forty ships came to help and none returned. Ours was the forty-first.')}
      ${P('On the third night there was a storm. Jun saw a light where the harbor should be and I steered for it. It was a woman with a lantern, walking on the water. She led us onto the reef. I washed up here alone.')}
      <h3 class="lh">The plan</h3>
      ${P(`Keep the camp fire burning. Light the six beacons on the other islands (${n} of 6 so far), then the signal fire by the dock. Seven lights show a ship the safe way in.`)}
      <h3 class="lh">What I have found out</h3>
      <div class="hlist">${CHAPO.map(k => { const C = CHAP[k], nm = ISLES.find(s => s.kind === k).name, got = logs()[k]; return row(got, got ? `${nm}: ${C.t}` : nm, got ? C.log[1] : 'I have not found the keeper\'s log here yet.'); }).join('')}</div>
      ${n ? `<h3 class="lh">Her last letter</h3>${P(`"${LETTERS[n]}"`)}` : ''}
      ${ppl.length ? `<h3 class="lh">People at my fire</h3><div class="hlist">${ppl.map(m => { const q = PPL[m.cid], t = pOf(m.cid).t; return row(t >= 3, q.n, t ? q.s.slice(0, t).join(' ') : 'I have not asked about their past yet.'); }).join('')}</div>` : ''}
      <h3 class="lh">The crew of the Petrel (${T.length} of 12 found)</h3>
      ${P('Some of the dead wear our blue caps. I look for a name tag every time.')}
      <div class="hlist">${CREW.map((c, i) => row(i < T.length, `${c[0]}, ${c[1]}`, i < T.length ? `Night ${T[i]}. ${c[2]}` : 'Lost at sea.')).join('')}${row(G.x.won && G.x.ending !== 'join', 'Jun, lookout', G.x.won && G.x.ending !== 'join' ? 'Found alive, under a pale mask.' : n >= 3 ? 'She sent me Jun\'s cap. It was dry, and it had been mended.' : 'Lost at sea.')}</div>`;
  }, B => { B.scrollTop = 0; $('menures').innerHTML = ''; });
}
XT.log = openLog;
{ const b = el('button', { class: 'btn', id: 'plog', text: 'Captain\'s log' }); $('phelp').after(b); b.onclick = () => { $('paused').hidden = true; paused = false; openLog(); }; }
// ---- what the short intro says about your own game ----
var recapWas = '';
function recapSave() {
  const s = JSON.stringify({ day: G.day, lit: CHAPO.map((k, i) => lit(k) ? i : -1).filter(i => i >= 0), who: G.members.map(m => m.name).slice(0, 12), next: G.x.won ? '' : (STEPS[G.x.q] || {}).t || '', won: G.x.won ? 1 : 0 });
  if (s === recapWas) return; recapWas = s; try { localStorage.setItem(INTRO.RKEY, s); } catch (e) {}
}
// ---- the first morning: a new game starts with you waking up on the beach ----
var wakeOff = 0; try { wakeOff = +localStorage.getItem('llh-nointro') || 0; } catch (e) {}
function firstWake() {
  if (G.x.woke) return; G.x.woke = 1; const F = el('div', { id: 'wakefade', 'aria-hidden': 'true' }, $('frame')); setTimeout(() => F.classList.add('open'), 60); setTimeout(() => F.remove(), 3200);
  const short = window.STORYSEEN;
  pages('Captain\'s log', 'Harbor Isle, the first morning', [
    ...(short ? [] : ['I was captain of the Petrel, the forty-first ship sent to find out what happened to these islands. In the storm we followed a light. It was a woman with a lantern, walking on the water, and she led us onto the rocks.']),
    'I woke up on the sand. The Petrel is gone and so is my crew. There is a camp here with a hut, a broken fence and a fire ring full of cold ash. Nobody answers when I call.',
    'I got the fire going with my last dry match. If I can hold this place, I can light the harbor again and bring a ship in safely. First, the fence. It will be dark by tonight.',
  ], 'survivor', () => { coachHud(true); autosave(); });
}
function wakeTick() { if (wakeOff || !crewOK() || !running || paused || window.INTRO_ON || G.x.woke || G.day > 1 || G.x.q > 0 || G.x.nightsOk || G.t > 20) return; firstWake(); }
XT.wake = f => { wakeOff = 0; G.x.woke = 0; if (f) window.STORYSEEN = 0; firstWake(); };
function logTick(dt) { crewTick(dt); wakeTick(); }

// ---- x_zh_kit.js ----
// The menu kit from the art handoff (ui-kit.css, ui-kit.js): the game's side of it.
// A phone held upright shows "turn your phone sideways", so whatever is running has to wait. Nothing resumes by itself.
const isUpright = () => document.documentElement.classList.contains('llh-portrait');
document.addEventListener('llh-portrait', e => {
  if (!e.detail) return; for (const k in keys) keys[k] = false; stick.on = false; stick.dx = stick.dy = 0; $('stick').style.display = 'none';
  if (window.Dustline?.isOpen) { if (!Dustline.menu) Dustline.pause?.(); } else if (window.Rally?.isOpen) { const b = $('rpause'); if (b && b.offsetParent) b.click(); }
  else if (running && !paused) togglePause(true);
});
// LT and RT flip a long menu's pages (LB and RB change tabs, and flip pages where there are none)
const kitPage = d => !!window.LLH_UI && LLH_UI.page(d);
XT.kit = { upright: isUpright, page: kitPage };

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
    genCave(); CAVE0 = CAVE.slice(); worldReady(); templeGen(); storyGen(); marksGen(); buildMini(); ready = true;
    newGame(1); setPlayLabel(); if (d && d.day) { $('login').hidden = true; start(d.day, d.carry); }
    requestAnimationFrame(frameLoop);
  };
  step();
}
window.__llh = { get X() { return XT; }, get G() { return G; }, get DOCK() { return DOCK; }, O, start, cAt, context, ISLES, useItem, enterBuild, launchBoat, rollLoot, giveRelic: id => giveRelic(RELICS.find(r => r.id === id)), tAt };
window.Account ? Account.show(showTitle) : showTitle(null);
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
}
