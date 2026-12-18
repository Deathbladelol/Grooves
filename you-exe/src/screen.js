// YOU.EXE itself: a low-res isometric copy of your room, rendered onto the monitor.
import * as THREE from 'three';

const RW = 320, RH = 180;      // game render resolution (pixelated)
const UW = 640, UH = 360;      // UI canvas resolution

const flat = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, emissive: e ? c : 0x000000, emissiveIntensity: e });
function box(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}

export function makePerson({ shirt = 0x3b5a8c, pants = 0x1c1f2a, skin = 0xd9a77f, hair = 0x1a120c, scale = 1, dark = false } = {}) {
  const g = new THREE.Group();
  const S = dark ? flat(0x050505) : flat(shirt), Pm = dark ? flat(0x050505) : flat(pants);
  const K = dark ? flat(0x070707) : flat(skin), H = dark ? flat(0x050505) : flat(hair);
  const legL = new THREE.Group(), legR = new THREE.Group(), armL = new THREE.Group(), armR = new THREE.Group();
  box(0.13, 0.8, 0.15, Pm, 0, -0.4, 0, legL); box(0.13, 0.8, 0.15, Pm, 0, -0.4, 0, legR);
  legL.position.set(-0.09, 0.8, 0); legR.position.set(0.09, 0.8, 0);
  const torso = box(0.38, 0.56, 0.21, S, 0, 1.08, 0, g);
  box(0.1, 0.58, 0.11, S, 0, -0.28, 0, armL); box(0.1, 0.58, 0.11, S, 0, -0.28, 0, armR);
  armL.position.set(-0.25, 1.34, 0); armR.position.set(0.25, 1.34, 0);
  const head = new THREE.Group(); head.position.set(0, 1.52, 0);
  box(0.22, 0.24, 0.22, K, 0, 0, 0, head); box(0.24, 0.1, 0.24, H, 0, 0.12, -0.01, head);
  const eyeM = dark ? flat(0xffffff, 3) : flat(0x111111);
  const es = dark ? 0.05 : 0.035;
  const eyes = [box(es, es * 0.7, 0.02, eyeM, -0.05, 0.0, 0.115, head), box(es, es * 0.7, 0.02, eyeM, 0.05, 0.0, 0.115, head)];
  g.add(legL, legR, armL, armR, head);
  g.scale.setScalar(scale);
  g.userData = { legL, legR, armL, armR, head, torso, eyes };
  return g;
}

export class Screen {
  constructor(renderer) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(RW, RH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    this.ui = document.createElement('canvas'); this.ui.width = UW; this.ui.height = UH;
    this.g = this.ui.getContext('2d');
    this.uiTex = new THREE.CanvasTexture(this.ui); this.uiTex.minFilter = THREE.LinearFilter; this.uiTex.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.ShaderMaterial({
      uniforms: { tGame: { value: this.rt.texture }, tUI: { value: this.uiTex }, uTime: { value: 0 }, uPower: { value: 1 }, uGlitch: { value: 0 }, uBright: { value: 1 }, uRed: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform sampler2D tGame; uniform sampler2D tUI; uniform float uTime, uPower, uGlitch, uBright, uRed; varying vec2 vUv;
        float h(float n){ return fract(sin(n)*43758.5453); }
        void main(){
          vec2 uv = vUv;
          float row = floor(uv.y*90.0);
          uv.x += uGlitch * (h(row + floor(uTime*20.0)) - 0.5) * 0.08 * step(0.7, h(row*3.1 + floor(uTime*8.0)));
          vec3 c = texture2D(tGame, uv).rgb;
          vec4 u = texture2D(tUI, uv);
          c = mix(c, u.rgb, u.a);
          c *= 0.9 + 0.1*sin(vUv.y*720.0);
          float v = smoothstep(0.85, 0.35, length(vUv-0.5)); c *= mix(0.75, 1.0, v);
          c = mix(c, vec3(c.r*1.4, c.g*0.3, c.b*0.3), uRed);
          c += uGlitch * 0.15 * h(uv.y*800.0 + uTime*50.0);
          gl_FragColor = vec4(c * uBright * uPower, 1.0);
        }`,
    });
    this.buttons = [];
    this.dialog = null; this.diary = null; this.status = '';
    this.needs = { hunger: 80, sleep: 70, mood: 70, fear: 0 };
    this.showFear = false;
    this.clockText = '11:00 PM'; this.nightLabel = 'NIGHT 1';
    this.actionsEnabled = true;
    this.build();
  }

  build() {
    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color(0x06080c);
    const cam = this.camera = new THREE.OrthographicCamera(-3.2, 3.2, 1.8, -1.8, 0.1, 50);
    cam.position.set(6, 5.6, 6); cam.lookAt(0, 0.7, 0); cam.zoom = 1.0; cam.updateProjectionMatrix();
    const wall = flat(0x2a2f3d), floorM = flat(0x3a2a1e), trim = flat(0xbab4a8);
    const room = this.room = new THREE.Group(); s.add(room);
    box(4, 0.1, 4, floorM, 0, -0.05, 0, room);
    box(4, 2.7, 0.1, wall, 0, 1.35, -2.05, room);           // back wall
    // left wall with doorway at z 0.6..1.5
    box(0.1, 2.7, 2.6, wall, -2.05, 1.35, -0.7, room);
    box(0.1, 2.7, 0.5, wall, -2.05, 1.35, 1.75, room);
    box(0.1, 0.65, 0.9, wall, -2.05, 2.375, 1.05, room);
    // door (hinged at z 0.6)
    this.doorPivot = new THREE.Group(); this.doorPivot.position.set(-2.0, 0, 0.6); room.add(this.doorPivot);
    this.doorMesh = box(0.05, 2.05, 0.9, flat(0x8a8170), 0, 1.025, 0.45, this.doorPivot);
    this.hallGlow = box(0.02, 2.05, 0.9, flat(0x000000), -2.12, 1.025, 1.05, room);
    box(4, 0.12, 0.04, trim, 0, 0.06, -1.98, room);
    // window on back wall (right side)
    this.winMat = flat(0x2a3a6a, 0.6);
    box(0.9, 0.9, 0.04, this.winMat, 1.1, 1.6, -1.99, room);
    box(0.06, 0.9, 0.06, trim, 1.1, 1.6, -1.96, room);
    // desk + monitor + lamp
    const deskM = flat(0x6a4a30), blk = flat(0x111114);
    box(1.4, 0.06, 0.7, deskM, -0.2, 0.75, -1.6, room);
    for (const [x, z] of [[-0.85, -1.9], [0.45, -1.9], [-0.85, -1.3], [0.45, -1.3]]) box(0.06, 0.75, 0.06, deskM, x, 0.375, z, room);
    box(0.6, 0.38, 0.05, blk, -0.2, 1.1, -1.85, room);
    this.tinyScreenMat = flat(0xbcd2ff, 1.6);
    this.tinyScreen = box(0.54, 0.32, 0.01, this.tinyScreenMat, -0.2, 1.1, -1.82, room);
    box(0.45, 0.02, 0.15, blk, -0.2, 0.79, -1.5, room);
    this.lampHead = box(0.14, 0.1, 0.14, flat(0xcc5a2a), -0.75, 1.2, -1.75, room);
    box(0.03, 0.45, 0.03, flat(0xcc5a2a), -0.8, 0.98, -1.8, room);
    this.mugTiny = box(0.08, 0.1, 0.08, flat(0x8c2a12), -0.65, 0.83, -1.45, room); this.mugTiny.visible = false;
    this.croissantTiny = box(0.16, 0.05, 0.07, flat(0xc98a3a), -0.55, 0.8, -1.6, room); this.croissantTiny.visible = true;
    // chair
    const chair = this.chair = new THREE.Group(); room.add(chair); chair.position.set(-0.2, 0, -1.0);
    box(0.5, 0.06, 0.5, blk, 0, 0.48, 0, chair); box(0.5, 0.55, 0.06, blk, 0, 0.78, 0.25, chair); box(0.06, 0.45, 0.06, blk, 0, 0.23, 0, chair);
    // mini fridge
    this.fridge = new THREE.Group(); room.add(this.fridge); this.fridge.position.set(-1.6, 0, -1.6);
    box(0.5, 0.85, 0.5, flat(0xd8d6d0), 0, 0.425, 0, this.fridge);
    this.fridgeLight = new THREE.PointLight(0xfff1d0, 0, 2.5, 2); this.fridgeLight.position.set(-1.4, 0.6, -1.2); room.add(this.fridgeLight);
    // bed (front right)
    const bed = new THREE.Group(); room.add(bed); bed.position.set(1.4, 0, 0.7);
    box(1.0, 0.3, 2.0, flat(0x4a3426), 0, 0.15, 0, bed); box(0.95, 0.18, 1.9, flat(0xd8d6d0), 0, 0.39, 0, bed);
    this.blanket = box(0.97, 0.07, 1.3, flat(0x46557a), 0, 0.5, 0.3, bed);
    box(0.6, 0.12, 0.3, flat(0xe8e6e0), 0, 0.53, -0.75, bed);
    box(1.0, 0.9, 0.08, flat(0x4a3426), 0, 0.45, -1.0, bed);
    // wardrobe (front left)
    this.wardrobe = new THREE.Group(); room.add(this.wardrobe); this.wardrobe.position.set(-1.6, 0, 0.0);
    box(0.55, 2.0, 1.0, flat(0x4a3426), 0, 1.0, 0, this.wardrobe);
    this.wardDoor = box(0.03, 1.9, 0.48, flat(0x3a281c), 0.29, 1.0, 0.25, this.wardrobe);
    // rug
    box(1.4, 0.01, 0.9, flat(0x5a1e1e), 0.1, 0.005, 0.1, room);
    // people
    this.him = makePerson(); this.him.position.set(-0.2, 0, -0.6); s.add(this.him);
    this.visitor = makePerson({ dark: true, scale: 1.35 }); this.visitor.visible = false; s.add(this.visitor);
    this.visitor.userData.torso.scale.set(0.7, 1.15, 0.8);
    this.visitorGlow = new THREE.PointLight(0xff3020, 0, 2.2, 1.2); this.visitorGlow.position.set(0, 1.6, -0.35); this.visitor.add(this.visitorGlow);
    // lights
    s.add(new THREE.AmbientLight(0x404a66, 0.9));
    this.monLight = new THREE.PointLight(0xbcd2ff, 6, 4, 1.5); this.monLight.position.set(-0.2, 1.2, -1.3); s.add(this.monLight);
    this.lampLight = new THREE.PointLight(0xffb070, 5, 3, 1.5); this.lampLight.position.set(-0.7, 1.1, -1.6); s.add(this.lampLight);
    this.winLight = new THREE.DirectionalLight(0x6f86c8, 0.8); this.winLight.position.set(1.5, 3, -4); s.add(this.winLight);
    this.redLight = new THREE.PointLight(0xff2020, 0, 6, 1); this.redLight.position.set(0, 2.2, 0); s.add(this.redLight);
    this.hallLight = new THREE.PointLight(0xffd9a0, 0, 3, 1.5); this.hallLight.position.set(-2.6, 1.6, 1.05); s.add(this.hallLight);
    // spots in the room he walks between
    this.spots = {
      desk: new THREE.Vector3(-0.2, 0, -1.05), fridge: new THREE.Vector3(-1.2, 0, -1.2), bed: new THREE.Vector3(1.4, 0, 0.7),
      ward: new THREE.Vector3(-1.1, 0, 0.25), door: new THREE.Vector3(-1.6, 0, 1.05), mid: new THREE.Vector3(0.2, 0, 0.0),
      window: new THREE.Vector3(1.1, 0, -1.4), camera: new THREE.Vector3(0.8, 0, 0.9), doorway: new THREE.Vector3(-1.8, 0, 1.05),
    };
    this.himState = { mode: 'idle', path: [], speed: 1.1, t: 0, onArrive: null, face: null, hidden: false, sitting: false, lying: false, lookCam: 0 };
    this.vis = { active: false, progress: 0, path: [] };
    this.setHimPose('stand');
    this.him.position.copy(this.spots.mid);
  }

  // ------------------------------------------------------------------ him
  walkTo(spotName, onArrive) {
    const st = this.himState; st.sitting = false; st.lying = false; this.setHimPose('stand');
    const target = this.spots[spotName].clone();
    const from = this.him.position.clone();
    // detour through the middle so he doesn't walk through furniture
    st.path = from.distanceTo(this.spots.mid) > 0.5 && target.distanceTo(this.spots.mid) > 0.5 ? [this.spots.mid.clone(), target] : [target];
    st.mode = 'walk'; st.onArrive = onArrive; st.dest = spotName;
    if (st.hidden) this.unhide();
  }
  setHimPose(p) {
    const u = this.him.userData; const st = this.himState;
    this.him.rotation.set(0, this.him.rotation.y, 0);
    u.legL.rotation.x = u.legR.rotation.x = 0; u.armL.rotation.x = u.armR.rotation.x = 0;
    this.him.position.y = 0;
    if (p === 'sit') { st.sitting = true; u.legL.rotation.x = u.legR.rotation.x = -Math.PI / 2; this.him.position.y = -0.3; u.armL.rotation.x = u.armR.rotation.x = -1.1; }
    if (p === 'lie') { st.lying = true; this.him.rotation.x = -Math.PI / 2; this.him.position.y = 0.62; }
  }
  sitAtDesk() { this.walkTo('desk', () => { this.him.position.copy(this.spots.desk).add(new THREE.Vector3(0, 0, 0.05)); this.him.rotation.y = Math.PI; this.setHimPose('sit'); this.himState.mode = 'work'; }); }
  goToBed(after) {
    this.walkTo('bed', () => {
      this.him.rotation.y = 0; this.setHimPose('lie');
      this.him.position.set(1.4, 0.52, 1.5); this.himState.mode = 'sleep'; after?.();
    });
  }
  eat(hasFood, after) {
    this.walkTo('fridge', () => {
      this.him.rotation.y = Math.atan2(-0.4, -0.4); this.himState.mode = 'eat';
      this.fridgeLight.intensity = 3; setTimeout(() => { this.fridgeLight.intensity = 0; this.himState.mode = 'idle'; after?.(); }, hasFood ? 3500 : 2000);
    });
  }
  hide(after) { this.walkTo('ward', () => { this.him.visible = false; this.himState.hidden = true; this.himState.mode = 'hide'; this.wardDoor.rotation.y = 0.0; after?.(); }); }
  unhide() { this.him.visible = true; this.himState.hidden = false; this.him.position.copy(this.spots.ward); if (this.himState.mode === 'hide') this.himState.mode = 'idle'; }
  faceCamera(on) { this.himState.lookCam = on ? 1 : 0; }

  // ------------------------------------------------------------------ visitor
  spawnVisitor() {
    this.vis.active = true; this.vis.progress = 0; this.visitor.visible = true;
    this.doorPivot.rotation.y = -1.35; this.hallLight.intensity = 1.2; this.visitorGlow.intensity = 2.5; this.hallLight.color.setHex(0xff6040);
    this.visitor.position.copy(this.spots.doorway); this.visitor.rotation.y = Math.PI / 2;
  }
  removeVisitor() { this.vis.active = false; this.visitor.visible = false; this.doorPivot.rotation.y = 0; this.hallLight.intensity = 0; this.hallLight.color.setHex(0xffd9a0); }
  visitorTarget() { return this.himState.hidden ? this.spots.ward.clone().add(new THREE.Vector3(0.45, 0, 0.3)) : this.him.position.clone().setY(0); }

  // ------------------------------------------------------------------ UI
  say(text, opts = {}) {
    this.dialog = { text, shown: 0, choices: opts.choices || null, onChoice: opts.onChoice || null, speaker: opts.speaker || '', red: !!opts.red, until: opts.hold ? Infinity : performance.now() + Math.max(4000, text.length * 70) };
  }
  clearDialog() { this.dialog = null; }
  showDiary(title, text, onClose) { this.diary = { title, text, onClose }; }

  click(u, v, slop = 0) {
    const x = u * UW, y = (1 - v) * UH;
    // with slop (touch), take the nearest button within that many UI pixels
    let best = null, bd = Infinity;
    for (const b of this.buttons) {
      if (b.disabled) continue;
      const dx = Math.max(b.x - x, 0, x - (b.x + b.w)), dy = Math.max(b.y - y, 0, y - (b.y + b.h)), d = Math.hypot(dx, dy);
      if (d <= slop && d < bd) { best = b; bd = d; }
    }
    if (best) { best.fn(); this.blip?.(); return true; }
    return false;
  }
  hover(u, v) {
    if (u == null) { this.hoverAt = null; return false; }
    const x = u * UW, y = (1 - v) * UH; this.hoverAt = { x, y };
    return this.buttons.some(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h && !b.disabled);
  }

  drawUI() {
    const g = this.g; g.clearRect(0, 0, UW, UH);
    this.buttons = [];
    if (this.uiHidden) { this.uiTex.needsUpdate = true; return; }
    const green = '#b8ffcf', dim = 'rgba(6,10,14,0.86)', border = this.redUI ? '#8b1e1e' : '#2f6b4a';
    const btn = (label, x, y, w, h, fn, { on = false, disabled = false } = {}) => {
      const hov = this.hoverAt && this.hoverAt.x >= x && this.hoverAt.x <= x + w && this.hoverAt.y >= y && this.hoverAt.y <= y + h && !disabled;
      g.fillStyle = on || hov ? green : 'rgba(6,10,14,0.9)'; g.fillRect(x, y, w, h);
      g.strokeStyle = disabled ? '#33463b' : green; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
      g.fillStyle = on || hov ? '#06100a' : (disabled ? '#4c6656' : green); g.font = '20px VT323, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, x + w / 2, y + h / 2 + 1); g.textAlign = 'left';
      this.buttons.push({ x, y, w, h, fn, disabled });
    };
    g.textBaseline = 'middle';
    // top bar
    g.fillStyle = dim; g.fillRect(0, 0, UW, 26); g.fillStyle = border; g.fillRect(0, 26, UW, 2);
    g.fillStyle = green; g.font = '22px VT323, monospace'; g.fillText('YOU.EXE', 10, 14);
    g.textAlign = 'right'; g.fillStyle = this.redUI ? '#ff6b6b' : green; g.fillText(`${this.nightLabel} · ${this.clockText}`, UW - 10, 14); g.textAlign = 'left';
    // needs panel
    const rows = [['HUNGER', this.needs.hunger, '#ff6b5b'], ['SLEEP', this.needs.sleep, '#ffb347'], ['MOOD', this.needs.mood, '#5bff9d']];
    if (this.showFear) rows.push(['FEAR', this.needs.fear, '#ff3b3b']);
    const px = UW - 170, py = 36;
    g.fillStyle = dim; g.fillRect(px, py, 160, 14 + rows.length * 20); g.strokeStyle = border; g.strokeRect(px + 1, py + 1, 158, 12 + rows.length * 20);
    rows.forEach(([l, val, c], i) => {
      const y = py + 16 + i * 20; g.fillStyle = green; g.font = '18px VT323, monospace'; g.fillText(l, px + 8, y);
      for (let k = 0; k < 10; k++) { g.fillStyle = k < Math.round(val / 10) ? c : '#1d2430'; g.fillRect(px + 70 + k * 8, y - 6, 6, 12); }
    });
    // status line
    if (this.status) { g.fillStyle = green; g.font = '18px VT323, monospace'; g.fillText(this.status, 10, 42); }
    // actions
    if (this.actionsEnabled && !this.diary) {
      const st = this.himState; const A = this.actions || {};
      const list = st.mode === 'sleep' ? [['WAKE', A.wake]] : st.hidden ? [['COME OUT', A.unhide]] : [['EAT', A.eat], ['SLEEP', A.sleep], ['WORK', A.work], ['HIDE', A.hide]];
      list.forEach(([l, fn], i) => btn(l, UW - 10 - (list.length - i) * 76, UH - 36, 70, 26, fn || (() => {}), { disabled: !fn || st.mode === 'walk' }));
    }
    // dialog
    const d = this.dialog;
    if (d) {
      if (performance.now() > d.until && !d.choices) this.dialog = null;
      else {
        d.shown = Math.min(d.text.length, d.shown + 1.2);
        const w = this.actionsEnabled ? 300 : 600, x = 10, h = d.choices ? 96 : 64, y = UH - h - 10;
        g.fillStyle = d.red ? 'rgba(20,4,4,0.93)' : 'rgba(6,10,14,0.93)'; g.fillRect(x, y, w, h);
        g.strokeStyle = d.red ? '#8b1e1e' : border; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
        g.fillStyle = d.red ? '#ffb3b3' : green; g.font = '20px VT323, monospace';
        this.wrap(g, (d.speaker ? d.speaker + ': ' : '> ') + d.text.slice(0, Math.floor(d.shown)), x + 10, y + 16, w - 20, 19);
        if (d.choices && d.shown >= d.text.length) {
          let bx = x + 10;
          d.choices.forEach((c, i) => { const bw = Math.max(64, c.length * 9 + 18); btn(c, bx, y + h - 32, bw, 24, () => { const f = d.onChoice; this.dialog = null; f?.(i, c); }); bx += bw + 8; });
        }
      }
    }
    // diary window
    if (this.diary) {
      const x = 90, y = 46, w = 460, h = 268;
      g.fillStyle = '#c0c0c0'; g.fillRect(x, y, w, h); g.fillStyle = '#000080'; g.fillRect(x + 3, y + 3, w - 6, 20);
      g.fillStyle = '#fff'; g.font = '18px VT323, monospace'; g.fillText(this.diary.title, x + 10, y + 14);
      g.fillStyle = '#fff'; g.fillRect(x + 8, y + 30, w - 16, h - 72);
      g.fillStyle = '#111'; g.font = '19px VT323, monospace'; this.wrap(g, this.diary.text, x + 16, y + 44, w - 32, 18);
      btn('CLOSE', x + w - 90, y + h - 34, 80, 26, () => { const f = this.diary.onClose; this.diary = null; f?.(); });
    }
    this.uiTex.needsUpdate = true;
  }
  wrap(g, text, x, y, w, lh) {
    const lines = []; for (const para of text.split('\n')) { let line = ''; for (const word of para.split(' ')) { const t = line ? line + ' ' + word : word; if (g.measureText(t).width > w && line) { lines.push(line); line = word; } else line = t; } lines.push(line); }
    lines.forEach((l, i) => g.fillText(l, x, y + i * lh));
  }

  // ------------------------------------------------------------------ frame
  update(dt, t) {
    const st = this.himState, u = this.him.userData;
    if (st.mode === 'walk' && st.path.length) {
      const target = st.path[0]; const pos = this.him.position;
      const dir = target.clone().sub(pos).setY(0); const dist = dir.length();
      if (dist < 0.05) { st.path.shift(); if (!st.path.length) { st.mode = 'idle'; const f = st.onArrive; st.onArrive = null; f?.(); } }
      else {
        dir.normalize(); pos.addScaledVector(dir, Math.min(dist, st.speed * dt));
        this.him.rotation.y = Math.atan2(dir.x, dir.z);
        const sw = Math.sin(t * 9) * 0.5; u.legL.rotation.x = sw; u.legR.rotation.x = -sw; u.armL.rotation.x = -sw * 0.7; u.armR.rotation.x = sw * 0.7;
      }
    } else if (!st.sitting && !st.lying) {
      u.legL.rotation.x = u.legR.rotation.x = 0; u.armL.rotation.x = u.armR.rotation.x = 0;
    }
    if (st.mode === 'work') { u.armL.rotation.x = -1.1 + Math.sin(t * 18) * 0.06; u.armR.rotation.x = -1.1 + Math.cos(t * 17) * 0.06; }
    if (st.mode === 'eat') u.armR.rotation.x = -1.6 + Math.sin(t * 4) * 0.4;
    // head: idle look-around, or stare at the camera
    const camDir = new THREE.Vector3().subVectors(this.camera.position, this.him.position);
    const camYaw = Math.atan2(camDir.x, camDir.z) - this.him.rotation.y;
    u.head.rotation.y = st.lookCam ? THREE.MathUtils.lerp(u.head.rotation.y, camYaw, 0.1) : Math.sin(t * 0.4) * 0.25;
    u.head.rotation.x = st.lookCam ? -0.5 : 0;
    // breathing
    u.torso.scale.y = 1 + Math.sin(t * 2.2) * 0.01;
    // visitor
    if (this.vis.active) {
      const target = this.visitorTarget();
      const start = this.spots.doorway;
      const p = THREE.MathUtils.clamp(this.vis.progress, 0, 1);
      const pos = start.clone().lerp(target.clone().add(target.clone().sub(start).setLength(-0.55)), p);
      this.visitor.position.lerp(pos, 0.15);
      const d = target.clone().sub(this.visitor.position); this.visitor.rotation.y = Math.atan2(d.x, d.z);
      if (this.visitorLookUp) { const c = new THREE.Vector3().subVectors(this.camera.position, this.visitor.position); this.visitor.rotation.y = Math.atan2(c.x, c.z); this.visitor.userData.head.rotation.x = -0.6; }
      else this.visitor.userData.head.rotation.x = 0;
    }
    this.material.uniforms.uTime.value = t;
    this.drawUI();
  }

  render(feedFn) {
    const r = this.renderer;
    const prev = r.getRenderTarget();
    r.setRenderTarget(this.rt);
    if (feedFn) feedFn(r); else r.render(this.scene, this.camera);
    r.setRenderTarget(prev);
  }
}
