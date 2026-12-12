(function(){
  function restoreLastSection(){
    // Workspace (pdfeditor) is always the landing section on every visit,
    // first-time or returning — it's already marked active in the markup,
    // so this function intentionally does nothing. The old behavior of
    // restoring whatever section (e.g. Dashboard) the user was last on via
    // localStorage('sarvarcLastSection') has been disabled per product
    // decision: Workspace should always be the first impression.
  }
  function boot(){
    restoreLastSection();
    var splash = document.getElementById('sarvarcSplash');
    var splashImg = document.getElementById('splashLogoImg');
    var splashShine = document.getElementById('splashShine');
    var navImg = document.querySelector('.nav-logo-link img');
    if (splashImg && navImg && navImg.getAttribute('src')) {
      var logoSrc = navImg.getAttribute('src');
      splashImg.src = logoSrc;
      if (splashShine) {
        // Mask the shine sweep to the logo's own alpha channel so the light
        // travels across the mark's silhouette rather than a rectangle.
        splashShine.style.webkitMaskImage = 'url(' + logoSrc + ')';
        splashShine.style.maskImage = 'url(' + logoSrc + ')';
        requestAnimationFrame(function(){ splashShine.classList.add('run'); });
      }
    }
    // ── The reveal ──
    // The splash stays for at least MIN ms (2 s on a new visit, 0.7 s on a refresh) AND until the page has really finished loading
    // (all scripts and pictures, and the fonts), then fades away while the workspace fades in. If something is slow, it is let in anyway after MAX ms.
    // While it waits, the canvas style thumbnails are drawn quietly in the background, so that panel opens instantly.
    if (!splash) { document.body.classList.remove('splash-active'); return; }
    var quick = document.documentElement.getAttribute('data-splash') === 'quick';
    var reduced = false; try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e) {}
    var MIN = reduced ? 500 : (quick ? 700 : 2000), MAX = 7000, start = Date.now();
    splash.style.setProperty('--splash-ms', MIN + 'ms');
    var sub = splash.querySelector('.splash-sub');
    if (sub && !splash.querySelector('.splash-bar')) {
      var bar = document.createElement('div'); bar.className = 'splash-bar'; bar.appendChild(document.createElement('i'));
      sub.parentNode.insertBefore(bar, sub.nextSibling);
    }
    var loaded = document.readyState === 'complete', fontsOk = false, done = false;
    if (!loaded) window.addEventListener('load', function(){ loaded = true; warm(); check(); });
    else warm();
    try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ fontsOk = true; check(); }); else fontsOk = true; } catch(e) { fontsOk = true; }
    setTimeout(function(){ fontsOk = true; check(); }, 3000);
    function warm(){ try { if (window.pdfedCanvasStyles && typeof window.pdfedCanvasStyles.warm === 'function') setTimeout(window.pdfedCanvasStyles.warm, 120); } catch(e) {} }
    function reveal(){
      if (done) return; done = true;
      splash.classList.add('splash-bar-done');
      setTimeout(function(){
        splash.classList.add('splash-hide');
        document.body.classList.remove('splash-active');
        setTimeout(function(){ splash.style.display = 'none'; }, 800);
        try { sessionStorage.setItem('sarvarcHasEntered', '1'); } catch(e) {}
      }, 260);
    }
    function check(){
      if (done) return;
      var elapsed = Date.now() - start, ready = loaded && fontsOk;
      if (!ready && elapsed < MAX) return;
      // two frames of rest so everything behind the splash has painted before it lifts
      setTimeout(function(){ requestAnimationFrame(function(){ requestAnimationFrame(reveal); }); }, Math.max(0, MIN - elapsed));
    }
    check(); setTimeout(check, MAX);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
