'use strict';
// ===================== overlays =====================
let speed=S.speed||1,paused=true;
function syncPause(){paused=!!document.querySelector('.ov.show:not(#title)')}
function openOv(id){$(id).classList.add('show');syncPause()}
function closeOv(id){$(id).classList.remove('show');syncPause();if(!paused&&!document.querySelector('.ov.show'))setMusic(G.state==='demo'?'title':G.boss?'boss':'battle')}
function toast(t,ms){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>e.classList.remove('on'),ms||1700)}
let bannerT=0;function banner(k,a,b,boss){$('bK').textContent=k;$('bTitle').textContent=a;$('bSub').textContent=b;$('bSub').style.display=b?'':'none';const e=$('banner');e.classList.toggle('boss',!!boss);e.classList.add('on');clearTimeout(bannerT);bannerT=setTimeout(()=>e.classList.remove('on'),2300)}

// ===================== static chrome =====================
$('cCred').innerHTML=ICON.credit+'<span id="money">0</span>';$('cGem').innerHTML=ICON.gem+'<span id="gems">0</span>';
$('bPause').innerHTML=ICON.pause;
$('cIn').innerHTML=ICON.zin;$('cOut').innerHTML=ICON.zout;$('cFit').innerHTML=ICON.fit;$('cFollow').innerHTML=ICON.follow;
$('railIc').innerHTML=ICON.rail;
document.querySelectorAll('.xbtn').forEach(b=>b.innerHTML=ICON.close);
const NAV=[['nArmory','armory','ARMORY'],['nSkills','summon','SKILLS'],['nArena','arena','ARENA'],['nCasino','casino','CASINO'],['nMissions','missions','MISSIONS']];
$('nav').innerHTML=NAV.map(([id,ic,l])=>`<button id="${id}" class="nb cut6">${ICON[ic]}<span>${l}</span><i class="dot" hidden></i></button>`).join('');
$('cIn').addEventListener('click',()=>{zoomAt(cw/2,ch/2,cam.z*1.35);sfx('click')});
$('cOut').addEventListener('click',()=>{zoomAt(cw/2,ch/2,cam.z/1.35);sfx('click')});
$('cFit').addEventListener('click',()=>{cam.z=zMin();setFollow(false);camClamp();sfx('click')});
$('cFollow').addEventListener('click',()=>{setFollow(true);if(cam.z<zDef()*.8)cam.z=zDef();sfx('click')});
document.addEventListener('keydown',e=>{if(ARENA.open||e.target.tagName==='INPUT')return;if(document.querySelector('.ov.show:not(#title)'))return;
  if(e.key==='+'||e.key==='=')zoomAt(cw/2,ch/2,cam.z*1.2);else if(e.key==='-')zoomAt(cw/2,ch/2,cam.z/1.2);else if(e.key==='f'||e.key==='F')setFollow(true);
  else if(e.key.startsWith('Arrow')){const d=60/cam.z;if(e.key==='ArrowUp')cam.y-=d;if(e.key==='ArrowDown')cam.y+=d;if(e.key==='ArrowLeft')cam.x-=d;if(e.key==='ArrowRight')cam.x+=d;setFollow(false);camClamp();e.preventDefault()}});

// ===================== legion panel =====================
const starRow=l=>{const s=stars(l);let h='<span class="stars">';for(let i=0;i<5;i++)h+=ICON.star.replace('<svg','<svg class="'+(i<s?'on':'')+'"');return h+'</span>'};
function plan(id){const u=S.units[id];let n=0,c=0,l=u.lvl;const want=S.mult==='max'?500:S.mult;while(n<want){const k=unitCost(id,l);if(S.mult==='max'&&n>0&&c+k>S.money)break;c+=k;l++;n++}return{n,c}}
function renderPanel(){
  $('units').innerHTML=UNIT_IDS.map(id=>{const d=UNITS[id],u=S.units[id],g=S.gear[id];
    if(!u.on){const can=S.level>=d.unlock;return`<div class="unit cut lock" style="--ac:${d.ac}"><div class="ub cut6">${ICON[id]}</div><div><div class="un"><b>${d.name.toUpperCase()}</b></div><div class="us"><span>${can?d.desc:'Unlocks at sector '+d.unlock}</span></div></div><button class="buy cut6" data-u="${id}" ${can?'':'disabled'}><span class="bc">${fmt(d.unlockCost)}</span><small>DEPLOY</small></button></div>`}
    return`<div class="unit cut" id="u_${id}" style="--ac:${d.ac}"><div class="ub cut6">${ICON[id]}<span>LV ${u.lvl}</span></div><div><div class="un"><b>${d.name.toUpperCase()}</b><span>${unitRate(id,u.lvl).toFixed(2)}/s</span></div><div class="us">${starRow(u.lvl)}<span class="gr">${TIER_NAMES[g.w]} · ${TIER_NAMES[g.a]}</span><span class="dmg">DMG ${fmt(unitDmg(id))}</span></div><div class="pbar"><i style="width:${(u.lvl%20)/20*100}%"></i></div></div><button class="buy cut6" data-u="${id}"><span class="bc"></span><small class="bn"></small></button></div>`}).join('');
  $('mult').textContent=S.mult==='max'?'MAX':'x'+S.mult;
  renderSkillBtns();updateBuy();
}
function updateBuy(){if(UNIT_IDS.some(id=>S.units[id].on&&!$('u_'+id))){renderPanel();return}document.querySelectorAll('#units .buy').forEach(b=>{const id=b.dataset.u,u=S.units[id];if(u.on){const p=plan(id);b.disabled=S.money<p.c;b.querySelector('.bc').textContent=fmt(p.c);b.querySelector('.bn').textContent=p.n>1?'UPGRADE +'+p.n:'UPGRADE'}else if(S.level>=UNITS[id].unlock)b.disabled=S.money<UNITS[id].unlockCost})}
$('units').addEventListener('click',e=>{const b=e.target.closest('.buy');if(!b||b.disabled)return;audioInit();const id=b.dataset.u,u=S.units[id],d=UNITS[id];
  if(!u.on){if(S.money<d.unlockCost)return;S.money-=d.unlockCost;u.on=true;toast(d.name+' squad deployed');sfx('star')}
  else{const p=plan(id);if(S.money<p.c)return;S.money-=p.c;const s0=stars(u.lvl);u.lvl+=p.n;stat('upgrades',p.n);if(stars(u.lvl)>s0){toast(d.name+' promoted to '+stars(u.lvl)+' stars');sfx('star')}else sfx('up')}
  S.tips.up=1;save();renderPanel();const el=$('u_'+id);if(el){el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump')}});
$('mult').addEventListener('click',()=>{S.mult=S.mult===1?10:S.mult===10?'max':1;sfx('click');save();renderPanel()});
function renderSkillBtns(){for(let s=0;s<3;s++){const b=$('sk'+s),id=S.eq[s];if(!id){b.className='sb empty';b.innerHTML='+';b.setAttribute('aria-label','Equip a skill');continue}b.className='sb r-'+SKILLS[id].rar;b.innerHTML=ICON[id]+'<div class="cd"></div><div class="t"></div>';b.setAttribute('aria-label','Cast '+SKILLS[id].name)}$('auto').classList.toggle('on',!!S.auto)}
for(let s=0;s<3;s++)$('sk'+s).addEventListener('click',()=>{audioInit();if(!S.eq[s]){openSkills();return}if(!cast(s))toast(G.cds[s]>0?'Recharging':'No targets in range',900)});
$('auto').addEventListener('click',()=>{S.auto=!S.auto;sfx('click');save();renderSkillBtns()});

// ===================== HUD =====================
function missionReady(){return MISSIONS.some(m=>{const i=S.mi[m.k]||0;return i<m.g.length&&(S.stats[m.k]||0)>=m.g[i]})}
function hud(){
  $('money').textContent=fmt(S.money);$('gems').textContent=fmt(S.gems);
  $('lvl').textContent='SECTOR '+G.L;$('lvlname').textContent=G.lay?G.lay.name:'';
  const rem=Math.max(0,G.total-G.kills-G.leaked);
  $('sRem').textContent=fmt(rem);$('sKill').textContent=fmt(G.kills);
  $('wfill').style.width=(G.total?(1-rem/G.total)*100:0)+'%';
  $('hpf').style.width=G.hp/G.maxhp*100+'%';$('hpt').textContent=G.hp+'/'+G.maxhp;$('shield').classList.toggle('low',G.hp<=G.maxhp*.3);
  if(G.boss&&!G.boss.dead)$('bossFill').style.width=Math.max(0,G.boss.hp/G.boss.mhp*100)+'%';
  let r=0;for(const id of UNIT_IDS)if(S.units[id].on)r+=unitRate(id,S.units[id].lvl);$('rate').textContent=r.toFixed(1)+' units/s';
  for(let s=0;s<3;s++){const id=S.eq[s];if(!id)continue;const b=$('sk'+s),cd=b.querySelector('.cd'),tx=b.querySelector('.t');if(!cd)continue;const k=Math.max(0,G.cds[s])/SKILLS[id].cd;cd.style.background=k>0?`conic-gradient(rgba(3,6,12,.72) ${k*360}deg,transparent 0)`:'none';tx.textContent=G.cds[s]>0?Math.ceil(G.cds[s]):'';b.classList.toggle('ready',k<=0&&!S.auto)}
  // railgun widget
  const clip=railClip();let pips='';for(let i=0;i<clip;i++)pips+=`<i class="${i<G.ammo&&G.reload<=0?'on':''}"></i>`;$('railPips').innerHTML=pips;
  $('railT').textContent=G.reload>0?'RELOADING':G.ammo+'/'+clip;$('rail').classList.toggle('rl',G.reload>0);
  $('railBar').style.width=(G.reload>0?(1-G.reload/railReload())*100:0)+'%';
  updateBuy();
  const dots={nSkills:SKILL_IDS.filter(id=>S.skills[id].lvl>0&&S.skills[id].c>=NEED).length+(S.free>0?1:0)+(S.gems>=100?1:0),nMissions:missionReady()?'!':0,nArena:S.arena.tickets||0,nArmory:armoryAffordable()};
  for(const[id,v]of Object.entries(dots)){const d=$(id).querySelector('.dot');d.hidden=!v;d.textContent=v}
  MUS.int=clamp(G.enemies.length/350,0,1);
  if(G.state==='play'&&!paused){
    if(!S.tips.rail&&G.t>6){S.tips.rail=1;toast('Tap the battlefield to fire your railgun. Pinch or scroll to zoom.',4200)}
    else if(!S.tips.up&&G.t>14&&S.money>=unitCost('warrior',S.units.warrior.lvl)){S.tips.up=1;toast('Tap UPGRADE to deploy troopers faster',3200)}
    else if(!S.tips.arm&&G.L>=2&&G.t>5){S.tips.arm=1;toast('New: Armory, Arena and Casino in the bottom bar',3600)}
  }
}
function armoryAffordable(){let n=0;for(const grp of Object.values(ARMORY))for(const it of grp){const t=it.tier();if(t<it.max&&S.money>=it.cost(t)&&(!it.unit||S.units[it.unit].on))n++}return n}

// ===================== skills =====================
function openSkills(){audioInit();renderSkills();openOv('mSkills');sfx('tab')}
$('nSkills').addEventListener('click',openSkills);
$('bClose').addEventListener('click',()=>{closeOv('mSkills');renderSkillBtns();sfx('click')});
function renderSkills(){
  $('gemTxt').innerHTML=fmt(S.gems)+' gems';
  $('eq').innerHTML=S.eq.map(id=>id?`<div class="slot r-${SKILLS[id].rar}">${ICON[id]}LV ${S.skills[id].lvl}</div>`:`<div class="slot none">EMPTY</div>`).join('');
  $('cards').innerHTML=SKILL_IDS.map(id=>{const k=SKILLS[id],s=S.skills[id],own=s.lvl>0,eq=S.eq.includes(id);
    return`<div class="card cut6 ${own?k.rar:'off'} ${eq?'eqd':''}"><span class="lv">${own?'LV '+s.lvl:'LOCKED'}</span>${own?`<button class="pm cut6 ${eq?'minus':''}" data-eq="${id}" aria-label="${eq?'Unequip':'Equip'} ${k.name}">${eq?'−':'+'}</button>`:''}<div class="ic">${ICON[id]}</div><div class="nm">${k.name}</div><div class="ds">${k.desc}</div><div class="cb cut6"><i style="width:${Math.min(1,s.c/NEED)*100}%"></i><span>${s.c}/${NEED}</span></div>${s.c>=NEED&&own?`<button class="up cut6" data-up="${id}">LEVEL UP</button>`:''}</div>`}).join('');
  $('bFree').innerHTML=`FREE ${S.free}/3<small>Summon ×1</small>`;$('bFree').disabled=S.free<=0;
  $('bS1').innerHTML=`◆ 100<small>Summon ×1</small>`;$('bS1').disabled=S.gems<100;
  $('bS3').innerHTML=`◆ 200<small>Summon ×3</small>`;$('bS3').disabled=S.gems<200;
  $('bUpAll').disabled=!SKILL_IDS.some(id=>S.skills[id].lvl>0&&S.skills[id].c>=NEED);
}
$('cards').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.eq){const id=b.dataset.eq,i=S.eq.indexOf(id);if(i>=0)S.eq[i]=null;else{const j=S.eq.indexOf(null);if(j<0){toast('Unequip a skill first');return}S.eq[j]=id;G.cds[j]=Math.min(SKILLS[id].cd,3)}sfx('click')}
  if(b.dataset.up&&levelUp(b.dataset.up))sfx('up');
  save();renderSkills();});
function levelUp(id){const s=S.skills[id];if(s.lvl>0&&s.c>=NEED){s.c-=NEED;s.lvl++;return true}return false}
$('bUpAll').addEventListener('click',()=>{let n=0;for(const id of SKILL_IDS)while(levelUp(id))n++;if(n){toast(n+' skill level'+(n>1?'s':'')+' gained');sfx('star')}save();renderSkills()});
const RV={common:1,rare:3,epic:9};
$('bQuick').addEventListener('click',()=>{const own=SKILL_IDS.filter(id=>S.skills[id].lvl>0).sort((a,b)=>RV[SKILLS[b].rar]*(1+S.skills[b].lvl)-RV[SKILLS[a].rar]*(1+S.skills[a].lvl));S.eq=[own[0]||null,own[1]||null,own[2]||null];sfx('click');save();renderSkills()});
let revealReady=false;
function summon(n){
  const out=[];for(let i=0;i<n;i++){const r=Math.random(),rar=r<.05?'epic':r<.2?'rare':'common';const id=pick(SKILL_IDS.filter(k=>SKILLS[k].rar===rar)),s=S.skills[id];if(s.lvl===0){s.lvl=1;if(!S.eq.includes(id)){const j=S.eq.indexOf(null);if(j>=0)S.eq[j]=id}out.push([id,'NEW'])}else{s.c++;out.push([id,'+1 CARD'])}}
  stat('summons',n);save();sfx('summon');revealReady=false;
  $('rCards').innerHTML=out.map(([id,t])=>`<div class="rc ${SKILLS[id].rar}"><div class="bk cut6">${ICON.summon}</div><div class="fr cut6">${ICON[id]}<b>${SKILLS[id].name}</b><span>${t}</span></div></div>`).join('');
  $('rHint').style.visibility='hidden';openOv('reveal');
  const els=[...document.querySelectorAll('#rCards .rc')];
  els.forEach((el,i)=>setTimeout(()=>{el.classList.add('show');const rar=SKILLS[out[i][0]].rar;sfx(rar==='epic'?'epic':'flip');if(i===els.length-1){revealReady=true;$('rHint').style.visibility='visible'}},450+i*420));
  renderSkills();
}
$('reveal').addEventListener('click',()=>{if(!revealReady)return;closeOv('reveal');renderSkills()});
$('bFree').addEventListener('click',()=>{if(S.free>0){S.free--;summon(1)}});
$('bS1').addEventListener('click',()=>{if(S.gems>=100){S.gems-=100;summon(1)}});
$('bS3').addEventListener('click',()=>{if(S.gems>=200){S.gems-=200;summon(3)}});

// ===================== armory =====================
let armTab='gear';
function openArmory(){audioInit();renderArmory();openOv('mArmory');sfx('tab')}
$('nArmory').addEventListener('click',openArmory);
$('armClose').addEventListener('click',()=>{closeOv('mArmory');renderPanel();sfx('click')});
$('armTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;armTab=b.dataset.t;sfx('tab');renderArmory()});
function armRow(it){const t=it.tier(),maxed=t>=it.max,c=maxed?0:it.cost(t),locked=it.unit&&!S.units[it.unit].on;
  return`<div class="arow cut6"><div class="ai">${ICON[it.unit?(it.kind==='w'?it.unit:'armory'):it.ic]}</div><div class="at"><b>${esc(it.name())} <em>${TIER_NAMES[t]}</em></b><span>${it.eff(t)}${maxed?'':' → <i>'+it.eff(t+1)+'</i>'}</span><div class="tp">${Array.from({length:it.max},(_,i)=>`<s class="${i<t?'on':''}"></s>`).join('')}</div></div>
  <button class="buy cut6" data-a="${it.id}" ${maxed||S.money<c?'disabled':''}>${maxed?'MAX':'<span class="bc">'+fmt(c)+'</span><small>'+(locked?'PRE-ORDER':'FORGE')+'</small>'}</button></div>`}
function renderArmory(){
  document.querySelectorAll('#armTabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===armTab));
  $('armMoney').textContent=fmt(S.money)+' credits';
  let h='';
  if(armTab==='gear')for(const id of UNIT_IDS){const its=ARMORY.gear.filter(i=>i.unit===id);h+=`<div class="ahd" style="--ac:${UNITS[id].ac}">${ICON[id]}<b>${UNITS[id].name.toUpperCase()}</b><span>DMG ${fmt(unitDmg(id))} · HP ${fmt(unitHp(id))}</span></div>`+its.map(armRow).join('')}
  else if(armTab==='cmd')h='<p class="ahint">Your orbital railgun. Tap anywhere on the battlefield to fire.</p>'+ARMORY.cmd.map(armRow).join('');
  else h='<p class="ahint">The Aegis barrier and the economy behind it.</p>'+ARMORY.aeg.map(armRow).join('');
  $('armList').innerHTML=h;
}
$('armList').addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(!b||b.disabled)return;const it=[...ARMORY.gear,...ARMORY.cmd,...ARMORY.aeg].find(i=>i.id===b.dataset.a);if(!it)return;const t=it.tier();if(t>=it.max)return;const c=it.cost(t);if(S.money<c)return;
  S.money-=c;it.buy();stat('upgrades');sfx('buy');
  if(it.id==='cap'){const old=G.maxhp;G.maxhp=maxHp();if(G.state==='play')G.hp=Math.min(G.maxhp,G.hp+(G.maxhp-old))}
  toast(it.name()+' '+TIER_NAMES[it.tier()]+(it.unit?' forged':' installed'));
  save();renderArmory();renderPanel()});

// ===================== missions =====================
function openMissions(){audioInit();renderMissions();openOv('mMissions');sfx('tab')}
$('nMissions').addEventListener('click',openMissions);
$('misClose').addEventListener('click',()=>{closeOv('mMissions');sfx('click')});
function renderMissions(){
  $('misList').innerHTML=MISSIONS.map(m=>{const i=S.mi[m.k]||0,done=i>=m.g.length,v=S.stats[m.k]||0,g=done?m.g[m.g.length-1]:m.g[i],ok=!done&&v>=g;
    return`<div class="mrow cut6 ${ok?'ok':''} ${done?'done':''}"><div class="mt"><b>${m.t}</b><span>${done?'All tiers complete':fmt(Math.min(v,g))+' / '+fmt(g)}</span><div class="pbar"><i style="width:${Math.min(1,v/g)*100}%"></i></div><div class="tp">${m.g.map((_,k)=>`<s class="${k<i?'on':''}"></s>`).join('')}</div></div>
    <button class="btn cut6 ${ok?'gold':''}" data-m="${m.k}" ${ok?'':'disabled'}>${done?'DONE':'◆ '+m.r[i]}<small>${ok?'CLAIM':done?'':'REWARD'}</small></button></div>`}).join('');
}
$('misList').addEventListener('click',e=>{const b=e.target.closest('button[data-m]');if(!b||b.disabled)return;const m=MISSIONS.find(x=>x.k===b.dataset.m),i=S.mi[m.k]||0;if(i>=m.g.length||(S.stats[m.k]||0)<m.g[i])return;S.gems+=m.r[i];S.mi[m.k]=i+1;sfx('claim');toast('+'+m.r[i]+' gems');save();renderMissions()});

// ===================== end of sector =====================
function showEnd(){
  if(G.state!=='won'&&G.state!=='lost')return;
  ['mSkills','mArmory','mMissions','mSet','reveal'].forEach(id=>$(id).classList.remove('show'));
  if(ARENA.open)closeArena(true);if(CASINO.open)closeCasino(true);
  const won=G.state==='won',box=$('eBox');
  if(won){const st=G.hp>=G.maxhp?3:G.hp>=G.maxhp*.6?2:1,gems=40+10*G.L+(st-1)*10;S.gems+=gems;S.free=Math.min(3,S.free+1);S.arena.tickets=Math.min(5,S.arena.tickets+1);S.best[G.L]=Math.max(S.best[G.L]||0,st);S.level=G.L+1;S.stats.sectors=Math.max(S.stats.sectors,G.L);save();
    box.className='box cut end win';
    box.innerHTML=`<div class="sub">SECTOR ${G.L} · ${G.lay.name.toUpperCase()}</div><div class="big">SECTOR<br>SECURED</div><div class="estars">${[0,1,2].map(i=>ICON.star.replace('<svg',`<svg style="animation-delay:${.2+i*.2}s" class="${i<st?'on':''}"`)).join('')}</div>
      <div class="rew"><div><b style="color:#ffe3a8">${fmt(G.earned)}</b><span>CREDITS</span></div><div><b style="color:#c8f2ff">+${gems}</b><span>GEMS</span></div><div><b style="color:#d29bff">+1 / +1</b><span>PULL · TICKET</span></div></div>
      <button class="btn gold cut6" id="eBtn" style="width:100%">NEXT SECTOR</button>`;}
  else{box.className='box cut end lose';
    box.innerHTML=`<div class="sub">SECTOR ${G.L} · ${G.lay.name.toUpperCase()}</div><div class="big">LINE<br>BREACHED</div>
      <div class="rew"><div><b>${fmt(G.kills)}</b><span>NEUTRALIZED</span></div><div><b>${fmt(Math.max(0,G.total-G.kills-G.leaked))}</b><span>REMAINING</span></div><div><b style="color:#ffe3a8">${fmt(G.earned)}</b><span>CREDITS KEPT</span></div></div>
      <ul class="tips"><li>Credits and upgrades carry over to your next attempt.</li><li>Forge better weapons and armor in the Armory.</li><li>${S.units.knight.on?'Titans soak damage at the front; Rangers shred from behind.':'Rangers and Titans unlock in later sectors and turn the tide.'}</li><li>Win gems in the Arena and Casino to summon stronger skills.</li></ul>
      <button class="btn gold cut6" id="eBtn" style="width:100%">RETRY SECTOR</button>`;}
  openOv('mEnd');
  $('eBtn').addEventListener('click',()=>{closeOv('mEnd');startLevel(false)},{once:true});
}

// ===================== settings & title =====================
function seg(el,opts,cur,fn){el.innerHTML=opts.map(([v,l])=>`<button class="btn cut6 ${v===cur?'on':''}" data-v="${v}">${l}</button>`).join('');el.onclick=e=>{const b=e.target.closest('button');if(!b)return;fn(b.dataset.v);sfx('click');renderSet()}}
function renderSet(){
  seg($('setSpeed'),[['1','1×'],['2','2×'],['3','3×']],String(speed),v=>{speed=S.speed=+v;save()});
  seg($('setSound'),[['1','ON'],['0','OFF']],S.sound?'1':'0',v=>{audioInit();setSound(v==='1')});
  seg($('setMusic'),[['1','ON'],['0','OFF']],S.music?'1':'0',v=>{audioInit();setMusicOn(v==='1')});
  seg($('setQ'),[['1','ULTRA'],['0','PERFORMANCE']],S.hq?'1':'0',v=>{S.hq=v==='1';if(!S.hq)clearDecals();save()});
}
$('bPause').addEventListener('click',()=>{audioInit();renderSet();openOv('mSet');sfx('click')});
$('bResume').addEventListener('click',()=>{closeOv('mSet');sfx('click')});
let resetArm=false;
$('bReset').addEventListener('click',()=>{if(!resetArm){resetArm=true;$('bReset').textContent='TAP TO CONFIRM';setTimeout(()=>{resetArm=false;$('bReset').textContent='RESET PROGRESS'},2500);return}
  S=fresh();speed=1;save();resetArm=false;$('bReset').textContent='RESET PROGRESS';$('mSet').classList.remove('show');showTitle()});
function showTitle(){
  ['mSkills','mArmory','mMissions','mSet','reveal','mEnd'].forEach(id=>$(id).classList.remove('show'));
  startLevel(true);
  $('bPlay').textContent=S.level>1?'CONTINUE · SECTOR '+S.level:'DEPLOY';
  const st=Object.values(S.best).reduce((a,b)=>a+b,0);
  $('tMeta').innerHTML=`<span>SECTORS <b>${S.level-1}</b></span><span>STARS <b>${st}</b></span><span>ARENA WINS <b>${S.stats.arenaWins||0}</b></span>`;
  $('title').classList.add('show');$('app').classList.add('intitle');syncPause();setMusic('title');
}
$('bPlay').addEventListener('click',()=>{audioInit();$('title').classList.remove('show');$('app').classList.remove('intitle');startLevel(false);syncPause()});
