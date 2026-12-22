// ================= seasons =================
// Every 4 days the season turns: spring → summer → autumn → winter. Each one recolours the ground and the
// trees, changes the weather, which crops grow well, how fast you get hungry, how long days and nights are,
// and which of the dead come ashore at night. Frostfang, the volcano and the ghost isle keep their own look.
const SLEN = 4;
const SEAS = {
  spring: { n: 'Spring', col: '#ff8fb1', day: 150, night: 0, hunger: 1, crop: ['carrot', 'herb'], z: 'creeper',
    d: 'Rain is common and crops grow quickly. Carrots and herbs grow best. Vine creepers hide in the bushes.',
    wx: { rain: 1.8, cloudy: 1.3, fog: 1.2, storm: .8, clear: .8 },
    pal: { grass: '#8dba56', grass2: '#7fae4c', jgrass: '#8fc650', tuft: '#4c8231', fl1: '#ff8fb1', fl2: '#ffffff' },
    tree: { m: '#7cc457', n: '#5aa547', o: '#3d7a3a' }, leaf: ['#ff8fb1', '#ffc2d4', '#ffffff', '#9fd06a'] },
  summer: { n: 'Summer', col: '#ffd24a', day: 175, night: -20, hunger: 1, crop: ['corn'], z: 'crab', dry: 1.7,
    d: 'Long days and short nights. Beds dry out fast, so water them. Corn grows best. Storms hit hard. Crab-walkers come up the beach.',
    wx: { clear: 1.5, storm: 1.5, rain: .55, fog: .3, cloudy: .8 }, pal: null, tree: null, leaf: null },
  autumn: { n: 'Autumn', col: '#ff9a2e', day: 140, night: 10, hunger: 1.1, crop: ['pumpkin'], z: 'ghost', harvest: .5,
    d: 'Windy and foggy. Pumpkins grow best, and every harvest may give extra. Ghosts drift in on foggy nights.',
    wx: { windy: 2.2, fog: 1.8, cloudy: 1.2, clear: .8 },
    pal: { grass: '#b49f50', grass2: '#bd8b44', jgrass: '#b8a84c', tuft: '#8c5828', fl1: '#e5484d', fl2: '#ff9a2e' },
    tree: { m: '#e8963a', n: '#c4682e', o: '#8a4a2a' }, leaf: ['#e08a3a', '#c9662e', '#e8a040', '#d9b44a', '#b84545'] },
  winter: { n: 'Winter', col: '#9fd3f0', day: 120, night: 40, hunger: 1.3, crop: [], z: 'frost', grow: .35, snow: 1,
    d: 'Short days and long, cold nights. You get hungry faster and crops barely grow (herbs cope best). Snow falls instead of rain. Frost-dead freeze you as they bite. Warm soup helps.',
    wx: { cloudy: 1.5, rain: 1.2, storm: .6, fog: .8, windy: 1.1 },
    pal: { grass: '#e6edf4', grass2: '#d3deea', jgrass: '#dbe4ee', tuft: '#b4c4d6', fl1: '#ffffff', fl2: '#9fd3f0' },
    tree: { m: '#eef3fa', n: '#c9d8ea', o: '#8fa8c4' }, leaf: ['#ffffff', '#e8ecff'] },
};
const SORD = ['spring', 'summer', 'autumn', 'winter'];
const seasonOf = d => SORD[Math.floor(Math.max(0, (d || 1) - 1) / SLEN) % 4];
const seasonK = () => G ? seasonOf(G.day) : 'spring';
const SE = () => SEAS[seasonK()];
const seasonDay = () => ((Math.max(1, G.day) - 1) % SLEN) + 1;
// colours as the world started (summer is the island's own look)
const SBASE = { col: {}, biome: {}, leaf: LCOLS.tree.slice(), jleaf: LCOLS.jtree.slice(), tree: null, jtree: null };
COL.fl1 = hex('#ffd24a'); COL.fl2 = hex('#e5484d');
for (const k of ['grass', 'grass2', 'jgrass', 'tuft', 'fl1', 'fl2']) SBASE.col[k] = COL[k];
for (const k of ['palm', 'reef', 'jungle']) SBASE.biome[k] = BIOME[k][5];
const SBIOME = { // grass on the other green islands
  spring: { palm: ['#cce872', '#b8da60'], reef: ['#cfd890', '#bcc47c'], jungle: ['#86b84a', '#68a83e'] },
  autumn: { palm: ['#d6c860', '#c8a64e'], reef: ['#d6c27e', '#c4a468'], jungle: ['#b0983e', '#9a7a34'] },
  winter: { palm: ['#eef2f6', '#dde5ee'], reef: ['#e9eef4', '#d6dfe9'], jungle: ['#dfe8f0', '#c9d6e3'] },
};
const STREE = {};
function treeSkin(base, s) {
  const key = base + '_' + s; if (STREE[key]) return STREE[key];
  const src = SEAS[s].tree; if (!src) return null;
  const m = base === 'jtree' && s !== 'winter' ? { m: shade(src.m, -.08), n: shade(src.n, -.1), o: shade(src.o, -.1) } : src;
  addSpr('__t', recol('tree', m), A.s.tree.ox, A.s.tree.oy); STREE[key] = S.__t; delete S.__t; return STREE[key];
}
function shade(h, k) { const c = hex(h); return '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v * (1 + k)))).toString(16).padStart(2, '0')).join(''); }
let SEASON_ON = null;
function applySeason(force) {
  const s = seasonK(); if (s === SEASON_ON && !force) return; SEASON_ON = s;
  const E = SEAS[s];
  for (const k in SBASE.col) COL[k] = E.pal && E.pal[k] ? hex(E.pal[k]) : SBASE.col[k];
  for (const k in SBASE.biome) BIOME[k][5] = SBIOME[s] ? SBIOME[s][k].map(hex) : SBASE.biome[k];
  if (!SBASE.tree) { SBASE.tree = S.tree; SBASE.jtree = S.jtree; }
  S.tree = treeSkin('tree', s) || SBASE.tree; S.jtree = treeSkin('jtree', s) || SBASE.jtree;
  LCOLS.tree = E.leaf || SBASE.leaf; LCOLS.jtree = E.leaf || SBASE.jleaf;
  chunks.clear(); WCH.clear();
  seasonHud(true);
}
// crops: in-season ones grow faster, winter slows nearly everything
function seasonGrow(crop) {
  const E = SE(); if (seasonK() === 'winter') return crop === 'herb' ? .7 : E.grow;
  return E.crop.includes(crop) ? 1.3 : 1;
}
const seasonDry = () => SE().dry || 1;
const seasonHunger = () => SE().hunger * (seasonK() === 'winter' && G.x.buffs?.warm > 0 ? .8 : 1);
const seasonNight = () => SE().night;
function seasonZombie() { const E = SE(); return G.p.layer === 0 && (G.isle === 0 || isleAt(G.p.x, G.p.y) === 0) && rand() < (seasonK() === 'winter' ? .25 : .16) ? E.z : null; }
function seasonWx(W) { const m = SE().wx; for (const k in W) W[k] *= m[k] ?? 1; }
const seasonSnow = () => !!SE().snow && G.p.layer === 0;
function seasonSunrise(msgs) {
  const d = G.day; if (d < 2) return;
  if ((d - 1) % SLEN === 0) { const E = SE(); applySeason(); banner(`${E.n} comes to the harbor`, E.d); G.x.seasons = (G.x.seasons || 0) + 1; if (seasonK() === 'spring') G.x.years = (G.x.years || 0) + 1; }
  else if ((d - 1) % SLEN === SLEN - 1) msgs.push(`${SEAS[seasonOf(d + 1)].n} starts tomorrow`);
}
// ---- HUD: a small season badge under the day ----
const SICON = {
  spring: pat(['.P.P.', 'PwPwP', '.PyP.', 'PwPwP', '.PgP.', '..g..']),
  summer: pat(['y.y.y', '.yyy.', 'yyoyy', '.yyy.', 'y.y.y']),
  autumn: pat(['..b..', '.oxo.', 'oxoxo', '.oxo.', '..o..']),
  winter: pat(['..w..', 'w.w.w', '.www.', 'wwIww', '.www.', 'w.w.w', '..w..']),
};
if (!$('season')) { const b = el('div', { class: 'panel', id: 'season', role: 'status', html: '<img class="ico" alt=""><span></span>' }); $('phase').after(b); }
function seasonHud(force) {
  const b = $('season'); if (!G || !G.x) return;
  const s = seasonK(), k = s + seasonDay() + (G.visit ? 'v' : ''); if (b.dataset.k === k && !force) return; b.dataset.k = k;
  b.querySelector('img').src = 'img/ic_' + s + '_24.png'; b.querySelector('span').textContent = `${SEAS[s].n.toUpperCase()} ${seasonDay()}/${SLEN}`;
  b.dataset.s = s; b.title = SEAS[s].d; b.setAttribute('aria-label', `${SEAS[s].n}, day ${seasonDay()} of ${SLEN}. ${SEAS[s].d}`);
}
function seasonHTML() {
  const s = seasonK(), E = SEAS[s], nx = SEAS[seasonOf(G.day + SLEN - seasonDay() + 1)];
  return `<h3>${esc(E.n)} · day ${seasonDay()} of ${SLEN}</h3><p class="fine">${esc(E.d)}</p><p class="fine">Next: ${esc(nx.n)} in ${SLEN - seasonDay() + 1} day${SLEN - seasonDay() ? 's' : ''}.</p>`;
}
XT.season = () => ({ k: seasonK(), day: seasonDay(), dayLen: G.dayLen, grass: COL.grass.slice(), tree: S.tree === SBASE.tree ? 'base' : 'skin' });
XT.applySeason = () => applySeason(true);
