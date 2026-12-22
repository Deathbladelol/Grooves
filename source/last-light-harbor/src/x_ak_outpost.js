// ================= enemy outposts on the outer islands =================
// Three walled camps per island, held by the island's dead and an elite warlord. Clear one for loot and XP; it stays cleared.
var POSTS = [];
var POSTG = { palm: ['crab', 'walker', 'crab'], frost: ['frost', 'bloater', 'frost'], iron: ['magma', 'climber', 'walker'], jungle: ['walker', 'spitter', 'walker'], reef: ['sailor', 'drowned', 'sailor'], light: ['ghost', 'walker', 'sailor'] };
var POSTL = { palm: 'crab', frost: 'frost', iron: 'magma', jungle: 'walker', reef: 'sailor', light: 'ghost' }; // the warlord's kind
// placed once, from the world seed, while the islands are built
function postsGen(R, land, clearAround) {
  for (let i = 1; i < ISLES.length; i++) { const s = ISLES[i], B = s.bc; let n = 0;
    for (let k = 0; k < 2500 && n < 3; k++) { const a = R() * 6.283, d = 110 + R() * 620, x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d);
      if (isleAt(x, y) !== i || Math.hypot(x - B.x, y - B.y) < 140 || POSTS.some(o => Math.hypot(o.x - x, o.y - y) < 170)) continue;
      if (![[0, 0], [-34, 0], [34, 0], [0, -26], [0, 26], [-26, -18], [26, -18], [-26, 18], [26, 18], [0, 34]].every(([dx, dy]) => land(x + dx, y + dy))) continue;
      if (s.kind === 'iron' && lavaAt(x, y, 40) >= 0) continue;
      clearAround(x, y, 44); POSTS.push({ id: i + '.' + n, i, kind: s.kind, x, y, n }); n++; } }
}
const postDone = o => !!(G && G.x.posts && G.x.posts[o.id]);
var POSTA = {}; // the camps whose guards are up right now
function postsTick() {
  if (!G || G.visit || coopGuest() || !POSTS.length) return; const p = G.p;
  for (const o of POSTS) { if (postDone(o)) continue; const d = p.layer === 0 ? Math.hypot(p.x - o.x, p.y - o.y) : 1e9, A = POSTA[o.id];
    if (!A && d < 210) {
      const zs = [], diff = o.i, kinds = POSTG[o.kind], n = 3 + Math.min(5, diff) + (G.day > 8 ? 1 : 0);
      for (let k = 0; k < n; k++) { const a = k / n * 6.283, z = addZombie(kinds[k % kinds.length], o.x + Math.cos(a) * 18, o.y + Math.sin(a) * 13, false, 0, false); z.home = { x: o.x + Math.cos(a) * 14, y: o.y + Math.sin(a) * 10 }; z.post = o.id; zs.push(z); }
      const w = addZombie(POSTL[o.kind], o.x, o.y + 4, false, 0, false); w.home = { x: o.x, y: o.y + 4 }; w.post = o.id; w.elite = 1; w.hp = w.max = (w.hp + 2) * 4; w.dmg = 2; w.coin = (w.coin || 1) * 4; w.spd *= .9; zs.push(w);
      for (const z of zs) z.max = z.max || z.hp;
      POSTA[o.id] = { zs }; postSpawned(o, zs);
      if (!(G.x.postSeen = G.x.postSeen || {})[o.id]) { G.x.postSeen[o.id] = 1; banner('Enemy outpost!', `The dead of ${ISLES[o.i].name} hold this camp, led by a warlord. Clear it for loot.`); G.x.bannerT = 5; sfx(110, .5, 'sawtooth', .05, -40); }
    } else if (A) {
      const alive = A.zs.filter(z => z.hp > 0 && G.zs.includes(z));
      if (!alive.length) { delete POSTA[o.id]; postClear(o); }
      else if (d > 650) { G.zs = G.zs.filter(z => !A.zs.includes(z)); delete POSTA[o.id]; } // you left: they wait for you
    } }
}
function postClear(o) {
  (G.x.posts = G.x.posts || {})[o.id] = 1; const nk = Object.keys(NODEX).find(k => NODEX[k].isle === o.kind);
  const loot = { coins: 20 + o.i * 8, scrap: 2 }; if (nk) loot[NODEX[nk].give ? Object.keys(NODEX[nk].give)[0] : nk] = 3;
  const got = gain(loot); gainXP(40 + o.i * 5, o.x, o.y - 30); jingle(); burst(o.x, o.y - 10, '#ffd24a', 24, 45);
  const extra = postExtras(o), left = POSTS.filter(q => q.i === o.i && !postDone(q)).length;
  banner('Outpost cleared!', `${got}.${extra} ${left ? `${left} more on ${ISLES[o.i].name}.` : `${ISLES[o.i].name} is free of outposts!`}`); G.x.bannerT = 6; autosave();
}
// guards stay home: they chase you near their camp and walk back when you leave
function postLeash(z, tgt) { if (!z.home) return null; const far = !tgt || Math.hypot(tgt.x - z.home.x, tgt.y - z.home.y) > 150; if (!far) return null; return Math.hypot(z.x - z.home.x, z.y - z.home.y) > 6 ? [z.home.x, z.home.y] : 'stay'; }
// ---- drawing: a stake wall with a gap, a tent, a fire, crates and the war banner ----
function postsDraw(L) {
  for (const o of POSTS) { if (!vis(o.x, o.y, 70)) continue; const done = postDone(o);
    for (let k = 0; k < 16; k++) { if (k === 4 || k === 5) continue; const a = k / 16 * 6.283, x = Math.round(o.x + Math.cos(a) * 34), y = Math.round(o.y + Math.sin(a) * 25); L.push([y + 8, () => at(done ? 'f1' : 'f2', x - 4, y - 8)]); }
    postDecor(o, L, done); L.push([o.y - 6, () => at('tent', o.x - 14, o.y - 12)]);
    L.push([o.y + 14, () => { at('crate', o.x + 14, o.y + 6); at('barrel', o.x + 21, o.y + 11); }]);
    L.push([o.y + 18, () => { if (!wPivot('bonfire', o.x - 12, o.y + 14, 0)) at('fire', o.x - 20, o.y + 10); else if (!done) wBottom('bigflame', o.x - 12, o.y + 12.5); }]);
    L.push([o.y + 2, () => flagAt(postKind(o) === 'camp' ? o.x + 6 : o.x - 2, o.y - 2, done, G.x.posts && G.x.posts[o.id] === 2)]);
  }
  // the warlord's pennant
  for (const z of G.zs) if (z.elite && z.layer === G.p.layer && vis(z.x, z.y)) L.push([z.y + .2, () => { const x = Math.round(z.x), y = Math.round(z.y - (V2[z.type + '_idle'] ? V2[z.type + '_idle'].py * V2PX + 4 : 22)), b = Math.floor(time * 4) % 2;
    ctx.fillStyle = '#2b2a33'; ctx.fillRect(x - 3, y - 4 - b, 7, 5); ctx.fillStyle = '#ffd24a'; ctx.fillRect(x - 2, y - 3 - b, 5, 3); ctx.fillStyle = '#a8202a'; ctx.fillRect(x - 1, y - 2 - b, 1, 1); ctx.fillRect(x + 1, y - 2 - b, 1, 1); }]);
}
function postsMini(g) { if (!G || !G.x) return; for (const o of POSTS) { const seen = G.x.postSeen && G.x.postSeen[o.id], vis2 = seen || G.x.visited[o.i]; if (!vis2) continue;
  g.fillStyle = '#1a1324'; g.fillRect((o.x / MMS | 0) - 2, (o.y / MMS | 0) - 2, 4, 4); g.fillStyle = postDone(o) ? '#4fa04a' : (Math.floor(time * 2) % 2 ? '#e5484d' : '#ff8a8a'); g.fillRect((o.x / MMS | 0) - 1, (o.y / MMS | 0) - 1, 2, 2); } }
XT.posts = { list: () => POSTS.map(o => ({ ...o, done: postDone(o) })), active: () => Object.keys(POSTA), tick: () => postsTick() };
function flagAt(X, Y, done, mine) { const x = Math.round(X), y = Math.round(Y), f = Math.floor(time * 3 + X) % 2; ctx.fillStyle = '#2b2a33'; ctx.fillRect(x, y - 22, 2, 23); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x, y - 21, 1, 21); if (done && mine === false) return;
  ctx.fillStyle = done ? '#2f6fb3' : '#a8202a'; ctx.fillRect(x + 2, y - 21 + f, 9, 6); ctx.fillRect(x + 2, y - 15 + f, 7 + f, 1); ctx.fillStyle = done ? '#ffd24a' : '#eeeae0'; ctx.fillRect(x + 5, y - 19 + f, 3, 2); ctx.fillRect(x + 5, y - 17 + f, 1, 1); ctx.fillRect(x + 7, y - 17 + f, 1, 1); }
