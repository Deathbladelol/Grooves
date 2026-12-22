// ================= the cast: 24 characters from the old atlas as 8-direction sheets (sprite handoff v3-v5) =================
var CAST = { walker: 1, drowned: 1, bloater: 1, climber: 1, burrower: 1, spitter: 1, frost: 1, magma: 1, creeper: 1, sailor: 1, ghost: 1, crab: 1, king: 1, hive: 1, captain: 1,
  farmer: 1, builder: 1, guard: 1, scav: 1, medic: 1, trader: 1, hurt: 1, goat: 1, dog: 1, hound: 1, runner: 1, breaker: 1, bomber: 1, shield: 1, shieldless: 1 };
const castSheets = spr => spr === 'ghost' ? ['ghost_float', 'ghost_float'] : [spr + '_idle', spr + '_walk'];
// draw o as spr with its pivot on (x, y); clip sinks the feet into water by that many world units
function castDraw(o, spr, x, y, white, clip) {
  if (!V2READY || !CAST[spr]) return null; const [idle, walk] = castSheets(spr); if (!V2[idle]) return null;
  const atk = o._an && o._an.endsWith('_attack'), row = atk && o._adx != null ? v2row(o, o._adx, o._ady) : v2move(o);
  let [k, f] = v2frame(o, (o._mv > 0 || o.moving > 0) && !atk ? walk : idle); if (spr === 'shieldless') k = k.replace('shield_', 'shieldless_'); const s = V2[k], big = s.fw >= 80;
  if (!clip) v2shadow(x, y, big ? 9 : 4.5, big ? 2.6 : 1.6, spr === 'ghost' ? .18 : .3);
  if (clip) { ctx.save(); ctx.beginPath(); ctx.rect(x - 60, y - 120, 120, 120); ctx.clip(); v2draw(k, f, row, x, y + clip, white); ctx.restore(); }
  else v2draw(k, f, row, x, y, white);
  return true;
}
// enemy attack: play the sheet once and land the hit on its active frame, if you are still in reach
function zAttack(z, tgt, hit) {
  const k = (z.crew != null ? 'sailor' : z.type) + '_attack', s = V2READY && V2[k]; if (!s) { hit(); return; }
  z._adx = tgt.x - z.x; z._ady = tgt.y - z.y; v2play(z, k);
  const af = s.combat && s.combat.active_frames ? s.combat.active_frames[0] : 3, reach = Math.max(9, (s.combat?.reach_px || s.combat?.radius_px || 18) * V2PX + 3);
  later((af - 1) / s.fps, () => { if (z.hp <= 0 || !G.zs.includes(z) || z.stun > 0) return; if (tgt.layer != null && tgt !== G.p && tgt.layer !== z.layer) return;
    const L = tgt === G.p ? G.p.layer : (tgt.layer || 0); if (L !== z.layer || Math.hypot(tgt.x - z.x, tgt.y - z.y) > reach) return; hit(); });
}
// the dog: walk, dig, and idle variants picked at random (sit, lie, stand)
function drawDogV2(d) {
  if (!V2READY || !V2.dog_idle) return false; const row = v2move(d);
  let base = d.mode === 'dig' ? 'dog_dig' : d.moving > 0 || d._mv > 0 ? 'dog_walk' : null;
  if (!base) { if (!d._iv || time > d._ivt) { const opts = d.mode === 'wild' ? ['dog_sit', 'dog_lie'] : ['dog_idle', 'dog_sit', 'dog_lie']; d._iv = opts[Math.floor(rand() * opts.length)]; d._ivt = time + 5 + rand() * 6; } base = d._iv; }
  v2shadow(d.x, d.y, 4, 1.4, .25); const [k, f] = v2frame(d, base); return v2draw(k, f, row, d.x, d.y - (d.bite > 0 ? 1 : 0));
}
// the goat: graze plays once and holds its last frame while it eats
function drawGoatV2(a) {
  if (!V2READY || !V2.goat_idle) return false; const row = v2move(a);
  v2shadow(a.x, a.y, 4.5, 1.5, .25);
  if (a.peck > 0) { const s = V2.goat_graze; if (!a._gz) a._gz = time; return v2draw('goat_graze', Math.min(s.n - 1, Math.floor((time - a._gz) * s.fps)), row, a.x, a.y); }
  a._gz = 0; const [k, f] = v2frame(a, a.moving > 0 || a._mv > 0 ? 'goat_walk' : 'goat_idle'); return v2draw(k, f, row, a.x, a.y);
}
// the spitter's glob in flight
function drawGlob(a, xx, yy, k) {
  const s = V2READY && V2.spit_fly; if (!s) return false; const gx = a.x0 + (a.x1 - a.x0) * k, gy = a.y0 + 10 + (a.y1 - a.y0 - 10) * k;
  v2shadow(gx, gy, 2.5, .9, .2); const row = ((Math.round(Math.atan2(a.x1 - a.x0, a.y1 - a.y0) / (Math.PI / 4)) % 8) + 8) % 8;
  return v2draw('spit_fly', Math.floor(a.t * s.fps) % s.n, row, xx, yy);
}
XT.cast = { ready: () => V2READY, has: k => !!V2[k] };
function castScaled(z, hy, water) { const spr = z.type === 'shield' && !(z.sh > 0) ? 'shieldless' : z.crew != null ? 'sailor' : z.type, k = z.sc || ZSCALE[z.type] || (z.elite ? 1.25 : 1); if (caveRest(z)) { v2shadow(z.x, z.y, 7, 2.4, .3); return v2draw('geode_rest', 0, z.wob > 3 ? 1 : 0, z.x, z.y, z.flash > 0); } if (k === 1) return castDraw(z, spr, z.x, z.y - hy, z.flash > 0, water ? 7 : 0); ctx.save(); ctx.translate(z.x, z.y - hy); ctx.scale(k, k); ctx.translate(-z.x, -(z.y - hy)); const r = castDraw(z, spr, z.x, z.y - hy, z.flash > 0, water ? 7 : 0); ctx.restore(); return r; }
