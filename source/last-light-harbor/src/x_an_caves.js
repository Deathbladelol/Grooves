// Tide caves (art handoff v13): raised rock walls, wet stone floor, ore, gems, glowing algae and washed-up sea things.
// Look only: collision, mining, loot and the map are unchanged. Until the art has loaded, the old tiles are drawn.
const CVM = new Int8Array(256).fill(-1); [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,19,23,27,31,38,39,46,47,55,63,76,77,78,79,95,110,111,127,137,139,141,143,155,159,175,191,205,207,223,239,255].forEach((m, i) => { CVM[m] = i; });
const CVP = {"ladder":[0,0,24,42,12,38,1],"stal1":[25,0,22,23,11,19,1],"chest":[48,0,25,18,12,13,1],"algae1":[74,0,20,17,11,13,4],"stal2":[155,0,22,17,11,13,1],"amphora":[178,0,13,16,6,13,1],"anemone":[192,0,15,14,7,11,4],"coral1":[0,43,14,13,7,12,1],"coral2":[15,43,14,13,7,10,1],"gem1":[30,43,15,13,8,10,1],"gem3":[46,43,14,13,6,10,1],"algae2":[61,43,17,11,7,9,4],"gem2":[130,43,14,11,8,9,1],"kelp":[145,43,23,10,8,7,1],"ore2":[169,43,11,10,6,6,1],"ore1":[181,43,14,9,7,5,1],"ore3":[196,43,14,9,8,5,1],"scallop":[211,43,12,9,6,7,1],"conch":[224,43,15,8,7,6,1],"starfish":[240,43,12,8,6,5,1],"pebbles2":[0,57,14,7,9,5,1],"bones":[15,57,20,6,10,4,1],"pebbles1":[36,57,14,6,6,5,1]};   // name: [x, y, w, h, pivotX, pivotY, frames] in cave_props.png
const CVA = {}; let CVOK = false, CVMINED = null, CVMN = -1, CVLIT = [];
{ let n = 5; for (const k of ['floor', 'wall', 'shade', 'puddle', 'props']) { const im = new Image(); im.onload = () => { CVA[k] = im; if (!--n) CVOK = true; }; im.src = artURL('sprites/cave_' + k + '.png'); }
  const im = new Image(); im.onload = () => { CVA.crack = im; }; im.src = artURL('sprites/cave_crack.png'); }
LCOL.algae = '110,255,215'; CMC[0] = '#5d7284'; CMC[1] = '#25303c'; CMC[4] = '#141c28';
const cvSnap = v => Math.round(v * RS) / RS;
function cvProp(k, x, y, f = 0) { const s = CVP[k]; ctx.drawImage(CVA.props, s[0] + s[2] * (f % s[6]), s[1], s[2], s[3], cvSnap(x - s[4] / 2), cvSnap(y - s[5] / 2), s[2] / 2, s[3] / 2); }
// what lies on a floor tile: null, or [name, x, y, flat]. Decided by the tile's position, so it never moves.
function cvDecor(tx, ty) {
  const h = hash(tx * 3 + 911, ty * 5 + 77); if (h > .2) return null;
  if (CVMINED.has(ty * CW + tx)) return null;                       // a tile you dug out is bare rock
  const n = cAt(tx, ty - 1) !== 0, side = cAt(tx - 1, ty) !== 0 || cAt(tx + 1, ty) !== 0, s = cAt(tx, ty + 1) !== 0;
  const q = hash(tx * 7 + 13, ty * 11 + 5), glow = vn(tx / 9 + 40, ty / 9 + 90), x = tx * CT + 2.5 + hash(tx, ty + 31) * 3, y = ty * CT + 4 + hash(tx + 31, ty) * 3;
  if (n) {                                                         // at the foot of a wall: things that grow
    if (glow > .52) return q < .55 ? ['algae1', x, y] : q < .85 ? ['algae2', x, y] : ['anemone', x, y];
    return q < .22 ? ['stal1', x, y] : q < .42 ? ['stal2', x, y] : q < .54 ? ['coral1', x, y] : q < .66 ? ['coral2', x, y] : q < .78 ? ['algae2', x, y] : q < .86 ? ['amphora', x, y] : ['pebbles1', x, y, 1];
  }
  if (side || s) return h < .09 ? (q < .4 ? ['pebbles2', x, y, 1] : q < .7 ? ['kelp', x, y, 1] : ['pebbles1', x, y, 1]) : null;
  if (h < .035) return ['puddle', tx * CT + 4, ty * CT + 4, 1, Math.floor(q * 2.99)];
  if (h < .085) return q < .26 ? ['scallop', x, y, 1] : q < .46 ? ['conch', x, y, 1] : q < .64 ? ['starfish', x, y, 1] : q < .72 ? ['bones', x, y, 1] : q < .86 ? ['pebbles2', x, y, 1] : ['kelp', x, y, 1];
  return null;
}
// Rock and floor are kept as ready-made strips (16 tiles wide) and only redrawn when a tile near them changes.
const CVG = new Map(), CVR = new Map();
function cvSig(x0, y0, w, h) { let s = 17; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) s = Math.imul(s, 31) + (cAt(x, y) * 4 + (x < 0 || y < 0 || x >= CW || y >= CH ? 0 : CHP[y * CW + x])) | 0; return s; }
function cvKeep(map, key, sig, make, max) { let e = map.get(key); if (e && e.sig === sig) return e; if (!e && map.size >= max) map.delete(map.keys().next().value); e = make(); e.sig = sig; map.set(key, e); return e; }
// one 16 x 16 tile piece of floor: stone, wall shadows, and the list of what lies on it
function cvFloor(cx, cy) {
  return cvKeep(CVG, cy * 64 + cx, cvSig(cx * 16 - 1, cy * 16 - 1, 18, 18), () => { const list = [];
    const c = mk(256, 256, g => { for (let i = 0; i < 4; i++) g.drawImage(CVA.floor, (i & 1) * 128, (i >> 1) * 128);
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const tx = cx * 16 + i, ty = cy * 16 + j; if (cAt(tx, ty)) continue;
        const n = cAt(tx, ty - 1), w = cAt(tx - 1, ty), X = i * 16, Y = j * 16;
        if (n) g.drawImage(CVA.shade, 0, 0, 16, 16, X, Y, 16, 16); if (w) g.drawImage(CVA.shade, 16, 0, 16, 16, X, Y, 16, 16); else if (!n && cAt(tx - 1, ty - 1)) g.drawImage(CVA.shade, 32, 0, 16, 16, X, Y, 16, 16);
        const d = cvDecor(tx, ty); if (d) { d.i = ty * CW + tx; list.push(d); } } });
    return { c, list }; }, 40);
}
// one row of rock, 16 tiles wide, with 16 px of headroom for crystals
function cvRock(cx, ty) {
  return cvKeep(CVR, ty * 64 + cx, cvSig(cx * 16 - 1, ty - 1, 18, 3), () => { let any = false;
    const c = mk(264, 42, g => { const oy = (ty & 3) * 4;
      for (let k = 0; k < 16; k++) { const tx = cx * 16 + k, t = cAt(tx, ty); if (!t || tx >= CW) continue; any = true;
        const n = cAt(tx, ty - 1) !== 0, e = cAt(tx + 1, ty) !== 0, s = cAt(tx, ty + 1) !== 0, w = cAt(tx - 1, ty) !== 0, X = 4 + k * 16;
        let m = (n ? 1 : 0) | (e ? 2 : 0) | (s ? 4 : 0) | (w ? 8 : 0);
        if (n && e && cAt(tx + 1, ty - 1)) m |= 16; if (s && e && cAt(tx + 1, ty + 1)) m |= 32; if (s && w && cAt(tx - 1, ty + 1)) m |= 64; if (n && w && cAt(tx - 1, ty - 1)) m |= 128;
        g.drawImage(CVA.wall, CVM[m] * 16, (oy + (tx & 3)) * 26, 16, 26, X, 16, 16, 26);
        if (t === 4) { g.fillStyle = 'rgba(8,10,18,.5)'; g.fillRect(X, 16, 16, s ? 16 : 26); continue; }
        if (CHP[ty * CW + tx] < 2 && CVA.crack) g.drawImage(CVA.crack, 0, 0, 16, s ? 16 : 26, X, 16, 16, s ? 16 : 26); }
      for (let k = 0; k < 16; k++) { const tx = cx * 16 + k, t = cAt(tx, ty); if (t !== 2 && t !== 3) continue; const p = CVP[(t === 2 ? 'ore' : 'gem') + (1 + Math.floor(hash(tx + 5, ty + 9) * 2.99))];
        let shut = true; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (!cAt(tx + i, ty + j)) shut = false;
        g.globalAlpha = shut ? .5 : 1;                               // ore buried inside the rock is only a hint
        g.drawImage(CVA.props, p[0], p[1], p[2], p[3], 12 + k * 16 - p[4], 26 + (cAt(tx, ty + 1) ? 2 : 7) - p[5], p[2], p[3]); } });
    return { c: any ? c : null }; }, 260);
}
// floor, walls and decorations on screen. Walls go into the y-sorted list L, so they cover what stands behind them.
function caveGround(L, t0, t1, u0, u1) {
  if (wkHold(G.p.x, G.p.y)) return wkHoldBg();
  if (!CVOK) return false;
  const mined = G.x.mined || []; if (CVMN !== mined.length || !CVMINED) { CVMINED = new Set(mined); CVMN = mined.length; }
  if (CVA.seed !== SEED) { CVA.seed = SEED; CVG.clear(); CVR.clear(); }
  CVLIT = [];
  const c0 = Math.max(0, t0 >> 4), c1 = t1 >> 4, skip = new Set();
  for (const o of G.holes) if (vis(o.cx, o.cy)) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) skip.add((Math.floor(o.cy / CT) + j) * CW + Math.floor(o.cx / CT) + i);
  for (const o of G.cchests) if (vis(o.x, o.y)) skip.add(Math.floor((o.y + 4) / CT) * CW + Math.floor((o.x + 4) / CT));
  const lie = [];
  for (let cy = Math.max(0, (u0 - 1) >> 4); cy <= (Math.min(CH - 1, u1 + 2) >> 4); cy++) for (let cx = c0; cx <= c1; cx++) { const f = cvFloor(cx, cy); ctx.drawImage(f.c, 0, 0, 256, 256, cx * 128, cy * 128, 128, 128);
    for (const d of f.list) if (!skip.has(d.i) && vis(d[1], d[2], 24)) lie.push(d); }
  for (const d of lie) if (d[3]) {
    if (d[0] !== 'puddle') { cvProp(d[0], d[1], d[2]); continue; }
    const ph = hash(d[1], d[2]) * 5, t = (time + ph) % 4.2;        // a drip from the ceiling lands in it now and then
    ctx.drawImage(CVA.puddle, 32 * (Math.floor(time * 3 + ph) % 4), 18 * d[4], 32, 18, d[1] - 8, d[2] - 4.5, 16, 9);
    if (t < .42 && typeof fxFrame === 'function') fxFrame('ripple', Math.floor(t * 12), d[1], d[2]);
    else if (t > 4.0) { ctx.fillStyle = '#cfeaf2'; ctx.fillRect(d[1], Math.round(d[2] - (4.2 - t) * 150), .5, 2); }
  } else { const f = CVP[d[0]][6] > 1 ? Math.floor(time * 4 + d[1]) : 0; L.push([d[2], () => cvProp(d[0], d[1], d[2], f)]);
    if (d[0].startsWith('algae') || d[0] === 'anemone') CVLIT.push([d[1], d[2] - 5, (d[0] === 'algae1' ? 17 : 12) + Math.sin(time * 1.6 + d[1]) * 1.2, 'algae']); }
  for (let ty = u0; ty <= Math.min(CH, u1 + 1); ty++) L.push([ty * CT + CT - .01, () => { for (let cx = c0; cx <= c1; cx++) { const r = cvRock(cx, ty); if (r.c) ctx.drawImage(r.c, 0, 0, 264, 42, cx * 128 - 2, ty * CT - 13, 132, 21); } }]);
  return true;
}
function caveLadder(h) {
  if (!CVOK) return false;
  cvProp('ladder', h.cx, h.cy + 2);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';            // daylight falling down the hole, in three clear steps
  for (const [w, a] of [[15, .07], [10, .07], [5, .08]]) { ctx.fillStyle = `rgba(255,236,190,${a})`; ctx.beginPath(); ctx.moveTo(h.cx - w * .55, h.cy - 34); ctx.lineTo(h.cx + w * .55, h.cy - 34); ctx.lineTo(h.cx + w, h.cy + 3); ctx.lineTo(h.cx - w, h.cy + 3); ctx.fill(); }
  ctx.restore(); return true;
}
function caveChest(c) { if (!CVOK) return false; cvProp('chest', c.x + 4, c.y + 8); return true; }
const caveLights = () => CVOK ? CVLIT : [];
