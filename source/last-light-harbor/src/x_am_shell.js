// ================= title scene: the camp at dusk behind the menu =================
function titleScene(dt) {
  time += dt; G.phase = 'day'; G.t = G.dayLen * .9; G.dark = .66 + Math.sin(time * .15) * .05;
  const w = VW > 420 ? VW * .17 : 0; TOURCAM = { x: O.x + 62 - w + Math.sin(time * .08) * 10, y: O.y + 118 + Math.cos(time * .06) * 6, title: 1 };
}
