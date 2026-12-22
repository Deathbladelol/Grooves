// ================= islands: biomes, beacons, landmarks, the signal fire =================
const BIOME = {
  palm: { 5: ['#c6e06a', '#b4d25a'], 4: ['#f8e4ae', '#ead08c'] },
  frost: { 5: ['#eef3fa', '#dce6f2'], 4: ['#e2e9f1', '#ccd8e5'], 3: ['#b9c8d8'] },
  iron: { 5: ['#7a7380', '#6a6370'], 4: ['#8f857c', '#7c7269'], 3: ['#5e5650'] },
  jungle: { 5: ['#7fae45', '#5f9e3a'] },
  reef: { 5: ['#c9cf8a', '#b5bb76'], 4: ['#efdaa0', '#dcc283'] },
  light: { 5: ['#9aa38c', '#868f78'], 4: ['#d9d1b4', '#c4bc9e'] },
};
for (const k in BIOME) for (const t in BIOME[k]) BIOME[k][t] = BIOME[k][t].map(hex);
const LAVA = [], LAVA_C = ['#ff6a2e', '#ff9a2e', '#ffd24a', '#5b2a1a', '#8a3030'].map(hex);
function lavaAt(x, y, pad = 0) { for (const l of LAVA) { const dx = (x - l.x) / (l.r + pad), dy = (y - l.y) / ((l.r + pad) * .7); const q = dx * dx + dy * dy; if (q < 1) return q; } return -1; }
function biomeCol(kind, t, r, X, Y) {
  const b = BIOME[kind]; if (!b) return null;
  if (kind === 'iron' && t >= 4) { const q = lavaAt(X, Y); if (q >= 0) return q > .72 ? (r < .5 ? LAVA_C[3] : LAVA_C[4]) : r < .12 ? LAVA_C[2] : r < .55 ? LAVA_C[0] : LAVA_C[1]; }
  const c = b[t]; if (!c) return null;
  return c.length > 1 && r < .22 ? c[1] : c[0];
}
// camp buildings
const BOARD = { x: O.x + 10, y: O.y + 126 }, STASH = { x: O.x + 50, y: O.y + 113 }, WORK = { x: O.x + 110, y: O.y + 152 };
let PYRE = { x: O.x + 30, y: O.y + 200 };
const XB = []; // extra solid rectangles
const xBlock = (x, y) => { for (const b of XB) if (x > b[0] && x < b[2] && y > b[1] && y < b[3] && (!b[4] || b[4]())) return true; return false; };
const BEACON_COST = { palm: { coconut: 8, wood: 15, fiber: 8 }, frost: { ice: 8, wood: 20, scrap: 4 }, iron: { obsidian: 8, stone: 20, scrap: 6 }, jungle: { glyph: 6, wood: 15, fiber: 10 }, reef: { brass: 6, wood: 20, scrap: 6 }, light: { lily: 6, wood: 15, scrap: 8 } };
const PERK = { palm: 'Each morning the palms give +2 food', frost: '+1 max heart from the frost spirits', iron: 'Volcano forge: every weapon hits +1 harder', jungle: 'Ruin magic: crops grow 50% faster',
  reef: 'Salvagers bring +8 coins each morning', light: 'Your own light reaches 40% further at night' };
const TRIAL = { palm: ['Tide Trial', 'Crab-walkers swarm up the beach. Keep the beacon standing for 45 seconds!'], frost: ['Blizzard Watch', 'A blizzard howls in. Hold off the frost-dead for 50 seconds!'],
  iron: ['Eruption', 'The volcano wakes! Dodge the lava bombs and survive 45 seconds!'], jungle: ['Glyph Puzzle', 'Watch the glyph stones light up, then touch them in the same order. Three rounds.'],
  reef: ['The Drowned Captain', 'The captain of the ghost fleet rises from the reef. Defeat him!'], light: ['Haunted Lamp', 'The ghosts come for the lamp. Keep it burning for 60 seconds!'] };
const SIGNAL_COST = { wood: 60, stone: 30, scrap: 15, coins: 100 };
const costTxt = c => Object.entries(c).map(([k, n]) => k === 'token' ? `${n} Lucky Tide token${n > 1 ? 's' : ''}` : `${n} ${iname(k).toLowerCase()}`).join(', ');
function worldReady() {
  RS0 = rs; const R = seeded(4242), outer = ISLES.slice(1);
  const land = (x, y) => tAt(x, y) >= 4;
  const clearAround = (x, y, rad) => {
    for (let i = NODES0.length - 1; i >= 0; i--) { const n = NODES0[i]; if (Math.abs(n.x - x) < rad && Math.abs(n.y - y) < rad) NODES0.splice(i, 1); }
    for (let i = props.length - 1; i >= 0; i--) { const o = props[i]; if (o.k !== 'lighthouse' && Math.abs(o.x - x) < rad && Math.abs(o.y - y) < rad) { propGrid.remove(o); props.splice(i, 1); } }
  };
  for (const s of outer) {
    if (s.lh) s.bc = { x: s.lh.x, y: s.lh.y + 4 };
    else for (let k = 0; k < 800; k++) { const a = R() * 6.283, d = 40 + R() * 220, x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d);
      if ([[0, 0], [-26, -14], [26, -14], [-26, 14], [26, 14], [0, -24], [0, 24]].every(([dx, dy]) => land(x + dx, y + dy))) { s.bc = { x, y }; break; } }
    if (!s.bc) s.bc = { x: s.x, y: s.y };
    const B = s.bc; clearAround(B.x, B.y, s.kind === 'jungle' ? 52 : 34);
    XB.push([B.x - 7, B.y - 5, B.x + 7, B.y + 2]);
    s.deco = [];
    const ring = (n, rad, spr, a0 = 0) => { for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.283, x = Math.round(B.x + Math.cos(a) * rad), y = Math.round(B.y + Math.sin(a) * rad * .75); if (land(x, y)) s.deco.push([spr, x, y]); } };
    if (s.kind === 'palm') ring(4, 26, 'x_tiki', .4);
    if (s.kind === 'frost') ring(6, 30, 'x_spire', .2);
    if (s.kind === 'reef') ring(3, 34, 'wreck', 1);
    if (s.kind === 'light') ring(5, 34, 'x_grave', .5);
    if (s.kind === 'jungle') { s.pillars = []; for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + .785, x = Math.round(B.x + Math.cos(a) * 40), y = Math.round(B.y + Math.sin(a) * 30); s.pillars.push({ x, y }); XB.push([x - 4, y - 4, x + 4, y + 2]); } }
    for (const [spr, x, y] of s.deco) if (spr !== 'wreck') XB.push([x - 3, y - 3, x + 3, y + 2]);
    // the island's own resource
    const nk = Object.keys(NODEX).find(k => NODEX[k].isle === s.kind);
    for (let k = 0, n = 0; k < 3000 && n < 46; k++) { const a = R() * 6.283, d = R() * 840, x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d);
      if (land(x, y) && land(x, y + 8) && land(x - 6, y) && land(x + 6, y) && Math.hypot(x - B.x, y - B.y) > 60 && !NODES0.some(o => Math.abs(o.x - x) < 12 && Math.abs(o.y - y) < 12)) { NODES0.push({ k: nk, x, y }); n++; } }
    if (s.kind === 'iron') for (let k = 0, n = 0; k < 2000 && n < 20; k++) { const a = R() * 6.283, d = 80 + R() * 640, x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d), r = 9 + R() * 13 | 0;
      if (land(x - r, y) && land(x + r, y) && land(x, y - r) && land(x, y + r) && Math.hypot(x - B.x, y - B.y) > 70 && !LAVA.some(l => Math.hypot(l.x - x, l.y - y) < l.r + r + 12)) { LAVA.push({ x, y, r }); n++;
        for (let i = NODES0.length - 1; i >= 0; i--) { const o = NODES0[i]; if (lavaAt(o.x, o.y, 8) >= 0) NODES0.splice(i, 1); } } }
  }
  postsGen(R, land, clearAround);
  for (const n of NODES0) if (n.k === 'tree') { const t = TSKIN[kindAt(n.x, n.y)]; if (t) n.sk = t[0]; }
  // the signal fire site: on the sand next to the dock
  for (let k = 0; k < 400; k++) { const x = DOCK.x0 - 22 - (k % 20) * 3, y = DOCK.y0 - 4 + (k / 20 | 0) * 3;
    if ([[0, 0], [-10, -6], [10, -6], [-10, 3], [10, 3]].every(([dx, dy]) => tAt(x + dx, y + dy) >= 4) && y > CAMP.y1 + 10) { PYRE = { x, y }; break; } }
  XB.push([PYRE.x - 7, PYRE.y - 5, PYRE.x + 7, PYRE.y + 2, () => G && G.x && G.x.signal]);
  XB.push([BOARD.x - 6, BOARD.y - 3, BOARD.x + 6, BOARD.y + 1], [STASH.x - 7, STASH.y - 5, STASH.x + 7, STASH.y + 1, () => G && G.x && G.x.stash], [WORK.x - 14, WORK.y - 9, WORK.x + 14, WORK.y + 1, () => G && G.x && G.x.work]);
}
const isleType = (kind, n) => ({ palm: n % 2 ? 'crab' : 'walker', frost: n % 4 === 0 ? 'bloater' : 'frost', iron: n % 2 ? 'magma' : 'walker', jungle: n % 2 ? 'creeper' : 'walker', reef: n % 3 ? 'sailor' : 'drowned', light: n % 2 ? 'ghost' : 'walker' })[kind] || 'walker';
const litCount = () => G.x ? Object.keys(G.x.beacons).length : 0;
const lit = kind => { const i = ISLES.findIndex(s => s.kind === kind); return !!(G.x && G.x.beacons[i]); };

// ---- beacon trials ----
function startTrial(i) {
  const s = ISLES[i], cost = BEACON_COST[s.kind];
  if (G.x.trial) return toast('Finish the trial you started first');
  if (s.kind === 'light' && G.phase === 'day') return toast('The ghosts only come at night. Come back after dark to relight the lamp');
  if (!has(cost)) return toast(`To light this beacon you need ${costTxt(cost)}`);
  pay(cost);
  const [title, d] = TRIAL[s.kind];
  G.x.trial = { i, kind: s.kind, t: 0, dur: { palm: 45, frost: 50, iron: 45, light: 60 }[s.kind] || 0, hp: 24, max: 24, spawnT: 1.5, cost };
  if (s.kind === 'jungle') Object.assign(G.x.trial, { round: 0, seq: [], step: 0, show: 0, showT: 0, lit: [] });
  if (s.kind === 'reef') { const B = s.bc; for (let k = 0; k < 40; k++) { const a = rand() * 6.28, x = B.x + Math.cos(a) * 70, y = B.y + Math.sin(a) * 50; if (tAt(x, y) >= 3) { const z = addZombie('captain', x, y, false, 0, false); z.trial = 1; G.x.trial.cap = z; G.x.boss = z; break; } } }
  banner(title, d); sfx(110, .5, 'sawtooth', .05, -40); G.shake = .3;
  if (s.kind === 'jungle') trialPuzzleNext();
}
function trialPuzzleNext() {
  const tr = G.x.trial; tr.round++; tr.seq = []; const n = 2 + tr.round;
  for (let k = 0; k < n; k++) tr.seq.push(rand() * 4 | 0);
  tr.step = 0; tr.show = 1; tr.showT = -.6; tr.lit = [];
  toast(`Round ${tr.round} of 3: watch the stones…`);
}
function touchPillar(k) {
  const tr = G.x.trial; if (!tr || tr.show) return;
  if (tr.seq[tr.step] === k) { tr.lit.push(k); tr.step++; sfx(500 + tr.step * 120, .12, 'triangle', .05); burst(ISLES[tr.i].pillars[k].x, ISLES[tr.i].pillars[k].y - 8, '#7fe0f0', 8, 20);
    if (tr.step >= tr.seq.length) { if (tr.round >= 3) return trialWin(); jingle(); trialPuzzleNext(); } }
  else { sfx(120, .3, 'sawtooth', .06, -40); G.shake = .2; toast('Wrong stone! The vines wake up…'); const B = ISLES[tr.i].bc;
    for (let q = 0; q < 3; q++) { const a = rand() * 6.28, z = addZombie('creeper', B.x + Math.cos(a) * 60, B.y + Math.sin(a) * 45, false, 0, false); z.trial = 1; z.awake = 1; }
    tr.step = 0; tr.lit = []; tr.show = 1; tr.showT = -1.2; }
}
function trialSpawn(type, rad) {
  const B = ISLES[G.x.trial.i].bc;
  for (let k = 0; k < 30; k++) { const a = rand() * 6.28, d = rad * (.8 + rand() * .4), x = B.x + Math.cos(a) * d, y = B.y + Math.sin(a) * d * .8; if (tAt(x, y) >= 3) { const z = addZombie(type, x, y, false, 0, false); z.trial = 1; z.ai = true; return z; } }
}
function updateTrial(dt) {
  const tr = G.x.trial; if (!tr) return; const s = ISLES[tr.i], B = s.bc, p = G.p;
  tr.t += dt;
  if (p.layer !== 0 || p.boat || Math.hypot(p.x - B.x, p.y - B.y) > 300) return trialFail('You left the beacon. The trial is lost');
  if (tr.hp <= 0) return trialFail('The beacon was smashed!');
  tr.spawnT -= dt;
  if (tr.kind === 'palm' && tr.spawnT <= 0) { tr.spawnT = .9; trialSpawn('crab', 130); }
  if (tr.kind === 'frost' && tr.spawnT <= 0) { tr.spawnT = 1.5; trialSpawn(rand() < .2 ? 'bloater' : 'frost', 120); }
  if (tr.kind === 'light' && tr.spawnT <= 0) { tr.spawnT = 1.3; trialSpawn(rand() < .7 ? 'ghost' : 'walker', 120); }
  if (tr.kind === 'iron') {
    if (tr.spawnT <= 0) { tr.spawnT = 2.4; trialSpawn('magma', 110); }
    tr.bombT = (tr.bombT || 0) - dt;
    if (tr.bombT <= 0) { tr.bombT = .55; const near = rand() < .5, x = near ? p.x + (rand() - .5) * 50 : B.x + (rand() - .5) * 180, y = near ? p.y + (rand() - .5) * 40 : B.y + (rand() - .5) * 140; tele(x, y, 14, 1.1, 'lava'); }
  }
  if (tr.kind === 'jungle' && tr.show) { tr.showT += dt; const k = Math.floor(tr.showT / .7); if (tr.showT >= 0 && k >= tr.seq.length) { tr.show = 0; toast('Your turn: touch the stones in the same order'); } }
  if (tr.dur && tr.t >= tr.dur) trialWin();
}
function trialEnd() { for (const z of G.zs) if (z.trial && z.hp > 0) { z.hp = 0; burst(z.x, z.y - 5, '#fff6c2', 6, 25); } G.zs = G.zs.filter(z => z.hp > 0); if (G.x.boss && G.x.boss.trial) G.x.boss = null; G.x.trial = null; }
function trialFail(msg) { const tr = G.x.trial, back = {}; for (const [k, n] of Object.entries(tr.cost)) back[k] = Math.floor(n / 2); trialEnd(); gain(back); toast(msg + '. Half your materials were saved'); sfx(140, .4, 'sawtooth', .05, -60); }
function trialWin() {
  const tr = G.x.trial, s = ISLES[tr.i]; trialEnd();
  G.x.beacons[tr.i] = G.day; const n = litCount();
  if (s.kind === 'frost' && !G.x.frostHeart) { G.x.frostHeart = 1; G.p.max++; G.p.hp = G.p.max; }
  G.res.coins += 30; jingle(); setTimeout(jingle, 420); G.shake = .3;
  for (let k = 0; k < 4; k++) burst(s.bc.x, s.bc.y - 14, ['#ffd24a', '#ff9a2e', '#ffffff', '#e5484d'][k], 14, 50);
  banner(`${s.name} beacon is lit!`, `${n} of 6 beacons burn. ${PERK[s.kind]}.` + (n === 6 ? ' All six are lit: build the signal fire by the dock at Harbor Isle!' : ''));
  setTimeout(() => G && running && rollLoot('gold'), 2600);
  beaconLit(s.kind); autosave();
}
// telegraphed blasts: lava bombs, boss slams
function tele(x, y, r, dur, kind, dmg = 1, from) { (G.x.tele = G.x.tele || []).push({ x, y, r, t: 0, dur, kind, dmg, from }); }
function updateTele(dt) {
  const p = G.p; if (!G.x.tele) return;
  for (const o of G.x.tele) { o.t += dt; if (o.t < o.dur || o.done) continue; o.done = 1;
    if (o.kind === 'lava') { burst(o.x, o.y, '#ff9a2e', 14, 40); burst(o.x, o.y, '#ffd24a', 6, 30); }
    else { burst(o.x, o.y, '#9cc47f', 10, 40); burst(o.x, o.y, '#6a6778', 12, 50); }
    if (Math.hypot(p.x - o.x, p.y - o.y) < o.r + 4 && p.layer === 0) { hurtPlayer(o.dmg, null); const d = Math.hypot(p.x - o.x, p.y - o.y) || 1; p.x += (p.x - o.x) / d * 6; p.y += (p.y - o.y) / d * 6; }
    for (const z of G.zs) if (z !== o.from && !z.boss && z.layer === 0 && Math.hypot(z.x - o.x, z.y - o.y) < o.r + 4) hurtZombie(z, 2, z.x - o.x, z.y - o.y, 4, 10);
    for (const m of G.members) if (Math.hypot(m.x - o.x, m.y - o.y) < o.r) { m.hp -= 1; dmgNum(m.x, m.y - 14, 1, '#ff8a8a'); }
    if (o.kind === 'slam') wallGrid.query(o.x - o.r, o.y - o.r, o.x + o.r, o.y + o.r, w => { const [mx, my] = wallMid(w); if (Math.hypot(mx - o.x, my - o.y) < o.r) w.hp = Math.max(0, w.hp - 50); });
    if (Math.abs(o.x - p.x) < 200 && Math.abs(o.y - p.y) < 160) { G.shake = .25; sfx(60, .35, 'sawtooth', .08, -30); }
    G.members = G.members.filter(m => m.hp > 0);
  }
  G.x.tele = G.x.tele.filter(o => !o.done); G.zs = G.zs.filter(z => z.hp > 0);
}

// ---- signal fire, last night and rescue ----
function signalContext() {
  const n = litCount();
  if (n < 6) return { t: `Signal fire site: light all 6 beacons first (${n}/6)`, fn: () => toast('Light a beacon on each outer island. Each one has a landmark trial.') };
  if (!G.x.signal) return { t: `Build the signal fire (${costTxt(SIGNAL_COST)})`, fn: () => { if (!has(SIGNAL_COST)) return toast(`You need ${costTxt(SIGNAL_COST)}`); pay(SIGNAL_COST); G.x.signal = 1; burst(PYRE.x, PYRE.y - 6, '#e8a865', 16, 40); jingle(); toast('The signal fire is built. Light it in daylight to call for rescue, then survive the last night'); autosave(); } };
  if (G.x.won) return relight();
  if (G.x.final) return { t: 'The signal fire roars', fn: () => toast('Hold out until dawn!') };
  if (G.phase !== 'day') return { t: 'Light the signal fire in daylight', fn: () => toast('Wait for morning') };
  return { t: 'Light the signal fire (starts the last night!)', fn: () => { G.x.final = 1; G.x.nightPick = 'final'; G.t = Math.max(G.t, G.dayLen - 8); banner('The signal fire burns!', 'Every dead thing on the sea saw that. Survive the last night and the rescue ship will come at dawn.'); sfx(90, .8, 'sawtooth', .06, -30); G.shake = .4; autosave(); } };
}
function startRescue() { G.x.ship = { t: 0 }; banner('A ship on the horizon!', 'They saw your signal. Rescue is here.'); }
function updateShip(dt) {
  const sh = G.x.ship; if (!sh) return; sh.t += dt;
  if (sh.t > 9 && !sh.shown) { sh.shown = 1; finale(); }
}
const shipPos = sh => { const k = Math.min(1, sh.t / 8), e = 1 - (1 - k) * (1 - k); return { x: DOCK.x1 + 40 + (1 - e) * 160, y: DOCK.y1 + 18 + (1 - e) * 220 }; };
function showVictory() {
  const x = G.x; x.won = x.won || x.wonWas || G.day; endSeen(x.ending || 'stay'); paused = true;
  const st = [['Days survived', G.day - 1], ['Zombies defeated', G.kills], ['Bosses beaten', x.bossKills || 0], ['Survivors in camp', G.members.length], ['Beacons lit', litCount() + ' / 6'], ['Times you fell', x.deaths || 0]];
  $('winstats').innerHTML = st.map(([a, b]) => `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join('');
  $('win').hidden = false; $('wincont').focus(); autosave();
}

// ---- drawing ----
function xDrawWorld(L) {
  dayDraw(L); questDraw(L); meetDraw(L); harborDraw(L); luckyDraw(L); afterDraw(L); friendsDraw(L); drawDog(L); drawMate(L); drawRanch(L); drawHerd(L); wkDraw(L); lootDraw(L); choirDraw(L); spearDraw(L); postsDraw(L); hitDraw(L); storyDraw(L); templeDraw(L); shyDraw(L); if (flagged().length && vis(HFLAG.x, HFLAG.y)) L.push([HFLAG.y, () => flagAt(HFLAG.x, HFLAG.y, true)]);
  const p = G.p, f = Math.floor(time * 6) % 2, bob = Math.floor(time * 2) % 2, night = G.phase !== 'day';
  for (let i = 1; i < ISLES.length; i++) { const s = ISLES[i], B = s.bc; if (!B || !vis(B.x, B.y, 80)) continue;
    for (const [spr, x, y] of s.deco) L.push([y, () => at(spr, x, y)]);
    if (s.pillars) s.pillars.forEach((q, k) => L.push([q.y, () => { const tr = G.x.trial, showing = tr && tr.kind === 'jungle' && tr.show && tr.showT >= 0 && tr.seq[Math.floor(tr.showT / .7)] === k && (tr.showT % .7) < .5;
      at(showing ? 'x_pillarHi' : tr && tr.kind === 'jungle' && tr.lit.includes(k) || G.x.beacons[i] ? 'x_pillarOn' : 'x_pillar', q.x, q.y); }]));
    if (s.lh) continue;
    L.push([B.y, () => { if (wPivot('beacon_' + s.kind, B.x, B.y)) { if (G.x.beacons[i]) wPivot('bigflame', B.x, B.y - 15.5); return; } at('x_beacon', B.x, B.y); if (G.x.beacons[i]) { at('flame' + f, B.x - 3, B.y - 19); at('flame' + (1 - f), B.x - 1, B.y - 17); } }]);
  }
  for (const l of LAVA) if (vis(l.x, l.y, 30)) for (let k = 0; k < 2; k++) { const h = hash(l.x + k * 7, Math.floor(time * 3 + k * 1.7)); if (h < .5) L.push([l.y - 40, () => px(l.x + (h - .25) * l.r * 2.4, l.y + (hash(k, l.y) - .5) * l.r, '#ffd24a')]); }
  if (vis(O.x + 60, O.y + 120, 120)) {
    L.push([BOARD.y, () => { at('x_board', BOARD.x, BOARD.y); }]);
    L.push([STASH.y, () => G.x.stash ? at(G.x.stash > 1 ? 'x_stash2' : 'x_stash', STASH.x, STASH.y) : site(STASH.x, STASH.y, 14, 7)]);
    L.push([WORK.y, () => G.x.work ? (at('x_workshop', WORK.x, WORK.y), WART && WART.workshop || at('flame' + f, WORK.x - 11, WORK.y - 9)) : site(WORK.x, WORK.y, 28, 12)]);
    const h = G.x.hut || 1;
    if (h >= 2) L.push([O.y + 105, () => { if (WART && WART.hut2) { if (rand() < .08) G.parts.push({ x: O.x + 30, y: O.y + 59, vx: 3 + rand() * 4, vy: -14, life: .9, col: '#d9d4b4', layer: 0 }); return; } ctx.fillStyle = '#2b2a33'; ctx.fillRect(O.x + 27, O.y + 60, 7, 11); ctx.fillStyle = '#8d8a99'; ctx.fillRect(O.x + 28, O.y + 61, 5, 10); ctx.fillStyle = '#b0adbb'; ctx.fillRect(O.x + 28, O.y + 61, 5, 2);
      ctx.fillStyle = '#2b2a33'; ctx.fillRect(O.x + 7, O.y + 54, 1, 18); ctx.fillStyle = h >= 3 ? '#ffd24a' : '#e5484d'; ctx.fillRect(O.x + 8, O.y + 54 + (f ? 1 : 0), 6, 3); ctx.fillRect(O.x + 8, O.y + 57, 4 + f, 1);
      if (h >= 3) { ctx.fillStyle = '#6a6778'; ctx.fillRect(O.x + 3, O.y + 101, 36, 3); ctx.fillStyle = '#b0adbb'; for (let x = 4; x < 38; x += 5) ctx.fillRect(O.x + x, O.y + 101, 3, 1); at('torch', O.x + 41, O.y + 103); }
      if (rand() < .08) G.parts.push({ x: O.x + 30, y: O.y + 59, vx: 3 + rand() * 4, vy: -14, life: .9, col: '#d9d4b4', layer: 0 }); }]);
  }
  if (vis(PYRE.x, PYRE.y, 60)) L.push([PYRE.y, () => { if (!G.x.signal) { site(PYRE.x, PYRE.y, 22, 8); if (litCount() < 6) return; } else at('x_pyre', PYRE.x, PYRE.y);
    if (G.x.final || G.x.won) { for (let k = 0; k < 3; k++) at('flame' + ((f + k) % 2), PYRE.x - 9 + k * 6, PYRE.y - 13 - (k === 1 ? 4 : 0)); if (rand() < .3) G.parts.push({ x: PYRE.x + (rand() - .5) * 10, y: PYRE.y - 18, vx: (rand() - .5) * 6, vy: -30, life: .7, col: rand() < .5 ? '#ffd24a' : '#ff9a2e', layer: 0 }); } }]);
  if (G.x.ship) { const q = shipPos(G.x.ship); if (vis(q.x, q.y, 80)) L.push([q.y + 100, () => { at('x_ship', q.x, q.y + Math.round(Math.sin(time * 2) * 1)); px(q.x - 34, q.y - 1, '#eef9fb'); px(q.x + 33, q.y - 1, '#eef9fb'); }]); }
}
function site(x, y, w, h) { ctx.strokeStyle = Math.floor(time * 2) % 2 ? 'rgba(255,255,255,.75)' : 'rgba(43,42,51,.6)'; ctx.setLineDash([2, 2]); ctx.strokeRect(Math.round(x - w / 2) + .5, Math.round(y - h) + .5, w, h); ctx.setLineDash([]); }
