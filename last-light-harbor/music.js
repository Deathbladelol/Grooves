// Generated soundtrack for Last Light Harbor, played live with WebAudio.
// Four themes that crossfade: day (calm island tune), night (tense, low and sparse),
// casino (swinging lounge jazz) and rally (fast chiptune racing music).
(() => {
  let ac = null, master = null, noise = null, timer = 0, want = null, on = true, vol = 1;
  try { on = localStorage.getItem('llh-music') !== 'off'; } catch (e) {}
  const live = {}; // theme name -> running player
  const mtof = m => 440 * 2 ** ((m - 69) / 12);
  const rnd = a => a[Math.random() * a.length | 0];

  // ---------- instruments ----------
  function tone(bus, t, m, dur, { type = 'triangle', v = .1, a = .005, r = null, cut = 0, det = 0 } = {}) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = mtof(m); if (det) o.detune.value = det;
    let node = o; if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); node = f; }
    const rel = r ?? dur; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + a + rel);
    node.connect(g).connect(bus); o.start(t); o.stop(t + a + rel + .05);
  }
  function hit(bus, t, { v = .05, hp = 6000, bp = 0, dur = .05 } = {}) {
    const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noise;
    f.type = bp ? 'bandpass' : 'highpass'; f.frequency.value = bp || hp; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  function kick(bus, t, v = .35, f0 = 120) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(38, t + .14);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + .3); o.connect(g).connect(bus); o.start(t); o.stop(t + .32);
  }
  const chord = (bus, t, notes, dur, opt) => notes.forEach((n, i) => tone(bus, t, n, dur, { ...opt, det: (i % 2 ? 6 : -6) }));

  // ---------- themes: fn(step, time, state) on a 16th-note grid ----------
  const THEMES = {
    day: { bpm: 92, vol: .5, echo: .3, fn(s, t, st) {
      const bar = s >> 4 & 15, i = s & 15, prog = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]], c = prog[(bar >> 1) % 4], sd = 60 / 92 / 4;
      if (i === 0 && bar % 2 === 0) chord(st.bus, t, c.map(n => n + 12), sd * 32, { type: 'sine', v: .045, a: .6, r: sd * 30 });
      if (i === 0 || i === 10) tone(st.bus, t, c[0] - 12, sd * 5, { type: 'triangle', v: .16, r: sd * 6 });
      if (i === 6) tone(st.bus, t, c[2] - 12, sd * 3, { type: 'triangle', v: .11, r: sd * 3 });
      if (i % 4 === 2) hit(st.bus, t, { v: .018, hp: 7000, dur: .04 });
      // melody: two-bar phrases over the C major pentatonic, repeated once then varied
      if (i === 0 && bar % 4 === 0) st.phrase = Array.from({ length: 32 }, (_, k) => k % 2 ? null : Math.random() < .55 ? rnd([60, 62, 64, 67, 69, 72, 74, 76]) : null);
      const n = st.phrase && st.phrase[(bar % 2) * 16 + i]; if (n) tone(st.bus, t, n + 12, sd * 2, { type: 'triangle', v: .07, a: .004, r: sd * 5 });
    } },
    night: { bpm: 66, vol: .55, echo: .45, fn(s, t, st) {
      const bar = s >> 4 & 15, i = s & 15, prog = [[38, 41, 45], [34, 38, 41], [31, 34, 38], [33, 37, 40]], c = prog[(bar >> 1) % 4], sd = 60 / 66 / 4;
      if (i === 0 && bar % 2 === 0) { chord(st.bus, t, [c[0] - 12, c[0]], sd * 32, { type: 'sawtooth', v: .05, a: 1.2, r: sd * 32, cut: 380 }); chord(st.bus, t, c.map(n => n + 12), sd * 32, { type: 'sine', v: .025, a: 2, r: sd * 30 }); }
      if (i === 0) kick(st.bus, t, .3, 80); if (i === 3) kick(st.bus, t, .18, 70); // heartbeat
      if (i % 2 === 0 && Math.random() < .14) tone(st.bus, t, rnd([74, 77, 79, 81, 82, 86, 80]), sd * 2, { type: 'sine', v: .05, a: .01, r: sd * 14 });
      if (i === 12 && Math.random() < .35) hit(st.bus, t, { v: .03, bp: 900, dur: .5 });
    } },
    casino: { bpm: 108, vol: .5, echo: .15, swing: .33, fn(s, t, st) {
      const bar = s >> 4 & 15, i = s & 15, sd = 60 / 108 / 4;
      const P = [[[43, 58, 62, 65], [43, 46, 50, 53]], [[36, 58, 64, 67], [36, 40, 43, 46]], [[41, 57, 60, 64], [41, 45, 48, 52]], [[38, 54, 60, 64], [38, 42, 45, 48]]], [vc, bs] = P[bar % 4];
      if (i % 4 === 0) { const k = i / 4; tone(st.bus, t, k === 3 ? bs[0] + rnd([-1, 1, 2]) : bs[[0, 2, 1, 3][k]] - 12, sd * 3, { type: 'triangle', v: .16, r: sd * 4, cut: 900 }); } // walking bass
      if (i === 4 || i === 14) chord(st.bus, t, vc.slice(1), sd * 3, { type: 'sine', v: .04, a: .01, r: sd * 6 });
      if (i % 4 === 0 || i % 4 === 2) hit(st.bus, t, { v: i % 8 === 4 ? .035 : .014, hp: 5000, dur: i % 8 === 4 ? .12 : .05 });
      if (i % 2 === 0 && Math.random() < .3) tone(st.bus, t, rnd(vc.slice(1)) + 12, sd * 2, { type: 'sine', v: .05, a: .003, r: sd * 6 }); // vibraphone
    } },
    boss: { bpm: 132, vol: .5, echo: .2, fn(s, t, st) {
      const bar = s >> 4 & 15, i = s & 15, sd = 60 / 132 / 4, root = [40, 40, 36, 38][bar % 4];
      if (i % 4 === 0 || i === 14) kick(st.bus, t, .42, 110); if (i === 4 || i === 12) hit(st.bus, t, { v: .08, bp: 1400, dur: .14 });
      if (i % 2 === 0) tone(st.bus, t, root - 12 + (i % 8 === 6 ? 7 : 0), sd * 1.8, { type: 'sawtooth', v: .07, r: sd * 1.6, cut: 700 }); // driving ostinato
      if (i === 0 && bar % 2 === 0) chord(st.bus, t, [root + 12, root + 15, root + 19], sd * 8, { type: 'sawtooth', v: .03, a: .01, r: sd * 6, cut: 1600 }); // brass stab
      if (i === 8 && bar % 2 === 1) chord(st.bus, t, [root + 10, root + 14, root + 17], sd * 4, { type: 'sawtooth', v: .03, a: .01, r: sd * 4, cut: 1600 });
      const lead = [64, null, 67, null, 71, 69, null, 67, 66, null, 64, null, 62, null, 64, null];
      if (bar % 8 >= 4 && lead[i]) tone(st.bus, t, lead[i] + (root - 40), sd * 1.5, { type: 'square', v: .03, r: sd * 2, cut: 2600 });
    } },
    victory: { bpm: 100, vol: .5, echo: .35, fn(s, t, st) {
      const bar = s >> 4 & 15, i = s & 15, prog = [[48, 52, 55, 60], [53, 57, 60, 65], [55, 59, 62, 67], [48, 52, 55, 64]], c = prog[bar % 4], sd = 60 / 100 / 4;
      if (i === 0) chord(st.bus, t, c, sd * 16, { type: 'sine', v: .05, a: .2, r: sd * 15 });
      if (i % 4 === 0) tone(st.bus, t, c[0] - 12, sd * 3, { type: 'triangle', v: .14, r: sd * 4 });
      const mel = [72, null, 76, null, 79, null, 76, 77, 79, null, 84, null, 83, null, 79, null];
      if (mel[i]) tone(st.bus, t, mel[i] + [0, 5, 7, 0][bar % 4] * (bar % 2), sd * 2, { type: 'triangle', v: .07, r: sd * 4 });
      if (i % 2 === 0) hit(st.bus, t, { v: .015, hp: 8000, dur: .04 });
    } },
    rally: { bpm: 152, vol: .32, echo: 0, fn(s, t, st) {
      const bar = s >> 4 & 15, i = s & 15, prog = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], c = prog[bar % 4], sd = 60 / 152 / 4;
      if (i % 4 === 0) kick(st.bus, t, .4); if (i === 4 || i === 12) hit(st.bus, t, { v: .09, bp: 1800, dur: .12 }); if (i % 2 === 0) hit(st.bus, t, { v: .025, hp: 8000, dur: .03 });
      if (i % 2 === 0) tone(st.bus, t, c[0] - 24 + (i % 4 === 2 ? 12 : 0), sd * 1.6, { type: 'square', v: .05, r: sd * 1.8, cut: 1400 });
      const arp = [0, 1, 2, 1, 0, 2, 1, 2]; tone(st.bus, t, c[arp[i % 8]] + 12 + (bar % 8 >= 4 && i >= 8 ? 12 : 0), sd, { type: 'square', v: .022, r: sd * .9, cut: 3200 });
      const lead = [76, null, 74, 72, null, 72, 74, null, 76, 79, null, 76, 74, null, 72, null];
      if (bar % 8 >= 4 && lead[i]) tone(st.bus, t, lead[i] + (bar % 2 ? -3 : 0), sd * 1.5, { type: 'square', v: .03, r: sd * 1.6, cut: 4000 });
    } },
  };

  function player(name) {
    const th = THEMES[name], bus = ac.createGain(); bus.gain.value = 0; bus.connect(master);
    if (th.echo) { const d = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(); d.delayTime.value = 60 / th.bpm * .75; fb.gain.value = th.echo; wet.gain.value = .35; bus.connect(d); d.connect(fb).connect(d); d.connect(wet).connect(master); }
    return { name, th, bus, step: 0, next: ac.currentTime + .08, alive: true };
  }
  function tick() {
    if (!ac) return; const now = ac.currentTime;
    for (const k in live) { const p = live[k], sd = 60 / p.th.bpm / 4;
      if (!p.alive && now > p.dieAt) { p.bus.disconnect(); delete live[k]; continue; }
      if (p.next < now - .5) p.next = now + .05; // tab was asleep: skip ahead, never burst
      while (p.next < now + .3) { let t = p.next; if (p.th.swing && p.step % 4 === 2) t += p.th.swing * sd; try { p.th.fn(p.step, t, p); } catch (e) {} p.next += sd; p.step++; } }
  }
  function apply(fade = 2) {
    if (!ac) return; const now = ac.currentTime;
    for (const k in live) { const p = live[k]; if (k !== want && p.alive) { p.alive = false; p.dieAt = now + fade + .2; p.bus.gain.cancelScheduledValues(now); p.bus.gain.setValueAtTime(p.bus.gain.value, now); p.bus.gain.linearRampToValueAtTime(0, now + fade); } }
    if (want && on) { let p = live[want]; if (!p || !p.alive) { if (p) { p.bus.disconnect(); } p = live[want] = player(want); }
      p.bus.gain.cancelScheduledValues(now); p.bus.gain.setValueAtTime(p.bus.gain.value, now); p.bus.gain.linearRampToValueAtTime(p.th.vol, now + fade); }
  }
  window.Music = {
    // call from a user gesture with the game's AudioContext
    init(ctx) { if (ac || !ctx) return; ac = ctx; master = ac.createGain(); master.gain.value = vol; master.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      timer = setInterval(tick, 60); apply(1); },
    play(name, fade) { if (name === want) return; want = name; apply(fade); },
    get theme() { return want; },
    get enabled() { return on; },
    set enabled(v) { on = !!v; try { localStorage.setItem('llh-music', on ? 'on' : 'off'); } catch (e) {} if (!on) { const w = want; want = null; apply(.4); want = w; } else apply(1); },
    // test helper: render a theme offline and report its loudness and a WAV-ready buffer
    async _render(name, sec = 8) {
      const keep = [ac, master, noise]; const oc = new OfflineAudioContext(2, 44100 * sec, 44100);
      ac = oc; master = oc.createGain(); master.connect(oc.destination); noise = oc.createBuffer(1, oc.sampleRate, oc.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const p = player(name); p.bus.gain.value = p.th.vol; p.next = 0; const sd = 60 / p.th.bpm / 4;
      while (p.next < sec) { let t = p.next; if (p.th.swing && p.step % 4 === 2) t += p.th.swing * sd; p.th.fn(p.step, t, p); p.next += sd; p.step++; }
      const buf = await oc.startRendering(); [ac, master, noise] = keep;
      const x = buf.getChannelData(0); let pk = 0, ss = 0; for (const v of x) { pk = Math.max(pk, Math.abs(v)); ss += v * v; }
      return { peak: +pk.toFixed(3), rms: +Math.sqrt(ss / x.length).toFixed(4), data: Array.from(x.filter((_, i) => i % 2 === 0)) };
    },
    set volume(v) { vol = v; if (master) master.gain.setTargetAtTime(v, ac.currentTime, .1); },
  };
})();
