// ================= small quests worth doing: rescues, escorts, and choices that come back to you =================
var QZ = null;
const rep = n => { G.x.rep = (G.x.rep || 0) + n; };
const dueIn = (d, id, a) => { (G.x.due = G.x.due || []).push([G.day + d, id, a || 0]); };
const QLINE = {
  rescue: [n => `They took ${n}. Not the Choir, the ordinary kind of dead. I can hear shouting when the wind is right. I am too slow to go myself.`, n => `${n} went for water and the water had company. There's an old camp up there. If anyone can still be saved it's today.`, n => `I ran. ${n} didn't. Please don't make me say it again, just tell me you'll go.`],
  escort: [(n, l) => `I need to get to ${l} and I can't do it alone. They always come at people who walk alone. Will you walk with me?`, (n, l) => `I have been standing here since morning trying to be brave enough to walk to ${l}. It isn't working.`, (n, l) => `They smell the medicine I carry, I swear it. Get me to ${l} and I'll pay what I have.`] };
const freeName = () => { const used = new Set([...G.members, ...G.npcs].map(m => m.name)); return pickOne(NAMES.filter(n => !used.has(n) && !Object.values(PPL).some(P => P.n === n))) || 'Stranger'; };
// turns a stranger (or an old "bring me wood" one) into a real quest the first time you talk
function questMake(npc) {
  const i = Math.max(0, isleAt(npc.x, npc.y)), r = rand(), picks = Object.keys(PICKS).filter(k => !(G.x.picked || []).includes(k) && !G.npcs.some(n => n !== npc && n.quest && n.quest.id === k) && (!PICKS[k].ok || PICKS[k].ok())); let q = null;
  if (r < .4 && picks.length && i === 0 || (G.x.picked || []).length === 0 && picks.length && rand() < .5) q = { t: 'pick', id: pickOne(picks) };
  if (!q && r < .72) { const s = landSpot(npc.x, npc.y, 190, 430, i); if (s) q = { t: 'rescue', nm: freeName(), role: pickOne(Object.keys(ROLES)), x: s[0], y: s[1], to: [Math.round(npc.x), Math.round(npc.y) + 6], tl: npc.name, ln: rand() * 3 | 0 }; }
  if (!q) { const toDock = i === 0 && Math.hypot(npc.x - DOCK.x0, npc.y - DOCK.y0) > 260 && rand() < .6, s = toDock ? [DOCK.x0 + 6, DOCK.y0 + 4] : landSpot(npc.x, npc.y, 300, 620, i) || [Math.round(FIRE.x), Math.round(FIRE.y) + 14]; q = { t: 'escort', to: s, tl: toDock ? 'the dock' : s[0] === Math.round(FIRE.x) ? 'your camp' : 'my old shack', hut: toDock || s[0] === Math.round(FIRE.x) ? 0 : 1, ln: rand() * 3 | 0 }; }
  if (q.t === 'pick') { npc.name = PICKS[q.id].n; npc.spr = PICKS[q.id].spr; } if (q.t === 'escort') npc.spr = ROLES[npc.role]?.spr || 'farmer';
  q.pay = { coins: 20 + G.day * 3 + i * 6, ...pickOne([{ token: 3 }, { bandage: 2 }, { scrap: 4 }, { whetstone: 1 }, { heartfruit: 1 }, { seed_pumpkin: 3 }]) }; return (npc.quest = q);
}
function questTalk(npc, opts, close, leave) {
  const q = npc.quest && npc.quest.t ? npc.quest : questMake(npc); npc.keep = 1;
  if (q.t === 'pick') { const P = PICKS[q.id]; $('trole').textContent = P.role; $('ttext').textContent = `"${P.t}"`; $('tname').textContent = npc.name = P.n || npc.name;
    for (const [t, ok, fn] of P.o()) opts.push([t, ok, () => { (G.x.picked = G.x.picked || []).push(q.id); G.npcs.splice(G.npcs.indexOf(npc), 1); close(); gainXP(18); fn(npc); autosave(); }]); opts.push(['Let me think about it', true, close]); return; }
  const active = G.x.qst; $('trole').textContent = q.t === 'rescue' ? 'Looking for someone' : 'Needs an escort';
  if (active && active.by === npc.name) { $('ttext').textContent = active.st ? '"You found them? Where are they?"' : '"Hurry. Please."'; opts.push(['On my way', true, close]); return; }
  $('ttext').textContent = `"${q.t === 'rescue' ? QLINE.rescue[q.ln](q.nm) : QLINE.escort[q.ln](npc.name, q.tl)}" (Pay: ${costTxt(q.pay)})`;
  opts.push([active ? `You are already helping ${active.nm}` : q.t === 'rescue' ? `I'll bring ${q.nm} back` : 'Stay behind me', !active, () => { close(); if (q.t === 'escort') { G.npcs.splice(G.npcs.indexOf(npc), 1); questStart({ t: 'escort', nm: npc.name, role: npc.role || 'farmer', spr: npc.spr, x: npc.x, y: npc.y, to: q.to, tl: q.tl === 'my old shack' ? 'the old shack' : q.tl, hut: q.hut, pay: q.pay, st: 1 }); } else questStart({ t: 'rescue', nm: q.nm, role: q.role, x: q.x, y: q.y, to: [Math.round(npc.x), Math.round(npc.y) + 6], tl: npc.name, by: npc.name, bs: npc.spr, pay: q.pay, st: 0 }); }]);
  opts.push(['Not today', true, close]);
}
function questStart(q) {
  Object.assign(q, { hp: 10, max: 10, qst: 1, inv: 0, face: 1, amb: 0, name: q.nm, d0: Math.max(60, Math.hypot(q.x - q.to[0], q.y - q.to[1])) }); QZ = null; G.x.qst = q;
  banner(q.t === 'rescue' ? `Find ${q.nm}` : `Walk ${q.nm} to ${q.tl}`, q.t === 'rescue' ? 'The pink arrow leads to them. Expect guards.' : 'Stay close. The dead go for people who cannot fight back.'); sfx(520, .2, 'triangle', .05, 120); autosave();
}
// people with something to ask decide what it is before you can see them, so name and looks never change in front of you
function questFolk() {
  const q = G.x.qst; for (const n of G.npcs) if (n.kind === 'quest' && !(n.quest && n.quest.t) && Math.hypot(n.x - G.p.x, n.y - G.p.y) < 420) questMake(n);
  if (!q || !q.by) return; let n = G.npcs.find(n => n.name === q.by); if (!n) { n = { kind: 'quest', name: q.by, x: q.to[0], y: q.to[1] - 6, face: 1, role: 'farmer', spr: q.bs || 'elder', keep: 1, quest: { t: 'rescue' } }; G.npcs.push(n); } // back after a load
  n.wa = -1; n.wt = 9; // they wait on the spot
}
function questTick(dt) {
  if (coopGuest() || G.visit) return; dueTick(); questFolk(); const q = G.x.qst, p = G.p; if (!q) return; q.inv = Math.max(0, (q.inv || 0) - dt); q.name = q.nm; q.qst = 1;
  if (!q.st) { const near = nearHumans(q.x, q.y, 165);
    if (!QZ && near) { QZ = guardRing(q.x, q.y, Math.min(9, 3 + (G.day * .6 | 0)), 26, [dangerType('walker'), 'walker', dangerType('drowned')], true); if (G.day > 5 && QZ[0]) { QZ[0].elite = 1; QZ[0].hp = QZ[0].max = QZ[0].hp * 3; } }
    else if (QZ && !alive(QZ).length) { QZ = null; q.st = 1; q.d0 = Math.max(60, Math.hypot(q.x - q.to[0], q.y - q.to[1])); jingle(); banner(`${q.nm} is free`, `Now get them to ${q.tl}. The pink arrow shows the way.`); autosave(); }
    else if (QZ && !nearHumans(q.x, q.y, 480)) { G.zs = G.zs.filter(z => !QZ.includes(z)); QZ = null; }
    return; }
  if (p.boat || p.layer || G.home || wkDeck(p.x, p.y)) { q.x = p.layer || G.home ? q.x : p.x; q.y = p.layer || G.home ? q.y : p.y; q.aboard = 1; return; } q.aboard = 0;
  let gx = p.x - p.fx * 13, gy = p.y - p.fy * 10; const D = Math.hypot(p.x - q.x, p.y - q.y); if (D > 260) { q.x = p.x - p.fx * 12; q.y = p.y - p.fy * 9; if (blockedSurface(q.x, q.y, q)) { q.x = p.x; q.y = p.y; } }
  const dx = gx - q.x, dy = gy - q.y, d = Math.hypot(dx, dy); if (D > 17 && d > 2) { const s = Math.min(d, (D > 60 ? 62 : 47) * dt), step = (x, y) => tAt(x, y) >= 3 && !xBlock(x, y); const nx = q.x + dx / d * s, ny = q.y + dy / d * s; if (step(nx, q.y)) q.x = nx; if (step(q.x, ny)) q.y = ny; q.face = dx > 0 ? 1 : -1; q.moving = (q.moving || 0) + dt; } else q.moving = 0;
  const left = Math.hypot(q.x - q.to[0], q.y - q.to[1]);
  if (q.amb < (q.t === 'escort' ? 2 : 1) && left < q.d0 * (q.t === 'escort' ? [.68, .34] : [.5])[q.amb] && left > 60) { q.amb++; const n = Math.min(8, 2 + (G.day / 2 | 0)); let k = 0; for (let i = 0; i < n; i++) { const z = spawnNear(dangerType(rand() < .5 ? 'walker' : 'drowned'), q.x, q.y, 95, false); if (z) { z.pack = time; k++; } } if (k) { toast(`${q.nm}: "Behind us! They're coming!"`); sfx(140, .5, 'sawtooth', .05, -30); } }
  if (left < 24 || left < 44 && Math.hypot(p.x - q.to[0], p.y - q.to[1]) < 30) questDone(q); // they stop a few steps behind you, so your being there counts
}
function questDone(q) {
  G.x.qst = null; QZ = null; rep(1); G.x.helped = (G.x.helped || 0) + 1; const got = gain(q.pay); gainXP(30 + G.day); jingle(); const by = G.npcs.findIndex(n => n.name === q.by); if (by >= 0) { const n = G.npcs[by]; n.kind = 'thanks'; n.quest = null; n.keep = 0; }
  const spr = ROLES[q.role]?.spr || 'farmer'; autosave();
  const line = q.t === 'rescue' ? `"${q.tl === 'your camp' ? 'Is that a real fire?' : `${q.tl}! You found somebody stubborn enough.`}"` : pickOne(['"I kept waiting for you to run. You never ran."', '"I could have done that alone." Their hands are still shaking. "No, I couldn\'t."', '"If anyone asks, I fought two of them. Let me have that."']);
  standBy(q, spr, () => { const free = beds() > G.members.length; say(q.nm, q.t === 'rescue' ? 'Safe' : 'You made it', `${line} (${got})`, [...(free ? [['We have a spare bed at camp', () => { G.members.push({ name: q.nm, role: q.role, x: q.x, y: q.y, hp: 4, max: 4, cd: 0, face: 1, infected: false, tx: FIRE.x, ty: FIRE.y, wt: 0, lv: 1, xp: 0 }); toast(`${q.nm} joins your camp`); autosave(); }]] : []), ['Take care of yourself', () => autosave()]], spr); });
}
function questFail(q) { G.x.qst = null; QZ = null; rep(-1); G.x.lost = (G.x.lost || 0) + 1; burst(q.x, q.y - 6, '#c0392b', 12, 30); banner(`${q.nm} didn't make it`, 'You carry what they had on them back to the fire. It is not much.'); sfx(90, .8, 'sine', .07, -30); const by = G.npcs.findIndex(n => n.name === q.by); if (by >= 0) G.npcs.splice(by, 1); autosave(); }
function questDrop() { const q = G.x.qst; if (!q) return; G.x.qst = null; if (QZ) { G.zs = G.zs.filter(z => !QZ.includes(z)); QZ = null; } const n = G.npcs.findIndex(n => n.name === q.by); if (n >= 0) G.npcs.splice(n, 1); toast(q.st ? `${q.nm} waits a moment, then goes on alone` : 'You let it go'); autosave(); }
// ---- choices: what you decide comes back in a few days ----
const PICKS = {
  mask: { n: 'Lio', spr: 'scav', role: 'Barefoot, holding a pale mask', t: 'Please. I took it off an hour ago and they are already humming behind me. You have a fence. Hide me, just for tonight.', o: () => [
    ['Get inside. They won\'t find you', true, () => { rep(2); G.x.spied = G.day; dueIn(2, 'lioStays'); toast('Lio crawls under the hut. The humming gets closer. Be ready tonight'); choirHum(); }],
    ['Take this food and run for the dock (2 food)', G.res.food >= 2, () => { G.res.food -= 2; rep(1); dueIn(3, 'lioGift'); toast('Lio is gone before you can say good luck'); }],
    ['"Here! Over here!" (the Choir pays 50 coins)', true, () => { rep(-3); gain({ coins: 50 }); opine('mask'); dueIn(4, 'lioMask'); choirHum(); toast('Two pale masks step out of the trees. One of them bows to you. +50 coins'); }]] },
  meds: { n: 'Corin', spr: 'builder', role: 'Hands full of somebody else\'s bandages', t: 'All right, yes, I took them from the woman at the spring. My daughter has a fever. She only had a cough. You would have done it too.', o: () => [
    ['Go. Run', true, () => { rep(1); dueIn(2, 'medsBack'); toast('Corin nods once and runs'); }],
    ['Give me those. They aren\'t yours', true, () => { gain({ bandage: 3, coins: 15 }); dueIn(3, 'medsAlone'); toast('The woman at the spring thanks you: +3 bandages, +15 coins'); }],
    ['Keep half, and take these too (2 bandages)', G.res.bandage >= 2, () => { G.res.bandage -= 2; rep(2); dueIn(3, 'medsBoth'); toast('Corin cannot look at you, but takes them'); }]] },
  seat: { n: 'Hanne and Bo', spr: 'farmer', role: 'Two people, one seat', t: 'It\'s a good little boat, but it only floats with one of us in it. We have been arguing since Tuesday. You choose. We\'ll both hate you, and that\'s fine.', o: () => [
    [`Hanne goes. Bo, come with me${beds() > G.members.length ? '' : ' (you need a free bed)'}`, beds() > G.members.length, () => { joinPlain('Bo', 'guard'); dueIn(4, 'seatLetter', 0); }],
    [`Bo goes. Hanne, come with me${beds() > G.members.length ? '' : ' (you need a free bed)'}`, beds() > G.members.length, () => { joinPlain('Hanne', 'farmer'); dueIn(4, 'seatLetter', 1); }],
    ['Then build it bigger (15 wood)', G.res.wood >= 15, () => { G.res.wood -= 15; rep(2); dueIn(3, 'seatBoth'); toast('By evening they are both at sea, still arguing'); }]] },
  cache: { n: 'Dag', spr: 'guard', role: 'Knows where something is buried', t: 'My partner and I hid our pay on this island. My partner is down by the shore with the dead now. Half for you, half for me, and we never talk about it.', o: () => [
    ['Half and half. Deal', true, () => { rep(1); const q = landSpot(FIRE.x, FIRE.y, 260, 700); if (q) G.treasures.push({ x: q[0], y: q[1] }); gain({ coins: 25 }); dueIn(2, 'dagHonest'); toast('Dag marks a red X on your map and gives you 25 coins'); }],
    ['I\'ll take all of it', true, () => { rep(-2); gain({ coins: 90 }); dueIn(2, 'dagAngry'); toast('Dag puts a purse in your hand without a word. +90 coins'); }],
    ['Keep it. Buy a way home', true, () => { rep(2); dueIn(5, 'dagHome'); toast('Dag stands there for a while after you leave'); }]] },
  chain: { n: 'Ysolde', spr: 'medic', role: 'Something is moving in the shed behind her', t: 'He doesn\'t bite me. He knows my voice. I keep him on a chain and I read to him at night. You weren\'t meant to see that. Please, leave us be.', o: () => [
    ['I\'m sorry. This has to end', true, n => { rep(1); const z = spawnNear('walker', n.x, n.y, 34, false); if (z) { z.elite = 1; z.hp = z.max = z.hp * 4; z.pack = time; } gain({ coins: 20 }); dueIn(3, 'chainRing'); toast('The chain snaps before you reach the door'); }],
    ['I didn\'t see anything', true, () => { dueIn(2, 'chainLoose'); toast('She closes the door very gently'); }],
    ['Then use a better chain (4 scrap)', G.res.scrap >= 4, () => { G.res.scrap -= 4; rep(1); dueIn(4, 'chainRead'); toast('You fix the chain together. He watches your hands'); }]] },
  lantern: { n: 'Minnow', spr: 'minnow', role: 'A child with a lantern too big for them', t: 'I wave it every night so ships can find us! From the rocks, because it\'s the highest place. Two ships came already. They stopped really fast.', o: () => [
    ['Not from the rocks. Come and help me with the harbor lights', true, () => { rep(2); dueIn(2, 'minnowHelp'); toast('Minnow walks next to you holding the lantern with both hands'); }],
    ['Give me the lantern. Now', true, () => { rep(-1); gain({ scrap: 3, coins: 10 }); dueIn(3, 'minnowSad'); toast('Minnow gives it up without a word. +3 scrap, +10 coins'); }],
    ['Keep waving. Someone might come', true, () => { dueIn(1, 'minnowWreck'); toast('Minnow beams at you'); }]] },
};
function joinPlain(name, role) { G.members.push({ name, role, x: G.p.x + 8, y: G.p.y, hp: 4, max: 4, cd: 0, face: 1, infected: false, tx: FIRE.x, ty: FIRE.y, wt: 0, lv: 1, xp: 0 }); jingle(); toast(`${name} joins your camp`); }
const DUE = {
  lioStays: () => { const free = beds() > G.members.length; if (free) joinPlain('Lio', 'scav'); else gain({ heartfruit: 1 }); tellSoon('Lio', 'Out from under the hut', ['"They stood at the fence and sang my name. You heard. Nobody opened the gate."', free ? '"I can cook a little. I can keep watch a lot. If you\'ll have me." (Lio joins the camp)' : '"I\'ll go to the harbor when there\'s a roof there. Here. I found this in my mask." (+1 heartfruit)'], 'scav', () => { choirOff() || choirPage('lio'); }); },
  lioGift: () => { gain({ coins: 30, mapfrag: 1 }); tellSoon('A parcel by the gate', 'Tied with a strip of white cloth', ['"I got as far as the dock and there was a boat, a real one. I left you what I had. L." (+30 coins, a map piece)'], 'scav'); },
  lioMask: () => { G.x.spied = G.day; tellSoon('Someone at the tree line', 'A new mask, too big for its wearer', ['They stand there all morning and do not hum. You recognise the bare feet.', 'You told the Choir where to find one person behind your fence. Now they know that there is a fence.'], 'mask'); },
  medsBack: () => { gain({ bandage: 5 }); tellSoon('Corin', 'With a small girl on his shoulders', ['"She wanted to see who it was." The girl waves with a bandaged hand.', '"I paid the woman at the spring back as well. This is yours." (+5 bandages)'], 'builder'); },
  medsAlone: () => { rep(-1); tellSoon('The path to the spring', 'Somebody has built a very small cairn', ['There are flowers on it, and one clean bandage under a stone.', 'Nobody says anything to you about it. That is worse.'], 'builder'); },
  medsBoth: () => { gain({ bandage: 2, seed_herb: 4, coins: 20 }); tellSoon('Corin and the woman from the spring', 'At your gate, together', ['"We got talking," she says. "He is a terrible thief and a very good gardener."', 'They leave a basket: bandages, seeds and coins.'], 'farmer'); },
  seatLetter: a => { gain({ coins: 40 }); tellSoon('A letter, badly folded', `From ${a ? 'Bo' : 'Hanne'}`, [`"It floats. I am furious with you both. There is a town here with a bakery. Tell ${a ? 'Hanne' : 'Bo'} I am keeping the other chair empty." (+40 coins)`], 'farmer'); },
  seatBoth: () => { gain({ coins: 55, brass: 2 }); tellSoon('A crate on the beach', 'Addressed to "The one with the wood"', ['"We made it. We have opened a ferry. We argue about the timetable." (+55 coins, 2 brass)'], 'farmer'); },
  dagHonest: () => { gain({ scrap: 4 }); tellSoon('Dag', 'Leaning on your gate', ['"Went back for my half and it was still there. Do you know how long it is since something was still there?" (+4 scrap)'], 'guard'); },
  dagAngry: () => { const n = Math.min(35, G.coins); G.coins -= n; tellSoon('Your purse', 'Cut open, very neatly', [`Somebody was in the camp last night. They took ${n} coins and left the empty purse on your pillow.`, 'Next to it, in charcoal: "Half."'], 'guard'); },
  dagHome: () => { gain({ coins: 70, whetstone: 1 }); tellSoon('Dag\'s sister', 'She came all this way to say it', ['"My brother walked in at breakfast. He told us a stranger gave him the whole of it back. I didn\'t believe there was a stranger."', '"Now I do. This is from my mother." (+70 coins, a whetstone)'], 'medic'); },
  chainRing: () => { gain({ heartfruit: 1 }); tellSoon('Ysolde', 'With a spade over her shoulder', ['"I read him the last chapter. I should have done it a year ago." She gives you a ring, then changes her mind and gives you fruit instead. (+1 heartfruit)'], 'medic'); },
  chainLoose: () => { planSoon('raid', 8); tellSoon('The shed', 'The door is open', ['The chain is broken at the wall. There is a book lying open on the floor, face down.', 'There are two sets of footprints, and they are walking the same way. Towards your camp.'], 'medic'); },
  chainRead: () => { gain({ coins: 35, bandage: 2 }); tellSoon('Ysolde', 'She has brought the book', ['"He turned the page last night. By himself. I don\'t need you to believe me."', '"Take these. You are the only one who helped." (+35 coins, 2 bandages)'], 'medic'); },
  minnowHelp: () => { gain({ token: 5 }); G.x.minnow = 1; tellSoon('Minnow', 'Head lamplighter', ['"I told the light which side the rocks are on. It has to know that."', '"You can have my lucky tokens. I won them. Fairly, mostly." (+5 Lucky Tide tokens)'], 'minnow'); },
  minnowSad: () => { tellSoon('A drawing nailed to the gate', 'In crayon', ['It shows the camp at night with all of its lights out. You are in it, holding a lantern that is bigger than you.'], 'scav'); },
  minnowWreck: () => { planSoon('wreck', 6); planSoon('flare', 32); rep(-1); tellSoon('Minnow', 'Out of breath', ['"Another one came! It stopped even faster!" The lantern is still lit. "There are people in the water. I don\'t think they like it."'], 'minnow'); },
};
// what you decided comes back on its day, one thing at a time, in a quiet moment; until then it stays in the save
function dueTick() {
  const L = G.x.due; if (!L || !L.length || G.phase !== 'day' || G.t < 4 || G.t > G.dayLen - 45 || TELLQ.length || STAND.length || !calm()) return; const i = L.findIndex(d => d[0] <= G.day); if (i < 0) return;
  const [, id, a] = L.splice(i, 1)[0]; try { DUE[id]?.(a); } catch (e) { console.warn('due', id, e); } autosave();
}
function dayDawn() { dayFresh(); dayPlan(); }
// people you helped come and stand with you on the last night
function repNight() { const r = G.x.rep || 0; if (G.x.night !== 'final' || r < 2) return; const k = Math.min(.35, r * .04); G.queue = Math.round(G.queue * (1 - k)); setTimeout(() => G && G.phase === 'night' && banner('You are not alone', 'Everybody you helped is out there in the trees with whatever they could find. Some of the dead will never reach you.'), 7000); }
function questDraw(L) {
  const q = G.x.qst; if (!q) return;
  if (!q.aboard && vis(q.x, q.y)) L.push([q.y, () => { if (q.inv > 0 && Math.floor(time * 20) % 2) return; drawPerson(q, ROLES[q.role]?.spr || q.spr || 'farmer', q.x, q.y); if (!q.st) { ctx.fillStyle = '#cbb27a'; ctx.fillRect(Math.round(q.x) - 4, Math.round(q.y) - 8, 8, 1); ctx.fillRect(Math.round(q.x) - 4, Math.round(q.y) - 6, 8, 1); at('b_heart', q.x - 5, q.y - 28 - Math.floor(time * 2) % 2); } else lifeBar(q); }]);
  if (q.st && q.hut && vis(q.to[0], q.to[1], 40)) L.push([q.to[1] - 8, () => at('tent', q.to[0] - 8, q.to[1] - 22)]);
}
function questTop() { const q = G.x.qst; if (!q || G.p.layer || G.build) return; if (!q.st) { if (Math.hypot(q.x - G.p.x, q.y - G.p.y) > 70) edgeArrow(q.x, q.y - 10, '#ff8fd0', true); } else edgeArrow(q.to[0], q.to[1] - 8, '#ff8fd0', true); }
function questMini(g) { const q = G.x.qst; if (!q) return; const x = (q.st ? q.to[0] : q.x) / MMS | 0, y = (q.st ? q.to[1] : q.y) / MMS | 0; g.fillStyle = '#1a1224'; g.fillRect(x - 2, y - 2, 5, 5); g.fillStyle = Math.floor(time * 3) % 2 ? '#ff8fd0' : '#ffffff'; g.fillRect(x - 1, y - 1, 3, 3); }
const questLine = () => { const q = G.x.qst; return q ? (q.st ? `Take ${q.nm} to ${q.tl}` : `Free ${q.nm}, then bring them to ${q.tl}`) : ''; };
XT.quest = { make: questMake, start: questStart, get: () => G.x.qst, picks: () => Object.keys(PICKS), due: () => G.x.due || [], dues: () => Object.keys(DUE), run: id => DUE[id](0), dawn: dueTick, drop: questDrop, rep: () => G.x.rep || 0, talk: n => talk(n), pickNpc: id => { const n = { kind: 'quest', name: 'X', x: G.p.x + 6, y: G.p.y + 4, face: 1, wa: -1, wt: 1e9, role: 'farmer', spr: PICKS[id].spr, quest: { t: 'pick', id } }; G.npcs.push(n); talk(n); } };
