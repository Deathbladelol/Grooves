// ================= extensions: helpers, settings, new art =================
function seeded(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let RS0 = null;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = (tag, attrs = {}, parent) => { const e = document.createElement(tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k]; else e.setAttribute(k, attrs[k]); } if (parent) parent.appendChild(e); return e; };
const XT = {}; // test hooks

// ---- settings (kept on this device) ----
const SET = { music: 1, sfx: 1, shake: true, nums: true, shadows: true, flash: true, touch: 'm', lefty: false };
try { Object.assign(SET, JSON.parse(localStorage.getItem('llh-settings') || '{}')); } catch (e) {}
function applySet() { document.body.dataset.tsize = SET.touch; document.body.classList.toggle('lefty', !!SET.lefty); if (window.Music && !muted) Music.volume = SET.music; }
function saveSet() { try { localStorage.setItem('llh-settings', JSON.stringify(SET)); } catch (e) {} applySet(); }
applySet();

// ---- sprites ----
Object.assign(PC, { a: '#4f5f80', f: '#9cc47f', h: '#86b9a9', i: '#e8ecff', I: '#9fd3f0', j: '#5b4b55', q: '#c9ccd6', u: '#b84545', v: '#3a3646', x: '#ff6a2e', z: '#6aa84f', A: '#d6e06a', C: '#25643a' });
function decodeMap(o, map) {
  const c = document.createElement('canvas'); c.width = o.w; c.height = o.h;
  const g = c.getContext('2d'), im = g.createImageData(o.w, o.h), eyes = [];
  o.d.split('|').forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch === '.') continue;
    const col = map[ch] || A.pal[A.CH.indexOf(ch)], v = hex(col), p = (y * o.w + x) * 4; if (col === '#e5484d') eyes.push([x, y]);
    im.data[p] = v[0]; im.data[p + 1] = v[1]; im.data[p + 2] = v[2]; im.data[p + 3] = 255; } });
  g.putImageData(im, 0, 0); c.eyes = eyes; return c;
}
const whiteOf = c => mk(c.width, c.height, g => { g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); });
function addSpr(k, img, ox = -1, oy = -1) { S[k] = { o: { ox, oy, w: img.width, h: img.height }, img, white: whiteOf(img) }; S[k].flip = flipped(img); S[k].wflip = flipped(S[k].white); }
function scaleUp(c, n) {
  const o = mk(c.width * n, c.height * n, g => { g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, c.width * n, c.height * n); });
  o.eyes = []; for (const [x, y] of c.eyes || []) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) o.eyes.push([x * n + i, y * n + j]); return o;
}
const recol = (k, map) => decodeMap(A.s[k], map);
// zombie variants (walker: 9 skin, a shade, c shirt, d shirt shade, e trousers · drowned: f hair, g skin, h shade, i shirt, j shade · bloater: k skin, l spots)
addSpr('climber', recol('walker', { 9: '#a99bc4', a: '#7c6f9a', c: '#5b4b55', d: '#3b3040', e: '#3b4466' }));
addSpr('burrower', recol('walker', { 9: '#c09a6a', a: '#8a6440', c: '#6b3a22', d: '#4a2a18', e: '#5b4a3e' }));
addSpr('spitter', recol('bloater', { k: '#d6e06a', l: '#8fb03a' }));
addSpr('frost', recol('walker', { 9: '#bfe3f5', a: '#8cc3e0', c: '#e8ecff', d: '#a8bcd8', e: '#4f6f9f' }));
addSpr('magma', recol('walker', { 9: '#5b4b55', a: '#ff9a2e', c: '#3a2e2a', d: '#ff6a2e', e: '#3a2e2a' }));
addSpr('creeper', recol('walker', { 9: '#6fbf4a', a: '#3d8a43', c: '#25643a', d: '#4fa04a', e: '#3f7d4a' }));
addSpr('sailor', recol('drowned', { i: '#f4f1d8', j: '#3b4466', f: '#3b4466', e: '#2a6fb0' }));
addSpr('ghost', recol('walker', { 9: '#e8ecff', a: '#b8c4e8', c: '#d8e0f8', d: '#aab4d8', e: '#c8d0f0' }));
addSpr('crab', recol('walker', { 9: '#ff8a5a', a: '#d9603a', c: '#f3dc9e', d: '#e3c47f', e: '#2a6fb0' }));
{ const k = scaleUp(recol('drowned', { g: '#5f9586', h: '#3f6f66', i: '#6a4c99', j: '#8e6bbf', f: '#25643a' }), 2);
  const g = k.getContext('2d'); g.fillStyle = '#2b2a33'; g.fillRect(4, 0, 14, 5); g.fillStyle = '#ffd24a'; for (const x of [5, 9, 13]) g.fillRect(x, 0, 3, 4); g.fillRect(5, 2, 11, 2); g.fillStyle = '#e5484d'; g.fillRect(10, 2, 1, 1);
  addSpr('king', k); }
addSpr('hive', scaleUp(recol('bloater', { k: '#9b6bd6', l: '#6a4c99', e: '#3b3040' }), 2));
addSpr('captain', scaleUp(recol('drowned', { i: '#b84545', j: '#8a3030', f: '#2b2a33', e: '#2b2a33' }), 2));
addSpr('stalker', mk(16, 26, () => {}), -1, -1); // stand-in; the Shadow Stalker draws from its own sheets
addSpr('medic', recol('guard', { V: '#f4f1d8', W: '#e5484d', 5: '#e5484d' }));
// tree skins
const TSKIN = { frost: ['snowtree', { m: '#eef3fa', n: '#c9d8ea', o: '#8fa8c4' }], iron: ['ashtree', { m: '#7c7886', n: '#5c5868', o: '#3e3a4a', p: '#3a2e2a', q: '#2b2420' }],
  light: ['ghosttree', { m: '#8e7fa8', n: '#6a5a88', o: '#4a3c66' }], jungle: ['jtree', { m: '#4fa04a', n: '#2f7a3a', o: '#1d5a30' }], palm: ['bananatree', { m: '#7fcf52' }], reef: ['windtree', { m: '#8fa65a' }] };
for (const k in TSKIN) addSpr(TSKIN[k][0], recol('tree', TSKIN[k][1]), A.s.tree.ox, A.s.tree.oy);
// resource nodes and their items
const NP = {
  coconut: ['..g.g..', '.gGgGg.', 'gG.b.Gg', '...b...', '.mmbmm.', 'mbmmmbm', '.mm.mm.'],
  ice: ['...c...', '..cwc..', '.Icwc..', '.IcwcI.', 'IIcwcIc', 'IcccIcc'],
  obsidian: ['...k...', '..kpk..', '.kkpkk.', 'kkpkkpk', 'kkkkkkk', '.vvvvv.'],
  glyph: ['.ssss.', 'sSyySs', 'sSySSs', 'sSyySs', 'sSSySs', 'sSyySs', 'ssssss'],
  salvage: ['..b.....', '.bll..s.', 'bltlb.ss', 'lllbbsSs', '.bbbbss.'],
  lily: ['.c...c.', 'cwc.cwc', '.cwcwc.', '..cwc..', '...g...', '..gg...', '.g.....'],
};
const NODEX = {
  coconut: { hp: 1, label: 'Shake down coconuts', give: { coconut: 2 }, isle: 'palm' },
  ice: { hp: 3, block: [5, 3, 0], label: 'Mine ice', give: { ice: 2 }, need: 'pick', isle: 'frost' },
  obsidian: { hp: 4, block: [5, 3, 0], label: 'Mine obsidian', give: { obsidian: 2 }, need: 'pick', isle: 'iron' },
  glyph: { hp: 3, block: [5, 3, 0], label: 'Chip the glyph stone', give: { glyph: 1 }, need: 'pick', isle: 'jungle' },
  salvage: { hp: 2, label: 'Salvage the wreckage', give: { brass: 1, wood: 1 }, isle: 'reef' },
  lily: { hp: 1, label: 'Pick a spirit lily', give: { lily: 1 }, isle: 'light' },
};
const XRES = { coconut: ['Coconut', 'Use to eat: heals 2 hearts'], ice: ['Ice crystal', 'Cold as the Frostfang wind. Used to light its beacon and for upgrades'], obsidian: ['Obsidian', 'Volcanic glass from Ironback. Used for beacons and weapon upgrades'],
  glyph: ['Glyph shard', 'Carved stone from the Mangrove ruins'], brass: ['Brass fitting', 'Salvage from the wrecks of the reef'], lily: ['Spirit lily', 'A pale flower that glows at night on Lighthouse Rock'] };
for (const k in NP) { const c = pat(NP[k]); PI['n_' + k] = c; PIU['n_' + k] = c.toDataURL(); regS('n_' + k, c, -Math.floor(c.width / 2), -c.height + 3); NODE[k] = { ...NODEX[k], spr: 'n_' + k }; }
for (const k in XRES) ITEMDEF[k] = { n: XRES[k][0], d: XRES[k][1], ic: PIU['n_' + (k === 'brass' ? 'salvage' : k)] };
// landmarks and camp buildings
const XP = {
  beacon: pat(['tttttttttttt', 'blllllllllll', '.bbbbbbbbbb.', '...SSSSSS...', '...SsSSsS...', '...SSSSSS...', '...SSsSSS...', '...SSSSsS...', '...SsSSSS...', '..SSSSSSSS..', '.SSSsSSSSsS.', 'SSSSSSSSSSSS', 'ssssssssssss']),
  pyre: pat(['.....bb.....', '....bltb....', '...bltltb...', '..bltltltb..', '.bltltltltb.', 'bltltltltltb', 'ssssssssssss', 'sSsSsSsSsSss']),
  board: pat(['tlllllllllllt', 'lbbbbbbbbbbbl', 'lbeeebbeeebbl', 'lbeeebbeeebbl', 'lbbbbbbeeebbl', 'lbeeebbeeebbl', 'lbeeebbbbbbbl', 'tlllllllllllt', '.b.........b.', '.b.........b.', '.b.........b.']),
  stash: pat(['.lllllllllll.', 'ltttttttttttl', 'lbbbbbyybbbbl', 'bbbbbbyybbbbb', 'blllllllllllb', 'blllllllllllb', 'bbbbbbbbbbbbb']),
  stash2: pat(['.SSSSSSSSSSS.', 'SqqqqqqqqqqqS', 'SsssssyysssSS', 'ssssssyysssss', 'slllllllllllS', 'slllllllllllS', 'sssssssssssss']),
  tiki: pat(['.lll.', 'lyyyl', 'lkykl', 'lllll', '.rrr.', 'lwlwl', 'lllll', '.lll.', '.lll.', '.lll.']),
  spire: pat(['..c..', '..c..', '.cwc.', '.cwI.', '.cwI.', 'IcwII', 'IcwcI', 'IIIII']),
  pillar: pat(['ssssss', 'sSSSSs', 'sSyySs', 'sSySSs', 'sSyySs', 'sSSySs', 'sSSSSs', 'sSyySs', 'sSSSSs', 'ssssss']),
  pillarOn: pat(['ssssss', 'sSSSSs', 'sScwSs', 'sScSSs', 'sScwSs', 'sSScSs', 'sSSSSs', 'sScwSs', 'sSSSSs', 'ssssss']),
  pillarHi: pat(['ssssss', 'sSSSSs', 'sSyySs', 'sSyySs', 'sSyySs', 'sSyySs', 'sSSSSs', 'sSyySs', 'sSSSSs', 'ssssss']),
  grave: pat(['.SSS.', 'SsssS', 'SsksS', 'SkkkS', 'SsksS', 'SsssS', 'sssss']),
};
XP.workshop = outl(mk(28, 24, g => {
  R(g, '#8f522b', 2, 0, 24, 2); R(g, '#a35f2e', 0, 2, 28, 5); R(g, '#c9803f', 0, 2, 28, 1); R(g, '#6b3a22', 0, 6, 28, 1);
  R(g, '#c9803f', 2, 7, 24, 13); for (let x = 2; x < 26; x += 4) R(g, '#a35f2e', x, 7, 1, 13);
  R(g, '#3a2e2a', 9, 10, 10, 10); R(g, '#5b4a3e', 9, 10, 10, 1);
  R(g, '#6a6778', 11, 15, 6, 2); R(g, '#8d8a99', 10, 14, 8, 1); R(g, '#4f4b5c', 13, 17, 2, 3); R(g, '#ff9a2e', 4, 16, 3, 2); R(g, '#ffd24a', 5, 15, 1, 1);
  R(g, '#8d8a99', 0, 20, 28, 4); R(g, '#b0adbb', 0, 20, 28, 1);
  R(g, '#e8edf2', 21, 9, 4, 1); R(g, '#8f522b', 22, 10, 1, 4);
}));
XP.ship = outl(mk(64, 44, g => {
  R(g, '#8f522b', 30, 2, 2, 30); R(g, '#8f522b', 14, 8, 2, 24); R(g, '#8f522b', 46, 10, 2, 22);
  for (const [x, y, w, h] of [[20, 4, 22, 22], [6, 10, 18, 16], [38, 12, 18, 14]]) { R(g, '#f4f1d8', x, y, w, h); R(g, '#d9d4b4', x, y + h - 3, w, 3); }
  R(g, '#e5484d', 32, 0, 8, 4); R(g, '#e5484d', 25, 12, 12, 2);
  R(g, '#6b3a22', 0, 30, 64, 4); R(g, '#a35f2e', 2, 34, 60, 5); R(g, '#8f522b', 6, 39, 52, 4); R(g, '#c9803f', 2, 34, 60, 1);
  for (let x = 8; x < 58; x += 8) R(g, '#2b2a33', x, 36, 3, 2);
}));
for (const k in XP) regS('x_' + k, XP[k], -Math.floor(XP[k].width / 2), -XP[k].height + 2);
// tiny pixel digits for damage numbers
const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001010010', '111101111101111', '111101111001111'];
function drawNum(n, x, y, col) {
  const s = String(n), w = s.length * 4 - 1; x = Math.round(x - w / 2); y = Math.round(y);
  ctx.fillStyle = '#2b2a33'; for (let k = 0; k < s.length; k++) { const d = DIG[+s[k]]; if (!d) continue; for (let i = 0; i < 15; i++) if (d[i] === '1') ctx.fillRect(x + k * 4 + i % 3 - 1, y + (i / 3 | 0) - 1, 3, 3); }
  ctx.fillStyle = col; for (let k = 0; k < s.length; k++) { const d = DIG[+s[k]]; if (!d) continue; for (let i = 0; i < 15; i++) if (d[i] === '1') ctx.fillRect(x + k * 4 + i % 3, y + (i / 3 | 0), 1, 1); }
}
// the artifact carries the world, cave and effect sprites in one file (art-pack.js, made by site_tools/make_pack.py); the website has them one by one
function artURL(p) { return (window.ARTPACK && window.ARTPACK[p]) || p; }
