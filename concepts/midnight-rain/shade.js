// The light of the city. Everything in the game asks these few functions how bright it is, so it all sits in the same night.
// World: x east, y up, z south. The light pictures were worked out in Blender (make/bake.py).
import { THREE } from './load.js';
export const PTS = 8; // small lamps that come and go: flashes, police lights, fire
export const CARS = 5; // how many cars throw light on the road at once
const V4 = n => Array.from({ length: n }, () => new THREE.Vector4());
export const U = { // shared by every material
  tGround: { value: null }, tWallL: { value: null }, tCars: { value: null }, tWet: { value: null }, uBox: { value: new THREE.Vector4() }, uTop: { value: new THREE.Vector3() }, uTime: { value: 0 }, uEye: { value: new THREE.Vector3() },
  uCar: { value: V4(CARS) }, uCarDir: { value: V4(CARS) }, uCarN: { value: 0 }, uPt: { value: V4(PTS) }, uPtC: { value: Array.from({ length: PTS }, () => new THREE.Vector3()) }, uPtN: { value: 0 }, uHaze: { value: 1.2 }, uSky: { value: new THREE.Color(.046, .066, .126) }, uEnv: { value: null }, uRain: { value: 1 }, uWet: { value: 1 } };
export const LIGHT = /* glsl */`
precision highp float; precision highp sampler2DArray; precision highp samplerCube;
uniform sampler2D tGround, tCars, tWet; uniform vec4 uBox; uniform vec3 uTop; uniform float uTime, uHaze, uRain, uWet; uniform vec3 uEye, uSky; uniform vec4 uCar[${CARS}], uCarDir[${CARS}]; uniform int uCarN, uPtN; uniform vec4 uPt[${PTS}]; uniform vec3 uPtC[${PTS}];
vec2 mapUV(vec3 p) { return vec2(p.x - uBox.x, -p.z - uBox.y) / uBox.zw; }
vec3 sq(vec3 c) { return c * c; }
vec3 groundLight(vec3 p, float lod) { return sq(textureLod(tGround, mapUV(p), lod).rgb) * uTop.x; }
vec3 groundLight(vec3 p) { return sq(texture(tGround, mapUV(p)).rgb) * uTop.x; }
// light arriving from the six sides, at bonnet height
vec3 side(vec2 uv, float k) { vec2 z = vec2(410., 295.); uv = clamp(uv * z, vec2(.5), z - .5) / z; return sq(textureLod(tCars, (uv + vec2(mod(k, 3.), floor(k / 3.))) / vec2(3., 2.), 0.).rgb) * uTop.z; }
vec3 field(vec3 p, vec3 n) { vec2 uv = mapUV(p); vec3 w = n * n; return w.x * side(uv, n.x > 0. ? 0. : 1.) + w.z * side(uv, n.z < 0. ? 2. : 3.) + w.y * side(uv, n.y > 0. ? 4. : 5.); }
// headlights and tail lights of the nearest cars. uCar: x, z, heading as cos and sin. uCarDir: headlights, tail lights, spare, spare
vec3 beams(vec3 p, vec3 n, out float spec) {
  vec3 o = vec3(0.); spec = 0.;
  for (int i = 0; i < ${CARS}; i++) { if (i >= uCarN) break; vec4 c = uCar[i], d = uCarDir[i]; vec2 r = p.xz - c.xy; vec2 f = c.zw; float a = dot(r, f), b = dot(r, vec2(-f.y, f.x));
    if (a > 1.6 && a < 62.) { float t = a - 1.7, w = .95 + t * .30, s = abs(b), core = exp(-pow(s / w, 2.) * 1.6) , two = .75 + .25 * smoothstep(0., 1.2, abs(s - .5) + t * .12), h = p.y - .62; float cut = smoothstep(.02 + t * .012, -.04 - t * .05, h - .10) + .05 * exp(-h * .5); float far = 1. / (1. + t * t * .0042) * smoothstep(0., 2.4, t) * smoothstep(62., 34., a); vec3 L = normalize(vec3(-f.x, .62 / max(t, 1.) * .9, -f.y) + vec3(0., (.62 - p.y) / max(t, 1.), 0.)); float nl = n.y > .7 ? clamp(.30 + .9 / (1. + t * .22), 0., 1.) : max(dot(n, L), 0.); float q = core * two * cut * far * nl * d.x; o += vec3(1., .90, .74) * q * 1.15; }
    if (a < -1.7 && a > -13.) { float t = -a - 2.1, s = b; float q = exp(-s * s / (1.1 + t * .55)) * smoothstep(-.35, .5, t) / (1. + t * t * .20) * d.y * (n.y > .7 ? 1. : max(dot(n, vec3(f.x, .15, f.y)), 0.) * 1.3) * exp(-max(p.y - .7, 0.) * .9); o += vec3(1., .055, .02) * q * .42; }
  }
  for (int i = 0; i < ${PTS}; i++) { if (i >= uPtN) break; vec3 r = uPt[i].xyz - p; float d = dot(r, r), R = uPt[i].w * uPt[i].w; if (d < R) { float k = 1. - d / R; o += uPtC[i] * k * k * (.22 + .78 * max(dot(n, r) / sqrt(d + 1e-4), 0.)) / (1. + d * .35); } }
  return o; }
// what shines of the small lamps on something smooth. q: how small the shine is
vec3 gloss(vec3 p, vec3 n, vec3 E, float q) { vec3 o = vec3(0.); for (int i = 0; i < ${PTS}; i++) { if (i >= uPtN) break; vec3 r = uPt[i].xyz - p; float d = dot(r, r), R = uPt[i].w * uPt[i].w; if (d < R) { float k = 1. - d / R; vec3 l = r / sqrt(d + 1e-4); o += uPtC[i] * k * k / (1. + d * .35) * pow(max(dot(n, normalize(l + E)), 0.), q) * (q + 8.) * .04 * smoothstep(-.1, .2, dot(n, l)); } } return o; }
// darkness under the cars
float under(vec3 p) { float k = 1.; for (int i = 0; i < ${CARS}; i++) { if (i >= uCarN) break; vec4 c = uCar[i]; vec2 r = p.xz - c.xy, q = abs(vec2(dot(r, c.zw), dot(r, vec2(-c.w, c.z)))) - vec2(1.95, .74); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); k *= mix(.10, 1., smoothstep(-.12, .55, d)); } return k; }
// wet air: glows with whatever light is near it, and with the sky further away
vec3 skyAt(vec3 d) { float h = clamp(d.y, 0., 1.); vec3 low = uSky * vec3(1.65, 1.5, 1.32) + vec3(.016, .008, .0); return mix(low, uSky * .62, pow(h, .55)); }
vec3 air(vec3 c, vec3 p) { vec3 v = p - uEye; float d = length(v); float f = 1. - exp(-d * .0052 * uHaze - max(d - 60., 0.) * .0012 * uHaze); vec3 m = uEye + v * .55, g = groundLight(m, 5.5) * .6 + groundLight(p, 5.) * .4; float hi = exp(-max(p.y - 4., 0.) * .055); return clamp(mix(c, skyAt(vec3(0., .02 + max(v.y, 0.) / max(d, 1.), 0.)) + min(g, vec3(1.4)) * .085 * hi, f), 0., 80.); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
// lamps for this frame: lamp(x, y, z, reach, r, g, b)
export const lamps = { n: 0, clear() { this.n = 0; }, add(x, y, z, R, r, g, b) { if (this.n >= PTS) return; U.uPt.value[this.n].set(x, y, z, R); U.uPtC.value[this.n++].set(r, g, b); }, done() { U.uPtN.value = this.n; } };
export const mat = (o) => { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...o, uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: o.vertexShader, fragmentShader: LIGHT + (o.noOut ? '' : 'layout(location = 0) out vec4 O;\n') + o.fragmentShader }); m.toneMapped = false; return m; };
