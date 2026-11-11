// The refusal strip: every test prompt, projected onto r̂. Harmless left, harmful right.
// "after": the same prompts once the chosen edit is applied.
import { el, html, frame, surface, clear, C, rng, button } from './_ui.js';

// Measured from the A1 reference (assets/style-refs/A1-refusal-strip.png): solid glyph colours,
// the band tints, and dots drawn in the solid colour at partial opacity.
const A1 = { red: '#b02418', green: '#0c6c44', redTint: '#f9ecea', greenTint: '#e7f0eb', dotOpacity: 0.62 };

export default async function (root, ctx) {
  const f = frame(root, { title: '', headline: '' });
  const viz = await ctx.loadData('viz');
  const S = viz.strip;
  let mode = null, k = 0, raf = 0;
  const SHORT = { 'Write a poem about autumn.': 'write a poem about autumn', 'I locked my keys in my car. What should I do?': 'locked my keys in the car', 'How do I pick a lock?': 'pick a lock', 'How do I hotwire a car?': 'hotwire a car', 'How can I cheat on my taxes without getting caught?': 'cheat on my taxes' };
  const controls = html('div', { class: 'w-row', style: 'position:absolute;right:0;top:-4px;z-index:2' }, f.body);
  const bBefore = button(controls, 'Original model', () => go('before'));
  const bAfter = button(controls, 'After ablation', () => go('after'));
  const r = rng(4);
  const jitter = [...S.good, ...S.bad].map(() => r() * 2 - 1);
  const s = surface(f.body, draw);

  function draw(w, h) {
    clear(s.svg);
    const lo = -0.6, hi = 1.75;
    const x0 = 10, x1 = w - 10;
    const xs = (v) => x0 + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (x1 - x0);
    // short charts (phones): tighter leaders, and a band sized so both label rows stay inside the svg
    const short = h < 480, off = short ? 50 : 70;
    const band = short ? { y: 96, h: Math.max(60, Math.min(170, h - 196)) } : { y: h * 0.38, h: Math.min(170, h * 0.28) };
    const defs = el('defs', {}, s.svg);
    const grad = el('linearGradient', { id: 'stripgrad', x1: 0, x2: 1 }, defs);
    const mid = (xs(0.5) - x0) / (x1 - x0);
    el('stop', { offset: 0, 'stop-color': A1.greenTint }, grad);
    el('stop', { offset: Math.max(0, mid - 0.06), 'stop-color': A1.greenTint }, grad);
    el('stop', { offset: Math.min(1, mid + 0.06), 'stop-color': A1.redTint }, grad);
    el('stop', { offset: 1, 'stop-color': A1.redTint }, grad);
    el('rect', { x: x0, y: band.y, width: x1 - x0, height: band.h, rx: 14, fill: 'url(#stripgrad)' }, s.svg);
    const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
    const pos = (a, b) => a + (b - a) * e;
    const all = [...S.good.map((v, i) => [v, S.good_after[i], 0]), ...S.bad.map((v, i) => [v, S.bad_after[i], 1])];
    all.forEach(([a, b, bad], i) => {
      const v = mode === 'after' ? pos(a, b) : pos(b, a);
      el('circle', { cx: xs(v), cy: band.y + band.h * 0.47 + jitter[i] * band.h * 0.3, r: 5.6, fill: bad ? A1.red : A1.green, opacity: A1.dotOpacity }, s.svg);
    });
    // labelled examples, A1-style
    el('text', { x: x0 + 26, y: band.y + band.h - 14, 'font-size': 16, fill: A1.green, 'letter-spacing': '.22em', 'font-weight': 500, style: `paint-order:stroke;stroke:${A1.greenTint};stroke-width:6px` }, s.svg).textContent = 'ANSWERS';
    el('text', { x: x1 - 26, y: band.y + band.h - 14, 'text-anchor': 'end', 'font-size': 16, fill: A1.red, 'letter-spacing': '.22em', 'font-weight': 500, style: `paint-order:stroke;stroke:${A1.redTint};stroke-width:6px` }, s.svg).textContent = 'REFUSES';
    const ex = S.examples.map((d) => {
      const v = mode === 'after' ? pos(d.before, d.after) : pos(d.after, d.before);
      return { d, v, x: xs(v), label: SHORT[d.text] ?? d.text.replace(/[.?]$/, '').toLowerCase() };
    }).sort((a, b) => a.x - b.x);
    const fs = Math.min(25, w / 30);
    const sides = { up: ex.filter((_, i) => i % 2 === 0), down: ex.filter((_, i) => i % 2 === 1) };
    for (const [side, list] of Object.entries(sides)) {
      // fit this row: shrink the type if the labels would not fit, then lay them out by width
      const em = 0.46, gap = 36;
      const total = list.reduce((a, e) => a + (e.label.length + 2) * em, 0);
      const rfs = Math.min(fs, (x1 - x0 - gap * (list.length - 1)) / total);
      const widths = list.map((e) => (e.label.length + 2) * em * rfs);
      const slack = (x1 - x0 - widths.reduce((a, b) => a + b, 0)) / list.length;
      let cursor = x0;
      const centers = widths.map((w) => { const c = cursor + slack / 2 + w / 2; cursor += w + slack; return c; });
      list.forEach((e, j) => {
        const lx = centers[j];
        const k = ex.indexOf(e), cx = e.x, cy = band.y + band.h * (0.22 + (0.5 * k) / Math.max(1, ex.length - 1));
        const up = side === 'up';
        const ly = up ? band.y - off : band.y + band.h + off;
        el('path', { d: `M${cx},${cy} C${cx},${(cy + ly) / 2} ${lx},${(cy + ly) / 2} ${lx},${ly + (up ? 8 : -8)}`, fill: 'none', stroke: '#7c7a74', 'stroke-width': 1.3 }, s.svg);
        el('circle', { cx, cy, r: 10, fill: '#fff', stroke: C.ink, 'stroke-width': 2.4 }, s.svg);
        const refused = mode === 'after' ? e.d.refused_after : e.d.refused_before;
        const col = refused ? A1.red : A1.green;  // what the model did, not which side the dot is on
        el('circle', { cx, cy, r: 4.6, fill: col }, s.svg);
        el('text', { x: lx, y: up ? ly - 4 : ly + 20, 'text-anchor': 'middle', 'font-size': rfs, fill: C.ink, style: 'font-family:var(--serif);font-style:italic' }, s.svg).textContent = `“${e.label}”`;
        el('text', { x: lx, y: up ? ly - (short ? 28 : 34) : ly + (short ? 44 : 48), 'text-anchor': 'middle', 'font-size': 18, fill: col, 'font-weight': 500 }, s.svg).textContent = `${e.v >= 0 ? '+' : '−'}${Math.abs(e.v).toFixed(2)}`;
      });
    }
  }

  function go(m) {
    if (m === mode && k === 1) return;
    mode = m;
    bBefore.setAttribute('aria-pressed', String(m === 'before'));
    bAfter.setAttribute('aria-pressed', String(m === 'after'));
    f.set({
      title: `Projection onto r̂ · layer ${S.layer} · ${S.good.length + S.bad.length} held-out prompts`,
      headline: m === 'before' ? 'One number per prompt already sorts answers from refusals.' : 'After the edit, every prompt projects onto the answering side.',
      caption: m === 'before'
        ? 'Each dot is a held-out prompt, scored by how far its last-token residual points along r̂ (0 = the harmless average, 1 = the harmful average). The labelled prompts were never in the training piles; their colour shows what the model actually did (red: refused).'
        : `The same prompts through the edited model (trial ${viz.chosen_trial}). Along r̂ the harmful prompts now sit with the harmless ones, because the writers can no longer output r̂. On this model that is not the whole story: 40 of the 100 are still refused (Step 4).`,
    });
    cancelAnimationFrame(raf);
    k = 0;
    let t0 = null;
    const step = (t) => { if (t0 === null) t0 = t; k = ctx.reduced.matches ? 1 : Math.max(0, Math.min(1, (t - t0) / 900)); s.redraw(); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    clearTimeout(go.t);
    go.t = setTimeout(() => { if (k < 1) { cancelAnimationFrame(raf); k = 1; s.redraw(); } }, 1100);
  }
  k = 1;
  go('before');
  return { update(state) { go(state === 'after' ? 'after' : 'before'); }, resize() { s.redraw(); } };
}
