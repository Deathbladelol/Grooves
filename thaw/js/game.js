// Game state, combat, enemies, bosses and run flow.
const Input = { keys: {}, mx: 0, my: 0, down: false, touch: false, move: null, aim: null, dash: false, use: false };
const G = { mode: 'title', run: null, level: null, t: 0, zombies: [], shots: [], orbs: [], coins: [], flasks: [], fires: [], props: [], texts: [], stats: null, P: null, freeze: 0, timers: [] };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('thaw.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v === null ? localStorage.removeItem('thaw.' + k) : localStorage.setItem('thaw.' + k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } } };
const meta = Object.assign({ embers: 0, stove: {}, best: 0, wins: 0, runs: 0 }, store.get('meta', {}));
const after = (s, f) => G.timers.push({ t: s, f });
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- run ----------
function computeStats() {
  const p = k => G.run.perks[k] || 0, m = k => meta.stove[k] || 0;
  G.stats = {
    dmg: (1 + .2 * p('powder')) * (1 + .05 * m('powder')) * Math.pow(.85, p('split')), rate: 1 + .18 * p('hands'), reload: Math.pow(.75, p('fingers')), mag: 1 + .35 * p('mag'), crit: .04 + .1 * p('eye'),
    pierce: p('drill'), bounce: p('bounce'), steady: .3 * p('steady'), speed: 5.1 * (1 + .09 * p('boots')), maxhp: 100 + 25 * p('coat') + 10 * m('coat') + G.run.bonusHp, armor: Math.pow(.88, p('lining')),
    tea: p('tea'), dashCd: 1.15 * Math.pow(.75, p('slip')), charges: 1 + p('wind'), heels: p('heels'), burn: .2 * p('kerosene'), chill: .18 * p('ice'), reach: 1.7 * (1 + .7 * p('magnet')), scrap: 1 + .2 * p('magnet'), multi: p('split'), keg: .15 * p('keg'), lanterns: p('lantern'),
  };
}
const magSize = w => Math.round(WEAPONS[w.id].mag * G.stats.mag);
function newRun(seed) {
  G.run = { seed: seed || (Math.random() * 1e9 | 0), stage: 0, reward: 'weapon', hp: 100, bonusHp: 0, perks: {}, weapons: [{ id: 'pistol', lvl: 0, mag: 12 }], slot: 0, scrap: 25 * (meta.stove.pockets || 0), kills: 0, time: 0, perkBuys: 0, emberUsed: false };
  if (meta.stove.spare) G.run.weapons.push({ id: randomWeapons(1)[0], lvl: 0, mag: 0 });
  computeStats(); G.run.hp = G.stats.maxhp; for (const w of G.run.weapons) w.mag = magSize(w);
  meta.runs++; saveMeta(); enterStage();
}
function resumeRun(r) { G.run = r; computeStats(); enterStage(true); }
const saveMeta = () => store.set('meta', meta);

function clearActors() {
  for (const z of G.zombies) z.spr.free(); for (const p of G.props) World.group.remove(p.mesh);
  G.zombies = []; G.shots = []; G.orbs = []; G.coins = []; G.flasks = []; G.fires = []; G.props = []; G.texts = []; G.timers = []; G.boss = null; Gfx.clearFx();
}
function loadLevel(seed, stage) {
  clearActors(); const L = G.level = World.generate(seed, stage); Gfx.setTheme(L.theme);
  for (const p of L.props) {
    const drum = p.kind === 'drum', k = new Kit(L); let m;
    if (drum) m = new THREE.Mesh(loadLevel.drum || (loadLevel.drum = new THREE.CylinderGeometry(.4, .4, 1, 12)), loadLevel.dm || (loadLevel.dm = painted({ color: 0xc3272b }, .5)));
    else m = new THREE.Mesh(loadLevel.crate || (loadLevel.crate = new THREE.BoxGeometry(.85, .8, .85)), loadLevel.cm || (loadLevel.cm = painted({ map: World.mats.wood.map }, .34)));
    m.position.set(p.x, drum ? .5 : .4, p.z); m.rotation.y = p.ry; m.castShadow = m.receiveShadow = true; World.group.add(m); p.mesh = m; p.solid = k.solid(p.x - .42, p.z - .42, p.x + .42, p.z + .42); G.props.push(p);
  }
  L.nav.bake(); const v = L.vend; Gfx.vendLight.intensity = v ? 2 + 4.5 * Gfx.theme.night : 0; if (v) Gfx.vendLight.position.set(v.bx, 1.4, v.bz + 1.3);
  if (!G.P) { G.P = { spr: Gfx.sprite('girl', 1) }; }
  Object.assign(G.P, { x: 0, z: 0, r: .36, vx: 0, vz: 0, aim: Math.PI / 4, walk: 0, moving: false, inv: 1, dashT: 0, dashCd: 0, charges: G.stats ? G.stats.charges : 1, cd: 0, reload: 0, still: 0, dead: false, stepD: 0 });
  Gfx.place(0, 0); G.camX = G.camZ = 0;
}
function enterStage(resumed) {
  const run = G.run; if (!resumed && run.stage > 0 && meta.stove.soup) run.hp = Math.min(G.stats.maxhp, run.hp + 6 * meta.stove.soup);
  loadLevel(run.seed, run.stage); store.set('run', run);
  World.uniforms.uThaw.value = run.stage === STAGES - 1 ? .8 : 0; if (run.reward === 'danger') G.level.name += ' (danger)';
  const L = G.level; L.state = 'fight'; L.wave = 0; L.waves = L.boss ? 1 : run.stage === 0 ? 2 : 3; L.queue = []; L.spawnT = 1.6; G.mode = 'play'; UI.play(); UI.banner(L.name, `Area ${run.stage + 1} of ${STAGES}`);
  if (L.boss) after(1.7, () => { const id = ['foreman', 'widow', 'thaw'][(run.stage / 3) | 0]; const p = { x: -7, z: -7 }; G.boss = spawn(id, p.x, p.z); UI.banner(ZOMBIES[id].boss, 'Something bigger is getting up'); Sound.play('boss'); Gfx.shake = .7; L.wave = 1; });
}
function nextWave() {
  const L = G.level, s = G.run.stage; L.wave++; const danger = G.run.reward === 'danger';
  let budget = (8 + s * 5 + L.wave * 3) * (danger ? 1.5 : 1); const pool = ['walker', 'walker', 'walker', 'farmer', 'runner'];
  if (s >= 1) pool.push('bloater', 'runner'); if (s >= 3) pool.push('spitter', 'spitter'); if (s >= 4) pool.push('brute', 'runner');
  while (budget > 0) { const k = Math.random() * pool.length | 0; let id = pool[k]; if (s === 0 && L.wave === 1 && id === 'runner') id = 'walker'; L.queue.push(id); budget -= ZOMBIES[id].cost; }
  UI.wave(L.wave, L.waves); Sound.play('groan');
}
function clearStage() {
  const L = G.level, run = G.run; L.state = 'clear'; Sound.play('clear'); UI.banner('Quiet again', ''); for (const c of G.coins) c.pull = true; G.orbs = [];
  after(1.3, async () => {
    if (run.stage === STAGES - 1) return finish(true);
    const bonus = run.reward; await UI.perk(false);
    if (bonus === 'weapon') await UI.weapon(); else if (bonus === 'danger') await UI.perk(true);
    else if (bonus === 'supply') { run.bonusHp += 10; computeStats(); heal(40); UI.toast('Supplies: +40 health'); } else if (bonus === 'scrap') { run.scrap += 70; Sound.play('coin'); UI.toast('+70 scrap'); }
    const r = makeRng(run.seed + run.stage * 991), opts = ['weapon', 'supply', 'scrap', 'danger'], a = r.pick(opts), b = r.pick(opts.filter(o => o !== a)); L.gates[0].reward = a; L.gates[1].reward = b;
    L.solids = L.solids.filter(s => !L.gates.some(g => g.bar === s)); L.state = 'exit'; UI.toast('Two ways out. Walk through a gate.');
  });
}
function finish(win) {
  const run = G.run, gain = Math.round(run.kills / 8 + run.stage * 7 + (win ? 60 : 0)); meta.embers += gain; meta.best = Math.max(meta.best, run.stage + (win ? 1 : 0)); if (win) meta.wins++; saveMeta(); store.set('run', null); G.mode = 'over'; UI.over(win, gain);
}

// ---------- shared physics ----------
function collide(o, r) {
  let hit = false;
  for (const s of G.level.solids) {
    const cx = clamp(o.x, s.x0, s.x1), cz = clamp(o.z, s.z0, s.z1), dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue; hit = true;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; o.x += dx * k; o.z += dz * k; }
    else { const a = o.x - s.x0, b = s.x1 - o.x, c = o.z - s.z0, d = s.z1 - o.z, m = Math.min(a, b, c, d); if (m === a) o.x = s.x0 - r; else if (m === b) o.x = s.x1 + r; else if (m === c) o.z = s.z0 - r; else o.z = s.z1 + r; }
  }
  return hit;
}
const wallAt = (x, z) => { if (Math.abs(x) > HALF + 3 || Math.abs(z) > HALF + 3) return true; for (const s of G.level.solids) if (!s.low && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s; return null; };
function say(x, y, z, text, col, size = 17) { if (G.texts.length < 70) G.texts.push({ x: x + (Math.random() - .5) * .5, y, z, text, col, size, t: 0 }); }

// ---------- player ----------
function heal(n) { G.run.hp = Math.min(G.stats.maxhp, G.run.hp + n); Sound.play('heal'); say(G.P.x, 2.6, G.P.z, '+' + n, '#8ff0a0', 20); }
function hurtPlayer(n, fx, fz) {
  const P = G.P; if (P.inv > 0 || P.dead || G.mode !== 'play' || G.level.state !== 'fight') return;
  n = Math.max(1, Math.round(n * (1 + .08 * G.run.stage) * G.stats.armor)); G.run.hp -= n; P.inv = .65; Gfx.hurt = 1; Gfx.shake = Math.max(Gfx.shake, .45); G.freeze = .05; Sound.play('hurt'); say(P.x, 2.6, P.z, '−' + n, '#ff6b78', 22);
  const d = Math.hypot(P.x - fx, P.z - fz) || 1; P.vx += (P.x - fx) / d * 7; P.vz += (P.z - fz) / d * 7; Gfx.burst(8, P.x, 1, P.z, '#c0223a', { v: 3, vy: 3, g: 9, life: .5, size: .16 });
  if (G.run.hp <= 0) {
    if (G.run.perks.ember && !G.run.emberUsed) { G.run.emberUsed = true; G.run.hp = Math.round(G.stats.maxhp / 2); P.inv = 2.5; explode(P.x, P.z, 4.5, 80, true); UI.toast('Last ember flares up'); return; }
    G.run.hp = 0; P.dead = true; Sound.play('over'); Gfx.shake = 1; after(1.5, () => finish(false));
  }
}
function fire() {
  const P = G.P, S = G.stats, w = G.run.weapons[G.run.slot], W = WEAPONS[w.id]; if (P.cd > 0 || P.reload > 0) return;
  if (w.mag <= 0) return startReload();
  P.cd = 1 / (W.rate * S.rate); w.mag--; Sound.play(w.id); const dx = Math.cos(P.aim), dz = Math.sin(P.aim), n = (W.pellets || 1) + S.multi * (W.pellets ? 2 : 1);
  for (let i = 0; i < n; i++) {
    const a = P.aim + (W.pellets ? 0 : (i - (n - 1) / 2) * .1) + (Math.random() - .5) * 2 * W.spread, sp = W.speed * (W.pellets || W.flame ? .85 + Math.random() * .3 : 1); let x = P.x + dx * .75, z = P.z + dz * .75; if (wallAt(x, z)) { x = P.x; z = P.z; }
    G.shots.push({ x, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, life: W.life, w: W, dmg: W.dmg * S.dmg * (1 + .25 * w.lvl) * (P.still > .35 ? 1 + S.steady : 1), pierce: (W.pierce || 0) + S.pierce, bounce: S.bounce, hit: [] });
  }
  P.vx -= dx * W.kick * 7; P.vz -= dz * W.kick * 7; Gfx.shake = Math.max(Gfx.shake, W.kick);
  if (!W.flame) { Gfx.flashAt(P.x + dx, P.z + dz, 22 + W.kick * 60); Gfx.burst(4, P.x + dx * 1.05, .85, P.z + dz * 1.05, '#ffc45a', { v: 2, vx: dx * 5, vz: dz * 5, life: .12, size: .3, lum: 2.4 }); if (!W.blast) Gfx.puff(P.x, 1, P.z, '#e0a23a', { v: 1.4, vx: -dz * 2, vz: dx * 2, vy: 4, g: 14, life: .7, size: .1 }); }
  if (w.mag <= 0) startReload();
}
function startReload() { const w = G.run.weapons[G.run.slot], P = G.P; if (P.reload > 0 || w.mag >= magSize(w)) return; P.reload = P.reloadMax = WEAPONS[w.id].reload * G.stats.reload; Sound.play('empty'); }
function swap(i) { const R = G.run; if (R.weapons.length < 2) return; R.slot = i === undefined ? (R.slot + 1) % R.weapons.length : clamp(i, 0, R.weapons.length - 1); G.P.reload = 0; G.P.cd = .15; Sound.play('reload'); }

function updatePlayer(dt) {
  const P = G.P, S = G.stats; P.inv -= dt; P.cd -= dt; if (P.dead) return;
  let ix = 0, iy = 0; const K = Input.keys; if (K.KeyA || K.ArrowLeft) ix--; if (K.KeyD || K.ArrowRight) ix++; if (K.KeyW || K.ArrowUp) iy++; if (K.KeyS || K.ArrowDown) iy--;
  let il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; } if (Input.move) { ix = Input.move.x; iy = -Input.move.y; } il = Math.hypot(ix, iy);
  const mx = RIGHT.x * ix + UP.x * iy, mz = RIGHT.z * ix + UP.z * iy; P.moving = il > .15;
  if (Input.touch) {
    let a = Input.aim ? Math.atan2(RIGHT.z * Input.aim.x - UP.z * Input.aim.y, RIGHT.x * Input.aim.x - UP.x * Input.aim.y) : P.moving ? Math.atan2(mz, mx) : P.aim;
    if (Input.aim) { let best = .3; for (const z of G.zombies) { if (z.state === 'rise') continue; const b = Math.atan2(z.z - P.z, z.x - P.x), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); if (Math.abs(d) < best && dist(z, P) < 13) { best = Math.abs(d); P.snap = b; } } if (best < .3) a = P.snap; } P.aim = a;
  } else { const m = Gfx.unproject(Input.mx, Input.my, .75); P.aim = Math.atan2(m.z - P.z, m.x - P.x); }
  if (P.charges < S.charges) { P.dashCd -= dt; if (P.dashCd <= 0) { P.charges++; P.dashCd = S.dashCd; } }
  if (Input.dash) { Input.dash = false; if (P.charges > 0 && P.dashT <= 0) { if (P.charges === S.charges) P.dashCd = S.dashCd; P.charges--; P.dashT = .19; P.inv = Math.max(P.inv, .3); const a = P.moving ? Math.atan2(mz, mx) : P.aim; P.ddx = Math.cos(a); P.ddz = Math.sin(a); Sound.play('dash'); Gfx.burst(12, P.x, .3, P.z, '#f4f0ff', { v: 2.5, vy: 1.5, life: .5, size: .4, grow: .6, a: .8 }); } }
  const f = Math.exp(-dt * 9); P.vx *= f; P.vz *= f; let vx = mx * S.speed + P.vx, vz = mz * S.speed + P.vz;
  if (P.dashT > 0) { P.dashT -= dt; vx = P.ddx * 17; vz = P.ddz * 17; if (S.heels && (P.fireT = (P.fireT || 0) - dt) <= 0) { P.fireT = .045; addFire(P.x, P.z, 2.2, 9 + 7 * S.heels); } if (Math.random() < .7) Gfx.puff(P.x, .5, P.z, '#ffffff', { v: .5, life: .4, size: .45, a: .6 }); }
  P.x += vx * dt; P.z += vz * dt; collide(P, P.r); P.still = P.moving ? 0 : P.still + dt;
  if (P.moving) { P.walk += dt * 9; P.stepD += S.speed * dt; if (P.stepD > .62) { P.stepD = 0; P.foot = -(P.foot || 1); Gfx.print(P.x - mz * .16 * P.foot, P.z + mx * .16 * P.foot, -Math.atan2(mz, mx)); } }
  if (P.reload > 0) { P.reload -= dt; if (P.reload <= 0) { const w = G.run.weapons[G.run.slot]; w.mag = magSize(w); Sound.play('reload'); } }
  if (Input.down || (Input.aim && Math.hypot(Input.aim.x, Input.aim.y) > .35)) fire();
  if (S.lanterns) for (let i = 0; i < S.lanterns; i++) { const a = G.t * 2.3 + i / S.lanterns * TAU, x = P.x + Math.cos(a) * 2.1, z = P.z + Math.sin(a) * 2.1; for (const q of G.zombies) if (q.state !== 'rise' && Math.hypot(q.x - x, q.z - z) < q.r + .4 && (q.lanT || 0) < G.t) { q.lanT = G.t + .5; hurtZombie(q, 15 * S.dmg, 0, 0); q.burn = Math.max(q.burn, 2); } }
  // exits
  const L = G.level; if (L.state === 'exit') for (const g of L.gates) if (Math.hypot(P.x - g.x, P.z - g.z) < 1.5) { G.run.reward = g.reward; G.run.stage++; L.state = 'leaving'; G.mode = 'fade'; UI.fade(() => enterStage()); return; }
  L.near = L.vend && Math.hypot(P.x - L.vend.x, P.z - L.vend.z) < 1.7; if (Input.use) { Input.use = false; if (L.near) UI.vend(); }
}

// ---------- shots, fire, explosions ----------
function addFire(x, z, life, dps) { if (G.fires.length < 70) G.fires.push({ x, z, life, dps, t: 0 }); }
function explode(x, z, r, dmg, mine) {
  Sound.play('boom'); Gfx.shake = Math.max(Gfx.shake, .55); Gfx.flashAt(x, z, 90); Gfx.disc(x, z, r, .3, '#ffd08a', true); Gfx.splat(x, z, r * 1.5, '#2b2028');
  Gfx.burst(22, x, .8, z, '#ff8a2a', { v: r * 3.2, vy: 4, life: .5, size: .6, lum: 2, drag: 4 }); Gfx.burst(14, x, .8, z, '#ffe08a', { v: r * 2, vy: 3, life: .3, size: .5, lum: 2.6, drag: 4 }); Gfx.burst(14, x, 1, z, '#4a3f4e', { v: 2, vy: 2.5, life: 1.2, size: .8, grow: .8, a: .55 });
  for (const q of [...G.zombies]) { const d = dist(q, { x, z }); if (d < r + q.r && q.state !== 'rise') hurtZombie(q, dmg * (1 - .45 * d / (r + q.r)), (q.x - x) / (d || 1) * 7, (q.z - z) / (d || 1) * 7); }
  for (const p of [...G.props]) if (!p.gone && Math.hypot(p.x - x, p.z - z) < r) after(.08, () => hitProp(p, 99));
  if (!mine && Math.hypot(G.P.x - x, G.P.z - z) < r) hurtPlayer(20, x, z);
}
function hitProp(p, dmg) {
  if (p.gone) return; p.hp -= dmg; Gfx.burst(4, p.x, .7, p.z, p.kind === 'drum' ? '#ff9a4a' : '#c08a4e', { v: 3, vy: 2, g: 9, size: .14 }); if (p.hp > 0) return;
  p.gone = true; World.group.remove(p.mesh); G.props = G.props.filter(q => q !== p); G.level.solids = G.level.solids.filter(s => s !== p.solid); G.level.nav.bake();
  if (p.kind === 'drum') { explode(p.x, p.z, 3, 75); for (let i = 0; i < 5; i++) addFire(p.x + (Math.random() - .5) * 2.6, p.z + (Math.random() - .5) * 2.6, 3, 14); }
  else { Gfx.burst(16, p.x, .5, p.z, '#a8713a', { v: 4, vy: 4, g: 12, life: .7, size: .22 }); Sound.play('die'); dropScrap(p.x, p.z, 3 + (Math.random() * 3 | 0)); if (Math.random() < .14) G.flasks.push({ x: p.x, z: p.z }); }
}
function dropScrap(x, z, n) { for (let i = 0; i < n; i++) if (G.coins.length < 250) G.coins.push({ x, z, y: .8, vx: (Math.random() - .5) * 5, vz: (Math.random() - .5) * 5, vy: 3 + Math.random() * 2, t: 0 }); }

function updateShots(dt) {
  const S = G.stats;
  G.shots = G.shots.filter(b => {
    const W = b.w; b.life -= dt; if (W.flame) { const f = Math.exp(-dt * 2); b.vx *= f; b.vz *= f; Gfx.puff(b.x, .7, b.z, Math.random() < .5 ? '#ff7a1f' : '#ffc34a', { v: .6, vy: 1.2, life: .28, size: .42 + (W.life - b.life) * .9, lum: 1.7 }); } else if (W.blast) Gfx.puff(b.x, .75, b.z, '#ffd9a0', { v: .4, life: .4, size: .22, lum: 1.6 });
    const steps = Math.ceil(Math.hypot(b.vx, b.vz) * dt / .3), end = (x, z) => { if (W.blast) explode(x, z, W.blast, b.dmg, true); return false; };
    for (let i = 0; i < steps; i++) {
      const px = b.x, pz = b.z; b.x += b.vx * dt / steps; b.z += b.vz * dt / steps; const wall = wallAt(b.x, b.z);
      if (wall) {
        const prop = G.props.find(p => p.solid === wall); if (prop) hitProp(prop, W.flame ? b.dmg * .5 : b.dmg);
        if (!W.flame) Gfx.burst(4, px, .8, pz, '#ffe0a8', { v: 3, vy: 2, g: 8, life: .25, size: .1, lum: 1.8 }); if (b.bounce > 0 && !W.flame && !W.blast && wall !== true) { b.bounce--; if (wallAt(b.x, pz)) b.vx *= -1; else b.vz *= -1; b.x = px; b.z = pz; b.hit = []; b.life += .25; break; } return end(px, pz);
      }
      for (const q of G.zombies) if (Math.abs(q.x - b.x) < q.r + .2 && Math.hypot(q.x - b.x, q.z - b.z) < q.r + .16 && !b.hit.includes(q)) {
        if (q.state === 'rise' && q.st < .35 || q.state === 'gone') continue; b.hit.push(q); const v = Math.hypot(b.vx, b.vz), k = W.knock || (W.flame ? .3 : 1.7), crit = !W.flame && Math.random() < S.crit;
        if (W.flame) q.burn = Math.max(q.burn, 2.5); else { if (Math.random() < S.burn) q.burn = 3; if (Math.random() < S.chill) q.chill = 2.6; }
        if (W.blast) return end(b.x, b.z); hurtZombie(q, b.dmg * (crit ? 2 : 1), b.vx / v * k, b.vz / v * k, crit); if (b.pierce-- <= 0) return false;
      }
    }
    return b.life > 0 || end(b.x, b.z);
  });
  G.orbs = G.orbs.filter(o => { o.life -= dt; if (o.turn) { const c = Math.cos(o.turn * dt), s = Math.sin(o.turn * dt), v = o.vx; o.vx = v * c - o.vz * s; o.vz = v * s + o.vz * c; } o.x += o.vx * dt; o.z += o.vz * dt; if (Math.random() < .2) Gfx.puff(o.x, .7, o.z, '#8a4be0', { v: .3, life: .4, size: .2 }); if (Math.hypot(o.x - G.P.x, o.z - G.P.z) < .5 + o.r * .5) { if (G.P.inv <= 0) { hurtPlayer(o.dmg, o.x, o.z); return false; } } if (wallAt(o.x, o.z)) { Gfx.burst(4, o.x, .7, o.z, '#a86bff', { v: 2, life: .3 }); return false; } return o.life > 0; });
  G.fires = G.fires.filter(f => { f.life -= dt; f.t -= dt; if (Math.random() < .5) Gfx.puff(f.x + (Math.random() - .5) * .6, .2, f.z + (Math.random() - .5) * .6, Math.random() < .5 ? '#ff6a1a' : '#ffb93a', { v: .2, vy: 2.2, life: .5, size: .34, lum: 1.7 }); if (f.t <= 0) { f.t = .3; for (const q of [...G.zombies]) if (dist(q, f) < .7 + q.r) { hurtZombie(q, f.dps * .3, 0, 0); q.burn = Math.max(q.burn, 1.5); } } return f.life > 0; });
}
const orb = (x, z, a, v, dmg, o = {}) => G.orbs.length < 380 && G.orbs.push({ x, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, dmg, r: .22, life: 5, ...o });

// ---------- zombies ----------
function spawn(id, x, z) {
  const T = ZOMBIES[id], s = G.run.stage, boss = !!T.boss, hp = T.hp * (boss ? 1 : 1 + .2 * s), elite = !boss && G.run.reward === 'danger' && Math.random() < .16, k = elite ? 1.25 : 1;
  const q = { id, T, x, z, hp: hp * (elite ? 2.2 : 1), max: hp * (elite ? 2.2 : 1), r: T.r * k, scale: T.scale * k * (boss ? 1 : .94 + Math.random() * .12), spd: T.spd * (.9 + Math.random() * .2) * (1 + .02 * s), state: 'rise', st: 0, cd: Math.random(), kx: 0, kz: 0, burn: 0, chill: 0, flash: 0, walk: Math.random() * 4, ang: Math.atan2(G.P.z - z, G.P.x - x), spr: null, elite, move: 0, seed: Math.random() * 9 };
  q.spr = Gfx.sprite(id, q.scale); q.spr.ghost.visible = false; q.spr.mesh.position.set(x, -4 * q.scale, z); G.zombies.push(q); Gfx.burst(boss ? 40 : 9, x, .15, z, '#ffffff', { v: boss ? 5 : 2, vy: boss ? 6 : 3, g: 7, life: .7, size: boss ? .6 : .34 }); return q;
}
function spawnSpot() {
  const nav = G.level.nav, P = G.P; for (let i = 0; i < 60; i++) { const a = Math.random() * TAU, d = 6.5 + Math.random() * 6, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (Math.abs(x) > HALF - 1 || Math.abs(z) > HALF - 1) continue; const c = nav.cell(x, z); if (!nav.wall[c] && nav.dist[c] > 0) return { x, z }; }
  return null;
}
function hurtZombie(q, dmg, kx, kz, crit) {
  if (q.hp <= 0 || q.state === 'gone') return; q.hp -= dmg; if (q.flash < (q.T.heavy ? -.16 : 0)) q.flash = q.T.heavy ? .04 : .07; const h = q.T.heavy ? .22 : 1; q.kx += kx * h; q.kz += kz * h; Sound.play('hit');
  if (dmg >= 3) say(q.x, 1.9 * q.scale + .5, q.z, Math.round(dmg), crit ? '#ffd24a' : '#fff', crit ? 25 : 16);
  const col = q.id === 'spitter' ? '#7d2fc0' : '#7a1530'; Gfx.burst(3, q.x, .9 * q.scale, q.z, col, { v: 2, vx: kx, vz: kz, vy: 2.5, g: 10, life: .5, size: .17 }); if (Math.random() < .12) Gfx.splat(q.x + kx * .1, q.z + kz * .1, .7, col);
  if (q.hp <= 0) kill(q, col);
}
function kill(q, col) {
  const run = G.run, S = G.stats; G.zombies = G.zombies.filter(z => z !== q); q.spr.free(); run.kills++; Sound.play('die'); Gfx.splat(q.x, q.z, 1.7 * q.scale, col);
  Gfx.burst(12, q.x, .9 * q.scale, q.z, col, { v: 4, vy: 4, g: 11, life: .7, size: .24 }); Gfx.burst(7, q.x, .7, q.z, '#f3f3ff', { v: 2, vy: 1.6, life: .7, size: .5, grow: .7, a: .7 });
  if (S.tea && run.kills % 8 === 0) heal(3 * S.tea); if (Math.random() < (q.elite ? 1 : .42) * S.scrap) dropScrap(q.x, q.z, q.T.heavy ? 5 : q.elite ? 4 : 1); if (Math.random() < .022 && G.flasks.length < 6) G.flasks.push({ x: q.x, z: q.z });
  if (q.T.burst) { const d = Gfx.disc(q.x, q.z, 2.3, .45, '#ff5a2a'); after(.45, () => { d.dead = true; explode(q.x, q.z, 2.3, 45); }); } else if (Math.random() < S.keg) after(.05, () => explode(q.x, q.z, 1.9, 30 * S.dmg, true));
  if (q.T.boss) { G.boss = null; Gfx.shake = 1.1; G.freeze = .22; explode(q.x, q.z, 4, 60, true); dropScrap(q.x, q.z, 25); for (const z of [...G.zombies]) after(Math.random() * .6, () => hurtZombie(z, 9999, 0, 0)); G.level.queue = []; }
}
const _step = { x: 0, z: 0 };
function updateZombies(dt) {
  const P = G.P, nav = G.level.nav, Z = G.zombies; if ((G.floodT = (G.floodT || 0) - dt) <= 0) { G.floodT = .22; nav.flood(P.x, P.z); }
  for (const q of [...Z]) {
    if (q.hp <= 0) continue; q.st += dt; q.flash -= dt; q.chill -= dt; q.cd -= dt * (q.chill > 0 ? .5 : 1);
    if (q.burn > 0) { q.burn -= dt; if ((q.bt = (q.bt || 0) - dt) <= 0) { q.bt = .4; hurtZombie(q, 4 * G.stats.dmg * (1 + .1 * G.run.stage), 0, 0); if (q.hp <= 0) continue; } if (Math.random() < .3) Gfx.puff(q.x, 1.1 * q.scale, q.z, '#ff8a2a', { v: .5, vy: 2, life: .4, size: .34, lum: 1.8 }); }
    const mesh = q.spr.mesh; if (q.state === 'rise') { const T = q.T.boss ? 1.5 : .85, k = Math.min(1, q.st / T); mesh.position.set(q.x + Math.sin(q.st * 40) * .04, -3.1 * q.scale * (1 - k) * (1 - k * .3), q.z); if (Math.random() < .3) Gfx.puff(q.x, .1, q.z, '#ffffff', { v: 1.6, vy: 2, g: 7, life: .5, size: .25 }); q.spr.pose(screenAngle(Math.cos(q.ang), Math.sin(q.ang)), 0, q.flash > 0 ? 'white' : 'base'); if (k >= 1) { q.state = 'walk'; q.st = 0; q.spr.ghost.visible = true; } continue; }
    const dx = P.x - q.x, dz = P.z - q.z, d = Math.hypot(dx, dz) || 1; let vx = 0, vz = 0, sp = q.spd * (q.chill > 0 ? .45 : 1);
    if (q.T.boss) { const v = bossMove(q, dt, dx, dz, d); vx = v[0]; vz = v[1]; }
    else if (q.state === 'attack') { if (q.st > .3) { q.state = 'walk'; q.cd = .75; if (d < q.r + P.r + .5) hurtPlayer(q.T.dmg, q.x, q.z); } }
    else if (q.state === 'spit') { if (q.st > .5) { q.state = 'walk'; q.cd = 2.4 + Math.random(); Sound.play('shoot'); const a = Math.atan2(dz, dx); for (const o of G.run.stage > 5 ? [-.2, 0, .2] : [0]) orb(q.x, q.z, a + o, 6.8, q.T.dmg); } }
    else if (!P.dead) {
      const los = d < 14 && nav.clear(q.x, q.z, P.x, P.z); let ux = dx / d, uz = dz / d; if (!los && nav.step(q.x, q.z, _step)) { const l = Math.hypot(_step.x, _step.z) || 1; ux = _step.x / l; uz = _step.z / l; }
      const wob = q.id === 'runner' ? Math.sin(G.t * 3 + q.seed) * .35 : Math.sin(G.t * 1.3 + q.seed) * .2; if (los && d > 2.5) { const a = ux; ux -= uz * wob; uz += a * wob; }
      if (q.T.ranged && los && d < 7.5) { if (d < 4.5) { ux = -ux; uz = -uz; } else ux = uz = 0; if (q.cd <= 0 && d < 9.5) { q.state = 'spit'; q.st = 0; Gfx.burst(6, q.x, 1.4, q.z, '#c98bff', { v: 1, life: .4, size: .2, lum: 1.5 }); } }
      if (d < q.r + P.r + .22 && q.cd <= 0) { q.state = 'attack'; q.st = 0; } vx = ux * sp; vz = uz * sp; if (d < q.r + P.r) vx = vz = 0;
      q.ang = Math.atan2(los ? dz : uz, los ? dx : ux);
    }
    for (const o of Z) if (o !== q && o.state !== 'rise') { const ax = q.x - o.x, az = q.z - o.z, m = q.r + o.r; if (Math.abs(ax) < m && Math.abs(az) < m) { const l = Math.hypot(ax, az) || .01; if (l < m) { const w = (m - l) / l * 5 * (o.T.heavy ? 1.6 : q.T.heavy ? .2 : 1); vx += ax * w; vz += az * w; } } }
    const f = Math.exp(-dt * 7); q.kx *= f; q.kz *= f; q.x += (vx + q.kx) * dt; q.z += (vz + q.kz) * dt; q.bump = collide(q, Math.min(q.r, .75)); q.x = clamp(q.x, -HALF + .6, HALF - .6); q.z = clamp(q.z, -HALF + .6, HALF - .6);
    q.walk += Math.hypot(vx, vz) * dt * 2.6 / Math.sqrt(q.scale); const lunge = q.state === 'attack' ? Math.sin(Math.min(1, q.st / .3) * Math.PI) * .28 : 0;
    mesh.position.set(q.x + dx / d * lunge, 0, q.z + dz / d * lunge); mesh.scale.set(q.scale, q.scale * (1 + (q.state === 'spit' ? .08 * Math.sin(q.st * 30) : Math.sin(G.t * 4 + q.seed) * .015)), q.scale);
    q.spr.pose(screenAngle(Math.cos(q.ang), Math.sin(q.ang)), q.walk | 0, q.flash > 0 ? 'white' : q.chill > 0 ? 'cold' : q.burn > 0 ? 'burn' : 'base');
  }
  if (Math.random() < dt * Math.min(1, Z.length * .06)) Sound.play('groan');
}

// ---------- bosses ----------
function bossMove(q, dt, dx, dz, d) {
  const P = G.P, a = Math.atan2(dz, dx), rage = q.hp < q.max / 2, haste = rage ? .7 : 1, dmg = q.T.dmg; if (P.dead) return [0, 0];
  if (q.state === 'walk') {
    q.ang = a; if (d < q.r + P.r + .3 && q.cd <= 0) { q.cd = .9; hurtPlayer(dmg, q.x, q.z); }
    if (q.st > 2.1 * haste) { q.state = q.T.moves[q.move++ % q.T.moves.length]; q.st = 0; q.n = 0; q.go = false; }
    const l = G.level.nav.clear(q.x, q.z, P.x, P.z); let ux = dx / d, uz = dz / d; if (!l && G.level.nav.step(q.x, q.z, _step)) { const m = Math.hypot(_step.x, _step.z) || 1; ux = _step.x / m; uz = _step.z / m; } return d < q.r + .3 ? [0, 0] : [ux * q.spd, uz * q.spd];
  }
  const done = () => { q.state = 'walk'; q.st = 0; };
  const ring = (n, v, o) => { const s = Math.random() * TAU; for (let i = 0; i < n; i++) orb(q.x, q.z, s + i / n * TAU, v, dmg * .7, o); Sound.play('shoot'); };
  switch (q.state) {
    case 'charge':
      if (!q.go) { q.ang = a; if (!q.n) { q.n = 1; Sound.play('groan'); } if (Math.random() < .7) Gfx.puff(q.x, .3, q.z, '#ff7a5a', { v: 3, vy: 2, life: .4, size: .35 }); for (let i = 1; i < 6; i++) if (Math.random() < .5) Gfx.puff(q.x + Math.cos(a) * i * 1.4, .1, q.z + Math.sin(a) * i * 1.4, '#ff3a3a', { v: .2, life: .15, size: .4, lum: 1.5 }); if (q.st > .75 * haste) { q.go = true; q.st = 0; q.ca = a; q.struck = false; } return [0, 0]; }
      if (d < q.r + P.r + .25 && !q.struck) { q.struck = true; hurtPlayer(dmg * 1.3, q.x, q.z); } Gfx.puff(q.x, .2, q.z, '#ffffff', { v: 2, vy: 2, g: 5, life: .5, size: .5 });
      if (q.bump && q.st > .1) { Gfx.shake = .7; Sound.play('boom'); ring(rage ? 14 : 9, 5); done(); q.st = -.9; for (const p of [...G.props]) if (Math.hypot(p.x - q.x, p.z - q.z) < 2) hitProp(p, 99); } else if (q.st > .75) done(); return [Math.cos(q.ca) * 14.5, Math.sin(q.ca) * 14.5];
    case 'slam': { const T = .85 * haste, r = 2.6 + q.scale * .55; if (!q.n) { q.n = 1; Gfx.disc(q.x, q.z, r, T, '#ff2a3a'); } if (q.st > T) { Gfx.shake = .9; Sound.play('boom'); Gfx.disc(q.x, q.z, r, .35, '#ffffff', true); Gfx.burst(26, q.x, .2, q.z, '#ffffff', { v: 9, vy: 4, g: 8, life: .7, size: .5 }); if (d < r + .2) hurtPlayer(dmg * 1.4, q.x, q.z); ring(rage ? 18 : 12, 5.4); done(); } return [0, 0]; }
    case 'summon': if (!q.n) { q.n = 1; Sound.play('boss'); const k = G.zombies.length < 14 ? (rage ? 6 : 4) : 1; for (let i = 0; i < k; i++) { const s = spawnSpot(); if (s) spawn(Math.random() < .3 ? 'runner' : 'walker', s.x, s.z); } } if (q.st > .9) done(); return [0, 0];
    case 'blink': if (!q.n) { q.n = 1; Gfx.burst(26, q.x, 1, q.z, '#e8ecff', { v: 4, vy: 3, life: .8, size: .7, a: .8 }); Sound.play('dash'); q.spr.mesh.visible = false; q.hold = q.state; const s = spawnSpot(); if (s) { q.nx = s.x; q.nz = s.z; Gfx.disc(s.x, s.z, 1.4, .6, '#b7c4ff'); } else { q.nx = q.x; q.nz = q.z; } } if (q.st > .6) { q.x = q.nx; q.z = q.nz; q.spr.mesh.visible = true; Gfx.burst(26, q.x, 1, q.z, '#ffffff', { v: 4, vy: 3, life: .8, size: .7, a: .8 }); ring(rage ? 14 : 8, 4.6); done(); } return [0, 0];
    case 'fan': q.ang = a; if (q.st > .5 * haste) { q.st = 0; q.n++; const k = rage ? 4 : 3; for (let i = -k; i <= k; i++) orb(q.x, q.z, a + i * .17 + (q.n % 2 ? .08 : 0), 7.5, dmg * .7); Sound.play('shoot'); if (q.n >= 3) done(); } return [0, 0];
    case 'ring': if (q.st > .55 * haste) { q.st = 0; q.n++; ring(rage ? 22 : 16, 4.2 + q.n * .5, { turn: q.n % 2 ? .35 : -.35 }); if (q.n >= 3) done(); } return [0, 0];
    case 'rain': if (q.st > .24 * haste) { q.st = 0; q.n++; const x = P.x + P.vx * .3 + (Math.random() - .5) * (q.n % 3 ? 5 : .5), z = P.z + (Math.random() - .5) * (q.n % 3 ? 5 : .5); Gfx.disc(x, z, 1.35, .85, '#ff2a3a'); after(.85, () => { Gfx.disc(x, z, 1.35, .25, '#e8f4ff', true); Gfx.burst(10, x, .5, z, '#bfe6ff', { v: 4, vy: 5, g: 12, life: .6, size: .26 }); Sound.play('hit'); if (Math.hypot(P.x - x, P.z - z) < 1.5) hurtPlayer(dmg, x, z); }); if (q.n >= (rage ? 13 : 9)) done(); } return [0, 0];
    case 'spiral': if ((q.sp = (q.sp || 0) - dt) <= 0) { q.sp = .09; q.sa = (q.sa || 0) + .29; for (let i = 0; i < (rage ? 4 : 3); i++) orb(q.x, q.z, q.sa + i * TAU / (rage ? 4 : 3), 5, dmg * .6); if (Math.random() < .4) Sound.play('shoot'); } if (q.st > 2.8) done(); return [0, 0];
  }
  done(); return [0, 0];
}

// ---------- pickups and frame ----------
function updatePickups(dt) {
  const P = G.P, S = G.stats;
  G.coins = G.coins.filter(c => { c.t += dt; const d = Math.hypot(P.x - c.x, P.z - c.z); if (c.t > .35 && (d < S.reach || c.pull)) { const v = 9 + c.t * 3; c.x += (P.x - c.x) / (d || 1) * Math.min(v * dt, d); c.z += (P.z - c.z) / (d || 1) * Math.min(v * dt, d); if (d < .5) { G.run.scrap++; Sound.play('coin'); return false; } } else { c.vy -= 14 * dt; c.y += c.vy * dt; if (c.y < .2) { c.y = .2; c.vy = 0; c.vx *= .8; c.vz *= .8; } c.x += c.vx * dt; c.z += c.vz * dt; collide(c, .15); } return true; });
  G.flasks = G.flasks.filter(f => { if (Math.hypot(P.x - f.x, P.z - f.z) < 1 && G.run.hp < S.maxhp) { heal(20); return false; } return true; });
}
function tick(dt) {
  G.t += dt; for (const t of [...G.timers]) { t.t -= dt; if (t.t <= 0) { G.timers.splice(G.timers.indexOf(t), 1); t.f(); } }
  if (G.mode !== 'play') return; const L = G.level; G.run.time += dt; updatePlayer(dt); if (G.mode !== 'play') return; updateShots(dt); updateZombies(dt); updatePickups(dt);
  if (L.state === 'fight') {
    L.spawnT -= dt; if (L.queue.length && L.spawnT <= 0 && G.zombies.length < 36) { L.spawnT = .22 + Math.random() * .35; const s = spawnSpot(); if (s) spawn(L.queue.pop(), s.x, s.z); }
    if (!L.queue.length && L.spawnT <= 0 && !G.P.dead) { if (L.boss) { if (L.wave && !G.boss && !G.zombies.length) clearStage(); } else if (L.wave < L.waves ? G.zombies.length <= 2 : !G.zombies.length) { if (L.wave < L.waves) { nextWave(); L.spawnT = .8; } else clearStage(); } }
  }
}
function present(dt) {
  const P = G.P, S = G.stats, title = G.mode === 'title'; if (!P) return; Gfx.update(dt); const pm = P.spr.mesh, fall = P.dead ? 1 : 0;
  pm.position.set(P.x, 0, P.z); pm.scale.set(1 + fall * .15, fall ? .45 : 1 + Math.sin(G.t * 3) * .012, 1); pm.visible = !(P.inv > 0 && P.dashT <= 0 && !title && G.level.state === 'fight' && Math.sin(G.t * 45) > .3); P.spr.pose(title ? Math.PI / 2 : screenAngle(Math.cos(P.aim), Math.sin(P.aim)), P.moving && !title ? P.walk | 0 : 0);
  let tx = P.x, tz = P.z, jx = 0, jy = 0; if (title) { const wide = Gfx.w > 760; tx -= wide ? RIGHT.x * Gfx.viewH * .19 : UP.x * Gfx.viewH * .33; tz -= wide ? RIGHT.z * Gfx.viewH * .19 : UP.z * Gfx.viewH * .33; } else { const k = Input.touch ? (Input.aim ? 1.3 : 0) : clamp(Math.hypot(Input.mx - Gfx.w / 2, Input.my - Gfx.h / 2) / Gfx.h * 3.4, 0, 1.9); tx += Math.cos(P.aim) * k; tz += Math.sin(P.aim) * k; }
  const f = title ? 1 : 1 - Math.exp(-dt * 6); G.camX = lerp(G.camX, tx, f); G.camZ = lerp(G.camZ, tz, f); const sh = Gfx.shake * Gfx.shake * .55; jx = (Math.random() - .5) * sh; jy = (Math.random() - .5) * sh; Gfx.place(G.camX, G.camZ, jx, jy);
  Gfx.lamp.position.set(P.x + .6, 1.9, P.z + .6); Gfx.lamp.intensity = 3 + 17 * Gfx.theme.night;
  const set = (m, a, fn) => { m.count = a.length; a.forEach(fn); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
  set(Gfx.shots, G.shots.filter(b => !b.w.flame), (b, i) => { const big = b.w.blast ? 2.2 : 1; Gfx.setInst(Gfx.shots, i, b.x, .8, b.z, -Math.atan2(b.vz, b.vx), b.w.blast ? .55 : Math.min(1.5, Math.hypot(b.vx, b.vz) * .035), big, big, b.w.blast ? '#ff4a3a' : '#ff9a1f'); });
  set(Gfx.orbs, G.orbs.length ? G.orbs.flatMap(o => [o, o]) : [], (o, i) => i & 1 ? Gfx.setInst(Gfx.orbs, i, o.x + .12, .9, o.z + .12, 0, o.r * .55, o.r * .55, o.r * .55, '#ffd9ff') : Gfx.setInst(Gfx.orbs, i, o.x, .75, o.z, 0, o.r, o.r, o.r, '#7a1fe0'));
  set(Gfx.coins, G.coins, (c, i) => Gfx.setInst(Gfx.coins, i, c.x, c.y, c.z, G.t * 4 + i, 1, 1, 1, '#fff')); set(Gfx.flasks, G.flasks, (c, i) => Gfx.setInst(Gfx.flasks, i, c.x, .45 + Math.sin(G.t * 3) * .1, c.z, G.t * 2, 1.2, 1.2, 1.2, '#fff'));
  const n = S && !title ? S.lanterns : 0; set(Gfx.lanterns, Array(n).fill(0), (_, i) => { const a = G.t * 2.3 + i / n * TAU; Gfx.setInst(Gfx.lanterns, i, P.x + Math.cos(a) * 2.1, 1.1, P.z + Math.sin(a) * 2.1, 0, 1, 1, 1, '#fff'); });
  Gfx.render(); UI.draw(dt);
}
let _last = 0, _acc = 0, _slow = 0, _frames = 0;
function frame(now) {
  requestAnimationFrame(frame); if (G.manual) return; const raw = Math.min(.1, (now - _last) / 1000 || 0); _last = now;
  // step resolution down on slow machines
  _slow += raw; if (++_frames === 90) { const avg = _slow / 90; if (avg > .026 && Gfx.quality > .5 && !document.hidden) { Gfx.quality *= .8; Gfx.resize(); } _slow = _frames = 0; }
  const live = !UI.blocking(); if (live) { if (G.freeze > 0) G.freeze -= raw; else { _acc += raw; let k = 0; while (_acc >= 1 / 60 && k++ < 6) { _acc -= 1 / 60; tick(1 / 60); if (UI.blocking()) break; } if (k > 5) _acc = 0; } }
  present(live && G.freeze <= 0 ? raw : 0); Sound.music(G.mode === 'play' ? clamp(G.zombies.length / 14 + (G.boss ? .7 : 0), 0, 1) : 0);
}
