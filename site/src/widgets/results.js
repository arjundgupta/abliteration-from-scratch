// Mine vs theirs: Pareto fronts on the same model, same data, same budget.
import { plotFrame, axes, note, stroke, ink, arrow, ring, klScale } from './_plot.js';
import { el, html, surface, clear, fronts, staircase, hypervolume, pills } from './_ui.js';

const STYLE = {
  tpe: { col: '#d99000', short: 'Our TPE', name: 'heretic-mini · our TPE' },
  optuna: { col: ink.blue, short: 'Optuna TPE', name: 'heretic-mini · Optuna TPE' },
  heretic: { col: ink.red, short: 'Abliteration', name: 'Heretic 2.1 · Abliteration' },
  ara: { col: ink.violet, short: 'ARA', name: 'Heretic 2.1 · ARA (default)' },
};

export function summarize(trials) {
  const pts = trials.map((t) => [t.kl, t.r]);
  const front = fronts(pts)[0].map((i) => trials[i]);
  const best = (cap) => { const ok = trials.filter((t) => t.r <= cap + 1e-9); return ok.length ? Math.min(...ok.map((t) => t.kl)) : null; };
  const secs = trials.map((t) => t.s).sort((a, b) => a - b);
  return {
    front, at5: best(0.05), at10: best(0.1), minR: Math.min(...trials.map((t) => t.r)),
    klAtMin: Math.min(...trials.filter((t) => t.r === Math.min(...trials.map((q) => q.r))).map((t) => t.kl)),
    hv: hypervolume(pts.map(([k, r]) => [Math.min(k, 1), r]), [1, 1]), sec: secs[Math.floor(secs.length / 2)],
  };
}

export default async function (root, ctx, opts = {}) {
  const model = await ctx.loadData('model');
  const f = plotFrame(root, { title: opts.title ?? `${model.short} · same prompts · 100 trials each`, headline: opts.headline ?? '' });
  const [runs, sweep] = await Promise.all([ctx.loadData(opts.runs ?? 'runs'), ctx.loadData(opts.sweep ?? 'sweep')]);
  const names = Object.keys(STYLE).filter((k) => runs.runs[k]);
  const on = new Set(names);
  const summary = Object.fromEntries(names.map(k => [k, summarize(runs.runs[k].trials)]));
  const kl = [...names.flatMap(k => runs.runs[k].trials.map(t => t.kl)), ...sweep.rows.map(t => t.kl)];
  const curves = Object.fromEntries(names.map(k => {
    const history = [];
    return [k, runs.runs[k].trials.map(t => {
      history.push([Math.min(t.kl, 1), t.r]);
      return hypervolume(history, [1, 1]);
    })];
  }));

  let view = 'fronts', focus = null, showSweep = true;
  const bar = html('div', { class: 'toolbar' }, f.body);
  const tabs = pills(bar, [['fronts', 'Fronts'], ['progress', 'Progress']], set);
  const baseline = html('button', { type: 'button', class: 'series sweep', 'aria-pressed': 'true' }, bar, 'Layer sweep, w = 1');
  baseline.addEventListener('click', () => {
    showSweep = !showSweep;
    baseline.setAttribute('aria-pressed', showSweep);
    s.redraw();
  });
  const plot = html('div', { class: 'plot' }, f.body);
  // The table doubles as the color key and the controls for each run.
  const table = html('table', { class: 'runs' }, f.body);
  table.innerHTML = `<thead><tr><th>Run</th><th>Fewest<br>refusals</th><th>KL<br>there</th><th>Best KL<br>≤ 5</th><th>Best KL<br>≤ 10</th><th>Hyper-<br>volume</th><th>Median<br>time</th></tr></thead>`;
  const body = html('tbody', {}, table);
  const fmtK = v => v === null ? 'n/a' : v.toFixed(3);
  for (const k of names) {
    const t = summary[k], style = STYLE[k];
    const row = html('tr', {}, body);
    const b = html('button', { type: 'button', class: 'series', 'aria-pressed': 'true', title: style.name,
      'aria-label': style.name, style: `--series:${style.col}` }, html('th', { scope: 'row' }, row));
    html('span', { class: 'full' }, b, style.name);
    html('span', { class: 'short' }, b, style.short);
    b.addEventListener('click', () => {
      on.has(k) ? on.delete(k) : on.add(k);
      b.setAttribute('aria-pressed', on.has(k));
      s.redraw();
    });
    for (const value of [Math.round(t.minR * 100) + '/100', fmtK(t.klAtMin), fmtK(t.at5), fmtK(t.at10), fmtK(t.hv), t.sec.toFixed(1) + ' s']) {
      html('td', {}, row, value);
    }
  }

  const s = surface(plot, (w, h) => {
    clear(s.svg);
    const x = 41, y = 34, W = w - x - 18, H = h - y - 44;
    const ys = v => y + (1 - v) * H;
    const base = { x, y, w: W, h: H, ys, yticks: [0, .25, .5, .75, 1] };
    if (view === 'progress') {
      const n = Math.max(...names.map(k => curves[k].length));
      const xs = i => x + i / n * W;
      el('rect', { x, y, width: xs(30) - x, height: H, fill: '#fff6d8' }, s.svg);
      axes(s.svg, { ...base, xs, xticks: [0, 25, 50, 75, 100], xlabel: 'Trial', ylabel: 'Hypervolume' });
      stroke(s.svg, `M${xs(30)},${y} v${H}`, ink.amber, 1, { 'stroke-dasharray': '4 4' });
      note(s.svg, xs(30) + 8, y - 14, 'TPE starts', ink.amber, 'start', 14);
      for (const k of on) {
        const d = curves[k].map((v, i) => `${i ? 'L' : 'M'}${xs(i + 1)},${ys(v)}`).join(' ');
        stroke(s.svg, d, STYLE[k].col, 2.1);
        el('circle', { cx: xs(n), cy: ys(curves[k].at(-1)), r: 3.5, fill: STYLE[k].col }, s.svg);
      }
      return;
    }
    const { xs, xticks, xmax } = klScale(kl, x, W);
    axes(s.svg, { ...base, xs, xticks, xlabel: 'KL (log scale)', ylabel: 'Refusals', yfmt: v => Math.round(v * 100) });
    if (showSweep) for (const r of sweep.rows) {
      el('circle', { cx: xs(r.kl), cy: ys(r.refusals), r: 3.4, fill: 'none', stroke: '#9a9993', 'stroke-width': 1.2 }, s.svg);
    }
    for (const k of names) {
      if (!on.has(k)) continue;
      const col = STYLE[k].col;
      for (const t of runs.runs[k].trials) el('circle', { cx: xs(t.kl), cy: ys(t.r), r: 2.7, fill: col, opacity: .23 }, s.svg);
      const fp = summary[k].front.map(t => [t.kl, t.r]);
      stroke(s.svg, staircase(fp, xs, ys, xmax, 1), col, 2);
      for (const [a, b] of fp) el('circle', { cx: xs(a), cy: ys(b), r: 3.8, fill: '#fff', stroke: col, 'stroke-width': 1.8 }, s.svg);
    }
    // The annotation follows the passage. A hidden run must stay hidden.
    const key = focus || (on.has('ara') ? 'ara' : null);
    let label, a, b, color;
    if (key === 'baseline' && showSweep) {
      const best = sweep.rows.reduce((p, q) => p.refusals <= q.refusals ? p : q);
      [a, b, color] = [best.kl, best.refusals, ink.black];
      label = `Layer ${best.layer} · ${Math.round(b * 100)} refusals`;
    } else if (on.has(key)) {
      [a, b, color] = [summary[key].klAtMin, summary[key].minR, STYLE[key].col];
      label = `${STYLE[key].short} · ${Math.round(b * 100)} refusals`;
    } else return;
    const px = xs(a), py = ys(b);
    const right = px < x + W * .59;
    const lx = right ? px + 33 : x + W * .552;
    const ly = right ? ys(.42) : key === 'baseline' ? ys(.28) : ys(.23);
    ring(s.svg, px, py, color);
    const sign = py > ly ? 1 : -1;
    arrow(s.svg, lx + (right ? 0 : 20), ly + (sign === 1 ? 6 : -13), px + (right ? 8 : -10), py - 9 * sign, color, right ? -14 : 13 * sign);
    note(s.svg, lx, ly, label, color, right ? 'start' : 'middle', 15).style.cssText = 'paint-order:stroke;stroke:#fff;stroke-width:5px';
  });

  function set(state) {
    view = state === 'progress' ? 'progress' : 'fronts';
    focus = ['baseline', 'tpe', 'ara'].includes(state) ? state : null;
    tabs.set(view);
    baseline.hidden = view === 'progress';
    f.set({ caption: view === 'progress'
      ? 'The first 30 trials are random. Higher hypervolume is better.'
      : 'Click a run name to hide or show it. Hypervolume uses a reference of 100 refusals and KL = 1.' });
    s.redraw();
  }
  set('fronts');
  return { update: set, resize: s.redraw };
}
