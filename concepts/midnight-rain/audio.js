// The engine recording, radio and effects are shared with Groove Line (sound.js). This adds what a wet night sounds like.
import { Sound, STATIONS } from './sound.js';
export { STATIONS };
export class Night extends Sound {
  start() { const first = !this.c; super.start(); if (!first || !this.c) return; const c = this.c, L = (type, f, q, v) => { const n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.nb; n.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = v; n.connect(b); b.connect(g); g.connect(this.master); n.start(0, Math.random()); return g.gain; };
    this.rainA = L('highpass', 3800, .3, 0); this.rainB = L('lowpass', 420, .4, 0); this.hiss = L('bandpass', 5200, .5, 0); this.drum = L('bandpass', 1100, 1.4, 0); this.skid.gain.value = 0; }
  // the closest rival, heard from where it is
  rival(on, rpm, v, pan) { if (!this.bands || !this.c) return; if (!this.rv) { if (!on) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner?.(); s.buffer = this.buf(this.clip[3][0]); s.loop = true; g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 1500; s.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(this.master); } else g.connect(this.master); s.start(); this.rv = { s, g, f, p }; } const t = this.c.currentTime, R = this.rv; R.g.gain.setTargetAtTime(on ? v : 0, t, .08); if (on) { R.s.playbackRate.setTargetAtTime(.35 + rpm * .92, t, .06); R.f.frequency.setTargetAtTime(500 + v * 5200, t, .1); R.p?.pan.setTargetAtTime(pan, t, .1); } }
  // s: rpm 0-1, thr, live, pitch, skid, v 0-1, wet 0-1, rain 0-1, under (beneath a raised road)
  update(s) { super.update({ ...s, skid: s.skid * (1 - s.wet * .8), boost: 0 }); if (!this.c || !this.rainA) return; const t = this.c.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .12), k = s.rain * (s.under ? .25 : 1); set(this.rainA, .030 * k + .010 * s.rain); set(this.rainB, .16 * k); set(this.hiss, s.live ? s.v * (.05 + .12 * s.wet) + s.skid * .06 : 0); set(this.drum, s.live ? k * .012 : 0); }
}
