// Music and sound effects, synthesized with the Web Audio API (no audio files).
{
'use strict';
let ctx = null, master, musicBus, sfxBus, musicTimer = null, on = true, step = 0;
const A = window.Sound = {};

A.start = function () {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = ctx.createGain(); master.gain.value = on ? 1 : 0; master.connect(ctx.destination);
  // simple echo for space
  const delay = ctx.createDelay(1); delay.delayTime.value = 0.42;
  const fb = ctx.createGain(); fb.gain.value = 0.35;
  const wet = ctx.createGain(); wet.gain.value = 0.5;
  delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.05;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
  musicBus.connect(lp); lp.connect(master); lp.connect(delay);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.16; sfxBus.connect(master); sfxBus.connect(delay);
  music();
};
A.setOn = function (v) {
  on = v;
  if (master) master.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.1);
};
A.isOn = () => on;

const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function tone(freq, t, dur, { type = 'sine', gain = 1, bus = sfxBus, attack = 0.01 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
// slow ambient progression
const CHORDS = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 62]];
function music() {
  const play = () => {
    if (!ctx) return;
    const t = ctx.currentTime + 0.05, ch = CHORDS[step % CHORDS.length];
    ch.forEach((n, i) => {
      tone(midi(n), t + i * 0.08, 7.5, { type: i ? 'sine' : 'triangle', gain: i ? 0.5 : 0.7, bus: musicBus, attack: 1.8 });
    });
    // a quiet melody note now and then
    if (step % 2 === 1) tone(midi(ch[2] + 12), t + 2 + Math.random() * 2, 3.5, { gain: 0.25, bus: musicBus, attack: 0.4 });
    step++;
  };
  play();
  musicTimer = setInterval(play, 8000);
}
A.play = function (name) {
  if (!ctx || !on) return;
  const t = ctx.currentTime + 0.01;
  switch (name) {
    case 'alert': tone(midi(84), t, 0.35, { gain: 0.6 }); tone(midi(91), t + 0.12, 0.5, { gain: 0.5 }); break;
    case 'click': tone(midi(96), t, 0.06, { type: 'triangle', gain: 0.4 }); break;
    case 'good': [72, 76, 79, 84].forEach((n, i) => tone(midi(n), t + i * 0.07, 0.5, { type: 'triangle', gain: 0.45 })); break;
    case 'bad': [67, 63, 60].forEach((n, i) => tone(midi(n), t + i * 0.1, 0.6, { type: 'sawtooth', gain: 0.12 })); break;
    case 'call': for (let i = 0; i < 2; i++) { tone(440, t + i * 0.45, 0.3, { gain: 0.3 }); tone(480, t + i * 0.45, 0.3, { gain: 0.3 }); } break;
    case 'gavel': tone(110, t, 0.25, { type: 'square', gain: 0.25 }); tone(110, t + 0.18, 0.25, { type: 'square', gain: 0.2 }); break;
    case 'state': tone(midi(79), t, 0.25, { type: 'triangle', gain: 0.35 }); break;
    case 'win': [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(midi(n), t + i * 0.09, 1.2, { type: 'triangle', gain: 0.4 })); break;
    case 'plane': {
      const len = 2.2, buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = buf; f.type = 'bandpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1200, t + len);
      g.gain.value = 0.5; s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); break;
    }
  }
};
}
