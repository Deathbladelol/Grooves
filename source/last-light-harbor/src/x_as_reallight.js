// ================= real light: lamps light things from their side, and things block light (handoff v16) =================
// While the world is drawn, two small pictures are filled at 2 pixels per world unit: which way every pixel faces and how high it is
// (LL.n), and what stands on the ground and how tall it is (LL.o). WebGL then works out each lamp on its own, with shadows, and lays
// the light over the finished picture. Home sprites use surface maps rendered from their Blender models (world_lightmaps.png), the
// rest get a rounded guess. Look only: who sees whom, zombies and lamps work as before.
// Settings > Real light turns it off (SET.reallight). Without WebGL, on Medium or Low quality, or with shadows off: the old darkness().
// A lamp is [x, y, reach, old colour, height above the ground, new colour]; the last two may be left out.
var LL = { gl: null, cv: null, n: null, o: null, on: false, pass: false, w: 0, h: 0, lut: new WeakMap(), named: null, art: null, atlas: null, budget: 0, lights: 0, fill: .5, own: 1, ownT: 0 };
var LLAT = {"ship":[0,0],"dock":[135,0],"hut3":[173,0],"hut":[255,0],"hut2":[337,0],"watchtower":[419,0],"bigtree_spring":[461,0],"bigtree":[534,0],"bigtree_autumn":[607,0],"bigtree_winter":[680,0],"workshop":[753,0],"palm2":[815,0],"palm":[869,0],"palm3":[919,0],"arcade":[0,100],"tree3_winter":[248,100],"tree3":[288,100],"tree3_spring":[328,100],"tree3_autumn":[368,100],"tree_winter":[408,100],"tree2_winter":[454,100],"casino":[495,100],"tree":[727,100],"tree2":[773,100],"tree_spring":[814,100],"tree2_spring":[860,100],"tree_autumn":[901,100],"tree2_autumn":[947,100],"henhouse":[988,100],"tent":[0,158],"pyre":[46,158],"sail":[84,158],"gate1i":[105,158],"gate1o":[399,158],"gate2i":[693,158],"gate2o":[0,196],"vpost2":[294,196],"penback":[306,196],"flood":[358,196],"floodOn":[374,196],"torch":[390,196],"board":[414,196],"gate0":[444,196],"bigflame":[487,196],"crate":[559,196],"cannon":[583,196],"f1":[618,196],"barrel":[636,196],"ladder":[654,196],"turret":[682,196],"crate2":[714,196],"crate3":[740,196],"f2":[774,196],"barrelw":[792,196],"barrel2":[864,196],"barrel3":[882,196],"bonfire":[907,196],"wchest":[943,196],"berry":[969,196],"stash":[0,228],"stash2":[28,228],"raft":[56,228],"bush":[94,228],"swall2":[125,228],"goldchest":[143,228],"vpost1":[172,228],"g1":[184,228],"bush_frost":[212,228],"berry_frost":[242,228],"barrelf":[272,228],"fibergrass":[392,228],"g2":[411,228],"swall1":[439,228],"wreck":[459,228],"bush_iron":[509,228],"bush_light":[539,228],"bush_jungle":[569,228],"bush_palm":[599,228],"bush_reef":[629,228],"berry_iron":[659,228],"berry_light":[689,228],"berry_jungle":[719,228],"berry_palm":[749,228],"berry_reef":[779,228],"cell3":[809,228],"bigrock":[835,228],"g0":[858,228],"flame":[886,228],"fibergrass_frost":[926,228],"fibergrass_iron":[952,228],"fibergrass_jungle":[978,228],"fibergrass_palm":[0,250],"fibergrass_reef":[26,250],"f0":[52,250],"cell2":[74,250],"swall0":[100,250],"fire":[119,250],"cell1":[143,250],"penfront":[169,250],"fibergrass_light":[221,250],"vpost0":[247,250],"cell0":[259,250],"hole":[285,250],"spikes":[313,250],"hull":[335,250],"stump":[371,250],"rock":[383,250],"wire":[399,250],"plank":[421,250],"pebble":[445,250]};
var LLCOL = { fire: [1, .46, .19, 3.1], warm: [1, .63, .33, 2.0], white: [.80, .90, 1.1, 1.8], arc: [.72, .38, 1, 1.2], cas: [.36, .95, .62, .8], red: [1, .26, .22, 2.3], ghost: [.45, .78, 1, 1.4], acid: [.68, 1, .28, 1.4], algae: [.30, 1, .80, 1.5], sky: [.80, .92, 1.05, 1.5], dim: [.78, .74, .72, 1.0] };
// a slow machine drops to Medium quality and the old light by itself. After the second time it stays with the old light, so the look does not flip back and forth
function llOn() {
  if (!LL.gl || SET.reallight === false || !SET.shadows || !WART || G && G.home) return false; const own = SET.qual !== 'auto' && SET.qual != null;
  if (QUAL.tier >= 2) { if (LL.was && !own) LL.slow = (LL.slow || 0) + 1; LL.was = false; return false; }
  if (!own && LL.slow >= 2) return false; return LL.was = true;
}
const LLME = 15; // your own lantern: how far from it nothing blocks light, and how the drawing knows it is yours
const LLC35 = Math.cos(35 * Math.PI / 180), LLS35 = Math.sin(35 * Math.PI / 180);
const LLGROUND = `rgb(128,${Math.round((LLC35 * .5 + .5) * 253 + 1)},0)`;
const llCanvas = (w, h, read) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', read ? { willReadFrequently: true } : undefined); g.imageSmoothingEnabled = false; return g; };
// ---- what a sprite looks like to the light: { n: surface, m: the same mirrored, f: footprint, fy: where the footprint starts } ----
function llFoot(D, w, h, base, soft) { // walk up every column from the ground: that is what stands in the way of light
  const run = [], deep = Math.max(6, Math.min(26, (h - base) * 2)), low = Math.max(0, base - 3); let any = 0;
  for (let x = 0; x < w; x++) { let y = Math.min(h - 1, base + Math.floor((h - base) * .6)); while (y > low && !D[(y * w + x) * 4 + 3]) y--; let t = y; while (t >= 0 && D[(t * w + x) * 4 + 3]) t--; const H = y > low ? Math.max(0, base - t - 1) : 0; run.push(H); if (H > any) any = H; }
  if (any < 7 || soft) return null; const g = llCanvas(w, deep); for (let x = 0; x < w; x++) if (run[x] > 5) { g.fillStyle = `rgb(${Math.min(250, run[x])},0,0)`; g.fillRect(x, 0, 1, deep); } g.canvas.fy = base - deep + 3; return g.canvas;
}
function llGuess(D, w, h, rock) { // no model: round the shape off from its outline, and let light pixels stand out a little
  const N = w * h, d = new Float32Array(N), L = new Float32Array(N); let base = 0;
  for (let i = 0; i < N; i++) { d[i] = D[i * 4 + 3] > 100 ? 99 : 0; L[i] = (D[i * 4] * .3 + D[i * 4 + 1] * .55 + D[i * 4 + 2] * .15) / 255; if (d[i]) base = Math.floor(i / w); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], (x ? d[i - 1] : 0) + 1, (y ? d[i - w] : 0) + 1, (x && y ? d[i - w - 1] : 0) + 1.4, (y && x < w - 1 ? d[i - w + 1] : 0) + 1.4); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], (x < w - 1 ? d[i + 1] : 0) + 1, (y < h - 1 ? d[i + w] : 0) + 1, (x < w - 1 && y < h - 1 ? d[i + w + 1] : 0) + 1.4, (x && y < h - 1 ? d[i + w - 1] : 0) + 1.4); }
  const g = llCanvas(w, h), im = g.createImageData(w, h), O = im.data, R = 7, H = i => { const q = Math.min(1, d[i] / R); return Math.sqrt(q * (2 - q)) * R * .9 + L[i] * 1.3; };
  base = Math.max(0, base - 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!d[i]) continue;
    const sx = (x < w - 1 ? H(i + 1) : 0) - (x ? H(i - 1) : 0), sy = (y < h - 1 ? H(i + w) : 0) - (y ? H(i - w) : 0); let a = -sx * .5, b = sy * .5, c = 1, z = base - y;
    if (rock) { const s = rock(x, y); if (s) { a = -sx * .15; b = s[0] + sy * .15; c = s[1]; z = s[2]; } }
    const l = Math.hypot(a, b, c); O[i * 4] = 1 + Math.round((a / l * .5 + .5) * 253); O[i * 4 + 1] = 1 + Math.round((b / l * .5 + .5) * 253); O[i * 4 + 2] = Math.max(0, Math.min(250, z)); O[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return [g.canvas, base];
}
function llMirror(c) { const w = c.width, h = c.height, s = llCanvas(w, h, 1), im = (s.drawImage(c, 0, 0), s.getImageData(0, 0, w, h)), o = s.createImageData(w, h), A = im.data, B = o.data; // turned round: right becomes left
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = (y * w + w - 1 - x) * 4; B[j] = A[i] ? 255 - A[i] : 0; B[j + 1] = A[i + 1]; B[j + 2] = A[i + 2]; B[j + 3] = A[i + 3]; } s.putImageData(o, 0, 0); return s.canvas; }
const LLSOFT = /bush|berry|fiber|gp_|lily|crop|cell|flag|flame|^fire|shrooms/;
function llNames() { // which picture is which sprite; the art loads (and is recoloured) after the start
  if (LL.art === WART) return; LL.art = WART; LL.named = new WeakMap(); LL.lut = new WeakMap(); for (const k in WART) WART[k].f.forEach((c, i) => LL.named.set(c, [k, i, 0]));
}
function llRec(img, sx, sy, w, h, whole) {
  let m = LL.lut.get(img); if (!m) LL.lut.set(img, m = {}); const key = whole ? 'a' : sx + ',' + sy + ',' + w; if (key in m) return m[key];
  if (LL.budget <= 0) return null; LL.budget--; let r = null;
  try {
    if (!LL.tmp || LL.tmp.canvas.width < w || LL.tmp.canvas.height < h) LL.tmp = llCanvas(Math.max(w, 128), Math.max(h, 128), 1); const t = LL.tmp; t.clearRect(0, 0, w, h); t.drawImage(img, sx, sy, w, h, 0, 0, w, h); const D = t.getImageData(0, 0, w, h).data;
    let nm = whole && LL.named.get(img); if (!nm && whole && img._llf) nm = [...LL.named.get(img._llf) || [], 1]; const k = nm && nm[0], sp = k && WSPEC[k], q = k && (LLAT[k] || LLAT[k.replace(/^(snow|ash|ghost|j|banana|wind)(?=tree)/, '').replace(/_(winter|autumn|spring)$/, '')] || LLAT[k.replace(/^metal/, 'swall')]);
    let n, base = h - 2;
    if (q && LL.atlas) { let c = llCanvas(w, h); c.drawImage(LL.atlas, q[0] + nm[1] * sp[1], q[1], w, h, 0, 0, w, h); n = c.canvas; base = Math.min(h - 2, sp[5]); if (nm[2]) n = llMirror(n); c = n.getContext('2d'); c.globalCompositeOperation = 'destination-in'; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(img, 0, 0); }
    else if (w === 264 && h === 42) [n, base] = llGuess(D, w, h, (x, y) => y < 30 ? [LLC35, LLS35, 14] : [0, 1, Math.max(0, 41 - y)]); // a row of cave rock: flat top, wall in front
    else [n, base] = llGuess(D, w, h);
    r = { n, m: null, w, h, f: w === 264 && h === 42 ? null : llFoot(D, w, h, base, k && LLSOFT.test(k)) };
  } catch (e) { r = null; }
  return m[key] = r;
}
// called for every sprite of the sorted world pass, right after it is drawn
function llAdd(img, a) {
  const n = a.length; if (!LL.pass || n !== 3 && n !== 9 || ctx.globalAlpha < .6 || ctx.globalCompositeOperation !== 'source-over') return; const whole = n === 3, sw = whole ? img.width : a[3], sh = whole ? img.height : a[4]; if (sh < 6 || sw > 300 || sh > 260 || !sw) return;
  const r = llRec(img, whole ? 0 : a[1], whole ? 0 : a[2], sw, sh, whole); if (!r) return;
  const M = ctx.getTransform(), K = 2 / RS, dx = whole ? a[1] : a[5], dy = whole ? a[2] : a[6], kx = whole ? 1 : a[7] / sw, ky = whole ? 1 : a[8] / sh, g = LL.n; let pic = r.n; if (M.a < 0) pic = r.m || (r.m = llMirrorFlat(llMirror(r.n)));
  const A = M.a * K * kx, D = M.d * K * ky, C = M.c * K * ky, B = M.b * K * kx, E = (M.a * dx + M.c * dy + M.e) * K, F = (M.b * dx + M.d * dy + M.f) * K;
  g.setTransform(A, B, C, D, C ? E : Math.round(E), Math.round(F)); g.drawImage(pic, 0, 0);
  if (r.f && Math.abs(B) < .01) { const o = LL.o; o.setTransform(A, 0, 0, 1, Math.round(E + C * r.f.fy), Math.round(F + D * (r.f.fy + r.f.height / 2) - r.f.height / 2)); o.drawImage(r.f, 0, 0); }
}
function llMirrorFlat(c) { const g = llCanvas(c.width, c.height); g.setTransform(-1, 0, 0, 1, c.width, 0); g.drawImage(c, 0, 0); return g.canvas; }
// start of the sorted pass: is there anything to light in this frame?
function llBegin() {
  LL.on = LL.pass = false; if (!llOn()) return false; const cave = G.p.layer === 1, sun = !cave && QUAL.tier === 0 ? sunState() : null; LL.sun = sun && sun.low > .25 && sun.clear > .2 ? sun : null;
  if (!cave && G.dark <= 0 && !LL.sun) return false; llNames(); LL.budget = 10; const w = VW * 2, h = VH * 2;
  if (!LL.n || LL.w !== w || LL.h !== h) { LL.w = w; LL.h = h; LL.n = llCanvas(w, h); LL.o = llCanvas(w, h); LL.o.globalCompositeOperation = 'lighten'; }
  LL.n.setTransform(1, 0, 0, 1, 0, 0); LL.n.fillStyle = LLGROUND; LL.n.fillRect(0, 0, w, h);
  const o = LL.o; o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over'; o.fillStyle = '#000'; o.fillRect(0, 0, w, h); o.globalCompositeOperation = 'lighten';
  if (cave) { o.fillStyle = 'rgb(250,0,0)'; const a = Math.floor(camX / CT) - 1, b = Math.ceil((camX + VW) / CT) + 1, c = Math.floor(camY / CT) - 1, d = Math.ceil((camY + VH) / CT) + 1; // solid rock lets nothing through
    for (let ty = c; ty <= d; ty++) for (let tx = a, s = null; tx <= b + 1; tx++) { const q = tx <= b && cAt(tx, ty); if (q && s == null) s = tx; else if (!q && s != null) { o.fillRect((s * CT - camX) * 2, (ty * CT - camY) * 2, (tx - s) * CT * 2, CT * 2); s = null; } } }
  return LL.on = LL.pass = true;
}
// after the world is drawn: true when the light was laid over the picture, false when the old darkness should do it
function llNight(k, lights, ox, oy) {
  LL.pass = false; if (!LL.on || !LL.gl) return false; LL.on = false;
  const cave = G.p.layer === 1, x = G.x, ev = !cave && x.night, fl = cave ? 0 : wxFlashI(), oc = cave ? 0 : wxNow().oc, out = [];
  // moonlight: blue and clear; red on a blood moon, grey in fog; the cave has none
  const S = cave ? { a: holdGlow() || [.12, .14, .205], m: [.03, .035, .05] } : ev === 'blood' ? { a: [.27, .085, .13], m: [.34, .08, .10] } : ev === 'final' ? { a: [.22, .12, .24], m: [.34, .16, .26] } : ev === 'fog' ? { a: [.17, .205, .27], m: [.07, .085, .11] } : { a: [.155, .215, .40], m: [.13, .20, .38] };
  const d = 1 - .3 * oc, amb = S.a.map(v => v * d + fl * .5), moon = S.m.map(v => v * (1 - .7 * oc) + fl * .9);
  const all = cave || typeof POSTS === 'undefined' ? lights : lights.concat(POSTS.filter(o => vis(o.x, o.y, 160) && !postDone(o)).map(o => [o.x - 12, o.y + 8, 34 + Math.sin(time * 9) * 1.2, 'fire', 6])); // camp fires of the dead
  for (const L of all) { const R = L[2] * 2 * 2.4, z = (L[4] ?? 6), X = (L[0] + ox) * 2, Y = (L[1] + oy + z) * 2; if (R < 4 || X < -R || Y < -R || X > LL.w + R || Y > LL.h + R) continue; const me = Math.hypot(L[0] - G.p.x, L[1] + 6 - G.p.y) < 1.5;
    out.push([X, me ? Y + 9 : Y, z * 2, R, LLCOL[L[5] || L[3]] || LLCOL.dim, me ? LLME : z > 11 ? 12 : (L[5] || L[3]) === 'fire' ? 19 : 9]); }
  const max = QUAL.tier ? 10 : 22; if (out.length > max) { const px2 = (G.p.x + ox) * 2, py2 = (G.p.y + oy) * 2; out.sort((a, b) => Math.hypot(a[0] - px2, a[1] - py2) - a[3] - Math.hypot(b[0] - px2, b[1] - py2) + b[3]); out.length = max; }
  // your own lantern turns itself down in other light (LL.own, eased so it never jumps), comes last, and blends instead of adding up:
  // lamp + lantern - lamp * lantern / 2, which is never darker than the brighter of the two
  const mine = out.find(q => q[5] === LLME); if (mine) { let near = 0; for (const q of out) if (q !== mine) near += q[4][3] * Math.pow(Math.max(0, 1 - Math.hypot(q[0] - mine[0], (q[1] - mine[1]) * 1.22, q[2]) / q[3]), 2.3);
    const want = 1 - .7 * Math.min(1, near / 1.1), dt = Math.max(0, Math.min(.1, time - LL.ownT)); LL.ownT = time; LL.own += (want - LL.own) * (1 - Math.exp(-dt * 5)); const c = mine[4]; mine[4] = [c[0], c[1], c[2], c[3] * (LL.fill ? LL.own : 1)]; }
  out.sort((a, b) => (a[5] === LLME) - (b[5] === LLME));
  return llDraw(out, Math.max(0, Math.min(1, k)), amb, moon);
}
// low sun: warm on the side that faces it, cool on the other. Called after atmosphere() by day
function llDay() { if (!LL.on || !LL.sun) { LL.pass = false; return; } if (G.dark > 0) return; LL.pass = LL.on = false; llDraw([], 0, [1, 1, 1], [0, 0, 0]); }
function llDraw(lamps, k, amb, moon) {
  const gl = LL.gl, u = LL.u, s = ctx.canvas, W = s.width, H = s.height, w = LL.w, h = LL.h; if (gl.isContextLost()) { LL.gl = null; return false; } LL.lights = lamps.length;
  if (LL.cv.width !== W || LL.cv.height !== H) { LL.cv.width = W; LL.cv.height = H; }
  if (LL.fw !== w || LL.fh !== h) { LL.fw = w; LL.fh = h; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, LL.t[3]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
  // every copy to the graphics card costs the same whatever its size, so all three pictures travel on one sheet: the frame on top, below it LL.n and LL.o
  const SW = Math.max(W, w * 2), SH = H + h; let S = LL.s; if (!S || S.canvas.width !== SW || S.canvas.height !== SH) S = LL.s = llCanvas(SW, SH); S.globalCompositeOperation = 'copy'; S.drawImage(s, 0, 0); S.globalCompositeOperation = 'source-over'; S.drawImage(LL.n.canvas, 0, H); if (lamps.length) S.drawImage(LL.o.canvas, w, H);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, LL.t[0]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, S.canvas);
  if (lamps.length) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, LL.fb); gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(LL.pl); gl.uniform4f(LL.pl.sh, SW, SH, H, W); gl.uniform2f(LL.pl.pt, w, h); gl.uniform2f(u.size, w, h); gl.uniform1f(u.cave, G.p.layer); gl.uniform1f(u.steps, QUAL.tier ? 38 : 48); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST);
    for (const [X, Y, z, R, c, skip] of lamps) { const x0 = Math.max(0, Math.floor(X - R)), x1 = Math.min(w, Math.ceil(X + R)), y0 = Math.max(0, Math.floor(Y - R - z)), y1 = Math.min(h, Math.ceil(Y + R)); if (x1 <= x0 || y1 <= y0) continue; // only the part this lamp can reach
      gl.scissor(x0, y0, x1 - x0, y1 - y0); gl.uniform4f(u.lamp, X, Y, z, R); gl.uniform3f(u.col, c[0] * c[3], c[1] * c[3], c[2] * c[3]); gl.uniform1f(u.skip, skip); const mine = skip === LLME; gl.uniform1f(u.fill, mine ? 0 : LL.fill); if (mine) gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(LL.pc); gl.uniform4f(LL.pc.sh, SW, SH, H, W); gl.uniform2f(LL.pc.pt, w, h); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, LL.t[3]);
  gl.uniform2f(u.csize, w, h); gl.uniform2f(u.res, W, H); gl.uniform1f(u.dark, k); gl.uniform1f(u.cool, G.p.layer === 1 ? .25 : G.x.night === 'fog' ? .85 : .45); gl.uniform1f(u.any, lamps.length ? 1 : 0); gl.uniform3fv(u.amb, amb); gl.uniform3fv(u.moon, moon);
  const q = LL.sun; if (q) { const sp = 1 / Math.hypot(q.dx, q.dy, .45); gl.uniform4f(u.sun, -q.dx * sp, -q.dy * sp, .45 * sp, Math.min(1, (q.low - .25) / .45) * q.clear * .9); } else gl.uniform4f(u.sun, 0, 0, 1, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'copy'; ctx.imageSmoothingEnabled = false; ctx.drawImage(LL.cv, 0, 0); ctx.restore(); return true;
}
{
  const cv2 = document.createElement('canvas'), gl = cv2.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (gl) try {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const prog = f => { const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, f)); gl.bindAttribLocation(P, 0, 'a'); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P)); return P; };
    // x right, y down the screen (south), z up; everything in art pixels. n.xy = right / up on the screen, n.b = height
    const COMMON = `precision highp float; uniform sampler2D tc,tl; uniform vec4 sheet; uniform vec2 part; // sheet: its width and height, where the lower pictures start, frame width
vec4 frame(vec2 u){ return texture2D(tc,vec2(u.x*sheet.w,u.y*sheet.z)/sheet.xy); }
vec4 lower(vec2 u,float k){ return texture2D(tc,(clamp(u*part,vec2(.5),part-.5)+vec2(k*part.x,sheet.z))/sheet.xy); }
vec3 face(vec4 t){ vec2 v=(t.rg*255.-1.)/253.*2.-1.; float f=sqrt(max(0.,1.-dot(v,v))); return vec3(v.x,-(v.y*${LLS35.toFixed(4)}-f*${LLC35.toFixed(4)}),v.y*${LLC35.toFixed(4)}+f*${LLS35.toFixed(4)}); }
float lum(vec3 c){ return dot(c,vec3(.35,.5,.15)); }
`;
    LL.pl = prog(COMMON + `uniform vec2 size; uniform vec4 lamp; uniform vec3 col; uniform float skip,steps,cave,fill;
void main(){
  vec2 p=gl_FragCoord.xy, uv=p/size; vec4 t=lower(uv,0.); float h=t.b*255.; bool ground=h<.5&&abs(t.r-.5)<.01; vec3 n=face(t);
  vec2 g=vec2(p.x,p.y+h); vec3 d=vec3(lamp.xy-g,lamp.z-h*1.15); float len=length(vec3(d.x,d.y*1.22,d.z));
  float fall=clamp(1.-len/lamp.w,0.,1.); if(fall<=0.) discard; fall=pow(fall,2.3);
  // the ground gets its own small bumps from the colours painted on it
  if(ground){ vec2 e=1./size; n=normalize(n+vec3(lum(frame(uv-vec2(e.x,0.)).rgb)-lum(frame(uv+vec2(e.x,0.)).rgb),lum(frame(uv-vec2(0.,e.y)).rgb)-lum(frame(uv+vec2(0.,e.y)).rgb),0.)*1.6); }
  float a=max(0.,dot(n,d/max(length(d),.001))); a=ground?.42+.62*pow(a,.5):.33+1.0*a;
  // walk from the lamp to this pixel: something tall enough on the way keeps the light out
  vec2 way=g-lamp.xy; float L=length(way), stop=ground?L-1.:L-7., vis=1.;
  if(stop>skip){ float n2=min(steps,ceil((stop-skip)/2.5)); for(float i=0.;i<48.;i++){ if(i>=n2) break; float s=skip+(stop-skip)*(i+.5)/n2; float top=lower((lamp.xy+way*(s/L))/size,1.).r*255.; float ray=mix(lamp.z,h,s/L); vis=min(vis,1.-smoothstep(-1.,3.,top-ray)); if(vis<.02) break; } }
  if(cave>.5&&lower(g/size,1.).r>.95) vis*=.3; // the top of solid rock only catches a little
  float e=fall*a*(.07+.93*vis); { vec2 k=mod(floor(p),2.); e=floor(e*34.+(k.x*2.+k.y*3.-4.*k.x*k.y)*.25+.12)/34.; }
  gl_FragColor=vec4(col*e*.4,e*max(col.r,max(col.g,col.b))*fill);
}`);
    LL.pc = prog(COMMON + `uniform vec2 csize,res; uniform float dark,any; uniform vec3 amb,moon; uniform vec4 sun; uniform float cool;
void main(){
  vec2 uv=gl_FragCoord.xy/res; uv.y=1.-uv.y; vec3 c=frame(uv).rgb; vec2 q=(floor(uv*csize)+.5)/csize; vec4 t=lower(q,0.); bool glow=t.r<.002, ground=t.b<.002&&abs(t.r-.5)<.01; vec3 n=face(t);
  vec3 day=c; if(sun.w>0.&&!glow&&!ground){ float s=dot(n,sun.xyz); day=c*mix(vec3(1.),s>0.?mix(vec3(.86,.87,.96),vec3(1.30,1.10,.84),smoothstep(0.,.75,s)):vec3(.80,.82,.97),sun.w); }
  if(dark<=0.){ gl_FragColor=vec4(day,1.); return; }
  vec3 lamps=any>.5?texture2D(tl,q).rgb*2.5:vec3(0.), l=amb+moon*max(0.,dot(n,vec3(-.42,-.30,.85)))+lamps, o;
  if(glow) o=t.g<.5?c*1.12:mix(c,vec3(1.,.74,.34)*(.55+.75*lum(c)),.9);
  else { float w=clamp((l.r-l.b)*.42,0.,.62); float g=lum(c); vec3 sky=l-lamps; sky=mix(sky,vec3(lum(sky))*vec3(.84,.97,1.3),smoothstep(.55,.95,g)*.75)*(1.-.12*g); vec3 b=mix(c,vec3(dot(c,vec3(.42,.43,.15)))*vec3(1.20,.95,.74),w); o=b*lamps+mix(c,vec3(g)*vec3(.86,.96,1.12),cool)*sky; o=o/(1.+max(vec3(0.),o-.72)*.85); }
  gl_FragColor=vec4(mix(day,o,dark),1.);
}`);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    LL.t = [0, 1, 2, 3].map(i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); LL.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, LL.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, LL.t[3], 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no light buffer');
    const U = (P, k) => gl.getUniformLocation(P, k); LL.u = { size: U(LL.pl, 'size'), lamp: U(LL.pl, 'lamp'), col: U(LL.pl, 'col'), skip: U(LL.pl, 'skip'), steps: U(LL.pl, 'steps'), cave: U(LL.pl, 'cave'), fill: U(LL.pl, 'fill'), csize: U(LL.pc, 'csize'), res: U(LL.pc, 'res'), dark: U(LL.pc, 'dark'), any: U(LL.pc, 'any'), amb: U(LL.pc, 'amb'), moon: U(LL.pc, 'moon'), sun: U(LL.pc, 'sun'), cool: U(LL.pc, 'cool') };
    for (const P of [LL.pl, LL.pc]) { gl.useProgram(P); gl.uniform1i(U(P, 'tc'), 0); gl.uniform1i(U(P, 'tl'), 3); P.sh = U(P, 'sheet'); P.pt = U(P, 'part'); } LL.gl = gl; LL.cv = cv2;
    cv2.addEventListener('webglcontextlost', () => { LL.gl = null; }); // back to the old darkness
  } catch (e) { console.warn('real light: old lighting used,', e.message); }
  const im = new Image(); im.onload = () => { LL.atlas = im; LL.lut = new WeakMap(); }; im.src = artURL('sprites/world_lightmaps.png');
}
setTimeout(() => { // Settings: on or off
  const f = $('s_shake'); if (!f) return; f.closest('label').before(el('label', { class: 'chk', html: '<input type="checkbox" id="s_llt"> Real light and shadows' }));
  const b = $('s_llt'); b.checked = SET.reallight !== false; b.onchange = e => { SET.reallight = e.target.checked; LL.slow = 0; saveSet(); };
}, 0);
XT.light = { LL, on: llOn, set: v => { SET.reallight = v; } };
