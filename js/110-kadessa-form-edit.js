// Kadessa can CHANGE questions that are already in a form (mf_edit_fields).
//
// Before this file she could only add a field, remove a field, or flip "required". Asked to change the 3rd question she had no
// tool for it, so she said "done" and nothing happened. She also never saw field ids, question numbers or choices, so even the
// tools she had could not point at a question.
//
// What this adds:
//   overview(form)  what she is told about the form (context.fields): for every item its position n, its question number q
//                   (section headings are not questions, so they get no q), its id, type, label, required, and the real choices.
//   apply(p)        p = { edits: [ { id? | q?, label?, options?, required?, type?, stars? }, ... ] }
//                   ALL edits are checked first. If one is wrong (no such question, a dropdown with no choices) NOTHING changes
//                   and she gets a plain sentence. Otherwise every edit lands together as ONE undo step (Ctrl+Z puts the whole
//                   batch back) and she gets one line saying what really changed. The ids stay the same, so a form that is
//                   already published keeps working and old responses stay attached to the right question.
//
// window.mfEditKadessa = { overview, resolve, apply }
(function () {
  'use strict';

  var CHOICE = { mcq: 1, select: 1 };
  // Types a question may be switched between. Section headings and signatures are never converted to or from.
  var SWITCHABLE = { text: 1, paragraph: 1, number: 1, date: 1, checkbox: 1, mcq: 1, select: 1, rating: 1 };
  var MAX_OVERVIEW = 80;

  function str(v) { return String(v == null ? '' : v); }
  function noDash(s) { return str(s).replace(/\u2014/g, '-').replace(/\u2013/g, '-'); }
  function tidy(s, n) { return noDash(s).replace(/\s+/g, ' ').trim().slice(0, n || 120); }
  function short(s, n) { s = str(s); return s.length > (n || 60) ? s.slice(0, (n || 60) - 1).trim() + '...' : s; }
  function isQuestion(f) { return f && f.type !== 'heading'; }

  function cleanOptions(list) {
    if (!Array.isArray(list)) return null;
    var seen = {}, out = [];
    for (var i = 0; i < list.length && out.length < 12; i++) {
      var t = tidy(list[i], 60);
      if (!t) continue;
      var k = t.toLowerCase();
      if (seen[k]) continue;
      seen[k] = 1;
      out.push(t);
    }
    return out.length >= 2 ? out : null;
  }

  // ── What she is told about the form (context.fields) ───────────────────────────────────
  function overview(form) {
    var fields = (form && form.fields) || [];
    var q = 0;
    return fields.slice(0, MAX_OVERVIEW).map(function (f, i) {
      var o = { n: i + 1, id: f.id, type: f.type, label: str(f.label), required: !!f.required };
      if (isQuestion(f)) o.q = ++q; // a section heading is not a question, so "the 3rd question" skips headings
      if (CHOICE[f.type] && Array.isArray(f.options)) o.options = f.options.slice(0, 12).map(function (x) { return short(x, 60); });
      if (f.type === 'rating') o.stars = f.max || 5;
      return o;
    });
  }

  function questionCount(form) {
    return ((form && form.fields) || []).filter(isQuestion).length;
  }

  // ── Which question does an edit mean? Strict. id first, then the question number. ──────
  function resolve(form, e) {
    var fields = (form && form.fields) || [];
    if (e && e.id != null && str(e.id).trim() !== '') {
      var id = str(e.id).trim();
      for (var i = 0; i < fields.length; i++) if (fields[i].id === id) return { field: fields[i], index: i, q: qOf(fields, i) };
      throw new Error('there is no question with the id "' + id + '" in this form');
    }
    var n = Math.round(Number(e && e.q));
    if (!isFinite(n) || n < 1) throw new Error('an edit did not say which question (it needs the id or the question number)');
    var seen = 0;
    for (var j = 0; j < fields.length; j++) {
      if (!isQuestion(fields[j])) continue;
      if (++seen === n) return { field: fields[j], index: j, q: n };
    }
    var total = questionCount(form);
    throw new Error('question ' + n + ' does not exist, this form has ' + total + ' question' + (total === 1 ? '' : 's'));
  }
  function qOf(fields, idx) {
    if (!isQuestion(fields[idx])) return null;
    var c = 0;
    for (var i = 0; i <= idx; i++) if (isQuestion(fields[i])) c++;
    return c;
  }

  // ── Check one edit against its question and work out the finished result (nothing is changed yet) ──
  function plan(hit, e) {
    var f = hit.field, name = hit.q ? 'question ' + hit.q : 'the section "' + short(f.label, 40) + '"';
    var out = { field: f, q: hit.q, before: str(f.label), changes: [] };
    var type = f.type;

    if (e.type != null && str(e.type).trim() !== '') {
      var nt = str(e.type).trim().toLowerCase();
      if (nt !== f.type) {
        if (f.type === 'heading' || f.type === 'signature' || nt === 'heading' || nt === 'signature' || !SWITCHABLE[nt] || !SWITCHABLE[f.type]) {
          throw new Error(name + ' is a ' + f.type + ' and I cannot switch it to ' + nt);
        }
        type = nt;
        out.type = nt;
        out.changes.push('type');
      }
    }

    if (e.label != null) {
      var lb = tidy(e.label, 120);
      if (!lb) throw new Error('the new wording for ' + name + ' was empty');
      if (lb !== f.label) { out.label = lb; out.changes.push('wording'); }
    }

    var wantsChoices = !!CHOICE[type];
    if (e.options != null) {
      if (!wantsChoices) throw new Error(name + ' is a ' + type + ' question, so it has no choices to change');
      var op = cleanOptions(e.options);
      if (!op) throw new Error('the choices for ' + name + ' need at least 2 different answers');
      if (JSON.stringify(op) !== JSON.stringify(f.options || [])) { out.options = op; out.changes.push('choices'); }
    } else if (wantsChoices && !CHOICE[f.type]) {
      // switched INTO a choice question without giving choices: she must write them, never leave placeholders
      throw new Error(name + ' would become a ' + type + ' question and needs real choices, so I did not change it');
    }

    if (e.required != null && !!e.required !== !!f.required) { out.required = !!e.required; out.changes.push(e.required ? 'now required' : 'now optional'); }

    if (type === 'rating') {
      if (e.stars != null) {
        var st = Math.min(10, Math.max(3, Math.round(Number(e.stars)) || 5));
        if (st !== (f.max || 5) || out.type === 'rating') {
          out.stars = st;
          if (!out.type) out.changes.push('stars');
        }
      } else if (out.type === 'rating') {
        out.stars = 5;
      }
    }
    return out;
  }

  // ── mf_edit_fields { edits: [...] } ────────────────────────────────────────────────────
  function apply(p) {
    p = p || {};
    var form = (typeof mfGetCurrentForm === 'function') ? mfGetCurrentForm() : null;
    if (!form) throw new Error('no form is open, so open the form you want to change first');
    var edits = Array.isArray(p.edits) ? p.edits.filter(function (e) { return e && typeof e === 'object'; }) : [];
    if (!edits.length) throw new Error('I was not told what to change');

    // 1) check everything first, so a bad edit never leaves the form half changed
    var plans = [], used = {};
    edits.forEach(function (e) {
      var hit = resolve(form, e);
      if (used[hit.field.id]) throw new Error((hit.q ? 'question ' + hit.q : 'a section') + ' was named twice, so I changed nothing');
      used[hit.field.id] = 1;
      plans.push(plan(hit, e));
    });
    var real = plans.filter(function (x) { return x.changes.length; });
    if (!real.length) return { say: 'Those questions already read that way, so I left the form as it was.' };

    // 2) apply together
    real.forEach(function (x) {
      var f = x.field;
      if (x.type) {
        f.type = x.type;
        if (!CHOICE[x.type]) delete f.options;
        if (x.type !== 'rating') delete f.max;
      }
      if (x.label != null) f.label = x.label;
      if (x.options) f.options = x.options;
      if (x.required != null) f.required = x.required;
      if (x.stars != null) f.max = x.stars;
    });
    if (typeof mfTouch === 'function') mfTouch(form); // ONE persist = ONE undo step for the whole batch
    if (typeof mfRenderFieldList === 'function') mfRenderFieldList();
    if (typeof mfRenderPreview === 'function') mfRenderPreview();
    flash(real);

    // 3) one honest line about what really happened
    var parts = real.map(function (x) {
      var who = x.q ? 'Question ' + x.q : 'Section';
      var bits = [];
      if (x.label != null) bits.push('now reads "' + short(x.label, 70) + '"');
      if (x.options) bits.push('choices: ' + x.options.slice(0, 6).join(', ') + (x.options.length > 6 ? ', ...' : ''));
      if (x.type) bits.push('is now a ' + x.type + ' question');
      if (x.required != null) bits.push(x.required ? 'is now required' : 'is now optional');
      if (x.stars != null && !x.type && x.label == null && !x.options) bits.push('now has ' + x.stars + ' stars');
      return who + ' ' + bits.join(', ');
    });
    var line = parts.join('. ') + '.';
    var skipped = plans.length - real.length;
    if (skipped) line += ' ' + skipped + ' other' + (skipped === 1 ? '' : 's') + ' already read that way.';
    line += ' Every other question is untouched. Ctrl+Z puts it all back.';
    return { say: line };
  }

  // Light flash on the questions that changed, using the same animation as moving a field. Never throws.
  function flash(real) {
    try {
      setTimeout(function () {
        real.forEach(function (x) {
          var el = document.querySelector('#mfPreviewPage [data-mf-fid="' + x.field.id + '"]');
          if (!el) return;
          el.classList.remove('mf-pv-moved');
          void el.offsetWidth;
          el.classList.add('mf-pv-moved');
        });
      }, 60);
    } catch (e) { /* the flash is only decoration */ }
  }

  window.mfEditKadessa = { overview: overview, resolve: resolve, apply: apply, questionCount: questionCount };
})();
