// ================= save safety: backups on this device, save files, guest saves =================
// Every morning, every 5 minutes of play and before anything that wipes a save, the game keeps a copy on
// this device (the last 8). The Saves screen restores any of them, downloads the save as a file or as text,
// and loads one back. Guests, who have no cloud save, can continue from their last copy too.
const BK_MAX = 8, BK_EVERY = 300;
const bkKey = () => 'llh-bk-' + (window.Account?.id || 'guest');
function bkList(key = bkKey()) { try { const a = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(a) ? a.filter(b => b && typeof b.s === 'string' && b.day > 0) : []; } catch (e) { return []; } }
function bkWrite(list, key = bkKey()) {
  while (list.length) { try { localStorage.setItem(key, JSON.stringify(list)); return true; } catch (e) { list.shift(); } }   // full: drop the oldest and try again
  return false;
}
function backupNow(why) {
  if (!G || !running && why !== 'title' || G.visit || coopGuest()) return false;
  let s; try { s = JSON.stringify(snapshotSave()); } catch (e) { return false; }
  const list = bkList(); if (list.length && list[list.length - 1].s === s) return false;
  list.push({ t: Date.now(), day: G.day, why: String(why || '').slice(0, 40), s }); while (list.length > BK_MAX) list.shift();
  G.x.backups = (G.x.backups || 0) + 1; return bkWrite(list);
}
let bkT = 0, lsT = 0;
function updateBackup(dt) { if ((bkT += dt) >= BK_EVERY) { bkT = 0; backupNow('every 5 minutes'); } if (window.LLH_STANDALONE && (lsT += dt) >= 20) { lsT = 0; localSave(); } }
// the standalone website keeps the current game in this browser (plus the copies above)
const LS_KEY = 'llh-save-local';
// what counts as "my game": on a friend's island it is your own home world, with what you carry now, never theirs
function homeSave() {
  const s = snapshotSave(); if (!coopGuest()) return s;
  const own = COOP.own; if (!own) return null;
  const h = JSON.parse(JSON.stringify(own)); h.carry = s.carry; h.x = { ...(h.x || {}), food: G.x.food, cooped: 1 }; return h;
}
function localSave() {
  if (!window.LLH_STANDALONE || !G || !running || G.visit) return false;
  const hs = homeSave(); if (!hs) return false;
  let s; try { s = JSON.stringify(hs); } catch (e) { return false; }
  try { localStorage.setItem(LS_KEY, s); return true; } catch (e) { const l = bkList(); l.splice(0, 3); bkWrite(l); try { localStorage.setItem(LS_KEY, s); return true; } catch (e2) { toast('This browser is out of storage: download a save from the Saves screen'); return false; } }
}
addEventListener('pagehide', () => { backupNow('when you left'); localSave(); });
addEventListener('visibilitychange', () => { if (document.hidden) { backupNow('when you left'); localSave(); } });
// anything that erases a save keeps a copy first
for (const id of ['restart', 'fresh', 'again']) $(id).addEventListener('click', () => { if ($(id).dataset.sure) backupNow('before starting over'); }, true);
// ---- checking a save that came from a file or pasted text ----
function saveCheck(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return 'That isn\'t a Last Light Harbor save.';
  if (!Number.isFinite(o.day) || o.day < 1 || o.day > 100000) return 'That save has no day in it.';
  if (o.carry != null && typeof o.carry !== 'object') return 'That save is damaged.';
  for (const k of ['walls', 'builds', 'members']) if (o[k] != null && !Array.isArray(o[k])) return 'That save is damaged.';
  if (o.x != null && typeof o.x !== 'object') return 'That save is damaged.';
  return '';
}
function parseSave(txt) {
  if (typeof txt !== 'string' || txt.length > 900000) return [null, 'That file is too big to be a save.'];
  let o; try { o = JSON.parse(txt.trim()); } catch (e) { return [null, 'That isn\'t a Last Light Harbor save.']; }
  if (o && o.game === 'last-light-harbor' && o.save) o = o.save;
  const bad = saveCheck(o); return bad ? [null, bad] : [o, ''];
}
// load a save into the game; if it breaks partway, go back to how things were
function loadSave(sv, from) {
  if (running && G && !G.visit) backupNow('before loading a save');
  const before = running && G ? snapshotSave() : null;
  try { applySave(sv); running = true; paused = false; ['title', 'dead', 'paused', 'menu', 'talk'].forEach(i => $(i).hidden = true); autosave(); toast(`Loaded day ${G.day}${from ? ' from ' + from : ''}`); return true; }
  catch (e) { if (before) try { applySave(before); } catch (e2) {} return false; }
}
// ---- the Saves screen ----
{
  const ov = el('div', { class: 'over', id: 'saves', hidden: '' }, $('frame'));
  ov.innerHTML = `<div class="card"><h2>Saves</h2><p class="fine" id="svwho"></p>
  <h3>Copies on this device</h3><div id="svlist"></div>
  <h3>Save file</h3><p class="fine">Keep your own copy, or move it to another device. Loading a save replaces the game you're playing (a copy of it is kept above first).</p>
  <div class="row"><button class="btn small" id="svdown">Download save</button><button class="btn small" id="svtext">Show save code</button><label class="btn small" id="svpick">Load save file<input type="file" id="svfile" accept=".json,application/json,text/plain" hidden></label></div>
  <div id="svbox" hidden><textarea id="svcode" rows="4" spellcheck="false" aria-label="Save code"></textarea><div class="row"><button class="btn small" id="svcopy">Copy</button><button class="btn small" id="svpaste">Load this code</button></div></div>
  <p id="svmsg" class="fine" role="status"></p>
  <div class="row"><button class="btn" id="svclose">Close</button></div></div>`;
  let back = null;
  const msg = (t, bad) => { const m = $('svmsg'); m.textContent = t; m.classList.toggle('bad', !!bad); };
  const ago = t => { const s = (Date.now() - t) / 1000; return s < 90 ? 'just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`; };
  const live = () => running && G && !G.visit && !coopGuest();
  function draw() {
    const list = bkList().slice().reverse(); $('svwho').textContent = window.LLH_STANDALONE ? 'Your game saves in this browser on its own. Download a save file to keep a copy safe or to carry on on another device.' : window.Account?.online ? `Playing as ${Account.user}. Your game also saves to the cloud.` : 'Playing as a guest: these copies are your only save, and they stay in this browser.';
    $('svlist').innerHTML = list.length ? list.map((b, i) => `<div class="svrow"><span><b>Day ${b.day | 0}</b> · ${esc(ago(b.t))}${b.why ? ' · ' + esc(b.why) : ''}</span><button class="btn small" data-bk="${i}">Restore</button></div>`).join('') : '<p class="fine">No copies yet. One is kept every morning and every 5 minutes.</p>';
    $('svlist').querySelectorAll('[data-bk]').forEach(btn => btn.onclick = () => {
      if (!btn.dataset.sure) { btn.dataset.sure = 1; btn.textContent = 'Tap again'; return; }
      const b = bkList().slice().reverse()[+btn.dataset.bk]; const [sv, bad] = b ? parseSave(b.s) : [null, 'That copy is gone.'];
      if (!sv) return msg(bad, true);
      if (live()) { if (loadSave(sv, 'a copy')) close(true); else msg('That copy couldn\'t be loaded.', true); }
      else { pendingSave = sv; setPlayLabel(); $('fresh').hidden = false; close(); toast(`Day ${sv.day} is ready: press Continue`); }
    });
    $('svdown').disabled = $('svtext').disabled = !(live() || pendingSave);
  }
  const current = () => live() ? homeSave() : pendingSave;
  const exportTxt = () => JSON.stringify({ game: 'last-light-harbor', v: 1, made: new Date().toISOString(), save: current() });
  $('svdown').onclick = () => {
    const s = current(); if (!s) return; if (live()) backupNow('download');
    try { const url = URL.createObjectURL(new Blob([exportTxt()], { type: 'application/json' })), a = el('a', { href: url, download: `last-light-harbor-day-${s.day}.json` }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      msg('Downloading… If nothing downloads, use Show save code and keep the text somewhere safe.'); } catch (e) { msg('Downloads are blocked here. Use Show save code instead.', true); }
  };
  $('svtext').onclick = () => { const bx = $('svbox'); bx.hidden = !bx.hidden; if (!bx.hidden) { $('svcode').value = current() ? exportTxt() : ''; $('svcode').select(); } };
  $('svcopy').onclick = async () => { $('svcode').select(); try { await navigator.clipboard.writeText($('svcode').value); msg('Copied.'); } catch (e) { try { document.execCommand('copy'); msg('Copied.'); } catch (e2) { msg('Select the text and copy it yourself.'); } } };
  const useText = (txt, from) => {
    const [sv, bad] = parseSave(txt); if (!sv) return msg(bad, true);
    if (live()) { if (loadSave(sv, from)) close(true); else msg('That save couldn\'t be loaded. Your game is unchanged.', true); }
    else { pendingSave = sv; setPlayLabel(); $('fresh').hidden = false; close(); toast(`Day ${sv.day} is ready: press Continue`); }
  };
  $('svpaste').onclick = () => { if (!$('svbox').hidden && $('svcode').value.trim()) useText($('svcode').value, 'pasted code'); else { $('svbox').hidden = false; $('svcode').value = ''; $('svcode').focus(); msg('Paste a save code into the box, then press Load this code.'); } };
  $('svfile').onchange = e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 900000) return msg('That file is too big to be a save.', true);
    const r = new FileReader(); r.onload = () => useText(String(r.result), 'a file'); r.onerror = () => msg('Couldn\'t read that file.', true); r.readAsText(f); };
  $('svpick').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('svfile').click(); } }); $('svpick').tabIndex = 0;
  function close(loaded) { ov.hidden = true; $('svbox').hidden = true; msg(''); if (loaded) { if (back === 'paused') { paused = false; } return; } if (back) $(back).hidden = false; }
  $('svclose').onclick = () => close();
  ov.addEventListener('keydown', e => { if (e.key === 'Escape' && !(e.target && e.target.tagName === 'TEXTAREA')) { e.stopPropagation(); close(); } });
  window.openSaves = from => { back = from; if (from) $(from).hidden = true; ov.hidden = false; msg(''); draw(); $('svclose').focus({ preventScroll: true }); ov.querySelector('.card').scrollTop = 0; };
  el('button', { class: 'btn', id: 'psaves', text: 'Saves' }, $('paused').querySelector('.row')).onclick = () => openSaves('paused');
  el('button', { class: 'btn', id: 'tsaves', text: 'Saves' }, $('title').querySelector('.row')).onclick = () => openSaves('title');
}
// guests: the title screen offers the last copy kept on this device
function backupTitle() {
  if (window.Account?.online || pendingSave) return;
  let sv = null; if (window.LLH_STANDALONE) { try { const t = localStorage.getItem(LS_KEY); if (t) sv = parseSave(t)[0]; } catch (e) {} }
  if (!sv) { const b = bkList('llh-bk-guest').pop(); if (b) sv = parseSave(b.s)[0]; } if (!sv) return;
  pendingSave = sv; $('fresh').hidden = false; setPlayLabel();
  $('best').textContent = (($('best').textContent || '') + (window.LLH_STANDALONE ? ` · Saved in this browser (day ${sv.day})` : ` · Guest game kept on this device (day ${sv.day})`)).replace(/^ · /, '');
}
XT.localSave = () => localSave(); XT.backups = () => bkList().map(b => ({ day: b.day, why: b.why, n: b.s.length })); XT.backupNow = w => backupNow(w); XT.parseSave = t => parseSave(t)[1] || 'ok'; XT.openSaves = f => openSaves(f);
