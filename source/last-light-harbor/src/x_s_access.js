// ================= accessibility: key remapping, text size, colour vision, effects quality =================
// ---- keyboard remapping ----
// The game still listens for its own keys; a key you pick is translated to the action's original key before
// the game sees it, and the original key stops doing that action.
const KACT = [
  ['up', 'Move up', 'w'], ['left', 'Move left', 'a'], ['down', 'Move down', 's'], ['right', 'Move right', 'd'],
  ['act', 'Act / attack', ' '], ['use', 'Use item', 'e'], ['ability', 'Ability', 'q'], ['dig', 'Dig', 'g'], ['eat', 'Eat', 'f'],
  ['bandage', 'Bandage', 'h'], ['bag', 'Bag', 'i'], ['craft', 'Craft', 'c'], ['build', 'Build mode', 'b'], ['map', 'Map', 'm'], ['pause', 'Pause', 'p'],
];
const KDEF = Object.fromEntries(KACT.map(a => [a[0], a[2]]));
const KFIXED = new Set(['escape', 'tab', 'enter', 'j', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
if (!SET.keys || typeof SET.keys !== 'object') SET.keys = {};
const bindOf = a => { const k = SET.keys[a]; return typeof k === 'string' && k.length && k.length < 16 ? k : KDEF[a]; };
const keyName = k => k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1);
let KMAP = null; // pressed key → original key, and original keys that no longer do anything
function remapBuild() {
  const to = {}, dead = new Set(); let any = false;
  for (const [a] of KACT) { const b = bindOf(a), d = KDEF[a]; if (b !== d) { any = true; to[b] = d; dead.add(d); } }
  for (const k in to) dead.delete(k);
  KMAP = any ? { to, dead } : null; keysHint();
}
let KCAP = null; // the settings screen is waiting for a key
function remapKey(e) {
  if (!e.isTrusted || !KMAP && !KCAP) return;
  if (KCAP && e.type === 'keydown') { e.preventDefault(); e.stopImmediatePropagation(); KCAP(e.key.toLowerCase()); return; }
  if (!KMAP || window.Rally?.isOpen || window.Casino?.isOpen) return;
  if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (KMAP.to[k] !== undefined) { e.preventDefault(); e.stopImmediatePropagation(); dispatchEvent(new KeyboardEvent(e.type, { key: KMAP.to[k], repeat: e.repeat, bubbles: true })); }
  else if (KMAP.dead.has(k)) { e.stopImmediatePropagation(); if (e.type === 'keyup') keys[k] = false; }
}
addEventListener('keydown', remapKey, true); addEventListener('keyup', remapKey, true);
function keysHint() {
  const h = document.querySelector('header .keys'); if (!h) return;
  const mv = ['up', 'left', 'down', 'right'].map(a => keyName(bindOf(a))).join('');
  h.textContent = `Move ${mv === 'WASD' ? 'WASD' : mv} · Act ${keyName(bindOf('act'))} · Bag ${keyName(bindOf('bag'))} · Craft ${keyName(bindOf('craft'))} · Build ${keyName(bindOf('build'))} · Use item ${keyName(bindOf('use'))} · Ability ${keyName(bindOf('ability'))} · Dig ${keyName(bindOf('dig'))} · Map ${keyName(bindOf('map'))}`;
  for (const a of ['act', 'craft', 'build', 'bag', 'map', 'use', 'ability', 'dig', 'eat']) KL[a][0] = keyName(bindOf(a));
  KL.move[0] = ['up', 'left', 'down', 'right'].map(a => keyName(bindOf(a))).join('');
  KL.move[0] = KL.move[0] === 'WASD' ? 'WASD' : KL.move[0] + ' or arrows';
  const a = $('act'); if (a) a.dataset.k = ''; if (G && G.x) coachHud(true);
}
// ---- colour vision: a daltonising colour matrix over the whole game frame ----
// Machado et al. (2009) simulation matrices; lost contrast is shifted into channels the viewer can see (Fidaner et al.)
const CBSIM = {
  prot: [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]],
  deut: [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.011820, .042940, .968881]],
  trit: [[1.255528, -.076749, -.178779], [-.078411, .930809, .147602], [.004733, .691367, .303900]],
};
const CBSHORT = { off: 'Normal', deut: 'Deuteranopia', prot: 'Protanopia', trit: 'Tritanopia' };
const CBNAME = { off: 'Off', deut: 'Red-green (deuteranopia)', prot: 'Red-green (protanopia)', trit: 'Blue-yellow (tritanopia)' };
function cbMatrix(t) {
  const S = CBSIM[t], sh = t === 'trit' ? [[1, 0, .7], [0, 1, .7], [0, 0, 0]] : [[0, 0, 0], [.7, 1, 0], [.7, 0, 1]];
  const E = [0, 1, 2].map(i => [0, 1, 2].map(j => (i === j ? 1 : 0) - S[i][j]));
  const M = [0, 1, 2].map(i => [0, 1, 2].map(j => (i === j ? 1 : 0) + [0, 1, 2].reduce((s, k) => s + sh[i][k] * E[k][j], 0)));
  return M.map(r => [...r.map(v => +v.toFixed(4)), 0].join(' ')).join(' ') + ' 0 0 0 1 0';
}
{
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.setAttribute('aria-hidden', 'true'); svg.style.position = 'absolute';
  for (const t in CBSIM) { const f = document.createElementNS(ns, 'filter'); f.id = 'cb-' + t; f.setAttribute('color-interpolation-filters', 'sRGB');
    const m = document.createElementNS(ns, 'feColorMatrix'); m.setAttribute('type', 'matrix'); m.setAttribute('values', cbMatrix(t)); f.appendChild(m); svg.appendChild(f); }
  document.body.appendChild(svg);
}
// ---- applying settings ----
const TSIZE = { s: .9, m: 1, l: 1.15, xl: 1.3 };
function applyAccess() {
  const b = document.body; b.dataset.text = TSIZE[SET.text] ? SET.text : 'm';
  const cb = CBSIM[SET.cb] ? SET.cb : 'off'; b.dataset.cb = cb; $('frame').style.filter = cb === 'off' ? '' : `url(#cb-${cb})`;
  if (SET.qual !== 'auto' && SET.qual != null && QNAME[+SET.qual]) QUAL.tier = +SET.qual;
}
const applySet0 = applySet; applySet = function () { applySet0(); applyAccess(); };
// ---- the settings screen ----
{
  const card = $('settings').querySelector('.card'), done = $('s_done').parentNode;
  const box = el('div', { id: 's_access' }); card.insertBefore(box, done.previousElementSibling);
  box.innerHTML = `<div class="field">Text size<div class="ltabs" role="group" aria-label="Text size">${Object.keys(TSIZE).map(k => `<button type="button" class="btn small" data-tx="${k}">${{ s: 'Small', m: 'Normal', l: 'Large', xl: 'Huge' }[k]}</button>`).join('')}</div></div>
  <div class="field">Colour vision<div class="ltabs wrap" role="group" aria-label="Colour vision">${Object.entries(CBSHORT).map(([k, n]) => `<button type="button" class="btn small" data-cb="${k}" title="${CBNAME[k]}">${n}</button>`).join('')}</div></div>
  <p class="fine">Red-green: deuteranopia or protanopia. Blue-yellow: tritanopia. Shifts the game's colours so ones that look alike pull apart.</p>
  <div class="field">Effects quality<div class="ltabs wrap" role="group" aria-label="Effects quality"><button type="button" class="btn small" data-qq="auto">Auto</button>${QNAME.map((n, i) => `<button type="button" class="btn small" data-qq="${i}">${n}</button>`).join('')}</div></div>
  <details class="keymap"><summary>Keyboard controls</summary><p class="fine">Pick an action, then press the key you want. Arrow keys, Enter, Esc and the number keys always keep their jobs.</p><div id="s_keys"></div><div class="row"><button type="button" class="btn small" id="s_kreset">Reset keys</button></div></details>`;
  const kbox = $('s_keys');
  const sync = () => {
    box.querySelectorAll('[data-tx]').forEach(b => { const on = b.dataset.tx === (SET.text || 'm'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    box.querySelectorAll('[data-qq]').forEach(b => { const on = b.dataset.qq === String(SET.qual ?? 'auto'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    box.querySelectorAll('[data-cb]').forEach(b => { const on = b.dataset.cb === (CBSIM[SET.cb] ? SET.cb : 'off'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    kbox.innerHTML = KACT.map(([a, n]) => `<div class="krow"><span>${esc(n)}</span><button type="button" class="btn small" data-km="${a}" aria-label="${esc(n)}: ${esc(keyName(bindOf(a)))}. Change">${esc(keyName(bindOf(a)))}</button></div>`).join('');
    kbox.querySelectorAll('[data-km]').forEach(b => b.onclick = () => capture(b));
  };
  const capture = b => {
    const a = b.dataset.km; b.textContent = 'Press a key…'; b.classList.add('wait');
    KCAP = k => { KCAP = null; b.classList.remove('wait');
      if (k === 'escape' || KFIXED.has(k)) { if (k !== 'escape') toast(`${keyName(k)} can't be changed`); sync(); return; }
      const other = KACT.find(([o]) => o !== a && bindOf(o) === k);
      if (other) SET.keys[other[0]] = bindOf(a);   // swap, so no action is left without a key
      SET.keys[a] = k; for (const [o] of KACT) if (SET.keys[o] === KDEF[o]) delete SET.keys[o];
      saveSet(); remapBuild(); sync(); kbox.querySelector(`[data-km="${a}"]`)?.focus();
    };
  };
  box.querySelectorAll('[data-tx]').forEach(b => b.onclick = () => { SET.text = b.dataset.tx; saveSet(); sync(); });
  box.querySelectorAll('[data-qq]').forEach(b => b.onclick = () => { SET.qual = b.dataset.qq === 'auto' ? 'auto' : +b.dataset.qq; if (SET.qual === 'auto') QUAL.tier = 0; saveSet(); sync(); $('s_q').textContent = `Effects quality: ${QNAME[QUAL.tier]}`; });
  box.querySelectorAll('[data-cb]').forEach(b => b.onclick = () => { SET.cb = b.dataset.cb; saveSet(); sync(); });
  $('s_kreset').onclick = () => { SET.keys = {}; saveSet(); remapBuild(); sync(); toast('Keys reset'); };
  const open0 = window.openSettings; window.openSettings = from => { sync(); open0(from); };
  $('settings').addEventListener('keydown', e => { if (KCAP) e.stopPropagation(); }, true);
}
remapBuild(); applyAccess();
XT.remap = () => ({ map: KMAP && { to: { ...KMAP.to }, dead: [...KMAP.dead] }, keys: { ...SET.keys } });
XT.cbMatrix = t => cbMatrix(t);
