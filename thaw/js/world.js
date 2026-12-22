// Painted materials, building kit, and the seeded area generator.
const HALF = 17;              // arena half-size in metres
const PITCH = 55 * Math.PI / 180;
const World = { uniforms: { uNoise: { value: null }, uLot: { value: null }, uThaw: { value: 0 }, uHole: { value: [new THREE.Vector4(), new THREE.Vector4()] } } };

const VERT_HEAD = 'varying vec3 vWP; varying vec3 vWN;\n';
const VERT_BODY = `#include <begin_vertex>
  vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);`;

// Watercolour wash, grime at the base, and snow settled on anything facing up.
function painted(params, snow) {
  const m = new THREE.MeshLambertMaterial(params);
  m.onBeforeCompile = s => {
    s.uniforms.uNoise = World.uniforms.uNoise; s.uniforms.uThaw = World.uniforms.uThaw; s.uniforms.uSnow = { value: snow };
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_BODY);
    s.fragmentShader = VERT_HEAD + 'uniform sampler2D uNoise; uniform float uSnow; uniform float uThaw;\n' +
      s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 sp = vWP.xz + vWP.y * vec2(.37, -.21);
      vec4 na = texture2D(uNoise, sp / 9.), nb = texture2D(uNoise, sp / 2.6 + .37);
      vec3 wash = mix(vec3(.72, .7, .84), vec3(1.2, 1.13, 1.), na.r * .65 + nb.g * .35);
      diffuseColor.rgb *= wash * mix(.62, 1., smoothstep(-.1, 1.1, vWP.y));
      float field = na.g * .68 + nb.r * .32;
      float cover = uSnow - uThaw * .16;
      float up = smoothstep(.5, .72, vWN.y);
      float edge = field - (1. - cover);
      float sn = up * smoothstep(-.012, .012, edge) * step(.01, uSnow);
      float rim = up * step(.01, uSnow) * (1. - smoothstep(.0, .05, abs(edge + .02)));
      diffuseColor.rgb *= 1. - .6 * rim * (1. - sn);
      vec4 nc = texture2D(uNoise, sp / 21. + .13);
      float lit = nc.a * .5 + na.b * .32 + nb.b * .18;
      vec3 snow = mix(vec3(.47, .52, .76), vec3(.80, .78, .90), smoothstep(.2, .48, lit)); snow = mix(snow, vec3(1.), smoothstep(.46, .66, lit));
      snow *= 1. - .22 * (1. - smoothstep(0., .07, edge));
      diffuseColor.rgb = mix(diffuseColor.rgb, snow, sn);`);
  };
  return m;
}

function groundMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, World.uniforms);
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_BODY);
    s.fragmentShader = VERT_HEAD + 'uniform sampler2D uNoise, uLot; uniform float uThaw; uniform vec4 uHole[2];\n' +
      s.fragmentShader.replace('#include <color_fragment>', `
      vec2 p = vWP.xz;
      for (int i = 0; i < 2; i++) if (p.x > uHole[i].x && p.y > uHole[i].y && p.x < uHole[i].z && p.y < uHole[i].w) discard;
      vec4 n1 = texture2D(uNoise, p / 23.), n2 = texture2D(uNoise, p / 7.3 + .21), n3 = texture2D(uNoise, p / 2.1 + .63);
      vec4 lot = texture2D(uLot, p / 64. + .5);
      float blot = n2.r * .55 + n3.g * .45;
      vec3 c = mix(vec3(.40, .29, .23), vec3(.74, .64, .53), smoothstep(.25, .72, blot));
      c = mix(c, vec3(.62, .36, .22), .4 * smoothstep(.55, .8, n1.g * .5 + n3.r * .5));
      c = mix(c, vec3(.36, .31, .36), .55 * smoothstep(.62, .75, n3.b));
      float crack = abs(n2.b - .5) + .035 * n3.a;
      c *= 1. - .55 * (1. - smoothstep(.012, .03, crack)) * smoothstep(.45, .6, n1.a);
      float melt = lot.g + uThaw * .12;
      float f = n1.r * .42 + n2.g * .36 + n3.r * .22;
      float thin = smoothstep(.33, .53, f - melt * .30 + .05);
      float deep = smoothstep(.0, .045, f - melt * .34 - .33);
      c = mix(c, vec3(.80, .74, .86), thin * .62);
      float lit = n1.a * .45 + n2.b * .35 + n3.a * .2;
      vec3 snow = mix(vec3(.56, .58, .82), vec3(.84, .80, .92), smoothstep(.2, .46, lit)); snow = mix(snow, vec3(1.), smoothstep(.46, .66, lit));
      c = mix(c, snow, deep);
      c *= mix(vec3(1.), vec3(.40, .36, .50), lot.r);
      diffuseColor.rgb = c;`);
  };
  return m;
}

World.init = function (scene) {
  const U = World.uniforms, T = Art.surfaces();
  U.uNoise.value = Art.noiseTexture();
  World.lot = new Uint8Array(256 * 256 * 4);
  U.uLot.value = new THREE.DataTexture(World.lot, 256, 256);
  U.uLot.value.magFilter = U.uLot.value.minFilter = THREE.LinearFilter;
  const mk = (map, snow, extra) => painted({ map, vertexColors: true, ...extra }, snow);
  World.mats = {
    wood: mk(T.wood, .3), dark: mk(T.dark, .56), grey: mk(T.grey, .5), metal: mk(T.metal, .6), tile: mk(T.tile, .6),
    plaster: mk(T.plaster, .4), concrete: mk(T.concrete, .5), lattice: mk(T.lattice, 0),
    paint: mk(T.blank, .42), bare: mk(T.blank, 0), snowy: mk(T.blank, .74),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    water: painted({ color: 0x35566b, vertexColors: true }, 0),
  };
  World.ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), groundMaterial());
  World.ground.receiveShadow = true;
  scene.add(World.ground);
  World.group = new THREE.Group(); scene.add(World.group);
};

// Collects boxes and simple solids, then merges them into one mesh per material.
class Kit {
  constructor(level) { this.level = level; this.parts = {}; this.ox = this.oz = 0; this.flip = false; }
  at(x, z, flip = false) { this.ox = x; this.oz = z; this.flip = flip; return this; }
  add(mat, geo, x, y, z, o = {}, uvScale) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
    if (this.flip) m.premultiply(new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
    m.premultiply(new THREE.Matrix4().makeTranslation(this.ox, 0, this.oz));
    const p = this.parts[mat] || (this.parts[mat] = { pos: [], nor: [], uv: [], col: [], idx: [] });
    const base = p.pos.length / 3, P = geo.attributes.position, N = geo.attributes.normal, V = geo.attributes.uv, e = m.elements;
    const col = new THREE.Color(o.c === undefined ? 0xffffff : o.c);
    for (let i = 0; i < P.count; i++) {
      const a = P.getX(i), b = P.getY(i), c = P.getZ(i), na = N.getX(i), nb = N.getY(i), nc = N.getZ(i);
      p.pos.push(e[0] * a + e[4] * b + e[8] * c + e[12], e[1] * a + e[5] * b + e[9] * c + e[13], e[2] * a + e[6] * b + e[10] * c + e[14]);
      p.nor.push(e[0] * na + e[4] * nb + e[8] * nc, e[1] * na + e[5] * nb + e[9] * nc, e[2] * na + e[6] * nb + e[10] * nc);
      const s = uvScale ? uvScale[Math.floor(i / 4)] : [1, 1];
      p.uv.push(V.getX(i) * s[0], V.getY(i) * s[1]); p.col.push(col.r, col.g, col.b);
    }
    const I = geo.index, n = I ? I.count : P.count;
    for (let i = 0; i < n; i += 3) {
      const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2;
      this.flip ? p.idx.push(base + a, base + c, base + b) : p.idx.push(base + a, base + b, base + c);
    }
    return this;
  }
  box(mat, x, y, z, w, h, d, o = {}) {
    const k = (o.tile || 1) * .5, fit = o.fit;
    const s = fit ? Array(6).fill([1, 1]) : [[d * k, h * k], [d * k, h * k], [w * k, d * k], [w * k, d * k], [w * k, h * k], [w * k, h * k]];
    return this.add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, o, s);
  }
  cyl(mat, x, y, z, r0, r1, h, o = {}) { return this.add(mat, new THREE.CylinderGeometry(r0, r1, h, o.seg || 8), x, y, z, o); }
  rock(mat, x, y, z, r, sy = .7, o = {}) {
    const g = new THREE.IcosahedronGeometry(r, 1), P = g.attributes.position, seed = x * 3.1 + z * 7.7;
    for (let i = 0; i < P.count; i++) {
      const a = P.getX(i), b = P.getY(i), c = P.getZ(i), k = 1 + .22 * Math.sin(a * 5 / r + seed) * Math.sin(c * 4 / r + b * 6 / r + seed * 1.7);
      P.setXYZ(i, a * k, b * k * sy, c * k);
    }
    g.computeVertexNormals();
    return this.add(mat, g, x, y, z, o);
  }
  gable(mat, x, y, z, span, rise, thick, o = {}) {
    const s = new THREE.Shape(); s.moveTo(-span, 0); s.lineTo(span, 0); s.lineTo(0, rise);
    const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }); g.rotateY(Math.PI / 2);
    const V = g.attributes.uv; for (let i = 0; i < V.count; i++) V.setXY(i, V.getX(i) * .5, V.getY(i) * .5);
    return this.add(mat, g, x, y, z, o);
  }
  solid(x0, z0, x1, z1, low = false) {
    const f = this.flip, a = f ? z0 : x0, b = f ? x0 : z0, c = f ? z1 : x1, d = f ? x1 : z1;
    const s = { x0: a + this.ox, z0: b + this.oz, x1: c + this.ox, z1: d + this.oz, low };
    this.level.solids.push(s); return s;
  }
  build() {
    for (const [name, p] of Object.entries(this.parts)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3));
      g.setIndex(p.idx);
      const m = new THREE.Mesh(g, World.mats[name]);
      m.castShadow = name !== 'water' && name !== 'glow'; m.receiveShadow = name !== 'glow';
      World.group.add(m);
    }
  }
}

// ---------- building kit ----------
const Build = {
  roof(k, mat, x, y, z, len, span, rise, o = {}) {
    const th = Math.atan2(rise, span), s = Math.hypot(rise, span);
    for (const q of [-1, 1]) {
      k.box(mat, x, y + rise / 2, z + q * span / 2, len, .16, s + .05, { rx: q * th, ...o });
      k.box('dark', x, y + .02 - .04, z + q * span, len, .14, .1);
    }
    k.box(o.ridge || 'snowy', x, y + rise + .08, z, len + .1, .26, .34, { c: 0x77727c });
    for (const q of [-1, 1]) for (const e of [-1, 1]) k.box('dark', x + e * len / 2, y + rise / 2 - .08, z + q * span / 2, .12, .24, s, { rx: q * th });
  },
  house(k, r) {
    const H = 3.3;
    k.box('plaster', -.5, H / 2, 0, 7, H, 6.4);
    k.box('dark', -.5, .5, 0, 7.06, 1, 6.46);
    k.gable('dark', 2.7, H, 0, 3.3, 2.1, .34);
    for (const z of [-3.2, -1.95, 1.95, 3.2]) k.box('dark', 3.02, H / 2, z, .22, H, .22);
    for (const x of [-4, -1.7, .6]) k.box('dark', x, H / 2, 3.22, .2, H, .2);
    k.box('dark', 3.05, H - .05, 0, .16, .26, 6.6); k.box('dark', -.5, H - .05, 3.22, 7, .22, .14);
    Build.roof(k, 'tile', -.6, H - .05, 0, 7.8, 3.8, 2.4);
    // sliding door under its own little roof
    k.box('lattice', 3.06, 1.1, -.87, .08, 2.1, 1.7, { fit: 1 }); k.box('lattice', 3.12, 1.1, .87, .08, 2.1, 1.74, { fit: 1 });
    k.box('concrete', 3.7, .07, 0, 1.4, .14, 3.8);
    k.box('tile', 3.6, 2.72, 0, 1.25, .13, 4.5, { rz: -.42 });
    for (const z of [-2.05, 2.05]) { k.box('dark', 4.05, 1.22, z, .14, 2.45, .14); k.box('dark', 3.6, 2.6, z, 1.1, .12, .12, { rz: -.42 }); }
    k.box('paint', 3.45, 1.25, -2.6, .5, .55, .42, { c: 0xc92f2b }); k.box('dark', 3.45, .5, -2.6, .12, 1, .12);
    k.box('lattice', -2.8, 1.7, 3.25, 1.7, 1.2, .06, { fit: 1 }); k.box('lattice', -.5, 1.7, 3.25, 1.7, 1.2, .06, { fit: 1 });
    k.solid(-4, -3.2, 3.15, 3.2); k.solid(3.15, -2.8, 4.15, -1.95); k.solid(3.15, 1.95, 4.15, 2.2);
    // veranda wing
    k.box('grey', -.6, .42, 4.4, 6.2, .14, 1.9);
    k.box('tile', -.6, 2.62, 3.95, 6.6, .13, 1.5, { rx: .3 });
    for (const x of [-3.5, -.6, 2.3]) { k.box('dark', x, 1.2, 4.6, .14, 2.4, .14); k.box('dark', x, .2, 5.2, .24, .4, .24); }
    k.box('paint', .9, .56, 4.95, .75, .14, .75, { c: 0x3f6690, ry: .25 });
    k.cyl('bare', -.6, 2, 5.15, .035, .035, 5.8, { rz: Math.PI / 2, c: 0x59a7a0 });
    for (const [x, c, h] of [[-2.4, 0xf4eef2, .7], [-1.6, 0xb9cbe4, .5], [.1, 0xf4eef2, .6], [1.7, 0xd96a62, .45]]) k.box('bare', x, 1.97 - h / 2, 5.16, .5, h, .03, { c });
    k.solid(-3.7, 3.2, 2.5, 5.35);
    Build.bonsai(k, 3.4, 4.5);
    for (let i = 0; i < 4; i++) k.rock('concrete', 4.8 + r.range(-.2, .3), .02, -1.6 + i * 1.05, r.range(.3, .42), .25);
  },
  shed(k, r) {
    const h = 3.7;
    k.box('metal', 0, h / 2, -3.05, 8, h, .16); k.box('metal', -3.92, h / 2, 0, .16, h, 6.2); k.box('metal', 3.92, h / 2, 0, .16, h, 6.2);
    k.box('metal', -3.1, h / 2, 3.05, 1.8, h, .16); k.box('metal', 2.75, h / 2, 3.05, 2.5, h, .16); k.box('metal', 0, h - .45, 3.05, 5, .9, .16);
    k.box('dark', -.35, 1.3, 1.4, 3.9, 2.6, .1, { c: 0x55555f }); k.box('concrete', -.35, .04, 2.3, 3.9, .08, 1.8, { c: 0x8a8894 });
    for (const x of [-2.25, 1.55]) k.box('concrete', x, 1.35, 3.1, .16, 2.7, .26, { c: 0xb9c3cc });
    k.box('concrete', -.35, 2.68, 3.12, 4, .16, .26, { c: 0xb9c3cc });
    k.box('grey', .9, .5, 1.9, .9, 1, .7); k.box('paint', -1.6, .35, 1.9, .6, .7, .6, { c: 0x4c7a5a });
    k.box('concrete', 0, .1, 0, 8.3, .2, 6.5);
    k.gable('metal', 3.84, h, 0, 3.2, 1.5, .16);
    Build.roof(k, 'snowy', 0, h, 0, 8.5, 3.4, 1.7, { c: 0x8f8a90 });
    const th = Math.atan2(1.7, 3.4);
    k.box('bare', -.2, h + .98, 1.7, 1.7, .16, 1.5, { rx: th, c: 0x39465a }); k.box('paint', -.2, h + .92, 1.7, 1.9, .2, 1.7, { rx: th, c: 0x6a7480 });
    // meters, side door, awning, window
    for (const x of [2.2, 3.1]) { k.box('paint', x, 1.75, 3.24, .5, .7, .24, { c: 0xcfd6da }); k.box('bare', x, 1.85, 3.38, .28, .26, .04, { c: 0x4b5662 }); k.box('bare', x, .8, 3.18, .06, 1.3, .06, { c: 0x6d7a84 }); }
    k.box('paint', 4.04, 1.05, 1.2, .08, 2.1, 1.1, { c: 0x7e97a8 }); k.box('bare', 4.1, 1.5, 1.2, .05, .8, .7, { c: 0x3d5468 });
    k.box('wood', 4.55, 2.45, 1.2, 1.4, .1, 2, { rz: -.42 });
    k.box('bare', 4.02, 1.9, -1.4, .08, .9, 1.7, { c: 0x33475c }); k.box('paint', 4.05, 1.9, -1.4, .08, .95, .1, { c: 0x9db0bc });
    k.box('bare', 4.75, .03, 1.2, 1.1, .05, 1.3, { c: 0x4f8f72 });
    k.box('paint', 4.35, .42, -1.2, .55, .85, .55, { c: 0xa7bcae }); k.solid(4.05, -1.5, 4.65, -.9, true);
    k.box('grey', 4.35, .7, -2.2, .1, 1.5, .7, { rz: .3 });
    k.solid(-4, -3.2, 4.05, 3.2);
  },
  hut(k, r) {
    k.box('wood', 0, 1.2, 0, 3.6, 2.4, 3.4); k.gable('wood', 1.7, 2.4, 0, 1.8, 1.2, .14);
    for (const x of [-1.8, 1.8]) for (const z of [-1.7, 1.7]) k.box('dark', x, 1.25, z, .2, 2.5, .2);
    Build.roof(k, 'tile', 0, 2.35, 0, 4.4, 2.35, 1.55);
    k.box('lattice', 1.84, .95, 0, .06, 1.9, 1.4, { fit: 1 }); k.box('lattice', 0, 1.4, 1.74, 1.5, 1, .06, { fit: 1 });
    k.cyl('glow', 2.05, 1.95, 1.15, .17, .17, .42, { c: 0xffb45e }); k.solid(-1.9, -1.8, 1.9, 1.8);
  },
  canal(k, r, L) {
    const w = 3.4, l = 8.4;
    L.holes.push([k.ox - w / 2, k.oz - l / 2, k.ox + w / 2, k.oz + l / 2]);
    for (const [x, z, a, b] of [[-w / 2 - .1, 0, .3, l + .5], [w / 2 + .1, 0, .3, l + .5], [0, -l / 2 - .1, w, .3], [0, l / 2 + .1, w, .3]]) k.box('concrete', x, -.65, z, a, 1.7, b, { c: 0x8b8792 });
    k.box('water', 0, -1.25, 0, w, .1, l);
    k.cyl('metal', .9, -.75, .5, .17, .17, l * .8, { rx: Math.PI / 2, c: 0x7b8894 });
    k.cyl('metal', .2, -.75, -2.7, .17, .17, 1.4, { rz: Math.PI / 2, c: 0x7b8894 });
    for (let i = 0; i < 14; i++) k.rock('snowy', -w / 2 + r.range(.1, .7), -1 + r.range(0, .5), r.range(-l / 2 + .4, l / 2 - .4), r.range(.22, .45), .8, { c: 0x7f7d86 });
    for (let i = 0; i < 9; i++) Build.tuft(k, r.range(-w / 2 + .2, w / 2 - .4), -1.1, r.range(-l / 2 + .5, l / 2 - .5), r, r.pick([0x7f9a3e, 0x5e8a58, 0x9db25a]));
    Build.rail(k, -w / 2 - .25, -l / 2 - .2, -w / 2 - .25, l / 2 + .2);
    k.solid(-w / 2 - .3, -l / 2 - .25, w / 2 + .25, l / 2 + .25, true);
  },
  lumber(k, r) {
    for (let i = 0; i < 5; i++) k.box('wood', -.9 + (i % 3) * .55, .2 + (i > 2 ? .33 : 0), r.range(-.15, .15), .5, .32, 3.8, { ry: r.range(-.05, .05) });
    for (let i = 0; i < 6; i++) k.box('wood', 1.7, .14 + i * .2, .4, 1.9, .16, 1.9, { ry: r.range(-.06, .06) + (i === 5 ? .3 : 0) });
    k.solid(-1.3, -1.9, .7, 1.9, true); k.solid(.7, -.6, 2.7, 1.4);
    Build.cinder(k, 1.2, -1.1, r);
  },
  cinder(k, x, z, r) {
    for (let i = 0; i < 3; i++) {
      const y = .15 + (i === 2 ? .3 : 0), X = x + (i % 2) * .5 - (i === 2 ? .1 : 0), ry = r.range(-.2, .2);
      k.box('concrete', X, y, z, .42, .28, .72, { ry, c: 0x9a98a4 });
      for (const q of [-.2, 0, .2]) k.box('bare', X, y + .02, z + q, .2, .27, .12, { ry, c: 0x35323d });
    }
  },
  pallets(k, x, z, r) {
    const n = r.int(3, 6);
    for (let i = 0; i < n; i++) {
      const ry = r.range(-.07, .07);
      for (let j = 0; j < 5; j++) k.box('grey', x - .6 + j * .3, .24 + i * .22, z, .24, .05, 1.3, { ry });
      for (const q of [-.5, 0, .5]) k.box('grey', x, .14 + i * .22, z + q, 1.4, .13, .14, { ry });
    }
    k.solid(x - .75, z - .7, x + .75, z + .7, n < 4);
  },
  scaffold(k, x, z, r) {
    for (let i = 0; i < 3; i++) {
      const X = x + i * .16;
      for (const q of [-1.2, -.4, .4, 1.2]) k.cyl('bare', X, .62, z + q, .045, .045, 1.24, { c: 0x5f8a6b });
      for (const y of [.1, .65, 1.2]) k.cyl('bare', X, y, z, .045, .045, 2.7, { rx: Math.PI / 2, c: 0x6f9a78 });
      for (const q of [-1.4, 1.4]) for (const y of [.1, 1.2]) k.box('bare', X, y, z + q, .13, .13, .2, { c: 0xd9632c });
    }
    k.solid(x - .15, z - 1.5, x + .5, z + 1.5, true);
  },
  cone(k, x, z) {
    k.box('bare', x, .05, z, .62, .1, .62, { c: 0x9c2a2c, ry: .2 }); k.cyl('bare', x, .45, z, .05, .22, .75, { c: 0xd23b36 }); k.cyl('bare', x, .45, z, .115, .155, .16, { c: 0xf6ece8 });
  },
  bonsai(k, x, z) {
    k.cyl('bare', x, .16, z, .3, .22, .32, { c: 0x5a2b30 }); k.cyl('dark', x, .5, z, .06, .09, .6, { rz: .2 });
    for (const [a, b, c, s] of [[0, .9, 0, .42], [-.32, .75, .1, .3], [.3, .7, -.1, .3], [.05, 1.2, 0, .27]]) k.rock('snowy', x + a, b, z + c, s, .6, { c: 0x5d6b52 });
  },
  tuft(k, x, y, z, r, c) {
    for (let i = 0; i < 6; i++) k.add('bare', new THREE.ConeGeometry(.045, r.range(.5, .9), 3), x + r.range(-.12, .12), y + .3, z + r.range(-.12, .12), { rx: r.range(-.6, .6), rz: r.range(-.6, .6), c });
  },
  rail(k, x0, z0, x1, z1) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.1)), ry = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= n; i++) { const t = i / n; k.cyl('bare', lerp(x0, x1, t), .5, lerp(z0, z1, t), .085, .085, 1.05, { c: 0x9c5648 }); k.cyl('snowy', lerp(x0, x1, t), 1.05, lerp(z0, z1, t), .1, .1, .1, { c: 0xffffff }); }
    for (const y of [.45, .85]) k.cyl('bare', (x0 + x1) / 2, y, (z0 + z1) / 2, .04, .04, L, { rx: Math.PI / 2, ry, c: 0x8a4c40 });
  },
  stones(k, x0, z0, x1, z1, r, size = .36) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / (size * 1.45));
    for (let i = 0; i <= n; i++) { const t = i / Math.max(1, n); k.rock('snowy', lerp(x0, x1, t) + r.range(-.08, .08), size * .3, lerp(z0, z1, t) + r.range(-.08, .08), size * r.range(.8, 1.2), .75, { c: 0x86838c }); }
  },
  pine(k, x, z, r) {
    const s = r.range(.9, 1.45);
    k.cyl('dark', x, .5 * s, z, .16 * s, .22 * s, 1.2 * s);
    for (let i = 0; i < 4; i++) {
      const g = new THREE.ConeGeometry((1.5 - i * .3) * s, 1.35 * s, 9, 1), P = g.attributes.position;
      for (let j = 0; j < P.count; j++) if (P.getY(j) < 0) { const q = .82 + .32 * Math.abs(Math.sin(j * 2.4 + x)); P.setX(j, P.getX(j) * q); P.setZ(j, P.getZ(j) * q); }
      g.computeVertexNormals(); k.add('snowy', g, x, (1.2 + i * .8) * s, z, { c: 0x44695e, ry: i });
    }
  },
  bush(k, x, z, r) { for (let i = 0; i < 3; i++) k.rock('snowy', x + r.range(-.4, .4), .3, z + r.range(-.4, .4), r.range(.35, .6), .8, { c: 0x5d7a5a }); },
  torii(k, x, z) {
    const c = 0xc93a2c;
    for (const q of [-1.7, 1.7]) { k.cyl('bare', x, 1.6, z + q, .15, .19, 3.2, { c }); k.cyl('bare', x, .2, z + q, .24, .26, .4, { c: 0x37303c }); }
    k.box('bare', x, 2.55, z, .2, .24, 4.1, { c }); k.box('paint', x, 3.25, z, .42, .3, 5, { c }); k.box('snowy', x, 3.46, z, .56, .14, 5.3, { c: 0x4a3a42 });
    k.box('bare', x, 2.9, z, .16, .5, .5, { c: 0x37303c });
    k.solid(x - .25, z - 1.95, x + .25, z - 1.45); k.solid(x - .25, z + 1.45, x + .25, z + 1.95);
  },
  vending(k) {
    k.box('paint', 0, 1, 0, 1.3, 2, .85, { c: 0xc8303a }); k.box('glow', 0, 1.35, .44, 1.1, .95, .03, { c: 0xfff1d0 });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) k.cyl('bare', -.42 + i * .21, 1.15 + j * .42, .47, .07, .07, .26, { c: [0x2f7fc4, 0xe0b02e, 0x3c9a5e, 0xd9503f, 0xf2f2f2][(i + j * 2) % 5] });
    k.box('bare', 0, .42, .45, .8, .25, .04, { c: 0x2a2028 }); k.box('snowy', 0, 2.05, 0, 1.4, .14, .95, { c: 0xc8303a });
    k.solid(-.7, -.45, .7, .5);
  },
};

// ---------- area generator ----------
World.themes = {
  day: { sun: 0xfff0dc, sunI: 2.8, sky: 0xbccaff, soil: 0xa98f8c, amb: 1.5, sprite: [1, 1, 1], warm: [1.1, 1.01, .9], cold: [.30, .52, .95], vig: .95, night: 0 },
  dusk: { sun: 0xffbd8c, sunI: 2.7, sky: 0x9f9cf0, soil: 0x8a6a80, amb: 1.6, sprite: [1, .87, .84], warm: [1.12, .99, .86], cold: [.42, .38, .78], vig: .95, night: .35 },
  night: { sun: 0x8fb0ff, sunI: 1.35, sky: 0x6f86d0, soil: 0x4a4668, amb: .95, sprite: [.74, .8, 1], warm: [1.12, 1, .86], cold: [.3, .42, .85], vig: 1, night: 1 },
};
const PLACES = {
  day: ['The yard', 'Lumber lane', 'The foreman\'s lot'],
  dusk: ['Orchard row', 'Canal bend', 'The widow\'s garden'],
  night: ['Lantern street', 'The upper sheds', 'The last thaw'],
};
World.themeOf = stage => stage < 3 ? 'day' : stage < 6 ? 'dusk' : 'night';
World.nameOf = stage => PLACES[World.themeOf(stage)][stage % 3];

World.generate = function (seed, stage) {
  const r = makeRng(seed * 7919 + stage * 104729 + 13);
  for (const m of [...World.group.children]) { m.geometry.dispose(); World.group.remove(m); }
  const boss = stage % 3 === 2;
  const L = { solids: [], holes: [], props: [], gates: [], vend: null, stage, boss, theme: World.themeOf(stage), name: World.nameOf(stage), spawn: { x: 0, z: 0 } };
  const k = new Kit(L), used = [];
  const rect = (cx, cz, hw, hd) => ({ x0: cx - hw, z0: cz - hd, x1: cx + hw, z1: cz + hd });
  const free = (a, gap) => a.x0 > -HALF + .8 && a.z0 > -HALF + .8 && a.x1 < HALF - .8 && a.z1 < HALF - .8 && !used.some(b => a.x0 - gap < b.x1 && a.x1 + gap > b.x0 && a.z0 - gap < b.z1 && a.z1 + gap > b.z0);
  used.push(rect(0, 0, 3, 3), rect(-HALF, 0, 3.5, 3), rect(0, -HALF, 3, 3.5)); // start and both exits stay open

  const kinds = { house: [5.4, 5.4, .6, .9], shed: [5, 3.9, .3, .2], hut: [2.4, 2.3, 0, 0], canal: [2.2, 4.6, 0, 0], lumber: [2.2, 2.1, .7, 0] };
  const put = (kind, cx, cz, flip, gap = 2.4) => {
    let [hw, hd, ox, oz] = kinds[kind]; if (flip) [hw, hd, ox, oz] = [hd, hw, oz, ox];
    const a = rect(cx + ox, cz + oz, hw, hd); if (gap >= 0 && !free(a, gap)) return false;
    used.push(a); k.at(cx, cz, flip && kind !== 'canal'); Build[kind](k, r, L); return true;
  };
  if (stage === 0) {
    // The opening yard: house to the left, open shed upper right, lumber below, canal at the right.
    put('house', -7.2, 6.8, false, -1); put('shed', 4.6, -9.4, false, -1); put('lumber', 8.4, 5.2, false, -1); put('canal', 13.2, -.5, false, -1); put('hut', -11.5, -10.5, false, -1);
    k.at(0, 0); Build.pallets(k, -3.3, -7.2, r); Build.scaffold(k, -1.9, -8, r); Build.cone(k, -.9, -5.5); Build.cinder(k, -2.6, -5.6, r);
    k.solid(-2.9, -6, -1.8, -5.2, true); used.push(rect(-2.6, -7, 2.4, 2.6));
  } else {
    const want = boss ? ['hut', 'lumber', 'hut'] : r.pick([['house', 'shed', 'hut', 'lumber'], ['house', 'canal', 'shed', 'lumber'], ['shed', 'shed', 'canal', 'hut'], ['house', 'hut', 'canal', 'lumber', 'hut'], ['house', 'house', 'lumber']]);
    for (const kind of want) for (let t = 0; t < 90; t++) if (put(kind, r.range(-13, 13), r.range(-13, 13), r.chance(.5))) break;
  }
  k.at(0, 0);
  // vending machine, somewhere it can be seen
  for (let t = 0; t < 200 && !L.vend; t++) {
    const x = stage === 0 ? 1.5 : r.range(-9, 9), z = stage === 0 ? 11 : r.range(-9, 9), a = rect(x, z, .9, .7);
    if (free(a, 1.1)) { used.push(a); k.at(x, z); Build.vending(k); L.vend = { x, z: z + 1.05, bx: x, bz: z }; }
  }
  // scattered clutter
  k.at(0, 0);
  const clutter = boss ? 6 : 13;
  for (let i = 0, t = 0; i < clutter && t < 300; t++) {
    const x = r.range(-15, 15), z = r.range(-15, 15), kind = r.pick(['pallets', 'scaffold', 'cinder', 'stones', 'bush', 'cone', 'bonsai']);
    const [hw, hd] = { pallets: [.8, .8], scaffold: [.5, 1.6], stones: [1.6, .5] }[kind] || [.6, .6];
    const a = rect(x, z, hw, hd); if (!free(a, 1.25)) continue;
    used.push(a); i++;
    if (kind === 'stones') { Build.stones(k, x - 1.3, z, x + 1.3, z, r); k.solid(x - 1.6, z - .35, x + 1.6, z + .35, true); }
    else if (kind === 'bush') { Build.bush(k, x, z, r); k.solid(x - .5, z - .5, x + .5, z + .5, true); }
    else if (kind === 'cinder') { Build.cinder(k, x - .2, z, r); k.solid(x - .5, z - .4, x + .6, z + .4, true); }
    else Build[kind](k, x, z, r);
  }
  // breakables: crates hold scrap, red drums explode
  for (let i = 0, t = 0; i < (boss ? 8 : 12) && t < 300; t++) {
    const x = r.range(-15, 15), z = r.range(-15, 15), a = rect(x, z, .5, .5); if (!free(a, .9)) continue;
    used.push(a); i++;
    L.props.push({ kind: r.chance(boss ? .5 : .42) ? 'drum' : 'crate', x, z, hp: 24, ry: r.range(-.3, .3) });
  }
  // edges: low rails and stones toward the camera, trees and rooftops behind
  const E = HALF;
  Build.rail(k, E, -E, E, E); Build.rail(k, -E, E, E, E); Build.stones(k, E + .7, -E, E + .7, E, r, .55); Build.stones(k, -E, E + .7, E, E + .7, r, .55);
  for (const [a, b] of [[-E, -2.1], [2.1, E]]) { Build.stones(k, a, -E, b, -E, r, .55); Build.stones(k, -E, a, -E, b, r, .55); }
  Build.torii(k, -E, 0); k.at(0, -E, true); Build.torii(k, 0, 0); k.at(0, 0);
  k.solid(-E - 2, -E - 2, -E + .35, -1.9); k.solid(-E - 2, 1.9, -E + .35, E + 2); k.solid(-E - 2, -E - 2, -1.9, -E + .35); k.solid(1.9, -E - 2, E + 2, -E + .35);
  k.solid(E - .15, -E - 2, E + 2, E + 2, true); k.solid(-E - 2, E - .15, E + 2, E + 2, true);
  L.gates.push({ x: -E, z: 0, bar: k.solid(-E - 1, -1.6, -E + .2, 1.6) }, { x: 0, z: -E, bar: k.solid(-1.6, -E - 1, 1.6, -E + .2) });
  for (const s of [-1, 1]) for (const f of [false, true]) {
    let p = s * 5.5; const kind = r.pick(['house', 'shed', 'hut']), w = kinds[kind][1];
    if (r.chance(.75)) { k.at(f ? p + s * w * .8 : -E - 7, f ? -E - 7 : p + s * w * .8, f); const n = L.solids.length; Build[kind](k, r, L); L.solids.length = n; }
  }
  k.at(0, 0);
  for (let i = 0; i < 80; i++) {
    const d = r.range(2.5, 17), a = r.range(-E - 8, E + 8), side = i % 4;
    const [x, z] = side === 0 ? [-E - d, a] : side === 1 ? [a, -E - d] : side === 2 ? [E + d + 1, a] : [a, E + d + 1];
    if (side < 2) { if (Math.abs(a) > 3.2 && d > 5) Build.pine(k, x, z, r); else if (Math.abs(a) > 3.2) Build.bush(k, x, z, r); }
    else d > 6 ? Build.pine(k, x + (side === 2 ? 3 : 0), z + (side === 3 ? 3 : 0), r) : Build.bush(k, x, z, r);
  }
  k.build();

  // contact shade (R) and trodden ground (G)
  const N = 256, lot = World.lot, ao = new Float32Array(N * N), px = v => clamp(Math.round((v + 32) * 4), 0, N - 1);
  for (const s of L.solids) if (!L.gates.some(g => g.bar === s) && Math.abs(s.x0) < E + 1 && Math.abs(s.z0) < E + 1) for (let y = px(s.z0); y <= px(s.z1); y++) for (let x = px(s.x0); x <= px(s.x1); x++) ao[y * N + x] = 1;
  for (let pass = 0; pass < 3; pass++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const src = ao.slice(); for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) { let v = 0; for (let q = -2; q <= 2; q++) v += src[(y + dy * q) * N + x + dx * q]; ao[y * N + x] = v / 5; }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const wx = x / 4 - 32, wz = y / 4 - 32, d = Math.min(Math.hypot(wx, wz) / 13, Math.abs(wz) / 4 + (wx > 0 ? 2 : 0), Math.abs(wx) / 4 + (wz > 0 ? 2 : 0)), i = (y * N + x) * 4;
    lot[i] = 255 * Math.min(1, ao[y * N + x] * .9); lot[i + 1] = 255 * clamp(1.15 - d, 0, 1); lot[i + 3] = 255;
  }
  World.uniforms.uLot.value.needsUpdate = true;
  World.uniforms.uHole.value.forEach((v, i) => L.holes[i] ? v.set(...L.holes[i]) : v.set(0, 0, 0, 0));
  L.nav = new Nav(L);
  return L;
};

// Grid distance field from the player; the horde walks downhill on it.
class Nav {
  constructor(level) { this.c = .7; this.n = Math.ceil((HALF * 2 + 2) / this.c); this.o = -HALF - 1; this.level = level; this.dist = new Int16Array(this.n * this.n); this.q = new Int32Array(this.n * this.n); this.bake(); }
  bake() {
    const { n, c, o } = this; this.wall = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = o + (i + .5) * c, z = o + (j + .5) * c;
      if (Math.abs(x) > HALF - .4 || Math.abs(z) > HALF - .4 || this.level.solids.some(s => x > s.x0 - .38 && x < s.x1 + .38 && z > s.z0 - .38 && z < s.z1 + .38)) this.wall[j * n + i] = 1;
    }
  }
  cell(x, z) { const i = clamp(Math.floor((x - this.o) / this.c), 0, this.n - 1), j = clamp(Math.floor((z - this.o) / this.c), 0, this.n - 1); return j * this.n + i; }
  flood(x, z) {
    const { n, dist, q, wall } = this; dist.fill(-1); let h = 0, t = 0; const s = this.cell(x, z); dist[s] = 0; q[t++] = s;
    while (h < t) { const a = q[h++], d = dist[a] + 1, i = a % n; for (const b of [i ? a - 1 : -1, i < n - 1 ? a + 1 : -1, a - n, a + n]) if (b >= 0 && b < n * n && dist[b] < 0 && !wall[b]) { dist[b] = d; q[t++] = b; } }
  }
  clear(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), k = Math.ceil(d / .35);
    for (let i = 1; i < k; i++) if (this.wall[this.cell(lerp(x0, x1, i / k), lerp(z0, z1, i / k))]) return false;
    return true;
  }
  step(x, z, out) {
    const { n, dist, wall } = this, a = this.cell(x, z), i = a % n, j = (a / n) | 0; let best = dist[a] < 0 ? 9999 : dist[a], bi = 0, bj = 0;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) {
      const p = i + u, q = j + v; if (p < 0 || q < 0 || p >= n || q >= n || (!u && !v)) continue;
      const b = q * n + p; if (dist[b] < 0 || (u && v && (wall[j * n + p] || wall[q * n + i]))) continue;
      const d = dist[b] + (u && v ? .4 : 0); if (d < best) { best = d; bi = u; bj = v; }
    }
    if (!bi && !bj) return false;
    out.x = this.o + (i + bi + .5) * this.c - x; out.z = this.o + (j + bj + .5) * this.c - z; return true;
  }
}
