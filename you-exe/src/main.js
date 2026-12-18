import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Room, P } from './room.js';
import { Screen, makePerson } from './screen.js';
import { Audio as Sound } from './audio.js';
import { Game, NIGHTS } from './game.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const room = new Room(renderer);
const screen = new Screen(renderer);
room.screen.material = screen.material;
const pmrem = new THREE.PMREMGenerator(renderer);
room.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
room.scene.environmentIntensity = 0.06;

// ---------------------------------------------------------------- camera
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.02, 30);
const SEAT = P(0.04, -0.62, 1.22), LEAN = P(0.02, -0.32, 1.14);
const view = { yaw: 0, pitch: -0.16, lean: 0, leanTarget: 0, cine: null };
camera.position.copy(SEAT);

// ---------------------------------------------------------------- post
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(room.scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.4, 1.0);
composer.addPass(bloom);
const grain = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 1.0 }, uPix: { value: 0 }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uPix; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 uv = vUv;
      if (uPix > 0.0) { vec2 cells = uRes / uPix; uv = (floor(uv*cells)+0.5)/cells; }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      float v = smoothstep(1.05, 0.35, length(vUv-0.5)*1.25); c *= mix(1.0, v, uVig);
      c += (h(vUv*uRes + uTime*60.0) - 0.5) * 0.018;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
composer.addPass(grain);
composer.addPass(new OutputPass());

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  grain.uniforms.uRes.value.set(innerWidth, innerHeight);
}
addEventListener('resize', resize); resize();

// ---------------------------------------------------------------- ui
const ui = {
  phoneMsgs: [],
  subtitle(text, sec = 4) { const el = $('subtitle'); el.textContent = text; el.classList.add('on'); clearTimeout(this._st); this._st = setTimeout(() => el.classList.remove('on'), sec * 1000); },
  fade(on) { $('fade').classList.toggle('on', on); },
  card(title, text, buttons) {
    document.exitPointerLock?.();
    $('card').hidden = false; $('card-title').textContent = title; $('card-text').textContent = text || '';
    const menu = $('card-menu'); menu.innerHTML = '';
    for (const [label, fn] of buttons) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => { $('card').hidden = true; fn(); }; menu.appendChild(b); }
    menu.querySelector('button')?.focus();
  },
};

// ---------------------------------------------------------------- app
const audio = new Sound();
const app = {
  room, screen, audio, ui, playing: false,
  save(data) { try { const prev = JSON.parse(localStorage.getItem('youexe') || '{}'); localStorage.setItem('youexe', JSON.stringify({ ...prev, ...data, best: Math.max(prev.best || 1, data.night || 1) })); } catch {} },
  load() { try { return JSON.parse(localStorage.getItem('youexe') || '{}'); } catch { return {}; } },
  feed: false,
  setFeed(on) { this.feed = on; },
  openPhone() {
    document.exitPointerLock?.();
    const box = $('phone-msgs'); box.innerHTML = '';
    for (const m of ui.phoneMsgs.slice(-5)) { const d = document.createElement('div'); d.className = 'msg' + (m.bad ? ' bad' : ''); const b = document.createElement('b'); b.textContent = m.from; d.append(b, m.text); box.appendChild(d); }
    if (!ui.phoneMsgs.length) box.innerHTML = '<div class="msg"><b>No new messages</b>It\'s late.</div>';
    $('phone-time').textContent = room.phoneClock || '11:00';
    $('phone').hidden = false; this.phoneOpen = true; game.onPhoneOpened();
    $('phone-close').focus();
  },
  closePhone() { $('phone').hidden = true; this.phoneOpen = false; lock(); },
  confirmUnplug() {
    ui.card('Switch it off?', "He'll be alone in the dark.", [['Switch it off', () => this.ending('unplug')], ['Keep playing', () => lock()]]);
  },
  blackout(after) { ui.fade(true); audio.setSilence(true); setTimeout(() => { audio.setSilence(false); after(); }, 2500); },
  nightComplete(n, text) {
    this.playing = false; ui.fade(true);
    this.save({ night: Math.min(5, n + 1) });
    setTimeout(() => ui.card(`NIGHT ${n} COMPLETE`, text, [[`Night ${n + 1}`, () => startNight(n + 1)], ['Title screen', showTitle]]), 1400);
  },
  ending(kind) {
    this.playing = false;
    if (kind === 'taken') {
      ui.fade(true);
      setTimeout(() => ui.card("HE'S GONE.", 'Your save file is empty.\nYour chair creaked. You don\'t remember leaning back.', [['Try the night again', () => startNight(game.night)], ['Title screen', showTitle]]), 1500);
    }
    if (kind === 'unplug') {
      room.setPower(false); screen.material.uniforms.uPower.value = 0; audio.setPower(false); audio.setDrone(0); game.running = false; game.ended = true;
      room.screenBrightness = 0; room.setLamp(false); audio.click();
      setTimeout(() => { room.setPhone({ from: 'YOU.EXE', text: 'installing... 12%', bad: true }, true); audio.phoneBuzz(2); }, 5000);
      setTimeout(() => { ui.fade(true); }, 9500);
      setTimeout(() => ui.card('UNPLUGGED', 'The screen went dark. The house went quiet.\nThen your phone lit up:\nYOU.EXE — installing... 12%', [['Title screen', showTitle]]), 11000);
      this.save({ endings: { ...(this.load().endings || {}), unplug: true } });
    }
    if (kind === 'swap') {
      screen.material.uniforms.uGlitch.value = 1; audio.stinger(); game.running = false;
      view.cine = { kind: 'swap', t: 0 };
      setTimeout(() => ui.fade(true), 9000);
      setTimeout(() => ui.card('NOW PLAYING: YOU', 'He sat down at your desk and started a new game.\nYou are very small now. The room is very low-res.\nDon\'t worry. Someone always has to be playing.', [['Title screen', showTitle]]), 10500);
      this.save({ endings: { ...(this.load().endings || {}), swap: true } });
    }
    if (kind === 'dawn') {
      ui.fade(true);
      setTimeout(() => ui.card('DAWN', 'The game deleted itself.\nThere is a new sticky note on your monitor, in your handwriting:\n"don\'t let him get lonely."', [['Title screen', showTitle]]), 1500);
      this.save({ endings: { ...(this.load().endings || {}), dawn: true } });
    }
  },
};
const game = new Game(app);
app.game = game;
$('phone-close').onclick = () => app.closePhone();

// people who only appear in the feed / swap ending
const watcher = makePerson({ dark: true, scale: 1.45 }); watcher.position.copy(P(-0.3, -1.2, 0)); watcher.rotation.y = Math.PI * 0.85; watcher.scale.setScalar(1.3); watcher.visible = false; room.scene.add(watcher);
const seated = makePerson({ shirt: 0x2a3550, pants: 0x15171f }); seated.position.copy(P(0.04, -0.62, 0)); seated.rotation.y = Math.PI; seated.visible = false; room.scene.add(seated);
seated.userData.legL.rotation.x = seated.userData.legR.rotation.x = -Math.PI / 2; seated.position.y = 0.17;
seated.userData.armL.rotation.x = seated.userData.armR.rotation.x = -1.2;
const feedCam = new THREE.PerspectiveCamera(60, 16 / 9, 0.05, 20);
feedCam.position.copy(P(-1.45, -2.5, 2.45)); feedCam.lookAt(P(0.05, -0.55, 0.85));

// ---------------------------------------------------------------- input
let locked = false, mouseMode = 'lock';
const cursor = { x: innerWidth / 2, y: innerHeight / 2 };
function lock() { if (mouseMode === 'touch' || !app.playing || app.phoneOpen || !$('card').hidden) return; try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => { mouseMode = 'free'; }); } catch { mouseMode = 'free'; } }
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; if (locked) mouseMode = 'lock'; });
document.addEventListener('pointerlockerror', () => { mouseMode = 'free'; });
addEventListener('mousemove', (e) => {
  cursor.x = e.clientX; cursor.y = e.clientY;
  if (locked && app.playing && !view.cine) { view.yaw -= e.movementX * 0.0022; view.pitch -= e.movementY * 0.0022; view.pitch = THREE.MathUtils.clamp(view.pitch, -1.2, 0.9); }
});
// ---- touch: drag to look, tap to use, on-screen lean + mute buttons
let lastTouch = 0, tapAt = null;
const touchUI = $('touch');
function enterTouch() {
  if (mouseMode === 'touch') return;
  mouseMode = 'touch'; document.body.classList.add('touch');
  document.exitPointerLock?.(); setHints();
}
const drag = { id: null, x: 0, y: 0, sx: 0, sy: 0, t: 0, moved: 0 };
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  lastTouch = performance.now(); enterTouch(); audio.start();
  if (drag.id !== null) return;
  Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp, moved: 0 });
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
  drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy));
  if (app.playing && !view.cine && !app.phoneOpen && drag.moved > 8) {
    const k = 0.0055 * (1 - view.lean * 0.45);
    view.yaw += dx * k; view.pitch += dy * k; view.pitch = THREE.MathUtils.clamp(view.pitch, -1.2, 0.9);
  }
});
const endDrag = (e) => {
  if (e.pointerId !== drag.id) return;
  drag.id = null; lastTouch = performance.now();
  if (e.type === 'pointerup' && drag.moved <= 12 && app.playing && !app.phoneOpen) {
    tapAt = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    clickAt(tapAt, 14); tapAt = null;
  }
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
const leanBtn = $('t-lean'), muteBtn = $('t-mute');
leanBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); audio.start(); view.leanTarget = view.leanTarget > 0.5 ? 0 : 1; leanBtn.classList.toggle('on', view.leanTarget > 0.5); });
muteBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); toggleMute(); });
function toggleMute() { audio.muted = !audio.muted; audio.setSilence(audio.muted); muteBtn.classList.toggle('on', audio.muted); muteBtn.textContent = audio.muted ? 'SOUND OFF' : 'SOUND'; }
function setHints() {
  const touch = mouseMode === 'touch';
  $('hint').textContent = touch ? '' : 'Click to look around · Space / right-click: lean in · M: mute';
  const c = $('title').querySelector('.controls');
  if (c && touch) c.textContent = c.textContent.replace(/^Mouse.*?recommended/, 'Drag to look around · Tap to use things · LEAN to get closer to the screen · Headphones recommended');
}
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) enterTouch();

canvas.addEventListener('mousedown', (e) => {
  if (mouseMode === 'touch' && performance.now() - lastTouch < 1000) return;
  audio.start();
  if (!app.playing) return;
  if (e.button === 2) { view.leanTarget = 1; return; }
  if (mouseMode === 'lock' && !locked) { lock(); return; }
  if (e.button === 0) clickAt();
});
addEventListener('mouseup', (e) => { if (e.button === 2) view.leanTarget = 0; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && app.playing) { view.leanTarget = 1; e.preventDefault(); }
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'Escape' && app.phoneOpen) app.closePhone();
});
addEventListener('keyup', (e) => { if (e.code === 'Space') view.leanTarget = 0; });

const ray = new THREE.Raycaster(); ray.far = 6;
function pointerNDC() {
  if (mouseMode === 'free' && !locked) return new THREE.Vector2(cursor.x / innerWidth * 2 - 1, -(cursor.y / innerHeight) * 2 + 1);
  return new THREE.Vector2(0, 0);
}
function pick(at) {
  ray.setFromCamera(at || pointerNDC(), camera);
  const hits = ray.intersectObjects(room.interactables, true);
  for (const h of hits) {
    let o = h.object; let id = o.userData.interact;
    while (!id && o.parent) { o = o.parent; id = o.userData.interact; }
    if (id) return { id, uv: h.uv, point: h.point, distance: h.distance };
  }
  return null;
}
function clickAt(at, slop = 0) {
  const h = pick(at); if (!h) return;
  if (h.id === 'screen') { screen.click(h.uv.x, h.uv.y, slop); return; }
  game.interact(h.id);
}

// ---------------------------------------------------------------- title / flow
function showTitle() {
  app.playing = false; game.running = false; document.exitPointerLock?.();
  ui.fade(false); view.cine = null; seated.visible = false; watcher.visible = false; grain.uniforms.uPix.value = 0;
  const saved = app.load(); const best = saved.best || 1;
  const menu = $('menu'); menu.innerHTML = '';
  const add = (label, fn, dis) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.disabled = !!dis; b.onclick = () => { audio.start(); $('title').hidden = true; fn(); }; menu.appendChild(b); };
  add('New game', () => startNight(1));
  if (best > 1) add(`Continue (Night ${Math.min(best, 5)})`, () => startNight(Math.min(best, 5)));
  for (let n = 2; n <= 5; n++) if (best >= n && n !== Math.min(best, 5)) add(`Night ${n}`, () => startNight(n));
  const ends = saved.endings || {}; const found = ['dawn', 'swap', 'unplug'].filter(k => ends[k]);
  $('title').querySelector('.controls').textContent = (mouseMode === 'touch' ? 'Drag to look around · Tap to use things · LEAN to get closer to the screen · Headphones recommended' : 'Mouse to look around · Click to use things · Hold Space or right-click to lean in · M to mute · Headphones recommended') + (found.length ? ` · Endings found: ${found.length}/3` : '');
  $('title').hidden = false;
}
function startNight(n) {
  $('title').hidden = true;
  ui.card(NIGHTS[n].title.toUpperCase(), NIGHTS[n].sub, [['Begin', () => {
    seated.visible = false; watcher.visible = false; view.cine = null; grain.uniforms.uPix.value = 0;
    view.yaw = 0; view.pitch = -0.16; camera.position.copy(SEAT);
    game.startNight(n); app.playing = true; app.phoneOpen = false; $('phone').hidden = true;
    room.screenBrightness = 1;
    setTimeout(() => ui.fade(false), 200);
    view.leanTarget = 0; leanBtn.classList.remove('on');
    setHints();
    lock();
  }]]);
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
const tmpV = new THREE.Vector3(), fwd = new THREE.Vector3();
let lastHover = '';
function frame() {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  // free-mouse mode: edge panning
  if (mouseMode === 'free' && !locked && app.playing && !view.cine && !app.phoneOpen) {
    const ex = cursor.x / innerWidth, ey = cursor.y / innerHeight;
    if (ex < 0.1) view.yaw += (0.1 - ex) * 18 * dt; if (ex > 0.9) view.yaw -= (ex - 0.9) * 18 * dt;
    if (ey < 0.1) view.pitch += (0.1 - ey) * 10 * dt; if (ey > 0.9) view.pitch -= (ey - 0.9) * 10 * dt;
    view.pitch = THREE.MathUtils.clamp(view.pitch, -1.2, 0.9);
  }
  // camera
  view.lean += (view.leanTarget - view.lean) * Math.min(1, dt * 6);
  if (view.cine?.kind === 'swap') {
    const c = view.cine; c.t += dt; const k = Math.min(1, c.t / 7);
    const e = k * k * (3 - 2 * k);
    camera.position.copy(SEAT).lerp(P(1.75, -2.45, 2.45), e);
    camera.lookAt(tmpV.copy(room.monitorCenter).lerp(P(0.04, -0.62, 0.9), e));
    camera.fov = 55; camera.updateProjectionMatrix();
    grain.uniforms.uPix.value = 1 + e * 9;
    if (c.t > 2.5) seated.visible = true;
  } else {
    camera.position.copy(SEAT).lerp(LEAN, view.lean);
    camera.rotation.set(view.pitch, view.yaw, 0, 'YXZ');
    camera.fov = 55 - view.lean * 17; camera.updateProjectionMatrix();
  }
  // what are we looking at?
  camera.getWorldDirection(fwd);
  const toMon = tmpV.copy(room.monitorCenter).sub(camera.position).normalize();
  const watching = fwd.angleTo(toMon) < 0.42 && room.state.power !== false;
  const h = app.playing ? pick() : null;
  let target = h?.id || null;
  const toWin = tmpV.copy(P(1.15, 0.72, 1.5)).sub(camera.position).normalize();
  if (fwd.angleTo(toWin) < 0.3) target = 'window';
  const toCro = tmpV.copy(P(-0.42, 0.26, 0.78)).sub(camera.position).normalize();
  const watchingDeskLeft = fwd.angleTo(toCro) < 0.5;
  game.update(dt, { watching, target, watchingDeskLeft });
  // hover feedback
  let hot = false, prompt = '';
  if (h) {
    if (h.id === 'screen') { hot = screen.hover(h.uv.x, h.uv.y); }
    else {
      screen.hover(null);
      const show = h.id !== 'door' || room.state.doorTarget > 0.02 || room.state.door > 0.02;
      if (show) { hot = true; prompt = room.prompts?.[h.id] || ''; if (h.id === 'lamp') prompt = room.state.lamp ? 'Turn the lamp off' : 'Turn the lamp on'; }
    }
  } else screen.hover(null);
  const ch = $('crosshair');
  ch.classList.toggle('hot', hot);
  if (mouseMode === 'free' && !locked) { ch.style.left = cursor.x + 'px'; ch.style.top = cursor.y + 'px'; ch.style.margin = '-3px 0 0 -3px'; }
  else { ch.style.left = '50%'; ch.style.top = '50%'; }
  ch.style.display = app.playing ? 'block' : 'none';
  touchUI.hidden = !(mouseMode === 'touch' && app.playing && !view.cine);
  if (prompt !== lastHover) { $('prompt').textContent = prompt; $('prompt').classList.toggle('on', !!prompt); lastHover = prompt; }
  // simulate + render
  screen.update(dt, t);
  room.update(dt, t);
  if (app.feed) {
    room.screen.visible = false; watcher.visible = true; seated.visible = true;
    screen.render((r) => r.render(room.scene, feedCam));
    room.screen.visible = true; watcher.visible = false; seated.visible = false;
  } else screen.render();
  grain.uniforms.uTime.value = t;
  composer.render(dt);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot
(async () => {
  try {
    await Promise.all([document.fonts.load('20px VT323'), document.fonts.load('40px "Patrick Hand"')]);
  } catch {}
  // repaint the sticky note now that the handwriting font is ready
  room.notes = room.notes.map(n => {
    const pos = n.position.clone(), rot = n.rotation.z;
    n.material.map.dispose(); room.scene.remove(n);
    return room.noteFactory(["don't let", 'him get', 'lonely.'], '#ffd34d', '#3a2a00', pos, rot);
  });
  await room.loadProps((p) => { $('loading').querySelector('p').firstChild.textContent = `Loading ${Math.round(p * 100)}%`; });
  $('loading').hidden = true;
  requestAnimationFrame(frame);
  showTitle();
  window.__youexe = { app, game, room, screen, view, camera, pick, drag };
})();
