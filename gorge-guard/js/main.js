'use strict';
// ===================== main loop =====================
let last=performance.now(),acc=0,lastHud=0,lastMini=0;
let errN=0;
function frame(n){
  requestAnimationFrame(frame);
  try{tick(n)}catch(e){if(errN++<5)console.error(e)}
}
function tick(n){
  const dt=Math.min(.1,(n-last)/1000);last=n;
  if(!paused){acc+=dt*(G.state==='demo'?1:speed);let k=0;const max=G.state==='demo'?2:4*speed;while(acc>=1/60&&k<max){step(1/60);acc-=1/60;k++}if(k>=max)acc=0;camUpdate(dt)}
  if(cw>0&&!ARENA.open)draw();
  if(n-lastHud>120){hud();lastHud=n}
  if(n-lastMini>150&&!ARENA.open){drawMini();lastMini=n}
}
new ResizeObserver(resize).observe($('stage'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
setInterval(()=>{if(G.state==='play')save()},5000);
buildSprites();resize();showTitle();requestAnimationFrame(frame);
window.__gg={G,get S(){return S},step,startLevel,cast,showEnd,summon,cam,fireRail,ARENA,CASINO,arStart,arEnd,MUS};
