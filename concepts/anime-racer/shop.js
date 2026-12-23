// Money, paint and upgrades, remembered in this browser.
export const PAINTS = [['Factory', null, null, 0], ['Midnight', '#23265e', '#ffd23c', 300], ['Cherry', '#ff9ec8', '#fffaf0', 300], ['Mint', '#8ff0cf', '#2a2350', 300], ['Inferno', '#ff5a1f', '#ffd23c', 500], ['Ocean', '#1f7de0', '#fffaf0', 500], ['Lime', '#b7f02c', '#1b1836', 500], ['Violet', '#7a4bd6', '#22e6ff', 800], ['Rose', '#d81e5b', '#1b1836', 800], ['Gold', '#e8b53a', '#1b1836', 1500]];
export const WHEELS = [['Factory', null, 0], ['White', '#f4f0fa', 150], ['Black', '#2a2744', 150], ['Gold', '#f2c230', 300], ['Red', '#e8203a', 300], ['Cyan', '#22e6ff', 450]];
export const FLAMES = [['Factory', null, 0], ['Pink', '#ff4fb0', 200], ['Green', '#3dffb0', 200], ['Gold', '#ffc21f', 200], ['Red', '#ff2440', 350], ['Violet', '#a06bff', 350]];
export const UPGRADES = { engine: ['Engine', 'More top speed and pull', [600, 1400, 2800]], tyres: ['Tyres', 'More grip in corners', [500, 1200, 2400]], boost: ['Boost', 'Fills faster and lasts longer', [500, 1200, 2400]] };
const fresh = () => ({ cash: 300, own: {}, cars: {}, medals: {}, wins: 0, escapes: 0 });
export class Shop {
  constructor(store) { this.store = store; let s = {}; try { s = JSON.parse(store.get('garage') || '{}') || {}; } catch { } const f = fresh(), num = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}; this.s = { ...f, cash: s.cash === undefined ? f.cash : num(s.cash), own: obj(s.own), cars: obj(s.cars), medals: obj(s.medals), wins: num(s.wins), escapes: num(s.escapes) }; }
  save() { this.store.set('garage', JSON.stringify(this.s)); }
  car(k) { const c = this.s.cars[k] ||= {}, lim = (v, n) => Number.isInteger(v) && v >= 0 && v < n ? v : 0; c.paint = lim(c.paint, PAINTS.length); c.wheels = lim(c.wheels, WHEELS.length); c.flame = lim(c.flame, FLAMES.length); for (const u in UPGRADES) c[u] = lim(c[u], 4); return c; }
  pay(n) { this.s.cash = Math.max(0, Math.round(this.s.cash + n)); this.save(); }
  has(kind, i) { return i === 0 || !!this.s.own[kind + i]; }
  // colours are bought once and work on every car; upgrades belong to one car. Returns what happened.
  pick(key, kind, i, list) { const c = this.car(key), price = list[i].at(-1); if (!this.has(kind, i)) { if (this.s.cash < price) return 'poor'; this.s.cash -= price; this.s.own[kind + i] = 1; c[kind] = i; this.save(); return 'bought'; } c[kind] = i; this.save(); return 'set'; }
  upgrade(key, u) { const c = this.car(key), price = UPGRADES[u][2][c[u]]; if (price === undefined) return 'max'; if (this.s.cash < price) return 'poor'; this.s.cash -= price; c[u]++; this.save(); return 'bought'; }
  tuned(key, sp) { const c = this.car(key); return { ...sp, top: sp.top * (1 + .03 * c.engine), acc: sp.acc * (1 + .07 * c.engine), grip: sp.grip * (1 + .05 * c.tyres), charge: sp.charge * (1 + .2 * c.boost), tank: 1 + .2 * c.boost }; }
}
