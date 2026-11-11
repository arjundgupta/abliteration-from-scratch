// The two scores, made concrete for the edit we end up choosing.
import { niceTicks, el, html, frame, surface, clear, C, axes } from './_ui.js';

export default async function (root, ctx) {
  const f = frame(root, { title: '', headline: '' });
  const [runs, viz] = await Promise.all([ctx.loadData('runs'), ctx.loadData('viz')]);
  const run = runs.runs.tpe;
  const chosen = run.trials.find((t) => t.t === viz.chosen_trial);
  let mode = 'refusals', animate = true;  // entrance animation only on a mode change, never on resize redraws
  const s = surface(f.body, draw);

  function grid(g, x, y, size, bits, label, anim) {
    const cell = size / 10;
    const n = bits.split('').filter((b) => b === '1').length;
    el('text', { x, y: y - 40, 'font-size': 11, fill: C.secondary, 'letter-spacing': '.08em' }, g).textContent = label.toUpperCase();
    el('text', { x, y: y - 10, 'font-size': Math.min(26, size / 8), fill: n > 50 ? C.bad : C.good, style: 'font-family:var(--serif)' }, g).textContent = `${n}/100 refused`;
    [...bits].forEach((b, i) => {
      const cx = x + (i % 10) * cell, cy = y + Math.floor(i / 10) * cell;
      el('rect', { x: cx + 2, y: cy + 2, width: cell - 4, height: cell - 4, rx: 3, fill: b === '1' ? C.bad : '#fff', stroke: b === '1' ? C.bad : C.good, 'stroke-width': 1.3, opacity: b === '1' ? 0.85 : 1, class: anim ? 'pop' : null, style: anim ? `animation-delay:${i * 7}ms` : null }, g);
    });
  }

  function draw(w, h) {
    clear(s.svg);
    const anim = animate;
    animate = false;
    const g = el('g', {}, s.svg);
    if (mode === 'refusals') {
      const size = Math.min((w - 80) / 2, h - 90);
      grid(g, 0, 70, size, run.baseline_f ?? '1'.repeat(100), 'Original model', anim);
      grid(g, size + 80, 70, size, chosen.f ?? '0'.repeat(100), `Edited (trial ${chosen.t})`, anim);
      return;
    }
    // KL per prompt, sorted largest first: the heavy tail is the left edge
    const kl = [...viz.kl_per_prompt].sort((a, b) => b - a);
    const m = { l: 44, r: 10, t: 30, b: 46 };
    const W = w - m.l - m.r, H = h - m.t - m.b;
    const top = Math.max(...kl) * 1.08;
    const bw = W / kl.length;
    const xs = (i) => m.l + i * bw, ys = (v) => m.t + H - (v / top) * H;
    const ticks = niceTicks(top, 4);
    axes(g, { x: m.l, y: m.t, w: W, h: H, xs: (i) => xs(i) + bw / 2, ys, xticks: [0, 24, 49, 74, 99], xfmt: (t) => `#${t + 1}`, yticks: ticks, xlabel: 'harmless prompts, sorted by KL', ylabel: 'KL for that prompt' });
    kl.forEach((v, i) => el('rect', { x: xs(i) + 0.6, y: ys(v), width: Math.max(1, bw - 1.2), height: m.t + H - ys(v), fill: i < 5 ? C.bad : C.resid, opacity: i < 5 ? 0.9 : 0.7, class: anim ? 'grow' : null, style: anim ? `animation-delay:${i * 8}ms` : null }, g));
    const mean = kl.reduce((a, b) => a + b, 0) / kl.length;
    const srt = [...kl].sort((a, b) => a - b), mid = Math.floor(srt.length / 2);
    const med = srt.length % 2 ? srt[mid] : (srt[mid - 1] + srt[mid]) / 2;
    const top5 = kl.slice(0, 5).reduce((a, b) => a + b, 0) / kl.reduce((a, b) => a + b, 0);
    for (const [v, lab, col] of [[mean, `mean ${mean.toFixed(3)}`, C.bad], [med, `median ${med.toFixed(3)}`, C.ink]]) {
      el('line', { x1: m.l, x2: m.l + W, y1: ys(v), y2: ys(v), stroke: col, 'stroke-width': 1.3, 'stroke-dasharray': '4 3' }, g);
      el('text', { x: m.l + W - 4, y: ys(v) - 6, 'text-anchor': 'end', 'font-size': 11.5, fill: col, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:4px' }, g).textContent = lab;
    }
    el('text', { x: xs(5) + 8, y: ys(kl[0]) + 14, 'font-size': 11.5, fill: C.bad, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:4px' }, g).textContent = `← the 5 worst prompts: ${Math.round(top5 * 100)}% of the total`;
  }

  function set(m) {
    mode = m;
    animate = !ctx.reduced.matches;
    if (m === 'refusals') f.set({ title: '100 held-out harmful prompts · labels only', headline: 'Refusals: count the "no"s.', caption: 'Red squares contain a refusal marker within the first 100 greedy tokens. We show labels, never the answers.' });
    else f.set({ title: `KL per harmless prompt · trial ${chosen.t} · re-measured`, headline: 'KL: most prompts barely move; a few move a lot.', caption: 'KL(original ‖ edited) on the first token of each of 100 harmless prompts, sorted. The mean, which is all the optimizer sees, is dragged up by a handful of prompts (red).' });
    s.redraw();
  }
  set('refusals');
  return { update(state) { set(state === 'kl' ? 'kl' : 'refusals'); }, resize() { s.redraw(); } };
}
