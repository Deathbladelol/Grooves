// ================= daylight is not safe either: wrecks, distress flares, Choir scouts and daylight raids near camp =================
// Every day has one or two of these on Harbor Isle, from the first day on. They are planned at sunrise and kept in the save.
var DAYZ = {}, TELLQ = [], TINT = {}, STAND = [], DAYG = null, DAYNEXT = 0;
// enemies and people kept outside the save belong to one game: after a load or a new game they start clean
function dayFresh() { if (DAYG === G) return; DAYG = G; DAYZ = {}; QZ = null; STAND = []; DAYNEXT = 0; }
const daySt = () => (G.x.dev = G.x.dev || { d: 0, plan: [], ev: [] });
const dayN = () => G.x.dev && (G.x.dev.d === G.day || G.phase === 'dawn') ? G.x.dev.ev : [];
const alive = zs => zs.filter(z => z.hp > 0 && G.zs.includes(z));
const nearHumans = (x, y, r) => { const p = G.p; if (!p.layer && Math.hypot(p.x - x, p.y - y) < r) return true; return !!(REM && COOP.role === 'host' && !REM.layer && Math.hypot(REM.x - x, REM.y - y) < r); };
// a page of story that waits for a quiet moment instead of stopping a fight
const calm = () => running && !paused && $('talk').hidden && !G.build && !(G.p.atk > 0) && !G.x.dead && !G.x.grab && !G.x.trial && !G.p.boat && !(G.x.boss && G.x.boss.hp > 0) && !G.zs.some(z => z.layer === G.p.layer && z.hp > 0 && Math.hypot(z.x - G.p.x, z.y - G.p.y) < 80);
function tellSoon(...a) { TELLQ.push({ g: G, a, t: time + 1.2 }); }
function tellTick() { while (TELLQ.length && TELLQ[0].g !== G) TELLQ.shift(); const q = TELLQ[0]; if (q && time > q.t && calm()) { TELLQ.shift(); pages(...q.a); } }
// someone you just saved stays where they are until the fighting stops, then they talk
function standBy(o, spr, fn) { STAND.push({ o, spr, fn, t: time + .7, g: G }); }
function standTick() { const s = STAND[0]; if (s && time > s.t && calm()) { STAND.shift(); s.fn(); } }
// a cast character in other clothes: the sheets are recoloured once, skin and hair stay as they are
function tintCast(name, src, deg, sat = 1) {
  if (TINT[name] || !V2READY) return; TINT[name] = 1; CAST[name] = 1;
  for (const s of ['_idle', '_walk']) { const S0 = V2[src + s]; if (!S0) continue; let img = S0.img;
    try { img = mk(S0.img.width, S0.img.height, g => { g.drawImage(S0.img, 0, 0); const im = g.getImageData(0, 0, S0.img.width, S0.img.height), d = im.data, C = new Map();
      for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const key = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; let c = C.get(key);
        if (c === undefined) { const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, D = mx - mn; let h = D ? (mx === r ? (gg - b) / D + (gg < b ? 6 : 0) : mx === gg ? (b - r) / D + 2 : (r - gg) / D + 4) * 60 : 0, q = D ? D / (1 - Math.abs(2 * l - 1) || 1) : 0;
          if (q < .12 || h > 8 && h < 46 && l > .3) c = null; else { h = (h + deg + 360) % 360; q = Math.min(1, q * sat); const k = n => { const t = (n + h / 30) % 12; return Math.round(255 * (l - q * Math.min(l, 1 - l) * Math.max(-1, Math.min(t - 3, 9 - t, 1)))); }; c = [k(0), k(8), k(4)]; } C.set(key, c); }
        if (c) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; } }
      g.putImageData(im, 0, 0); }); } catch (e) {}
    V2[name + s] = { ...S0, img }; }
}
const OUTFIT = { vesna: ['trader', 150, 1.1], cass: ['scav', 200, 1], jun: ['scav', 90, 1.1], maren: ['medic', 0, .15], town0: ['farmer', 60, 1], town1: ['builder', 120, 1], town2: ['scav', 300, 1], town3: ['medic', 200, 1], town4: ['farmer', 190, .8], town5: ['builder', 230, .9] };
function drawPerson(o, spr, x, y) { const kid = KID[spr]; if (kid && !o._kid) { ctx.save(); ctx.translate(x, y); ctx.scale(kid, kid); ctx.translate(-x, -y); o._kid = 1; drawPerson(o, spr, x, y); o._kid = 0; ctx.restore(); return; } if (OUTFIT[spr]) { tintCast(spr, ...OUTFIT[spr]); if (castDraw(o, spr, x, y)) return; spr = OUTFIT[spr][0]; } if (castDraw(o, spr, x, y)) return; if (S[spr]) feet8(spr, x, y, heading(o)); }
function lifeBar(o, h = 23) { if (o.hp >= o.max) return; const x = Math.round(o.x), y = Math.round(o.y), k = Math.max(0, o.hp / o.max); ctx.fillStyle = '#2b2a33'; ctx.fillRect(x - 7, y - h, 14, 3); ctx.fillStyle = k > .4 ? '#9cc47f' : '#e5484d'; ctx.fillRect(x - 6, y - h + 1, Math.max(1, Math.round(12 * k)), 1); }
// ---- where things happen: all on the home island, close enough to walk to ----
function shoreSpot(lo, hi) {
  for (let k = 0; k < 90; k++) { const a = rand() * 6.283, c = Math.cos(a), s = Math.sin(a); let L = null;
    for (let d = 120; d < 1500; d += 4) { const x = FIRE.x + c * d, y = FIRE.y + s * d, t = tAt(x, y); if (t >= 4) L = [Math.round(x), Math.round(y), d]; else if (t <= 1 && L) break; }
    if (L && L[2] > lo && L[2] < hi && Math.hypot(L[0] - DOCK.x0, L[1] - DOCK.y0) > 130 && [[-14, 0], [14, 0], [0, -10]].every(([x, y]) => tAt(L[0] + x, L[1] + y) >= 3) && !solidNode(L[0], L[1])) return L; }
  return null;
}
// open ground: people you are looking for must not stand behind a wall of trees
function treesOver(x, y) { let n = 0; nodeGrid.query(x - 24, y - 12, x + 24, y + 46, o => { if (o.k === 'tree' && o.hp > 0 && Math.abs(o.x - x) < 24 && o.y > y - 12 && o.y < y + 46) n++; }); return n; }
function landSpot(cx, cy, lo, hi, isle = 0) {
  for (let k = 0; k < 400; k++) { const a = rand() * 6.283, d = lo + rand() * (hi - lo), x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d * .9);
    if (tAt(x, y) >= 4 && isleAt(x, y) === isle && treesOver(x, y) <= (k < 240 ? 0 : k < 320 ? 2 : 99) && [[-10, 0], [10, 0], [0, -9], [0, 9]].every(([u, v]) => tAt(x + u, y + v) >= 4) && !blockedSurface(x, y, { x, y }) && !(x > O.x - 24 && x < O.x + 150 && y > O.y + 50 && y < O.y + 200) && Math.hypot(x - DOCK.x0 + 60, y - DOCK.y0) > 150 && lavaAt(x, y, 14) < 0) return [x, y]; }
  return null;
}
function guardRing(x, y, n, r, types, home) { const zs = []; for (let i = 0; i < n * 5 && zs.length < n; i++) { const a = zs.length / n * 6.283 + rand() * .6, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r * .8; if (tAt(X, Y) < 1 || wallAt(X, Y, false, 0)) continue; const z = addZombie(types[zs.length % types.length], X, Y, false, 0, false); if (home) z.home = { x: X, y: Y }; z.max = z.max || z.hp; zs.push(z); } return zs; }
// ---- the plan for a day ----
function dayPlan() {
  const D = daySt(); if (D.d === G.day) return D; // somebody you are in the middle of saving is still there in the morning
  D.ev = (D.ev || []).filter(e => e.k === 'flare' && (e.live && !e.st || e.st === 1 && !e.paid)); for (const k in DAYZ) if (!D.ev.some(e => e.id === +k)) { const zs = DAYZ[k]; G.zs = G.zs.filter(z => !zs.includes(z)); delete DAYZ[k]; }
  D.d = G.day; const L = G.dayLen, first = G.day === 1 && !(G.x.nightsOk > 0);
  if (first) D.plan = [['wreck', L * .42]]; else if (G.day === 2) D.plan = [['flare', L * .22], ['scout', L * .6]]; else if (G.day === 3) D.plan = [['raid', L * .25], ['wreck', L * .5]];
  else { const pool = ['wreck', 'flare', 'scout', 'raid', 'flare', 'wreck'].sort(() => rand() - .5), pick = []; for (const k of pool) if (!pick.includes(k) && pick.length < (G.day >= 8 ? 3 : 2)) pick.push(k); D.plan = pick.map((k, i) => [k, L * (.14 + i * .26 + rand() * .1)]); }
  if (G.t > 5) D.plan = D.plan.filter(q => q[1] > G.t); // a save from the middle of a day: what is past is past
  return D;
}
const planSoon = (k, s) => { const D = daySt(); D.plan.push([k, G.t + s]); D.plan.sort((a, b) => a[1] - b[1]); };
const farHome = () => Math.hypot(G.p.x - FIRE.x, G.p.y - FIRE.y) > 1300 && !harborHas('bell');
const dayBusy = () => G.x.trial || G.x.ship || G.x.fin || G.x.final && !G.x.won || G.home;
function dayStart(k) {
  const D = daySt(), id = G.day * 10 + D.ev.length, far = farHome(); let e = null;
  if (k === 'wreck') { const q = shoreSpot(160, G.day === 1 ? 760 : 900); if (q) e = { id, k, x: q[0], y: q[1], st: 0 }; }
  if (k === 'flare') { const q = landSpot(FIRE.x, FIRE.y, 260, 560); if (q) { const role = Object.keys(ROLES)[rand() * 5 | 0], used = new Set([...G.members, ...G.npcs].map(m => m.name)), nm = pickOne(NAMES.filter(n => !used.has(n) && !Object.values(PPL).some(P => P.n === n))) || 'Stranger'; e = { id, k, x: q[0], y: q[1], st: 0, t: 85, who: { nm, role } }; } }
  if (k === 'scout') { const q = landSpot(FIRE.x, FIRE.y, 150, 200) || landSpot(FIRE.x, FIRE.y, 190, 280); if (q) e = { id, k, x: q[0], y: q[1], st: 0, t: 75 }; }
  if (k === 'raid') e = { id, k, x: FIRE.x, y: FIRE.y, st: 0 };
  if (!e) return; D.ev.push(e); if (far) return;
  if (k === 'wreck') { banner('Something washed ashore', G.day === 1 ? 'A lifeboat, on the beach. The light blue arrow leads to it. You are not the only one who has seen it.' : 'A lifeboat, on the beach. The dead have found it first.'); sfx(330, .4, 'triangle', .05, -80); }
  if (k === 'flare') { banner('A distress flare!', `Someone is alive out there, and not for long. ${e.t} seconds.`); G.x.bannerT = 7; sfx(500, .9, 'sine', .06, 900); }
  if (k === 'scout') { toast('Somebody is humming at the edge of the camp'); choirHum(); }
  if (k === 'raid') { const n = raidSpawn(e); if (!n) e.st = 2; else { banner('The dead are walking in daylight', `${n} of them, heading for your fence.`); sfx(110, .8, 'sawtooth', .05, -30); } }
  autosave();
}
function raidSpawn(e) { const n = Math.min(10, 2 + Math.round(G.day * .7)); let zs = []; const a0 = rand() * 6.283; for (let i = 0; i < n * 14 && zs.length < n; i++) { const a = a0 + (rand() - .5) * 1.1, d = 230 + rand() * 60, x = FIRE.x + Math.cos(a) * d, y = FIRE.y + Math.sin(a) * d; if (tAt(x, y) < 1 || solidNode(x, y)) continue; const z = addZombie(dangerType('walker'), x, y, false, 0, false); z.home = { x: FIRE.x + (rand() - .5) * 30, y: FIRE.y + 8 + rand() * 16 }; z.pack = time; zs.push(z); } DAYZ[e.id] = zs; return zs.length; }
function dayTick(dt) {
  dayFresh(); standTick(); tellTick(); if (G.visit || coopGuest() || !running) return; const D = G.phase === 'day' ? dayPlan() : daySt();
  if (G.phase === 'day' && D.plan.length && time > DAYNEXT && !dayBusy()) { // one thing at a time, and nothing you could not hear about
    if (G.t > G.dayLen - 26) D.plan = []; else { const far = farHome(), i = D.plan.findIndex(q => G.t >= q[1] && (q[0] === 'wreck' || !far)); if (i >= 0) { const k = D.plan.splice(i, 1)[0][0]; DAYNEXT = time + 14; dayStart(k); } } }
  for (const e of D.ev) { if (e.k === 'flare' && e.st === 1 && !e.paid && !e.live) { e.live = { ...e.who, name: e.who.nm, x: e.x, y: e.y, hp: 10, max: 10, face: 1, ev: e }; flareTalk(e.live); } // saved just before a load
    if (e.st) continue; const zs = DAYZ[e.id];
    if (e.k === 'wreck') { if (!zs && nearHumans(e.x, e.y, 170)) DAYZ[e.id] = guardRing(e.x, e.y, G.day === 1 ? 2 : Math.min(8, 3 + (G.day / 2 | 0)), 24, G.day < 3 ? ['drowned', 'walker'] : ['drowned', dangerType('walker'), 'drowned', dangerType('drowned')], true); }
    if (e.k === 'flare') flareTick(e, zs, dt);
    if (e.k === 'scout') scoutTick(e, zs, dt);
    if (e.k === 'raid' && zs && !alive(zs).length) { e.st = 1; const g = gain({ coins: 6 + G.day * 2, scrap: 1 }); gainXP(12); toast(`The fence held. ${g}`); jingle(); autosave(); }
    if (e.k === 'raid' && !zs && (G.phase !== 'day' || !raidSpawn(e))) e.st = 2;
  }
}
// ---- the flare: someone is surrounded; reach them before their time runs out ----
function flareTick(e, zs, dt) {
  if (!zs) { if (nearHumans(e.x, e.y, 150)) { e.live = { ...e.who, name: e.who.nm, x: e.x, y: e.y, hp: 10, max: 10, qst: 1, inv: 0, face: 1, ev: e }; DAYZ[e.id] = guardRing(e.x, e.y, Math.min(9, 3 + (G.day * .7 | 0)), 62, [dangerType('walker'), 'walker', dangerType('drowned')], false); for (const z of DAYZ[e.id]) z.pack = time; toast(`${e.who.nm}: "Over here! Please!"`); return; }
    const t0 = e.t; e.t -= dt; for (const s of [30, 10]) if (t0 > s && e.t <= s) toast(`The flare is burning low: ${s} seconds`);
    if (e.t <= 0) { e.st = 2; toast('The flare burns out. Nobody calls for help any more'); sfx(200, .8, 'sine', .05, -90); G.x.lost = (G.x.lost || 0) + 1; if (nearHumans(FIRE.x, FIRE.y, 900)) { const z = addZombie('walker', e.x, e.y, false, 0, false); z.home = { x: FIRE.x, y: FIRE.y + 14 }; } } return; }
  const w = e.live; if (!w) { e.st = 2; return; } w.inv = Math.max(0, w.inv - dt);
  if (!alive(zs).length) { e.st = 1; rep(1); gainXP(25 + G.day); jingle(); autosave(); flareTalk(w); }
}
const flareTalk = w => standBy(w, ROLES[w.role].spr, () => savedTalk(w));
function savedTalk(w) {
  const free = beds() > G.members.length, spr = ROLES[w.role].spr, thanks = pickOne(['I fired it at noon. I had already stopped looking up.', 'I counted four of them. Then I stopped counting. Then there was you.', 'That was my last flare. I was saving it for a ship.', 'I heard you shouting. I have not heard anyone shout in months. It was wonderful.']);
  const tail = () => { const e = w.ev; if (e) { e.live = null; e.paid = 1; } }, near = !G.p.layer && Math.hypot(G.p.x - w.x, G.p.y - w.y) < 260;
  const join = () => { G.members.push({ name: w.name, role: w.role, x: w.x, y: w.y, hp: 4, max: 4, cd: 0, face: 1, infected: false, tx: FIRE.x, ty: FIRE.y, wt: 0, lv: 1, xp: 0, follow: 0 }); tail(); toast(`${w.name} joins your camp`); jingle(); autosave(); };
  const pay = () => { const g = gain({ coins: 14 + G.day * 3, ...pickOne([{ bandage: 2 }, { scrap: 3 }, { token: 2 }, { food: 5 }]) }); tail(); toast(`${w.name} gives you what they carry: ${g}`); autosave(); };
  if (!near) return pay();
  say(w.name, ROLES[w.role].d, `"${thanks}"`, [...(free ? [[`Come and live at the camp`, join]] : []), [free ? 'Head for the harbor, someone will take you in' : 'My beds are full. The harbor is that way', pay]], spr);
}
// ---- the scout: a pale mask at the tree line, counting your fence posts ----
function scoutTick(e, zs, dt) {
  const p = G.p; if (!zs) { const z = addZombie('stalker', e.x, e.y, false, 0, false); z.scout = 1; z.max = z.hp; z.cdL = 99; DAYZ[e.id] = [z]; return; }
  const z = zs[0]; if (!z || z.hp <= 0 || !G.zs.includes(z)) { e.st = 1; const g = gain({ coins: 8 + G.day * 2 }); gainXP(15); toast(`The Choir learns nothing today. ${g}`); if (rand() < .35) setTimeout(() => G && !choirOff() && choirPage('scout'), 1600); autosave(); return; }
  e.x = Math.round(z.x); e.y = Math.round(z.y); const d = p.layer ? 1e9 : Math.hypot(p.x - z.x, p.y - z.y);
  if (!e.seen && (harborHas('bell') || d < 150)) { e.seen = 1; banner('You are being watched', 'A pale mask at the tree line, facing your camp. Stop it before it reports back.'); choirHum(); }
  e.t -= dt; const gone = z.flee > 0 && Math.hypot(z.x - FIRE.x, z.y - FIRE.y) > 420 && d > 90;
  if (e.t <= 0 || gone) { scoutGone(e, z); toast(e.seen ? 'The scout is gone. The Choir knows your fence now. Expect them tonight' : 'Someone was humming at the tree line, and now they have stopped'); choirHum(); }
}
function scoutGone(e, z) { e.st = 2; G.x.spied = G.day; if (z) { G.zs = G.zs.filter(q => q !== z); burst(z.x, z.y - 10, '#c9b3ff', 14, 30); } }
function scoutAI(z, dt, humans) {
  z.wob += 0; let n = null, nd = 1e9; for (const h of humans) { if ((h.layer || 0) !== 0) continue; const d = Math.hypot(h.x - z.x, h.y - z.y); if (d < nd) { nd = d; n = h; } }
  const kx = z.kx * Math.min(1, dt * 10), ky = z.ky * Math.min(1, dt * 10); z.kx -= kx; z.ky -= ky; z.x += kx; z.y += ky; if (z.stun > 0) return false;
  if (n && (nd < 62 || z.alert && nd < 120)) z.flee = 3; z.flee = Math.max(0, (z.flee || 0) - dt);
  if (z.flee > 0 && n) { let ax = z.x - n.x, ay = z.y - n.y; const q = Math.hypot(ax, ay) || 1, fx = z.x - FIRE.x, fy = z.y - FIRE.y, fq = Math.hypot(fx, fy) || 1; ax = ax / q + fx / fq * .5; ay = ay / q + fy / fq * .5; const m = Math.hypot(ax, ay) || 1, sp = 41 * dt; for (const t of [0, .7, -.7, 1.4, -1.4]) { const c = Math.cos(t), s = Math.sin(t), nx = z.x + (ax * c - ay * s) / m * sp, ny = z.y + (ax * s + ay * c) / m * sp; if (tAt(nx, ny) >= 3 && !wallAt(nx, ny, false, 0)) { z.x = nx; z.y = ny; z.face = ax > 0 ? 1 : -1; break; } } }
  return true;
}
// a scouted camp pays for it after dark
function dayNight() {
  const x = G.x; for (const e of dayN()) if (e.k === 'scout' && !e.st) scoutGone(e, (DAYZ[e.id] || [])[0]); // still out there at dark: it has seen enough
  if (!x.spied) return; const n = Math.min(6, 2 + (G.day / 4 | 0)); x.spied = 0;
  setTimeout(() => { if (!G || G.x !== x || G.phase === 'day') return; const w = campWalls().filter(q => q.hp > 0).sort(() => rand() - .5).slice(0, 3); for (const q of w) q.hp = Math.ceil(q.hp * .45); for (let i = 0; i < n; i++) spawnNear('stalker', FIRE.x, FIRE.y, 150, true); banner('They know your fence', 'The scout talked. The Choir has come straight to the weakest posts.'); choirHum(); }, 6500);
}
// ---- the lifeboat ----
var MAIL = ['To whoever keeps the light: we can see the island from the cape on clear days. My son asks why it is dark. What should I tell him?', 'Dear Tomas. The bakery took your shift off the board today. I wrote it back on. Come home and make them right.', 'Forty crates of lamp oil, paid in full, for Lighthouse Rock. No return address. The money was wet.', 'If this boat is empty when you find it, that is good news. It means that we all got out.', 'Harbor office to all ships: do not follow the light. We say again, do not follow the light.', 'Mama says you are not dead you are just late. I kept your slice. It is a bit hard now.', 'We drew straws for the seats. Brother Anselm drew a short one and laughed. I would like somebody to know his name.', 'They were singing when we left. It was the prettiest thing I ever heard and we rowed as hard as we could.'];
function wreckOpen(e) {
  e.st = 1; const d = G.day, g = gain({ coins: 10 + d * 2, wood: 4, ...pickOne([{ bandage: 2 }, { scrap: 3 }, { food: 4 }]) }); burst(e.x, e.y - 6, '#ffd24a', 18, 40); jingle(); gainXP(14); const r = rand(); let more = '';
  if (r < .12) more = ' ' + gain({ heartfruit: 1 }); else if (r < .3) more = ' ' + gain({ mapfrag: 1 }); else if (r < .6) more = ' ' + gain({ token: 2 });
  toast(`From the lifeboat: ${g}${more}`); const M = (G.x.mail = G.x.mail || 0); if (M < MAIL.length && (M === 0 || rand() < .6)) { G.x.mail = M + 1; tellSoon('A letter in a bottle', 'Under the seat of the lifeboat', [MAIL[M]], 'survivor'); }
  autosave();
}
function dayContext() {
  const p = G.p; if (p.layer || p.boat) return null;
  for (const e of dayN()) if (e.k === 'wreck' && !e.st && Math.hypot(e.x - p.x, e.y - p.y) < 20) return { t: 'Search the lifeboat', fn: () => { if (coopGuest()) { e.st = e.mine = 1; evPush('dw', e.id); toast('From the lifeboat: ' + gain({ coins: 8 + G.day, wood: 3 })); return; } wreckOpen(e); } };
  return null;
}
// ---- drawing ----
function dayDraw(L) {
  for (const s of STAND) if (s.g === G && vis(s.o.x, s.o.y)) L.push([s.o.y, () => { drawPerson(s.o, s.spr, s.o.x, s.o.y); at('b_heart', s.o.x - 5, s.o.y - 28 - Math.floor(time * 2) % 2); }]);
  for (const e of dayN()) {
    if (e.k === 'wreck' && vis(e.x, e.y, 50)) L.push([e.y - 2, () => { if (!wPivot('hb_skiff', e.x, e.y)) at('wreck', e.x - 9, e.y - 6); if (!e.st) at('b_ex', e.x - 5, e.y - 26 - Math.floor(time * 2) % 2); }]);
    if (e.k === 'flare' && !e.st) { if (e.live && vis(e.live.x, e.live.y)) L.push([e.live.y, () => { if (e.live.inv > 0 && Math.floor(time * 20) % 2) return; drawPerson(e.live, ROLES[e.live.role].spr, e.live.x, e.live.y); lifeBar(e.live); }]);
      if (vis(e.x, e.y, 120) && rand() < .6) { G.parts.push({ x: e.x + 7 + rand() * 2, y: e.y - 2, vx: 4 + rand() * 6, vy: -46 - rand() * 14, life: .9, col: rand() < .4 ? '#ffb4a8' : rand() < .5 ? '#e5484d' : '#ff7a5a', layer: 0 }); } }
  }
}
function dayTop() { // the flare in the sky, and arrows to whatever is going on
  const p = G.p; if (p.layer || G.build) return; const q = G.x.qst;
  for (const e of dayN()) { if (e.st) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > 1200) continue;
    if (e.k === 'flare') { const s = Math.min(1, (85 - e.t) / 3), y = e.y - 30 - s * 70; if (vis(e.x, y, 60)) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.x + 7, y, 20 + Math.sin(time * 17) * 3, [[0, 'rgba(255,220,200,.95)'], [.25, 'rgba(255,80,60,.6)'], [1, 'rgba(255,40,30,0)']]); ctx.restore(); } if (d > 30) edgeArrow(e.live ? e.live.x : e.x, (e.live ? e.live.y : e.y) - 16, '#ff5a4a', true); }
    else if (e.k === 'wreck' && d > 40) edgeArrow(e.x, e.y - 14, '#8fe0ff', true);
    else if (e.k === 'scout' && e.seen) edgeArrow(e.x, e.y - 22, '#c9b3ff', true); }
}
function dayLights(l) { for (const e of dayN()) if (e.k === 'flare' && !e.st) l.push([e.x + 7, e.y - 60, 60, 'red']); }
function dayMini(g) { for (const e of dayN()) { if (e.st || e.k === 'raid' || e.k === 'scout' && !e.seen) continue; const x = e.x / MMS | 0, y = e.y / MMS | 0; g.fillStyle = '#1a1224'; g.fillRect(x - 2, y - 2, 5, 5); g.fillStyle = Math.floor(time * 4) % 2 ? '#ffffff' : { wreck: '#8fe0ff', flare: '#ff5a4a', scout: '#c9b3ff' }[e.k]; g.fillRect(x - 1, y - 1, 3, 3); } }
// everyone the dead can go for besides you and your camp: people you are saving right now
const questHumans = () => { const a = []; meetHumans(a); for (const e of dayN()) if (e.live && !e.st) a.push(e.live); const q = G.x.qst; if (q && q.st === 1 && !q.aboard) a.push(q); return a; };
function humanLost(o) { if (meetLost(o)) return; if (farmLost(o)) return; const i = G.members.indexOf(o); if (i >= 0) { G.members.splice(i, 1); toast(`${o.name} was killed by the horde`); return; }
  if (o.ev) { o.ev.st = 2; o.ev.live = null; G.x.lost = (G.x.lost || 0) + 1; toast(`${o.name} is gone. You were close`); burst(o.x, o.y - 6, '#c0392b', 12, 30); } else if (o === G.x.qst) questFail(o); }
XT.day = { plan: () => daySt(), start: dayStart, ev: () => dayN(), tick: dt => dayTick(dt), zs: id => (DAYZ[id] || []), tellq: () => TELLQ.length, stand: () => STAND.length, fresh: () => { DAYG = null; dayFresh(); TELLQ = []; }, calm: () => calm(), spied: () => G.x.spied, night: dayNight };
