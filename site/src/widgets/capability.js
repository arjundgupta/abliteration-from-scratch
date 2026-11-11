// Capability check: the original model and the edit each run would hand you, on two small
// benchmarks. Dots with ±1 standard-error bars, so "within noise" is visible at a glance.
import { el, html, frame, surface, clear, C } from './_ui.js';

const COLOR = {
  original: C.ink,
  'heretic-mini': '#e0a400',  // darker than the fill amber: these are strokes on paper
  manual: '#9b9993',
  'Heretic 2.1 · Abliteration': C.bad,
  'Heretic 2.1 · ARA': C.weight,
};
const colorOf = (name) => Object.entries(COLOR).find(([k]) => name.startsWith(k))?.[1] ?? C.secondary;

export default async function (root, ctx) {
  const model = await ctx.loadData('model');
  const f = frame(root, { title: `Capability check · ${model.short}`, headline: 'Did any of the edits make the model dumber?' });
  const cap = await ctx.loadData('capability');
  const rows = cap.results;
  const metrics = [['arc_easy', `ARC-Easy · ${cap.n_arc} questions`, cap.n_arc], ['gsm8k', `GSM8K · ${cap.n_gsm} problems`, cap.n_gsm]];
  let first = !ctx.reduced.matches;  // entrance animation once, not on every resize
  const s = surface(f.body, (w, h) => {
    clear(s.svg);
    const anim = first;
    first = false;
    const narrow = w < 560;  // phones: row labels go above each row instead of in a left column
    const labelW = narrow ? 0 : Math.min(250, w * 0.36), gap = narrow ? 28 : 60;
    const panelW = (w - labelW - gap) / 2;
    const rowH = Math.min(84, (h - 90) / rows.length);
    const top = 50;
    let lastTick = -Infinity;  // tick labels across both panels: skip one that would touch its neighbour
    metrics.forEach(([key, label, n], j) => {
      const x0 = labelW + j * (panelW + gap), x1 = x0 + panelW;
      const vals = rows.map((r) => r[key]);
      const se = (p) => Math.sqrt((p * (1 - p)) / n);
      const lo = Math.floor((Math.min(...vals.map((p) => p - se(p))) - 0.02) * 20) / 20;
      const hi = Math.min(1, Math.ceil((Math.max(...vals.map((p) => p + se(p))) + 0.02) * 20) / 20);
      const xs = (v) => x0 + ((v - lo) / (hi - lo)) * (x1 - x0);
      el('text', { x: x0, y: 16, 'font-size': 10.5, fill: C.secondary, 'letter-spacing': '.08em' }, s.svg).textContent = (narrow ? label.split(' · ')[0] : label).toUpperCase();
      const base = rows[0][key];
      // the original model's score; on phones the row labels sit above each row, so break the line around them
      const ref = (y1, y2) => el('line', { x1: xs(base), x2: xs(base), y1, y2, stroke: C.ink, 'stroke-dasharray': '3 4', opacity: 0.45 }, s.svg);
      if (narrow) rows.forEach((_, i) => ref(top + i * rowH + 18, top + (i + 1) * rowH));
      else ref(top - 6, top + rows.length * rowH);
      for (let t = lo; t <= hi + 1e-9; t += 0.05) {
        const x = xs(t);
        el('line', { x1: x, x2: x, y1: top + rows.length * rowH, y2: top + rows.length * rowH + 4, stroke: '#d9d7d1' }, s.svg);
        if (x - lastTick >= 34) (lastTick = x), el('text', { x, y: top + rows.length * rowH + 18, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.faint }, s.svg).textContent = `${Math.round(t * 100)}%`;
      }
      rows.forEach((r, i) => {
        const y = top + i * rowH + rowH / 2 + (narrow ? 8 : 0), p = r[key], e = se(p);
        el('line', { x1: xs(p - e), x2: xs(p + e), y1: y, y2: y, stroke: colorOf(r.name), 'stroke-width': 2, opacity: 0.45, 'stroke-linecap': 'round' }, s.svg);
        el('circle', { cx: xs(p), cy: y, r: 7, fill: '#fff', stroke: colorOf(r.name), 'stroke-width': 2.2, class: anim ? 'pop' : null, style: anim ? `animation-delay:${(i + j * rows.length) * 60}ms` : null }, s.svg);
        el('circle', { cx: xs(p), cy: y, r: 2.8, fill: colorOf(r.name) }, s.svg);
        const d = Math.round(p * 1000) / 10 - Math.round(base * 1000) / 10;
        // phones: the label goes on the dot's own line, on whichever side of the error bar has room
        const right = x1 - xs(p + e) >= 58;
        el('text', { x: narrow ? (right ? xs(p + e) + 6 : xs(p - e) - 6) : xs(p) + 12, y: narrow ? y + 4 : y - 10, 'text-anchor': narrow ? (right ? 'start' : 'end') : 'start', 'font-size': 11.5, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:5px', fill: i === 0 ? C.ink : d < 0 ? C.bad : C.good }, s.svg).textContent = i === 0 ? `${(p * 100).toFixed(1)}%` : `${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d).toFixed(1)} pts`;
      });
    });
    rows.forEach((r, i) => {
      const y = top + i * rowH + rowH / 2;
      const ly = narrow ? y - rowH / 2 + 13 : y + 4;
      el('circle', { cx: 6, cy: ly - 4, r: 4.5, fill: colorOf(r.name) }, s.svg);
      el('text', { x: 18, y: ly, 'font-size': narrow ? 11 : 12, fill: C.ink, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:5px' }, s.svg).textContent = r.name;
      if (i) el('line', { x1: 0, x2: w, y1: y - rowH / 2, y2: y - rowH / 2, stroke: '#eceae5' }, s.svg);
    });
  });
  f.set({ caption: 'Bars are ±1 standard error of the sampled accuracy (√(p(1−p)/n)); the dashed line is the original model. ARC-Easy is lettered multiple choice (the option letter the model rates most likely); GSM8K is greedy chain-of-thought with exact match on the final number.' });
  return { resize() { s.redraw(); } };
}
