// Data Arrangement tabs: rename (double click / double tap) and drag to reposition.
//
// Nothing here has its own storage. A tab's name is dataset.name and a tab's place is its place in
// daState.datasets, and both are already saved by daPersist() under 'sarvarcDaState_v1'. That key is
// part of SM_MODULE_STORAGE.dataarrange (js/12), so Saved Sessions, Drive sync and Undo carry the new
// names and the new order with no extra work.
//
// This file wraps daRenderTabs (same trick as js/76): after the normal tab bar is drawn, each tab is
// matched to its dataset(s) and given rename + drag.
(function () {
  'use strict';

  var MAX_NAME = 60;
  var HOLD_MS = 350;      // touch: press and hold this long before a tab picks up
  var MOVE_PX = 5;        // mouse: how far to move before a press counts as a drag
  var DOUBLE_MS = 450;    // two taps on the same tab within this = rename

  var lastTap = { key: null, t: 0 };
  var drag = null;

  function str(v) { return String(v == null ? '' : v); }
  function lc(v) { return str(v).trim().toLowerCase(); }
  function tSuf() { return (typeof DA_TABLE_SUFFIX === 'string') ? DA_TABLE_SUFFIX : ' \u2014 Table'; }
  function pSuf() { return (typeof DA_PROSE_SUFFIX === 'string') ? DA_PROSE_SUFFIX : ' \u2014 Content found on the page'; }
  function note(msg, kind) { try { if (typeof toast === 'function') toast(msg, kind || 'info'); } catch (e) { /* toast is a nicety */ } }

  // ── 1. Which tab on screen is which dataset ───────────────────────────────────────────
  // Same pairing rule as daRenderTabs: a "... Table" + "... Content found" pair is ONE tab.
  function units() {
    var list = (typeof daState !== 'undefined' && daState.datasets) || [];
    var out = [], seen = {}, T = tSuf(), P = pSuf();
    list.forEach(function (d) {
      if (!d || seen[d.id]) return;
      var nm = str(d.name), base = null, kind = null;
      if (nm.endsWith(T)) { base = nm.slice(0, -T.length); kind = 'table'; }
      else if (nm.endsWith(P)) { base = nm.slice(0, -P.length); kind = 'prose'; }
      var partner = base ? list.find(function (x) { return x && x.id !== d.id && x.name === base + (kind === 'table' ? P : T); }) : null;
      if (base && partner) {
        var tbl = kind === 'table' ? d : partner, pro = kind === 'table' ? partner : d;
        seen[tbl.id] = true; seen[pro.id] = true;
        out.push({ group: true, base: base, table: tbl, prose: pro, ids: [tbl.id, pro.id], key: tbl.id });
      } else {
        seen[d.id] = true;
        out.push({ group: false, ds: d, ids: [d.id], key: d.id });
      }
    });
    return out;
  }

  function unitEls(wrap) {
    return Array.prototype.filter.call(wrap.children, function (el) {
      return el.classList && (el.classList.contains('da-tab') || el.classList.contains('da-tab-group'));
    });
  }
  function elForKey(key) {
    var wrap = document.getElementById('daTabs'); if (!wrap) return null;
    var els = unitEls(wrap);
    for (var i = 0; i < els.length; i++) if (els[i].getAttribute('data-da-key') === key) return els[i];
    return null;
  }
  function unitForKey(key) {
    var us = units();
    for (var i = 0; i < us.length; i++) if (us[i].key === key) return us[i];
    return null;
  }

  // ── 2. Saving (instant, so a session saved right after a change never misses it) ──────
  function flushNow() {
    try {
      if (window.__sarvarcStorageSwap) return; // a session is being loaded or cleared: do not write over it
      localStorage.setItem(DA_STORAGE_KEY, JSON.stringify({
        datasets: daState.datasets, activeId: daState.activeId, interconnect: !!daState.interconnect, idCounter: daIdCounter
      }));
    } catch (e) { /* daPersist will try again */ }
  }

  // ── 3. Reorder ──────────────────────────────────────────────────────────────────────
  // insertBefore = position in the current tab list (0 = first, n = after the last tab).
  // A Table + Content pair moves as one tab. Returns false when nothing would change.
  function moveUnit(u, insertBefore) {
    var us = units(), from = -1;
    for (var i = 0; i < us.length; i++) if (us[i].key === u.key) { from = i; break; }
    if (from < 0 || insertBefore == null) return false;
    var to = insertBefore > from ? insertBefore - 1 : insertBefore;
    if (to === from) return false;
    var list = us.slice(), item = list.splice(from, 1)[0];
    list.splice(to, 0, item);
    var pos = {}, byId = {};
    daState.datasets.forEach(function (d, k) { pos[d.id] = k; byId[d.id] = d; });
    var next = [];
    list.forEach(function (x) {
      x.ids.slice().sort(function (a, b) { return pos[a] - pos[b]; }).forEach(function (id) { next.push(byId[id]); });
    });
    daState.datasets = next;
    return true;
  }

  // ── 4. Rename ───────────────────────────────────────────────────────────────────────
  function cleanName(raw) {
    // A straight apostrophe would end a quoted formula reference early, so it becomes a curly one.
    return str(raw).replace(/\s+/g, ' ').trim().replace(/'/g, '\u2019').slice(0, MAX_NAME).trim();
  }

  // Formulas that reach into another tab write it as 'Tab name'!A1:A9. Point them at the new name.
  function rewriteFormula(f, olds, news) {
    var out = f.replace(/'([^']*)'(\s*!)/g, function (m, nm, bang) {
      var k = lc(nm);
      for (var i = 0; i < olds.length; i++) if (lc(olds[i]) === k) return "'" + news[i] + "'" + bang;
      return m;
    });
    olds.forEach(function (o, i) {
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(o)) return;
      var re = new RegExp("(^|[^A-Za-z0-9_'])" + o + "(\\s*!)", 'gi');
      out = out.replace(re, function (m, pre, bang) { return pre + "'" + news[i] + "'" + bang; });
    });
    return out;
  }
  function rewriteAllFormulas(olds, news) {
    var n = 0;
    daState.datasets.forEach(function (d) {
      (d.rows || []).forEach(function (r) {
        for (var c = 0; c < r.length; c++) {
          var v = r[c];
          if (typeof v === 'string' && v.charAt(0) === '=') {
            var nv = rewriteFormula(v, olds, news);
            if (nv !== v) { r[c] = nv; n++; }
          }
        }
      });
    });
    return n;
  }

  // Returns true when the name really changed (and the tab bar was redrawn).
  function renameUnit(u, raw) {
    var nm = cleanName(raw); if (!nm) return false;
    var T = tSuf(), P = pSuf();
    var current = u.group ? u.base : str(u.ds.name);
    if (nm === current) return false;

    var taken = {};
    daState.datasets.forEach(function (d) { if (d && u.ids.indexOf(d.id) < 0) taken[lc(d.name)] = true; });
    function clash(x) { return u.group ? (taken[lc(x + T)] || taken[lc(x + P)]) : taken[lc(x)]; }
    var final = nm, k = 2;
    while (clash(final)) { final = nm + ' (' + k + ')'; k++; }
    if (final === current) return false;

    var olds = u.group ? [str(u.table.name), str(u.prose.name)] : [str(u.ds.name)];
    var news = u.group ? [final + T, final + P] : [final];
    if (u.group) { u.table.name = news[0]; u.prose.name = news[1]; } else { u.ds.name = final; }

    var fixed = 0;
    try { fixed = rewriteAllFormulas(olds, news); } catch (e) { console.warn('[Data Arrangement] could not update formulas after rename', e); }
    daState.datasets.forEach(function (d) { d._calcCache = new Map(); });

    daRenderTabs();   // redraws the bar and calls daPersist (history, localStorage, live co-editing)
    try { if (typeof daRenderTable === 'function') daRenderTable(); } catch (e) { /* grid redraw is cosmetic here */ }
    flushNow();
    if (final !== nm) note('That name was taken, so this tab is now "' + final + '".', 'info');
    else if (fixed) note('Renamed. ' + fixed + (fixed === 1 ? ' formula' : ' formulas') + ' that pointed at it now use the new name.', 'info');
    return true;
  }

  function startRename(el, u) {
    if (!el || el.querySelector('.da-tab-rename')) return;
    var nameEl = u.group ? el.querySelector('.da-tab-group-name') : el.querySelector('.da-tab-name');
    if (!nameEl) return;
    var current = u.group ? u.base : str(u.ds.name);

    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'da-tab-rename';
    input.value = current;
    input.maxLength = MAX_NAME;
    input.setAttribute('aria-label', 'Rename this table');
    input.setAttribute('spellcheck', 'false');
    nameEl.style.display = 'none';
    nameEl.parentNode.insertBefore(input, nameEl);

    ['click', 'dblclick', 'mousedown', 'pointerdown', 'keydown', 'keyup', 'keypress'].forEach(function (ev) {
      input.addEventListener(ev, function (e) { e.stopPropagation(); });
    });

    var finished = false;
    function finish(commit) {
      if (finished) return; finished = true;
      var changed = commit && renameUnit(u, input.value);
      if (!changed) {
        if (input.parentNode) input.parentNode.removeChild(input);
        nameEl.style.display = '';
      }
    }
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', function () { finish(true); });
    input.focus();
    input.select();
  }

  // ── 5. Drag ─────────────────────────────────────────────────────────────────────────
  function blockTouch(e) { if (drag && drag.on && e.cancelable) e.preventDefault(); }

  function onDown(e, el, u) {
    if (drag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest && e.target.closest('.da-tab-close, .da-tab-switch-btn, .da-tab-rename')) return;
    if (el.querySelector('.da-tab-rename')) return;
    drag = {
      el: el, u: u, pid: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY,
      touch: e.pointerType === 'touch', on: false, timer: null, target: null
    };
    if (drag.touch) drag.timer = setTimeout(function () { if (drag && !drag.on) begin(); }, HOLD_MS);
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onCancel, true);
  }

  function begin() {
    drag.on = true;
    if (drag.timer) { clearTimeout(drag.timer); drag.timer = null; }
    drag.el.classList.add('da-tab-dragging');
    var wrap = document.getElementById('daTabs'); if (wrap) wrap.classList.add('da-tabs-sorting');
    document.addEventListener('touchmove', blockTouch, { passive: false });
    try { if (drag.touch && navigator.vibrate) navigator.vibrate(10); } catch (e) { /* not supported */ }
    try { window.getSelection().removeAllRanges(); } catch (e) { /* nothing selected */ }
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    drag.x = e.clientX; drag.y = e.clientY;
    var dx = drag.x - drag.x0, dy = drag.y - drag.y0;
    if (!drag.on) {
      var far = Math.abs(dx) > MOVE_PX || Math.abs(dy) > MOVE_PX;
      if (drag.touch) { if (far) cleanup(); return; } // finger moved before the hold finished: it is a scroll
      if (!far) return;
      begin();
    }
    if (e.cancelable) e.preventDefault();
    drag.el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    updateTarget();
  }

  function updateTarget() {
    var wrap = document.getElementById('daTabs'); if (!wrap || !drag) return;
    var els = unitEls(wrap), best = null, bd = 1e9;
    els.forEach(function (el, i) {
      if (el === drag.el) return;
      var r = el.getBoundingClientRect();
      var dy = drag.y < r.top ? r.top - drag.y : (drag.y > r.bottom ? drag.y - r.bottom : 0);
      var dx = drag.x < r.left ? r.left - drag.x : (drag.x > r.right ? drag.x - r.right : 0);
      var d = dy * 4 + dx; // same row wins over a nearer tab on another row
      if (d < bd) { bd = d; best = { i: i, r: r }; }
    });
    var marker = wrap.querySelector('.da-tab-drop');
    if (!best) { drag.target = null; if (marker) marker.style.display = 'none'; return; }
    var before = drag.x < best.r.left + best.r.width / 2;
    drag.target = before ? best.i : best.i + 1;
    if (!marker) { marker = document.createElement('div'); marker.className = 'da-tab-drop'; wrap.appendChild(marker); }
    var wr = wrap.getBoundingClientRect();
    marker.style.display = 'block';
    marker.style.left = ((before ? best.r.left - 4 : best.r.right + 3) - wr.left) + 'px';
    marker.style.top = (best.r.top - wr.top) + 'px';
    marker.style.height = best.r.height + 'px';
  }

  function swallowNextClick() {
    var h = function (ev) { ev.stopPropagation(); ev.preventDefault(); document.removeEventListener('click', h, true); };
    document.addEventListener('click', h, true);
    setTimeout(function () { document.removeEventListener('click', h, true); }, 80);
  }

  function cleanup() {
    if (!drag) return;
    if (drag.timer) clearTimeout(drag.timer);
    document.removeEventListener('pointermove', onMove, true);
    document.removeEventListener('pointerup', onUp, true);
    document.removeEventListener('pointercancel', onCancel, true);
    document.removeEventListener('touchmove', blockTouch, { passive: false });
    if (drag.el) { drag.el.classList.remove('da-tab-dragging'); drag.el.style.transform = ''; }
    var wrap = document.getElementById('daTabs');
    if (wrap) {
      wrap.classList.remove('da-tabs-sorting');
      var m = wrap.querySelector('.da-tab-drop'); if (m && m.parentNode) m.parentNode.removeChild(m);
    }
    drag = null;
  }

  function onUp(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    var was = drag.on, target = drag.target, u = drag.u;
    cleanup();
    if (!was) return;
    swallowNextClick();
    if (target != null && moveUnit(u, target)) { daRenderTabs(); flushNow(); }
  }
  function onCancel(e) { if (drag && e.pointerId === drag.pid) cleanup(); }

  // ── 6. Hook into the tab bar ────────────────────────────────────────────────────────
  function wire(el, u) {
    el.setAttribute('data-da-key', u.key);
    el.classList.add('da-tab-sortable');
    var tip = 'Double click to rename. Drag to move.';
    var nameEl = u.group ? el.querySelector('.da-tab-group-name') : el.querySelector('.da-tab-name');
    if (nameEl) nameEl.title = (nameEl.title ? nameEl.title + '\n' : '') + tip;

    el.addEventListener('pointerdown', function (e) { onDown(e, el, u); });
    el.addEventListener('contextmenu', function (e) { if (drag && drag.on) e.preventDefault(); });
    el.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.da-tab-close, .da-tab-switch-btn, .da-tab-rename')) return;
      var now = Date.now();
      if (lastTap.key === u.key && now - lastTap.t < DOUBLE_MS) {
        lastTap.key = null;
        // The first click may have redrawn the bar, so look the tab up again.
        startRename(elForKey(u.key) || el, unitForKey(u.key) || u);
      } else {
        lastTap.key = u.key; lastTap.t = now;
      }
    });
  }

  function decorate() {
    var wrap = document.getElementById('daTabs'); if (!wrap) return;
    var els = unitEls(wrap), us = units();
    if (els.length !== us.length) return; // bar and data disagree: leave the plain bar alone
    els.forEach(function (el, i) { wire(el, us[i]); });
  }

  if (typeof daRenderTabs === 'function') {
    var baseRender = daRenderTabs;
    daRenderTabs = function () {
      var r = baseRender.apply(this, arguments);
      try { decorate(); } catch (e) { console.warn('[Data Arrangement] tab rename/drag could not attach', e); }
      return r;
    };
    try { decorate(); } catch (e) { /* bar not drawn yet */ }
  }

  window.daTabTools = { units: units, moveUnit: moveUnit, renameUnit: renameUnit, rewriteFormula: rewriteFormula, cleanName: cleanName, flush: flushNow };
})();
