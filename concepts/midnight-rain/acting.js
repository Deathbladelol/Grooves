// How feelings show in a body, and the things people do with their hands while they talk. moves.js puts these on top of standing and walking.
// Numbers are for someone 1.8 m tall. o: outwards from the middle of the body, y: up, z: forwards. The left hand is written, the right one is its mirror.
const sin = Math.sin, PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
// lean: the back bends forwards, head: chin down, tilt: ear to shoulder, sh: shoulders up, fist: hands close, step: weight on the front foot
export const BODY = {
  calm: {}, warm: { lean: .02, head: -.03, tilt: .07 }, happy: { lean: -.05, head: -.07, sh: .02 }, smirk: { lean: -.05, head: -.07, tilt: .06 }, angry: { lean: .12, head: .07, sh: .07, fist: 1 }, cold: { lean: .02, head: .06, fist: .3 }, sad: { lean: .10, head: .20, sh: -.05, tilt: .05 }, worried: { lean: .05, head: .04, sh: .06, tilt: .05 },
  scared: { lean: -.08, head: .03, sh: .14, fist: .5 }, shocked: { lean: -.06, head: -.05, sh: .07 }, disgust: { lean: -.06, head: -.03, tilt: -.05 }, tired: { lean: .11, head: .14, sh: -.07 }, pain: { lean: .15, head: .17, sh: .05, fist: .5 }, tense: { lean: .05, head: .05, sh: .07, fist: .6 }, plead: { lean: .10, head: -.05, tilt: .07, sh: .05 }, thinking: { head: .08, tilt: .08 } };
// what hands do by themselves while someone talks, by feeling
export const POOL = { calm: ['open', 'count', 'small', 'turnout'], warm: ['open', 'small', 'chest'], happy: ['open', 'wave', 'turnout', 'shrug'], smirk: ['turnout', 'shrug', 'small'], angry: ['chop', 'point', 'open', 'fist'], cold: ['small', 'point1'], sad: ['small'], worried: ['open', 'small', 'rub'], scared: ['stop', 'rub', 'open'], shocked: ['open'], tired: ['small'], pain: ['small'], tense: ['chop', 'small', 'point1'], plead: ['open', 'chest'], disgust: ['turnout'], thinking: ['small'] };
// T: seconds. b: what the trunk adds (u: 0 to 1 through the gesture, w: how much of it shows). h: the hands. stay: goes on until something else is asked for
// H(hand, from, [o, y, z], fingers [o, y, z], thumb [o, y, z], how much, shape, elbow [o, y, z]). hand 0 left, 1 right. from: 'sh' shoulder, 'ch' chest, 'hd' head, 'hp' hips
const both = f => (H, u, w, t) => { f(0, H, u, w, t); f(1, H, u, w, t); };
export const GES = {
  nod: { T: 1.0, b: (o, u, w) => { o.head += (.5 - .5 * Math.cos(u * PI * 4)) * .20 * w; } },
  bow: { T: 2.0, b: (o, u, w) => { o.head += .34 * w; o.lean += .10 * w; } },
  shake: { T: 1.3, b: (o, u, w) => { o.yaw += sin(u * PI * 5) * .26 * w; o.head += .05 * w; } },
  shrug: { T: 1.5, b: (o, u, w) => { o.sh += .34 * w; o.tilt += .10 * w; o.head += .02 * w; }, h: both((g, H, u, w) => H(g, 'sh', [.13, -.36, .24], [.55, .12, .82], [.85, .1, -.55], w, 'flat', [.5, -1, -.35])) },
  open: { T: 1.8, h: both((g, H, u, w) => { const a = smooth(.1, .5, u); H(g, 'sh', [mix(-.05, .11, a), mix(-.24, -.29, a), .34], [mix(-.1, .4, a), .25, .9], [.8, .35, -.3], w * (g ? 1 : .88), 'loose2', [.45, -1, -.3]); }) },
  turnout: { T: 1.4, h: (H, u, w) => { const a = smooth(.1, .55, u); H(1, 'sh', [mix(-.06, .14, a), mix(-.22, -.27, a), .33], [mix(-.2, .5, a), .2, .85], [.85, .3, -.3], w, 'loose2', [.45, -1, -.3]); } },
  small: { T: 1.3, h: (H, u, w) => { const a = sin(u * PI); H(1, 'sh', [.0, -.40 + a * .07, .26], [-.1, .15, .95], [.45, .85, -.1], w * .85, 'loose2', [.35, -1, -.35]); } },
  count: { T: 2.0, h: (H, u, w) => { const k = Math.abs(sin(u * PI * 3)); H(0, 'ch', [.06, -.02, .27], [-.35, .45, .75], [.75, .5, .1], w, 'flat', [.6, -1, -.2]); H(1, 'ch', [.02, .06 + k * .05, .30], [-.75, -.35, .4], [.2, .75, .4], w, 'point', [.75, -.8, -.1]); } },
  chop: { T: 1.1, b: (o, u, w) => { o.lean += .05 * w; o.head += (u > .3 && u < .6 ? .05 : 0) * w; }, h: (H, u, w) => { const a = smooth(.12, .3, u) - smooth(.34, .46, u) + smooth(.52, .66, u) - smooth(.70, .82, u); H(1, 'sh', [.0, -.34 + a * .22, .34], [-.1, .25 + a * .3, .9], [-.1, .95, -.2], w, 'flat', [.35, -1, -.3]); } },
  point: { T: 1.5, b: (o, u, w) => { o.lean += .06 * w; o.twist += .16 * w; }, h: (H, u, w) => { const a = smooth(.05, .28, u), j = sin(u * 16) * .02 * w; H(1, 'sh', [-.03, mix(-.25, -.07, a) + j, mix(.28, .53, a)], [-.12, .04, 1], [.05, 1, 0], w, 'point', [.4, -1, -.1]); } },
  point1: { T: 1.2, h: (H, u, w) => H(1, 'sh', [.02, -.30 + sin(u * PI) * .06, .32], [-.1, .35, .9], [.1, .9, -.3], w, 'point', [.35, -1, -.3]) },
  aside: { T: 1.6, h: (H, u, w) => H(1, 'sh', [.42, -.10, .22], [.95, .05, .25], [.0, 1, 0], w, 'point', [.6, -1, .1]) },
  chest: { T: 1.8, b: (o, u, w) => { o.head += .03 * w; }, h: (H, u, w) => { H(1, 'ch', [-.02, .10, .165], [-.96, .22, -.1], [.1, .95, .1], w, 'flat', [.95, -.65, .1]); } },
  neck: { T: 2.4, b: (o, u, w) => { o.head += .13 * w; o.tilt -= .10 * w; o.yaw += .12 * w; }, h: (H, u, w, t) => { H(1, 'hd', [.095, -.075 + sin(t * 6) * .012, -.055], [-.72, .32, -.60], [-.35, -.8, -.2], w, 'rest', [1, .25, .35]); } },
  face: { T: 3.0, b: (o, u, w) => { o.head += .24 * w; o.lean += .06 * w; }, h: (H, u, w) => { const d = smooth(.25, .75, u) * .085; for (const g of [0, 1]) H(g, 'hd', [.058, .045 - d, .115], [-.38, .90, .02], [.90, .30, .15], w, 'rest', [.55, -1, .25]); } },
  brow: { T: 2.4, b: (o, u, w) => { o.head += .22 * w; }, h: (H, u, w) => { H(1, 'hd', [.075, -.045, .165], [-.62, .72, -.18], [.3, .5, -.8], w, 'pinch', [.6, -1, .2]); } },
  mouth: { T: 3.2, b: (o, u, w) => { o.head += .10 * w; o.sh += .10 * w; o.lean += .05 * w; }, h: (H, u, w) => { H(1, 'hd', [.075, -.125, .118], [-.80, .56, -.05], [.45, .80, .1], w, 'rest', [.55, -1, .2]); H(0, 'ch', [-.10, -.10, .19], [-.95, .1, .1], [0, 1, .1], w * .9, 'rest', [.8, -.8, .1]); } },
  wipe: { T: 1.9, h: both((g, H, u, w, t) => { const s = sin(t * 8) * .028; H(g, 'ch', [.045, -.13 + (g ? s : -s), .27], [-.62, .25, .72], [.1, .95, -.1], w, 'rest', [.75, -1, -.1]); }) },
  rub: { T: 1.7, h: both((g, H, u, w, t) => { const s = sin(t * 7) * .015; H(g, 'ch', [.035, -.17 + (g ? s : -s), .25], [-.72, .1, .68], [.1, .95, .1], w, 'loose2', [.75, -1, -.1]); }) },
  stop: { T: 1.6, b: (o, u, w) => { o.lean += .04 * w; }, h: (H, u, w) => { const a = smooth(.04, .25, u); H(1, 'sh', [-.03, mix(-.28, -.10, a), mix(.24, .43, a)], [-.05, .97, .22], [-1, .05, .1], w, 'flat', [.5, -1, -.1]); } },
  wave: { T: 1.1, h: (H, u, w) => { const a = smooth(.12, .55, u); H(1, 'sh', [mix(-.12, .24, a), -.13 - a * .05, .36], [mix(-.6, .85, a), mix(.5, .1, a), .5], [mix(.2, 0, a), .8, -.4], w, 'loose2', [.5, -1, -.1]); } },
  fist: { T: 1.4, b: (o, u, w) => { o.lean += .05 * w; }, h: (H, u, w, t) => H(1, 'sh', [.03, -.25 + sin(t * 13) * .010, .30], [-.12, .55, .82], [.1, .8, -.55], w, 'fist', [.35, -1, -.35]) },
  slam: { T: 1.2, b: (o, u, w) => { o.lean += smooth(.2, .38, u) * .16 * w; }, h: (H, u, w) => { const a = smooth(.18, .33, u); H(1, 'sh', [.02, mix(.02, -.44, a), mix(.30, .40, a)], [-.1, mix(.5, -.05, a), .95], [-.95, .1, .1], w, 'flat', [.5, -1, -.3]); } },
  sweep: { T: 1.1, b: (o, u, w) => { o.twist += mix(.35, -.45, smooth(.15, .5, u)) * w; o.lean += .13 * w; }, h: (H, u, w) => { const a = smooth(.15, .48, u); H(1, 'sh', [mix(-.38, .38, a), -.36, mix(.34, .40, a)], [mix(-.3, .5, a), -.1, .9], [-.9, .1, .3], w, 'flat', [.6, -1, -.1]); } },
  throw: { T: 1.0, b: (o, u, w) => { o.lean += smooth(.25, .45, u) * .12 * w; o.twist += .2 * w; }, h: (H, u, w) => { const a = smooth(.18, .42, u); H(1, 'sh', [mix(.12, -.04, a), mix(.02, -.18, a), mix(.10, .54, a)], [mix(.1, -.1, a), mix(.9, .05, a), mix(.3, 1, a)], [0, .6, -.7], w, u < .36 ? 'pinch' : 'flat', [.5, -1, -.2]); } },
  toss: { T: 1.1, h: (H, u, w) => { const a = smooth(.22, .5, u); H(1, 'sh', [.0, mix(-.46, -.16, a), mix(.16, .46, a)], [-.05, mix(-.3, .5, a), .9], [.8, .4, -.2], w, u < .42 ? 'clasp' : 'flat', [.35, -1, -.35]); } },
  give: { T: 2.4, h: (H, u, w) => { const a = smooth(.08, .3, u); H(1, 'sh', [-.03, -.24, mix(.26, .47, a)], [-.12, .08, .98], [.85, .45, 0], w, 'pinch', [.4, -1, -.2]); } },
  reach: { T: 3.0, h: (H, u, w) => { H(1, 'sh', [.10, -.12, .42], [.1, .05, 1], [.4, .85, 0], w, 'rest', [.6, -1, -.1]); } },
  hit: { T: .9, b: (o, u, w) => { o.lean += .10 * w; o.head += .12 * w; o.twist += smooth(.15, .4, u) * .3 * w; }, h: (H, u, w) => { const a = smooth(.16, .38, u); H(1, 'sh', [-.05, mix(-.05, -.10, a), mix(.18, .40, a)], [-.15, .35, .9], [.1, .85, -.4], w, 'fist', [.5, -1, -.1]); } },
  hurt: { T: 1.2, b: (o, u, w) => { o.lean += .36 * w; o.head += .2 * w; }, h: both((g, H, u, w) => H(g, 'ch', [.02, -.16 - g * .04, .175], [-.9, -.1, .15], [.05, .95, .3], w, 'rest', [.8, -.9, .2])) },
  clap: { T: 2.6, b: (o, u, w) => { o.head -= .03 * w; }, h: both((g, H, u, w, t) => { const d = .035 + Math.abs(sin(t * 5.2)) * .13; H(g, 'ch', [d, -.03, .32], [-.15, .55, .82], [.0, .8, -.6], w, 'flat', [.8, -.9, -.1]); }) },
  // stay until told otherwise
  hug: { stay: 1, b: (o, u, w) => { o.head += .16 * w; o.tilt += .16 * w; o.yaw += .30 * w; o.lean += .06 * w; }, h: both((g, H, u, w, t, up) => up ? H(g, 'sh', [-.20 - g * .02, .06 - g * .05, .37], [-.93, .12, -.10], [.0, .95, .1], w, 'rest', [.8, -.35, .3]) : H(g, 'sh', [-.20 - g * .02, -.21 - g * .06, .34], [-.93, .10, -.12], [.0, .95, .1], w, 'rest', [.95, -.55, .2])) },
};
// ways to stand, sit and wait
export const STAND = {
  hips: (H, u, w) => { for (const g of [0, 1]) H(g, 'hp', [.185, .055, .035], [-.50, -.42, .72], [-.15, .1, -.95], w, 'rest', [1, .05, -.55]); },
  pockets: (H, u, w) => { for (const g of [0, 1]) H(g, 'hp', [.185, -.035, .070], [-.18, -.92, .30], [-.25, .25, .9], w, 'rest', [.55, -.4, -1]); },
  sit: (H, u, w) => { for (const g of [0, 1]) H(g, 'hp', [.125, .095, .30], [-.28, -.20, .92], [-.9, .1, -.25], w, 'rest', [.6, -.8, -.5]); },
  kneel: (H, u, w) => { H(0, 'hp', [.10, .20, .26], [-.55, -.15, .8], [-.7, .3, -.3], w, 'rest', [.7, -.8, -.3]); },
  hurt: (H, u, w, t) => { H(1, 'ch', [-.05, -.17, .165], [-.95, -.05, .1], [.05, .95, .3], w, 'rest', [.8, -.9, .2]); H(0, 'ch', [-.06, -.22, .185], [-.95, .05, .1], [.05, .95, .3], w, 'rest', [.8, -.9, .2]); },
  read: (H, u, w) => { H(1, 'ch', [.07, .0, .29], [-.35, .55, .75], [.55, .6, -.5], w, 'pinch', [.55, -1, -.2]); H(0, 'ch', [.09, -.02, .28], [-.35, .55, .75], [.55, .6, -.5], w * .9, 'pinch', [.55, -1, -.2]); },
  carry: (H, u, w) => { H(1, 'ch', [.05, -.06, .27], [-.55, .35, .75], [.1, .9, -.4], w, 'clasp', [.55, -1, -.2]); },
  lie: (H, u, w) => { H(1, 'ch', [-.03, -.16, .16], [-.9, -.25, .05], [.05, .5, .85], w, 'rest', [1, -.5, -.1]); H(0, 'hp', [.27, .02, .06], [.05, -1, .1], [-.3, .1, .95], w, 'rest', [.6, -.3, -.7]); },
};
// things to hold, and how the arm carries them
export const CARRY = { book: 'read', letter: 'read', cassette: 'carry', flowers: 'carry', cup: 'carry', card: 'carry', milk: 'carry' };
