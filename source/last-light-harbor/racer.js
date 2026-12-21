// Turbo Dust Rally: the arcade game inside the camp's arcade cabinet.
// Top-down dirt rally: 3 laps against 3 rivals. Opened by the island game with Rally.open({ muted, onPrize, onExit }).
(() => {
  const $ = id => document.getElementById(id);
  const LAPS = 3, ROAD = 19, CURB = 23;
  const TRACKS = [
    { name: 'Pine Ridge', d: 'Fast forest loop', seed: 11, R: 430, ground: ['#8fc25a', '#7fb04f', '#9ccf62'], road: ['#c9a06a', '#b98f5c', '#d6ad75'], deco: 'tree', night: false },
    { name: 'Red Canyon', d: 'Tight turns between the rocks', seed: 29, R: 470, ground: ['#d9875a', '#c97a4f', '#e39a6a'], road: ['#f0d29a', '#e3c47f', '#f7dfae'], deco: 'rock', night: false },
    { name: 'Moonlight Dunes', d: 'Night stage. Trust your headlights', seed: 47, R: 450, ground: ['#e9cf8e', '#dcc07c', '#f3dc9e'], road: ['#b98f5c', '#a87f50', '#c9a06a'], deco: 'cactus', night: true },
  ];
  const CARS = [['#e5484d', '#b8363b'], ['#5ab0ff', '#2a6fb0'], ['#ffd24a', '#d9a520'], ['#4fa04a', '#3d8a43']];
  const NAMES = ['You', 'Blue Comet', 'Gold Rush', 'Green Viper'];
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mk = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return c; };
  function pat(rows, map) {
    const w = Math.max(...rows.map(r => r.length)), h = rows.length;
    const on = (x, y) => x >= 0 && y >= 0 && y < h && x < rows[y].length && rows[y][x] !== '.';
    return mk(w + 2, h + 2, g => { g.fillStyle = '#2b2a33';
      for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x + 1, y + 1, 1, 1);
      rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') { g.fillStyle = map[r[x]]; g.fillRect(x + 1, y + 1, 1, 1); } }); });
  }
  // car sprite (pointing up), pre-rotated into 32 crisp frames
  const CAR = ['.y...y.', 'krrrrrk', 'krcccrk', '.rcccr.', '.rrwrr.', '.rrrrr.', '.rdddr.', 'krrrrrk', 'k.ddd.k'];
  const FR = 32;
  function carFrames(col) {
    const base = pat(CAR, { r: col[0], d: col[1], c: '#7fd6e6', w: '#ffffff', y: '#fff6c2', k: '#2b2a33' });
    const bw = base.width, bh = base.height, src = base.getContext('2d').getImageData(0, 0, bw, bh).data, S = 15;
    return Array.from({ length: FR }, (_, f) => mk(S, S, g => {
      const a = f / FR * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), im = g.createImageData(S, S);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const dx = x - S / 2 + .5, dy = y - S / 2 + .5, sx = Math.round(bw / 2 - .5 + dx * ca + dy * sa), sy = Math.round(bh / 2 - .5 - dx * sa + dy * ca);
        if (sx < 0 || sy < 0 || sx >= bw || sy >= bh) continue; const p = (sy * bw + sx) * 4, q = (y * S + x) * 4;
        if (src[p + 3]) { im.data[q] = src[p]; im.data[q + 1] = src[p + 1]; im.data[q + 2] = src[p + 2]; im.data[q + 3] = 255; }
      }
      g.putImageData(im, 0, 0);
    }));
  }
  const DECO = {
    tree: pat(['..ggg..', '.gGggg.', 'gGgggGg', 'gggGggg', '.ggggg.', '...b...', '...b...'], { g: '#3d8a43', G: '#6fbf5a', b: '#8f522b' }),
    rock: pat(['..sss..', '.sSSss.', 'sSSssss', 'ssssssd', '.sdddd.'], { s: '#9a6a4f', S: '#c48a66', d: '#7a4f3a' }),
    cactus: pat(['..g..', 'g.g..', 'g.g.g', 'ggg.g', '..ggg', '..g..', '..g..'], { g: '#4fa04a' }),
    tire: pat(['.kkk.', 'kwkwk', '.kkk.'], { k: '#2b2a33', w: '#8d8a99' }),
  };
  let frames = null;

  // ---------- state ----------
  let root, cv, g, mm, mg, open = false, opts = {}, raf = 0, last = 0, VW = 320, VH = 200, SC = 2;
  let T, track, trackCv, tg, mmBase, cars, me, state = 'menu', t0 = 0, raceT = 0, count = 0, parts = [], shake = 0, results = null, wrongT = 0, lapStart = 0, lapTimes = [];
  const inp = { left: 0, right: 0, gas: 0, brake: 0, drift: 0 };
  const keys = {};
  let ac = null, eng = null, engG = null;

  function build(ti) {
    T = TRACKS[ti]; const r = rng(T.seed), N0 = 11, ctrl = [];
    for (let i = 0; i < N0; i++) { const a = i / N0 * Math.PI * 2 + (r() - .5) * .3, rad = T.R * (.5 + r() * .5); ctrl.push([Math.cos(a) * rad * 1.4, Math.sin(a) * rad]); }
    const pts = [];
    for (let i = 0; i < N0; i++) {
      const p0 = ctrl[(i - 1 + N0) % N0], p1 = ctrl[i], p2 = ctrl[(i + 1) % N0], p3 = ctrl[(i + 2) % N0];
      const steps = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3);
      for (let s = 0; s < steps; s++) { const t = s / steps, t2 = t * t, t3 = t2 * t;
        pts.push([.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                  .5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); }
    }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const M = 140, W = Math.ceil(x1 - x0 + M * 2), H = Math.ceil(y1 - y0 + M * 2);
    const P = pts.map(([x, y]) => ({ x: x - x0 + M, y: y - y0 + M }));
    const mask = new Uint8Array(W * H), cidx = new Uint16Array(W * H);
    for (let k = 0; k < P.length; k++) { const cx = P[k].x | 0, cy = P[k].y | 0;
      for (let dy = -CURB; dy <= CURB; dy++) for (let dx = -CURB; dx <= CURB; dx++) { const d2 = dx * dx + dy * dy, i = (cy + dy) * W + cx + dx; if (d2 <= CURB * CURB && !mask[i]) { mask[i] = 2; cidx[i] = k; } } }
    for (let k = 0; k < P.length; k++) { const cx = P[k].x | 0, cy = P[k].y | 0;
      for (let dy = -ROAD; dy <= ROAD; dy++) for (let dx = -ROAD; dx <= ROAD; dx++) if (dx * dx + dy * dy <= ROAD * ROAD) mask[(cy + dy) * W + cx + dx] = 1; }
    trackCv = mk(W, H, () => {}); tg = trackCv.getContext('2d');
    const im = tg.createImageData(W, H), D = im.data, GC = T.ground.map(hex), RC = T.road.map(hex), red = hex('#e5484d'), wht = hex('#f4f1d8');
    for (let i = 0; i < W * H; i++) {
      const x = i % W, y = i / W | 0, h = ((Math.imul(x, 374761393) + Math.imul(y, 668265263)) ^ T.seed * 977) >>> 0, rr = (Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) % 100;
      const c = mask[i] === 1 ? (rr < 8 ? RC[1] : rr > 96 ? RC[2] : RC[0]) : mask[i] === 2 ? ((cidx[i] / 6 | 0) % 2 ? red : wht) : (rr < 6 ? GC[1] : rr > 97 ? GC[2] : GC[0]);
      D[i * 4] = c[0]; D[i * 4 + 1] = c[1]; D[i * 4 + 2] = c[2]; D[i * 4 + 3] = 255;
    }
    // start line (checkered)
    const a0 = P[0], a1 = P[3], tl = Math.hypot(a1.x - a0.x, a1.y - a0.y), tx = (a1.x - a0.x) / tl, ty = (a1.y - a0.y) / tl;
    for (let s = -ROAD; s <= ROAD; s++) for (let u = -3; u <= 2; u++) { const x = Math.round(a0.x - ty * s + tx * u), y = Math.round(a0.y + tx * s + ty * u), i = (y * W + x) * 4, c = ((Math.floor((s + 30) / 3) + Math.floor((u + 3) / 3)) & 1) ? [255, 255, 255] : [43, 42, 51]; D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; }
    tg.putImageData(im, 0, 0);
    // scenery off the road
    const deco = [], ok = (x, y, m) => { for (let k = 0; k < P.length; k += 3) if (Math.abs(P[k].x - x) < m && Math.abs(P[k].y - y) < m && Math.hypot(P[k].x - x, P[k].y - y) < m) return false; return true; };
    for (let k = 0; k < 900 && deco.length < 170; k++) { const x = 20 + r() * (W - 40), y = 20 + r() * (H - 40); if (ok(x, y, CURB + 10)) deco.push({ x, y, k: T.deco, solid: true }); }
    for (let k = 47; k < P.length - 60; k += 47) { const p = P[k], q = P[(k + 4) % P.length], l = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = -(q.y - p.y) / l, ny = (q.x - p.x) / l;
      for (const sd of [-1, 1]) { const x = p.x + nx * sd * (CURB + 6), y = p.y + ny * sd * (CURB + 6); if (ok(x, y, CURB + 3)) deco.push({ x, y, k: 'tire', solid: true }); } }
    track = { P, N: P.length, W, H, mask, deco, gate: [{ x: a0.x - ty * (CURB + 3), y: a0.y + tx * (CURB + 3) }, { x: a0.x + ty * (CURB + 3), y: a0.y - tx * (CURB + 3) }] };
    tbuf = new Uint32Array(tg.getImageData(0, 0, W, H).data.buffer); buildPano();
    // minimap
    const s = Math.min(70 / W, 50 / H); mm.width = Math.ceil(W * s) + 6; mm.height = Math.ceil(H * s) + 6; track.ms = s;
    mmBase = mk(mm.width, mm.height, gg => { gg.fillStyle = 'rgba(43,42,51,.75)'; gg.fillRect(0, 0, mm.width, mm.height); gg.strokeStyle = '#f4f1d8'; gg.lineWidth = 2; gg.beginPath(); P.forEach((p, i) => i ? gg.lineTo(p.x * s + 3, p.y * s + 3) : gg.moveTo(p.x * s + 3, p.y * s + 3)); gg.closePath(); gg.stroke(); });
  }
  const onRoad = (x, y) => { if (x < 0 || y < 0 || x >= track.W || y >= track.H) return 0; return track.mask[(y | 0) * track.W + (x | 0)]; };

  function newRace() {
    const { P, N } = track; cars = [];
    for (let i = 0; i < 4; i++) {
      const sl = [2, 0, 1, 3][i], k = (N - 10 - (sl >> 1) * 14) % N, p = P[k], q = P[(k + 3) % N], l = Math.hypot(q.x - p.x, q.y - p.y), nx = -(q.y - p.y) / l, ny = (q.x - p.x) / l, side = sl % 2 ? 1 : -1;
      cars.push({ i, x: p.x + nx * side * 8, y: p.y + ny * side * 8, a: Math.atan2(q.x - p.x, -(q.y - p.y)), vx: 0, vy: 0, idx: k, prog: k - N, ai: i > 0, pow: i ? [0, .93, .9, .96][i] : 1, lane: (i - 1.5) * 4, fin: 0, slip: 0, spd: 0, on: 1, bump: 0 });
    }
    me = cars[0]; parts = []; results = null; raceT = 0; count = 3.99; state = 'count'; lapTimes = []; lapStart = 0; wrongT = 0;
    tg && (track.skid = 0);
    showMenu(null); $('rmsg').textContent = '';
  }

  function drive(c, I, dt) {
    let fx = Math.sin(c.a), fy = -Math.cos(c.a), fwd = c.vx * fx + c.vy * fy, lat = c.vx * -fy + c.vy * fx;
    const on = onRoad(c.x, c.y), maxF = (on ? 158 : 82) * c.pow;
    if (I.gas && fwd < maxF) fwd += 155 * dt;
    if (I.brake) fwd -= (fwd > 0 ? 270 : 95) * dt;
    fwd = Math.max(-48, fwd);
    fwd *= 1 - (on ? .3 : 1.7) * dt; if (!I.gas && !I.brake) fwd *= 1 - .7 * dt;
    if (fwd > maxF + 5) fwd -= 120 * dt;
    lat *= Math.exp(-(I.drift ? 1.8 : on ? 9 : 4.5) * dt);
    if (I.drift && Math.abs(fwd) > 30) fwd *= 1 - .45 * dt;
    c.a += I.steer * 2.8 * Math.min(1, Math.abs(fwd) / 40) * Math.sign(fwd || 1) * (I.drift ? 1.3 : 1) * dt;
    fx = Math.sin(c.a); fy = -Math.cos(c.a);
    c.vx = fx * fwd - fy * lat; c.vy = fy * fwd + fx * lat;
    let nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
    for (const d of track.deco) if (d.solid && Math.abs(d.x - nx) < 7 && Math.abs(d.y - 2 - ny) < 7) { const dx = nx - d.x, dy = ny - d.y + 2, l = Math.hypot(dx, dy) || 1; if (l < 6) { nx = d.x + dx / l * 6; ny = d.y - 2 + dy / l * 6; c.vx *= -.3; c.vy *= -.3; if (c === me && c.bump <= 0) { shake = .25; beep(90, .12, 'square', .06); c.bump = .3; } } }
    c.x = Math.max(6, Math.min(track.W - 6, nx)); c.y = Math.max(6, Math.min(track.H - 6, ny));
    c.slip = Math.abs(lat); c.spd = fwd; c.on = on; c.bump = Math.max(0, c.bump - dt);
  }
  function aiInput(c) {
    const { P, N } = track, look = 14 + Math.min(14, Math.abs(c.spd) / 9), t = P[(c.idx + look | 0) % N], q = P[(c.idx + look + 3 | 0) % N];
    const l = Math.hypot(q.x - t.x, q.y - t.y) || 1, tx = t.x - (q.y - t.y) / l * c.lane, ty = t.y + (q.x - t.x) / l * c.lane;
    let diff = Math.atan2(tx - c.x, -(ty - c.y)) - c.a; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
    const lead = c.prog - me.prog; c.pow = c === me ? .95 : [0, .93, .9, .96][c.i] + (lead < -60 ? .06 : lead > 80 ? -.05 : 0);
    return { steer: Math.max(-1, Math.min(1, diff * 2.6)), gas: !(Math.abs(diff) > .75 && c.spd > 75), brake: Math.abs(diff) > 1.1 && c.spd > 60, drift: false };
  }
  function progress(c, dt) {
    const { P, N } = track; let best = c.idx, bd = 1e9;
    for (let o = -25; o <= 60; o++) { const k = ((c.idx + o) % N + N) % N, d = (P[k].x - c.x) ** 2 + (P[k].y - c.y) ** 2; if (d < bd) { bd = d; best = k; } }
    let delta = best - c.idx; if (delta > N / 2) delta -= N; if (delta < -N / 2) delta += N;
    const lap0 = Math.floor(c.prog / N); c.idx = best; c.prog += delta;
    if (c === me) { wrongT = delta < 0 && Math.abs(c.spd) > 20 ? wrongT + dt : Math.max(0, wrongT - dt * 2);
      if (Math.floor(c.prog / N) > lap0 && lap0 >= 0) { lapTimes.push(raceT - lapStart); lapStart = raceT; if (Math.floor(c.prog / N) < LAPS) { $('rmsg').textContent = Math.floor(c.prog / N) === LAPS - 1 ? 'FINAL LAP!' : `LAP ${Math.floor(c.prog / N) + 1}`; msgT = 1.6; beep(880, .15, 'triangle', .05); } } }
    if (!c.fin && c.prog >= LAPS * N) { c.fin = raceT; if (c === me) finish(); }
  }
  let msgT = 0;
  function finish() {
    const place = 1 + cars.filter(c => c !== me && (c.fin && c.fin < me.fin)).length;
    const bestLap = Math.min(...lapTimes), key = 'llh-rally-' + TRACKS.indexOf(T); let rec = 0; try { rec = +localStorage.getItem(key) || 0; } catch (e) {}
    const newRec = !rec || me.fin < rec; if (newRec) try { localStorage.setItem(key, me.fin.toFixed(2)); } catch (e) {}
    const prize = opts.onPrize ? opts.onPrize(place) : '';
    results = { place, total: me.fin, bestLap, newRec, prize }; state = 'done';
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .15, 'triangle', .05), i * 120));
    setTimeout(() => state === 'done' && showMenu('results'), 1400);
  }
  const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
  const ord = n => n + (['th', 'st', 'nd', 'rd'][n] || 'th');

  // ---------- sound ----------
  function beep(f, d, type = 'square', v = .05) { if (opts.muted) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), gn = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(gn).connect(ac.destination); o.start(t); o.stop(t + d + .02); } catch (e) {} }
  function engine(on) {
    if (opts.muted) on = false;
    try { if (on && !eng) { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); eng = ac.createOscillator(); engG = ac.createGain(); eng.type = 'sawtooth'; engG.gain.value = .018; eng.connect(engG).connect(ac.destination); eng.start(); }
      if (!on && eng) { eng.stop(); eng = null; } } catch (e) {}
  }

  // ---------- loop ----------
  function step(now) {
    if (!open) return; raf = requestAnimationFrame(step);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (state === 'count' || state === 'race' || state === 'done') update(dt);
    render();
  }
  function update(dt) {
    if (state === 'count') { const c0 = Math.ceil(count); count -= dt; if (Math.ceil(count) !== c0 && count > 0) beep(440, .12); if (count <= 0) { state = 'race'; beep(880, .3, 'square', .06); $('rmsg').textContent = 'GO!'; msgT = .9; } }
    else raceT += dt;
    msgT -= dt; if (msgT <= 0 && state !== 'count') $('rmsg').textContent = wrongT > 1 && state === 'race' ? 'WRONG WAY!' : '';
    if (state === 'count') $('rmsg').textContent = Math.ceil(count);
    const steer = (keys.arrowright || keys.d || inp.right ? 1 : 0) - (keys.arrowleft || keys.a || inp.left ? 1 : 0);
    const mine = state === 'race' && window.__rallyAuto ? aiInput(me) : state === 'race' ? { steer, gas: keys.arrowup || keys.w || inp.gas, brake: keys.arrowdown || keys.s || inp.brake, drift: keys[' '] || inp.drift } : state === 'done' ? aiInput(me) : { steer: 0 };
    steerVis += ((mine.steer || 0) - steerVis) * Math.min(1, dt * 9);
    for (const c of cars) { if (state === 'count') break; drive(c, c === me ? mine : aiInput(c), dt); progress(c, dt); }
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { const a = cars[i], b = cars[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d > 0 && d < 9) { const push = (9 - d) / 2, ux = dx / d, uy = dy / d; a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; const rv = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy; if (rv < 0) { a.vx += ux * rv * .5; a.vy += uy * rv * .5; b.vx -= ux * rv * .5; b.vy -= uy * rv * .5; } if ((a === me || b === me) && me.bump <= 0) { beep(140, .06, 'square', .04); me.bump = .25; } } }
    for (const c of cars) {
      const fx = Math.sin(c.a), fy = -Math.cos(c.a), sp = Math.hypot(c.vx, c.vy);
      if (c.slip > 28 && sp > 35 && c.on) { tg.fillStyle = 'rgba(60,40,30,.28)'; for (const s of [-3, 3]) { const X = Math.round(c.x - fx * 4 - fy * s), Y = Math.round(c.y - fy * 4 + fx * s); tg.fillRect(X, Y, 1, 1); skid(X, Y); } }
      if ((c.slip > 25 || !c.on) && sp > 30 && Math.random() < .6) parts.push({ x: c.x - fx * 5 + (Math.random() - .5) * 4, y: c.y - fy * 5, vx: -c.vx * .1 + (Math.random() - .5) * 10, vy: -c.vy * .1 - 6, life: .5, col: c.on ? T.road[2] : T.ground[1] });
    }
    for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; } parts = parts.filter(p => p.life > 0);
    shake = Math.max(0, shake - dt);
    if (eng) eng.frequency.value = 55 + Math.abs(me.spd) * .9 + (me.slip > 28 ? 15 : 0);
    // HUD
    const lap = Math.min(LAPS, Math.max(1, Math.floor(me.prog / track.N) + 1)), order = cars.slice().sort((a, b) => (b.fin ? 1e6 - b.fin : 0) + b.prog - ((a.fin ? 1e6 - a.fin : 0) + a.prog));
    $('rhud').innerHTML = `<span>LAP <b>${lap}/${LAPS}</b></span><span>POS <b>${ord(order.indexOf(me) + 1)}</b>/4</span><span><b>${fmt(state === 'done' ? me.fin : raceT)}</b></span><span><b>${Math.round(Math.abs(me.spd) * .9)}</b> km/h</span>`;
  }
  function render() { if (!track) return; if (view === 'fp' && me && state !== 'menu') renderFP(); else renderTop(); mini(); }
  function mini() {
    mg.clearRect(0, 0, mm.width, mm.height); mg.drawImage(mmBase, 0, 0);
    for (const c of (cars || []).slice().reverse()) { mg.fillStyle = CARS[c.i][0]; mg.fillRect(Math.round(c.x * track.ms + 3) - (c === me ? 2 : 1), Math.round(c.y * track.ms + 3) - (c === me ? 2 : 1), c === me ? 4 : 3, c === me ? 4 : 3); }
  }
  function renderTop() {
    const lx = me ? me.vx * .35 : 0, ly = me ? me.vy * .35 : 0, cx = me ? me.x + lx : track.W / 2, cy = me ? me.y + ly : track.H / 2;
    let camX = Math.round(Math.max(0, Math.min(track.W - VW, cx - VW / 2))), camY = Math.round(Math.max(0, Math.min(track.H - VH, cy - VH / 2)));
    if (shake > 0) { camX += Math.round((Math.random() - .5) * 3); camY += Math.round((Math.random() - .5) * 3); }
    g.fillStyle = T.ground[0]; g.fillRect(0, 0, VW, VH);
    g.drawImage(trackCv, -camX, -camY);
    g.save(); g.translate(-camX, -camY);
    const L = [];
    for (const d of track.deco) if (d.x > camX - 12 && d.x < camX + VW + 12 && d.y > camY - 12 && d.y < camY + VH + 16) L.push([d.y, () => { const c = DECO[d.k]; g.drawImage(c, Math.round(d.x - c.width / 2), Math.round(d.y - c.height + 2)); }]);
    for (const c of cars || []) L.push([c.y + 3, () => { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(Math.round(c.x - 5), Math.round(c.y - 3), 11, 8);
      let f = Math.round(c.a / (Math.PI * 2) * FR) % FR; if (f < 0) f += FR; g.drawImage(frames[c.i][f], Math.round(c.x - 7), Math.round(c.y - 8)); }]);
    L.sort((a, b) => a[0] - b[0]).forEach(f => f[1]());
    for (const p of parts) { g.globalAlpha = Math.min(1, p.life * 2); g.fillStyle = p.col; g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); } g.globalAlpha = 1;
    g.restore();
    if (T.night) {
      const lc = night.getContext('2d'); lc.globalCompositeOperation = 'source-over'; lc.clearRect(0, 0, VW, VH); lc.fillStyle = 'rgba(10,14,48,.82)'; lc.fillRect(0, 0, VW, VH); lc.globalCompositeOperation = 'destination-out';
      for (const c of cars || []) { const x = c.x - camX, y = c.y - camY, a = c.a - Math.PI / 2; lc.fillStyle = 'rgba(0,0,0,.85)'; lc.beginPath(); lc.moveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); lc.arc(x, y, 70, a - .38, a + .38); lc.closePath(); lc.fill(); lc.fillStyle = 'rgba(0,0,0,.5)'; lc.beginPath(); lc.arc(x, y, 12, 0, 7); lc.fill(); }
      g.drawImage(night, 0, 0);
    }
  }
  const night = document.createElement('canvas');

  // ---------- first-person (driver's seat) view ----------
  const PF = 200, PH = 96, HOR = .4, CAMH = 5.2;
  const SKY = [['#6cc0ee', '#d8f2ff'], ['#7cc4ec', '#ffe2b0'], ['#070a24', '#2c3170']];
  let view = 'fp'; try { view = localStorage.getItem('llh-rally-view') || 'fp'; } catch (e) {}
  let tbuf = null, pano = null, img = null, out = null, steerVis = 0, mcv = null, mctx = null, mimg = null, mout = null, MW = 60, MH = 14, wcv = null, wctx = null, wimg = null;
  function toggleView() { view = view === 'fp' ? 'top' : 'fp'; try { localStorage.setItem('llh-rally-view', view); } catch (e) {} }
  const u32 = h => { const [r, gg, b] = hex(h); return (0xff000000 | b << 16 | gg << 8 | r) >>> 0; };
  function skid(x, y) {
    if (!tbuf || x < 0 || y < 0 || x >= track.W || y >= track.H) return; const i = y * track.W + x, c = tbuf[i];
    tbuf[i] = (0xff000000 | ((c >> 16 & 255) * .8 | 0) << 16 | ((c >> 8 & 255) * .8 | 0) << 8 | ((c & 255) * .8 | 0)) >>> 0;
  }
  // scenery seen from the side
  const SIDE = {
    tree: pat(['....g....', '...gGg...', '..gGggg..', '...ggg...', '..gGggg..', '.gGgggGg.', '...gggg..', '.gGggggg.', 'gGgggggGg', 'gggggGggg', '.ggggggg.', '....b....', '....b....'], { g: '#3d8a43', G: '#6fbf5a', b: '#8f522b' }),
    rock: pat(['...sss....', '..sSSsss..', '.sSSsssss.', 'sSsssssssd', 'sssssssddd', '.sssddddd.'], { s: '#9a6a4f', S: '#c48a66', d: '#7a4f3a' }),
    cactus: pat(['...g...', '..gGg..', '..gGg.g', 'g.gGg.g', 'g.gGggg', 'gggGg..', '..gGg..', '..gGg..', '..gGg..', '..gGg..'], { g: '#4fa04a', G: '#6fbf5a' }),
    tire: pat(['kkkkkk', 'kwddwk', 'kkkkkk', 'kwddwk', 'kkkkkk', 'kwddwk'], { k: '#2b2a33', d: '#4a4652', w: '#8d8a99' }),
  };
  const SPS = { tree: 1.7, rock: 1.4, cactus: 1.8, tire: 1 };
  const flip = c => mk(c.width, c.height, gg => { gg.scale(-1, 1); gg.drawImage(c, -c.width, 0); });
  function carViews(col) {
    const m = { r: col[0], d: col[1], c: '#4a7f8f', C: '#7fd6e6', L: '#ff4040', Y: '#fff6c2', k: '#2b2a33' };
    const back = pat(['...rrrrrrrr...', '..rccccccccr..', '..rccccccccr..', '.rrrrrrrrrrrr.', 'rrrrrrrrrrrrrr', 'rLLrrddddrrLLr', 'rrrrrrrrrrrrrr', 'dddddddddddddd', 'kk..........kk'], m);
    const front = pat(['...rrrrrrrr...', '..rCCccccCCr..', '..rCccccccCr..', '.rrrrrrrrrrrr.', 'rrrrrrrrrrrrrr', 'rYYrkkkkkkrYYr', 'rrrrrrrrrrrrrr', 'dddddddddddddd', 'kk..........kk'], m);
    const side = pat(['......rrrrrr......', '.....rcccrCCCr....', '..rrrrrrrrrrrrrrr.', '.rrrrrrrrrrrrrrrrY', 'Lrrrrrrrrrrrrrrrrr', '.dddkkddddddkkddd.', '....kk......kk....'], m);
    return { back, front, side, sideL: flip(side) };
  }
  let VIEWS = null;
  // darker copies for the night stage (lamps stay lit)
  const DK = new Map();
  function dark(spr, lv) {
    if (lv >= 6) return spr; let m = DK.get(spr); if (!m) DK.set(spr, m = []);
    if (!m[lv]) { const f = .14 + lv * .145; m[lv] = mk(spr.width, spr.height, gg => { gg.drawImage(spr, 0, 0); const id = gg.getImageData(0, 0, spr.width, spr.height), d = id.data;
      for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; if (d[i] === 255 && ((d[i + 1] === 64 && d[i + 2] === 64) || (d[i + 1] === 246 && d[i + 2] === 194))) continue; d[i] *= f; d[i + 1] *= f; d[i + 2] = Math.min(255, d[i + 2] * f * 1.25 + 8); }
      gg.putImageData(id, 0, 0); }); }
    return m[lv];
  }
  // 360° sky + far hills, wraps around as you turn
  function buildPano() {
    const ti = TRACKS.indexOf(T), PW = Math.round(Math.PI * 2 * PF), top = hex(SKY[ti][0]), hor = hex(SKY[ti][1]), r = rng(T.seed + 5);
    const W2 = fs => x => fs.reduce((a, [k, amp, ph]) => a + Math.sin(x / PW * Math.PI * 2 * k + ph) * amp, 0);
    const mixc = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t))})`;
    pano = mk(PW, PH, gg => {
      for (let y = 0; y < PH; y++) { gg.fillStyle = mixc(top, hor, y / (PH - 1)); gg.fillRect(0, y, PW, 1); }
      if (T.night) {
        for (let i = 0; i < 170; i++) { gg.fillStyle = r() < .2 ? '#ffd24a' : r() < .5 ? '#9aa3d8' : '#ffffff'; gg.fillRect(r() * PW | 0, r() * PH * .75 | 0, 1, 1); }
        const mx = PW * .12 | 0, my = 20; for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) { const d = Math.hypot(x, y); if (d <= 7) { gg.fillStyle = d > 6.2 ? '#c9c3a8' : (x + 2) ** 2 + (y + 1) ** 2 < 4 || (x - 3) ** 2 + (y - 3) ** 2 < 2 ? '#e3dcc0' : '#fbf3dc'; gg.fillRect(mx + x, my + y, 1, 1); } }
      } else {
        for (let i = 0; i < 12; i++) { const cx = r() * PW | 0, cy = 8 + r() * 34 | 0, n = 3 + r() * 4 | 0; gg.fillStyle = 'rgba(255,255,255,.9)';
          for (let k = 0; k < n; k++) { const w = 8 + r() * 14 | 0, h = 3 + r() * 4 | 0; gg.fillRect(cx + (r() * 22 | 0) - 11, cy - h + (r() * 3 | 0), w, h); } }
      }
      const far = W2([[2, 7, r() * 6], [5, 4, r() * 6], [11, 2.5, r() * 6], [23, 1, r() * 6]]), near = W2([[3, 3, r() * 6], [8, 2, r() * 6], [17, 1.2, r() * 6]]);
      for (let x = 0; x < PW; x++) {
        let h1, h2, c1, c2;
        if (ti === 0) { h1 = 24 + far(x) * 1.3; h2 = 9 + near(x) + [0, 2, 4, 6, 4, 2][x % 6] * (.6 + ((x / 6 | 0) * 2654435761 >>> 28) / 20); c1 = '#7fa3bb'; c2 = '#3d6b45'; }
        else if (ti === 1) { h1 = 20 + Math.round(far(x) / 5) * 5; h2 = 8 + Math.max(0, Math.round(near(x) / 3) * 4); c1 = '#e3a47e'; c2 = '#b8603c'; }
        else { h1 = 15 + far(x); h2 = 7 + near(x); c1 = '#262a5a'; c2 = '#191b3c'; }
        h1 = Math.max(2, Math.round(h1)); h2 = Math.max(1, Math.round(h2));
        gg.fillStyle = c1; gg.fillRect(x, PH - h1, 1, h1);
        if (ti === 0 && h1 > 31) { gg.fillStyle = '#f4f1d8'; gg.fillRect(x, PH - h1, 1, Math.min(3, h1 - 31)); }
        gg.fillStyle = c2; gg.fillRect(x, PH - h2, 1, h2);
      }
    });
  }
  // draws the world from (cx, cy) looking along angle a into ctx
  function scene(ctx, imgd, buf, w, h, cx, cy, a, F, hy, head) {
    const fx = Math.sin(a), fy = -Math.cos(a), rx = Math.cos(a), ry = Math.sin(a), TW = track.W, TH = track.H, ti = TRACKS.indexOf(T), night = T.night;
    const fogC = hex(SKY[ti][1]), gcol = u32(T.ground[0]), MAXZ = night ? 280 : 470, FOG0 = night ? 90 : 170, fogU = u32(SKY[ti][1]);
    buf.fill(0, 0, Math.max(0, hy) * w);
    for (let y = Math.max(0, hy); y < h; y++) {
      const z = CAMH * F / (y - hy + .5), row = y * w;
      if (z > MAXZ) { buf.fill(fogU, row, row + w); continue; }
      const fog = Math.max(0, Math.min(1, (z - FOG0) / (MAXZ - FOG0))), st = z / F, sx = rx * st, sy = ry * st;
      let wx = cx + fx * z - sx * w / 2, wy = cy + fy * z - sy * w / 2;
      const cone = z * .42 + 4, hz = head && z < 150 ? (1 - z / 150) * 1.9 : 0;
      for (let x = 0; x < w; x++, wx += sx, wy += sy) {
        let c = wx >= 0 && wy >= 0 && wx < TW && wy < TH ? tbuf[(wy | 0) * TW + (wx | 0)] : gcol;
        if (night || fog > 0) {
          let m = 1; if (night) { m = .16; if (hz) { const lat = Math.abs((x - w / 2) * st); if (lat < cone) m += hz * (1 - lat / cone); } if (m > 1.1) m = 1.1; }
          let r = (c & 255) * m, gg = (c >> 8 & 255) * m, b = (c >> 16 & 255) * m + (night ? 10 * (1 - Math.min(1, m)) : 0);
          r += (fogC[0] - r) * fog; gg += (fogC[1] - gg) * fog; b += (fogC[2] - b) * fog;
          c = (0xff000000 | Math.min(255, b) << 16 | Math.min(255, gg) << 8 | Math.min(255, r)) >>> 0;
        }
        buf[row + x] = c;
      }
    }
    ctx.putImageData(imgd, 0, 0);
    ctx.fillStyle = SKY[ti][0]; ctx.fillRect(0, 0, w, Math.max(0, hy));
    const k = F / PF, pw = pano.width * k, ph = PH * k; let o = (w / 2 - a / (Math.PI * 2) * pw) % pw; if (o > 0) o -= pw;
    for (let x = o; x < w; x += pw) ctx.drawImage(pano, Math.round(x), Math.round(hy - ph), Math.ceil(pw), Math.ceil(ph));
    // sprites, far to near
    const S = [], proj = (x, y) => { const dx = x - cx, dy = y - cy, d = dx * fx + dy * fy; return d < 3.2 || d > MAXZ ? null : { d, sx: w / 2 + (dx * rx + dy * ry) * F / d, s: F / d }; };
    const lvl = p => { if (!night) return 6; let m = .16; if (head && p.d < 150) { const lat = Math.abs((p.sx - w / 2) / p.s), cone = p.d * .42 + 4; if (lat < cone + 3) m += (1 - p.d / 150) * 1.9 * Math.max(.3, 1 - lat / (cone + 3)); } return Math.max(0, Math.min(6, Math.round((m - .14) / .145))); };
    const bill = (spr, p, ps, lift = 0) => { const W2 = spr.width * ps * p.s, H2 = spr.height * ps * p.s; if (W2 < .6 || p.sx + W2 / 2 < 0 || p.sx - W2 / 2 > w) return;
      const by = hy + (CAMH - lift) * p.s; ctx.globalAlpha = 1 - Math.max(0, Math.min(1, (p.d - FOG0) / (MAXZ - FOG0))) * .9;
      ctx.drawImage(dark(spr, lvl(p)), Math.round(p.sx - W2 / 2), Math.round(by - H2 + ps * p.s), Math.max(1, Math.round(W2)), Math.max(1, Math.round(H2))); ctx.globalAlpha = 1; };
    for (const d of track.deco) { const p = proj(d.x, d.y); if (p) S.push([p.d, () => bill(SIDE[d.k], p, SPS[d.k])]); }
    for (const c of cars || []) { if (c === me) continue; const p = proj(c.x, c.y); if (!p) continue;
      let df = c.a - Math.atan2(c.x - cx, -(c.y - cy)); while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
      const V = VIEWS[c.i], spr = Math.abs(df) < .65 ? V.back : Math.abs(df) > 2.5 ? V.front : df > 0 ? V.side : V.sideL;
      S.push([p.d, () => { const W2 = spr.width * .55 * p.s; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(Math.round(p.sx - W2 / 2), Math.round(hy + CAMH * p.s - p.s * .5), Math.round(W2), Math.max(1, Math.round(p.s * .9))); bill(spr, p, .55); }]); }
    for (const q of parts) { const p = proj(q.x, q.y); if (!p) continue; S.push([p.d, () => { const sz = Math.max(1, Math.round(1.3 * p.s)), lift = (.5 - q.life) * 7; ctx.globalAlpha = Math.min(1, q.life * 2) * (night ? .4 : .9); ctx.fillStyle = q.col; ctx.fillRect(Math.round(p.sx - sz / 2), Math.round(hy + (CAMH - lift) * p.s - sz), sz, sz); ctx.globalAlpha = 1; }]); }
    const pl = proj(track.gate[0].x, track.gate[0].y), pr = proj(track.gate[1].x, track.gate[1].y);
    if (pl && pr) S.push([(pl.d + pr.d) / 2, () => {
      const [p1, p2] = pl.sx < pr.sx ? [pl, pr] : [pr, pl], dk = night && head ? '#8a8299' : night ? '#3a3845' : '#ffffff';
      for (const q of [p1, p2]) { const by = hy + CAMH * q.s, pw = Math.max(1, Math.round(1.6 * q.s)); ctx.fillStyle = night ? '#4a4652' : '#8d8a99'; ctx.fillRect(Math.round(q.sx - pw / 2), Math.round(by - 23 * q.s), pw, Math.round(23 * q.s)); }
      const x1 = Math.max(0, Math.round(p1.sx)), x2 = Math.min(w - 1, Math.round(p2.sx));
      for (let x = x1; x <= x2; x++) { const t = (x - p1.sx) / (p2.sx - p1.sx || 1), iv = (1 - t) / p1.d + t / p2.d, u = (t / p2.d) / iv, s = F * iv, top = Math.round(hy + (CAMH - 23) * s), mid = Math.round(hy + (CAMH - 20) * s), bot = Math.round(hy + (CAMH - 17) * s), on = Math.floor(u * 14) & 1;
        ctx.fillStyle = on ? dk : '#2b2a33'; ctx.fillRect(x, top, 1, mid - top); ctx.fillStyle = on ? '#2b2a33' : dk; ctx.fillRect(x, mid, 1, bot - mid); }
    }]);
    S.sort((a, b) => b[0] - a[0]).forEach(f => f[1]());
  }
  function renderFP() {
    if (!VIEWS) VIEWS = CARS.map(carViews);
    const sp = Math.abs(me.spd), F = VW * (VW < VH ? 1.05 : .78) * (1 - Math.min(1, sp / 160) * .1), fx = Math.sin(me.a), fy = -Math.cos(me.a);
    let hy = Math.round(VH * (VW < VH ? .44 : HOR)); if (shake > 0) hy += Math.round((Math.random() - .5) * 4); if (!me.on && sp > 20 && Math.random() < .5) hy += 1;
    scene(g, img, out, VW, VH, me.x - fx * 1.5, me.y - fy * 1.5, me.a, F, hy, true);
    cockpit(sp);
    // rear-view mirror
    const mx = Math.round(VW / 2 - MW / 2), my = VW < VH ? Math.round(50 / SC) : 4;
    scene(mctx, mimg, mout, MW, MH, me.x + fx * 2, me.y + fy * 2, me.a + Math.PI, MW * .8, Math.round(MH * .42), false);
    g.fillStyle = '#2b2a33'; g.fillRect(VW / 2 - 1, 0, 2, my); g.fillRect(mx - 2, my - 2, MW + 4, MH + 4);
    g.save(); g.translate(mx + MW, my); g.scale(-1, 1); g.drawImage(mcv, 0, 0); g.restore();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(mx, my, MW, 1);
  }
  const WC = { rim: u32('#2b2a33'), hi: u32('#4a4652'), spoke: u32('#5d5a69'), logo: u32('#ffd24a'), mark: u32('#e5484d'), glove: u32('#8f522b'), glh: u32('#b06a3a') };
  function dial(cx, cy, r, frac, needle) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d <= r + .3) { g.fillStyle = d > r - 1 ? '#2b2a33' : T.night ? '#e9dfb8' : '#fbf3dc'; g.fillRect(cx + x, cy + y, 1, 1); } }
    for (let i = 0; i <= 8; i++) { const an = Math.PI * .75 + i / 8 * Math.PI * 1.5; g.fillStyle = i > 6 ? '#e5484d' : '#2b2a33'; g.fillRect(Math.round(cx + Math.cos(an) * (r - 2)), Math.round(cy + Math.sin(an) * (r - 2)), 1, 1); }
    const an = Math.PI * .75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5; g.fillStyle = needle;
    for (let t = 0; t <= r - 2; t += .5) g.fillRect(Math.round(cx + Math.cos(an) * t), Math.round(cy + Math.sin(an) * t), 1, 1);
    g.fillStyle = '#2b2a33'; g.fillRect(cx - 1, cy - 1, 2, 2);
  }
  function cockpit(sp) {
    const W = VW, H = VH, night = T.night;
    // windscreen frame
    g.fillStyle = '#2b2a33'; const ph = Math.round(H * .5), pw = Math.round(W * .06);
    for (let y = 0; y < ph; y++) { const ww = Math.round(pw * (1 - y / ph)); if (ww > 0) { g.fillRect(0, y, ww, 1); g.fillRect(W - ww, y, ww, 1); } }
    g.fillRect(0, 0, W, 2);
    // bonnet
    const dashH = Math.round(H * .15), y0 = H - dashH, hoodH = Math.max(4, Math.round(H * .05)), hw = W * .4, hc = night ? ['#7a2629', '#521a1c', '#a3393d'] : [CARS[0][0], CARS[0][1], '#ff8a8e'];
    for (let x = Math.ceil(W / 2 - hw); x < W / 2 + hw; x++) { const t = (x - W / 2) / hw, top = Math.round(y0 - hoodH * (1 - t * t)); g.fillStyle = Math.abs(t) > .78 ? hc[1] : hc[0]; g.fillRect(x, top, 1, y0 - top + 6); if (Math.abs(t) < .55) { g.fillStyle = hc[2]; g.fillRect(x, top, 1, 1); } }
    // dashboard
    for (let x = 0; x < W; x++) { const t = (x - W / 2) / (W / 2), top = Math.round(y0 + t * t * 5); g.fillStyle = '#3a3845'; g.fillRect(x, top, 1, H - top); g.fillStyle = '#55525f'; g.fillRect(x, top, 1, 1); }
    const r = Math.max(5, Math.round(dashH * .36));
    dial(Math.round(W * .8), Math.round(y0 + dashH * .52), r, sp / 170, '#e5484d');
    const rpm = state === 'count' ? .15 + Math.random() * .05 : .15 + ((sp / 48) % 1) * .75 + (me.slip > 28 ? .1 : 0);
    dial(Math.round(W * .2), Math.round(y0 + dashH * .52), r, rpm, '#ffd24a');
    // steering wheel with gloves
    const R = Math.round(Math.min(W * .17, H * .22)), S = 2 * R + 9, c = S >> 1;
    if (!wcv || wcv.width !== S) { wcv = mk(S, S, () => {}); wctx = wcv.getContext('2d'); wimg = wctx.createImageData(S, S); }
    const d = new Uint32Array(wimg.data.buffer); d.fill(0);
    const an = steerVis * 1.5, ca = Math.cos(an), sa = Math.sin(an), hr = R - 1.6;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - c, dy = y - c, u = dx * ca + dy * sa, v = -dx * sa + dy * ca, dd = Math.hypot(dx, dy); let k = 0;
      if (dd <= R && dd >= R - 3.2) k = Math.abs(u) < 1.6 && v < 0 ? WC.mark : dd > R - 1.1 && v < 0 ? WC.hi : WC.rim;
      else if (dd < R - 3 && dd > R * .3 && (Math.abs(v) < 1.6 || (Math.abs(u) < 1.6 && v > 0))) k = WC.spoke;
      else if (dd <= R * .32) k = dd < 2.2 ? WC.logo : WC.rim;
      for (const sgn of [-1, 1]) { const gd = Math.hypot(u - sgn * hr, v); if (gd < 3.8) k = gd < 3 ? (v < -1 ? WC.glh : WC.glove) : WC.rim; }
      if (k) d[y * S + x] = k;
    }
    wctx.putImageData(wimg, 0, 0); g.drawImage(wcv, Math.round(W / 2 - c), Math.round(H - R * .25 - c));
  }


  // ---------- screens ----------
  function best(i) { try { return +localStorage.getItem('llh-rally-' + i) || 0; } catch (e) { return 0; } }
  function showMenu(which) {
    const m = $('rmenu'); m.hidden = !which; engine(!which);
    $('rtouch').hidden = !!which; $('rhud').hidden = !!which || state === 'menu';
    if (!which) return;
    if (which === 'title') {
      m.innerHTML = `<h2>TURBO DUST RALLY</h2><p>Three laps. Three rivals. Pick a stage.</p><div class="rtracks">${TRACKS.map((t, i) => `<button class="btn" data-tr="${i}"><b>${t.name}</b><small>${t.d}${best(i) ? ' · best ' + fmt(best(i)) : ''}</small></button>`).join('')}</div>
        <p class="rkeys">Steer ←/→ or A/D · Gas ↑/W · Brake ↓/S · Drift Space · Camera V. Finish top 3 for a coin prize (once per island day).</p><div class="row"><button class="btn" id="rquit">Leave arcade</button></div>`;
      m.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { build(+b.dataset.tr); newRace(); });
      $('rquit').onclick = close; m.querySelector('[data-tr]').focus();
    } else if (which === 'results') {
      const r = results;
      m.innerHTML = `<h2>${r.place === 1 ? '1ST PLACE!' : 'FINISHED ' + ord(r.place).toUpperCase()}</h2><p><b>${T.name}</b> · time ${fmt(r.total)} · best lap ${fmt(r.bestLap)}${r.newRec ? ' · <b>new record!</b>' : ''}</p>${r.prize ? `<p>${r.prize}</p>` : ''}
        <div class="row"><button class="btn" id="ragain">Race again</button><button class="btn" id="rtitle">Pick stage</button><button class="btn" id="rquit">Leave arcade</button></div>`;
      $('ragain').onclick = () => { build(TRACKS.indexOf(T)); newRace(); }; $('rtitle').onclick = () => { state = 'menu'; showMenu('title'); }; $('rquit').onclick = close; $('ragain').focus();
    } else if (which === 'pause') {
      m.innerHTML = `<h2>PAUSED</h2><div class="row"><button class="btn" id="rres">Resume</button><button class="btn" id="rtitle">Pick stage</button><button class="btn" id="rquit">Leave arcade</button></div>`;
      $('rres').onclick = () => { state = paused0; showMenu(null); last = performance.now(); }; $('rtitle').onclick = () => { state = 'menu'; showMenu('title'); }; $('rquit').onclick = close; $('rres').focus();
    }
  }
  let paused0 = 'race';
  function fit() {
    if (!root) return; const fw = root.clientWidth, fh = root.clientHeight;
    SC = Math.max(1.5, Math.floor(Math.min(fw, fh) / 190 * 2) / 2); if (SC >= 2) SC = Math.floor(SC);
    VW = Math.ceil(fw / SC); VH = Math.ceil(fh / SC); cv.width = night.width = VW; cv.height = night.height = VH;
    cv.style.width = VW * SC + 'px'; cv.style.height = VH * SC + 'px'; g.imageSmoothingEnabled = false;
    img = g.createImageData(VW, VH); out = new Uint32Array(img.data.buffer);
    MW = Math.max(40, Math.round(VW * .26)); MH = Math.max(11, Math.round(MW * .22)); mcv = mk(MW, MH, () => {}); mctx = mcv.getContext('2d'); mimg = mctx.createImageData(MW, MH); mout = new Uint32Array(mimg.data.buffer);
  }
  function setup() {
    root = document.createElement('div'); root.id = 'rally'; root.className = 'rally'; root.hidden = true;
    root.innerHTML = `<canvas id="rcv" aria-label="Rally race view"></canvas><div id="rhud" class="panel" hidden></div><canvas id="rmm" aria-hidden="true"></canvas><div id="rmsg" role="status"></div>
      <button class="btn" id="rpause" aria-label="Pause race">II</button><button class="btn" id="rview" aria-label="Switch camera">CAM</button>
      <div id="rtouch" hidden><div class="rl"><button class="btn" data-k="left" aria-label="Steer left">◀</button><button class="btn" data-k="right" aria-label="Steer right">▶</button></div>
      <div class="rr"><button class="btn" data-k="drift">DRIFT</button><button class="btn" data-k="brake">BRAKE</button><button class="btn gas" data-k="gas">GAS</button></div></div>
      <div id="rmenu" class="card" hidden></div>`;
    $('frame').appendChild(root);
    cv = $('rcv'); g = cv.getContext('2d'); mm = $('rmm'); mg = mm.getContext('2d');
    for (const k in CARS) frames = frames || []; frames = CARS.map(carFrames);
    root.querySelectorAll('[data-k]').forEach(b => { const k = b.dataset.k;
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); inp[k] = 1; try { b.setPointerCapture(e.pointerId); } catch (er) {} });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { inp[k] = 0; }); });
    root.addEventListener('pointerdown', e => e.stopPropagation());
    $('rview').onclick = e => { e.currentTarget.blur(); toggleView(); };
    $('rpause').onclick = () => { if (state === 'race' || state === 'count') { paused0 = state; state = 'paused'; showMenu('pause'); } };
    addEventListener('keydown', e => { if (!open) return; const k = e.key.toLowerCase(); keys[k] = true;
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === 'v' && !e.repeat) toggleView();
      if (k === 'escape') e.stopImmediatePropagation();
      if (k === 'escape') { if (state === 'race' || state === 'count') { paused0 = state; state = 'paused'; showMenu('pause'); } else if (state === 'paused') { state = paused0; showMenu(null); } else if (state === 'menu') close(); } }, true);
    addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; }, true);
    addEventListener('resize', fit);
  }
  function close() { open = false; cancelAnimationFrame(raf); engine(false); root.hidden = true; for (const k in keys) keys[k] = false; for (const k in inp) inp[k] = 0; const cb = opts.onExit; opts = {}; cb && cb(); }
  window.Rally = {
    open(o) { if (!root) setup(); opts = o || {}; open = true; root.hidden = false; fit(); if (!track) build(0); state = 'menu'; cars = null; me = null; showMenu('title'); last = performance.now(); raf = requestAnimationFrame(step); },
    get isOpen() { return open; },
    get _s() { return { me, cars, state, track }; },
    close,
  };
})();
