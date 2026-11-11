// Build the page: content/*.md -> steps, scenes/*.mjs -> Excalidraw files + SVG, assets -> dist/.
import fs from 'node:fs';
import path from 'node:path';
import MarkdownIt from 'markdown-it';
import texmath from 'markdown-it-texmath';
import container from 'markdown-it-container';
import katex from 'katex';
import hljs from 'highlight.js';
import { renderSVG, fontFaces } from './excali.mjs';
import { makeRefs, hangingLines } from './refs.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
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
  typographer: true,
});
md.renderer.rules.fence = (tokens, idx) => {
  const { content: code, info } = tokens[idx];
  const [lang, ...rest] = info.trim().split(/\s+/);
  const title = (rest.join(' ').match(/title=(\S+)/) || [])[1];
  const src = code.replace(/\n$/, '');
  const body = hangingLines(lang && hljs.getLanguage(lang) ? hljs.highlight(src, { language: lang }).value : md.utils.escapeHtml(src), src.split('\n'));
  const head = title ? `<div class="code-title"><span>${title}</span></div>` : '';
  return `<figure class="code">${head}<pre><code class="hljs language-${lang}">${body}</code></pre></figure>\n`;
};
md.use(texmath, { engine: katex, delimiters: 'dollars', katexOptions: { throwOnError: false, strict: false } });

const boxes = {
  drawing: (t) => `<div class="drawing-note"><p class="label">On the drawing</p>`,
  heretic: (t) => `<aside class="heretic-note"><p class="label"><span class="dot"></span>How Heretic does it${t ? ` · <span class="where">${t}</span>` : ''}</p>`,
  note: (t) => `<aside class="side-note">${t ? `<p class="label">${t}</p>` : ''}`,
  key: (t) => `<div class="key-idea"><p class="label">${t || 'Key idea'}</p>`,
  figure: (t) => `<div class="inline-figure" data-figure="${t}">`,
};
for (const [name, open] of Object.entries(boxes)) {
  md.use(container, name, {
    render(tokens, idx) {
      const tok = tokens[idx];
      if (tok.nesting === 1) return open(tok.info.trim().slice(name.length).trim()) + '\n';
      return name === 'heretic' || name === 'note' ? '</aside>\n' : '</div>\n';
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
  const fill = (text) => text.replace(/\{\{m\.(\w+)\}\}/g, (_, k) => String(data.model?.[k] ?? `?${k}`)).replace(/\{\{capability_table\}\}/g, () => {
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
    const body = fill(cur.body.join('\n'))
      .replace(/^@@q (.+)$/gm, (_, q) => { blocks.push(`<p class="step-q"><span>Question</span>${md.renderInline(q)}</p>\n`); return `<!--REF:${blocks.length - 1}-->`; })
      .replace(/^@@(code|note) .+$/gm, (line) => { blocks.push(refs.expand(line)); return `<!--REF:${blocks.length - 1}-->`; });
    cur.html = md.render(body).replace(/<!--REF:(\d+)-->/g, (_, i) => blocks[+i]);
    steps.push(cur);
    cur = null;
  };
  for (const line of src.split('\n')) {
    const ch = line.match(/^@chapter\s+(\S+)\s+"([^"]+)"(.*)$/);
    const st = line.match(/^@step\s+(\S+)(.*)$/);
    if (ch) {
      flush();
      chapters.push({ id: ch[1], title: ch[2], ...parseAttrs(ch[3]) });
    } else if (st) {
      flush();
      const a = parseAttrs(st[2]);
      cur = { id: st[1], chapter: chapters.at(-1).id, scene: a.scene, focus: a.focus ?? 'all', state: a.state ?? null, kind: a.kind ?? 'step', body: [] };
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
  scenesMeta[scene.name] = { kind: 'canvas', src: `scenes/${scene.name}.svg`, viewBox, panels, info };
}

// ---------------------------------------------------------------- assets
const ff = fontFaces();
for (const f of ff.files) copy(f, path.join(DIST, 'fonts', path.basename(f)));
const fs4 = path.join(NM, '@fontsource');
const webFonts = [
  ['Source Serif 4', 'source-serif-4', [[400, 'normal'], [400, 'italic'], [600, 'normal'], [600, 'italic'], [700, 'normal']]],
  ['JetBrains Mono', 'jetbrains-mono', [[400, 'normal'], [500, 'normal']]],
  ['Inter', 'inter', [[400, 'normal'], [500, 'normal'], [600, 'normal']]],
];
let fontCss = ff.css + '\n';
for (const [fam, pkg, variants] of webFonts) {
  for (const [w, st] of variants) {
    const name = `${pkg}-latin-${w}-${st}.woff2`;
    copy(path.join(fs4, pkg, 'files', name), path.join(DIST, 'fonts', name));
    fontCss += `@font-face{font-family:"${fam}";font-style:${st};font-weight:${w};font-display:swap;src:url(fonts/${name}) format("woff2")}\n`;
  }
}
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

// ---------------------------------------------------------------- the code, bundled (so "Code for this post" needs no external host)
{
  const CODE = path.resolve(ROOT, '../code');
  const groups = [
    ['heretic_mini', 'src/heretic_mini', ['data.py', 'residuals.py', 'edit.py', 'score.py', 'search.py', 'tpe.py', 'run.py']],
    ['experiments', 'experiments', ['run_all.sh', 'run_ara.sh', 'sweep.py', 'viz.py', 'export_site.py', 'summary.py', 'heretic/config.toml', 'heretic/config.ara.toml', 'heretic/export_study.py']],
    ['tests', 'tests', ['test_tpe.py']],
    ['project', '.', ['pyproject.toml']],
  ];
  const outDir = path.join(DIST, 'code');
  fs.mkdirSync(outDir, { recursive: true });
  let toc = '', body = '', lines = 0;
  for (const [title, dir, files] of groups) {
    toc += `<li class="g">${title}</li>`;
    for (const f of files) {
      const src = path.join(CODE, dir, f);
      if (!fs.existsSync(src)) continue;
      const text = fs.readFileSync(src, 'utf8');
      if (dir === 'src/heretic_mini') lines += text.split('\n').length;
      const lang = f.endsWith('.py') ? 'python' : f.endsWith('.sh') ? 'bash' : f.endsWith('.toml') ? 'ini' : 'plaintext';
      const id = `${dir}/${f}`.replace(/[^a-z0-9]+/gi, '-');
      copy(src, path.join(outDir, dir, f));
      toc += `<li><a href="#${id}">${f}</a></li>`;
      body += `<section id="${id}"><h2>${dir === '.' ? '' : dir + '/'}${f} <a class="raw" href="${dir}/${f}">raw</a></h2><pre><code class="hljs">${hljs.highlight(text, { language: lang }).value}</code></pre></section>`;
    }
  }
  fs.writeFileSync(path.join(outDir, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>heretic-mini · code</title><link rel="icon" href="../assets/favicon.svg"><link rel="stylesheet" href="../fonts.css"><style>
:root{--paper:#fbfbfa;--ink:#1a1a1a;--rule:#e3e1dc;--faint:#8d8c86}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font-family:"Source Serif 4",Georgia,serif}
.wrap{display:grid;grid-template-columns:230px minmax(0,1fr);gap:48px;max-width:1240px;margin:0 auto;padding:48px 32px}
nav{position:sticky;top:32px;align-self:start;font:500 12px "JetBrains Mono",monospace}nav ul{list-style:none;padding:0;margin:16px 0}nav li{margin:6px 0}nav li.g{margin-top:18px;color:var(--faint);text-transform:uppercase;letter-spacing:.08em;font-size:10.5px}nav a{color:var(--ink);text-decoration:none}nav a:hover{text-decoration:underline}
h1{font:600 34px/1.1 "Source Serif 4",serif;margin:0 0 8px}p.lede{color:#5c5c58;font-size:17px;margin:0 0 28px}a.back{font:500 12px "JetBrains Mono",monospace;color:var(--ink)}
section{margin:0 0 36px}h2{font:500 13px "JetBrains Mono",monospace;margin:0 0 8px;display:flex;justify-content:space-between}h2 .raw{color:var(--faint);font-weight:400}
pre{margin:0;padding:16px 18px;background:#f6f5f1;border:1px solid var(--rule);border-radius:8px;overflow:auto;font:12.5px/1.6 "JetBrains Mono",monospace;font-variant-ligatures:none}
.hljs-keyword{color:#7b3fc4}.hljs-string{color:#13795b}.hljs-comment{color:#8d8c86;font-style:italic}.hljs-number,.hljs-literal{color:#c2410c}.hljs-title,.hljs-built_in{color:#1a6ad0}.hljs-meta{color:#a86d00}
@media(max-width:800px){.wrap{grid-template-columns:1fr}nav{position:static}}
</style></head><body><div class="wrap"><nav><a class="back" href="../">← Heretic, from scratch</a><ul>${toc}</ul></nav><main><h1>heretic-mini</h1><p class="lede">The code behind the post: ${lines} lines in the package, plus the experiment scripts that produced every number. AGPL-3.0-or-later.</p>${body}</main></div></body></html>`);
}

// ---------------------------------------------------------------- page
const chapterNo = Object.fromEntries(chapters.map((c, i) => [c.id, i]));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const article = steps.map((s, i) => {
  const ch = chapters[chapterNo[s.chapter]];
  const isFirstOfChapter = i === 0 || steps[i - 1].chapter !== s.chapter;
  const chapterHead = isFirstOfChapter && ch.number !== undefined
    ? `<header class="chapter-head" id="ch-${ch.id}"><span class="chapter-num">${ch.number}</span><span class="chapter-title">${esc(ch.title)}</span></header>` : '';
  return `${chapterHead}<section class="reading-block kind-${s.kind}" id="${s.id}" data-index="${i}">
  ${s.kind === 'step' ? `<p class="step-meta"><span class="step-number">${String(i + 1).padStart(2, "0")}</span>${ch.chip ? `<span class="chip" data-tone="${ch.tone ?? ''}">${esc(ch.chip)}</span>` : ''}</p>` : ''}
  <div class="passage-body">${s.html}</div>
</section>`;
}).join('\n');

const tabs = chapters.map((c) => {
  const first = steps.find((s) => s.id === steps.find((t) => t.chapter === c.id).id);
  return `<a class="chapter-tab" href="#${first.id}" data-step="${first.id}" data-chapter="${c.id}" title="${esc(c.title)}"><span class="ct-num">${c.number !== undefined ? String(c.number).padStart(2, '0') : '00'}</span><span class="ct-label">${esc(c.short ?? c.title)}</span></a>`;
}).join('');

const toc = chapters.map((c) => {
  const first = steps.find((s) => s.chapter === c.id);
  return `<li><a href="#${first.id}" data-step="${first.id}">${c.number !== undefined ? `<span class="toc-num">${c.number}</span>` : '<span class="toc-num">·</span>'}${esc(c.title)}</a></li>`;
}).join('');

// Figure numbers: one per distinct visual, in reading order.
// Widgets whose states are different views (not steps of one animation) get one figure number per view.
const MULTI_VIEW = new Set(['widget:sweep', 'widget:scores', 'widget:interp', 'widget:fronts', 'widget:strip', 'widget:tpe2d', 'widget:parity']);
const figKey = (s) => (s.scene.startsWith('canvas:') ? `${s.scene}#${s.focus}` : MULTI_VIEW.has(s.scene) ? `${s.scene}#${s.state ?? ''}` : s.scene);
const figNo = new Map();
for (const s of steps) if (!figNo.has(figKey(s))) figNo.set(figKey(s), figNo.size + 1);
// Per-step camera bounds, written next to each .excalidraw file.
for (const [name, meta] of Object.entries(scenesMeta)) {
  const own = steps.filter((s) => s.scene === `canvas:${name}`).map((s) => ({ step: s.id, focus: s.focus, bounds: s.focus === 'all' ? meta.viewBox : meta.panels[s.focus] }));
  fs.writeFileSync(rel('excalidraw', `${name}.bounds.json`), JSON.stringify({ viewBox: meta.viewBox, panels: meta.panels, steps: own }, null, 1));
}

const manifest = {
  steps: steps.map((s) => ({ id: s.id, chapter: s.chapter, scene: s.scene, focus: s.focus, state: s.state, figure: figNo.get(figKey(s)) })),
  chapters: chapters.map((c) => ({ id: c.id, title: c.title, number: c.number ?? null })),
  scenes: scenesMeta,
};

const tpl = fs.readFileSync(rel('src/index.html'), 'utf8');
const html = tpl
  .replace('<!--ARTICLE-->', article)
  .replace('<!--TOC-->', toc)
  .replace('<!--TABS-->', tabs)
  .replace('/*MANIFEST*/', JSON.stringify(manifest).replace(/</g, '\\u003c'));
fs.writeFileSync(path.join(DIST, 'index.html'), html);
fs.rmSync(path.join(DIST, 'assets/index.html'));
console.log(`built ${steps.length} steps, ${chapters.length} chapters, ${Object.keys(scenesMeta).length} scenes`);
