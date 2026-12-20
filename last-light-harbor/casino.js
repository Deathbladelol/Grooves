// Lucky Tide Casino: the second arcade cabinet. Bets are island resources (wood, stone, coins...).
// A win returns your stake plus the winnings: bet 10 wood on an even-money bet and win, you get 20 wood back.
// Opened by the island game with Casino.open({ wallet, take, pay, icon, sfx, onExit }).
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let root = null, o = {}, open = false, game = 'bj', cur = 'wood', amt = 10, busy = false;
  const GAMES = [['bj', 'Blackjack'], ['rl', 'Roulette'], ['sl', 'Slots'], ['dc', 'Dice 7']];
  const snd = (f, d, t) => o.sfx && o.sfx(f, d, t);
  const msg = (t, kind) => { const m = $('cmsg'); m.textContent = t; m.className = 'cmsg' + (kind ? ' ' + kind : ''); };
  const have = id => (o.wallet().find(w => w.id === id) || { n: 0 }).n;
  const name = id => (o.wallet().find(w => w.id === id) || { name: id }).name;
  // take the stake from the bag; false if short
  function stake(n = amt, extra) {
    if (n < 1) { msg('Bet at least 1.', 'bad'); return false; }
    const why = o.check && o.check(cur, n, !!extra); if (why) { msg(why, 'bad'); snd(120, .1); return false; }
    if (!o.take(cur, n)) { msg(`You only have ${have(cur)} ${name(cur).toLowerCase()}.`, 'bad'); snd(120, .1); return false; }
    if (o.round) o.round(cur, n, !!extra);
    wallet(); return true;
  }
  function payout(n, text, id = cur) { if (n > 0) o.pay(id, n); wallet(); msg(text, n > 0 ? 'win' : 'lose'); if (n > 0) { snd(660, .1); setTimeout(() => snd(880, .14), 110); } else snd(160, .15); }

  // ---------- shell ----------
  function wallet() {
    const w = o.wallet(); if (!w.some(x => x.id === cur)) cur = w[0].id;
    $('cwallet').innerHTML = w.map(x => `<button class="cchip${x.id === cur ? ' on' : ''}" data-r="${esc(x.id)}" aria-pressed="${x.id === cur}" title="Bet with ${esc(x.name)}"><img src="${esc(x.icon)}" alt=""><span>${esc(x.name)}</span><b>${x.n}</b></button>`).join('');
    $('cwallet').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { if (busy) return; cur = b.dataset.r; wallet(); });
    $('camt').textContent = amt; $('cwhat').textContent = name(cur).toLowerCase();
    const li = $('climit'); if (li) li.textContent = o.info ? o.info(cur) : '';
  }
  function setAmt(n) { amt = Math.max(1, Math.min(9999, Math.floor(n) || 1)); $('camt').textContent = amt; }
  function tabs() {
    $('ctabs').innerHTML = GAMES.map(([k, n]) => `<button class="btn small${k === game ? ' on' : ''}" data-g="${k}" aria-pressed="${k === game}">${n}</button>`).join('');
    $('ctabs').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { if (busy || (bj && bj.phase === 'play')) return msg('Finish this round first.', 'bad'); game = b.dataset.g; tabs(); show(); });
  }
  function show() { msg(''); ({ bj: bjView, rl: rlView, sl: slView, dc: dcView })[game](); }
  function setup() {
    root = document.createElement('div'); root.id = 'casino'; root.className = 'casino over'; root.hidden = true;
    root.innerHTML = `<div class="card wide ccard" role="dialog" aria-labelledby="ctitle">
      <div class="chead"><h2 id="ctitle">Lucky Tide Casino</h2><button class="btn small" id="cclose">Leave</button></div>
      <p class="fine">Bet the resources in your bag. A win pays back your bet plus the prize: win an even-money bet with 10 wood and you get 20 wood back.</p>
      <div id="cwallet" class="cwallet" role="group" aria-label="Bet with"></div>
      <div class="cbet"><span>Bet</span><button class="btn small" data-a="-">−</button><b id="camt">10</b><button class="btn small" data-a="+">+</button><span id="cwhat"></span>
        <span class="cquick">${[1, 5, 10, 25, 50].map(n => `<button class="btn small" data-q="${n}">${n}</button>`).join('')}<button class="btn small" data-q="half">½</button><button class="btn small" data-q="all">All</button></span></div>
      <p id="climit" class="fine climit"></p>
      <div id="ctabs" class="ctabs" role="group" aria-label="Game"></div>
      <div id="cgame" class="cgame"></div>
      <p id="cmsg" class="cmsg" role="status"></p></div>`;
    $('frame').appendChild(root);
    root.addEventListener('pointerdown', e => e.stopPropagation());
    root.querySelector('[data-a="-"]').onclick = () => setAmt(amt - (amt > 50 ? 10 : amt > 10 ? 5 : 1));
    root.querySelector('[data-a="+"]').onclick = () => setAmt(amt + (amt >= 50 ? 10 : amt >= 10 ? 5 : 1));
    root.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const q = b.dataset.q; setAmt(q === 'all' ? have(cur) : q === 'half' ? Math.floor(have(cur) / 2) : +q); });
    $('cclose').onclick = close;
    addEventListener('keydown', e => { if (!open) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
  }
  function close() { if (busy) return; if (bj && bj.phase === 'play') return msg('Finish this hand first.', 'bad'); open = false; root.hidden = true; const cb = o.onExit; o = {}; cb && cb(); }

  // ---------- cards ----------
  const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  let shoe = [];
  function draw() { if (shoe.length < 20) { shoe = []; for (let d = 0; d < 4; d++) for (const s of SUITS) for (let r = 0; r < 13; r++) shoe.push({ r, s }); for (let i = shoe.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [shoe[i], shoe[j]] = [shoe[j], shoe[i]]; } } return shoe.pop(); }
  const cardHTML = (c, hide) => hide ? '<span class="pcard back" aria-label="Face-down card"></span>' : `<span class="pcard${c.s === '♥' || c.s === '♦' ? ' red' : ''}" aria-label="${RANKS[c.r]} of ${({ '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs' })[c.s]}"><b>${RANKS[c.r]}</b><i>${c.s}</i></span>`;

  // ---------- blackjack ----------
  let bj = null;
  function total(h) { let t = 0, a = 0; for (const c of h) { t += c.r === 0 ? 11 : Math.min(10, c.r + 1); if (c.r === 0) a++; } while (t > 21 && a) { t -= 10; a--; } return t; }
  function bjView() {
    const p = bj, playing = p && p.phase === 'play';
    $('cgame').innerHTML = `<div class="bjtable"><div class="bjrow"><span class="lbl">Dealer${p ? ` · ${playing ? '?' : total(p.d)}` : ''}</span><div class="hand">${p ? p.d.map((c, i) => cardHTML(c, playing && i === 1)).join('') : ''}</div></div>
      <div class="bjrow"><span class="lbl">You${p ? ` · ${total(p.p)}` : ''}</span><div class="hand">${p ? p.p.map(c => cardHTML(c)).join('') : ''}</div></div></div>
      <div class="row">${playing ? `<button class="btn" id="bjhit">Hit</button><button class="btn" id="bjstand">Stand</button>${p.p.length === 2 ? `<button class="btn" id="bjdbl">Double</button>` : ''}` : `<button class="btn" id="bjdeal">Deal</button>`}</div>
      <p class="fine">Dealer stands on 17. Win pays 1 to 1 (bet 10, get 20). Blackjack pays 3 to 2 (bet 10, get 25). A tie gives your bet back.</p>`;
    if (playing) { $('bjhit').onclick = bjHit; $('bjstand').onclick = bjStand; if ($('bjdbl')) $('bjdbl').onclick = bjDouble; $('bjhit').focus(); }
    else { $('bjdeal').onclick = bjDeal; }
  }
  function bjDeal() {
    if (!stake()) return; snd(520, .05);
    bj = { p: [draw(), draw()], d: [draw(), draw()], bet: amt, res: cur, phase: 'play' };
    const pb = total(bj.p) === 21, db = total(bj.d) === 21;
    if (pb || db) { bj.phase = 'done'; bjView(); return pb && db ? payout(bj.bet, 'Both blackjack. Push: your bet comes back.', bj.res) : pb ? payout(Math.floor(bj.bet * 2.5), `BLACKJACK! You win ${Math.floor(bj.bet * 2.5)} ${name(bj.res).toLowerCase()}.`, bj.res) : payout(0, 'Dealer has blackjack. You lose.'); }
    msg(''); bjView();
  }
  function bjHit() { bj.p.push(draw()); snd(500, .04); if (total(bj.p) > 21) { bj.phase = 'done'; bjView(); payout(0, `Bust with ${total(bj.p)}. You lose ${bj.bet}.`); } else if (total(bj.p) === 21) bjStand(); else bjView(); }
  function bjDouble() { const c = cur; cur = bj.res; if (!stake(bj.bet, true)) { cur = c; return; } cur = c; bj.bet *= 2; bj.p.push(draw()); if (total(bj.p) > 21) { bj.phase = 'done'; bjView(); return payout(0, `Bust with ${total(bj.p)}. You lose ${bj.bet}.`); } bjStand(); }
  function bjStand() {
    while (total(bj.d) < 17) bj.d.push(draw());
    bj.phase = 'done'; bjView(); const pt = total(bj.p), dt = total(bj.d), r = name(bj.res).toLowerCase();
    if (dt > 21 || pt > dt) payout(bj.bet * 2, `${dt > 21 ? 'Dealer busts!' : `${pt} beats ${dt}!`} You get ${bj.bet * 2} ${r}.`, bj.res);
    else if (pt === dt) payout(bj.bet, `Push at ${pt}. Your bet comes back.`, bj.res);
    else payout(0, `Dealer wins with ${dt}. You lose ${bj.bet}.`);
  }

  // ---------- roulette (single zero) ----------
  const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const RBETS = { red: ['Red', 2, n => RED.has(n)], black: ['Black', 2, n => n > 0 && !RED.has(n)], odd: ['Odd', 2, n => n % 2 === 1], even: ['Even', 2, n => n > 0 && n % 2 === 0], low: ['1–18', 2, n => n >= 1 && n <= 18], high: ['19–36', 2, n => n >= 19],
    d1: ['1st 12', 3, n => n >= 1 && n <= 12], d2: ['2nd 12', 3, n => n >= 13 && n <= 24], d3: ['3rd 12', 3, n => n >= 25], num: ['Number', 36, null] };
  let rsel = 'red', rnum = 17, wheelA = 0, lastN = null;
  function rlView() {
    $('cgame').innerHTML = `<div class="rl"><canvas id="rwheel" width="150" height="150" aria-label="Roulette wheel"></canvas>
      <div class="rbets" role="group" aria-label="Bet on">${Object.entries(RBETS).map(([k, b]) => `<button class="btn small${k === rsel ? ' on' : ''}${k === 'red' ? ' rr' : k === 'black' ? ' rb' : ''}" data-rb="${k}" aria-pressed="${k === rsel}">${b[0]} <small>×${b[1]}</small></button>`).join('')}
      <label class="rnum">Number <input id="rnum" type="number" min="0" max="36" value="${rnum}"></label></div></div>
      <div class="row"><button class="btn" id="rspin">Spin</button></div>
      <p class="fine">Payouts include your bet: Red/Black, Odd/Even and halves pay ×2, dozens ×3, a single number ×36. Zero loses every bet except a bet on 0.</p>`;
    $('cgame').querySelectorAll('[data-rb]').forEach(b => b.onclick = () => { if (busy) return; rsel = b.dataset.rb; rlView(); });
    $('rnum').oninput = e => { rnum = Math.max(0, Math.min(36, Math.floor(+e.target.value) || 0)); if (rsel !== 'num') { rsel = 'num'; rlView(); $('rnum').focus(); } };
    $('rspin').onclick = spin; wheel(lastN);
  }
  function wheel(hi, ball) {
    const c = $('rwheel'); if (!c) return; const g = c.getContext('2d'), R = 72, N = WHEEL.length; g.clearRect(0, 0, 150, 150);
    g.fillStyle = '#6b3a22'; g.beginPath(); g.arc(75, 75, R + 3, 0, 7); g.fill();
    WHEEL.forEach((n, i) => { const a0 = wheelA + i / N * Math.PI * 2, a1 = a0 + Math.PI * 2 / N; g.fillStyle = n === 0 ? '#3d8a43' : RED.has(n) ? '#c8383d' : '#2b2a33';
      g.beginPath(); g.moveTo(75, 75); g.arc(75, 75, R, a0, a1); g.closePath(); g.fill(); if (n === hi) { g.fillStyle = 'rgba(255,224,102,.55)'; g.fill(); }
      g.save(); g.translate(75, 75); g.rotate(a0 + Math.PI / N); g.fillStyle = '#fbf3dc'; g.font = 'bold 8px system-ui'; g.textAlign = 'center'; g.fillText(n, R - 9, 3); g.restore(); });
    g.fillStyle = '#a35f2e'; g.beginPath(); g.arc(75, 75, R - 20, 0, 7); g.fill(); g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(75, 75, 9, 0, 7); g.fill();
    if (ball != null) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(75 + Math.cos(ball) * (R - 22 + 6), 75 + Math.sin(ball) * (R - 22 + 6), 4, 0, 7); g.fill(); g.strokeStyle = '#2b2a33'; g.lineWidth = 1; g.stroke(); }
    if (hi != null) { g.fillStyle = '#fbf3dc'; g.font = 'bold 14px system-ui'; g.textAlign = 'center'; g.fillText(hi, 75, 80); }
  }
  function spin() {
    if (busy) return; const b = RBETS[rsel]; if (!stake()) return;
    busy = true; $('rspin').disabled = true; msg('No more bets…'); const res = cur, bet = amt, pick = rnum;
    const n = WHEEL[Math.random() * WHEEL.length | 0], idx = WHEEL.indexOf(n), N = WHEEL.length, t0 = performance.now(), dur = 3200, a0 = wheelA, spinTo = a0 + Math.PI * 2 * 3;
    const ballEnd = -Math.PI / 2; // ball settles at the top; the wheel turns the winning pocket under it
    const targetA = ballEnd - (idx + .5) / N * Math.PI * 2, endA = spinTo + (((targetA - spinTo) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    let lastTick = 0;
    const step = now => {
      const t = Math.min(1, (now - t0) / dur), e = 1 - (1 - t) ** 3; wheelA = a0 + (endA - a0) * e;
      const ball = ballEnd - (1 - e) * Math.PI * 10; wheel(null, ball);
      if (now - lastTick > 60 + 300 * e) { lastTick = now; snd(1200, .015, 'square'); }
      if (t < 1 && open) return requestAnimationFrame(step);
      busy = false; lastN = n; wheel(n, ballEnd); $('rspin').disabled = false;
      const won = rsel === 'num' ? n === pick : b[2](n), col = n === 0 ? 'green' : RED.has(n) ? 'red' : 'black';
      won ? payout(bet * b[1], `${n} ${col}! You win ${bet * b[1]} ${name(res).toLowerCase()}.`, res) : payout(0, `${n} ${col}. You lose ${bet}.`);
    };
    requestAnimationFrame(step);
  }

  // ---------- slots ----------
  const SYM = [['wood', 5], ['stone', 5], ['fiber', 5], ['food', 4], ['scrap', 3], ['coins', 2]];
  const P3 = { wood: 8, stone: 8, fiber: 8, food: 16, scrap: 30, coins: 80 };
  let reels = ['coins', 'coins', 'coins'];
  const roll = () => { let r = Math.random() * 24; for (const [k, w] of SYM) if ((r -= w) < 0) return k; return 'wood'; };
  function slView() {
    $('cgame').innerHTML = `<div class="slots" aria-label="Reels">${reels.map(k => `<div class="reel"><img src="${esc(o.icon(k))}" alt="${esc(name(k) || k)}"></div>`).join('')}</div>
      <div class="row"><button class="btn" id="slpull">Pull</button></div>
      <p class="fine">3 wood, stone or fiber ×8 · 3 food ×16 · 3 scrap ×30 · 3 coins ×80 · 2 coins ×6 · 1 coin gives your bet back · any other pair returns half.</p>`;
    $('slpull').onclick = pull;
  }
  function pull() {
    if (busy || !stake()) return; busy = true; $('slpull').disabled = true; msg('');
    const res = cur, bet = amt, fin = [roll(), roll(), roll()], els = [...$('cgame').querySelectorAll('.reel img')], t0 = performance.now();
    const step = now => {
      const t = now - t0;
      els.forEach((im, i) => { if (t < 700 + i * 450) { const k = SYM[(Math.random() * SYM.length) | 0][0]; im.src = o.icon(k); im.parentNode.classList.add('spin'); } else if (im.parentNode.classList.contains('spin')) { im.parentNode.classList.remove('spin'); im.src = o.icon(fin[i]); im.alt = name(fin[i]); snd(300 + i * 120, .06); } });
      if (t < 700 + 2 * 450 + 30 && open) return requestAnimationFrame(step);
      busy = false; reels = fin; $('slpull').disabled = false;
      const [a, b, c] = fin, coins = fin.filter(x => x === 'coins').length;
      let mult = 0, why = '';
      if (a === b && b === c) { mult = P3[a]; why = `Three ${name(a).toLowerCase()}!`; }
      else if (coins === 2) { mult = 6; why = 'Two coins!'; } else if (coins === 1) { mult = 1; why = 'One coin: bet back.'; }
      else if (a === b || b === c || a === c) { mult = .5; why = 'A pair: half back.'; }
      const win = Math.floor(bet * mult);
      payout(win, win ? `${why} You get ${win} ${name(res).toLowerCase()}.` : `No luck. You lose ${bet}.`, res);
    };
    requestAnimationFrame(step);
  }

  // ---------- dice: under / over / exactly 7 ----------
  let dsel = 'under', dice = [3, 4];
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const dieHTML = n => `<div class="die" aria-label="${n}">${Array.from({ length: 9 }, (_, i) => `<i${PIPS[n].includes(i) ? ' class="on"' : ''}></i>`).join('')}</div>`;
  function dcView() {
    $('cgame').innerHTML = `<div class="dice">${dice.map(dieHTML).join('')}</div>
      <div class="rbets" role="group" aria-label="Bet on">${[['under', 'Under 7', 2], ['seven', 'Exactly 7', 5], ['over', 'Over 7', 2]].map(([k, n, m]) => `<button class="btn small${k === dsel ? ' on' : ''}" data-d="${k}" aria-pressed="${k === dsel}">${n} <small>×${m}</small></button>`).join('')}</div>
      <div class="row"><button class="btn" id="droll">Roll</button></div>
      <p class="fine">Two dice. Under 7 or over 7 pays ×2. Exactly 7 pays ×5.</p>`;
    $('cgame').querySelectorAll('[data-d]').forEach(b => b.onclick = () => { if (busy) return; dsel = b.dataset.d; dcView(); });
    $('droll').onclick = rollDice;
  }
  function rollDice() {
    if (busy || !stake()) return; busy = true; $('droll').disabled = true; msg('');
    const res = cur, bet = amt, fin = [1 + (Math.random() * 6 | 0), 1 + (Math.random() * 6 | 0)], t0 = performance.now(); let lt = 0;
    const step = now => {
      const t = now - t0; if (now - lt > 70) { lt = now; dice = t < 900 ? [1 + (Math.random() * 6 | 0), 1 + (Math.random() * 6 | 0)] : fin; $('cgame').querySelector('.dice').innerHTML = dice.map(dieHTML).join(''); snd(220 + Math.random() * 200, .02); }
      if (t < 950 && open) return requestAnimationFrame(step);
      busy = false; dice = fin; dcView(); const s = fin[0] + fin[1];
      const won = dsel === 'under' ? s < 7 : dsel === 'over' ? s > 7 : s === 7, m = dsel === 'seven' ? 5 : 2;
      won ? payout(bet * m, `Rolled ${s}! You get ${bet * m} ${name(res).toLowerCase()}.`, res) : payout(0, `Rolled ${s}. You lose ${bet}.`);
    };
    requestAnimationFrame(step);
  }

  window.Casino = {
    open(opts) { if (!root) setup(); o = opts || {}; open = true; busy = false; root.hidden = false; if (bj && bj.phase !== 'play') bj = null; wallet(); tabs(); show(); $('cclose').focus(); },
    get isOpen() { return open; },
    close,
  };
})();
