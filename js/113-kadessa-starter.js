// Kadessa-first start: on the EMPTY editor, a bare "hi" or "help" is answered here (no AI call, nothing leaves
// the browser) with the six start options, then Open File and Start Blank Page. Anything more specific goes to
// Kadessa as before. Called from the submit handler in js/51. Styles: css/69-kadessa-starter.css.
(function () {
  'use strict';
  var VAGUE = /^(?:(?:hi+|hey+|hello+|helo|namaste|good (?:morning|afternoon|evening))(?:[ ,]+(?:there|kadessa))?|help(?: me)?|what can (?:you|u) do(?: here)?|where do i (?:start|begin))[\s!.?]*$/i;
  var REPLY = 'Hi! What would you like to start with? Pick one, or just tell me.';
  function emptyEditor() {
    var ph = document.getElementById('pdfedPlaceholder'), sec = document.getElementById('sec-pdfeditor');
    return !!(ph && ph.offsetParent && sec && sec.classList.contains('active'));
  }
  function closeChat() { var x = document.getElementById('kadessa-close'); if (x) x.click(); }
  function button(cls, html, n, run) {
    var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html;
    b.style.animationDelay = (n * 0.07).toFixed(2) + 's';
    b.onclick = function () { try { run(b); } catch (e) { console.warn('[starter]', e); } };
    return b;
  }
  function options() {
    var wrap = document.createElement('div'); wrap.className = 'kst-options';
    (window.sarvarcGoals || []).forEach(function (g, n) {
      wrap.appendChild(button('kst-opt', '<span class="pg-ico">' + g.i + '</span><span>' + g.t + '</span>', n, function (b) {
        g.run(b); setTimeout(closeChat, 500);   // step aside so the tool is in view
      }));
    });
    [['pgActOpen', 'kst-opt kst-open', 'Open File', 'PDF, Word or Excel'], ['pgActBlank', 'kst-opt kst-blank', 'Start Blank Page', 'Build it your way']].forEach(function (a, n) {
      wrap.appendChild(button(a[1], '<span><b>' + a[2] + '</b><small>' + a[3] + '</small></span>', 6 + n, function () {
        var real = document.getElementById(a[0]); closeChat(); if (real) real.click();
      }));
    });
    return wrap;
  }
  // Returns true when it has handled the message.
  function run(text, addMsg, history, thread) {
    if (!VAGUE.test(text) || !emptyEditor() || !(window.sarvarcGoals || []).length) return false;
    addMsg('user', text);
    history.push({ role: 'user', content: text });
    var dots = document.createElement('div'); dots.className = 'kst-dots'; dots.innerHTML = '<i></i><i></i><i></i>';
    thread.appendChild(dots); thread.scrollTop = thread.scrollHeight;
    setTimeout(function () {
      if (!dots.parentNode) return;             // "New chat" was pressed meanwhile
      dots.remove();
      addMsg('kadessa', REPLY).appendChild(options());
      history.push({ role: 'assistant', content: REPLY });
      thread.scrollTop = thread.scrollHeight;
    }, 600);
    return true;
  }
  window.SarvarcStarter = { run: run, isVague: function (t) { return VAGUE.test(t); } };
})();
