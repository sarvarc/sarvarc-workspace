/*
 * Diagrams & Graphs table tabs (js/106).
 *
 * One tab per Data Arrangement table. Each tab keeps its own charts, gallery, uploaded table,
 * column picks and titles. Pushing table B opens (or makes) B's tab and never touches A's tab.
 *
 * How it works, in short:
 *  - js/42 gives us window.dgTabApi: snapshot() / restore(snap) / hasContent().
 *  - We wrap window.dgOnUploadParsed. Every push from Data Arrangement, Smart Push or Kadessa goes
 *    through it, so the active table decides which tab the new chart lands in. Files uploaded
 *    inside Diagrams & Graphs call the inner copy and stay in whatever tab is open.
 *  - Pushing the same table again replaces that tab's chart. The old one is saved to History first.
 *  - Tabs are saved in this browser (account scoped by js/03) every few seconds and on leaving.
 */
(function () {
  'use strict';

  var KEY = 'sarvarc' + 'DgTabs_v1';
  var tabs = [];
  var activeId = null;
  var barEl = null;
  var lastSig = '';
  var lastHtml = '';
  var warnedSave = false;
  var REPUSH_GAP_MS = 4000; // a second push this soon is a refinement (count by another column), not a new chart

  function api() { return window.dgTabApi || null; }
  function uid() { return 'dgt_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function find(id) {
    for (var i = 0; i < tabs.length; i++) if (tabs[i].id === id) return tabs[i];
    return null;
  }
  function say(msg, kind) { try { if (typeof toast === 'function') toast(msg, kind || 'info'); } catch (e) { /* no toast */ } }

  function chartCount(snap) {
    if (!snap) return 0;
    if (snap.multi && snap.multi.length) return snap.multi.length;
    var st = snap.state || {};
    if ((st.rows && st.rows.length) || (st.groupedCategories && st.groupedCategories.length)) return 1;
    return 0;
  }

  function sourceExists(t) {
    if (!t.srcId) return true;
    try {
      if (typeof daState === 'undefined' || !daState || !Array.isArray(daState.datasets)) return true;
      return daState.datasets.some(function (d) { return d.id === t.srcId; });
    } catch (e) { return true; }
  }

  // ── the bar ────────────────────────────────────────────────────────────────
  function mount() {
    if (barEl) return barEl;
    var modeTabs = document.getElementById('dgModeTabs');
    if (!modeTabs || !modeTabs.parentNode) return null;
    barEl = document.createElement('div');
    barEl.id = 'dgTableTabs';
    barEl.className = 'dgtt-bar';
    barEl.style.display = 'none';
    modeTabs.parentNode.insertBefore(barEl, modeTabs);
    return barEl;
  }

  function render() {
    var bar = mount();
    if (!bar) return;
    if (!tabs.length) { bar.style.display = 'none'; lastHtml = ''; return; }
    var a = api();
    var html = tabs.map(function (t) {
      var on = t.id === activeId;
      var snap = (on && a) ? a.snapshot() : t.snap;
      var n = chartCount(snap);
      var gone = sourceExists(t) ? '' : '<span class="dgtt-gone" title="The table this tab came from was deleted. The charts are still here.">source removed</span>';
      var tip = t.srcId ? ('From table: ' + t.name + '. Double click to rename.') : 'Double click to rename.';
      return '<div class="dgtt-tab' + (on ? ' active' : '') + '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '"' +
        ' title="' + esc(tip) + '" onclick="dgTabsSwitch(\'' + t.id + '\')" ondblclick="dgTabsRename(\'' + t.id + '\')">' +
        '<span class="dgtt-name">' + esc(t.name) + '</span>' +
        (n ? '<span class="dgtt-count">' + n + '</span>' : '') + gone +
        '<button type="button" class="dgtt-x" title="Close this tab" onclick="event.stopPropagation();dgTabsClose(\'' + t.id + '\')">&times;</button>' +
        '</div>';
    }).join('') + '<button type="button" class="dgtt-add" title="New blank chart tab" onclick="dgTabsAdd()">+</button>' +
      '<button type="button" class="dgtt-push" title="Send the charts from all tabs, or just the tabs you pick, to the Workspace" onclick="dgTabsPushOpen()">Push tabs to Workspace</button>';
    bar.style.display = 'flex';
    if (html !== lastHtml) { bar.innerHTML = html; lastHtml = html; }
  }

  // ── saving ─────────────────────────────────────────────────────────────────
  function saveActive() {
    var a = api();
    var t = activeId ? find(activeId) : null;
    if (a && t) t.snap = a.snapshot();
  }

  function persist(force) {
    // New Project / loading a session / account switch just rewrote storage and is about to reload.
    // Writing our in-memory tabs now would bring the old data straight back.
    if (typeof window !== 'undefined' && window.__sarvarcStorageSwap) return;
    if (!tabs.length) {
      if (force) { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } lastSig = ''; }
      return;
    }
    saveActive();
    var light = tabs.map(function (t) {
      var sn = t.snap || {};
      var up = sn.upload ? (sn.upload.fileName + ':' + (sn.upload.rows ? sn.upload.rows.length : 0)) : null;
      return [t.id, t.srcId, t.name, Object.assign({}, sn, { upload: up })];
    });
    var sig;
    try { sig = JSON.stringify([activeId, light]); } catch (e) { return; }
    if (!force && sig === lastSig) return;
    lastSig = sig;
    try {
      localStorage.setItem(KEY, JSON.stringify({
        v: 1, activeId: activeId,
        tabs: tabs.map(function (t) { return { id: t.id, srcId: t.srcId, name: t.name, renamed: !!t.renamed, snap: t.snap }; })
      }));
    } catch (e) {
      if (!warnedSave) { warnedSave = true; say('The chart tabs are too big to keep on this device, so they will reset if you refresh the page.', 'info'); }
    }
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return; }
    if (!raw) return;
    try {
      var d = JSON.parse(raw);
      if (!d || !Array.isArray(d.tabs) || !d.tabs.length) return;
      tabs = d.tabs.map(function (t) { return { id: t.id, srcId: t.srcId || null, name: t.name || 'Chart', renamed: !!t.renamed, snap: t.snap || null, landedAt: 0 }; });
      var cur = find(d.activeId) || tabs[0];
      activeId = cur.id;
      var a = api();
      if (a) a.restore(cur.snap);
      render();
    } catch (e) { console.warn('[Diagrams tabs] could not restore tabs', e); }
  }

  // ── moving between tabs ────────────────────────────────────────────────────
  function activate(tab, blank) {
    var a = api();
    if (!a) return;
    a.restore(blank ? null : tab.snap);
    activeId = tab.id;
    render();
  }

  function nextName() {
    var n = 1;
    tabs.forEach(function (t) { var m = /^Chart (\d+)$/.exec(t.name); if (m) n = Math.max(n, +m[1] + 1); });
    return 'Chart ' + n;
  }

  // The first tab ever: if a real chart is already open, keep it as its own tab so nothing is lost.
  function keepCurrentAsFirstTab() {
    var a = api();
    if (tabs.length || !a || !a.hasContent()) return;
    var t = { id: uid(), srcId: null, name: 'Chart 1', renamed: false, snap: a.snapshot(), landedAt: 0 };
    tabs.push(t);
    activeId = t.id;
  }

  function land(src) {
    var a = api();
    if (!a || !src || !src.id) return;
    keepCurrentAsFirstTab();
    saveActive();
    var tab = null;
    for (var i = 0; i < tabs.length; i++) if (tabs[i].srcId === src.id) { tab = tabs[i]; break; }
    if (tab) {
      if (tab.id !== activeId) activate(tab, false);
      // Same table pushed again: this tab's chart is replaced. Keep the old one in History first.
      if (a.hasContent() && Date.now() - (tab.landedAt || 0) > REPUSH_GAP_MS && typeof dgSaveCurrentToHistory === 'function') {
        try { dgSaveCurrentToHistory(); } catch (e) { /* history is a bonus */ }
      }
      if (!tab.renamed && src.name) tab.name = src.name;
    } else {
      tab = { id: uid(), srcId: src.id, name: src.name || 'Table', renamed: false, snap: null, landedAt: 0 };
      tabs.push(tab);
      activate(tab, true);
    }
    tab.landedAt = Date.now();
    render();
    persist(true);
  }

  function switchTo(id) {
    if (id === activeId) return;
    var t = find(id);
    if (!t) return;
    saveActive();
    activate(t, false);
    persist(true);
  }

  function add() {
    keepCurrentAsFirstTab();
    saveActive();
    var t = { id: uid(), srcId: null, name: nextName(), renamed: false, snap: null, landedAt: 0 };
    tabs.push(t);
    activate(t, true);
    persist(true);
  }

  function close(id) {
    var t = find(id);
    if (!t) return;
    var n = chartCount(id === activeId && api() ? api().snapshot() : t.snap);
    if (n && !confirm('Close "' + t.name + '"? Its ' + n + (n === 1 ? ' chart is' : ' charts are') + ' removed from this tab. The table in Data Arrangement is not touched.')) return;
    var i = tabs.indexOf(t);
    tabs.splice(i, 1);
    if (id === activeId) {
      var next = tabs[i] || tabs[i - 1] || null;
      if (next) { activate(next, false); }
      else {
        activeId = null;
        var a = api();
        if (a) a.restore(null);
        render();
      }
    } else {
      render();
    }
    persist(true);
  }

  function rename(id) {
    var t = find(id);
    if (!t) return;
    var v = prompt('Name this tab', t.name);
    if (v == null) return;
    v = String(v).trim();
    if (!v) return;
    t.name = v.slice(0, 40);
    t.renamed = true;
    render();
    persist(true);
  }

  // ── push tabs to the Workspace (all at once, or pick which tabs) ───────────
  var pickEl = null;
  var pickSel = {};
  var pickMode = 'new'; var pickTouched = false;

  function tabSpecs(t) {
    var a = api();
    if (!a || typeof a.specsOf !== 'function') return [];
    var snap = (t.id === activeId) ? a.snapshot() : t.snap;
    return a.specsOf(snap, t.name);
  }

  function onPickKey(e) { if (e && e.key === 'Escape') closePick(); }
  function closePick() {
    if (pickEl && pickEl.parentNode) pickEl.parentNode.removeChild(pickEl);
    pickEl = null;
    if (typeof document.removeEventListener === 'function') document.removeEventListener('keydown', onPickKey);
  }

  function pickTotals() {
    var tabsOn = 0, charts = 0;
    tabs.forEach(function (t) {
      if (!pickSel[t.id]) return;
      var n = tabSpecs(t).length;
      if (n) { tabsOn++; charts += n; }
    });
    return { tabs: tabsOn, charts: charts };
  }

  function drawPick() {
    if (!pickEl) return;
    var rows = tabs.map(function (t) {
      var n = tabSpecs(t).length;
      var on = !!pickSel[t.id] && n > 0;
      return '<label class="dgtp-row' + (n ? '' : ' dgtp-empty') + '">' +
        '<input type="checkbox" data-tab="' + t.id + '"' + (on ? ' checked' : '') + (n ? '' : ' disabled') + '>' +
        '<span class="dgtp-name">' + esc(t.name) + '</span>' +
        '<span class="dgtp-n">' + (n ? (n + (n === 1 ? ' chart' : ' charts')) : 'no chart yet') + '</span></label>';
    }).join('');
    var tot = pickTotals();
    var sum = tot.charts ? (tot.tabs + (tot.tabs === 1 ? ' tab' : ' tabs') + ', ' + tot.charts + (tot.charts === 1 ? ' chart' : ' charts') + ' selected') : 'Pick at least one tab';
    pickEl.querySelector('.dgtp-list').innerHTML = rows;
    pickEl.querySelector('.dgtp-sum').textContent = sum;
    pickEl.querySelector('.dgtp-go').disabled = !tot.charts;
    pickEl.querySelectorAll('.dgtp-mode').forEach(function (r) { r.checked = (r.value === pickMode); });
  }

  function openPick() {
    if (!tabs.length) { say('Push a table to Diagrams first, then you can send its tab to the Workspace.', 'info'); return; }
    if (typeof window.dgPushAllMultiCharts !== 'function') { say('The Workspace push is not ready yet. Try again in a moment.', 'error'); return; }
    closePick();
    pickSel = {};
    tabs.forEach(function (t) { if (tabSpecs(t).length) pickSel[t.id] = true; });
    pickMode = 'tab';
    pickTouched = false;
    pickEl = document.createElement('div');
    pickEl.className = 'dg-push-choice-overlay open dgtp-overlay';
    pickEl.innerHTML =
      '<div class="dg-push-choice-modal dgtp-modal">' +
        '<div class="dg-push-choice-head"><h3>Push tabs to Workspace</h3>' +
        '<p>Tick the tabs you want. Every chart in a ticked tab goes across, each with its own data table.</p></div>' +
        '<div class="dgtp-body">' +
          '<div class="dgtp-quick"><button type="button" class="dgtp-link" data-act="all">Select all</button>' +
          '<button type="button" class="dgtp-link" data-act="none">Select none</button></div>' +
          '<div class="dgtp-list"></div>' +
          '<div class="dgtp-modes">' +
            '<label><input type="radio" name="dgtpMode" class="dgtp-mode" value="tab"> <b>One page for every tab</b> <span class="dgtp-n">(all of a tab\'s charts together)</span></label>' +
            '<label><input type="radio" name="dgtpMode" class="dgtp-mode" value="new"> <b>New page for every chart</b></label>' +
            '<label><input type="radio" name="dgtpMode" class="dgtp-mode" value="live"> <b>Tile them on the open Workspace page</b></label>' +
          '</div>' +
          '<div class="dgtp-sum"></div>' +
        '</div>' +
        '<div class="dg-push-choice-footer" style="gap:10px">' +
          '<button type="button" class="btn-secondary dgtp-cancel" style="padding:8px 18px;font-size:12px">Cancel</button>' +
          '<button type="button" class="btn-primary dgtp-go" style="padding:8px 18px;font-size:12px">Push to Workspace</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(pickEl);
    pickEl.addEventListener('mousedown', function (e) { if (e.target === pickEl) closePick(); });
    pickEl.addEventListener('change', function (e) {
      var el = e.target;
      if (el.getAttribute && el.getAttribute('data-tab')) pickSel[el.getAttribute('data-tab')] = el.checked;
      else if (el.classList && el.classList.contains('dgtp-mode')) { pickMode = el.value; pickTouched = true; }
      drawPick();
    });
    pickEl.addEventListener('click', function (e) {
      var el = e.target;
      var act = el.getAttribute && el.getAttribute('data-act');
      if (act === 'all') { tabs.forEach(function (t) { pickSel[t.id] = tabSpecs(t).length > 0; }); drawPick(); }
      else if (act === 'none') { pickSel = {}; drawPick(); }
      else if (el.classList && el.classList.contains('dgtp-cancel')) closePick();
      else if (el.classList && el.classList.contains('dgtp-go')) doPush();
    });
    document.addEventListener('keydown', onPickKey);
    drawPick();
  }

  function doPush() {
    var specs = [], groups = [];
    tabs.forEach(function (t) {
      if (!pickSel[t.id]) return;
      var sp = tabSpecs(t);
      if (!sp.length) return;
      specs = specs.concat(sp);
      groups.push({ name: t.name, specs: sp });
    });
    if (!specs.length) { say('Pick at least one tab with a chart in it.', 'info'); return; }
    var mode = pickMode;
    // One page per tab is for several tabs at once. One ticked tab, left on the default, pushes as it always did.
    if (mode === 'tab' && groups.length < 2 && !pickTouched) mode = 'new';
    closePick();
    persist(true);
    window.dgPushAllMultiCharts(mode, specs, groups);
  }

  // Which chart specs would a selection push? (ids empty = every tab). Used by the tests.
  window.dgTabsPushSpecs = function (ids) {
    var out = [];
    tabs.forEach(function (t) { if (!ids || ids.indexOf(t.id) !== -1) out = out.concat(tabSpecs(t)); });
    return out;
  };
  window.dgTabsPushOpen = openPick;

  // ── Kadessa's hands (js/51 calls these) ────────────────────────────────────
  // overview(): what she can see about the tabs. push(): send exactly the tabs asked for.
  // Nothing here runs by itself and nothing is pushed that was not named.
  var KADESSA_TILE_MAX = 4; // more charts than this do not fit one page, so they get a page each

  function resolveTab(ref) {
    var s = String(ref == null ? '' : ref).trim().toLowerCase();
    if (!s) return null;
    var i;
    for (i = 0; i < tabs.length; i++) if (String(tabs[i].name).trim().toLowerCase() === s) return tabs[i];
    if (/^\d+$/.test(s)) return tabs[parseInt(s, 10) - 1] || null;
    for (i = 0; i < tabs.length; i++) {
      var nm = String(tabs[i].name).trim().toLowerCase();
      if (nm.indexOf(s) !== -1 || (s.indexOf(nm) !== -1 && nm.length > 2)) return tabs[i];
    }
    return null;
  }

  function tabListText() {
    return tabs.map(function (t, i) { return (i + 1) + ' ' + t.name; }).join(', ');
  }

  window.dgTabsKadessa = {
    overview: function () {
      var list = tabs.slice(0, 12).map(function (t, i) {
        var sp = tabSpecs(t);
        return {
          n: i + 1, name: t.name, open: t.id === activeId, charts: sp.length,
          chartList: sp.slice(0, 6).map(function (c) { return { title: String(c.title || '').slice(0, 60), type: c.type }; })
        };
      });
      return { count: tabs.length, tabs: list };
    },

    // p: { which: 'all' | 'open' | 'pick', tabs: [names or 1-based numbers], placement: 'tab_pages' (default) | 'new_pages' | 'one_page' }
    push: async function (p) {
      p = p || {};
      var a = api();
      if (!a) throw new Error('the chart tabs are not ready yet');
      if (typeof window.dgPushAllMultiCharts !== 'function') throw new Error('the Workspace push is not ready yet');
      var picks = Array.isArray(p.tabs) ? p.tabs : [];
      var which = p.which || (picks.length ? 'pick' : 'open');
      var chosen = [], empty = [];

      if (!tabs.length) {
        // No tabs yet: the chart on the canvas is the only thing there is to push.
        var one = a.specsOf(a.snapshot(), 'Chart');
        if (one.length) chosen.push({ name: 'Chart', specs: one });
      } else if (which === 'all') {
        tabs.forEach(function (t) {
          var sp = tabSpecs(t);
          if (sp.length) chosen.push({ name: t.name, specs: sp, idx: tabs.indexOf(t) }); else empty.push(t.name);
        });
      } else if (which === 'open') {
        var ot = find(activeId) || tabs[0];
        var osp = tabSpecs(ot);
        if (osp.length) chosen.push({ name: ot.name, specs: osp, idx: tabs.indexOf(ot) }); else empty.push(ot.name);
      } else {
        if (!picks.length) throw new Error('say which tabs to push. The tabs are: ' + tabListText());
        var seen = {}, bad = [];
        picks.forEach(function (ref) {
          var t = resolveTab(ref);
          if (!t) { bad.push(String(ref)); return; }
          if (seen[t.id]) return;
          seen[t.id] = t;
        });
        if (bad.length) throw new Error('I could not find ' + (bad.length === 1 ? 'a tab called ' : 'tabs called ') + bad.join(', ') + '. The tabs are: ' + tabListText());
        Object.keys(seen).map(function (k) { return seen[k]; })
          .sort(function (x, y) { return tabs.indexOf(x) - tabs.indexOf(y); })
          .forEach(function (t) {
            var sp = tabSpecs(t);
            if (sp.length) chosen.push({ name: t.name, specs: sp, idx: tabs.indexOf(t) }); else empty.push(t.name);
          });
      }

      if (!chosen.length) {
        throw new Error(empty.length ? ('there is no chart in ' + empty.join(', ') + ' yet') : 'there is no chart to push yet');
      }

      var specs = [];
      chosen.forEach(function (c) { specs = specs.concat(c.specs); });
      var notes = [];
      // Default: one page per tab (every tab's charts together on its own page).
      // Several tabs and no placement given: one page per tab. A single tab pushes as it always did.
      var mode = p.placement === 'one_page' ? 'live'
        : (p.placement === 'new_pages' ? 'new'
        : (p.placement === 'tab_pages' || chosen.length > 1 ? 'tab' : 'new'));
      if (mode === 'live' && specs.length > KADESSA_TILE_MAX) {
        mode = 'new';
        notes.push(specs.length + ' charts do not fit one page, so each one got its own page.');
      }
      if (empty.length) notes.push('Skipped ' + empty.join(', ') + ' because ' + (empty.length === 1 ? 'it has' : 'they have') + ' no chart yet.');

      persist(true);
      await window.dgPushAllMultiCharts(mode, specs, chosen.map(function (c) { return { name: c.name, specs: c.specs }; }));
      return notes.length ? { say: notes.join(' ') } : null;
    }
  };

  // ── hook into every push ───────────────────────────────────────────────────
  var inner = window.dgOnUploadParsed;
  if (typeof inner === 'function' && !inner.__dgTabs) {
    var wrapped = function (aoa, fileName) {
      try {
        var ds = (typeof daGetActive === 'function') ? daGetActive() : null;
        if (ds && ds.id) land({ id: ds.id, name: ds.name || fileName });
      } catch (e) { console.warn('[Diagrams tabs] could not choose a tab', e); }
      return inner.apply(this, arguments);
    };
    wrapped.__dgTabs = true;
    window.dgOnUploadParsed = wrapped;
  }

  window.dgTabsFlush = function () { if (tabs.length) persist(true); }; // called before a session is saved or synced
  window.dgTabsLand = function (tableId, tableName) { land({ id: tableId, name: tableName }); };
  window.dgTabsSwitch = switchTo;
  window.dgTabsAdd = add;
  window.dgTabsClose = close;
  window.dgTabsRename = rename;
  window.dgTabsInfo = function () {
    return { activeId: activeId, tabs: tabs.map(function (t) { return { id: t.id, srcId: t.srcId, name: t.name, charts: chartCount(t.id === activeId && api() ? api().snapshot() : t.snap) }; }) };
  };

  // keep the saved copy fresh, and flush when the page is left
  setInterval(function () {
    if (!tabs.length) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    persist(false);
    render();
  }, 3000);
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', function () { persist(true); });
    window.addEventListener('beforeunload', function () { persist(true); });
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') persist(true); });
  }
  setTimeout(load, 700); // after the chart module has finished its own start-up restore
})();
