'use strict';
// ===================== paths =====================
function chaikin(p,it){for(let k=0;k<it;k++){const o=[p[0]];for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1];o.push(a.map((v,j)=>v*.75+b[j]*.25),a.map((v,j)=>v*.25+b[j]*.75))}o.push(p[p.length-1]);p=o}return p}
function buildPath(ctrl){
  const p=chaikin(ctrl.map(q=>[q[0]*KX,q[1]*KY,q[2]*KX]),3),cum=[0];
  for(let i=1;i<p.length;i++)cum.push(cum[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
  const len=cum[cum.length-1],n=Math.ceil(len/4)+1;
  const xs=new Float32Array(n),ys=new Float32Array(n),ws=new Float32Array(n),tx=new Float32Array(n),ty=new Float32Array(n),nx=new Float32Array(n),ny=new Float32Array(n);
  let seg=0;
  for(let i=0;i<n;i++){const d=Math.min(len,i*len/(n-1));while(seg<p.length-2&&cum[seg+1]<d)seg++;const t=(d-cum[seg])/((cum[seg+1]-cum[seg])||1),a=p[seg],b=p[seg+1];xs[i]=a[0]+(b[0]-a[0])*t;ys[i]=a[1]+(b[1]-a[1])*t;ws[i]=a[2]+(b[2]-a[2])*t}
  for(let i=0;i<n;i++){const a=Math.max(0,i-2),b=Math.min(n-1,i+2);const dx=xs[b]-xs[a],dy=ys[b]-ys[a],l=Math.hypot(dx,dy)||1;tx[i]=dx/l;ty[i]=dy/l;nx[i]=-ty[i];ny[i]=tx[i]}
  let top=0;while(top<n-1&&ys[top]<-24)top++;
  let bot=n-1;while(bot>0&&ys[bot]>H+8)bot--;
  let gate=n-1;while(gate>0&&ys[gate]>H-16)gate--;
  return{n,xs,ys,ws,tx,ty,nx,ny,top,bot,gate};
}

// ===================== sprites =====================
const SK=6;
function mk(sz){const c=document.createElement('canvas');c.width=c.height=Math.ceil(sz*SK);const x=c.getContext('2d');x.scale(SK,SK);return[c,x]}
function makeSprite(R,fn){
  const sz=R*2+R*1.4+4,frames=[0,1].map(f=>{const[c,x]=mk(sz);x.translate(sz/2,sz/2);fn(x,f,R);return c});
  const flash=frames.map(fc=>{const[c,x]=mk(sz);x.setTransform(1,0,0,1,0,0);x.drawImage(fc,0,0);x.globalCompositeOperation='source-atop';x.fillStyle='rgba(255,240,240,.8)';x.fillRect(0,0,c.width,c.height);return c});
  return{f:frames,fl:flash,s:sz,h:sz/2};
}
function rg(x,cx,cy,r,stops){const g=x.createRadialGradient(cx,cy,0,cx,cy,r);stops.forEach(([o,c])=>g.addColorStop(o,c));return g}
function rr(x,X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath()}
function shadow(x,R,ox,oy,sc){x.fillStyle='rgba(0,0,0,.5)';x.beginPath();x.ellipse(ox||R*.3,oy||R*.5,R*(sc||1.05),R*(sc||1.05)*.9,0,0,TAU);x.fill()}
function bug(P){return(x,f,R)=>{
  shadow(x,R);
  x.strokeStyle=P.leg;x.lineWidth=R*.15;x.lineCap='round';
  for(const s of[-1,1])for(let i=0;i<3;i++){const w=((i+f)%2?1:-1)*R*.2;x.beginPath();x.moveTo(s*R*.55,(i-1)*R*.45);x.quadraticCurveTo(s*R*1.25,(i-1)*R*.55-R*.25,s*R*1.4,(i-1)*R*.8+w);x.stroke()}
  if(P.horn){x.fillStyle='#2a0e06';for(const s of[-1,1]){x.beginPath();x.moveTo(s*R*.2,R*.75);x.lineTo(s*R*.62,R*1.35);x.lineTo(s*R*.45,R*.65);x.fill()}}
  x.fillStyle=rg(x,-R*.3,-R*.45,R*1.4,[[0,P.hi],[.45,P.mid],[1,P.lo]]);
  x.beginPath();x.ellipse(0,-R*.08,R*.84,R*.96,0,0,TAU);x.fill();
  x.strokeStyle='rgba(0,0,0,.6)';x.lineWidth=R*.1;x.stroke();
  x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=R*.07;x.beginPath();x.moveTo(0,-R*.95);x.lineTo(0,R*.5);x.moveTo(-R*.7,-R*.35);x.quadraticCurveTo(0,-R*.15,R*.7,-R*.35);x.moveTo(-R*.75,R*.15);x.quadraticCurveTo(0,R*.35,R*.75,R*.15);x.stroke();
  if(P.core){x.fillStyle=rg(x,0,-R*.1,R*.5,[[0,'#fff'],[.3,P.core],[1,'rgba(255,0,120,0)']]);x.beginPath();x.arc(0,-R*.1,R*.5,0,TAU);x.fill()}
  x.fillStyle=P.lo;x.beginPath();x.ellipse(0,R*.78,R*.46,R*.34,0,0,TAU);x.fill();x.strokeStyle='rgba(0,0,0,.6)';x.lineWidth=R*.08;x.stroke();
  x.shadowColor=P.eye;x.shadowBlur=R*SK*.7;x.fillStyle=P.eye;for(const s of[-1,1]){x.beginPath();x.arc(s*R*.2,R*.86,R*.12,0,TAU);x.fill()}x.shadowBlur=0;
  x.fillStyle='rgba(255,255,255,.35)';x.beginPath();x.ellipse(-R*.32,-R*.5,R*.24,R*.13,-.5,0,TAU);x.fill();
}}
function trooper(P){return(x,f,R)=>{
  shadow(x,R);
  x.fillStyle='#1a2433';for(const s of[-1,1]){x.beginPath();x.ellipse(s*R*.38,R*.55+(f?s:-s)*R*.18,R*.24,R*.3,0,0,TAU);x.fill()}
  x.fillStyle=rg(x,-R*.3,-R*.35,R*1.3,[[0,P.hi],[.5,P.mid],[1,P.lo]]);x.beginPath();x.arc(0,0,R*.82,0,TAU);x.fill();x.strokeStyle='rgba(5,10,20,.8)';x.lineWidth=R*.1;x.stroke();
  x.fillStyle=P.ac;for(const s of[-1,1]){x.beginPath();x.ellipse(s*R*.72,-R*.02,R*.26,R*.34,0,0,TAU);x.fill()}
  x.fillStyle=rg(x,-R*.15,-R*.35,R*.7,[[0,'#ffffff'],[1,P.helm]]);x.beginPath();x.arc(0,-R*.12,R*.52,0,TAU);x.fill();x.strokeStyle='rgba(5,10,20,.7)';x.lineWidth=R*.07;x.stroke();
  x.shadowColor=P.glow;x.shadowBlur=R*SK*.6;x.fillStyle=P.glow;rr(x,-R*.36,-R*.52,R*.72,R*.17,R*.08);x.fill();
  if(P.blade){x.strokeStyle=P.wg;x.shadowColor=P.wg;x.lineWidth=R*.18;x.beginPath();x.moveTo(R*.7,-R*.05);x.lineTo(R*1.15,-R*1.25);x.stroke()}
  if(P.gun){x.shadowBlur=0;x.fillStyle='#1c2634';x.fillRect(R*.18,-R*1.45,R*.26,R*1.2);x.shadowBlur=R*SK*.6;x.shadowColor=P.wg;x.fillStyle=P.wg;x.fillRect(R*.2,-R*1.5,R*.22,R*.14)}
  x.shadowBlur=0;
}}
function titan(P){return(x,f,R)=>{
  shadow(x,R,R*.3,R*.45,1.1);
  x.fillStyle='#161d29';for(const s of[-1,1]){rr(x,s*R*.95-R*.22,-R*.75,R*.44,R*1.5,R*.12);x.fill();x.fillStyle='#2c3647';for(let k=0;k<4;k++)x.fillRect(s*R*.95-R*.2,-R*.7+((k*R*.38+(f?R*.19:0))%(R*1.4)),R*.4,R*.08);x.fillStyle='#161d29'}
  x.fillStyle=rg(x,-R*.3,-R*.4,R*1.3,[[0,'#fff6dc'],[.45,'#e0b456'],[1,'#6e4a12']]);rr(x,-R*.75,-R*.7,R*1.5,R*1.35,R*.32);x.fill();x.strokeStyle='rgba(20,10,0,.8)';x.lineWidth=R*.08;x.stroke();
  x.fillStyle='#232c3a';for(const s of[-1,1]){rr(x,s*R*.48-R*.13,-R*1.35,R*.26,R*.8,R*.08);x.fill()}
  x.shadowColor=P.wg;x.shadowBlur=R*SK*.5;x.fillStyle=P.wg;for(const s of[-1,1])x.fillRect(s*R*.48-R*.1,-R*1.42,R*.2,R*.12);
  x.strokeStyle='rgba(40,25,0,.5)';x.lineWidth=R*.05;x.shadowBlur=0;x.beginPath();x.moveTo(-R*.6,R*.2);x.lineTo(R*.6,R*.2);x.stroke();
  x.shadowColor='#4fd8ff';x.shadowBlur=R*SK*.8;x.fillStyle=rg(x,0,-R*.15,R*.3,[[0,'#fff'],[.5,'#4fd8ff'],[1,'#0a5a90']]);x.beginPath();x.arc(0,-R*.15,R*.27,0,TAU);x.fill();x.shadowBlur=0;
}}
const WGLOW=['#6ff3ff','#ffd36f','#ff5ad1'];
const wgrp=id=>{const w=S.gear[id].w;return w<4?0:w<8?1:2};
let SPR={};
function buildSprites(){
  SPR={
    swarm:makeSprite(5,bug({hi:'#d65aa6',mid:'#6b1d58',lo:'#260720',leg:'#1c0518',eye:'#ffb13b'})),
    runner:makeSprite(3.8,bug({hi:'#d6ff6a',mid:'#5d8a12',lo:'#1d3005',leg:'#142104',eye:'#ff3d3d'})),
    brute:makeSprite(8,bug({hi:'#ffa36a',mid:'#a33a12',lo:'#3d0e04',leg:'#2a0a03',eye:'#fff13b',horn:1})),
    boss:makeSprite(15,bug({hi:'#ff7ad0',mid:'#5a0f5e',lo:'#1a0420',leg:'#14031a',eye:'#ff2d6f',horn:1,core:'#ff3d8b'})),
    warrior:WGLOW.map(wg=>makeSprite(4.4,trooper({hi:'#f4f9ff',mid:'#8fa6c4',lo:'#2c3d57',ac:'#2470ff',helm:'#b9c8dc',glow:'#6ff3ff',blade:1,wg}))),
    archer:WGLOW.map(wg=>makeSprite(4,trooper({hi:'#eafff6',mid:'#7fb0a0',lo:'#22453c',ac:'#19b673',helm:'#a9cfc2',glow:'#5dffb4',gun:1,wg:wg==='#6ff3ff'?'#5dffb4':wg}))),
    knight:WGLOW.map(wg=>makeSprite(6.6,titan({wg}))),
  };
  const[c,x]=mk(44);x.translate(22,22);
  x.fillStyle=rg(x,-4,-4,22,[[0,'#e9f1fb'],[.5,'#7d8ea6'],[1,'#26303f']]);
  x.beginPath();x.moveTo(20,0);x.lineTo(4,-5);x.lineTo(-6,-18);x.lineTo(-11,-18);x.lineTo(-8,-5);x.lineTo(-16,-4);x.lineTo(-20,-9);x.lineTo(-22,-9);x.lineTo(-20,0);x.lineTo(-22,9);x.lineTo(-20,9);x.lineTo(-16,4);x.lineTo(-8,5);x.lineTo(-11,18);x.lineTo(-6,18);x.lineTo(4,5);x.closePath();x.fill();
  x.strokeStyle='#0c121c';x.lineWidth=1.2;x.stroke();
  x.fillStyle='#4fd8ff';x.shadowColor='#4fd8ff';x.shadowBlur=10;x.beginPath();x.ellipse(8,0,4,1.8,0,0,TAU);x.fill();x.shadowBlur=0;
  SPR.ship={c,s:44};
}
const GLOW={};
function glow(rgb){if(GLOW[rgb])return GLOW[rgb];const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle=rg(x,32,32,32,[[0,`rgba(${rgb},1)`],[.2,`rgba(${rgb},.65)`],[.5,`rgba(${rgb},.18)`],[1,`rgba(${rgb},0)`]]);x.fillRect(0,0,64,64);return GLOW[rgb]=c}
function gl(c,rgb,x,y,r,a){c.globalAlpha=a;c.drawImage(glow(rgb),x-r,y-r,r*2,r*2)}

// ===================== state =====================
const G={L:1,paths:[],enemies:[],allies:[],fx:[],parts:[],nums:[],spawned:0,kills:0,leaked:0,hp:25,maxhp:25,eAcc:0,aAcc:{},cds:[0,0,0],state:'demo',t:0,lay:null,boss:null,bossDone:false,hitFlash:0,gateHit:0,earned:0,ammo:5,reload:0,ammoT:0,regT:0};
const E_CAP=1300,A_CAP=800;
let seedN=0;
const ETYPES={
  swarm:{r:5,hp:1,dmg:1,spd:[21,25],m:1,bty:1,leak:1},
  runner:{r:3.8,hp:.45,dmg:.6,spd:[38,44],m:.6,bty:.8,leak:1},
  brute:{r:8,hp:9,dmg:3,spd:[15,17],m:6,bty:6,leak:3},
  boss:{r:15,hp:160,dmg:9,spd:[10,11],m:60,bty:80,leak:10},
};
const ECOL={swarm:'214,90,166',runner:'190,255,90',brute:'255,140,70',boss:'255,90,200'};

function startLevel(demo){
  G.L=S.level;G.lay=LAYOUTS[(G.L-1)%LAYOUTS.length];
  G.paths=G.lay.paths.map(buildPath);
  Object.assign(G,{enemies:[],allies:[],fx:[],parts:[],nums:[],spawned:0,kills:0,leaked:0,maxhp:maxHp(),eAcc:0,aAcc:{},cds:[2,4,6],state:demo?'demo':'play',t:0,boss:null,bossDone:false,hitFlash:0,gateHit:0,earned:0,ammo:railClip(),reload:0,ammoT:0,regT:0});
  G.hp=G.maxhp;G.bossLvl=isBoss(G.L);G.base=total(G.L);G.total=G.base+(G.bossLvl?1:0);G.eRate=G.base/(55+5*G.L);
  bgDirty=true;clearDecals();camReset();
  if(!demo){banner(G.bossLvl?'WARNING · BOSS SECTOR':'SECTOR '+G.L,G.bossLvl?'SECTOR '+G.L:G.lay.name.toUpperCase(),G.bossLvl?'BROOD TITAN INBOUND':fmt(G.total)+' HOSTILES',G.bossLvl);sfx(G.bossLvl?'boss':'deploy')}
  setMusic(demo?'title':'battle');
  $('boss').classList.remove('on');
  renderPanel();
}
function spawnEnemy(type){
  const T=ETYPES[type],p=pick(G.paths),i=p.top,w=Math.max(0,p.ws[i]/2-T.r-2),o=type==='boss'?0:rnd(-w,w);
  const hp=eHp(G.L)*T.hp;
  const e={x:p.xs[i]+p.nx[i]*o,y:p.ys[i]+p.ny[i]*o-rnd(0,10),r:T.r,hp,mhp:hp,dmg:eDmg(G.L)*T.dmg,cd:type==='boss'?1.1:.8,atk:rnd(0,.8),spd:rnd(T.spd[0],T.spd[1]),m:T.m,path:p,si:i,dir:1,type,kb:0,team:0,px:0,py:0,tgt:null,td:0,dead:false,flash:0,seed:seedN++%97,mv:true,lg:0,lx:0,ly:0};
  G.enemies.push(e);
  if(type==='boss'){G.boss=e;$('boss').classList.add('on');banner('WARNING','BROOD TITAN','DESTROY IT BEFORE IT BREACHES',true);sfx('boss');setMusic('boss');shake=10}
  else G.spawned++;
}
function spawnAlly(id){
  const d=UNITS[id],p=pick(G.paths),i=p.bot,w=Math.max(0,p.ws[i]/2-6),o=rnd(-w,w),hp=unitHp(id);
  G.allies.push({x:p.xs[i]+p.nx[i]*o,y:p.ys[i]+p.ny[i]*o+rnd(0,8),r:d.r,hp,mhp:hp,dmg:unitDmg(id),cd:d.cd,atk:rnd(0,.3),spd:d.spd*rnd(.92,1.08),m:d.m,range:d.range,path:p,si:i,dir:-1,kind:id,kb:0,team:1,px:0,py:0,tgt:null,td:0,dead:false,seed:seedN++%97,mv:true,lg:0,lx:0,ly:0,flash:0});
}
function hurt(e,d){
  if(e.dead)return 0;const dealt=Math.min(e.hp,d);e.hp-=d;e.flash=.07;
  if(e.hp<=0){e.dead=true;G.kills++;const v=bounty(G.L)*ETYPES[e.type].bty;if(G.state==='play'){S.money+=v;G.earned+=v;stat('kills')}
    splat(e.x,e.y,e.r,ECOL[e.type]);
    if(e.type==='boss'){G.boss=null;G.bossDone=true;$('boss').classList.remove('on');if(G.state==='play')stat('bosses');boom(e.x,e.y,60,0,'255,120,200',true);for(let k=0;k<8;k++)setTimeout(()=>{if(G.state==='play')boom(e.x+rnd(-30,30),e.y+rnd(-30,30),26,0,'255,180,90')},k*90);banner('','BOSS DOWN','+'+fmt(v)+' CREDITS');sfx('bigboom');setMusic('battle');shake=14}
    else if(e.type==='brute'){puff(e.x,e.y,ECOL.brute,8,60);sfx('coin')}
  }
  return dealt;
}
function puff(x,y,rgb,n,sp){if(G.parts.length>(S.hq?900:300))return;for(let k=0;k<n;k++){const a=Math.random()*TAU,s=rnd(10,sp||40);G.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t:rnd(.25,.55),T:.55,c:rgb,r:rnd(.8,2),add:false})}}
function sparks(x,y,rgb,n,sp){if(G.parts.length>(S.hq?900:300))return;for(let k=0;k<n;k++){const a=Math.random()*TAU,s=rnd(30,sp||120);G.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t:rnd(.15,.45),T:.45,c:rgb,r:rnd(2,4),add:true})}}
function num(x,y,v,col,big){if(G.nums.length>50||v<1)return;G.nums.push({x:x+rnd(-4,4),y,t:0,v:fmt(v),c:col||'#ffe3a8',big})}

// ===================== decals =====================
const DK=1.5,decal=document.createElement('canvas');decal.width=W*DK;decal.height=H*DK;const dctx=decal.getContext('2d');dctx.scale(DK,DK);
function clearDecals(){dctx.clearRect(0,0,W,H)}
function splat(x,y,r,rgb){puff(x,y,rgb,2,35);if(!S.hq||G.state==='demo'&&Math.random()<.5)return;dctx.fillStyle=`rgba(${rgb},.22)`;dctx.beginPath();for(let k=0;k<3;k++){const a=rnd(0,TAU),d=rnd(0,r*.8);dctx.moveTo(x+Math.cos(a)*d+r*.5,y+Math.sin(a)*d);dctx.arc(x+Math.cos(a)*d,y+Math.sin(a)*d,rnd(r*.3,r*.6),0,TAU)}dctx.fill()}
function scorch(x,y,r){if(!S.hq)return;dctx.fillStyle=rg(dctx,x,y,r,[[0,'rgba(10,6,4,.55)'],[.6,'rgba(20,10,6,.25)'],[1,'rgba(0,0,0,0)']]);dctx.fillRect(x-r,y-r,r*2,r*2)}
let decT=0;function fadeDecals(dt){decT+=dt;if(decT>.6){decT=0;dctx.save();dctx.globalCompositeOperation='destination-out';dctx.fillStyle='rgba(0,0,0,.05)';dctx.fillRect(0,0,W,H);dctx.restore()}}

// ===================== spatial grid =====================
const CS=20,GX0=-40,GY0=-80,GC=Math.ceil((W+80)/CS),GR=Math.ceil((H+200)/CS);
const head=new Int32Array(GC*GR);let nxt=new Int32Array(4096),ALL=[];
const cx_=x=>{const c=((x-GX0)/CS)|0;return c<0?0:c>=GC?GC-1:c},cy_=y=>{const c=((y-GY0)/CS)|0;return c<0?0:c>=GR?GR-1:c};
function buildGrid(){ALL=G.enemies.concat(G.allies);if(nxt.length<ALL.length)nxt=new Int32Array(ALL.length*2);head.fill(-1);for(let i=0;i<ALL.length;i++){const u=ALL[i],c=cy_(u.y)*GC+cx_(u.x);nxt[i]=head[c];head[c]=i}}
function near(x,y,r,team,fn){const x0=cx_(x-r),x1=cx_(x+r),y0=cy_(y-r),y1=cy_(y+r),r2=r*r;
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++)for(let j=head[cy*GC+cx];j!==-1;j=nxt[j]){const u=ALL[j];if(u.dead||(team>=0&&u.team!==team))continue;const dx=u.x-x,dy=u.y-y,d2=dx*dx+dy*dy;if(d2<=r2+u.r*u.r)fn(u,d2)}}
function frontEnemy(){let best=null,bs=-1;const es=G.enemies,n=es.length,st=Math.max(1,(n/200)|0);for(let i=0;i<n;i+=st){const e=es[i];if(e.dead||e.y<10)continue;const s=e.si/e.path.n;if(s>bs){bs=s;best=e}}if(G.boss&&!G.boss.dead&&G.boss.y>10&&Math.random()<.5)return G.boss;return best}
function frontPool(){const es=G.enemies.filter(e=>!e.dead&&e.y>10);es.sort((a,b)=>b.si/b.path.n-a.si/a.path.n);return es.slice(0,Math.max(12,(es.length*.35)|0))}
function randomFront(k){const pool=frontPool(),out=[];for(let i=0;i<k&&pool.length;i++)out.push(pick(pool));return out}

// ===================== simulation =====================
function track(u){const p=u.path;let b=u.si,bd=1e9;const a0=Math.max(0,u.si-4),a1=Math.min(p.n-1,u.si+4);for(let k=a0;k<=a1;k++){const dx=u.x-p.xs[k],dy=u.y-p.ys[k],d=dx*dx+dy*dy;if(d<bd){bd=d;b=k}}u.si=b}
function step(dt){
  G.t+=dt;const live=G.state==='play'||G.state==='demo';
  if(live){
    G.eAcc+=G.eRate*dt;
    const lim=G.state==='demo'?1e9:G.base;
    while(G.eAcc>=1&&G.spawned<lim&&G.enemies.length<E_CAP){const r=Math.random();spawnEnemy(G.L>=3&&r<.04?'brute':G.L>=4&&r<.13?'runner':'swarm');G.eAcc--}
    if(G.eAcc>3)G.eAcc=3;
    if(G.bossLvl&&!G.boss&&!G.bossDone&&G.state==='play'&&G.spawned>=G.base*.5)spawnEnemy('boss');
    for(const id of UNIT_IDS){if(!S.units[id].on)continue;G.aAcc[id]=(G.aAcc[id]||0)+unitRate(id,S.units[id].lvl)*dt;while(G.aAcc[id]>=1&&G.allies.length<A_CAP){spawnAlly(id);G.aAcc[id]--}if(G.aAcc[id]>2)G.aAcc[id]=2}
  }
  // railgun ammo
  if(G.reload>0){G.reload-=dt;if(G.reload<=0){G.reload=0;G.ammo=railClip();sfx('reload')}}
  else if(G.ammo<railClip()){G.ammoT+=dt;if(G.ammoT>railReload()*.6){G.ammoT=0;G.ammo++}}
  // aegis regeneration
  if(S.aeg.regen>0&&G.state==='play'&&G.hp<G.maxhp){G.regT+=dt;if(G.regT>=24-2*S.aeg.regen){G.regT=0;G.hp++}}
  buildGrid();
  const N=ALL.length;
  for(let i=0;i<N;i++){const u=ALL[i];u.px=0;u.py=0;u.tgt=null;u.td=1e9;u.rt=null}
  for(let i=0;i<N;i++){
    const a=ALL[i],cx=cx_(a.x),cy=cy_(a.y),big=a.r>9?2:1;
    for(let yy=cy-big;yy<=cy+big;yy++){if(yy<0||yy>=GR)continue;for(let xx=cx-big;xx<=cx+big;xx++){if(xx<0||xx>=GC)continue;
      for(let j=head[yy*GC+xx];j!==-1;j=nxt[j]){
        if(j===i)continue;const b=ALL[j];
        if(big===1){if(j<i||b.r>9)continue}else if(b.r>9&&j<i)continue;
        const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy,rs=a.r+b.r;
        if(a.team!==b.team){const er=rs+2.5;if(d2<er*er){if(d2<a.td){a.td=d2;a.tgt=b}if(d2<b.td){b.td=d2;b.tgt=a}}}
        if(d2<rs*rs){const d=Math.sqrt(d2)||.01,ov=(rs-d)*.5/d,wa=b.m/(a.m+b.m),wb=1-wa,ox=dx*ov,oy=dy*ov;a.px-=ox*wa*2;a.py-=oy*wa*2;b.px+=ox*wb*2;b.py+=oy*wb*2}
      }}}
  }
  for(const u of G.allies){if(!u.range||u.tgt)continue;let best=null,bd=1e9;near(u.x,u.y,u.range,0,(e,d2)=>{if(d2<bd){bd=d2;best=e}});u.rt=best}
  for(let i=0;i<N;i++){
    const u=ALL[i];if(u.dead)continue;
    u.atk-=dt;if(u.flash>0)u.flash-=dt;if(u.lg>0)u.lg-=dt;
    const p=u.path;track(u);const k=u.si;
    let vx=0,vy=0,eng=!!u.tgt;
    if(u.kb>0){u.kb-=dt;vx=-p.tx[k]*75;vy=-p.ty[k]*75;eng=false}
    else{
      if(u.tgt&&u.atk<=0){u.atk=u.cd;const t=u.tgt,dx=t.x-u.x,dy=t.y-u.y,dd=Math.hypot(dx,dy)||1;u.lg=.12;u.lx=dx/dd;u.ly=dy/dd;
        if(u.team===1){hurt(t,u.dmg);if(S.hq&&Math.random()<.25)sparks(u.x+dx*.5,u.y+dy*.5,u.kind==='knight'?'255,200,90':'120,230,255',1,60)}
        else if(u.type==='boss'){near(u.x,u.y,u.r+8,1,a=>{a.hp-=u.dmg;if(a.hp<=0&&!a.dead){a.dead=true;puff(a.x,a.y,'200,220,240',3,50)}});sparks(u.x+u.lx*u.r,u.y+u.ly*u.r,'255,90,200',4,90);shake=Math.max(shake,2)}
        else{t.hp-=u.dmg;t.flash=.06;if(t.hp<=0&&!t.dead){t.dead=true;puff(t.x,t.y,'190,215,240',3,45);if(S.hq&&Math.random()<.3)sparks(t.x,t.y,'120,230,255',2,70)}}}
      if(!eng&&u.rt&&!u.rt.dead){eng=true;if(u.atk<=0){u.atk=u.cd;G.fx.push(bolt(u.x,u.y-u.r,u.rt,u.dmg));if(onScreen(u.x,u.y))sfx('laser')}}
      if(!eng){vx=p.tx[k]*u.dir*u.spd;vy=p.ty[k]*u.dir*u.spd}
    }
    u.mv=!eng;
    let mx=vx*dt+u.px,my=vy*dt+u.py;const ml=Math.hypot(mx,my),cap=3;if(ml>cap){mx*=cap/ml;my*=cap/ml}
    u.x+=mx;u.y+=my;
    const cxp=p.xs[k],cyp=p.ys[k],lat=(u.x-cxp)*p.nx[k]+(u.y-cyp)*p.ny[k],lm=Math.max(0,p.ws[k]/2-u.r);
    if(lat>lm){u.x-=p.nx[k]*(lat-lm);u.y-=p.ny[k]*(lat-lm)}else if(lat<-lm){u.x-=p.nx[k]*(lat+lm);u.y-=p.ny[k]*(lat+lm)}
    if(u.team===0){if(u.y>H+6||u.si>=p.n-2){u.dead=true;G.leaked++;if(u.type==='boss'){G.boss=null;G.bossDone=true;$('boss').classList.remove('on');setMusic('battle')}
        if(G.state==='play'){G.hp=Math.max(0,G.hp-ETYPES[u.type].leak);shake=Math.max(shake,u.type==='boss'?16:6);G.hitFlash=.5;G.gateHit=.5;sfx('alarm');const sh=$('shield');sh.classList.remove('hit');void sh.offsetWidth;sh.classList.add('hit')}}}
    else if(u.y<-20||u.si<=1)u.dead=true;
  }
  G.fx=G.fx.filter(f=>f.u(dt));
  for(const q of G.parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.92;q.vy*=.92;q.t-=dt}
  G.parts=G.parts.filter(q=>q.t>0);
  for(const n of G.nums){n.t+=dt;n.y-=dt*22}G.nums=G.nums.filter(n=>n.t<.9);
  G.enemies=G.enemies.filter(e=>!e.dead);G.allies=G.allies.filter(a=>!a.dead);
  if(G.hitFlash>0)G.hitFlash-=dt;if(G.gateHit>0)G.gateHit-=dt;
  fadeDecals(dt);
  for(let s=0;s<3;s++){if(G.cds[s]>0)G.cds[s]-=dt;else if((S.auto||G.state==='demo')&&S.eq[s]&&live)cast(s)}
  if(G.state==='play'){
    if(G.hp<=0){G.state='lost';sfx('lose');setTimeout(showEnd,900)}
    else if(G.kills+G.leaked>=G.total&&G.enemies.length===0&&(!G.bossLvl||G.bossDone)){G.state='won';sfx('win');setTimeout(showEnd,900)}
  }
}

// ===================== skills & railgun =====================
const skDmg=(base,id)=>base*skMul(Math.max(1,S.skills[id].lvl))*Math.pow(eHp(G.L)/8,.9);
function cast(slot){
  const id=S.eq[slot];if(!id||G.cds[slot]>0||!(G.state==='play'||G.state==='demo'))return false;
  const f=frontEnemy();if(!f)return false;
  G.cds[slot]=SKILLS[id].cd;CAST[id](f);return true;
}
function fireRail(x,y){
  if(G.state!=='play')return;
  if(G.reload>0||G.ammo<=0){sfx('empty');return}
  G.ammo--;G.ammoT=0;stat('shots');sfx('rail');
  const r=railR(),d=40*Math.pow(1.3,S.cmd.rd)*Math.pow(eHp(G.L)/8,.9);let t=0,hit=false;
  G.fx.push({u(dt){t+=dt;if(!hit&&t>=.08){hit=true;boom(x,y,r,d,'140,230,255')}return t<.35},
    d(c){if(t<.08){c.strokeStyle='rgba(140,230,255,.9)';c.lineWidth=1.5;c.beginPath();c.arc(x,y,r*(1.5-t/.08*.5),0,TAU);c.stroke()}},
    g(c){const a=1-t/.35,top=cam.y-ch/2/cam.z-20;c.globalAlpha=a;c.fillStyle='rgba(120,220,255,.35)';c.fillRect(x-6,top,12,y-top);c.fillStyle='rgba(235,250,255,.95)';c.fillRect(x-1.6,top,3.2,y-top);gl(c,'140,230,255',x,y,r*1.4,a)}});
  if(G.ammo<=0){G.reload=railReload()}
}
function boom(x,y,r,d,rgb,big){let sum=0;if(d>0)near(x,y,r,0,e=>{sum+=hurt(e,d)});if(sum>0)num(x,y-6,sum,'#ffe3a8',sum>d*3);
  G.fx.push(blast(x,y,r,rgb||'255,170,70'));sparks(x,y,rgb||'255,190,90',S.hq?6:2,r*5);scorch(x,y,r*.9);if(onScreen(x,y))sfx(big?'bigboom':'boom');shake=Math.max(shake,big?10:2.5)}
function blast(x,y,r,rgb){let t=0;const T=.45;return{u(dt){t+=dt;return t<T},
  d(c){const k=t/T;c.globalAlpha=(1-k)*.8;c.strokeStyle=`rgba(${rgb},1)`;c.lineWidth=2.5*(1-k);c.beginPath();c.arc(x,y,r*(.3+k*1.1),0,TAU);c.stroke();c.globalAlpha=1},
  g(c){const k=t/T;gl(c,rgb,x,y,r*(1.1+k*.8),1-k);gl(c,'255,250,230',x,y,r*.7*(1-k),1-k)}}}
function bolt(x,y,e,dm){let tx=e.x,ty=e.y,t=0;const d=Math.hypot(tx-x,ty-y),T=Math.max(.05,d/420);return{u(dt){t+=dt;if(!e.dead){tx=e.x;ty=e.y}if(t>=T){hurt(e,dm);return false}return true},
  d(){},g(c){const k=Math.min(1,t/T),ax=x+(tx-x)*k,ay=y+(ty-y)*k,l=Math.hypot(tx-x,ty-y)||1;c.globalAlpha=1;c.strokeStyle='rgba(93,255,180,.9)';c.lineWidth=1.6;c.beginPath();c.moveTo(ax,ay);c.lineTo(ax-(tx-x)/l*8,ay-(ty-y)/l*8);c.stroke();gl(c,'93,255,180',ax,ay,5,.7)}}}
function jag(pts){const o=[];for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1];for(let k=0;k<4;k++){const t=k/4;o.push([a[0]+(b[0]-a[0])*t+(k?rnd(-6,6):0),a[1]+(b[1]-a[1])*t+(k?rnd(-6,6):0)])}}o.push(pts[pts.length-1]);return o}
function poly(c,pts){c.beginPath();pts.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]))}
const CAST={
  airstrike(f){
    sfx('jet');const dir=Math.random()<.5?1:-1,y=clamp(f.y-20,20,H-40),dmg=skDmg(40,'airstrike');let x=dir>0?f.x-260:f.x+260;const end=dir>0?f.x+260:f.x-260;let drop=0;const bombs=[];
    G.fx.push({u(dt){x+=dir*320*dt;drop-=dt;if(drop<=0&&x>f.x-140&&x<f.x+140){drop=.06;bombs.push({x,y,ty:y+rnd(6,50),t:0})}
        for(const b of bombs){b.t+=dt;b.y+=(b.ty-b.y)*Math.min(1,dt*7);if(b.t>.32&&!b.done){b.done=1;boom(b.x,b.ty,22,dmg,'90,200,255')}}
        return(dir>0?x<end:x>end)||bombs.some(b=>!b.done)},
      d(c){c.globalAlpha=.35;c.fillStyle='#000';c.beginPath();c.ellipse(x-dir*6,y+34,20,6,0,0,TAU);c.fill();c.globalAlpha=1;
        c.save();c.translate(x,y);c.scale(dir,1);c.drawImage(SPR.ship.c,-22,-22,44,44);c.restore()},
      g(c){gl(c,'90,200,255',x-dir*22,y,14,.9);gl(c,'90,200,255',x-dir*22,y-7,7,.7);gl(c,'90,200,255',x-dir*22,y+7,7,.7);for(const b of bombs)if(!b.done)gl(c,'120,220,255',b.x,b.y,6,1)}});
  },
  meteor(){
    const dmg=skDmg(55,'meteor'),ts=randomFront(12).map((e,i)=>({x:e.x+rnd(-8,8),y:e.y+rnd(-8,8),t:-i*.13}));
    G.fx.push({u(dt){let alive=false;for(const m of ts){m.t+=dt;if(m.t<.55)alive=true;else if(!m.done){m.done=1;boom(m.x,m.y,25,dmg,'255,120,60');if(onScreen(m.x,m.y))sfx('beam')}if(m.done&&m.t<.75)alive=true}return alive},
      d(c){for(const m of ts){if(m.t<0||m.t>.55)continue;const k=m.t/.55;c.strokeStyle=`rgba(255,80,80,${.4+.5*k})`;c.lineWidth=1.2;c.beginPath();c.arc(m.x,m.y,25*(1.4-k*.4),0,TAU);c.stroke();c.beginPath();c.moveTo(m.x-6,m.y);c.lineTo(m.x+6,m.y);c.moveTo(m.x,m.y-6);c.lineTo(m.x,m.y+6);c.stroke()}},
      g(c){for(const m of ts){if(m.t<.4||m.t>.75)continue;const k=m.t<.55?(m.t-.4)/.15:1-(m.t-.55)/.2,top=m.y-400;c.globalAlpha=k;c.fillStyle='rgba(255,160,90,.35)';c.fillRect(m.x-7,top,14,m.y-top);c.fillStyle='rgba(255,240,210,.9)';c.fillRect(m.x-2,top,4,m.y-top);gl(c,'255,140,70',m.x,m.y,18,k)}}});
  },
  gale(f){
    sfx('wave');const cx=f.x,cy=f.y,R=120,dmg=skDmg(8,'gale');let t=0;
    near(cx,cy,R,0,e=>{e.kb=e.type==='boss'?.4:1.1;hurt(e,dmg)});shake=Math.max(shake,5);
    G.fx.push({u(dt){t+=dt;return t<.7},d(){},g(c){const k=t/.7;c.globalAlpha=1-k;c.strokeStyle='rgba(120,220,255,.9)';c.lineWidth=6*(1-k)+1;c.beginPath();c.arc(cx,cy,R*k*1.1,0,TAU);c.stroke();c.lineWidth=2;c.beginPath();c.arc(cx,cy,R*k*.8,0,TAU);c.stroke();gl(c,'120,220,255',cx,cy,R*.6*(1-k),.8*(1-k))}});
  },
  lightning(){
    const dmg=skDmg(45,'lightning'),bolts=[];let next=0,count=0;
    G.fx.push({u(dt){next-=dt;if(next<=0&&count<6){next=.15;count++;const s=randomFront(1)[0];if(s){if(onScreen(s.x,s.y))sfx('zap');const chain=[s];let cur=s;for(let k=0;k<6;k++){let nb=null,bd=1e9;near(cur.x,cur.y,45,0,(e,d2)=>{if(!chain.includes(e)&&d2<bd){bd=d2;nb=e}});if(!nb)break;chain.push(nb);cur=nb}
          const pts=[[s.x+rnd(-30,30),s.y-260]].concat(chain.map(e=>[e.x,e.y]));let sum=0;chain.forEach(e=>{sum+=hurt(e,dmg)});num(s.x,s.y-8,sum,'#bdf0ff');bolts.push({pts:jag(pts),t:0,hit:chain.map(e=>[e.x,e.y])})}}
        for(const b of bolts)b.t+=dt;return count<6||bolts.some(b=>b.t<.25)},
      d(){},g(c){for(const b of bolts){if(b.t>.25)continue;const a=1-b.t/.25;c.globalAlpha=a*.35;c.strokeStyle='rgb(90,190,255)';c.lineWidth=8;poly(c,b.pts);c.stroke();c.globalAlpha=a;c.lineWidth=3;c.strokeStyle='rgb(150,225,255)';c.stroke();c.lineWidth=1.2;c.strokeStyle='#fff';c.stroke();for(const h of b.hit)gl(c,'150,225,255',h[0],h[1],10,a)}}});
  },
  missile(f){
    const dmg=skDmg(60,'missile'),sy=Math.min(H+20,f.y+360),ms=randomFront(16).map((e,i)=>({e,x:f.x+rnd(-140,140),y:sy,vx:rnd(-90,90),vy:-180,t:-i*.07,tx:e.x,ty:e.y,trail:[]}));
    G.fx.push({u(dt){let alive=false;for(const m of ms){if(m.done)continue;alive=true;m.t+=dt;if(m.t<0)continue;if(!m.l){m.l=1;sfx('launch')}if(!m.e.dead){m.tx=m.e.x;m.ty=m.e.y}
        const dx=m.tx-m.x,dy=m.ty-m.y,d=Math.hypot(dx,dy)||1;m.vx+=(dx/d*430-m.vx)*Math.min(1,dt*4);m.vy+=(dy/d*430-m.vy)*Math.min(1,dt*4);m.x+=m.vx*dt;m.y+=m.vy*dt;
        m.trail.push([m.x,m.y]);if(m.trail.length>12)m.trail.shift();if(d<8||m.t>3){m.done=1;boom(m.x,m.y,22,dmg,'255,150,60')}}return alive},
      d(c){for(const m of ms){if(m.done||m.t<0)continue;c.strokeStyle='rgba(200,210,225,.3)';c.lineWidth=3;poly(c,m.trail);c.stroke();const a=Math.atan2(m.vy,m.vx);c.save();c.translate(m.x,m.y);c.rotate(a);c.fillStyle='#d9e2ee';c.fillRect(-5,-1.6,9,3.2);c.fillStyle='#ff5a3a';c.fillRect(3,-1.6,2.5,3.2);c.restore()}},
      g(c){for(const m of ms){if(m.done||m.t<0)continue;const l=Math.hypot(m.vx,m.vy)||1;gl(c,'255,170,70',m.x-m.vx/l*6,m.y-m.vy/l*6,7,1)}}});
  },
  tornado(f){
    sfx('well');const p=f.path,dmg=skDmg(10,'tornado');let si=f.si,x=f.x,y=f.y,t=0,tick=0,rot=0;const motes=Array.from({length:24},()=>({a:rnd(0,TAU),d:rnd(8,40),s:rnd(2,5)}));
    G.fx.push({u(dt){t+=dt;rot+=dt*5;si=Math.max(p.top,si-dt*8);const k=si|0;x+=(p.xs[k]-x)*dt*2;y+=(p.ys[k]-y)*dt*2;tick-=dt;
        for(const m of motes){m.a+=dt*m.s;m.d-=dt*14;if(m.d<4)m.d=40}
        if(tick<=0){tick=.2;let sum=0;near(x,y,38,0,e=>{sum+=hurt(e,dmg);if(e.type!=='boss'){e.kb=Math.max(e.kb,.25);e.x+=(x-e.x)*.18;e.y+=(y-e.y)*.18}});if(sum>0&&Math.random()<.4)num(x,y-20,sum,'#e2c8ff')}return t<6},
      d(c){const a=t<.3?t/.3:t>5.6?(6-t)/.4:1;c.globalAlpha=a*.9;c.fillStyle=rg(c,x,y,30,[[0,'rgba(0,0,0,1)'],[.45,'rgba(20,0,40,.8)'],[1,'rgba(40,0,80,0)']]);c.beginPath();c.arc(x,y,30,0,TAU);c.fill();c.globalAlpha=1},
      g(c){const a=t<.3?t/.3:t>5.6?(6-t)/.4:1;gl(c,'170,90,255',x,y,48,.5*a);c.globalAlpha=a;c.lineWidth=2;for(let i=0;i<3;i++){c.strokeStyle=i===1?'rgba(255,140,230,.8)':'rgba(180,110,255,.8)';c.beginPath();c.arc(x,y,14+i*9,rot*(i%2?-1:1)+i,rot*(i%2?-1:1)+i+3.4);c.stroke()}
        for(const m of motes)gl(c,'220,170,255',x+Math.cos(m.a)*m.d,y+Math.sin(m.a)*m.d*.8,3,a*.9);gl(c,'255,255,255',x,y,6,a*.6)}});
  },
};

// ===================== camera =====================
const cv=$('cv'),ctx=cv.getContext('2d');
let cw=0,ch=0,dpr=1,bg=null,vig=null,bgDirty=true,shake=0,bgMini=null;
const cam={x:W/2,y:H*.6,z:1,follow:true};
const zMin=()=>Math.min(cw/(W+40),ch/(H+40)),zMax=()=>3.2,zDef=()=>clamp(cw/(W*.52),zMin(),2);
function camClamp(){
  if(!cw||!ch)return;
  cam.z=clamp(cam.z,zMin(),zMax());const vw=cw/cam.z,vh=ch/cam.z;
  cam.x=vw>=W+60?W/2:clamp(cam.x,vw/2-30,W+30-vw/2);
  cam.y=vh>=H+80?H/2:clamp(cam.y,vh/2-60,H+20-vh/2);
}
function camReset(){if(!cw||!ch)return;cam.z=zDef();cam.follow=true;cam.x=W/2;cam.y=H-ch/2/cam.z;camClamp();updFollowBtn()}
function zoomAt(sx,sy,z){const wx=cam.x+(sx-cw/2)/cam.z,wy=cam.y+(sy-ch/2)/cam.z;cam.z=clamp(z,zMin(),zMax());cam.x=wx-(sx-cw/2)/cam.z;cam.y=wy-(sy-ch/2)/cam.z;camClamp()}
function setFollow(on){cam.follow=on;updFollowBtn()}
function updFollowBtn(){const b=$('cFollow');if(b)b.classList.toggle('on',cam.follow)}
let camTx=W/2,camTy=H*.7,camRT=0;
function camUpdate(dt){
  if(!cam.follow)return;
  camRT-=dt;if(camRT<=0){camRT=.4;const f=frontEnemy();const vh=ch/cam.z;
    if(f){camTx=f.x;camTy=f.y+vh*.12}else{camTx=W/2;camTy=H-vh/2}}
  const k=Math.min(1,dt*1.6);cam.x+=(camTx-cam.x)*k;cam.y+=(camTy-cam.y)*k;camClamp();
}
function onScreen(x,y){const vw=cw/cam.z/2+30,vh=ch/cam.z/2+30;return Math.abs(x-cam.x)<vw&&Math.abs(y-cam.y)<vh}
function toWorld(sx,sy){return[cam.x+(sx-cw/2)/cam.z,cam.y+(sy-ch/2)/cam.z]}

// ===================== rendering =====================
const BGK=2;
function resize(){const r=$('stage').getBoundingClientRect();if(r.width<2||r.height<2)return;const first=!cw;dpr=Math.min(2,window.devicePixelRatio||1);cw=r.width;ch=r.height;cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr);
  vig=document.createElement('canvas');vig.width=cv.width;vig.height=cv.height;const v=vig.getContext('2d');const R=Math.hypot(vig.width,vig.height)/2;v.fillStyle=rg(v,vig.width/2,vig.height*.55,R,[[0,'rgba(0,0,0,0)'],[.6,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,.6)']]);v.fillRect(0,0,vig.width,vig.height);
  if(first)camReset();else camClamp()}
function strokePath(c,p,extra,col,stp){c.strokeStyle=col;c.lineCap='round';c.lineJoin='round';const s=stp||1;for(let i=0;i<p.n-1;i+=s){const j=Math.min(p.n-1,i+s);c.lineWidth=Math.max(1,p.ws[i]+extra);c.beginPath();c.moveTo(p.xs[i],p.ys[i]);c.lineTo(p.xs[j],p.ys[j]);c.stroke()}}
function drawBg(){
  bg=bg||document.createElement('canvas');bg.width=W*BGK;bg.height=H*BGK;const c=bg.getContext('2d');c.setTransform(BGK,0,0,BGK,0,0);
  let seed=G.L*977+13;const r=()=>((seed=(seed*16807)%2147483647)/2147483647);
  c.fillStyle=rg(c,W/2,H*.7,H,[[0,'#151c28'],[1,'#07090f']]);c.fillRect(0,0,W,H);
  for(let i=0;i<1100;i++){const x=r()*W,y=r()*H,s=2+r()*18,l=r();c.fillStyle=l<.5?`rgba(120,150,190,${.025+r()*.04})`:`rgba(0,0,0,${.15+r()*.2})`;c.beginPath();const k=5+((r()*3)|0);for(let j=0;j<k;j++){const a=j/k*TAU,d=s*(.6+r()*.5);j?c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d):c.moveTo(x+Math.cos(a)*d,y+Math.sin(a)*d)}c.closePath();c.fill()}
  c.lineCap='round';
  for(let i=0;i<26;i++){let x=r()*W,y=r()*H;c.beginPath();c.moveTo(x,y);for(let j=0;j<7;j++){x+=(r()-.5)*48;y+=(r()-.5)*48;c.lineTo(x,y)}const col=r()<.6?'79,216,255':'180,107,255';c.strokeStyle=`rgba(${col},.08)`;c.lineWidth=5;c.stroke();c.strokeStyle=`rgba(${col},.45)`;c.lineWidth=1;c.stroke()}
  for(let i=0;i<40;i++){const x=r()*W,y=r()*H,col=r()<.6?'79,216,255':'180,107,255';c.globalCompositeOperation='lighter';gl(c,col,x,y,6+r()*12,.25);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.fillStyle=`rgba(${col},.85)`;c.beginPath();c.moveTo(x,y-4);c.lineTo(x+2,y);c.lineTo(x,y+3);c.lineTo(x-2,y);c.fill()}
  // derelict outposts on the plateau
  for(let i=0;i<10;i++){const x=r()*W,y=r()*H,s=8+r()*10;c.fillStyle='rgba(30,40,56,.9)';c.fillRect(x-s/2,y-s/2,s,s);c.strokeStyle='rgba(79,216,255,.25)';c.lineWidth=1;c.strokeRect(x-s/2,y-s/2,s,s);c.fillStyle='rgba(255,90,120,.8)';c.fillRect(x-1,y-1,2,2)}
  for(const p of G.paths)strokePath(c,p,30,'rgba(0,0,0,.55)',2);
  for(const p of G.paths)strokePath(c,p,16,'#05070b',2);
  for(const p of G.paths)strokePath(c,p,8,'#2a3546',2);
  for(const p of G.paths)strokePath(c,p,3,'#121926',2);
  const fl=document.createElement('canvas');fl.width=bg.width;fl.height=bg.height;const f=fl.getContext('2d');f.setTransform(BGK,0,0,BGK,0,0);
  for(const p of G.paths)strokePath(f,p,0,'#1a2130',1);
  for(const p of G.paths){f.globalAlpha=.6;strokePath(f,p,-14,'#202a3b',2);f.globalAlpha=1}
  f.globalCompositeOperation='source-atop';
  for(let i=0;i<1600;i++){f.fillStyle=`rgba(${r()<.5?'150,170,200':'0,0,0'},${.04+r()*.06})`;f.beginPath();f.arc(r()*W,r()*H,.6+r()*2.2,0,TAU);f.fill()}
  f.strokeStyle='rgba(79,216,255,.07)';f.lineWidth=.7;const hs=11;
  f.beginPath();for(let row=-1;row<H/(hs*1.5)+2;row++)for(let col=-1;col<W/(hs*1.732)+2;col++){const hx=col*hs*1.732+(row%2?hs*.866:0),hy=row*hs*1.5;for(let k=0;k<6;k++){const a=Math.PI/6+k*Math.PI/3,px=hx+Math.cos(a)*hs,py=hy+Math.sin(a)*hs;k?f.lineTo(px,py):f.moveTo(px,py)}f.closePath()}f.stroke();
  f.globalCompositeOperation='lighter';
  for(const p of G.paths){for(let i=p.bot;i>p.top;i-=14){const t=clamp(p.ys[i]/H,0,1);if(t<.15)continue;for(const s of[-1,1]){const o=s*(p.ws[i]/2+1),x=p.xs[i]+p.nx[i]*o,y=p.ys[i]+p.ny[i]*o,R=34+34*t;gl(f,'40,140,220',x,y,R,.16*t)}}}
  gl(f,'60,170,255',W/2,H+40,W*.6,.35);
  f.globalCompositeOperation='source-over';f.globalAlpha=1;
  c.setTransform(1,0,0,1,0,0);c.drawImage(fl,0,0);c.setTransform(BGK,0,0,BGK,0,0);
  for(const p of G.paths){for(let i=p.bot-6;i>p.top;i-=34){const t=p.ys[i]/H;if(t<.2)continue;for(const s of[-1,1]){const o=s*(p.ws[i]/2+4),x=p.xs[i]+p.nx[i]*o,y=p.ys[i]+p.ny[i]*o;c.globalCompositeOperation='lighter';gl(c,'79,216,255',x,y,9,.55);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.fillStyle='#bff4ff';c.fillRect(x-1,y-1,2,2)}}}
  // the base deck behind the barrier
  c.fillStyle='rgba(20,40,70,.55)';c.fillRect(0,H-12,W,12);
  c.globalAlpha=1;
  bgMini=document.createElement('canvas');bgMini.width=128;bgMini.height=224;bgMini.getContext('2d').drawImage(bg,0,0,128,224);
  bgDirty=false;
}
const motes=Array.from({length:120},()=>({x:rnd(0,W),y:rnd(0,H),v:rnd(4,12),s:rnd(.8,2),c:Math.random()<.7?'79,216,255':'255,170,80',p:rnd(0,TAU)}));
let fogC=null;function fog(){if(fogC)return fogC;fogC=document.createElement('canvas');fogC.width=W;fogC.height=320;const x=fogC.getContext('2d');for(let i=0;i<120;i++){const px=rnd(-30,W+30),py=rnd(0,240),r=rnd(25,75);x.fillStyle=rg(x,px,py,r,[[0,`rgba(${Math.random()<.5?'70,20,90':'20,10,40'},.35)`],[1,'rgba(0,0,0,0)']]);x.fillRect(px-r,py-r,r*2,r*2)}return fogC}
let VX0=0,VX1=W,VY0=0,VY1=H;
function drawList(list,sprOf,t){
  for(const u of list){if(u.x<VX0||u.x>VX1||u.y<VY0||u.y>VY1)continue;const sp=sprOf(u);const fr=u.mv?((t*8+u.seed)|0)&1:0;let x=u.x,y=u.y;if(u.lg>0){const k=u.lg/.12*1.4;x+=u.lx*k;y+=u.ly*k}
    ctx.drawImage(u.flash>0?sp.fl[fr]:sp.f[fr],x-sp.h,y-sp.h,sp.s,sp.s)}
}
function draw(){
  if(!cv.width)return;
  if(bgDirty)drawBg();
  const t=G.t;let sx=0,sy=0;if(shake>0){sx=rnd(-shake,shake)*.6;sy=rnd(-shake,shake)*.6;shake=Math.max(0,shake*.9-.15)}
  const z=cam.z;VX0=cam.x-cw/2/z-30;VX1=cam.x+cw/2/z+30;VY0=cam.y-ch/2/z-30;VY1=cam.y+ch/2/z+30;
  ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='#03050a';ctx.fillRect(0,0,cv.width,cv.height);
  ctx.setTransform(dpr*z,0,0,dpr*z,dpr*(cw/2-cam.x*z+sx),dpr*(ch/2-cam.y*z+sy));
  ctx.drawImage(bg,0,0,W,H);
  if(S.hq)ctx.drawImage(decal,0,0,W,H);
  for(const p of G.paths){const i=p.gate,w=p.ws[i]/2;ctx.fillStyle='rgba(10,30,50,.6)';ctx.fillRect(p.xs[i]-w,p.ys[i]-2,w*2,4)}
  drawList(G.enemies,u=>SPR[u.type],t);
  const grp={warrior:wgrp('warrior'),archer:wgrp('archer'),knight:wgrp('knight')};
  drawList(G.allies,u=>SPR[u.kind][grp[u.kind]],t);
  for(const u of G.enemies)if(u.type==='brute'&&u.hp<u.mhp){ctx.fillStyle='rgba(0,0,0,.7)';ctx.fillRect(u.x-8,u.y-13,16,2.6);ctx.fillStyle='#ff5a7a';ctx.fillRect(u.x-8,u.y-13,16*Math.max(0,u.hp/u.mhp),2.6)}
  for(const u of G.allies)if(u.kind==='knight'&&u.hp<u.mhp){ctx.fillStyle='rgba(0,0,0,.7)';ctx.fillRect(u.x-7,u.y+9,14,2.2);ctx.fillStyle='#4fd8ff';ctx.fillRect(u.x-7,u.y+9,14*Math.max(0,u.hp/u.mhp),2.2)}
  for(const f of G.fx)f.d(ctx);
  for(const q of G.parts)if(!q.add){ctx.globalAlpha=clamp(q.t/q.T*1.6,0,1);ctx.fillStyle=`rgb(${q.c})`;ctx.fillRect(q.x-q.r/2,q.y-q.r/2,q.r,q.r)}
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation='lighter';
  if(S.hq){for(const m of motes){m.y-=m.v*.016;m.x+=Math.sin(t+m.p)*.15;if(m.y<-5){m.y=H+5;m.x=rnd(0,W)}if(m.x>VX0&&m.x<VX1&&m.y>VY0&&m.y<VY1)gl(ctx,m.c,m.x,m.y,m.s*2.5,.35+.25*Math.sin(t*2+m.p))}
    if(G.boss&&!G.boss.dead)gl(ctx,'255,60,160',G.boss.x,G.boss.y,40+Math.sin(t*6)*5,.45)}
  for(const f of G.fx)if(f.g)f.g(ctx);
  for(const q of G.parts)if(q.add)gl(ctx,q.c,q.x,q.y,q.r*(q.t/q.T+.3),clamp(q.t/q.T*1.5,0,1));
  const gh=G.gateHit>0,gc=gh?'255,70,90':'79,216,255',pulse=.6+.25*Math.sin(t*4);
  for(const p of G.paths){const i=p.gate,w=p.ws[i]/2;ctx.globalAlpha=gh?.9:pulse;ctx.fillStyle=`rgba(${gc},.9)`;ctx.fillRect(p.xs[i]-w,p.ys[i]-.8,w*2,1.6);ctx.fillStyle=`rgba(${gc},.18)`;ctx.fillRect(p.xs[i]-w,p.ys[i]-10,w*2,10);for(let k=-w;k<=w;k+=w/3)gl(ctx,gc,p.xs[i]+k,p.ys[i],10,gh?.8:.35)}
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  if(VY0<320){const fc=fog();ctx.globalAlpha=.9;ctx.drawImage(fc,-40+Math.sin(t*.15)*25,-60,W+80,360);ctx.globalAlpha=.6;ctx.drawImage(fc,-40-Math.sin(t*.11)*30,-80,W+80,300);ctx.globalAlpha=1;
    const fg=ctx.createLinearGradient(0,-60,0,220);fg.addColorStop(0,'rgba(3,4,10,.92)');fg.addColorStop(1,'rgba(3,4,10,0)');ctx.fillStyle=fg;ctx.fillRect(-60,-80,W+120,300)}
  ctx.textAlign='center';ctx.lineJoin='round';
  for(const n of G.nums){if(n.x<VX0||n.x>VX1||n.y<VY0||n.y>VY1)continue;const a=n.t<.6?1:1-(n.t-.6)/.3,sc=(n.t<.12?.6+n.t/.12*.6:1.2-Math.min(.2,n.t-.12))/Math.max(.7,Math.sqrt(z));ctx.globalAlpha=a;ctx.font=`900 ${(n.big?14:11)*sc}px Orbitron, sans-serif`;ctx.lineWidth=3/Math.max(.7,z);ctx.strokeStyle='rgba(0,0,0,.85)';ctx.strokeText(n.v,n.x,n.y);ctx.fillStyle=n.c;ctx.fillText(n.v,n.x,n.y)}
  ctx.globalAlpha=1;
  ctx.setTransform(1,0,0,1,0,0);
  if(vig)ctx.drawImage(vig,0,0);
  if(G.hitFlash>0){ctx.globalAlpha=G.hitFlash*.8;ctx.fillStyle=rg(ctx,cv.width/2,cv.height/2,Math.hypot(cv.width,cv.height)/2,[[0,'rgba(255,30,60,0)'],[.55,'rgba(255,30,60,0)'],[1,'rgba(255,30,60,.7)']]);ctx.fillRect(0,0,cv.width,cv.height);ctx.globalAlpha=1}
}

// ===================== minimap =====================
const mini=$('mini'),mctx=mini.getContext('2d');
function drawMini(){
  if(!bgMini)return;const mw=mini.width,mh=mini.height,sx=mw/W,sy=mh/H;
  mctx.globalAlpha=1;mctx.drawImage(bgMini,0,0,mw,mh);mctx.fillStyle='rgba(3,6,12,.25)';mctx.fillRect(0,0,mw,mh);
  mctx.fillStyle='#ff4fa0';const es=G.enemies,st=Math.max(1,(es.length/400)|0);for(let i=0;i<es.length;i+=st){const e=es[i];mctx.fillRect(e.x*sx-1,e.y*sy-1,2,2)}
  mctx.fillStyle='#6fe6ff';const as=G.allies,st2=Math.max(1,(as.length/300)|0);for(let i=0;i<as.length;i+=st2){const a=as[i];mctx.fillRect(a.x*sx-1,a.y*sy-1,2,2)}
  if(G.boss&&!G.boss.dead){mctx.fillStyle='#fff';mctx.beginPath();mctx.arc(G.boss.x*sx,G.boss.y*sy,4,0,TAU);mctx.fill()}
  const vw=cw/cam.z,vh=ch/cam.z;mctx.strokeStyle='rgba(255,255,255,.9)';mctx.lineWidth=1.5;mctx.strokeRect((cam.x-vw/2)*sx,(cam.y-vh/2)*sy,vw*sx,vh*sy);
}
function miniJump(e){const r=mini.getBoundingClientRect();cam.x=(e.clientX-r.left)/r.width*W;cam.y=(e.clientY-r.top)/r.height*H;setFollow(false);camClamp()}
mini.addEventListener('pointerdown',e=>{e.preventDefault();miniJump(e);mini.setPointerCapture(e.pointerId)});
mini.addEventListener('pointermove',e=>{if(e.buttons)miniJump(e)});

// ===================== input =====================
const PT=new Map();let pinch=null,moved=false,downT=0;
function local(e){const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]}
cv.addEventListener('pointerdown',e=>{audioInit();const[x,y]=local(e);cv.setPointerCapture(e.pointerId);PT.set(e.pointerId,{x,y,sx:x,sy:y});
  if(PT.size===1){moved=false;downT=performance.now()}
  if(PT.size===2){const[a,b]=[...PT.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:cam.z,mx:(a.x+b.x)/2,my:(a.y+b.y)/2};moved=true}});
cv.addEventListener('pointermove',e=>{const p=PT.get(e.pointerId);if(!p)return;const[x,y]=local(e);const dx=x-p.x,dy=y-p.y;p.x=x;p.y=y;
  if(PT.size===1){if(!moved&&Math.hypot(x-p.sx,y-p.sy)>8)moved=true;if(moved){cam.x-=dx/cam.z;cam.y-=dy/cam.z;setFollow(false);camClamp()}}
  else if(PT.size===2&&pinch){const[a,b]=[...PT.values()];const d=Math.hypot(a.x-b.x,a.y-b.y)||1,mx=(a.x+b.x)/2,my=(a.y+b.y)/2;cam.x-=(mx-pinch.mx)/cam.z;cam.y-=(my-pinch.my)/cam.z;pinch.mx=mx;pinch.my=my;zoomAt(mx,my,pinch.z*d/pinch.d);setFollow(false)}});
function ptEnd(e){const p=PT.get(e.pointerId);if(!p)return;PT.delete(e.pointerId);if(PT.size<2)pinch=null;
  if(e.type==='pointerup'&&PT.size===0&&!moved&&performance.now()-downT<450){const[wx,wy]=toWorld(p.x,p.y);fireRail(wx,wy)}}
cv.addEventListener('pointerup',ptEnd);cv.addEventListener('pointercancel',ptEnd);
cv.addEventListener('wheel',e=>{e.preventDefault();const[x,y]=local(e);zoomAt(x,y,cam.z*Math.exp(-e.deltaY*.0015));setFollow(false)},{passive:false});
