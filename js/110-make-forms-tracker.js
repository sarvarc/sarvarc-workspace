// Per-form tracker: a full-width analytics section under the form on the Fill & Responses tab.
// Data: supabase/18-form-tracker.sql (form_events). Drawn by the hook window.mfAfterResponsesRender,
// which js/41-make-forms.js calls every time the Responses tab is drawn.
(function () {
  const NAMES = { instagram: 'Instagram', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', facebook: 'Facebook', x: 'X', youtube: 'YouTube', reddit: 'Reddit', telegram: 'Telegram', search: 'Search', other: 'Other sites', direct: 'Direct or unknown' };

  // Same artwork as the social icons on the published form, plus Facebook, Other and Direct.
  const ICON = {
    instagram: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="#E1306C"/><rect x="7" y="7" width="10" height="10" rx="3.2" fill="none" stroke="#fff" stroke-width="1.7"/><circle cx="12" cy="12" r="2.6" fill="none" stroke="#fff" stroke-width="1.7"/><circle cx="16.6" cy="7.4" r="1.15" fill="#fff"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#0A66C2"/><circle cx="8.1" cy="8.3" r="1.35" fill="#fff"/><rect x="7" y="10.8" width="2.2" height="6.9" rx="0.4" fill="#fff"/><path d="M11.6 10.8h2.1v1.15c.5-.78 1.35-1.35 2.55-1.35 1.95 0 3.15 1.28 3.15 3.7v4.4h-2.2v-4.05c0-1.1-.45-1.85-1.5-1.85-.83 0-1.3.55-1.5 1.1-.08.2-.1.47-.1.75v4.05h-2.2c.03-.7.03-6.2 0-6.9Z" fill="#fff"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#25D366"/><path d="M12 5.3a6.7 6.7 0 0 0-5.7 10.2L5.6 18.4l3-.8A6.7 6.7 0 1 0 12 5.3Z" fill="#fff"/><path d="M12 6.6a5.4 5.4 0 0 0-4.6 8.2l.2.3-.7 2.5 2.6-.7.3.2A5.4 5.4 0 1 0 12 6.6Z" fill="#25D366"/><path d="M9.6 9.1c-.16-.35-.33-.36-.48-.36h-.4c-.14 0-.37.05-.56.27-.19.22-.74.72-.74 1.75 0 1.03.76 2.02.86 2.16.1.14 1.47 2.35 3.63 3.2 1.8.71 2.16.57 2.55.53.39-.04 1.26-.51 1.44-1.01.18-.5.18-.93.13-1.02-.05-.09-.19-.14-.4-.25-.21-.1-1.26-.62-1.45-.69-.19-.07-.34-.1-.48.1-.14.21-.55.69-.68.83-.12.14-.25.16-.46.05-.21-.1-.9-.33-1.71-1.05-.63-.56-1.06-1.26-1.18-1.47-.12-.21-.01-.32.09-.43.09-.09.21-.24.31-.36.1-.12.14-.21.21-.34.07-.14.03-.26-.02-.36-.05-.1-.44-1.11-.62-1.51Z" fill="#fff"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="#1877F2"/><path d="M13.3 20v-6.6h2.2l.35-2.6H13.3V9.15c0-.75.2-1.25 1.3-1.25h1.4V5.6c-.25-.03-1.07-.1-2.03-.1-2 0-3.37 1.22-3.37 3.45v1.85H8.3v2.6h2.3V20Z" fill="#fff"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="#0B0B0F"/><path d="M7 7l10 10M17 7L7 17" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="none"><rect x="2" y="5.5" width="20" height="13" rx="4.2" fill="#FF0000"/><path d="M10.4 9.4v5.2l4.6-2.6Z" fill="#fff"/></svg>',
    reddit: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#FF4500"/><ellipse cx="12" cy="13.8" rx="5.6" ry="3.9" fill="#fff"/><circle cx="9.8" cy="13.2" r="1" fill="#FF4500"/><circle cx="14.2" cy="13.2" r="1" fill="#FF4500"/><path d="M12 10l.8-3.6 2.8.6" stroke="#fff" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16.4" cy="7.2" r="1.2" fill="#fff"/></svg>',
    telegram: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#229ED9"/><path d="M6.4 11.8l10.4-4.1c.5-.2.9.1.8.9l-1.7 8c-.1.6-.5.7-1 .4l-2.6-1.9-1.3 1.2c-.1.1-.3.3-.6.3l.2-2.700 4.9-4.4c.2-.2 0-.3-.3-.1l-6 3.800-2.6-.8c-.6-.2-.6-.6.1-.9z" fill="#fff"/></svg>',
    other: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="#0073E6"/><path d="M10.2 13.8a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2l-.7.7M13.8 10.2a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l.7-.7" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="#34A853"/><circle cx="11" cy="11" r="4.2" stroke="#fff" stroke-width="1.8"/><path d="M14.2 14.2L17.5 17.5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>',
    direct: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="#5B7A92"/><circle cx="12" cy="12" r="5.2" stroke="#fff" stroke-width="1.5"/><path d="M6.8 12h10.4M12 6.8c1.7 1.6 1.7 8.8 0 10.4M12 6.8c-1.7 1.6-1.7 8.8 0 10.4" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/></svg>',
  };
  const REFRESH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.5-4M4 4v4h4M4 13a8 8 0 0 0 14.5 4M20 20v-4h-4"/></svg>';

  let cache = {}, range = '30';
  const DAY = 864e5;
  const link = f => mfShareLink(f);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const icon = (key, size) => { const s = el('span', 'mft-ico'); s.innerHTML = ICON[key] || ICON.other; if (size) s.style.setProperty('--s', size + 'px'); return s; };
  // A source with a dot is a website name: show its own favicon, and keep the globe if that fails.
  const siteIcon = (host, size) => {
    const s = icon('other', size), img = new Image();
    img.alt = ''; img.referrerPolicy = 'no-referrer'; img.style.cssText = 'width:100%;height:100%;border-radius:50%';
    img.onload = () => { s.textContent = ''; s.append(img); };
    img.src = 'https://www.google.com/s2/favicons?sz=64&domain=' + encodeURIComponent(host);
    return s;
  };
  const nice = k => NAMES[k] || (k ? (k.includes('.') ? k : k.charAt(0).toUpperCase() + k.slice(1)) : 'Direct or unknown');
  const pctOf = (n, d) => d ? Math.min(100, Math.round(n / d * 100)) : 0;
  const mid = t => { const x = new Date(t); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const dur = s => s ? (s >= 60 ? Math.floor(s / 60) + 'm ' + Math.round(s % 60) + 's' : Math.round(s) + 's') : 'Not enough data';
  const country = c => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(String(c).toUpperCase()) || c; } catch (e) { return c; } };
  const dayName = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  async function load(id) {
    let rows = [];
    for (let from = 0; from < 50000; from += 1000) {
      const { data, error } = await sarvarcSupabase.from('form_events').select('visitor,event,source,device,country,seconds,created_at')
        .eq('form_id', id).order('id').range(from, from + 999);
      if (error) throw error;
      rows = rows.concat(data || []);
      if (!data || data.length < 1000) break;
    }
    rows.forEach(r => { r.t = Date.parse(r.created_at) || 0; });
    return rows;
  }
  const top = (list, key) => {
    const n = {}; list.forEach(r => { const k = r[key]; if (k) n[k] = (n[k] || 0) + 1; });
    return Object.entries(n).sort((a, b) => b[1] - a[1]);
  };
  function stats(list) {
    const o = list.filter(r => r.event === 'open').length, st = list.filter(r => r.event === 'start').length, su = list.filter(r => r.event === 'submit').length;
    const secs = list.filter(r => r.event === 'submit' && r.seconds).map(r => r.seconds).sort((a, b) => a - b);
    return { o, st, su, conv: pctOf(su, o), startRate: pctOf(st, o), med: secs.length ? secs[Math.floor(secs.length / 2)] : 0 };
  }
  // "+12% vs previous 30 days" pill. Only when there is a previous period to compare with.
  function delta(cur, prev, label, points) {
    const d = el('span', 'mft-delta');
    if (prev == null) return d;
    if (!points && !prev) { if (cur) { d.classList.add('mft-up'); d.textContent = 'New'; } return d; }
    const diff = points ? cur - prev : Math.round((cur - prev) / prev * 100);
    d.classList.add(diff > 0 ? 'mft-up' : diff < 0 ? 'mft-down' : 'mft-flat');
    d.textContent = (diff > 0 ? '▲ ' : diff < 0 ? '▼ ' : '') + Math.abs(diff) + (points ? ' pts' : '%') + ' ' + label;
    return d;
  }
  const card = (title, sub) => {
    const c = el('div', 'mft-card'), h = el('div', 'mft-card-head'); h.append(el('span', 'mft-card-title', title));
    if (sub) h.append(el('span', 'mft-card-sub', sub));
    c.append(h); return c;
  };
  function bar(label, count, pct, cls, ico) {
    const row = el('div', 'mft-bar' + (cls ? ' ' + cls : ''));
    const head = el('div', 'mft-bar-head'), name = el('span', 'mft-bar-name');
    if (ico) name.append(ico);
    name.append(el('span', null, label));
    const val = el('span', 'mft-bar-val'); val.append(el('b', null, count), el('i', null, pct + '%'));
    head.append(name, val);
    const track = el('div', 'mft-track'), fill = el('em');
    fill.style.width = (count > 0 ? Math.max(pct, 3) : 0) + '%';
    track.append(fill); row.append(head, track);
    return row;
  }

  function header(f, box, rows) {
    const h = el('div', 'mft-head'), t = el('div', 'mft-head-text');
    t.append(el('span', 'mft-title', 'Form tracker'), el('span', 'mft-sub', 'Live results from your published link'));
    const tools = el('div', 'mft-tools');
    if (rows) {
      const seg = el('div', 'mft-seg-ctl');
      [['7', '7 days'], ['30', '30 days'], ['all', 'All time']].forEach(([k, n]) => {
        const b = el('button', k === range ? 'on' : '', n); b.type = 'button';
        b.onclick = () => { range = k; draw(box, f, rows); };
        seg.append(b);
      });
      tools.append(seg);
    }
    const copy = el('button', 'mft-copy'); copy.type = 'button';
    const lk = el('span', 'mft-ico'); lk.style.setProperty('--s', '14px');
    lk.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10.2 13.8a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2l-.7.7M13.8 10.2a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l.7-.7"/></svg>';
    copy.append(lk, el('span', null, 'Copy form link'));
    copy.onclick = () => navigator.clipboard.writeText(link(f)).then(() => {
      copy.classList.add('mft-ok'); setTimeout(() => copy.classList.remove('mft-ok'), 1400); toast('Form link copied', 'success');
    }, () => toast('Could not copy. Link: ' + link(f), 'info'));
    tools.append(copy);
    const rf = el('button', 'mft-refresh'); rf.type = 'button'; rf.title = 'Refresh tracker'; rf.innerHTML = REFRESH;
    rf.onclick = () => { rf.classList.add('mft-spin'); delete cache[f.publishedId]; render(); };
    tools.append(rf);
    h.append(t, tools);
    return h;
  }

  function kpis(c, p, rangeLabel) {
    const g = el('div', 'mft-kpis');
    const k = (label, value, sub, cls) => { const d = el('div', 'mft-kpi' + (cls ? ' ' + cls : '')); d.append(el('span', 'mft-kpi-label', label), el('b', 'mft-kpi-val', value)); d.append(sub || el('span', 'mft-delta')); return d; };
    const note = t => el('span', 'mft-kpi-note', t);
    g.append(
      k('Opened', c.o, delta(c.o, p && p.o, 'vs previous ' + rangeLabel)),
      k('Started', c.st, note(c.startRate + '% of opens')),
      k('Submitted', c.su, delta(c.su, p && p.su, 'vs previous ' + rangeLabel)),
      k('Conversion', c.conv + '%', delta(c.conv, p && p.o ? p.conv : null, 'vs previous ' + rangeLabel, true), 'mft-kpi-hero'),
      k('Typical time', dur(c.med), note('to submit')));
    return g;
  }

  function insight(cur) {
    const opens = cur.filter(r => r.event === 'open'), srcs = top(opens, 'source');
    if (!srcs.length) return null;
    const parts = [nice(srcs[0][0]) + ' brings the most people (' + pctOf(srcs[0][1], opens.length) + '% of opens).'];
    const conv = srcs.filter(([s, n]) => n >= 5).map(([s, n]) => [s, pctOf(cur.filter(r => r.event === 'submit' && r.source === s).length, n)]).sort((a, b) => b[1] - a[1]);
    if (conv.length > 1 && conv[0][1] > 0) parts.push(nice(conv[0][0]) + ' converts best at ' + conv[0][1] + '%.');
    const c = stats(cur);
    if (c.o >= 10 && c.startRate < 50) parts.push('Fewer than half of the people who open the form start it.');
    else if (c.st >= 10 && pctOf(c.su, c.st) < 50) parts.push('Many people start the form but do not finish it.');
    const d = el('div', 'mft-insight');
    d.append(el('b', null, 'Insight'), el('span', null, parts.join(' ')));
    return d;
  }

  // Daily bars: opens (blue) with submissions (green) in front. Plain SVG, no library.
  function chart(cur, n) {
    const c = card('Activity', 'Opens and submissions per day');
    const today = mid(Date.now()), opens = new Array(n).fill(0), subs = new Array(n).fill(0);
    cur.forEach(r => {
      const i = n - 1 - Math.round((today - mid(r.t)) / DAY);
      if (i < 0 || i >= n) return;
      if (r.event === 'open') opens[i]++; else if (r.event === 'submit') subs[i]++;
    });
    const peak = Math.max(4, ...opens), W = 640, H = 200, L = 30, B = 24, T = 10, pw = W - L - 6, ph = H - B - T, bw = pw / n;
    let g = '';
    [0, .5, 1].forEach(q => {
      const y = T + ph - ph * q;
      g += '<line x1="' + L + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="mft-grid"/><text x="' + (L - 6) + '" y="' + (y + 3) + '" class="mft-axis" text-anchor="end">' + Math.round(peak * q) + '</text>';
    });
    for (let i = 0; i < n; i++) {
      const x = L + i * bw, day = dayName(today - (n - 1 - i) * DAY);
      const ho = opens[i] / peak * ph, hs = subs[i] / peak * ph;
      g += '<g><title>' + day + ': ' + opens[i] + ' opened, ' + subs[i] + ' submitted</title><rect x="' + x + '" y="' + T + '" width="' + bw + '" height="' + ph + '" fill="transparent"/>';
      if (opens[i]) g += '<rect x="' + (x + bw * .18) + '" y="' + (T + ph - ho) + '" width="' + bw * .64 + '" height="' + ho + '" rx="2" class="mft-b-open"/>';
      if (subs[i]) g += '<rect x="' + (x + bw * .32) + '" y="' + (T + ph - hs) + '" width="' + bw * .36 + '" height="' + hs + '" rx="2" class="mft-b-sub"/>';
      g += '</g>';
    }
    [0, Math.floor((n - 1) / 2), n - 1].forEach((i, k) => {
      g += '<text x="' + (L + i * bw + bw / 2) + '" y="' + (H - 6) + '" class="mft-axis" text-anchor="' + (k === 0 ? 'start' : k === 2 ? 'end' : 'middle') + '">' + dayName(today - (n - 1 - i) * DAY) + '</text>';
    });
    const lg = el('div', 'mft-legend');
    const a = el('span', 'mft-dot-0', 'Opened'), b = el('span', 'mft-dot-g', 'Submitted'); lg.append(a, b);
    const wrap = el('div', 'mft-chart');
    wrap.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Opens and submissions per day"><defs><linearGradient id="mftG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--cyan)"/><stop offset="1" style="stop-color:var(--purple)"/></linearGradient></defs>' + g + '</svg>';
    c.append(lg, wrap);
    return c;
  }

  function funnel(c) {
    const k = card('Funnel', 'Where people drop off');
    const drop = (from, to, text) => { const d = el('div', 'mft-drop'); d.textContent = from ? '−' + (100 - pctOf(to, from)) + '% ' + text : ''; return d; };
    k.append(bar('Opened', c.o, c.o ? 100 : 0), drop(c.o, c.st, 'left before starting'),
      bar('Started', c.st, pctOf(c.st, c.o)), drop(c.st, c.su, 'started but did not submit'),
      bar('Submitted', c.su, pctOf(c.su, c.o), 'mft-good'));
    return k;
  }

  function sources(cur, overall) {
    const k = card('Traffic sources', 'Where visitors come from');
    const opens = cur.filter(r => r.event === 'open');
    const tbl = el('div', 'mft-table');
    ['Source', 'Opened', 'Started', 'Sent', 'Conv.'].forEach((h, i) => tbl.append(el('span', 'mft-th' + (i ? ' mft-num' : ''), h)));
    top(opens, 'source').slice(0, 8).forEach(([s, n]) => {
      const st = cur.filter(r => r.event === 'start' && r.source === s).length, su = cur.filter(r => r.event === 'submit' && r.source === s).length, cv = pctOf(su, n);
      const name = el('span', 'mft-src'); name.append(s.includes('.') ? siteIcon(s, 22) : icon(ICON[s] ? s : 'other', 22));
      const t = el('span', 'mft-src-t'), tr = el('div', 'mft-track'), fl = el('em'); fl.style.width = Math.max(pctOf(n, opens.length), 3) + '%'; tr.append(fl);
      t.append(el('span', null, nice(s)), tr); name.append(t);
      const chip = el('span', 'mft-conv' + (cv >= overall.conv && cv > 0 ? ' mft-conv-up' : ''), cv + '%');
      tbl.append(name, el('span', 'mft-num', n), el('span', 'mft-num', st), el('span', 'mft-num', su), chip);
    });
    k.append(tbl);
    return k;
  }

  function audience(cur) {
    const k = card('Audience', 'Devices and countries');
    const opens = cur.filter(r => r.event === 'open'), dev = top(opens, 'device'), total = opens.length;
    if (dev.length) {
      const row = el('div', 'mft-dev'), R = 38, C = 2 * Math.PI * R, cols = ['url(#mftG2)', '#8B5CF6', '#5B7A92'];
      let off = 0, arcs = '';
      dev.slice(0, 3).forEach(([, n], i) => { const len = n / total * C; arcs += '<circle cx="50" cy="50" r="' + R + '" fill="none" stroke="' + cols[i] + '" stroke-width="12" stroke-dasharray="' + Math.max(len - 1.5, 0) + ' ' + C + '" stroke-dashoffset="' + -off + '" transform="rotate(-90 50 50)"/>'; off += len; });
      const d = el('div', 'mft-donut');
      d.innerHTML = '<svg viewBox="0 0 100 100"><defs><linearGradient id="mftG2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--cyan)"/><stop offset="1" style="stop-color:var(--purple)"/></linearGradient></defs><circle cx="50" cy="50" r="' + R + '" fill="none" class="mft-ring" stroke-width="12"/>' + arcs + '</svg>';
      d.append(el('b', null, total), el('small', null, 'opens'));
      const lg = el('div', 'mft-dev-list');
      dev.slice(0, 3).forEach(([name, n], i) => { const l = el('div', 'mft-dev-row'); const dot = el('i'); dot.className = 'mft-seg-' + i; l.append(dot, el('span', null, name), el('b', null, pctOf(n, total) + '%')); lg.append(l); });
      row.append(d, lg); k.append(row);
    }
    const ctr = top(opens, 'country');
    if (ctr.length) {
      k.append(el('div', 'mft-subhead', 'Top countries'));
      ctr.slice(0, 5).forEach(([c, n]) => k.append(bar(country(c), n, pctOf(n, total))));
    }
    k.append(el('p', 'mft-foot', 'About ' + new Set(opens.map(r => r.visitor)).size + ' different visitors. Country and device are read from the visit; no names or IP addresses are stored.'));
    return k;
  }

  function draw(box, f, rows, failed) {
    box.textContent = '';
    box.append(header(f, box, failed ? null : rows));
    if (failed) { box.append(el('p', 'mft-note', 'The tracker could not load. Tap refresh to try again.')); return; }
    const now = Date.now(), days = range === 'all' ? 0 : Number(range), span = days * DAY;
    const cur = range === 'all' ? rows : rows.filter(r => now - r.t <= span);
    const prevRows = range === 'all' ? null : rows.filter(r => now - r.t > span && now - r.t <= 2 * span);
    const c = stats(cur), p = prevRows ? stats(prevRows) : null;
    box.append(kpis(c, p, days + ' days'));
    if (!c.o) {
      const e = el('div', 'mft-empty');
      e.append(el('b', null, range === 'all' ? 'No visits yet' : 'No visits in this period'), el('span', null, 'Share your form link anywhere. Every platform is tracked with that one link, and results appear here within seconds.'));
      box.append(e); return;
    }
    const ins = insight(cur); if (ins) box.append(ins);
    let n = days;
    if (!n) { const first = Math.min(...cur.map(r => r.t)); n = Math.min(60, Math.max(14, Math.round((mid(now) - mid(first)) / DAY) + 1)); }
    const r1 = el('div', 'mft-grid2'); r1.append(chart(cur, n), funnel(c)); box.append(r1);
    const r2 = el('div', 'mft-grid2'); r2.append(sources(cur, c), audience(cur)); box.append(r2);
  }

  async function render() {
    const slot = document.getElementById('mfFillPreviewSlot'), f = mfGetCurrentForm();
    if (!slot) return;
    let box = document.getElementById('mfTracker');
    if (!box) { box = el('div', 'mft'); box.id = 'mfTracker'; slot.append(box); }
    else if (box.parentNode !== slot) slot.append(box);
    if (!f) { box.style.display = 'none'; return; }
    box.style.display = '';
    if (!f.publishedId) {
      box.dataset.id = ''; box.textContent = '';
      const h = header(f, box, null); h.querySelector('.mft-copy').remove(); h.querySelector('.mft-refresh').remove();
      box.append(h, el('p', 'mft-note', 'Publish this form to track opens, starts and submissions, and to see which platforms bring people.'));
      return;
    }
    const id = f.publishedId;
    let hit = cache[id];
    if (!hit || Date.now() - hit.at > 20000) { hit = cache[id] = { at: Date.now() }; hit.promise = load(id); }
    if (box.dataset.id !== id) { box.textContent = ''; box.append(header(f, box, null), el('div', 'mft-skel'), el('div', 'mft-skel mft-skel-tall')); box.dataset.id = id; }
    try { const rows = await hit.promise; if (box.dataset.id === id) draw(box, f, rows); }
    catch (e) { delete cache[id]; if (box.dataset.id === id) draw(box, f, [], true); }
  }

  // mfRenderResponsesList is private to the Make Forms IIFE, so it calls this hook after drawing the Responses tab.
  window.mfAfterResponsesRender = render;
})();
