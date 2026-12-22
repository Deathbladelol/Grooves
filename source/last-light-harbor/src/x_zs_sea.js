// ================= the open sea: five kinds of monsters in the water, and eight shipwrecks you can climb onto and into =================
Object.assign(ZT, { finback: { hp: 5, spd: 64, dmg: 1, coin: 5 }, stinger: { hp: 2, spd: 9, dmg: 1, coin: 2 }, shellback: { hp: 9, spd: 20, dmg: 1, coin: 7 }, reacher: { hp: 8, spd: 46, dmg: 1, coin: 8 }, falselight: { hp: 80, spd: 38, dmg: 2, coin: 120 } });
Object.assign(ZNAME, { finback: 'finbacks', stinger: 'bell jellies', shellback: 'shellbacks', reacher: 'reachers' }); BOSSN.falselight = 'The False Light';
Object.assign(CAST, { finback: 1, stinger: 1, shellback: 1, reacher: 1, falselight: 1 });
Object.assign(FXD, { finback: 'water', stinger: 'water', shellback: 'water', reacher: 'water', falselight: 'water' });
if (typeof MOBLV !== 'undefined') Object.assign(MOBLV, { finback: 3, stinger: 1, shellback: 4, reacher: 4, falselight: 9 });
const SEAM = { finback: 1, stinger: 1, shellback: 1, reacher: 1, falselight: 1 };
var WKS = [], SMLAIR = null, SMROCK = [], SMT = 9, SMG = null, SMPUSH = null, SMSTING = 0, SMPARTS = new Map();
const smTier = (x, y) => Math.max(0, Math.min(6, (Math.hypot(x - FIRE.x, y - FIRE.y) - 900) / 420)); // the sea gets worse the further out you go
const smWet = (x, y) => x > 12 && y > 12 && x < WW - 12 && y < WH - 12 && tAt(x, y) <= 1 && !wkZone(x, y) && !dockAt(x, y);
// ---- where things are: worked out from the map, so every save has the same sea ----
const WKNAME = ['Patient Margaret', 'Second Helping', 'Grey Widow', 'Tin Duchess', 'Long Goodbye', 'Merry Debt', 'Cold Supper', 'Last Word'], WKLV = [2, 2, 3, 4, 5, 6, 7, 8];
function wkGen() {
  WKS = []; SMROCK = []; const land = (x, y, r) => { for (let q = 24; q <= r; q += 24) for (let a = 0; a < 32; a++) if (tAt(x + Math.cos(a * .1964) * q, y + Math.sin(a * .1964) * q) > 0) return true; return false; };
  SMLAIR = [[300, 300], [WW - 300, 300], [300, WH - 300], [WW - 300, WH - 300]].filter(q => !land(q[0], q[1], 200)).map(q => [q, Math.min(...ISLES.map(s => Math.hypot(s.x - q[0], s.y - q[1])))]).sort((a, b) => b[1] - a[1])[0]?.[0] || [300, 300];
  const at_ = [];
  for (let k = 0; k < 4000 && at_.length < 8; k++) { const x = Math.round(220 + hash(k, 611) * (WW - 440)), y = Math.round(220 + hash(k, 733) * (WH - 440)), d = Math.hypot(x - FIRE.x, y - FIRE.y), want = [1000, 1150, 1300, 1700, 2050, 2350, 2650, 2950][at_.length];
    if (Math.abs(d - want) > 170 || Math.hypot(x - SMLAIR[0], y - SMLAIR[1]) < 620 || at_.some(q => Math.hypot(q[0] - x, q[1] - y) < 900 - k * .1) || land(x, y, 168)) continue; at_.push([x, y]); }
  at_.forEach(([x, y], i) => { const lv = WKLV[i], k = Math.min(HDW.length - 1, i < 3 ? 0 : i < 5 ? 1 : 2), l = k % HDL.length, D = HDW[k], H = HDL[l]; let P = null; // the hold lies in the cave layer, under open sea, away from every cave
    for (let q = 0; q < 6000 && !P; q++) { const a = hash(q, 41 + i) * 6.283, r = q * .05, tx = Math.round(x / CS / CT + Math.cos(a) * r - H.w / 2), ty = Math.round(y / CS / CT + Math.sin(a) * r - H.h / 2); if (tx < 3 || ty < 3 || tx + H.w > CW - 3 || ty + H.h > CH - 3) continue;
      if (WKS.some(w => Math.abs(w.tx - tx) < 36 && Math.abs(w.ty - ty) < 22) || TEMP && Math.abs(TEMP.tx - tx - H.w / 2) < 36 && Math.abs(TEMP.ty - ty - H.h / 2) < 26 || DENS.some(d => Math.abs(d.x / CT - tx - H.w / 2) < 32 && Math.abs(d.y / CT - ty - H.h / 2) < 22)) continue;
      let dry = false; for (let v = -2; v <= H.h + 2 && !dry; v += 2) for (let u = -2; u <= H.w + 2; u += 2) if (tAt((tx + u) * CT * CS, (ty + v) * CT * CS) > 1) { dry = true; break; } if (!dry) P = [tx, ty]; }
    if (!P) return; WKS.push({ i, x, y, lv, k: D.k, D, l, H, tx: P[0], ty: P[1], n: WKNAME[i] }); });
  wkCarve();
  ISLES.forEach((s, i) => { if (!i) return; for (let k = 0; k < 5; k++) { const a = (k + hash(i, k + 7) * .8) * 1.2566; let x = s.x + Math.cos(a) * 1150, y = s.y + Math.sin(a) * 1150; for (let q = 0; q < 220; q++) { x -= Math.cos(a) * 5; y -= Math.sin(a) * 5; if (tAt(x, y) === 1) break; } if (tAt(x, y) !== 1) continue; x += Math.cos(a) * 10; y += Math.sin(a) * 10; if (tAt(x, y) <= 1 && WKS.every(w => Math.hypot(w.x - x, w.y - y) > 150)) SMROCK.push({ x, y, i: SMROCK.length }); } });
}
function wkCarve() { for (const w of WKS) hdCarve(w.l, w.tx, w.ty); }
// ---- reading the wrecks ----
function wkAt(x, y, m = 0) { for (const w of WKS) if (Math.abs(x - w.x) < 2 - w.D.x0 + m && Math.abs(y - w.y) < 2 - w.D.y0 + m) return w; return null; }
function wkZone(x, y) { const w = wkAt(x, y); return !w ? 0 : hdDeck(w.k, x - w.x, y - w.y) ? 2 : hdHull(w.k, x - w.x, y - w.y) ? 1 : 0; } // 0 water, 1 hull and rail, 2 deck
const wkDeck = (x, y) => WKS.length > 0 && wkZone(x, y) === 2;
const wkStop = (x, y, who) => { const a = wkZone(x, y), b = wkZone(who.x, who.y); return b === 1 ? false : a === 1 || (a === 2) !== (b === 2); }; // you go over the side at the ladder, not through it
function wkHold(x, y) { for (const w of WKS) if (x >= w.tx * CT && y >= w.ty * CT && x < (w.tx + w.H.w) * CT && y < (w.ty + w.H.h) * CT) return w; return null; }
const wkIn = o => o.layer === 1 ? wkHold(o.x, o.y) : null, wkOn = o => !o.layer && !o.boat && wkDeck(o.x, o.y) ? wkAt(o.x, o.y) : null;
const wkPx = (w, t) => [(w.tx + t[0]) * CT + 4, (w.ty + t[1]) * CT + 6], wkPt = (w, t) => [(w.tx + t[0]) * CT, (w.ty + t[1]) * CT]; // a tile's middle; an exact spot
const wkSt = w => { const s = G.x.wks = G.x.wks || {}; return s[w.i] = s[w.i] || {}; };
const wkBit = (v, n) => ((v || 0) >> n) & 1;
const wkFull = w => { const s = wkSt(w); return !s.o; };
function wkTouch(w) { const s = wkSt(w); if (s.t == null) s.t = G.day; }
const wkAll = () => [G.p, ...coopHumans()];
// ---- climbing on, going down, getting back: there is always a way out ----
function wkBoard(w) {
  const p = G.p, s = wkSt(w), was = s.b; if (p.ride) getOff(true); if (p.boat) G.boat = { x: w.x + w.D.tie[0], y: w.y + w.D.tie[1], k: p.boat, face: 1 };
  p.boat = 0; p.fish = 0; p.inv = Math.max(p.inv, 1.2); p.x = w.x + w.D.up[0]; p.y = w.y + w.D.up[1]; p.fx = 0; p.fy = -1; s.s = s.b = 1; sfx(200, .12, 'triangle', .05, 100); setTimeout(() => sfx(140, .3, 'sawtooth', .02, -30), 180); wkBanner(w); if (!was) { gainXP(10); autosave(); }
}
function wkBanner(w) { const s = wkSt(w), age = s.t != null ? 10 - (G.day - s.t) : 0; banner(`The ${w.n}`, s.o ? `You have been through this one. The sea will bring something new in ${Math.max(1, age)} day${age > 1 ? 's' : ''}.` : w.lv < 4 ? 'An old wreck, still afloat. Something is walking on the deck.' : w.lv < 7 ? 'A big wreck, a long way out. The crew never left.' : 'Nobody comes this far out. The crew has been waiting for someone who does.'); }
function wkLeave(w) {
  const p = G.p, tx = w.x + w.D.tie[0], ty = w.y + w.D.tie[1]; if (iced()) { p.x = tx; p.y = ty; return; }
  let k = G.boat && Math.hypot(G.boat.x - tx, G.boat.y - ty) < 60 && invCount(G.boat.k) ? G.boat.k : invCount('sail') ? 'sail' : invCount('raft') ? 'raft' : null; if (!k) return;
  p.boat = k; p.x = tx; p.y = ty; p.fish = 0; G.boat = null; sfx(300, .15, 'triangle', .05, -100);
}
function wkDown(w) { const p = G.p, [x, y] = wkPx(w, w.H.exit); p.layer = 1; p.x = x; p.y = y; p.inv = Math.max(p.inv, 1.2); for (const m of G.members) if (m.follow) m.aboard = 1; reveal(); sfx(120, .5, 'sine', .05, -40); if (!wkSt(w).o) toast(wkSt(w).k ? 'The captain is dead. The chest is yours' : 'The captain down here has the key to the big chest'); tip('hold'); }
function wkUp(w) { const p = G.p, [x, y] = wkSpot(w, w.D.hatch[0], w.D.hatch[1] + 9); p.layer = 0; p.x = x; p.y = y; sfx(200, .2, 'triangle', .05, 200); }
function wkSpot(w, dx, dy) { for (let r = 0; r < 40; r += 2) for (let a = 0; a < 12; a++) { const x = dx + Math.cos(a * .5236 + 1.57) * r, y = dy + Math.sin(a * .5236 + 1.57) * r * .7; if (hdDeck(w.k, x, y) && hdDeck(w.k, x - 2, y) && hdDeck(w.k, x + 2, y)) return [w.x + x, w.y + y]; } return [w.x + w.D.up[0], w.y + w.D.up[1]]; }
function wkContext() {
  const p = G.p; if (!WKS.length) return null;
  if (p.boat) { const b = nearest(G.bags, p.x, p.y, 18, o => [o.x, o.y], o => o.layer === 0); if (b) return { t: 'Fish the bag out', fn: () => pickBag(b) }; const w = wkAt(p.x, p.y, 16); return w ? { t: `Tie up at the ${w.n}`, fn: () => wkBoard(w) } : null; }
  if (p.layer === 1) { const w = wkHold(p.x, p.y); if (!w) return null; const s = wkSt(w), near = (t, r, f = wkPt) => { const [x, y] = f(w, t); return Math.hypot(p.x - x, p.y - y) < r; };
    if (near(w.H.chest, 15)) return s.o ? { t: 'Empty', fn: attack } : { t: 'The captain\'s chest', fn: () => wkChest(w) };
    for (let k = 0; k < w.H.crates.length; k++) if (!wkBit(s.c, k) && near(w.H.crates[k], 13)) return { t: 'Break it open', fn: () => wkCrate(w, 'c', k, wkPt(w, w.H.crates[k])) };
    if (nearest(G.bags, p.x, p.y, 11, o => [o.x, o.y], o => o.layer === 1)) return null;
    if (near(w.H.exit, 14, wkPx)) return { t: 'Climb up to the deck', fn: () => wkUp(w) }; return { t: 'Attack', fn: attack }; }
  const w = wkAt(p.x, p.y, 14); if (!w) return null; const z = wkZone(p.x, p.y); if (z !== 2) return iced() ? { t: 'Climb aboard', fn: () => wkBoard(w) } : null;
  const s = wkSt(w), dx = p.x - w.x, dy = p.y - w.y, D = w.D;
  if (nearest(G.bags, p.x, p.y, 11, o => [o.x, o.y], o => o.layer === 0)) return null;
  const opt = [], put = (x, y, r, t, fn) => { const q = Math.hypot(dx - x, dy - y); if (q < r) opt.push([q, t, fn]); }; // whatever is closest
  D.dcrate.forEach((c, k) => { if (!wkBit(s.dc, k)) put(c[0], c[1], 13, 'Break it open', () => wkCrate(w, 'dc', k, [w.x + c[0], w.y + c[1]])); });
  put(D.hatch[0], D.hatch[1], 14, 'Climb down into the hold', () => wkDown(w));
  if (iced()) put(D.up[0], D.up[1], 15, 'Climb down onto the ice', () => wkLeave(w)); else if (invCount('sail') || invCount('raft')) put(D.up[0], D.up[1], 15, G.boat && Math.hypot(G.boat.x - w.x - D.tie[0], G.boat.y - w.y - D.tie[1]) < 60 ? 'Board boat' : 'Launch boat', () => wkLeave(w));
  else put(D.up[0], D.up[1], 15, 'Lash loose planks into a raft', () => { give('raft', 1); G.tools.raft = 1; sfx(200, .2, 'square', .04, -60); toast('A raft. Not a good one, but it floats'); });
  if (opt.length) { opt.sort((a, b) => a[0] - b[0]); return { t: opt[0][1], fn: opt[0][2] }; }
  if (G.tools.rod && wkZone(p.x + p.fx * 12, p.y + p.fy * 12) !== 2) return { t: p.fish > 0 ? 'Fishing…' : 'Fish', fn: () => { if (p.fish <= 0) { p.fish = 1.4 + rand() * 1.4; sfx(500, .08, 'triangle', .04); } } };
  return { t: 'Attack', fn: attack };
}
// ---- loot: ordinary things in the crates, one chest per wreck where the good things can be, and the chances are on the lid ----
function wkMark(w, k, n) { const s = wkSt(w); if (k === 'o') s.o = 1; else s[k] = (s[k] || 0) | 1 << n; wkTouch(w); if (coopGuest()) evPush('wk', w.i, k, n); }
function wkCrate(w, k, n, [x, y]) {
  wkMark(w, k, n); burst(x, y - 5, '#99602f', 14, 40); burst(x, y - 5, '#e8a865', 6, 25); sfx(150, .12, 'square', .06, -60); const r = rand();
  if (r < .1) return toast('Seawater. A whole crate of seawater'); if (r < .5) return toast(gain(pickOne([{ wood: 4, fiber: 2 }, { scrap: 2 }, { food: 3 }, { bandage: 1 }, { stone: 5 }, { coins: 5 + w.lv * 2 }, { fiber: 5 }])));
  const t = lootGive(lootRoll(Math.max(0, w.lv - 3), 1)); toast(t); sfx(700, .12, 'triangle', .04, 200);
}
const wkKey = w => wkSt(w).k || !coopGuest() && !wkFoes(w, 1).some(z => z.cap) && wkSt(w).hs;
const WKPULL = lv => 2 + (lv >= 5 ? 1 : 0);
function wkOdds(lv) { const o = lootOdds(lv), f = v => v >= 10 ? Math.round(v) : v >= 1 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100; return o.map((v, i) => v > 0 ? `${LOOTN[i]} ${f(v)}%` : null).filter(Boolean).join(' · '); }
function wkChest(w) {
  const n = WKPULL(w.lv), key = wkKey(w);
  say('The captain\'s chest', `The ${w.n}, danger ${w.lv} of 10`, `${n} things inside, and some coins. For each one the chances are: ${wkOdds(w.lv)}.${key ? '' : ' It is locked. The captain has the key, and is still using it as a paperweight.'}`, key ? [['Open it', () => wkOpen(w)], ['Leave it shut', null]] : [['Find the captain first', null]], 'chest');
  faceOld(); const im = WART && WART.hd_chest, c = $('portrait'), g = c.getContext('2d'); if (im) { g.imageSmoothingEnabled = false; const s = WSPEC.hd_chest; g.clearRect(0, 0, c.width, c.height); g.drawImage(im.f[0], 0, 0, s[1], s[2], 0, 2, 14, 13); }
}
function wkOpen(w) {
  if (wkSt(w).o) return; wkMark(w, 'o', 0); const l = lootRoll(w.lv, WKPULL(w.lv)), best = Math.max(0, ...l.map(q => q.tier || 0)), c = gain({ coins: 8 + w.lv * 6 }), t = lootGive(l), [x, y] = wkPt(w, w.H.chest);
  G.x.wkOpened = (G.x.wkOpened || 0) + 1; gainXP(20 + w.lv * 6); fxAdd('gold', x, y); burst(x, y - 6, LOOTC[best], 20 + best * 10, 50); if (best >= 2) { jingle(); G.shake = .2; } else sfx(520, .2, 'triangle', .05, 200); banner(best >= 3 ? 'The captain kept the best for last' : best === 2 ? 'Something good at the bottom' : 'The captain\'s chest', `${t}, ${c}`); autosave();
}
// ---- who is still aboard ----
function wkPlan(w, hold) { const lv = w.lv, h = n => hash(w.i * 31 + n, hold ? 5 : 9), P = lv < 3 ? ['drowned', 'crab', 'drowned'] : lv < 5 ? ['drowned', 'sailor', 'crab'] : lv < 7 ? ['sailor', 'sailor', 'ghost'] : ['sailor', 'ghost', 'sailor', 'crab']; const n = hold ? 3 + Math.round(lv * .55) : Math.min(w.D.dspawn.length, 2 + (lv >> 1)); return Array.from({ length: n }, (_, k) => P[Math.floor(h(k) * P.length)]); }
const wkFoes = (w, L) => G.zs.filter(z => z.wk === w.i + 1 && z.layer === L && z.hp > 0);
function wkCrew(w, L) {
  const s = wkSt(w), key = L ? 'hk' : 'dk', plan = wkPlan(w, L), dead = s[key] || 0, at_ = L ? w.H.spawn.slice().sort((a, b) => Math.hypot(b[0] - w.H.exit[0], b[1] - w.H.exit[1]) - Math.hypot(a[0] - w.H.exit[0], a[1] - w.H.exit[1])).map(t => wkPx(w, t)) : w.D.dspawn.map(([x, y]) => [w.x + x, w.y + y]);
  const put = (type, [x, y], hp) => { const z = addZombie(type, x, y, false, L, false); z.wk = w.i + 1; z.home0 = [x, y]; z.ai = false; z.boss = false; z.kbm = undefined; z.hp = z.max = Math.round(hp || z.hp * (1 + w.lv * .12)); z.dmg = ZT[type].dmg + (w.lv >= 7 && type !== 'captain' ? 1 : 0); z.cdA = 2 + rand() * 2; return z; };
  plan.forEach((t, k) => { if (k >= dead) put(t, at_[k % at_.length]); });
  if (L && !s.k) { const c = wkPt(w, w.H.chest), z = put('captain', wkSpotIn(w, c), 9 + w.lv * 4 + G.day * .6); z.cap = 1; z.dmg = w.lv >= 6 ? 2 : 1; z.kbm = .4; z.coin = 8 + w.lv * 2; s.hs = 1; }
}
function wkSpotIn(w, [x, y]) { for (const [u, v] of [[0, 1], [0, 2], [-1, 1], [1, 1], [-2, 0], [2, 0], [-3, 0], [3, 0], [0, -1]]) if (!cSolidPx(x + u * CT, y + v * CT) && !cSolidPx(x + u * CT, y + v * CT - 3)) return [x + u * CT, y + v * CT]; return [x, y + 8]; }
function wkTick(dt) {
  const p = G.p; if (SMG !== G) { SMG = G; SMT = 12; SMPUSH = null; SMSTING = 0; for (const w of WKS) { w.on = w.in = 0; w.quiet = 0; } wkCarve(); const inn = (x, y) => [-9, 0, 9].some(u => [-9, 0, 9].some(v => wkHold(x + u, y + v))); G.cchests = G.cchests.filter(c => !inn(c.x + 4, c.y + 4)); G.zs = G.zs.filter(z => z.layer !== 1 || z.wk || !inn(z.x, z.y)); /* nothing from the caves lives in a hold */ if (G.boat && wkZone(G.boat.x, G.boat.y)) G.boat.y += 40; }
  if (p.boat && wkZone(p.x, p.y)) for (let r = 4; r < 120; r += 4) { let d = 0; for (let a = 0; a < 16; a++) { const x = p.x + Math.cos(a * .3927 + 1.57) * r, y = p.y + Math.sin(a * .3927 + 1.57) * r; if (!boatBlocked(x, y)) { p.x = x; p.y = y; d = 1; break; } } if (d) break; }
  if (p.layer === 0 && !p.boat && !iced() && wkZone(p.x, p.y) === 1) { const w = wkAt(p.x, p.y); [p.x, p.y] = [w.x + w.D.up[0], w.y + w.D.up[1]]; }
  for (const w of WKS) { const d = p.layer || G.home ? 1e9 : Math.hypot(p.x - w.x, p.y - w.y), s = d < 270 ? wkSt(w) : null;
    if (s && !s.s) { s.s = 1; toast('A shipwreck, still afloat. It is on your map now'); jingle(); tip('wreck'); }
    if (coopGuest() || G.visit) continue; const W = wkAll(), out = W.some(h => !h.layer && Math.hypot(h.x - w.x, h.y - w.y) < 300), inn = W.some(h => h.layer === 1 && wkHold(h.x, h.y) === w), far = !W.some(h => !h.layer && Math.hypot(h.x - w.x, h.y - w.y) < 460), st = G.x.wks?.[w.i];
    if (!out && !inn && st && st.t != null && G.day - st.t >= 10) { G.x.wks[w.i] = { s: st.s, b: st.b }; w.on = w.in = 0; G.zs = G.zs.filter(z => z.wk !== w.i + 1); }
    if (out && !w.on) { w.on = 1; wkCrew(w, 0); } else if (w.on && far && !inn) { w.on = 0; G.zs = G.zs.filter(z => !(z.wk === w.i + 1 && !z.layer)); }
    if (inn) { w.gone = 0; if (!w.in) { w.in = 1; wkCrew(w, 1); } } else if (w.in && (w.gone = (w.gone || 0) + dt) > 6) { w.in = 0; G.zs = G.zs.filter(z => !(z.wk === w.i + 1 && z.layer)); } }
}
function wkKill(z) {
  const w = WKS[z.wk - 1]; if (!w) return; const s = wkSt(w); wkTouch(w); if (z.cap) { s.k = 1; jingle(); G.shake = .3; const m = 'The captain drops a heavy iron key'; toast(m); if (z.layer !== G.p.layer) return; burst(z.x, z.y - 10, '#ffd24a', 24, 50); } else { const k = z.layer ? 'hk' : 'dk'; s[k] = (s[k] || 0) + 1; }
}
// the crew stays aboard: on deck they keep to the deck, below they find their way through the doors
var WKF = new Map();
function wkFlow(w, h) {
  const tx = Math.floor(h.x / CT) - w.tx, ty = Math.floor((h.y - 1) / CT) - w.ty, W = w.H.w, key = ty * W + tx, o = WKF.get(w.i); if (o && o.key === key) return o.f; const f = new Int16Array(W * w.H.h).fill(-1), q = [key]; if (key < 0 || key >= f.length) return f; f[key] = 0;
  for (let i = 0; i < q.length; i++) { const c = q[i], x = c % W, y = c / W | 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u, Y = y + v, n = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < w.H.h && f[n] < 0 && cAt(w.tx + X, w.ty + Y) === 0) { f[n] = f[c] + 1; q.push(n); } } } WKF.set(w.i, { key, f }); return f;
}
function wkAI(z, dt, humans) {
  const w = WKS[z.wk - 1]; if (!w) return false; if (z.stun > 0) { z.stun -= dt; return true; } const p = G.p, sl = (z.slowF || 1) * (z.numb > 0 ? .5 : 1) * dt, kn = Math.min(1, dt * 9), kx = z.kx * kn, ky = z.ky * kn; z.kx -= kx; z.ky -= ky; if (z.numb > 0) z.numb -= dt; let t = null, d = 170;
  for (const h of humans) { const L = h === p ? p.layer : h.layer || 0; if (L !== z.layer || h.aboard || h === p && (G.x.dead || G.home) || (z.layer ? wkHold(h.x, h.y) !== w : wkZone(h.x, h.y) !== 2)) continue; const q = Math.hypot(h.x - z.x, h.y - z.y); if (q < d) { d = q; t = h; } }
  const go = (vx, vy) => { let nx = z.x + vx, ny = z.y + vy; if (z.layer) { const fly = z.type === 'ghost', R = 18; if (fly) { nx = Math.max(w.tx * CT + R, Math.min((w.tx + w.H.w) * CT - R, nx)); ny = Math.max(w.ty * CT + R, Math.min((w.ty + w.H.h) * CT - R, ny)); } else { if (cSolidPx(nx, z.y) || cSolidPx(nx, z.y - 3)) nx = z.x; if (cSolidPx(nx, ny) || cSolidPx(nx, ny - 3)) ny = z.y; } } else { if (wkZone(nx, z.y) !== 2) nx = z.x; if (wkZone(nx, ny) !== 2) ny = z.y; } if (Math.abs(vx) > .02) z.face = vx > 0 ? 1 : -1; z.x = nx; z.y = ny; };
  go(kx, ky); let steps = 0, f = null; if (t && z.layer && z.type !== 'ghost') { f = wkFlow(w, t); const a = Math.floor(z.x / CT) - w.tx, b = Math.floor((z.y - 1) / CT) - w.ty; steps = f[b * w.H.w + a]; if (steps < 0) steps = 99; if (!z.alert && steps > 15 && z.hp >= z.max) t = null; else z.alert = 1; }
  if (t && !z.alert && (!z.layer || z.type === 'ghost')) { if (d > (z.layer ? 85 : 62) && z.hp >= z.max) t = null; else z.alert = 1; }
  if (!t) { const [hx, hy] = z.home0, e = Math.hypot(hx - z.x, hy - z.y); if ((z.wt -= dt) <= 0) { z.wa = rand() * 6.28; z.wt = 1.5 + rand() * 2.5; z.idle = rand() < .5; } if (e > 40 && !z.layer) go((hx - z.x) / e * z.spd * .5 * sl, (hy - z.y) / e * z.spd * .5 * sl); else if (!z.idle) go(Math.cos(z.wa) * z.spd * .35 * sl, Math.sin(z.wa) * z.spd * .35 * sl); return true; }
  let gx = t.x, gy = t.y; if (f && steps > 2) { const a = Math.floor(z.x / CT) - w.tx, b = Math.floor((z.y - 1) / CT) - w.ty; let best = steps < 99 ? steps : 999; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const q = f[(b + v) * w.H.w + a + u]; if (q >= 0 && q < best && (!u || !v || f[b * w.H.w + a + u] >= 0 && f[(b + v) * w.H.w + a] >= 0)) { best = q; gx = (w.tx + a + u) * CT + 4; gy = (w.ty + b + v) * CT + 5; } } }
  let vx = gx - z.x, vy = gy - z.y; const e = Math.hypot(vx, vy) || 1, sp = z.spd * (z.cap ? 1.15 : 1.25) * sl; vx = vx / e * sp; vy = vy / e * sp; for (const o of G.zs) if (o !== z && o.wk === z.wk && o.layer === z.layer) { const ex = z.x - o.x, ey = z.y - o.y, q = Math.hypot(ex, ey); if (q > 0 && q < 8) { vx += ex / q * 9 * dt; vy += ey / q * 9 * dt; } }
  if (z.cap) { if (z.wind > 0) { z.wind -= dt; return true; } z.cdA -= dt; if (z.cdA <= 0 && d < 62) { z.cdA = 4.2; z.wind = .95; haz(t.x, t.y, 15, .95, z.layer, z.dmg + 1); z._adx = t.x - z.x; z._ady = t.y - z.y; later(.55, () => { if (z.hp > 0) v2play(z, 'captain_attack'); }); sfx(90, .4, 'sawtooth', .05, 40); return true; } }
  if (d > 6.5) go(vx, vy); if (d < (z.cap ? 11 : 8.5)) cvBite(z, t); return true;
}
// ================= the monsters =================
function smAdd(k, x, y, tr) { const z = addZombie(k, x, y, false, 0, false); z.elite = 0; z.ai = false; z.spd = ZT[k].spd; z.slv = tr; if (k !== 'falselight') { z.hp = z.max = Math.round(ZT[k].hp * (1 + .06 * (G.day - 1)) * (1 + .22 * tr)); z.dmg = 1 + (tr >= 3.6 && k !== 'stinger' ? 1 : 0); z.coin = Math.round(ZT[k].coin * (1 + tr * .2)); } z.rise = 1; z.kbm = { finback: .7, stinger: 1.2, shellback: .25, reacher: 0, falselight: .05 }[k]; z.st = ''; z.tm = 0; return z; }
const smAfloat = h => !h.layer && (h.boat || tAt(h.x, h.y) <= 1 && !dockAt(h.x, h.y));
function smTarget(z, humans, r, shore) { let t = null; const p = G.p; for (const h of humans) { if (h.aboard || (h === p ? p.layer || G.x.dead || G.home : h.layer) || !(h === p || h.remote || shore)) continue; if (!smAfloat(h) && !(shore && tAt(h.x, h.y) <= 5 && !wkZone(h.x, h.y)) && !(z.type === 'reacher' && wkZone(h.x, h.y) === 2)) continue; const d = Math.hypot(h.x - z.x, h.y - z.y); if (d < r) { r = d; t = h; } } return t ? [t, r] : [null, 1e9]; }
function smMove(z, vx, vy) { let nx = z.x + vx, ny = z.y + vy; if (!smWet(nx, z.y)) nx = z.x; if (!smWet(nx, ny)) ny = z.y; const ok = nx !== z.x || ny !== z.y; z.x = nx; z.y = ny; if (Math.abs(vx) + Math.abs(vy) > .02) z.ha = Math.atan2(vy, vx); if (Math.abs(vx) > .02) z.face = vx > 0 ? 1 : -1; return ok; }
function smShove(t, ax, ay, k) { if (t !== G.p || !G.p.boat) return; const d = Math.hypot(ax, ay) || 1; SMPUSH = { x: ax / d * k, y: ay / d * k, t: .35 }; }
function smHurt(z, t) { if (t === G.p) { if (G.p.inv > 0) return false; if (G.relics.thorns) hurtZombie(z, 2, z.x - t.x, z.y - t.y, 5); hurtPlayer(z.dmg, z); return true; } if (t.remote) { coopBite(z); return true; } if (!(t.inv > 0)) { t.hp -= z.dmg; t.inv = 1; if (t.hp <= 0) humanLost(t); } return true; }
const smNear = z => !G.p.layer && Math.hypot(z.x - G.p.x, z.y - G.p.y) < 190;
function smSplash(x, y, n = 14, v = 45) { fxAdd('splash', x, y); burst(x, y - 2, '#eef9fb', n, v); burst(x, y - 2, '#6cc3e0', n >> 1, v * .7); ring(x, y, 1); }
function smAI(z, dt, humans) {
  if (z.layer) return false; z.rise = Math.max(0, (z.rise || 0) - dt * 1.4); if (z.stun > 0) { z.stun -= dt; return true; } if (z.numb > 0) z.numb -= dt; const k = z.type, sl = (z.slowF || 1) * (z.numb > 0 ? .5 : 1) * dt, kn = Math.min(1, dt * 9), kx = z.kx * kn, ky = z.ky * kn; z.kx -= kx; z.ky -= ky; if (kx || ky) { const h = z.ha; smMove(z, kx, ky); z.ha = h; } z.tm -= dt;
  if (k === 'falselight') return smBoss(z, dt, sl, humans);
  const [t, d] = smTarget(z, humans, k === 'shellback' ? 90 : 230, k === 'shellback'), a = t ? Math.atan2(t.y - z.y, t.x - z.x) : 0, idle = v => { if ((z.wt -= dt) <= 0) { z.wa = rand() * 6.28; z.wt = 2 + rand() * 3; } if (!smMove(z, Math.cos(z.wa) * v * sl, Math.sin(z.wa) * v * sl)) z.wa += 2; };
  if (k === 'finback') { // the fin goes round you, stops, turns, and comes
    if (!t) { z.st = ''; idle(26); return true; }
    if (!z.st) { z.st = 'round'; z.tm = 2.2 + rand() * 1.8; z.dir = rand() < .5 ? 1 : -1; z.cir = Math.atan2(z.y - t.y, z.x - t.x); }
    if (z.st === 'round') { z.cir += z.dir * dt * 1.15; const R = 46, gx = t.x + Math.cos(z.cir) * R, gy = t.y + Math.sin(z.cir) * R * .8, e = Math.hypot(gx - z.x, gy - z.y) || 1, v = Math.min(e, z.spd * (e > 40 ? 1.35 : 1) * sl); if (!smMove(z, (gx - z.x) / e * v, (gy - z.y) / e * v)) z.dir *= -1; if (z.tm <= 0) { if (d < 95) { z.st = 'aim'; z.tm = .6; if (smNear(z)) sfx(110, .5, 'sawtooth', .035, 60); } else z.tm = .5; } return true; }
    if (z.st === 'aim') { z.ha = a; z._adx = t.x - z.x; z._ady = t.y - z.y; v2row(z, z._adx, z._ady); if (rand() < dt * 14) ring(z.x, z.y, 0); if (z.tm <= 0) { z.st = 'ram'; z.tm = .85; z.ra = a; v2play(z, 'finback_attack'); } return true; }
    if (z.st === 'ram') { const v = 135 * sl; if (rand() < dt * 30) ring(z.x, z.y, 0); const ok = smMove(z, Math.cos(z.ra) * v, Math.sin(z.ra) * v); if (d < 13) { if (smHurt(z, t)) smShove(t, Math.cos(z.ra), Math.sin(z.ra), 90); if (smNear(z)) { G.shake = Math.max(G.shake, .25); sfx(80, .25, 'square', .07, -30); smSplash((z.x + t.x) / 2, (z.y + t.y) / 2); } z.tm = 0; } if (z.tm <= 0 || !ok) { z.st = 'rest'; z.tm = 1.1; } return true; }
    smMove(z, Math.cos(z.ra || 0) * 16 * sl, Math.sin(z.ra || 0) * 16 * sl); if (z.tm <= 0) z.st = ''; return true; }
  if (k === 'stinger') { // drifts your way and rings like a bell just before the shock
    const q = Math.max(0, Math.sin(time * 1.9 + z.wob)), v = (4 + 15 * q * q) * (d < 130 ? 1 : .45); if (z.chg > 0) z.chg -= dt; else if (t && d < 130) smMove(z, Math.cos(a) * v * sl, Math.sin(a) * v * sl); else idle(v);
    for (const o of G.zs) if (o !== z && o.type === 'stinger') { const ex = z.x - o.x, ey = z.y - o.y, e = Math.hypot(ex, ey); if (e > 0 && e < 17) smMove(z, ex / e * 8 * dt, ey / e * 8 * dt); }
    if (t && d < 26 && z.tm <= 0) { z.tm = 3.4 + rand(); z.chg = 1; haz(z.x, z.y, 21, .85, 0, z.dmg); v2play(z, 'stinger_attack'); if (smNear(z)) sfx(1250, .8, 'sine', .035, 500); later(.85, () => { if (z.hp <= 0 || !G.zs.includes(z)) return; if (smNear(z)) sfx(2200, .12, 'square', .03, -1500); const p = G.p; if (!p.layer && Math.hypot(p.x - z.x, (p.y - z.y) * 1.2) < 23) SMSTING = 2.2; for (let i = 0; i < 10; i++) { const b = i * .628; G.parts.push({ x: z.x + Math.cos(b) * 12, y: z.y + Math.sin(b) * 9, vx: Math.cos(b) * 40, vy: Math.sin(b) * 30, life: .35, col: i % 2 ? '#fff6a8' : '#c8fff4', layer: 0 }); } }); } return true; }
  if (k === 'shellback') { // a rock near the beach, until it is not
    if (z.asleep) { if (t && d < 36 || z.hp < z.max) { z.asleep = 0; z.wk0 = .7; if (smNear(z)) { smSplash(z.x, z.y); sfx(90, .4, 'sawtooth', .06, -20); if (!G.x.shSeen) { G.x.shSeen = 1; toast('That rock has eyes. Hit it right after it swings'); } } } return true; }
    if (z.wk0 > 0) { z.wk0 -= dt; return true; } if (z.open > 0) z.open -= dt; if (z.swing > 0) { z.swing -= dt; return true; }
    if (!t || d > 85) { if (Math.hypot(z.x - z.rx, z.y - z.ry) > 6) smMove(z, (z.rx - z.x) / Math.hypot(z.x - z.rx, z.y - z.ry) * z.spd * sl, (z.ry - z.y) / Math.hypot(z.x - z.rx, z.y - z.ry) * z.spd * sl); else if (z.hp >= z.max || z.tm < -6) { z.asleep = 1; z.hp = z.max; } return true; }
    if (d > 17) smMove(z, Math.cos(a) * z.spd * sl, Math.sin(a) * z.spd * sl); if (d < 23 && z.cd <= 0) { z.cd = 2.6; z.swing = .8; z.open = 2; z._adx = t.x - z.x; z._ady = t.y - z.y; haz(z.x + Math.cos(a) * 15, z.y + Math.sin(a) * 13, 11, .55, 0, z.dmg); HAZ[HAZ.length - 1].sm = z; later(.2, () => { if (z.hp > 0) v2play(z, 'shellback_attack'); }); smAlly(z, t, .55, 15); } return true; }
  if (k === 'reacher') { // comes up beside you, marks a spot, and hits it
    if (z.under > 0) { if (!t) { if (z.tm < -20) z.hp = 0; idle(14); return true; } if (z.tm > 0) return true;
      const b = z.ba ?? (z.ba = rand() * 6.28), R = 32, gx = t.x + Math.cos(b) * R, gy = t.y + Math.sin(b) * R * .8, e = Math.hypot(gx - z.x, gy - z.y) || 1, v = Math.min(e, z.spd * 1.8 * sl); if (rand() < dt * 9) G.parts.push({ x: z.x + (rand() - .5) * 12, y: z.y + (rand() - .5) * 6, vx: 0, vy: -10, life: .5, col: '#eef9fb', layer: 0 });
      if (!smMove(z, (gx - z.x) / e * v, (gy - z.y) / e * v)) z.ba += 1.3; if (e < 7 && smWet(z.x, z.y)) { z.under = 0; z.ba = null; z.n = 0; z.st = 'sway'; z.tm = 1.1; if (smNear(z)) { smSplash(z.x, z.y, 22, 60); G.shake = Math.max(G.shake, .2); sfx(70, .5, 'sawtooth', .06, 30); if (iced()) toast('The ice breaks open'); } } return true; }
    if (z.st === 'sway') { if (t) { z._adx = t.x - z.x; z._ady = t.y - z.y; v2row(z, z._adx, z._ady); } if (z.tm <= 0) { if (!t || d > 62 || z.n >= 3) { z.under = 1; z.tm = 2.4 + rand() * 1.5; if (smNear(z)) smSplash(z.x, z.y, 10, 30); return true; } z.n++; z.st = 'slam'; z.tm = 1.9; const r = Math.min(d, 34); z._adx = Math.cos(a); z._ady = Math.sin(a); v2row(z, z._adx, z._ady); v2play(z, 'reacher_attack'); for (const q of [r, Math.max(10, r - 13)]) haz(z.x + Math.cos(a) * q, z.y + Math.sin(a) * q * .9, 11, .8, 0, z.dmg); smAlly(z, t, .8, 13); if (smNear(z)) { sfx(140, .7, 'sawtooth', .03, 120); later(.8, () => { if (z.hp > 0 && smNear(z)) { smSplash(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * .9, 20, 55); G.shake = Math.max(G.shake, .22); sfx(70, .3, 'square', .06, -30); } }); } } return true; }
    if (z.tm <= 0) { z.st = 'sway'; z.tm = .9 + rand() * .5; } return true; }
  return false;
}
function smAlly(z, t, s, r) { if (t === G.p || t.remote) return; const x = t.x, y = t.y; later(s, () => { if (z.hp > 0 && Math.hypot(t.x - x, t.y - y) < r) smHurt(z, t); }); } // haz only hurts players
// ---- the False Light: it hangs a ship's lantern over the water and waits for boats ----
function smBoss(z, dt, sl, humans) {
  const [t, d] = smTarget(z, humans, 420), p = G.p, mad = z.hp < z.max * .4, half = z.hp < z.max * .7, a = t ? Math.atan2(t.y - z.y, t.x - z.x) : 0, near = smNear(z); if (!z.dir) z.dir = 1;
  if (!t) { z.gone = (z.gone || 0) + dt; const e = Math.hypot(SMLAIR[0] - z.x, SMLAIR[1] - z.y); z.under = 0; if (e > 10) smMove(z, (SMLAIR[0] - z.x) / e * 30 * dt, (SMLAIR[1] - z.y) / e * 30 * dt); if (z.gone > 12) { z.hp = Math.min(z.max, z.hp + z.max * .02 * dt * 5); } return true; } z.gone = 0;
  if (!z.st) { z.st = 'round'; z.tm = 2.6; z.cir = Math.atan2(z.y - t.y, z.x - t.x); }
  if (z.st === 'round') { z.cir += z.dir * dt * .5; const R = 66, gx = t.x + Math.cos(z.cir) * R, gy = t.y + Math.sin(z.cir) * R * .8, e = Math.hypot(gx - z.x, gy - z.y) || 1, v = Math.min(e, z.spd * (e > 60 ? 2.4 : mad ? 1.5 : 1.15) * sl); if (!smMove(z, (gx - z.x) / e * v, (gy - z.y) / e * v)) z.dir *= -1;
    if (z.tm <= 0 && d < 170) { const r = rand(); z.nx = z.nx === 'lunge' ? (half && r < .5 ? 'pull' : 'dive') : 'lunge'; if (!z.c1 && half || !z.c2 && mad) { if (z.c1) z.c2 = 1; z.c1 = 1; banner('The lantern flickers', 'Something else has seen it.'); for (let i = 0; i < (z.c2 ? 2 : 3); i++) { const b = i * 2.1 + rand(), x = z.x + Math.cos(b) * 70, y = z.y + Math.sin(b) * 60; if (smWet(x, y)) smAdd(z.c2 ? 'finback' : 'stinger', x, y, 3); } }
      if (z.nx === 'lunge') { z.st = 'wind'; z.tm = 1; z.lx = t.x; z.ly = t.y; haz(t.x, t.y, 21, 1.25, 0, z.dmg); z._adx = t.x - z.x; z._ady = t.y - z.y; v2row(z, z._adx, z._ady); if (near) sfx(60, 1, 'sawtooth', .06, 40); }
      else if (z.nx === 'dive') { z.st = 'dive'; z.tm = 2.2; z.under = 1; smSplash(z.x, z.y, 26, 60); sfx(90, .7, 'sine', .07, -50); }
      else { z.st = 'pull'; z.tm = 3.4; if (near) { toast('It is pulling you in. Sail away from it!'); sfx(75, 3, 'sine', .06, 20); } } } return true; }
  if (z.st === 'wind') { if (z.tm <= 0) { z.st = 'fly'; z.tm = .3; z.x0 = z.x; z.y0 = z.y; const e = Math.hypot(z.lx - z.x, z.ly - z.y) || 1; z.x1 = z.lx - (z.lx - z.x) / e * 12; z.y1 = z.ly - (z.ly - z.y) / e * 9; if (!smWet(z.x1, z.y1)) { z.x1 = z.x; z.y1 = z.y; } v2play(z, 'falselight_attack'); } return true; }
  if (z.st === 'fly') { const q = 1 - Math.max(0, z.tm) / .3; z.x = z.x0 + (z.x1 - z.x0) * q; z.y = z.y0 + (z.y1 - z.y0) * q; if (z.tm <= 0) { smSplash(z.x, z.y, 26, 70); if (near) { G.shake = .4; sfx(60, .4, 'square', .08, -20); } if (d < 26) smShove(t, t.x - z.x, t.y - z.y, 110); z.st = 'rest'; z.tm = mad ? 1.3 : 2; } return true; }
  if (z.st === 'dive') { const e = d || 1, v = Math.min(e, 105 * sl); if (z.tm > .95) smMove(z, (t.x - z.x) / e * v, (t.y - z.y) / e * v); else if (!z.up) { z.up = 1; haz(z.x, z.y, 25, .95, 0, z.dmg); if (near) sfx(50, .9, 'sawtooth', .06, 60); } if (z.tm <= 0) { z.up = 0; z.under = 0; smSplash(z.x, z.y, 34, 85); if (near) { G.shake = .5; sfx(55, .5, 'square', .08, -20); } v2play(z, 'falselight_attack'); if (d < 30) smShove(t, t.x - z.x || 1, t.y - z.y, 120); z.st = 'rest'; z.tm = mad ? 1.5 : 2.2; } return true; }
  if (z.st === 'pull') { z._adx = t.x - z.x; z._ady = t.y - z.y; v2row(z, z._adx, z._ady); if (t === p && p.boat && d < 190) { const v = 46 * dt, x = p.x - Math.cos(a) * v, y = p.y - Math.sin(a) * v; if (!boatBlocked(x, p.y)) p.x = x; if (!boatBlocked(p.x, y)) p.y = y; } if (rand() < dt * 20) { const b = rand() * 6.28, R = 60 + rand() * 50; G.parts.push({ x: z.x + Math.cos(b) * R, y: z.y + Math.sin(b) * R * .8, vx: -Math.cos(b) * 60, vy: -Math.sin(b) * 48, life: .7, col: '#eef9fb', layer: 0 }); } if (d < 27) { z.tm = 0; v2play(z, 'falselight_attack'); if (smHurt(z, t)) smShove(t, t.x - z.x, t.y - z.y, 130); } if (z.tm <= 0) { z.st = 'rest'; z.tm = 1.4; } return true; }
  if (z.tm <= 0) z.st = ''; return true;
}
const smBossUp = () => !iced() && !(G.x.flDay != null && G.day - G.x.flDay < 12);
// ---- hits: the shell stops half, and the big one can be hit anywhere along its body ----
function smHit(z, dmg) { if (z.type === 'shellback' && dmg > 0) { if (z.open > 0) return dmg + 1; if (z.layer === G.p.layer) sfx(900, .05, 'square', .03, -200); return Math.max(1, Math.floor(dmg / 2)); } return dmg; }
function smProxies() { const o = []; for (const z of G.zs) if ((z.type === 'falselight' || z.type === 'finback' || z.type === 'shellback') && z.hp > 0 && !(z.under > 0) && !z.layer) { let P = SMPARTS.get(z); if (!P) { SMPARTS.set(z, P = [0, 1, 2, 3].map(() => ({ pz: z }))); if (SMPARTS.size > 60) for (const k of SMPARTS.keys()) if (!G.zs.includes(k)) SMPARTS.delete(k); } const big = z.type === 'falselight', a = z.ha ?? (z.face > 0 ? 0 : 3.14), off = big ? [16, 6, -8, -20] : [6, -5]; off.forEach((r, i) => { const q = P[i]; q.x = z.x + Math.cos(a) * r; q.y = z.y + Math.sin(a) * r * .8; if (big) { const dx = G.p.x - q.x, dy = G.p.y - q.y, e = Math.hypot(dx, dy) || 1, m = Math.min(e, 13); q.x += dx / e * m; q.y += dy / e * m; } /* its side is as far as you see it */ q.hp = z.hp; q.max = z.max; q.layer = 0; q.type = z.type; q.boss = z.boss; o.push(q); }); } return o; }
const smFoes = l => { if (G.p.layer || !G.zs.some(z => SEAM[z.type])) return l; return l.concat(smProxies()); };
function smProxyHit(q, dmg, dx, dy, d, kb) { const z = q.pz; if (z._pt > time - .1) return; hurtZombie(z, dmg, dx, dy, d, kb); }
// ---- what lives where, and when ----
function smTick(dt) {
  const p = G.p; if (!G.x || !WKS.length) return; wkTick(dt); SMSTING = Math.max(0, SMSTING - dt);
  if (SMPUSH) { SMPUSH.t -= dt; const f = dt * SMPUSH.t / .35 * 1.6; if (p.boat) { const x = p.x + SMPUSH.x * f, y = p.y + SMPUSH.y * f; if (!boatBlocked(x, p.y)) p.x = x; if (!boatBlocked(p.x, y)) p.y = y; } if (SMPUSH.t <= 0) SMPUSH = null; }
  const ld = p.layer || G.home ? 1e9 : Math.hypot(p.x - SMLAIR[0], p.y - SMLAIR[1]); if (ld < 700 && !G.x.flSeen && p.boat && smBossUp()) { G.x.flSeen = 1; banner('A light, far out', 'There is no lighthouse out here. It is on your map, if you want to know.'); sfx(220, 1.6, 'sine', .04, 20); }
  if (coopGuest() || G.visit || G.x.dead) return; const W = wkAll().filter(h => !h.layer), ice = iced();
  const boss = G.zs.find(z => z.type === 'falselight'); if (!boss && smBossUp() && W.some(h => h.boat && Math.hypot(h.x - SMLAIR[0], h.y - SMLAIR[1]) < 250)) { const z = smAdd('falselight', SMLAIR[0], SMLAIR[1], 6); z.boss = true; z.trial = 1; z.hp = z.max = 90 + G.day * 4; z.dmg = 2; z.ha = 1.57; G.x.boss = z; G.x.flSeen = 1; banner('The False Light', 'So that is what the wrecks were looking at.'); G.shake = .3; sfx(55, 1.4, 'sawtooth', .07, -15); smSplash(z.x, z.y, 30, 70); }
  if ((SMT -= dt) > 0) return; SMT = 1.2;
  const dead = z => { if (z.wk || !SEAM[z.type]) return false; if (z.type === 'falselight') return !W.some(h => Math.hypot(h.x - z.x, h.y - z.y) < 620) || ice; if (ice && z.type !== 'reacher') return true; return !W.some(h => Math.hypot(h.x - z.x, h.y - z.y) < 430); }; if (G.zs.some(dead)) { if (boss && dead(boss) && G.x.boss === boss) G.x.boss = null; G.zs = G.zs.filter(z => !dead(z)); }
  if (!ice) for (const r of SMROCK) { const D = Math.min(1e9, ...W.map(h => Math.hypot(h.x - r.x, h.y - r.y))); if (D > 330 || D < 130 || G.zs.some(z => z.rock === r.i + 1)) continue; const s = G.x.smk = G.x.smk || {}; if (s[r.i] && G.day - s[r.i] < 4) continue; const z = smAdd('shellback', r.x, r.y, smTier(r.x, r.y)); z.rock = r.i + 1; z.rx = r.x; z.ry = r.y; z.asleep = 1; z.rise = 0; z._r = hash(r.i, 3) * 8 | 0; }
  for (const h of W) { if (!smAfloat(h) && !wkDeck(h.x, h.y)) continue; const tr = smTier(h.x, h.y), out = Math.hypot(h.x - FIRE.x, h.y - FIRE.y); if (out < 780 || G.day < 3 && out < 1500 || G.x.boss && G.x.boss.hp > 0) continue; h.smw = (h.smw ?? 7) - 1.2 * (G.phase === 'night' ? 1.5 : 1); if (h.smw > 0) continue;
    const near = G.zs.filter(z => SEAM[z.type] && z.type !== 'shellback' && Math.hypot(z.x - h.x, z.y - h.y) < 260), cap = 2 + Math.floor(tr); if (near.length >= cap) { h.smw = 4; continue; } h.smw = 17 - tr * 1.2 + rand() * 9; smSpawn(h, tr); }
}
function smSpawn(h, tr, force) {
  const ice = iced(), deck = wkDeck(h.x, h.y), r = rand(); let k = force || (ice ? 'reacher' : deck ? (tr >= 2 && r < .4 ? 'reacher' : null) : tr >= 1.6 && r < .24 ? 'reacher' : r < .6 ? 'finback' : 'stinger'); if (!k || ice && (k !== 'reacher' || tr < .8 || rand() < .4)) return 0;
  const n = k === 'finback' ? 1 + (tr > 2.5 && rand() < .5 ? 1 : 0) : k === 'stinger' ? 3 + Math.min(2, tr / 2 | 0) : 1, F = h === G.p && h.boat && h.moving > 0 ? Math.atan2(h.fy, h.fx) : rand() * 6.28; let got = 0;
  for (let q = 0; q < 40 && got < n; q++) { const a = F + (rand() - .5) * (1.2 + q * .15), D = k === 'reacher' ? 70 + rand() * 40 : k === 'stinger' ? 120 + rand() * 60 : 150 + rand() * 50, x = h.x + Math.cos(a) * D, y = h.y + Math.sin(a) * D; if (!smWet(x, y) || tAt(x, y) > 0 && k !== 'stinger') continue;
    if (k === 'stinger') { for (let i = 0; i < n; i++) { const u = x + (rand() - .5) * 50, v = y + (rand() - .5) * 40; if (smWet(u, v)) { smAdd(k, u, v, tr); got++; } } break; } const z = smAdd(k, x, y, tr); if (k === 'reacher') { z.under = 1; z.tm = .4; } got++; }
  if (got) tip('sea'); return got;
}
const smDrag = p => (SMSTING > 0 ? .45 : 1);
function smHook(z, dt, humans) { return z.wk ? wkAI(z, dt, humans) : SEAM[z.type] ? smAI(z, dt, humans) : false; }
// ---- when one dies ----
function smKill(z) {
  if (z.wk) wkKill(z); if (!SEAM[z.type]) return false; smSplash(z.x, z.y, 18, 50); if (z.type === 'shellback' && z.rock) (G.x.smk = G.x.smk || {})[z.rock - 1] = G.day;
  if (z.type === 'falselight') { const x = G.x; x.flDay = G.day; x.flWon = (x.flWon || 0) + 1; x.bossKills = (x.bossKills || 0) + 1; if (x.boss === z) x.boss = null; HAZ = []; for (let k = 0; k < 5; k++) burst(z.x, z.y - 12, ['#fff2b0', '#ffc23e', '#ffffff', '#7af0e8', '#5f7c8c'][k], 20, 70); G.shake = .6; G.hs = .3; G.zs.forEach(q => { if (SEAM[q.type] && q !== z && q.type !== 'shellback' && Math.hypot(q.x - z.x, q.y - z.y) < 260) q.hp = Math.min(q.hp, 1); });
    if (!G.noReward) { gainXP(150); const c = gain({ coins: 80 + G.day * 5, token: 4, moon: 1 }), lx = z.x, ly = z.y; setTimeout(() => { jingle(); if (!G) return; banner('The False Light goes out', `Out of its belly: ${c}. More is floating where it sank.`); lootDrop(lx, ly, 0, 9, 3); }, 900); } autosave(); return true; }
  if (G.noReward) return false; if (z.type === 'finback' && rand() < .5) toast(gain({ food: 2 }) + ' (fish, mostly)'); if (z.type === 'shellback') toast(gain({ stone: 4, food: 2 })); if (z.type === 'reacher') toast(gain({ food: 3 }) + ' (you are not going to think about it)'); return false;
}
// ---- co-op: the friend sees the same wrecks in the same state ----
function wkSend(o) { o.wk = []; const s = G.x.wks; if (!s || !REM) return; const l = WKS.filter(w => s[w.i] && (s[w.i].s || s[w.i].t != null)).map(w => { const q = s[w.i]; return [w.i, q.t ?? -1, q.c || 0, q.dc || 0, (q.o ? 1 : 0) | (q.k ? 2 : 0) | (q.hs ? 4 : 0)]; }); o.wk = l; }
function wkMirror(pr) { if (!Array.isArray(pr.wk)) return; const x = G.x; x.wks = x.wks || {}; for (const a of pr.wk.slice(0, 12)) { if (!Array.isArray(a)) continue; const w = WKS.find(q => q.i === i16(a[0], 20)); if (!w) continue; const s = wkSt(w), t = Math.round(num(a[1], -1, 1e5)), same = (s.t ?? -1) === t || s.t == null; s.c = i16(a[2], 65535) | (same ? s.c || 0 : 0); s.dc = i16(a[3], 65535) | (same ? s.dc || 0 : 0); const f = i16(a[4], 7); s.o = f & 1 || same && s.o ? 1 : 0; s.k = f & 2 ? 1 : 0; s.hs = f & 4 ? 1 : 0; if (t >= 0) s.t = t; else if (!s.o && !s.c && !s.dc) delete s.t; s.s = 1; } }
function wkApply(e) { if (e[1] !== 'wk') return false; if (COOP.role !== 'host') return true; const w = WKS.find(q => q.i === +e[2]), k = e[3], n = i16(e[4], 15); if (!w || !['c', 'dc', 'o'].includes(k) || !REM || (REM.layer ? wkHold(REM.x, REM.y) : wkAt(REM.x, REM.y, 40)) !== w) return true; const s = wkSt(w); if (k === 'o') { if (!wkKey(w)) return true; if (!s.o) toast('Your friend opened the captain\'s chest'); s.o = 1; } else s[k] = (s[k] || 0) | 1 << n; wkTouch(w); return true; }
// ================= drawing =================
function smDraw(z, L, layer) {
  if (!SEAM[z.type]) return false; if (layer) return true; const k = z.type, big = k === 'falselight';
  L.push([z.y + (big ? 4 : 0), () => { const ice = iced(); ctx.save();
    if (z.under > 0) { const s = big ? 26 + Math.sin(time * 5) * 2 : 8; ctx.fillStyle = 'rgba(12,38,72,.38)'; ctx.beginPath(); ctx.ellipse(z.x, z.y, s, s * .55, 0, 0, 6.29); ctx.fill(); if (big) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, z.x, z.y, 22, [[0, 'rgba(255,220,130,.55)'], [1, 'rgba(255,190,90,0)']]); } ctx.restore(); return; }
    if (ice) { ctx.fillStyle = '#16395c'; ctx.beginPath(); ctx.ellipse(z.x, z.y + 1, 13, 7, 0, 0, 6.29); ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke(); }
    const atk = z._an && z._an.endsWith('_attack'), mv = v2move(z), aim = z._adx != null && (atk || z.st === 'aim' || z.st === 'sway' || z.st === 'slam' || z.st === 'wind' || z.st === 'pull'), row = aim ? v2row(z, z._adx, z._ady) : mv, rest = k === 'shellback' && z.asleep, base = rest ? 'shellback_rest' : k === 'shellback' && z._mv > 0 ? 'shellback_walk' : k + '_idle', [an, f] = v2frame(z, base);
    ctx.globalAlpha = 1 - (z.rise || 0) * .9; const X = z.x + (z.st === 'wind' ? Math.sin(time * 40) * .6 : 0), Y = z.y + (big ? Math.sin(time * 1.6) * .8 : 0); const ok = V2READY && V2[an] && v2draw(an, f, row, X, Y, z.flash > 0); if (!ok) feet8('crab', z.x, z.y, 0, z.flash > 0, 7); ctx.globalAlpha = 1;
    if (!ice && !rest) { const n = Math.floor(time * 3 + z.wob) % 3, w = (big ? 34 : k === 'reacher' ? 8 : 9) + n * 2; ctx.strokeStyle = `rgba(238,249,251,${.5 - n * .14})`; ctx.lineWidth = .5; ctx.beginPath(); ctx.ellipse(z.x, z.y + 1, w, w * .42, 0, .4, 2.75); ctx.stroke(); }
    if (z.st === 'pull') { ctx.strokeStyle = 'rgba(238,249,251,.4)'; ctx.lineWidth = 1; for (let i = 0; i < 4; i++) { const R = 100 - ((time * 45 + i * 25) % 100) + 20; ctx.beginPath(); ctx.ellipse(z.x, z.y, R, R * .75, 0, i, i + 4.4); ctx.stroke(); } }
    ctx.restore(); zExtras(z); const h = { finback: 14, stinger: 13, shellback: 21, reacher: 36 }[k]; if (!z.boss && !rest && z.hp < z.max) { ctx.fillStyle = '#2b2a33'; ctx.fillRect(Math.round(z.x) - 5, Math.round(z.y) - h - 3, 10, 3); ctx.fillStyle = '#e5484d'; ctx.fillRect(Math.round(z.x) - 4, Math.round(z.y) - h - 2, Math.max(1, Math.round(8 * z.hp / z.max)), 1); } z._e = { r: true, water: true }; }]);
  return true;
}
const wkRope = (x0, y0, x1, y1) => { ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1.5; for (const [w, c] of [[1.5, '#3a2418'], [.75, '#d8b77c']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 6, x1, y1); ctx.stroke(); } };
function wkDraw(L) {
  for (const w of WKS) { if (!vis(w.x, w.y, 130)) continue; const s = wkSt(w), D = w.D; hdDrawWreck(w.k, w.x, w.y, L, { crates: s.dc || 0 });
    if (G.boat && Math.hypot(G.boat.x - w.x - D.tie[0], G.boat.y - w.y - D.tie[1]) < 60) L.push([G.boat.y - .1, () => wkRope(w.x + D.up[0] + 5, w.y + D.up[1] + 2, G.boat.x + 5, G.boat.y - 2)]);
    if (Math.hypot(G.p.x - w.x, G.p.y - w.y) < 150) { const bob = Math.floor(time * 2) % 2; D.dcrate.forEach(([x, y], k) => { if (!wkBit(s.dc, k)) L.push([w.y + 200, () => at('b_ex', w.x + x - 4, w.y + y - 24 - bob)]); }); if (!s.o) L.push([w.y + 200, () => at('b_ex', w.x + D.hatch[0] - 4, w.y + D.hatch[1] - 18 - bob)]); } }
  if (SMLAIR && smBossUp() && !G.zs.some(z => z.type === 'falselight') && vis(SMLAIR[0], SMLAIR[1], 60)) L.push([SMLAIR[1], () => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, SMLAIR[0], SMLAIR[1] - 20, 26 + Math.sin(time * 3) * 2, [[0, 'rgba(255,240,190,.9)'], [.3, 'rgba(255,200,100,.4)'], [1, 'rgba(255,170,60,0)']]); ctx.restore(); }]);
}
function wkHoldDraw(L) { const w = wkHold(G.p.x, G.p.y); if (!w) return; const s = wkSt(w); hdDrawHold(w.l, w.tx, w.ty, L, { chest: s.o ? 1 : 0, crates: s.c || 0 }); const bob = Math.floor(time * 2) % 2; w.H.crates.forEach((t, k) => { if (!wkBit(s.c, k)) { const [x, y] = wkPt(w, t); L.push([y + 60, () => at('b_ex', x - 4, y - 22 - bob)]); } }); if (!s.o && wkKey(w)) { const [x, y] = wkPt(w, w.H.chest); L.push([y + 60, () => at('b_coin', x - 5, y - 26 - bob)]); } }
function wkHoldBg() { ctx.fillStyle = '#0a0810'; ctx.fillRect(camX - 4, camY - 4, VW + 8, VH + 8); return true; }
function smCaveLights(l) { const w = wkHold(G.p.x, G.p.y); if (!w) return; hdLights(w.l, w.tx, w.ty, l); const [u, v] = wkPt(w, w.H.chest); l.push(llOn() ? [u, v + 10, 26, 'warm', 14] : [u, v - 4, 22, 'warm']); }
function smLights(l, fl) { if (SMLAIR && smBossUp() && !G.zs.some(z => z.type === 'falselight') && vis(SMLAIR[0], SMLAIR[1], 90)) l.push([SMLAIR[0], SMLAIR[1] - 20, 60 + fl, 'warm']); for (const z of G.zs) { if (z.layer || !SEAM[z.type] || !vis(z.x, z.y, 90)) continue; if (z.type === 'stinger') l.push([z.x, z.y - 6, z.chg > 0 ? 28 : 17, 'algae']); if (z.type === 'falselight') l.push([z.x + Math.cos(z.ha || 0) * 18, z.y - 20 + Math.sin(z.ha || 0) * 12, z.under > 0 ? 26 : 62 + fl, 'warm']); } for (const w of WKS) if (vis(w.x, w.y, 90)) l.push([w.x + w.D.hatch[0], w.y + w.D.hatch[1], 24 + fl * .6, 'warm'], [w.x + w.D.up[0], w.y + w.D.up[1], 16, 'warm']); }
function wkMini(g) { const s = G.x.wks || {}; for (const w of WKS) { const q = s[w.i]; if (!q || !q.s) continue; const x = w.x / MMS | 0, y = w.y / MMS | 0; g.fillStyle = '#2b1a12'; g.fillRect(x - 3, y, 7, 3); g.fillRect(x - 1, y - 4, 3, 5); g.fillStyle = q.o ? '#8d7a6a' : '#e8a865'; g.fillRect(x - 2, y, 5, 2); g.fillRect(x, y - 3, 1, 4); }
  if (G.x.flSeen && smBossUp() && SMLAIR) { const x = SMLAIR[0] / MMS | 0, y = SMLAIR[1] / MMS | 0; g.fillStyle = '#1a1224'; g.fillRect(x - 2, y - 2, 5, 5); g.fillStyle = Math.floor(time * 2) % 2 ? '#fff2b0' : '#ffc23e'; g.fillRect(x - 1, y - 1, 3, 3); } }
Object.assign(TIPS, { wreck: ['A shipwreck', 'Sail up to it and press {act} to tie up. There are crates on deck, and a hatch down to the hold. It fills up again after about 10 days.'], hold: ['In the hold', 'The captain carries the key to the big chest. Its lid shows your chances before you open it. Further from home: better chances, worse crew.'], sea: ['Something in the water', 'A fin circles before it rams. Jellies ring before they sting. A marked patch of water means move. You can fight from the boat, or outrun most of it.'] });
{ const m = mobLv; mobLv = z => z.wk ? Math.min(m(z), WKS[z.wk - 1].lv) : m(z); } // a crew is as good as its wreck
XT.sea = { kill: z => { z.under = 0; hurtZombie(z, 9999, 1, 0); }, wrecks: () => WKS, lair: () => SMLAIR, rocks: () => SMROCK, st: i => wkSt(WKS[i]), tier: smTier, zone: wkZone, add: (k, x, y, tr = 2) => { const z = smAdd(k, x, y, tr); z.rise = 0; if (k === 'shellback') { z.rx = x; z.ry = y; } if (k === 'reacher') { z.under = 1; z.tm = 0; } return z; }, spawn: k => smSpawn(G.p, smTier(G.p.x, G.p.y), k), board: i => wkBoard(WKS[i]), down: i => wkDown(WKS[i]), open: i => wkOpen(WKS[i]), foes: (i, L) => wkFoes(WKS[i], L), px: (i, t) => wkPx(WKS[i], t), send: () => { const o = {}; wkSend(o); return o; }, mirror: wkMirror, apply: wkApply, sting: () => SMSTING, tick: smTick, odds: wkOdds };
