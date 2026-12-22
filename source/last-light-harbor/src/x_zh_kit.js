// The menu kit from the art handoff (ui-kit.css, ui-kit.js): the game's side of it.
// A phone held upright shows "turn your phone sideways", so whatever is running has to wait. Nothing resumes by itself.
const isUpright = () => document.documentElement.classList.contains('llh-portrait');
document.addEventListener('llh-portrait', e => {
  if (!e.detail) return; for (const k in keys) keys[k] = false; stick.on = false; stick.dx = stick.dy = 0; $('stick').style.display = 'none';
  if (window.Dustline?.isOpen) { if (!Dustline.menu) Dustline.pause?.(); } else if (window.Rally?.isOpen) { const b = $('rpause'); if (b && b.offsetParent) b.click(); }
  else if (running && !paused) togglePause(true);
});
// LT and RT flip a long menu's pages (LB and RB change tabs, and flip pages where there are none)
const kitPage = d => !!window.LLH_UI && LLH_UI.page(d);
XT.kit = { upright: isUpright, page: kitPage };
