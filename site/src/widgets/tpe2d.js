// Two knobs at once: l(x)/g(x) over (peak position, peak height) of the attention tent,
// computed from the real run's history. Toggle univariate vs multivariate kernels.
import { el, html, surface, clear, parzen, fronts, slider, pills, rng } from './_ui.js';
import { contours } from '../d3.js';
import { plotFrame, ink, axes, stroke, note, arrow, ring } from './_plot.js';

const DY = ['attn.o_proj.max_weight', 0.8, 1.5];

function goodSet(pts, nGood) {
  const good = [];
  for (const fr of fronts(pts)) {
    if (good.length + fr.length <= nGood) good.push(...fr);
    else { good.push(...fr.sort((a, b) => pts[a][1] - pts[b][1]).slice(0, nGood - good.length)); break; }
    if (good.length >= nGood) break;
  }
  return new Set(good);
}

export default async function (root, ctx) {
  const f = plotFrame(root, { title: 'Multivariate TPE · real history from our run', headline: '' });
  const [runs, model] = await Promise.all([ctx.loadData('runs'), ctx.loadData('model')]);
  const DX = ['attn.o_proj.max_weight_position', 0.6 * model.Lm1, model.Lm1];
  const trials = runs.runs.tpe.trials;
  let n = Math.min(60, trials.length), multi = true;
  const ctl = html('div', { class: 'toolbar' }, f.body);
  const tabs = pills(ctl, [['multi', 'Multivariate'], ['uni', 'Univariate']], (t) => { multi = t === 'multi'; s.redraw(); });
  tabs.set('multi');
  slider(ctl, { label: 'Trials seen', min: 31, max: trials.length, step: 1, value: n, oninput: v => { n = v; s.redraw(); } });
  const box = html('div', { class: 'plot' }, f.body);
  const legend = html('div', { class: 'key' }, f.body);
  const s = surface(box, draw);

  // Resizing the frame or mounting another block must not refit the
  // distributions. Keep both views for the current slider position.
  const G = 36;
  const cache = new Map();
  function sample() {
    const hist = trials.slice(0, n);
    const pts = hist.map((t) => [t.r, t.kl]);
    const good = goodSet(pts, Math.ceil(0.1 * hist.length));
    const U = (t) => [(t.x[DX[0]] - DX[1]) / (DX[2] - DX[1]), (Math.max(0.8, t.x[DY[0]]) - DY[1]) / (DY[2] - DY[1])];
    const l = parzen(hist.filter((_, i) => good.has(i)).map(U), 2);
    const g = parzen(hist.filter((_, i) => !good.has(i)).map(U), 2);
    // Same score field as the heat map, sampled row by row for d3-contour.
    const vals = [];
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const p = [(i + 0.5) / G, 1 - (j + 0.5) / G];
      const ll = l.logpdf(p, multi);
      vals.push([ll - g.logpdf(p, multi), ll]);
    }
    const vs = vals.map(v => v[0]), lo = Math.min(...vs), hi = Math.max(...vs);
    const lmax = Math.max(...vals.map(v => v[1]));
    const field = vals.map(([ratio, ll]) => ((ratio - lo) / (hi - lo + 1e-9)) ** 1.6 * Math.exp((ll - lmax) / 2));
    const colors = ['#fff9e3', '#fff1ba', '#ffe68a', '#ffd366', '#ffbd42', '#ffa32c'];
    const bands = contours().size([G, G]).thresholds([0.035, 0.085, 0.16, 0.28, 0.44, 0.65])(field);
    // TPE never scores the whole grid: it draws 128 candidates from l(x) and keeps the best ratio.
    const r = rng(7 + n);
    const cand = Array.from({ length: 128 }, () => (multi ? l.sample(r) : [l.sample(r)[0], l.sample(r)[1]]));
    let best = null, bs = -Infinity;
    for (const c of cand) { const sc = l.logpdf(c, multi) - g.logpdf(c, multi); if (sc > bs) { bs = sc; best = c; } }
    return { n, hist, good, U, colors, bands, cand, best };
  }
  function draw(w, h) {
    if (cache.get(multi)?.n !== n) cache.set(multi, sample());
    const { hist, good, U, colors, bands, cand, best } = cache.get(multi);
    clear(s.svg);
    const m = { l: 42, r: 16, t: 34, b: 44 };
    const W = w - m.l - m.r, H = h - m.t - m.b;
    const xs = (u) => m.l + u * W, ys = (v) => m.t + (1 - v) * H;
    bands.forEach((band, i) => {
      const d = band.coordinates.flat().map(poly => 'M' + poly.map(([x, y]) => [xs(x / G).toFixed(1), ys(1 - y / G).toFixed(1)]).join('L') + 'Z').join('');
      if (d) el('path', { d, 'fill-rule': 'evenodd', fill: colors[i], stroke: '#d1972c', 'stroke-opacity': .4, 'stroke-width': .8 }, s.svg);
    });
    axes(s.svg, { x: m.l, y: m.t, w: W, h: H, xs: v => xs((v - DX[1]) / (DX[2] - DX[1])), ys: v => ys((v - DY[1]) / (DY[2] - DY[1])),
      xticks: [0, 1, 2, 3].map(k => Math.round(DX[1] + (DX[2] - DX[1]) * k / 3)), yticks: [0.8, 1, 1.2, 1.4],
      xlabel: 'Peak position (layer)', ylabel: 'Attention peak height', grid: false });
    for (const c of cand) el('circle', { cx: xs(c[0]), cy: ys(c[1]), r: 1.9, fill: ink.amber, opacity: .56 }, s.svg);
    const point = (i, selected) => {
      const [a, b] = U(hist[i]);
      el('circle', { cx: xs(a), cy: ys(b), r: selected ? 5.4 : 3.5, fill: selected ? ink.green : ink.grey,
        stroke: '#fff', 'stroke-width': selected ? 2 : .7, opacity: selected ? 1 : .85 }, s.svg);
      if (selected) ring(s.svg, xs(a), ys(b), ink.green, 7.5);
    };
    hist.forEach((_, i) => { if (!good.has(i)) point(i, false); });
    good.forEach(i => point(i, true));
    const bx = xs(best[0]), by = ys(best[1]), side = best[0] < .5 ? 1 : -1;
    // Place the note in a gap so it never masks a ranked trial.
    const ranked = [...good].map(i => U(hist[i]));
    const cx = bx + side * 72, sign = best[1] > .5 ? 1 : -1;
    const gaps = [62, 87, 40, 110, 20, 135].map(d => by + sign * d)
      .filter(v => v > m.t + 12 && v < m.t + H - 12);
    const cy = gaps.find(v => ranked.every(([a,b]) => Math.abs(xs(a) - (cx + side * 38)) > 53 || Math.abs(ys(b) - v) > 21)) ?? gaps[0] ?? by;
    stroke(s.svg, `M${bx - 6},${by - 6} l12,12 m-12,0 l12,-12`, ink.red, 3.2);
    arrow(s.svg, cx - side * 6, cy, bx + side * 10, by + Math.sign(cy - by) * 9, ink.red, side * 16);
    note(s.svg, cx, cy + 5, 'next trial', ink.red, side > 0 ? 'start' : 'end', 16).style.cssText = 'paint-order:stroke;stroke:white;stroke-width:5px';
    legend.innerHTML = [[ink.green, good.size + ' good trials'], [ink.grey, (n - good.size) + ' other trials'], [ink.amber, '128 candidates']]
      .map(([color, t]) => `<span><i style="--c:${color}"></i>${t}</span>`).join('');
  }
  f.set({ caption: 'Gold darkens as log l(x) − log g(x) rises and fades where l(x) is low.' });
  return { update(state) { multi = state !== 'uni'; tabs.set(multi ? 'multi' : 'uni'); s.redraw(); }, resize() { s.redraw(); } };
}
