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
  if (llOn()) return out;
  if (bl) out.push(bl);
  if (G.dark <= 0) return out;
  const add = (x, y, r, a) => { if (vis(x, y, r)) out.push([x, y, r, a * k, fl]); };
  add(FIRE.x, FIRE.y - 1, 78 + fl * 2, .55);
  add(O.x + 55, O.y + 163, 38, .38); add(O.x + 72, O.y + 163, 38, .38);
  for (const b of G.builds) if (b.layer === 0 && (b.kind === 'bonfire' || b.kind === 'torch')) add(b.x + (b.kind === 'bonfire' ? 8 : 4), b.y + (b.kind === 'bonfire' ? 8 : 3), b.kind === 'torch' ? 44 : 70, b.kind === 'torch' ? .38 : .5);
  if (G.x && (G.x.final || G.x.won)) add(PYRE.x, PYRE.y - 2, 90, .55);
  if (G.tools.lantern) add(p.x, p.y - 1, 64 * (G.relics.owl ? 1.4 : 1) * armLight(), .42);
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
