// ================= the front gate opens by itself (handoff v15) =================
// Look only: people have always been able to walk through the gate and zombies never could. Now it swings open when somebody comes
// close, away from whoever is coming, and shuts behind them. Zombies do not open it. Every player sees their own gate move.
var GATE = { o: 0, out: true, hold: 0, last: 0, moving: 0 };
function gateSomeone(s) {
  const gx = s.x + 10, gy = s.y + 6, near = q => q && !q.layer && !q.boat && !(q.hp <= 0) && Math.abs(q.x - gx) < 13 && q.y > gy - 17 && q.y < gy + 15;
  if (near(G.p)) return G.p; const m = typeof REM !== 'undefined' && COOP.mate && REM; if (m && near(m)) return m;
  return G.members.find(near) || G.npcs.find(near) || null;
}
function campGate(s, st, L) {
  if (!WART || !WART.gate2o || !WART.gate1o || !WART.gate2i || !WART.gate1i || !WART.gate0) return false;
  const g = GATE, dt = Math.max(0, Math.min(.05, time - g.last)); g.last = time;
  if (!st) { g.o = 0; L.push([s.y + 10, () => wPivot('gate0', s.x + 10, s.y + 10, 0)]); return true; }
  const q = gateSomeone(s), loud = !G.p.layer && Math.hypot(G.p.x - s.x - 10, G.p.y - s.y) < 110;
  if (q) { if (g.o === 0) { g.out = q.y < s.y + 6; if (loud) sfx(150, .22, 'sawtooth', .014, 70); } g.hold = .4; g.moving = 1; } else if ((g.hold -= dt) <= 0) g.moving = -1;
  const was = g.o; g.o = Math.max(0, Math.min(1, g.o + (g.moving > 0 ? dt / .42 : g.moving < 0 ? -dt / .55 : 0)));
  if (was > 0 && g.o === 0) { g.moving = 0; if (loud) { sfx(105, .09, 'triangle', .07, -45); sfx(420, .03, 'square', .012, -120); } }
  // 7 pictures: shut, four on the way, a little too far, settled. It shuts without the "too far" one
  const f = g.moving > 0 ? Math.min(6, Math.floor(g.o * 6.99)) : [0, 1, 2, 3, 4, 6][Math.min(5, Math.ceil(g.o * 5))], n = 'gate' + st + (g.out ? 'o' : 'i');
  L.push([s.y + 10, () => wPivot(n, s.x + 10, s.y + 10, f)]); return true;
}
XT.gate = GATE;
