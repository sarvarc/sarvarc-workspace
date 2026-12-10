// Per-form tracker, shown at the top of the right-hand panel on the Fill & Responses tab.
// Data: supabase/18-form-tracker.sql (form_events). Drawn by the hook window.mfAfterResponsesRender,
// which js/41-make-forms.js calls every time the Responses tab is drawn.
(function () {
  const NAMES = { instagram: 'Instagram', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', facebook: 'Facebook', x: 'X', youtube: 'YouTube', other: 'Other', direct: 'Direct' };
  const SHARE = ['instagram', 'whatsapp', 'linkedin', 'facebook', 'x', 'youtube', 'other'];

  // Same artwork as the social icons on the published form, plus Facebook, Other and Direct.
  const ICON = {
    instagram: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="#E1306C"/><rect x="7" y="7" width="10" height="10" rx="3.2" fill="none" stroke="#fff" stroke-width="1.7"/><circle cx="12" cy="12" r="2.6" fill="none" stroke="#fff" stroke-width="1.7"/><circle cx="16.6" cy="7.4" r="1.15" fill="#fff"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#0A66C2"/><circle cx="8.1" cy="8.3" r="1.35" fill="#fff"/><rect x="7" y="10.8" width="2.2" height="6.9" rx="0.4" fill="#fff"/><path d="M11.6 10.8h2.1v1.15c.5-.78 1.35-1.35 2.55-1.35 1.95 0 3.15 1.28 3.15 3.7v4.4h-2.2v-4.05c0-1.1-.45-1.85-1.5-1.85-.83 0-1.3.55-1.5 1.1-.08.2-.1.47-.1.75v4.05h-2.2c.03-.7.03-6.2 0-6.9Z" fill="#fff"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#25D366"/><path d="M12 5.3a6.7 6.7 0 0 0-5.7 10.2L5.6 18.4l3-.8A6.7 6.7 0 1 0 12 5.3Z" fill="#fff"/><path d="M12 6.6a5.4 5.4 0 0 0-4.6 8.2l.2.3-.7 2.5 2.6-.7.3.2A5.4 5.4 0 1 0 12 6.6Z" fill="#25D366"/><path d="M9.6 9.1c-.16-.35-.33-.36-.48-.36h-.4c-.14 0-.37.05-.56.27-.19.22-.74.72-.74 1.75 0 1.03.76 2.02.86 2.16.1.14 1.47 2.35 3.63 3.2 1.8.71 2.16.57 2.55.53.39-.04 1.26-.51 1.44-1.01.18-.5.18-.93.13-1.02-.05-.09-.19-.14-.4-.25-.21-.1-1.26-.62-1.45-.69-.19-.07-.34-.1-.48.1-.14.21-.55.69-.68.83-.12.14-.25.16-.46.05-.21-.1-.9-.33-1.71-1.05-.63-.56-1.06-1.26-1.18-1.47-.12-.21-.01-.32.09-.43.09-.09.21-.24.31-.36.1-.12.14-.21.21-.34.07-.14.03-.26-.02-.36-.05-.1-.44-1.11-.62-1.51Z" fill="#fff"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="#1877F2"/><path d="M13.3 20v-6.6h2.2l.35-2.6H13.3V9.15c0-.75.2-1.25 1.3-1.25h1.4V5.6c-.25-.03-1.07-.1-2.03-.1-2 0-3.37 1.22-3.37 3.45v1.85H8.3v2.6h2.3V20Z" fill="#fff"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="#0B0B0F"/><path d="M7 7l10 10M17 7L7 17" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="none"><rect x="2" y="5.5" width="20" height="13" rx="4.2" fill="#FF0000"/><path d="M10.4 9.4v5.2l4.6-2.6Z" fill="#fff"/></svg>',
    other: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="#0073E6"/><path d="M10.2 13.8a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2l-.7.7M13.8 10.2a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l.7-.7" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></svg>',
    direct: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="#5B7A92"/><circle cx="12" cy="12" r="5.2" stroke="#fff" stroke-width="1.5"/><path d="M6.8 12h10.4M12 6.8c1.7 1.6 1.7 8.8 0 10.4M12 6.8c-1.7 1.6-1.7 8.8 0 10.4" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/></svg>',
  };
  const REFRESH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.5-4M4 4v4h4M4 13a8 8 0 0 0 14.5 4M20 20v-4h-4"/></svg>';

  let cache = {}, more = false;
  const link = (f, s) => { const u = mfShareLink(f); return u + (u.includes('?') ? '&' : '?') + 's=' + s; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const icon = (key, size) => { const s = el('span', 'mft-ico'); s.innerHTML = ICON[key] || ICON.other; if (size) s.style.setProperty('--s', size + 'px'); return s; };
  const nice = k => NAMES[k] || (k ? k.charAt(0).toUpperCase() + k.slice(1) : 'Direct');
  const pctOf = (n, d) => d ? Math.min(100, Math.round(n / d * 100)) : 0;

  async function load(id) {
    let rows = [];
    for (let from = 0; from < 50000; from += 1000) {
      const { data, error } = await sarvarcSupabase.from('form_events').select('visitor,event,source,device,country,seconds')
        .eq('form_id', id).order('id').range(from, from + 999);
      if (error) throw error;
      rows = rows.concat(data || []);
      if (!data || data.length < 1000) break;
    }
    return rows;
  }
  const top = (list, key) => {
    const n = {}; list.forEach(r => { const k = r[key]; if (k) n[k] = (n[k] || 0) + 1; });
    return Object.entries(n).sort((a, b) => b[1] - a[1]);
  };
  const country = c => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(String(c).toUpperCase()) || c; } catch (e) { return c; } };

  // One labelled bar: name + count on the first line, a track with a gradient fill under it.
  function bar(label, count, pct, cls, ico) {
    const row = el('div', 'mft-bar' + (cls ? ' ' + cls : ''));
    const head = el('div', 'mft-bar-head');
    const name = el('span', 'mft-bar-name');
    if (ico) name.append(ico);
    name.append(el('span', null, label));
    const val = el('span', 'mft-bar-val'); val.append(el('b', null, count), el('i', null, pct + '%'));
    head.append(name, val);
    const track = el('div', 'mft-track'), fill = el('em');
    fill.style.width = (count > 0 ? Math.max(pct, 4) : 0) + '%';
    track.append(fill); row.append(head, track);
    return row;
  }

  function head(f, box) {
    const h = el('div', 'mft-head');
    h.append(el('span', 'mft-title', 'Form tracker'));
    const b = el('button', 'mft-refresh'); b.type = 'button'; b.title = 'Refresh tracker'; b.innerHTML = REFRESH;
    b.onclick = () => { b.classList.add('mft-spin'); delete cache[f.publishedId]; render(true); };
    h.append(b);
    return h;
  }

  function section(title) { const s = el('div', 'mft-sec'); s.append(el('div', 'mft-sec-title', title)); return s; }

  function draw(box, f, rows, failed) {
    box.textContent = '';
    box.append(head(f, box));
    const opens = rows.filter(r => r.event === 'open');
    const starts = rows.filter(r => r.event === 'start').length;
    const subs = rows.filter(r => r.event === 'submit').length;

    if (failed) {
      const n = el('p', 'mft-note', 'The tracker could not load. Tap refresh to try again.');
      box.append(n);
    } else {
      const hero = el('div', 'mft-hero');
      const num = el('div', 'mft-hero-num'); num.append(el('b', null, String(pctOf(subs, opens.length))), el('small', null, '%'));
      hero.append(num, el('span', 'mft-hero-cap', opens.length ? 'of people who open this form submit it' : 'No opens yet. Copy a tracked link below and share it.'));
      box.append(hero);

      const funnel = section('Funnel');
      funnel.append(bar('Opened', opens.length, opens.length ? 100 : 0), bar('Started', starts, pctOf(starts, opens.length)), bar('Submitted', subs, pctOf(subs, opens.length), 'mft-good'));
      box.append(funnel);

      if (opens.length) {
        const src = section('Where people come from');
        top(opens, 'source').slice(0, 5).forEach(([s, n]) => src.append(bar(nice(s), n, pctOf(n, opens.length), '', icon(ICON[s] ? s : 'other', 18))));
        box.append(src);
      }
    }

    const share = section('Copy a tracked link');
    const grid = el('div', 'mft-share');
    SHARE.forEach(s => {
      const b = el('button', 'mft-chip'); b.type = 'button'; b.title = 'Copy the ' + NAMES[s] + ' link';
      b.append(icon(s, 22), el('span', null, NAMES[s]));
      b.onclick = () => navigator.clipboard.writeText(link(f, s)).then(() => {
        b.classList.add('mft-ok'); setTimeout(() => b.classList.remove('mft-ok'), 1400);
        toast(NAMES[s] + ' link copied', 'success');
      }, () => toast('Could not copy. Link: ' + link(f, s), 'info'));
      grid.append(b);
    });
    share.append(grid, el('p', 'mft-hint', 'Share each link on its own platform to see which one brings people.'));
    box.append(share);

    if (failed || !opens.length) return;
    const t = el('button', 'mft-more', more ? 'Hide details' : 'More details'); t.type = 'button';
    t.onclick = () => { more = !more; draw(box, f, rows); };
    box.append(t);
    if (!more) return;

    const d = section('Details');
    const kv = (k, v) => { const r = el('div', 'mft-kv'); r.append(el('span', null, k), el('b', null, v)); return r; };
    d.append(kv('Different visitors', '~' + new Set(opens.map(r => r.visitor)).size));
    const secs = rows.filter(r => r.event === 'submit' && r.seconds).map(r => r.seconds).sort((a, b) => a - b);
    const mid = secs[Math.floor(secs.length / 2)];
    d.append(kv('Typical time to submit', mid ? Math.floor(mid / 60) + ' min ' + Math.round(mid % 60) + ' sec' : 'Not enough data'));
    const dev = top(opens, 'device');
    if (dev.length) {
      const seg = el('div', 'mft-seg'), legend = el('div', 'mft-legend');
      dev.slice(0, 3).forEach(([k, n], i) => {
        const part = el('i', 'mft-seg-' + i); part.style.flexGrow = n; seg.append(part);
        const l = el('span', null, k + ' ' + pctOf(n, opens.length) + '%'); l.className = 'mft-dot-' + i; legend.append(l);
      });
      d.append(el('div', 'mft-sub', 'Devices'), seg, legend);
    }
    const ctr = top(opens, 'country');
    if (ctr.length) {
      d.append(el('div', 'mft-sub', 'Countries'));
      ctr.slice(0, 3).forEach(([k, n]) => d.append(kv(country(k), pctOf(n, opens.length) + '%')));
    }
    box.append(d);
  }

  async function render(manual) {
    const col = document.getElementById('mfFillAttachCol'), f = mfGetCurrentForm();
    if (!col) return;
    let box = document.getElementById('mfTracker');
    if (!box) {
      box = el('div', 'mft'); box.id = 'mfTracker';
      col.insertBefore(box, col.querySelector('.mf-fill-attach-head'));
    }
    if (!f) { box.style.display = 'none'; return; }
    box.style.display = '';
    if (!f.publishedId) {
      box.dataset.id = '';
      box.textContent = '';
      box.append(head(f, box));
      box.querySelector('.mft-refresh').remove();
      box.append(el('p', 'mft-note', 'Publish this form to track opens, starts and submissions, and to see which platform brings people.'));
      return;
    }
    const id = f.publishedId;
    let hit = cache[id];
    if (!hit || Date.now() - hit.at > 20000) {
      hit = cache[id] = { at: Date.now() };
      hit.promise = load(id);
    }
    if (box.dataset.id !== id) { box.textContent = ''; box.append(head(f, box), el('div', 'mft-skel'), el('div', 'mft-skel')); box.dataset.id = id; }
    try { const rows = await hit.promise; if (box.dataset.id === id) draw(box, f, rows); }
    catch (e) { delete cache[id]; if (box.dataset.id === id) draw(box, f, [], true); }
  }

  // mfRenderResponsesList is private to the Make Forms IIFE, so it calls this hook after drawing the Responses tab.
  window.mfAfterResponsesRender = render;
})();
