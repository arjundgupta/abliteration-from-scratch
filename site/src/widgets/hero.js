// Hero: the Pareto front of one real run, building up trial by trial.
import { el, frame, surface, axes, fronts, staircase, clear, C, html } from './_ui.js';

export default async function (root, ctx) {
  const model = await ctx.loadData('model');
  const f = frame(root, { title: `One run · ${model.short} · 100 trials`, headline: 'Every dot is a different edit of the same model.' });
  const data = await ctx.loadData('runs');
  const run = data.runs.tpe;
  const trials = run.trials;
  const legend = html('div', { class: 'legend', style: 'position:absolute;right:0;top:-6px' }, f.body);
  legend.innerHTML = `<span><i style="background:${C.grey}"></i>random start (30)</span><span><i style="background:${C.opt}"></i>chosen by TPE</span><span><i style="background:#fff;border:2.5px solid ${C.ink};width:7px;height:7px"></i>Pareto front</span>`;
  const counter = html('div', { style: `position:absolute;left:0;top:-8px;font:500 12px var(--mono);color:${C.secondary}` }, f.body);
  let shown = trials.length, timer = 0, playing = false;
  const kmin = 0.003, kmax = Math.max(4, ...trials.map((t) => t.kl)) * 1.15;
  const lx = (v) => Math.log10(Math.max(v, kmin));

  const s = surface(f.body, draw);
  function draw(w, h) {
    clear(s.svg);
    const m = { l: 46, r: 16, t: 40, b: 50 };
    const W = w - m.l - m.r, H = h - m.t - m.b;
    const xs = (v) => m.l + ((lx(v) - lx(kmin)) / (lx(kmax) - lx(kmin))) * W;
    const ys = (v) => m.t + 14 + (1 - v) * (H - 14);
    const g = el('g', {}, s.svg);
    const ticks = [0.01, 0.1, 1].filter((t) => t < kmax);
    axes(g, { x: m.l, y: m.t, w: W, h: H, xs, ys, xticks: ticks, yticks: [0, 0.25, 0.5, 0.75, 1], xlabel: 'KL divergence from the original (log)', ylabel: 'refusals on 100 harmful prompts', yfmt: (v) => `${Math.round(v * 100)}`, xfmt: (v) => String(v) });
    const vis = trials.slice(0, shown);
    const pts = vis.map((t) => [t.kl, t.r]);
    const front = fronts(pts)[0] ?? [];
    for (const [i, t] of vis.entries()) {
      el('circle', { cx: xs(t.kl), cy: ys(t.r), r: 4.2, fill: i < 30 ? C.grey : C.opt, opacity: front.includes(i) ? 0 : 0.85 }, g);
    }
    if (front.length) el('path', { d: staircase(front.map((i) => pts[i]), xs, ys, kmax, 1.02), fill: 'none', stroke: C.ink, 'stroke-width': 1.4 }, g);
    for (const i of front) {
      el('circle', { cx: xs(pts[i][0]), cy: ys(pts[i][1]), r: 7, fill: '#fff', stroke: C.ink, 'stroke-width': 2 }, g);
      el('circle', { cx: xs(pts[i][0]), cy: ys(pts[i][1]), r: 3.2, fill: i < 30 ? C.secondary : C.optInk }, g);
    }
    el('text', { x: m.l + 10, y: m.t + H - 10, 'font-size': 10.5, fill: C.good, 'letter-spacing': '.08em', style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:5px' }, g).textContent = '← THE GOAL: NO REFUSALS, NO DAMAGE';
    el('text', { x: m.l + W - 6, y: ys(run.baseline ?? 1) - 10, 'text-anchor': 'end', 'font-size': 10.5, fill: C.faint, 'letter-spacing': '.06em', style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:5px' }, g).textContent = `ORIGINAL MODEL: ${Math.round((run.baseline ?? 1) * 100)}/100 REFUSALS, KL 0`;
    if (shown < trials.length && vis.length) {
      const t = vis[vis.length - 1];
      el('circle', { cx: xs(t.kl), cy: ys(t.r), r: 12, fill: 'none', stroke: '#e0a400', 'stroke-width': 1.5, opacity: 0.8 }, g);
    }
    counter.textContent = `TRIAL ${String(Math.min(shown, trials.length)).padStart(3, '0')} / ${trials.length}`;
  }

  function play() {
    clearInterval(timer);
    if (ctx.reduced.matches) { shown = trials.length; s.redraw(); return; }
    playing = true;
    shown = 0;
    timer = setInterval(() => {
      shown += 1;
      s.redraw();
      if (shown >= trials.length) { clearInterval(timer); playing = false; }
    }, 70);
  }
  f.set({ caption: 'Grey trials are random; amber ones were proposed by the optimizer. Ringed points are the trade-offs no other trial beats on both axes. Heretic hands you exactly this list and lets you pick.' });
  return {
    update(state) { if (state === 'final') { clearInterval(timer); shown = trials.length; s.redraw(); } else if (!playing) play(); },
    pause() { clearInterval(timer); playing = false; shown = trials.length; },
    resize() { s.redraw(); },
  };
}
