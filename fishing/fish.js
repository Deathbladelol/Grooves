// Species, and the painted side-on portraits used for jumps and catch cards.
const SPECIES = {
  largemouth: { name: 'Largemouth bass', lb: [1.2, 9.5], z: [.4, 2.6], pull: 1, jump: 1, D: .31, c: ['#33401f', '#7d8a45', '#e9e2bd'], mouth: 1, band: 1, like: { frog: 1.15, crank: 1, worm: 1, jig: .9 }, k: 13.2 },
  spotted: { name: 'Spotted bass', lb: [.9, 4.8], z: [1.5, 4], pull: 1.08, jump: 1, D: .28, c: ['#3b4a2a', '#8f9a5a', '#efe8cc'], mouth: .7, band: 1, spots: 1, like: { frog: .4, crank: 1.15, worm: 1, jig: 1.1 }, k: 13.6 },
  striper: { name: 'Hybrid striper', lb: [2.5, 12], z: [1.5, 4.5], pull: 1.2, jump: 0, D: .29, c: ['#3c4a55', '#aeb9ba', '#f3f1e6'], mouth: .5, lines: 1, fork: 1, like: { frog: .25, crank: 1.3, worm: .4, jig: .9 }, k: 13.9 },
  crappie: { name: 'Black crappie', lb: [.5, 2.6], z: [1.2, 3.6], pull: .7, jump: 0, D: .42, c: ['#3a4438', '#a9b19a', '#f0efe2'], mouth: .35, speck: 1, like: { frog: .1, crank: .7, worm: .9, jig: 1.2 }, k: 11.6 },
  bluegill: { name: 'Bluegill', lb: [.3, 1.4], z: [.4, 2], pull: .75, jump: 0, D: .5, c: ['#2f4250', '#6d8264', '#e39a43'], mouth: .1, bars: 1, ear: 1, like: { frog: .3, crank: .5, worm: 1.1, jig: .7 }, k: 9.6 },
  catfish: { name: 'Channel catfish', lb: [2, 14], z: [3.5, 6.5], pull: 1.15, jump: 0, D: .23, c: ['#39424a', '#7c8584', '#e8e4d8'], mouth: .3, fork: 1, cat: 1, like: { frog: 0, crank: .25, worm: 1.15, jig: .9 }, k: 13.4 }
};
const lbs = w => { let o = Math.round(w * 16); return `${Math.floor(o / 16)} lb ${o % 16} oz`; };
const inches = (sp, w) => Math.cbrt(w) * SPECIES[sp].k * (.78 + .16 * Math.cbrt(w) / 2);

const portraits = {};
function portrait(id) {
  if (portraits[id]) return portraits[id];
  const sp = SPECIES[id], cv = document.createElement('canvas'); cv.width = 1000; cv.height = 440;
  const c = cv.getContext('2d'), L = 720, x0 = 90, y0 = 222, H = sp.D * L * .5, N = 80;
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const px = u => x0 + u * L, bulk = u => Math.pow(Math.sin(Math.PI * Math.pow(u, .7)), .84), ped = .3 * Math.min(1, .28 / sp.D);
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
  const [dk, md, lt] = sp.c, fc = id === 'bluegill' ? '#4c5a48' : sp.cat ? '#4b5456' : '#6b7042';
  const tx = px(.985), th = 76 + H * .32, k = sp.fork ? 46 : 16;       // tail
  c.beginPath(); c.moveTo(tx - 14, top(1) + 2); c.quadraticCurveTo(tx + 40, y0 - th * .55, tx + 112, y0 - th); c.quadraticCurveTo(tx + 118 - k * .4, y0 - th * .4, tx + 112 - k, y0); c.quadraticCurveTo(tx + 118 - k * .4, y0 + th * .4, tx + 112, y0 + th); c.quadraticCurveTo(tx + 40, y0 + th * .55, tx - 14, bot(1) - 2); c.closePath();
  let g = c.createLinearGradient(tx, 0, tx + 115, 0); g.addColorStop(0, md); g.addColorStop(1, fc); c.fillStyle = g; c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(20,20,10,.35)'; c.lineWidth = 2; for (let i = -9; i <= 9; i++) { c.beginPath(); c.moveTo(tx - 20, y0 + i * 3); c.lineTo(tx + 125, y0 + i * th / 8.2); c.stroke(); } c.restore();
  const T = u => [px(u), top(u) + 6], B = u => [px(u), bot(u) - 6], up = (u, h) => [px(u), top(u) - h], dn = (u, h) => [px(u), bot(u) + h];
  if (sp.cat) { fin([T(.33), up(.35, 40), up(.4, 74), up(.47, 30), up(.46, 60), T(.44)], 7, fc); fin([T(.79), up(.82, 18), up(.87, 22), up(.88, 6), up(.89, 16), T(.85)], 0, fc); fin([B(.58), dn(.62, 40), dn(.68, 46), dn(.86, 26), dn(.8, 50), B(.84)], 18, fc); }
  else { fin([T(.33), up(.34, 34), up(.4, 50), up(.62, 20), 0, T(.63)], 9, fc, 9); fin([T(.62), up(.65, 50), up(.71, 62), up(.84, 14), up(.84, 50), T(.82)], 12, fc); fin([B(.64), dn(.66, 34), dn(.73, 56), dn(.84, 12), dn(.83, 44), B(.82)], 11, fc); }
  fin([B(.34), dn(.38, 34), dn(.45, 44), dn(.47, 10), dn(.48, 30), B(.42)], 6, fc);
  body(); g = c.createLinearGradient(0, y0 - H, 0, y0 + H); g.addColorStop(0, dk); g.addColorStop(.2, dk); g.addColorStop(.48, md); g.addColorStop(.72, lt); g.addColorStop(1, lt); c.fillStyle = g; c.fill();
  c.save(); body(); c.clip();
  if (!sp.cat) for (let i = 0; i < 74; i++) for (let j = -14; j <= 14; j++) { const x = px(.24) + i * 7.6, y = y0 + j * H / 13 + (i % 2) * H / 26; c.beginPath(); c.arc(x, y, H / 15 + 2, -1.1, 1.1); c.strokeStyle = j < 2 ? 'rgba(12,16,4,.26)' : 'rgba(90,84,50,.18)'; c.lineWidth = 1.5; c.stroke(); if (j < 5) { c.fillStyle = 'rgba(255,240,190,.055)'; c.fill(); } }
  const blot = (x, y, r, a, col = '18,24,8') => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(.6, `rgba(${col},${a * .7})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  if (sp.band) for (let i = 0; i < 34; i++) blot(px(.2 + i * .0238), y0 + 4 + (rnd() - .5) * 12, 13 + rnd() * 13, .62);
  if (sp.band) for (let i = 0; i < 60; i++) blot(px(.22 + rnd() * .75), y0 - H * (.25 + rnd() * .6), 6 + rnd() * 9, .3);
  if (sp.spots) for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) blot(px(.27 + i * .026), y0 + H * (.27 + r * .12), 5, .5);
  if (sp.lines) for (let r = -4; r <= 3; r++) for (let i = 0; i < 60; i++) if (!(r > 0 && i % 9 > 6)) blot(px(.2 + i * .0132), y0 + r * H * .17, 6, .62, '22,28,34');
  if (sp.speck) for (let i = 0; i < 330; i++) blot(px(.16 + rnd() * .82), y0 + H * (rnd() * 1.7 - 1), 4 + rnd() * 8, .55, '18,24,18');
  if (sp.bars) for (let i = 0; i < 7; i++) for (let j = 0; j < 12; j++) blot(px(.29 + i * .098), y0 - H + j * H * .13, 24, .15, '14,26,34');
  if (sp.cat) for (let i = 0; i < 26; i++) blot(px(.2 + rnd() * .72), y0 - H * (rnd() * 1.1 - .3), 4 + rnd() * 4, .5, '20,24,26');
  g = c.createLinearGradient(0, y0 - H, 0, y0 + H); g.addColorStop(0, 'rgba(255,170,80,.42)'); g.addColorStop(.1, 'rgba(255,170,80,.05)'); g.addColorStop(.3, 'rgba(255,240,200,.18)'); g.addColorStop(.45, 'rgba(255,240,200,0)'); g.addColorStop(.85, 'rgba(20,26,30,0)'); g.addColorStop(1, 'rgba(20,26,30,.42)'); c.fillStyle = g; c.fillRect(0, 0, 1000, 440);
  c.restore();
  // gill plate, pectoral fin, eye, jaw
  const gx = px(.265), gh = (bot(.26) - top(.26)) * .37; c.strokeStyle = 'rgba(14,18,6,.6)'; c.lineWidth = 5; c.beginPath(); c.ellipse(gx - 52, y0 + 4, 56, gh, 0, -1.25, 1.25); c.stroke(); c.strokeStyle = 'rgba(14,18,6,.25)'; c.lineWidth = 3; c.beginPath(); c.ellipse(gx - 84, y0 + 4, 48, gh * .8, 0, -1.1, 1.1); c.stroke();
  if (sp.ear) { c.fillStyle = '#10181d'; c.beginPath(); c.ellipse(gx + 8, y0 - 16, 21, 14, .1, 0, 7); c.fill(); }
  fin([[gx + 8, y0 + 22], [gx + 50, y0 + 6], [gx + 98, y0 + 34], [gx + 60, y0 + 78], [gx + 98, y0 + 70], [gx + 10, y0 + 48]], 7, sp.cat ? '#566060' : '#a19a5c');
  const ey = mix(top(.11), y0, sp.cat ? .55 : .5), ex = px(.115), er = sp.cat ? 9 : 17; c.fillStyle = '#14180c'; c.beginPath(); c.arc(ex, ey, er + 3, 0, 7); c.fill(); c.fillStyle = sp.cat ? '#8d8a70' : '#c59a3c'; c.beginPath(); c.arc(ex, ey, er, 0, 7); c.fill(); c.fillStyle = '#090a08'; c.beginPath(); c.arc(ex, ey, er * .62, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ex - er * .3, ey - er * .35, er * .2, 0, 7); c.fill();
  const jl = .05 + sp.mouth * .09; c.strokeStyle = 'rgba(14,16,6,.8)'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(px(.002), y0 + 4); c.quadraticCurveTo(px(jl * .5), y0 + 8, px(jl), y0 + 16 + sp.mouth * 14); c.stroke();
  if (sp.cat) { c.lineWidth = 4; c.strokeStyle = '#2c3336'; for (const [a, b, d, e] of [[.02, -6, -10, 90], [.05, 14, 50, 96], [.07, 22, 90, 84], [.03, -12, -40, -66]]) { c.beginPath(); c.moveTo(px(a), y0 + b); c.quadraticCurveTo(px(a) + d * .2 - 34, y0 + e * .5, px(a) + d * .6, y0 + e); c.stroke(); } }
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
