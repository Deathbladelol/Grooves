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
