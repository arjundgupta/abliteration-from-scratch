// Edit mode, in the page (served by build/edit-server.mjs). Click any text and type; it saves by itself.
//   text      paragraphs, headings, list items, notes, the title, byline and section titles are edited in place
//   atoms     maths, footnotes and values filled from data keep their markdown; click one to edit the block's source
//   source    tables, code blocks and display maths open as markdown; click away to save, Esc to cancel
// Each save sends the block's old and new markdown to the server, which rewrites that text in content/*.md.

const style = document.createElement('style');
style.textContent = `
[data-ed][contenteditable] { outline: none; border-radius: 3px; cursor: text; }
[data-ed][contenteditable]:hover { background: rgba(0,0,0,.03); }
[data-ed][contenteditable]:focus { background: rgba(255,214,90,.16); }
p[data-ed]:empty { min-height: 1.5em; }
.md-atom, .ed-raw { cursor: pointer; }
.md-atom:hover, .ed-raw:hover { outline: 1px dashed #b9b5b0; outline-offset: 3px; border-radius: 3px; }
.ed-hidden { display: none !important; }
.ed-source { margin: 8px 0 16px; padding: 10px 12px; border: 1px solid #e2d48a; border-radius: 6px; background: #fffbe6; font: 13px/1.6 var(--mono, monospace); white-space: pre-wrap; overflow-wrap: anywhere; outline: none; color: #1a1a1a; }
.ed-bad { outline: 2px solid #b3261e !important; outline-offset: 3px; }
.ed-pill { position: fixed; left: 16px; bottom: 16px; z-index: 9999; max-width: 60vw; padding: 6px 11px; border-radius: 99px; background: #1a1a1a; color: #fff; font: 12px/1.4 var(--mono, monospace); opacity: .9; }
.ed-pill.bad { background: #b3261e; border-radius: 8px; }
`;
document.head.append(style);
const pill = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'ed-pill', textContent: 'Edit mode' }));
const say = (text, bad = false) => { pill.textContent = text; pill.classList.toggle('bad', bad); };

// ---------------------------------------------------------------- the page's HTML back to markdown
const inner = (n) => [...n.childNodes].map(md).join('');
function md(n) {
  if (n.nodeType === 3) return n.nodeValue.replace(/ /g, ' ');
  if (n.nodeType !== 1) return '';
  if (n.dataset.md != null) return n.dataset.md;
  const t = inner(n);
  if (!t) return '';
  switch (n.tagName) {
    case 'STRONG': case 'B': return `**${t}**`;
    case 'EM': case 'I': return `*${t}*`;
    case 'CODE': return '`' + t + '`';
    case 'A': return `[${t}](${n.getAttribute('href')})`;
    case 'SPAN': return n.classList.contains('tm') ? `[${t}](part:${n.dataset.part})` : t;
  }
  return t;
}
function textOf(el) {
  if (el.dataset.ed === 'chapter') return el.textContent.trim().replace(/"/g, "'");
  if (el.dataset.ed === 'byline') return el.children.length ? [...el.children].map((c) => c.textContent.trim()).filter(Boolean).join(' · ') : el.textContent.trim();
  return inner(el).trim();
}
// (a section title sits inside quotes on its @chapter line)
const wrap = (el, t) => (el.dataset.ed === 'chapter' ? `"${t}"` : t);

// ---------------------------------------------------------------- which blocks can be typed in
// A block is typed in directly only if its HTML turns back into exactly its markdown; any other opens as source.
function arm(root) {
  for (const el of root.querySelectorAll('[data-ed]')) {
    if (el._md !== undefined) continue;
    el._md = el.dataset.md;
    el._wys = el.dataset.ed !== 'src' && textOf(el) === el._md;
    if (el._wys) {
      el.contentEditable = 'true';
      for (const m of el.querySelectorAll('.tm[tabindex]')) m.removeAttribute('tabindex');
    } else el.classList.add('ed-raw');
  }
}
arm(document);

// ---------------------------------------------------------------- saving
let chain = Promise.resolve();
const queued = (fn) => (chain = chain.then(fn, fn));
const relayout = () => dispatchEvent(new Event('resize'));

async function post(el, old, neu) {
  say('Saving…');
  let r;
  try {
    r = await (await fetch('/__save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ file: el.dataset.file, line: +el.dataset.line, old, new: neu }) })).json();
  } catch { r = { ok: false, error: 'The edit server is not running (npm run edit).' }; }
  el.classList.toggle('ed-bad', !r.ok);
  if (!r.ok) { say(`Not saved: ${r.error}`, true); return r; }
  // blocks further down the same file move with it
  for (const o of document.querySelectorAll(`[data-ed][data-file="${el.dataset.file}"]`)) {
    if (o !== el && +o.dataset.line > +el.dataset.line) o.dataset.line = +o.dataset.line + r.delta;
  }
  say('Saved');
  return r;
}

async function saveNow(el) {
  clearTimeout(el._timer);
  if (!el.isConnected) return;
  const cur = textOf(el);
  if (el._md == null) {
    // a paragraph made with Enter: it goes into the file after the paragraph it was split from
    if (!cur) return;
    let a = el._after;
    while (a && a._md == null) a = a._after;
    if (!a?.isConnected) return say('Not saved: reload the page, then add the paragraph again.', true);
    const r = await post(a, wrap(a, a._md), wrap(a, a._md) + '\n\n' + cur);
    if (!r.ok) return el.classList.add('ed-bad');
    el._md = cur;
    el.dataset.line = +a.dataset.line + a._md.split('\n').length + 1;
    return;
  }
  if (cur === el._md) return;
  if (!cur) {
    if (document.activeElement === el) return;  // still being typed in
    if (el.tagName !== 'P' || el.dataset.ed !== 'p') return say('This can\'t be empty; the old text is kept.', true);
    if ((await post(el, el._md, '')).ok) { el.remove(); relayout(); }
    return;
  }
  if ((await post(el, wrap(el, el._md), wrap(el, cur))).ok) el._md = cur;
}
const save = (el) => queued(() => saveNow(el));
const saveSoon = (el) => { clearTimeout(el._timer); say('…'); el._timer = setTimeout(() => save(el), 700); };

// ---------------------------------------------------------------- source view
async function openSource(el) {
  if (el._box) return el._box.focus();
  if (el._wys) await save(el);
  if (el._md == null) return;
  const box = Object.assign(document.createElement('div'), { className: 'ed-source', textContent: el._md });
  box.contentEditable = 'plaintext-only';
  box._for = el;
  el._box = box;
  el.classList.add('ed-hidden');
  el.after(box);
  box.focus();
}
async function closeSource(box, keep) {
  const el = box._for;
  if (!el || box._closing) return;
  const text = box.innerText.replace(/\n+$/, '');
  const neu = el.dataset.ed === 'src' ? text : text.trim();
  const done = () => { el._box = null; box._for = null; box.remove(); el.classList.remove('ed-hidden'); };
  if (!keep || neu === el._md) return done();
  if (!neu && !(el.dataset.ed === 'src' || el.tagName === 'P')) { say('This can\'t be empty.', true); return; }
  box._closing = true;
  const r = await queued(() => post(el, wrap(el, el._md), neu && wrap(el, neu)));
  box._closing = false;
  if (!r.ok) return;  // the box stays open with the text, to fix and try again
  // show the rebuilt passage
  const psg = el.closest('.psg');
  const doc = new DOMParser().parseFromString(await (await fetch(location.pathname, { cache: 'no-store' })).text(), 'text/html');
  const fresh = psg && doc.getElementById(psg.id);
  if (!fresh) return location.reload();
  psg.innerHTML = fresh.innerHTML;
  arm(psg);
  relayout();
}

// ---------------------------------------------------------------- typing
const block = (t) => t?.closest?.('[data-ed]');
const typed = (t) => { const el = block(t); return el?._wys && el.isContentEditable ? el : null; };

document.addEventListener('input', (e) => { const el = typed(e.target); if (el) saveSoon(el); });
document.addEventListener('focusout', (e) => {
  if (e.target.classList?.contains('ed-source')) return void closeSource(e.target, true);
  const el = typed(e.target);
  if (!el) return;
  if (el._md == null && !textOf(el)) return el.remove();  // an empty new paragraph
  save(el);
});
document.addEventListener('paste', (e) => {
  if (!typed(e.target)) return;
  e.preventDefault();
  document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' '));
});
document.addEventListener('drop', (e) => { if (typed(e.target)) e.preventDefault(); });
document.addEventListener('click', (e) => {
  const el = block(e.target);
  if (!el || el._box) return;
  if (!el._wys || e.target.closest('.md-atom')) { e.preventDefault(); e.stopPropagation(); openSource(el); }
}, true);

const caretAtStart = (el) => {
  const s = getSelection();
  if (!s.isCollapsed || !el.contains(s.anchorNode)) return false;
  const r = document.createRange();
  r.selectNodeContents(el);
  r.setEnd(s.anchorNode, s.anchorOffset);
  return r.cloneContents().childNodes.length === 0 || (!r.toString() && !r.cloneContents().querySelector('.md-atom'));
};
const splittable = (el) => el.tagName === 'P' && el.dataset.ed === 'p' && !el.classList.contains('src-note');

function split(el) {
  const r = getSelection().getRangeAt(0);
  r.deleteContents();
  const tail = document.createRange();
  tail.selectNodeContents(el);
  tail.setStart(r.endContainer, r.endOffset);
  const p = el.cloneNode(false);
  p.removeAttribute('data-md');
  p.append(tail.extractContents());
  Object.assign(p, { _md: null, _wys: true, _after: el });
  el.after(p);
  p.focus();
  getSelection().collapse(p, 0);
  save(el);
  save(p);
  relayout();
}

async function merge(el, prev) {
  await save(el);
  await save(prev);
  if (prev._md == null || !el.isConnected) return;
  if (el._md != null) {
    const r = await queued(() => post(prev, prev._md + '\n\n' + el._md, prev._md + el._md));
    if (!r.ok) return;
    prev._md += el._md;
  }
  const at = prev.childNodes.length;
  prev.append(...el.childNodes);
  el.remove();
  prev.focus();
  getSelection().collapse(prev, at);
  save(prev);  // (the join can differ from the file by a space)
  relayout();
}

document.addEventListener('keydown', (e) => {
  if (e.target.classList?.contains('ed-source')) {
    if (e.key === 'Escape') { e.stopPropagation(); closeSource(e.target, false); }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.target.blur(); }
    return;
  }
  const el = typed(e.target);
  if (!el) return;
  if (e.key === 'Escape') return el.blur();
  if (e.key === 'Enter') {
    e.preventDefault();
    if (!e.shiftKey && splittable(el)) split(el);
    return;
  }
  if (e.key === 'Backspace' && splittable(el) && caretAtStart(el)) {
    const prev = el.previousElementSibling;
    if (prev?._wys && splittable(prev) && prev.dataset.file === el.dataset.file) { e.preventDefault(); merge(el, prev); }
  }
}, true);

addEventListener('beforeunload', (e) => { if (pill.textContent === '…' || pill.textContent === 'Saving…') e.preventDefault(); });
