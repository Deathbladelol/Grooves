// ================= smooth camera =================
// The game is drawn to its own canvas as before (camX/camY stay whole numbers, so every layer lines up). This step then shows that
// picture through WebGL and adds the missing fraction of a unit, so the world glides and the hero no longer shakes against it.
// Same distance and same flat view as before: no zoom, no tilt, no blur. Look only: nothing here moves a thing in the world.
// Settings > Smooth camera turns it off (SET.smoothcam). Without WebGL, and inside the house, the old camera is used.
var CAM = { gl: null, cv: null, was: null, x: 0, y: 0, mx: 0, my: 0, lx: 0, ly: 0, vlx: 0, vly: 0, ox: 0, oy: 0, px: null, py: null, last: 0, danger: 0, sh: 0, sx: 0, sy: 0, fw: 1, fh: 1 };
function camActive() { return typeof CAM !== 'undefined' && !!CAM && !!CAM.gl && SET.smoothcam !== false && !(G && G.home); }
const camCalm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// how much of the world is on screen in the middle of the picture, in world units
function camVW() { return camActive() ? CAM.fw / SC : VW; }
function camVH() { return camActive() ? CAM.fh / SC : VH; }
// world <-> screen (css pixels inside the frame)
function camS2W(cx, cy) { return camActive() ? [CAM.x + CAM.sx + (cx / CAM.fw - .5) * camVW(), CAM.y + CAM.sy + (cy / CAM.fh - .5) * camVH()] : [camX + cx / SC, camY + cy / SC]; }
function camW2S(x, y) { return camActive() ? [((x - CAM.x - CAM.sx) / camVW() + .5) * CAM.fw, ((y - CAM.y - CAM.sy) / camVH() + .5) * CAM.fh] : [(x - camX) * SC, (y - camY) * SC]; }
// a spring that never overshoots: [value, speed]
function camSpring(v, s, to, w, dt) { const e = Math.exp(-w * dt), d = v - to, t = (s + w * d) * dt; return [to + (d + t) * e, (s - w * t) * e]; }
// Sprites sit on a grid, the camera does not, so the hero would tremble by half a pixel. He is drawn once on the grid, on a small
// canvas of his own, and that picture is put down at his exact spot. Only on fast machines (RS 4); the world is not touched.
let camHC = null;
function camHero(p, draw) {
  if (!camActive() || RS < 4 || Object.prototype.hasOwnProperty.call(ctx, SHNO[0])) return draw(); // SHNO: the shadow pass
  const x = p.x, y = p.y, ix = Math.round(x), iy = Math.round(y), S2 = 128 * RS; if (!camHC) camHC = document.createElement('canvas').getContext('2d');
  const h = camHC; if (h.canvas.width !== S2) h.canvas.width = h.canvas.height = S2; h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, S2, S2); h.imageSmoothingEnabled = false;
  const own = Object.prototype.hasOwnProperty.call(ctx, 'drawImage') ? ctx.drawImage : null, M0 = ctx.getTransform(), hx = Math.round(M0.a * ix + M0.e) - S2 / 2, hy = Math.round(M0.d * iy + M0.f) - S2 * .6 | 0, dx = (x - ix) * M0.a, dy = (y - iy) * M0.d;
  ctx.save(); ctx.translate(x - ix, y - iy); p.x = ix; p.y = iy;
  ctx.drawImage = function () { const m = ctx.getTransform(); h.setTransform(m.a, m.b, m.c, m.d, m.e - dx - hx, m.f - dy - hy); h.globalAlpha = ctx.globalAlpha; h.globalCompositeOperation = ctx.globalCompositeOperation; h.drawImage.apply(h, arguments); llAdd(arguments[0], arguments); };
  try { draw(); } finally { p.x = x; p.y = y; if (own) ctx.drawImage = own; else delete ctx.drawImage; ctx.restore(); }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; CanvasRenderingContext2D.prototype.drawImage.call(ctx, h.canvas, hx + dx, hy + dy); ctx.restore();
}
// inside the house (and without WebGL) the old picture is shown; swap when that changes
function camSync() { const on = camActive(); if (on === CAM.was) return; CAM.was = on; fit(); CAM.px = null; if (CAM.cv) CAM.cv.style.display = on ? 'block' : 'none'; cv.style.visibility = on ? 'hidden' : ''; }
// the old render asks this for camX/camY. Returns false when the old camera should be used
function camAim(fc, cave, MAXX, MAXY) {
  if (!camActive()) return false;
  const now = performance.now(), dt = Math.min(.05, Math.max(0, (now - CAM.last) / 1000)); CAM.last = now;
  const p = G.p, tour = !!TOURCAM, build = !!G.build && !tour, live = running && !paused;
  let fx = fc.x, fy = fc.y - (tour || build ? 0 : 6);
  // someone jumped (a new day, a ladder, build mode): glide there if it is close, cut if it is far
  if (CAM.px == null) { CAM.ox = CAM.oy = CAM.lx = CAM.ly = CAM.vlx = CAM.vly = 0; }
  else { const jx = fx - CAM.px, jy = fy - CAM.py, d = Math.hypot(jx, jy); if (d > 14) { if (d < 220 && CAM.layer === p.layer) { CAM.ox -= jx; CAM.oy -= jy; } else CAM.ox = CAM.oy = 0; CAM.mx = CAM.my = 0; }
    else if (live && dt > 0) { const q = 1 - Math.exp(-dt * 9); CAM.mx = (CAM.mx || 0) + (jx / dt - (CAM.mx || 0)) * q; CAM.my = (CAM.my || 0) + (jy / dt - (CAM.my || 0)) * q; } }
  CAM.px = fx; CAM.py = fy; CAM.layer = p.layer; { const q = Math.exp(-dt * 5); CAM.ox *= q; CAM.oy *= q; }
  // danger: 0 calm, 1 fighting. Comes quickly, leaves slowly; he looks ahead less then, so the fight stays in the middle
  let near = 0; if (live) for (const z of G.zs) if (z.layer === p.layer && z.hp > 0 && !z.under && Math.hypot(z.x - p.x, z.y - p.y) < (z.boss ? 420 : 120)) near += z.boss ? 3 : 1;
  const want = near ? Math.min(1, .55 + near * .15) : G.phase === 'night' && !cave ? .55 : 0;
  CAM.danger += (want - CAM.danger) * (1 - Math.exp(-dt * (want > CAM.danger ? 2.2 : .45)));
  // look ahead where he walks (not where the mouse points)
  const sp = Math.hypot(CAM.mx || 0, CAM.my || 0), ahead = tour || build || cave ? 0 : (p.boat ? 30 : 15) * Math.min(1, sp / 45) * (1 - .55 * CAM.danger), tx = sp > 4 ? CAM.mx / sp * ahead : 0, ty = sp > 4 ? CAM.my / sp * ahead * .7 : 0;
  [CAM.lx, CAM.vlx] = camSpring(CAM.lx, CAM.vlx, tx, 2.6, dt); [CAM.ly, CAM.vly] = camSpring(CAM.ly, CAM.vly, ty, 2.6, dt);
  // shake: a soft wobble that dies out, instead of a random jump every frame
  if (live && G.shake > 0 && SET.shake) { CAM.sh = Math.max(CAM.sh, Math.min(1, G.shake * 4)); }
  CAM.sh *= Math.exp(-dt * 7);
  const t = now / 1000, am = SET.shake && !camCalm() ? CAM.sh * 1.8 : 0; CAM.sx = (Math.sin(t * 61) + Math.sin(t * 37 + 2)) * .5 * am; CAM.sy = (Math.sin(t * 53 + 1) + Math.sin(t * 43)) * .5 * am;
  // where the middle of the screen is
  let X = fx + CAM.ox + CAM.lx, Y = fy + CAM.oy + CAM.ly; const w2 = camVW() / 2, h2 = camVH() / 2;
  X = w2 * 2 > MAXX ? MAXX / 2 : Math.max(w2, Math.min(MAXX - w2, X)); Y = h2 * 2 > MAXY ? MAXY / 2 : Math.max(h2, Math.min(MAXY - h2, Y));
  CAM.x = X; CAM.y = Y;
  camX = Math.floor(X - VW / 2); camY = Math.floor(Y - VH / 2);
  if (mouse.cx != null) { const [mx, my] = camS2W(mouse.cx, mouse.cy); mouse.x = mx - camX; mouse.y = my - camY; } // the pointer stays put on the screen while the world glides under it
  return true;
}
// show the finished picture
function camShow() {
  if (!camActive()) return; const gl = CAM.gl, u = CAM.u, d = Math.min(2, devicePixelRatio || 1), w = Math.round(CAM.fw * d), h = Math.round(CAM.fh * d);
  if (CAM.cv.width !== w || CAM.cv.height !== h) { CAM.cv.width = w; CAM.cv.height = h; } gl.viewport(0, 0, w, h);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.uniform2f(u.res, w, h); gl.uniform2f(u.view, camVW(), camVH()); gl.uniform2f(u.mid, CAM.x + CAM.sx - camX, CAM.y + CAM.sy - camY); gl.uniform2f(u.size, VW, VH); gl.uniform1f(u.rs, RS); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
{
  const c = document.createElement('canvas'); c.id = 'camgl'; c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;display:none'; cv.after(c);
  const gl = c.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    try {
      const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
      gl.attachShader(P, sh(gl.FRAGMENT_SHADER, `precision highp float;
uniform sampler2D t; uniform vec2 res,view,mid,size; uniform float rs;
// only the thin line between two art pixels is blended, so they stay crisp
vec3 px(vec2 w,vec2 fw){ vec2 q=w*rs, i=floor(q-.5)+.5, f=q-i; f=clamp((f-.5)/max(fw,vec2(1e-4))+.5,0.,1.); return texture2D(t,(i+f)/(size*rs)).rgb; }
void main(){
  vec2 n=vec2(gl_FragCoord.x/res.x,1.-gl_FragCoord.y/res.y)-.5;
  gl_FragColor=vec4(px(mid+n*view,min(view/res*rs,vec2(1.))),1.);
}`));
      gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P)); gl.useProgram(P);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const U = k => gl.getUniformLocation(P, k); CAM.u = { res: U('res'), view: U('view'), mid: U('mid'), size: U('size'), rs: U('rs') }; CAM.gl = gl; CAM.cv = c;
      c.addEventListener('webglcontextlost', () => { CAM.gl = null; }); // the old camera takes over
    } catch (e) { console.warn('camera: old camera used,', e.message); }
  }
}
function camSet(on) { SET.smoothcam = on; saveSet(); fit(); }
setTimeout(() => { // Settings: on or off
  const f = $('s_shake'); if (!f) return;
  f.closest('label').before(el('label', { class: 'chk', html: '<input type="checkbox" id="s_cam"> Smooth camera' }));
  const b = $('s_cam'); b.checked = SET.smoothcam !== false; b.onchange = e => camSet(e.target.checked);
}, 0);
XT.cam = { CAM, set: camSet, w2s: camW2S, s2w: camS2W };
