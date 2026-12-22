// ================= glue: state, update, drawing, HUD, settings =================
function xNewGame(carry) {
  G.x = { wallv: 2, night: 'normal', beacons: {}, visited: {}, q: 0, jobs: [], offers: [], kt: {}, stepV: STEPV, food: 80, hut: 1, stash: 0, box: [], work: 0, wlv: {}, rare: [], scouted: [], tele: [], acid: [], nums: [], bossSpawned: 0, nightsOk: 0 };
  G.hs = 0; G.p.slow = 0;
  if (VISIT) G.visit = VISIT;
  if (COOP.joining) G.coop = { guest: 1 };
  tipQ.length = 0; tipNow = null;
  G.crates.forEach((c, i) => c.id = 'c' + i); G.gold.forEach((g, i) => g.id = 'g' + i); G.spots.forEach((s, i) => s.id = 's' + i); G.cchests.forEach((c, i) => c.id = 'k' + i);
  G.npcs.forEach((n, i) => { if (n.isl) n.id = 'n' + i; });
  dogInit(); ranchInit();
  G.x.ids0 = { crates: G.crates.map(c => c.id), gold: G.gold.map(g => g.id), spots: G.spots.map(s => s.id), cchests: G.cchests.map(c => c.id), npcs: G.npcs.filter(n => n.id).map(n => n.id) };
}
let VISIT = null, goalT = 0;
function xUpdate(dt) {
  const p = G.p, x = G.x;
  p.slow = Math.max(0, (p.slow || 0) - dt); x.hurtT = Math.max(0, (x.hurtT || 0) - dt);
  for (const n of x.nums) { n.t += dt; n.y -= dt * 14; } x.nums = x.nums.filter(n => n.t < .9);
  applySeason(); if (G.dayLen !== SE().day && G.phase === 'day' && G.t < SE().day - 1) G.dayLen = SE().day; seasonHud();
  updateWeather(dt); updateHunger(dt); updateDefence(dt); updateTips(dt); updateAch(dt); updateDog(dt); updateRanch(dt); herdTick(dt); lootTick(dt); armTick(dt); stumpTick(); updateGroans(dt); updateBackup(dt); coopFrame(dt); updateAcid(dt); updateTele(dt); updateTrial(dt); updateNight(dt); updateShip(dt);
  // lava
  p.lava = false;
  if (LAVA.length && !armSet('ember') && p.layer === 0 && !p.boat && G.isle > 0 && ISLES[G.isle].kind === 'iron' && lavaAt(p.x, p.y) >= 0) { p.lava = true; if (p.inv <= 0) { toast('Lava! Get out!'); hurtPlayer(1, null); } }
  if (lit('jungle') && G.phase === 'day') for (const c of G.cells) if (c.st > 0 && c.st < 3) c.g += dt * .5;
  if ((goalT -= dt) <= 0) { goalT = .5; if (!G.visit && !coopGuest()) checkGoal(); }
  if (x.bannerT > 0 && (x.bannerT -= dt) <= 0) $('banner').classList.remove('on');
}
function xSunrise(msgs) {
  const x = G.x;
  if (lit('palm')) G.res.food += 2;
  if (lit('reef')) G.res.coins += 8;
  if ((x.hut || 1) >= 2 && G.p.hp < G.p.max) G.p.hp++;
  if (lit('palm') || lit('reef')) msgs.push('the beacons bring gifts');
  if (x.offerDay !== G.day) { x.offerDay = G.day; x.offers = makeOffers(); }
  dayDawn(msgs); harborDawn(msgs); luckyDawn(); wxSunrise(); seasonSunrise(msgs); ranchSunrise(msgs); crDawn(msgs); farmDawn(msgs); setTimeout(() => backupNow('morning'), 50);
}
function xIsle(i) {
  G.x.visited[i] = 1;
  for (const j of G.x.jobs) if (j.t === 'scout' && j.i === i && !G.x.scouted.includes(j.id)) { G.x.scouted.push(j.id); toast(`Scouted ${ISLES[i].name}! Report to the job board`); }
}
function xKill(z) {
  if (!G.noReward && armSet('watch')) G.res.coins += Math.ceil(z.coin * .5);
  const x = G.x; x.kt[z.type] = (x.kt[z.type] || 0) + 1; choirKill(z); meetKill(z); crewKill(z); if (z.type !== 'falselight') lootKill(z); if (smKill(z)) return;
  if (CAVEM[z.type]) { caveKill(z); if (z.type === 'brood') { x.bossKills = (x.bossKills || 0) + 1; if (x.boss === z) x.boss = null; for (let k = 0; k < 4; k++) burst(z.x, z.y - 10, ['#cfc6e6', '#f0708a', '#ffffff', '#b6f05a'][k], 16, 60); G.shake = .5; G.hs = .25; setTimeout(jingle, 300); } return; }
  if (z.type === 'magma') { tele(z.x, z.y - 2, 16, .35, 'lava', 1, z); }
  if (z.type === 'mother' || z.type === 'warden') { x.bossKills = (x.bossKills || 0) + 1; if (x.boss === z) x.boss = null; for (let k = 0; k < 5; k++) burst(z.x, z.y - 14, ['#fff3c4', '#ffd24a', '#ffffff', '#cfe8ff', '#ff9a2e'][k], 18, 65); G.shake = .5; G.hs = .3; setTimeout(jingle, 300); return z.type === 'mother' ? motherDown() : wardenDown(); }
  if (z.boss) {
    x.bossKills = (x.bossKills || 0) + 1; if (x.boss === z) x.boss = null;
    for (let k = 0; k < 5; k++) burst(z.x, z.y - 12, ['#ffd24a', '#ff9a2e', '#ffffff', '#9cc47f', '#e5484d'][k], 16, 60);
    G.shake = .5; G.hs = .25; sfx(60, .8, 'sawtooth', .08, -20); setTimeout(jingle, 300);
    if (z.type === 'captain' && x.trial && x.trial.kind === 'reef') { trialWin(); return; }
    banner(`${BOSSN[z.type]} is defeated!`, `+${z.coin} coins and a treasure.`); setTimeout(() => G && running && rollLoot('gold'), 1800);
  }
}
function xHit(z, dmg) {
  const p = G.p;
  if (p.atk > .12 && z.layer === p.layer && Math.hypot(z.x - p.x, z.y - p.y) < 40) { G.hs = Math.max(G.hs, z.boss ? .07 : .045); if (dmg >= 3) G.shake = Math.max(G.shake, .1); }
  dmgNum(z.x, z.y - (z.boss ? 30 : 16), dmg, z.boss ? '#ffd24a' : dmg >= 4 ? '#ff9a2e' : '#ffffff');
  return dmg;
}
function dmgNum(x, y, v, col, pre) { if (!SET.nums || !G.x) return; G.x.nums.push({ x: x + (rand() - .5) * 6, y, v, col, t: 0, pre }); }
function xUse(k) {
  if (FOODS[k] && k !== 'food') return eatThing(k);
  if (luckyUse(k) || armUse(k)) return true;
  if (XRES[k]) { toast(`${iname(k)}: ${XRES[k][1]}`); return true; }
  return false;
}
function xContext() {
  if (coopGuest()) return guestHere(); const hc = hutContext(); if (hc) return hc;
  const p = G.p; if (p.layer !== 0 || p.boat) return null;
  for (let i = 1; i < ISLES.length; i++) { const s = ISLES[i], B = s.bc; if (!B || Math.abs(p.x - B.x) > 60 || Math.abs(p.y - B.y) > 60) continue;
    const tr = G.x.trial;
    if (tr && tr.i === i && tr.kind === 'jungle') { const k = s.pillars.findIndex(q => Math.hypot(q.x - p.x, q.y + 2 - p.y) < 12); if (k >= 0) return { t: tr.show ? 'Watch the stones…' : 'Touch the glyph stone', fn: () => touchPillar(k) }; }
    if (Math.hypot(p.x - B.x, p.y - B.y - 3) < 16) {
      if (G.x.beacons[i]) return { t: `${s.name} beacon: lit`, fn: () => toast(PERK[s.kind]) };
      if (tr) return { t: tr.i === i ? `${TRIAL[s.kind][0]}!` : 'Finish your other trial first', fn: attack };
      const c = BEACON_COST[s.kind]; return { t: `${has(c) ? 'Light the beacon' : 'Beacon needs'}: ${costTxt(c)}`, fn: () => startTrial(i) }; }
  }
  const dg = dogContext(); if (dg) return dg;
  const rc = farmContext() || (p.ride ? null : ranchContext()); if (rc) return rc;
  const dc = defContext(); if (dc) return dc;
  const ck = cookContext(); if (ck) return ck;
  if (Math.abs(p.x - FIRE.x) < 200 && Math.abs(p.y - FIRE.y) < 200) {
    if (Math.hypot(p.x - BOARD.x, p.y - BOARD.y - 3) < 13) return { t: 'Job board', fn: openJobs };
    if (Math.hypot(p.x - STASH.x, p.y - STASH.y - 3) < 13) return G.x.stash ? { t: 'Open camp stash', fn: openStash } : { t: `Build a stash (${costTxt(STASH_COST[1])})`, fn: () => { if (!has(STASH_COST[1])) return toast(`A stash needs ${costTxt(STASH_COST[1])}`); pay(STASH_COST[1]); G.x.stash = 1; burst(STASH.x, STASH.y - 4, '#e8a865', 12); jingle(); toast('Stash built: 20 safe slots'); } };
    if (Math.hypot(p.x - WORK.x, p.y - WORK.y - 3) < 17) return G.x.work ? { t: 'Workshop: upgrade weapons', fn: openWorkshop } : { t: `Build a workshop (${costTxt(WORK_COST)})`, fn: () => { if (!has(WORK_COST)) return toast(`A workshop needs ${costTxt(WORK_COST)}`); pay(WORK_COST); G.x.work = 1; burst(WORK.x, WORK.y - 8, '#e8a865', 16, 35); jingle(); toast('Workshop built: upgrade your weapons here'); } };
  }
  if (Math.hypot(p.x - PYRE.x, p.y - PYRE.y - 3) < 16 && (litCount() > 0 || G.x.signal)) return signalContext();
  return null;
}
function visitContext() { return { t: `Visiting ${G.visit}'s camp · Esc to leave`, fn: () => {} }; }
function banner(t, d) { const b = $('banner'); b.querySelector('b').textContent = t; b.querySelector('span').textContent = d || ''; b.classList.add('on'); if (G && G.x) G.x.bannerT = 5.5; }

// ---- drawing ----
function drawZombies(L, layer) {
  for (const z of G.zs) { z._e = null; if (z.layer !== layer || !vis(z.x, z.y, z.boss ? 60 : 40)) continue;
    if (smDraw(z, L, layer)) continue;
    if (z.under > 0) { L.push([z.y, () => { ctx.fillStyle = '#8a4e2b'; ctx.fillRect(Math.round(z.x) - 4, Math.round(z.y) - 1, 8, 2); ctx.fillStyle = '#6b3a22'; ctx.fillRect(Math.round(z.x) - 2, Math.round(z.y) - 2 - Math.floor(time * 8) % 2, 4, 1); }]); continue; }
    if (z.type === 'creeper' && !z.awake) { L.push([z.y, () => at('bush', z.x - 6, z.y - 8)]); continue; }
    L.push([z.y, () => {
      const water = layer === 0 && tAt(z.x, z.y) <= 1 && !wkDeck(z.x, z.y) && !z.boss && !iced(), hy = Math.round(z.hy || 0);
      if (z.type === 'ghost') ctx.globalAlpha = .45 + Math.sin(time * 5 + z.wob) * .15;
      if (z.boss) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(z.x, z.y, 14, 4, 0, 0, 6.29); ctx.fill(); }
      if (hy) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(Math.round(z.x) - 4, Math.round(z.y) - 1, 8, 2); }
      const sq = z.flash > 0 && !water; if (sq) { ctx.save(); ctx.translate(z.x, z.y); ctx.scale(1.2, .8); ctx.translate(-z.x, -z.y); }
      const r = z.type === 'mother' || z.type === 'warden' ? drawLampBoss(z) : z.type === 'stalker' ? drawStalker(z) : castScaled(z, hy, water) || feet8(z.type, z.x, z.y - hy, heading(z), z.flash > 0, water && z.type !== 'stalker' ? 7 : 0);
      if (sq) ctx.restore(); zExtras(z);
      ctx.globalAlpha = 1;
      if (water) { px(z.x - 6, z.y, '#eef9fb'); px(z.x + 5, z.y, '#eef9fb'); }
      if (z.type === 'magma' && rand() < .15) G.parts.push({ x: z.x + (rand() - .5) * 8, y: z.y - 8, vx: 0, vy: -12, life: .4, col: '#ff9a2e', layer });
      if (z.type === 'frost' && rand() < .06) G.parts.push({ x: z.x + (rand() - .5) * 8, y: z.y - 10, vx: 0, vy: 6, life: .5, col: '#ffffff', layer });
      if (!z.boss && z.max > 2 && z.hp < z.max) { ctx.fillStyle = '#2b2a33'; ctx.fillRect(Math.round(z.x) - 5, Math.round(z.y) - 18 - hy, 10, 3); ctx.fillStyle = '#e5484d'; ctx.fillRect(Math.round(z.x) - 4, Math.round(z.y) - 17 - hy, Math.max(1, Math.round(8 * z.hp / z.max)), 1); }
      z._e = { r, water };
    }]); }
}
function xDrawTop(layer) {
  armTop();
  const x = G.x, p = G.p, bob = Math.floor(time * 2) % 2;
  if (layer === 0) {
    for (const o of x.tele) { const k = Math.min(1, o.t / o.dur); if (o.kind === 'slam' || o.kind === 'lava' && o.dur < .5) continue;
      ctx.strokeStyle = o.kind === 'lava' ? (Math.floor(time * 10) % 2 ? '#ff9a2e' : '#e5484d') : '#e5484d'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r, o.r * .75, 0, 0, 6.29); ctx.stroke();
      ctx.fillStyle = o.kind === 'lava' ? 'rgba(255,106,46,.35)' : 'rgba(229,72,77,.3)'; ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r * k, o.r * .75 * k, 0, 0, 6.29); ctx.fill();
      if (o.kind === 'lava') { const h = (1 - k) * 90; ctx.fillStyle = '#2b2a33'; ctx.fillRect(Math.round(o.x) - 2, Math.round(o.y - h) - 2, 5, 5); ctx.fillStyle = '#ff9a2e'; ctx.fillRect(Math.round(o.x) - 1, Math.round(o.y - h) - 1, 3, 3); } }
    for (const a of x.acid) { const k = Math.min(1, a.t / a.dur), xx = a.x0 + (a.x1 - a.x0) * k, yy = a.y0 + (a.y1 - a.y0) * k - Math.sin(k * Math.PI) * 24;
      if (a.t < 0) continue; if (!drawGlob(a, xx, yy, k)) { ctx.fillStyle = '#2b2a33'; ctx.fillRect(Math.round(xx) - 2, Math.round(yy) - 2, 4, 4); ctx.fillStyle = '#bfe05a'; ctx.fillRect(Math.round(xx) - 1, Math.round(yy) - 1, 2, 2); } px(a.x1, a.y1, 'rgba(191,224,90,.6)'); }
    for (const b of G.bags) if (b.grave && b.layer === 0 && vis(b.x, b.y)) at('b_skull', b.x - 5, b.y - 21 - bob);
    for (let i = 1; i < ISLES.length; i++) { const B = ISLES[i].bc; if (B && !x.beacons[i] && vis(B.x, B.y) && Math.hypot(p.x - B.x, p.y - B.y) < 90) at('b_ex', B.x - 5, B.y - (ISLES[i].lh ? 72 : 36) - bob); }
    if (vis(BOARD.x, BOARD.y) && x.jobs.some(j => jobProg(j) >= jobGoal(j))) at('b_coin', BOARD.x - 5, BOARD.y - 26 - bob); else if (vis(BOARD.x, BOARD.y) && x.offerDay !== G.day && G.phase === 'day') at('b_ex', BOARD.x - 5, BOARD.y - 26 - bob);
    const tr = x.trial; if (tr && tr.hp != null && tr.kind !== 'jungle' && tr.kind !== 'reef') { const B = ISLES[tr.i].bc, w = 24; ctx.fillStyle = '#2b2a33'; ctx.fillRect(B.x - w / 2 - 1, B.y - 41, w + 2, 4); ctx.fillStyle = '#ffd24a'; ctx.fillRect(B.x - w / 2, B.y - 40, Math.max(0, Math.round(w * tr.hp / tr.max)), 2); }
  }
  if (layer === 0) { dayTop(); questTop(); meetTop(); harborTop(); friendsTop(); drawGuides(); } else cavesTop();
  for (const n of x.nums) { if (n.t > .6 && Math.floor(n.t * 20) % 2) continue; drawNum(n.v, n.x, n.y, n.col); if (n.pre === '+') { ctx.fillStyle = n.col; const w = String(n.v).length * 4; ctx.fillRect(Math.round(n.x - w / 2) - 4, Math.round(n.y) + 2, 3, 1); ctx.fillRect(Math.round(n.x - w / 2) - 3, Math.round(n.y) + 1, 1, 3); } }
}
function xLights(lights, fl) {
  wxLights(lights); defLights(lights, fl); dogLights(lights); lootLights(lights); mateLight(lights);
  const x = G.x, p = G.p;
  if (lit('light') && lights[3]) lights[3][2] *= 1.4;
  for (let i = 1; i < ISLES.length; i++) { const B = ISLES[i].bc; if (B && x.beacons[i] && !ISLES[i].lh) lights.push([B.x, B.y - 16, 64 + fl, 'fire']); if (ISLES[i].lh && x.beacons[i]) lights.push([B.x, B.y - 44, 90 + fl, 'warm']); }
  markLights(lights, fl); dayLights(lights); harborLights(lights, fl); afterLights(lights, fl); smLights(lights, fl);
  for (const l of LAVA) if (Math.abs(l.x - p.x) < 300 && Math.abs(l.y - p.y) < 300) lights.push([l.x, l.y, l.r * 2.2 + fl, 'fire']);
  if (x.work) lights.push([WORK.x - 8, WORK.y - 8, 20 + fl, 'fire']);
  if ((x.hut || 1) >= 3) lights.push([O.x + 43, O.y + 101, 22 + fl, 'fire']);
  if (x.final || x.won) lights.push([PYRE.x, PYRE.y - 12, 110 + fl * 2, 'fire']);
  if (x.ship) { const q = shipPos(x.ship); lights.push([q.x, q.y - 20, 60, 'warm']); }
  for (const z of G.zs) if (z.layer === 0 && Math.abs(z.x - p.x) < 260 && Math.abs(z.y - p.y) < 220) { if (z.type === 'magma') lights.push([z.x, z.y - 6, 18, 'fire']); else if (z.type === 'ghost') lights.push([z.x, z.y - 6, 14, 'ghost']); }
  if (G.isle > 0 && ISLES[G.isle].kind === 'light') nodeGrid.query(p.x - 220, p.y - 180, p.x + 220, p.y + 180, n => { if (n.k === 'lily' && n.hp > 0) lights.push([n.x, n.y - 3, 12, 'ghost']); });
  for (const a of x.acid) if (a.t >= 0) lights.push([a.x1, a.y1, 8, 'acid']);
  if (x.night === 'fog') for (const L of lights) L[2] *= .68;
}
const nightAlpha = () => Math.max(.25, Math.min(.92, (({ fog: .86, blood: .8, final: .8 })[G.x.night] || .76) + .07 * wxNow().oc - .55 * wxFlashI()));
const darkRGB = () => G.x.night === 'blood' ? '30,3,12' : G.x.night === 'fog' ? '22,26,44' : '8,12,44';
const flake = (k, sp, vx) => { const h1 = hash(k, 3), h2 = hash(k, 9); return [((h1 * VW + time * vx * (1 + h2)) % VW + VW) % VW, ((h2 * VH + time * sp * (.6 + h1)) % VH + VH) % VH]; };
function xAtmos() {
  const x = G.x, p = G.p, kind = G.isle > 0 && p.layer === 0 ? ISLES[G.isle].kind : '', night = G.phase !== 'day';
  if (p.layer === 1) return;
  const bl = x.trial && x.trial.kind === 'frost';
  if (kind === 'frost' || bl) { ctx.fillStyle = '#ffffff'; for (let k = 0; k < (bl ? 160 : 50); k++) { const [a, b] = flake(k, bl ? 70 : 18, bl ? -90 : -8); ctx.fillRect(Math.round(a), Math.round(b), 1, 1); } if (bl) { ctx.fillStyle = 'rgba(230,240,255,.28)'; ctx.fillRect(0, 0, VW, VH); } }
  if (kind === 'iron') { for (let k = 0; k < 30; k++) { const [a, b] = flake(k + 500, -14, 4); px(a, b, k % 3 ? 'rgba(120,110,120,.7)' : '#ff9a2e'); } ctx.fillStyle = 'rgba(90,40,30,.08)'; ctx.fillRect(0, 0, VW, VH); }
  if (kind === 'jungle' && night) for (let k = 0; k < 18; k++) { const [a, b] = flake(k + 900, 3, 5); if (Math.sin(time * 3 + k) > .2) px(a + Math.sin(time + k) * 6, b, '#e7ff8a'); }
  if (kind === 'light' || x.night === 'fog') { const a = (kind === 'light' ? .12 : 0) + (x.night === 'fog' ? .22 : 0) + (night && kind === 'light' ? .08 : 0); ctx.save(); ctx.globalAlpha = a;
    for (let k = 0; k < 4; k++) { const y = ((k * 97 + time * 4) % (VH + 60)) - 30, w = VW * 1.4, xx = -((time * (6 + k * 2) + k * 140) % (w * .5)); const g = ctx.createLinearGradient(0, y - 24, 0, y + 24); g.addColorStop(0, 'rgba(220,226,240,0)'); g.addColorStop(.5, 'rgba(220,226,240,1)'); g.addColorStop(1, 'rgba(220,226,240,0)'); ctx.fillStyle = g; ctx.fillRect(xx, y - 24, w, 48); }
    ctx.restore(); }
  if (x.night === 'blood' && G.dark > 0) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(255,110,110,${.55 * G.dark})`; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
}
function hurtFlash() { postFx(); wxFlash(); const t = G.x && G.x.hurtT; if (!t) return; ctx.save(); ctx.globalAlpha = Math.min(1, t * 2.2) * .45; ctx.drawImage(redVig(), 0, 0); ctx.restore(); }
let rv = null; function redVig() { if (!rv || rv.width !== VW || rv.height !== VH) { rv = mk(VW, VH, g => { const m = Math.max(VW, VH), gr = g.createRadialGradient(VW / 2, VH / 2, m * .25, VW / 2, VH / 2, m * .7); gr.addColorStop(0, 'rgba(229,72,77,0)'); gr.addColorStop(1, 'rgba(229,72,77,1)'); g.fillStyle = gr; g.fillRect(0, 0, VW, VH); }); } return rv; }
function xMini(g) {
  const x = G.x; harborMini(g); herdMini(g); wkMini(g); dayMini(g); questMini(g); meetMini(g); dogMini(g); miniPins(g); coopMini(g); choirMini(g); postsMini(g); storyMini(g); if (TEMP && x.templeOpen && x.templeDone !== 2) { g.fillStyle = '#1a1224'; g.fillRect((TEMP.x / MMS | 0) - 2, (TEMP.y / MMS | 0) - 2, 5, 5); g.fillStyle = '#cfe8ff'; g.fillRect((TEMP.x / MMS | 0) - 1, (TEMP.y / MMS | 0) - 1, 3, 3); }
  for (let i = 1; i < ISLES.length; i++) { const B = ISLES[i].bc; if (!B) continue; g.fillStyle = '#2b2a33'; g.fillRect((B.x / MMS | 0) - 2, (B.y / MMS | 0) - 2, 5, 5); g.fillStyle = x.beacons[i] ? (Math.floor(time * 3) % 2 ? '#ffd24a' : '#ff9a2e') : '#b0adbb'; g.fillRect((B.x / MMS | 0) - 1, (B.y / MMS | 0) - 1, 3, 3); }
  if (litCount() > 0) { g.fillStyle = x.signal ? '#ff9a2e' : '#8d8a99'; g.fillRect((PYRE.x / MMS | 0) - 1, (PYRE.y / MMS | 0) - 1, 2, 2); }
  if (x.grave) { g.fillStyle = '#ffffff'; g.fillRect((x.grave.x / MMS | 0) - 1, (x.grave.y / MMS | 0), 3, 1); g.fillRect((x.grave.x / MMS | 0), (x.grave.y / MMS | 0) - 1, 1, 3); }
  if (x.boss && x.boss.layer === 0) { g.fillStyle = Math.floor(time * 4) % 2 ? '#e5484d' : '#ffffff'; g.fillRect((x.boss.x / MMS | 0) - 1, (x.boss.y / MMS | 0) - 1, 3, 3); }
}
// ---- HUD ----
{
  const tl = $('tl'); el('button', { class: 'panel', id: 'goal', 'aria-label': 'Current goal' }, tl);
  $('goal').onclick = () => { if (running && !paused && !G.visit) openMenu('goals'); };
  el('div', { class: 'panel', id: 'bossbar', hidden: '', html: '<b></b><span class="bar"><i></i></span>' }, $('frame').querySelector('.hud'));
  el('div', { class: 'panel', id: 'banner', html: '<b></b><span></span>' }, $('frame').querySelector('.hud'));
  el('div', { class: 'panel', id: 'visitbar', hidden: '', html: '<span></span><button class="btn small" id="visitleave">Leave (Esc)</button>' }, $('frame').querySelector('.hud'));
}
function xHud() {
  const x = G.x, g = $('goal');
  if (G.visit) { g.hidden = true; } else { const s = STEPS[x.q] || STEPS[STEPS.length - 1], tr = x.trial; let t;
    if (tr) t = tr.dur ? `${TRIAL[tr.kind][0]}: ${Math.max(0, Math.ceil(tr.dur - tr.t))}s` : tr.kind === 'jungle' ? `${TRIAL[tr.kind][0]}: round ${tr.round}/3` : TRIAL[tr.kind][0];
    else t = `★ ${s.t}${s.p ? ' ' + s.p() : ''}`;
    const ml = !tr && meetLine(); if (ml) t = ml;
    const jd = x.jobs.filter(j => jobProg(j) >= jobGoal(j)).length; if (!tr && jd) t += ` · ${jd} job${jd > 1 ? 's' : ''} to claim`;
    g.hidden = false; if (g.textContent !== t) g.textContent = t; g.classList.toggle('trial', !!tr); }
  const b = x.boss, bb = $('bossbar');
  if (b && b.hp > 0) { bb.hidden = false; bb.querySelector('b').textContent = BOSSN[b.type]; bb.querySelector('i').style.width = Math.max(0, 100 * b.hp / b.max) + '%'; } else bb.hidden = true;
  const night = G.phase !== 'day';
  if (night && x.night !== 'normal' && G.p.layer === 0) $('ptext').textContent = ({ fog: 'FOG ', blood: 'BLOOD MOON ', siege: 'SIEGE ', final: 'LAST NIGHT ' })[x.night] + G.day;
  wxHud(night); bellyHud(); coachHud();
  $('phase').classList.toggle('blood', night && x.night === 'blood');
  $('crewn').textContent = `${G.members.length}/${beds()}`;
}
// ---- settings ----
{
  const ov = el('div', { class: 'over', id: 'settings', hidden: '' }, $('frame'));
  ov.innerHTML = `<div class="card"><h2>Settings</h2>
  <label class="field">Music volume <input type="range" id="s_music" min="0" max="1" step="0.05"></label>
  <label class="field">Sound effects <input type="range" id="s_sfx" min="0" max="1" step="0.05"></label>
  <label class="chk"><input type="checkbox" id="s_shake"> Screen shake</label>
  <label class="chk"><input type="checkbox" id="s_nums"> Damage numbers</label>
  <label class="chk"><input type="checkbox" id="s_shadows"> Lighting effects (shadows, reflections, glow)</label>
  <label class="chk"><input type="checkbox" id="s_flash"> Lightning flashes</label>
  <p class="fine" id="s_q"></p>
  <div class="field">Touch buttons<div class="ltabs" role="group" aria-label="Touch button size"><button type="button" class="btn small" data-ts="s">Small</button><button type="button" class="btn small" data-ts="m">Medium</button><button type="button" class="btn small" data-ts="l">Large</button></div></div>
  <label class="chk"><input type="checkbox" id="s_lefty"> Left-handed touch layout (action button on the left)</label>
  <p class="fine">Settings are kept on this device.</p>
  <div class="row"><button class="btn" id="s_done">Done</button></div></div>`;
  const sync = () => { $('s_music').value = SET.music; $('s_sfx').value = SET.sfx; $('s_shake').checked = SET.shake; $('s_nums').checked = SET.nums; $('s_shadows').checked = SET.shadows; $('s_flash').checked = SET.flash; $('s_q').textContent = `Effects quality: ${QNAME[QUAL.tier]}` + (QUAL.tier && (SET.qual ?? 'auto') === 'auto' ? ' (lowered automatically to keep the game smooth)' : ''); $('s_lefty').checked = SET.lefty; ov.querySelectorAll('[data-ts]').forEach(b => { b.classList.toggle('on', b.dataset.ts === SET.touch); b.setAttribute('aria-pressed', b.dataset.ts === SET.touch); }); };
  $('s_music').oninput = e => { SET.music = +e.target.value; saveSet(); };
  $('s_sfx').oninput = e => { SET.sfx = +e.target.value; saveSet(); };
  $('s_sfx').onchange = () => sfx(660, .1, 'square', .05);
  $('s_shake').onchange = e => { SET.shake = e.target.checked; saveSet(); };
  $('s_nums').onchange = e => { SET.nums = e.target.checked; saveSet(); };
  $('s_shadows').onchange = e => { SET.shadows = e.target.checked; saveSet(); };
  $('s_flash').onchange = e => { SET.flash = e.target.checked; saveSet(); };
  $('s_lefty').onchange = e => { SET.lefty = e.target.checked; saveSet(); };
  ov.querySelectorAll('[data-ts]').forEach(b => b.onclick = () => { SET.touch = b.dataset.ts; saveSet(); sync(); });
  let back = null;
  window.openSettings = from => { back = from; sync(); ov.hidden = false; if (from) $(from).hidden = true; $('s_done').focus({ preventScroll: true }); ov.querySelector('.card').scrollTop = 0; };
  $('s_done').onclick = () => { ov.hidden = true; if (back) $(back).hidden = false; };
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); $('s_done').click(); } });
  const pr = $('paused').querySelector('.row'); el('button', { class: 'btn', id: 'psettings', text: 'Settings' }, pr).onclick = () => openSettings('paused');
  el('button', { class: 'btn', id: 'pboard', text: 'Leaderboard' }, pr).onclick = () => openBoard('paused');
  $('restart').textContent = 'Start over';
  const tr = $('title').querySelector('.row'); el('button', { class: 'btn', id: 'tsettings', text: 'Settings' }, tr).onclick = () => openSettings('title');
}
// ---- death and victory cards ----
{
  const row = $('dead').querySelector('.row'); const w = el('button', { class: 'btn', id: 'wake', text: 'Wake up at camp' }); row.insertBefore(w, row.firstChild);
  w.onclick = wakeUp; $('dead').querySelector('h2').textContent = 'You fell…'; $('again').textContent = 'Start over';
  $('again').onclick = () => { const b = $('again'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Erase your save? Tap again'; return; } delete b.dataset.sure; b.textContent = 'Start over'; start(); autosave(); };
  const ov = el('div', { class: 'over', id: 'win', hidden: '' }, $('frame'));
  ov.innerHTML = `<div class="card win"><h2>Rescued!</h2><p>The ship drops anchor by your dock. Your people climb aboard, singing. Last Light Harbor kept its light.</p><ul id="winstats" class="stats"></ul>
    <div class="row"><button class="btn" id="wincont">Keep playing</button><button class="btn" id="wintitle">Back to title</button></div><p class="fine">The game goes on after this: ships come to your dock, the harbor can be rebuilt, and the nights stay dangerous.</p></div>`;
  $('wincont').onclick = () => { ov.hidden = true; paused = false; G.x.ship = null; G.x.aftSeen = 0; autosave(); };
  $('wintitle').onclick = () => { ov.hidden = true; G.x.ship = null; autosave(); running = false; paused = false; pendingSave = homeSave(); showTitle(pendingSave); };
}
XT.startTrial = startTrial; XT.trialWin = () => trialWin(); XT.spawnBoss = t => spawnBoss(t); XT.openJobs = () => openJobs(); XT.openStash = () => openStash(); XT.openWorkshop = () => openWorkshop();
XT.showVictory = () => showVictory(); XT.startRescue = () => startRescue(); XT.ISLES = ISLES; XT.LAVA = LAVA; XT.PYRE = () => PYRE; XT.BOARD = BOARD; XT.STASH = STASH; XT.WORK = WORK; XT.STEPS = STEPS;
XT.addZombie = (t, x, y, n) => addZombie(t, x, y, false, 0, !!n); XT.touchPillar = k => touchPillar(k); XT.hurtPlayer = d => hurtPlayer(d, null); XT.casino = () => casinoLimits(); XT.hurt = (z, d) => { hurtZombie(z, d, 1, 0, 1); G.zs = G.zs.filter(q => q.hp > 0); }; XT.wakeUp = () => wakeUp(); XT.xContext = () => xContext();
