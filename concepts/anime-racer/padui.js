// What a controller does on each screen besides moving between buttons: the map, photo mode, the car, replays.
// Also the row of hints along the bottom, the note when a pad connects, and the controller part of the Controls screen.
import { FAMILY, readPad, picture, light, padName } from './pad.js';
import { ACTIONS } from './keys.js';
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), signed = (v, n) => Math.sign(v) * Math.abs(v) ** n;
// o: K, st(), panel(), bm() the big map, big(on), nav() a marker is set, clear(), ph photo camera, filter(step), save(), club, stud car stage, swap(step), livery
export function makePadUI(o) {
  const { K, ph, stud } = o, U = {}, dz = (p, i) => p.axes[i]; let noteT = 0, tipT = 0, tips = 0, drawn = '', sig = '';
  const LS = 'L', RS = 'R', SHAPES = ['<path d="M-6 -6L6 6M6 -6L-6 6"/>', '<circle r="7"/>', '<path d="M-6 -6H6V6H-6Z"/>', '<path d="M0 -8L8 6H-8Z"/>'];
  // a button as printed on this make of pad
  const badge = i => i === LS || i === RS ? `<kbd class="st"><i>${i === LS ? 'L' : 'R'}</i></kbd>` : typeof i === 'string' ? `<kbd class="ps">${i}</kbd>` : i < 4 ? `<kbd class="pf" style="--c:${FAMILY[K.kind].face[i]}">${K.kind === 'ps' ? `<svg viewBox="-11 -11 22 22" aria-label="${K.btn(i)}">${SHAPES[i]}</svg>` : K.btn(i)}</kbd>` : `<kbd class="ps">${K.btn(i)}</kbd>`;
  const row = l => l.filter(Boolean).map(([b, t]) => `<span>${[].concat(b).map(badge).join('')}${t}</span>`).join('');
  const PICK = [0, 'Select'], BACK = [1, 'Back'];
  const turn = { step(p, dt) { stud.spin -= dz(p, 2) * 2.6 * dt; return false; } };
  const S = U.S = {
    title: { ...turn, tips: () => [PICK, [RS, 'Turn the car']] }, end: { tips: () => [PICK] }, scene: { tips: () => [[0, 'Next'], [1, 'Skip']] }, tro: { tips: () => [[RS, 'Scroll'], BACK] },
    cars: { step(p, dt, hit) { turn.step(p, dt); const d = hit(5) ? 1 : hit(4) ? -1 : 0; if (d) o.swap(d); return !!d; }, tips: () => [[[4, 5], 'Change car'], PICK, [RS, 'Turn it'], [1, 'Done']] },
    garage: { ...turn, tips: () => [PICK, [RS, 'Turn and scroll'], [1, 'Done']] },
    // the right stick is the camera here, so the shoulders scroll the list
    liv: { look: true, step(p, dt) { stud.a -= dz(p, 2) * 2.4 * dt; stud.b = clamp(stud.b + dz(p, 3) * 1.5 * dt, .02, 1.45); const v = p.buttons[5].value - p.buttons[4].value; if (v) $('liv').scrollTop += v * 1100 * dt; return false; }, tips: () => [PICK, [RS, 'Turn the car'], [[4, 5], 'Scroll'], [1, 'Done']] },
    big: { stick: true, step(p, dt, hit) {
      const m = o.bm(), x = p.axes[0], y = p.axes[1]; if (x || y) { m.aimOn(true); m.push(signed(x, 1.6) * 760 * dt, signed(y, 1.6) * 760 * dt); } const z = p.buttons[7].value - p.buttons[6].value; if (z) m.zoom(Math.exp(-z * 1.7 * dt)); if (hit(5)) m.zoom(.66); if (hit(4)) m.zoom(1.5);
      if ([12, 13, 14, 15].some(hit)) { const was = m.aim.on; m.aimOn(false); if (was) { $('blist').querySelector('button')?.focus(); return true; } }
      if (hit(2)) { m.aimOn(true); m.me(); return true; } if (hit(3)) { o.clear(); return true; } if (hit(8) || hit(K.but.map)) { o.big(false); return true; } if (hit(0) && m.aim.on) { m.mark(); return true; } return false; },
      tips: () => [[0, o.bm().aim.on ? 'Set marker' : 'Select'], [LS, 'Move'], [[6, 7], 'Zoom'], [2, 'My car'], o.nav() && [3, 'Clear marker'], ['D-pad', 'List'], [1, 'Drive']] },
    photo: { stick: true, look: true, step(p, dt, hit) { ph.a -= dz(p, 2) * 2.1 * dt; ph.b = clamp(ph.b + dz(p, 3) * 1.3 * dt, -.12, 1.4); ph.y = clamp(ph.y - dz(p, 1) * 1.6 * dt, 0, 5); if (p.axes[0]) { ph.r = clamp(ph.r - dz(p, 0) * .5 * dt, -.436, .436); $('ptilt').value = ph.r * 180 / Math.PI; } ph.d = clamp(ph.d * Math.exp((p.buttons[6].value - p.buttons[7].value) * 1.5 * dt), 2.2, 22);
      const f = hit(5) ? 1 : hit(4) ? -1 : 0; if (f) { o.filter(f); return true; } if (hit(2)) { if (!$('psave').disabled) o.save(); return true; } return false; }, tips: () => [[2, 'Save picture'], [RS, 'Look around'], [LS, 'Height and tilt'], [[6, 7], 'Closer'], [[4, 5], 'Filter'], [1, 'Drive']] },
    rep: { step(p, dt, hit) { if (hit(2)) { o.club.toggle(); return true; } if (hit(3)) { o.club.cam(); return true; } const d = hit(5) ? 3 : hit(4) ? -3 : 0; if (d) { const q = $('rseek'); q.value = +q.value + d; q.dispatchEvent(new Event('input', { bubbles: true })); return true; } return false; }, tips: () => [[2, 'Play, pause'], [3, 'Camera'], [[4, 5], 'Skip 3 s'], PICK, BACK] }
  };
  // trying the buttons out in the Controls screen: they only light up until B has been held for a while
  let trial = false, held = 0; const DONE = () => `Everything only lights up now. Hold ${K.btn(1)} for a second to finish.`;
  U.trial = on => { trial = on; held = 0; $('padtest').textContent = on ? 'Finish' : 'Try the buttons'; $('padname').textContent = on ? DONE() : text(readPad()); if (on) { $('padbox').scrollIntoView({ block: 'start' }); $('padtest').focus({ preventScroll: true }); } };
  S.opts = { step(p, dt) { if (!trial) return false; held = p.buttons[1].pressed ? held + dt : 0; if (held > .9) U.trial(false); return true; }, tips: () => trial ? [[1, 'Hold to finish']] : [PICK, [RS, 'Scroll'], BACK] }; $('padtest').onclick = () => U.trial(!trial);
  U.screen = id => S[id];
  // ---- a few seconds of help when somebody starts to drive with a pad
  const drive = () => [K.but.up >= 0 && o.gas() && [K.but.up, 'Gas'], K.but.dn >= 0 && [K.but.dn, 'Brake'], [K.but.drift, o.hand() ? 'Handbrake' : 'Drift'], [K.but.boost, 'Boost'], [RS, 'Look around'], o.roam() && [K.but.map, 'Map']].filter(t => t && t[0] !== -1);
  U.help = () => { if (tips < 3) { tips++; tipT = 9; } };
  U.notice = t => { $('pnote').textContent = t; $('pnote').hidden = false; noteT = 2.8; };
  U.tick = dt => { if (noteT > 0 && (noteT -= dt) <= 0) $('pnote').hidden = true; const id = o.panel(), pad = K.last === 'pad', play = !id && o.playing(); if (play && tipT > 0) tipT -= dt; const l = !pad ? null : play ? tipT > 0 ? drive() : null : id && id !== 'den' ? (S[id]?.tips || (() => [PICK, [RS, 'Scroll'], BACK]))() : null;
    const quiet = pad && o.muted(); const h = l ? row(l) + (quiet && !play ? '<b>Tap the screen once to turn the sound on</b>' : '') : ''; if (h !== drawn) { drawn = h; const e = $('phint'); e.innerHTML = h; e.hidden = !h; } $('phint').className = play ? 'play' : `on-${id}`;
    if (id === 'opts' && $('padpic').firstChild) light($('padpic'), readPad()); };
  // ---- the Controls screen
  const text = p => p ? `${padName(p.id)} is connected.${p.standard ? '' : ' It does not say which button is which. If one does the wrong thing, change it in the list below.'}` : 'No controller found. Connect one with Bluetooth or a cable, then press any button on it.';
  U.box = p => { const kind = p?.kind || K.kind, does = {}; for (const a in ACTIONS) { const t = a === 'drift' && o.hand() ? 'Handbrake' : { up: o.gas() ? 'Gas' : 'Gas (automatic now)', dn: 'Brake', use: 'Start, race', reset: 'Reset the car', map: 'City map', photo: 'Photo mode', radio: 'Radio' }[a] || ACTIONS[a][0].split(',')[0]; for (const i of [K.but[a], K.spare(a)]) if (i >= 0) does[i] = t; }
    if (!p && trial) U.trial(false); if (!trial) $('padname').textContent = text(p); $('padtest').hidden = !p;
    const s = kind + JSON.stringify(does); if (s !== sig) { sig = s; $('padpic').innerHTML = picture(kind, i => does[i] || '', i => i ? 'Look around, pull back to see behind' : 'Steer'); } $('padpic').classList.toggle('off', !p); };
  return U;
}
