// ================= the Pale Choir =================
// The Shadow Stalkers are not dead. They are the Pale Choir: masked islanders who walk with the dead
// and take captains away to make them stay. A lunge seizes you; struggle free or be carried to a shrine,
// where the Mother of Lanterns asks you to put on the mask.
const CHOIR_PAGES = [
  'We were the lighthouse families. When the supply ships stopped coming, we stopped waiting for them.',
  'She came up out of the tide caves with a lantern that gave no heat. She said the dead are not dead. They are the island breathing. We listened.',
  'The masks are carved from driftwood a hundred years bleached. Behind a mask nobody is anybody. That is the gift.',
  'The Choir does not fight the dead. We hum, and they walk past us. The ones with fires and walls are the ones the dead come for.',
  'Every captain who lights a beacon calls the ships. Ships mean leaving. Leaving means the island dies alone. It must not happen again.',
  'We do not kill the captains. We carry them to the stones, and we ask. Most say yes in the end. The quiet is very kind.',
  'Brother Ash refused three times. On the fourth night he asked for his mask himself. He hums with us now. He has never been so calm.',
  'If you are reading this, the Mother has seen you. She is patient. Light your fires if you must. We will be in the trees, humming.'
];
const CHOIR_GRAB = 5, CHOIR_NEED = 8;
const choirOff = () => !G || G.visit || (typeof COOP !== 'undefined' && COOP.role);
function choirState() { const x = G.x; if (!x.choir) x.choir = { sh: [], pages: 0, seen: 0, taken: 0, refused: 0, mask: 0, joined: 0, wrath: 0 }; return x.choir; }
function choirShrines() {
  const c = choirState(); if (c.sh.length) return c.sh;
  for (let k = 0; k < 3; k++) for (let i = 0; i < 400; i++) {
    const x = 10 + rand() * (WW - 20), y = 10 + rand() * (WH - 20);
    if (Math.hypot(x - FIRE.x, y - FIRE.y) < 260 || tAt(x, y) < 4 || tAt(x + 10, y + 8) < 4 || tAt(x - 10, y - 6) < 4) continue;
    if (c.sh.some(s => Math.hypot(s[0] - x, s[1] - y) < 400)) continue;
    let busy = i < 330 && ISLES.some((q, k) => k && q.bc && Math.hypot(q.bc.x - x, q.bc.y - y) < 90); if (!busy && i < 330) nodeGrid.query(x - 26, y - 34, x + 26, y + 14, n => { if (n.hp > 0 && Math.abs(n.x - x) < 24 && n.y > y - 30 && n.y < y + 12) busy = true; }); if (!busy && i < 330) propGrid.query(x - 26, y - 34, x + 26, y + 14, o => { if (Math.abs(o.x - x) < 26 && o.y > y - 16 && o.y < y + 44) busy = true; });
    if (busy) continue;
    c.sh.push([x | 0, y | 0, 0, 0]); break;
  }
  return c.sh;
}
const choirMasked = () => !!(G && G.x.choir && G.x.choir.mask > 0);
function choirNearest(x, y) { let b = null, bd = 1e9; for (const s of choirShrines()) { const d = Math.hypot(s[0] - x, s[1] - y); if (d < bd) { bd = d; b = s; } } return b; }
function choirHum() { sfx(220, .9, 'sine', .035); sfx(277, .9, 'sine', .028); sfx(330, 1.1, 'sine', .024, -20); }

// ---- pages ----
function choirPage(src) {
  const c = choirState(); if (c.pages >= CHOIR_PAGES.length) return false;
  c.pages++; banner(`Choir page ${c.pages} of ${CHOIR_PAGES.length}`, CHOIR_PAGES[c.pages - 1]); G.x.bannerT = 8; choirHum();
  if (c.pages === 1) setTimeout(() => toast('Old Fen in the mangroves can tell you more about the masks'), 8500);
  return true;
}
function choirKill(z) { if (z.type !== 'stalker' || choirOff()) return; const c = choirState(); c.kills = (c.kills || 0) + 1; if (c.kills === 1 || rand() < .35) choirPage('kill'); }

// ---- first sighting, shrine discovery ----
function choirWatch(z) {
  if (choirOff()) return; const c = choirState(), p = G.p;
  if (!c.seen && z.layer === p.layer && Math.hypot(z.x - p.x, z.y - p.y) < 90) { c.seen = 1; choirShrines(); banner('The Pale Choir', 'Masked islanders who walk with the dead. They do not want you dead. They want you to stay.'); G.x.bannerT = 7; choirHum(); }
}
function choirTick(dt) {
  if (FADE && FADE.classList.contains('on') && $('talk').hidden && !choirPend) choirFade(false);
  if (choirOff() || !G.x.choir) return; const c = G.x.choir, p = G.p;
  if (p.layer === 0) for (const s of c.sh) if (!s[3] && Math.hypot(s[0] - p.x, s[1] - p.y) < 70) { s[3] = 1; toast('A Choir shrine. Pale masks hang from the stones'); choirHum(); }
}

// ---- the grab ----
function choirSeize(z) {
  const p = G.p; if (choirOff() || G.x.grab || p.boat || p.layer || p.dash > 0 || G.x.dead) return false;
  choirShrines(); stopBuild(); p.fish = 0;
  G.x.grab = { z, t: 0, got: 0, last: 0, wig: 0 }; z.lunge = 0; z.held = 1; G.shake = .25;
  banner('Seized by the Pale Choir!', isTouch() ? 'Mash A or wiggle the stick to break free' : 'Mash attack or wiggle to break free'); G.x.bannerT = 2.5;
  sfx(180, .3, 'sawtooth', .06, -90); choirHum(); return true;
}
const isTouch = () => matchMedia('(pointer:coarse)').matches;
function choirStruggle() {
  const g = G.x.grab; if (!g || time - g.last < .14) return; g.last = time; g.got++;
  const p = G.p; burst(p.x, p.y - 8, '#ffffff', 3, 18); sfx(300 + g.got * 30, .05, 'square', .04);
  if (g.got >= CHOIR_NEED) choirFree(true);
}
function choirFree(won) {
  const g = G.x.grab; if (!g) return; const z = g.z, p = G.p; G.x.grab = null; z.held = 0;
  if (won) { const d = Math.max(1, Math.hypot(z.x - p.x, z.y - p.y)); z.stun = 1.6; z.cdL = 3.5; for (let i = 0; i < 6; i++) { const nx = z.x + (z.x - p.x) / d * 3, ny = z.y + (z.y - p.y) / d * 3; if (tAt(nx, ny) >= 1 && !wallAt(nx, ny, false, 0)) { z.x = nx; z.y = ny; } }
    p.inv = 1.2; toast('You tore free!'); sfx(520, .12, 'square', .05, 200); }
}
// runs in place of walking while you are held; returns true if you are held
function choirHeld(dt, mx, my) {
  const g = G.x.grab; if (!g) return false; const p = G.p, z = g.z;
  if (z.hp <= 0 || !G.zs.includes(z) || G.x.dead || choirOff()) { choirFree(false); return false; }
  if (actPressed) { actPressed = false; choirStruggle(); }
  const m = Math.hypot(mx, my); if (m > .6) { const a = Math.atan2(my, mx); if (g.wa == null || Math.abs(((a - g.wa + 9.42) % 6.28) - 3.14) < 1.6) { if (g.wa != null) choirStruggle(); g.wa = a; } }
  g.t += dt; const s = choirNearest(p.x, p.y);
  if (s) { const d = Math.max(1, Math.hypot(s[0] - z.x, s[1] - z.y)), sp = 15 * dt, nx = z.x + (s[0] - z.x) / d * sp, ny = z.y + (s[1] - z.y) / d * sp;
    if (tAt(nx, ny) >= 1 && !wallAt(nx, ny, false, 0)) { z.x = nx; z.y = ny; z.ldx = (s[0] - z.x) / d; z.ldy = (s[1] - z.y) / d; } }
  const tx = z.x - (z.ldx || 0) * 5, ty = z.y - (z.ldy || 0) * 5 + 1; if (!blocked(tx, ty, p)) { p.x = tx; p.y = ty; }
  p.fx = z.x - p.x || .001; p.fy = z.y - p.y; const n = Math.hypot(p.fx, p.fy); p.fx /= n; p.fy /= n;
  if (g.t >= CHOIR_GRAB) choirTake();
  return true;
}

// ---- taken to the stones ----
let FADE = null, choirPend = 0;
function choirFade(on) { if (!FADE) FADE = el('div', { id: 'choirfade', 'aria-hidden': 'true' }, $('talk').parentNode); FADE.classList.toggle('on', on); }
function choirTake() {
  const g = G.x.grab; if (!g) return; g.z.held = 0; const c = choirState(); c.taken++; G.x.grab = null; paused = true;
  choirFade(true); sfx(90, 1.4, 'sawtooth', .05, -30);
  choirPend = 1; setTimeout(() => { choirPend = 0; choirScene(); }, 900);
}
function maskPortrait() {
  faceOld(); const g = $('portrait').getContext('2d'); g.clearRect(0, 0, 14, 16);
  g.fillStyle = '#3a2a55'; g.fillRect(2, 1, 10, 15); g.fillStyle = '#eeeae0'; g.fillRect(4, 3, 6, 9); g.fillRect(3, 4, 8, 6);
  g.fillStyle = '#c9c2b2'; g.fillRect(4, 11, 6, 1); g.fillStyle = '#1a1324'; g.fillRect(4, 6, 2, 2); g.fillRect(8, 6, 2, 2); g.fillRect(6, 9, 2, 1);
  g.fillStyle = '#a77bff'; g.fillRect(6, 1, 2, 1);
}
function choirScene(asked) {
  const c = choirState(), p = G.p; $('talk').hidden = false; paused = true; maskPortrait();
  const ash = after() && G.x.ending !== 'join'; $('tname').textContent = ash ? 'Brother Ash' : 'The Mother of Lanterns'; $('trole').textContent = ash ? 'One of those who kept the mask' : 'Voice of the Pale Choir';
  const lines = [
    '"Hush, captain. You build fires, and fires call ships, and ships take everyone away. Stay with us. Put on the mask, and the dead will walk right past you."',
    '"You again. The stones remember you. The mask still fits, captain. It always will."',
    '"Three times you have said no. Brother Ash said no three times. Do you know where he is now? Right behind you, humming."'
  ];
  $('ttext').textContent = asked ? '"We were the lighthouse families. The ships stopped coming, so we learned to live with the dead instead of waiting to be saved. Now we keep the island company. Every captain who leaves takes a little more of it away."' : ash ? '"Maren put her lantern down. Some of us could not. It is still quiet in here, captain. Put on the mask, and the dead will walk right past you."' : lines[Math.min(2, c.refused)];
  const opts = [];
  if (!asked) opts.push(['Who are you?', () => choirScene(true)]);
  opts.push(['Put on the mask (join the Choir for 3 nights)', () => choirJoin()]);
  opts.push(['Never. Let me go', () => choirRefuse()]);
  $('topts').innerHTML = opts.map(([t], i) => `<button class="btn" data-o="${i}">${t}</button>`).join('');
  $('topts').querySelectorAll('button').forEach(b => b.onclick = () => opts[+b.dataset.o][1]());
  $('topts').querySelector('button')?.focus();
}
function choirWake(msg) {
  const p = G.p, s = choirNearest(p.x, p.y);
  if (s) { s[3] = 1; let ok = false; for (let i = 0; i < 24 && !ok; i++) { const a = i / 24 * 6.28, x = s[0] + Math.cos(a) * 14, y = s[1] + 12 + Math.sin(a) * 6; if (!blocked(x, y, p)) { p.x = x; p.y = y; ok = true; } } if (!ok) { p.x = s[0]; p.y = s[1] + 12; } }
  G.zs = G.zs.filter(z => !(z.type === 'stalker' && Math.hypot(z.x - p.x, z.y - p.y) < 220) && Math.hypot(z.x - p.x, z.y - p.y) > 60);
  p.hp = Math.max(p.hp, Math.min(p.max, 2)); p.inv = 3; G.x.hurtT = 0;
  $('talk').hidden = true; paused = false; setTimeout(() => choirFade(false), 50); toast(msg); hudUpdate(); autosave();
}
function choirJoin() {
  const c = choirState(); c.mask = 3; c.joined++; jingle(); choirHum();
  choirWake('You wear the pale mask. The Choir will not touch you, but beacons and the signal fire will not light for you');
  banner('You joined the Pale Choir', 'For 3 nights the Choir leaves you offerings and its stalkers let you pass. Break the mask at any shrine.'); G.x.bannerT = 7;
}
function choirRefuse() {
  const c = choirState(); c.refused++; const t = Math.floor(G.coins * .15); G.coins -= t;
  const gotPage = c.pages < CHOIR_PAGES.length;
  choirWake(`"Then sleep and think on it." You wake by the stones${t ? `. The Choir kept ${t} coins as a tithe` : ''}. Find your way home`);
  if (gotPage) setTimeout(() => choirPage('mother'), 3200);
}

// ---- shrines: draw, use ----
function choirContext() {
  if (choirOff() || !G.x.choir) return null; const p = G.p, c = G.x.choir; if (p.layer || p.boat) return null;
  const s = c.sh.find(s => Math.hypot(s[0] - p.x, s[1] + 4 - p.y) < 16); if (!s) return null;
  if (c.mask > 0) return { t: 'Break the pale mask', fn: () => { c.mask = 0; c.wrath = 1; burst(p.x, p.y - 12, '#eeeae0', 14, 30); sfx(150, .4, 'sawtooth', .06, -80); toast('The mask cracks in two. Somewhere in the trees, the humming stops'); } };
  if (!s[2] && c.pages < CHOIR_PAGES.length) return { t: 'Read the altar', fn: () => { s[2] = 1; choirPage('altar'); } };
  return { t: 'Choir shrine', fn: () => toast(c.pages ? `Choir pages found: ${c.pages}/${CHOIR_PAGES.length}. Old Fen can read them back to you` : 'Pale masks hang from the stones, swaying without wind') };
}
function choirGate(xc) {
  if (xc && choirMasked() && /^Light|^Build the signal/.test(xc.t)) return { t: 'The pale mask will not let you light it', fn: () => toast('Break the mask at a Choir shrine first') };
  return xc;
}
function choirDraw(L) {
  if (!G.x.choir) return; const c = G.x.choir, night = G.phase !== 'day';
  for (const s of c.sh) { const [x, y] = s; if (!vis(x, y, 30)) continue;
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + .3, sx = x + Math.cos(a) * 13, sy = y + Math.sin(a) * 7;
      L.push([sy + 2, () => { if (wPivot(i % 2 ? 'choirwax' : 'choirmask', sx, sy)) { if (night && i % 2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, sx, sy - 9, 5 + Math.sin(time * 8 + i), [[0, 'rgba(230,215,255,.95)'], [.3, 'rgba(170,130,255,.5)'], [1, 'rgba(150,110,255,0)']]); ctx.restore(); } return; } ctx.fillStyle = '#6f6c7a'; ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 6, 4, 7); ctx.fillStyle = '#8d8a99'; ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 6, 3, 2);
        if (i % 2 === 0) { const sw = Math.round(Math.sin(time * 1.3 + i) * .8); ctx.fillStyle = '#eeeae0'; ctx.fillRect(Math.round(sx) - 1 + sw, Math.round(sy) - 4, 3, 3); ctx.fillStyle = '#1a1324'; ctx.fillRect(Math.round(sx) - 1 + sw, Math.round(sy) - 3, 1, 1); ctx.fillRect(Math.round(sx) + 1 + sw, Math.round(sy) - 3, 1, 1); }
        if (night && i % 2) { const f = Math.floor(time * 8 + i) % 2; ctx.fillStyle = '#e6dcff'; ctx.fillRect(Math.round(sx), Math.round(sy) - 8 - f, 1, 1 + f); } }]); }
    L.push([y + 1, () => { const rx = Math.round(x), ry = Math.round(y);
      if (!wPivot('choirpole', rx, ry)) {
      ctx.fillStyle = '#4b3a2a'; ctx.fillRect(rx - 1, ry - 14, 2, 15); ctx.fillStyle = '#eeeae0'; ctx.fillRect(rx - 3, ry - 18, 6, 6); ctx.fillRect(rx - 2, ry - 19, 4, 8);
      ctx.fillStyle = '#1a1324'; ctx.fillRect(rx - 2, ry - 16, 1, 2); ctx.fillRect(rx + 1, ry - 16, 1, 2); ctx.fillRect(rx - 1, ry - 13, 2, 1);
      ctx.fillStyle = '#8d8a99'; ctx.fillRect(rx - 5, ry - 1, 10, 3); }
      if (!s[2] && c.pages < CHOIR_PAGES.length) { ctx.fillStyle = '#f5ecd0'; ctx.fillRect(rx - 2, ry + 1, 4, 3); }
      if (night) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, rx, ry - 10, 18, [[0, 'rgba(160,110,255,.22)'], [1, 'rgba(160,110,255,0)']]); ctx.restore(); } }]);
  }
  const g = G.x.grab; if (g) { const p = G.p; L.push([p.y + 30, () => { const w = 18, f = Math.min(1, g.got / CHOIR_NEED), t = Math.min(1, g.t / CHOIR_GRAB), bx = Math.round(p.x - w / 2), by = Math.round(p.y - 30);
    ctx.fillStyle = '#1a1324'; ctx.fillRect(bx - 1, by - 1, w + 2, 5); ctx.fillStyle = '#5b3f8c'; ctx.fillRect(bx, by, Math.round(w * (1 - t)), 1); ctx.fillStyle = '#ffd24a'; ctx.fillRect(bx, by + 1, Math.round(w * f), 2);
    if (Math.floor(time * 6) % 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(bx + w + 2, by - 1, 1, 3); ctx.fillRect(bx + w + 2, by + 3, 1, 1); } }]); }
  if (choirMasked()) { const p = G.p; if (p.layer === 0 && night) L.push([p.y - .1, () => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - 10, 12, [[0, 'rgba(160,110,255,.16)'], [1, 'rgba(160,110,255,0)']]); ctx.restore(); }]); }
}
function choirMini(g) { if (!G.x.choir) return; for (const s of G.x.choir.sh) if (s[3]) { g.fillStyle = '#1a1324'; g.fillRect((s[0] / MMS | 0) - 2, (s[1] / MMS | 0) - 2, 4, 4); g.fillStyle = '#a77bff'; g.fillRect((s[0] / MMS | 0) - 1, (s[1] / MMS | 0) - 1, 2, 2); } }

// ---- dawn: offerings, doubts, wrath ----
function choirDawn() {
  if (choirOff() || !G.x.choir) return; const c = G.x.choir;
  if (c.mask > 0) { c.mask--; G.coins += 8; let msg = 'The Choir left 8 coins at the fire overnight';
    if (G.members.length && Math.random() < .3) { const m = G.members.splice(Math.random() * G.members.length | 0, 1)[0]; msg += `. ${m.name} saw your mask and left the camp`; }
    if (c.mask === 0) msg += '. The mask crumbles to dust. They will come asking again';
    setTimeout(() => toast(msg), 2500); }
}
function choirNight() {
  if (choirOff() || !G.x.choir) return; const c = G.x.choir;
  if (c.wrath) { c.wrath = 0; setTimeout(() => { if (G.phase === 'day') return; banner('The Choir is angry', 'You broke the mask. Pale figures are coming for you tonight.'); G.x.bannerT = 5;
    for (let k = 0; k < 3; k++) for (let i = 0; i < 40; i++) { const a = rand() * 6.28, d = 120 + rand() * 50, x = G.p.x + Math.cos(a) * d, y = G.p.y + Math.sin(a) * d; if (tAt(x, y) >= 1 && tAt(x, y) <= 4) { addZombie('stalker', x, y, false, 0, true); break; } } }, 6000); }
}

// ---- Old Fen knows ----
function choirTalk(npc, opts) {
  if (choirOff() || !G.x.choir || !G.x.choir.seen) return; const c = G.x.choir;
  opts.push(['Ask about the pale masks', true, () => { $('ttext').textContent = '"The Pale Choir. Lighthouse folk, once. When the dead rose they stopped fighting and started humming, and the dead let them be. Now they take captains to their stones and ask them to stay forever. Struggle when they grab you, captain. Hard."'; }]);
  if (c.pages) opts.push([`Read your Choir pages (${c.pages}/${CHOIR_PAGES.length})`, true, () => choirRead(npc, 0)]);
}
function choirRead(npc, i) {
  const c = G.x.choir; $('trole').textContent = `Choir page ${i + 1} of ${c.pages}`; $('ttext').textContent = CHOIR_PAGES[i];
  const o = []; if (i + 1 < c.pages) o.push(['Next page', () => choirRead(npc, i + 1)]); o.push(['Done reading', () => talk(npc)]);
  $('topts').innerHTML = o.map(([t], k) => `<button class="btn" data-o="${k}">${t}</button>`).join('');
  $('topts').querySelectorAll('button').forEach(b => b.onclick = () => o[+b.dataset.o][1]()); $('topts').querySelector('button')?.focus();
}
XT.choir = { state: choirState, shrines: choirShrines, seize: choirSeize, take: choirTake, join: choirJoin, refuse: choirRefuse, page: choirPage, need: CHOIR_NEED };
