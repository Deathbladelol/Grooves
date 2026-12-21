// ================= cinematic intro: plays every time the game opens (skippable, can be turned off in Settings) =================
window.INTRO_ON = false;
const INTRO = (() => {
  const W = 320, H = 180, HZ = 112;
  const ov = el('div', { id: 'intro', role: 'dialog', 'aria-label': 'Intro', hidden: '' }, document.body);
  ov.innerHTML = `<canvas width="${W}" height="${H}"></canvas><div class="icap" aria-live="polite"></div>
    <div class="ititle"><h1>Last Light Harbor</h1><p>Keep the fire burning.</p></div><p class="ipress"></p>
    <button class="isnd" type="button">♪ Tap for sound</button><button class="btn small iskip" type="button">Skip ›</button>`;
  const cv = ov.querySelector('canvas'), g = cv.getContext('2d'), cap = ov.querySelector('.icap'), ttl = ov.querySelector('.ititle'), press = ov.querySelector('.ipress'), snd = ov.querySelector('.isnd'), skip = ov.querySelector('.iskip');
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const STARS = Array.from({ length: 90 }, () => [rnd() * W, rnd() * (HZ - 8), rnd() * 6, rnd() < .15]);
  const WAVES = Array.from({ length: 70 }, () => [rnd(), rnd(), rnd()]);
  const CLOUDS = Array.from({ length: 9 }, () => [rnd() * 420 - 50, 6 + rnd() * 40, 30 + rnd() * 50, rnd()]);
  const RAIN = Array.from({ length: 120 }, () => [rnd() * W, rnd() * H, .7 + rnd() * .6]);
  const ZOMS = [[70, .2], [112, .0], [196, .45], [236, .15], [268, .6]];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CAPS = [[.8, 'The storm took the ship, and everyone on it…'], [5.9, '…but the sea left you one more chance.'], [10.3, 'Every night, the drowned walk out of the sea.'], [13.6, 'So you light a fire.'], [15.2, '']];
  const END = 22, LIGHTNING = [1.1, 3.4, 4.6];
  let t = 0, last = 0, raf = 0, done = true, capI = -1, ending = 0, ac = null, master = null, fired = {}, onEnd = null, taps = 0;
  const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k)), ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
  const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',')})`; };
  // ---------- drawing ----------
  function sky(dawn, flash) {
    const gr = g.createLinearGradient(0, 0, 0, HZ);
    gr.addColorStop(0, mix('#070c22', '#3a3f78', dawn)); gr.addColorStop(.7, mix('#13234a', '#c96f6a', dawn)); gr.addColorStop(1, mix('#1d3561', '#ffc27a', dawn));
    g.fillStyle = gr; g.fillRect(0, 0, W, HZ);
    for (const [x, y, ph, big] of STARS) { const a = (.45 + .55 * Math.sin(t * 2 + ph * 3)) * (1 - dawn); if (a <= .05) continue; g.globalAlpha = a; rect('#f4f1d8', x, y, big ? 2 : 1, 1); }
    g.globalAlpha = 1 - dawn * .7; const mx = 250, my = 30;
    const mg = g.createRadialGradient(mx, my, 2, mx, my, 34); mg.addColorStop(0, 'rgba(244,241,216,.35)'); mg.addColorStop(1, 'rgba(244,241,216,0)'); g.fillStyle = mg; g.fillRect(mx - 34, my - 34, 68, 68);
    rect('#f4f1d8', mx - 6, my - 6, 12, 12); rect('#f4f1d8', mx - 7, my - 4, 14, 8); rect('#dcd6b0', mx - 2, my - 3, 3, 3); rect('#dcd6b0', mx + 2, my + 1, 2, 2); g.globalAlpha = 1;
    if (flash > 0) { g.globalAlpha = flash; rect('#dfe8ff', 0, 0, W, HZ); g.globalAlpha = 1; }
  }
  function clouds(dark, speed) {
    for (const c of CLOUDS) { const x = ((c[0] + t * speed * (6 + c[3] * 6)) % 470) - 60; g.globalAlpha = dark; rect('#0a1128', x, c[1], c[2], 6); rect('#0a1128', x + 6, c[1] - 4, c[2] - 14, 5); rect('#16224a', x + 4, c[1] + 6, c[2] - 6, 2); }
    g.globalAlpha = 1;
  }
  function sea(dawn, glow) {
    const gr = g.createLinearGradient(0, HZ, 0, H); gr.addColorStop(0, mix('#173a63', '#d08a6a', dawn * .8)); gr.addColorStop(1, mix('#06142a', '#2b4a6e', dawn)); g.fillStyle = gr; g.fillRect(0, HZ, W, H - HZ);
    for (const [a, b, c] of WAVES) { const d = b * b, y = HZ + 2 + d * (H - HZ - 4), len = 3 + d * 14, x = ((a * 400 + t * (4 + d * 14) * (c < .5 ? 1 : -1)) % 400 + 400) % 400 - 40; g.globalAlpha = .35 + d * .5; rect(c < .3 ? mix('#5fb6d6', '#ffe0a8', dawn) : mix('#2f6f9e', '#f0a070', dawn), x, y, len, 1); }
    g.globalAlpha = (1 - dawn) * .5; for (let y = HZ + 2; y < H; y += 3) { const w = 4 + (y - HZ) * .25, x = 250 - w / 2 + Math.sin(t * 2 + y) * 3; rect('#f4f1d8', x, y, w, 1); } g.globalAlpha = 1;
    if (glow) { const fg = g.createRadialGradient(160, 150, 4, 160, 150, 40 + glow * 120); fg.addColorStop(0, `rgba(255,170,80,${.35 * glow})`); fg.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = fg; g.fillRect(0, HZ, W, H - HZ); }
  }
  function wreck(x, flash) { // broken ship on the horizon, seen in the lightning
    g.globalAlpha = .55 + flash * .45; const c = flash > .1 ? '#3a3448' : '#0c1428';
    g.save(); g.translate(x, HZ - 1); g.rotate(-.18);
    rect(c, -26, -6, 50, 6); rect(c, -22, -9, 20, 3); rect(c, -6, -34, 2, 28); rect(c, 10, -22, 2, 16); rect(c, -4, -30, 12, 1); rect(c, -14, -26, 10, 9); g.restore(); g.globalAlpha = 1;
  }
  function island(ox, dawn) {
    const c = mix('#0b1820', '#2b3a3a', dawn), c2 = mix('#122630', '#3d4d44', dawn);
    g.fillStyle = c; g.beginPath(); g.moveTo(ox + 120, HZ); g.lineTo(ox + 150, HZ - 10); g.lineTo(ox + 190, HZ - 18); g.lineTo(ox + 230, HZ - 22); g.lineTo(ox + 262, HZ - 44); g.lineTo(ox + 290, HZ - 48); g.lineTo(ox + 300, HZ - 30); g.lineTo(ox + 340, HZ - 12); g.lineTo(ox + 380, HZ); g.fill();
    for (const [px, h, l] of [[160, 22, 1], [176, 28, -1], [204, 26, 1], [222, 31, -1], [318, 22, 1]]) palm(ox + px, HZ - (px < 190 ? 12 : px > 300 ? 18 : 20), h, l, c2);
    // lighthouse
    const lx = ox + 280, ly = HZ - 48; rect(c, lx - 4, ly - 30, 8, 30); rect(c, lx - 5, ly - 34, 10, 4); rect(c, lx - 3, ly - 40, 6, 6); rect(c, lx - 4, ly - 42, 8, 2);
    for (let i = 0; i < 3; i++) rect(mix('#5a2b2b', '#a34a3a', dawn), lx - 4, ly - 26 + i * 9, 8, 3);
    const a = t * 1.3, lamp = [lx, ly - 37], k = Math.cos(a);
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (.18 + .22 * Math.abs(k)) * (1 - dawn * .7);
    const len = 260, sp = .09, dir = k > 0 ? 1 : -1, ang = dir > 0 ? Math.sin(a) * .25 : Math.PI + Math.sin(a) * .25;
    const bg = g.createLinearGradient(lamp[0], lamp[1], lamp[0] + Math.cos(ang) * len, lamp[1] + Math.sin(ang) * len); bg.addColorStop(0, '#fff6c2'); bg.addColorStop(1, 'rgba(255,246,194,0)');
    g.fillStyle = bg; g.beginPath(); g.moveTo(lamp[0], lamp[1]); g.lineTo(lamp[0] + Math.cos(ang - sp) * len, lamp[1] + Math.sin(ang - sp) * len); g.lineTo(lamp[0] + Math.cos(ang + sp) * len, lamp[1] + Math.sin(ang + sp) * len); g.fill(); g.restore();
    rect('#fff6c2', lx - 2, ly - 39, 4, 3);
  }
  function palm(x, y, h, lean, c) {
    for (let i = 0; i < h; i++) rect(c, x + Math.round(Math.sin(i / h * 1.4) * 4 * lean), y - i, 2, 1);
    const tx = x + Math.round(Math.sin(1.4) * 4 * lean), ty = y - h, sw = Math.sin(t * 1.6 + x) * 1.5;
    for (const [dx, dy] of [[-9, 3], [9, 3], [-6, -3], [7, -3], [-11, 6], [11, 6]]) for (let k = 0; k <= 8; k++) rect(c, tx + dx * k / 8 + sw * k / 8, ty + dy * k / 8 + (k * k) / 20, 2, 1);
  }
  function raft(x, y) {
    rect('#3a2414', x - 8, y, 16, 3); rect('#5a3a22', x - 8, y, 16, 1); rect('#1a1420', x - 1, y - 7, 3, 7); rect('#1a1420', x - 2, y - 9, 4, 3); rect('#e8a865', x, y - 9, 2, 1);
    rect('#2b1c12', x + 5, y - 12, 1, 12); g.globalAlpha = .9; rect('#8f8a7a', x + 6, y - 12, 5, 7); g.globalAlpha = 1;
  }
  function shore(dawn) {
    rect(mix('#10233c', '#3b5f80', dawn), 0, 96, W, 30);
    for (let x = 0; x < W; x += 2) { const y = 122 + Math.round(Math.sin(x * .07 + t * 1.5) * 1.5); rect(mix('#7fb0c9', '#fff3d6', dawn), x, y, 2, 1); }
    const sg = g.createLinearGradient(0, 124, 0, H); sg.addColorStop(0, mix('#3a3448', '#d9b77a', dawn)); sg.addColorStop(1, mix('#1d1a26', '#a5814e', dawn)); g.fillStyle = sg; g.fillRect(0, 124, W, H - 124);
    for (let i = 0; i < 40; i++) rect(mix('#2a2633', '#c49a5e', dawn), (i * 53) % W, 130 + (i * 29) % 46, 2, 1);
  }
  function zombie(x, rise, sway, fade, glow) {
    if (fade <= 0) return; const y = 124 + (1 - rise) * 22, s = Math.sin(t * 2 + x) * sway;
    g.save(); g.beginPath(); g.rect(0, 0, W, 123 + (rise > .95 ? 40 : 0)); g.clip(); g.globalAlpha = fade;
    const c = '#13201c'; rect(c, x - 3 + s, y - 18, 7, 12); rect(c, x - 2 + s, y - 24, 5, 6); rect(c, x - 3, y - 6, 3, 6); rect(c, x + 1, y - 6, 3, 6); rect(c, x + 3 + s, y - 17, 7, 2); rect(c, x + 2 + s, y - 14, 8, 2);
    rect(glow, x - 1 + s, y - 22, 1, 1); rect(glow, x + 1 + s, y - 22, 1, 1);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = fade * .35; rect(glow, x - 2 + s, y - 23, 5, 3); g.restore();
  }
  function fire(k) {
    const x = 160, y = 152; rect('#3a2414', x - 7, y, 14, 2); rect('#5a3a22', x - 5, y - 1, 10, 2);
    if (k <= 0) return; const f = Math.floor(t * 10) % 3;
    const h = 6 + 5 * k; for (let i = 0; i < h; i++) { const w = Math.max(1, Math.round((h - i) * .7 + Math.sin(t * 13 + i) )); rect(i < h * .35 ? '#ffe066' : i < h * .7 ? '#ff9a2e' : '#e5484d', x - w / 2 + (i > 3 ? Math.sin(t * 9 + i + f) : 0), y - 1 - i, w, 1); }
    for (let i = 0; i < 5; i++) { const ph = (t * .8 + i * .21) % 1; g.globalAlpha = 1 - ph; rect('#ffb05a', x + Math.sin(i * 7 + t * 2) * 6 * ph, y - 10 - ph * 30, 1, 1); } g.globalAlpha = 1;
  }
  function rain(a) { if (a <= 0) return; g.globalAlpha = a * .5; for (const r of RAIN) { const x = (r[0] - t * 60 * r[2]) % W, y = (r[1] + t * 220 * r[2]) % H; rect('#9fc3e8', (x + W) % W, y, 1, 4); } g.globalAlpha = 1; }
  function draw() {
    const fl = SET.flash === false || reduce ? 0 : LIGHTNING.reduce((m, s) => Math.max(m, t > s && t < s + .5 ? (1 - (t - s) / .5) * (t - s < .08 ? .7 : .45) : 0), 0);
    if (t < 5.6) { // A: the storm at sea
      sky(0, fl); clouds(.95, 1.6); sea(0, 0); wreck(90 + t * 2, fl); rain(1 - ease((t - 3) / 2.5));
    } else if (t < 10.1) { // B: the island and its lighthouse, a raft drifting in
      const k = (t - 5.6) / 4.5, ox = lerp(30, -40, ease(k));
      sky(0, 0); clouds(.6, .5); sea(0, 0); island(ox, 0); raft(lerp(30, 120, k) + ox * .3, HZ + 10 + Math.sin(t * 2.2) * 1.5);
    } else { // C and D: the beach at night, then the fire
      const k = Math.max(0, t - 13.4), lit = ease(k / 1.2), dawn = ease((t - 14) / 6) * .55;
      sky(dawn, 0); clouds(.4 * (1 - dawn), .4); rect(mix('#0b1820', '#2b3a3a', dawn), 0, 86, W, 12);
      for (const x of [20, 60, 260, 300]) palm(x, 97, 18, x > 160 ? -1 : 1, mix('#0b1820', '#2b3a3a', dawn));
      shore(dawn);
      if (lit > 0) { const fg = g.createRadialGradient(160, 150, 3, 160, 150, 20 + lit * 110); fg.addColorStop(0, `rgba(255,170,80,${.45 * lit})`); fg.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = fg; g.fillRect(0, 60, W, H - 60); }
      for (const [x, d] of ZOMS) { const rise = ease((t - 10.4 - d * 1.6) / 1.8), back = ease((t - 13.8 - d * .3) / 1.4); zombie(x, rise * (1 - back), .8, 1 - back * .9, back > 0 ? '#ff9a2e' : '#b8ff6a'); }
      fire(lit);
      if (t > 13.4 && t < 13.7 && !reduce) { g.globalAlpha = (13.7 - t) / .3 * .5; rect('#ffd9a0', 0, 0, W, H); g.globalAlpha = 1; }
    }
    // dips to black between scenes, and the fade in and out
    const dip = (c, w) => Math.max(0, 1 - Math.abs(t - c) / w);
    let blk = Math.max(1 - t / 1.2, dip(5.6, .45), dip(10.1, .45)); if (ending) blk = Math.max(blk, ending);
    if (blk > 0) { g.globalAlpha = Math.min(1, blk); rect('#000000', 0, 0, W, H); g.globalAlpha = 1; }
    // letterbox bars
    const bar = 14 * (1 - ease((t - 15) / 1.5)); if (bar > .5) { rect('#000000', 0, 0, W, bar); rect('#000000', 0, H - bar, W, bar); }
  }
  // ---------- sound (starts after a tap or key, as browsers require) ----------
  function noiseBuf() { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  let pad = [], third = null;
  function audioOn() {
    if (ac || muted) return;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination); master.gain.linearRampToValueAtTime(.55 * (SET.music ?? 1), ac.currentTime + 2);
    const nb = noiseBuf(), sea = ac.createBufferSource(); sea.buffer = nb; sea.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const sg = ac.createGain(); sg.gain.value = .12; const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .13; lg.gain.value = .08; lfo.connect(lg); lg.connect(sg.gain);
    sea.connect(lp); lp.connect(sg); sg.connect(master); sea.start(); lfo.start();
    const pf = ac.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 900; pf.connect(master);
    for (const [f, v] of [[110, .05], [164.8, .035], [261.6, .025], [55, .04]]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = (Math.random() - .5) * 8; og.gain.value = 0; og.gain.linearRampToValueAtTime(v, ac.currentTime + 3); o.connect(og); og.connect(pf); o.start(); pad.push(o); if (f === 261.6) third = o; }
    snd.hidden = true;
  }
  function thunder() { if (!ac) return; const s = ac.createBufferSource(); s.buffer = noiseBuf(); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; const gg = ac.createGain(), n = ac.currentTime; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.5, n + .05); gg.gain.exponentialRampToValueAtTime(.001, n + 2.6); s.connect(f); f.connect(gg); gg.connect(master); s.start(); s.stop(n + 2.7); }
  function groan(d) { if (!ac) return; const n = ac.currentTime + d, o = ac.createOscillator(), v = ac.createOscillator(), vg = ac.createGain(), f = ac.createBiquadFilter(), gg = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95 + Math.random() * 30, n); o.frequency.linearRampToValueAtTime(70, n + 1.6); v.frequency.value = 6; vg.gain.value = 6; v.connect(vg); vg.connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 420; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.06, n + .4); gg.gain.linearRampToValueAtTime(0, n + 1.7); o.connect(f); f.connect(gg); gg.connect(master); o.start(n); v.start(n); o.stop(n + 1.8); v.stop(n + 1.8); }
  function whoosh() { if (!ac) return; const s = ac.createBufferSource(); s.buffer = noiseBuf(); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; const gg = ac.createGain(), n = ac.currentTime; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.25, n + .15); gg.gain.exponentialRampToValueAtTime(.001, n + 1.2); s.connect(f); f.connect(gg); gg.connect(master); s.start(); s.stop(n + 1.3); if (third) third.frequency.linearRampToValueAtTime(277.2, n + 2); }
  function crackle() { if (!ac) return; const n = ac.currentTime + Math.random() * .2, o = ac.createBufferSource(); o.buffer = noiseBuf(); const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2000; const gg = ac.createGain(); gg.gain.setValueAtTime(.08, n); gg.gain.exponentialRampToValueAtTime(.001, n + .05); o.connect(f); f.connect(gg); gg.connect(master); o.start(n, Math.random()); o.stop(n + .06); }
  function chime() { if (!ac) return; [523.3, 659.3, 784, 1046.5].forEach((f, i) => { const n = ac.currentTime + i * .18, o = ac.createOscillator(), gg = ac.createGain(); o.type = 'sine'; o.frequency.value = f; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.07, n + .02); gg.gain.exponentialRampToValueAtTime(.001, n + 2.2); o.connect(gg); gg.connect(master); o.start(n); o.stop(n + 2.3); }); }
  const EVENTS = [...LIGHTNING.map(s => [s + .25, thunder]), [10.6, () => groan(0)], [11.3, () => groan(.2)], [12.2, () => groan(.1)], [13.4, whoosh], [15.1, chime]];
  // ---------- loop ----------
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; t += dt;
    for (const [at, fn] of EVENTS) if (t >= at && !fired[at]) { fired[at] = 1; if (ac) fn(); }
    if (ac && t > 13.6 && Math.random() < dt * 9) crackle();
    const ci = CAPS.reduce((m, c, i) => t >= c[0] ? i : m, -1);
    if (ci !== capI) { capI = ci; cap.classList.remove('on'); setTimeout(() => { if (capI === ci) { cap.textContent = CAPS[ci][1]; cap.classList.toggle('on', !!CAPS[ci][1]); } }, 350); }
    ttl.classList.toggle('on', t > 15.1); press.classList.toggle('on', t > 16.6 && !ending);
    if (ending) { ending += dt / .7; if (ending >= 1) return finish(); ov.style.opacity = String(1 - Math.max(0, ending - .4) / .6); }
    else if (t > END) ending = .001;
    draw(); raf = requestAnimationFrame(tick);
  }
  function finish() {
    cancelAnimationFrame(raf); done = true; window.INTRO_ON = false; ov.hidden = true; ov.style.opacity = '';
    if (ac) { const a = ac; master.gain.linearRampToValueAtTime(0, a.currentTime + .4); setTimeout(() => a.close().catch(() => {}), 600); ac = null; pad = []; third = null; }
    const f = !$('login').hidden ? $('luser') : !$('title').hidden ? $('play') : null; if (f) f.focus({ preventScroll: true });
    onEnd && onEnd();
  }
  function end() { if (!done && !ending) { ending = .001; if (t < 15.1) { ttl.classList.add('on'); } } }
  function play(cb) {
    onEnd = cb; done = false; window.INTRO_ON = true; t = 0; last = performance.now(); capI = -1; ending = 0; fired = {}; taps = 0;
    ov.hidden = false; cap.textContent = ''; ttl.classList.remove('on'); press.classList.remove('on');
    press.textContent = INPUT === 'touch' ? 'Tap to begin' : INPUT === 'pad' ? 'Press Ⓐ to begin' : 'Press any key to begin';
    snd.hidden = !!muted; try { audioOn(); if (ac && ac.state !== 'running') { ac.close().catch(() => {}); ac = null; pad = []; third = null; snd.hidden = !!muted; } } catch (e) {}
    skip.focus({ preventScroll: true }); raf = requestAnimationFrame(tick);
  }
  skip.onclick = e => { e.stopPropagation(); end(); };
  snd.onclick = e => { e.stopPropagation(); audioOn(); };
  ov.addEventListener('pointerdown', e => { if (e.target === skip || e.target === snd) return; if (!ac && !muted && t < 15) { audioOn(); return; } if (t > 1) end(); });
  addEventListener('keydown', e => {
    if (done) return; e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return; if (e.key === 'm' || e.key === 'M') { audioOn(); return; }
    if (!ac && !muted && t < 15 && e.key !== 'Escape' && e.key !== 'Enter') { audioOn(); return; }
    if (t > .6) end();
  }, true);
  return { play, end, get on() { return !done; }, get t() { return t; } };
})();
// ---- every time the game opens; Settings can turn it off ----
{
  let off = SET.intro === false; try { off = off || localStorage.getItem('llh-nointro') === '1' || /[?&]nointro\b/.test(location.search); } catch (e) {}
  if (!off) INTRO.play();
  const lab = el('label', { class: 'chk', html: '<input type="checkbox" id="s_intro"> Play the intro when the game opens' }); $('s_flash').closest('label').after(lab);
  const box = $('s_intro'); box.checked = SET.intro !== false; box.onchange = e => { SET.intro = e.target.checked; saveSet(); };
  const b = el('button', { class: 'btn', id: 'tintro', text: 'Watch intro' }); $('tlogout').after(b);
  b.onclick = () => INTRO.play();
}
XT.intro = INTRO;
