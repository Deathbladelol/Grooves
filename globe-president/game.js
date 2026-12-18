{
'use strict';
const $ = id => document.getElementById(id);
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// ------------------------------------------------------------------ helpers
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = l => ((l + 540) % 360) - 180;
const vec = (lat, lon) => [Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function kmBetween(la1, lo1, la2, lo2) {
  const c = dot(vec(la1, lo1), vec(la2, lo2));
  return Math.acos(clamp(c, -1, 1)) * 6371;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ------------------------------------------------------------------ real sun position
// Returns the sub-solar point (where the sun is directly overhead) for a Date.
function subSolar(date) {
  const n = date.getTime() / 86400000 - 10957.5; // days since J2000.0
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * D2R;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R;
  const eps = (23.439 - 0.0000004 * n) * D2R;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * R2D;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)) * R2D;
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24;
  return { lat: dec, lon: wrap(ra - gmst * 15) };
}

// ------------------------------------------------------------------ time zones & places
let CITIES = [];
let landPx = null; // Uint8 1440x720
function isLand(lat, lon) {
  if (!landPx) return false;
  const x = clamp(Math.floor((lon + 180) / 360 * 1440), 0, 1439);
  const y = clamp(Math.floor((90 - lat) / 180 * 720), 0, 719);
  return landPx[(y * 1440 + x) * 4] > 127;
}
function oceanName(lat, lon) {
  if (lat < -58) return 'Southern Ocean';
  if (lat > 67) return 'Arctic Ocean';
  if (lat > 30 && lat < 46 && lon > -6 && lon < 36) return 'Mediterranean Sea';
  if (lat > 18 && lat < 31 && lon > -98 && lon < -81) return 'Gulf of Mexico';
  if (lat > 9 && lat < 22 && lon > -88 && lon < -60) return 'Caribbean Sea';
  if (lat > 12 && lat < 30 && lon > 32 && lon < 44) return 'Red Sea';
  if (lat > 51 && lat < 66 && lon > -95 && lon < -76) return 'Hudson Bay';
  if (lon > 20 && lon < 120 && lat < 30) return 'Indian Ocean';
  if (lon >= 120 && lon < 147 && lat < -10) return 'Indian Ocean';
  const atlW = lat > 10 ? -98 : lat > 0 ? -60 : -70;
  if (lon > atlW && lon < 20) return 'Atlantic Ocean';
  return 'Pacific Ocean';
}
function nearestCity(lat, lon) {
  let best = null, bd = 1e9;
  for (const c of CITIES) { const d = kmBetween(lat, lon, c.lat, c.lon); if (d < bd) { bd = d; best = c; } }
  return { c: best, km: bd };
}
function seaZone(lon) {
  const off = Math.round(lon / 15);
  return off === 0 ? 'UTC' : 'Etc/GMT' + (off > 0 ? '-' : '+') + Math.abs(off);
}
function describe(lat, lon) {
  const { c, km } = nearestCity(lat, lon);
  if (lat < -62) return { place: 'Antarctica', tz: km < 900 ? c.tz : seaZone(lon) };
  const land = isLand(lat, lon);
  if (c && km < 320) return { place: c.name + ', ' + c.country, tz: c.tz };
  if (land && c && km < 2500) return { place: 'Near ' + c.name + ', ' + c.country, tz: c.tz };
  if (land) return { place: 'Remote land', tz: seaZone(lon) };
  return { place: oceanName(lat, lon), tz: c && km < 450 ? c.tz : seaZone(lon) };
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
const hourIn = (tz, d) => +fmt(tz, { hour: 'numeric', hourCycle: 'h23' }).format(d) % 24;
function zoneName(tz, d) {
  if (tz.startsWith('Etc/') || tz === 'UTC') {
    const m = tz.match(/GMT([+-])(\d+)/);
    return m ? 'UTC' + (m[1] === '-' ? '+' : '−') + m[2] + ' (sea time)' : 'UTC';
  }
  try { return fmt(tz, { timeZoneName: 'short' }).formatToParts(d).find(p => p.type === 'timeZoneName').value; }
  catch (e) { return tz; }
}
function sunState(lat, lon, sun) {
  const p = vec(lat, lon), s = vec(sun.lat, sun.lon);
  const elev = Math.asin(clamp(dot(p, s), -1, 1)) * R2D;
  const east = [-Math.sin(lon * D2R), Math.cos(lon * D2R), 0];
  const rising = dot(east, s) > 0;
  if (elev > 6) return 'Daylight';
  if (elev > -6) return rising ? 'Sunrise' : 'Sunset';
  if (elev > -12) return 'Twilight';
  return 'Night';
}

// ------------------------------------------------------------------ WebGL globe
const canvas = $('gl');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform mat3 uM; uniform float uD, uTanF, uTime; uniform vec3 uSun;
uniform sampler2D uDay, uNight, uCloud;
out vec4 o;
const float PI = 3.14159265;
vec4 tex(sampler2D s, vec2 uv){
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  vec2 u2 = vec2(fract(uv.x + .5), uv.y);
  vec2 dx2 = dFdx(u2), dy2 = dFdy(u2);
  if (abs(dx2.x) + abs(dy2.x) < abs(dx.x) + abs(dy.x)) { dx.x = dx2.x; dy.x = dy2.x; }
  return textureGrad(s, uv, dx, dy);
}
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main(){
  vec2 q = (gl_FragCoord.xy - .5 * uRes) / (.5 * min(uRes.x, uRes.y));
  vec3 ro = vec3(0., 0., uD), rd = normalize(vec3(q * uTanF, -1.));
  vec3 sunV = transpose(uM) * uSun;
  float b = dot(ro, rd), h = b * b - (dot(ro, ro) - 1.);
  vec3 col;
  if (h < 0.) {
    vec3 sd = uM * rd;
    vec3 g3 = sd * 420.; vec3 cell = floor(g3);
    float s = hash(cell);
    float pt = smoothstep(.22, .05, length(fract(g3) - .5));
    col = vec3(step(.985, s) * pt * (.3 + .7 * hash(cell + 7.)));
    float tca = -b; vec3 pc = ro + rd * tca; float dm = length(pc);
    vec3 pe = normalize(uM * pc);
    float lit = smoothstep(-.35, .35, dot(pe, uSun));
    float g = exp(-(dm - 1.) / .022) * step(0., tca);
    col += g * mix(vec3(.01, .02, .06), vec3(.3, .55, 1.), lit);
  } else {
    float t = -b - sqrt(h);
    vec3 n = ro + rd * t, e = uM * n;
    vec2 uv = vec2(atan(e.y, e.x) / (2. * PI) + .5, .5 - asin(clamp(e.z, -1., 1.)) / PI);
    vec3 dayRaw = tex(uDay, uv).rgb;
    vec3 day = pow(dayRaw, vec3(2.2));
    vec3 nl = pow(tex(uNight, uv).rgb, vec3(2.2));
    float cl = tex(uCloud, vec2(uv.x - uTime * .00035, uv.y)).r;
    float mu = dot(e, uSun);
    float dayf = smoothstep(-.1, .1, mu);
    float lam = max(mu, 0.);
    vec3 sunC = mix(vec3(1., .62, .42), vec3(1.), smoothstep(0., .15, mu));
    float water = smoothstep(.02, .08, dayRaw.b - dayRaw.r);
    vec3 surf = day * lam * 1.7 * sunC;
    vec3 hv = normalize(sunV - rd);
    surf += pow(max(dot(n, hv), 0.), 70.) * water * (1. - cl) * smoothstep(0., .1, mu) * vec3(1., .88, .7) * .55;
    vec3 cloudC = vec3(1.) * lam * 1.55 * sunC + vec3(.012, .016, .03);
    surf = mix(surf, cloudC, cl * .92);
    surf += nl * 2.6 * (1. - dayf) * (1. - cl * .75);
    surf += vec3(.6, .25, .08) * exp(-pow(mu / .05, 2.)) * .025;
    float rim = pow(1. - max(dot(n, -rd), 0.), 3.);
    surf = mix(surf, vec3(.3, .55, 1.) * smoothstep(-.25, .4, mu), rim * .55);
    col = surf;
  }
  col = 1. - exp(-col * 1.25);
  o = vec4(pow(col, vec3(1. / 2.2)), 1.);
}`;
let prog, U = {}, texs = {};
function initGL() {
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  for (const k of ['uRes', 'uM', 'uD', 'uTanF', 'uTime', 'uSun', 'uDay', 'uNight', 'uCloud']) U[k] = gl.getUniformLocation(prog, k);
}
function makeTex(img, unit) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}

// ------------------------------------------------------------------ camera
const view = { lat: 30, lon: -90, D: 3.2 };
const TANF = Math.tan(20 * D2R);
let fly = null, vel = { lat: 0, lon: 0 };
function basis(lat, lon) {
  const c = vec(lat, lon);
  const east = [-Math.sin(lon * D2R), Math.cos(lon * D2R), 0];
  const north = [-Math.sin(lat * D2R) * Math.cos(lon * D2R), -Math.sin(lat * D2R) * Math.sin(lon * D2R), Math.cos(lat * D2R)];
  return { east, north, c };
}
let W = 1, H = 1, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
}
function project(lat, lon) {
  const B = basis(view.lat, view.lon), e = vec(lat, lon);
  const v = [dot(e, B.east), dot(e, B.north), dot(e, B.c)];
  const visible = v[2] > 1 / view.D + 0.02;
  const s = 0.5 * Math.min(W, H);
  const k = 1 / ((view.D - v[2]) * TANF);
  return { x: W / 2 + v[0] * k * s, y: H / 2 - v[1] * k * s, visible, facing: v[2] };
}
function flyTo(lat, lon, D) {
  D = D ?? Math.min(view.D, 2.3);
  if (reduced.matches) { view.lat = lat; view.lon = lon; view.D = D; return; }
  fly = { t0: performance.now(), dur: 1300, from: { ...view }, to: { lat, lon: view.lon + wrap(lon - view.lon), D } };
}

// input
const ptrs = new Map();
let lastPinch = 0;
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  fly = null; vel = { lat: 0, lon: 0 }; canvas.classList.add('drag');
});
canvas.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  const p = ptrs.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 1) {
    const k = (view.D - 1) * TANF / (0.5 * Math.min(W, H)) * R2D * 1.05;
    const dlat = dy * k, dlon = -dx * k / Math.max(Math.cos(view.lat * D2R), 0.25);
    view.lat = clamp(view.lat + dlat, -85, 85); view.lon = wrap(view.lon + dlon);
    vel = { lat: dlat, lon: dlon };
  } else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (lastPinch) zoomBy(lastPinch / d);
    lastPinch = d;
  }
});
const endPtr = e => { ptrs.delete(e.pointerId); lastPinch = 0; if (!ptrs.size) canvas.classList.remove('drag'); };
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { e.preventDefault(); fly = null; zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
canvas.addEventListener('dblclick', () => zoomBy(0.6));
function zoomBy(f) { view.D = clamp(1 + (view.D - 1) * f, 1.08, 5); }
$('zin').onclick = () => { fly = null; zoomBy(0.7); };
$('zout').onclick = () => { fly = null; zoomBy(1.4); };
$('home').onclick = () => flyTo(38.9, -77.04, 2.2);

// ------------------------------------------------------------------ game state
const STATS = [['a', 'Approval'], ['e', 'Economy'], ['s', 'Security'], ['d', 'World relations']];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const KIND = {
  storm: ['#7cc4ff', 'Disaster', '<path d="M4 9a6 6 0 1 1 6 6M10 3a6 6 0 0 1 6 6 6 6 0 0 1-6 6" />'],
  fire: ['#ff8a4c', 'Disaster', '<path d="M10 17c-3 0-5-2-5-5 0-4 5-5 4-9 3 2 6 5 6 9 0 3-2 5-5 5z" />'],
  power: ['#ffd166', 'Infrastructure', '<path d="M11 2L4 11h5l-1 7 7-9h-5z" />'],
  money: ['#6ee7a0', 'Economy', '<path d="M10 2v16M14 6c0-2-8-2-8 1s8 2 8 5-8 3-8 1" />'],
  people: ['#c4a6ff', 'At home', '<circle cx="7" cy="7" r="3"/><circle cx="14" cy="8" r="2.5"/><path d="M2 17c0-3 2-5 5-5s5 2 5 5M12 12c3 0 6 1 6 5" />'],
  diplomacy: ['#7cc4ff', 'Diplomacy', '<circle cx="10" cy="10" r="8"/><path d="M2 10h16M10 2c3 3 3 13 0 16M10 2c-3 3-3 13 0 16" />'],
  security: ['#ff6b6b', 'Security', '<path d="M10 2l7 3v5c0 4-3 7-7 8-4-1-7-4-7-8V5z" />'],
  science: ['#5eead4', 'Science', '<path d="M8 2v6l-5 8c-1 1 0 2 1 2h12c1 0 2-1 1-2l-5-8V2M7 2h6" />'],
  call: ['#ffb547', 'Phone call', '<path d="M4 3h3l2 4-2 1c1 2 3 4 5 5l1-2 4 2v3c0 1-1 2-2 2C8 18 2 12 2 5c0-1 1-2 2-2z" />'],
};
const icon = (k, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="${KIND[k][0]}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${KIND[k][2]}</svg>`;

let S = null; // saved state
const fresh = () => ({ v: 1, stats: { a: 55, e: 55, s: 55, d: 55 }, month: 0, term: 1, active: [], used: [], log: [], over: null, spawnIn: 2 });
const EV = id => window.EVENTS.find(e => e.id === id);
function evPlace(ev) {
  const c = CITIES.find(c => c.name === ev.city);
  if (c) return c;
  return { name: ev.city, country: ev.country || '', lat: ev.lat, lon: ev.lon, tz: ev.tz || seaZone(ev.lon) };
}
function save() {
  try { localStorage.setItem('globe-president', JSON.stringify(S)); } catch (e) {}
}
window.claude?.hot?.snapshot?.(() => S);

function renderStats() {
  $('statRows').innerHTML = STATS.map(([k, n]) => {
    const v = Math.round(S.stats[k]);
    const c = v < 25 ? 'var(--red)' : v < 45 ? 'var(--amber)' : k === 'a' ? '#fff' : 'var(--blue)';
    return `<div class="stat"><span>${n}</span><i><b style="width:${v}%;background:${c}"></b></i><span class="num">${v}</span></div>`;
  }).join('');
  const m = S.month, yr = Math.floor(m / 12) + 1 + (S.term - 1) * 4;
  $('dateTxt').textContent = `${MONTHS[m % 12]}, Year ${yr}`;
  $('termTxt').textContent = `Month ${m + 1} of 48${S.term > 1 ? ' · Term 2' : ''}`;
}

function spawn() {
  const pool = window.EVENTS.filter(e => !S.active.some(a => a.id === e.id) && !S.used.slice(-14).includes(e.id));
  if (!pool.length) return;
  const ev = pool[Math.floor(Math.random() * pool.length)];
  const life = 70 + Math.random() * 30;
  S.active.push({ id: ev.id, left: life, life });
  toast(`New: ${ev.title}`);
  renderAlerts(); save();
}

function renderAlerts() {
  const now = new Date();
  $('alerts').innerHTML = S.active.map(a => {
    const ev = EV(a.id), pl = evPlace(ev);
    return `<button class="alert panel" data-id="${a.id}"><span class="ic" style="background:${KIND[ev.kind][0]}22">${icon(ev.kind)}</span><b>${esc(ev.title)}</b><span>${esc(pl.name)} · ${timeIn(pl.tz, now)}</span><span class="timer"><i style="width:${(a.left / a.life) * 100}%"></i></span></button>`;
  }).join('');
  const mk = $('markers');
  const want = new Set(S.active.map(a => a.id));
  for (const el of [...mk.children]) if (!el.classList.contains('home') && !want.has(el.dataset.id)) el.remove();
  for (const a of S.active) {
    if (mk.querySelector(`[data-id="${a.id}"]`)) continue;
    const ev = EV(a.id);
    const b = document.createElement('button');
    b.className = 'marker'; b.dataset.id = a.id; b.style.color = KIND[ev.kind][0];
    b.setAttribute('aria-label', ev.title);
    b.innerHTML = `<span class="dot" style="background:${KIND[ev.kind][0]}33">${icon(ev.kind, 16)}</span><span class="lbl">${esc(evPlace(ev).name)}</span>`;
    mk.appendChild(b);
  }
}
$('alerts').addEventListener('click', e => { const b = e.target.closest('.alert'); if (b) openEvent(b.dataset.id); });
$('markers').addEventListener('click', e => { const b = e.target.closest('.marker'); if (b && b.dataset.id) openEvent(b.dataset.id); });

let openId = null;
function openEvent(id) {
  const ev = EV(id), pl = evPlace(ev), now = new Date();
  openId = id;
  flyTo(pl.lat, pl.lon, 2.6);
  const hr = hourIn(pl.tz, now), night = hr >= 22 || hr < 6;
  const st = sunState(pl.lat, pl.lon, subSolar(now));
  $('cardKick').innerHTML = `${icon(ev.kind)}<span style="color:${KIND[ev.kind][0]}">${KIND[ev.kind][1]}</span>`;
  $('cardTitle').textContent = ev.title;
  $('cardWhere').innerHTML = `${esc(pl.name)}${pl.country ? ', ' + esc(pl.country) : ''} · It’s <em>${timeIn(pl.tz, now)}</em> there (${st.toLowerCase()})${ev.kind === 'call' && night ? ' — <em style="color:var(--amber)">they’re probably asleep</em>' : ''}`;
  $('cardText').textContent = ev.text;
  $('choices').innerHTML = ev.choices.map((c, i) => `<button data-i="${i}">${esc(c.t)}</button>`).join('');
  $('card').classList.add('open');
  $('choices').querySelector('button')?.focus({ preventScroll: true });
}
function closeCard() { $('card').classList.remove('open'); openId = null; }
$('closeCard').onclick = closeCard;
addEventListener('keydown', e => { if (e.key === 'Escape') closeCard(); });

$('choices').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.cont) { closeCard(); return; }
  const ev = EV(openId), pl = evPlace(ev), c = ev.choices[+b.dataset.i];
  const hr = hourIn(pl.tz, new Date()), night = hr >= 22 || hr < 6;
  const out = c.night && night ? c.night : c;
  resolve(ev.id, out.fx, out.r);
});

function applyFx(fx) {
  for (const k in fx) S.stats[k] = clamp(S.stats[k] + fx[k], 0, 100);
  return Object.entries(fx).filter(([, v]) => v).map(([k, v]) =>
    `<span class="${v > 0 ? 'up' : 'down'}">${STATS.find(s => s[0] === k)[1]} ${v > 0 ? '+' : '−'}${Math.abs(v)}</span>`).join('');
}
function resolve(id, fx, text) {
  const chips = applyFx(fx);
  S.active = S.active.filter(a => a.id !== id);
  S.used.push(id);
  advance();
  $('cardText').textContent = text;
  $('choices').innerHTML = `<div class="fx">${chips || '<span>No change</span>'}</div><button class="btn primary" data-cont="1">Continue</button>`;
  $('choices').querySelector('.btn').focus({ preventScroll: true });
  renderAlerts(); renderStats(); save(); checkEnd();
}
function ignore(a) {
  const ev = EV(a.id);
  const key = { security: 's', money: 'e', diplomacy: 'd', call: 'd' }[ev.kind] || 'a';
  const fx = key === 'a' ? { a: -7 } : { a: -4, [key]: -4 };
  applyFx(fx);
  S.active = S.active.filter(x => x !== a);
  S.used.push(a.id);
  advance();
  toast(`You ignored “${ev.title}”. People noticed.`, true);
  if (openId === a.id) closeCard();
  renderAlerts(); renderStats(); save(); checkEnd();
}
function advance() {
  S.month++;
  // gentle drift back toward the middle
  for (const k in S.stats) S.stats[k] += (50 - S.stats[k]) * 0.02;
}
function checkEnd() {
  const st = S.stats;
  let end = null;
  if (st.a <= 8) end = ['Impeached', 'Your approval collapsed and Congress removed you from office.'];
  else if (st.e <= 0) end = ['Economic collapse', 'The economy crashed into a depression on your watch.'];
  else if (st.s <= 0) end = ['National crisis', 'Security fell apart. You resigned in disgrace.'];
  else if (st.d <= 0) end = ['Isolated', 'Every ally has cut ties. Your presidency is over.'];
  else if (S.month >= 48) {
    if (S.term === 1 && st.a >= 50) end = ['Re-elected!', `You won a second term with ${Math.round(st.a)}% approval.`, 'term2'];
    else if (S.term === 1) end = ['Voted out', `With ${Math.round(st.a)}% approval, voters picked someone else.`];
    else end = ['Legacy secured', `You served two full terms. Final approval: ${Math.round(st.a)}%.`];
  }
  if (!end) return;
  S.over = end; save();
  closeCard();
  $('endTitle').textContent = end[0];
  $('endText').textContent = end[1];
  $('endBtns').innerHTML = (end[2] ? '<button class="btn primary" id="t2">Serve a second term</button>' : '') + '<button class="btn" id="again">New game</button>';
  $('end').classList.add('open');
  $('again').onclick = () => { S = fresh(); $('end').classList.remove('open'); startGame(); };
  if (end[2]) $('t2').onclick = () => { S.term = 2; S.month = 0; S.over = null; S.active = []; $('end').classList.remove('open'); startGame(); };
}

let toastT;
function toast(msg, bad) {
  const t = $('toast'); t.textContent = msg; t.style.borderColor = bad ? 'rgba(255,107,107,.6)' : '';
  t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200);
}

// ------------------------------------------------------------------ loop
let running = false, last = performance.now(), lastHud = 0, t0 = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1); last = now;
  if (fly) {
    const k = clamp((now - fly.t0) / fly.dur, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    view.lat = fly.from.lat + (fly.to.lat - fly.from.lat) * e;
    view.lon = wrap(fly.from.lon + (fly.to.lon - fly.from.lon) * e);
    view.D = fly.from.D + (fly.to.D - fly.from.D) * e;
    if (k >= 1) fly = null;
  } else if (!ptrs.size && (Math.abs(vel.lat) + Math.abs(vel.lon) > 0.001)) {
    view.lat = clamp(view.lat + vel.lat, -85, 85); view.lon = wrap(view.lon + vel.lon);
    const f = reduced.matches ? 0 : Math.pow(0.0025, dt);
    vel.lat *= f; vel.lon *= f;
  }
  const date = new Date();
  const sun = subSolar(date);
  draw(date, sun, now);
  placeMarkers();
  if (running && !S.over && !document.hidden) {
    const paused = !!openId;
    if (!paused) {
      for (const a of [...S.active]) { a.left -= dt; if (a.left <= 0) ignore(a); }
      S.spawnIn -= dt;
      if (S.spawnIn <= 0 && !S.over) { if (S.active.length < 3) spawn(); S.spawnIn = 14 + Math.random() * 8; }
    }
  }
  if (now - lastHud > 250) { lastHud = now; hud(date, sun); }
  requestAnimationFrame(frame);
}
function draw(date, sun, now) {
  if (canvas.width !== Math.round(canvas.clientWidth * DPR)) resize();
  gl.viewport(0, 0, canvas.width, canvas.height);
  const B = basis(view.lat, view.lon);
  gl.uniform2f(U.uRes, canvas.width, canvas.height);
  gl.uniformMatrix3fv(U.uM, false, new Float32Array([...B.east, ...B.north, ...B.c]));
  gl.uniform1f(U.uD, view.D);
  gl.uniform1f(U.uTanF, TANF);
  gl.uniform1f(U.uTime, (now - t0) / 1000 + date.getTime() / 1000 % 100000);
  gl.uniform3fv(U.uSun, vec(sun.lat, sun.lon));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function placeMarkers() {
  for (const el of $('markers').children) {
    let lat, lon;
    if (el.classList.contains('home')) { lat = 38.9; lon = -77.04; }
    else { const p = evPlace(EV(el.dataset.id)); lat = p.lat; lon = p.lon; }
    const p = project(lat, lon);
    el.style.transform = `translate(${p.x}px,${p.y}px)`;
    el.style.opacity = p.visible ? 1 : 0;
    el.style.pointerEvents = p.visible ? 'auto' : 'none';
    el.tabIndex = p.visible ? 0 : -1;
  }
}
function hud(date, sun) {
  const d = describe(view.lat, view.lon);
  $('lookPlace').textContent = d.place;
  $('lookTime').textContent = timeIn(d.tz, date);
  const st = sunState(view.lat, view.lon, sun);
  $('lookSub').innerHTML = `<em>${st}</em> · ${esc(zoneName(d.tz, date))} · ${fmt(d.tz, { weekday: 'short' }).format(date)}`;
  if (running) {
    for (const el of $('alerts').children) {
      const a = S.active.find(x => x.id === el.dataset.id);
      if (a) el.querySelector('.timer i').style.width = (a.left / a.life * 100) + '%';
    }
  }
}

function startGame() {
  running = true;
  document.body.classList.add('playing');
  if (!S.over) { renderStats(); renderAlerts(); }
  if (!$('markers').querySelector('.home')) {
    const h = document.createElement('button');
    h.className = 'marker home'; h.setAttribute('aria-label', 'Washington, D.C.');
    h.innerHTML = '<span class="dot"></span><span class="lbl">Washington, D.C.</span>';
    h.onclick = () => flyTo(38.9, -77.04, 2.2);
    $('markers').prepend(h);
  }
  flyTo(36, -88, 2.6);
  save();
}

// ------------------------------------------------------------------ loading
async function fetchWithProgress(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  const reader = res.body.getReader(), chunks = [];
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); onBytes(value.length); }
  return new Blob(chunks);
}
async function boot() {
  if (!gl) { $('loadTxt').textContent = 'This browser can’t show the 3D globe (WebGL 2 is needed).'; return false; }
  try {
    resize(); addEventListener('resize', resize);
    initGL();
    const files = [['assets/earth_day.jpg', 'uDay', 0, 503], ['assets/earth_night.jpg', 'uNight', 1, 260], ['assets/earth_clouds.jpg', 'uCloud', 2, 583], ['assets/land.png', null, 3, 17]];
    const total = files.reduce((s, f) => s + f[3] * 1024, 0) + 30000;
    let got = 0;
    const tick = n => { got += n; $('bar').firstElementChild.style.width = Math.min(100, got / total * 100) + '%'; $('loadTxt').textContent = `Loading the planet… ${(got / 1048576).toFixed(1)} MB`; };
    const citiesP = fetch('cities.json').then(r => r.json());
    const blobs = await Promise.all(files.map(f => fetchWithProgress(f[0], tick)));
    CITIES = (await citiesP).map(([name, country, lat, lon, tz, pop]) => ({ name, country, lat, lon, tz, pop }));
    const imgs = await Promise.all(blobs.map(b => createImageBitmap(b, { imageOrientation: 'none' })));
    files.forEach((f, i) => { if (f[1]) { texs[f[1]] = makeTex(imgs[i], f[2]); gl.uniform1i(U[f[1]], f[2]); } });
    const c = document.createElement('canvas'); c.width = 1440; c.height = 720;
    const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(imgs[3], 0, 0, 1440, 720);
    landPx = cx.getImageData(0, 0, 1440, 720).data;
  } catch (err) {
    $('loadTxt').textContent = 'Something went wrong loading the globe: ' + err.message;
    return false;
  }
  $('bar').firstElementChild.style.width = '100%';
  $('loadTxt').textContent = 'Ready. The sun is where it really is right now.';
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('globe-president') || 'null'); } catch (e) {}
  const hot = window.claude?.hot?.data;
  if (hot && hot.v === 1) saved = hot;
  const btns = [];
  if (saved && saved.v === 1 && !saved.over && (saved.month > 0 || saved.active.length)) btns.push('<button class="btn primary" id="cont">Continue term</button>');
  btns.push(`<button class="btn ${btns.length ? '' : 'primary'}" id="oath">Take the oath</button>`);
  $('startBtns').innerHTML = btns.join('');
  $('oath').onclick = () => { S = fresh(); $('start').classList.remove('open'); startGame(); };
  if ($('cont')) $('cont').onclick = () => { S = saved; $('start').classList.remove('open'); startGame(); };
  $('startBtns').querySelector('button').focus();
  return true;
}
requestAnimationFrame(t => { last = t; });
boot().then(ok => { if (ok) requestAnimationFrame(frame); });
}
