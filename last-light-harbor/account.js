// Accounts for Last Light Harbor: username + password, progress kept in the artifact's database
// so it follows the player to any device. Passwords are never stored: only a salted PBKDF2 hash.
(() => {
  const $ = id => document.getElementById(id);
  // outside Claude (the standalone website) there are no accounts: the game saves in the browser instead
  const STANDALONE = window.LLH_STANDALONE = !(window.claude && typeof window.claude.use === 'function');
  if (STANDALONE) document.documentElement.classList.add('standalone');
  const ITER = 150000, NAME_RE = /^[a-z0-9_-]{3,16}$/, SESSION = 'llh-session';
  const tab = Math.random().toString(36).slice(2) + Date.now().toString(36);
  let db = null, dbState = 'wait', acct = null, ref = null, writing = false, pending = null, lastSaved = '', mode = 'in', onDone = null, busy = false;
  const hexb = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
  async function derive(pw, saltHex) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    return hexb(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: ITER }, key, 256));
  }
  const msg = (t, bad) => { const m = $('lmsg'); m.textContent = t; m.classList.toggle('bad', !!bad); };
  const statusLine = t => { for (const id of ['savestat', 'psave']) { const s = $(id); if (s) s.textContent = t; } };
  const retry = async fn => { try { return await fn(); } catch (e) { if (e && e.code === 'unavailable') { await new Promise(r => setTimeout(r, 600 + Math.random() * 900)); return fn(); } throw e; } };
  const errText = e => e && e.code === 'quota_exceeded' ? 'The save storage is full.' : e && (e.code === 'invalid_argument' || e.code === 'not_granted') ? 'You don\'t have permission to save in this game. Ask its owner to make you a Contributor.' : 'Couldn\'t reach the save server. Try again in a moment.';

  function setMode(m) {
    mode = m; $('l_in').classList.toggle('on', m === 'in'); $('l_new').classList.toggle('on', m === 'new');
    $('l_in').setAttribute('aria-pressed', m === 'in'); $('l_new').setAttribute('aria-pressed', m === 'new');
    $('lpass2wrap').hidden = m !== 'new'; $('lgo').textContent = m === 'new' ? 'Create account' : 'Log in';
    $('lpass').autocomplete = m === 'new' ? 'new-password' : 'current-password'; msg('');
  }
  function connState() {
    const go = $('lgo');
    if (dbState === 'ok') { go.disabled = busy; if ($('lmsg').dataset.conn) { msg(''); delete $('lmsg').dataset.conn; } }
    else { go.disabled = true; $('lmsg').dataset.conn = 1; msg(dbState === 'wait' ? 'Connecting to cloud saves…' : 'Cloud saves aren\'t available here (you may be signed out of Claude). You can still play as a guest.', dbState === 'none'); }
  }
  function finish(save) {
    if (acct) { $('whoami').textContent = acct.display; $('acctbar').hidden = false; $('plogout').hidden = false; }
    $('login').hidden = true; onDone && onDone(save);
  }
  async function enter(name, display, salt, hash, data, stay) {
    acct = { name, display, salt, hash }; ref = db.doc('players/' + name); lastSaved = data && data.save || '';
    if (stay) try { localStorage.setItem(SESSION, JSON.stringify({ name, hash })); } catch (e) {}
    let save = null; try { save = data && data.save ? JSON.parse(data.save) : null; } catch (e) { save = null; }
    finish(save);
  }
  async function submit(e) {
    e.preventDefault(); if (busy || dbState !== 'ok') return;
    const raw = $('luser').value.trim(), name = raw.toLowerCase(), pw = $('lpass').value, stay = $('lstay').checked;
    if (!NAME_RE.test(name)) return msg('Usernames are 3–16 letters, numbers, - or _.', true);
    if (pw.length < 6) return msg('Passwords need at least 6 characters.', true);
    if (mode === 'new' && pw !== $('lpass2').value) return msg('The two passwords don\'t match.', true);
    busy = true; $('lgo').disabled = true; msg(mode === 'new' ? 'Creating your account…' : 'Logging in…');
    const r = db.doc('players/' + name);
    try {
      if (mode === 'in') {
        const s = await retry(() => r.get()), d = s.exists ? s.data() : null;
        if (!d || !d.hash) { msg(s.metadata && s.metadata.fromCache ? 'Couldn\'t reach the save server. Try again in a moment.' : 'Wrong username or password.', true); return; }
        const h = await derive(pw, d.salt);
        if (h !== d.hash) { msg('Wrong username or password.', true); return; }
        await enter(name, d.display || raw, d.salt, d.hash, d, stay);
      } else {
        const lease = await retry(() => r.acquire({ holder: tab, ttlMs: 8000 }));
        if (!lease.acquired) { msg('That username is taken. Try another.', true); return; }
        const s = await retry(() => r.get());
        if (s.exists && s.data().hash) { msg('That username is taken. Try another.', true); return; }
        if (s.metadata && s.metadata.fromCache) { msg('Couldn\'t reach the save server. Try again in a moment.', true); return; }
        const salt = hexb(crypto.getRandomValues(new Uint8Array(16))), hash = await derive(pw, salt), now = Date.now();
        const body = { display: raw, salt, hash, iter: ITER, created: now, updated: now, day: 0, save: '' };
        await retry(() => r.set(body));
        await enter(name, raw, salt, hash, body, stay);
      }
    } catch (err) { msg(errText(err), true); }
    finally { busy = false; connState(); $('lpass').value = ''; $('lpass2').value = ''; }
  }
  async function resume() {
    let s = null; try { s = JSON.parse(localStorage.getItem(SESSION) || 'null'); } catch (e) {}
    if (!s || !s.name || !s.hash) return false;
    msg('Welcome back, logging you in…');
    try {
      const r = await retry(() => db.doc('players/' + s.name).get()), d = r.exists ? r.data() : null;
      if (!d || d.hash !== s.hash) { try { localStorage.removeItem(SESSION); } catch (e) {} msg('Please log in again.'); return false; }
      $('luser').value = d.display || s.name; await enter(s.name, d.display || s.name, d.salt, d.hash, d, true); return true;
    } catch (e) { msg(''); return false; }
  }
  async function flush() {
    if (writing || !ref) return; writing = true;
    while (pending) {
      const p = pending; pending = null;
      try { statusLine('Saving…'); await retry(() => ref.update({ save: p.str, day: p.day, updated: Date.now() })); lastSaved = p.str; statusLine(`Saved to ${acct ? acct.display : 'cloud'} · ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`); }
      catch (e) { statusLine('Last save failed: ' + errText(e)); }
    }
    writing = false;
  }
  window.Account = {
    get user() { return acct && acct.display; },
    get online() { return !!acct; },
    get db() { return acct ? db : null; },
    get id() { return acct && acct.name; },
    // the shared database even before logging in (used to load a friend's island to play together)
    anyDb() { return dbState === 'ok' ? db : null; },
    async settled() { for (let i = 0; i < 100 && (writing || pending); i++) await new Promise(r => setTimeout(r, 100)); },
    show(cb) {
      if (STANDALONE) { $('login').hidden = true; cb && cb(null); return; }
      onDone = cb; $('login').hidden = false; $('title').hidden = true; setMode('in'); connState();
      if (dbState === 'ok') resume().then(ok => { if (!ok) $('luser').focus(); }); else $('luser').focus();
    },
    // queue a save; unchanged data is never rewritten
    save(obj) {
      if (!acct || !ref) return; const str = JSON.stringify(obj);
      if (str === lastSaved || (pending && pending.str === str)) return;
      if (str.length > 250000) { statusLine('Save too large to store'); return; }
      pending = { str, day: obj.day || 0 }; flush();
    },
    async logout() {
      while (writing || pending) await new Promise(r => setTimeout(r, 100));
      acct = null; ref = null; lastSaved = ''; try { localStorage.removeItem(SESSION); } catch (e) {}
      $('acctbar').hidden = true; $('plogout').hidden = true; statusLine('');
    },
  };
  $('lform').addEventListener('submit', submit);
  $('l_in').onclick = () => setMode('in'); $('l_new').onclick = () => setMode('new');
  $('lguest').onclick = () => { acct = null; finish(null); };
  const conn = (async () => { try { const c = window.claude; db = c && typeof c.use === 'function' ? await c.use('db') : null; } catch (e) { db = null; } dbState = db ? 'ok' : 'none'; connState(); if (db && !$('login').hidden && !acct) resume(); })();
  setTimeout(() => { if (dbState === 'wait') { $('lmsg').dataset.conn = 1; msg('Still connecting to cloud saves… You can play as a guest meanwhile.'); } }, 10000);
})();
