// Dominance, fronts, hypervolume, on the real trials.
import { el, frame, surface, clear, C, axes, fronts, staircase, hypervolume } from './_ui.js';

const FRONT_COLORS = ['#1a1a1a', '#6d4ad9', '#0084e4', '#089870'];

export default async function (root, ctx) {
  const f = frame(root, { title: 'Our 100 trials · refusals vs KL', headline: '' });
  const [runs, viz] = await Promise.all([ctx.loadData('runs'), ctx.loadData('viz')]);
  const trials = runs.runs.tpe.trials;
  const pts = trials.map((t) => [Math.max(t.kl, 0.003), t.r]);
  const F = fronts(pts);
  const rank = new Map();
  F.forEach((fr, k) => fr.forEach((i) => rank.set(i, k)));
  let mode = 'dominance';
  const pick = Math.max(0, trials.findIndex((t) => t.t === viz.chosen_trial));
  const kmin = 0.003, kmax = Math.max(...pts.map((p) => p[0])) * 1.3;
  const s = surface(f.body, draw);

  function draw(w, h) {
    clear(s.svg);
    const m = { l: 44, r: 14, t: 20, b: 46 };
    const W = w - m.l - m.r, H = h - m.t - m.b;
    const lx = (v) => Math.log10(v);
    const xs = (v) => m.l + ((lx(v) - lx(kmin)) / (lx(kmax) - lx(kmin))) * W, ys = (v) => m.t + (1 - v) * H;
    const g = el('g', {}, s.svg);
    axes(g, { x: m.l, y: m.t, w: W, h: H, xs, ys, xticks: [0.01, 0.1, 1].filter((t) => t < kmax), yticks: [0, 0.5, 1], xlabel: 'KL (log)', ylabel: 'refusals', yfmt: (v) => Math.round(v * 100) });
    if (mode === 'dominance') {
      const [px, py] = pts[pick];
      el('rect', { x: xs(px), y: ys(1.02), width: m.l + W - xs(px), height: ys(py) - ys(1.02), fill: '#efeee9' }, g);
      el('rect', { x: m.l, y: ys(py), width: xs(px) - m.l, height: m.t + H - ys(py), fill: '#e3f1ea' }, g);
      el('text', { x: m.l + W - 8, y: ys(py) + 20, 'text-anchor': 'end', 'font-size': 11, fill: C.secondary, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:5px' }, g).textContent = '↑ GREY: WORSE ON BOTH, DOMINATED BY THE RINGED TRIAL';
      el('text', { x: m.l + 8, y: m.t + H - 10, 'font-size': 11, fill: C.good, style: 'paint-order:stroke;stroke:#e3f1ea;stroke-width:5px' }, g).textContent = 'GREEN: BETTER ON BOTH, WOULD DOMINATE IT (EMPTY)';
      pts.forEach(([a, b], i) => el('circle', { cx: xs(a), cy: ys(b), r: 3.8, fill: a >= px && b >= py && i !== pick ? '#b7b5af' : C.opt, opacity: 0.85 }, g));
      el('circle', { cx: xs(px), cy: ys(py), r: 9, fill: '#fff', stroke: C.ink, 'stroke-width': 2.2 }, g);
      el('circle', { cx: xs(px), cy: ys(py), r: 4, fill: C.optInk }, g);
    } else {
      const showF = mode === 'fronts' ? 4 : 1;
      if (mode === 'hv') {
        const ref = [Math.min(1, kmax / 1.3), 1];  // same convention as the results table: KL capped at 1, refusals at 1
        const front = F[0].map((i) => pts[i]).filter((p) => p[0] < ref[0]).sort((a, b) => a[0] - b[0]);
        let d = `M${xs(front[0][0])},${ys(ref[1])}`;
        front.forEach((p, k) => { d += ` L${xs(p[0])},${ys(k ? front[k - 1][1] : ref[1])} L${xs(p[0])},${ys(p[1])}`; });
        d += ` L${xs(ref[0])},${ys(front[front.length - 1][1])} L${xs(ref[0])},${ys(ref[1])}Z`;
        el('path', { d, fill: 'rgba(252,204,80,.22)', stroke: 'none' }, g);
        el('circle', { cx: xs(ref[0]), cy: ys(ref[1]), r: 5, fill: C.ink }, g);
        el('text', { x: xs(ref[0]) - 8, y: ys(ref[1]) - 10, 'text-anchor': 'end', 'font-size': 11, fill: C.ink }, g).textContent = 'reference point';
        const hv = hypervolume(front, ref);
        el('text', { x: m.l + 12, y: m.t + H - 12, 'font-size': 11.5, fill: C.optInk }, g).textContent = W < 520 ? `HYPERVOLUME = ${hv.toFixed(3)} (KL capped at 1)` : `HYPERVOLUME = ${hv.toFixed(3)} (refusals × KL, KL capped at 1; same as the results table)`;
      }
      pts.forEach(([a, b], i) => { const k = rank.get(i); el('circle', { cx: xs(a), cy: ys(b), r: 3.8, fill: k < showF ? FRONT_COLORS[k] : '#c9c7c1', opacity: k < showF ? 0.95 : 0.7 }, g); });
      const labels = [];
      for (let k = 0; k < showF; k++) {
        const fp = F[k].map((i) => pts[i]);
        el('path', { d: staircase(fp, xs, ys, kmax, 1.02), fill: 'none', stroke: FRONT_COLORS[k], 'stroke-width': k ? 1.2 : 1.8, opacity: k ? 0.7 : 1 }, g);
        labels.push({ k, y: ys(Math.min(...fp.map((p) => p[1]))) });
      }
      // label each front where its staircase meets the right edge, pushed apart so they never overlap
      labels.sort((a, b) => b.y - a.y);
      for (let j = 1; j < labels.length; j++) labels[j].y = Math.min(labels[j].y, labels[j - 1].y - 17);
      for (const { k, y } of labels) {
        el('text', { x: m.l + W - 4, y: y - 8, 'text-anchor': 'end', 'font-size': 11, fill: FRONT_COLORS[k], style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:6px' }, g).textContent = `front ${k + 1}`;
      }
    }
  }
  const HEAD = {
    dominance: ['One trial dominates another if it is no worse on both numbers and better on one.', 'Shaded grey: trials the ringed one dominates. Shaded green: anything that would dominate it. Nothing is there, so the ringed trial is on the Pareto front.'],
    fronts: ['Peel off the Pareto front, then the front of what is left, and so on.', 'Fast non-dominated sorting. MOTPE fills its "good" set front by front until it holds 10% of the trials.'],
    hv: ['Hypervolume: how much of the box the front dominates.', 'Area between the Pareto front and a reference point. When the last front only partly fits in the good set, MOTPE keeps the trials that add the most of this area.'],
  };
  function set(m) { mode = m; f.set({ headline: HEAD[m][0], caption: HEAD[m][1] }); s.redraw(); }
  set('dominance');
  return { update(state) { set(['dominance', 'fronts', 'hv'].includes(state) ? state : 'fronts'); }, resize() { s.redraw(); } };
}
