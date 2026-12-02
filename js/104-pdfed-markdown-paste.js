// 104 - Pasted text keeps its bold (PDF Editor)
// When text is copied from a chat, a notes app or a web page as plain text, bold words arrive wrapped in
// asterisks, like *Prayag* or **Prayag**. Before this file the editor pasted those asterisks as they were.
// Now *word*, **word** and __word__ become real bold and the markers are removed.
// Nothing else is touched: 2*3*4, a lone * and "* bullet" lines stay exactly as pasted.

// Finds bold markers in one piece of already-escaped text and swaps them for <b>...</b>.
// Rules that keep it safe: the marker must hug the words (no space just inside), it must not sit
// in the middle of a word or number, and it must stay on one line.
function pdfedMdBoldHtml(escaped) {
  return String(escaped)
    .replace(/(?<![\w*\\])\*\*(?=\S)([^\n*]+?)(?<=\S)\*\*(?![\w*])/g, '<b>$1</b>')
    .replace(/(?<![\w_\\])__(?=\S)([^\n_]+?)(?<=\S)__(?![\w_])/g, '<b>$1</b>')
    .replace(/(?<![\w*\\])\*(?=[^\s*])([^\n*]+?)(?<=[^\s*])\*(?![\w*])/g, '<b>$1</b>');
}

// True when the text holds at least one bold marker pair that would be turned into bold.
function pdfedMdHasBold(text) {
  const s = String(text == null ? '' : text);
  if (s.indexOf('*') < 0 && s.indexOf('__') < 0) return false;
  return /<b>/.test(pdfedMdBoldHtml(s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')));
}

// Plain text -> safe HTML for a text box: escapes < > &, makes bold, keeps line breaks as <br>.
function pdfedMdToHtml(text) {
  const esc = String(text == null ? '' : text)
    .replace(/\r\n?/g, '\n')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc.split('\n').map(pdfedMdBoldHtml).join('<br>');
}

// One line only (used inside list items): safe HTML with bold, no <br>.
function pdfedMdInlineHtml(line) {
  const esc = String(line == null ? '' : line)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return pdfedMdBoldHtml(esc);
}

// Plain text with the bold markers removed (this is what item.text keeps).
function pdfedMdStrip(text) {
  return String(text == null ? '' : text)
    .replace(/(?<![\w*\\])\*\*(?=\S)([^\n*]+?)(?<=\S)\*\*(?![\w*])/g, '$1')
    .replace(/(?<![\w_\\])__(?=\S)([^\n_]+?)(?<=\S)__(?![\w_])/g, '$1')
    .replace(/(?<![\w*\\])\*(?=[^\s*])([^\n*]+?)(?<=[^\s*])\*(?![\w*])/g, '$1');
}

// Gives a freshly built text item real bold from its markers (item.text loses the asterisks,
// item.html carries the <b> tags). Items without markers are left exactly as they were.
function pdfedMdApplyToItem(item) {
  if (!item || !pdfedMdHasBold(item.text)) return item;
  item.html = pdfedMdToHtml(item.text);
  item.text = pdfedMdStrip(item.text);
  return item;
}
