// Data Arrangement: row numbers and column letters select ONLY with Ctrl (Cmd on Mac) + click.
// - A plain click on a number or letter no longer selects (the hover x for delete keeps working).
// - While Ctrl is held, the delete x is hidden, so Ctrl+click can never delete by mistake.
// - A selected row or column stays marked until you click somewhere else in the grid.
// Wraps daSelectRow / daSelectCol from js/31 (same pattern as js/76, js/107, js/115). js/31 is not edited.
(function () {
  if (typeof window === 'undefined' || typeof daSelectRow !== 'function' || typeof daSelectCol !== 'function') return;
  if (window.daCtrlSelect) return;

  const root = document.documentElement;
  const isCtrl = (e) => !!(e && (e.ctrlKey || e.metaKey));

  // Mark the page while Ctrl is down, so css can hide the delete buttons.
  let held = false;
  function setHeld(on) {
    if (held === on) return;
    held = on;
    root.classList.toggle('da-ctrl-held', on);
  }
  window.addEventListener('keydown', (e) => { if (e.key === 'Control' || e.key === 'Meta' || isCtrl(e)) setHeld(true); }, true);
  window.addEventListener('keyup', (e) => { if (e.key === 'Control' || e.key === 'Meta') setHeld(isCtrl(e)); }, true);
  window.addEventListener('blur', () => setHeld(false));
  // A mouse move tells us the truth if a key-up happened while the window was not listening.
  window.addEventListener('mousemove', (e) => setHeld(isCtrl(e)), true);

  const baseRow = daSelectRow, baseCol = daSelectCol;

  function plainClick(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    // A plain click on a number or letter counts as "clicking somewhere else": drop the marking.
    if (typeof daHasSelection === 'function' && daHasSelection()) daClearSelection();
  }

  window.daSelectRow = function (ri, e) {
    if (!isCtrl(e)) return plainClick(e);
    return baseRow(ri, e);
  };
  window.daSelectCol = function (ci, e) {
    if (!isCtrl(e)) return plainClick(e);
    return baseCol(ci, e);
  };

  // Click on empty grey space inside the grid also lets go of a marked row or column.
  document.addEventListener('mousedown', (e) => {
    if (typeof daHasSelection !== 'function' || !daHasSelection()) return;
    const t = e.target;
    if (!t || !t.closest || !t.closest('#daGridWrap')) return;
    if (t.closest('table')) return;        // cells and headers have their own handlers
    daClearSelection();
  }, true);

  // Honest tooltips (the grid writes "click to select"; Ctrl is now required).
  document.addEventListener('mouseover', (e) => {
    const t = e.target && e.target.closest && e.target.closest('.da-rownum[onmousedown^="daSelectRow"], .da-collabel');
    if (!t || t.dataset.ctrlTitle) return;
    t.dataset.ctrlTitle = '1';
    t.title = (t.classList.contains('da-collabel') ? 'Ctrl + click to select this column' : 'Ctrl + click to select this row');
  }, true);

  // Bottom status bar: hide it while it only says "Ready"; show it when a selection gives it something to say.
  if (typeof daUpdateStatusBar === 'function') {
    const baseStatus = daUpdateStatusBar;
    window.daUpdateStatusBar = function () {
      const r = baseStatus.apply(this, arguments);
      const bar = document.getElementById('daStatusBar');
      if (bar) {
        const left = bar.querySelector('.da-sb-left');
        bar.classList.toggle('da-sb-idle', !left || left.textContent === 'Ready');
      }
      return r;
    };
  }

  window.daCtrlSelect = { isHeld: () => held, setHeld };
})();
