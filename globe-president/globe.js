// Globe renderer: a full-screen WebGL 2 shader that ray-traces a unit sphere.
// Exposes window.Globe. Coordinates are degrees; earth frame x→(0°,0°), y→(0°,90°E), z→north pole.
{
'use strict';
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = l => ((l + 540) % 360) - 180;
const vec = (lat, lon) => [Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform mat3 uM; uniform float uD, uTanF, uTime, uDetail, uBorderA, uStateA, uOverA;
uniform vec3 uSun;
uniform sampler2D uDay, uNight, uCloud, uBorders, uPal, uSPal;
uniform highp usampler2D uIds;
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
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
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
    float water = smoothstep(.02, .08, dayRaw.b - dayRaw.r);
    vec3 day = pow(dayRaw, vec3(2.2));
    if (uDetail > 0.) {
      float dn = (vnoise(e * 900.) - .5) * .45 + (vnoise(e * 2600.) - .5) * .3 + (vnoise(e * 7000.) - .5) * .18;
      day *= 1. + dn * uDetail * (1. - water);
    }
    vec3 nl = pow(tex(uNight, uv).rgb, vec3(2.2));
    float cl = tex(uCloud, vec2(uv.x - uTime * .00035, uv.y)).r;
    float mu = dot(e, uSun);
    float dayf = smoothstep(-.1, .1, mu);
    float lam = max(mu, 0.);
    vec3 sunC = mix(vec3(1., .62, .42), vec3(1.), smoothstep(0., .15, mu));
    vec3 surf = day * lam * 1.7 * sunC;
    vec3 hv = normalize(sunV - rd);
    surf += pow(max(dot(n, hv), 0.), 70.) * water * (1. - cl) * smoothstep(0., .1, mu) * vec3(1., .88, .7) * .55;
    vec3 cloudC = vec3(1.) * lam * 1.55 * sunC + vec3(.012, .016, .03);
    surf = mix(surf, cloudC, cl * .92);
    surf += nl * 2.6 * (1. - dayf) * (1. - cl * .75);
    surf += vec3(.6, .25, .08) * exp(-pow(mu / .05, 2.)) * .025;
    // overlays: country / state tint and borders
    uvec4 id = texture(uIds, uv);
    float lightK = mix(.22, 1., dayf);
    vec4 pc = texelFetch(uPal, ivec2(int(id.r), 0), 0);
    vec4 ps = texelFetch(uSPal, ivec2(int(id.g), 0), 0);
    float veil = 1. - cl * .55;
    surf = mix(surf, pow(pc.rgb, vec3(2.2)) * lightK * 1.1, pc.a * uOverA * veil);
    surf = mix(surf, pow(ps.rgb, vec3(2.2)) * mix(.35, 1., dayf) * 1.15, ps.a * veil);
    vec2 bl = tex(uBorders, uv).rg;
    surf = mix(surf, vec3(mix(.18, .85, dayf)), bl.r * uBorderA * .75 * veil);
    surf = mix(surf, vec3(mix(.15, .8, dayf)), bl.g * uStateA * .6 * veil);
    float rim = pow(1. - max(dot(n, -rd), 0.), 3.);
    surf = mix(surf, vec3(.3, .55, 1.) * smoothstep(-.25, .4, mu), rim * .55);
    col = surf;
  }
  col = 1. - exp(-col * 1.25);
  o = vec4(pow(col, vec3(1. / 2.2)), 1.);
}`;

const G = window.Globe = {
  view: { lat: 30, lon: -90, D: 3.2 },
  tanF: Math.tan(20 * D2R),
  W: 1, H: 1, DPR: 1,
  borders: 0, states: 0, overlay: 0, // 0..1 strengths, animated toward targets
  target: { borders: 0, states: 0, overlay: 0 },
  onTap: null, onDrag: null,
  minD: 1.15, maxD: 5,
};
let gl, prog, U = {}, canvas, fly = null, vel = { lat: 0, lon: 0 };
let palTex, spalTex, pal = new Uint8Array(256 * 4), spal = new Uint8Array(64 * 4);
let idPx = null, idW = 0, idH = 0;

G.init = function (cv) {
  canvas = cv;
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return false;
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
  for (const k of ['uRes', 'uM', 'uD', 'uTanF', 'uTime', 'uSun', 'uDetail', 'uBorderA', 'uStateA', 'uOverA',
    'uDay', 'uNight', 'uCloud', 'uBorders', 'uIds', 'uPal', 'uSPal']) U[k] = gl.getUniformLocation(prog, k);
  palTex = dataTex(pal, 256, 5, 'uPal');
  spalTex = dataTex(spal, 64, 6, 'uSPal');
  resize();
  addEventListener('resize', resize);
  bindInput();
  return true;
};
G.maxTexture = () => gl.getParameter(gl.MAX_TEXTURE_SIZE);

function dataTex(arr, w, unit, name) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, arr);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.uniform1i(U[name], unit);
  return t;
}
G.setPalette = function (colors) { // colors: array index → [r,g,b,a] (0..255)
  pal.fill(0);
  colors.forEach((c, i) => { if (c && i < 256) pal.set(c, i * 4); });
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, palTex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, pal);
};
G.setStatePalette = function (colors) {
  spal.fill(0);
  colors.forEach((c, i) => { if (c && i < 64) spal.set(c, i * 4); });
  gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, spalTex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 1, gl.RGBA, gl.UNSIGNED_BYTE, spal);
};

G.setTexture = function (name, img, unit) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  gl.uniform1i(U[name], unit);
};
// ids: canvas ImageData (RGBA). Uploaded as an integer texture so lookups are exact.
G.setIds = function (data, w, h) {
  idPx = data; idW = w; idH = h;
  const rg = new Uint8Array(w * h * 2);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 2) { rg[j] = data[i]; rg[j + 1] = data[i + 1]; }
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE4);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8UI, w, h, 0, gl.RG_INTEGER, gl.UNSIGNED_BYTE, rg);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U.uIds, 4);
};
G.idsAt = function (lat, lon) {
  if (!idPx) return [0, 0];
  const x = clamp(Math.floor((wrap(lon) + 180) / 360 * idW), 0, idW - 1);
  const y = clamp(Math.floor((90 - lat) / 180 * idH), 0, idH - 1);
  const i = (y * idW + x) * 4;
  return [idPx[i], idPx[i + 1]];
};

function resize() {
  G.DPR = Math.min(window.devicePixelRatio || 1, 2);
  G.W = canvas.clientWidth; G.H = canvas.clientHeight;
  canvas.width = Math.round(G.W * G.DPR); canvas.height = Math.round(G.H * G.DPR);
}
function basis(lat, lon) {
  const c = vec(lat, lon);
  const east = [-Math.sin(lon * D2R), Math.cos(lon * D2R), 0];
  const north = [-Math.sin(lat * D2R) * Math.cos(lon * D2R), -Math.sin(lat * D2R) * Math.sin(lon * D2R), Math.cos(lat * D2R)];
  return { east, north, c };
}
G.project = function (lat, lon) {
  const v0 = G.view, B = basis(v0.lat, v0.lon), e = vec(lat, lon);
  const v = [dot(e, B.east), dot(e, B.north), dot(e, B.c)];
  const s = 0.5 * Math.min(G.W, G.H), k = 1 / ((v0.D - v[2]) * G.tanF);
  return { x: G.W / 2 + v[0] * k * s, y: G.H / 2 - v[1] * k * s, visible: v[2] > 1 / v0.D + 0.01 };
};
G.pick = function (x, y) {
  const s = 0.5 * Math.min(G.W, G.H);
  const q = [(x - G.W / 2) / s * G.tanF, -(y - G.H / 2) / s * G.tanF, -1];
  const l = Math.hypot(...q); const rd = q.map(v => v / l);
  const ro = [0, 0, G.view.D];
  const b = dot(ro, rd), h = b * b - (dot(ro, ro) - 1);
  if (h < 0) return null;
  const t = -b - Math.sqrt(h);
  const n = [ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t];
  const B = basis(G.view.lat, G.view.lon);
  const e = [0, 1, 2].map(i => n[0] * B.east[i] + n[1] * B.north[i] + n[2] * B.c[i]);
  return { lat: Math.asin(clamp(e[2], -1, 1)) * R2D, lon: Math.atan2(e[1], e[0]) * R2D };
};
G.flyTo = function (lat, lon, D, dur = 1300) {
  const v = G.view;
  D = D ?? Math.min(v.D, 2.6);
  vel = { lat: 0, lon: 0 };
  if (reduced.matches) { v.lat = lat; v.lon = lon; v.D = D; fly = null; return; }
  fly = { t0: performance.now(), dur, from: { ...v }, to: { lat: clamp(lat, -85, 85), lon: v.lon + wrap(lon - v.lon), D } };
};
G.follow = null; // {lat, lon} to keep centred (Air Force One)
G.isFlying = () => !!fly;
function zoomBy(f) { G.view.D = clamp(1 + (G.view.D - 1) * f, G.minD, G.maxD); }
G.zoomBy = f => { fly = null; zoomBy(f); };

const ptrs = new Map();
let lastPinch = 0, downAt = null, moved = 0;
function bindInput() {
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; }
    vel = { lat: 0, lon: 0 }; canvas.classList.add('drag');
  });
  canvas.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const p = ptrs.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 6) { fly = null; G.follow = null; }
    const v = G.view;
    if (ptrs.size === 1 && moved > 6) {
      const k = (v.D - 1) * G.tanF / (0.5 * Math.min(G.W, G.H)) * R2D * 1.05;
      const dlat = dy * k, dlon = -dx * k / Math.max(Math.cos(v.lat * D2R), 0.25);
      v.lat = clamp(v.lat + dlat, -85, 85); v.lon = wrap(v.lon + dlon);
      vel = { lat: dlat, lon: dlon };
      G.onDrag && G.onDrag();
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastPinch) zoomBy(lastPinch / d);
      lastPinch = d; moved = 99;
    }
  });
  const end = e => {
    const tap = ptrs.size === 1 && moved <= 6 && downAt && performance.now() - downAt.t < 500;
    ptrs.delete(e.pointerId); lastPinch = 0;
    if (!ptrs.size) canvas.classList.remove('drag');
    if (tap && e.type === 'pointerup' && G.onTap) G.onTap(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', e => { e.preventDefault(); fly = null; zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
}

G.step = function (now, dt) {
  const v = G.view;
  if (fly) {
    const k = clamp((now - fly.t0) / fly.dur, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    v.lat = fly.from.lat + (fly.to.lat - fly.from.lat) * e;
    v.lon = wrap(fly.from.lon + (fly.to.lon - fly.from.lon) * e);
    v.D = fly.from.D + (fly.to.D - fly.from.D) * e;
    if (k >= 1) fly = null;
  } else if (G.follow && !ptrs.size) {
    const f = 1 - Math.pow(0.05, dt);
    v.lat += (clamp(G.follow.lat, -85, 85) - v.lat) * f;
    v.lon = wrap(v.lon + wrap(G.follow.lon - v.lon) * f);
  } else if (!ptrs.size && Math.abs(vel.lat) + Math.abs(vel.lon) > 0.001) {
    v.lat = clamp(v.lat + vel.lat, -85, 85); v.lon = wrap(v.lon + vel.lon);
    const f = reduced.matches ? 0 : Math.pow(0.0025, dt);
    vel.lat *= f; vel.lon *= f;
  }
  for (const k of ['borders', 'states', 'overlay']) G[k] += (G.target[k] - G[k]) * (1 - Math.pow(0.002, dt));
};

G.render = function (date, sunLat, sunLon, seconds) {
  if (canvas.width !== Math.round(canvas.clientWidth * G.DPR)) resize();
  gl.viewport(0, 0, canvas.width, canvas.height);
  const v = G.view, B = basis(v.lat, v.lon);
  gl.uniform2f(U.uRes, canvas.width, canvas.height);
  gl.uniformMatrix3fv(U.uM, false, new Float32Array([...B.east, ...B.north, ...B.c]));
  gl.uniform1f(U.uD, v.D);
  gl.uniform1f(U.uTanF, G.tanF);
  gl.uniform1f(U.uTime, seconds);
  gl.uniform1f(U.uDetail, clamp((2.4 - v.D) / 1.0, 0, 1));
  gl.uniform1f(U.uBorderA, G.borders);
  gl.uniform1f(U.uStateA, G.states);
  gl.uniform1f(U.uOverA, G.overlay);
  gl.uniform3fv(U.uSun, vec(sunLat, sunLon));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

// great-circle helpers for Air Force One
G.slerp = function (a, b, t) {
  const p = vec(a[0], a[1]), q = vec(b[0], b[1]);
  const w = Math.acos(clamp(dot(p, q), -1, 1));
  if (w < 1e-6) return [a[0], a[1]];
  const s1 = Math.sin((1 - t) * w) / Math.sin(w), s2 = Math.sin(t * w) / Math.sin(w);
  const r = [p[0] * s1 + q[0] * s2, p[1] * s1 + q[1] * s2, p[2] * s1 + q[2] * s2];
  return [Math.asin(clamp(r[2], -1, 1)) * R2D, Math.atan2(r[1], r[0]) * R2D];
};
G.km = (a, b) => Math.acos(clamp(dot(vec(a[0], a[1]), vec(b[0], b[1])), -1, 1)) * 6371;
G.vec = vec; G.wrap = wrap; G.clamp = clamp;
}
