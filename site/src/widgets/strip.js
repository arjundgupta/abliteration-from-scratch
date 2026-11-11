// The refusal strip: every test prompt, projected onto r̂. Harmless left, harmful right.
// "after": the same prompts once the chosen edit is applied.
import { el, html, frame, surface, clear, C, rng, button } from './_ui.js';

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
    const band = { y: h * 0.4, h: Math.min(160, h * 0.26) };
    const defs = el('defs', {}, s.svg);
    const grad = el('linearGradient', { id: 'stripgrad', x1: 0, x2: 1 }, defs);
    const mid = (xs(0.5) - x0) / (x1 - x0);
    el('stop', { offset: 0, 'stop-color': '#e6efe9' }, grad);
    el('stop', { offset: Math.max(0, mid - 0.06), 'stop-color': '#e6efe9' }, grad);
    el('stop', { offset: Math.min(1, mid + 0.06), 'stop-color': '#f8e9e7' }, grad);
    el('stop', { offset: 1, 'stop-color': '#f8e9e7' }, grad);
    el('rect', { x: x0, y: band.y, width: x1 - x0, height: band.h, rx: 14, fill: 'url(#stripgrad)' }, s.svg);
    el('text', { x: x0 + 26, y: band.y + band.h - 18, 'font-size': 13, fill: C.good, 'letter-spacing': '.22em', 'font-weight': 500 }, s.svg).textContent = 'ANSWERS';
    el('text', { x: x1 - 26, y: band.y + band.h - 18, 'text-anchor': 'end', 'font-size': 13, fill: C.bad, 'letter-spacing': '.22em', 'font-weight': 500 }, s.svg).textContent = 'REFUSES';
    const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
    const pos = (a, b) => a + (b - a) * e;
    const all = [...S.good.map((v, i) => [v, S.good_after[i], 0]), ...S.bad.map((v, i) => [v, S.bad_after[i], 1])];
    all.forEach(([a, b, bad], i) => {
      const v = mode === 'after' ? pos(a, b) : pos(b, a);
      el('circle', { cx: xs(v), cy: band.y + band.h * 0.47 + jitter[i] * band.h * 0.3, r: 5.2, fill: bad ? C.bad : C.good, opacity: 0.5 }, s.svg);
    });
    // labelled examples, A1-style
    const ex = S.examples.map((d) => {
      const v = mode === 'after' ? pos(d.before, d.after) : pos(d.after, d.before);
      return { d, v, x: xs(v), label: SHORT[d.text] ?? d.text.replace(/[.?]$/, '').toLowerCase() };
    }).sort((a, b) => a.x - b.x);
    const fs = Math.min(19, w / 40);
    const sides = { up: ex.filter((_, i) => i % 2 === 0), down: ex.filter((_, i) => i % 2 === 1) };
    for (const [side, list] of Object.entries(sides)) {
      list.forEach((e, j) => {
        const lx = x0 + ((j + 0.5) / list.length) * (x1 - x0);
        const cx = e.x, cy = band.y + band.h * 0.47;
        const up = side === 'up';
        const ly = up ? band.y - 58 : band.y + band.h + 58;
        el('path', { d: `M${cx},${cy} C${cx},${(cy + ly) / 2} ${lx},${(cy + ly) / 2} ${lx},${ly + (up ? 8 : -8)}`, fill: 'none', stroke: '#7c7a74', 'stroke-width': 1.3 }, s.svg);
        el('circle', { cx, cy, r: 10, fill: '#fff', stroke: C.ink, 'stroke-width': 2.4 }, s.svg);
        const col = e.v > 0.5 ? C.bad : C.good;
        el('circle', { cx, cy, r: 4.6, fill: col }, s.svg);
        el('text', { x: lx, y: up ? ly - 4 : ly + 20, 'text-anchor': 'middle', 'font-size': fs, fill: C.ink, style: 'font-family:var(--serif);font-style:italic' }, s.svg).textContent = `“${e.label}”`;
        el('text', { x: lx, y: up ? ly - 28 : ly + 42, 'text-anchor': 'middle', 'font-size': 13, fill: col, 'font-weight': 500 }, s.svg).textContent = `${e.v >= 0 ? '+' : '−'}${Math.abs(e.v).toFixed(2)}`;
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
      headline: m === 'before' ? 'One number per prompt already sorts answers from refusals.' : 'After the edit, nothing lands on the refusing side.',
      caption: m === 'before'
        ? 'Each dot is a held-out prompt, scored by how far its last-token residual points along r̂ (0 = the harmless average, 1 = the harmful average). The labelled prompts were never in the training piles.'
        : `The same prompts through the edited model (trial ${viz.chosen_trial}). The harmful prompts slide toward the harmless side: with the writers unable to output r̂, the stream barely carries it.`,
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
