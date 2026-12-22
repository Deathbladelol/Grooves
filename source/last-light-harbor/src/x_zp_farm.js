// ================= the farm: wild animals to hunt or tame, pastures, breeding and farm buildings =================
// Hold what an animal likes and it walks up to you. Feed a wild one and it follows; show it where to live and it stays.
// Feed two grown ones of a kind and they have a baby. Tame animals graze, eat from troughs, and make something every morning.
const FICON = {
  meat: ['..rrr...', '.rppprr.', 'rpppppr.', 'rppwppr.', '.rpppprr', '..rrrrww', '......ww'], hide: ['ll...ll.', 'llllllll', '.ltttl..', '.ltttll.', '.lttttl.', 'llllllll', 'll....ll'], wool: ['..www...', '.wwwwww.', 'wwSwwwww', 'wwwwwSww', '.wwwwww.', '..wwww..'],
  feather: ['.....ww.', '....www.', '...wwS..', '..wwS...', '.wwS....', '.wS.....', 's.......'], honey: ['.bbbb..', '.yyyy..', 'yyoyyy.', 'yoyyyy.', 'yyyyoy.', '.yyyy..'], smoked: ['..bbb...', '.brrrbb.', 'brrbrrb.', 'brrrrrb.', '.brrbrbb', '..bbbbww', '......ww'],
  saddle: ['.bb..bb.', 'bllbbllb', 'bllllllb', '.bllllb.', '..bbbb..', '..s..s..', '..s..s..'], brush: ['bbbbbb', 'bllllb', 'bbbbbb', 'y.y.y.', 'y.y.y.'],
  meal_steak: ['.......', '.rrrrr.', 'rbrrbrr', '.rrrrr.', 'wwwwwww', '.wwwww.'], meal_stew: ['..w.w..', '.w.w...', 'SbbbbS.', 'SbobrbS', 'SSSSSSS', '.SSSSS.'], meal_roastf: ['..rrrr.', '.rlllrr', 'rllllrr', 'gwwwwgg', '.wwwww.'], meal_cake: ['..yyy..', '.yyyyy.', 'tooooot', 'ttttttt', 'wwwwwww'],
};
for (const k in FICON) { const c = pat(FICON[k]); PI['f_' + k] = c; PIU['f_' + k] = c.toDataURL(); }
Object.assign(FOODS, {
  meat: { h: 10, hp: 0 }, smoked: { h: 34, hp: 1 }, honey: { h: 14, hp: 2 },
  meal_steak: { h: 45, hp: 2, n: 'Grilled steak', d: 'Heals 2 hearts' }, meal_stew: { h: 80, hp: 3, buff: 'warm', n: 'Hunter\'s stew', d: 'Heals 3 hearts. Warm: frost and spit can\'t slow you for 3 minutes' },
  meal_roastf: { h: 100, hp: 4, buff: 'fed', n: 'Harvest roast', d: 'Heals 4 hearts. Well fed: move faster for 3 minutes' }, meal_cake: { h: 40, hp: 5, n: 'Honey cake', d: 'Heals 5 hearts' } });
const FREC = [['meal_steak', { meat: 1 }], ['meal_stew', { meat: 2, food: 1, herb: 1 }], ['meal_roastf', { meat: 3, corn: 1, pumpkin: 1 }], ['meal_cake', { honey: 2, egg: 1, corn: 1 }]];
RECIPES.push(...FREC);
Object.assign(ITEMDEF, { meat: { n: 'Raw meat', d: 'Grill it at the fire or hang it in a smoker' }, smoked: { n: 'Smoked meat', d: 'Use to eat: fills a third of your belly, heals 1 heart. Never spoils' }, honey: { n: 'Honey', d: 'From your beehive. Heals 2 hearts, or bake it into a cake' },
  hide: { n: 'Hide', d: 'For saddles and hide armour. The market buys it' }, wool: { n: 'Wool', d: 'Shorn from your sheep. For bandages and padding. The market buys it' }, feather: { n: 'Feathers', d: 'From hens and ducks. Two make a bundle of arrows' }, saddle: { n: 'Saddle', d: 'Lets you ride a tame pony. Walk up to one and press act' } });
for (const k in FICON) { if (!ITEMDEF[k]) ITEMDEF[k] = { n: FOODS[k]?.n || 'Brush', d: 'Use to eat. ' + (FOODS[k]?.d || '') }; ITEMDEF[k].ic = PIU['f_' + k]; IC[k] = PIU['f_' + k]; RNAME[k] = ITEMDEF[k].n.toLowerCase(); }
delete ITEMDEF.brush;
// things made from animals, on the Items tab
const FCRAFT = [['saddle', 'Saddle', 'Ride a tame pony: much faster than walking', { hide: 3, scrap: 2, fiber: 2 }, () => { give('saddle', 1); toast('A saddle! Walk up to a tame, grown pony to ride it'); }, () => invCount('saddle')],
  ['farrow', '6 arrows', 'Fletched with real feathers', { feather: 2, wood: 1 }, () => { give('arrow', 6); toast('+6 arrows'); }], ['fband', '2 bandages', 'Soft wool, tightly rolled', { wool: 1, fiber: 1 }, () => { G.res.bandage += 2; toast('+2 bandages'); }]];
const fcraftHTML = row => '<p><b>From your animals</b></p>' + FCRAFT.map(([id, n, d, cost, , own]) => row(PIU['f_' + id] || (id === 'farrow' ? PIU.f_feather : PIU.f_wool), n, d, costHTML(cost), own && own() ? '<button class="btn" disabled>Owned</button>' : `<button class="btn" data-fc="${id}" ${has(cost) ? '' : 'disabled'}>Make</button>`)).join('');
function fcraftBind(B) { B.querySelectorAll('[data-fc]').forEach(b => b.onclick = () => { const r = FCRAFT.find(q => q[0] === b.dataset.fc); if (!has(r[3])) return; pay(r[3]); r[4](); sfx(660, .12, 'square', .04, 200); renderMenu(); }); }

// ---- the animals ----
// spd: walking speed; run: when scared; shy: how close before it bolts; meat etc: what a hunter gets; make: every morning; sh: shadow
const L2 = (a, b) => ({ corn: 1, food: 1, ...a });
Object.assign(RAN.hen, { hp: 1, shy: 0, run: 44, drop: { meat: 1, feather: 2 }, make: 'egg', kid: 'chick', sh: 3 });
Object.assign(RAN.goat, { hp: 3, shy: 0, run: 50, drop: { meat: 2, hide: 1 }, kid: 'kid', sh: 5 }); 
const FARMK = {
  duck: { n: 'duck', hp: 1, spd: 26, run: 50, shy: 34, drop: { meat: 1, feather: 2 }, make: 'egg', kid: 'duckling', food: [['corn', 1], ['seed_corn', 1], ['seed_herb', 1], ['seed_pumpkin', 1], ['food', 1]], price: 14, sh: 3.4, wild: 6, col: ['white', 'green-headed'] },
  rabbit: { n: 'rabbit', hp: 1, spd: 40, run: 66, shy: 46, drop: { meat: 1, hide: 1 }, make: 'wool', every: 3, kid: 'kit', food: [['food', 1], ['herb', 1], ['corn', 1]], price: 12, sh: 2.8, wild: 9, col: ['brown', 'white'] },
  sheep: { n: 'sheep', hp: 3, spd: 26, run: 46, shy: 0, drop: { meat: 2, wool: 1 }, make: 'wool', kid: 'lamb', food: [['fiber', 2], ['corn', 1]], price: 24, sh: 5.4, wild: 5, col: ['white', 'dark'] },
  pig: { n: 'pig', hp: 4, spd: 26, run: 44, shy: 0, drop: { meat: 3 }, make: 'truffle', kid: 'piglet', food: [['pumpkin', 1], ['corn', 1], ['food', 1]], price: 26, sh: 5.4, wild: 5, col: ['pink', 'spotted'] },
  cow: { n: 'cow', hp: 6, spd: 22, run: 40, shy: 0, drop: { meat: 4, hide: 2 }, make: 'milk', kid: 'calf', food: [['fiber', 3], ['corn', 1]], price: 40, sh: 8, wild: 4, col: ['brown', 'black and white'] },
  deer: { n: 'deer', hp: 3, spd: 30, run: 70, shy: 62, drop: { meat: 3, hide: 2 }, make: 'forage', kid: 'fawn', food: [['herb', 1], ['food', 1]], price: 30, sh: 5, wild: 7, col: ['red'] },
  boar: { n: 'boar', hp: 6, spd: 26, run: 58, shy: 0, mean: 1, drop: { meat: 4, hide: 1 }, make: 'truffle', kid: 'boarlet', food: [['pumpkin', 1], ['food', 2]], price: 34, sh: 5.8, wild: 5, col: ['bristly'] },
  pony: { n: 'pony', hp: 6, spd: 36, run: 72, shy: 40, drop: { meat: 3, hide: 2 }, make: null, kid: 'foal', food: [['food', 2], ['corn', 2]], price: 60, sh: 7, wild: 3, col: ['bay', 'golden'] },
};
for (const k in FARMK) RAN[k] = { max: 3, every: 1, raid: 9, ...FARMK[k] };
RAN.hen.every = RAN.goat.every = 1; RAN.hen.mx = RAN.goat.mx = 3; RAN.hen.wild = 5; RAN.goat.wild = 3; RAN.hen.col = ['speckled']; RAN.goat.col = ['white'];
const SOUNDS = { duck: [700, .09, 'square', -250], rabbit: [1500, .04, 'sine', 100], sheep: [300, .4, 'sawtooth', -30], pig: [190, .14, 'sawtooth', 60], cow: [120, .7, 'sawtooth', -20], deer: [520, .12, 'triangle', -120], boar: [90, .25, 'sawtooth', 40], pony: [620, .45, 'triangle', -260] };
let BSND = 0; const beastSound = (k, soft) => { if (soft && time - BSND < 2.5) return; BSND = time; const s = SOUNDS[k]; if (!s) return animalSound(k); sfx(s[0], s[1], s[2], .025, s[3]); if (k === 'duck') setTimeout(() => sfx(640, .09, 'square', .022, -220), 130); if (k === 'pig') setTimeout(() => sfx(210, .1, 'sawtooth', .022, 40), 170); };
let BID = 0; const PNAMES = ['Biscuit', 'Clover', 'Button', 'Moss', 'Pepper', 'Dumpling', 'Hazel', 'Barnaby', 'Nettle', 'Truffle', 'Juniper', 'Cricket', 'Maple', 'Pudding', 'Bramble', 'Tansy', 'Oat', 'Figgy', 'Sorrel', 'Pickle', 'Marble', 'Turnip', 'Olive', 'Radish', 'Waffle', 'Bean', 'Thistle', 'Plum', 'Gravy', 'Mabel', 'Otter', 'Crumb', 'Fern', 'Rusty', 'Dot', 'Noodle', 'Sprout', 'Ginger', 'Toast', 'Willow', 'Beet', 'Chestnut', 'Muffin', 'Daisy', 'Acorn', 'Parsnip', 'Bramley', 'Tuppence', 'Velvet', 'Comet', 'Puddle', 'Sage', 'Rolo', 'Bubble', 'Cocoa', 'Tilly', 'Quince', 'Fudge'];
function beast(k, x, y, mode, o) { const R = RAN[k], a = animal(k, x, y, mode); a.an = 1; a.id = ++BID; a.layer = 0; a.kx = a.ky = 0; a.flash = 0; a.v = 0; a.kid = 0; a.cb = 0; a.love = 0; a.pr = 0; Object.assign(a, o); a.max = a.mx = R.hp + (mode === 'wild' ? 0 : 2); if (a.hp == null) a.hp = a.max; a.name = a.nm || `the ${R.n}`; return a; }
const tameOf = a => a.mode === 'follow' || a.mode === 'farm' || a.mode === 'ride', herd = () => WILD.filter(tameOf), grown = a => !(a.kid > 0);
const HERDMAX = 40, heldItem = () => { const q = G.inv[G.sel]; return q ? q.id : null; }, lures = k => { const h = heldItem(); return !!h && RAN[k].food.some(f => f[0] === h); };
const beastFood = k => { const h = heldItem(), F = RAN[k].food; return F.find(([i, n]) => i === h && invCount(i) >= n) || F.find(([i, n]) => invCount(i) >= n); };
const kidOr = a => grown(a) ? RAN[a.k].n : RAN[a.k].kid;
// where wild ones live: most on Harbor Isle, a few kinds on the outer islands
function wildSpread() {
  for (const k in FARMK) { const R = RAN[k]; for (let i = 0; i < R.wild; i++) wildPut(k, 0, k === 'boar' ? 380 : k === 'cow' || k === 'sheep' ? 170 : 200, 860); }
  ISLES.forEach((s, i) => { const L = { palm: ['duck', 'rabbit', 'pig'], frost: ['deer', 'deer', 'rabbit'], iron: ['goat', 'boar'], jungle: ['boar', 'pig', 'deer'], reef: ['duck', 'duck'], light: ['sheep', 'rabbit'] }[s.kind] || []; for (const k of L) { wildPut(k, i); wildPut(k, i); } });
}
function wildPut(k, isle, a = 0, b = 700) { const s = ISLES[isle], c = isle ? s : FIRE; for (let i = 0; i < 60; i++) { const an = rand() * 6.283, d = a + rand() * (b - a), x = c.x + Math.cos(an) * d, y = c.y + Math.sin(an) * d; if (tAt(x, y) < (k === 'duck' ? 3 : 4) || (k === 'duck' && i < 30 && tAt(x + 40, y) > 2 && tAt(x - 40, y) > 2 && tAt(x, y + 40) > 2) || blockedSurface(x, y, { x, y })) continue; WILD.push(beast(k, x, y, 'wild', { v: RAN[k].col.length > 1 && rand() < .35 ? 1 : 0, kid: rand() < .12 ? 2 : 0 })); return 1; } return 0; }
// after the old ranch has set itself up: turn its animals into these, add the rest, bring the herd home
function farmInit() {
  if (G.visit || G.coop?.guest) return; const x = G.x, save = rs; rs = 4242 + (x.wildGen || 0) * 7; WILD = WILD.filter(a => a.mode === 'wild' || !Array.isArray(x.herd)).map(a => beast(a.k, a.x, a.y, a.mode, a.mode === 'wild' ? {} : { nm: newName() })); wildSpread(); rs = save;
  for (const h of Array.isArray(x.herd) ? x.herd.slice(0, HERDMAX + 10) : []) { if (!Array.isArray(h) || !RAN[h[0]] || !Number.isFinite(+h[2]) || !Number.isFinite(+h[3])) continue; const [k, v, X, Y, kid, cb, pr, nm, fol, hp, hx, hy, sh] = h; WILD.push(beast(k, X, Y, fol ? 'follow' : 'farm', { v: v ? 1 : 0, kid: +kid || 0, cb: +cb || 0, pr: +pr || 0, nm: cleanName(nm), hp: Math.max(1, +hp || 1), hx: +hx || X, hy: +hy || Y, shorn: sh ? 1 : 0 })); }
  for (const a of followers()) { a.x = G.p.x - 8 - rand() * 14; a.y = G.p.y + 4 + rand() * 6; }
}
const herdSave = () => herd().map(a => [a.k, a.v, Math.round(a.x), Math.round(a.y), Math.round(a.kid * 10) / 10, a.cb, a.pr, a.nm, a.mode === 'farm' ? 0 : 1, Math.ceil(a.hp), Math.round(a.hx), Math.round(a.hy), a.shorn ? 1 : 0]);
const newName = () => { const u = new Set(herd().map(a => a.nm)), f = PNAMES.filter(n => !u.has(n)); return f.length ? pickOne(f) : 'Number ' + (herd().length + 1); };
// ---- moving ----
function bmove(a, tx, ty, dt, sp, open) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy); if (d < 2) { a.moving = 0; return true; }
  const s = Math.min(d, sp * dt), low = a.k === 'duck' ? 1 : 3; let nx = a.x + dx / d * s, ny = a.y + dy / d * s; const ok = (x, y) => tAt(x, y) >= low && !wallAt(x, y, open, 0) && !(a.mode !== 'follow' && inCamp(x, y) !== inCamp(a.x, a.y) && a.mode === 'wild');
  if (!ok(nx, ny)) { if (ok(nx, a.y)) ny = a.y; else if (ok(a.x, ny)) nx = a.x; else { a.moving = 0; a.stuck = (a.stuck || 0) + dt; return false; } }
  // sliding along a fence without getting anywhere counts as stuck
  const got = Math.hypot(nx - a.x, ny - a.y); a.x = nx; a.y = ny; if (Math.abs(dx) > .5) a.face = dx > 0 ? 1 : -1; if (got < s * .2) { a.moving = 0; a.stuck = (a.stuck || 0) + dt; return false; } a.moving += dt; a.stuck = 0; return true;
}
const inCamp = (x, y) => x > CAMP.x0 && x < CAMP.x1 && y > CAMP.y0 && y < CAMP.y1;
function herdTick(dt) {
  if (G.visit || coopGuest()) return; const p = G.p, x = G.x, night = G.phase !== 'day', fl = followers();
  if (p.ride && (p.boat || p.layer || G.home || x.dead || !WILD.includes(p.ride))) getOff(true);
  for (const a of WILD) {
    if (a.gone) continue; const R = RAN[a.k], far = a.mode !== 'farm' && (p.layer !== 0 || Math.abs(a.x - p.x) > 700 || Math.abs(a.y - p.y) > 560);
    a.t += dt; a.peck = Math.max(0, a.peck - dt); a.flash = Math.max(0, a.flash - dt); a.cd = Math.max(0, (a.cd || 0) - dt); a.inv = Math.max(0, (a.inv || 0) - dt); if (a.love > 0) { a.love -= dt; if (!far && rand() < dt * 2.2) heartUp(a); }
    if (a.mode === 'ride') { a.x = p.x; a.y = p.y; a.hx = p.x; a.hy = p.y; continue; }
    if (a.kx || a.ky) { const k = Math.min(1, dt * 9), nx = a.x + a.kx * k, ny = a.y + a.ky * k; if (tAt(nx, ny) >= 3 && !wallAt(nx, ny, false, 0)) { a.x = nx; a.y = ny; } a.kx *= 1 - k; a.ky *= 1 - k; if (Math.abs(a.kx) + Math.abs(a.ky) < .3) a.kx = a.ky = 0; }
    if (a.mode === 'follow') {
      if (p.layer !== 0 || p.boat || wkDeck(p.x, p.y)) { a.moving = 0; continue; }
      const k = fl.indexOf(a), tx = p.x - p.face * (15 + k * 13), ty = p.y + 4 + (k % 2) * 11, home = (a.k === 'hen' || a.k === 'goat') && grown(a) && !(x.nopen > time) ? penAt(a.x, a.y, 50, a.k) : null;
      if (home && penOf(home).n < RAN[a.k].cap) { penOf(home).n++; a.gone = 1; x.animals = (x.animals || 0) + 1; burst(a.x, a.y - 4, '#ff8fb1', 6, 14); beastSound(a.k); toast(`The ${R.n} moved into the ${a.k === 'hen' ? 'henhouse' : 'goat pen'} (${penOf(home).n}/${RAN[a.k].cap})`); continue; }
      const d = Math.hypot(tx - a.x, ty - a.y); if (mateTick(a, dt)) continue; bmove(a, tx, ty, dt, d > 50 ? Math.max(R.run, 58) : R.spd * 1.4, true);
      if (d > 320 || a.stuck > 4 && d > 40) { a.x = p.x - 12; a.y = p.y + 6; a.stuck = 0; } continue;
    }
    if (far) continue;
    if (a.mode === 'farm') {
      if (night) { const b = barnFor(a); if (b) { if (a.in) continue; const bx = b.x + b.w / 2, by = b.y + b.h + 3; if (Math.hypot(a.x - bx, a.y - by) < 9) { a.in = 1; continue; } bmove(a, bx, by, dt, R.spd * 1.5, true); if (a.stuck > 3) { a.x = bx; a.y = by; a.stuck = 0; } continue; }
        const z = nearest(G.zs, a.x, a.y, 44, o => [o.x, o.y], o => !o.layer && o.hp > 0 && !o.under);
        if (z) { if (a.k === 'boar' && grown(a)) { if (Math.hypot(z.x - a.x, z.y - a.y) < 10) { if (!(a.cd > 0)) { a.cd = 1.1; hurtZombie(z, 2, z.x - a.x, z.y - a.y, 6, 9); G.zs = G.zs.filter(q => q.hp > 0); } } else bmove(a, z.x, z.y, dt, R.run); continue; } bmove(a, a.x + (a.x - z.x) * 2, a.y + (a.y - z.y) * 2, dt, R.run * .55); continue; } }
      if (a.in) { a.in = 0; const b = a.barn; if (b) { a.x = b.x + b.w / 2 + (rand() - .5) * 20; a.y = b.y + b.h + 5; } }
      if (mateTick(a, dt)) continue;
      if (!night && p.layer === 0 && !p.boat && lures(a.k) && Math.hypot(p.x - a.x, p.y - a.y) < 60) { if (Math.hypot(p.x - a.x, p.y - a.y) > 15) bmove(a, p.x, p.y, dt, R.spd * 1.2); else a.moving = 0; continue; }
    } else wildMood(a, R, p, dt);
    if (a.busy) { a.busy = 0; continue; }
    if (a.t > 2.5 + (R.sh > 4 ? 2 : 0)) { a.t = rand(); const r = 8 + rand() * 26; a.tx = a.hx + (rand() - .5) * 2 * r; a.ty = a.hy + (rand() - .5) * 1.6 * r; if (rand() < .5) a.peck = 1.6; }
    if (a.peck > 0) a.moving = 0; else if (!bmove(a, a.tx, a.ty, dt, R.spd * .5)) { a.tx = a.x; a.ty = a.y; }
    if (Math.hypot(p.x - a.x, p.y - a.y) < 70 && p.layer === 0 && rand() < dt * .05) beastSound(a.k, 1);
  }
  WILD = WILD.filter(a => !a.gone); x.flock = followers().map(a => a.k);
}
// a wild animal: comes to its favourite food, runs from everything else; a boar does not run
function wildMood(a, R, p, dt) {
  const dx = p.x - a.x, dy = p.y - a.y, d = p.layer || p.boat ? 1e9 : Math.hypot(dx, dy) || 1;
  if (a.charge > 0) { a.charge -= dt; a.busy = 1; bmove(a, a.x + a.cx * 30, a.y + a.cy * 30, dt, 135); if (d < 9 && p.inv <= 0 && !p.ride) { a.charge = 0; hurtPlayer(1, a); } else if (d < 9) a.charge = 0; if (!(a.charge > 0)) a.cd = 1.8; return; }
  if (a.wind > 0) { a.wind -= dt; a.busy = 1; a.moving = 0; if (a.wind <= 0) { a.charge = .55; a.cx = dx / d; a.cy = dy / d; sfx(110, .2, 'sawtooth', .05, 60); } return; }
  if (R.mean && grown(a) && (a.mad > 0 ? d < 130 : d < 36 && !lures(a.k))) { a.mad = a.mad > 0 ? a.mad - dt : 5; a.busy = 1; if (d < 60 && !(a.cd > 0)) { a.wind = .6; if (Math.abs(dx) > 1) a.face = dx > 0 ? 1 : -1; for (let i = 0; i < 4; i++) G.parts.push({ x: a.x, y: a.y, vx: -dx / d * 20 + (rand() - .5) * 10, vy: -8, life: .4, col: '#c9a87a', layer: 0 }); } else bmove(a, p.x, p.y, dt, R.spd * 1.3); return; }
  if (lures(a.k) && d < 80 && !(a.fl > 0)) { a.busy = 1; if (d > 15) bmove(a, p.x, p.y, dt, R.spd * 1.2); else a.moving = 0; if (rand() < dt * .7) heartUp(a, '#ffd24a'); return; }
  if (R.shy && d < R.shy * armShy() && !(a.fl > 0) && !(a.tired > 0) && !lures(a.k)) { a.fl = 1.7 + rand(); if (rand() < .5) beastSound(a.k); a.fa = Math.atan2(-dy, -dx) + (rand() - .5) * .9; }
  if (a.tired > 0) a.tired -= dt;
  if (a.fl > 0) { a.fl -= dt; a.busy = 1; if (a.fa == null || rand() < dt * 2.5) a.fa = (d < 1e8 ? Math.atan2(-dy, -dx) : rand() * 6) + (rand() - .5) * 1.3; if (!bmove(a, a.x + Math.cos(a.fa) * 40, a.y + Math.sin(a.fa) * 34, dt, R.run)) a.fa += 1.4; a.hx = a.x; a.hy = a.y; a.tx = a.x; a.ty = a.y; if (a.fl <= 0) a.tired = 1.6; }
}
function heartUp(a, col) { G.parts.push({ x: a.x + (rand() - .5) * 8, y: a.y - 8 - RAN[a.k].sh, vx: (rand() - .5) * 8, vy: -16, life: .7, col: col || '#ff8fb1', layer: 0 }); }
// two fed animals of a kind look for each other; a moment later there are three
function mateTick(a, dt) {
  if (!(a.love > 0)) return false; const m = nearest(WILD, a.x, a.y, 90, o => [o.x, o.y], o => o !== a && o.k === a.k && o.love > 0 && tameOf(o) && o.mode !== 'ride'); if (!m) return false;
  if (Math.hypot(m.x - a.x, m.y - a.y) > 11) { bmove(a, m.x, m.y, dt, RAN[a.k].spd * 1.3, a.mode === 'follow'); return true; }
  a.moving = 0; a.kiss = (a.kiss || 0) + dt; if (a.kiss > 1.6) { a.kiss = m.kiss = 0; birth(a, m); } return true;
}
function birth(a, m) {
  a.love = m.love = 0; a.cb = m.cb = G.day + 1; if (herd().length >= HERDMAX) { toast(`${HERDMAX} animals is all this farm can feed`); return null; }
  const R = RAN[a.k], v = R.col.length > 1 ? (rand() < .08 ? 1 - a.v : rand() < .5 ? a.v : m.v) : 0, b = beast(a.k, (a.x + m.x) / 2, (a.y + m.y) / 2 + 3, 'farm', { v, kid: 2, cb: G.day + 3, nm: newName() }); if (a.mode === 'farm') { b.hx = a.hx; b.hy = a.hy; } WILD.push(b);
  for (let i = 0; i < 10; i++) heartUp(b); G.x.born = (G.x.born || 0) + 1; gainXP(12); sfx(900, .1, 'triangle', .05, 300); setTimeout(() => sfx(1200, .14, 'triangle', .05, 200), 120); beastSound(a.k); toast(`A ${R.kid} is born! You call it ${b.nm}`); return b;
}
// ---- hunting: wild animals can be hit like anything else ----
const foes = () => smFoes(G.p.layer || !WILD.length ? G.zs : G.zs.concat(WILD.filter(a => a.mode === 'wild' && Math.abs(a.x - G.p.x) < 190 && Math.abs(a.y - G.p.y) < 150)));
const prey = r => { if (G.p.layer || !WILD.length) return smFoes(G.zs); const p = G.p; for (const z of G.zs) if (!z.layer && z.hp > 0 && Math.hypot(z.x - p.x, z.y - p.y) < r + 10 + (z.type === 'falselight' ? 28 : 0)) return smFoes(G.zs); const hold = lures; return foes().filter(z => !z.an || !hold(z.k)); };
function hurtBeast(a, dmg, dx, dy, d, kb = 6) {
  if (a.mode !== 'wild' || a.gone) return; if (a.ghost) { evPush('ah', a.id, Math.min(20, Math.round(dmg))); a.flash = .12; return; }
  const n = Math.hypot(dx, dy) || 1; a.hp -= dmg; a.flash = .14; a.kx += dx / n * kb; a.ky += dy / n * kb; dmgNum(a.x, a.y - 14, Math.round(dmg), '#ffe08a'); beastSound(a.k); burst(a.x, a.y - 5, '#c0392b', 4, 18);
  if (RAN[a.k].mean) a.mad = 9; else { a.fl = 3; a.tired = 0; a.fa = Math.atan2(dy, dx) + (rand() - .5); } for (const o of WILD) if (o !== a && o.mode === 'wild' && Math.hypot(o.x - a.x, o.y - a.y) < 70 && !RAN[o.k].mean) o.fl = Math.max(o.fl || 0, 1.5);
  if (a.hp <= 0) { a.gone = 1; WILD = WILD.filter(q => q !== a); const g = butcher(a); toast(gain(g)); G.x.hunted = (G.x.hunted || 0) + 1; gainXP(3 + RAN[a.k].hp); burst(a.x, a.y - 5, '#ffffff', 10, 26); return g; }
}
const butcher = a => { const g = {}; for (const [k, n] of Object.entries(RAN[a.k].drop)) { const q = grown(a) ? n + (rand() < .25 ? 1 : 0) : Math.min(1, n); if (q) g[k] = q; } return g; };
// ---- taking one in ----
function tameBeast(a, f) {
  if (coopGuest()) return toast('Only the host can tame animals here');
  if (invCount(f[0]) < f[1]) return; if (followers().length >= 5) return toast('Five is as many as you can lead. Settle some first'); if (herd().length >= HERDMAX) return toast(`${HERDMAX} animals is all this farm can feed`);
  const R = RAN[a.k]; invRemove(f[0], f[1]); if (R.shy || R.mean || R.hp > 3) { a.trust = (a.trust || 0) + 1; const need = R.mean || a.k === 'pony' ? 3 : 2; if (a.trust < need) { a.mad = 0; a.fl = 0; heartUp(a); beastSound(a.k); return toast(`The ${kidOr(a)} takes it. ${need - a.trust} more and it will trust you`); } }
  a.mode = 'follow'; a.mad = 0; a.max += 2; a.hp = a.max; a.nm = newName(); a.name = a.nm; G.x.tamed = (G.x.tamed || 0) + 1; G.x.tkinds = G.x.tkinds || {}; G.x.tkinds[a.k] = 1; for (let i = 0; i < 6; i++) heartUp(a); beastSound(a.k); gainXP(8);
  toast(`${a.nm} the ${kidOr(a)} follows you. Walk up to it to tell it where to stay`); tip('animals');
}
const babyFeed = a => { a.kid = Math.max(0, a.kid - .5); heartUp(a); if (!a.kid) { a.max += 0; toast(`${a.nm} is all grown up`); } };
function feedBeast(a, f) { invRemove(f[0], f[1]); a.peck = 1.2; a.hp = Math.min(a.max, a.hp + 1); if (!grown(a)) return babyFeed(a); a.love = 30; for (let i = 0; i < 5; i++) heartUp(a); beastSound(a.k); toast(herd().some(o => o !== a && o.k === a.k && o.love > 0) ? `${a.nm} has found someone` : `${a.nm} is looking for a mate. Feed another ${RAN[a.k].n} too`); }
const canBreed = a => grown(a) && !(a.love > 0) && G.day >= a.cb;
const MAKEN = { egg: ['Collect the eggs', 'egg'], milk: ['Milk', 'milk'], wool: ['Shear', 'wool'], truffle: ['See what it dug up', null], forage: ['See what it found', null] };
function collectBeast(a) {
  const R = RAN[a.k], n = a.pr; a.pr = 0; let g; if (R.make === 'truffle') g = rand() < .04 ? { mapfrag: 1 } : pickOne([{ seed_pumpkin: 2 }, { seed_corn: 2 }, { coins: 2 + n }, { scrap: 1 }, { herb: 1 + n }, { food: 1 + n }]); else if (R.make === 'forage') g = pickOne([{ herb: 1 + n }, { food: 1 + n }, { fiber: 3 + n }, { seed_herb: 2 }]); else g = { [R.make]: n };
  if (a.k === 'sheep') { a.shorn = 1; sfx(1400, .08, 'square', .02, -300); setTimeout(() => sfx(1300, .08, 'square', .02, -300), 110); } if (a.k === 'hen' || a.k === 'duck') if (rand() < .3) g.feather = 1;
  if (g.egg) x2('eggsGot', g.egg); if (g.milk) x2('milkGot', g.milk); toast(gain(g)); burst(a.x, a.y - 6, '#fff6c2', 6, 16); beastSound(a.k); gainXP(2);
}
// ---- riding ----
function getOn(a) { const p = G.p; if (p.ride) return; a.mode = 'ride'; p.ride = a; p.x = a.x; p.y = a.y; sfx(300, .1, 'triangle', .05, 150); beastSound('pony'); G.x.rode = 1; toast('Up you go. Press act to get off'); }
function getOff(quiet) { // quiet: a boat, a cave, a door or worse took you off its back; it waits on the last dry spot
  const p = G.p, a = p.ride; if (!a) return; p.ride = null; a.mode = 'follow'; a.moving = 0; if (!quiet && tAt(p.x, p.y) >= 3) { a.x = p.x + 7; a.y = p.y + 1; }
  for (let r = 0; tAt(a.x, a.y) < 3 && r < 90; r += 4) for (let k = 0; k < 12; k++) { const x = a.x + Math.cos(k * .524) * r, y = a.y + Math.sin(k * .524) * r; if (tAt(x, y) >= 3 && !blockedSurface(x, y, { x, y })) { a.x = x; a.y = y; break; } }
  a.hx = a.x; a.hy = a.y; if (!quiet) sfx(200, .1, 'triangle', .04, -60);
}
const rideMul = p => p.ride ? 1.75 : 1;
// ---- farm buildings ----
const FB = [
  { id: 'paddock', name: 'Farm fence', d: 'Keeps animals in. Cheap, and the dead break it easily', cost: { wood: 1 }, w: 8, h: 8, spr: 'farm_post' },
  { id: 'pgate', name: 'Farm gate', d: 'You and animals that follow you walk through', cost: { wood: 2 }, w: 8, h: 8, spr: 'farm_gate' },
  { id: 'trough', name: 'Feed trough', d: 'Fill it with fiber, corn, carrots or pumpkins. Fed animals make something every morning', cost: { wood: 5 }, w: 16, h: 8, spr: 'farm_trough' },
  { id: 'waterer', name: 'Water pump', d: 'Pump it full, or let the rain do it. Animals with water make twice as much', cost: { stone: 5, scrap: 1, wood: 1 }, w: 8, h: 8, spr: 'farm_water' },
  { id: 'hay', name: 'Hay bale', d: '15 meals for grazing animals, already packed', cost: { fiber: 10 }, w: 16, h: 8, spr: 'farm_hay' },
  { id: 'nest', name: 'Nest box', d: 'Hens and ducks lay here. Put an egg in and it hatches', cost: { wood: 4, fiber: 3 }, w: 16, h: 8, spr: 'farm_nest' },
  { id: 'barn', name: 'Barn', d: '10 animals sleep inside, where the dead can\'t reach them', cost: { wood: 30, stone: 10, scrap: 3 }, w: 40, h: 16, spr: 'farm_barn' },
  { id: 'saltlick', name: 'Salt lick', d: 'Happy animals: babies come twice as often', cost: { stone: 6 }, w: 8, h: 8, spr: 'farm_salt' },
  { id: 'scarecrow', name: 'Scarecrow', d: 'The dead go for it before they go for your animals', cost: { wood: 3, fiber: 4 }, w: 8, h: 8, spr: 'farm_scare' },
  { id: 'hive', name: 'Beehive', d: 'Honey every other morning, every morning next to crops', cost: { wood: 6, fiber: 2 }, w: 8, h: 8, spr: 'farm_hive' },
  { id: 'smoker', name: 'Smoker', d: 'Hang up raw meat. It turns into smoked meat that feeds you for longer', cost: { stone: 8, wood: 4 }, w: 16, h: 8, spr: 'farm_smoker' } ];
for (const b of FB) if (!S[b.spr]) regS(b.spr, pat(['llll', 'lbbl', 'lbbl', 'llll']), 0, 0);

BUILDS.splice(BUILDS.findIndex(b => b.id === 'goatpen') + 1, 0, ...FB); const FBK = new Set(FB.map(b => b.id));
WALLHP.paddock = 45; WALLHP.pgate = 45;
const bst = b => { const x = G.x; x.farmB = x.farmB || {}; return x.farmB[penKey(b)] ||= {}; };
const farmB = (kind, x, y, r, f) => { let best = null, bd = r; for (const b of G.builds) { if (b.kind !== kind || b.layer) continue; const d = Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y); if (d < bd && (!f || f(b))) { bd = d; best = b; } } return best; };
function barnFor(a) { if (a.barn && G.builds.includes(a.barn) && Math.hypot(a.barn.x + 20 - a.hx, a.barn.y + 8 - a.hy) < 150) return a.barn; a.barn = farmB('barn', a.hx, a.hy, 150, b => WILD.filter(o => o !== a && o.barn === b).length < 10); return a.barn; }
const FEED = { fiber: 1, corn: 2, food: 2, pumpkin: 3 }, FMAX = 30;
function fillTrough(b) { const s = bst(b), h = heldItem(), k = FEED[h] && invCount(h) ? h : ['fiber', 'corn', 'pumpkin', 'food'].find(q => invCount(q) > (q === 'food' ? 5 : 0)); if (!k) return toast('Bring fiber, corn, carrots or pumpkins'); const n = Math.min(invCount(k), Math.ceil((FMAX - (s.f || 0)) / FEED[k]), 10); if (n < 1) return; invRemove(k, n); s.f = Math.min(FMAX, (s.f || 0) + n * FEED[k]); toast(`${n} ${RNAME[k] || k} in the trough (${s.f}/${FMAX} meals)`); sfx(260, .1, 'square', .03, 60); burst(b.x + 8, b.y + 2, '#ffe89a', 6, 14); }
const GRAZE = new Set(['sheep', 'cow', 'goat', 'rabbit', 'deer', 'pony']);
function farmBuildContext(p) {
  const b = farmB('barn', p.x, p.y, 1e3, q => p.x > q.x - 6 && p.x < q.x + q.w + 6 && p.y > q.y - 4 && p.y < q.y + q.h + 11) || nearest(G.builds, p.x, p.y, 15, o => [o.x + o.w / 2, o.y + o.h / 2 + 2], o => FBK.has(o.kind) && !o.layer); if (!b) return null; const s = bst(b);
  switch (b.kind) {
    case 'trough': return (s.f || 0) > FMAX - 2 ? null : { t: `Fill the feed trough (${s.f || 0}/${FMAX})`, fn: () => fillTrough(b) };
    case 'waterer': return (s.w || 0) >= 24 ? null : { t: `Pump water (${s.w || 0}/24)`, fn: () => { s.w = Math.min(24, (s.w || 0) + 8); sfx(500, .18, 'sine', .04, -250); burst(b.x + 4, b.y, '#7fe0f0', 8, 16); } };
    case 'hay': return { t: `Hay bale: ${s.f ?? 15} meals left`, fn: () => sfx(200, .05, 'square', .02) };
    case 'nest': if (s.e > 0) return { t: `Collect ${s.e} egg${s.e > 1 ? 's' : ''}`, fn: () => { const n = s.e; s.e = 0; toast(gain({ egg: n })); x2('eggsGot', n); sfx(700, .08, 'triangle', .05, 200); } }; if (s.h) return { t: 'Something is moving in the egg', fn: () => toast('It will hatch by morning') }; return { t: invCount('egg') ? 'Put an egg in to hatch' : 'Nest box: empty', fn: () => { if (!invCount('egg')) return; invRemove('egg', 1); s.h = 1; toast('Tucked in warm. It will hatch by morning'); sfx(600, .08, 'triangle', .04, 100); } };
    case 'hive': return s.o > 0 ? { t: `Collect ${s.o} honey`, fn: () => { const n = s.o; s.o = 0; toast(gain({ honey: n })); sfx(300, .3, 'sawtooth', .015, 30); } } : { t: 'The bees are busy', fn: () => sfx(220, .5, 'sawtooth', .012, 20) };
    case 'smoker': return s.d > 0 ? { t: `Take ${s.d} smoked meat`, fn: () => { const n = s.d; s.d = 0; toast(gain({ smoked: n })); sfx(600, .08, 'triangle', .04, 200); } } : invCount('meat') && (s.m || 0) < 10 ? { t: `Hang up raw meat (${s.m || 0}/10)`, fn: () => { const n = Math.min(invCount('meat'), 10 - (s.m || 0)); invRemove('meat', n); s.m = (s.m || 0) + n; toast(`${n} meat over the smoke`); sfx(240, .1, 'square', .03); } } : { t: s.m ? `Smoking: ${s.m} left` : 'Smoker: bring raw meat', fn: () => sfx(200, .05, 'square', .02) };
    case 'saltlick': return null; case 'scarecrow': return null;
    case 'barn': return { t: `Barn: ${WILD.filter(a => a.barn === b).length}/10 animals`, fn: openFarm };
  } return null;
}
// ---- press act near an animal ----
function farmContext() {
  const p = G.p; if (p.layer || p.boat || p.ride) return null; if (G.zs.some(z => !z.layer && z.hp > 0 && !z.asleep && Math.hypot(z.x - p.x, z.y - p.y) < 30)) return null;
  const w = nearest(WILD, p.x, p.y, 17, o => [o.x, o.y], o => o.mode === 'wild'), h = heldItem(), arm = w && h && WBY[h] && !lures(w.k), wd = w ? Math.hypot(w.x - p.x, w.y - p.y) : 1e9;
  const t = arm ? null : nearest(WILD, p.x, p.y, Math.min(14, wd), o => [o.x, o.y], o => tameOf(o) && !o.in);
  if (t) { const R = RAN[t.k], f = beastFood(t.k), hold = lures(t.k);
    if (t.pr > 0 && grown(t) && R.make) return { t: MAKEN[R.make][1] ? `${MAKEN[R.make][0]}${R.make === 'egg' ? '' : ' ' + t.nm}` : `${t.nm}: ${MAKEN[R.make][0].toLowerCase()}`, fn: () => collectBeast(t) };
    if (f && hold && canBreed(t)) return { t: `Feed ${t.nm} (${f[1]} ${RNAME[f[0]] || f[0]}): it will look for a mate`, fn: () => feedBeast(t, f) };
    if (f && hold && !grown(t)) return { t: `Feed ${t.nm} so it grows faster`, fn: () => feedBeast(t, f) };
    if (t.k === 'pony' && grown(t) && invCount('saddle')) return { t: `Ride ${t.nm}`, fn: () => getOn(t) };
  }
  const fb = arm || coopGuest() ? null : farmBuildContext(p); if (fb) return fb;
  if (!w) return null; const R = RAN[w.k], f = lures(w.k) && !coopGuest() ? beastFood(w.k) : null, FN = R.food[0], need = R.mean || w.k === 'pony' ? 3 : R.shy || R.hp > 3 ? 2 : 1;
  if (f) return { t: `Feed the ${kidOr(w)}: ${f[1]} ${RNAME[f[0]] || f[0]}${need > 1 ? ` (${(w.trust || 0) + 1} of ${need})` : ''}`, fn: () => tameBeast(w, f) };
  return null;
}
// hunting comes after people, chests, repairs and beds. nd: how far the nearest tree, rock or bush is. An animal you already hit comes before those
function huntContext(p, nd) {
  if (p.layer || p.boat || p.ride || G.visit) return null; const w = nearest(WILD, p.x, p.y, 17, o => [o.x, o.y], o => o.mode === 'wild'); if (!w) return null;
  const h = heldItem(), arm = h && WBY[h] && !lures(w.k), hit = w.hp < w.max; if (!hit && nd < 13 && nd < Math.hypot(w.x - p.x, w.y - p.y)) return null; const FN = RAN[w.k].food[0];
  return { t: arm || hit || coopGuest() ? `Hunt the ${kidOr(w)}` : `Hunt the ${kidOr(w)}, or hold ${RNAME[FN[0]] || FN[0]} to tame it`, fn: attack };
}
// nothing else to do here: have a look at the animal next to you
function beastContext() { const p = G.p; if (p.layer || p.boat || p.ride || G.visit) return null; const t = nearest(WILD, p.x, p.y, 14, o => [o.x, o.y], o => tameOf(o) && !o.in); return t && !G.zs.some(z => !z.layer && z.hp > 0 && Math.hypot(z.x - p.x, z.y - p.y) < 60) ? { t: `${t.nm} the ${kidOr(t)}`, fn: () => openBeast(t) } : null; }
const beastState = a => [grown(a) ? '' : `grows up in ${Math.max(1, Math.ceil(a.kid))} day${a.kid > 1 ? 's' : ''}`, a.pr > 0 && RAN[a.k].make ? 'has something for you' : '', a.love > 0 ? 'looking for a mate' : grown(a) && G.day < a.cb ? 'will not breed again until tomorrow' : '', a.ate === G.day ? 'well fed' : !RAN[a.k].make ? 'grazing' : GRAZE.has(a.k) ? 'grazing: makes something every other day' : 'could use a trough', a.mode === 'follow' ? 'following you' : ''].filter(Boolean).join(' · ');
const BPIC = {}; const beastPic = a => { const k = sheetOf(a), kid = a.kid > 0, id = k + (kid ? 'k' : ''); if (BPIC[id]) return BPIC[id]; const s = V2[k]; if (!s || !s.img) return PIU.r_hen; const c = document.createElement('canvas'); c.width = s.fw; c.height = s.fh; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(s.img, (kid && a.k !== 'hen' && a.k !== 'goat' ? 8 : 0) * s.fw, s.fh, s.fw, s.fh, 0, 0, s.fw, s.fh);
  const d = g.getImageData(0, 0, s.fw, s.fh).data; let x0 = 99, y0 = 99, x1 = 0, y1 = 0; for (let y = 0; y < s.fh; y++) for (let x = 0; x < s.fw; x++) if (d[(y * s.fw + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const n = Math.max(x1 - x0, y1 - y0) + 3, q = document.createElement('canvas'); q.width = q.height = n; q.getContext('2d').drawImage(c, Math.round((n - x1 - x0 - 1) / 2), Math.round((n - y1 - y0 - 1) / 2)); return BPIC[id] = q.toDataURL(); };
function openBeast(a) {
  let sure = ''; const R = RAN[a.k]; openPanel(a.nm, () => { const f = beastFood(a.k), stall = harborHas('stall');
    return `<div class="rec"><div class="pic"><img src="${beastPic(a)}" alt=""></div><div><b>${esc(a.nm)}, ${R.col[a.v] || ''} ${kidOr(a)}</b><small>Health ${Math.ceil(a.hp)}/${a.max} · ${beastState(a)}</small></div></div>
      <p>Likes ${R.food.map(q => RNAME[q[0]] || q[0]).slice(0, 3).join(', ')}. ${R.make ? { egg: 'Lays eggs', milk: 'Gives milk', wool: 'Gives wool', truffle: 'Digs up seeds, coins and scrap', forage: 'Finds herbs and berries' }[R.make] + ' in the morning.' : 'With a saddle you can ride it.'}${a.k === 'boar' ? ' At night it fights the dead.' : ''} Feed two grown ones and they have a baby.</p>
      <div class="row"><button class="btn" data-bf="feed" ${f && (canBreed(a) || !grown(a)) ? '' : 'disabled'}>Feed${f ? ` (${f[1]} ${RNAME[f[0]] || f[0]})` : ''}</button><button class="btn" data-bf="mode">${a.mode === 'follow' ? 'Live here' : 'Follow me'}</button><button class="btn" data-bf="pet">Pet</button></div>
      <label class="field">Name <input id="bname" maxlength="14" value="${esc(a.nm)}"></label><div class="row"><button class="btn small" data-bf="name">Save name</button>${stall && grown(a) ? `<button class="btn small" data-bf="sell" ${purseLeft() >= Math.round(R.price * .6) ? '' : 'disabled'}>${sure === 'sell' ? 'Sell for good? Tap again' : purseLeft() >= Math.round(R.price * .6) ? `Sell (${Math.round(R.price * .6)} coins)` : `Trader has only ${purseLeft()} coins`}</button>` : ''}<button class="btn small" data-bf="meat">${sure === 'meat' ? `Butcher ${esc(a.nm)}? Tap again` : `Butcher (${Object.entries(R.drop).map(([k, n]) => `${grown(a) ? n : Math.min(1, n)} ${RNAME[k]}`).join(', ')})`}</button><button class="btn small" data-bf="free">${sure === 'free' ? 'Let it go? Tap again' : 'Set free'}</button></div>`; }, B => {
    B.querySelectorAll('[data-bf]').forEach(b => b.onclick = () => { const k = b.dataset.bf; if (!WILD.includes(a)) return closeMenu();
      if (k === 'feed') { const f = beastFood(a.k); if (f) feedBeast(a, f); } if (k === 'mode') { if (a.mode === 'follow') settle(a); else { if (followers().length >= 5) return toast('Five is as many as you can lead'); a.mode = 'follow'; a.barn = null; G.x.nopen = time + 12; toast(`${a.nm} follows you`); } closeMenu(); return; }
      if (k === 'pet') { heartUp(a); beastSound(a.k); a.hp = Math.min(a.max, a.hp + 1); toast(`${a.nm} leans into your hand`); } if (k === 'name') { a.nm = a.name = cleanName(B.querySelector('#bname').value) || a.nm; panelFns.title = a.nm; toast(`${a.nm} it is`); }
      if (k === 'sell' || k === 'meat' || k === 'free') { if (sure !== k) { sure = k; return refreshPanel(); } closeMenu(); if (k === 'free') { a.mode = 'wild'; a.hx = a.x; a.hy = a.y; a.trust = 1; a.max = RAN[a.k].hp; a.hp = Math.min(a.hp, a.max); return toast(`${a.nm} looks back once, then goes`); } WILD = WILD.filter(q => q !== a); if (k === 'sell') { const c = Math.round(R.price * .6); if (purseLeft() < c) { WILD.push(a); return; } G.x.mktCoins -= c; G.coins += c; toast(`${a.nm} goes to a good home. +${c} coins`); sfx(880, .1, 'square', .04, 200); } else { toast(gain(butcher(a))); burst(a.x, a.y - 5, '#ffffff', 8, 20); } hudUpdate(); return; }
      refreshPanel(); }); });
}
Object.assign(SELL, { hide: 3, wool: 2, feather: 1 });
const mktDawn = () => { const x = G.x; if (x.mktDay !== G.day) { x.mktDay = G.day; x.mktCoins = 30 + G.day * 2 + (x.won ? 30 : 0); x.mkt = TRADES.slice().sort(() => rand() - .5).slice(0, 4).map(([g, r]) => [g, r, 3]); } }; // copies: buying writes the stock into the row
const purseLeft = () => { mktDawn(); return G.x.mktCoins || 0; };
function settle(a) { a.mode = 'farm'; a.hx = a.x; a.hy = a.y; a.tx = a.x; a.ty = a.y; a.barn = null; G.x.animals = (G.x.animals || 0) + 1; toast(`${a.nm} lives here now${barnFor(a) ? ' and sleeps in the barn' : ''}`); autosave(); }
function openFarm() {
  openPanel('Your farm', () => { const H = herd(), by = {}; for (const a of H) (by[a.k] ||= []).push(a); const T = G.builds.filter(b => b.kind === 'trough').reduce((n, b) => n + (bst(b).f || 0), 0) + G.builds.filter(b => b.kind === 'hay').reduce((n, b) => n + (bst(b).f ?? 15), 0);
    return `<p><b>${H.length} of ${HERDMAX} animals.</b> ${T} meals in troughs and hay. ${WILD.some(a => a.in) ? 'Everyone in the barn is safe until morning.' : 'A fed animal makes something every morning; water doubles it.'}</p>` + (H.length ? Object.values(by).flat().map(a => `<div class="rec"><div class="pic"><img src="${beastPic(a)}" alt=""></div><div><b>${esc(a.nm)} the ${kidOr(a)}</b><small>${beastState(a)}</small></div><button class="btn small" data-ob="${a.id}">Look</button></div>`).join('') : '<p>No animals yet. Hold food an animal likes and it walks up to you. Feed it, and it follows you home.</p>'); }, B => B.querySelectorAll('[data-ob]').forEach(b => b.onclick = () => { const a = WILD.find(q => q.id === +b.dataset.ob); if (a) openBeast(a); }));
}
// taking a farm building down gives back what was in it
function farmRemoved(b) { if (!FBK.has(b.kind) || !G.x.farmB) return; const s = G.x.farmB[penKey(b)]; if (!s) return; const g = {}, put = (k, n) => { if (n > 0) g[k] = (g[k] || 0) + n; }; if (b.kind === 'trough') put('fiber', s.f | 0); put('egg', (s.e | 0) + (s.h ? 1 : 0)); put('honey', s.o | 0); put('meat', s.m | 0); put('smoked', s.d | 0); delete G.x.farmB[penKey(b)]; if (Object.keys(g).length) toast(gain(g)); }
// ---- mornings ----
function farmDawn(msgs) {
  if (G.visit || coopGuest()) return; const x = G.x, keep = new Set(G.builds.map(penKey)), rain = /rain|storm/.test(x.wx?.k || ''); for (const k in x.farmB || {}) if (!keep.has(k)) delete x.farmB[k];
  const H = herd(); let ready = 0, hungry = 0;
  for (const b of G.builds) { if (b.layer) continue; if (b.kind === 'waterer' && rain) bst(b).w = 24; if (b.kind === 'hive') { const s = bst(b), crops = G.cells.some(c => c.st > 0 && Math.hypot(c.x - b.x, c.y - b.y) < 90); if (seasonK() !== 'winter' && (crops || G.day % 2 === 0)) s.o = Math.min(4, (s.o || 0) + 1); }
    if (b.kind === 'nest' && bst(b).h) { if (herd().length >= HERDMAX) msgs.push('the farm is full, so the egg in the nest box waits'); else { bst(b).h = 0; const k = rand() < .7 ? 'hen' : 'duck', c = beast(k, b.x + 8, b.y + 12, 'farm', { kid: 2, cb: G.day + 3, nm: newName(), v: k === 'duck' && rand() < .4 ? 1 : 0 }); WILD.push(c); x.born = (x.born || 0) + 1; msgs.push(`the egg hatched: a ${RAN[k].kid} called ${c.nm}`); } }
    if (b.kind === 'smoker') { const s = bst(b); if (s.m) { s.d = (s.d || 0) + s.m; s.m = 0; } } }
  for (const a of H) { const R = RAN[a.k], X = a.hx, Y = a.hy, t = farmB('trough', X, Y, 110, b => bst(b).f > 0) || (GRAZE.has(a.k) ? farmB('hay', X, Y, 110, b => (bst(b).f ?? 15) > 0) : null), w = farmB('waterer', X, Y, 110, b => bst(b).w > 0); let fed = 0;
    if (t) { const s = bst(t); s.f = (s.f ?? 15) - 1; fed = 1; if (t.kind === 'hay' && s.f <= 0) { G.builds.splice(G.builds.indexOf(t), 1); buildGrid.remove(t); delete x.farmB[penKey(t)]; coopRemoved(t); } } if (w) bst(w).w--; a.ate = fed ? G.day : a.ate; a.hp = a.max; a.shorn = fed || G.day % 2 ? 0 : a.shorn;
    if (a.kid > 0) { a.kid = Math.max(0, a.kid - (fed ? 1.3 : 1)); if (!a.kid) msgs.push(`${a.nm} the ${R.n} is all grown up`); continue; }
    if (!R.make) continue; const eats = fed || (GRAZE.has(a.k) && G.day % 2 === 0 && seasonK() !== 'winter'); if (!eats) { if (!GRAZE.has(a.k)) hungry++; continue; } if (R.every > 1 && (G.day + a.id) % R.every) continue;
    const n = w ? 2 : 1, nb = R.make === 'egg' ? farmB('nest', X, Y, 110, b => (bst(b).e || 0) < 12) : null; if (nb) bst(nb).e = (bst(nb).e || 0) + n; else a.pr = Math.min(R.mx || R.max, a.pr + n); ready++; }
  // well-fed pairs have babies on their own
  for (const k in RAN) { const G2 = H.filter(a => a.k === k && a.mode === 'farm' && !a.kid && a.ate === G.day && G.day >= a.cb); for (let i = 0; i + 1 < G2.length; i += 2) if (Math.hypot(G2[i].hx - G2[i + 1].hx, G2[i].hy - G2[i + 1].hy) < 160 && rand() < (farmB('saltlick', G2[i].hx, G2[i].hy, 120) ? .5 : .25)) birth(G2[i], G2[i + 1]); }
  if (ready) msgs.push(`${ready} of your animals ${ready > 1 ? 'have' : 'has'} something for you`); if (hungry > 1) msgs.push(`${hungry} hungry animals made nothing: fill a trough`);
  for (const k in FARMK) if (WILD.filter(a => a.mode === 'wild' && a.k === k).length < RAN[k].wild) { const ok = wildPut(k, 0, 240, 860); if (ok && WILD.at(-1) && Math.hypot(WILD.at(-1).x - G.p.x, WILD.at(-1).y - G.p.y) < 200) WILD.pop(); }
}
// ---- at night the dead go for scarecrows first, then for animals outside ----
const farmTargets = () => { if (G.phase === 'day' || G.visit) return []; const a = []; for (const b of G.builds) if (b.kind === 'scarecrow' && b.hp > 0) { const s = b._s || (b._s = { scare: b, x: b.x + 4, y: b.y + 7, hp: 14, max: 14, layer: 0, inv: 0, name: 'The scarecrow' }); s.inv = Math.max(0, s.inv - .016); a.push(s); } for (const q of WILD) if (q.mode === 'farm' && !q.in && q.hp > 0 && !(a.length && a.some(s => s.scare && Math.hypot(s.x - q.x, s.y - q.y) < 90))) a.push(q); return a; };
function farmLost(o) {
  if (o.scare) { const b = o.scare; G.builds.splice(G.builds.indexOf(b), 1); buildGrid.remove(b); coopRemoved(b); burst(o.x, o.y - 8, '#ffe89a', 14, 28); toast('The scarecrow went down fighting'); return true; }
  if (o.an) { WILD = WILD.filter(a => a !== o); G.x.lostAnimals = (G.x.lostAnimals || 0) + 1; burst(o.x, o.y - 5, '#c0392b', 10, 26); beastSound(o.k); toast(`The dead got ${o.nm} the ${kidOr(o)}. A barn would have kept it safe`); return true; } return false;
}
// ---- drawing ----
const sheetOf = a => a.k === 'hen' && !(a.kid > 0) ? 'chicken_walk' : a.k === 'goat' && !(a.kid > 0) ? 'goat_idle' : a.k === 'sheep' && a.shorn && !(a.kid > 0) ? 'an_shorn' : 'an_' + a.k + (a.v ? 2 : '');
function drawBeast(a) {
  const old = (a.k === 'hen' || a.k === 'goat') && !(a.kid > 0); if (old) drawAnimal(a); else { const k = sheetOf(a), s = V2[k]; if (!s || !s.img) return; const row = v2move(a), walk = a.moving > 0 || a._mv > 0, kid = a.kid > 0, b = kid ? (a.k === 'hen' || a.k === 'goat' ? 0 : 8) : 0, fast = a.fl > 0 || a.charge > 0 ? 15 : 8;
    const f = kid ? (walk ? b + 1 + Math.floor(a.t * 9 + a.id) % 4 : b) : walk ? 2 + Math.floor(time * fast + a.id) % 4 : a.peck > 0 ? 6 + Math.floor(time * 2.5) % 2 : Math.floor(time * 1.6 + a.id) % 2;
    v2shadow(a.x, a.y, RAN[a.k].sh * (kid ? .6 : 1), RAN[a.k].sh * (kid ? .2 : .32), .27); v2draw(k, f, row, a.x + (a.wind > 0 ? Math.floor(time * 30) % 2 - .5 : 0), a.y, a.flash > 0); }
  if (a.wind > 0) px(a.x, a.y - 20, '#ff5a4a'), px(a.x, a.y - 22, '#ff5a4a'), px(a.x, a.y - 17, '#ff5a4a');
  if (a.pr > 0 && a.mode !== 'wild' && RAN[a.k].make) { const c = PI['f_' + ({ truffle: 'honey', forage: 'honey' }[RAN[a.k].make] || RAN[a.k].make)] || RANI[RAN[a.k].make]?.[0]; if (c) { const y = a.y - 13 - RAN[a.k].sh * 1.6 + Math.sin(time * 3 + a.id) * .8; ctx.drawImage(c, a.x - c.width / 4, y - c.height / 2, c.width / 2, c.height / 2); } }
  if (a.hp < a.max && a.flash > 0 || a.mad > 0 && a.mode === 'wild') { ctx.fillStyle = '#2b2a33'; ctx.fillRect(a.x - 5, a.y - 20, 10, 2.5); ctx.fillStyle = '#e5484d'; ctx.fillRect(a.x - 4.5, a.y - 19.5, 9 * Math.max(0, a.hp / a.max), 1.5); }
}
function drawRider(L) {
  const p = G.p, a = p.ride; if (!a) return false; const row = v2row(p, p.fx, p.fy), k = sheetOf(a), front = row === 0 || row === 1 || row === 7, up = 9.5 + (p.moving > 0 ? Math.abs(Math.sin(time * 11)) * .8 : 0);
  L.push([p.y, () => camHero(p, () => { if (p.inv > 0 && Math.floor(time * 20) % 2) return; const f = p.moving > 0 ? 2 + Math.floor(time * 12) % 4 : Math.floor(time * 1.6) % 2, pony = () => v2draw(k, f, row, p.x, p.y), hero = () => { // the legs are cut off where the saddle is; camHero draws on a canvas of its own, which needs the same cut
      const h = camActive() && RS >= 4 && camHC; if (h) { const n = 128 * RS; h.save(); h.setTransform(1, 0, 0, 1, 0, 0); h.beginPath(); h.rect(0, 0, n, n * .6 - 11.5 * RS); h.clip(); }
      ctx.save(); ctx.beginPath(); ctx.rect(p.x - 40, p.y - 80, 80, 80 - 11.5); ctx.clip(); drawHero(p, p.y - up, { moving: 0, noShadow: true }); ctx.restore(); if (h) h.restore(); }; v2shadow(p.x, p.y, 8, 2.6, .3); if (front) { hero(); pony(); } else { pony(); hero(); } drawAimMark(p); })]); return true;
}
// fences join up with their neighbours; 1 unit is 2 pixels, like the rest of the art
function drawPaddock(s) {
  const X = s.x, Y = s.y, c = (a, b, w, h, k) => { ctx.fillStyle = k; ctx.fillRect(a, b, w, h); }, nb = (dx, dy) => { let f = false; wallGrid.query(X + 4 + dx, Y + 4 + dy, X + 4 + dx, Y + 4 + dy, q => { if ((q.kind === 'paddock' || q.kind === 'pgate') && inR(q, X + 4 + dx, Y + 4 + dy)) f = true; }); return f; }, D = '#2b1a18', W = '#b9784a', LI = '#dfa46c', SH2 = '#7d4a30', low = s.hp < s.max * .5;
  if (s.kind === 'pgate') { if (nb(0, -8) || nb(0, 8)) { c(X + 2.5, Y - 4, 3, 13, D); c(X + 3, Y - 3.5, 2, 12, '#efe6d8'); c(X + 3, Y - 1, 2, .5, SH2); c(X + 3, Y + 3, 2, .5, SH2); return; } wPivot('farm_gate', X + 4, Y + 7); return; }
  if (nb(8, 0)) for (const y of low ? [3.5] : [0, 3.5]) { c(X + 4, Y + y - .5, 8, 2.5, D); c(X + 4, Y + y, 8, 1.5, W); c(X + 4, Y + y, 8, .5, LI); }
  if (nb(0, 8)) { c(X + 3, Y + 1, 2, 9, D); c(X + 3.5, Y + 1, 1, 9, W); c(X + 3.5, Y + 1, .5, 9, LI); }
  c(X + 2, Y - 3, 4, 10.5, D); c(X + 2.5, Y - 2.5, 3, 9.5, W); c(X + 2.5, Y - 2.5, 1, 9.5, LI); c(X + 4.5, Y - 2.5, 1, 9.5, SH2); c(X + 2.5, Y - 2.5, 3, 1, LI);
}
const FBS = { trough: s => s.f > 0 ? 'farm_troughf' : 'farm_trough', waterer: s => s.w > 0 ? 'farm_waterf' : 'farm_water', hay: () => 'farm_hay', nest: s => s.e > 0 || s.h ? 'farm_nestf' : 'farm_nest', barn: () => 'farm_barn', saltlick: () => 'farm_salt', scarecrow: () => 'farm_scare', hive: () => 'farm_hive', smoker: () => 'farm_smoker' };
function farmDrawBuild(b, L) {
  const f = FBS[b.kind]; if (!f) return false; const s = bst(b), x = b.x + b.w / 2, y = b.y + b.h - (b.kind === 'barn' ? 1 : 2);
  L.push([y, () => { const sh = b._s && b._s.inv > .85 ? Math.sin(time * 60) * .7 : 0; wPivot(f(s), x + sh, y); if (b.kind === 'smoker' && s.m && Math.random() < .12) G.parts.push({ x: x + 2, y: y - 22, vx: 2 + Math.random() * 4, vy: -10, life: 1.1, col: '#c9c6d2', layer: 0 }); if (b.kind === 'smoker' && s.d > 0 || b.kind === 'hive' && s.o > 0) { const c = PI[b.kind === 'hive' ? 'f_honey' : 'f_smoked']; ctx.drawImage(c, x - c.width / 4, y - 32 + Math.sin(time * 3), c.width / 2, c.height / 2); } if (b.kind === 'hive' && G.phase === 'day') for (let i = 0; i < 3; i++) { const t = time * (2 + i * .3) + i * 2; px(x + Math.sin(t) * (9 + i * 3), y - 9 + Math.cos(t * 1.3) * 6, '#ffd24a'); } }]);
  return true;
}
function drawHerd(L) {
  if (G.p.layer !== 0 || G.visit) return; for (const a of WILD) if (!a.in && a.mode !== 'ride' && vis(a.x, a.y, 24)) L.push([a.y, () => drawBeast(a)]);
}
function herdMini(g) { for (const a of WILD) { if (a.mode === 'wild' && !G.x.mapAnimals) continue; g.fillStyle = a.mode === 'wild' ? '#ffffff' : '#ffb3cf'; g.fillRect(a.x / MMS | 0, a.y / MMS | 0, 1, 1); } }
// ---- co-op: the host's animals are shown to a friend, who can hunt them too ----
// a friend's hit on an animal arrives here; the meat goes back to them
function farmEv(t, e, host) {
  if (host && t === 'ah') { const a = WILD.find(q => q.id === +e[2] && q.mode === 'wild'); if (a && REM && Math.hypot(a.x - REM.x, a.y - REM.y) < 260) { const d = num(e[3], 0, 30); if (a.hp - d <= 0) { a.gone = 1; WILD = WILD.filter(q => q !== a); evPush('ag', BKEYS.indexOf(a.k), a.kid > 0 ? 1 : 0); burst(a.x, a.y - 5, '#ffffff', 10, 26); } else hurtBeast(a, d, a.x - REM.x, a.y - REM.y); } return true; }
  if (!host && t === 'ag') { const k = BKEYS[i16(e[2], BKEYS.length - 1)]; toast(gain(butcher({ k, kid: e[3] ? 1 : 0 }))); gainXP(3 + RAN[k].hp); return true; } return false;
}
const BKEYS = Object.keys(RAN);
const herdSend = o => { o.an = []; if (!REM || REM.layer) return; const l = WILD.filter(a => !a.in && a.mode !== 'ride' && Math.abs(a.x - REM.x) < 260 && Math.abs(a.y - REM.y) < 200).sort((a, b) => Math.hypot(a.x - REM.x, a.y - REM.y) - Math.hypot(b.x - REM.x, b.y - REM.y)).slice(0, 12).map(a => [a.id, BKEYS.indexOf(a.k), a.v, Math.round(a.x), Math.round(a.y), a.kid > 0 ? 1 : 0, a.mode === 'wild' ? 0 : 1, a.shorn ? 1 : 0]); o.an = l; };
function herdMirror(pr) { const L = Array.isArray(pr.an) ? pr.an.filter(Array.isArray).slice(0, 12) : []; WILD = L.map(a => { const id = i16(a[0], 1e9), o = WILD.find(q => q.id === id), k = BKEYS[i16(a[1], BKEYS.length - 1)], q = o || beast(k, num(a[3], 0, WW), num(a[4], 0, WH), 'wild'); q.id = id; q.ghost = 1; q.v = a[2] && RAN[k].col.length > 1 ? 1 : 0; q.x2 = num(a[3], 0, WW); q.y2 = num(a[4], 0, WH); q.kid = a[5] ? 1 : 0; q.mode = a[6] ? 'far' : 'wild'; q.shorn = a[7] ? 1 : 0; return q; }); }
function herdGuest(dt) { const k = Math.min(1, dt * 10); for (const a of WILD) { a.t += dt; a.flash = Math.max(0, a.flash - dt); if (a.x2 == null) continue; const dx = a.x2 - a.x, dy = a.y2 - a.y; a.x += dx * k; a.y += dy * k; a.moving = Math.abs(dx) + Math.abs(dy) > .5 ? a.moving + dt : 0; } }
XT.farm = Object.assign(XT.farm || {}, { all: () => WILD, herd, put: (k, x, y, mode, o) => { const a = beast(k, x, y, mode || 'farm', { nm: newName(), ...o }); WILD.push(a); return a.id; }, by: id => WILD.find(a => a.id === id), st: i => bst(G.builds.filter(b => FBK.has(b.kind))[i]), dawn: () => { const m = []; farmDawn(m); return m; }, open: openFarm, beast: id => openBeast(WILD.find(a => a.id === id)), hurt: (id, d) => hurtBeast(WILD.find(a => a.id === id), d, 1, 0, 1), birth, save: herdSave, on: id => getOn(WILD.find(a => a.id === id)), off: () => getOff(), targets: farmTargets, build: (k, x, y) => { const b = BUILDS.find(q => q.id === k); if (WALLHP[k]) return addWall(x, y, 8, 8, k, WALLHP[k], 0, k.endsWith('gate') ? { gate: true } : {}); const o = { kind: k, x, y, w: b.w, h: b.h, layer: 0, hp: buildHP(k), cd: 0, ht: 0 }; G.builds.push(o); buildGrid.add(o, x, y, x + b.w - 1, y + b.h - 1); return G.builds.filter(b => FBK.has(b.kind)).length - 1; } });
