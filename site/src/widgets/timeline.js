// Lineage: from "a single direction" to an optimizer that doesn't need one.
import { el, frame, surface, clear, C } from './_ui.js';

const EVENTS = [
  { date: 'Jun 2024', who: 'Arditi et al.', what: 'refusal is one direction', note: 'difference of means', tone: C.bad },
  { date: 'Jun 2024', who: 'Labonne', what: 'uncensor any LLM', note: 'pick a layer by hand', tone: C.secondary },
  { date: 'Mar 2025', who: 'Labonne', what: 'weights vary by layer', note: 'a bump, not a constant', tone: C.secondary },
  { date: 'Oct 2025', who: 'Lai', what: 'a cleaner projection', note: 'norm-preserving too', tone: C.weight },
  { date: 'Nov 2025', who: 'Weidmann', what: 'Heretic 1.0', note: 'an optimizer decides', tone: C.optInk },
  { date: 'Mar 2026', who: 'Weidmann', what: 'ARA (PR #211)', note: 'no direction at all', tone: C.weight },
  { date: 'Nov 2026', who: 'Heretic 2.1', what: 'ARA by default', note: 'plugins, 7k lines', tone: C.optInk },
];

export default function (root) {
  const f = frame(root, { title: 'Two and a half years', headline: 'From one direction, to a search, to no direction.' });
  const s = surface(f.body, (w, h) => {
    clear(s.svg);
    const y0 = h * 0.5, x0 = 50, x1 = w - 50;
    el('line', { x1: x0, x2: x1, y1: y0, y2: y0, stroke: C.ink, 'stroke-width': 1.2 }, s.svg);
    EVENTS.forEach((e, i) => {
      const x = x0 + ((i + 0.5) / EVENTS.length) * (x1 - x0);
      const up = i % 2 === 0;
      const ty = up ? y0 - h * 0.3 : y0 + h * 0.24;
      el('path', { d: `M${x},${y0} C${x},${(y0 + ty) / 2} ${x},${(y0 + ty) / 2} ${x},${ty + (up ? 22 : -26)}`, stroke: '#7c7a74', fill: 'none', 'stroke-width': 1.2 }, s.svg);
      el('circle', { cx: x, cy: y0, r: 8, fill: '#fff', stroke: C.ink, 'stroke-width': 2 }, s.svg);
      el('circle', { cx: x, cy: y0, r: 3.5, fill: e.tone }, s.svg);
      const g = el('g', { 'text-anchor': 'middle' }, s.svg);
      const base = up ? ty - 62 : ty;
      el('text', { x, y: base, 'font-size': 11, fill: e.tone, 'letter-spacing': '.04em' }, g).textContent = e.date.toUpperCase();
      const t = el('text', { x, y: base + 22, 'font-size': 16, fill: C.ink, style: 'font-family:var(--serif);font-style:italic' }, g);
      t.textContent = `“${e.what}”`;
      el('text', { x, y: base + 40, 'font-size': 10.5, fill: C.secondary, 'letter-spacing': '.04em' }, g).textContent = e.who.toUpperCase();
      el('text', { x, y: base + 56, 'font-size': 10.5, fill: C.faint }, g).textContent = e.note;
    });
  });
  f.set({ caption: 'Each step removed a human decision. Heretic 1.0 automated the choice of direction and per-layer weights; ARA, its new default, drops the idea of a single direction altogether.' });
  return { resize: () => s.redraw() };
}
