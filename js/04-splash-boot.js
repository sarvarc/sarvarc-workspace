// Runs immediately as the page parses (before the rest of the body loads).
// A new visit (a new tab or window) gets the full splash, about 2 seconds, so the workspace can finish loading behind it
// and then appear in one smooth reveal. A refresh inside the same visit gets a short 0.7 second cover so the page never flashes half built.
// js/38-restore-last-section.js runs the splash and decides when to reveal.
(function(){
  try {
    if (sessionStorage.getItem('sarvarcHasEntered') === '1') document.documentElement.setAttribute('data-splash', 'quick');
  } catch(e) { /* sessionStorage unavailable: the full splash plays */ }
})();
// Failsafe: whatever goes wrong later, the splash never traps the person. After 12 seconds it is removed no matter what.
setTimeout(function(){
  try { var s = document.getElementById('sarvarcSplash'); if (s) { s.classList.add('splash-hide'); s.style.display = 'none'; } document.body.classList.remove('splash-active'); } catch(e) {}
}, 12000);
