// ================= nights: special nights, new dead, bosses, camp roles =================
Object.assign(ZT, {
  climber: { hp: 2, spd: 13, dmg: 1, coin: 2 }, burrower: { hp: 3, spd: 11, dmg: 1, coin: 3 }, spitter: { hp: 4, spd: 8, dmg: 1, coin: 4 },
  frost: { hp: 3, spd: 10, dmg: 1, coin: 2 }, magma: { hp: 4, spd: 9, dmg: 1, coin: 3 }, creeper: { hp: 3, spd: 12, dmg: 1, coin: 3 }, sailor: { hp: 3, spd: 16, dmg: 1, coin: 3 },
  ghost: { hp: 2, spd: 12, dmg: 1, coin: 3 }, stalker: { hp: 4, spd: 12, dmg: 1, coin: 5 }, crab: { hp: 1, spd: 21, dmg: 1, coin: 1 },
  king: { hp: 70, spd: 10, dmg: 2, coin: 60 }, hive: { hp: 60, spd: 7, dmg: 2, coin: 60 }, captain: { hp: 36, spd: 13, dmg: 2, coin: 40 },
});
const ZNAME = { walker: 'walkers', drowned: 'drowned', bloater: 'bloaters', climber: 'climbers', burrower: 'burrowers', spitter: 'spitters', frost: 'frost-dead', magma: 'magma-dead', creeper: 'vine creepers', sailor: 'drowned sailors', ghost: 'ghosts', crab: 'crab-walkers', stalker: 'Pale Choir stalkers' };
const BOSSN = { king: 'The Drowned King', hive: 'The Hive Mother', captain: 'The Drowned Captain' };
LCOL.ghost = '150,220,255'; LCOL.acid = '190,240,90';
function zInit(z) {
  const t = z.type;
  if (['spitter', 'burrower', 'creeper', 'king', 'hive', 'captain', 'stalker'].includes(t)) z.ai = true;
  if (t === 'stalker') { z.cdL = 1.5 + rand(); z.wob = rand() * 6; }
  if (t === 'ghost') z.ghost = true;
  if (t === 'shield') z.sh = 4;
  if (BOSSN[t]) { z.boss = true; z.kbm = .12; const d = G.day; z.hp = z.max = ZT[t].hp + d * (t === 'captain' ? 3 : 7); z.cdA = 4; z.cdB = 7; }
  else z.max = z.hp;
  if (G.x && G.x.night === 'blood' && z.night) { z.spd *= 1.25; z.coin *= 2; }
}
function nightType(type) {
  const d = G.day, r = rand(), p = G.p;
  if (p.layer === 0 && G.isle > 0 && isleAt(p.x, p.y) === G.isle && rand() < .55) return isleType(ISLES[G.isle].kind, rand() * 4 | 0 || 1);
  const sz = seasonZombie(); if (sz) return sz;
  if (d >= 5 && r < .1) return 'spitter';
  if (d >= 3 && r >= .1 && r < .18 && G.phase !== 'day') return 'stalker';
  if (d >= 4 && r > .9) return 'burrower';
  if (d >= 3 && r > .7 && r < (G.x.night === 'blood' ? .9 : .82)) return 'climber';
  if (G.x.night === 'siege' && r < .5) return 'drowned';
  return type;
}
function pickNight() {
  const d = G.day, r = rand();
  if ((G.x.final || G.x.nightPick === 'final') && !G.x.won && !G.x.fin) return 'final';
  if (d >= 4 && r < .14) return 'siege';
  if (d >= 3 && r < .3) return 'blood';
  if (d >= 2 && r < .52) return 'fog';
  return 'normal';
}
const NIGHTS = { fog: ['A thick fog rolls in', 'Your lights reach less far tonight, and the dead come close before you see them.'], blood: ['Blood moon rising', 'The dead are faster and hungrier tonight, but drop double coins.'],
  siege: ['Siege from the sea', 'Tonight they all come out of the water south of camp. Man the shore!'], final: ['The last night', 'Everything the sea holds is coming for your fire. Survive until dawn.'] };
const bossTonight = () => G.day % 5 === 0 || G.x.night === 'final';
function xDusk() {
  G.x.nightPick = pickNight(); const n = NIGHTS[G.x.nightPick], boss = G.day % 5 === 0 && G.x.nightPick !== 'final';
  if (n || boss) banner(boss ? `Night ${G.day}: a great one stirs` : n[0], (n ? n[1] + ' ' : '') + (boss ? `${G.day % 10 === 0 ? BOSSN.hive : BOSSN.king} will rise tonight.` : ''));
  else toast('Dusk is coming. Head back to camp!');
}
function xNightStart() {
  const x = G.x; x.night = x.nightPick || pickNight(); x.nightPick = null; x.bossSpawned = 0; x.nightMax = 150 + seasonNight();
  if (x.night === 'blood') G.queue = Math.round(G.queue * 1.5);
  if (x.night === 'siege') G.queue = Math.round(G.queue * 1.25);
  if (x.night === 'final') { G.queue = Math.round(G.queue * 1.6) + 16; x.nightMax = 300; }
  if (bossTonight()) x.nightMax = Math.max(x.nightMax, 240);
  repNight(); G.queue = Math.round(G.queue * harborWave()); G.waveTotal = G.queue; choirNight(); raidNight(); dayNight(); breakNight();
  if (x.night !== 'normal' && !G.p.layer) toast(NIGHTS[x.night][0] + '!');
}
const xNightBusy = () => !!(G.x.boss && G.x.boss.hp > 0 && !G.x.boss.trial) || (G.x.night === 'final' && G.x.bossSpawned < 2) || (bossTonight() && !G.x.bossSpawned && G.nightT < 30);
function xDawn() {
  const x = G.x; x.nightsOk = (x.nightsOk || 0) + 1; const wasFinal = x.night === 'final'; x.night = 'normal'; choirDawn(); postDawn(); setTimeout(() => gainXP(Math.min(40, 10 + G.day * 2)), 1800);
  for (const z of G.zs) if (z.boss && !z.trial) z.hp = 0;
  if (x.boss && !x.boss.trial) x.boss = null;
  if (wasFinal && !x.won) setTimeout(startRescue, 1500);
}
function spawnBoss(type) {
  const p = G.p, cx = p.layer === 0 ? p.x : FIRE.x, cy = p.layer === 0 ? p.y : FIRE.y; let z = null;
  for (let i = 0; i < 120 && !z; i++) { const a = rand() * 6.28, d = 110 + rand() * 60, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; if (tAt(x, y) >= 1 && tAt(x, y) <= 3) z = addZombie(type, x, y, false, 0, true); }
  if (!z) z = addZombie(type, cx + 120, cy, false, 0, true);
  G.x.boss = z; G.x.bossSpawned++; banner(BOSSN[type], type === 'king' ? 'Watch for the ring before he slams the ground.' : 'She spits acid from afar and calls burrowers up through the ground.');
  sfx(55, 1.2, 'sawtooth', .08, -20); G.shake = .5;
}
function spawnBurrower() {
  const p = G.p, near = p.layer === 0 && Math.hypot(p.x - FIRE.x, p.y - FIRE.y) > 300, cx = near ? p.x : FIRE.x, cy = near ? p.y : FIRE.y;
  for (let i = 0; i < 60; i++) { const a = rand() * 6.28, d = 160 + rand() * 60, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    if (tAt(x, y) >= 4) { const z = addZombie('burrower', x, y, false, 0, true); z.under = 1; z.tx = cx + (rand() - .5) * 30; z.ty = cy + (rand() - .5) * 20; return z; } }
  return addZombie('walker', cx + 150, cy, false, 0, true);
}
function spawnSiege(type) {
  for (let i = 0; i < 80; i++) { const x = FIRE.x + (rand() - .5) * 360, y = DOCK.y1 + 30 + rand() * 120; if (tAt(x, y) <= 1) return addZombie(type, x, y, false, 0, true); }
  return addZombie(type, FIRE.x, DOCK.y1 + 80, false, 0, true);
}
function startHop(z, vx, vy) {
  const n = Math.hypot(vx, vy) || 1; let tx = z.x + vx / n * 16, ty = z.y + vy / n * 16;
  for (let k = 16; k < 30 && wallAt(tx, ty, false, 0); k += 3) { tx = z.x + vx / n * k; ty = z.y + vy / n * k; }
  z.climbT = 0; z.hop = { t: 0, x0: z.x, y0: z.y, x1: tx, y1: ty }; z.ai = true;
}
// special movement: returns true when it moved the zombie itself
function zAI(z, dt, humans, far) {
  const p = G.p;
  if (z.type === 'stalker') return stalkerAI(z, dt, humans);
  if (z.hop) { const h = z.hop; h.t += dt / .6; const k = Math.min(1, h.t); z.x = h.x0 + (h.x1 - h.x0) * k; z.y = h.y0 + (h.y1 - h.y0) * k; z.hy = Math.sin(k * Math.PI) * 10; if (k >= 1) { z.hop = null; z.hy = 0; z.ai = z.type !== 'climber' || !!z.trial; } return true; }
  if (z.under > 0) {
    const dx = z.tx - z.x, dy = z.ty - z.y, d = Math.hypot(dx, dy); const sp = 16 * dt;
    if (d > 4) { z.x += dx / d * sp; z.y += dy / d * sp; if (rand() < dt * 10 && Math.abs(z.x - p.x) < 300) G.parts.push({ x: z.x + (rand() - .5) * 6, y: z.y, vx: (rand() - .5) * 20, vy: -18, life: .4, col: '#8a4e2b', layer: 0 }); }
    if (d <= 6 || humans.some(h => (h === p ? p.layer : 0) === 0 && Math.hypot(h.x - z.x, h.y - z.y) < 14)) { z.under = 0; burst(z.x, z.y - 3, '#8a4e2b', 14, 40); burst(z.x, z.y - 3, '#c09a6a', 6, 30); if (Math.abs(z.x - p.x) < 180 && Math.abs(z.y - p.y) < 140) { G.shake = .15; sfx(90, .25, 'sawtooth', .06, -40); toast('A burrower bursts out of the ground!'); } z.ai = false; }
    return true;
  }
  if (z.type === 'creeper' && !z.awake) { if (Math.hypot(p.x - z.x, p.y - z.y) < 34 && p.layer === 0) { z.awake = 1; z.pounce = 1.1; burst(z.x, z.y - 6, '#3d8a43', 10, 30); sfx(300, .12, 'sawtooth', .05, -200); } return true; }
  if (z.type === 'creeper') { if (z.pounce > 0) { z.pounce -= dt; z.spd = 30; } else z.spd = 12; return false; }
  if (z.trial && !z.boss) { // trial zombies go for the beacon when no one is close
    const tr = G.x.trial; if (!tr) return false; const B = ISLES[tr.i].bc;
    if (humans.some(h => Math.hypot(h.x - z.x, h.y - z.y) < 46)) return false;
    const dx = B.x - z.x, dy = B.y - 2 - z.y, d = Math.hypot(dx, dy);
    if (d > 9) { const sp = z.spd * dt; z.x += dx / d * sp + z.kx * Math.min(1, dt * 10); z.y += dy / d * sp + z.ky * Math.min(1, dt * 10); z.kx *= .8; z.ky *= .8; z.face = dx > 0 ? 1 : -1; }
    else if (z.cd <= 0) { z.cd = 1.2; tr.hp -= z.dmg; burst(B.x, B.y - 6, '#c9803f', 4, 20); sfx(90, .08, 'square', .04, -30); }
    z.wob += 0; return true;
  }
  if (z.type === 'spitter' || z.type === 'hive') {
    const range = z.type === 'hive' ? 110 : 86; let tgt = null, td = 160;
    for (const h of humans) { if ((h === p ? p.layer : 0) !== 0) continue; const d = Math.hypot(h.x - z.x, h.y - z.y); if (d < td) { td = d; tgt = h; } }
    if (!tgt) { const b = nearest(G.builds, z.x, z.y, 150, o => [o.x + 8, o.y + 8], o => o.layer === 0 && (o.kind === 'tower' || o.kind === 'cannon' || o.kind === 'bonfire')); if (b) { tgt = { x: b.x + 8, y: b.y + 10, b }; td = Math.hypot(tgt.x - z.x, tgt.y - z.y); } }
    if (z.type === 'hive') { z.cdB -= dt; if (z.cdB <= 0) { z.cdB = 9; for (let k = 0; k < 2; k++) { const a = rand() * 6.28, q = addZombie('burrower', z.x + Math.cos(a) * 40, z.y + Math.sin(a) * 30, false, 0, true); q.under = 1; q.tx = p.x; q.ty = p.y; } toast('The Hive Mother calls her burrowers!'); } }
    if (tgt && td < range) {
      z.cdA -= dt; z.face = tgt.x > z.x ? 1 : -1;
      if (td < range * .55) { const d = td || 1; const nx = z.x - (tgt.x - z.x) / d * z.spd * .6 * dt, ny = z.y - (tgt.y - z.y) / d * z.spd * .6 * dt; if (!wallAt(nx, ny, false, 0) && tAt(nx, ny) >= 1) { z.x = nx; z.y = ny; } }
      if (z.cdA <= 0) { z.cdA = z.type === 'hive' ? 3.4 : 2.4; const n = z.type === 'hive' ? 5 : 1;
        for (let k = 0; k < n; k++) { const sx = tgt.x + (n > 1 ? (rand() - .5) * 60 : 0), sy = tgt.y + (n > 1 ? (rand() - .5) * 40 : 0); (G.x.acid = G.x.acid || []).push({ x0: z.x, y0: z.y - 10, x1: sx, y1: sy, t: z.type === 'spitter' && V2READY && V2.spitter_attack ? -.375 : 0, dur: .8 + k * .08 }); }
        if (V2READY && V2[z.type + '_attack']) { z._adx = tgt.x - z.x; z._ady = tgt.y - z.y; v2play(z, z.type + '_attack'); }
        if (Math.abs(z.x - p.x) < 220 && Math.abs(z.y - p.y) < 180) sfx(400, .15, 'sawtooth', .04, -300); }
      const kd = Math.min(1, dt * 10); z.x += z.kx * kd; z.y += z.ky * kd; z.kx -= z.kx * kd; z.ky -= z.ky * kd;
      return true;
    }
    return false;
  }
  if (z.type === 'king' || z.type === 'captain') {
    if (z.wind > 0) { z.wind -= dt; if (z.wind <= 0) { if (z.type === 'king') tele(z.x, z.y - 2, 36, .01, 'slam', 2, z); } return true; }
    if (z.dash > 0) { z.dash -= dt; const sp = 120 * dt; const nx = z.x + z.dx * sp, ny = z.y + z.dy * sp; if (tAt(nx, ny) >= 1 && !wallAt(nx, ny, false, 0)) { z.x = nx; z.y = ny; } if (rand() < .5) burst(z.x, z.y - 6, '#b84545', 2, 10); return true; }
    z.cdA -= dt; z.cdB -= dt; const d = Math.hypot(p.x - z.x, p.y - z.y);
    if (z.cdA <= 0 && d < 120 && p.layer === 0) {
      if (z.type === 'king') { z.cdA = 5.5; z.wind = 1.1; tele(z.x, z.y - 2, 36, 1.1, 'slamwarn', 0, z); sfx(70, .4, 'sawtooth', .05, 40); }
      else { z.cdA = 4.2; z.dash = .45; z.dx = (p.x - z.x) / (d || 1); z.dy = (p.y - z.y) / (d || 1); sfx(300, .2, 'sawtooth', .05, -200); }
      return true;
    }
    if (z.cdB <= 0) { z.cdB = z.type === 'king' ? 11 : 12;
      for (let k = 0; k < (z.type === 'king' ? 3 : 2); k++) { const a = rand() * 6.28, q = addZombie(z.type === 'king' ? 'drowned' : 'sailor', z.x + Math.cos(a) * 30, z.y + Math.sin(a) * 22, false, 0, z.night); q.trial = z.trial; if (q.trial) q.ai = true; burst(q.x, q.y - 4, '#6cc3e0', 8, 25); }
      toast(z.type === 'king' ? 'The Drowned King calls the drowned!' : 'The captain calls his crew!'); }
    return false;
  }
  return false;
}
function updateAcid(dt) {
  const p = G.p; if (!G.x.acid) return;
  for (const a of G.x.acid) { a.t += dt; if (a.t < a.dur || a.done) continue; a.done = 1;
    if (Math.abs(a.x1 - p.x) < 260) burst(a.x1, a.y1, '#bfe05a', 8, 22);
    if (p.layer === 0 && Math.hypot(p.x - a.x1, p.y - a.y1) < 9) hurtPlayer(1, { type: 'spitter' });
    for (const m of G.members) if (Math.hypot(m.x - a.x1, m.y - a.y1) < 8 && !(m.inv > 0)) { m.hp--; m.inv = 1; dmgNum(m.x, m.y - 14, 1, '#bfe05a'); }
    buildGrid.query(a.x1 - 4, a.y1 - 4, a.x1 + 4, a.y1 + 4, b => { if (b.layer === 0 && inR(b, a.x1, a.y1 + 2)) { b.hp -= 4; dmgNum(b.x + b.w / 2, b.y - 6, 4, '#bfe05a'); } });
    const w = wallAt(a.x1, a.y1, false, 0); if (w) w.hp = Math.max(0, w.hp - 2);
  }
  G.x.acid = G.x.acid.filter(a => !a.done);
  const dead = G.members.filter(m => m.hp <= 0); for (const m of dead) toast(`${m.name} was killed by acid`); G.members = G.members.filter(m => m.hp > 0);
}
function updateNight(dt) {
  const x = G.x;
  if (G.phase === 'night' && x.night === 'final' && G.p.layer && x.bossSpawned < 2 && G.nightT > 25 && x.upTold !== G.day) { x.upTold = G.day; toast('Something is waiting above. This night will not end down here'); }
  if (G.phase === 'night' && bossTonight() && !G.p.layer) {
    if (x.night === 'final') { if (x.bossSpawned === 0 && G.nightT > 20) spawnBoss('king'); if (x.bossSpawned === 1 && G.nightT > 90 && !(x.boss && x.boss.hp > 0)) spawnBoss('hive'); }
    else if (!x.bossSpawned && G.nightT > 25) spawnBoss(G.day % 10 === 0 ? 'hive' : 'king');
  }
  if (x.boss && x.boss.hp <= 0) x.boss = null;
}

// ---- camp members' jobs ----
function xMember(mb, dt, tx, ty, act) {
  const night = G.phase !== 'day', p = G.p, hut = G.x.hut || 1;
  mb.max = hut >= 3 ? 6 : 4; const mp = memberPlan(mb, dt); if (mp) return mp; const cp = crPlan(mb, dt); if (cp) return cp;
  if (mb.role === 'medic') {
    mb.ht = (mb.ht || 0) - dt;
    const hurt = [p, ...G.members].filter(h => h.hp < h.max && (h !== p || p.layer === 0) && Math.hypot(h.x - FIRE.x, h.y - FIRE.y) < 170);
    const h = hurt.sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    if (h) { const d = Math.hypot(h.x - mb.x, h.y - mb.y); if (d > 10) return [h.x + 6, h.y + 2, null];
      if (mb.ht <= 0) return [mb.x, mb.y, () => { mb.ht = 6; h.hp = Math.min(h.max, h.hp + 1); burst(h.x, h.y - 10, '#ff8fb1', 6, 15); dmgNum(h.x, h.y - 16, 1, '#7dff8a', '+'); if (h === p) sfx(800, .1, 'triangle', .04, 200); }]; }
    if (night) return [FIRE.x - 10, FIRE.y + 10, null];
    return null;
  }
  if (mb.role === 'builder' && night) {
    let w = null; const ok = s => s.hp < s.max && G.res[wallMat(s)] > 0 && !G.zs.some(z => z.layer === 0 && Math.abs(z.x - s.x) < 26 && Math.abs(z.y - s.y) < 26);
    wallGrid.query(FIRE.x - 160, FIRE.y - 160, FIRE.x + 160, FIRE.y + 160, s => { if (ok(s) && (!w || s.hp / s.max < w.hp / w.max)) w = s; });
    if (w) { const wx = w.x + w.w / 2, wy = w.y + w.h + 3; if (Math.hypot(wx - mb.x, wy - mb.y) < 5 && mb.cd <= 0) return [wx, wy, () => { mb.cd = 2.2; G.res[wallMat(w)]--; w.hp = Math.min(w.max, w.hp + wallFix(w)); burst(wx, wy - 4, '#e8a865', 4); }]; return [wx, wy, null]; }
  }
  if (mb.role === 'builder' && !night && G.res.stone > 0) {
    let w = null; wallGrid.query(FIRE.x - 300, FIRE.y - 300, FIRE.x + 300, FIRE.y + 300, s => { if (s.hp < s.max && s.kind === 'stone' && (!w || s.hp / s.max < w.hp / w.max)) w = s; });
    if (w && !act && tx === mb.tx) { const wx = w.x + w.w / 2, wy = w.y + w.h + 3; if (Math.hypot(wx - mb.x, wy - mb.y) < 5 && mb.cd <= 0) return [wx, wy, () => { mb.cd = 2.5; G.res.stone--; w.hp = Math.min(w.max, w.hp + wallFix(w)); burst(wx, wy - 4, '#b0adbb', 4); }]; return [wx, wy, null]; }
  }
  if (mb.role === 'guard' && night && act === null) {
    const z = nearest(G.zs, mb.x, mb.y, 60, o => [o.x, o.y], o => o.layer === 0 && !o.under && Math.hypot(o.x - FIRE.x, o.y - FIRE.y) < 200);
    if (z && Math.hypot(z.x - mb.x, z.y - mb.y) < 10 && mb.cd <= 0) return [z.x, z.y, () => { mb.cd = .8; hurtZombie(z, 1 + (hut >= 3 ? 1 : 0) + (lit('iron') ? 1 : 0), z.x - mb.x, z.y - mb.y, 5); G.zs = G.zs.filter(q => q.hp > 0); }];
  }
  return null;
}

// ---- getting hurt, falling ----
function hurtPlayer(d, z) {
  const p = G.p; if (p.inv > 0 || G.visit || G.x.dead) return false; if (G.x.grab && z === G.x.grab.z) return false;
  d = armSoak(d, z); if (d <= 0) return false;
  p.hp -= d; p.inv = 1 + perkN('tough') * .35; G.x.hurtT = .4; G.x.lastHurt = time;
  if (G.build) { stopBuild(); toast('You are under attack!'); }
  G.shake = .22; sfx(120, .2, 'sawtooth', .07, -60); burst(p.x, p.y - 6, '#e5484d', 6, 30); dmgNum(p.x, p.y - 18, d, '#ff5a5f');
  const warm = G.x.buffs?.warm > 0 || armSet('frost');
  if (z && z.type === 'frost' && !warm) { p.slow = 1.8; toast('Frozen! You slow down'); }
  if (z && z.type === 'spitter' && !warm) p.slow = Math.max(p.slow || 0, .6);
  if (p.hp <= 0) { gameOver(); return true; }
  return false;
}
const SAFE = new Set(['raft', 'sail', 'heartfruit', 'whetstone', 'gapple', 'mapfrag']);
function xDeath() {
  const p = G.p, x = G.x; if (x.dead) return; if (coopGuest()) { coopDown(); return; } x.dead = 1; x.deaths = (x.deaths || 0) + 1;
  const lost = [], bag = [];
  for (let i = 0; i < INV; i++) { const q = G.inv[i]; if (!q) continue; if (WBY[q.id] && !WBY[q.id].stackable) continue; if (q.id.startsWith('sc_') || q.id.startsWith('bp_') || SAFE.has(q.id) || TOOLS.some(t => t.id === q.id)) continue;
    const n = Math.floor(q.n / 3); if (n > 0) { q.n -= n; bag.push({ id: q.id, n }); } }
  for (const it of bag) { const l = lost.find(o => o.id === it.id); if (l) l.n += it.n; else lost.push({ ...it }); }
  const cl = Math.floor(G.coins * .1); G.coins -= cl;
  if (bag.length) { G.bags.push({ x: p.x, y: p.y + 3, layer: p.layer, items: bag, grave: 1 }); x.grave = { x: p.x, y: p.y, layer: p.layer }; }
  let walls = 0; for (const w of G.walls) if (w.layer === 0 && Math.hypot(w.x - FIRE.x, w.y - FIRE.y) < 260 && w.hp > 0) { w.hp = Math.max(0, Math.floor(w.hp * .85)); walls++; }
  for (const b of G.builds) b.hp = Math.max(1, Math.floor(b.hp * .9));
  const left = null;
  if (x.trial) trialEnd();
  const wasNight = G.phase !== 'day';
  const lines = [`You fell on ${wasNight ? 'night' : 'day'} ${G.day}. Your camp dragged you back to the fire.`,
    lost.length ? `A third of your supplies spilled where you fell: ${lost.map(o => `${o.n} ${iname(o.id).toLowerCase()}`).join(', ')}. Find the bag with the skull to get them back.` : 'You carried nothing worth losing.',
    cl ? `${cl} coins are gone.` : '', walls ? 'The dead battered the camp walls while you were down.' : '', left ? `${left.name} lost hope and left the camp.` : '', wasNight ? 'You wake at dawn.' : ''].filter(Boolean);
  $('deadtext').textContent = lines.join(' ');
  $('dead').hidden = false; paused = true; $('wake').focus();
  x.wasNight = wasNight;
}
function wakeUp() {
  const p = G.p, x = G.x; x.dead = 0; $('dead').hidden = true; paused = false;
  p.layer = 0; p.boat = 0; p.x = HUTDOOR.x + 6; p.y = HUTDOOR.y + 10; p.hp = Math.max(1, Math.ceil(p.max / 2)); p.inv = 2; p.slow = 0; stopBuild();
  if (x.wasNight) { G.zs = G.zs.filter(z => !z.night); G.queue = 0; x.boss = null; if (x.night === 'final') { x.final = 0; toast('The last night was lost. Rebuild and light the signal fire again'); } x.night = 'normal'; G.phase = 'dawn'; G.dawn = 0; G.day++; }
  else G.zs = G.zs.filter(z => Math.hypot(z.x - p.x, z.y - p.y) > 120 || z.wander);
  G.p.fish = 0; hudUpdate(); autosave();
}

// the Shadow Stalker: drifts after you like the other dead, then lunges across a short gap
function stalkerAI(z, dt, humans) {
  const p = G.p; z.cdL -= dt; if (z.held) return true; choirWatch(z);
  if (z.lunge > 0) {
    z.lunge -= dt; const sp = 92 * dt, nx = z.x + z.ldx * sp, ny = z.y + z.ldy * sp;
    if (z.layer === 1 ? !cSolidPx(nx, ny) : (tAt(nx, ny) >= 1 && !wallAt(nx, ny, false, 0))) { z.x = nx; z.y = ny; } else z.lunge = 0;
    if (!z.bit && p.layer === z.layer && Math.hypot(p.x - z.x, p.y - z.y) < 8 && p.inv <= 0) { z.bit = 1; if (choirSeize(z)) return true; if (hurtPlayer(z.dmg, z)) return true; }
    return true;
  }
  if (z.stun > 0) return false;
  let tgt = null, td = 60; for (const h of humans) { if ((h === p ? p.layer : h.layer || 0) !== z.layer || (h === p && choirMasked())) continue; const d = Math.hypot(h.x - z.x, h.y - z.y); if (d < td) { td = d; tgt = h; } }
  if (choirMasked()) { if (tgt) return false; z.wob += dt; const nx = z.x + Math.cos(z.wob * .7) * 5 * dt; if (tAt(nx, z.y) >= 1) z.x = nx; return true; }
  if (tgt === p && td > 12 && td < 34 && z.cdL <= 0) {
    z.cdL = 2.6 + rand(); z.lunge = .38; z.bit = 0; z.ldx = (p.x - z.x) / td; z.ldy = (p.y - z.y) / td; v2play(z, 'stalker_lunge');
    if (Math.abs(z.x - p.x) < 200 && Math.abs(z.y - p.y) < 160) sfx(220, .18, 'sawtooth', .05, -160);
    return true;
  }
  return false;
}
