// All sound is synthesised with WebAudio: no audio files needed.
export class Audio {
  constructor() { this.ctx = null; this.muted = false; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
    // shared noise buffer
    const len = c.sampleRate * 2; const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    this.brown = buf;
    const wb = c.createBuffer(1, len, c.sampleRate); const wd = wb.getChannelData(0); for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;
    this.white = wb;
    // room tone + PC fan + mains hum
    this.room = this.loop(this.brown, 0.18, { type: 'lowpass', f: 400 });
    this.fan = this.loop(this.white, 0.012, { type: 'bandpass', f: 900, q: 0.6 });
    this.hum = this.osc('sine', 50, 0.012);
    // visitor drone (silent until used)
    this.droneGain = c.createGain(); this.droneGain.gain.value = 0; this.droneGain.connect(this.master);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; lp.connect(this.droneGain);
    [55, 55.7, 82.4, 110.9].forEach(f => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = c.createGain(); g.gain.value = 0.12; o.connect(g).connect(lp); o.start(); });
  }
  loop(buffer, gain, filt) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = buffer; s.loop = true;
    const f = c.createBiquadFilter(); f.type = filt.type; f.frequency.value = filt.f; if (filt.q) f.Q.value = filt.q;
    const g = c.createGain(); g.gain.value = gain; s.connect(f).connect(g).connect(this.master); s.start();
    return { src: s, gain: g, filter: f };
  }
  osc(type, f, gain) {
    const c = this.ctx; const o = c.createOscillator(); o.type = type; o.frequency.value = f;
    const g = c.createGain(); g.gain.value = gain; o.connect(g).connect(this.master); o.start(); return { osc: o, gain: g };
  }
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  burst(when, { gain = 0.5, f = 200, q = 1, type = 'lowpass', dur = 0.15, buffer } = {}) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = buffer || this.white;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = c.createGain(); s.connect(fl).connect(g).connect(this.master);
    this.env(g, when, 0.004, gain, dur); s.start(when, Math.random()); s.stop(when + dur + 0.1);
  }
  thump(when, f = 90, gain = 0.8, dur = 0.25) {
    const c = this.ctx; const o = c.createOscillator(); o.frequency.setValueAtTime(f * 1.6, when); o.frequency.exponentialRampToValueAtTime(f, when + 0.05);
    const g = c.createGain(); o.connect(g).connect(this.master); this.env(g, when, 0.003, gain, dur); o.start(when); o.stop(when + dur + 0.1);
  }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  ok() { return !!this.ctx && !this.muted; }

  knock(count = 3, muffled = false, gap = 0.42) {
    if (!this.ok()) return; const t = this.now + 0.05;
    for (let i = 0; i < count; i++) {
      const w = t + i * gap + (Math.random() - 0.5) * 0.04;
      this.thump(w, muffled ? 70 : 95, muffled ? 0.25 : 0.9, 0.22);
      this.burst(w, { gain: muffled ? 0.08 : 0.4, f: muffled ? 500 : 1400, dur: 0.08 });
    }
  }
  phoneBuzz(times = 2) {
    if (!this.ok()) return; const c = this.ctx; const t = this.now + 0.05;
    for (let i = 0; i < times; i++) {
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = 160;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
      const g = c.createGain(); o.connect(f).connect(g).connect(this.master);
      const w = t + i * 0.9; g.gain.setValueAtTime(0, w); g.gain.linearRampToValueAtTime(0.12, w + 0.02); g.gain.setValueAtTime(0.12, w + 0.45); g.gain.linearRampToValueAtTime(0, w + 0.5);
      o.start(w); o.stop(w + 0.55);
    }
  }
  ring(seconds = 4) { // ringtone
    if (!this.ok()) return; const c = this.ctx; const t = this.now + 0.05;
    for (let i = 0; i < seconds * 2; i++) {
      [880, 1320].forEach((f, j) => { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const g = c.createGain(); o.connect(g).connect(this.master); this.env(g, t + i * 0.5 + j * 0.12, 0.01, 0.06, 0.18); o.start(t + i * 0.5 + j * 0.12); o.stop(t + i * 0.5 + j * 0.12 + 0.3); });
    }
  }
  click() { if (!this.ok()) return; const t = this.now; this.burst(t, { gain: 0.35, f: 3000, type: 'highpass', dur: 0.03 }); this.thump(t, 300, 0.15, 0.04); }
  blip(hi = false) { if (!this.ok()) return; const c = this.ctx, t = this.now; const o = c.createOscillator(); o.type = 'square'; o.frequency.value = hi ? 1320 : 660; const g = c.createGain(); o.connect(g).connect(this.master); this.env(g, t, 0.003, 0.04, 0.06); o.start(t); o.stop(t + 0.1); }
  creak(dur = 2.5) {
    if (!this.ok()) return; const c = this.ctx, t = this.now;
    const s = c.createBufferSource(); s.buffer = this.white; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 30;
    f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(520, t + dur * 0.4); f.frequency.linearRampToValueAtTime(260, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.6, t + 0.3); g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(f).connect(g).connect(this.master); s.start(t); s.stop(t + dur);
  }
  footsteps(n = 4, start = 0.6, gap = 0.7, getCloser = true) {
    if (!this.ok()) return; const t = this.now;
    for (let i = 0; i < n; i++) { const k = getCloser ? (i + 1) / n : 1 - i / n; this.thump(t + start + i * gap, 60, 0.15 + 0.5 * k, 0.18); this.burst(t + start + i * gap, { gain: 0.05 + 0.1 * k, f: 300, dur: 0.1, buffer: this.brown }); }
  }
  tap(n = 3) { if (!this.ok()) return; const t = this.now; for (let i = 0; i < n; i++) this.burst(t + i * 0.25 + Math.random() * 0.05, { gain: 0.5, f: 2500, q: 4, type: 'bandpass', dur: 0.03 }); }
  stinger() {
    if (!this.ok()) return; const c = this.ctx, t = this.now;
    [61.7, 65.4, 92.5, 98, 138.6].forEach(f => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(200, t); fl.frequency.exponentialRampToValueAtTime(2500, t + 1.2); const g = c.createGain(); o.connect(fl).connect(g).connect(this.master); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 4); o.start(t); o.stop(t + 4.2); });
    this.burst(t, { gain: 0.3, f: 800, dur: 1.5, buffer: this.brown });
  }
  setDrone(v) { if (this.ctx) this.droneGain.gain.setTargetAtTime(this.muted ? 0 : v * 0.5, this.now, 0.4); }
  setPower(on) { if (!this.ctx) return; this.fan.gain.gain.setTargetAtTime(on ? 0.012 : 0, this.now, 0.3); this.hum.gain.gain.setTargetAtTime(on ? 0.012 : 0, this.now, 0.3); }
  setSilence(on) { if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : 0.9, this.now, 0.2); }
}
