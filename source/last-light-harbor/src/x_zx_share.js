// ================= co-op: what both players share =================
// Armour, the pony and the boat you are in travel as short codes. Bags belong to the host: a friend sees them, asks for one and gets
// what was in it, so nothing is ever picked up twice. Holes, mined cave walls and dug-up treasure are told both ways. The weather is the host's.
// Everything that arrives is checked like the rest of co-op: known names only, numbers in range.
var SHLOOK = null, SHAL = { key: '', sheets: {} }, SHWX = null, BAGN = 0, BAGT = 0, FARB = 3;
const SHSET = Object.keys(ALK), SHWK = Object.keys(WX);
const isItem = id => !!(own(ITEMDEF, id) || own(WBY, id) || own(RNAME, id) || typeof id === 'string' && TOOLS.some(t => t.id === id)) && id !== 'coins';
// ---- what you wear and ride ----
const shWear = () => { const l = armLook(); return [l.head, l.body, l.feet].map(s => (SHSET.indexOf(s) + 1).toString(36)).join(''); };
const shRide = p => p.ride ? (BKEYS.indexOf(p.ride.k) + 1) * 2 + (p.ride.v ? 1 : 0) : 0;
const shBoat = p => p.boat ? p.boat === 'raft' ? 1 : 2 : 0;
function shMate(R, q) {
  const c = typeof q[10] === 'string' ? q[10] : '', set = i => SHSET[parseInt(c[i], 36) - 1] || null, l = { head: set(0), body: set(1), feet: set(2) };
  R.look = l.head || l.body || l.feet ? l : null; R.boat = i16(q[5], 2); R.lamp = i16(q[12], 2);
  const r = i16(q[11], 99), k = BKEYS[(r >> 1) - 1]; R.ride = k === 'pony' && !R.boat && !R.layer ? { k, v: r & 1 && RAN[k].col.length > 1 ? 1 : 0 } : null;
}
function shRider(R, fx, fy) {
  const row = v2row(R, fx, fy), k = sheetOf(R.ride), go = R.mv > 0, up = 9.5 + (go ? Math.abs(Math.sin(time * 11)) * .8 : 0), f = go ? 2 + Math.floor(time * 12) % 4 : Math.floor(time * 1.6) % 2;
  const pony = () => v2draw(k, f, row, R.x, R.y), rider = () => { ctx.save(); ctx.beginPath(); ctx.rect(R.x - 40, R.y - 80, 80, 80 - 11.5); ctx.clip(); drawHero(R, R.y - up, { mate: true, fx, fy, moving: 0, noShadow: true }); ctx.restore(); };
  v2shadow(R.x, R.y, 8, 2.6, .3); if (row === 0 || row === 1 || row === 7) { rider(); pony(); } else { pony(); rider(); }
}
// ---- the host's side of every message ----
function shareSend(o) {
  const w = wxState(); o.w = [SHWK.indexOf(w.k), SHWK.indexOf(w.tk), Math.round(w.amt * 100), w.dir < 0 ? -1 : 1, Math.round((w.wet || 0) * 100)]; o.bg = []; if (!REM) return;
  const d = b => Math.hypot(b.x - REM.x, b.y - REM.y);
  o.bg = G.bags.filter(b => b.items.length && b.layer === REM.layer && Math.abs(b.x - REM.x) < 280 && Math.abs(b.y - REM.y) < 220).sort((a, b) => d(a) - d(b)).slice(0, 10).map(b => [b.bid || (b.bid = ++BAGN), Math.round(b.x), Math.round(b.y), (b.layer ? 1 : 0) | (b.grave ? 2 : 0)]);
}
function shareMirror(pr) {
  if (Array.isArray(pr.bg)) G.bags = pr.bg.filter(a => Array.isArray(a) && onMap(a[1], a[2])).slice(0, 10).map(a => ({ bid: i16(a[0], 1e9), x: a[1], y: a[2], layer: a[3] & 1, grave: !!(a[3] & 2), items: [] }));
}
// ---- bags ----
const bagShared = () => coopGuest() && COOP.mp && Array.isArray(COOP.mp.bg); // an older host does not share them
function bagTell(t, x, y, l, items) { const L = items.filter(i => i && i.n > 0); for (let i = 0; i < L.length; i += 3) evPush(t, Math.round(x), Math.round(y), l ? 1 : 0, ...L.slice(i, i + 3).flatMap(q => [q.id, q.n])); }
function bagAway(items) { if (!bagShared()) return false; const p = G.p; bagTell('bd', p.x, p.y + 3, p.layer, items); return true; }
function bagAsk(bg) { if (!bagShared() || !bg.bid) return false; if (time - BAGT > .6 || time < BAGT) { BAGT = time; evPush('bp', bg.bid); sfx(520, .1, 'square', .04, 150); } return true; }
function bagGone(bg) { if (!bg.grave || !G.x.grave) return; G.x.grave = 0; if (COOP.role === 'host') evPush('gg'); }
const bagItems = (e, i) => { const L = []; for (; i + 1 < e.length; i += 2) if (isItem(e[i])) { const n = i16(e[i + 1], 999); if (n > 0) L.push({ id: e[i], n }); } return L; };
// ---- holes and cave walls ----
const holeSpot = (hx, hy) => [Math.max(2, Math.min(CW - 3, Math.floor(hx / CS / CT))), Math.max(2, Math.min(CH - 3, Math.floor(hy / CS / CT)))];
function holeHere(hx, hy) {
  if (G.holes.some(h => h.x === hx && h.y === hy)) return false; const [tx, ty] = holeSpot(hx, hy);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) CAVE[(ty + j) * CW + tx + i] = 0; G.holes.push({ x: hx, y: hy, cx: tx * CT + 4, cy: ty * CT + 6 }); return true;
}
const coopHole = (x, y) => { if (COOP.role) evPush('ho', x, y); }, coopMine = i => { if (COOP.role) evPush('cm', i); }, coopDug = t => { if (COOP.role) evPush('tr', Math.round(t.x), Math.round(t.y)); };
const remNear = (x, y, r) => !!REM && Math.hypot(x - (REM.tx ?? REM.x), y - (REM.ty ?? REM.y)) < r;
// ---- weather ----
const wxShared = () => coopGuest() && COOP.mp && Array.isArray(COOP.mp.w);
function wxFollow(w) {
  const a = COOP.mp.w, k = SHWK[i16(a[0], SHWK.length - 1)], was = w.k; w.k = k; w.tk = SHWK[i16(a[1], SHWK.length - 1)]; w.amt = num(a[2], 0, 100) / 100; w.dir = a[3] < 0 ? -1 : 1; w.wet = num(a[4], 0, 100) / 100; w.T = 99; w.then = null;
  if (k !== was && SHWX === G) wxAnnounce(k, was); SHWX = G;
}
// the host is in a cave: a storm still flashes far away for a friend above
function wxFarBolt(dt, o) { if (!o.bolt || G.p.layer || !REM || !REM.layer) return; if ((FARB -= dt) <= 0) { FARB = 5 + rand() * 9; strike([G.p.x, G.p.y, 1]); } }
const coopBolt = (x, y, far) => { if (COOP.role === 'host') evPush('lt', Math.round(x), Math.round(y), far ? 1 : 0); };
// ---- webs of the brood mother ----
const webFan = (x, y, a) => { for (let i = -1; i <= 1; i++) WEBS.push({ x, y, vx: Math.cos(a + i * .3) * 80, vy: Math.sin(a + i * .3) * 80, t: 0, g: G }); };
// ---- what arrives ----
function shareApply(e) {
  const t = e[1], host = COOP.role === 'host', x = e[2], y = e[3], p = G.p;
  if (t === 'ho') { const X = Math.round(x), Y = Math.round(y); if (!onMap(X, Y) || host && (!remNear(X, Y, 90) && !REM?.layer || tAt(X, Y - 4) < 4 || X > CAMP.x0 && X < CAMP.x1 && Y - 4 > CAMP.y0 && Y - 4 < CAMP.y1)) return true;
    if (holeHere(X, Y)) { if (!p.layer && vis(X, Y, 20)) { fxAdd('dirt', X, Y) || burst(X, Y, '#8a4e2b', 14, 30); sfx(120, .25, 'sawtooth', .04, -40); } toast(`${cleanName(COOP.mp?.n)} dug a hole into the caves`); if (host) autosave(); } return true; }
  if (t === 'cm') { const i = i16(x, CAVE.length - 1), tx = i % CW, ty = i / CW | 0, v = CAVE[i]; if (!(v >= 1 && v <= 3) || host && !remNear(tx * CT + 4, ty * CT + 4, 60)) return true;
    if (p.layer && vis(tx * CT, ty * CT)) { fxMine(tx, ty, v, true) || burst(tx * CT + 4, ty * CT + 4, '#8d8a99', 5, 22); sfx(200, .06, 'square', .03); } CAVE[i] = 0; (G.x.mined = G.x.mined || []).push(i); return true; }
  if (t === 'tr') { const i = G.treasures.findIndex(q => Math.round(q.x) === x && Math.round(q.y) === y); if (i >= 0) { G.treasures.splice(i, 1); toast(`${cleanName(COOP.mp?.n)} dug up the buried treasure`); if (host) autosave(); } return true; }
  if (host && t === 'bd') { const L = bagItems(e, 5), l = e[4] ? 1 : 0; if (!L.length || !onMap(x, y) || !remNear(x, y, 90)) return true; const b = G.bags.find(b => b.layer === l && Math.hypot(b.x - x, b.y - y) < 10); if (b) b.items.push(...L); else G.bags.push({ x, y, layer: l, items: L }); return true; }
  if (host && t === 'bp') { const b = G.bags.find(b => b.bid === +x); if (b && b.items.length && REM && b.layer === REM.layer && remNear(b.x, b.y, 60)) { G.bags.splice(G.bags.indexOf(b), 1); bagTell('bi', b.x, b.y, b.layer, b.items); bagGone(b); } return true; }
  if (!host && t === 'bi') { const got = [], rest = []; for (const q of bagItems(e, 5)) { const left = invAdd(q.id, q.n); if (left < q.n) got.push(`${q.n - left} ${iname(q.id)}`); if (left) rest.push({ id: q.id, n: left }); } if (rest.length) dropBag(rest); toast(got.length ? 'Picked up ' + got.join(', ') + (rest.length ? ' (bag full)' : '') : 'Your bag is full'); hudUpdate(); return true; }
  if (!host && t === 'gg') { G.x.grave = 0; return true; }
  if (!host && t === 'lt') { if (!p.layer && !G.visit && onMap(x, y)) strike([x, y, e[4] ? 1 : 0]); return true; }
  if (!host && t === 'wb') { if (p.layer && onMap(x, y) && WEBS.length < 30) webFan(x, y, num(e[4], -7, 7)); return true; }
  return ['ho', 'cm', 'tr', 'bd', 'bp', 'bi', 'gg', 'lt', 'wb'].includes(t);
}
XT.share = { wear: shWear, wx: () => ({ ...wxState() }), bags: () => G.bags, drop: items => dropBag(items), pick: () => { const b = nearest(G.bags, G.p.x, G.p.y, 14, o => [o.x, o.y], o => o.layer === G.p.layer); if (b) pickBag(b); return !!b; }, apply: e => shareApply(e), mirror: shareMirror, mine: (tx, ty) => mineTile(tx, ty), cave: i => CAVE[i], cw: CW, strike: () => strike(), bolt: () => BOLT && { ...BOLT }, webs: () => WEBS, mateKey: () => SHAL.key, code: () => { const p = G.p; return [shWear(), shRide(p), shBoat(p)]; }, dig: () => { DIGNOW = 1; try { dig(); } finally { DIGNOW = 0; } } };
