// The real room: near-photoreal bedroom you sit in.
// Coordinates: helper P(x, y, z) takes Blender-style values (x right, y forward, z up, metres)
// and returns a three.js position (y up, forward is -z), so layouts match the concept renders.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

export const P = (x, y, z) => new THREE.Vector3(x, z, -y);
const DZ = 0.75; // desk height

const texLoader = new THREE.TextureLoader();
function pbr(dir, repeat = 1, opts = {}) {
  const load = (f, srgb) => {
    const t = texLoader.load(`./assets/${dir}/${f}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat * (opts.rx || 1), repeat * (opts.ry || 1));
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return new THREE.MeshStandardMaterial({
    map: opts.noMap ? null : load('Diffuse', true), normalMap: load('nor_gl'), roughnessMap: load('Rough'),
    color: opts.color || 0xffffff, normalScale: new THREE.Vector2(0.6, 0.6),
  });
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData = { canvas: c, g }; return t;
}

function mesh(geo, mat, pos, { rotY = 0, cast = true, receive = true, name } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(pos); m.rotation.y = rotY; m.castShadow = cast; m.receiveShadow = receive;
  if (name) m.name = name;
  return m;
}
// size given Blender-style (sx width, sy depth, sz height)
const boxGeo = (sx, sy, sz, r = 0) => r > 0 ? new RoundedBoxGeometry(sx, sz, sy, 3, r) : new THREE.BoxGeometry(sx, sz, sy);

// Models are stored as one JSON file with the binary buffer inline as base64. Some hosts forbid
// fetching data: URLs, so decode it here and hand GLTFLoader a GLB built in memory.
async function loadPacked(loader, base, file) {
  const json = await (await fetch(base + file)).json();
  const b64 = json.buffers[0].uri.split(',')[1];
  const raw = atob(b64); const bin = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
  delete json.buffers[0].uri; json.buffers[0].byteLength = bin.length;
  const js = new TextEncoder().encode(JSON.stringify(json));
  const jl = (js.length + 3) & ~3, bl = (bin.length + 3) & ~3;
  const out = new Uint8Array(12 + 8 + jl + 8 + bl); const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4E4F534A, true);
  out.fill(0x20, 20, 20 + jl); out.set(js, 20);
  dv.setUint32(20 + jl, bl, true); dv.setUint32(24 + jl, 0x004E4942, true); out.set(bin, 28 + jl);
  return loader.parseAsync(out.buffer, base);
}

export class Room {
  constructor(renderer) {
    RectAreaLightUniformsLib.init();
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);
    this.interactables = [];
    this.anim = [];
    this.state = { lamp: true, power: true, door: 0, doorTarget: 0, dawn: 0, flicker: 0, flashlight: 0, shadowPass: 0 };
    this.build();
  }

  addInteract(obj, id, prompt) {
    obj.traverse(o => { if (o.isMesh) { o.userData.interact = id; } });
    obj.userData.interact = id;
    this.interactables.push(obj);
    this.prompts = this.prompts || {};
    this.prompts[id] = prompt;
  }

  build() {
    const s = this.scene;
    // ---------- materials
    this.mat = {
      wall: pbr('painted_plaster_wall', 1.2, { color: 0xb9b2a8 }),
      floor: pbr('laminate_floor_02', 1.5),
      desk: pbr('oak_veneer_01', 1.0),
      fabric: pbr('fabric_pattern_07', 2, { color: 0x6a7a9a, noMap: true }),
      black: new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.35 }),
      alu: new THREE.MeshStandardMaterial({ color: 0x9a9da3, roughness: 0.32, metalness: 1 }),
      keycap: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.6 }),
      white: new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.55 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: 0.6 }),
      mug: new THREE.MeshPhysicalMaterial({ color: 0xc0451f, roughness: 0.18, clearcoat: 0.6 }),
      coffee: new THREE.MeshStandardMaterial({ color: 0x1c0c04, roughness: 0.08 }),
    };
    const m = this.mat;

    // ---------- shell (x -1.6..1.9, y -2.6..0.7, z 0..2.6)
    const X0 = -1.6, X1 = 1.9, Y0 = -2.6, Y1 = 0.72, H = 2.6;
    const floor = mesh(boxGeo(X1 - X0, Y1 - Y0, 0.02), m.floor, P((X0 + X1) / 2, (Y0 + Y1) / 2, -0.01));
    s.add(floor);
    const ceil = mesh(boxGeo(X1 - X0, Y1 - Y0, 0.05), m.wall, P((X0 + X1) / 2, (Y0 + Y1) / 2, H + 0.025));
    s.add(ceil);
    // back wall with window opening x .75..1.55 z 1.05..1.95
    const wx0 = 0.75, wx1 = 1.55, wz0 = 1.05, wz1 = 1.95, wy = Y1 + 0.05;
    s.add(mesh(boxGeo(wx0 - X0, 0.1, H), m.wall, P((X0 + wx0) / 2, wy, H / 2)));
    s.add(mesh(boxGeo(X1 - wx1, 0.1, H), m.wall, P((wx1 + X1) / 2, wy, H / 2)));
    s.add(mesh(boxGeo(wx1 - wx0, 0.1, wz0), m.wall, P((wx0 + wx1) / 2, wy, wz0 / 2)));
    s.add(mesh(boxGeo(wx1 - wx0, 0.1, H - wz1), m.wall, P((wx0 + wx1) / 2, wy, (wz1 + H) / 2)));
    // right wall, rear wall
    s.add(mesh(boxGeo(0.1, Y1 - Y0, H), m.wall, P(X1 + 0.05, (Y0 + Y1) / 2, H / 2)));
    s.add(mesh(boxGeo(X1 - X0, 0.1, H), m.wall, P((X0 + X1) / 2, Y0 - 0.05, H / 2)));
    // left wall with door opening y -2.15..-1.25, z 0..2.05
    const dy0 = -2.15, dy1 = -1.25, dh = 2.05;
    s.add(mesh(boxGeo(0.1, Y1 - dy1, H), m.wall, P(X0 - 0.05, (dy1 + Y1) / 2, H / 2)));
    s.add(mesh(boxGeo(0.1, dy0 - Y0, H), m.wall, P(X0 - 0.05, (Y0 + dy0) / 2, H / 2)));
    s.add(mesh(boxGeo(0.1, dy1 - dy0, H - dh), m.wall, P(X0 - 0.05, (dy0 + dy1) / 2, (dh + H) / 2)));
    // skirting
    const skirt = new THREE.MeshStandardMaterial({ color: 0xd9d5cc, roughness: 0.5 });
    s.add(mesh(boxGeo(X1 - X0, 0.015, 0.08), skirt, P((X0 + X1) / 2, Y1 - 0.0075, 0.04)));
    s.add(mesh(boxGeo(0.015, Y1 - Y0, 0.08), skirt, P(X1 - 0.0075, (Y0 + Y1) / 2, 0.04)));
    // hallway behind the door: dark, with a faint far light
    const hall = new THREE.Group();
    const hallMat = new THREE.MeshStandardMaterial({ color: 0x3a3530, roughness: 0.9 });
    hall.add(mesh(boxGeo(2.0, 0.1, 2.4), hallMat, P(X0 - 1.1, dy1 + 0.05, 1.2)));
    hall.add(mesh(boxGeo(2.0, 0.1, 2.4), hallMat, P(X0 - 1.1, dy0 - 0.05, 1.2)));
    hall.add(mesh(boxGeo(0.1, 1.0, 2.4), hallMat, P(X0 - 2.1, (dy0 + dy1) / 2, 1.2)));
    hall.add(mesh(boxGeo(2.0, 1.0, 0.02), m.floor, P(X0 - 1.1, (dy0 + dy1) / 2, -0.01)));
    s.add(hall);
    this.hallLight = new THREE.PointLight(0xffd9a0, 0.0, 4, 2);
    this.hallLight.position.copy(P(X0 - 1.8, (dy0 + dy1) / 2, 2.2));
    s.add(this.hallLight);
    // door (hinged at dy1 edge)
    const door = new THREE.Group();
    door.position.copy(P(X0 - 0.02, dy1, 0));
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xcfc9bd, roughness: 0.45 });
    const panel = mesh(boxGeo(0.04, dy1 - dy0 - 0.02, dh - 0.01, 0.006), doorMat, P(0, -(dy1 - dy0) / 2, dh / 2));
    door.add(panel);
    const knob = mesh(new THREE.SphereGeometry(0.03, 20, 12), m.alu, P(0.05, -(dy1 - dy0) + 0.1, 1.0));
    door.add(knob);
    s.add(door);
    this.door = door;
    this.addInteract(door, 'door', 'Close the door');
    // door frame
    const frameMat = skirt;
    s.add(mesh(boxGeo(0.06, 0.05, dh), frameMat, P(X0 + 0.01, dy1 + 0.025, dh / 2)));
    s.add(mesh(boxGeo(0.06, 0.05, dh), frameMat, P(X0 + 0.01, dy0 - 0.025, dh / 2)));
    s.add(mesh(boxGeo(0.06, dy1 - dy0 + 0.1, 0.05), frameMat, P(X0 + 0.01, (dy0 + dy1) / 2, dh + 0.025)));

    // ---------- window
    const fm = new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.45 });
    const ft = 0.05;
    [[wx1 - wx0, 0.12, ft, (wx0 + wx1) / 2, wz0 + ft / 2], [wx1 - wx0, 0.12, ft, (wx0 + wx1) / 2, wz1 - ft / 2],
     [ft, 0.12, wz1 - wz0, wx0 + ft / 2, (wz0 + wz1) / 2], [ft, 0.12, wz1 - wz0, wx1 - ft / 2, (wz0 + wz1) / 2],
     [0.03, 0.1, wz1 - wz0, (wx0 + wx1) / 2, (wz0 + wz1) / 2]].forEach(([a, b, c, x, z]) => s.add(mesh(boxGeo(a, b, c, 0.004), fm, P(x, wy - 0.02, z))));
    s.add(mesh(boxGeo(wx1 - wx0 + 0.12, 0.22, 0.03, 0.005), fm, P((wx0 + wx1) / 2, Y1 - 0.06, wz0 - 0.015)));
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 0.0, transparent: true, opacity: 0.12, metalness: 0, clearcoat: 1 });
    s.add(mesh(boxGeo(wx1 - wx0, 0.004, wz1 - wz0), glass, P((wx0 + wx1) / 2, wy - 0.01, (wz0 + wz1) / 2), { cast: false }));
    // night outside: a painted backdrop
    this.skyTex = canvasTex(1024, 640, (g, w, h) => this.paintSky(g, w, h, 0));
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.75), new THREE.MeshBasicMaterial({ map: this.skyTex, toneMapped: true }));
    sky.position.copy(P(1.15, 3.0, 1.5)); s.add(sky);
    this.skyMesh = sky;
    // a shape that passes the window (never seen clearly)
    this.shadowShape = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.7), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.0 }));
    this.shadowShape.position.copy(P(0.4, 1.4, 1.2)); s.add(this.shadowShape);
    this.addInteract(sky, 'window', 'Look outside');

    // ---------- desk
    const desk = new THREE.Group();
    desk.add(mesh(boxGeo(1.7, 0.78, 0.035, 0.004), m.desk, P(0.05, 0.30, DZ - 0.0175)));
    for (const x of [-0.76, 0.86]) desk.add(mesh(boxGeo(0.05, 0.7, DZ), m.black, P(x, 0.30, DZ / 2 - 0.0175)));
    s.add(desk);

    // ---------- monitor
    const mx = 0, my = 0.47, sw = 0.62, sh = 0.62 * 9 / 16, mz = DZ + 0.13 + sh / 2;
    this.monitorCenter = P(mx, my - 0.005, mz);
    s.add(mesh(boxGeo(sw + 0.022, 0.03, sh + 0.022, 0.004), m.black, P(mx, my + 0.012, mz)));
    s.add(mesh(boxGeo(sw + 0.022, 0.02, 0.014, 0.003), m.black, P(mx, my - 0.002, mz - sh / 2 - 0.007)));
    s.add(mesh(boxGeo(0.05, 0.025, 0.22, 0.006), m.alu, P(mx, my + 0.06, DZ + 0.11)));
    s.add(mesh(boxGeo(0.26, 0.2, 0.012, 0.005), m.alu, P(mx, my + 0.03, DZ + 0.006)));
    this.screenGeo = new THREE.PlaneGeometry(sw, sh);
    this.screen = new THREE.Mesh(this.screenGeo, new THREE.MeshBasicMaterial({ color: 0x000000 }));
    this.screen.position.copy(P(mx, my - 0.0045, mz));
    this.screen.userData.interact = 'screen';
    s.add(this.screen);
    this.interactables.push(this.screen);
    this.screenSize = { w: sw, h: sh };
    // monitor light spill
    this.monLight = new THREE.RectAreaLight(0xbcd2ff, 9, sw, sh);
    this.monLight.position.copy(P(mx, my - 0.02, mz));
    this.monLight.lookAt(P(mx, -2, mz - 0.2));
    s.add(this.monLight);
    this.monFill = new THREE.PointLight(0xa8c0ff, 0.25, 2.5, 2);
    this.monFill.position.copy(P(mx, my - 0.35, mz - 0.05));
    s.add(this.monFill);

    // sticky notes
    const note = (lines, bg, ink, pos, rot) => {
      const t = canvasTex(256, 256, (g) => {
        g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
        g.fillStyle = ink; g.font = '46px "Patrick Hand", cursive';
        lines.forEach((l, i) => g.fillText(l, 22, 70 + i * 52));
      });
      const n = new THREE.Mesh(new THREE.PlaneGeometry(0.076, 0.076), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
      n.position.copy(pos); n.rotation.z = rot; s.add(n); return n;
    };
    this.notes = [
      note(['don\'t let', 'him get', 'lonely.'], '#ffd34d', '#3a2a00', P(mx - sw / 2 + 0.01, my - 0.03, mz + 0.06), 0.12),
    ];
    this.noteFactory = note;

    // ---------- keyboard + mouse
    const kx = -0.02, ky = 0.10;
    s.add(mesh(boxGeo(0.43, 0.135, 0.016, 0.004), m.alu, P(kx, ky, DZ + 0.008)));
    const capGeo = new RoundedBoxGeometry(0.0255, 0.009, 0.0175, 2, 0.003);
    const rows = [14, 14, 13, 12, 10];
    const count = rows.reduce((a, b) => a + b, 0) + 1;
    const caps = new THREE.InstancedMesh(capGeo, m.keycap, count);
    const mtx = new THREE.Matrix4(); let k = 0;
    rows.forEach((n, r) => {
      const pitch = 0.4 / 14;
      for (let i = 0; i < n; i++) {
        const x = kx - 0.2 + pitch * (i + 0.5) + (14 - n) * pitch / 2;
        mtx.makeTranslation(P(x, ky + 0.052 - r * 0.0195, DZ + 0.02)); caps.setMatrixAt(k++, mtx);
      }
    });
    mtx.compose(P(kx, ky + 0.052 - 5 * 0.0195, DZ + 0.02), new THREE.Quaternion(), new THREE.Vector3(5.5, 1, 1)); caps.setMatrixAt(k++, mtx);
    caps.castShadow = true; caps.receiveShadow = true; s.add(caps);
    const pad = mesh(boxGeo(0.25, 0.21, 0.003, 0.001), new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.95 }), P(0.34, 0.10, DZ + 0.0015));
    s.add(pad);
    const mouse = mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.3 }), P(0.33, 0.09, DZ + 0.012));
    mouse.scale.set(0.031, 0.02, 0.055); s.add(mouse);

    // ---------- mug
    const mugG = new THREE.Group();
    const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.04, 0.1, 48, 1, true), m.mug);
    mugBody.material.side = THREE.DoubleSide; mugBody.position.y = 0.05; mugBody.castShadow = true;
    const mugBase = new THREE.Mesh(new THREE.CircleGeometry(0.04, 48), m.mug); mugBase.rotation.x = -Math.PI / 2; mugBase.position.y = 0.001;
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.039, 48), m.coffee); coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.082;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 12, 32), m.mug); handle.position.set(-0.045, 0.052, 0); handle.castShadow = true;
    mugG.add(mugBody, mugBase, coffee, handle); mugG.position.copy(P(-0.52, 0.14, DZ)); s.add(mugG);
    this.mug = mugG;

    // ---------- phone
    this.phoneTex = canvasTex(300, 640, (g, w, h) => this.paintPhone(g, w, h, null));
    const phone = new THREE.Group();
    phone.add(mesh(boxGeo(0.074, 0.155, 0.008, 0.006), new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.05, clearcoat: 1 }), P(0, 0, 0.004)));
    this.phoneScreenMat = new THREE.MeshBasicMaterial({ map: this.phoneTex, color: 0x111111 });
    const ps = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.148), this.phoneScreenMat);
    ps.rotation.x = -Math.PI / 2; ps.position.y = 0.0085; phone.add(ps);
    phone.position.copy(P(-0.36, -0.03, DZ)); phone.rotation.y = 0.17; s.add(phone);
    this.phone = phone;
    this.phoneLight = new THREE.PointLight(0x9fb8ff, 0, 0.6, 2); this.phoneLight.position.copy(P(-0.36, -0.03, DZ + 0.08)); s.add(this.phoneLight);
    this.addInteract(phone, 'phone', 'Pick up your phone');

    // ---------- power strip (unplug)
    const strip = new THREE.Group();
    strip.add(mesh(boxGeo(0.26, 0.06, 0.035, 0.006), m.white, P(0, 0, 0.0175)));
    this.switchMat = new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff2a1a, emissiveIntensity: 2.2 });
    strip.add(mesh(boxGeo(0.025, 0.02, 0.012, 0.003), this.switchMat, P(-0.11, 0, 0.038)));
    for (let i = 0; i < 4; i++) strip.add(mesh(boxGeo(0.03, 0.03, 0.003), m.black, P(-0.07 + i * 0.05, 0, 0.036)));
    strip.position.copy(P(0.72, 0.30, DZ)); strip.rotation.y = -0.3; s.add(strip);
    this.addInteract(strip, 'power', 'Switch the PC off');
    this.powerStrip = strip;

    // ---------- mini fridge (mirrors the game)
    const fridge = new THREE.Group();
    fridge.add(mesh(boxGeo(0.5, 0.5, 0.85, 0.02), m.white, P(0, 0, 0.425)));
    fridge.add(mesh(boxGeo(0.03, 0.02, 0.25, 0.008), m.alu, P(0.18, -0.26, 0.6)));
    fridge.position.copy(P(-1.25, 0.42, 0)); s.add(fridge);

    // ---------- bed + wardrobe behind you
    const bed = new THREE.Group();
    bed.add(mesh(boxGeo(1.0, 2.0, 0.3, 0.02), m.wood, P(0, 0, 0.15)));
    bed.add(mesh(boxGeo(0.95, 1.9, 0.18, 0.05), new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.9 }), P(0, 0, 0.39)));
    bed.add(mesh(boxGeo(0.98, 1.3, 0.07, 0.03), m.fabric, P(0, -0.3, 0.5)));
    bed.add(mesh(boxGeo(0.6, 0.3, 0.13, 0.05), new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.95 }), P(0, 0.75, 0.53)));
    bed.add(mesh(boxGeo(1.0, 0.08, 0.95, 0.02), m.wood, P(0, 1.0, 0.475)));
    bed.position.copy(P(1.35, -1.25, 0)); bed.rotation.y = Math.PI; s.add(bed);
    const ward = new THREE.Group();
    ward.add(mesh(boxGeo(1.0, 0.55, 2.0, 0.01), m.wood, P(0, 0, 1.0)));
    ward.add(mesh(boxGeo(0.004, 0.01, 1.9), m.black, P(0, -0.28, 1.0)));
    for (const x of [-0.06, 0.06]) ward.add(mesh(boxGeo(0.015, 0.02, 0.2, 0.004), m.alu, P(x, -0.29, 1.05)));
    ward.position.copy(P(-0.4, -2.3, 0)); ward.rotation.y = Math.PI; s.add(ward);
    this.wardrobe = ward;

    // ---------- lights
    this.scene.add(new THREE.HemisphereLight(0x2a3550, 0x0a0806, 0.12));
    this.lamp = new THREE.SpotLight(0xffb070, 5, 0, 0.95, 0.75, 2);
    this.lamp.position.copy(P(-0.52, 0.36, 1.22)); this.lamp.target.position.copy(P(-0.35, 0.1, DZ));
    this.lamp.castShadow = true; this.lamp.shadow.mapSize.set(1024, 1024); this.lamp.shadow.bias = -0.0005; this.lamp.shadow.radius = 4;
    s.add(this.lamp, this.lamp.target);
    this.lampGlow = new THREE.PointLight(0xffa060, 0.35, 3, 2); this.lampGlow.position.copy(P(-0.5, 0.42, 1.35)); s.add(this.lampGlow);
    this.moon = new THREE.DirectionalLight(0x6f86c8, 0.35);
    this.moon.position.copy(P(2.5, 4.0, 3.2)); this.moon.target.position.copy(P(0.4, -1.0, 0.4));
    this.moon.castShadow = true; this.moon.shadow.mapSize.set(1024, 1024);
    Object.assign(this.moon.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 12 });
    s.add(this.moon, this.moon.target);
    this.flash = new THREE.SpotLight(0xfff2d0, 0, 12, 0.18, 0.5, 1.5);
    this.flash.position.copy(P(3.5, 6, 1.4)); s.add(this.flash, this.flash.target);
    this.dawnLight = new THREE.DirectionalLight(0xffb27a, 0);
    this.dawnLight.position.copy(P(2.0, 4.0, 1.8)); this.dawnLight.target.position.copy(P(0, -1, 0.8)); s.add(this.dawnLight, this.dawnLight.target);
  }

  async loadProps(onProgress) {
    const loader = new GLTFLoader();
    const items = [
      ['desk_lamp_arm_01', [-0.78, 0.50, DZ], 0.6, 1],
      ['potted_plant_02', [0.66, 0.56, DZ], 0, 0.5],
      ['alarm_clock_01', [-0.36, 0.46, DZ], 0.35, 1],
      ['croissant', [-0.42, 0.26, DZ], 1.2, 1],
      ['food_apple_01', [0.22, 0.33, DZ], 0, 1],
    ];
    let done = 0;
    await Promise.all(items.map(async ([id, [x, y, z], rz, sc]) => {
      const g = await loadPacked(loader, `./assets/${id}/`, `${id}.json`);
      const o = g.scene; o.position.copy(P(x, y, z)); o.rotation.y = rz; o.scale.setScalar(sc);
      o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
      this.scene.add(o); this[id] = o;
      onProgress?.(++done / items.length);
    }));
    this.addInteract(this.desk_lamp_arm_01, 'lamp', 'Lamp switch');
  }

  paintSky(g, w, h, dawn) {
    const top = new THREE.Color(0x05070f).lerp(new THREE.Color(0x3b4a7a), dawn);
    const bot = new THREE.Color(0x10162a).lerp(new THREE.Color(0xf2a36b), dawn);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#' + top.getHexString()); gr.addColorStop(1, '#' + bot.getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (dawn < 0.6) { // stars
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      g.fillStyle = `rgba(255,255,255,${0.8 * (1 - dawn / 0.6)})`;
      for (let i = 0; i < 140; i++) g.fillRect(rnd() * w, rnd() * h * 0.6, 1.5, 1.5);
      g.fillStyle = `rgba(240,235,210,${1 - dawn})`; g.beginPath(); g.arc(w * 0.72, h * 0.22, 18, 0, 7); g.fill();
    }
    // houses across the street
    let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let x = -20; x < w; ) {
      const bw = 90 + rnd() * 120, bh = h * (0.18 + rnd() * 0.2);
      g.fillStyle = dawn > 0.5 ? '#2a2630' : '#07080c'; g.fillRect(x, h - bh, bw, bh);
      g.beginPath(); g.moveTo(x - 8, h - bh); g.lineTo(x + bw / 2, h - bh - 40); g.lineTo(x + bw + 8, h - bh); g.fill();
      for (let i = 0; i < 3; i++) if (rnd() < 0.35 && dawn < 0.7) { g.fillStyle = '#d9a35a'; g.fillRect(x + 15 + i * 30, h - bh + 25 + (i % 2) * 30, 14, 18); }
      x += bw + 10;
    }
  }
  setDawn(t) {
    this.state.dawn = t;
    const { g, canvas } = this.skyTex.userData; this.paintSky(g, canvas.width, canvas.height, t); this.skyTex.needsUpdate = true;
    this.dawnLight.intensity = t * 2.2; this.moon.intensity = 0.35 * (1 - t);
  }

  paintPhone(g, w, h, msg) {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d2b4a'); gr.addColorStop(1, '#0b1020');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '600 76px system-ui, sans-serif';
    g.fillText(this.phoneClock || '11:00', w / 2, 150);
    if (msg) {
      g.fillStyle = msg.bad ? '#3a0d0d' : 'rgba(240,240,245,.95)'; g.beginPath(); g.roundRect(16, 220, w - 32, 120, 22); g.fill();
      g.fillStyle = msg.bad ? '#ffb3b3' : '#111'; g.textAlign = 'left'; g.font = '700 24px system-ui, sans-serif'; g.fillText(msg.from, 34, 258);
      g.font = '22px system-ui, sans-serif'; g.fillText(msg.text.slice(0, 22) + (msg.text.length > 22 ? '…' : ''), 34, 296);
    }
  }
  setPhone(msg, lit) {
    const { g, canvas } = this.phoneTex.userData; this.paintPhone(g, canvas.width, canvas.height, msg); this.phoneTex.needsUpdate = true;
    this.phoneScreenMat.color.setHex(lit ? 0xffffff : 0x111111);
    this.phoneLight.intensity = lit ? 0.25 : 0;
  }

  setLamp(on) { this.state.lamp = on; }
  flicker(seconds) { this.state.flicker = seconds; }
  setPower(on) { this.state.power = on; this.switchMat.emissiveIntensity = on ? 2.2 : 0; this.switchMat.color.setHex(on ? 0xff2a1a : 0x441010); }
  openDoor(amount) { this.state.doorTarget = amount; }
  sweepFlashlight(seconds) { this.state.flashlight = seconds; this.state.flashT = 0; }
  passShadow(seconds) { this.state.shadowPass = seconds; this.state.shadowT = 0; }

  update(dt, t) {
    const st = this.state;
    // lamp + flicker
    let lampI = st.lamp && st.power !== 'blackout' ? 1 : 0;
    if (st.flicker > 0) { st.flicker -= dt; lampI *= Math.random() < 0.35 ? 0.05 : 1; }
    this.lamp.intensity = 5 * lampI; this.lampGlow.intensity = 0.2 * lampI;
    // monitor light follows screen brightness
    this.monLight.intensity = (this.screenBrightness ?? 1) * 9; this.monFill.intensity = (this.screenBrightness ?? 1) * 0.25;
    // door swing (0 closed .. 1 open ~80deg)
    st.door += (st.doorTarget - st.door) * Math.min(1, dt * (st.doorTarget > st.door ? 0.6 : 4));
    this.door.rotation.y = st.door * 1.4;
    this.hallLight.intensity = st.door > 0.05 ? 0.6 : 0;
    // flashlight sweep across the window from outside
    if (st.flashlight > 0) {
      st.flashT += dt; st.flashlight -= dt;
      const k = st.flashT * 0.5;
      this.flash.intensity = 60; this.flash.target.position.copy(P(-1.2 + Math.sin(k) * 1.6, -1.5, 0.9 + Math.cos(k * 1.3) * 0.4));
    } else this.flash.intensity = 0;
    if (st.shadowPass > 0) {
      st.shadowT += dt; st.shadowPass -= dt;
      const k = st.shadowT / (st.shadowT + st.shadowPass);
      this.shadowShape.material.opacity = 0.9; this.shadowShape.position.copy(P(0.4 + k * 1.6, 1.4, 1.2));
    } else this.shadowShape.material.opacity = 0;
    for (const a of this.anim) a(dt, t);
  }
}
