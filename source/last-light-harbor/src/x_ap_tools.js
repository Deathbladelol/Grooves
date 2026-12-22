// Tools in his hands (art handoff v12): the equipped weapon is always what he holds. The axe, pickaxe, shovel, rod and
// hammer only appear while their own job is being done, then he is straight back to the weapon.
const TOOLHIT = { 'hero_axe-chop': 4, 'hero_pick-mine': 5, 'hero_shovel-dig': 3 }, TOOLFPS = { 'hero_axe-chop': 16, 'hero_pick-mine': 16 }; // chopping and mining keep the game's own pace
const toolFps = k => TOOLFPS[k] || V2[k].fps;
// play a tool sheet once; the weapon attack mechanism hides the weapon and an attack or a roll cuts it short
function toolStart(p, k) {
  const s = V2READY && V2[k]; if (!s || p !== G.p || p.boat || G.build) return false;
  p._wa = { k, id: 'tool', tool: 1, t0: time, end: time + s.n / toolFps(k), fps: toolFps(k), lock: 1 }; p.moving = 0; return true;
}
// chop or mine: the hit lands when the tool does. Without a tool the weapon swings, as before
function toolJob(p, k, hit) {
  const a = p._wa, s = k && V2READY && V2[k], at = s ? (TOOLHIT[k] - 1) / toolFps(k) : 0;
  if (!s || p.boat) { p.atk = .2; hit(); return; }
  if (!(a && a.k === k && time - a.t0 < at)) toolStart(p, k); // tapping faster than he can swing: the swing goes on
  later(at, hit);
}
// digging: the shovel first, the hole when it is done. Returns true while the dig still has to happen
var DIGNOW = 0;
function toolDig(p, treasure) {
  if (DIGNOW) return false; if (p._wa && p._wa.k === 'hero_shovel-dig' && time < p._wa.end) return true;
  if (!treasure && G.holes.some(h => Math.hypot(h.x - p.x, h.y - p.y) < 30)) return false; // dig() says why not
  if (!toolStart(p, 'hero_shovel-dig')) return false; const a = p._wa; sfx(180, .1, 'sawtooth', .03, -60);
  later(a.end - a.t0, () => { if (p._wa !== a) return; DIGNOW = 1; try { dig(); } finally { DIGNOW = 0; } });
  return true;
}
XT.tools = { state: () => { const a = G.p._wa; return a && time < a.end ? a.k : G.p.fish > 0 ? 'rod-wait' : null; } };
