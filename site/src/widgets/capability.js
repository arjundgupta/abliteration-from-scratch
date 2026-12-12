// Benchmark accuracy with ±1 standard error. Both plots share the same rows.
import { el, surface, clear } from './_ui.js';
import { ink, note, plotFrame, stroke } from './_plot.js';

export default async function (root, ctx) {
  const cap = await ctx.loadData('capability');
  const rows = cap.results;
  const f = plotFrame(root, { title: 'Capability check', headline: '',
    caption: 'Each bar spans one standard error on either side of the accuracy. Dashed lines mark the original model. Changes are in percentage points.' });
  const metrics = [['arc_easy', 'ARC-Easy', cap.n_arc], ['gsm8k', 'GSM8K', cap.n_gsm]];
  const color = name => name.startsWith('original') ? ink.black : name.startsWith('manual') ? ink.muted
    : name.startsWith('heretic-mini') ? '#cf8a00' : name.includes('ARA') ? ink.violet : ink.red;
  const shortName = name => name.startsWith('original') ? 'Original' : name.startsWith('manual') ? 'Manual'
    : name.startsWith('heretic-mini') ? 'Our TPE' : name.includes('ARA') ? 'ARA' : 'Abliteration';
  const s = surface(f.body, (w, h) => {
    const g = s.svg;
    clear(g);
    const left = Math.max(108, w * .24), gap = 32, top = 52;
    const width = (w - left - gap - 18) / 2, rowH = (h - top - 30) / rows.length;
    const bottom = top + rows.length * rowH;
    rows.forEach((r, i) => {
      const y = top + rowH * i;
      stroke(g, `M1,${y} H${w - 2}`, ink.grid, .8);
      const label = note(g, 3, y + rowH / 2 + 5, shortName(r.name), color(r.name), 'start', w < 540 ? 14 : 16);
      el('title', {}, label).textContent = r.name;
    });
    metrics.forEach(([key, label, n], j) => {
      const x = left + (width + gap) * j, base = rows[0][key];
      const se = p => Math.sqrt(p * (1 - p) / n);
      const lo = Math.floor((Math.min(...rows.map(r => r[key] - se(r[key]))) - .02) * 20) / 20;
      const hi = Math.min(1, Math.ceil((Math.max(...rows.map(r => r[key] + se(r[key]))) + .02) * 20) / 20);
      const xs = v => x + (v - lo) / (hi - lo) * width;
      const tick = (pos, y, text, col = ink.muted) => {
        el('text', { x: pos, y, 'font-size': 12.5, 'text-anchor': 'middle', fill: col }, g).textContent = text;
      };
      note(g, x + width / 2, 18, label, ink.black, 'middle', 16);
      tick(x + width / 2, 38, `${n} questions`);
      stroke(g, `M${xs(base)},${top} V${bottom}`, ink.grey, 1.2, { 'stroke-dasharray': '3 4' });
      stroke(g, `M${x},${bottom} h${width}`, ink.muted, 1);
      const step = width / ((hi - lo) / .05) < 38 ? .10 : .05;
      for (let v = lo; v <= hi + 1e-9; v += step) {
        tick(xs(v), bottom + 20, Math.round(v * 100) + '%');
      }
      rows.forEach((r, i) => {
        const y = top + rowH * (i + .5) + 8, p = r[key], err = se(p), col = color(r.name);
        const d = Math.round((p - base) * 1000) / 10;
        const label = i ? `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d).toFixed(1)} pts` : `${(p * 100).toFixed(1)}%`;
        stroke(g, `M${xs(p - err)},${y} H${xs(p + err)}`, col, 2, { opacity: .65 });
        const dot = el('circle', { cx: xs(p), cy: y, r: 4.5, fill: col, stroke: '#fff', 'stroke-width': 1.2 }, g);
        el('title', {}, dot).textContent = `${r.name} · ${(p * 100).toFixed(1)}%`;
        tick(xs(p), y - 10, label, col);
        g.lastChild.style.cssText = 'paint-order:stroke;stroke:white;stroke-width:4px';
      });
    });
  });
  return { resize: s.redraw };
}
