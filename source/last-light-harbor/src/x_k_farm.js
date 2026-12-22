// ================= farming, cooking and hunger =================
// Crops: carrots (no seeds needed), corn, pumpkins and herbs. Seeds come from crates, traders and harvests.
// Dry soil grows slowly; rain or a watering can keeps it wet. Meals are cooked at the camp fire or a bonfire.
const CROPS = {
  carrot: { n: 'Carrots', t: 18, give: { food: 2 } },
  corn: { n: 'Corn', t: 30, give: { corn: 3 }, seed: 'seed_corn', back: [1, .5] },
  pumpkin: { n: 'Pumpkin', t: 44, give: { pumpkin: 1 }, seed: 'seed_pumpkin', back: [1, .6] },
  herb: { n: 'Herbs', t: 24, give: { herb: 2 }, seed: 'seed_herb', back: [1, .4] },
};
const WET = 200; // seconds a watered bed stays wet
// crop art drawn over the soil bed (12×11), stage 1 sprout, 2 growing, 3 ripe
const CROPP = {
  corn: [['.....', '..g..', '.gGg.'], ['..g..', '.gGg.', 'gGgGg', '.gGg.', '..G..'], ['.y.y.', 'gyGyg', 'GyGyG', '.gGg.', 'gGgGg', '..G..']],
  pumpkin: [['.g.g.', '..G..'], ['g.g.g', '.gGg.', 'gGgGg'], ['..G..', '.ooo.', 'oyooo', 'ooooo', '.ooo.']],
  herb: [['.g.', 'gGg'], ['.p.p.', 'gpgpg', '.gGg.'], ['p.p.p', 'PpPpP', 'gpgpg', 'gGgGg']],
};
const CROPI = {};
for (const k in CROPP) CROPI[k] = CROPP[k].map(r => pat(r));
// item icons
const FARMI = {
  corn: ['..g...', '.yyg..', 'yyyyg.', 'yyyyg.', '.yyyg.', '..yg..', '..g...'],
  pumpkin: ['...G...', '..ooo..', '.ooyoo.', 'oooyooo', 'oooyooo', '.ooooo.'],
  herb: ['.p.p.', 'pgpgp', '.ggg.', 'g.G.g', '..G..'],
  seed_corn: ['.....', '.y.y.', '..y..', '.y.y.', '.....', 'lllll', 'bbbbb'],
  seed_pumpkin: ['.....', '.e.e.', '..e..', '.e.e.', '.....', 'lllll', 'bbbbb'],
  seed_herb: ['.....', '.k.k.', '..k..', '.k.k.', '.....', 'lllll', 'bbbbb'],
  can: ['..ssss.', '.s....s', 'SSSSS.s', 'SBBBS..', 'SBBBSSS', 'SSSSS..'],
  meal_roast: ['.......', '.ooroo.', 'oroooro', 'wwwwwww', '.wwwww.'],
  meal_bread: ['.lllll.', 'lttttll', 'ltytytl', 'llllllb', '.bbbbb.'],
  meal_soup: ['..w.w..', '.w.w...', 'kkkkkkk', 'kooyook', '.kooook.', '..kkk..'],
  meal_tea: ['..w.w..', '.......', 'SSSSS..', 'SgggSSS', 'SgggS.S', '.SSS.S.'],
  meal_curry: ['.......', 'ywwwwwy', 'wyoyoyw', 'wooyoow', '.wwwww.'],
  meal_feast: ['..r.y..', '.oyoroy', 'ooooooo', 'wwwwwww', 'bbbbbbb'],
};
for (const k in FARMI) { const c = pat(FARMI[k]); PIU['f_' + k] = c.toDataURL(); }
const FOODS = {
  food: { h: 12, hp: 1 }, coconut: { h: 20, hp: 2 },
  corn: { h: 8, hp: 0 }, pumpkin: { h: 10, hp: 0 }, herb: { h: 3, hp: 1 },
  meal_roast: { h: 32, hp: 1, n: 'Roast carrots', d: 'Fills you up a bit and heals 1 heart' },
  meal_bread: { h: 50, hp: 1, n: 'Corn bread', d: 'Fills half your belly. Heals 1 heart' },
  meal_soup: { h: 60, hp: 2, buff: 'warm', n: 'Pumpkin soup', d: 'Heals 2 hearts. Warm: frost and spit can\'t slow you for 3 minutes' },
  meal_tea: { h: 12, hp: 3, n: 'Herb tea', d: 'Heals 3 hearts' },
  meal_curry: { h: 80, hp: 2, buff: 'spicy', n: 'Coconut curry', d: 'Heals 2 hearts. Spicy: +1 damage for 3 minutes' },
  meal_feast: { h: 100, hp: 99, buff: 'fed', n: 'Harbor feast', d: 'Full belly, full heal, heals your whole camp. Well fed: move faster for 3 minutes' },
};
const BUFFN = { warm: 'Warm', spicy: 'Spicy', fed: 'Well fed' };
const RECIPES = [
  ['meal_roast', { food: 2 }], ['meal_bread', { corn: 2, food: 1 }], ['meal_tea', { herb: 2 }],
  ['meal_soup', { pumpkin: 1, food: 1 }], ['meal_curry', { coconut: 2, corn: 1, herb: 1 }], ['meal_feast', { pumpkin: 1, corn: 2, food: 2, herb: 1 }],
];
Object.assign(ITEMDEF, {
  corn: { n: 'Corn', d: 'A crop. Cook it at the fire, or eat it raw', ic: PIU.f_corn }, pumpkin: { n: 'Pumpkin', d: 'A crop for soups and feasts', ic: PIU.f_pumpkin },
  herb: { n: 'Herbs', d: 'Healing leaves. Brew tea at the fire', ic: PIU.f_herb },
  seed_corn: { n: 'Corn seeds', d: 'Pick them in your hotbar, then plant in an empty farm bed', ic: PIU.f_seed_corn },
  seed_pumpkin: { n: 'Pumpkin seeds', d: 'Pick them in your hotbar, then plant in an empty farm bed', ic: PIU.f_seed_pumpkin },
  seed_herb: { n: 'Herb seeds', d: 'Pick them in your hotbar, then plant in an empty farm bed', ic: PIU.f_seed_herb },
});
for (const [k] of RECIPES) ITEMDEF[k] = { n: FOODS[k].n, d: 'Use to eat. ' + FOODS[k].d, ic: PIU['f_' + k] };
for (const k of ['corn', 'pumpkin', 'herb', 'seed_corn', 'seed_pumpkin', 'seed_herb', ...RECIPES.map(r => r[0])]) { IC[k] = ITEMDEF[k].ic; RNAME[k] = ITEMDEF[k].n.toLowerCase(); }
for (const k in XRES) if (!IC[k]) { IC[k] = ITEMDEF[k].ic; RNAME[k] = RNAME[k] || XRES[k][0].toLowerCase(); }
TOOLS.splice(TOOLS.findIndex(t => t.id === 'lantern') + 1, 0, { id: 'can', name: 'Watering can', d: 'Water dry crop beds so they grow at full speed', cost: { wood: 2, scrap: 1 }, spr: 't_can' });
PIU.t_can = PIU.f_can; TOOLIMG.can = PIU.f_can;
TRADES.push([{ coins: 6 }, { seed_corn: 2 }], [{ coins: 8 }, { seed_pumpkin: 2 }], [{ coins: 5 }, { seed_herb: 2 }], [{ wood: 5 }, { seed_corn: 1, seed_herb: 1 }]);

// ---- crop beds ----
function growCells(dt) {
  const rain = wxNow().rain > .2 && G.p.layer === 0;
  for (const c of G.cells) {
    if (rain) c.wet = WET; else if (c.wet > 0) c.wet = Math.max(0, c.wet - dt * seasonDry());
    if (c.st > 0 && c.st < 3) { const C = CROPS[c.crop || 'carrot']; c.g += dt * (G.relics.seed ? 2 : 1) * (c.wet > 0 ? 1 : .45) * seasonGrow(c.crop || 'carrot'); if (c.g > C.t) { c.st++; c.g = 0; } }
  }
}
function drawCell(c) {
  const k = c.crop || 'carrot';
  if (k === 'carrot') at('cell' + c.st, c.x, c.y); else { at('cell0', c.x, c.y); if (c.st > 0 && !wPivot('crop_' + k + c.st, c.x + 6, c.y + 5)) { const im = CROPI[k][c.st - 1]; ctx.drawImage(im, Math.round(c.x + 6 - im.width / 2), Math.round(c.y + 8 - im.height)); } }
  if (c.wet > 0) { ctx.fillStyle = 'rgba(40,30,60,.18)'; ctx.fillRect(c.x + 1, c.y + 8, 10, 2); }
  else if (c.st > 0 && c.st < 3 && Math.floor(time * 1.5) % 2) { ctx.fillStyle = '#e3c47f'; ctx.fillRect(c.x + 2, c.y + 9, 1, 1); ctx.fillRect(c.x + 8, c.y + 8, 1, 1); }
}
function harvest(c, who) {
  const C = CROPS[c.crop || 'carrot'], g = { ...C.give };
  if (G.x.buffs?.fed && !who) for (const k in g) g[k]++;
  if (SE().harvest && rand() < SE().harvest) for (const k in C.give) g[k] = (g[k] || 0) + 1;
  if (C.seed) { g[C.seed] = C.back[0] + (rand() < C.back[1] ? 1 : 0); }
  if (!C.seed && rand() < .12) g[pickOne(['seed_corn', 'seed_herb'])] = 1;
  const t = gain(g); burst(c.x + 6, c.y + 4, c.crop === 'pumpkin' ? '#ff9a2e' : '#ffd24a', 6); c.st = 0; c.g = 0; c.crop = null;
  sfx(700, .1, 'triangle', .06, 300);
  G.x.harvests = (G.x.harvests || 0) + 1; coopCell(c); return t;
}
function plant(c, k) {
  const C = CROPS[k]; if (C.seed) invRemove(C.seed, 1);
  c.crop = k === 'carrot' ? null : k; c.st = 1; c.g = 0;
  burst(c.x + 6, c.y + 5, '#4fa04a', 4, 15); sfx(500, .06, 'triangle', .05); coopCell(c);
}
function seedPick() { const q = G.inv[G.sel]; if (q && q.id.startsWith('seed_')) return q.id.slice(5); for (const k of ['corn', 'pumpkin', 'herb']) if (invCount('seed_' + k) && G.x.plantPref === k) return k; return 'carrot'; }
function cellContext(c, night) {
  const C = CROPS[c.crop || 'carrot'];
  if (c.st === 3) return { t: `Harvest ${C.n.toLowerCase()}`, fn: () => toast(harvest(c)) };
  if (c.st > 0 && !(c.wet > 0) && G.tools.can) return { t: `Water the ${C.n.toLowerCase()}`, fn: () => { c.wet = WET; for (let k = 0; k < 8; k++) G.parts.push({ x: c.x + 2 + rand() * 8, y: c.y + 1, vx: (rand() - .5) * 8, vy: 10 + rand() * 10, life: .35, col: '#7fe0f0', layer: 0 }); sfx(900, .12, 'sine', .03, -500); G.x.waters = (G.x.waters || 0) + 1; coopCell(c); } };
  if (c.st === 0 && !night) { const k = seedPick(); return { t: `Plant ${CROPS[k].n.toLowerCase()}${k === 'carrot' && ['corn', 'pumpkin', 'herb'].some(s => invCount('seed_' + s)) ? ' (pick seeds in your hotbar for others)' : ''}`, fn: () => plant(c, k) }; }
  if (c.st > 0) return { t: `${C.n} growing${c.wet > 0 ? '' : G.tools.can ? '' : ' · dry: water speeds it up'}`, fn: attack };
  return null;
}
function farmerTend(mb, c) {
  mb.cd = 2;
  if (c.st === 3) { const C = CROPS[c.crop || 'carrot'], keep = c.crop; harvest(c, mb); if (keep && invCount(C.seed)) plant(c, keep); else plant(c, 'carrot'); return; }
  if (c.st === 0) { plant(c, 'carrot'); return; }
  c.wet = WET; burst(c.x + 6, c.y + 4, '#7fe0f0', 4, 10);
}
const farmerWants = c => c.st === 3 || c.st === 0 || (c.st > 0 && !(c.wet > 0));

// ---- hunger ----
function updateHunger(dt) {
  const x = G.x, p = G.p; if (G.visit) return;
  if (x.food == null) x.food = 80;
  const before = x.food, drain = (G.phase === 'day' ? .19 : .24) * (p.boat ? .7 : 1) * seasonHunger() * restHunger() * armHunger();
  x.food = Math.max(0, x.food - drain * dt);
  if (before >= 25 && x.food < 25) { toast('You\'re getting hungry. Eat (F) or cook something at the camp fire'); tip('hunger'); }
  if (before > 0 && x.food <= 0) toast('Starving! You move slower until you eat');
  // well fed bodies heal on their own; hungry ones don't
  if (x.food >= 45 && p.hp < p.max && time - (x.lastHurt || -99) > 8 && !x.dead) { x.regT = (x.regT || 0) + dt * (x.food >= 80 ? 1.4 : 1); if (x.regT >= 28) { x.regT = 0; p.hp = Math.min(p.max, p.hp + 1); burst(p.x, p.y - 8, '#ff8fb1', 4, 10); } } else if (x.food < 45) x.regT = 0;
  for (const k in x.buffs || {}) { x.buffs[k] -= dt; if (x.buffs[k] <= 0) { delete x.buffs[k]; toast(`${BUFFN[k]} wore off`); } }
}
const hungerSpeed = () => (G.x.food <= 0 ? .85 : 1) * (G.x.buffs?.fed > 0 ? 1.2 : 1);
function eatThing(k) {
  const F = FOODS[k], x = G.x, p = G.p; if (!F) return false;
  if (x.food >= 97 && p.hp >= p.max) { toast('You are full'); return true; }
  invRemove(k, 1); x.food = Math.min(100, (x.food ?? 80) + F.h); p.hp = Math.min(p.max, p.hp + F.hp);
  if (F.buff) { x.buffs = x.buffs || {}; x.buffs[F.buff] = 180; }
  if (k === 'meal_feast') { for (const m of G.members) m.hp = m.max; x.feasts = (x.feasts || 0) + 1; }
  x.meals = (x.meals || 0) + (k.startsWith('meal_') ? 1 : 0);
  sfx(700, .1, 'triangle', .05, 200); sfx(900, .08, 'triangle', .03, 150); burst(p.x, p.y - 8, '#ff9b3d', 6, 15);
  toast(`${iname(k)}: belly ${Math.round(x.food)}%${F.hp ? ` · +${F.hp >= 99 ? 'all' : F.hp} heart${F.hp === 1 ? '' : 's'}` : ''}${F.buff ? ` · ${BUFFN[F.buff]}!` : ''}`);
  return true;
}
// ---- cooking ----
function openCook(rest) {
  openPanel('Cooking fire', () => `<p>Cook meals from your crops. Meals fill your belly much more than raw food, and some give a boost for 3 minutes. Belly: <b>${Math.round(G.x.food)}%</b>${Object.keys(G.x.buffs || {}).length ? ' · ' + Object.keys(G.x.buffs).map(k => BUFFN[k]).join(', ') : ''}</p>`
    + RECIPES.map(([k, cost]) => `<div class="rec"><div class="pic"><img src="${PIU['f_' + k]}" alt=""></div><div><b>${esc(FOODS[k].n)} (${invCount(k)})</b><small>${esc(FOODS[k].d)} · fills ${FOODS[k].h >= 100 ? 'all' : FOODS[k].h + '%'}</small>${costHTML(cost)}</div><div class="row"><button class="btn" data-ck="${k}" ${has(cost) ? '' : 'disabled'}>Cook</button>${invCount(k) ? `<button class="btn" data-et="${k}">Eat</button>` : ''}</div></div>`).join('')
    + (rest ? `<div class="row"><button class="btn" data-rest="1">Rest until dark</button></div>` : '')
    + `<p class="fine">Crops: plant corn, pumpkin and herb seeds in farm beds. Seeds come from crates, traders and every harvest.</p>`, B => {
    B.querySelectorAll('[data-ck]').forEach(b => b.onclick = () => { const r = RECIPES.find(q => q[0] === b.dataset.ck); if (!has(r[1])) return; pay(r[1]); give(r[0], 1); G.x.cooked = (G.x.cooked || 0) + 1; sfx(400, .08, 'square', .04, 300); setTimeout(() => sfx(800, .1, 'triangle', .04, 200), 90); burst(FIRE.x, FIRE.y - 6, '#ffd24a', 8, 20); refreshPanel(); });
    B.querySelectorAll('[data-et]').forEach(b => b.onclick = () => { eatThing(b.dataset.et); refreshPanel(); });
    B.querySelectorAll('[data-rest]').forEach(b => b.onclick = () => { closeMenu(); G.t = Math.max(G.t, G.dayLen - 4); toast('Night is coming...'); });
  });
}
function cookContext() {
  const p = G.p; if (p.layer !== 0) return null;
  if (Math.hypot(p.x - FIRE.x, p.y - FIRE.y) < 13) return { t: G.phase === 'day' ? 'Cook or rest' : 'Cook', fn: () => openCook(G.phase === 'day') };
  let bf = null; buildGrid.query(p.x - 20, p.y - 20, p.x + 20, p.y + 20, b => { if (b.kind === 'bonfire' && Math.hypot(b.x + 8 - p.x, b.y + 12 - p.y) < 14) bf = b; });
  return bf ? { t: 'Cook at the bonfire', fn: () => openCook(false) } : null;
}
// ---- HUD: belly bar ----
{
  const tr = $('tr'), h = el('div', { class: 'panel', id: 'belly', role: 'img', 'aria-label': 'Belly' });
  $('crew') ? $('crew').after(h) : tr.insertBefore(h, $('phase'));
  h.innerHTML = `<img class="ico" src="${PIU.f_meal_roast}" alt=""><span class="bar"><i></i></span><em></em>`;
}
function bellyHud() {
  const x = G.x, b = $('belly'); if (!x || x.food == null) return;
  const v = Math.round(x.food), bf = Object.keys(x.buffs || {}).map(k => BUFFN[k]).join(' · '), k = v + bf;
  if (b.dataset.k === k) return; b.dataset.k = k;
  b.querySelector('i').style.width = v + '%'; b.classList.toggle('hungry', v < 25); b.classList.toggle('starving', v <= 0);
  b.querySelector('em').textContent = bf; b.setAttribute('aria-label', `Belly ${v}%${v < 25 ? ', hungry' : ''}${bf ? '. ' + bf : ''}`);
}
XT.farm = () => ({ cells: G.cells.map(c => [c.crop || 'carrot', c.st, Math.round(c.g), Math.round(c.wet || 0)]), food: G.x.food, buffs: { ...G.x.buffs } });
XT.cook = k => { const r = RECIPES.find(q => q[0] === k); if (r && has(r[1])) { pay(r[1]); give(k, 1); return true; } return false; };
XT.eat = k => eatThing(k); XT.openCook = () => openCook(true);
XT.cellCtx = i => { const c = G.cells[i]; G.p.x = c.x + 6; G.p.y = c.y + 12; return context().t; };
