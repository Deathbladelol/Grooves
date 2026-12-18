{
'use strict';
const $ = id => document.getElementById(id);
const G = window.Globe, Snd = window.Sound;
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const { clamp, wrap, vec } = G;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const US = 'United States of America';
const HOME = [38.9, -77.04];

// ================================================================== real sun & time
function subSolar(date) {
  const n = date.getTime() / 86400000 - 10957.5;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * D2R;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R;
  const eps = (23.439 - 0.0000004 * n) * D2R;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * R2D;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)) * R2D;
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24;
  return { lat: dec, lon: wrap(ra - gmst * 15) };
}
const fmtCache = {};
function fmt(tz, opts) {
  const k = tz + JSON.stringify(opts);
  if (!fmtCache[k]) {
    try { fmtCache[k] = new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: tz }, opts)); }
    catch (e) { fmtCache[k] = new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: 'UTC' }, opts)); }
  }
  return fmtCache[k];
}
const timeIn = (tz, d) => fmt(tz, { hour: 'numeric', minute: '2-digit' }).format(d);
const hourIn = (tz, d) => { const p = fmt(tz, { hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d); return (+p.find(x => x.type === 'hour').value % 24) + (+p.find(x => x.type === 'minute').value) / 60; };
const weekdayIn = (tz, d) => fmt(tz, { weekday: 'short' }).format(d);
const seaZone = lon => { const o = Math.round(lon / 15); return o === 0 ? 'UTC' : 'Etc/GMT' + (o > 0 ? '-' : '+') + Math.abs(o); };
function zoneName(tz, d) {
  if (tz.startsWith('Etc/') || tz === 'UTC') {
    const m = tz.match(/GMT([+-])(\d+)/);
    return m ? 'UTC' + (m[1] === '-' ? '+' : '−') + m[2] + ' (sea time)' : 'UTC';
  }
  try { return fmt(tz, { timeZoneName: 'short' }).formatToParts(d).find(p => p.type === 'timeZoneName').value; } catch (e) { return tz; }
}
function tzOffsetMin(tz, date) {
  const p = fmt(tz, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const g = t => +p.find(x => x.type === t).value;
  return (Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second')) - date.getTime()) / 60000;
}
function sunState(lat, lon, sun) {
  const p = vec(lat, lon), s = vec(sun.lat, sun.lon);
  const elev = Math.asin(clamp(dot(p, s), -1, 1)) * R2D;
  const rising = dot([-Math.sin(lon * D2R), Math.cos(lon * D2R), 0], s) > 0;
  if (elev > 6) return 'Daylight';
  if (elev > -6) return rising ? 'Sunrise' : 'Sunset';
  if (elev > -12) return 'Twilight';
  return 'Night';
}
const isNightHour = h => h >= 22 || h < 6;
const isWorkHour = h => h >= 8 && h < 20;

// ================================================================== world data
let CITIES = [], COUNTRIES = [], STATES = [], landPx = null;
const EVENTS = {};
for (const e of window.EVENTS) EVENTS[e.id] = e;
const km = (a, b) => G.km(a, b);
function isLand(lat, lon) {
  if (!landPx) return false;
  const x = clamp(Math.floor((lon + 180) / 360 * 1440), 0, 1439), y = clamp(Math.floor((90 - lat) / 180 * 720), 0, 719);
  return landPx[(y * 1440 + x) * 4] > 127;
}
function oceanName(lat, lon) {
  if (lat < -58) return 'Southern Ocean';
  if (lat > 67) return 'Arctic Ocean';
  if (lat > 30 && lat < 46 && lon > -6 && lon < 36) return 'Mediterranean Sea';
  if (lat > 18 && lat < 31 && lon > -98 && lon < -81) return 'Gulf of Mexico';
  if (lat > 9 && lat < 22 && lon > -88 && lon < -60) return 'Caribbean Sea';
  if (lat > 51 && lat < 66 && lon > -95 && lon < -76) return 'Hudson Bay';
  if ((lon > 20 && lon < 120 && lat < 30) || (lon >= 120 && lon < 147 && lat < -10)) return 'Indian Ocean';
  const atlW = lat > 10 ? -98 : lat > 0 ? -60 : -70;
  if (lon > atlW && lon < 20) return 'Atlantic Ocean';
  return 'Pacific Ocean';
}
function nearestCity(lat, lon, filter) {
  let best = null, bd = 1e9;
  for (const c of CITIES) { if (filter && !filter(c)) continue; const d = km([lat, lon], [c.lat, c.lon]); if (d < bd) { bd = d; best = c; } }
  return { c: best, km: bd };
}
function countryAt(lat, lon) { const i = G.idsAt(lat, lon)[0]; return i ? COUNTRIES[i - 1] : null; }
function stateAt(lat, lon) { const i = G.idsAt(lat, lon)[1]; return i ? STATES[i - 1] : null; }
function describe(lat, lon) {
  const { c, km: d } = nearestCity(lat, lon);
  const ctry = countryAt(lat, lon), st = stateAt(lat, lon);
  if (lat < -62) return { place: 'Antarctica', tz: d < 900 ? c.tz : seaZone(lon) };
  if (c && d < 320) return { place: c.name + ', ' + c.country, tz: c.tz };
  if (st) return { place: st.name + ', United States', tz: st.tz };
  if (ctry) return { place: (c && d < 900 ? 'Near ' + c.name + ', ' : '') + ctry.name, tz: ctry.tz };
  if (isLand(lat, lon)) return { place: 'Remote land', tz: seaZone(lon) };
  return { place: oceanName(lat, lon), tz: c && d < 450 ? c.tz : seaZone(lon) };
}
const CAPITAL = { [US]: 'Washington, D.C.', China: 'Beijing', India: 'New Delhi', Brazil: 'Brasília', Turkey: 'Ankara', Nigeria: 'Abuja', Russia: 'Moscow', 'South Africa': 'Cape Town', Pakistan: 'Lahore', Vietnam: 'Hanoi', Australia: 'Sydney', Canada: 'Toronto', Kazakhstan: 'Almaty', Switzerland: 'Geneva' };

// ================================================================== markets
const MARKETS = [
  { s: 'NY', n: 'New York', tz: 'America/New_York', o: 9.5, c: 16 },
  { s: 'LDN', n: 'London', tz: 'Europe/London', o: 8, c: 16.5 },
  { s: 'TYO', n: 'Tokyo', tz: 'Asia/Tokyo', o: 9, c: 15 },
];
function marketOpen(m, d) {
  const wd = weekdayIn(m.tz, d); if (wd === 'Sat' || wd === 'Sun') return false;
  const h = hourIn(m.tz, d); return h >= m.o && h < m.c;
}
const marketFor = lon => lon < -30 ? MARKETS[0] : lon < 60 ? MARKETS[1] : MARKETS[2];

// ================================================================== relations
const REL0 = {
  'United Kingdom': 65, Canada: 65, Japan: 58, Australia: 62, Germany: 52, France: 46, 'South Korea': 56, Israel: 45, Italy: 46,
  Netherlands: 50, Poland: 52, Mexico: 35, Philippines: 35, Ukraine: 45, 'New Zealand': 58, Norway: 50, Denmark: 50, Sweden: 46,
  Finland: 48, Spain: 42, Ireland: 52, Belgium: 46, Taiwan: 42, India: 30, 'Saudi Arabia': 22, Brazil: 22, Turkey: 10, Egypt: 16,
  Colombia: 30, Chile: 30, Argentina: 22, Greece: 40, Portugal: 44, Estonia: 50, Latvia: 50, Lithuania: 50, Iceland: 50,
  China: -20, Russia: -50, 'North Korea': -75, Iran: -60, Venezuela: -30, Cuba: -35, Syria: -45, Belarus: -40, Nicaragua: -20,
};
const relOf = name => S.rel[name] ?? (REL0[name] ?? 10);
function relLabel(r) { return r >= 55 ? 'Close ally' : r >= 25 ? 'Friendly' : r > -15 ? 'Neutral' : r > -45 ? 'Cool' : 'Hostile'; }
function relColor(r) {
  const t = clamp((r + 100) / 200, 0, 1);
  const a = [255, 107, 107], m = [154, 166, 184], b = [78, 168, 255];
  const c = t < .5 ? a.map((v, i) => v + (m[i] - v) * t * 2) : m.map((v, i) => v + (b[i] - v) * (t - .5) * 2);
  return [...c.map(Math.round), 150];
}
function paintRelations() {
  const cols = [];
  COUNTRIES.forEach((c, i) => { cols[i + 1] = c.name === US ? [255, 255, 255, 50] : relColor(relOf(c.name)); });
  G.setPalette(cols);
}
function changeRel(name, v) { if (!name || name === US) return; S.rel[name] = clamp(relOf(name) + v, -100, 100); }

// ================================================================== advisors
const ADV = [
  { k: 'a', n: 'Dana Ortiz', role: 'Chief of Staff', c: '#ffffff' },
  { k: 'e', n: 'Marcus Bell', role: 'Treasury Secretary', c: '#6ee7a0' },
  { k: 'd', n: 'Grace Kim', role: 'Secretary of State', c: '#7cc4ff' },
  { k: 's', n: 'Ray Holloway', role: 'Defense Secretary', c: '#ff8a8a' },
];
const initials = n => n.split(' ').map(w => w[0]).join('');
const advDot = a => `<span class="adv" style="background:${a.c}" title="${esc(a.n)}, ${a.role}">${initials(a.n)}</span>`;
function recommend(ev) {
  return ADV.map(a => {
    let best = 0, bs = -1e9;
    ev.choices.forEach((c, i) => {
      const s = (c.fx[a.k] || 0) - (a.k === 'e' ? (c.c || 0) / 12 : 0) + (c.fx.a || 0) * 0.15;
      if (s > bs) { bs = s; best = i; }
    });
    return best;
  });
}

// ================================================================== bills
const BILLS = [
  { id: 'infra', n: 'Infrastructure Renewal Act', c: 120, fx: { e: 5, a: 3 }, pop: 6, local: { MI: 4, OH: 4, PA: 4, WI: 4 }, d: 'Roads, bridges and broadband.' },
  { id: 'tax', n: 'Middle-Class Tax Cut', c: 150, fx: { a: 6, e: 2 }, pop: 8, d: 'A tax cut for working families.' },
  { id: 'clean', n: 'Clean Energy Act', c: 80, fx: { d: 4, e: 1, a: 1 }, pop: -4, local: { CA: 3, NV: 3, AZ: 2 }, d: 'Solar, wind and grid upgrades.' },
  { id: 'border', n: 'Border Security Act', c: 40, fx: { s: 4, d: -2, a: 1 }, pop: 1, local: { TX: 3, AZ: 2 }, d: 'More agents and technology at the border.' },
  { id: 'health', n: 'Healthcare Access Act', c: 140, fx: { a: 5, e: -1 }, pop: -6, d: 'Lower drug prices and wider coverage.' },
  { id: 'chips', n: 'Chips and Science Act II', c: 60, fx: { e: 3, s: 2 }, pop: 4, local: { AZ: 3, OH: 3, TX: 2 }, d: 'Factories and research labs.' },
  { id: 'edu', n: 'Education Opportunity Act', c: 70, fx: { a: 3, e: 1 }, pop: 1, d: 'Teacher pay and cheaper college.' },
  { id: 'defense', n: 'Defense Modernization Act', c: 110, fx: { s: 6, d: 1 }, pop: -1, local: { VA: 3, GA: 2 }, d: 'New ships, satellites and cyber units.' },
  { id: 'housing', n: 'Housing Supply Act', c: 50, fx: { a: 4, e: 2 }, pop: 3, local: { CA: 3, NY: 2, FL: 2 }, d: 'Build millions of new homes.' },
  { id: 'budget', n: 'Balanced Budget Act', c: -120, fx: { e: -2, a: -3 }, pop: -9, d: 'Spending cuts to close the deficit.' },
];
const billSupport = b => clamp(Math.round(34 + S.stats.a * 0.42 + b.pop + S.laws.length * -1.5), 5, 95);

// ================================================================== state
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const STATS = [['a', 'Approval'], ['e', 'Economy'], ['s', 'Security'], ['d', 'World relations']];
const KIND = {
  storm: ['#7cc4ff', 'Disaster', '<path d="M4 9a6 6 0 1 1 6 6M10 3a6 6 0 0 1 6 6 6 6 0 0 1-6 6" />'],
  fire: ['#ff8a4c', 'Disaster', '<path d="M10 17c-3 0-5-2-5-5 0-4 5-5 4-9 3 2 6 5 6 9 0 3-2 5-5 5z" />'],
  power: ['#ffd166', 'Infrastructure', '<path d="M11 2L4 11h5l-1 7 7-9h-5z" />'],
  money: ['#6ee7a0', 'Economy', '<path d="M10 2v16M14 6c0-2-8-2-8 1s8 2 8 5-8 3-8 1" />'],
  people: ['#c4a6ff', 'At home', '<circle cx="7" cy="7" r="3"/><circle cx="14" cy="8" r="2.5"/><path d="M2 17c0-3 2-5 5-5s5 2 5 5M12 12c3 0 6 1 6 5" />'],
  diplomacy: ['#7cc4ff', 'Diplomacy', '<circle cx="10" cy="10" r="8"/><path d="M2 10h16M10 2c3 3 3 13 0 16M10 2c-3 3-3 13 0 16" />'],
  security: ['#ff6b6b', 'Security', '<path d="M10 2l7 3v5c0 4-3 7-7 8-4-1-7-4-7-8V5z" />'],
  science: ['#5eead4', 'Science', '<path d="M8 2v6l-5 8c-1 1 0 2 1 2h12c1 0 2-1 1-2l-5-8V2M7 2h6" />'],
  rival: ['#ffb547', 'Campaign', '<path d="M3 8v4h3l8 4V4L6 8zM16.5 7.5c1 1 1 4 0 5" />'],
  call: ['#ffd9a0', 'Phone call', '<path d="M4 3h3l2 4-2 1c1 2 3 4 5 5l1-2 4 2v3c0 1-1 2-2 2C8 18 2 12 2 5c0-1 1-2 2-2z" />'],
};
const icon = (k, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="${(KIND[k] || KIND.diplomacy)[0]}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(KIND[k] || KIND.diplomacy)[2]}</svg>`;

let S = null;
const SET = loadSettings();
function loadSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('gp-settings') || '{}'); } catch (e) {}
  return Object.assign({ sound: true, pace: 1, claude: true, layer: 0, tips: true }, s);
}
function saveSettings() { try { localStorage.setItem('gp-settings', JSON.stringify(SET)); } catch (e) {} }
function fresh() {
  const lean = {};
  for (const st of STATES) lean[st.abbr] = Math.round(rnd(-14, 14));
  return {
    v: 2, stats: { a: 55, e: 55, s: 55, d: 55 }, money: 150, month: 0, term: 1,
    active: [], used: [], flags: {}, queue: [], news: [], rel: {}, local: {}, lean,
    rival: newRival(), swing: 0, fund: 0, cp: 3, debate: null,
    cool: {}, trip: null, tripNext: 0, billNext: 0, laws: [], gen: {}, genN: 0,
    recapFrom: 0, snap: { a: 55, e: 55, s: 55, d: 55, money: 150 }, over: null, spawnIn: 3, tut: SET.tips ? 0 : 99,
  };
}
function save() { try { localStorage.setItem('globe-president-2', JSON.stringify(S)); } catch (e) {} }
window.claude?.hot?.snapshot?.(() => S);
const EV = id => (S && S.gen[id]) || EVENTS[id];
function placeOf(ev) {
  const c = CITIES.find(c => c.name === ev.city);
  if (c) return c;
  return { name: ev.city, country: ev.country || '', lat: ev.lat, lon: ev.lon, tz: ev.tz || seaZone(ev.lon) };
}
const monthName = m => `${MONTHS[m % 12]}, Year ${Math.floor(m / 12) + 1 + (S.term - 1) * 4}`;

// ================================================================== HUD
function renderStats() {
  $('statRows').innerHTML = STATS.map(([k, n]) => {
    const v = Math.round(S.stats[k]);
    const c = v < 25 ? 'var(--red)' : v < 45 ? 'var(--amber)' : k === 'a' ? '#fff' : 'var(--blue)';
    return `<div class="stat"><span>${n}</span><i><b style="width:${v}%;background:${c}"></b></i><span class="num">${v}</span></div>`;
  }).join('');
  $('dateTxt').textContent = monthName(S.month);
  $('termTxt').textContent = `Month ${Math.min(S.month + 1, 48)} of 48${S.term > 1 ? ' · Term 2' : ''}`;
  const m = Math.round(S.money);
  $('moneyTxt').textContent = (m < 0 ? '−$' : '$') + Math.abs(m) + 'B' + (m < 0 ? ' debt' : '');
  $('moneyTxt').className = m < 0 ? 'neg' : '';
  renderRace();
}
function hud(date, sun) {
  const v = G.view, d = describe(v.lat, v.lon);
  $('lookPlace').textContent = d.place;
  $('lookTime').textContent = timeIn(d.tz, date);
  $('lookSub').innerHTML = `<em>${sunState(v.lat, v.lon, sun)}</em> · ${esc(zoneName(d.tz, date))} · ${weekdayIn(d.tz, date)}`;
  $('markets').innerHTML = MARKETS.map(m => `<span class="${marketOpen(m, date) ? 'open' : ''}" title="${m.n} stock market ${marketOpen(m, date) ? 'open' : 'closed'}">${m.s}</span>`).join('');
  if (!S) return;
  for (const el of $('alerts').children) {
    const a = S.active.find(x => x.id === el.dataset.id);
    if (a) el.querySelector('.timer i').style.width = (a.left / a.life * 100) + '%';
  }
  const t = S.trip;
  $('abroad').classList.toggle('on', !!t);
  if (t) $('abroadTxt').textContent = t.phase === 'back' ? 'Flying home' : t.phase === 'there' ? `In ${t.to.name}` : `Flying to ${t.to.name}`;
}
function renderAlerts() {
  const now = new Date();
  $('alerts').innerHTML = S.active.map(a => {
    const ev = EV(a.id); if (!ev) return '';
    const pl = placeOf(ev);
    return `<button class="alert panel${ev.follow ? ' follow' : ''}" data-id="${esc(a.id)}"><span class="ic" style="background:${KIND[ev.kind][0]}22">${icon(ev.kind)}</span><b>${esc(ev.title)}</b><span>${esc(pl.name)} · ${timeIn(pl.tz, now)}</span><span class="timer"><i style="width:${(a.left / a.life) * 100}%"></i></span></button>`;
  }).join('');
  const mk = $('markers'), want = new Set(S.active.map(a => a.id));
  for (const el of [...mk.children]) if (!el.classList.contains('home') && !want.has(el.dataset.id)) el.remove();
  for (const a of S.active) {
    if ([...mk.children].some(el => el.dataset.id === a.id)) continue;
    const ev = EV(a.id); if (!ev) continue;
    const b = document.createElement('button');
    b.className = 'marker'; b.dataset.id = a.id; b.style.color = KIND[ev.kind][0];
    b.setAttribute('aria-label', ev.title);
    b.innerHTML = `<span class="dot" style="background:${KIND[ev.kind][0]}33">${icon(ev.kind, 16)}</span><span class="lbl">${esc(placeOf(ev).name)}</span>`;
    mk.appendChild(b);
  }
}
$('alerts').addEventListener('click', e => { const b = e.target.closest('.alert'); if (b) openEvent(b.dataset.id); });
$('markers').addEventListener('click', e => { const b = e.target.closest('.marker'); if (b && b.dataset.id) openEvent(b.dataset.id); });

let toastT;
function toast(msg, bad) {
  const t = $('toast'); t.textContent = msg; t.style.borderColor = bad ? 'rgba(255,107,107,.6)' : '';
  t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3400);
}
function fxChips(fx, c) {
  const parts = Object.entries(fx).filter(([, v]) => v).map(([k, v]) =>
    `<span class="${v > 0 ? 'up' : 'down'}">${STATS.find(s => s[0] === k)[1]} ${v > 0 ? '+' : '−'}${Math.abs(v)}</span>`);
  if (c) parts.push(`<span class="${c < 0 ? 'up' : 'down'}">Treasury ${c < 0 ? '+' : '−'}$${Math.abs(c)}B</span>`);
  return parts.join('') || '<span>No change</span>';
}
const costTag = c => c ? `<span class="cost ${c < 0 ? 'in' : ''}">${c < 0 ? '+' : ''}$${Math.abs(c)}B</span>` : '';

// ================================================================== sheet (the side card)
let sheet = null; // {type, pause, ...}
function openSheet(type, html, opts = {}) {
  sheet = Object.assign({ type }, opts);
  $('cardBody').innerHTML = html;
  $('card').classList.add('open');
  document.body.classList.add('sheet');
  $('closeCard').hidden = opts.noClose;
  const f = $('cardBody').querySelector('button:not(:disabled)');
  if (f) f.focus({ preventScroll: true });
}
function closeSheet() {
  if (sheet && sheet.noClose) return;
  const s = sheet; sheet = null;
  $('card').classList.remove('open');
  document.body.classList.remove('sheet');
  if (s && s.onClose) s.onClose();
}
$('closeCard').onclick = () => { Snd.play('click'); closeSheet(); };
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
const ACTS = {};
$('cardBody').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  Snd.play('click');
  ACTS[b.dataset.act](b.dataset);
});
ACTS.close = () => closeSheet();

// ================================================================== events
function eligible(ev, date) {
  if (ev.follow) return false;
  if (S.active.some(a => a.id === ev.id) || S.used.slice(-16).includes(ev.id)) return false;
  if (ev.need && !S.flags[ev.need]) return false;
  if (ev.not && S.flags[ev.not]) return false;
  if (ev.when) {
    const h = hourIn(placeOf(ev).tz, date);
    if (ev.when === 'night' && !isNightHour(h)) return false;
    if (ev.when === 'day' && !(h >= 8 && h < 19)) return false;
  }
  return true;
}
function spawn(id) {
  const date = new Date();
  if (!id) {
    const gens = Object.keys(S.gen).filter(k => !S.used.includes(k) && !S.active.some(a => a.id === k));
    if (gens.length && Math.random() < 0.45) id = gens[0];
    else {
      const pool = window.EVENTS.filter(e => eligible(e, date));
      const night = pool.filter(e => e.when); // time-of-day events are rare windows: favour them
      if (!pool.length) return;
      id = (night.length && Math.random() < 0.5 ? pick(night) : pick(pool)).id;
    }
  }
  const ev = EV(id); if (!ev) return;
  const life = (75 + Math.random() * 30) * (ev.follow ? 1.2 : 1);
  S.active.push({ id, left: life, life });
  if (S.tut === 0) S.tut = 1;
  toast((ev.follow ? 'Remember? ' : 'New: ') + ev.title);
  Snd.play('alert');
  renderAlerts(); save();
  if (S.tut === 1) coach();
}
function outcome(ev, i, date) {
  const pl = placeOf(ev), ch = ev.choices[i];
  const night = isNightHour(hourIn(pl.tz, date));
  const base = ch.night && night ? ch.night : ch;
  const fx = Object.assign({}, base.fx), notes = [];
  let r = base.r;
  if (ev.kind === 'money' && fx.e) {
    const m = marketFor(pl.lon);
    if (marketOpen(m, date)) { fx.e = Math.round(fx.e * 1.5); notes.push(`${m.n} market was open, so the economy moved more.`); }
  }
  const ctry = countryAt(pl.lat, pl.lon);
  if (S.trip && ctry && ctry.name === US) { fx.a = (fx.a || 0) - 2; notes.push('You handled it from Air Force One. Some voters wanted you home.'); }
  return { fx, c: ch.c || 0, r, notes, ch, ctry, pl };
}
function openEvent(id) {
  const ev = EV(id); if (!ev) return;
  const pl = placeOf(ev), now = new Date();
  G.follow = null;
  G.flyTo(pl.lat, pl.lon, 2.6);
  const h = hourIn(pl.tz, now), night = isNightHour(h);
  const st = sunState(pl.lat, pl.lon, subSolar(now));
  const rec = recommend(ev);
  const notes = [];
  if (ev.kind === 'call' && night) notes.push('It’s the middle of the night there. They’re probably asleep.');
  if (ev.kind === 'money') { const m = marketFor(pl.lon); if (marketOpen(m, now)) notes.push(`The ${m.n} stock market is open right now, so economic effects are bigger.`); }
  if (S.trip && countryAt(pl.lat, pl.lon)?.name === US) notes.push('You are away on Air Force One. Handling this from abroad costs some approval.');
  const html = `
    <div class="kick">${icon(ev.kind)}<span style="color:${KIND[ev.kind][0]}">${KIND[ev.kind][1]}</span>${ev.follow ? '<span class="claude" style="background:rgba(196,166,255,.18)">Consequence</span>' : ''}${ev.ai ? '<span class="claude">Written by Claude</span>' : ''}</div>
    <h2 id="cardTitle">${esc(ev.title)}</h2>
    <div class="where">${esc(pl.name)}${pl.country ? ', ' + esc(pl.country) : ''} · It’s <em>${timeIn(pl.tz, now)}</em> there (${st.toLowerCase()})</div>
    <p>${esc(ev.text)}</p>
    ${notes.map(n => `<div class="note">${esc(n)}</div>`).join('')}
    <div class="choices">${ev.choices.map((c, i) => `<button class="choice" data-act="choose" data-i="${i}"><span>${esc(c.t)}</span><span class="meta">${costTag(c.c)}${ADV.filter((a, k) => rec[k] === i).map(advDot).join('')}</span></button>`).join('')}</div>
    <div class="advisors">${ADV.map(a => `<span>${advDot(a)}${a.role}</span>`).join('')}</div>`;
  openSheet('event', html, { id });
  if (S.tut === 1) { S.tut = 2; coach(); }
}
ACTS.choose = d => {
  const id = sheet.id, ev = EV(id), date = new Date();
  const o = outcome(ev, +d.i, date);
  applyFx(o.fx, o.c);
  if (o.ctry && o.ctry.name !== US) changeRel(o.ctry.name, (o.fx.d || 0) * 2.5);
  if (o.ctry && o.ctry.name === US) {
    const st = stateAt(o.pl.lat, o.pl.lon);
    if (st) S.local[st.abbr] = clamp((S.local[st.abbr] || 0) + (o.fx.a || 0) * 1.3 + (ev.kind === 'money' ? (o.fx.e || 0) * 0.6 : 0), -25, 25);
  }
  if (o.ch.set) S.flags[o.ch.set] = 1;
  for (const k in o.ch.local || {}) bumpState(k, o.ch.local[k]);
  if (o.ch.swing) S.swing += o.ch.swing;
  for (const [fid, inM, p] of o.ch.then || []) if (Math.random() < (p ?? 1)) S.queue.push({ id: fid, at: S.month + inM });
  S.active = S.active.filter(a => a.id !== id);
  S.used.push(id);
  const good = Object.values(o.fx).reduce((s, v) => s + v, 0) >= 0;
  S.news.push({ m: S.month, t: ev.title, r: o.r, good, kind: ev.kind });
  Snd.play(good ? 'good' : 'bad');
  if (!good && ev.kind !== 'rival') rivalJab(ev.title);
  if (o.ch.trip) startTrip(placeOf(ev), 'event');
  const html = `
    <div class="kick">${icon(ev.kind)}<span style="color:${KIND[ev.kind][0]}">${KIND[ev.kind][1]}</span></div>
    <h2 id="cardTitle">${esc(ev.title)}</h2>
    <p>${esc(o.r)}</p>
    ${o.notes.map(n => `<div class="note">${esc(n)}</div>`).join('')}
    ${(o.ch.then || []).length ? '<div class="note purple">This decision may come back later.</div>' : ''}
    <div class="fx">${fxChips(o.fx, o.c)}</div>
    <button class="btn primary" data-act="close">Continue</button>`;
  openSheet('result', html, { onClose: afterTurn });
  advance();
  renderAlerts(); renderStats(); save();
  if (S.tut === 2) { S.tut = 3; }
};
function ignore(a) {
  const ev = EV(a.id);
  const key = { security: 's', money: 'e', diplomacy: 'd', call: 'd' }[ev.kind] || 'a';
  const fx = ev.kind === 'rival' ? { a: -2 } : key === 'a' ? { a: -7 } : { a: -4, [key]: -4 };
  if (ev.st) bumpState(ev.st, -3);
  if (ev.kind !== 'rival') rivalJab(ev.title);
  applyFx(fx, 0);
  const pl = placeOf(ev), ctry = countryAt(pl.lat, pl.lon);
  if (ctry && ctry.name !== US) changeRel(ctry.name, -8);
  S.active = S.active.filter(x => x !== a);
  S.used.push(a.id);
  S.news.push({ m: S.month, t: ev.title, r: 'You never responded.', good: false, kind: ev.kind });
  toast(`You ignored “${ev.title}”. People noticed.`, true);
  Snd.play('bad');
  if (sheet && sheet.id === a.id) { sheet.noClose = false; closeSheet(); }
  advance();
  renderAlerts(); renderStats(); save();
  afterTurn();
}
function applyFx(fx, c) {
  for (const k in fx) S.stats[k] = clamp(S.stats[k] + fx[k], 0, 100);
  S.money -= c || 0;
}
let pendingRecap = false, pendingCampaign = false;
function advance() {
  S.month++;
  const income = 16 + (S.stats.e - 50) * 0.6, upkeep = 14;
  S.money += income - upkeep;
  if (S.money < 0) { S.stats.e = clamp(S.stats.e - 1, 0, 100); }
  for (const k in S.stats) S.stats[k] += (50 - S.stats[k]) * 0.015;
  for (const q of S.queue.filter(q => q.at <= S.month)) {
    S.queue = S.queue.filter(x => x !== q);
    if (!S.active.some(a => a.id === q.id)) setTimeout(() => !S.over && spawn(q.id), 2500);
  }
  if (S.month % 3 === 0) pendingRecap = true;
  if (S.term === 1 && S.month === CAMPAIGN_FROM && S.rival) { S.fund = 100; S.cp = 3; pendingCampaign = true; }
  rivalMonth();
}
function afterTurn() {
  if (checkEnd()) return;
  renderRace();
  if (sheet) return;
  const R = S.rival;
  if (R && S.term === 1 && !R.known && S.month >= RIVAL_AT) announceRival();
  else if (R && R.known && S.term === 1 && S.month >= DEBATE_AT && !S.debate) startDebate();
  else if (pendingCampaign) {
    pendingCampaign = false;
    toast('Campaign season has begun! Congress has gone home to campaign.');
    openRace();
  }
  else if (pendingRecap) { pendingRecap = false; showRecap(); }
  else if (S.tut === 3 && !sheet) coach();
}

// ================================================================== quarterly news recap
function showRecap() {
  const items = S.news.filter(n => n.m >= S.recapFrom);
  const ch = {};
  for (const k of ['a', 'e', 's', 'd']) ch[k] = Math.round(S.stats[k] - S.snap[k]);
  const dm = Math.round(S.money - S.snap.money);
  const html = `
    <div class="kick"><span style="color:var(--blue)">Quarterly news recap</span></div>
    <h2 id="cardTitle">${monthName(Math.max(0, S.month - 1))}</h2>
    <div class="list">${items.slice(-6).reverse().map(n => `<div class="news">${icon(n.kind)}<div><b>${esc(n.t)}</b>${esc(n.r)}</div></div>`).join('') || '<p>A quiet few months.</p>'}</div>
    <h3>Since last quarter</h3>
    <div class="fx">${fxChips(ch, -dm)}</div>
    ${S.money < 0 ? '<div class="note">The treasury is in debt. Each month in debt drags the economy down. Below −$400B the government defaults.</div>' : ''}
    <button class="btn primary" data-act="close">Back to work</button>`;
  S.recapFrom = S.month; S.snap = { ...S.stats, money: S.money };
  openSheet('recap', html, { onClose: () => { if (S.tut === 3) coach(); } });
  save();
}

// ================================================================== countries
G.onTap = (x, y) => {
  if (!S || !running || S.over || S.elec) return;
  if (sheet && sheet.type !== 'country') return;
  const p = G.pick(x, y); if (!p) return;
  const c = countryAt(p.lat, p.lon);
  if (!c) return;
  openCountry(c, stateAt(p.lat, p.lon));
};
G.onDrag = () => { if (S && S.tut === 0) { S.tut = 1; coach(); } };
function countryCity(c) {
  const cap = CAPITAL[c.name] && CITIES.find(x => x.name === CAPITAL[c.name]);
  if (cap) return cap;
  if (c.city) { const m = CITIES.find(x => x.name === c.city); if (m) return m; }
  return { name: c.name, lat: c.lat, lon: c.lon, tz: c.tz, country: c.name };
}
function openCountry(c, st) {
  const now = new Date(), city = countryCity(c), tz = city.tz, h = hourIn(tz, now);
  G.follow = null;
  if (c.name === US) {
    const lines = st ? (() => {
      const sup = stateSupport(st);
      return `<h3>${esc(st.name)}</h3><div class="where">${st.ev} electoral votes · It’s <em>${timeIn(st.tz, now)}</em> there</div>
        <div class="relbar" aria-label="Support"><i style="left:${clamp(sup, 0, 100)}%"></i></div>
        <p>${sup >= 54 ? 'Leaning your way' : sup >= 47 ? 'Toss-up' : 'Leaning to the challenger'} (${Math.round(sup)}% support). ${S.local[st.abbr] ? `Your decisions here moved it ${S.local[st.abbr] > 0 ? 'up' : 'down'} ${Math.abs(Math.round(S.local[st.abbr]))} points.` : ''}</p>`;
    })() : '';
    openSheet('country', `<div class="kick"><span style="color:var(--blue)">Home</span></div><h2 id="cardTitle">United States</h2>${lines}
      <p>Events here affect how each state votes on election night. Use the Agenda button to send bills to Congress.</p>
      <button class="btn" data-act="bills">Open the agenda</button>`);
    return;
  }
  const r = relOf(c.name), cool = S.cool[c.name] || {};
  const ready = k => (cool[k] || 0) <= S.month;
  const wait = k => `Available ${monthName(cool[k])}`;
  const actions = [
    ['call', 'Call their leader', 'Free', ready('call') ? '' : wait('call')],
    ['trade', 'Offer a trade deal', 'Economy and relations', ready('trade') ? (r < -25 ? 'They won’t trade with you' : '') : wait('trade')],
    ['aid', 'Send aid', '$10B', ready('aid') ? '' : wait('aid')],
    ['sanction', 'Impose sanctions', 'Security up, relations down', ready('sanction') ? '' : wait('sanction')],
    ['visit', 'Visit on Air Force One', `${Math.round(km(HOME, [city.lat, city.lon]) / 850 + 0.5)} h flight · $2B`, S.trip ? 'You are already traveling' : S.tripNext > S.month ? `Next trip from ${monthName(S.tripNext)}` : ''],
  ];
  const html = `
    <div class="kick"><span style="color:${`rgb(${relColor(r).slice(0, 3).join(',')})`}">${relLabel(r)}</span></div>
    <h2 id="cardTitle">${esc(c.name)}</h2>
    <div class="where">${city.name !== c.name ? esc(city.name) + ' · ' : ''}It’s <em>${timeIn(tz, now)}</em> there (${isWorkHour(h) ? 'office hours' : isNightHour(h) ? 'night' : 'after hours'})</div>
    <div class="relbar" aria-label="Relations ${Math.round(r)}"><i style="left:${(r + 100) / 2}%"></i></div>
    <div class="choices">${actions.map(([k, t, sub, why]) => `<button class="choice" data-act="cact" data-k="${k}" data-c="${esc(c.name)}" ${why ? 'disabled' : ''}><span>${t}<br><small class="cost">${esc(why || sub)}</small></span></button>`).join('')}</div>`;
  openSheet('country', html, { country: c.name });
  if (S.tut === 4) { S.tut = 5; coach(); }
}
ACTS.cact = d => {
  const c = COUNTRIES.find(x => x.name === d.c), city = countryCity(c), now = new Date(), h = hourIn(city.tz, now);
  const cool = S.cool[c.name] = S.cool[c.name] || {};
  let msg = '', fx = {}, cost = 0, rel = 0;
  if (d.k === 'call') {
    if (isWorkHour(h)) { rel = 6; fx = { d: 1 }; msg = `A warm call with ${c.name}’s leader.`; Snd.play('call'); }
    else if (isNightHour(h)) { rel = -5; msg = `You woke ${c.name}’s leader at ${timeIn(city.tz, now)}. They were not pleased.`; }
    else { const until = (8 - h + 24) % 24; msg = `Their office says the leader is gone for the day. Try again in about ${Math.ceil(until)} hours, when it’s 8 AM there.`; showActResult(c, msg, {}, 0); return; }
    cool.call = S.month + 2;
  } else if (d.k === 'trade') { rel = 5; fx = { e: 2 }; msg = `New trade agreement signed with ${c.name}.`; cool.trade = S.month + 6; }
  else if (d.k === 'aid') { rel = 9; fx = { d: 1, a: -1 }; cost = 10; msg = `Aid shipments are on their way to ${c.name}.`; cool.aid = S.month + 4; }
  else if (d.k === 'sanction') { rel = -18; fx = { s: 2, e: -1, d: -2 }; msg = `Sanctions announced against ${c.name}.`; cool.sanction = S.month + 6; }
  else if (d.k === 'visit') { closeSheet(); startTrip(city, 'visit', c.name); return; }
  changeRel(c.name, rel); applyFx(fx, cost);
  if (relOverlay()) paintRelations();
  renderStats(); save();
  showActResult(c, msg, fx, cost, rel);
};
function showActResult(c, msg, fx, cost, rel) {
  const chips = fxChips(fx, cost) + (rel ? `<span class="${rel > 0 ? 'up' : 'down'}">${esc(c.name)} ${rel > 0 ? '+' : '−'}${Math.abs(rel)}</span>` : '');
  openSheet('country', `<h2 id="cardTitle">${esc(c.name)}</h2><p>${esc(msg)}</p><div class="fx">${chips}</div>
    <button class="btn" data-act="back" data-c="${esc(c.name)}">Back to ${esc(c.name)}</button>`, { country: c.name });
}
ACTS.back = d => openCountry(COUNTRIES.find(x => x.name === d.c));

// ================================================================== Air Force One
function startTrip(dest, purpose, countryName) {
  if (S.trip) { toast('Air Force One is already in the air. You joined by video.'); return; }
  const to = { name: dest.name, lat: dest.lat, lon: dest.lon, country: countryName || dest.country };
  const dist = km(HOME, [to.lat, to.lon]);
  const hours = dist / 850 + 0.5;
  S.trip = { to, purpose, phase: 'out', t: 0, hours, dur: clamp(hours * 1.4, 4, 22) };
  S.money -= 2;
  G.follow = { lat: HOME[0], lon: HOME[1] };
  G.flyTo(HOME[0], HOME[1], 2.9, 900);
  toast(`Air Force One departs for ${to.name}. Flight time about ${Math.round(hours)} hours.`);
  Snd.play('plane');
  renderStats(); save();
}
function tripPos() {
  const t = S.trip; if (!t) return null;
  const k = clamp(t.t / t.dur, 0, 1), e = k * k * (3 - 2 * k);
  return t.phase === 'back' ? G.slerp([t.to.lat, t.to.lon], HOME, e) : t.phase === 'there' ? [t.to.lat, t.to.lon] : G.slerp(HOME, [t.to.lat, t.to.lon], e);
}
function tripStep(dt) {
  const t = S.trip; if (!t || t.phase === 'there') return;
  t.t += dt * SET.pace;
  const p = tripPos();
  if (G.follow) G.follow = { lat: p[0], lon: p[1] };
  if (t.t >= t.dur) {
    if (t.phase === 'out') {
      t.phase = 'there'; t.t = 0;
      if (t.purpose === 'visit') arriveVisit();
      else if (t.purpose === 'rally') arriveRally(t);
      else { toast(`Air Force One landed in ${t.to.name}.`); setTimeout(() => { if (S.trip === t) { t.phase = 'back'; t.t = 0; Snd.play('plane'); } }, 3000); }
    } else {
      S.trip = null; S.tripNext = S.month + 2;
      toast('Air Force One is back at Joint Base Andrews.');
      G.follow = null; save();
    }
  }
}
function arriveVisit() {
  const t = S.trip, now = new Date();
  const tz = (CITIES.find(c => c.name === t.to.name) || {}).tz || countryCity(COUNTRIES.find(c => c.name === t.to.country) || {}).tz || 'UTC';
  const h = hourIn(tz, now), night = isNightHour(h);
  const html = `
    <div class="kick"><span style="color:var(--blue)">State visit</span></div>
    <h2 id="cardTitle">Welcome to ${esc(t.to.country || t.to.name)}</h2>
    <div class="where">You landed in ${esc(t.to.name)} at <em>${timeIn(tz, now)}</em> local time${night ? ' — the crowds went home hours ago' : ''}.</div>
    <p>Your hosts have a full schedule planned. What should the visit focus on?</p>
    <div class="choices">
      <button class="choice" data-act="visit" data-k="trade"><span>Sign a trade agreement</span><span class="meta">${advDot(ADV[1])}</span></button>
      <button class="choice" data-act="visit" data-k="security"><span>Announce a security partnership</span><span class="meta">${advDot(ADV[3])}</span></button>
      <button class="choice" data-act="visit" data-k="speech"><span>Give a speech to the public</span><span class="meta">${advDot(ADV[0])}${advDot(ADV[2])}</span></button>
    </div>`;
  openSheet('visit', html, { noClose: true, night });
  Snd.play('good');
}
ACTS.visit = d => {
  const t = S.trip, night = sheet.night, name = t.to.country || t.to.name;
  const opts = { trade: [{ e: 3, d: 2 }, 10, 'A trade agreement is signed on the spot.'], security: [{ s: 3, d: 2 }, 8, 'A new security partnership is announced.'], speech: [{ a: 2, d: 3 }, night ? 6 : 14, night ? 'A small but warm crowd turned out despite the late hour.' : 'Tens of thousands came to hear you speak.'] };
  const [fx, rel, r] = opts[d.k];
  applyFx(fx, 0); changeRel(name, rel);
  S.news.push({ m: S.month, t: `State visit to ${name}`, r, good: true, kind: 'diplomacy' });
  sheet.noClose = false;
  openSheet('result', `<h2 id="cardTitle">${esc(name)}</h2><p>${esc(r)}</p><div class="fx">${fxChips(fx, 0)}<span class="up">${esc(name)} +${rel}</span></div><button class="btn primary" data-act="close">Fly home</button>`,
    { onClose: () => { if (S.trip === t) { t.phase = 'back'; t.t = 0; Snd.play('plane'); G.follow = { lat: t.to.lat, lon: t.to.lon }; } afterTurn(); } });
  advance(); renderStats(); save();
};
$('abroad').onclick = () => { const p = tripPos(); if (p) { G.follow = { lat: p[0], lon: p[1] }; } };
function drawTrip() {
  const t = S && S.trip, plane = $('plane'), path = $('arcPath');
  if (!t) { plane.style.display = 'none'; path.setAttribute('d', ''); return; }
  const p = tripPos();
  const a = t.phase === 'back' ? [t.to.lat, t.to.lon] : HOME, b = t.phase === 'back' ? HOME : [t.to.lat, t.to.lon];
  let d = '', pen = false;
  for (let i = 0; i <= 64; i++) {
    const q = G.slerp(a, b, i / 64), s = G.project(q[0], q[1]);
    if (s.visible) { d += (pen ? 'L' : 'M') + s.x.toFixed(1) + ' ' + s.y.toFixed(1); pen = true; } else pen = false;
  }
  path.setAttribute('d', d);
  const s = G.project(p[0], p[1]);
  const k2 = clamp(t.t / t.dur + 0.01, 0, 1);
  const p2 = t.phase === 'back' ? G.slerp([t.to.lat, t.to.lon], HOME, k2) : G.slerp(HOME, [t.to.lat, t.to.lon], k2);
  const s2 = G.project(p2[0], p2[1]);
  const ang = Math.atan2(s2.y - s.y, s2.x - s.x) * R2D + 90;
  plane.style.display = s.visible ? 'block' : 'none';
  plane.style.transform = `translate(${s.x}px,${s.y}px) rotate(${t.phase === 'there' ? 0 : ang}deg)`;
}

// ================================================================== Congress
$('agenda').onclick = () => { Snd.play('click'); if (S && inCampaign()) openRace(); else openBills(); };
ACTS.bills = () => openBills();
function openBills() {
  if (!S || S.elec) return;
  const busy = S.billNext > S.month;
  const html = `
    <div class="kick"><span style="color:var(--blue)">Your agenda</span></div>
    <h2 id="cardTitle">Send a bill to Congress</h2>
    <p>${busy ? `Congress is busy with your last bill. You can send the next one in ${monthName(S.billNext)}.` : 'Pick one bill. Higher approval means more votes. A failed vote costs you approval.'}</p>
    <div class="choices">${BILLS.filter(b => !S.laws.includes(b.id)).map(b => `
      <button class="choice" data-act="propose" data-id="${b.id}" ${busy ? 'disabled' : ''}><span>${esc(b.n)}<br><small class="cost">${esc(b.d)} · about ${billSupport(b)}% of Congress on board</small></span><span class="meta">${costTag(b.c)}</span></button>`).join('')}</div>
    ${S.laws.length ? `<h3>Signed into law</h3><p>${S.laws.map(id => esc(BILLS.find(b => b.id === id).n)).join(', ')}</p>` : ''}`;
  openSheet('bills', html);
}
ACTS.propose = d => {
  const b = BILLS.find(x => x.id === d.id), sup = billSupport(b);
  const senate = clamp(Math.round(sup + rnd(-7, 7)), 10, 90);
  const house = clamp(Math.round(435 * (sup + rnd(-6, 6)) / 100), 50, 400);
  const pass = senate >= 51 && house >= 218;
  const html = `
    <div class="kick"><span style="color:var(--blue)">Roll call</span></div>
    <h2 id="cardTitle">${esc(b.n)}</h2>
    <div class="vote"><span>House</span><i><b id="vH"></b></i><span class="num">${house}–${435 - house}</span></div>
    <div class="vote"><span>Senate</span><i><b id="vS"></b></i><span class="num">${senate}–${100 - senate}</span></div>
    <p id="voteRes" style="visibility:hidden">${pass ? 'It passed! You sign it into law at a Rose Garden ceremony.' : 'It failed. Your opponents are celebrating.'}</p>
    <div class="fx" id="voteFx" style="visibility:hidden">${pass ? fxChips(b.fx, b.c) : fxChips({ a: -2 }, 0)}</div>
    <button class="btn primary" data-act="close" id="voteOk" style="visibility:hidden">Continue</button>`;
  openSheet('vote', html, { noClose: true });
  requestAnimationFrame(() => { $('vH').style.width = (house / 435 * 100) + '%'; $('vS').style.width = senate + '%'; });
  setTimeout(() => {
    for (const id of ['voteRes', 'voteFx', 'voteOk']) $(id).style.visibility = 'visible';
    Snd.play('gavel'); setTimeout(() => Snd.play(pass ? 'good' : 'bad'), 300);
    sheet.noClose = false;
    $('voteOk').focus();
  }, 1900);
  if (pass) {
    applyFx(b.fx, b.c); S.laws.push(b.id);
    for (const k in b.local || {}) S.local[k] = clamp((S.local[k] || 0) + b.local[k], -25, 25);
    S.news.push({ m: S.month, t: `${b.n} becomes law`, r: b.d, good: true, kind: 'people' });
    S.billNext = S.month + 6;
  } else {
    applyFx({ a: -2 }, 0);
    S.news.push({ m: S.month, t: `${b.n} fails in Congress`, r: 'The votes weren’t there.', good: false, kind: 'people' });
    S.billNext = S.month + 4;
  }
  advance(); renderStats(); save();
  sheet.onClose = afterTurn;
};

// ================================================================== election night
function stateSupport(st) {
  return 50 + (S.stats.a - 50) * 0.45 + (S.lean[st.abbr] || 0) + (S.local[st.abbr] || 0) + (S.stats.e - 50) * 0.1 + (S.swing || 0) - (S.rival && S.rival.st === st.abbr ? 6 : 0) - (S.rival ? 2.5 : 0);
}
function startElection() {
  S.active = []; renderAlerts(); closeSheetForce();
  const day = new Date(Date.UTC(2030, 10, 5, 17));
  const et = tzOffsetMin('America/New_York', day);
  const order = STATES.map((st, i) => {
    const closeUtc = st.close * 60 - tzOffsetMin(st.tz, day);
    const sup = stateSupport(st) + rnd(-3, 3);
    return { i: i + 1, abbr: st.abbr, name: st.name, ev: st.ev, win: sup >= 50, sup, closeUtc, closeEt: closeUtc + et };
  }).sort((a, b) => a.closeUtc - b.closeUtc || b.ev - a.ev);
  const first = order[0].closeUtc, last = order[order.length - 1].closeUtc;
  order.forEach((o, k) => { o.at = 3 + (o.closeUtc - first) / Math.max(1, last - first) * 26 + (k % 6) * 0.35; });
  S.elec = { t: 0, order, shown: 0, you: 0, them: 0, done: false };
  G.target.overlay = 0; G.target.borders = 0.4; G.target.states = 1;
  G.setStatePalette(STATES.map(() => [150, 160, 180, 70]).reduce((arr, c, i) => (arr[i + 1] = c, arr), []));
  G.follow = null; G.flyTo(39, -97, 1.95, 2500);
  $('elec').classList.add('on');
  $('evThem').textContent = surname() + ' 0'; $('evYou').textContent = 'You 0';
  $('coach').classList.remove('on');
  $('alerts').style.display = 'none';
  Snd.play('alert');
}
function elecStep(dt) {
  const E = S.elec; if (!E || E.done) return;
  E.t += dt;
  const clockMin = E.order[0].closeEt + (E.t - 3) / 26 * (E.order[E.order.length - 1].closeEt - E.order[0].closeEt);
  const hh = Math.floor(((clockMin / 60) % 24 + 24) % 24), mm = Math.floor(((clockMin % 60) + 60) % 60);
  $('elecClock').textContent = E.t < 3 ? 'Polls are closing…' : `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'} ET`;
  let changed = false;
  while (E.shown < E.order.length && E.order[E.shown].at <= E.t) {
    const o = E.order[E.shown++]; changed = true;
    if (o.win) E.you += o.ev; else E.them += o.ev;
    $('elecLast').textContent = `${o.name} (${o.ev}) — called for ${o.win ? 'you' : surname()}`;
    Snd.play('state');
  }
  if (changed) {
    const cols = [];
    for (const o of E.order) cols[o.i] = [150, 160, 180, 70];
    for (let k = 0; k < E.shown; k++) { const o = E.order[k]; cols[o.i] = o.win ? [78, 168, 255, 210] : [255, 181, 71, 210]; }
    G.setStatePalette(cols);
    $('tally').querySelector('.you').style.width = (E.you / 538 * 100) + '%';
    $('tally').querySelector('.them').style.width = (E.them / 538 * 100) + '%';
    $('evYou').textContent = 'You ' + E.you; $('evThem').textContent = surname() + ' ' + E.them;
  }
  if (E.shown >= E.order.length && E.t > E.order[E.order.length - 1].at + 2.5) {
    E.done = true;
    const won = E.you >= 270;
    Snd.play(won ? 'win' : 'bad');
    setTimeout(() => endGame(won ? ['Re-elected!', `You beat ${S.rival.n}, ${E.you} electoral votes to ${E.them}.`, 'term2'] : ['Voted out', `${S.rival.t} ${S.rival.n} won ${E.them} electoral votes to your ${E.you}.`]), 1500);
  }
}
function closeSheetForce() { if (sheet) { sheet.noClose = false; closeSheet(); } }

// ================================================================== endings
function checkEnd() {
  const st = S.stats;
  let end = null;
  if (st.a <= 8) end = ['Impeached', 'Your approval collapsed and Congress removed you from office.'];
  else if (st.e <= 0) end = ['Economic collapse', 'The economy crashed into a depression on your watch.'];
  else if (st.s <= 0) end = ['National crisis', 'Security fell apart. You resigned.'];
  else if (st.d <= 0) end = ['Isolated', 'Every ally has cut ties. Your presidency is over.'];
  else if (S.money < -400) end = ['Government default', 'The treasury ran out of money and the country defaulted on its debt.'];
  else if (S.month >= 48 && !S.elec) {
    if (S.term === 1) { closeSheetForce(); startElection(); save(); return true; }
    end = ['Legacy secured', `You served two full terms. Final approval: ${Math.round(st.a)}%.`];
  }
  if (!end) return false;
  endGame(end);
  return true;
}
function endGame(end) {
  S.over = end; save();
  closeSheetForce();
  $('elec').classList.remove('on'); $('alerts').style.display = '';
  $('endTitle').textContent = end[0];
  $('endText').textContent = end[1];
  $('endFx').innerHTML = `<span>${S.laws.length} laws signed</span><span>${S.news.length} decisions</span><span>Approval ${Math.round(S.stats.a)}%</span>`;
  $('endBtns').innerHTML = (end[2] ? '<button class="btn primary" id="t2">Serve a second term</button>' : '') + '<button class="btn" id="again">New game</button>';
  $('end').classList.add('open');
  $('again').onclick = () => { $('end').classList.remove('open'); newGame(); };
  if (end[2]) $('t2').onclick = () => {
    Object.assign(S, { term: 2, month: 0, over: null, active: [], elec: null, recapFrom: 0, billNext: 0, rival: null, swing: 0 });
    if (SET.layer === 3) SET.layer = 0;
    G.target.states = 0; G.setStatePalette([]); applyLayer();
    $('end').classList.remove('open'); startGame();
  };
}

// ================================================================== the rival & the campaign
const RIVALS = [
  { n: 'Laura Whitfield', t: 'Governor', st: 'OH', slogan: 'A New Direction' },
  { n: 'Tom Reyes', t: 'Senator', st: 'AZ', slogan: 'Promises Kept, Finally' },
  { n: 'Mark Delaney', t: 'Governor', st: 'GA', slogan: 'Back to Basics' },
  { n: 'Diane Kessler', t: 'Senator', st: 'PA', slogan: 'Stronger Together, For Real' },
  { n: 'Carl Brandt', t: 'Governor', st: 'WI', slogan: 'Common Sense Now' },
  { n: 'Elena Ruiz', t: 'Governor', st: 'NV', slogan: 'The Future Starts Here' },
];
const CAMPAIGN_FROM = 42, DEBATE_AT = 39, RIVAL_AT = 9;
const surname = () => S.rival.n.split(' ').pop();
const rivalDot = () => `<span class="adv" style="background:var(--them)" title="${esc(S.rival.t + ' ' + S.rival.n)}">${initials(S.rival.n)}</span>`;
const stByAbbr = a => STATES.find(s => s.abbr === a);
const inCampaign = () => S.term === 1 && S.month >= CAMPAIGN_FROM && !S.elec;
function newRival() { return Object.assign({ known: false, next: 0 }, pick(RIVALS)); }
function ensureRival() {
  if (S.term === 1 && !S.rival) S.rival = newRival();
  if (S.swing === undefined) S.swing = 0;
  if (S.cp === undefined) S.cp = 3;
  if (S.fund === undefined) S.fund = 0;
}
function forecast() {
  let you = 0, them = 0;
  for (const st of STATES) (stateSupport(st) >= 50 ? (you += st.ev) : (them += st.ev));
  return { you, them };
}
function swingStates(n = 8) {
  return STATES.map(st => ({ st, sup: stateSupport(st) })).sort((a, b) => Math.abs(a.sup - 50) - Math.abs(b.sup - 50) || b.st.ev - a.st.ev).slice(0, n);
}
function stateCity(st) {
  let best = null;
  for (const c of CITIES) {
    if (c.country !== 'United States') continue;
    const s = stateAt(c.lat, c.lon);
    if (s && s.abbr === st.abbr && (!best || c.pop > best.pop)) best = c;
  }
  return best || { name: st.name, country: 'United States', lat: st.lat, lon: st.lon, tz: st.tz };
}
function bumpState(abbr, v) { S.local[abbr] = clamp((S.local[abbr] || 0) + v, -25, 25); }
function renderRace() {
  const on = S && S.rival && S.rival.known && S.term === 1;
  $('race').classList.toggle('on', !!on);
  if (!on) return;
  const f = forecast();
  $('raceAv').textContent = initials(S.rival.n);
  $('raceTxt').innerHTML = `<span>Forecast</span><b class="y">You ${f.you}</b><b class="t">${esc(surname())} ${f.them}</b>`;
  if (SET.layer === 3) paintForecast();
}
function paintForecast() {
  const cols = [];
  STATES.forEach((st, i) => {
    const m = clamp((stateSupport(st) - 50) / 12, -1, 1), a = Math.round(60 + Math.abs(m) * 150);
    cols[i + 1] = m >= 0 ? [78, 168, 255, a] : [255, 181, 71, a];
  });
  G.setStatePalette(cols);
}

// --- the rival steps forward
function announceRival() {
  const r = S.rival, st = stByAbbr(r.st);
  r.known = true; r.next = S.month + 3;
  S.news.push({ m: S.month, t: `${r.t} ${r.n} launches a campaign`, r: `“${r.slogan}”`, good: false, kind: 'rival' });
  const f = forecast();
  G.follow = null; G.flyTo(st.lat, st.lon, 2.4);
  openSheet('rival', `
    <div class="kick">${rivalDot()}<span style="color:var(--them)">The race</span></div>
    <h2 id="cardTitle">${esc(r.t)} ${esc(r.n)} is running against you</h2>
    <div class="where">Home state: ${esc(st.name)} (${st.ev} electoral votes) · Slogan: <em>“${esc(r.slogan)}”</em></div>
    <p>${esc(surname())} will jump on every mistake you make and fight you state by state. Election Day is in ${48 - S.month} months.</p>
    <div class="fx"><span class="up">Forecast: You ${f.you}</span><span class="down">${esc(surname())} ${f.them}</span></div>
    <div class="note">Tap the forecast in your stats panel to follow the race. The layers button now has an election map too.</div>
    <button class="btn primary" data-act="close">Bring it on</button>`);
  Snd.play('alert');
  renderRace(); save();
}

// --- the rival attacks (an event you answer like any other)
function rivalAttack() {
  const r = S.rival, sw = swingStates(6), tgt = pick(sw).st, city = stateCity(tgt), sn = surname();
  const weak = ['e', 's', 'd'].sort((a, b) => S.stats[a] - S.stats[b])[0];
  const topic = { e: 'the economy', s: 'national security', d: 'our standing in the world' }[weak];
  const T = [
    {
      title: `${sn} floods ${tgt.name} with attack ads`, kind: 'rival',
      text: `TV ads across ${tgt.name} say your policies have failed families there. Local polls are already moving.`,
      choices: [
        { t: 'Answer with your own ads', c: 3, fx: {}, local: { [tgt.abbr]: 3 }, r: `Your ads hit back. ${tgt.name} steadies.` },
        { t: `Fly to ${city.name} for a town hall`, c: 1, fx: { a: 1 }, local: { [tgt.abbr]: 5 }, trip: true, r: `You took questions for two hours in ${city.name}. It went over well.` },
        { t: 'Ignore it', fx: {}, local: { [tgt.abbr]: -3 }, r: `The ads ran unanswered. ${tgt.name} drifts toward ${sn}.` },
      ],
    },
    {
      title: `${sn}: “This President has failed on ${topic}”`, kind: 'rival',
      text: `In a big speech in ${city.name}, ${sn} tore into your record on ${topic}. Every network is replaying it.`,
      choices: [
        { t: 'Hit back hard', fx: { a: -1 }, swing: 1.5, r: 'Your sharp reply dominated the next news cycle. Your base loved it.' },
        { t: 'Stay presidential and focus on work', fx: { a: 2 }, swing: 0.5, r: 'You rose above it. Independents noticed.' },
        { t: 'Release a detailed fact check', fx: { [weak]: 1 }, swing: 1, r: 'The fact check took the sting out of the attack.' },
      ],
    },
    {
      title: `${sn} draws a huge crowd in ${city.name}`, kind: 'rival',
      text: `Thousands turned out for ${sn} in ${tgt.name} tonight. The campaign says the state is “in play”.`,
      choices: [
        { t: 'Counter with a speech the same night', fx: { a: 1 }, local: { [tgt.abbr]: 2 }, r: 'Your speech split the coverage down the middle.' },
        { t: `Announce new federal money for ${tgt.name}`, c: 8, fx: { e: 1 }, local: { [tgt.abbr]: 4 }, r: `${tgt.name} welcomes the funding. ${sn} calls it a bribe.` },
        { t: 'Let them have the night', fx: {}, local: { [tgt.abbr]: -2 }, r: `${sn} owned the headlines in ${tgt.name}.` },
      ],
    },
  ];
  const ev = Object.assign(pick(T), { id: 'rv-' + (++S.genN) + '-' + Date.now().toString(36), city: city.name, country: 'United States', lat: city.lat, lon: city.lon, tz: city.tz, st: tgt.abbr });
  S.gen[ev.id] = ev;
  setTimeout(() => { if (!S.over && !S.elec) spawn(ev.id); }, 3500);
}
const JABS = [
  t => `“The President dropped the ball on ${t}.”`,
  t => `“${t}? Another failure we can’t afford.”`,
  t => `“Ask the American people how ${t} went.”`,
];
function rivalJab(title) {
  if (!S.rival || !S.rival.known || S.term !== 1 || Math.random() > 0.45) return;
  S.swing -= 0.6;
  const q = pick(JABS)(title.replace(/[.!]$/, '').toLowerCase());
  S.news.push({ m: S.month, t: `${surname()} pounces`, r: q, good: false, kind: 'rival' });
  setTimeout(() => toast(`${surname()}: ${q}`, true), 1800);
}
function rivalMonth() {
  const r = S.rival;
  if (!r || S.term !== 1 || S.elec) return;
  S.swing *= 0.98;
  if (!r.known) return;
  if (inCampaign()) {
    S.cp = 3;
    const hits = swingStates(6).sort(() => Math.random() - 0.5).slice(0, 2).map(x => x.st);
    for (const st of hits) bumpState(st.abbr, -2);
    const msg = `${surname()} campaigned in ${hits.map(s => s.name).join(' and ')}.`;
    S.news.push({ m: S.month, t: 'On the trail', r: msg, good: false, kind: 'rival' });
    setTimeout(() => toast(msg, true), 1200);
    if (S.month >= r.next) { r.next = S.month + 2; rivalAttack(); }
  } else if (S.month >= r.next) { r.next = S.month + 3 + Math.floor(Math.random() * 3); rivalAttack(); }
}

// --- the debate
function debateQs() {
  const sn = surname(), st = S.stats;
  const worst = STATS.filter(s => s[0] !== 'a').sort((a, b) => st[a[0]] - st[b[0]])[0];
  const j = () => rnd(-1, 1);
  return [
    { q: 'The moderator asks: “Are Americans better off than four years ago?”', a: [
      ['Point to your record on the economy', (st.e - 50) / 5 + 1 + j()],
      ['Promise a bold new plan for jobs', 1 + j()],
      [`Say ${sn}’s ideas would wreck the recovery`, (st.e - 50) / 8 + 0.5 + j()],
    ] },
    { q: 'Next: “What is America’s place in the world?”', a: [
      ['Talk about the alliances you built', (st.d - 50) / 5 + 1 + j()],
      ['Promise to be tough on our rivals', (st.s - 50) / 5 + 0.8 + j()],
      ['Pivot back to jobs at home', 0.5 + j()],
    ] },
    { q: `${sn} turns to you: “Four years of failure on ${worst[1].toLowerCase()} speaks for itself.”`, a: [
      ['Fire back with a joke', rnd(-2.5, 3.5)],
      ['Stay calm and stick to the facts', 1.2 + j() * 0.5],
      [`Attack ${sn}’s record as ${S.rival.t.toLowerCase()}`, st.a < 45 ? -1 + j() : 1.6 + j()],
    ] },
  ];
}
function startDebate() {
  S.debate = { round: 0, score: 0, qs: debateQs().map(q => ({ q: q.q, a: q.a })) };
  closeSheetForce();
  G.follow = null; G.flyTo(39.5, -86, 2.4);
  debateRound();
  Snd.play('alert');
}
function debatePoll() { return clamp(Math.round(50 + S.debate.score * 3), 20, 80); }
function debateRound(last) {
  const D = S.debate, Q = D.qs[D.round], p = debatePoll();
  openSheet('debate', `
    <div class="kick">${icon('rival')}<span style="color:var(--them)">The debate · Round ${D.round + 1} of 3</span></div>
    <h2 id="cardTitle">You vs. ${esc(surname())}</h2>
    ${last ? `<div class="note">${esc(last)}</div>` : '<div class="where">Live from a packed hall in Indianapolis. 70 million people are watching.</div>'}
    <div class="vote"><span>Instant poll</span><i><b style="width:${p}%"></b></i><span class="num">${p}–${100 - p}</span></div>
    <p>${esc(Q.q)}</p>
    <div class="choices">${Q.a.map((x, i) => `<button class="choice" data-act="debate" data-i="${i}"><span>${esc(x[0])}</span></button>`).join('')}</div>`, { noClose: true });
}
ACTS.debate = d => {
  const D = S.debate, v = D.qs[D.round].a[+d.i][1];
  D.score += v;
  Snd.play(v > 0.8 ? 'good' : v < 0 ? 'bad' : 'click');
  const last = v > 2 ? 'The room erupted. That line will be on every channel tomorrow.' : v > 0.8 ? 'A solid answer. The instant poll ticks your way.' : v > -0.2 ? 'It landed flat. Neither side gained much.' : `That backfired. ${surname()} smiled and moved in.`;
  D.round++;
  if (D.round < 3) { debateRound(last); return; }
  const p = debatePoll(), won = p >= 50, sw = clamp(D.score * 0.8, -5, 5);
  S.swing += sw;
  S.news.push({ m: S.month, t: won ? 'You win the debate' : `${surname()} wins the debate`, r: `Instant poll: ${p}–${100 - p}.`, good: won, kind: 'rival' });
  D.done = true;
  sheet.noClose = false;
  openSheet('result', `
    <div class="kick">${icon('rival')}<span style="color:var(--them)">The debate</span></div>
    <h2 id="cardTitle">${won ? 'You won the debate!' : `${esc(surname())} won the debate`}</h2>
    <div class="note">${esc(last)}</div>
    <div class="vote"><span>Final poll</span><i><b style="width:${p}%"></b></i><span class="num">${p}–${100 - p}</span></div>
    <div class="fx"><span class="${sw >= 0 ? 'up' : 'down'}">Every state ${sw >= 0 ? '+' : '−'}${Math.abs(sw).toFixed(1)} points</span></div>
    <button class="btn primary" data-act="close">Continue</button>`, { onClose: afterTurn });
  Snd.play(won ? 'win' : 'bad');
  advance(); renderStats(); save();
};

// --- the race panel (forecast, swing states, campaign actions)
const DONORS = ['New York', 'Los Angeles', 'San Francisco', 'Chicago', 'Miami', 'Dallas', 'Seattle', 'Boston'];
function donorCity(now) {
  const list = DONORS.map(n => CITIES.find(c => c.name === n)).filter(Boolean);
  const open = list.find(c => { const h = hourIn(c.tz, now); return h >= 17 && h < 23; });
  if (open) return { c: open };
  let best = null, wait = 99;
  for (const c of list) { const w = (17 - hourIn(c.tz, now) + 24) % 24; if (w < wait) { wait = w; best = c; } }
  return { next: best, wait };
}
$('race').onclick = () => { Snd.play('click'); openRace(); };
function openRace() {
  if (!S || !S.rival || S.elec) return;
  const now = new Date(), f = forecast(), camp = inCampaign(), sn = surname();
  const sw = swingStates(8).sort((a, b) => b.st.ev - a.st.ev);
  const busy = !!S.trip, noCp = S.cp <= 0;
  const row = ({ st, sup }) => {
    const h = hourIn(st.tz, now), lean = sup >= 50 ? 'up' : 'down';
    return `<div class="swing"><div><b>${esc(st.name)}</b> <small>${st.ev} EV · ${timeIn(st.tz, now)}</small><br><small class="${lean}">${sup >= 50 ? 'You' : esc(sn)} +${Math.abs(sup - 50).toFixed(1)}</small></div>
      ${camp ? `<button class="btn sm" data-act="rally" data-s="${st.abbr}" ${busy || noCp || S.fund < 5 ? 'disabled' : ''} title="${h >= 10 && h < 21 ? 'Good time for a crowd' : 'Late there: small crowd'}">Rally${h >= 10 && h < 21 ? '' : ' 🌙'}</button>
      <button class="btn sm" data-act="ads" data-s="${st.abbr}" ${noCp || S.fund < 15 ? 'disabled' : ''}>Ads $15M</button>` : ''}</div>`;
  };
  const dc = donorCity(now);
  const fundBtn = dc.c ? `<button class="btn" data-act="fund" data-c="${esc(dc.c.name)}" ${noCp ? 'disabled' : ''}>Evening fundraiser in ${esc(dc.c.name)} (${timeIn(dc.c.tz, now)} there) +$35M</button>`
    : `<button class="btn" disabled>Fundraisers are evening events. Next: ${esc(dc.next.name)} in about ${Math.ceil(dc.wait)} h</button>`;
  openSheet('race', `
    <div class="kick">${icon('rival')}<span style="color:var(--them)">${camp ? 'Campaign season' : 'The race'}</span></div>
    <h2 id="cardTitle">You vs. ${esc(S.rival.t)} ${esc(S.rival.n)}</h2>
    <div class="vote"><span>Forecast</span><i><b style="width:${f.you / 538 * 100}%"></b></i><span class="num">${f.you}–${f.them}</span></div>
    <p class="cost">${f.you >= 270 ? 'You would win if the election were today.' : `You would lose if the election were today. You need ${270 - f.you} more electoral votes.`} Election Day: ${48 - S.month} month${48 - S.month === 1 ? '' : 's'} away.</p>
    ${camp ? `<div class="fx"><span>Campaign fund $${Math.round(S.fund)}M</span><span>${S.cp} action${S.cp === 1 ? '' : 's'} left this month</span></div>`
      : `<div class="note">Campaign season starts in ${monthName(CAMPAIGN_FROM)}. Until then, your decisions in each state move it.${S.debate ? '' : ` The debate is in ${monthName(DEBATE_AT)}.`}</div>`}
    ${camp ? `${fundBtn}<button class="btn primary" data-act="endmonth">${S.month >= 47 ? 'Go to Election Day' : 'End the month'}</button>
      <p class="cost">Rallies draw big crowds between 10 AM and 9 PM local time. ${esc(sn)} campaigns in two swing states every month.</p>` : ''}
    <h3>Swing states</h3>
    <div class="list">${sw.map(row).join('')}</div>`,
    { onClose: () => applyLayer() });
  G.target.states = 1; paintForecast();
  G.follow = null;
  if (!G.isFlying()) G.flyTo(39, -96, 2.1);
}
ACTS.ads = d => {
  const st = stByAbbr(d.s);
  S.fund -= 15; S.cp--; bumpState(st.abbr, 2.5);
  toast(`Your ads are running across ${st.name}.`); Snd.play('good');
  renderRace(); save(); openRace();
};
ACTS.fund = d => {
  S.fund += 35; S.cp--;
  S.news.push({ m: S.month, t: `Fundraiser in ${d.c}`, r: 'Donors gave $35M to the campaign.', good: true, kind: 'money' });
  toast(`The ${d.c} fundraiser raised $35M.`); Snd.play('good');
  save(); openRace();
};
ACTS.rally = d => {
  const st = stByAbbr(d.s), city = stateCity(st);
  S.fund -= 5; S.cp--;
  closeSheet();
  S.money += 2; // campaign travel is paid by the campaign, not the treasury
  startTrip(city, 'rally');
  if (S.trip) S.trip.abbr = st.abbr;
};
ACTS.endmonth = () => { closeSheet(); advance(); renderStats(); save(); afterTurn(); if (!S.over && !S.elec && !sheet) openRace(); };
function arriveRally(t) {
  const st = stByAbbr(t.abbr), city = CITIES.find(c => c.name === t.to.name) || { tz: st.tz };
  const now = new Date(), h = hourIn(city.tz, now);
  const [v, msg] = h >= 10 && h < 21 ? [5, 'A huge, roaring crowd'] : h >= 7 && h < 23 ? [3, 'A good crowd'] : [1.5, `A few hundred diehards at ${timeIn(city.tz, now)}`];
  bumpState(st.abbr, v);
  S.news.push({ m: S.month, t: `Rally in ${t.to.name}`, r: `${msg} turned out.`, good: true, kind: 'rival' });
  toast(`${msg} in ${t.to.name}! ${st.name} +${v}`);
  Snd.play('good'); renderRace();
  setTimeout(() => { if (S.trip === t) { t.phase = 'back'; t.t = 0; Snd.play('plane'); } }, 2500);
}

// ================================================================== Claude-written events
let sampleFn = null, genBusy = false, genBackoff = 0;
const CLAUDE_KINDS = Object.keys(KIND);
async function initClaude() {
  try {
    const use = window.claude && window.claude.use;
    if (!use) return;
    const s = await use('sample');
    if (s) { sampleFn = s; $('claudeRow').hidden = false; $('claudeOn').checked = SET.claude; }
  } catch (e) {}
}
function claudeWanted() { return sampleFn && SET.claude; }
async function generateEvent() {
  if (!claudeWanted() || genBusy || Date.now() < genBackoff || !S || S.over) return;
  const pending = Object.keys(S.gen).filter(k => !S.used.includes(k) && !S.active.some(a => a.id === k));
  if (pending.length >= 2) return;
  genBusy = true;
  const names = CITIES.filter(c => c.pop >= 1.2).map(c => c.name);
  const recent = S.news.slice(-8).map(n => `- ${n.t}: ${n.r}`).join('\n') || '- (nothing yet)';
  const rels = Object.entries(S.rel).slice(-8).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ') || 'default';
  const prompt = `You write ONE new event for "Globe President", a light strategy game where the player is a fictional US President on a 3D globe.
Game state: ${monthName(S.month)} of a 4-year term. Approval ${Math.round(S.stats.a)}, Economy ${Math.round(S.stats.e)}, Security ${Math.round(S.stats.s)}, World relations ${Math.round(S.stats.d)} (0-100). Treasury $${Math.round(S.money)}B. Relations changed with: ${rels}. Laws passed: ${S.laws.join(', ') || 'none'}.
Recent decisions:
${recent}
Write an event that is new, plausible and fictional, and ideally reacts to the recent decisions or state. Never name real living politicians or political parties, and do not reference real ongoing wars. Keep it friendly for all ages.
Reply with only JSON, no prose:
{"title": string (max 60 chars), "city": one of [${names.map(n => JSON.stringify(n)).join(', ')}], "kind": one of ${JSON.stringify(CLAUDE_KINDS)}, "text": string (max 220 chars), "choices": [2 or 3 of {"t": string (max 48 chars), "fx": {"a": int, "e": int, "s": int, "d": int} each -8..8, "c": int cost in billions -40..80 (negative means money comes in), "r": string (max 140 chars, the outcome)}]}`;
  try {
    const v = await sampleFn.json(prompt, { modelTier: 'quick' });
    const ev = validateGen(v, names);
    if (ev) { S.gen[ev.id] = ev; save(); }
  } catch (err) {
    const code = err && err.code;
    if (code === 'not_granted') { SET.claude = false; saveSettings(); toast('Claude-written events are off. You can turn them on in settings.'); }
    else genBackoff = Date.now() + (code === 'rate_limited' ? 180000 : 60000);
  } finally { genBusy = false; }
}
function validateGen(v, names) {
  if (!v || typeof v !== 'object') return null;
  const str = (x, n) => typeof x === 'string' && x.trim() ? x.trim().slice(0, n) : null;
  const title = str(v.title, 60), text = str(v.text, 240);
  if (!title || !text || !names.includes(v.city) || !Array.isArray(v.choices)) return null;
  const kind = CLAUDE_KINDS.includes(v.kind) ? v.kind : 'diplomacy';
  const choices = v.choices.slice(0, 3).map(c => {
    if (!c || typeof c !== 'object') return null;
    const t = str(c.t, 56), r = str(c.r, 160); if (!t || !r) return null;
    const fx = {};
    for (const k of ['a', 'e', 's', 'd']) { const n = Math.round(Number(c.fx && c.fx[k]) || 0); if (n) fx[k] = clamp(n, -8, 8); }
    return { t, r, fx, c: clamp(Math.round(Number(c.c) || 0), -40, 80) };
  }).filter(Boolean);
  if (choices.length < 2) return null;
  return { id: 'ai-' + (++S.genN) + '-' + Date.now().toString(36), ai: true, kind, city: v.city, title, text, choices };
}

// ================================================================== tutorial
const TIPS = [
  'Drag to spin the Earth. Pinch or scroll to zoom. The panel in the corner shows the real local time wherever you look.',
  'A situation just popped up. Tap its glowing marker or the card at the bottom of the screen.',
  'Your advisors’ initials show which choice each one recommends. Watch the cost: it comes out of the treasury.',
  'Nice. Some decisions come back months later. Now tap any country on the globe to call its leader, trade, sanction or fly there.',
  'Use the layers button to see borders and how much each country likes you. The columns button sends bills to Congress. Good luck!',
];
function coach() {
  const i = S ? S.tut : 99;
  if (!SET.tips || i >= TIPS.length || i === 2 && !sheet) { $('coach').classList.remove('on'); return; }
  if (i === 1 && !S.active.length) { $('coach').classList.remove('on'); return; }
  $('coachTxt').textContent = TIPS[i];
  $('coach').classList.add('on');
  $('coachNext').hidden = !(i === 0 || i === 3 || i === 4 || i === 2);
}
$('coachNext').onclick = () => {
  if (S.tut === 0) S.tut = 1; else if (S.tut === 2) S.tut = 3; else if (S.tut === 3) S.tut = 4; else if (S.tut === 4) S.tut = 5; else S.tut++;
  if (S.tut >= TIPS.length) { $('coach').classList.remove('on'); return; }
  coach();
};
$('coachSkip').onclick = () => { S.tut = 99; SET.tips = false; saveSettings(); $('coach').classList.remove('on'); };

// ================================================================== layers, sound, settings
const LAYERS = ['off', 'borders', 'relations', 'election forecast'];
const relOverlay = () => SET.layer === 2;
function applyLayer() {
  G.target.borders = SET.layer ? 1 : 0;
  G.target.overlay = SET.layer === 2 ? 1 : 0;
  if (SET.layer === 2 && S) paintRelations();
  if (S && !S.elec) {
    const fc = SET.layer === 3 && S.rival && S.rival.known;
    G.target.states = fc ? 1 : 0;
    if (fc) paintForecast(); else G.setStatePalette([]);
  }
  $('layers').setAttribute('aria-pressed', SET.layer ? 'true' : 'false');
  $('layers').setAttribute('aria-label', 'Map layers: ' + LAYERS[SET.layer]);
}
$('layers').onclick = () => {
  SET.layer = (SET.layer + 1) % (S && S.rival && S.rival.known && S.term === 1 ? 4 : 3); saveSettings(); applyLayer();
  toast(['Map layers off', 'Showing country borders', 'Showing relations: blue = friendly, grey = neutral, red = hostile', 'Election forecast: blue states lean to you, amber to ' + (S && S.rival ? surname() : 'the challenger')][SET.layer]);
  Snd.play('click');
};
function applySound() {
  Snd.setOn(SET.sound);
  $('sound').setAttribute('aria-pressed', SET.sound ? 'true' : 'false');
  $('sndPath').setAttribute('d', SET.sound ? 'M3 8h3l4-4v12l-4-4H3zM13 7c1.5 1.5 1.5 4.5 0 6M15.5 5c3 3 3 7 0 10' : 'M3 8h3l4-4v12l-4-4H3zM13 7l6 6M19 7l-6 6');
}
$('sound').onclick = () => { SET.sound = !SET.sound; saveSettings(); Snd.start(); applySound(); };
$('zin').onclick = () => G.zoomBy(0.7);
$('zout').onclick = () => G.zoomBy(1.4);
$('home').onclick = () => { G.follow = null; G.flyTo(HOME[0], HOME[1], 2.2); };
$('settings').onclick = () => { Snd.play('click'); openSettings(); };
function openSettings() {
  const html = `
    <div class="kick"><span style="color:var(--blue)">Settings</span></div>
    <h2 id="cardTitle">Game settings</h2>
    <h3>Pace</h3>
    <div class="seg"><button data-act="pace" data-v="1" aria-pressed="${SET.pace === 1}">Normal</button><button data-act="pace" data-v="2" aria-pressed="${SET.pace === 2}">Fast</button></div>
    <p class="cost">Fast makes situations arrive and expire twice as quickly, and Air Force One flies faster. The sun and clocks always stay real.</p>
    ${sampleFn ? `<h3>Claude-written events</h3><div class="seg"><button data-act="claude" data-v="1" aria-pressed="${SET.claude}">On</button><button data-act="claude" data-v="0" aria-pressed="${!SET.claude}">Off</button></div>` : ''}
    <h3>Tips</h3><div class="seg"><button data-act="tips" data-v="1" aria-pressed="${SET.tips}">Show</button><button data-act="tips" data-v="0" aria-pressed="${!SET.tips}">Hide</button></div>
    <button class="btn" data-act="newgame">Start a new game</button>`;
  openSheet('settings', html);
}
ACTS.pace = d => { SET.pace = +d.v; saveSettings(); openSettings(); };
ACTS.claude = d => { SET.claude = d.v === '1'; saveSettings(); openSettings(); if (SET.claude) generateEvent(); };
ACTS.tips = d => { SET.tips = d.v === '1'; saveSettings(); if (SET.tips && S) { S.tut = 0; } else if (S) S.tut = 99; openSettings(); coach(); };
ACTS.newgame = () => { closeSheet(); newGame(); };

// ================================================================== loop
let running = false, last = performance.now(), lastHud = 0, lastGen = 0;
function frame(now) {
  const rdt = Math.min((now - last) / 1000, 0.5), dt = Math.min(rdt, 0.1); last = now;
  G.step(now, dt);
  const date = new Date(), sun = subSolar(date);
  G.render(date, sun.lat, sun.lon, date.getTime() / 1000 % 100000);
  placeMarkers();
  if (running && S && !S.over && !document.hidden) {
    if (S.elec) elecStep(rdt);
    else {
      tripStep(rdt);
      if (!sheet) {
        const usTrip = !!S.trip;
        for (const a of [...S.active]) {
          const ev = EV(a.id); if (!ev) { S.active = S.active.filter(x => x !== a); continue; }
          const home = usTrip && countryAt(placeOf(ev).lat, placeOf(ev).lon)?.name === US;
          a.left -= rdt * SET.pace * (home ? 1.6 : 1);
          if (a.left <= 0) ignore(a);
        }
        S.spawnIn -= rdt * SET.pace;
        if (S.spawnIn <= 0 && !S.over) { if (S.active.length < 3) spawn(); S.spawnIn = 14 + Math.random() * 8; }
      }
      if (now - lastGen > 20000) { lastGen = now; generateEvent(); }
    }
  }
  drawTrip();
  if (now - lastHud > 250) { lastHud = now; hud(date, sun); }
  requestAnimationFrame(frame);
}
function placeMarkers() {
  for (const el of $('markers').children) {
    let lat, lon;
    if (el.classList.contains('home')) [lat, lon] = HOME;
    else { const ev = EV(el.dataset.id); if (!ev) continue; const p = placeOf(ev); lat = p.lat; lon = p.lon; }
    const p = G.project(lat, lon);
    el.style.transform = `translate(${p.x}px,${p.y}px)`;
    el.style.opacity = p.visible ? 1 : 0;
    el.style.pointerEvents = p.visible ? 'auto' : 'none';
    el.tabIndex = p.visible ? 0 : -1;
  }
}

function startGame() {
  running = true;
  document.body.classList.add('playing');
  Snd.start(); applySound();
  ensureRival();
  renderStats(); renderAlerts(); applyLayer();
  if (!$('markers').querySelector('.home')) {
    const h = document.createElement('button');
    h.className = 'marker home'; h.setAttribute('aria-label', 'Washington, D.C.');
    h.innerHTML = '<span class="dot"></span><span class="lbl">Washington, D.C.</span>';
    h.onclick = () => G.flyTo(HOME[0], HOME[1], 2.2);
    $('markers').prepend(h);
  }
  if (S.elec && !S.elec.done) { S.elec = null; startElection(); }
  else G.flyTo(36, -88, 2.6);
  coach(); save();
  setTimeout(generateEvent, 1500);
}
function newGame() {
  S = fresh();
  $('markers').querySelectorAll('.marker:not(.home)').forEach(m => m.remove());
  $('elec').classList.remove('on'); $('alerts').style.display = '';
  G.setStatePalette([]); G.target.states = 0;
  startGame();
}

// ================================================================== loading
async function fetchWithProgress(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  if (!res.body || !res.body.getReader) { const b = await res.blob(); onBytes(b.size); return b; }
  const reader = res.body.getReader(), chunks = [];
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); onBytes(value.length); }
  return new Blob(chunks);
}
async function boot() {
  const cv = $('gl');
  let ok = false;
  try { ok = G.init(cv); } catch (e) { $('loadTxt').textContent = 'The 3D globe could not start: ' + e.message; return false; }
  if (!ok) { $('loadTxt').textContent = 'This browser can’t show the 3D globe (WebGL 2 is needed).'; return false; }
  initClaude();
  try {
    const big = G.maxTexture() >= 8192 && (navigator.deviceMemory === undefined || navigator.deviceMemory >= 4);
    const files = [
      [big ? 'assets/earth_day_8k.jpg' : 'assets/earth_day.jpg', big ? 1369 : 503],
      ['assets/earth_night.jpg', 260], ['assets/earth_clouds.jpg', 583], ['assets/borders.png', 594], ['assets/ids.png', 142], ['assets/land.png', 17],
    ];
    const total = files.reduce((s, f) => s + f[1] * 1024, 0);
    let got = 0;
    const tick = n => { got += n; $('bar').firstElementChild.style.width = Math.min(100, got / total * 100) + '%'; $('loadTxt').textContent = `Loading the planet… ${(got / 1048576).toFixed(1)} of ${(total / 1048576).toFixed(1)} MB`; };
    const json = u => fetch(u).then(r => r.json());
    const [cities, countries, states] = await Promise.all([json('cities.json'), json('countries.json'), json('states.json')]);
    CITIES = cities.map(([name, country, lat, lon, tz, pop]) => ({ name, country, lat, lon, tz, pop }));
    COUNTRIES = countries.map(([name, iso, lat, lon, city, tz]) => ({ name, iso, lat, lon, city, tz }));
    STATES = states.map(([name, abbr, ev, lat, lon, tz, close]) => ({ name, abbr, ev, lat, lon, tz, close }));
    const blobs = await Promise.all(files.map(f => fetchWithProgress(f[0], tick)));
    const small = G.maxTexture() < 8192;
    const bmp = (b, w, h) => w ? createImageBitmap(b, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }) : createImageBitmap(b);
    const imgs = await Promise.all([bmp(blobs[0]), bmp(blobs[1]), bmp(blobs[2]), small ? bmp(blobs[3], 4096, 2048) : bmp(blobs[3]), bmp(blobs[4]), bmp(blobs[5])]);
    G.setTexture('uDay', imgs[0], 0);
    G.setTexture('uNight', imgs[1], 1);
    G.setTexture('uCloud', imgs[2], 2);
    G.setTexture('uBorders', imgs[3], 3);
    const read = (img, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
    G.setIds(read(imgs[4], imgs[4].width, imgs[4].height), imgs[4].width, imgs[4].height);
    landPx = read(imgs[5], 1440, 720);
  } catch (err) {
    $('loadTxt').textContent = 'Something went wrong loading the globe: ' + err.message;
    return false;
  }
  $('bar').firstElementChild.style.width = '100%';
  $('loadTxt').textContent = 'Ready. The sun is where it really is right now.';
  applyLayer();
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('globe-president-2') || 'null'); } catch (e) {}
  const hot = window.claude?.hot?.data;
  if (hot && hot.v === 2) saved = hot;
  const btns = [];
  if (saved && saved.v === 2 && !saved.over && (saved.month > 0 || saved.active.length)) btns.push('<button class="btn primary" id="cont">Continue term</button>');
  btns.push(`<button class="btn ${btns.length ? '' : 'primary'}" id="oath">Take the oath</button>`);
  $('startBtns').innerHTML = btns.join('');
  const go = () => { SET.claude = !$('claudeRow').hidden && $('claudeOn').checked; saveSettings(); $('start').classList.remove('open'); };
  $('oath').onclick = () => { go(); newGame(); };
  if ($('cont')) $('cont').onclick = () => { go(); S = saved; S.trip = S.trip && null; startGame(); };
  $('startBtns').querySelector('button').focus();
  return true;
}
window.__gp = { get S() { return S; }, announceRival, startDebate, openRace, rivalAttack, advance, afterTurn, spawn, startElection, startTrip, openCountry, countries: () => COUNTRIES, showRecap };
requestAnimationFrame(t => { last = t; });
boot().then(ok => { if (ok) requestAnimationFrame(frame); });
}
