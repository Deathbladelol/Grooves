// ================= the wider world: harder islands, three kinds of outpost, the temple under the Mangrove, and winter ice =================
const TIER = { home: 0, palm: 1, reef: 2, jungle: 3, frost: 4, iron: 5, light: 6 };
const tierAt = (x, y) => { const i = isleAt(x, y); return i > 0 ? TIER[ISLES[i].kind] : 0; };
{ const D = ['', 'Calm waters. A good first trip', 'Calm waters', 'Calm waters, dangerous land', 'Rough water: take a sailboat', 'Rough water: take a sailboat', 'Rough water: take a sailboat']; for (const s of ISLES.slice(1)) s.d += `. Danger ${TIER[s.kind]} of 6. ${D[TIER[s.kind]]}`; }
// each island's first cleared outpost holds something you can't get by luck
const GEAR = { palm: ['sc_dash', 'dash'], reef: ['bp_sail', 'sail'], jungle: ['trident'], frost: ['bp_bonfire', 'bonfire'], iron: ['bp_cannon', 'cannon'], light: ['staff'] };
function postGear(o) { const [id, k] = GEAR[o.kind], have = id.startsWith('sc_') ? G.abil[k] : id.startsWith('bp_') ? G.bps[k] : invCount(id); if (have || invCount(id)) { G.res.coins += 60; return '60 coins'; } give(id, 1); return iname(id) || WBY[id]?.n || id; }
var ROUGHT = 0;
function boatSpeed(p) { if (p.boat !== 'raft') return 1; let near = 9, d0 = 1e9; for (const s of ISLES.slice(1)) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < d0) { d0 = d; near = TIER[s.kind]; } } if (near < 4 || d0 > 1450) return 1; if (time - ROUGHT > 25) { ROUGHT = time; toast('Rough water. The raft can barely move. A sailboat would cut through this'); } return .45; }
// ---- outposts: a raiders' camp, a prison, and a watch post you can sneak into ----
const PKIND = ['camp', 'prison', 'watch'];
const postKind = o => PKIND[o.n % 3];
const prisoner = o => Object.keys(PPL).find(id => PPL[id].at === o.kind);
function postSpawned(o, zs) { if (postKind(o) !== 'watch') return; for (const z of zs) { z.shy = 1; z.lookA = rand() * 6.28; } toastOnce('watch', 'They haven\'t seen you. Stay out of their sight: a sneak attack does triple damage'); }
function toastOnce(k, t) { G.x.once = G.x.once || {}; if (G.x.once[k]) return; G.x.once[k] = 1; setTimeout(() => G && toast(t), 5200); }
const LOOKR = 58;
function shyAI(z, dt) { // stands guard, turning slowly; sees a cone in front and very little behind
  if (!z.shy || z.alert) return false; const p = G.p; z.lookA += Math.sin(time * .5 + (z.wob || 0)) * dt * .8; z.wob += 0; z.face = Math.cos(z.lookA) > 0 ? 1 : -1; if (p.layer !== z.layer) return true;
  const dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy), q = Math.abs(((Math.atan2(dy, dx) - z.lookA + 9.42478) % 6.28318) - 3.14159);
  if (d < 11 || (d < LOOKR * armHush() * (G.phase !== 'day' ? .7 : 1) && q < .6)) { for (const o of G.zs) if (o.shy && o.post === z.post) o.alert = 1; sfx(700, .15, 'square', .05, 300); dmgNum(z.x, z.y - 24, 1, '#ff5a4a'); toast('They\'ve seen you!'); G.x.sneakFail = z.post; return false; }
  return true;
}
function shyDraw(L) { for (const z of G.zs) if (z.shy && !z.alert && z.layer === G.p.layer && vis(z.x, z.y, 60)) L.push([-1e6, () => { const r = LOOKR * armHush() * (G.phase !== 'day' ? .7 : 1); ctx.fillStyle = 'rgba(255,220,110,.16)'; ctx.beginPath(); ctx.moveTo(z.x, z.y); ctx.arc(z.x, z.y, r, z.lookA - .6, z.lookA + .6); ctx.closePath(); ctx.fill(); }]); }
function postExtras(o) { // what else you get for clearing one; returns text for the banner
  const k = postKind(o); let t = ''; const first = POSTS.filter(q => q.i === o.i && postDone(q)).length === 1; if (first) t += ` You also found: ${postGear(o)}.`;
  if (k === 'prison') { const id = prisoner(o); if (id && !inCampP(id)) t += ` ${PPL[id].n} steps out of the cage.`; } if (k === 'watch' && G.x.sneakFail !== o.id) { G.res.coins += 40; gainXP(30); t += ' Nobody saw you coming: +40 coins.'; } return t;
}
const flagged = () => POSTS.filter(o => G.x.posts && G.x.posts[o.id] === 2);
const HFLAG = { x: O.x + 92, y: O.y + 198 };
function postContext() {
  const p = G.p; if (p.layer || p.boat) return null;
  for (const o of POSTS) { if (!postDone(o) || Math.hypot(p.x - o.x - 6, p.y - o.y - 2) > 14) continue;
    if (G.x.posts[o.id] === 2) return { t: 'Your flag: travel', fn: travelMenu }; const c = { wood: 10, stone: 5 };
    return { t: `Raise your flag (10 wood, 5 stone)`, fn: () => { if (!has(c)) return toast('You need 10 wood and 5 stone'); pay(c); G.x.posts[o.id] = 2; jingle(); gainXP(20); burst(o.x + 8, o.y - 18, '#ffd24a', 20, 40); banner('This outpost is yours', 'It sends supplies every morning, heals you by its fire, and you can travel between your flags.'); autosave(); } }; }
  if (flagged().length && Math.hypot(p.x - HFLAG.x, p.y - HFLAG.y) < 13) return { t: 'Home flag: travel', fn: travelMenu };
  return null;
}
function travelMenu() {
  if (G.zs.some(z => z.layer === 0 && Math.hypot(z.x - G.p.x, z.y - G.p.y) < 90)) return toast('Not with the dead this close'); if (G.x.trial) return toast('Not during a trial');
  const go = (x, y, n) => () => { if (G.phase === 'day') G.t = Math.min(G.dayLen - 12, G.t + 25); G.p.x = x; G.p.y = y; G.isle = -1; HAZ = []; for (const m of G.members) if (m.follow) { m.x = x - 8; m.y = y; } sfx(300, .4, 'triangle', .05, 200); toast(`You reach ${n}`); };
  say('Travel', 'Takes a little of the day', 'Your people know the way between the flags.', [...(Math.hypot(G.p.x - HFLAG.x, G.p.y - HFLAG.y) > 200 ? [['Home', go(HFLAG.x, HFLAG.y + 8, 'home')]] : []), ...flagged().filter(o => Math.hypot(G.p.x - o.x, G.p.y - o.y) > 200).map(o => [`${ISLES[o.i].name}: ${{ camp: 'raiders\' camp', prison: 'old prison', watch: 'watch post' }[postKind(o)]}`, go(o.x + 6, o.y + 12, ISLES[o.i].name)]), ['Stay here', null]], 'survivor');
}
function postDawn() { const F = flagged(); if (!F.length || coopGuest()) return; const got = {}; for (const o of F) { const nk = Object.keys(NODEX).find(k => NODEX[k].isle === o.kind), r = nk && Object.keys(NODEX[nk].give)[0]; got.coins = (got.coins || 0) + 4; if (r) got[r] = (got[r] || 0) + 1; } setTimeout(() => G && toast(`Your outposts sent ${gain(got)}`), 4200); }
var HEALT = 0;
function worldTick(dt) {
  const p = G.p; HEALT -= dt; if (HEALT <= 0) { HEALT = 7; if (!p.layer && p.hp < p.max && !G.x.dead && flagged().some(o => Math.hypot(p.x - o.x, p.y - o.y) < 40)) { p.hp++; dmgNum(p.x, p.y - 18, 1, '#7dff8a', '+'); } }
  iceTick(); templeTick();
}
function postDecor(o, L, done) {
  const k = postKind(o); if (k === 'prison') { const id = prisoner(o); L.push([o.y + 9, () => { if (!done && id) { o.fake = o.fake || { x: o.x + 14, y: o.y + 6 }; castDraw(o.fake, ROLES[PPL[id].role].spr, o.x + 14, o.y + 6); } const x = Math.round(o.x + 5), y = Math.round(o.y - 13); ctx.fillStyle = '#1a1224'; ctx.fillRect(x, y, 19, 2); ctx.fillRect(x, y + 20, 19, 2); for (let i = 0; i < 6; i++) { if (done && (i === 2 || i === 3)) continue; ctx.fillStyle = '#1a1224'; ctx.fillRect(x + i * 3.5 | 0, y, 2, 21); ctx.fillStyle = '#9a94a8'; ctx.fillRect(x + i * 3.5 | 0, y + 1, 1, 19); } }]); }
  if (k === 'watch') L.push([o.y + 4, () => at('watchtower', o.x + 9, o.y - 24)]);
}
// ---- the temple of the lamp, under the Mangrove ----
const TW = 26, TH = 18; let TEMP = null;
function templeGen() { const s = ISLES.find(q => q.kind === 'jungle'), sx = s.bc.x + 74, sy = s.bc.y + 40; let x = sx, y = sy; for (let k = 0; k < 600; k++) { const a = hash(k, 91) * 6.283, d = 60 + k * .6, X = Math.round(s.bc.x + Math.cos(a) * d), Y = Math.round(s.bc.y + Math.sin(a) * d); if ([[0, 0], [-12, 0], [12, 0], [0, -10], [0, 12]].every(([p, q]) => tAt(X + p, Y + q) >= 4)) { x = X; y = Y; break; } }
  for (let i = NODES0.length - 1; i >= 0; i--) if (Math.abs(NODES0[i].x - x) < 26 && Math.abs(NODES0[i].y - y) < 28) NODES0.splice(i, 1);
  const tx = Math.max(16, Math.min(CW - 17, Math.floor(x / CS / CT))), ty = Math.max(12, Math.min(CH - 13, Math.floor(y / CS / CT))); TEMP = { x, y, tx, ty, cx: tx * CT, cy: ty * CT, ex: tx * CT, ey: (ty + TH / 2 - 2) * CT };
  for (let j = -TH / 2 - 1; j <= TH / 2; j++) for (let i = -TW / 2 - 1; i <= TW / 2; i++) { const e = i < -TW / 2 + 1 || i > TW / 2 - 2 || j < -TH / 2 + 1 || j > TH / 2 - 2, c = (Math.abs(i) === 6 || Math.abs(i) === 7) && (Math.abs(j) === 4); const n = (ty + j) * CW + tx + i; CAVE[n] = CAVE0[n] = e ? 4 : c ? 4 : 0; } }
const templeReady = () => litCount() >= 3 || G.x.templeOpen;
function templeOpen() { if (G.x.templeOpen) return; G.x.templeOpen = 1; setTimeout(() => G && banner('A door opens under the Mangrove', 'Three lights were enough. The stair is marked on your map.'), 1500); }
var WARD = null;
function templeContext() {
  const p = G.p; if (!TEMP) return null;
  if (!p.layer && !p.boat && Math.hypot(p.x - TEMP.x, p.y - TEMP.y) < 14) return templeReady() ? { t: 'Go down the old stair', fn: () => { p.layer = 1; p.x = TEMP.ex; p.y = TEMP.ey - 4; for (const m of G.members) if (m.follow) m.aboard = 1; reveal(); sfx(120, .8, 'sine', .06, -40); if (!G.x.templeDone) banner('The Temple of the Lamp', 'A cold light burns in the middle of the room. Something is standing next to it.'); } } : { t: 'A sealed stone door', fn: () => toast('Carved into the stone: when enough beacons burn. Three might do it') };
  if (p.layer === 1 && Math.hypot(p.x - TEMP.ex, p.y - TEMP.ey - 2) < 9) return { t: 'Climb the stair', fn: () => { p.layer = 0; p.x = TEMP.x; p.y = TEMP.y + 14; } };
  if (p.layer === 1 && G.x.templeDone === 1 && Math.hypot(p.x - TEMP.cx, p.y - TEMP.cy) < 15) return { t: 'Break the cold lamp', fn: () => { G.x.templeDone = 2; if (coopGuest()) evPush('lp'); G.shake = .6; burst(TEMP.cx, TEMP.cy - 8, '#cfe8ff', 40, 70); gain({ moon: 3, coins: 80 }); gainXP(80); jingle(); banner('The cold lamp goes out', 'Far away, the Mother of Lanterns stumbles. You take three moonstones from the ashes. The workshop can use them.'); autosave(); } };
  return null;
}
function templeTick() { const p = G.p; if (!TEMP || p.layer !== 1 || G.x.templeDone || coopGuest()) { if (WARD && p.layer !== 1) { G.zs = G.zs.filter(z => z !== WARD); if (G.x.boss === WARD) G.x.boss = null; WARD = null; } return; }
  const near = Math.hypot(p.x - TEMP.cx, p.y - TEMP.cy) < 62; if (near && !WARD) { WARD = addZombie('warden', TEMP.cx, TEMP.cy - 20, false, 1, false); WARD.boss = true; WARD.trial = 1; WARD.kbm = .08; WARD.hp = WARD.max = 95 + G.day * 3; G.x.boss = WARD; choirHum(); } }
function wardenDown() { WARD = null; HAZ = []; ORBS = []; G.x.templeDone = 1; banner('The Warden falls', 'Nothing stands between you and the lamp now.'); }
function templeDraw(L) { if (!TEMP || !vis(TEMP.x, TEMP.y, 40)) return; const op = templeReady(); L.push([TEMP.y - 4, () => { const x = Math.round(TEMP.x), y = Math.round(TEMP.y); if (wPivot(op ? 'templeopen' : 'templeshut', x, y - 4)) return; ctx.fillStyle = '#1a1224'; ctx.fillRect(x - 13, y - 17, 26, 20); ctx.fillStyle = '#7c7788'; ctx.fillRect(x - 12, y - 16, 24, 18); ctx.fillStyle = '#9a94a8'; ctx.fillRect(x - 12, y - 16, 24, 3); ctx.fillStyle = '#1a1224'; ctx.fillRect(x - 7, y - 11, 14, 13); if (op) { for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#5d5868', '#4a4555', '#363142', '#241f30'][i]; ctx.fillRect(x - 6, y - 1 - i * 3, 12, 3); } } else { ctx.fillStyle = '#5d5868'; ctx.fillRect(x - 6, y - 10, 12, 12); ctx.fillStyle = '#cfe8ff'; ctx.fillRect(x - 1, y - 7, 2, 5); ctx.fillRect(x - 3, y - 5, 6, 1); } }]); }
function templeCave(L) { if (!TEMP || !vis(TEMP.cx, TEMP.cy, 130)) return; const { cx, cy } = TEMP; L.push([-1e6, () => { for (let r = 3; r > 0; r--) { ctx.strokeStyle = `rgba(190,220,255,${.12 * r})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, cy, r * 17, r * 13, 0, 0, 6.29); ctx.stroke(); } for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#8d8a99', '#75717f', '#5d5868', '#454050'][i]; ctx.fillRect(TEMP.ex - 8, TEMP.ey + 6 - i * 3, 16, 3); } }]);
  L.push([cy - 1, () => wPivot('altar', cx, cy)]);
  if (G.x.templeDone !== 2) L.push([cy, () => { if (WART && WART.moonstone) { const b = Math.sin(time * 2); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy - 13, 26 + b * 2, [[0, 'rgba(190,225,255,.8)'], [.35, 'rgba(120,180,255,.35)'], [1, 'rgba(90,140,255,0)']]); ctx.restore(); wPivot('moonstone', cx, cy - 9 + b * .8); return; } ctx.fillStyle = '#1a1224'; ctx.fillRect(cx - 5, cy - 5, 10, 7); ctx.fillStyle = '#8d8a99'; ctx.fillRect(cx - 4, cy - 4, 8, 5); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy - 11, 24 + Math.sin(time * 2) * 2, [[0, 'rgba(210,235,255,.95)'], [.3, 'rgba(130,190,255,.45)'], [1, 'rgba(90,140,255,0)']]); ctx.restore(); ctx.fillStyle = '#1a1224'; ctx.fillRect(cx - 4, cy - 16, 8, 11); ctx.fillStyle = '#eaf6ff'; ctx.fillRect(cx - 3, cy - 14, 6, 8); }]); }
function templeLights(l) { if (TEMP && Math.hypot(G.p.x - TEMP.cx, G.p.y - TEMP.cy) < 160) { l.push([TEMP.cx, TEMP.cy - 8 - (llOn() ? 34 : 0), G.x.templeDone === 2 ? 30 : 105, undefined, 46, 'frost'], [TEMP.ex, TEMP.ey, 34, undefined, 20, 'sky']); } for (const o of ORBS) if (o.layer === 1) l.push([o.x, o.y, 16, undefined, 8, 'ghost']); }
// ---- moonstone: cave crystals and the temple; a fourth weapon level ----
{ const c = pat(['..ww..', '.wccw.', 'wcWWcw', 'wcWccw', '.wccw.', '..ww..'].map(r => r.replace(/W/g, 'w'))); ITEMDEF.moon = { n: 'Moonstone', d: 'Cold and faintly singing. The workshop sets it into a weapon for its fourth level', ic: c.toDataURL() }; IC.moon = ITEMDEF.moon.ic; RNAME.moon = 'moonstone'; WUP[4] = { coins: 200, moon: 3 }; }
// ---- winter: the sea freezes and you can walk to the islands ----
const iced = () => !!G && seasonK() === 'winter';
var ICEW = null;
function iceTick() { const p = G.p, on = iced(); if (ICEW === null) ICEW = on; if (on !== ICEW) { ICEW = on; if (on) { banner('The sea has frozen', 'You can walk across the ice to the islands until spring. So can they.'); } else toast('The ice is breaking up'); }
  if (on && p.boat) { p.boat = 0; toast('The boat is stuck in the ice. You climb out and walk'); }
  if (!on && !p.layer && !p.boat && !G.x.dead && tAt(p.x, p.y) < 3 && !dockAt(p.x, p.y)) { let best = null; for (let r = 6; r < 1500 && !best; r += 12) for (let i = 0; i < 24; i++) { const x = p.x + Math.cos(i / 24 * 6.283) * r, y = p.y + Math.sin(i / 24 * 6.283) * r; if (tAt(x, y) >= 4 && !blockedSurface(x, y, { x, y })) { best = [x, y]; break; } } if (best) { p.x = best[0]; p.y = best[1]; p.hp = Math.max(1, p.hp - 1); toast('The ice broke under you! You drag yourself ashore, freezing'); } } }
let ICET = null; function iceTex() { if (!ICET && TEX.grass_winter) { ICET = [tex32(tintTex(TEX.water, '#8fbdd9', '#c4e2f0')), tex32(tintTex(TEX.shallow || TEX.water, '#a9d0e4', '#dcf0f8'))]; } return ICET; }
XT.world2 = { temple: () => TEMP, tier: tierAt, kind: o => postKind(o), travel: travelMenu, iced, ctx: () => context().t, act: () => context().fn(), haz: () => HAZ.length, orbs: () => ORBS.length, member: () => G.members.map(m => ({ n: m.name, cid: m.cid, lv: m.lv, follow: m.follow, post: m.post })) };
