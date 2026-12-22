// ================= world art (sprite handoff v6-v9) =================
// New environment sprites at 1 sprite pixel = 0.5 world units. at() and swayAt() look here first,
// so every old atlas key keeps its place, y-sort and shadow; anything not loaded yet falls back to the old art.
var WSPEC = {"tree":[1,46,49,0,23,46,"b",[-9,-9,19,23]],"tree2":[1,41,49,0,20,47,"b",[-9,-9,19,23]],"tree3":[1,40,53,0,20,50,"b",[-9,-9,19,23]],"bigtree":[1,73,74,0,35,69,"b",[-13,-13,27,31]],"tree_spring":[1,46,49,0,23,46,"b",[-9,-9,19,23]],"tree2_spring":[1,41,49,0,20,47,"b",[-9,-9,19,23]],"tree3_spring":[1,40,53,0,20,50,"b",[-9,-9,19,23]],"bigtree_spring":[1,73,75,0,35,70,"b",[-13,-13,27,31]],"tree_autumn":[1,46,49,0,23,46,"b",[-9,-9,19,23]],"tree2_autumn":[1,41,49,0,20,47,"b",[-9,-9,19,23]],"tree3_autumn":[1,40,53,0,20,50,"b",[-9,-9,19,23]],"bigtree_autumn":[1,73,74,0,35,69,"b",[-13,-13,27,31]],"tree_winter":[1,46,50,0,23,47,"b",[-9,-9,19,23]],"tree2_winter":[1,41,50,0,20,48,"b",[-9,-9,19,23]],"tree3_winter":[1,40,54,0,20,51,"b",[-9,-9,19,23]],"bigtree_winter":[1,73,74,0,35,69,"b",[-13,-13,27,31]],"stump":[1,12,12,0,6,8,"b",[-3,-1,7,5]],"bush":[1,31,21,0,15,17,"b",[-7,-5,15,11]],"berry":[1,31,22,0,15,17,"b",[-7,-5,15,11]],"fibergrass":[1,19,19,0,9,14,"b",[-1,-8,9,10]],"rock":[1,16,12,0,9,9,"b",[-1,-1,9,7]],"bigrock":[1,23,17,0,12,13,"b",[-1,-1,12,9]],"pebble":[1,9,6,0,5,4,"b",[-1,-1,6,5]],"palm":[1,50,63,0,14,59,"p",null],"palm2":[1,54,64,0,36,60,"p",null],"palm3":[1,56,63,0,23,59,"p",null],"f2":[1,18,25,0,9,23,"b",[-1,-1,9,12]],"vpost2":[1,12,31,0,6,26,"b",[-1,-3,7,12]],"g2":[1,28,19,0,14,19,"b",[-1,2,16,8]],"swall2":[1,18,21,0,9,18,"b",[-1,-3,10,12]],"f1":[1,18,26,0,9,24,"b",[-1,-1,9,12]],"vpost1":[1,12,20,0,6,15,"b",[-1,-3,7,12]],"g1":[1,28,20,0,14,19,"b",[-1,2,16,8]],"swall1":[1,20,19,0,11,13,"b",[-1,-3,10,12]],"f0":[1,22,16,0,10,9,"b",[-1,5,9,6]],"vpost0":[1,12,14,0,6,9,"b",[-1,-3,7,12]],"g0":[1,28,17,0,14,8,"b",[-1,6,16,4]],"swall0":[1,19,15,0,9,8,"b",[-1,-3,10,12]],"hut":[1,82,84,0,41,61,"b",[-2,-1,38,35]],"hut2":[1,82,84,0,41,61,"b",[-2,-1,38,35]],"hut3":[1,82,97,0,41,61,"b",[-2,-1,38,35]],"fire":[1,24,15,0,12,9,"b",[-6,-2,15,9]],"flame":[4,10,17,8,5,16,"b",[0,0,7,6]],"torch":[4,6,30,8,3,29,"b",[-2,-2,5,15]],"barrel":[1,18,26,0,9,21,"b",[-1,-1,9,10]],"barrelw":[1,18,28,0,9,23,"b",[-1,-1,9,10]],"crate":[1,20,27,0,10,20,"b",[-1,-1,10,10]],"cell0":[1,26,14,0,13,8,"c",[0,0,12,9]],"cell1":[1,26,15,0,13,9,"c",[0,0,12,9]],"cell2":[1,26,16,0,13,10,"c",[0,0,12,9]],"cell3":[1,26,18,0,13,12,"c",[0,0,12,9]],"tent":[1,46,38,0,23,28,"b",[-11,-1,23,12]],"board":[1,30,30,0,15,29,"p",null],"stash":[1,28,22,0,14,17,"p",null],"stash2":[1,28,22,0,14,17,"p",null],"workshop":[1,62,71,0,28,58,"p",null],"goldchest":[1,29,21,0,10,13,"b",[-1,-1,11,8]],"arcade":[8,31,58,8,15,52,"b",[-7,-18,14,19]],"casino":[8,29,50,8,14,44,"b",[-7,-18,14,19]],"henhouse":[1,32,39,0,16,27,"b",[0,-1,18,17]],"penback":[1,52,31,0,26,24,"b",null],"penfront":[1,52,15,0,26,6,"b",null],"hole":[1,28,14,0,14,8,"c",[-6,-4,13,9]],"ladder":[1,28,26,0,14,18,"b",[-1,-1,8,16]],"watchtower":[1,42,77,0,21,63,"b",[-2,-5,19,32]],"spikes":[1,22,14,0,11,10,"c",[-1,-1,11,7]],"cannon":[1,35,27,0,18,21,"b",[0,0,14,11]],"turret":[1,32,26,0,16,19,"b",[1,2,16,13]],"flood":[1,16,31,0,8,28,"b",[-3,-11,9,14]],"floodOn":[1,16,31,0,8,28,"b",[-3,-11,9,14]],"wire":[1,22,11,0,11,10,"c",null],"bonfire":[1,36,23,0,18,15,"p",null],"bigflame":[4,18,29,8,9,26,"b",null],"dock":[1,38,99,0,19,51,"c",[-2,-1,16,42]],"wreck":[1,50,19,0,25,13,"b",[-1,-1,20,11]],"plank":[1,24,11,0,12,8,"b",[-1,1,13,9]],"raft":[1,38,22,0,18,12,"b",null],"hull":[1,36,14,0,18,9,"b",null],"sail":[1,21,32,0,9,31,"b",null],"ship":[1,135,100,0,59,95,"b",[-33,-44,66,46]],"pyre":[1,38,35,0,19,27,"p",null]}; // name: [frames, fw, fh, fps, pivotX, pivotY, align b|c|p, oldBox]
Object.assign(WSPEC, {"hb_ruin":[1,46,24,0,23,17,"t"],"hb_supply":[1,47,36,0,21,30,"t"],"hb_net":[1,68,38,0,32,32,"t"],"hb_stall":[1,58,38,0,25,32,"t"],"hb_inn":[1,74,83,0,37,76,"t"],"hb_yard":[1,95,32,0,47,25,"t"],"hb_bell":[1,34,56,0,17,49,"t"],"hb_light":[1,43,91,0,21,82,"t"],"hb_lamp":[1,14,33,0,4,31,"t"],"hb_skiff":[1,61,24,0,29,14,"t"],"hb_juke":[1,18,34,0,9,31,"t"]});
Object.assign(WSPEC, {"farm_trough":[1,36,16,0,18,12,"t"],"farm_troughf":[1,36,16,0,18,12,"t"],"farm_water":[1,24,30,0,12,25,"t"],"farm_waterf":[1,24,30,0,12,25,"t"],"farm_hay":[1,30,24,0,16,17,"t"],"farm_barn":[1,90,83,0,45,73,"t"],"farm_nest":[1,28,26,0,14,25,"t"],"farm_nestf":[1,28,26,0,14,25,"t"],"farm_scare":[1,36,42,0,18,40,"t"],"farm_hive":[1,23,33,0,11,29,"t"],"farm_salt":[1,15,21,0,7,18,"t"],"farm_smoker":[1,32,48,0,18,42,"t"],"farm_post":[1,6,20,0,3,18,"t"],"farm_gate":[1,22,20,0,11,18,"t"]});
// shipwrecks and their holds
Object.assign(WSPEC, {"hd_sloop":[1,227,85,0,105,53,"t"],"hd_sloop_rail":[1,208,49,0,104,16,"t"],"hd_sloop_mast":[1,53,52,0,21,48,"t"],"hd_hauler":[1,294,117,0,147,81,"t"],"hd_hauler_rail":[1,292,53,0,146,16,"t"],"hd_hauler_mast":[1,65,62,0,8,58,"t"],"hd_galleon":[1,387,123,0,179,83,"t"],"hd_galleon_rail":[1,356,69,0,178,27,"t"],"hd_galleon_mast":[1,85,88,0,42,83,"t"],"hd_crate":[1,16,21,0,8,17,"t"],"hd_stack":[1,35,31,0,15,26,"t"],"hd_barrels":[1,23,21,0,11,15,"t"],"hd_loot":[1,16,21,0,8,17,"t"],"hd_looto":[1,27,18,0,8,11,"t"],"hd_chest":[1,24,22,0,12,17,"t"],"hd_chesto":[1,24,29,0,12,24,"t"],"hd_lamp":[1,10,20,0,5,35,"t"],"hd_ladder":[1,14,49,0,7,47,"t"],"hd_bunk":[1,30,32,0,15,27,"t"],"hd_cannon":[1,27,23,0,8,16,"t"],"hd_table":[1,30,25,0,15,20,"t"],"hd_bones":[1,23,12,0,10,7,"t"],"hd_hold0":[1,416,208,0,0,0,"t"],"hd_hold1":[1,512,240,0,0,0,"t"],"hd_hold2":[1,576,272,0,0,0,"t"]});
Object.assign(WSPEC, {"bush_frost":[1,30,20,0,15,16,"b",[-7,-5,15,11]],"bush_iron":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"bush_light":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"bush_jungle":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"bush_palm":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"bush_reef":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"beacon_palm":[1,26,45,0,13,39,"p"],"beacon_frost":[1,30,47,0,15,39,"p"],"beacon_iron":[1,28,50,0,14,43,"p"],"beacon_jungle":[1,25,44,0,12,39,"p"],"beacon_reef":[1,32,45,0,16,39,"p"],"lighthouse":[1,52,116,0,26,107,"p"],"lighthouseon":[1,52,116,0,26,107,"p"],"tiki":[1,20,38,0,10,35,"p"],"spire":[1,21,35,0,10,29,"p"],"pillar":[1,17,35,0,8,32,"p"],"pillarOn":[1,17,35,0,8,32,"p"],"pillarHi":[1,17,35,0,8,32,"p"],"grave":[1,20,27,0,10,22,"p"],"clam":[1,50,41,0,25,30,"p"],"idol":[1,46,64,0,23,55,"p"],"ribs":[1,89,39,0,46,29,"p"],"iceberg":[1,56,60,0,28,49,"p"],"vent":[1,51,35,0,26,25,"p"],"columns":[1,45,50,0,22,39,"p"],"shrooms":[1,53,55,0,27,47,"p"],"serpent":[1,49,52,0,26,46,"p"],"anchor":[1,48,57,0,23,48,"p"],"coral":[1,52,38,0,27,28,"p"],"figure":[1,54,48,0,27,39,"p"],"lamptree":[1,50,57,0,25,50,"p"],"keeper":[1,32,56,0,16,50,"p"],"gp_palm":[1,19,8,0,10,5,"p"],"gp_palm2":[1,18,10,0,9,8,"p"],"gp_frost":[1,23,11,0,12,6,"p"],"gp_frost2":[1,12,12,0,6,8,"p"],"gp_iron":[1,20,11,0,10,7,"p"],"gp_iron2":[1,18,14,0,9,11,"p"],"gp_jungle":[1,20,13,0,10,11,"p"],"gp_jungle2":[1,18,16,0,10,13,"p"],"gp_reef":[1,19,13,0,10,10,"p"],"gp_reef2":[1,20,9,0,10,5,"p"],"gp_light":[1,16,14,0,8,10,"p"],"gp_light2":[1,14,18,0,7,14,"p"],"n_coconut":[1,24,18,0,12,14,"p"],"n_ice":[1,18,23,0,9,18,"p"],"n_obsidian":[1,22,21,0,11,16,"p"],"n_glyph":[1,20,22,0,10,18,"p"],"n_salvage":[1,24,16,0,12,13,"p"],"n_lily":[1,21,20,0,11,17,"p"],"snowtree":[1,40,59,0,19,55,"t"],"snowtree2":[1,40,54,0,20,50,"t"],"snowtree3":[1,40,64,0,20,60,"t"],"ashtree":[1,48,47,0,28,41,"t"],"ashtree2":[1,55,46,0,28,40,"t"],"ashtree3":[1,50,47,0,28,41,"t"],"ghosttree":[1,41,58,0,21,52,"t"],"ghosttree2":[1,41,57,0,21,51,"t"],"ghosttree3":[1,41,58,0,23,52,"t"],"jtree":[1,53,55,0,26,48,"t"],"jtree_autumn":[1,53,55,0,26,48,"t"],"jtree_winter":[1,53,55,0,26,48,"t"],"jtree2":[1,53,55,0,26,48,"t"],"jtree2_autumn":[1,53,55,0,26,48,"t"],"jtree2_winter":[1,53,55,0,26,48,"t"],"jtree3":[1,52,55,0,26,48,"t"],"jtree3_autumn":[1,52,55,0,26,48,"t"],"jtree3_winter":[1,52,55,0,26,48,"t"],"choirpole":[1,22,44,0,11,38,"p"],"choirmask":[1,13,16,0,7,13,"p"],"choirwax":[1,13,19,0,7,16,"p"],"bananatree":[1,46,54,0,24,49,"t"],"bananatree2":[1,47,54,0,23,49,"t"],"bananatree3":[1,46,53,0,20,48,"t"],"windtree":[1,48,42,0,17,37,"t"],"windtree2":[1,50,42,0,18,37,"t"],"windtree3":[1,49,44,0,18,39,"t"],"berry_frost":[1,30,20,0,15,16,"b",[-7,-5,15,11]],"fibergrass_frost":[1,26,17,0,13,15,"b",[-1,-8,9,10]],"berry_iron":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"fibergrass_iron":[1,26,17,0,13,15,"b",[-1,-8,9,10]],"berry_light":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"fibergrass_light":[1,26,15,0,13,13,"b",[-1,-8,9,10]],"berry_jungle":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"fibergrass_jungle":[1,26,17,0,13,15,"b",[-1,-8,9,10]],"berry_palm":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"fibergrass_palm":[1,26,17,0,13,15,"b",[-1,-8,9,10]],"berry_reef":[1,30,19,0,15,15,"b",[-7,-5,15,11]],"fibergrass_reef":[1,26,17,0,13,15,"b",[-1,-8,9,10]],"templeopen":[1,68,59,0,34,50,"p"],"templeshut":[1,68,59,0,34,50,"p"],"altar":[1,38,28,0,19,19,"p"],"moonstone":[1,14,17,0,7,13,"p"],"crop_corn1":[1,22,9,0,11,6,"p"],"crop_corn2":[1,22,15,0,11,12,"p"],"crop_corn3":[1,22,22,0,11,19,"p"],"crop_pumpkin1":[1,20,7,0,10,5,"p"],"crop_pumpkin2":[1,24,9,0,12,6,"p"],"crop_pumpkin3":[1,26,12,0,13,9,"p"],"crop_herb1":[1,18,8,0,9,5,"p"],"crop_herb2":[1,20,11,0,10,8,"p"],"crop_herb3":[1,22,13,0,11,10,"p"]}); // landmarks, beacons, shrines, resources, crops and island trees
Object.assign(WSPEC, {"barrel":[1,18,26,0,9,22,"b",[-1,-1,9,10]],"barrel2":[1,18,25,0,9,21,"b",[-1,-1,9,10]],"barrel3":[1,25,25,0,12,17,"b",[-1,-1,10,10]],"barrelf":[4,30,20,3,15,14,"p"],"barrelw":[4,18,25,3,9,21,"b",[-1,-1,9,10]],"crate":[1,24,27,0,12,19,"b",[-1,-1,10,10]],"crate2":[1,26,26,0,13,19,"b",[-1,-1,10,10]],"crate3":[1,34,26,0,13,18,"b",[1,-1,10,10]],"gate0":[1,43,30,0,22,21,"p"],"gate1i":[7,42,32,0,21,30,"p"],"gate1o":[7,42,32,0,21,24,"p"],"gate2i":[7,42,32,0,21,30,"p"],"gate2o":[7,42,32,0,21,24,"p"],"wchest":[1,26,23,0,13,17,"b",[-1,-1,10,10]]}); // handoff v15
var WART = null, WTV = null, TEXR = null, TEX = {}, WCH = new Map();
var WMAP = { x_board: 'board', x_stash: 'stash', x_stash2: 'stash2', x_workshop: 'workshop', x_ship: 'ship', x_pyre: 'pyre', flame0: 'flame', flame1: 'flame', x_tiki: 'tiki', x_spire: 'spire', x_grave: 'grave', x_pillar: 'pillar', x_pillarOn: 'pillarOn', x_pillarHi: 'pillarHi' };
var WSEAS = { tree: 1, tree2: 1, tree3: 1, bigtree: 1 };
var WNOSH = { barrelf: 1, fire: 1, flame: 1, bigflame: 1, spikes: 1, hole: 1, wire: 1, cell0: 1, cell1: 1, cell2: 1, cell3: 1, dock: 1, wreck: 1, plank: 1, penfront: 0 };
function wLoad() {
  const A = {}; let left = Object.keys(WSPEC).length;
  for (const k in WSPEC) { const [n, fw, fh] = WSPEC[k], im = new Image();
    im.onload = () => { const f = []; for (let i = 0; i < n; i++) { const c = mk(fw, fh, g => g.drawImage(im, i * fw, 0, fw, fh, 0, 0, fw, fh)); if (WNOSH[k]) c.nosh = 1; f.push(c); }
      A[k] = { f, ff: null }; if (!--left) { isleTrees(A); metalArt(A); WART = A; WCH.clear(); } };
    im.onerror = () => { if (!--left) { isleTrees(A); metalArt(A); WART = A; WCH.clear(); } }; im.src = artURL('sprites/world_' + k + '.png'); }
  const T = { grass: 'grass', grass_spring: 'grass_spring', grass_autumn: 'grass_autumn', grass_winter: 'grass_winter', sand: 'sand', wet: 'wet', shallow: 'shallow', water: 'water' }; let tl = Object.keys(T).length;
  for (const k in T) { const im = new Image(); im.onload = () => { try { const c = mk(128, 128, g => g.drawImage(im, 0, 0)); TEX[k] = c.getContext('2d').getImageData(0, 0, 128, 128).data; } catch (e) {} if (!--tl && TEX.grass && TEX.sand && TEX.water) { T32C.clear(); T32M.clear(); TEXR = 1; WCH.clear(); } };
    im.onerror = () => { --tl; }; im.src = 'sprites/terrain_' + T[k] + '.png'; }
}
wLoad();
function wName(k, x, y) {
  if (!WART) return null; let n = WMAP[k] || k;
  if (k === 'tree') { const t = WTV || { x, y }; n = ['tree', 'tree2', 'tree3'][Math.floor(hash(Math.round(t.x) * 3 + 17, Math.round(t.y) * 5 + 3) * 2.999)]; }
  else if (ISLETREE[k]) { const t = WTV || { x, y }, v = ['tree', 'tree2', 'tree3'][Math.floor(hash(Math.round(t.x) * 3 + 17, Math.round(t.y) * 5 + 3) * 2.999)], sn = k === 'jtree' ? seasonK() : ''; n = ISLETREE[k] + v + (sn === 'winter' || sn === 'autumn' ? '_' + sn : ''); }
  else if (k === 'berry' || k === 'fibergrass') { const q = k + '_' + kindAt(x, y); if (WART[q]) return q; }
  else if (k === 'crate' && (x || y)) { const h = hash(Math.round(x) * 3 + 5, Math.round(y) * 7 + 1), q = h < .5 ? 'crate' : h < .78 ? 'crate2' : 'crate3'; if (WART[q]) return q; }
  else if (k === 'barrel' && (x || y)) { const q = ['barrel', 'barrel2', 'barrel3'][Math.floor(hash(Math.round(x) * 5 + 3, Math.round(y) * 3 + 11) * 2.999)]; if (WART[q]) return q; }
  else if (k === 'lighthouse') n = lit('light') ? 'lighthouseon' : k;
  else if (k === 'hut') { const h = G && G.x ? G.x.hut || 1 : 1; n = h >= 3 ? 'hut3' : h === 2 ? 'hut2' : 'hut'; }
  if (WSEAS[n]) { const s = seasonK(); if (s !== 'summer') n += '_' + s; }
  return WART[n] ? n : null;
}
// draw a world sprite with image point (ix, iy) on world point (wx, wy); 3-argument drawImage so castShadows sees it
function wDraw(n, wx, wy, ix, iy, fi = 0, flip = false) {
  const a = WART && WART[n]; if (!a) return false; const sp = WSPEC[n]; let im;
  if (flip) { a.ff = a.ff || a.f.map(c => { const d = flipped(c); d.nosh = c.nosh; d._llf = c; return d; }); im = a.ff[fi % sp[0]]; ix = sp[1] - ix; } else im = a.f[fi % sp[0]];
  const x = Math.round((wx - ix * .5) * RS) / RS, y = Math.round((wy - iy * .5) * RS) / RS;
  ctx.save(); ctx.translate(x, y); ctx.scale(.5, .5); ctx.drawImage(im, 0, 0); ctx.restore(); return true;
}
const wFrame = (n, x, y) => { const sp = WSPEC[n]; return sp[0] > 1 ? Math.floor(time * sp[3] + hash(Math.round(x) + 7, Math.round(y) + 13) * sp[0]) : 0; };
// where an old at(k, x, y) call lands: [worldX, worldY, imageX, imageY]
function wAnchor(n, k, x, y) {
  const sp = WSPEC[n], s = S[k], o = sp[7] || (s ? [s.o.ox, s.o.oy, s.o.w, s.o.h] : [0, 0, 0, 0]);
  if (sp[6] === 'p') return [x, y + (n.startsWith('palm') ? 1 : 0), sp[4], sp[5]];
  if (sp[6] === 't') return [x + .5, y + 13, sp[4], sp[5]];
  if (sp[6] === 'c') return [x + o[0] + o[2] / 2, y + o[1] + o[3] / 2, sp[1] / 2, sp[2] / 2];
  return [x + o[0] + o[2] / 2, y + o[1] + o[3], sp[1] / 2, sp[2]];
}
function wAt(k, x, y) { const n = wName(k, x, y); if (!n) return false; let [ax, ay, ix, iy] = wAnchor(n, k, x, y);
  if (n === 'hut2' || n === 'hut3') { const h = WSPEC.hut, sp = WSPEC[n]; ay = ay - (h[2] - h[5]) * .5; ix = sp[4]; iy = sp[5]; } /* every hut level shares the level-1 pivot */ return wDraw(n, ax, ay, ix, iy, wFrame(n, x, y)); }
// draw by a name whose old box is relative to (x, y) (fence posts, stone walls)
function wBox(n, x, y) { if (!WART || !WART[n]) return false; const sp = WSPEC[n], o = sp[7]; return wDraw(n, x + o[0] + o[2] / 2, y + o[1] + o[3], sp[1] / 2, sp[2]); }
function wPivot(n, x, y, fi) { if (!WART || !WART[n]) return false; const sp = WSPEC[n]; return wDraw(n, x, y, sp[4], sp[5], fi == null ? wFrame(n, x, y) : fi); }
function wBottom(n, x, y, flip, fi) { if (!WART || !WART[n]) return false; const sp = WSPEC[n]; return wDraw(n, x, y, sp[1] / 2, sp[2], fi == null ? wFrame(n, x, y) : fi, flip); }
// sway height and base for swayAt
function wSway(k, x, y) { const n = wName(k, x, y); if (!n) return null; const sp = WSPEC[n]; return { h: sp[2] * .5, y0: wAnchor(n, k, x, y)[1] }; }
// first frame as a picture (builder bar, recipes)
function wIcon(k) { const n = wName(k, 0, 0); return n ? WART[n].f[0] : null; }
// ---- the boats ----
function wBoat(x, y, k, face, rider, bob) {
  if (!WART || !WART.raft || !WART.hull) return false; const f = face < 0, d = f ? -1 : 1;
  if (k === 'raft') { wBottom('raft', x, y + 2 + bob, f, 0); if (rider) rider(y - 1 + bob); return true; }
  if (WART.sail) { const sp = WSPEC.sail; wDraw('sail', x - 3 * d, y - 3 + bob, sp[4], sp[5], 0, f); } // mast foot on the deck, behind the hull centre
  if (rider) rider(y + 1 + bob);
  wBottom('hull', x, y + 1 + bob, f, 0); return true;
}
// ---- the ground: 2 px per world unit, seamless textures with lips where tiles meet ----
var WRIM = { 4: [0xe9, 0xd0, 0x8e], 3: [0xf4, 0xec, 0xd0], 1: [0x5a, 0xae, 0xd2], 2: [0x5a, 0xae, 0xd2] };
var T32C = new Map(), T32M = new Map();
// a texture as packed pixels (optionally mixed 3:1 with a colour, for the foam line)
function tex32(t, mix) { const C = mix ? T32M : T32C; if (C.has(t)) return C.get(t); const o = new Uint32Array(128 * 128);
  for (let i = 0; i < 128 * 128; i++) { const q = i * 4; let r = t[q], g = t[q + 1], b = t[q + 2]; if (mix) { r = (r + mix[0] * 3) >> 2; g = (g + mix[1] * 3) >> 2; b = (b + mix[2] * 3) >> 2; } o[i] = (255 << 24 | b << 16 | g << 8 | r) >>> 0; }
  C.set(t, o); return o; }
var WGRIM = { summer: '#78953f', spring: '#67963e', autumn: '#92773a', winter: '#b8c6d8' };
function chunkCanvas(cx, cy) {
  if (!TEXR) return chunkCanvasOld(cx, cy);
  const key = cx * 4096 + cy; let c = WCH.get(key);
  if (c) { WCH.delete(key); WCH.set(key, c); return c; }
  const N = CHK * 2, M = CHK + 2; c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), im = g.createImageData(N, N), D = im.data, x0 = cx * CHK, y0 = cy * CHK, T = new Uint8Array(M * M);
  for (let y = -1; y <= CHK; y++) for (let x = -1; x <= CHK; x++) T[(y + 1) * M + x + 1] = tAt(x0 + x, y0 + y);
  const s = seasonK(), grass = TEX[s === 'summer' ? 'grass' : 'grass_' + s] || TEX.grass, FO = COL.foam, D32 = new Uint32Array(D.buffer);
  const pk = c => (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0, gr = pk(hex(WGRIM[s] || WGRIM.summer));
  const T32 = [tex32(TEX.water), tex32(TEX.shallow || TEX.water), tex32(TEX.shallow || TEX.water, FO), tex32(TEX.wet || TEX.sand), tex32(TEX.sand), tex32(grass)]; if (iced() && iceTex()) { T32[0] = ICET[0]; T32[1] = T32[2] = ICET[1]; }
  const RIM = { 4: pk(WRIM[4]), 3: pk(WRIM[3]), 1: pk(WRIM[1]), 2: pk(WRIM[2]) };
  for (let y = 0; y < CHK; y++) for (let x = 0; x < CHK; x++) {
    const X = x0 + x, Y = y0 + y, i = (y + 1) * M + x + 1, t = T[i], p0 = y * 2 * N + x * 2; let col = 0, tx = T32[t], it = null;
    if (t >= 3) { let kind = kindAt(X, Y);
      if (kind === 'iron' && t >= 4 && lavaAt(X, Y) >= 0) { for (let j = 0; j < 4; j++) { const xx = X + (j & 1) / 2, yy = Y + (j >> 1) / 2, q = lavaAt(xx, yy), n = vn(xx / 3.1 + 40, yy / 2.3 + 9); D32[p0 + (j & 1) + (j >> 1) * N] = pk(q < 0 || q > .8 ? LAVA_C[hash(xx * 2, yy * 2) < .5 ? 3 : 4] : n > .62 ? LAVA_C[3] : n > .54 ? LAVA_C[0] : n < .3 ? LAVA_C[2] : LAVA_C[1]); } continue; }
      if (!ISLEPAL[kind]) kind = t === 5 && kind !== 'frost' && jungle(X, Y) + (hash(X * 3 + 11, Y * 7 + 5) - .5) * .16 > .66 && !(X > O.x - 45 && X < O.x + 175 && Y > O.y + 10 && Y < O.y + 215) ? 'dense' : null;
      if (kind) { it = isleTex(kind, T32); tx = it[t]; } }
    { const lo = Math.min(T[i - 1], T[i + 1], T[i - M], T[i + M]); if (lo < t && !(t === 2 && lo === 1)) col = it && t === 5 ? it.rim5 : it && t === 4 && it.rim4 ? it.rim4 : t === 5 ? gr : RIM[t] || 0; }
    const p = y * 2 * N + x * 2;
    if (col) { D32[p] = D32[p + 1] = D32[p + N] = D32[p + N + 1] = col; }
    else { const u = (X * 2) & 127, v = (Y * 2) & 127, q = v * 128 + u; D32[p] = tx[q]; D32[p + 1] = tx[q + 1]; D32[p + N] = tx[q + 128]; D32[p + N + 1] = tx[q + 129]; }
  }
  const set = (X, Y, col) => { const x = X - x0, y = Y - y0; if (x < 0 || y < 0 || x >= CHK || y >= CHK) return; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const p = ((y * 2 + dy) * N + x * 2 + dx) * 4; D[p] = col[0]; D[p + 1] = col[1]; D[p + 2] = col[2]; } };
  for (let y = -2; y < CHK + 2; y++) for (let x = -3; x < CHK + 3; x++) { // water sparkles stay; textured grass has its own tufts
    const X = x0 + x, Y = y0 + y; if (hash(X * 5 + 3, Y * 11 + 7) > 1 / 220) continue;
    if (tAt(X, Y) === 0 && tAt(X + 3, Y) === 0) { set(X, Y, COL.water3); set(X + 1, Y - 1, COL.water3); set(X + 2, Y - 1, COL.water3); set(X + 3, Y, COL.water3); }
  }
  g.putImageData(im, 0, 0); g.imageSmoothingEnabled = false;
  decals.query(x0, y0, x0 + CHK - 1, y0 + CHK - 1, d => {
    if (d.path) { g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = '#f4f1d8'; g.fillRect(d.x - x0, d.y - y0, 4, 3); g.fillStyle = '#d9d4b4'; g.fillRect(d.x - x0, d.y - y0 + 3, 4, 1); return; }
    const s = S[d.k], a = WART && WART[d.k];
    if (a && (d.k === 'dock' || d.k === 'wreck')) { const sp = WSPEC[d.k], im = a.f[0]; g.setTransform(1, 0, 0, 1, 0, 0);
      const cxw = d.x + s.o.w / 2, cyw = d.k === 'dock' ? d.y + s.o.h / 2 : d.y + s.o.h; g.drawImage(im, Math.round((cxw - x0) * 2 - sp[1] / 2), Math.round((cyw - y0) * 2 - (d.k === 'dock' ? sp[2] / 2 : sp[2]))); return; }
    if (d.k === 'bush') { const q = 'bush_' + kindAt(d.x + 7, d.y + 6), n = WART && WART[q] ? q : 'bush'; if (WART && WART[n]) { const im = WART[n].f[0], sp = WSPEC[n]; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(im, Math.round((d.x + s.o.w / 2 - x0) * 2 - sp[4]), Math.round((d.y + s.o.h - 1 - y0) * 2 - sp[5])); return; } }
    g.setTransform(2, 0, 0, 2, 0, 0); g.drawImage(s.img, d.x - x0, d.y - y0);
  });
  WCH.set(key, c); if (WCH.size > 40) WCH.delete(WCH.keys().next().value);
  return c;
}
const chunkReady = (cx, cy) => TEXR ? WCH.has(cx * 4096 + cy) : chunks.has(cx * 4096 + cy);
XT.world = { ready: () => !!WART && !!TEXR, names: () => Object.keys(WART || {}), tex: () => Object.keys(TEX) };
// test hook: put a build or wall down without builder mode
XT.world.add = (kind, x, y) => { const B = BUILDS.find(b => b.id === kind); const w = B ? B.w : 8, h = B ? B.h : 8;
  if (WALLHP[kind]) return addWall(x, y, 8, 8, kind, WALLHP[kind], 0, kind.endsWith('gate') ? { gate: true } : {});
  const o = { kind, x, y, w, h, layer: 0, hp: buildHP(kind), cd: 0, ht: 0 }; G.builds.push(o); buildGrid.add(o, x, y, x + w - 1, y + h - 1); return 1; };
