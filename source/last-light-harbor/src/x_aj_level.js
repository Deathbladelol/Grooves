// ================= experience and levels: XP from fights, nights and goals; a perk to pick on every level =================
var PERKS = [
  { id: 'heart', n: 'Big heart', d: '+1 max heart (and heal 1)', cap: 5 },
  { id: 'might', n: 'Heavy hands', d: '+1 damage with every weapon', cap: 3 },
  { id: 'haste', n: 'Quick strikes', d: 'Attack 8% faster', cap: 3 },
  { id: 'swift', n: 'Light feet', d: 'Move 7% faster', cap: 3 },
  { id: 'eagle', n: 'Eagle eye', d: 'Arrows, shots and throws fly 20% farther', cap: 2 },
  { id: 'greed', n: 'Treasure hunter', d: '+25% coins from kills', cap: 3 },
  { id: 'tough', n: 'Thick skin', d: 'Longer safe time after you get hit', cap: 2 },
  { id: 'mend', n: 'Mending', d: 'Heal 1 heart every minute (faster when taken twice)', cap: 2 },
  { id: 'forage', n: 'Forager', d: 'Chopping and mining often gives 1 extra', cap: 2 },
];
const prog = () => G && G.prog || { xp: 0, lvl: 1, perks: {} };
const perkN = id => (G && G.prog && G.prog.perks[id]) || 0;
const xpNeed = l => 30 + (l - 1) * 30; // XP to go from level l to l + 1
function xpOf(z) { if (z.boss) return 60; if (z.elite) return 30; if (z.type === 'stalker') return 14; return 3 + Math.round((z.coin || 1) * 1.5); }
var LVMUTE = 0, LVQ = 0; // level-ups waiting for their perk choice
function gainXP(n, x, y) {
  if (!G || !G.prog || !(n > 0) || G.visit) return; const P = G.prog; P.xp += n;
  if (x != null) dmgNum(x, y, n, '#7fe0f0', '+');
  while (P.xp >= xpNeed(P.lvl)) { P.xp -= xpNeed(P.lvl); P.lvl++; LVQ++; toast(`Level ${P.lvl}! Pick a perk when it's quiet`); jingle(); }
  lvHud(); if (LVQ) setTimeout(lvOpen, 700);
}
// ---- the choice ----
const LV = el('div', { class: 'over', id: 'lvlup', hidden: '', role: 'dialog', 'aria-label': 'Level up' }, $('talk').parentNode);
function lvOpen() {
  if (!LVQ || !LV.hidden || !G || !running || LVMUTE) return;
  // wait for a quiet moment: nothing hunting you, no banner on screen
  if (G.x.dead || G.x.grab || choirPend || G.x.trial || G.build || G.home || (G.x.boss && G.x.boss.hp > 0) || G.x.bannerT > 0 || G.zs.some(z => z.layer === G.p.layer && z.hp > 0 && Math.hypot(z.x - G.p.x, z.y - G.p.y) < 130) || ['talk', 'menu', 'paused', 'dead', 'board', 'arcpick', 'saves', 'settings', 'tour'].some(id => $(id) && !$(id).hidden)) { setTimeout(lvOpen, 1200); return; }
  const P = G.prog, open = PERKS.filter(k => (P.perks[k.id] || 0) < k.cap), pick = [];
  while (pick.length < 3 && open.length) pick.push(open.splice(Math.floor(rand() * open.length), 1)[0]);
  if (!pick.length) { LVQ = 0; return; }
  const have = PERKS.filter(k => P.perks[k.id]).map(k => `${k.n}${P.perks[k.id] > 1 ? ' ×' + P.perks[k.id] : ''}`).join(', ');
  LV.innerHTML = `<div class="card"><h2>Level ${P.lvl - LVQ + 1}</h2><p>Choose one perk. It lasts for the rest of the game.</p><div class="opts lvopts">${pick.map((k, i) => `<button class="btn" data-k="${k.id}"><b>${k.n}${P.perks[k.id] ? ` (${P.perks[k.id] + 1})` : ''}</b><small>${k.d}</small></button>`).join('')}</div>${have ? `<p class="fine">Your perks: ${have}</p>` : ''}</div>`;
  LV.hidden = false; paused = true; LV.querySelector('button').focus();
  LV.querySelectorAll('button').forEach(b => b.onclick = () => { const id = b.dataset.k; P.perks[id] = (P.perks[id] || 0) + 1; if (id === 'heart') { G.p.max++; G.p.hp = Math.min(G.p.max, G.p.hp + 1); }
    LVQ--; LV.hidden = true; paused = false; sfx(880, .12, 'square', .05, 300); toast(`${PERKS.find(k => k.id === id).n}!`); hudUpdate(); lvHud(); if (LVQ) setTimeout(lvOpen, 300); autosave(); });
}
// ---- HUD: level badge and bar next to the day ----
{ const d = $('daytext'); if (d) el('span', { id: 'lvl', html: '<b>LV 1</b><i><u></u></i>' }, d); }
function lvHud() { const e = $('lvl'); if (!e || !G || !G.prog) return; const P = G.prog; e.querySelector('b').textContent = 'LV ' + P.lvl; e.querySelector('u').style.width = Math.min(100, 100 * P.xp / xpNeed(P.lvl)).toFixed(0) + '%'; e.title = `Level ${P.lvl}: ${P.xp}/${xpNeed(P.lvl)} XP`; }
// mending ticks once a second; it also catches up a level-up that waited for a closed menu
var MENDT = 0; setInterval(() => { if (!G || !running || paused || !G.prog) return; lvHud(); const m = perkN('mend'); if (!m) return; MENDT += 1; if (MENDT >= (m >= 2 ? 40 : 60)) { MENDT = 0; if (G.p.hp < G.p.max && !G.x.dead) { G.p.hp++; hudUpdate(); dmgNum(G.p.x, G.p.y - 20, 1, '#7dd87d', '+'); } } }, 1000);
XT.level = { mute: v => { LVMUTE = v; }, force: () => { LVMUTE = 0; if (G) { G.zs.length = 0; G.x.bannerT = 0; } lvOpen(); }, prog: () => G.prog && JSON.parse(JSON.stringify(G.prog)), gain: n => gainXP(n), need: xpNeed, pick: i => LV.querySelectorAll('button')[i]?.click(), open: () => !LV.hidden };
