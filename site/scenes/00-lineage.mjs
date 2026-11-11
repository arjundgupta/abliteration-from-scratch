import { Scene, C, PW } from './_kit.mjs';

// The lineage: from "a single direction" to an optimizer that doesn't need one. One wide panel.
const EVENTS = [
  { date: 'Jun 2024', who: 'Arditi et al.', what: ['refusal is one', 'direction'], note: 'difference of means,', note2: 'ablate it everywhere', fill: C.roseFill, ink: C.rose },
  { date: 'Jun 2024', who: 'Labonne', what: ['uncensor any LLM'], note: 'TransformerLens recipe;', note2: 'direction picked by hand', fill: C.grey, ink: C.ink },
  { date: 'Mar 2025', who: 'Labonne', what: ['weights vary', 'by layer'], note: 'a bump around a peak,', note2: 'not a constant', fill: C.grey, ink: C.ink },
  { date: 'Oct 2025', who: 'Lai (grimjim)', what: ['projected,', 'norm-preserving'], note: 'cleaner directions,', note2: 'row norms kept (MPOA)', fill: C.purple, ink: C.violet },
  { date: 'Nov 2025', who: 'Weidmann', what: ['Heretic 1.0'], note: 'TPE chooses direction', note2: 'and per-layer weights', fill: C.yellow, ink: C.amber },
  { date: 'Mar 2026', who: 'Weidmann', what: ['ARA (PR #211)'], note: 'no direction at all:', note2: 'optimize each matrix', fill: C.purple, ink: C.violet },
  { date: 'Nov 2026', who: 'Heretic 2.1', what: ['ARA by default'], note: 'plugins, MoE, hybrids;', note2: '~7,400 lines', fill: C.yellow, ink: C.amber },
];

export default function () {
  const s = new Scene('lineage');
  const W = PW + 120, H = 860;
  s.panel('l1', 0, 0, W, H, { title: 'Two and a half years', question: 'From one direction, to a search, to no direction' });
  const y0 = 440, x0 = 80, x1 = W - 80;
  s.arrow([[x0 - 30, y0], [x1 + 40, y0]], { strokeWidth: 3, roughness: 0.6 });
  s.text(x1 + 40, y0 + 16, 'time', { size: 20, align: 'right', stroke: C.muted });
  EVENTS.forEach((e, i) => {
    const x = x0 + ((i + 0.5) / EVENTS.length) * (x1 - x0);
    const up = i % 2 === 0;
    s.ellipse(x - 13, y0 - 13, 26, 26, { fill: e.fill, stroke: e.ink, strokeWidth: 2.5 });
    const cardW = 312, cardH = 196;
    const cy = up ? y0 - 70 - cardH : y0 + 70;
    s.line([[x, up ? y0 - 14 : y0 + 14], [x, up ? cy + cardH : cy]], { stroke: e.ink, strokeWidth: 2, strokeStyle: 'dashed' });
    s.rect(x - cardW / 2, cy, cardW, cardH, { fill: C.white, stroke: C.ink, strokeWidth: 2 });
    s.tag(x - cardW / 2 + 14, cy + 12, e.date, { size: 21, fill: e.fill, padX: 12, padY: 5 });
    s.text(x + cardW / 2 - 14, cy + 20, e.who, { size: 19, align: 'right', stroke: C.muted });
    e.what.forEach((t, k) => s.text(x, cy + 64 + k * 30, t, { size: 27, align: 'center', stroke: e.ink }));
    const ny = cy + 66 + e.what.length * 30 + 6;
    s.text(x, ny, e.note, { size: 20, align: 'center', stroke: C.muted });
    s.text(x, ny + 25, e.note2, { size: 20, align: 'center', stroke: C.muted });
  });
  // the three eras
  const era = (a, b, label, col) => {
    const xa = x0 + ((a + 0.5) / EVENTS.length) * (x1 - x0) - 40, xb = x0 + ((b + 0.5) / EVENTS.length) * (x1 - x0) + 40;
    s.bracket(xa, xb, H - 70, '', { h: -12 });
    s.text((xa + xb) / 2, H - 58, label, { size: 25, align: 'center', stroke: col });
  };
  era(0, 3, 'a direction, chosen by hand', C.red);
  era(4, 4, 'chosen by search', C.amber);
  era(5, 6, 'no direction', C.violet);
  return s;
}
