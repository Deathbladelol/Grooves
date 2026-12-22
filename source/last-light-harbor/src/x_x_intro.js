// ================= the intro: who you are, how you got here and what you have to do =================
// The whole story plays the first time (and from "Watch intro"). After that a short version recaps your own game.
window.INTRO_ON = false;
const INTRO = (() => {
  const W = 384, H = 216, HZ = 128;
  const ov = el('div', { id: 'intro', role: 'dialog', 'aria-label': 'Intro', hidden: '' }, document.body);
  ov.innerHTML = `<canvas width="${W}" height="${H}"></canvas><div class="icap" aria-live="polite"></div>
    <div class="ititle"><h1>Last Light Harbor</h1><p>Keep the fire burning.</p></div><p class="ipress"></p><div class="idots" aria-hidden="true"></div>
    <button class="isnd" type="button">♪ Tap for sound</button><div class="ibtns"><button class="btn small inext" type="button">Next ›</button><button class="btn small iskip" type="button">Skip intro</button></div>`;
  const Q = s => ov.querySelector(s), cv = Q('canvas'), g = cv.getContext('2d'), cap = Q('.icap'), ttl = Q('.ititle'), press = Q('.ipress'), snd = Q('.isnd'), skip = Q('.iskip'), next = Q('.inext'), dots = Q('.idots');
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const STARS = Array.from({ length: 110 }, () => [rnd() * W, rnd() * (HZ - 8), rnd() * 6, rnd() < .15]);
  const WAVES = Array.from({ length: 90 }, () => [rnd(), rnd(), rnd()]);
  const CLOUDS = Array.from({ length: 11 }, () => [rnd() * 480 - 50, 6 + rnd() * 44, 34 + rnd() * 56, rnd()]);
  const RAIN = Array.from({ length: 150 }, () => [rnd() * W, rnd() * H, .7 + rnd() * .6]);
  const LOST = Array.from({ length: 40 }, (_, i) => { const a = i * 2.4, r = 62 + (i * 37 % 40); return [192 + Math.cos(a) * r * 1.35, 86 + Math.sin(a) * r * .72]; });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = 0, clock = 0, si = 0, list = [], last = 0, raf = 0, done = true, capK = '', ending = 0, ac = null, master = null, fired = {}, onEnd = null, wait = 0, full = false;
  const cl = k => k < 0 ? 0 : k > 1 ? 1 : k, lerp = (a, b, k) => a + (b - a) * cl(k), ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
  const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',')})`; };
  const glowAt = (x, y, r, rgb, a) => { if (a <= 0) return; const q = g.createRadialGradient(x, y, 1, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(.4, `rgba(${rgb},${a * .42})`); q.addColorStop(1, `rgba(${rgb},0)`); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
  // ---------- the game's own sprites ----------
  const IM = {}; let left = 0;
  const FILES = { ship: 'world_ship', hut: 'world_hut', f0: 'world_f0', f1: 'world_f1', f2: 'world_f2', plank: 'world_plank', palm: 'world_palm', palm2: 'world_palm2', tree: 'world_tree', crate: 'world_crate', barrel: 'world_barrel', wreck: 'world_wreck', bfire: 'world_bonfire', mother: 'mother_float_sheet', hero: 'hero_idle_sheet', herow: 'hero_walk_sheet', sailor: 'sailor_walk_sheet', drowned: 'drowned_walk_sheet', sand: 'terrain_sand', grass: 'terrain_grass', lh: 'world_lighthouse', lhon: 'world_lighthouseon', b0: 'world_beacon_palm', b1: 'world_beacon_reef', b2: 'world_beacon_jungle', b3: 'world_beacon_frost', b4: 'world_beacon_iron' };
  function load() { if (IM.ship) return; for (const k in FILES) { left++; const im = IM[k] = new Image(); im.onload = im.onerror = () => left--; im.src = `sprites/${FILES[k]}.png`; } }
  const ok = k => IM[k] && IM[k].complete && IM[k].naturalWidth > 0;
  // whole picture, standing on (x, y); sheet frame with its own pivot
  const dim = {}; const dimmed = (k, d) => { const n = k + Math.round(d * 5); if (!dim[n]) { const c = document.createElement('canvas'), q = c.getContext('2d'), im = IM[k]; c.width = im.width; c.height = im.height; q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = `rgba(16,24,60,${Math.round(d * 5) / 5})`; q.fillRect(0, 0, c.width, c.height); dim[n] = c; } return dim[n]; };
  const pic = (k, x, y, w, d) => { if (!ok(k)) return; const im = d > .1 ? dimmed(k, d) : IM[k], q = w ? w / im.width : 1; g.drawImage(im, Math.round(x - im.width * q / 2), Math.round(y - im.height * q), im.width * q, im.height * q); };
  const frm = (k, f, row, x, y, fw = 48, fh = 48, px = 24, py = 38) => { if (ok(k)) g.drawImage(IM[k], f * fw, row * fh, fw, fh, Math.round(x - px), Math.round(y - py), fw, fh); };
  const tile = (k, y0, y1) => { if (!ok(k)) { rect(k === 'sand' ? '#eed48f' : '#7fae4c', 0, y0, W, y1 - y0); return; } g.save(); g.beginPath(); g.rect(0, y0, W, y1 - y0); g.clip(); for (let y = 0; y < H; y += 128) for (let x = 0; x < W; x += 128) g.drawImage(IM[k], x, y); g.restore(); };
  // ---------- sea and sky ----------
  function sky(dawn, flash, moon = 1, stars = 1) {
    const gr = g.createLinearGradient(0, 0, 0, HZ);
    gr.addColorStop(0, mix('#070c22', '#3a3f78', dawn)); gr.addColorStop(.7, mix('#13234a', '#c96f6a', dawn)); gr.addColorStop(1, mix('#1d3561', '#ffc27a', dawn));
    g.fillStyle = gr; g.fillRect(0, 0, W, HZ);
    if (stars) for (const [x, y, ph, big] of STARS) { const a = (.45 + .55 * Math.sin(clock * 2 + ph * 3)) * (1 - dawn); if (a <= .05) continue; g.globalAlpha = a; rect('#f4f1d8', x, y, big ? 2 : 1, 1); }
    g.globalAlpha = 1;
    if (moon) { const mx = 262, my = 40; glowAt(mx, my, 38, '244,241,216', .3 * (1 - dawn)); g.globalAlpha = 1 - dawn * .8; rect('#f4f1d8', mx - 6, my - 6, 12, 12); rect('#f4f1d8', mx - 7, my - 4, 14, 8); rect('#dcd6b0', mx - 2, my - 3, 3, 3); rect('#dcd6b0', mx + 2, my + 1, 2, 2); g.globalAlpha = 1; }
    if (flash > 0) { g.globalAlpha = flash; rect('#dfe8ff', 0, 0, W, HZ); g.globalAlpha = 1; }
  }
  function clouds(dark, speed) {
    for (const c of CLOUDS) { const x = ((c[0] + clock * speed * (6 + c[3] * 6)) % 540) - 80; g.globalAlpha = dark; rect('#0a1128', x, c[1], c[2], 7); rect('#0a1128', x + 7, c[1] - 5, c[2] - 16, 6); rect('#16224a', x + 5, c[1] + 7, c[2] - 8, 2); } g.globalAlpha = 1;
  }
  function sea(dawn, y0 = HZ, rough = 1) {
    const gr = g.createLinearGradient(0, HZ, 0, H); gr.addColorStop(0, mix('#173a63', '#d08a6a', dawn * .8)); gr.addColorStop(1, mix('#06142a', '#2b4a6e', dawn)); g.fillStyle = gr; g.fillRect(0, y0, W, H - y0);
    for (const [a, b, c] of WAVES) { const d = b * b, y = HZ + 2 + d * (H - HZ - 4); if (y < y0) continue; const len = 3 + d * 16, x = ((a * 460 + clock * rough * (4 + d * 14) * (c < .5 ? 1 : -1)) % 460 + 460) % 460 - 40; g.globalAlpha = .35 + d * .5; rect(c < .3 ? mix('#5fb6d6', '#ffe0a8', dawn) : mix('#2f6f9e', '#f0a070', dawn), x, y + Math.sin(clock * 2 + a * 9) * rough, len, 1); } g.globalAlpha = 1;
  }
  const rain = a => { if (a <= 0) return; g.globalAlpha = a * .5; for (const r of RAIN) { const x = (r[0] - clock * 70 * r[2]) % W, y = (r[1] + clock * 240 * r[2]) % H; rect('#9fc3e8', (x + W) % W, y, 1, 5); } g.globalAlpha = 1; };
  // the Petrel, floating; the sea in front hides the bottom of her hull
  const SHADE = {}; const shaded = d => { const k = Math.round(d * 10); if (!k) return IM.ship; if (!SHADE[k]) { const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = IM.ship.width; c.height = IM.ship.height; q.drawImage(IM.ship, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = `rgba(16,24,60,${k / 10})`; q.fillRect(0, 0, c.width, c.height); SHADE[k] = c; } return SHADE[k]; };
  function petrel(x, y, tilt, s = 1, dark = 0) {
    if (!ok('ship')) return; const im = shaded(dark), w = im.width * s, h = im.height * s;
    g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(tilt); g.drawImage(im, -w / 2, -h + 6, w, h); g.restore();
  }
  const bow = (x, y, w, dawn) => { for (let i = 0; i < 26; i++) { const u = i / 25 - .5; g.globalAlpha = .8 - Math.abs(u); rect(mix('#bfe3f2', '#fff0d0', dawn), x + u * w, y + Math.sin(clock * 5 + i) * 1.4 + Math.abs(u) * 3, 5, 2); } g.globalAlpha = 1; };
  function fire(x, y, k, big = 1) {
    if (k <= 0) return; const f = Math.floor(clock * 10) % 3, h = (5 + 6 * k) * big;
    for (let i = 0; i < h; i++) { const w = Math.max(1, Math.round((h - i) * .7 + Math.sin(clock * 13 + i))); rect(i < h * .35 ? '#ffe066' : i < h * .7 ? '#ff9a2e' : '#e5484d', x - w / 2 + (i > 3 ? Math.sin(clock * 9 + i + f) : 0), y - 1 - i, w, 1); }
    for (let i = 0; i < 4; i++) { const ph = (clock * .8 + i * .26 + x * .01) % 1; g.globalAlpha = 1 - ph; rect('#ffb05a', x + Math.sin(i * 7 + clock * 2) * 6 * ph, y - h - ph * 20, 1, 1); } g.globalAlpha = 1;
  }
  // ---------- the camp, seen the way the game shows it ----------
  const LAMPS = [], SHORE = 172;
  function camp(o) { // night 0..1, lit 0..1 (the fire), hero [x, y, row, walking, lying], dead [[x, y, kind]]
    tile('sand', 0, H); tile('grass', 0, 118);
    for (let x = 0; x < W; x += 3) rect('#7fae4c', x, 116 + Math.round(Math.sin(x * .13) * 2 + Math.sin(x * .05) * 3), 3, 5);
    const wl = x => SHORE + Math.sin(x * .05 + clock * .9) * 2.5 + Math.sin(x * .021) * 5;
    for (let x = 0; x < W; x += 2) { const y = Math.round(wl(x)); rect('#d9b36c', x, y - 5, 2, 6); rect('#58b7dd', x, y, 2, H - y); rect('#ffffff', x, y, 2, 2); rect('#8fd6ee', x, y + 3, 2, 3); }
    for (const [a, b, c] of WAVES) if (b > .55) rect('#a9e2f4', (a * 460 + clock * 5 * (c < .5 ? 1 : -1) + 460) % 460 - 40, 184 + (b - .55) * 66, 6 + c * 8, 1);
    const L = [];
    for (const [k, x, y] of [['palm', 58, 134], ['palm2', 92, 108], ['palm', 330, 128], ['palm2', 362, 150], ['tree', 26, 92], ['tree', 128, 66], ['tree', 300, 60], ['tree', 348, 84]]) L.push([y, () => pic(k, x, y + 2)]);
    L.push([98, () => pic('hut', 232, 98)]);
    for (let i = 0; i < 9; i++) { const x = 126 + i * 17, bad = i === 1 || i === 2 || i === 6; if (i === 4) continue; L.push([114, () => pic(bad ? 'f0' : i % 3 ? 'f1' : 'f2', x, 114)]); }
    for (const [k, x, y] of [['plank', 118, 164], ['plank', 252, 168], ['crate', 274, 160], ['barrel', 100, 156]]) L.push([y, () => pic(k, x, y)]);
    // the fire ring
    const fx = 188, fy = 138; L.push([fy, () => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; rect('#2a2433', fx + Math.cos(a) * 10 - 3, fy - 2 + Math.sin(a) * 5 - 2, 6, 5); rect(i % 2 ? '#8d8a9c' : '#a9a6b6', fx + Math.cos(a) * 10 - 2, fy - 2 + Math.sin(a) * 5 - 1, 4, 3); } rect('#2b1d16', fx - 6, fy - 3, 12, 2); rect('#46301f', fx - 4, fy - 5, 9, 2); if (o.lit > 0) fire(fx, fy - 3, o.lit, 1.5); else { rect('#6d6a75', fx - 3, fy - 2, 6, 1); } }]);
    for (const [x, y, k, row = 4] of o.dead || []) L.push([y, () => { g.save(); const w = wl(x); if (y > w) { g.beginPath(); g.rect(x - 24, 0, 48, Math.round(w + (y - w) * .1)); g.clip(); } frm(k, Math.floor(clock * 5 + x) % 4, row, x, y); g.restore(); }]);
    const h = o.hero; if (h) L.push([h[1], () => { if (h[4]) { g.save(); g.translate(Math.round(h[0]), Math.round(h[1] - 5)); g.rotate(Math.PI / 2); frm('hero', 0, 0, 0, 14); g.restore(); } else frm(h[3] ? 'herow' : 'hero', Math.floor(clock * (h[3] ? 8 : 2)) % (h[3] ? 4 : 2), h[2], h[0], h[1]); }]);
    L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());
    if (o.night > 0) { if (!LAMPS[0]) { LAMPS[0] = document.createElement('canvas'); LAMPS[0].width = W; LAMPS[0].height = H; } const c = LAMPS[0].getContext('2d'); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); c.fillStyle = `rgba(16,24,66,${.62 * o.night})`; c.fillRect(0, 0, W, H);
      if (o.lit > 0) { c.globalCompositeOperation = 'destination-out'; const r = 26 + 86 * o.lit + Math.sin(clock * 9) * 2, q = c.createRadialGradient(fx, fy - 6, 4, fx, fy - 6, r); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(.5, 'rgba(0,0,0,.75)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H); }
      g.drawImage(LAMPS[0], 0, 0); if (o.lit > 0) glowAt(fx, fy - 6, 80 * o.lit + 10, '255,150,60', .34 * o.lit);
      for (const [x, y] of o.dead || []) if (y < wl(x) + 14) { glowAt(x, y - 21, 7, '255,70,60', .5 * o.night); } }
    if (o.warm > 0) { g.globalAlpha = o.warm; rect('#ff9a5a', 0, 0, W, H); g.globalAlpha = 1; }
  }
  // ---------- scenes: draw(t, at, length); at[i] is when line i starts ----------
  const FL = [.9, 3.1, 5.2, 7.6, 9.8], flash = () => SET.flash === false || reduce ? 0 : FL.reduce((m, s) => Math.max(m, t > s && t < s + .5 ? (1 - (t - s) / .5) * (t - s < .08 ? .7 : .45) : 0), 0);
  const thunders = FL.map(s => [s + .25, () => thunder()]);
  const isle = (x, y, r, c) => { g.fillStyle = '#8a6a3c'; g.beginPath(); g.ellipse(x, y, r + 2, r * .66 + 2, 0, 0, 6.29); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * .66, 0, 0, 6.29); g.fill(); g.fillStyle = 'rgba(70,48,24,.35)'; g.fillRect(x - r * .4 | 0, y - 1 | 0, r * .5 | 0, 1); g.fillRect(x | 0, y + r * .2 | 0, r * .45 | 0, 1); };
  const ISL = [[192, 88, 17, '#a9b468'], [132, 58, 11, '#b9bd6a'], [192, 38, 11, '#cfd6cf'], [252, 58, 12, '#8f8175'], [258, 112, 11, '#7f9f5a'], [196, 138, 10, '#b7a970'], [126, 114, 11, '#9c97a6']];
  const S = {
    chart: { caps: ['Seven islands lie far out at sea. Supply ships brought them food, letters and lamp oil.', 'Eight winters ago the ships stopped coming. The lighthouse ran out of oil and went dark.', 'Since then, forty ships have sailed out to help. Not one has come back.'],
      draw(at) {
        rect('#d9bf8b', 0, 0, W, H); for (let i = 0; i < 160; i++) { g.globalAlpha = .25; rect(i % 2 ? '#c4a56c' : '#e8d3a4', (i * 97) % W, (i * 61) % H, 5 + i % 9, 1); } g.globalAlpha = .3; for (let x = 24; x < W; x += 48) rect('#8a6a3c', x, 0, 1, H); for (let y = 8; y < H; y += 48) rect('#8a6a3c', 0, y, W, 1); g.globalAlpha = 1;
        g.fillStyle = '#b08a52'; g.beginPath(); g.moveTo(0, 0); g.lineTo(52, 0); g.lineTo(44, 36); g.lineTo(60, 70); g.lineTo(40, 104); g.lineTo(56, 150); g.lineTo(38, 190); g.lineTo(48, H); g.lineTo(0, H); g.fill(); g.strokeStyle = '#6d4c26'; g.lineWidth = 2; g.stroke();
        for (const [a, b] of [[46, 60], [44, 108], [50, 152]]) { g.strokeStyle = '#7a4a28'; g.lineWidth = 1; g.setLineDash([3, 4]); g.lineDashOffset = -clock * (t < at[1] ? 9 : 0); g.globalAlpha = t < at[1] ? .9 : .35; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(110, b - 14, 176, 86); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1;
        ISL.forEach(([x, y, r, c], i) => { isle(x, y, r, c); const off = at[1] + 1.2 + (i ? i * .45 : 3.4), on = t < off ? 1 : Math.max(0, 1 - (t - off) / .5); rect('#3a2a1c', x - 2, y - 14, 4, 12); rect(on > .3 ? '#fff0a0' : '#5a4a3a', x - 2, y - 18, 4, 4); if (on > 0) glowAt(x, y - 16, 18 + Math.sin(clock * 5 + i) * 1.5, '255,190,60', .8 * on); });
        const n = Math.floor(cl((t - at[2] - .5) / 3.2) * 40); for (let i = 0; i < n; i++) { const [x, y] = LOST[i]; for (let k = -2; k <= 2; k++) { rect('#a3231d', x + k, y + k, 1, 1); rect('#a3231d', x + k, y - k, 1, 1); } }
        const k = cl((t - at[1]) / 4) * .45; g.globalAlpha = k; g.globalCompositeOperation = 'multiply'; rect('#5a5c86', 0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      }, ev: at => [...Array.from({ length: 10 }, (_, i) => [at[2] + .5 + i * .32, () => tick1(300 - i * 9)])] },
    petrel: { caps: ['You are the captain of the Petrel, ship number forty-one.', 'You carry twelve crew, a hold full of lamp oil and one order: find out who is still alive, and light the harbor again.'],
      draw(at, len) { const k = t / len, y = HZ + 34 + Math.sin(clock * 1.4) * 1.6; sky(.95 - k * .25, 0, 0); glowAt(120, HZ - 4, 90, '255,200,120', .5); rect('#fff0c0', 108, HZ - 12, 24, 12); rect('#fff0c0', 112, HZ - 15, 16, 4); sea(.9 - k * .2); for (let y2 = HZ + 2; y2 < H; y2 += 3) { g.globalAlpha = .35; rect('#ffe9b0', 120 - (y2 - HZ) * .3 + Math.sin(clock * 2 + y2) * 3, y2, 8 + (y2 - HZ) * .5, 1); } g.globalAlpha = 1;
        const x = lerp(172, 206, k); petrel(x, y, Math.sin(clock * 1.1) * .02); sea2(y - 3, .85); bow(x, y - 3, 150, 1); for (let i = 0; i < 4; i++) { const gx = (clock * 9 + i * 63) % 440 - 30, gy = 30 + i * 11 + Math.sin(clock * 2 + i) * 4, w = Math.sin(clock * 7 + i * 2) > 0 ? -1 : 1; rect('#fdf6e3', gx - 3, gy + w, 3, 1); rect('#fdf6e3', gx + 1, gy + w, 3, 1); rect('#fdf6e3', gx, gy, 1, 1); } }, ev: () => [[1, () => bell()], [1.6, () => bell()]] },
    storm: { caps: ['On the third night, a storm closed in.', 'Then Jun, your youngest sailor, called down from the mast: "Light ahead, Captain!"', 'It was right where the harbor should be. You steered straight for it.'],
      draw(at, len) { const f = flash(), y = HZ + 32 + Math.sin(clock * 2.3) * 5, x = lerp(150, 178, t / len), a = Math.sin(clock * 1.9) * .1; sky(0, f, 0, 0); clouds(.95, 2.2); sea(0, HZ, 2.6);
        const k = ease((t - at[1]) / 1.5); if (k > 0) { const lx = 300 - k * 14; glowAt(lx, HZ - 10, 30 + Math.sin(clock * 3) * 3, '255,200,90', .9 * k); rect('#fff3c4', lx - 1, HZ - 11, 3, 3); for (let i = 0; i < 9; i++) { g.globalAlpha = .55 * k * (1 - i / 10); rect('#ffd97a', lx - 5 - i + Math.sin(clock * 3 + i) * 3, HZ + 3 + i * 5, 10 + i * 2, 1); } g.globalAlpha = 1; }
        petrel(x, y, a, 1, .62 - f * .5); if (k > 0) { g.save(); g.translate(x, y); g.rotate(a); rect('#1b2348', 6, -85, 4, 7); rect('#f0c08a', 6, -88, 4, 3); rect('#4a2c1a', 6, -89, 4, 1); rect('#1b2348', 10, -84, 5, 1); g.restore(); } sea2(y - 3, .9, 2.6); bow(x, y - 3, 150, 0); rain(1); }, ev: () => thunders },
    lantern: { caps: ['But it was not the lighthouse. The light was moving.', 'It was a woman carrying a lantern, walking on the water. She was leading you onto the rocks.'],
      draw(at, len) { const f = flash() * .8, k = ease((t - at[1] + .6) / 2.2), hit = cl((t - len + .55) / .3); sky(0, f, 0, 0); clouds(.95, 1.6); sea(0, HZ, 1.8);
        for (const [x, h, w] of [[196, 20, 16], [222, 34, 20], [292, 40, 24], [318, 24, 18]]) { g.globalAlpha = .35 + f + k * .5; g.fillStyle = '#101830'; g.beginPath(); g.moveTo(x - w, HZ + 22); g.lineTo(x - w * .3, HZ + 22 - h); g.lineTo(x + w * .2, HZ + 22 - h * .7); g.lineTo(x + w, HZ + 22); g.fill(); g.globalAlpha = 1; rect('#7fb0c9', x - w, HZ + 21 + Math.sin(clock * 3 + x), w * 2, 1); }
        const x = 252 - (1 - k) * 6 + Math.sin(clock * .7) * 3, y = HZ + 44; if (k > 0) { g.globalAlpha = k; frm('mother', Math.floor(clock * 5) % 4, 7, x, y, 112, 128, 56, 112); g.globalAlpha = 1; }
        glowAt(x - 22, y - 38, 34 + k * 26 + Math.sin(clock * 6) * 2, '255,190,80', .75 - k * .4); if (k < 1) { g.globalAlpha = 1 - k; rect('#fff3c4', x - 24, y - 40, 4, 4); g.globalAlpha = 1; }
        for (let i = 0; i < 8; i++) { g.globalAlpha = .5 * (1 - i / 9); rect('#ffd97a', x - 32 - i + Math.sin(clock * 3 + i) * 3, y + 4 + i * 4, 22 + i * 2, 1); } g.globalAlpha = 1;
        const sx = lerp(58, 118, t / len), sy = HZ + 58; petrel(sx, sy + Math.sin(clock * 2.3) * 3, Math.sin(clock * 1.9) * .07 + hit * .2, 1, .55 - f * .4); sea2(sy - 3, .92, 1.8); bow(sx, sy - 2, 150, 0); rain(.8); if (hit > 0 && !reduce) { g.globalAlpha = hit * .8; rect('#e8f0ff', 0, 0, W, H); g.globalAlpha = 1; } }, ev: (at, len) => [...thunders.slice(0, 3), [at[1] - .3, () => hum()], [len - .45, () => crash()]] },
    wreck: { caps: ['The Petrel broke in two on the reef. In the dark water you lost sight of your crew, one by one.', 'You held on to a plank until morning.'],
      draw(at, len) { const d = ease((t - at[1] + 1) / 3) * .8, bob = Math.sin(clock * 1.6) * 1.5; sky(d, 0, 0, 0); clouds(.85 * (1 - d * .6), .7); sea(d, HZ, 1.3);
        if (ok('ship')) { const im = shaded(.55 * (1 - d * .8)); for (const [sx, w, x, a, dy] of [[0, 70, 150, -.32, 14], [70, 65, 236, .4, 20]]) { g.save(); g.translate(x, HZ + 12 + dy + bob * .5 + t * .7); g.rotate(a); g.drawImage(im, sx, 0, w, 100, -w / 2, -92, w, 100); g.restore(); } }
        sea2(HZ + 12, 1, 1.3, d); for (const [x, h, w] of [[104, 22, 16], [192, 18, 22], [286, 28, 20]]) { g.fillStyle = mix('#141c36', '#4a4058', d); g.beginPath(); g.moveTo(x - w, HZ + 24); g.lineTo(x - w * .3, HZ + 24 - h); g.lineTo(x + w * .3, HZ + 24 - h * .75); g.lineTo(x + w, HZ + 24); g.fill(); rect('#cfe6f0', x - w, HZ + 23 + Math.sin(clock * 3 + x), w * 2, 1); }
        const px = lerp(172, 200, t / len), py = 170 + bob * 1.6; for (const [x, y] of [[96, 164], [270, 162], [318, 182], [62, 184]]) pic('plank', x + Math.sin(clock + x) * 3, y + Math.sin(clock * 1.7 + x) * 1.5); g.save(); g.translate(px, py); g.scale(1.6, 1.4); if (ok('plank')) g.drawImage(IM.plank, -12, -6); g.restore(); g.save(); g.translate(Math.round(px + 2), Math.round(py - 6)); g.rotate(Math.PI / 2 - .1); frm('hero', 0, 0, 0, 14); g.restore(); for (let i = 0; i < 12; i++) rect(mix('#bfe3f2', '#fff0d0', d), px - 26 + i * 4.6, py + 3 + Math.sin(clock * 4 + i), 4, 2); rain(1 - d * 1.6); }, ev: () => [[1.2, () => thunder()], [3.4, () => bell(.5)]] },
    shore: { caps: ['The sea left you here, on Harbor Isle.', 'Somebody lived in this camp once. Now the hut is empty, the fence is broken and the fire is cold.'],
      draw(at, len) { const up = at[1] - .3, w = ease((t - up - .5) / 3.4), walk = t > up + .5 && w < 1; camp({ night: 0, lit: 0, warm: .16 * (1 - t / len), hero: t < up ? [160, 168, 0, 0, 1] : [lerp(160, 176, w), lerp(166, 148, w), 4, walk] }); }, ev: () => [[.5, () => gull()], [3, () => gull()]] },
    night: { caps: ['At night, the drowned walk out of the sea. Some of them still wear your crew\'s caps.', 'The dead are drawn to fire. But so are the living, and so are ships. So you light one anyway.'],
      draw(at, len) { const li = ease((t - at[1] - 3) / 1.2), D = [[150, 0, 'sailor'], [232, .8, 'sailor'], [204, 1.7, 'drowned'], [268, 2.2, 'drowned'], [118, 2.8, 'sailor']].map(([x, d, k]) => { const u = cl((t - .6 - d) / 7.5); return [x + (192 - x) * u * .08, 208 - u * 38 + li * 7, k]; }); camp({ night: ease(t / 1.2 + .3), lit: li, hero: [172, 134, li > 0 ? 0 : 0, 0], dead: D }); }, ev: at => [[1.2, () => groan(0)], [2.4, () => groan(.2)], [4.2, () => groan(.1)], [at[1] + 3, () => whoosh()]] },
    beacons: { caps: ['Keep this fire burning. Then sail to the other six islands and light their old beacons.', 'Seven lights in a line will bring a rescue ship in safely. But the woman with the lantern wants no one to leave.'],
      draw(at, len) { const n = beaconRow(0, i => ease((t - 1.6 - i * .62) / .5)); const k = ease((t - at[1] - .3) / 2); if (k > 0) { const sx = lerp(420, 318, ease((t - at[1]) / 5)); petrel(sx, HZ + 26, 0, .42, .4); const m = ease((t - at[1] - 2.6) / 1.6); if (m > 0) { const x = 136 + Math.sin(clock * .5) * 2, y = 196; g.globalAlpha = m; frm('mother', Math.floor(clock * 5) % 4, 1, x, y, 112, 128, 56, 112); g.globalAlpha = 1; glowAt(x + 20, y - 40, 34, '255,190,80', .3 * m); } } }, ev: at => [...[0, 1, 2, 3, 4, 5].map(i => [1.6 + i * .62, () => ting(i)]), [at[1] + 2.7, () => hum()]] },
    title: { caps: [''], len: 9, title: 1, draw() { const k = ease(t / 5); camp({ night: 1 - k * .45, lit: 1, warm: .1 * k, hero: [170, 142, 1, 0] }); const q = g.createLinearGradient(0, 0, 0, 130); q.addColorStop(0, 'rgba(6,8,26,.82)'); q.addColorStop(.75, 'rgba(6,8,26,.62)'); q.addColorStop(1, 'rgba(6,8,26,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 130); }, ev: () => [[.3, () => chime()]] },
    // the short version, for people who know the story
    recapA: { caps: ['A woman with a lantern led forty-one ships onto these rocks. Yours was the last.'], draw(at, len) { S.lantern.draw([0, 1.2], len); }, ev: () => [...thunders.slice(0, 2), [1.4, () => hum()]] },
    recapB: { caps: () => recapLines(), draw() { const n = RECAP ? RECAP.lit || [] : []; beaconRow(0, i => n.includes(i) ? ease((t - .5 - i * .3) / .5) : 0); }, ev: () => [[1, () => ting(2)]] },
  };
  // a strip of sea drawn over the ship's hull, so she sits in the water
  function sea2(y, a, rough = 1, dawn) { const d = dawn ?? (list[si] === S.petrel ? .8 : 0); g.save(); g.beginPath(); g.rect(0, y, W, H - y); g.clip(); g.globalAlpha = a; sea(d, y, rough); g.restore(); }
  const ROW = [['b0', 108], ['b1', 134], ['b2', 160], ['lh', 192], ['b3', 226], ['b4', 254]]; // left to right on the horizon
  const RID = [0, 1, 2, 5, 3, 4]; // the same order as the story: palm, reef, jungle, frost, iron, light
  function beaconRow(dawn, on) {
    sky(dawn, 0, 0); clouds(.3, .3); sea(dawn);
    ROW.forEach(([k, x], j) => { const i = RID[j], q = on(i), hill = k === 'lh' ? 12 : 7, y = HZ - hill + 3; g.fillStyle = '#101c30'; g.beginPath(); g.ellipse(x, HZ + 1, k === 'lh' ? 24 : 16, hill, 0, Math.PI, 0); g.fill(); pic(k === 'lh' && q > .5 ? 'lhon' : k, x, y + 2, k === 'lh' ? 34 : 17, .6 * (1 - q));
      const ty = k === 'lh' ? y - 62 : y - 25; if (q > 0) { if (k !== 'lh') fire(x, ty + 1, q * .5, .8); glowAt(x, ty, 14 + q * 18 + Math.sin(clock * 7 + i) * 1.5, '255,180,80', .8 * q); for (let r = 0; r < 9; r++) { g.globalAlpha = .5 * q * (1 - r / 10); rect('#ffc36a', x - 4 - r * .4 + Math.sin(clock * 3 + r + i) * 2, HZ + 4 + r * 5, 8 + r * .8, 1); } g.globalAlpha = 1; } });
  }
  // ---------- your own game, in a sentence or two ----------
  let RECAP = null; const RKEY = 'llh-recap';
  function recapLines() { const r = RECAP; if (!r || !r.day) return ['Keep the fire burning, light the six beacons and bring a ship in.']; const n = (r.lit || []).length, w = r.who || [], ppl = w.length ? w.length > 2 ? `${w[0]}, ${w[1]} and ${w.length - 2} more keep the fire with you.` : `${w.join(' and ')} ${w.length > 1 ? 'keep' : 'keeps'} the fire with you.` : 'You keep the fire alone.';
    return [r.won ? `Day ${r.day} on Harbor Isle. The harbor is lit again.` : `Day ${r.day} on Harbor Isle. ${n ? `${n} of the 6 beacons ${n > 1 ? 'are' : 'is'} burning again.` : 'The six beacons are still dark.'}`, `${ppl}${r.next && !r.won ? ` Next: ${r.next[0].toLowerCase()}${r.next.slice(1)}.` : ''}`]; }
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
  const tone = (f, v, d, type = 'sine', at = 0) => { if (!ac) return; const n = ac.currentTime + at, o = ac.createOscillator(), gg = ac.createGain(); o.type = type; o.frequency.value = f; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(v, n + Math.min(.05, d / 4)); gg.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(gg); gg.connect(master); o.start(n); o.stop(n + d + .1); };
  const bell = (v = 1) => { tone(880, .07 * v, 2.4); tone(2210, .03 * v, 1.2); }, ting = i => tone([392, 440, 523, 587, 659, 784][i] || 523, .07, 1.6, 'triangle'), tick1 = f => tone(f, .05, .12, 'square'), hum = () => [220, 277, 330].forEach((f, i) => tone(f, .05, 3.2, 'sine', i * .35)), gull = () => [0, .22, .4].forEach(a => tone(1250 - a * 700, .02, .2, 'triangle', a)), crash = () => { thunder(); whoosh(); };
  function thunder() { if (!ac) return; const s = ac.createBufferSource(); s.buffer = noiseBuf(); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; const gg = ac.createGain(), n = ac.currentTime; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.5, n + .05); gg.gain.exponentialRampToValueAtTime(.001, n + 2.6); s.connect(f); f.connect(gg); gg.connect(master); s.start(); s.stop(n + 2.7); }
  function groan(d) { if (!ac) return; const n = ac.currentTime + d, o = ac.createOscillator(), v = ac.createOscillator(), vg = ac.createGain(), f = ac.createBiquadFilter(), gg = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95 + Math.random() * 30, n); o.frequency.linearRampToValueAtTime(70, n + 1.6); v.frequency.value = 6; vg.gain.value = 6; v.connect(vg); vg.connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 420; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.06, n + .4); gg.gain.linearRampToValueAtTime(0, n + 1.7); o.connect(f); f.connect(gg); gg.connect(master); o.start(n); v.start(n); o.stop(n + 1.8); v.stop(n + 1.8); }
  function whoosh() { if (!ac) return; const s = ac.createBufferSource(); s.buffer = noiseBuf(); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; const gg = ac.createGain(), n = ac.currentTime; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.25, n + .15); gg.gain.exponentialRampToValueAtTime(.001, n + 1.2); s.connect(f); f.connect(gg); gg.connect(master); s.start(); s.stop(n + 1.3); if (third) third.frequency.linearRampToValueAtTime(277.2, n + 2); }
  function crackle() { if (!ac) return; const n = ac.currentTime + Math.random() * .2, o = ac.createBufferSource(); o.buffer = noiseBuf(); const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2000; const gg = ac.createGain(); gg.gain.setValueAtTime(.08, n); gg.gain.exponentialRampToValueAtTime(.001, n + .05); o.connect(f); f.connect(gg); gg.connect(master); o.start(n, Math.random()); o.stop(n + .06); }
  function chime() { if (!ac) return; [523.3, 659.3, 784, 1046.5].forEach((f, i) => { const n = ac.currentTime + i * .18, o = ac.createOscillator(), gg = ac.createGain(); o.type = 'sine'; o.frequency.value = f; gg.gain.setValueAtTime(0, n); gg.gain.linearRampToValueAtTime(.07, n + .02); gg.gain.exponentialRampToValueAtTime(.001, n + 2.2); o.connect(gg); gg.connect(master); o.start(n); o.stop(n + 2.3); }); }
  // ---------- running it ----------
  const FULL = ['chart', 'petrel', 'storm', 'lantern', 'wreck', 'shore', 'night', 'beacons', 'title'], SHORT = ['recapA', 'recapB', 'title'];
  const caps = s => s._c || (s._c = typeof s.caps === 'function' ? s.caps() : s.caps);
  // each line stays up long enough to read it
  const timing = s => { if (s._at) return s; let q = .5; s._at = []; for (const c of caps(s)) { s._at.push(q); q += c ? 1.2 + c.split(' ').length * .21 : 0; } s._len = s.len || q + .5; s._ev = s.ev ? s.ev(s._at, s._len) : []; return s; };
  const capAt = s => s._at.reduce((m, a, i) => t >= a ? i : m, -1);
  const PAN = { storm: 58, lantern: 66, recapA: 66, beacons: 52, shore: 48, night: 48 }; // which part of the picture a tall phone shows
  function scene(i) { cv.style.objectPosition = `${PAN[list[i].k] ?? 50}% 50%`; si = i; t = 0; fired = {}; timing(list[i]); dots.innerHTML = list.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'was' : ''}"></i>`).join(''); next.hidden = !!list[i].title; }
  function step() { const s = list[si]; if (ending || done) return; if (s.title) return end(); const c = capAt(s); if (c + 1 < s._at.length) t = s._at[c + 1]; else scene(si + 1); }
  function tick(now) {
    const dt = isUpright() ? 0 : Math.min(.05, (now - last) / 1000 || 0); last = now; raf = requestAnimationFrame(tick);
    if (left > 0 && (wait += dt) < 5) { rect('#000000', 0, 0, W, H); return; }
    t += dt; clock += dt; let s = list[si]; if (!ending && t > s._len) { if (si + 1 < list.length) { scene(si + 1); s = list[si]; } else ending = .001; }
    s._ev.forEach(([at, fn], i) => { if (t >= at && !fired[i]) { fired[i] = 1; if (ac && t - at < .6) fn(); } });
    if (ac && (s.title || s === S.night && t > s._at[1] + 3.2) && Math.random() < dt * 9) crackle();
    const ci = capAt(s), k = si + ':' + ci, txt = ci < 0 || t > s._len - .5 ? '' : caps(s)[ci];
    if (k + !txt !== capK) { capK = k + !txt; if (txt) cap.textContent = txt; cap.classList.toggle('on', !!txt); cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in'); }
    ttl.classList.toggle('on', !!s.title && t > .5); press.classList.toggle('on', !!s.title && t > 1.6 && !ending);
    if (ending) { ending += dt / .7; if (ending >= 1) return finish(); ov.style.opacity = String(1 - Math.max(0, ending - .4) / .6); }
    g.globalAlpha = 1; g.imageSmoothingEnabled = false; s.draw(s._at, s._len);
    const blk = Math.max(1 - t / .6, s.title ? 0 : (t - s._len + .5) / .5, ending); if (blk > 0) { g.globalAlpha = Math.min(1, blk); rect('#000000', 0, 0, W, H); g.globalAlpha = 1; }
  }
  function finish() {
    cancelAnimationFrame(raf); done = true; window.INTRO_ON = false; ov.hidden = true; ov.style.opacity = ''; if (full && list[si].title) window.STORYSEEN = 1; if (full) try { localStorage.setItem('llh-story1', '1'); } catch (e) {}
    if (ac) { const a = ac; master.gain.linearRampToValueAtTime(0, a.currentTime + .4); setTimeout(() => a.close().catch(() => {}), 600); ac = null; pad = []; third = null; }
    const f = !$('login').hidden ? $('luser') : !$('title').hidden ? $('play') : null; if (f) f.focus({ preventScroll: true });
    onEnd && onEnd();
  }
  function end() { if (!done && !ending) ending = .001; }
  function play(cb, all) {
    load(); let seen = 0; try { seen = localStorage.getItem('llh-story1'); RECAP = JSON.parse(localStorage.getItem(RKEY) || 'null'); } catch (e) {}
    full = !!all || !seen; list = (full ? FULL : SHORT).map(k => { const s = S[k]; s.k = k; delete s._c; delete s._at; return s; });
    onEnd = cb; done = false; window.INTRO_ON = true; clock = 0; wait = 0; last = performance.now(); capK = ''; ending = 0; scene(0);
    ov.hidden = false; cap.textContent = ''; ttl.classList.remove('on'); press.classList.remove('on');
    press.textContent = INPUT === 'touch' ? 'Tap to begin' : INPUT === 'pad' ? 'Press Ⓐ to begin' : 'Press any key to begin';
    snd.hidden = !!muted; try { audioOn(); if (ac && ac.state !== 'running') { ac.close().catch(() => {}); ac = null; pad = []; third = null; snd.hidden = !!muted; } } catch (e) {}
    next.focus({ preventScroll: true }); raf = requestAnimationFrame(tick);
  }
  // tap, click or any key: the next line. Skip or Escape: straight to the game
  skip.onclick = e => { e.stopPropagation(); end(); };
  next.onclick = e => { e.stopPropagation(); if (!ac) audioOn(); step(); };
  snd.onclick = e => { e.stopPropagation(); audioOn(); };
  ov.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; if (!ac && !muted) audioOn(); if (clock > .4) step(); });
  addEventListener('keydown', e => {
    if (done) return; if (e.key === 'Tab') return; if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === skip) { e.preventDefault(); e.stopImmediatePropagation(); return end(); } e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return; if (e.key === 'm' || e.key === 'M') { audioOn(); return; } if (e.key === 'Escape') return end();
    if (!ac && !muted) audioOn(); if (clock > .4) step();
  }, true);
  return { play, end, step, scene: i => scene(i), get on() { return !done; }, get t() { return t; }, set t(v) { t = v; }, get info() { return { si, n: list.length, len: list[si]?._len, at: list[si]?._at, full, total: list.reduce((a, s) => a + timing(s)._len, 0) }; }, RKEY };
})();
// ---- every time the game opens; Settings can turn it off ----
{
  let off = SET.intro === false; try { off = off || localStorage.getItem('llh-nointro') === '1' || /[?&]nointro\b/.test(location.search); } catch (e) {}
  if (!off) INTRO.play();
  const lab = el('label', { class: 'chk', html: '<input type="checkbox" id="s_intro"> Play the intro when the game opens' }); $('s_flash').closest('label').after(lab);
  const box = $('s_intro'); box.checked = SET.intro !== false; box.onchange = e => { SET.intro = e.target.checked; saveSet(); };
  const b = el('button', { class: 'btn', id: 'tintro', text: 'Watch intro' }); $('tlogout').after(b);
  b.onclick = () => INTRO.play(null, true);
}
XT.intro = INTRO;
