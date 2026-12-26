// How people move. Nothing here is a recording: every step is worked out from how fast someone goes, where the feet must land and what the hands hold.
// Body axes: x to their left, y up, z forward. "Straight" is standing up with the arms hanging, palms in; every joint turns away from that.
import { THREE } from './load.js';
import { ARMS, HANDS, SHELLS } from './arms.js';
const V = THREE.Vector3, Q = THREE.Quaternion, sin = Math.sin, cos = Math.cos, PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const BONES = ['hips', 'belly', 'chest', 'upper', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'fingL', 'tipsL', 'thumbL', 'clavR', 'armR', 'foreR', 'handR', 'fingR', 'tipsR', 'thumbR', 'thighL', 'shinL', 'footL', 'toesL', 'thighR', 'shinR', 'footR', 'toesR', 'indL', 'intL', 'thtL', 'indR', 'intR', 'thtR', 'eyeL', 'eyeR', 'pinL', 'pitL', 'pinR', 'pitR'], B = Object.fromEntries(BONES.map((n, i) => [n, i])), N = BONES.length;
const PAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 9, 10, 9, 3, 13, 14, 15, 16, 17, 16, 0, 20, 21, 22, 0, 24, 25, 26, 9, 28, 12, 16, 31, 19, 5, 5, 9, 36, 16, 38], DOWN = new V(0, -1, 0), X = new V(1, 0, 0), Y = new V(0, 1, 0), Z = new V(0, 0, 1);
const M = new THREE.Matrix4(), a_ = new V(), b_ = new V(), c_ = new V(), d_ = new V(), e_ = new V(), f_ = new V(), g_ = new V(), h_ = new V(), q_ = new Q(), r_ = new Q(), s_ = new Q();
const frame = (y, z, q) => { a_.copy(y).normalize(); b_.copy(z).addScaledVector(a_, -z.dot(a_)).normalize(); c_.crossVectors(a_, b_); return q.setFromRotationMatrix(M.makeBasis(c_, a_, b_)); };
const hy = new V(), handq = (f, t, q) => frame(hy.copy(f).negate(), t, q); // fingers that way, thumb this way
// a body: where the joints are, and the turn that takes each limb from the way it was modelled to "straight"
export function skeleton(d) {
  const j = BONES.map(n => new V(...d.joints[n])), pre = BONES.map(() => new Q()), off = j.map((p, i) => i ? p.clone().sub(j[PAR[i]]) : p.clone()), len = (a, b) => j[B[a]].distanceTo(j[B[b]]);
  for (const s of 'LR') { const E = d.ends[s], dir = (a, b) => j[B[b + s]].clone().sub(j[B[a + s]]).normalize(), up = dir('arm', 'fore'), fo = dir('fore', 'hand'), tip = j[B['tips' + s]].clone().sub(j[B['hand' + s]]).normalize(), th = new V(...E.f2).sub(new V(...E.f5)).normalize(); pre[B['arm' + s]].setFromUnitVectors(up, DOWN);
    // the hand: fingers down, thumb side forward
    const rest = frame(tip.clone().negate(), th, new Q()); pre[B['hand' + s]].copy(rest).invert(); for (const k of ['fing', 'tips', 'thumb', 'ind', 'int', 'tht', 'pin', 'pit']) pre[B[k + s]].copy(pre[B['hand' + s]]);
    const f = pre[B['fore' + s]].setFromUnitVectors(fo, DOWN), t = th.clone().applyQuaternion(f), tw = Math.atan2(t.x, t.z); f.premultiply(new Q().setFromAxisAngle(Y, -tw * .55)); const ta = th.clone().applyQuaternion(pre[B['arm' + s]]); pre[B['arm' + s]].premultiply(new Q().setFromAxisAngle(Y, -Math.atan2(ta.x, ta.z) * .22));
    pre[B['thigh' + s]].setFromUnitVectors(dir('thigh', 'shin'), DOWN); pre[B['shin' + s]].setFromUnitVectors(dir('shin', 'foot'), DOWN); }
  const ankle = j[B.footL].y; return { j, pre, off, tall: d.tall, arm: len('armL', 'foreL'), fore: len('foreL', 'handL'), thigh: len('thighL', 'shinL'), shin: len('shinL', 'footL'), ankle, hipY: j[0].y, hipX: j[B.thighL].x, toe: len('footL', 'toesL'), leg: len('thighL', 'shinL') + len('shinL', 'footL'), k: d.tall / 1.8 };
}
// a joint in the middle of a limb: where the knee or elbow goes, and how both halves turn. fwd: 1 folds forward (elbow), -1 back (knee)
function limb(S, T, a, b, pole, fwd, qa, qb, E) {
  d_.subVectors(T, S); let L = d_.length(); const m = (a + b) * .9995; if (L > m) { T.copy(S).addScaledVector(d_, m / L); L = m; } if (L < Math.abs(a - b) + .02) { L = Math.abs(a - b) + .02; } d_.normalize(); const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x)); e_.copy(pole).addScaledVector(d_, -pole.dot(d_)).normalize(); E.copy(S).addScaledVector(d_, x).addScaledVector(e_, h);
  f_.subVectors(S, E); g_.subVectors(E, T); h_.copy(e_).multiplyScalar(-fwd); frame(f_, h_, qa); frame(g_, h_, qb);
}
const FING = [[10, 11, 12, 28, 29, 30, 36, 37], [17, 18, 19, 31, 32, 33, 38, 39]]; // knuckles, middles, thumb, first finger, its middle, end of the thumb, little finger, its middle
export class Pose {
  constructor(sk) { this.sk = sk; this.m = new Float32Array(N * 12); this.c = Array.from({ length: N }, () => new Q()); this.t = Array.from({ length: N }, () => new Q()); this.p = Array.from({ length: N }, () => new V()); this.ph = Math.random(); this.sp = 0; this.dir = 0; this.run = 0; this.drop = 0; this.first = true; this.time = Math.random() * 9; this.foot = [new V(), new V()]; this.lean = 0; this.fall = 0; this.up = new Q(); this.aim = 0; this.two = 0; this.shot = 9; this.kick0 = 0; this.ready = 0; this.gun = { at: new V(), q: new Q(), name: null, slide: 0, pump: 0, mag: 'gun' }; this.gaze = [0, 0]; this.dart = [0, 0, 0]; this.hands = [{ ...HANDS.rest, th: [...HANDS.rest.th] }, { ...HANDS.rest, th: [...HANDS.rest.th] }]; }
  // s: { speed, side (-1..1 how sideways), back, turn, crouch, aim (0-1), pitch, hold: null|'pistol'|'long'|'bat'|'phone'|'umbrella'|'box'|'bag', act: null|'talk'|'hands'|'punch'|'type'|'cower'|'lean'|'sit'|'point'|'reload'|'smash', at: 0-1, dead: 0-1, air }
  step(dt, s) {
    const K = this.sk, C = this.t, k = K.k, moving = s.speed > .12; this.time += dt; const T = this.time; this.sp += (s.speed - this.sp) * Math.min(1, dt * 9); const v = this.sp; const run = smooth(2.3, 4.2, v); this.run = run;
    const rate = v < .1 ? 0 : (mix(.62 + v * .27, 1.02 + v * .075, run)) / Math.sqrt(k); this.ph = (this.ph + dt * rate * (s.back ? -1 : 1) + 1) % 1; const amp = smooth(.05, .9, v), ph = this.ph * 2 * PI; for (const q of C) q.set(0, 0, 0, 1);
    const E = (i, x, y, z) => { q_.setFromAxisAngle(Y, y || 0); r_.setFromAxisAngle(X, x || 0); s_.setFromAxisAngle(Z, z || 0); C[i].copy(q_).multiply(r_).multiply(s_); };
    // the trunk: everything here is a turn relative to the bone below it
    const crouch = s.crouch || 0, aim = this.aim += ((s.aim || 0) - this.aim) * Math.min(1, dt * 12), long = s.hold === 'long', armed = long || s.hold === 'pistol', breathe = sin(T * 1.5) * .012, sway = sin(T * .6) * .5 + sin(T * .37 + 1) * .5; this.lean += (clamp(s.turn || 0, -1, 1) * run * .16 - this.lean) * Math.min(1, dt * 6);
    const lean = amp * mix(.03, .20, run) * (s.back ? -.4 : 1) + crouch * .35 + (s.push || 0), tw = cos(ph) * amp * mix(.09, .17, run) * (1 - aim * .75), stand = 1 - amp, bl = s.blade ?? (long ? -.62 : -.10); if ((s.kick || 0) > this.kick0 + .3) this.shot = 0; this.kick0 = s.kick || 0; this.shot += dt; this.ready += ((armed && crouch > .5 ? 1 : 0) - this.ready) * Math.min(1, dt * 8);
    E(0, lean * .35 + (s.act === 'sit' ? -.1 : 0), -tw * .9 + stand * sway * .02 + aim * bl * .5, this.lean * -.6 + sin(ph) * amp * .035 + stand * .015 * sway); E(1, lean * .35 + breathe * .4, tw * .6, sin(ph) * amp * -.03 - stand * .012 * sway); E(2, lean * .2 + breathe, tw * .8 + aim * bl * .2, this.lean * -.2); E(3, lean * .1 - breathe * .5 - (s.act === 'cower' ? -.4 : 0), tw * .6 + aim * bl * .3, 0);
    // the head stays level and looks where it should
    const ly = clamp(s.look || 0, -1.1, 1.1), lp = clamp(s.lookUp || 0, -.7, .6); E(4, -lean * .5 + .04 + lp * .4 + (s.act === 'type' ? .25 : 0) + (s.act === 'cower' ? .4 : 0), ly * .4 - aim * bl * .5 - tw * .4, 0); E(5, -lean * .5 - .03 + lp * .6 + (s.act === 'type' ? .3 : 0) + (s.act === 'cower' ? .3 : 0) + (s.act === 'talk' ? sin(T * 3.1) * .05 + sin(T * 5.3) * .03 : 0), ly * .6 - aim * bl * .5 - tw * .5 + stand * sin(T * .43) * .06 + (s.act === 'talk' ? sin(T * 2.1) * .08 : 0), aim * (long ? .12 : .03) + (s.act === 'talk' ? sin(T * 1.7) * .06 : 0));
    // arms swing against the legs
    for (const [sd, g] of [['L', 1], ['R', -1]]) { const a = B['clav' + sd], sw = -cos(ph) * g * amp; E(a, 0, sw * .06, g * .02); const bend = mix(.22 + amp * .12, 1.45, run) + Math.max(0, -sw) * mix(.35, .3, run); E(a + 1, sw * mix(.42, .72, run) * (s.back ? -.6 : 1) + run * .12 + stand * .03, 0, g * (.10 + run * .10 + (s.wide || 0))); E(a + 2, -bend, 0, 0); E(a + 3, -.05, 0, g * .05); const c = s.fist ?? mix(.45, 1.15, run); const h = this.hands[g < 0 ? 1 : 0]; h.f = c; h.t = c * 1.1; h.i = c * .82; h.j = c * .95; h.th[0] = .1; h.th[1] = 0; h.th[2] = c * .25; h.tt = c * .4; }
    // the shoulders help the arms: up and forward when a weapon is raised
    if (armed) { const u = Math.max(aim, this.ready * .6); E(6, 0, -.30 * u * (long ? 1.2 : .9), .05 * u); E(13, 0, (long ? -.06 : .30) * u, -(long ? .10 : .04) * u); }
    // eyes: they dart a little, and lead the head to what someone looks at
    this.dart[2] -= dt; if (this.dart[2] < 0) { this.dart[2] = .5 + Math.random() * 2.2; this.dart[0] = (Math.random() - .5) * .10; this.dart[1] = (Math.random() - .5) * .05; } const gz = s.gaze, ek = Math.min(1, dt * 26); this.gaze[0] += (clamp((gz ? gz[0] : 0) + this.dart[0] * (aim > .5 ? .2 : 1), -.62, .62) - this.gaze[0]) * ek; this.gaze[1] += (clamp((gz ? gz[1] : 0) + this.dart[1] * (aim > .5 ? .2 : 1), -.42, .36) - this.gaze[1]) * ek; for (const e of [34, 35]) E(e, -this.gaze[1], this.gaze[0], 0);
    // hips: sink with the stride, sway over the standing foot
    const bob = amp * (mix(.022, .055, run) * cos(ph * 2 + mix(.3, 1.2, run)) - mix(.022, .06, run)), H = f0; H.set(sin(ph) * amp * mix(.022, .01, run) + stand * sway * .012, K.hipY + bob * k - crouch * .30 * k - stand * .012, 0); if (s.air) H.y += .02; if (s.act === 'sit') H.y = K.hipY - .42 * k;
    this.solve(H, s, amp, run, crouch, aim, v, dt, T);
  }
  solve(H, s, amp, run, crouch, aim, v, dt, T) {
    const K = this.sk, C = this.t, P = this.p, k = K.k, R = this.c, rate = this.first ? 1 : 1 - Math.exp(-dt * (s.snap || 15));
    // turns pile up from the hips outwards
    const W = tmp; W[0].copy(C[0]); P[0].copy(H); for (let i = 1; i < 20; i++) { const p = PAR[i]; W[i].copy(W[p]).multiply(C[i]); }
    if (s.act === 'point') { q_.setFromAxisAngle(X, -1.45); W[14].copy(q_); W[15].copy(q_); W[16].copy(q_); }
    const joints = () => { for (let i = 1; i < N; i++) { const p = PAR[i]; P[i].copy(K.off[i]).applyQuaternion(q_.copy(R[p]).multiply(K.pre[p])).add(P[p]); } };
    // legs: the foot on the ground stays where it was put, the other one swings forward
    const st = mix(.62, .36, run), dirx = sin(s.side || 0), dirz = cos(s.side || 0), stride = v < .05 ? 0 : v / Math.max(.2, (mix(.62 + v * .27, 1.02 + v * .075, run)) / Math.sqrt(k)) * st; const L = legs;
    for (let g = 0; g < 2; g++) { const sg = g ? -1 : 1, f = (this.ph + g * .5) % 1; let z, y = 0, pitch = 0, toe = 0; if (f < st) { const u = f / st; z = .5 - u; pitch = u < .16 ? -(1 - u / .16) * mix(.36, .1, run) : u > .62 ? (u - .62) / .38 * mix(.62, .85, run) : 0; toe = u > .7 ? -(u - .7) / .3 * mix(.5, .6, run) : 0; y = u > .62 ? (u - .62) / .38 * mix(.05, .09, run) : 0; } else { const u = (f - st) / (1 - st); z = -.5 + (u * u * (3 - 2 * u)); y = mix(.05, .09, run) * (1 - u) + sin(u * PI) * mix(.055, .24, run) * (1 - u * .35); pitch = mix(mix(.62, .85, run) * (1 - u * 1.2), -mix(.36, .1, run), smooth(.3, 1, u)) + sin(u * PI) * run * .6; toe = 0; }
      const zz = z * stride * amp, cx = sg * (K.hipX * mix(1.02, .62, amp) + (1 - amp) * (.035 + (s.stance || 0) * .06 + crouch * .06 + aim * .03)); L[g].set(cx + zz * dirx, K.ankle + y * amp * k, zz * dirz + (1 - amp) * (g ? -.03 : .03) * (1 + aim * 5 + crouch * 3) - .01); if (s.air) { L[g].y += .16 + g * .1; L[g].z -= .08 - g * .3; } if (s.act === 'sit') L[g].set(sg * .13, K.ankle, .42 * k);
      a_.copy(K.off[g ? 24 : 20]).applyQuaternion(W[0]).add(P[0]); const S = hipj[g].copy(a_); const yaw = sg * .10 * (1 - amp) + (s.side || 0) * .35 * amp; pole.set(sin(yaw) + sg * .06, .0, cos(yaw)); const i = g ? 24 : 20; limb(S, L[g], K.thigh, K.shin, pole, -1, W[i], W[i + 1], P[i + 1]); q_.setFromAxisAngle(Y, yaw * (1 - run * .5)); r_.setFromAxisAngle(X, pitch * amp * (s.back ? .4 : 1) + (s.air ? .5 : 0)); W[i + 2].copy(q_).multiply(r_); r_.setFromAxisAngle(X, toe * amp); W[i + 3].copy(W[i + 2]).multiply(r_); }
    // arms that reach for something
    for (let i = 0; i < 20; i++) R[i].copy(W[i]); for (let i = 28; i < N; i++) { W[i].copy(W[PAR[i]]).multiply(C[i]); R[i].copy(W[i]); } this.fingers(0, W); this.fingers(1, W); joints(); this.hold(s, aim, W, R, joints, T, amp, run, dt);
    // blend from how they stood a moment ago, so that nothing jumps
    const D = this.last ||= W.map(q => q.clone()); if (this.first) { D.forEach((q, i) => q.copy(W[i])); this.first = false; } for (let i = 0; i < N; i++) { const fast = i >= 20 && i < 28 && amp > .3 ? Math.min(1, rate * 2.2) : rate; D[i].slerp(W[i], fast); R[i].copy(D[i]); }
    this.hy = this.hy === undefined ? H.y : this.hy + (H.y - this.hy) * Math.min(1, rate * 1.6); P[0].set(H.x, this.hy, H.z); joints(); this.after(s, R, joints, dt);
  }
  // turns the numbers for a hand into turns of its bones, on top of the hand itself
  fingers(g, W) { const h = this.hands[g], F = FING[g], sg = g ? 1 : -1, i = g ? 16 : 9, z = (b, p, a) => W[b].copy(W[p]).multiply(q_.setFromAxisAngle(Z, sg * a)); z(F[0], i, h.f); z(F[1], F[0], h.t); z(F[6], i, h.f * 1.06 + .03); z(F[7], F[6], h.t * 1.04); z(F[3], i, h.i); z(F[4], F[3], h.j); W[F[2]].copy(W[i]).multiply(q_.setFromEuler(eu.set(h.th[0], sg * h.th[1], sg * h.th[2]))); z(F[5], F[2], h.tt); }
  shape(g, a, k = 1, b) { const h = this.hands[g]; for (const n of ['f', 't', 'i', 'j', 'tt']) h[n] = mix(h[n], b ? mix(a[n], b[0][n], b[1]) : a[n], k); for (let i = 0; i < 3; i++) h.th[i] = mix(h.th[i], b ? mix(a.th[i], b[0].th[i], b[1]) : a.th[i], k); }
  // the wrist that belongs to a weapon at (O, q), and back: the weapon that belongs to a wrist
  wrist(O, q, out, turn) { const k = this.sk.k; turn.copy(q).multiply(grabI); return out.copy(a_.set(.016 * k + .014, -.062 * k - .033, .043 * k).applyQuaternion(turn)).multiplyScalar(-1).add(O); }
  weapon(P, R, O, q) { const k = this.sk.k; O.set(.016 * k + .014, -.062 * k - .033, .043 * k).applyQuaternion(R[16]).add(P[16]); q.copy(R[16]).multiply(grab); }
  hold(s, aim, W, R, joints, T, amp, run, dt) {
    const P = this.p, K = this.sk, h = s.hold, k = K.k, pitch = s.pitch || 0, eye = P[B.head]; this.gun.name = null;
    const reach = (g, T_, pole_, qh, amt = 1) => { const i = g ? 14 : 7; if (amt < .01) return; const A = armq[0], Bq = armq[1]; limb(P[i], T_, K.arm, K.fore, pole_, 1, A, Bq, P[i + 1]); W[i].slerp(A, amt); W[i + 1].slerp(Bq, amt); if (qh) W[i + 2].slerp(qh, amt); else { W[i + 2].copy(W[i + 1]).multiply(this.t[i + 2]); } this.fingers(g, W); }, grip = (g, a = 1, h_ = HANDS.handle) => { this.shape(g, h_, a); this.fingers(g, W); };
    const A = h === 'long' ? ARMS[ARMS[s.gun] && !ARMS[s.gun].short ? s.gun : 'rifle'] : h === 'pistol' ? ARMS.pistol : null;
    if (A) this.arm(s, A, h === 'pistol' ? 'pistol' : ARMS[s.gun] && !ARMS[s.gun].short ? s.gun : 'rifle', aim, W, R, joints, reach, grip, amp, run, pitch);
    if (h === 'bat') { const u = s.at || 0; if (s.act === 'smash') { const a = u < .35 ? smooth(0, .35, u) : 1 - smooth(.35, .62, u) * 1.7; const t = tv[2].copy(P[14]).add(tv[5].set(.16 + a * -.15, .05 + a * .32, .38 - a * .30).multiplyScalar(k)); qh.setFromAxisAngle(X, -1.5 - a * 1.35); reach(1, t, tv[3].set(-1, -.4, -.3), qh); } grip(1); }
    if (h === 'knife') { const u = s.at || 0; if (s.act === 'stab') { const a = smooth(.10, .32, u) * (1 - smooth(.45, .9, u)); const t = tv[2].copy(P[14]).add(tv[5].set(.10 + a * .10, -.22 + a * .16, .16 + a * .34).multiplyScalar(k)); handq(tv[5].set(.75, 0, .66), tv[6].set(-.3 + a * .1, .5 - a * .45, .7 + a * .6), qh); reach(1, t, tv[3].set(-.8, -1, -.3), qh); } else if (s.act === 'guard' || aim > .1) { const t = tv[2].copy(P[14]).add(tv[5].set(.08, -.20, .24).multiplyScalar(k)); handq(tv[5].set(.72, .1, .68), tv[6].set(-.25, .75, .6), qh); reach(1, t, tv[3].set(-.8, -1, -.3), qh); } grip(1); }
    if (h === 'grenade') { const u = s.at || 0; if (s.act === 'throw') { const a = u < .4 ? smooth(0, .4, u) : 1 - smooth(.4, .62, u) * 1.6; const t = tv[2].copy(P[14]).add(tv[5].set(-.06 + a * -.05, .20 + a * .16, .30 - a * .42).multiplyScalar(k)); qh.setFromAxisAngle(X, -1.6 - a * 1.1); reach(1, t, tv[3].set(-1, -.1, .1), qh); if (u < .62) grip(1, 1, HANDS.wrap); } else { if (aim > .1) { const t = tv[2].copy(P[14]).add(tv[5].set(-.12, .14, -.02).multiplyScalar(k)); qh.setFromAxisAngle(X, -2.7); reach(1, t, tv[3].set(-1, -.1, .1), qh, aim); } grip(1, 1, HANDS.wrap); } }
    if (h === 'phone') { const t = tv[2], type = s.act === 'type'; this.call = !type;
      if (type) { t.copy(P[B.upper]).add(tv[5].set(-.050, -.105, .40).multiplyScalar(k)); handq(a1.set(.86, .10, .30).normalize(), a2.set(.05, .86, .50).normalize(), qh); t.sub(a_.set(.016 * k + .010, -.118 * k, 0).applyQuaternion(qh)); reach(1, t, tv[3].set(-.7, -1, -.25), qh); grip(1, 1, HANDS.phone); const h_ = this.hands[1]; h_.th[1] = -.35 + sin(T * 9) * .10 * (sin(T * 1.3) > -.3 ? 1 : 0); h_.th[2] = .25 + sin(T * 13 + 1) * .06; this.fingers(1, W); }
      else { t.set(-.086, -.004, .050).multiplyScalar(k).applyQuaternion(W[5]).add(eye); handq(a1.set(.10, .97, .22).applyQuaternion(W[5]).normalize(), a2.set(.05, .22, -.97).applyQuaternion(W[5]).normalize(), qh); t.sub(a_.set(.016 * k + .010, -.105 * k, 0).applyQuaternion(qh)); reach(1, t, tv[3].set(-.75, -1, .15), qh); grip(1, 1, HANDS.phone); } }
    if (h === 'umbrella') { const t = tv[2].copy(P[14]).add(tv[5].set(.05, -.16, .22).multiplyScalar(k)); qh.setFromAxisAngle(X, -PI / 2); reach(1, t, tv[3].set(-.5, -1, -.4), qh); grip(1); }
    if (h === 'box' || h === 'bag2') { for (const g of [0, 1]) { const t = tv[2].copy(P[B.chest]).add(tv[5].set((g ? -1 : 1) * .20, -.02, .34).multiplyScalar(k)); qh.setFromAxisAngle(X, -PI / 2); reach(g, t, tv[3].set(g ? -.7 : .7, -1, -.2), qh); } }
    if (s.act === 'hands') for (const g of [0, 1]) { const sg = g ? -1 : 1, t = tv[2].copy(P[g ? 14 : 7]).add(tv[5].set(sg * .16, .26 + sin(T * 7 + g) * .012, .14).multiplyScalar(k)); qh.setFromAxisAngle(X, PI).multiply(q_.setFromAxisAngle(Y, sg * 1.3)); reach(g, t, tv[3].set(sg, -.6, -.1), qh); grip(g, 1, HANDS.flat); }
    if (s.act === 'cower') for (const g of [0, 1]) { const sg = g ? -1 : 1, t = tv[2].copy(eye).add(tv[5].set(sg * .11, .10, .07).multiplyScalar(k)); qh.setFromAxisAngle(X, PI * .9); reach(g, t, tv[3].set(sg, -.5, .5), qh); }
    if (s.act === 'talk') { const e = .5 + .5 * sin(T * .9); for (const g of [0, 1]) { const sg = g ? -1 : 1, w = smooth(.2, .8, g ? e : 1 - e) * .9, t = tv[2].copy(P[g ? 14 : 7]).add(tv[5].set(-sg * .02 + sin(T * 2.3 + g * 2) * .05, -.30 + sin(T * 3.7 + g) * .05, .30).multiplyScalar(k)); qh.setFromAxisAngle(X, -1.3 + sin(T * 2.9 + g) * .25).premultiply(q_.setFromAxisAngle(Z, sg * .7)); reach(g, t, tv[3].set(sg * .6, -1, -.3), qh, w); } }
    if (s.act === 'cross') for (const g of [0, 1]) { const sg = g ? -1 : 1, t = tv[2].copy(P[B.chest]).add(tv[5].set(-sg * .10, .10 - g * .035, .19 + g * .035).multiplyScalar(k)); handq(tv[5].set(-sg, .30, -.35), tv[6].set(0, 1, .35), qh); reach(g, t, tv[3].set(sg, -.55, .15), qh); }
    if (s.act === 'lean') for (const g of [0, 1]) { const sg = g ? -1 : 1, t = tv[2].copy(P[0]).add(tv[5].set(sg * .30, .08, .46).multiplyScalar(k)); qh.setFromAxisAngle(X, -1.4); reach(g, t, tv[3].set(sg, -.2, -.6), qh); }
    if (s.act === 'work') for (const g of [0, 1]) { const sg = g ? -1 : 1, t = tv[2].copy(P[B.chest]).add(tv[5].set(sg * .13 + sin(T * 2.2 + g * 1.7) * .06, -.02 + sin(T * 3.4 + g * 2) * .05, .42).multiplyScalar(k)); qh.setFromAxisAngle(X, -1.5 + sin(T * 2.7 + g) * .3); reach(g, t, tv[3].set(sg * .8, -1, -.2), qh); grip(g, .8); }
    if (s.act === 'punch') { const u = s.at || 0, g = s.arm || 0, sg = g ? -1 : 1; for (const q of [0, 1]) { const o = q ? -1 : 1, hit = q === g ? smooth(.12, .34, u) * (1 - smooth(.42, .85, u)) : 0, t = tv[2].copy(P[q ? 14 : 7]).add(tv[5].set(-o * (.10 + hit * .10), -.05 + hit * .08, .22 + hit * .42).multiplyScalar(k)); qh.setFromAxisAngle(X, -PI / 2 - .5 * (1 - hit)); reach(q, t, tv[3].set(o * .6, -1, 0), qh); grip(q, 1, HANDS.fist); } }
    if (s.act === 'door') { const u = sin(clamp(s.at || 0, 0, 1) * PI), t = tv[2].copy(P[7]).add(tv[5].set(.05, -.28, .46).multiplyScalar(k)); qh.setFromAxisAngle(X, -1.4); reach(s.arm || 0, t, tv[3].set(.5, -1, -.2), qh, u); }
    if (s.act === 'grab') { const t = tv[2].copy(P[B.chest]).add(tv[5].set(-.10, -.12 + sin(T * 9) * .05, .50).multiplyScalar(k)); qh.setFromAxisAngle(X, -1.4); reach(1, t, tv[3].set(-.6, -1, -.2), qh); const l = tv[4].copy(P[B.chest]).add(tv[5].set(.14, -.10 + sin(T * 9 + 2) * .05, .46).multiplyScalar(k)); reach(0, l, tv[3].set(.6, -1, -.2), qh); }
  }
  // a gun: first where it has to be, then the right hand on its grip. The left hand comes last of all, in after(), so that it sits on the gun as drawn
  arm(s, A, name, aim, W, R, joints, reach, grip, amp, run, pitch) {
    const P = this.p, K = this.sk, k = K.k, kick = s.kick || 0, re = s.act === 'reload' ? clamp(s.at || 0, 0, 1) : -1, busy = re < 0 ? 0 : smooth(0, .12, re) * (1 - smooth(.86, 1, re)), O = gv[0], q = gq, ph = this.ph * 2 * PI, ready = this.ready * (1 - aim), turn = (out, yaw, pit, roll) => out.setFromEuler(eu.set(-pit, yaw, roll, 'YXZ'));
    this.gun.name = name; this.gun.A = A; this.gun.re = re; const bounce = sin(ph * 2) * amp * mix(.008, .022, run), sway = cos(ph) * amp;
    if (A.short) {
      // hanging beside the leg; bent and close when running; both hands at the chest when crouched
      O.copy(P[14]).add(tv[0].set(-.035, -.545, .115).multiplyScalar(k)); O.z -= sway * .05; turn(q, .10, -1.12, 0); this.two_ = 0;
      if (run > .01) { const o = tv[1].copy(P[14]).add(tv[0].set(.045, -.27, .30).multiplyScalar(k)); o.y += bounce; o.z -= sway * .10; O.lerp(o, run); q.slerp(turn(qh2, .22, -.42, .10), run); }
      if (ready > .01) { const o = tv[1].copy(P[B.upper]).add(tv[0].set(-.03, -.16, .40).multiplyScalar(k)); O.lerp(o, ready); q.slerp(turn(qh2, .06, -.55, 0), ready); this.two_ = ready; }
      if (aim > .01) { this.sight(A, O, q, aim, pitch, W, R, joints, kick, turn, busy); this.two_ = Math.max(this.two_, aim); }
    } else {
      // muzzle down, stock still at the shoulder; across the chest when running
      this.pocket(R, tv[1]); turn(q, .34 + (s.speed > .3 ? .08 : 0), -.80, .06); O.copy(tv[1]); O.y -= .045 * k; O.x += .01; O.y += bounce; O.sub(a_.set(0, ...A.butt).applyQuaternion(q));
      if (run > .01) { const o = tv[0].copy(P[B.chest]).add(b_.set(-.11 + sway * .025, -.13, .235).multiplyScalar(k)); o.y += bounce; O.lerp(o, run); q.slerp(turn(qh2, .74 + sway * .05, .52, .22), run); }
      if (ready > .01) { this.pocket(R, tv[1]); turn(qh2, .16, -.40, .03); const o = tv[0].copy(tv[1]).sub(a_.set(0, ...A.butt).applyQuaternion(qh2)); O.lerp(o, ready); q.slerp(qh2, ready); }
      if (aim > .01) this.sight(A, O, q, aim, pitch, W, R, joints, kick, turn, busy); this.two_ = 1;
    }
    // while the left hand is busy the gun comes a little closer and turns its side to the eyes
    if (busy > 0) { if (A.short) { const o = tv[1].copy(P[B.upper]).add(tv[0].set(-.055, -.055, .30).multiplyScalar(k)); O.lerp(o, busy * .9); q.slerp(turn(qh2, .22, .16, .42), busy * .9); } else { q.slerp(turn(qh2, .30, name === 'shotgun' ? .02 : .20, name === 'shotgun' ? -.45 : .34), busy * .75); if (aim < .5) { const o = tv[1].copy(P[B.chest]).add(tv[0].set(-.12, -.02, .24).multiplyScalar(k)); O.lerp(o, busy * .8); } else O.y -= busy * .05; } }
    const w = this.wrist(O, q, gv[1], qh); this.shape(1, HANDS.along, 1, [HANDS.trigger, smooth(.45, .9, aim) * (1 - busy)]); reach(1, w, A.short ? tv[3].set(-.45, -1, mix(-.5, -.12, Math.max(aim, ready))) : tv[3].set(mix(-.62, -.75, aim), -1, -.25), qh, 1);
  }
  // the hollow of the right shoulder, where a stock goes
  pocket(R, out) { const P = this.p, k = this.sk.k; return out.copy(P[13]).lerp(P[14], .60).add(a_.set(0, -.012, .078).multiplyScalar(k).applyQuaternion(R[3])); }
  // looks along the weapon: the head goes down to it as far as a neck allows, then the weapon comes the rest of the way to the eye
  sight(A, O, q, aim, pitch, W, R, joints, kick, turn, busy) {
    const P = this.p, k = this.sk.k, f = tv[0], u = tv[1], E = tv[2], N_ = tv[3], g = turn(gq2, 0, pitch, 0), O2 = gv[2]; f.set(0, 0, 1).applyQuaternion(g); u.set(0, 1, 0).applyQuaternion(g);
    if (A.short) O2.copy(P[35]).addScaledVector(f, .515 * k).addScaledVector(u, -A.sight); else { this.pocket(R, O2); O2.sub(a_.set(0, ...A.butt).applyQuaternion(g)); }
    for (let i = 0; i < 3; i++) { E.copy(P[35]); N_.copy(O2).addScaledVector(u, A.sight); const t = b_.copy(E).sub(N_).dot(f); N_.addScaledVector(f, t); a_.copy(E).sub(P[4]).normalize(); b_.copy(N_).sub(P[4]).normalize(); q_.setFromUnitVectors(a_, b_); const an = 2 * Math.acos(clamp(q_.w, -1, 1)); if (an > 1e-4) { r_.identity().slerp(q_, Math.min(1, (A.short ? .16 : .42) / an) * aim); W[4].premultiply(r_); s_.identity().slerp(r_, .62); W[5].premultiply(s_); W[34].premultiply(s_); W[35].premultiply(s_); for (const i of [4, 5, 34, 35]) R[i].copy(W[i]); joints(); } }
    E.copy(P[35]); N_.copy(O2).addScaledVector(u, A.sight); const d = a_.copy(E).sub(N_); d.addScaledVector(f, -d.dot(f)); O2.add(d);
    // the kick: back into the hand or shoulder, muzzle up
    if (kick > 0) { const e = kick * kick * (3 - 2 * kick); O2.addScaledVector(f, -A.push * e); g.multiply(q_.setFromAxisAngle(X, -A.jump * e)); }
    O.lerp(O2, aim); q.slerp(g, aim); for (const i of [34, 35]) { W[i].slerp(g, aim); R[i].copy(W[i]); }
  }
  // the left hand, on the gun as it is now; and the parts of the gun that move
  after(s, R, joints, dt) {
    const G = this.gun, P = this.p, K = this.sk, k = K.k; if (!G.name) { this.two = 0; return; } const A = G.A, re = G.re, O = G.at, q = G.q; this.weapon(P, R, O, q);
    const t = this.shot; G.slide = A.slide ? A.slide * (t < .03 ? 1 : 1 - smooth(.03, .09, t)) : 0; G.pump = A.pump && re < 0 ? A.pump * smooth(.20, .34, t) * (1 - smooth(.38, .54, t)) : 0; G.mag = 'gun'; G.shell = 0;
    this.two += (clamp(this.two_ || 0, 0, 1) - this.two) * Math.min(1, dt * 14); if (re >= 0) this.two = Math.max(this.two, smooth(0, .1, re)); if (this.two < .01) return;
    // each place for the hand: its middle, the way the fingers point, the way the thumb points, its shape. All on the gun, except the belt
    const on = (o, p, f, t, h, pad = -.082) => { o.q.copy(q).multiply(handq(a1.set(...f).normalize(), a2.set(...t).normalize(), qq)); o.p.set(...p).applyQuaternion(q).add(O).sub(a_.set(-.016 * k, pad * k, 0).applyQuaternion(o.q)); o.h = h; return o; };
    const home = o => A.short ? (o.q.copy(q).multiply(handq(a1.set(-.16, -.44, .88).normalize(), a2.set(.05, .88, .46).normalize(), qq)), o.p.copy(a_.set(.040 + .010 * k, -.004, -.068 * k + .006)).applyQuaternion(q).add(O), o.h = HANDS.support, o) : on(o, [.010, A.fore[0], A.fore[1] - G.pump], [-.78, -.12, .61], [.62, .02, .78], HANDS.under);
    const belt = o => { o.q.copy(R[0]).multiply(handq(a1.set(-.15, -.95, .25).normalize(), a2.set(-.35, .2, .9).normalize(), qq)); o.p.set(.215, .10, .10).multiplyScalar(k).applyQuaternion(R[0]).add(P[0]); o.h = HANDS.pinch; return o; };
    let a = home(spot[0]), h = a.h;
    if (re >= 0) {
      const go = (list) => { let i = 0; while (i < list.length - 2 && re > list[i + 1][0]) i++; const [u0, f0] = list[i], [u1, f1] = list[i + 1], w = smooth(u0, u1, re), A0 = f0(spot[1]), h0 = A0.h, B0 = f1(spot[2]); A0.p.lerp(B0.p, w); A0.q.slerp(B0.q, w); h = w < .5 ? h0 : B0.h; return A0; };
      if (A.port) { const n = SHELLS, port = off => o => on(o, [.004, A.port[1] - .022 - off, A.port[2] - .012], [-.10, .55, .83], [.92, .30, -.10], HANDS.pinch, -.15), L = [[0, home], [.08, belt]]; for (let i = 0; i < n; i++) { const u = .08 + i * .20; L.push([u + .11, port(.05)], [u + .145, port(0)], [u + .20, i < n - 1 ? belt : port(.03)]); if (re > u && re < u + .145) G.shell = 1; } L.push([1, home]); a = go(L); }
      else {
        const m = A.mag, take = d => o => A.short ? on(o, [0, m[1] - .012 - d, m[2] - .010 - d * .3], [-.35, .80, .48], [.85, .35, .05], HANDS.clasp, -.105) : on(o, [.010, m[1] - d, m[2] - .012], [-.30, .12, .95], [.10, .99, -.08], HANDS.wrap, -.088), rack = d => o => A.short ? on(o, [.004, A.rack[1] + .014, A.rack[2] - d], [-.97, .02, .22], [-.22, .0, -.97], HANDS.clasp, -.105) : on(o, [A.rack[0] > 0 ? A.rack[0] + .004 : .030, A.rack[1], A.rack[2] - d], [-.15, .25, .95], [.05, .97, -.25], HANDS.pinch, -.130);
        a = go([[0, home], [.13, take(0)], [.17, take(0)], [.24, take(.13)], [.33, belt], [.42, belt], [.55, take(.12)], [.64, take(0)], [.69, take(-.004)], [.78, rack(0)], [.85, rack(A.short ? .034 : .05)], [.88, rack(A.short ? .034 : .03)], [1, home]]);
        if (A.slide && re > .78) G.slide = A.slide * smooth(.78, .85, re) * (1 - smooth(.87, .89, re)); G.mag = re < .15 || re > .665 ? 'gun' : re < .33 || re > .42 ? 'hand' : 'away';
        // where a gun would be if its magazine were in this hand
        if (G.mag === 'hand') { const T_ = take(0)(spot[2]); G.mq ||= new Q(); G.mp ||= new V(); G.mq.copy(a.q).multiply(q_.copy(T_.q).invert()).multiply(q); G.mp.copy(O).sub(T_.p).applyQuaternion(q_.copy(a.q).multiply(r_.copy(T_.q).invert())).add(a.p); }
      }
    }
    const w = this.two, i = 7; limb(P[i], a.p, K.arm, K.fore, tv[3].set(A.short ? .55 : .48, -1, A.short ? -.15 : -.05), 1, armq[0], armq[1], P[i + 1]); R[i].slerp(armq[0], w); R[i + 1].slerp(armq[1], w); R[i + 2].slerp(a.q, w); this.shape(0, h, w); this.fingers(0, R); joints();
    if (w > .99) return; this.weapon(P, R, O, q);
  }
  // lying down after being hit: the whole body tips over about its feet, the limbs go loose
  // writes 28 rows of 3 x 4 numbers for the drawing. x, y, z: where the feet are. a: heading in plan
  write(out, o, x, y, z, a, fall = 0, way = 0) {
    const th = a + PI / 2, K = this.sk; q0.setFromAxisAngle(Y, th); if (fall > 0) { const e = 1 - (1 - fall) ** 2, ang = e * PI * .49 * (fall > .85 ? 1 - sin((fall - .85) / .15 * PI) * .02 : 1); q_.setFromAxisAngle(tv[7].set(cos(way), 0, -sin(way)), ang); q0.multiply(q_); y += .11 * e; }
    for (let i = 0; i < N; i++) { const w = s_.copy(q0).multiply(this.c[i]).multiply(K.pre[i]); a_.copy(this.p[i]).applyQuaternion(q0); b_.copy(K.j[i]).applyQuaternion(w); M.makeRotationFromQuaternion(w); const e = M.elements, n = o + i * 12; out[n] = e[0]; out[n + 1] = e[4]; out[n + 2] = e[8]; out[n + 3] = x + a_.x - b_.x; out[n + 4] = e[1]; out[n + 5] = e[5]; out[n + 6] = e[9]; out[n + 7] = y + a_.y - b_.y; out[n + 8] = e[2]; out[n + 9] = e[6]; out[n + 10] = e[10]; out[n + 11] = z + a_.z - b_.z; }
    this.base = this.base || new Q(); this.base.copy(q0); this.at = this.at || new V(); this.at.set(x, y, z);
  }
  // where a thing in the hand sits in the world: its middle and its turn. In a hand, "forward" is where the fingers point and "up" is the thumb side. A gun is wherever the pose put it
  hand(g, P, W, n) { if (g && this.gun.name && (!n || ARMS[n])) { P.copy(this.gun.at).applyQuaternion(this.base).add(this.at); W.copy(this.base).multiply(this.gun.q); return P; } const i = g ? 16 : 9, k = this.sk.k, o = n === 'phone' && this.call ? LIE.call : LIE[n] || LIE.rod; W.copy(this.base).multiply(this.c[i]); P.copy(this.p[i]).applyQuaternion(this.base).add(this.at); a_.set((g ? 1 : -1) * (.016 * k + o[0]), o[1] * k, o[2]).applyQuaternion(W); P.add(a_); W.multiply(grab); if (o[3] || o[4]) W.multiply(q_.setFromEuler(eu.set(o[3], (g ? 1 : -1) * (o[4] || 0), o[5] || 0, 'YXZ'))); return P; }
  // a point given in the body's own space, out in the world
  world(p, q, P, W) { P.copy(p).applyQuaternion(this.base).add(this.at); W.copy(this.base).multiply(q); return P; }
  bone(i, P) { return P.copy(this.p[i]).applyQuaternion(this.base).add(this.at); }
}
const f0 = new V(), tmp = Array.from({ length: N }, () => new Q()), legs = [new V(), new V()], hipj = [new V(), new V()], pole = new V(), armq = [new Q(), new Q()], tv = Array.from({ length: 8 }, () => new V()), qh = new Q(), qh2 = new Q(), gq = new Q(), q0 = new Q(), gq2 = new Q(), qq = new Q(), a1 = new V(), a2 = new V(), eu = new THREE.Euler(), gv = [new V(), new V(), new V()], spot = [0, 1, 2].map(() => ({ p: new V(), q: new Q(), h: null })), LIE = { rod: [.013, -.088, .0, .22], bat: [.0142, -.088, .0, .22], knife: [.010, -.088, .0, .18], umbrella: [.012, -.088, 0, 0], phone: [.010, -.118, 0, 0, PI / 2], call: [.010, -.105, 0, 0, PI / 2, PI / 4], grenade: [.026, -.095, .005, 0], cash: [.012, -.12, 0, 0] }, grab = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(1, 0, 0), new V(0, 0, 1), new V(0, -1, 0)));
const grabI = grab.clone().invert();
