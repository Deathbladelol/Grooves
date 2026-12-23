// Species, and the painted side-on portraits used for jumps and catch cards.
const SPECIES = {
  largemouth: { name: 'Largemouth bass', lb: [1.2, 9.5], z: [.4, 2.6], pull: 1, jump: 1, D: .31, c: ['#33401f', '#7d8a45', '#e9e2bd'], mouth: 1, band: 1, like: { frog: 1.15, crank: 1, worm: 1, jig: .9 }, k: 13.2 },
  spotted: { name: 'Spotted bass', lb: [.9, 4.8], z: [1.5, 4], pull: 1.08, jump: 1, D: .28, c: ['#3b4a2a', '#8f9a5a', '#efe8cc'], mouth: .7, band: 1, spots: 1, like: { frog: .4, crank: 1.15, worm: 1, jig: 1.1 }, k: 13.6 },
  striper: { name: 'Hybrid striper', lb: [2.5, 12], z: [1.5, 4.5], pull: 1.2, jump: 0, D: .29, c: ['#3c4a55', '#aeb9ba', '#f3f1e6'], mouth: .5, lines: 1, fork: 1, like: { frog: .25, crank: 1.3, worm: .4, jig: .9 }, k: 13.9 },
  crappie: { name: 'Black crappie', lb: [.5, 2.6], z: [1.2, 3.6], pull: .7, jump: 0, D: .42, c: ['#3a4438', '#a9b19a', '#f0efe2'], mouth: .35, speck: 1, like: { frog: .1, crank: .7, worm: .9, jig: 1.2 }, k: 11.6 },
  bluegill: { name: 'Bluegill', lb: [.3, 1.4], z: [.4, 2], pull: .75, jump: 0, D: .5, c: ['#2f4250', '#6d8264', '#e39a43'], mouth: .1, bars: 1, ear: 1, like: { frog: .3, crank: .5, worm: 1.1, jig: .7 }, k: 9.6 },
  catfish: { name: 'Channel catfish', lb: [2, 14], z: [3.5, 6.5], pull: 1.15, jump: 0, D: .23, c: ['#39424a', '#7c8584', '#e8e4d8'], mouth: .3, fork: 1, cat: 1, like: { frog: 0, crank: .25, worm: 1.15, jig: .9 }, k: 13.4 },
  smallmouth: { name: 'Smallmouth bass', lb: [.9, 6.2], z: [1.8, 5], pull: 1.2, jump: 1, D: .29, c: ['#40331a', '#94793c', '#ecdfb4'], mouth: .6, bars: 1.7, barc: '44,30,8', eye: '#b5402a', fin: '#6d5a2c', like: { frog: .3, crank: 1.1, worm: .8, jig: 1.25 }, k: 13.5 },
  redear: { name: 'Redear sunfish', lb: [.4, 2.2], z: [.8, 2.6], pull: .8, jump: 0, D: .46, c: ['#4a4c2c', '#9a9a5a', '#efdc92'], mouth: .1, speck: 1, ear: '#c8371e', like: { frog: .1, crank: .3, worm: 1.25, jig: .8 }, k: 9.8 },
  perch: { name: 'Yellow perch', lb: [.3, 1.8], z: [1.5, 4.4], pull: .7, jump: 0, D: .27, c: ['#4d5522', '#d1ac34', '#f3ecc6'], mouth: .35, bars: 2.8, fin: '#c9682a', like: { frog: 0, crank: .8, worm: 1.1, jig: 1 }, k: 12.6 },
  walleye: { name: 'Walleye', lb: [1.4, 9], z: [3, 6.5], pull: .95, jump: 0, D: .23, c: ['#4a4520', '#a88f3d', '#f4eed3'], mouth: .8, speck: .7, eye: '#d8e0cf', like: { frog: 0, crank: 1.05, worm: .9, jig: 1.2 }, k: 14.4 },
  drum: { name: 'Freshwater drum', lb: [1.5, 13], z: [3, 6], pull: 1.05, jump: 0, D: .34, c: ['#5a5650', '#a7a399', '#efece2'], mouth: .2, like: { frog: 0, crank: .7, worm: 1.1, jig: 1 }, k: 12.8 },
  carp: { name: 'Common carp', lb: [4, 24], z: [1, 3.2], pull: 1.15, jump: 0, D: .35, c: ['#57401a', '#b88a3a', '#f0d794'], mouth: .15, net: 1, whisk: 1, fork: 1, fin: '#8f5a2a', like: { frog: 0, crank: .15, worm: 1.2, jig: .6 }, k: 12.6 },
  pickerel: { name: 'Chain pickerel', lb: [1, 5.5], z: [.4, 2], pull: 1, jump: 1, D: .19, c: ['#38451c', '#94a044', '#eee7b8'], mouth: 1, long: 1, snout: .15, broad: .24, chain: 1, fork: 1, like: { frog: 1.1, crank: 1.15, worm: .5, jig: .5 }, k: 16.5 },
  gar: { name: 'Longnose gar', lb: [3, 18], z: [.3, 1.8], pull: 1.05, jump: 1, D: .15, c: ['#4a4a2c', '#9a9464', '#eeead2'], mouth: 1, long: 1, snout: .24, gspots: 1, like: { frog: .8, crank: 1.1, worm: .7, jig: .3 }, k: 20 },
  flathead: { name: 'Flathead catfish', lb: [5, 38], z: [4, 9], pull: 1.2, jump: 0, D: .22, c: ['#40301a', '#8d7440', '#eadfb8'], mouth: .7, cat: 1, mottle: 1, fin: '#6a5230', like: { frog: 0, crank: .3, worm: 1.2, jig: .9 }, k: 13 },

  // Rare: 1 rare, 2 legendary. `at` = spot, `from` = how far into the evening they start to show.
  golden: { name: 'Golden largemouth', rare: 1, at: 3, from: 0, lb: [3, 8.5], z: [.3, 1.6], pull: 1.1, jump: 1, D: .31, c: ['#b9760f', '#f2bb2c', '#fff2b8'], mouth: 1, band: .35, fin: '#d98f1e', like: { frog: 1.4, crank: .5, worm: .6, jig: .4 }, k: 13.2, hint: 'A bass the color of the sunset. Lives under the pads in Lily Cove and looks up.' },
  koi: { name: 'Runaway koi', rare: 1, at: 1, from: .1, lb: [6, 22], z: [.5, 2], pull: 1.1, jump: 0, D: .34, c: ['#f2ece0', '#fbf6ec', '#ffffff'], mouth: .15, koi: 1, whisk: 1, fork: 1, fin: '#e8ddc8', like: { frog: 0, crank: .2, worm: 1.4, jig: .5 }, k: 12.6, hint: 'Somebody’s pond flooded. It hangs around Dock Row and eats soft things.' },
  tiger: { name: 'Tiger muskie', rare: 1, at: 5, from: .2, lb: [12, 34], z: [1, 3.5], pull: 1.25, jump: 1, D: .2, c: ['#4e4a22', '#b9ab62', '#f2ecca'], mouth: 1, long: 1, snout: .14, broad: .24, bars: 3.2, fork: 1, fin: '#9a5a30', like: { frog: .6, crank: 1.4, worm: .2, jig: .5 }, k: 17, hint: 'Striped and mean. Chases anything fast past Boulder Bluff.' },
  ghost: { name: 'Ghost catfish', rare: 1, at: 2, from: .5, lb: [9, 30], z: [4, 7.5], pull: 1.2, jump: 0, D: .23, c: ['#e3c9bd', '#f4e2d8', '#fffaf4'], mouth: .3, fork: 1, cat: 1, pale: 1, eye: '#d8405a', fin: '#e8bfb2', like: { frog: 0, crank: .2, worm: 1.4, jig: 1 }, k: 13.4, hint: 'Pure white. Comes up Channel Ledge once the sun is gone, on the bottom.' },
  sturgeon: { name: 'Lake sturgeon', rare: 2, at: 6, from: .15, lb: [45, 120], z: [7, 10], pull: 1.3, jump: 1, D: .18, c: ['#3a3a36', '#77756a', '#e6e0cf'], mouth: .1, long: 1, snout: .1, broad: .16, scute: 1, whisk: 1, fork: 1, fin: '#55544c', like: { frog: 0, crank: .1, worm: 1, jig: 1.4 }, k: 14, hint: 'Older than the dam. Sits on the very bottom of Old River Hole.' },
  gator: { name: 'Alligator gar', rare: 2, at: 7, from: .55, lb: [60, 150], z: [.4, 2], pull: 1.3, jump: 1, D: .2, c: ['#2f3520', '#6f7248', '#dcd6b0'], mouth: 1, long: 1, snout: .2, broad: .14, gspots: .6, like: { frog: 1.35, crank: 1, worm: .6, jig: .3 }, k: 16, hint: 'After dark, something rolls at the surface in Cypress Slough.' },
  moss: { name: 'Old Moss', rare: 2, at: 4, from: .7, lb: [14, 19.5], z: [.8, 3.4], pull: 1.35, jump: 1, D: .37, c: ['#1b2412', '#4c5a2a', '#cfc793'], mouth: 1, band: 1, mottle: 1, fin: '#3c4424', like: { frog: 1.1, crank: .6, worm: .7, jig: 1.35 }, k: 12.6, hint: 'The biggest bass in the lake. Leaves the stumps only in the last light.' }
};
const lbs = w => { let o = Math.round(w * 16); return `${Math.floor(o / 16)} lb ${o % 16} oz`; };
const inches = (sp, w) => Math.cbrt(w) * SPECIES[sp].k * (.78 + .16 * Math.cbrt(w) / 2);

const portraits = {};
function portrait(id) {
  if (portraits[id]) return portraits[id];
  const sp = SPECIES[id], cv = document.createElement('canvas'); cv.width = 1000; cv.height = 440;
  const c = cv.getContext('2d'), L = 720, x0 = 90, y0 = 222, H = sp.D * L * .5, N = 80;
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const sn = sp.long ? sp.snout : 0, px = u => x0 + u * L, bulk = u => { if (!sp.long) return Math.pow(Math.sin(Math.PI * Math.pow(u, .7)), .84); const b = (u - sn) / (1 - sn); const w = .14 + (sp.broad || 0); return u < sn ? w + .2 * u / sn : mix(w + .2, Math.pow(Math.sin(Math.PI * Math.pow(b * .9 + .04, .7)), .5), clamp(b * 6)); }, ped = .3 * Math.min(1, .28 / sp.D);
  const top = u => y0 - H * (sp.cat ? .86 : 1) * (bulk(u) * (1 - ped * .4) + ped * u * u + (u < .02 ? .02 : .05)), bot = u => y0 + H * (sp.cat ? 1.05 : .98) * (bulk(u) * (1 - ped * .4) + ped * u * u + (u < .02 ? .02 : .05));
  const body = () => { c.beginPath(); c.moveTo(px(0), y0 + 4); for (let i = 1; i <= N; i++) c.lineTo(px(i / N), top(i / N)); for (let i = N; i > 0; i--) c.lineTo(px(i / N), bot(i / N)); c.closePath(); };
  // fins: a membrane between two edges, with rays
  const fin = (pts, rays, col, spiny) => {
    c.save(); c.beginPath(); c.moveTo(...pts[0]); c.quadraticCurveTo(...pts[1], ...pts[2]);
    if (spiny) { const n = spiny; for (let i = 1; i <= n; i++) { const t = i / n, ax = mix(pts[2][0], pts[3][0], t), ay = mix(pts[2][1], pts[3][1], t); c.quadraticCurveTo(ax - (pts[3][0] - pts[2][0]) / n * .5, ay + 13, ax, ay); } } else c.quadraticCurveTo(pts[4]?.[0] ?? pts[3][0], pts[4]?.[1] ?? pts[2][1], ...pts[3]);
    c.lineTo(...(pts[5] || pts[0])); c.closePath();
    const g = c.createLinearGradient(...pts[0], ...pts[2]); g.addColorStop(0, col); g.addColorStop(1, col + 'aa'); c.fillStyle = g; c.fill(); c.clip();
    c.strokeStyle = 'rgba(20,20,10,.38)'; c.lineWidth = 2; const e = pts[5] || pts[0];
    for (let i = 0; i <= rays; i++) { const t = i / rays; c.beginPath(); c.moveTo(mix(pts[0][0], e[0], t), mix(pts[0][1], e[1], t)); c.lineTo(mix(pts[2][0], pts[3][0], t), mix(pts[2][1], pts[3][1], t)); c.stroke(); } c.restore();
  };
  const [dk, md, lt] = sp.c, fc = sp.fin || (id === 'bluegill' ? '#4c5a48' : sp.cat ? '#4b5456' : '#6b7042');
  const tx = px(.985), th = 76 + H * .32, k = sp.fork ? 46 : 16;       // tail
  c.beginPath(); c.moveTo(tx - 14, top(1) + 2); c.quadraticCurveTo(tx + 40, y0 - th * .55, tx + 112, y0 - th); c.quadraticCurveTo(tx + 118 - k * .4, y0 - th * .4, tx + 112 - k, y0); c.quadraticCurveTo(tx + 118 - k * .4, y0 + th * .4, tx + 112, y0 + th); c.quadraticCurveTo(tx + 40, y0 + th * .55, tx - 14, bot(1) - 2); c.closePath();
  let g = c.createLinearGradient(tx, 0, tx + 115, 0); g.addColorStop(0, md); g.addColorStop(1, fc); c.fillStyle = g; c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(20,20,10,.35)'; c.lineWidth = 2; for (let i = -9; i <= 9; i++) { c.beginPath(); c.moveTo(tx - 20, y0 + i * 3); c.lineTo(tx + 125, y0 + i * th / 8.2); c.stroke(); } c.restore();
  const T = u => [px(u), top(u) + 6], B = u => [px(u), bot(u) - 6], up = (u, h) => [px(u), top(u) - h], dn = (u, h) => [px(u), bot(u) + h];
  if (sp.cat) { fin([T(.33), up(.35, 40), up(.4, 74), up(.47, 30), up(.46, 60), T(.44)], 7, fc); fin([T(.79), up(.82, 18), up(.87, 22), up(.88, 6), up(.89, 16), T(.85)], 0, fc); fin([B(.58), dn(.62, 40), dn(.68, 46), dn(.86, 26), dn(.8, 50), B(.84)], 18, fc); }
  else if (sp.long) { fin([T(.72), up(.74, 34), up(.79, 50), up(.89, 16), up(.88, 44), T(.85)], 11, fc); fin([B(.73), dn(.75, 32), dn(.8, 46), dn(.89, 14), dn(.88, 40), B(.85)], 10, fc); }
  else { fin([T(.33), up(.34, 34), up(.4, 50), up(.62, 20), 0, T(.63)], 9, fc, 9); fin([T(.62), up(.65, 50), up(.71, 62), up(.84, 14), up(.84, 50), T(.82)], 12, fc); fin([B(.64), dn(.66, 34), dn(.73, 56), dn(.84, 12), dn(.83, 44), B(.82)], 11, fc); }
  { const o = sp.long ? .16 : 0; fin([B(.34 + o), dn(.38 + o, 34), dn(.45 + o, 44), dn(.47 + o, 10), dn(.48 + o, 30), B(.42 + o)], 6, fc); }
  body(); g = c.createLinearGradient(0, y0 - H, 0, y0 + H); g.addColorStop(0, dk); g.addColorStop(.2, dk); g.addColorStop(.48, md); g.addColorStop(.72, lt); g.addColorStop(1, lt); c.fillStyle = g; c.fill();
  c.save(); body(); c.clip();
  if (!sp.cat) for (let i = 0; i < 74; i++) for (let j = -14; j <= 14; j++) { const x = px(.24) + i * 7.6, y = y0 + j * H / 13 + (i % 2) * H / 26; c.beginPath(); c.arc(x, y, H / 15 + 2, -1.1, 1.1); c.strokeStyle = j < 2 ? 'rgba(12,16,4,.26)' : 'rgba(90,84,50,.18)'; c.lineWidth = 1.5; c.stroke(); if (j < 5) { c.fillStyle = 'rgba(255,240,190,.055)'; c.fill(); } }
  const blot = (x, y, r, a, col = '18,24,8') => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(.6, `rgba(${col},${a * .7})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  if (sp.band) for (let i = 0; i < 34; i++) blot(px(.2 + i * .0238), y0 + 4 + (rnd() - .5) * 12, 13 + rnd() * 13, .62 * sp.band);
  if (sp.band) for (let i = 0; i < 60; i++) blot(px(.22 + rnd() * .75), y0 - H * (.25 + rnd() * .6), 6 + rnd() * 9, .3 * sp.band);
  if (sp.spots) for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) blot(px(.27 + i * .026), y0 + H * (.27 + r * .12), 5, .5);
  if (sp.lines) for (let r = -4; r <= 3; r++) for (let i = 0; i < 60; i++) if (!(r > 0 && i % 9 > 6)) blot(px(.2 + i * .0132), y0 + r * H * .17, 6, .62, '22,28,34');
  if (sp.speck) for (let i = 0; i < 330; i++) blot(px(.16 + rnd() * .82), y0 + H * (rnd() * 1.7 - 1), 4 + rnd() * 8, .55 * sp.speck, '18,24,18');
  if (sp.bars) for (let i = 0; i < 7; i++) for (let j = 0; j < 12; j++) blot(px(.29 + i * .098) + (sp.long ? Math.sin(j) * 7 : 0), y0 - H + j * H * (sp.bars > 1 ? .115 : .13), sp.long ? 17 : 24, .15 * sp.bars, sp.barc || '14,26,34');
  if (sp.mottle) for (let i = 0; i < 150; i++) blot(px(.08 + rnd() * .9), y0 + H * (rnd() * 1.5 - 1), 8 + rnd() * 18, .3, sp.cat ? '44,28,10' : '12,20,8');
  if (sp.gspots) for (let i = 0; i < 70; i++) blot(px(.45 + Math.sqrt(rnd()) * .54), y0 + H * (rnd() * 1.5 - .8), 5 + rnd() * 7, .7 * sp.gspots);
  if (sp.koi) for (const [u, v, q] of [[.1, -.5, 74], [.18, -.2, 60], [.38, -.7, 90], [.46, -.2, 76], [.52, -.7, 80], [.72, -.4, 70], [.79, 0, 58], [.93, 0, 44]]) for (let i = 0; i < 9; i++) blot(px(u) + (rnd() - .5) * q, y0 + v * H + (rnd() - .5) * q * .7, q * .42, .8, '232,84,22');
  if (sp.koi) for (let i = 0; i < 9; i++) blot(px(.3 + rnd() * .6), y0 - H * rnd() * .8, 9 + rnd() * 10, .85, '22,20,24');
  if (sp.chain) { c.strokeStyle = 'rgba(28,36,8,.72)'; c.lineWidth = 5; for (let r = -1; r <= 1; r++) for (let i = 0; i < 19; i++) { c.beginPath(); c.ellipse(px(.27 + i * .039 + (r ? .02 : 0)), y0 + r * H * .5 - 4, 14, H * .26, 0, 0, 7); c.stroke(); } }
  if (sp.net) for (let i = 0; i < 30; i++) for (let j = -5; j <= 5; j++) { c.beginPath(); c.arc(px(.27) + i * 18, y0 + j * H / 5 + (i % 2) * H / 10, H / 6, -1.2, 1.2); c.strokeStyle = 'rgba(60,34,4,.5)'; c.lineWidth = 3; c.stroke(); }
  if (sp.cat && !sp.pale) for (let i = 0; i < 26; i++) blot(px(.2 + rnd() * .72), y0 - H * (rnd() * 1.1 - .3), 4 + rnd() * 4, .5, '20,24,26');
  g = c.createLinearGradient(0, y0 - H, 0, y0 + H); g.addColorStop(0, 'rgba(255,170,80,.42)'); g.addColorStop(.1, 'rgba(255,170,80,.05)'); g.addColorStop(.3, 'rgba(255,240,200,.18)'); g.addColorStop(.45, 'rgba(255,240,200,0)'); g.addColorStop(.85, 'rgba(20,26,30,0)'); g.addColorStop(1, 'rgba(20,26,30,.42)'); c.fillStyle = g; c.fillRect(0, 0, 1000, 440);
  c.restore();
  if (sp.scute) for (const [v, n] of [[-.86, 15], [.02, 26]]) for (let i = 0; i < n; i++) { const u = .25 + i * .7 / n, x = px(u), y = v < 0 ? top(u) + 5 : y0 + 2, w = v < 0 ? 15 : 9; c.fillStyle = '#a9a591'; c.strokeStyle = '#2c2b25'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - w, y + 4); c.lineTo(x, y - w * .7); c.lineTo(x + w, y + 4); c.lineTo(x, y + 9); c.closePath(); c.fill(); c.stroke(); }
  // gill plate, pectoral fin, eye, jaw
  const gx = px(sp.long ? sn + .13 : .265), gw = sp.long ? .55 : 1, gh = (bot(.26) - top(.26)) * .37; c.strokeStyle = 'rgba(14,18,6,.6)'; c.lineWidth = 5; c.beginPath(); c.ellipse(gx - 52 * gw, y0 + 4, 56 * gw, gh, 0, -1.25, 1.25); c.stroke(); c.strokeStyle = 'rgba(14,18,6,.25)'; c.lineWidth = 3; c.beginPath(); c.ellipse(gx - 84 * gw, y0 + 4, 48 * gw, gh * .8, 0, -1.1, 1.1); c.stroke();
  if (sp.ear) { c.fillStyle = '#10181d'; c.beginPath(); c.ellipse(gx + 8, y0 - 16, 21, 14, .1, 0, 7); c.fill(); if (sp.ear !== 1) { c.strokeStyle = sp.ear; c.lineWidth = 6; c.beginPath(); c.ellipse(gx + 8, y0 - 16, 21, 14, .1, -1.4, 1.5); c.stroke(); } }
  fin([[gx + 8, y0 + 22], [gx + 50, y0 + 6], [gx + 98, y0 + 34], [gx + 60, y0 + 78], [gx + 98, y0 + 70], [gx + 10, y0 + 48]], 7, sp.fin || (sp.cat ? '#566060' : '#a19a5c'));
  const eu = sp.long ? sn + .035 : .115, ey = mix(top(eu), y0, sp.cat ? .55 : .5), ex = px(eu), er = sp.cat ? 9 : sp.scute ? 7 : sp.long ? 12 : 17; c.fillStyle = '#14180c'; c.beginPath(); c.arc(ex, ey, er + 3, 0, 7); c.fill(); c.fillStyle = sp.eye || (sp.cat ? '#8d8a70' : '#c59a3c'); c.beginPath(); c.arc(ex, ey, er, 0, 7); c.fill(); c.fillStyle = '#090a08'; c.beginPath(); c.arc(ex, ey, er * .62, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ex - er * .3, ey - er * .35, er * .2, 0, 7); c.fill();
  const jl = sp.scute ? .05 : sp.long ? sn * .98 : .05 + sp.mouth * .09; c.strokeStyle = 'rgba(14,16,6,.8)'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(px(.002), y0 + 4); c.quadraticCurveTo(px(jl * .5), y0 + 8, px(jl), y0 + (sp.long ? 9 : 16 + sp.mouth * 14)); c.stroke();
  if (sp.whisk) { c.lineWidth = 3.5; c.strokeStyle = sp.c[1]; for (const [u, d] of [[.035, 24], [.06, 30]]) { const w = sp.scute ? u + .02 : u; c.beginPath(); c.moveTo(px(w), y0 + (sp.scute ? 10 : 18)); c.quadraticCurveTo(px(w) - 8, y0 + 14 + d * .6, px(w) + 3, y0 + 12 + d); c.stroke(); } }
  if (sp.cat) { c.lineWidth = 4; c.strokeStyle = sp.pale ? '#d9b3a6' : sp.mottle ? '#4a3519' : '#2c3336'; for (const [a, b, d, e] of [[.02, -6, -10, 90], [.05, 14, 50, 96], [.07, 22, 90, 84], [.03, -12, -40, -66]]) { c.beginPath(); c.moveTo(px(a), y0 + b); c.quadraticCurveTo(px(a) + d * .2 - 34, y0 + e * .5, px(a) + d * .6, y0 + e); c.stroke(); } }
  return portraits[id] = cv;
}
// draw a fish bending as it thrashes; x,y is its middle, len in pixels
function drawFish(c, id, x, y, len, rot, flip, phase, amp, shade) {
  const im = portrait(id), n = 26, sw = 1000 / n, k = len / 860; c.save(); c.translate(x, y); c.rotate(rot); c.scale(flip ? -k : k, k);
  for (let i = 0; i < n; i++) { const u = i / n, o = Math.sin(phase + u * 3.2) * amp * 70 * (.25 + Math.abs(u - .35) * 1.6); c.drawImage(im, i * sw, 0, sw + 1, 440, i * sw - 500, o - 222, sw + 1.5, 440); }
  c.restore();
}
const LURES = [
  { id: 'frog', name: 'Frog', tip: 'Floats. Short taps, then let it sit.' },
  { id: 'crank', name: 'Crankbait', tip: 'Dives while you reel. Keep it moving.' },
  { id: 'worm', name: 'Worm', tip: 'Sinks slowly. Reel a little, let it fall.' },
  { id: 'jig', name: 'Jig', tip: 'Let it hit bottom, then hop it with taps.' }
];
function drawLure(c, id, x, y, s, rot = 0) {   // s = length in pixels
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s / 100, s / 100); c.lineCap = 'round'; c.lineJoin = 'round';
  const hook = (hx, hy) => { c.strokeStyle = '#c9c4b8'; c.lineWidth = 3; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx, hy + 9); c.arc(hx - 6, hy + 9, 6, 0, Math.PI * .95); c.stroke(); };
  const g = (a, b, d, h) => { const q = c.createLinearGradient(0, -h, 0, h); q.addColorStop(0, a); q.addColorStop(.5, b); q.addColorStop(1, d); return q; };
  if (id === 'frog') { c.strokeStyle = '#d9b545'; c.lineWidth = 4; for (const k of [-7, -2, 3, 8]) { c.beginPath(); c.moveTo(22, k * .5); c.quadraticCurveTo(40, k * 1.2, 52, k * 2.2); c.stroke(); } c.fillStyle = g('#4c6b2a', '#87a03f', '#efe6b0', 18); c.beginPath(); c.moveTo(-44, 2); c.quadraticCurveTo(-20, -24, 14, -14); c.quadraticCurveTo(32, -4, 22, 9); c.quadraticCurveTo(-14, 22, -44, 2); c.fill(); c.fillStyle = '#e9c43a'; c.beginPath(); c.arc(-22, -11, 6, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(-23, -11, 3, 0, 7); c.fill(); }
  if (id === 'crank') { c.fillStyle = '#dfe7e2aa'; c.beginPath(); c.moveTo(-32, 4); c.lineTo(-50, 17); c.lineTo(-42, 22); c.lineTo(-24, 10); c.fill(); hook(-4, 14); hook(34, 5); c.fillStyle = g('#2b3b30', '#e2752e', '#f7d9a0', 17); c.beginPath(); c.moveTo(-38, 0); c.quadraticCurveTo(-16, -26, 16, -12); c.quadraticCurveTo(38, -4, 42, 0); c.quadraticCurveTo(16, 18, -10, 17); c.quadraticCurveTo(-30, 14, -38, 0); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-23, -3, 5, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(-24, -3, 2.6, 0, 7); c.fill(); }
  if (id === 'worm') { hook(-22, 2); c.strokeStyle = '#6b3f78'; c.lineWidth = 10; c.beginPath(); c.moveTo(-42, -2); c.quadraticCurveTo(-14, -14, 8, 2); c.stroke(); c.lineWidth = 6; c.beginPath(); c.moveTo(8, 2); c.bezierCurveTo(28, 16, 34, -14, 47, -4); c.stroke(); c.strokeStyle = '#a77bb4'; c.lineWidth = 2; c.beginPath(); c.moveTo(-40, -5); c.quadraticCurveTo(-14, -17, 6, -2); c.stroke(); }
  if (id === 'jig') { hook(-18, 2); c.lineWidth = 3; for (let i = 0; i < 11; i++) { c.strokeStyle = ['#7d3a24', '#33421f', '#b0692c'][i % 3]; c.beginPath(); c.moveTo(-18, -4); c.quadraticCurveTo(10, -20 + i * 3.4, 40, -20 + i * 4.2); c.stroke(); } c.fillStyle = g('#5a4a35', '#3a4426', '#1c2212', 12); c.beginPath(); c.arc(-26, -4, 13, 0, 7); c.fill(); c.fillStyle = '#e8d44a'; c.beginPath(); c.arc(-30, -7, 3.4, 0, 7); c.fill(); }
  c.restore();
}
