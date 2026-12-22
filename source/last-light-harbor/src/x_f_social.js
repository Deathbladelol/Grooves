// ================= saving the world, leaderboard, visiting friends =================
const keepX = ['meet', 'meetD', 'tags', 'woke', 'crewDay', 'toured', 'beacons', 'visited', 'q', 'jobs', 'offers', 'offerDay', 'kt', 'hut', 'stash', 'box', 'work', 'wlv', 'rare', 'scouted', 'casDay', 'casN', 'deaths', 'signal', 'final', 'won', 'bossKills', 'nightsOk', 'frostHeart', 'jobsDone', 'grave', 'wx', 'food', 'buffs', 'plantPref', 'harvests', 'waters', 'cooked', 'meals', 'stepV', 'tips', 'guideOff', 'pins', 'pinN', 'pinsMade', 'ach', 'caved', 'dog', 'feasts', 'cooped', 'loads', 'dogSpot', 'barks', 'seasons', 'years', 'pens', 'flock', 'animals', 'eggsGot', 'milkGot', 'tamed', 'lostAnimals', 'wildGen', 'choir', 'mined', 'posts', 'postSeen', 'fence', 'wallv', 'ppl', 'logs', 'raid', 'captive', 'fin', 'finPick', 'ending', 'templeOpen', 'templeDone', 'templeHint', 'adaTold', 'drill', 'once', 'dustDay', 'dustPlays', 'dev', 'qst', 'due', 'rep', 'picked', 'helped', 'lost', 'mail', 'spied', 'harb', 'harbDone', 'harbTold', 'mkt', 'mktDay', 'mktCoins', 'podium', 'first', 'tokDay', 'tokN', 'casAll', 'vtale', 'prize', 'wonWas', 'aftSeen', 'ends', 'shipDay', 'duesDay', 'passDay', 'dens', 'geoSeen', 'denHint', 'geos', 'minnow', 'herd', 'farmB', 'born', 'hunted', 'tkinds', 'ldrops', 'lootN', 'lootL', 'blocked', 'armSets', 'armWore', 'armMade', 'rode', 'wks', 'wkOpened', 'smk', 'flDay', 'flWon', 'flSeen', 'shSeen'];
function xSave() {
  const x = G.x, o = {}; if (!G.visit && !G.coop?.guest) x.herd = herdSave(); for (const k of keepX) if (x[k] !== undefined) o[k] = x[k];
  const now = { crates: new Set(G.crates.map(c => c.id)), gold: new Set(G.gold.map(c => c.id)), spots: new Set(G.spots.map(c => c.id)), cchests: new Set(G.cchests.map(c => c.id)), npcs: new Set(G.npcs.map(c => c.id)) };
  o.gone = []; for (const k in x.ids0) for (const id of x.ids0[k]) if (!now[k].has(id)) o.gone.push(id);
  o.nodes = G.nodes.filter(n => n.hp < n.max).map(n => { const a = [Math.round(n.x), Math.round(n.y), n.hp <= -9 ? -9 : Math.max(0, n.hp)]; if (isStump(n)) a.push(n.fd || G.day + 1); return a; }); // chopped, broken and half-chopped
  o.holes = G.holes.map(h => [h.x, h.y]); o.treasures = G.treasures.map(t => [t.x, t.y]);
  o.bags = G.bags.filter(b => b.items.length).slice(-30).map(b => [b.x | 0, b.y | 0, b.layer, b.items.map(i => [i.id, i.n]), b.grave ? 1 : 0]);
  o.cells = G.cells.map(c => [c.st, Math.round(c.g), c.crop || 0, Math.round(c.wet || 0)]); o.camp = campWalls().map(w => w.hp);
  o.tam = G.builds.filter(b => b.kind === 'turret').map(b => b.ammo ?? 40);
  if (G.boat) o.boat = [G.boat.x | 0, G.boat.y | 0, G.boat.k]; o.t = Math.round(G.phase === 'day' ? G.t : 0);
  if (o.dev) o.dev = { d: o.dev.d, plan: o.dev.plan, ev: o.dev.ev.map(({ live, ...e }) => e) }; if (o.qst) { const { _an, _at, _r, _adx, _ady, ...q } = o.qst; o.qst = q; }
  if (o.captive) o.captive = { m: o.captive.m, s: o.captive.s }; return o;
}
function xLoad(s, sv) {
  const x = G.x; for (const k of keepX) if (s[k] !== undefined) x[k] = s[k];
  x.beacons = x.beacons || {}; x.visited = x.visited || {}; x.kt = x.kt || {}; x.wlv = x.wlv || {}; x.rare = x.rare || []; x.jobs = x.jobs || []; x.offers = x.offers || []; x.box = x.box || []; x.scouted = x.scouted || [];
  if (x.q == null || x.q > STEPS.length - 1) x.q = Math.min(STEPS.length - 1, x.q || 0);
  if (sv && sv.v === 1 && !s.q) { x.q = 0; } // older saves: the story catches up on its own
  if (!s.stepV) { if (x.q >= 5) x.q = Math.min(STEPS.length - 1, x.q + 2); x.stepV = STEPV; }
  const gone = new Set(s.gone || []);
  G.crates = G.crates.filter(c => !gone.has(c.id)); G.gold = G.gold.filter(c => !gone.has(c.id)); G.spots = G.spots.filter(c => !gone.has(c.id)); G.cchests = G.cchests.filter(c => !gone.has(c.id)); G.npcs = G.npcs.filter(c => !gone.has(c.id));
  for (const [hx, hy] of s.holes || []) { const tx = Math.max(2, Math.min(CW - 3, Math.floor(hx / CS / CT))), ty = Math.max(2, Math.min(CH - 3, Math.floor(hy / CS / CT)));
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) CAVE[(ty + j) * CW + tx + i] = 0; G.holes.push({ x: hx, y: hy, cx: tx * CT + 4, cy: ty * CT + 6 }); }
  for (const [tx, ty] of s.treasures || []) G.treasures.push({ x: tx, y: ty });
  if (s.nodes && s.nodes.length) { const hp = new Map(s.nodes.map(([x, y, h, f]) => [x + ',' + y, [h, f]])); for (const n of G.nodes) { const h = hp.get(Math.round(n.x) + ',' + Math.round(n.y)); if (h) { n.hp = Math.min(n.max, h[0]); n.fd = +h[1] || 0; } } } STDAY = 0;
  for (const i of x.mined || []) if (i >= 0 && i < CAVE.length) CAVE[i] = 0;
  for (const [bx, by, layer, items, grave] of s.bags || []) G.bags.push({ x: bx, y: by, layer, items: items.map(([id, n]) => ({ id, n })), grave: !!grave });
  (s.cells || []).forEach(([st, g, cr, wet], i) => { if (G.cells[i]) { G.cells[i].st = st; G.cells[i].g = g; G.cells[i].crop = cr && CROPS[cr] ? cr : null; G.cells[i].wet = wet || 0; } });
  const cw = campWalls(), oldW = !s.wallv; x.wallv = 2; fenceApply(true);
  (s.camp || []).forEach((hp, i) => { if (cw[i] && !oldW) cw[i].hp = Math.max(0, Math.min(cw[i].max, hp)); });
  if (oldW) for (const w of G.walls) w.hp = w.max; // saves from before the wall change start fully repaired
  (s.tam || []).forEach((a, i) => { const t = G.builds.filter(b => b.kind === 'turret')[i]; if (t) t.ammo = a; });
  if (s.boat) G.boat = { x: s.boat[0], y: s.boat[1], k: s.boat[2], face: 1 };
  if (s.t) G.t = Math.min(G.dayLen - 20, s.t);
  if (x.frostHeart && G.p.max < 6) {} // the heart is already part of the saved max
  if (x.final && !x.won && !x.fin) x.nightPick = 'final';
  dogInit(); ranchInit();
}
// ---- leaderboard ----
let lastScore = '';
function postScore(sv) {
  const db = window.Account?.db, id = window.Account?.id; if (!db || !id || G.visit) return;
  const r = sv.rally || {}, doc = { display: Account.user, bestDay: Math.max(sv.best || 0, (sv.day || 1) - 1), day: sv.day || 0, kills: sv.kills || 0, beacons: Object.keys(sv.x?.beacons || {}).length, won: sv.x?.won || 0, members: (sv.members || []).length, ach: Object.keys(sv.x?.ach || {}).length };
  for (const k of [0, 1, 2]) if (r[k]) doc['rally' + k] = r[k];
  const str = JSON.stringify(doc); if (str === lastScore) return; lastScore = str;
  db.doc('scores/' + id).set({ ...doc, updated: Date.now() }).catch(() => { lastScore = ''; });
}
const fmtT = v => { v = +v; if (!(v > 0)) return '–'; const s = v > 1000 ? v / 1000 : v; return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`; };
let boardTab = 'day', boardBack = null;
{
  const ov = el('div', { class: 'over', id: 'board', hidden: '' }, $('frame'));
  ov.innerHTML = `<div class="card wide"><h2>Leaderboard</h2><div class="ltabs" role="group" aria-label="Board" id="btabs"></div><p id="bmsg" class="fine" role="status"></p><ol id="blist" class="board"></ol><div class="row"><button class="btn" id="bclose">Close</button></div></div>`;
  $('bclose').onclick = () => { ov.hidden = true; if (boardBack) $(boardBack).hidden = false; };
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); $('bclose').click(); } });
  const tr = $('title').querySelector('.row'); el('button', { class: 'btn', id: 'tboard', text: 'Leaderboard' }, tr).onclick = () => openBoard('title');
}
const TRACKS = ['Pine Ridge', 'Red Canyon', 'Moonlight Dunes'];
async function openBoard(from) {
  boardBack = from; if (from) $(from).hidden = true; $('board').hidden = false; $('bclose').focus();
  const tabs = [['day', 'Longest survival'], ['r0', 'Rally 1'], ['r1', 'Rally 2'], ['r2', 'Rally 3']];
  $('btabs').innerHTML = tabs.map(([k, n]) => `<button type="button" class="btn small${k === boardTab ? ' on' : ''}" data-bt="${k}" aria-pressed="${k === boardTab}">${n}</button>`).join('');
  $('btabs').querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { boardTab = b.dataset.bt; openBoard(from); });
  const list = $('blist'), msg = $('bmsg'); list.textContent = '';
  const db = window.Account?.db; if (!db) { msg.textContent = 'The leaderboard needs cloud saves. Log in to see it and get on it.'; return; }
  msg.textContent = 'Loading…'; let done = false; const timer = setTimeout(() => { if (!done) msg.textContent = 'The leaderboard is taking a while. Try again in a moment.'; }, 10000);
  try {
    const field = boardTab === 'day' ? 'bestDay' : 'rally' + boardTab[1];
    const snap = await db.collection('scores').orderBy(field, boardTab === 'day' ? 'desc' : 'asc').limit(15).get();
    done = true; clearTimeout(timer); if ($('board').hidden) return;
    const rows = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(r => boardTab === 'day' ? r.bestDay > 0 : r[field] > 0);
    msg.textContent = rows.length ? (boardTab === 'day' ? 'Most nights survived. Tap Visit to walk around someone\'s camp.' : `Best race times on ${TRACKS[+boardTab[1]]}.`) : 'No one is on this board yet. Be the first!';
    rows.forEach((r, i) => { const li = el('li', {}, list); el('b', { text: `${i + 1}.` }, li); el('span', { class: 'who', text: String(r.display || r.id).slice(0, 16) }, li);
      el('span', { class: 'val', text: boardTab === 'day' ? `${r.bestDay} night${r.bestDay === 1 ? '' : 's'}${r.won ? ' · rescued' : ''} · ${r.beacons || 0}/6 beacons${r.ach > 0 ? ` · ${+r.ach | 0} feats` : ''}` : fmtT(r[field]) }, li);
      if (r.id !== window.Account?.id) { const b = el('button', { class: 'btn small', text: 'Visit' }, li); b.onclick = () => visitCamp(r.id, String(r.display || r.id).slice(0, 16)); } else el('span', { class: 'you', text: 'you' }, li); });
  } catch (e) { done = true; clearTimeout(timer); msg.textContent = 'Couldn\'t load the leaderboard right now.'; }
}
// ---- visiting a friend's camp ----
let ownState = null, visitFrom = null;
async function visitCamp(id, name) {
  const db = window.Account?.db; if (!db) return;
  $('bmsg').textContent = `Sailing to ${name}'s camp…`;
  try {
    const snap = await db.doc('players/' + id).get(), d = snap.exists ? snap.data() : null; let sv = null;
    try { sv = d && d.save ? JSON.parse(d.save) : null; } catch (e) { sv = null; }
    if (!sv || !sv.day) { $('bmsg').textContent = `${name} hasn't saved a camp yet.`; return; }
    visitFrom = boardBack === 'title' ? 'title' : 'game';
    ownState = visitFrom === 'game' && G && running && !G.visit ? snapshotSave() : null;
    if (visitFrom === 'game') autosave();
    $('board').hidden = true; $('paused').hidden = true; $('title').hidden = true;
    VISIT = name; applySave(sv); VISIT = null;
    G.zs = []; G.npcs = []; G.phase = 'day'; G.t = G.dayLen * .3; G.dark = 0; G.p.x = FIRE.x + 6; G.p.y = FIRE.y + 14; G.p.layer = 0; G.p.boat = 0; G.x.trial = null; G.x.boss = null;
    const vb = $('visitbar'); vb.hidden = false; vb.querySelector('span').textContent = `Visiting ${name}'s camp · day ${sv.day} · ${Object.keys(sv.x?.beacons || {}).length}/6 beacons`;
    toast(`Welcome to ${name}'s camp! Look around. Nothing here can be changed`);
  } catch (e) { $('bmsg').textContent = 'Couldn\'t reach that camp right now.'; }
}
function leaveVisit() {
  if (!G || !G.visit) return; $('visitbar').hidden = true; $('menu').hidden = true;
  if (ownState) { applySave(ownState); ownState = null; toast('Back home at your own camp'); }
  else { running = false; paused = false; newGame(1); showTitle(pendingSave); }
}
$('visitleave').onclick = leaveVisit;
addEventListener('keydown', e => { if (e.key === 'Escape' && G && G.visit && running && $('board').hidden) { e.preventDefault(); e.stopImmediatePropagation(); leaveVisit(); } }, true);
function titleX() { backupTitle(); }
XT.visitCamp = (id, n) => visitCamp(id, n); XT.leaveVisit = () => leaveVisit(); XT.openBoard = f => openBoard(f); XT.snapshot = () => snapshotSave(); XT.applySave = sv => applySave(sv);
XT.sunrise = () => sunrise(); XT.mine = (tx, ty) => mineTile(tx, ty); XT.cave = (tx, ty) => cAt(tx, ty);
