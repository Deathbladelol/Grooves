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
  const ll = llBegin(); RIMS = OFF('rim') ? null : rimState(); const rim = RIMS && NOSH; if (!rim && !ll) { for (const f of L) f[1](); return; }
  ctx.drawImage = function (img, x, y) { PDI.apply(ctx, arguments); if (ll) llAdd(img, arguments); if (rim && arguments.length === 3) rimDraw(img, x, y); };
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
  const now = performance.now(); let d = now - QUAL.last; QUAL.last = now; if (!running || paused || d <= 0) { QUAL.lag = 0; return; }
  // one very late frame is a hiccup (another tab, a save); several in a row mean the machine cannot keep up
  if (d > 120) { QUAL.lag = d < 1500 ? (QUAL.lag || 0) + 1 : 0; if (QUAL.lag < 4) return; d = 120; } else QUAL.lag = 0;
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
