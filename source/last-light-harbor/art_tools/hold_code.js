// ================= shipwrecks: the ships you walk on and the holds below (made by art/wreck_holds.py, edit there) =================
// HDW: three ships. All numbers in world units from the wreck's centre at the waterline. deck and hull are masks, one letter per 2x2 units.
// tie: where the boat lies at the rope ladder, up: the deck at its top, hatch: where you stand to go down, dspawn and dcrate: crew and crates on deck.
const HDW = /*HDW*/;
// HDL: their holds, in cave tiles. '#' wall, 'o' something solid, '.' floor. chest, crates, props and lamps are the foot of the picture (may be halves).
const HDL = /*HDL*/;
const hdW = k => typeof k === 'number' ? HDW[k % HDW.length] : HDW.find(w => w.k === k) || HDW[0], hdL = l => typeof l === 'object' ? l : typeof l === 'number' ? HDL[l % HDL.length] : HDL.find(q => q.k === l) || HDL[0];
const hdBit = (w, m, dx, dy) => { const j = Math.floor((dy - w.y0) / 2); if (j < 0 || j >= m.length) return false; const i = Math.floor((dx - w.x0) / 2); return i >= 0 && i < m[j].length && m[j].charCodeAt(i) === 49; };
const hdDeck = (k, dx, dy) => { const w = hdW(k); return hdBit(w, w.deck, dx, dy); }, hdHull = (k, dx, dy) => { const w = hdW(k); return hdBit(w, w.hull, dx, dy); };
// the ship in layers: hull and deck under everybody, the mast at its foot, the near rail in front
function hdDrawWreck(k, x, y, L, st) {
  const w = hdW(k), n = 'hd_' + w.k; x = Math.round(x); y = Math.round(y);
  L.push([y + w.yb, () => wPivot(n, x, y)], [y + w.mast[1], () => wPivot(n + '_mast', x + w.mast[0], y + w.mast[1])], [y + w.yf, () => wPivot(n + '_rail', x, y)]);
  w.dcrate.forEach(([a, b], i) => L.push([y + b, () => wPivot((st && st.crates >> i) & 1 ? 'hd_looto' : 'hd_loot', x + a, y + b)]));
}
// write a hold into the cave layer; tx, ty is its top left tile. Every tile of the box is set, so nothing leaks in or out
const HDBOX = [], hdIn = (x, y) => { for (const b of HDBOX) if (x >= b[0] && y >= b[1] && x < b[2] && y < b[3]) return true; return false; }; // tiles the cave drawing leaves alone
function hdCarve(l, tx, ty) { l = hdL(l); if (!HDBOX.some(b => b[0] === tx && b[1] === ty)) HDBOX.push([tx, ty, tx + l.w, ty + l.h]); for (let j = 0; j < l.h; j++) for (let i = 0; i < l.w; i++) { const n = (ty + j) * CW + tx + i; CAVE[n] = CAVE0[n] = l.map[j][i] === '.' ? 0 : 4; } }
function hdDrawHold(l, tx, ty, L, st) {
  l = hdL(l); const X = tx * CT, Y = ty * CT; if (X > camX + VW + 40 || Y > camY + VH + 40 || X + l.w * CT < camX - 40 || Y + l.h * CT < camY - 40) return; st = st || {};
  L.push([-9e5, () => { wPivot('hd_hold' + HDL.indexOf(l), X, Y); }]); const put = (n, a, b, up) => L.push([Y + b * CT + (up || 0), () => wPivot('hd_' + n, X + a * CT, Y + b * CT)]);
  for (const [n, a, b] of l.props) put(n, a, b, n === 'ladder' ? -8 : n === 'bones' ? -6 : 0);
  l.crates.forEach(([a, b], i) => put((st.crates >> i) & 1 ? 'looto' : 'loot', a, b)); put(st.chest ? 'chesto' : 'chest', ...l.chest);
  for (const [a, b] of l.lamps) { put('lamp', a, b, -8); if (Math.random() < .02) G.parts.push({ x: X + a * CT, y: Y + b * CT - 12, vx: (Math.random() - .5) * 5, vy: -6, life: .6, col: '#ffd98a', layer: 1 }); }
}
// lights for the dark: [x, y, radius]
function hdLights(l, tx, ty, out) { l = hdL(l); const X = tx * CT, Y = ty * CT; for (const [a, b] of l.lamps) { const f = Math.sin(time * 5 + a) * 1.5; out.push([X + a * CT, Y + b * CT + 4, 52 + f], [X + a * CT, Y + b * CT + 34, 46 + f]); } out.push([X + (l.exit[0] + .5) * CT, Y + l.exit[1] * CT, 26]); }
XT.hold = { W: HDW, L: HDL, deck: hdDeck, hull: hdHull, carve: hdCarve };
