// ================= multiplayer on the website: a direct connection between two browsers (WebRTC through PeerJS) =================
// It offers the same small interface as the artifact's room (presence, peers, onPeers, leave), so the co-op code
// above works unchanged. The host's game is reachable under a name made from the room code. Everything the other
// browser sends is untrusted: messages are size-limited and parsed as data only, then clamped by the co-op code.
const P2P_PREFIX = 'lastlightharbor-v1-';
function loadPeerLib() {
  if (window.Peer) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = () => window.Peer ? res() : rej(new Error('lib')); s.onerror = () => rej(new Error('lib')); document.head.appendChild(s); });
}
function p2pRoom(peer) {
  const R = { kind: 'p2p', peer, conn: null, mine: null, theirs: null, cbs: [], errs: [], lastSent: 0, timer: null, save: null, saveWait: [], dead: false };
  R.peers = () => { const a = [{ peer: peer.id, isMe: true, sameTab: true, presence: R.mine }]; if (R.conn && R.theirs) a.push({ peer: R.conn.peer, isMe: false, presence: R.theirs }); return a; };
  R.emit = left => { const ch = { peers: R.peers(), left: left || [] }; for (const f of R.cbs.slice()) try { f(ch); } catch (e) {} };
  R.fail = why => { R.why = why; for (const f of R.errs.slice()) try { f(why); } catch (e) {} };
  R.send = m => { try { if (R.conn && R.conn.open) R.conn.send(JSON.stringify(m)); } catch (e) {} };
  R.flush = () => {
    if (!R.conn || !R.conn.open || !R.mine) return; const now = performance.now();
    if (now - R.lastSent < 66) { if (!R.timer) R.timer = setTimeout(() => { R.timer = null; R.flush(); }, 70); return; }
    R.lastSent = now; R.send({ t: 'p', o: R.mine });
  };
  R.presence = o => { R.mine = o; R.flush(); return Promise.resolve(); };
  R.onPeers = (cb, err) => { R.cbs.push(cb); if (err) R.errs.push(err); };
  R.leave = () => { R.send({ t: 'bye' }); R.dead = true; R.cbs = []; R.errs = []; try { R.conn && R.conn.close(); } catch (e) {} try { peer.destroy(); } catch (e) {} };
  R.wire = conn => {
    R.conn = conn;
    conn.on('data', raw => {
      if (typeof raw !== 'string' || raw.length > 600000) return; let m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m !== 'object' || Array.isArray(m)) return;
      if (m.t === 'p' && m.o && typeof m.o === 'object' && !Array.isArray(m.o)) { const first = !R.theirs; R.theirs = m.o; if (first) R.emit(); }
      else if (m.t === 'getsave' && R.onSaveReq) R.onSaveReq();
      else if (m.t === 'save' && typeof m.s === 'string') { R.save = m.s; R.saveWait.splice(0).forEach(f => f(m.s)); }
      else if (m.t === 'busy') R.fail('busy');
      else if (m.t === 'bye' && R.conn === conn) { R.conn = null; R.theirs = null; R.emit([{ peer: conn.peer }]); }
    });
    conn.on('open', () => R.flush());
    conn.on('close', () => { if (R.conn === conn) { R.conn = null; const had = !!R.theirs; R.theirs = null; if (had) R.emit([{ peer: conn.peer }]); else if (R.guest && !R.dead) R.fail('lost'); } });
    conn.on('error', () => {});
  };
  return R;
}
function p2pOpts() { return Object.assign({ debug: 0 }, window.LLH_PEER_OPTS || {}); }
function p2pHost(code) {
  return new Promise((res, rej) => {
    const peer = new Peer(P2P_PREFIX + code.toLowerCase(), p2pOpts()), R = p2pRoom(peer); let ok = false;
    const to = setTimeout(() => { if (!ok) { try { peer.destroy(); } catch (e) {} rej(new Error('timeout')); } }, 15000);
    peer.on('open', () => { ok = true; clearTimeout(to); res(R); });
    peer.on('connection', conn => {
      if (R.conn && R.conn.open && R.theirs) { conn.on('open', () => { try { conn.send(JSON.stringify({ t: 'busy' })); } catch (e) {} setTimeout(() => { try { conn.close(); } catch (e) {} }, 400); }); return; }
      R.wire(conn);
    });
    peer.on('error', e => { if (!ok) { clearTimeout(to); try { peer.destroy(); } catch (er) {} rej(e); } });
    peer.on('disconnected', () => { if (!R.dead) setTimeout(() => { try { if (!R.dead && peer.disconnected && !peer.destroyed) peer.reconnect(); } catch (e) {} }, 1500); });
    R.onSaveReq = () => { if (typeof snapshotSave === 'function' && G) R.send({ t: 'save', s: JSON.stringify(snapshotSave()) }); };
  });
}
function p2pGuest(code) {
  return new Promise((res, rej) => {
    const peer = new Peer(p2pOpts()), R = p2pRoom(peer); let ok = false; R.guest = true;
    const to = setTimeout(() => { if (!ok) { try { peer.destroy(); } catch (e) {} rej(new Error('timeout')); } }, 15000);
    peer.on('open', () => { ok = true; clearTimeout(to); R.wire(peer.connect(P2P_PREFIX + code.toLowerCase(), { reliable: true })); res(R); });
    peer.on('error', e => { if (!ok) { clearTimeout(to); try { peer.destroy(); } catch (er) {} rej(e); } else if (e && e.type === 'peer-unavailable') R.fail('nohost'); });
    R.getSave = () => new Promise((ok2, no) => {
      if (R.save) return ok2(R.save); R.saveWait.push(ok2);
      const ask = () => R.send({ t: 'getsave' }); if (R.conn && R.conn.open) ask(); else if (R.conn) R.conn.on('open', ask);
      setTimeout(() => no(new Error('timeout')), 25000);
    });
  });
}
const P2PNS = {
  kind: 'p2p',
  async join(name, role) { await loadPeerLib(); const code = String(name).replace(/^llh-/, ''); return role === 'host' ? p2pHost(code) : p2pGuest(code); },
};
// a save sent by the host, checked before it is used
function p2pSave(s) {
  if (typeof s !== 'string' || s.length > 500000) return null; let sv; try { sv = JSON.parse(s); } catch (e) { return null; }
  if (!sv || typeof sv !== 'object' || Array.isArray(sv) || !Number.isFinite(+sv.day) || +sv.day < 1 || +sv.day > 100000) return null;
  sv.day = Math.floor(+sv.day); return sv;
}
// an invite link (?join=CODE) opens the join screen with the code filled in
{
  let jc = ''; try { jc = (new URLSearchParams(location.search).get('join') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); } catch (e) {}
  if (jc.length === 4) { const iv = setInterval(() => { if (window.INTRO_ON || !ready || !ROOMNS || running || $('title').hidden) return; clearInterval(iv); openCoop('title', 'join'); $('ccode').value = jc; $('coopmsg').textContent = 'Your friend invited you! Press Join game.'; $('cjoin').focus(); }, 400); }
}
