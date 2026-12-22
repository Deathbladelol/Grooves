// Everything drawn at runtime: noise, surface textures, character sheets, icons.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

function makeRng(seed) {
  let s = seed >>> 0;
  const r = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(r.range(a, b + 1));
  r.pick = a => a[Math.floor(r() * a.length)];
  r.chance = p => r() < p;
  return r;
}

const Art = {};

// Tiling cloud noise, one independent field per channel. Every material samples it.
Art.noiseTexture = function () {
  const N = 256, out = new Uint8Array(N * N * 4), rng = makeRng(77);
  for (let ch = 0; ch < 4; ch++) {
    const f = new Float32Array(N * N);
    let amp = 1;
    for (let cells = 8; cells <= 128; cells *= 2, amp *= .52) {
      const g = Float32Array.from({ length: cells * cells }, rng), k = cells / N;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x * k, fy = y * k, x0 = fx | 0, y0 = fy | 0;
        let u = fx - x0, v = fy - y0; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
        f[y * N + x] += amp * lerp(lerp(g[y0 * cells + x0], g[y0 * cells + x1], u), lerp(g[y1 * cells + x0], g[y1 * cells + x1], u), v);
      }
    }
    let lo = 1e9, hi = -1e9;
    for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < f.length; i++) out[i * 4 + ch] = 255 * (f[i] - lo) / (hi - lo);
  }
  const t = new THREE.DataTexture(out, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
};

function canvasTexture(w, h, draw, repeat = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

Art.surfaces = function () {
  const r = makeRng(5), S = 256;
  const streaks = (c, n, col, len) => {
    for (let i = 0; i < n; i++) {
      c.strokeStyle = col; c.globalAlpha = r.range(.05, .3); c.lineWidth = r.range(.5, 2);
      const x = r() * S, y = r() * S; c.beginPath(); c.moveTo(x, y);
      c.quadraticCurveTo(x + r.range(-3, 3), y + len / 2, x + r.range(-2, 2), y + r() * len); c.stroke();
    }
    c.globalAlpha = 1;
  };
  const planks = (base, dark, light, n) => canvasTexture(S, S, c => {
    const w = S / n;
    for (let i = 0; i < n; i++) {
      c.fillStyle = base[i % base.length]; c.fillRect(i * w, 0, w + 1, S);
      c.save(); c.beginPath(); c.rect(i * w, 0, w, S); c.clip();
      for (let k = 0; k < 10; k++) {
        c.strokeStyle = k % 3 ? dark : light; c.globalAlpha = r.range(.12, .45); c.lineWidth = r.range(1, 3);
        const x = i * w + r() * w, b = r.range(-6, 6);
        c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + b, S * .3, x - b, S * .7, x, S); c.stroke();
      }
      c.globalAlpha = .8; c.fillStyle = dark; c.fillRect(i * w, 0, 3, S);
      c.globalAlpha = .4; c.fillStyle = light; c.fillRect(i * w + 3, 0, 3, S);
      c.restore();
    }
  });
  return {
    wood: planks(['#b9793f', '#a9682f', '#c78a4c', '#9c5f30'], '#4b2817', '#eec07c', 4),
    dark: planks(['#6b4a37', '#5c3e30', '#75513b'], '#241612', '#a87c58', 5),
    grey: planks(['#968878', '#867869', '#a39582'], '#433830', '#d2c6b2', 5),
    metal: canvasTexture(S, S, c => {
      for (let i = 0; i < 10; i++) {
        const w = S / 10, g = c.createLinearGradient(i * w, 0, (i + 1) * w, 0);
        g.addColorStop(0, '#3f5768'); g.addColorStop(.35, '#8fa9b6'); g.addColorStop(.6, '#7693a4'); g.addColorStop(1, '#4a6476');
        c.fillStyle = g; c.fillRect(i * w, 0, w + 1, S);
      }
      streaks(c, 120, '#2b3a48', 90); streaks(c, 50, '#8a5a3c', 70);
      c.fillStyle = 'rgba(30,40,55,.5)'; c.fillRect(0, 0, S, 3);
    }),
    tile: canvasTexture(S, S, c => {
      c.fillStyle = '#4d4b52'; c.fillRect(0, 0, S, S);
      const n = 4, w = S / n;
      for (let y = -1; y <= n; y++) for (let x = 0; x < n; x++) {
        c.fillStyle = r.pick(['#5d5a5f', '#6a6563', '#54525a', '#716a62']);
        c.strokeStyle = '#231f28'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(x * w, y * w); c.lineTo(x * w, y * w + w * .8);
        c.quadraticCurveTo(x * w + w / 2, y * w + w * 1.25, x * w + w, y * w + w * .8); c.lineTo(x * w + w, y * w);
        c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(230,220,215,.28)'; c.beginPath(); c.moveTo(x * w + w * .3, y * w + 12); c.lineTo(x * w + w * .3, y * w + w * .75); c.stroke();
      }
    }),
    plaster: canvasTexture(S, S, c => { c.fillStyle = '#cdbfae'; c.fillRect(0, 0, S, S); streaks(c, 140, '#7c6656', 60); streaks(c, 60, '#fff6e6', 40); }),
    concrete: canvasTexture(S, S, c => { c.fillStyle = '#97949c'; c.fillRect(0, 0, S, S); streaks(c, 120, '#4c4a55', 30); streaks(c, 80, '#d6d2da', 20); }),
    lattice: canvasTexture(S, S, c => {
      c.fillStyle = '#e8c98e'; c.fillRect(0, 0, S, S);
      c.fillStyle = '#7a4424';
      for (let i = 0; i < 8; i++) c.fillRect(i * 32 + 10, 0, 13, S);
      c.fillRect(0, 0, S, 16); c.fillRect(0, S - 52, S, 52); c.fillRect(0, 98, S, 11);
      c.fillRect(0, 0, 12, S); c.fillRect(S - 12, 0, 12, S);
      streaks(c, 60, '#3b1d10', 80);
    }),
    blank: canvasTexture(4, 4, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); }),
  };
};

// ---------- characters ----------
const INK = '#2a1a24';
const CELL_W = 192, CELL_H = 240;

function chibi(c, o, a, f) {
  const cx = 64, foot = 150, s = Math.sin(f / 4 * TAU), dx = Math.cos(a), dy = Math.sin(a);
  const front = dy > -.35, bob = Math.abs(s) * 3, W = o.wide || 1, lean = o.zombie ? dx * 4 : 0;
  c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 2.6;
  const P = (fill, path, stroke = true) => { c.beginPath(); path(); c.fillStyle = fill; c.fill(); if (stroke) c.stroke(); };
  const E = (fill, x, y, rx, ry, stroke = true, rot = 0) => P(fill, () => c.ellipse(x, y, rx, ry, rot, 0, TAU), stroke);
  const limb = (col, x0, y0, x1, y1, w) => {
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
    c.strokeStyle = INK; c.lineWidth = w + 5; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.6;
  };
  // legs
  if (!o.robe) for (const k of [-1, 1]) {
    const up = Math.max(0, k * s) * 7;
    P(o.pants, () => c.roundRect(cx + k * 9 * W - 6 * W, foot - 25 - up, 12 * W, 17, 4));
    P(o.boots, () => c.roundRect(cx + k * 9 * W - 7 * W + dx * 2, foot - 12 - up, 14 * W, 11, 5));
  }
  const shY = foot - 56 - bob, hy = foot - 88 - bob;
  const arms = () => {
    if (o.zombie) {
      for (const k of [-1, 1]) {
        const sx = cx + lean - dy * k * 13 * W + (front ? 0 : 2), L = 27 + k * s * 4;
        limb(o.skin, sx, shY + 10, sx + dx * L, shY + 11 + dy * L * .7 + k * 2, 8 * W);
        limb(o.coat, sx, shY + 10, sx + dx * L * .45, shY + 10 + dy * L * .32, 9 * W);
      }
    } else {
      const gx = cx + dx * 9, gy = foot - 36 + dy * 5 - bob, ex = gx + dx * 31, ey = gy + dy * 25;
      limb('#59606e', gx, gy, ex, ey, 6);
      limb('#8d5a35', gx - dx * 4, gy - dy * 3, gx + dx * 8, gy + dy * 6, 8);
      c.strokeStyle = '#c9d2de'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(gx + dx * 10, gy + dy * 8 - 2); c.lineTo(ex, ey - 2); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 2.6;
      E(o.skin, gx + dx * 2 - dy * 3, gy + 3, 5, 5); E(o.skin, gx + dx * 17, gy + dy * 13 + 2, 5, 5);
    }
  };
  if (!front) arms();
  // body
  const hem = o.robe ? foot - 3 : foot - 17;
  P(o.coat, () => {
    c.moveTo(cx - 13 * W + lean, shY); c.quadraticCurveTo(cx + lean, shY - 6, cx + 13 * W + lean, shY);
    c.quadraticCurveTo(cx + 21 * W, shY + 18, cx + 21 * W, hem);
    if (o.zombie) for (let i = 5; i >= -5; i--) c.lineTo(cx + i * 4 * W, hem + (i & 1 ? 4 : -4));
    else c.quadraticCurveTo(cx, hem + 7, cx - 21 * W, hem);
    c.quadraticCurveTo(cx - 21 * W, shY + 18, cx - 13 * W + lean, shY);
  });
  c.save(); c.clip();
  c.globalAlpha = .28; c.fillStyle = '#3a1f3d'; c.fillRect(cx + 4 * W, shY - 8, 40, 80);
  c.globalAlpha = 1;
  if (o.vest) { c.fillStyle = o.vest; c.fillRect(cx - 40, shY + 12, 80, 6); c.fillRect(cx - 40, shY + 26, 80, 6); }
  if (o.trim) { c.strokeStyle = o.trim; c.lineWidth = 3; c.beginPath(); c.moveTo(cx + dx * 9, shY); c.lineTo(cx + dx * 9, hem + 5); c.stroke(); }
  if (o.stain) { c.fillStyle = o.stain; c.globalAlpha = .75; c.beginPath(); c.ellipse(cx + 5, shY + 22, 9, 12, .4, 0, TAU); c.ellipse(cx - 9, hem - 4, 7, 5, 0, 0, TAU); c.fill(); }
  c.restore();
  if (o.scarf) {
    P(o.scarf, () => { const t = -dx * 16; c.moveTo(cx + t * .5 - 4, shY); c.quadraticCurveTo(cx + t * 1.6, shY + 8, cx + t * 1.9 + s * 3, shY + 24); c.lineTo(cx + t * 1.2 + s * 3 + 6, shY + 25); c.lineTo(cx + t * .3 + 5, shY + 2); });
    E(o.scarf, cx, shY + 1, 18, 8);
  }
  if (front) arms();
  // head
  const hx = cx + lean * 2, R = o.head || 1;
  c.save(); c.translate(hx, hy); if (o.zombie) c.rotate(.09 * Math.sin(a * 3 + 1) + s * .05); c.scale(R, R);
  if (o.bun) { E(o.hair, -dx * 5, -36, 13, 11); c.strokeStyle = o.hairDark; c.beginPath(); c.arc(-dx * 5, -36, 6, .5, 4); c.stroke(); c.strokeStyle = INK; }
  if (o.longHair) P(o.hair, () => { c.moveTo(-34, 0); c.quadraticCurveTo(-42, 40, -30, 66); c.lineTo(30, 66); c.quadraticCurveTo(42, 40, 34, 0); });
  E(o.hair, -dx * 2, 0, 35, 33);
  if (front) {
    const fx = dx * 10, fy = 8 + Math.min(0, dy) * 5;
    c.save(); c.beginPath(); c.ellipse(-dx * 2, 0, 34, 32, 0, 0, TAU); c.clip();
    E(o.skin, fx, fy, 27, 23);
    c.fillStyle = o.blush; c.globalAlpha = .4;
    for (const k of [-1, 1]) { c.beginPath(); c.ellipse(fx + dx * 4 + k * 16, fy + 11, 5, 3, 0, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    for (const k of [-1, 1]) {
      const ex = fx + dx * 7 + k * 11, ey = fy + 3;
      if (o.zombie) {
        const q = k > 0 ? 6.2 : 4.6;
        E('#1b1220', ex, ey, q + 1.5, q + 2.5, false); E(o.eye, ex + dx * 2, ey + dy, q * .55, q * .62, false);
      } else {
        E('#1b1220', ex, ey, 4, 7.4, false); E('#fff', ex - 1.2, ey - 3, 1.4, 2, false);
      }
    }
    if (o.zombie) {
      P('#2c0f1c', () => c.ellipse(fx + dx * 7, fy + 15, 8, 4 + Math.abs(s) * 2, .1, 0, TAU));
      c.fillStyle = '#e9e4d2'; for (let i = -2; i < 3; i++) c.fillRect(fx + dx * 7 + i * 3.2 - 1, fy + 11.5, 2, 3);
    }
    c.restore();
    // fringe
    P(o.hair, () => {
      c.moveTo(-35, 6); c.bezierCurveTo(-38, -44, 38, -44, 34, 6);
      const t = o.zombie ? [[24, -4], [18, 6], [10, -8], [2, 3], [-6, -9], [-15, 5], [-22, -6], [-29, 9]] : [[29, 14], [24, -3], [13, 3], [4, -7], [-5, 3], [-15, -5], [-24, 1], [-30, 14]];
      for (const [x, y] of t) c.lineTo(x + dx * 7, y);
    });
  }
  c.strokeStyle = o.shine; c.lineWidth = 4; c.globalAlpha = .55;
  c.beginPath(); c.arc(-3 - dx * 3, 1, 25, -2.35, -1.25); c.stroke(); c.globalAlpha = 1;
  c.strokeStyle = INK; c.lineWidth = 2.6;
  if (o.hat === 'helmet') {
    P(o.hatCol, () => { c.moveTo(-37, -8); c.bezierCurveTo(-38, -50, 38, -50, 37, -8); c.closePath(); });
    P(o.hatCol, () => c.ellipse(dx * 8, -8, 38, 7, 0, 0, TAU)); P(o.hatCol, () => c.roundRect(-5, -43, 10, 32, 5));
  } else if (o.hat === 'beanie') {
    P(o.hatCol, () => { c.moveTo(-36, -8); c.bezierCurveTo(-36, -48, 36, -48, 36, -8); c.closePath(); });
    P('#e9dfe2', () => c.roundRect(-38, -14, 76, 11, 5)); E('#e9dfe2', 0, -40, 7, 7);
  } else if (o.hat === 'straw') {
    E('#c9a25c', 0, -13, 49, 12); P('#dcb970', () => { c.moveTo(-27, -15); c.quadraticCurveTo(-18, -44, 0, -45); c.quadraticCurveTo(18, -44, 27, -15); c.closePath(); });
  } else if (o.hat === 'ice') {
    for (const [x, h, q] of [[-26, 26, -.5], [-12, 38, -.2], [3, 46, .05], [17, 36, .25], [29, 24, .55]])
      P('#bfe4f5', () => { c.moveTo(x - 7, -20); c.lineTo(x + q * h, -22 - h); c.lineTo(x + 7, -20); });
  }
  c.restore();
}

Art.looks = {
  girl: { skin: '#fff4ec', blush: '#ff8f8f', hair: '#b72d4b', hairDark: '#6f1731', shine: '#ff93a0', coat: '#dfb27a', trim: '#a96f3e', scarf: '#db1f34', pants: '#5d4a55', boots: '#f0e6e2', bun: true },
  walker: { zombie: 1, skin: '#8ba79f', blush: '#5b3a5a', eye: '#f7e27a', hair: '#4b4652', shine: '#90909f', coat: '#6c6f86', stain: '#6b1730', pants: '#3f3f50', boots: '#2f2a35' },
  farmer: { zombie: 1, skin: '#96a88a', blush: '#5b3a5a', eye: '#f7e27a', hair: '#5a4a3e', shine: '#a08d78', coat: '#5b7260', stain: '#6b1730', pants: '#4a4438', boots: '#2f2a35', hat: 'straw' },
  runner: { zombie: 1, skin: '#a9a3b8', blush: '#7a2f4a', eye: '#ff6a4a', hair: '#2e2634', shine: '#7d6f8f', coat: '#a83e3c', trim: '#f1e8e4', stain: '#4a1022', pants: '#33364e', boots: '#e4dbe0', hat: 'beanie', hatCol: '#39507e' },
  spitter: { zombie: 1, skin: '#a58fc0', blush: '#4d1d6b', eye: '#e79bff', hair: '#3b2a55', shine: '#9d83c9', coat: '#4f4075', stain: '#9a3dd8', pants: '#33294a', boots: '#241c33', head: 1.12 },
  bloater: { zombie: 1, skin: '#c9a06a', blush: '#b0432a', eye: '#fff0a0', hair: '#5a3a2a', shine: '#b98a5a', coat: '#b5582f', stain: '#ffb03a', pants: '#573226', boots: '#2f2024', wide: 1.55 },
  brute: { zombie: 1, skin: '#7d938f', blush: '#4d3a4a', eye: '#ffb03a', hair: '#35323c', shine: '#858591', coat: '#d0692b', vest: '#f4e9a2', stain: '#5a1426', pants: '#3b4458', boots: '#2b2630', wide: 1.5, head: .92, hat: 'helmet', hatCol: '#ead9b4' },
  foreman: { zombie: 1, skin: '#74908f', blush: '#4d3a4a', eye: '#ff4a3a', hair: '#2e2a35', shine: '#858591', coat: '#3f5a86', vest: '#ffd23f', stain: '#5a1426', pants: '#2f3448', boots: '#231f2a', wide: 1.55, hat: 'helmet', hatCol: '#f2b92e' },
  widow: { zombie: 1, skin: '#dfe6f2', blush: '#9a7fb5', eye: '#ff3a5a', hair: '#17131f', shine: '#5d5a86', coat: '#eef0fa', trim: '#b51f3e', stain: '#8f1431', pants: '#fff', boots: '#fff', robe: true, longHair: true },
  thaw: { zombie: 1, skin: '#5f7f9c', blush: '#22324f', eye: '#ff4030', hair: '#24344f', shine: '#8fc8ea', coat: '#3c5878', stain: '#a9dcf2', pants: '#22324f', boots: '#1a2338', wide: 1.6, hat: 'ice' },
};

Art.sheet = function (look, dirs) {
  const tex = canvasTexture(CELL_W * dirs, CELL_H * 4, c => {
    for (let d = 0; d < dirs; d++) for (let f = 0; f < 4; f++) {
      c.save(); c.translate(d * CELL_W, f * CELL_H);
      c.beginPath(); c.rect(1, 1, CELL_W - 2, CELL_H - 2); c.clip();
      c.scale(CELL_W / 128, CELL_H / 160); chibi(c, look, d / dirs * TAU, f); c.restore();
    }
  }, false);
  return tex;
};

// One shared upright quad per (direction, frame); sprites animate by swapping geometry.
Art.quads = function (dirs, stretch) {
  const w = 1.72, h = w * 160 / 128 * stretch, out = [];
  for (let d = 0; d < dirs; d++) {
    out.push([]);
    for (let f = 0; f < 4; f++) {
      const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setXY(i, (d + uv.getX(i)) / dirs, 1 - (f + 1 - uv.getY(i)) / 4);
      g.translate(0, h / 2 - h * 9 / 160, 0); g.rotateY(Math.PI / 4);
      out[d].push(g);
    }
  }
  return out;
};

// ---------- interface icons (24x24 paths) ----------
Art.icons = {
  gun: 'M2 8h17v4h-7l-1 3H8l-1 5H3l1-7H2z',
  heart: 'M12 21C4 15 2 11 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3-2 7-10 13z',
  flame: 'M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 2-3 2-6 1-10z',
  flake: 'M11 2h2v5l3-2 1 2-4 3v1l1-.5 4-2.500 1-3 2 .5-.6 2.500 2.500 1-1 2-3-.5L14 13l5 3 .5-2.500 2 .5-.5 5-5 .5-.5-2 2.500-1-5-3v9h-2v-9l-5 3 2.500 1-.5 2-5-.5L2 14l2-.5L4.500 16l5-3-4-2.500-3 .5-1-2L4 8l-.6-2.500 2-.5 1 3 4 2.500v-1L6 7l1-2 4 2z',
  boot: 'M6 2h7v10l7 3c2 1 2 3 2 5H5z',
  bolt: 'M14 1 4 14h7l-2 9 11-14h-7z',
  star: 'm12 2 3 7 7 .6-5.400 4.700L18.300 22 12 18l-6.300 4 1.700-7.700L2 9.600 9 9z',
  lantern: 'M9 2h6v2h-6zM7 5h10c4 4 4 9 0 13H7C3 14 3 9 7 5zm2 14h6v3H9z',
  box: 'M2 7l10-5 10 5v11l-10 5L2 18zm2.500 1.200L12 12l7.500-3.800L12 4.500z',
  coin: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 6h4v8h-4z',
  skull: 'M12 2C6 2 3 6 3 11c0 3 1 5 3 6v4h12v-4c2-1 3-3 3-6 0-5-3-9-9-9zM8 9a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zm8 0a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z',
  shield: 'M12 2 3 5v7c0 5 4 8 9 10 5-2 9-5 9-10V5z',
};
Art.icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${Art.icons[n]}"/></svg>`;
