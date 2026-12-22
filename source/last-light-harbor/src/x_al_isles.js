// ================= outer islands in the new art: tinted ground, lava, trees per biome; ambience; combat punch =================
const ISLEPAL = { // [grass low, high], [sand low, high], [wet low, high]
  frost: [null, ['#b4c6d9', '#eef4fa'], ['#9db3c9', '#c9d8e6']],
  iron: [['#544d5a', '#7a727c'], ['#574e48', '#8f847a'], ['#443d3a', '#655c55']],
  jungle: [['#3c7836', '#6aa643'], null, null],
  palm: [['#abcc57', '#cde276'], null, null],
  reef: [['#b3b16a', '#d2d291'], null, null],
  dense: [['#7fae45', '#a3cc58'], null, null], // thick woods on the home island
  light: [['#6f7f79', '#9aa992'], ['#aaa28a', '#ddd6bd'], null],
};
const ISLEAUT = { jungle: ['#6f5226', '#b89a48'], palm: ['#ad8f3a', '#dfce6c'], reef: ['#9a8648', '#d8c48a'] };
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
