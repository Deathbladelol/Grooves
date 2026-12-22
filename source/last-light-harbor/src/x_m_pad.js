// ================= game controllers (standard gamepad layout) =================
// In the world: left stick moves, right stick aims, Ⓐ act, Ⓑ back, Ⓧ use item, Ⓨ ability, LB/RB hotbar,
// LT dig, RT attack, D-pad: ↑ bag, ↓ craft, ← build, → eat, Start pause, View map, R3 bandage.
// Menus: D-pad or left stick moves between buttons, Ⓐ picks, Ⓑ goes back, LB/RB switch tabs, LT/RT flip pages.
let INPUT = matchMedia('(hover:none) and (pointer:coarse)').matches ? 'touch' : 'kb';
const PAD = { dx: 0, dy: 0, prev: [], rep: 0, dir: null, held: {}, on: false };
const PADMAP = { on: false, x: 0, y: 0 };
function setInput(m) {
  if (INPUT === m) return; INPUT = m; document.body.classList.toggle('pad', m === 'pad');
  const a = $('act'); if (a) a.dataset.k = ''; if (G && G.x) coachHud(true);
}
addEventListener('keydown', e => { if (!e.isTrusted) return; setInput('kb'); }, true);
addEventListener('pointerdown', e => setInput(e.pointerType === 'mouse' ? 'kb' : 'touch'), true);
addEventListener('gamepadconnected', () => { PAD.on = true; setInput('pad'); if (G && running) { toast('Controller connected'); tip('pad'); } });
addEventListener('gamepaddisconnected', () => { PAD.on = false; PAD.dx = PAD.dy = 0; });
const actKey = () => INPUT === 'pad' ? 'Ⓐ' : INPUT === 'touch' || document.body.classList.contains('touch') && INPUT !== 'kb' ? 'A' : keyName(bindOf('act'));
const dz = (x, y, d = .22) => { const m = Math.hypot(x, y); if (m < d) return [0, 0]; const k = Math.min(1, (m - d) / (1 - d)) / m; return [x * k, y * k]; };
function key(k, down) { const o = { key: k, bubbles: true, cancelable: true }; (document.activeElement || document.body).dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', o)); }
function holdKey(k, on) { if (!!PAD.held[k] === !!on) return; PAD.held[k] = on; key(k, on); }
const visibleEl = e => e && !e.hidden && e.offsetParent !== null;
// which piece of UI is in front right now
function padLayer() {
  if (window.Rally && Rally.isOpen) return visibleEl($('rmenu')) ? $('rmenu') : 'race';
  if (window.Casino && Casino.isOpen) return $('casino');
  for (const id of ['lvlup', 'intro', 'tour', 'arcpick', 'saves', 'coopov', 'settings', 'board', 'win', 'dead', 'talk', 'menu', 'paused', 'title', 'login']) { const e = $(id); if (e && !e.hidden) return e; }
  return null;
}
function focusables(root) { return [...root.querySelectorAll('button:not([disabled]),input:not([disabled]),select,[tabindex="0"]')].filter(e => e.offsetParent !== null && !e.closest('[hidden]')); }
function navMove(root, dx, dy) {
  const list = focusables(root); if (!list.length) return;
  const cur = document.activeElement; if (!list.includes(cur)) { list[0].focus(); return; }
  if (cur.type === 'range' && dx) { cur.value = +cur.value + dx * (+cur.step || .05); cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); return; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bs = 1e9;
  for (const e of list) { if (e === cur) continue; const q = e.getBoundingClientRect(), ex = q.left + q.width / 2 - cx, ey = q.top + q.height / 2 - cy;
    const along = ex * dx + ey * dy, side = Math.abs(ex * dy - ey * dx); if (along <= 4) continue; const s = along + side * 2.2; if (s < bs) { bs = s; best = e; } }
  if (best) { best.focus(); best.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
}
function tabStep(d) { const tabs = [...document.querySelectorAll('#tabs [role="tab"]')]; if (!tabs.length || $('menu').hidden) return; const i = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'); const n = tabs[(i + d + tabs.length) % tabs.length]; n.click(); setTimeout(() => n.focus?.(), 0); }
function padLoop() {
  requestAnimationFrame(padLoop);
  const gps = navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected) : [];
  const gp = gps[0]; if (!gp) { PAD.dx = PAD.dy = 0; return; }
  const B = gp.buttons.map(b => b.pressed || b.value > .5), prev = PAD.prev; PAD.prev = B;
  const hit = i => B[i] && !prev[i];
  let [lx, ly] = dz(gp.axes[0] || 0, gp.axes[1] || 0); const [rx, ry] = dz(gp.axes[2] || 0, gp.axes[3] || 0, .35);
  if (B.some(Boolean) || lx || ly || rx || ry) setInput('pad');
  if (INPUT !== 'pad') { PAD.dx = PAD.dy = 0; return; }
  // a direction from the D-pad or the stick, with key repeat for menus
  let dx = (B[15] ? 1 : 0) - (B[14] ? 1 : 0), dy = (B[13] ? 1 : 0) - (B[12] ? 1 : 0);
  if (!dx && !dy && Math.hypot(lx, ly) > .55) { if (Math.abs(lx) > Math.abs(ly)) dx = Math.sign(lx); else dy = Math.sign(ly); }
  const dk = dx || dy ? dx + ',' + dy : null, now = performance.now(); let step = false;
  if (dk !== PAD.dir) { PAD.dir = dk; PAD.rep = now + 380; step = !!dk; } else if (dk && now > PAD.rep) { PAD.rep = now + 130; step = true; }
  const layer = window.Dustline && Dustline.isOpen ? (Dustline.menu || 'race') : padLayer();
  if (layer === 'race') {
    PAD.dx = PAD.dy = 0;
    holdKey('ArrowLeft', lx < -.3 || B[14]); holdKey('ArrowRight', lx > .3 || B[15]); holdKey('ArrowUp', B[0] || B[7]); holdKey('ArrowDown', B[1] || B[6]); holdKey(' ', B[2] || B[5]);
    if (hit(3)) { key('v', true); key('v', false); } if (hit(9)) key('Escape', true);
    return;
  }
  for (const k in PAD.held) if (PAD.held[k]) holdKey(k, false);
  if (layer) {
    PAD.dx = PAD.dy = 0;
    if (step) navMove(layer, dx, dy);
    if (hit(0)) { const a = document.activeElement; if (a && layer.contains(a) && a !== document.body) a.click(); else focusables(layer)[0]?.focus(); }
    if (hit(1)) { const bx = layer.querySelector('#menuclose,#s_done,#bclose,#wincont,#resume'); if (layer.id === 'talk') { const c = [...layer.querySelectorAll('#topts button')].pop(); c?.click(); } else if (layer.id === 'title' || layer.id === 'login') {} else key('Escape', true); if (layer.id === 'menu' && !$('menu').hidden) bx?.click(); }
    if (hit(4) || hit(5)) { const d = hit(5) ? 1 : -1; if (layer.id !== 'menu' || layer.classList.contains('panel1')) kitPage(d); else tabStep(d); } if (hit(6)) kitPage(-1); if (hit(7)) kitPage(1);
    if (hit(9) && layer.id === 'paused') $('resume').click();
    return;
  }
  if (!running || !G) return;
  const big = $('mapbox').classList.contains('big');
  if (big) {
    PAD.dx = PAD.dy = 0; if (!PADMAP.on) { PADMAP.on = true; PADMAP.x = G.p.x; PADMAP.y = G.p.y; }
    PADMAP.x = Math.max(0, Math.min(WW, PADMAP.x + lx * 1100 / 60)); PADMAP.y = Math.max(0, Math.min(WH, PADMAP.y + ly * 1100 / 60));
    if (hit(0)) pinAt(PADMAP.x, PADMAP.y); if (hit(1) || hit(8)) toggleMap(); return;
  }
  PADMAP.on = false;
  if (paused) return;
  PAD.dx = lx; PAD.dy = ly;
  const p = G.p; if ((rx || ry) && !G.build) { const m = Math.hypot(rx, ry); p.fx = rx / m; p.fy = ry / m; if (Math.abs(rx) > .2) p.face = rx > 0 ? 1 : -1; AIM.pt = performance.now(); AIM.px = p.fx; AIM.py = p.fy; }
  keys[' '] = !!(G.build && B[0]);
  if (hit(0)) actPressed = true;
  if (hit(1) && G.build) stopBuild();
  if (hit(2)) useItem(G.sel);
  if (hit(3)) useAbility();
  if (hit(4) || hit(5)) { const d = hit(5) ? 1 : -1; if (G.build) { const list = availBuilds().concat([DEMOLISH]), i = list.findIndex(b => b.id === G.build.id); enterBuild(list[(i + d + list.length) % list.length].id); } else selSlot((G.sel + d + HOT) % HOT); hudUpdate(); }
  if (hit(6)) dig();
  if (B[7] && !G.build) attack();
  if (hit(9)) togglePause();
  if (hit(8)) toggleMap();
  if (hit(12)) openMenu('bag'); if (hit(13)) openMenu('tools'); if (hit(15)) eat(); if (hit(11)) useBandage();
  if (hit(14)) { if (G.build) stopBuild(); else enterBuild(buildSel); hudUpdate(); }
}
requestAnimationFrame(padLoop);
XT.input = m => setInput(m); XT.pad = () => ({ ...PAD, input: INPUT });
