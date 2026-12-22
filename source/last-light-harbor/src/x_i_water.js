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
  if (!p.boat && p.moving > 0 && (stepT -= dt) <= 0) { stepT = .3; stepSnd(p.layer === 1 ? (wkHold(p.x, p.y) ? 'wood' : 'stone') : dockAt(p.x, p.y) ? 'wood' : t <= 2 ? 'water' : wxNow().snow && t >= 4 ? 'snow' : t >= 3 && t <= 4 ? 'sand' : kindAt(p.x, p.y) === 'iron' ? 'stone' : seasonK() === 'autumn' && t === 5 ? 'leaf' : 'grass'); }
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
