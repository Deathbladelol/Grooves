'use strict';
// ===================== basics =====================
const TAU=Math.PI*2,W=720,H=1260,KX=.9,KY=.9;
const $=id=>document.getElementById(id);
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[(Math.random()*a.length)|0];
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// ===================== icons =====================
const sv=(p,f)=>`<svg viewBox="0 0 24 24" fill="${f?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON={
  airstrike:sv('<path d="M2 12 9 9l3-6 2 1-1 5h6l2-2h1v10h-1l-2-2h-6l1 5-2 1-3-6z" fill="currentColor"/>'),
  meteor:sv('<path d="M12 2v6M12 16v6M2 12h6M16 12h6"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/>'),
  gale:sv('<circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16"/>'),
  lightning:sv('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',1),
  missile:sv('<path d="M5 19c0-4 3-9.5 9.5-14.5C16 3.4 19.6 3 20.3 3.7s.3 4.3-.8 5.8C14.5 16 9 19 5 19z" fill="currentColor"/><path d="M8.5 11.5 4 12l-2 3.5M12.5 15.5 12 20l-3.5 2"/>'),
  tornado:sv('<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9M19 6a6 6 0 0 0-7-1.5M5 18a6 6 0 0 0 7 1.5M15 12a3 3 0 0 0-3-3M9 12a3 3 0 0 0 3 3"/>'),
  warrior:sv('<path d="M14.5 3.5 20 3l-.5 5.5L9 19l-4-4zM5 15l-2 2 4 4 2-2M13 6l5 5"/>'),
  archer:sv('<path d="M3 15h10l3-3h5v4h-5l-2 2H8l-2 3H4l1-3H3zM8 12V9h3v3"/>'),
  knight:sv('<path d="M7 3h10v5l2 2v7l-3 4H8l-3-4v-7l2-2z"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M7 8h10"/>'),
  credit:sv('<path d="M12 2 21 7v10l-9 5-9-5V7z" fill="currentColor"/><path d="M12 7v10M9 9.5h4.5a1.75 1.75 0 0 1 0 3.5h-3a1.75 1.75 0 0 0 0 3.5H15" stroke="#1d1003" stroke-width="1.8"/>'),
  gem:sv('<path d="M6 3h12l4 6-10 12L2 9z" fill="currentColor"/><path d="M2 9h20M12 21 8 9l4-6 4 6z" stroke="#04060b" stroke-width="1.2" opacity=".5"/>'),
  pause:sv('<path d="M8 5v14M16 5v14"/>'),
  star:sv('<path d="m12 2 3 7 7 .6-5.4 4.6L18 22l-6-3.8L6 22l1.4-7.8L2 9.6 9 9z"/>',1),
  summon:sv('<path d="M12 2 9 9 2 12l7 3 3 7 3-7 7-3-7-3z"/>',1),
  armory:sv('<path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z"/><path d="m9 12 2 2 4-4"/>'),
  arena:sv('<path d="M7 9a5 5 0 0 1 10 0v3a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-1a2 2 0 0 1 2-2zM8 15v5h8v-5M11 9h6"/>'),
  casino:sv('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M16 5v14M5 12h1M11 12h2M18 12h1"/>'),
  missions:sv('<path d="M9 4h10M9 12h10M9 20h10"/><path d="m3 4 1.5 1.5L7 3M3 12l1.5 1.5L7 11M3 20l1.5 1.5L7 19"/>'),
  zin:sv('<circle cx="11" cy="11" r="7"/><path d="m21 21-5-5M11 8v6M8 11h6"/>'),
  zout:sv('<circle cx="11" cy="11" r="7"/><path d="m21 21-5-5M8 11h6"/>'),
  fit:sv('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  follow:sv('<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="8"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>'),
  rail:sv('<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>'),
  skull:sv('<path d="M12 3a8 8 0 0 0-8 8c0 3 1.5 5 3 6v3h10v-3c1.5-1 3-3 3-6a8 8 0 0 0-8-8z" fill="currentColor"/><circle cx="9" cy="11.5" r="2" fill="#120a14" stroke="none"/><circle cx="15" cy="11.5" r="2" fill="#120a14" stroke="none"/><path d="M10 20v-2M14 20v-2" stroke="#120a14"/>'),
  core:sv('<circle cx="12" cy="12" r="3" fill="currentColor"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>'),
  seven:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16v3.6L12.2 21H7.6l7.6-14.2H4z" fill="currentColor"/></svg>',
  ticket:sv('<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>'),
  close:sv('<path d="M6 6l12 12M18 6 6 18"/>'),
};

// ===================== data =====================
const SKILLS={
  airstrike:{name:'Gunship Run',rar:'common',cd:14,desc:'Strafes the front with plasma bombs'},
  meteor:{name:'Orbital Lance',rar:'common',cd:16,desc:'Beams from orbit hit the crowd'},
  gale:{name:'Shockwave',rar:'rare',cd:12,desc:'Blasts the swarm back up the gorge'},
  lightning:{name:'Arc Storm',rar:'rare',cd:15,desc:'Chain lightning jumps between foes'},
  missile:{name:'Missile Swarm',rar:'epic',cd:20,desc:'Sixteen homing warheads'},
  tornado:{name:'Gravity Well',rar:'epic',cd:22,desc:'A singularity crushes everything near'},
};
const SKILL_IDS=Object.keys(SKILLS);
const UNITS={
  warrior:{name:'Trooper',desc:'Energy-blade infantry',ac:'#4fd8ff',unlock:1,cost0:10,rate0:1,rateK:.2,hp:10,dmg:5,cd:.6,spd:42,r:4.4,m:1,range:0,weapon:'Ion Blade',armor:'Trooper Plate'},
  archer:{name:'Ranger',desc:'Plasma rifles at range',ac:'#3dffa2',unlock:3,unlockCost:120,cost0:25,rate0:.45,rateK:.07,hp:6,dmg:4,cd:.85,spd:38,r:4,m:.8,range:62,weapon:'Plasma Rifle',armor:'Scout Weave'},
  knight:{name:'Titan',desc:'Armored siege mech',ac:'#ffb53d',unlock:6,unlockCost:2500,cost0:150,rate0:.22,rateK:.03,hp:70,dmg:9,cd:.8,spd:30,r:6.6,m:4,range:0,weapon:'Siege Cannon',armor:'Titan Hull'},
};
const UNIT_IDS=Object.keys(UNITS);
// big sector maps, drawn on an 800 x 1400 grid and scaled into the world
const LAYOUTS=[
  {name:'Shattered Funnel',paths:[[[400,-40,640],[400,210,600],[400,400,120],[290,540,110],[510,720,110],[400,840,90],[400,960,220],[400,1160,170],[400,1440,320]]]},
  {name:'Twin Rivers',paths:[
    [[170,-40,190],[170,300,160],[300,520,120],[400,640,150],[250,820,115],[250,1000,115],[400,1180,170],[400,1440,280]],
    [[630,-40,190],[630,300,160],[500,520,120],[400,640,150],[550,820,115],[550,1000,115],[400,1180,170],[400,1440,280]]]},
  {name:'Serpent Coil',paths:[[[120,-40,140],[120,300,135],[680,300,135],[680,650,135],[120,650,135],[120,1000,135],[680,1000,135],[680,1170,150],[400,1260,190],[400,1440,240]]]},
  {name:'Trident Rift',paths:[
    [[130,-40,150],[130,350,135],[400,620,160],[400,800,115],[300,950,100],[400,1150,160],[400,1440,260]],
    [[400,-40,170],[400,620,160],[400,800,115],[500,950,100],[400,1150,160],[400,1440,260]],
    [[670,-40,150],[670,350,135],[400,620,160],[400,800,115],[500,950,100],[400,1150,160],[400,1440,260]]]},
  {name:'Needle Crater',paths:[[[400,-40,780],[400,250,740],[400,520,80],[400,700,80],[250,880,230],[550,1080,230],[400,1250,210],[400,1440,280]]]},
];
const TIER_NAMES=['Mk I','Mk II','Mk III','Mk IV','Mk V','Mk VI','Mk VII','Mk VIII','Mk IX','Mk X','Mk XI'];
const OPPONENTS=['Scuttler','Mandible Jack','Spine Hornet','Carapace King','Hive Brawler','Acid Duchess','Void Mauler','The Brood Mother'];

// ===================== save =====================
const KEY='gorgeguard.v1';
function fresh(){return{money:0,gems:150,free:3,level:1,speed:1,auto:false,sound:true,music:true,hq:true,mult:1,best:{},tips:{},
  units:{warrior:{lvl:1,on:true},archer:{lvl:1,on:false},knight:{lvl:1,on:false}},
  skills:{airstrike:{lvl:1,c:0},meteor:{lvl:0,c:0},gale:{lvl:0,c:0},lightning:{lvl:0,c:0},missile:{lvl:0,c:0},tornado:{lvl:0,c:0}},
  eq:['airstrike',null,null],
  gear:{warrior:{w:0,a:0},archer:{w:0,a:0},knight:{w:0,a:0}},
  cmd:{rd:0,rm:0,rr:0,rb:0},aeg:{cap:0,regen:0,bounty:0},
  arena:{tier:1,tickets:3,wins:0},
  stats:{kills:0,bosses:0,shots:0,arenaWins:0,jackpots:0,spins:0,summons:0,upgrades:0,sectors:0},mi:{}}}
const isObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
function merge(def,src){if(!isObj(src))return def;const out={};for(const k in def){const d=def[k],s=src[k];
  if(isObj(d))out[k]=Object.keys(d).length?merge(d,s):(isObj(s)?s:{});
  else if(Array.isArray(d))out[k]=Array.isArray(s)?s:d;
  else out[k]=(s!==undefined&&s!==null&&(typeof s===typeof d||d===null))?s:d}
  return out}
let S=fresh();
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(!isObj(s)||!isObj(s.units))return;S=merge(fresh(),s);
  if(S.eq.length!==3)S.eq=[S.eq[0]||null,S.eq[1]||null,S.eq[2]||null];S.eq=S.eq.map(id=>id&&SKILLS[id]&&S.skills[id].lvl>0?id:null);
  if(![1,10,'max'].includes(S.mult))S.mult=1;if(![1,2,3].includes(S.speed))S.speed=1;S.stats.sectors=Math.max(S.stats.sectors,S.level-1)}catch(e){}}
load();
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}

// ===================== formulas =====================
const fmt=n=>{n=Math.floor(n);if(n<1e3)return''+Math.max(0,n);const u=['K','M','B','T','Qa','Qi','Sx'];let i=-1;while(n>=1e3&&i<u.length-1){n/=1e3;i++}return(n<10?n.toFixed(2):n<100?n.toFixed(1):n.toFixed(0))+u[i]};
const stars=l=>Math.min(5,1+Math.floor(l/20));
const unitRate=(id,l)=>{const d=UNITS[id],k=l-1;return d.rate0+d.rateK*k+d.rate0*.004*k*k};
const unitMul=l=>Math.pow(1.06,l-1)*(1+.5*(stars(l)-1));
const unitCost=(id,l)=>UNITS[id].cost0*Math.pow(1.17,l-1);
const wMul=t=>Math.pow(1.3,t),aMul=t=>Math.pow(1.35,t);
const unitDmg=id=>UNITS[id].dmg*unitMul(S.units[id].lvl)*wMul(S.gear[id].w);
const unitHp=id=>UNITS[id].hp*unitMul(S.units[id].lvl)*aMul(S.gear[id].a);
const total=L=>Math.min(9000,Math.round(70*Math.pow(1.3,L-1)));
const ramp=L=>Math.min(1,.6+.1*(L-1));
const eHp=L=>14*Math.pow(1.32,L-1)*ramp(L);
const eDmg=L=>6*Math.pow(1.28,L-1)*ramp(L);
const bounty=L=>.8*Math.pow(1.17,L-1)*(1+.1*S.aeg.bounty);
const skMul=l=>1+.35*(l-1);
const isBoss=L=>L%5===0;
const NEED=3;
const maxHp=()=>25+5*S.aeg.cap;
const railClip=()=>5+S.cmd.rm;
const railReload=()=>3*Math.pow(.88,S.cmd.rr);
const railR=()=>16+3*S.cmd.rb;
// armory catalogue: each entry knows its tier, max, cost and what it does
const ARMORY={
  gear:UNIT_IDS.flatMap(id=>[
    {id:id+'_w',unit:id,kind:'w',name:()=>UNITS[id].weapon,max:10,tier:()=>S.gear[id].w,cost:t=>UNITS[id].cost0*80*Math.pow(3.4,t),eff:t=>'+'+Math.round((wMul(t)-1)*100)+'% damage',buy:()=>S.gear[id].w++},
    {id:id+'_a',unit:id,kind:'a',name:()=>UNITS[id].armor,max:10,tier:()=>S.gear[id].a,cost:t=>UNITS[id].cost0*60*Math.pow(3.2,t),eff:t=>'+'+Math.round((aMul(t)-1)*100)+'% health',buy:()=>S.gear[id].a++}]),
  cmd:[
    {id:'rd',name:()=>'Railgun Capacitor',ic:'rail',max:15,tier:()=>S.cmd.rd,cost:t=>120*Math.pow(2.9,t),eff:t=>'×'+Math.pow(1.3,t).toFixed(2)+' shot damage',buy:()=>S.cmd.rd++},
    {id:'rm',name:()=>'Extended Magazine',ic:'rail',max:8,tier:()=>S.cmd.rm,cost:t=>200*Math.pow(3,t),eff:t=>(5+t)+' rounds per clip',buy:()=>S.cmd.rm++},
    {id:'rr',name:()=>'Auto-Loader',ic:'rail',max:8,tier:()=>S.cmd.rr,cost:t=>250*Math.pow(3,t),eff:t=>(3*Math.pow(.88,t)).toFixed(1)+'s reload',buy:()=>S.cmd.rr++},
    {id:'rb',name:()=>'Blast Shaper',ic:'rail',max:6,tier:()=>S.cmd.rb,cost:t=>400*Math.pow(3.5,t),eff:t=>(16+3*t)+'m blast radius',buy:()=>S.cmd.rb++}],
  aeg:[
    {id:'cap',name:()=>'Aegis Capacitors',ic:'armory',max:10,tier:()=>S.aeg.cap,cost:t=>600*Math.pow(3.2,t),eff:t=>(25+5*t)+' shield points',buy:()=>S.aeg.cap++},
    {id:'regen',name:()=>'Nano Repair',ic:'armory',max:8,tier:()=>S.aeg.regen,cost:t=>900*Math.pow(3.3,t),eff:t=>t?'+1 shield every '+(24-2*t)+'s':'No regeneration',buy:()=>S.aeg.regen++},
    {id:'bounty',name:()=>'Bounty Contracts',ic:'credit',max:10,tier:()=>S.aeg.bounty,cost:t=>500*Math.pow(3.3,t),eff:t=>'+'+t*10+'% credits per kill',buy:()=>S.aeg.bounty++}],
};
const MISSIONS=[
  {k:'kills',t:'Neutralize hostiles',g:[200,2000,20000,200000,2e6,2e7],r:[20,40,80,150,300,600]},
  {k:'sectors',t:'Secure sectors',g:[3,8,15,25,40,60],r:[30,60,100,160,250,400]},
  {k:'bosses',t:'Destroy Brood Titans',g:[1,3,6,10,20],r:[50,100,160,250,400]},
  {k:'shots',t:'Fire the railgun',g:[25,250,1000,5000,20000],r:[20,50,100,200,400]},
  {k:'upgrades',t:'Buy upgrades',g:[10,50,150,400,1000],r:[20,50,100,200,400]},
  {k:'summons',t:'Summon skills',g:[3,10,30,80],r:[30,60,120,250]},
  {k:'arenaWins',t:'Win arena bouts',g:[1,3,6,10,20],r:[40,80,150,250,400]},
  {k:'spins',t:'Spin the Lucky Reactor',g:[10,50,200,1000],r:[20,50,100,250]},
  {k:'jackpots',t:'Hit a triple',g:[1,5,20],r:[50,120,300]},
];
function stat(k,n){S.stats[k]=(S.stats[k]||0)+(n||1)}

// ===================== audio =====================
const AU={c:null,m:null,sfx:null,mus:null,nb:null,last:{},del:null};
function audioInit(){
  if(AU.c){if(AU.c.state==='suspended')AU.c.resume().catch(()=>{});return}
  try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=AU.c=new C();
    AU.m=c.createGain();AU.m.gain.value=.8;const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;AU.m.connect(comp);comp.connect(c.destination);
    AU.sfx=c.createGain();AU.sfx.gain.value=S.sound?.6:0;AU.sfx.connect(AU.m);
    AU.mus=c.createGain();AU.mus.gain.value=S.music?.34:0;AU.mus.connect(AU.m);
    AU.del=c.createDelay(1);AU.del.delayTime.value=.36;const fb=c.createGain();fb.gain.value=.32;const wet=c.createGain();wet.gain.value=.28;AU.del.connect(fb);fb.connect(AU.del);AU.del.connect(wet);wet.connect(AU.mus);
    const len=c.sampleRate;AU.nb=c.createBuffer(1,len,c.sampleRate);const d=AU.nb.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
    musicStart();
  }catch(e){AU.c=null}
}
function tone(f1,f2,dur,type,vol,at,dest,filt){const c=AU.c,t=at!==undefined?at:c.currentTime,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f1,t);if(f2!==f1)o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+Math.min(.01,dur/4));g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  let n=o;if(filt){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=filt;o.connect(f);n=f}n.connect(g);g.connect(dest||AU.sfx);o.start(t);o.stop(t+dur+.03)}
function noise(dur,f,type,vol,at,dest,q){const c=AU.c,t=at!==undefined?at:c.currentTime,s=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain();s.buffer=AU.nb;fl.type=type;fl.frequency.value=f;if(q)fl.Q.value=q;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(fl);fl.connect(g);g.connect(dest||AU.sfx);s.start(t,Math.random()*.5);s.stop(t+dur+.03)}
const now=d=>AU.c.currentTime+(d||0);
const SFX={
  laser:()=>tone(1500,500,.08,'triangle',.03),
  boom:()=>{noise(.45,700,'lowpass',.32);tone(110,35,.4,'sine',.3)},
  bigboom:()=>{noise(1.2,500,'lowpass',.55);tone(80,25,1,'sine',.5)},
  zap:()=>{tone(1200,180,.18,'square',.05);noise(.15,3000,'highpass',.08)},
  beam:()=>{tone(300,1600,.25,'sawtooth',.04);noise(.3,1200,'bandpass',.12)},
  wave:()=>{noise(.6,400,'bandpass',.3);tone(220,60,.5,'sine',.15)},
  well:()=>{tone(60,30,1.5,'sawtooth',.06);tone(90,45,1.5,'sine',.15)},
  launch:()=>noise(.25,1800,'bandpass',.1),
  jet:()=>{noise(1.1,900,'bandpass',.12);tone(180,120,1,'sawtooth',.025)},
  rail:()=>{tone(2400,300,.18,'sawtooth',.07);noise(.08,6000,'highpass',.2);tone(90,40,.3,'sine',.35)},
  reload:()=>{noise(.05,3000,'bandpass',.15);noise(.05,2000,'bandpass',.15,now(.18));tone(500,900,.08,'square',.04,now(.3))},
  empty:()=>tone(300,280,.05,'square',.04),
  click:()=>tone(900,700,.05,'sine',.06),
  tab:()=>{tone(600,900,.06,'triangle',.05)},
  up:()=>{tone(520,1040,.12,'triangle',.09);tone(1040,1560,.12,'triangle',.06,now(.07))},
  buy:()=>{tone(400,800,.1,'square',.04);tone(800,1600,.15,'triangle',.07,now(.08));noise(.2,5000,'highpass',.05,now(.08))},
  star:()=>[523,659,784,1047].forEach((f,i)=>tone(f,f,.25,'triangle',.08,now(i*.07))),
  coin:()=>{tone(1300,1300,.06,'square',.03);tone(1950,1950,.15,'square',.03,now(.05))},
  claim:()=>[784,988,1175,1568].forEach((f,i)=>tone(f,f,.2,'triangle',.08,now(i*.06))),
  summon:()=>{tone(180,1400,.7,'sawtooth',.04);noise(.7,2000,'bandpass',.08)},
  flip:()=>tone(700,1100,.08,'square',.03),
  epic:()=>[392,523,659,784,1047].forEach((f,i)=>tone(f,f,.5,'triangle',.07,now(i*.06))),
  win:()=>[523,659,784,1047,1319].forEach((f,i)=>tone(f,f,.4,'triangle',.09,now(i*.1))),
  lose:()=>{tone(400,90,1.1,'sawtooth',.07);tone(300,70,1.1,'square',.03,now(.1))},
  alarm:()=>tone(660,440,.16,'square',.05),
  boss:()=>{tone(70,40,1.6,'sawtooth',.12);tone(105,60,1.6,'square',.05);noise(1.2,300,'lowpass',.25)},
  deploy:()=>{tone(200,800,.3,'sawtooth',.05);noise(.4,1500,'bandpass',.1)},
  spin:()=>{noise(.3,1200,'bandpass',.06);tone(300,600,.3,'square',.025)},
  tick:()=>tone(1800,1800,.02,'square',.02),
  stop:()=>{tone(220,180,.08,'square',.06);noise(.05,1500,'bandpass',.1)},
  pay:()=>[880,1108,1318].forEach((f,i)=>tone(f,f,.14,'square',.04,now(i*.05))),
  jackpot:()=>{for(let i=0;i<10;i++)tone(784+i*90,784+i*90,.12,'square',.035,now(i*.07));[523,659,784,1047].forEach((f,i)=>tone(f,f,.9,'triangle',.08,now(.75+i*.02)))},
  punch:()=>{noise(.09,900,'lowpass',.45);tone(160,60,.1,'sine',.35)},
  heavy:()=>{noise(.2,700,'lowpass',.6);tone(120,40,.25,'sine',.5)},
  block:()=>{noise(.06,2400,'bandpass',.25);tone(300,250,.06,'square',.05)},
  whoosh:()=>noise(.22,1400,'bandpass',.18,undefined,undefined,1.5),
  hurt:()=>{noise(.15,500,'lowpass',.5);tone(90,50,.2,'sawtooth',.1)},
  bell:()=>{[1,2.76,5.4].forEach(m=>tone(880*m,880*m,1.2,'sine',.06/m))},
  crowd:()=>{noise(1.6,900,'bandpass',.18,undefined,undefined,.6);noise(1.2,2200,'bandpass',.08,now(.1),undefined,.8)},
  windup:()=>tone(200,520,.3,'sawtooth',.03),
};
const MINGAP={laser:.05,boom:.06,zap:.05,alarm:.15,launch:.05,coin:.05,tick:.04,punch:.05};
function sfx(n){if(!AU.c||!S.sound||(typeof G!=='undefined'&&G.state==='demo'&&!ARENA.open&&!CASINO.open))return;const t=AU.c.currentTime;if(AU.last[n]&&t-AU.last[n]<(MINGAP[n]||0))return;AU.last[n]=t;try{SFX[n]()}catch(e){}}
function setSound(on){S.sound=on;if(AU.sfx)AU.sfx.gain.value=on?.6:0;save()}
function setMusicOn(on){S.music=on;if(AU.mus)AU.mus.gain.value=on?.34:0;save()}

// ===================== music =====================
// A small step sequencer: chords, bass, arpeggio and drums, with a song per mood.
const mtof=m=>440*Math.pow(2,(m-69)/12);
const SONGS={
  title:{bpm:84,prog:[[45,0],[41,1],[48,1],[43,1]],pad:1,arp:1},
  battle:{bpm:108,prog:[[45,0],[41,1],[48,1],[43,1]],pad:1,arp:2,bass:1,kick:1,snare:1,hat:1},
  boss:{bpm:126,prog:[[45,0],[46,1],[45,0],[44,1]],pad:1,arp:3,bass:2,kick:2,snare:1,hat:2},
  arena:{bpm:130,prog:[[40,0],[40,0],[43,1],[38,1]],arp:2,bass:2,kick:1,clap:1,hat:2},
  casino:{bpm:100,prog:[[48,1],[45,0],[41,1],[43,1]],pad:1,arp:4,bass:3,kick:3,hat:3},
};
const MUS={mode:'title',step:0,next:0,timer:0,int:0};
function musicStart(){if(MUS.timer||!AU.c)return;MUS.next=AU.c.currentTime+.1;MUS.timer=setInterval(musicTick,30)}
function setMusic(m){if(SONGS[m]&&MUS.mode!==m){MUS.mode=m;MUS.step=0}}
function musicTick(){const c=AU.c;if(!c||c.state!=='running')return;if(MUS.next<c.currentTime-.2)MUS.next=c.currentTime+.05;
  while(MUS.next<c.currentTime+.15){const song=SONGS[MUS.mode],sd=60/song.bpm/4;if(S.music)try{playStep(song,MUS.step,MUS.next,sd)}catch(e){}MUS.next+=sd;MUS.step++}}
function playStep(sg,s,t,sd){
  const bar=(s>>4)%4,st=s%16,[root,q]=sg.prog[bar],tri=q?[0,4,7]:[0,3,7],dst=AU.mus,hi=MUS.int>.55;
  if(sg.pad&&st===0)for(const i of tri)for(const dt of[-6,6]){const c=AU.c,o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type='sawtooth';o.frequency.value=mtof(root+12+i);o.detune.value=dt;f.type='lowpass';f.frequency.value=MUS.mode==='title'?700:1100;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.022,t+.5);g.gain.setValueAtTime(.022,t+16*sd-.5);g.gain.linearRampToValueAtTime(.0001,t+16*sd+.3);o.connect(f);f.connect(g);g.connect(dst);g.connect(AU.del);o.start(t);o.stop(t+16*sd+.4)}
  if(sg.arp){const pat=[0,1,2,1,0,2,1,2],every=sg.arp===1?4:sg.arp===4?2:1;if(st%every===0||(hi&&sg.arp>=2)){const n=root+24+tri[pat[(st/every|0)%8]]+(sg.arp===3&&st%2?12:0);const o=AU.c.createOscillator(),g=AU.c.createGain(),f=AU.c.createBiquadFilter();o.type=sg.arp===4?'triangle':'square';o.frequency.value=mtof(n);f.type='lowpass';f.frequency.value=sg.arp===1?1400:2600;const v=sg.arp===1?.03:.022,len=sd*(sg.arp===1?3:.9);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(f);f.connect(g);g.connect(dst);g.connect(AU.del);o.start(t);o.stop(t+len+.02)}}
  if(sg.bass){const on=sg.bass===2?true:sg.bass===3?st%4===0||st===6:st%2===0;if(on){const n=root-12+(sg.bass!==3&&st%8===6?12:0);tone(mtof(n),mtof(n),sd*(sg.bass===2?.9:1.8),'sawtooth',.11,t,dst,sg.bass===2?520:380)}}
  if(sg.kick){const on=sg.kick===3?st===0||st===10:st%4===0||(sg.kick===2&&st===14);if(on)tone(150,42,.16,'sine',.55,t,dst)}
  if(sg.snare&&(st===4||st===12)){noise(.16,1800,'bandpass',.22,t,dst);tone(220,180,.07,'triangle',.07,t,dst)}
  if(sg.clap&&(st===4||st===12)){for(let k=0;k<3;k++)noise(.05,1500,'bandpass',.2,t+k*.012,dst)}
  if(sg.hat){const on=sg.hat===2?true:sg.hat===3?st%4===2:st%2===1;if(on||(hi&&sg.hat===1))noise(st%4===2&&sg.hat!==3?.09:.035,7500,'highpass',sg.hat===3?.06:.07,t,dst)}
}
