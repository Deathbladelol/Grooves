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
