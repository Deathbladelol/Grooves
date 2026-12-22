// ================= welcome tour: a friendly walk around the screen and the camp for new players =================
const TOUR = [
  { t: 'Welcome to Last Light Harbor!', b: 'The Petrel is gone, but you made it to shore. This empty camp on Harbor Isle is yours now, and the whole plan starts here.\n\nLet\'s look around so you know where everything is. It takes about a minute.', first: 1 },
  { t: 'This is you', b: 'Move with {move}. Walk up to anything and press {act} to use it: chop trees, pick things up, talk to people, open chests and fix the fence.', w: () => [G.p.x, G.p.y - 6], r: 22 },
  { t: 'Your supplies', b: 'Wood, stone, fiber, food and coins show up here as you gather them. Everything also goes in your Bag ({bag}): 30 slots that hold up to 200 each.', e: ['res'] },
  { t: 'Health and hunger', b: 'Hearts are your health. The bowl is your belly: eat food ({eat}) or cook a meal at the fire. With a full belly you heal on your own.', e: ['hearts', 'belly'] },
  { t: 'Day, night and seasons', b: 'This bar shows how much daylight is left. At night the drowned walk out of the sea, so be home by dark. Every 4 days the season changes.', e: ['phase', 'season'] },
  { t: 'Your goal', b: 'This always shows what to do next. Tap it any time for a step-by-step checklist, where to find what you need, and a "Show me" arrow that leads you there.', e: ['goal'] },
  { t: 'Tips and help', b: 'This card explains the next step and which buttons to press. "More help" opens the checklist. The yellow arrow on screen points the way.', e: ['coach'] },
  { t: 'The map', b: 'The corner map shows the land around you. The blinking square is you. Tap it (or press {map}) to see the whole sea and drop pins.', e: ['mapbox'] },
  { t: 'Your hotbar', b: 'The first 5 slots of your bag. Pick one with {hot} to hold a tool, weapon, seeds or food, and press {use} to use it.', e: ['hot'] },
  { t: 'Menus', b: 'Bag ({bag}), Craft ({craft}) and Build ({build}). Craft makes tools like the pickaxe. Build places walls, torches and tents. Pause with {pause}.', e: ['mini'] },
  { t: 'The camp fire', b: 'The heart of your camp. Cook meals here. At night the dead head straight for it, so keep the fence around camp fixed.', w: () => [FIRE.x, FIRE.y], r: 26 },
  { t: 'The job board', b: 'People post jobs here for coins and loot. Come back whenever you want something to do.', w: () => [BOARD.x, BOARD.y - 4], r: 22 },
  { t: 'The stash', b: 'Keep spare loot safe in here. Later you can upgrade weapons at the workshop on the other side of camp.', w: () => [STASH.x, STASH.y - 2], r: 20 },
  { t: 'Arcade and casino', b: 'Play Dustline Rally or the classic Turbo Dust Rally (top 3 wins coins), or bet your supplies at the Lucky Tide Casino. Walk up and press {act}.', w: () => [(ARC.x + CAS.x) / 2, ARC.y + 6], r: 30 },
  { t: 'The dock', b: 'Once you craft a raft, launch it from here to sail to six more islands. Each one has a beacon to light.', w: () => [(DOCK.x0 + DOCK.x1) / 2, DOCK.y0 + 10], r: 30 },
  { t: 'You\'re all set!', b: 'Your first goal: fix the broken fence. Follow the yellow arrow, and tap the goal at the top whenever you\'re not sure what to do.\n\nGood luck out there, and keep the fire burning.', last: 1 },
];
let tourI = -1, tourList = [], tourRaf = 0, tourWait = 0;
const tourEl = el('div', { id: 'tour', hidden: '', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tourh' }, $('frame'));
tourEl.innerHTML = '<div class="tspot" aria-hidden="true"></div><div class="card tcard"><p class="tstep"></p><h2 id="tourh"></h2><div class="tbody"></div><div class="row"><button class="btn small" id="tback">Back</button><button class="btn" id="tnext">Next</button></div><button class="linkbtn" id="tskip">Skip the tour</button></div>';
const tSpot = tourEl.querySelector('.tspot'), tCard = tourEl.querySelector('.tcard');
const shown = e => e && !e.hidden && e.offsetParent !== null && e.getBoundingClientRect().width > 0;
function tourOK(s) { return s.w || s.first || s.last || (s.e && s.e.some(id => shown($(id)))); }
function startTour(force) {
  if (!G || !running || G.visit || tourI >= 0) return;
  if (G.build) stopBuild(); if (!$('menu').hidden) closeMenu();
  tourList = TOUR.filter(s => !force || !s.first); paused = true; tourEl.hidden = false; tourI = 0;
  TOURCAM = { x: G.p.x, y: G.p.y }; tourShow(); tourRaf = requestAnimationFrame(tourTick);
}
function tourEnd() {
  tourEl.hidden = true; tourI = -1; TOURCAM = null; cancelAnimationFrame(tourRaf);
  try { localStorage.setItem('llh-toured', '1'); } catch (e) {}
  if (G?.x) G.x.toured = 1; paused = false; coachHud(true); autosave();
}
function tourGo(d) {
  let i = tourI + d;
  while (i >= 0 && i < tourList.length && !tourOK(tourList[i])) i += d;
  if (i >= tourList.length) return tourEnd(); if (i < 0) return;
  tourI = i; tourShow(); sfx(520 + i * 20, .05, 'triangle', .04, 60);
}
function tourShow() {
  const s = tourList[tourI]; if (!s) return;
  const n = tourList.filter(tourOK).length, k = tourList.slice(0, tourI + 1).filter(tourOK).length;
  tourEl.querySelector('.tstep').textContent = s.first ? '' : `${k} of ${n}`;
  $('tourh').textContent = s.t;
  const body = s.b;
  tourEl.querySelector('.tbody').innerHTML = body.split('\n\n').map(p => `<p>${fillKeys(p)}</p>`).join('');
  $('tback').hidden = !!s.first || tourI === 0; $('tskip').hidden = !!s.last;
  $('tnext').textContent = s.first ? 'Show me around' : s.last ? 'Let\'s go!' : 'Next';
  $('tskip').textContent = s.first ? 'No thanks, I\'ll explore on my own' : 'Skip the tour';
  tourEl.classList.toggle('center', !!(s.first || s.last)); tourPlace(); $('tnext').focus();
}
function tourRect(s) {
  const f = $('frame').getBoundingClientRect();
  if (s.e) {
    const rs = s.e.map($).filter(shown).map(e => e.getBoundingClientRect()); if (!rs.length) return null;
    const x0 = Math.min(...rs.map(r => r.left)), y0 = Math.min(...rs.map(r => r.top)), x1 = Math.max(...rs.map(r => r.right)), y1 = Math.max(...rs.map(r => r.bottom));
    return { x: x0 - f.left - 5, y: y0 - f.top - 5, w: x1 - x0 + 10, h: y1 - y0 + 10 };
  }
  if (s.w && camActive()) { const [wx, wy] = s.w(), [cx, cy] = camW2S(wx, wy), r = s.r * SC; return { x: cx - r - 4, y: cy - r - 4, w: r * 2 + 8, h: r * 2 + 8, round: 1 }; }
  if (s.w) { const [wx, wy] = s.w(), r = s.r * SC; return { x: (wx - camX) * SC - r - 4, y: (wy - camY) * SC - r - 4, w: r * 2 + 8, h: r * 2 + 8, round: 1 }; }
  return null;
}
function tourPlace() {
  const s = tourList[tourI]; if (!s) return;
  const R = tourRect(s), F = $('frame'), W = F.clientWidth, H = F.clientHeight;
  if (!R) { tSpot.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0`; tCard.style.cssText = ''; return; }
  tSpot.style.cssText = `left:${R.x}px;top:${R.y}px;width:${R.w}px;height:${R.h}px;border-radius:${R.round ? '50%' : '10px'}`;
  const cw = Math.min(340, W - 16), ch = tCard.offsetHeight || 180;
  let x = Math.min(Math.max(8, R.x + R.w / 2 - cw / 2), W - cw - 8), y;
  if (R.y + R.h + 12 + ch < H) y = R.y + R.h + 12; else if (R.y - 12 - ch > 0) y = R.y - 12 - ch;
  else { y = Math.max(8, (H - ch) / 2); x = R.x + R.w / 2 < W / 2 ? Math.min(W - cw - 8, R.x + R.w + 12) : Math.max(8, R.x - cw - 12); }
  tCard.style.cssText = `left:${x}px;top:${y}px;width:${cw}px`;
}
let tourLast = 0;
function tourTick(now) {
  if (tourI < 0) return;
  const dt = Math.min(.05, ((now || 0) - tourLast) / 1000 || .016); tourLast = now || 0;
  const s = tourList[tourI], tgt = s && s.w ? s.w() : [G.p.x, G.p.y];
  TOURCAM.x += (tgt[0] - TOURCAM.x) * Math.min(1, dt * 4); TOURCAM.y += (tgt[1] - TOURCAM.y) * Math.min(1, dt * 4);
  if (s && (s.w || s.e)) tourPlace();
  tourRaf = requestAnimationFrame(tourTick);
}
$('tnext').onclick = () => tourGo(1); $('tback').onclick = () => tourGo(-1); $('tskip').onclick = () => tourEnd();
addEventListener('keydown', e => {
  if (tourI < 0) return; const k = e.key;
  if (k === 'Escape') tourEnd(); else if (k === 'ArrowRight' || k === 'Enter' && document.activeElement === document.body) tourGo(1); else if (k === 'ArrowLeft') tourGo(-1); else if (k === 'Tab' || k === 'Enter' || k === ' ') return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
addEventListener('resize', () => { if (tourI >= 0) tourPlace(); });
// new players get the welcome a moment after they first arrive
setInterval(() => {
  if (tourI >= 0 || !G || !G.x || !running || paused || G.visit || G.x.toured || G.x.q > 0 || G.day > 1 || window.INTRO_ON) { tourWait = 0; return; }
  let seen = 0; try { seen = +localStorage.getItem('llh-toured') || 0; } catch (e) {}
  if (seen) { G.x.toured = 1; return; }
  if ((tourWait += .25) >= 1.2) startTour(false);
}, 250);
{
  const b = el('button', { class: 'btn', id: 'ptour', text: 'Show me around' }); $('phelp').after(b);
  b.onclick = () => { $('paused').hidden = true; paused = false; startTour(true); };
}
XT.tour = { start: startTour, end: tourEnd, next: () => tourGo(1), get i() { return tourI; }, get list() { return tourList; } };
