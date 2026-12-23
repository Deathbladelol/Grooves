// Rules, input, sound and the overlay layer (line, lure, splashes, jumping fish).
const $ = id => document.getElementById(id), rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const compact = matchMedia('(max-width:760px),(max-height:520px)');   // same test as the phone styles
const DAY = 480, MAX = 42, MIN = 8, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOOK = 1.9;                                // how far you can turn your head, radians
const bow = a => CX + a * FOC;                   // an angle off the bow -> photo x with your head straight
const touchy = matchMedia('(pointer:coarse)').matches, IDLE = 'Hold to cast. Swipe to look around.'.replace('Swipe', touchy ? 'Swipe' : 'Drag');
const store = { get: () => { try { return +localStorage.getItem('lastlight.best') || 0 } catch { return 0 } }, set: v => { try { localStorage.setItem('lastlight.best', v) } catch { } } };

const log = { all: {}, load() { try { this.all = JSON.parse(localStorage.getItem('lastlight.log')) || {} } catch { } }, add(id, w) { const e = this.all[id] || (this.all[id] = { n: 0, best: 0 }), first = !e.n; e.n++; const big = w > e.best; if (big) e.best = w; try { localStorage.setItem('lastlight.log', JSON.stringify(this.all)) } catch { } return first ? 'new' : big ? 'big' : ''; } };
log.load();
const boat = { x: SPOTS[0].x, y: SPOTS[0].y, h: 0, v: 0, turn: 0 };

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
function addFish(anywhere, only) {
  const m = only ? { [only]: 1 } : SPOTS[G.spot].mix, bag = Object.entries(m).flatMap(([k, n]) => Array(n).fill(k)), id = pick(bag), sp = SPECIES[id];
  const w = sp.lb[0] + (sp.lb[1] - sp.lb[0]) * Math.pow(Math.random(), 2.3), D = rand(10, 40), zmax = bottom(D) - .3; let a; do a = rand(-1.5, 2); while (a > -.9 && a < -.4);
  G.fish.push({ id, sp, w, D: D * Math.cos(a), X: D * Math.sin(a), z: clamp(rand(...sp.z), .3, zmax), a: rand(0, 6.28), want: 0, rest: anywhere ? 0 : 4, swirl: rand(1, 14) });
}
const RARE = ['', 'Rare', 'Legendary'];
const stock = () => { G.fish = []; G.at = [boat.x, boat.y]; const n = G.spot === OPEN ? 18 : 46; for (let i = 0; i < n; i++)addFish(1); rares(); };
// tonight's rares join once their hour comes
const watch = () => { const k = (G.rares || []).find(k => G.time / DAY >= SPECIES[k].from); G.birds = k ? SPECIES[k].at : -1; };   // birds only work over a rare that is biting now
function rares() { watch(); for (const k of G.rares || []) { const sp = SPECIES[k]; if (sp.at === G.spot && G.time / DAY >= sp.from && !G.fish.some(f => f.id === k)) addFish(1, k); } }
function swim(dt) {
  const L = G.state === 'work' ? G.L : null;
  for (const f of G.fish) {
    if (f === G.on) continue; f.rest -= dt; let near = 0;
    if (L && f.rest <= 0) {
      const d = Math.hypot(f.X - L.X, f.D - L.D), dz = Math.abs(f.z - L.z), r = 7.5; near = clamp(1 - d / r) * clamp(1.25 - dz / (f.sp.rare ? 6.5 : 4));
      if (near > 0) {
        const love = f.sp.like[LURES[G.lure].id] * L.act;
        f.want = clamp(f.want + dt * (near * love * .5 - .05), 0, 1.4);
        if (f.want > .22) { const v = (1 + f.want * 2.1) * dt, k = Math.max(d, .01); if (d > .35) { f.X += (L.X - f.X) / k * v; f.D += (L.D - f.D) / k * v; } f.z += clamp(L.z - f.z, -1, 1) * dt * 1.6; f.a = Math.atan2(L.D - f.D, L.X - f.X); }
        if (f.want > 1 && d < .9 && dz < 1.2) return bite(f);
      }
    }
    if (near <= 0 || f.want <= .22) { f.want = Math.max(0, f.want - dt * .12); f.a += rand(-1, 1) * dt * 1.5; f.X += Math.cos(f.a) * dt * .35; f.D += Math.sin(f.a) * dt * .35; const q = angle(f), rr = range(f); if (rr < 9 || rr > 41 || q < -1.6 || q > 2.1 || q > -.9 && q < -.4) { const t = q < -.65 ? clamp(q, -1.4, -1) : clamp(q, -.2, 1.8); f.a = Math.atan2(24 * Math.cos(t) - f.D, 24 * Math.sin(t) - f.X); } f.z = clamp(f.z, .3, bottom(rr) - .25); }
    if ((f.swirl -= dt) < 0) { f.swirl = rand(9, 26); if (f.sp.rare && f.z < 2.6) { ring(f.X, f.D, 1.3); drops(f.X, f.D, 12, .8); S.splash(.25); } if (f.z < 2.2) { ring(f.X, f.D, .55); if (Math.random() < .4) drops(f.X, f.D, 5, .5); } }
  }
}

// ---------- small effects ----------
const bits = [];
const ring = (X, D, amp = 1) => water.hit(X, D, amp);
function drops(X, D, n, pow) { for (let i = 0; i < n; i++)bits.push({ X, D, h: 0, vx: rand(-1, 1) * pow, vd: rand(-.6, .6) * pow, vh: rand(1, 4) * pow, r: rand(.012, .04), t: 0 }); }

// ---------- one cast ----------
function release() {
  const r = reach(G.power), a = aimed(), X = r * Math.sin(a), D = r * Math.cos(a), h = homeOf(a); G.home = h; G.state = 'fly'; G.L = { X: h[0], D: h[1], X0: h[0] * .5, D0: h[1] * .5, X1: X, D1: D, z: 0, t: 0, dur: .75 + r / 45, h: 1.8, act: 0, tw: 0, trail: [] }; G.swing = .001;
  S.noise(900, .35, .3, 2600); S.noise(3200, .5 + r / 50, .05, 5200, 3);
}
// where you are pointing, as an angle off the bow. The trolling motor is in the way, so it slides to one side.
const aimed = () => { let a = clamp((G.aim - CX) / FOC + R.look, -2.3, 2.6); return a > -.9 && a < -.43 ? (a < -.66 ? -.9 : -.43) : a; };
// top edge of the hull (photo y) at a photo x, port side mirrored
const edgeY = x => x < 0 ? edgeY(600 - x) : x < 335 ? 236 : x < 565 ? 418 : x < 1000 ? 480 + (x - 560) * .345 - 14 : 626 + (x - 1000) * .49;
// where the lure comes back to: straight in, but outside the hull
const homeOf = a => { const h = a < -.66 ? Math.min(a, -1.08) : Math.max(a, .113), r = clamp(CAM / (Math.min(edgeY(bow(h)), 760) - YH - 44), 4.2, 7); return [r * Math.sin(h), r * Math.cos(h)]; };
function reach(p) { // where the current power lands, kept clear of the hull
  const e = edgeY(bow(aimed())); let D = mix(MIN, MAX, p); while (D < MAX && YH + CAM / D > e) D += .25; return D;
}
function work(dt) {
  const L = G.L, id = LURES[G.lure].id, reel = G.hold && G.held > .14, HOME = G.home, bot = bottom(range(L)) - .08, moving = reel || L.tw > 0;
  L.tw = Math.max(0, L.tw - dt * 1.7); L.still = moving ? 0 : (L.still || 0) + dt;
  const v = reel ? { frog: 1.7, crank: 2.5, worm: 1.6, jig: 1.7 }[id] : L.tw * 1.1; const dx = HOME[0] - L.X, dd = HOME[1] - L.D, d = Math.hypot(dx, dd);
  L.X += dx / d * v * dt; L.D += dd / d * v * dt;
  if (id === 'frog') { L.z = 0; L.act = L.tw > 0 ? 1.25 : L.still < 2.4 ? 1 : reel ? .55 : .25; }
  if (id === 'crank') { L.z += ((reel ? Math.min(3, bot) : 0) - L.z) * dt * (reel ? .55 : .5); L.act = reel ? 1.1 : L.still < 1.2 ? .8 : .2; }
  if (id === 'worm') { L.z = clamp(L.z + dt * (reel ? -.35 : .6), .1, bot); L.act = reel ? .85 : L.still < 4 ? 1.15 : .35; }
  if (id === 'jig') { const lift = L.tw > 0 ? -1.3 : reel ? -.35 : 2.4; L.z = clamp(L.z + dt * lift, .1, bot); L.act = L.tw > 0 ? 1.35 : bot - L.z < 1.2 && L.still < 3 ? 1.1 : .4; }
  if ((L.wake = (L.wake || 0) - dt) < 0 && L.z < .15 && moving) { L.wake = .38; ring(L.X, L.D, .3); }
  L.trail.push([range(L), L.z]); if (L.trail.length > 160) L.trail.shift();
  if (d < .5) { G.state = 'idle'; G.L = null; say(IDLE); }
}
function bite(f) { G.on = f; G.state = 'bite'; G.bt = 1.5; f.want = 0; G.L.X = f.X; G.L.D = f.D; shout('Fish on! Tap to set the hook', 9); ring(f.X, f.D, f.z < 1 ? 1.4 : .5); if (f.z < .8) { S.splash(.8); drops(f.X, f.D, 14, .8); } S.blip(90, .12, .5, 'sine', 50); G.kick = 1; navigator.vibrate?.([40, 50, 40]); }
function hook() {
  const f = G.on; G.state = 'fight'; G.F = { st: 1, mode: 'run', mt: rand(1.2, 2.2), dir: Math.random() < .5 ? -1 : 1, snap: 0, slack: 0, air: 0, jumps: 0, str: clamp((.4 + .175 * Math.sqrt(f.w)) * f.sp.pull, .38, 1.04) };
  G.tension = .45; G.L.z = f.z; G.kick = 1.6; G.need = .45; document.body.classList.add('fighting'); shout('Hooked up!', 1.1); S.noise(500, .2, .4, 1500);
}
function lose(why) { const f = G.on; if (f) { f.rest = 14; f.want = 0; f.z = 2; } G.on = null; G.state = 'idle'; G.L = null; document.body.classList.remove('fighting'); shout(why, 2.4); G.tension = 0; }
function fight(dt) {
  const f = G.on, F = G.F, L = G.L, HOME = G.home, reel = G.hold && G.need <= 0; G.need -= dt; F.mt -= dt;
  if (F.air > 0) {
    F.air -= dt; if (F.air <= 0) { S.splash(1); drops(L.X, L.D, 34, 1.3); ring(L.X, L.D, 1.8); F.mode = 'run'; F.mt = .8; }
  } else if (F.mt <= 0) {
    if (F.mode === 'run') { F.mode = 'rest'; F.mt = rand(1.5, 2.8) + (1 - F.st) * 1.6; }
    else if (f.sp.jump && F.st > .22 && F.jumps < 3 && range(L) < 30 && Math.random() < .5) { F.air = F.airT = 1.05; F.jumps++; F.mode = 'jump'; F.jd = F.dir; S.splash(.9); drops(L.X, L.D, 26, 1.2); ring(L.X, L.D, 1.4); shout('Jumping! Stop reeling', 1.1); }
    else { F.mode = 'run'; F.mt = rand(.8, 1.9) * (.45 + F.st * .6); if (Math.random() < .6) F.dir *= -1; }
  }
  const run = F.mode === 'run' && F.air <= 0, pull = F.str * (.4 + .6 * F.st) * (run ? 1.15 : F.air > 0 ? .55 : .5), against = -G.lean * F.dir;
  let want = reel ? pull + .3 + (F.air > 0 ? .5 : 0) : pull * (run ? .72 : .22); want -= against * (run ? .13 : .04) * (against > 0 ? 1 : 1.5);
  G.tension += (Math.max(0, want) - G.tension) * Math.min(1, dt * 4.5);
  F.st = clamp(F.st - dt * (.022 + .085 * clamp(G.tension) * (1 + Math.max(0, against) * .8)) / Math.min(2.7, .6 + f.w * .11));
  const dx = HOME[0] - L.X, dd = HOME[1] - L.D, d = Math.hypot(dx, dd);
  let v = reel ? (run ? .7 : 2.6) * (1.25 - pull) : 0; if (run) v -= (reel ? .8 : 2.6) * pull * (.3 + F.st);
  if (F.air <= 0 || !reel) { L.X += dx / d * v * dt; L.D += dd / d * v * dt; }
  { // sideways runs swing around the boat, and stay on the side you hooked it
    let q = angle(L) + F.dir * (run ? 1.7 : .35) * pull * dt * 1.6 / Math.max(5, range(L)); const c = angle({ X: HOME[0], D: HOME[1] }), port = c < -.66, lo = port ? c - .5 : Math.max(-.42, c - .55), hi = port ? Math.min(-.9, c + .5) : c + .6; if (q < lo) F.dir = 1; if (q > hi) F.dir = -1; const rr = clamp(range(L), 3.8, 46); if (YH + CAM / rr > edgeY(bow(q)) + 6) q += (port ? -1 : 1) * dt * .5; L.X = rr * Math.sin(q); L.D = rr * Math.cos(q); }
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
  G.fish.splice(G.fish.indexOf(f), 1); if (sp.rare) G.rares = G.rares.filter(k => k !== f.id); else addFish(); const was = log.add(f.id, w); S.splash(.8); [523, 659, 784].forEach((q, i) => setTimeout(() => S.blip(q, .3, .13, 'triangle'), i * 110));
  $('cname').textContent = sp.name; $('tier').textContent = [sp.rare ? RARE[sp.rare] + ' fish' : '', was === 'new' ? 'New in your log' : was === 'big' ? 'Your biggest yet' : ''].filter(Boolean).join('. '); $('card').classList.toggle('rare', !!sp.rare); if (sp.rare) [784, 988, 1175, 1568].forEach((q, i) => setTimeout(() => S.blip(q, .5, .1, 'triangle'), 380 + i * 130)); $('cw').textContent = lbs(w); $('cl').textContent = inches(f.id, w).toFixed(1) + ' in';
  $('cnote').textContent = cull && cull.w === w ? 'Too small to help. Released.' : cull ? `Into the livewell. The ${lbs(cull.w)} fish goes back.` : `Fish ${G.bag.length} of 5 in the livewell.`;
  const c = $('pic').getContext('2d'); c.clearRect(0, 0, 1000, 440); c.drawImage(portrait(f.id), 0, 0);
  G.on = null; G.L = null; G.tension = 0; G.state = 'card'; G.cardAt = performance.now(); G.hold = false; document.body.classList.remove('fighting'); $('card').classList.add('on'); say(''); hud();
}
function next() { if (G.state !== 'card' || performance.now() - G.cardAt < 500) return; $('card').classList.remove('on'); G.state = 'idle'; say(IDLE); $('next').blur(); if (G.time >= DAY) end(); }
const total = () => G.bag.reduce((a, b) => a + b.w, 0);
function end() {
  G.state = 'over'; G.L = null; document.body.classList.remove('playing', 'fighting'); const t = total(), b = Math.max(store.get(), t); store.set(b); $('ot').textContent = lbs(t); $('ob').textContent = lbs(b);
  $('list').replaceChildren(...(G.bag.length ? G.bag : [null]).map(f => { const li = document.createElement('li'), a = document.createElement('span'), w = document.createElement('b'); a.textContent = f ? SPECIES[f.id].name : 'Nothing in the livewell tonight'; w.textContent = f ? lbs(f.w) : ''; li.append(a, w); return li; })); $('over').classList.add('on');
}
function begin(d = {}) {
  Object.assign(G, { state: 'idle', time: d.time || 0, spot: d.spot || 0, bag: d.bag || [], rares: d.rares || rollRares(), lure: d.lure ?? 1, L: null, on: null, tension: 0, hold: false, power: 0, seenRare: 0 }); const b0 = d.boat || SPOTS[G.spot].x && SPOTS[G.spot] || SPOTS[0]; head.to = R.look = 0; Object.assign(boat, { x: b0.x, y: b0.y, h: b0.h || 0, v: 0, turn: 0 }); document.body.classList.remove('driving'); stock(); for (const e of document.querySelectorAll('.sheet')) e.classList.remove('on'); document.body.classList.add('playing'); say(IDLE); hud();
}
function move() { // take the wheel
  if (G.state !== 'idle') return; G.state = 'drive'; G.near = -1; G.lean = 0; head.idle = 2; G.hold = false; boat.v = 0; document.body.classList.add('driving'); flash = 0; if (S.motor) { S.motor.g.gain.setTargetAtTime(.35, S.a.currentTime, .3); } say(touchy ? 'Hold the boat to go, slide to steer. Swipe the sky to look.' : 'Hold to go and steer. Drag the sky to look.'); flash = 5;
}
function stop() {
  if (G.state !== 'drive') return; const n = spotAt(boat.x, boat.y), moved = Math.hypot(boat.x - G.at[0], boat.y - G.at[1]) > 45; G.state = 'idle'; G.hold = false; G.lean = 0; boat.v = 0; document.body.classList.remove('driving'); if (n !== G.spot || moved) { G.spot = n; G.seenRare = 0; stock(); } if (S.motor) S.motor.g.gain.setTargetAtTime(0, S.a.currentTime, .4); say(n === G.birds && G.rares.some(k => SPECIES[k].at === n) ? 'Birds are working here. Something is up.' : SPOTS[n].name); flash = 2.8; hud();
}
function steer(dt) {
  const b = boat, go = G.hold || keys.w || keys.arrowup, l = Math.abs(G.lean) < .12 ? 0 : G.lean; b.v += ((go ? 1 : 0) - b.v) * dt * (go ? .85 : 1.1); if (b.v < .01) b.v = 0;
  b.turn += (l * (.25 + b.v * .6) - b.turn) * Math.min(1, dt * 3.5); b.h += b.turn * dt; const [dx, dy] = dirOf(b.h), d = b.v * 46 * dt;
  if (wet(b.x + dx * (d + 16), b.y + dy * (d + 16))) { b.x += dx * d; b.y += dy * d; } else { if (b.v > .25) { S.noise(200, .3, .35); shout('Shallow! Turn around', 1.4); } b.v = Math.min(b.v, .02); }
  if (b.v > .3 && !calm) for (let i = 0; i < 9; i++)if (Math.random() < b.v * .8) { const D = rand(4.6, 7.5), X = (980 + (YH + CAM / D - 600) * 2 + rand(20, 120) - CX) * D / FOC; bits.push({ X, D, h: .05, vx: rand(.6, 2.6) * b.v, vd: -1.5 * b.v, vh: rand(1, 2.8) * b.v, r: rand(.004, .013), t: .15, mist: 1 }); }
  if (S.motor) { S.motor.b.frequency.setTargetAtTime(85 + b.v * 190, S.a.currentTime, .08); S.motor.g.gain.setTargetAtTime(.3 + b.v * .5, S.a.currentTime, .1); }
  const n = spotAt(b.x, b.y); if (n !== G.near) { G.near = n; $('spot').textContent = SPOTS[n].name; $('anchor').textContent = n === OPEN ? 'Stop and fish here' : 'Fish ' + SPOTS[n].name; } if (flash <= 0) say(n === OPEN ? '' : 'You’re at ' + SPOTS[n].name);
}
function openLog() {
  if (!['idle', 'menu'].includes(G.state)) return; G.back = G.state; G.state = 'log'; G.hold = false; const ids = Object.keys(SPECIES).sort((a, b) => (SPECIES[a].rare || 0) - (SPECIES[b].rare || 0)); $('count').textContent = `${ids.filter(k => log.all[k]).length} of ${ids.length} species caught`;
  $('grid').replaceChildren(...ids.map(k => { const sp = SPECIES[k], e = log.all[k], li = document.createElement('li'), cv = document.createElement('canvas'), h = document.createElement('b'), p = document.createElement('span'); cv.width = 400; cv.height = 176; const c = cv.getContext('2d'); c.drawImage(portrait(k), 0, 0, 400, 176); if (!e) { c.globalCompositeOperation = 'source-in'; c.fillStyle = '#3b474b'; c.fillRect(0, 0, 400, 176); } h.textContent = e || !sp.rare ? sp.name : RARE[sp.rare]; const where = SPOTS.filter((s, i) => s.mix[k] && i !== OPEN).map(s => s.name).join(', '); p.textContent = e ? `${e.n} caught, best ${lbs(e.best)}` : sp.hint || 'Try ' + where; if (sp.rare) li.className = 'r'; li.append(cv, h, p); return li; })); $('logs').classList.add('on'); $('logs').scrollTop = 0;
}
function closeLog() { $('logs').classList.remove('on'); G.state = G.back; $('shut').blur(); }
function choose(i) { if (G.state !== 'idle') return; G.lure = i; hud(); say(LURES[i].tip); flash = 2.6; S.blip(1200, .04, .08); }

// ---------- HUD ----------
$('lures').append(...LURES.map((l, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = 168; c.height = 84; drawLure(c.getContext('2d'), l.id, 84, 40, 135); b.append(c, l.name); b.onclick = () => { const l = $('lures'); if (compact.matches && !l.classList.contains('open')) return G.state === 'idle' && l.classList.add('open'); l.classList.remove('open'); choose(i); }; return b; }));
$('slots').append(...Array.from({ length: 5 }, () => document.createElement('i')));
function hud() {
  [...$('lures').children].forEach((b, i) => b.setAttribute('aria-pressed', i === G.lure)); [...$('slots').children].forEach((e, i) => { const f = G.bag[i]; e.textContent = f ? f.w.toFixed(1) : ''; e.className = f ? 'on' : ''; });
  $('total').textContent = lbs(total()); $('spot').textContent = SPOTS[G.spot].name;
}
function tick() {
  $('time').textContent = clockOf(G.time / DAY) + ' pm'; $('day').firstChild.style.width = (1 - G.time / DAY) * 100 + '%'; document.body.classList.toggle('locked', G.state !== 'idle');
  if (G.state === 'fight') { $('ten').firstChild.style.left = clamp(G.tension) * 100 + '%'; $('stam').firstChild.style.width = G.F.st * 100 + '%'; $('dist').textContent = Math.max(0, Math.round((range(G.L) - 5) * 3.28)) + ' ft out'; }
}

// ---------- fish finder: looks out along the cast ----------
const sc = $('sonar').getContext('2d');
function sonar() {
  const c = sc, W = 300, H = 150; c.setTransform(2, 0, 0, 2, 0, 0); if (G.state === 'drive') return drawChart(c, W, H, boat, G.birds, Math.round(boat.v * 52), spotAt(boat.x, boat.y));
  const px = D => 8 + (D - 5) / 40 * (W - 16), maxz = Math.max(8.5, SPOTS[G.spot].base + 3.4), py = z => 12 + z / maxz * (H - 12), t = R.t; let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5f7fe0'); g.addColorStop(1, '#3a3ec2'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createLinearGradient(0, 8, 0, 34); g.addColorStop(0, '#b09a2c'); g.addColorStop(.55, '#8a4d18cc'); g.addColorStop(1, '#8a4d1800'); c.fillStyle = g; c.fillRect(0, 8, W, 26);
  for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? '#d3bf4c66' : '#5b2a1066'; c.fillRect((i * 53 + t * 9) % W, 10 + (i * 29) % 16, 5, 1.5); }
  c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 4)c.lineTo(x, py(bottom(5 + (x - 8) / (W - 16) * 40))); c.lineTo(W, H); g = c.createLinearGradient(0, H * .5, 0, H); g.addColorStop(0, '#f1dc6a'); g.addColorStop(.35, '#c47a26'); g.addColorStop(1, '#5e2a12'); c.fillStyle = g; c.fill(); c.strokeStyle = '#fff3a0'; c.lineWidth = 2; c.stroke();
  const lane = G.L ? angle(G.L) : aimed();
  for (const f of G.fish) { const rr = range(f), off = Math.abs(angle(f) - lane) * rr; if (off > 6 && f !== G.on) continue; const x = px(rr), y = py(f.z), r = 5 + Math.cbrt(f.w) * 3.4; c.globalAlpha = f === G.on ? 1 : clamp(1.25 - off / 6, .25, 1); if (f.sp.rare && !G.seenRare && G.state === 'idle' && flash <= 0) { G.seenRare = 1; shout('Big mark on the finder', 2.2); } c.lineCap = 'round'; for (const [col, w] of f.sp.rare ? [['#3a0a4a', 7], ['#e23fae', 5], ['#fff', 2.4]] : [['#7a2410', 6], ['#f08a24', 4], ['#ffe873', 1.8]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(x, y + r * .4, r, r * .55, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); } }
  c.globalAlpha = 1; const L = G.L; if (L && G.state !== 'fly') { c.strokeStyle = '#ffffff99'; c.lineWidth = 1.5; c.beginPath(); L.trail.forEach(([D, z], i) => c[i ? 'lineTo' : 'moveTo'](px(D), py(z))); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(px(range(L)), py(L.z), 3.6, 0, 7); c.fill(); }
  c.font = '700 15px "Saira Semi Condensed",Arial'; c.textBaseline = 'alphabetic'; const lab = (s, x, y, al) => { c.textAlign = al; const w = c.measureText(s).width; c.fillStyle = '#0b1030b0'; c.fillRect(al === 'left' ? x - 3 : x - w - 3, y - 13, w + 6, 17); c.fillStyle = '#fff'; c.fillText(s, x, y); };
  lab((bottom(L ? range(L) : 8) * 3.28).toFixed(1) + ' ft', 7, H - 7, 'left'); lab(L && G.state !== 'fly' ? 'lure ' + (L.z * 3.28).toFixed(0) + ' ft down' : '71°F', W - 7, H - 7, 'right');
}

// ---------- overlay ----------
function bird(c, x, y, s, f) { c.beginPath(); c.moveTo(x - s, y - f * s * .55); c.quadraticCurveTo(x - s * .4, y - f * s * .5 - s * .12, x, y); c.quadraticCurveTo(x + s * .4, y - f * s * .5 - s * .12, x + s, y - f * s * .55); c.stroke(); }
function signs(c) { // spot names on the horizon while driving, and the birds
  const at = s => { const dx = s.x - boat.x, dy = s.y - boat.y; return [CX + bearing(dx, dy, boat.h + R.look) * FOC * R.zoom, Math.hypot(dx, dy)]; };
  const b = SPOTS[G.birds]; if (b && G.rares.some(k => SPECIES[k].at === G.birds)) { let [x, d] = at(b); if (d < REACH) x = 1130 - R.look * FOC; const z = clamp(150 / Math.max(60, d), .35, 1.3); if (x > -200 && x < 1900) { c.strokeStyle = 'rgba(24,20,22,.85)'; c.lineWidth = 2.2 * z; for (let i = 0; i < 9; i++) { const a = R.t * (.5 + i % 3 * .12) + i * 2.1; bird(c, x + Math.cos(a) * (40 + i * 9) * z, 172 - (34 + i % 4 * 16) * z + Math.sin(a * 1.7) * 12 * z, (9 + i % 3 * 2) * z, Math.sin(R.t * (6 + i % 3) + i)); } } }
  if (G.state !== 'drive') return; const f = 1 / R.s, used = []; c.font = `600 ${15 * f}px "Saira Semi Condensed",Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let [x, d, s] of SPOTS.filter(s => s.x).map(s => [...at(s), s]).sort((a, b) => a[1] - b[1])) { if (d < REACH) continue; const t = `${s.name}  ${Math.round(d)} yd`, w = c.measureText(t).width + 18 * f; const l = R.toPhoto(0, 0)[0], e = R.toPhoto(R.cw, 0)[0]; if (x < l || x > e) continue; const px = x; x = clamp(x, l + w / 2 + 6 * f, e - w / 2 - 6 * f); let y = 178; while (used.some(u => Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < 28 * f)) y -= 30 * f; if (y < R.toPhoto(0, 0)[1] + 16 * f) continue; used.push([x, y, w]); c.strokeStyle = 'rgba(255,240,215,.6)'; c.lineWidth = 1.5 * f; c.beginPath(); c.moveTo(px, y + 12 * f); c.lineTo(px, 228); c.stroke(); c.fillStyle = 'rgba(15,20,22,.8)'; c.beginPath(); c.roundRect(x - w / 2, y - 13 * f, w, 26 * f, 5 * f); c.fill(); c.fillStyle = '#f6efe2'; c.fillText(t, x, y + f); }
}
const mc = $('mid').getContext('2d');
function overlay() {
  const c = mc, k = R.s * R.dpr; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(k, 0, 0, k, R.ox * R.dpr, R.oy * R.dpr); const dim = 1 - R.night * .55, L = G.L; if (G.state !== 'menu') signs(c);
  if (G.state === 'idle' || G.state === 'charge') {
    const A = aimed(), at = r => toScreen(r * Math.sin(A), r * Math.cos(A)), D = reach(G.state === 'charge' ? G.power : .5), [x, y] = at(D), r = 1.5 * FOC / D; const pulse = G.state === 'charge' ? 1 : .55;
    if (G.state === 'charge') { c.strokeStyle = 'rgba(255,240,215,.35)'; c.lineWidth = 2; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(...at(reach(0))); c.lineTo(...at(MAX)); c.stroke(); c.setLineDash([]); }
    c.strokeStyle = `rgba(255,196,110,${pulse})`; c.lineWidth = 2.6; c.beginPath(); c.ellipse(x, y, r, Math.max(3, r * .2), 0, 0, 7); c.stroke(); c.fillStyle = `rgba(255,220,160,${pulse * .3})`; c.fill();
  }
  for (const b of bits) { const [x, y] = toScreen(b.X, b.D), q = FOC / range(b); if (b.mist) { c.strokeStyle = `rgba(${236 * dim | 0},${216 * dim | 0},${190 * dim | 0},${clamp(.6 - b.t * .7)})`; c.lineWidth = b.r * q; c.beginPath(); c.moveTo(x, y - b.h * q); c.lineTo(x - b.vx * q * .035, y - (b.h - b.vh * .035) * q - 3); c.stroke(); continue; } c.fillStyle = `rgba(${240 * dim | 0},${222 * dim | 0},${196 * dim | 0},${clamp(.85 - b.t * .7)})`; c.beginPath(); c.ellipse(x, y - b.h * q, Math.max(.8, b.r * q), Math.max(.9, b.r * q * 1.25), 0, 0, 7); c.fill(); }
  const z = R.sf / R.s; if (!L) { const T = R.tip; if (T && R.stow < .02) { c.strokeStyle = 'rgba(214,226,170,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(...T); c.lineTo(T[0] + Math.sin(R.t * 1.3) * 3, T[1] + 46 * z); c.stroke(); drawLure(c, LURES[G.lure].id, T[0] + Math.sin(R.t * 1.3) * 3, T[1] + 54 * z, 26 * z, 1.4); } return; }
  const px = FOC / range(L); let [x, y] = toScreen(L.X, L.D); if (G.state !== 'fly') y -= water.height(L.X, L.D) * px; const F = G.F; let fishAt = null;
  if (G.state === 'fly') y -= L.h * px; else if (G.state === 'fight' && F.air > 0) { const u = 1 - F.air / F.airT, h = Math.sin(u * Math.PI) * 1.15; fishAt = [x + F.jd * (u - .5) * px * 1.2, y - h * px - 2, u, y]; }
  // line
  const T = R.tip, tight = G.state === 'fight' ? clamp(G.tension * 2) : G.state === 'work' ? (G.hold ? .8 : .35) : .2, ex = fishAt ? fishAt[0] - F.jd * -8 : x, ey = fishAt ? fishAt[1] : y, far = Math.hypot(ex - T[0], ey - T[1]);
  c.strokeStyle = G.state === 'fight' && G.tension > .9 ? '#ffb08a' : `rgba(${222 * dim | 0},${232 * dim | 0},${182 * dim | 0},.8)`; c.lineWidth = 1.15; c.beginPath(); c.moveTo(...T); c.quadraticCurveTo(mix(T[0], ex, .55), mix(T[1], ey, .55) + (G.state === 'fly' ? -1 : 1) * (1 - tight) * far * .3, ex, ey); c.stroke();
  const real = inch => inch * .0254 * px;
  if (fishAt) { // the leap, clipped at the waterline
    const f = G.on, len = Math.max(74 * z, real(inches(f.id, f.w)) * 2.6), [fx, fy, u, wy] = fishAt; c.save(); c.beginPath(); c.rect(-1e4, -1e4, 2e4, 1e4 + wy + 2); c.clip(); c.filter = `brightness(${(.86 * dim).toFixed(2)}) saturate(.9)`; const rot = mix(-1.15, 1, u) * (F.jd > 0 ? 1 : -1); drawFish(c, f.id, fx, fy, len, rot, F.jd > 0, R.t * 24, .8); c.restore(); c.filter = 'none';
  } else if (G.state === 'fight') { if (L.z < 1.2) { c.globalAlpha = (1.2 - L.z) * .4; c.fillStyle = '#141c18'; const len = real(inches(G.on.id, G.on.w)) * 1.8; c.beginPath(); c.ellipse(x, y + 3, len * .5, Math.max(1.5, len * .09), 0, 0, 7); c.fill(); c.globalAlpha = 1; } }
  else { const s = Math.max(13 * z, real(4) * 3.4); if (G.state === 'fly') drawLure(c, LURES[G.lure].id, x, y, s, R.t * 9); else { const v = clamp(1 - L.z / 1.6); if (v > 0) { c.globalAlpha = v * (L.z > .1 ? .6 : 1) * mix(1, .7, R.night); drawLure(c, LURES[G.lure].id, x, y + L.z * 3 - (L.z < .05 ? 2 : 0), s, Math.sin(R.t * 20) * .12 * (L.tw > 0 || G.hold ? 1 : 0)); c.globalAlpha = 1; } c.strokeStyle = `rgba(255,232,200,${.4 * dim})`; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, 7, 1.8, 0, 0, 7); c.stroke(); } }
}

// ---------- rod, hands, camera ----------
let last = 0, frame = 0;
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
  const B = water.body, sway = calm ? 0 : 1; R.bob = [sway * clamp(-B.roll * .55, -.05, .05), sway * clamp(-B.z * 150 - B.pitch * 330 + (st === 'drive' ? Math.sin(R.t * 13) * 1.2 * boat.v : 0), -34, 34)];
  R.stow += ((st === 'drive' ? 1 : 0) - R.stow) * Math.min(1, dt * 4.5); if (st !== 'drive' && R.stow < .004) R.stow = 0;
}

// ---------- looking around ----------
const head = { to: 0, idle: 9 };
function lookBy(px) { head.to = clamp(head.to - px / R.sf / FOC * (touchy ? 2.2 : 1.2), -LOOK, LOOK); head.idle = 0; }
function turnHead(dt) {
  const k = (keys.q ? -1 : 0) + (keys.e ? 1 : 0); if (k) { head.to = clamp(head.to + k * dt * 1.5, -LOOK, LOOK); head.idle = 0; } else if (!head.held) head.idle += dt;
  if (G.state === 'drive' && head.idle > .9) head.to *= Math.exp(-dt * 2.4);                 // eyes back on the water ahead
  if (G.L && G.state !== 'fly' && head.idle > .7) { const off = angle(G.L) - head.to, m = .3; if (Math.abs(off) > m) head.to = clamp(head.to + (off - Math.sign(off) * m) * dt * 1.6, -LOOK, LOOK); }
  R.look += (head.to - R.look) * Math.min(1, dt * 13);
}

// ---------- water ----------
let lastV = 0, lastL = null;
function waves(dt) {
  const L = G.state !== 'fly' ? G.L : null, v = G.state === 'drive' ? boat.v * 23 : 0, accel = clamp((v - lastV) / Math.max(dt, .004), -9, 9) * .1; lastV = v;
  if (L && lastL && lastL.L === L && dt > 0) { // whatever is on the line shoulders water aside as it moves, less the deeper it is
    const sp = Math.min(4, Math.hypot(L.X - lastL.X, L.D - lastL.D) / dt), near = clamp(1 - L.z / .9), w = G.state === 'fight' ? Math.min(3, .8 + G.on.w * .12) : LURES[G.lure].id === 'frog' ? 1 : .6;
    if (near && sp > .2) water.push(L.X, L.D, sp * w * near * 1.5, dt, G.state === 'fight' ? .5 : .34);
  }
  lastL = L && { L, X: L.X, D: L.D };
  const pull = G.state === 'fight' && L ? Math.sin(angle(L) + .487) * clamp(G.tension) * .02 : 0;
  water.step(dt, { h: boat.h, speed: v, accel, turn: G.state === 'drive' ? boat.turn : 0, lean: -pull, follow: L });
}

// ---------- loop ----------
function step(dt) {
  R.t += dt; const st = G.state, live = !['menu', 'card', 'over', 'log'].includes(st); if (flash > 0) { flash -= dt; if (flash <= 0) say(G.state === 'idle' ? IDLE : G.state === 'work' ? LURES[G.lure].tip : ''); }
  if (live) { G.time += dt; if (G.hold) G.held += dt; if (G.time >= DAY && !['fight', 'bite'].includes(st)) return end(); if (st === 'drive') { steer(dt); if (frame % 60 === 0) watch(); } else { swim(dt); if ((G.look = (G.look || 0) - dt) < 0) { G.look = 5; rares(); } } }
  if (st === 'charge') { G.ct += dt; G.power = .5 - .5 * Math.cos(G.ct * 1.9); G.power = Math.max(G.power, (reach(0) - MIN) / (MAX - MIN)); }
  if (st === 'fly') { const L = G.L; L.t += dt; const u = clamp((L.t - .1) / L.dur); L.X = mix(L.X0, L.X1, u); L.D = mix(L.D0, L.D1, u); L.h = mix(3.2, 0, u) + Math.sin(u * Math.PI) * (1.4 + range({ X: L.X1, D: L.D1 }) * .09); if (u >= 1) { G.state = 'work'; L.z = 0; L.still = 0; G.held = 0; ring(L.X, L.D, 1.1); drops(L.X, L.D, 12, .8); S.splash(.45); say(LURES[G.lure].tip); } }
  if (G.state === 'work') work(dt); else if (G.state === 'bite') { if ((G.bt -= dt) <= 0) { G.on.rest = 6; G.on = null; G.state = 'work'; shout('Missed it. Keep fishing', 1.6); } else if (Math.random() < dt * 9) S.blip(80, .08, .35, 'sine', 45); } else if (G.state === 'fight') fight(dt);
  waves(dt); for (const b of bits) { b.t += dt; b.X += b.vx * dt; b.D += b.vd * dt; b.h += b.vh * dt; b.vh -= 9.81 * dt; const k = 1 - Math.min(.5, dt * (b.mist ? 1.6 : .25)); b.vx *= k; b.vd *= k; } for (let i = bits.length; i--;) if (bits[i].h < 0) { const b = bits[i]; if (!b.mist && b.r > .022) ring(b.X, b.D, b.r * 4); bits.splice(i, 1); }
  const n = clamp(G.time / DAY); R.night = st === 'menu' || st === 'log' && G.back === 'menu' ? 0 : .92 * n * n * (1.25 - .25 * n); R.drive += ((G.state === 'drive' ? boat.v : 0) - R.drive) * Math.min(1, dt * 3); R.flow += dt * (.16 + R.drive * 1.5); R.yaw = (boat.h + R.look) * FOC; turnHead(dt);
  if (G.state === 'drive') { if (frame % 6 === 0) G.shore = shoreAhead(boat.x, boat.y, boat.h); R.zoom += (1 + .75 * Math.exp(-(G.shore ?? 300) / 110) - R.zoom) * Math.min(1, dt * .8); }
}
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; step(dt); pose(dt); const s = frame++ % 3 === 0 && !['menu', 'log'].includes(G.state); if (s) sonar(); R.draw(s ? $('sonar') : null); overlay(); if (G.state !== 'menu' && frame % 4 === 0) tick(); requestAnimationFrame(loop);
}

// ---------- input ----------
function press() {
  S.start(); if (G.state === 'card' || G.state === 'menu' || G.state === 'over' || G.state === 'log') return; G.hold = true; G.held = 0;
  if (G.state === 'idle') { G.state = 'charge'; G.ct = 0; G.power = 0; flash = 0; say('Let go to cast'); } else if (G.state === 'bite') hook(); else if (G.state === 'work') { G.L.tw = Math.min(1, G.L.tw + .75); S.noise(700, .08, .1); if (G.L.z < .1) { ring(G.L.X, G.L.D, .6); drops(G.L.X, G.L.D, 3, .5); } }
}
function lift() { if (!G.hold) return; G.hold = false; if (G.state === 'charge') release(); }
const stage = $('stage'), inQuad = (p, a, b, x, y) => p[0] > a && p[0] < x && p[1] > b && p[1] < y;
// Each finger has one job: 'play' casts, reels or drives; 'look' turns your head. On the bow a finger first waits
// a moment: a swipe looks, a hold casts, a quick tap uses what it touched.
const fingers = new Map(), aim = f => { G.aim = clamp(R.toPhoto(f.x, 0)[0], -400, 2100); };
const lean = f => { G.lean = G.state !== 'fight' && G.state !== 'drive' ? 0 : f.mouse ? clamp((f.x / innerWidth - .5) * 3, -1, 1) : clamp((f.x - f.x0) / 70, -1, 1); };
function play(f) { f.job = 'play'; clearTimeout(f.wait); aim(f); lean(f); press(); }
function tapAt(f) {
  const p = R.toPhoto(f.x, f.y); p[0] += R.look * FOC;
  if (inQuad(p, 340, 425, 555, 565)) document.body.classList.toggle('inset'); else if (inQuad(p, 0, 245, 320, 540) && !(p[0] < 180 && p[1] < 390)) move(); else if (inQuad(p, -120, 570, 250, 941)) choose((G.lure + 1) % 4);
}
stage.addEventListener('pointerdown', e => {
  if ($('lures').classList.contains('open')) return $('lures').classList.remove('open'); try { stage.setPointerCapture(e.pointerId) } catch { }
  const f = { x: e.clientX, y: e.clientY, x0: e.clientX, mouse: e.pointerType === 'mouse' }, busy = [...fingers.values()].some(o => o.job === 'play'); fingers.set(e.pointerId, f); S.start();
  if (e.button === 2 || busy || G.state === 'drive' && f.y < innerHeight * .42) { f.job = 'look'; head.held = true; }
  else if (e.button) return; else if (G.state === 'idle') { f.job = 'wait'; aim(f); f.wait = setTimeout(() => { if (f.job === 'wait' && G.state === 'idle') play(f); }, 170); } else play(f);
});
stage.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f) { if (e.pointerType === 'mouse') aim({ x: e.clientX }); return; }
  const dx = e.clientX - f.x; f.x = e.clientX; f.y = e.clientY; if (f.job === 'wait' && Math.abs(f.x - f.x0) > 9) { f.job = 'look'; head.held = true; clearTimeout(f.wait); lookBy(f.x - f.x0); return; }
  if (f.job === 'look' || f.job === 'play' && G.state === 'work') lookBy(dx); if (f.job === 'play') { aim(f); lean(f); }
});
function up(e) { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); clearTimeout(f.wait); if (f.job === 'wait' && e.type === 'pointerup' && G.state === 'idle') tapAt(f); if (f.job === 'play') { lift(); if (G.state === 'drive' || G.state === 'fight') G.lean = 0; } head.held = [...fingers.values()].some(o => o.job === 'look'); }
addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', () => { lift(); fingers.clear(); head.held = false; }); addEventListener('contextmenu', e => e.preventDefault());
const keys = {}; addEventListener('keydown', e => {
  if (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return; if (e.key === ' ') { e.preventDefault(); if (!e.repeat) { if (G.state === 'card') next(); else if (!G.hold) press(); } }
  if (e.repeat) return; keys[e.key.toLowerCase()] = 1; if (e.key >= '1' && e.key <= '4') choose(+e.key - 1); if (e.key === 'm') $('mute').click(); if (e.key === 'b' || e.key === 'Enter') G.state === 'drive' ? stop() : move(); if (e.key === 'l') $('book').click(); if (e.key === 'f') $('finder').click();
});
addEventListener('keyup', e => { if (e.key === ' ') lift(); delete keys[e.key.toLowerCase()]; if (/^(arrow(left|right)|a|d)$/i.test(e.key)) G.lean = 0; });
setInterval(() => { const d = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0); if (d) { G.aim = clamp(G.aim + d * 9, -400, 2100); if (G.state === 'fight' || G.state === 'drive') G.lean = d; } }, 16);
for (const id of ['move', 'finder', 'mute', 'anchor']) $(id).addEventListener('click', e => e.currentTarget.blur());
// Phones go full screen on the first touch (browsers don't allow it any sooner), and again with each new evening.
function full() { const d = document, e = d.documentElement; if (!touchy || d.fullscreenElement || d.webkitFullscreenElement) return; const go = e.requestFullscreen || e.webkitRequestFullscreen; try { go?.call(e, { navigationUI: 'hide' })?.catch?.(() => { }); } catch { } }
addEventListener('click', full, { capture: true, once: true });
$('start').onclick = () => { full(); S.start(); begin(); }; $('again').onclick = () => { full(); begin(); }; $('next').onclick = next; $('move').onclick = move; $('anchor').onclick = stop; $('book').onclick = $('book0').onclick = openLog; $('shut').onclick = closeLog; $('finder').onclick = () => document.body.classList.toggle('inset');
$('mute').onclick = () => { S.on = !S.on; $('mute').querySelector('u').textContent = S.on ? ' on' : ' off'; $('mute').classList.toggle('off', !S.on); if (S.out) S.out.gain.value = S.on ? .8 : 0; };

// ---------- start ----------
const size = () => { R.resize([$('back'), $('mid'), $('front')]); };
addEventListener('resize', size); for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => setTimeout(size, 120)); if (innerWidth < 900 || compact.matches) document.body.classList.add('inset'); $('how').onclick = () => { const on = $('menu').classList.toggle('help'); $('how').textContent = on ? 'Back' : 'How to play'; }; const best = store.get(); if (best) $('best').textContent = 'Your record: ' + lbs(best);
R.init($('back'), $('front')).then(() => { size(); stock(); const hot = window.claude?.hot; hot?.snapshot?.(() => document.body.classList.contains('playing') ? { time: G.time, spot: G.spot, bag: G.bag, lure: G.lure, rares: G.rares, boat: { x: boat.x, y: boat.y, h: boat.h } } : {}); const go = d => { if (d && d.time) begin(d); }; hot?.ready ? hot.ready(go) : go(hot?.data); requestAnimationFrame(loop); }).catch(e => { console.error(e); $('err').style.display = 'grid'; });
