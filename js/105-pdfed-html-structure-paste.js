// 105 - Paste keeps real tables, headings and lists (PDF Editor)
// Why: when a report is copied from ChatGPT, a web page, Word or Google Docs, the clipboard carries TWO versions of it.
// The plain-text version has lost the structure (ChatGPT puts every table cell on its own line). The HTML version still
// knows exactly what is a heading, a list and a table. Before this file the editor only read the plain-text version, so
// a table pasted as a flat list of lines. Now the HTML version is read first, in order, and handed to the same
// "organised paste" (js/72) that already builds headings, paragraphs, lists and real tables.
//
// Output has the same shape as pdfedSmartSegmentText (js/72):
//   {kind:'heading', text, level:'title'|'section'|'sub', colon}, {kind:'paragraph', text},
//   {kind:'list', lines}, {kind:'table', rows, headerRow}
// Returns null when the HTML has nothing worth reading (no real table and no heading tags), so the old plain-text
// path keeps working exactly as before for everything else.

const PDFED_HTMLP_SKIP_RE = /^(script|style|meta|link|title|head|noscript|template|svg|canvas|iframe|button|input|select|textarea|img|picture|video|audio|hr)$/i;
const PDFED_HTMLP_INLINE_RE = /^(span|a|b|strong|i|em|u|s|strike|del|ins|mark|small|sub|sup|code|kbd|abbr|cite|font|label|time|q|bdi|bdo|wbr|br)$/i;

// Text of an inline run. Bold (<b>, <strong>, or an inline font-weight) becomes **marker** so js/104 turns it into real bold.
function pdfedHtmlpInline(node, inBold, allowBold) {
  if (node.nodeType === 3) return String(node.nodeValue || '').replace(/[\u00a0\u200b]/g, ' ').replace(/\s+/g, ' ');
  if (node.nodeType !== 1) return '';
  const tag = node.tagName.toLowerCase();
  if (PDFED_HTMLP_SKIP_RE.test(tag)) return '';
  if (tag === 'br') return '\n';
  const style = (node.getAttribute && node.getAttribute('style')) || '';
  const isBold = allowBold && !inBold && (/^(b|strong)$/.test(tag) || /font-weight\s*:\s*(bold|[6-9]00)/i.test(style));
  const inner = Array.from(node.childNodes).map(c => pdfedHtmlpInline(c, inBold || isBold, allowBold)).join('');
  if (!isBold) return inner;
  const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!m[2] || m[2].indexOf('*') !== -1 || m[2].indexOf('\n') !== -1) return inner;
  return m[1] + '**' + m[2] + '**' + m[3];
}

function pdfedHtmlpTidy(raw) {
  return String(raw).replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
}

// Does this table have a header row of its own? (<thead>, or a first row made of <th>)
function pdfedHtmlpTableHasHeader(table) {
  if (table.querySelector('thead')) return true;
  const tr = table.querySelector('tr');
  if (!tr) return false;
  const cells = Array.from(tr.children).filter(c => c.tagName === 'TH' || c.tagName === 'TD');
  return cells.length > 0 && cells.every(c => c.tagName === 'TH');
}

// Same guess the text engine makes: first row has no figures while the rows below do.
function pdfedHtmlpGuessHeader(rows) {
  if (!rows || rows.length < 2) return false;
  const isNum = (typeof daCellLooksNumeric === 'function') ? daCellLooksNumeric : (c => /\d/.test(c));
  const headFig = rows[0].slice(1).some(c => isNum(c));
  const bodyFig = rows.slice(1).some(r => r.slice(1).some(c => isNum(c)));
  return !headFig && bodyFig;
}

function pdfedHtmlToSegments(html) {
  if (!html || typeof DOMParser === 'undefined') return null;
  let doc;
  try { doc = new DOMParser().parseFromString(String(html), 'text/html'); } catch (e) { return null; }
  const root = doc && doc.body;
  if (!root) return null;
  const hasHeadTags = !!root.querySelector('h1,h2,h3,h4,h5,h6');
  const hasTable = !!root.querySelector('table');
  if (!hasHeadTags && !hasTable) return null;

  const segs = [];
  const clean = (typeof pdfedSmartCleanHeading === 'function') ? pdfedSmartCleanHeading : (t => t.trim().replace(/:$/, '').trim());

  const addParagraph = raw => {
    const text = pdfedHtmlpTidy(raw);
    if (!text) return;
    // A short line that is bold from start to end ("Achievement Percentage:") is a sub-heading.
    const b = text.match(/^\*\*([^*\n]{1,70})\*\*$/);
    if (b && !/[.!?]$/.test(b[1].trim())) {
      segs.push({ kind: 'heading', text: clean(b[1]), colon: /:$/.test(b[1].trim()), level: 'sub' });
      return;
    }
    // Word and Google Docs often have no <h1>..<h6>. Then fall back to the same test the plain-text engine uses
    // (ALL CAPS line, "3. Numbered title"), but never the "ends with a colon" rule, a <p> that ends with a colon is a lead-in.
    if (!hasHeadTags && text.indexOf('\n') === -1 && typeof pdfedSmartIsStrongHeading === 'function' &&
        pdfedSmartIsStrongHeading(text) && !/:$/.test(text)) {
      segs.push({ kind: 'heading', text: clean(text), colon: false, level: 'section' });
      return;
    }
    segs.push({ kind: 'paragraph', text });
  };

  const addList = el => {
    const items = [];
    const collect = (listEl, level) => {
      const ordered = listEl.tagName.toLowerCase() === 'ol';
      Array.from(listEl.children).forEach(li => {
        if (li.tagName.toLowerCase() !== 'li') return;
        // the item's own text, without the text of any list nested inside it
        const own = Array.from(li.childNodes)
          .filter(c => !(c.nodeType === 1 && /^(ul|ol)$/i.test(c.tagName)))
          .map(c => pdfedHtmlpInline(c, false, true)).join('');
        const t = pdfedHtmlpTidy(own).replace(/\n/g, ' ');
        if (t) items.push({ text: t, level: Math.min(3, level), ordered, label: null });
        Array.from(li.children).filter(c => /^(ul|ol)$/i.test(c.tagName)).forEach(sub => collect(sub, level + 1));
      });
    };
    collect(el, 0);
    if (items.length >= 2) segs.push({ kind: 'list', lines: items.map(i => i.text), items });
    else if (items.length === 1) addParagraph(items[0].text);
  };

  const addTable = el => {
    let rows = null;
    try { rows = (typeof pdfedParseHtmlTableClipboard === 'function') ? pdfedParseHtmlTableClipboard(el.outerHTML) : null; } catch (e) { rows = null; }
    if (rows && rows.length && rows.some(r => r.length > 1)) {
      const headerRow = pdfedHtmlpTableHasHeader(el) || pdfedHtmlpGuessHeader(rows);
      segs.push({ kind: 'table', rows, headerRow });
      return true;
    }
    return false; // a layout table (Word, Docs, web pages): read its cells as ordinary content instead
  };

  const walk = el => {
    let inline = [];
    const flush = () => { if (inline.length) { addParagraph(inline.join('')); inline = []; } };
    Array.from(el.childNodes).forEach(n => {
      if (n.nodeType === 3) { inline.push(pdfedHtmlpInline(n, false, true)); return; }
      if (n.nodeType !== 1) return;
      const tag = n.tagName.toLowerCase();
      if (PDFED_HTMLP_SKIP_RE.test(tag)) return;
      if (PDFED_HTMLP_INLINE_RE.test(tag)) { inline.push(pdfedHtmlpInline(n, false, true)); return; }
      flush();
      if (/^h[1-6]$/.test(tag)) {
        const text = pdfedHtmlpTidy(pdfedHtmlpInline(n, false, false)).replace(/\n/g, ' ');
        if (text) {
          const n6 = parseInt(tag.charAt(1), 10);
          segs.push({ kind: 'heading', text: clean(text), colon: /:$/.test(text), level: n6 === 1 ? 'title' : (n6 === 2 ? 'section' : 'sub') });
        }
      } else if (tag === 'ul' || tag === 'ol') {
        addList(n);
      } else if (tag === 'table') {
        if (!addTable(n)) walk(n);
      } else if (tag === 'pre') {
        const t = String(n.textContent || '').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').trim();
        if (t) segs.push({ kind: 'paragraph', text: t });
      } else {
        walk(n); // p, div, section, blockquote, tbody, tr, td ... : read what is inside
      }
    });
    flush();
  };
  walk(root);

  if (!segs.length) return null;
  // The tag decides the heading size (h1 title, h2 section, h3 and below sub). A paste that starts mid-report is
  // therefore never forced to begin with a title.
  return segs;
}
