// Data Arrangement: every table tab remembers where you were scrolled to.
//
// Before: switching from "Master CSV" to "Leads" and back always dropped you at the top of Master CSV,
// because all tabs share ONE scroll box (#daGridWrap) and the grid is redrawn on every switch.
// Now: each tab's scroll spot (up/down and left/right) is noted as you scroll and when you leave the tab,
// and the grid is put back at that spot when you return. A tab you have not visited yet opens at the top.
//
// The spots are also kept on THIS device (localStorage key 'sarvarcDaScroll_v1'), so a reload brings you back
// to where you were. They are deliberately NOT part of the table data: not in Saved Sessions, not in Drive,
// not shared with a teammate in live co-editing, and not in Undo. A spot only applies when the tab's id,
// column count and first column name still match, so a different table is never scrolled to a wrong place.
//
// Nothing in js/30 or js/31 is edited: this file wraps daRenderTable (same trick as js/76 and js/107).
// Redraws on the SAME tab (typing, sorting, filtering) are left exactly as they were.
(function () {
  'use strict';
  if (typeof daRenderTable !== 'function' || typeof daState === 'undefined') return;

  var KEY = 'sarvarcDaScroll_v1';
  var SAVE_MS = 300;

  function load() {
    try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); return (o && typeof o === 'object') ? o : {}; }
    catch (e) { return {}; }
  }
  var spots = load();      // tab id -> { t: top, l: left, c: column count, h: first column name }
  var lastId = null;       // which tab the grid on screen belongs to
  var lastSig = null;      // { c, h } of that tab
  var pending = null;      // a restore waiting for the module to be on screen after a reload
  var timer = 0;
  var bound = null;        // the scroll box we already listen to

  function wrapEl() { return document.getElementById('daGridWrap'); }
  function activeDs() {
    var list = (daState && daState.datasets) || [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === daState.activeId) return list[i];
    return null;
  }
  function sigOf(ds) { return { c: ds.headers.length, h: String(ds.headers[0] == null ? '' : ds.headers[0]) }; }
  function fits(s, ds) { return !!s && s.c === ds.headers.length && s.h === String(ds.headers[0] == null ? '' : ds.headers[0]); }

  function persist() {
    try {
      var live = {}, list = (daState && daState.datasets) || [];
      list.forEach(function (d) { if (d && spots[d.id]) live[d.id] = spots[d.id]; });
      spots = live;   // tabs that no longer exist are dropped
      localStorage.setItem(KEY, JSON.stringify(spots));
    } catch (e) { /* storage full or blocked: the in-page memory still works */ }
  }
  function note(id, sig, wrap) {
    if (!id || !sig || !wrap || !(wrap.clientHeight > 0)) return;   // a hidden module reads 0: do not store that
    spots[id] = { t: Math.round(wrap.scrollTop), l: Math.round(wrap.scrollLeft), c: sig.c, h: sig.h };
  }
  function later() {
    if (timer) return;
    timer = setTimeout(function () { timer = 0; note(lastId, lastSig, wrapEl()); persist(); }, SAVE_MS);
  }
  function putBack(wrap, s) {
    wrap.scrollTop = s ? s.t : 0;
    wrap.scrollLeft = s ? s.l : 0;
    // Big tables draw only the rows near the view, so redraw them for the restored spot.
    try { if (typeof daVirt !== 'undefined' && daVirt && typeof daVirtRepaint === 'function') daVirtRepaint(true); } catch (e) { /* the scroll listener will catch up */ }
  }

  // After a reload the module is usually hidden when the table is first drawn; finish the restore once it has a size.
  function bind(wrap) {
    if (!wrap || bound === wrap) return;
    bound = wrap;
    wrap.addEventListener('scroll', later, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(function () {
        var w = wrapEl(), ds = activeDs();
        if (!pending || !w || !(w.clientHeight > 0)) return;
        var p = pending; pending = null;
        if (ds && ds.id === p.id && w.scrollTop === 0 && w.scrollLeft === 0) putBack(w, p.s);
      }).observe(wrap);
    }
  }

  var baseRender = daRenderTable;
  daRenderTable = function () {
    var wrap = wrapEl();
    var ds = activeDs();
    var curId = ds ? ds.id : null;
    var switched = curId !== lastId;

    // The grid on screen still belongs to the tab we are leaving, so its scroll spot is still true here.
    if (switched && lastId) { note(lastId, lastSig, wrap); persist(); }
    if (switched) pending = null;

    var out = baseRender.apply(this, arguments);

    if (wrap) bind(wrap);
    if (switched && wrap && curId) {
      var s = fits(spots[curId], ds) ? spots[curId] : null;
      if (s && !(wrap.clientHeight > 0)) pending = { id: curId, s: s };
      else putBack(wrap, s);
    }

    lastId = curId;
    lastSig = ds ? sigOf(ds) : null;
    return out;
  };

  try { window.addEventListener('pagehide', function () { note(lastId, lastSig, wrapEl()); persist(); }); } catch (e) { /* no window events */ }

  window.daRememberScroll = { spots: function () { return spots; }, forget: function () { spots = {}; try { localStorage.removeItem(KEY); } catch (e) {} } };
})();
