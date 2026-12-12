// Code excerpts and "How Heretic does it" notes, resolved from real source files at build time.
//
//   @@code  <path>::<selector> | <optional title>
//   @@note  <repo>:<path>::<selector> | <markdown text>
//
// <path> for @@code is relative to the project root (code/..., site/...).
// <repo> is heretic (p-e-w/heretic at v2.1.0) or optuna (optuna/optuna at v5.0.0).
// <selector>:  def:Name | def:Class.method   a Python def/class block (decorators included)
//              at:<literal>[+N]              the line containing <literal>, then N more lines
//                                            (no +N: the indented block that starts there)
//              L10-L24                        a line range
//              (empty)                        the whole file
// Upstream line numbers are cached in data/refs-cache.json so the site builds without the upstream checkouts.
import fs from 'node:fs';
import path from 'node:path';

export const REPO_URL = 'https://github.com/arjundgupta/multi-objective-tree-structured-parzen-estimation-for-abliteration';

const UPSTREAM = {
  heretic: { root: '/tmp/abl-research/heretic-src', url: 'https://github.com/p-e-w/heretic/blob/4f89482c0d63f2552a582215939910f9f45a3e5f', label: 'How Heretic does it' },  // v2.1.0
  optuna: { root: '/tmp/abl-research/optuna5', url: 'https://github.com/optuna/optuna/blob/01ddd17ab9f36c3d2817aed9afe376e1cb047d35', label: 'How Optuna does it' },  // v5.0.0
};
const MAX_LINES = 18;

const indentOf = (l) => l.match(/^\s*/)[0].length;

function blockFrom(lines, start) {
  // the line at `start` plus every following line indented deeper (blank lines allowed inside)
  const base = indentOf(lines[start]);
  let end = start;
  for (let i = start + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    if (indentOf(lines[i]) <= base && !/^\s*[)\]}]/.test(lines[i])) break;
    end = i;
  }
  return [start, end];
}

export function select(text, selector, file) {
  const lines = text.replace(/\n$/, '').split('\n');
  if (!selector) return [0, lines.length - 1, lines];
  let m;
  if ((m = selector.match(/^L(\d+)-L(\d+)$/))) return [+m[1] - 1, +m[2] - 1, lines];
  if ((m = selector.match(/^def:(.+)$/))) {
    const parts = m[1].split('.');
    let from = 0, idx = -1;
    for (const name of parts) {
      const re = new RegExp(`^\\s*(async\\s+def|def|class)\\s+${name.replace(/[$]/g, '\\$')}\\b`);
      idx = lines.findIndex((l, i) => i >= from && re.test(l));
      if (idx < 0) throw new Error(`${file}: no def/class ${name}`);
      from = idx + 1;
    }
    let s = idx;
    while (s > 0 && /^\s*@/.test(lines[s - 1])) s--;
    const [, e] = blockFrom(lines, idx);
    return [s, e, lines];
  }
  if ((m = selector.match(/^at:(.*?)(?:\+(\d+))?$/))) {
    const idx = lines.findIndex((l) => l.includes(m[1]));
    if (idx < 0) throw new Error(`${file}: no line containing ${JSON.stringify(m[1])}`);
    if (m[2] !== undefined) return [idx, Math.min(lines.length - 1, idx + +m[2]), lines];
    const [, e] = blockFrom(lines, idx);
    return [idx, e, lines];
  }
  throw new Error(`bad selector ${selector}`);
}

/**
 * Split highlighted HTML into one block per source line, closing and reopening any span that crosses a
 * newline. Each line gets its indent as a CSS variable, so a long line wraps with a hanging indent
 * (indent + 4ch) instead of falling back to column 0.
 */
export function hangingLines(html, src) {
  const lines = [];
  const open = [];
  let cur = '';
  for (const tok of html.split(/(<[^>]+>)/)) {
    if (!tok) continue;
    if (tok.startsWith('</')) { open.pop(); cur += tok; continue; }
    if (tok.startsWith('<')) { open.push(tok); cur += tok; continue; }
    const parts = tok.split('\n');
    parts.forEach((part, i) => {
      if (i > 0) { lines.push(cur + '</span>'.repeat(open.length)); cur = open.join(''); }
      cur += part;
    });
  }
  lines.push(cur + '</span>'.repeat(open.length));
  return lines.map((l, i) => {
    const ind = (src[i] ?? '').match(/^ */)[0].length;
    // drop the leading spaces (they may sit after reopened tags); the indent comes from CSS instead
    const body = l.replace(/^((?:<[^>]+>)*) +/, '$1');
    return `<span class="ln" style="--i:${ind}ch">${body}</span>`;
  }).join('');
}

export function makeRefs({ projectRoot, cachePath, hljs, md, esc }) {
  const cache = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : {};
  let dirty = false;
  const langOf = (f) => (f.endsWith('.py') ? 'python' : f.endsWith('.sh') ? 'bash' : f.endsWith('.toml') ? 'ini' : f.endsWith('.js') || f.endsWith('.mjs') ? 'javascript' : 'plaintext');

  function code(spec) {
    const [ref, title] = spec.split('|').map((s) => s.trim());
    const [file, selector = ''] = ref.split('::');
    const text = fs.readFileSync(path.join(projectRoot, file), 'utf8');
    const [s, e, lines] = select(text, selector, file);
    let body = lines.slice(s, e + 1);
    // dedent, then cap the length
    const pad = Math.min(...body.filter((l) => l.trim()).map(indentOf));
    body = body.map((l) => l.slice(pad));
    const more = body.length - MAX_LINES;
    if (more > 0) body = [...body.slice(0, MAX_LINES), `${langOf(file) === 'python' || langOf(file) === 'bash' || langOf(file) === 'ini' ? '#' : '//'} … ${more} more lines in ${path.basename(file)}`];
    const lang = langOf(file);
    const html = hangingLines(hljs.highlight(body.join('\n'), { language: lang }).value, body);
    const href = `${REPO_URL}/blob/main/${file}#L${s + 1}-L${e + 1}`;
    const where = `${file.replace(/^code\/src\//, '').replace(/^code\//, '')} · L${s + 1}–${e + 1}`;
    const head = `<div class="code-title"><span>${esc(title || where)}</span>${file.startsWith('code/') ? `<a class="code-src" href="${esc(href)}">${esc(title ? where : 'source')}</a>` : `<span class="code-src">${esc(where)}</span>`}</div>`;
    return `<figure class="code excerpt">${head}<pre><code class="hljs language-${lang}">${html}</code></pre></figure>\n`;
  }

  function note(spec) {
    const bar = spec.indexOf('|');
    const ref = spec.slice(0, bar).trim(), text = spec.slice(bar + 1).trim();
    const [repo, rest] = ref.split(/:(.+)/);
    const [file, selector = ''] = rest.split('::');
    const up = UPSTREAM[repo];
    if (!up) throw new Error(`unknown upstream ${repo}`);
    const key = `${repo}:${file}::${selector}`;
    const src = path.join(up.root, file);
    let line = cache[key];
    if (fs.existsSync(src)) {
      const [s] = select(fs.readFileSync(src, 'utf8'), selector, key);
      if (cache[key] !== s + 1) { cache[key] = s + 1; dirty = true; }
      line = s + 1;
    }
    if (!line) throw new Error(`cannot resolve ${key}: no upstream checkout and no cache entry`);
    const href = `${up.url}/${file}#L${line}`;
    // an ordinary sentence in the text, with the upstream line it describes linked at the end
    return `<p class="src-note">${md.renderInline(text)} <a class="where" href="${href}">${esc(path.basename(file))}:${line}</a></p>\n`;
  }

  return {
    expand(body) {
      return body.replace(/^@@code (.+)$/gm, (_, s) => code(s)).replace(/^@@note (.+)$/gm, (_, s) => note(s));
    },
    save() { if (dirty) fs.writeFileSync(cachePath, JSON.stringify(cache, null, 1)); },
  };
}
