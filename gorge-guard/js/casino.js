'use strict';
// ===================== LUCKY REACTOR: slot machine =====================
// Payout table (bet multipliers). Any two matching symbols pay 1.5x (sevens 3x).
const SYM=[
  {id:'skull',w:30,x3:2,col:'#b9a3c9'},
  {id:'credit',w:26,x3:4,col:'#ffb53d'},
  {id:'lightning',w:20,x3:6,col:'#4fd8ff'},
  {id:'gem',w:12,x3:5,gems:30,col:'#7ae6ff'},
  {id:'core',w:8,x3:15,col:'#b46bff'},
  {id:'seven',w:4,x3:50,gems:100,col:'#ff3d8b'},
];
const SYM_W=SYM.reduce((a,s)=>a+s.w,0);
function rollSym(){let r=Math.random()*SYM_W;for(const s of SYM){r-=s.w;if(r<0)return s}return SYM[0]}
const CASINO={open:false,busy:false,bet:1,win:0,reels:[[],[],[]],ticker:0};
const SYMH=64;
const baseBet=()=>Math.max(10,Math.round(bounty(Math.max(1,S.level))*12));
function symHtml(s){return`<div class="sym" style="color:${s.col}">${ICON[s.id]}</div>`}
function openCasino(){audioInit();CASINO.open=true;CASINO.win=0;$('casMsg').textContent='';openOv('mCasino');setMusic('casino');sfx('tab');if(!CASINO.reels[0].length)for(let i=0;i<3;i++){CASINO.reels[i]=[rollSym(),rollSym(),rollSym()];$('reel'+i).innerHTML=CASINO.reels[i].map(symHtml).join('');$('reel'+i).style.transform='translateY(0)'}casRender()}
function closeCasino(silent){if(CASINO.busy&&!silent)return;CASINO.open=false;CASINO.win=0;clearInterval(CASINO.ticker);closeOv('mCasino');if(!silent)sfx('click')}
$('nCasino').addEventListener('click',openCasino);
$('casClose').addEventListener('click',()=>closeCasino());
function casRender(){
  const b=baseBet()*CASINO.bet;
  $('casMoney').textContent=fmt(S.money);$('casGems').textContent=fmt(S.gems);
  $('casBet').textContent=fmt(b);
  document.querySelectorAll('#casBets button').forEach(x=>x.classList.toggle('on',+x.dataset.b===CASINO.bet));
  $('casSpin').disabled=CASINO.busy||S.money<b;
  $('casGamble').hidden=!(CASINO.win>0&&!CASINO.busy);$('casGamble').innerHTML=`DOUBLE OR NOTHING<small>Risk ${fmt(CASINO.win)} credits on a coin flip</small>`;
  $('casPay').innerHTML=SYM.slice().reverse().map(s=>`<div><span style="color:${s.col}">${ICON[s.id]}${ICON[s.id]}${ICON[s.id]}</span><b>×${s.x3}${s.gems?' +◆'+s.gems:''}</b></div>`).join('')+`<div><span class="any">ANY PAIR</span><b>×1.5 · <i style="color:#ff3d8b">${ICON.seven}${ICON.seven}</i> ×3</b></div>`;
}
$('casBets').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||CASINO.busy)return;CASINO.bet=+b.dataset.b;sfx('click');casRender()});
$('casSpin').addEventListener('click',casSpin);
function casSpin(){
  const bet=baseBet()*CASINO.bet;if(CASINO.busy||S.money<bet)return;
  S.money-=bet;stat('spins');CASINO.busy=true;CASINO.win=0;$('casMsg').textContent='';$('casMsg').className='';$('machine').classList.remove('winf','jack');
  document.querySelectorAll('.reel .sym.hit').forEach(e=>e.classList.remove('hit'));
  sfx('spin');casRender();
  const res=[rollSym(),rollSym(),rollSym()];let stopped=0;
  clearInterval(CASINO.ticker);CASINO.ticker=setInterval(()=>sfx('tick'),90);
  for(let i=0;i<3;i++){
    const el=$('reel'+i),prev=CASINO.reels[i],n=22+i*7,strip=[...prev];for(let k=0;k<n;k++)strip.push(rollSym());strip.push(rollSym(),res[i],rollSym());
    el.style.transition='none';el.style.transform='translateY(0)';el.innerHTML=strip.map(symHtml).join('');void el.offsetHeight;
    const dur=1.2+i*.45;el.style.transition=`transform ${dur}s cubic-bezier(.12,.8,.22,1)`;el.style.transform=`translateY(${-(strip.length-3)*SYMH}px)`;
    CASINO.reels[i]=strip.slice(-3);
    setTimeout(()=>{sfx('stop');if(++stopped===3)casSettle(res,bet)},dur*1000+30);
  }
}
function casSettle(res,bet){
  clearInterval(CASINO.ticker);
  for(let i=0;i<3;i++){const el=$('reel'+i),syms=CASINO.reels[i];el.style.transition='none';el.style.transform='translateY(0)';el.innerHTML=syms.map(symHtml).join('')}
  const ids=res.map(s=>s.id);let mult=0,gems=0,hits=[];
  if(ids[0]===ids[1]&&ids[1]===ids[2]){mult=res[0].x3;gems=res[0].gems||0;hits=[0,1,2];stat('jackpots')}
  else{for(const[a,b]of[[0,1],[1,2],[0,2]])if(ids[a]===ids[b]){mult=ids[a]==='seven'?3:1.5;hits=[a,b];break}}
  const win=Math.round(bet*mult);
  hits.forEach(i=>$('reel'+i).children[1].classList.add('hit'));
  if(win>0){S.money+=win;S.gems+=gems;CASINO.win=win;const msg=$('casMsg');
    if(hits.length===3&&res[0].id==='seven'){msg.textContent='JACKPOT! +'+fmt(win)+' +◆'+gems;msg.className='jack';$('machine').classList.add('jack');sfx('jackpot')}
    else if(hits.length===3){msg.textContent='TRIPLE! +'+fmt(win)+(gems?' +◆'+gems:'');msg.className='big';$('machine').classList.add('winf');sfx('jackpot')}
    else{msg.textContent='PAIR +'+fmt(win);msg.className='';$('machine').classList.add('winf');sfx('pay')}
    coinBurst(hits.length===3?28:10)}
  else{$('casMsg').textContent='NO WIN';$('casMsg').className='lose'}
  CASINO.busy=false;save();casRender();
}
$('casGamble').addEventListener('click',()=>{if(CASINO.busy||CASINO.win<=0)return;const amt=CASINO.win;CASINO.busy=true;$('casGamble').hidden=true;
  const coin=$('coin');coin.hidden=false;coin.className='coin flip';sfx('spin');
  const heads=Math.random()<.5;
  setTimeout(()=>{coin.className='coin '+(heads?'h':'t');
    if(heads){S.money+=amt;CASINO.win=amt*2;$('casMsg').textContent='DOUBLED! +'+fmt(amt);$('casMsg').className='big';sfx('pay');coinBurst(14)}
    else{S.money-=amt;CASINO.win=0;$('casMsg').textContent='LOST '+fmt(amt);$('casMsg').className='lose';sfx('lose')}
    S.money=Math.max(0,S.money);CASINO.busy=false;save();casRender();setTimeout(()=>{coin.hidden=true},900)},1100)});
function coinBurst(n){const box=$('coins');for(let i=0;i<n;i++){const c=document.createElement('i');c.innerHTML=ICON.credit;c.style.left=(40+Math.random()*20)+'%';c.style.setProperty('--dx',(Math.random()*240-120)+'px');c.style.setProperty('--dy',(-80-Math.random()*160)+'px');c.style.animationDelay=(Math.random()*.25)+'s';box.appendChild(c);setTimeout(()=>c.remove(),1500)}
  for(let i=0;i<Math.min(6,n/3);i++)setTimeout(()=>sfx('coin'),i*70)}
