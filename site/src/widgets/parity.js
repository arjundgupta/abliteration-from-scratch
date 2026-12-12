// Parity: trials where Heretic 2.1 and heretic-mini (with Optuna's sampler, same seed) received
// identical parameters. Each dot is one such trial, scored once by each implementation.
import { plotFrame, axes, ink, note, arrow } from './_plot.js';
import { el, html, surface, clear, C, pills } from './_ui.js';

export default async function (root, ctx) {
  const [parity, model] = await Promise.all([ctx.loadData('parity'), ctx.loadData('model')]);
  const P = parity.pairs;
  const f = plotFrame(root, { title: `Parity check · ${model.short} · ${P.length} trials with identical parameters`, headline: '' });
  let metric = 'r';
  const bar = html('div', { class: 'toolbar' }, f.body);
  const tabs = pills(bar, [['r', 'Refusals'], ['kl', 'KL divergence']], (m) => { metric = m; s.redraw(); });
  tabs.set('r');
  html('span', { class: 'hand' }, bar, P.length + ' matched trials');
  const s = surface(html('div', { class: 'plot' }, f.body), (w, h) => {
    clear(s.svg);
    const size = Math.min(w - 66, h - 83), m = { l: Math.max(45, (w - size) / 2), t: 35 };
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
    axes(s.svg, { x: m.l, y: m.t, w: size, h: size, xs, ys, xticks: ticks, yticks: ticks, xfmt: fmt, yfmt: fmt, xlabel: `Heretic 2.1 ${log ? '(log)' : ''}`, ylabel: log ? 'heretic-mini (log)' : 'heretic-mini' });
    el('line', { x1: xs(lo), y1: ys(lo), x2: xs(hi), y2: ys(hi), stroke: C.ink, 'stroke-dasharray': '4 4', opacity: 0.5 }, s.svg);
    for (const p of P) {
      el('circle', { cx: xs(p[key[0]]), cy: ys(p[key[1]]), r: 7, fill: '#fff', stroke: C.opt, 'stroke-width': 2 }, s.svg);
      el('circle', { cx: xs(p[key[0]]), cy: ys(p[key[1]]), r: 2.8, fill: C.optInk }, s.svg);
    }
    const lx = m.l + size * .52, ly = m.t + size * .82;
    note(s.svg, lx, ly, 'Equal scores', ink.muted, 'start', 14);
    arrow(s.svg, lx + 10, ly - 14, m.l + size * .41, m.t + size * .61, ink.muted, -10);
  });
  f.set({ caption: 'Each dot compares the same edit scored by both implementations. Overlapping dots share a score.' });
  return { update(state) { metric = state === 'kl' ? 'kl' : 'r'; tabs.set(metric); s.redraw(); }, resize() { s.redraw(); } };
}
