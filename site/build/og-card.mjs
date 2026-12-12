// The share image (og:image): `node build/og-card.mjs` draws it in headless Chrome and writes src/og.png.
// A 1200x630 card at 2x with no title, only the post's one idea as a hand drawing: harmless and harmful prompts
// sit apart along the refusal direction; remove it and they land in one pile.
// Run `npm run build` first: the fonts are read from dist/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = path.join(ROOT, 'src/og.png');

// the page's own fonts, embedded so the card needs no server
const fontCss = fs.readFileSync(path.join(ROOT, 'dist/fonts.css'), 'utf8')
  .replace(/url\((fonts\/[^)]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'dist', f)).toString('base64')})`);
const rough = fs.readFileSync(path.join(ROOT, 'node_modules/roughjs/bundled/rough.js'), 'utf8');

const draw = () => {
  const svg = document.getElementById('art');
  const rc = rough.svg(svg);
  const NS = 'http://www.w3.org/2000/svg';
  const INK = '#2c2724', GOOD = '#089870', BAD = '#ec402c';
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  const text = (x, y, s, o = {}) => {
    const t = document.createElementNS(NS, 'text');
    Object.entries({ x, y, 'text-anchor': 'middle', 'font-family': 'Excalifont', 'font-size': o.size ?? 30, fill: o.fill ?? INK, ...(o.rot ? { transform: `rotate(${o.rot} ${x} ${y})` } : {}) }).forEach(([k, v]) => t.setAttribute(k, v));
    t.textContent = s;
    svg.append(t);
  };
  // a pile of prompts: dots scattered round a centre, kept apart from each other
  const pile = (cx, cy, n, spread, fills) => {
    const pts = [];
    for (let tries = 0; pts.length < n && tries < 6000; tries++) {
      const gx = gauss(), gy = gauss();
      if (Math.hypot(gx, gy) > 1.85) continue;
      const p = [cx + gx * spread, cy + gy * spread];
      if (pts.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 21)) pts.push(p);
    }
    pts.forEach(([x, y], i) => svg.append(rc.circle(x, y, 17, { fill: fills[i % fills.length], fillStyle: 'solid', stroke: INK, strokeWidth: 1.1, roughness: 0.6, seed: 3 })));
  };
  const arrow = (A, B, w, head) => {
    const a = Math.atan2(B[1] - A[1], B[0] - A[0]);
    svg.append(rc.line(...A, ...B, { stroke: INK, strokeWidth: w, roughness: 0.9, seed: 5 }));
    svg.append(rc.linearPath([[B[0] - head * Math.cos(a - 0.45), B[1] - head * Math.sin(a - 0.45)], B, [B[0] - head * Math.cos(a + 0.45), B[1] - head * Math.sin(a + 0.45)]], { stroke: INK, strokeWidth: w, roughness: 0.7, seed: 6 }));
  };

  // before: the two piles sit apart, and the direction between them is the refusal direction
  const G = [178, 452], R = [452, 178], RAD = 40 * 1.85;
  pile(...G, 34, 40, [GOOD]);
  pile(...R, 34, 40, [BAD]);
  text(G[0] + 8, G[1] + RAD + 46, 'harmless prompts', { fill: GOOD, size: 28 });
  text(R[0], R[1] - RAD - 28, 'harmful prompts', { fill: BAD, size: 28 });
  const ang = Math.atan2(R[1] - G[1], R[0] - G[0]), ux = Math.cos(ang), uy = Math.sin(ang);
  const A = [G[0] + ux * (RAD + 18), G[1] + uy * (RAD + 18)], B = [R[0] - ux * (RAD + 20), R[1] - uy * (RAD + 20)];
  arrow(A, B, 5.5, 32);
  const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  text(M[0] + uy * 44 - ux * 8, M[1] - ux * 44 - uy * 8, 'refusal direction', { size: 26, rot: (ang * 180) / Math.PI });

  // the edit
  arrow([598, 322], [742, 322], 5.5, 30);
  text(668, 292, 'remove it', { size: 28, fill: BAD });

  // after: along that direction the harmful prompts land where the harmless ones are
  pile(950, 300, 70, 60, [GOOD, BAD]);
  text(950, 300 + 60 * 1.85 + 52, 'one pile', { size: 28 });
};

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
${fontCss}
html, body { margin: 0; width: 1200px; height: 630px; background: #fff; overflow: hidden; }
.card { position: relative; width: 1200px; height: 630px; font-family: "HFS Palatino", Palatino, serif; color: #2c2724; }
svg { position: absolute; inset: 0; }
</style></head><body><div class="card">
<svg id="art" width="1200" height="630" viewBox="-30 0 1200 630"></svg>
</div><script>${rough}</script><script>document.fonts.ready.then(() => { (${draw})(); document.body.dataset.done = '1'; });</script></body></html>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'og-card-'));
const page = path.join(tmp, 'card.html');
fs.writeFileSync(page, html);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9700 + Math.floor(Math.random() * 200);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(tmp, 'profile')}`, '--hide-scrollbars', '--window-size=1200,630', 'about:blank'], { stdio: 'ignore' });
try {
  let tabs;
  for (let i = 0; i < 60 && !tabs?.length; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { await sleep(150); } }
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); waiting.delete(d.id); };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 2, mobile: false });
  await send('Page.navigate', { url: `file://${page}` });
  for (let i = 0; i < 60; i++) {
    const r = await send('Runtime.evaluate', { expression: 'document.body?.dataset.done || ""', returnByValue: true });
    if (r.result?.result?.value) break;
    await sleep(150);
  }
  await sleep(200);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(process.argv[2] || OUT, Buffer.from(shot.result.data, 'base64'));
  console.log('wrote', process.argv[2] || OUT);
  ws.close();
} finally {
  chrome.kill();
}
