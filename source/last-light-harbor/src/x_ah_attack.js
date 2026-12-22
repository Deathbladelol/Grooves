// ================= the hero's attack animations (sprite handoff v9) and the spear combo (v2) =================
var ATKS = { machete: ['hero_machete-slash', 'hero_machete-backslash'], baxe: ['hero_baxe-chop'], club: ['hero_club-smash'], katana: ['hero_katana-slash', 'hero_katana-upslash'], trident: ['hero_trident-lunge'],
  staff: ['hero_staff-cast'], sling: ['hero_sling-shoot'], bow: ['hero_bow-shoot'], xbow: ['hero_xbow-shoot'], pistol: ['hero_pistol-fire'], knife: ['hero_knife-throw'], bomb: ['hero_bomb-lob'] };
var AREL = { sling: 4, bow: 4, xbow: 3, pistol: 3, knife: 2, bomb: 4 }, AIMP = { baxe: 5, club: 5 };
var PEND = []; // shots and hits waiting for their animation frame
const isSpear = W => W && W.id && W.id.startsWith('spear');
function later(t, fn) { PEND.push({ t: time + t, fn, g: G }); }
function pendTick() { if (!PEND.length) return; const now = PEND.filter(q => q.g === G && q.t <= time); PEND = PEND.filter(q => q.g === G && q.t > time); for (const q of now) q.fn(); }
// start the weapon's own sheet; returns how long until a shot should leave the hand
function heroAtkStart(p, W) {
  const L = ATKS[W.id]; if (!L || !V2READY || p !== G.p) return 0;
  const prev = p._wa; let k = L[0]; if (L.length > 1 && prev && prev.id === W.id && time - prev.end < .6 && prev.k === L[0]) k = L[1];
  const s = V2[k]; p._wa = { k, id: W.id, t0: time, end: time + s.n / s.fps };
  if (AIMP[W.id]) later((AIMP[W.id] - 1) / s.fps, () => { G.shake = Math.max(G.shake, .1); });
  return AREL[W.id] ? (AREL[W.id] - 1) / s.fps : 0;
}
// a shot that leaves on the release frame (same values as the instant one)
function shotOut(s, delay) { if (delay > 0) later(delay, () => G.shots.push(s)); else G.shots.push(s); }
const heroAnimOn = p => !!(p._wa && time < p._wa.end && V2[p._wa.k]);
// the sheet already has the weapon in it: no hand sprite while it plays, or while the spear is held (armed sheets)
function heroHasWeapon(p) { if (p !== G.p || !V2READY) return false; if (heroAnimOn(p)) return true; return isSpear(curWeapon()) && !SPEAR.fly && !SPEAR.out && !p.fish && !p.boat; }
// ---- the spear: thrust -> sweep -> spin, and a throw on its own button ----
var SPEAR = { fly: null, out: null, tip: 0 };
const SPM = ['hero_thrust', 'hero_sweep', 'hero_spin'];
function spearAttack(p, W, bonus) {
  if (SPEAR.fly || SPEAR.out) { // empty-handed: a shove
    p.atk = .22; p.cd = .45; for (const z of foes()) { if (z.layer !== p.layer) continue; const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy); if (d < 10) hurtZombie(z, 1, dx, dy, d, 6); }
    G.zs = G.zs.filter(z => z.hp > 0); if (!SPEAR.tip) { SPEAR.tip = 1; toast('Your spear is on the ground. Walk over it to pick it up'); } return; }
  const prev = p._wa; let m = 0;
  if (prev && prev.id === 'spear') { const i = SPM.indexOf(prev.k), s = V2[prev.k], f = Math.floor((time - prev.t0) * s.fps); if (i >= 0 && i < 2 && (f >= s.n - 2 || time - prev.end < .25)) m = i + 1; }
  const k = SPM[m], s = V2[k]; p._wa = { k, id: 'spear', t0: time, end: time + s.n / s.fps, lock: 1 };
  p.atk = .22; p.cd = Math.max(.12, (s.n - 2) / s.fps); sfx(m === 2 ? 180 : 230, .06, 'square', .03, -100); if (!aimOn()) meleeTurn(W);
  const af = s.combat.active_frames, fx = p.fx, fy = p.fy, dmg = W.dmg + bonus + (m === 2 ? 1 : 0);
  later((af[0] - 1) / s.fps, () => {
    if (G.p !== p) return; HITW = 'spear'; const R = (s.combat.reach_px || s.combat.radius_px) * V2PX;
    for (const z of foes()) { if (z.layer !== p.layer || z.hp <= 0) continue;
      const dx = z.x - p.x, dy = (z.y - p.y) / .6, d = Math.hypot(dx, dy); let hit = false; // N/S reach is 0.6x (the camera tilt)
      if (m === 0) { const along = dx * fx + dy * fy, side = Math.abs(dx * fy - dy * fx); hit = (along > -2 && along < R && side < s.combat.width_px * V2PX * .5 + 3) || d < 6; }
      else if (m === 1) hit = d < R && (dx * fx + dy * fy) > -3;
      else hit = d < R;
      if (hit) { FXSRC = m ? 'machete' : ''; hurtZombie(z, dmg, z.x - p.x, z.y - p.y, Math.max(1, Math.hypot(z.x - p.x, z.y - p.y)), W.kb + (m === 2 ? 4 : 0)); FXSRC = ''; if (W.stun) z.stun = W.stun; } }
    HITW = null; G.zs = G.zs.filter(z => z.hp > 0); if (m === 2) G.shake = Math.max(G.shake, .08); });
}
function spearThrow() {
  const p = G.p, W = curWeapon(); if (!running || paused || !isSpear(W) || SPEAR.fly || SPEAR.out || p.cd > 0 || p.boat || G.build || (heroLocked(p) && !p._wa.tool) || !V2READY) return;
  const s = V2.hero_throw, sp = s.combat; if (!aimOn()) { const z = aimTarget({ ...W, range: 90 }); if (z) { const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy) || 1; p.fx = dx / d; p.fy = dy / d; } }
  p._wa = { k: 'hero_throw', id: 'spear', t0: time, end: time + s.n / s.fps, lock: 1 }; p.cd = s.n / s.fps; sfx(300, .08, 'triangle', .04, -200);
  const fx = p.fx, fy = p.fy, dmg = (W.dmg + pdmg() - 1 + wBonus(W)) * 2, L = p.layer;
  later((sp.spawn_projectile_on_frame - 1) / s.fps, () => { const v = sp.suggested_speed_px_per_s * V2PX * 2;
    SPEAR.fly = { x: p.x + fx * sp.spawn_offset_px.forward * V2PX, y: p.y + fy * 3, h: 10, vx: fx * v, vy: fy * v, t: 0, life: .75, dmg, layer: L, a: Math.atan2(fy, fx) }; SPEAR.tip = 0; });
}
function spearTick(dt) {
  const f = SPEAR.fly, p = G.p;
  if (f) { f.t += dt; const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt;
    const solid = f.layer === 1 ? cSolidPx(nx, ny) : (wallAt(nx, ny, false, 0) || tAt(nx, ny) < 1);
    let hitZ = null; for (const z of foes()) if (z.layer === f.layer && z.hp > 0 && Math.abs(z.x - nx) < 6 && Math.abs(z.y - ny) < 6) { hitZ = z; break; }
    if (hitZ) { FXSRC = 'spear'; hurtZombie(hitZ, f.dmg, f.vx, f.vy, Math.hypot(f.vx, f.vy), 10); FXSRC = ''; G.zs = G.zs.filter(z => z.hp > 0); }
    if (hitZ || solid || f.t >= f.life) { SPEAR.out = { x: hitZ ? hitZ.x : f.x, y: hitZ ? hitZ.y + 2 : f.y, layer: f.layer, a: f.a, t: time }; SPEAR.fly = null; if (!hitZ) sfx(140, .05, 'square', .03); }
    else { f.x = nx; f.y = ny; } }
  const o = SPEAR.out;
  if (o) { if (o.layer === p.layer && Math.hypot(o.x - p.x, o.y - p.y) < 9) { SPEAR.out = null; sfx(520, .06, 'square', .04, 120); }
    else if (time - o.t > 25 || o.layer !== p.layer || Math.hypot(o.x - p.x, o.y - p.y) > 320 || p.boat) { SPEAR.out = null; toast('You fetch your spear back'); } }
  if (!isSpear(curWeapon()) && (SPEAR.fly || SPEAR.out)) { SPEAR.fly = null; SPEAR.out = null; }
}
function spearDraw(L) {
  const f = SPEAR.fly, o = SPEAR.out;
  if (f && f.layer === G.p.layer) L.push([f.y, () => { v2shadow(f.x, f.y, 4, 1.2, .25); const s = V2.spearfly_fly; if (!s) return; const row = ((Math.round(Math.atan2(f.vx, f.vy) / (Math.PI / 4)) % 8) + 8) % 8; v2draw('spearfly_fly', Math.floor(f.t * s.fps) % s.n, row, f.x, f.y - f.h); }]);
  if (o && o.layer === G.p.layer) L.push([o.y, () => { const w = WHAND.spear; if (!w) return; ctx.save(); ctx.translate(Math.round(o.x * RS) / RS, Math.round((o.y - 1) * RS) / RS); ctx.rotate(Math.cos(o.a) < 0 ? Math.PI - .25 : .25); ctx.scale(Math.cos(o.a) < 0 ? -V2PX : V2PX, V2PX); ctx.drawImage(w.img, -24, -3, w.img.width, w.img.height); ctx.restore();
    if (Math.floor(time * 3) % 3 === 0) px(o.x + 3, o.y - 3, '#fff6c2'); }]);
}
const heroLocked = p => !!(p._wa && p._wa.lock && time < p._wa.end);
// T on the keyboard, Y on a pad, the small button by A on touch screens
addEventListener('keydown', e => { if ((e.key === 't' || e.key === 'T') && !e.repeat && !e.ctrlKey && !e.metaKey && G && document.activeElement?.tagName !== 'INPUT') spearThrow(); });
var TBTN = el('button', { class: 'btn', id: 'tbtn', 'aria-label': 'Throw the spear (T)', hidden: '' }, $('touch'));
TBTN.innerHTML = '<img src="img/ic_spear_32.png" alt="">'; TBTN.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); spearThrow(); });
setInterval(() => { if (!G) return; const on = isSpear(curWeapon()) && !SPEAR.fly && !SPEAR.out && !G.build; if (TBTN.hidden === on) TBTN.hidden = !on; }, 250);
let padY = false; setInterval(() => { const gp = navigator.getGamepads && [...navigator.getGamepads()].find(g => g); const b = !!(gp && gp.buttons[3] && gp.buttons[3].pressed); if (b && !padY) spearThrow(); padY = b; }, 50);
XT.atk = { wa: () => G.p._wa && { ...G.p._wa, on: heroAnimOn(G.p) }, spear: () => ({ fly: !!SPEAR.fly, out: SPEAR.out && { ...SPEAR.out } }), thr: () => spearThrow(), pend: () => PEND.length };
XT.attack = () => attack();
