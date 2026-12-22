// ================= the Lucky Tide: Vesna, her machines, and a prize counter you can survive on =================
ITEMDEF.token = { n: 'Lucky Tide token', d: 'Win them at the arcade and the casino. Vesna trades them for prizes next to the machines' }; RNAME.token = 'token';
const PZIC = {};
{ const ic = (w, h, f) => mk(w, h, f).toDataURL(), R = (g, c, ...a) => { g.fillStyle = c; g.fillRect(...a); };
  ITEMDEF.token.ic = IC.token = ic(16, 16, g => { R(g, '#5a2f14', 4, 1, 8, 14); R(g, '#5a2f14', 1, 4, 14, 8); R(g, '#5a2f14', 2, 2, 12, 12); R(g, '#ffd24a', 4, 2, 8, 12); R(g, '#ffd24a', 2, 4, 12, 8); R(g, '#ffd24a', 3, 3, 10, 10); R(g, '#e3a13c', 5, 12, 7, 1); R(g, '#e3a13c', 12, 5, 1, 7); R(g, '#fff3c4', 4, 3, 5, 1); R(g, '#fff3c4', 3, 4, 1, 5); R(g, '#b3264e', 7, 4, 2, 8); R(g, '#b3264e', 5, 6, 6, 2); R(g, '#b3264e', 6, 5, 4, 1); });
  ITEMDEF.rocket = { n: 'Firework rocket', d: 'Lands where you aim, draws every dead thing nearby, then goes off with a bang', ic: ic(16, 16, g => { R(g, '#5a2f14', 7, 9, 2, 7); R(g, '#2b2a33', 5, 2, 6, 9); R(g, '#e5484d', 6, 4, 4, 6); R(g, '#ffffff', 6, 6, 4, 1); R(g, '#ffd24a', 6, 3, 4, 1); R(g, '#ffd24a', 7, 1, 2, 2); R(g, '#ff9a2e', 7, 11, 2, 2); }) };
  ITEMDEF.candy = { n: 'Arcade candy', d: 'Heals 2 hearts and fills your belly a little. Nobody knows how old it is', ic: ic(16, 16, g => { R(g, '#6b1f45', 1, 5, 14, 6); R(g, '#6b1f45', 4, 4, 8, 8); R(g, '#ff8fd0', 5, 5, 6, 6); R(g, '#ffffff', 6, 5, 1, 6); R(g, '#ffffff', 9, 5, 1, 6); R(g, '#ff8fd0', 2, 6, 2, 4); R(g, '#ff8fd0', 12, 6, 2, 4); }) };
  IC.rocket = ITEMDEF.rocket.ic; IC.candy = ITEMDEF.candy.ic; PZIC.dice = ic(16, 16, g => { R(g, '#2b1a18', 1, 5, 9, 10); R(g, '#f2ead8', 2, 6, 7, 8); R(g, '#c9bfa8', 2, 13, 7, 1); for (const [x, y] of [[3, 7], [7, 7], [5, 9], [3, 11], [7, 11]]) R(g, '#b3264e', x, y, 1, 1); R(g, '#2b1a18', 8, 1, 7, 8); R(g, '#e5484d', 9, 2, 5, 6); R(g, '#ff8f7a', 9, 2, 5, 1); R(g, '#ffffff', 10, 3, 1, 1); R(g, '#ffffff', 12, 6, 1, 1); });
  PZIC.bumpers = ic(16, 16, g => { R(g, '#16131c', 0, 9, 16, 5); R(g, '#4a4658', 1, 10, 14, 2); R(g, '#6d687e', 1, 10, 14, 1); R(g, '#2b1a18', 3, 4, 10, 6); R(g, '#e5484d', 4, 5, 8, 4); R(g, '#ff8f7a', 4, 5, 8, 1); R(g, '#2b1a18', 6, 5, 4, 2); R(g, '#ffd24a', 2, 10, 2, 1); R(g, '#ffd24a', 12, 10, 2, 1); R(g, '#2b1a18', 11, 0, 1, 5); });
  PZIC.magnet = ic(16, 16, g => { R(g, '#2b1a18', 2, 1, 12, 9); R(g, '#2b1a18', 2, 9, 5, 5); R(g, '#2b1a18', 9, 9, 5, 5); R(g, '#e5484d', 3, 2, 10, 8); R(g, '#ff8f7a', 3, 2, 10, 1); R(g, '#2b1a18', 6, 5, 4, 5); R(g, '#e5484d', 3, 9, 3, 1); R(g, '#e8e6ee', 3, 10, 3, 3); R(g, '#e8e6ee', 10, 10, 3, 3); R(g, '#e5484d', 10, 9, 3, 1); g.clearRect(7, 6, 2, 9); R(g, '#ffd24a', 7, 12, 2, 2); });
  PZIC.boots = ic(16, 16, g => { for (const x of [0, 8]) { R(g, '#2b1a18', x, 2, 5, 12); R(g, '#2b1a18', x + 1, 9, 7, 5); R(g, '#3b63b1', x + 1, 3, 3, 8); R(g, '#3b63b1', x + 2, 10, 5, 2); R(g, '#5a8ad8', x + 1, 3, 1, 7); R(g, '#ffffff', x + 1, 5, 3, 1); R(g, '#f2ead8', x + 1, 12, 6, 1); } });
  RNAME.rocket = 'firework rocket'; RNAME.candy = 'arcade candy'; }
const VES = { x: O.x + 100, y: O.y + 124, face: -1 }, CASS = { x: O.x + 62, y: O.y + 98, face: 1 }, JUKE = { x: O.x + 116, y: O.y + 112 };
const prize = k => !!(G && G.x && G.x.prize && G.x.prize[k]);
const PRIZES = [
  { id: 'candy', n: 'Arcade candy ×3', c: 3, d: ITEMDEF.candy.d, get: () => give('candy', 3) },
  { id: 'rocket', n: 'Firework rockets ×2', c: 4, d: ITEMDEF.rocket.d, get: () => give('rocket', 2) },
  { id: 'kit', n: 'First-aid tin', c: 6, d: '4 bandages and a golden apple', ic: 'bandage', get: () => { give('bandage', 4); give('gapple', 1); } },
  { id: 'dice', n: 'Loaded dice', c: 14, d: 'The casino\'s bet limit and rounds per day go up by half', once: 1 },
  { id: 'bumpers', n: 'Bumper car rubber', c: 18, d: 'Nailed to the fence: every wall is 50 stronger, for good', once: 1, get: () => { G.wallBonus += 50; for (const w of G.walls) { w.max += 50; w.hp += 50; } } },
  { id: 'magnet', n: 'Coin pusher magnet', c: 20, d: '+1 coin from everything you defeat', once: 1 },
  { id: 'boots', n: 'Racing boots', c: 24, d: 'Cass\'s own pair. You move 8% faster, for good', once: 1 },
  { id: 'juke', n: 'The jukebox', c: 30, d: 'Stands in your camp. Everyone wakes up fully healed. It knows four songs', once: 1 },
];
function tokens(n, why) { if (!n) return ''; give('token', n); return `+${n} Lucky Tide token${n > 1 ? 's' : ''}`; }
// tokens for races: the first three podiums a day, on either machine
function raceTokens(place) {
  if (!(place >= 1 && place <= 3)) return ''; const x = G.x; x.podium = (x.podium || 0) + 1; if (place === 1) x.first = 1; if (x.tokDay !== G.day) { x.tokDay = G.day; x.tokN = 0; } if (x.tokN >= 3) return ''; x.tokN++;
  return ' ' + tokens([6, 4, 3][place - 1] * (vt() >= 5 ? 2 : 1));
}
function casTokens() { const x = G.x; x.casAll = (x.casAll || 0) + 1; if (x.casAll % 3 === 0) { give('token', 1); toast('+1 Lucky Tide token'); } }
// ---- Vesna's story, one piece at a time ----
const VTALE = [
  { ok: () => true, p: ['"Vesna Marlow. I own the lights, the noise and the debts. The Lucky Tide was a ship once. Two bars, forty-seven guests, one very honest roulette wheel."', '"Fourteenth on the reef, if you\'re counting. We carried the machines up the beach before we carried up the food. That should tell you what sort of people we were."'], r: 3 },
  { ok: () => (G.x.podium || 0) >= 1 || (G.x.dustPlays || 0) >= 2, w: 'Finish a race on the podium', p: ['"You\'re not bad. You brake too early. Cass always said that was how you could tell the people who wanted to live."', '"Cass built that rally cabinet out of the ship\'s radio and a tractor seat. Best driver I ever met, and never once went anywhere. The top score still says CAS. I don\'t wipe it."'], r: 4 },
  { ok: () => litCount() >= 1 || (G.x.logs && Object.keys(G.x.logs).length >= 2), w: 'Light a beacon, then come and tell her about it', p: ['"The winter after the wreck, Cass sat in front of that screen every night with the sound off. I said come to bed. Cass said, in a minute."', '"One morning the seat was empty. There was a mask on it, face up, like a plate."'], r: 5 },
  { ok: () => litCount() >= 3 || after(), w: 'Light three beacons', p: ['"You never asked why my lights work. Nobody does. They come in, they play, they\'re grateful."', '"Every new moon there is a can of lamp oil on my step. No letter. The Choir hoards that oil like gold, and somebody in there is stealing it for a racing game."', '"So I leave the screen on. If you ever get to the end of all this, look at their hands. Cass has a burn on the left one, shaped like a gear stick."'], r: 8 },
  { ok: () => after() && G.x.ending !== 'join', w: 'See this through to the end', p: ['"The masks came off on the beach and I couldn\'t look. I counted shoes instead. Then somebody behind me said, your left headlight\'s out."', 'Cass is sitting in the tractor seat with a burned left hand on the gear stick, and does not seem to have noticed that eight years have gone by.', '"Who has been driving my car?" says Cass. Vesna is laughing too hard to answer. (The machines pay double tokens from now on)'], r: 25 },
];
const vt = () => G.x.vtale || 0;
function vesnaTalk() {
  const k = vt(), T = VTALE[k], opts = [['Show me the prizes', openPrizes]]; const line = G.phase !== 'day' ? 'Come inside or go outside, but shut the lid. The light attracts them.' : G.x.ending === 'join' ? 'I saw you walk past with the mask on. I left the screen on for you too, you know.' : pickOne(['The house always wins. The house is mostly plywood.', 'No refunds, no credit, no biting.', 'Tokens for prizes, prizes for staying alive. It\'s a very simple business.', 'Somebody has to keep the lights on. It may as well be loud.']);
  if (T && T.ok() && !coopGuest()) opts.unshift([k ? 'You were telling me about Cass' : 'Who are you?', () => { G.x.vtale = k + 1; pages('Vesna Marlow', 'Owner of the Lucky Tide', T.p, 'trader', () => { gainXP(15); toast(tokens(T.r)); autosave(); }); }]);
  else if (T) opts.push(['You look like you have more to say', () => say('Vesna Marlow', 'Owner of the Lucky Tide', k === 4 && G.x.ending === 'join' ? '"You stopped one night too early. Cass is still out there in the dark, singing. Light that fire again and end it properly, and we will talk."' : `"Later. ${T.w ? T.w + ', and I might.' : ''}"`, [['All right', vesnaTalk]], 'trader')]);
  opts.push(['Goodbye', null]); say('Vesna Marlow', 'Owner of the Lucky Tide', `"${line}"`, opts, 'trader');
}
function openPrizes() {
  openPanel('Prize counter', () => `<p>You have <b>${invCount('token')} tokens</b>. Win more: podium places at the arcade (first three each day), and one for every third round at the casino.</p>` + PRIZES.map((q, i) => { const own = q.once && prize(q.id), no = q.once && coopGuest(); return `<div class="rec"><div class="pic"><img src="${q.id === 'juke' ? artURL('sprites/world_hb_juke.png') : ITEMDEF[q.id]?.ic || (q.ic ? itemIcon(q.ic) : PZIC[q.id] || IC.token)}" alt="" style="object-fit:contain"></div><div><b>${esc(q.n)}</b><small>${esc(q.d)}</small></div><button class="btn" data-pz="${i}" ${own || no || invCount('token') < q.c ? 'disabled' : ''}>${own ? 'Yours' : no ? 'Host only' : `${q.c} tokens`}</button></div>`; }).join(''), B => B.querySelectorAll('[data-pz]').forEach(b => b.onclick = () => prizeBuy(PRIZES[+b.dataset.pz])));
}
function prizeBuy(q) { if (invCount('token') < q.c || q.once && (prize(q.id) || coopGuest())) return; invRemove('token', q.c); if (q.once) (G.x.prize = G.x.prize || {})[q.id] = 1; q.get?.(); jingle(); toast(`${q.n}: yours`); refreshPanel(); autosave(); }
// ---- using the prizes ----
var RKT = null;
function luckyUse(k) {
  const p = G.p;
  if (k === 'candy') { invRemove('candy', 1); p.hp = Math.min(p.max, p.hp + 2); G.x.food = Math.min(100, (G.x.food || 0) + 15); burst(p.x, p.y - 8, '#ff8fd0', 10, 25); sfx(880, .15, 'triangle', .05, 300); toast('Arcade candy: +2 hearts. It fizzes'); return true; }
  if (k === 'rocket') { if (p.layer) { toast('Not in here!'); return true; } if (RKT) return true; invRemove('rocket', 1); const x = p.x + p.fx * 62, y = p.y + p.fy * 62; RKT = { x, y, x0: p.x, y0: p.y - 8, t: 0, g: G }; G.flare = { x, y, layer: 0, t: 3 }; sfx(700, .5, 'triangle', .06, 900); return true; }
  if (k === 'token') { toast(ITEMDEF.token.d); return true; }
  return false;
}
function luckyTick(dt) {
  if (RKT) { const r = RKT; if (r.g !== G) { RKT = null; return; } r.t += dt; if (r.t < .35 && rand() < .9) { const k = r.t / .35; G.parts.push({ x: r.x0 + (r.x - r.x0) * k, y: r.y0 + (r.y - r.y0) * k - Math.sin(k * 3.14) * 18, vx: 0, vy: 0, life: .4, col: '#ffd24a', layer: 0 }); }
    if (r.t > 2.6) { RKT = null; HITW = null; for (const c of ['#ffd24a', '#ff8fd0', '#8fe0ff', '#ffffff', '#e5484d']) burst(r.x, r.y - 10, c, 16, 80); fxAdd('boom', r.x, r.y + 2, { layer: 0 }); G.shake = .3; sfx(60, .5, 'sawtooth', .09, -20); setTimeout(() => sfx(1200, .4, 'triangle', .04, -500), 90); for (const z of G.zs.slice()) if (z.layer === 0 && z.hp > 0 && Math.hypot(z.x - r.x, z.y - r.y) < 36) hurtZombie(z, 5 + (G.day / 4 | 0), z.x - r.x, z.y - r.y, 6, 14); G.zs = G.zs.filter(z => z.hp > 0); } }
  if (VES.hop > 0) VES.hop -= dt;
}
const cassIn = () => vt() >= 5 && after();
function luckyContext() {
  const p = G.p; if (p.layer || p.boat) return null;
  if (Math.hypot(p.x - VES.x, p.y - VES.y) < 11) return { t: 'Talk to Vesna', fn: vesnaTalk };
  if (cassIn() && Math.hypot(p.x - CASS.x, p.y - CASS.y) < 9) return { t: 'Talk to Cass', fn: () => say('Cass', 'Fastest driver never to go anywhere', pickOne(['"You brake too early."', '"I kept hearing an engine in there. In the singing. I thought it was the sea."', '"Eight years. And nobody beat my time? I\'m a little insulted, honestly."', '"I took the oil a can at a time. The Mother knew. I think she liked the noise."']), [['See you on the track', null]], 'scav') };
  if (prize('juke') && Math.hypot(p.x - JUKE.x, p.y - JUKE.y - 3) < 11) return { t: 'Kick the jukebox', fn: () => { [523, 659, 784, 1047, 784].forEach((f, i) => setTimeout(() => sfx(f, .16, 'square', .035), i * 130)); G.x.jukeT = time; toast(pickOne(['It plays the one about the lighthouse', 'It plays the sad one', 'It plays the one everybody knows', 'It plays the same one again'])); } };
  return null;
}
function luckyDraw(L) {
  if (!vis(VES.x, VES.y, 80)) return; L.push([VES.y, () => drawPerson(VES, 'vesna', VES.x, VES.y)]); if (cassIn()) L.push([CASS.y, () => drawPerson(CASS, 'cass', CASS.x, CASS.y)]);
  if (prize('juke')) L.push([JUKE.y, () => { wPivot('hb_juke', JUKE.x, JUKE.y); if (G.x.jukeT && time - G.x.jukeT < 6 && time > G.x.jukeT && rand() < .08) G.parts.push({ x: JUKE.x, y: JUKE.y - 20, vx: (rand() - .5) * 14, vy: -20, life: .8, col: pickOne(['#ff8fd0', '#8fe0ff', '#ffd24a']), layer: 0 }); }]);
  if (VTALE[vt()] && VTALE[vt()].ok() && !coopGuest() && G.phase === 'day') L.push([VES.y + 40, () => at('b_ex', VES.x - 5, VES.y - 29 - Math.floor(time * 2) % 2)]);
}
function luckyDawn() { if (!prize('juke')) return; G.p.hp = G.p.max; for (const m of G.members) m.hp = m.max; }
XB.push([JUKE.x - 5, JUKE.y - 5, JUKE.x + 5, JUKE.y + 1, () => prize('juke')]);
XT.lucky = { talk: vesnaTalk, prizes: openPrizes, buy: id => prizeBuy(PRIZES.find(q => q.id === id)), at: VES, race: raceTokens, cas: casTokens, use: luckyUse, tale: vt, dawn: luckyDawn };
