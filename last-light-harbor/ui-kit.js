/* =====================================================================
   Last Light Harbor - in-game menu kit (sprite handoff v11)
   Load once, after game.js:   <script src="ui-kit.js" defer></script>
   1. Pages instead of scrolling: long lists inside menus (recipes, the title's
      how-to-play list, settings, leaderboard, saves) are split into pages that
      fit the card, with < 1/3 > buttons, swipe, PageUp/PageDown and [ ].
      It watches the DOM, so the game can keep rebuilding #menubody as it does now.
   2. Landscape on phones: the first tap goes fullscreen and locks landscape
      (Android/Chrome). Where a lock is impossible (iPhone Safari) a
      "turn your phone sideways" screen covers the game in portrait.
   Game hooks:  LLH_UI.onPortrait = (isPortrait) => { if (isPortrait) pause(); }
                LLH_UI.page(+1 | -1)  e.g. from gamepad LB/RB while a menu is open
                LLH_UI.relayout()     after changing a menu's content by hand
   ===================================================================== */
(() => {
  "use strict";
  const D = document;
  const TARGETS = [
    "#title .card > ul",
    "#howto ul", // this game keeps its list folded
    "#menubody > .recipes",
    "#settings .pgbody",
    "ol.board",
    "#svlist",
    "#winstats",
    "#topts",
  ];
  const WRAP = ["#settings"];          // cards whose middle part becomes one paged block
  const S = new WeakMap();             // container -> state
  let queued = 0;

  // ---------------------------------------------------------------- pages
  function wrapCards() {
    for (const sel of WRAP) {
      const card = D.querySelector(sel + " .card");
      if (!card || card.querySelector(":scope > .pgbody")) continue;
      const kids = [...card.children];
      const last = kids[kids.length - 1];
      const body = D.createElement("div");
      body.className = "pgbody";
      for (const k of kids) {
        if (k === kids[0] && k.tagName === "H2") continue;
        if (k === last && k.classList.contains("row")) continue;
        body.appendChild(k);
      }
      card.insertBefore(body, last.classList.contains("row") ? last : null);
    }
  }

  function pagerFor() {
    const p = D.createElement("div");
    p.className = "pager";
    p.setAttribute("role", "group");
    p.setAttribute("aria-label", "Pages");
    p.innerHTML = '<button type="button" class="btn pg-prev" aria-label="Previous page"></button>' +
                  '<span class="pg-n" aria-live="polite"></span>' +
                  '<button type="button" class="btn pg-next" aria-label="Next page"></button>';
    return p;
  }

  // the game rewrites #menubody, so state and pager belong to that host, not to the list itself
  const hostOf = el => (el.parentElement && el.parentElement.id === "menubody" ? el.parentElement : el);

  function state(el) {
    const host = hostOf(el);
    let s = S.get(host);
    if (!s) {
      s = { page: 0, n: 1, key: "", rows: [], el };
      const old = host.nextElementSibling;
      s.pager = old && old.classList.contains("pager") ? old : pagerFor();
      if (s.pager !== old) host.after(s.pager);
      s.pager.querySelector(".pg-prev").addEventListener("click", () => go(s.el, -1));
      s.pager.querySelector(".pg-next").addEventListener("click", () => go(s.el, 1));
      S.set(host, s);
    }
    if (!el._pgSwipe) {
      el._pgSwipe = 1;
      let x0 = null, y0 = 0;
      el.addEventListener("pointerdown", e => { x0 = e.clientX; y0 = e.clientY; });
      el.addEventListener("pointerup", e => {
        if (x0 === null) return;
        const dx = e.clientX - x0, dy = e.clientY - y0;
        x0 = null;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) go(el, dx < 0 ? 1 : -1);
      });
    }
    s.el = el;
    return s;
  }

  // blocks taller than half a page (a settings group, say) are split into their own children
  const ATOMIC = /(^|\s)(rec|inv|row|ltabs|field|chk|pager)(\s|$)/;
  function units(el, H, out) {
    for (const k of el.children) {
      if (k.classList.contains("pager")) continue;
      if (getComputedStyle(k).display === "none") continue;
      const split = k.children.length > 1 && /^(DIV|SECTION|FIELDSET|FORM|DETAILS)$/.test(k.tagName) &&
                    !ATOMIC.test(k.className) && k.offsetHeight > H * 0.5;
      if (split) units(k, H, out); else out.push(k);
    }
    return out;
  }

  function layout(el) {
    const s = state(el);
    for (const k of el.querySelectorAll(".pg-off")) k.classList.remove("pg-off");
    el.style.overflowY = "";
    s.pager.hidden = false;                       // measure with the pager's room taken
    const H = el.clientHeight;
    if (!H || el.scrollHeight <= H + 2 || !el.children.length) {
      s.pager.hidden = true; s.n = 1; s.rows = []; s.units = []; return;
    }
    // group units into rows (grid items on one row share a top), then rows into pages
    const box = el.getBoundingClientRect(), top0 = box.top, z = box.height / el.offsetHeight || 1; // z: a menu is measured while it still grows into place
    const rows = [];
    s.units = units(el, H, []);
    for (const k of s.units) {
      const r0 = k.getBoundingClientRect();
      const t = (r0.top - top0) / z, b = (r0.bottom - top0) / z;
      const r = rows.find(r => Math.abs(r.t - t) < 3);
      if (r) { r.items.push(k); r.b = Math.max(r.b, b); } else rows.push({ t, b, items: [k] });
    }
    rows.sort((a, b) => a.t - b.t);
    const cs = getComputedStyle(el);
    const room = H - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
    const pages = [[]];
    let start = rows.length ? rows[0].t : 0;
    // a short heading row ("Ranged", "Thrown") never ends a page: it moves on with its list
    const isHead = r => r.items.length === 1 && (/^H\d$/.test(r.items[0].tagName) ||
      (r.items[0].tagName === "P" && r.items[0].textContent.trim().length < 32));
    rows.forEach((r, i) => {
      let pg = pages[pages.length - 1];
      if (r.b - start > room && pg.length) {
        const prev = rows[i - 1];
        let carry = [];
        if (prev && isHead(prev) && pg.length > prev.items.length) {
          carry = prev.items;
          pages[pages.length - 1] = pg.slice(0, pg.length - carry.length);
        }
        pages.push(carry.slice());
        start = carry.length ? prev.t : r.t;
        pg = pages[pages.length - 1];
      }
      pg.push(...r.items);
    });
    s.rows = pages;
    s.n = pages.length;
    const key = (el.firstElementChild && el.firstElementChild.textContent.slice(0, 40)) || "";
    if (key !== s.key) { s.key = key; s.page = 0; }
    show(el, s, 0);
  }

  // one block that is taller than the whole page (very large text on a small phone) can still be scrolled to its end
  function fitCheck(el) { el.style.overflowY = ""; el.scrollTop = 0; if (el.scrollHeight > el.clientHeight + 2) el.style.overflowY = "auto"; }

  function show(el, s, dir) {
    s.page = Math.max(0, Math.min(s.n - 1, s.page));
    const on = new Set(s.rows[s.page] || []);
    for (const k of s.units) k.classList.toggle("pg-off", !on.has(k));
    for (const k of s.units) { const w = k.parentElement; if (w !== el) w.classList.remove("pg-off"); }
    for (const k of s.units) { const w = k.parentElement; if (w !== el && ![...w.children].some(c => !c.classList.contains("pg-off"))) w.classList.add("pg-off"); } // a group with nothing on this page takes no room
    fitCheck(el);
    s.pager.querySelector(".pg-n").textContent = (s.page + 1) + " / " + s.n;
    s.pager.querySelector(".pg-prev").disabled = s.page === 0;
    s.pager.querySelector(".pg-next").disabled = s.page === s.n - 1;
    if (dir) {
      el.style.setProperty("--pg-dx", (dir > 0 ? 14 : -14) + "px");
      el.classList.remove("pg-in"); void el.offsetWidth; el.classList.add("pg-in");
    }
  }

  function go(el, dir) {
    const s = S.get(hostOf(el));
    if (!s || s.n < 2) return false;
    const p = s.page + dir;
    if (p < 0 || p >= s.n) return false;
    s.page = p;
    show(el, s, dir);
    return true;
  }

  function visibleTargets() {
    const out = [];
    for (const sel of TARGETS) for (const el of D.querySelectorAll(sel)) {
      const over = el.closest(".over");
      if (over && !over.hidden) out.push(el);
    }
    return out;
  }

  function relayout() {
    queued = 0;
    wrapCards();
    for (const el of visibleTargets()) layout(el);
  }
  function soon() { if (!queued) queued = requestAnimationFrame(relayout); }

  function topOver() {
    const open = [...D.querySelectorAll(".over")].filter(o => !o.hidden);
    return open[open.length - 1];
  }
  function page(dir) {
    const o = topOver();
    if (!o) return false;
    const el = visibleTargets().find(e => o.contains(e) && (S.get(hostOf(e)) || {}).n > 1);
    return el ? go(el, dir) : false;
  }

  D.addEventListener("keydown", e => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const dir = { PageDown: 1, "]": 1, PageUp: -1, "[": -1 }[e.key];
    if (dir && page(dir)) e.preventDefault();
  });

  new MutationObserver(recs => {
    for (const r of recs) {
      const t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (!t || (t.closest && t.closest(".pager"))) continue;
      if (t.closest(".over")) { soon(); return; }
    }
  }).observe(D.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden", "open"] });
  addEventListener("resize", soon);
  addEventListener("load", soon);
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(soon);

  // ---------------------------------------------------------------- landscape
  const phone = matchMedia("(pointer:coarse) and (max-width:900px), (pointer:coarse) and (max-height:500px)");
  const portrait = matchMedia("(orientation:portrait) and (pointer:coarse) and (max-width:600px)");
  const cover = D.createElement("div");
  cover.id = "llh-rotate";
  cover.setAttribute("role", "alert");
  cover.innerHTML = '<div class="ph" aria-hidden="true"></div><b>Turn your phone sideways</b>' +
                    "<small>Last Light Harbor plays in landscape. The game is paused until you turn it.</small>";
  D.body.appendChild(cover);

  let tried = false;
  function lockLandscape() {
    if (!phone.matches || tried) return;
    tried = true;
    const el = D.documentElement;
    const lock = () => screen.orientation && screen.orientation.lock ? screen.orientation.lock("landscape").catch(() => {}) : 0;
    const fs = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!D.fullscreenElement && fs) {
      try { Promise.resolve(fs.call(el, { navigationUI: "hide" })).then(lock, lock); } catch (_) { lock(); }
    } else lock();
  }
  addEventListener("pointerup", lockLandscape, true);
  D.addEventListener("fullscreenchange", () => { if (!D.fullscreenElement) tried = false; });

  function portraitChanged() {
    const p = portrait.matches;
    D.documentElement.classList.toggle("llh-portrait", p);
    if (typeof API.onPortrait === "function") API.onPortrait(p);
    D.dispatchEvent(new CustomEvent("llh-portrait", { detail: p }));
    if (!p) soon();
  }
  portrait.addEventListener ? portrait.addEventListener("change", portraitChanged) : portrait.addListener(portraitChanged);

  const API = { page, relayout: soon, onPortrait: null, lockLandscape: () => { tried = false; lockLandscape(); } };
  window.LLH_UI = API;
  soon();
  setTimeout(portraitChanged, 0);
})();
