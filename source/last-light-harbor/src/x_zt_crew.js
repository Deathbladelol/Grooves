// ================= the people of the camp: every one has a role and a task =================
// m.role + m.task say what someone does all day (crSet is the only setter). They walk there and do it: a job is a place,
// how long it takes and what comes of it. What they make goes into your bag or the stash, and is counted per person
// (m.made today, m.madeY yesterday). At night they sleep, except guards, medics and builders.
Object.assign(ROLES, {
  herder: { spr: 'farmer', d: 'Herder: feeds your animals and collects what they make' },
  hunter: { spr: 'scav', d: 'Hunter: brings home meat and hides' },
  cook: { spr: 'trader', d: 'Cook: turns the stores into meals' },
  fisher: { spr: 'scav', d: 'Fisher: fishes from the dock' },
  woodcutter: { spr: 'trader', d: 'Woodcutter: brings in wood' },
  miner: { spr: 'guard', d: 'Miner: brings in stone and metal' },
});
ROLES.farmer.d = 'Farmer: plants, waters and picks your crop beds'; ROLES.scav.d = 'Scavenger: searches the island and brings finds home at sunrise';
const crIc = k => IMGP(`ic_${k}_32`), CRREST = ['rest', 'Take it easy', 'Sits by the fire and gets well again'];
const crNoB = (k, t) => () => G.builds.some(b => !b.layer && k.includes(b.kind)) ? '' : t, crNoHerd = () => herd().length || G.builds.some(b => penKind(b) && penOf(b).n) ? '' : 'You have no tame animals yet';
const crNoBeds = () => G.cells.length ? '' : 'Build a crop bed first', crNoSeed = k => () => crNoBeds() || (crCount('seed_' + k) || G.cells.some(c => c.crop === k) ? '' : `You have no ${k === 'herb' ? 'herb' : k} seeds`);
// role: { n name, d what it is, ic picture, night works at night, spr the sprite, tint [hue, strength], tasks: [id, label, line, why it can't be done now] }
const CRJ = {
  farmer: { n: 'Farmer', d: 'Looks after the crop beds', ic: crIc('food'), tasks: [['mix', 'Keep the beds going', 'Plants again whatever grew there', crNoBeds], ['carrot', 'Grow carrots', 'Food for the camp', crNoBeds], ['corn', 'Grow corn', 'Needs corn seeds', crNoSeed('corn')], ['pumpkin', 'Grow pumpkins', 'Slow, but big. Needs seeds', crNoSeed('pumpkin')], ['herb', 'Grow herbs', 'For tea and healing. Needs seeds', crNoSeed('herb')]] },
  herder: { n: 'Herder', d: 'Looks after your animals', ic: PIU.f_brush, spr: 'farmer', tint: [70, 1], tasks: [['all', 'A bit of everything', 'Feeds, waters and collects', crNoHerd], ['feed', 'Fill the troughs', 'Feed and water from your stores', crNoB(['trough', 'waterer', 'henhouse', 'goatpen'], 'Build a feed trough first')], ['collect', 'Collect', 'Eggs, milk, wool and honey', () => crNoHerd() && crNoB(['hive', 'smoker', 'nest'], 1)() ? 'You have no tame animals yet' : ''], ['breed', 'Raise young ones', 'Feeds a pair every day so they have a baby', crNoHerd]] },
  hunter: { n: 'Hunter', d: 'Brings home meat and hides', ic: crIc('bow'), spr: 'scav', tint: [280, 1], tasks: [['any', 'Hunt anything', 'Whatever is closest. Leaves cows, sheep and ponies for you'], ['small', 'Small game', 'Rabbits, ducks and hens'], ['deer', 'Hunt deer', 'Three meat and two hides each'], ['boar', 'Hunt boar', 'The most meat, and they do not run']] },
  cook: { n: 'Cook', d: 'Makes meals at the fire', ic: crIc('stew'), spr: 'trader', tint: [0, .2], tasks: [['any', 'Cook what we have', 'Whatever the stores allow'], ['camp', 'Breakfast for all', 'The camp eats less from your stores each morning'], ['meat', 'Steaks and stews', 'Needs raw meat'], ['soup', 'Bread, soup and tea', 'Needs corn, pumpkins or herbs'], ['feast', 'Feasts', 'The best meals. Needs a full pantry']] },
  fisher: { n: 'Fisher', d: 'Fishes from the dock', ic: crIc('rod'), spr: 'scav', tint: [40, 1], tasks: [['fish', 'Fish from the dock', 'Steady food'], ['big', 'Wait for a big one', 'Slow. Often three food, now and then nothing'], ['drift', 'Walk the shore', 'Driftwood, fiber, and the odd coin']] },
  woodcutter: { n: 'Woodcutter', d: 'Brings in wood', ic: crIc('axe'), spr: 'trader', tint: [90, 1], tasks: [['replant', 'Fell and replant', 'A new tree stands there two mornings later'], ['fell', 'Clear the land', 'A little faster. The trees stay gone'], ['stumps', 'Dig up stumps', 'Clears the ground, some wood too'], ['grass', 'Cut fiber', 'Tall grass, for rope and bandages']] },
  miner: { n: 'Miner', d: 'Brings in stone and metal', ic: crIc('pick'), spr: 'guard', tint: [0, .2], tasks: [['stone', 'Break boulders', 'Good stone. The boulders stay gone'], ['pebble', 'Pick up stones', 'Small stones, quick and easy'], ['scrap', 'Look for metal', 'Slow, but it is scrap']] },
  scav: { n: 'Scavenger', d: 'Finds things out on the island', ic: crIc('bag'), tasks: [['any', 'Bring anything', 'A surprise every sunrise'], ['metal', 'Look for metal', 'Scrap for tools'], ['seeds', 'Look for seeds', 'For your crop beds'], ['coins', 'Look for coins', 'Old pockets, mostly']] },
  builder: { n: 'Builder', d: 'Looks after the walls, day and night', ic: crIc('hammer'), night: 1, tasks: [['repair', 'Repair walls', 'Uses your wood, stone and scrap'], ['upgrade', 'Make walls stronger', 'Stakes become stone, stone becomes metal. Uses your stores']] },
  guard: { n: 'Guard', d: 'Fights the dead, day and night', ic: crIc('spear'), night: 1, tasks: [['gate', 'Stand at the gate', 'First to meet whatever comes'], ['patrol', 'Walk the fence', 'Round and round the camp'], ['farm', 'Protect the farm', 'Stays with the animals and beds', () => crFarmAt() ? '' : 'You have no farm yet'], ['spot', 'Guard this spot', 'Stands where you stand now', () => G.p.layer || G.p.boat || Math.hypot(G.p.x - FIRE.x, G.p.y - FIRE.y) > 320 ? 'You are too far from camp' : '']] },
  medic: { n: 'Medic', d: 'Heals you and the others, day and night', ic: crIc('heart'), night: 1, tasks: [['heal', 'Look after the hurt', 'Heals anyone hurt in camp'], ['bandage', 'Make bandages', 'Three fiber each. Heals people first'], ['herbs', 'Look for herbs', 'Healing leaves from the island. Heals people first']] },
};
const CRK = Object.keys(CRJ), CRNET = []; for (const k of CRK) { CRJ[k].tasks.push(CRREST); for (const t of CRJ[k].tasks) CRNET.push([k, t[0]]); }
const crOk = (role, t) => !!CRJ[role] && CRJ[role].tasks.some(q => q[0] === t);
// what the ten named people turn out to be good at besides their old trade; others get one from their name
const CRTAL = { mara: 'woodcutter', tobias: 'cook', pip: 'fisher', sefa: 'cook', brandt: 'fisher', iris: 'farmer', olen: 'miner', rook: 'miner', ada: 'builder', wren: 'herder' };
const crFav = m => PPL[m.cid]?.role || (CRJ[m.fav] ? m.fav : m.role);
function crBest(m) { const f = crFav(m); let t = CRTAL[m.cid]; if (!t) { let h = 7; for (const c of String(m.name)) h = (h * 31 + c.charCodeAt(0)) >>> 0; t = CRK[h % CRK.length]; if (t === f) t = CRK[(h + 1) % CRK.length]; } return [f, t]; }
const crGood = m => crBest(m).includes(m.role), crSpd = m => (1 + .15 * ((m.lv || 1) - 1)) * (crGood(m) ? 1.3 : 1);
function crFix(m) { if (!crOk(m.role, m.task)) m.task = CRJ[m.role].tasks[0][0]; if (m.role === 'guard' && m.post && m.task !== 'rest') m.task = 'spot'; else if (m.task === 'spot' && !m.post) m.task = 'gate'; m.made ||= {}; return m; }
function crSet(m, role, task) {
  if (coopGuest() || G.visit) { toast('Only the captain of this camp can do that'); return false; } if (!CRJ[role]) return false;
  if (!m.fav) m.fav = m.role; if (m.task === 'spot') m.post = null; m.role = role; m.task = crOk(role, task) ? task : CRJ[role].tasks[0][0]; CRS.delete(m);
  if (m.task === 'spot') { const p = G.p; if (!p.layer && !p.boat && Math.hypot(p.x - FIRE.x, p.y - FIRE.y) <= 320) m.post = [Math.round(p.x), Math.round(p.y)]; else m.task = 'gate'; } else if (role === 'guard') m.post = null;
  const J = CRJ[role]; toast(`${m.name}, ${J.n.toLowerCase()}: ${J.tasks.find(t => t[0] === m.task)[1].toLowerCase()}`); sfx(620, .08, 'triangle', .05, 120); autosave(); return true;
}
// ---- stores: things go where there already is a pile of them, then into the bag (or the stash for odd things) ----
const crBox = () => Array.isArray(G.x.box) ? G.x.box : [], crCount = k => invCount(k) + crBox().reduce((a, q) => a + (q && q.id === k ? q.n : 0), 0);
function crTake(k, n) { const B = crBox(); for (let i = B.length - 1; i >= 0 && n > 0; i--) { const q = B[i]; if (q && q.id === k) { const a = Math.min(n, q.n); q.n -= a; n -= a; if (!q.n) B[i] = null; } } if (n > 0) invRemove(k, n); }
function crBoxAdd(k, n) { const B = crBox(); for (const q of B) if (n > 0 && q && q.id === k && q.n < STACK(k)) { const a = Math.min(n, STACK(k) - q.n); q.n += a; n -= a; } for (let i = 0; i < (G.x.stash > 1 ? 40 : 20) && n > 0; i++) if (!B[i]) { const a = Math.min(n, STACK(k)); B[i] = { id: k, n: a }; n -= a; } return n; }
const crRoom = k => k === 'coins' || G.inv.some(q => !q || q.id === k && q.n < STACK(k)) || (Array.isArray(G.x.box) && Array.from({ length: G.x.stash > 1 ? 40 : 20 }, (_, i) => G.x.box[i]).some(q => !q || q.id === k && q.n < STACK(k)));
function crPut(k, n) { if (k === 'coins') { G.coins += n; return n; } let left = n; const inBag = RES.includes(k) || G.inv.some(q => q && q.id === k); if (!inBag && Array.isArray(G.x.box)) left = crBoxAdd(k, left); if (left > 0) left = invAdd(k, left); if (left > 0 && inBag && Array.isArray(G.x.box)) left = crBoxAdd(k, left); return n - left; }
const crTally = (m, k, n = 1) => { m.made ||= {}; m.made[k] = (m.made[k] || 0) + n; G.x.crMade = (G.x.crMade || 0) + n; CRSUM[k] = (CRSUM[k] || 0) + n; }, CRSUM = {};
function crGive(m, g) { let i = 0; for (const k in g) { const n = crPut(k, g[k]); if (n) { crTally(m, k, n); if (crSee(m)) dmgNum(m.x, m.y - 26 - 6 * i++, n, '#fff3c4', '+'); } } m.xp = (m.xp || 0) + .12; }
const crSee = o => !G.p.layer && vis(o.x, o.y), crSnd = (o, ...a) => { if (crSee(o)) sfx(...a); };
const CRW = { _fix: ['repair', 'repairs'], _up: ['wall made stronger', 'walls made stronger'], _heal: ['heart healed', 'hearts healed'], _kill: ['fight won', 'fights won'], _feed: ['trough filled', 'troughs filled'], _pair: ['pair brought together', 'pairs brought together'], _save: ['food saved', 'food saved'], _tend: ['bed watered or planted', 'beds watered or planted'], _hunt: ['animal hunted', 'animals hunted'], _stump: ['stump cleared', 'stumps cleared'] };
const crName = (k, n) => { const w = (iname(k) || k).toLowerCase(); return n === 1 && /(egg|feather|herb|seed)s$/.test(w) ? w.slice(0, -1) : n > 1 && /(bandage|steak|cake|hide)$/.test(w) ? w + 's' : w; };
const crWord = (k, n) => `${n} ${CRW[k] ? CRW[k][n > 1 ? 1 : 0] : crName(k, n)}`, crList = (o, max = 4) => Object.entries(o || {}).filter(e => e[1] > 0).sort((a, b) => (a[0][0] === '_') - (b[0][0] === '_') || b[1] - a[1]).slice(0, max).map(([k, n]) => crWord(k, n)).join(', ');
const crMade = m => crList(m.made), crMadeY = m => crList(m.madeY);
// ---- what someone is busy with right now (never saved) ----
const CRS = new WeakMap(), crS = m => { let s = CRS.get(m); if (!s) CRS.set(m, s = { w: .3 + rand(), bad: new Set(), at: 0, why: '', say: '' }); return s; };
const crBusy = (o, m) => G.members.some(q => q !== m && CRS.get(q)?.j?.o === o);
const crSafe = (x, y, r = 75) => !G.zs.some(z => !z.layer && z.hp > 0 && !z.under && Math.abs(z.x - x) < r && Math.abs(z.y - y) < r);
const crWalk = (x, y) => tAt(x, y) >= 3, crDry = (x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 1; i <= n; i++) if (!crWalk(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false; return true; };
const crTent = m => { const t = G.builds.filter(b => b.kind === 'tent'), b = t[G.members.indexOf(m) % Math.max(1, t.length)]; return b ? [b.x + 8, b.y + 16] : [FIRE.x + 8, FIRE.y + 6]; };
function crFarmAt() { const b = G.builds.find(b => !b.layer && ['barn', 'trough', 'henhouse', 'goatpen'].includes(b.kind)); if (b) return [b.x + b.w / 2, b.y + b.h + 8]; const a = herd().find(a => a.mode === 'farm'); if (a) return [a.hx, a.hy]; const c = G.cells[0]; return c ? [c.x + 6, c.y + 20] : null; }
function crNode(m, k, r, ok) { const s = crS(m); let b = null, bd = 1e9; nodeGrid.query(FIRE.x - r, FIRE.y - r, FIRE.x + r, FIRE.y + r, n => { if (n.k !== k || (ok ? !ok(n) : n.hp <= 0) || s.bad.has(n)) return; const d = Math.hypot(n.x - m.x, n.y - m.y) + Math.hypot(n.x - FIRE.x, n.y - FIRE.y) * .6; if (d < bd && Math.hypot(n.x - FIRE.x, n.y - FIRE.y) < r && crWalk(n.x, n.y + 4) && crSafe(n.x, n.y) && !crBusy(n, m) && crDry(FIRE.x, FIRE.y, n.x, n.y + 4)) { bd = d; b = n; } }); return b; }
function crHit(n) { n.shake = .2; coopNode(n); if (crSee(n)) { if (!fxNode(n)) burst(n.x, n.y + (n.k === 'tree' ? 6 : 0), n.k === 'tree' ? '#8a4e2b' : n.k === 'rock' ? '#9095a8' : '#4fa04a', 4, 20); sfx(n.k === 'tree' ? 180 : 240, .05, 'square', .02); } }
const crSpot = (m, lo, hi) => { for (let i = 0; i < 6; i++) { const s = landSpot(FIRE.x, FIRE.y, lo, hi); if (s && crSafe(s[0], s[1], 90) && crDry(FIRE.x, FIRE.y, s[0], s[1])) return s; } return null; };
// walk out from the fire until the sea: a beach with a dry way to it
function crShore() { for (let k = 0; k < 24; k++) { const a = rand() * 6.283, c = Math.cos(a), s = Math.sin(a); let d = 60; while (d < 900 && crWalk(FIRE.x + c * d, FIRE.y + s * d)) d += 4; const x = FIRE.x + c * (d - 8), y = FIRE.y + s * (d - 8); if (d < 860 && Math.hypot(x - DOCK.x0, y - DOCK.y0) > 60 && crSafe(x, y, 90)) return [x, y]; } return null; }
const crFull = 'nowhere to put it, the bag and the stash are full';
// a job: x, y (or at()), r how close, t seconds, n strikes on the way, hit(), ok(), done(), ic picture, go / now: what to say. A string means: can't, and why
const CRW2 = {
  farmer(m, T) {
    if (!G.cells.length) return 'there is no crop bed to work on'; const s = crS(m), c = nearest(G.cells, m.x, m.y, 420, o => [o.x + 6, o.y + 6], o => farmerWants(o) && !s.bad.has(o) && !crBusy(o, m)); if (!c) return 'all the beds are fine for now';
    const plantIt = was => { let k = T === 'mix' ? was || 'carrot' : T; const sd = CROPS[k].seed; if (sd && !invCount(sd)) { if (crCount(sd) && !invAdd(sd, 1)) crTake2box(sd, 1); else k = 'carrot'; } plant(c, k); crTally(m, '_tend'); };
    return { o: c, x: c.x + 6, y: c.y + 10, r: 3, t: c.st === 3 ? 2.6 : 2, ic: c.st > 0 && c.st < 3 ? PIU.f_can : PIU.f_seed_corn, ok: () => farmerWants(c), go: 'off to the crop beds', now: c.st === 3 ? 'picking crops' : c.st ? 'watering the beds' : 'planting', done() {
      if (c.st === 3) { const was = c.crop, real = G.res, got = {}; G.res = got; try { harvest(c, m); } finally { G.res = real; } crGive(m, got); plantIt(was); }
      else if (c.st === 0) plantIt(null); else { c.wet = WET; burst(c.x + 6, c.y + 4, '#7fe0f0', 4, 10); coopCell(c); crTally(m, '_tend'); } } };
  },
  builder(m, T) {
    const s = crS(m), night = G.phase !== 'day', R = night ? 160 : 300, near = o => !crSafe(o.x, o.y, 26); let w = null, up = null, lack = '';
    wallGrid.query(FIRE.x - R, FIRE.y - R, FIRE.x + R, FIRE.y + R, o => { if (o.layer || s.bad.has(o) || crBusy(o, m) || near(o)) return;
      if (o.hp < o.max) { if (crCount(wallMat(o)) < 1) lack = iname(wallMat(o)).toLowerCase(); else if (!w || o.hp / o.max < w.hp / w.max) w = o; }
      if (T === 'upgrade' && !night && (o.kind === 'stake' && crCount('stone') >= 10 && crCount('wood') >= 4 || o.kind === 'stone' && crCount('scrap') >= 9 && crCount('stone') >= 8) && (!up || o.kind === 'stake' && up.kind !== 'stake' || o.kind === up.kind && Math.hypot(o.x - m.x, o.y - m.y) < Math.hypot(up.x - m.x, up.y - m.y))) up = o; });
    const at = o => ({ o, x: o.x + o.w / 2, y: o.y + o.h + 3, r: 4, ic: CRJ.builder.ic, sw: 1 });
    if (up && !(w && w.hp < w.max * .4)) return { ...at(up), t: 13, n: 6, go: 'off to make a wall stronger', now: 'making a wall stronger', ok: () => G.walls.includes(up), hit() { crSnd(m, 200, .05, 'square', .02); if (crSee(m)) burst(up.x + 4, up.y + 6, '#b0adbb', 3); }, done() { crUp(m, up); } };
    if (w) return { ...at(w), t: 2.4, go: 'off to mend a wall', now: 'mending a wall', ok: () => G.walls.includes(w) && w.hp < w.max, done() { if (crCount(wallMat(w)) < 1) return; crTake(wallMat(w), 1); w.hp = Math.min(w.max, w.hp + wallFix(w)); coopWall(w); if (crSee(m)) burst(w.x + 4, w.y + 6, '#e8a865', 4); crTally(m, '_fix'); m.xp += .05; } };
    return lack ? `walls are broken, but there is no ${lack}` : T === 'upgrade' ? night ? 'every wall is whole' : G.walls.some(o => o.kind === 'stake' || o.kind === 'stone') ? 'waiting for more stone and scrap in the stores' : 'no stake or stone walls to work on' : 'every wall is whole';
  },
  medic(m, T) {
    const p = G.p, s = crS(m), hurt = [p, ...G.members].filter(h => h.hp < h.max && (h !== p || p.layer === 0 && !G.x.dead) && !h.aboard && Math.hypot(h.x - FIRE.x, h.y - FIRE.y) < 170).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    if (hurt) return { o: hurt, at: () => hurt === m ? [m.x, m.y] : [hurt.x + 6, hurt.y + 2], r: 10, t: Math.max(.3, 6 - (time - (s.ht || -9))), abs: 1, ic: CRJ.medic.ic, go: `off to help ${hurt === p ? 'you' : hurt.name}`, now: `looking after ${hurt === p ? 'you' : hurt === m ? 'a wound' : hurt.name}`, ok: () => hurt.hp < hurt.max && hurt.hp > 0 && (hurt === p ? !p.layer : G.members.includes(hurt)), done() { s.ht = time; hurt.hp = Math.min(hurt.max, hurt.hp + 1); burst(hurt.x, hurt.y - 10, '#ff8fb1', 6, 15); dmgNum(hurt.x, hurt.y - 16, 1, '#7dff8a', '+'); if (hurt === p) sfx(800, .1, 'triangle', .04, 200); crTally(m, '_heal'); m.xp += .1; } };
    if (G.phase !== 'day') return 'nobody is hurt';
    if (T === 'bandage') return crCount('fiber') < 5 ? 'not enough fiber for bandages' : !crRoom('bandage') ? crFull : { x: FIRE.x - 16, y: FIRE.y + 9, r: 4, t: 26, ic: crIc('bandage'), go: 'off to roll bandages', now: 'rolling bandages', done() { if (crCount('fiber') < 3) return; crTake('fiber', 3); crGive(m, { bandage: 1 }); } };
    if (T === 'herbs') { const q = crRoom('herb') ? crSpot(m, 100, 260) : 0; return q === 0 ? crFull : !q ? 'no safe place to look for herbs' : { x: q[0], y: q[1], r: 4, t: 32, ic: PIU.f_herb, go: 'off to look for herbs', now: 'picking herbs', done() { crGive(m, { herb: 1 }); } }; }
    return 'nobody is hurt';
  },
  herder(m, T) {
    const R = 520, near = o => Math.hypot(o.x - FIRE.x, o.y - FIRE.y) < R, s = crS(m), H = herd().filter(a => a.mode === 'farm' && near(a) && !a.in), B = G.builds.filter(b => !b.layer && near(b) && !s.bad.has(b) && !crBusy(b, m)); let lack = '';
    const spare = k => crCount(k) - (k === 'food' ? G.members.length * 2 + 3 : 0), at = b => ({ o: b, x: b.x + b.w / 2, y: b.y + b.h + 4, r: 4, ok: () => G.builds.includes(b) });
    const feed = low => { for (const b of B) { if (b.kind === 'trough') { const q = bst(b); if ((q.f || 0) > (low ? 8 : FMAX - 6)) continue; const k = ['fiber', 'corn', 'food', 'pumpkin'].find(k => spare(k) >= 2); if (!k) { lack = 'nothing left to put in the trough'; continue; }
        return { ...at(b), t: 5, ic: crIc('fiber'), go: 'off to the feed trough', now: 'filling the feed trough', done() { const n = Math.min(spare(k), Math.ceil((FMAX - (q.f || 0)) / FEED[k]), 5); if (n < 1) return; crTake(k, n); q.f = Math.min(FMAX, (q.f || 0) + n * FEED[k]); crSnd(m, 260, .1, 'square', .02, 60); if (crSee(m)) burst(b.x + 8, b.y + 2, '#ffe89a', 6, 14); crTally(m, '_feed'); m.xp += .1; } }; }
      if (b.kind === 'waterer') { const q = bst(b); if ((q.w || 0) > (low ? 8 : 16)) continue; return { ...at(b), t: 4, ic: PIU.f_can, go: 'off to the water pump', now: 'pumping water', done() { q.w = Math.min(24, (q.w || 0) + 8); crSnd(m, 500, .18, 'sine', .02, -250); if (crSee(m)) burst(b.x + 4, b.y, '#7fe0f0', 8, 16); crTally(m, '_feed'); } }; }
      const pk = penKind(b); if (pk) { const pn = penOf(b), P = RAN[pk]; if (!pn.n || pn.feed > 0 || !P.feed || spare(P.feed) < P.feedN) continue; return { ...at(b), t: 4, ic: crIc('fiber'), go: 'off to feed the animals', now: 'putting out feed', done() { if (pn.feed > 0 || spare(P.feed) < P.feedN) return; crTake(P.feed, P.feedN); pn.feed = 2; crTally(m, '_feed'); m.xp += .1; } }; } } return null; };
    const collect = () => { const a = nearest(H, m.x, m.y, 1200, o => [o.x, o.y], o => o.pr > 0 && RAN[o.k].make && !s.bad.has(o) && !crBusy(o, m)); if (a) return { o: a, at: () => [a.x + (m.x < a.x ? -7 : 7), a.y + 1], r: 6, t: 3, ic: MAKEN[RAN[a.k].make]?.[1] ? PIU['f_' + RAN[a.k].make] : PIU.f_brush, go: `off to see ${a.nm}`, now: `busy with ${a.nm} the ${RAN[a.k].n}`, ok: () => a.mode === 'farm' && a.pr > 0 && !a.gone && !a.in, hold: a, done() { crCollect(m, a); } };
      for (const b of B) { const q = FBK.has(b.kind) ? bst(b) : null, pn = penKind(b) ? penOf(b) : null, w = b.kind === 'nest' && q.e > 0 ? ['egg', q.e, () => { q.e = 0; }] : b.kind === 'hive' && q.o > 0 ? ['honey', q.o, () => { q.o = 0; }] : b.kind === 'smoker' && q.d > 0 ? ['smoked', q.d, () => { q.d = 0; }] : pn && pn.out > 0 ? [RAN[penKind(b)].make, pn.out, () => { pn.out = 0; }] : null;
        if (w && crRoom(w[0])) return { ...at(b), t: 3, ic: PIU['f_' + w[0]], go: 'off to collect', now: `collecting ${iname(w[0]).toLowerCase()}`, done() { if (b.kind === 'nest' ? !q.e : false) return; w[2](); crGive(m, { [w[0]]: w[1] }); if (w[0] === 'egg') x2('eggsGot', w[1]); if (w[0] === 'milk') x2('milkGot', w[1]); } }; } return null; };
    const breed = () => { if (herd().length >= HERDMAX - 2) { lack = 'the farm is full'; return null; } if ((m.made?._pair || 0) >= (m.lv >= 4 ? 2 : 1)) { lack = 'enough matchmaking for one day'; return null; }
      if (s.mate) { const b = s.mate; s.mate = null; if (WILD.includes(b) && b.mode === 'farm') return fed(b, null); }
      for (const a of H) { if (!canBreed(a) || s.bad.has(a)) continue; const b = H.find(o => o !== a && o.k === a.k && canBreed(o) && Math.hypot(o.x - a.x, o.y - a.y) < 85); if (!b) continue; const f = RAN[a.k].food.find(([k, n]) => spare(k) >= n * 2); if (!f) { lack = `nothing the ${RAN[a.k].n}s like to eat`; continue; } return fed(a, b, f); }
      lack ||= 'no pair is ready today'; return null; };
    const fed = (a, b, f0) => ({ o: a, at: () => [a.x + (m.x < a.x ? -8 : 8), a.y + 1], r: 7, t: 2.5, ic: crIc('heart'), go: `off to ${a.nm}`, now: `feeding ${a.nm} the ${RAN[a.k].n}`, hold: a, ok: () => a.mode === 'farm' && !a.gone && !a.in, done() { const f = f0 || RAN[a.k].food.find(([k, n]) => spare(k) >= n); if (!f || spare(f[0]) < f[1]) return; crTake(f[0], f[1]); a.peck = 1.2; a.love = 60; for (let i = 0; i < 5; i++) heartUp(a); beastSound(a.k); if (b) { s.mate = b; s.w = .1; } else { crTally(m, '_pair'); m.xp += .2; } } });
    const j = T === 'feed' ? feed() : T === 'collect' ? collect() : T === 'breed' ? breed() : feed(1) || collect() || feed();
    return j || lack || (T === 'collect' ? 'nothing to collect right now' : T === 'feed' ? B.some(b => b.kind === 'trough' || b.kind === 'waterer' || penKind(b)) ? 'every trough is full' : 'there is no trough to fill' : 'the animals have all they need');
  },
  hunter(m, T) {
    const s = crS(m), cap = 2 + Math.floor((m.lv || 1) / 2) + (crGood(m) ? 1 : 0), want = { small: ['rabbit', 'duck', 'hen'], deer: ['deer'], boar: ['boar'] }[T] || Object.keys(RAN).filter(k => !['pony', 'cow', 'sheep'].includes(k));
    if (s.carry) { const g = s.carry, [x, y] = [WORK.x - 8, WORK.y + 6]; return { x, y, r: 8, t: 2, ic: PIU.f_meat, icw: PIU.f_meat, go: 'carrying the catch home', now: 'hanging up the catch', done() { crHome(m); } }; }
    if ((m.made?._hunt || 0) >= cap) return 'enough hunting for one day'; if (!crRoom('meat')) return crFull;
    const n = {}; for (const a of WILD) if (a.mode === 'wild' && grown(a)) n[a.k] = (n[a.k] || 0) + 1;
    const ag = s.again; s.again = null; const a = ag && WILD.includes(ag) && ag.mode === 'wild' && Math.hypot(ag.x - FIRE.x, ag.y - FIRE.y) < 700 ? ag : nearest(WILD, m.x, m.y, 700, o => [o.x, o.y], o => o.mode === 'wild' && !o.gone && grown(o) && want.includes(o.k) && n[o.k] > 2 && !s.bad.has(o) && !crBusy(o, m) && Math.hypot(o.x - FIRE.x, o.y - FIRE.y) < 640 && crSafe(o.x, o.y, 60) && crDry(m.x, m.y, o.x, o.y));
    if (!a) return T === 'any' || T === 'small' ? 'no game close by today' : `no ${T} close by today`; const nm = RAN[a.k].n;
    return { o: a, at: () => [a.x, a.y], r: 46, t: 1.5, abs: 1, ic: CRJ.hunter.ic, far: 1, go: `tracking a ${nm}`, now: `hunting a ${nm}`, ok: () => !a.gone && a.mode === 'wild', done() {
      const dmg = 1 + Math.floor((m.lv || 1) / 2); crShot(m, a.x, a.y - 4); if (a.hp > dmg) { hurtBeast(a, dmg, a.x - m.x, a.y - m.y, 1, 3); a.fl = Math.min(a.fl || 0, .9); a.mad = 0; s.w = .1; s.again = a; return; }
      a.gone = 1; WILD = WILD.filter(q => q !== a); s.carry = butcher(a); burst(a.x, a.y - 5, '#ffffff', 10, 26); crTally(m, '_hunt'); s.w = .6; } };
  },
  cook(m, T) {
    if (T === 'camp') return { x: FIRE.x + 12, y: FIRE.y + 7, r: 4, t: 20, ic: CRJ.cook.ic, go: 'off to the fire', now: 'getting breakfast ready for everyone', done() {} };
    const meals = Object.keys(m.made || {}).reduce((a, k) => a + (k.startsWith('meal_') ? m.made[k] : 0), 0), cap = 2 + Math.floor((m.lv || 1) / 2) + (crGood(m) ? 1 : 0); if (meals >= cap) return 'done cooking for today';
    const L = { meat: ['meal_stew', 'meal_steak', 'meal_roastf'], soup: ['meal_soup', 'meal_bread', 'meal_tea'], feast: ['meal_feast', 'meal_roastf', 'meal_curry', 'meal_cake'] }[T] || ['meal_stew', 'meal_soup', 'meal_bread', 'meal_steak', 'meal_tea', 'meal_roast'];
    const can = c => Object.entries(c).every(([k, n]) => crCount(k) - (k === 'food' ? G.members.length + 3 : 0) >= n), r = L.map(id => RECIPES.find(q => q[0] === id)).find(q => q && crCount(q[0]) < 5 && crRoom(q[0]) && can(q[1]));
    if (!r) return L.every(id => crCount(id) >= 5) ? 'there are plenty of meals already' : 'the stores are too low to cook'; const nm = FOODS[r[0]].n.toLowerCase();
    return { x: FIRE.x + 12, y: FIRE.y + 7, r: 4, t: 22, n: 5, ic: CRJ.cook.ic, go: 'off to the fire', now: `cooking ${nm}`, hit() { if (crSee(m)) G.parts.push({ x: FIRE.x + rand() * 6 - 3, y: FIRE.y - 8, vx: 0, vy: -10, life: .8, col: '#ffffff', layer: 0 }); }, done() { if (!can(r[1])) return; for (const k in r[1]) crTake(k, r[1][k]); crGive(m, { [r[0]]: 1 }); } };
  },
  fisher(m, T) {
    if (!crRoom('food')) return crFull;
    if (T === 'drift') { const q = crShore(); return q ? { x: q[0], y: q[1], r: 5, t: 17, ic: crIc('bag'), go: 'walking along the shore', now: 'picking through what the sea left', done() { const r = rand(); crGive(m, r < .45 ? { wood: 1 + (rand() * 2 | 0) } : r < .75 ? { fiber: 2 } : r < .87 ? { coins: 2 + (rand() * 3 | 0) } : r < .95 ? { scrap: 1 } : { food: 2 }); } } : 'no safe way to the shore right now'; }
    const i = G.members.filter(q => q.role === 'fisher' && q.task !== 'drift').indexOf(m), side = i % 2, x = side ? DOCK.x1 - 3 : DOCK.x0 + 3, y = DOCK.y1 - 5 - (i >> 1) * 11;
    return { x, y, r: 3, t: T === 'big' ? 40 : 18, n: T === 'big' ? 3 : 2, ic: CRJ.fisher.ic, fish: side ? 1 : -1, go: 'off to the dock', now: T === 'big' ? 'waiting for a big one' : 'fishing from the dock', hit() { if (crSee(m)) burst(m.x + (side ? 15 : -15), m.y - 1, '#cfe8ff', 3, 10); }, done() { crSnd(m, 500, .08, 'triangle', .03); const r = rand(); crGive(m, T === 'big' ? r < .7 ? { food: 3 } : r < .85 ? { food: 2, coins: 4 } : {} : { food: 1 }); } };
  },
  woodcutter(m, T) {
    const ax = { ic: CRJ.woodcutter.ic, sw: 1 }; if (!crRoom(T === 'grass' ? 'fiber' : 'wood')) return crFull;
    if (T === 'grass') { const n = crNode(m, 'fiber', 330); return n ? { o: n, x: n.x, y: n.y + 5, r: 5, t: 20, n: 3, ic: crIc('fiber'), go: 'off to cut grass', now: 'cutting tall grass', ok: () => n.hp > 0, hit() { crHit(n); }, done() { n.hp = 0; crHit(n); crGive(m, { fiber: 2 }); } } : 'no tall grass left close to camp'; }
    if (T === 'stumps') { const n = crNode(m, 'tree', 330, n => n.hp <= 0 && n.hp > -9); return n ? { o: n, x: n.x + (m.x < n.x ? -8 : 8), y: n.y + 11, r: 4, t: 15, n: 4, ic: crIc('shovel'), sw: 1, go: 'off to dig up a stump', now: 'digging up a stump', ok: () => n.hp <= 0 && n.hp > -9, hit() { if (crSee(n)) burst(n.x, n.y + 9, '#8a4e2b', 4, 20); }, done() { n.hp = -9; coopNode(n); if (crSee(n)) burst(n.x, n.y + 9, '#8a4e2b', 12, 26); crGive(m, { wood: 1 }); crTally(m, '_stump'); } } : 'no stumps left close to camp'; }
    const n = crNode(m, 'tree', 340); if (!n) return 'no trees left close to camp';
    return { ...ax, o: n, x: n.x + (m.x < n.x ? -8 : 8), y: n.y + 13, r: 4, t: T === 'fell' ? 17 : 21, n: 6, go: 'off to fell a tree', now: 'chopping a tree', ok: () => n.hp > 0, hit() { crHit(n); }, done() { n.hp = 0; crHit(n); crGive(m, { wood: 2 }); if (T === 'replant') (G.x.crPlant ||= []).push([Math.round(n.x), Math.round(n.y), G.day + 2]); } };
  },
  miner(m, T) {
    if (!crRoom(T === 'scrap' ? 'scrap' : 'stone')) return crFull;
    if (T === 'pebble') { const n = crNode(m, 'pebble', 360); return n ? { o: n, x: n.x, y: n.y + 4, r: 5, t: 11, ic: crIc('stone'), go: 'off to pick up stones', now: 'picking up stones', ok: () => n.hp > 0, done() { n.hp = 0; crHit(n); crGive(m, { stone: 1 }); } } : 'no loose stones left close to camp'; }
    const n = crNode(m, 'rock', 460); if (!n) return 'no boulders left close to camp'; const sc = T === 'scrap';
    return { o: n, x: n.x + (m.x < n.x ? -10 : 10), y: n.y + 3, r: 4, t: sc ? 44 : 30, n: sc ? 12 : 8, ic: CRJ.miner.ic, sw: 1, go: 'off to a boulder', now: sc ? 'looking for metal' : 'breaking a boulder', ok: () => n.hp > 0, hit() { crHit(n); }, done() { if (sc) { crS(m).bad.add(n); crGive(m, { scrap: 1 }); return; } n.hp = 0; crHit(n); crGive(m, rand() < .15 ? { stone: 3, scrap: 1 } : { stone: 3 }); } };
  },
  scav(m) { const q = crSpot(m, 120, 330); return q ? { x: q[0], y: q[1], r: 5, t: 9, ic: CRJ.scav.ic, go: 'searching the island', now: 'going through something in the grass', done() { m.xp += .06; } } : 'the island is not safe right now'; },
};
const crTake2box = (k, n) => { const B = crBox(); for (let i = B.length - 1; i >= 0 && n > 0; i--) if (B[i] && B[i].id === k) { const a = Math.min(n, B[i].n); B[i].n -= a; n -= a; if (!B[i].n) B[i] = null; } };
function crCollect(m, a) { const R = RAN[a.k], n = a.pr; a.pr = 0; let g; if (R.make === 'truffle') g = pickOne([{ seed_pumpkin: 2 }, { seed_corn: 2 }, { coins: 5 + n * 2 }, { scrap: 1 + n }, { herb: 1 + n }]); else if (R.make === 'forage') g = pickOne([{ herb: 1 + n }, { food: 1 + n }, { fiber: 3 + n }, { seed_herb: 2 }]); else g = { [R.make]: n };
  if (a.k === 'sheep') a.shorn = 1; if ((a.k === 'hen' || a.k === 'duck') && rand() < .3) g.feather = 1; if (g.egg) x2('eggsGot', g.egg); if (g.milk) x2('milkGot', g.milk); crGive(m, g); if (crSee(a)) { burst(a.x, a.y - 6, '#fff6c2', 6, 16); beastSound(a.k); } }
function crUp(m, o) { const to = o.kind === 'stake' ? 'stone' : 'metal', c = o.kind === 'stake' ? { stone: 4, wood: 1 } : { scrap: 3, stone: 2 }; for (const k in c) if (crCount(k) < c[k]) return; for (const k in c) crTake(k, c[k]); const i = G.walls.indexOf(o); if (i < 0) return; G.walls.splice(i, 1); wallGrid.remove(o); coopRemoved(o); addWall(o.x, o.y, 8, 8, to, WALLHP[to] + G.wallBonus, 0); if (COOP.role === 'host') evPush('wa', to, o.x, o.y, 0); if (crSee(m)) burst(o.x + 4, o.y + 4, '#ffffff', 8, 20); crSnd(m, 300, .12, 'triangle', .04, 120); crTally(m, '_up'); m.xp += .25; }
function crShot(m, x, y) { const s = crS(m); s.shot = [m.x, m.y - 9, x, y, time]; m.face = x > m.x ? 1 : -1; crSnd(m, 900, .06, 'triangle', .03, -500); }
function crHome(m) { const s = CRS.get(m); if (s && s.carry) { const g = s.carry; s.carry = null; crGive(m, g); } }
// ---- guards ----
function crGuard(m, T, dt) {
  const s = crS(m), night = G.phase !== 'day', f = T === 'farm' ? crFarmAt() : null, C = T === 'spot' && m.post ? m.post : f || (T === 'patrol' ? [FIRE.x, FIRE.y] : [O.x + 64, O.y + 158]), r = T === 'patrol' ? 150 : T === 'gate' ? 140 : 85;
  const z = nearest(G.zs, m.x, m.y, night ? 170 : 90, o => [o.x, o.y], o => !o.layer && o.hp > 0 && !o.under && !(o.shy && !o.alert) && Math.hypot(o.x - C[0], o.y - C[1]) < (night ? r : Math.min(r, 90)));
  if (z) { s.say = 'fighting'; const d = Math.hypot(z.x - m.x, z.y - m.y); return [z.x, z.y, d < 11 && m.cd <= 0 ? () => { m.cd = .8 / Math.sqrt(crSpd(m)); m.xp += .06; hurtZombie(z, 1 + Math.floor((m.lv || 1) / 3) + ((G.x.hut || 1) >= 3 ? 1 : 0) + (lit('iron') ? 1 : 0) + (G.x.drill ? 1 : 0), z.x - m.x, z.y - m.y, 5); if (z.hp <= 0) crTally(m, '_kill'); G.zs = G.zs.filter(q => q.hp > 0); } : null, 1]; }
  if (T === 'patrol') { const P = [[CAMP.x0 + 12, CAMP.y1 - 24], [CAMP.x0 + 12, CAMP.y0 + 34], [CAMP.x1 - 12, CAMP.y0 + 34], [CAMP.x1 - 12, CAMP.y1 - 24]], k = s.pt || 0, q = P[k % 4]; s.say = 'walking the fence'; if (Math.hypot(q[0] - m.x, q[1] - m.y) < 5) { s.pw = (s.pw || 0) + dt; if (s.pw > 2) { s.pw = 0; s.pt = k + 1; } } else { s.pk = (s.pk || 0) + dt; if (s.pk > 14) { s.pk = 0; s.pt = k + 1; } } return [q[0], q[1], null]; }
  const i = G.members.filter(q => q.role === 'guard' && q.task === T).indexOf(m); s.say = T === 'farm' ? 'keeping an eye on the farm' : T === 'spot' ? 'guarding the spot you chose' : 'standing at the gate'; return [C[0] + (T === 'spot' ? 0 : i * 11 * (i % 2 ? 1 : -1)), C[1], null];
}
// ---- one person, one frame: called for everyone who is not following you ----
// people use the gate: which point to walk to first when the camp fence is in the way
const crIn4 = (x, y) => x > O.x - 1 && x < O.x + 130 && y > O.y + 58 && y < O.y + 174;
const crCross = (x0, y0, x1, y1) => { let a = 0, b = 1; for (const [p, d, lo, hi] of [[x0, x1 - x0, O.x - 1, O.x + 130], [y0, y1 - y0, O.y + 58, O.y + 174]]) { if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return false; continue; } const u = (lo - p) / d, v = (hi - p) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } return b > a; };
function crRoute(x, y, tx, ty) {
  const a = crIn4(x, y), b = crIn4(tx, ty), gx = O.x + 64, B = O.y + 187; if (a && b) return null;
  if (a) return Math.abs(x - gx) < 6 && y > O.y + 155 ? [gx, B] : [gx, O.y + 160];
  if (b) { if (Math.abs(x - gx) < 6 && y > O.y + 170 && y < B + 8) return [gx, O.y + 160]; tx = gx; ty = B; }
  if (!crCross(x, y, tx, ty)) return b ? [tx, ty] : null;
  const K = [[O.x - 16, O.y + 42], [O.x + 145, O.y + 42], [O.x + 145, B], [O.x - 16, B]], D = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), t = [tx, ty]; let w = null, wd = 1e9; // round the corners, the short way
  for (let i = 0; i < 4; i++) { const c = K[i]; if (crCross(x, y, ...c)) continue; let d = 1e9, nx = t; if (!crCross(...c, tx, ty)) d = D(c, t); else for (const j of [i + 1 & 3, i + 3 & 3]) { const e = K[j], f = crCross(...e, tx, ty) ? 400 + D(e, t) : D(e, t); if (D(c, e) + f < d) { d = D(c, e) + f; nx = e; } } const m = D([x, y], c); if (m + d < wd) { wd = m + d; w = m < 3 ? nx : c; } }
  return w || [x < O.x + 64 ? O.x - 16 : O.x + 145, y];
}
// how far every dry place is from the fire, on foot, in steps of 8. Made once a day (ice comes and goes); who is cut off follows it home
let CRF = null, CRFK = 0; const CRFR = 125, CRFN = CRFR * 2 + 1;
function crField() {
  if (CRF && CRFK === G.day && CRF.g === G) return CRF; const D = new Uint16Array(CRFN * CRFN), P = (i, j) => [FIRE.x + 6 + (i - CRFR) * 8, FIRE.y + 9 + (j - CRFR) * 8], Q = [CRFR * CRFN + CRFR]; D[Q[0]] = 1;
  for (let h = 0; h < Q.length; h++) { const n = Q[h], i = n % CRFN, j = n / CRFN | 0, [x, y] = P(i, j); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = v * CRFN + u; if (u < 0 || v < 0 || u >= CRFN || v >= CRFN || D[k]) continue; const [X, Y] = P(u, v); if (crDry(x, y, X, Y)) { D[k] = D[n] + 1; Q.push(k); } } }
  CRFK = G.day; return CRF = { D, P, g: G };
}
// the furthest point on that way home that can be walked to in a straight line
function crWayOut(m) {
  const { D, P } = crField(), ci = Math.round((m.x - FIRE.x - 6) / 8) + CRFR, cj = Math.round((m.y - FIRE.y - 9) / 8) + CRFR; let n = 0, best = 1e9;
  for (let r = 0; r < 4 && !n; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const u = ci + i, v = cj + j, k = v * CRFN + u; if (u < 0 || v < 0 || u >= CRFN || v >= CRFN || !D[k] || D[k] >= best) continue; const [x, y] = P(u, v); if (crDry(m.x, m.y, x, y)) { best = D[k]; n = k; } }
  if (!n) return null; let c = P(n % CRFN, n / CRFN | 0);
  if (Math.hypot(c[0] - m.x, c[1] - m.y) < 3) { m.x = c[0]; m.y = c[1]; } // as good as there: from the exact spot the next one is always in reach
  for (let s = 0; s < 60 && D[n] > 1; s++) { const k = [n + 1, n - 1, n + CRFN, n - CRFN].find(q => D[q] === D[n] - 1); if (!k) break; n = k; const q = P(n % CRFN, n / CRFN | 0); if (crDry(m.x, m.y, q[0], q[1])) c = q; }
  return c;
}
// water in the way: every place people work has a dry way to the fire, so go back towards it until the way is clear
function crAround(m, q, dt) {
  const s = crS(m); if (!crWalk(m.x, m.y) && !dockAt(m.x, m.y) && !dockAt(q[0], q[1])) { // wet feet: the nearest dry ground first
    for (let r = 4; r < 60; r += 4) for (let a = 0; a < 6.28; a += .39) { const x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r; if (crWalk(x, y)) { const k = Math.min(r, 24 * dt) / r; m.x += (x - m.x) * k; m.y += (y - m.y) * k; s.vt = 0; return [x, y, null, q[3]]; } } }
  if ((s.vt = (s.vt || 0) - dt) <= 0) { s.vt = .3; const fire = crDry(m.x, m.y, FIRE.x + 6, FIRE.y + 9);
    s.via = Math.hypot(q[0] - m.x, q[1] - m.y) < 30 || dockAt(m.x, m.y) || dockAt(q[0], q[1]) || crDry(m.x, m.y, q[0], q[1]) ? 0 : fire ? 1 : (s.cr = crWayOut(m)) ? 2 : 0; }
  if (s.via) { s.mt = 0; const t = s.via === 1 ? [FIRE.x + 6, FIRE.y + 9] : s.cr; return [t[0], t[1], q[2], q[3]]; } return q;
}
function crPlan(m, dt) { // long ways are jogged, and the dock counts as ground
  let q = crPlan1(m, dt); if (!q) return q; if (!q[3] || Math.hypot(q[0] - FIRE.x, q[1] - FIRE.y) < 12) q = crAround(m, q, dt); if (!q[3]) { const w = crRoute(m.x, m.y, q[0], q[1]); if (w) { q = [w[0], w[1], q[2]]; crS(m).mt = 0; } } const dx = q[0] - m.x, dy = q[1] - m.y, d = Math.hypot(dx, dy), dk = dockAt(m.x, m.y) || dockAt(q[0], q[1]); if (d > 2 && (d > 45 || dk)) { const k = Math.min(d, 20 * dt * (dockAt(m.x, m.y) && !crWalk(m.x, m.y) ? 1.6 : 1)) / d, x = m.x + dx * k, y = m.y + dy * k, go = (x, y) => (crWalk(x, y) || dockAt(x, y)) && (m.x = x, m.y = y, true); go(x, y) || go(x, m.y) || go(m.x, y); }
  return q;
}
function crPlan1(m, dt) {
  if (G.visit || coopGuest() || !CRJ[m.role]) return null; crFix(m); const s = crS(m), T = m.task, J = CRJ[m.role], night = G.phase !== 'day', out = !(m.x > CAMP.x0 - 6 && m.x < CAMP.x1 + 6 && m.y > CAMP.y0 - 6 && m.y < CAMP.y1 + 10); s.ic = null;
  const dF = Math.hypot(m.x - FIRE.x, m.y - FIRE.y), go = q => [q[0], q[1], null];
  if (!night && m.hp <= 1 && out && m.role !== 'guard') { m.inv = Math.max(m.inv || 0, .25); s.j = null; s.say = 'hurt, on the way home'; return [FIRE.x + 6, FIRE.y + 9, null, 1]; }
  if (T === 'rest' || !night && m.hp <= 1 && m.role !== 'medic' && m.role !== 'guard') { s.j = null; if (night) { s.say = 'asleep'; return go(crTent(m)); } s.say = T === 'rest' ? 'resting by the fire' : 'getting well by the fire'; if (m.hp < m.max && dF < 40) { s.hl = (s.hl || 0) + dt; if (s.hl > 18) { s.hl = 0; m.hp++; } } const a = G.members.indexOf(m) * 1.3; return [FIRE.x + Math.cos(a) * 17, FIRE.y + 3 + Math.sin(a) * 10, null]; }
  if (m.role === 'guard') return crGuard(m, T, dt);
  if (night && !J.night) { s.j = null; crHome(m); const t = crTent(m); s.say = Math.hypot(t[0] - m.x, t[1] - m.y) < 8 ? 'asleep' : 'going to bed'; return go(t); }
  if (!night && out) { // the dead come close: run. A hunter shoots first
    const z = nearest(G.zs, m.x, m.y, 55, o => [o.x, o.y], o => !o.layer && o.hp > 0 && !o.under && !(o.shy && !o.alert));
    if (z && m.role === 'hunter' && m.hp > 1) { s.say = 'shooting at the dead'; s.ic = J.ic; return [m.x + (m.x - z.x) * .5, m.y + (m.y - z.y) * .5, m.cd <= 0 ? () => { m.cd = 1.5 / crSpd(m); crShot(m, z.x, z.y - 6); hurtZombie(z, 1 + Math.floor((m.lv || 1) / 2), z.x - m.x, z.y - m.y, 8); if (z.hp <= 0) crTally(m, '_kill'); G.zs = G.zs.filter(q => q.hp > 0); } : null, 1]; }
    if (z) { s.fl = 4; if (s.j) s.bad.add(s.j.o); s.j = null; } if (s.fl > 0) { s.fl -= dt; s.say = 'running home from the dead'; return [FIRE.x, FIRE.y + 8, null, 1]; } }
  if (!night && (G.dayLen - G.t - 3) * 40 < dF - 50) { s.j = null; s.say = 'heading home before dark'; if (s.carry) s.ic = PIU.f_meat; return [FIRE.x + 6, FIRE.y + 9, null]; }
  let j = s.j; if (j && (s.k !== m.role + T || j.ok && !j.ok())) { j = s.j = null; s.w = .2; }
  if (!j) { if ((s.w -= dt) <= 0) { if (s.badD !== G.day) { s.badD = G.day; s.bad.clear(); } const q = CRW2[m.role](m, T); if (q && typeof q === 'object') { j = s.j = q; s.k = m.role + T; s.e = 0; s.h = 0; s.why = ''; s.md = 1e9; s.mt = 0; j.t = Math.max(.2, j.abs ? j.t : j.t / crSpd(m)); } else { s.why = q || ''; s.w = 2.5 + rand() * 2; } } }
  if (!j) { s.say = s.why || 'looking around'; if (night) return m.role === 'medic' ? [FIRE.x - 10, FIRE.y + 10, null] : go(crTent(m)); s.iw = (s.iw || 0) - dt; if (s.iw <= 0) { s.iw = 3 + rand() * 4; m.tx = O.x + 10 + rand() * 110; m.ty = O.y + 110 + rand() * 50; } return [m.tx, m.ty, null]; }
  const [x, y] = j.at ? j.at() : [j.x, j.y], d = Math.hypot(x - m.x, y - m.y);
  if (d > j.r) { s.say = j.go; if (j.icw) s.ic = j.icw; // walking; give up on what can't be reached
    if (d < s.md - 2) { s.md = d; s.mt = 0; } else if ((s.mt += dt) > (j.far ? 14 : 5)) { if (j.o) s.bad.add(j.o); if (s.carry && s.mt) crHome(m); s.j = null; s.w = .5; s.why = 'could not get there'; } return [x, y, null]; }
  s.say = j.now; s.ic = j.ic; s.sw = j.sw; s.fish = j.fish; s.e += dt; s.md = 1e9; s.mt = 0; if (j.hold) { j.hold.busy = 1; j.hold.moving = 0; j.hold.tx = j.hold.x; j.hold.ty = j.hold.y; }
  const tx = j.o && j.o.x != null ? j.o.x + (j.o.w || 0) / 2 : j.fish ? m.x + j.fish : x; if (Math.abs(tx - m.x) > 1) m.face = tx > m.x ? 1 : -1;
  if (j.n && s.h < j.n && s.e >= j.t * (s.h + 1) / (j.n + 1)) { s.h++; j.hit && j.hit(); }
  if (s.e >= j.t) return [m.x, m.y, () => { s.j = null; s.w = .4 + rand() * .8; j.done(); }];
  return [m.x, m.y, null];
}
function crDoing(m) {
  if (!CRJ[m.role]) return ''; if (coopGuest() || G.visit) return m.task === 'rest' ? 'taking it easy' : crTaskN(m).toLowerCase();
  if (m.follow) return 'walking with you'; if (m.post && m.task !== 'spot' && G.phase !== 'day') return 'guarding the spot you chose'; return CRS.get(m)?.say || crTaskN(m).toLowerCase();
}
const crTaskN = m => (CRJ[m.role]?.tasks.find(t => t[0] === m.task) || CRJ[m.role]?.tasks[0] || ['', ''])[1];
// ---- mornings ----
// scavengers empty their pockets; true means: let the old morning find happen
function crScavDawn(m, msgs) {
  crFix(m); if (m.task === 'rest') return false; const g = { ...pickOne({ metal: [{ scrap: 1 }, { scrap: 2 }, { scrap: 1, stone: 1 }], seeds: [{ seed_corn: 2 }, { seed_pumpkin: 1 }, { seed_herb: 2 }, { fiber: 2 }], coins: [{ coins: 6 }, { coins: 4 }, { coins: 9 }] }[m.task] || [{ wood: 3 }, { stone: 3 }, { fiber: 3 }, { scrap: 1 }, { food: 2 }, { coins: 6 }]) };
  if (rand() < .12 * ((m.lv || 1) - 1) + (crGood(m) ? .25 : 0)) for (const k in g) g[k] += Math.ceil(g[k] / 2); const got = {}; for (const k in g) { const n = crPut(k, g[k]); if (n) { got[k] = n; crTally(m, k, n); } } const t = crList(got); if (t) msgs.push(`${m.name} found ${t}`); return false;
}
// a cook on breakfast makes the food go further
function crBreakfast(msgs) {
  if (G.visit || coopGuest()) return; const n = G.members.length, c = G.members.filter(m => m.role === 'cook' && m.task === 'camp' && !m.follow).sort((a, b) => crSpd(b) - crSpd(a))[0]; if (!c || n < 2 || crCount('food') < 1) return;
  const s = Math.min(n - 1, Math.max(1, Math.round(n * (.25 + .15 * crSpd(c))))), k = s - invAdd('food', s); if (k > 0) { crTally(c, '_save', k); msgs.push(`${c.name}'s breakfast saved ${k} food`); }
}
function crDawn(msgs) {
  if (G.visit || coopGuest()) return; const L = [], all = {}; for (const m of G.members) { crFix(m); const t = crList(m.made, 2), shown = m.role === 'scav' || m.made._save && !Object.keys(m.made).some(k => k !== '_save'); m.madeY = m.made; m.made = {}; const s = CRS.get(m); if (s) { s.j = null; s.w = rand() * 2; } if (t && !shown) { L.push(`${m.name}: ${t}`); for (const k in m.madeY) if (k !== '_tend') all[k] = (all[k] || 0) + m.madeY[k]; } }
  if (L.length > 3) msgs.push(`Your people brought in ${crList(all, 5) || 'nothing much'}`); else if (L.length) msgs.push(...L);
  // new trees where the woodcutter felled one, unless you built there
  const P = G.x.crPlant || []; G.x.crPlant = P.filter(([x, y, d]) => { if (d > G.day) return true; let n = null, no = 0; nodeGrid.query(x - 2, y - 2, x + 2, y + 2, q => { if (q.k === 'tree' && Math.abs(q.x - x) < 1.5 && Math.abs(q.y - y) < 1.5) n = q; }); if (!n || n.hp > 0) return false;
    buildGrid.query(x - 10, y - 4, x + 10, y + 18, b => { if (!b.layer && b.x < x + 9 && b.x + b.w > x - 9 && b.y < y + 17 && b.y + b.h > y - 2) no = 1; }); wallGrid.query(x - 10, y - 4, x + 10, y + 18, b => { if (!b.layer && b.x < x + 9 && b.x + b.w > x - 9 && b.y < y + 17 && b.y + b.h > y - 2) no = 1; }); if (no) return false; if (Math.hypot(G.p.x - x, G.p.y - y - 10) < 14) return true; n.hp = n.max; n.fd = 0; coopNode(n); return false; });
}
// ---- saving, co-op ----
keepX.push('crPlant', 'crMade');
const crCnt = o => { const r = {}; if (o && typeof o === 'object') for (const k of Object.keys(o).slice(0, 24)) if (/^\w{1,20}$/.test(k) && +o[k] > 0 && (CRW[k] || ITEMDEF[k] || RNAME[k])) r[k] = Math.min(9999, +o[k] | 0); return r; };
const crSave = m => ({ task: m.task, fav: m.fav, made: crCnt(m.made), madeY: crCnt(m.madeY) });
const crLoad = (ex, role) => ({ task: role === 'guard' && ex?.post && ex.task !== 'rest' ? 'spot' : crOk(role, ex?.task) ? ex.task : CRJ[role].tasks[0][0], fav: CRJ[ex?.fav] ? ex.fav : undefined, made: crCnt(ex?.made), madeY: crCnt(ex?.madeY) });
const crNet = m => { crFix(m); const i = CRNET.findIndex(q => q[0] === m.role && q[1] === m.task); return Math.max(0, i) * 2 + (CRS.get(m)?.ic && !m.follow ? 1 : 0); };
function crIn(o, v) { v = Math.max(0, Math.min(CRNET.length * 2 - 1, +v | 0)); const q = CRNET[v >> 1]; if (!q || q[0] !== o.role) return; o.task = q[1]; const s = crS(o); s.ic = v & 1 ? CRJ[o.role].ic : null; s.sw = ['woodcutter', 'miner', 'builder'].includes(o.role); s.fish = v & 1 && o.role === 'fisher' && dockAt(o.x, o.y) ? (o.x > (DOCK.x0 + DOCK.x1) / 2 ? 1 : -1) : 0; }
// ---- looks ----
const CRIMG = {}, crImg = u => { let i = CRIMG[u]; if (!i) { i = CRIMG[u] = new Image(); i.src = u; } return i.complete && i.naturalWidth ? i : null; };
function crSpr(m) { const J = CRJ[m.role]; if (!J || !J.tint) return ROLES[m.role].spr; tintCast('cr_' + m.role, J.spr, ...J.tint); return CAST['cr_' + m.role] && V2['cr_' + m.role + '_idle'] ? 'cr_' + m.role : J.spr; }
function crDraw(m) {
  if (!castDraw(m, crSpr(m), m.x, m.y)) return false; const s = CRS.get(m); if (!s) return true;
  if (s.shot && time - s.shot[4] < .22) { const [x0, y0, x1, y1, t] = s.shot, k = (time - t) / .22, X = x0 + (x1 - x0) * k, Y = y0 + (y1 - y0) * k, d = Math.hypot(x1 - x0, y1 - y0) || 1; for (let i = 0; i < 6; i++) px(X - (x1 - x0) / d * i, Y - (y1 - y0) / d * i, i ? '#8a4e2b' : '#ffffff'); }
  if (!s.ic || m.follow) return true;
  if (s.fish && m.moving <= 0) { const f = s.fish, bx = m.x + f * 15, by = m.y - 1 + Math.sin(time * 2.4) * .8; for (let i = 0; i <= 10; i++) px(m.x + f * (4 + 9 * i / 10), m.y - 9 - 7 * Math.sin(i / 10 * 1.57), '#6b4327'); for (let i = 0; i < 9; i++) px(m.x + f * 13 + f * i / 4, m.y - 16 + i * (by - m.y + 16) / 9, 'rgba(255,255,255,.7)'); px(bx, by, '#e5484d'); px(bx, by - 1, '#ffffff'); }
  const im = crImg(s.ic); if (!im) return true; const y = Math.round(m.y) - 34 + (s.sw ? 0 : Math.round(Math.sin(time * 3 + m.x) * 1)), x = Math.round(m.x);
  ctx.fillStyle = '#4a2f1c'; ctx.fillRect(x - 6, y - 2, 12, 14); ctx.fillRect(x - 7, y - 1, 14, 12); ctx.fillRect(x - 2, y + 12, 4, 1); ctx.fillStyle = '#f7ebcb'; ctx.fillRect(x - 6, y - 1, 12, 12); ctx.fillRect(x - 1, y + 11, 2, 1);
  const k = Math.min(10 / im.naturalWidth, 10 / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; ctx.save(); ctx.translate(x, y + 5); if (s.sw) ctx.rotate(Math.sin(time * 7) * .35); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore(); return true;
}
const CRPIC = {};
function crPic(m) { const k = crSpr(m); if (CRPIC[k]) return CRPIC[k]; const s = V2READY && V2[k + '_idle']; if (!s || !s.img) return url(S[ROLES[m.role].spr]);
  const c = mk(s.fw, s.fh, g => g.drawImage(s.img, 0, 0, s.fw, s.fh, 0, 0, s.fw, s.fh)), d = c.getContext('2d').getImageData(0, 0, s.fw, s.fh).data; let x0 = 999, y0 = 999, x1 = 0, y1 = 0; for (let y = 0; y < s.fh; y++) for (let x = 0; x < s.fw; x++) if (d[(y * s.fw + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const n = Math.max(x1 - x0, y1 - y0) + 3; return CRPIC[k] = mk(n, n, g => g.drawImage(c, Math.round((n - x1 - x0 - 1) / 2), Math.round((n - y1 - y0 - 1) / 2))).toDataURL(); }
// ---- talking ----
const crTalk = (m, opts) => { if (typeof ppOpen === 'function' && !coopGuest() && !G.visit) opts.push(['Change your job', () => ppOpen(m)]); };
TIPS.member = ['A new member', 'Talk to people to choose their role and task, or open Community in the menu. Each eats 1 food every morning.'];
ACH.push(['crew5', 'Many hands', 'Have 5 people in camp, all in different roles', () => G.members.length >= 5 && new Set(G.members.map(m => m.role)).size >= 5], ['crmade', 'The camp provides', 'Your people bring in or do 300 things', () => (G.x.crMade || 0) >= 300]);
XT.crew = { ...XT.crew, fire: () => FIRE, zombie: (x, y) => addZombie('walker', x, y, false, 0, false), run: sec => { for (let i = 0; i < sec * 20 && !paused; i++) { time += .05; update(.05); } }, set: (i, r, t) => crSet(G.members[i], r, t), add: (name, role, o) => { G.members.push({ name, role, x: FIRE.x + 10, y: FIRE.y + 14, hp: 4, max: 4, cd: 0, face: 1, infected: false, tx: FIRE.x, ty: FIRE.y, wt: 0, lv: 1, xp: 0, ...o }); return G.members.length - 1; },
  doing: i => crDoing(G.members[i]), made: () => ({ ...CRSUM }), day: () => { G.day++; sunrise(); }, st: i => { const s = crS(G.members[i]); return { say: s.say, ic: !!s.ic, why: s.why, job: s.j && [Math.round(s.j.at ? s.j.at()[0] : s.j.x), Math.round(s.j.at ? s.j.at()[1] : s.j.y), s.j.t] }; }, best: i => crBest(G.members[i]), today: i => crMade(G.members[i]), yest: i => crMadeY(G.members[i]), pic: i => crPic(G.members[i]), J: CRJ, count: crCount, put: crPut, net: i => crNet(G.members[i]), plants: () => (G.x.crPlant || []).length };
