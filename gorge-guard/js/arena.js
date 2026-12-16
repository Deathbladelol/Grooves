'use strict';
// ===================== PIT ARENA: first-person boxing =====================
// The opponent telegraphs a hook from the left, a hook from the right or an uppercut.
// Dodge the right way to open a counter window, block to soften it, punch to win.
const ARENA={open:false,mode:'lobby',P:null,E:null,t:0,texts:[],shake:0,view:0,raf:0,last:0,cw:0,ch:0,dpr:1,crowd:null};
const acv=$('arCv'),actx=acv.getContext('2d');
const AR_PAL=[['#d65aa6','#5a1446'],['#d6ff6a','#3d5a0a'],['#ffa36a','#7a2a0a'],['#7ac8ff','#123a66'],['#ff7a7a','#661414'],['#c9ff4a','#2e4a05'],['#b07aff','#2e1066'],['#ff5ad1','#4a0a3a']];
function arTier(){return S.arena.tier}
function arOpp(){const t=arTier();return OPPONENTS[(t-1)%OPPONENTS.length]+(t>OPPONENTS.length?' '+['II','III','IV','V','VI'][Math.min(4,((t-1)/OPPONENTS.length|0)-1)]:'')}
function arReward(t){return{gems:20+10*t,cred:Math.round(bounty(Math.max(1,S.level))*60*t)}}
function openArena(){audioInit();ARENA.open=true;ARENA.mode='lobby';openOv('mArena');setMusic('arena');sfx('tab');arLobby();arResize();cancelAnimationFrame(ARENA.raf);ARENA.last=performance.now();ARENA.raf=requestAnimationFrame(arFrame)}
function closeArena(silent){ARENA.open=false;cancelAnimationFrame(ARENA.raf);closeOv('mArena');if(!silent)sfx('click')}
$('nArena').addEventListener('click',openArena);
$('arClose').addEventListener('click',()=>closeArena());
function arLobby(){
  const t=arTier(),rw=arReward(t),pal=AR_PAL[(t-1)%AR_PAL.length];
  $('arTitle').textContent='PIT ARENA';
  $('arLobby').innerHTML=`<div class="opp cut6" style="--oc:${pal[0]}"><span>BOUT ${t}</span><b>${esc(arOpp())}</b><em>${t<3?'Rookie':t<5?'Contender':t<8?'Champion':'Legend'} · ${Math.round(100+30*(t-1))} HP</em></div>
  <div class="rew"><div><b style="color:#c8f2ff">+${rw.gems}</b><span>GEMS</span></div><div><b style="color:#ffe3a8">+${fmt(rw.cred)}</b><span>CREDITS</span></div><div><b>${S.arena.tickets}</b><span>TICKETS</span></div></div>
  <ul class="tips"><li>Watch the claw that glows. <b>Dodge away</b> from hooks, dodge either way from uppercuts.</li><li>A clean dodge opens a <b>counter window</b>: punch for triple damage.</li><li>Three dodges charge a <b>super punch</b>. Block to soften a hit you can't avoid.</li><li>Keys: ← → dodge, ↓ block, space punch. Trooper gear boosts your fighter.</li></ul>
  <div class="row2"><button class="btn cut6" id="arBuy" ${S.gems<50||S.arena.tickets>=5?'disabled':''}>TICKET<small>◆ 50</small></button><button class="btn gold cut6" id="arGo" ${S.arena.tickets<1?'disabled':''}>FIGHT<small>Uses 1 ticket</small></button></div>`;
  $('arLobby').hidden=false;$('arFight').hidden=true;
  $('arBuy').onclick=()=>{if(S.gems>=50&&S.arena.tickets<5){S.gems-=50;S.arena.tickets++;sfx('buy');save();arLobby()}};
  $('arGo').onclick=()=>{if(S.arena.tickets<1)return;S.arena.tickets--;save();arStart()};
}
function arStart(){
  const t=arTier(),pmax=Math.round(100*(1+.1*S.gear.warrior.a));
  ARENA.P={hp:pmax,max:pmax,dodge:0,dir:0,dcd:0,block:false,pcd:0,power:0,hand:0,punch:0,hurt:0};
  ARENA.E={hp:100+30*(t-1),max:100+30*(t-1),st:'idle',t:rnd(1,1.6),atk:'L',hit:0,flash:0,sway:0,tele:Math.max(.38,.9-.06*(t-1)),dmg:10+2.5*(t-1),pal:AR_PAL[(t-1)%AR_PAL.length],combo:0};
  ARENA.time=75;ARENA.texts=[];ARENA.mode='fight';ARENA.view=0;ARENA.res=null;
  $('arLobby').hidden=true;$('arFight').hidden=false;$('arCtl').hidden=false;$('arRes').hidden=true;arResize();
  sfx('bell');sfx('crowd');arText('ROUND 1','#fff',1.2,true);
}
function arText(t,c,life,big){ARENA.texts=[{t,c,life:life||.8,a:0,big}]}
// ---------- input ----------
function arDodge(d){const P=ARENA.P;if(ARENA.mode!=='fight'||P.dcd>0||P.dodge>0)return;P.dodge=.42;P.dir=d;P.dcd=.62;P.block=false;sfx('whoosh')}
function arPunch(){const P=ARENA.P,E=ARENA.E;if(ARENA.mode!=='fight'||P.pcd>0||P.dodge>0)return;P.pcd=.3;P.hand^=1;P.punch=.16;P.block=false;
  const base=6*(1+.12*S.gear.warrior.w);let d=base,txt='',heavy=false;
  if(P.power>=3){P.power=0;d=base*6;E.st='stun';E.t=1.3;txt='SUPER!';heavy=true;ARENA.shake=14}
  else if(E.st==='stun'||E.st==='recover'){d=base*3;txt='COUNTER!';heavy=true;ARENA.shake=6}
  else if(E.st==='idle'&&Math.random()<.4){sfx('block');E.sway=(P.hand?1:-1)*6;arText('BLOCKED','#9fb3c8',.5);return}
  else if(E.st==='wind'){d=base*1.2}
  E.hp=Math.max(0,E.hp-d);E.flash=.12;E.sway=(P.hand?1:-1)*(heavy?26:12);sfx(heavy?'heavy':'punch');if(txt)arText(txt,heavy?'#ffcf6a':'#fff',.7,true);
  if(E.hp<=0)arEnd(true);
}
function arBlock(on){if(ARENA.mode!=='fight')return;ARENA.P.block=on&&ARENA.P.dodge<=0}
const holdBtn=(el,fn)=>{el.addEventListener('pointerdown',e=>{e.preventDefault();audioInit();fn(true)});['pointerup','pointerleave','pointercancel'].forEach(t=>el.addEventListener(t,()=>fn(false)))};
$('arL').addEventListener('pointerdown',e=>{e.preventDefault();arDodge(-1)});
$('arR').addEventListener('pointerdown',e=>{e.preventDefault();arDodge(1)});
$('arP').addEventListener('pointerdown',e=>{e.preventDefault();arPunch()});
holdBtn($('arB'),arBlock);
document.addEventListener('keydown',e=>{if(!ARENA.open||ARENA.mode!=='fight'||e.repeat)return;const k=e.key;
  if(k==='ArrowLeft'||k==='a'||k==='A')arDodge(-1);else if(k==='ArrowRight'||k==='d'||k==='D')arDodge(1);else if(k==='ArrowDown'||k==='s'||k==='S')arBlock(true);else if(k===' '||k==='ArrowUp'||k==='w'||k==='W')arPunch();else return;e.preventDefault()});
document.addEventListener('keyup',e=>{if(ARENA.open&&(e.key==='ArrowDown'||e.key==='s'||e.key==='S'))arBlock(false)});
// ---------- simulation ----------
function arUpdate(dt){
  const P=ARENA.P,E=ARENA.E;if(!P)return;
  for(const k of['dodge','dcd','pcd','punch','hurt'])if(P[k]>0)P[k]-=dt;
  if(P.dodge<=0)P.dir=0;
  ARENA.view+=((P.dodge>0?P.dir:0)-ARENA.view)*Math.min(1,dt*16);
  E.sway*=Math.pow(.02,dt);if(E.flash>0)E.flash-=dt;if(E.hit>0)E.hit-=dt;
  for(const x of ARENA.texts)x.a+=dt;ARENA.texts=ARENA.texts.filter(x=>x.a<x.life);
  if(ARENA.shake>0)ARENA.shake=Math.max(0,ARENA.shake-dt*40);
  if(ARENA.mode!=='fight')return;
  ARENA.time-=dt;if(ARENA.time<=0){ARENA.time=0;arEnd(E.hp/E.max<P.hp/P.max);return}
  E.t-=dt;
  if(E.st==='idle'&&E.t<=0){E.st='wind';E.atk=arTier()>=2?pick(['L','R','U']):pick(['L','R']);E.t=E.tele*(E.combo?.65:1);sfx('windup')}
  else if(E.st==='wind'&&E.t<=0){E.st='strike';E.t=.16;arResolve()}
  else if(E.st==='strike'&&E.t<=0){if(E.combo===0&&arTier()>=3&&Math.random()<.35){E.combo=1;E.st='idle';E.t=.12}else{E.combo=0;E.st='recover';E.t=.45}}
  else if((E.st==='recover'||E.st==='stun')&&E.t<=0){E.st='idle';E.t=rnd(.5,1.3)*Math.max(.45,1-.07*arTier())}
}
function arResolve(){
  const P=ARENA.P,E=ARENA.E,a=E.atk;
  const dodged=P.dodge>0&&(a==='U'?P.dir!==0:(a==='L'?P.dir===1:P.dir===-1));
  if(dodged){P.power=Math.min(3,P.power+1);E.st='stun';E.t=.95;E.combo=0;arText(P.power>=3?'SUPER READY':'DODGE!','#3dffa2',.7,true);sfx('whoosh');return}
  let d=E.dmg;
  if(P.block){if(a==='U'){d*=.6;arText('GUARD BROKEN','#ff8f8f',.6)}else{d*=.2;arText('BLOCKED','#9fd8ff',.5)}sfx('block')}
  else{sfx('hurt');ARENA.shake=12}
  P.hp=Math.max(0,P.hp-d);P.hurt=.35;
  if(P.hp<=0)arEnd(false);
}
function arEnd(win){
  if(ARENA.mode!=='fight')return;ARENA.mode='result';ARENA.koT=performance.now()/1000;ARENA.koWin=win;const t=arTier(),rw=arReward(t);
  if(win){S.gems+=rw.gems;S.money+=rw.cred;S.arena.tier++;S.arena.wins++;stat('arenaWins');sfx('heavy');sfx('crowd');setTimeout(()=>sfx('bell'),250);arText('K.O.!','#ffcf6a',2.5,true)}
  else{sfx('lose');arText('DOWN!','#ff6b7a',2.5,true)}
  save();ARENA.res=win;
  setTimeout(()=>{if(!ARENA.open)return;$('arCtl').hidden=true;$('arRes').hidden=false;
    $('arRes').innerHTML=win?`<div class="big" style="color:#ffcf6a">VICTORY</div><div class="rew"><div><b style="color:#c8f2ff">+${rw.gems}</b><span>GEMS</span></div><div><b style="color:#ffe3a8">+${fmt(rw.cred)}</b><span>CREDITS</span></div><div><b>${t+1}</b><span>NEXT BOUT</span></div></div><button class="btn gold cut6" id="arNext">CONTINUE</button>`
      :`<div class="big" style="color:#ff8fa0">KNOCKED DOWN</div><p class="ahint">Forge Trooper weapons and armor to hit harder and last longer.</p><button class="btn gold cut6" id="arNext">BACK TO LOBBY</button>`;
    $('arNext').onclick=()=>{ARENA.mode='lobby';arLobby()}},1400);
}
// ---------- rendering ----------
function arResize(){const r=acv.getBoundingClientRect();if(r.width<2)return;ARENA.dpr=Math.min(2,window.devicePixelRatio||1);ARENA.cw=r.width;ARENA.ch=r.height;acv.width=Math.round(r.width*ARENA.dpr);acv.height=Math.round(r.height*ARENA.dpr);
  const c=ARENA.crowd=document.createElement('canvas');c.width=acv.width;c.height=acv.height;const x=c.getContext('2d');x.scale(ARENA.dpr,ARENA.dpr);const w=r.width,h=r.height;
  x.fillStyle=rg(x,w/2,h*.2,h,[[0,'#2a1240'],[.6,'#0c0716'],[1,'#05030a']]);x.fillRect(0,0,w,h);
  for(let row=0;row<4;row++){const y=h*(.22+row*.07),s=10+row*4;for(let i=-1;i<w/s+1;i++){x.fillStyle=`rgba(${8+row*5},${4+row*3},${16+row*6},1)`;x.beginPath();x.arc(i*s+(row%2)*s/2+rnd(-2,2),y+rnd(-2,2),s*.45,0,TAU);x.fill();x.fillRect(i*s+(row%2)*s/2-s*.4,y,s*.8,s);if(Math.random()<.06){x.fillStyle=Math.random()<.5?'#9fe9ff':'#ffd27a';x.fillRect(i*s+(row%2)*s/2,y-s*.3,2,3)}}}
  x.fillStyle='#1a0f26';x.fillRect(0,h*.5,w,h*.5);x.fillStyle=rg(x,w/2,h*.8,w*.8,[[0,'rgba(120,60,180,.35)'],[1,'rgba(0,0,0,0)']]);x.fillRect(0,h*.5,w,h*.5);
}
window.addEventListener('resize',()=>{if(ARENA.open)arResize()});
function arDraw(){
  const c=actx,w=ARENA.cw,h=ARENA.ch;if(!w)return;const P=ARENA.P,E=ARENA.E,t=performance.now()/1000;
  c.setTransform(ARENA.dpr,0,0,ARENA.dpr,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';
  const sh=ARENA.shake,sx=rnd(-sh,sh),sy=rnd(-sh,sh);
  c.drawImage(ARENA.crowd,0,0,w,h);
  c.save();c.translate(sx-ARENA.view*w*.2,sy);
  // spotlights
  c.globalCompositeOperation='lighter';for(const[px,col]of[[w*.2,'120,80,255'],[w*.8,'255,80,180'],[w*.5,'80,200,255']]){const g=c.createLinearGradient(px,0,w/2,h*.7);g.addColorStop(0,`rgba(${col},.25)`);g.addColorStop(1,`rgba(${col},0)`);c.fillStyle=g;c.beginPath();c.moveTo(px-10,0);c.lineTo(px+10,0);c.lineTo(w/2+w*.35,h*.75);c.lineTo(w/2-w*.35,h*.75);c.fill()}
  c.globalCompositeOperation='source-over';
  // ring ropes and floor
  for(let i=0;i<3;i++){const y=h*(.5+i*.05);c.strokeStyle=['#ff3d8b','#4fd8ff','#ff3d8b'][i];c.shadowColor=c.strokeStyle;c.shadowBlur=10;c.lineWidth=3;c.beginPath();c.moveTo(-w*.3,y+18);c.lineTo(w*1.3,y-6);c.stroke()}c.shadowBlur=0;
  if(E){const cx=w/2+E.sway,cy=h*.5,s=Math.min(w,h*.8)/400,[hi,lo]=E.pal,breath=Math.sin(t*3)*3*s,st=E.st,pre=st==='wind'?1-E.t/E.tele:0;
    const ko=ARENA.mode==='result'&&ARENA.koWin?Math.min(1,(t-ARENA.koT)/.7):0,kk=ko*ko;
    c.save();c.translate(cx+kk*w*.08,cy+breath+kk*h*.16);c.rotate(kk*.5);c.scale(s,s*(1-kk*.25));c.globalAlpha=1-kk*.35;
    c.fillStyle='rgba(0,0,0,.4)';c.beginPath();c.ellipse(0,190,150,30,0,0,TAU);c.fill();
    const body=rg(c,-40,-60,220,[[0,hi],[.5,lo],[1,'#0a0410']]);
    // legs
    c.fillStyle=lo;c.fillRect(-70,90,40,100);c.fillRect(30,90,40,100);
    // torso
    c.fillStyle=E.flash>0?'#fff':body;c.beginPath();c.ellipse(0,20,120,110,0,0,TAU);c.fill();c.strokeStyle='rgba(0,0,0,.5)';c.lineWidth=6;c.stroke();
    c.strokeStyle='rgba(0,0,0,.3)';c.lineWidth=5;c.beginPath();c.moveTo(-80,-10);c.quadraticCurveTo(0,20,80,-10);c.moveTo(-70,40);c.quadraticCurveTo(0,70,70,40);c.stroke();
    // head
    const hy=-115+(st==='stun'?Math.sin(t*12)*6:0);
    c.fillStyle=E.flash>0?'#fff':rg(c,-20,hy-20,90,[[0,hi],[.6,lo],[1,'#0a0410']]);c.beginPath();c.ellipse(0,hy,62,55,0,0,TAU);c.fill();c.stroke();
    c.fillStyle=lo;for(const sd of[-1,1]){c.beginPath();c.moveTo(sd*20,hy+40);c.lineTo(sd*42,hy+82);c.lineTo(sd*8,hy+50);c.fill()}
    c.shadowColor=st==='stun'?'#fff':'#ffb13b';c.shadowBlur=20;c.fillStyle=st==='stun'?'#fff':'#ffcf5a';for(const sd of[-1,1]){c.beginPath();c.ellipse(sd*22,hy-4,10,st==='stun'?3:8,0,0,TAU);c.fill()}c.shadowBlur=0;
    if(st==='stun'){c.fillStyle='#ffe37a';for(let i=0;i<3;i++){const a=t*4+i*2.1;c.beginPath();c.arc(Math.cos(a)*60,hy-70+Math.sin(a)*12,6,0,TAU);c.fill()}}
    // arms: each side either guards, winds up, or strikes toward the viewer
    for(const sd of[-1,1]){const isAtk=(st==='wind'||st==='strike')&&((E.atk==='L'&&sd===-1)||(E.atk==='R'&&sd===1)||(E.atk==='U'&&sd===1));
      let ax=sd*95,ay=-40,hx=sd*55,hy2=-110,cr=34;
      if(isAtk&&st==='wind'){hx=sd*(150+pre*40);hy2=E.atk==='U'?40+pre*40:-60-pre*20;cr=34+pre*8}
      if(isAtk&&st==='strike'){hx=E.atk==='U'?0:-sd*40;hy2=E.atk==='U'?40:60;cr=120}
      if(st==='stun'||st==='recover'){hx=sd*140;hy2=20}
      c.strokeStyle=lo;c.lineWidth=34;c.lineCap='round';c.beginPath();c.moveTo(ax,ay);c.quadraticCurveTo((ax+hx)/2+sd*40,(ay+hy2)/2+30,hx,hy2);c.stroke();
      if(isAtk&&st==='wind'){c.globalCompositeOperation='lighter';c.fillStyle=`rgba(255,${E.atk==='U'?80:200},60,${.3+pre*.6})`;c.beginPath();c.arc(hx,hy2,cr*1.9,0,TAU);c.fill();c.globalCompositeOperation='source-over'}
      c.fillStyle=E.flash>0?'#fff':rg(c,hx-cr*.3,hy2-cr*.3,cr*1.3,[[0,hi],[.6,lo],[1,'#0a0410']]);c.beginPath();c.arc(hx,hy2,cr,0,TAU);c.fill();c.strokeStyle='rgba(0,0,0,.55)';c.lineWidth=5;c.stroke();
      c.strokeStyle='#f3e6d0';c.lineWidth=5;for(let k=-1;k<=1;k++){c.beginPath();c.moveTo(hx+k*cr*.4,hy2-cr*.6);c.lineTo(hx+k*cr*.5,hy2-cr*1.05);c.stroke()}}
    c.restore();
    // telegraph arrow
    if(st==='wind'){const a=E.atk,ax=a==='L'?w*.2:a==='R'?w*.8:w*.5,ay=h*.2;c.globalAlpha=.6+.4*Math.sin(t*30);c.fillStyle=a==='U'?'#ff5a5a':'#ffb53d';c.font=`900 ${Math.round(w*.08)}px Orbitron,sans-serif`;c.textAlign='center';c.fillText(a==='U'?'▲':a==='L'?'◀':'▶',ax,ay);c.font=`800 ${Math.round(w*.035)}px Rajdhani,sans-serif`;c.fillText(a==='U'?'UPPERCUT · DODGE':'HOOK · DODGE '+(a==='L'?'RIGHT':'LEFT'),ax,ay+w*.05);c.globalAlpha=1}
  }
  c.restore();
  // player gloves
  if(P){const gy=h*.86,gs=Math.min(w,h)*.13;for(const sd of[-1,1]){let gx=w/2+sd*w*.26,gyy=gy,sc=1;
      if(P.block){gx=w/2+sd*gs*.75;gyy=h*.66}
      if(P.punch>0&&((P.hand===1&&sd===1)||(P.hand===0&&sd===-1))){const k=P.punch/.16;gx=w/2+sd*w*.05;gyy=h*.45+k*h*.1;sc=.7}
      gx-=ARENA.view*w*.05;
      c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(gx+6,gyy+10,gs*sc,gs*sc*.9,0,0,TAU);c.fill();
      c.fillStyle=rg(c,gx-gs*.3,gyy-gs*.4,gs*1.4*sc,[[0,'#bff4ff'],[.4,'#2f9cff'],[1,'#0a2a5a']]);c.beginPath();c.ellipse(gx,gyy,gs*sc,gs*sc*.92,0,0,TAU);c.fill();c.strokeStyle='#07142a';c.lineWidth=3;c.stroke();
      c.fillStyle='#e8f6ff';c.fillRect(gx-gs*.6*sc,gyy+gs*.55*sc,gs*1.2*sc,gs*.22*sc)}
    if(P.hurt>0){c.fillStyle=`rgba(255,30,60,${P.hurt})`;c.fillRect(0,0,w,h)}
    // HUD
    const bw=w*.38,bh=12;c.fillStyle='#000a';c.fillRect(12,14,bw,bh);c.fillRect(w-12-bw,14,bw,bh);
    c.fillStyle='#4fd8ff';c.fillRect(12,14,bw*P.hp/P.max,bh);c.fillStyle='#ff3d8b';c.fillRect(w-12-bw*E.hp/E.max,14,bw*E.hp/E.max,bh);
    c.font='800 12px Rajdhani,sans-serif';c.fillStyle='#fff';c.textAlign='left';c.fillText('YOU '+Math.ceil(P.hp),12,42);c.textAlign='right';c.fillText(arOpp().toUpperCase()+' '+Math.ceil(E.hp),w-12,42);
    c.textAlign='center';c.font='900 20px Orbitron,sans-serif';c.fillText(Math.ceil(ARENA.time),w/2,30);
    for(let i=0;i<3;i++){c.fillStyle=i<P.power?'#ffcf6a':'#2a2238';c.fillRect(w/2-33+i*23,40,19,6)}
  }
  for(const x of ARENA.texts){const k=x.a/x.life,sz=(x.big?w*.11:w*.06)*(1+(1-Math.min(1,x.a*6))*.5);c.globalAlpha=1-k*k;c.font=`900 ${sz}px Orbitron,sans-serif`;c.textAlign='center';c.lineWidth=6;c.strokeStyle='#000';c.strokeText(x.t,w/2,h*.38-k*30);c.fillStyle=x.c;c.fillText(x.t,w/2,h*.38-k*30)}
  c.globalAlpha=1;
  $('arP').classList.toggle('super',!!(P&&P.power>=3));
}
function arFrame(n){if(!ARENA.open)return;ARENA.raf=requestAnimationFrame(arFrame);const dt=Math.min(.05,(n-ARENA.last)/1000);ARENA.last=n;try{if(ARENA.mode!=='lobby'){arUpdate(dt);arDraw()}}catch(e){console.error(e)}}
