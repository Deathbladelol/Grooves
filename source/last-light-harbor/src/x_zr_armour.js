// ================= armour: twelve sets, three pieces each =================
// Every piece gives a chance that a point of damage does nothing. A full set also does something of its own.
// What is worn is kept with the things you carry (G.prog.arm), so it comes along to a friend's island and back.
const ARMCAP = 55, ARMSLOT = ['head', 'body', 'feet'], ARMSN = { head: 'Head', body: 'Body', feet: 'Feet' };
const ARMS = {
  hide: { n: 'Hide', t: 0, b: [3, 6, 3], p: ['Hide hood', 'Hide vest', 'Hide boots'], s: 'Wild animals let you come twice as close', d: 'Stitched from what you hunted', c: [{ hide: 2, fiber: 2 }, { hide: 4, wool: 1 }, { hide: 2, fiber: 2 }] },
  wool: { n: 'Woolly', t: 0, b: [2, 5, 3], p: ['Woolly hat', 'Woolly jumper', 'Woolly socks'], s: 'You get hungry much slower', d: 'Warm, soft and a bit itchy', c: [{ wool: 2, fiber: 1 }, { wool: 4, fiber: 2 }, { wool: 2, fiber: 1 }] },
  scrap: { n: 'Scrap iron', t: 0, b: [4, 7, 4], p: ['Scrap helm', 'Scrap plate', 'Scrap boots'], s: 'Whatever hits you takes 1 damage', d: 'Ship plates and wire. It rattles', c: [{ scrap: 6, fiber: 4 }, { scrap: 12, fiber: 6 }, { scrap: 6, fiber: 4 }] },
  fisher: { n: 'Oilskin', t: 1, b: [5, 9, 5], p: ['Oilskin hat', 'Oilskin coat', 'Sea boots'], s: 'Boats go 20% faster and fish bite sooner', d: 'Yellow, waxed and smelling of the boat it came from' },
  miner: { n: 'Miner\'s', t: 1, b: [6, 10, 5], p: ['Miner\'s lamp helm', 'Miner\'s jacket', 'Miner\'s boots'], s: 'You see 40% further in the dark', d: 'Built for people who work below' },
  watch: { n: 'Night watch', t: 2, b: [8, 14, 7], p: ['Watch helm', 'Watch coat', 'Watch boots'], s: 'The dead carry half again as many coins', d: 'From the last people paid to guard this harbor' },
  shell: { n: 'Shellback', t: 2, b: [8, 15, 8], p: ['Shell helm', 'Shell plate', 'Shell boots'], s: 'Every 20 seconds one hit does nothing at all', d: 'Grown, not made' },
  choir: { n: 'Pale Choir', t: 2, b: [7, 12, 7], p: ['Choir mask', 'Choir robe', 'Choir wraps'], s: 'The dead notice you from half as far', d: 'It still hums if you hold it to your ear' },
  frost: { n: 'Frost fur', t: 3, b: [10, 18, 11], p: ['Frost hood', 'Frost coat', 'Frost boots'], s: 'Cold never slows you, and what hits you is slowed', d: 'White fur with ice that does not melt' },
  ember: { n: 'Ember glass', t: 3, b: [11, 18, 11], p: ['Ember helm', 'Ember plate', 'Ember boots'], s: 'Melee hits do 1 more damage, and lava does not burn', d: 'Black glass, still warm inside' },
  keeper: { n: 'Keeper\'s moonsteel', t: 4, b: [14, 24, 14], p: ['Keeper\'s helm', 'Keeper\'s mail', 'Keeper\'s boots'], s: 'You heal 1 heart every 25 seconds', d: 'Made for the keeper of the light. It has been waiting' },
  deep: { n: 'Drowned King\'s', t: 4, b: [15, 25, 15], p: ['King\'s crown', 'King\'s scales', 'King\'s greaves'], s: 'Every fifth melee hit sends out a wave: 2 more damage, and it throws the dead back', d: 'The sea gave it back. It may want it again' },
};
const armId = (s, k) => s + '_' + k, ARMP = {};
for (const s in ARMS) ARMSLOT.forEach((k, i) => { const A = ARMS[s], id = armId(s, k); ARMP[id] = { id, s, k, t: A.t, b: A.b[i], n: A.p[i], c: A.c && A.c[i] }; ITEMDEF[id] = { n: A.p[i], d: `${LOOTN[A.t]} armour. Blocks ${A.b[i]}% of damage. Use it to put it on. ${A.d}`, ic: armIconURL(s, k) }; RNAME[id] = A.p[i].toLowerCase(); SAFE.add(id); });
ITEMDEF.hide.d = 'For saddles and hide armour. The market buys it';
// pieces fall like any other loot: in the pool of their own tier, and pieces you do not have yet come up more often
LOOTMORE.push(t => Object.values(ARMP).filter(a => a.t === t).map(a => [(armHas(a.id) ? 1 : 3) * [.4, .9, 1.4, 2, 3][t], a.id, 1, 1]));

const armOn = () => { const P = G.prog || (G.prog = { xp: 0, lvl: 1, perks: {} }); if (!P.arm || typeof P.arm !== 'object') P.arm = {}; return P.arm; };
const armWorn = k => { const a = ARMP[armOn()[k]]; return a && a.k === k ? a : null; }, armHas = id => invCount(id) > 0 || !!ARMP[id] && armOn()[ARMP[id].k] === id;
const armLook = () => { const o = {}; for (const k of ARMSLOT) o[k] = G && G.prog && armWorn(k)?.s || null; return o; };
const armBlock = () => Math.min(ARMCAP, ARMSLOT.reduce((s, k) => s + (armWorn(k)?.b || 0), 0));
const armSet = id => !!G && !!G.prog && ARMSLOT.every(k => armWorn(k)?.s === id);
function armWear(id) { // from the bag onto you; what you had on goes into the bag
  const a = ARMP[id]; if (!a || !invCount(id) || G.visit) return false; const old = armOn()[a.k]; invRemove(id, 1); armOn()[a.k] = id; if (ARMP[old]) give(old, 1);
  sfx(300, .08, 'square', .05, 120); setTimeout(() => sfx(520, .1, 'triangle', .05, 120), 90); burst(G.p.x, G.p.y - 8, LOOTC[a.t], 8, 24); G.x.armWore = Math.max(G.x.armWore || 0, armBlock());
  if (armSet(a.s)) { jingle(); banner(`Full set: ${ARMS[a.s].n}`, ARMS[a.s].s); G.x.bannerT = 6; (G.x.armSets = G.x.armSets || {})[a.s] = 1; } else toast(`You put on the ${a.n.toLowerCase()}. Block ${armBlock()}%`); armHud(); tip('armour'); return true;
}
function armOff(k) { const a = armWorn(k); if (!a) return; if (!bagRoom(a.id, 1)) return toast('Your bag is full'); delete armOn()[k]; give(a.id, 1); sfx(320, .08, 'square', .04, -90); armHud(); }
const armUse = k => ARMP[k] ? (armWear(k), true) : false;
const ARMSCR = [{ fiber: 2 }, { scrap: 2, coins: 6 }, { scrap: 4, coins: 20 }, { scrap: 6, coins: 60 }, { moon: 2, coins: 150 }];
const armSpare = id => { const a = ARMP[id], n = invCount(id); return a.t < 2 ? n : Math.max(0, n - (armOn()[a.k] === id ? 0 : 1)); }; // the last one of a good piece is never scrapped by accident
function armScrap(id, all) { const n = all ? Math.max(0, invCount(id) - (armOn()[ARMP[id].k] === id ? 0 : 1)) : Math.min(1, armSpare(id)); if (n < 1) return 0; const r = ARMP[id].c ? { ...ARMSCR[0] } : ARMSCR[ARMP[id].t], g = {}; if (ARMP[id].s === 'scrap') { delete r.fiber; r.scrap = 2; } invRemove(id, n); for (const k in r) g[k] = r[k] * n; toast(`Taken apart: ${gain(g)}`); sfx(200, .12, 'sawtooth', .04, -60); return n; }

// ---- in a fight ----
let ARMSH = 0, ARMHEAL = 0, ARMHITS = 0, ARMWAVE = 0, ARMG = null; const ARMNUM = [];
function armSoak(d, z) { // how much of a hit gets through
  const p = G.p; if (p.lava && !z) return d; let left = d; const c = armBlock() / 100;
  if (armSet('shell') && ARMSH <= 0) { ARMSH = 20; left = 0; burst(p.x, p.y - 7, '#7fe0f0', 14, 45); } else if (c > 0) { left = 0; for (let i = 0; i < d; i++) if (rand() >= c) left++; }
  const foe = z && z.type && !z.an ? (z.hp > 0 ? z : nearest(G.zs, p.x, p.y, 18, o => [o.x, o.y], o => o.layer === p.layer && o.hp > 0)) : null;
  if (foe && armSet('scrap')) { const w = HITW; HITW = null; hurtZombie(foe, 1, foe.x - p.x, foe.y - p.y, 6); HITW = w; } if (foe && armSet('frost')) { foe.numb = Math.max(foe.numb || 0, 2.5); burst(foe.x, foe.y - 6, '#cfefff', 6, 20); }
  if (left < d) { ARMNUM.push({ x: p.x, y: p.y - 20, t: 0 }); sfx(1250, .06, 'square', .045, -500); burst(p.x + p.face * 4, p.y - 7, '#ffffff', 5, 35); G.x.blocked = (G.x.blocked || 0) + d - left; if (!left) p.inv = Math.max(p.inv, .7); }
  return left;
}
function armHit(z, w, dmg, dx, dy) { // your own weapon hits something
  if (!w || G.noReward || ARMWAVE || WBY[w]?.type !== 'Melee') return dmg; if (armSet('ember')) { dmg += 1; burst(z.x, z.y - 7, '#ff9a2e', 4, 25); }
  if (armSet('deep') && ++ARMHITS % 5 === 0) { dmg += 2; ARMWAVE = 1; const p = G.p, save = HITW; HITW = null; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; G.parts.push({ x: p.x + Math.cos(a) * 8, y: p.y - 4 + Math.sin(a) * 6, vx: Math.cos(a) * 80, vy: Math.sin(a) * 60, life: .45, col: i % 3 ? '#5ab0ff' : '#ffffff', layer: p.layer }); }
    for (const o of G.zs) { if (o === z || o.layer !== p.layer || o.hp <= 0 || o.under > 0) continue; const ex = o.x - p.x, ey = o.y - p.y, d = Math.hypot(ex, ey) || 1; if (d < 42) hurtZombie(o, 2, ex, ey, d, 16); } z.kx += dx * .6; z.ky += dy * .6; HITW = save; ARMWAVE = 0; sfx(90, .35, 'sine', .08, -40); G.shake = Math.max(G.shake, .12); }
  return dmg;
}
const armShy = () => armSet('hide') ? .5 : 1, armHunger = () => armSet('wool') ? .55 : 1, armBoat = () => armSet('fisher') ? 1.2 : 1, armLight = () => armSet('miner') ? 1.4 : 1, armHush = () => armSet('choir') ? .5 : 1;
function armTick(dt) {
  if (ARMG !== G) { ARMG = G; ARMSH = 0; ARMHEAL = 0; ARMHITS = 0; armHud(); }
  const p = G.p; ARMSH = Math.max(0, ARMSH - dt); for (const n of ARMNUM) { n.t += dt; n.y -= dt * 14; } while (ARMNUM.length && ARMNUM[0].t > .9) ARMNUM.shift();
  if (p.fish > .05 && armSet('fisher')) p.fish = Math.max(.02, p.fish - dt * .6);
  if (armSet('keeper') && !G.x.dead && p.hp < p.max) { if ((ARMHEAL += dt) >= 25) { ARMHEAL = 0; p.hp = Math.min(p.max, p.hp + 1); burst(p.x, p.y - 8, '#cfe8ff', 8, 20); sfx(900, .12, 'sine', .04, 200); } } else ARMHEAL = 0;
  if ((armTick.t = (armTick.t || 0) - dt) <= 0) { armTick.t = .25; armHud(); }
}
const ARMSHI = pat(['BBBBBBB', 'BccBBBB', 'BcBBBBB', 'BBBBBBB', '.BBBBB.', '..BBB..', '...B...']);
function armTop() { for (const n of ARMNUM) if (n.t < .6 || Math.floor(n.t * 20) % 2) ctx.drawImage(ARMSHI, Math.round(n.x - 4), Math.round(n.y - 4), 8, 8); }
// ---- the small number after the hearts ----
let ARMEL = null;
function armHud() { const h = $('hearts'), v = armBlock(); if (!ARMEL) { ARMEL = document.createElement('span'); ARMEL.id = 'armn'; ARMEL.innerHTML = `<img src="${ARMSHI.toDataURL()}" alt=""><b></b>`; } if (!v) { if (ARMEL.parentNode) ARMEL.remove(); return; } if (ARMEL.parentNode !== h) h.appendChild(ARMEL); const t = v + '%'; if (ARMEL.lastChild.textContent !== t) { ARMEL.lastChild.textContent = t; ARMEL.title = `Armour blocks ${t} of damage`; } }

// ---- the Armour tab ----
const armTag = t => `<i class="atier" style="color:${['#6d675b', '#2f7d22', '#1f66b8', '#7b34bf', '#b06a00'][t]}">${LOOTN[t]}</i>`;
function armHTML(row) {
  const L = armLook(), v = armBlock(), full = Object.keys(ARMS).find(armSet), cnt = {}; for (const k of ARMSLOT) if (L[k]) cnt[L[k]] = (cnt[L[k]] || 0) + 1; const near = Object.keys(cnt).find(s => cnt[s] === 2), pic = armPortrait(L);
  const slot = k => { const a = armWorn(k); return `<button class="aslot" data-aoff="${k}" ${a ? '' : 'disabled'} aria-label="${ARMSN[k]}: ${a ? a.n + ', take off' : 'empty'}"${a ? ` style="--tc:${LOOTC[a.t]}"` : ''}><span class="pic">${a ? `<img src="${armIconURL(a.s, k)}" alt="">` : ''}</span><span><b>${a ? a.n : ARMSN[k]}</b><small>${a ? `Blocks ${a.b}%. Tap to take off` : 'Nothing on'}</small></span></button>`; };
  let h = `<div class="armtop"><div class="ahero">${pic ? `<img src="${pic}" alt="You, as you look now">` : ''}</div><div class="aslots">${ARMSLOT.map(slot).join('')}</div><div class="asum"><p class="ablk"><img src="${ARMSHI.toDataURL()}" alt=""><b>${v}%</b> of damage blocked${v >= ARMCAP ? ' (the most there is)' : ''}</p><p>${full ? `<b>Full set, ${ARMS[full].n}:</b> ${ARMS[full].s}.` : near ? `<b>One more ${ARMS[near].n} piece:</b> ${ARMS[near].s}.` : 'Wear three pieces of one set for its bonus.'}</p></div></div>`;
  const own = Object.values(ARMP).filter(a => invCount(a.id)).sort((a, b) => b.t - a.t || b.b - a.b), dbl = own.some(a => invCount(a.id) - (armOn()[a.k] === a.id ? 0 : 1) > 0);
  h += `<p><b>In your bag</b>${dbl ? ' <button class="btn small" data-adbl="1">Take all doubles apart</button>' : ''}</p>` + (own.map(a => { const w = armWorn(a.k), df = a.b - (w ? w.b : 0), n = invCount(a.id); return row(armIconURL(a.s, a.k), a.n + (n > 1 ? ` × ${n}` : ''), `${armTag(a.t)} Blocks ${a.b}%${df ? ` (${df > 0 ? '+' : ''}${df})` : ''}. ${ARMS[a.s].n} set`, '', `<div class="row"><button class="btn" data-aon="${a.id}">Wear</button>${armSpare(a.id) ? `<button class="btn" data-ascr="${a.id}">Scrap</button>` : ''}</div>`); }).join('') || '<p>No spare pieces. The dead drop them, and harder ones drop better ones.</p>');
  h += '<p><b>Make your own</b></p>' + Object.values(ARMP).filter(a => a.c).map(a => row(armIconURL(a.s, a.k), a.n, `Blocks ${a.b}%`, costHTML(a.c), `<button class="btn" data-amk="${a.id}" ${has(a.c) ? '' : 'disabled'}>${armHas(a.id) ? 'Make another' : 'Make'}</button>`)).join('');
  h += '<p><b>All sets</b></p>' + Object.keys(ARMS).map(s => { const A = ARMS[s], got = ARMSLOT.filter(k => armHas(armId(s, k))).length; return row(armIconURL(s, 'body'), `${A.n} <span class="acnt">${got}/3</span>`, `${armTag(A.t)} ${Math.min(ARMCAP, A.b[0] + A.b[1] + A.b[2])}%. Set: ${A.s}`, '', ''); }).join('');
  return h;
}
function armBind(B) {
  const on = (q, f) => B.querySelectorAll(`[${q}]`).forEach(b => b.onclick = () => { f(b.getAttribute(q)); renderMenu(); });
  on('data-aon', id => armWear(id)); on('data-aoff', k => armOff(k)); on('data-ascr', id => armScrap(id)); on('data-adbl', () => { for (const id in ARMP) armScrap(id, 1); });
  on('data-amk', id => { const a = ARMP[id]; if (!has(a.c)) return; pay(a.c); give(id, 1); sfx(660, .15, 'square', .05, 300); G.x.armMade = (G.x.armMade || 0) + 1; if (!armWorn(a.k)) armWear(id); else toast(`Made: ${a.n}`); });
}
{ const st = document.createElement('style'); st.textContent = `#armn{display:inline-flex;align-items:center;gap:2px;margin-left:4px;font-size:15px;line-height:24px;color:#cfe8ff;text-shadow:1px 1px 0 #1a1224}#armn img{width:16px;height:16px;image-rendering:pixelated}#armn b{font-weight:600}
#menu #tabs [data-t=armour]::before{background-image:url(${armIconURL('scrap', 'body')})}
.armtop{grid-column:1/-1;display:grid;grid-template-columns:auto minmax(0,1.2fr) minmax(0,1fr);gap:8px 12px;align-items:center;min-width:0}.ahero{width:104px;height:116px;display:grid;place-items:center;background:#b6d35b;border:2px solid #1a1224;border-radius:8px;overflow:hidden}.ahero img{width:auto;height:112px;image-rendering:pixelated}
.aslots{display:grid;gap:4px}.aslot{display:grid;grid-template-columns:34px minmax(0,1fr);gap:8px;align-items:center;text-align:left;font:inherit;color:inherit;background:#fbf3df;border:0;border-left:5px solid var(--tc,#c9b68c);border-radius:4px;padding:2px 6px;min-height:36px;cursor:pointer}.aslot[disabled]{opacity:.7;cursor:default}.aslot .pic{width:32px;height:32px;display:grid;place-items:center;background:url(img/ui_slot.png) center/100% 100%}.aslot img{width:24px;height:24px;image-rendering:pixelated}.aslot b{display:block;font-size:14px;line-height:1.1}.aslot small{font:12px/1.2 system-ui,sans-serif;opacity:.8}
.asum p{margin:0 0 4px;font:13px/1.3 system-ui,sans-serif}.asum .ablk b{font-size:22px}.asum .ablk img{width:20px;height:20px;image-rendering:pixelated;vertical-align:-3px;margin-right:4px}.atier{font-style:normal;font-weight:700}.acnt{opacity:.6;font-weight:400}
@media(max-height:500px){.ahero{width:76px;height:92px}.ahero img{height:88px}.aslot{min-height:30px;padding:0 6px}.aslot .pic{width:26px;height:26px}.aslot img{width:20px;height:20px}.aslot b{font-size:12.5px}.aslot small{font-size:11px}.asum p{font-size:12px}.asum .ablk b{font-size:18px}#armn{font-size:12px;line-height:16px}#armn img{width:12px;height:12px}}`; document.head.appendChild(st); }
TIPS.armour = ['Armour', 'Each piece blocks part of the damage. Three pieces of one set do something extra. Open the Armour tab to change what you wear or to make your own.'];
ACH.push(['arm1', 'Dressed for it', 'Wear a full set of armour', () => Object.keys(G.x.armSets || {}).length >= 1], ['arm5', 'A wardrobe', 'Wear five different full sets', () => Object.keys(G.x.armSets || {}).length >= 5], ['armb', 'Did not feel that', 'Block 50 damage with armour', () => (G.x.blocked || 0) >= 50]);
XT.arm = { sets: ARMS, parts: ARMP, wear: armWear, off: armOff, block: armBlock, set: armSet, soak: armSoak, scrap: armScrap, look: armLook, on: () => ({ ...armOn() }), full: s => { for (const k of ARMSLOT) { G.prog.arm = G.prog.arm || {}; G.prog.arm[k] = s ? armId(s, k) : undefined; } armHud(); }, hush: armHush, boat: armBoat, light: armLight, hits: () => ARMHITS, hurt: hurtPlayer, melee: (z, n) => { HITW = 'machete'; const b = z.bleed; hurtZombie(z, n, 1, 0, 1); z.bleed = 0; HITW = null; }, open: () => openMenu('armour'), sh: v => { ARMSH = v; }, heal: v => { ARMHEAL = v; } };
