// Everything that is said out loud: the story, the phone, the police radio, and what people shout in the street.
// The recordings are in voices/. voices/index.js says where each line is, how long it is and how the mouth moves. make/voices.py writes both.
import INDEX from './voices/index.js';
import { clamp, pick, rnd } from './man.js';
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', NUM = Object.fromEntries([...ABC].map((c, i) => [c, i])), KEEP = 48;
const WHO = { kaz: 'Kaz', mika: 'Mika', ox: 'Ox', toma: 'Toma', crowe: 'Crowe', hale: 'Hale', vance: 'Vance', ren: 'Ren', doc: 'Doc', guard: 'Guard' }, CAST = { cop: ['cop1', 'cop2', 'cop3'], gang: ['gang1', 'gang2', 'gang3'], m: ['m1', 'm2', 'm3'], f: ['f1', 'f2', 'f3'] };
// jaw, lips wide, lips round, each 0 to 1. One letter in the index is a twentieth of a second: 8 steps of open, 8 steps from round to wide. It looks ahead a little, because faces follow softly
export function mouth(L, t) { const x = (t + .04) * 20, i = Math.floor(x), f = x - i, a = NUM[L[i]] ?? 3, b = NUM[L[i + 1]] ?? 3, j = ((a >> 3) * (1 - f) + (b >> 3) * f) / 7, s = ((a & 7) * (1 - f) + (b & 7) * f) / 3.5 - 1; return [j * .92, Math.max(0, s) * .8, Math.max(0, -s) * .62]; }
// one line on its way out of somebody's mouth. It keeps time by the sound itself, or by the game when there is no sound
class Talk {
  constructor(V, k, o) { Object.assign(this, { V, k, o, t: 0, len: k.len, wait: 0, on: false, done: false }); this.mouth = () => this.lips(); if (o.man) o.man.voice = this.mouth; V.ready(k); }
  get left() { return this.len - this.t; }
  step(dt) {
    const V = this.V, c = V.c; if (this.done) return; if (!this.on) { const live = c && c.state === 'running' && !this.k.bad; if (live && !this.k.buf && (this.wait += dt) < 1.6) return; this.on = true; if (live && this.k.buf) this.play(); }
    if (this.src && c.state === 'running') this.t = c.currentTime - this.at; else this.t += dt; if (this.t >= this.len) return this.end(); if (this.g && (this.o.man || this.o.at) && !this.o.near) this.place();
  }
  play() { const c = this.V.c, V = this.V, o = this.o, s = this.src = c.createBufferSource(), g = this.g = c.createGain(), p = this.p = c.createStereoPanner?.(); s.buffer = this.k.buf; g.gain.value = o.v ?? 1; s.connect(g); let e = g; if (p) { g.connect(p); e = p; } e.connect(V.way(o.way)); if (!o.way) { const r = V.C?.place ? V.room : V.street; if (r) { const w = this.w = c.createGain(); w.gain.value = V.C?.place ? .22 : o.near ? .04 : .16; e.connect(w); w.connect(r); } } if ((o.man || o.at) && !o.near) this.place(1); s.start(0, Math.min(this.t, this.k.len)); this.at = c.currentTime - this.t; if (o.way === 'radio') V.crackle(this.len - this.t); }
  // how loud and from which side, for people who stand somewhere
  place(now) { const q = this.o.at?.() || this.o.man, C = this.V.C, e = C.G.cam.position, dx = q.x - e.x, dy = -q.z + e.z, D = Math.hypot(dx, dy, (q.y || 0) + 1.5 - e.y), a = C.car ? C.G.C.a : C.V.a, v = (this.o.v ?? 1) / (1 + (D / (this.o.way === 'mega' ? 26 : 9)) ** 2), n = clamp((dx * Math.sin(a) - dy * Math.cos(a)) / (Math.abs(D) + 3), -.75, .75), c = this.V.c; if (now) { this.g.gain.value = v; if (this.p) this.p.pan.value = n; } else { this.g.gain.setTargetAtTime(v, c.currentTime, .05); this.p?.pan.setTargetAtTime(n, c.currentTime, .05); } }
  hold() { if (this.src) { this.cut(.03); this.src = null; } this.on = false; this.wait = 0; }
  cut(t) { const c = this.V.c; try { this.g.gain.cancelScheduledValues(c.currentTime); this.g.gain.setTargetAtTime(0, c.currentTime, t / 3); this.src.stop(c.currentTime + t * 2); } catch { } }
  stop() { if (this.done) return; if (this.src) this.cut(.06); this.end(); }
  end() { this.done = true; const m = this.o.man; if (m && m.voice === this.mouth) m.voice = null; this.o.then?.(); }
  lips() { return !this.on || this.done ? null : mouth(this.k.lips, this.t); }
}
export class Voice {
  constructor(C) { this.C = C; this.packs = {}; this.clear(true); }
  get c() { return !this.silent && this.C.snd.c && this.C.snd.vox ? this.C.snd.c : null; }
  clear(fresh) { if (!fresh) for (const T of this.now) T.stop(); this.now = []; this.cool = {}; this.last = {}; this.soon = []; this.t = 0; this.gap = 0; this.tick = 0; this.low = 1; this.in = null; this.held = false; this.kept ||= []; }
  // ---------- finding and loading
  make(e) { return e.len ? e : { pack: e[0], from: e[1], n: e[2], len: e[3], lips: e[4] }; }
  clip(who, text) { const k = who + '|' + text, e = INDEX.lines[k]; return e ? INDEX.lines[k] = this.make(e) : null; }
  want(p) { return this.packs[p] ||= fetch(`./voices/${p}.mp3`).then(r => { if (!r.ok) throw Error(p); return r.arrayBuffer(); }).catch(e => { console.warn('Voices not loaded:', p); setTimeout(() => { delete this.packs[p]; }, 8000); throw e; }); }
  load(...l) { if (Object.keys(INDEX.lines).length) for (const p of l) this.want(p).catch(() => { }); }
  ready(k) { const c = this.c; if (!c || k.buf || k.wait) return; k.wait = this.want(k.pack).then(b => c.decodeAudioData(b.slice(k.from, k.from + k.n))).then(b => { k.buf = b; k.wait = null; this.kept.push(k); if (this.kept.length > KEEP) { const o = this.kept.shift(); if (o !== k && !this.now.some(T => T.k === o)) o.buf = null; else this.kept.push(o); } }).catch(() => { k.wait = null; k.bad = 1; setTimeout(() => { k.bad = 0; }, 9000); }); }
  // ---------- the ways a voice can reach you
  way(n) {
    const c = this.c, W = this.ways ||= {}; if (!this.room) { const make = (len, f) => { const b = c.createBuffer(2, Math.ceil(c.sampleRate * len), c.sampleRate); for (let k = 0; k < 2; k++) f(b.getChannelData(k), c.sampleRate); const v = c.createConvolver(); v.buffer = b; v.connect(this.C.snd.vox); return v; }; this.room = make(.42, (d, r) => { let l = 0; for (let i = 0; i < d.length; i++) { l += ((Math.random() * 2 - 1) - l) * .45; d[i] = i < r * .004 ? 0 : l * Math.exp(-i / r * 13); } }); this.street = make(1.3, (d, r) => { let l = 0; for (let i = 0; i < d.length; i++) { l += ((Math.random() * 2 - 1) - l) * .22; d[i] = i < r * .06 ? 0 : l * Math.exp(-i / r * 4.6) * .8; } for (const t of [.085, .142, .21]) for (let i = 0; i < 90; i++) d[Math.floor(t * r) + i] += (Math.random() * 2 - 1) * .5 * (1 - i / 90); }); }
    if (!n) return this.C.snd.vox; if (W[n]) return W[n]; const F = (type, f, q = .7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }, G = v => { const g = c.createGain(); g.gain.value = v; return g; }, dirt = k => { const s = c.createWaveShaper(), t = new Float32Array(257); for (let i = 0; i < 257; i++) t[i] = Math.tanh((i / 128 - 1) * k) / Math.tanh(k); s.curve = t; return s; }, line = l => { for (let i = 1; i < l.length; i++) l[i - 1].connect(l[i]); return l[0]; }, out = this.C.snd.vox;
    if (n === 'tape') return W[n] = line([F('highpass', 210), F('peaking', 900, .7), dirt(1.5), F('lowpass', 4300), F('lowpass', 5200), G(1), out]); if (n === 'phone') return W[n] = line([F('highpass', 330), F('highpass', 330), F('peaking', 1500, .8), dirt(1.8), F('lowpass', 3300), F('lowpass', 3600), G(.95), out]); if (n === 'radio') return W[n] = line([F('highpass', 520), F('highpass', 520), dirt(3.6), F('lowpass', 2700), F('lowpass', 2900), G(.42), out]); const e = c.createDelay(1), back = G(.32), a = line([F('highpass', 480), F('peaking', 1700, 1), dirt(3), F('lowpass', 3500), G(.7), out]), m = G(1); m.connect(a); e.delayTime.value = .19; m.connect(e); e.connect(back); back.connect(e); back.connect(a); return W[n] = m;
  }
  // the hiss and the click around a voice on the police radio
  crackle(len) { const c = this.c, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.C.snd.nb; s.loop = true; b.type = 'bandpass'; b.frequency.value = 1900; b.Q.value = .6; g.gain.setValueAtTime(.09, t); g.gain.setTargetAtTime(.014, t + .05, .03); g.gain.setValueAtTime(.014, t + len); g.gain.linearRampToValueAtTime(.08, t + len + .04); g.gain.linearRampToValueAtTime(0, t + len + .16); s.connect(b); b.connect(g); g.connect(this.C.snd.vox); s.start(t); s.stop(t + len + .2); }
  // ---------- saying things
  say(k, o = {}) { const T = new Talk(this, k, o); if (o.man) for (const q of this.now) if (q.o.man === o.man) q.stop(); this.now.push(T); this.log?.({ T, pack: k.pack, from: k.from, n: k.n, len: k.len, way: o.way, v: o.v }); return T; }
  cast(m) { if (WHO[m.kind]) return WHO[m.kind]; if (m.team === 'cop') return pick(CAST.cop); if (m.team === 'gang') return pick(CAST.gang); if (m.role === 'clerk' && m.place?.kind === 'mart') return 'Clerk'; return pick(CAST[m.kind[0]] || CAST.m); }
  // a short shout. now: more important than whatever else is being shouted. Returns nothing when this is not the moment
  bark(m, cue, o = {}) {
    const C = this.C, L = INDEX.cues[cue]; if (!L || C.scene?.talk || (this.cool[cue] || 0) > this.t) return null; const who = o.who || (m.vox ||= this.cast(m)), l = L[who]; if (!l || m && (m.hp <= 0 || m.gone)) return null; const line = C.hud.line || C.hud.queue.length; if (!o.now && (line || this.gap > 0 || this.now.filter(T => !T.o.line).length > 1) || line && m === C.me) return null;
    if (m && m !== C.me && Math.hypot(m.x - C.target.x, m.z - C.target.z) > (o.far || 34)) return null; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === this.last[cue]) i = (i + 1) % l.length; this.last[cue] = i; this.cool[cue] = this.t + (o.cool ?? 7); this.gap = .8; const k = l[i] = this.make(l[i]); return this.say(k, { man: m, near: m === C.me, v: .95, ...o });
  }
  later(t, f) { this.soon.push({ t, f }); }
  radio(cue, t = 1) { this.later(t, () => this.bark(null, cue, { who: 'Dispatch', way: 'radio', near: 1, now: !this.C.hud.line, cool: 4 })); }
  near(team, x, y, r, not) { let b = null, bd = r; for (const m of this.C.men) if (m.team === team && m.up && m !== not) { const d = Math.hypot(m.x - x, m.py - y); if (d < bd) { bd = d; b = m; } } return b; }
  // ---------- things that happen
  wanted(n, was, quiet) { if (n > was) this.radio('disp.' + n, was ? .8 : 1.4); else if (!n && was && !quiet) { this.radio('disp.0', .5); this.later(4.2, () => this.bark(this.C.me, 'kaz.lost')); } }
  fell(m, how) { if (m === this.C.me || m.team !== 'cop' && m.team !== 'gang') return; const T = m.team; if (Math.random() < .6) this.later(rnd(.4, .9), () => { const o = this.near(T, m.x, m.py, 24, m); if (o) this.bark(o, T + '.down', { cool: 14 }); }); }
  caught() { const m = this.near('cop', this.C.target.x, -this.C.target.z, 12); if (m) this.bark(m, 'cop.got', { now: 1 }); }
  taken(p) { this.bark(this.C.me, 'kaz.take', { cool: 40 }); this.later(1.1, () => this.bark(p, 'town.robbed', { now: 1, cool: 3 })); }
  shop(ok, price) { const C = this.C, p = C.place, cam = C.shops.open?.cam, m = p?.staff?.find(s => s.role === 'clerk' && s.up), mk = C.story.crew.mika; if (cam === 'shop' && m) { if (p.kind === 'guns') this.bark(m, ok ? 'ox.buy' : 'ox.poor', { near: 1, cool: 9 }); else if (ok) this.bark(m, 'clerk.buy', { near: 1, cool: 9 }); } else if (cam === 'tune' && ok && price && mk) this.bark(mk, 'mika.work', { near: 1, cool: 16 }); }
  // coming through a door
  enter(p) { const C = this.C, crew = C.story.crew, free = () => !C.scene && C.place === p && !C.hud.line && !C.hud.queue.length; if (p === C.garage) { const c = C.car, hurt = c?.own && c.hp < c.top * .45, m = crew.mika; if (m && !m.duck) this.later(.7, () => free() && this.bark(m, hurt ? 'mika.hurt' : 'mika.hello', { cool: 75, far: 22 })); return; } this.later(.8, () => { const m = p.staff?.find(s => s.role === 'clerk' && s.up); if (!m || !free() || C.armed || p.alarm > 0 || C.police.stars > 1) return; if (p.kind === 'guns') this.bark(m, 'ox.hello', { cool: 60 }); else if (p.kind === 'mart' && !C.jobs.closed(p)) this.bark(m, 'clerk.hello', { cool: 40 }); }); }
  // looks about now and then for a reason to say something
  look() {
    const C = this.C, me = C.me, P = C.police, T = C.target, ty = -T.z, hot = P.stars > 0; if (C.place !== this.in) { this.in = C.place; if (C.place) this.enter(C.place); } if (C.scene || C.over) return;
    if (hot) { if (P.seen && this.gone > 3) { const m = this.near('cop', T.x, ty, 32); if (m) this.bark(m, 'cop.see'); } else if (!P.seen && P.lost > 2.2 && !(this.gone > 2.2)) { const m = this.near('cop', T.x, ty, 34); if (m) this.bark(m, 'cop.lost', { cool: 16 }); } this.gone = P.seen ? 0 : P.lost; const u = C.inCar && P.seen && P.units.find(u => u.D < 21 && !u.block && !u.leave && u.crew && !u.car.wreck); if (u && Math.random() < .09) this.bark(null, 'cop.pull', { who: u.vox ||= pick(['cop1', 'cop3']), way: 'mega', at: () => u.car, v: .8, cool: 11 }); const H = P.heli; if (H.on && !H.leave && P.seen && Math.hypot(H.x - T.x, H.z - T.z) < 40 && Math.random() < .05) this.bark(null, 'heli', { who: 'Pilot', way: 'mega', at: () => H, v: .9, cool: 18 }); }
    for (const m of C.men) { if (!m.up || m === me) continue; const D = Math.hypot(m.x - T.x, m.z - T.z); if (D > 30) continue;
      if (m.team === 'cop') { if (hot && m.seen && !m.leave) { const a = m.mode === 'arrest', k = a ? 'cop.stop' : C.armed && Math.random() < .5 ? 'cop.armed' : 'cop.shoot'; if (!m.said || Math.random() < .05) { if (this.bark(m, k, { cool: m.said ? 7 : 2.5 })) m.said = 1; } } }
      else if (m.team === 'gang') { if (!m.calm && m.seen) { if (!m.said) { if (this.bark(m, m.mode === 'fist' ? 'gang.fist' : 'gang.see', { cool: 5 })) m.said = 1; else if (this.gap <= 0) m.said = 1; } else if (Math.random() < .04) this.bark(m, m.mode === 'fist' ? 'gang.fist' : 'gang.fight', { cool: 5 }); } }
      else if (m.team === 'town') { if (m === C.held && !m.begged) { m.begged = 1; this.bark(m, 'town.aim', { now: 1, cool: 2 }); } else if (m.fear > 0) continue; else if (!C.car && D < .8 && me.speed > 2.2) this.bark(m, 'town.bump', { cool: 4 }); else if (C.car && D < 5.5 && C.car.speed > 8 && Math.random() < .5) this.bark(m, 'town.road', { cool: 9 }); else if (!C.car && !hot && !C.armed && D < 2.4 && me.speed < 4 && Math.random() < .3) this.bark(m, 'town.hello', { cool: 24, v: .8 }); }
      else if (m === C.story.crew.toma && D < 3.2 && !C.car && !hot) this.bark(m, 'toma.hello', { cool: 95 }); }
    if (me.hp < 30 && me.hp > 0) { if (!this.sore) { this.sore = 1; this.bark(me, 'kaz.hurt', { cool: 20 }); } } else if (me.hp > 45) this.sore = 0;
  }
  // ---------- once a frame, and while the game stands still
  step(dt, only) {
    this.held = false; this.t += dt; this.gap -= dt; for (const T of this.now) T.step(dt); if (this.now.some(T => T.done)) this.now = this.now.filter(T => !T.done); if (!only) { for (const q of this.soon) q.t -= dt; const due = this.soon.filter(q => q.t <= 0); if (due.length) { this.soon = this.soon.filter(q => q.t > 0); for (const q of due) q.f(); } if ((this.tick -= dt) < 0) { this.tick = .3; this.look(); } }
    const s = this.C.snd, on = this.now.some(T => T.on && T.o.line) ? .42 : this.now.some(T => T.on && T.o.near) ? .7 : 1; if (s.duck && on !== this.low) { this.low = on; s.duck.gain.setTargetAtTime(on, s.c.currentTime, on < 1 ? .06 : .35); }
  }
  hold() { if (this.held) return; this.held = true; for (const T of this.now) T.hold(); }
}
