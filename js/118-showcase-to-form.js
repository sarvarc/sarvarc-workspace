// Showcase -> Forms gallery: create in Showcase, push straight to a form (no download or re-upload).
(function () {
  function el(tag, css, text) { var e = document.createElement(tag); e.style.cssText = css || ''; if (text) e.textContent = text; return e; }
  // Shared by the dialog and Kadessa. Resolves with the file size.
  function push(f, video, onRender) {
    return window.mfGalIsPro().then(function (pro) {
      if (video && !pro) throw new Error('Video is part of SARVARC Plus. You can still add an image.');
      if (video && f.gallery && f.gallery.items.some(function (i) { return i.v; }) && !confirm('Replace the existing video in “' + (f.title || 'Untitled form') + '”?')) throw new Error('Kept the old video.');
      if (video && window.mfSplitOn && window.mfSplitOn(f) && !confirm('This theme shows images only, so the video will not be visible. Add anyway?')) throw new Error('Not added.');
      if (onRender) onRender();
      var make = function () { return video ? window.sppVideoForForm(window.mfGalLimits.bytes, window.mfGalLimits.secs) : window.sppStillForForm(); };
      // Same export gate as the PNG / Video buttons.
      var out = null, err = null;
      return window.sppGate(function () { return make().then(function (x) { out = x; }, function (e) { err = e; }); })
        .then(function () { if (err) throw err; if (!out) throw new Error('Not added.'); return window.mfGalSend(f, out).then(function () { return out.size; }); });
    });
  }
  // Kadessa: form is picked by name; no name means the open form (or the only one). Never guesses between several.
  window.sppSendToForm = function (name, video) {
    var forms = (window.mfState && window.mfState.forms) || [], q = String(name || '').trim().toLowerCase();
    var title = function (f) { return f.title || 'Untitled form'; };
    var hit = q ? forms.filter(function (f) { return title(f).toLowerCase() === q; })
      : forms.filter(function (f) { return f.id === window.mfState.currentId; });
    if (q && !hit.length) hit = forms.filter(function (f) { return String(f.id).toLowerCase() === q; });
    if (q && !hit.length) hit = forms.filter(function (f) { return title(f).toLowerCase().indexOf(q) !== -1; });
    if (!q && !hit.length && forms.length === 1) hit = forms;
    if (hit.length !== 1) return Promise.resolve(forms.length ? 'Which form should I add it to? You have: ' + forms.map(title).slice(0, 12).join(', ') + '.' : 'You have no forms yet. Create one in Make Forms first.');
    return push(hit[0], video).then(function (size) {
      return 'Added the ' + (video ? 'video (' + (size / 1048576).toFixed(1) + ' MB)' : 'image') + ' to “' + title(hit[0]) + '”. Publish the form again to update its link.';
    }, function (e) { return 'Not added to the form: ' + e.message; });
  };
  window.sppToForm = function () {
    var forms = (window.mfState && window.mfState.forms) || [];
    var say = function (t, k) { if (typeof window.toast === 'function') window.toast(t, k || 'info'); };
    if (!forms.length) { say('Create a form in Make Forms first'); return; }
    var back = el('div', 'position:fixed;inset:0;z-index:2147483000;background:rgba(5,10,20,.6);display:flex;align-items:center;justify-content:center;padding:16px');
    var box = el('div', 'background:#fff;color:#111;border-radius:14px;padding:20px;width:320px;max-width:100%;display:grid;gap:10px;font:14px Inter,sans-serif');
    var sel = el('select', 'padding:9px;border-radius:8px;border:1px solid #ccd');
    forms.forEach(function (f) { var o = el('option', '', f.title || 'Untitled form'); o.value = f.id; o.selected = f.id === window.mfState.currentId; sel.appendChild(o); });
    var btn = 'padding:10px;border-radius:8px;border:0;cursor:pointer;background:#1A4FD8;color:#fff;font-weight:600';
    var img = el('button', btn, 'Add as image'), vid = el('button', btn, 'Add as video'), close = el('button', btn + ';background:#eef;color:#123', 'Cancel');
    var msg = el('div', 'min-height:18px;font-size:13px');
    var busy = false;
    function send(video) {
      var f = forms.filter(function (x) { return String(x.id) === sel.value; })[0]; if (!f || busy) return;
      busy = true; img.disabled = vid.disabled = close.disabled = sel.disabled = true;
      msg.textContent = 'Checking…';
      var size = 0;
      // Video rendering shows its progress bar in Showcase, so the dialog steps aside meanwhile.
      push(f, video, function () { msg.textContent = video ? 'Creating and compressing…' : 'Compressing…'; if (video) back.style.display = 'none'; })
        .then(function (n) { size = n; })
        .then(function () {
          msg.textContent = 'Added to “' + (f.title || 'Untitled form') + '”' + (video ? ' (' + (size / 1048576).toFixed(1) + ' MB)' : '') + '. Publish the form again to update its link.';
          close.textContent = 'Done';
        })
        .catch(function (e) { msg.textContent = e.message || 'Could not add it.'; })
        .then(function () { busy = false; back.style.display = 'flex'; img.disabled = vid.disabled = close.disabled = sel.disabled = false; });
    }
    img.onclick = function () { send(false); };
    vid.onclick = function () { send(true); };
    close.onclick = function () { back.remove(); };
    [el('b', '', 'Add to Form gallery'), sel, img, vid, msg, close].forEach(function (n) { box.appendChild(n); });
    back.appendChild(box); document.body.appendChild(back);
  };
})();
