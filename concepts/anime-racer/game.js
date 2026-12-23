// Groove Line: a night circuit race and an open city to roam. simulate() is pure game logic, draw() only shows it.
import { THREE, G, Renderer, sky, mat, css } from './engine.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeTrack, buildWorld, HALF } from './track.js';
import { makeCity, buildCity } from './city.js';
import { cutin } from './hud.js';
import { Sound } from './sound.js';
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt);
const LAPS = 3, EDGE = HALF - 1.05, TUNE = { vmax: 60, boostV: 78, acc: 13, boostAcc: 26, brake: 30, hold: 9 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches; 
// ---------- options, remembered in this browser
const HANDLING = { easy: { grip: 38, driftGrip: 48, slide: 2.6, assist: .75, ai: .68 }, arcade: { grip: 33, driftGrip: 45, slide: 2.2, assist: .25, ai: .70 }, pro: { grip: 27, driftGrip: 37, slide: 1.8, assist: 0, ai: .70 } };
const OPTS = [
  ['steer', 'Steering', touch ? [['keys', 'Buttons'], ['slide', 'Drag'], ['wheel', 'Wheel']] : [['keys', 'Keys'], ['slide', 'Mouse'], ['wheel', 'Wheel']], { keys: touch ? 'Two arrow buttons.' : 'A and D, or the arrow keys.', slide: touch ? 'Slide your thumb anywhere on the left side.' : 'Move the mouse left and right. No clicking.', wheel: 'Grab the wheel and turn it. It springs back when you let go.' }],
  ['gas', 'Gas and brake', [['auto', 'Automatic'], ['manual', touch ? 'Pedals' : 'Manual']], { auto: 'Drives by itself and slows for corners. You can still brake.', manual: touch ? 'A gas pedal and a brake pedal.' : 'W is gas, S is brake.' }],
  ['slide', 'Sliding', [['drift', 'Drift button'], ['hand', 'Handbrake']], { drift: 'Hold it while turning. Let go to straighten up.', hand: 'Pull it to kick the back out, then hold the slide with gas and steering.' }],
  ['mode', 'Handling', [['easy', 'Easy'], ['arcade', 'Arcade'], ['pro', 'Pro']], { easy: 'Helps you steer and brakes for corners.', arcade: 'Strong grip and a light steering assist.', pro: 'Less grip, no help, tougher rivals.' }],
  ['sens', 'Steering strength', [['low', 'Soft'], ['mid', 'Normal'], ['high', 'Sharp']], { low: 'Smaller, calmer steering.', mid: 'The standard feel.', high: 'Quick, sharp steering.' }],
  ['music', 'Music', [['on', 'On'], ['off', 'Off']], { on: 'Synthwave under the engine.', off: 'Just the engine and tyres.' }]];
const opt = { steer: 'keys', gas: touch ? 'auto' : 'manual', slide: 'drift', mode: 'arcade', sens: 'mid', music: 'on' }; try { const o = JSON.parse(localStorage.getItem('grooveline.controls') || '{}'); for (const [k, , l] of OPTS) if (l.some(v => v[0] === o[k])) opt[k] = o[k]; } catch { }
const H = () => HANDLING[opt.mode], SENS = { low: .72, mid: 1, high: 1.35 };
const T = makeTrack(), wrap = T.wrap, snd = new Sound(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 16 / 9, .4, 1800);

// ---------- cars: every number multiplies the handling above, so the bars in the menu are the real figures
const CARS = {
  hayate: { name: 'Hayate', jp: '疾風', line: 'The all-rounder. Balanced grip and an easy, steady slide.', top: 1, acc: 1, grip: 1, charge: 1, slide: 1, pitch: 1, dot: '#e8203a' },
  yurei: { name: 'Yurei', jp: '幽霊', line: 'Fastest in a straight line. Low grip, so brake early.', top: 1.06, acc: 1.05, grip: .92, charge: .95, slide: .9, pitch: .94, dot: '#22c9bd' },
  mame: { name: 'Mameta', jp: '豆太', line: 'Tiny and grippy. Slowest flat out, but it fills boost quickly.', top: .95, acc: 1.12, grip: 1.1, charge: 1.3, slide: 1.1, pitch: 1.08, dot: '#ffc21f' } }, KEYS = Object.keys(CARS);
const store = { get: k => { try { return localStorage.getItem('grooveline.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('grooveline.' + k, v); } catch { } } };
let pick = KEYS.includes(store.get('car')) ? store.get('car') : 'hayate';
// ---------- state
let mode = 'race', C = null, city = null, found = new Set(), bestDrift = +store.get('drift') || 0;
const mk = (key, s, off) => ({ key, sp: CARS[key], name: CARS[key].name, y: 0, idx: 0, prog: s, d: off, x: 0, z: 0, h: 0, va: 0, v: 0, steer: 0, slip: 0, drift: false, boost: .45, boosting: false, thr: 0, brk: 0, rpm: 0, gear: 1, spin: 0, roll: 0, pitch: 0, score: 0, hit: 0, done: 0, off, k: 0 });
let me, ais, cars, st = 'title', clock = 0, count = 0, lapStart = 0, laps = [], wrongT = 0, best = null, cutT = 0, cutGap = 0, lastPos = 3, shake = 0, events = [];
try { best = +localStorage.getItem('grooveline.best') || null; } catch { }
function reset() {
  const [r1, r2] = KEYS.filter(k => k !== pick).sort((a, b) => (b === 'yurei') - (a === 'yurei')); me = mk(pick, -26, 2.6); ais = [mk(r1, -10, 2.6), mk(r2, -18, -2.6)]; Object.assign(ais[0], { vmax: 56.5, lat: H().grip * H().ai, lane: 1.6, ph: 0 }); Object.assign(ais[1], { vmax: 54.5, lat: H().grip * H().ai * .9, lane: -1.8, ph: 2 }); cars = [me, ...ais];
  for (const c of cars) { const q = T.at(c.prog, c.d); c.x = q.p.x; c.z = q.p.z; c.h = c.va = q.yaw; c.idx = ((Math.round(c.prog / T.ds) % T.n) + T.n) % T.n; } clock = 0; laps = []; lapStart = 0; wrongT = 0; cutT = 0; cutGap = 6; lastPos = 3; shake = 0;
}
const posOf = c => 1 + cars.filter(o => o !== c && (o.done && c.done ? o.done < c.done : o.done ? true : c.done ? false : o.prog > c.prog)).length;

// ---------- input
const playing = () => st === 'race' || st === 'roam'; const keys = {}, tb = {}; let auto = false;
const MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'dn', ArrowDown: 'dn', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'drift', ShiftLeft: 'boost', ShiftRight: 'boost' };
addEventListener('keydown', e => { if (MAP[e.code]) { if (playing() || st === 'count') e.preventDefault(); keys[MAP[e.code]] = 1; } if (e.repeat) return; if (e.code === 'KeyR' && playing()) recover(); if (!$('cars').hidden && /^Arrow(Left|Right)$/.test(e.code)) swap(e.code === 'ArrowLeft' ? -1 : 1); if ((e.code === 'KeyP' || e.code === 'Escape')) pause(); if (e.code === 'KeyM') mute(); });
addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; for (const k in tb) tb[k] = 0; if (playing() || st === 'count') pause(); });
for (const [id, k] of [['tl', 'l'], ['tr', 'r'], ['td', 'drift'], ['tb', 'boost'], ['tg', 'up'], ['ts', 'dn']]) { const b = $(id), set = v => e => { e.preventDefault(); tb[k] = v; b.classList.toggle('dn', !!v); }; b.addEventListener('pointerdown', e => { try { b.setPointerCapture(e.pointerId); } catch { } set(1)(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, set(0)); b.addEventListener('contextmenu', e => e.preventDefault()); }
// analogue steering: on-screen wheel, thumb drag, or mouse position
const an = { v: 0, held: false }, wheelEl = $('wheel'); { let a0 = 0, ang = 0, id = null; const at = e => { const r = wheelEl.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); }, show = () => wheelEl.firstElementChild.style.transform = `rotate(${ang}rad)`;
  wheelEl.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { wheelEl.setPointerCapture(id); } catch { } a0 = at(e); an.held = true; });
  wheelEl.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const a = at(e); ang = clamp(ang + wrap(a - a0), -2, 2); a0 = a; an.v = clamp(ang / 1.5, -1, 1); show(); });
  const up = e => { if (e.pointerId === id) { id = null; an.held = false; } }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) wheelEl.addEventListener(n, up); wheelEl.addEventListener('contextmenu', e => e.preventDefault());
  an.tick = dt => { if (opt.steer === 'wheel' && !an.held && ang) { ang *= Math.exp(-11 * dt); if (Math.abs(ang) < .01) ang = 0; an.v = clamp(ang / 1.5, -1, 1); show(); } }; an.clear = () => { ang = 0; an.v = 0; id = null; an.held = false; show(); }; }
{ const z = $('zone'), k = $('knob'); let x0 = 0, id = null; const draw = () => k.style.transform = `translateX(${an.v * 60}px)`; z.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; x0 = e.clientX; try { z.setPointerCapture(id); } catch { } const p = k.parentElement; p.style.left = `${clamp(e.clientX, 90, 9999)}px`; p.style.top = `${e.clientY}px`; p.classList.add('on'); }); z.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const d = e.clientX - x0; if (Math.abs(d) > 75) x0 = e.clientX - Math.sign(d) * 75; an.v = clamp((e.clientX - x0) / 75, -1, 1); draw(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(n, e => { if (e.pointerId === id) { id = null; an.v = 0; draw(); k.parentElement.classList.remove('on'); } }); }
addEventListener('pointermove', e => { if (opt.steer === 'slide' && e.pointerType === 'mouse' && !touch) { const v = (e.clientX - innerWidth / 2) / (innerWidth * .3), d = Math.max(0, Math.abs(v) - .06); an.v = clamp(Math.sign(v) * d, -1, 1); } });
const cornerSpeed = (c, lat, brake = 17) => { let lim = 99; for (let d = 0; d < 110; d += 6) lim = Math.min(lim, Math.sqrt(lat / Math.max(1e-4, Math.abs(T.at(c.prog + d).k)) + 2 * brake * d)); return lim; };
function input() {
  const g = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected && p.mapping === 'standard'), on = k => keys[k] || tb[k] ? 1 : 0, b = i => g?.buttons[i]?.value || 0, ax = g && Math.abs(g.axes[0]) > .12 ? g.axes[0] : 0;
  const digital = on('r') - on('l'), analog = opt.steer === 'keys' ? 0 : Math.sign(an.v) * Math.abs(an.v) ** 1.25, autoGas = opt.gas === 'auto';
  const i = { steer: clamp(digital + ax + analog, -1, 1), analog: !digital && (!!ax || !!analog), thr: Math.max(on('up'), b(7), autoGas && !on('dn') && b(6) < .1 ? 1 : 0), brk: Math.max(on('dn'), b(6)), drift: !!(on('drift') || b(0) > .5), boost: !!(on('boost') || b(2) > .5 || b(5) > .5) };
  if (mode === 'roam') { if (autoGas && !i.brk) { const d = C.free(me.x, me.z, me.va, 90), lim = Math.min(40, 5 + Math.sqrt(26 * Math.max(0, d - 6))); if (me.v > lim && !i.boost) i.thr = 0; if (me.v > lim + 3 && !i.boost) i.brk = .8; } } // no racing line in the city: slow for walls instead
  else if (autoGas || opt.mode === 'easy') { const lim = cornerSpeed(me, me.drift || i.drift ? H().driftGrip * 1.05 * me.sp.grip : H().grip * .92 * me.sp.grip); if (me.v > lim + 1 && !i.boost) i.thr = 0; if (me.v > lim + 4) i.brk = Math.max(i.brk, .75); }
  return i;
}
function pilot(c, smart = 1) { // drives the title screen, and the car after the flag
  const s = c.prog + 9 + c.v * .45, q = T.at(s, clamp(-T.at(c.prog + 30).k * 160, -2.5, 2.5) * smart), a = wrap(Math.atan2(-(q.p.z - c.z), q.p.x - c.x) - c.va); const lim = cornerSpeed(c, H().grip * .85 * c.sp.grip);
  return { steer: clamp(-a * 3.2, -1, 1), thr: c.v < lim ? 1 : 0, brk: c.v > lim + 3 ? 1 : 0, drift: false, boost: false };
}

// ---------- physics
function locate(c) { // nearest centreline sample, searched near the last one so crossing the line is safe
  let bi = c.idx, bd = 1e9; for (let j = -8; j <= 8; j++) { const i = (c.idx + j + T.n) % T.n, q = T.S[i], e = (q.x - c.x) ** 2 + (q.z - c.z) ** 2; if (e < bd) { bd = e; bi = i; } }
  let di = bi - c.idx; if (di > T.n / 2) di -= T.n; if (di < -T.n / 2) di += T.n; c.idx = bi; const q = T.S[bi], rx = c.x - q.x, rz = c.z - q.z; c.d = rx * -q.tz + rz * q.tx; const lap = Math.round((c.prog - bi * T.ds) / T.L); c.prog = lap * T.L + bi * T.ds + rx * q.tx + rz * q.tz; c.k = q.k; return q;
}
function drive(c, i, dt) {
  const q0 = c.sp, t = { ...TUNE, vmax: TUNE.vmax * q0.top, boostV: TUNE.boostV * q0.top, acc: TUNE.acc * q0.acc }, h0 = H(), h = { ...h0, grip: h0.grip * q0.grip, driftGrip: h0.driftGrip * q0.grip, slide: h0.slide * q0.slide }, free = mode === 'roam', hand = opt.slide === 'hand'; c.steer += (i.steer * (i.steer && !i.analog ? Math.min(1, SENS[opt.sens]) : SENS[opt.sens]) - c.steer) * ease((i.analog ? 16 : i.steer ? 8 : 12) * (i.analog ? 1 : SENS[opt.sens]), dt); c.steer = clamp(c.steer, -1, 1); c.pull = hand && i.drift; c.thr = i.thr; c.brk = i.brk;
  if (!c.drift && i.drift && Math.abs(i.steer) > .25 && c.v > (hand ? 9 : 16)) { c.drift = true; c.dir = Math.sign(i.steer); c.score = 0; c.h -= c.dir * .10; }
  if (hand && i.drift && c.v > 0) c.v = Math.max(0, c.v - 7 * dt);
  c.held = i.drift ? .35 : (c.held || 0) - dt; const over = hand ? !i.drift && c.held < 0 && (Math.abs(c.slip) < .1 || !i.thr) : !i.drift;
  if (c.drift && (over || c.v < (hand ? 7 : 13))) { c.drift = false; if (c.score > 400) events.push(['bank', c.score]); c.boost = Math.min(1, c.boost + Math.min(.15, c.score / 60000)); }
  c.boosting = i.boost && c.boost > 0 && c.v > 4 && (c.boosting || c.boost > .06); if (c.boosting) c.boost = Math.max(0, c.boost - .27 * dt);
  const top = c.boosting ? t.boostV : t.vmax;
  if (c.boosting) c.v += t.boostAcc * (1 - clamp(c.v / top, 0, 1) ** 3) * dt; else if (i.thr && c.v < top) c.v += t.acc * i.thr * (1.25 - (Math.max(0, c.v) / top) ** 2 * 1.2) * dt; else if (!i.thr) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 4 * dt);
  if (c.v > top) c.v -= (c.v - top) * ease(.9, dt); if (i.brk) c.v = c.v > .5 ? Math.max(0, c.v - t.brake * i.brk * dt) : Math.max(-9, c.v - 9 * dt);
  const sp = Math.abs(c.v), lat = (c.drift ? h.driftGrip : h.grip) * (c.pull && c.drift ? 1.2 : 1), turn = Math.min(c.drift ? 1.9 : 1.5, lat / Math.max(sp, 6)) * clamp(sp / 7, 0, 1) * Math.sign(c.v || 1);
  let r = c.drift ? -(hand ? c.dir * .2 + c.steer * .92 : c.dir * .45 + c.steer * .68) * turn : -c.steer * turn;
  if (free) { if (!i.steer && !c.drift && c.v > 8 && h.assist) { const e = wrap(Math.round(c.h / (Math.PI / 2)) * Math.PI / 2 - c.h); if (Math.abs(e) < .3) r += e * 1.4; } } // settle straight along the street
  else if (opt.mode === 'easy' && !c.drift && c.v > 5) { const e = wrap(T.S[c.idx].yaw - c.h), side = clamp(c.d / 7, -1, 1); r += (clamp(e, -.5, .5) * 1.5 + T.S[c.idx].k * c.v * h.assist + side * Math.abs(side) * .35) * (i.steer ? .6 : 1); }
  else if (!i.steer && !c.drift && c.v > 8) { const e = wrap(T.S[c.idx].yaw - c.h); if (Math.abs(e) < 1 && h.assist) r += e * 1.1 + T.S[c.idx].k * c.v * h.assist; } // light lane assist when the wheel is released
  c.h += r * dt; const sl = wrap(c.h - c.va); c.va += sl * ease(c.drift ? (c.pull ? 1.5 : h.slide) : t.hold, dt); c.slip = wrap(c.h - c.va); c.v -= Math.abs(c.slip) * c.v * (c.drift ? .07 : .3) * dt;
  if (c.drift) { const g = Math.abs(c.slip) * sp; c.score += g * 130 * dt; c.boost = Math.min(1, c.boost + g * .010 * q0.charge * dt); }
  c.x += Math.cos(c.va) * c.v * dt; c.z -= Math.sin(c.va) * c.v * dt; if (free) { walls(c); c.hit -= dt; return; } const q = locate(c);
  if (Math.abs(c.d) > EDGE) { // barrier: slide along it, lose speed by how square the hit was
    const s = Math.sign(c.d), ex = Math.abs(c.d) - EDGE; c.x += q.tz * s * ex; c.z -= q.tx * s * ex; c.d = s * EDGE; let th = q.yaw; if (Math.cos(c.va - th) < 0) th += Math.PI; const rel = wrap(c.va - th), out = -Math.sin(c.va - q.yaw) * s * Math.sign(c.v || 1);
    if (out > 0) { const sq = Math.abs(Math.sin(rel)); if (sq * sp > 2 && c.hit <= 0) { events.push(['hit', sq * sp, c]); c.hit = .25; } c.v *= 1 - Math.min(.45, sq * .8); c.va = th - rel * .12; c.h = c.va + wrap(c.h - c.va) * .25; if (sq > .3) c.drift = false; } c.v -= c.v * .16 * dt;
  }
  c.hit -= dt;
}
// city walls: the car is two circles, nose and tail
function walls(c) {
  const f = [Math.cos(c.h), -Math.sin(c.h)]; let ox = 0, oz = 0; for (const s of [1.25, -1.25]) { const p = C.push(c.x + f[0] * s, c.z + f[1] * s, .98); if (p) { if (Math.abs(p[0]) > Math.abs(ox)) ox = p[0]; if (Math.abs(p[1]) > Math.abs(oz)) oz = p[1]; } }
  if (ox || oz) { c.x += ox; c.z += oz; const m = Math.hypot(ox, oz); strike(c, ox / m, oz / m, 0); }
}
function strike(c, nx, nz, give) { // n points away from what was hit; give = how much the other thing moves out of the way
  let vx = Math.cos(c.va) * c.v, vz = -Math.sin(c.va) * c.v; const vn = vx * nx + vz * nz, sp = Math.abs(c.v); if (vn >= 0) return 0; const sq = -vn / Math.max(sp, .1), force = -vn; if (force > 2 && c.hit <= 0) { events.push(['hit', force * (1 - give * .4), c, nx, nz]); c.hit = .25; }
  const k = (1.12 - give * .75) * -vn; vx += nx * k; vz += nz * k; const keep = 1 - Math.min(.45, sq * .6) * (1 - give * .6); vx *= keep; vz *= keep; const back = c.v < 0, sl = wrap(c.h - c.va); let s = Math.hypot(vx, vz), a = s > .3 ? Math.atan2(-vz, vx) : c.va; if (back) a = wrap(a + Math.PI);
  if (sq > .8 && !give) { c.v = back ? s : -Math.min(s, 3); c.drift = false; return force; } // square on: stop, with a small bounce, still facing the wall
  c.v = back ? -s : s; c.h += wrap(a - c.va) * (give ? .25 : .6); c.va = a; if (sq > .35) c.drift = false; else if (!c.drift) c.h = c.va + clamp(wrap(c.h - c.va), -.4, .4); return force;
}
function traffic(dt) { // the player against other cars; two circles each
  for (const a of C.agents) { const dx = me.x - a.x, dz = me.z - a.z; if (dx * dx + dz * dz > 30) continue; let best = null; for (const s of [1.15, -1.15]) for (const u of [1.15, -1.15]) { const px = me.x + Math.cos(me.h) * s - a.x - Math.cos(a.h) * u, pz = me.z - Math.sin(me.h) * s - a.z + Math.sin(a.h) * u, d = Math.hypot(px, pz); if (d < 1.95 && (!best || d < best[2])) best = [px / (d || 1), pz / (d || 1), d]; }
    if (!best) continue; const [nx, nz, d] = best, o = 1.95 - d; me.x += nx * o * .6; me.z += nz * o * .6; a.x -= nx * o * .4; a.z -= nz * o * .4; const av = a.stun ? [a.kx, a.kz] : [Math.cos(a.h) * a.v, -Math.sin(a.h) * a.v], rel = (Math.cos(me.va) * me.v - av[0]) * nx + (-Math.sin(me.va) * me.v - av[1]) * nz; if (rel > -.5) continue;
    strike(me, nx, nz, 1); const side = nx * -Math.sin(a.h) - nz * Math.cos(a.h); const kick = a.stun ? 0 : Math.min(9, 2 - rel * .35) * (Math.sin(me.h - a.h) * 3 + side > 0 ? 1 : -1); a.kx = av[0] + nx * rel * 1.15 - Math.sin(a.h) * kick; a.kz = av[1] + nz * rel * 1.15 - Math.cos(a.h) * kick; /* shoved on and off to one side, out of the player's way */ a.spin = clamp(side * rel * .12, -3, 3); a.stun = .001; }
  walls(me);
}
const spots = () => C.records.length; function roamStep(dt, i) {
  drive(me, i, dt); C.step(dt, me); traffic(dt); me.y = lerp(me.y, C.ground(me.x, me.z), ease(18, dt)); for (const a of C.agents) if (a.rival >= 0) { const c = ais[a.rival]; c.steer = clamp(-wrap(a.h - c.h) / dt * .5, -1, 1); c.x = a.x; c.z = a.z; c.brk = a.v < c.v - 1e-4 && a.v < 6 ? 1 : 0; c.v = a.v; c.h = c.va = a.h; c.slip = 0; c.drift = c.boosting = false; }
  C.records.forEach(([x, z], n) => { if (!found.has(n) && Math.hypot(me.x - x, me.z - z) < 3.4) { found.add(n); store.set('records', JSON.stringify([...found])); me.boost = 1; snd.ping(880, .2); snd.ping(1320, .4); say(found.size === spots() ? 'Every record found!' : `Record ${found.size}/${spots()}`, found.size === spots() ? 4 : 1.3); mapRecords(); } });
}
function ai(c, dt, live) {
  let lim = c.vmax * (1 + clamp((me.prog - c.prog) / 420, -.15, .09)); for (let d = 0; d < 100; d += 7) lim = Math.min(lim, Math.sqrt(c.lat / Math.max(1e-4, Math.abs(T.at(c.prog + d).k)) + 2 * 20 * d)); if (!live) lim = 0;
  const prev = c.v; c.v += clamp(lim - c.v, -26 * dt, (15 - c.v * .13) * dt); c.thr = c.v >= prev ? 1 : 0; c.brk = c.v < prev - 8 * dt ? 1 : 0; const k = T.at(c.prog + 14).k; let want = clamp(-k * -170, -3.2, 3.2) * .7 + c.lane + Math.sin(c.prog / 90 + c.ph) * .9;
  for (const o of cars) if (o !== c) { const g = o.prog - c.prog; if (g > 0 && g < 16 && Math.abs(o.d - want) < 2.3 && c.v > o.v - 2) want = o.d + (o.d > 0 ? -2.9 : 2.9); } want = clamp(want, -5.2, 5.2); const od = c.d; c.d += clamp((want - c.d) * 1.1, -4.2, 4.2) * dt * clamp(c.v / 25, 0, 1);
  c.prog += c.v * dt / Math.max(.6, 1 + c.k * c.d); const q = T.at(c.prog, c.d); c.k = q.k; c.x = q.p.x; c.z = q.p.z; const ds = clamp(q.k * c.v * c.v / 24, -1, 1); c.slip = lerp(c.slip, Math.abs(ds) > .5 ? ds * .3 : 0, ease(4, dt)); c.drift = Math.abs(c.slip) > .14; c.va = q.yaw - Math.atan2(c.d - od, Math.max(c.v * dt, .05)); c.h = c.va + c.slip; c.steer = clamp(-q.k * 60, -1, 1) * (c.drift ? -.6 : 1); c.idx = ((Math.round(c.prog / T.ds) % T.n) + T.n) % T.n;
}
function bump() {
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const a = cars[i], b = cars[j], ds = a.prog - b.prog, dd = a.d - b.d; if (Math.abs(ds) > 4.3 || Math.abs(dd) > 1.95) continue;
    if (Math.abs(ds) > 3 && Math.abs(dd) < 1.6) { const f = ds > 0 ? a : b, r = ds > 0 ? b : a, cl = r.v - f.v; if (cl > 0) { r.v = f.v - .5; f.v += Math.min(4, cl * .5); if (cl > 3) events.push(['hit', cl, me]); } }
    else { const p = (1.95 - Math.abs(dd)) * .5 * Math.sign(dd || 1); for (const [c, w] of [[a, p], [b, -p]]) { if (c === me) { const q = T.S[me.idx]; me.x -= q.tz * w; me.z += q.tx * w; me.v -= me.v * .01; } else c.d = clamp(c.d + w, -5.8, 5.8); } if (me.hit <= 0 && (a === me || b === me)) { events.push(['hit', 4, me]); me.hit = .3; } } }
}
function recover() { an.clear(); if (mode === 'roam') { const p = C.nearestRoad(me.x, me.z, me.h); Object.assign(me, { x: p.x, z: p.z, h: p.h, va: p.h, v: 0, drift: false, slip: 0, steer: 0 }); camInit = false; return; } const q = T.at(me.prog, 0); me.x = q.p.x; me.z = q.p.z; me.h = me.va = q.yaw; me.v = 8; me.drift = false; me.slip = 0; wrongT = 0; locate(me); }
function motion(dt) {
  for (const c of cars) { const top = [0, 14, 25, 36, 47, 58, 90]; let g = 1; while (g < 6 && c.v > top[g]) g++; if (g !== c.gear) { c.gear = g; c.rpm *= g > 1 ? .8 : 1; } c.rpm = lerp(c.rpm, clamp(.28 + .62 * (Math.abs(c.v) - top[g - 1]) / (top[g] - top[g - 1]) + (c.drift ? .08 : 0), .12, 1), ease(9, dt)); c.spin += c.v / .33 * dt; const la = wrap(c.h - (c.lh ?? c.h)) / dt * c.v; c.lh = c.h; c.roll = lerp(c.roll, clamp(la * .0022, -.07, .07), ease(6, dt)); c.pitch = lerp(c.pitch, (c.boosting ? .028 : c.thr ? .012 : 0) - (c.brk ? .03 : 0), ease(6, dt)); }
}
function simulate(dt) {
  an.tick(dt);
  if (st === 'count') { const a = Math.ceil(count); count -= dt; const b = Math.ceil(count); if (b !== a) { if (b > 0) { say(b); snd.ping(440); } else { say('Go!', .9); snd.ping(880, .5); st = 'race'; } } me.thr = input().thr; me.rpm = lerp(me.rpm, me.thr ? .75 : .12, ease(5, dt)); return; }
  if (mode === 'roam') { roamStep(dt, typeof auto === 'function' ? auto(me) : input()); motion(dt); cutT -= dt; return; }
  const live = st === 'race'; if (live) clock += dt; const i = st === 'race' && !auto ? input() : typeof auto === 'function' && st === 'race' ? auto(me) : pilot(me); drive(me, i, dt); if (st === 'end' || st === 'title') me.v = Math.min(me.v, 38); for (const c of ais) ai(c, dt, true); bump(); motion(dt);
  if (!live) return;
  for (const c of cars) if (!c.done && c.prog >= LAPS * T.L) c.done = clock;
  const n = Math.floor(me.prog / T.L); if (n > laps.length && me.prog > 0) { laps.push(clock - lapStart); lapStart = clock; if (n < LAPS) { say(n === LAPS - 1 ? 'Final lap' : fmt(laps.at(-1)), 1.4); snd.ping(660); } }
  wrongT = Math.cos(me.va - T.S[me.idx].yaw) * Math.sign(me.v) < -.3 && me.v > 5 ? wrongT + dt : 0; if (wrongT > 1.2) { say('Wrong way', .4); if (wrongT > 3.2) recover(); }
  const p = posOf(me); cutGap -= dt; cutT -= dt; const y = ais.find(c => c.key === 'yurei'); if (p !== lastPos) { if (y && cutGap < 0 && Math.abs(y.prog - me.prog) < 14 && clock > 5) { cutLine(y.prog > me.prog ? 'Try to keep up.' : 'Not bad. Don’t blink.'); cutGap = 14; } lastPos = p; }
  if (me.done) finish();
}

// ---------- flow
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`; let msgT = 0; const ord = p => ['', 'st', 'nd', 'rd'][p];
function say(t, d = .85) { const m = $('msg'); if (m.textContent !== String(t)) { m.textContent = t; m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); } msgT = d; }
function cutLine(t) { $('cut').querySelector('p').textContent = `“${t}”`; cutT = 2.4; }
function show(id) { for (const k of ['title', 'pause', 'end', 'opts', 'cars']) $(k).hidden = k !== id; $('hud').hidden = id === 'title' || id === 'opts' || id === 'cars'; $('touch').hidden = !pad() || !!id; }
function world() { // swap circuit and city: scenery, map, fog and HUD
  const roam = mode === 'roam'; raceG.visible = !roam; if (city) cityG.visible = roam; $('mrace').style.display = roam ? 'none' : ''; $('mroam').style.display = roam ? '' : 'none'; $('map').setAttribute('viewBox', roam ? `${-C.BX - 10} ${-C.BZ - 10} ${C.BX * 2 + 20} ${C.BZ * 2 + 20}` : raceBox); $('pos').hidden = roam; $('again').textContent = roam ? 'Back to the start' : 'Restart race'; cam.far = roam ? 700 : 1800; G.uFogD.value.set(roam ? 45 : 60, roam ? 520 : 560); dots.forEach(d => d.setAttribute('r', roam ? 17 : 24));
}
function toCity() { if (!C) { C = makeCity(); try { found = new Set(JSON.parse(store.get('records') || '[]').filter(n => n < spots())); } catch { } C.populate(touch ? 18 : 26, C.start.x, C.start.z); city = buildCity(C, cityG); scene.add(cityG); $('mroam').innerHTML = `<rect x="${-C.BX}" y="${-C.BZ}" width="${C.BX * 2}" height="${C.BZ * 2}" rx="42" fill="#fff" stroke="#15122b" stroke-width="10"/>` + C.blocks.map(b => `<rect x="${b.x0}" y="${b.z0}" width="${b.x1 - b.x0}" height="${b.z1 - b.z0}" rx="6" fill="${{ lot: '#ffd98a', park: '#3aa79a', city: '#3a3180' }[b.kind]}"/>`).join('') + '<g id="mrec"></g>'; } }
function mapRecords() { $('mrec').innerHTML = C.records.map(([x, z], i) => found.has(i) ? '' : `<circle cx="${x.toFixed(0)}" cy="${z.toFixed(0)}" r="10" fill="#ff4fb0" stroke="#15122b" stroke-width="4"/>`).join(''); }
function roam() { // enter, or restart, free roam
  snd.start(); an.clear(); toCity(); if (found.size === spots()) { found.clear(); store.set('records', '[]'); } mode = 'roam'; reset(); Object.assign(me, { x: C.start.x, z: C.start.z, h: C.start.h, va: C.start.h, y: 0 }); mapRecords(); world(); st = 'roam'; auto = false; cutT = 0; show(null); say('Free roam', 1.6); snd.startUp(me.sp.pitch); camInit = false; document.activeElement?.blur();
}
function home() { snd.quiet(); mode = 'race'; st = 'title'; auto = false; reset(); me.v = 30; ais.forEach(c => c.v = 30); world(); msgT = 0; show('title'); $('go').focus(); }
// ---------- car choice
function carCard() { const c = CARS[pick], bar = (n, v) => `<span>${n}</span><i role="img" aria-label="${Math.round(v * 100)} percent"><u style="width:${v * 100}%"></u></i>`, f = (k, lo, hi) => (c[k] - lo) / (hi - lo); $('cname').innerHTML = `${c.name} <span class="jp">${c.jp}</span>`; $('cline').textContent = c.line; $('cstats').innerHTML = bar('Top speed', f('top', .87, 1.08)) + bar('Acceleration', f('acc', .8, 1.16)) + bar('Grip', f('grip', .8, 1.14)) + bar('Boost charge', f('charge', .5, 1.4)); $('car').textContent = `Car: ${c.name}`; }
function swap(d) { const old = pick; pick = KEYS[(KEYS.indexOf(pick) + d + 3) % 3]; store.set('car', pick); const o = ais.find(c => c.key === pick); for (const [c, k] of [[o, old], [me, pick]]) { c.key = k; c.sp = CARS[k]; c.name = CARS[k].name; } carCard(); dotColours(); }
$('car').onclick = () => { show('cars'); $('cok').focus(); }; $('cok').onclick = () => { show('title'); $('go').focus(); }; $('cprev').onclick = () => swap(-1); $('cnext').onclick = () => swap(1); $('roam').onclick = () => { const b = $('roam'); b.disabled = true; b.textContent = 'Loading'; setTimeout(() => { roam(); b.disabled = false; b.textContent = 'Free roam'; }, C ? 0 : 60); }; for (const b of document.querySelectorAll('.home')) b.onclick = home;
function begin() { if (mode === 'roam') return roam(); snd.start(); snd.startUp(CARS[pick].pitch); an.clear(); reset(); world(); st = 'count'; count = 3.6; show(null); say('Ready'); camInit = false; document.activeElement?.blur(); }
const pad = () => touch || opt.steer === 'wheel';
function applyOpts() { // shows only the controls the chosen setup needs
  document.body.classList.toggle('tc', pad()); $('tl').hidden = $('tr').hidden = !(touch && opt.steer === 'keys'); wheelEl.hidden = opt.steer !== 'wheel'; $('zone').hidden = !(touch && opt.steer === 'slide'); $('tg').hidden = opt.gas !== 'manual' || !pad(); $('td').textContent = $('kslide').textContent = opt.slide === 'hand' ? 'Handbrake' : 'Drift'; $('kgas').textContent = opt.gas === 'auto' ? 'S or down arrow to brake' : 'W and S, or up and down arrows'; $('ksteer').textContent = { keys: 'A and D, or left and right arrows', slide: 'Move the mouse', wheel: 'Turn the wheel on screen' }[opt.steer]; $('mhow').textContent = `${opt.gas === 'auto' ? 'The car accelerates by itself.' : 'Hold the gas pedal to go.'} Steer on the left, everything else is on the right.`; $('touch').classList.toggle('ped', opt.gas === 'manual'); if (snd.music !== (opt.music === 'on')) snd.setMusic(opt.music === 'on');
  $('rows').innerHTML = OPTS.map(([k, name, l, help]) => `<div class="opt" role="radiogroup" aria-label="${name}"><h3>${name}</h3><div>${l.map(([v, t]) => `<button role="radio" aria-checked="${opt[k] === v}" id="o-${k}-${v}" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div><p>${help[opt[k]]}</p></div>`).join('');
}
$('rows').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; opt[b.dataset.k] = b.dataset.v; an.clear(); try { localStorage.setItem('grooveline.controls', JSON.stringify(opt)); } catch { } applyOpts(); $(b.id).focus(); if (b.dataset.k === 'mode' && ais) ais.forEach((c, i) => c.lat = H().grip * H().ai * (i ? .9 : 1)); });
let from = 'title'; function openOpts(f) { from = f; show('opts'); $('opts').scrollTop = 0; $('done').focus(); } $('ctl').onclick = () => openOpts('title'); $('ctl2').onclick = () => openOpts('pause'); $('done').onclick = () => show(from);
let prevSt = null, camInit = false; function pause() { if (playing() || st === 'count') { snd.quiet(); prevSt = st; st = 'pause'; show('pause'); $('resume').focus(); } else if (st === 'pause') { if (!$('opts').hidden) return show('pause'); an.clear(); st = prevSt; show(null); document.activeElement?.blur(); } }
function mute() { snd.mute(snd.on); $('snd').textContent = snd.on ? 'Sound on' : 'Sound off'; }
function finish() { st = 'end'; const p = posOf(me), total = clock, bl = Math.min(...laps), rec = !best || total < best; if (rec) { best = total; try { localStorage.setItem('grooveline.best', String(total)); } catch { } } msgT = 0; cutT = 0; const e = $('end'); e.querySelector('h2').textContent = p === 1 ? 'You win!' : `You finished ${p}${ord(p)}`; e.querySelector('p').textContent = `Race time ${fmt(total)}. Fastest lap ${fmt(bl)}. ${rec ? 'That is your best race yet.' : `Your best race is ${fmt(best)}.`}`; show('end'); snd.ping(p === 1 ? 1046 : 523, .6); setTimeout(() => st === 'end' && $('rematch').focus(), 600); }
$('go').onclick = $('again').onclick = $('rematch').onclick = begin; $('resume').onclick = pause; $('tp').onclick = pause; $('snd').onclick = mute;

// ---------- HUD
const seg = $('boost').querySelector('div'); seg.innerHTML = '<i></i>'.repeat(10); $('cut').innerHTML = cutin() + '<p></p>';
{ const a = t => (140 + 260 * t) * Math.PI / 180, P = (t, r) => `${200 + Math.cos(a(t)) * r} ${200 + Math.sin(a(t)) * r}`, arc = (r, s) => `<path d="M${P(0, r)} A${r} ${r} 0 1 1 ${P(1, r)}" pathLength="100" fill="none" ${s}/>`; let k = ''; for (let i = 0; i <= 9; i++) k += `<path d="M${P(i / 9, 136)} L${P(i / 9, 114)}" stroke="${i > 7 ? '#ff3f6e' : '#fff'}" stroke-width="7"/><text x="${200 + Math.cos(a(i / 9)) * 94}" y="${209 + Math.sin(a(i / 9)) * 94}" text-anchor="middle" font-size="26" font-weight="600" fill="#fff">${i}</text>`;
  $('dial').querySelector('svg').innerHTML = `<circle cx="200" cy="200" r="190" fill="#15122b" opacity=".72"/>${arc(165, 'stroke="#ffffff33" stroke-width="24"')}${arc(165, 'id="rpm" stroke="#22e6ff" stroke-width="24" stroke-dasharray="0 200"')}${k}<path id="needle" d="M240 200H350" stroke="#ff3f6e" stroke-width="9" stroke-linecap="round"/><text id="gear" x="200" y="228" text-anchor="middle" font-size="86" fill="#fff">1</text>`; }
const box = T.S.reduce((b, q) => [Math.min(b[0], q.x), Math.min(b[1], q.z), Math.max(b[2], q.x), Math.max(b[3], q.z)], [1e9, 1e9, -1e9, -1e9]), raceBox = `${box[0] - 20} ${box[1] - 20} ${box[2] - box[0] + 40} ${box[3] - box[1] + 40}`; { const m = $('map'); m.setAttribute('viewBox', raceBox); const d = 'M' + T.S.filter((_, i) => i % 5 === 0).map(q => `${q.x.toFixed(0)} ${q.z.toFixed(0)}`).join('L') + 'Z'; m.innerHTML = `<g id="mrace"><path d="${d}" fill="none" stroke="#15122b" stroke-width="42" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="20" stroke-linejoin="round"/></g><g id="mroam" style="display:none"></g>` + ['#ffc21f', '#8f7ae0', '#e8203a'].map(c => `<circle r="24" fill="${c}" stroke="#15122b" stroke-width="10"/>`).join(''); }
const dots = [...$('map').querySelectorAll(':scope > circle')], hudCache = {}, dotColours = () => [ais[1], ais[0], me].forEach((c, i) => dots[i].setAttribute('fill', c.sp.dot)); const put = (k, v, f) => { if (hudCache[k] !== v) { hudCache[k] = v; f(v); } }; const el = { lap: $('lap').children[0], time: $('lap').children[1], pos: $('pos').children[0], ord: $('pos').children[1], spd: $('spd').children[0], rpm: $('rpm'), needle: $('needle'), gear: $('gear'), drift: $('drift'), ds: $('drift').querySelector('b') };
let bankT = 0; function hud(dt) {
  if (mode === 'roam') { put('lap', 'Free roam', v => el.lap.textContent = v); put('time', `Records ${found.size}/${spots()}${bestDrift ? `, best drift ${bestDrift.toLocaleString('en')}` : ''}`, v => el.time.textContent = v); } else { put('lap', `Lap ${clamp(Math.floor(me.prog / T.L) + 1, 1, LAPS)}/${LAPS}`, v => el.lap.textContent = v); put('time', fmt(clock), v => el.time.textContent = v); const p = posOf(me); put('pos', p, v => { el.pos.textContent = v; el.ord.textContent = `${ord(v)} /3`; }); } put('spd', Math.round(Math.abs(me.v) * 3.6 * 1.12), v => el.spd.textContent = v); put('gear', me.v < -.5 ? 'R' : me.gear, v => el.gear.textContent = v); const rp = Math.round(me.rpm * 200) / 200; put('rpm', rp, v => { el.rpm.setAttribute('stroke-dasharray', `${v * 100} 200`); el.needle.setAttribute('transform', `rotate(${140 + 260 * v} 200 200)`); });
  put('boost', Math.ceil(me.boost * 10 - .05), v => [...seg.children].forEach((s, i) => s.classList.toggle('on', i < v))); put('go', me.boosting, v => $('boost').classList.toggle('go', v)); [ais[1], ais[0], me].forEach((c, i) => dots[i].setAttribute('transform', `translate(${c.x.toFixed(1)} ${c.z.toFixed(1)})`));
  bankT -= dt; put('dr', (me.drift && me.score > 150) || bankT > 0, v => el.drift.classList.toggle('on', v)); if (me.drift) put('ds', Math.round(me.score / 10) * 10, v => el.ds.textContent = v.toLocaleString('en')); put('cut', cutT > 0, v => $('cut').classList.toggle('on', v)); msgT -= dt; if (msgT <= 0) put2(); }
const put2 = () => { if ($('msg').textContent) $('msg').textContent = ''; };

// ---------- 3D
const R = new Renderer(640, 360, 1, $('c'), { game: true, shadow: touch ? 1024 : 2048 });
G.uSun.value.set(-.3, .75, -.5).normalize(); for (const [k, v] of Object.entries({ uLit: '#b9b6ff', uShade: '#4a3f96', uFog: '#5a2f9c', uSkyRef: '#c08cff', uGroundRef: '#241a58', uRim: '#ff5fc0' })) G[k].value.copy(css(v)); G.uRimAmt.value = .5; G.uFogD.value.set(60, 560);
scene.add(sky({ top: '#0a0a35', mid: '#2b1a72', low: '#d04aa8', cl: '#a46bd8', cm: '#5b38a5', cd: '#2d1d70', disc: '#fff2d8', dir: new THREE.Vector3(.94, .30, .20), discR: .055, stars: 1, cloud: [.34, .9, .5, 0], seed: 6, az: 1 }));
const raceG = new THREE.Group(), cityG = new THREE.Group(); scene.add(raceG);
const texL = new THREE.TextureLoader(), tex = (u) => texL.loadAsync(u).then(t => { t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t; });
async function loadCar(key, flame) {
  const [g, a, b] = await Promise.all([new GLTFLoader().loadAsync(`./models/${key}.mesh.glb`), tex(`./models/textures/${key}_livery.png`), tex(`./models/textures/${key}_glow.png`)]), root = new THREE.Group(), turn = new THREE.Group(), body = new THREE.Group(), o = g.scene, cache = {}, w = {}; let liv;
  o.traverse(m => { if (!m.isMesh) return; const n = m.material.name; m.material = cache[n] ||= (() => { const hex = '#' + m.material.color.clone().convertLinearToSRGB().getHexString(THREE.LinearSRGBColorSpace); if (n === 'Livery') return liv = mat('#fff', { map: a, mask: b, cut: 0, emit: 1, def: ['LIVERY'] }); if (n === 'Glass') return mat('#000', { def: ['GLASS'], noShadow: 1, ink: 0 }); if (n === 'Lamp') return mat(hex, { emit: 1 }); return mat(hex, { def: /Paint|Rim|Metal|disc/.test(n) ? ['GLOSS'] : [] }); })(); if (n === 'Glass') m.renderOrder = 5; });
  turn.rotation.y = Math.PI / 2; root.add(turn); turn.add(body); const top = []; o.traverse(m => { if (['Body', 'Interior', 'Glass'].includes(m.name)) top.push(m); if (/^(Steer|Hub|Wheel)_/.test(m.name)) w[m.name] = m; }); const steer = Object.values(w).filter(m => /^(Steer|Hub)/.test(m.name)); body.add(...top); turn.add(...steer);
  const fl = []; for (const x of [-.5, .5]) for (const [r, l, c] of [[.12, .95, flame], [.065, .6, '#ffffff']]) { const f = new THREE.Mesh(new THREE.ConeGeometry(r, l, 12).rotateX(-Math.PI / 2).translate(0, 0, -l / 2), mat(c, { emit: 1, noShadow: 1, ink: 0 })); f.position.set(x * (key === 'mame' ? .95 : 1), .27, key === 'mame' ? -1.94 : -2.26); f.visible = false; body.add(f); fl.push(f); } scene.add(root); return { root, body, w, liv, fl };
}
function pose(v, c, t) { v.root.position.set(c.x, c.y, c.z); v.root.rotation.y = c.h; v.body.rotation.set(-c.pitch, 0, c.roll); v.body.position.y = Math.sin(t * 31 + c.idx) * .003 * clamp(c.v / 40, 0, 1); for (const k of ['FL', 'FR', 'RL', 'RR']) v.w['Wheel_' + k].rotation.x = c.spin; const s = c.drift ? c.slip * .9 : 0, a = clamp(-c.steer * .42 * (c.drift ? .35 : 1) - s, -.6, .6); v.w.Steer_FL.rotation.y = v.w.Steer_FR.rotation.y = a; v.liv.uniforms.uEmit.value = c.brk ? 1.25 : .8; v.fl.forEach((f, i) => { f.visible = c.boosting; f.scale.set(1, 1, .8 + .5 * Math.sin(t * 60 + i) ** 2); }); }
// Smoke puffs swell then shrink away: no transparency, so they keep their ink outline.
const pool = (geo, m, n) => { const im = new THREE.InstancedMesh(geo, m, n); im.frustumCulled = false; im.count = n; const p = [...Array(n)].map(() => ({ l: 0 })), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), Pp = new THREE.Vector3(); let i = 0; scene.add(im); return { add(o) { p[i] = o; o.t = o.l; i = (i + 1) % n; }, tick(dt, f) { p.forEach((q, j) => { if (q.l > 0) { q.l -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; f(q, dt); E.set(q.a, q.a * 1.7, 0); M.compose(Pp.set(q.x, q.y, q.z), Q.setFromEuler(E), S.setScalar(Math.max(1e-4, q.s))); } else M.makeScale(0, 0, 0); im.setMatrixAt(j, M); }); im.instanceMatrix.needsUpdate = true; } }; };
const puffG = new THREE.IcosahedronGeometry(1, 4); { const a = puffG.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + .10 * (Math.abs(Math.sin(x * 4 + 1)) + Math.abs(Math.sin(y * 5)) + Math.abs(Math.sin(z * 4.5 + 2))); a.setXYZ(i, x * k, y * k * .85, z * k); } }
const smoke = pool(puffG, mat('#ffd3f2', { soft: .05, noShadow: 1, emit: .3 }), 90), sparks = pool(new THREE.BoxGeometry(1, .25, .25), mat('#ffd36b', { emit: 1, ink: 0, noShadow: 1 }), 50); let puffT = 0;
function fx(dt) {
  puffT -= dt; if (puffT <= 0) { puffT = .03; for (const c of cars) if (c.drift && Math.abs(c.slip) > .1 && c.v > 12) for (const s of [-1, 1]) { const f = [Math.cos(c.h), -Math.sin(c.h)], x = c.x - f[0] * 1.35 + f[1] * -s * .8, z = c.z - f[1] * 1.35 + f[0] * s * .8; smoke.add({ x, y: .2, z, vx: f[0] * c.v * .4 + (Math.random() - .5) * 2, vy: .9 + Math.random(), vz: f[1] * c.v * .4 + (Math.random() - .5) * 2, s: .1, m: .5 + Math.random() * .55, a: Math.random() * 6, l: .85 }); } }
  smoke.tick(dt, q => { const u = 1 - q.l / q.t; q.s = q.m * Math.sin(Math.min(1, u * 1.15 + .12) * Math.PI) ** .7 * clamp((Math.hypot(q.x - cam.position.x, q.z - cam.position.z) - 3.6) / 3, 0, 1) || 0; }); sparks.tick(dt, (q, d) => { q.vy -= 14 * d; if (q.y < .05) q.vy = Math.abs(q.vy) * .4; q.s = .16 * q.l / q.t; });
}
let camYaw = 0, fov = 60, blur = 0; const look = new THREE.Vector3();
function camera(dt, t) {
  if (st === 'title') { const a = t * .16 + 2.3; cam.position.set(me.x + Math.cos(me.h + a) * 6.4, 1.5 + Math.sin(t * .2) * .5, me.z - Math.sin(me.h + a) * 6.4); look.set(me.x, .75, me.z); cam.up.set(0, 1, 0); cam.fov = 48; cam.lookAt(look); cam.setViewOffset(1000, 1000, touch ? 0 : -170, 0, 1000, 1000); cam.updateProjectionMatrix(); return; }
  cam.clearViewOffset(); const want = me.v > 3 ? me.va + me.slip * .35 : me.h; if (!camInit) { camYaw = want; camInit = true; fov = 60; } camYaw += wrap(want - camYaw) * ease(st === 'end' ? 2 : 7, dt); const sp = clamp(me.v / 78, 0, 1.1); fov = lerp(fov, 57 + sp * 13 + (me.boosting ? 9 : 0), ease(4, dt)); shake = Math.max(0, shake - dt * 2.2); const sh = calm ? 0 : shake * .16 + (me.boosting ? .018 : 0), f = [Math.cos(camYaw), -Math.sin(camYaw)]; let D = 6.1 + sp * .7 - (me.boosting ? .4 : 0);
  if (mode === 'roam') { let k = 1.5; while (k < D && !C.blocked(me.x - f[0] * k, me.z - f[1] * k, .35)) k += .25; camD = k < camD ? k : lerp(camD, k, ease(4, dt)); D = Math.min(D, Math.max(2.6, camD)); } // keep the camera out of buildings

  cam.position.set(me.x - f[0] * D + (Math.random() - .5) * sh, 2.25 + (Math.random() - .5) * sh, me.z - f[1] * D); look.set(me.x + f[0] * 9, 1.15, me.z + f[1] * 9); cam.fov = fov * (cam.aspect < 1 ? 1.25 : 1); cam.lookAt(look); cam.rotateZ(calm ? 0 : clamp(me.slip * -.09, -.05, .05)); cam.updateProjectionMatrix();
}
let camD = 6, views = null, road, scale = touch ? .7 : 1, ft = 16, ftN = 0; const size = () => { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5) * scale, k = Math.min(1, 2560 / (w * d)); cam.aspect = w / h; cam.updateProjectionMatrix(); R.resize(w * d * k, h * d * k, clamp(1.1 * h * d * k / 1080 * 1.2, .8, 2)); }; addEventListener('resize', size);
function draw(dt, t) {
  for (const e of events.splice(0)) { if (e[0] === 'hit' && e[2] === me && st !== 'title') { shake = Math.min(1, shake + e[1] / 14); snd.thud(e[1] / 14); const wall = e.length > 3, s = wall ? 1 : Math.sign(me.d), q = wall ? { tx: -e[4], tz: e[3] } : T.S[me.idx], sl = wall ? .15 : .6; for (let i = 0; i < 14; i++) sparks.add({ x: me.x - q.tz * s * .95, y: .5, z: me.z + q.tx * s * .95, vx: q.tx * me.v * sl + (Math.random() - .5) * 8, vy: Math.random() * 6, vz: q.tz * me.v * sl + (Math.random() - .5) * 8, s: .16, a: Math.random() * 6, l: .3 + Math.random() * .4 }); } if (e[0] === 'bank') { bankT = 1; if (playing()) snd.ping(1320, .15, .3); if (st === 'roam' && e[1] > bestDrift) { bestDrift = Math.round(e[1] / 10) * 10; store.set('drift', bestDrift); if (e[1] > 1500) say('Best drift yet', 1.1); } } }
  cars.forEach(c => pose(views[c.key], c, t)); if (mode === 'roam') city.sync(t, found); fx(dt); camera(dt, t); hud(dt); blur = lerp(blur, calm || st === 'title' ? 0 : clamp((me.v - 25) / 60, 0, .6) + (me.boosting ? .45 : 0), ease(5, dt)); G.uTime.value = t;
  snd.update({ live: playing() || st === 'count' || st === 'end', pitch: me.sp.pitch, rpm: me.rpm, thr: me.thr, v: clamp(me.v / 78, 0, 1), skid: me.drift ? clamp(Math.abs(me.slip) * 3, 0, 1) : 0, boost: me.boosting });
  const f = new THREE.Vector3(me.x + Math.cos(me.h) * 8, 0, me.z - Math.sin(me.h) * 8); R.render(scene, cam, { shadowR: 24, focus: f, wet: mode === 'roam' ? city.road : road, post: { uBlur: blur, uFocus: new THREE.Vector2(.5, .5), uBloom: .32, uVig: .5 } });
}
let last = 0, acc = 0; function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (document.hidden) return; const dt = Math.min(.05, raw || .016); if (st !== 'pause') { acc += dt; while (acc >= 1 / 120) { simulate(1 / 120); acc -= 1 / 120; } } if (window.game.manual) return; draw(st === 'pause' ? 0 : dt, now / 1000);
  // adaptive resolution: hold about 55 fps
  if (raw < .25 && st !== 'pause') { ft = lerp(ft, raw * 1000, .06); if (++ftN > 50) { const s = ft > 21 ? scale * .86 : ft < 17.6 && scale < 1 ? scale * 1.05 : scale; if (Math.abs(s - scale) > .001) { scale = clamp(s, .42, 1); size(); } ftN = 0; } }
}
window.game = { T, snd, roam, home, CARS, get C() { return C; }, get found() { return found; }, get mode() { return mode; }, swap, simulate, draw, get me() { return me; }, get cars() { return cars; }, get st() { return st; }, opt, applyOpts, an, input, set auto(v) { auto = v; }, pilot, get clock() { return clock; }, get laps() { return laps; }, begin, keys, posOf, R, TUNE, set st(v) { st = v; } };
applyOpts(); reset(); carCard(); dotColours(); snd.load(); (async () => {
  const b = $('go'), fail = m => { b.textContent = m; }; try { if (!R.r.getContext().getExtension('EXT_color_buffer_float') && !R.r.getContext().getExtension('EXT_color_buffer_half_float')) return fail('This device cannot run the 3D view');
    await Promise.race([Promise.all(['40px "Dela Gothic One"', 'italic 800 40px "Barlow Condensed"'].map(f => document.fonts.load(f, 'GROOVELINE疾走夜行電脳湾岸線無限音速ドリフトラーメンカオケ居酒屋喫茶溝麺酒グルヴ幽霊環状中央港町'))), new Promise(r => setTimeout(r, 4000))]).catch(() => { });
    let n = 0; const step = p => p.then(v => { n++; b.textContent = `Loading ${Math.round(n / 3 * 100)}%`; return v; }); const [h, y, m] = await Promise.all([step(loadCar('hayate', '#35c8ff')), step(loadCar('yurei', '#22e6d6')), step(loadCar('mame', '#ff8a2b'))]); views = { hayate: h, yurei: y, mame: m }; road = buildWorld(T, raceG).road; me.v = 30; ais.forEach(c => c.v = 30); size(); b.textContent = 'Race'; b.disabled = $('roam').disabled = $('car').disabled = false; b.focus(); window.game.ready = true; requestAnimationFrame(t => { last = t; frame(t); });
  } catch (e) { console.error(e); fail('Could not load. Reload to retry'); } })();
