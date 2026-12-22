// ================= the dog =================
// A stray waits somewhere on Harbor Isle. Give it food and it follows you: it barks at zombies in the dark,
// bites the ones that get close, and now and then digs up something it sniffed out. It never dies.
const DOGP = {
  a: ['.........l.', '........ltt', 't.......tkt', '.tttttttttk', '.tttwwwtt..', '.t.t..t.t..'],
  b: ['.........l.', '........ltt', 't.......tkt', '.tttttttttk', '.tttwwwtt..', '..t.t..t.t.'],
  sit: ['.......l.', '......ltt', '......tkt', 't...ttttk', '.tttttt..', '.ttwwtt..', '.t.t.tt..'],
  dig: ['...........', '.l.........', 'tttttt.....', '.ttttttl...', '.tttwwttttk', '.t.t..t.t..'],
  lie: ['.............', '..........l..', 't.......lttt.', '.tttttttttkt.', '.ttwwwwttttt.'],
};
const DOGI = {}; for (const k in DOGP) { const c = pat(DOGP[k]); DOGI[k] = [c, flipped(c)]; }
PIU.dog = pat(DOGP.sit).toDataURL();
let DOG = null; // runtime: { x, y, face, mode, t, barkT, biteT, digT, dig, moving }
function dogInit() {
  const x = G.x; DOG = null;
  if (G.visit || G.coop?.guest) return;
  if (!x.dog && !x.dogSpot) { const save = rs; rs = 4242; let q = null; for (let i = 0; i < 40 && !q; i++) { const c = randomLand(-1, 240, 560); if (c && isleAt(c[0], c[1]) === 0) q = c; } rs = save; x.dogSpot = q || [FIRE.x + 260, FIRE.y + 40]; }
  if (x.dog) DOG = { x: G.p.x - 12, y: G.p.y + 4, face: 1, mode: 'follow', t: 0, barkT: 0, biteT: 0, digT: 60 + rand() * 40, moving: 0 };
  else DOG = { x: x.dogSpot[0], y: x.dogSpot[1], face: -1, mode: 'wild', t: 0, barkT: 0, biteT: 0, digT: 0, moving: 0 };
}
const dogName = () => G.x.dog?.name || 'the dog';
function updateDog(dt) {
  if (!DOG || G.visit || DOG.mirror) return; const d = DOG, p = G.p, x = G.x; d.t += dt; d.barkT -= dt; d.biteT -= dt;
  if (d.mode === 'wild') { if (Math.hypot(p.x - d.x, p.y - d.y) < 60 && p.layer === 0 && rand() < dt * .5) { sfx(700, .12, 'sine', .03, 300); d.face = p.x > d.x ? 1 : -1; } return; }
  let tx = p.x - p.face * 12, ty = p.y + 5;
  if (p.layer !== 0) { d.moving = 0; d.mode = 'wait'; return; }
  if (d.mode === 'wait') { d.mode = 'follow'; d.x = p.x - 10; d.y = p.y + 4; }
  if (p.boat || wkDeck(p.x, p.y)) { d.x = p.x - p.face * (p.boat ? 4 : 7); d.y = p.y; d.moving = 0; return; }
  const night = G.phase !== 'day';
  // a zombie close by: bark, then go for it
  const z = nearest(G.zs, d.x, d.y, night ? 120 : 70, o => [o.x, o.y], o => o.layer === 0 && o.hp > 0 && !o.under && !(o.type === 'creeper' && !o.awake));
  if (z) { const zd = Math.hypot(z.x - d.x, z.y - d.y);
    if (d.barkT <= 0) { d.barkT = 3.5; sfx(420, .06, 'square', .045, -150); setTimeout(() => sfx(400, .06, 'square', .04, -150), 140); d.bark = .8; x.barks = (x.barks || 0) + 1; }
    if (zd < 60 && Math.hypot(p.x - d.x, p.y - d.y) < 90) { tx = z.x - Math.sign(z.x - d.x) * 6; ty = z.y; }
    if (zd < 11 && d.biteT <= 0) { d.biteT = 1.1; hurtZombie(z, 1, z.x - d.x, z.y - d.y, zd || 1, 4); G.zs = G.zs.filter(q => q.hp > 0); d.bite = .2; }
  }
  if (d.bark > 0) d.bark -= dt; if (d.bite > 0) d.bite -= dt;
  // digging for treasure in the daytime
  if (!night && !z && d.mode === 'follow') { d.digT -= dt; if (d.digT <= 0) { d.mode = 'dig'; d.dig = 2.4; d.digT = 80 + rand() * 60; toast(`${dogName()} sniffs at something…`); } }
  if (d.mode === 'dig') { d.moving = 0; d.dig -= dt; if (rand() < dt * 18) G.parts.push({ x: d.x + d.face * 5, y: d.y - 1, vx: (rand() - .5) * 30, vy: -20 - rand() * 20, life: .4, col: rand() < .5 ? '#a8643f' : '#8a4e2b', layer: 0 });
    if (Math.hypot(p.x - d.x, p.y - d.y) > 120) d.mode = 'follow';
    if (d.dig <= 0) { d.mode = 'follow'; dogFind(); } return; }
  const dx = tx - d.x, dy = ty - d.y, dd = Math.hypot(dx, dy);
  if (dd > 300) { d.x = p.x - 10; d.y = p.y + 4; return; }
  if (dd > 6) { const sp = Math.min(dd, (dd > 60 ? 80 : 52) * dt); const nx = d.x + dx / dd * sp, ny = d.y + dy / dd * sp; if (tAt(nx, ny) >= 2) { d.x = nx; d.y = ny; } else { d.x += dx / dd * sp * .3; } if (Math.abs(dx) > 1) d.face = dx > 0 ? 1 : -1; d.moving += dt; } else d.moving = 0;
}
function dogFind() {
  const x = G.x, r = rand(); let g;
  if (r < .05 && !invCount('mapfrag')) g = { mapfrag: 1 }; else if (r < .25) g = { scrap: 1 + (rand() * 2 | 0) }; else if (r < .45) g = { coins: 4 + (rand() * 8 | 0) };
  else if (r < .65) g = { [pickOne(['seed_corn', 'seed_herb', 'seed_pumpkin'])]: 1 }; else if (r < .8) g = { stone: 2 + (rand() * 3 | 0) }; else g = { wood: 2 + (rand() * 3 | 0), fiber: 1 };
  x.dog.dug = (x.dog.dug || 0) + 1; toast(`${dogName()} dug up ${gain(g).replace(/\+/g, '')}!`); sfx(600, .08, 'triangle', .05, 300); burst(DOG.x + DOG.face * 5, DOG.y - 2, '#ffd24a', 6, 20);
}
function dogContext() {
  const d = DOG, p = G.p; if (!d || p.layer !== 0 || p.boat || Math.hypot(p.x - d.x, p.y - d.y) > 13) return null;
  if (d.mode === 'wild') return G.res.food > 0 ? { t: 'Give the dog some food (1 food)', fn: befriend } : { t: 'A hungry stray. Bring it some food', fn: attack };
  return { t: `Pet ${dogName()}`, fn: petDog };
}
function befriend() {
  if (G.res.food < 1) return; G.res.food--; G.x.dog = { name: 'Biscuit', pets: 0, dug: 0, day: G.day }; DOG.mode = 'follow'; DOG.digT = 50;
  for (let k = 0; k < 6; k++) G.parts.push({ x: DOG.x + (rand() - .5) * 8, y: DOG.y - 10, vx: (rand() - .5) * 10, vy: -20, life: .8, col: '#ff8fb1', layer: 0 });
  sfx(600, .08, 'square', .04, 200); setTimeout(() => sfx(760, .08, 'square', .04, 200), 120); jingle();
  banner('Biscuit joins you!', 'A loyal friend. It barks at zombies and digs up treasure. Rename it in the Community tab.'); tip('dog');
}
function petDog() {
  const x = G.x, d = DOG; x.dog.pets = (x.dog.pets || 0) + 1; d.bark = .5; sfx(820, .06, 'triangle', .04, 200);
  for (let k = 0; k < 3; k++) G.parts.push({ x: d.x + (rand() - .5) * 6, y: d.y - 9, vx: (rand() - .5) * 8, vy: -16 - rand() * 8, life: .9, col: '#ff8fb1', layer: 0 });
  if (x.dog.petDay !== G.day) { x.dog.petDay = G.day; if (G.p.hp < G.p.max) { G.p.hp++; toast(`Good dog! ${dogName()} cheers you up: +1 heart`); return; } }
  toast(['Good dog!', `${dogName()} wags its tail`, `${dogName()} rolls over`, 'Who\'s a good dog?'][x.dog.pets % 4]);
}
function drawDog(L) {
  const d = DOG; if (!d || !vis(d.x, d.y) || G.p.layer !== 0 || (G.p.boat && d.mode !== 'wild')) return;
  L.push([d.y, () => {
    const f = d.face < 0 ? 1 : 0, mode = d.mode, k = mode === 'dig' ? 'dig' : mode === 'wild' ? (Math.floor(d.t * .5) % 4 === 0 ? 'lie' : 'sit') : d.moving > 0 ? (Math.floor(d.moving * 9) % 2 ? 'a' : 'b') : 'sit';
    const im = DOGI[k][f], hop = d.bite > 0 ? -2 : 0;
    if (!drawDogV2(d)) { ctx.fillStyle = 'rgba(43,42,51,.22)'; ctx.fillRect(Math.round(d.x - 5), Math.round(d.y - 1), 10, 2);
    ctx.drawImage(im, Math.round(d.x - im.width / 2), Math.round(d.y - im.height + hop)); }
    if (mode === 'wild') at('b_ex', d.x - 5, d.y - 20 - Math.floor(time * 2) % 2);
    if (d.bark > 0) { const bx = Math.round(d.x + d.face * 6), by = Math.round(d.y - 13); ctx.fillStyle = '#2b2a33'; ctx.fillRect(bx - 1, by - 1, 5, 7); ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, 3, 3); ctx.fillRect(bx + 1, by + 4, 1, 1); ctx.fillRect(bx + 1, by, 1, 3); }
    if (G.x.dog && mode !== 'wild' && G.phase !== 'day') { ctx.fillStyle = '#e5484d'; ctx.fillRect(Math.round(d.x - 2 * d.face), Math.round(d.y - 7), 2, 1); }
  }]);
}
function dogLights(lights) { if (DOG && DOG.bark > 0 && G.phase !== 'day') lights.push([DOG.x, DOG.y - 6, 10, 'warm']); }
function dogMini(g) { if (!DOG) return; if (DOG.mode === 'wild' && !G.relics.compass) return; g.fillStyle = '#e8a865'; g.fillRect((DOG.x / MMS | 0) - 1, (DOG.y / MMS | 0) - 1, 2, 2); }
function renameDog() {
  openPanel('Your dog', () => `<p><b>${esc(dogName())}</b> has been with you since day ${G.x.dog.day || 1}. Pets: ${G.x.dog.pets || 0} · Things dug up: ${G.x.dog.dug || 0}.</p>
    <label class="field">New name <input id="dogname" maxlength="14" value="${esc(dogName())}"></label><div class="row"><button class="btn" data-dn="1">Save name</button></div>`, B => {
    B.querySelector('[data-dn]').onclick = () => { const v = B.querySelector('#dogname').value.replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 14); if (v) { G.x.dog.name = v; toast(`Your dog is now called ${v}`); } refreshPanel(); };
  });
}
XT.dog = () => DOG && { ...DOG, friend: G.x.dog, spot: G.x.dogSpot }; XT.dogFind = () => dogFind(); XT.befriend = () => { G.res.food = Math.max(1, G.res.food); DOG.x = G.p.x + 6; DOG.y = G.p.y; befriend(); };
