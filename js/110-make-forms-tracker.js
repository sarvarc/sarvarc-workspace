// Per-form tracker, shown at the top of the Responses tab. Data: supabase/18-form-tracker.sql.
(function () {
  const NAMES = { instagram: 'Instagram', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', facebook: 'Facebook', other: 'Other', direct: 'Direct or unknown' };
  let cache = {}, more = false;
  const link = (f, s) => { const u = mfShareLink(f); return u + (u.includes('?') ? '&' : '?') + 's=' + s; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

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

  function draw(box, f, rows, failed) {
    box.textContent = '';
    const opens = rows.filter(r => r.event === 'open');
    if (failed) box.append(el('p', 'mft-note', 'Tracker could not load. Press Refresh to try again.'));
    else if (!opens.length) box.append(el('p', 'mft-note', 'No opens yet. Share a link below to start tracking.'));
    else {
      const grid = el('div', 'mft-nums');
      [['Opened', 'open'], ['Started', 'start'], ['Submitted', 'submit']].forEach(([label, ev]) => {
        const c = el('div'); c.append(el('span', null, label), el('b', null, rows.filter(r => r.event === ev).length)); grid.append(c);
      });
      const src = top(opens, 'source');
      box.append(grid, el('p', 'mft-note', (NAMES[src[0][0]] || src[0][0]) + ' brings the most people.'));
      src.slice(0, 5).forEach(([s, n]) => {
        const row = el('div', 'mft-row'), bar = el('i'), fill = el('em');
        fill.style.width = Math.round(n / opens.length * 100) + '%'; bar.append(fill);
        row.append(el('span', null, NAMES[s] || s), bar, el('span', null, n)); box.append(row);
      });
    }
    const share = el('div', 'mft-share'); share.append(el('span', null, 'Copy link for'));
    ['instagram', 'whatsapp', 'linkedin', 'facebook', 'other'].forEach(s => {
      const b = el('button', null, NAMES[s]); b.type = 'button';
      b.onclick = () => navigator.clipboard.writeText(link(f, s))
        .then(() => toast(NAMES[s] + ' link copied', 'success'), () => toast('Could not copy. Link: ' + link(f, s), 'info'));
      share.append(b);
    });
    box.append(share);
    if (!opens.length) return;
    const t = el('button', 'mft-more', more ? 'Hide details' : 'More details'); t.type = 'button';
    t.onclick = () => { more = !more; draw(box, f, rows); };
    box.append(t);
    if (!more) return;
    const secs = rows.filter(r => r.event === 'submit' && r.seconds).map(r => r.seconds).sort((a, b) => a - b);
    const mid = secs[Math.floor(secs.length / 2)];
    const pct = list => list.slice(0, 3).map(([k, n]) => k + ' ' + Math.round(n / opens.length * 100) + '%').join(', ');
    ['Different visitors: about ' + new Set(opens.map(r => r.visitor)).size,
      'Devices: ' + pct(top(opens, 'device')),
      'Countries: ' + (pct(top(opens, 'country')) || 'unknown'),
      'Typical time to submit: ' + (mid ? Math.floor(mid / 60) + ' min ' + (mid % 60) + ' sec' : 'not enough data')]
      .forEach(x => box.append(el('p', 'mft-note', x)));
  }

  async function render() {
    const anchor = document.getElementById('mfRespStats'), f = mfGetCurrentForm();
    if (!anchor) return;
    let box = document.getElementById('mfTracker');
    if (!box) { box = el('div', 'mft'); box.id = 'mfTracker'; anchor.before(box); }
    if (!f || !f.publishedId) { box.style.display = 'none'; return; }
    box.style.display = '';
    const id = f.publishedId;
    let hit = cache[id];
    if (!hit || Date.now() - hit.at > 20000) {
      hit = cache[id] = { at: Date.now() };
      hit.promise = load(id);
    }
    if (box.dataset.id !== id) { box.textContent = 'Loading tracker…'; box.dataset.id = id; }
    try { const rows = await hit.promise; if (box.dataset.id === id) draw(box, f, rows); }
    catch (e) { delete cache[id]; if (box.dataset.id === id) draw(box, f, [], true); }
  }

  const original = window.mfRenderResponsesList;
  window.mfRenderResponsesList = function () { const out = original.apply(this, arguments); render(); return out; };
})();
