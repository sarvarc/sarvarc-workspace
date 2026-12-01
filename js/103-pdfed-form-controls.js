// ─── PDF EDITOR FORM CONTROLS + "PUSH RESPONSE TO EDITOR" ───
// Real checkboxes, dropdowns and choice groups on a PDF Editor page, and a way to push one saved
// Make Forms response into the editor as a ready, filled questionnaire.
// A control is an ordinary placed text box with a few extra keys, so undo/redo, Drive/session save,
// thumbnails, team sync and PDF/image export all keep working with no change:
//   ctl: 'check' | 'radio' | 'select'   what it is
//   options: [..]                       dropdown choices
//   group: 'fieldId'                    radios with the same group switch each other off
//   req: true                           required; shows a red dashed outline while it is empty
//   text                                the answer ('X' / '' for pushed forms, '[X] Label' for hand-made ones)
// Notes: CHANGES-form-controls.md
(function () {
  'use strict';

  const say = (m, k) => { try { if (typeof toast === 'function') toast(m, k || 'info'); } catch (e) {} };
  const mark = (i) => { try { if (typeof pdfedMarkModified === 'function') pdfedMarkModified(i); } catch (e) {} };
  const rerender = (i) => { try { if (typeof pdfedRenderPlacedTexts === 'function') pdfedRenderPlacedTexts(i); } catch (e) {} };

  // ── tick state helpers ──
  // Hand-made controls keep their mark inside the text: "[ ] Label" or "( ) Label".
  // Controls pushed from a form sit on a bubble that is already in the page picture, so they hold just "X" or "".
  const MARK_RE = /^(\s*)([\[(])\s*[xX]?\s*([\])])/;
  const isBracket = (it) => MARK_RE.test(it.text || '');
  function isOn(it) {
    const t = it.text || '';
    return isBracket(it) ? /^\s*[\[(]\s*[xX]\s*[\])]/.test(t) : t.trim().toUpperCase() === 'X';
  }
  function withOn(it, on) {
    const t = it.text || '';
    if (isBracket(it)) return t.replace(MARK_RE, (m, a, b, c) => a + b + (on ? 'X' : ' ') + c);
    return on ? 'X' : '';
  }

  // ── one change = one undo step, may touch several boxes (a radio group) ──
  function setVal(item, v) { item.text = v; delete item.html; }
  function change(changes, label, idx) {
    changes = changes.filter(c => c.from !== c.to);
    if (!changes.length) return;
    const pages = Array.from(new Set(changes.map(c => c.pi)));
    const apply = () => changes.forEach(c => setVal(c.item, c.to));
    const revert = () => changes.forEach(c => setVal(c.item, c.from));
    const refresh = () => { pages.forEach(mark); rerender(idx); };
    apply(); refresh();
    if (typeof pushAppHistory === 'function') {
      pushAppHistory({ label: label, undo: () => { revert(); refresh(); }, redo: () => { apply(); refresh(); } });
    }
  }

  function toggleCheck(item, idx) {
    change([{ item: item, pi: idx, from: item.text || '', to: withOn(item, !isOn(item)) }], 'Tick box', idx);
  }
  function pickRadio(item, idx) {
    const was = isOn(item), changes = [];
    (pdfed.pages || []).forEach((pg, pi) => {
      (pg.placedTexts || []).forEach(t => {
        if (t.ctl === 'radio' && item.group && t.group === item.group) {
          const on = (t === item) && !was;
          changes.push({ item: t, pi: pi, from: t.text || '', to: withOn(t, on) });
        }
      });
    });
    if (!changes.length) changes.push({ item: item, pi: idx, from: item.text || '', to: withOn(item, !was) });
    change(changes, 'Choose option', idx);
  }

  // ── dropdown menu ──
  let menuEl = null;
  function closeMenu() {
    if (menuEl) { menuEl.remove(); menuEl = null; }
    document.removeEventListener('mousedown', outside, true);
    document.removeEventListener('keydown', escKey, true);
  }
  function outside(e) { if (menuEl && !menuEl.contains(e.target)) closeMenu(); }
  function escKey(e) { if (e.key === 'Escape') closeMenu(); }
  function openMenu(item, idx, el) {
    closeMenu();
    const m = document.createElement('div');
    m.className = 'pdfed-ctl-menu';
    m.setAttribute('role', 'listbox');
    if (item.accent) m.style.setProperty('--ctl-accent', item.accent);
    (item.options || []).forEach(o => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pdfed-ctl-opt' + (o === item.text ? ' on' : '');
      b.textContent = o; b.setAttribute('role', 'option');
      b.onclick = (ev) => { ev.stopPropagation(); closeMenu(); change([{ item: item, pi: idx, from: item.text || '', to: o }], 'Choose answer', idx); };
      m.appendChild(b);
    });
    if (!(item.options || []).length) {
      const e = document.createElement('div'); e.className = 'pdfed-ctl-empty'; e.textContent = 'No options yet'; m.appendChild(e);
    }
    const foot = document.createElement('div'); foot.className = 'pdfed-ctl-foot';
    if (item.text) {
      const c = document.createElement('button'); c.type = 'button'; c.className = 'pdfed-ctl-opt muted'; c.textContent = 'Clear answer';
      c.onclick = (ev) => { ev.stopPropagation(); closeMenu(); change([{ item: item, pi: idx, from: item.text || '', to: '' }], 'Clear answer', idx); };
      foot.appendChild(c);
    }
    if (!item.fromForm) {
      const ed = document.createElement('button'); ed.type = 'button'; ed.className = 'pdfed-ctl-opt muted'; ed.textContent = 'Edit options…';
      ed.onclick = (ev) => { ev.stopPropagation(); closeMenu(); editOptions(item, idx); };
      foot.appendChild(ed);
    }
    if (foot.children.length) m.appendChild(foot);
    document.body.appendChild(m);
    const r = el.getBoundingClientRect();
    m.style.minWidth = Math.max(160, r.width) + 'px';
    const mh = m.offsetHeight, mw = m.offsetWidth;
    let left = Math.min(Math.max(8, r.left), window.innerWidth - mw - 8);
    let top = r.bottom + 4;
    if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 4);
    m.style.left = left + 'px'; m.style.top = top + 'px';
    menuEl = m;
    setTimeout(() => { document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', escKey, true); }, 0);
  }

  // ── edit a dropdown's options (hand-made dropdowns only) ──
  function editOptions(item, idx) {
    const ov = document.createElement('div');
    ov.className = 'pdfed-ctl-modal';
    ov.innerHTML = '<div class="pdfed-ctl-card" role="dialog" aria-label="Dropdown options"><h4>Dropdown options</h4>' +
      '<p>One option per line.</p><textarea rows="6" spellcheck="false"></textarea>' +
      '<div class="pdfed-ctl-btns"><button type="button" data-a="x">Cancel</button><button type="button" class="pri" data-a="ok">Save</button></div></div>';
    const ta = ov.querySelector('textarea');
    ta.value = (item.options || []).join('\n');
    const close = () => ov.remove();
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
    ov.querySelector('[data-a="x"]').onclick = close;
    ov.querySelector('[data-a="ok"]').onclick = () => {
      const list = ta.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      const keep = item.text && list.indexOf(item.text) > -1 ? item.text : '';
      item.options = list;
      setVal(item, keep);
      mark(idx); rerender(idx); close();
    };
    document.body.appendChild(ov);
    ta.focus();
  }

  // ── called by pdfedRenderPlacedTexts for every box ──
  window.pdfedCtlDecorate = function (el, content, item, idx) {
    if (!item || (!item.ctl && !item.req)) return;
    if (item.accent) el.style.setProperty('--ctl-accent', item.accent);
    const empty = () => !(item.text || '').trim();
    if (item.req) {
      el.classList.add('pdfed-req');
      if (empty()) el.classList.add('pdfed-ctl-missing');
      content.addEventListener('input', () => el.classList.toggle('pdfed-ctl-missing', empty()));
    }
    if (!item.ctl) return;
    el.classList.add('pdfed-ctl', 'pdfed-ctl-' + item.ctl);
    content.contentEditable = 'false';
    content.style.cursor = 'pointer';
    content.style.userSelect = 'none';
    // Answers keep working even when the layout is locked.
    el.style.pointerEvents = 'auto';
    content.style.pointerEvents = 'auto';
    if (item.ctl === 'select') {
      content.dataset.ph = item.ph || 'Select';
      content.setAttribute('role', 'combobox');
      const caret = document.createElement('span');
      caret.className = 'pdfed-ctl-caret'; caret.setAttribute('aria-hidden', 'true'); caret.textContent = '\u25BE';
      el.appendChild(caret);
    }
    let sx = null, sy = null;
    // Listen on the whole box, not just the text: on the first click the editor's selection overlay
    // slides over the box between mouse-down and mouse-up, so the click lands on the box, not on the text.
    el.addEventListener('mousedown', (e) => { sx = e.clientX; sy = e.clientY; }, true);
    el.addEventListener('click', (e) => {
      const dragged = sx !== null && (Math.abs(e.clientX - sx) > 4 || Math.abs(e.clientY - sy) > 4);
      sx = sy = null;
      if (dragged) return; // that was a drag, not a click
      if (e.target && e.target.closest && (e.target.closest('button') || (e.target.dataset && e.target.dataset.dir))) return; // badges and resize handles
      if (document.activeElement === content) return;                           // editing a hand-made label
      e.stopPropagation();
      if (item.ctl === 'check') toggleCheck(item, idx);
      else if (item.ctl === 'radio') pickRadio(item, idx);
      else openMenu(item, idx, el);
    });
    // Hand-made checkbox / choice labels can be renamed with a double click.
    if (!item.fromForm && (item.ctl === 'check' || item.ctl === 'radio') && !item.locked) {
      content.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        content.contentEditable = 'true'; content.style.userSelect = 'text'; content.style.cursor = 'text';
        content.focus();
      });
      content.addEventListener('blur', () => {
        if (content.contentEditable !== 'true') return;
        content.contentEditable = 'false'; content.style.userSelect = 'none'; content.style.cursor = 'pointer';
        const t = (content.innerText || content.textContent || '').replace(/\n+/g, ' ').trim();
        const kept = ((item.text || '').match(MARK_RE) || [])[0];
        const markPart = (kept || (item.ctl === 'radio' ? '( )' : '[ ]')).trim();
        item.text = MARK_RE.test(t) ? t : (markPart + ' ' + t);
        delete item.html; mark(idx);
      });
    }
  };

  // ── Fields tool (Quick Tools bar): add a hand-made control to the open page ──
  window.pdfedCtlAdd = function (kind) {
    if (typeof pdfed === 'undefined' || pdfed.active < 0 || !pdfed.pages || !pdfed.pages[pdfed.active]) { say('Open a page first', 'info'); return; }
    const idx = pdfed.active, pg = pdfed.pages[idx];
    const pc = document.getElementById('pdfedPageCanvas');
    const W = (pc && pc.width) || 800, H = (pc && pc.height) || 1100;
    if (!pg.placedTexts) pg.placedTexts = [];
    const fs = Math.max(14, Math.round(W / 42));
    const n = pg.placedTexts.filter(t => t.ctl).length;
    const x = Math.round(W * 0.12 + (n % 6) * 14), y0 = Math.round(H * 0.12 + (n % 14) * fs * 2.4);
    const mk = (extra, dy) => Object.assign({
      id: 'ptxt_' + (++pdfedPlacedTextSeq), x: x, y: Math.round(y0 + (dy || 0)), fontSize: fs, fontFamily: 'Inter',
      color: '#101820', bold: false, italic: false, underline: false, align: 'left', locked: false, zIndex: pdfedNextZ(pg), text: ''
    }, extra);
    const added = [];
    if (kind === 'check') added.push(mk({ ctl: 'check', text: '[ ] Checkbox label' }));
    else if (kind === 'select') added.push(mk({ ctl: 'select', options: ['Option 1', 'Option 2', 'Option 3'], ph: 'Select', w: Math.round(fs * 14) }));
    else if (kind === 'radio') {
      const g = 'grp_' + Date.now().toString(36);
      [1, 2, 3].forEach((k, i) => added.push(mk({ ctl: 'radio', group: g, text: '( ) Option ' + k }, i * fs * 1.9)));
    } else return;
    added.forEach(it => pg.placedTexts.push(it));
    mark(idx); rerender(idx);
    if (typeof pushAppHistory === 'function') {
      pushAppHistory({
        label: 'Add form field',
        undo: () => { added.forEach(it => { const i = pg.placedTexts.indexOf(it); if (i > -1) pg.placedTexts.splice(i, 1); }); mark(idx); rerender(idx); },
        redo: () => { added.forEach(it => { if (pg.placedTexts.indexOf(it) === -1) pg.placedTexts.push(it); }); mark(idx); rerender(idx); }
      });
    }
    say(kind === 'select' ? 'Dropdown added, click it to pick, Edit options to rename' : 'Added, click to tick, double-click to rename', 'success');
  };

  // ── Push ONE response from Make Forms into the editor ──
  function kitRead() { try { return JSON.parse(localStorage.getItem('sarvarc_brand_kit_v1')) || {}; } catch (e) { return {}; } }
  const dayFmt = (t) => { try { return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } };

  // Called by mfPushToWorkspace for every fillable spot it found. Returns the extra keys for that box.
  window.mfRespItemExtras = function (t) {
    const R = window.__mfRespPush;
    if (!R || !t || !t.fid) return {};
    const fl = R.fields[t.fid]; if (!fl) return {};
    const v = R.values[t.fid];
    const req = !!fl.required;
    const has = v != null && v !== '' && v !== false;
    const ac = R.accent ? { accent: R.accent } : {};
    const mk = R.accent ? { accent: R.accent, color: R.accent, bold: true } : { bold: true }; // tick marks in the form's own colour
    switch (t.kind) {
      case 'check': return Object.assign({ ctl: 'check', req: req, text: v ? 'X' : '' }, mk);
      case 'radio': {
        const opt = (fl.options || [])[t.optIdx];
        return Object.assign({ ctl: 'radio', group: fl.id, req: req, text: (has && opt != null && v === opt) ? 'X' : '' }, mk);
      }
      case 'select': return Object.assign({ ctl: 'select', options: (fl.options || []).slice(), fromForm: true, ph: 'Select', req: req, text: has ? String(v) : '' }, ac);
      case 'rating': {
        const max = Math.min(10, Math.max(3, parseInt(fl.max, 10) || 5));
        const opts = []; for (let n = 1; n <= max; n++) opts.push(n + ' / ' + max);
        const cur = parseInt(v, 10) || 0;
        return Object.assign({ ctl: 'select', options: opts, fromForm: true, ph: 'Rate', req: req, text: cur ? (cur + ' / ' + max) : '' }, ac);
      }
      case 'sig': return Object.assign({ req: req, text: '' }, ac);
      default: return Object.assign({ req: req, text: has ? String(v) : '' }, ac);
    }
  };

  // A quiet line at the foot of every page: company, who answered, which response, when.
  window.mfRespFooterItem = function (pageIdx, totalPages, pxPerMm, pageHeightPx, eW) {
    const R = window.__mfRespPush; if (!R || !R.footer) return null;
    const fontPx = Math.round(8 * 0.3528 * pxPerMm);
    return {
      id: 'ptxt_mf_foot_' + Date.now() + '_' + pageIdx, text: R.footer,
      x: Math.round(12 * pxPerMm), y: pageHeightPx - Math.round(8 * pxPerMm) - fontPx,
      w: Math.round(eW * 0.62), fontSize: fontPx, fontFamily: 'Inter', color: '#96a0b1',
      bold: false, italic: false, underline: false, align: 'left', locked: true, zIndex: 0
    };
  };

  window.mfPushResponseToEditor = async function (id, ev) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const B = window.mfRespPushBridge; // private Make Forms state, exposed by js/41
    if (!B || typeof mfGetCurrentForm !== 'function' || typeof mfGetResponses !== 'function') { say('Push to Editor is unavailable right now', 'error'); return; }
    const f = mfGetCurrentForm();
    if (!f) { say('Open a form first', 'error'); return; }
    const r = mfGetResponses(f).find(x => x.id === id);
    if (!r) { say('Response not found', 'error'); return; }
    if (B.busy()) return;
    const page = document.getElementById('mfPreviewPage');
    if (!page) { say('Push to Editor is unavailable right now', 'error'); return; }
    const ident = B.identity(f, r), comp = B.completion(f, r);
    const kit = kitRead(), company = (kit.company || '').trim();
    const all = mfGetResponses(f).slice().sort((a, b) => a.createdAt - b.createdAt);
    const num = all.findIndex(x => x.id === r.id) + 1;
    const who = ident.hasName ? ident.name : ('Response #' + num);
    const fields = {}; (f.fields || []).forEach(fl => { fields[fl.id] = fl; });
    const footer = [company, who, 'Response #' + num, dayFmt(r.createdAt)].filter(Boolean).join('  \u00B7  ');
    const savedDraft = B.getDraft(), savedActive = B.getActive();
    const before = (pdfed.pages || []).length;
    window.__mfRespPush = { values: r.values || {}, fields: fields, label: (f.title || 'Form') + ' \u00B7 ' + who, footer: footer, accent: f.accentColor || '' };
    try {
      // Push the form with EMPTY fields, so the page picture keeps the logo, title, description, headings and
      // required stars, and every answer lands as a real control on top instead of being flattened into the picture.
      B.setDraft({});
      mfRenderPreview();
      page.classList.add('mf-resp-push-clean');
      await new Promise(res => setTimeout(res, 70));
      await mfPushToWorkspace();
    } finally {
      page.classList.remove('mf-resp-push-clean');
      window.__mfRespPush = null;
      B.setDraft(savedDraft); B.setActive(savedActive);
      try { mfRenderPreview(); } catch (e) {}
    }
    if ((pdfed.pages || []).length > before) {
      const miss = comp.reqMissing > 0 ? (', ' + comp.reqMissing + ' required left blank (outlined in red)') : '';
      say(who + ': ' + comp.answered + ' of ' + comp.total + ' answered' + miss + '. Tick, pick and type right on the page.', comp.reqMissing > 0 ? 'info' : 'success');
    }
  };
})();
