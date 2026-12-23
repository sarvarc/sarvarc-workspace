/* ===== MAKE FORMS > GALLERY =====
 * Owners add their own marketing images (any size or shape). Visitors see them in a premium 3D gallery
 * while filling the form: Guided forms show it after the welcome screen and keep it in the corner while
 * people answer; Standard forms show it as a strip above the questions.
 *
 * Data: f.gallery = { on, glow: 'off'|'sub'|'full', title, items: [{ id, cap, r }] } (small, lives with the
 * form). The image data itself lives in IndexedDB (like attachments) so localStorage never fills up.
 * Published as forms.gallery (see supabase/15-form-gallery.sql).
 * Public: window.mfGalleryNode(), window.mfGalPayload(f).  Wraps mfGdScreens / mfGdRender (js/73).
 */
(function () {
  'use strict';
  var MAX = 8, KEY = 'sarvarcFormsGallery';
  var blobs = {}, node = null, shownId = null;

  // ─── GALLERY ENGINE ───
  // Mounts the owner's marketing images on a form root: a soft glow that takes the active image's colours
  // (under the template's own effects), plus a 3D carousel "dock" that is big on the gallery screen and
  // glides into the corner while people answer. Each image keeps its own shape (framed over a blurred copy
  // of itself), so mixed sizes look premium. items = [{ src, cap, r }] (r = width / height).
  // The same engine lives in forms-page/index.html (respondent page) and js/79-make-forms-gallery.js (preview).
  // Speed note: every image becomes a blob URL ONCE (shared, cheap to decode) and a tiny 40px colour thumb is
  // drawn from it. The soft backdrops use that thumb, so the browser never runs a live blur() on a big photo.
  function gxBlobUrl(src) {
    try {
      var c = src.indexOf(','), mime = (src.slice(5, c).split(';')[0]) || 'image/webp';
      var bin = atob(src.slice(c + 1)), len = bin.length, u = new Uint8Array(len);
      for (var i = 0; i < len; i++) u[i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([u], { type: mime }));
    } catch (e) { return src; }
  }
  // A looping video (if the owner set one) is shown alone; otherwise the images.
  function gxPick(a) {
    for (var i = 0; i < a.length; i++) if (a[i] && a[i].v) return [a[i]];
    return a.filter(function (m) { return !m.v; });
  }
  function gxMount(root, items, o) {
    o = o || {};
    items = gxPick(items);
    var n = items.length, cur = 0, hover = false, drag = null, timer = 0, ai = 0, ro = null, mmRaf = 0, mmE = null;
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var urls = items.map(function (m) { return gxBlobUrl(m.src); }), thumbs = [], vids = [];
    var amb = document.createElement('div'); amb.className = 'gx-amb'; amb.setAttribute('aria-hidden', 'true'); amb.innerHTML = '<i></i><i></i>';
    var dock = document.createElement('div'); dock.className = 'gx-dock ' + (o.strip ? 'gx-strip' : 'gx-hidden');
    dock.setAttribute('role', 'region'); dock.setAttribute('aria-label', 'Image gallery');
    dock.innerHTML = '<div class="gx-stage"></div><div class="gx-cap"><b></b></div><div class="gx-ctrl"><button type="button" class="gx-arrow" aria-label="Previous image">&#8249;</button><div class="gx-dots"></div><button type="button" class="gx-arrow" aria-label="Next image">&#8250;</button></div>';
    root.insertBefore(amb, root.firstChild); root.appendChild(dock);
    if (items.length && items[0].v) dock.classList.add('gx-vid');
  var veil = document.createElement('div'); veil.className = 'gx-veil'; veil.setAttribute('aria-hidden', 'true'); root.appendChild(veil);
    root.classList.add('gx-on');
    ['off', 'sub', 'full'].forEach(function (g) { root.classList.remove('gx-g-' + g); });
    root.classList.add('gx-g-' + (o.glow === 'off' || o.glow === 'full' ? o.glow : 'sub'));
    var stage = dock.querySelector('.gx-stage'), dots = dock.querySelector('.gx-dots'), cb = dock.querySelector('.gx-cap b'), ab = amb.children;
    function paintAmb() {
      var t = thumbs[cur]; if (!t) return;
      ai = 1 - ai; ab[ai].style.backgroundImage = 'url("' + t + '")'; ab[ai].classList.add('on'); ab[1 - ai].classList.remove('on');
    }
    function thumb(i, im, bg) {
      try {
        var iw = im.videoWidth || im.naturalWidth || 1, ih = im.videoHeight || im.naturalHeight || 1;
        var w = 40, h = Math.max(8, Math.round(w * ih / iw));
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var x = c.getContext('2d'); try { x.filter = 'saturate(1.35) brightness(.85)'; } catch (e) {}
        x.drawImage(im, 0, 0, w, h);
        thumbs[i] = c.toDataURL('image/jpeg', 0.7);
      } catch (e) { thumbs[i] = urls[i]; }
      bg.style.backgroundImage = 'url("' + thumbs[i] + '")';
      if (i === cur) paintAmb();
    }
    var slides = items.map(function (m, i) {
      var d = document.createElement('div'); d.className = 'gx-slide';
      var bg = document.createElement('div'); bg.className = 'bg';
      var fg, sh = document.createElement('u'); sh.className = 'shade';
      if (m.v) { // looping video: muted, inline, no controls; plays only while the dock is visible
        fg = document.createElement('video'); fg.className = 'fg'; fg.muted = true; fg.defaultMuted = true; fg.loop = true;
        fg.playsInline = true; fg.setAttribute('playsinline', ''); fg.setAttribute('muted', ''); fg.preload = 'auto'; fg.disablePictureInPicture = true;
        if (m.poster) { fg.poster = m.poster; var pi = new Image(); pi.onload = function () { thumb(i, pi, bg); }; pi.src = m.poster; }
        else fg.addEventListener('loadeddata', function () { thumb(i, fg, bg); }, { once: true });
        fg.src = urls[i]; vids.push(fg);
      } else {
        fg = document.createElement('img'); fg.className = 'fg'; fg.alt = m.cap || ''; fg.draggable = false; fg.decoding = 'async';
        fg.onload = function () { thumb(i, fg, bg); };
        fg.src = urls[i];
      }
      d.appendChild(bg); d.appendChild(fg); d.appendChild(sh); d._sh = sh;
      d.addEventListener('click', function () { go(i); }); stage.appendChild(d);
      var t = document.createElement('i'); t.addEventListener('click', function () { go(i); }); dots.appendChild(t);
      return d;
    });
    function layout() {
      var SW = stage.clientWidth || 600, SH = stage.clientHeight || 340, CH = Math.min(SH - 56, 340);
      var dim = items.map(function (m) {
        var r = Math.max(0.62, Math.min(1.75, m.r || 0.8)), h = Math.min(CH, Math.sqrt(CH * CH * 0.85 / r)), w = h * r; // equal visual weight for every shape
        if (w > SW * 0.74) { w = SW * 0.74; h = w / r; }
        return [w, h];
      });
      slides.forEach(function (s, i) {
        var d = i - cur; if (d > n / 2) d -= n; if (d < -n / 2) d += n;
        var a = Math.abs(d), x = 0, k = cur;
        for (var t = 0; t < a; t++) { var nx = ((k + (d > 0 ? 1 : -1)) % n + n) % n; x += (dim[k][0] + dim[nx][0]) / 2 * 0.6; k = nx; }
        if (d < 0) x = -x;
        s.style.width = dim[i][0] + 'px'; s.style.height = dim[i][1] + 'px';
        s.style.marginLeft = -dim[i][0] / 2 + 'px'; s.style.top = (SH - dim[i][1]) / 2 - 8 + 'px';
        s.style.transform = 'translateX(' + x + 'px) translateZ(' + (-a * 170) + 'px) rotateY(' + (-d * 34) + 'deg) scale(' + (1 - a * 0.06) + ')';
        s.style.opacity = a > 2 ? 0 : 1 - a * 0.28;
        s._sh.style.opacity = a ? Math.min(0.4, a * 0.16) : 0; // depth by darkening (cheap), not by a live blur filter
        s.classList.toggle('gx-off', a > 2); s.style.zIndex = 10 - a; s.classList.toggle('active', a === 0); s.style.pointerEvents = a > 2 ? 'none' : 'auto';
      });
    }
    function select() {
      layout();
      for (var i = 0; i < dots.children.length; i++) dots.children[i].classList.toggle('on', i === cur);
      paintAmb();
      cb.style.opacity = 0; setTimeout(function () { cb.textContent = items[cur].cap || ''; cb.style.opacity = 1; }, 220);
    }
    function go(i) { cur = (i + n) % n; select(); restart(); }
    function restart() {
      clearInterval(timer);
      if (calm || n < 2) return;
      timer = setInterval(function () {
        if (!root.isConnected) { api.destroy(); return; }
        var ae = document.activeElement; // never animate while someone is typing: keeps typing smooth
        if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
        if (!hover && !document.hidden) go(cur + 1);
      }, 3800);
    }
    var ar = dock.querySelectorAll('.gx-arrow');
    ar[0].addEventListener('click', function () { go(cur - 1); });
    ar[1].addEventListener('click', function () { go(cur + 1); });
    stage.addEventListener('mouseenter', function () { hover = true; });
    stage.addEventListener('mouseleave', function () { hover = false; stage.style.perspectiveOrigin = '50% 45%'; });
    stage.addEventListener('mousemove', function (e) {
      if (calm || dock.classList.contains('gx-docked')) return;
      mmE = e; if (mmRaf) return;
      mmRaf = requestAnimationFrame(function () { // at most one update per frame
        mmRaf = 0; var b = stage.getBoundingClientRect(); if (!mmE || !b.width) return;
        stage.style.perspectiveOrigin = (50 + ((mmE.clientX - b.left) / b.width - 0.5) * 24) + '% ' + (45 + ((mmE.clientY - b.top) / b.height - 0.5) * 16) + '%';
      });
    });
    stage.addEventListener('pointerdown', function (e) { drag = e.clientX; });
    function up(e) {
      if (drag === null) return;
      var dx = e.clientX - drag; drag = null;
      if (!dock.classList.contains('gx-docked') && Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1));
    }
    document.addEventListener('pointerup', up);
    if (o.onOpen) dock.addEventListener('click', function (e) {
      if (dock.classList.contains('gx-docked')) { e.stopPropagation(); e.preventDefault(); o.onOpen(); }
    }, true);
    if (window.ResizeObserver) { ro = new ResizeObserver(layout); ro.observe(stage); }
    // ---- looping video helpers ----
    var snd = null;
    function vplay() { vids.forEach(function (v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }); }
    function vpause() { vids.forEach(function (v) { v.pause(); }); }
    function sndLabel() { if (snd && vids[0]) snd.textContent = vids[0].muted ? 'Sound off' : 'Sound on'; }
    if (vids.length && o.sound && !o.strip) {
      snd = document.createElement('button'); snd.type = 'button'; snd.className = 'gx-snd'; snd.hidden = true;
      snd.setAttribute('aria-label', 'Turn the video sound on or off');
      snd.addEventListener('click', function (e) {
        e.stopPropagation(); var v = vids[0]; v.muted = !v.muted;
        if (!v.muted) { var p = v.play(); if (p && p.catch) p.catch(function () { v.muted = true; sndLabel(); }); }
        sndLabel();
      });
      root.appendChild(snd); sndLabel();
    }
    function vis() { if (document.hidden) vpause(); else if (!dock.classList.contains('gx-hidden')) vplay(); }
    if (vids.length) document.addEventListener('visibilitychange', vis);
    var api = {
      set: function (s) {
        dock.classList.toggle('gx-hidden', s === 'hidden');
        dock.classList.toggle('gx-docked', s === 'docked');
        root.classList.toggle('gx-docked', s === 'docked');
        if (vids.length) {
          if (s === 'hidden') { vpause(); if (snd) snd.hidden = true; }
          else {
            var v0 = vids[0];
            // First time the video is shown is right after the person's tap on Start: the browser allows sound then.
            if (o.sound && !v0._u) { v0._u = 1; v0.muted = false; }
            var pp = v0.play();
            if (pp && pp.catch) pp.catch(function () { v0.muted = true; sndLabel(); var p2 = v0.play(); if (p2 && p2.catch) p2.catch(function () {}); });
            if (snd) { snd.hidden = false; sndLabel(); }
          }
        }
      }, destroy: function () {
        clearInterval(timer); document.removeEventListener('pointerup', up); if (ro) ro.disconnect();
        document.removeEventListener('visibilitychange', vis); vpause();
        vids.forEach(function (v) { try { v.removeAttribute('src'); v.load(); } catch (e) {} });
        if (snd && snd.parentNode) snd.parentNode.removeChild(snd);
        if (mmRaf) cancelAnimationFrame(mmRaf);
        urls.forEach(function (u) { if (u && u.indexOf('blob:') === 0) { try { URL.revokeObjectURL(u); } catch (e) {} } });
        if (amb.parentNode) amb.parentNode.removeChild(amb);
        if (dock.parentNode) dock.parentNode.removeChild(dock);
      if (veil.parentNode) veil.parentNode.removeChild(veil);
        root.classList.remove('gx-on', 'gx-docked', 'gx-g-off', 'gx-g-sub', 'gx-g-full');
      }
    };
    select(); restart();
    if (o.strip && vids.length) vplay();
    return api;
  }
  

  function esc(s) { return typeof window.mfEsc === 'function' ? window.mfEsc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cur() { return window.mfGetCurrentForm && window.mfGetCurrentForm(); }
  function G(f, make) { if (!f) return null; if (!f.gallery && make) f.gallery = { on: true, glow: 'sub', title: '', items: [] }; return f.gallery || null; }
  function shape(r) { return !r ? '' : r > 1.15 ? 'Landscape' : r < 0.87 ? 'Portrait' : 'Square'; }
  function say(t) { var m = node && node.querySelector('#mfgMsg'); if (m) m.textContent = t || ''; }
  function toastMsg(t, k) { if (typeof window.toast === 'function') window.toast(t, k || 'info'); }

  // ---- image data in IndexedDB ----
  var ready = Promise.resolve().then(function () { return window.idbKvGet(KEY); })
    .then(function (m) { blobs = m || {}; })
    .catch(function (e) { console.warn('[Make Forms] could not load gallery images', e); })
    .then(function () { render(); refresh(); });
  function persist() {
    try { Promise.resolve(window.idbKvSet(KEY, blobs)).catch(function () { toastMsg('Could not save the gallery images: browser storage may be full', 'error'); }); }
    catch (e) { toastMsg('Could not save the gallery images: browser storage may be full', 'error'); }
  }
  function dropBlob(id) {
    var used = (window.mfState && window.mfState.forms || []).some(function (x) { return x.gallery && x.gallery.items.some(function (i) { return i.id === id; }); });
    if (!used) { delete blobs[id]; delete blobs[id + '_p']; }
  }

  function active(f) {
    var g = G(f);
    return !!(f && f.formStyle === 'guided' && g && g.on !== false && g.items.some(function (i) { return blobs[i.id]; }) && !(window.mfGd && window.mfGd.fill) && !(window.mfSplitOn && window.mfSplitOn(f)));
  }
  // Split Wipe theme (js/100) shows the same images beside the questions.
  window.mfGalItems = function (f) { var g = G(f); return (g && g.on !== false) ? items(f).filter(function (m) { return !m.v; }) : []; };
  function items(f) {
    return G(f).items.filter(function (i) { return blobs[i.id]; }).map(function (i) {
      var o = { src: blobs[i.id], cap: i.cap || '', r: i.r || 0.8 };
      if (i.v) { o.v = 1; o.poster = blobs[i.id + '_p'] || ''; }
      return o;
    });
  }

  // ---- Live Preview (Guided) ----
  var baseScreens = window.mfGdScreens, baseRender = window.mfGdRender;
  window.mfGdScreens = function (f) {
    var s = baseScreens(f);
    if (active(f)) s.splice(1, 0, { t: 'gallery' });
    return s;
  };
  window.mfGalHeadHtml = function () {
    var g = G(cur()) || {};
    return '<div class="gx-head"><h1>' + esc(g.title || 'Our recent work') + '</h1><p>Swipe or use the arrows.</p></div>';
  };
  function sync(ov, f, s) {
    var on = active(f), g = G(f);
    var sig = on ? g.items.map(function (i) { return i.id + '~' + i.cap; }).join('|') + '|' + g.glow + '|' + (g.sound ? 1 : 0) : '';
    if (ov._gx && ov._gxSig !== sig) { ov._gx.destroy(); ov._gx = null; }
    if (!on) return;
    if (!ov._gx) { ov._gx = gxMount(ov, items(f), { glow: g.glow, sound: !!g.sound, onOpen: function () { window.mfGdMove('back', function () { window.mfGd.i = 1; }); } }); ov._gxSig = sig; }
    ov._gx.set(s.t === 'intro' ? 'hidden' : s.t === 'gallery' ? 'big' : 'docked');
  }
  window.mfGdRender = function () {
    baseRender.apply(this, arguments);
    var ov = document.getElementById('mfGdOverlay'), f = cur();
    if (!ov || !f) return;
    var S = window.mfGdScreens(f), s = window.mfGd.done ? { t: 'done' } : (S[Math.min(window.mfGd.i, S.length - 1)] || { t: 'intro' });
    sync(ov, f, s);
  };
  function refresh(showGallery) {
    if (!document.getElementById('mfGdOverlay') || typeof window.mfGdRender !== 'function') return;
    if (showGallery !== undefined) { window.mfGd.i = showGallery ? 1 : 0; window.mfGd.done = false; }
    window.mfGdRender();
  }

  // ---- publish ----
  window.mfGalPayload = function (f) {
    return ready.then(function () {
      var g = G(f); if (!g) return null;
      var its = items(f); if (!its.length) return null;
      return { on: g.on !== false, glow: g.glow || 'sub', sound: !!g.sound, title: g.title || '', items: its };
    });
  };

  // ---- the panel in the rail ----
  function build() {
    node = document.createElement('div'); node.className = 'mfg';
    node.innerHTML =
      '<div class="mfg-row"><span>Show gallery on my form</span><button type="button" class="mfg-sw" id="mfgOn" role="switch" aria-label="Show gallery"></button></div>' +
      '<label class="mfg-lab" for="mfgTitle">Heading <small>optional</small></label><input class="mfg-in" id="mfgTitle" maxlength="60" placeholder="Our recent work">' +
      '<div class="mfg-lab">Gallery glow <small>tints the form with the active image’s colours</small></div>' +
      '<div class="mfg-seg" id="mfgGlow"><button type="button" data-g="off">Off</button><button type="button" data-g="sub">Subtle</button><button type="button" data-g="full">Full</button></div>' +
      '<div class="mfg-drop" id="mfgDrop" tabindex="0" role="button"><b>Add images</b><span>Any size or shape · JPG, PNG, WebP, GIF</span></div>' +
      '<input type="file" id="mfgFile" accept="image/*" multiple hidden>' +
      '<div class="mfg-lab">Looping video <small>replaces the images while it is set · MP4 or WebM · max 3 MB · up to 20 sec</small></div>' +
      '<div class="mfg-drop" id="mfgVDrop" tabindex="0" role="button"><b>Add looping video</b><span>720p plays smoothest on phones</span></div>' +
      '<input type="file" id="mfgVFile" accept="video/mp4,video/webm" hidden>' +
      '<div class="mfg-row"><span>Play video sound after Start</span><button type="button" class="mfg-sw" id="mfgSnd" role="switch" aria-label="Play video sound after Start"></button></div>' +
      '<div class="mfg-msg" id="mfgMsg" role="status"></div><div class="mfg-grid" id="mfgGrid"></div><div class="mfg-cnt" id="mfgCnt"></div>' +
      '<p class="mfg-note">Guided forms show these as a 3D gallery after the welcome screen, then keep it in the corner while people answer. Standard forms show it as a strip above the questions on the live link.</p>';
    var drop = node.querySelector('#mfgDrop'), file = node.querySelector('#mfgFile');
    drop.addEventListener('click', function () { file.click(); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
    file.addEventListener('change', function () { add(file.files); file.value = ''; });
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); add(e.dataTransfer.files); });
    var vdrop = node.querySelector('#mfgVDrop'), vfile = node.querySelector('#mfgVFile');
    vdrop.addEventListener('click', function () { vfile.click(); });
    vdrop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vfile.click(); } });
    vfile.addEventListener('change', function () { addVideo(vfile.files); vfile.value = ''; });
    vdrop.addEventListener('dragover', function (e) { e.preventDefault(); vdrop.classList.add('over'); });
    vdrop.addEventListener('dragleave', function () { vdrop.classList.remove('over'); });
    vdrop.addEventListener('drop', function (e) { e.preventDefault(); vdrop.classList.remove('over'); addVideo(e.dataTransfer.files); });
    node.addEventListener('click', function (e) {
      var f = cur(), g = G(f, true), b = e.target.closest('button'); if (!b || !f) return;
      if (b.id === 'mfgSnd') { g.sound = !g.sound; changed(f, true); }
      else if (b.id === 'mfgOn') { g.on = g.on === false; changed(f, true); }
      else if (b.dataset.g) { g.glow = b.dataset.g; changed(f, true); }
      else if (b.dataset.x !== undefined) { var gone = g.items.splice(+b.dataset.x, 1)[0]; if (gone) dropBlob(gone.id); persist(); changed(f, g.items.length > 0); }
      else if (b.dataset.m !== undefined) {
        var i = +b.dataset.m, j = i + +b.dataset.d;
        if (j >= 0 && j < g.items.length) { var t = g.items[i]; g.items[i] = g.items[j]; g.items[j] = t; changed(f, true); }
      }
    });
    node.addEventListener('change', function (e) {
      var f = cur(), g = G(f, true); if (!f) return;
      if (e.target.id === 'mfgTitle') { g.title = e.target.value.trim(); changed(f, true); }
      else if (e.target.dataset.cap !== undefined && g.items[+e.target.dataset.cap]) { g.items[+e.target.dataset.cap].cap = e.target.value.trim().slice(0, 60); changed(f, true); }
    });
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.mfr-btn[data-sec="gallery"]')) setTimeout(render, 0); });
  }
  function changed(f) { window.mfTouch(f); render(); refresh(active(cur())); }
  function render() {
    if (!node) return;
    var f = cur(), g = G(f); shownId = f && f.id;
    var on = !g || g.on !== false, glow = (g && g.glow) || 'sub', its = g ? g.items : [];
    var sw = node.querySelector('#mfgOn'); sw.classList.toggle('on', on); sw.setAttribute('aria-checked', String(on));
    var ss = node.querySelector('#mfgSnd'); ss.classList.toggle('on', !!(g && g.sound)); ss.setAttribute('aria-checked', String(!!(g && g.sound)));
    node.querySelector('#mfgTitle').value = (g && g.title) || '';
    Array.prototype.forEach.call(node.querySelectorAll('#mfgGlow button'), function (b) { b.classList.toggle('on', b.dataset.g === glow); });
    node.querySelector('#mfgGrid').innerHTML = its.map(function (m, i) {
      return '<div class="mfg-it"><div class="mfg-th">' + (blobs[m.v ? m.id + '_p' : m.id] ? '<img src="' + blobs[m.v ? m.id + '_p' : m.id] + '" alt="">' : '') + '<span class="mfg-tag">' + (m.v ? 'Video · ' + (m.mb || '?') + ' MB · ' + (m.sec || '?') + 's' : shape(m.r)) + '</span></div>' +
        '<div class="mfg-c"><input data-cap="' + i + '" value="' + esc(m.cap) + '" placeholder="Caption" maxlength="60"><div class="mfg-a">' +
        '<button type="button" data-m="' + i + '" data-d="-1" aria-label="Move left">←</button><button type="button" data-m="' + i + '" data-d="1" aria-label="Move right">→</button>' +
        '<button type="button" data-x="' + i + '" aria-label="Remove image">✕</button></div></div></div>';
    }).join('');
    node.querySelector('#mfgCnt').textContent = its.filter(function (m) { return !m.v; }).length + ' / ' + MAX + ' images' + (its.some(function (m) { return m.v; }) ? ' · 1 video' : '');
  }
  // Free plan: 1 image, no video. The database enforces the same (supabase/20-free-plan.sql).
  function isPro() {
    var sb = window.sarvarcSupabase;
    if (!sb) return Promise.resolve(false);
    return sb.from('user_plans').select('plan,pro_until').maybeSingle()
      .then(function (r) { var d = r.data; return !!(d && d.plan === 'pro' && (!d.pro_until || new Date(d.pro_until) > new Date())); }, function () { return false; });
  }
  function add(list) {
    var files = Array.prototype.slice.call(list); // copy now: the file input is cleared right after
    isPro().then(function (pro) { addImages(files, pro ? MAX : 1); });
  }
  function addImages(list, max, form, done) {
    var f = form || cur(); if (!f) return;
    function fail(m) { say(m); if (done) done(m); }
    var g = G(f, true), room = max - g.items.filter(function (x) { return !x.v; }).length;
    if (room <= 0) { fail(max === 1 ? 'The free plan allows 1 image. Remove it to add another.' : 'Up to ' + MAX + ' images. Remove one to add another.'); return; }
    var skipped = list.length > room && max === 1;
    Array.prototype.slice.call(list, 0, room).forEach(function (file) {
      var rd = new FileReader();
      rd.onload = function () {
        var im = new Image();
        im.onerror = function () { fail('Couldn’t read ' + file.name + '. Please save it as JPG or PNG and try again.'); };
        im.onload = function () {
          if (g.items.filter(function (x) { return !x.v; }).length >= max) return;
          var W = im.naturalWidth || 1200, H = im.naturalHeight || 800, k = Math.min(1, 1280 / Math.max(W, H));
          var c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          var s = c.toDataURL('image/webp', 0.8); if (s.indexOf('image/webp') < 0) s = c.toDataURL('image/png');
          var id = 'gal' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
          blobs[id] = s; persist();
          g.items.push({ id: id, cap: file.name.replace(/\.[^.]+$/, '').slice(0, 60), r: W / H });
          say(skipped ? 'Added 1 image. The free plan allows only 1.' : ''); changed(f, true); if (done) done('');
        };
        im.src = rd.result;
      };
      rd.readAsDataURL(file);
    });
  }
  // ---- looping video (one per form): MP4/WebM, max 3 MB, up to 20 sec, stored like the images ----
  var VMAX_MB = 3, VMAX_SEC = 20;
  function addVideo(list) {
    var files = Array.prototype.slice.call(list);
    isPro().then(function (pro) {
      if (pro) addProVideo(files); else say('Video is not available on the free plan.');
    });
  }
  function addProVideo(list, form, done) {
    var f = form || cur(), file = list && list[0]; if (!f || !file) return;
    var isMp4 = /^video\/mp4$/.test(file.type) || (!file.type && /\.mp4$/i.test(file.name));
    var isWebm = /^video\/webm$/.test(file.type) || (!file.type && /\.webm$/i.test(file.name));
    if (!isMp4 && !isWebm) { say('Please use an MP4 or WebM video.'); return; }
    var mb = file.size / 1048576;
    if (mb > VMAX_MB) { say('Too big: ' + mb.toFixed(1) + ' MB. The limit is ' + VMAX_MB + ' MB so the form stays smooth. Compress it to 720p and try again.'); return; }
    var g = G(f, true), url = URL.createObjectURL(file), t = document.createElement('video');
    t.muted = true; t.preload = 'auto'; t.playsInline = true;
    function bail(m) { try { URL.revokeObjectURL(url); } catch (e) {} say(m); if (done) done(m); }
    t.onerror = function () { bail('Couldn’t read this video. Please use an MP4 (H.264) or WebM.'); };
    t.onloadedmetadata = function () {
      if (t.duration > VMAX_SEC) { bail('Too long: ' + Math.round(t.duration) + ' sec. The limit is ' + VMAX_SEC + ' sec.'); return; }
      t.currentTime = Math.min(0.1, (t.duration || 0) / 2);
    };
    t.onseeked = function () {
      t.onseeked = null;
      var W = t.videoWidth || 1280, H = t.videoHeight || 720, k = Math.min(1, 640 / Math.max(W, H));
      var c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
      var poster = ''; try { c.getContext('2d').drawImage(t, 0, 0, c.width, c.height); poster = c.toDataURL('image/jpeg', 0.72); } catch (e) {}
      var rd = new FileReader();
      rd.onerror = function () { bail('Couldn’t read this video.'); };
      rd.onload = function () {
        var src = String(rd.result); if (!/^data:video\//.test(src)) src = src.replace(/^data:[^,]*/, 'data:' + (isMp4 ? 'video/mp4' : 'video/webm') + ';base64');
        var old = g.items.filter(function (x) { return x.v; });
        g.items = g.items.filter(function (x) { return !x.v; }); // one video per form: the new one replaces the old
        old.forEach(function (x) { dropBlob(x.id); });
        var id = 'gal' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        blobs[id] = src; blobs[id + '_p'] = poster; persist();
        g.items.unshift({ id: id, v: 1, cap: '', r: W / H, mb: +mb.toFixed(1), sec: Math.round(t.duration) });
        try { URL.revokeObjectURL(url); } catch (e) {}
        say(''); toastMsg('Video added' + (H > 720 ? '. Tip: 720p plays smoother on phones.' : '.'), 'info');
        changed(f, true); if (done) done('');
      };
      rd.readAsDataURL(file);
    };
    t.src = url;
  }
  window.mfGalleryNode = function () { if (!node) { build(); render(); } return node; };
  window.mfGalReady = ready;
  window.mfGalIsPro = isPro;
  window.mfGalLimits = { bytes: VMAX_MB * 1048576, secs: VMAX_SEC };
  window.mfGalSend = function (form, file) {
    return ready.then(isPro).then(function (pro) {
      var video = /^video/.test(file.type);
      if (video && !pro) throw new Error('Video is part of SARVARC Plus.');
      return new Promise(function (res, rej) {
        var done = function (m) { m ? rej(new Error(m)) : res(); };
        if (video) addProVideo([file], form, done); else addImages([file], pro ? MAX : 1, form, done);
      });
    });
  };
})();
