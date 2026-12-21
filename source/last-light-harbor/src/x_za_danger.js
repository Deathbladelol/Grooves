// ================= danger: walls worth building, enemies worth fearing, weapons with a job, and a roll for everyone =================
var FENCEHP = [100, 240, 520], FENCEN = ['wooden', 'stone', 'metal'], FENCEC = [null, { stone: 60, wood: 20 }, { scrap: 40, stone: 30 }];
const wallMat = s => s.kind === 'metal' ? 'scrap' : s.kind === 'stone' ? 'stone' : ['camp', 'vpost', 'campgate'].includes(s.kind) && G.x && G.x.fence ? ['wood', 'stone', 'scrap'][G.x.fence] : 'wood';
const wallFix = s => Math.ceil(s.max * .4);
// the camp fence is one thing: upgrading it upgrades every piece
function fenceApply(full) { const lv = G.x.fence || 0; for (const w of campWalls()) { const k = w.max ? w.hp / w.max : 1; w.max = FENCEHP[lv] + G.wallBonus + ((G.x.hut || 1) >= 3 ? 40 : 0); w.hp = full ? w.max : Math.round(w.max * Math.min(1, k)); } }
function fenceUp() { const lv = (G.x.fence || 0) + 1, c = FENCEC[lv]; if (!c || !has(c)) return; pay(c); G.x.fence = lv; fenceApply(true); jingle(); for (const w of campWalls()) if (rand() < .3) burst(w.x + 4, w.y + 6, '#b0adbb', 3, 20); toast(`The camp fence is ${FENCEN[lv]} now`); closeMenu(); autosave(); }
const fenceRow = row => { const lv = (G.x.fence || 0) + 1, c = FENCEC[lv]; return c ? row('stone', `Camp fence: ${FENCEN[lv]}`, `Every piece goes from ${FENCEHP[lv - 1]} to ${FENCEHP[lv]} strength, and is fully repaired`, costHTML(c), `<button class="btn" data-fence="1" ${has(c) ? '' : 'disabled'}>Upgrade</button>`) : row('stone', 'Camp fence: metal', 'As strong as it gets', '', '<button class="btn" disabled>Done</button>'); };
function drawFence(s, st) { const lv = G.x.fence || 0; if (!lv || s.kind === 'campgate') return false; return wBox((lv > 1 ? 'metal' : 'swall') + st, s.x + (s.kind === 'vpost' ? -1 : 0), s.y + (s.kind === 'vpost' ? 0 : 3)); }
// ---- new dead, recoloured from the cast ----
Object.assign(ZT, { hound: { hp: 2, spd: 42, dmg: 1, coin: 2 }, runner: { hp: 2, spd: 34, dmg: 1, coin: 3 }, shield: { hp: 4, spd: 13, dmg: 1, coin: 4 }, bomber: { hp: 3, spd: 17, dmg: 2, coin: 4 }, breaker: { hp: 16, spd: 11, dmg: 2, coin: 8 } });
Object.assign(ZNAME, { hound: 'dead hounds', runner: 'runners', shield: 'shield-dead', bomber: 'bombers', breaker: 'wall-breakers' });
for (const k of ['walker', 'drowned', 'bloater', 'climber', 'spitter', 'frost', 'magma', 'creeper', 'sailor', 'crab', 'burrower']) ZT[k].spd = Math.round(ZT[k].spd * 1.45);
var TINTS = { hound: ['dog', [.55, .42, .5], ['idle', 'walk']], runner: ['climber', [1.25, .62, .55], ['idle', 'walk', 'attack']], shield: ['sailor', [.75, .85, 1.05], ['idle', 'walk', 'attack']], bomber: ['bloater', [1.35, .72, .35], ['idle', 'walk', 'attack']], breaker: ['walker', [.72, .7, .85], ['idle', 'walk', 'attack']] };
function tintSheet(img, m) { return mk(img.width, img.height, g => { g.drawImage(img, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${m.map(v => Math.min(255, v * 235 | 0))})`; g.fillRect(0, 0, img.width, img.height); if (m[0] > 1) { g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,90,40,.55)'; g.fillRect(0, 0, img.width, img.height); } g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0); }); }
function castReady(spr) { const t = TINTS[spr]; if (!t || V2[spr + '_idle']) return; CAST[spr] = 1; for (const a of t[2]) { const s = V2[t[0] + '_' + a]; if (s) V2[spr + '_' + a] = { ...s, white: null, img: tintSheet(s.img, t[1]) }; } }
const ZSCALE = { breaker: 1.4, hound: 1.05 };
// after a zombie is drawn: shield, fuse, bleeding
function zExtras(z) {
  if (z.type === 'shield' && z.sh > 0) { const f = z.face || 1, x = Math.round(z.x + f * 5), y = Math.round(z.y - 12); ctx.fillStyle = '#1a1224'; ctx.fillRect(x - 3, y, 7, 11); ctx.fillStyle = z.shT > 0 ? '#ffffff' : '#7a5a38'; ctx.fillRect(x - 2, y + 1, 5, 9); ctx.fillStyle = '#b9b3c4'; ctx.fillRect(x - 1, y + 4, 3, 3); }
  if (z.fuse > 0 && Math.floor(time * 14) % 2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, z.x, z.y - 9, 14, [[0, 'rgba(255,150,40,.8)'], [1, 'rgba(255,90,20,0)']]); ctx.restore(); }
  if (z.type === 'hound') { px(z.x + (z.face || 1) * 5, z.y - 7, '#ff5a4a'); }
}
const bigDead = z => z.boss || z.elite || ['breaker', 'bloater', 'bomber'].includes(z.type);
// ---- what each weapon is for ----
var WTRAIT = { spear: 'First strike: +1 damage to anything unhurt', machete: 'Bleeding: cuts keep hurting', baxe: 'Breaks shields, +2 against big dead', club: 'Breaks shields, stuns', katana: '1 in 4 cuts is a double-damage critical', trident: 'Pinned: whatever it stabs slows down',
  sling: 'Stones daze for half a second', bow: '+2 damage from far away', xbow: 'Goes straight through shields', pistol: 'Goes straight through shields, huge knockback', knife: 'Double damage to anything that hasn\'t noticed you', bomb: 'Sets the dead on fire', staff: 'Shocked dead move slower' };
for (const w of WEAPONS) if (WTRAIT[w.id]) w.d += '. ' + WTRAIT[w.id];
var HITW = null;
function weaponFx(z, dmg, dx, dy) {
  const w = HITW; if (z.shy && !z.alert) { dmg *= w === 'knife' ? 4 : 3; if (w) toast('Sneak attack!'); } z.alert = 1;
  if (w) {
    if (w === 'spear' && z.hp >= z.max) dmg += 1; if (w === 'baxe' && bigDead(z)) dmg += 2; if (w === 'katana' && rand() < .25) { dmg *= 2; sfx(1500, .06, 'square', .04, -500); }
    if (w === 'bow' && Math.hypot(z.x - G.p.x, z.y - G.p.y) > 75) dmg += 2;
    if (w === 'machete') z.bleed = Math.min(4, (z.bleed || 0) + 2); if (w === 'bomb') z.burn = 4; if (w === 'sling' && !z.boss) z.stun = Math.max(z.stun || 0, .5); if (w === 'trident' || w === 'staff') z.numb = 1.6;
  }
  if (z.sh > 0) { if (w === 'xbow' || w === 'pistol') return dmg; z.shT = .15; const heavy = w === 'baxe' || w === 'club' || w === 'bomb'; z.sh -= heavy ? 9 : 1; sfx(heavy ? 180 : 900, .07, 'square', .05, -100);
    if (z.sh <= 0) { burst(z.x, z.y - 8, '#7a5a38', 12, 45); toast('Shield broken!'); } return 0; }
  return dmg;
}
function boomAt(x, y, r) { burst(x, y - 4, '#ff9a2e', 22, 60); burst(x, y - 4, '#ffd24a', 10, 40); burst(x, y - 4, '#6a6778', 12, 30); G.shake = Math.max(G.shake, .28); sfx(55, .4, 'sawtooth', .09, -30);
  wallGrid.query(x - r, y - r, x + r, y + r, w => { const [mx, my] = wallMid(w); if (w.hp > 0 && Math.hypot(mx - x, my - y) < r) w.hp = Math.max(0, w.hp - 60); });
  if (G.p.layer === 0 && Math.hypot(G.p.x - x, G.p.y - y) < r) hurtPlayer(2, { type: 'bomber' });
  HITW = null; for (const o of G.zs.slice()) if (o.hp > 0 && o.type !== 'bomber' && o.layer === 0 && Math.hypot(o.x - x, o.y - y) < r) hurtZombie(o, 6, o.x - x, o.y - y, 6, 10); }
// runs before the normal zombie brain; true = it already moved
function dangerAI(z, dt, humans) {
  const p = G.p; z.shT = Math.max(0, (z.shT || 0) - dt); z.numb = Math.max(0, (z.numb || 0) - dt);
  if (z.bleed > 0 || z.burn > 0) { z.dotT = (z.dotT ?? .7) - dt; if (z.dotT <= 0) { z.dotT = .7; const n = (z.bleed > 0 ? 1 : 0) + (z.burn > 0 ? 1 : 0); z.bleed = Math.max(0, (z.bleed || 0) - 1); z.burn = Math.max(0, (z.burn || 0) - 1); burst(z.x, z.y - 7, z.burn > 0 ? '#ff9a2e' : '#c0392b', 3, 14); HITW = null; z.alert = 1; const s = z.sh; z.sh = 0; hurtZombie(z, n, 0, 0, 1, 0); z.sh = s; if (z.hp <= 0) return true; } }
  if (z.fuse > 0) { z.fuse -= dt; if (z.fuse <= 0) { z.hp = 0; boomAt(z.x, z.y, 24); } return true; }
  if (z.type === 'bomber') { let near = p.layer === z.layer && Math.hypot(p.x - z.x, p.y - z.y) < 13; if (!near) { const w = wallAt(z.x + (G.p.x > z.x ? 7 : -7), z.y, false, 0) || wallAt(z.x, z.y + (G.p.y > z.y ? 7 : -7), false, 0); near = !!w; } if (near) { z.fuse = .9; sfx(1200, .3, 'square', .04, 600); return true; } }
  // packs circle you, then take turns to dash in
  if ((z.type === 'hound' || z.type === 'runner') && !z.hop && p.layer === z.layer && !(z.stun > 0)) {
    const dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy) || 1; if (d > 150) return false;
    if (z.type === 'hound' && z.wander && d > 110) return false;
    z.ring = (z.ring ?? rand() * 6.28) + dt * (z.type === 'hound' ? .9 : .3); z.dashT = (z.dashT ?? 1 + rand() * 2) - dt;
    if (z.dashT > 0 && d < 70) { const gx = p.x + Math.cos(z.ring) * 30, gy = p.y + Math.sin(z.ring) * 24, ex = gx - z.x, ey = gy - z.y, e = Math.hypot(ex, ey) || 1, sp = Math.min(e, z.spd * dt * (z.slowF || 1)), kx = z.kx * Math.min(1, dt * 10), ky = z.ky * Math.min(1, dt * 10); z.kx -= kx; z.ky -= ky;
      const nx = z.x + ex / e * sp + kx, ny = z.y + ey / e * sp + ky; if (!wallAt(nx, ny, false, 0) && tAt(nx, ny) >= 1) { z.x = nx; z.y = ny; z.face = dx > 0 ? 1 : -1; return true; } }
    else if (z.dashT < -1.3) z.dashT = 1.2 + rand() * 1.8;
  }
  return false;
}
const wallPower = z => z.type === 'breaker' ? 22 : z.boss ? 16 : z.type === 'bloater' ? 4 : z.type === 'hound' ? 1 : 2;
// tougher as the days go by, instead of only more of them
const zGrow = hp => Math.round(hp * (1 + .1 * (G.day - 1)));
const waveSize = d => Math.min(60, Math.round(6 + d * 2.2 + G.members.length));
function dangerType(t) { const d = G.day, r = rand(); if (['burrower', 'stalker', 'spitter'].includes(t)) return t; if (d >= 6 && r < .06) return 'breaker'; if (d >= 5 && r < .13) return 'bomber'; if (d >= 4 && r < .23) return 'shield'; if (d >= 3 && r < .35) return 'runner'; if (d >= 2 && r < .4) return 'hound'; return t; }
// ---- packs roam by day, away from camp ----
var PACKT = 45;
function packTick(dt) {
  if (coopGuest() || G.visit || G.p.layer !== 0 || G.p.boat || G.phase !== 'day' || G.day < 2) return; const p = G.p; if (Math.hypot(p.x - FIRE.x, p.y - FIRE.y) < 260) return;
  PACKT -= dt; if (PACKT > 0) return; PACKT = 75 + rand() * 70; const n = Math.min(6, 2 + (G.day / 4 | 0) + (rand() * 2 | 0)), a0 = rand() * 6.28; let made = 0;
  for (let i = 0; i < n * 8 && made < n; i++) { const a = a0 + made / n * 6.28 + rand() * .5, x = p.x + Math.cos(a) * 135, y = p.y + Math.sin(a) * 120; if ((tAt(x, y) >= 4 || iced()) && !wallAt(x, y, false, 0)) { const z = addZombie(rand() < .75 ? 'hound' : 'runner', x, y, false, 0, false); z.pack = time; made++; } }
  if (made) { toast('Howling, from every side…'); sfx(300, .9, 'sine', .05, 160); setTimeout(() => sfx(340, .8, 'sine', .04, 140), 350); }
}
// ---- the roll: Shift, the left stick button, or the small button by A ----
var ROLL = { cd: 0 };
function roll() {
  const p = G && G.p; if (!p || !running || paused || G.build || p.boat || G.x.dead || G.x.grab || G.home || ROLL.cd > 0 || p.dash > 0) return;
  let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + stick.dx + PAD.dx, dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + stick.dy + PAD.dy; const n = Math.hypot(dx, dy); if (n < .2) { dx = p.fx; dy = p.fy; } else { dx /= n; dy /= n; }
  p.fx = dx; p.fy = dy; if (Math.abs(dx) > .2) p.face = dx > 0 ? 1 : -1; p.dash = .17; p.inv = Math.max(p.inv, .32); p.rollT = time; p.rolled = (p.rolled || 0) + 1; p._wa = null; ROLL.cd = .95; sfx(420, .1, 'triangle', .05, -220); burst(p.x, p.y - 1, '#d9cfa8', 5, 18);
}
const rolling = p => p.rollT != null && time - p.rollT < .26 && time >= p.rollT;
addEventListener('keydown', e => { if (e.key === 'Shift' && !e.repeat && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) roll(); });
var RBTN = el('button', { class: 'btn', id: 'rbtn', 'aria-label': 'Roll (Shift)' }, $('touch')); RBTN.textContent = 'Roll'; RBTN.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); roll(); });
let padL3 = false; setInterval(() => { const gp = navigator.getGamepads && [...navigator.getGamepads()].find(g => g); const b = !!(gp && gp.buttons[10] && gp.buttons[10].pressed); if (b && !padL3) roll(); padL3 = b; }, 40);
function dangerTick(dt) { ROLL.cd = Math.max(0, ROLL.cd - dt); packTick(dt); const p = G.p; if (p.ram > 0) { p.ram -= dt; for (const z of G.zs) if (z.hp > 0 && z.layer === p.layer && Math.hypot(z.x - p.x, z.y - p.y) < 13 && z.rammed !== p.ramId) { z.rammed = p.ramId; HITW = null; hurtZombie(z, 2, z.x - p.x, z.y - p.y, 5, 16); } G.zs = G.zs.filter(z => z.hp > 0); } }
XT.danger = { roll, rolling: () => rolling(G.p), wave: waveSize, fence: () => ({ lv: G.x.fence || 0, hp: campWalls().map(w => w.hp), max: campWalls()[0].max }), fenceUp, add: (t, x, y, n) => addZombie(t, x, y, false, 0, n), pack: () => { PACKT = 0; } };
function metalArt(A) { for (let i = 0; i < 3; i++) { const s = A['swall' + i]; if (!s) continue; const im = s.f[0]; A['metal' + i] = { f: [mk(im.width, im.height, g => { g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(70,96,138,.5)'; g.fillRect(0, 0, im.width, im.height); g.fillStyle = 'rgba(214,232,255,.5)'; g.fillRect(0, 3, im.width, 1); g.fillStyle = '#e3a13c'; for (const x of [3, im.width - 5]) for (const y of [8, im.height - 8]) g.fillRect(x, y, 2, 2); })], ff: null }; WSPEC['metal' + i] = WSPEC['swall' + i]; } }
