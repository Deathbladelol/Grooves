// ================= tree stumps: they rot away by themselves, or you dig them up =================
// A felled tree has hp 0 and leaves a stump. A stump that is gone has hp -9: the tree still never grows back.
// n.fd: the first morning the stump was there. After three nights it has rotted away.
const STUMPROT = 2; let STDAY = 0;
const isStump = n => n.k === 'tree' && n.hp <= 0 && n.hp > -9;
function stumpTick() {
  if (!G || G.visit || STDAY === G.day) return; STDAY = G.day;
  for (const n of G.nodes) if (isStump(n)) { if (!(n.fd > 0) || n.fd > G.day + 1) n.fd = G.day; else if (G.day - n.fd >= STUMPROT) n.hp = -9; }
}
const stumpNear = (x, y, r) => { let b = null, bd = r; nodeGrid.query(x - 20, y - 26, x + 20, y + 14, n => { if (!isStump(n)) return; const d = Math.hypot(n.x - x, n.y + 10 - y); if (d < bd) { bd = d; b = n; } }); return b; };
function digStump(n) {
  const p = G.p, a0 = p._wa; if (!isStump(n) || a0 && a0.k === 'hero_shovel-dig' && time < a0.end) return;
  const done = () => { if (!isStump(n)) return; n.hp = -9; coopNode(n); const g = { wood: 2 }, r = rand(); if (r < .12) g.scrap = 1; else if (r < .2) g.coins = 3; toast(`Stump out. ${gain(g)}`); fxAdd('dirt', n.x, n.y + 10) || burst(n.x, n.y + 9, '#8a4e2b', 12, 26); sfx(120, .2, 'sawtooth', .05, -40); hudUpdate(); };
  if (!toolStart(p, 'hero_shovel-dig')) return done(); const a = p._wa; sfx(180, .1, 'sawtooth', .03, -60); later(a.end - a.t0, () => { if (p._wa === a) done(); });
}
function stumpContext(p) {
  if (!G.tools.shovel || p.layer || p.boat || p.ride || G.visit) return null; const n = stumpNear(p.x, p.y, 12); if (!n || G.zs.some(z => !z.layer && z.hp > 0 && Math.hypot(z.x - p.x, z.y - p.y) < 60)) return null;
  return { t: 'Dig up the stump', fn: () => digStump(n) };
}
// on its last day the stump sinks into the grass
function drawStump(n) { if (n.hp <= -9) return; if (n.fd && G.day - n.fd >= STUMPROT - 1) { ctx.save(); ctx.beginPath(); ctx.rect(n.x - 12, n.y - 8, 24, 18.5); ctx.clip(); at('stump', n.x, n.y + 11); ctx.restore(); } else at('stump', n.x, n.y + 9); }
// something was built here: no stump sticking through the floor
function stumpClear(r) { nodeGrid.query(r.x - 6, r.y - 16, r.x + r.w + 6, r.y + r.h + 6, n => { if (isStump(n) && over(r, { x: n.x - 5, y: n.y + 5, w: 10, h: 8 })) { n.hp = -9; coopNode(n); } }); }
XT.stump = { near: () => stumpNear(G.p.x, G.p.y, 20), left: () => G.nodes.filter(isStump).length, gone: () => G.nodes.filter(n => n.k === "tree" && n.hp <= -9).length };
