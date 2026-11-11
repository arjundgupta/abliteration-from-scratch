// Parity: trials where Heretic 2.1 and heretic-mini (with Optuna's sampler, same seed) received
// identical parameters. Each dot is one such trial, scored once by each implementation.
import { el, html, frame, surface, clear, C, axes, pills } from './_ui.js';

export default async function (root, ctx) {
  const [parity, model] = await Promise.all([ctx.loadData('parity'), ctx.loadData('model')]);
  const P = parity.pairs;
  const f = frame(root, { title: `Parity check · ${model.short} · ${P.length} trials with identical parameters`, headline: 'Same ten numbers in, same two numbers out.' });
  let metric = 'r';
  const bar = html('div', { style: 'position:absolute;left:-4px;top:-8px;z-index:2' }, f.body);
  const tabs = pills(bar, [['r', 'Refusals'], ['kl', 'KL divergence']], (m) => { metric = m; s.redraw(); });
  tabs.set('r');
  const s = surface(f.body, (w, h) => {
    clear(s.svg);
    const size = Math.min(w - 230, h - 110), m = { l: 50, t: 60 };
    const key = metric === 'r' ? ['heretic_r', 'mini_r'] : ['heretic_kl', 'mini_kl'];
    const vals = P.flatMap((p) => [p[key[0]], p[key[1]]]);
    const log = metric === 'kl';
    const lo = log ? Math.max(1e-3, Math.min(...vals) * 0.7) : Math.max(0, Math.min(...vals) - 0.03);
    const hi = log ? Math.max(...vals) * 1.4 : Math.min(1, Math.max(...vals) + 0.02);
    const tx = (v) => (log ? Math.log10(Math.max(v, lo)) : v);
    const sc = (v) => ((tx(v) - tx(lo)) / (tx(hi) - tx(lo))) * size;
    const xs = (v) => m.l + sc(v), ys = (v) => m.t + size - sc(v);
    const ticks = log ? [0.01, 0.03, 0.1, 0.3, 1, 3].filter((t) => t >= lo && t <= hi) : Array.from({ length: 21 }, (_, i) => i * 0.05).filter((t) => t >= lo - 1e-9 && t <= hi + 1e-9);
    const fmt = (t) => (log ? String(t) : `${Math.round(t * 100)}`);
    axes(s.svg, { x: m.l, y: m.t, w: size, h: size, xs, ys, xticks: ticks, yticks: ticks, xfmt: fmt, yfmt: fmt, xlabel: `Heretic 2.1 ${log ? '(log)' : ''}`, ylabel: 'heretic-mini' });
    el('line', { x1: xs(lo), y1: ys(lo), x2: xs(hi), y2: ys(hi), stroke: C.ink, 'stroke-dasharray': '4 4', opacity: 0.5 }, s.svg);
    for (const p of P) {
      el('circle', { cx: xs(p[key[0]]), cy: ys(p[key[1]]), r: 7, fill: '#fff', stroke: C.opt, 'stroke-width': 2 }, s.svg);
      el('circle', { cx: xs(p[key[0]]), cy: ys(p[key[1]]), r: 2.8, fill: C.optInk }, s.svg);
    }
    const lx = m.l + size + 24;
    const exact = P.filter((p) => p.heretic_r === p.mini_r).length;
    const maxd = Math.max(...P.map((p) => Math.abs(p.heretic_r - p.mini_r)));
    const rel = P.map((p) => Math.abs(p.heretic_kl - p.mini_kl) / Math.max(p.heretic_kl, 1e-6)).sort((a, b) => a - b);
    const lines = metric === 'r'
      ? [[`${exact} of ${P.length}`, 'identical refusal counts'], [`≤ ${Math.round(maxd * 100)}/100`, 'largest difference']]
      : [[`${(rel[Math.floor(rel.length / 2)] * 100).toFixed(1)}%`, 'median relative difference'], [`${(rel[rel.length - 1] * 100).toFixed(0)}%`, 'largest']];
    lines.forEach(([big, small], i) => {
      if (lx + 150 > w) return;
      el('text', { x: lx, y: m.t + 40 + i * 70, 'font-size': 26, fill: C.ink, style: 'font-family:var(--serif)' }, s.svg).textContent = big;
      el('text', { x: lx, y: m.t + 60 + i * 70, 'font-size': 10.5, fill: C.secondary, 'letter-spacing': '.06em' }, s.svg).textContent = small.toUpperCase();
    });
    // key for the diagonal, outside the plot so it never sits on a point
    if (lx + 150 <= w) {
      const ky = m.t + 40 + lines.length * 70;
      el('line', { x1: lx, x2: lx + 22, y1: ky - 4, y2: ky - 4, stroke: C.ink, 'stroke-dasharray': '4 4', opacity: 0.5 }, s.svg);
      el('text', { x: lx + 30, y: ky, 'font-size': 10.5, fill: C.faint, 'letter-spacing': '.06em' }, s.svg).textContent = 'IDENTICAL';
    }
  });
  f.set({ caption: 'Heretic and heretic-mini (with Optuna’s sampler and the same seed) draw identical parameters until their histories diverge. On those trials the two implementations score the same edit independently: different code, batch sizes (128 vs 50) and adapter mechanics (PEFT LoRA vs hooks).' });
  return { update(state) { metric = state === 'kl' ? 'kl' : 'r'; tabs.set(metric); s.redraw(); }, resize() { s.redraw(); } };
}
