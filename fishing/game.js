// Rules, input, sound and the overlay layer (line, lure, splashes, jumping fish).
const $ = id => document.getElementById(id), rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const DAY = 300, MAX = 42, MIN = 8, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOME = [.7, 6.2];                          // where the lure comes back to, beside the boat
const SPOTS = [
  { name: 'Pine Point', base: 5, slope: .02, mix: { largemouth: 6, spotted: 3, bluegill: 2, crappie: 2 } },
  { name: 'Dock Row', base: 3.4, slope: .015, mix: { largemouth: 7, bluegill: 4, crappie: 4 } },
  { name: 'Channel Ledge', base: 6.4, slope: .05, mix: { striper: 5, catfish: 4, spotted: 4, largemouth: 1 } }
];
const store = { get: () => { try { return +localStorage.getItem('lastlight.best') || 0 } catch { return 0 } }, set: v => { try { localStorage.setItem('lastlight.best', v) } catch { } } };

const G = { state: 'menu', time: 0, spot: 0, lure: 1, bag: [], all: [], fish: [], hold: false, aim: 836, power: 0, lean: 0, tension: 0, big: 0 };
const say = (t, big) => { const e = $('say'); if (e.textContent !== t) e.textContent = t; e.className = 'hud' + (big ? ' big' : ''); };
let flash = 0; const shout = (t, s = 1.6) => { say(t, 1); flash = s; };

// ---------- sound, all synthesised ----------
const S = {
  on: true, start() {
    if (this.a) return this.a.resume(); const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const a = this.a = new A(); this.out = a.createGain(); this.out.gain.value = this.on ? .8 : 0; this.out.connect(a.destination);
    const n = a.createBuffer(1, a.sampleRate * 4, a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1; this.n = n;
    const loop = (f, q, type, vol) => { const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = vol; s.connect(b).connect(g).connect(this.out); s.start(); return { b, g }; };
    this.lap = loop(420, .7, 'lowpass', .1); this.motor = loop(120, 6, 'bandpass', 0); const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = .23; lg.gain.value = .05; l.connect(lg).connect(this.lap.g.gain); l.start();
  },
  blip(f, d, v, type = 'square', f2 = f) { if (!this.a) return; const a = this.a, o = a.createOscillator(), g = a.createGain(), t = a.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(1e-4, t + d); o.connect(g).connect(this.out); o.start(t); o.stop(t + d); },
  noise(f, d, v, f2 = f, q = .8) { if (!this.a) return; const a = this.a, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = this.n; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(1e-4, t + d); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random() * 2); s.stop(t + d); },
  splash(k = 1) { this.noise(1400, .35 + .4 * k, .35 * k, 300); this.noise(3800, .2 + .3 * k, .12 * k, 1500); }
};

// ---------- fish in the lake ----------
const bottom = D => { const s = SPOTS[G.spot]; return s.base + D * s.slope + Math.sin(D * .33 + G.spot * 2) * .55 + Math.sin(D * .9) * .18; };
function addFish(anywhere) {
  const m = SPOTS[G.spot].mix, bag = Object.entries(m).flatMap(([k, n]) => Array(n).fill(k)), id = pick(bag), sp = SPECIES[id];
  const w = sp.lb[0] + (sp.lb[1] - sp.lb[0]) * Math.pow(Math.random(), 2.3), D = rand(10, 40), zmax = bottom(D) - .3;
  G.fish.push({ id, sp, w, D, X: clamp(rand(-.42, .62) * D, -15, 24), z: clamp(rand(...sp.z), .3, zmax), a: rand(0, 6.28), want: 0, rest: anywhere ? 0 : 4, swirl: rand(1, 14) });
}
const stock = () => { G.fish = []; for (let i = 0; i < 17; i++)addFish(1); };
function swim(dt) {
  const L = G.state === 'work' ? G.L : null;
  for (const f of G.fish) {
    if (f === G.on) continue; f.rest -= dt; let near = 0;
    if (L && f.rest <= 0) {
      const d = Math.hypot(f.X - L.X, f.D - L.D), dz = Math.abs(f.z - L.z), r = 7.5; near = clamp(1 - d / r) * clamp(1.25 - dz / 3.2);
      if (near > 0) {
        const love = f.sp.like[LURES[G.lure].id] * L.act;
        f.want = clamp(f.want + dt * (near * love * .5 - .05), 0, 1.4);
        if (f.want > .22) { const v = (1 + f.want * 2.1) * dt, k = Math.max(d, .01); if (d > .35) { f.X += (L.X - f.X) / k * v; f.D += (L.D - f.D) / k * v; } f.z += clamp(L.z - f.z, -1, 1) * dt * 1.6; f.a = Math.atan2(L.D - f.D, L.X - f.X); }
        if (f.want > 1 && d < .9 && dz < 1.2) return bite(f);
      }
    }
    if (near <= 0 || f.want <= .22) { f.want = Math.max(0, f.want - dt * .12); f.a += rand(-1, 1) * dt * 1.5; f.X += Math.cos(f.a) * dt * .35; f.D += Math.sin(f.a) * dt * .35; if (f.D < 9 || f.D > 41 || f.X < -.45 * f.D || f.X > .66 * f.D) f.a = Math.atan2(24 - f.D, 3 - f.X); f.z = clamp(f.z, .3, bottom(f.D) - .25); }
    if ((f.swirl -= dt) < 0) { f.swirl = rand(9, 26); if (f.z < 2.2) { ring(f.X, f.D, .55); if (Math.random() < .4) drops(f.X, f.D, 5, .5); } }
  }
}

// ---------- small effects ----------
const bits = [];
const ring = (X, D, amp = 1) => { const [x, y] = toScreen(X, D); R.ripples.push({ x, y, age: 0, amp }); if (R.ripples.length > 10) R.ripples.shift(); };
function drops(X, D, n, pow) { for (let i = 0; i < n; i++)bits.push({ X, D, h: 0, vx: rand(-1, 1) * pow, vd: rand(-.6, .6) * pow, vh: rand(1, 4) * pow, r: rand(.012, .04), t: 0 }); }

// ---------- one cast ----------
function release() {
  const D = mix(MIN, MAX, G.power), [X] = [laneX(D)]; G.state = 'fly'; G.L = { X: HOME[0], D: 3, X1: X, D1: D, z: 0, t: 0, dur: .75 + D / 45, h: 1.8, act: 0, tw: 0, trail: [] }; G.swing = .001;
  S.noise(900, .35, .3, 2600); S.noise(3200, .5 + D / 50, .05, 5200, 3);
}
const laneX = D => (G.aim - CX) * D / FOC;
const edgeY = x => x < 335 ? 236 : x < 565 ? 418 : x < 1000 ? 480 + (x - 560) * .345 - 14 : 626 + (x - 1000) * .49;
function reach(p) { // where the current power lands, kept clear of the hull
  let D = mix(MIN, MAX, p); while (D < MAX && YH + CAM / D > edgeY(G.aim)) D += .25; return D;
}
function work(dt) {
  const L = G.L, id = LURES[G.lure].id, reel = G.hold && G.held > .14, bot = bottom(L.D) - .08, moving = reel || L.tw > 0;
  L.tw = Math.max(0, L.tw - dt * 1.7); L.still = moving ? 0 : (L.still || 0) + dt;
  const v = reel ? { frog: 1.7, crank: 2.5, worm: 1.6, jig: 1.7 }[id] : L.tw * 1.1; const dx = HOME[0] - L.X, dd = HOME[1] - L.D, d = Math.hypot(dx, dd);
  L.X += dx / d * v * dt; L.D += dd / d * v * dt;
  if (id === 'frog') { L.z = 0; L.act = L.tw > 0 ? 1.25 : L.still < 2.4 ? 1 : reel ? .55 : .25; }
  if (id === 'crank') { L.z += ((reel ? Math.min(3, bot) : 0) - L.z) * dt * (reel ? .55 : .5); L.act = reel ? 1.1 : L.still < 1.2 ? .8 : .2; }
  if (id === 'worm') { L.z = clamp(L.z + dt * (reel ? -.35 : .6), .1, bot); L.act = reel ? .85 : L.still < 4 ? 1.15 : .35; }
  if (id === 'jig') { const lift = L.tw > 0 ? -1.3 : reel ? -.35 : 1.5; L.z = clamp(L.z + dt * lift, .1, bot); L.act = L.tw > 0 ? 1.35 : bot - L.z < 1.2 && L.still < 3 ? 1.1 : .4; }
  if ((L.wake = (L.wake || 0) - dt) < 0 && L.z < .15 && moving) { L.wake = .38; ring(L.X, L.D, .3); }
  L.trail.push([L.D, L.z]); if (L.trail.length > 160) L.trail.shift();
  if (d < .5) { G.state = 'idle'; G.L = null; say('Point and hold to cast'); }
}
function bite(f) { G.on = f; G.state = 'bite'; G.bt = 1.5; f.want = 0; G.L.X = f.X; G.L.D = f.D; shout('Fish on! Tap to set the hook', 9); ring(f.X, f.D, f.z < 1 ? 1.4 : .5); if (f.z < .8) { S.splash(.8); drops(f.X, f.D, 14, .8); } S.blip(90, .12, .5, 'sine', 50); G.kick = 1; navigator.vibrate?.([40, 50, 40]); }
function hook() {
  const f = G.on; G.state = 'fight'; G.F = { st: 1, mode: 'run', mt: rand(1.2, 2.2), dir: Math.random() < .5 ? -1 : 1, snap: 0, slack: 0, air: 0, jumps: 0, str: clamp((.4 + .175 * Math.sqrt(f.w)) * f.sp.pull, .38, 1) };
  G.tension = .45; G.L.z = f.z; G.kick = 1.6; G.need = .45; document.body.classList.add('fighting'); shout('Hooked up!', 1.1); S.noise(500, .2, .4, 1500);
}
function lose(why) { const f = G.on; if (f) { f.rest = 14; f.want = 0; f.z = 2; } G.on = null; G.state = 'idle'; G.L = null; document.body.classList.remove('fighting'); shout(why, 2.4); G.tension = 0; }
function fight(dt) {
  const f = G.on, F = G.F, L = G.L, reel = G.hold && G.need <= 0; G.need -= dt; F.mt -= dt;
  if (F.air > 0) {
    F.air -= dt; if (F.air <= 0) { S.splash(1); drops(L.X, L.D, 34, 1.3); ring(L.X, L.D, 1.8); F.mode = 'run'; F.mt = .8; }
  } else if (F.mt <= 0) {
    if (F.mode === 'run') { F.mode = 'rest'; F.mt = rand(1.5, 2.8) + (1 - F.st) * 1.6; }
    else if (f.sp.jump && F.st > .22 && F.jumps < 3 && L.D < 30 && Math.random() < .5) { F.air = F.airT = 1.05; F.jumps++; F.mode = 'jump'; F.jd = F.dir; S.splash(.9); drops(L.X, L.D, 26, 1.2); ring(L.X, L.D, 1.4); shout('Jumping! Stop reeling', 1.1); }
    else { F.mode = 'run'; F.mt = rand(.8, 1.9) * (.45 + F.st * .6); if (Math.random() < .6) F.dir *= -1; }
  }
  const run = F.mode === 'run' && F.air <= 0, pull = F.str * (.4 + .6 * F.st) * (run ? 1.15 : F.air > 0 ? .55 : .5), against = -G.lean * F.dir;
  let want = reel ? pull + .3 + (F.air > 0 ? .5 : 0) : pull * (run ? .72 : .22); want -= against * (run ? .13 : .04) * (against > 0 ? 1 : 1.5);
  G.tension += (Math.max(0, want) - G.tension) * Math.min(1, dt * 4.5);
  F.st = clamp(F.st - dt * (.022 + .085 * clamp(G.tension) * (1 + Math.max(0, against) * .8)) / (.6 + f.w * .11));
  const dx = HOME[0] - L.X, dd = HOME[1] - L.D, d = Math.hypot(dx, dd);
  let v = reel ? (run ? .7 : 2.6) * (1.25 - pull) : 0; if (run) v -= (reel ? .8 : 2.6) * pull * (.3 + F.st);
  if (F.air <= 0 || !reel) { L.X += dx / d * v * dt; L.D += dd / d * v * dt; }
  L.X += F.dir * (run ? 1.7 : .35) * pull * dt * 1.6; if (L.X < -.4 * L.D) F.dir = 1; if (L.X > .6 * L.D) F.dir = -1; L.D = clamp(L.D, 5.5, 46);
  // never let the fish swim through the hull
  const [sx, sy] = toScreen(L.X, L.D); if (sy > edgeY(sx) + 6) L.X += dt * 3;
  L.z += ((run ? f.z : .5) * F.st - L.z) * dt; f.X = L.X; f.D = L.D;
  if (L.z < .9 && Math.random() < dt * 3.5) { ring(L.X, L.D, run ? .8 : .4); if (run) drops(L.X, L.D, 4, .6); }
  if (run && !reel && Math.random() < dt * 30) S.blip(rand(1500, 1900), .03, .05);
  F.snap = Math.max(0, F.snap + dt * (G.tension > .95 ? 1.5 : -1)); F.slack = Math.max(0, F.slack + dt * (G.tension < .13 && F.air <= 0 ? 1 : -1.5));
  if (F.snap > 1) { S.blip(700, .15, .4, 'sawtooth', 90); G.kick = -2; return lose('The line snapped'); }
  if (F.slack > 2.1) return lose('Slack line. It shook the hook');
  if (flash <= 0) say(F.snap > .25 ? 'Too tight. Let go!' : F.slack > .7 ? 'Slack line. Reel!' : F.air > 0 ? 'Stop reeling!' : run ? (F.dir < 0 ? 'Running left. Lean right' : 'Running right. Lean left') : 'It’s resting. Reel!');
  if (d < 1.5) land();
}
function land() {
  const f = G.on, w = f.w, sp = f.sp; G.all.push(w); G.bag.push({ id: f.id, w }); G.bag.sort((a, b) => b.w - a.w); const cull = G.bag.length > 5 ? G.bag.pop() : null;
  G.fish.splice(G.fish.indexOf(f), 1); addFish(); S.splash(.8); [523, 659, 784].forEach((q, i) => setTimeout(() => S.blip(q, .3, .13, 'triangle'), i * 110));
  $('cname').textContent = sp.name; $('cw').textContent = lbs(w); $('cl').textContent = inches(f.id, w).toFixed(1) + ' in';
  $('cnote').textContent = cull && cull.w === w ? 'Too small to help. Released.' : cull ? `Into the livewell. The ${lbs(cull.w)} fish goes back.` : `Fish ${G.bag.length} of 5 in the livewell.`;
  const c = $('pic').getContext('2d'); c.clearRect(0, 0, 1000, 440); c.drawImage(portrait(f.id), 0, 0);
  G.on = null; G.L = null; G.tension = 0; G.state = 'card'; G.cardAt = performance.now(); G.hold = false; document.body.classList.remove('fighting'); $('card').classList.add('on'); say(''); hud();
}
function next() { if (G.state !== 'card' || performance.now() - G.cardAt < 500) return; $('card').classList.remove('on'); G.state = 'idle'; say('Point and hold to cast'); $('next').blur(); if (G.time >= DAY) end(); }
const total = () => G.bag.reduce((a, b) => a + b.w, 0);
function end() {
  G.state = 'over'; G.L = null; document.body.classList.remove('playing', 'fighting'); const t = total(), b = Math.max(store.get(), t); store.set(b); $('ot').textContent = lbs(t); $('ob').textContent = lbs(b);
  $('list').replaceChildren(...(G.bag.length ? G.bag : [null]).map(f => { const li = document.createElement('li'), a = document.createElement('span'), w = document.createElement('b'); a.textContent = f ? SPECIES[f.id].name : 'Nothing in the livewell tonight'; w.textContent = f ? lbs(f.w) : ''; li.append(a, w); return li; })); $('over').classList.add('on');
}
function begin(d = {}) {
  Object.assign(G, { state: 'idle', time: d.time || 0, spot: d.spot || 0, bag: d.bag || [], lure: d.lure ?? 1, L: null, on: null, tension: 0, hold: false, power: 0 }); stock(); for (const e of document.querySelectorAll('.sheet')) e.classList.remove('on'); document.body.classList.add('playing'); say('Point and hold to cast'); hud();
}
function move() {
  if (G.state !== 'idle') return; G.state = 'drive'; G.spot = (G.spot + 1) % SPOTS.length; $('fade').textContent = SPOTS[G.spot].name; say(''); if (S.motor) S.motor.g.gain.setTargetAtTime(.5, S.a.currentTime, .2);
  setTimeout(() => $('fade').style.opacity = 1, 900); setTimeout(() => { stock(); G.time = Math.min(DAY, G.time + 8); hud(); }, 1700); setTimeout(() => { $('fade').style.opacity = 0; if (S.motor) S.motor.g.gain.setTargetAtTime(0, S.a.currentTime, .3); if (G.state === 'drive') { G.state = 'idle'; say('Point and hold to cast'); } }, 2500);
}
function choose(i) { if (G.state !== 'idle') return; G.lure = i; hud(); say(LURES[i].tip); flash = 2.6; S.blip(1200, .04, .08); }

// ---------- HUD ----------
$('lures').append(...LURES.map((l, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = 168; c.height = 84; drawLure(c.getContext('2d'), l.id, 84, 40, 135); b.append(c, l.name); b.onclick = () => choose(i); return b; }));
$('slots').append(...Array.from({ length: 5 }, () => document.createElement('i')));
function hud() {
  [...$('lures').children].forEach((b, i) => b.setAttribute('aria-pressed', i === G.lure)); [...$('slots').children].forEach((e, i) => { const f = G.bag[i]; e.textContent = f ? f.w.toFixed(1) : ''; e.className = f ? 'on' : ''; });
  $('total').textContent = lbs(total()); $('spot').textContent = SPOTS[G.spot].name;
}
function tick() {
  const m = 31 + Math.floor(G.time / DAY * 60); $('time').textContent = `${7 + Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} pm`; $('day').firstChild.style.width = (1 - G.time / DAY) * 100 + '%'; document.body.classList.toggle('locked', G.state !== 'idle');
  if (G.state === 'fight') { $('ten').firstChild.style.left = clamp(G.tension) * 100 + '%'; $('stam').firstChild.style.width = G.F.st * 100 + '%'; $('dist').textContent = Math.max(0, Math.round((G.L.D - 5) * 3.28)) + ' ft out'; }
}

// ---------- fish finder: looks out along the cast ----------
const sc = $('sonar').getContext('2d');
function sonar() {
  const c = sc, W = 300, H = 150, px = D => 8 + (D - 5) / 40 * (W - 16), maxz = 8.5, py = z => 12 + z / maxz * (H - 12), t = R.t; let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5f7fe0'); g.addColorStop(1, '#3a3ec2'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createLinearGradient(0, 8, 0, 34); g.addColorStop(0, '#b09a2c'); g.addColorStop(.55, '#8a4d18cc'); g.addColorStop(1, '#8a4d1800'); c.fillStyle = g; c.fillRect(0, 8, W, 26);
  for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? '#d3bf4c66' : '#5b2a1066'; c.fillRect((i * 53 + t * 9) % W, 10 + (i * 29) % 16, 5, 1.5); }
  c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 4)c.lineTo(x, py(bottom(5 + (x - 8) / (W - 16) * 40))); c.lineTo(W, H); g = c.createLinearGradient(0, H * .5, 0, H); g.addColorStop(0, '#f1dc6a'); g.addColorStop(.35, '#c47a26'); g.addColorStop(1, '#5e2a12'); c.fillStyle = g; c.fill(); c.strokeStyle = '#fff3a0'; c.lineWidth = 2; c.stroke();
  const lane = D => G.L && G.state !== 'fly' ? G.L.X + (D - G.L.D) * (G.L.X / G.L.D) : laneX(D);
  for (const f of G.fish) { const off = Math.abs(f.X - lane(f.D)); if (off > 6 && f !== G.on) continue; const x = px(f.D), y = py(f.z), r = 5 + Math.cbrt(f.w) * 3.4; c.globalAlpha = f === G.on ? 1 : clamp(1.25 - off / 6, .25, 1); c.lineCap = 'round'; for (const [col, w] of [['#7a2410', 6], ['#f08a24', 4], ['#ffe873', 1.8]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(x, y + r * .4, r, r * .55, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); } }
  c.globalAlpha = 1; const L = G.L; if (L && G.state !== 'fly') { c.strokeStyle = '#ffffff99'; c.lineWidth = 1.5; c.beginPath(); L.trail.forEach(([D, z], i) => c[i ? 'lineTo' : 'moveTo'](px(D), py(z))); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(px(L.D), py(L.z), 3.6, 0, 7); c.fill(); }
  c.font = '700 15px "Saira Semi Condensed",Arial'; c.textBaseline = 'alphabetic'; const lab = (s, x, y, al) => { c.textAlign = al; const w = c.measureText(s).width; c.fillStyle = '#0b1030b0'; c.fillRect(al === 'left' ? x - 3 : x - w - 3, y - 13, w + 6, 17); c.fillStyle = '#fff'; c.fillText(s, x, y); };
  lab((bottom(L ? L.D : 8) * 3.28).toFixed(1) + ' ft', 7, H - 7, 'left'); lab(L && G.state !== 'fly' ? 'lure ' + (L.z * 3.28).toFixed(0) + ' ft down' : '71°F', W - 7, H - 7, 'right');
}

// ---------- overlay ----------
const mc = $('mid').getContext('2d');
function overlay() {
  const c = mc, k = R.s * R.dpr; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(k, 0, 0, k, R.ox * R.dpr, R.oy * R.dpr); const dim = 1 - R.night * .55, L = G.L;
  if (G.state === 'idle' || G.state === 'charge') {
    const D = reach(G.state === 'charge' ? G.power : .5), [x, y] = toScreen(laneX(D), D), r = 1.5 * FOC / D; const pulse = G.state === 'charge' ? 1 : .55;
    if (G.state === 'charge') { const [a, b] = toScreen(laneX(MAX), MAX), [e, f] = toScreen(laneX(reach(0)), reach(0)); c.strokeStyle = 'rgba(255,240,215,.35)'; c.lineWidth = 2; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(e, f); c.lineTo(a, b); c.stroke(); c.setLineDash([]); }
    c.strokeStyle = `rgba(255,196,110,${pulse})`; c.lineWidth = 2.6; c.beginPath(); c.ellipse(x, y, r, Math.max(3, r * .2), 0, 0, 7); c.stroke(); c.fillStyle = `rgba(255,220,160,${pulse * .3})`; c.fill();
  }
  for (const b of bits) { const [x, y] = toScreen(b.X, b.D), q = FOC / b.D; c.fillStyle = `rgba(${240 * dim | 0},${222 * dim | 0},${196 * dim | 0},${clamp(.85 - b.t * .7)})`; c.beginPath(); c.ellipse(x, y - b.h * q, Math.max(.8, b.r * q), Math.max(.9, b.r * q * 1.25), 0, 0, 7); c.fill(); }
  if (!L) { const T = R.tip; if (T) { c.strokeStyle = 'rgba(214,226,170,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(...T); c.lineTo(T[0] + Math.sin(R.t * 1.3) * 3, T[1] + 46); c.stroke(); drawLure(c, LURES[G.lure].id, T[0] + Math.sin(R.t * 1.3) * 3, T[1] + 54, 26, 1.4); } return; }
  const px = FOC / L.D; let [x, y] = toScreen(L.X, L.D); const F = G.F; let fishAt = null;
  if (G.state === 'fly') y -= L.h * px; else if (G.state === 'fight' && F.air > 0) { const u = 1 - F.air / F.airT, h = Math.sin(u * Math.PI) * 1.15; fishAt = [x + F.jd * (u - .5) * px * 1.2, y - h * px - 2, u, y]; }
  // line
  const T = R.tip, tight = G.state === 'fight' ? clamp(G.tension * 2) : G.state === 'work' ? (G.hold ? .8 : .35) : .2, ex = fishAt ? fishAt[0] - F.jd * -8 : x, ey = fishAt ? fishAt[1] : y, far = Math.hypot(ex - T[0], ey - T[1]);
  c.strokeStyle = G.state === 'fight' && G.tension > .9 ? '#ffb08a' : `rgba(${222 * dim | 0},${232 * dim | 0},${182 * dim | 0},.8)`; c.lineWidth = 1.15; c.beginPath(); c.moveTo(...T); c.quadraticCurveTo(mix(T[0], ex, .55), mix(T[1], ey, .55) + (G.state === 'fly' ? -1 : 1) * (1 - tight) * far * .3, ex, ey); c.stroke();
  const real = inch => inch * .0254 * px;
  if (fishAt) { // the leap, clipped at the waterline
    const f = G.on, len = Math.max(74, real(inches(f.id, f.w)) * 2.6), [fx, fy, u, wy] = fishAt; c.save(); c.beginPath(); c.rect(0, 0, IW, wy + 2); c.clip(); c.filter = `brightness(${(.86 * dim).toFixed(2)}) saturate(.9)`; const rot = mix(-1.15, 1, u) * (F.jd > 0 ? 1 : -1); drawFish(c, f.id, fx, fy, len, rot, F.jd > 0, R.t * 24, .8); c.restore(); c.filter = 'none';
  } else if (G.state === 'fight') { if (L.z < 1.2) { c.globalAlpha = (1.2 - L.z) * .4; c.fillStyle = '#141c18'; const len = real(inches(G.on.id, G.on.w)) * 1.8; c.beginPath(); c.ellipse(x, y + 3, len * .5, Math.max(1.5, len * .09), 0, 0, 7); c.fill(); c.globalAlpha = 1; } }
  else { const s = Math.max(13, real(4) * 3.4); if (G.state === 'fly') drawLure(c, LURES[G.lure].id, x, y, s, R.t * 9); else { const v = clamp(1 - L.z / 1.6); if (v > 0) { c.globalAlpha = v * (L.z > .1 ? .6 : 1) * mix(1, .7, R.night); drawLure(c, LURES[G.lure].id, x, y + L.z * 3 - (L.z < .05 ? 2 : 0), s, Math.sin(R.t * 20) * .12 * (L.tw > 0 || G.hold ? 1 : 0)); c.globalAlpha = 1; } c.strokeStyle = `rgba(255,232,200,${.4 * dim})`; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, 7, 1.8, 0, 0, 7); c.stroke(); } }
}

// ---------- rod, hands, camera ----------
const V = { bend: 0, ga: 0, len: 0 };
function pose(dt) {
  const q = R.pose, st = G.state; let ga = 0, bend = 0, len = 1, gx = 0, gy = 0, stiff = 90;
  if (st === 'charge') { ga = .08 + G.power * .18; len = 1.06; gx = 14 * G.power; bend = .06; }
  if (G.swing > 0) { G.swing += dt; const u = G.swing; if (u < .16) { ga = -.16; len = .8; bend = .55; stiff = 420; } else if (u < .55) { ga = -.1; len = .84; bend = -.12; stiff = 200; } else if (u > .9) G.swing = 0; }
  const L = G.L;
  if (L && st !== 'fly' && R.tip) {
    const [x] = toScreen(L.X, L.D), side = clamp((x - R.tip[0]) / 160, -1, 1), sg = side || 1; let load = st === 'fight' ? .12 + clamp(G.tension) * .95 : st === 'bite' ? .2 + .22 * Math.abs(Math.sin(R.t * 17)) : G.hold && G.held > .14 ? .1 + .025 * Math.sin(R.t * 24) : .03 + L.tw * .22;
    bend = sg * load * 1.25 * (.55 + .45 * Math.abs(side)); len = 1 - load * .22; ga = clamp((x - 830) / 5200, -.06, .1);
    if (st === 'fight') { ga += G.lean * .2 + .03; gx = G.lean * 26; gy = 10 + 12 * clamp(G.tension) + Math.sin(R.t * 19) * 2 * G.tension; stiff = 130; }
  }
  if (G.kick) { V.ga += G.kick * .9; V.bend += G.kick * 3; gy += 8; G.kick = 0; }
  gy += Math.abs(ga) * 300;
  const spring = (k, target, K, damp) => { V[k] += ((target - q[k]) * K - V[k] * damp) * dt; q[k] += V[k] * dt; };
  spring('bend', bend, stiff * 1.6, 9); spring('ga', ga, stiff, 15); spring('len', len, stiff, 17); q.gx += (gx - q.gx) * Math.min(1, dt * 8); q.gy += (gy - q.gy) * Math.min(1, dt * 8);
  const crank = (st === 'work' && G.hold && G.held > .14) || (st === 'fight' && G.hold && G.need <= 0); q.crankAmp += ((crank ? 1 : 0) - q.crankAmp) * Math.min(1, dt * 9);
  if (crank) { const o = q.crank; q.crank += dt * (st === 'fight' ? 13 - 6 * clamp(G.tension) : 14); if (Math.floor(o / 1.05) !== Math.floor(q.crank / 1.05)) S.blip(2300, .012, .035); }
  const sway = calm ? 0 : 1; R.bob = [sway * (Math.sin(R.t * .62) * .0022 + Math.sin(R.t * 1.07) * .0012), sway * (Math.sin(R.t * .85) * 2.6 + 1.5 * Math.sin(R.t * 1.4)) + (st === 'drive' ? Math.sin(R.t * 14) * 1.6 - 3 : 0)];
  const wide = R.cw / R.s, tight = wide < 1200, lx = L ? toScreen(L.X, L.D)[0] : st === 'charge' ? G.aim : 905, p = tight ? clamp(mix(905, lx, st === 'charge' || L ? .62 : 0), wide / 2, IW - wide / 2) : clamp(905, wide / 2, IW - wide / 2); R.pan += (p - R.pan) * Math.min(1, dt * 2.6);
}

// ---------- loop ----------
function step(dt) {
  R.t += dt; const st = G.state, live = !['menu', 'card', 'over'].includes(st); if (flash > 0) { flash -= dt; if (flash <= 0) say(G.state === 'idle' ? 'Point and hold to cast' : G.state === 'work' ? LURES[G.lure].tip : ''); }
  if (live) { G.time += dt; if (G.hold) G.held += dt; if (G.time >= DAY && !['fight', 'bite', 'drive'].includes(st)) return end(); swim(dt); }
  if (st === 'charge') { G.ct += dt; G.power = .5 - .5 * Math.cos(G.ct * 1.9); G.power = Math.max(G.power, (reach(0) - MIN) / (MAX - MIN)); }
  if (st === 'fly') { const L = G.L; L.t += dt; const u = clamp((L.t - .1) / L.dur); L.X = mix(HOME[0], L.X1, u); L.D = mix(5, L.D1, u); L.h = mix(3.2, 0, u) + Math.sin(u * Math.PI) * (1.4 + L.D1 * .09); if (u >= 1) { G.state = 'work'; L.z = 0; L.still = 0; G.held = 0; ring(L.X, L.D, 1.1); drops(L.X, L.D, 12, .8); S.splash(.45); say(LURES[G.lure].tip); } }
  if (G.state === 'work') work(dt); else if (G.state === 'bite') { if ((G.bt -= dt) <= 0) { G.on.rest = 6; G.on = null; G.state = 'work'; shout('Missed it. Keep fishing', 1.6); } else if (Math.random() < dt * 9) S.blip(80, .08, .35, 'sine', 45); } else if (G.state === 'fight') fight(dt);
  for (const r of R.ripples) r.age += dt; R.ripples = R.ripples.filter(r => r.age < 6); for (const b of bits) { b.t += dt; b.X += b.vx * dt; b.D += b.vd * dt; b.h += b.vh * dt; b.vh -= 9.8 * dt; } for (let i = bits.length; i--;) if (bits[i].h < 0) bits.splice(i, 1);
  const n = clamp(G.time / DAY); R.night = st === 'menu' ? 0 : .92 * n * n * (1.25 - .25 * n); R.drive += ((G.state === 'drive' ? 1 : 0) - R.drive) * Math.min(1, dt * 2);
}
let last = 0, frame = 0;
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; step(dt); pose(dt); const s = frame++ % 3 === 0 && G.state !== 'menu'; if (s) sonar(); R.draw(s ? $('sonar') : null); overlay(); if (G.state !== 'menu' && frame % 4 === 0) tick(); requestAnimationFrame(loop);
}

// ---------- input ----------
function press() {
  S.start(); if (G.state === 'card' || G.state === 'menu' || G.state === 'over') return; G.hold = true; G.held = 0;
  if (G.state === 'idle') { G.state = 'charge'; G.ct = 0; G.power = 0; flash = 0; say('Let go to cast'); } else if (G.state === 'bite') hook(); else if (G.state === 'work') { G.L.tw = Math.min(1, G.L.tw + .75); S.noise(700, .08, .1); if (G.L.z < .1) { ring(G.L.X, G.L.D, .6); drops(G.L.X, G.L.D, 3, .5); } }
}
function lift() { if (!G.hold) return; G.hold = false; if (G.state === 'charge') release(); }
const stage = $('stage'), inQuad = (p, a, b, x, y) => p[0] > a && p[0] < x && p[1] > b && p[1] < y; let start = 0;
const point = e => { const p = R.toPhoto(e.clientX, e.clientY); G.aim = clamp(p[0], 60, 1640); G.lean = G.state !== 'fight' ? 0 : e.pointerType === 'mouse' ? clamp((e.clientX / innerWidth - .5) * 3, -1, 1) : clamp((e.clientX - start) / 70, -1, 1); return p; };
stage.addEventListener('pointerdown', e => {
  if (e.button) return; try { stage.setPointerCapture(e.pointerId) } catch { } start = e.clientX; const p = point(e);
  if (G.state === 'idle') { if (inQuad(p, 340, 425, 555, 565)) { document.body.classList.toggle('inset'); return; } if (inQuad(p, 0, 245, 320, 540) && !(p[0] < 180 && p[1] < 390)) return move(); if (inQuad(p, 0, 570, 250, 941)) return choose((G.lure + 1) % 4); } press();
});
stage.addEventListener('pointermove', point); addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('blur', lift); addEventListener('contextmenu', e => e.preventDefault());
const keys = {}; addEventListener('keydown', e => {
  if (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return; if (e.key === ' ') { e.preventDefault(); if (!e.repeat) { if (G.state === 'card') next(); else if (!G.hold) press(); } }
  if (e.repeat) return; keys[e.key.toLowerCase()] = 1; if (e.key >= '1' && e.key <= '4') choose(+e.key - 1); if (e.key === 'm') $('mute').click(); if (e.key === 'f') $('finder').click();
});
addEventListener('keyup', e => { if (e.key === ' ') lift(); delete keys[e.key.toLowerCase()]; if (/^(arrow(left|right)|a|d)$/i.test(e.key)) G.lean = 0; });
setInterval(() => { const d = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0); if (d) { G.aim = clamp(G.aim + d * 9, 60, 1640); if (G.state === 'fight') G.lean = d; } }, 16);
for (const id of ['move', 'finder', 'mute']) $(id).addEventListener('click', e => e.currentTarget.blur());
$('start').onclick = () => { S.start(); begin(); }; $('again').onclick = () => begin(); $('next').onclick = next; $('move').onclick = move; $('finder').onclick = () => document.body.classList.toggle('inset');
$('mute').onclick = () => { S.on = !S.on; $('mute').textContent = S.on ? 'Sound on' : 'Sound off'; if (S.out) S.out.gain.value = S.on ? .8 : 0; };

// ---------- start ----------
const size = () => { R.resize([$('back'), $('mid'), $('front')]); if (R.cw < 900) document.body.classList.add('inset'); };
addEventListener('resize', size); const best = store.get(); if (best) $('best').textContent = 'Your record: ' + lbs(best);
R.init($('back'), $('front')).then(() => { size(); stock(); const hot = window.claude?.hot; hot?.snapshot?.(() => document.body.classList.contains('playing') ? { time: G.time, spot: G.spot, bag: G.bag, lure: G.lure } : {}); const go = d => { if (d && d.time) begin(d); }; hot?.ready ? hot.ready(go) : go(hot?.data); requestAnimationFrame(loop); }).catch(e => { console.error(e); $('err').style.display = 'grid'; });
