// ================= aiming: point with the mouse or the right stick, attack any way you face =================
const AIM = { mt: -1e9, pt: -1e9, px: 0, py: 1, hold: 0 };
// mouse aim is on while the mouse is in use (moved in the last few seconds, or a button is held)
function aimMouse() { return SET.aim !== false && INPUT === 'kb' && mouse.on && (AIM.hold || performance.now() - AIM.mt < 6000); }
function aimPad() { return INPUT === 'pad' && performance.now() - AIM.pt < 250; }
function aimOn() { return !!G && !G.build && (aimPad() || aimMouse() || aimTouch()); }
function aimFace(p) {
  if (AS && G.ctx && G.ctx.gather && !G.build) { // holding A on a tree, rock or cave wall keeps chopping/mining
    if (AS.aim) { p.fx = AIM.tx; p.fy = AIM.ty; if (Math.abs(p.fx) > .2) p.face = p.fx > 0 ? 1 : -1; }
    const now = performance.now(); if (AS.aim || now - AS.t0 > 300) { AS.tap = false; if (now - (AS.g || 0) > 320) { AS.g = now; G.ctx.fn(); } }
    return; }
  if (AS && !AS.aim && G.ctx && G.ctx.fn === attack && performance.now() - AS.t0 > 300) { AS.tap = false; attack(); }
  if (aimTouch()) { p.fx = AIM.tx; p.fy = AIM.ty; if (Math.abs(p.fx) > .2) p.face = p.fx > 0 ? 1 : -1; attack(); return; }
  if (aimPad()) { p.fx = AIM.px; p.fy = AIM.py; }
  else if (aimMouse()) {
    const dx = camX + mouse.x - p.x, dy = camY + mouse.y - (p.y - 6), d = Math.hypot(dx, dy);
    if (d > 6) { p.fx = dx / d; p.fy = dy / d; if (Math.abs(p.fx) > .2) p.face = p.fx > 0 ? 1 : -1; }
  }
  // hold a mouse button to keep attacking (right button always attacks, left only when a zombie is in reach)
  if (AIM.hold === 2 || (AIM.hold === 1 && G.ctx && G.ctx.fn === attack)) attack();
}
// with manual aim, ranged shots go where you point, nudged onto a zombie that is almost in line
function aimAssist(W, cone) {
  const p = G.p; let best = null, bd = 1e9;
  for (const z of prey(W.range)) { if (z.layer !== p.layer || z.hp <= 0) continue; const dx = z.x - p.x, dy = z.y - 5 - (p.y - 6), d = Math.hypot(dx, dy); if (d > W.range || d < 1) continue;
    if (p.layer === 1 && cSolidPx((z.x + p.x) / 2, (z.y + p.y) / 2 - 3)) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, (dx * p.fx + dy * p.fy) / d))); if (ang > cone) continue;
    const sc = d * (1 + ang * 3); if (sc < bd) { bd = sc; best = z; } }
  return best;
}
// with keys or touch, a swing turns you toward the closest zombie in reach if none is in front of you
function meleeTurn(W) {
  const p = G.p; let near = null, nd = 1e9;
  for (const z of prey(W.range)) { if (z.layer !== p.layer || z.hp <= 0) continue; const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy); if (d > W.range) continue;
    if (d < 7 || (dx * p.fx + dy * p.fy) / d > W.arc) return; if (d < nd) { nd = d; near = z; } }
  if (near) { const dx = near.x - p.x, dy = near.y - p.y, d = Math.hypot(dx, dy) || 1; p.fx = dx / d; p.fy = dy / d; if (Math.abs(p.fx) > .2) p.face = p.fx > 0 ? 1 : -1; }
}
// a small aim mark ahead of you while aiming by hand
function drawAimMark(p) {
  if (!aimOn() || p.layer !== G.p.layer) return; const W = curWeapon(), r = W.type === 'Melee' ? 14 : 22, x = Math.round(p.x + p.fx * r), y = Math.round(p.y - 6 + p.fy * r);
  const col = W.type === 'Melee' ? 'rgba(255,243,176,.75)' : 'rgba(255,210,74,.9)'; px(x, y - 2, col); px(x, y + 2, col); px(x - 2, y, col); px(x + 2, y, col);
}
setTimeout(() => {
  const f = $('s_flash'); if (!f) return;
  const lab = el('label', { class: 'chk', html: '<input type="checkbox" id="s_aim"> Aim with the mouse (point to face, right-click to attack)' }); f.closest('label').after(lab);
  const box = $('s_aim'); box.checked = SET.aim !== false; box.onchange = e => { SET.aim = e.target.checked; saveSet(); };
}, 0);
// ---- the touch A button is a second stick: tap for the action, drag to attack that way ----
let AS = null;
const aimTouch = () => !!(AS && AS.aim);
const zInReach = r => { const p = G.p; return G.zs.some(z => z.layer === p.layer && z.hp > 0 && Math.hypot(z.x - p.x, z.y - p.y) < r); };
const ABTN = $('abtn'), AKNOB = el('i', { class: 'aknob', 'aria-hidden': 'true' }, ABTN);
function aKnob(dx, dy) { AKNOB.style.transform = dx || dy ? `translate(${dx}px,${dy}px)` : ''; ABTN.classList.toggle('aiming', !!(dx || dy)); }
function aDown(e) {
  if (AS) return; AS = { id: e.pointerId, x0: e.clientX, y0: e.clientY, aim: false, tap: true, t0: performance.now() };
  try { ABTN.setPointerCapture(e.pointerId); } catch (er) {}
  // in a fight a tap swings at once (turning to the closest zombie); other actions wait for the release, so a drag can still become aiming
  if (!G.build && G.ctx && G.ctx.fn === attack && curWeapon().type === 'Melee' && zInReach(18)) { attack(); AS.tap = false; }
}
ABTN.addEventListener('pointermove', e => {
  if (!AS || e.pointerId !== AS.id || !G || G.build) return;
  let dx = e.clientX - AS.x0, dy = e.clientY - AS.y0; const m = Math.hypot(dx, dy), lim = Math.max(26, ABTN.offsetWidth * .45);
  if (!AS.aim && m < 12) return;
  if (!AS.aim) { AS.aim = true; AS.tap = false; if (!G.x.tipAim) { G.x.tipAim = 1; toast('Aiming: you face and attack the way you drag'); } }
  AIM.tx = dx / m; AIM.ty = dy / m; if (m > lim) { dx *= lim / m; dy *= lim / m; } aKnob(dx, dy);
});
const aUp = e => { if (!AS || e.pointerId !== AS.id) return; if (AS.tap && running && !paused) actPressed = true; AS = null; aKnob(0, 0); };
ABTN.addEventListener('pointerup', aUp); ABTN.addEventListener('pointercancel', aUp); ABTN.addEventListener('lostpointercapture', aUp);
// first fight on a touch screen: say the A button can aim
let aTold = false;
setInterval(() => { if (aTold || !G || !running || paused || !document.body.classList.contains('touch') || G.x.tipAim || !G.ctx || G.ctx.fn !== attack) return; aTold = true; toast('Tip: drag the A button to aim your attacks'); }, 1000);
XT.aim = { as: () => AS && { ...AS, now: performance.now() }, touch: () => AS && { ...AS },  scr: (x, y) => { const r = cv.getBoundingClientRect(), s = camW2S(x, y); return [r.left + s[0], r.top + s[1]]; }, AIM, aimOn, aimAssist, meleeTurn, face: () => G && [G.p.fx, G.p.fy, pdir(G.p)] };
