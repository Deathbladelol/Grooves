// The lake: its shoreline, the spots, and which rare fish are about tonight.
// Map units are roughly yards. Heading 0 looks west into the sunset, like the photo.
const TURN = Math.PI * 2 * 1100;               // one full turn, in photo pixels
const SPOTS = [
  { name: 'Pine Point', x: 930, y: 300, base: 5, slope: .02, mix: { largemouth: 6, spotted: 3, bluegill: 2, perch: 3, drum: 2 } },
  { name: 'Dock Row', x: 770, y: 118, base: 3.4, slope: .015, mix: { largemouth: 6, bluegill: 4, crappie: 4, redear: 3, carp: 2 } },
  { name: 'Channel Ledge', x: 640, y: 300, base: 6.4, slope: .05, mix: { striper: 5, catfish: 4, spotted: 4, drum: 3, walleye: 3 } },
  { name: 'Lily Cove', x: 1080, y: 128, base: 2.2, slope: .012, mix: { largemouth: 7, pickerel: 4, bluegill: 4, redear: 3 } },
  { name: 'Stump Field', x: 850, y: 482, base: 3.8, slope: .02, mix: { crappie: 6, largemouth: 5, gar: 3, flathead: 2 } },
  { name: 'Boulder Bluff', x: 350, y: 140, base: 5.6, slope: .06, mix: { smallmouth: 8, walleye: 5, perch: 4, spotted: 2 } },
  { name: 'Old River Hole', x: 455, y: 385, base: 9, slope: .06, mix: { flathead: 5, catfish: 4, striper: 4, walleye: 3 } },
  { name: 'Cypress Slough', x: 125, y: 330, base: 2.9, slope: .015, mix: { gar: 6, pickerel: 4, carp: 4, largemouth: 4 } },
  { name: 'Open water', base: 7, slope: .02, mix: { striper: 5, drum: 3, catfish: 2 } }
];
const OPEN = 8, REACH = 62;
const SHORE = (() => {
  let p = [[60, 250], [130, 215], [215, 250], [250, 150], [300, 70], [420, 62], [500, 140], [600, 190], [660, 100], [740, 50], [860, 60], [905, 150], [980, 150], [1010, 60], [1130, 50], [1165, 140], [1110, 220], [1060, 320], [1010, 400], [960, 520], [850, 560], [740, 520], [700, 420], [600, 430], [540, 500], [410, 500], [330, 420], [230, 400], [130, 420], [50, 360]];
  for (let k = 0; k < 3; k++)p = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]]; });
  return p;
})();
function wet(x, y) { let c = false; for (let i = 0, j = SHORE.length - 1; i < SHORE.length; j = i++) { const [a, b] = SHORE[i], [d, e] = SHORE[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; }
const dirOf = h => [-Math.cos(h), -Math.sin(h)];
const bearing = (dx, dy, h) => { const a = Math.atan2(-dy, -dx) - h; return Math.atan2(Math.sin(a), Math.cos(a)); };
function shoreAhead(x, y, h) { const [a, b] = dirOf(h); let d = 0; while (d < 420 && wet(x + a * d, y + b * d)) d += 14; return d; }
const spotAt = (x, y) => { let n = OPEN, best = REACH; SPOTS.forEach((s, i) => { if (i === OPEN) return; const d = Math.hypot(s.x - x, s.y - y); if (d < best) { best = d; n = i; } }); return n; };
const clockOf = f => { const m = 31 + Math.floor(f * 60); return `${7 + Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
// a few rares are out each evening; birds give one of them away
function rollRares() {
  const all = Object.keys(SPECIES).filter(k => SPECIES[k].rare); let out = all.filter(k => Math.random() < (SPECIES[k].rare === 2 ? .25 : .45));
  while (out.length < 3) { const k = all[Math.floor(Math.random() * all.length)]; if (!out.includes(k)) out.push(k); } return out;
}
function drawChart(c, W, H, boat, birds, mph, near) {
  const k = W / 1200, P = (x, y) => [x * k, y * k]; c.fillStyle = '#c9b368'; c.fillRect(0, 0, W, H);
  const path = () => { c.beginPath(); SHORE.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...P(...p))); c.closePath(); };
  path(); c.fillStyle = '#7fb0e6'; c.fill(); c.save(); path(); c.clip(); c.lineWidth = 11; c.strokeStyle = '#a9cdf0'; c.stroke();
  for (const s of SPOTS) if (s.x) { const [x, y] = P(s.x, s.y), g = c.createRadialGradient(x, y, 0, x, y, 34); g.addColorStop(0, s.base > 5 ? '#2f49c0' : '#c9dcc0aa'); g.addColorStop(1, s.base > 5 ? '#2f49c000' : '#c9dcc000'); c.fillStyle = g; c.fillRect(x - 34, y - 34, 68, 68); } c.restore();
  path(); c.lineWidth = 1.6; c.strokeStyle = '#4b3a18'; c.stroke();
  SPOTS.forEach((s, i) => { if (!s.x) return; const [x, y] = P(s.x, s.y); c.fillStyle = i === near ? '#d2472c' : '#fff'; c.strokeStyle = '#1a2230'; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, i === near ? 5 : 3.8, 0, 7); c.fill(); c.stroke(); if (i === birds) { c.lineWidth = 1.8; for (const [a, b] of [[-7, -9], [1, -13], [8, -8]]) { c.beginPath(); c.moveTo(x + a - 4, y + b - 2); c.quadraticCurveTo(x + a - 1, y + b - 4, x + a, y + b); c.quadraticCurveTo(x + a + 1, y + b - 4, x + a + 4, y + b - 2); c.stroke(); } } });
  const [x, y] = P(boat.x, boat.y), [a, b] = dirOf(boat.h); c.save(); c.translate(x, y); c.rotate(Math.atan2(b, a)); c.fillStyle = '#e8261c'; c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(10, 0); c.lineTo(-6, 6); c.lineTo(-3, 0); c.lineTo(-6, -6); c.closePath(); c.stroke(); c.fill(); c.restore();
  c.font = '700 14px "Saira Semi Condensed",Arial'; const t = `${mph} mph`; c.fillStyle = '#0b1030c0'; c.fillRect(W - 58, H - 21, 58, 21); c.fillStyle = '#fff'; c.textAlign = 'right'; c.fillText(t, W - 6, H - 6);
}
