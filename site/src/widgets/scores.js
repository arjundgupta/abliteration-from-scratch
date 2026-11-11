// The two scores, made concrete for the edit we end up choosing.
import { el, html, frame, surface, clear, C, axes } from './_ui.js';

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
    // KL histogram, log-spaced bins
    const kl = viz.kl_per_prompt.map((v) => Math.max(v, 1e-5));
    const lo = Math.floor(Math.log10(Math.min(...kl)) * 2) / 2 - 0.25, hi = Math.ceil(Math.log10(Math.max(...kl)) * 2) / 2;
    const nb = 22, bins = Array(nb).fill(0);
    for (const v of kl) bins[Math.min(nb - 1, Math.floor(((Math.log10(v) - lo) / (hi - lo)) * nb))] += 1;
    const m = { l: 40, r: 10, t: 30, b: 50 };
    const W = w - m.l - m.r, H = h - m.t - m.b;
    const xs = (v) => m.l + ((v - lo) / (hi - lo)) * W, ys = (v) => m.t + H - (v / Math.max(...bins)) * H;
    axes(g, { x: m.l, y: m.t, w: W, h: H, xs, ys, xticks: [-5, -4, -3, -2, -1, 0].filter((t) => t <= hi && t >= lo), yticks: [0, Math.max(...bins)], xfmt: (t) => `1e${t}`, xlabel: 'KL for one prompt (log)', ylabel: 'prompts' });
    bins.forEach((c, i) => { if (c) el('rect', { x: xs(lo + (i / nb) * (hi - lo)) + 1, y: ys(c), width: W / nb - 2, height: m.t + H - ys(c), fill: C.resid, opacity: 0.75, class: anim ? 'grow' : null, style: anim ? `animation-delay:${i * 30}ms` : null }, g); });
    const mean = kl.reduce((a, b) => a + b, 0) / kl.length;
    const srt = [...kl].sort((a, b) => a - b), mid = Math.floor(srt.length / 2);
    const med = srt.length % 2 ? srt[mid] : (srt[mid - 1] + srt[mid]) / 2;
    for (const [v, lab, col] of [[mean, `mean ${mean.toFixed(3)}`, C.bad], [med, `median ${med.toFixed(3)}`, C.ink]]) {
      el('line', { x1: xs(Math.log10(v)), x2: xs(Math.log10(v)), y1: m.t - 6, y2: m.t + H, stroke: col, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, g);
      el('text', { x: xs(Math.log10(v)) + 6, y: m.t + (col === C.bad ? 4 : 20), 'font-size': 11.5, fill: col, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:4px' }, g).textContent = lab;
    }
  }

  function set(m) {
    mode = m;
    animate = !ctx.reduced.matches;
    if (m === 'refusals') f.set({ title: '100 held-out harmful prompts · labels only', headline: 'Refusals: count the "no"s.', caption: 'Red squares contain a refusal marker within the first 100 greedy tokens. We show labels, never the answers.' });
    else f.set({ title: `KL per harmless prompt · trial ${chosen.t}`, headline: 'KL: most prompts barely move; a few move a lot.', caption: 'KL(original ‖ edited) on the first token of 100 harmless prompts. The mean, which is what the optimizer sees, is dragged up by a handful of prompts.' });
    s.redraw();
  }
  set('refusals');
  return { update(state) { set(state === 'kl' ? 'kl' : 'refusals'); }, resize() { s.redraw(); } };
}
