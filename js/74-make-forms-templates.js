// ─── MAKE FORMS: GUIDED TEMPLATES ───
// 29 ready-made looks for Flow forms (20 moods + 4 quiz and fun) (colours + animated background + how each
// question screen enters). The choice is saved on the form as f.formTemplate and
// travels with the public link as &tpl=<id>. "Brand colour" (no template) keeps the
// form's own accent colour, exactly as before.
// The same table lives in forms-page/index.html (the respondent page): keep them in step.
var MF_TEMPLATES = [
  {"id":"splitwipe","name":"Split Wipe","c1":"#0d3a22","c2":"#19b35a","fx":"sweep","tr":"fade","k1":"rgba(255,255,255,.2)","k2":"rgba(255,255,255,.1)","bl":"soft","bs":1,"b1":"#3ddc84","b2":"#ffb02e","b3":"#38b6ff","sp":1},
  {"id":"showcase","name":"Showcase","c1":"#f4f1f6","c2":"#e7dff0","fx":"sweep","tr":"up","k1":"rgba(185,138,78,.14)","k2":"rgba(74,31,94,.08)","bl":"none","bs":1,"b1":"#b98a4e","b2":"#4a1f5e","b3":"#f4f1f6","sp":1,"spv":"sc","sk":"l","fixed":1,"fn":"Bodoni+Moda:ital,wght@0,500;1,500&family=Manrope:wght@400;500;600"},
  {"id":"slats","name":"Slats","c1":"#0f1c2e","c2":"#e4572e","fx":"sweep","tr":"up","k1":"rgba(228,87,46,.16)","k2":"rgba(15,28,46,.08)","bl":"none","bs":1,"b1":"#e4572e","b2":"#0f1c2e","b3":"#c6d3e0","sp":1,"spv":"sl","sk":"l","fn":"Gloock&family=Figtree:wght@400;500;600"},
  {"id":"arches","name":"Arches","c1":"#12332e","c2":"#1b4a42","fx":"sweep","tr":"up","k1":"rgba(201,164,92,.16)","k2":"rgba(255,255,255,.06)","bl":"none","bs":1,"b1":"#c9a45c","b2":"#1b4a42","b3":"#b4c3c9","sp":1,"spv":"ar","sk":"d","fn":"Cormorant+Garamond:ital,wght@0,500;1,500&family=Jost:wght@400;500"},
  // Premium (v6): Meridian Glass. See CHANGES-meridian-glass.md
  {"id":"meridian","name":"Meridian Glass","c1":"#dfe5ff","c2":"#ffd9ec","fx":"glass","tr":"up","k1":"rgba(36,56,255,.22)","k2":"rgba(255,79,163,.20)","bl":"soft","bs":1,"b1":"#2438ff","b2":"#ff4fa3","b3":"#ffc94d","sk":"l","pm":1,"fixed":1,"fn":"Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Instrument+Sans:wght@400;500;600"},
  {"id":"aurora","name":"Aurora","c1":"#061a2b","c2":"#0f766e","fx":"aurora","tr":"up","k1":"rgba(94,234,212,.38)","k2":"rgba(167,139,250,.38)","bl":"morph","bs":1,"b1":"#2dd4bf","b2":"#818cf8","b3":"#34d399"},
  {"id":"midnight","name":"Midnight","c1":"#050816","c2":"#1e2a78","fx":"stars","tr":"fade","k1":"rgba(99,102,241,.30)","k2":"rgba(56,189,248,.20)","bl":"orbit","bs":1.1,"b1":"#6366f1","b2":"#38bdf8","b3":"#a78bfa"},
  {"id":"sunset","name":"Sunset","c1":"#4a1233","c2":"#d9480f","fx":"sweep","tr":"up","k1":"rgba(251,191,36,.35)","k2":"rgba(236,72,153,.35)","bl":"soft","bs":1,"b1":"#fb923c","b2":"#f43f5e","b3":"#fbbf24"},
  {"id":"ocean","name":"Ocean","c1":"#031d3a","c2":"#0369a1","fx":"waves","tr":"slide","k1":"rgba(56,189,248,.30)","k2":"rgba(20,184,166,.25)","bl":"float","bs":1,"b1":"#38bdf8","b2":"#14b8a6","b3":"#60a5fa"},
  {"id":"forest","name":"Forest","c1":"#04200f","c2":"#166534","fx":"fireflies","tr":"up","k1":"rgba(163,230,53,.25)","k2":"rgba(52,211,153,.25)","bl":"morph","bs":1.3,"b1":"#84cc16","b2":"#22c55e","b3":"#10b981"},
  {"id":"royal","name":"Royal","c1":"#1b0b3a","c2":"#6d28d9","fx":"ripple","tr":"zoom","k1":"rgba(192,132,252,.40)","k2":"rgba(244,114,182,.30)","bl":"orbit","bs":0.9,"b1":"#c084fc","b2":"#f472b6","b3":"#818cf8"},
  {"id":"rose","name":"Rose","c1":"#3b0a24","c2":"#be185d","fx":"petals","tr":"blur","k1":"rgba(251,113,133,.30)","k2":"rgba(244,114,182,.25)","bl":"soft","bs":1.2,"b1":"#fb7185","b2":"#f472b6","b3":"#fda4af"},
  {"id":"neongrid","name":"Neon Grid","c1":"#0a0220","c2":"#4c1d95","fx":"grid","tr":"slide","k1":"rgba(232,121,249,.30)","k2":"rgba(34,211,238,.25)","bl":"ring","bs":1,"b1":"#e879f9","b2":"#22d3ee","b3":"#a78bfa"},
  {"id":"candy","name":"Candy","c1":"#831843","c2":"#4338ca","fx":"confetti","tr":"zoom","k1":"rgba(244,114,182,.30)","k2":"rgba(96,165,250,.30)","bl":"float","bs":0.8,"b1":"#f472b6","b2":"#60a5fa","b3":"#fbbf24"},
  {"id":"ember","name":"Ember","c1":"#1c0505","c2":"#b91c1c","fx":"embers","tr":"up","k1":"rgba(251,146,60,.35)","k2":"rgba(239,68,68,.30)","bl":"morph","bs":0.9,"b1":"#f97316","b2":"#ef4444","b3":"#fbbf24"},
  {"id":"mint","name":"Mint","c1":"#022c22","c2":"#047857","fx":"dots","tr":"fade","k1":"rgba(110,231,183,.30)","k2":"rgba(45,212,191,.25)","bl":"soft","bs":1.1,"b1":"#6ee7b7","b2":"#2dd4bf","b3":"#a7f3d0"},
  {"id":"slate","name":"Slate","c1":"#0f172a","c2":"#334155","fx":"bokeh","tr":"up","k1":"rgba(148,163,184,.25)","k2":"rgba(100,116,139,.25)","bl":"ring","bs":1.4,"b1":"#94a3b8","b2":"#64748b","b3":"#cbd5e1"},
  {"id":"gold","name":"Gold","c1":"#1f1305","c2":"#a16207","fx":"diamonds","tr":"zoom","k1":"rgba(253,224,71,.30)","k2":"rgba(251,146,60,.25)","bl":"orbit","bs":1,"b1":"#facc15","b2":"#fb923c","b3":"#fde68a"},
  {"id":"lavender","name":"Lavender","c1":"#312e81","c2":"#8b5cf6","fx":"bubbles","tr":"blur","k1":"rgba(196,181,253,.35)","k2":"rgba(244,114,182,.25)","bl":"float","bs":1.2,"b1":"#c4b5fd","b2":"#f9a8d4","b3":"#a5b4fc"},
  {"id":"arctic","name":"Arctic","c1":"#0c2a43","c2":"#2b6a94","fx":"snow","tr":"fade","k1":"rgba(186,230,253,.30)","k2":"rgba(125,211,252,.25)","bl":"soft","bs":1.3,"b1":"#bae6fd","b2":"#7dd3fc","b3":"#e0f2fe"},
  {"id":"cosmos","name":"Cosmos","c1":"#02020a","c2":"#3b0764","fx":"pulse","tr":"zoom","k1":"rgba(168,85,247,.35)","k2":"rgba(59,130,246,.25)","bl":"orbit","bs":1.2,"b1":"#a855f7","b2":"#3b82f6","b3":"#ec4899"},
  {"id":"citrus","name":"Citrus","c1":"#422006","c2":"#4d7c0f","fx":"stripes","tr":"up","k1":"rgba(250,204,21,.30)","k2":"rgba(163,230,53,.30)","bl":"morph","bs":0.85,"b1":"#facc15","b2":"#a3e635","b3":"#fb923c"},
  {"id":"cyber","name":"Cyber","c1":"#00121a","c2":"#0e7490","fx":"scan","tr":"slide","k1":"rgba(34,211,238,.35)","k2":"rgba(52,211,153,.25)","bl":"ring","bs":0.9,"b1":"#22d3ee","b2":"#34d399","b3":"#0ea5e9"},
  {"id":"coral","name":"Coral Reef","c1":"#7c2d12","c2":"#0f766e","fx":"beams","tr":"up","k1":"rgba(251,146,60,.30)","k2":"rgba(45,212,191,.30)","bl":"float","bs":1,"b1":"#fb923c","b2":"#2dd4bf","b3":"#f87171"},
  {"id":"monsoon","name":"Monsoon","c1":"#0b1220","c2":"#1e3a5f","fx":"rain","tr":"fade","k1":"rgba(125,211,252,.25)","k2":"rgba(148,163,184,.25)","bl":"ring","bs":1.1,"b1":"#7dd3fc","b2":"#94a3b8","b3":"#38bdf8"},
  // Quiz and fun (v5): fixed colours (never recoloured from a logo), own skin, own font. See CHANGES-flow-fun-themes.md
  {"id":"arcade","name":"Arcade","c1":"#070314","c2":"#1d0b45","fx":"pixels","tr":"slide","k1":"rgba(255,46,147,.28)","k2":"rgba(34,230,255,.20)","bl":"none","bs":1,"b1":"#ff2e93","b2":"#22e6ff","b3":"#ffe600","sk":"d","fixed":1,"fn":"Pixelify+Sans:wght@500;700"},
  {"id":"chalk","name":"Chalkboard","c1":"#0f2e28","c2":"#1d4c3e","fx":"chalk","tr":"fade","k1":"rgba(255,255,255,.07)","k2":"rgba(247,224,122,.12)","bl":"none","bs":1,"b1":"#f7e07a","b2":"#ffb4c6","b3":"#9fd8ff","sk":"d","fixed":1,"fn":"Caveat+Brush&family=Patrick+Hand"},
  {"id":"popquiz","name":"Pop Quiz","c1":"#fff3d1","c2":"#ffe2a3","fx":"paper","tr":"up","k1":"rgba(255,150,100,.26)","k2":"rgba(255,255,255,.6)","bl":"none","bs":1,"b1":"#ff4d3d","b2":"#3a5bff","b3":"#ffe14d","sk":"l","fixed":1,"fn":"Fraunces:wght@700;900"},
  {"id":"comic","name":"Comic Pop","c1":"#ffd60a","c2":"#ffbe0b","fx":"halftone","tr":"pop","k1":"rgba(255,59,48,.25)","k2":"rgba(26,107,255,.22)","bl":"none","bs":1,"b1":"#ff3b30","b2":"#1a6bff","b3":"#ffffff","sk":"l","fixed":1,"fn":"Bangers"},
{"id":"cinema","name":"Cinematic","c1":"#070a1a","c2":"#1d2766","fx":"fold","tr":"assemble","k1":"rgba(124,140,255,.22)","k2":"rgba(53,224,194,.16)","bl":"none","bs":1,"b1":"#7c8cff","b2":"#35e0c2","b3":"#ff7ad9"},
{"id":"thresh","name":"Threshold","c1":"#05070c","c2":"#16202f","fx":"passage","tr":"enter","k1":"rgba(127,178,255,.16)","k2":"rgba(232,196,138,.12)","bl":"none","bs":1,"b1":"#7fb2ff","b2":"#e8c48a","b3":"#b9c6d8"},
{"id":"tess","name":"Tesseract","c1":"#060814","c2":"#1a1f4d","fx":"tesseract","tr":"enter","k1":"rgba(109,139,255,.18)","k2":"rgba(94,224,208,.12)","bl":"none","bs":1,"b1":"#6d8bff","b2":"#ffb86b","b3":"#5ee0d0"},
{"id":"hyper","name":"Hypercube Wall","c1":"#0d0b1f","c2":"#2a2150","fx":"hypergrid","tr":"enter","k1":"rgba(125,162,255,.16)","k2":"rgba(255,159,189,.14)","bl":"none","bs":1,"b1":"#7da2ff","b2":"#ff9fbd","b3":"#ffd27a"},
{"id":"dream","name":"Dream Lights","c1":"#0c0a1e","c2":"#231c4a","fx":"lights","tr":"enter","k1":"rgba(143,176,255,.16)","k2":"rgba(255,159,196,.14)","bl":"none","bs":1,"b1":"#8fb0ff","b2":"#ff9fc4","b3":"#ffd69a"}
];

function mfTplGet(id) { return MF_TEMPLATES.find(function (t) { return t.id === id; }) || null; }

// ─── Match the template to the logo ───
// When a logo is uploaded, Make Forms already reads its brand colours (pdfedExtractLogoColors) and sets
// the accent colour. Templates now reuse those colours: the shapes and motion stay, the colours become
// the logo's. Saved on the form as f.tplAdapt (true / false). Not set = on whenever the form has a logo.
function mfTplPalette(t, cols) {
  // Recolours a template from brand colours (first = main accent), keeping its moving effects.
  var P = function (h) { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join(''); var n = parseInt(h, 16); return (h.length === 6 && !isNaN(n)) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : null; };
  var H = function (a) { return '#' + a.map(function (v) { return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); }).join(''); };
  var M = function (a, p, b) { return a.map(function (v, i) { return v * p / 100 + b[i] * (1 - p / 100); }); };
  var L = function (a) { return (0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2]) / 255; };
  var rgbs = (cols || []).map(P).filter(Boolean);
  if (!t || !rgbs.length) return t;
  var W = [255, 255, 255], D = [5, 8, 22], a = rgbs[0];
  var lift = function (c) { return L(c) < 0.38 ? M(c, 30, W) : c; };          // blobs must show on a dark background
  var c2 = L(a) > 0.6 ? M(a, 50, [11, 16, 32]) : a, c1 = M(c2, 40, D);       // light brand colours get darkened (white text)
  var b1 = lift(a), b2 = lift(rgbs[1] || M(a, 55, W)), b3 = lift(rgbs[2] || M(a, 40, W));
  var rg = function (c, al) { return 'rgba(' + c.map(Math.round).join(',') + ',' + al + ')'; };
  return Object.assign({}, t, { c1: H(c1), c2: H(c2), b1: H(b1), b2: H(b2), b3: H(b3), k1: rg(b1, 0.35), k2: rg(b2, 0.3) });
}
function mfTplDist(a, b) {
  var p = function (h) { h = String(h).replace('#', ''); var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  var x = p(a), y = p(b); return Math.sqrt(Math.pow(x[0] - y[0], 2) + Math.pow(x[1] - y[1], 2) + Math.pow(x[2] - y[2], 2));
}
// Animation switch: on unless the form says tplAnim === false.
function mfTplAnimOn(f) { return !f || f.tplAnim !== false; }
function mfTplAdaptOn(f) { return !!f && (f.tplAdapt === true || (f.tplAdapt !== false && !!f.logoDataUrl)); }
function mfTplCols(f) {
  var out = [f.accentColor || '#0073E6'];
  (f.logoColors || []).forEach(function (c) {
    if (out.length < 3 && out.every(function (o) { return mfTplDist(c, o) > 70; })) out.push(c);
  });
  return out;
}
// The template as it should look for this form (recoloured when matching is on).
function mfTplEff(t, f) { return (t && !t.fixed && mfTplAdaptOn(f)) ? mfTplPalette(t, mfTplCols(f)) : t; }

// Reads the logo's colours once per logo (works for every way a logo can be set) and refreshes the look.
var mfTplBusy = '';
function mfTplEnsureColors(f) {
  if (!f || !f.logoDataUrl || typeof pdfedExtractLogoColors !== 'function') return;
  var sig = f.logoDataUrl.length + ':' + f.logoDataUrl.slice(-24);
  if (f.logoColorsSig === sig || mfTplBusy === sig) return;
  mfTplBusy = sig;
  pdfedExtractLogoColors(f.logoDataUrl).then(function (cols) {
    f.logoColors = (cols || []).slice(0, 3); f.logoColorsSig = sig; mfTouch(f);
    if (document.getElementById('mfGdOverlay') && mfGetCurrentForm() === f) mfGdRender();
    mfLookSync();
  }).catch(function () { f.logoColorsSig = sig; });
}

// Called by mfGdRender() on every render: puts the chosen template on the overlay.
function mfGdTplApply(ov, f) {
  var t = mfTplEff(mfTplGet(f && f.formTemplate), f);
  mfTplEnsureColors(f);
  if (!t) {
    ['data-tpl', 'data-fx', 'data-tr', 'data-bl', 'data-an', 'data-sk'].forEach(function (a) { ov.removeAttribute(a); });
    ['--fx1', '--fx2', '--b1', '--b2', '--b3', '--bs'].forEach(function (v) { ov.style.removeProperty(v); });
    return;
  }
  ov.setAttribute('data-tpl', t.id);
  if (t.sk) { ov.setAttribute('data-sk', t.sk); mfTplFonts(t); } else ov.removeAttribute('data-sk');
  if (mfTplAnimOn(f)) { ov.removeAttribute('data-an'); ov.setAttribute('data-fx', t.fx); ov.setAttribute('data-tr', t.tr); ov.setAttribute('data-bl', t.bl); }
  else { ov.setAttribute('data-an', 'off'); ['data-fx', 'data-tr', 'data-bl'].forEach(function (a) { ov.removeAttribute(a); }); }
  ov.style.setProperty('--b1', t.b1); ov.style.setProperty('--b2', t.b2); ov.style.setProperty('--b3', t.b3); ov.style.setProperty('--bs', t.bs);
  ov.style.setProperty('--gd1', t.c1); ov.style.setProperty('--gd2', t.c2);
  ov.style.setProperty('--fx1', t.k1); ov.style.setProperty('--fx2', t.k2);
  mfGdFoldSync(ov);
  mfGdDriverSync(ov);
}

// Cinematic (fx = fold): the same unfolding 3D boxes the published form shows, so Live Preview matches.
// Built once and kept (so the loop does not restart on every question); removed for any other look.
function mfGdFoldSync(ov) {
  var has = ov.querySelector(':scope > .gd-fold');
  if (ov.getAttribute('data-fx') !== 'fold') { if (has) has.remove(); return; }
  if (has) return;
  var P = ['var(--b1)', 'var(--b2)', 'var(--b3)', 'color-mix(in srgb,var(--b1) 55%,#fff)', 'color-mix(in srgb,var(--b2) 70%,#000)', 'color-mix(in srgb,var(--b3) 55%,#fff)', 'color-mix(in srgb,var(--b1) 70%,#000)'];
  var L = [
    [9, 16, 6.5, 58, -24, 0, 0, .1, 0, 0.8], [88, 17, 7.5, 62, 28, 40, 1, .3, 0, 0.8], [15, 72, 8, 55, 18, 0, 2, .5, 0, 0.76], [85, 76, 6, 60, -35, 20, 3, .2, 0, 0.8], [50, 7, 4.5, 64, 10, -60, 4, .7, 2, 0.64], [46, 90, 5, 58, -12, -50, 5, .4, 2, 0.64], [4, 46, 5, 60, 40, -90, 6, .6, 3, 0.52], [95, 47, 5.5, 56, -22, -80, 0, .9, 3, 0.52]
  ];
  var html = L.map(function (b) {
    return '<div class="gdf-w" style="left:' + b[0] + '%;top:' + b[1] + '%;--s:' + (b[2] * 1.45).toFixed(2) + 'cqmin;--rx:' + b[3] + 'deg;--rz:' + b[4] + 'deg;--z:' + b[5] + 'px;--c:' + P[b[6]] + ';--d:' + b[7] + ';' + (b[8] ? 'filter:blur(' + b[8] + 'px);' : '') + 'opacity:' + b[9] + '">' +
      '<div class="gdb gdf-b"><div class="gdf-f gdf-base"><div class="gdf-f gdf-n"><div class="gdf-f gdf-lid"></div></div>' +
      '<div class="gdf-f gdf-e"></div><div class="gdf-f gdf-s"></div><div class="gdf-f gdf-wl"></div></div></div></div>';
  }).join('');
  var w = document.createElement('div'); w.className = 'gd-fold'; w.setAttribute('aria-hidden', 'true'); w.innerHTML = html;
  var blobs = ov.querySelector(':scope > .gdx-blobs');
  if (blobs && blobs.nextSibling) ov.insertBefore(w, blobs.nextSibling); else ov.insertBefore(w, ov.firstChild);
}

// ─── Live Preview motion: the SAME drivers the published form runs (copied from forms-page/index.html: gdPassage, gdTess, gdHyper, gdLights), so what you see here is what the client sees. ───
// Each driver builds its layer once on the overlay and moves it every time the question changes (mfGdRender calls ov._gdDrv). Only transform and opacity move, only on a click. Removed for any other look.
function mfGdDrvMount(ov, w) {
  var blobs = ov.querySelector(':scope > .gdx-blobs');
  if (blobs && blobs.nextSibling) ov.insertBefore(w, blobs.nextSibling); else ov.insertBefore(w, ov.firstChild);
}
function mfGdHyperShade(ax, ay) {
  var ra = ax * Math.PI / 180, rb = ay * Math.PI / 180, L = [-0.45, -0.75, 0.5], m = Math.sqrt(0.2025 + 0.5625 + 0.25);
  return [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 1, 0]].map(function (n) {
    var x1 = n[0] * Math.cos(rb) + n[2] * Math.sin(rb), z1 = -n[0] * Math.sin(rb) + n[2] * Math.cos(rb);
    var y2 = n[1] * Math.cos(ra) - z1 * Math.sin(ra), z2 = n[1] * Math.sin(ra) + z1 * Math.cos(ra);
    return +(0.62 + 0.38 * Math.max(0, (x1 * L[0] + y2 * L[1] + z2 * L[2]) / m)).toFixed(2);
  });
}

function mfGdPassage(root) {
  const bg = root;
  if (!bg || root.getAttribute('data-fx') !== 'passage' || bg.querySelector('.gdp')) return null;
  const N = (root.clientWidth || 1000) <= 700 ? 5 : 7, mod = (a, n) => ((a % n) + n) % n;
  const w = document.createElement('div'); w.className = 'gdp'; w.setAttribute('aria-hidden', 'true');
  w.innerHTML = '<div class="gdp-rig"><div class="gdp-end"></div>' + '<div class="gdp-f"></div>'.repeat(N) + '</div><div class="gdp-scrim"></div>';
  mfGdDrvMount(root, w);
  const rig = w.querySelector('.gdp-rig'), end = w.querySelector('.gdp-end'), fr = Array.prototype.slice.call(w.querySelectorAll('.gdp-f'));
  const op = s => s === 0 ? 0 : Math.max(0, 1 - (s - 1) * 0.15);
  let first = true, prev = 0;
  return function (d, p) {
    rig.style.setProperty('--cx', ((d % 3) - 1) * 1.1 + '%');
    rig.style.setProperty('--cr', (d % 2 ? 0.7 : -0.7) + 'deg');
    end.style.setProperty('--e', (0.42 + Math.min(1.3, p) * 0.5).toFixed(2));
    if (first) {
      first = false; prev = d;
      fr.forEach((f, k) => { f.style.transition = 'none'; f.style.setProperty('--s', mod(k - d, N) + 3); f.style.opacity = 0; });
      void w.offsetWidth; w.classList.add('gdp-open');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        fr.forEach((f, k) => { const s = mod(k - d, N); f.style.transition = ''; f.style.setProperty('--s', s); f.style.opacity = op(s); });
        setTimeout(() => w.classList.remove('gdp-open'), 2600);
      }));
      return;
    }
    fr.forEach((f, k) => {
      const s = mod(k - d, N), wrapped = Math.floor((k - prev) / N) !== Math.floor((k - d) / N);
      if (wrapped) { f.style.transition = 'none'; f.style.opacity = 0; f.style.setProperty('--s', s); void f.offsetWidth; f.style.transition = ''; }
      else f.style.setProperty('--s', s);
      f.style.opacity = op(s);
    });
    prev = d;
  };
}

function mfGdTess(root) {
  const bg = root;
  if (!bg || root.getAttribute('data-fx') !== 'tesseract' || bg.querySelector('.gdp')) return null;
  const N = (root.clientWidth || 1000) <= 700 ? 12 : 20, mod = (a, n) => ((a % n) + n) % n;
  const w = document.createElement('div'); w.className = 'gdp'; w.setAttribute('aria-hidden', 'true');
  let h = '<div class="gdp-rig"><div class="gdp-end"></div>';
  for (let k = 0; k < N; k++) h += '<div class="gdt-b" style="--tc:var(--b' + (k % 3 + 1) + ')"><i class="gdt-w t"></i><i class="gdt-w b"></i><i class="gdt-w l"></i><i class="gdt-w r"></i></div>';
  w.innerHTML = h + '</div><div class="gdp-scrim"></div>';
  mfGdDrvMount(root, w);
  const rig = w.querySelector('.gdp-rig'), end = w.querySelector('.gdp-end'), bx = Array.prototype.slice.call(w.querySelectorAll('.gdt-b'));
  const op = s => s === 0 ? 0 : Math.max(0, 1 - (s - 1) * 0.05);
  let first = true, prev = 0;
  const walls = (b, dl) => Array.prototype.forEach.call(b.children, c => c.style.setProperty('--dl', dl + 's'));
  return function (d, p) {
    rig.style.setProperty('--cx', ((d % 3) - 1) * 1.1 + '%');
    rig.style.setProperty('--cr', (d % 2 ? 0.7 : -0.7) + 'deg');
    end.style.setProperty('--e', (0.42 + Math.min(1.3, p) * 0.5).toFixed(2));
    if (first) {
      first = false; prev = d;
      bx.forEach((b, k) => { b.style.transition = 'none'; b.style.setProperty('--s', mod(k - d, N) + 3); b.style.opacity = 0; });
      void w.offsetWidth; w.classList.add('gdp-open');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        bx.forEach((b, k) => { const s = mod(k - d, N); b.style.transition = ''; b.style.setProperty('--s', s); b.style.opacity = op(s); walls(b, s * 0.09); });
        setTimeout(() => bx.forEach((b, k) => { const s = mod(k - d, N); b.classList.add('open'); }), 500);
        setTimeout(() => bx.forEach((b, k) => { const s = mod(k - prev, N); walls(b, s * 0.05); if (s > 2) b.classList.remove('open'); }), 3400);
        setTimeout(() => w.classList.remove('gdp-open'), 2600);
      }));
      return;
    }
    bx.forEach((b, k) => {
      const s = mod(k - d, N), wrapped = Math.floor((k - prev) / N) !== Math.floor((k - d) / N);
      if (wrapped) { b.style.transition = 'none'; Array.prototype.forEach.call(b.children, c => { c.style.transition = 'none'; }); b.classList.remove('open'); b.style.opacity = 0; b.style.setProperty('--s', s); void b.offsetWidth; b.style.transition = ''; Array.prototype.forEach.call(b.children, c => { c.style.transition = ''; }); }
      else b.style.setProperty('--s', s);
      b.style.opacity = op(s); walls(b, 0);
      b.classList.toggle('open', s <= 2);
    });
    prev = d;
  };
}

function mfGdHyper(root) {
  const bg = root;
  if (!bg || root.getAttribute('data-fx') !== 'hypergrid' || bg.querySelector('.gdp')) return null;
  const tall = (root.clientWidth || 1000) < (root.clientHeight || 700) * 0.9, C = tall ? 4 : 5, R = tall ? 5 : 4;
  const w = document.createElement('div'); w.className = 'gdp'; w.setAttribute('aria-hidden', 'true');
  const face = '<i class="gdg-f"></i>'.repeat(6), base = [];
  let h = '<div class="gdg" style="grid-template-columns:repeat(' + C + ',1fr);grid-template-rows:repeat(' + R + ',1fr)">';
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const i = r * C + c, a0 = -18 + ((i * 7) % 5 - 2) * 2, b0 = 28 + ((i * 11) % 5 - 2) * 3, qx = (c - (C - 1) / 2) / ((C - 1) / 2), qy = (r - (R - 1) / 2) / ((R - 1) / 2);
    base.push([a0, b0]);
    h += '<div class="gdg-c t' + ((r + c) % 3) + '" style="opacity:' + ((r + c) % 2 ? 0.55 : 0.95) + ';--px:' + qx.toFixed(2) + ';--py:' + qy.toFixed(2) + ';--sx:' + (1 + Math.abs(qx) * 0.22).toFixed(2) + ';--sy:' + (1 + Math.abs(qy) * 0.22).toFixed(2) + '"><div class="gdg-k" style="--sc:.15;--o:0;--ax:' + a0 + 'deg;--ay:' + b0 + 'deg">' + face + '</div></div>';
  }
  w.innerHTML = h + '</div><div class="gdp-scrim"></div>';
  mfGdDrvMount(root, w);
  const grid = w.querySelector('.gdg'), ks = Array.prototype.slice.call(w.querySelectorAll('.gdg-k'));
  const cx = (C - 1) / 2, cy = (R - 1) / 2, far = Math.hypot(cx, cy);
  const shade = (k, a, b) => mfGdHyperShade(a, b).forEach((v, j) => k.children[j].style.setProperty('--sh', v));
  ks.forEach((k, i) => { k.setAttribute('data-a', base[i][0]); k.setAttribute('data-b', base[i][1]); shade(k, base[i][0], base[i][1]); });
  const delay = (i, pat) => {
    const r = Math.floor(i / C), c = i % C, d = Math.hypot(c - cx, r - cy);
    const v = pat === 0 ? d / far : pat === 1 ? c / (C - 1) : pat === 2 ? r / (R - 1) : pat === 3 ? 1 - c / (C - 1) : 1 - d / far;
    return (v * 1.1).toFixed(2) + 's';
  };
  let first = true, prev = 0;
  return function (d, p) {
    grid.style.setProperty('--gx', (d % 2 ? 5 : -3) + 'deg');
    grid.style.setProperty('--gy', ((d % 3) - 1) * 5 + 'deg');
    if (first) {
      first = false; prev = d;
      ks.forEach((k, i) => k.style.setProperty('--dl', delay(i, 0)));
      void w.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => ks.forEach(k => { k.style.setProperty('--sc', 1); k.style.setProperty('--o', 1); })));
      return;
    }
    const dir = d >= prev ? 1 : -1, pat = d % 5, axisY = d % 2 === 1;
    grid.classList.remove('pull'); void grid.offsetWidth; grid.classList.add('pull');
    ks.forEach((k, i) => {
      const r = Math.floor(i / C), c = i % C, sg = ((r + c) % 2 ? -1 : 1) * dir;
      const a = parseFloat(k.getAttribute('data-a')), b = parseFloat(k.getAttribute('data-b'));
      const na = axisY ? a : a + 90 * sg, nb = axisY ? b + 90 * sg : b;
      k.setAttribute('data-a', na); k.setAttribute('data-b', nb);
      k.style.setProperty('--dl', delay(i, pat));
      k.style.setProperty('--ax', na + 'deg'); k.style.setProperty('--ay', nb + 'deg');
      k.style.setProperty('--sc', 1); k.style.setProperty('--o', 1);
      shade(k, na, nb);
    });
    prev = d;
  };
}

function mfGdLights(root) {
  const bg = root;
  if (!bg || root.getAttribute('data-fx') !== 'lights' || bg.querySelector('.gdp')) return null;
  const tall = (root.clientWidth || 1000) < (root.clientHeight || 700) * 0.9, C = tall ? 4 : 5, R = tall ? 5 : 4, N = C * R;
  const w = document.createElement('div'); w.className = 'gdp gdl'; w.setAttribute('aria-hidden', 'true');
  w.innerHTML = '<div class="gdl-core"></div>' + '<i class="gdl-o"></i>'.repeat(N) + '<div class="gdp-scrim"></div>';
  mfGdDrvMount(root, w);
  const core = w.querySelector('.gdl-core'), os = Array.prototype.slice.call(w.querySelectorAll('.gdl-o')), cols = ['var(--b1)', 'var(--b2)', 'var(--b3)'];
  const place = (o, i) => {
    const r = Math.floor(i / C), c = i % C, x = (c + 0.5 + (Math.random() - 0.5) * 0.7) / C * 100, y = (r + 0.5 + (Math.random() - 0.5) * 0.7) / R * 100;
    o.style.left = x.toFixed(1) + '%'; o.style.top = y.toFixed(1) + '%';
    const k = 13 + Math.random() * 17, f = 0.6 + k / 30 * 0.8;
    o.style.setProperty('--d', k.toFixed(1) + 'cqmin');
    o.style.setProperty('--c', cols[Math.floor(Math.random() * 3)]);
    o.style.setProperty('--oo', (0.3 + Math.random() * 0.3).toFixed(2));
    o.style.setProperty('--tx', (-(x - 50) * 0.8 * f).toFixed(1) + 'cqw'); o.style.setProperty('--ty', (-(y - 50) * 0.8 * f).toFixed(1) + 'cqh');
    o.style.setProperty('--ox', ((x - 50) * 0.8 * f).toFixed(1) + 'cqw'); o.style.setProperty('--oy', ((y - 50) * 0.8 * f).toFixed(1) + 'cqh');
  };
  const cx = (C - 1) / 2, cy = (R - 1) / 2, far = Math.hypot(cx, cy);
  const delay = (i, pat) => {
    const r = Math.floor(i / C), c = i % C, d = Math.hypot(c - cx, r - cy);
    const v = pat === 0 ? d / far : pat === 1 ? c / (C - 1) : pat === 2 ? r / (R - 1) : pat === 3 ? 1 - c / (C - 1) : 1 - d / far;
    return Math.round(v * 900);
  };
  os.forEach(place);
  let first = true;
  return function (d, p) {
    core.style.setProperty('--e', (0.1 + Math.min(1.3, p) * 0.3).toFixed(2)); core.style.setProperty('--cs', (0.8 + Math.min(1.3, p) * 0.5).toFixed(2));
    if (first) {
      first = false; void w.offsetWidth;
      os.forEach((o, i) => { o.style.transitionDelay = (500 + delay(i, 0)) + 'ms'; });
      requestAnimationFrame(() => requestAnimationFrame(() => os.forEach(o => o.classList.add('on'))));
      return;
    }
    const pat = d % 5;
    os.forEach((o, i) => {
      const dl = delay(i, pat); clearTimeout(o._t);
      o.style.transitionDelay = dl + 'ms';
      o.classList.remove('on'); o.classList.add('out');
      o._t = setTimeout(() => {
        o.style.transition = 'none'; o.classList.remove('out'); place(o, i); void o.offsetWidth;
        o.style.transition = ''; o.style.transitionDelay = '0ms';
        o.classList.add('on');
      }, 1600 + dl);
    });
  };
}

var MF_GD_DRIVERS = { passage: mfGdPassage, tesseract: mfGdTess, hypergrid: mfGdHyper, lights: mfGdLights };
function mfGdDriverSync(ov) {
  var fx = ov.getAttribute('data-fx'), mk = MF_GD_DRIVERS[fx];
  if (ov._gdDrv && ov._gdFx === fx) return;
  var old = ov.querySelector(':scope > .gdp'); if (old) old.remove();
  ov._gdDrv = null; ov._gdFx = null; ov._gdKey = null;
  ov.removeAttribute('data-sv'); ov.removeAttribute('data-arrive');
  if (!mk) return;
  ov._gdDrv = mk(ov); ov._gdFx = fx;
}
// Called at the end of mfGdRender(): moves the background once per question (or once for the Thank you screen), never on a plain re-render.
function mfGdDriverMove(ov, i, n, done) {
  if (!ov._gdDrv) return;
  var key = (done ? 'd' : 'q') + i;
  if (ov._gdKey === key) return;
  ov._gdKey = key;
  ov.setAttribute('data-sv', done ? '0' : String(i % 5));
  if (done) ov.setAttribute('data-arrive', '1'); else ov.removeAttribute('data-arrive');
  ov._gdDrv(done ? n + 1 : i, done ? 1.25 : (n ? i / n : 0));
}

var MF_TPL_FX_LABEL = { aurora: 'Aurora glow', glass: 'Glass wall', stars: 'Twinkling stars', bubbles: 'Rising bubbles', snow: 'Falling snow', rain: 'Rain', grid: 'Moving grid', dots: 'Dot sheet', beams: 'Light beams', waves: 'Rolling waves', sweep: 'Light sweep', confetti: 'Confetti', pulse: 'Soft pulse', embers: 'Rising embers', fireflies: 'Fireflies', ripple: 'Ripples', petals: 'Falling petals', diamonds: 'Diamond lattice', stripes: 'Moving stripes', scan: 'Scan lines', bokeh: 'Bokeh lights',
  pixels: 'Pixel stars', chalk: 'Chalk doodles and dust', paper: 'Notebook page and doodles', halftone: 'Comic print dots', passage: 'Walk-through door frames', tesseract: 'Unfolding boxes you walk through', hypergrid: 'Wall of 20 solid turning cubes', lights: 'Soft lights blooming out of the dark' };
var MF_TPL_BL_LABEL = { soft: 'dreamy glows', morph: 'morphing blobs', orbit: 'orbiting blobs', ring: 'glowing rings', float: 'floating orbs', none: '' };
// "dreamy glows + aurora glow" for the mood looks, just the effect for the quiz and fun ones.
var MF_TPL_SP_SUB = { sc: 'Split screen, product stage', sl: 'Split screen, slats flip to reveal, follows logo colours', ar: 'Split screen, arch gallery, follows logo colours' };
function mfTplSub(t) { if (t.spv) return MF_TPL_SP_SUB[t.spv] || 'Split screen'; if (t.sp) return 'Split screen, images wipe, colours follow'; var b = MF_TPL_BL_LABEL[t.bl] || '', x = MF_TPL_FX_LABEL[t.fx] || ''; return b ? b + ' + ' + x.toLowerCase() : x; }
// Quiz and fun looks bring their own fonts. Loaded once, only when one of them is used (the link is a normal Google Fonts stylesheet).
function mfTplFonts(t) {
  if (!t || !t.fn) return;
  var id = 'mfTplFont-' + t.id; if (document.getElementById(id)) return;
  var l = document.createElement('link'); l.id = id; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=' + t.fn + '&display=swap';
  document.head.appendChild(l);
}

function mfTplCard(t, on, brand, anim) {
  var style = t ? '--gd1:' + t.c1 + ';--gd2:' + t.c2 + ';--fx1:' + t.k1 + ';--fx2:' + t.k2 : brand;
  var attrs = t ? (anim === false ? ' data-tpl="' + t.id + '" data-an="off"' : ' data-tpl="' + t.id + '" data-fx="' + t.fx + '" data-tr="' + t.tr + '" data-bl="' + t.bl + '"') : '';
  if (t) style += ';--b1:' + t.b1 + ';--b2:' + t.b2 + ';--b3:' + t.b3 + ';--bs:' + t.bs;
  if (t && t.sk) { attrs += ' data-sk="' + t.sk + '"'; mfTplFonts(t); }
  var name = t ? t.name : 'Brand colour';
  var sub = t ? mfTplSub(t) : 'Your own accent colour';
  return '<button type="button" class="mf-tpl-card' + (on ? ' on' : '') + '" data-tid="' + (t ? t.id : '') + '">' +
    '<div class="mf-gd mf-tpl-thumb"' + attrs + ' style="' + style + '"><div class="gdx-blobs" aria-hidden="true"><i></i><i></i><i></i></div><b>Aa</b><i></i><u></u></div>' +
    '<span>' + mfEsc(name) + '<small>' + mfEsc(sub) + '</small></span></button>';
}

// ─── Inline template picker (Make Forms > Design > Look panel) ───
// The picker lives inside the Look panel, under the Standard | Flow tiles. It opens (slides down) when Flow is
// the chosen style and folds away when Standard is chosen. No pop-up box. mfLookSync() drives it.
function mfTplInnerHTML(f) {
  var acc = f.accentColor || '#0073E6';
  var lum = 0; var rgb = (typeof hexToRgbStr === 'function') ? hexToRgbStr(acc) : null;
  if (rgb) { var p = rgb.split(',').map(Number); lum = (0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]) / 255; }
  var brand = '--gd1:' + (lum > 0.6 ? mixHex(acc, 25, '#0b1020') : mixHex(acc, 55, '#0b1020')) + ';--gd2:' + (lum > 0.6 ? mixHex(acc, 55, '#0b1020') : acc);
  var cur = f.formTemplate || '', on = mfTplAdaptOn(f), anim = mfTplAnimOn(f), hasLogo = !!f.logoDataUrl;
  var dots = on ? mfTplCols(f).map(function (c) { return '<i class="mf-tpl-dot" style="background:' + mfEsc(c) + '"></i>'; }).join('') : '';
  var note = hasLogo ? (on ? 'Using your logo colours' : 'Using each template\'s own colours') : 'No logo yet. Upload one in Brand and the templates recolour to match it. Switch on to use your accent colour.';
  function cards(list) { return list.map(function (t) { return mfTplCard(mfTplEff(t, f), cur === t.id, '', anim); }).join(''); }
  return '<div class="mf-tpl-inl-h"><b>Choose a template</b><small>Colours, moving background and how questions appear. Hover a card to see it move.</small></div>' +
    '<label class="mf-tpl-match"><input type="checkbox" data-tadapt' + (on ? ' checked' : '') + '><span><b>Match my logo colours</b><small>' + mfEsc(note) + '</small></span>' + dots + '</label>' +
    '<label class="mf-tpl-match"><input type="checkbox" data-tanim' + (anim ? ' checked' : '') + '><span><b>Animation</b><small>' + (anim ? 'Moving background and question effects are on' : 'Off: only the chosen colours, calm and static') + '</small></span></label>' +
    '<div class="mf-tpl-grid">' + mfTplCard(null, !cur, brand) +
    cards(MF_TEMPLATES.filter(function (t) { return t.sp; })) +
    '<div class="mf-tpl-group">Premium <span class="mf-tpl-group-n">(keeps its own colours)</span></div>' +
    cards(MF_TEMPLATES.filter(function (t) { return t.pm; })) +
    '<div class="mf-tpl-group">Quiz and fun <span class="mf-tpl-group-n">(keep their own colours)</span></div>' +
    cards(MF_TEMPLATES.filter(function (t) { return t.sk && !t.sp && !t.pm; })) +
    '<div class="mf-tpl-group">Moods</div>' +
    cards(MF_TEMPLATES.filter(function (t) { return !t.sk && !t.sp; })) + '</div>';
}

// Rebuilds the cards only when something that changes how they look has changed (logo colours, animation, match switch,
// accent colour). A plain template pick just moves the highlight, so the grid never flashes or loses its place.
function mfTplFill(f, inl) {
  var cols = mfTplAdaptOn(f) ? mfTplCols(f).join(',') : '';
  var sig = [mfTplAdaptOn(f) ? 1 : 0, mfTplAnimOn(f) ? 1 : 0, f.logoDataUrl ? 1 : 0, cols, f.accentColor || ''].join('|');
  if (inl._sig !== sig) { inl._sig = sig; inl.innerHTML = mfTplInnerHTML(f); }
  var cur = f.formTemplate || '';
  inl.querySelectorAll('.mf-tpl-card').forEach(function (c) { c.classList.toggle('on', (c.dataset.tid || '') === cur); });
}

function mfTplInit(box) {
  box._mfInit = true;
  box.innerHTML = '<div class="mf-look-note mf-tpl-std">Flow forms can use ready-made templates: colours, moving backgrounds and animations. Choose Flow above to see them here.</div>' +
    '<div class="mf-tpl-reveal nt"><div class="mf-tpl-reveal-in"><div class="mf-tpl-inline"></div></div></div>';
  box.addEventListener('click', function (e) {
    var c = e.target.closest('.mf-tpl-card'); if (!c) return;
    mfTplSet(c.dataset.tid || '');
  });
  box.addEventListener('change', function (e) {
    var isAnim = e.target.matches('[data-tanim]');
    if (!isAnim && !e.target.matches('[data-tadapt]')) return;
    var g = mfGetCurrentForm(); if (!g) return;
    if (isAnim) g.tplAnim = !!e.target.checked; else g.tplAdapt = !!e.target.checked;
    mfTouch(g);
    if (isAnim && g.publishedId && typeof toast === 'function') toast('Animation setting changed. Press Update Link and share the new link.', 'info');
    if (document.getElementById('mfGdOverlay')) mfGdRender();
    mfLookSync();
  });
}

// Kept for old callers: makes sure the form is Flow, opens the Look panel and brings the templates into view.
function mfTplOpen() {
  var f = mfGetCurrentForm(); if (!f) return;
  if (f.formStyle !== 'guided' && typeof mfSetFormStyle === 'function') mfSetFormStyle('guided');
  if (typeof window.mfRailOpen === 'function') window.mfRailOpen('look');
  var box = document.getElementById('mfLookTpl');
  if (box) setTimeout(function () { try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }, 80);
}
function mfTplClose() { /* no pop-up any more: the picker is part of the Look panel */ }

function mfTplSet(id) {
  var f = mfGetCurrentForm(); if (!f) return;
  f.formTemplate = mfTplGet(id) ? id : '';
  mfTouch(f);
  mfLookSync();
  if (document.getElementById('mfGdOverlay')) mfGdRender();
  if (typeof toast === 'function' && f.publishedId) toast('Template changed. Press Update Link to publish it, and share the new link.', 'info');
}

// ─── Form look card (top of Make Forms > Design) ───
// Standard | Flow tiles. Flow opens the template picker right under the tiles, Standard folds it away.
function mfLookSync() {
  var card = document.getElementById('mfLookCard'), f = mfGetCurrentForm(); if (!card || !f) return;
  var guided = f.formStyle === 'guided';
  card.querySelectorAll('.mf-look-tile').forEach(function (b) { b.classList.toggle('on', b.dataset.s === (guided ? 'guided' : 'standard')); });
  var box = document.getElementById('mfLookTpl'); if (!box) return;
  if (!box._mfInit) mfTplInit(box);
  var reveal = box.querySelector('.mf-tpl-reveal'), inl = box.querySelector('.mf-tpl-inline'), std = box.querySelector('.mf-tpl-std');
  if (guided) { mfTplEnsureColors(f); mfTplFill(f, inl); }
  std.hidden = guided;
  reveal.classList.toggle('open', guided);
  reveal.inert = !guided; reveal.setAttribute('aria-hidden', guided ? 'false' : 'true');
  if (reveal.classList.contains('nt')) requestAnimationFrame(function () { requestAnimationFrame(function () { reveal.classList.remove('nt'); }); });
}
