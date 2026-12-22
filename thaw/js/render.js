// Renderer, camera, ink-and-wash post pass, particles and other pooled visuals.
const Gfx = { shake: 0, hurt: 0, viewH: 17, quality: 1, t: 0 };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const RIGHT = { x: Math.SQRT1_2, z: -Math.SQRT1_2 }, UP = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };
const screenAngle = (x, z) => Math.atan2(-(x * UP.x + z * UP.z), x * RIGHT.x + z * RIGHT.z);

Gfx.init = function (canvas) {
  const R = Gfx.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.autoClear = true;
  const S = Gfx.scene = new THREE.Scene(); S.background = new THREE.Color(0x8fa6cc);
  Gfx.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 90); Gfx.focus = V3(0, 0, 0);
  Gfx.sun = new THREE.DirectionalLight(0xffffff, 3); Gfx.sun.castShadow = true;
  const sc = Gfx.sun.shadow; sc.mapSize.set(2048, 2048); Object.assign(sc.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 80 }); sc.bias = -.0006; sc.normalBias = .03; sc.radius = 3;
  Gfx.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.5); S.add(Gfx.sun, Gfx.sun.target, Gfx.hemi);
  Gfx.lamp = new THREE.PointLight(0xffb566, 0, 9, 1.4); Gfx.flash = new THREE.PointLight(0xffa040, 0, 9, 1.5); Gfx.vendLight = new THREE.PointLight(0xfff0d0, 0, 7, 1.5);
  S.add(Gfx.lamp, Gfx.flash, Gfx.vendLight);

  // post
  const V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const pass = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: 'varying vec2 vUv;\n' + f, depthTest: false, depthWrite: false });
  Gfx.bright = pass({ t: { value: null } }, 'uniform sampler2D t; void main(){ vec3 c = min(texture2D(t, vUv).rgb, vec3(4.)); float l = dot(c, vec3(.3,.55,.15)); gl_FragColor = vec4(c * smoothstep(.72, 1.25, l), 1.); }');
  Gfx.blur = pass({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * .2;
    c += (texture2D(t, vUv + d * 1.4).rgb + texture2D(t, vUv - d * 1.4).rgb) * .19; c += (texture2D(t, vUv + d * 3.3).rgb + texture2D(t, vUv - d * 3.3).rgb) * .13; c += (texture2D(t, vUv + d * 5.6).rgb + texture2D(t, vUv - d * 5.6).rgb) * .08; gl_FragColor = vec4(c, 1.); }`);
  Gfx.final = pass({
    t: { value: null }, z: { value: null }, b: { value: null }, n: World.uniforms.uNoise, px: { value: new THREE.Vector2() }, unit: { value: 1 }, asp: { value: 1 }, pan: { value: new THREE.Vector2() },
    warm: { value: V3(1, 1, 1) }, cold: { value: V3(.4, .5, .9) }, vig: { value: 1 }, night: { value: 0 }, hurt: { value: 0 }, time: { value: 0 },
  }, `uniform sampler2D t, z, b, n; uniform vec2 px, pan; uniform float unit, asp, vig, night, hurt, time; uniform vec3 warm, cold;
    float dep(vec2 o){ return texture2D(z, vUv + o * px).r * 89.; }
    void main(){
      vec3 c = texture2D(t, vUv).rgb;
      float d = dep(vec2(0.));
      float e = max(abs(dep(vec2(-1.,0.)) + dep(vec2(1.,0.)) - 2. * d), abs(dep(vec2(0.,-1.)) + dep(vec2(0.,1.)) - 2. * d)) / unit;
      float ink = smoothstep(.7, 2.6, e);
      c = mix(c, c * vec3(.25, .17, .22), ink * .82);
      c += texture2D(b, vUv).rgb * .62;
      vec2 q = (vUv - .5) * vec2(asp, 1.); q *= min(1., 1.5 / asp) * 1.0; float r = length(q);
      vec2 w = q * .16 + pan;
      float mist = texture2D(n, w + time * vec2(.004, .002)).r * .6 + texture2D(n, w * 2.3 - time * vec2(.006, .001)).g * .4;
      c = mix(c, vec3(.92, .94, 1.05) * mix(1., .28, night), smoothstep(.58, .86, mist) * (.1 + .5 * smoothstep(.3, .85, r)));
      c *= mix(warm, vec3(1.), smoothstep(.0, .62, r));
      float v = smoothstep(.36, .98, r + (mist - .5) * .16) * vig;
      float l = dot(c, vec3(.3, .55, .15));
      c = mix(c, (cold * (l * 1.05 + .045)), v * .86) * (1. - .42 * v * v);
      c = mix(c, vec3(.75, .03, .09) * (l * .6 + .3), hurt * smoothstep(.25, .85, r) * .8);
      c = c * (1. + c * .12); c = mix(vec3(dot(c, vec3(.3,.55,.15))), c, 1.13);
      c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .38);
      c += (texture2D(n, vUv * vec2(asp, 1.) * 3.1).b - .5) * .035;
      gl_FragColor = vec4(c, 1.);
    }`);
  Gfx.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), Gfx.final); Gfx.quad.frustumCulled = false;
  Gfx.quadScene = new THREE.Scene(); Gfx.quadScene.add(Gfx.quad); Gfx.quadCam = new THREE.Camera();

  // particles
  const N = Gfx.pN = 1400, pg = new THREE.BufferGeometry(); Gfx.parts = Array.from({ length: N }, () => ({ life: 0 })); Gfx.pi = 0;
  Gfx.pPos = new Float32Array(N * 3); Gfx.pCol = new Float32Array(N * 4); Gfx.pSize = new Float32Array(N);
  pg.setAttribute('position', new THREE.BufferAttribute(Gfx.pPos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(Gfx.pCol, 4)); pg.setAttribute('size', new THREE.BufferAttribute(Gfx.pSize, 1));
  Gfx.pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { u: { value: 60 } },
    vertexShader: 'attribute vec4 color; attribute float size; uniform float u; varying vec4 c; void main(){ c = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = size * u; }',
    fragmentShader: 'varying vec4 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1. || c.a <= 0.) discard; gl_FragColor = vec4(c.rgb, c.a * (1. - smoothstep(.55, 1., d))); }',
  });
  Gfx.points = new THREE.Points(pg, Gfx.pMat); Gfx.points.frustumCulled = false; Gfx.points.renderOrder = 8; S.add(Gfx.points);
  // falling snow, wrapped around the camera
  const F = 420, fg = new THREE.BufferGeometry(), fp = new Float32Array(F * 3), rr = makeRng(3); for (let i = 0; i < fp.length; i++) fp[i] = rr();
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  Gfx.fMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { u: { value: 60 }, time: { value: 0 }, at: { value: V3(0, 0, 0) } },
    vertexShader: `uniform float u, time; uniform vec3 at; varying float a; void main(){ vec3 s = vec3(44., 14., 44.); vec3 p = position * s; p.y -= time * (1. + position.x * 1.1); p.x += time * .7 + sin(time * .8 + position.z * 40.) * .5; p.z += time * .25;
      p.xz = mod(p.xz - at.xz, s.xz) + at.xz - s.xz * .5; p.y = mod(p.y, s.y); a = .35 + .6 * position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); gl_PointSize = u * (.05 + .11 * position.x * position.x + (position.z > .96 ? .35 : 0.)); if (position.z > .96) a = .22; }`,
    fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1.05), a * (1. - smoothstep(.3, 1., d))); }',
  });
  const flakes = new THREE.Points(fg, Gfx.fMat); flakes.frustumCulled = false; flakes.renderOrder = 9; S.add(flakes);

  // instanced pools
  const inst = (geo, mat, n, order = 3) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.renderOrder = order; m.count = 0; m.setColorAt(0, new THREE.Color(1, 1, 1)); S.add(m); return m; };
  const splat = canvasTexture(128, 128, c => { const r = makeRng(9); c.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * r() * 52, q = r.range(2, 17) * (1 - d / 70); c.beginPath(); c.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, q, 0, TAU); c.fill(); } }, false);
  Gfx.decals = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: splat, transparent: true, depthWrite: false, opacity: .82, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 240, 1); Gfx.decals.receiveShadow = true; Gfx.di = 0;
  Gfx.prints = inst(new THREE.CircleGeometry(.12, 7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5b4f6e, transparent: true, depthWrite: false, opacity: .34 }), 300, 1); Gfx.fi = 0;
  Gfx.shots = inst(new THREE.BoxGeometry(1, .13, .13), new THREE.MeshBasicMaterial(), 400);
  Gfx.orbs = inst(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial(), 400);
  Gfx.coins = inst(new THREE.CylinderGeometry(.15, .15, .07, 8).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffc845, emissive: 0x7a4a00 }), 260); Gfx.coins.castShadow = true;
  Gfx.flasks = inst(new THREE.CylinderGeometry(.16, .18, .5, 8), new THREE.MeshLambertMaterial({ color: 0xe0364a, emissive: 0x4a0610 }), 30); Gfx.flasks.castShadow = true;
  Gfx.lanterns = inst(new THREE.SphereGeometry(.24, 10, 8).scale(1, 1.25, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .62, .22) }), 8);
  Gfx.discs = []; Gfx.discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2); Gfx.ringGeo = new THREE.RingGeometry(.94, 1, 48).rotateX(-Math.PI / 2);

  // sprites
  const st = 1 / Math.cos(PITCH); Gfx.quads8 = Art.quads(8, st); Gfx.quads16 = Art.quads(16, st);
  Gfx.looks = {};
  addEventListener('resize', Gfx.resize); Gfx.resize();
};

Gfx.look = function (id) {
  if (Gfx.looks[id]) return Gfx.looks[id];
  const dirs = id === 'girl' ? 16 : 8, map = Art.sheet(Art.looks[id], dirs), mk = () => new THREE.MeshBasicMaterial({ map, alphaTest: .5 });
  const ghost = new THREE.MeshBasicMaterial({ map: null, alphaMap: null, alphaTest: .5, depthFunc: THREE.GreaterDepth, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  ghost.map = map; ghost.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n diffuseColor = vec4(${id === 'girl' ? '.75,.10,.16' : '.10,.12,.24'}, .5);`); }; ghost.customProgramCacheKey = () => 'ghost' + (id === 'girl');
  const white = mk(); white.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.5, 1.2, 1.1), .75);'); }; white.customProgramCacheKey = () => 'white';
  const L = Gfx.looks[id] = { quads: dirs === 16 ? Gfx.quads16 : Gfx.quads8, dirs, base: mk(), burn: mk(), cold: mk(), white, ghost }; Gfx.tintLook(L); return L;
};
Gfx.tintLook = L => { const s = Gfx.theme ? Gfx.theme.sprite : [1, 1, 1]; L.base.color.setRGB(...s); L.burn.color.setRGB(1.5, .72, .4); L.cold.color.setRGB(.5 * s[0], .85 * s[1], 1.45); };
Gfx.sprite = function (id, scale = 1) {
  const L = Gfx.look(id), m = new THREE.Mesh(L.quads[0][0], L.base), g = new THREE.Mesh(L.quads[0][0], L.ghost);
  m.castShadow = true; m.renderOrder = 2; g.renderOrder = 1; m.scale.setScalar(scale); m.add(g); Gfx.scene.add(m);
  return { mesh: m, ghost: g, L, pose(ang, frame, mat = 'base') { const n = this.L.dirs, d = ((Math.round(ang / TAU * n) % n) + n) % n; m.geometry = g.geometry = this.L.quads[d][frame & 3]; m.material = this.L[mat]; }, free() { Gfx.scene.remove(m); } };
};

Gfx.setTheme = function (name) {
  const T = Gfx.theme = World.themes[name], F = Gfx.final.uniforms;
  Gfx.sun.color.set(T.sun); Gfx.sun.intensity = T.sunI; Gfx.hemi.color.set(T.sky); Gfx.hemi.groundColor.set(T.soil); Gfx.hemi.intensity = T.amb;
  F.warm.value.set(...T.warm); F.cold.value.set(...T.cold); F.vig.value = T.vig; F.night.value = T.night;
  for (const L of Object.values(Gfx.looks)) Gfx.tintLook(L);
};

Gfx.resize = function () {
  const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2) * Gfx.quality;
  Gfx.w = w; Gfx.h = h; Gfx.r.setPixelRatio(d); Gfx.r.setSize(w, h, false);
  const W = Math.max(2, Math.round(w * d)), H = Math.max(2, Math.round(h * d));
  for (const k of ['rt', 'b1', 'b2']) if (Gfx[k]) { if (Gfx[k].depthTexture) Gfx[k].depthTexture.dispose(); Gfx[k].dispose(); }
  Gfx.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: Gfx.quality < .7 ? 0 : 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
  Gfx.b1 = new THREE.WebGLRenderTarget(W >> 2 || 1, H >> 2 || 1, { type: THREE.HalfFloatType, depthBuffer: false }); Gfx.b2 = Gfx.b1.clone();
  const asp = w / h, v = Gfx.viewH = Math.max(h < 480 ? 14 : 16.5, 11.5 / asp), c = Gfx.cam;
  c.left = -v * asp / 2; c.right = v * asp / 2; c.top = v / 2; c.bottom = -v / 2; c.updateProjectionMatrix();
  const F = Gfx.final.uniforms, s = Math.max(1, H / 1080); F.px.value.set(s / W, s / H); F.unit.value = v / H * s; F.asp.value = asp; Gfx.pMat.uniforms.u.value = Gfx.fMat.uniforms.u.value = H / v;
};

Gfx.place = function (x, z, jx = 0, jy = 0) {
  Gfx.focus.set(x, 0, z); const c = Math.cos(PITCH) * Math.SQRT1_2 * 42, C = Gfx.cam;
  C.position.set(x + c + RIGHT.x * jx + UP.x * jy, Math.sin(PITCH) * 42, z + c + RIGHT.z * jx + UP.z * jy); C.lookAt(C.position.x - c, 0, C.position.z - c); C.updateMatrixWorld();
  const g = 42 / 2048 * 8, sx = Math.round(x / g) * g, sz = Math.round(z / g) * g; Gfx.sun.target.position.set(sx, 0, sz); Gfx.sun.position.set(sx - 13, 31, sz + 20);
  Gfx.fMat.uniforms.at.value.set(x, 0, z); Gfx.final.uniforms.pan.value.set((x * RIGHT.x + z * RIGHT.z) / Gfx.viewH * .16, (x * UP.x + z * UP.z) * .82 / Gfx.viewH * .16);
};
Gfx.project = function (x, y, z) { const v = Gfx._v || (Gfx._v = V3(0, 0, 0)); v.set(x, y, z).project(Gfx.cam); return { x: (v.x + 1) / 2 * Gfx.w, y: (1 - v.y) / 2 * Gfx.h }; };
Gfx.unproject = function (sx, sy, y) { const a = V3(sx / Gfx.w * 2 - 1, 1 - sy / Gfx.h * 2, -1).unproject(Gfx.cam), d = Gfx.cam.getWorldDirection(V3(0, 0, 0)), t = (y - a.y) / d.y; return { x: a.x + d.x * t, z: a.z + d.z * t }; };

const _col = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = V3(0, 0, 0), _s = V3(1, 1, 1), _y = V3(0, 1, 0);
Gfx.puff = function (x, y, z, col, o = {}) {
  const p = Gfx.parts[Gfx.pi = (Gfx.pi + 1) % Gfx.pN], a = Math.random() * TAU, v = (o.v || 2) * (.3 + Math.random() * .7); _col.set(col);
  Object.assign(p, { x, y, z, vx: Math.cos(a) * v + (o.vx || 0), vz: Math.sin(a) * v + (o.vz || 0), vy: (o.vy || 0) * (.4 + Math.random() * .8), g: o.g || 0, drag: o.drag || 2, life: (o.life || .5) * (.6 + Math.random() * .6), size: (o.size || .2) * (.6 + Math.random() * .8), grow: o.grow || 0, a: o.a || 1, r: _col.r * (o.lum || 1), gr: _col.g * (o.lum || 1), b: _col.b * (o.lum || 1) }); p.max = p.life;
};
Gfx.burst = (n, ...a) => { for (let i = 0; i < n; i++) Gfx.puff(...a); };
Gfx.setInst = function (mesh, i, x, y, z, ry, sx, sy, sz, col) { mesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(_y, ry), _s.set(sx, sy, sz))); if (col !== undefined) mesh.setColorAt(i, _col.set(col)); };
Gfx.splat = function (x, z, size, col) { const D = Gfx.decals, i = Gfx.di++ % 240; Gfx.setInst(D, i, x, .02 + (i % 40) * .0004, z, Math.random() * TAU, size, 1, size * (.7 + Math.random() * .3), col); D.count = Math.max(D.count, i + 1); D.instanceMatrix.needsUpdate = D.instanceColor.needsUpdate = true; };
Gfx.print = function (x, z, a) { const D = Gfx.prints, i = Gfx.fi++ % 300; Gfx.setInst(D, i, x, .015, z, a, 1.3, 1, .8); D.count = Math.max(D.count, i + 1); D.instanceMatrix.needsUpdate = true; };
Gfx.disc = function (x, z, r, time, col, solid) {
  const mk = g => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, depthWrite: false })); m.position.set(x, .05, z); m.renderOrder = 1; Gfx.scene.add(m); return m; };
  const D = { fill: mk(Gfx.discGeo), ring: mk(Gfx.ringGeo), r, t: 0, time, solid }; D.ring.scale.setScalar(r); D.ring.material.opacity = .95; Gfx.discs.push(D); return D;
};
Gfx.clearFx = function () { for (const p of Gfx.parts) p.life = 0; Gfx.decals.count = Gfx.prints.count = Gfx.di = Gfx.fi = 0; for (const d of Gfx.discs) Gfx.dropDisc(d); Gfx.discs = []; };
Gfx.dropDisc = d => { Gfx.scene.remove(d.fill, d.ring); d.fill.material.dispose(); d.ring.material.dispose(); };
Gfx.flashAt = (x, z, i, col = 0xffa040) => { Gfx.flash.position.set(x, 1.4, z); Gfx.flash.color.set(col); Gfx.flash.intensity = i; };

Gfx.update = function (dt) {
  Gfx.t += dt; Gfx.shake = Math.max(0, Gfx.shake - dt * 1.9); Gfx.hurt = Math.max(0, Gfx.hurt - dt * 2.2); Gfx.flash.intensity *= Math.exp(-dt * 14);
  for (let i = 0; i < Gfx.pN; i++) {
    const p = Gfx.parts[i]; if (p.life <= 0) { Gfx.pCol[i * 4 + 3] = 0; Gfx.pSize[i] = 0; continue; }
    p.life -= dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .05) { p.y = .05; p.vy *= -.3; p.vx *= .7; p.vz *= .7; } p.size += p.grow * dt;
    Gfx.pPos[i * 3] = p.x; Gfx.pPos[i * 3 + 1] = p.y; Gfx.pPos[i * 3 + 2] = p.z; Gfx.pCol[i * 4] = p.r; Gfx.pCol[i * 4 + 1] = p.gr; Gfx.pCol[i * 4 + 2] = p.b; Gfx.pCol[i * 4 + 3] = Math.max(0, p.a * Math.min(1, p.life / p.max * 2)); Gfx.pSize[i] = p.size;
  }
  for (const k of ['position', 'color', 'size']) Gfx.points.geometry.attributes[k].needsUpdate = true;
  Gfx.discs = Gfx.discs.filter(d => { d.t += dt; const k = Math.min(1, d.t / d.time); d.fill.scale.setScalar(Math.max(.01, d.r * (d.solid ? 1 : k))); d.fill.material.opacity = d.solid ? .3 * (1 - k) : .22 + .25 * k; if (d.solid) { d.ring.scale.setScalar(d.r * (.3 + .7 * k)); d.ring.material.opacity = 1 - k; } if (k >= 1 || d.dead) { Gfx.dropDisc(d); return false; } return true; });
};
Gfx.render = function () {
  const R = Gfx.r, F = Gfx.final.uniforms, run = (m, t, to) => { Gfx.quad.material = m; if (t) m.uniforms.t.value = t.texture; R.setRenderTarget(to); R.render(Gfx.quadScene, Gfx.quadCam); };
  Gfx.fMat.uniforms.time.value = F.time.value = Gfx.t; F.hurt.value = Gfx.hurt;
  R.setRenderTarget(Gfx.rt); R.render(Gfx.scene, Gfx.cam);
  run(Gfx.bright, Gfx.rt, Gfx.b1); const w = Gfx.b1.width, h = Gfx.b1.height;
  Gfx.blur.uniforms.d.value.set(1.5 / w, 0); run(Gfx.blur, Gfx.b1, Gfx.b2); Gfx.blur.uniforms.d.value.set(0, 1.5 / h); run(Gfx.blur, Gfx.b2, Gfx.b1);
  F.z.value = Gfx.rt.depthTexture; F.b.value = Gfx.b1.texture; run(Gfx.final, Gfx.rt, null);
};
