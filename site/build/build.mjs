// Build the page: content/*.md -> steps, scenes/*.mjs -> Excalidraw files + SVG, assets -> dist/.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import MarkdownIt from 'markdown-it';
import texmath from 'markdown-it-texmath';
import container from 'markdown-it-container';
import katex from 'katex';
import hljs from 'highlight.js';
import { renderSVG, fontFaces } from './excali.mjs';
import { makeRefs, hangingLines, REPO_URL } from './refs.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = process.env.DIST ? path.resolve(ROOT, process.env.DIST) : path.join(ROOT, 'dist');

// Edit mode (npm run edit): every block of text carries where its markdown lives (file, line, source), so the page
// can save an edit back to content/*.md. Values filled from data ({{m.short}}) and maths are marked as atoms that
// keep their source. None of this is in a normal build.
const EDIT = !!process.env.EDIT;
const TPL = /\uE000(\w+)\uE001([^\uE002]*)\uE002/g;
const unfill = (t) => t.replace(TPL, '{{m.$1}}');
const plain = (t) => t.replace(TPL, '$2');
const attr = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const atom = (src, html) => `<span class="md-atom" contenteditable="false" data-md="${attr(src)}">${html}</span>`;
const atomize = (html) => html.split(/(<[^>]+>)/).map((t) => (t.startsWith('<') ? plain(t) : t.replace(TPL, (_, k, v) => atom(`{{m.${k}}}`, v)))).join('');
const rawOf = (ed, map) => ed.raw.slice(map[0], map[1]).join('\n');
const edAttrs = (ed, kind, line, src) => ` data-ed="${kind}" data-file="${ed.file}" data-line="${ed.base + line + 1}" data-md="${attr(src)}"`;
const NM = path.join(ROOT, 'node_modules');
const rel = (...p) => path.join(ROOT, ...p);
const copy = (src, dst) => { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); };
const copyDir = (src, dst) => fs.cpSync(src, dst, { recursive: true });

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

// ---------------------------------------------------------------- data
const data = {};
for (const f of fs.readdirSync(rel('data')).filter((f) => f.endsWith('.json'))) {
  data[path.basename(f, '.json')] = JSON.parse(fs.readFileSync(rel('data', f), 'utf8'));
}
copyDir(rel('data'), path.join(DIST, 'data'));

// ---------------------------------------------------------------- markdown
const md = new MarkdownIt({
  html: true,
  typographer: !EDIT,  // (edit mode shows quotes as typed, so text round-trips exactly)
});
md.renderer.rules.fence = (tokens, idx, _o, env) => {
  const { info, map } = tokens[idx];
  const code = EDIT ? plain(tokens[idx].content) : tokens[idx].content;
  const ed = EDIT && env?.edit && map ? edAttrs(env.edit, 'src', map[0], rawOf(env.edit, map)) : '';
  const [lang, ...rest] = info.trim().split(/\s+/);
  const title = (rest.join(' ').match(/title=(\S+)/) || [])[1];
  const src = code.replace(/\n$/, '');
  const body = hangingLines(lang && hljs.getLanguage(lang) ? hljs.highlight(src, { language: lang }).value : md.utils.escapeHtml(src), src.split('\n'));
  // a titled block is a card with a filename bar and line numbers; an untitled one-liner is the card alone
  const head = title ? `<div class="code-title"><span>${title}</span><span class="code-lang">${lang}</span></div>` : '';
  return `<figure class="code${title ? ' numbered' : ''}"${ed}>${head}<pre><code class="hljs language-${lang}">${body}</code></pre></figure>\n`;
};
md.use(texmath, { engine: katex, delimiters: 'dollars', katexOptions: { throwOnError: false, strict: false } });
if (EDIT) {
  for (const name of ['math_inline', 'math_inline_double', 'math_block', 'math_block_eqno']) {
    const orig = md.renderer.rules[name];
    if (!orig) continue;
    md.renderer.rules[name] = (tokens, idx, o, env, self) => {
      const t = tokens[idx], raw = unfill(t.content);
      t.content = plain(t.content);
      const html = orig(tokens, idx, o, env, self);
      if (name === 'math_inline') return atom(`$${raw}$`, html);
      if (name === 'math_block' && env?.edit && t.map) return `<div${edAttrs(env.edit, 'src', t.map[0], rawOf(env.edit, t.map))}>${html}</div>`;
      return html;
    };
  }
  // paragraphs, headings and list items are edited as text; tables as their markdown
  md.core.ruler.push('edit_src', (state) => {
    const ed = state.env?.edit, T = state.tokens;
    if (!ed) return;
    const set = (t, kind, line, src) => { t.attrSet('data-ed', kind); t.attrSet('data-file', ed.file); t.attrSet('data-line', String(ed.base + line + 1)); t.attrSet('data-md', src); };
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.type === 'table_open' && t.map) set(t, 'src', t.map[0], rawOf(ed, t.map));
      if ((t.type !== 'paragraph_open' && t.type !== 'heading_open') || !t.map || T[i + 1]?.type !== 'inline') continue;
      const src = unfill(T[i + 1].content);
      const host = !t.hidden ? t : T[i - 1]?.type === 'list_item_open' ? T[i - 1] : null;
      if (host && src && rawOf(ed, t.map).includes(src)) set(host, 'p', t.map[0], src);
    }
  });
}
// Text marks: [words](part:id) names a part of the drawing beside the words. It renders as a span the page tints in
// the part's colour; hovering it highlights the part (build: colour resolved per block; main.js: the highlight).
{
  const open = md.renderer.rules.link_open ?? ((t, i, o, e, self) => self.renderToken(t, i, o));
  const close = md.renderer.rules.link_close ?? ((t, i, o, e, self) => self.renderToken(t, i, o));
  md.renderer.rules.link_open = (t, i, o, env, self) => {
    const href = t[i].attrGet('href') ?? '';
    (env.marks ??= []).push(href.startsWith('part:'));
    return href.startsWith('part:') ? `<span class="tm" data-part="${href.slice(5)}">` : open(t, i, o, env, self);
  };
  md.renderer.rules.link_close = (t, i, o, env, self) => (env.marks?.pop() ? '</span>' : close(t, i, o, env, self));
}

const boxes = {
  drawing: () => `<div class="drawing-note">`,
  heretic: () => `<div class="plain-note">`,
  note: () => `<div class="plain-note">`,
  key: () => `<div class="plain-note">`,
  figure: (t) => `<div class="inline-figure" data-figure="${t}">`,
};
for (const [name, open] of Object.entries(boxes)) {
  md.use(container, name, {
    render(tokens, idx) {
      const tok = tokens[idx];
      if (tok.nesting === 1) return open(tok.info.trim().slice(name.length).trim()) + '\n';
      return '</div>\n';
    },
  });
}

// ^[sidenote] -> numbered toggle, TM-style margin notes folded into the text column
let noteCounter = 0;
md.inline.ruler.after('emphasis', 'sidenote', (state, silent) => {
  const s = state.src, start = state.pos;
  if (s.charCodeAt(start) !== 0x5e || s.charCodeAt(start + 1) !== 0x5b) return false;
  let depth = 0, i = start + 1;
  for (; i < s.length; i++) {
    if (s[i] === '[') depth++;
    else if (s[i] === ']' && --depth === 0) break;
  }
  if (i >= s.length) return false;
  if (!silent) {
    const n = ++noteCounter;
    const t = state.push('html_inline', '', 0);
    t.content = `<label class="sn-ref" for="sn-${n}">${n}</label><input type="checkbox" id="sn-${n}" class="sn-toggle"><span class="sn"><span class="sn-n">${n}</span>${md.renderInline(s.slice(start + 2, i))}</span>`;
    if (EDIT) t.content = atom(unfill(s.slice(start, i + 1)), t.content);
  }
  state.pos = i + 1;
  return true;
});

// ---------------------------------------------------------------- content -> chapters / steps
const parseAttrs = (s) => {
  const out = {};
  for (const m of s.matchAll(/(\w+)=("([^"]*)"|\S+)/g)) out[m[1]] = m[3] ?? m[2];
  return out;
};
const escHtml = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const refs = makeRefs({ projectRoot: path.resolve(ROOT, '..'), cachePath: rel('data/refs-cache.json'), hljs, md, esc: escHtml });
const chapters = [];
const steps = [];
for (const file of fs.readdirSync(rel('content')).filter((f) => f.endsWith('.md')).sort()) {
  const src = fs.readFileSync(rel('content', file), 'utf8');
  let cur = null;
  const fill = (text) => text.replace(/\{\{m\.(\w+)\}\}/g, (_, k) => { const v = String(data.model?.[k] ?? `?${k}`); return EDIT ? `\uE000${k}\uE001${v}\uE002` : v; }).replace(/\{\{capability_table\}\}/g, () => {
    const c = data.capability;
    if (!c) return '*Capability results pending.*';
    const pct = (v) => `${(v * 100).toFixed(1)}%`;
    const rows = c.results.map((r) => `| ${r.name} | ${pct(r.arc_easy)} | ${pct(r.gsm8k)} |`).join('\n');
    return `| model | ARC-Easy (${c.n_arc} q) | GSM8K (${c.n_gsm} q) |\n|---|---|---|\n${rows}`;
  });
  const flush = () => {
    if (!cur) return;
    // @@code / @@note lines become HTML after markdown rendering (placeholders keep markdown-it out of <pre>)
    const blocks = [];
    const filled = fill(cur.body.join('\n'));
    const ed = EDIT && filled.split('\n').length === cur.body.length ? { file, base: cur.base, raw: cur.body } : null;
    const body = filled
      .replace(/^@@q (.+)$/gm, (_, q) => { blocks.push(`<p class="step-q">${md.renderInline(q)}</p>\n`); return `<!--REF:${blocks.length - 1}-->`; })
      .replace(/^@@(code|note) .+$/gm, (line, _k, off, whole) => {
        let h = refs.expand(line);
        if (ed && line.startsWith('@@note ')) {
          // the note's sentence is editable; the upstream link after it is not
          const i = whole.slice(0, off).split('\n').length - 1, raw = cur.body[i];
          h = h.replace('<p class="src-note">', () => `<p class="src-note"${edAttrs(ed, 'p', i, raw.slice(raw.indexOf('|') + 1).trim())}>`).replace('<a class="where"', '<a class="where md-atom" contenteditable="false" data-md=""');
        }
        blocks.push(h);
        return `<!--REF:${blocks.length - 1}-->`;
      });
    cur.html = md.render(body, ed ? { edit: ed } : {}).replace(/<!--REF:(\d+)-->/g, (_, i) => blocks[+i]);
    if (EDIT) cur.html = atomize(cur.html);
    steps.push(cur);
    cur = null;
  };
  for (const [n, line] of src.split('\n').entries()) {
    const ch = line.match(/^@chapter\s+(\S+)\s+"([^"]+)"(.*)$/);
    const st = line.match(/^@step\s+(\S+)(.*)$/);
    if (ch) {
      flush();
      chapters.push({ id: ch[1], title: ch[2], file, line: n + 1, ...parseAttrs(ch[3]) });
    } else if (st) {
      flush();
      const a = parseAttrs(st[2]);
      cur = { id: st[1], file, base: n + 1, chapter: chapters.at(-1).id, scene: a.scene, focus: a.focus ?? 'all', state: a.state ?? null, kind: a.kind ?? 'step', body: [] };
    } else if (cur) cur.body.push(line);
  }
  flush();
}

refs.save();

// ---------------------------------------------------------------- scenes (Style B)
const scenesMeta = {};
fs.mkdirSync(path.join(DIST, 'scenes'), { recursive: true });
fs.mkdirSync(rel('excalidraw'), { recursive: true });
for (const file of fs.readdirSync(rel('scenes')).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).sort()) {
  const mod = await import(rel('scenes', file));
  const scene = mod.default(data).compact();
  const { svg, viewBox, panels, info } = renderSVG(scene);
  fs.writeFileSync(path.join(DIST, 'scenes', `${scene.name}.svg`), svg);
  fs.writeFileSync(rel('excalidraw', `${scene.name}.excalidraw`), JSON.stringify(scene.toExcalidraw(), null, 1));
  const { parts } = renderSVG(scene);
  scenesMeta[scene.name] = { kind: 'canvas', src: `scenes/${scene.name}.svg`, viewBox, panels, info, parts };
}

// ---------------------------------------------------------------- assets
const ff = fontFaces();
for (const f of ff.files) copy(f, path.join(DIST, 'fonts', path.basename(f)));
const fs4 = path.join(NM, '@fontsource');
const webFonts = [
  ['JetBrains Mono', 'jetbrains-mono', [[400, 'normal'], [500, 'normal']]],
];
let fontCss = ff.css + '\n';
for (const [fam, pkg, variants] of webFonts) {
  for (const [w, st] of variants) {
    const name = `${pkg}-latin-${w}-${st}.woff2`;
    copy(path.join(fs4, pkg, 'files', name), path.join(DIST, 'fonts', name));
    fontCss += `@font-face{font-family:"${fam}";font-style:${st};font-weight:${w};font-display:swap;src:url(fonts/${name}) format("woff2")}\n`;
  }
}
// Palatino: the regular face ships (TeX Gyre Pagella, a free Palatino clone under the GUST Font License); italic and
// bold come from the reader's installed Palatino or its metric clones, else the next family in the stack.
copy(rel('src/fonts/pagella-regular.woff2'), path.join(DIST, 'fonts/pagella-regular.woff2'));
const pal = (style, weight, locals) => `@font-face{font-family:"HFS Palatino";font-style:${style};font-weight:${weight};font-display:swap;src:${locals.map((n) => `local("${n}")`).join(',')}}\n`;
fontCss += `@font-face{font-family:"HFS Palatino";font-style:normal;font-weight:400;font-display:swap;src:url(fonts/pagella-regular.woff2) format("woff2")}\n`;
fontCss += pal('italic', 400, ['Palatino Italic', 'Palatino-Italic', 'Palatino Linotype Italic', 'PalatinoLinotype-Italic', 'Book Antiqua Italic', 'P052 Italic', 'P052-Italic', 'TeX Gyre Pagella Italic', 'TeXGyrePagella-Italic']);
fontCss += pal('normal', 700, ['Palatino Bold', 'Palatino-Bold', 'Palatino Linotype Bold', 'PalatinoLinotype-Bold', 'Book Antiqua Bold', 'P052 Bold', 'P052-Bold', 'TeX Gyre Pagella Bold', 'TeXGyrePagella-Bold']);
fontCss += pal('italic', 700, ['Palatino Bold Italic', 'Palatino-BoldItalic', 'Palatino Linotype Bold Italic', 'PalatinoLinotype-BoldItalic', 'Book Antiqua Bold Italic', 'P052 Bold Italic', 'P052-BoldItalic', 'TeX Gyre Pagella BoldItalic', 'TeXGyrePagella-BoldItalic']);
fs.writeFileSync(path.join(DIST, 'fonts.css'), fontCss);
copy(path.join(NM, 'katex/dist/katex.min.css'), path.join(DIST, 'katex/katex.min.css'));
copyDir(path.join(NM, 'katex/dist/fonts'), path.join(DIST, 'katex/fonts'));
copyDir(rel('src'), path.join(DIST, 'assets'));
// D3 (scales, curve generators) and three.js (the 3-D residual cloud), bundled and tree-shaken.
{
  const esbuild = await import('esbuild');
  for (const [entry, out] of [['vendor-d3.js', 'd3.js'], ['vendor-three.js', 'three.js']])
    await esbuild.build({ entryPoints: [rel('build', entry)], bundle: true, format: 'esm', minify: true, outfile: path.join(DIST, 'assets', out), logLevel: 'error' });
}

// Keep old bookmarks working without hosting a second copy of the source.
fs.mkdirSync(path.join(DIST, 'code'), { recursive: true });
fs.writeFileSync(path.join(DIST, 'code/index.html'), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Building Heretic on GitHub</title>
<meta http-equiv="refresh" content="0;url=${REPO_URL}">
<a href="${REPO_URL}">View the code on GitHub</a>
</html>
`);

// ---------------------------------------------------------------- page
// The page is two fixed columns: the words on the left, what they describe on the right. Consecutive steps on one
// visual make one block (BLOG spec, section 3):
//   row   one piece of text beside its figure (a drawing's single panel, or a chart); it scrolls freely
//   run   several passages about one chart: the chart is pinned mid-window and the passage at the reading line
//         drives its state
//   stage several stops in one drawing: the drawing is pinned, each stop's words hold at the reading line, and the
//         camera moves to the next panel between stops (driven by the scroll, never a timer)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const stripTags = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
const demote = (h) => h.replace(/<(\/?)h2(\b[^>]*)>/g, '<$1h3$2>');
const sceneOf = (s) => { const [kind, name] = s.scene.split(':'); return { kind, name }; };

// The opening: the title step's heading, byline and links leave its words (the title and byline open the page,
// the links close it).
const titleStep = steps.find((s) => s.id === 'title');
const take = (re) => { const m = titleStep.html.match(re); if (m) titleStep.html = titleStep.html.replace(m[0], ''); return m?.[1] ?? ''; };
const h1Ed = EDIT ? titleStep.html.match(/<h1([^>]*)>/)?.[1] ?? '' : '';
const pageTitle = stripTags(take(/<h1[^>]*>([\s\S]*?)<\/h1>\s*/));
const bylineParts = stripTags(take(/<p class="byline">([\s\S]*?)<\/p>\s*/)).split(/\s+·\s+/).filter(Boolean);
const linksHtml = take(/<p class="links">([\s\S]*?)<\/p>\s*/);
if (!pageTitle) throw new Error('the title step lost its # heading');

// A step's drawing note is its figure's caption; text marks get their part's colour.
for (const s of steps) {
  const notes = [];
  s.html = s.html.replace(/<div class="drawing-note">\s*([\s\S]*?)<\/div>\s*/g, (_, inner) => { notes.push(inner.trim()); return ''; });
  s.caption = notes.join('');
  const { kind, name } = sceneOf(s);
  // (in the words and in the caption alike)
  const colour = (h) => h.replace(/<span class="tm" data-part="([^"]+)">/g, (_, id) => {
    const part = kind === 'canvas' ? scenesMeta[name]?.parts?.[id] : null;
    if (!part) throw new Error(`step ${s.id}: text mark part:${id} is not a part of ${s.scene}`);
    if (part.panel !== s.focus && s.focus !== 'all') throw new Error(`step ${s.id}: part:${id} is drawn in panel ${part.panel}, not ${s.focus}`);
    return `<span class="tm" data-part="${id}" style="--c:${part.color}" tabindex="0">`;
  });
  s.html = demote(colour(s.html));
  s.caption = colour(s.caption);
}

// Blocks: consecutive steps of one chapter on one visual.
const groupsOf = (mine) => {
  const out = [];
  for (const s of mine) {
    const last = out.at(-1);
    if (last && last[0].scene === s.scene) last.push(s); else out.push([s]);
  }
  return out;
};
const EXPLORE = '<button class="explore" type="button" aria-label="Open the whole drawing full screen"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10 2h4v4M14 2l-5 5M6 14H2v-4M2 14l5-5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
const psg = (s, extra = '') => `<div class="psg" id="${s.id}"${extra}>${s.html}</div>`;
const swap = (items) => items.map((t, i) => `<span data-i="${i}"${i ? ' hidden' : ''}>${t}</span>`).join('');
let blockNo = 0;
function blockHtml(g, head) {
  const { kind, name } = sceneOf(g[0]);
  const id = `b${++blockNo}`;
  if (kind === 'canvas') {
    const meta = scenesMeta[name];
    const sameFocus = g.every((s) => s.focus === g[0].focus);
    const stops = sameFocus ? [g[0]] : g;
    const type = sameFocus ? 'row' : 'stage';
    const titles = stops.map((s) => esc(meta.info?.[s.focus]?.question ?? ''));
    const caps = stops.map((s) => s.caption);
    if (sameFocus) caps[0] = g.map((s) => s.caption).filter(Boolean).join('');
    const words = type === 'stage'
      ? g.map((s, i) => `<div class="beat" data-i="${i}"><div class="hold">${i === 0 ? head : ''}${psg(s)}</div></div>`).join('')
      : head + g.map((s) => psg(s)).join('');
    return `<div class="blk ${type}" id="${id}" data-type="${type}" data-kind="canvas" data-name="${name}" data-stops="${esc(JSON.stringify(stops.map((s) => s.focus)))}">
<div class="words">${words}</div>
<div class="pic"><figure class="fig drawing"><h4 class="fig-title">${swap(titles)}</h4><div class="frame">${EXPLORE}</div>${caps.some(Boolean) ? `<figcaption class="fig-cap">${swap(caps)}</figcaption>` : ''}</figure></div>
</div>`;
  }
  const type = g.length > 1 ? 'run' : 'row';
  return `<div class="blk ${type}" id="${id}" data-type="${type}" data-kind="widget" data-name="${name}">
<div class="words">${head}${g.map((s) => psg(s, ` data-state="${esc(s.state ?? '')}"`)).join('')}</div>
<div class="pic"><figure class="fig chart" data-widget="${name}"><div class="frame"></div></figure></div>
</div>`;
}

const sections = chapters.map((c) => {
  const mine = steps.filter((s) => s.chapter === c.id);
  // the opening section has no heading of its own: the page title above it serves
  const head = c.id === 'intro' ? '' : `<h2 class="sec-title"${EDIT ? ` data-ed="chapter" data-file="${c.file}" data-line="${c.line}" data-md="${attr(c.title)}"` : ''}>${esc(c.title)}</h2>`;
  const blocks = groupsOf(mine).map((g, i) => blockHtml(g, i === 0 ? head : '')).join('\n');
  return `<section class="sec" id="sec-${c.id}" data-sec="${c.id}">\n${blocks}\n</section>`;
}).join('\n');

// The end: the links and the byline.
const byline = `<p class="byline">${bylineParts.map((p) => `<span>${esc(p)}</span>`).join('')}</p>`;

const bylineEd = (() => {
  if (!EDIT) return '';
  const i = fs.readFileSync(rel('content', titleStep.file), 'utf8').split('\n').findIndex((l) => l.includes('class="byline"'));
  return i < 0 ? '' : ` data-ed="byline" data-file="${titleStep.file}" data-line="${i + 1}" data-md="${attr(bylineParts.join(' · '))}"`;
})();
const contents = chapters.map((c) => `<a href="#sec-${c.id}" data-sec="${c.id}" title="${esc(c.title)}">${esc(c.short || c.title)}</a>`).join('');
const page = `<header class="site-top"><a href="#top">${esc(pageTitle)}</a></header>
<header class="opening" id="top"><h1${h1Ed}>${esc(pageTitle)}</h1>${byline.replace('<p class="byline"', () => '<p class="byline"' + bylineEd)}</header>
<figure class="hero" id="hero"><div class="frame" data-widget="hero"></div></figure>
<nav id="toc" aria-label="Contents">${contents}</nav>
<button id="tocpill" type="button" aria-controls="toc" aria-expanded="false"><span>Contents</span></button>
<button id="totop" type="button"><span>Top</span></button>
<main class="article">
${sections}
</main>
<footer class="end"><p class="end-links">${linksHtml}</p>${byline}</footer>
<div class="explore-view" id="explore" hidden role="dialog" aria-modal="true" aria-label="The whole drawing"><div class="ex-card"><div class="ex-stage"></div><button class="ex-close" type="button" aria-label="Close">Close</button></div></div>`;

// Per-step camera bounds, written next to each .excalidraw file.
for (const [name, meta] of Object.entries(scenesMeta)) {
  const own = steps.filter((s) => s.scene === `canvas:${name}`).map((s) => ({ step: s.id, focus: s.focus, bounds: s.focus === 'all' ? meta.viewBox : meta.panels[s.focus] }));
  fs.writeFileSync(rel('excalidraw', `${name}.bounds.json`), JSON.stringify({ viewBox: meta.viewBox, panels: meta.panels, steps: own }, null, 1));
}

const manifest = { scenes: scenesMeta };

// Cache-busting: one version stamp from everything the page loads, so a rebuild never mixes a new page with a
// stylesheet, script or drawing the browser cached from an earlier build.
const stamp = (() => {
  const h = crypto.createHash('sha1');
  const walk = (d) => { for (const f of fs.readdirSync(d).sort()) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : h.update(fs.readFileSync(p)); } };
  walk(path.join(DIST, 'assets'));
  walk(path.join(DIST, 'scenes'));
  return h.digest('hex').slice(0, 10);
})();
for (const meta of Object.values(manifest.scenes)) meta.src += `?v=${stamp}`;
{
  const mainJs = path.join(DIST, 'assets/main.js');
  const js = fs.readFileSync(mainJs, 'utf8');
  if (!js.includes('./widgets/${name}.js`')) throw new Error('main.js: widget import path changed; update the cache-busting rewrite');
  fs.writeFileSync(mainJs, js.replace('./widgets/${name}.js`', './widgets/${name}.js?v=' + stamp + '`'));
  // A versioned entry point can still import an old cached sibling or D3 bundle.
  const widgets = path.join(DIST, 'assets/widgets');
  for (const file of fs.readdirSync(widgets).filter(f => f.endsWith('.js'))) {
    const p = path.join(widgets, file);
    const src = fs.readFileSync(p, 'utf8');
    fs.writeFileSync(p, src.replace(/(\bfrom\s+|\bimport\(\s*)(['"])(\.\.?\/[^'"]+\.js)\2/g,
      (_, start, quote, url) => start + quote + url + '?v=' + stamp + quote));
  }
}
const tpl = fs.readFileSync(rel('src/index.html'), 'utf8')
  .replace('assets/style.css', `assets/style.css?v=${stamp}`)
  .replace('assets/main.js', `assets/main.js?v=${stamp}`)
  .replace('fonts.css', `fonts.css?v=${stamp}`);
const html = tpl
  .replace('<!--TITLE-->', () => esc(pageTitle))
  .replace('<!--PAGE-->', () => page)
  .replace('/*MANIFEST*/', () => JSON.stringify(manifest).replace(/</g, '\\u003c'));
fs.writeFileSync(path.join(DIST, 'index.html'), html);
fs.rmSync(path.join(DIST, 'assets/index.html'));
console.log(`built ${steps.length} steps in ${blockNo} blocks, ${chapters.length} sections, ${Object.keys(scenesMeta).length} scenes`);
