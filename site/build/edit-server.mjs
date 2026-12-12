// Edit mode: `npm run edit`, then open http://localhost:8643 and type in the page.
// Each change is written to the block's markdown in content/*.md and the page is rebuilt. A change that breaks the
// build is undone and reported. The server listens on this machine only.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'dist-edit');
const NEXT = path.join(ROOT, 'dist-edit.next');
const PORT = +(process.env.PORT || 8643);
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', png: 'image/png' };

// Build into a second folder and swap it in, so a failed build leaves the last good page up.
let builtAt = 0;
function build() {
  return new Promise((resolve) => {
    const started = Date.now();
    const p = spawn(process.execPath, ['build/build.mjs'], { cwd: ROOT, env: { ...process.env, EDIT: '1', DIST: NEXT } });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', (code) => {
      if (code !== 0) return resolve(err.split('\n').find((l) => /Error:/.test(l))?.replace(/^.*?Error:\s*/, '') || err.trim() || 'the build failed');
      fs.rmSync(OUT, { recursive: true, force: true });
      fs.renameSync(NEXT, OUT);
      builtAt = started;
      resolve(null);
    });
  });
}
const newest = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((t, e) => Math.max(t, e.isDirectory() ? newest(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).mtimeMs), 0);
const stale = () => ['content', 'scenes', 'src', 'data', 'build'].some((d) => newest(path.join(ROOT, d)) > builtAt);

// One thing at a time: saves and builds never overlap.
let chain = Promise.resolve();
const queued = (fn) => (chain = chain.then(fn, fn));

const lineAt = (text, i) => text.slice(0, i).split('\n').length;
async function save({ file, line, old, new: neu }) {
  if (typeof file !== 'string' || !/^[\w.-]+\.md$/.test(file) || typeof old !== 'string' || typeof neu !== 'string' || !old) return { ok: false, error: 'bad request' };
  const fp = path.join(ROOT, 'content', file);
  if (!fs.existsSync(fp)) return { ok: false, error: `no such file: ${file}` };
  const before = fs.readFileSync(fp, 'utf8');
  // the occurrence of the old text nearest the line the page expects it on
  let at = -1;
  for (let i = before.indexOf(old); i !== -1; i = before.indexOf(old, i + 1)) {
    if (at < 0 || Math.abs(lineAt(before, i) - line) < Math.abs(lineAt(before, at) - line)) at = i;
  }
  if (at < 0) return { ok: false, error: 'This text changed on disk since the page loaded. Reload the page.' };
  let head = before.slice(0, at), tail = before.slice(at + old.length);
  if (!neu) { head = head.replace(/\n+$/, '\n\n'); tail = tail.replace(/^\n+/, ''); }  // a deleted block leaves one blank line
  const after = head + neu + tail;
  fs.writeFileSync(fp, after);
  const error = await build();
  if (error) { fs.writeFileSync(fp, before); return { ok: false, error }; }
  return { ok: true, delta: after.split('\n').length - before.split('\n').length };
}

const server = http.createServer(async (req, res) => {
  const send = (code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST' && url.pathname === '/__save') {
      // only this page may save: a JSON body from our own origin
      const origin = req.headers.origin;
      if (!/^application\/json/.test(req.headers['content-type'] || '') || (origin && new URL(origin).host !== req.headers.host)) return send(403, 'text/plain', 'forbidden');
      let body = '';
      for await (const chunk of req) body += chunk;
      return send(200, 'application/json', JSON.stringify(await queued(() => save(JSON.parse(body)))));
    }
    if (url.pathname === '/__edit.js') return send(200, TYPES.js, fs.readFileSync(path.join(ROOT, 'build/edit-client.js')));
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    if (rel === '/index.html') await queued(async () => { if (stale()) { const e = await build(); if (e) console.error('build failed:', e); } });
    else await chain;
    const fp = path.join(OUT, rel);
    if (!fp.startsWith(OUT + path.sep) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) return send(404, 'text/plain', 'not found');
    let data = fs.readFileSync(fp);
    if (rel === '/index.html') data = data.toString().replace('</body>', '<script type="module" src="/__edit.js"></script></body>');
    send(200, TYPES[path.extname(fp).slice(1)] || 'text/plain; charset=utf-8', data);
  } catch (e) {
    send(500, 'text/plain', String(e?.message || e));
  }
});
server.listen(PORT, '127.0.0.1', () => console.log(`edit mode: http://localhost:${PORT}`));
