// ================= a quieter tutorial: each tip shows for a few seconds, then tucks away behind the goal =================
var COACHK = '', COACHT = 0;
setInterval(() => { const c = $('coach'); if (!c || c.hidden) { COACHK = ''; return; } const k = c.querySelector('b').textContent; if (k !== COACHK) { COACHK = k; COACHT = performance.now(); c.classList.remove('tucked', 'open'); }
  if (!paused && !c.classList.contains('open') && !c.matches(':hover') && performance.now() - COACHT > 9000) c.classList.add('tucked'); if (paused) COACHT += 500; }, 500);
$('goal')?.addEventListener('click', e => { const c = $('coach'); if (!c.hidden && c.classList.contains('tucked')) { e.stopImmediatePropagation(); c.classList.remove('tucked'); c.classList.add('open'); COACHT = performance.now(); } }, true);
