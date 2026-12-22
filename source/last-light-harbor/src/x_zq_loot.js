// ================= loot: one set of odds for everything that drops something =================
// lv (0 to 10) says how hard the thing was. Rare needs lv 2, epic lv 4, legendary lv 6: an easy kill can never give them.
const LOOTN = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'], LOOTC = ['#d8d2c4', '#7fd36a', '#5fb0ff', '#c07bff', '#ffb03a'];
LCOL.lt1 = '127,211,106'; LCOL.lt2 = '95,176,255'; LCOL.lt3 = '192,123,255'; LCOL.lt4 = '255,176,58';
// how hard each enemy is. The bosses are 7 and up
const MOBLV = { walker: .5, drowned: 1, gloombat: 1, glowslime: 1, crab: 1, climber: 1.5, hound: 1.5, runner: 1.5, lurker: 1.5, burrower: 1.5, creeper: 2, sailor: 2, bloater: 2, spitter: 2, shield: 2, bomber: 2, ghost: 2, frost: 2.5, magma: 2.5, breaker: 3, stalker: 3, miner: 3, geode: 5, captain: 7, king: 7.5, hive: 7.5, brood: 7.5, warden: 8, mother: 10 };
const LOOTSEED = ['seed_corn', 'seed_herb', 'seed_pumpkin'].filter(k => ITEMDEF[k]), LOOTISLE = ['coconut', 'ice', 'obsidian', 'glyph', 'brass', 'lily'].filter(k => ITEMDEF[k]);
// what other parts of the game put in the pools: each entry is a function(tier) that gives a list of [weight, id, from, to]
const LOOTMORE = [];
function lootWeights(lv) {
  lv = Math.max(0, Math.min(10, +lv || 0));
  return [100 - 7 * lv, 8 + 6 * lv, lv >= 2 ? 3 * lv - 3 : 0, lv >= 4 ? .7 * Math.pow(lv - 3, 1.3) : 0, lv >= 6 ? .35 * Math.pow(lv - 5, 1.3) : 0];
}
function lootOdds(lv) { const w = lootWeights(lv), s = w.reduce((a, b) => a + b, 0); return w.map(v => v / s * 100); }
function lootTier(lv, least = 0) { const w = lootWeights(lv); let s = 0; for (let i = least; i < 5; i++) s += w[i]; let r = rand() * s; for (let i = least; i < 5; i++) if ((r -= w[i]) < 0) return i; return least; }
// one-of-a-kind things: not twice in one haul, and not while one still lies on the ground
const lootLying = id => !!(G.x && G.x.ldrops || []).some(d => d.id === id);
function lootPool(t, skip) {
  const ok = id => !skip.has(id) && !lootLying(id), L = [];
  if (t === 0) L.push([14, 'fiber', 2, 3], [14, 'wood', 2, 4], [12, 'stone', 2, 3], [10, 'scrap', 1, 2], [10, 'food', 1, 2], [14, 'coins', 2, 5], [6, 'arrow', 2, 4]);
  if (t === 1) { L.push([12, 'bandage', 1, 1], [12, 'coins', 8, 14], [9, 'arrow', 5, 8], [9, 'scrap', 3, 5], [5, 'token', 1, 1]); for (const k of LOOTSEED) L.push([4, k, 1, 2]); for (const k of LOOTISLE) L.push([2, k, 1, 1]); }
  if (t === 2) L.push([12, 'gapple', 1, 1], [10, 'mapfrag', 1, 1], [10, 'moon', 1, 1], [12, 'coins', 25, 40], [8, 'shot', 6, 10], [6, 'token', 3, 5]);
  if (t === 3) { L.push([10, 'heartfruit', 1, 1], [10, 'whetstone', 1, 1], [8, 'moon', 2, 3]); for (const a of freeScrolls()) if (ok('sc_' + a.id)) L.push([4, 'sc_' + a.id, 1, 1]); for (const b of freeBps()) if (ok('bp_' + b.id)) L.push([5, 'bp_' + b.id, 1, 1]); for (const w of WEAPONS) if (w.rare && !invCount(w.id) && ok(w.id)) L.push([4, w.id, 1, 1]); }
  if (t === 4) { for (const r of freeRelics()) if (ok('rl_' + r.id)) L.push([4, 'rl_' + r.id, 1, 1]); L.push([6, 'coins', 120, 160], [6, 'heartfruit', 2, 2]); }
  for (const f of LOOTMORE) for (const q of f(t) || []) L.push(q);
  return L.filter(q => q[1] === 'coins' || q[1].startsWith('rl_') || ITEMDEF[q[1]] || WBY[q[1]] || RNAME[q[1]]);
}
function lootOne(t, skip) {
  const L = lootPool(t, skip); let r = rand() * L.reduce((a, q) => a + q[0], 0), pick = L[0]; for (const q of L) if ((r -= q[0]) < 0) { pick = q; break; }
  const [, id, a, b] = pick; if (/^(rl_|sc_|bp_)/.test(id) || WBY[id]?.rare) skip.add(id); return { id, n: a + Math.floor(rand() * (b - a + 1)), tier: t };
}
function lootRoll(lv, n = 1, least = 0) { const out = [], skip = new Set(); for (let i = 0; i < Math.min(12, n); i++) out.push(lootOne(lootTier(lv, i ? 0 : least), skip)); return out; }
const lootRelic = id => id.startsWith('rl_') ? RELICS.find(r => r.id === id.slice(3)) : null;
const lootName = id => id === 'coins' ? 'coins' : lootRelic(id)?.name || iname(id);
const lootIcon = id => { const r = lootRelic(id); return r ? PI[r.id].toDataURL() : id === 'coins' ? IC.coins : itemIcon(id); };
function lootGive(list) {
  const sum = new Map(); for (const q of list || []) { const o = sum.get(q.id) || { id: q.id, n: 0 }; o.n += q.n; sum.set(q.id, o); }
  const out = []; for (const { id, n } of sum.values()) {
    const r = lootRelic(id); if (id.startsWith('rl_') && (!r || G.relics[r.id])) { out.push(gain({ coins: 60 })); continue; }
    if (r) { G.relics[r.id] = 1; if (r.id === 'ironheart') { G.p.max += 2; G.p.hp += 2; } out.push(r.name); continue; }
    if (id === 'coins') { out.push(gain({ coins: n })); continue; }
    give(id, n); if (WBY[id]?.rare && WBY[id].ammo) give(WBY[id].ammo, 12); out.push(n > 1 ? `+${n} ${iname(id)}` : iname(id));
  } return out.join(', ');
}

// ---- on the ground ----
const LDMAX = 60; let LDG = null, LDSAY = [], LDSAYT = 0, LDFULL = -9; const LDIMG = {};
const ldrops = () => G.x.ldrops || (G.x.ldrops = []);
function ldPut(q, x, y, l) { // small hop to a free spot next to where it fell
  let tx = x, ty = y; const deck = !l && wkDeck(x, y), sea = !l && tAt(x, y) <= 2; for (let i = 0; i < 14; i++) { const a = rand() * 6.283, r = 5 + rand() * 9, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r * .8; if (l === 1 ? !cSolidPx(nx, ny) : l ? true : deck ? wkDeck(Math.round(nx), Math.round(ny)) : sea ? tAt(nx, ny) <= 2 : tAt(nx, ny) >= 3 && !wallAt(nx, ny, false, 0)) { tx = nx; ty = ny; break; } }
  const D = ldrops(); D.push({ x: Math.round(tx), y: Math.round(ty), l, id: q.id, n: q.n, tier: q.tier, a: 0, fx: Math.round(x - tx), fy: Math.round(y - ty) });
  while (D.length > LDMAX) { const m = Math.min(...D.map(d => d.tier)); D.splice(D.findIndex(d => d.tier === m), 1); }
}
function ldHere(x, y, layer, lv, n, least) {
  const L = lootRoll(lv, n, least), top = Math.max(0, ...L.map(q => q.tier)); for (const q of L) ldPut(q, x, y, layer | 0);
  if (top >= 2 && (layer | 0) === G.p.layer) { sfx([0, 0, 660, 784, 988][top], .22, 'triangle', .06, 200); setTimeout(() => sfx([0, 0, 880, 1047, 1319][top], .3, 'triangle', .05, 120), 120); } return L;
}
// drop something for everybody: in co-op each player sees and rolls their own
function lootDrop(x, y, layer, lv, n = 1) { if (!G || G.visit) return []; if (!coopGuest()) evPush('dr', Math.round(x), Math.round(y), layer | 0, Math.round(lv * 10) / 10, n, 100, 0); return ldHere(x, y, layer, lv, n, 0); }
const mobEasy = z => (MOBLV[z.type] ?? 1) <= 1 && !z.elite && !z.boss;
function mobLv(z) {
  let v = MOBLV[z.type] ?? 1; const easy = mobEasy(z); if (z.sc && z.sc < 1) return Math.min(v, .5); if (z.elite) v += 1.5; if (z.boss && v < 7) v = 7;
  if (!z.layer && !z.boss) v += tierAt(z.x, z.y) * .25; v += Math.min(1.5, (G.day || 1) * .05); return Math.min(10, easy ? Math.min(v, 1.9) : v);
}
const lootBoss = z => !!z.boss || (MOBLV[z.type] ?? 0) >= 7;
const mobChance = z => lootBoss(z) ? 1 : (z.elite ? .6 : Math.min(.6, .1 + .04 * mobLv(z))) * (z.sc && z.sc < 1 ? .4 : 1);
function lootKill(z) { // from xKill
  if (!z || G.visit || coopGuest()) return; const lv = mobLv(z), boss = lootBoss(z), c = mobChance(z), n = boss ? 3 : 1, p = G.p, l = z.layer | 0;
  evPush('dr', Math.round(z.x), Math.round(z.y), l, Math.round(lv * 10) / 10, n, Math.round(c * 100), boss ? 1 : 0);
  if (Math.hypot(z.x - p.x, z.y - p.y) > 600 || l !== p.layer || rand() >= c) return; ldHere(z.x, z.y, l, lv, n, boss ? 1 : 0);
}
function lootApply(e) { // a guest hears that something fell
  if (e[1] === 'kc' && coopGuest() && armSet('watch')) G.res.coins += Math.ceil((num(e[2], 0, 50) | 0) * .5);
  if (e[1] !== 'dr') return false; if (!coopGuest()) return true; const x = num(e[2], 0, WW), y = num(e[3], 0, WH), l = num(e[4], 0, 9) | 0, p = G.p;
  if (l !== p.layer || Math.hypot(x - p.x, y - p.y) > 600 || rand() * 100 >= num(e[7], 0, 100)) return true; ldHere(x, y, l, num(e[5], 0, 10), num(e[6], 1, 6) | 0, e[8] ? 1 : 0); return true;
}
const LDLIFE = [90, 240, 900, 1e9, 1e9];
function ldCheck() { // a new game or a loaded one: keep only what makes sense; a guest starts with nothing on the ground
  LDG = G; LDSAY = []; let D = G.x.ldrops; if (!Array.isArray(D) || G.visit || coopGuest()) D = [];
  G.x.ldrops = D.filter(d => d && typeof d.id === 'string' && isFinite(d.x) && isFinite(d.y) && (d.id === 'coins' || lootRelic(d.id) || ITEMDEF[d.id] || WBY[d.id] || RNAME[d.id])).slice(-LDMAX).map(d => ({ x: +d.x, y: +d.y, l: d.l | 0, id: d.id, n: Math.max(1, Math.min(200, d.n | 0)), tier: Math.max(0, Math.min(4, d.tier | 0)), a: Math.max(1, +d.a || 1), fx: 0, fy: 0 }));
}
const bagRoom = (id, n) => { let s = 0; for (const q of G.inv) { if (!q) return true; if (q.id === id) s += STACK(id) - q.n; } return s >= n; };
function lootTick(dt) {
  if (LDG !== G || !Array.isArray(G.x.ldrops)) ldCheck(); if (G.visit) return; const D = G.x.ldrops, p = G.p, r = (p.boat ? 17 : 10) + (prize('magnet') ? 12 : 0);
  for (const d of D) {
    d.a += dt; if (d.a > LDLIFE[d.tier]) { d.gone = 1; continue; } if (d.a < .45 || d.l !== p.layer || G.x.dead || G.build || Math.hypot(d.x - p.x, d.y - p.y) > r) continue;
    if (d.id !== 'coins' && !lootRelic(d.id) && !bagRoom(d.id, d.n)) { if (time - LDFULL > 6) { LDFULL = time; toast(`Your bag is full. ${lootName(d.id)} stays on the ground`); } continue; }
    d.gone = 1; const txt = lootGive([d]); burst(d.x, d.y - 4, LOOTC[d.tier], 5 + d.tier * 4, 20 + d.tier * 6); sfx([520, 620, 740, 880, 1047][d.tier], .1, 'square', .035, 160); G.x.lootN = (G.x.lootN || 0) + 1; if (d.tier === 4) G.x.lootL = (G.x.lootL || 0) + 1;
    if (d.tier >= 3) { jingle(); const rl = lootRelic(d.id); banner(`${LOOTN[d.tier]}: ${lootName(d.id)}`, rl ? rl.d : ITEMDEF[d.id]?.d || WBY[d.id]?.d || `You found ${d.n}`); G.x.bannerT = 6; } else { LDSAY.push(txt + (d.tier ? ` (${LOOTN[d.tier].toLowerCase()})` : '')); LDSAYT = .25; }
    tip('loot');
  }
  if (D.some(d => d.gone)) G.x.ldrops = D.filter(d => !d.gone);
  if (LDSAY.length && (LDSAYT -= dt) <= 0) { toast(LDSAY.join(', ')); LDSAY = []; }
}
function ldPic(id) { let im = LDIMG[id]; if (!im) { im = LDIMG[id] = new Image(); im.src = lootIcon(id); } return im.complete && im.naturalWidth ? im : null; }
function lootDraw(L) { // call from any layer's draw list
  const l = G.p.layer; for (const d of G.x.ldrops || []) if (d.l === l && vis(d.x, d.y, 30)) L.push([d.y, () => {
    const left = LDLIFE[d.tier] - d.a; if (left < 6 && Math.floor(time * 6) % 2) return; const k = Math.min(1, d.a / .4), x = d.x + d.fx * (1 - k), y = d.y + d.fy * (1 - k), hop = Math.sin(k * Math.PI) * 9, bob = Math.sin(time * 3 + d.x) * 1.2, c = LOOTC[d.tier];
    ctx.save(); ctx.globalAlpha = d.tier ? .55 : .3; ctx.fillStyle = d.tier ? c : '#1a1224'; ctx.beginPath(); ctx.ellipse(x, y, 5 + d.tier * .8, 2 + d.tier * .3, 0, 0, 6.283); ctx.fill();
    if (d.tier && k >= 1) { const h = [0, 13, 20, 28, 38][d.tier], w = 3 + d.tier * .8, g = ctx.createLinearGradient(0, y, 0, y - h); g.addColorStop(0, c); g.addColorStop(1, c + '00'); ctx.globalAlpha = .5 + .12 * Math.sin(time * 4 + d.y); ctx.fillStyle = g; ctx.fillRect(x - w / 2, y - h, w, h); if (d.tier > 1) { ctx.globalAlpha = .85; ctx.fillRect(x - .5, y - h, 1, h); } }
    ctx.globalAlpha = 1; const im = ldPic(d.id); if (im) { const s = 9 / Math.max(im.width, im.height); ctx.drawImage(im, x - im.width * s / 2, y - hop - bob - 6 - im.height * s / 2, im.width * s, im.height * s); }
    if (d.tier && k >= 1 && Math.floor(time * 5 + d.x) % 4 === 0) px(x + Math.sin(time * 7 + d.y) * 6, y - 5 - (time * 9 + d.x) % (8 + d.tier * 5), c); ctx.restore(); }]);
}
function lootLights(lights) { for (const d of G.x.ldrops || []) if (d.tier && d.l === G.p.layer && vis(d.x, d.y, 40)) lights.push([d.x, d.y - 4, 9 + d.tier * 4, 'lt' + d.tier]); }

// ---- chests, barrels and sparkles: the everyday part of what they hold ----
function lootChest(tier) { const lv = { flot: 1, spot: 2.5, cave: 3 }[tier]; if (lv == null || rand() < .5) return false; const L = lootRoll(lv, 2); toast(lootGive(L)); sfx(L.some(q => q.tier >= 2) ? 880 : 520, .12, 'square', .05, 200); return true; }
// ---- the chances, on the Treasures tab ----
function lootTable() {
  const pc = v => v <= 0 ? '<td style="opacity:.35">0</td>' : `<td>${v < 1 ? v.toFixed(1) : Math.round(v)}%</td>`, L = [['Walking dead', .5, 12], ['Outer islands and caves', 3, 22], ['Stone sleepers', 5.5, 32], ['The great dead', 7.5, 100, 3], ['The Mother', 10, 100, 3]];
  return `<div class="ltab"><p><b>Loot chances.</b> The harder the fight, the better the find. Walk over what falls to pick it up.</p><table><tr><th></th><th>Drops</th>${LOOTN.map((n, i) => `<th><i style="background:${LOOTC[i]}"></i>${n}</th>`).join('')}</tr>${L.map(([n, lv, c, k]) => `<tr><th>${n}</th><td>${k ? k + ' things' : c + '%'}</td>${lootOdds(lv).map(pc).join('')}</tr>`).join('')}</table></div>`;
}
{ const st = document.createElement('style'); st.textContent = `.ltab{grid-column:1/-1;min-width:0}.ltab p{margin:0 0 4px}.ltab table{width:100%;border-collapse:collapse;font:13px/1.25 system-ui,sans-serif}.ltab th,.ltab td{padding:3px 5px;text-align:right;border-top:1px solid rgba(60,40,30,.2);font-weight:600}.ltab th:first-child{text-align:left}.ltab i{display:inline-block;width:9px;height:9px;margin-right:4px;border:1px solid #1a1224;border-radius:2px}@media(max-height:500px){.ltab table{font-size:11.5px}.ltab th,.ltab td{padding:2px 4px}}`; document.head.appendChild(st); }
TIPS.loot = ['Something dropped', 'Walk over drops to pick them up. The colour shows how good they are: grey, green, blue, purple, gold. Harder enemies drop better things. The Treasures tab lists the chances.'];
ACH.push(['loot1', 'Finders keepers', 'Pick up 25 drops', () => (G.x.lootN || 0) >= 25], ['lootL', 'Too good to use', 'Find something legendary on the ground', () => (G.x.lootL || 0) >= 1]);
XT.loot = { roll: (l, n, m) => lootRoll(l, n, m), odds: lootOdds, give: lootGive, drop: lootDrop, lv: mobLv, chance: mobChance, list: () => G.x.ldrops || [], more: LOOTMORE, table: lootTable, apply: lootApply, kill: lootKill, chest: lootChest, bound: MOBLV };
