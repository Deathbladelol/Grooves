// Stonefling — an original physics siege game.
// Physics by Matter.js. Everything else (art, creatures, levels) is drawn in code here.
{
const { Engine, Bodies, Body, Composite, Events, Vector } = Matter;

// ---------- world constants ----------
const GY = 1000;            // ground surface y
const WORLD_W = 2800;
const P = 22;               // plank thickness
const TREB_X = 260, PIVOT_Y = GY - 190, ARM = 170, SHORT = 58;
const LAUNCH_SPEED = 1250;  // px / s
const DT = 1000 / 120;      // fixed physics step (ms)
const PS = DT / 1000;       // seconds per step
const VU = 1 / 60;          // Matter 0.20 velocity unit: px per 16.67 ms
const PHI_START = 225 * Math.PI / 180;
const PHI_MIN_RELEASE = 175 * Math.PI / 180;
const PHI_AUTO = 70 * Math.PI / 180;

const MATS = {
  wood:  { density: 0.0018, hp: 120, friction: 0.8, fill: '#b8773b', dark: '#7a4a22', light: '#d89a58' },
  stone: { density: 0.0042, hp: 340, friction: 0.9, fill: '#8e8b96', dark: '#5c5966', light: '#b3b0bb' },
  straw: { density: 0.0009, hp: 50,  friction: 0.9, fill: '#e2bf5a', dark: '#a8862e', light: '#f3dc8c' },
};
const SHOTS = {
  stone:   { name: 'Boulder',  note: 'heavy',      r: 21, density: 0.02,  color: '#7d7a84' },
  hail:    { name: 'Hailshot', note: 'tap: split', r: 15, density: 0.02,  color: '#5e7da6' },
  fire:    { name: 'Firepot',  note: 'bursts',     r: 18, density: 0.012, color: '#c2452d' },
};

// ---------- canvas & camera ----------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1, scale = 1, viewW = 0, viewH = 0;
let camX = 0, camY = 0, camTX = 0, camTY = 0;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  scale = Math.min(H / 1150, W / 1000);
  viewW = W / scale; viewH = H / scale;
}
addEventListener('resize', resize); resize();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function clampCamX(x) {
  if (viewW >= WORLD_W) return (WORLD_W - viewW) / 2;
  return clamp(x, -80, WORLD_W - viewW + 80);
}
const baseCamY = () => GY + 140 - viewH;

// ---------- sound (tiny synth) ----------
let actx = null, lastCrash = 0;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
}
function noise(dur, freq, vol) {
  if (!actx) return;
  const n = Math.floor(actx.sampleRate * dur), buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = actx.createBufferSource(); s.buffer = buf;
  const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = actx.createGain(); g.gain.value = vol;
  s.connect(f).connect(g).connect(actx.destination); s.start();
}
function tone(f0, f1, dur, vol, type = 'sine') {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(actx.destination); o.start(); o.stop(t + dur);
}
const sfx = {
  creak: () => tone(140, 90, 0.5, 0.08, 'sawtooth'),
  launch: () => { noise(0.35, 900, 0.25); tone(300, 80, 0.3, 0.12); },
  crash: (v) => { const now = performance.now(); if (now - lastCrash < 70) return; lastCrash = now; noise(0.25, 500 + v * 900, 0.15 + v * 0.35); },
  boom: () => { noise(0.9, 400, 0.7); tone(90, 30, 0.8, 0.4); },
  gob: () => { tone(520, 180, 0.25, 0.15, 'square'); },
  split: () => tone(900, 1400, 0.12, 0.1, 'triangle'),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.35, 0.12, 'triangle'), i * 130)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, f * 0.98, 0.4, 0.12, 'triangle'), i * 180)),
};

// ---------- level building helpers ----------
let engine, world, bodies = [], foes = [], shots = [];
let removeQueue = new Set(), explodeQueue = [];
function addBody(b) { Composite.add(world, b); bodies.push(b); return b; }
function block(x, y, w, h, mat = 'wood', angle = 0) {
  const m = MATS[mat];
  const b = Bodies.rectangle(x, y, w, h, { density: m.density, friction: m.friction, frictionStatic: 1.5, restitution: 0.02, slop: 0.02, angle });
  const hp = m.hp * Math.sqrt((w * h) / (P * 120));
  b.plugin = { kind: 'block', mat, w, h, hp, max: hp, seed: Math.random() * 1000 };
  return addBody(b);
}
const post = (x, yb, h, mat) => block(x, yb - h / 2, P, h, mat);
const beam = (x1, x2, yTop, mat) => block((x1 + x2) / 2, yTop + P / 2, x2 - x1, P, mat);
function frame(xl, xr, yb, h, mat = 'wood') {
  post(xl + P / 2, yb, h, mat); post(xr - P / 2, yb, h, mat);
  beam(xl - 6, xr + 6, yb - h - P - 0.5, mat);
  return yb - h - P - 1;
}
function tower(xc, w, floors, h, mat = 'wood', opts = {}) {
  let yb = GY;
  for (let i = 0; i < floors; i++) {
    const m = Array.isArray(mat) ? mat[i] : mat;
    const top = frame(xc - w / 2, xc + w / 2, yb, h, m);
    if (opts.foes && opts.foes.includes(i)) foe(xc, yb);
    yb = top;
  }
  if (opts.top) foe(xc, yb);
  return yb;
}
function wall(x, yb, cols, rows, size = 56, mat = 'stone') {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
    block(x + c * size + size / 2, yb - r * size - size / 2, size - 1, size - 1, mat);
  return yb - rows * size;
}
function foe(x, yb, big = false) {
  const w = big ? 44 : 32, h = big ? 58 : 44;
  const b = Bodies.rectangle(x, yb - h / 2 - 1, w, h, { chamfer: { radius: w * 0.38 }, density: 0.0022, friction: 0.95, frictionStatic: 2, restitution: 0.05 });
  b.plugin = { kind: 'foe', w, h, hp: big ? 55 : 26, max: big ? 55 : 26, flat: 0, blink: Math.random() * 4, hue: Math.random() * 30 - 15, big };
  addBody(b); foes.push(b); return b;
}
function mound(cx, bottomW, topW, h) {
  const verts = [{ x: -bottomW / 2, y: 0 }, { x: bottomW / 2, y: 0 }, { x: topW / 2, y: -h }, { x: -topW / 2, y: -h }];
  const cyFromBottom = h * (bottomW + 2 * topW) / (3 * (bottomW + topW));
  const b = Bodies.fromVertices(cx, GY - cyFromBottom, [verts], { isStatic: true, friction: 1 });
  b.plugin = { kind: 'mound' };
  Composite.add(world, b); bodies.push(b);
  return GY - h;
}

// ---------- levels (all original) ----------
const LEVELS = [
  { name: 'Watchpost', par: 1, ammo: { stone: 3 }, castleX: 1900, build() {
      tower(1900, 150, 2, 80, 'wood', { foes: [0], top: true });
  } },
  { name: 'Twin Huts', par: 2, ammo: { stone: 3, hail: 1 }, castleX: 1950, build() {
      const a = tower(1720, 130, 2, 78, 'wood', { foes: [0] });
      tower(2180, 130, 2, 78, 'wood', { foes: [0] });
      beam(1660, 2240, a - P - 0.5, 'wood');
      foe(1950, a - P - 1);
  } },
  { name: 'Straw Barn', par: 1, ammo: { stone: 2, fire: 1 }, castleX: 2000, build() {
      for (let i = 0; i < 3; i++) frame(1820 + i * 130, 1950 + i * 130, GY, 90, 'straw');
      foe(1885, GY); foe(2015, GY); foe(2145, GY);
      const y = GY - 90 - P - 1;
      frame(1880, 2140, y, 80, 'wood');
      foe(2010, y);
  } },
  { name: 'Stone Footing', par: 2, ammo: { stone: 2, hail: 1, fire: 1 }, castleX: 2050, build() {
      wall(1640, GY, 1, 3, 56);
      tower(2100, 150, 3, 76, ['stone', 'wood', 'wood'], { foes: [0, 1, 2], top: false });
  } },
  { name: 'Long Hall', par: 2, ammo: { stone: 3, hail: 1, fire: 1 }, castleX: 2000, build() {
      let y1 = GY;
      for (let i = 0; i < 5; i++) frame(1650 + i * 140, 1790 + i * 140, GY, 80, i % 2 ? 'stone' : 'wood');
      y1 = GY - 80 - P - 1;
      for (let i = 0; i < 3; i++) frame(1720 + i * 200, 1860 + i * 200, y1, 76, 'wood');
      foe(1720, GY); foe(2140, GY); foe(1790, y1); foe(2190, y1); foe(1990, y1 - 76 - P - 1);
  } },
  { name: 'Hill Fort', par: 2, ammo: { stone: 2, hail: 2, fire: 1 }, castleX: 2100, build() {
      const top = mound(2100, 700, 380, 200);
      let y = top;
      y = frame(1950, 2100, top, 80, 'stone'); foe(2025, top);
      frame(2120, 2260, top, 80, 'wood'); foe(2190, top);
      y = frame(1990, 2220, y, 70, 'wood'); foe(2105, y);
  } },
  { name: 'Pyramid of Blocks', par: 2, ammo: { stone: 3, fire: 2 }, castleX: 2050, build() {
      const s = 60, rows = 5;
      for (let r = 0; r < rows; r++) {
        const n = rows - r, x0 = 2050 - (n * s) / 2;
        for (let c = 0; c < n; c++) {
          if (r === 0 && c === 2) { foe(x0 + c * s + s / 2, GY); continue; }
          if (r === 2 && c === 1) { foe(x0 + c * s + s / 2, GY - r * s); continue; }
          block(x0 + c * s + s / 2, GY - r * s - s / 2, s - 1, s - 1, r % 2 ? 'wood' : 'stone');
        }
      }
      foe(2050, GY - rows * s, true);
  } },
  { name: 'High Watch', par: 3, ammo: { stone: 3, hail: 1, fire: 1 }, castleX: 2150, build() {
      wall(1600, GY, 2, 2, 56); wall(1628, GY - 112, 1, 1, 56, 'wood');
      tower(2300, 120, 5, 72, ['stone', 'stone', 'wood', 'wood', 'straw'], { foes: [1, 3], top: true });
      tower(1950, 140, 2, 80, 'wood', { foes: [0, 1] });
  } },
  { name: 'Bridge Gate', par: 3, ammo: { stone: 3, hail: 2, fire: 1 }, castleX: 2050, build() {
      const a = tower(1760, 130, 3, 74, ['stone', 'wood', 'wood'], { foes: [0, 2] });
      const b = tower(2340, 130, 3, 74, ['stone', 'wood', 'wood'], { foes: [0, 2] });
      const mid = frame(1880, 2220, GY, 160, 'stone');
      frame(1980, 2120, mid, 70, 'wood'); foe(2050, mid, true);
      foe(2050, GY);
      beam(1700, 1830, a - P - 0.5, 'straw'); beam(2270, 2400, b - P - 0.5, 'straw');
  } },
  { name: 'Mossgob Keep', par: 4, ammo: { stone: 4, hail: 2, fire: 2 }, castleX: 2150, build() {
      wall(1560, GY, 2, 2, 56);
      const t1 = tower(1800, 120, 4, 76, ['stone', 'stone', 'wood', 'wood'], { foes: [1, 3] });
      const t2 = tower(2500, 120, 4, 76, ['stone', 'stone', 'wood', 'wood'], { foes: [1, 3] });
      const hall = frame(1900, 2400, GY, 120, 'stone');
      foe(2050, GY); foe(2250, GY, true);
      const up = frame(1980, 2320, hall, 90, 'wood');
      foe(2150, hall);
      frame(2080, 2220, up, 70, 'straw'); foe(2150, up, true);
      foe(1800, t1); foe(2500, t2);
  } },
];

// ---------- progress ----------
const SAVE_KEY = 'stonefling.progress.v1';
let progress = { unlocked: 1, stars: [] };
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.unlocked) progress = s; } catch (e) {}
function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch (e) {} }

// ---------- game state ----------
let levelIdx = 0, level = null;
let state = 'menu';       // menu | intro | ready | swing | flight | settle | done
let stateT = 0, time = 0, settling = 0;
let phi = PHI_START, phiVel = 0, releaseQueued = false;
let ammo = {}, selected = 'stone', shotsUsed = 0, score = 0, killed = 0;
let particles = [], popups = [], trail = [], ghostTrail = [];
let calmT = 0, winT = -1, manualCam = false, introT = 0;
let splitDone = false;

function loadLevel(i) {
  levelIdx = i; level = LEVELS[i];
  engine = Engine.create({ positionIterations: 10, velocityIterations: 8 });
  engine.gravity.y = 1; engine.gravity.scale = 0.001;
  world = engine.world;
  bodies = []; foes = []; shots = []; particles = []; popups = []; trail = []; ghostTrail = [];
  removeQueue = new Set(); explodeQueue = [];
  const ground = Bodies.rectangle(WORLD_W / 2, GY + 200, WORLD_W + 4000, 400, { isStatic: true, friction: 1, frictionStatic: 2 });
  ground.plugin = { kind: 'ground' };
  Composite.add(world, ground);
  level.build();
  Events.on(engine, 'collisionStart', onCollide);
  // settle the structure before play, with damage off
  settling = 1;
  for (let k = 0; k < 160; k++) Engine.update(engine, DT);
  for (const b of bodies) if (!b.isStatic) { Body.setVelocity(b, { x: 0, y: 0 }); Body.setAngularVelocity(b, 0); }
  settling = 0;
  ammo = { ...level.ammo };
  selected = Object.keys(ammo).find(k => ammo[k] > 0);
  shotsUsed = 0; score = 0; killed = 0; winT = -1; calmT = 0;
  phi = PHI_START; phiVel = 0; releaseQueued = false; manualCam = false;
  camY = camTY = baseCamY();
  camX = camTX = clampCamX(level.castleX - viewW / 2);
  state = 'intro'; introT = 0;
  document.getElementById('lvName').textContent = `${i + 1}. ${level.name}`;
  hideOverlays(); renderAmmo(); updateHud();
  hint(viewW >= WORLD_W ? '' : 'The fort…');
}

// ---------- collisions & damage ----------
function onCollide(e) {
  for (const p of e.pairs) {
    const a = p.bodyA, b = p.bodyB;
    const rv = Vector.magnitude(Vector.sub(a.velocity, b.velocity)) / VU;
    for (const [s, o] of [[a, b], [b, a]]) {
      if (s.plugin && s.plugin.kind === 'shot' && s.plugin.type === 'fire' && !s.plugin.exploded && !settling) {
        s.plugin.exploded = true; explodeQueue.push(s);
      }
    }
    if (settling) continue;
    hit(a, b, rv); hit(b, a, rv);
    if (rv > 380) sfx.crash(Math.min(1, rv / 1600));
  }
}
function hit(t, o, rv) {
  const pt = t.plugin;
  if (!pt || (pt.kind !== 'block' && pt.kind !== 'foe') || pt.dead) return;
  const ratio = o.isStatic ? 1 : o.mass / (o.mass + t.mass);
  let d = Math.max(0, rv - (pt.kind === 'foe' ? 170 : 230)) * 0.5 * ratio;
  if (o.plugin && o.plugin.kind === 'shot') d *= 1.5;
  if (d > 0) damage(t, d);
}
function damage(b, d) {
  const pt = b.plugin; if (pt.dead) return;
  pt.hp -= d;
  if (pt.hp <= 0) { pt.dead = true; removeQueue.add(b); }
}
function processRemovals() {
  for (const b of removeQueue) {
    const pt = b.plugin;
    Composite.remove(world, b);
    bodies = bodies.filter(x => x !== b);
    if (pt.kind === 'foe') {
      foes = foes.filter(x => x !== b);
      killed++; addScore(pt.big ? 1000 : 500, b.position);
      burst(b.position.x, b.position.y, 22, ['#7fae4a', '#5d8a35', '#e9f2c9'], 260);
      sfx.gob();
    } else if (pt.kind === 'block') {
      addScore(pt.mat === 'stone' ? 100 : 50, b.position, true);
      const m = MATS[pt.mat];
      burst(b.position.x, b.position.y, Math.min(26, 6 + (pt.w * pt.h) / 300), [m.fill, m.dark, m.light], 220, true);
    } else if (pt.kind === 'shot') {
      shots = shots.filter(x => x !== b);
    }
  }
  removeQueue.clear();
}
function explode(s) {
  const c = s.position, R = 270;
  removeQueue.add(s); s.plugin.dead = true;
  for (const b of bodies) {
    if (b.isStatic || b === s) continue;
    const d = Vector.sub(b.position, c), dist = Vector.magnitude(d);
    if (dist > R) continue;
    const f = 1 - dist / R, n = dist > 0.01 ? Vector.mult(d, 1 / dist) : { x: 0, y: -1 };
    Body.setVelocity(b, Vector.add(b.velocity, Vector.mult(n, (f * 1100 + 100) * VU * Math.min(1, 6 / b.mass + 0.3))));
    Body.setAngularVelocity(b, b.angularVelocity + (Math.random() - 0.5) * 0.2 * f);
    if (b.plugin && (b.plugin.kind === 'block' || b.plugin.kind === 'foe'))
      damage(b, f * (b.plugin.kind === 'foe' ? 120 : b.plugin.mat === 'stone' ? 260 : 380));
  }
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 520;
    particles.push({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.5 + Math.random() * 0.6, max: 1.1, size: 6 + Math.random() * 14, color: ['#ffd25a', '#ff8a3d', '#e2452b', '#5a4a4a'][i % 4], g: -150, fire: true });
  }
  shake = 18; sfx.boom();
}
let shake = 0;

// ---------- shots ----------
function slingPos() {
  const tip = { x: TREB_X + ARM * Math.cos(phi), y: PIVOT_Y - ARM * Math.sin(phi) };
  const dir = { x: Math.sin(phi), y: Math.cos(phi) };
  const lag = state === 'ready' || state === 'intro' ? 0.5 : Math.min(1, phiVel / 1.6);
  // sling hangs below the tip at rest, trails behind the tip while swinging
  const hang = { x: 0.5 * (1 - lag), y: 1 * (1 - lag) };
  const off = { x: -dir.x * lag + hang.x, y: -dir.y * lag + hang.y };
  const ol = Math.hypot(off.x, off.y) || 1;
  return { tip, dir, pos: { x: tip.x + off.x / ol * 48, y: tip.y + off.y / ol * 48 } };
}
function launch() {
  const { dir, pos } = slingPos();
  const t = SHOTS[selected];
  const b = Bodies.circle(pos.x, pos.y, t.r, { density: t.density, friction: 0.6, frictionAir: 0.0006, restitution: 0.15 });
  b.plugin = { kind: 'shot', type: selected, r: t.r, born: time };
  Body.setVelocity(b, { x: dir.x * LAUNCH_SPEED * VU, y: dir.y * LAUNCH_SPEED * VU });
  Composite.add(world, b); bodies.push(b); shots.push(b);
  ammo[selected]--; shotsUsed++;
  if (trail.length) ghostTrail = trail; trail = [];
  splitDone = selected !== 'hail';
  if (ammo[selected] <= 0) selected = Object.keys(ammo).find(k => ammo[k] > 0) || selected;
  renderAmmo(); sfx.launch();
  state = 'flight'; stateT = 0; calmT = 0; manualCam = false;
  hint(splitDone ? '' : 'Tap to split!');
}
function splitHail() {
  const s = shots.find(x => x.plugin.type === 'hail' && !x.plugin.dead && !x.plugin.child);
  if (!s || splitDone) return;
  splitDone = true; hint('');
  removeQueue.add(s); s.plugin.dead = true;
  const v = s.velocity, sp = Vector.magnitude(v), ang = Math.atan2(v.y, v.x);
  for (let i = -2; i <= 2; i++) {
    const a = ang + i * 0.09, r = 11;
    const b = Bodies.circle(s.position.x + Math.cos(a + Math.PI / 2) * i * 14, s.position.y + Math.sin(a + Math.PI / 2) * i * 14, r, { density: 0.024, friction: 0.6, frictionAir: 0.0006, restitution: 0.15 });
    b.plugin = { kind: 'shot', type: 'hail', r, child: true, born: time };
    Body.setVelocity(b, { x: Math.cos(a) * sp * (1 + i * 0.02), y: Math.sin(a) * sp });
    Composite.add(world, b); bodies.push(b); shots.push(b);
  }
  burst(s.position.x, s.position.y, 10, ['#cfe3ff', '#5e7da6'], 160);
  sfx.split();
}

// ---------- particles & score ----------
function burst(x, y, n, colors, speed, chunky) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, life: 0.6 + Math.random() * 0.8, max: 1.4,
      size: chunky ? 5 + Math.random() * 9 : 3 + Math.random() * 6, color: colors[i % colors.length], g: 900, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, chunk: chunky });
  }
}
function addScore(n, p, quiet) {
  score += n; updateHud();
  if (!quiet) popups.push({ x: p.x, y: p.y - 30, text: '+' + n, life: 1.2 });
}

// ---------- update ----------
function step() {
  time += PS; stateT += PS;
  if (state === 'menu' || state === 'done' && !engine) return;

  // trebuchet arm
  if (state === 'swing') {
    phiVel = Math.min(1.6, phiVel + 3.2 * PS);
    phi -= phiVel * PS;
    if (releaseQueued && phi <= PHI_MIN_RELEASE) { releaseQueued = false; launch(); }
    else if (phi <= PHI_AUTO) launch();
  } else if (state === 'flight' || state === 'settle' || state === 'done') {
    // follow-through: the arm keeps turning and comes to rest pointing forward
    phiVel = Math.max(0.2, phiVel * 0.97);
    if (phi > -0.75) phi -= phiVel * PS;
  } else if (state === 'reload') {
    phi += (PHI_START - phi) * Math.min(1, 4 * PS);
    phiVel = 0;
    if (Math.abs(PHI_START - phi) < 0.01) { phi = PHI_START; state = 'ready'; stateT = 0; }
  }

  Engine.update(engine, DT);
  for (const s of explodeQueue) if (!removeQueue.has(s) || !s.plugin.dead) explode(s);
  explodeQueue = [];

  // out of bounds
  for (const b of bodies) {
    if (b.isStatic) continue;
    const p = b.position;
    if (p.x < -400 || p.x > WORLD_W + 500 || p.y > GY + 300) {
      if (b.plugin) b.plugin.dead = true;
      removeQueue.add(b);
    }
  }
  if (removeQueue.size) processRemovals();

  // trail of the lead shot
  const lead = leadShot();
  if (lead && state === 'flight' && Math.floor(time / PS) % 5 === 0 && trail.length < 400) trail.push({ x: lead.position.x, y: lead.position.y });

  // particles
  for (const p of particles) { p.vy += p.g * PS; p.x += p.vx * PS; p.y += p.vy * PS; p.life -= PS; if (p.rot !== undefined) p.rot += p.vr * PS; if (p.y > GY - 2 && p.chunk) { p.y = GY - 2; p.vy *= -0.3; p.vx *= 0.6; } }
  particles = particles.filter(p => p.life > 0);
  for (const p of popups) { p.y -= 40 * PS; p.life -= PS; }
  popups = popups.filter(p => p.life > 0);
  for (const f of foes) {
    f.plugin.blink -= PS;
    // a Mossgob knocked flat on its side and pinned there is out of the fight
    f.plugin.flat = Math.abs(Math.sin(f.angle)) > 0.8 ? f.plugin.flat + PS : 0;
    if (f.plugin.flat > 1.3 && !f.plugin.dead) { f.plugin.dead = true; removeQueue.add(f); }
  }
  if (removeQueue.size) processRemovals();

  // fire trails
  for (const s of shots) if (s.plugin.type === 'fire' && Math.random() < 0.5)
    particles.push({ x: s.position.x, y: s.position.y, vx: (Math.random() - 0.5) * 40, vy: -40, life: 0.4, max: 0.4, size: 6 + Math.random() * 6, color: Math.random() < 0.5 ? '#ffb347' : '#e2452b', g: -100, fire: true });

  // state transitions
  if (state === 'intro') {
    introT += PS;
    if (introT > (viewW >= WORLD_W ? 0.4 : 1.4)) { state = 'ready'; stateT = 0; hint('Tap to swing'); }
  }
  if (state === 'flight') {
    let maxV = 0;
    for (const b of bodies) if (!b.isStatic) maxV = Math.max(maxV, b.speed / VU);
    calmT = maxV < 30 ? calmT + PS : 0;
    if ((calmT > 0.6 && stateT > 1.2) || stateT > 11) { state = 'settle'; stateT = 0; }
  }
  if (foes.length === 0 && winT < 0 && state !== 'done' && state !== 'intro') winT = 0;
  if (winT >= 0) { winT += PS; if (winT > 1.4) finish(true); }
  else if (state === 'settle' && stateT > 0.6) {
    const left = Object.values(ammo).reduce((a, b) => a + b, 0);
    if (left === 0) finish(false);
    else { state = 'reload'; stateT = 0; hint('Tap to swing'); }
  }

  shake *= 0.9;
}
function leadShot() {
  let best = null;
  for (const s of shots) if (!s.plugin.dead && (!best || s.position.x > best.position.x)) best = s;
  return best;
}

// ---------- finish ----------
function finish(won) {
  if (state === 'done') return;
  state = 'done'; winT = -1; hint('');
  const left = Object.values(ammo).reduce((a, b) => a + b, 0);
  let stars = 0;
  if (won) {
    score += left * 1500; updateHud();
    stars = shotsUsed <= level.par ? 3 : shotsUsed <= level.par + 1 ? 2 : 1;
    progress.stars[levelIdx] = Math.max(progress.stars[levelIdx] || 0, stars);
    progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, levelIdx + 2));
    saveProgress(); sfx.win();
  } else sfx.lose();
  setTimeout(() => {
    $('resTitle').textContent = won ? (levelIdx === LEVELS.length - 1 ? 'The Keep has fallen!' : 'Fort fallen!') : 'The Mossgobs hold out';
    $('resStars').innerHTML = won ? [0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('') : '';
    $('resText').textContent = won
      ? `${shotsUsed} shot${shotsUsed > 1 ? 's' : ''} used · ${left} spare (+${left * 1500}) · score ${score}`
      : `${foes.length} Mossgob${foes.length > 1 ? 's' : ''} still standing. Try a different release point.`;
    $('resNext').style.display = won && levelIdx < LEVELS.length - 1 ? '' : 'none';
    $('result').classList.add('show');
  }, 500);
}

// ---------- drawing ----------
const hills1 = [], hills2 = [], clouds = [];
for (let i = 0; i <= 60; i++) { hills1.push(Math.sin(i * 0.7) * 40 + Math.sin(i * 1.9) * 18); hills2.push(Math.sin(i * 0.45 + 2) * 60 + Math.sin(i * 1.3) * 25); }
for (let i = 0; i < 9; i++) clouds.push({ x: Math.random() * 4000, y: 120 + Math.random() * 380, s: 0.6 + Math.random() * 0.9 });

function render() {
  const dpr = DPR;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // sky
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2e2345'); g.addColorStop(0.45, '#9b4b5e'); g.addColorStop(0.75, '#f08a4b'); g.addColorStop(1, '#ffcf7a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sx = (x, f) => (x - camX * f) * scale, sy = y => (y - camY) * scale;
  // sun
  ctx.fillStyle = '#ffe3a1'; ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.arc(sx(2200, 0.1), sy(GY - 330), 90 * scale, 0, 7); ctx.fill();
  ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(sx(2200, 0.1), sy(GY - 330), 150 * scale, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
  // clouds
  ctx.fillStyle = '#ffd9b880';
  for (const c of clouds) {
    const x = ((c.x + time * 8 * c.s - camX * 0.15) % 4000 + 4000) % 4000 - 600;
    const y = c.y;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse((x + k * 55 * c.s) * scale, sy(y) + (k % 2 ? -12 : 0) * scale, 70 * c.s * scale, 26 * c.s * scale, 0, 0, 7); ctx.fill(); }
  }
  // far hills with a distant castle silhouette
  drawHills(hills2, 0.25, GY - 210, 34, '#6b3d5a');
  drawHills(hills1, 0.5, GY - 120, 60, '#4a2d45');
  shakeX = (Math.random() - 0.5) * shake; shakeY = (Math.random() - 0.5) * shake;

  // ---- world space ----
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, (-camX + shakeX) * scale * dpr, (-camY + shakeY) * scale * dpr);
  // ground
  ctx.fillStyle = '#3d5a2a'; ctx.fillRect(-1500, GY, WORLD_W + 3000, 800);
  ctx.fillStyle = '#5c7f35'; ctx.fillRect(-1500, GY, WORLD_W + 3000, 14);
  ctx.fillStyle = '#2e4520';
  for (let x = -600; x < WORLD_W + 600; x += 38) { ctx.fillRect(x + ((x * 7) % 13), GY + 30 + ((x * 13) % 40), 16, 5); }
  ctx.fillStyle = '#7da347';
  for (let x = -600; x < WORLD_W + 600; x += 14) { const h = 6 + ((x * 31) % 9); ctx.beginPath(); ctx.moveTo(x, GY + 2); ctx.lineTo(x + 3, GY - h); ctx.lineTo(x + 6, GY + 2); ctx.fill(); }

  // ghost trail of previous shot
  ctx.fillStyle = '#ffffff55';
  for (const p of ghostTrail) { ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ffffffaa';
  for (const p of trail) { ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill(); }

  for (const b of bodies) if (b.plugin && b.plugin.kind === 'mound') drawMound(b);
  drawTrebuchet();
  for (const b of bodies) { const k = b.plugin && b.plugin.kind; if (k === 'block') drawBlock(b); }
  for (const b of foes) drawFoe(b);
  for (const s of shots) drawShot(s.position.x, s.position.y, s.plugin.r, s.plugin.type, s.angle);
  if (state === 'ready' || state === 'swing' || state === 'intro') {
    const { pos } = slingPos();
    if (ammo[selected] > 0) drawShot(pos.x, pos.y, SHOTS[selected].r, selected, 0);
  }
  if (state === 'swing' && phi <= PHI_MIN_RELEASE + 0.05) drawAim();

  // particles
  for (const p of particles) {
    const a = clamp(p.life / p.max, 0, 1);
    ctx.globalAlpha = p.fire ? a : Math.min(1, a * 2);
    ctx.fillStyle = p.color;
    if (p.chunk) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.fire ? 0.5 + a : 1), 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  ctx.font = '800 40px "Grenze Gotisch", serif'; ctx.textAlign = 'center';
  for (const p of popups) {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.lineWidth = 6; ctx.strokeStyle = '#2a1d2e'; ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = '#ffcf4a'; ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;

  // ---- screen space: off-screen marker for a high shot ----
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const lead = leadShot();
  if (lead && lead.position.y < camY) {
    const x = (lead.position.x - camX) * scale;
    ctx.fillStyle = '#fff6e6'; ctx.beginPath(); ctx.moveTo(x, 62); ctx.lineTo(x - 10, 80); ctx.lineTo(x + 10, 80); ctx.fill();
  }
}
let shakeX = 0, shakeY = 0;
function drawHills(arr, f, baseY, step, color) {
  ctx.fillStyle = color; ctx.beginPath();
  const off = camX * f, sy = y => (y - camY) * scale;
  ctx.moveTo(-10, H + 10);
  for (let i = 0; i < arr.length; i++) {
    const wx = i * 90 - 600;
    ctx.lineTo((wx - off) * scale, sy(baseY - arr[i]));
  }
  ctx.lineTo(W + 10, H + 10); ctx.fill();
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function drawBlock(b) {
  const { w, h, mat, hp, max, seed } = b.plugin, m = MATS[mat];
  ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
  ctx.fillStyle = m.dark; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = m.fill; ctx.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
  const long = w > h;
  if (mat === 'wood') {
    ctx.strokeStyle = m.dark; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.55;
    for (let k = 1; k < 3; k++) {
      ctx.beginPath();
      if (long) { const yy = -h / 2 + (h * k) / 3; ctx.moveTo(-w / 2 + 4, yy); ctx.bezierCurveTo(-w / 6, yy + 2, w / 6, yy - 2, w / 2 - 4, yy); }
      else { const xx = -w / 2 + (w * k) / 3; ctx.moveTo(xx, -h / 2 + 4); ctx.bezierCurveTo(xx + 2, -h / 6, xx - 2, h / 6, xx, h / 2 - 4); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = m.dark;
    const nail = (x, y) => { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); };
    if (long) { nail(-w / 2 + 7, 0); nail(w / 2 - 7, 0); } else { nail(0, -h / 2 + 7); nail(0, h / 2 - 7); }
  } else if (mat === 'stone') {
    ctx.fillStyle = m.light; ctx.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, 4);
    ctx.strokeStyle = m.dark; ctx.lineWidth = 2;
    if (!long && h > w * 1.5) { for (let yy = -h / 2 + w; yy < h / 2 - 4; yy += w) { ctx.beginPath(); ctx.moveTo(-w / 2, yy); ctx.lineTo(w / 2, yy); ctx.stroke(); } }
    else if (long && w > h * 1.5) { for (let xx = -w / 2 + h * 1.6; xx < w / 2 - 4; xx += h * 1.6) { ctx.beginPath(); ctx.moveTo(xx, -h / 2); ctx.lineTo(xx, h / 2); ctx.stroke(); } }
    else { ctx.fillStyle = m.dark; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(-w / 6, h / 8, w / 9, 0, 7); ctx.arc(w / 5, -h / 6, w / 12, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  } else {
    ctx.strokeStyle = m.dark; ctx.lineWidth = 1; ctx.globalAlpha = 0.7;
    const n = Math.max(3, Math.floor((long ? w : h) / 7));
    for (let k = 0; k < n; k++) {
      ctx.beginPath();
      if (long) { const xx = -w / 2 + (k + 0.5) * w / n; ctx.moveTo(xx, -h / 2 + 2); ctx.lineTo(xx + 3, h / 2 - 2); }
      else { const yy = -h / 2 + (k + 0.5) * h / n; ctx.moveTo(-w / 2 + 2, yy); ctx.lineTo(w / 2 - 2, yy + 3); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // cracks
  const dmg = 1 - hp / max;
  if (dmg > 0.25) {
    ctx.strokeStyle = '#1c1018'; ctx.lineWidth = 2; ctx.globalAlpha = Math.min(0.9, dmg);
    let r = seed; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    const n = dmg > 0.6 ? 3 : 1;
    for (let k = 0; k < n; k++) {
      ctx.beginPath(); let x = (rnd() - 0.5) * w * 0.6, y = (rnd() - 0.5) * h * 0.6; ctx.moveTo(x, y);
      for (let j = 0; j < 3; j++) { x += (rnd() - 0.5) * Math.min(w, 40); y += (rnd() - 0.5) * Math.min(h, 40); ctx.lineTo(clamp(x, -w / 2, w / 2), clamp(y, -h / 2, h / 2)); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
function drawFoe(b) {
  const { w, h, hp, max, blink, hue, big } = b.plugin;
  ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
  const hurt = hp < max * 0.6;
  // body
  ctx.fillStyle = `hsl(${88 + hue},40%,${hurt ? 32 : 40}%)`;
  roundRect(-w / 2, -h / 2 + h * 0.18, w, h * 0.82, w * 0.4); ctx.fill();
  ctx.fillStyle = `hsl(${88 + hue},45%,55%)`;
  ctx.beginPath(); ctx.ellipse(0, h * 0.18, w * 0.3, h * 0.2, 0, 0, 7); ctx.fill();
  // moss tufts
  ctx.fillStyle = '#9cc45a';
  ctx.beginPath(); ctx.arc(-w * 0.42, -h * 0.02, w * 0.14, 0, 7); ctx.arc(w * 0.44, h * 0.1, w * 0.12, 0, 7); ctx.fill();
  // eyes (look toward the trebuchet, to the left)
  const ey = -h * 0.05, ex = w * 0.17;
  const closed = blink < 0.12 && blink > 0;
  if (blink < 0) b.plugin.blink = 2 + Math.random() * 4;
  ctx.fillStyle = '#fffbe8';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    if (closed) { ctx.fillRect(s * ex - w * 0.11, ey, w * 0.22, 2.5); }
    else { ctx.ellipse(s * ex, ey, w * 0.12, h * 0.1, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#1a1020'; ctx.beginPath(); ctx.arc(s * ex - w * 0.04, ey + 1, w * 0.06, 0, 7); ctx.fill(); ctx.fillStyle = '#fffbe8'; }
  }
  // brows
  ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-ex - w * 0.13, ey - h * 0.15); ctx.lineTo(-ex + w * 0.1, ey - h * 0.09);
  ctx.moveTo(ex + w * 0.13, ey - h * 0.15); ctx.lineTo(ex - w * 0.1, ey - h * 0.09); ctx.stroke();
  // mouth + tooth
  ctx.beginPath(); ctx.moveTo(-w * 0.15, h * 0.13); ctx.quadraticCurveTo(0, h * (hurt ? 0.06 : 0.2), w * 0.15, h * 0.13); ctx.stroke();
  ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.moveTo(w * 0.05, h * 0.15); ctx.lineTo(w * 0.1, h * 0.25); ctx.lineTo(w * 0.13, h * 0.14); ctx.fill();
  // bucket helmet with a feather
  ctx.fillStyle = '#6d6a78';
  ctx.beginPath(); ctx.moveTo(-w * 0.42, -h * 0.2); ctx.lineTo(-w * 0.32, -h * 0.5); ctx.lineTo(w * 0.32, -h * 0.5); ctx.lineTo(w * 0.42, -h * 0.2); ctx.fill();
  ctx.fillStyle = '#4b4856'; ctx.fillRect(-w * 0.46, -h * 0.24, w * 0.92, h * 0.07);
  ctx.fillStyle = big ? '#e2452b' : '#ffb347';
  ctx.beginPath(); ctx.ellipse(w * 0.2, -h * 0.62, w * 0.08, h * 0.16, 0.5, 0, 7); ctx.fill();
  ctx.restore();
}
function drawShot(x, y, r, type, angle) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  if (type === 'stone') {
    ctx.fillStyle = '#5c5966'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#8e8b96'; ctx.beginPath(); ctx.arc(-r * 0.15, -r * 0.15, r * 0.8, 0, 7); ctx.fill();
    ctx.fillStyle = '#b3b0bb'; ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.25, 0, 7); ctx.fill();
  } else if (type === 'hail') {
    ctx.fillStyle = '#3f5a7d'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#9cc0ea';
    for (let k = 0; k < 5; k++) { const a = k * 1.256; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.28, 0, 7); ctx.fill(); }
  } else {
    ctx.fillStyle = '#7a2e1f'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#c2452d'; ctx.beginPath(); ctx.arc(0, 1, r * 0.85, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8c07a'; ctx.fillRect(-r * 0.3, -r * 1.25, r * 0.6, r * 0.45);
    ctx.fillStyle = '#ffd25a'; ctx.beginPath(); ctx.ellipse(0, -r * 1.4, r * 0.18, r * 0.35, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function drawTrebuchet() {
  const px = TREB_X, py = PIVOT_Y;
  // base frame
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 18;
  ctx.beginPath(); ctx.moveTo(px - 110, GY - 22); ctx.lineTo(px + 110, GY - 22); ctx.stroke();
  ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(px - 85, GY - 22); ctx.lineTo(px, py); ctx.lineTo(px + 85, GY - 22); ctx.stroke();
  ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(px - 48, GY - 100); ctx.lineTo(px + 48, GY - 100); ctx.stroke();
  // wheels
  for (const wx of [px - 85, px + 85]) {
    ctx.fillStyle = '#3e2412'; ctx.beginPath(); ctx.arc(wx, GY - 20, 20, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a2e'; ctx.beginPath(); ctx.arc(wx, GY - 20, 7, 0, 7); ctx.fill();
  }
  // arm
  const c = Math.cos(phi), s = Math.sin(phi);
  const tip = { x: px + ARM * c, y: py - ARM * s }, back = { x: px - SHORT * c, y: py + SHORT * s };
  // counterweight hangs straight down from the short end
  ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(back.x, back.y); ctx.lineTo(back.x, back.y + 30); ctx.stroke();
  ctx.fillStyle = '#4b4856'; roundRect(back.x - 30, back.y + 28, 60, 52, 6); ctx.fill();
  ctx.fillStyle = '#6d6a78'; ctx.fillRect(back.x - 30, back.y + 40, 60, 6); ctx.fillRect(back.x - 30, back.y + 62, 60, 6);
  ctx.strokeStyle = '#9a6634'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(back.x, back.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
  ctx.fillStyle = '#3e2412'; ctx.beginPath(); ctx.arc(px, py, 9, 0, 7); ctx.fill();
  // sling rope
  if (state === 'ready' || state === 'swing' || state === 'intro') {
    const { pos } = slingPos();
    ctx.strokeStyle = '#e8d5a8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(pos.x, pos.y); ctx.stroke();
  } else {
    ctx.strokeStyle = '#e8d5a8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(tip.x + 6, tip.y + 44); ctx.stroke();
  }
  ctx.lineCap = 'butt';
}
function drawAim() {
  const { dir, pos } = slingPos();
  if (phi > PHI_MIN_RELEASE) return;
  let x = pos.x, y = pos.y, vx = dir.x * LAUNCH_SPEED, vy = dir.y * LAUNCH_SPEED;
  ctx.fillStyle = '#fff6e6';
  for (let i = 0; i < 9; i++) {
    for (let k = 0; k < 4; k++) { vy += 1000 * 0.012; x += vx * 0.012; y += vy * 0.012; }
    ctx.globalAlpha = 0.85 - i * 0.09; ctx.beginPath(); ctx.arc(x, y, 6 - i * 0.4, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const deg = Math.round((phi * 180 / Math.PI) - 90);
  ctx.font = '800 30px "Alegreya Sans", sans-serif'; ctx.textAlign = 'left';
  ctx.lineWidth = 5; ctx.strokeStyle = '#2a1d2e'; ctx.strokeText(deg + '°', pos.x + 26, pos.y - 20);
  ctx.fillStyle = '#fff6e6'; ctx.fillText(deg + '°', pos.x + 26, pos.y - 20);
}
function drawMound(b) {
  const v = b.vertices;
  ctx.fillStyle = '#4c6b2f'; ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y);
  for (let i = 1; i < v.length; i++) ctx.lineTo(v[i].x, v[i].y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7da347'; ctx.lineWidth = 10;
  let top = v.filter(p => p.y < GY - 10).sort((a, b) => a.x - b.x);
  if (top.length >= 2) { ctx.beginPath(); ctx.moveTo(top[0].x, top[0].y + 3); ctx.lineTo(top[top.length - 1].x, top[top.length - 1].y + 3); ctx.stroke(); }
  ctx.fillStyle = '#3d5a2a';
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(b.position.x - 200 + i * 80, b.position.y + 20 + (i % 2) * 30, 10, 0, 7); ctx.fill(); }
}

// ---------- camera ----------
function updateCamera(dt) {
  camTY = baseCamY();
  if (state === 'intro') {
    camTX = clampCamX(level.castleX - viewW / 2);
    if (introT > 0.9) camTX = clampCamX(0);
  } else if (state === 'flight') {
    const lead = leadShot();
    if (lead) {
      camTX = clampCamX(lead.position.x - viewW * 0.4);
      if (lead.position.y - 120 < camTY) camTY = Math.max(lead.position.y - 120, baseCamY() - 900);
    }
  } else if (state === 'settle' || state === 'done') {
    // hold
  } else if (state === 'reload' || state === 'ready' || state === 'swing') {
    if (!manualCam) camTX = clampCamX(0);
  }
  const k = Math.min(1, dt * (state === 'flight' ? 6 : 3));
  camX += (camTX - camX) * k; camY += (camTY - camY) * k;
}

// ---------- HUD ----------
const $ = id => document.getElementById(id);
function updateHud() { $('foeCount').textContent = foes.length; $('score').textContent = score; }
let hintTimer = 0;
function hint(t) { const h = $('hint'); h.textContent = t; h.style.opacity = t ? 1 : 0; }
function renderAmmo() {
  const el = $('ammo');
  el.innerHTML = Object.keys(SHOTS).filter(k => k in ammo).map(k => {
    const t = SHOTS[k];
    const bg = k === 'stone' ? 'radial-gradient(circle at 35% 35%,#b3b0bb,#5c5966)' : k === 'hail' ? 'radial-gradient(circle at 35% 35%,#9cc0ea,#3f5a7d)' : 'radial-gradient(circle at 40% 60%,#ffb347,#c2452d 60%,#7a2e1f)';
    return `<button class="am ${k === selected ? 'on' : ''}" data-k="${k}" ${ammo[k] > 0 ? '' : 'disabled'}><i style="background:${bg}"></i><span>${t.name} <small>${t.note}</small></span> ×${ammo[k]}</button>`;
  }).join('');
  el.querySelectorAll('.am').forEach(b => b.addEventListener('pointerdown', e => {
    e.stopPropagation();
    if (state !== 'ready' && state !== 'reload' && state !== 'intro') return;
    selected = b.dataset.k; renderAmmo();
  }));
}
function hideOverlays() { $('title').classList.remove('show'); $('result').classList.remove('show'); }
function showMenu() {
  state = 'menu'; hint('');
  $('grid').innerHTML = LEVELS.map((l, i) => {
    const st = progress.stars[i] || 0, locked = i + 1 > progress.unlocked;
    return `<button class="lvb" data-i="${i}" ${locked ? 'disabled' : ''} aria-label="Level ${i + 1}: ${l.name}">${i + 1}<small>${locked ? '' : '★'.repeat(st) || '·'}</small></button>`;
  }).join('');
  $('grid').querySelectorAll('.lvb').forEach(b => b.addEventListener('click', () => { audio(); loadLevel(+b.dataset.i); }));
  $('result').classList.remove('show'); $('title').classList.add('show');
}

// ---------- input ----------
let down = null;
canvas.addEventListener('pointerdown', e => {
  audio();
  down = { x: e.clientX, y: e.clientY, cx: camX, moved: false };
  if (state === 'ready' && viewW < WORLD_W) return; // could be a pan; decide on pointerup
  press();
});
canvas.addEventListener('pointermove', e => {
  if (!down) return;
  const dx = e.clientX - down.x;
  if (Math.abs(dx) > 12 && (state === 'ready' || state === 'reload') && viewW < WORLD_W) {
    down.moved = true; manualCam = true;
    camTX = clampCamX(down.cx - dx / scale); camX = camTX;
  }
});
canvas.addEventListener('pointerup', () => {
  if (down && !down.moved && state === 'ready' && viewW < WORLD_W) press();
  down = null;
});
addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'Enter') { if (!$('title').classList.contains('show') && !$('result').classList.contains('show')) { audio(); press(); e.preventDefault(); } }
  if (e.code === 'KeyR' && level) loadLevel(levelIdx);
});
function press() {
  if (state === 'ready') {
    if (!(ammo[selected] > 0)) return;
    state = 'swing'; stateT = 0; phiVel = 0; manualCam = false;
    hint('Tap to release!'); sfx.creak();
  } else if (state === 'swing') {
    if (phi <= PHI_MIN_RELEASE) launch(); else releaseQueued = true;
  } else if (state === 'flight') {
    if (!splitDone) splitHail();
  }
}
$('menuBtn').addEventListener('click', showMenu);
$('retryBtn').addEventListener('click', () => level && loadLevel(levelIdx));
$('playBtn').addEventListener('click', () => { audio(); loadLevel(Math.min(progress.unlocked, LEVELS.length) - 1); });
$('resMenu').addEventListener('click', showMenu);
$('resRetry').addEventListener('click', () => loadLevel(levelIdx));
$('resNext').addEventListener('click', () => loadLevel(Math.min(LEVELS.length - 1, levelIdx + 1)));

// ---------- loop ----------
let last = performance.now(), acc = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (engine && state !== 'menu') {
    acc += dt * 1000;
    while (acc >= DT) { step(); acc -= DT; }
    updateCamera(dt);
  }
  if (engine) render(); else renderIdle();
  requestAnimationFrame(tick);
}
function renderIdle() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2e2345'); g.addColorStop(0.6, '#9b4b5e'); g.addColorStop(1, '#f08a4b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
// show the first level behind the title card
loadLevel(0); state = 'menu';
showMenu();
requestAnimationFrame(tick);

// test hook
window.__sf = { get state() { return state; }, get dump() { return bodies.map(b => [b.plugin && b.plugin.kind, Math.round(b.position.x), Math.round(b.position.y), +b.angle.toFixed(2)]); }, get foes() { return foes.length; }, get phi() { return phi; }, press, loadLevel, get ammo() { return ammo; } };
}
