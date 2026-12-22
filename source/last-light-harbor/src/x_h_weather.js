// ================= weather =================
// The sky changes through the day: clear, cloudy, rain, storms, morning fog and wind. Weather fades in
// and out over a few seconds, darkens and greys the island, hides the sun's shadows, sends the clouds
// racing with the wind and plays rain and wind sound. Rain waters crops and makes fish bite sooner;
// storms throw lightning that can strike the dead. Snow falls instead of rain on Frostfang Isle.
const WX = {
  clear:  { n: 'Clear',  tag: '',       oc: 0,   rain: 0,   wind: .12, fog: 0 },
  cloudy: { n: 'Cloudy', tag: 'CLOUDY', oc: .6,  rain: 0,   wind: .3,  fog: 0 },
  rain:   { n: 'Rain',   tag: 'RAIN',   oc: .82, rain: .55, wind: .3,  fog: .06 },
  storm:  { n: 'Storm',  tag: 'STORM',  oc: 1,   rain: 1,   wind: 1,   fog: .1, bolt: 1 },
  fog:    { n: 'Fog',    tag: 'FOG',    oc: .5,  rain: 0,   wind: .05, fog: .62 },
  windy:  { n: 'Windy',  tag: 'WINDY',  oc: .12, rain: 0,   wind: .9,  fog: 0 },
};
const WXMSG = { cloudy: 'Clouds roll in over the island', rain: 'Rain! Crops grow faster and fish bite sooner', storm: 'A storm breaks! Lightning strikes the dead. Stay off the open beach', fog: 'Fog rolls in off the sea', windy: 'The wind picks up', clear: 'The sky clears' };
let CLX = 0, CLY = 0, BOLT = null, wxLast = 0;
const DROPS = [], SPL = [], LEAF = [], SCORCH = [];
function wxState() {
  const x = G && G.x; if (!x) return null;
  if (!x.wx || !WX[x.wx.k]) x.wx = { k: 'clear', tk: 'clear', amt: 1, T: 50, dir: 1, wet: 0 };
  if (!WX[x.wx.tk]) x.wx.tk = x.wx.k;
  return x.wx;
}
const WXO = { k: 'clear', oc: 0, rain: 0, wind: .12, fog: 0, bolt: 0, wet: 0, dir: 1, snow: false };
function wxNow() {
  const w = wxState(), o = WXO;
  if (!w) { o.k = 'clear'; o.oc = o.rain = o.fog = o.bolt = o.wet = 0; o.wind = .12; o.snow = false; return o; }
  const d = WX[w.k], a = Math.max(0, Math.min(1, w.amt));
  o.k = w.k; o.oc = d.oc * a; o.rain = d.rain * a; o.wind = .12 + (d.wind - .12) * a; o.fog = d.fog * a; o.bolt = d.bolt && a > .6 ? 1 : 0;
  o.wet = w.wet || 0; o.dir = w.dir || 1; o.snow = G.isle > 0 && ISLES[G.isle] && ISLES[G.isle].kind === 'frost' || seasonSnow();
  return o;
}
// ---- choosing the weather ----
function wxPick(w) {
  if (G.day < 2) return 'clear';
  if (w.then) { const t = w.then; w.then = null; return t; }
  const s = G.phase === 'day' ? G.t / G.dayLen : 1;
  const W = { clear: 34, cloudy: 22, rain: 15, storm: 8, fog: s < .35 ? 12 : 0, windy: 12 };
  seasonWx(W); W[w.k] = (W[w.k] || 0) + 10;   // weather likes to linger
  let r = rand() * Object.values(W).reduce((a, b) => a + b, 0), k = 'clear';
  for (const [kk, v] of Object.entries(W)) if ((r -= v) < 0) { k = kk; break; }
  // rain and storms build up through clouds, storms ease off through rain
  if ((k === 'rain' || k === 'storm') && !['cloudy', 'rain', 'storm', 'windy'].includes(w.k)) { w.then = k; k = 'cloudy'; }
  if (k === 'storm' && w.k === 'cloudy' && rand() < .5) { w.then = 'storm'; k = 'rain'; }
  if (w.k === 'storm' && (k === 'clear' || k === 'fog')) k = 'rain';
  if (k === 'fog' && w.k !== 'clear' && w.k !== 'cloudy') k = 'cloudy';
  return k;
}
function wxSunrise() {
  const w = wxState(); if (!w || G.day < 2) return;
  if (rand() < .2 && w.k !== 'storm') { w.tk = 'fog'; w.T = 30 + rand() * 25; w.then = null; }   // misty mornings
  else w.T = Math.min(w.T, 6 + rand() * 20);
}
function updateWeather(dt) {
  const w = wxState(); if (!w || G.visit) return;
  const o = wxNow();
  CLX += dt * 7 * (1 + 2.4 * o.wind) * o.dir; CLY += dt * 3 * (1 + o.wind);
  if (wxShared()) wxFollow(w); else {
  if (w.tk !== w.k) { w.amt -= dt / 6; if (w.amt <= 0) { const prev = w.k; w.k = w.tk; w.amt = 0; wxAnnounce(w.k, prev); } }
  else w.amt = Math.min(1, w.amt + dt / 6);
  if ((w.T -= dt) <= 0) { const k = wxPick(w); w.T = w.then ? 12 + rand() * 10 : 40 + rand() * 65; if (k !== w.k) { w.tk = k; if (rand() < .35) w.dir = -w.dir; } }
  if (w.k === 'fog' && G.phase === 'day' && G.t > G.dayLen * .5 && w.tk === 'fog') { w.tk = 'clear'; w.T = 40 + rand() * 30; }   // the sun burns the fog off
  // the ground soaks up rain and dries in the sun
  w.wet = Math.max(0, Math.min(1, (w.wet || 0) + dt * (o.rain > .1 ? o.rain * .07 : -(G.phase === 'day' ? .012 + .01 * (1 - o.oc) : .003))));
  }
  if (o.rain > .1) {
    const p = G.p; if (p.fish > .15) p.fish = Math.max(.1, p.fish - dt * .8 * o.rain);
  }
  updateWater(dt);
  if (BOLT) { BOLT.t += dt; if (BOLT.t > .9) BOLT = null; }
  if (wxShared()) wxFarBolt(dt, o); else if (o.bolt && G.p.layer === 0) { w.bt = (w.bt ?? 3) - dt; if (w.bt <= 0) { w.bt = 4 + rand() * 9; strike(); } }
}
function wxAnnounce(k, prev) {
  if (G.visit || G.p.layer !== 0) return;
  if (k === 'clear' && !['rain', 'storm', 'fog'].includes(prev)) return;
  const snow = wxNow().snow; toast(snow && (k === 'rain' || k === 'storm') ? (k === 'storm' ? 'A blizzard howls in! Lightning flickers in the snow' : 'Snow starts to fall') : WXMSG[k]);
}
// ---- lightning ----
function strike(at) { // at: the host's lightning, seen by a friend. It hurts nobody a second time
  const p = G.p; let tx = 0, ty = 0, z = null;
  const zs = G.zs.filter(q => q.layer === 0 && q.hp > 0 && !q.under && !q.dormant && vis(q.x, q.y, -12) && Math.hypot(q.x - p.x, q.y - p.y) > 32);
  if (at) { tx = at[0]; ty = at[1]; } else if (zs.length && rand() < .6) { z = zs[Math.floor(rand() * zs.length)]; tx = z.x; ty = z.y; }
  else for (let i = 0; i < 12; i++) { tx = camX + 12 + rand() * (VW - 24); ty = camY + 24 + rand() * (VH - 36); if (Math.hypot(tx - p.x, ty - p.y) > 50) break; }
  const far = at ? !!at[2] || !vis(tx, ty, 40) : !z && rand() < .4; if (!at) coopBolt(tx, ty, far);
  let pts = null, fork = null;
  if (!far) {
    pts = []; const sx = tx + (rand() - .5) * 60, sy = camY - 30, n = 10;
    for (let i = 0; i <= n; i++) { const k = i / n; pts.push([sx + (tx - sx) * k + (i && i < n ? (rand() - .5) * 16 : 0), sy + (ty - sy) * k]); }
    const fi = 3 + Math.floor(rand() * 4), sd = rand() < .5 ? -1 : 1; fork = [pts[fi]];
    for (let i = 1; i < 4; i++) fork.push([pts[fi][0] + sd * i * 6 + (rand() - .5) * 4, pts[fi][1] + i * 8]);
  }
  BOLT = { x: tx, y: ty, pts, fork, t: 0, I: far ? .4 : 1 };
  const dist = Math.hypot(tx - p.x, ty - p.y);
  thunder(far ? 1.4 + rand() * 1.6 : .08 + dist / 420, far ? .45 : 1);
  if (far) return; fxAdd('strike', tx, ty, { layer: 0 });
  if (z) XT.hurt(z, 40 + G.day * 4);
  if (!at) for (const q of G.zs) if (q !== z && q.layer === 0 && q.hp > 0 && Math.hypot(q.x - tx, q.y - ty) < 16) XT.hurt(q, 20);
  for (let i = 0; i < 20; i++) G.parts.push({ x: tx, y: ty - 2, vx: (rand() - .5) * 80, vy: -30 - rand() * 60, life: .3 + rand() * .5, col: i % 3 ? '#fff6c2' : '#9fe8ff', layer: 0 });
  SCORCH.push({ x: tx, y: ty, t: time }); if (SCORCH.length > 14) SCORCH.shift();
  nodeGrid.query(tx - 16, ty - 24, tx + 16, ty + 16, n => { if (n.k === 'tree' && n.hp > 0) n.shake = .7; });
  G.shake = Math.max(G.shake, dist < 90 ? .35 : .12);
}
function wxFlashI() { const b = BOLT; if (!b) return 0; const t = b.t, i = t < .05 ? 1 : t < .09 ? .2 : t < .15 ? .85 : Math.max(0, 1 - (t - .15) / .45); return i * b.I * (SET.flash ? 1 : .3); }
function wxBoltLight() { const b = BOLT, I = wxFlashI(); return b && b.pts && I > .08 ? [b.x, b.y - 4, 280, Math.min(.8, .8 * I), 0] : null; }
function wxLights(lights) { const b = BOLT, I = wxFlashI(); if (b && I > 0) lights.push([b.x, b.y, (b.pts ? 260 : 160) * I, 'white']); }
function wxFlash() {
  const b = BOLT; if (!b || !G || G.p.layer !== 0) return;
  const I = wxFlashI();
  if (b.pts && I > .15 && !wxBolt(b, I)) {
    ctx.save(); ctx.translate(-camX, -camY); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const [w, c] of [[4, 'rgba(140,190,255,.35)'], [2, 'rgba(200,230,255,.8)'], [1, '#ffffff']]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      for (const path of [b.pts, b.fork]) { ctx.beginPath(); path.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
    }
    ctx.restore();
  }
  if (I > 0) { ctx.save(); ctx.fillStyle = `rgba(228,238,255,${(SET.flash ? .5 : .1) * I})`; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
}
// ---- sound: rain hiss, wind and thunder made from filtered noise ----
let NOISE = null, WXA = null;
function noiseBuf() { if (!NOISE) { const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; NOISE = b; } return NOISE; }
function thunder(delay, vol) {
  if (!ac || muted || !SET.sfx) return;
  try {
    const t = ac.currentTime + delay, v = vol * SET.sfx;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf(); s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(vol > .8 ? 1100 : 320, t); f.frequency.exponentialRampToValueAtTime(80, t + 2.6);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.55 * v, t + .04); g.gain.exponentialRampToValueAtTime(.2 * v, t + .6); g.gain.exponentialRampToValueAtTime(.0001, t + 3.2);
    s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + 3.3);
    if (vol > .8) { const c = ac.createBufferSource(), h = ac.createBiquadFilter(), cg = ac.createGain(); c.buffer = noiseBuf(); h.type = 'highpass'; h.frequency.value = 1800;
      cg.gain.setValueAtTime(.3 * v, t); cg.gain.exponentialRampToValueAtTime(.0001, t + .18); c.connect(h).connect(cg).connect(ac.destination); c.start(t); c.stop(t + .2); }
  } catch (e) {}
}
setInterval(() => {
  if (!ac) return;
  try {
    if (!WXA) { const mk = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noiseBuf(); s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(ac.destination); s.start(); return g; };
      WXA = { r: mk('highpass', 1400, .4), r2: mk('bandpass', 600, .6), w: mk('lowpass', 300, .9) }; }
    const on = G && running && !paused && !muted && !G.visit && !(window.Rally && Rally.isOpen) && !(window.Casino && Casino.isOpen);
    const o = wxNow(), cave = G && G.p.layer === 1, v = on ? SET.sfx * (cave ? .25 : 1) : 0, t = ac.currentTime, rain = o.snow ? 0 : o.rain;
    WXA.r.gain.setTargetAtTime(.05 * rain * v, t, .5); WXA.r2.gain.setTargetAtTime(.035 * rain * v, t, .5);
    const ms = performance.now(), gust = .5 + .5 * Math.abs(Math.sin(ms / 1300) * Math.sin(ms / 3100 + 1));
    WXA.w.gain.setTargetAtTime(Math.max(0, o.wind - .12) * .16 * gust * v, t, .6);
  } catch (e) {}
}, 150);
// ---- drawing ----
// greyer, darker light under heavy cloud
function wxOverlay() {
  const o = wxNow(); if (o.oc <= .01) return;
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgba(150,160,184,${.42 * o.oc})`; ctx.fillRect(0, 0, VW, VH);
  if (o.rain > 0) { ctx.fillStyle = `rgba(112,124,150,${.36 * o.rain})`; ctx.fillRect(0, 0, VW, VH); }
  ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = `rgba(128,128,128,${.32 * o.oc})`; ctx.fillRect(0, 0, VW, VH);
  ctx.restore();
}
// puddles that grow as the ground soaks, and scorch marks where lightning hit (drawn on the ground)
function wxGround() {
  const w = wxState(); if (!w) return;
  for (const s of SCORCH) { const a = 1 - (time - s.t) / 30; if (a <= 0 || !vis(s.x, s.y)) continue;
    ctx.fillStyle = `rgba(30,24,28,${.45 * a})`; ctx.beginPath(); ctx.ellipse(s.x, s.y, 7, 3.2, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(30,24,28,${.6 * a})`; ctx.beginPath(); ctx.ellipse(s.x, s.y, 3.5, 1.6, 0, 0, 6.283); ctx.fill(); }
  PUD.length = 0; waterGround(); drawLitter();
  const wet = w.wet || 0; if (wet < .05) return;
  const C = 26, x0 = Math.floor(camX / C), x1 = Math.floor((camX + VW) / C), y0 = Math.floor(camY / C), y1 = Math.floor((camY + VH) / C), grow = Math.min(1, wet * 1.6), a = Math.min(1, wet * 2);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const h = hash(cx * 7 + 3, cy * 13 + 5); if (h > .15) continue;
    const x = Math.round(cx * C + 6 + hash(cx, cy) * (C - 12)), y = Math.round(cy * C + 6 + hash(cy, cx) * (C - 12));
    if (tAt(x, y) < 4 || tAt(x - 7, y) < 4 || tAt(x + 7, y) < 4) continue;
    const r = (3 + h / .15 * 5) * grow; if (r < 1.5) continue;
    PUD.push({ x, y, r });
    ctx.fillStyle = `rgba(92,122,158,${.5 * a})`; ctx.beginPath(); ctx.ellipse(x + .5, y + .5, r, r * .45, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(200,222,248,${.4 * a})`; ctx.fillRect(Math.round(x - r * .45), y - 1, Math.max(1, Math.round(r * .45)), 1);
  }
}
function newDrop(d, snow, init) {
  d.x = camX - 16 + Math.random() * (VW + 32); d.y = camY - 8 + Math.random() * (VH + 24);
  d.life = snow ? 2 + Math.random() * 3 : .26 + Math.random() * .3; d.t = init ? Math.random() * d.life : 0; d.ph = Math.random() * 6.28; d.h = 26 + Math.random() * 14;
  return d;
}
function fogLayer(a, ox, oy) {
  if (wxFog(a, ox, oy)) return;
  ctx.save(); ctx.fillStyle = `rgba(222,228,238,${.36 * a})`; ctx.fillRect(0, 0, VW, VH);
  ctx.globalAlpha = Math.min(1, .55 * a);
  for (let k = 0; k < 5; k++) {
    const y = ((k * 83 + CLY * 2 + oy * .5) % (VH + 80) + VH + 80) % (VH + 80) - 40, w = VW * 1.6, xx = (((CLX * (1 + k * .3) + k * 170 + ox * .5) % (w * .5)) + w * .5) % (w * .5) - w * .5;
    const g = ctx.createLinearGradient(0, y - 30, 0, y + 30); g.addColorStop(0, 'rgba(232,236,244,0)'); g.addColorStop(.5, 'rgba(232,236,244,1)'); g.addColorStop(1, 'rgba(232,236,244,0)');
    ctx.fillStyle = g; ctx.fillRect(xx, y - 30, w, 60);
  }
  ctx.restore();
}
function drawWeather(ox, oy) {
  const o = wxNow(), rdt = Math.max(0, Math.min(.05, time - wxLast)); wxLast = time;
  if (G.p.layer !== 0) return;
  const wind = o.wind * o.dir, snow = o.snow;
  if (o.fog > .01) fogLayer(o.fog, ox, oy);
  // rain or snow
  const want = Math.round((snow ? 320 : 320) * o.rain * VW * VH / 69000);
  while (DROPS.length < want) DROPS.push(newDrop({}, snow, true));
  if (DROPS.length > want) DROPS.length = want;
  if (DROPS.length) {
    ctx.save();
    if (snow) { ctx.fillStyle = '#ffffff';
      for (const d of DROPS) { d.t += rdt; if (d.t >= d.life || d.y > camY + VH + 10) { newDrop(d, true, false); continue; }
        d.x += (wind * 34 + Math.sin(time * 2 + d.ph) * 9) * rdt; d.y += (13 + d.ph * 2) * rdt; wxFlake(d, d.x + ox, d.y + oy); } }
    else {
      ctx.strokeStyle = `rgba(206,222,255,${.35 + .3 * o.rain})`; ctx.lineWidth = 1; ctx.beginPath();
      for (const d of DROPS) {
        d.t += rdt;
        if (d.t >= d.life) { if (SPL.length < 240 && vis(d.x, d.y, 0)) SPL.push({ x: d.x, y: d.y, t: 0, w: tAt(d.x, d.y) <= 1 || PUD.some(q => Math.hypot(d.x - q.x, (d.y - q.y) / .45) < q.r) }); newDrop(d, false, false); continue; }
        // a drop falls toward the spot where it will land; height shows as distance up the screen
        const k = 1 - d.t / d.life, hx = d.x - wind * 22 * k + ox, hy = d.y - d.h * k + oy, sl = 3 + 3 * o.rain;
        wxDrop(d, hx, hy, wind, sl);
      }
      ctx.stroke();
      // splashes: little rings on water, flicks on the ground
      ctx.lineWidth = 1;
      for (let i = SPL.length - 1; i >= 0; i--) { const s = SPL[i]; s.t += rdt; const L = s.w ? .41 : .18; if (s.t > L) { SPL.splice(i, 1); continue; }
        const X = Math.round(s.x + ox), Y = Math.round(s.y + oy);
        if (wxSplash(s, X, Y)) continue;
        if (s.w) { const r = 1 + s.t * 9; ctx.strokeStyle = `rgba(225,240,255,${.6 * (1 - s.t / L)})`; ctx.beginPath(); ctx.ellipse(X + .5, Y + .5, r, r * .45, 0, 0, 6.283); ctx.stroke(); }
        else { ctx.fillStyle = 'rgba(220,232,255,.75)'; if (s.t < .07) { ctx.fillRect(X - 1, Y - 1, 1, 1); ctx.fillRect(X + 1, Y - 1, 1, 1); } else ctx.fillRect(X, Y, 1, 1); }
      }
    }
    ctx.restore();
  } else SPL.length = 0;
  drawLeaves(ox, oy, rdt, wind);
}
// ---- leaves blown off the trees ----
// Every tree and palm on screen sheds leaves now and then; wind and storms tear many more off.
// A leaf flutters down from the canopy, drifts downwind (gusts can lift it), lands, lies on the
// ground for a while and fades.
const LCOLS = { bananatree: ['#74a648', '#569243'], windtree: ['#a9bd62', '#6f9150'], tree: ['#6fae3f', '#e8c64a', '#f0d25a', '#d9b44a', '#e08a3a', '#c9662e', '#e8a040'], jtree: ['#4a8a42', '#6aa84a', '#b98236'], snowtree: ['#eef3fa', '#c9d8ea'], ashtree: ['#7c7886', '#ff9a2e', '#5c5868'], ghosttree: ['#b7a2da', '#8069b0'], palm: ['#9cc47f', '#b8d65a', '#d9b44a'] };
const LITTER = []; let SRC = [], srcT = 0, leafAcc = 0;
function leafSources() {
  SRC = [];
  nodeGrid.query(camX - 30, camY - 30, camX + VW + 30, camY + VH + 30, n => { if (n.k === 'tree' && n.hp > 0 && vis(n.x, n.y, 16)) SRC.push([n.x, n.y - 2, n.y + 12, n.sk || 'tree', 9]); });
  propGrid.query(camX - 30, camY - 40, camX + VW + 30, camY + VH + 30, o => { if (o.k.startsWith('palm') && vis(o.x, o.y, 16)) SRC.push([o.x + (o.k === 'palm' ? 5 : -3), o.y - 20, o.y + 1, 'palm', 11]); });
}
function drawLeaves(ox, oy, rdt, wind) {
  if (G.p.layer !== 0) { LEAF.length = 0; return; }
  if ((srcT -= rdt) <= 0) { srcT = .5; leafSources(); }
  const w = Math.max(0, Math.min(1, (Math.abs(wind) - .12) / .88)), dir = Math.sign(wind) || 1, storm = wxNow().bolt;
  // leaves per second across the screen: a steady trickle when calm, a flurry in storms
  const rate = SRC.length ? Math.min(60, (11 + 26 * w + (storm ? 20 : 0)) * Math.min(1, SRC.length / 8)) : 0;
  leafAcc += rate * rdt;
  while (leafAcc >= 1 && LEAF.length < 150) { leafAcc--; const t = SRC[Math.floor(Math.random() * SRC.length)], cols = LCOLS[t[3]] || LCOLS.tree;
    const x = t[0] + (Math.random() - .5) * 2 * t[4], y = t[1] + (Math.random() - .5) * 10;
    LEAF.push({ x, g: t[2] + Math.random() * 3, z: t[2] - y, vx: dir * (6 + 40 * w) * (.6 + Math.random() * .8), ph: Math.random() * 6.28, c: cols[Math.floor(Math.random() * cols.length)], fall: 4 + Math.random() * 5 }); }
  if (leafAcc > 1) leafAcc = 1;
  for (let i = LEAF.length - 1; i >= 0; i--) { const l = LEAF[i];
    const gust = w * Math.pow(Math.max(0, Math.sin(l.x * .013 + l.g * .004 - time * (1 + w) * dir)), 3);
    l.x += (l.vx + Math.sin(time * 3.2 + l.ph) * (6 + 6 * w) + dir * gust * 40) * rdt;
    l.g += (Math.sin(time * 2.1 + l.ph) * 3 + w * 4) * rdt;             // drifting across the ground plane too
    l.z += (-l.fall * (1 - .6 * w) + Math.sin(time * 4 + l.ph) * 4 + gust * 22) * rdt;   // flutter, and gusts lift it
    if (l.z <= 0) { if (LITTER.length < 220 && tAt(l.x, l.g) >= 3) LITTER.push({ x: Math.round(l.x), y: Math.round(l.g), c: l.c, t: time, life: 8 + Math.random() * 8 }); LEAF.splice(i, 1); continue; }
    if (l.x < camX - 60 || l.x > camX + VW + 60 || l.g < camY - 60 || l.g > camY + VH + 80 || l.z > 90) { LEAF.splice(i, 1); continue; }
    const X = Math.round(l.x + ox), Y = Math.round(l.g - l.z + oy), flip = Math.sin(time * 9 + l.ph);
    // a tumbling leaf: wide when flat, thin when edge-on, with a dark underside
    ctx.fillStyle = 'rgba(43,42,51,.7)';
    if (flip > .3) { ctx.fillRect(X - 1, Y, 1, 2); ctx.fillRect(X + 3, Y, 1, 2); ctx.fillRect(X, Y + 2, 3, 1); ctx.fillStyle = l.c; ctx.fillRect(X, Y, 3, 2); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(X, Y, 2, 1); }
    else if (flip < -.3) { ctx.fillRect(X + 1, Y - 1, 1, 3); ctx.fillStyle = l.c; ctx.fillRect(X, Y - 1, 1, 3); }
    else { ctx.fillRect(X, Y + 1, 2, 1); ctx.fillStyle = l.c; ctx.fillRect(X, Y, 2, 1); }
    // its little shadow on the ground below, so height reads
    ctx.fillStyle = 'rgba(43,42,51,.18)'; ctx.fillRect(Math.round(l.x + ox), Math.round(l.g + oy), 2, 1);
  }
}
// fallen leaves lying on the ground, drawn under everything
function drawLitter() {
  for (let i = LITTER.length - 1; i >= 0; i--) { const q = LITTER[i], a = 1 - (time - q.t) / q.life; if (a <= 0) { LITTER.splice(i, 1); continue; } if (!vis(q.x, q.y)) continue;
    ctx.globalAlpha = Math.min(1, a * 2) * .85; ctx.fillStyle = 'rgba(43,42,51,.35)'; ctx.fillRect(q.x, q.y + 1, 2, 1); ctx.fillStyle = q.c; ctx.fillRect(q.x, q.y, 2, 1); }
  ctx.globalAlpha = 1;
}
XT.leaves = () => ({ air: LEAF.length, ground: LITTER.length, src: SRC.length, cam: [camX, camY, VW, VH], s: LEAF.slice(0, 4).map(l => [Math.round(l.x - camX), Math.round(l.g - l.z - camY), Math.round(l.z)]) });
function wxHud(night) {
  const w = wxState(); if (!w || G.p.layer !== 0 || w.amt < .35) return;
  if (night && G.x.night !== 'normal') return;
  let tag = WX[w.k].tag; if (!tag) return; if (wxNow().snow && (w.k === 'rain' || w.k === 'storm')) tag = w.k === 'storm' ? 'BLIZZARD' : 'SNOW';
  $('ptext').textContent += ' · ' + tag;
}
XT.wx = (k, amt = 1) => { const w = wxState(); w.k = w.tk = k; w.amt = amt; w.T = 999; }; XT.wxNow = () => ({ ...wxNow() }); XT.strike = () => strike(); XT.wxState = () => wxState();
// ---- trees, palms and grass bend with the wind ----
// A gentle sway in calm weather, stronger lean and gusts when it is windy, and hard bending in storms.
// The sprite is sheared about its base so trunks stay planted and the tops move; cast shadows follow.
const RMOT = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
function swayOff(x, y) {
  const o = wxNow(), w = Math.max(0, Math.min(1, (o.wind - .12) / .88)), dir = o.dir || 1, ph = hash(x | 0, (y | 0) + 31) * 6.283;
  const gust = Math.pow(Math.max(0, Math.sin(x * .013 + y * .004 - time * (1 + w) * dir)), 3);   // gust fronts sweep across the island
  const osc = Math.sin(time * (1.3 + 2.2 * w) + ph) + .35 * Math.sin(time * (3.1 + 2 * w) + ph * 2.3);
  return (dir * w * 1.4 + osc * (.7 + 1.3 * w) + dir * gust * (.4 + 2 * w)) * (RMOT.matches ? .35 : 1);
}
function swayAt(k, x, y, flex) {
  const s = S[k], X = Math.round(x + s.o.ox), Y = Math.round(y + s.o.oy), W = wSway(k, x, y), h = W ? W.h : s.o.h; let off = swayOff(x, y) * flex * Math.min(1.4, h / 24);
  // grass and bushes bend away when you walk through them
  if (flex >= 1.5 || k === 'berry') { const p = G.p, dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy * 1.6); if (d < 14 && p.layer === 0) off += Math.sign(dx || 1) * (14 - d) / 14 * 4; }
  const draw = () => W ? wAt(k, x, y) : ctx.drawImage(s.img, X, Y);
  if (Math.abs(off) < .3) { draw(); return; }
  const k2 = off / h, Y0 = W ? W.y0 : Y + h;
  ctx.save(); ctx.transform(1, 0, -k2, 1, k2 * Y0, 0); draw(); ctx.restore();
}
XT.swayOff = (x, y) => swayOff(x, y);
