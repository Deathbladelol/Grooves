// ================= the People page: who does what in your camp =================
// Reads the job tables in x_zt_crew.js: CRJ (jobs and tasks), crSet, crFav, crMade, crDoing, crPic. Nothing is worked out here.
{ const st = document.createElement('style'); st.textContent = `
#menubody .recipes>.pphead{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:10px;align-items:center;margin:0}
.pphead .pic{width:48px;height:48px;display:flex;align-items:center;justify-content:center;background:url(img/ui_slot.png) center/48px 48px}
.pphead img{image-rendering:pixelated;width:36px;height:36px;object-fit:contain}
.pphead b{font-size:18px}.pphead small{display:block;font-family:system-ui,sans-serif;font-size:13.5px;color:#4a4652;line-height:1.35}
.pphead .side{display:flex;gap:6px}.pphead .side .btn{min-width:44px;min-height:44px;padding:4px 10px}
#menubody .recipes>.ppg{display:grid;gap:6px;margin:0}
.ppjobs{grid-template-columns:repeat(4,minmax(0,1fr))}.pptasks{grid-template-columns:repeat(2,minmax(0,1fr))}
.card .ppg .btn{min-height:44px;padding:4px 8px;display:flex;align-items:center;justify-content:flex-start;gap:7px;font-size:15px;text-align:left;line-height:1.1}
.card .ppg .btn img{width:24px;height:24px;object-fit:contain;image-rendering:pixelated;flex:0 0 auto}
.card .ppg .btn span{min-width:0}.card .ppg .btn small{display:block;font-family:system-ui,sans-serif;font-weight:400;font-size:12.5px;line-height:1.25;color:#ffeccb;text-shadow:none}
.card .ppg .btn.on,.card .ppg .btn.on:disabled{background:linear-gradient(#5f9f4a,#467a38);box-shadow:inset 0 2px 0 #8fcf74,inset 0 -3px 0 #2f5626;color:#fff;opacity:1;outline:2px solid #ffd24a;outline-offset:-1px}
.card .ppg .btn:disabled:not(.on){opacity:1;background:#ddcda6;box-shadow:inset 0 -2px 0 #bfa878;color:#6a5238;text-shadow:none}.card .ppg .btn:disabled:not(.on) small{color:#6a5238}
@media (min-height:521px) and (min-width:900px){.card .ppg .btn{min-height:50px;font-size:16px}.card .ppg .btn small{font-size:13.5px}}
.ppst{color:#c4402f;font-weight:600}.ppjobs .fav{margin-left:auto;color:#ffd24a;font-size:16px}
@media (max-height:520px) and (min-width:700px){.card .ppg .btn{min-height:42px;font-size:14px;gap:5px;padding:3px 7px}.ppjobs{grid-template-columns:repeat(6,minmax(0,1fr))}.card .ppjobs .btn{font-size:13px;position:relative}.ppjobs .fav{position:absolute;right:4px;top:2px;font-size:12px;line-height:1}.card .ppjobs .btn img{width:18px;height:18px}.pptasks{grid-template-columns:repeat(3,minmax(0,1fr))}#menubody .recipes>.ppg{gap:5px}.card .ppg .btn small{font-size:12px}}
@media (max-width:620px){.ppjobs{grid-template-columns:repeat(3,minmax(0,1fr))}}`; document.head.appendChild(st); }
const ppWhy = t => { try { return t[3] ? t[3]() || '' : ''; } catch (e) { return ''; } };
const ppBest = m => { try { const b = typeof crBest === 'function' ? crBest(m) : [crFav(m)]; return b.filter(k => CRJ[k]); } catch (e) { return []; } };
const ppMade = m => { const t = ppSafe(() => crMade(m)), y = t || typeof crMadeY !== 'function' ? '' : ppSafe(() => crMadeY(m)); return t ? `today: ${esc(t)}` : y ? `yesterday: ${esc(y)}` : ''; };
const ppTask = m => { const j = CRJ[m.role]; return j && (j.tasks.find(t => t[0] === m.task) || j.tasks[0]); };
const ppUrl = k => /^(data:|img\/|blob:)/.test(k) ? k : IC[k] || PIU[k] || url(wIcon(k) || S[k] || VPOST[2]), ppIc = k => ppUrl(k || 'i_food');
const ppSafe = f => { try { return String(f() ?? ''); } catch (e) { return ''; } };
const ppLine = m => { const t = ppTask(m), n0 = m.follow ? 'With you today' : ppSafe(() => crDoing(m)), now = t && n0.toLowerCase() === t[1].toLowerCase() ? '' : n0, a = now ? `<span class="${/^(not |nowhere|walls are broken|there is no|could not|the stores are too low|no (safe|trees|stumps|loose|boulders|tall|game))/i.test(now) ? 'ppst' : ''}">${esc(now[0].toUpperCase() + now.slice(1))}</span>` : ''; return [a, ppMade(m)].filter(Boolean).join(' · '); };
const ppPic = m => ppUrl(ppSafe(() => crPic(m)) || (ROLES[m.role] || ROLES.farmer).spr);
const ppName = m => { const j = CRJ[m.role], t = ppTask(m); return `${j ? j.n : m.role}${t ? ': ' + t[1].toLowerCase() : ''}`; };
// one row per person, for the Community tab and for the list page
function ppHTML(row) {
  const M = G.members, g = coopGuest(); if (!M.length) return '<p><b>No one has joined yet.</b> Look for people with a speech bubble out on the island. When someone joins, you choose their role and task here.</p>';
  const gd = M.filter(m => m.role === 'guard' && m.task !== 'rest').length, need = Math.ceil(M.length / 4), warn = !g && M.length > 2 && gd < need ? `<p class="ppst">${gd ? 'Only one guard' : 'Nobody'} stands watch at night. ${M.length} people need ${need} guard${need > 1 ? 's' : ''}, and a builder and a medic help a lot.</p>`.replace('Only one guard', gd > 1 ? `Only ${gd} guards` : 'Only one guard').replace(/(guards) stands/, '$1 stand') : '';
  return (g ? `<p>These are your friend's people. Only they can change jobs.</p>` : warn) + M.map((m, i) => row(ppPic(m), `${esc(m.name)}`, `<b style="font-size:14px">${esc(ppName(m))}</b>`, `<small>${ppLine(m) || `Health ${Math.ceil(m.hp)}/${m.max}`}</small>`, g ? '' : `<button class="btn" data-pp="${i}">Change</button>`)).join('');
}
function ppBind(B) { B.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => ppOpen(G.members[+b.dataset.pp])); }
const ppRow = (pic, name, d, extra, btn) => `<div class="rec"><div class="pic"><img src="${pic}" alt=""></div><div><b>${name}</b><small>${d}</small>${extra || ''}</div>${btn}</div>`;
function ppOpen(m) {
  if (G.visit) return;
  if (!m || coopGuest()) return openPanel('People', () => ppHTML(ppRow), ppBind);
  const idx = () => G.members.indexOf(m), done = () => { if (idx() < 0) { closeMenu(); return true; } return false; };
  openPanel(m.name, () => {
    const J = CRJ[m.role], best = ppBest(m), n = G.members.length, lv = m.lv || 1;
    return `<div class="pphead"><div class="pic"><img src="${ppPic(m)}" alt=""></div><div><b>${esc(ppName(m))}</b><small>Level ${lv}, health ${Math.ceil(m.hp)}/${m.max}${best.length ? `. ${best.includes(m.role) ? 'Good at this job' : `Better as ${best.map(k => CRJ[k].n.toLowerCase()).join(' or ')}`} ★` : ''}<br>${ppLine(m)}</small></div><div class="side">${n > 1 ? '<button class="btn small" data-ppn="-1" aria-label="Person before">◀</button><button class="btn small" data-ppn="1" aria-label="Next person">▶</button><button class="btn small" data-ppb="list">Everyone</button>' : ''}<button class="btn small" data-ppb="away">Send away</button></div></div>
      <div class="ppg ppjobs" role="group" aria-label="Job">${Object.keys(CRJ).map(k => `<button class="btn${k === m.role ? ' on' : ''}" data-ppr="${k}" aria-pressed="${k === m.role ? 'true' : 'false'}"><img src="${ppIc(CRJ[k].ic)}" alt=""><span>${CRJ[k].n}</span>${best.includes(k) ? '<i class="fav" aria-label="favourite">★</i>' : ''}</button>`).join('')}</div>
      <div class="ppg pptasks" role="group" aria-label="Task">${J.tasks.map(t => { const w = ppWhy(t), on = t === ppTask(m); return `<button class="btn${on ? ' on' : ''}" data-ppt="${t[0]}" ${w && !on ? 'disabled' : ''}><span>${t[1]}<small>${w || t[2]}</small></span></button>`; }).join('')}</div>`; }, B => {
    B.querySelectorAll('[data-ppr]').forEach(b => b.onclick = () => { if (done() || b.dataset.ppr === m.role) return; crSet(m, b.dataset.ppr); refreshPanel(); });
    B.querySelectorAll('[data-ppt]').forEach(b => b.onclick = () => { if (done() || b.dataset.ppt === m.task) return; crSet(m, m.role, b.dataset.ppt); refreshPanel(); });
    B.querySelectorAll('[data-ppn]').forEach(b => b.onclick = () => { if (done()) return; const n = G.members.length; ppOpen(G.members[(idx() + +b.dataset.ppn + n) % n]); });
    const li = B.querySelector('[data-ppb="list"]'); if (li) li.onclick = () => ppOpen(); const aw = B.querySelector('[data-ppb="away"]');
    aw.onclick = () => { if (done()) return; if (aw.dataset.sure) { ppAway(m); ppOpen(); } else { aw.dataset.sure = 1; aw.textContent = 'Really?'; } };
  });
}
function ppAway(m) { const i = G.members.indexOf(m); if (i < 0) return; G.members.splice(i, 1); toast(`${m.name} packed their things and left`); hudUpdate(); autosave(); }
XT.people = { open: i => ppOpen(i == null ? null : G.members[i]) };
