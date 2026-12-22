// ================= goals, jobs and the camp economy =================
const campWalls = () => G.walls.filter(w => w.kind === 'camp' || w.kind === 'vpost' || w.kind === 'campgate');
const STEPS = [
  { t: 'Repair the broken fence', h: 'Walk up to the cracked fence pieces (hammer bubble) and press Space. Each fix costs 1 wood.', done: () => campWalls().every(w => w.hp >= w.max), r: { coins: 5 } },
  { t: 'Gather 12 wood', h: 'Chop trees: walk up to one and press Space.', p: () => `${Math.min(12, G.res.wood)}/12`, done: () => G.res.wood >= 12, r: { fiber: 4 } },
  { t: 'Craft a pickaxe', h: 'Press C (Craft) and open the Tools tab.', done: () => G.tools.pick, r: { stone: 4 } },
  { t: 'Build a torch post', h: 'Press B for builder mode, pick the torch and place it.', done: () => G.builds.some(b => b.kind === 'torch'), r: { coins: 6 } },
  { t: 'Survive your first night', h: 'Stay near the fire when it gets dark. Fight at the fence.', done: () => (G.x.nightsOk || 0) >= 1, r: { bandage: 2 } },
  { t: 'Build a tent and take in a survivor', h: 'Tents give beds. People with a ! bubble out on the island want to join.', done: () => G.members.length >= 1, r: { coins: 10 } },
  { t: 'Craft a raft', h: 'Tools tab: 16 wood and 8 fiber. Launch it from the dock.', done: () => G.tools.raft || G.tools.sail, r: { food: 4 } },
  { t: 'Sail to another island', h: 'Six islands lie out at sea. Sail into a beach to land.', done: () => Object.keys(G.x.visited).some(k => +k > 0), r: { coins: 10 } },
  { t: 'Light a beacon on an outer island', h: 'Each island has a beacon at its landmark. Gather the island\'s own resource and take on its trial.', p: () => `${litCount()}/1`, done: () => litCount() >= 1, r: { coins: 25, heartfruit: 1 } },
  { t: 'Light all six beacons', h: 'Palm Cay, Frostfang, Ironback, Mangrove, the Reef and Lighthouse Rock.', p: () => `${litCount()}/6`, done: () => litCount() >= 6, r: { coins: 60 } },
  { t: 'Build the signal fire by the dock', h: 'The stone ring on the beach next to the dock at Harbor Isle.', done: () => G.x.signal, r: {} },
  { t: 'Light the signal fire and survive the last night', h: 'Light it in daylight. Both great dead will come. Hold on until dawn.', done: () => G.x.won, r: {} },
  { get t() { return harborN() < HB.length ? 'Rebuild the harbor' : 'Keep the harbor safe'; }, h: 'Ships come to the dock by day. The ruins next to it can be rebuilt with coins. Every third night something comes out of the sea for them. Jobs, bosses and records go on as before.', p: () => harborN() < HB.length ? `${harborN()}/${HB.length}` : '', done: () => false, r: {} },
];
function checkGoal() {
  const s = STEPS[G.x.q]; if (!s || !s.done()) return;
  const got = Object.keys(s.r).length ? gain(s.r) : ''; G.x.q++; jingle(); gainXP(12);
  toast(`Goal done: ${s.t}${got ? ' · ' + got : ''}`); $('goal').classList.add('pop'); setTimeout(() => $('goal').classList.remove('pop'), 700);
}
// ---- job board ----
const JOBRES = [['wood', 25], ['stone', 18], ['fiber', 16], ['food', 8], ['scrap', 6]];
function makeOffers() {
  const R = seeded(G.day * 7919 + (G.x.jobSalt || 0)), d = G.day, o = [], pick = a => a[R() * a.length | 0];
  const types = ['kill', 'deliver', 'hunt', 'unique', 'scout', 'deliver', 'kill', ...(G.tools.raft || G.tools.sail ? ['wreck'] : [])];
  const seen = new Set();
  for (let k = 0; o.length < 3 && k < 20; k++) { const t = pick(types); if (seen.has(t)) continue; seen.add(t);
    if (t === 'kill') { const n = 8 + d * 2; o.push({ t, n, txt: `Clear the dead: defeat ${n} zombies`, r: { coins: 10 + d * 2 } }); }
    if (t === 'deliver') { const [k2, b] = pick(JOBRES), n = b + d * 2; o.push({ t, k: k2, n, txt: `Supply run: bring ${n} ${iname(k2).toLowerCase()} to the board`, r: { coins: Math.round(n * .9) + 4, ...(R() < .4 ? { bandage: 2 } : {}) } }); }
    if (t === 'hunt') { const pool = ['walker', 'drowned', ...(d >= 3 ? ['bloater', 'climber'] : []), ...(d >= 5 ? ['spitter'] : []), ...(d >= 2 && G.tools.pick ? ['lurker', 'gloombat', 'glowslime'] : []), ...(d >= 4 && G.tools.pick ? ['miner'] : [])], ty = pick(pool), n = 4 + (d / 2 | 0); o.push({ t, k: ty, n, txt: `Hunt ${n} ${ZNAME[ty]}${CAVEM[ty] ? ', down in the caves' : ''}`, r: { coins: 14 + d * 2, scrap: 2 } }); }
    if (t === 'unique') { const s = pick(ISLES.slice(1)), k2 = Object.keys(NODEX).find(q => NODEX[q].isle === s.kind), n = 4 + (R() * 4 | 0); o.push({ t, k: k2, n, txt: `Bring ${n} ${iname(k2).toLowerCase()} from ${s.name}`, r: { coins: 35 + n * 4, ...pick([{ whetstone: 1 }, { mapfrag: 1 }, { gapple: 1 }, { heartfruit: 1 }]) } }); }
    if (t === 'wreck') o.push({ t, n: 1, txt: 'Salvage: open a captain\'s chest on a shipwreck out at sea', r: { coins: 40 + d * 2, scrap: 5 } });
    if (t === 'scout') { const i = 1 + (R() * 6 | 0); o.push({ t, i, txt: `Scout ${ISLES[i].name}: set foot there, then report back`, r: { coins: 22, food: 3 } }); }
  }
  return o;
}
function jobProg(j) {
  if (j.t === 'kill') return Math.min(j.n, G.kills - j.base);
  if (j.t === 'hunt') return Math.min(j.n, (G.x.kt[j.k] || 0) - j.base);
  if (j.t === 'deliver' || j.t === 'unique') return Math.min(j.n, G.res[j.k]);
  if (j.t === 'wreck') return Math.min(j.n, (G.x.wkOpened || 0) - j.base);
  if (j.t === 'scout') return G.x.scouted && G.x.scouted.includes(j.id) ? 1 : 0;
  return 0;
}
const jobGoal = j => j.t === 'scout' ? 1 : j.n;
function openJobs() {
  const x = G.x; if (x.offerDay !== G.day) { x.offerDay = G.day; x.offers = makeOffers(); }
  openPanel('Job board', () => {
    const act = x.jobs.map((j, k) => { const pr = jobProg(j), done = pr >= jobGoal(j); return `<div class="rec"><div class="pic"><img src="${url(S.x_board)}" alt=""></div><div><b>${esc(j.txt)}</b><small>${j.t === 'scout' ? (done ? 'Scouted! Claim your pay' : 'Not there yet') : `${pr} / ${j.n}`} · Pay: ${esc(costTxt(j.r))}</small></div><div class="row">${done ? `<button class="btn" data-claim="${k}">Claim</button>` : ''}<button class="btn small" data-drop="${k}">Drop</button></div></div>`; }).join('');
    const off = x.offers.map((j, k) => `<div class="rec"><div class="pic"><img src="${PIU.mapfrag}" alt=""></div><div><b>${esc(j.txt)}</b><small>Pay: ${esc(costTxt(j.r))}</small></div><button class="btn" data-take="${k}" ${x.jobs.length >= 3 ? 'disabled' : ''}>Take</button></div>`).join('');
    const Q = x.qst ? `<div class="rec"><div class="pic"><img src="${url(S.x_board)}" alt=""></div><div><b>${esc(questLine())}</b><small>You promised. Follow the pink arrow. Pay: ${esc(costTxt(x.qst.pay))}</small></div><button class="btn small" data-qd="1">Give up</button></div>` : '';
    return `<div class="rec"><div class="pic"><img src="${artURL('sprites/world_hb_light.png')}" alt="" style="object-fit:contain"></div><div><b>Harbor: ${harborN()} of ${HB.length} rebuilt</b><small>Spend coins on the ruins by the dock. Each one helps the camp for good.</small></div><button class="btn" data-hv="1">Look</button></div>${Q}${meetRow()}<p>Take up to 3 jobs. New ones are pinned up every morning. Supply jobs take the items from your bag when you claim.</p><p><b>Your jobs (${x.jobs.length}/3)</b></p>${act || '<p>None yet.</p>'}<p><b>Today's notices</b></p>${off || '<p>All taken. Come back tomorrow.</p>'}<p class="fine">Jobs done: ${x.jobsDone || 0}</p>`;
  }, B => {
    B.querySelector('[data-hv]').onclick = () => openHarbor(true); meetBind(B); const qd = B.querySelector('[data-qd]'); if (qd) qd.onclick = () => { questDrop(); refreshPanel(); };
    B.querySelectorAll('[data-take]').forEach(b => b.onclick = () => { const j = x.offers.splice(+b.dataset.take, 1)[0]; j.id = Date.now() % 1e8 + '' + (rand() * 99 | 0); j.base = j.t === 'kill' ? G.kills : j.t === 'hunt' ? (G.x.kt[j.k] || 0) : j.t === 'wreck' ? (G.x.wkOpened || 0) : 0; x.jobs.push(j); sfx(600, .08, 'square', .04); refreshPanel(); });
    B.querySelectorAll('[data-drop]').forEach(b => b.onclick = () => { x.jobs.splice(+b.dataset.drop, 1); refreshPanel(); });
    B.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => { const j = x.jobs[+b.dataset.claim]; if (jobProg(j) < jobGoal(j)) return;
      if (j.t === 'deliver' || j.t === 'unique') G.res[j.k] -= j.n; x.jobs.splice(+b.dataset.claim, 1); x.jobsDone = (x.jobsDone || 0) + 1; toast('Job done! ' + gain(j.r)); jingle(); refreshPanel(); });
  });
}
// ---- generic panel inside the menu card ----
let panelFns = null;
function openPanel(title, html, bind) {
  if (G.build) stopBuild(); paused = true; $('menu').hidden = false; panelFns = { title, html, bind }; refreshPanel();
}
function refreshPanel() {
  const P = panelFns; if (!P) return;
  $('tabs').innerHTML = ''; $('menuh').textContent = P.title; $('menu').classList.add('panel1');
  $('menures').innerHTML = RES.filter(k => k === 'coins' || G.res[k] > 0).map(k => `<span title="${RNAME[k]}">${img(IC[k], RNAME[k])}${fmtN(G.res[k])}</span>`).join('');
  $('menubody').innerHTML = `<div class="recipes">${P.html()}</div>`; P.bind($('menubody')); hudUpdate();
}
$('menuclose').addEventListener('click', () => { panelFns = null; });
// ---- hut upgrades ----
const HUTUP = [null, null, { wood: 30, stone: 20, coins: 40 }, { stone: 40, scrap: 15, coins: 120 }];
const hutBeds = () => G.x ? ((G.x.hut || 1) - 1) * 2 : 0;
function hutUpHTML() {
  const h = G.x.hut || 1, row = (n, d, c, lv) => `<div class="rec"><div class="pic"><img src="${url(S.hut)}" alt=""></div><div><b>${n}</b><small>${d}</small>${costHTML(c)}</div><button class="btn" data-hut="${lv}" ${has(c) ? '' : 'disabled'}>Build</button></div>`;
  if (h === 1) return row('Hut level 2: chimney and bunks', '+2 beds without tents. You heal an extra heart every morning', HUTUP[2], 2);
  if (h === 2) return row('Hut level 3: stone hall', '+2 more beds, members get 6 health, guards hit harder, camp fence +40 strength', HUTUP[3], 3);
  return '<p><b>Your hut is fully upgraded.</b></p>';
}
function bindMenuX(B) {
  B.querySelectorAll('[data-hut]').forEach(b => b.onclick = () => { const lv = +b.dataset.hut, c = HUTUP[lv]; if (!has(c)) return; pay(c); G.x.hut = lv; fenceApply(false);
    if (lv === 3) for (const w of campWalls()) { w.max += 3; w.hp += 3; } jingle(); toast(`Hut upgraded to level ${lv}!`); renderMenu(); autosave(); });
  B.querySelectorAll('[data-log]').forEach(b => b.onclick = () => openLog());
  B.querySelectorAll('[data-help]').forEach(b => b.onclick = () => openHelp());
  B.querySelectorAll('[data-goal]').forEach(b => b.onclick = () => { closeMenu(); });
  B.querySelectorAll('[data-dogname]').forEach(b => b.onclick = () => renameDog());
}
function goalsHTML() {
  const s = STEPS[G.x.q], n = litCount();
  const bc = ISLES.slice(1).map((is, k) => { const i = k + 1, on = G.x.beacons[i]; return `<div class="rec"><div class="pic"><img src="${on ? url(S.x_pyre) : url(S.x_beacon)}" alt=""></div><div><b>${esc(is.name)}${on ? ' · lit' : ''}</b><small>${on ? esc(PERK[is.kind]) : `${esc(TRIAL[is.kind][0])}: ${esc(TRIAL[is.kind][1])} Needs ${esc(costTxt(BEACON_COST[is.kind]))}.`}</small></div></div>`; }).join('');
  return `<p><b>Goal:</b> ${esc(s.t)}${s.p ? ` (${s.p()})` : ''}</p><p class="fine">${GUIDE[G.x.q] ? fillKeys(GUIDE[G.x.q]) : esc(s.h)}</p>${whyHTML()}<div class="row"><button class="btn small" data-help>More help with this goal</button><button class="btn small" data-log>Captain's log</button></div><p><b>Beacons ${n} / 6</b>. Light all six, then build and light the signal fire by the dock to call a rescue ship.</p>${bc}
    ${seasonHTML()}<p><b>Story</b></p>${STEPS.map((q, k) => `<p class="fine">${k < G.x.q ? '✔' : k === G.x.q ? '▶' : '·'} ${esc(q.t)}</p>`).join('')}${achHTML()}`;
}
// ---- stash ----
const STASH_COST = [null, { wood: 20, scrap: 4 }, { wood: 30, scrap: 10, coins: 50 }];
function openStash() {
  const x = G.x; const size = x.stash > 1 ? 40 : 20; while (x.box.length < size) x.box.push(null);
  const slot = (q, i, w) => `<button class="slot" data-${w}="${i}" aria-label="${q ? esc(iname(q.id)) + ' ' + q.n : 'empty'}">${q ? `<img src="${itemIcon(q.id)}" alt=""><span>${q.n > 1 ? q.n : ''}</span>` : ''}</button>`;
  openPanel('Camp stash', () => `<p>Tap an item to move the whole stack. Things in the stash are safe when you fall.</p><p><b>Bag</b></p><div class="inv">${G.inv.map((q, i) => slot(q, i, 'bi')).join('')}</div>
    <p><b>Stash</b> (${x.box.filter(Boolean).length}/${size})</p><div class="inv">${x.box.map((q, i) => slot(q, i, 'si')).join('')}</div>
    <div class="row"><button class="btn" data-dep="1">Store all resources</button>${x.stash < 2 ? `<button class="btn" data-sup="1" ${has(STASH_COST[2]) ? '' : 'disabled'}>Bigger stash: ${esc(costTxt(STASH_COST[2]))}</button>` : ''}</div>`, B => {
    const toBox = i => { const q = G.inv[i]; if (!q) return; let n = q.n; for (const b of x.box) if (b && b.id === q.id && b.n < STACK(q.id)) { const a = Math.min(n, STACK(q.id) - b.n); b.n += a; n -= a; }
      for (let k = 0; k < x.box.length && n > 0; k++) if (!x.box[k]) { const a = Math.min(n, STACK(q.id)); x.box[k] = { id: q.id, n: a }; n -= a; } if (n === q.n) toast('The stash is full'); q.n = n; if (!n) G.inv[i] = null; };
    B.querySelectorAll('[data-bi]').forEach(b => b.onclick = () => { toBox(+b.dataset.bi); sfx(400, .05, 'square', .03); refreshPanel(); });
    B.querySelectorAll('[data-si]').forEach(b => b.onclick = () => { const i = +b.dataset.si, q = x.box[i]; if (!q) return; const left = invAdd(q.id, q.n); if (left === q.n) toast('Your bag is full'); q.n = left; if (!left) x.box[i] = null; sfx(400, .05, 'square', .03); refreshPanel(); });
    B.querySelectorAll('[data-dep]').forEach(b => b.onclick = () => { for (let i = 0; i < INV; i++) { const q = G.inv[i]; if (q && (RES.includes(q.id) || XRES[q.id])) toBox(i); } refreshPanel(); });
    B.querySelectorAll('[data-sup]').forEach(b => b.onclick = () => { if (!has(STASH_COST[2])) return; pay(STASH_COST[2]); x.stash = 2; jingle(); openStash(); });
  });
}
// ---- workshop: weapon upgrades ----
const WORK_COST = { wood: 25, stone: 15, scrap: 8 };
const WUP = [null, { coins: 30, scrap: 5 }, { coins: 70, scrap: 10, obsidian: 4 }, { coins: 150, scrap: 20, obsidian: 6, ice: 6 }];
const wBonus = W => (G.x && G.x.wlv[W.id] || 0) + (G.x && lit('iron') ? 1 : 0) + perkN('might');
const wSpeed = W => ((G.x && G.x.wlv[W.id] >= 3) ? .85 : 1) * (1 - perkN('haste') * .08);
function openWorkshop() {
  openPanel('Workshop', () => {
    const own = WEAPONS.filter(w => w.base || (!w.stackable && invCount(w.id) > 0) || (w.stackable && invCount(w.id) > 0));
    return `<p>Upgrade your weapons: each level adds +1 damage, and level 3 also makes them 15% faster. Level 2 and 3 need volcanic obsidian and Frostfang ice. Level 4 needs moonstones, from cave crystals and the temple under the Mangrove.</p>` + own.map(w => { const lv = G.x.wlv[w.id] || 0, c = WUP[lv + 1];
      return `<div class="rec"><div class="pic"><img src="${PIU['w_' + w.id]}" alt=""></div><div><b>${esc(w.n)} ${'★'.repeat(lv)}${'☆'.repeat(Math.max(0, 4 - lv))}</b><small>Damage ${w.dmg + lv}${lv >= 3 ? ', faster' : ''}</small>${c ? costHTML(c) : ''}</div>${c ? `<button class="btn" data-up="${w.id}" ${has(c) ? '' : 'disabled'}>Upgrade</button>` : '<button class="btn" disabled>Maxed</button>'}</div>`; }).join('');
  }, B => B.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const id = b.dataset.up, lv = G.x.wlv[id] || 0, c = WUP[lv + 1]; if (!c || !has(c)) return; pay(c); G.x.wlv[id] = lv + 1; sfx(900, .1, 'square', .05); setTimeout(() => sfx(1200, .15, 'square', .05), 90); burst(WORK.x, WORK.y - 8, '#ffd24a', 10, 30); toast(`${WBY[id].n} is now level ${lv + 1}!`); refreshPanel(); }));
}
// ---- trader rare goods ----
function traderRare(npc, opts) {
  if (npc.rareSold || (npc.id && G.x.rare.includes(npc.id))) return;
  const R = seeded((npc.x | 0) * 31 + (npc.y | 0)), RW = WEAPONS.filter(w => w.rare && !invCount(w.id)), B = freeBps();
  const pool = [['whetstone', 55], ['heartfruit', 75], ['gapple', 35], ['mapfrag', 18]]; if (B.length) pool.push(['bp_' + B[0].id, 90]); if (RW.length) pool.push([RW[R() * RW.length | 0].id, 180]);
  const [k, c] = pool[R() * pool.length | 0];
  opts.push([`Rare: ${iname(k)} for ${c} coins`, G.coins >= c, () => { G.coins -= c; give(k, 1); if (WBY[k]?.ammo) give(WBY[k].ammo, 12); npc.rareSold = 1; if (npc.id) G.x.rare.push(npc.id); jingle(); talk(npc); toast(`Bought ${iname(k)}!`); }]);
}
// ---- casino limits ----
const casMax = () => Math.round((10 + G.day * 8) * (prize('dice') ? 1.5 : 1)), casRounds = () => Math.round((12 + G.day * 2) * (prize('dice') ? 1.5 : 1));
function casinoLimits() {
  const x = G.x; if (x.casDay !== G.day) { x.casDay = G.day; x.casN = 0; }
  return {
    check: (id, n, extra) => { if (!extra && x.casN >= casRounds()) return 'The dealer is tired. Come back tomorrow (island time).'; if (!extra && n > casMax()) return `The table limit today is ${casMax()}. It goes up every day.`; return null; },
    round: (id, n, extra) => { if (!extra) { x.casN++; casTokens(); } },
    info: () => `Table limit ${casMax()} per bet · ${Math.max(0, casRounds() - x.casN)} rounds left today`,
  };
}
