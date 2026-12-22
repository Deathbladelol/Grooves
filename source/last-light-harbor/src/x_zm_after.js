// ================= the harbor fills up again, and life goes on after the ending =================
const after = () => !!(G && G.x && (G.x.won || G.x.wonWas));
const FOLK = ['Posy', 'Arlo', 'Bea', 'Halvard', 'Nadia', 'Emmet', 'Lotte', 'Silas', 'June', 'Rook'];
const FOLKL = ['I came for a week. That was before the soup.', 'You can see the light from the cape now. My mother cried. She does not cry.', 'Do you know how strange it is to hear a hammer and not a groan?', 'I sleep with my shoes on. Everybody does. Nobody talks about it.', 'The dead still come up the beach. But now there\'s a bell, and people who answer it.', 'Somebody hums in the evenings. I asked around. It\'s only the baker.', 'I had forgotten what a price was. Then I argued about one. It was lovely.', 'My grandfather built that pier. The first one. It leaned as well.', 'They say you had half a fence and a fire. I say that too now, like I was there.', 'If a mask washes up, burn it. That\'s the only rule we have.'];
const AFT = {
  leave: ['The supply ship slows down in the channel and you see your own light, on the right side of the rocks.', 'You lasted two months on the mainland. The beds were too soft and nobody looked at the sea. The harbor office asked who would take the job. You had already packed.', 'The dead still walk at night. There are fewer lies about why. There are jobs on the board, islands to sail to and a harbor to rebuild, and now ships that come back.'],
  stay: ['The first ship back brings nails, oranges and nine people who do not want to go home again.', 'The dead still walk at night. But the bell answers them now, and so do you.', 'There are jobs on the board, islands to sail to and a harbor to rebuild. Every day a ship brings what the harbor has earned.'],
  join: ['On the third morning the mask slips. You are standing in the surf with a bucket. Your own name comes back to you like a stubbed toe.', 'The others do not stop you when you walk up the beach. One of them, a young one, takes half a step after you.', 'Your camp is where you left it. The ships come only every second day, because half of the captains have heard about the humming. If you want it to end another way, light the signal fire again.'] };
const TALE = { w: () => (G.x.ending || 'stay') };
function afterStart() { const e = TALE.w(); G.x.aftSeen = 1; if (e === 'join' && G.x.choir) G.x.choir.mask = Math.min(1, G.x.choir.mask || 0); pages('Life goes on', 'After the ending', AFT[e] || AFT.stay, 'survivor', () => { banner('Your island, still', 'Everything you built is here. A ship comes to the dock by day. Every third night something will come for the harbor.'); G.x.bannerT = 8; autosave(); }); }
// ---- the supply ship, every day (every second day if the Choir got you) ----
const shipDay = () => after() && !G.x.ship && !G.x.fin && G.phase === 'day' && (TALE.w() !== 'join' || G.day % 2 === 0);
function supplyShip() { if (!shipDay()) return null; const a = G.t - 16, b = G.dayLen - 26 - G.t; if (a < 0 || b < 0) return null; const t = Math.min(8, a, b); return { ...shipPos({ t }), dock: t >= 8 }; }
const NEWS = ['"A baker in Port Ansel named a bun after you. It is not a very good bun."', '"Two other harbors have lit their lamps. They say yours was first. It wasn\'t, but nobody argues."', '"They\'ve stopped printing the island on the maps as a warning. Now it is only an island."', '"I passed a white mask floating off the cape. Face up. I didn\'t stop."', '"People ask me what the dead are like. I tell them that they are punctual."', '"There is weather coming. There is always weather coming."'];
function shipTalk() {
  const x = G.x, due = 4 + 3 * harborN() + (x.ends ? Object.keys(x.ends).length * 2 : 0), opts = [];
  if (coopGuest()) return say('Captain Odile Brask', 'Supply ship Second Chance', NEWS[G.day % NEWS.length], [['Safe water, captain', null]], 'trader');
  if (x.duesDay !== G.day) opts.push([`Collect the harbor's share (${due} coins and a crate)`, () => { x.duesDay = G.day; const g = gain({ coins: due, ...pickOne([{ wood: 10, stone: 6 }, { food: 6 }, { scrap: 4 }, { bandage: 2 }, { arrow: 12 }, { seed_pumpkin: 3 }]) }); jingle(); toast(g); autosave(); shipTalk(); }]);
  if (x.passDay !== G.day && beds() > G.members.length) opts.push(['Is anybody getting off here?', () => { x.passDay = G.day; const role = pickOne(Object.keys(ROLES)), nm = freeName(); say(nm, ROLES[role].d, `"I read about the light. Is there work?"`, [['There is always work', () => { joinPlain(nm, role); autosave(); }], ['Try the next harbor', () => toast(`${nm} waves until the ship is out of sight`)]], ROLES[role].spr); }]);
  opts.push(['Buy ship\'s stores', openStores], ['What is the news?', () => say('Captain Odile Brask', 'Supply ship Second Chance', NEWS[G.day % NEWS.length], [['Thank you', shipTalk]], 'trader')], ['Safe water, captain', null]);
  say('Captain Odile Brask', 'Supply ship Second Chance', x.duesDay === G.day ? '"All loaded. I sail before dark. I have learned that much about this place."' : `"Morning, harbor master. ${harborN() ? `${harborN()} lamps lit and nobody on the rocks.` : 'I tied up to a tree stump. We should talk about your harbor.'}"`, opts, 'trader');
}
const STORES = [[{ bandage: 3 }, 22], [{ gapple: 1 }, 45], [{ whetstone: 1 }, 40], [{ brass: 2 }, 30], [{ rocket: 2 }, 35], [{ seed_corn: 4, seed_herb: 2 }, 15], [{ heartfruit: 1 }, 90]];
function openStores() { openPanel('Ship\'s stores', () => `<p>Captain Brask carries the same things every trip, and never lowers a price.</p>` + STORES.map(([r, c], i) => `<div class="rec"><div class="pic"><img src="${itemIcon(Object.keys(r)[0])}" alt=""></div><div><b>${esc(Object.entries(r).map(([k, n]) => `${n} ${iname(k).toLowerCase()}`).join(' + '))}</b><small>${c} coins</small></div><button class="btn" data-st="${i}" ${G.coins >= c ? '' : 'disabled'}>Buy</button></div>`).join(''), B => B.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const [r, c] = STORES[+b.dataset.st]; if (G.coins < c) return; G.coins -= c; toast(gain(r)); sfx(660, .1, 'square', .05, 200); refreshPanel(); })); }
// ---- people in the harbor ----
var TOWN = [], TOWNKEY = '';
function townBuild() {
  const st = G.x.harb || {}, B = HB.filter(b => st[b.id] === 1 && b.id !== 'lamps'), key = [HB.map(b => st[b.id] || 0).join(''), after() ? 1 : 0, G.x.ending || '', G.x.minnow || 0].join('|'); if (key === TOWNKEY) return; TOWNKEY = key; TOWN = [];
  const spots = [[DOCK.x0 - 22, DOCK.y0 - 12], [DOCK.x0 + 6, DOCK.y0 - 6], ...B.map(b => [b.x + 6, b.y + 9])].filter(([x, y]) => tAt(x, y) >= 3 && !xBlock(x, y)); if (!spots.length || !B.length && !after()) return;
  const add = (spr, name, role, lines, k) => { const s = spots[k % spots.length]; TOWN.push({ spr, name, role, lines, x: s[0] + (hash(k, 7) - .5) * 12, y: s[1] + (hash(k, 8) - .5) * 6, spots, wt: hash(k, 9) * 6, face: 1, moving: 0 }); };
  if (after()) { const e = TALE.w(); add('jun', 'Jun', 'First mate, again', e === 'join' ? ['"I took mine off as well. I kept it, though. In a drawer. Is that bad?"', '"You hummed next to me and I almost said your name."'] : ['"I check the light every night. Left of the rocks. Left. I say it out loud."', '"I still know all of the songs. I just don\'t sing them near the water."', '"You kept the hat. I thought you were a dream with a hat on."'], 0);
    if (e !== 'join') add('maren', 'Maren', 'Used to be the Mother of Lanterns', ['"I clean the lamps. It turns out that was the only part I was ever good at."', '"Some of them still come up the beach at night because I taught them the way. I am sorry. I will be sorry for a long time."', '"You may keep being angry. I made room for it."'], 1); }
  const n = Math.min(7, B.length + (after() ? 2 : 0)); for (let k = 0; k < n; k++) add('town' + k % 6, FOLK[k], after() ? 'Lives in the harbor' : 'Moved into the harbor', [FOLKL[k], FOLKL[(k + 5) % FOLKL.length]], k + 2);
  if (G.x.minnow) add('minnow', 'Minnow', 'Head lamplighter', ['"I told the light which side the rocks are on. Every night. In case it forgets."'], 9);
}
const townOut = () => G.phase === 'day' && !G.p.layer && Math.hypot(G.p.x - DOCK.x0, G.p.y - DOCK.y0) < 520;
function townTick(dt) {
  if (!townOut()) return; townBuild(); const danger = G.zs.some(z => z.layer === 0 && z.hp > 0 && Math.hypot(z.x - DOCK.x0, z.y - DOCK.y0) < 190); TOWNOFF = danger;
  for (const t of TOWN) { t.wt -= dt; if (t.to) { const dx = t.to[0] - t.x, dy = t.to[1] - t.y, d = Math.hypot(dx, dy), s = 13 * dt; if (d < 3) { t.to = null; t.moving = 0; t.wt = 3 + rand() * 7; continue; } let nx = t.x + dx / d * s, ny = t.y + dy / d * s; const ok = (x, y) => tAt(x, y) >= 3 && !xBlock(x, y); if (!ok(nx, ny)) { if (ok(nx, t.y) && Math.abs(dx) > 2) ny = t.y; else if (ok(t.x, ny) && Math.abs(dy) > 2) nx = t.x; else if (ok(t.x, t.y + s)) { nx = t.x; ny = t.y + s; } else { t.to = null; t.moving = 0; t.wt = 2; continue; } } if ((t.walk = (t.walk || 0) + dt) > 25) { t.to = null; t.walk = 0; continue; } if (Math.abs(nx - t.x) > .01) t.face = nx > t.x ? 1 : -1; t.x = nx; t.y = ny; t.moving = (t.moving || 0) + dt; }
    else if (t.wt <= 0) { const s = pickOne(t.spots); t.to = [s[0] + (rand() - .5) * 14, s[1] + rand() * 5]; t.walk = 0; } }
}
var TOWNOFF = false;
function shipContext() {
  const p = G.p, S = supplyShip(); if (S && S.dock && Math.hypot(p.x - DOCK.x1, p.y - DOCK.y1 + 6) < 26) return { t: G.x.duesDay === G.day ? 'Talk to Captain Brask' : 'Meet the supply ship', fn: shipTalk };
  return null;
}
function townContext() {
  const p = G.p; if (!townOut() || TOWNOFF) return null; const t = nearest(TOWN, p.x, p.y, 12, o => [o.x, o.y]); if (!t) return null;
  return { t: `Talk to ${t.name}`, fn: () => { t.to = null; t.wt = 4; t.li = ((t.li ?? -1) + 1) % t.lines.length; say(t.name, t.role, t.lines[t.li], [['See you around', null]], OUTFIT[t.spr] ? OUTFIT[t.spr][0] : t.spr); } };
}
function townDraw(L) { if (!townOut() || TOWNOFF) return; for (const t of TOWN) if (vis(t.x, t.y)) L.push([t.y, () => drawPerson(t, t.spr, t.x, t.y)]); }
// ---- ships at sea and the ship at the dock ----
const seaShips = () => after() ? [0, 1, 2].map(k => { const sp = 7 + k * 2.5, W = 900, u = (time * sp + k * 330) % W, f = k % 2 ? -1 : 1; return { x: DOCK.x0 + (f > 0 ? u - W / 2 : W / 2 - u), y: DOCK.y1 + 95 + k * 62, f }; }).filter(s => tAt(s.x, s.y) <= 1 && tAt(s.x + s.f * 20, s.y) <= 1) : [];
function afterDraw(L) {
  if (G.p.layer) return; if (!iced()) for (const s of seaShips()) if (vis(s.x, s.y, 40)) L.push([s.y, () => drawBoat(s.x, s.y, 'sail', s.f, null)]);
  const S = supplyShip(); if (S && vis(S.x, S.y, 80)) L.push([S.y + 100, () => { at('x_ship', S.x, S.y + Math.round(Math.sin(time * 2))); if (S.dock && G.x.duesDay !== G.day && !coopGuest()) at('b_coin', DOCK.x1 - 6, DOCK.y1 - 34 - Math.floor(time * 2) % 2); }]);
  const st = G.x.harb || {}; if (BRK) for (const b of HB) if (b.id === BRK.id && vis(b.x, b.y, 40)) L.push([1e6, () => { const k = Math.max(0, BRK.hp / BRK.max), x = Math.round(b.x), y = Math.round(b.y - b.h - 34); ctx.fillStyle = '#2b2a33'; ctx.fillRect(x - 13, y, 26, 4); ctx.fillStyle = k > .4 ? '#9cc47f' : '#e5484d'; ctx.fillRect(x - 12, y + 1, Math.round(24 * k), 2); }]);
}
function afterLights(l, fl) { if (!iced()) for (const s of seaShips()) if (Math.abs(s.x - G.p.x) < 300 && Math.abs(s.y - G.p.y) < 260) l.push([s.x, s.y - 8, 20 + fl, 'warm']); }
// ---- lamp breakers: every third night the sea sends something for the harbor ----
var BRK = null, BRKT = null;
function breakNight() {
  BRK = BRKT = null; if (!after() || G.x.night === 'final' || G.day % 3 || coopGuest() || G.visit) return; const x = G.x;
  const st = x.harb || {}, built = HB.filter(b => st[b.id] === 1); if (built.length) BRKT = { g: G, t: 9, b: pickOne(built) };
}
function breakStart(b) {
  const n = Math.min(10, 3 + (harborN() / 2 | 0) + (G.day / 10 | 0)), zs = []; for (let i = 0; i < 200 && zs.length < n; i++) { const X = b.x + (rand() - .5) * 220, Y = Math.max(b.y, DOCK.y0) + 40 + rand() * 110; if (tAt(X, Y) > 1 && !iced()) continue; const z = addZombie(zs.length === 0 && G.day >= 8 ? 'breaker' : pickOne(['sailor', 'drowned', 'sailor', 'shield']), X, Y, false, 0, true); z.home = { x: b.x + (rand() - .5) * b.w * .8, y: b.y + 8 + rand() * 6 }; z.brk = 1; zs.push(z); }
  const hp = harborHas('bell') ? 220 : 150; BRK = { id: b.id, hp, max: hp, zs, g: G }; banner('Lamp breakers!', `They have come out of the sea for the harbor: ${b.n}. The red arrow shows where.`); G.x.bannerT = 5; if (harborHas('bell')) { BELLT = 0; ringBell(); } else sfx(110, .9, 'sawtooth', .06, -40);
}
function breakTick(dt) {
  if (BRKT) { if (BRKT.g !== G || G.phase !== 'night') BRKT = null; else if ((BRKT.t -= dt) <= 0) { const q = BRKT.b; BRKT = null; if (harborHas(q.id)) breakStart(q); } }
  if (!BRK) return; if (BRK.g !== G) { BRK = null; return; } if (G.phase !== 'night') { const b = HB.find(q => q.id === BRK.id); BRK = null; toast(`The sun came up in time. ${b.n} is still standing`); return; } const b = HB.find(q => q.id === BRK.id), zs = alive(BRK.zs); if (!zs.length) { BRK = null; const g = gain({ coins: 15 + harborN() * 4, token: 2 }); gainXP(25); banner('The harbor stands', g); jingle(); return; }
  for (const z of zs) if (Math.hypot(z.x - z.home.x, z.y - z.home.y) < 10 || xBlock(z.x, z.y - 6)) { BRK.hp -= dt * (z.type === 'breaker' ? 1.5 : .35); if (rand() < dt * 1.2) { burst(b.x + (rand() - .5) * b.w * .7, b.y - 10, '#e8a865', 3, 30); if (Math.hypot(G.p.x - b.x, G.p.y - b.y) < 200) sfx(120, .1, 'square', .04, -40); } }
  if (BRK.hp <= 0) { G.x.harb[b.id] = 2; TOWNKEY = ''; for (const z of zs) { z.home = null; } BRK = null; banner(`${b.n} is smashed`, 'Repairing it costs a fifth of the price. Now they are walking to your camp.'); G.shake = .3; sfx(60, .8, 'sawtooth', .08, -20); autosave(); }
}
function harborTop() { if (G.p.layer || G.build) return; if (BRK) { const b = HB.find(q => q.id === BRK.id); edgeArrow(b.x, b.y - b.h - 10, '#ff5a4a', true); } }
// ---- the signal fire can be lit again, for a different ending ----
function relight() {
  if (coopGuest()) return { t: 'The signal fire', fn: () => toast('It burns for the ships now') }; if (G.x.final && !G.x.won) return null; if (G.phase !== 'day' || G.t > G.dayLen - 20) return { t: 'The signal fire', fn: () => toast('It burns for the ships now') };
  const n = Object.keys(G.x.ends || {}).length, e = TALE.w();
  return { t: e === 'join' ? 'Call the ship again' : 'The signal fire', fn: () => say('The signal fire', `Endings seen: ${Math.max(1, n)} of 3`, e === 'join' ? 'You could light it properly this time. She would come, and so would the last night. You would get to choose again.' : 'It burns low, for the ships. You could build it up like that first time. The last night would come back, and so would the choice at the end of it.', [[`Light it like the first time (${costTxt(SIGNAL_COST)})`, () => { if (!has(SIGNAL_COST)) return toast(`You need ${costTxt(SIGNAL_COST)}`); pay(SIGNAL_COST); const x = G.x; x.wonWas = x.won || x.wonWas; x.won = 0; x.fin = 0; x.finPick = 0; x.final = 1; x.nightPick = 'final'; x.aftSeen = 0; G.t = Math.max(G.t, G.dayLen - 8); banner('The signal fire burns!', 'Every dead thing on the sea saw that. Again.'); sfx(90, .8, 'sawtooth', .06, -30); G.shake = .4; autosave(); }], ['Leave it as it is', null]], 'survivor') };
}
function endSeen(pick) { const x = G.x; x.ends = x.ends || {}; const first = !x.ends[pick]; x.ends[pick] = 1; x.final = 0; if (first && Object.keys(x.ends).length === 3) { G.p.max += 2; G.p.hp = G.p.max; setTimeout(() => G && toast('You have seen all three endings: +2 max hearts'), 3000); } }
function afterTick(dt) {
  townTick(dt); harborFree(G.p); if (coopGuest() || G.visit) return; breakTick(dt); const x = G.x;
  if (x.won && !x.ship && (x.final || x.fin)) { x.final = x.fin = 0; if (x.nightPick === 'final') x.nightPick = null; } // the last night happens once, also in older saves
  if (x.won && !x.aftSeen && !x.ship && $('win').hidden && calm()) return afterStart();
  if (after() && supplyShip() && x.shipDay !== G.day) { x.shipDay = G.day; toast('A ship\'s horn: the supply ship is coming in to the dock'); sfx(140, 1.2, 'triangle', .06, -6); }
  if (!x.harbTold && G.phase === 'day' && G.day >= 2 && G.t > 6 && calm() && $('coach').hidden && Math.hypot(G.p.x - FIRE.x, G.p.y - FIRE.y) < 400) { x.harbTold = 1; pages('The old harbor', 'You can see it from the gate, in the early light', ['South of camp, next to the dock, there are eight ruins. An inn, a boatyard, a bell with no tower. Somebody lived here, and somebody kept a light.', 'Coins could bring it back, one building at a time. Each one that stands again helps the camp for good. Look for "Harbor" on the job board.'], 'survivor', () => autosave()); }
}
XT.after = { on: after, ship: supplyShip, talk: shipTalk, stores: openStores, town: () => { townBuild(); return TOWN; }, breakStart: id => breakStart(HB.find(b => b.id === id)), brk: () => BRK, tick: breakTick, relight, start: afterStart, night: breakNight, seen: endSeen };
