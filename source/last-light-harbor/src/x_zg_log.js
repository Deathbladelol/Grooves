// ================= the captain's log: the intro's story carried through the game =================
// why each goal matters, in the same order as STEPS
var WHY = [
  'Whoever lived here put this fence up for a reason. You have until dark to find out what it was.',
  'Everything you need starts with wood: walls, a boat, and a fire a ship could see.',
  'The walls that hold are made of stone, and so is the ring for the signal fire.',
  'The harbor has been dark for eight winters. Start with one small light.',
  'The sea took your crew, and at night it brings them back. Get through one night and you will know that you can.',
  'The supply ships are never coming. If anyone is to stay here, the island has to feed them.',
  'A hot meal is what makes this a camp and not a wreck.',
  'You were sent to find out who is still alive. Here is where you keep them.',
  'The lights you need are on the other islands. You arrived by ship and you will have to leave the same way.',
  'Forty ships came before yours. Somebody out there may know what happened to them.',
  'She led you onto the rocks because there was no true light to steer by. Put one back.',
  'Six beacons mark the safe way through the reef. Until they all burn, no rescue ship will get in alive.',
  'The seventh light tells a ship that somebody is here.',
  'She knows what you are doing. This is the night she comes to stop it.',
  'The harbor is lit. What happens to it now is up to you.',
];
function whyHTML() { const w = WHY[G.x.q]; return w ? `<p class="fine why">${esc(w)}</p>` : ''; }
// ---- the crew of the Petrel: one of them walks out of the sea each night ----
var CREW = [
  ['Agnes', 'first mate', 'Agnes told you the light looked wrong. You said it was the rain.'],
  ['Tomas', 'cook', 'Tomas always saved an extra potato for whoever had the night watch.'],
  ['Anders', 'bosun', 'Anders could tie any knot with one hand, and did, to show off.'],
  ['Odile', 'navigator', 'Odile\'s last chart is folded in the coat. The harbor is marked in the right place.'],
  ['Yusuf', 'carpenter', 'Yusuf had already patched the hull twice that night.'],
  ['Nell', 'sailmaker', 'Nell sewed a small bird inside every coat. Here it is.'],
  ['Calder', 'keeper of the oil', 'Calder counted the barrels every morning. Two hundred, none missing.'],
  ['Ines', 'at the wheel', 'Ines had the wheel. You gave the order.'],
  ['Hob', 'deckhand', 'Hob could not swim, and only ever told you.'],
  ['Perrin', 'deckhand', 'Perrin was carrying a letter for somebody on Palm Cay. The ink has run.'],
  ['Old Silas', 'deckhand', 'Silas had been here when the light still worked. "You\'ll see," he kept saying.'],
];
var crewT = 0;
const crewOK = () => !!(G && G.x && !G.visit && !coopGuest());
const tagsOf = () => (G.x.tags = G.x.tags || []);
function crewTick(dt) {
  if ((crewT -= dt) > 0 || !crewOK()) return; crewT = 1; recapSave();
  if (G.phase !== 'night' || tagsOf().length >= CREW.length || G.x.crewDay === G.day || G.nightT < 6 || G.zs.some(z => z.crew != null && z.hp > 0)) return;
  const z = G.zs.find(q => q.night && q.hp > 0 && !q.boss && q.layer === 0 && (q.type === 'drowned' || q.type === 'walker')); if (z) z.crew = tagsOf().length;
}
function crewKill(z) {
  if (z.crew == null || !crewOK() || G.x.crewDay === G.day) return; const C = CREW[z.crew], T = tagsOf(); if (!C || T.length !== z.crew) return;
  T.push(G.day); G.x.crewDay = G.day; gainXP(10); gain({ coins: 5 }); burst(z.x, z.y - 10, '#9fd8ff', 10, 30); sfx(520, .5, 'sine', .05, -120);
  setTimeout(() => { if (G && running) banner(`${C[0]}, ${C[1]} of the Petrel`.replace('at the wheel of', 'helm of'), C[2]); }, 500);
  if (T.length === CREW.length) setTimeout(() => { if (!G || !running || paused) return; G.p.max++; G.p.hp++; pages('Eleven name tags', 'The crew of the Petrel', ['You lay them out by the fire in the order they used to stand watch. Eleven. You count again.', 'There were twelve in your crew. Jun\'s tag is not here. (+1 max heart)'], 'survivor', () => autosave()); }, 6500);
}
XT.crew = { list: CREW, tick: () => { crewT = 0; crewTick(0); }, tags: () => tagsOf(), kill: z => hurtZombie(z, 999, 1, 0, 1) };
// ---- the log itself ----
function openLog() {
  if (!G || G.visit) return;
  openPanel('Captain\'s log', () => {
    const P = t => `<p class="lp">${esc(t)}</p>`, n = litCount(), T = tagsOf(), ppl = G.members.filter(m => PPL[m.cid]);
    const row = (ok, a, b) => `<div class="hrow${ok ? ' ok' : ''}"><span class="hk" aria-hidden="true">${ok ? '✔' : '○'}</span><div><b>${esc(a)}</b><small>${esc(b)}</small></div></div>`;
    return `<p class="hgoal"><b>Now:</b> ${esc((STEPS[G.x.q] || STEPS[STEPS.length - 1]).t)}</p>${whyHTML()}
      <h3 class="lh">How I got here</h3>
      ${P('I am the captain of the Petrel. Eight winters ago the supply ships to these seven islands stopped, and the lighthouse went dark. Forty ships came to help and none returned. Ours was the forty-first.')}
      ${P('On the third night there was a storm. Jun saw a light where the harbor should be and I steered for it. It was a woman with a lantern, walking on the water. She led us onto the reef. I washed up here alone.')}
      <h3 class="lh">The plan</h3>
      ${P(`Keep the camp fire burning. Light the six beacons on the other islands (${n} of 6 so far), then the signal fire by the dock. Seven lights show a ship the safe way in.`)}
      <h3 class="lh">What I have found out</h3>
      <div class="hlist">${CHAPO.map(k => { const C = CHAP[k], nm = ISLES.find(s => s.kind === k).name, got = logs()[k]; return row(got, got ? `${nm}: ${C.t}` : nm, got ? C.log[1] : 'I have not found the keeper\'s log here yet.'); }).join('')}</div>
      ${n ? `<h3 class="lh">Her last letter</h3>${P(`"${LETTERS[n]}"`)}` : ''}
      ${ppl.length ? `<h3 class="lh">People at my fire</h3><div class="hlist">${ppl.map(m => { const q = PPL[m.cid], t = pOf(m.cid).t; return row(t >= 3, q.n, t ? q.s.slice(0, t).join(' ') : 'I have not asked about their past yet.'); }).join('')}</div>` : ''}
      <h3 class="lh">The crew of the Petrel (${T.length} of 12 found)</h3>
      ${P('Some of the dead wear our blue caps. I look for a name tag every time.')}
      <div class="hlist">${CREW.map((c, i) => row(i < T.length, `${c[0]}, ${c[1]}`, i < T.length ? `Night ${T[i]}. ${c[2]}` : 'Lost at sea.')).join('')}${row(G.x.won && G.x.ending !== 'join', 'Jun, lookout', G.x.won && G.x.ending !== 'join' ? 'Found alive, under a pale mask.' : n >= 3 ? 'She sent me Jun\'s cap. It was dry, and it had been mended.' : 'Lost at sea.')}</div>`;
  }, B => { B.scrollTop = 0; $('menures').innerHTML = ''; });
}
XT.log = openLog;
{ const b = el('button', { class: 'btn', id: 'plog', text: 'Captain\'s log' }); $('phelp').after(b); b.onclick = () => { $('paused').hidden = true; paused = false; openLog(); }; }
// ---- what the short intro says about your own game ----
var recapWas = '';
function recapSave() {
  const s = JSON.stringify({ day: G.day, lit: CHAPO.map((k, i) => lit(k) ? i : -1).filter(i => i >= 0), who: G.members.map(m => m.name).slice(0, 12), next: G.x.won ? '' : (STEPS[G.x.q] || {}).t || '', won: G.x.won ? 1 : 0 });
  if (s === recapWas) return; recapWas = s; try { localStorage.setItem(INTRO.RKEY, s); } catch (e) {}
}
// ---- the first morning: a new game starts with you waking up on the beach ----
var wakeOff = 0; try { wakeOff = +localStorage.getItem('llh-nointro') || 0; } catch (e) {}
function firstWake() {
  if (G.x.woke) return; G.x.woke = 1; const F = el('div', { id: 'wakefade', 'aria-hidden': 'true' }, $('frame')); setTimeout(() => F.classList.add('open'), 60); setTimeout(() => F.remove(), 3200);
  const short = window.STORYSEEN;
  pages('Captain\'s log', 'Harbor Isle, the first morning', [
    ...(short ? [] : ['I was captain of the Petrel, the forty-first ship sent to find out what happened to these islands. In the storm we followed a light. It was a woman with a lantern, walking on the water, and she led us onto the rocks.']),
    'I woke up on the sand. The Petrel is gone and so is my crew. There is a camp here with a hut, a broken fence and a fire ring full of cold ash. Nobody answers when I call.',
    'I got the fire going with my last dry match. If I can hold this place, I can light the harbor again and bring a ship in safely. First, the fence. It will be dark by tonight.',
  ], 'survivor', () => { coachHud(true); autosave(); });
}
function wakeTick() { if (wakeOff || !crewOK() || !running || paused || window.INTRO_ON || G.x.woke || G.day > 1 || G.x.q > 0 || G.x.nightsOk || G.t > 20) return; firstWake(); }
XT.wake = f => { wakeOff = 0; G.x.woke = 0; if (f) window.STORYSEEN = 0; firstWake(); };
function logTick(dt) { crewTick(dt); wakeTick(); }
