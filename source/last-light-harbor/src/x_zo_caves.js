// ================= what lives in the caves: spiders, bats, glow slimes, lost miners, geodes, and a Brood Mother in every den =================
Object.assign(ZT, { lurker: { hp: 3, spd: 26, dmg: 1, coin: 3 }, gloombat: { hp: 1, spd: 40, dmg: 1, coin: 1 }, glowslime: { hp: 4, spd: 17, dmg: 1, coin: 2 }, miner: { hp: 5, spd: 13, dmg: 1, coin: 4 }, geode: { hp: 15, spd: 9, dmg: 2, coin: 10 }, brood: { hp: 34, spd: 15, dmg: 2, coin: 40 } });
Object.assign(ZNAME, { lurker: 'cave spiders', gloombat: 'gloom bats', glowslime: 'glow slimes', miner: 'lost miners', geode: 'geodes' }); BOSSN.brood = 'The Brood Mother';
Object.assign(CAST, { lurker: 1, gloombat: 1, glowslime: 1, miner: 1, geode: 1, brood: 1 });
Object.assign(FXD, { lurker: 'shade', brood: 'shade', gloombat: 'goo', glowslime: 'water', miner: 'dirt', geode: 'ice' }); FXGONE.glowslime = FXGONE.geode = 1;
const CAVEM = { lurker: 1, gloombat: 1, glowslime: 1, miner: 1, geode: 1, brood: 1 };
var WEBS = [], DENS = [], CAVT = 6, CAVD = 0;
// ---- dens: one under each island, a round room full of silk ----
function denGen() {
  DENS = []; ISLES.forEach((s, i) => { const bx = (i ? s.x : FIRE.x) / CS, by = (i ? s.y : FIRE.y) / CS; let P = null;
    for (let k = 0; k < 500 && !P; k++) { const a = hash(k + i * 77, 31) * 6.283, d = 95 + (k % 25) * 5, tx = Math.round((bx + Math.cos(a) * d) / CT), ty = Math.round((by + Math.sin(a) * d) / CT); if (tx < 12 || ty < 12 || tx > CW - 13 || ty > CH - 13) continue; if (TEMP && Math.abs(tx - TEMP.tx) < 26 && Math.abs(ty - TEMP.ty) < 22) continue; P = [tx, ty]; }
    if (!P) return; const [tx, ty] = P; for (let v = -7; v <= 7; v++) for (let u = -9; u <= 9; u++) if (u * u / 81 + v * v / 49 < 1 + hash(tx + u, ty + v) * .12) { const n = (ty + v) * CW + tx + u; CAVE[n] = CAVE0[n] = 0; }
    DENS.push({ i, x: tx * CT + 4, y: ty * CT + 4, eggs: [0, 1, 2, 3, 4, 5, 6].map(k => [Math.round(Math.cos(k * .9 + i) * 48), Math.round(Math.sin(k * .9 + i) * 34)]) }); });
}
const denSt = () => (G.x.dens = G.x.dens || {});
const denAlive = d => { const t = denSt()[d.i]; return !t || G.day - t >= 10; };
function denTick() {
  const p = G.p; for (const d of DENS) { if (d.z && !G.zs.includes(d.z)) { if (G.x.boss === d.z) G.x.boss = null; d.z = null; } const D = p.layer ? Math.hypot(p.x - d.x, p.y - d.y) : 1e9, near = D < 95 || REM && COOP.role === 'host' && REM.layer && Math.hypot(REM.x - d.x, REM.y - d.y) < 95;
    if (!d.z && near && denAlive(d) && !(G.x.boss && G.x.boss.hp > 0)) { const z = d.z = addZombie('brood', d.x, d.y - 6, false, 1, false); z.boss = true; z.trial = 1; z.kbm = .15; z.hp = z.max = 40 + G.day * 8; z.dmg = G.day < 5 ? 1 : 2; z.den = d.i; z.cd = 2; d.open = 0; G.x.boss = z; z.leap = 4; z.spit = 2.6; banner('The Brood Mother', 'The whole wall was a spider. Watch the eggs.'); G.x.bannerT = 1.6; G.shake = .3; sfx(70, .8, 'sawtooth', .07, -20); }
    if (d.z && d.z.hp > 0) { const k = d.z.hp / d.z.max, want = k < .3 ? 6 : k < .6 ? 4 : k < .85 ? 2 : 0; while ((d.open || 0) < want) { const [ex, ey] = d.eggs[d.open++]; burst(d.x + ex, d.y + ey - 3, '#e9e4f0', 10, 25); const z = addZombie('lurker', d.x + ex, d.y + ey, false, 1, false); z.sc = .62; z.hp = z.max = Math.max(1, Math.round(z.hp * .4)); z.cv = 1; z.pack = time; }
      if (!near && D > 420 && !G.x.dead) { G.zs = G.zs.filter(z => z !== d.z); if (G.x.boss === d.z) G.x.boss = null; d.z = null; } }
    }
}
function denDown(z) { const d = DENS.find(q => q.i === z.den); if (!d) return; d.z = null; denSt()[d.i] = G.day; const g = gain({ coins: 30 + G.day * 4, heartfruit: 1, token: 3, fiber: 8 }); gainXP(40); setTimeout(() => G && banner('The den falls silent', `Wrapped in the silk: ${g}`), 900); autosave(); }
// ---- groups wander in from the dark, never where you can see them ----
function caveSpots(p, lo, hi) { // tiles you could walk to from here, by path length
  const sx = Math.floor(p.x / CT), sy = Math.floor(p.y / CT), seen = new Map([[sy * CW + sx, 0]]), q = [[sx, sy]], out = [];
  for (let h = 0; h < q.length && h < 1600; h++) { const [x, y] = q[h], d = seen.get(y * CW + x); if (d > hi) continue; if (d >= lo && Math.hypot(x - sx, y - sy) >= 10) out.push([x * CT + 4, y * CT + 5]); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (y + v) * CW + x + u; if (!seen.has(n) && cAt(x + u, y + v) === 0) { seen.set(n, d + 1); q.push([x + u, y + v]); } } }
  return out;
}
function caveSpawn(p, force) {
  const S0 = caveSpots(p, 12, 34), d = G.day, r = rand(); let k = force || (d < 3 && r < .35 ? 'drowned' : d >= 3 && r < .2 ? 'miner' : d >= 2 && r < .48 ? 'lurker' : r < .72 ? 'gloombat' : r < .9 ? 'glowslime' : 'drowned');
  if (!S0.length && k !== 'gloombat') { if (d < 2 && !force) return 0; k = 'miner'; } // you dug yourself in: only something that digs can find you
  let s = pickOne(S0); if (!s) for (let i = 0; i < 60 && !s; i++) { const a = rand() * 6.28, x = p.x + Math.cos(a) * 105, y = p.y + Math.sin(a) * 105; if (x > 16 && y > 16 && x < CW * CT - 16 && y < CH * CT - 16 && !cSolidPx(x, y)) s = [x, y]; } if (!s) return 0;
  const n = { miner: 1, lurker: 1 + (d > 4) + (d > 9), gloombat: Math.min(6, 2 + (d > 2) + (d / 4 | 0)), glowslime: 1 + (d > 6), drowned: 2 }[k] || 1;
  for (let i = 0; i < n; i++) { const z = addZombie(k, s[0] + (rand() - .5) * 5, s[1] + (rand() - .5) * 5, false, 1, false); z.cv = 1; z.max = z.hp; }
  if (k === 'gloombat') sfx(1800, .25, 'sine', .02, 500); return n;
}
function caveTick(dt) {
  if (coopGuest() || G.visit || G.x.dead) return; const p = G.p, who = [p, ...coopHumans()].filter(h => h.layer === 1);
  if ((CAVD -= dt) <= 0) { CAVD = 1; G.zs = G.zs.filter(z => !z.cv || who.some(h => Math.hypot(z.x - h.x, z.y - h.y) < 340)); }
  geodeTick(); denTick(); if (!who.length) { CAVT = Math.max(CAVT, 5); return; }
  CAVT -= dt * (G.phase === 'night' ? 1.5 : 1); if (CAVT > 0) return; const h = pickOne(who); if (wkHold(h.x, h.y)) { CAVT = 5; return; } CAVT = (G.day < 3 ? 17 : G.day < 6 ? 12 : 9) + rand() * 8;
  if (TEMP && Math.hypot(h.x - TEMP.cx, h.y - TEMP.cy) < 120 || G.zs.some(z => z.boss && z.hp > 0 && z.layer === 1 && Math.hypot(z.x - h.x, z.y - h.y) < 200)) return;
  if (G.zs.filter(z => z.layer === 1 && z.type !== 'geode' && Math.hypot(z.x - h.x, z.y - h.y) < 210).length < 4 + Math.min(5, G.day / 3 | 0)) caveSpawn(h);
}
// geodes sleep all over the caves and look like gem rock until you come close
function geodeGen(rnd) { for (let i = 0, n = 0; i < 4000 && n < 48; i++) { const tx = 3 + rnd() * (CW - 6) | 0, ty = 3 + rnd() * (CH - 6) | 0; if (wkHold(tx * CT, ty * CT) || cAt(tx, ty) || cAt(tx + 1, ty) || cAt(tx - 1, ty) || cAt(tx, ty - 1) || TEMP && Math.abs(tx - TEMP.tx) < 16 && Math.abs(ty - TEMP.ty) < 12 || DENS.some(d => Math.hypot(d.x - tx * CT, d.y - ty * CT) < 90)) continue; const z = addZombie('geode', tx * CT + 4, ty * CT + 6, true, 1); z.max = z.hp; z.asleep = 1; z.kbm = .15; z.gi = n++; } }
// a geode you broke stays broken for ten days, also after loading a save
var GEODAY = null; function geodeTick() { const k = G.day, x = G.x; if (GEODAY && GEODAY.g === G && GEODAY.k === k && GEODAY.x === x) return; GEODAY = { g: G, k, x }; const o = x.geos || {}; for (const i in o) if (k - o[i] >= 10) delete o[i]; G.zs = G.zs.filter(z => z.gi == null || !o[z.gi]); }
// ---- how they move ----
const cvMove = (z, vx, vy, fly) => { let nx = z.x + vx, ny = z.y + vy; if (!fly) { if (cSolidPx(nx, z.y)) nx = z.x; if (cSolidPx(nx, ny)) ny = z.y; } const ok = nx !== z.x || ny !== z.y; z.x = Math.max(12, Math.min(CW * CT - 12, nx)); z.y = Math.max(12, Math.min(CH * CT - 12, ny)); if (Math.abs(vx) > .02) z.face = vx > 0 ? 1 : -1; return ok; };
const cvSees = (z, t) => { for (let i = 1; i < 8; i++) if (cSolidPx(z.x + (t.x - z.x) * i / 8, z.y + (t.y - z.y) * i / 8 - 2)) return false; return true; };
function cvBite(z, tgt) { if (z.cd > 0) return; const p = G.p; if (tgt === p) { if (p.inv > 0) return; z.cd = z.type === 'brood' ? 1.8 : 1.2; zAttack(z, p, () => { if (G.relics.thorns) hurtZombie(z, 2, z.x - p.x, z.y - p.y, 5); hurtPlayer(z.dmg, z); }); } else if (tgt.remote) { z.cd = 1.2; coopBite(z); } else if (!(tgt.inv > 0)) { z.cd = 1.2; tgt.hp -= z.dmg; tgt.inv = 1; if (tgt.hp <= 0) humanLost(tgt); } }
function caveAI(z, dt, humans) {
  if (z.layer !== 1 || z.stun > 0) return false; let t = null, d = 190; for (const h of humans) { if ((h === G.p ? G.p.layer : h.layer || 0) !== 1) continue; const q = Math.hypot(h.x - z.x, h.y - z.y); if (q < (h === G.p ? d * armHush() : d)) { d = q; t = h; } }
  const k = z.type, sl = (z.slowF || 1) * (z.numb > 0 ? .5 : 1); if (G.flare && G.flare.layer === 1 && k !== 'geode' && k !== 'brood' && Math.hypot(G.flare.x - z.x, G.flare.y - z.y) < 160) { t = null; const a = Math.atan2(G.flare.y - z.y, G.flare.x - z.x); cvMove(z, Math.cos(a) * z.spd * dt * sl, Math.sin(a) * z.spd * dt * sl, k === 'gloombat'); return true; }
  const dx = t ? t.x - z.x : 0, dy = t ? t.y - z.y : 0;
  if (k === 'geode') { if (z.asleep) { if (z.hp < z.max || d < 21) { z.asleep = 0; z.wake = .9; z.dmg = G.day < 4 ? 1 : 2; z.hp = Math.min(z.hp, z.max); G.shake = Math.max(G.shake, .15); burst(z.x, z.y - 6, '#8d8a99', 14, 35); sfx(80, .5, 'sawtooth', .06, -20); if (!G.x.geoSeen) { G.x.geoSeen = 1; toast('That was not a rock'); } } return true; } if (z.wake > 0) { z.wake -= dt; return true; } if (!t || d > 140) { if (z.hp >= z.max) z.asleep = 1; return !t; } return false; }
  if (!t) { if ((z.wt -= dt) <= 0) { z.wa = rand() * 6.28; z.wt = 1.5 + rand() * 2; } if (!cvMove(z, Math.cos(z.wa) * z.spd * .35 * dt, Math.sin(z.wa) * z.spd * .35 * dt, k === 'gloombat')) z.wa += 2; return true; }
  if (k === 'gloombat') { // loops around you, then swoops
    z.sw = (z.sw ?? 1 + rand() * 1.5) - dt; z.ring = (z.ring ?? rand() * 6.28) + dt * 2.1; let gx = t.x + Math.cos(z.ring) * 36, gy = t.y + Math.sin(z.ring) * 27, sp = z.spd; if (z.sw < 0) { gx = t.x; gy = t.y; sp *= 1.7; if (z.sw < -1.3) z.sw = 1.2 + rand() * 1.6; }
    const ex = gx - z.x, ey = gy - z.y, e = Math.hypot(ex, ey) || 1, f = Math.min(e, sp * dt * sl); cvMove(z, ex / e * f + Math.sin(time * 7 + z.wob) * .25, ey / e * f + Math.cos(time * 6 + z.wob) * .25, true); if (d < 8 && z.sw < 0) { cvBite(z, t); z.sw = 1.4 + rand(); } return true; }
  if (k === 'lurker') { // runs in bursts, stops to listen, spits silk, bites and darts back
    if (z.ret > 0) { z.ret -= dt; const s = z.spd * 2.1 * dt * sl; if (!cvMove(z, -dx / (d || 1) * s, -dy / (d || 1) * s)) z.ret = 0; return true; }
    z.bt = (z.bt ?? rand()) - dt; if (z.bt <= 0) { z.go = !z.go; z.bt = z.go ? .45 + rand() * .4 : .35 + rand() * .5; if (!z.go && !(z.sc < 1) && d > 20 && d < 105 && rand() < .6 && cvSees(z, t)) { const a = Math.atan2(dy, dx); WEBS.push({ x: z.x, y: z.y - 5, vx: Math.cos(a) * 92, vy: Math.sin(a) * 92, t: 0, g: G }); v2play(z, 'lurker_attack'); sfx(900, .1, 'triangle', .03, -500); } }
    if (z.go || d < 13) { const a = Math.atan2(dy, dx) + Math.sin(time * 3 + z.wob) * (d > 40 ? .6 : .15), s = z.spd * (z.go ? 2 : .7) * dt * sl; if (d > 6 && !cvMove(z, Math.cos(a) * s, Math.sin(a) * s)) { const b = a + (z.wob > 3 ? 1.3 : -1.3); cvMove(z, Math.cos(b) * s, Math.sin(b) * s); } } z.kx *= .8; z.ky *= .8; cvMove(z, z.kx * dt * 8, z.ky * dt * 8); if (d < 9) { const c = z.cd; cvBite(z, t); if (z.cd > c) later(.35, () => { if (z.hp > 0) z.ret = .5; }); } return true; }
  if (k === 'glowslime') { z.hop2 = (z.hop2 ?? rand()) + dt * 1.6; const c = Math.sin(z.hop2 * 6.28), s = c > 0 ? z.spd * 2.2 * c * dt * sl : 0; cvMove(z, dx / (d || 1) * s + z.kx * dt * 9, dy / (d || 1) * s + z.ky * dt * 9); z.kx *= .82; z.ky *= .82; z.hy = Math.max(0, c) * 4; if (rand() < dt * 2.5) G.parts.push({ x: z.x + (rand() - .5) * 7, y: z.y - 1, vx: 0, vy: -6, life: .8, col: '#6fe0d8', layer: 1 }); if (d < 8) cvBite(z, t); return true; }
  if (k === 'miner') { // walks straight at you, through the rock if it has to
    if (z.dig > 0) { z.dig -= dt; if (z.dig <= 0 && z.dt) { const [tx, ty] = z.dt, i = ty * CW + tx; if (CAVE[i] && CAVE[i] !== 4) { CAVE[i] = 0; (G.x.mined = G.x.mined || []).push(i); coopMine(i); if (d < 170) { fxMine(tx, ty, 1, true) || burst(tx * CT + 4, ty * CT + 4, '#8d8a99', 6, 25); sfx(200, .08, 'square', .04 * (1 - d / 190)); } } } return true; }
    if (d > 7) { const s = z.spd * dt * sl, ux = dx / d, uy = dy / d; if (!cvMove(z, ux * s + z.kx * dt * 9, uy * s + z.ky * dt * 9) || cSolidPx(z.x + ux * 6, z.y + uy * 6)) { let tx = Math.floor((z.x + ux * 7) / CT), ty = Math.floor((z.y + uy * 7) / CT); if (!cAt(tx, ty)) { if (Math.abs(ux) > Math.abs(uy)) tx = Math.floor((z.x + Math.sign(ux) * 6) / CT), ty = Math.floor(z.y / CT); else ty = Math.floor((z.y + Math.sign(uy) * 6) / CT), tx = Math.floor(z.x / CT); } const T = cAt(tx, ty); if (T >= 1 && T <= 3) { z.dig = .8; z.dt = [tx, ty]; z._adx = ux; z._ady = uy; v2play(z, 'miner_attack'); } } z.kx *= .82; z.ky *= .82; } else cvBite(z, t); return true; }
  if (k === 'brood') { z.leap = (z.leap ?? 2.5) - dt; z.spit = (z.spit ?? 1.5) - dt; const mad = z.hp < z.max * .4;
    if (z.spit <= 0 && d > 30) { z.spit = mad ? 1.8 : 2.8; { const a = Math.atan2(dy, dx); webFan(z.x, z.y - 9, a); if (COOP.role === 'host') evPush('wb', Math.round(z.x), Math.round(z.y - 9), Math.round(a * 100) / 100); } v2play(z, 'brood_attack'); }
    if (z.air > 0) { z.air -= dt; const q = 1 - Math.max(0, z.air) / .6; z.x = z.lx0 + (z.lx1 - z.lx0) * q; z.y = z.ly0 + (z.ly1 - z.ly0) * q; z.hy = Math.sin(q * 3.14) * 22; if (z.air <= 0) { z.hy = 0; G.shake = .25; sfx(70, .3, 'sawtooth', .07, -30); burst(z.x, z.y, '#8d8a99', 16, 45); } return true; }
    if (z.crouch > 0) { z.crouch -= dt; if (z.crouch <= 0) { z.air = .6; z.lx0 = z.x; z.ly0 = z.y; const h = HAZ.find(q => q.br === z); z.lx1 = h ? h.x : t.x; z.ly1 = h ? h.y : t.y; } return true; }
    if (z.leap <= 0 && d < 120 && !cSolidPx(t.x, t.y)) { z.leap = mad ? 3 : 4.6; z.crouch = .5; haz(t.x, t.y, 15, 1.1, 1, 2); HAZ[HAZ.length - 1].br = z; return true; }
    if (d > 10) cvMove(z, dx / d * z.spd * (mad ? 1.5 : 1) * dt * sl, dy / d * z.spd * (mad ? 1.5 : 1) * dt * sl); if (d < 15) cvBite(z, t); return true; }
  return false;
}
function websTick(dt) { const p = G.p; for (const w of WEBS) { w.t += dt; w.x += w.vx * dt; w.y += w.vy * dt; if (w.g !== G || cSolidPx(w.x, w.y + 4)) { w.t = 9; continue; } if (p.layer === 1 && !(p.dash > 0) && !G.x.dead && Math.hypot(w.x - p.x, w.y - p.y + 6) < 7) { w.t = 9; p.slow = Math.max(p.slow || 0, 1.6); p.webT = time + 1.6; burst(p.x, p.y - 6, '#e9e4f0', 8, 20); sfx(400, .12, 'triangle', .04, -200); } } WEBS = WEBS.filter(w => w.t < 2); }
// ---- when one dies ----
function caveKill(z) {
  if (z.type === 'brood') return denDown(z); if (!CAVEM[z.type] || G.noReward) { if (z.type === 'glowslime' && !(z.sc < 1)) slimeSplit(z); return; }
  if (z.type === 'glowslime') { if (z.sc < 1) { if (rand() < .25) toast(gain(pickOne([{ seed_herb: 1 }, { food: 1 }, { token: 1 }]))); } else slimeSplit(z); }
  if (z.type === 'lurker' && !(z.sc < 1) && rand() < .55) toast(gain({ fiber: 2 }) + ' (spider silk)');
  if (z.type === 'miner') toast(gain({ stone: 2, scrap: 1 + (rand() < .4 ? 1 : 0), ...(rand() < .12 ? { token: 2 } : {}) }));
  if (z.type === 'geode') { if (z.gi != null) (G.x.geos = G.x.geos || {})[z.gi] = G.day; for (const c of ['#8cecf4', '#e59cf4', '#ffffff']) burst(z.x, z.y - 10, c, 14, 50); toast(gain({ coins: 8 + (rand() * 8 | 0), stone: 4, scrap: 1, ...(rand() < .4 ? { moon: 1 } : {}) })); jingle(); }
}
function slimeSplit(z) { for (const s of [-1, 1]) { const q = addZombie('glowslime', z.x + s * 5, z.y + 1, false, 1, z.night); q.sc = .62; q.cv = 1; q.hp = q.max = Math.max(1, Math.round((z.max || 4) * .4)); q.spd *= 1.35; q.kx = s * 6; if (cSolidPx(q.x, q.y)) q.x = z.x; } }
// ---- drawing ----
function cavesDraw(L) {
  for (const d of DENS) { if (!vis(d.x, d.y, 110)) continue; const live = denAlive(d);
    L.push([-1e6, () => { ctx.save(); ctx.strokeStyle = `rgba(232,226,242,${live ? .32 : .14})`; ctx.lineWidth = .5; for (let k = 0; k < 9; k++) { const a = k * .698; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + Math.cos(a) * 62, d.y + Math.sin(a) * 45); ctx.stroke(); } for (const r of [14, 26, 39, 52]) { ctx.beginPath(); for (let k = 0; k <= 9; k++) { const a = k * .698, x = d.x + Math.cos(a) * r, y = d.y + Math.sin(a) * r * .73; if (!k) ctx.moveTo(x, y); else { const m = a - .349; ctx.quadraticCurveTo(d.x + Math.cos(m) * r * .82, d.y + Math.sin(m) * r * .6, x, y); } } ctx.stroke(); } ctx.restore(); }]);
    if (live) d.eggs.forEach(([ex, ey], k) => { const x = d.x + ex, y = d.y + ey, gone = d.z && k < (d.open || 0); L.push([y, () => { const X = Math.round(x), Y = Math.round(y), b = gone ? 0 : Math.round(Math.sin(time * 3 + k)) * .5; ctx.fillStyle = '#2a2238'; ctx.fillRect(X - 4, Y - (gone ? 4 : 9), 8, gone ? 5 : 10); ctx.fillRect(X - 5, Y - (gone ? 3 : 7), 10, gone ? 3 : 6); ctx.fillStyle = '#d8d0e4'; ctx.fillRect(X - 3, Y - (gone ? 3 : 8) - b, 6, gone ? 3 : 8); ctx.fillRect(X - 4, Y - (gone ? 2 : 6), 8, gone ? 1 : 4); if (!gone) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 2, Y - 7 - b, 2, 2); ctx.fillStyle = '#a89cc0'; ctx.fillRect(X + 1, Y - 5, 2, 4); } }]); }); }
}
function cavesTop() {
  for (const w of WEBS) { const X = Math.round(w.x), Y = Math.round(w.y); ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 2, Y - 1, 4, 2); ctx.fillRect(X - 1, Y - 2, 2, 4); ctx.fillStyle = '#cfc6e6'; ctx.fillRect(Math.round(w.x - w.vx * .05), Math.round(w.y - w.vy * .05), 1, 1); }
  const p = G.p; if (p.webT > time && p.layer === 1) { ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = .5; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(p.x, p.y - 4 - k * 4, 6, 2.2, .3 - k * .3, 0, 6.29); ctx.stroke(); } }
  const d = DENS.find(d => denAlive(d) && !d.z && Math.hypot(d.x - p.x, d.y - p.y) < 210); if (d && Math.hypot(d.x - p.x, d.y - p.y) > 80) { edgeArrow(d.x, d.y, '#c9b3ff'); if (!G.x.denHint) { G.x.denHint = 1; toast('Silk on the walls. Something big has a den close by'); } }
}
// eyes in the dark, so nothing bites out of nowhere
function caveEyes(ox, oy) {
  const p = G.p, lit = (G.tools.lantern ? 50 : 26) * (G.relics.owl ? 1.5 : 1); ctx.save(); ctx.translate(ox, oy);
  for (const z of G.zs) { if (z.layer !== 1 || z.hp <= 0 || z.type !== 'lurker' && z.type !== 'gloombat' || !vis(z.x, z.y, 10) || Math.hypot(z.x - p.x, z.y - p.y) < lit || Math.sin(time * 1.7 + z.wob) < -.93) continue; const b = z.type === 'gloombat', X = Math.round(z.x), Y = Math.round(z.y - (b ? 12 : 5)); ctx.fillStyle = b ? '#ff8a7a' : '#b6f05a'; ctx.fillRect(X - 2, Y, 1, 1); ctx.fillRect(X + 1, Y, 1, 1); if (!b) { ctx.fillRect(X - 1, Y - 1, .5, .5); ctx.fillRect(X + .5, Y - 1, .5, .5); } }
  ctx.restore();
}
function caveMobLights(l) { for (const z of G.zs) { if (z.layer !== 1 || !vis(z.x, z.y, 60)) continue; if (z.type === 'glowslime') l.push([z.x, z.y - 5 - (z.hy || 0), z.sc < 1 ? 13 : 20, 'algae']); else if (z.type === 'geode') l.push([z.x, z.y - 14, 15 + Math.sin(time * 2 + z.wob) * 1.5, 'ghost']); else if (z.type === 'miner') { const a = (z._adx != null ? Math.atan2(z._ady, z._adx) : z.face > 0 ? 0 : 3.14); l.push([z.x + Math.cos(a) * 14, z.y - 4 + Math.sin(a) * 10, 24, 'fire']); } } for (const d of DENS) if (denAlive(d) && vis(d.x, d.y, 70)) l.push([d.x, d.y, 34]); }
const caveRest = z => z.type === 'geode' && (z.asleep || z.wake > .45);
XT.cave = Object.assign(XT.cave || {}, { spawn: k => caveSpawn(G.p, k), dens: () => DENS, tick: caveTick, add: (k, x, y) => { const z = addZombie(k, x, y, false, 1, false); z.max = z.hp; z.cv = 1; if (k === 'geode') z.asleep = 1; return z; }, webs: () => WEBS, spots: () => caveSpots(G.p, 4, 14) });
