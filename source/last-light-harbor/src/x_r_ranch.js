// ================= animals: hens and goats =================
// Wild hens and goats roam Harbor Isle. Feed one and it follows you; walk it to a henhouse or goat pen and it
// moves in. Every morning hens lay eggs and goats give milk (more if you put out feed, and in winter only if
// you do). Eggs and milk cook into new meals. At night the dead go for the animals, so build pens inside your
// walls, or guard them.
const RANP = {
  hen: ['....r..', '...wwr.', '...wky.', 'wwwwww.', 'wwSwww.', '.wwww..', '..y.y..'],
  hen2: ['....r..', '...wwr.', '...wky.', 'wwwwww.', 'wwSwww.', '.wwww..', '.y..y..'],
  peck: ['.......', '.......', 'wwww...', 'wwSwwr.', '.wwwwwr', '.wwwwky', '..y.y..'],
  goat: ['........s.s.', '........ss..', '........eeee', '.......eekeq', 'e.eeeeeeee..', '.eeeqqeeeS..', '.eeeeeeeee..', '.e.e...e.e..', '.s.s...s.s..'],
  goat2: ['........s.s.', '........ss..', '........eeee', '.......eekeq', 'e.eeeeeeee..', '.eeeqqeeeS..', '.eeeeeeeee..', '..e.e...e.e.', '..s.s...s.s.'],
  graze: ['............', '............', '............', 'e.eeeeeeee..', '.eeeqqeeeess', '.eeeeeeeeeek', '.eeeeeeee.eq', '.e.e...e.e..', '.s.s...s.s..'],
  henhouse: ['.......rr.......', '.....rrrrrr.....', '...rrrrrrrrrr...', '.rrrrrrrrrrrrrr.', 'rrrrrrrrrrrrrrrr', '.llllllllllllll.', '.ltttltttltttll.', '.llllllllllllll.', '.lttkkkktttyttl.', '.lllkkkkllllll.', '.ltlkkkkltttll.', '.lllkkkkllllll.', '.bbbbbbbbbbbbbb.', '....ttt.........', '...ttt..........'],
  penback: ['b..........b..........b.', 'blllllllllllllllllllllb', 'b..........b..........b', 'blllllllllllllllllllllb', 'b...yoy...........ssss.', 'b..yoyoy..........skkkb', 'b..........b..........b'],
  penfront: ['b..........b..........b', 'blllllllllllllllllllllb', 'b..........b..........b', 'bbllllllllllllllllllllbb'],
  egg: ['.ee.', 'eeee', 'eeee', '.ee.'],
  milk: ['.SS.', 'swws', 'swws', 'swws', 'ssss'],
};
const RANI = {}; for (const k in RANP) { const c = pat(RANP[k]); RANI[k] = [c, flipped(c)]; }
regS('henhouse', RANI.henhouse[0], 0, -1); regS('goatpen', pat([...RANP.penback, '.'.repeat(23), '.'.repeat(23), '.'.repeat(23), '.'.repeat(23), '.'.repeat(23), ...RANP.penfront]), 0, 0);
PIU.r_hen = RANI.hen[0].toDataURL(); PIU.r_goat = RANI.goat[0].toDataURL();
const RFOOD = {
  egg: ['.ee.', 'eeee', 'eeee', 'eeee', '.ee.'], milk: ['.SS.', 'S..S', 'swws', 'swws', 'swws', 'ssss'],
  meal_egg: ['.ee.ee.', 'eyyeyye', 'eyyeyye', '.ee.ee.', 'wwwwwww', '.wwwww.'],
  meal_omelette: ['.......', '.yyyyy.', 'yygyyyy', 'yyyyyyy', 'wwwwwww', '.wwwww.'],
  meal_pie: ['..w.w..', '.ttttt.', 'tlolotl', 'tooooot', 'bbbbbbb'],
  meal_milk: ['..w.w..', '.w.w...', 'SSSSS..', 'SwwwSSS', 'SwwwS.S', '.SSS.S.'],
};
for (const k in RFOOD) PIU['f_' + k] = pat(RFOOD[k]).toDataURL();
Object.assign(FOODS, {
  milk: { h: 10, hp: 1 },
  meal_egg: { h: 28, hp: 1, n: 'Boiled eggs', d: 'Heals 1 heart' },
  meal_omelette: { h: 50, hp: 2, n: 'Herb omelette', d: 'Heals 2 hearts' },
  meal_milk: { h: 20, hp: 2, buff: 'warm', n: 'Warm milk', d: 'Heals 2 hearts. Warm: frost and spit can\'t slow you for 3 minutes' },
  meal_pie: { h: 85, hp: 3, buff: 'fed', n: 'Pumpkin pie', d: 'Heals 3 hearts. Well fed: move faster for 3 minutes' },
});
const RREC = [['meal_egg', { egg: 2 }], ['meal_omelette', { egg: 2, herb: 1, food: 1 }], ['meal_milk', { milk: 1, herb: 1 }], ['meal_pie', { pumpkin: 1, egg: 2, milk: 1, corn: 1 }]];
RECIPES.push(...RREC);
Object.assign(ITEMDEF, { egg: { n: 'Eggs', d: 'Laid by your hens. Cook them at the fire', ic: PIU.f_egg }, milk: { n: 'Milk', d: 'From your goats. Drink it (use) or cook with it', ic: PIU.f_milk } });
for (const [k] of RREC) ITEMDEF[k] = { n: FOODS[k].n, d: 'Use to eat. ' + FOODS[k].d, ic: PIU['f_' + k] };
for (const k of ['egg', 'milk', ...RREC.map(r => r[0])]) { IC[k] = ITEMDEF[k].ic; RNAME[k] = ITEMDEF[k].n.toLowerCase(); }
BUILDS.splice(BUILDS.findIndex(b => b.id === 'plot') + 1, 0,
  { id: 'henhouse', name: 'Henhouse', d: 'Home for 3 hens. They lay eggs every morning', cost: { wood: 8, fiber: 4 }, w: 16, h: 16, spr: 'henhouse' },
  { id: 'goatpen', name: 'Goat pen', d: 'Home for 2 goats. They give milk every morning', cost: { wood: 10, stone: 4, fiber: 2 }, w: 24, h: 16, spr: 'goatpen' });
const RAN = {
  hen: { n: 'hen', pen: 'henhouse', cap: 3, price: 10, feed: 'corn', feedN: 1, feedT: 'corn', make: 'egg', max: 12, spd: 34, raid: 10, food: [['corn', 1], ['seed_corn', 1], ['seed_herb', 1], ['seed_pumpkin', 1], ['food', 1]] },
  goat: { n: 'goat', pen: 'goatpen', cap: 2, price: 18, feed: 'fiber', feedN: 3, feedT: 'hay (3 fiber)', make: 'milk', max: 8, spd: 40, raid: 6, food: [['fiber', 2], ['herb', 1]] },
};
const penKey = b => b.x + ',' + b.y;
const penKind = b => b.kind === 'henhouse' ? 'hen' : b.kind === 'goatpen' ? 'goat' : null;
function penOf(b) { const x = G.x; x.pens = x.pens || {}; return x.pens[penKey(b)] ||= { n: 0, out: 0, feed: 0 }; }
let WILD = []; const PENA = new Map();
function ranchInit() {
  WILD = []; PENA.clear(); const x = G.x;
  if (G.visit || G.coop?.guest) return;
  const save = rs; rs = 777 + (x.wildGen || 0) * 31;
  for (let i = 0; i < 5; i++) wildAdd('hen', 160, 640);
  for (let i = 0; i < 3; i++) wildAdd('goat', 320, 900);
  rs = save;
  for (const k of x.flock || []) if (RAN[k]) WILD.push(animal(k, G.p.x - 10 - rand() * 10, G.p.y + 6, 'follow'));
}
function animal(k, ax, ay, mode) { return { k, x: ax, y: ay, hx: ax, hy: ay, tx: ax, ty: ay, face: 1, mode, t: rand() * 5, moving: 0, peck: 0 }; }
function wildAdd(k, a, b) { let q = null; for (let i = 0; i < 40 && !q; i++) { const c = randomLand(5, a, b); if (c && isleAt(c[0], c[1]) === 0) q = c; } if (q) WILD.push(animal(k, q[0], q[1], 'wild')); }
const followers = () => WILD.filter(a => a.mode === 'follow');
function penAt(x, y, r, kind) { let best = null, bd = r; for (const b of G.builds) { if (b.layer || !penKind(b) || (kind && penKind(b) !== kind)) continue; const d = Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y); if (d < bd) { bd = d; best = b; } } return best; }
function updateRanch(dt) {
  if (G.visit || coopGuest()) return; const p = G.p, x = G.x, night = G.phase !== 'day';
  // animals following you, or wandering
  const fl = followers(); let i = 0;
  for (const a of WILD) {
    a.t += dt; a.peck = Math.max(0, a.peck - dt);
    if (a.mode === 'follow') {
      if (p.layer !== 0 || p.boat) { a.moving = 0; continue; }
      const k = fl.indexOf(a), tx = p.x - p.face * (12 + k * 9), ty = p.y + 6 + (k % 2) * 4;
      const home = penAt(a.x, a.y, 50, a.k);
      if (home && penOf(home).n < RAN[a.k].cap) { penOf(home).n++; a.gone = 1; x.animals = (x.animals || 0) + 1; burst(a.x, a.y - 4, '#ff8fb1', 6, 14); sfx(a.k === 'hen' ? 1200 : 300, .1, 'triangle', .04, a.k === 'hen' ? -400 : 80); toast(`The ${RAN[a.k].n} moved into the ${a.k === 'hen' ? 'henhouse' : 'goat pen'} (${penOf(home).n}/${RAN[a.k].cap})`); continue; }
      moveTo(a, tx, ty, dt, Math.hypot(tx - a.x, ty - a.y) > 50 ? RAN[a.k].spd * 2 : RAN[a.k].spd * 1.3);
      if (Math.hypot(p.x - a.x, p.y - a.y) > 320) { a.x = p.x - 12; a.y = p.y + 6; }
    } else {
      if (Math.abs(a.x - p.x) > 700 || Math.abs(a.y - p.y) > 600) continue;
      if (a.t > 2.5 + (a.k === 'goat' ? 2 : 0)) { a.t = rand(); const r = rand() * 30; a.tx = a.hx + (rand() - .5) * 2 * r; a.ty = a.hy + (rand() - .5) * r; if (rand() < .4) a.peck = 1.2; }
      if (a.peck > 0) a.moving = 0; else moveTo(a, a.tx, a.ty, dt, RAN[a.k].spd * .45);
      if (Math.hypot(p.x - a.x, p.y - a.y) < 70 && rand() < dt * .08) animalSound(a.k);
    }
    i++;
  }
  WILD = WILD.filter(a => !a.gone);
  x.flock = followers().map(a => a.k);
  // the dead go for penned animals at night
  for (const b of G.builds) { const k = penKind(b); if (!k || b.layer) continue; const pn = penOf(b); if (!pn.n) { pn.raid = 0; continue; }
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const z = night ? nearest(G.zs, cx, cy, 20, o => [o.x, o.y], o => o.layer === 0 && o.hp > 0 && !o.under) : null;
    if (z) { pn.raid = (pn.raid || 0) + dt; if (rand() < dt * 3) G.parts.push({ x: cx + (rand() - .5) * 10, y: cy - 6, vx: (rand() - .5) * 20, vy: -20, life: .5, col: k === 'hen' ? '#ffffff' : '#f4f1d8', layer: 0 });
      if (pn.raid > RAN[k].raid) { pn.raid = 0; pn.n--; x.lostAnimals = (x.lostAnimals || 0) + 1; toast(`The dead broke into your ${k === 'hen' ? 'henhouse' : 'goat pen'}! You lost a ${RAN[k].n}`); animalSound(k); } }
    else pn.raid = Math.max(0, (pn.raid || 0) - dt * .5);
  }
}
function moveTo(a, tx, ty, dt, sp) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
  if (d < 2) { a.moving = 0; return; }
  const s = Math.min(d, sp * dt), nx = a.x + dx / d * s, ny = a.y + dy / d * s;
  if (tAt(nx, ny) >= 3) { a.x = nx; a.y = ny; } else { a.tx = a.hx; a.ty = a.hy; }
  if (Math.abs(dx) > .5) a.face = dx > 0 ? 1 : -1; a.moving += dt;
}
function animalSound(k) { if (k === 'hen') { sfx(1100, .05, 'square', .02, -300); setTimeout(() => sfx(900, .07, 'square', .02, -200), 90); } else sfx(330, .28, 'sawtooth', .02, 40); }
// mornings: eggs and milk
function ranchSunrise(msgs) {
  const x = G.x; if (!x.pens) return; const have = new Set(G.builds.map(penKey)); let eggs = 0, milk = 0;
  for (const key in x.pens) if (!have.has(key)) delete x.pens[key];
  for (const b of G.builds) { const k = penKind(b); if (!k) continue; const pn = penOf(b), R = RAN[k]; if (!pn.n) continue;
    let n = pn.n * (pn.feed > 0 ? 2 : 1); if (seasonK() === 'winter' && !(pn.feed > 0)) n = Math.floor(pn.n / 2);
    if (pn.feed > 0) pn.feed--;
    const add = Math.min(R.max - pn.out, n); pn.out += Math.max(0, add); if (k === 'hen') eggs += Math.max(0, add); else milk += Math.max(0, add); }
  if (eggs) msgs.push(`your hens laid ${eggs} egg${eggs > 1 ? 's' : ''}`); if (milk) msgs.push(`${milk} milk from the goats`);
  if (WILD.filter(a => a.mode === 'wild').length < 4) { x.wildGen = (x.wildGen || 0) + 1; wildAdd(rand() < .6 ? 'hen' : 'goat', 200, 800); }
}
// pressing act at a pen or an animal
function ranchContext() {
  const p = G.p; if (p.layer !== 0 || p.boat) return null;
  const a = nearest(WILD, p.x, p.y, 13, o => [o.x, o.y], o => o.mode === 'wild');
  if (a) { const R = RAN[a.k], f = R.food.find(([k, n]) => invCount(k) >= n);
    if (followers().length >= 5) return { t: 'You can only lead 5 animals at once', fn: () => {} };
    return f ? { t: `Feed the ${R.n} (${f[1]} ${RNAME[f[0]] || f[0]}) so it follows you`, fn: () => tame(a, f) } : { t: a.k === 'hen' ? 'A wild hen. Bring corn, seeds or food' : 'A wild goat. Bring 2 fiber or a herb', fn: () => animalSound(a.k) }; }
  const b = penAt(p.x, p.y + 4, 20); if (!b) return null;
  const k = penKind(b), R = RAN[k], pn = penOf(b), item = R.make, nm = k === 'hen' ? 'Henhouse' : 'Goat pen';
  if (pn.out > 0) return { t: `Collect ${pn.out} ${item === 'egg' ? 'egg' + (pn.out > 1 ? 's' : '') : 'milk'}`, fn: () => { const n = pn.out; pn.out = 0; give(item, n); x2(k === 'hen' ? 'eggsGot' : 'milkGot', n); toast(`+${n} ${RNAME[item]}`); sfx(700, .08, 'triangle', .05, 200); burst(b.x + b.w / 2, b.y + 4, '#f4f1d8', 6, 16); } };
  if (pn.n && !(pn.feed > 0) && invCount(R.feed) >= R.feedN) return { t: `Put out ${R.feedT}: double ${item} tomorrow`, fn: () => { invRemove(R.feed, R.feedN); pn.feed = 2; toast(`Fed for 2 mornings. ${pn.n} ${R.n}${pn.n > 1 ? 's' : ''} will make more ${item === 'egg' ? 'eggs' : 'milk'}`); sfx(500, .06, 'triangle', .05); } };
  if (pn.n < R.cap && G.coins >= R.price && !followers().some(f => f.k === k)) return { t: `${nm} ${pn.n}/${R.cap}: buy a ${R.n} (${R.price} coins)`, fn: () => { if (G.coins < R.price) return; G.coins -= R.price; pn.n++; G.x.animals = (G.x.animals || 0) + 1; toast(`A ${R.n} moves in (${pn.n}/${R.cap})`); animalSound(k); hudUpdate(); } };
  return { t: `${nm}: ${pn.n}/${R.cap} ${R.n}s${pn.feed > 0 ? ' · fed' : ''}${pn.n ? ' · ' + (item === 'egg' ? 'eggs' : 'milk') + ' every morning' : ' · lead a wild ' + R.n + ' here'}`, fn: () => { if (pn.n) animalSound(k); } };
}
function x2(k, n) { G.x[k] = (G.x[k] || 0) + n; }
function tame(a, f) {
  if (invCount(f[0]) < f[1]) return; invRemove(f[0], f[1]); a.mode = 'follow'; G.x.tamed = (G.x.tamed || 0) + 1;
  for (let k = 0; k < 4; k++) G.parts.push({ x: a.x + (rand() - .5) * 8, y: a.y - 8, vx: (rand() - .5) * 10, vy: -18, life: .7, col: '#ff8fb1', layer: 0 });
  animalSound(a.k); toast(`The ${RAN[a.k].n} follows you. Lead it to a ${a.k === 'hen' ? 'henhouse' : 'goat pen'} (Build menu)`); tip('animals');
}
// ---- drawing ----
function penAnimals(b) {
  const k = penKind(b), pn = penOf(b), key = penKey(b); let arr = PENA.get(key);
  if (!arr || arr.length !== pn.n) { arr = []; for (let i = 0; i < pn.n; i++) { const a = animal(k, 0, 0, 'pen'); arr.push(a); } PENA.set(key, arr); arr.forEach((a, i) => penSpot(b, a, i, true)); }
  return arr;
}
function penSpot(b, a, i, snap) {
  const k = penKind(b); let tx, ty;
  if (k === 'hen') { tx = b.x + 2 + rand() * 18 - 2; ty = b.y + 17 + rand() * 9; } else { tx = b.x + 4 + rand() * 14; ty = b.y + 10 + rand() * 5; }
  a.tx = tx; a.ty = ty; if (snap) { a.x = tx; a.y = ty; }
}
function drawRanch(L) {
  if (G.p.layer !== 0 || G.visit) return; const night = G.phase !== 'day';
  for (const a of WILD) if (vis(a.x, a.y, 20)) L.push([a.y, () => drawAnimal(a)]);
  for (const b of G.builds) { const k = penKind(b); if (!k || b.layer || !vis(b.x + 12, b.y + 8, 40)) continue;
    if (k === 'hen' && night) continue; // asleep inside
    for (const [i, a] of penAnimals(b).entries()) { a.t += .016; if (a.t > 2 + i) { a.t = rand(); if (rand() < .5) penSpot(b, a, i); else a.peck = 1; }
      a.peck = Math.max(0, a.peck - .016); if (!a.peck) { const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy); if (d > 1) { a.x += dx / d * .35; a.y += dy / d * .35; a.face = dx > 0 ? 1 : -1; a.moving += .016; } else a.moving = 0; }
      L.push([a.y, () => drawAnimal(a)]); }
  }
}
function drawAnimal(a) {
  if (a.k === 'goat' && drawGoatV2(a)) { if (a.mode === 'follow' && Math.floor(time * 2) % 2) px(a.x, a.y - 14, '#ff8fb1'); return; }
  if (a.k === 'hen' && drawChicken(a)) { if (a.mode === 'follow' && Math.floor(time * 2) % 2) px(a.x, a.y - 10, '#ff8fb1'); return; }
  const f = a.face < 0 ? 1 : 0, step = a.moving > 0 && Math.floor(time * 8) % 2;
  const im = a.k === 'hen' ? (a.peck > 0 && Math.floor(time * 5) % 2 ? RANI.peck : step ? RANI.hen2 : RANI.hen) : (a.peck > 0 ? RANI.graze : step ? RANI.goat2 : RANI.goat);
  const c = im[f]; ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(Math.round(a.x) - (a.k === 'hen' ? 3 : 5), Math.round(a.y), a.k === 'hen' ? 7 : 11, 1);
  ctx.drawImage(c, Math.round(a.x - c.width / 2), Math.round(a.y - c.height + 1));
  if (a.mode === 'follow' && Math.floor(time * 2) % 2) px(a.x, a.y - c.height - 2, '#ff8fb1');
}
function ranchDrawBuild(b, L) {
  if (b.kind === 'henhouse') L.push([b.y + 13, () => { at('henhouse', b.x, b.y - 1); const pn = penOf(b); if (pn.out > 0) { const n = Math.min(3, pn.out); for (let i = 0; i < n; i++) ctx.drawImage(RANI.egg[0], b.x + 10 + i * 3, b.y + 13); } }]);
  else if (b.kind === 'goatpen') { L.push([b.y + 4, () => wBottom('penback', b.x + 12, b.y + 12, false, 0) || ctx.drawImage(RANI.penback[0], b.x, b.y)]); L.push([b.y + 16, () => { wBottom('penfront', b.x + 12, b.y + 17, false, 0) || ctx.drawImage(RANI.penfront[0], b.x, b.y + 12); const pn = penOf(b); if (pn.out > 0) ctx.drawImage(RANI.milk[0], b.x + 18, b.y + 7); }]); }
}
function ranchMini(g) { g.fillStyle = '#ffffff'; for (const a of WILD) if (a.mode === 'wild' && G.x.mapAnimals) g.fillRect(a.x / MMS | 0, a.y / MMS | 0, 1, 1); }
XT.ranch = () => ({ wild: WILD.map(a => [a.k, a.mode, a.x | 0, a.y | 0]), pens: JSON.parse(JSON.stringify(G.x.pens || {})), flock: G.x.flock });
XT.tame = i => { const a = WILD.filter(q => q.mode === 'wild')[i]; if (a) { a.mode = 'follow'; } return !!a; };
XT.ranchSunrise = () => { const m = []; ranchSunrise(m); return m; };
XT.ranchCtx = () => ranchContext();
