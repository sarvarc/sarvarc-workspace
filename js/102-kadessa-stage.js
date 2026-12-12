// Kadessa at home, with a full chat stage.
// 1) EMPTY PDF Editor: she is the "Chat with Kadessa" card in the centre, and only there (no corner button).
// 2) Type and press Enter: the card UNFOLDS over the empty canvas into a full, ChatGPT-style chat (centred column, floating input).
//    Side panels, ribbon and top bar are never covered, only the empty canvas.
// 3) Open a file, image or page: the chat glides back down into her normal corner box and her round button settles in.
//    Close the file and, if her chat is still open, she unfolds to the centre again. Closing her brings the card back.
// Small screens (760px or less) or a squeezed canvas keep the old behaviour: her corner box glides out of the card.
// Same one panel (#kadessa-panel) and same logic as ever; this file only decides where she is, and animates the move.
(function () {
  var panel = document.getElementById('kadessa-panel'), launcher = document.getElementById('kadessa-launcher'), ph = document.getElementById('pdfedPlaceholder'),
      sec = document.getElementById('sec-pdfeditor'), lay = document.getElementById('pdfedLayout'), scroll = document.getElementById('pdfedCanvasScroll');
  if (!panel || !ph) return;
  var EDGE = 26, EASE = 'cubic-bezier(.22,.8,.2,1)', raf = 0, lastCard = null, lastStage = null, wasHome = null, wasOpen = false, wasStage = false, restoreT = 0, unfoldT = 0;
  function calm() { return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) && !!panel.animate; }
  function card() { return ph.querySelector('.pg-kad'); }
  // The empty editor is showing and the Kadessa card is on screen (it may be faded out while she is open; it still holds its place).
  function cardRect() {
    var c = card(); if (!c || !ph.offsetParent || ph.style.display === 'none') return null;
    if (sec && !sec.classList.contains('active')) return null;
    var r = c.getBoundingClientRect(); return (r.width > 40 && r.height > 40) ? r : null;
  }
  // The empty canvas, kept inside the screen. Big enough = she may unfold over it.
  function stageRect() {
    var host = scroll || ph, r = host.getBoundingClientRect();
    var l = Math.max(r.left, 0), t = Math.max(r.top, 0), w = Math.min(r.right, window.innerWidth) - l, h = Math.min(r.bottom, window.innerHeight) - t;
    l += EDGE; w -= EDGE * 2;                          // leave the side panel handle bars uncovered, so they stay visible and working
    if (window.innerWidth <= 760 || w < 520 || h < 340) return null;
    return { left: l, top: t, width: w, height: h };
  }
  function setVars(r) {
    var s = panel.style;
    s.setProperty('--ks-l', Math.round(r.left) + 'px'); s.setProperty('--ks-t', Math.round(r.top) + 'px');
    s.setProperty('--ks-w', Math.round(r.width) + 'px'); s.setProperty('--ks-h', Math.round(r.height) + 'px');
  }
  function box(r, rad) { return { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', right: 'auto', bottom: 'auto', borderRadius: rad }; }
  // Run one move. Her own width/height easing and open fade are paused for the move, or they would fight it.
  function move(from, to, fromRad, toRad, ms) {
    if (!calm() || !from || !to || !to.width) return;
    var st = panel.style.transition, an = panel.style.animation;
    panel.style.transition = 'none'; panel.style.animation = 'none';
    try { panel.animate([box(from, fromRad), box(to, toRad)], { duration: ms, easing: EASE }); } catch (e) {}
    clearTimeout(restoreT); restoreT = setTimeout(function () { panel.style.transition = st; panel.style.animation = an; }, ms + 40);
  }
  // A start box for a card, kept inside the screen, so a card scrolled out of view still gives a short, calm move.
  function cardBox(c) { return { left: c.left, top: Math.min(Math.max(c.top, 60), window.innerHeight - 80), width: c.width, height: Math.min(c.height, 200) }; }
  function settleLauncher(delay) {
    if (launcher && launcher.animate && calm()) try { launcher.animate([{ opacity: 0, transform: 'scale(.72)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: delay, easing: EASE, fill: 'backwards' }); } catch (e) {}
  }
  // Put the panel into (or out of) the stage. Her own easing is off while the class flips, so the measured box is the real one.
  function flip(on, sr) {
    var st = panel.style.transition; panel.style.transition = 'none';
    if (sr) setVars(sr);
    panel.classList.toggle('kad-stage', on);
    var rect = panel.getBoundingClientRect(); panel.style.transition = st;
    return rect;
  }
  function unfoldFx() {
    if (!calm()) return;
    panel.classList.add('kad-unfold'); clearTimeout(unfoldT);
    unfoldT = setTimeout(function () { panel.classList.remove('kad-unfold'); }, 1100);
  }
  function apply() {
    raf = 0;
    var open = panel.classList.contains('open'), r = cardRect(), sr = r ? stageRect() : null;
    var home = !!r && !open, stage = open && !!sr;
    document.body.classList.toggle('kad-home', home);          // corner button hides while she is the centre card
    document.body.classList.toggle('kad-stage', stage);        // ...and while she is the full chat
    document.body.classList.toggle('kad-away', !!r && open);   // card steps aside while she is open (she is only in one place)
    if (home) lastCard = r;
    if (stage) {
      if (!wasStage) {                                          // UNFOLD: the card (or the corner box) grows into the whole empty canvas
        var fromCard = wasHome === true && lastCard, from = fromCard ? cardBox(lastCard) : panel.getBoundingClientRect();
        flip(true, sr); move(from, sr, fromCard ? '24px' : '14px', '0px', 640); unfoldFx();
      } else setVars(sr);
      lastStage = sr;
    } else if (wasStage) {
      if (open) {                                               // a file opened (or the canvas got squeezed): the chat docks back to the corner
        var to = flip(false); move(lastStage || to, to, '0px', '14px', 560); settleLauncher(300);
      } else flip(false);                                       // she was closed: the card is simply back
    } else if (open && !wasOpen && lastCard && wasHome) { move(cardBox(lastCard), panel.getBoundingClientRect(), '22px', '14px', 520); settleLauncher(260); }   // too small to unfold: the corner box glides out of the card
    else if (wasHome === true && !home && !open) settleLauncher(120);                                                                                          // a file opened: she is in the corner now
    wasOpen = open; wasHome = home; wasStage = stage;
  }
  function soon() { if (!raf) raf = requestAnimationFrame(apply); }
  try {
    if (window.MutationObserver) {
      new MutationObserver(function () { if (raf) { cancelAnimationFrame(raf); raf = 0; } apply(); }).observe(panel, { attributes: true, attributeFilter: ['class'] });   // at once, so she never flashes in the corner first
      new MutationObserver(soon).observe(ph, { attributes: true, attributeFilter: ['style', 'class'], childList: true, subtree: true });
      if (lay) new MutationObserver(soon).observe(lay, { attributes: true, attributeFilter: ['class'] });
      if (sec) new MutationObserver(soon).observe(sec, { attributes: true, attributeFilter: ['class'] });
    }
    if (window.ResizeObserver) { new ResizeObserver(soon).observe(ph); if (scroll) new ResizeObserver(soon).observe(scroll); }
    window.addEventListener('resize', soon);
    document.addEventListener('scroll', soon, true);
    soon();
  } catch (e) { console.warn('[kadessa-home] setup', e); }
})();
