// Kadessa suggests tools as thumbnail cards (v79 of the Worker: suggest_modules).
// The AI works out the person's GOAL first, then sends: goal, 1 to 4 modules in working order (each with one sentence about THIS goal), one marked best,
// and optional quick replies. This file only DRAWS that plan inside the chat thread and opens the module the person taps. It changes nothing in the workspace by itself.
// Same one chat thread (#kadessa-thread), so it works in the corner box and in the full-size stage. Styles: css/67-kadessa-suggest-modules.css.
(function () {
  var THUMBS = {
    'Data Arrangement': '<rect width="320" height="150" fill="#E6F1FF"/><rect x="28" y="22" width="264" height="110" rx="10" fill="#fff" stroke="#BCD6F5"/><rect x="28" y="22" width="264" height="26" rx="10" fill="#0073E6"/><rect x="28" y="38" width="264" height="10" fill="#0073E6"/><rect x="42" y="31" width="44" height="6" rx="3" fill="#fff" opacity=".9"/><rect x="132" y="31" width="44" height="6" rx="3" fill="#fff" opacity=".9"/><rect x="222" y="31" width="44" height="6" rx="3" fill="#fff" opacity=".9"/><g fill="#BCD6F5"><rect x="42" y="62" width="60" height="6" rx="3"/><rect x="132" y="62" width="40" height="6" rx="3"/><rect x="222" y="62" width="50" height="6" rx="3"/><rect x="42" y="84" width="50" height="6" rx="3"/><rect x="132" y="84" width="56" height="6" rx="3"/><rect x="222" y="84" width="34" height="6" rx="3"/><rect x="42" y="106" width="64" height="6" rx="3"/><rect x="132" y="106" width="36" height="6" rx="3"/></g><rect x="214" y="98" width="68" height="22" rx="6" fill="#DDF4FF" stroke="#00C2FF"/><rect x="222" y="106" width="40" height="6" rx="3" fill="#00A5DB"/>',
    'Diagrams & Graphs': '<rect width="320" height="150" fill="#E3F7FF"/><g stroke="#BFE6F5"><line x1="36" y1="40" x2="290" y2="40"/><line x1="36" y1="70" x2="290" y2="70"/><line x1="36" y1="100" x2="290" y2="100"/></g><g fill="#0073E6"><rect x="52" y="86" width="26" height="40" rx="5" opacity=".45"/><rect x="96" y="66" width="26" height="60" rx="5" opacity=".6"/><rect x="140" y="76" width="26" height="50" rx="5" opacity=".75"/><rect x="184" y="48" width="26" height="78" rx="5"/><rect x="228" y="34" width="26" height="92" rx="5"/></g><path d="M64 80 L108 58 L152 66 L196 38 L240 26" fill="none" stroke="#00C2FF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="240" cy="26" r="5" fill="#fff" stroke="#00C2FF" stroke-width="3"/>',
    'PDF Editor': '<rect width="320" height="150" fill="#EAF0FF"/><rect x="92" y="14" width="136" height="150" rx="8" fill="#fff" stroke="#C5D4F2"/><rect x="108" y="30" width="60" height="8" rx="4" fill="#0A0F1E" opacity=".8"/><g fill="#D3DEF4"><rect x="108" y="50" width="104" height="6" rx="3"/><rect x="108" y="64" width="96" height="6" rx="3"/><rect x="108" y="92" width="104" height="6" rx="3"/><rect x="108" y="106" width="70" height="6" rx="3"/></g><rect x="104" y="74" width="112" height="14" rx="3" fill="#00C2FF" opacity=".28"/><rect x="108" y="78" width="88" height="6" rx="3" fill="#0073E6" opacity=".8"/><circle cx="240" cy="44" r="14" fill="#0073E6"/><path d="M234 44l4 4 8-8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    'Make Forms': '<rect width="320" height="150" fill="#EEF0FF"/><rect x="76" y="16" width="168" height="124" rx="12" fill="#fff" stroke="#CCD3F5"/><rect x="92" y="30" width="70" height="8" rx="4" fill="#0A0F1E" opacity=".8"/><rect x="92" y="48" width="136" height="20" rx="6" fill="#F3F6FF" stroke="#CCD3F5"/><rect x="100" y="55" width="50" height="6" rx="3" fill="#C2CAEE"/><rect x="92" y="76" width="136" height="20" rx="6" fill="#F3F6FF" stroke="#CCD3F5"/><circle cx="106" cy="86" r="5" fill="#fff" stroke="#00C2FF" stroke-width="2"/><circle cx="106" cy="86" r="2" fill="#00C2FF"/><rect x="118" y="83" width="60" height="6" rx="3" fill="#C2CAEE"/><rect x="92" y="108" width="62" height="20" rx="10" fill="#0073E6"/><rect x="104" y="116" width="38" height="5" rx="2.5" fill="#fff"/>',
    'Extract Images': '<rect width="320" height="150" fill="#E8F6F2"/><rect x="40" y="26" width="104" height="98" rx="8" fill="#fff" stroke="#BFE3D8"/><rect x="52" y="38" width="80" height="6" rx="3" fill="#CFE9E0"/><rect x="52" y="52" width="60" height="6" rx="3" fill="#CFE9E0"/><rect x="52" y="70" width="80" height="44" rx="5" fill="#BFE3D8"/><path d="M58 108l20-20 14 14 10-10 22 22z" fill="#7CC8B0"/><circle cx="108" cy="82" r="6" fill="#fff"/><path d="M152 76h38" stroke="#00A5DB" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 7"/><path d="M186 69l8 7-8 7" fill="none" stroke="#00A5DB" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><g><rect x="204" y="30" width="46" height="40" rx="6" fill="#fff" stroke="#BFE3D8"/><rect x="258" y="30" width="46" height="40" rx="6" fill="#fff" stroke="#BFE3D8"/><rect x="204" y="80" width="46" height="40" rx="6" fill="#fff" stroke="#00C2FF" stroke-width="2"/><rect x="258" y="80" width="46" height="40" rx="6" fill="#fff" stroke="#BFE3D8"/></g><g fill="#7CC8B0"><path d="M210 64l12-14 9 9 6-6 8 11z"/><path d="M264 64l12-14 9 9 6-6 8 11z"/><path d="M210 114l12-14 9 9 6-6 8 11z" fill="#00A5DB"/><path d="M264 114l12-14 9 9 6-6 8 11z"/></g>',
    'Redact PII': '<rect width="320" height="150" fill="#FDECEF"/><rect x="92" y="14" width="136" height="150" rx="8" fill="#fff" stroke="#F2C5CD"/><rect x="108" y="30" width="60" height="8" rx="4" fill="#0A0F1E" opacity=".8"/><g fill="#EBD3D8"><rect x="108" y="50" width="104" height="6" rx="3"/><rect x="108" y="92" width="96" height="6" rx="3"/><rect x="108" y="106" width="70" height="6" rx="3"/></g><rect x="108" y="62" width="76" height="10" rx="2" fill="#0A0F1E"/><rect x="108" y="76" width="96" height="10" rx="2" fill="#0A0F1E"/><circle cx="244" cy="44" r="14" fill="#E0284A"/><path d="M238 44h12M244 38v12" stroke="#fff" stroke-width="2.6" stroke-linecap="round" transform="rotate(45 244 44)"/>'
  };
  var SEC = { 'Data Arrangement': 'dataarrange', 'Diagrams & Graphs': 'diagrams', 'PDF Editor': 'pdfeditor', 'Make Forms': 'makeforms', 'Extract Images': 'extract', 'Redact PII': 'redact' };

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function clean(v, n) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : ''; }

  function openModule(name) {
    var sec = SEC[name];
    if (sec && typeof window.navigate === 'function') window.navigate(sec);
  }
  function say(text) {      // a quick reply goes into the chat exactly as if the person typed it
    var input = document.getElementById('kadessa-input'), send = document.getElementById('kadessa-send');
    if (!input || !send) return;
    input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })); send.click();
  }

  function card(m, i, total) {
    var b = el('button', 'ks-card' + (m.best ? ' ks-best' : '')); b.type = 'button'; b.style.setProperty('--i', i);
    b.setAttribute('aria-label', 'Open ' + m.module + '. ' + m.why);
    var th = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    th.setAttribute('class', 'ks-thumb'); th.setAttribute('viewBox', '0 0 320 150'); th.setAttribute('preserveAspectRatio', 'xMidYMid slice'); th.setAttribute('aria-hidden', 'true');
    th.innerHTML = THUMBS[m.module] || '';
    b.appendChild(th);
    var body = el('span', 'ks-body');
    var top = el('span', 'ks-top');
    top.appendChild(el('span', 'ks-name', m.module));
    if (m.best) top.appendChild(el('span', 'ks-badge', 'Start here'));
    body.appendChild(top);
    body.appendChild(el('span', 'ks-why', m.why));
    var foot = el('span', 'ks-foot');
    foot.appendChild(el('span', 'ks-step', total > 1 ? 'Step ' + (i + 1) + ' of ' + total : ''));
    foot.appendChild(el('span', 'ks-open', 'Open'));
    body.appendChild(foot);
    b.appendChild(body);
    b.addEventListener('click', function () { openModule(m.module); });
    return b;
  }

  // params come from the Worker already tidied (real module names, at most 4, one best). They are checked again here because they are only ever shown, never trusted.
  function render(params) {
    var thread = document.getElementById('kadessa-thread');
    if (!thread) throw new Error('the chat is not on screen');
    var seen = {}, mods = (params && Array.isArray(params.modules) ? params.modules : []).filter(function (m) {
      if (!m || !THUMBS[m.module] || seen[m.module]) return false; seen[m.module] = 1; return true;
    }).slice(0, 4).map(function (m) { return { module: m.module, why: clean(m.why, 160), best: m.best === true }; });
    if (!mods.length) throw new Error('there was nothing to suggest');
    if (!mods.some(function (m) { return m.best; })) mods[0].best = true;
    var wrap = el('div', 'kadessa-suggest'); wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', 'Suggested tools');
    var goal = clean(params.goal, 120);
    if (goal) { var g = el('div', 'ks-goal'); g.appendChild(el('span', 'ks-goal-k', 'Your goal')); g.appendChild(el('span', 'ks-goal-v', goal)); wrap.appendChild(g); }
    var grid = el('div', 'ks-grid ks-n' + mods.length);
    mods.forEach(function (m, i) { grid.appendChild(card(m, i, mods.length)); });
    wrap.appendChild(grid);
    var qr = (params && Array.isArray(params.quick_replies) ? params.quick_replies : []).map(function (q) { return clean(q, 40); }).filter(Boolean).slice(0, 3);
    if (qr.length) {
      var row = el('div', 'ks-chips');
      qr.forEach(function (q) { var c = el('button', 'ks-chip', q); c.type = 'button'; c.addEventListener('click', function () { say(q); }); row.appendChild(c); });
      wrap.appendChild(row);
    }
    thread.appendChild(wrap);
    // Bring the start of the plan into view (her one line and the goal above it), not the bottom of it, so the person reads it from the top.
    try { thread.scrollTop += wrap.getBoundingClientRect().top - thread.getBoundingClientRect().top - 72; } catch (e) { thread.scrollTop = thread.scrollHeight; }
    return wrap;
  }

  window.kadessaSuggest = { render: render, modules: Object.keys(SEC) };
})();
