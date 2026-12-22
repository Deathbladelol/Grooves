// ================= quest help: clear hints for every goal, a "More help" checklist and "Show me" arrows =================
// coach text for every story step: what you need, where it is, which button to press
GUIDE.length = 0;
GUIDE.push(
  'Walk ({move}) to the cracked fence pieces around camp (they show a hammer bubble) and press {act} to fix them. Each fix costs 1 wood. Follow the yellow arrow.',
  'Trees grow all around camp. Walk up to one and press {act} to chop it: each tree gives 2 wood, so 12 wood is about 6 trees.',
  'A pickaxe needs 4 wood and 3 stone. Pick up the small grey stones lying in the grass with {act} (big boulders need the pickaxe itself). Then press {craft}, open Tools and choose Pickaxe.',
  'A torch post needs 2 wood and 1 fiber. Cut the tall grass tufts with {act} to get fiber. Then press {build}, pick the torch, place it with {act} and press {build} again to leave.',
  'Night falls at the end of the day and zombies walk out of the sea. Stay inside the fence near the camp fire, fight with {act}, and fix broken fence pieces.',
  'The farm beds are by the hut. Water dry beds (watering can, Tools tab) or wait for rain. When a crop is ripe, press {act} on it to harvest.',
  'Cooking needs food. Pick berries from bushes with red dots, or use your carrots. Stand at the camp fire, press {act} and choose Roast carrots.',
  'A tent needs 8 wood and 4 fiber: press {build} and pick Tent. Then find a person with a ! bubble out on the island and press {act} to talk.',
  'A raft needs 16 wood and 8 fiber. Chop trees and cut grass, then press {craft}, open Tools and choose Raft.',
  'Walk onto the dock at the south of camp and press {act} to launch your raft. Steer ({move}) and sail into another island\'s beach to land.',
  'Each outer island has a beacon at its landmark. Gather that island\'s own resource (and some wood), walk up to the beacon and press {act} to start its trial.',
  'Light the beacon on every outer island. Each one needs its own island resource. Open More help to see what the nearest one still needs.',
  'The signal fire needs 60 wood, 30 stone, 15 scrap and 100 coins. Go to the stone ring on the beach by the dock and press {act} to build it.',
  'Light the signal fire in daylight with {act}. The last night is the hardest: both great dead come. Hold on until dawn.',
);
STEPS.forEach((s, i) => { if (GUIDE[i]) s.h = GUIDE[i].replace(/\{(\w+)\}/g, (_, k) => keyL(k)); });

// ---- where things are ----
const RWHERE = {
  wood: () => 'Chop trees with {act}. 2 wood each.',
  stone: () => G.tools.pick ? 'Mine big grey boulders (3 each), or pick up the small stones in the grass.' : 'Pick up the small grey stones lying in the grass (1 each). Big boulders need a pickaxe.',
  fiber: () => 'Cut the tall green grass tufts with {act}. 2 fiber each.',
  food: () => 'Pick berry bushes (the bushes with red dots), harvest crops or go fishing.',
  scrap: () => 'Break open crates and barrels, loot wreck chests, or do jobs from the board.',
  coins: () => 'Do jobs from the board in camp, finish goals, or win races at the arcade.',
};
const RNODE = { wood: 'tree', fiber: 'fiber', food: 'berry', coconut: 'coconut', ice: 'ice', obsidian: 'obsidian', glyph: 'glyph', brass: 'salvage', lily: 'lily' };
const isleOfRes = r => { const k = RNODE[r] && NODEX[RNODE[r]] && NODEX[RNODE[r]].isle; return k ? ISLES.findIndex(s => s.kind === k) : -1; };
function whereRes(r) {
  if (RWHERE[r]) return RWHERE[r]();
  const i = isleOfRes(r); if (i > 0) return `${NODEX[RNODE[r]].label} on ${ISLES[i].name}.${NODEX[RNODE[r]].need ? ' You need a pickaxe.' : ''}`;
  return 'Found out on the islands.';
}
const resN = r => G.res[r] || 0;
function needRows(cost) { return Object.entries(cost).map(([r, n]) => [resN(r) >= n, `${n} ${iname(r)} <small>(you have ${Math.min(resN(r), 9999)})</small>`, 'r:' + r, whereRes(r)]); }
function nearNode(kinds, x, y) {
  for (const R of [300, 800, 1600, 3200]) {
    let best = null, bd = 1e9;
    nodeGrid.query(x - R, y - R, x + R, y + R, n => { if (n.hp > 0 && kinds.includes(n.k)) { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = n; } } });
    if (best) return best;
  }
  return null;
}
const nextBeacon = () => { const p = G.p; let b = -1, bd = 1e9; for (let i = 1; i < ISLES.length; i++) { const B = ISLES[i].bc; if (!B || G.x.beacons[i]) continue; const d = Math.hypot(B.x - p.x, B.y - p.y); if (d < bd) { bd = d; b = i; } } return b; };
// a finder returns [x, y, what it is] for the nearest one, or null
function findT(f) {
  const p = G.p;
  if (f.startsWith('r:')) {
    const r = f.slice(2);
    if (r === 'coins') return [BOARD.x, BOARD.y, 'the job board'];
    if (r === 'scrap') { const c = nearest(G.crates, p.x, p.y, 4000, o => [o.x, o.y]); return c ? [c.x, c.y, c.chest ? 'a wreck chest' : 'a crate'] : [BOARD.x, BOARD.y, 'the job board']; }
    if (r === 'stone') { const n = nearNode(G.tools.pick ? ['pebble', 'rock'] : ['pebble'], p.x, p.y); return n ? [n.x, n.y, n.k === 'rock' ? 'a boulder' : 'a small stone'] : null; }
    const ii = isleOfRes(r); if (ii > 0 && isleAt(p.x, p.y) !== ii) return [ISLES[ii].x, ISLES[ii].y, ISLES[ii].name];
    const k = RNODE[r]; if (!k) return null; const n = nearNode([k], p.x, p.y);
    return n ? [n.x, n.y, k === 'tree' ? 'a tree' : k === 'berry' ? 'a berry bush' : k === 'fiber' ? 'tall grass' : iname(r)] : null;
  }
  if (f === 'fence') { const w = campWalls().filter(w => w.hp < w.max).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; return w ? [...wallMid(w), 'a broken fence'] : null; }
  if (f.startsWith('hb:')) { const b = HB.find(q => q.id === f.slice(3)); return b ? [b.x, b.y, b.n] : null; }
  if (f === 'fire') return [FIRE.x, FIRE.y, 'the camp fire'];
  if (f === 'board') return [BOARD.x, BOARD.y, 'the job board'];
  if (f === 'crops') { const c = G.cells.find(c => c.st === 3) || G.cells.find(c => c.st > 0 && !(c.wet > 0)) || G.cells[0]; return c ? [c.x + 6, c.y + 6, 'the farm beds'] : null; }
  if (f === 'recruit') { const n = nearest(G.npcs, p.x, p.y, 6000, o => [o.x, o.y], o => o.kind === 'recruit'); return n ? [n.x, n.y - 6, 'someone who wants to join'] : null; }
  if (f === 'dock') return [(DOCK.x0 + DOCK.x1) / 2, DOCK.y0 + 12, 'the dock'];
  if (f === 'island') { let b = -1, bd = 1e9; for (let i = 1; i < ISLES.length; i++) { if (G.x.visited[i]) continue; const d = Math.hypot(ISLES[i].x - p.x, ISLES[i].y - p.y); if (d < bd) { bd = d; b = i; } } return b > 0 ? [ISLES[b].x, ISLES[b].y, ISLES[b].name] : null; }
  if (f === 'beacon') { const i = nextBeacon(); return i > 0 ? [ISLES[i].bc.x, ISLES[i].bc.y, `the ${ISLES[i].name} beacon`] : null; }
  if (f === 'pyre') return [PYRE.x, PYRE.y, 'the signal fire ring'];
  return null;
}
// ---- the checklist for each goal: [done, text, finder, extra] ----
function helpFor(q) {
  const x = G.x, p = G.p, tb = id => TOOLS.find(t => t.id === id) || BUILDS.find(t => t.id === id), built = k => G.builds.some(b => b.kind === k);
  switch (q) {
    case 0: { const n = campWalls().filter(w => w.hp < w.max).length; return [[resN('wood') >= 1, `Wood to fix with <small>(1 per piece, you have ${resN('wood')})</small>`, 'r:wood', RWHERE.wood()], [n === 0, `Fix the cracked fence pieces <small>(${n} left)</small>`, 'fence', 'Walk up to one and press {act}.']]; }
    case 1: return needRows({ wood: 12 });
    case 2: return [...needRows(tb('pick').cost), [!!G.tools.pick, 'Craft it: press {craft}, open Tools, choose Pickaxe', null, 'You can craft anywhere, no table needed.']];
    case 3: return [...needRows(tb('torch').cost), [built('torch'), 'Build it: press {build}, pick Torch post, place it with {act}', null, 'Put it near your camp so it lights up the dark.']];
    case 4: return [[G.phase !== 'day', 'Wait for night to fall', null, 'The day bar at the top shows how long is left.'], [false, 'Stay inside the fence near the camp fire', 'fire', 'The dead head for your fire.'], [campWalls().every(w => w.hp >= w.max), 'Keep the fence fixed', 'fence', 'Press {act} at a broken piece. Costs 1 wood.'], [resN('bandage') > 0, 'Bandages heal you', null, 'Use one from your hotbar if you get hurt.']];
    case 5: return [[G.cells.some(c => c.st > 0), 'Crops are growing in the farm beds', 'crops', 'The beds are by the hut. Plant seeds with {act} if a bed is empty.'], [G.cells.some(c => c.st === 3), 'Wait for a crop to ripen', 'crops', 'Water dry beds with a watering can (Tools tab), or wait for rain.'], [(x.harvests || 0) >= 1, 'Harvest a ripe crop with {act}', 'crops', '']];
    case 6: return [[resN('food') >= 2, `2 food to cook <small>(you have ${resN('food')})</small>`, 'r:food', RWHERE.food()], [(x.cooked || 0) >= 1, 'Cook at the camp fire: press {act} there', 'fire', 'Roast carrots fill your belly so you heal on your own.']];
    case 7: return [...(beds() > G.members.length ? [] : needRows(tb('tent').cost)), [beds() > G.members.length, 'A free bed: press {build} and pick Tent', null, 'Each tent is a bed for one member.'], [G.members.length >= 1, 'Find someone with a ! bubble and ask them to join', 'recruit', 'Press {act} next to them to talk.']];
    case 8: return [...needRows(tb('raft').cost), [!!(G.tools.raft || G.tools.sail), 'Craft it: press {craft}, open Tools, choose Raft', null, '']];
    case 9: return [[!!(G.tools.raft || G.tools.sail), 'Have a raft', null, 'Craft one in the Tools tab.'], [!!p.boat, 'Launch it: walk onto the dock and press {act}', 'dock', 'You can also launch from any shore.'], [false, 'Sail into another island\'s beach', 'island', 'Six islands lie out at sea.']];
    case 10: case 11: {
      const i = nextBeacon(); if (i < 0) return [[true, 'Every beacon is lit', null, '']];
      const s = ISLES[i];
      return [[litCount() >= (q === 10 ? 1 : 6), `Beacons lit: ${litCount()} of ${q === 10 ? 1 : 6}`, null, `Next up: ${s.name}.`], ...needRows(BEACON_COST[s.kind]), [false, `Go to the ${s.name} beacon and press {act}`, 'beacon', esc(TRIAL[s.kind][1])]];
    }
    case 12: return [...needRows(SIGNAL_COST), [!!x.signal, 'Build it at the stone ring by the dock', 'pyre', 'Press {act} at the ring.']];
    case 13: return [[G.phase === 'day', 'Wait for daylight', null, 'It can only be lit by day.'], [false, 'Light the signal fire with {act}', 'pyre', ''], [!!x.won, 'Hold on until dawn', 'fire', 'Repair walls, load turrets and keep bandages in your hotbar.']];
  }
  return [[false, 'Take jobs from the board and beat your records', 'board', '']];
}
const keysIn = s => s.replace(/\{(\w+)\}/g, (_, k) => `<kbd>${esc(keyL(k))}</kbd>`);
let HELPT = null, helpT = 0, helpPos = null;
function openHelp() {
  if (!G || G.visit) return;
  openPanel('Help', () => {
    const q = G.x.q, s = STEPS[q], rows = helpFor(q);
    const list = rows.map(([ok, t, f, e]) => `<div class="hrow${ok ? ' ok' : ''}"><span class="hk" aria-hidden="true">${ok ? '✔' : '○'}</span><div><b>${keysIn(t)}</b>${e ? `<small>${keysIn(e)}</small>` : ''}</div>${f ? `<button class="btn small" data-show="${esc(f)}">Show me</button>` : ''}</div>`).join('');
    return `<p class="hgoal"><b>Goal ${q + 1}:</b> ${esc(s.t)}${s.p ? ` (${s.p()})` : ''}</p>${GUIDE[q] ? `<p class="fine">${fillKeys(GUIDE[q])}</p>` : ''}${whyHTML()}
      <div class="hlist">${list}</div>
      <p class="fine">"Show me" closes this and puts a <b style="color:#3aa7d8">blue arrow</b> on screen that leads you to the nearest one.</p>
      <div class="row"><button class="btn small" data-hall>All goals</button><button class="btn small" data-log>Captain's log</button><button class="btn small" data-tour>Show me around</button></div>`;
  }, B => {
    B.querySelectorAll('[data-show]').forEach(b => b.onclick = () => showMe(b.dataset.show));
    B.querySelector('[data-log]').onclick = () => openLog();
    B.querySelector('[data-hall]').onclick = () => openMenu('goals');
    B.querySelector('[data-tour]').onclick = () => { closeMenu(); startTour(true); };
  });
}
function showMe(f) {
  closeMenu(); const t = findT(f);
  if (!t) { HELPT = null; toast('Nothing like that nearby right now. Try exploring a little further'); return; }
  if (Math.hypot(t[0] - G.p.x, t[1] - G.p.y) < 20) { toast(`It's right here: ${t[2]}`); return; }
  HELPT = { f, q: G.x.q }; helpPos = t; helpT = .5; toast(`Follow the blue arrow to ${t[2]}`); sfx(660, .08, 'triangle', .05, 220);
}
function helpDraw() {
  if (!HELPT || G.build || G.p.layer !== 0) return;
  if (G.x.q !== HELPT.q && !HELPT.f.startsWith('r:')) { HELPT = null; return; }
  if ((helpT -= 1 / 60) <= 0) { helpT = .5; helpPos = findT(HELPT.f); if (!helpPos) { HELPT = null; return; } }
  const [tx, ty, lab] = helpPos, d = Math.hypot(tx - G.p.x, ty - G.p.y);
  const there = HELPT.f === 'island' ? isleAt(G.p.x, G.p.y) > 0 && !G.p.boat : d < (HELPT.f === 'fire' || HELPT.f === 'crops' ? 30 : 18);
  if (there) { toast(`You found ${lab}!`); jingle(); HELPT = null; return; }
  edgeArrow(tx, ty, '#5ad1ff', true);
}
// ---- buttons that open help ----
{
  const c = $('coach'), hb = el('button', { class: 'btn small', id: 'coachhelp', text: 'More help' });
  const row = el('div', { class: 'cbtns' }, c); row.append(hb, $('coachx'));
  hb.onclick = () => { if (running && !paused) openHelp(); };
  $('goal').onclick = () => { if (running && !paused && !G.visit) openHelp(); };
  $('goal').title = 'Tap for help with this goal';
  const pb = el('button', { class: 'btn', id: 'phelp', text: 'Help' }); $('resume').after(pb);
  pb.onclick = () => { $('paused').hidden = true; paused = false; openHelp(); };
}
// yellow guide arrow for the crafting goals: point at whatever is still missing
let gmT = 0, gmPos = null, gmQ = -1;
function guideMore(q) {
  if (HELPT) return null;
  const miss = c => Object.entries(c).find(([r, n]) => resN(r) < n), tb = id => TOOLS.find(t => t.id === id) || BUILDS.find(t => t.id === id);
  let f = null;
  if (q === 2 && !G.tools.pick) { const m = miss(tb('pick').cost); f = m && 'r:' + m[0]; }
  else if (q === 3) { const m = miss(tb('torch').cost); f = m && 'r:' + m[0]; }
  else if (q === 8) { const m = miss(tb('raft').cost); f = m && 'r:' + m[0]; }
  else if (q === 10 || q === 11) f = 'beacon';
  else if (q === 12 || q === 13) f = 'pyre';
  if (!f) return null;
  if (gmQ !== q || (gmT -= 1 / 60) <= 0) { gmT = .6; gmQ = q; gmPos = findT(f); }
  if (!gmPos || Math.hypot(gmPos[0] - G.p.x, gmPos[1] - G.p.y) < 24) return null;
  return [gmPos[0], gmPos[1]];
}
XT.help = { findT, helpFor, openHelp, showMe, get target() { return HELPT; } };
