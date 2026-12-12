// "Ask Kadessa To Build Report": a button above the chat box, shown ONLY while her chat is unfolded (#kadessa-panel.kad-stage).
// Nothing starts on its own. The person clicks the button, then:
//   1. Kadessa asks for files (PDF, Word, Excel or CSV) and shows a drop zone.
//   2. Every file goes into Data Arrangement through the app's own reader (daIngestFiles). Written content lands as a
//      Topic / Content table, tables land as tables. She says what she found and how the tables relate to the text.
//   3. She asks: charts or diagrams in the report? Yes or no.
//   4. No:  written text -> editor pages, every table -> editor pages, then Refine Report.
//      Yes: every table -> Diagrams & Graphs (one tab each), written text -> editor, every chart tab -> editor, then Refine Report.
// Only existing functions are called (daIngestFiles, daPushToDiagrams, daPushToWorkflow, kadessaInsertReportFromProse,
// dgTabsKadessa.push, pdfedRunRefineReportAuto). The chat helpers come from js/51 through window.SarvarcKadessaChat.
// Styles: css/71-kadessa-build-report.css.
(function () {
  'use strict';

  var KINDS = {
    pdf:   { label: 'PDF' },
    docx:  { label: 'Word' },
    xlsx:  { label: 'Excel' },
    xls:   { label: 'Excel' },
    csv:   { label: 'CSV' },
    tsv:   { label: 'CSV' }
  };
  var ACCEPT = '.pdf,.docx,.xlsx,.xls,.csv,.tsv';
  var STOP = /^(the|and|for|with|from|this|that|data|table|sheet|content|found|page|total|report|summary|list|name|date|number)$/;

  // ── pure helpers (tested) ──────────────────────────────────────────────────────────────────────
  // What can this file be? Never guesses from the content, only from the name.
  function classifyFile(name) {
    var ext = (String(name || '').split('.').pop() || '').toLowerCase();
    if (KINDS[ext]) return { ok: true, ext: ext, label: KINDS[ext].label };
    if (/^(png|jpe?g|webp|gif)$/.test(ext)) return { ok: false, ext: ext, why: 'is a picture. Attach pictures with the paperclip (a logo, say); a report is built from PDF, Word, Excel or CSV files' };
    if (ext === 'doc') return { ok: false, ext: ext, why: 'is an old .doc file. Save it as .docx from Word and drop it again' };
    if (ext === 'pptx' || ext === 'ppt') return { ok: false, ext: ext, why: 'is a slide deck. Drop the PDF, Word, Excel or CSV files instead' };
    return { ok: false, ext: ext, why: 'is not a type I can read here. I read PDF, Word, Excel and CSV' };
  }
  function isProse(ds) {
    return !!(ds && Array.isArray(ds.headers) && ds.headers.length === 2 &&
      String(ds.headers[0]).trim() === 'Topic' && String(ds.headers[1]).trim() === 'Content');
  }
  function cleanName(n) {
    return String(n || '').replace(/( — Content found on the page| — Table( \d+)?)$/, '').replace(/\.(docx|pdf|xlsx|xls|csv|tsv)$/i, '').replace(/[_]+/g, ' ').trim();
  }
  function words(s) {
    var out = [];
    String(s || '').toLowerCase().split(/[^a-z0-9À-￿]+/).forEach(function (w) {
      if (w.length >= 4 && !STOP.test(w) && out.indexOf(w) === -1) out.push(w);
    });
    return out;
  }
  // Split new datasets into written content and tables. Empty tables are left out and listed as skipped.
  function sortDatasets(list) {
    var prose = [], tables = [], skipped = [];
    (list || []).forEach(function (ds) {
      if (!ds) return;
      if (!ds.rows || !ds.rows.length) { skipped.push(ds); return; }
      (isProse(ds) ? prose : tables).push(ds);
    });
    return { prose: prose, tables: tables, skipped: skipped };
  }
  // Which section of the written report talks about this table? Shared words only (table name + column headers against the
  // section heading and its text). A relation is stated with its evidence; no match means "no match", never a guess.
  function relate(tables, proseList) {
    var sections = [];   // { topic, order, words }
    (proseList || []).forEach(function (p) {
      var order = 0, byTopic = {};
      (p.rows || []).forEach(function (r) {
        var topic = String(r[0] == null ? '' : r[0]).trim(), text = String(r[1] == null ? '' : r[1]);
        var invented = topic === 'General' || /^[^\/]+( \/ [^\/]+)+$/.test(topic);
        if (!topic || invented) return;
        if (!byTopic[topic]) { byTopic[topic] = { topic: topic, order: sections.length, text: '' }; sections.push(byTopic[topic]); }
        byTopic[topic].text += ' ' + text;
      });
    });
    sections.forEach(function (s) { s.heads = words(s.topic); s.bag = words(s.text); });
    return (tables || []).map(function (t, i) {
      var keys = words(cleanName(t.name)).concat((t.headers || []).reduce(function (a, h) { return a.concat(words(h)); }, []));
      var best = null;
      sections.forEach(function (s) {
        var hits = [];
        keys.forEach(function (k) {
          if (s.heads.indexOf(k) !== -1) hits.push(k, k);        // a heading hit counts double
          else if (s.bag.indexOf(k) !== -1) hits.push(k);
        });
        if (hits.length && (!best || hits.length > best.score)) best = { topic: s.topic, order: s.order, score: hits.length, shared: hits.filter(function (h, j) { return hits.indexOf(h) === j; }).slice(0, 4) };
      });
      return { table: t, index: i, topic: best ? best.topic : null, order: best ? best.order : 1e6, shared: best ? best.shared : [] };
    });
  }
  // Tables follow the order of the report sections they belong to; unmatched tables keep their own order, last.
  function orderTables(relations) {
    return relations.slice().sort(function (a, b) { return (a.order - b.order) || (a.index - b.index); });
  }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  var api = { classifyFile: classifyFile, isProse: isProse, sortDatasets: sortDatasets, relate: relate, orderTables: orderTables, cleanName: cleanName, ACCEPT: ACCEPT };
  if (typeof window !== 'undefined') window.SarvarcBuildReport = api;
  if (typeof document === 'undefined' || !document.getElementById) return;

  // ── UI ─────────────────────────────────────────────────────────────────────────────────────────
  var running = false;
  function chat() { return window.SarvarcKadessaChat || null; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function say(text) { var c = chat(); return c ? c.addMsg('kadessa', text) : null; }
  function scroll() { var c = chat(); if (c && c.thread) c.thread.scrollTop = c.thread.scrollHeight; }
  function remember(user, assistant) {
    var c = chat(); if (!c) return;
    try { c.history.push({ role: 'user', content: user }); c.history.push({ role: 'assistant', content: assistant }); } catch (e) {}
  }

  function injectBar() {
    var form = document.getElementById('kadessa-form');
    if (!form || document.getElementById('kbr-bar')) return;
    var bar = el('div', null); bar.id = 'kbr-bar';
    var b = el('button', 'kbr-btn'); b.type = 'button';
    b.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg><span>Ask Kadessa To Build Report</span>';
    b.onclick = start;
    bar.appendChild(b);
    form.insertBefore(bar, form.firstChild);
  }

  function start() {
    if (running) { toastSafe('Kadessa is already building a report. Let her finish first.'); return; }
    if (!chat()) { toastSafe('Kadessa is not ready yet'); return; }
    var c = chat();
    c.addMsg('user', 'Build a report');
    var m = say('Sure. Drop the files you want the report built from. I read PDF, Word, Excel and CSV, as many as you like.');
    if (!m) return;
    var zone = el('div', 'kbr-zone');
    zone.innerHTML = '<b>Drop files here</b><span>or click to choose</span><small>PDF · Word · Excel · CSV</small>';
    var inp = el('input'); inp.type = 'file'; inp.multiple = true; inp.accept = ACCEPT; inp.style.display = 'none';
    zone.appendChild(inp);
    var cancel = el('button', 'kbr-link', 'Not now'); cancel.type = 'button';
    m.appendChild(zone); m.appendChild(cancel);
    var used = false;
    function take(files) {
      if (used) return;
      files = Array.prototype.slice.call(files || []);
      if (!files.length) return;
      used = true; zone.classList.add('kbr-done'); cancel.remove(); inp.disabled = true;
      run(files);
    }
    zone.onclick = function () { if (!used) inp.click(); };
    inp.onchange = function () { take(inp.files); };
    ['dragenter', 'dragover'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); if (!used) zone.classList.add('kbr-over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('kbr-over'); }); });
    zone.addEventListener('drop', function (e) { take(e.dataTransfer && e.dataTransfer.files); });
    cancel.onclick = function () { used = true; zone.remove(); cancel.remove(); say('No problem. Press the button whenever you want a report.'); };
    scroll();
  }

  function toastSafe(t, kind) { try { if (typeof toast === 'function') toast(t, kind || 'info'); } catch (e) {} }

  // A live list of steps inside one message, ticked as each one finishes.
  function stepList(msg, labels) {
    var ul = el('ul', 'kbr-steps'), rows = labels.map(function (l) {
      var li = el('li', 'kbr-step'); li.appendChild(el('i')); li.appendChild(el('span', null, l)); ul.appendChild(li); return li;
    });
    msg.appendChild(ul); scroll();
    return {
      go: function (i, text) { rows[i].className = 'kbr-step kbr-on'; if (text) rows[i].lastChild.textContent = text; scroll(); },
      ok: function (i, text) { rows[i].className = 'kbr-step kbr-ok'; if (text) rows[i].lastChild.textContent = text; },
      skip: function (i, text) { rows[i].className = 'kbr-step kbr-skip'; if (text) rows[i].lastChild.textContent = text; },
      fail: function (i, text) { rows[i].className = 'kbr-step kbr-bad'; if (text) rows[i].lastChild.textContent = text; }
    };
  }

  async function run(files) {
    running = true;
    try {
      var ok = [], notes = [];
      files.forEach(function (f) { var k = classifyFile(f.name); if (k.ok) ok.push({ file: f, kind: k }); else notes.push('“' + f.name + '” ' + k.why + '.'); });
      if (!ok.length) { say(notes.join(' ') + ' Press the button to try again.'); return; }

      // 1) read every file into Data Arrangement, one at a time (two ingests must never race on daState.datasets)
      var rd = say('Reading ' + plural(ok.length, 'file') + '…');
      var steps = stepList(rd, ok.map(function (o) { return o.file.name; }));
      var added = [], perFile = [];
      for (var i = 0; i < ok.length; i++) {
        steps.go(i);
        var before = daState.datasets.length;
        try {
          await daIngestFiles([ok[i].file]);
          var mine = daState.datasets.slice(before);
          added = added.concat(mine); perFile.push({ name: ok[i].file.name, kind: ok[i].kind.label, sets: mine });
          if (mine.length) steps.ok(i); else steps.fail(i, ok[i].file.name + ' (nothing readable found)');
        } catch (e) { steps.fail(i, ok[i].file.name + ' (' + (e && e.message ? e.message : 'could not be read') + ')'); }
      }
      var sorted = sortDatasets(added);
      if (!sorted.prose.length && !sorted.tables.length) {
        say('I could not find any text or tables in ' + (ok.length === 1 ? 'that file' : 'those files') + '. ' + notes.join(' ') + ' Try another file.');
        return;
      }

      // 2) say what she understood, in plain words
      var rel = relate(sorted.tables, sorted.prose), lines = [];
      perFile.forEach(function (p) {
        var s = sortDatasets(p.sets);
        var bits = [];
        if (s.prose.length) bits.push('written content (' + plural(s.prose.reduce(function (n, d) { return n + d.rows.length; }, 0), 'section') + ')');
        if (s.tables.length) bits.push(plural(s.tables.length, 'table') + ': ' + s.tables.map(function (d) { return cleanName(d.name) + ' (' + plural(d.rows.length, 'row') + ')'; }).join(', '));
        lines.push('• ' + p.name + ' → ' + (bits.join('; ') || 'nothing I could use'));
      });
      var txt = 'Here is what I found:\n' + lines.join('\n');
      var linked = rel.filter(function (r) { return r.topic; });
      if (sorted.prose.length && sorted.tables.length) {
        txt += '\n\nHow they fit together:\n' + (linked.length
          ? linked.map(function (r) { return '• ' + cleanName(r.table.name) + ' goes with “' + r.topic + '” (shared words: ' + r.shared.join(', ') + ')'; }).join('\n') +
            (linked.length < rel.length ? '\n• No clear match for ' + rel.filter(function (r) { return !r.topic; }).map(function (r) { return cleanName(r.table.name); }).join(', ') + ', so ' + (rel.length - linked.length === 1 ? 'it goes' : 'they go') + ' last.' : '')
          : '• I could not match any table to a section of the text by its words, so I will keep your tables in the order you gave them.');
      }
      if (notes.length) txt += '\n\nSkipped: ' + notes.join(' ');
      say(txt);
      remember('Build a report from: ' + files.map(function (f) { return f.name; }).join(', '), txt);
      var ordered = orderTables(rel).map(function (r) { return r.table; });

      // 3) charts or not? Only asked when there is a table to chart.
      var wantCharts = false;
      if (ordered.length) wantCharts = await askCharts(ordered.length);
      await build(sorted.prose, ordered, wantCharts);
    } catch (e) {
      console.error('[Build report]', e);
      say('Something went wrong while building the report: ' + (e && e.message ? e.message : 'unknown error') + '. Your files are still in Data Arrangement, so nothing is lost.');
    } finally { running = false; }
  }

  function askCharts(n) {
    return new Promise(function (resolve) {
      var m = say('Do you want charts or diagrams in the report? I would turn ' + (n === 1 ? 'your table' : 'each of your ' + n + ' tables') + ' into a chart. If not, the tables go in as they are.');
      var row = el('div', 'kbr-choices');
      var yes = el('button', 'kbr-choice kbr-yes', 'Yes, add charts'), no = el('button', 'kbr-choice', 'No, tables only');
      yes.type = no.type = 'button';
      var done = false;
      function pick(v, label) { if (done) return; done = true; row.remove(); chat().addMsg('user', label); resolve(v); }
      yes.onclick = function () { pick(true, 'Yes, add charts'); };
      no.onclick = function () { pick(false, 'No, tables only'); };
      row.appendChild(yes); row.appendChild(no); m.appendChild(row); scroll();
    });
  }

  async function build(prose, tables, charts) {
    var labels = [];
    if (charts && tables.length) labels.push('Turn the tables into charts');
    if (prose.length) labels.push('Put the written text on report pages');
    if (charts && tables.length) labels.push('Move the charts to the editor');
    else if (tables.length) labels.push('Put the tables on report pages');
    labels.push('Refine Report: structure and style');
    var m = say('On it. I will build it step by step.');
    var st = stepList(m, labels), n = 0, problems = [];
    async function step(fn, okText) {
      var i = n++; st.go(i);
      try { var r = await fn(); st.ok(i, okText && okText(r)); return true; }
      catch (e) { var msg = (e && e.message) ? e.message : 'failed'; problems.push(labels[i] + ': ' + msg); st.fail(i, labels[i] + ' (' + msg + ')'); return false; }
    }

    if (charts && tables.length) {
      await step(async function () {
        var made = 0;
        for (var i = 0; i < tables.length; i++) {
          daState.activeId = tables[i].id;
          if (typeof daRenderTabs === 'function') { try { daRenderTabs(); } catch (e) {} }
          var before = (window.dgTabsKadessa && window.dgTabsKadessa.overview) ? window.dgTabsKadessa.overview().count : 0;
          daPushToDiagrams(null);
          await wait(450);
          // The chart is already on its tab. The "how would you like to see it" boxes stay closed: this flow picks the default.
          try { if (typeof dgDismissMultiSuggest === 'function') dgDismissMultiSuggest(); } catch (e) {}
          try { var ov = document.getElementById('daDiagramConflictOverlay'); if (ov && ov.classList.contains('open') && typeof daCancelDiagramPush === 'function') daCancelDiagramPush(); } catch (e) {}
          var after = (window.dgTabsKadessa && window.dgTabsKadessa.overview) ? window.dgTabsKadessa.overview().count : before + 1;
          if (after > before || !window.dgTabsKadessa) made++;
        }
        if (!made) throw new Error('none of the tables could be charted (they may have no rows)');
        return made;
      }, function (r) { return plural(r, 'chart tab') + ' ready'; });
    }
    if (prose.length) {
      await step(async function () {
        var done = 0;
        for (var i = 0; i < prose.length; i++) { await kadessaInsertReportFromProse({ dataset_name: prose[i].name }); done++; }
        return done;
      }, function (r) { return 'Report text placed (' + plural(r, 'document') + ')'; });
    }
    if (charts && tables.length) {
      await step(async function () {
        if (!window.dgTabsKadessa) throw new Error('the chart tabs are not ready');
        var r = await window.dgTabsKadessa.push({ which: 'all', placement: 'tab_pages' });
        if (r && r.say) problems.push(r.say);
        return r;
      }, function () { return 'Charts placed, one page per table'; });
    } else if (tables.length) {
      await step(async function () {
        for (var i = 0; i < tables.length; i++) { daState.activeId = tables[i].id; await daPushToWorkflow('new', {}); }
        return tables.length;
      }, function (r) { return plural(r, 'table') + ' placed on report pages'; });
    }
    await step(async function () {
      await wait(250);
      var r = await pdfedRunRefineReportAuto({});
      return r && r.summaryLine;
    }, function (r) { return r || 'Report refined'; });

    var final = problems.length
      ? 'The report is in the editor, with some trouble: ' + problems.join(' ') + ' Everything on the pages is editable.'
      : 'Your report is ready in the editor. Everything on the pages is editable, and Ctrl+Z undoes any change. Tell me what to change, for example “make the headings bigger” or “move the revenue chart up”.';
    say(final);
    remember('Report choice: ' + (charts ? 'with charts' : 'tables only'), final);
  }

  injectBar();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectBar);
})();
