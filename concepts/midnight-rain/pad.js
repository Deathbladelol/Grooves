// Controllers. Finds the one in use, evens out the differences between makes, and knows what is printed on its buttons.
// Everything else sees one shape: buttons 0 to 15 in the browser's standard order, and two sticks with the dead middle taken out.
// In the Android app the pad comes from Pads.java through android/web/app.js, which answers navigator.getGamepads.
export const FAMILY = {
  xbox: { name: 'Xbox', b: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'Left stick', 'Right stick', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'], face: ['#3fd07a', '#ff5a5f', '#4da3ff', '#ffd23c'] },
  ps: { name: 'PlayStation', b: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'], face: ['#7fb2ff', '#ff6f7d', '#ff9ede', '#4fe0b0'] },
  nin: { name: 'Nintendo', b: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'Minus', 'Plus', 'Left stick', 'Right stick', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'], face: ['#ffd23c', '#ff5a5f', '#3fd07a', '#4da3ff'] }
};
export const familyOf = id => /054c|playstation|dualshock|dualsense|ps[345]\b|sony|^wireless controller/i.test(id) ? 'ps' : /057e|nintendo|switch|joy-?con|pro controller/i.test(id) ? 'nin' : 'xbox';
const DEAD = .15, TRIG = .05, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// a round dead middle, then a smooth start from nothing
const round = (x, y) => { const r = Math.hypot(x, y); if (r < DEAD) return [0, 0]; const k = Math.min(1, (r - DEAD) / (.96 - DEAD)) / r; return [x * k, y * k]; };
// Pads that do not report the standard layout. With a d-pad on axis 9 they are the older "DirectInput" kind: X A B Y, then the shoulders.
const OLD = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11], HAT = [[12], [12, 15], [15], [15, 13], [13], [13, 14], [14], [14, 12]];
const P = { id: '', index: -1, kind: 'xbox', standard: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ value: 0, pressed: false })), vibrationActuator: null };
let cur = -1; const seen = new Map();
const list = () => { try { return [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected !== false && p.axes.length >= 2 && p.buttons.length >= 6); } catch { return []; } };
const busy = p => p.buttons.some((b, i) => b.value > .5 && (p.mapping === 'standard' || i < 12)) || p.mapping === 'standard' && p.axes.slice(0, 4).some(a => Math.abs(a) > .6);
function fill(g) {
  const std = g.mapping === 'standard', dinput = !std && g.axes.length >= 10, v = P.buttons.map((_, i) => { const j = std || !dinput ? i : OLD[i] ?? -1; return g.buttons[j]?.value || 0; });
  P.id = g.id || 'Controller'; P.index = g.index; P.kind = familyOf(P.id); P.standard = std; P.vibrationActuator = g.vibrationActuator || null; const ax = i => { const a = +g.axes[i]; return Number.isFinite(a) ? clamp(a, -1, 1) : 0; };
  // exactly 0 on the d-pad axis means it has not been touched yet
  if (dinput && g.axes[9] !== 0 && Math.abs(g.axes[9]) <= 1.02) for (const i of HAT[Math.round((g.axes[9] + 1) * 3.5) % 8]) v[i] = 1;
  const l = round(ax(0), ax(1)), r = dinput ? round(ax(2), ax(5)) : round(ax(2), ax(3)); P.axes[0] = l[0]; P.axes[1] = l[1]; P.axes[2] = r[0]; P.axes[3] = r[1];
  P.buttons.forEach((b, i) => { b.value = i === 6 || i === 7 ? v[i] < TRIG ? 0 : (v[i] - TRIG) / (1 - TRIG) : v[i]; b.pressed = b.value > .5; }); return P;
}
// The pad in use is the one that was touched last. One that does not say it is standard has to be pressed before it counts.
export function readPad() {
  const l = list(); if (!l.length) { cur = -1; return null; } let now = l.find(p => p.index === cur);
  if (!now || !busy(now)) { const other = l.find(p => p !== now && busy(p)); if (other) now = other; } if (!now) now = l.find(p => p.mapping === 'standard'); if (!now) return null; cur = now.index; return fill(now);
}
export const padName = id => { const n = (id || '').replace(/\(.*$/, '').replace(/^[0-9a-f]{3,4}-[0-9a-f]{3,4}-/i, '').trim(), k = familyOf(id || ''); return !n || /^(wireless controller|xinput|xbox 360 controller xinput|standard gamepad|unknown gamepad|pro controller|controller)/i.test(n) || n.length > 34 ? `${FAMILY[k].name} controller` : n; };

// The picture in the Controls screen: every button lights up when it is pressed.
const INK = '#15122b';
const glyph = (k, i, x, y) => { const c = FAMILY[k].face[i]; if (k !== 'ps') return `<text x="${x}" y="${y + 9}" fill="${c}">${FAMILY[k].b[i]}</text>`; const s = `fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`; return [`<path d="M${x - 8} ${y - 8}L${x + 8} ${y + 8}M${x + 8} ${y - 8}L${x - 8} ${y + 8}" ${s}/>`, `<circle cx="${x}" cy="${y}" r="9" ${s}/>`, `<path d="M${x - 8} ${y - 8}H${x + 8}V${y + 8}H${x - 8}Z" ${s}/>`, `<path d="M${x} ${y - 10}L${x + 10} ${y + 7}H${x - 10}Z" ${s}/>`][i]; };
const SPOT = { 0: [598, 238], 1: [636, 200], 2: [560, 200], 3: [598, 162], 4: [306, 92], 5: [594, 92], 6: [306, 48], 7: [594, 48], 8: [406, 176], 9: [494, 176], 10: [302, 200], 11: [528, 290], 12: [372, 264], 13: [372, 316], 14: [346, 290], 15: [398, 290] };
// words(i): what a button does; stick(0 or 1): what a stick does
export function picture(kind, words, stick) {
  const F = FAMILY[kind], w = i => { const t = words(i); return t ? `<tspan fill="#ffe14a">${F.b[i]}</tspan>  ${t}` : `<tspan fill="#8f88b8">${F.b[i]}</tspan>`; }, line = (d, x, y, t, end) => `<path d="${d}" class="ln"/><text class="lb" x="${x}" y="${y}"${end ? ' text-anchor="end"' : ''}>${t}</text>`;
  return `<svg viewBox="0 0 900 440" role="img" aria-label="What each controller button does"><g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
<path class="b" data-b="6" d="M262 66Q264 26 306 24Q344 24 348 66Z"/><path class="b" data-b="7" d="M638 66Q636 26 594 24Q556 24 552 66Z"/><path class="b" data-b="4" d="M250 108Q254 74 300 74H372V108Z"/><path class="b" data-b="5" d="M650 108Q646 74 600 74H528V108Z"/>
<path d="M300 98H600Q668 98 694 160Q732 262 722 346Q716 398 672 392Q640 386 612 344Q592 326 562 326H338Q308 326 288 344Q260 386 228 392Q184 398 178 346Q168 262 206 160Q232 98 300 98Z" fill="#fffaf0"/><path d="M206 160Q168 262 178 346Q184 398 228 392Q250 388 268 368Q212 330 216 168ZM694 160Q732 262 722 346Q716 398 672 392Q650 388 632 368Q688 330 684 168Z" fill="#e8203a"/></g>
<g stroke="${INK}" stroke-width="5"><circle cx="302" cy="200" r="42" fill="#c9ccd8"/><circle cx="528" cy="290" r="42" fill="#c9ccd8"/><path d="M356 238H388V274H424V306H388V342H356V306H320V274H356Z" fill="#c9ccd8" transform="translate(37.2 29) scale(.9)"/>
<circle class="b" data-b="10" data-s="0" cx="302" cy="200" r="28"/><circle class="b" data-b="11" data-s="1" cx="528" cy="290" r="28"/>${[12, 13, 14, 15].map(i => `<rect class="b" data-b="${i}" x="${SPOT[i][0] - 11}" y="${SPOT[i][1] - 11}" width="22" height="22" rx="4"/>`).join('')}${[0, 1, 2, 3].map(i => `<circle class="b" data-b="${i}" cx="${SPOT[i][0]}" cy="${SPOT[i][1]}" r="20"/>`).join('')}<rect class="b" data-b="8" x="388" y="166" width="36" height="20" rx="10"/><rect class="b" data-b="9" x="476" y="166" width="36" height="20" rx="10"/></g><g class="gl" text-anchor="middle">${[0, 1, 2, 3].map(i => glyph(kind, i, ...SPOT[i])).join('')}</g>
${line('M262 46H236', 228, 53, w(6), 1)}${line('M250 92H236', 228, 99, w(4), 1)}${line('M260 200H168', 160, 207, `<tspan fill="#ffe14a">Left stick</tspan>  ${stick(0)}`, 1)}${line('M638 46H664', 672, 53, w(7))}${line('M650 92H664', 672, 99, w(5))}
${[8, 9].map(i => `<path d="M${SPOT[i][0]} 166V70" class="ln"/><text class="lb" text-anchor="middle"><tspan x="${SPOT[i][0]}" y="38" fill="#ffe14a">${F.b[i]}</tspan><tspan x="${SPOT[i][0]}" y="62">${words(i) || ''}</tspan></text>`).join('')}
<path d="M322 290H168" class="ln"/>${[12, 13, 14, 15].filter(i => words(i)).map((i, n, l) => `<text class="lb" x="160" y="${297 + (n - (l.length - 1) / 2) * 27}" text-anchor="end"><tspan fill="#ffe14a">${['Up', 'Down', 'Left', 'Right'][i - 12]}</tspan>  ${words(i)}</text>`).join('')}
${[3, 1, 0, 2].map((i, n) => `<circle cx="752" cy="${146 + n * 40}" r="17" fill="${INK}"/><g class="gl" text-anchor="middle" transform="translate(752 ${146 + n * 40}) scale(.85)">${glyph(kind, i, 0, 0)}</g><text class="lb" x="778" y="${153 + n * 40}">${words(i) || 'Nothing'}</text>`).join('')}
<text class="lb" x="450" y="428" text-anchor="middle"><tspan fill="#ffe14a">Right stick</tspan>  ${stick(1)}</text></svg>`;
}
// lights the picture up; el holds the svg from picture()
export function light(el, p) { for (const b of el.querySelectorAll('[data-b]')) { b.classList.toggle('on', !!p && p.buttons[+b.dataset.b].value > .1); if (b.dataset.s !== undefined) { const i = b.dataset.s * 2; b.style.transform = p ? `translate(${(p.axes[i] * 13).toFixed(1)}px,${(p.axes[i + 1] * 13).toFixed(1)}px)` : ''; } } }
