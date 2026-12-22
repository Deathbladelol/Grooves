// ================= co-op: your friend sees the story too =================
// The host sends small numbers and short keys, never text to show. The guest looks everything up in its own copy of the story.
const ENDK = ['', 'leave', 'stay', 'join'], EVK = ['wreck', 'flare', 'scout', 'raid'], SPRK = Object.keys(ROLES).map(r => ROLES[r].spr).concat(['trader', 'hurt', 'elder', 'survivor', 'minnow']);
const i16 = (v, hi) => Math.round(num(v, 0, hi));
function storySend(o) {
  const x = G.x, bits = (list, f) => list.reduce((a, k, i) => a | (f(k) ? 1 << i : 0), 0);
  o.s = [bits(ISLES, s => x.beacons[ISLES.indexOf(s)]), x.templeOpen ? 1 : 0, x.templeDone || 0, x.fin ? 1 : 0, Math.max(0, ENDK.indexOf(x.ending || '')), x.won ? 1 : 0, x.wonWas ? 1 : 0, HB.map(b => (x.harb || {})[b.id] || 0).join(''), bits(CHAPO, k => (x.logs || {})[k]), x.signal ? 1 : 0, bits(PRIZES, q => prize(q.id)), x.vtale || 0, x.final ? 1 : 0, tagsOf().length];
  o.v = dayN().filter(e => !e.st && e.k !== 'raid').slice(0, 5).map(e => [e.id, EVK.indexOf(e.k), Math.round(e.x), Math.round(e.y), e.seen ? 1 : 0, Math.round(e.t || 0)]);
  o.q = o.n2 = o.hz = o.ob = []; o.k = null; // every message says everything: a room keeps old values that are left out
  if (!REM) return; const nr = q => Math.abs(q.x - REM.x) < 280 && Math.abs(q.y - REM.y) < 220;
  const P = []; meetSend(P, o); for (const e of dayN()) if (e.live && !e.st) P.push([e.live, ROLES[e.live.role].spr]); const q = x.qst; if (q && !q.aboard) P.push([q, ROLES[q.role]?.spr || 'farmer']); o.q = P.filter(([h]) => nr(h)).slice(0, 4).map(([h, spr]) => [Math.max(0, SPRK.indexOf(spr)), Math.round(h.x), Math.round(h.y), Math.ceil(h.hp), h.max, h.face, h.fid || (h.fid = ++COOP.nid)]);
  if (q) o.k = [Math.round(q.st ? q.to[0] : q.x), Math.round(q.st ? q.to[1] : q.y)];
  o.n2 = G.npcs.filter(nr).slice(0, 7).map(n => [n.nid || (n.nid = ++COOP.nid), Math.max(0, SPRK.indexOf(n.spr)), Math.round(n.x), Math.round(n.y), n.kind === 'recruit' ? 1 : 0, cleanName(n.name), n.cid || 0]);
  const hz = HAZ.filter(h => h.layer === REM.layer && nr(h)).slice(0, 10).map(h => [h.hid || (h.hid = ++COOP.nid), Math.round(h.x), Math.round(h.y), h.r, Math.round(h.dur * 10), Math.round(h.t * 10), h.dmg]); o.hz = hz;
  const ob = ORBS.filter(b => b.layer === REM.layer && nr(b)).slice(0, 8).map(b => [Math.round(b.x), Math.round(b.y)]); o.ob = ob;
}
// a room message may hold 4 KB. When the island is busy, the longest lists lose their last (furthest, least hurt) entries first
const COOPMAX = 3900, sizeOf = s => /[^\x00-\x7f]/.test(s) ? new TextEncoder().encode(s).length : s.length;
const FITS = [['z', 10], ['wl', 10], ['an', 4], ['m', 4], ['n2', 3], ['hz', 4], ['ob', 3], ['bg', 3], ['wk', 2], ['ev', 12]];
function coopFit(o) {
  let n = sizeOf(JSON.stringify(o)); if (n <= COOPMAX) return o;
  for (const floor of [1, 0]) for (let i = 0; i < 40 && n > COOPMAX; i++) {
    let best = null, bl = 0; for (const [k, min] of FITS) { const a = o[k]; if (!Array.isArray(a) || a.length <= (floor ? min : k === 'ev' ? 12 : 0)) continue; const l = JSON.stringify(a).length; if (l > bl) { bl = l; best = k; } }
    if (!best) break; const a = o[best], m = Math.floor(a.length * .75); o[best] = best === 'ev' ? a.slice(-Math.max(12, m)) : a.slice(0, m); n = sizeOf(JSON.stringify(o));
  }
  return o;
}
// a message from the other game: numbers stay in range, words stay short
const evClean = e => e.slice(0, 12).map((v, i) => typeof v === 'number' ? num(v, i ? -1e7 : 0, i ? 1e7 : 1e12) : typeof v === 'string' ? (Math.abs(+v) === Infinity ? '' : v.slice(0, 40)) : v);
const own = (T, k) => typeof k === 'string' && Object.hasOwn(T, k) ? T[k] : null, onMap = (x, y) => typeof x === 'number' && typeof y === 'number' && x > 0 && y > 0 && x < WW && y < WH;
const zFlags = z => (z.boss ? 1 : 0) | (z.elite ? 2 : 0) | (z.sc < 1 ? 4 : 0) | (z.asleep ? 8 : 0) | (z.scout ? 16 : 0);
function zFlagsIn(z, a) { const f = i16(a[8], 31); z.boss = !!(f & 1); z.elite = f & 2 ? 1 : 0; z.sc = f & 4 ? .62 : 0; z.asleep = f & 8 ? 1 : 0; z.scout = f & 16 ? 1 : 0; z.crew = a[9] ? Math.min(CREW.length - 1, i16(a[9], 99) - 1) : null; }
var GQ = [], GEV = [], GK = null, GHZ = new Set(), GDAY = 0;
function storyMirror(pr) {
  if (GDAY !== G.day) { if (GDAY && G.day === GDAY + 1) for (const n of G.nodes) if (n.hp <= 0 && !PERMA[n.k] && rand() < .6) n.hp = n.max; GDAY = G.day; } // berries and grass grow back for a friend too
  const x = G.x, s = pr.s; x.boss = G.zs.find(z => z.boss && z.hp > 0) || null;
  if (Array.isArray(s)) { const b = i16(s[0], 255); x.beacons = {}; for (let i = 1; i < ISLES.length; i++) if (b & (1 << i)) x.beacons[i] = 1; x.templeOpen = s[1] ? 1 : 0; x.templeDone = i16(s[2], 2); x.fin = s[3] ? 1 : 0; x.ending = ENDK[i16(s[4], 3)] || 0; x.won = s[5] ? 1 : 0; x.wonWas = s[6] ? 1 : 0; const h = String(s[7] || ''); x.harb = {}; HB.forEach((q, i) => { const v = i16(h[i], 2); if (v) x.harb[q.id] = v; });
    const l = i16(s[8], 63); x.logs = x.logs || {}; CHAPO.forEach((k, i) => { if (l & (1 << i)) x.logs[k] = 1; }); x.signal = s[9] ? 1 : 0; const z = i16(s[10], 1023); x.prize = {}; PRIZES.forEach((q, i) => { if (z & (1 << i)) x.prize[q.id] = 1; }); x.vtale = i16(s[11], VTALE.length); x.final = s[12] ? 1 : 0; const n = i16(s[13], CREW.length); if (tagsOf().length !== n) x.tags = Array.from({ length: n }, () => G.day); x.aftSeen = 1; }
  if (Array.isArray(pr.v)) { const D = x.dev && x.dev.d === G.day ? x.dev : (x.dev = { d: G.day, plan: [], ev: [] }), old = D.ev; D.ev = pr.v.filter(Array.isArray).slice(0, 5).map(a => ({ id: i16(a[0], 1e6), k: EVK[i16(a[1], 3)], x: num(a[2], 0, WW), y: num(a[3], 0, WH), seen: a[4] ? 1 : 0, t: num(a[5], 0, 200), st: old.find(e => e.id === +a[0])?.mine ? 1 : 0, mine: old.find(e => e.id === +a[0])?.mine })); }
  GQ = Array.isArray(pr.q) ? pr.q.filter(Array.isArray).slice(0, 4).map(a => { const id = i16(a[6], 1e9), o = GQ.find(q => q.id === id && Math.hypot(q.x - num(a[1], 0, WW), q.y - num(a[2], 0, WH)) < 120) || { id, x: num(a[1], 0, WW), y: num(a[2], 0, WH) }; o.tx = num(a[1], 0, WW); o.ty = num(a[2], 0, WH); o.spr = SPRK[i16(a[0], SPRK.length - 1)]; o.hp = num(a[3], 0, 99); o.max = num(a[4], 1, 99, 10); o.face = a[5] < 0 ? -1 : 1; return o; }) : [];
  GK = Array.isArray(pr.k) ? [num(pr.k[0], 0, WW), num(pr.k[1], 0, WH)] : null;
  if (Array.isArray(pr.n2)) G.npcs = pr.n2.filter(Array.isArray).slice(0, 7).map(a => { const id = i16(a[0], 1e9), o = G.npcs.find(n => n.nid === id) || {}, cid = own(PPL, a[6]) ? a[6] : 0; return Object.assign(o, { nid: id, kind: 'friend', rec: a[4] ? 1 : 0, spr: SPRK[i16(a[1], SPRK.length - 1)], x: num(a[2], 0, WW), y: num(a[3], 0, WH), name: cid ? PPL[cid].n : cleanName(a[5]), cid, face: o.face || 1, wa: -1, wt: 1e9 }); });
  if (Array.isArray(pr.hz)) for (const a of pr.hz.slice(0, 10)) { if (!Array.isArray(a) || GHZ.has(+a[0])) continue; if (GHZ.size > 200) GHZ = new Set([...GHZ].slice(-60)); GHZ.add(+a[0]); HAZ.push({ x: num(a[1], 0, WW), y: num(a[2], 0, WH), r: num(a[3], 4, 60), dur: num(a[4], 1, 60) / 10, t: num(a[5], 0, 60) / 10, layer: G.p.layer, dmg: num(a[6], 0, 3) }); }
  ORBS = Array.isArray(pr.ob) ? pr.ob.filter(Array.isArray).slice(0, 8).map(a => ({ x: num(a[0], 0, WW), y: num(a[1], 0, WH), t: 0, a: 0, layer: G.p.layer, ghost: 1 })) : [];
  if (Array.isArray(pr.m)) pr.m.filter(Array.isArray).forEach((a, i) => { const m = G.members[i]; if (m) { m.cid = own(PPL, a[5]) ? a[5] : 0; m.name = m.cid ? PPL[m.cid].n : cleanName(a[6]); } });
}
function friendsMove(dt) { const k = Math.min(1, dt * 12); for (const o of GQ) { const mx = o.tx - o.x; o.x += mx * k; o.y += (o.ty - o.y) * k; o.moving = Math.abs(mx) + Math.abs(o.ty - o.y) > .3 ? (o.moving || 0) + dt : 0; } }
const friendsDraw = L => { if (coopGuest()) for (const o of GQ) if (vis(o.x, o.y)) L.push([o.y, () => { drawPerson(o, o.spr, o.x, o.y); lifeBar(o); }]); };
const friendsTop = () => { if (coopGuest() && GK && !G.p.layer && !G.build) edgeArrow(GK[0], GK[1] - 10, '#ff8fd0', true); };
// what a guest can say to the people of the island
function friendTalk(n) {
  const P = PPL[n.cid]; if (n.rec) return say(n.name, P ? 'Looking for a camp' : 'Wants to join', `"${P ? P.line : 'Is there room by your fire?'}"`, [['Come to the camp with us', () => { evPush('nv', n.nid); toast(`You wave ${n.name} over`); }], ['Not now', null]], n.spr);
  say(n.name, 'Islander', n.spr === 'trader' ? '"I keep one ledger, and your friend\'s name is on it. Send them over."' : '"Your friend and I have some business. Tell them I am still waiting."', [['I will', null]], n.spr);
}
// a friend can hunt, but the herd and the troughs belong to the host: no food lost, no eggs taken twice
function guestFarm() {
  const p = G.p; if (G.zs.some(z => !z.layer && z.hp > 0 && !z.asleep && Math.hypot(z.x - p.x, z.y - p.y) < 30)) return null;
  const w = nearest(WILD, p.x, p.y, 17, o => [o.x, o.y], o => o.mode === 'wild'); if (w) return { t: `Hunt the ${kidOr(w)}`, fn: attack };
  return penAt(p.x, p.y + 4, 20) || farmBuildContext(p) ? { t: 'This farm is your friend\'s', fn: () => toast('Your friend looks after this farm. You can hunt, and guard it at night') } : null;
}
// what works on a friend's island. Anything that would be paid for here and lost at home is left to the host
const HOSTS = (t, d) => ({ t, fn: () => toast(d) });
function guestHere() {
  const p = G.p; if (p.layer !== 0 || p.boat) return null; const at2 = (o, r) => o && Math.hypot(p.x - o.x, p.y - o.y - 3) < r;
  for (let i = 1; i < ISLES.length; i++) if (at2(ISLES[i].bc, 16)) return G.x.beacons[i] ? HOSTS(`${ISLES[i].name} beacon: lit`, PERK[ISLES[i].kind]) : HOSTS('The beacon is dark', 'Your friend has to light this one. Stand with them when they do');
  const c = dogContext() || guestFarm() || cookContext(); if (c) return c;
  if (at2(BOARD, 13)) return HOSTS('Job board', 'These jobs are for your friend. Yours are waiting at home');
  if (at2(STASH, 13)) return HOSTS('Camp stash', 'This is your friend\'s stash. Yours is waiting at home');
  if (at2(WORK, 17)) return HOSTS('Workshop', 'Work on your weapons at your own camp, so the upgrade stays yours');
  if (at2(PYRE, 16) && !G.x.won && (litCount() > 0 || G.x.signal)) return HOSTS('The signal fire', 'Your friend lights this one. Be here when they do');
  return null;
}
function guestMember(m) { const P = PPL[m.cid]; say(m.name, ROLES[m.role].d.split(':')[0] + ' · ' + crDoing(m), P ? P.s[(G.day + m.name.length) % P.s.length] : 'You are the captain\'s friend. Good. They could use one.', [['Take care', null]], ROLES[m.role].spr); }
// story moments: the host sends the key, both games tell it
function storyTell(k, ...a) { evPush('st', k, ...a); }
function storyApply(e) {
  const t = e[1], host = COOP.role === 'host';
  if (!host && t === 'st') { const k = e[2], a = e[3];
    if (k === 'beacon' && own(CHAP, a)) { const n = Math.max(1, litCount()); tellSoon(n >= 6 ? 'The Mother of Lanterns' : 'A letter, tied to the beacon', 'It wasn\'t there a moment ago', [CHAP[a].end, `"${LETTERS[Math.min(6, n)]}"`], 'mask'); }
    if (k === 'fin') tellSoon('The Mother of Lanterns', 'She stands on the beach', ['She is smaller than you expected. The lantern in her hand lights nothing around it. Your friend is talking to her. She is listening.'], 'mask');
    if (k === 'end' && own(ENDS_, a)) tellSoon(ENDS_[a][0], 'How it ended', ENDS_[a][1], a === 'join' ? 'mask' : 'survivor');
    if (k === 'built') { const b = HB.find(q => q.id === a); if (b) banner(`${b.n} rebuilt`, b.d); }
    if (k === 'full') toast(`No free bed for ${a ? cleanName(a) : 'them'}. The camp needs another tent`);
    return true; }
  if (!host) return false;
  if (t === 'nv') { const n = G.npcs.find(q => q.nid === +e[2]); if (n && n.kind === 'recruit' && beds() <= G.members.length) storyTell('full', cleanName(n.name)); else if (n && n.kind === 'recruit') { G.npcs.splice(G.npcs.indexOf(n), 1); if (n.cid) pOf(n.cid).in = 1; G.members.push({ name: n.name, role: n.role, cid: n.cid, x: n.x, y: n.y, hp: 4, max: 4, cd: 0, face: 1, infected: n.infected, tx: FIRE.x, ty: FIRE.y, wt: 0, lv: 1, xp: 0 }); toast(`${n.name} joins your camp, thanks to your friend`); jingle(); autosave(); } return true; }
  if (t === 'dw') { const E = dayN().find(q => q.id === +e[2] && q.k === 'wreck' && !q.st); if (E) { E.st = 1; toast('Your friend searched the lifeboat'); } return true; }
  if (t === 'hb') { const b = HB.find(q => q.id === e[2]); if (b && harborSt()[b.id] !== 1) { toast(`Your friend paid for it: ${b.n}`); harborBuilt(b, harborSt()[b.id] === 2); } return true; }
  if (t === 'lg') { const k = CHAPO.includes(e[2]) ? e[2] : null; if (k && !logs()[k]) { logs()[k] = 1; toast('Your friend read a keeper\'s log. It is in your journal'); } return true; }
  if (t === 'lp') { if (G.x.templeDone === 1 && REM && REM.layer === 1 && Math.hypot(REM.x - TEMP.cx, REM.y - TEMP.cy) < 40) { G.x.templeDone = 2; banner('The cold lamp goes out', 'Your friend broke it. Far away, the Mother of Lanterns stumbles.'); jingle(); autosave(); } return true; }
  return false;
}
XT.coopStory = { send: () => { const o = {}; storySend(o); return o; }, mirror: storyMirror, apply: storyApply, gq: () => GQ, npcs: () => G.npcs, fit: coopFit, home: () => homeSave(), live: () => COOP.named && COOP.named.peers().find(q => q.isMe)?.presence, push: (...a) => evPush(...a), rem: () => REM, haz: () => HAZ };
