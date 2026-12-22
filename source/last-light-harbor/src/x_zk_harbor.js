// ================= the harbor: eight ruins south of camp that you rebuild one at a time =================
const HB = [
  { id: 'supply', n: 'Supply pier', c: { coins: 60, wood: 20 }, d: 'A crate of supplies comes in with the tide every morning.', spr: 'hb_supply', at: [-26, -46], w: 30, h: 10 },
  { id: 'lamps', n: 'Harbor lamps', c: { coins: 90, scrap: 4 }, d: 'Five lamps along the shore. Nights bring 10% fewer dead.', spr: 'hb_lamp', at: [-52, -20], w: 6, h: 5 },
  { id: 'net', n: 'Net shed', c: { coins: 130, wood: 15, fiber: 10 }, d: '+3 food every morning, and every fish you catch counts double.', spr: 'hb_net', at: [-150, -30], w: 42, h: 16 },
  { id: 'stall', n: 'Market stall', c: { coins: 190, wood: 20 }, d: 'A trader who never leaves, with new offers every day. They also buy what you have too much of.', spr: 'hb_stall', at: [-74, -44], w: 40, h: 12 },
  { id: 'yard', n: 'Boatyard', c: { coins: 270, wood: 30, scrap: 6 }, d: 'Your boats sail 30% faster.', spr: 'hb_yard', at: [-62, 26], w: 50, h: 14 },
  { id: 'inn', n: 'The Second Lantern inn', c: { coins: 360, wood: 40, stone: 30 }, d: 'Three more beds, and a stranger with a story stops by every morning.', spr: 'hb_inn', at: [-112, -62], w: 34 * 1.6, h: 18 },
  { id: 'bell', n: 'Harbor bell', c: { coins: 440, scrap: 10, stone: 15 }, d: 'It rings for trouble by day, wherever you are. Sieges bring a quarter fewer dead.', spr: 'hb_bell', at: [14, -74], w: 20, h: 12 },
  { id: 'light', n: 'The Last Light', c: { coins: 750, stone: 50, scrap: 12 }, d: 'A lighthouse of your own. Nights bring 15% fewer dead, and there are two more beds in the keeper\'s room.', spr: 'hb_light', at: [-122, 44], w: 30, h: 16 },
];
var HLAMPS = [];
const harborSt = () => (G.x.harb = G.x.harb || {});
const harborHas = id => !!(G && G.x && G.x.harb && G.x.harb[id] === 1);
const harborN = () => G && G.x && G.x.harb ? HB.filter(b => G.x.harb[b.id]).length : 0;
const harborBeds = () => (harborHas('inn') ? 3 : 0) + (harborHas('light') ? 2 : 0);
const harborWave = () => (harborHas('lamps') ? .9 : 1) * (harborHas('light') ? .85 : 1) * (G.x.night === 'siege' && harborHas('bell') ? .75 : 1);
const fixCost = b => ({ coins: Math.round(b.c.coins * .2) });
function harborGen() {
  const used = [[DOCK.x0 - 8, DOCK.y0 - 20, DOCK.x1 + 8, DOCK.y1], [PYRE.x - 16, PYRE.y - 14, PYRE.x + 16, PYRE.y + 12]];
  const fits = (x, y, w, h) => { const a = [x - w / 2 - 4, y - h - 4, x + w / 2 + 4, y + 6]; for (let u = a[0]; u <= a[2]; u += 6) for (let v = a[1]; v <= a[3]; v += 5) if (tAt(u, v) < 4) return false; return !used.some(b => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]); };
  const clear = (x, y, w, h) => { const T = 26; for (let i = NODES0.length - 1; i >= 0; i--) { const n = NODES0[i]; if (n.x > x - w / 2 - 12 && n.x < x + w / 2 + 12 && n.y > y - h - 18 && n.y < y + T) NODES0.splice(i, 1); }
    for (let i = props.length - 1; i >= 0; i--) { const o = props[i]; if (o.x > x - w / 2 - 14 && o.x < x + w / 2 + 14 && o.y > y - h - 14 && o.y < y + T) { propGrid.remove(o); props.splice(i, 1); } } };
  for (const b of HB) { const X = DOCK.x0 + b.at[0], Y = DOCK.y0 + b.at[1]; let P = null;
    for (let r = 0; r < 220 && !P; r += 6) for (let k = 0; k < Math.max(1, r / 4); k++) { const a = k / Math.max(1, r / 4) * 6.283, x = Math.round(X + Math.cos(a) * r), y = Math.round(Y + Math.sin(a) * r * .8); if (y > CAMP.y1 + 60 && fits(x, y, b.w, b.h)) { P = [x, y]; break; } }
    [b.x, b.y] = P || [X, Y]; used.push([b.x - b.w / 2 - 6, b.y - b.h - 8, b.x + b.w / 2 + 6, b.y + 10]); clear(b.x, b.y, b.w, b.h);
    if (b.id !== 'lamps') XB.push([b.x - b.w / 2 + 2, b.y - b.h, b.x + b.w / 2 - 2, b.y - 1, () => G && G.x && G.x.harb && G.x.harb[b.id]]); }
  const L = HB.find(b => b.id === 'lamps'); HLAMPS = [[L.x, L.y]];
  for (const [dx, dy] of [[-96, -8], [-8, -28], [-24, 22], [-140, 4], [22, -40], [-62, -64]]) { const X = DOCK.x0 + dx, Y = DOCK.y0 + dy; for (let r = 0; r < 60; r += 5) { const x = X + (r % 2 ? r : -r), y = Y - r / 3; if (HLAMPS.length < 5 && tAt(x, y) >= 4 && tAt(x, y + 6) >= 3 && !used.some(b => x > b[0] - 3 && x < b[2] + 3 && y > b[1] && y < b[3] + 3)) { HLAMPS.push([Math.round(x), Math.round(y)]); break; } } }
  for (const [x, y] of HLAMPS) clear(x, y - 4, 2, 2);
}
function harborBuy(b) {
  const st = harborSt(); if (st[b.id] === 1) return; const broke = st[b.id] === 2, c = broke ? fixCost(b) : b.c; if (!has(c)) return toast(`You need ${costTxt(c)}`); pay(c);
  if (coopGuest()) { evPush('hb', b.id); st[b.id] = 1; } else harborBuilt(b, broke); closeMenu();
}
function harborBuilt(b, broke) {
  harborSt()[b.id] = 1; storyTell('built', b.id); G.shake = .2; for (let i = 0; i < 4; i++) burst(b.x + (rand() - .5) * b.w, b.y - 8 - rand() * 20, i % 2 ? '#e8a865' : '#fff3c4', 12, 45); jingle(); gainXP(broke ? 8 : 25 + HB.indexOf(b) * 6);
  const n = harborN(); banner(broke ? `${b.n}: open again` : `${b.n} rebuilt`, broke ? 'Good as new.' : `${b.d} (${n} of ${HB.length})`); G.x.bannerT = 7; TOWNKEY = '';
  if (n === HB.length && !G.x.harbDone) { G.x.harbDone = G.day; G.p.max += 2; G.p.hp = G.p.max; tellSoon('Last Light Harbor', 'Every ruin has a roof again', ['Someone has painted the name on the end of the pier. The letters lean to the left. Nobody will say who did it.', 'You count eight buildings, and lamps in all of them. The first night here you had half a fence and a fire. (+2 max hearts)'], 'survivor'); }
  autosave();
}
function openHarbor(far) {
  openPanel('The harbor', () => { const st = harborSt(), n = harborN();
    return `<p>${n === HB.length ? 'Everything is standing again.' : 'Eight ruins south of camp, by the dock. Each one you rebuild helps you for good.'} <b>${n} / ${HB.length}</b></p>` + HB.map((b, i) => { const s = st[b.id], c = s === 2 ? fixCost(b) : b.c;
      return `<div class="rec"><div class="pic"><img src="${artURL(`sprites/world_${b.spr}.png`)}" alt="" style="object-fit:contain"></div><div><b>${esc(b.n)}${s === 2 ? ' (smashed)' : ''}</b><small>${esc(b.d)}</small>${s === 1 ? '' : `<small>${costHTML(c)}</small>`}</div>${s === 1 ? '<button class="btn" disabled>Built</button>' : far ? `<button class="btn small" data-hs="${i}">Show me</button>` : `<button class="btn" data-hb="${i}" ${has(c) ? '' : 'disabled'}>${s === 2 ? 'Repair' : 'Rebuild'}</button>`}</div>`; }).join(''); }, B => {
    B.querySelectorAll('[data-hb]').forEach(b => b.onclick = () => harborBuy(HB[+b.dataset.hb]));
    B.querySelectorAll('[data-hs]').forEach(b => b.onclick = () => showMe('hb:' + HB[+b.dataset.hs].id)); });
}
const harborNear = (p, m = 14) => HB.find(b => p.x > b.x - b.w / 2 - m && p.x < b.x + b.w / 2 + m && p.y > b.y - b.h - m && p.y < b.y + m + 6);
// a building that goes up around you puts you down in front of it
function harborFree(p) { if (p.layer || p.boat || Math.hypot(p.x - DOCK.x0, p.y - DOCK.y0) > 420) return; for (const b of HB) if (b.id !== 'lamps' && G.x.harb && G.x.harb[b.id] && p.x > b.x - b.w / 2 + 1 && p.x < b.x + b.w / 2 - 1 && p.y > b.y - b.h && p.y < b.y - 1) { p.y = b.y + 2; return; } }
function harborContext() {
  const p = G.p; if (p.layer || p.boat || Math.hypot(p.x - DOCK.x0, p.y - DOCK.y0) > 420) return null; const S = shipContext(); if (S) return S; if (G.crates.some(c => c.hb && Math.hypot(c.x + 4 - p.x, c.y + 8 - p.y) < 11)) return null; const h = ruinContext(p); return h || townContext();
}
function ruinContext(p) {
  if (G.npcs.some(n => Math.hypot(n.x - p.x, n.y - p.y) < 9)) return null; if (dockAt(p.x, p.y) || Math.hypot(p.x - PYRE.x, p.y - PYRE.y - 3) < 16 || G.boat && Math.hypot(G.boat.x - p.x, G.boat.y - p.y) < 16) return null; const b = harborNear(p); if (!b) return null; const s = G.x.harb && G.x.harb[b.id];
  if (s === 1) { if (b.id === 'stall' && G.phase === 'day') return { t: 'Harbor market', fn: openMarket }; if (b.id === 'bell') return { t: 'Ring the harbor bell', fn: ringBell }; return null; }
  return { t: s === 2 ? `Repair: ${b.n}` : `Rebuild: ${b.n}`, fn: () => openHarbor(false) };
}
var BELLT = 0; function ringBell() { if (time - BELLT < 1.5) return; BELLT = time; sfx(392, 1.6, 'sine', .09, -8); setTimeout(() => sfx(784, .9, 'sine', .035, -10), 20); const p = G.p; G.shake = .06; toast(G.x.won ? 'Somewhere out at sea, a ship\'s horn answers' : 'It carries a very long way. Nothing answers yet'); }
// ---- the market: new offers every day, and a limited purse for what you want to sell ----
const SELL = { wood: 1, stone: 1, fiber: 1, food: 2, scrap: 3 };
function openMarket() {
  const x = G.x; if (coopGuest()) return toast('The trader only keeps one ledger: ask the host to trade here'); if (x.mktDay !== G.day) { x.mktDay = G.day; x.mktCoins = 30 + G.day * 2 + (x.won ? 30 : 0); x.mkt = TRADES.slice().sort(() => rand() - .5).slice(0, 4).map(([g, r]) => [g, r, 3]); }
  const tx = o => Object.entries(o).map(([k, n]) => `${n} ${RNAME[k]}`).join(' + ');
  openPanel('Harbor market', () => `<p>Fresh offers every morning, three of each.</p>` + x.mkt.map(([g, r, n = 3], i) => `<div class="rec"><div class="pic"><img src="${itemIcon(Object.keys(r)[0])}" alt=""></div><div><b>${esc(tx(r))}</b><small>for ${esc(tx(g))}${n ? ` · ${n} left` : ''}</small></div><button class="btn" data-mk="${i}" ${n > 0 && has(g) ? '' : 'disabled'}>${n > 0 ? 'Trade' : 'Sold out'}</button></div>`).join('')
    + `<p><b>Sell what you don't need</b> · the trader has ${x.mktCoins} coins left today</p>` + Object.entries(SELL).map(([k, v]) => `<div class="rec"><div class="pic"><img src="${itemIcon(k)}" alt=""></div><div><b>10 ${esc(iname(k).toLowerCase())}</b><small>You have ${G.res[k]}</small></div><button class="btn" data-sl="${k}" ${G.res[k] >= 10 && x.mktCoins >= v * 10 ? '' : 'disabled'}>+${v * 10} coins</button></div>`).join(''), B => {
    B.querySelectorAll('[data-mk]').forEach(b => b.onclick = () => { const o = x.mkt[+b.dataset.mk], [g, r, n = 3] = o; if (n <= 0 || !has(g)) return; o[2] = n - 1; pay(g); toast(gain(r)); sfx(660, .12, 'square', .05, 200); refreshPanel(); });
    B.querySelectorAll('[data-sl]').forEach(b => b.onclick = () => { const k = b.dataset.sl, v = SELL[k] * 10; if (G.res[k] < 10 || x.mktCoins < v) return; G.res[k] -= 10; x.mktCoins -= v; G.coins += v; sfx(880, .1, 'square', .05, 100); refreshPanel(); }); });
}
function harborDawn(msgs) {
  if (coopGuest()) return;
  if (harborHas('supply')) { const b = HB[0]; if (!G.crates.some(c => c.hb)) G.crates.push({ x: b.x - 4, y: b.y + 4, chest: true, hb: 1 }); }
  if (harborHas('net')) { G.res.food += 3; msgs.push('the net shed brings 3 food'); }
  if (harborHas('inn') && G.npcs.filter(n => n.inn).length < 2) { const b = HB.find(b => b.id === 'inn'), role = pickOne(Object.keys(ROLES)); G.npcs.push({ kind: 'quest', name: freeName(), role, spr: ROLES[role].spr, x: b.x + (G.npcs.some(n => n.inn && n.x > b.x - 5) ? -14 : 4), y: b.y + 14, face: -1, wa: -1, wt: 1e9, inn: 1, keep: 1 }); }
}
// ---- drawing ----
function harborDraw(L) {
  if (Math.hypot(camX + VW / 2 - DOCK.x0 + 60, camY + VH / 2 - DOCK.y0) > 480) return; const st = G.x.harb || {}, night = G.phase !== 'day';
  for (const b of HB) { if (!vis(b.x, b.y, 80)) continue; const s = st[b.id];
    if (b.id === 'lamps') { if (s) for (const [x, y] of HLAMPS) L.push([y, () => { wPivot('hb_lamp', x, y); if (s === 2) { ctx.fillStyle = '#2b2a33'; ctx.fillRect(x + 1, y - 15, 4, 4); } }]); else L.push([b.y, () => { ctx.fillStyle = '#2b2a33'; ctx.fillRect(b.x - 1, b.y - 7, 2, 7); ctx.fillStyle = '#6a6778'; ctx.fillRect(b.x - 1, b.y - 7, 1, 7); ctx.fillStyle = '#2b2a33'; ctx.fillRect(b.x + 2, b.y - 1, 9, 2); }]); }
    else if (s) L.push([b.y, () => { wPivot(b.spr, b.x, b.y); if (s === 2) { wPivot('hb_ruin', b.x, b.y + 3); if (rand() < .15) G.parts.push({ x: b.x + (rand() - .5) * b.w * .6, y: b.y - 14, vx: 2, vy: -16, life: .9, col: '#4a4555', layer: 0 }); } if (b.id === 'inn' && night && rand() < .06) G.parts.push({ x: b.x + 9, y: b.y - 44, vx: 3, vy: -14, life: .9, col: '#d9d4b4', layer: 0 }); }]);
    else L.push([b.y - 4, () => wPivot('hb_ruin', b.x, b.y)]);
    if (s !== 1 && Math.hypot(G.p.x - b.x, G.p.y - b.y) < 90) L.push([b.y + 60, () => at('b_ham', b.x - 4, b.y - 30 - Math.floor(time * 2) % 2)]);
  }
  townDraw(L);
}
function harborLights(l, fl) { const st = G.x.harb; if (!st || Math.hypot(G.p.x - DOCK.x0, G.p.y - DOCK.y0) > 520) return;
  if (st.lamps === 1) for (const [x, y] of HLAMPS) l.push([x + 3, y - 13, 34 + fl, 'fire']); for (const [id, dx, dy, r] of [['inn', 0, -14, 46], ['net', 6, -10, 22], ['stall', -12, -10, 24], ['light', 0, -45, 120]]) if (st[id] === 1) { const b = HB.find(b => b.id === id); l.push([b.x + dx, b.y + dy, r + fl, 'warm']); } }
function harborMini(g) { const st = G.x.harb || {}; for (const b of HB) { const s = st[b.id]; g.fillStyle = s === 1 ? '#ffd24a' : s === 2 ? '#e5484d' : '#6a6778'; g.fillRect(b.x / MMS | 0, b.y / MMS | 0, 1, 1); } }
XT.harbor = { list: () => HB.map(b => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, st: (G.x.harb || {})[b.id] || 0, c: b.c })), build: id => harborBuilt(HB.find(b => b.id === id)), buy: id => harborBuy(HB.find(b => b.id === id)), open: openHarbor, lamps: () => HLAMPS, market: openMarket, dawn: harborDawn, wave: harborWave };
