// How each weapon is held. Lengths in metres, in the weapon's own axes: x to the holder's left, y up, z forward, 0 where the palm meets the top of the grip.
// sight: height of the line you look along. butt: middle of the pad that goes into the shoulder [y, z]. fore: where the left palm lies [y, z].
// mag: where the left hand takes the magazine. rack: what it pulls afterwards. parts: [thing, what moves it]
const MAG = [0, -.13, .115];
export const ARMS = {
  pistol: { short: 1, sight: .0505, muzzle: [.030, .150], parts: [['pistol'], ['pistol_slide', 'slide'], ['pistol_mag', 'mag']], mag: [0, -.120, -.044], slide: .032, jump: .17, push: .035, rack: [0, .034, -.004] },
  smg: { sight: .101, butt: [-.004, -.259], fore: [.008, .252], muzzle: [.034, .372], parts: [['smg'], ['smg_mag', 'mag']], mag: [0, -.125, .124], jump: .022, push: .010, rack: [.030, .050, .158] },
  shotgun: { sight: .067, butt: [-.024, -.339], fore: [-.002, .322], muzzle: [.046, .610], parts: [['shotgun'], ['shotgun_pump', 'pump']], pump: .078, jump: .085, push: .045, port: [0, -.012, .112] },
  rifle: { sight: .102, butt: [-.004, -.316], fore: [.010, .285], muzzle: [.036, .600], parts: [['rifle'], ['rifle_mag', 'mag']], mag: [0, -.125, .128], jump: .030, push: .016, rack: [-.024, .040, .095] },
  sniper: { sight: .104, butt: [-.016, -.326], fore: [.000, .290], muzzle: [.042, .815], parts: [['sniper'], ['sniper_bolt', 'slide'], ['sniper_mag', 'mag']], mag: [0, -.055, .118], slide: .058, jump: .055, push: .040, rack: [-.040, .030, .010] } };
// Hands: how far each finger bends. f, t: the three outer fingers at the knuckle and in the middle; i, j: the first finger; th: the turn of the thumb; tt: its end
export const HANDS = {
  rest: { f: .42, t: .55, i: .30, j: .42, th: [.15, 0, .05], tt: .15 }, flat: { f: .06, t: .10, i: .03, j: .08, th: [.05, 0, -.10], tt: .05 }, loose2: { f: .34, t: .50, i: .16, j: .34, th: [.08, 0, -.05], tt: .10 }, loose: { f: .75, t: .85, i: .60, j: .70, th: [.20, 0, .10], tt: .3 }, fist: { f: 1.48, t: 1.66, i: 1.44, j: 1.64, th: [.92, .10, .28], tt: .62 },
  trigger: { f: 1.24, t: 1.40, i: .30, j: 1.00, th: [.48, 0, .02], tt: .02 }, along: { f: 1.24, t: 1.40, i: .06, j: .08, th: [.48, 0, .02], tt: .02 },
  support: { f: 1.05, t: 1.10, i: 1.05, j: 1.10, th: [.22, 0, -.02], tt: .02 }, under: { f: .92, t: .68, i: .84, j: .66, th: [.10, -.55, .02], tt: .12 }, pinch: { f: .95, t: .95, i: .72, j: .80, th: [.35, 0, .20], tt: .35 }, clasp: { f: .85, t: 1.15, i: .80, j: 1.05, th: [.25, 0, .15], tt: .25 },
  handle: { f: 1.18, t: 1.36, i: 1.12, j: 1.34, th: [.62, 0, .06], tt: .38 }, phone: { f: .62, t: 1.02, i: .55, j: .95, th: [.20, -.25, .10], tt: .30 }, point: { f: 1.42, t: 1.6, i: .02, j: .05, th: [.85, .1, .25], tt: .55 }, wrap: { f: .90, t: 1.05, i: .85, j: .95, th: [.30, 0, .10], tt: .3 } };
// where the magazine is while someone reloads, from 0 (hand leaves the gun) to 1 (hand is back): in the gun, in the hand, or away
export const magAt = u => u < .16 || u > .66 ? 'gun' : u < .30 || u > .42 ? 'hand' : 'away';
export const SHELLS = 4;
