// All sound is synthesised; nothing to download.
const Sound = {
  ctx: null, muted: false, last: {},
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .5;
    const comp = c.createDynamicsCompressor(); this.out.connect(comp); comp.connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = n;
    // wind
    const w = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    w.buffer = n; w.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 1.2; g.gain.value = .05; lfo.frequency.value = .09; lg.gain.value = 190;
    lfo.connect(lg); lg.connect(f.frequency); w.connect(f); f.connect(g); g.connect(this.out); w.start(); lfo.start();
    this.beat = 0; this.next = c.currentTime + .2;
  },
  mute(v) { this.muted = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? 0 : .5, this.ctx.currentTime, .05); },
  tone(f0, f1, dur, type = 'square', vol = .2, at = 0) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + .02);
  },
  noise(freq, dur, vol = .3, type = 'lowpass', to = 0) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + dur + .02);
  },
  play(id) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime, gap = { hit: .035, die: .05, coin: .04, flamer: .06, groan: .5 }[id] || .02;
    if (now - (this.last[id] || -1) < gap) return; this.last[id] = now;
    const r = .92 + Math.random() * .16;
    switch (id) {
      case 'pistol': this.noise(2600 * r, .1, .35, 'lowpass', 500); this.tone(320 * r, 70, .09, 'square', .1); break;
      case 'nailgun': this.noise(4200 * r, .05, .22, 'bandpass'); this.tone(520 * r, 150, .05, 'square', .07); break;
      case 'shotgun': this.noise(1900 * r, .26, .6, 'lowpass', 200); this.tone(150, 40, .18, 'sawtooth', .2); break;
      case 'rifle': this.noise(3300, .22, .5, 'lowpass', 300); this.tone(220, 45, .2, 'sawtooth', .18); break;
      case 'firework': this.noise(900, .3, .3, 'bandpass', 3000); this.tone(400, 1300, .3, 'sine', .1); break;
      case 'flamer': this.noise(700 * r, .16, .16, 'bandpass'); break;
      case 'boom': this.noise(1000, .55, .8, 'lowpass', 60); this.tone(110, 28, .45, 'sine', .5); break;
      case 'hit': this.noise(1500 * r, .05, .16, 'bandpass'); break;
      case 'die': this.noise(700 * r, .18, .26, 'lowpass', 120); this.tone(170 * r, 60, .16, 'sawtooth', .06); break;
      case 'hurt': this.tone(300, 90, .24, 'sawtooth', .22); this.noise(900, .16, .3); break;
      case 'dash': this.noise(700, .2, .24, 'bandpass', 2600); break;
      case 'reload': this.tone(900, 700, .03, 'square', .07); this.tone(1200, 900, .04, 'square', .07, .1); break;
      case 'empty': this.tone(1300, 1100, .03, 'square', .05); break;
      case 'coin': this.tone(1250 * r, 1900 * r, .09, 'triangle', .1); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.tone(f, f, .22, 'triangle', .13, i * .07)); break;
      case 'perk': [440, 587, 880, 1175].forEach((f, i) => this.tone(f, f, .32, 'triangle', .12, i * .08)); break;
      case 'clear': [587, 440, 698, 880].forEach((f, i) => this.tone(f, f * .995, .6, 'triangle', .13, i * .14)); break;
      case 'groan': this.tone(95 * r, 62 * r, .7, 'sawtooth', .07); break;
      case 'boss': this.tone(70, 36, 1.4, 'sawtooth', .3); this.noise(300, 1.2, .4); break;
      case 'shoot': this.tone(700 * r, 240, .13, 'sine', .08); break;
      case 'over': [440, 415, 349, 294].forEach((f, i) => this.tone(f, f * .98, .9, 'triangle', .15, i * .32)); break;
    }
  },
  // A sparse plucked line that thickens when the horde is up.
  music(intensity) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, scale = [146.8, 155.6, 196, 220, 233.1, 293.7, 311.1, 392]; if (this.next < c.currentTime - 1) this.next = c.currentTime;
    while (this.next < c.currentTime + .15) {
      const at = this.next - c.currentTime, b = this.beat++;
      if (b % 16 === 0) { this.tone(73.4, 72.8, 3.4, 'triangle', .12, Math.max(0, at)); this.tone(110, 109, 3.4, 'sine', .07, Math.max(0, at)); }
      if (Math.random() < .2 + intensity * .25) { const f = scale[(b * 5 + (Math.random() * 3 | 0)) % scale.length]; this.tone(f * 2, f * 1.99, .7, 'triangle', .055, Math.max(0, at)); }
      if (intensity > .3 && b % 4 === 0) this.tone(82, 38, .16, 'sine', .22 * intensity, Math.max(0, at));
      if (intensity > .6 && b % 4 === 2) this.tone(196, 150, .05, 'triangle', .07, Math.max(0, at));
      this.next += .21;
    }
  },
};
