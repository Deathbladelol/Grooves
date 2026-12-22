// ================= the arcade cabinet: pick Dustline Rally (the player's own 3D racer, shown live) or the classic Turbo Dust Rally =================
{
  const pick = el('div', { class: 'over', id: 'arcpick', hidden: '' }, $('frame'));
  pick.innerHTML = `<div class="card arccard"><h2>Arcade</h2><p>Pick a game.</p>
    <button class="btn cbig" id="arcdust"><b>Dustline Rally</b><small>3D rally: race five rivals or chase the clock on eight stages.</small></button>
    <button class="btn cbig" id="arcturbo"><b>Turbo Dust Rally</b><small>The classic. Finish in the top 3 to win coins once a day.</small></button>
    <div class="row"><button class="btn" id="arcclose">Leave</button></div></div>`;
  const closePick = () => { pick.hidden = true; paused = false; last = performance.now(); };
  $('arcclose').onclick = closePick;
  pick.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closePick(); } });
  $('arcturbo').onclick = () => { pick.hidden = true; paused = false; openArcade(); };
  $('arcdust').onclick = () => { pick.hidden = true; openDustline(); };
}
function openArcPick() {
  if (G.visit) return; paused = true; stopBuild(); for (const k in keys) keys[k] = false; stick.on = false; stick.dx = stick.dy = 0; $('stick').style.display = 'none';
  sfx(660, .08, 'square', .04); sfx(990, .12, 'square', .04); $('arcpick').hidden = false; $('arcdust').focus({ preventScroll: true });
}
function openDustline() {
  paused = true; G.x.dustPlays = (G.x.dustPlays || 0) + 1; const mv = window.Music ? Music.volume : 0; if (window.Music) Music.volume = 0;
  Dustline.open({ muted, sfx: SET.sfx, touch: document.body.classList.contains('touch') || matchMedia('(pointer:coarse)').matches, onPrize: place => { const tk = raceTokens(place); if (G.x.dustDay === G.day) return tk ? tk.trim() : 'You already won coins here today. Come back tomorrow'; G.x.dustDay = G.day; const n = [40, 25, 15][place - 1]; G.res.coins += n; gainXP(15); return `Your camp wins ${n} coins!${tk}`; },
    onExit: () => { paused = false; last = performance.now(); if (window.Music) Music.volume = muted ? 0 : SET.music; hudUpdate(); window.focus(); autosave(); } });
}
function closeDustline() { Dustline.close(); }
XT.arcade = { pick: openArcPick, dust: openDustline, close: closeDustline, embed: false };
