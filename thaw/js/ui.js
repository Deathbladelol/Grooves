// HUD, menus, overlay drawing, and input wiring.
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const UI = { modal: null, paused: false, busy: false };
UI.blocking = () => !!UI.modal || UI.paused || UI.busy;
const show = (s, v) => { $(s).hidden = !v; };
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

UI.title = function () {
  G.mode = 'title'; UI.modal = null; UI.paused = false; loadLevel(4242, 0); show('#title', true); show('#hud', false); show('#modal', false); show('#pause', false); show('#touch', false); UI.stove(); document.body.classList.remove('playing');
  const r = store.get('run', null); show('#resume', !!r); if (r) $('#resume').textContent = `Continue, area ${r.stage + 1}`; $('#record').textContent = meta.runs ? `Best: area ${Math.min(meta.best + (meta.best >= STAGES ? 0 : 1), STAGES)} of ${STAGES}${meta.wins ? `, ${meta.wins} full clear${meta.wins > 1 ? 's' : ''}` : ''}` : 'Nine areas, three bosses, one life.';
};
UI.stove = function () {
  $('#embers').textContent = meta.embers; $('#stove').innerHTML = Object.entries(STOVE).map(([k, u]) => { const l = meta.stove[k] || 0, full = l >= u.max, c = 15 * (l + 1) * (k === 'spare' ? 3 : 1); return `<li><button data-k="${k}" ${full || meta.embers < c ? 'disabled' : ''}>${Art.icon(u.icon)}<span><b>${u.name}</b><small>${u.desc}</small><i>${'●'.repeat(l)}${'○'.repeat(u.max - l)}</i></span><em>${full ? 'Full' : c}</em></button></li>`; }).join('');
  for (const b of document.querySelectorAll('#stove button')) b.onclick = () => { const k = b.dataset.k, l = meta.stove[k] || 0; meta.embers -= 15 * (l + 1) * (k === 'spare' ? 3 : 1); meta.stove[k] = l + 1; saveMeta(); Sound.start(); Sound.play('perk'); UI.stove(); };
};
UI.play = function () { show('#title', false); show('#hud', true); show('#touch', Input.touch); document.body.classList.toggle('playing', true); };
UI.banner = (a, b) => { const e = $('#banner'); e.innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span>`; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); };
UI.toast = t => { const e = $('#toast'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); };
UI.wave = (a, b) => UI.toast(a === b ? 'Last wave' : `Wave ${a} of ${b}`);
UI.fade = f => { const e = $('#fade'); UI.busy = true; e.classList.add('on'); setTimeout(() => { UI.busy = false; f(); e.classList.remove('on'); }, 420); };

// One dialog serves perks, weapons and the vending machine. pick() returning true keeps it open.
UI.choose = (title, sub, make, pick, skip) => new Promise(done => {
  const M = $('#modal'); Input.down = false; Input.aim = Input.move = Input.L = Input.R = null; Input.keys = {}; $('#banner').classList.remove('go'); const opened = performance.now();
  const close = () => { UI.modal = null; show('#modal', false); done(); };
  const draw = () => {
    const opts = make(); $('#modal h2').textContent = title; $('#modal .sub').textContent = typeof sub === 'function' ? sub() : sub;
    $('#cards').innerHTML = opts.map((o, i) => `<button class="card ${o.rare ? 'rare' : ''}" data-i="${i}" ${o.off ? 'disabled' : ''}>${Art.icon(o.icon)}<b>${esc(o.name)}</b><span>${esc(o.desc)}</span><em>${esc(o.tag || (o.rare ? 'Rare' : ''))}</em></button>`).join('');
    for (const b of document.querySelectorAll('#cards button')) b.onclick = () => choose(+b.dataset.i); const s = $('#skip'); s.hidden = !skip; s.textContent = skip || ''; s.onclick = close; UI.modal.n = opts;
  };
  const choose = i => { const o = UI.modal && UI.modal.n[i]; if (!o || o.off || performance.now() - opened < 280) return; pick(o) ? draw() : close(); };
  UI.modal = { key: choose, esc: () => skip && close(), n: [] }; draw(); show('#modal', true);
});
function rollPerks(n, rare) {
  const own = G.run.perks, bag = Object.keys(PERKS).filter(k => (own[k] || 0) < PERKS[k].max), out = [], luck = .2 + .07 * (meta.stove.luck || 0) + (rare ? .45 : 0);
  while (out.length < n && bag.some(k => !out.includes(k))) { const want = Math.random() < luck; let pool = bag.filter(k => !out.includes(k) && !!PERKS[k].rare === want); if (!pool.length) pool = bag.filter(k => !out.includes(k)); out.push(pool[Math.random() * pool.length | 0]); } return out;
}
function takePerk(k) { const S0 = G.stats.maxhp; G.run.perks[k] = (G.run.perks[k] || 0) + 1; computeStats(); if (k === 'coat') G.run.hp = Math.min(G.stats.maxhp, G.run.hp + G.stats.maxhp - S0); G.P.charges = G.stats.charges; Sound.play('perk'); }
UI.perk = rare => { const ks = rollPerks(3, rare); return UI.choose(rare ? 'Something better' : 'Choose a perk', 'It lasts until the end of this run.', () => ks.map(k => ({ ...PERKS[k], k, tag: [PERKS[k].rare && 'Rare', G.run.perks[k] && `Owned ×${G.run.perks[k]}`].filter(Boolean).join(', ') })), o => { takePerk(o.k); }); };
function randomWeapons(n) { const own = G.run ? G.run.weapons.map(w => w.id) : [], bag = Object.keys(WEAPONS).filter(k => k !== 'pistol' && !own.includes(k)), out = []; while (out.length < n && bag.length) out.push(bag.splice(Math.random() * bag.length | 0, 1)[0]); return out; }
UI.weapon = () => {
  const ks = randomWeapons(3), R = G.run, held = R.weapons.length < 2 ? null : WEAPONS[R.weapons[R.slot].id].name, lvl = Math.min(3, Math.floor(R.stage / 3));
  return UI.choose('Choose a weapon', held ? `Replaces the ${held.toLowerCase()} in your hands.` : 'You can carry two.', () => ks.map(k => ({ name: WEAPONS[k].name, desc: WEAPONS[k].desc, icon: k === 'flamer' ? 'flame' : k === 'firework' ? 'star' : 'gun', k, tag: lvl ? `Level ${lvl + 1}` : '' })), o => { const w = { id: o.k, lvl, mag: 0 }; w.mag = magSize(w); if (R.weapons.length < 2) { R.weapons.push(w); R.slot = 1; } else R.weapons[R.slot] = w; G.P.reload = 0; Sound.play('reload'); }, 'Keep what you have');
};
UI.vend = () => {
  const R = G.run; return UI.choose('Vending machine', () => `You have ${R.scrap} scrap.`, () => { const w = R.weapons[R.slot], up = 40 + 35 * w.lvl, pc = 60 + 30 * R.perkBuys, it = [{ k: 'soup', name: 'Corn soup', desc: 'Restore 35 health', icon: 'heart', cost: 20 }, { k: 'up', name: 'Gun oil', desc: w.lvl >= 5 ? `${WEAPONS[w.id].name} is at its best` : `+25% damage for the ${WEAPONS[w.id].name.toLowerCase()}`, icon: 'gun', cost: up }, { k: 'perk', name: 'Mystery can', desc: 'Choose one more perk', icon: 'star', cost: pc }]; for (const o of it) { o.tag = `${o.cost} scrap`; o.off = R.scrap < o.cost || (o.k === 'soup' && R.hp >= G.stats.maxhp) || (o.k === 'up' && w.lvl >= 5); } return it; },
    o => { R.scrap -= o.cost; if (o.k === 'soup') heal(35); if (o.k === 'up') { R.weapons[R.slot].lvl++; Sound.play('reload'); } if (o.k === 'perk') { R.perkBuys++; setTimeout(() => UI.perk(false), 0); return false; } return true; }, 'Leave');
};
UI.over = function (win, gain) {
  const R = G.run; show('#touch', false); UI.choose(win ? 'The thaw is over' : 'Buried again', win ? 'You walked out of the village.' : `You fell in ${G.level.name.toLowerCase()}, area ${R.stage + 1} of ${STAGES}.`, () => [{ name: 'New run', desc: `${R.kills} put down in ${fmtTime(R.time)}`, icon: 'skull', tag: 'Start again', k: 1 }, { name: 'To the stove', desc: `+${gain} embers for upgrades that last`, icon: 'flame', tag: `${meta.embers} embers`, k: 0 }], o => { setTimeout(() => o.k ? newRun() : UI.title(), 0); });
};
UI.pause = v => {
  if (v === UI.paused || (v && (G.mode !== 'play' || UI.modal))) return; UI.paused = v; show('#pause', v); Input.down = false; Input.keys = {}; if (!v) return;
  const p = Object.entries(G.run.perks); $('#owned').innerHTML = p.length ? p.map(([k, n]) => `<li>${Art.icon(PERKS[k].icon)}<span><b>${PERKS[k].name}${n > 1 ? ` ×${n}` : ''}</b> ${esc(PERKS[k].desc)}</span></li>`).join('') : '<li>No perks yet. You pick one after each area.</li>';
};

// ---------- overlay canvas ----------
const over = { c: null };
const paths = {};
function glyph(c, n, x, y, s, col) { c.save(); c.translate(x - s / 2, y - s / 2); c.scale(s / 24, s / 24); c.fillStyle = col; c.fill(paths[n] || (paths[n] = new Path2D(Art.icons[n])), 'evenodd'); c.restore(); }
UI.draw = function (dt) {
  const cv = $('#over'), d = Math.min(devicePixelRatio || 1, 2), w = Gfx.w, h = Gfx.h; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const c = over.c || (over.c = cv.getContext('2d')); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); if (G.mode === 'title' || !G.run) return; const R = G.run, P = G.P, L = G.level, S = G.stats, fam = '"Yusei Magic", "Trebuchet MS", sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  G.texts = G.texts.filter(t => { t.t += dt; if (t.t > .75) return false; const p = Gfx.project(t.x, t.y + t.t * 1.5, t.z); c.globalAlpha = Math.min(1, (.75 - t.t) * 4); c.font = `${t.size * (t.t < .08 ? 1.35 : 1)}px ${fam}`; c.strokeStyle = '#2a1a24'; c.lineWidth = 4; c.strokeText(t.text, p.x, p.y); c.fillStyle = t.col; c.fillText(t.text, p.x, p.y); return true; }); c.globalAlpha = 1;
  for (const q of G.zombies) if ((q.T.heavy || q.elite) && !q.T.boss && q.hp < q.max && q.state !== 'rise') { const p = Gfx.project(q.x, 3.2 * q.scale, q.z); c.fillStyle = '#2a1a24'; c.fillRect(p.x - 25, p.y - 3, 50, 7); c.fillStyle = q.elite ? '#c79bff' : '#e23a4e'; c.fillRect(p.x - 23, p.y - 1, 46 * q.hp / q.max, 3); }
  const edge = (x, z, icon, col, label) => { const p = Gfx.project(x, 1.6, z), m = 58, cx = w / 2, cy = h / 2; let X = p.x, Y = p.y; const out = X < m || X > w - m || Y < m + 30 || Y > h - m; if (out) { const k = Math.min((w / 2 - m) / Math.max(1, Math.abs(X - cx)), (h / 2 - m - 34) / Math.max(1, Math.abs(Y - cy))); X = cx + (X - cx) * k; Y = cy + (Y - cy) * k; const a = Math.atan2(p.y - cy, p.x - cx); c.fillStyle = '#2a1a24'; c.beginPath(); c.moveTo(X + Math.cos(a) * 38, Y + Math.sin(a) * 38); c.lineTo(X + Math.cos(a + .5) * 25, Y + Math.sin(a + .5) * 25); c.lineTo(X + Math.cos(a - .5) * 25, Y + Math.sin(a - .5) * 25); c.fill(); } c.fillStyle = '#2a1a24'; c.beginPath(); c.arc(X, Y, 26, 0, TAU); c.fill(); c.strokeStyle = col; c.lineWidth = 2.5; c.stroke(); glyph(c, icon, X, Y, 25, col); if (!out && label) { c.font = `17px ${fam}`; c.strokeStyle = '#2a1a24'; c.lineWidth = 5; c.strokeText(label, X, Y + 42); c.fillStyle = '#fff'; c.fillText(label, X, Y + 42); } };
  if (L.state === 'exit') for (const g of L.gates) edge(g.x, g.z, REWARDS[g.reward].icon, REWARDS[g.reward].col, REWARDS[g.reward].name);
  if (L.state === 'fight' && !L.queue.length && G.zombies.length < 4 && L.wave === L.waves && !G.boss) for (const q of G.zombies) { const p = Gfx.project(q.x, 1, q.z); if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) edge(q.x, q.z, 'skull', '#ff8a96'); }
  if (L.near) { const p = Gfx.project(L.vend.bx, 3, L.vend.bz), t = Input.touch ? 'Tap Buy' : 'E to buy'; c.font = `18px ${fam}`; c.strokeStyle = '#2a1a24'; c.lineWidth = 6; c.strokeText(t, p.x, p.y); c.fillStyle = '#fff'; c.fillText(t, p.x, p.y); }
  const W = R.weapons[R.slot], full = magSize(W);
  if (P.reload > 0) { const p = Gfx.project(P.x, 3.1, P.z), k = 1 - P.reload / P.reloadMax; c.fillStyle = '#2a1a24'; c.fillRect(p.x - 26, p.y - 4, 52, 8); c.fillStyle = '#ffe3a0'; c.fillRect(p.x - 24, p.y - 2, 48 * k, 4); }
  if (!Input.touch && !UI.blocking()) { const x = Input.mx, y = Input.my, r = 11 + P.cd * 12; for (const [col, lw] of [['#2a1a24', 5], ['#fff', 2]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(x, y, Math.max(8, r), 0, TAU); c.moveTo(x - 2, y); c.lineTo(x + 2, y); c.stroke(); } }
  if (Input.touch) for (const s of [Input.L, Input.R]) if (s) { c.globalAlpha = .55; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(s.ox, s.oy, 52, 0, TAU); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s.ox + s.x * 46, s.oy + s.y * 46, 22, 0, TAU); c.fill(); c.globalAlpha = 1; }
  // HUD text, only touched when it changes
  const put = (s, v) => { const e = $(s); if (e._v !== v) e.textContent = e._v = v; }, wid = (s, v) => { const e = $(s), q = (v * 100).toFixed(1) + '%'; if (e._v !== q) e.style.width = e._v = q; };
  put('#hpt', `${Math.max(0, Math.ceil(R.hp))} / ${S.maxhp}`); wid('#hpb', clamp(R.hp / S.maxhp, 0, 1)); put('#scrap', R.scrap); put('#gun', WEAPONS[W.id].name + (W.lvl ? ` +${W.lvl}` : '')); put('#mag', P.reload > 0 ? 'Reloading' : `${W.mag} / ${full}`);
  const o = R.weapons.length > 1 ? R.weapons[1 - R.slot] : null; put('#other', o ? WEAPONS[o.id].name : ''); put('#area', `${L.name}, area ${R.stage + 1} of ${STAGES}`); put('#left', L.state === 'fight' ? (L.boss ? '' : `Wave ${Math.max(1, L.wave)} of ${L.waves}, ${G.zombies.length + L.queue.length} left`) : L.state === 'exit' ? 'Pick a gate' : '');
  put('#dash', '●'.repeat(P.charges) + '○'.repeat(Math.max(0, S.charges - P.charges))); show('#boss', !!G.boss); if (G.boss) { put('#bossn', G.boss.T.boss); wid('#bossb', clamp(G.boss.hp / G.boss.max, 0, 1)); } if (Input.touch) show('#tuse', !!L.near);
};

// ---------- input ----------
UI.bind = function () {
  const cv = $('#over'), touchOn = () => { if (!Input.touch) { Input.touch = true; document.body.classList.add('touch'); if (G.mode === 'play') show('#touch', true); } };
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey) return; if (UI.modal) { const n = +e.key; if (n) UI.modal.key(n - 1); if (e.code === 'Escape' || (e.code === 'KeyE' && !e.repeat)) UI.modal.esc(); return; } if (e.code === 'KeyM' && !e.repeat) return mute(); if (G.mode !== 'play') return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) return UI.pause(!UI.paused); if (UI.paused || e.repeat) return; Input.keys[e.code] = true;
    if (e.code === 'Space' || e.code.startsWith('Shift')) Input.dash = true; if (e.code === 'KeyR') startReload(); if (e.code === 'KeyQ') swap(); if (e.code === 'Digit1') swap(0); if (e.code === 'Digit2') swap(1); if (e.code === 'KeyE') Input.use = true;
  });
  addEventListener('keyup', e => { Input.keys[e.code] = false; }); addEventListener('blur', () => { Input.keys = {}; Input.down = false; UI.pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && UI.pause(true)); addEventListener('contextmenu', e => e.target === cv && e.preventDefault());
  cv.addEventListener('pointerdown', e => { Sound.start(); if (e.pointerType === 'mouse') { if (e.button === 0) Input.down = true; if (e.button === 2) Input.dash = true; return; } touchOn(); e.preventDefault(); const s = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }; if (e.clientX < innerWidth / 2) { Input.L = s; Input.move = s; } else { Input.R = s; Input.aim = null; } });
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { if (Input.touch) { Input.touch = false; show('#touch', false); document.body.classList.remove('touch'); } Input.mx = e.clientX; Input.my = e.clientY; return; } for (const k of ['L', 'R']) { const s = Input[k]; if (!s || s.id !== e.pointerId) continue; const x = (e.clientX - s.ox) / 46, y = (e.clientY - s.oy) / 46, l = Math.max(1, Math.hypot(x, y)); s.x = x / l; s.y = y / l; if (k === 'R') Input.aim = Math.hypot(x, y) > .2 ? s : null; } });
  const up = e => { if (e.pointerType === 'mouse') { if (e.button === 0) Input.down = false; return; } if (Input.L && Input.L.id === e.pointerId) Input.L = Input.move = null; if (Input.R && Input.R.id === e.pointerId) Input.R = Input.aim = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); if (G.mode === 'play' && !UI.blocking() && performance.now() - (UI.wt || 0) > 180) { UI.wt = performance.now(); swap(); } }, { passive: false });
  const tap = (s, f) => $(s).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!UI.blocking()) f(); }); tap('#tdash', () => Input.dash = true); tap('#tswap', () => swap()); tap('#trel', () => startReload()); tap('#tuse', () => Input.use = true);
  const mute = () => { Sound.start(); Sound.mute(!Sound.muted); store.set('mute', Sound.muted); for (const b of document.querySelectorAll('.mute')) b.textContent = Sound.muted ? 'Sound off' : 'Sound on'; }; Sound.muted = store.get('mute', false);
  for (const b of document.querySelectorAll('.mute')) { b.onclick = mute; b.textContent = Sound.muted ? 'Sound off' : 'Sound on'; }
  $('#start').onclick = e => { Sound.start(); if (e.pointerType === 'touch') touchOn(); newRun(); }; $('#resume').onclick = e => { Sound.start(); if (e.pointerType === 'touch') touchOn(); const r = store.get('run', null); r ? resumeRun(r) : newRun(); };
  $('#pbtn').onclick = () => UI.pause(true); $('#cont').onclick = () => { Sound.start(); UI.pause(false); }; $('#quit').onclick = () => { UI.pause(false); UI.title(); };
};
UI.boot = function () {
  try { Gfx.init($('#view')); } catch (e) { $('#title').innerHTML = '<div class="col"><h1>Thaw</h1><p class="lead">This game needs WebGL, and this browser has it turned off.</p></div>'; console.error(e); return; }
  World.init(Gfx.scene); Gfx.final.uniforms.n.value = World.uniforms.uNoise.value; Input.mx = innerWidth / 2; Input.my = innerHeight * .7; UI.bind(); UI.title(); requestAnimationFrame(frame);
};
UI.boot();
