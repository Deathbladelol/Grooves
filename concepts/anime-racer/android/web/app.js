// Joins the game to the phone: saving files, copying codes, the back button, and quiet when you switch away.
(() => {
  const A = window.GrooveApp;
  if (!(HTMLScriptElement.supports && HTMLScriptElement.supports('importmap'))) document.addEventListener('DOMContentLoaded', () => { document.body.innerHTML = '<p style="font:20px sans-serif;padding:2em">Groove Line needs a newer version of Android System WebView. Update it in the Play Store, then open the game again.</p>'; });
  if (!A) return;
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = no; r.readAsDataURL(b); });
  async function save({ filename, data }) { const id = A.open(filename, data.type || 'application/octet-stream'); if (!id) throw Error('not saved'); const N = 3 * 262144; for (let i = 0; i < data.size; i += N) if (!A.write(id, await b64(data.slice(i, i + N)))) throw Error('not saved'); if (!A.close(id)) throw Error('not saved'); }
  window.claude = { use: async n => n === 'downloads' ? { save } : null }; // the same door the web page uses for its downloads
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { A.copy(String(t)); } } }); } catch { }
  document.addEventListener('visibilitychange', () => { const c = window.game && game.snd && game.snd.c; if (document.hidden) { dispatchEvent(new Event('blur')); if (c) c.suspend(); } else if (c) c.resume(); });
  // back works like Escape. On the title screen it leaves the game
  window.appBack = () => { const f = document.activeElement; if (f && f.tagName === 'INPUT' && f.type !== 'range') { f.blur(); return 'stay'; } if (!window.game || game.st === 'title' && !document.getElementById('title').hidden) return 'leave'; for (const id of ['done', 'troc', 'kclose', 'ldone', 'gdone', 'pclose', 'rdone']) { const b = document.getElementById(id); if (b && b.offsetParent) { b.click(); return 'stay'; } } for (const type of ['keydown', 'keyup']) (f || document.body).dispatchEvent(new KeyboardEvent(type, { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true })); return 'stay'; };
})();
