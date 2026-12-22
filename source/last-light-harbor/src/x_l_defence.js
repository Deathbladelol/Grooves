// ================= base defence: floodlights, barbed wire, scrap turrets =================
const DEFP = {
  flood: pat(['.SSSSS.', 'SwwwwwS', 'SwyyywS', '.SSSSS.', '...k...', '...s...', '...s...', '...s...', '...s...', '...s...', '..sss..', '.sssss.']),
  floodOn: pat(['.SSSSS.', 'SwwwwwS', 'SwwwwwS', '.SSSSS.', '...k...', '...s...', '...s...', '...s...', '...s...', '...s...', '..sss..', '.sssss.']),
  wire: pat(['b.s.s.s.b', 'bsSsSsSsb', 'b.s.s.s.b', 'bsSsSsSsb', 'b.......b']),
  turret: pat(['....ssssss....', '...sSSSSSSs...', '..sSddddddSs..', '..sdkkkkkkds..', '..sSddddddSs..', '...ssssssss...', '.oyoyoyoyoyoy.', '.ssssssssssss.', '.sSSSSSSSSSSs.', '.llllllllllll.', '.lbbbbbbbbbbl.']),
};
regS('flood', DEFP.flood, -3, -11); regS('floodOn', DEFP.floodOn, -3, -11); regS('wire', DEFP.wire, 0, 0); regS('turret', DEFP.turret, 1, 2);
BUILDS.splice(BUILDS.findIndex(b => b.id === 'tower') + 1, 0,
  { id: 'wire', name: 'Barbed wire', d: 'Zombies crossing it slow right down and get scratched. Wears out', cost: { fiber: 3, scrap: 1 }, w: 8, h: 8, spr: 'wire' },
  { id: 'flood', name: 'Floodlight', d: 'Bright light at night. Zombies in its beam are dazzled and slow', cost: { wood: 3, scrap: 3, stone: 2 }, w: 8, h: 8, spr: 'flood' },
  { id: 'turret', name: 'Scrap turret', d: 'Fires fast at zombies in range. Load it with scrap (Space)', cost: { wood: 6, stone: 4, scrap: 8 }, w: 16, h: 16, spr: 'turret' });
const TAMMO = 40, FLOODR = 58;
function turretAim(b) { return b.aim ?? -Math.PI / 2; }
function xDrawBuild(b, L) {
  if (b.kind === 'wire') L.push([b.y + 1, () => { at('wire', b.x - 1, b.y + 2); if (b.hp < 6) { ctx.fillStyle = 'rgba(43,42,51,.35)'; ctx.fillRect(b.x + 1, b.y + 3, 2, 1); } }]);
  else if (b.kind === 'flood') L.push([b.y + 8, () => { const on = G.phase !== 'day' || G.dark > .3; at(on ? 'floodOn' : 'flood', b.x + 1, b.y + 6); }]);
  else if (b.kind === 'turret') L.push([b.y + 14, () => {
    at('turret', b.x, b.y + 3); const cx = b.x + 8, cy = b.y + 8, a = turretAim(b), r = 9 - (b.kick > 0 ? 2 : 0), ux = Math.cos(a), uy = Math.sin(a) * .75;
    ctx.fillStyle = '#2b2a33'; for (let i = 0; i <= r; i++) ctx.fillRect(Math.round(cx + ux * i) - 1, Math.round(cy + uy * i) - 1, 3, 3);
    ctx.fillStyle = '#8d8a99'; for (let i = 1; i < r; i++) ctx.fillRect(Math.round(cx + ux * i), Math.round(cy + uy * i), 1, 1);
    ctx.fillStyle = '#b0adbb'; ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 2, 2);
    if (b.kick > .05) { ctx.fillStyle = '#ffd24a'; ctx.fillRect(Math.round(cx + ux * (r + 2)) - 1, Math.round(cy + uy * (r + 2)) - 1, 2, 2); px(cx + ux * (r + 4), cy + uy * (r + 4), '#ffffff'); }
    const am = b.ammo ?? TAMMO; ctx.fillStyle = '#2b2a33'; ctx.fillRect(b.x + 2, b.y + 15, 12, 3); ctx.fillStyle = am > 8 ? '#9cc47f' : '#e5484d'; ctx.fillRect(b.x + 3, b.y + 16, Math.round(10 * am / TAMMO), 1);
    if (am <= 0 && Math.floor(time * 2) % 2) at('b_ex', b.x + 3, b.y - 14);
  }]);
  else if (!farmDrawBuild(b, L)) ranchDrawBuild(b, L);
}
function defLights(lights, fl) {
  for (const b of G.builds) if (b.layer === 0 && b.kind === 'flood' && Math.abs(b.x - G.p.x) < 320 && Math.abs(b.y - G.p.y) < 260) lights.push([b.x + 4, b.y + 2, FLOODR + 6 + fl * .5, 'white']);
}
// zombie slowdown and wire damage, worked out once a frame for every nearby zombie
function updateDefence(dt) {
  if (coopGuest()) return;
  const p = G.p, night = G.phase !== 'day' || G.dark > .3;
  for (const z of G.zs) {
    z.slowF = 1; if (z.layer !== 0 || z.boss) continue;
    if (Math.abs(z.x - p.x) > 520 && Math.abs(z.x - FIRE.x) > 400) continue;
    buildGrid.query(z.x - FLOODR, z.y - FLOODR, z.x + FLOODR, z.y + FLOODR, b => {
      if (b.layer !== 0 || b.hp <= 0) return;
      if (b.kind === 'wire' && inR(b, z.x, z.y)) { z.slowF *= .4; z.wireT = (z.wireT ?? .6) - dt; if (z.wireT <= 0) { z.wireT = 1.4; b.hp--; hurtZombie(z, 1, 0, 0, 1, 0); if (b.hp <= 0) toast('Some barbed wire snapped'); } }
      else if (b.kind === 'flood' && night && Math.hypot(b.x + 4 - z.x, b.y + 2 - z.y) < FLOODR) { z.slowF *= z.type === 'ghost' ? .4 : .62; if (rand() < dt * 1.5 && z.layer === p.layer) G.parts.push({ x: z.x + (rand() - .5) * 6, y: z.y - 15, vx: 0, vy: -6, life: .3, col: '#fff6c2', layer: 0 }); }
    });
  }
  for (const b of G.builds) if (b.kind === 'turret') {
    if (b.ammo == null) b.ammo = TAMMO; b.kick = Math.max(0, (b.kick || 0) - dt); b.cd = (b.cd || 0) - dt;
    if (b.cd > 0 || b.ammo <= 0) continue;
    const cx = b.x + 8, cy = b.y + 6, z = nearest(G.zs, cx, cy, 86, o => [o.x, o.y - 5], o => o.layer === 0 && o.hp > 0 && !o.under);
    if (!z) continue;
    b.cd = .42; b.ammo--; b.kick = .1; b.aim = Math.atan2(z.y - 5 - cy, z.x - cx);
    G.arrows.push({ x: cx + Math.cos(b.aim) * 8, y: cy + Math.sin(b.aim) * 6, z, life: 1, bullet: 1 });
    if (p.layer === 0 && Math.hypot(cx - p.x, cy - p.y) < 170) sfx(1300, .03, 'square', .025, -900);
    if (b.ammo === 0 && Math.hypot(cx - p.x, cy - p.y) < 300) toast('A turret is out of ammo. Load it with scrap');
  }
}
function defContext() {
  const p = G.p; if (p.layer !== 0 || p.boat) return null; let r = null;
  buildGrid.query(p.x - 22, p.y - 22, p.x + 22, p.y + 22, b => { if (r) return;
    if (b.kind === 'turret' && (b.ammo ?? TAMMO) < TAMMO && Math.hypot(b.x + 8 - p.x, b.y + 14 - p.y) < 14) r = G.res.scrap >= 2 ? { t: `Load turret (2 scrap) · ${b.ammo} shots`, fn: () => { G.res.scrap -= 2; b.ammo = TAMMO; sfx(500, .06, 'square', .04, 300); setTimeout(() => sfx(700, .05, 'square', .04), 80); burst(b.x + 8, b.y + 4, '#b0adbb', 6, 20); G.x.loads = (G.x.loads || 0) + 1; } } : { t: 'Turret needs 2 scrap to load', fn: attack };
    else if (b.kind === 'spikes' && b.hp < 10 && Math.hypot(b.x + 4 - p.x, b.y + 6 - p.y) < 11) r = G.res.wood > 0 ? { t: 'Sharpen spikes (1 wood)', fn: () => { G.res.wood--; b.hp = 10; burst(b.x + 4, b.y + 4, '#e8a865', 5); sfx(300, .07); } } : null;
    else if (b.kind === 'wire' && b.hp < 12 && Math.hypot(b.x + 4 - p.x, b.y + 6 - p.y) < 11) r = G.res.fiber > 0 ? { t: 'Mend wire (1 fiber)', fn: () => { G.res.fiber--; b.hp = 12; burst(b.x + 4, b.y + 4, '#b0adbb', 5); sfx(600, .05, 'square', .03); } } : null;
  });
  return r;
}
const buildHP = k => k === 'spikes' ? 10 : k === 'wire' ? 12 : 30;
XT.defence = () => G.builds.filter(b => ['wire', 'flood', 'turret'].includes(b.kind)).map(b => ({ k: b.kind, hp: b.hp, ammo: b.ammo }));
XT.placeAt = (id, x, y) => { const B = BUILDS.find(b => b.id === id), o = { kind: id, x, y, w: B.w, h: B.h, layer: 0, hp: buildHP(id), cd: 0, ht: 0 }; G.builds.push(o); buildGrid.add(o, x, y, x + B.w - 1, y + B.h - 1); return o; };
