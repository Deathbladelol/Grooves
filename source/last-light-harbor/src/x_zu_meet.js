// ================= strangers: now and then somebody runs up to you and wants something =================
// You can help, say no, or attack them. They fight back. Some of them are not what they seem, and the line under the name is the hint.
//
// MEETS is a plain list: another file can MEETS.push({...}) more strangers. Fields:
//   id      short unique key                    kind   what the task is (below)
//   lv      0..6 how hard it is (pay and loot grow with it; a point is added every four days)
//   day     first day it can happen (2)         ok()   optional extra condition
//   role    text under the name                 nm / look   fixed name / look 0..9 (both optional)
//   bad     '' or 'rob' or 'spy': what this stranger sometimes turns out to be. odds: how often (.3)
//   ask     [text, ...] one is picked           yes, no    button labels       bye   what they say when you decline
//   go      banner text when you accept         line   text of the tracking line (count and seconds are added for you)
//   n       how many, or fn(day)                thing  the thing it is about, for the text
//   trap    what a robber says when the trap closes      wait   what a waiting stranger says ('bring')
//   end     { role, t, o: [[label, RES, ok?], ...] } the last talk. Without o there is one button that pays
//   to      { nm, role, t, o } the person at the marked place (parcel, help)
//   o       kind 'talk' only: [[label, RES, ok?], ...] straight away, no task
//   Texts can use {n} {nm} {thing} {to}. Every text can be a function (m) => string.
// Kinds: kill (types, boss, prop) clear a marked group · bring (items: { food: 4 }) · parcel (to) carry it there in time
//   find (thing, guards) search a marked spot · hold (secs, types, every) keep them alive · hunt (n) wild animals · fish (n)
//   race · dig walk to an X together · help (to, need: { bandage: 1 }, guards) · bait (secs) survive with a sack that smells
//   light (n) candles at marked spots · duel a fair fight, nobody dies · talk no task, only choices
// RES: { pay: 1 (times the coins), loot: 1 (rolls), up: 0 (added to lv), rep: 1, gain: {}, take: {}, say: 'a last page', foe: 1 (they attack), spy: 1,
//        note: [days, title, role, text, gain] something that comes back later } or a function (m) => RES
const MEETS = [];
const MTLOOK = [['scav', 40, 1, 'machete'], ['builder', 200, 1, 'club'], ['farmer', 280, .8, 'machete'], ['guard', 120, 1, 'baxe'], ['medic', 90, .8, 'machete'], ['trader', 60, 1, 'machete'], ['scav', 160, 1.1, 'club'], ['guard', 300, .9, 'baxe'], ['farmer', 150, 1, 'club'], ['builder', 320, .9, 'baxe']];
MTLOOK.forEach(([spr, h, s], i) => { const k = 'foe' + i; OUTFIT[k] = [spr, h, s]; ZT[k] = { hp: 10, spd: 40, dmg: 1, coin: 6 }; ZNAME[k] = 'armed strangers'; FXD[k] = 'rust'; if (typeof MOBLV !== 'undefined') MOBLV[k] = 2; });
FXC.rust = '#c0504a';
const MTCOL = '#8fffc1', MTTIMED = { hold: 1, race: 1, duel: 1, bait: 1, parcel: 1 }, MTDROPS = { hold: 1, race: 1, duel: 1, bait: 1 };
var MT = { g: null };
const mtFresh = () => ({ g: G, t: 24 + rand() * 18, w: null, r: null, foes: [], shots: [], grp: null, away: [], pf: 0, pfood: 0, lost: 0 });
const mtD = () => (G.x.meetD = G.x.meetD || { d: 0, n: 0, seen: [], rv: [], done: 0, slain: 0, spared: 0 });
const mtT = m => m ? MEETS.find(t => t.id === m.id) : null;
const mtF = (t, m) => String(typeof t === 'function' ? t(m) : t || '').replace(/\{(\w+)\}/g, (a, k) => k === 'to' ? m.rn || 'them' : m[k] ?? a);
const mtNear = (o, r) => !!o && !G.p.layer && !G.home && Math.hypot(o.x - G.p.x, o.y - G.p.y) < r;
const mtQuiet = (r = 85) => !G.zs.some(z => !z.layer && z.hp > 0 && !z.mt?.beg && !z.wander && Math.hypot(z.x - G.p.x, z.y - G.p.y) < r);
const mtFree = () => running && !paused && !talking && !G.build && !G.x.dead && !G.x.grab && !G.x.trial && !G.p.boat && !G.p.layer && !G.home;
// a talk that opens by itself waits half a second before it takes a press, so that a swing cannot answer for you
function mtSay(name, role, text, opts, look) { say(name, role, text, opts, MTLOOK[look]?.[0] || look || 'farmer'); const B = [...$('topts').querySelectorAll('button')]; B.forEach(b => b.disabled = true); setTimeout(() => { B.forEach(b => b.disabled = false); if (!$('talk').hidden && B[0]?.isConnected) B[0].focus({ preventScroll: true }); }, 450); }
// ---- rewards ----
function mtLoot(lv, n) { return n > 0 && typeof lootRoll === 'function' ? lootGive(lootRoll(Math.max(0, Math.min(10, lv)), n)) : ''; }
function mtDrop(x, y, lv, n) { if (typeof lootDrop === 'function') lootDrop(x, y, 0, Math.max(0, Math.min(10, lv)), n); }
const mtCoins = m => Math.round(8 + m.lv * 7 + G.day * 1.5);
// "+48 coins, +5 coins" reads better as "+53 coins"
function mtSum(t) { let c = 0, n = 0; const r = t.replace(/\+?(\d+) coins?(?=,|$)/g, (a, k) => { c += +k; return n++ ? '' : '@'; }); return n < 2 ? t : r.split(', ').filter(Boolean).join(', ').replace('@', `+${c} coins`); }
function mtRes(m, R) {
  const D = mtD(); if (typeof R === 'function') R = R(m); R = { pay: 1, loot: 1, up: 0, rep: 1, ...R };
  if (R.foe) return mtFight(m, 0);
  if (R.take) for (const k in R.take) G.res[k] = Math.max(0, G.res[k] - R.take[k]);
  const got = []; if (R.pay > 0) got.push(gain({ coins: Math.max(1, Math.round(mtCoins(m) * R.pay)) })); if (R.gain) got.push(gain(R.gain)); const l = mtLoot(m.lv + R.up, R.loot); if (l) got.push(l);
  if (R.rep) rep(R.rep); if (R.note) dueIn(R.note[0], 'mtNote', R.note.slice(1)); if (R.rep >= 0) { D.done++; gainXP(14 + m.lv * 6 + G.day); jingle(); }
  if (R.spy || m.bad === 'spy' && m.k !== 'talk') { G.x.spied = G.day; const g = G; setTimeout(() => G === g && toast('There is white paint on your sleeve, where they touched it. The Choir may know your fence'), 5200); }
  const txt = mtSum(got.filter(Boolean).join(', ')); mtClear(true); if (R.say) mtSay(m.nm, 'Before they go', `"${mtF(R.say, m)}"` + (txt ? ` (${txt})` : ''), [['Take care', () => autosave()]], m.lk); else if (txt) toast(`${m.nm}: ${txt}`); autosave();
}
DUE.mtNote = a => { if (!Array.isArray(a)) return; const g = a[3] ? gain(a[3]) : ''; tellSoon(a[0], a[1], [a[2] + (g ? ` (${g})` : '')], 'survivor'); };
// ---- people on foot: they walk around what is in the way ----
const mtOpen = (x, y, o) => tAt(x, y) >= 3 && !blockedSurface(x, y, o);
function mtWalk(o, gx, gy, sp, dt, stop = 2) {
  const dx = gx - o.x, dy = gy - o.y, d = Math.hypot(dx, dy); if (d <= stop) { o.moving = 0; o.stuck = 0; return d; } const s = Math.min(d, sp * dt), a0 = Math.atan2(dy, dx), side = o.side || (o.side = 1); let ok = false;
  for (const t of [0, .5, 1, 1.5, 2.1, -.5, -1, -1.5, -2.1]) { const a = a0 + t * side, x = o.x + Math.cos(a) * s, y = o.y + Math.sin(a) * s, X = o.x + Math.cos(a) * 4, Y = o.y + Math.sin(a) * 4; if (mtOpen(x, y, o) && mtOpen(X, Y, o)) { if (t < 0) o.side = -side; o.x = x; o.y = y; ok = true; if (Math.abs(Math.cos(a)) > .2) o.face = Math.cos(a) > 0 ? 1 : -1; break; } }
  o.moving = ok ? (o.moving || 0) + dt : 0; if (d < (o.best ?? 1e9) - 3) { o.best = d; o.stuck = 0; } else o.stuck = (o.stuck || 0) + dt; return d;
}
const mtPerson = (m, x, y, mode, o) => ({ name: m.nm, nm: m.nm, lk: m.lk, spr: 'foe' + m.lk, x, y, face: 1, hp: 10, max: 10, inv: 0, moving: 0, mode, layer: 0, ...o });
function mtOffscreen(lo = 130, hi = 330) { const p = G.p, i = Math.max(0, isleAt(p.x, p.y)); for (let k = 0; k < 260; k++) { const a = rand() * 6.283, d = lo + rand() * (hi - lo), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (tAt(x, y) >= 4 && isleAt(x, y) === i && !vis(x, y, 4) && !blockedSurface(x, y, { x, y }) && lavaAt(x, y, 10) < 0) return [Math.round(x), Math.round(y)]; } return null; }
// a marked place: the most open one of a few tries, so that nobody waits for you under a tree where you cannot see them
const mtSpot = (lo, hi) => { const p = G.p, i = Math.max(0, isleAt(p.x, p.y)); let b = null, bn = 1e9; for (let k = 0; k < 9 && bn > 0; k++) { const s = landSpot(p.x, p.y, lo, hi, i); if (!s) break; let n = 0; nodeGrid.query(s[0] - 34, s[1] - 14, s[0] + 34, s[1] + 52, o => { if (o.hp > 0 && (/tree|palm/i.test(o.k) || o.y > s[1] && o.y < s[1] + 24)) n++; }); if (n < bn) { bn = n; b = s; } } return b || landSpot(p.x, p.y, 60, hi * 1.4, i); };
const mtLeave = w => { if (w) { w.mode = 'go'; w.gt = 9; w.best = null; const a = Math.atan2(w.y - G.p.y, w.x - G.p.x); w.gx = w.x + Math.cos(a) * 420; w.gy = w.y + Math.sin(a) * 420; MT.away.push(w); } };
// ---- who comes, and when ----
const mtBusy = () => G.x.qst || dayBusy() || dayN().some(e => !e.st && (e.k === 'flare' || e.k === 'raid')) || TELLQ.length || (G.x.boss && G.x.boss.hp > 0);
const mtCan = () => !G.visit && !coopGuest() && mtFree() && G.phase === 'day' && G.day >= 2 && G.x.toured && !G.x.meet && !mtBusy() && G.t < G.dayLen - 34 && tAt(G.p.x, G.p.y) >= 4 && isleAt(G.p.x, G.p.y) >= 0 && mtQuiet(120);
const MTHINT = { ok: ['Out of breath', 'Mud up to the knees', 'One shoe', 'Has been crying, hides it well', 'Sleeves rolled up, hands shaking', 'Talks to you and watches the trees'],
  rob: ['Looks at your bag more than at you', 'New boots, old story', 'Two sets of footprints behind them', 'One hand stays behind their back', 'Not out of breath at all'],
  spy: ['Humming, and does not seem to notice', 'White paint along the jaw', 'Asks how many of you there are', 'Never once blinks at the sun', 'Smells of lamp oil'] };
function mtMake(id) {
  const D = mtD(), first = !D.seen.length; let L = MEETS.filter(t => G.day >= (t.day || 2) && (!t.ok || t.ok())); if (id) L = MEETS.filter(t => t.id === id); else { const f = L.filter(t => !D.seen.includes(t.id)); if (f.length) L = f; } const T = pickOne(L); if (!T) return null;
  const used = MT.away.map(w => w.lk), m = { id: T.id, k: T.kind, nm: T.nm || freeName(), lk: T.look ?? pickOne(MTLOOK.map((_, i) => i).filter(i => !used.includes(i))), st: 'come', lv: Math.min(8, (T.lv || 0) + Math.max(0, (G.day - 2) / 4 | 0)), bad: '', dth: G.x.deaths || 0, got: 0 };
  if (T.bad && !first && G.day > 2 && !(T.bad === 'spy' && choirOff()) && rand() < (T.odds ?? .3)) m.bad = T.bad;
  m.n = typeof T.n === 'function' ? T.n(G.day) : T.n || 0; if (T.thing) m.thing = Array.isArray(T.thing) ? pickOne(T.thing) : T.thing; m.ai = rand() * (T.ask?.length || 1) | 0; m.hint = pickOne(MTHINT[m.bad || 'ok']); return m;
}
function mtSend(m, near) {
  const at = near ? [G.p.x + 16, G.p.y + 4] : mtOffscreen(); if (!m || !at) return false; G.x.meet = m; MT.w = mtPerson(m, at[0], at[1], 'come', { t: 0 }); const D = mtD(); if (D.d !== G.day) { D.d = G.day; D.n = 0; } D.n++;
  if (m.id !== 'feud') { D.seen.push(m.id); if (D.seen.length > Math.max(6, MEETS.length - 4)) D.seen.shift(); } if (!near) { toast(m.id === 'feud' ? 'Somebody is walking straight at you' : pickOne(['Somebody is running towards you', '"Hey! You there! Wait!"', 'Somebody is waving both arms at you'])); sfx(620, .12, 'triangle', .05, 140); } return true;
}
// ---- the first talk ----
function mtAsk() {
  const m = G.x.meet, T = mtT(m); if (!m) return; if (m.id === 'feud') return mtFeud(m); if (!T) return mtClear();
  const o = []; if (T.kind === 'talk') for (const [l, R, ok] of T.o) { if (!ok || ok(m)) o.push([mtF(l, m), () => mtRes(m, R)]); } else if (T.kind === 'bring' && has(T.items)) o.push([`Here, take it (${costTxt(T.items)})`, () => { pay(T.items); mtDone(); }]); else o.push([mtF(T.yes || 'I\'ll help', m), mtAccept]);
  o.push(['Attack them', () => mtFight(m, 1)], [mtF(T.no || 'Not today', m), () => { toast(`${m.nm}: "${mtF(T.bye || 'Fair enough. I would have asked me to go away too.', m)}"`); mtClear(true); }]);
  mtSay(m.nm, [mtF(T.role, m), m.hint].filter(Boolean).join('. '), `"${mtF(T.ask[m.ai % T.ask.length], m)}"`, o, m.lk);
}
function mtAccept() {
  const m = G.x.meet, T = mtT(m), p = G.p; if (!m) return; const K = MTK[T.kind]; m.st = 'task'; m.due = G.day + 1; m.x = Math.round(MT.w ? MT.w.x : p.x); m.y = Math.round(MT.w ? MT.w.y : p.y);
  if (K.start && K.start(m, T) === false) { toast(`${m.nm}: "Actually, forget it. I don't know the way myself."`); return mtClear(true); }
  if (!K.stay) { mtLeave(MT.w); MT.w = null; } if (T.kind !== 'duel') banner(mtF(T.go || T.line, m), mtF(K.tip, m)); sfx(520, .2, 'triangle', .05, 120); autosave();
}
// ---- the task is done: they come back to you, unless they are standing next to you already ----
function mtDone() {
  const m = G.x.meet, T = mtT(m); if (!m || !T) return; mtGrpOff(true); if (m.bad === 'rob') return mtAmbush(m);
  if (T.kind === 'bring' || T.kind === 'parcel' || T.kind === 'help') return mtEnd();
  m.st = 'back'; m.left = 0; jingle(); if (MT.w && mtNear(MT.w, 150)) { MT.w.mode = 'come'; MT.w.t = 0; MT.w.best = null; } else { MT.w = null; toast(`Done. ${m.nm} will come and find you`); } autosave();
}
function mtEnd() {
  const m = G.x.meet, T = mtT(m); if (!m || !T) return mtClear(); const there = T.kind === 'parcel' || T.kind === 'help', E = there ? T.to : T.end || {};
  const o = (E.o || [['Any time', {}]]).filter(q => !q[2] || q[2](m)).map(([l, R]) => [mtF(l, m), () => mtRes(m, R)]);
  mtSay(there ? m.rn : m.nm, mtF(E.role || 'You did it', m), `"${mtF(E.t || 'I did not think that anybody would.', m)}"`, o, T.kind === 'help' && T.to.look == null ? 'hurt' : there ? m.rl : m.lk);
}
function mtFail(t) { const m = G.x.meet; if (!m) return; mtGrpOff(); toast(t || `${m.nm} has stopped waiting for you`); sfx(200, .5, 'sine', .05, -80); mtClear(true); autosave(); }
function mtDropTask() { const m = G.x.meet; if (!m) return; mtGrpOff(); toast(`You let ${m.nm} down gently`); mtClear(true); autosave(); }
function mtGrpOff(keep) { if (MT.grp && !keep) G.zs = G.zs.filter(z => !MT.grp.includes(z)); MT.grp = null; }
function mtClear(leave) {
  if (leave) { if (MT.w) mtLeave(MT.w); if (MT.r && !MT.r.sits) mtLeave(MT.r); else if (MT.r) { const r = MT.r; r.mode = 'go'; r.gt = 14; r.gx = r.x; r.gy = r.y; MT.away.push(r); } }
  MT.w = MT.r = null; MT.foes = []; MT.shots = []; G.x.meet = null; MT.t = Math.max(MT.t, 38 + rand() * 45);
}
// ---- what each kind of task does ----
function mtGroup(m, T, n, types) { const L = types || [dangerType('walker'), 'walker', dangerType('drowned')]; MT.grp = guardRing(m.to[0], m.to[1], Math.max(1, n), 24, L, true); if (T.boss && MT.grp[0] && !m.bossOff) { const b = MT.grp[0]; b.elite = 1; b.hp = b.max = b.hp * 4; b.dmg = Math.max(b.dmg, G.day > 6 ? 2 : 1); } return MT.grp; }
// guards appear when you get close and go again when you wander off
function mtGuards(m, T, n, dt) {
  if (m.clear) return true; if (!MT.grp) { if (nearHumans(m.to[0], m.to[1], 165)) { mtGroup(m, T, n - (m.got || 0), T.types); if (!MT.grp.length) { MT.grp = null; m.clear = 1; return true; } } return false; }
  const a = alive(MT.grp).length; m.got = Math.max(m.got || 0, n - a); if (T.boss && !(MT.grp[0].hp > 0)) m.bossOff = 1; if (!a) { MT.grp = null; m.clear = 1; autosave(); return true; } if (!nearHumans(m.to[0], m.to[1], 480)) mtGrpOff(); return false;
}
const mtWave = (types, x, y, k) => { for (let i = 0; i < k; i++) { const z = spawnNear(types ? pickOne(types) : dangerType(rand() < .6 ? 'walker' : 'drowned'), x, y, 105, false); if (z) z.pack = time; } };
const mtGn = T => T.guards === 0 ? 0 : (T.guards || 2) + Math.min(4, G.day / 4 | 0);
const MTK = {
  kill: { tip: 'The green arrow leads there.', start: m => { m.to = mtSpot(170, 330); if (!m.n) m.n = 3; return !!m.to; }, tick: (m, T, dt) => { if (mtGuards(m, T, m.n, dt)) mtDone(); }, mark: m => m.to, prog: 1 },
  bring: { stay: 1, tip: m => `They will wait here for you. Needs ${costTxt(mtT(m).items)}.`, start: () => { if (MT.w) MT.w.mode = 'stay'; }, tick: () => {}, mark: m => [m.x, m.y] },
  parcel: { tip: 'The green arrow shows where. The clock is running.', start: (m, T) => { m.to = mtSpot(260, 460); if (!m.to) return false; m.rn = T.to.nm || freeName(); m.rl = T.to.look ?? (m.lk + 3) % MTLOOK.length; m.left = Math.round(Math.hypot(m.to[0] - G.p.x, m.to[1] - G.p.y) / 50 * 1.7 + 16); },
    tick: (m, T, dt) => { mtOther(m, T); if ((m.left -= dt) <= 0) mtFail(`Too late. ${m.rn} is not waiting there any more`); }, mark: m => m.to },
  find: { tip: 'Search the marked spot. You may not be alone there.', start: m => { m.to = mtSpot(170, 340); return !!m.to; }, tick: (m, T, dt) => { const n = mtGn(T); if (n) mtGuards(m, T, n, dt); else m.clear = 1; }, mark: m => m.to },
  hold: { stay: 1, tip: 'Stay close. They are coming for both of you.', start: (m, T) => { m.left = T.secs || 30; if (!MT.w) return false; MT.w.mode = 'hold'; MT.w.hp = MT.w.max = 10 + G.day; MT.wv = 1.5; MT.lost = 0; },
    tick: (m, T, dt) => { const w = MT.w; if (!w) return mtFail(); m.left -= dt; MT.wv -= dt; if (MT.wv <= 0 && m.left > 4) { MT.wv = T.every || 5; mtWave(T.types, w.x, w.y, 2 + Math.min(3, G.day / 5 | 0)); } if (Math.hypot(w.x - G.p.x, w.y - G.p.y) > 210 || G.p.layer || G.p.boat || G.home) { MT.lost += dt; if (MT.lost > 5) return mtFail(`${m.nm} looks round, and you are not there`); } else MT.lost = 0; if (m.left <= 0) mtDone(); }, mark: () => MT.w && [MT.w.x, MT.w.y] },
  hunt: { tip: 'Any wild animal will do. They run when they see you.', start: m => { m.base = G.x.hunted || 0; const ks = ['hen', 'duck', 'rabbit', 'goat'].filter(k => RAN[k] && RAN[k].drop); let have = WILD.filter(a => a.mode === 'wild' && !RAN[a.k].mean && Math.hypot(a.x - G.p.x, a.y - G.p.y) < 420).length; for (let i = 0; have < m.n + 1 && i < 8; i++) { const s = mtSpot(130, 300); if (s) { WILD.push(beast(pickOne(ks), s[0], s[1], 'wild')); have++; } } },
    tick: m => { m.got = (G.x.hunted || 0) - m.base; if (m.got >= m.n) mtDone(); }, mark: () => { const a = nearest(WILD, G.p.x, G.p.y, 900, o => [o.x, o.y], o => o.mode === 'wild' && !RAN[o.k].mean); return a && [a.x, a.y]; }, prog: 1 },
  fish: { tip: 'Stand at the water with your rod and press act.', start: m => { m.got = 0; m.to = mtWater(); MT.pf = 0; }, tick: () => {}, mark: m => m.to, prog: 1 },
  race: { stay: 1, tip: 'First to touch the flag wins.', start: m => { m.to = mtSpot(300, 440); if (!m.to || !MT.w) return false; m.left = 3; MT.w.mode = 'race'; MT.w.best = null; MT.go = 0; },
    tick: (m, T, dt) => { const w = MT.w, p = G.p; if (!w) return mtFail(); if (!MT.go) { const a = Math.ceil(m.left); m.left -= dt; if (Math.ceil(m.left) !== a) { sfx(m.left <= 0 ? 880 : 440, .15, 'square', .05); if (m.left <= 0) { MT.go = 1; m.left = 0; toast('Go!'); } } return; }
      const d = mtWalk(w, m.to[0], m.to[1], Math.min(48, 43 + G.day * .3), dt, 7); if (w.stuck > 3) { w.stuck = 0; w.best = null; w.side = -(w.side || 1); w.x += (m.to[0] - w.x) * .05; w.y += (m.to[1] - w.y) * .05; }
      if (mtNear({ x: m.to[0], y: m.to[1] }, 11)) { if (Math.hypot(w.x - p.x, w.y - p.y) > 140) { const s = mtOffscreen(60, 260); if (s) { w.x = s[0]; w.y = s[1]; } } toast('You touch the flag first!'); return mtDone(); } if (d <= 8) mtFail(`${m.nm} touches the flag first. "Same time tomorrow?"`); }, mark: m => m.to },
  dig: { stay: 1, tip: 'Walk there together. They will follow you.', start: m => { m.to = mtSpot(210, 380); if (!m.to) return false; if (MT.w) MT.w.mode = 'follow'; }, tick: m => { if (!MT.w) MT.w = mtPerson(m, G.p.x - 12, G.p.y, 'follow'); }, mark: m => m.to },
  help: { tip: 'The green arrow leads to them.', start: (m, T) => { m.to = mtSpot(190, 340); if (!m.to) return false; m.rn = T.to.nm || freeName(); m.rl = T.to.look ?? (m.lk + 3) % MTLOOK.length; }, tick: (m, T, dt) => { mtOther(m, T); const n = mtGn(T); if (n) mtGuards(m, T, n, dt); else m.clear = 1; }, mark: m => m.to },
  bait: { tip: 'Do not stop moving.', start: (m, T) => { m.left = T.secs || 40; MT.wv = 2; MT.lost = 0; }, tick: (m, T, dt) => { if (G.p.layer || G.p.boat || G.home) { if (!MT.lost) toast('The smell does not wait. Come back out'); MT.lost = 1; return; } MT.lost = 0; m.left -= dt; MT.wv -= dt; if (MT.wv <= 0 && m.left > 4) { MT.wv = T.every || 5; mtWave(T.types, G.p.x, G.p.y, 2 + Math.min(3, G.day / 5 | 0)); } if (m.left <= 0) mtDone(); }, mark: () => null },
  light: { tip: 'Follow the green arrow from one to the next.', start: m => { m.pts = []; for (let i = 0; i < 14 && m.pts.length < (m.n || 3); i++) { const s = mtSpot(110, 300); if (s && m.pts.every(q => Math.hypot(q[0] - s[0], q[1] - s[1]) > 80)) m.pts.push([s[0], s[1], 0]); } m.n = m.pts.length; return m.n > 1; }, tick: m => { m.got = m.pts.filter(q => q[2]).length; if (m.got >= m.n) mtDone(); }, mark: m => { const q = nearest(m.pts.filter(q => !q[2]), G.p.x, G.p.y, 9999, o => [o[0], o[1]]); return q && [q[0], q[1]]; }, prog: 1 },
  duel: { stay: 1, tip: '', start: m => { m.duel = 1; mtFight(m, 0); }, tick: () => {}, mark: () => null },
  talk: { tip: '', tick: () => {}, mark: () => null },
};
function mtWater() { const p = G.p; for (let d = 20; d < 900; d += 12) for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (tAt(x, y) <= 1) return [Math.round(x - Math.cos(a) * 8), Math.round(y - Math.sin(a) * 8)]; } return null; }
function mtOther(m, T) { if (!MT.r && nearHumans(m.to[0], m.to[1], 320)) MT.r = mtPerson(m, m.to[0], m.to[1], 'wait', { name: m.rn, nm: m.rn, lk: m.rl, spr: T.kind === 'help' && T.to.look == null ? 'hurt' : 'foe' + m.rl, sits: T.kind === 'help' }); }
// ---- every frame ----
function meetTick(dt) {
  if (!G || !G.x) return; if (MT.g !== G) { MT = mtFresh(); const m = G.x.meet; if (m && (m.st === 'come' || m.st === 'foe' || m.st === 'task' && MTDROPS[m.k] || !mtT(m))) G.x.meet = null; }
  if (G.visit || coopGuest() || !running) return; for (const w of MT.away) { w.gt -= dt; if (!w.sits) mtWalk(w, w.gx, w.gy, 50, dt); } MT.away = MT.away.filter(w => w.gt > 0 && (w.sits || vis(w.x, w.y, 30)));
  mtShots(dt); const m = G.x.meet, p = G.p, T = mtT(m); if (!m) return mtClock(dt);
  if (!T && m.id !== 'feud') return mtClear(); if ((G.x.deaths || 0) !== m.dth && (m.st === 'foe' || m.st === 'task' && MTTIMED[m.k])) { if (m.st === 'foe') { G.zs = G.zs.filter(z => !z.mt); toast(m.duel ? `${m.nm} helped to carry you home` : 'They went through your pockets and left'); return mtClear(); } return mtFail(); } m.dth = G.x.deaths || 0;
  if (m.st === 'foe') return mtFoeTick(m, dt);
  if (m.st === 'come' || m.st === 'back') return mtCome(m, dt);
  if (G.phase !== 'day' && G.day >= m.due) return mtFail();
  if (T.kind === 'bring' && !MT.w && mtNear(m, 330)) MT.w = mtPerson(m, m.x, m.y, 'stay'); const w = MT.w; if (w) { w.inv = Math.max(0, w.inv - dt); mtStand(w, dt); }
  if (T.kind === 'fish') { const hit = MT.pf > 0 && p.fish <= 0 && G.res.food > MT.pfood; MT.pf = p.fish; MT.pfood = G.res.food; if (hit) { m.got++; if (m.got >= m.n) return mtDone(); toast(`${m.got} of ${m.n} fish for ${m.nm}`); } }
  MTK[T.kind].tick(m, T, dt);
}
function mtClock(dt) {
  if (!mtCan()) return; const D = mtD(), today = D.d === G.day ? D.n : 0, rv = D.rv[0]; MT.t -= dt; if (MT.t > 0) return; MT.t = 40 + rand() * 45;
  if (rv && G.day >= rv.d) { if (mtSend({ id: 'feud', k: 'feud', nm: freeName(), who: rv.nm, lk: rv.lk, st: 'come', lv: Math.min(8, 2 + (G.day / 4 | 0)), bad: '', n: Math.min(3, 2 + (G.day / 9 | 0)), dth: G.x.deaths || 0, hint: '' })) D.rv.shift(); return; }
  if (today >= 2 || today === 1 && rand() < .35) return; mtSend(mtMake());
}
function mtCome(m, dt) {
  const p = G.p; if (G.phase !== 'day') { if (m.st === 'come') mtClear(true); else MT.w = null; return; } if (!MT.w) { if (!mtFree() || !mtQuiet(110)) return; const s = mtOffscreen(); if (!s) return; MT.w = mtPerson(m, s[0], s[1], 'come', { t: 0 }); }
  const w = MT.w; w.t = (w.t || 0) + dt; if (p.layer || p.boat || G.home) { if (m.st === 'back') { if (w.t > 20) MT.w = null; } else if (w.t > 30) mtClear(true); return; }
  const d = mtWalk(w, p.x, p.y, p.ride ? 80 : 58, dt, 15); if (d > 420) { const s = mtOffscreen(); if (s) { w.x = s[0]; w.y = s[1]; w.best = null; } }
  if (w.stuck > 2.2 && d > 26) { w.stuck = 0; w.best = null; w.hops = (w.hops || 0) + 1; const s = w.hops > 2 ? landSpot(p.x, p.y, 18, 60, Math.max(0, isleAt(p.x, p.y))) : mtOffscreen(); if (s) { w.x = s[0]; w.y = s[1]; } } // walled in: try another way round
  if ((d < 17 || w.stuck > 2.2 && d < 30) && mtFree() && mtQuiet()) { w.face = p.x > w.x ? 1 : -1; m.st === 'come' ? mtAsk() : mtEnd(); }
}
function mtStand(w, dt) {
  const p = G.p; if (w.mode === 'stay') { w.moving = 0; if (mtNear(w, 70)) w.face = p.x > w.x ? 1 : -1; return; }
  if (w.mode === 'hold') { const z = nearest(G.zs, w.x, w.y, 60, o => [o.x, o.y], o => !o.layer && o.hp > 0); w.cd = Math.max(0, (w.cd || 0) - dt); w.sw = Math.max(0, (w.sw || 0) - dt); if (z) { w.face = z.x > w.x ? 1 : -1; const e = Math.hypot(z.x - w.x, z.y - w.y) || 1; w.fx = (z.x - w.x) / e; w.fy = (z.y - w.y) / e; if (e < 15 && w.cd <= 0) { w.cd = .95; w.sw = .22; hurtZombie(z, 1 + (G.day / 6 | 0), z.x - w.x, z.y - w.y, 5); G.zs = G.zs.filter(q => q.hp > 0); } } w.moving = 0; return; }
  if (w.mode === 'follow') { if (p.boat || p.layer || G.home) return; const d = mtWalk(w, p.x - p.fx * 14, p.y - p.fy * 10, Math.hypot(p.x - w.x, p.y - w.y) > 50 ? 66 : 48, dt, 5); if (d > 240 || w.stuck > 3 && d > 40) { w.x = p.x - p.fx * 12; w.y = p.y - p.fy * 9; w.best = null; w.stuck = 0; } if (d < 60) w.best = null; }
}
// people the dead can go for: whoever is standing next to you
const meetHumans = a => { const w = MT.w; if (MT.g === G && w && G.x.meet?.st === 'task' && (w.mode === 'hold' || w.mode === 'follow') && w.hp > 0) a.push(w); };
function meetLost(o) { if (!o || o !== MT.w && o !== MT.r) return false; burst(o.x, o.y - 6, '#c0392b', 12, 30); G.x.lost = (G.x.lost || 0) + 1; mtGrpOff(true); toast(`${o.name} is gone. You were close`); mtClear(); autosave(); return true; }
// ---- the action button ----
function meetContext() {
  const m = G.x.meet, p = G.p; if (!m || MT.g !== G || p.layer || p.boat || coopGuest()) return null; const w = MT.w, T = mtT(m);
  if (m.st === 'foe') { const z = MT.foes.find(z => z.mt?.beg && Math.hypot(z.x - p.x, z.y - p.y) < 26); return z ? { t: `Decide about ${m.nm}`, fn: () => mtBeg(z) } : null; }
  if ((m.st === 'come' || m.st === 'back') && w && mtNear(w, 22)) return { t: `Talk to ${m.nm}`, fn: () => m.st === 'come' ? mtAsk() : mtEnd() };
  if (m.st !== 'task' || !T) return null; const at = m.to ? Math.hypot(m.to[0] - p.x, m.to[1] - p.y) : 1e9;
  if (T.kind === 'bring' && w && mtNear(w, 18)) return { t: has(T.items) ? `Give ${m.nm} ${costTxt(T.items)}` : `Talk to ${m.nm}`, fn: () => mtWaiting(m, T) };
  if (T.kind === 'find' && at < 16) return m.clear ? { t: `Look for the ${m.thing}`, fn: () => { if (m.bad !== 'rob') toast(`You found the ${m.thing}`); burst(m.to[0], m.to[1], '#ffd24a', 12, 30); mtDone(); } } : null;
  if (T.kind === 'dig' && at < 17) return { t: 'Dig here', fn: () => { burst(m.to[0], m.to[1], '#8a4e2b', 18, 34); sfx(180, .3, 'square', .05, -60); mtDone(); } };
  if (T.kind === 'parcel' && at < 20) return { t: `Talk to ${m.rn}`, fn: () => mtDone() };
  if (T.kind === 'help' && at < 20 && m.clear) return m.bad === 'rob' || !T.need || has(T.need) ? { t: `Talk to ${m.rn}`, fn: () => mtDone() } : { t: `${m.rn} needs ${costTxt(T.need)}`, fn: () => toast(`Bring ${costTxt(T.need)}`) };
  if (T.kind === 'light') { const q = m.pts.find(q => !q[2] && Math.hypot(q[0] - p.x, q[1] - p.y) < 16); if (q) return { t: 'Light the candle', fn: () => { q[2] = 1; sfx(700, .25, 'sine', .05, 200); burst(q[0], q[1] - 6, '#ffd24a', 8, 18); mtWave(T.types, q[0], q[1], 1 + Math.min(2, G.day / 6 | 0)); autosave(); } }; }
  return null;
}
function mtWaiting(m, T) { if (has(T.items)) { pay(T.items); return mtDone(); } mtSay(m.nm, 'Still waiting', `"${mtF(T.wait || 'Any luck? I can wait. I am good at it by now.', m)}"`, [['I can\'t do it, sorry', mtDropTask], ['Attack them', () => mtFight(m, 1)], ['I\'m working on it', null]], m.lk); }
// ---- the tracking line, the job board and the arrow ----
function meetLine() {
  const m = G.x.meet, T = mtT(m); if (!m || coopGuest() || G.visit) return ''; if (m.st === 'foe') { const l = MT.foes.find(z => z.mt?.lead); return m.duel ? `Fair fight with ${m.nm}` : l?.mt.beg ? `${m.nm} gives up` : l?.mt.flee ? `${m.nm} runs` : `${m.nm} is fighting you`; } if (m.st === 'back') return `${m.nm} is on the way to you`; if (m.st !== 'task' || !T) return '';
  const K = MTK[T.kind], s = m.left > 0 ? ` · ${Math.ceil(m.left)}s` : ''; return mtF(T.line, m) + (T.kind === 'bring' ? ` (${Object.entries(T.items).map(([k, n]) => `${Math.min(n, G.res[k] || 0)}/${n}`).join(', ')})` : K.prog && m.n ? ` ${Math.min(m.got || 0, m.n)}/${m.n}` : '') + s;
}
const meetRow = () => { const m = G.x.meet; return m && (m.st === 'task' || m.st === 'back') && !coopGuest() ? `<div class="rec"><div class="pic"><img src="${url(S.x_board)}" alt=""></div><div><b>${esc(meetLine())}</b><small>You promised ${esc(m.nm)}. Follow the green arrow${m.left > 0 ? '' : '. They wait until tomorrow evening'}</small></div>${m.st === 'task' ? '<button class="btn small" data-md="1">Give up</button>' : ''}</div>` : ''; };
const meetBind = B => { const b = B.querySelector('[data-md]'); if (b) b.onclick = () => { mtDropTask(); refreshPanel(); }; };
function meetMark() { const m = G.x.meet; if (!m || MT.g !== G) return null; if (m.st === 'task') return MTK[mtT(m)?.kind]?.mark(m) || null; if (m.st === 'foe') { const z = MT.foes.find(z => z.mt?.lead) || MT.foes[0]; return z ? [z.x, z.y] : null; } return MT.w ? [MT.w.x, MT.w.y] : null; }
// the arrow at the edge of the screen, but never behind the hotbar and what stands on top of it
let MTBAR = null, MTBART = 0;
function mtBar() { const n = performance.now(); if (MTBAR && n - MTBART < 600) return MTBAR; MTBART = n; const f = cv.getBoundingClientRect(), L = ['hot', 'wpn', 'act'].map(i => $(i)).filter(e => e && !e.hidden).map(e => e.getBoundingClientRect()).filter(r => r.width && r.top - f.top > f.height * .6); return MTBAR = L.length ? { l: Math.min(...L.map(r => r.left)) - f.left, r: Math.max(...L.map(r => r.right)) - f.left, t: Math.min(...L.map(r => r.top)) - f.top } : { l: 0, r: 0, t: 1e9 }; }
function mtArrow(x, y, col) {
  if (!camActive()) return edgeArrow(x, y, col, true);
  const B = mtBar(), M = 14 * SC, w = CAM.fw, h = CAM.fh, [px, py] = camW2S(x, y), under = (sx, sy) => sx > B.l - M && sx < B.r + M && sy > B.t - M * .7;
  let a = Math.atan2(y - G.p.y, x - G.p.x); const ux = Math.cos(a), uy = Math.sin(a), [qx, qy] = camW2S(G.p.x, G.p.y - 6), on = px > M && px < w - M && py > M * 1.7 && py < h - M; if (on && !under(px, py)) return edgeArrow(x, y, col, true);
  let k = on ? Math.hypot(px - qx, py - qy) : Math.min((ux > 0 ? w - M - qx : qx - M) / Math.abs(ux || 1e-6), (uy > 0 ? h - M - qy : qy - M) / Math.abs(uy || 1e-6)); if (!under(qx + ux * k, qy + uy * k)) return edgeArrow(x, y, col, true);
  const [ex, ey] = camS2W(qx + ux * k, B.t - M * .8); arrowAt(ex, ey, a, col); drawNum(Math.round(Math.hypot(x - G.p.x, y - G.p.y) / 8), ex - ux * 12, ey - uy * 12 - 3, col);
}
function meetTop() { if (G.p.layer || G.build || coopGuest()) return; const q = meetMark(), m = G.x.meet; if (!q) return; const d = Math.hypot(q[0] - G.p.x, q[1] - G.p.y); if (m.st === 'task' ? d > 34 : !vis(q[0], q[1], 0)) mtArrow(q[0], q[1] - 12, m.st === 'foe' ? '#ff5a4a' : MTCOL); }
function meetMini(g) { const m = G.x.meet; if (!m || coopGuest()) return; const L = m.st === 'task' && m.pts ? m.pts.filter(q => !q[2]) : [meetMark()]; for (const q of L) { if (!q) continue; const x = q[0] / MMS | 0, y = q[1] / MMS | 0; g.fillStyle = '#1a1224'; g.fillRect(x - 2, y - 2, 5, 5); g.fillStyle = Math.floor(time * 3) % 2 ? (m.st === 'foe' ? '#ff5a4a' : MTCOL) : '#ffffff'; g.fillRect(x - 1, y - 1, 3, 3); } }
const meetSend = (P, o) => { if (MT.g !== G) return; for (const w of [MT.w, MT.r, ...MT.away]) if (w) P.push([w, w.spr === 'hurt' ? 'hurt' : MTLOOK[w.lk][0]]); const q = G.x.meet && meetMark(); if (q && !G.x.qst) o.k = [Math.round(q[0]), Math.round(q[1])]; };
// ================= the fight =================
// They circle, sidestep your swings, show where they will lunge or throw, and get faster when they are hurt. Close to the end they give up, and you decide.
function mtFoe(m, x, y, o) {
  const lk = o.lk ?? m.lk; tintCast('foe' + lk, ...OUTFIT['foe' + lk]); const z = addZombie('foe' + lk, x, y, false, 0, false), D = G.day, big = o.lead ? 1 : .62; let hp = Math.round((9 + D * 1.5 + m.lv * 1.5) * big); z.max = hp; z.kbm = .7; z.dmg = 1 + (D >= 10 ? 1 : 0); z.pack = time;
  const q = z.mt = { st: 'circ', t: .7 + rand() * .5, dir: rand() < .5 ? 1 : -1, dt: 1, step: 0, mad: 0, beg: 0, lk, kit: MTLOOK[lk][3], ...o }, low = Math.max(2, Math.round(hp * .3));
  Object.defineProperty(z, 'hp', { enumerable: true, configurable: true, get: () => hp, set: v => { if (q.fin || v > hp) { hp = v; return; } if (q.beg || q.flee) return; if (v <= low && !q.done) { q.done = 1; if (q.lead) { hp = low; q.beg = 1; q.t = 0; return mtYield(z); } if (rand() < .5) { hp = low; return mtRun(z); } } hp = v; if (!q.mad && hp > 0 && hp < z.max * .6) mtMad(z); } });
  MT.foes.push(z); return z;
}
const MTYELL = ['Right. If that is how it is!', 'That hurt. My turn!', 'You picked the wrong person!', 'I have fought worse than you before breakfast!'];
function mtMad(z) { z.mt.mad = 1; burst(z.x, z.y - 14, '#e5484d', 8, 26); sfx(130, .3, 'sawtooth', .05, 60); if (z.mt.lead) toast(`${z.mt.nm}: "${pickOne(MTYELL)}"`); }
function mtFight(m, mine) {
  const p = G.p, w = MT.w || MT.r || { x: p.x + 20, y: p.y }; if (!MT.w && MT.r) { m.nm = m.rn; m.lk = m.rl; } m.st = 'foe'; m.left = 0; m.dth = G.x.deaths || 0; MT.lost = 0; mtGrpOff(true); MT.foes = []; m.inno = mine && !m.bad && !m.duel ? 1 : 0; const z = mtFoe(m, w.x, w.y, { lead: 1, nm: m.nm }); z.kx = (w.x - p.x) * .5; z.ky = (w.y - p.y) * .5; MT.w = MT.r = null;
  if (m.inno) rep(-1); if (!m.duel) { const t = m.bad === 'rob' ? ['Two knives', `Honest people do not carry two. ${m.nm} smiles at you.`] : m.bad === 'spy' ? ['The face comes off', 'There is another one under it, white and smooth.'] : [`${m.nm} fights back`, 'Step aside when you see the red mark.']; banner(...t); if (m.bad === 'spy') choirHum(); } else banner('A fair fight', `${m.nm} raises both fists. Step aside when you see the red mark.`); sfx(140, .4, 'sawtooth', .06, -30);
}
function mtAmbush(m) { // it was a trap all along
  const p = G.p, T = mtT(m), n = G.day >= 8 ? 2 : 1, purse = Math.min(G.coins, 15 + G.day * 2), near = () => { for (let k = 0; k < 60; k++) { const t = rand() * 6.283, d = 40 + rand() * 36, x = p.x + Math.cos(t) * d, y = p.y + Math.sin(t) * d; if (mtOpen(x, y, { x, y })) return [x, y]; } return [p.x + 20, p.y]; };
  if (!MT.w || !mtNear(MT.w, 120)) { MT.w = null; MT.r = null; MT.w = mtPerson(m, ...near(), 'stay'); }
  mtSay(m.nm, 'Not alone', `"${mtF(T.trap || 'There is no {thing}. There never was. Put the bag down and nobody gets hurt.', m)}"`, [['Come and take it', () => { mtFight(m, 0); for (let i = 0; i < n; i++) mtFoe(m, ...near(), { lk: (m.lk + 4 + i * 3) % MTLOOK.length, nm: 'The other one' }); }], [`Drop your purse (${purse} coins)`, () => { G.coins -= purse; toast('They are gone before the coins stop rolling'); mtClear(true); autosave(); }]], m.lk);
}
function mtFoeTick(m, dt) {
  const p = G.p; MT.foes = MT.foes.filter(z => z.hp > 0 && G.zs.includes(z)); if (!MT.foes.length) { mtClear(); return autosave(); } const lead = MT.foes.find(z => z.mt.lead);
  if (p.layer || p.boat || G.home || !MT.foes.some(z => nearHumans(z.x, z.y, 330))) { MT.lost += dt; if (MT.lost > 9) { G.zs = G.zs.filter(z => !z.mt); toast(m.duel ? `${m.nm}: "I will count that as a win"` : `${m.nm} has lost your trail`); mtClear(); return autosave(); } } else MT.lost = 0;
  if (lead && lead.mt.beg) { const q = lead.mt; q.t += dt; if (q.t > .9 && !q.shown && mtFree() && mtNear(lead, 120) && !G.zs.some(z => !z.layer && z.hp > 0 && !z.wander && !z.mt && Math.hypot(z.x - p.x, z.y - p.y) < 60)) { q.shown = 1; mtBeg(lead); } else if (q.t > 25) { toast(`${m.nm} crawls away while you look elsewhere`); mtRun(lead); } }
}
function mtYield(z) { for (const o of MT.foes) if (o !== z && o.hp > 0) mtRun(o); MT.shots = []; z.kx = z.ky = 0; sfx(300, .4, 'triangle', .05, -140); toast(`${z.mt.nm} drops to one knee`); }
function mtRun(z) { const q = z.mt; if (q.flee) return; q.flee = 1; q.beg = 0; q.t = 0; if (!q.lead) { mtDrop(z.x, z.y, 0, 1); toast(`${q.nm} runs for it`); } }
function mtBeg(z) {
  const m = G.x.meet, q = z.mt, D = mtD(); if (!m || talking) return; const go = () => mtRun(z);
  if (m.duel) { G.zs = G.zs.filter(o => o !== z); MT.foes = []; MT.w = mtPerson(m, z.x, z.y, 'stay'); m.duel = 0; m.st = 'back'; return mtEnd(); }
  const t = m.bad === 'spy' ? 'You can stop. She said that you would be angry. She says that everybody is, at first.' : m.bad === 'rob' ? 'All right, all right! It is only business. I have a system. Had a system.' : m.id === 'feud' ? `${m.who} would have hated this. All of it. Please.` : pickOne(['Please. I only wanted help.', 'Enough. Please. Whatever I did, I am sorry.', 'Why? What did I do?']);
  mtSay(m.nm, 'On one knee, hands open', `"${t}"`, [
    ['Leave what you carry and go', () => { D.spared++; const g = gain({ coins: 6 + m.lv * 3 }), l = mtLoot(m.lv - 1 + (m.bad ? 1 : 0), 1); if (m.inno) rep(-1); toast([g, l].filter(Boolean).join(', ')); go(); }],
    ['Finish it', () => { q.beg = 0; q.fin = 1; hurtZombie(z, 9999, z.x - G.p.x, z.y - G.p.y, 4); G.zs = G.zs.filter(o => o.hp > 0); }],
    ['Get up. Go home', () => { D.spared++; if (m.bad || m.id === 'feud') rep(1); if (m.inno) dueIn(2, 'mtNote', ['A note under a stone', `Signed: ${m.nm}`, '"I tell everybody what you did. Then I tell them what you did not do. They always ask about the second part."', 0]); else if (rand() < .6) dueIn(2, 'mtNote', [`${m.nm}, at the gate`, 'Keeps both hands where you can see them', '"I put it down. The other life. Somebody has to be first." They leave this on the post and go.', { coins: 18 + G.day }]); toast(`${m.nm} looks back once, then runs`); go(); }]], m.lk);
}
// somebody died: what it means depends on who they were
function meetKill(z) {
  const q = z.mt; if (!q) return; const m = G.x.meet, D = mtD(); burst(z.x, z.y - 6, '#c0504a', 18, 34); if (!m || !q.lead) { mtDrop(z.x, z.y, (m?.lv || 1) - 1, 1); return; }
  for (const o of MT.foes) if (o !== z && o.hp > 0) mtRun(o);
  if (m.inno) { rep(-2); D.slain++; D.rv.push({ d: G.day + 1, nm: m.nm, lk: (m.lk + 5) % MTLOOK.length }); mtDrop(z.x, z.y, m.lv - 1, 2); banner(`${m.nm} is dead`, 'Nobody made you do it. Somebody will come asking.'); mtCamp(); }
  else { if (m.bad) rep(1); mtDrop(z.x, z.y, m.lv + 1, 3); banner(m.bad === 'spy' ? 'One mask fewer' : m.bad === 'rob' ? 'Good eye' : 'It is over', m.bad === 'spy' ? 'In the coat: a drawing of your fence, with every post counted.' : m.bad === 'rob' ? 'There are three other purses in the bag, and none of them match.' : `Nobody else is going to come for ${m.who || m.nm}.`); }
}
function mtCamp() { for (const c of G.members) if (PPL[c.cid]) pOf(c.cid).b -= 1; const g = G, c = pickOne(G.members); if (c) setTimeout(() => G === g && toast(`${c.name}: "${pickOne(['They asked for help. I saw it. I was at the fence.', 'I am going to pretend that I did not see that. I am bad at pretending.', 'That could have been any of us, the day we met you.', 'We heard. Nobody is hungry tonight.'])}"`), 6500); }
// a day later somebody comes for the one you killed
function mtFeud(m) {
  const c = 30 + G.day * 4, fight = () => { mtFight(m, 0); for (let i = 1; i < m.n; i++) { const s = mtOffscreen(100, 260) || [G.p.x + 40, G.p.y]; mtFoe(m, s[0], s[1], { lk: (m.lk + 3 * i) % MTLOOK.length, nm: 'The other one' }); } banner(`For ${m.who}`, `${m.n === 2 ? 'Two' : 'Three'} of them. They have not slept either.`); };
  mtSay(m.nm, `Came here because of ${m.who}`, `"You are the one with the fence. ${m.who} was going to ask you for help. That is what the note said. So tell me how it went."`, [...(G.coins >= c ? [[`It was wrong. Take this (${c} coins)`, () => { G.coins -= c; rep(1); toast(`${m.nm} takes it without counting. "It isn't enough. It's something."`); mtClear(true); autosave(); }]] : []), ['It went quickly', fight], ['I am sorry', () => { if (rand() < .5) { toast(`${m.nm} looks at you for a long time, and goes home`); mtClear(true); autosave(); } else fight(); }]], m.lk);
}
// ---- how they move ----
function mtSlide(z, vx, vy) { let ok = 0; if (mtOpen(z.x + vx, z.y, z)) { z.x += vx; ok = 1; } if (mtOpen(z.x, z.y + vy, z)) { z.y += vy; ok = 1; } return ok; }
function mtHurt(z, t) { if (t === G.p) { if (G.p.inv > 0) return; hurtPlayer(z.dmg, z); if (G.relics.thorns) hurtZombie(z, 2, z.x - t.x, z.y - t.y, 5); } else if (t.remote) coopBite(z); else if (!(t.inv > 0)) { t.hp -= z.dmg; t.inv = 1; if (t.hp <= 0) humanLost(t); } }
const mtLine = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 7); for (let i = 1; i < n; i++) if (wallAt(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, false, 0)) return false; return true; };
function meetAI(z, dt, humans) {
  const q = z.mt, p = G.p; if (!q || z.layer) return false; const kx = z.kx * Math.min(1, dt * 10), ky = z.ky * Math.min(1, dt * 10); z.kx -= kx; z.ky -= ky; mtSlide(z, kx, ky); q.sw = Math.max(0, (q.sw || 0) - dt);
  if (q.beg) { z.moving = 0; return true; }
  if (q.flee) { q.t += dt; const a = Math.atan2(z.y - p.y, z.x - p.x); mtWalk(z, z.x + Math.cos(a) * 200, z.y + Math.sin(a) * 200, 66, dt); z.best = null; if (q.t > 8 || q.t > 1 && !vis(z.x, z.y, 14)) G.zs = G.zs.filter(o => o !== z); return true; }
  if (z.stun > 0) { q.st = 'circ'; q.t = Math.max(q.t, .5); return false; }
  let t = null, d = 300; for (const h of humans) { if (h.scare || h.an || (h === p ? p.layer || (p.boat ? 1 : 0) : h.layer || 0) !== 0) continue; const e = Math.hypot(h.x - z.x, h.y - z.y) * (h === p ? .75 : 1); if (e < d) { d = e; t = h; } } if (!t) { z.moving = 0; return true; }
  const dx = t.x - z.x, dy = t.y - z.y, D = Math.hypot(dx, dy) || 1, mad = q.mad, sl = (z.slowF || 1) * (z.numb > 0 ? .55 : 1), sp = (mad ? 50 : 41) * sl; q.dt -= dt; q.t -= dt; q.dg = Math.max(0, (q.dg || 0) - dt); z.face = dx > 0 ? 1 : -1; q.fx = dx / D; q.fy = dy / D;
  if (q.step > 0) { q.step -= dt; mtSlide(z, q.sx * 150 * dt, q.sy * 150 * dt); return true; }
  if (q.st === 'wind') { if (q.t <= 0) { if (q.how === 'throw') { MT.shots.push({ x: z.x, y: z.y - 7, vx: q.ax * 125, vy: q.ay * 125, t: 0, z, k: q.kit === 'club' ? 0 : 1 }); q.sw = .2; sfx(420, .1, 'square', .04, -160); q.st = 'circ'; q.t = mad ? .9 + rand() * .5 : 1.5 + rand() * .7; } else { q.st = 'lunge'; q.t = .3; q.hit = 0; q.sw = .3; sfx(260, .12, 'sawtooth', .05, 160); } } return true; }
  if (q.st === 'lunge') { const s = 165 * dt; if (!mtSlide(z, q.ax * s, q.ay * s)) q.t = 0; if (!q.hit) for (const h of humans) { if (h.an || h.scare || (h === p ? p.layer : h.layer || 0)) continue; if (Math.hypot(h.x - z.x, h.y - z.y) < 10) { q.hit = 1; mtHurt(z, h); q.t = 0; z.kx = -q.ax * 14; z.ky = -q.ay * 14; break; } } if (q.t <= 0) { q.st = 'rest'; q.t = q.hit ? .35 : mad ? .55 : .8; } return true; }
  if (q.st === 'rest') { if (q.t <= 0) { q.st = 'circ'; q.t = mad ? .7 + rand() * .5 : 1.2 + rand() * .7; } z.moving = 0; return true; } // out of breath after a miss: your chance
  // sidestep a swing or a shot they can see coming
  if (q.dg <= 0 && t === p) { const swing = p.atk > .1 && D < 34 && (p.fx * -dx + p.fy * -dy) / D > .3, shot = G.shots.some(s => Math.hypot(s.x - z.x, s.y - z.y) < 42); if (swing || shot) { q.dg = mad ? 1.1 : 1.6; if (rand() < (mad ? .6 : .45)) { const s = rand() < .5 ? 1 : -1; q.sx = -dy / D * s - dx / D * .4; q.sy = dx / D * s - dy / D * .4; q.step = .17; burst(z.x, z.y, '#e8e2cc', 4, 14); return true; } } }
  if (q.dt <= 0) { q.dt = 1 + rand() * 1.6; if (rand() < .55) q.dir *= -1; }
  const k = Math.max(-1, Math.min(1, (D - 34) / 14)), a = Math.atan2(dy, dx), e = q.dir * (1 - Math.abs(k) * .6), ux = Math.cos(a) * k - Math.sin(a) * e, uy = Math.sin(a) * k + Math.cos(a) * e, n = Math.hypot(ux, uy) || 1;
  if (D > 75) { mtWalk(z, t.x, t.y, sp * 1.15, dt); z.best = null; } else if (!mtSlide(z, ux / n * sp * dt, uy / n * sp * dt)) q.dir *= -1; z.face = dx > 0 ? 1 : -1;
  if (q.t <= 0 && D < (G.x.meet?.duel ? 52 : 120)) { if (!mtLine(z, t)) { q.t = .4; return true; } q.how = !G.x.meet?.duel && (D > 52 || rand() < .28) ? 'throw' : 'lunge'; q.st = 'wind'; q.t0 = q.t = (mad ? .42 : .58) + (q.how === 'throw' ? .08 : 0); const ahead = q.how === 'throw' && t.moving > 0 ? D / 125 * 22 : 0, tx = t.x + (t.fx || 0) * ahead, ty = t.y + (t.fy || 0) * ahead, l = Math.hypot(tx - z.x, ty - z.y) || 1; q.ax = (tx - z.x) / l; q.ay = (ty - z.y) / l; sfx(880, .08, 'square', .035); }
  return true;
}
function mtShots(dt) {
  const p = G.p; for (const s of MT.shots) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; if (wallAt(s.x, s.y + 6, false, 0)) { s.t = 9; burst(s.x, s.y, '#8d8a99', 4, 18); continue; }
    for (const h of [p, ...G.members, ...coopHumans(), ...questHumans()]) if ((h === p ? p.layer : h.layer || 0) === 0 && Math.hypot(h.x - s.x, h.y - 6 - s.y) < 7) { s.t = 9; mtHurt(s.z, h); break; } } MT.shots = MT.shots.filter(s => s.t < 1.15);
}
// ---- drawing ----
const mtWeapon = (o, k, sw, fx, fy) => drawWeapon({ ...G.p, x: o.x, y: o.y, face: o.face, fx, fy, atk: sw > 0 ? Math.min(.2, sw) : 0, fish: 0, boat: 0, ride: null }, 0, WBY[k]);
function meetDraw(L) {
  if (G.p.layer) return; const bob = Math.floor(time * 2) % 2, m = G.x.meet, T = mtT(m);
  for (const z of G.zs) if (z.type.startsWith('foe') && !z.layer && vis(z.x, z.y)) { const i = +z.type.slice(3) || 0, q = z.mt; tintCast(z.type, ...OUTFIT[z.type]);
    L.push([z.y + .2, () => { if (q && !q.beg && G.x.meet?.duel) return; if (!q?.beg) mtWeapon(z, MTLOOK[i][3], q?.sw || 0, q?.fx || z.face, q?.fy || 0); else { ctx.fillStyle = '#2b2a33'; ctx.fillRect(Math.round(z.x) + 5, Math.round(z.y) - 24, 1, 14); ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(z.x) + 6, Math.round(z.y) - 24 + bob, 7, 5); } }]);
    if (q?.st === 'wind') { L.push([z.y - 30, () => { const k = 1 - Math.max(0, q.t / q.t0), th = q.how === 'throw', len = th ? 84 : 48, h = th ? 2 : 6; ctx.save(); ctx.translate(z.x, z.y - (th ? 5 : 0)); ctx.rotate(Math.atan2(q.ay, q.ax)); ctx.fillStyle = 'rgba(229,72,77,.22)'; ctx.fillRect(6, -h, len, h * 2); ctx.fillStyle = 'rgba(229,72,77,.6)'; ctx.fillRect(6, -h, len * k, h * 2); ctx.restore(); }]); L.push([z.y + 40, () => at('b_ex', z.x - 5, z.y - 33 - Math.floor(time * 14) % 2)]); } }
  if (MT.g !== G || coopGuest()) return;
  for (const w of [MT.w, MT.r, ...MT.away]) if (w && vis(w.x, w.y) && !(w.mode === 'stay' && G.phase !== 'day')) L.push([w.y, () => { if (w.inv > 0 && Math.floor(time * 20) % 2) return; drawPerson(w, w.spr, w.x, w.y); if (w.mode === 'hold') mtWeapon(w, MTLOOK[w.lk][3], w.sw || 0, w.fx || w.face, w.fy || 0); if (w.mode === 'hold' || w.mode === 'follow') lifeBar(w); if (w.mode === 'come' || w.mode === 'wait' || w.mode === 'stay') at(w.mode === 'stay' ? 'b_coin' : 'b_ex', w.x - 5, w.y - 32 - bob); }]);
  for (const s of MT.shots) L.push([s.y + 8, () => { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.t * 18); ctx.fillStyle = '#2b2a33'; ctx.fillRect(-3.5, -1.5, 7, 3); ctx.fillStyle = s.k ? '#e8edf2' : '#a8a4b4'; ctx.fillRect(-2.5, -.5, 5, 1.5); ctx.restore(); }]);
  if (!m || m.st !== 'task' || !T) return; const to = m.to;
  if (to && vis(to[0], to[1], 60)) { const [x, y] = to;
    if (T.kind === 'kill' && T.prop) L.push([y, () => { wPivot(T.prop, x, y); if (T.prop === 'crate') wPivot('barrel', x + 15, y + 2); }]);
    if (T.kind === 'find') L.push([y - 3, () => { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(x - 6, y - 1, 12, 3); if (Math.floor(time * 3) % 3 === 0) { px(x, y - 3, '#ffffff'); px(x - 1, y - 2, '#ffd24a'); px(x + 1, y - 2, '#ffd24a'); } if (m.clear) at('b_ex', x - 5, y - 22 - bob); }]);
    if (T.kind === 'race') L.push([y, () => flagAt(x, y, true)]);
    if (T.kind === 'dig') L.push([y - 8, () => { for (let i = -5; i <= 5; i++) { ctx.fillStyle = '#7a1f24'; ctx.fillRect(x + i, y + i * .7 + 1, 3, 2); ctx.fillRect(x + i, y - i * .7 + 1, 3, 2); } for (let i = -5; i <= 5; i++) { ctx.fillStyle = '#e5484d'; ctx.fillRect(x + i, y + i * .7, 2.5, 1.5); ctx.fillRect(x + i, y - i * .7, 2.5, 1.5); } }]); }
  if (m.pts) for (const q of m.pts) if (vis(q[0], q[1])) L.push([q[1], () => { const x = q[0], y = q[1]; ctx.fillStyle = '#6a6778'; ctx.fillRect(x - 4, y - 2, 9, 3); ctx.fillStyle = '#2b2a33'; ctx.fillRect(x - 2, y - 9, 5, 8); ctx.fillStyle = '#f0e6cc'; ctx.fillRect(x - 1, y - 8, 3, 6); if (q[2]) { px(x, y - 10, '#ff9a2e'); px(x, y - 11 - bob, '#ffd24a'); } else at('b_ex', x - 5, y - 26 - bob); }]);
  if (T.kind === 'bait' && !G.p.boat) L.push([G.p.y + (G.p.fy < -.3 ? .3 : -.3), () => camHero(G.p, () => { const x = Math.round(G.p.x - G.p.face * 6), y = Math.round(G.p.y - 9); ctx.fillStyle = '#2b2a33'; ctx.fillRect(x - 5, y - 5, 10, 10); ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x - 4, y - 4, 8, 8); ctx.fillStyle = '#b08a4e'; ctx.fillRect(x - 4, y - 4, 4, 3); if (rand() < .3) G.parts.push({ x: x + (rand() - .5) * 8, y: y - 5, vx: 0, vy: -9, life: .7, col: '#a8c84a', layer: 0 }); })]);
}
// ================= the strangers themselves =================
MEETS.push(
  { id: 'cart', kind: 'kill', lv: 1, prop: 'crate', bad: 'rob', n: d => 3 + Math.min(4, d / 3 | 0), thing: 'cart', role: 'Lost a cart to a picnic', yes: 'Show me where', line: 'Clear the dead off the cart',
    ask: ['My whole life is on a handcart over there, and {n} of them are standing round it like it is a stall. I sell buttons. They do not even wear buttons.', 'I left my cart for one minute. One. Now {n} of the dead are queueing at it, and I cannot serve them.'], bye: 'No, no, you are right. It is only everything I own.',
    trap: 'You did all the work and I did not even have to push. Now the bag, please. My friend does the pushing.',
    end: { role: 'Pushing a cart', t: 'Every button is still here. I counted. I owe you. The purse, or the box that I have never managed to open?', o: [['The purse', { pay: 1.6, loot: 0 }], ['The box', { pay: .3, loot: 2 }], ['Keep both. Sew something', { pay: 0, loot: 0, rep: 2, note: [2, 'A coat on the gate', 'It has buttons on it, all of them', '"For the one with the fence. It closes properly. Nothing here closes properly any more."', { bandage: 3, coins: 25 }] }]] } },
  { id: 'bigone', kind: 'kill', lv: 3, day: 4, boss: 1, n: () => 3, thing: 'coat', role: 'Has been following one of the dead for a week', yes: 'I\'ll put it down', line: 'Put down the big one in the coat',
    ask: ['There is a big one out there in a green coat. That is my brother\'s coat. My brother is in it. I have had seven chances this week and I waved at every one of them.', 'You see the tall one, over the hill? It used to sing in the kitchen. I need somebody who never heard it sing.'], bye: 'I understand. I say the same thing every morning.',
    end: { role: 'Holding a green coat', t: 'Did it say anything? No. No, of course not. It is a good coat. Would it be strange to wear it?', o: [['Wear it. It is a good coat', { up: 1 }], ['I\'d bury it', { up: 1, say: 'Yes. Somewhere that you can hear a kitchen from.' }], ['It said your name', { loot: 2, say: 'You are a terrible liar. Thank you. Thank you.' }]] } },
  { id: 'soup', kind: 'bring', lv: 0, bad: 'spy', items: { food: 4 }, role: 'A pot, a spoon, no soup', yes: 'I\'ll find you some food', line: 'Bring food for the soup',
    ask: ['I have a pot. I have a spoon. I have hot water and I have been calling it soup for three days. Could you spare 4 food?', 'There are three of us behind that hill, and one of us told the others that I am good at this. 4 food would make it true.'], bye: 'Hot water is fine. It is very clear, for a soup.',
    end: { role: 'Stirring already', t: 'Look at that. It has a colour. Wait, take this for it.', o: [['Take the payment', {}], ['Keep it. Eat', { pay: 0, loot: 0, rep: 2, note: [2, 'A jar on the fence post', 'Still warm', '"It needed salt. We cried in it a bit and then it was fine."', { food: 6, heartfruit: 1 }] }], ['Can I have a bowl?', { pay: .7, say: 'You can have the first one. If you live, we all eat.' }]] } },
  { id: 'raft', kind: 'bring', lv: 1, items: { wood: 10, fiber: 4 }, role: 'Building something with a hole in it', yes: 'I\'ll get you the wood', line: 'Bring wood and fiber for the raft',
    ask: ['I built a raft. Then I built the hole in it. I can fix it, but I would need 10 wood and 4 fiber, and about a week without questions.', 'It floats on the left. If I had 10 wood and 4 fiber it would float on the right as well, and then we could talk about the middle.'], wait: 'It has gone down a bit more on the left.', bye: 'I will just lean the other way.',
    end: { role: 'Hammering', t: 'That is a raft. That is honestly a raft. I found some things when I was looking for nails. Pick a pocket.', o: [['The left pocket', { pay: 1.5, loot: 1 }], ['The right pocket', { pay: .4, loot: 2 }]] } },
  { id: 'bandages', kind: 'bring', lv: 2, day: 3, items: { bandage: 2 }, role: 'Sleeve tied round one arm', yes: 'I\'ll bring you some', line: 'Bring 2 bandages',
    ask: ['It is a scratch from a branch. I know that everybody says a branch. This one was an actual branch. Do you have 2 bandages?', 'Two bandages. One for the arm and one for the other arm. Please don\'t ask how I did the other arm.'], wait: 'Still a branch.', bye: 'It has nearly stopped. That is good or bad, one of the two.',
    end: { role: 'Holding out both arms', t: 'Go on, look at it properly. You want to. Everybody wants to.', o: [['Looks like a branch to me', { say: 'Thank you. I kept the branch, for proof. I am much better now.' }], ['Come and tell me if you get hungry', { loot: 2, pay: .6, say: 'That is the kindest awful thing that anybody ever said to me.' }]] } },
  { id: 'parcel', kind: 'parcel', lv: 2, bad: 'spy', odds: .35, thing: 'parcel', role: 'A parcel under one arm', yes: 'Give it here', line: 'Take the parcel to {to}', no: 'I don\'t carry parcels',
    ask: ['Can you run? I can\'t any more. This has to be with somebody before they give up and leave. Don\'t shake it. Don\'t hold it by the string either.', 'One parcel, one person, not much time. I promised to be there and I stopped to tie my shoe and then I got old.'], bye: 'Then I will walk quickly. It is a sort of running.',
    to: { role: 'Has been looking at the sun for an hour', t: m => m.bad === 'spy' ? 'You brought it. We felt you coming. Give it to me, and she will know your kindness, and also your address.' : 'You came! I had one foot out of the door. There is no door, but I had one foot out of it.',
      o: [['Hand it over', m => m.bad === 'spy' ? { up: 1, rep: 0, say: 'White wax and a white face. It fits perfectly. We will see you soon.' } : { say: 'It is a clock. It still goes. Now there are two of us who know what time it is.' }], ['Open it first', m => m.bad === 'spy' ? { foe: 1 } : { pay: .6, rep: 0, say: 'It was a surprise. Now it is only a clock. Well. It still goes.' }], ['I\'m keeping it', m => m.bad === 'spy' ? { foe: 1 } : { pay: 0, loot: 2, rep: -2, note: [2, 'A small sound in your bag', 'Tick', 'The parcel was a clock. It says ten past four. It is always right about how late it is.', 0] }]] } },
  { id: 'locket', kind: 'find', lv: 2, bad: 'rob', thing: ['locket', 'wedding ring', 'tin whistle', 'glass eye'], role: 'Keeps patting empty pockets', yes: 'I\'ll go and look', line: 'Find the {thing}',
    ask: ['I ran, and when I stopped running I had both my legs and no {thing}. It is back there somewhere. So are they.', 'You would think that I\'d let it go. It is only a {thing}. I have let go of everything else, that is why.'], bye: 'It is only a thing. That is what I would tell somebody else.',
    trap: 'There is no {thing}. Lovely of you to look so hard, though. We almost felt bad. The bag, please.',
    end: { role: 'Trying not to look at your hands', t: 'Did you find it? You can just say no. I practised hearing no on the way here.', o: [['Here it is', {}], ['No. I\'m sorry (keep it)', { pay: 1.2, loot: 0, rep: -2, say: 'No. Yes. That went better in practice.' }], ['Here. And no charge', { pay: 0, loot: 1, rep: 2 }]] } },
  { id: 'behind', kind: 'hold', lv: 3, day: 3, secs: 32, role: 'Running, and pointing back', yes: 'Get behind me', line: 'Keep {nm} alive', go: 'They were not lying',
    ask: ['They are behind me! They have been behind me since breakfast! I will stand, I promise, I will stand, only not on my own!', 'Good, you have a weapon, stand there! No, there! There are more than I said! I have not said how many yet!'], bye: 'Then I will keep running! It is going very well!',
    end: { role: 'Sitting down for the first time today', t: 'Is that all of them? I had names for some of them by the end. Take what I have, it is heavy anyway.', o: [['You did well', {}], ['What did you do to them?', { say: 'I rang a bell. It was a very nice bell. I am not going to tell you where I put it.' }]] } },
  { id: 'pot', kind: 'hunt', lv: 1, n: d => 2 + (d > 7 ? 1 : 0), role: 'A bow with no string', yes: 'I\'ll hunt for you', line: 'Hunt wild animals for {nm}',
    ask: ['I am a hunter. It says so on the hat. But the string went on my bow, and then the hat went as well. Get me {n} animals and I will share what I trapped before.', 'My family has hunted here for forty years, and last night a hen looked me in the eye and I said sorry to it. {n} animals. I will not watch.'], bye: 'The hen will be pleased.',
    end: { role: 'Not looking at the meat', t: 'They look smaller when you did it. Good. Good. Keep the meat, I only had to come home with a story.', o: [['Say that you did it', { say: 'With one shot. In the wind. I am going to be unbearable.' }], ['Try growing corn', { gain: { seed_corn: 3 }, say: 'Here, then. I have been carrying these around like a secret.' }]] } },
  { id: 'fish', kind: 'fish', lv: 1, ok: () => !!G.tools.rod, n: () => 3, role: 'Smells of the sea, looks angry at it', yes: 'Three fish. Easy', line: 'Catch fish for {nm}',
    ask: ['Thirty years I fished here, and since the lamp went out they will not bite for me. For me! Catch 3 and show me that it is personal.', 'I bet a man that there are still fish in this bay. He bet me that there are not. He is dead now but I would like to win. Catch 3.'], bye: 'Of course. Nobody wants to stand between a person and the sea.',
    end: { role: 'Staring at the water', t: 'Three. So it is personal. I called it flat once. Only once. Take this, and never tell it that you know me.', o: [['It misses you', {}], ['It is a bit flat', { pay: 1.3, rep: 0, say: 'Shh! Not here!' }]] } },
  { id: 'race', kind: 'race', lv: 1, role: 'Bouncing on both feet', yes: 'You\'re on', line: 'Beat {nm} to the flag', no: 'I only run when chased',
    ask: ['See that flag? I put it there. Nobody has raced me since the world ended, and I have got so fast, and there is nobody to tell. First one there. Please.', 'I was second in everything at school. Everyone who was first is slower now, if you see what I mean. Race me to the flag.'], bye: 'That is what second place says.',
    end: { role: 'Hands on knees, very happy', t: 'Second! I am second again! Do you know how good that feels? There is a prize. I made one in case I won it.', o: [['Good race', {}], ['You slowed down at the end', { pay: 1.2, say: 'I did not. All right. The flag looked lonely, and I wanted to see somebody get there.' }]] } },
  { id: 'xmark', kind: 'dig', lv: 3, day: 3, bad: 'rob', odds: .4, thing: 'treasure', role: 'Half of a map, held upside down', yes: 'Half each. Lead on', line: 'Walk to the X with {nm}',
    ask: ['I have the half of the map with the X. It took me a year to find out that it was the good half. I need somebody to walk with, and to dig, and to split it with. In that order.', 'There is a box buried close to here. I can\'t dig, with my back. I can\'t fight, with my front. Half of it is yours.'], bye: 'I will ask the dead, then. They have the hands for it.',
    trap: 'And that is a lovely hole. Just your size. You would not believe how often this works. The bag, please.',
    end: { role: 'Kneeling next to an open box', t: 'There is a real box. I made up the box! I mean, I hoped. I always hoped. Half each, that is what we said.', o: [['Half each', { pay: 1.2, loot: 1 }], ['I dug. It\'s all mine', { pay: 2, loot: 2, rep: -2, note: [3, 'A map, torn in half', 'Pushed under the gate', '"This is the half without the X. I kept it, so that I remember the shape of you."', 0] }], ['You keep it. You found it', { pay: 0, loot: 0, rep: 2, note: [3, 'A small box', 'The same one, with less mud on it', '"I bought a boat with my half. This is your half. I told you that I can count."', { coins: 70, mapfrag: 1 }] }]] } },
  { id: 'partner', kind: 'help', lv: 2, day: 3, bad: 'rob', odds: .25, need: { bandage: 1 }, thing: 'partner', role: 'Blood on the shirt, not their own', yes: 'I\'ll go. Stay here', line: 'Bring a bandage to {to}',
    ask: ['They got my partner\'s leg. I pulled and I pulled and then I ran, and I do not want to talk about the running. A bandage, that is all it needs. Please go.', 'We have a rule: whoever can still walk goes for help. I hate that rule. I need somebody with a bandage and more nerve than me.'], bye: 'Then I will go back. I should have gone back already.',
    trap: 'The leg? The leg is fine. It is the oldest one there is, and people still bring a bandage. Leave the bag next to it.',
    to: { role: 'One leg stretched out, very still', t: 'You came because of a stranger? It is only a scratch. Don\'t look so closely. It is only a scratch.', o: [['Bandage it', { take: { bandage: 1 }, up: 1 }], ['That\'s a bite. You both should know', { take: { bandage: 1 }, rep: 2, pay: .6, note: [2, 'Two people at the gate', 'One of them is leaning on the other', '"It was a rat. A big one. You were right to scare us. We are still scared, so we brought you this."', { coins: 30, bandage: 2 }] }], ['Take the bandage. I was never here', { take: { bandage: 1 }, pay: 0, loot: 0, rep: 2 }]] } },
  { id: 'sack', kind: 'bait', lv: 3, day: 3, secs: 38, thing: 'sack', role: 'Holding a wet sack at arm\'s length', yes: 'Give me the sack', line: 'Carry the sack', go: 'Something is wrong with this sack',
    ask: ['Hold this for me. Just hold it. If anybody comes, keep walking. If anybody dead comes, walk faster. I have to go through there and they can all smell it.', 'I need the dead to look at you and not at me, for as long as it takes to be brave. Take the sack. Don\'t breathe through your nose.'], bye: 'Nobody ever wants the sack.',
    end: { role: 'Clean hands, wide smile', t: 'You still have it! I got through. I got my things. You can put it down now. You can put it down anywhere, really.', o: [['What is in it?', { say: 'Cheese. My mother\'s. We were never close to the neighbours either.' }], ['I\'m keeping the sack', { pay: 1.3, gain: { food: 3 }, say: 'You are the first person who ever said that.' }]] } },
  { id: 'candles', kind: 'light', lv: 2, bad: 'spy', n: () => 3, role: 'Pockets full of candle ends', yes: 'I\'ll light them', line: 'Light the candles',
    ask: ['Every year I light a candle for each of them, where they fell. My knees stopped at the first one. There are {n} left. It should be somebody\'s job.', 'There are {n} candles out there and it is nearly their day. The dead come to look when you light one. I like to think that they remember what it is for.'], bye: 'They have waited for a year. They are very good at it.',
    end: { role: 'Counting lights in the distance', t: m => m.bad === 'spy' ? 'All of them in a line. You can see them from the water, you know. She will find the way so easily now.' : 'I can see all of them from here. That one was the loud one. You would have liked the loud one.', o: [['Tell me about them', m => m.bad === 'spy' ? { rep: 0, say: 'There is nothing to tell. They are all still with us. They hum the low part.' } : { rep: 2, say: 'The loud one could whistle with a full mouth. The others put up with it. That was the whole trick.' }], ['Who is she?', { foe: 1 }, m => m.bad === 'spy'], ['Good night, then', {}]] } }
);
ACH.push(['meet1', 'Somebody asked', 'Help a stranger who runs up to you', () => (G.x.meetD?.done || 0) >= 1], ['meet10', 'The one with the fence', 'Help 10 strangers', () => (G.x.meetD?.done || 0) >= 10], ['mercy', 'Get up. Go home', 'Spare 3 people who gave up', () => (G.x.meetD?.spared || 0) >= 3]);
// ---- for tests: start(id, bad) puts that stranger next to you, done() ends the task the normal way, fail() lets the time run out ----
XT.meet = { list: () => MEETS.map(t => t.id), kinds: () => Object.keys(MTK), tpl: id => MEETS.find(t => t.id === id), start: (id, bad) => { if (G.x.meet) XT.meet.clear(); const m = mtMake(id); if (!m) return false; m.bad = bad ?? ''; m.hint = pickOne(MTHINT[m.bad || 'ok']); return mtSend(m, true); }, send: id => mtSend(mtMake(id)),
  state: () => G.x.meet && { ...G.x.meet, line: meetLine(), mark: meetMark(), w: MT.w && [MT.w.x | 0, MT.w.y | 0, MT.w.mode], r: MT.r && [MT.r.x | 0, MT.r.y | 0], foes: MT.foes.map(z => ({ hp: z.hp, max: z.max, st: z.mt.st, mad: z.mt.mad, beg: z.mt.beg, flee: z.mt.flee || 0, lead: z.mt.lead || 0, x: z.x, y: z.y })), grp: MT.grp ? alive(MT.grp).length : -1 },
  done: () => mtDone(), fail: () => { const m = G.x.meet; if (m?.left > 0 && m.k === 'parcel') m.left = .01; else if (m?.st === 'task') mtFail(); }, clear: () => { G.zs = G.zs.filter(z => !z.mt); mtGrpOff(); mtClear(); MT.away = []; }, foes: () => MT.foes, group: () => MT.grp || [], mt: () => MT, data: () => mtD(), can: () => mtCan(), busy: () => mtBusy(), timer: v => { if (v != null) MT.t = v; return MT.t; }, feud: (n = 'Nell') => mtSend({ id: 'feud', k: 'feud', nm: freeName(), who: n, lk: 3, st: 'come', lv: 2, bad: '', n: 2, dth: G.x.deaths || 0, hint: '' }, true), drop: mtDropTask, tick: dt => meetTick(dt) };
