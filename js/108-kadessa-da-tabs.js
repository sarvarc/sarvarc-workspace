// Kadessa can rename and reorder the Data Arrangement table tabs (da_rename_tab, da_move_tab).
// Uses window.daTabTools from js/107 (the same code the double click and the drag use), so a pair
// (Table + Content found) stays one tab, duplicate names get (2), formulas follow the new name.
//
// What this file adds on top: working out WHICH tab she means, strictly. It never guesses. A name must match
// exactly, or be the only tab that starts with / contains those words. Two matches or none = a plain error that
// lists the tabs, so she can ask one short question instead of changing the wrong tab.
//
// window.daTabsKadessa = { overview, rename, move, resolve }   (overview is sent to the Worker as context.daTabs)
(function () {
  'use strict';

  function str(v) { return String(v == null ? '' : v); }
  function lc(v) { return str(v).trim().toLowerCase(); }
  function tools() { return (typeof window !== 'undefined' && window.daTabTools) || null; }
  function tSuf() { return (typeof DA_TABLE_SUFFIX === 'string') ? DA_TABLE_SUFFIX : ' \u2014 Table'; }
  function pSuf() { return (typeof DA_PROSE_SUFFIX === 'string') ? DA_PROSE_SUFFIX : ' \u2014 Content found on the page'; }
  function labelOf(u) { return u.group ? str(u.base) : str(u.ds && u.ds.name); }
  function indexOfUnit(us, u) { for (var i = 0; i < us.length; i++) if (us[i].key === u.key) return i; return -1; }
  function unitByIds(us, ids) { for (var i = 0; i < us.length; i++) if (us[i].ids.some(function (id) { return ids.indexOf(id) >= 0; })) return us[i]; return null; }
  function openIndex(us) {
    var id = (typeof daState !== 'undefined') ? daState.activeId : null;
    for (var i = 0; i < us.length; i++) if (us[i].ids.indexOf(id) >= 0) return i;
    return -1;
  }
  function listLine(us, max) {
    var shown = us.slice(0, max || 12).map(function (u, i) { return (i + 1) + ' ' + labelOf(u); }).join(', ');
    return shown + (us.length > (max || 12) ? ', ...' : '');
  }

  // ── What she is told about the tabs (context.daTabs) ───────────────────────────────────
  function overview() {
    var t = tools();
    if (!t || typeof daState === 'undefined' || !Array.isArray(daState.datasets)) return null;
    var us = t.units();
    if (!us.length) return null;
    var open = openIndex(us);
    return {
      count: us.length,
      openTab: open >= 0 ? open + 1 : 0,
      tabs: us.slice(0, 40).map(function (u, i) {
        var main = u.group ? u.table : u.ds;
        var o = { n: i + 1, name: labelOf(u), open: i === open, rows: (main.rows || []).length, columns: (main.headers || []).length };
        if (u.group) o.pair = true; // one Table plus its Content found half: one tab, one name, one move
        return o;
      })
    };
  }

  // ── Which tab does she mean? Strict. ───────────────────────────────────────────────────
  // ref: a tab name, a position number (1 = first), or empty / "open" / "this" for the tab that is showing.
  // Returns { unit, index, via } or throws a plain sentence that lists the tabs.
  function resolve(ref, us, opts) {
    opts = opts || {};
    var raw = str(ref).trim(), w = lc(raw);
    if (!w || /^(open|current|active|this|this one|this tab|this table|it)$/.test(w)) {
      if (opts.noOpen) throw new Error('say which other tab you mean (the tabs are: ' + listLine(us) + ')');
      var oi = openIndex(us);
      if (oi < 0) throw new Error('no tab is open, so tell me which one you mean (the tabs are: ' + listLine(us) + ')');
      return { unit: us[oi], index: oi, via: 'open' };
    }
    // 1. the exact name (either half of a pair counts, so "Plan" and "Plan \u2014 Table" both find the pair)
    var exact = us.filter(function (u) {
      if (lc(labelOf(u)) === w) return true;
      return u.group && (lc(u.table.name) === w || lc(u.prose.name) === w);
    });
    if (exact.length === 1) return { unit: exact[0], index: indexOfUnit(us, exact[0]), via: 'name' };
    if (exact.length > 1) throw new Error('more than one tab is called "' + raw + '" (' + listLine(us) + '), so tell me which number you mean');
    // 2. a position number, only when no tab is named like that
    if (/^\d+$/.test(w)) {
      var n = parseInt(w, 10);
      if (n >= 1 && n <= us.length) return { unit: us[n - 1], index: n - 1, via: 'number' };
      throw new Error('there is no tab number ' + n + ', there ' + (us.length === 1 ? 'is 1 tab' : 'are ' + us.length + ' tabs') + ' (' + listLine(us) + ')');
    }
    // 3. the only tab that starts with, then the only tab that contains, those words
    var starts = us.filter(function (u) { return lc(labelOf(u)).indexOf(w) === 0; });
    if (starts.length === 1) return { unit: starts[0], index: indexOfUnit(us, starts[0]), via: 'start' };
    var pool = starts.length ? starts : us.filter(function (u) { return lc(labelOf(u)).indexOf(w) >= 0; });
    if (pool.length === 1) return { unit: pool[0], index: indexOfUnit(us, pool[0]), via: 'contains' };
    if (pool.length > 1) throw new Error('more than one tab fits "' + raw + '": ' + pool.map(function (u) { return labelOf(u); }).join(', ') + '. Tell me which one');
    throw new Error('I can\'t find a tab called "' + raw + '" (the tabs are: ' + listLine(us) + ')');
  }

  function ensureVisible() { try { if (typeof daEnsureVisible === 'function') daEnsureVisible(); } catch (e) { /* the tab bar still changes */ } }

  // How many formulas anywhere point at the old name(s). Counted before the rename so she can say it truthfully.
  function formulasPointingAt(t, olds) {
    var n = 0, dummy = olds.map(function () { return '\u0001'; });
    (daState.datasets || []).forEach(function (d) {
      (d.rows || []).forEach(function (r) {
        for (var c = 0; c < r.length; c++) {
          var v = r[c];
          if (typeof v === 'string' && v.charAt(0) === '=' && t.rewriteFormula(v, olds, dummy) !== v) n++;
        }
      });
    });
    return n;
  }

  // ── da_rename_tab {tab?, newName} ──────────────────────────────────────────────────────
  function rename(p) {
    p = p || {};
    var t = tools();
    if (!t) throw new Error('renaming tabs is not available in this version of the app');
    ensureVisible();
    var us = t.units();
    if (!us.length) throw new Error('there is no table tab to rename yet');
    var hit = resolve(p.tab, us);
    var u = hit.unit, before = labelOf(u);
    var asked = str(p.newName != null ? p.newName : p.name);
    // The app adds " \u2014 Table" and " \u2014 Content found on the page" itself for a pair; never let them double up.
    if (u.group) {
      // The Worker turns a long dash into a hyphen before it gets here, so compare both spellings.
      [tSuf(), pSuf()].forEach(function (s) {
        [s, s.replace(/\u2014/g, '-')].forEach(function (v) {
          if (asked.length > v.length && asked.slice(-v.length).toLowerCase() === v.toLowerCase()) asked = asked.slice(0, -v.length);
        });
      });
    }
    var nm = t.cleanName(asked);
    if (!nm) throw new Error('I need the new name for the tab "' + before + '"');
    if (nm === before) return { say: 'The tab is already called "' + before + '", so I left it.' };
    var olds = u.group ? [str(u.table.name), str(u.prose.name)] : [str(u.ds.name)];
    var fixed = 0;
    try { fixed = formulasPointingAt(t, olds); } catch (e) { fixed = 0; }
    if (!t.renameUnit(u, nm)) return { say: 'The tab "' + before + '" kept its name.' };
    var after = unitByIds(t.units(), u.ids);
    var finalName = after ? labelOf(after) : nm;
    var line = 'Renamed the tab "' + before + '" to "' + finalName + '"';
    line += hit.via === 'open' ? ' (the one that was open).' : '.';
    if (finalName !== nm) line += ' Another tab already used "' + nm + '", so I added a number.';
    if (u.group) line += ' Its Table and Content found halves both follow.';
    if (fixed) line += fixed === 1 ? ' 1 formula that pointed at it now uses the new name.' : ' ' + fixed + ' formulas that pointed at it now use the new name.';
    return { say: line };
  }

  // ── da_move_tab {tab?, to? | position? | before? | after?} ─────────────────────────────
  function move(p) {
    p = p || {};
    var t = tools();
    if (!t) throw new Error('moving tabs is not available in this version of the app');
    ensureVisible();
    var us = t.units(), n = us.length;
    if (n < 2) throw new Error('there ' + (n ? 'is only one tab' : 'are no tabs') + ', so there is nothing to reorder');
    var hit = resolve(p.tab, us);
    var u = hit.unit, from = hit.index, name = labelOf(u);

    var pos = lc(p.position), hasTo = p.to != null && str(p.to).trim() !== '';
    var asks = (pos ? 1 : 0) + (hasTo ? 1 : 0) + (p.before ? 1 : 0) + (p.after ? 1 : 0);
    if (asks !== 1) throw new Error('tell me where "' + name + '" should go: first, last, a position number, or before or after another tab');

    var insertBefore;
    if (pos) {
      if (pos === 'first') insertBefore = 0;
      else if (pos === 'last') insertBefore = n;
      else throw new Error('position must be first or last');
    } else if (hasTo) {
      var k = parseInt(str(p.to), 10);
      if (!(k >= 1 && k <= n)) throw new Error('there ' + (n === 1 ? 'is 1 tab' : 'are ' + n + ' tabs') + ', so position ' + str(p.to) + ' does not exist');
      var f = k - 1;
      insertBefore = f > from ? f + 1 : f;
    } else {
      var other = resolve(p.before || p.after, us, { noOpen: true });
      if (other.unit.key === u.key) throw new Error('a tab cannot be placed next to itself');
      insertBefore = p.before ? other.index : other.index + 1;
    }

    if (!t.moveUnit(u, insertBefore)) return { say: '"' + name + '" is already there, so the order stays as it is.' };
    daRenderTabs();
    if (typeof t.flush === 'function') t.flush();
    var now = t.units(), at = indexOfUnit(now, unitByIds(now, u.ids) || u);
    var line = 'Moved the tab "' + name + '" from position ' + (from + 1) + ' to position ' + (at + 1) + '.';
    if (u.group) line += ' Its Table and Content found halves moved together.';
    line += ' Tabs now: ' + listLine(now, 10) + '.';
    return { say: line };
  }

  window.daTabsKadessa = { overview: overview, rename: rename, move: move, resolve: resolve };
})();
