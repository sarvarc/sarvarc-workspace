// "Clone a format I like" (empty editor screen) -> Workstyle.
// The goal card used to call wsToggle() directly. That opened the panel, but the same click then reached
// Workstyle's own "click outside closes" listener (js/61), which shut it again in the same instant: it looked like nothing happened.
// This hands the person over properly, in one calm motion (about 0.7s):
//   1. the card's icon tile lifts off and glides to the Workstyle button in the top bar (the card's tile dims, it "left")
//   2. the button gives one soft ring, the panel blooms out of that button
//   3. focus lands on the Reference box, so Enter / Space / Tab carry on from there
// If the panel is already open, the card never closes it: it just points at it again.
// Reduced-motion visitors get the panel and nothing else. Styles: css/66-goals-open-workstyle.css.
(function () {
  'use strict';
  var FLY_MS = 460, OPEN_AT = 300, flying = false;

  function calm() { return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function $(id) { return document.getElementById(id); }
  function isOpen() { var p = $('wsPanel'); return !!(p && p.classList.contains('open')); }
  function shown(el) { return !!(el && el.offsetParent && el.getBoundingClientRect().width); }

  // Lift a copy of the card's icon tile and glide it to the button. x and y ease differently, so the path bows a little instead of running dead straight.
  // Driven frame by frame against the button's LIVE position (the top bar can shift a few px while this runs), so it always lands on the button.
  function fly(card, btn) {
    var ico = card && card.querySelector('.pg-ico');
    if (!ico || !shown(btn) || !window.requestAnimationFrame) return false;
    var a = ico.getBoundingClientRect();
    if (!a.width) return false;
    var size = Math.max(a.width, 30);   // the tucked pills carry a 24px tile: keep the travelling one easy to follow
    var sx = a.left + a.width / 2, sy = a.top + a.height / 2;
    var el = document.createElement('div');
    el.className = 'pg-fly'; el.innerHTML = '<div class="pg-fly-in">' + ico.innerHTML + '</div>';
    el.style.cssText = 'left:' + (sx - size / 2) + 'px;top:' + (sy - size / 2) + 'px;width:' + size + 'px;height:' + size + 'px';
    document.body.appendChild(el);
    var t0 = performance.now(), clean = function () { if (el.parentNode) el.parentNode.removeChild(el); };
    function easeX(p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }   // gathers speed, then settles
    function easeY(p) { return 1 - Math.pow(1 - p, 3); }                                       // leaves quickly, so the path bows
    (function frame(now) {
      var p = Math.min(1, (now - t0) / FLY_MS), z = btn.getBoundingClientRect();
      var tx = z.left + z.width / 2, ty = z.top + z.height / 2;
      var sc = p < .72 ? 1 - .1 * (p / .72) : .9 - .22 * ((p - .72) / .28);
      el.style.transform = 'translate(' + ((tx - sx) * easeX(p)) + 'px,' + ((ty - sy) * easeY(p)) + 'px) scale(' + sc + ')';
      el.style.opacity = p < .72 ? 1 : 1 - (p - .72) / .28;
      if (p < 1) requestAnimationFrame(frame); else clean();
    })(t0);
    setTimeout(clean, FLY_MS + 400);
    ico.style.transition = 'opacity .14s'; ico.style.opacity = '.22';
    setTimeout(function () { ico.style.transition = 'opacity .45s'; ico.style.opacity = ''; setTimeout(function () { ico.style.transition = ''; }, 500); }, FLY_MS - 40);
    return true;
  }

  function nudge(btn) {
    if (!btn) return;
    btn.classList.remove('ws-nudge'); void btn.offsetWidth; btn.classList.add('ws-nudge');
    setTimeout(function () { btn.classList.remove('ws-nudge'); }, 1100);
  }

  function reveal(btn) {
    try {
      if (!isOpen()) wsToggle();
      var p = $('wsPanel');
      if (p && shown(btn)) {   // bloom from the button itself: its centre, measured in the panel's own (untransformed) coordinates
        p.style.setProperty('--ws-ox', (btn.offsetLeft + btn.offsetWidth / 2 - p.offsetLeft) + 'px');
        p.style.setProperty('--ws-oy', (btn.offsetTop + btn.offsetHeight - p.offsetTop) + 'px');
      }
      nudge(btn);
      var z = $('wsRefZone'); if (z && z.focus) z.focus({ preventScroll: true });
    } catch (e) { console.warn('[goals] workstyle', e); }
  }

  window.pgOpenWorkstyle = function (card) {
    if (typeof wsToggle !== 'function' || flying) return;
    var btn = $('wsOpenBtn');
    if (!calm() || !card) { setTimeout(function () { reveal(btn); }, 0); return; }   // after this click has finished travelling (see top)
    if (isOpen()) { reveal(btn); return; }                                          // already open: point at it, never close it
    flying = true;
    if (!fly(card, btn)) { flying = false; setTimeout(function () { reveal(btn); }, 0); return; }
    setTimeout(function () { reveal(btn); }, OPEN_AT);
    setTimeout(function () { flying = false; }, FLY_MS + 60);
  };
})();
