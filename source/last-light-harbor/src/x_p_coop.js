// ================= play together: live co-op through the artifact's room =================
// The host's game runs the world (zombies, time, the camp). The friend loads the host's saved island,
// then both games trade their state about ten times a second through room presence. Everything that
// arrives from the other game is untrusted data: numbers are clamped and names are only ever shown as text.
const COOP = { role: null, code: '', named: null, mate: null, mp: null, seq: 0, ev: [], seen: 0, sendT: 0, joining: false, own: null, rdyFor: null, nid: 0, loaded: false, msg: '' };
let ROOMNS = null, REM = null;
(async () => { await 0; try { ROOMNS = window.claude && window.claude.use ? await window.claude.use('room') : null; } catch (e) { ROOMNS = null; } if (!ROOMNS && window.LLH_STANDALONE) ROOMNS = P2PNS; coopUI(); })();
const isP2P = () => ROOMNS && ROOMNS.kind === 'p2p';
let CV = 'pick';
const CODEA = 'ACDEFHJKMNPRTWXY3479';
const cleanName = v => String(v ?? '').replace(/[^\p{L}\p{N} _.'-]/gu, '').slice(0, 16) || 'Friend';
const num = (v, lo, hi, d = 0) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const myName = () => { let n = window.Account?.user; if (!n) try { n = localStorage.getItem('llh-name'); } catch (e) {} return cleanName(n || 'Friend'); };
// ---- the overlay ----
{
  const ov = el('div', { class: 'over', id: 'coopov', hidden: '' }, $('frame'));
  ov.innerHTML = `<div class="card coopcard"><h2>Multiplayer</h2><p id="coopmsg" role="status"></p>
    <label class="field" id="cnamew" hidden>Your name<input id="cname" maxlength="16" autocomplete="nickname" spellcheck="false" placeholder="Friend"></label>
    <div id="cpick" class="cpick"><button class="btn cbig" id="chost"><b>Host a game</b><small>Get a room code to send to a friend. They join your island.</small></button>
      <button class="btn cbig" id="cjoinopen"><b>Join a game</b><small>Type in the room code your friend sent you.</small></button></div>
    <div id="chostv" hidden><p class="clab">Your room code</p><p class="codebig" id="ccodeshow"></p>
      <div class="row"><button class="btn small" id="ccopy">Copy code</button><button class="btn small" id="clink" hidden>Copy invite link</button></div>
      <p class="cwait" id="cwait"></p></div>
    <div id="cjoinv" hidden><label class="field clab">Room code<input id="ccode" class="codein" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD" inputmode="text"></label>
      <div class="row"><button class="btn" id="cjoin">Join game</button></div></div>
    <div class="row"><button class="btn" id="cback" hidden>Back</button><button class="btn" id="cstop" hidden>Leave multiplayer</button><button class="btn" id="coopclose">Close</button></div>
    <p class="fine" id="cfine"></p></div>`;
  let back = null;
  window.openCoop = (from, view) => { back = from; if (from) $(from).hidden = true; ov.hidden = false; if (!COOP.role) CV = view || 'pick'; coopUI(); (CV === 'join' && !COOP.role ? $('ccode') : $('coopclose')).focus({ preventScroll: true }); };
  $('coopclose').onclick = () => { ov.hidden = true; if (back && !(back === 'paused' && !paused) && !(back === 'title' && running)) $(back).hidden = false; if (back === 'paused' && running && !$('paused').hidden) {} };
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); (!$('cback').hidden ? $('cback') : $('coopclose')).click(); } });
  $('chost').onclick = () => { if (!running) { if (!ready) return; back = null; $('title').hidden = true; $('play').click(); } hostStart(); };
  try { $('cname').value = localStorage.getItem('llh-name') || ''; } catch (e) {}
  $('cname').addEventListener('input', e => { const v = cleanName(e.target.value); try { localStorage.setItem('llh-name', e.target.value.trim() ? v : ''); } catch (er) {} });
  $('cjoinopen').onclick = () => { CV = 'join'; coopUI(); $('ccode').focus(); };
  $('cback').onclick = () => { CV = 'pick'; coopUI(); };
  $('cjoin').onclick = () => joinStart($('ccode').value); $('ccode').addEventListener('keydown', e => { if (e.key === 'Enter') joinStart($('ccode').value); });
  $('ccode').addEventListener('input', e => { const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); if (v !== e.target.value) e.target.value = v; });
  const copy = (t, b, done) => { const ok = () => { const o = b.textContent; b.textContent = done; setTimeout(() => b.textContent = o, 1500); };
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(ok, () => { const a = el('textarea', {}, document.body); a.value = t; a.select(); try { document.execCommand('copy'); ok(); } catch (e) {} a.remove(); }); };
  $('ccopy').onclick = () => copy(COOP.code, $('ccopy'), 'Copied!');
  $('clink').onclick = () => copy(inviteLink(), $('clink'), 'Link copied!');
  $('cstop').onclick = () => { coopEnd(true); CV = 'pick'; coopUI(); };
  el('button', { class: 'btn', id: 'pcoop', text: 'Multiplayer' }, $('paused').querySelector('.row')).onclick = () => openCoop('paused');
  el('button', { class: 'btn', id: 'tcoop', text: 'Multiplayer' }, $('title').querySelector('.row')).onclick = () => openCoop('title');
  el('div', { class: 'tag', id: 'matetag', hidden: '' }, $('frame').querySelector('.hud'));
  el('div', { class: 'panel', id: 'coopbar', hidden: '' }, $('frame').querySelector('.hud'));
}
const inviteLink = () => { try { const u = new URL(location.href); u.search = '?join=' + COOP.code; u.hash = ''; return u.href; } catch (e) { return COOP.code; } };
function coopUI() {
  const ov = $('coopov'); if (!ov) return; const on = !!COOP.role, host = COOP.role === 'host', guest = COOP.role === 'guest';
  let m = COOP.msg;
  if (!m) m = !ROOMNS ? 'Multiplayer isn\'t available in this view. Open the game while signed in to Claude (a public link can\'t connect), or ask whoever shared it to invite you.'
    : host ? (COOP.mate ? `${cleanName(COOP.mp?.n)} joined your island! Close this to play.` : '')
    : guest ? (COOP.loaded ? `Playing on ${cleanName(COOP.mp?.n)}'s island.` : COOP.mate ? 'Connected! Loading your friend\'s island…' : 'Connecting to your friend…')
    : CV === 'join' ? 'Ask your friend for their 4-letter room code and type it here.' : 'Play live with a friend on one island.';
  $('coopmsg').textContent = m;
  const view = !ROOMNS ? 'none' : host ? 'host' : guest ? 'busy' : CV;
  $('cpick').hidden = view !== 'pick'; $('chostv').hidden = view !== 'host'; $('cjoinv').hidden = view !== 'join';
  $('cnamew').hidden = !isP2P() || on || window.Account?.online;
  $('chost').disabled = !ready; $('cback').hidden = view !== 'join'; $('cstop').hidden = !on;
  $('ccodeshow').textContent = COOP.code; $('clink').hidden = !isP2P();
  $('cwait').textContent = host ? (COOP.mate ? `✔ ${cleanName(COOP.mp?.n)} is here` : 'Waiting for your friend to join…') : '';
  $('cwait').classList.toggle('on', !!(host && !COOP.mate));
  $('cfine').textContent = isP2P() ? 'Your games connect directly over the internet, so both of you need to be online. Your friend plays on your island, and whatever they gather goes home with them. Some school or work networks block direct connections.'
    : 'Two players on one island, live. Both of you need to have this game open while signed in to Claude, and the friend must have been invited to it. The host needs to be logged in to a game account so the island can be loaded.';
  $('pcoop').textContent = on ? 'Multiplayer (on)' : 'Multiplayer';
}
// ---- starting ----
async function hostStart() {
  if (!ROOMNS || COOP.role) return;
  if (!isP2P() && !window.Account?.online) { COOP.msg = 'Log in to a game account first (title screen, Log in). Your island is loaded from your cloud save.'; coopUI(); COOP.msg = ''; return; }
  let code = '', named = null; COOP.msg = 'Opening a room…'; CV = 'pick'; coopUI(); COOP.msg = '';
  for (let k = 0; k < 4 && !named; k++) { code = ''; for (let i = 0; i < 4; i++) code += CODEA[Math.random() * CODEA.length | 0];
    try { named = await ROOMNS.join('llh-' + code.toLowerCase(), 'host'); } catch (e) { if (!(e && e.type === 'unavailable-id')) break; } }
  if (!named) { COOP.msg = isP2P() ? 'Couldn\'t open a room. Check your internet connection and try again.' : 'Couldn\'t open a room right now. Try again in a moment.'; coopUI(); COOP.msg = ''; return; }
  COOP.named = named;
  Object.assign(COOP, { role: 'host', code, mate: null, mp: null, seq: 0, ev: [], seen: 0, rdyFor: null, nid: 0 });
  G.coop = { host: 1 }; autosave();
  COOP.named.onPeers(coopPeers, () => { toast('Lost the connection for playing together'); coopEnd(false); });
  coopSend(true); coopUI();
}
async function joinStart(raw) {
  const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  if (!ROOMNS || COOP.role) return; if (code.length !== 4) { COOP.msg = 'Codes are 4 letters and numbers.'; coopUI(); COOP.msg = ''; return; }
  if (!ready) { COOP.msg = 'One moment, the island is still loading…'; coopUI(); COOP.msg = ''; return; }
  COOP.msg = 'Connecting to your friend…'; coopUI(); COOP.msg = ''; $('cjoin').disabled = true;
  try { COOP.named = await ROOMNS.join('llh-' + code.toLowerCase(), 'guest'); } catch (e) { $('cjoin').disabled = false; COOP.msg = isP2P() ? 'Couldn\'t connect. Check your internet connection and try again.' : 'Couldn\'t reach that room right now. Try again in a moment.'; coopUI(); COOP.msg = ''; return; }
  $('cjoin').disabled = false;
  Object.assign(COOP, { role: 'guest', code, mate: null, mp: null, seq: 0, ev: [], seen: 0, loaded: false });
  COOP.named.presence({ r: 'g', c: code, n: myName(), p: null, ev: [] });
  COOP.named.onPeers(coopPeers, why => { const was = COOP.loaded; coopEnd(was); COOP.msg = why === 'nohost' ? 'No one is hosting with that code. Check it with your friend.' : why === 'busy' ? 'That game already has a friend in it.' : 'Lost the connection to your friend.'; CV = 'join'; if (!was) { $('coopov').hidden = false; } else toast(COOP.msg); coopUI(); COOP.msg = ''; });
  coopUI();
  setTimeout(() => { if (COOP.role === 'guest' && !COOP.mate) { COOP.msg = 'No one is hosting with that code. Check it with your friend.'; coopUI(); COOP.msg = ''; coopEnd(false); coopUI(); } }, 15000);
}
function coopPeers(ch) {
  const want = COOP.role === 'host' ? 'g' : 'h';
  if (COOP.mate && ch.left.some(q => q.peer === COOP.mate)) { toast(`${cleanName(COOP.mp?.n)} left`); if (COOP.role === 'guest') { coopEnd(true); return; } COOP.mate = null; COOP.mp = null; REM = null; coopUI(); }
  if (!COOP.mate) { const q = ch.peers.find(q => !q.isMe && q.presence && q.presence.r === want && q.presence.c === COOP.code); if (q) coopMeet(q); }
}
async function coopMeet(q) {
  COOP.mate = q.peer; COOP.mp = q.presence; COOP.seen = 0; if (COOP.role === 'host') COOP.ev = [];
  if (COOP.role === 'host') {
    toast(`${cleanName(q.presence.n)} joined your island!`); G.x.cooped = 1; tip('coop'); autosave();
    try { await window.Account?.settled?.(); } catch (e) {}
    COOP.rdyFor = q.peer; coopSend(true); coopUI();
  } else coopUI();
}
// the friend loads the host's island once the host says the save is fresh
async function guestLoad(hp) {
  if (COOP.loaded || COOP.loading) return; COOP.loading = true;
  const id = String(hp.a || '').slice(0, 40); let sv = null;
  try { sv = COOP.named && COOP.named.getSave ? p2pSave(await COOP.named.getSave()) : XT.coopFetch ? await XT.coopFetch(id) : await fetchSave(id); } catch (e) { sv = null; }
  COOP.loading = false;
  if (!sv || !sv.day) { COOP.msg = 'Couldn\'t load your friend\'s island. Ask them to check they are logged in.'; coopUI(); COOP.msg = ''; coopEnd(false); coopUI(); return; }
  const mine = running && G && !G.visit ? snapshotSave() : pendingSave;
  COOP.own = mine ? JSON.parse(JSON.stringify(mine)) : null;
  const carry = mine ? mine.carry : null, food = mine?.x?.food;
  ['title', 'paused', 'coopov', 'board', 'menu'].forEach(i => $(i).hidden = true);
  COOP.joining = true; applySave({ ...sv, carry: carry || { inv: Array(INV).fill(null), coins: 0, hp: 5, max: 5 } }); COOP.joining = false;
  G.coop = { guest: 1 }; G.x.food = food ?? 80; G.x.cooped = 1; G.npcs = []; G.members = []; G.zs = []; G.x.qst = null; G.x.dev = null; G.x.trial = null; G.x.boss = null; G.x.tips = { ...(mine?.x?.tips || {}) };
  G.p.x = FIRE.x + 10; G.p.y = FIRE.y + 16; G.p.layer = 0; G.p.boat = 0;
  COOP.loaded = true; paused = false; running = true; tip('coop');
  banner(`On ${cleanName(hp.n)}'s island`, 'Fight side by side. What you gather goes home with you.'); coopUI();
}
async function fetchSave(id) { const db = window.Account?.db || window.Account?.anyDb?.(); if (!db || !id) return null; const s = await db.doc('players/' + id).get(), d = s.exists ? s.data() : null; return d && d.save ? JSON.parse(d.save) : null; }
function coopEnd(restore) {
  const was = COOP.role, named = COOP.named;
  Object.assign(COOP, { role: null, named: null, mate: null, mp: null, rdyFor: null, loaded: false, loading: false }); REM = null; $('matetag').hidden = true; $('coopbar').hidden = true;
  try { named && named.leave(); } catch (e) {}
  if (G) delete G.coop;
  if (was === 'guest' && restore && G && G.x) {
    const carry = snapshotSave().carry, food = G.x.food, own = COOP.own; COOP.own = null;
    if (own) { own.carry = carry; own.x = { ...(own.x || {}), food, cooped: 1 }; applySave(own); } else { start(1, carry); G.x.food = food; G.x.cooped = 1; }
    toast('Back home, with everything you gathered'); autosave();
  }
  coopUI();
}
// ---- what each game sends ----
function evPush(...a) { if (!COOP.mate && COOP.role !== 'guest') return; COOP.ev.push([++COOP.seq, ...a]); if (COOP.ev.length > 24) COOP.ev.shift(); }
const r1 = v => Math.round(v * 10) / 10;
function coopSend(force) {
  const n = COOP.named; if (!n) return;
  const p = G.p, me = [Math.round(p.x), Math.round(p.y), p.face, p.moving > 0 ? 1 : 0, p.layer, shBoat(p), p.atk > 0 ? 1 : 0, G.weapon || 'spear', Math.ceil(p.hp), p.max, shWear(), shRide(p), G.tools.lantern ? 2 : 1];
  if (COOP.role === 'host') {
    const o = { r: 'h', c: COOP.code, n: myName(), a: window.Account?.id || null, rdy: COOP.rdyFor, p: me, ev: COOP.ev };
    o.t = [G.phase === 'day' ? 0 : G.phase === 'night' ? 1 : 2, Math.round(G.phase === 'day' ? G.t : G.phase === 'night' ? G.nightT : G.dawn * 10), G.day, Math.round(G.dark * 100), G.x.night || 'normal']; o.z = o.m = o.wl = []; o.d = null; storySend(o); herdSend(o); wkSend(o); shareSend(o);
    if (REM) {
      const zs = G.zs.filter(z => z.hp > 0 && !z.under && Math.abs(z.x - REM.x) < 260 && Math.abs(z.y - REM.y) < 200 && z.layer === REM.layer).sort((a, b) => Math.hypot(a.x - REM.x, a.y - REM.y) - Math.hypot(b.x - REM.x, b.y - REM.y)).slice(0, 40);
      o.z = zs.map(z => [z.nid || (z.nid = ++COOP.nid), z.type, Math.round(z.x), Math.round(z.y), z.hp, z.max || z.hp, z.face, z.flash > 0 ? 1 : 0, zFlags(z), z.crew != null ? z.crew + 1 : 0]);
      o.m = G.members.filter(m => Math.abs(m.x - REM.x) < 300 && Math.abs(m.y - REM.y) < 240).slice(0, 10).map(m => [m.role, Math.round(m.x), Math.round(m.y), m.face, m.moving > 0 ? 1 : 0, m.cid || 0, cleanName(m.name), crNet(m)]);
      o.d = DOG && G.x.dog ? [Math.round(DOG.x), Math.round(DOG.y), DOG.face, DOG.moving > 0 ? 1 : 0, DOG.mode === 'dig' ? 1 : 0] : null;
      const wl = []; wallGrid.query(REM.x - 200, REM.y - 160, REM.x + 200, REM.y + 160, w => { if (w.hp < w.max) wl.push([w.x, w.y, Math.ceil(w.hp), w.hp / w.max]); }); o.wl = wl.sort((a, b) => a[3] - b[3]).slice(0, 80).map(a => a.slice(0, 3));
      o.cl = G.cells.slice(0, 600).map(c => ((c.st & 3) | Math.max(0, c.crop ? Object.keys(CROPS).indexOf(c.crop) : 0) << 2 | (c.wet > 0 ? 16 : 0)).toString(36)).join('');
    }
    coopFit(o);
    n.presence(o).catch(() => {});
  } else n.presence({ r: 'g', c: COOP.code, n: myName(), p: COOP.loaded ? me : null, ev: COOP.ev }).catch(() => {});
}
// ---- what each game does with the other's state ----
function coopTick(dt) {
  if (!COOP.role || !COOP.named) return;
  coopSend();
  const peer = COOP.mate && COOP.named.peers().find(q => q.peer === COOP.mate), pr = peer && peer.presence;
  if (!pr) return;
  if (COOP.role === 'guest' && !COOP.loaded) { if (pr.rdy && pr.rdy === COOP.named.peers().find(q => q.isMe && q.sameTab)?.peer) guestLoad(pr); return; }
  COOP.mp = pr;
  // the other player
  const q = Array.isArray(pr.p) ? pr.p : null;
  if (q) { const x = num(q[0], 0, WW), y = num(q[1], 0, WH);
    if (!REM) REM = { x, y, hp: 99, max: 99, inv: 0, remote: 1 };
    Object.assign(REM, { tx: x, ty: y, face: q[2] < 0 ? -1 : 1, moving: q[3] ? 1 : 0, layer: q[4] === 1 ? 1 : 0, boat: !!q[5], atk: !!q[6], w: own(WBY, q[7]) ? q[7] : 'spear', php: num(q[8], 0, 99), pmax: num(q[9], 1, 99, 5) }); shMate(REM, q);
    if (Math.hypot(REM.x - x, REM.y - y) > 120) { REM.x = x; REM.y = y; } }
  // events, in order, each once
  const evs = Array.isArray(pr.ev) ? pr.ev.filter(e => Array.isArray(e) && +e[0] > COOP.seen).sort((a, b) => a[0] - b[0]) : [];
  for (const e of evs.map(evClean)) { COOP.seen = +e[0]; try { coopApply(e); } catch (er) {} }
  if (COOP.role === 'guest') guestMirror(pr);
  const bar = $('coopbar'); bar.hidden = false; const t = `Playing with ${cleanName(pr.n)}`; if (bar.textContent !== t) bar.textContent = t;
}
function coopMove(dt) { if (REM) { const k = Math.min(1, dt * 12); REM.x += ((REM.tx ?? REM.x) - REM.x) * k; REM.y += ((REM.ty ?? REM.y) - REM.y) * k; REM.mv = REM.moving ? (REM.mv || 0) + dt : 0; } }
const byNid = id => G.zs.find(z => z.nid === id);
function nodeAt(x, y) { let r = null; nodeGrid.query(x - 24, y - 24, x + 24, y + 24, n => { if (n.x === x && n.y === y) r = n; }); return r; }
function goneId(id) { for (const k of ['crates', 'gold', 'spots', 'cchests']) { const i = G[k].findIndex(o => o.id === id); if (i >= 0) G[k].splice(i, 1); } }
function coopApply(e) {
  if (wkApply(e) || shareApply(e)) return; if (storyApply(e) || lootApply(e)) return; const t = e[1], host = COOP.role === 'host'; if (farmEv(t, e, host)) return;
  if (t === 'n') { const n = nodeAt(+e[2], +e[3]); if (n) { n.hp = num(e[4], -9, 9); n.shake = .2; } }
  else if (t === 'g') goneId(String(e[2]));
  else if (host && t === 'h') { const z = byNid(+e[2]); if (z && z.hp > 0) { const before = z.hp; G.noReward = 1; hurtZombie(z, num(e[3], 0, 30), num(e[4], -50, 50), num(e[5], -50, 50), 5); G.noReward = 0; if (z.hp <= 0 && before > 0) { evPush('kc', z.coin || 1); } G.zs = G.zs.filter(q => q.hp > 0); } }
  else if (host && t === 'wr') { let w = null; wallGrid.query(+e[2], +e[3], +e[2], +e[3], s => { if (s.x === +e[2] && s.y === +e[3]) w = s; }); if (w) w.hp = num(e[4], 0, w.max); }
  else if (host && t === 'cell') { const c = G.cells[+e[2]]; if (c) { c.st = num(e[3], 0, 3) | 0; c.crop = Object.keys(CROPS)[num(e[4], 0, 3) | 0]; if (c.crop === 'carrot') c.crop = null; c.wet = e[5] ? WET : c.wet; c.g = 0; } }
  else if (!host && t === 'bt') { if (!G.x.dead) hurtPlayer(num(e[2], 0, 6), { type: String(e[3]) }); }
  else if (!host && t === 'kc') { G.res.coins += num(e[2], 0, 50) | 0; G.kills++; gainXP(4); }
  else if (!host && t === 'b') { const B = BUILDS.find(b => b.id === e[2]); if (B && onMap(e[3], e[4]) && !G.builds.some(q => q.kind === B.id && q.x === +e[3] && q.y === +e[4])) { const o = { kind: B.id, x: +e[3], y: +e[4], w: B.w, h: B.h, layer: e[5] ? 1 : 0, hp: buildHP(B.id), cd: 0, ht: 0 }; G.builds.push(o); buildGrid.add(o, o.x, o.y, o.x + o.w - 1, o.y + o.h - 1); if (B.id === 'plot') for (const [dx, dy] of [[0, 2], [12, 2], [0, 13], [12, 13]]) G.cells.push({ x: o.x + dx, y: o.y + dy, st: 0, g: 0 }); } }
  else if (!host && t === 'wa') { if (own(WALLHP, e[2]) && onMap(e[3], e[4]) && !G.walls.some(q => q.x === +e[3] && q.y === +e[4])) addWall(+e[3], +e[4], 8, 8, e[2], WALLHP[e[2]] + G.wallBonus, e[5] ? 1 : 0, String(e[2]).endsWith('gate') ? { gate: true } : {}); }
  else if (!host && t === 'rm') { const x = +e[2], y = +e[3]; const w = G.walls.find(s => s.x === x && s.y === y); if (w) { G.walls.splice(G.walls.indexOf(w), 1); wallGrid.remove(w); } else { const b = G.builds.find(s => s.x === x && s.y === y); if (b) { G.builds.splice(G.builds.indexOf(b), 1); buildGrid.remove(b); if (b.kind === 'plot') G.cells = G.cells.filter(c => !inR(b, c.x + 1, c.y + 1)); } } }
}
function guestMirror(pr) {
  // the clock
  if (Array.isArray(pr.t)) { const [ph, v, day, dark, nt] = pr.t; G.phase = ph === 0 ? 'day' : ph === 1 ? 'night' : 'dawn'; if (ph === 0) G.t = num(v, 0, G.dayLen); else if (ph === 1) G.nightT = num(v, 0, 999); else G.dawn = num(v, 0, 40) / 10; G.day = num(day, 1, 9999, G.day) | 0; G.dark = num(dark, 0, 100) / 100; G.x.night = ['normal', 'fog', 'blood', 'siege', 'final'].includes(nt) ? nt : 'normal'; }
  // zombies: the host's are the real ones, these follow them
  if (Array.isArray(pr.z)) { const keep = new Set();
    for (const a of pr.z) { if (!Array.isArray(a)) continue; const id = +a[0], type = own(ZT, a[1]) ? a[1] : 'walker'; keep.add(id); let z = byNid(id);
      if (!z) { z = addZombie(type, num(a[2], 0, WW), num(a[3], 0, WH), false, REM ? REM.layer : G.p.layer, true); z.nid = id; }
      z.tx = num(a[2], 0, WW); z.ty = num(a[3], 0, WH); z.hp = num(a[4], 0, 999); z.max = num(a[5], 1, 999); z.face = a[6] < 0 ? -1 : 1; if (a[7]) z.flash = Math.max(z.flash, .08); zFlagsIn(z, a); }
    G.zs = G.zs.filter(z => z.nid && keep.has(z.nid)); }
  // members, the dog, walls and farm beds
  if (Array.isArray(pr.m)) G.members = pr.m.filter(Array.isArray).map((a, i) => { const role = own(ROLES, a[0]) ? a[0] : 'farmer', nk = cleanName(a[6]) + (a[5] || ''), old = G.members.find(m => m.nk === nk && Math.hypot(m.x - num(a[1], 0, WW), m.y - num(a[2], 0, WH)) < 120);
    const o = old && old.role === role ? old : { name: '', nk, role, x: num(a[1], 0, WW), y: num(a[2], 0, WH), hp: 4, max: 4, cd: 0, face: 1, tx: 0, ty: 0, wt: 0 };
    o.tx2 = num(a[1], 0, WW); o.ty2 = num(a[2], 0, WH); o.face = a[3] < 0 ? -1 : 1; o.mv2 = !!a[4]; crIn(o, a[7]); return o; });
  if (Array.isArray(pr.d)) { const [x, y, f, mv, dig] = pr.d; if (!DOG || !DOG.mirror) DOG = { x: num(x, 0, WW), y: num(y, 0, WH), face: 1, mode: 'follow', t: 0, moving: 0, mirror: 1 };
    DOG.tx = num(x, 0, WW); DOG.ty = num(y, 0, WH); DOG.face = f < 0 ? -1 : 1; DOG.mv = !!mv; DOG.mode = dig ? 'dig' : 'follow'; } else if (DOG && DOG.mirror) DOG = null;
  if (Array.isArray(pr.wl)) { const m = new Map(pr.wl.filter(Array.isArray).map(a => [a[0] + ',' + a[1], num(a[2], 0, 99)])); const p = G.p; wallGrid.query(p.x - 190, p.y - 150, p.x + 190, p.y + 150, w => { const v = m.get(w.x + ',' + w.y); w.hp = v == null ? w.max : Math.min(w.max, v); }); }
  if (typeof pr.cl === 'string') [...pr.cl.slice(0, 600)].forEach((h, i) => { const c = G.cells[i], v = parseInt(h, 36); if (!c || !(v >= 0)) return; const a = [v & 3, v >> 2 & 3, v & 16]; if (c.st !== a[0]) c.g = 0; c.st = num(a[0], 0, 3) | 0; const k = Object.keys(CROPS)[num(a[1], 0, 3) | 0]; c.crop = k === 'carrot' ? null : k; c.wet = a[2] ? Math.max(c.wet || 0, 1) : 0; });
  storyMirror(pr); herdMirror(pr); wkMirror(pr); shareMirror(pr);
}
// smooth movement between updates, every frame
function coopFrame(dt) {
  coopMove(dt); if (!coopGuest()) return; friendsMove(dt); herdGuest(dt); const k = Math.min(1, dt * 12);
  for (const z of G.zs) { if (z.tx != null) { const mx = z.tx - z.x; z.x += mx * k; z.y += (z.ty - z.y) * k; z.moving = Math.abs(mx) > .05 ? 1 : 0; } z.flash = Math.max(0, z.flash - dt); z.wob += dt; }
  for (const m of G.members) if (m.tx2 != null) { m.x += (m.tx2 - m.x) * k; m.y += (m.ty2 - m.y) * k; m.moving = m.mv2 ? (m.moving || 0) + dt : 0; }
  if (DOG && DOG.mirror && DOG.tx != null) { DOG.x += (DOG.tx - DOG.x) * k; DOG.y += (DOG.ty - DOG.y) * k; DOG.moving = DOG.mv ? DOG.moving + dt : 0; DOG.t += dt; }
}
setInterval(() => { try { coopTick(.1); } catch (e) {} }, 100);
// ---- hooks the rest of the game calls ----
const coopGuest = () => !!(G && G.coop && G.coop.guest);
function coopHit(z, dmg, dx, dy) { z.flash = .12; sfx(150, .08, 'square', .06, -60); burst(z.x, z.y - 6, '#76a160', 4, 25); dmgNum(z.x, z.y - 16, dmg, '#ffffff'); if (z.nid) evPush('h', z.nid, dmg, r1(dx || 0), r1(dy || 0)); }
function coopBite(z) { evPush('bt', z.dmg || 1, z.type); }
function coopNode(n) { if (COOP.role) evPush('n', n.x, n.y, n.hp); }
function coopGone(id) { if (COOP.role) evPush('g', id); }
function coopWall(s) { if (coopGuest()) evPush('wr', s.x, s.y, s.hp); }
function coopCell(c) { if (coopGuest()) evPush('cell', G.cells.indexOf(c), c.st, Object.keys(CROPS).indexOf(c.crop || 'carrot'), c.wet > 0 ? 1 : 0); }
function coopBuilt(kind, r, wall) { if (COOP.role === 'host') evPush(wall ? 'wa' : 'b', kind, r.x, r.y, G.p.layer); }
function coopRemoved(t) { if (COOP.role === 'host') evPush('rm', t.x, t.y); }
const coopHumans = () => REM && COOP.role === 'host' && REM.php > 0 ? [REM] : [];
const zFar = (z, p) => (Math.abs(z.x - p.x) > 500 || Math.abs(z.y - p.y) > 500) && !(REM && COOP.role === 'host' && Math.abs(z.x - REM.x) < 500 && Math.abs(z.y - REM.y) < 500);
function coopDown() { const p = G.p; p.hp = Math.max(1, Math.ceil(p.max / 2)); p.inv = 2; p.x = FIRE.x + 10; p.y = FIRE.y + 16; p.layer = 0; p.boat = 0; G.x.hurtT = 0; toast('You were knocked out and woke by the fire. Nothing was lost'); }
// the other player, drawn like you in a different shirt, with a name tag
let MATE = null;
function mateSprite() { if (MATE) return MATE; const s = S.survivor, c = mk(s.img.width, s.img.height, g => g.drawImage(s.img, 0, 0)), g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2]; if (d[i + 3] && b > r + 30 && b > gg) { d[i] = b; d[i + 1] = Math.round(gg * .75); d[i + 2] = Math.round(r * .7); } }
  g.putImageData(im, 0, 0); MATE = { img: c, flip: flipped(c) }; return MATE; }
function drawMate(L) {
  const R = REM, tag = $('matetag'); if (!R || !COOP.mate || R.layer !== G.p.layer || !vis(R.x, R.y)) { tag.hidden = true; return; }
  L.push([R.y, () => { SHLOOK = R.look; try { const m = mateSprite(), bob = R.mv > 0 ? Math.floor(R.mv * 8) % 2 : 0, d = heading(R), hn = Math.hypot(R.hx, R.hy) || 1;
    if (!S.mate) addSpr('mate', m.img, S.survivor.o.ox, S.survivor.o.oy);
    if (R.boat) drawBoat(R.x, R.y, R.boat === 2 ? 'sail' : 'raft', R.face, yy => { const bx = R.x - (R.boat === 2 ? R.face * 3 : 0); if (!drawHero(R, yy, { mate: true, x: bx, fx: R.hx / hn, fy: R.hy / hn, moving: 0, noShadow: true })) feet8('mate', bx, yy, d); });
    else if (R.ride && V2READY) shRider(R, R.hx / hn, R.hy / hn);
    else { v2shadow(R.x, R.y, 4.5, 1.6);
      const wpn = () => drawWeapon({ ...G.p, x: R.x, y: R.y - bob, face: R.hx < -.2 ? -1 : R.hx > .2 ? 1 : R.face, fx: R.hx / hn, fy: R.hy / hn, atk: R.atk ? .2 : 0, fish: 0 }, 0, WBY[R.w] || WBY.spear);
      if (backDir(d)) wpn(); if (!drawHero(R, R.y, { mate: true, fx: R.hx / hn, fy: R.hy / hn, moving: R.mv > 0 ? 1 : 0, noShadow: true })) feet8('mate', R.x, R.y - bob, d); if (!backDir(d)) wpn(); }
    if (R.pmax) { const w = 12, k = R.php / R.pmax, up = R.ride ? 9 : 0; ctx.fillStyle = '#2b2a33'; ctx.fillRect(Math.round(R.x) - w / 2 - 1, Math.round(R.y) - 23 - up, w + 2, 3); ctx.fillStyle = k > .4 ? '#9cc47f' : '#e5484d'; ctx.fillRect(Math.round(R.x) - w / 2, Math.round(R.y) - 22 - up, Math.max(1, Math.round(w * k)), 1); }
  } finally { SHLOOK = null; } }]);
  const [sx, sy] = camW2S(R.x, R.y - 26 - (R.ride ? 9 : 0));
  tag.hidden = false; const nm = cleanName(COOP.mp?.n); if (tag.textContent !== nm) tag.textContent = nm; tag.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(-50%,-100%)`;
}
function coopMini(g) { if (REM && COOP.mate && REM.layer === 0 && G.p.layer === 0) { g.fillStyle = Math.floor(time * 3) % 2 ? '#ff9a2e' : '#ffffff'; g.fillRect((REM.x / MMS | 0) - 1, (REM.y / MMS | 0) - 1, 3, 3); } }
XT.coop = () => ({ role: COOP.role, code: COOP.code, mate: COOP.mate, loaded: COOP.loaded, rem: REM && { x: Math.round(REM.x), y: Math.round(REM.y), hp: REM.php }, zs: G.zs.length, seq: COOP.seq, seen: COOP.seen, guest: coopGuest() });
XT.coopHost = () => hostStart(); XT.coopJoin = c => joinStart(c); XT.coopEnd = () => coopEnd(true); XT.room = () => !!ROOMNS;
