import { clean } from './art.js';
import { cleanRoam } from './roam.js';
// Money, reputation, cars, paint, parts and upgrades, remembered in this browser.
export const PAINTS = [['Factory', null, null, 0], ['Midnight', '#23265e', '#ffd23c', 300], ['Cherry', '#ff9ec8', '#fffaf0', 300], ['Mint', '#8ff0cf', '#2a2350', 300], ['Inferno', '#ff5a1f', '#ffd23c', 500], ['Ocean', '#1f7de0', '#fffaf0', 500], ['Lime', '#b7f02c', '#1b1836', 500], ['Violet', '#7a4bd6', '#22e6ff', 800], ['Rose', '#d81e5b', '#1b1836', 800], ['Gold', '#e8b53a', '#1b1836', 1500]];
export const WHEELS = [['Factory', null, 0], ['White', '#f4f0fa', 150], ['Black', '#2a2744', 150], ['Gold', '#f2c230', 300], ['Red', '#e8203a', 300], ['Cyan', '#22e6ff', 450]];
export const FLAMES = [['Factory', null, 0], ['Pink', '#ff4fb0', 200], ['Green', '#3dffb0', 200], ['Gold', '#ffc21f', 200], ['Red', '#ff2440', 350], ['Violet', '#a06bff', 350]];
export const GLOWS = [['None', null, 0], ['Cyan', '#22e6ff', 250], ['Pink', '#ff4fb0', 250], ['Green', '#2fffa0', 250], ['Gold', '#ffc21f', 400], ['Violet', '#a06bff', 400]];
export const TINTS = [['Clear', '#9fd0ff', 0], ['Smoke', '#4a4a66', 100], ['Limo', '#0c0a18', 200], ['Sunset', '#ff8a3c', 300], ['Aqua', '#22d6e6', 300]];
// parts: name, reputation level needed, price. They are bought for one car.
export const SPOILERS = [['Factory wing', 1, 0], ['Lip', 1, 200], ['Ducktail', 2, 350], ['Street wing', 4, 700], ['Track wing', 7, 1400], ['None', 1, 0]];
export const KITS = [['Factory', 1, 0], ['Street lip', 2, 500], ['Track aero', 5, 1200], ['Wide body', 8, 2400]];
export const LOOKS = { paint: PAINTS, wheels: WHEELS, flame: FLAMES, glow: GLOWS, tint: TINTS }, PARTS = { spoiler: SPOILERS, kit: KITS };
export const UPGRADES = { engine: ['Engine', 'More top speed and pull', [600, 1400, 2800]], tyres: ['Tyres', 'More grip in corners', [500, 1200, 2400]], boost: ['Boost', 'Fills faster and lasts longer', [500, 1200, 2400]] };
// the set-up: free, one slider each way. Every gain costs something
export const SETUP = { gear: ['Gearing', 'Quick start', 'Top speed'], ride: ['Suspension', 'Soft and high', 'Stiff and low'], drift: ['Drift', 'Grip', 'Slide'], nos: ['Boost', 'Long', 'Strong'] };
export const PRESETS = [['Standard', [0, 0, 0, 0]], ['Grip', [0, 2, -3, 0]], ['Drift', [-1, 1, 3, -1]], ['Drag', [-3, -2, 0, 3]], ['Top speed', [3, 1, 0, 1]], ['Bad weather', [-1, -3, -1, -1]]];
export const STARTERS = ['hayate', 'yurei', 'mame'], PRIZES = { kitsune: 'neon', tora: 'dock', tsubame: 'heron', raijin: 'loop' };
export const xpFor = l => 150 * (l - 1) + 50 * (l - 1) ** 2, levelOf = xp => { let l = 1; while (l < 30 && xp >= xpFor(l + 1)) l++; return l; };
export const plate = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9 \-]/g, '').slice(0, 7);
const fresh = () => ({ cash: 300, own: {}, cars: {}, medals: {}, wins: 0, escapes: 0, crew: {}, daily: {}, jobs: 0, plate: '', riv: {}, met: {}, intro: 0, drag: 0, cups: {}, cup: null, roam: cleanRoam() });
export class Shop {
  constructor(store) { this.store = store; let s = {}; try { s = JSON.parse(store.get('garage') || '{}') || {}; } catch { } const f = fresh(), num = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}; this.s = { ...f, cash: s.cash === undefined ? f.cash : num(s.cash), own: obj(s.own), cars: obj(s.cars), medals: obj(s.medals), wins: num(s.wins), escapes: num(s.escapes), crew: obj(s.crew), daily: obj(s.daily), jobs: num(s.jobs), plate: plate(s.plate), riv: obj(s.riv), met: obj(s.met), roam: cleanRoam(s.roam), drag: Math.min(6, num(s.drag)), cups: obj(s.cups), cup: s.cup || null, intro: s.intro === undefined ? 0 : Math.min(9, num(s.intro)) }; for (const c of Object.values(this.s.cars)) if (c && typeof c === 'object') { c.art = clean(c.art); c.artOn = c.art && c.artOn ? 1 : 0; }
    for (const k in this.s.crew) this.s.crew[k] = Math.min(3, num(this.s.crew[k])); // players from before reputation existed keep credit for what they had already done
    this.s.xp = s.xp === undefined ? Object.values(this.s.medals).reduce((a, m) => a + (num(m?.m) * 40), 0) + this.s.wins * 60 + this.s.escapes * 40 : num(s.xp); }
  save() { this.store.set('garage', JSON.stringify(this.s)); }
  get level() { return levelOf(this.s.xp); }
  gain(n) { const a = this.level; this.s.xp += Math.max(0, Math.round(n)); this.save(); return this.level - a; } // returns levels gained
  owns(k) { return STARTERS.includes(k) || this.s.crew[PRIZES[k]] >= 3 || this.s.roam.barn[k]?.r > 2 || (k === 'inoshi' && this.s.medals.rally?.m > 1); }
  car(k) { const c = this.s.cars[k] ||= {}, lim = (v, n) => Number.isInteger(v) && v >= 0 && v < n ? v : 0; for (const q in LOOKS) c[q] = lim(c[q], LOOKS[q].length); for (const q in PARTS) { c[q] = lim(c[q], PARTS[q].length); if (!Array.isArray(c[q + 's'])) c[q + 's'] = []; } for (const u in UPGRADES) c[u] = lim(c[u], 4); if (!c.set || typeof c.set !== 'object') c.set = {}; for (const q in SETUP) { const v = c.set[q]; c.set[q] = Number.isInteger(v) ? Math.min(3, Math.max(-3, v)) : 0; } c.dmg = Number.isFinite(c.dmg) ? Math.min(1, Math.max(0, c.dmg)) : 0; return c; }
  pay(n) { this.s.cash = Math.max(0, Math.round(this.s.cash + n)); this.save(); }
  has(kind, i) { return LOOKS[kind][i].at(-1) === 0 || !!this.s.own[kind + i]; }
  spend(n) { if (this.s.cash < n) return false; this.s.cash -= n; return true; }
  // colours are bought once and work on every car. Returns what happened.
  pick(key, kind, i) { const c = this.car(key), price = LOOKS[kind][i].at(-1); if (!this.has(kind, i)) { if (!this.spend(price)) return 'poor'; this.s.own[kind + i] = 1; c[kind] = i; this.save(); return 'bought'; } c[kind] = i; this.save(); return 'set'; }
  // parts belong to one car, and the better ones need a reputation level
  hasPart(key, kind, i) { return PARTS[kind][i][2] === 0 || this.car(key)[kind + 's'].includes(i); }
  part(key, kind, i) { const c = this.car(key), [, lv, price] = PARTS[kind][i]; if (this.hasPart(key, kind, i)) { c[kind] = i; this.save(); return 'set'; } if (this.level < lv) return 'locked'; if (!this.spend(price)) return 'poor'; c[kind + 's'].push(i); c[kind] = i; this.save(); return 'bought'; }
  upgrade(key, u) { const c = this.car(key), price = UPGRADES[u][2][c[u]]; if (price === undefined) return 'max'; if (!this.spend(price)) return 'poor'; c[u]++; this.save(); return 'bought'; }
  hurt(key, n) { const c = this.car(key); c.dmg = Math.min(1, c.dmg + n); return c.dmg; }
  repairCost(key) { const d = this.car(key).dmg; return d < .02 ? 0 : 40 + Math.round(d * 460 / 10) * 10; }
  repair(key) { const n = this.repairCost(key); if (!n) return 'fine'; if (!this.spend(n)) return 'poor'; this.car(key).dmg = 0; this.save(); return 'fixed'; }
  style(key) { const c = this.car(key); return Math.round(20 + [0, 8, 12, 18, 24, 4][c.spoiler] + c.kit * 10 + (c.glow ? 10 : 0) + (c.artOn ? 12 : c.paint ? 8 : 0) + (c.wheels ? 5 : 0) + (c.tint ? 4 : 0) + (this.s.plate ? 5 : 0) - c.dmg * 25); } // out of 106, for the car meet
  tuned(key, sp) { const c = this.car(key), d = c.dmg, { gear: g, ride: r, drift: s, nos: n } = c.set; return { ...sp, top: sp.top * (1 + .03 * c.engine) * (1 - .07 * d) * (1 + .012 * g), acc: sp.acc * (1 + .07 * c.engine) * (1 - .12 * d) * (1 - .026 * g), grip: sp.grip * (1 + .05 * c.tyres) * (1 + .012 * r - .014 * s), slide: sp.slide * (1 - .09 * s), charge: sp.charge * (1 + .2 * c.boost) * (1 + .07 * s), tank: (1 + .2 * c.boost) * (1 - .09 * n), kick: 1 + .09 * n, rough: 1 + .22 * r, turn: 1 + .07 * r, ride: r }; }
}
