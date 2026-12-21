// ================= the arcade cabinet: pick Dustline Rally (the player's own 3D racer, shown live) or the classic Turbo Dust Rally =================
const DUSTLINE = 'https://claude.ai/artifact/69KrGwxgWnFt9kp9xMm5yw';
let EMBEDNS = null, DLE = null;
(async () => { try { EMBEDNS = window.claude && window.claude.use ? await window.claude.use('embed') : null; } catch (e) { EMBEDNS = null; } })();
{
  const pick = el('div', { class: 'over', id: 'arcpick', hidden: '' }, $('frame'));
  pick.innerHTML = `<div class="card arccard"><h2>Arcade</h2><p>Pick a game.</p>
    <button class="btn cbig" id="arcdust"><b>Dustline Rally</b><small>3D rally: race five rivals or chase the clock on eight stages.</small></button>
    <button class="btn cbig" id="arcturbo"><b>Turbo Dust Rally</b><small>The classic. Finish in the top 3 to win coins once a day.</small></button>
    <div class="row"><button class="btn" id="arcclose">Leave</button></div></div>`;
  const ov = el('div', { id: 'dustline', hidden: '', role: 'dialog', 'aria-label': 'Dustline Rally' }, document.body);
  ov.innerHTML = `<div class="dlbar"><b>Dustline Rally</b><span class="dlhint">Click the game to drive. Keys go to the game while you play.</span><button class="btn small" id="dlleave">Leave arcade</button></div>
    <div id="dlslot" title="Dustline Rally"><p class="dlfall">Dustline Rally couldn't load here. <a href="${DUSTLINE}" target="_blank" rel="noopener">Open it in a new tab</a>.</p></div>`;
  const closePick = () => { pick.hidden = true; paused = false; last = performance.now(); };
  $('arcclose').onclick = closePick;
  pick.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closePick(); } });
  $('arcturbo').onclick = () => { pick.hidden = true; paused = false; openArcade(); };
  $('arcdust').onclick = () => { pick.hidden = true; openDustline(); };
  $('dlleave').onclick = () => closeDustline();
}
function openArcPick() {
  if (G.visit) return; paused = true; stopBuild(); for (const k in keys) keys[k] = false; stick.on = false; stick.dx = stick.dy = 0; $('stick').style.display = 'none';
  sfx(660, .08, 'square', .04); sfx(990, .12, 'square', .04); $('arcpick').hidden = false; $('arcdust').focus({ preventScroll: true });
}
async function openDustline() {
  // on the website there is no live embed: open the game in its own tab
  if (!EMBEDNS || typeof EMBEDNS.render !== 'function') { paused = false; last = performance.now(); window.open(DUSTLINE, '_blank', 'noopener'); toast('Dustline Rally opened in a new tab'); return; }
  paused = true; const ov = $('dustline'), slot = $('dlslot'); ov.hidden = false; document.body.classList.add('dlon');
  if (window.Music) Music.volume = 0; G.x.dustPlays = (G.x.dustPlays || 0) + 1;
  const fall = slot.querySelector('.dlfall'), bad = st => { fall.hidden = !(st === 'blocked' || st === 'fallback' || st === 'error'); };
  fall.hidden = true;
  try {
    if (!DLE) DLE = await EMBEDNS.render(slot, { server: 'Artifacts', tool: 'render_artifact', input: { slug: DUSTLINE }, editable: false, theme: 'dark' });
    if (!DLE) fall.hidden = false; else { bad(DLE.status); DLE.onStatus && DLE.onStatus(bad); }
  } catch (e) { DLE = null; fall.hidden = false; }
  $('dlleave').focus({ preventScroll: true });
}
function closeDustline() {
  const ov = $('dustline'); if (ov.hidden) return;
  try { DLE && DLE.remove && DLE.remove(); } catch (e) {} DLE = null;
  ov.hidden = true; document.body.classList.remove('dlon'); paused = false; last = performance.now();
  if (window.Music) Music.volume = muted ? 0 : SET.music; hudUpdate(); window.focus(); autosave();
}
addEventListener('keydown', e => { if (!$('dustline').hidden && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeDustline(); } }, true);
XT.arcade = { pick: openArcPick, dust: openDustline, close: closeDustline, get embed() { return !!EMBEDNS; } };
