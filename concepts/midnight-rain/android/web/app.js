// Joins the game to the phone: controllers, vibration and the back button.
(() => {
  const A = window.NightApp;
  if (!(HTMLScriptElement.supports && HTMLScriptElement.supports('importmap'))) document.addEventListener('DOMContentLoaded', () => { document.body.innerHTML = '<p style="font:20px sans-serif;padding:2em">Midnight Rain needs a newer version of Android System WebView. Update it in the Play Store, then open the game again.</p>'; });
  if (!A) return;
  // controllers: Pads.java reports every change here, and the game asks for them the way it would in a browser
  let pad = null; const motor = { playEffect: async (kind, o) => { A.rumble(+o.strongMagnitude || 0, +o.weakMagnitude || 0, Math.round(o.duration) || 0); return 'complete'; } };
  const tell = (type, gamepad) => dispatchEvent(Object.assign(new Event(type), { gamepad }));
  window.padIn = (id, motors, axes, held) => {
    if (id === null) { const was = pad; pad = null; if (was) { was.connected = false; tell('gamepaddisconnected', was); } return; }
    const first = !pad || pad.id !== id, buttons = held.map(value => ({ value, pressed: value > .5, touched: value > 0 }));
    pad = { id, index: 0, connected: true, mapping: 'standard', timestamp: performance.now(), axes, buttons, vibrationActuator: motors ? motor : null }; if (first) tell('gamepadconnected', pad);
  };
  try { Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pad ? [pad] : [] }); } catch { }
  // back works like Escape. On the first screen it leaves the game
  window.appBack = () => { const g = window.game; if (!g || !g.ready || !document.getElementById('menu').hidden) return 'leave'; g.back(); return 'stay'; };
})();
