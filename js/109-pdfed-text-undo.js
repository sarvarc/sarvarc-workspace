// ─── PDF EDITOR: TEXT EDITS NOW COUNT AS UNDO STEPS ──────────────────────────
// Problem this fixes: typing in a text box, and changing its font, size, colour,
// bold/italic/underline, bullets, alignment, spacing or opacity, were never put
// into the undo history. Ctrl+Z only knows recorded steps, so it skipped past all
// of those and undid the last RECORDED thing, which is often a big one such as
// "Add custom page" or "Paste structured text". That is why a whole page vanished.
//
// This file records those edits with the SAME history every other action uses
// (pushAppHistory), so Ctrl+Z always walks back through what you really did last.
// It wraps the existing toolbar functions, so no other file needs to change.
// Quick repeated changes (dragging a size slider, typing) are joined into ONE step.
(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  var BURST_MS = 900;     // repeated changes closer than this join one undo step
  var TYPING_GAP_MS = 2000; // a pause this long while typing starts a new undo step
  var STYLE_KEYS = ['text', 'html', 'fontFamily', 'fontSize', 'color', 'bold', 'italic', 'underline',
    'align', 'bullet', 'letterSpacing', 'opacity', 'gradient', 'link'];
  var ALIGN_KEYS = STYLE_KEYS.concat(['x', 'y', 'w']);
  var TEXT_KEYS = ['text', 'html', 'bullet'];

  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

  function snap(item, keys) {
    var s = {};
    keys.forEach(function (k) { if (Object.prototype.hasOwnProperty.call(item, k)) s[k] = clone(item[k]); });
    return s;
  }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  function restore(item, keys, s) {
    keys.forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(s, k)) item[k] = clone(s[k]); else delete item[k];
    });
  }

  // Finds which page an item lives on RIGHT NOW (page numbers can change after
  // inserting, deleting or reordering pages, so a number remembered earlier is not safe).
  function pageIndexOf(item) {
    if (typeof pdfed === 'undefined' || !pdfed.pages) return -1;
    for (var i = 0; i < pdfed.pages.length; i++) {
      var list = pdfed.pages[i] && pdfed.pages[i].placedTexts;
      if (list && list.indexOf(item) > -1) return i;
    }
    return -1;
  }

  async function showItems(items) {
    var idx = items.length ? pageIndexOf(items[0]) : -1;
    if (idx < 0) return; // the box is gone (for example its page was deleted); nothing to show
    try {
      if (typeof teState !== 'undefined' && teState.active && typeof pdfedCancelTextEdit === 'function') pdfedCancelTextEdit();
      if (typeof pdfedGoto === 'function' && pdfed.active !== idx) await pdfedGoto(idx);
      if (typeof pdfedMarkModified === 'function') pdfedMarkModified(idx);
      if (typeof pdfedRenderPlacedTexts === 'function') pdfedRenderPlacedTexts(idx);
    } catch (e) { console.warn('[text undo]', e); }
  }

  // One undo step covering one or more text boxes. `rec.after` is kept up to date
  // while the burst is still going, so Redo always brings back the final result.
  function makeRecord(label, items, keys, before, after) {
    var rec = { label: label, items: items, keys: keys, before: before, after: after, t: Date.now() };
    pushAppHistory({
      label: label,
      undo: function () { rec.items.forEach(function (it, i) { restore(it, rec.keys, rec.before[i]); }); return showItems(rec.items); },
      redo: function () { rec.items.forEach(function (it, i) { restore(it, rec.keys, rec.after[i]); }); return showItems(rec.items); }
    });
    rec.entry = appHistory[appHistory.length - 1];
    return rec;
  }

  var burst = null; // { id, rec }

  function recordChange(id, label, items, keys, before) {
    var after = items.map(function (it) { return snap(it, keys); });
    var now = Date.now();
    if (burst && burst.id === id && now - burst.rec.t < BURST_MS &&
        appHistory[appHistory.length - 1] === burst.rec.entry) {
      burst.rec.after = after; burst.rec.t = now; return;
    }
    if (same(before, after)) return; // nothing really changed
    burst = { id: id, rec: makeRecord(label, items, keys, before, after) };
  }

  // Wraps a toolbar function so every use of it becomes an undo step.
  function wrap(name, label, keys, pickItems) {
    var orig = window[name];
    if (typeof orig !== 'function' || orig.__textUndo) return;
    var w = function () {
      var items = [];
      try { items = pickItems.apply(null, arguments) || []; } catch (e) { items = []; }
      var before = items.map(function (it) { return snap(it, keys); });
      var out = orig.apply(this, arguments);
      if (items.length) {
        var id = name + ':' + items.map(function (it) { return it.id; }).join(',');
        recordChange(id, label, items, keys, before);
      }
      return out;
    };
    w.__textUndo = true;
    window[name] = w;
  }

  function currentItem() {
    return (typeof pdfedPtxtTb !== 'undefined' && pdfedPtxtTb.item) ? [pdfedPtxtTb.item] : [];
  }
  function selectedOrCurrent() {
    try {
      if (typeof pdfedSelected !== 'undefined' && pdfedSelected.size >= 2 && pdfed.active >= 0) {
        var pg = pdfed.pages[pdfed.active];
        return ((pg && pg.placedTexts) || []).filter(function (t) { return pdfedSelected.has(t.id); });
      }
    } catch (e) { /* fall through */ }
    return currentItem();
  }

  function install() {
    wrap('pdfedPtxtSetFont', 'Change font', STYLE_KEYS, currentItem);
    wrap('pdfedPtxtSetSize', 'Change text size', STYLE_KEYS, currentItem);
    wrap('pdfedPtxtSetSpacing', 'Change letter spacing', STYLE_KEYS, currentItem);
    wrap('pdfedPtxtSetOpacity', 'Change text opacity', STYLE_KEYS, currentItem);
    wrap('pdfedPtxtToggleStyle', 'Change text style', STYLE_KEYS, currentItem);
    wrap('pdfedPtxtToggleBullet', 'Toggle bullets', STYLE_KEYS, currentItem);
    wrap('pdfedPtxtApplyColor', 'Change text colour', STYLE_KEYS, currentItem);
    wrap('pdfedPtxtSetAlign', 'Align text', ALIGN_KEYS, selectedOrCurrent);
    if (typeof installLinksAndGradients === 'function') installLinksAndGradients();
  }


  // ── Links and gradient fills ──────────────────────────────────────────────
  function gradItem() {
    var st = (typeof pdfedPtxtGradState !== 'undefined') ? pdfedPtxtGradState : null;
    var it = (st && st.item) || ((typeof pdfedPtxtTb !== 'undefined') ? pdfedPtxtTb.item : null);
    return it ? [it] : [];
  }
  function linkTarget() {
    var st = (typeof pdfedLinkModalState !== 'undefined') ? pdfedLinkModalState : null;
    if (st && st.mode === 'place') return []; // a brand new link box is handled below
    return currentItem();
  }
  // A brand new link box: undo removes it, redo puts the same box back.
  function recordAdded(pg, added, label) {
    pushAppHistory({
      label: label,
      undo: function () {
        added.forEach(function (it) { var i = (pg.placedTexts || []).indexOf(it); if (i > -1) pg.placedTexts.splice(i, 1); });
        return showPage(pg);
      },
      redo: function () {
        pg.placedTexts = pg.placedTexts || [];
        added.forEach(function (it) { if (pg.placedTexts.indexOf(it) < 0) pg.placedTexts.push(it); });
        return showPage(pg);
      }
    });
  }
  async function showPage(pg) {
    var idx = (typeof pdfed !== 'undefined' && pdfed.pages) ? pdfed.pages.indexOf(pg) : -1;
    if (idx < 0) return;
    try {
      if (typeof pdfedGoto === 'function' && pdfed.active !== idx) await pdfedGoto(idx);
      if (typeof pdfedMarkModified === 'function') pdfedMarkModified(idx);
      if (typeof pdfedRenderPlacedTexts === 'function') pdfedRenderPlacedTexts(idx);
    } catch (e) { console.warn('[text undo]', e); }
  }
  function wrapPlaceLink() {
    var name = 'pdfedLinkModalManualInsert';
    var orig = window[name];
    if (typeof orig !== 'function' || orig.__placeUndo) return;
    var w = function () {
      var placing = (typeof pdfedLinkModalState !== 'undefined') && pdfedLinkModalState.mode === 'place';
      var pg = placing && typeof pdfed !== 'undefined' ? pdfed.pages[pdfed.active] : null;
      var prev = pg && pg.placedTexts ? pg.placedTexts.slice() : [];
      var out = orig.apply(this, arguments);
      if (pg) {
        var added = (pg.placedTexts || []).filter(function (t) { return prev.indexOf(t) < 0; });
        if (added.length) recordAdded(pg, added, 'Add link');
      }
      return out;
    };
    w.__placeUndo = true;
    window[name] = w;
  }
  function installLinksAndGradients() {
    wrap('pdfedLinkModalApplyDetected', 'Add links', STYLE_KEYS, currentItem);
    wrap('pdfedLinkModalManualInsert', 'Change link', STYLE_KEYS, linkTarget);
    wrapPlaceLink();
    wrap('pdfedApplyPtxtGradient', 'Text gradient', STYLE_KEYS, gradItem);
    wrap('pdfedRemovePtxtGradient', 'Remove text gradient', STYLE_KEYS, gradItem);
  }

  // ── Typing ────────────────────────────────────────────────────────────────
  // While the cursor is inside a text box the browser's own Ctrl+Z handles the
  // letters you type. This adds ONE recorded step for each typing session, so
  // once you click away, Ctrl+Z takes back what you typed (not the whole page).
  var typing = null; // { item, content, rec, last }

  function itemFromContent(content) {
    var el = content && content.closest && content.closest('.pdfed-placed-text');
    var id = el && el.getAttribute('data-id');
    if (!id || typeof pdfed === 'undefined' || pdfed.active < 0) return null;
    var pg = pdfed.pages[pdfed.active];
    var list = (pg && pg.placedTexts) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function onFocusIn(e) {
    var c = e.target && e.target.closest && e.target.closest('.pdfed-ptxt-content');
    if (!c) return;
    var item = itemFromContent(c);
    if (!item) { typing = null; return; }
    typing = { item: item, content: c, rec: null, before: snap(item, TEXT_KEYS), last: 0 };
  }

  function onInput(e) {
    if (!typing || !e.target || !e.target.closest || !e.target.closest('.pdfed-ptxt-content')) return;
    var item = typing.item, now = Date.now();
    var after = snap(item, TEXT_KEYS);
    if (typing.rec && now - typing.last > TYPING_GAP_MS) {
      typing.before = typing.rec.after[0]; typing.rec = null; // a pause starts a fresh step
    }
    typing.last = now;
    if (typing.rec && appHistory[appHistory.length - 1] === typing.rec.entry) {
      typing.rec.after = [after]; typing.rec.t = now; return;
    }
    if (same(typing.before, after)) return;
    typing.rec = makeRecord('Type text', [item], TEXT_KEYS, [typing.before], [after]);
  }

  function onFocusOut(e) {
    if (!typing || !e.target || !e.target.closest || !e.target.closest('.pdfed-ptxt-content')) return;
    var t = typing; typing = null;
    // If the browser's own undo took the text all the way back, drop the empty step.
    if (t.rec && same(t.rec.before[0], snap(t.item, TEXT_KEYS))) {
      var i = appHistory.indexOf(t.rec.entry);
      if (i > -1) appHistory.splice(i, 1);
    }
  }

  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('input', onInput, false);
  document.addEventListener('focusout', onFocusOut, true);

  // ── Safety layer for EVERY undo and redo in the PDF Editor ───────────────
  // Older steps remember a page NUMBER from when they were recorded. If pages were
  // inserted, deleted or reordered since, such a step can redraw the wrong page and
  // leave the page you are looking at out of date. After every undo/redo we redraw
  // the page on screen from the real data, and if a step fails we say so calmly
  // instead of leaving things half changed.
  function pdfedSectionOpen() {
    var sec = document.getElementById && document.getElementById('sec-pdfeditor');
    return !!(sec && sec.classList && sec.classList.contains('active'));
  }
  function refreshActivePage() {
    if (!pdfedSectionOpen() || typeof pdfed === 'undefined' || pdfed.active < 0 || !pdfed.pages[pdfed.active]) return;
    var i = pdfed.active;
    ['pdfedRenderPlacedTexts', 'pdfedRenderPlacedTables', 'pdfedRenderPlacedShapes',
      'pdfedRenderPlacedBorders', 'pdfedRenderPlacedImages'].forEach(function (fn) {
      try { if (typeof window[fn] === 'function') window[fn](i); } catch (e) { console.warn('[undo refresh]', fn, e); }
    });
  }
  function guard(name) {
    var orig = window[name];
    if (typeof orig !== 'function' || orig.__guarded) return;
    var g = async function () {
      try {
        var out = await orig.apply(this, arguments);
        refreshActivePage();
        return out;
      } catch (e) {
        console.warn('[' + name + ']', e);
        refreshActivePage();
        if (typeof toast === 'function') toast('That step could not be applied. Your page was left as it is.', 'error');
      }
    };
    g.__guarded = true;
    window[name] = g;
  }
  function installGuards() { guard('appUndo'); guard('appRedo'); }

  // The wrapped functions are plain global functions defined by earlier scripts,
  // so this runs right away, with a second pass in case one loads later.
  install(); installGuards();
  window.addEventListener && window.addEventListener('load', function () { install(); installGuards(); });

  window.pdfedTextUndo = { install: install, installGuards: installGuards, snap: snap, restore: restore, STYLE_KEYS: STYLE_KEYS };
})();
