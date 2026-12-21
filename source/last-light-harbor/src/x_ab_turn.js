// ================= 8 facing directions for people and zombies =================
// The art is drawn facing the camera. The side, three-quarter and back views are made from it:
// the face rows are repainted (hair over the face for the back, one eye at the front edge for the side).
// Directions: 0 east, 1 south-east, 2 south, 3 south-west, 4 west, 5 north-west, 6 north, 7 north-east.
const DIR8 = [['e', 0], ['se', 0], [null, 0], ['se', 1], ['e', 1], ['ne', 1], ['n', 0], ['ne', 0]];
const OUTC = 0xff332a2b; // #2b2a33 as little-endian RGBA
function turnImg(src, v) {
  const w = src.width, h = src.height, g0 = src.getContext ? src.getContext('2d') : null;
  const c = mk(w, h, g => g.drawImage(src, 0, 0)), g = c.getContext('2d'), im = g.getImageData(0, 0, w, h), px32 = new Uint32Array(im.data.buffer);
  // big bosses are the small art drawn at 2x: work on the small grid
  const k = w % 2 === 0 && h % 2 === 0 && w >= 24 && h >= 28 ? 2 : 1;
  const W = w / k, H = h / k, at = (x, y) => px32[y * k * w + x * k];
  const put = (x, y, col) => { for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) px32[(y * k + j) * w + x * k + i] = col; };
  const eyeRow = H === 15 ? 3 : 4;
  const span = y => { let L = -1, R = -1; for (let x = 0; x < W; x++) if (at(x, y) === OUTC) { if (L < 0) L = x; R = x; } return R - L > 2 ? [L + 1, R - 1] : null; };
  const most = (rows, skip) => { const n = new Map(); for (const y of rows) { const s = y >= 0 && span(y); if (!s) continue; for (let x = s[0]; x <= s[1]; x++) { const q = at(x, y); if (q >>> 24 && q !== OUTC && q !== skip) n.set(q, (n.get(q) || 0) + 1); } }
    let b = null, bn = 0; for (const [q, m] of n) if (m > bn) { b = q; bn = m; } return b; };
  const skin = most([eyeRow + 1]) ?? OUTC, hair = most([eyeRow - 3, eyeRow - 2, eyeRow - 1]) ?? OUTC;
  let eye = OUTC; { const s = span(eyeRow); if (s) for (let x = s[0]; x <= s[1]; x++) { const q = at(x, eyeRow); if (q !== skin && q !== hair && q >>> 24) { eye = q; break; } } }
  for (let y = eyeRow - 1; y <= eyeRow + 1; y++) {
    const s = span(y); if (!s) continue; const [a, b] = s, n = b - a + 1, old = []; for (let x = a; x <= b; x++) old.push(at(x, y));
    for (let i = 0; i < n; i++) {
      let col = old[i];
      if (v === 'n' || v === 'ne') col = (v === 'ne' && i >= n - 2) ? skin : hair;
      else if (v === 'e') col = i < Math.floor(n * .4) ? hair : (y === eyeRow && i === n - 2) ? eye : skin;
      else if (v === 'se') col = i === 0 ? (old[0] === skin ? skin : hair) : old[i - 1];
      put(a + i, y, col);
    }
  }
  // a side step: show one leg forward when seen from the side
  if (v === 'e' || v === 'ne' || v === 'n') { /* legs read fine as they are at this size */ }
  g.putImageData(im, 0, 0);
  const eyes = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px32[y * w + x] === 0xff4d48e5) eyes.push([x, y]);
  c.eyes = (v === 'n' || v === 'ne') ? [] : eyes; return c;
}
function spr8(k, d) {
  const [v, f] = DIR8[d] || DIR8[2]; if (!v || !S[k]) return [k, false];
  const key = k + '~' + v; if (!S[key]) { const b = S[k]; try { addSpr(key, turnImg(b.img, v), b.o.ox, b.o.oy); } catch (e) { return [k, f]; } }
  return [key, !!f];
}
// which of the 8 directions a heading points to, with a little stickiness so sprites don't flicker on the borders
function dir8(o, hx, hy) {
  if (!hx && !hy) return o._d ?? 2;
  const a = Math.atan2(hy, hx), cur = o._d;
  if (cur != null) { let df = a - cur * Math.PI / 4; df = Math.atan2(Math.sin(df), Math.cos(df)); if (Math.abs(df) < Math.PI / 8 + .17) return cur; }
  return (o._d = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8);
}
// heading from movement, for everyone whose code only tracks left/right
function heading(o) {
  if (o._lx == null) { o._lx = o.x; o._ly = o.y; o.hx = (o.face || 0) * .3; o.hy = 1; }
  const dx = o.x - o._lx, dy = o.y - o._ly, d = Math.hypot(dx, dy); o._lx = o.x; o._ly = o.y;
  if (d > .05 && d < 30) { o.hx = o.hx * .6 + dx / d * .4; o.hy = o.hy * .6 + dy / d * .4; }
  return dir8(o, o.hx, o.hy);
}
function feet8(k, x, y, d, white, clip) { const [key, f] = spr8(k, d); return feet(key, x, y, f, white, clip); }
// the player's own facing (from aim or movement)
const pdir = p => dir8(p, p.fx, p.fy);
const backDir = d => d === 5 || d === 6 || d === 7;
XT.turn = { spr8, dir8, turnImg, sheet(ks, z = 6) { const order = [2, 1, 0, 7, 6, 5, 4, 3], cw = 36;
  const c = mk(order.length * cw * z, ks.length * cw * z, g => { g.imageSmoothingEnabled = false; g.fillStyle = '#7a9a5a'; g.fillRect(0, 0, 1e4, 1e4);
    ks.forEach((k, r) => order.forEach((d, i) => { const [key, f] = spr8(k, d), s = S[key]; if (!s) return; const im = f ? s.flip : s.img; g.drawImage(im, (i * cw + (cw - im.width) / 2) * z, (r * cw + cw - im.height - 2) * z, im.width * z, im.height * z); })); });
  return c.toDataURL(); } };
// the current transform in world units per screen unit (without the canvas's RS pixel density)
function worldM() { const M = ctx.getTransform(); return new DOMMatrix([M.a / RS, M.b / RS, M.c / RS, M.d / RS, M.e / RS, M.f / RS]); }
