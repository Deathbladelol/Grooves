// ================= ambience and zombie groans =================
// Waves that swell louder near the shore, birds and gulls by day, crickets, frogs and owls at night, cave
// drips, the volcano's rumble and the ghost isle's hum. The dead groan now and then: louder the closer they
// are, and from the side they're on, so you hear them coming before you see them. All made from oscillators
// and filtered noise, like the rest of the game's sound.
if (SET.amb == null) SET.amb = 1;
let AMB = null;
const ambOn = () => !!(ac && G && running && !paused && !muted && SET.sfx > 0 && !(window.Rally && Rally.isOpen) && !(window.Casino && Casino.isOpen));
function ambNode(type, f, q, src) {
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ac.createGain(); g.gain.value = 0;
  if (!src) { src = ac.createBufferSource(); src.buffer = noiseBuf(); src.loop = true; src.start(0, Math.random() * 1.5); }
  src.connect(fl).connect(g).connect(AMB.out); return g;
}
function ambSetup() {
  AMB = { out: ac.createGain(), T: {} }; AMB.out.connect(ac.destination);
  AMB.wave = ambNode('lowpass', 380, .7); AMB.wave2 = ambNode('bandpass', 1100, .45); AMB.lava = ambNode('lowpass', 70, 1.2);
  const hum = ac.createOscillator(), hum2 = ac.createOscillator(), mix = ac.createGain(); hum.type = hum2.type = 'sine'; hum.frequency.value = 110; hum2.frequency.value = 164.3; mix.gain.value = .5;
  hum.connect(mix); hum2.connect(mix); hum.start(); hum2.start(); AMB.hum = ambNode('lowpass', 600, .5, mix);
  AMB.cave = ambNode('lowpass', 140, .8);
}
// a short sound panned to one side
function blip(at, f0, f1, dur, vol, type = 'sine', pan = 0, filt) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  let n = o.connect(g); if (filt) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filt; n = n.connect(fl); }
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n = n.connect(p); }
  n.connect(AMB.out); o.start(t); o.stop(t + dur + .03);
}
const rpan = () => (Math.random() - .5) * 1.6;
const AMBEV = {
  bird(v) { const pan = rpan(), base = 2400 + Math.random() * 1600, n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) blip(i * .11, base * (1 + (i % 2) * .15), base * (.85 + Math.random() * .4), .07, .02 * v, 'sine', pan); },
  gull(v) { const pan = rpan(); for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) blip(i * .32, 1350, 950, .26, .008 * v, 'triangle', pan, 2400); },
  cricket(v) { const pan = rpan(), f = 4300 + Math.random() * 500; for (let i = 0; i < 8; i++) blip(i * .045, f, f * .98, .025, .011 * v, 'sine', pan); },
  owl(v) { const pan = rpan(); blip(0, 390, 350, .22, .016 * v, 'sine', pan); blip(.42, 395, 330, .42, .016 * v, 'sine', pan); },
  frog(v) { const pan = rpan(); for (let i = 0; i < 3; i++) blip(i * .14, 210, 150, .1, .012 * v, 'square', pan, 700); },
  drip(v) { const pan = rpan(); blip(0, 1500 + Math.random() * 500, 600, .07, .02 * v, 'sine', pan); blip(.22, 1300, 500, .06, .006 * v, 'sine', -pan); },
  insect(v) { const pan = rpan(); blip(0, 5200, 5000, .6, .003 * v, 'sawtooth', pan, 6000); },
};
// how much open water is around you, 0 to 1
function shoreness(p) { let w = 0, n = 0; for (let r = 60; r <= 150; r += 45) for (let a = 0; a < 6.28; a += .785) { n++; if (tAt(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * .8) <= 1) w++; } return w / n; }
let ambShore = 0, ambTick = 0;
setInterval(() => {
  if (!ac) return;
  try {
    if (!AMB) ambSetup();
    const on = ambOn(), v = on ? SET.sfx * SET.amb : 0, t = ac.currentTime, p = G?.p;
    if (!on || !p) { for (const k of ['wave', 'wave2', 'lava', 'hum', 'cave']) AMB[k].gain.setTargetAtTime(0, t, .3); return; }
    const cave = p.layer === 1, kind = G.isle > 0 ? ISLES[G.isle].kind : 'home', night = G.phase !== 'day', s = seasonK();
    if (++ambTick % 4 === 0) ambShore = cave ? 0 : shoreness(p);
    const ms = performance.now() / 1000, swell = .55 + .45 * Math.sin(ms * .55) * Math.sin(ms * .21 + 1.3);
    AMB.wave.gain.setTargetAtTime((p.boat ? .7 : ambShore) * .09 * swell * v, t, .5);
    AMB.wave2.gain.setTargetAtTime((p.boat ? .5 : ambShore) * .016 * Math.max(0, swell - .3) * v, t, .4);
    AMB.lava.gain.setTargetAtTime(!cave && kind === 'iron' ? .09 * v : 0, t, 1);
    AMB.hum.gain.setTargetAtTime(!cave && kind === 'light' ? (night ? .012 : .006) * v : 0, t, 1.5);
    AMB.cave.gain.setTargetAtTime(cave ? .05 * v : 0, t, 1);
    // occasional sounds
    const T = AMB.T, dt = .15, R = (k, every, chance = 1) => { T[k] = (T[k] ?? Math.random() * every) - dt; if (T[k] <= 0) { T[k] = every * (.5 + Math.random()); if (Math.random() < chance) AMBEV[k](v); } };
    if (cave) { R('drip', 3.5); return; }
    const green = kind === 'home' || kind === 'palm' || kind === 'jungle' || kind === 'reef', rain = wxNow().rain;
    if (!night && green && s !== 'winter' && rain < .3) R('bird', s === 'spring' ? 3 : s === 'autumn' ? 9 : 5);
    if (!night && ambShore > .15 && kind !== 'frost' && kind !== 'iron') R('gull', 14, ambShore);
    if (night && s !== 'winter' && kind !== 'frost' && kind !== 'iron' && rain < .5) R('cricket', s === 'summer' ? 1.2 : 2.4);
    if (night && (kind === 'home' || kind === 'light' || kind === 'frost')) R('owl', 24);
    if (kind === 'jungle') { if (night) R('frog', 3); else R('insect', 6); }
    if (night && kind === 'reef') R('frog', 7);
  } catch (e) {}
}, 150);
// ---- groans from the dead nearby ----
const GROAN = { lurker: [420, .4], gloombat: [900, .3], glowslime: [240, .5], miner: [88, 1.3], geode: [48, 1.6], brood: [60, 1.6], stalker: [60, 1.5, 'breath'], walker: [105, 1], drowned: [92, 1.1], bloater: [70, 1.4], climber: [130, .8], burrower: [85, 1], spitter: [150, .9], frost: [100, 1, 'breath'], magma: [80, 1.2], creeper: [120, .9], sailor: [95, 1.1], ghost: [330, 1.5, 'wail'], crab: [160, .6] };
let groanT = 0, groanN = 0;
function updateGroans(dt) {
  if (!ambOn() || !AMB || G.visit) return; groanT -= dt; if (groanT > 0) return; groanT = .35;
  const p = G.p; let best = null, bd = 230;
  for (const z of G.zs) { if (z.layer !== p.layer || z.hp <= 0 || z.under > 0 || (z.type === 'creeper' && !z.awake)) continue;
    const d = Math.hypot(z.x - p.x, z.y - p.y); if (d > 230) continue; z.groanT = (z.groanT ?? 1 + Math.random() * 6) - .35;
    if (z.groanT <= 0 && d < bd) { bd = d; best = z; } }
  if (!best || groanN >= 2) return;
  best.groanT = 5 + Math.random() * 7; groan(best, bd);
}
function groan(z, d) {
  const v = SET.sfx * Math.pow(1 - d / 230, 1.6) * (z.boss ? 1.6 : 1), [f0, len, kind] = GROAN[z.type] || [100, 1];
  if (v < .02) return;
  const pan = Math.max(-1, Math.min(1, (z.x - G.p.x) / 140)), t = ac.currentTime, dur = (.55 + Math.random() * .45) * len, f = f0 * (.85 + Math.random() * .3) * (z.boss ? .6 : 1);
  try {
    groanN++; setTimeout(() => groanN--, dur * 1000 + 100);
    const g = ac.createGain(), fl = ac.createBiquadFilter(), bp = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = kind === 'wail' ? 1400 : 700; bp.type = 'peaking'; bp.frequency.value = kind === 'wail' ? 900 : 520; bp.gain.value = 8; bp.Q.value = 2;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.04 * v, t + dur * .25); g.gain.setValueAtTime(.04 * v, t + dur * .55); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let src;
    if (kind === 'breath') { src = ac.createBufferSource(); src.buffer = noiseBuf(); src.start(t, Math.random()); src.stop(t + dur + .05); fl.frequency.value = 900; }
    else { src = ac.createOscillator(); src.type = kind === 'wail' ? 'triangle' : 'sawtooth'; src.frequency.setValueAtTime(f, t); src.frequency.linearRampToValueAtTime(f * (kind === 'wail' ? 1.35 : 1.18), t + dur * .35); src.frequency.linearRampToValueAtTime(f * (kind === 'wail' ? .8 : .78), t + dur);
      const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = kind === 'wail' ? 5 : 7 + Math.random() * 4; lg.gain.value = f * .04; lfo.connect(lg).connect(src.frequency); lfo.start(t); lfo.stop(t + dur + .05); src.start(t); src.stop(t + dur + .05); }
    let n = src.connect(fl).connect(bp).connect(g);
    if (ac.createStereoPanner) { const pn = ac.createStereoPanner(); pn.pan.value = pan; n = n.connect(pn); }
    n.connect(AMB.out);
  } catch (e) {}
}
// ---- settings: a volume for the island's ambience ----
{
  const s = $('s_sfx').closest('label'), lab = el('label', { class: 'field', html: 'Nature sounds <input type="range" id="s_amb" min="0" max="1" step="0.05">' }); s.after(lab);
  $('s_amb').oninput = e => { SET.amb = +e.target.value; saveSet(); };
  const open0 = window.openSettings; window.openSettings = from => { $('s_amb').value = SET.amb; open0(from); };
}
XT.amb = () => ({ shore: ambShore, groans: groanN, on: ambOn(), t: AMB && { ...AMB.T } });
XT.groan = (type, dx) => groan({ type, x: G.p.x + dx, y: G.p.y }, Math.abs(dx));
XT.ambEv = k => AMBEV[k](1);
