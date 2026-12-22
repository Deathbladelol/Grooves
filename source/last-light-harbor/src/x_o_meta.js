// ================= guided first days, first-time tips, map pins, achievements =================
// two new story steps after the first night: grow food, then cook it
STEPS.splice(5, 0,
  { t: 'Harvest a crop', h: 'The beds by the hut grow carrots. Water them with a watering can (Tools tab) or wait for rain, then harvest when they ripen.', done: () => (G.x.harvests || 0) >= 1, r: { seed_corn: 2, seed_herb: 1 } },
  { t: 'Cook a meal at the camp fire', h: 'Stand at the camp fire and use it (Space or A). Roast carrots need 2 food. Meals fill your belly, and a full belly heals you over time.', done: () => (G.x.cooked || 0) >= 1, r: { seed_pumpkin: 2 } });
const STEPV = 2; // saves from before the two new steps get their place moved forward
// ---- coach card: what to do next, with the right buttons for keyboard, touch or controller ----
const KL = {
  act: ['Space', 'the A button', 'Ⓐ'], craft: ['C', 'the Craft button', 'D-pad ↓'], build: ['B', 'the Build button', 'D-pad ←'], bag: ['I', 'the Bag button', 'D-pad ↑'],
  map: ['M', 'the map', 'the View button'], use: ['E', 'the hotbar slot (tap it twice)', 'Ⓧ'], ability: ['Q', 'the ★ button', 'Ⓨ'], dig: ['G', 'the Dig button', 'LT'], eat: ['F', 'the hotbar slot (tap food twice)', 'D-pad →'],
  move: ['WASD', 'the left side of the screen', 'the left stick'], pause: ['Esc', 'the II button', 'Start'], hot: ['1-5', 'the hotbar', 'LB / RB'],
};
const keyL = k => KL[k] ? KL[k][INPUT === 'pad' ? 2 : INPUT === 'touch' ? 1 : 0] : k;
const fillKeys = s => esc(s).replace(/\{(\w+)\}/g, (_, k) => `<b>${esc(keyL(k))}</b>`);
const GUIDE = [
  'Walk ({move}) to the cracked fence with the hammer bubble and press {act} to fix it. Each fix costs 1 wood.',
  'Walk up to a tree and press {act} to chop it. Trees give 2 wood.',
  'Press {craft} to open crafting. In the Tools tab, craft a pickaxe so you can mine rocks.',
  'Press {build} for builder mode. Pick the torch post and press {act} to place it. Press {build} again to leave.',
  'Night falls soon. Zombies walk out of the sea. Stay inside the fence near the fire and press {act} to fight.',
  'Farm beds are by the hut. Water dry beds, wait for the crop to ripen, then press {act} to harvest.',
  'Go to the camp fire and press {act} to cook. Roast carrots fill your belly so you heal on your own.',
  'Build a tent (2 tents give 2 beds). People with a ! bubble out on the island want to join you.',
  'Press {craft}, Tools tab: a raft needs 16 wood and 8 fiber.',
  'Walk onto the dock and press {act} to launch your raft. Sail into another island\'s beach to land.',
];
const TIPS = {
  night: ['Your first night', 'Zombies come out of the sea at night and head for your fire. Fight at the fence, repair it with {act}, and hold until sunrise.'],
  hunger: ['Getting hungry', 'Your belly bar is low. Eat food ({eat}) or cook a meal at the camp fire. With a full belly you heal on your own.'],
  build: ['Builder mode', 'You vanish and get a cursor. Move it ({move}), place with {act}, switch pieces with {hot}, leave with {build}.'],
  cave: ['Underground', 'It\'s dark down here. Mine walls with a pickaxe, open chests, and climb back up at the ladder hole.'],
  boat: ['Sailing', 'Steer ({move}) to another island and sail into its beach to land. Fishing from a boat catches deep-sea fish.'],
  seed: ['Seeds!', 'Put seeds in your hotbar and pick them, then press {act} at an empty farm bed to plant. Corn, pumpkins and herbs cook into better meals.'],
  member: ['A new member', 'Members work during the day and sleep in tents at night. Feed them: each eats 1 food every morning.'],
  dog: ['A friend', 'The dog follows you, barks at zombies in the dark and digs up things it sniffs out. Press {act} next to it to pet it.'],
  map: ['Map pins', 'Tap or click the big map to drop a pin. Your newest pin shows an arrow on screen. Tap a pin again to remove it.'],
  turret: ['Turrets need ammo', 'Each load of 2 scrap gives 40 shots. Stand by a turret and press {act} to load it.'],
  pad: ['Controller connected', 'Move with the left stick, {act} to act, Ⓑ to go back, Start to pause. Menus: D-pad or stick to move, Ⓐ to pick, LB/RB to switch tabs.'],
  animals: ['Your farm', 'Walk up to the animal and press {act} to tell it to live here. Hold its favourite food and feed two grown ones to get a baby. Troughs, a water pump and a barn (Build menu) keep the herd fed, busy and safe at night.'],
  coop: ['Playing together', 'Your friend fights at your side. Zombies go for either of you. What your friend gathers goes home with them.'],
};
{
  el('div', { class: 'panel', id: 'coach', hidden: '', role: 'status', html: '<b></b><span></span><button class="btn small" id="coachx" aria-label="Hide tips">Got it</button>' }, $('tl'));
}
let tipQ = [], tipNow = null, tipT = 0;
function tip(k) { const x = G?.x; if (!x || G.visit || SET.tips === false) return; x.tips = x.tips || {}; if (x.tips[k] || tipQ.includes(k) || tipNow === k) return; x.tips[k] = 1; tipQ.push(k); }
$('coachx').onclick = () => { if (tipNow) { tipNow = null; tipT = 0; } else { G.x.guideOff = 1; } coachHud(true); };
function coachHud(force) {
  const c = $('coach'); if (!G || !G.x || !running) { c.hidden = true; return; }
  if (!tipNow && tipQ.length && !paused) { tipNow = tipQ.shift(); tipT = 9; }
  let head = '', body = '';
  if (tipNow) { [head, body] = TIPS[tipNow]; }
  else if (SET.tips !== false && !G.x.guideOff && !G.visit && G.x.q < GUIDE.length && !G.build && !G.x.trial) { head = `Goal ${G.x.q + 1}: ${STEPS[G.x.q].t}`; body = GUIDE[G.x.q]; }
  const k = head + body + INPUT;
  if (!head) { c.hidden = true; c.dataset.k = ''; return; }
  c.hidden = false; if (c.dataset.k === k && !force) return; c.dataset.k = k;
  c.querySelector('b').textContent = head; c.querySelector('span').innerHTML = fillKeys(body); $('coachx').textContent = tipNow ? 'Got it' : 'Hide guide';
}
function updateTips(dt) {
  if (tipNow && (tipT -= dt) <= 0) tipNow = null;
  const p = G.p, x = G.x;
  if (G.phase === 'day' && G.t > G.dayLen - 30 && G.day === 1) tip('night');
  if (G.build) tip('build'); if (p.layer === 1 && !wkHold(p.x, p.y)) tip('cave'); if (p.boat) tip('boat');
  if (['seed_corn', 'seed_pumpkin', 'seed_herb'].some(k => invCount(k))) tip('seed');
  if (G.members.length) tip('member');
  if (G.builds.some(b => b.kind === 'turret')) tip('turret');
  if ($('mapbox').classList.contains('big')) tip('map');
}
// arrow toward the current guide target
function guideTarget() {
  const x = G.x, p = G.p; if (p.layer !== 0 || x.guideOff || SET.tips === false || G.visit || x.q >= GUIDE.length) return null;
  const q = x.q;
  if (q === 0) { const w = campWalls().filter(w => w.hp < w.max).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; return w ? wallMid(w) : null; }
  if (q === 1) { let best = null, bd = 1e9; nodeGrid.query(p.x - 260, p.y - 200, p.x + 260, p.y + 200, n => { if (n.k === 'tree' && n.hp > 0) { const d = Math.hypot(n.x - p.x, n.y - p.y); if (d < bd) { bd = d; best = [n.x, n.y + 4]; } } }); return bd > 30 ? best : null; }
  if (q === 4) return G.phase !== 'day' || G.t > G.dayLen - 30 ? [FIRE.x, FIRE.y] : null;
  if (q === 5) { const c = G.cells.find(c => c.st === 3) || G.cells.find(c => c.st > 0 && !(c.wet > 0)) || G.cells[0]; return c ? [c.x + 6, c.y + 6] : null; }
  if (q === 6) return [FIRE.x, FIRE.y];
  if (q === 7) { const n = nearest(G.npcs, p.x, p.y, 900, o => [o.x, o.y], o => o.kind === 'recruit'); return n && beds() > G.members.length ? [n.x, n.y - 10] : null; }
  if (q === 9) return [(DOCK.x0 + DOCK.x1) / 2, DOCK.y0 + 12];
  return guideMore(q);
}
function edgeArrow(tx, ty, col, lab) {
  if (camActive()) { // the same arrow, measured on the screen itself
    const [px, py] = camW2S(tx, ty), M = 14 * SC, w = CAM.fw, h = CAM.fh; if (px > M && px < w - M && py > M * 1.7 && py < h - M) { arrowAt(tx, ty - 14 + Math.round(Math.sin(time * 5) * 2), Math.PI / 2, col); return; }
    const [qx, qy] = camW2S(G.p.x, G.p.y - 6), a = Math.atan2(ty - G.p.y, tx - G.p.x), ux = Math.cos(a), uy = Math.sin(a), k = Math.min((ux > 0 ? w - M - qx : qx - M) / Math.abs(ux || 1e-6), (uy > 0 ? h - M - qy : qy - M) / Math.abs(uy || 1e-6)), [ex, ey] = camS2W(qx + ux * k, qy + uy * k);
    arrowAt(ex, ey, a, col); if (lab) drawNum(Math.round(Math.hypot(tx - G.p.x, ty - G.p.y) / 8), ex - ux * 12, ey - uy * 12 - 3, col); return;
  }
  const sx = tx - camX, sy = ty - camY, m = 14;
  if (sx > m && sx < VW - m && sy > m + 10 && sy < VH - m) { const bob = Math.round(Math.sin(time * 5) * 2); arrowAt(tx, ty - 14 + bob, Math.PI / 2, col); return; }
  const cx = VW / 2, cy = VH / 2, dx = sx - cx, dy = sy - cy, k = Math.min((VW / 2 - m) / Math.abs(dx || 1e-6), (VH / 2 - m) / Math.abs(dy || 1e-6));
  const ex = camX + cx + dx * k, ey = camY + cy + dy * k; arrowAt(ex, ey, Math.atan2(dy, dx), col);
  if (lab) { const d = Math.round(Math.hypot(tx - G.p.x, ty - G.p.y) / 8); drawNum(d, ex - Math.cos(Math.atan2(dy, dx)) * 12, ey - Math.sin(Math.atan2(dy, dx)) * 12 - 3, col); }
}
function arrowAt(x, y, a, col) {
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(a);
  ctx.fillStyle = '#2b2a33'; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -5); ctx.lineTo(-2, 0); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-3, -3); ctx.lineTo(-1, 0); ctx.lineTo(-3, 3); ctx.closePath(); ctx.fill(); ctx.restore();
}
function drawGuides() {
  if (G.build) return;
  const t = guideTarget(); if (t) edgeArrow(t[0], t[1], '#ffd24a'); helpDraw();
  const pin = (G.x.pins || []).find(q => q.way); if (pin && G.p.layer === 0) { if (Math.hypot(pin.x - G.p.x, pin.y - G.p.y) > 24) edgeArrow(pin.x, pin.y, PINC[pin.c], true); }
  for (const q of G.x.pins || []) if (G.p.layer === 0 && vis(q.x, q.y)) { ctx.fillStyle = '#2b2a33'; ctx.fillRect(q.x, q.y - 12, 1, 12); ctx.fillRect(q.x + 1, q.y - 13, 6, 6); ctx.fillStyle = PINC[q.c]; ctx.fillRect(q.x + 1, q.y - 12, 5, 4); }
}
// ---- map pins ----
const PINC = ['#e5484d', '#ffd24a', '#5ab0ff', '#9cc47f', '#ff8fb1', '#ffffff'];
function mapClick(e) {
  const b = $('mapbox'); if (!b.classList.contains('big') || e.target !== $('mm') || !running || G.p.layer !== 0) return false;
  const r = $('mm').getBoundingClientRect(); pinAt((e.clientX - r.left) / r.width * WW, (e.clientY - r.top) / r.height * WH); return true;
}
function pinAt(wx, wy) {
  const x = G.x; x.pins = x.pins || [];
  const hit = x.pins.findIndex(q => Math.hypot(q.x - wx, q.y - wy) < MMS * 4);
  if (hit >= 0) { const was = x.pins[hit].way; x.pins.splice(hit, 1); if (was && x.pins.length) x.pins[x.pins.length - 1].way = 1; sfx(300, .06, 'square', .04, -100); return; }
  if (x.pins.length >= 12) { toast('You can have 12 pins. Tap one to remove it'); return; }
  for (const q of x.pins) q.way = 0;
  x.pins.push({ x: Math.round(wx), y: Math.round(wy), c: (x.pinN = ((x.pinN ?? -1) + 1) % PINC.length), way: 1 }); x.pinsMade = (x.pinsMade || 0) + 1;
  sfx(700, .08, 'triangle', .05, 200); toast('Pin dropped. An arrow on screen points the way. Tap it again to remove');
}
function miniPins(g) {
  for (const q of G.x.pins || []) { const x = q.x / MMS | 0, y = q.y / MMS | 0; g.fillStyle = '#2b2a33'; g.fillRect(x - 2, y - 6, 5, 5); g.fillRect(x, y - 2, 1, 3); g.fillStyle = PINC[q.c]; g.fillRect(x - 1, y - 5, 3, 3); if (q.way && Math.floor(time * 3) % 2) { g.fillStyle = '#ffffff'; g.fillRect(x, y - 4, 1, 1); } }
  if (PADMAP.on && $('mapbox').classList.contains('big')) { const x = PADMAP.x / MMS | 0, y = PADMAP.y / MMS | 0; g.fillStyle = '#ffffff'; g.fillRect(x - 4, y, 3, 1); g.fillRect(x + 2, y, 3, 1); g.fillRect(x, y - 4, 1, 3); g.fillRect(x, y + 2, 1, 3); }
}
// ---- achievements ----
const ACH = [
  ['wreck1', 'Finders keepers', 'Open a captain\'s chest on a shipwreck', () => (G.x.wkOpened || 0) >= 1],
  ['wreck8', 'The whole fleet', 'Open 8 captain\'s chests', () => (G.x.wkOpened || 0) >= 8],
  ['flight', 'Lights out', 'Defeat the False Light', () => (G.x.flWon || 0) >= 1],
  ['save1', 'Not on my island', 'Save someone who called for help', () => (G.x.rep || 0) >= 1 || (G.x.helped || 0) >= 1],
  ['help10', 'The one they send for', 'Finish 10 rescues and escorts', () => (G.x.helped || 0) >= 10],
  ['hb1', 'First nail', 'Rebuild part of the harbor', () => harborN() >= 1],
  ['hb8', 'Harbor master', 'Rebuild the whole harbor', () => harborN() >= 8],
  ['brood', 'Nest cleaner', 'Defeat a Brood Mother', () => Object.keys(G.x.dens || {}).length >= 1],
  ['born1', 'It\'s a calf!', 'See an animal born on your farm', () => (G.x.born || 0) >= 1],
  ['born10', 'Full barn', 'See 10 animals born', () => (G.x.born || 0) >= 10],
  ['kinds', 'Two by two', 'Tame 6 kinds of animal', () => Object.keys(G.x.tkinds || {}).length >= 6],
  ['ride', 'Hold on', 'Ride a pony', () => G.x.rode],
  ['geo', 'Not a rock', 'Defeat a geode', () => (G.x.kt.geode || 0) >= 1],
  ['cass', 'The Lucky Tide', 'Hear all of Vesna\'s story', () => (G.x.vtale || 0) >= 5],
  ['ends3', 'Every way home', 'See all three endings', () => Object.keys(G.x.ends || {}).length >= 3],
  ['blood', 'First blood', 'Defeat a zombie', () => G.kills >= 1],
  ['k100', 'Horde breaker', 'Defeat 100 zombies', () => G.kills >= 100],
  ['k500', 'Dead tired', 'Defeat 500 zombies', () => G.kills >= 500],
  ['n1', 'First light', 'Survive your first night', () => (G.x.nightsOk || 0) >= 1 || G.day > 1],
  ['n10', 'Ten dawns', 'Reach day 11', () => G.day >= 11],
  ['n25', 'Old salt', 'Reach day 26', () => G.day >= 26],
  ['boss', 'Giant slayer', 'Defeat one of the great dead', () => (G.x.bossKills || 0) >= 1],
  ['b1', 'Spark', 'Light a beacon', () => litCount() >= 1],
  ['b6', 'Six fires', 'Light all six beacons', () => litCount() >= 6],
  ['won', 'Rescued', 'Survive the last night and get rescued', () => !!G.x.won],
  ['sail', 'Off the map', 'Sail to another island', () => Object.keys(G.x.visited).some(k => +k > 0)],
  ['isles', 'Island hopper', 'Set foot on all seven islands', () => Object.keys(G.x.visited).length >= 7 || ISLES.every((_, i) => i === 0 || G.x.visited[i])],
  ['crew3', 'Community', 'Have 3 members in camp', () => G.members.length >= 3],
  ['crew8', 'Village', 'Have 8 members in camp', () => G.members.length >= 8],
  ['cave', 'Down below', 'Dig down into the caves', () => !!G.x.caved],
  ['relic', 'Curio', 'Find a relic', () => Object.keys(G.relics).length >= 1],
  ['relic5', 'Collector', 'Find 5 relics', () => Object.keys(G.relics).length >= 5],
  ['abil', 'Learned', 'Learn an ability from a scroll', () => Object.keys(G.abil).length >= 1],
  ['harv', 'Green thumb', 'Harvest 10 crops', () => (G.x.harvests || 0) >= 10],
  ['chef', 'Camp cook', 'Cook 5 meals', () => (G.x.cooked || 0) >= 5],
  ['feast', 'Feast day', 'Cook a harbor feast', () => invCount('meal_feast') > 0 || (G.x.feasts || 0) > 0],
  ['dog', 'Best friend', 'Befriend the dog', () => !!G.x.dog],
  ['pets', 'Good dog', 'Pet the dog 10 times', () => (G.x.dog?.pets || 0) >= 10],
  ['turret', 'Gunsmith', 'Build a scrap turret', () => G.builds.some(b => b.kind === 'turret')],
  ['fort', 'Fortress', 'Have 40 walls you built standing', () => G.walls.filter(w => (w.kind === 'stake' || w.kind === 'metal' || w.kind === 'stone' || w.kind === 'gate') && w.hp > 0).length >= 40],
  ['rich', 'Treasure chest', 'Hold 300 coins at once', () => G.coins >= 300],
  ['jobs', 'Odd jobs', 'Finish 5 jobs from the board', () => (G.x.jobsDone || 0) >= 5],
  ['hut', 'Home sweet home', 'Upgrade the hut to level 3', () => (G.x.hut || 1) >= 3],
  ['pin', 'Cartographer', 'Drop a pin on the map', () => (G.x.pinsMade || 0) >= 1],
  ['coop', 'Together', 'Play with a friend', () => !!G.x.cooped],
  ['tame', 'Animal friend', 'Lead a wild hen or goat home', () => (G.x.animals || 0) >= 1],
  ['ranch', 'Rancher', 'Keep 3 hens and 2 goats', () => G.builds.some(b => b.kind === 'henhouse' && penOf(b).n >= 3) && G.builds.some(b => b.kind === 'goatpen' && penOf(b).n >= 2)],
  ['eggs', 'Egg basket', 'Collect 25 eggs', () => (G.x.eggsGot || 0) >= 25],
  ['year', 'A year on the island', 'See all four seasons', () => G.day >= 13],
  ['winter', 'Winter warmth', 'Survive a winter', () => G.day >= 17],
];
let achT = 0;
function updateAch(dt) {
  if ((achT -= dt) > 0 || G.visit || coopGuest()) return; achT = 1;
  const x = G.x; x.ach = x.ach || {}; if (G.p.layer === 1 && !wkHold(G.p.x, G.p.y)) x.caved = 1;
  for (const [id, n, d, test] of ACH) if (!x.ach[id]) { let ok = false; try { ok = test(); } catch (e) {} if (ok) { x.ach[id] = G.day; achPop(n, d); break; } }
}
{ el('div', { id: 'achpop', class: 'panel', hidden: '', role: 'status', html: '<img class="ico" alt=""><div><b></b><span></span></div>' }, $('frame').querySelector('.hud')); }
let achHide = 0;
const TROPHY = pat(['yyyyyyy', 'yoyyyoy', '.yyyyy.', '..yyy..', '...o...', '..ooo..', '.bbbbb.']).toDataURL();
function achPop(n, d) {
  const a = $('achpop'); a.querySelector('img').src = TROPHY; a.querySelector('b').textContent = `Achievement: ${n}`; a.querySelector('span').textContent = d; a.hidden = false;
  a.classList.remove('on'); void a.offsetWidth; a.classList.add('on'); clearTimeout(achHide); achHide = setTimeout(() => { a.hidden = true; }, 4200);
  sfx(880, .08, 'triangle', .04); setTimeout(() => sfx(1175, .12, 'triangle', .04), 90);
}
function achHTML() {
  const got = G.x.ach || {}, n = ACH.filter(a => got[a[0]]).length;
  return `<p><b>Achievements ${n} / ${ACH.length}</b></p><div class="achs">${ACH.map(([id, nm, d]) => `<div class="ach${got[id] ? ' got' : ''}"><img src="${TROPHY}" alt=""><div><b>${esc(nm)}</b><small>${esc(d)}${got[id] ? ` · day ${got[id]}` : ''}</small></div></div>`).join('')}</div>`;
}
// settings: tips on or off
{
  const q = $('s_q'); const lab = el('label', { class: 'chk', html: '<input type="checkbox" id="s_tips"> Tutorial guide and tips' }); q.parentNode.insertBefore(lab, q);
  $('s_tips').onchange = e => { SET.tips = e.target.checked; if (SET.tips && G?.x) G.x.guideOff = 0; saveSet(); };
  const sync0 = window.openSettings; window.openSettings = from => { $('s_tips').checked = SET.tips !== false; sync0(from); };
}
XT.ach = () => ({ ...G.x.ach }); XT.tip = k => tip(k); XT.pinAt = (x, y) => pinAt(x, y); XT.guide = () => guideTarget(); XT.coach = () => ({ hidden: $('coach').hidden, text: $('coach').textContent });
