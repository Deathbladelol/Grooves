// ================= weapons, icons and HUD (sprite handoff v8) =================
var IMGP = k => `img/${k}.png`;
var WPNS = ['spear', 'machete', 'baxe', 'club', 'katana', 'trident', 'staff', 'sling', 'bow', 'xbow', 'pistol', 'knife', 'bomb'];
var ICN = { coins: 'coins', wood: 'wood', stone: 'stone', fiber: 'fiber', scrap: 'scrap', food: 'food', bandage: 'bandage', stew: 'stew', arrow: 'arrow', shot: 'shot', knife: 'knife', bomb: 'bomb',
  pick: 'pick', shovel: 'shovel', axe: 'axe', rod: 'rod', lantern: 'lantern', raft: 'raft', sail: 'sail', spear2: 'spear', spear3: 'spear' };
for (const w of WPNS) ICN[w] = w;
// 32 px icons for the hotbar, the bag and the recipe lists; 24 px for counters
function icon32(k) { const n = ICN[k]; return n ? IMGP('ic_' + n + '_32') : null; }
const icon24 = k => ICN[k] ? IMGP('ic_' + ICN[k] + '_24') : null;
for (const w of WPNS) PIU['w_' + w] = IMGP('ic_' + w + '_32');
Object.assign(PIU, { a_arrow: IMGP('ic_arrow_32'), a_shot: IMGP('ic_shot_32'), i_band: IMGP('ic_bandage_32'), i_fish: IMGP('ic_stew_32'), raftI: IMGP('ic_raft_32'), sailI: IMGP('ic_sail_32'),
  t_pick: IMGP('ic_pick_32'), t_shovel: IMGP('ic_shovel_32'), t_axe: IMGP('ic_axe_32'), t_rod: IMGP('ic_rod_32'), t_lantern: IMGP('ic_lantern_32') });
for (const t of TOOLS) if (icon24(t.id)) TOOLIMG[t.id] = icon24(t.id);
if (ITEMDEF.raft) ITEMDEF.raft.ic = IMGP('ic_raft_32'); if (ITEMDEF.sail) ITEMDEF.sail.ic = IMGP('ic_sail_32');
for (const k in IC) IC[k] = IMGP('ic_' + k + '_24');
for (const it of ITEMS || []) if (it.id === 'arrow' || it.id === 'shot') it.ic = IMGP('ic_' + it.id + '_32');
const fmtN = n => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'K' : n;
// ---- weapons in the hand: one sprite each, pointing right, pivot on the grip ----
var WHAND = {};
{ const HP = { spear: [5, 3], machete: [4, 3], baxe: [4, 11], club: [6, 5], katana: [6, 6], trident: [5, 5], staff: [5, 6], sling: [4, 6], bow: [2, 16], xbow: [9, 11], pistol: [8, 3], knife: [5, 2], bomb: [2, 4] };
  for (const id in HP) { const im = new Image(); im.onload = () => { WHAND[id] = { img: im, px: HP[id][0], py: HP[id][1] }; }; im.src = 'sprites/wh_' + id + '.png'; } }
function drawWeaponV2(p, bob, Wo) {
  const W = Wo || curWeapon(), hx = p.x + p.face * 5, hy = p.y - 6 - bob;
  const s = WHAND[W.id.startsWith('spear') ? 'spear' : W.id]; if (!s) return false;
  if (W.type === 'Thrown' && p.atk > 0) return true; // the projectile is in flight
  const aim = Math.atan2(p.fy, p.fx); let a = aim, reach = 0;
  if (W.type === 'Melee' || W.type === 'Magic') {
    if (p.atk > 0 && W.swing) a = aim + (p.atk / .22 - .5) * 2.4 * p.face; // slash arc
    else if (p.atk > 0) reach = p.atk > .11 ? 4 : 1; // thrust: slide forward
    else a = -Math.PI / 2 + p.face * .35; // carried upright, tilted forward
  }
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round((hx + Math.cos(a) * reach) * RS) / RS, Math.round((hy + Math.sin(a) * reach) * RS) / RS);
  ctx.rotate(a); if (Math.cos(a) < 0) ctx.scale(1, -1); ctx.scale(V2PX, V2PX);
  ctx.drawImage(s.img, -s.px, -s.py, s.img.width, s.img.height); ctx.restore(); return true;
}
// ---- speech bubbles: smaller, pivot on the tail tip, at most 3 (nearest to you) ----
var BUB = {}, BUBF = [], BUBOK = null;
for (const k of ['ex', 'coin', 'ham', 'heart', 'skull']) { const im = new Image(); im.onload = () => { const c = mk(20, 22, g => g.drawImage(im, 0, 0)); c.nosh = 1; BUB['b_' + k] = c; }; im.src = 'sprites/ui_b_' + k + '.png'; }
function bubbleAt(k, x, y) {
  const c = BUB[k], s = S[k]; if (!c || !s) return false;
  const bx = x + s.o.ox + s.o.w / 2, by = y + s.o.oy + s.o.h, d = Math.hypot(bx - G.p.x, by - G.p.y), id = Math.round(bx) + ',' + Math.round(by);
  BUBF.push([d, id]); if (BUBOK && !BUBOK.has(id) && BUBOK.size >= 3) return true;
  wDrawImg(c, bx, by, 9, 21); return true;
}
function bubbleFrame() { if (!BUBF.length && !BUBOK) return; BUBF.sort((a, b) => a[0] - b[0]); BUBOK = new Set(BUBF.slice(0, 3).map(b => b[1])); BUBF = []; }
function wDrawImg(im, wx, wy, ix, iy) { const x = Math.round((wx - ix * .5) * RS) / RS, y = Math.round((wy - iy * .5) * RS) / RS; ctx.save(); ctx.translate(x, y); ctx.scale(.5, .5); ctx.drawImage(im, 0, 0); ctx.restore(); }
// ---- HUD bits ----
function hudV2(night, cave, left) {
  const dial = document.querySelector('#phase .dial'); if (!dial) return;
  const pct = night ? 100 * Math.min(1, left / (G.waveTotal || 1)) : 100 * (1 - G.t / G.dayLen);
  dial.style.setProperty('--p', Math.max(0, pct).toFixed(1)); $('pleft').textContent = night && !cave ? left : '';
  document.body.classList.toggle('night', night && !cave);
}
$('mute').innerHTML = '<img src="img/ic_sound_32.png" alt=""><em>M</em>';
XT.hud = { wh: () => Object.keys(WHAND), bub: () => Object.keys(BUB), icon32 };
// phones: fewer counters (only what you have), and the guide box opens on a tap
var PHONEHUD = matchMedia('(pointer:coarse) and (max-height:520px),(pointer:coarse) and (max-width:560px)');
PHONEHUD.addEventListener?.('change', () => { $('res').dataset.k = ''; if (G) hudUpdate(); });
document.addEventListener('click', e => { const c = e.target.closest && e.target.closest('#coach'); if (c && !e.target.closest('button')) c.classList.toggle('open'); });
